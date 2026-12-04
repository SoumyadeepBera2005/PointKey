// OpenStreetMap (Nominatim + Overpass API) location & landmark service
// Provides strictly bounded location-wise suggestions for More/Crossings,
// Bazaars/Markets, Schools, Colleges, and Localities.

const BOUNDS_CACHE = new Map();
const LANDMARKS_CACHE = new Map();
const STORAGE_PREFIX = 'prent_osm_v2_';
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

export function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function isBigMetro(name) {
  return ['kolkata', 'mumbai', 'delhi', 'new delhi', 'bangalore', 'bengaluru', 'hyderabad', 'chennai', 'pune'].includes(
    String(name || '').toLowerCase().trim()
  );
}

function buildBoundsFromCenter(lat, lng, isMetro) {
  const latDelta = isMetro ? 0.14 : 0.065;
  const lngDelta = isMetro ? 0.14 : 0.065;
  return {
    center: { lat, lng },
    minLat: lat - latDelta,
    maxLat: lat + latDelta,
    minLng: lng - lngDelta,
    maxLng: lng + lngDelta,
    radiusMeters: isMetro ? 8000 : 5000,
    maxRadiusKm: isMetro ? 22 : 10,
  };
}

export async function resolveLocationBounds(locationName, knownCenter = null, signal) {
  const key = String(locationName || '').trim().toLowerCase();
  if (!key || ['all cities', 'all locations', 'all'].includes(key)) return null;

  if (knownCenter && Number.isFinite(knownCenter.lat) && Number.isFinite(knownCenter.lng)) {
    const bounds = buildBoundsFromCenter(knownCenter.lat, knownCenter.lng, isBigMetro(key));
    BOUNDS_CACHE.set(key, bounds);
    return bounds;
  }

  if (BOUNDS_CACHE.has(key)) return BOUNDS_CACHE.get(key);

  try {
    const params = new URLSearchParams({
      q: `${locationName}, India`,
      format: 'jsonv2',
      limit: '1',
      countrycodes: 'in',
    });
    const res = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
      signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const data = await res.json();
    const first = Array.isArray(data) ? data[0] : null;
    if (!first) return null;
    const lat = Number(first.lat);
    const lng = Number(first.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    const bounds = buildBoundsFromCenter(lat, lng, isBigMetro(key));
    BOUNDS_CACHE.set(key, bounds);
    return bounds;
  } catch {
    return null;
  }
}

function classifyOsmTags(tags = {}, name = '') {
  const amenity = String(tags.amenity || '').toLowerCase();
  const shop = String(tags.shop || '').toLowerCase();
  const highway = String(tags.highway || '').toLowerCase();
  const railway = String(tags.railway || '').toLowerCase();
  const place = String(tags.place || '').toLowerCase();
  const nameLower = name.toLowerCase();

  if (amenity === 'college' || amenity === 'university' || /\b(college|university|institute|polytechnic)\b/i.test(nameLower)) {
    return { kind: 'college', group: 'School / College', isPointOfInterest: true };
  }
  if (amenity === 'school' || /\b(school|vidyalaya|academy|high school)\b/i.test(nameLower)) {
    return { kind: 'school', group: 'School / College', isPointOfInterest: true };
  }
  if (
    amenity === 'marketplace' ||
    shop === 'mall' ||
    shop === 'supermarket' ||
    shop === 'department_store' ||
    /\b(bazar|bazaar|market|haat|mall)\b/i.test(nameLower)
  ) {
    return { kind: 'bazaar', group: 'Bazaar / Market', isPointOfInterest: true };
  }
  if (
    highway === 'bus_stop' ||
    railway === 'station' ||
    railway === 'halt' ||
    tags.junction ||
    /\b(more|mor|crossing|chowk|stand|station|metro|phari)\b/i.test(nameLower)
  ) {
    return {
      kind: railway ? 'station' : 'more',
      group: 'More / Crossing',
      isPointOfInterest: true,
    };
  }
  if (place) {
    return { kind: 'locality', group: 'Area / Locality', isPointOfInterest: false };
  }
  return { kind: 'landmark', group: 'More / Crossing', isPointOfInterest: true };
}

export async function fetchOsmAreaLandmarks(locationName, bounds, signal) {
  const key = String(locationName || '').trim().toLowerCase();
  if (!key || !bounds?.center) return [];

  if (LANDMARKS_CACHE.has(key)) return LANDMARKS_CACHE.get(key);

  try {
    const rawCached = localStorage.getItem(`${STORAGE_PREFIX}${key}`);
    if (rawCached) {
      const parsed = JSON.parse(rawCached);
      if (parsed && Date.now() - parsed.ts < CACHE_TTL_MS && Array.isArray(parsed.items)) {
        LANDMARKS_CACHE.set(key, parsed.items);
        return parsed.items;
      }
    }
  } catch {
    // Ignore storage read errors
  }

  const { lat, lng } = bounds.center;
  const r = bounds.radiusMeters || 5000;
  const query = `
[out:json][timeout:14];
(
  node["place"~"suburb|neighbourhood|quarter|locality|village|hamlet"]["name"](around:${r},${lat},${lng});
  node["highway"~"bus_stop|traffic_signals|crossing"]["name"](around:${r},${lat},${lng});
  node["amenity"~"bus_station|school|college|university|marketplace"]["name"](around:${r},${lat},${lng});
  node["public_transport"~"platform|stop_position"]["name"](around:${r},${lat},${lng});
  node["railway"~"station|halt"]["name"](around:${r},${lat},${lng});
  node["junction"]["name"](around:${r},${lat},${lng});
  node["name"~"More|Mor|Crossing|Bazar|Bazaar|Market|Haat",i](around:${r},${lat},${lng});
  way["amenity"~"school|college|university|marketplace"]["name"](around:${r},${lat},${lng});
  nwr["landuse"="retail"]["name"](around:${r},${lat},${lng});
  nwr["shop"~"mall|supermarket"]["name"](around:${r},${lat},${lng});
);
out center 220;
`;

  const endpoints = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
  ];

  for (const endpoint of endpoints) {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: `data=${encodeURIComponent(query)}`,
        signal,
      });
      if (!res.ok) continue;
      const data = await res.json();
      const elements = Array.isArray(data?.elements) ? data.elements : [];
      const seen = new Set();
      const items = [];

      for (const el of elements) {
        const tags = el.tags || {};
        const name = String(tags['name:en'] || tags.name || '').trim();
        if (!name || name.length < 2) continue;
        const normKey = name.toLowerCase();
        if (seen.has(normKey)) continue;
        const elLat = Number(el.lat ?? el.center?.lat);
        const elLng = Number(el.lon ?? el.center?.lon);
        if (!Number.isFinite(elLat) || !Number.isFinite(elLng)) continue;
        if (haversineKm(lat, lng, elLat, elLng) > (bounds.maxRadiusKm || 10)) continue;

        seen.add(normKey);
        const cls = classifyOsmTags(tags, name);
        items.push({
          name,
          label: `${name}, ${locationName}`,
          kind: cls.kind,
          group: cls.group,
          isPointOfInterest: cls.isPointOfInterest,
          coordinates: { lat: elLat, lng: elLng },
        });
      }

      // Sort: More/Locality first, then Bazaar, then School/College
      const order = { 'Area / Locality': 0, 'More / Crossing': 1, 'Bazaar / Market': 2, 'School / College': 3 };
      items.sort((a, b) => (order[a.group] ?? 9) - (order[b.group] ?? 9) || a.name.localeCompare(b.name));

      LANDMARKS_CACHE.set(key, items);
      try {
        localStorage.setItem(`${STORAGE_PREFIX}${key}`, JSON.stringify({ ts: Date.now(), items }));
      } catch {
        // Ignore storage quota errors
      }
      return items;
    } catch (err) {
      if (err?.name === 'AbortError') return [];
    }
  }
  return [];
}

export async function searchOsmBoundedPlaces(typedQuery, locationName, bounds, signal) {
  const q = String(typedQuery || '').trim();
  if (q.length < 2) return [];

  const runNominatim = async (useBounded) => {
    const params = new URLSearchParams({
      q: locationName && !['All Cities', 'All Locations', 'All'].includes(locationName) ? `${q}, ${locationName}` : `${q}, India`,
      format: 'jsonv2',
      addressdetails: '1',
      countrycodes: 'in',
      limit: '25',
      'accept-language': 'en',
    });

    if (bounds && useBounded) {
      params.set('viewbox', `${bounds.minLng},${bounds.maxLat},${bounds.maxLng},${bounds.minLat}`);
      params.set('bounded', '1');
    }

    const res = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
      signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return [];
    const rows = await res.json();
    return Array.isArray(rows) ? rows : [];
  };

  try {
    let rows = await runNominatim(true);
    if (rows.length < 3 && locationName && !['All Cities', 'All Locations', 'All'].includes(locationName)) {
      const extra = await runNominatim(false);
      rows = [...rows, ...extra];
    }

    const seen = new Set();
    const results = [];
    for (const row of rows) {
      const lat = Number(row.lat);
      const lng = Number(row.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

      if (bounds?.center && haversineKm(bounds.center.lat, bounds.center.lng, lat, lng) > (bounds.maxRadiusKm || 12)) {
        continue;
      }

      const addr = row.address || {};
      const name = String(row.name || addr.suburb || addr.neighbourhood || addr.road || '').trim();
      if (!name) continue;
      const key = name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);

      const tags = {
        amenity: row.type === 'school' || row.type === 'college' || row.type === 'university' || row.type === 'marketplace' ? row.type : undefined,
        shop: row.class === 'shop' ? row.type : undefined,
        highway: row.type === 'bus_stop' ? 'bus_stop' : undefined,
        railway: row.class === 'railway' ? row.type : undefined,
        place: row.class === 'place' ? row.type : undefined,
      };
      const cls = classifyOsmTags(tags, name);
      const contextParts = [...new Set([addr.suburb, addr.city_district, addr.city || addr.town || addr.village, addr.state].filter((p) => p && p !== name))];

      results.push({
        name,
        label: [name, ...contextParts].join(', '),
        kind: cls.kind,
        group: cls.group,
        isPointOfInterest: cls.isPointOfInterest,
        coordinates: { lat, lng },
      });
    }
    return results;
  } catch {
    return [];
  }
}
