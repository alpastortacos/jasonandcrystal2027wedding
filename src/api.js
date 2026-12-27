// The site's own Vercel functions (api/). Same origin, so plain JSON requests with no CORS workarounds.
const API = '/api';
const CACHE_KEY = 'wedding-content';

/** Turns a Sheet path such as "photos/x.jpg" into a URL that works under the site's base path. */
export function asset(path) {
  if (!path) return '';
  if (/^(https?:|data:|blob:)/.test(path)) return path;
  return import.meta.env.BASE_URL + path.replace(/^\//, '');
}

/** Last content seen in this browser, for an instant first paint. */
export function cachedContent() {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
  } catch {
    return null;
  }
}

async function getJson(url, options) {
  const res = await fetch(url, options);
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new Error((data && data.error) || `Request failed (${res.status})`);
  return data;
}

/**
 * The same filtering the server's buildContent() applies, for the bundled content.json fallback:
 * invite-only schedule rows and private_ settings never render.
 */
function publicOnly(c) {
  const settings = Object.fromEntries(Object.entries(c.settings || {}).filter(([k]) => !k.startsWith('private_')));
  const schedule = (c.schedule || []).filter((r) => (r.visibility || 'public') === 'public');
  return { ...c, settings, schedule };
}

/**
 * Loads site content from the Google Sheet (through /api/content), falling back to the bundled
 * content.json. `rsvpEnabled` is true only when the Sheet answered, because RSVPs need it too.
 */
export async function getContent() {
  let data = null;
  try {
    const res = await fetch(`${API}/content`);
    // 204 means no Sheet is connected yet: use content.json quietly.
    if (res.status !== 204) {
      if (!res.ok) throw new Error(`Request failed (${res.status})`);
      data = { ...(await res.json()), rsvpEnabled: true };
    }
  } catch (err) {
    console.warn('Sheet content unavailable, using bundled content.json', err);
  }
  if (!data) data = { ...publicOnly(await getJson(asset('content.json'))), rsvpEnabled: false };
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(data));
  } catch {
    /* storage full or disabled */
  }
  return data;
}

export async function lookupGuest(name) {
  return getJson(`${API}/lookup?q=${encodeURIComponent(name)}`);
}

export async function submitRsvp(payload) {
  return getJson(`${API}/rsvp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}
