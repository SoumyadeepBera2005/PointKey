const crypto = require('crypto');
const db = require('../config/db');
const { ensureSchemaReady } = require('../config/ensureSchema');
const { dispatchUserStatusNotification } = require('./adminController');

const VALID_SLOTS = [
  '10:00-11:00 AM',
  '11:00-12:00 PM',
  '3:00-4:00 PM',
  '4:00-5:00 PM',
  '7:00-8:00 PM',
  '8:00-9:00 PM',
];

const SLOT_WINDOW = {
  '10:00-11:00 AM': 'MID_MORNING',
  '11:00-12:00 PM': 'MID_MORNING',
  '3:00-4:00 PM': 'AFTERNOON',
  '4:00-5:00 PM': 'AFTERNOON',
  '7:00-8:00 PM': 'EVENING',
  '8:00-9:00 PM': 'EVENING',
};

function resolveTimeWindow(slot) {
  if (SLOT_WINDOW[slot]) return SLOT_WINDOW[slot];
  const lower = String(slot || '').toLowerCase();
  if (lower.includes('am') || lower.includes('morning') || lower.includes('noon')) return 'MID_MORNING';
  if (lower.includes('evening') || lower.includes('7:') || lower.includes('8:')) return 'EVENING';
  return 'AFTERNOON';
}

/**
 * POST /api/v1/visits/request  { property_id, visit_date, time_slot }
 * Requires an active SUCCESS TENANT_UNLOCK payment for the property.
 */
async function requestVisit(req, res, next) {
  const conn = await db.getConnection();
  try {
    await ensureSchemaReady();
    const { property_id, visit_date, time_slot } = req.body;
    const cleanSlot = String(time_slot || '').trim();
    if (!property_id || !visit_date || !VALID_SLOTS.includes(cleanSlot)) {
      return res.status(400).json({
        message: `property_id, visit_date and a valid time_slot are required. Slots: ${VALID_SLOTS.join(', ')}`,
      });
    }

    const [[property]] = await conn.query(
      'SELECT id, owner_id, title, property_code, booking_status FROM properties WHERE id = ?',
      [property_id]
    );
    if (!property) return res.status(404).json({ message: 'Property not found' });
    if (String(property.owner_id) === String(req.user.id)) {
      return res.status(403).json({ message: 'Owners cannot request a visit to their own property.' });
    }
    if (String(property.booking_status || '').toUpperCase() === 'BOOKED') {
      return res.status(409).json({ message: 'This property has already been booked.' });
    }

    const [[payment]] = await conn.query(
      `SELECT id FROM payments
       WHERE payer_id = ?
         AND property_id = ?
         AND COALESCE(payment_type, 'TENANT_UNLOCK') = 'TENANT_UNLOCK'
         AND status = 'SUCCESS'
         AND owner_unbooked_at IS NULL
       ORDER BY created_at DESC
       LIMIT 1`,
      [req.user.id, property_id]
    );
    if (!payment) {
      return res.status(403).json({ message: 'Unlock the property (payment) before scheduling a visit.' });
    }

    await conn.beginTransaction();
    // Slot conflict prevention: lock active bookings by OTHER tenants for this property+date+slot
    const [active] = await conn.query(
      `SELECT id FROM visit_bookings
       WHERE property_id = ? AND visit_date = ? AND time_slot = ?
         AND tenant_id <> ?
         AND status IN ('REQUESTED','CONFIRMED','RESCHEDULED')
       FOR UPDATE`,
      [property_id, visit_date, cleanSlot, req.user.id]
    );
    if (active.length) {
      await conn.rollback();
      return res.status(409).json({ message: 'This slot is already booked for that date' });
    }

    // If this tenant already has an active REQUESTED/RESCHEDULED visit for this property, update it instead of creating a duplicate
    const [[existingVisit]] = await conn.query(
      `SELECT id FROM visit_bookings
       WHERE property_id = ? AND tenant_id = ? AND status IN ('REQUESTED', 'RESCHEDULED')
       ORDER BY created_at DESC
       LIMIT 1
       FOR UPDATE`,
      [property_id, req.user.id]
    );

    let visitId;
    if (existingVisit) {
      visitId = existingVisit.id;
      await conn.query(
        `UPDATE visit_bookings
         SET visit_date = ?, time_window = ?, time_slot = ?, status = 'REQUESTED', rescheduled_at = NOW()
         WHERE id = ?`,
        [visit_date, resolveTimeWindow(cleanSlot), cleanSlot, visitId]
      );
    } else {
      visitId = crypto.randomUUID();
      await conn.query(
        `INSERT INTO visit_bookings (id, property_id, tenant_id, owner_id, payment_id, visit_date, time_window, time_slot, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'REQUESTED')`,
        [visitId, property_id, req.user.id, property.owner_id, payment.id, visit_date, resolveTimeWindow(cleanSlot), cleanSlot]
      );
    }
    await conn.commit();

    const io = req.app.get('io');
    if (property.owner_id) {
      await dispatchUserStatusNotification(
        io,
        property.owner_id,
        'ACTIVE',
        0,
        null,
        'VISIT_REQUESTED',
        '📅 New Tenant Visit Request',
        `A tenant requested to visit "${property.title}" (${property.property_code}) on ${visit_date} (${cleanSlot}). Open View Responses to confirm or reschedule.`
      );
      if (io) {
        io.to(`user:${property.owner_id}`).emit('visit_requested', {
          id: visitId,
          property_id,
          visit_date,
          time_slot: cleanSlot,
        });
      }
    }

    res.status(201).json({
      id: visitId,
      payment_id: payment.id,
      message: 'Visit requested — awaiting owner confirmation',
      time_slot: cleanSlot,
      visit_date,
    });
  } catch (e) {
    try { await conn.rollback(); } catch { /* noop */ }
    next(e);
  } finally {
    conn.release();
  }
}

// GET /api/v1/visits/mine  (tenant)
async function myVisits(req, res, next) {
  try {
    await ensureSchemaReady();
    const [rows] = await db.query(
      `SELECT v.*, p.title AS property_title, p.property_code, p.locality, p.city, p.rent_amount,
              CASE WHEN p.cover_url LIKE 'data:%' AND LENGTH(p.cover_url) > 32768 THEN NULL ELSE p.cover_url END AS cover_url,
              p.booking_status, p.owner_id,
              COALESCE(v.payment_id, py.id) AS payment_id,
              py.status AS payment_status,
              py.amount AS payment_amount,
              py.owner_unbooked_at,
              py.refund_reason,
              py.refund_requested_at,
              py.refunded_at,
              ((py.owner_unbooked_at IS NOT NULL OR v.status = 'UNBOOKED')
                AND py.id IS NOT NULL
                AND py.status = 'SUCCESS'
                AND p.booking_status <> 'BOOKED') AS refund_eligible
       FROM visit_bookings v
       JOIN properties p ON p.id = v.property_id
       LEFT JOIN payments py ON py.id = COALESCE(
         v.payment_id,
         (
           SELECT p2.id FROM payments p2
           WHERE p2.property_id = v.property_id
             AND p2.payer_id = v.tenant_id
             AND COALESCE(p2.payment_type, 'TENANT_UNLOCK') = 'TENANT_UNLOCK'
             AND p2.status IN ('SUCCESS', 'REFUND_REQUESTED', 'REFUNDED')
           ORDER BY p2.created_at DESC
           LIMIT 1
         )
       )
       WHERE v.tenant_id = ?
       ORDER BY v.visit_date DESC, v.created_at DESC`,
      [req.user.id]
    );
    res.json({ visits: rows });
  } catch (e) { next(e); }
}

// GET /api/v1/visits/owner-requests  (strictly properties owned by req.user.id)
async function ownerRequests(req, res, next) {
  try {
    await ensureSchemaReady();
    const [rows] = await db.query(
      `SELECT v.*, p.title AS property_title, p.property_code, p.rent_amount AS monthly_rent, p.booking_status AS property_booking_status,
              u.full_name AS tenant_name, u.phone AS tenant_phone, u.email AS tenant_email, u.average_rating AS tenant_rating,
              py.status AS payment_status, py.amount AS payment_amount, py.owner_unbooked_at
       FROM visit_bookings v
       JOIN properties p ON p.id = v.property_id
       JOIN users u ON u.id = v.tenant_id
       LEFT JOIN payments py ON py.id = v.payment_id
       WHERE p.owner_id = ?
       ORDER BY v.visit_date DESC, v.created_at DESC`,
      [req.user.id]
    );
    res.json({ requests: rows });
  } catch (e) { next(e); }
}

// PATCH /api/v1/visits/:id/status  { status, visit_date?, time_slot?, owner_note? }
async function updateVisitStatus(req, res, next) {
  try {
    await ensureSchemaReady();
    const status = String(req.body?.status || '').toUpperCase();
    const { visit_date, time_slot, owner_note } = req.body;

    if (status === 'BOOKED' && req.user.role !== 'ADMIN') {
      return res.status(402).json({
        message: 'Owners must complete the ₹500 Razorpay platform fee to mark a property as Booked.',
        requires_payment: true,
      });
    }

    if (!['REQUESTED', 'CONFIRMED', 'RESCHEDULED', 'COMPLETED', 'CANCELLED', 'UNBOOKED'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status' });
    }

    const [[visit]] = await db.query(
      `SELECT v.*, p.owner_id AS property_owner_id, p.title AS property_title, p.property_code
       FROM visit_bookings v
       JOIN properties p ON p.id = v.property_id
       WHERE v.id = ?`,
      [req.params.id]
    );
    if (!visit) {
      return res.status(404).json({ message: 'Visit booking not found' });
    }

    const isOwner = visit.owner_id === req.user.id || visit.property_owner_id === req.user.id;
    const isTenant = visit.tenant_id === req.user.id;
    const isAdmin = req.user.role === 'ADMIN';
    if (!isOwner && !isTenant && !isAdmin) return res.status(403).json({ message: 'Forbidden' });

    // Tenants can only request/resubmit or cancel; only Owner or Admin can confirm, reschedule, unbook, or complete
    if (isTenant && !isOwner && !isAdmin && !['REQUESTED', 'CANCELLED'].includes(status)) {
      return res.status(403).json({ message: 'Only the property owner or admin can confirm, reschedule, or unbook a visit' });
    }

    // Once confirmed by Owner, tenant cannot reschedule
    if (
      isTenant &&
      !isOwner &&
      !isAdmin &&
      status === 'REQUESTED' &&
      ['CONFIRMED', 'COMPLETED', 'BOOKED'].includes(String(visit.status || '').toUpperCase())
    ) {
      return res.status(403).json({ message: 'Visit is already confirmed by the owner and cannot be rescheduled.' });
    }

    if (status === 'RESCHEDULED' || status === 'REQUESTED') {
      const cleanSlot = time_slot ? String(time_slot).trim() : null;
      if (cleanSlot && cleanSlot.length > 64) {
        return res.status(400).json({ message: 'Invalid time_slot length' });
      }
      if (status === 'REQUESTED' && cleanSlot && !VALID_SLOTS.includes(cleanSlot)) {
        return res.status(400).json({ message: 'Invalid time_slot' });
      }
      await db.query(
        `UPDATE visit_bookings
         SET status = ?,
             visit_date = COALESCE(?, visit_date),
             time_slot = COALESCE(?, time_slot),
             time_window = COALESCE(?, time_window),
             owner_note = COALESCE(?, owner_note)
         WHERE id = ?`,
        [
          status,
          visit_date || null,
          cleanSlot || null,
          cleanSlot ? resolveTimeWindow(cleanSlot) : null,
          owner_note || null,
          req.params.id,
        ]
      );
    } else {
      await db.query(
        'UPDATE visit_bookings SET status = ?, owner_note = COALESCE(?, owner_note) WHERE id = ?',
        [status, owner_note || null, req.params.id]
      );
    }

    const io = req.app.get('io');
    const updatedDate = visit_date || visit.visit_date;
    const updatedSlot = time_slot || visit.time_slot;

    if (['CONFIRMED', 'RESCHEDULED'].includes(status) && visit.tenant_id) {
      const title = status === 'CONFIRMED' ? '✅ Property Visit Confirmed!' : '🗓️ Property Visit Rescheduled';
      const msg = status === 'CONFIRMED'
        ? `Owner confirmed your visit to "${visit.property_title}" (${visit.property_code}) on ${String(updatedDate).slice(0, 10)} (${updatedSlot}).`
        : `Owner proposed a new visit schedule for "${visit.property_title}" (${visit.property_code}): ${String(updatedDate).slice(0, 10)} (${updatedSlot}).`;
      await dispatchUserStatusNotification(io, visit.tenant_id, 'ACTIVE', 0, null, `VISIT_${status}`, title, msg);
      if (io) {
        io.to(`user:${visit.tenant_id}`).emit('visit_status_updated', {
          id: visit.id,
          property_id: visit.property_id,
          status,
          visit_date: updatedDate,
          time_slot: updatedSlot,
          owner_note: owner_note || visit.owner_note || null,
        });
      }
    }

    res.json({
      message: `Visit ${status.toLowerCase()}`,
      id: visit.id,
      status,
      visit_date: updatedDate,
      time_slot: updatedSlot,
    });
  } catch (e) { next(e); }
}

// GET /api/v1/visits/history/:propertyId  (owner)
async function visitHistory(req, res, next) {
  try {
    await ensureSchemaReady();
    const [[prop]] = await db.query('SELECT owner_id FROM properties WHERE id = ?', [req.params.propertyId]);
    if (!prop || (prop.owner_id !== req.user.id && req.user.role !== 'ADMIN')) return res.status(403).json({ message: 'Forbidden' });
    const [rows] = await db.query(
      `SELECT v.*, u.full_name AS tenant_name FROM visit_bookings v JOIN users u ON u.id = v.tenant_id
       WHERE v.property_id = ? ORDER BY v.created_at DESC`,
      [req.params.propertyId]
    );
    res.json({ history: rows });
  } catch (e) { next(e); }
}

module.exports = { requestVisit, myVisits, ownerRequests, updateVisitStatus, visitHistory, VALID_SLOTS };
