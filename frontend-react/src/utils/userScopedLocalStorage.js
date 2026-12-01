export function getUserScopedStorageKey(baseKey, userId) {
  return userId ? `${baseKey}_${userId}` : baseKey;
}

export function readUserScopedStorage(baseKey, userId) {
  const scopedKey = getUserScopedStorageKey(baseKey, userId);
  const scopedValue = localStorage.getItem(scopedKey);
  if (scopedValue !== null) return scopedValue;

  const legacyValue = userId ? localStorage.getItem(baseKey) : null;
  if (legacyValue !== null) {
    localStorage.setItem(scopedKey, legacyValue);
    localStorage.removeItem(baseKey);
    return legacyValue;
  }
  return '[]';
}
