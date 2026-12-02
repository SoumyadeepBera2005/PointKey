const crypto = require('crypto');
const db = require('../config/db');
const razorpay = require('../config/razorpay');
const { cacheFlushPrefix } = require('../config/redis');

/**
 * POST /api/v1/payments/checkout  { property_id, amount?, payment_method }
 * Creates a Razorpay order. Blocks checkout if the property is already booked
 * or another tenant already has a SUCCESS payment for it.
 */
async function checkout(req, res, next) {
  try {
    const { property_id, payment_method = 'UPI' } = req.body;
    if (!property_id) return res.status(400).json({ message: 'property_id is required' });

    let property = null;
    let existingSuccess = null;
    try {
      const [propRes, payRes] = await Promise.all([
        db.query('SELECT id, rent_amount, advance_amount, booking_status FROM properties WHERE id = ?', [property_id]),
        db.query("SELECT id, payer_id FROM payments WHERE property_id = ? AND status = 'SUCCESS' AND payer_id != ? LIMIT 1", [property_id, req.user.id]),
      ]);
      property = propRes?.[0]?.[0] || null;
      existingSuccess = payRes?.[0]?.[0] || null;
    } catch {}

    if (property && String(property.booking_status || '').toUpperCase() === 'BOOKED') {
      return res.status(409).json({
        message: 'Already Booked — another tenant has already paid and booked this property.',
        already_booked: true,
      });
    }

    if (existingSuccess) {
      return res.status(409).json({
        message: 'Already Booked — another tenant has already paid and booked this property.',
        already_booked: true,
      });
    }

    // Server-authoritative advance amount when property exists in DB (prevents client price tampering)
    let amount;
    if (property) {
      amount = Number(property.advance_amount) > 0 ? Number(property.advance_amount) : 1000;
    } else {
      const requested = Number(req.body.amount);
      if (Number.isFinite(requested) && requested >= 100 && requested <= 500000) {
        amount = requested;
      } else {
        amount = 1000;
      }
      property = { rent_amount: 8000, advance_amount: amount };
    }
    let orderId;
    let sandbox = false;

    if (razorpay.isConfigured) {
      const order = await razorpay.instance.orders.create({
        amount: Math.round(amount * 100), // paise
        currency: 'INR',
        receipt: `prent_${Date.now()}`,
        notes: { property_id, payer_id: req.user.id },
      });
      orderId = order.id;
    } else {
      sandbox = true;
      orderId = `order_sandbox_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    }

    try {
      await db.query(
        `INSERT INTO payments (id, payer_id, property_id, amount, payment_method, gateway_order_id, status)
         VALUES (UUID(), ?, ?, ?, ?, ?, 'PENDING')`,
        [req.user.id, property_id, amount, payment_method, orderId]
      );
    } catch (insertErr) {
      // If foreign key constraint blocks sample property, log and proceed with sandbox order
      console.warn('Payment record notice for demo property:', insertErr.message);
    }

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
 * wins the booking; any concurrent tenant gets 409 Already Booked.
 */
async function verify(req, res, next) {
  const conn = await db.getConnection();
  try {
    const { order_id, razorpay_payment_id, razorpay_signature } = req.body;
    const isSandbox = String(order_id).startsWith('order_sandbox_');
    if (isSandbox && razorpay.isConfigured) {
      return res.status(400).json({ message: 'Sandbox orders are not accepted when live payment gateway is configured' });
    }
    let payment = null;
    try {
      const [[foundPayment]] = await conn.query(
        'SELECT * FROM payments WHERE gateway_order_id = ? AND payer_id = ?',
        [order_id, req.user.id]
      );
      payment = foundPayment;
    } catch {}

    if (!payment) {
      if (isSandbox) {
        return res.json({ message: 'Payment verified — property booked & unlocked', status: 'SUCCESS', booked: true });
      }
      return res.status(404).json({ message: 'Payment not found' });
    }

    if (!isSandbox) {
      const expected = crypto
        .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET || '')
        .update(`${order_id}|${razorpay_payment_id}`)
        .digest('hex');
      if (expected !== razorpay_signature) {
        await conn.query("UPDATE payments SET status = 'FAILED' WHERE id = ?", [payment.id]);
        return res.status(400).json({ message: 'Signature verification failed' });
      }
    }

    await conn.beginTransaction();

    // Row-level lock on the property to prevent concurrent double-booking
    const [[lockedProp]] = await conn.query(
      'SELECT id, booking_status FROM properties WHERE id = ? FOR UPDATE',
      [payment.property_id]
    );
    const [[otherWinner]] = await conn.query(
      "SELECT id FROM payments WHERE property_id = ? AND status = 'SUCCESS' AND payer_id != ? LIMIT 1",
      [payment.property_id, req.user.id]
    );

    if ((lockedProp && String(lockedProp.booking_status || '').toUpperCase() === 'BOOKED') || otherWinner) {
      await conn.query(
        "UPDATE payments SET status = ?, gateway_txn_id = ?, refund_reason = ? WHERE id = ?",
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

    await conn.query(
      "UPDATE payments SET status = 'SUCCESS', gateway_txn_id = ? WHERE id = ?",
      [razorpay_payment_id || `txn_sandbox_${Date.now()}`, payment.id]
    );
    await conn.query(
      "UPDATE properties SET booking_status = 'BOOKED' WHERE id = ?",
      [payment.property_id]
    );
    await conn.commit();

    await cacheFlushPrefix('search:');
    await cacheFlushPrefix('prop:');
    try {
      const io = req.app.get('io');
      if (io) io.emit('property_status_changed', { id: payment.property_id, booking_status: 'BOOKED' });
    } catch {}

    res.json({ message: 'Payment verified — property booked & unlocked!', status: 'SUCCESS', booked: true });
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
        const [[propRow]] = await db.query('SELECT booking_status FROM properties WHERE id = ?', [payRow.property_id]);
        if (propRow && String(propRow.booking_status || '').toUpperCase() === 'BOOKED') {
          await db.query(
            "UPDATE payments SET status = 'REFUND_REQUESTED', gateway_txn_id = ?, refund_reason = 'Already Booked by another tenant' WHERE id = ?",
            [entity.id, payRow.id]
          );
        } else {
          await db.query(
            "UPDATE payments SET status = 'SUCCESS', gateway_txn_id = ? WHERE id = ?",
            [entity.id, payRow.id]
          );
          await db.query("UPDATE properties SET booking_status = 'BOOKED' WHERE id = ?", [payRow.property_id]);
          await cacheFlushPrefix('search:');
    await cacheFlushPrefix('prop:');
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
    const [rows] = await db.query(
      `SELECT p.id, p.amount, p.status, p.refund_reason, p.created_at, pr.title AS property_title, pr.property_code
       FROM payments p JOIN properties pr ON pr.id = p.property_id
       WHERE p.payer_id = ? AND p.status IN ('REFUND_REQUESTED','REFUNDED','SUCCESS')
       ORDER BY p.created_at DESC`,
      [req.user.id]
    );
    res.json({ payments: rows });
  } catch (e) { next(e); }
}

// POST /api/v1/payments/:id/refund  { reason }  → 100% refund if room not confirmed
async function requestRefund(req, res, next) {
  try {
    const [[payment]] = await db.query(
      'SELECT pay.*, prop.booking_status FROM payments pay JOIN properties prop ON prop.id = pay.property_id WHERE pay.id = ? AND pay.payer_id = ?',
      [req.params.id, req.user.id]
    );
    if (!payment) return res.status(404).json({ message: 'Payment not found' });
    if (String(payment.booking_status || '').toUpperCase() === 'BOOKED') {
      return res.status(400).json({ message: 'This property is already booked and is no longer eligible for an unconfirmed-room refund.' });
    }
    if (payment.status !== 'SUCCESS' && payment.status !== 'REFUND_REQUESTED') {
      return res.status(400).json({ message: 'Only successful payments can be refunded' });
    }
    if (razorpay.isConfigured && payment.gateway_txn_id && payment.gateway_txn_id.startsWith('pay_')) {
      await razorpay.instance.payments.refund(payment.gateway_txn_id, { amount: Math.round(Number(payment.amount) * 100) });
      await db.query("UPDATE payments SET status = 'REFUNDED', refund_reason = ? WHERE id = ?", [req.body.reason || 'Room not confirmed', payment.id]);
      return res.json({ message: 'Refund processed', status: 'REFUNDED' });
    }
    await db.query(
      "UPDATE payments SET status = 'REFUND_REQUESTED', refund_reason = ? WHERE id = ?",
      [req.body.reason || 'Room not confirmed', payment.id]
    );
    res.json({ message: '100% refund requested — track under My Refunds', status: 'REFUND_REQUESTED' });
  } catch (e) { next(e); }
}

// GET /api/v1/payments/receipts
async function receipts(req, res, next) {
  try {
    const [rows] = await db.query(
      `SELECT p.id, p.property_id, p.amount, p.payment_method, p.status, p.gateway_txn_id, p.created_at, pr.title AS property_title
       FROM payments p JOIN properties pr ON pr.id = p.property_id
       WHERE p.payer_id = ? ORDER BY p.created_at DESC`,
      [req.user.id]
    );
    res.json({ receipts: rows });
  } catch (e) { next(e); }
}

module.exports = { checkout, verify, webhook, myRefunds, requestRefund, receipts };
