// Creates the Sheet's tabs and fills them from public/content.json (replaces Apps Script's setupSheet()).
// Uses GOOGLE_SHEET_ID and GOOGLE_SERVICE_ACCOUNT_KEY from .env.local (see README).
//
//   npm run setup-sheet                  # fills an empty Sheet; refuses if content tabs already exist
//   npm run setup-sheet -- --overwrite   # rewrites the content tabs from content.json
//
// The RSVP tab is created only if it doesn't exist, and is never overwritten.
import fs from 'node:fs';
import { loadEnv } from 'vite';

for (const [k, v] of Object.entries(loadEnv('development', process.cwd(), ''))) process.env[k] ??= v;
const { sheetsApi, NotConfiguredError } = await import('../api/_lib/backend.js');
const { CONTENT_TABS, RSVP_TAB } = await import('../api/_lib/core.js');

const overwrite = process.argv.includes('--overwrite');
const data = JSON.parse(fs.readFileSync('public/content.json', 'utf8'));

const meta = () => sheetsApi('?fields=' + encodeURIComponent('sheets(properties(sheetId,title,gridProperties))'));
const update = (requests) => requests.length && sheetsApi(':batchUpdate', { method: 'POST', body: JSON.stringify({ requests }) });
const byTitle = (m) => Object.fromEntries(m.sheets.map((s) => [s.properties.title, s.properties]));

let existing;
try {
  existing = byTitle(await meta());
} catch (err) {
  if (!(err instanceof NotConfiguredError)) throw err;
  console.error('Set GOOGLE_SHEET_ID and GOOGLE_SERVICE_ACCOUNT_KEY in .env.local first (see README, section 1).');
  process.exit(1);
}
const present = Object.keys(CONTENT_TABS).filter((t) => existing[t]);
if (present.length && !overwrite) {
  console.error(`These tabs already exist: ${present.join(', ')}.\nRun "npm run setup-sheet -- --overwrite" to replace them with public/content.json.`);
  process.exit(1);
}

// Each content tab as a grid of strings, header row first.
const grids = {};
for (const [tab, key] of Object.entries(CONTENT_TABS)) {
  let rows;
  if (tab === 'Settings') {
    rows = Object.entries(data.settings || {}).map(([k, v]) => ({ key: k, value: v }));
    rows.push({ key: 'private_notify_email', value: '' });
  } else {
    rows = data[key] || [];
  }
  const headers = tab === 'Settings' ? ['key', 'value'] : [...new Set(rows.flatMap((r) => Object.keys(r)))];
  if (!headers.length) headers.push('order');
  grids[tab] = [headers, ...rows.map((r) => headers.map((h) => (r[h] == null ? '' : String(r[h]))))];
}

const events = (data.schedule || []).map((e) => e.event_id).filter(Boolean);
const rsvpHeaders = ['party_id', 'party_name', 'rsvp_as', 'full_name', ...events.flatMap((id) => [id + '_invited', id + '_response']),
  'meal', 'dietary', 'email', 'message', 'updated_at'];
const makeRsvp = !existing[RSVP_TAB];

// 1. Add missing tabs, sized to fit.
const size = (rows, cols) => ({ rowCount: Math.max(1000, rows + 1), columnCount: Math.max(26, cols) });
const adds = Object.keys(CONTENT_TABS).filter((t) => !existing[t])
  .map((t) => ({ addSheet: { properties: { title: t, gridProperties: size(grids[t].length, grids[t][0].length) } } }));
if (makeRsvp) adds.push({ addSheet: { properties: { title: RSVP_TAB, index: 0, gridProperties: { ...size(501, rsvpHeaders.length), frozenRowCount: 1 } } } });
await update(adds);
existing = byTitle(await meta());

// 2. Clear and format the content tabs: plain text (so dates and times stay as typed), wrapped, bold header.
const requests = [];
for (const [tab, grid] of Object.entries(grids)) {
  const p = existing[tab];
  const need = size(grid.length, grid[0].length);
  if (p.gridProperties.rowCount < grid.length || p.gridProperties.columnCount < grid[0].length) {
    requests.push({ updateSheetProperties: { properties: { sheetId: p.sheetId, gridProperties: need }, fields: 'gridProperties(rowCount,columnCount)' } });
  }
  requests.push(
    { updateCells: { range: { sheetId: p.sheetId }, fields: 'userEnteredValue,userEnteredFormat' } },
    { repeatCell: {
      range: { sheetId: p.sheetId, startRowIndex: 0, endRowIndex: grid.length, startColumnIndex: 0, endColumnIndex: grid[0].length },
      cell: { userEnteredFormat: { numberFormat: { type: 'TEXT' }, wrapStrategy: 'WRAP', verticalAlignment: 'TOP' } },
      fields: 'userEnteredFormat(numberFormat,wrapStrategy,verticalAlignment)' } },
    { repeatCell: {
      range: { sheetId: p.sheetId, startRowIndex: 0, endRowIndex: 1, startColumnIndex: 0, endColumnIndex: grid[0].length },
      cell: { userEnteredFormat: { textFormat: { bold: true } } }, fields: 'userEnteredFormat.textFormat.bold' } },
    { updateSheetProperties: { properties: { sheetId: p.sheetId, gridProperties: { frozenRowCount: 1 } }, fields: 'gridProperties.frozenRowCount' } },
  );
}

// 3. A new RSVP tab: bold header, a checkbox column per event, a family/individual dropdown, and test guests.
if (makeRsvp) {
  const id = existing[RSVP_TAB].sheetId;
  requests.push({ repeatCell: {
    range: { sheetId: id, startRowIndex: 0, endRowIndex: 1, startColumnIndex: 0, endColumnIndex: rsvpHeaders.length },
    cell: { userEnteredFormat: { textFormat: { bold: true } } }, fields: 'userEnteredFormat.textFormat.bold' } });
  for (const ev of events) {
    const c = rsvpHeaders.indexOf(ev + '_invited');
    requests.push({ setDataValidation: {
      range: { sheetId: id, startRowIndex: 1, endRowIndex: 501, startColumnIndex: c, endColumnIndex: c + 1 },
      rule: { condition: { type: 'BOOLEAN' } } } });
  }
  const m = rsvpHeaders.indexOf('rsvp_as');
  requests.push({ setDataValidation: {
    range: { sheetId: id, startRowIndex: 1, endRowIndex: 501, startColumnIndex: m, endColumnIndex: m + 1 },
    rule: { condition: { type: 'ONE_OF_LIST', values: [{ userEnteredValue: 'family' }, { userEnteredValue: 'individual' }] }, showCustomUi: true, strict: true } } });
}

// Remove the default tab of a new spreadsheet, but only if nothing was typed into it.
const def = existing.Sheet1;
if (def && Object.keys(existing).length > 1) {
  const { values } = await sheetsApi('/values/' + encodeURIComponent("'Sheet1'!A1:Z100"));
  if (!values || !values.length) requests.push({ deleteSheet: { sheetId: def.sheetId } });
}
await update(requests);

// 4. Write the values.
const values = Object.entries(grids).map(([tab, grid]) => ({ range: `'${tab}'!A1`, values: grid }));
if (makeRsvp) {
  // A family that answers together, and a party whose guests each answer for themselves.
  const guest = (fields) => rsvpHeaders.map((h) => (h === events[0] + '_invited' ? true : fields[h] ?? '')); // ticks the first event
  const rsvpValues = [rsvpHeaders,
    guest({ party_id: 'test-family', party_name: 'The Test Family', rsvp_as: 'family', full_name: 'Test Parent' }),
    guest({ party_id: 'test-family', party_name: 'The Test Family', rsvp_as: 'family', full_name: 'Test Child' }),
    guest({ party_id: 'test-friends', rsvp_as: 'individual', full_name: 'Test Friend One' }),
    guest({ party_id: 'test-friends', rsvp_as: 'individual', full_name: 'Test Friend Two' })];
  values.push({ range: `'${RSVP_TAB}'!A1`, values: rsvpValues });
}
await sheetsApi('/values:batchUpdate', { method: 'POST', body: JSON.stringify({ valueInputOption: 'RAW', data: values }) });

console.log(`Filled ${Object.keys(grids).length} content tabs from public/content.json.`);
console.log(makeRsvp ? 'Created the RSVP tab with four test guests (names starting "Test"). Delete those rows when you are done testing.'
  : 'Left the existing RSVP tab unchanged.');
