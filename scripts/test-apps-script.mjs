// Runs apps-script/Code.gs in Node against an in-memory mock spreadsheet to test lookup and RSVP rules.
// Usage: node scripts/test-apps-script.mjs
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const tabs = {
  Schedule: [
    ['order', 'event_id', 'visibility', 'title', 'date', 'start'],
    ['1', 'ceremony', 'public', 'Wedding Ceremony', 'Sat', '2:30 PM'],
    ['2', 'reception', 'public', 'Reception', 'Sat', '5:00 PM'],
    ['3', 'rehearsal', 'invite-only', 'Rehearsal Dinner', 'Fri', '6:00 PM'],
  ],
  Settings: [['key', 'value'], ['couple_names', 'C & J'], ['private_notify_email', 'secret@example.com']],
  RSVP: [
    ['party_id', 'full_name', 'ceremony_invited', 'ceremony_response', 'reception_invited', 'reception_response', 'rehearsal_invited', 'rehearsal_response', 'meal', 'dietary', 'email', 'message', 'updated_at'],
    ['1', 'Jane Doe', 'TRUE', '', 'TRUE', '', 'FALSE', '', '', '', '', '', ''],
    ['1', 'John Doe', 'TRUE', '', 'FALSE', '', 'FALSE', '', '', '', '', '', ''],
    ['2', 'Lê Văn Nguyễn', 'TRUE', '', 'TRUE', '', 'TRUE', '', '', '', '', '', ''],
    ['3', 'Sam Lee', 'TRUE', '', 'FALSE', '', 'FALSE', '', '', '', '', '', ''],
    ['4', 'Sam Lee', 'TRUE', '', 'FALSE', '', 'FALSE', '', '', '', '', '', ''],
  ],
};
const sheet = (name) => ({
  getDataRange: () => ({ getDisplayValues: () => tabs[name].map((r) => r.slice()) }),
  getRange: (r, c) => ({ setValue: (v) => { tabs[name][r - 1][c - 1] = String(v); } }),
});
const mails = [];
const ctx = {
  SpreadsheetApp: { getActive: () => ({ getSheetByName: (n) => (tabs[n] ? sheet(n) : null) }) },
  CacheService: { getScriptCache: () => ({ get: () => null, put() {}, remove() {} }) },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (s) => ({ setMimeType: () => JSON.parse(s) }) },
  Utilities: { formatDate: () => '2027-01-01 10:00' },
  Session: { getScriptTimeZone: () => 'America/New_York' },
  MailApp: { sendEmail: (...a) => mails.push(a) },
};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync('apps-script/Code.gs', 'utf8'), ctx);
const get = (p) => ctx.doGet({ parameter: p });
const post = (b) => ctx.doPost({ postData: { contents: JSON.stringify(b) } });

// Content: no RSVP data, private settings hidden, invite-only events hidden.
const c = get({ action: 'content' });
assert.equal(JSON.stringify(c).includes('Jane'), false);
assert.equal(c.settings.private_notify_email, undefined);
assert.deepEqual(c.schedule.map((e) => e.event_id), ['ceremony', 'reception']);

// Lookup: case/accents/punctuation-insensitive; party members returned with only their invited events.
let r = get({ action: 'lookup', q: '  jane   DOE ' });
assert.equal(r.found, true);
assert.deepEqual(r.members.map((m) => [m.name, m.events.map((e) => e.event_id)]),
  [['Jane Doe', ['ceremony', 'reception']], ['John Doe', ['ceremony']]]);
r = get({ action: 'lookup', q: 'le van nguyen' });
assert.deepEqual(r.members[0].events.map((e) => e.event_id), ['ceremony', 'reception', 'rehearsal']);
assert.equal(r.members[0].events[2].title, 'Rehearsal Dinner'); // invite-only details revealed after lookup
assert.equal(get({ action: 'lookup', q: 'Nobody Here' }).found, false);
assert.match(get({ action: 'lookup', q: 'Sam Lee' }).error, /More than one/);
assert.equal(get({ action: 'lookup', q: 'Jane Q Doe' }).found, true); // middle name tolerated

// Save: updates rows in place.
r = post({ q: 'Jane Doe', email: 'j@x.com', message: 'Yay', members: [
  { name: 'Jane Doe', responses: { ceremony: 'yes', reception: 'no' }, meal: '', dietary: 'vegan' },
  { name: 'John Doe', responses: { ceremony: 'yes' } }] });
assert.equal(r.ok, true, r.error);
assert.deepEqual(tabs.RSVP[1].slice(3, 6), ['Accepted', 'TRUE', 'Declined']);
assert.equal(tabs.RSVP[1][9], 'vegan');
assert.equal(tabs.RSVP[2][3], 'Accepted');
assert.equal(tabs.RSVP.length, 6); // no rows added
assert.equal(mails.length, 1);

// Reject events the guest isn't invited to, and people outside the party.
r = post({ q: 'John Doe', members: [{ name: 'John Doe', responses: { reception: 'yes' } }] });
assert.equal(r.ok, false); assert.match(r.error, /not invited/);
r = post({ q: 'Jane Doe', members: [{ name: 'Lê Văn Nguyễn', responses: { ceremony: 'yes' } }] });
assert.equal(r.ok, false); assert.match(r.error, /not in your party/);
r = post({ q: 'Ghost Person', members: [] });
assert.equal(r.ok, false);

// Re-lookup prefills saved answers.
r = get({ action: 'lookup', q: 'Jane Doe' });
assert.equal(r.members[0].events[0].response, 'Accepted');
assert.equal(r.email, 'j@x.com');
console.log('All Apps Script tests passed ✔');
