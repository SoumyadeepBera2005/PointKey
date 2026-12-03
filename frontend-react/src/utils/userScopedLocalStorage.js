const memoryScopedStore = new Map();

function sanitizeImageUrl(url) {
  const s = typeof url === 'string' ? url.trim() : '';
  if (!s || s.startsWith('data:') || s.length > 1024) return '';
  return s;
}

export function compactSavedPropertyEntry(entry) {
  if (!entry) return null;
  if (typeof entry !== 'object') return String(entry);
  const id = entry.id ?? entry.property_id;
  if (!id) return null;
  const cover = sanitizeImageUrl(entry.cover_url || entry.image);
  return {
    id: String(id),
    property_code: entry.property_code || undefined,
    title: entry.title || entry.property_title || 'Verified Property',
    property_title: entry.property_title || entry.title || 'Verified Property',
    locality: entry.locality || entry.location || '',
    location: entry.location || entry.locality || '',
    city: entry.city || '',
    rent: Number(entry.rent ?? entry.rent_amount ?? entry.price ?? 0) || 0,
    rent_amount: Number(entry.rent_amount ?? entry.rent ?? entry.price ?? 0) || 0,
    ...(cover ? { cover_url: cover, image: cover } : {}),
  };
}

function pruneBloatedLocalStorage(exceptKey) {
  try {
    const bloatPrefixes = ['prent_recent_homes', 'prent_pending_admin_properties', 'prent_verified_admin_properties'];
    for (let i = localStorage.length - 1; i >= 0; i -= 1) {
      const k = localStorage.key(i);
      if (!k || k === exceptKey) continue;
      if (bloatPrefixes.some((p) => k.startsWith(p))) {
        try {
          const val = localStorage.getItem(k);
          if (val && val.length > 50000) {
            localStorage.removeItem(k);
          }
        } catch { /* ignore */ }
      }
    }
  } catch { /* ignore */ }
}

export function getUserScopedStorageKey(baseKey, userId) {
  return userId ? `${baseKey}_${userId}` : baseKey;
}

export function readUserScopedStorage(baseKey, userId) {
  const scopedKey = getUserScopedStorageKey(baseKey, userId);
  try {
    const scopedValue = localStorage.getItem(scopedKey);
    if (scopedValue !== null) {
      memoryScopedStore.set(scopedKey, scopedValue);
      return scopedValue;
    }

    const legacyValue = userId ? localStorage.getItem(baseKey) : null;
    if (legacyValue !== null) {
      memoryScopedStore.set(scopedKey, legacyValue);
      try {
        localStorage.setItem(scopedKey, legacyValue);
        localStorage.removeItem(baseKey);
      } catch { /* quota fallback stays in memoryScopedStore */ }
      return legacyValue;
    }
  } catch { /* fall through to memory */ }

  return memoryScopedStore.get(scopedKey) || '[]';
}

export function writeUserScopedStorage(baseKey, userId, list) {
  const scopedKey = getUserScopedStorageKey(baseKey, userId);
  const compactList = (Array.isArray(list) ? list : [])
    .map(compactSavedPropertyEntry)
    .filter(Boolean);
  const serialized = JSON.stringify(compactList);
  memoryScopedStore.set(scopedKey, serialized);

  try {
    localStorage.setItem(scopedKey, serialized);
    return true;
  } catch {
    pruneBloatedLocalStorage(scopedKey);
    try {
      localStorage.setItem(scopedKey, serialized);
      return true;
    } catch {
      // Ultra-compact fallback with IDs + titles only
      try {
        const minimal = JSON.stringify(
          compactList.map((item) =>
            typeof item === 'object'
              ? { id: item.id, title: item.title, locality: item.locality, city: item.city, rent_amount: item.rent_amount }
              : item
          )
        );
        memoryScopedStore.set(scopedKey, minimal);
        localStorage.setItem(scopedKey, minimal);
        return true;
      } catch {
        return false;
      }
    }
  }
}
