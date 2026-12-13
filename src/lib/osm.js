// OpenStreetMap data: Nominatim for search and lookup, Overpass for shops in view.
// Both are free shared services. Usage rules:
//   https://operations.osmfoundation.org/policies/nominatim/  (no autocomplete, max 1 request/second)
//   https://dev.overpass-api.de/overpass-doc/en/preface/commons.html
// The browser sends this site's address as the Referer, which identifies the app.
import { config } from './config';

const TYPES = { N: 'node', W: 'way', R: 'relation' };
const REVIEWABLE = ['shop', 'amenity', 'healthcare', 'office', 'craft', 'tourism', 'leisure'];
const CACHE_MS = 30 * 86_400_000;

export const osmId = (type, id) => `osm:${type}/${id}`;

// "osm:node/12" -> "N12". Returns null for anything else, such as an old Google Place ID.
export function lookupCode(shopId) {
  const match = /^osm:(node|way|relation)\/(\d+)$/.exec(shopId);
  return match ? `${match[1][0].toUpperCase()}${match[2]}` : null;
}

export function fromNominatim(r) {
  const type = TYPES[r.osm_type?.[0]?.toUpperCase()];
  const parts = (r.display_name ?? '').split(', ');
  const name = r.name || parts[0] || 'Unnamed place';
  const box = r.boundingbox?.map(Number);
  return {
    id: osmId(type, r.osm_id),
    name,
    address: (parts[0] === name ? parts.slice(1) : parts).join(', '),
    location: { lat: Number(r.lat), lng: Number(r.lon) },
    bounds: box ? [[box[0], box[2]], [box[1], box[3]]] : null,
    // Towns and roads can be searched for, but only businesses can be reviewed.
    reviewable: REVIEWABLE.includes(r.category),
  };
}

export function fromOverpass(e) {
  const tags = e.tags ?? {};
  const at = e.center ?? e;
  const kind = (tags.shop ?? tags.amenity ?? 'shop').replace(/_/g, ' ');
  return {
    id: osmId(e.type, e.id),
    name: tags['name:en'] || tags.name || `Unnamed ${kind}`,
    address: tags['addr:full'] || [tags['addr:housenumber'], tags['addr:street'], tags['addr:city']].filter(Boolean).join(', '),
    location: { lat: at.lat, lng: at.lon },
    reviewable: true,
  };
}

const CATEGORIES = [
  [/^(pharmacy|pharmacies|chemists?|medical( (shops?|stores?))?|drug ?stores?)$/i, 'pharmacy'],
  [/^(grocery|groceries|grocery (shops?|stores?)|supermarkets?)$/i, 'grocery'],
  [/^(convenience( (shops?|stores?))?)$/i, 'convenience'],
  [/^(shops?|stores?)$/i, 'all'],
];
export const categoryOf = (query) => CATEGORIES.find(([re]) => re.test(query.trim()))?.[1] ?? null;

const SELECTORS = {
  pharmacy: ['["amenity"="pharmacy"]', '["shop"~"^(chemist|medical_supply)$"]'],
  grocery: ['["shop"~"^(supermarket|grocery|general)$"]'],
  convenience: ['["shop"="convenience"]'],
};
SELECTORS.all = [...SELECTORS.pharmacy, ...SELECTORS.convenience,
  '["shop"~"^(supermarket|grocery|general|department_store|variety_store)$"]'];

export function overpassQuery(category, { south, west, north, east }) {
  const box = [south, west, north, east].map((n) => n.toFixed(5)).join(',');
  return `[out:json][timeout:20];(${SELECTORS[category].map((s) => `nwr${s}(${box});`).join('')});out center 80;`;
}

// Runs requests one after another, at least `gap` ms apart.
export function createQueue(gap) {
  let tail = Promise.resolve();
  let last = 0;
  return (task) => {
    const run = tail.then(async () => {
      const wait = last + gap - Date.now();
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      last = Date.now();
      return task();
    });
    tail = run.catch(() => {});
    return run;
  };
}
const nominatimQueue = createQueue(1100);
const overpassQueue = createQueue(2000);

async function request(url, options) {
  const res = await fetch(url, { ...options, signal: AbortSignal.timeout(25000) });
  if ([429, 502, 503, 504].includes(res.status)) throw new Error('The free map service is busy. Wait a minute, then try again.');
  if (!res.ok) {
    console.warn(`Map service ${new URL(url).host} answered HTTP ${res.status}`);
    throw new Error(`The map search service refused the request (HTTP ${res.status}). Try again later.`);
  }
  return res.json();
}

// Public Overpass servers differ in what they accept, so the default list is tried in order.
const OVERPASS_MIRRORS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];
let preferred = 0; // index of the mirror that worked last, so a down server is not retried first every time
async function overpass(query) {
  const urls = config.overpassUrl === OVERPASS_MIRRORS[0] ? OVERPASS_MIRRORS : [config.overpassUrl];
  let failure;
  for (let n = 0; n < urls.length; n++) {
    const i = (preferred + n) % urls.length;
    try {
      const data = await request(urls[i], {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: `data=${encodeURIComponent(query)}`,
      });
      preferred = i;
      return data;
    } catch (e) {
      failure = e;
    }
  }
  throw failure;
}

export function searchError(error) {
  if (!navigator.onLine) return 'You appear to be offline. Check your connection and try again.';
  if (error?.message?.includes('map ')) return error.message;
  return 'Search could not reach the map service. Check your connection and try again.';
}

function nominatim(path, params) {
  if (config.nominatimUrl === 'off') return Promise.reject(new Error('Place search is switched off for this map service.'));
  const url = `${config.nominatimUrl}/${path}?${new URLSearchParams({ format: 'jsonv2', ...params })}`;
  return nominatimQueue(() => request(url));
}

// Saved places are cached so the same question is not asked twice.
const cacheKey = (id) => `flowmap:${id}`;
export function remember(shop) {
  try { localStorage.setItem(cacheKey(shop.id), JSON.stringify({ at: Date.now(), shop })); } catch { /* storage unavailable */ }
  return shop;
}
export function recall(id) {
  try {
    const hit = JSON.parse(localStorage.getItem(cacheKey(id)));
    return hit && Date.now() - hit.at < CACHE_MS ? hit.shop : null;
  } catch {
    return null;
  }
}

const searches = new Map();
export async function searchPlaces(query, bounds) {
  const viewbox = bounds ? [bounds.west, bounds.north, bounds.east, bounds.south].map((n) => n.toFixed(3)).join(',') : '';
  const key = `${query.toLowerCase()}|${viewbox}`;
  if (!searches.has(key)) {
    const found = await nominatim('search', { q: query, limit: 15, ...(viewbox && { viewbox }) });
    searches.set(key, found.map(fromNominatim));
  }
  return searches.get(key);
}

// Backup for Overpass: Nominatim can also list shops inside the visible area.
const NOMINATIM_TERMS = {
  pharmacy: ['pharmacy'],
  grocery: ['supermarket', 'grocery store'],
  convenience: ['convenience store'],
  all: ['pharmacy', 'convenience store', 'supermarket'],
};
async function shopsViaNominatim(category, { south, west, north, east }) {
  const viewbox = [west, north, east, south].map((n) => n.toFixed(5)).join(',');
  const seen = new Map();
  for (const q of NOMINATIM_TERMS[category]) {
    const rows = await nominatim('search', { q, limit: 40, viewbox, bounded: 1 });
    for (const r of rows) {
      const shop = fromNominatim(r);
      if (shop.reviewable && !seen.has(shop.id)) seen.set(shop.id, shop);
    }
  }
  return [...seen.values()];
}

const nearby = new Map();
export async function shopsInArea(category, bounds) {
  const query = overpassQuery(category, bounds);
  if (!nearby.has(query)) {
    let found;
    try {
      if (config.overpassUrl === 'off') throw new Error('off');
      const data = await overpassQueue(() => overpass(query));
      found = data.elements.map(fromOverpass);
    } catch (overpassError) {
      // Overpass is down or switched off: use Nominatim instead.
      try {
        found = await shopsViaNominatim(category, bounds);
      } catch {
        throw overpassError.message === 'off' ? new Error('Nearby shops are switched off for this map service.') : overpassError;
      }
    }
    nearby.set(query, found);
  }
  return nearby.get(query);
}

// Looks up names, addresses and positions by ID, up to 50 per request.
export async function lookupShops(ids) {
  const found = ids.map(recall).filter(Boolean);
  const codes = ids.filter((id) => !recall(id)).map(lookupCode).filter(Boolean);
  for (let i = 0; i < codes.length; i += 50) {
    const rows = await nominatim('lookup', { osm_ids: codes.slice(i, i + 50).join(',') });
    found.push(...rows.map((r) => remember(fromNominatim(r))));
  }
  return found;
}

const pending = new Map();
export function getShop(id) {
  const hit = recall(id);
  if (hit) return Promise.resolve(hit);
  if (!pending.has(id)) {
    const task = lookupShops([id]).then(([shop]) => {
      if (!shop) throw new Error('Place not found');
      return shop;
    });
    task.finally(() => pending.delete(id)).catch(() => {});
    pending.set(id, task);
  }
  return pending.get(id);
}
