const env = import.meta.env;
const clean = (v) => (v ?? '').trim();

export const config = {
  tileUrl: clean(env.VITE_TILE_URL) || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  nominatimUrl: clean(env.VITE_NOMINATIM_URL) || 'https://nominatim.openstreetmap.org',
  overpassUrl: clean(env.VITE_OVERPASS_URL) || 'https://overpass-api.de/api/interpreter',
  supabaseUrl: clean(env.VITE_SUPABASE_URL),
  supabaseKey: clean(env.VITE_SUPABASE_PUBLISHABLE_KEY),
  center: {
    lat: Number(clean(env.VITE_DEFAULT_LAT) || 27.7103),
    lng: Number(clean(env.VITE_DEFAULT_LNG) || 85.3222),
  },
};

function isSecretKey(key) {
  if (key.startsWith('sb_secret_')) return true;
  try {
    return JSON.parse(atob(key.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role === 'service_role';
  } catch {
    return false;
  }
}

export function configProblems(c = config) {
  const problems = [];
  if (!c.supabaseUrl) problems.push(['VITE_SUPABASE_URL', 'is missing']);
  else if (!/^https?:\/\/\S+$/.test(c.supabaseUrl)) problems.push(['VITE_SUPABASE_URL', 'is not a web address']);
  if (!c.supabaseKey) problems.push(['VITE_SUPABASE_PUBLISHABLE_KEY', 'is missing']);
  else if (isSecretKey(c.supabaseKey)) {
    problems.push(['VITE_SUPABASE_PUBLISHABLE_KEY', 'is a SECRET key. Remove it, rotate it in Supabase, and use the publishable key']);
  }
  return problems;
}
