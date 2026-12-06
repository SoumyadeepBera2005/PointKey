const db = require('../config/db');
const { maskProperty } = require('../middlewares/privacyGuard');
const { signToken, invalidateUserAuthCache } = require('../middlewares/authMiddleware');
const { cacheGet, cacheSet, cacheFlushPrefix } = require('../config/redis');
const { ensureSchemaReady } = require('../config/ensureSchema');
const { dispatchUserStatusNotification } = require('./adminController');

const LIGHT_MEDIA_SQL = (col) =>
  `CASE WHEN p.${col} LIKE 'data:%' AND LENGTH(p.${col}) > 8192 THEN NULL ELSE p.${col} END AS ${col}`;

const PROPERTY_SELECT = `
  SELECT p.id, p.property_code, p.owner_id, p.title, p.category, p.sub_type, p.allowed_gender,
         p.allowed_tenant_type, p.room_sharing_capacity, p.bathroom_type, p.kitchen_available,
         p.food_included, p.rent_amount, p.advance_amount, p.contract_months,
         p.water_bill_included, p.electricity_bill_included, p.size_sqft, p.roof_floor_type,
         p.room_materials, p.rules_and_regulations, p.allow_parents_friends, p.nearby_landmarks,
         p.locality, p.city, p.exact_address, p.booking_status, p.verification_status,
         p.average_rating, p.created_at, p.photos, p.cover_url, p.video_url, p.video_name,
         p.lister_type, p.furnishing_status,
         u.full_name AS owner_name, u.phone AS owner_phone, u.whatsapp_number AS owner_whatsapp,
         u.email AS owner_email, u.verification_status AS owner_verification_status
  FROM properties p JOIN users u ON u.id = p.owner_id`;

function parseJson(v) {
  if (v == null) return null;
  if (typeof v === 'object') return v; // mysql2 may already parse JSON columns
  try { return JSON.parse(v); } catch { return v; }
}

function toAbsoluteMediaUrl(req, u) {
  if (!u || typeof u !== 'string') return u;
  if (u.startsWith('/uploads/') || u.startsWith('uploads/')) {
    const clean = u.startsWith('/') ? u : `/${u}`;
    const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'http';
    const host = req.get('host') || 'localhost:5000';
    return `${protocol}://${host}${clean}`;
  }
  return u;
}

function isStockFallbackUrl(u) {
  if (!u || typeof u !== 'string') return true;
  const lower = u.toLowerCase();
  return (
    !lower.trim() ||
    lower.includes('unsplash.com') ||
    lower.includes('housing-images.n7net.in') ||
    lower.includes('/assets/images/hero-slide')
  );
}

function mapMediaRoomTag(label, idx) {
  const s = String(label || '').toLowerCase();
  if (s.includes('bedroom')) return 'BEDROOM';
  if (s.includes('bath')) return 'BATHROOM';
  if (s.includes('kitchen')) return 'KITCHEN';
  if (s.includes('balcony') || s.includes('living') || s.includes('dining')) return 'BALCONY';
  if (s.includes('outside') || s.includes('exterior') || s.includes('front')) return 'EXTERIOR';
  return idx === 0 ? 'BEDROOM' : 'EXTERIOR';
}

function pickBedroomCoverFromPhotos(photos, fallbackCover) {
  if (Array.isArray(photos) && photos.length > 0) {
    const bedroom = photos.find((ph) => {
      if (!ph || typeof ph !== 'object') return false;
      const tag = String(ph.label || ph.room_tag || '').toLowerCase();
      const url = ph.url || ph.preview || ph.dataUrl || '';
      return tag.includes('bedroom') && !isStockFallbackUrl(url);
    });
    if (bedroom) return bedroom.url || bedroom.preview || bedroom.dataUrl;
    for (const ph of photos) {
      const url = typeof ph === 'string' ? ph : (ph?.url || ph?.preview || ph?.dataUrl || '');
      if (url && !isStockFallbackUrl(url)) return url;
    }
  }
  return fallbackCover;
}

const PRIVATE_DOC_KEYS = [
  'ownership_doc_url',
  'id_proof_url',
  'tax_receipt_url',
  'electricity_bill_url',
];
const PRIVATE_OWNER_CONTACT_KEYS = [
  'owner_name',
  'owner_phone',
  'owner_whatsapp',
  'owner_email',
  'owner_alt_phone',
  'owner_address',
];

// GET /api/v1/properties/:id  (optionalAuth + applyPropertyPrivacy applied in route)
async function getProperty(req, res, next) {
  try {
    await ensureSchemaReady();
    const propId = req.params.id;
    const isAdminCheck = req.user && req.user.role === 'ADMIN';
    if (!req.isPropertyUnlocked && !isAdminCheck) {
      const [[activeLockQuick]] = await db.query(
        `SELECT payer_id FROM payments
         WHERE property_id = ?
           AND COALESCE(payment_type, 'TENANT_UNLOCK') = 'TENANT_UNLOCK'
           AND status IN ('SUCCESS', 'REFUND_REQUESTED')
           AND owner_unbooked_at IS NULL
         LIMIT 1`,
        [propId]
      );
      if (!activeLockQuick) {
        const cached = await cacheGet(`prop:public:${propId}`);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (
            parsed?.property &&
            String(parsed.property.booking_status || '').toUpperCase() !== 'BOOKED' &&
            (!req.user || parsed.property.owner_id !== req.user.id)
          ) {
            return res.json(parsed);
          }
        }
      }
    }

    const [[raw]] = await db.query(`${PROPERTY_SELECT} WHERE p.id = ?`, [propId]);
    if (!raw) return res.status(404).json({ message: 'Property not found' });
    const isOwnerOrAdmin = Boolean(req.user && (raw.owner_id === req.user.id || req.user.role === 'ADMIN'));
    if (String(raw.verification_status || '').toUpperCase() !== 'VERIFIED' && !isOwnerOrAdmin) {
      return res.status(404).json({ message: 'Property not found' });
    }

    const [[activeLock]] = await db.query(
      `SELECT payer_id FROM payments
       WHERE property_id = ?
         AND COALESCE(payment_type, 'TENANT_UNLOCK') = 'TENANT_UNLOCK'
         AND status IN ('SUCCESS', 'REFUND_REQUESTED')
         AND owner_unbooked_at IS NULL
       LIMIT 1`,
      [propId]
    );
    const isBookedOrLocked = String(raw.booking_status || '').toUpperCase() === 'BOOKED' || Boolean(activeLock);
    if (isBookedOrLocked && !req.isPropertyUnlocked && !isOwnerOrAdmin) {
      return res.status(403).json({
        message: 'This property is currently locked or booked by another tenant and cannot be viewed or booked.',
        booked_by_other: true,
        property_unavailable: true,
      });
    }

    const property = maskProperty({ ...raw }, req.isPropertyUnlocked || isOwnerOrAdmin, req.user);
    property.nearby_landmarks = parseJson(raw.nearby_landmarks);
    if (property.nearby_landmarks && typeof property.nearby_landmarks === 'object' && !Array.isArray(property.nearby_landmarks)) {
      const safeLandmarks = { ...property.nearby_landmarks };
      if (!isOwnerOrAdmin) {
        for (const k of PRIVATE_DOC_KEYS) delete safeLandmarks[k];
      }
      if (!req.isPropertyUnlocked && !isOwnerOrAdmin) {
        for (const k of PRIVATE_OWNER_CONTACT_KEYS) delete safeLandmarks[k];
      }
      property.nearby_landmarks = safeLandmarks;
      Object.assign(property, safeLandmarks);
      // Property contact fields come from the post form, never the account profile.
      property.owner_name = safeLandmarks.owner_name || null;
      property.owner_phone = safeLandmarks.owner_phone || null;
      property.owner_whatsapp = safeLandmarks.owner_whatsapp || null;
      property.owner_email = safeLandmarks.owner_email || null;
      property.owner_alt_phone = safeLandmarks.owner_alt_phone || null;
      property.alternate_phone = safeLandmarks.owner_alt_phone || null;
    } else {
      property.owner_name = null;
      property.owner_phone = null;
      property.owner_whatsapp = null;
      property.owner_email = null;
      property.owner_alt_phone = null;
      property.alternate_phone = null;
    }
    property.room_materials = parseJson(raw.room_materials);

    const [coordsRows, mediaRows] = await Promise.all([
      (req.isPropertyUnlocked || isOwnerOrAdmin)
        ? db.query('SELECT ST_Longitude(location) AS lng, ST_Latitude(location) AS lat FROM properties WHERE id = ?', [propId])
        : Promise.resolve([[]]),
      db.query('SELECT * FROM property_media WHERE property_id = ? ORDER BY (room_tag = \'BEDROOM\') DESC, is_cover DESC, captured_date DESC', [propId]),
    ]);

    if (req.isPropertyUnlocked || isOwnerOrAdmin) {
      const coords = coordsRows?.[0]?.[0];
      property.location = coords ? { lat: Number(coords.lat), lng: Number(coords.lng) } : null;
    }
    const media = mediaRows?.[0] || [];
    let parsedPhotos = parseJson(raw.photos) || [];
    if (!Array.isArray(parsedPhotos)) parsedPhotos = [];
    property.photos = parsedPhotos.map((ph, idx) => {
      let item = ph;
      if (typeof item === 'string') {
        try {
          const parsed = JSON.parse(item);
          if (parsed && typeof parsed === 'object') item = parsed;
        } catch {}
      }
      if (typeof item === 'string') {
        return {
          label: idx === 0 ? 'Angle 1 (Front/Entrance)' : idx === 1 ? 'Angle 2 (Living/Bedroom)' : 'Angle 3 (Balcony/Kitchen/Side)',
          name: `photo_angle_${idx + 1}.jpg`,
          url: toAbsoluteMediaUrl(req, item),
          preview: toAbsoluteMediaUrl(req, item),
        };
      }
      return {
        ...item,
        label: item?.label || (idx === 0 ? 'Angle 1 (Front/Entrance)' : idx === 1 ? 'Angle 2 (Living/Bedroom)' : 'Angle 3 (Balcony/Kitchen/Side)'),
        name: item?.name || `photo_angle_${idx + 1}.jpg`,
        url: toAbsoluteMediaUrl(req, item?.url || item?.preview || item?.dataUrl),
        preview: toAbsoluteMediaUrl(req, item?.preview || item?.dataUrl || item?.url),
      };
    });
    const bestBedroomCover = pickBedroomCoverFromPhotos(property.photos, property.cover_url);
    property.cover_url = toAbsoluteMediaUrl(req, bestBedroomCover);
    property.video_url = toAbsoluteMediaUrl(req, property.video_url);
    property.electricity_bill_url = toAbsoluteMediaUrl(req, property.electricity_bill_url);

    if (media && media.length > 0) {
      property.media = media.map((m) => ({
        ...m,
        media_url: toAbsoluteMediaUrl(req, m.media_url),
      }));
    } else {
      const photosList = property.photos;
      if (Array.isArray(photosList) && photosList.length > 0) {
        property.media = photosList.map((ph, idx) => ({
          id: `angle-${idx + 1}`,
          room_tag: ph.label || `Angle ${idx + 1}`,
          media_type: 'IMAGE',
          media_url: toAbsoluteMediaUrl(req, ph.url || ph.preview || (typeof ph === 'string' ? ph : '')),
          captured_date: raw.created_at || new Date().toISOString(),
        })).filter((m) => Boolean(m.media_url));
      } else if (raw.cover_url) {
        property.media = [{
          id: 'cover-1',
          room_tag: 'Main View',
          media_type: 'IMAGE',
          media_url: toAbsoluteMediaUrl(req, raw.cover_url),
          captured_date: raw.created_at || new Date().toISOString(),
        }];
      } else {
        property.media = [];
      }
    }
    property.automated_tour_available = true;
    const bookedByOther = Boolean(isBookedOrLocked && !req.isPropertyUnlocked && !isOwnerOrAdmin);
    const responsePayload = { property, unlocked: Boolean(req.isPropertyUnlocked), booked_by_other: bookedByOther };
    if (!isBookedOrLocked && !req.isPropertyUnlocked && !isOwnerOrAdmin) {
      await cacheSet(`prop:public:${propId}`, JSON.stringify(responsePayload), 60);
    }
    res.json(responsePayload);
  } catch (e) { next(e); }
}

// GET /api/v1/properties/owner/my-listings or /api/v1/properties/my
async function myListings(req, res, next) {
  try {
    const cacheKey = `mylistings:${req.user.id}`;
    const cached = await cacheGet(cacheKey);
    if (cached) return res.json(JSON.parse(cached));

    const [rows] = await db.query(
      `SELECT p.id, p.property_code, p.title, p.category, p.sub_type, p.rent_amount, p.advance_amount, p.booking_status,
              p.verification_status, p.average_rating, p.created_at, p.locality, p.city, p.exact_address,
              CASE WHEN LENGTH(CAST(p.photos AS CHAR)) > 65536 THEN NULL ELSE p.photos END AS photos,
              p.nearby_landmarks, p.video_name, ${LIGHT_MEDIA_SQL('video_url')},
              (p.video_url IS NOT NULL AND p.video_url <> '') AS has_video,
              p.electricity_bill_name, ${LIGHT_MEDIA_SQL('electricity_bill_url')},
              (p.electricity_bill_url IS NOT NULL AND p.electricity_bill_url <> '') AS has_electricity_bill,
              p.rules_and_regulations, p.lister_type, ${LIGHT_MEDIA_SQL('cover_url')},
              ST_Longitude(p.location) AS lng, ST_Latitude(p.location) AS lat
       FROM properties p WHERE p.owner_id = ? ORDER BY p.created_at DESC`,
      [req.user.id]
    );
    const parsedRows = rows.map((r) => {
      let photos = parseJson(r.photos);
      const rawContact = parseJson(r.nearby_landmarks) || {};
      const propertyContact = typeof rawContact === 'object' && rawContact !== null ? { ...rawContact } : {};
      for (const k of ['ownership_doc_url', 'id_proof_url', 'tax_receipt_url', 'electricity_bill_url']) {
        if (typeof propertyContact[k] === 'string' && propertyContact[k].startsWith('data:') && propertyContact[k].length > 4096) {
          propertyContact[k] = '';
        }
      }
      if (Array.isArray(photos)) {
        photos = photos.map((ph) => {
          if (typeof ph === 'string') return ph.startsWith('data:') && ph.length > 8192 ? '' : toAbsoluteMediaUrl(req, ph);
          if (ph && typeof ph === 'object') {
            const rawU = ph.url || ph.preview || '';
            const huge = typeof rawU === 'string' && rawU.startsWith('data:') && rawU.length > 8192;
            return {
              ...ph,
              url: huge ? '' : toAbsoluteMediaUrl(req, ph.url || ph.preview),
              preview: huge ? '' : toAbsoluteMediaUrl(req, ph.preview || ph.url),
            };
          }
          return ph;
        });
      }
      return {
        ...r,
        nearby_landmarks: propertyContact,
        owner_name: propertyContact.owner_name || null,
        owner_phone: propertyContact.owner_phone || null,
        owner_whatsapp: propertyContact.owner_whatsapp || null,
        owner_email: propertyContact.owner_email || null,
        owner_alt_phone: propertyContact.owner_alt_phone || r.alternate_phone || null,
        contact_time_preference: propertyContact.contact_time_preference || null,
        cover_url: toAbsoluteMediaUrl(req, r.cover_url),
        video_url: toAbsoluteMediaUrl(req, r.video_url),
        has_video: Boolean(r.has_video || r.video_url || r.video_name),
        electricity_bill_url: toAbsoluteMediaUrl(req, r.electricity_bill_url),
        video_size_mb: '20',
        electricity_bill_uploaded: Boolean(r.has_electricity_bill || r.electricity_bill_name || r.electricity_bill_url),
        location: [r.locality, r.city].filter(Boolean).join(', ') || 'Kolkata',
        photos,
      };
    });
    const payload = { listings: parsedRows };
    await cacheSet(cacheKey, JSON.stringify(payload), 15);
    res.json(payload);
  } catch (e) { next(e); }
}

// POST /api/v1/properties (টেন্যান্ট বা ওনার যে কেউ প্রপার্টি পোস্ট করতে পারবে)
async function createProperty(req, res, next) {
  try {
    await ensureSchemaReady();
    const b = req.body;
    const title = (b.title || '').trim();
    const rent_amount = Number(b.rent_amount || b.price || 0);
    const locality = (b.locality || '').trim();
    const city = (b.city || 'Kolkata').trim();
    const exact_address = (b.exact_address || b.address || `Near ${locality}`).trim();

    if (!title) return res.status(400).json({ message: 'Property title is required' });
    if (!rent_amount || rent_amount <= 0) return res.status(400).json({ message: 'Valid rent amount is required' });
    if (!locality) return res.status(400).json({ message: 'Locality is required' });

    const rawCategory = String(b.category || 'FLAT').toUpperCase();
    const category = rawCategory.includes('PG') ? 'PG' : rawCategory.includes('ROOM') ? 'ROOM' : 'FLAT';
    const prefix = category === 'PG' ? 'PG' : category === 'ROOM' ? 'R' : 'F';
    const [[{ cnt }]] = await db.query('SELECT COUNT(*) AS cnt FROM properties');
    const property_code = `${prefix}${String(Number(cnt) + 1).padStart(2, '0')}`;
    const propId = require('crypto').randomUUID();

    const lat = Number(b.lat || 22.5726);
    const lng = Number(b.lng || 88.3639);
    const sub_type = String(b.sub_type || b.subtype || (category === 'PG' ? 'Single Sharing Bed' : category === 'ROOM' ? 'Single Room' : '2 BHK')).slice(0, 250);
    const lister_type = b.lister_type || (b.is_builder ? 'Builder' : 'Owner');
    const furnishing_status = b.furnishing_status || b.furnishing || 'Semi-furnished';
    const rawPhotos = Array.isArray(b.photos) ? b.photos : (typeof b.photos === 'string' ? parseJson(b.photos) || [] : []);
    const cover_url = pickBedroomCoverFromPhotos(rawPhotos, b.cover_url) || '/assets/images/hero-slide-1.jpg';
    const photosJson = b.photos ? (typeof b.photos === 'string' ? b.photos : JSON.stringify(b.photos)) : null;

    await db.query(
      `INSERT INTO properties
        (id, property_code, owner_id, title, category, sub_type, allowed_gender, allowed_tenant_type,
         room_sharing_capacity, bathroom_type, kitchen_available, food_included, rent_amount, advance_amount,
         contract_months, water_bill_included, electricity_bill_included, size_sqft, roof_floor_type,
         room_materials, rules_and_regulations, allow_parents_friends, nearby_landmarks,
         locality, city, exact_address, location, verification_status,
         lister_type, furnishing_status, cover_url, photos, video_url, video_name,
         electricity_bill_url, electricity_bill_name, alternate_phone)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
               ST_GeomFromText(CONCAT('POINT(', ?, ' ', ?, ')'), 4326, 'axis-order=long-lat'), 'PENDING',
               ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        propId,
        property_code,
        req.user.id,
        title,
        category,
        sub_type,
        b.allowed_gender || 'ANY',
        b.allowed_tenant_type || 'ANY',
        parseInt(b.room_sharing_capacity, 10) || 1,
        b.bathroom_type || b.bathroom || 'PRIVATE',
        b.kitchen_available !== false,
        Boolean(b.food_included),
        rent_amount,
        Number(b.advance_amount || b.deposit || 0),
        Number(b.contract_months || 6),
        Boolean(b.water_bill_included),
        Boolean(b.electricity_bill_included),
        b.size_sqft ? Number(b.size_sqft) : null,
        b.roof_floor_type || null,
        b.room_materials ? JSON.stringify(b.room_materials) : null,
        b.rules_and_regulations || (Array.isArray(b.rules) ? b.rules.join('; ') : null),
        b.allow_parents_friends !== false,
        b.nearby_landmarks ? JSON.stringify(b.nearby_landmarks) : null,
        locality,
        city,
        exact_address,
        lng,
        lat,
        lister_type,
        furnishing_status,
        cover_url,
        photosJson,
        b.video_url || null,
        b.video_name || null,
        b.electricity_bill_url || null,
        b.electricity_bill_name || null,
        b.alternate_phone || null,
      ]
    );

    // Insert owner's uploaded angle photos into property_media in parallel with Bedroom marked as cover
    try {
      if (Array.isArray(rawPhotos)) {
        const mediaQueries = rawPhotos.map((ph, idx) => {
          const mediaUrl = ph?.url || ph?.preview || (typeof ph === 'string' ? ph : '');
          if (!mediaUrl) return null;
          const roomTag = mapMediaRoomTag(ph?.label || ph?.room_tag, idx);
          const isCover = roomTag === 'BEDROOM' || idx === 0;
          return db.query(
            `INSERT INTO property_media (id, property_id, room_tag, media_type, media_url, captured_date, is_cover)
             VALUES (?, ?, ?, 'IMAGE', ?, NOW(), ?)`,
            [require('crypto').randomUUID(), propId, roomTag, mediaUrl, isCover]
          );
        }).filter(Boolean);
        if (mediaQueries.length > 0) await Promise.all(mediaQueries);
      }
    } catch (mediaErr) {
      console.warn('Could not insert into property_media:', mediaErr);
    }

    // টেন্যান্ট যদি প্রপার্টি পোস্ট করে, তাহলে তার ভূমিকা স্বয়ংক্রিয়ভাবে TENANT+OWNER অথবা TENANT+BUILDER এ রূপান্তরিত হবে
    let updatedUser = null;
    const [[currentUser]] = await db.query('SELECT * FROM users WHERE id = ?', [req.user.id]);
    if (currentUser && currentUser.role !== 'ADMIN') {
      const isBuilder = String(lister_type || '').toLowerCase().includes('builder');
      const roles = new Set(String(currentUser.role || '').toUpperCase().split(/[+|,\s]+/).filter(Boolean));
      roles.add('TENANT');
      roles.add(isBuilder ? 'BUILDER' : 'OWNER');
      const targetRole = ['TENANT', 'OWNER', 'BUILDER'].filter((role) => roles.has(role)).join('+');

      if (targetRole !== currentUser.role) {
        await db.query('UPDATE users SET role = ? WHERE id = ?', [targetRole, req.user.id]);
        invalidateUserAuthCache(req.user.id);
      }
      const [[fresh]] = await db.query(
        'SELECT id, full_name, email, phone, role, verification_status, account_status, strike_count FROM users WHERE id = ?',
        [req.user.id]
      );
      updatedUser = fresh;
    }

    // ইউজারের জন্য কনফার্মেশন নোটিফিকেশন তৈরি
    try {
      const notifId = require('crypto').randomUUID();
      await db.query(
        'INSERT INTO user_notifications (id, user_id, type, title, message) VALUES (?, ?, ?, ?, ?)',
        [
          notifId,
          req.user.id,
          'PROPERTY_SUBMITTED',
          '📋 Property Listing Submitted for Review',
          `Your property "${title}" (${property_code}) has been submitted to Admin. It is currently under verification.`,
        ]
      );
    } catch { }

    const [[created]] = await db.query(
      `SELECT p.id, p.property_code, p.owner_id, p.title, p.category, p.sub_type, p.allowed_gender,
              p.allowed_tenant_type, p.room_sharing_capacity, p.bathroom_type, p.kitchen_available,
              p.food_included, p.rent_amount, p.advance_amount, p.contract_months,
              p.water_bill_included, p.electricity_bill_included, p.size_sqft, p.roof_floor_type,
              p.room_materials, p.rules_and_regulations, p.allow_parents_friends, p.nearby_landmarks,
              p.locality, p.city, p.exact_address, p.booking_status, p.verification_status,
              p.lister_type, p.furnishing_status, p.cover_url, p.photos, p.video_url, p.video_name,
              p.electricity_bill_url, p.electricity_bill_name, p.alternate_phone, p.created_at,
              ST_Longitude(p.location) AS lng, ST_Latitude(p.location) AS lat
       FROM properties p WHERE p.id = ?`,
      [propId]
    );
    if (created) {
      created.photos = parseJson(created.photos);
      created.room_materials = parseJson(created.room_materials);
      created.nearby_landmarks = parseJson(created.nearby_landmarks);
      created.location = [created.locality, created.city].filter(Boolean).join(', ') || 'Kolkata';
    }
    const io = req.app.get('io');
    if (io && created) {
      io.emit('new_property_submitted', created);
      io.emit('property_sync', { action: 'CREATED', property: created });
    }
    try {
      await cacheFlushPrefix('search:');
      await cacheFlushPrefix('admin:');
      await cacheFlushPrefix('mylistings:');
    } catch {}
    const newToken = updatedUser ? signToken(updatedUser) : null;
    res.status(201).json({ property: created, user: updatedUser, token: newToken });
  } catch (e) {
    next(e);
  }
}

// PATCH /api/v1/properties/:id/booking-status  (owner of the listing or admin)
async function setBookingStatus(req, res, next) {
  const conn = await db.getConnection();
  try {
    await ensureSchemaReady();
    const { booking_status } = req.body;
    if (!['BOOKED', 'UNBOOKED'].includes(booking_status)) return res.status(400).json({ message: 'Invalid booking_status' });
    const [[prop]] = await conn.query('SELECT id, owner_id, title, property_code FROM properties WHERE id = ?', [req.params.id]);
    if (!prop) return res.status(404).json({ message: 'Not found' });
    if (prop.owner_id !== req.user.id && req.user.role !== 'ADMIN') return res.status(403).json({ message: 'Forbidden' });

    if (booking_status === 'BOOKED' && req.user.role !== 'ADMIN') {
      return res.status(402).json({
        message: 'Owners must complete the ₹500 Razorpay platform fee checkout before marking a property as Booked.',
        requires_payment: true,
      });
    }

    await conn.beginTransaction();
    await conn.query('UPDATE properties SET booking_status = ? WHERE id = ?', [booking_status, req.params.id]);

    let affectedTenantIds = [];
    if (booking_status === 'UNBOOKED') {
      const [lockedPayments] = await conn.query(
        `SELECT DISTINCT payer_id FROM payments
         WHERE property_id = ?
           AND COALESCE(payment_type, 'TENANT_UNLOCK') = 'TENANT_UNLOCK'
           AND status = 'SUCCESS'
           AND owner_unbooked_at IS NULL`,
        [req.params.id]
      );
      affectedTenantIds = lockedPayments.map((row) => row.payer_id).filter(Boolean);

      await conn.query(
        `UPDATE payments
         SET owner_unbooked_at = NOW()
         WHERE property_id = ?
           AND COALESCE(payment_type, 'TENANT_UNLOCK') = 'TENANT_UNLOCK'
           AND status = 'SUCCESS'
           AND owner_unbooked_at IS NULL`,
        [req.params.id]
      );
      await conn.query(
        `UPDATE payments
         SET owner_unbooked_at = NOW()
         WHERE property_id = ? AND payment_type = 'OWNER_BOOKING_FEE'
           AND status = 'SUCCESS' AND owner_unbooked_at IS NULL`,
        [req.params.id]
      );
      await conn.query(
        `UPDATE visit_bookings
         SET status = 'UNBOOKED'
         WHERE property_id = ?
           AND status IN ('REQUESTED', 'CONFIRMED', 'RESCHEDULED', 'COMPLETED', 'BOOKED')`,
        [req.params.id]
      );
    }
    await conn.commit();

    await cacheFlushPrefix('search:');
    await cacheFlushPrefix('prop:');
    await cacheFlushPrefix('admin:');
    await cacheFlushPrefix('mylistings:');

    const io = req.app.get('io');
    if (io) {
      io.emit('property_status_changed', { id: req.params.id, booking_status });
      io.emit('property_sync', { action: 'BOOKING_UPDATED', id: req.params.id, booking_status });
    }

    if (booking_status === 'UNBOOKED') {
      for (const tenantId of affectedTenantIds) {
        await dispatchUserStatusNotification(
          io,
          tenantId,
          'ACTIVE',
          0,
          null,
          'PROPERTY_UNBOOKED_REFUND_ELIGIBLE',
          '💸 Property Marked Unbooked — Refund Enabled',
          `The owner marked "${prop.title}" (${prop.property_code}) as Unbooked. You can now click Request Refund under your visit schedule.`
        );
        if (io) {
          io.to(`user:${tenantId}`).emit('visit_status_updated', {
            property_id: req.params.id,
            status: 'UNBOOKED',
            refund_eligible: true,
          });
        }
      }
    }

    res.json({ message: 'Updated', booking_status, refund_unlocked_tenants: affectedTenantIds.length });
  } catch (e) {
    try { await conn.rollback(); } catch {}
    next(e);
  } finally {
    conn.release();
  }
}

// DELETE /api/v1/properties/:id  (owner cannot delete VERIFIED listings; admin can, with audit log)
async function deleteProperty(req, res, next) {
  try {
    const [[prop]] = await db.query('SELECT owner_id, verification_status FROM properties WHERE id = ?', [req.params.id]);
    if (!prop) return res.status(404).json({ message: 'Not found' });
    const isAdmin = req.user.role === 'ADMIN';
    const isOwner = prop.owner_id === req.user.id;
    if (!isAdmin && !isOwner) return res.status(403).json({ message: 'Forbidden' });
    if (prop.verification_status === 'VERIFIED' && !isAdmin) {
      return res.status(403).json({ message: 'Verified listings can only be deleted by Administration' });
    }
    try { await db.query('DELETE FROM property_media WHERE property_id = ?', [req.params.id]); } catch {}
    try { await db.query('DELETE FROM visit_bookings WHERE property_id = ?', [req.params.id]); } catch {}
    try { await db.query('DELETE FROM visits WHERE property_id = ?', [req.params.id]); } catch {}
    try { await db.query('DELETE FROM ratings WHERE property_id = ?', [req.params.id]); } catch {}
    try { await db.query('DELETE FROM messages WHERE property_id = ?', [req.params.id]); } catch {}
    try { await db.query('DELETE FROM chat_messages WHERE property_id = ?', [req.params.id]); } catch {}
    try { await db.query('DELETE FROM payments WHERE property_id = ?', [req.params.id]); } catch {}
    await db.query('DELETE FROM properties WHERE id = ?', [req.params.id]);

    try {
      await cacheFlushPrefix('search:');
      await cacheFlushPrefix('prop:');
      await cacheFlushPrefix('admin:');
      await cacheFlushPrefix('mylistings:');
    } catch {}

    const io = req.app.get('io');
    if (io) {
      io.emit('property_deleted', { id: req.params.id });
    }

    if (isAdmin) {
      await db.query(
        "INSERT INTO admin_audit_log (admin_id, action, target_type, target_id, details) VALUES (?, 'DELETE_PROPERTY', 'PROPERTY', ?, ?)",
        [req.user.id, req.params.id, JSON.stringify({ reason: req.body?.reason || 'admin_delete' })]
      );
    }
    res.json({ message: 'Property deleted' });
  } catch (e) { next(e); }
}

// POST /api/v1/properties/:id/media  (owner; multer upload applied in route)
async function addMedia(req, res, next) {
  try {
    const [[prop]] = await db.query('SELECT owner_id FROM properties WHERE id = ?', [req.params.id]);
    if (!prop || prop.owner_id !== req.user.id) return res.status(403).json({ message: 'Forbidden' });
    const { room_tag = 'EXTERIOR', captured_date, media_type = 'IMAGE', is_cover = false } = req.body;
    const file = req.file;
    const media_url = file ? `/uploads/${file.filename}` : req.body.media_url;
    if (!media_url) return res.status(400).json({ message: 'Provide an uploaded file or media_url' });
    await db.query(
      'INSERT INTO property_media (property_id, room_tag, media_type, media_url, captured_date, is_cover) VALUES (?, ?, ?, ?, ?, ?)',
      [req.params.id, room_tag, media_type, media_url, captured_date || new Date().toISOString().slice(0, 10), Boolean(is_cover)]
    );
    res.status(201).json({ message: 'Media added', media_url });
  } catch (e) { next(e); }
}

// PATCH /api/v1/properties/:id/video  (owner replaces/reuploads walkthrough video)
async function replacePropertyVideo(req, res, next) {
  try {
    const file = req.file;
    if (!file || !String(file.mimetype || '').startsWith('video/')) {
      return res.status(400).json({ message: 'Choose a video file to upload.' });
    }
    const [[prop]] = await db.query('SELECT owner_id FROM properties WHERE id = ?', [req.params.id]);
    if (!prop) return res.status(404).json({ message: 'Property not found' });
    if (prop.owner_id !== req.user.id) return res.status(403).json({ message: 'Only the property owner can replace this video.' });

    const videoUrl = `/uploads/${file.filename}`;
    await db.query('UPDATE properties SET video_url = ?, video_name = ? WHERE id = ?', [videoUrl, file.originalname, req.params.id]);
    await cacheFlushPrefix('prop:');
    res.json({ message: 'Walkthrough video saved', video_url: toAbsoluteMediaUrl(req, videoUrl), video_name: file.originalname });
  } catch (e) { next(e); }
}

module.exports = { getProperty, myListings, createProperty, setBookingStatus, deleteProperty, addMedia, replacePropertyVideo };
