// Runs the Vercel API routes (api/*.js) in Node against an in-memory sheet to test content, lookup and RSVP rules.
// Usage: node scripts/test-api.mjs
import assert from 'node:assert/strict';
import { installMockBackend } from './lib/mock-backend.mjs';
import { columnLetter } from '../api/_lib/backend.js';

const { tabs, mails } = installMockBackend({
  Schedule: [
    ['order', 'event_id', 'visibility', 'title', 'date', 'start', 'rsvp_separately'],
    ['1', 'ceremony', 'public', 'Wedding Ceremony', 'Sat', '2:30 PM', ''],
    ['2', 'reception', 'public', 'Reception', 'Sat', '5:00 PM', ''],
    ['3', 'rehearsal', 'invite-only', 'Rehearsal Dinner', 'Fri', '6:00 PM', 'later'],
  ],
  Settings: [['key', 'value'], ['couple_names', 'C & J'], ['private_notify_email', 'secret@example.com']],
  RSVP: [
    ['party_id', 'full_name', 'ceremony_invited', 'ceremony_response', 'reception_invited', 'reception_response', 'rehearsal_invited', 'rehearsal_response', 'meal', 'dietary', 'email', 'message', 'updated_at'],
    ['1', 'Jane Doe', 'TRUE', '', 'TRUE', '', 'FALSE', '', '', '', '', '', ''],
    ['1', 'John Doe', 'TRUE', '', 'FALSE', '', 'FALSE', '', '', '', '', '', ''],
    ['2', 'Lê Văn Nguyễn', 'TRUE', '', 'TRUE', '', 'TRUE', '', '', '', '', '', ''],
    ['3', 'Sam Lee', 'TRUE', '', 'FALSE', '', 'FALSE', '', '', '', '', '', ''],
    // The Sheets API drops trailing empty cells, so rows can be shorter than the header.
    ['4', 'Sam Lee', 'TRUE'],
  ],
  // A second guest list with household names and individual parties; swapped in below.
  RSVP_FAMILIES: [
    ['party_id', 'party_name', 'rsvp_as', 'full_name', 'ceremony_invited', 'ceremony_response', 'email'],
    ['chen', 'The Chen Family', 'family', 'Amy Chen', 'TRUE', '', ''],
    ['chen', '', '', 'Ben Chen', 'TRUE', '', ''],
    ['pals', 'The Roommates', 'individual', 'Ann Park', 'TRUE', '', ''],
    ['pals', 'The Roommates', 'individual', 'Bo Kim', 'TRUE', 'Accepted', ''],
    ['k1', '', '', 'Kam Yin Leung', 'TRUE', '', ''],
    ['k2', '', '', 'Kam Lung Leung', 'TRUE', '', ''],
  ],
});
const { GET: content } = await import('../api/content.js');
const { GET: lookupRoute } = await import('../api/lookup.js');
const { POST: rsvpRoute } = await import('../api/rsvp.js');

const get = async (q) => (await lookupRoute(new Request('http://x/api/lookup?q=' + encodeURIComponent(q)))).json();
const post = async (b) => (await rsvpRoute(new Request('http://x/api/rsvp', { method: 'POST', body: typeof b === 'string' ? b : JSON.stringify(b) }))).json();

// Content: no RSVP data, private settings hidden, invite-only events hidden, cached at the CDN.
const res = await content();
assert.match(res.headers.get('cache-control'), /s-maxage=60/);
const c = await res.json();
assert.equal(JSON.stringify(c).includes('Jane'), false);
assert.equal(c.settings.private_notify_email, undefined);
assert.equal(c.settings.couple_names, 'C & J');
assert.deepEqual(c.schedule.map((e) => e.event_id), ['ceremony', 'reception']);
assert.deepEqual(c.faq, []); // missing tabs come back empty

// Lookup: case/accents/punctuation-insensitive; party members returned with only their invited events.
let r = await get('  jane   DOE ');
assert.equal(r.found, true);
assert.deepEqual(r.members.map((m) => [m.name, m.events.map((e) => e.event_id)]),
  [['Jane Doe', ['ceremony', 'reception']], ['John Doe', ['ceremony']]]);
r = await get('le van nguyen');
assert.deepEqual(r.members[0].events.map((e) => e.event_id), ['ceremony', 'reception', 'rehearsal']);
assert.equal(r.members[0].events[2].title, 'Rehearsal Dinner'); // invite-only details revealed after lookup
assert.equal(r.members[0].events[0].separate, false); // blank rsvp_separately → answered with the rest
assert.equal(r.members[0].events[2].rsvpOpen, false); // rsvp_separately = later → listed, no answer yet
assert.equal((await get('Nobody Here')).found, false);
assert.match((await get('Sam Lee')).error, /More than one/);
assert.equal((await get('Jane Q Doe')).found, true); // middle name tolerated
assert.equal((await get('ab')).found, false);

// Save: updates rows in place.
r = await post({ q: 'Jane Doe', email: 'j@x.com', message: 'Yay', members: [
  { name: 'Jane Doe', responses: { ceremony: 'yes', reception: 'no' }, meal: '', dietary: 'vegan' },
  { name: 'John Doe', responses: { ceremony: 'yes' } }] });
assert.equal(r.ok, true, r.error);
assert.deepEqual(tabs.RSVP[1].slice(3, 6), ['Accepted', 'TRUE', 'Declined']);
assert.equal(tabs.RSVP[1][9], 'vegan');
assert.equal(tabs.RSVP[1][12], '2027-01-01 10:00');
assert.equal(tabs.RSVP[2][3], 'Accepted');
assert.equal(tabs.RSVP.length, 6); // no rows added
assert.equal(mails.length, 1);
assert.equal(mails[0].to, 'secret@example.com');
assert.match(mails[0].subject, /Jane Doe/);

// Reject events the guest isn't invited to, people outside the party, unknown names and bad JSON.
r = await post({ q: 'John Doe', members: [{ name: 'John Doe', responses: { reception: 'yes' } }] });
assert.equal(r.ok, false); assert.match(r.error, /not invited/);
r = await post({ q: 'Jane Doe', members: [{ name: 'Lê Văn Nguyễn', responses: { ceremony: 'yes' } }] });
assert.equal(r.ok, false); assert.match(r.error, /not in your party/);
r = await post({ q: 'Le Van Nguyen', members: [{ name: 'Lê Văn Nguyễn', responses: { rehearsal: 'yes' } }] });
assert.equal(r.ok, false); assert.match(r.error, /not open yet/);
r = await post({ q: 'Ghost Person', members: [] });
assert.equal(r.ok, false);
r = await post('{not json');
assert.equal(r.ok, false);
assert.equal(mails.length, 1);

// Re-lookup prefills saved answers.
r = await get('Jane Doe');
assert.equal(r.members[0].events[0].response, 'Accepted');
assert.equal(r.email, 'j@x.com');

// Household names and individual parties.
const original = tabs.RSVP;
tabs.RSVP = tabs.RSVP_FAMILIES;
// A household name doesn't find anyone; a guest's own name shows their whole party, headed by party_name.
assert.equal((await get('the chen family')).found, false);
assert.equal((await get('Chen Family')).found, false);
assert.equal((await get('Chen')).found, false);
r = await get('Ben Chen');
assert.equal(r.found, true);
assert.equal(r.partyName, 'The Chen Family');
assert.equal(r.individual, false);
assert.deepEqual(r.members.map((m) => m.name), ['Amy Chen', 'Ben Chen']);
assert.equal((await post({ q: 'The Chen Family', members: [{ name: 'Ben Chen', responses: { ceremony: 'no' } }] })).ok, false);
r = await post({ q: 'Amy Chen', members: [{ name: 'Ben Chen', responses: { ceremony: 'no' } }] });
assert.equal(r.ok, true, r.error);
assert.equal(tabs.RSVP[2][5], 'Declined');
// Individual: own name only shows yourself.
r = await get('Ann Park');
assert.equal(r.individual, true);
assert.equal(r.partyName, '');
assert.deepEqual(r.members.map((m) => m.name), ['Ann Park']);
assert.equal((await get('The Roommates')).found, false);
r = await post({ q: 'Ann Park', members: [{ name: 'Bo Kim', responses: { ceremony: 'no' } }] });
assert.equal(r.ok, false); assert.match(r.error, /not in your party/);
assert.equal(tabs.RSVP[4][5], 'Accepted'); // Bo's answer untouched
r = await post({ q: 'Ann Park', members: [{ name: 'Ann Park', responses: { ceremony: 'yes' } }] });
assert.equal(r.ok, true, r.error);
assert.equal(tabs.RSVP[3][5], 'Accepted');
// An exact full name wins over a first+last match in another party; first+last alone is still ambiguous.
assert.deepEqual((await get('Kam Yin Leung')).members.map((m) => m.name), ['Kam Yin Leung']);
assert.match((await get('Kam Leung')).error, /More than one/);
tabs.RSVP = original;

// A1 column letters for writes.
assert.deepEqual([0, 12, 25, 26, 27, 701, 702].map(columnLetter), ['A', 'M', 'Z', 'AA', 'AB', 'ZZ', 'AAA']);

// Without credentials, content is 204 (the site quietly uses content.json) and RSVP routes say "not connected" (503).
delete globalThis.__weddingBackend;
delete process.env.GOOGLE_SHEET_ID;
delete process.env.GOOGLE_SERVICE_ACCOUNT_KEY;
const off = await content();
assert.equal(off.status, 204);
assert.equal(off.headers.get('cache-control'), 'no-store');
const offLookup = await lookupRoute(new Request('http://x/api/lookup?q=Jane%20Doe'));
assert.equal(offLookup.status, 503);
assert.match((await offLookup.json()).error, /not connected/);
console.log('All API tests passed ✔');
