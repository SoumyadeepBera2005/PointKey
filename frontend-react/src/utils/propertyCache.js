// Lightweight in-memory property cache so navigating between Home, Search,
// PropertyDetails, PaymentCheckout, and VisitBooking renders instantaneously.
const propertyStore = new Map();

export function cacheProperty(prop) {
  if (!prop || !prop.id) return;
  const key = String(prop.id);
  const existing = propertyStore.get(key) || {};
  propertyStore.set(key, { ...existing, ...prop });
  if (prop.property_code) {
    propertyStore.set(String(prop.property_code), { ...existing, ...prop });
  }
}

export function cacheProperties(list) {
  if (!Array.isArray(list)) return;
  for (const item of list) {
    cacheProperty(item);
  }
}

export function getCachedProperty(id) {
  if (!id) return null;
  return propertyStore.get(String(id)) || null;
}
