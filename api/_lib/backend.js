// Google Sheets (through a service account) and RSVP email (through Resend). No SDKs: plain fetch + node:crypto.
//
// Environment variables (Vercel → Project → Settings → Environment Variables, or .env.local):
//   GOOGLE_SHEET_ID             the long id in the Sheet's URL: docs.google.com/spreadsheets/d/<id>/edit
//   GOOGLE_SERVICE_ACCOUNT_KEY  the whole JSON key file of a service account that has Editor access to the Sheet
//   RESEND_API_KEY              optional; without it no RSVP emails are sent
//   RSVP_EMAIL_FROM             optional sender, for example "Crystal & Jason <rsvp@yourdomain.com>"
//   TIME_ZONE                   optional, for the updated_at column (default America/New_York)
import crypto from 'node:crypto';
import { CONTENT_TABS, RSVP_TAB } from './core.js';

const SHEETS = 'https://sheets.googleapis.com/v4/spreadsheets';

export class NotConfiguredError extends Error {}

function serviceAccount() {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_KEY;
  if (!raw || !process.env.GOOGLE_SHEET_ID) {
    throw new NotConfiguredError('GOOGLE_SHEET_ID and GOOGLE_SERVICE_ACCOUNT_KEY are not set');
  }
  const key = JSON.parse(raw);
  return { email: key.client_email, privateKey: String(key.private_key).replace(/\\n/g, '\n') };
}

const b64url = (buf) => Buffer.from(buf).toString('base64url');

let token = null; // { value, expires } reused while this function instance stays warm

async function accessToken() {
  if (token && token.expires > Date.now() + 60_000) return token.value;
  const { email, privateKey } = serviceAccount();
  const now = Math.floor(Date.now() / 1000);
  const unsigned = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' })) + '.' + b64url(JSON.stringify({
    iss: email,
    scope: 'https://www.googleapis.com/auth/spreadsheets',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  }));
  const signature = crypto.createSign('RSA-SHA256').update(unsigned).sign(privateKey);
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: unsigned + '.' + b64url(signature),
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error('Google sign-in failed: ' + (data.error_description || data.error || res.status));
  token = { value: data.access_token, expires: Date.now() + data.expires_in * 1000 };
  return token.value;
}

/** Calls the Sheets API for the configured spreadsheet. `path` is appended to .../spreadsheets/<id>. */
export async function sheetsApi(path, init = {}) {
  serviceAccount();
  const res = await fetch(`${SHEETS}/${encodeURIComponent(process.env.GOOGLE_SHEET_ID)}${path}`, {
    ...init,
    headers: { Authorization: 'Bearer ' + (await accessToken()), 'Content-Type': 'application/json', ...init.headers },
  });
  const data = await res.json();
  if (!res.ok) throw new Error('Google Sheets: ' + ((data.error && data.error.message) || res.status));
  return data;
}

/** Column index (0-based) → A1 letters: 0 → A, 26 → AA. */
export function columnLetter(i) {
  let s = '';
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

const quoteTab = (name) => `'${name.replace(/'/g, "''")}'`;

/**
 * The site's tabs (content tabs + RSVP), cells as displayed so dates and times stay as typed.
 * Any other tab in the spreadsheet is never downloaded. Two requests: tab titles, then their cells.
 */
async function read() {
  const wanted = new Set([...Object.keys(CONTENT_TABS), RSVP_TAB]);
  const meta = await sheetsApi('?fields=' + encodeURIComponent('sheets(properties(title))'));
  const present = (meta.sheets || []).map((s) => s.properties.title).filter((t) => wanted.has(t));
  if (!present.length) return {};
  const ranges = present.map((t) => 'ranges=' + encodeURIComponent(quoteTab(t))).join('&');
  const data = await sheetsApi('?' + ranges + '&fields=' + encodeURIComponent('sheets(properties(title),data(rowData(values(formattedValue))))'));
  const tabs = {};
  for (const sheet of data.sheets || []) {
    const rows = ((sheet.data && sheet.data[0] && sheet.data[0].rowData) || []).map((r) =>
      (r.values || []).map((v) => (v.formattedValue == null ? '' : v.formattedValue)));
    tabs[sheet.properties.title] = rows;
  }
  return tabs;
}

/** Writes single cells. Values are stored as typed text (RAW), so a guest can't enter a formula. */
async function write(tab, updates) {
  if (!updates.length) return;
  await sheetsApi('/values:batchUpdate', {
    method: 'POST',
    body: JSON.stringify({
      valueInputOption: 'RAW',
      data: updates.map((u) => ({ range: `${quoteTab(tab)}!${columnLetter(u.col)}${u.row + 1}`, values: [[u.value]] })),
    }),
  });
}

async function notify(to, subject, text) {
  if (!process.env.RESEND_API_KEY || !to) return;
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + process.env.RESEND_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: process.env.RSVP_EMAIL_FROM || 'Wedding RSVP <onboarding@resend.dev>',
      to: to.split(',').map((s) => s.trim()).filter(Boolean),
      subject,
      text,
    }),
  });
  if (!res.ok) console.warn('RSVP email failed', res.status, await res.text());
}

/** "yyyy-MM-dd HH:mm" in the couple's time zone. */
function now() {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: process.env.TIME_ZONE || 'America/New_York',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date()).map((p) => [p.type, p.value]));
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}`;
}

/**
 * The backend the API routes use. Tests set globalThis.__weddingBackend to an in-memory
 * sheet with the same shape; nothing outside this process can reach that.
 */
export function getBackend() {
  return globalThis.__weddingBackend || { read, write, notify, now };
}
