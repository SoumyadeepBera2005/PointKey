const db = require('./db');

let schemaPromise = null;

async function applySchemaMigrations() {
  // 1. Ensure users.role supports combined roles like TENANT+OWNER and TENANT+BUILDER
  try {
    await db.query("ALTER TABLE users MODIFY COLUMN role VARCHAR(50) NOT NULL DEFAULT 'TENANT'");
  } catch (err) {
    console.warn('[Schema] users.role migration notice:', err.message);
  }

  // 2. Ensure payments supports full payment lifecycle, payment types, and owner-unbooked refund gating
  try {
    await db.query("ALTER TABLE payments MODIFY COLUMN payment_method VARCHAR(30) NOT NULL DEFAULT 'UPI'");
  } catch (err) {
    console.warn('[Schema] payments.payment_method migration notice:', err.message);
  }
  try {
    await db.query("ALTER TABLE payments MODIFY COLUMN status VARCHAR(30) NOT NULL DEFAULT 'PENDING'");
  } catch (err) {
    console.warn('[Schema] payments.status migration notice:', err.message);
  }

  try {
    const [paymentCols] = await db.query('DESCRIBE payments');
    const paymentFields = new Set(paymentCols.map((c) => c.Field));
    if (!paymentFields.has('payment_type')) {
      await db.query("ALTER TABLE payments ADD COLUMN payment_type VARCHAR(30) NOT NULL DEFAULT 'TENANT_UNLOCK'");
    }
    if (!paymentFields.has('owner_unbooked_at')) {
      await db.query('ALTER TABLE payments ADD COLUMN owner_unbooked_at DATETIME NULL');
    }
    if (!paymentFields.has('refund_requested_at')) {
      await db.query('ALTER TABLE payments ADD COLUMN refund_requested_at DATETIME NULL');
    }
    if (!paymentFields.has('refunded_at')) {
      await db.query('ALTER TABLE payments ADD COLUMN refunded_at DATETIME NULL');
    }
    if (!paymentFields.has('refunded_by')) {
      await db.query('ALTER TABLE payments ADD COLUMN refunded_by CHAR(36) NULL');
    }
  } catch (err) {
    console.warn('[Schema] payments columns migration notice:', err.message);
  }

  // 3. Ensure visit_bookings supports BOOKED, UNBOOKED, owner_note, and flexible time slots
  try {
    await db.query('ALTER TABLE visit_bookings MODIFY COLUMN time_slot VARCHAR(64) NOT NULL');
  } catch (err) {
    console.warn('[Schema] visit_bookings.time_slot migration notice:', err.message);
  }
  try {
    await db.query("ALTER TABLE visit_bookings MODIFY COLUMN status VARCHAR(30) NOT NULL DEFAULT 'REQUESTED'");
  } catch (err) {
    console.warn('[Schema] visit_bookings.status migration notice:', err.message);
  }
  try {
    const [visitCols] = await db.query('DESCRIBE visit_bookings');
    const visitFields = new Set(visitCols.map((c) => c.Field));
    if (!visitFields.has('owner_note')) {
      await db.query('ALTER TABLE visit_bookings ADD COLUMN owner_note TEXT NULL');
    }
  } catch (err) {
    console.warn('[Schema] visit_bookings.owner_note migration notice:', err.message);
  }
}

function ensureSchemaReady() {
  if (!schemaPromise) {
    schemaPromise = applySchemaMigrations().catch((err) => {
      console.error('[Schema] Auto-migration failed:', err.message);
      schemaPromise = null;
    });
  }
  return schemaPromise;
}

module.exports = { ensureSchemaReady };
