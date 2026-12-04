const crypto = require('crypto');
const db = require('../config/db');
const razorpay = require('../config/razorpay');
const { cacheFlushPrefix } = require('../config/redis');
const { ensureSchemaReady } = require('../config/ensureSchema');
const { dispatchUserStatusNotification } = require('./adminController');

const OWNER_BOOKING_FEE_INR = 500;
const TENANT_PROPERTY_UNLOCK_FEE_INR = 100;

function normalizePaymentMethod(method) {
  const m = String(method || 'UPI').trim().toUpperCase();
  if (['UPI', 'CARD', 'NETBANKING', 'NET_BANKING', 'WALLET', 'BANK'].includes(m)) return m;
  return 'UPI';
}

/**
 * POST /api/v1/payments/checkout  { property_id, payment_method }
 * Creates a Razorpay order for the tenant unlock/reservation fee.
 * Blocks checkout if the property does not exist, is unverified, belongs to the requester,
 * is already booked, or is currently locked by another tenant's active unlock payment.
 */
async function checkout(req, res, next) {
  try {
    await ensureSchemaReady();
    const { property_id } = req.body;
    const payment_method = normalizePaymentMethod(req.body.payment_method);
    if (!property_id) return res.status(400).json({ message: 'property_id is required' });

    const [[property]] = await db.query(
      'SELECT id, owner_id, title, property_code, rent_amount, advance_amount, booking_status, verification_status FROM properties WHERE id = ?',
      [property_id]
    );
    if (!property) {
      return res.status(404).json({ message: 'Property not found' });
    }
    if (String(property.verification_status || '').toUpperCase() !== 'VERIFIED') {
      return res.status(403).json({ message: 'This property is still under admin verification.' });
    }
    if (property.owner_id === req.user.id) {
      return res.status(400).json({ message: 'Property owners cannot unlock or book their own listing.' });
    }
    if (String(property.booking_status || '').toUpperCase() === 'BOOKED') {
      return res.status(409).json({
        message: 'Already Booked — another tenant has already paid and booked this property.',
        already_booked: true,
      });
    }

    const [[existingOtherLock]] = await db.query(
      `SELECT id, payer_id FROM payments
       WHERE property_id = ?
         AND COALESCE(payment_type, 'TENANT_UNLOCK') = 'TENANT_UNLOCK'
         AND status IN ('SUCCESS', 'REFUND_REQUESTED')
         AND owner_unbooked_at IS NULL
         AND payer_id != ?
       LIMIT 1`,
      [property_id, req.user.id]
    );
    if (existingOtherLock) {
      return res.status(409).json({
        message: 'Already Booked — another tenant has already paid and locked this property.',
        already_booked: true,
      });
    }

    const [[ownActiveLock]] = await db.query(
      `SELECT id FROM payments
       WHERE property_id = ?
         AND payer_id = ?
         AND COALESCE(payment_type, 'TENANT_UNLOCK') = 'TENANT_UNLOCK'
         AND status = 'SUCCESS'
         AND owner_unbooked_at IS NULL
       LIMIT 1`,
      [property_id, req.user.id]
    );
    if (ownActiveLock) {
      return res.status(409).json({
        message: 'You have already paid and unlocked this property. Please schedule your visit.',
        already_unlocked: true,
      });
    }

    // Fixed fee per property for unlocking exact location and owner details.
    const amount = TENANT_PROPERTY_UNLOCK_FEE_INR;
    let orderId;
    let sandbox = false;

    if (razorpay.isConfigured) {
      const order = await razorpay.instance.orders.create({
        amount: Math.round(amount * 100), // paise
        currency: 'INR',
        receipt: `prent_${Date.now()}`,
        notes: { property_id, payer_id: req.user.id, payment_type: 'TENANT_UNLOCK' },
      });
      orderId = order.id;
    } else {
      sandbox = true;
      orderId = `order_sandbox_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    }

    await db.query(
      `INSERT INTO payments (id, payer_id, property_id, amount, payment_method, payment_type, gateway_order_id, status)
       VALUES (UUID(), ?, ?, ?, ?, 'TENANT_UNLOCK', ?, 'PENDING')`,
      [req.user.id, property_id, amount, payment_method, orderId]
    );

    res.json({
      order_id: orderId,
      amount,
      currency: 'INR',
      sandbox,
      razorpay_key_id: razorpay.key_id || null,
    });
  } catch (e) { next(e); }
}

/**
 * POST /api/v1/payments/verify  { order_id, razorpay_payment_id?, razorpay_signature? }
 * Atomically locks the property row so only the first tenant to complete payment
 * wins exclusive access & locks out other tenants until/unless owner marks Unbooked.
 */
async function verify(req, res, next) {
  const conn = await db.getConnection();
  try {
    await ensureSchemaReady();
    const { order_id, razorpay_payment_id, razorpay_signature } = req.body;
    if (!order_id) return res.status(400).json({ message: 'order_id is required' });

    const isSandbox = String(order_id).startsWith('order_sandbox_');
    if (isSandbox && razorpay.isConfigured) {
      return res.status(400).json({ message: 'Sandbox orders are not accepted when live payment gateway is configured' });
    }

    const [[payment]] = await conn.query(
      `SELECT * FROM payments
       WHERE gateway_order_id = ?
         AND payer_id = ?
         AND COALESCE(payment_type, 'TENANT_UNLOCK') = 'TENANT_UNLOCK'`,
      [order_id, req.user.id]
    );

    if (!payment) {
      return res.status(404).json({ message: 'Payment order not found' });
    }

    if (!isSandbox) {
      const expected = crypto
        .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET || '')
        .update(`${order_id}|${razorpay_payment_id || ''}`)
        .digest('hex');
      if (!razorpay_payment_id || !razorpay_signature || expected !== razorpay_signature) {
        await conn.query("UPDATE payments SET status = 'FAILED' WHERE id = ?", [payment.id]);
        return res.status(400).json({ message: 'Signature verification failed' });
      }
    }

    await conn.beginTransaction();

    // Row-level lock on the property to prevent concurrent double-locking/booking
    const [[lockedProp]] = await conn.query(
      'SELECT id, booking_status, owner_id, title, property_code FROM properties WHERE id = ? FOR UPDATE',
      [payment.property_id]
    );
    const [[otherWinner]] = await conn.query(
      `SELECT id FROM payments
       WHERE property_id = ?
         AND COALESCE(payment_type, 'TENANT_UNLOCK') = 'TENANT_UNLOCK'
         AND status IN ('SUCCESS', 'REFUND_REQUESTED')
         AND owner_unbooked_at IS NULL
         AND payer_id != ?
       LIMIT 1`,
      [payment.property_id, req.user.id]
    );

    if (!lockedProp || String(lockedProp.booking_status || '').toUpperCase() === 'BOOKED' || otherWinner) {
      await conn.query(
        'UPDATE payments SET status = ?, gateway_txn_id = ?, refund_reason = ? WHERE id = ?',
        [
          isSandbox ? 'FAILED' : 'REFUND_REQUESTED',
          razorpay_payment_id || `txn_conflict_${Date.now()}`,
          'Already Booked by another tenant',
          payment.id,
        ]
      );
      await conn.commit();
      return res.status(409).json({
        message: 'Already Booked! Another tenant completed payment just before you.',
        already_booked: true,
      });
    }

    const txnId = razorpay_payment_id || `txn_sandbox_${Date.now()}`;
    await conn.query(
      "UPDATE payments SET status = 'SUCCESS', gateway_txn_id = ?, owner_unbooked_at = NULL WHERE id = ?",
      [txnId, payment.id]
    );
    // Keep properties.booking_status = 'UNBOOKED' until owner explicitly clicks Booked + pays ₹500;
    // the active TENANT_UNLOCK payment row excludes all other tenants in search & getProperty.
    await conn.commit();

    await cacheFlushPrefix('search:');
    await cacheFlushPrefix('prop:');
    await cacheFlushPrefix('admin:');
    try {
      const io = req.app.get('io');
      if (io) {
        io.emit('property_status_changed', { id: payment.property_id, locked_by_tenant: true });
        io.emit('property_sync', { action: 'TENANT_LOCKED', id: payment.property_id });
      }
      if (lockedProp.owner_id) {
        await dispatchUserStatusNotification(
          io,
          lockedProp.owner_id,
          'ACTIVE',
          0,
          null,
          'PROPERTY_UNLOCKED_BY_TENANT',
          '🔓 Tenant Unlocked Your Property',
          `A tenant paid to unlock "${lockedProp.title}" (${lockedProp.property_code}) and may request a visit shortly.`
        );
      }
    } catch {}

    res.json({
      message: 'Payment verified — property unlocked & reserved for your visit!',
      status: 'SUCCESS',
      unlocked: true,
      payment_id: payment.id,
    });
  } catch (e) {
    try { await conn.rollback(); } catch {}
    next(e);
  } finally {
    conn.release();
  }
}

/**
 * POST /api/v1/payments/owner-booking-checkout  { property_id, visit_id?, payment_method }
 * Creates a server-enforced ₹500 Razorpay order when the property owner clicks "Booked".
 */
async function ownerBookingCheckout(req, res, next) {
  try {
    await ensureSchemaReady();
    const { property_id, visit_id } = req.body;
    const payment_method = normalizePaymentMethod(req.body.payment_method);
    if (!property_id) return res.status(400).json({ message: 'property_id is required' });

    const [[property]] = await db.query(
      'SELECT id, owner_id, title, property_code, booking_status FROM properties WHERE id = ?',
      [property_id]
    );
    if (!property) return res.status(404).json({ message: 'Property not found' });
    if (property.owner_id !== req.user.id && req.user.role !== 'ADMIN') {
      return res.status(403).json({ message: 'Only the property owner can pay the booking fee for this property.' });
    }
    if (String(property.booking_status || '').toUpperCase() === 'BOOKED') {
      return res.status(409).json({ message: 'This property is already marked as Booked.' });
    }

    // Abandoned Razorpay orders should not block a later retry forever.
    await db.query(
      `UPDATE payments SET status = 'FAILED'
       WHERE property_id = ? AND payment_type = 'OWNER_BOOKING_FEE'
         AND status = 'PENDING' AND created_at < DATE_SUB(NOW(), INTERVAL 15 MINUTE)`,
      [property_id]
    );
    const [[existingOwnerFee]] = await db.query(
      `SELECT id, gateway_order_id, status FROM payments
       WHERE property_id = ? AND payment_type = 'OWNER_BOOKING_FEE'
         AND owner_unbooked_at IS NULL AND status IN ('PENDING', 'SUCCESS')
       ORDER BY created_at DESC LIMIT 1`,
      [property_id]
    );
    if (existingOwnerFee) {
      return res.status(409).json({
        message: existingOwnerFee.status === 'SUCCESS'
          ? 'The owner booking fee for this property has already been paid.'
          : 'A booking fee payment is already pending for this property. Complete or cancel that payment first.',
      });
    }

    if (visit_id) {
      const [[visit]] = await db.query('SELECT id, property_id FROM visit_bookings WHERE id = ?', [visit_id]);
      if (visit && String(visit.property_id) !== String(property_id)) {
        return res.status(400).json({ message: 'Visit does not match the selected property.' });
      }
    }

    const amount = OWNER_BOOKING_FEE_INR;
    let orderId;
    let sandbox = false;

    if (razorpay.isConfigured) {
      const order = await razorpay.instance.orders.create({
        amount: Math.round(amount * 100),
        currency: 'INR',
        receipt: `pk_owner_${Date.now()}`,
        notes: {
          property_id,
          visit_id: visit_id || '',
          payer_id: req.user.id,
          payment_type: 'OWNER_BOOKING_FEE',
        },
      });
      orderId = order.id;
    } else {
      sandbox = true;
      orderId = `order_sandbox_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    }

    await db.query(
      `INSERT INTO payments (id, payer_id, property_id, amount, payment_method, payment_type, gateway_order_id, status)
       VALUES (UUID(), ?, ?, ?, ?, 'OWNER_BOOKING_FEE', ?, 'PENDING')`,
      [req.user.id, property_id, amount, payment_method, orderId]
    );

    res.json({
      order_id: orderId,
      amount,
      currency: 'INR',
      sandbox,
      razorpay_key_id: razorpay.key_id || null,
    });
  } catch (e) { next(e); }
}

/**
 * POST /api/v1/payments/owner-booking-verify  { order_id, razorpay_payment_id?, razorpay_signature?, visit_id? }
 * Verifies the owner's ₹500 Razorpay fee and atomically moves the property to BOOKED.
 */
async function ownerBookingVerify(req, res, next) {
  const conn = await db.getConnection();
  try {
    await ensureSchemaReady();
    const { order_id, razorpay_payment_id, razorpay_signature, visit_id } = req.body;
    if (!order_id) return res.status(400).json({ message: 'order_id is required' });

    const isSandbox = String(order_id).startsWith('order_sandbox_');
    if (isSandbox && razorpay.isConfigured) {
      return res.status(400).json({ message: 'Sandbox orders are not accepted when live payment gateway is configured' });
    }

    const [[payment]] = await conn.query(
      `SELECT * FROM payments
       WHERE gateway_order_id = ?
         AND payer_id = ?
         AND payment_type = 'OWNER_BOOKING_FEE'`,
      [order_id, req.user.id]
    );
    if (!payment) return res.status(404).json({ message: 'Owner booking payment order not found' });

    if (!isSandbox) {
      const expected = crypto
        .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET || '')
        .update(`${order_id}|${razorpay_payment_id || ''}`)
        .digest('hex');
      if (!razorpay_payment_id || !razorpay_signature || expected !== razorpay_signature) {
        await conn.query("UPDATE payments SET status = 'FAILED' WHERE id = ?", [payment.id]);
        return res.status(400).json({ message: 'Signature verification failed' });
      }
    }

    await conn.beginTransaction();
    const [[prop]] = await conn.query(
      'SELECT id, owner_id, title, property_code, booking_status FROM properties WHERE id = ? FOR UPDATE',
      [payment.property_id]
    );
    if (!prop) {
      await conn.rollback();
      return res.status(404).json({ message: 'Property not found' });
    }
    if (prop.owner_id !== req.user.id && req.user.role !== 'ADMIN') {
      await conn.rollback();
      return res.status(403).json({ message: 'Forbidden' });
    }

    if (payment.status === 'SUCCESS' && !payment.owner_unbooked_at && String(prop.booking_status || '').toUpperCase() === 'BOOKED') {
      await conn.commit();
      return res.json({
        message: 'Booking fee already verified for this property.',
        status: 'SUCCESS',
        booking_status: 'BOOKED',
        gateway_txn_id: payment.gateway_txn_id,
        payment_id: payment.id,
        amount: OWNER_BOOKING_FEE_INR,
      });
    }
    if (payment.status !== 'PENDING') {
      await conn.rollback();
      return res.status(409).json({ message: 'This booking fee payment is no longer pending.' });
    }

    const [[alreadyBookedFee]] = await conn.query(
      `SELECT id FROM payments
       WHERE property_id = ? AND payment_type = 'OWNER_BOOKING_FEE'
         AND status = 'SUCCESS' AND owner_unbooked_at IS NULL AND id <> ?
       LIMIT 1`,
      [payment.property_id, payment.id]
    );
    if (String(prop.booking_status || '').toUpperCase() === 'BOOKED' || alreadyBookedFee) {
      const txnId = razorpay_payment_id || `txn_owner_conflict_${Date.now()}`;
      await conn.query(
        `UPDATE payments SET status = ?, gateway_txn_id = ?, refund_reason = ?, refund_requested_at = NOW()
         WHERE id = ?`,
        [isSandbox ? 'FAILED' : 'REFUND_REQUESTED', txnId, 'Property was already booked by another completed payment', payment.id]
      );
      await conn.commit();
      return res.status(409).json({
        message: 'This property has already been booked. The captured payment was sent for refund review.',
        already_booked: true,
      });
    }

    const txnId = razorpay_payment_id || `txn_owner_sandbox_${Date.now()}`;
    await conn.query(
      "UPDATE payments SET status = 'SUCCESS', gateway_txn_id = ? WHERE id = ?",
      [txnId, payment.id]
    );
    await conn.query("UPDATE properties SET booking_status = 'BOOKED' WHERE id = ?", [payment.property_id]);

    let bookedTenantId = null;
    if (visit_id) {
      const [[visit]] = await conn.query('SELECT id, tenant_id FROM visit_bookings WHERE id = ? AND property_id = ?', [visit_id, payment.property_id]);
      if (visit) {
        bookedTenantId = visit.tenant_id;
        await conn.query("UPDATE visit_bookings SET status = 'BOOKED' WHERE id = ?", [visit.id]);
      }
    }
    await conn.commit();

    await cacheFlushPrefix('search:');
    await cacheFlushPrefix('prop:');
    await cacheFlushPrefix('admin:');

    const io = req.app.get('io');
    if (io) {
      io.emit('property_status_changed', { id: payment.property_id, booking_status: 'BOOKED' });
      io.emit('property_sync', { action: 'BOOKING_UPDATED', id: payment.property_id, booking_status: 'BOOKED' });
      if (bookedTenantId) {
        io.to(`user:${bookedTenantId}`).emit('visit_status_updated', {
          id: visit_id,
          property_id: payment.property_id,
          status: 'BOOKED',
        });
      }
    }
    if (bookedTenantId) {
      await dispatchUserStatusNotification(
        io,
        bookedTenantId,
        'ACTIVE',
        0,
        null,
        'PROPERTY_BOOKING_CONFIRMED',
        '🎉 Property Booking Confirmed!',
        `Owner confirmed the final booking for "${prop.title}" (${prop.property_code}). You can track it in Contacted Properties.`
      );
    }

    res.json({
      message: '₹500 booking fee verified — property moved to My Bookings!',
      status: 'SUCCESS',
      booking_status: 'BOOKED',
      gateway_txn_id: txnId,
      payment_id: payment.id,
      amount: OWNER_BOOKING_FEE_INR,
    });
  } catch (e) {
    try { await conn.rollback(); } catch {}
    next(e);
  } finally {
    conn.release();
  }
}

// POST /api/v1/payments/webhook  (Razorpay → server; no auth, signature-verified)
async function webhook(req, res) {
  try {
    await ensureSchemaReady();
    const signature = req.headers['x-razorpay-signature'];
    const expected = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET || '')
      .update(JSON.stringify(req.body))
      .digest('hex');
    if (signature !== expected) return res.status(400).json({ message: 'Invalid webhook signature' });

    const event = req.body.event;
    const entity = req.body?.payload?.payment?.entity;
    if (event === 'payment.captured' && entity) {
      const [[payRow]] = await db.query('SELECT * FROM payments WHERE gateway_order_id = ?', [entity.order_id]);
      if (payRow) {
        if (payRow.payment_type === 'OWNER_BOOKING_FEE') {
          const conn = await db.getConnection();
          try {
            await conn.beginTransaction();
            const [[prop]] = await conn.query(
              'SELECT booking_status FROM properties WHERE id = ? FOR UPDATE',
              [payRow.property_id]
            );
            const [[otherFee]] = await conn.query(
              `SELECT id FROM payments
               WHERE property_id = ? AND payment_type = 'OWNER_BOOKING_FEE'
                 AND status = 'SUCCESS' AND owner_unbooked_at IS NULL AND id <> ?
               LIMIT 1`,
              [payRow.property_id, payRow.id]
            );
            if (!prop || String(prop.booking_status || '').toUpperCase() === 'BOOKED' || otherFee) {
              await conn.query(
                `UPDATE payments SET status = 'REFUND_REQUESTED', gateway_txn_id = ?,
                   refund_reason = 'Property was already booked by another completed payment', refund_requested_at = NOW()
                 WHERE id = ? AND status = 'PENDING'`,
                [entity.id, payRow.id]
              );
            } else {
              await conn.query(
                "UPDATE payments SET status = 'SUCCESS', gateway_txn_id = ? WHERE id = ? AND status = 'PENDING'",
                [entity.id, payRow.id]
              );
              await conn.query("UPDATE properties SET booking_status = 'BOOKED' WHERE id = ?", [payRow.property_id]);
            }
            await conn.commit();
          } catch (e) {
            try { await conn.rollback(); } catch {}
            throw e;
          } finally {
            conn.release();
          }
          await cacheFlushPrefix('search:');
          await cacheFlushPrefix('prop:');
        } else {
          const [[propRow]] = await db.query('SELECT booking_status FROM properties WHERE id = ?', [payRow.property_id]);
          const [[otherLock]] = await db.query(
            `SELECT id FROM payments
             WHERE property_id = ?
               AND COALESCE(payment_type, 'TENANT_UNLOCK') = 'TENANT_UNLOCK'
               AND status IN ('SUCCESS', 'REFUND_REQUESTED')
               AND owner_unbooked_at IS NULL
               AND payer_id != ?
             LIMIT 1`,
            [payRow.property_id, payRow.payer_id]
          );
          if ((propRow && String(propRow.booking_status || '').toUpperCase() === 'BOOKED') || otherLock) {
            await db.query(
              "UPDATE payments SET status = 'REFUND_REQUESTED', gateway_txn_id = ?, refund_reason = 'Already Booked by another tenant', refund_requested_at = NOW() WHERE id = ?",
              [entity.id, payRow.id]
            );
          } else {
            await db.query(
              "UPDATE payments SET status = 'SUCCESS', gateway_txn_id = ? WHERE id = ?",
              [entity.id, payRow.id]
            );
            await cacheFlushPrefix('search:');
            await cacheFlushPrefix('prop:');
          }
        }
      }
    } else if (event === 'payment.failed' && entity) {
      await db.query("UPDATE payments SET status = 'FAILED' WHERE gateway_order_id = ?", [entity.order_id]);
    }
    res.json({ received: true });
  } catch {
    res.status(500).json({ message: 'Webhook error' });
  }
}

// GET /api/v1/payments/my-refunds
async function myRefunds(req, res, next) {
  try {
    await ensureSchemaReady();
    const [rows] = await db.query(
      `SELECT p.id, p.property_id, p.amount, p.payment_type, p.status, p.refund_reason, p.owner_unbooked_at,
              p.refund_requested_at, p.refunded_at, p.created_at,
              pr.title AS property_title, pr.property_code, pr.booking_status,
              (p.owner_unbooked_at IS NOT NULL AND p.status = 'SUCCESS' AND pr.booking_status <> 'BOOKED') AS refund_eligible
       FROM payments p JOIN properties pr ON pr.id = p.property_id
       WHERE p.payer_id = ?
         AND COALESCE(p.payment_type, 'TENANT_UNLOCK') = 'TENANT_UNLOCK'
         AND p.status IN ('REFUND_REQUESTED','REFUNDED','SUCCESS')
       ORDER BY p.created_at DESC`,
      [req.user.id]
    );
    res.json({ payments: rows });
  } catch (e) { next(e); }
}

/**
 * POST /api/v1/payments/:id/refund  { reason }
 * Strictly gated: Tenant can request a 100% refund ONLY after the property owner
 * marks that booking/property as UNBOOKED (owner_unbooked_at IS NOT NULL or visit status UNBOOKED).
 * Moves payment into REFUND_REQUESTED for Admin review & processing.
 */
async function requestRefund(req, res, next) {
  try {
    await ensureSchemaReady();
    const [[payment]] = await db.query(
      `SELECT pay.*, prop.booking_status, prop.title AS property_title, prop.property_code, prop.owner_id
       FROM payments pay
       JOIN properties prop ON prop.id = pay.property_id
       WHERE pay.id = ?
         AND pay.payer_id = ?
         AND COALESCE(pay.payment_type, 'TENANT_UNLOCK') = 'TENANT_UNLOCK'`,
      [req.params.id, req.user.id]
    );
    if (!payment) return res.status(404).json({ message: 'Payment not found' });
    if (String(payment.booking_status || '').toUpperCase() === 'BOOKED') {
      return res.status(400).json({ message: 'This property is already booked and cannot be refunded.' });
    }
    if (payment.status === 'REFUNDED') {
      return res.status(400).json({ message: 'This payment has already been refunded.' });
    }
    if (payment.status === 'REFUND_REQUESTED') {
      return res.json({ message: 'Refund request already submitted — pending Admin approval.', status: 'REFUND_REQUESTED' });
    }
    if (payment.status !== 'SUCCESS') {
      return res.status(400).json({ message: 'Only successful payments can be refunded' });
    }

    // Verify owner actually marked the property / visit Unbooked
    const [[unbookedVisit]] = await db.query(
      `SELECT id FROM visit_bookings
       WHERE property_id = ? AND tenant_id = ? AND status = 'UNBOOKED'
       LIMIT 1`,
      [payment.property_id, req.user.id]
    );
    if (!payment.owner_unbooked_at && !unbookedVisit) {
      return res.status(400).json({
        message: 'Request Refund is enabled only after the property owner clicks Unbooked for this property.',
      });
    }

    const reason = (req.body?.reason || 'Owner marked property as Unbooked — tenant refund requested').trim();
    await db.query(
      `UPDATE payments
       SET status = 'REFUND_REQUESTED',
           refund_requested_at = NOW(),
           owner_unbooked_at = COALESCE(owner_unbooked_at, NOW()),
           refund_reason = ?
       WHERE id = ?`,
      [reason, payment.id]
    );

    const io = req.app.get('io');
    if (io) {
      io.emit('refund_requested', {
        payment_id: payment.id,
        payer_id: req.user.id,
        property_id: payment.property_id,
        amount: payment.amount,
      });
    }

    res.json({
      message: '100% refund requested — Admin will process your refund shortly.',
      status: 'REFUND_REQUESTED',
      payment_id: payment.id,
    });
  } catch (e) { next(e); }
}

// GET /api/v1/payments/receipts
async function receipts(req, res, next) {
  try {
    await ensureSchemaReady();
    const [rows] = await db.query(
      `SELECT p.id, p.property_id, p.amount, p.payment_method, p.payment_type, p.status,
              p.gateway_txn_id, p.gateway_order_id, p.owner_unbooked_at, p.refund_requested_at,
              p.refunded_at, p.refund_reason, p.created_at,
              pr.title AS property_title, pr.property_code, pr.locality, pr.city,
              pr.rent_amount,
              CASE WHEN pr.cover_url LIKE 'data:%' AND LENGTH(pr.cover_url) > 32768 THEN NULL ELSE pr.cover_url END AS cover_url,
              pr.booking_status, pr.owner_id,
              (p.owner_unbooked_at IS NOT NULL AND p.status = 'SUCCESS' AND pr.booking_status <> 'BOOKED') AS refund_eligible
       FROM payments p JOIN properties pr ON pr.id = p.property_id
       WHERE p.payer_id = ?
       ORDER BY p.created_at DESC`,
      [req.user.id]
    );
    res.json({ receipts: rows });
  } catch (e) { next(e); }
}

module.exports = {
  checkout,
  verify,
  ownerBookingCheckout,
  ownerBookingVerify,
  webhook,
  myRefunds,
  requestRefund,
  receipts,
};
