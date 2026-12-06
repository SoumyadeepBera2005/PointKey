const db = require('./db');

let schemaPromise = null;

async function createIndexIfMissing(table, indexName, columnsSql) {
  try {
    const [rows] = await db.query(`SHOW INDEX FROM \`${table}\` WHERE Key_name = ?`, [indexName]);
    if (rows && rows.length > 0) return;
    await db.query(`CREATE INDEX \`${indexName}\` ON \`${table}\` (${columnsSql})`);
  } catch (err) {
    // Ignore duplicate index or unsupported index notices
  }
}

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

  // 3b. Ensure properties & property_media columns support long sub_type strings and large Data URLs
  const propAlters = [
    "ALTER TABLE properties MODIFY COLUMN sub_type VARCHAR(255) NOT NULL DEFAULT '2 BHK'",
    'ALTER TABLE properties MODIFY COLUMN cover_url LONGTEXT NULL',
    'ALTER TABLE properties MODIFY COLUMN video_url LONGTEXT NULL',
    'ALTER TABLE properties MODIFY COLUMN electricity_bill_url LONGTEXT NULL',
    'ALTER TABLE property_media MODIFY COLUMN media_url LONGTEXT NOT NULL',
  ];
  for (const sql of propAlters) {
    try {
      await db.query(sql);
    } catch (err) {
      console.warn('[Schema] properties media/sub_type migration notice:', err.message);
    }
  }

  // 4. Performance indexes for fast queries on cloud MySQL
  await Promise.all([
    createIndexIfMissing('properties', 'idx_prop_verify_book', 'verification_status, booking_status, created_at'),
    createIndexIfMissing('properties', 'idx_prop_owner', 'owner_id, created_at'),
    createIndexIfMissing('payments', 'idx_pay_prop_type_status', 'property_id, payment_type, status'),
    createIndexIfMissing('payments', 'idx_pay_payer', 'payer_id, created_at'),
    createIndexIfMissing('visit_bookings', 'idx_visit_tenant', 'tenant_id, visit_date'),
    createIndexIfMissing('visit_bookings', 'idx_visit_owner', 'owner_id, visit_date'),
    createIndexIfMissing('user_notifications', 'idx_notif_user_read', 'user_id, is_read, created_at'),
  ]);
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
