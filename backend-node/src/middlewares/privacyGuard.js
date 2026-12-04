const db = require('../config/db');

/**
 * Privacy guard: exact address + owner contact details are only sent to the
 * frontend when the tenant has an active SUCCESS payment for this property,
 * or the requester is the property owner/admin.
 * Attaches req.isPropertyUnlocked.
 */
async function applyPropertyPrivacy(req, res, next) {
  try {
    const propertyId = req.params.id;
    const userId = req.user ? req.user.id : null;
    const userRole = String(req.user ? req.user.role : 'GUEST').toUpperCase();

    let isUnlocked = false;
    let canViewPrivate = false;

    if (userRole === 'ADMIN') {
      canViewPrivate = true;
    } else if (userId && (userRole.includes('OWNER') || userRole.includes('BUILDER'))) {
      const [[prop]] = await db.query('SELECT owner_id FROM properties WHERE id = ?', [propertyId]);
      if (prop && prop.owner_id === userId) {
        // Owners can inspect their own submitted details, but this is not a
        // tenant unlock payment and must not enable tenant-only actions.
        canViewPrivate = true;
      } else {
        const [payments] = await db.query(
          `SELECT id FROM payments
           WHERE payer_id = ? AND property_id = ?
             AND COALESCE(payment_type, 'TENANT_UNLOCK') = 'TENANT_UNLOCK'
             AND status = 'SUCCESS'
             AND owner_unbooked_at IS NULL
           LIMIT 1`,
          [userId, propertyId]
        );
        isUnlocked = payments.length > 0;
      }
    } else if (userId) {
      const [payments] = await db.query(
        `SELECT id FROM payments
         WHERE payer_id = ? AND property_id = ?
           AND COALESCE(payment_type, 'TENANT_UNLOCK') = 'TENANT_UNLOCK'
           AND status = 'SUCCESS'
           AND owner_unbooked_at IS NULL
         LIMIT 1`,
        [userId, propertyId]
      );
      isUnlocked = payments.length > 0;
    }

    req.isPropertyUnlocked = isUnlocked;
    req.canViewPropertyPrivate = canViewPrivate || isUnlocked;
    next();
  } catch (error) {
    next(error);
  }
}

/** Strip private fields from a property row based on req.isPropertyUnlocked and user role */
function maskProperty(property, isUnlocked, user = null) {
  if (!property) return property;
  const masked = { ...property };

  const isAdmin = user && user.role === 'ADMIN';
  const isOwner = user && (user.id === property.owner_id || user.id === property.ownerId);

  // Electricity bill, identity/ownership docs and raw verification video are ALWAYS hidden from public tenants
  if (!isAdmin && !isOwner) {
    masked.electricity_bill_url = null;
    masked.electricity_bill_name = null;
    masked.electricity_bill_uploaded = false;
    masked.ownership_doc_url = null;
    masked.id_proof_url = null;
    masked.tax_receipt_url = null;
    masked.video_url = null; // hide raw owner video from public tenants
  }

  if (isUnlocked) return masked;
  masked.exact_address = null;
  masked.location = null; // never leak lat/lng pre-payment
  masked.owner_phone = null;
  masked.owner_whatsapp = null;
  masked.owner_email = null;
  masked.owner_alt_phone = null;
  masked.alternate_phone = null;
  masked.owner_address = null;
  masked.privacy_locked = true;
  return masked;
}

module.exports = { applyPropertyPrivacy, maskProperty };
