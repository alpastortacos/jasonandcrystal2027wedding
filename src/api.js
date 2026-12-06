export const APPS_SCRIPT_URL = (import.meta.env.VITE_APPS_SCRIPT_URL || '').trim();
export const RSVP_ENABLED = Boolean(APPS_SCRIPT_URL);

const CACHE_KEY = 'wedding-content';

/** Turns a Sheet path such as "photos/x.jpg" into a URL that works under the GitHub Pages base path. */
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
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return res.json();
}

/** Loads site content from the Google Sheet, falling back to the bundled content.json. */
export async function getContent() {
  let data;
  if (APPS_SCRIPT_URL) {
    try {
      data = await getJson(`${APPS_SCRIPT_URL}?action=content`);
      if (data.error) throw new Error(data.error);
    } catch (err) {
      console.warn('Sheet content unavailable, using bundled content.json', err);
      data = null;
    }
  }
  if (!data) data = await getJson(asset('content.json'));
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(data));
  } catch {
    /* storage full or disabled */
  }
  return data;
}

export async function lookupGuest(name) {
  return getJson(`${APPS_SCRIPT_URL}?action=lookup&q=${encodeURIComponent(name)}`);
}

export async function submitRsvp(payload) {
  // text/plain avoids a CORS preflight, which Apps Script cannot answer.
  return getJson(APPS_SCRIPT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload),
  });
}
