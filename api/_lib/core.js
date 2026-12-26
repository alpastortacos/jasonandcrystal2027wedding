// Guest-list and content rules, independent of Google. Every function takes `tabs`:
// { [tabName]: string[][] }, each tab's cells as displayed in the Sheet, header row first.

// Sheet tab name → JSON key. The RSVP tab is never exposed through "content".
export const CONTENT_TABS = {
  Settings: 'settings',
  Pages: 'pages',
  Story: 'story',
  StoryQA: 'storyQA',
  Schedule: 'schedule',
  WeddingParty: 'weddingParty',
  Accommodations: 'accommodations',
  Neighborhoods: 'neighborhoods',
  Travel: 'travel',
  FAQ: 'faq',
  Registry: 'registry',
  Moments: 'moments',
};
export const RSVP_TAB = 'RSVP';

/** A user-facing error: its message is safe to show to guests. */
export class GuestError extends Error {}

const cell = (v) => (v == null ? '' : String(v));

/** Header row + data rows → objects, skipping blank rows, sorted by an `order` column if present. */
export function tableToRows(grid) {
  if (!grid || grid.length < 2) return [];
  const headers = grid[0].map((h) => cell(h).trim());
  return grid
    .slice(1)
    .filter((row) => row.some((c) => cell(c).trim() !== ''))
    .map((row) => {
      const o = {};
      headers.forEach((h, i) => { if (h) o[h] = cell(row[i]); });
      return o;
    })
    .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
}

// ---------- Content ----------

export function buildContent(tabs) {
  const out = {};
  for (const [tab, key] of Object.entries(CONTENT_TABS)) {
    const rows = tableToRows(tabs[tab]);
    if (tab === 'Settings') {
      const s = {};
      // Keys starting with private_ (for example private_notify_email) stay on the server.
      rows.forEach((r) => { if (r.key && !r.key.startsWith('private_')) s[r.key] = r.value; });
      out.settings = s;
    } else if (tab === 'Schedule') {
      out.schedule = rows.filter((r) => (r.visibility || 'public') === 'public');
    } else {
      out[key] = rows;
    }
  }
  return out;
}

export function getSetting(tabs, key) {
  const hit = tableToRows(tabs.Settings).find((r) => r.key === key);
  return hit ? hit.value : '';
}

// ---------- RSVP ----------

export function normalize(s) {
  return cell(s)
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff ]/g, ' ')
    .replace(/\s+/g, ' ').trim();
}

export function namesMatch(query, fullName) {
  const q = normalize(query), n = normalize(fullName);
  if (!q || !n) return false;
  if (q === n) return true;
  // Also match on first and last name only, so a missing middle name still works.
  const qt = q.split(' '), nt = n.split(' ');
  return qt.length >= 2 && nt.length >= 2 && qt[0] === nt[0] && qt[qt.length - 1] === nt[nt.length - 1];
}

const truthy = (v) => /^(true|yes|y|x|1|✓|✅)$/i.test(cell(v).trim());
// Schedule rsvp_separately: yes = its own answer; later = listed for invited guests but not open for answers yet.
const rsvpLater = (ev) => /^later$/i.test(cell(ev && ev.rsvp_separately).trim());

function rsvpTable(tabs) {
  const values = tabs[RSVP_TAB];
  if (!values || !values.length) throw new Error('RSVP tab not found');
  const headers = values[0].map((h) => cell(h).trim());
  const eventIds = headers.filter((h) => /_invited$/.test(h)).map((h) => h.replace(/_invited$/, ''));
  return { values, headers, eventIds };
}

/** A family name typed by a guest matches `party_name`, with or without a leading "The". */
export function partyNamesMatch(query, partyName) {
  const strip = (s) => normalize(s).replace(/^the /, '');
  const q = strip(query), n = strip(partyName);
  return !!q && !!n && q === n;
}

/**
 * Finds who a lookup answers for: {partyId, partyName, individual, rows: [{rowIndex, obj}]}.
 * A query matches a guest's full_name or a party's party_name. Rows with the same party_id are one party.
 * A party answers together unless a row's rsvp_as says "individual": then each guest looks up their own
 * name and answers only for themselves. Throws a GuestError if 0 or 2+ parties match.
 */
function findParty(rs, q) {
  const col = (h) => rs.headers.indexOf(h);
  const nameCol = col('full_name'), partyCol = col('party_id'), partyNameCol = col('party_name'), modeCol = col('rsvp_as');
  const at = (i, c) => (c < 0 ? '' : cell(rs.values[i][c]));
  const pid = (i) => at(i, partyCol) || 'row' + i;
  // An exact full-name match beats a first-and-last-name match, so "Kam Yin Leung" doesn't also hit "Kam Lung Leung".
  const exact = [], loose = [];
  const byPartyName = new Set();
  for (let i = 1; i < rs.values.length; i++) {
    const name = at(i, nameCol);
    if (normalize(name) && normalize(q) === normalize(name)) exact.push(i);
    else if (namesMatch(q, name)) loose.push(i);
    else if (partyNamesMatch(q, at(i, partyNameCol))) byPartyName.add(pid(i));
  }
  const byName = new Map(); // partyId → row indexes whose full_name matched
  for (const i of exact.length ? exact : loose) byName.set(pid(i), [...(byName.get(pid(i)) || []), i]);
  const parties = new Set([...byName.keys(), ...byPartyName]);
  if (parties.size === 0) throw new GuestError("We couldn't find that name on the guest list. Please enter your first and last name as they appear on your invitation.");
  if (parties.size > 1) throw new GuestError('More than one guest matches that name. Please enter your full name, including your middle name, or contact us.');
  const [partyId] = parties;
  const members = [];
  for (let j = 1; j < rs.values.length; j++) if (pid(j) === partyId) members.push(j);
  const individual = members.some((j) => /^individual$/i.test(at(j, modeCol).trim()));
  let picked = members;
  if (individual) {
    if (!byName.has(partyId)) throw new GuestError('Please enter your own first and last name as they appear on your invitation. Each guest in your party responds separately.');
    picked = byName.get(partyId);
  }
  const rows = picked.map((j) => {
    const obj = {};
    rs.headers.forEach((h, k) => { obj[h] = cell(rs.values[j][k]); });
    return { rowIndex: j, obj };
  });
  const partyName = members.map((j) => at(j, partyNameCol).trim()).find(Boolean) || '';
  return { partyId, partyName: individual ? '' : partyName, individual, rows };
}

export function lookup(tabs, q) {
  if (normalize(q).length < 3) return { found: false, error: 'Please enter your first and last name.' };
  const rs = rsvpTable(tabs);
  let party;
  try {
    party = findParty(rs, q);
  } catch (err) {
    if (err instanceof GuestError) return { found: false, error: err.message };
    throw err;
  }
  const events = {};
  tableToRows(tabs.Schedule).forEach((r) => { if (r.event_id) events[r.event_id] = r; });
  const first = party.rows[0].obj;
  return {
    found: true,
    partyName: party.partyName,
    individual: party.individual,
    email: first.email || '',
    message: first.message || '',
    members: party.rows.map(({ obj: o }) => ({
      name: o.full_name,
      meal: o.meal || '',
      dietary: o.dietary || '',
      events: rs.eventIds
        .filter((id) => truthy(o[id + '_invited']))
        .map((id) => {
          const ev = events[id] || { title: id };
          return {
            event_id: id, title: ev.title, date: ev.date, start: ev.start, end: ev.end,
            venue: ev.venue, notes: ev.notes, attire: ev.attire, visibility: ev.visibility,
            calendar_start: ev.calendar_start, calendar_end: ev.calendar_end,
            separate: truthy(ev.rsvp_separately) || rsvpLater(ev), rsvpOpen: !rsvpLater(ev),
            response: o[id + '_response'] || '',
          };
        }),
    })),
  };
}

/**
 * Checks an RSVP and works out the cell writes. Never adds rows.
 * Returns {updates: [{row, col, value}] (0-based grid indices), summary: string[]}.
 */
export function planRsvp(tabs, body, now) {
  const rs = rsvpTable(tabs);
  const party = findParty(rs, cell(body.q));
  const col = (name) => {
    const c = rs.headers.indexOf(name);
    if (c < 0) throw new Error('Missing column: ' + name);
    return c;
  };
  const has = (name) => rs.headers.includes(name);
  const updates = [];
  const summary = [];
  const later = new Set(tableToRows(tabs.Schedule).filter(rsvpLater).map((r) => r.event_id));

  for (const m of Array.isArray(body.members) ? body.members : []) {
    const row = party.rows.find((r) => normalize(r.obj.full_name) === normalize(m && m.name));
    if (!row) throw new GuestError('Guest not in your party: ' + cell(m && m.name));
    const set = (name, value) => updates.push({ row: row.rowIndex, col: col(name), value });
    const line = [row.obj.full_name];
    for (const [eventId, answer] of Object.entries(m.responses || {})) {
      if (!truthy(row.obj[eventId + '_invited'])) throw new GuestError(row.obj.full_name + ' is not invited to ' + eventId);
      if (later.has(eventId)) throw new GuestError('RSVP for ' + eventId + ' is not open yet');
      const v = answer === 'yes' ? 'Accepted' : answer === 'no' ? 'Declined' : '';
      set(eventId + '_response', v);
      line.push(eventId + ': ' + v);
    }
    if (has('meal')) set('meal', cell(m.meal).slice(0, 100));
    if (has('dietary')) set('dietary', cell(m.dietary).slice(0, 500));
    if (has('email')) set('email', cell(body.email).slice(0, 200));
    if (has('message')) set('message', cell(body.message).slice(0, 2000));
    if (has('updated_at')) set('updated_at', now);
    summary.push(line.join(' · '));
  }
  return { updates, summary };
}
