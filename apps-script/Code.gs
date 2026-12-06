/**
 * Crystal & Jason wedding site: Google Sheets backend.
 *
 * Paste this file into the Sheet's Extensions → Apps Script editor, then
 * Deploy → New deployment → Web app (Execute as: Me, Who has access: Anyone).
 * The README has the full setup steps.
 *
 *   GET  ?action=content         → all public content tabs as JSON
 *   GET  ?action=lookup&q=NAME   → the guest's party and the events each member is invited to
 *   POST {q, members, email, message} → saves RSVP answers into the RSVP tab
 */

// Where setupSheet() downloads the starting content. This is the live site's content.json.
var SEED_URL = 'https://alpastortacos.github.io/jasonandcrystal2027wedding/content.json';

// Sheet tab name → JSON key. The RSVP tab is never exposed through "content".
var CONTENT_TABS = {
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
  Moments: 'moments'
};
var RSVP_TAB = 'RSVP';
var CACHE_KEY = 'content-v1';

// ---------- HTTP entry points ----------

function doGet(e) {
  var action = (e && e.parameter.action) || 'content';
  try {
    if (action === 'content') return json_(getContent_());
    if (action === 'lookup') return json_(lookup_(e.parameter.q || ''));
    return json_({ error: 'Unknown action' });
  } catch (err) {
    return json_({ error: String(err) });
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    var body = JSON.parse(e.postData.contents);
    return json_(saveRsvp_(body));
  } catch (err) {
    return json_({ ok: false, error: String(err.message || err) });
  } finally {
    lock.releaseLock();
  }
}

// ---------- Content ----------

function getContent_() {
  var cache = CacheService.getScriptCache();
  var hit = cache.get(CACHE_KEY);
  if (hit) return JSON.parse(hit);

  var ss = SpreadsheetApp.getActive();
  var out = {};
  Object.keys(CONTENT_TABS).forEach(function (tab) {
    var sh = ss.getSheetByName(tab);
    var rows = sh ? readRows_(sh) : [];
    if (tab === 'Settings') {
      var s = {};
      rows.forEach(function (r) {
        // Keys starting with private_ (for example private_notify_email) stay on the server.
        if (r.key && r.key.indexOf('private_') !== 0) s[r.key] = r.value;
      });
      out.settings = s;
    } else if (tab === 'Schedule') {
      out.schedule = rows.filter(function (r) { return (r.visibility || 'public') === 'public'; });
    } else {
      out[CONTENT_TABS[tab]] = rows;
    }
  });
  try { cache.put(CACHE_KEY, JSON.stringify(out), 300); } catch (ignore) {}
  return out;
}

/** Clears the 5-minute cache so Sheet edits show on the site at once. Run it from the editor, or use the menu. */
function clearCache() {
  CacheService.getScriptCache().remove(CACHE_KEY);
}

// ---------- RSVP ----------

function normalize_(s) {
  return String(s || '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9一-鿿 ]/g, ' ')
    .replace(/\s+/g, ' ').trim();
}

function namesMatch_(query, fullName) {
  var q = normalize_(query), n = normalize_(fullName);
  if (!q || !n) return false;
  if (q === n) return true;
  // Also match on first and last name only, so a missing middle name still works.
  var qt = q.split(' '), nt = n.split(' ');
  return qt.length >= 2 && nt.length >= 2 &&
    qt[0] === nt[0] && qt[qt.length - 1] === nt[nt.length - 1];
}

function truthy_(v) {
  return /^(true|yes|y|x|1|✓|✅)$/i.test(String(v).trim());
}

function rsvpSheet_() {
  var sh = SpreadsheetApp.getActive().getSheetByName(RSVP_TAB);
  if (!sh) throw new Error('RSVP tab not found');
  var values = sh.getDataRange().getDisplayValues();
  var headers = values[0].map(function (h) { return String(h).trim(); });
  var eventIds = headers
    .filter(function (h) { return /_invited$/.test(h); })
    .map(function (h) { return h.replace(/_invited$/, ''); });
  return { sheet: sh, values: values, headers: headers, eventIds: eventIds };
}

/** Finds the party for a name. Returns {rows: [{rowIndex, obj}], partyId} or throws a guest-friendly error. */
function findParty_(rs, q) {
  var col = function (name) { return rs.headers.indexOf(name); };
  var nameCol = col('full_name'), partyCol = col('party_id');
  var parties = {};
  for (var i = 1; i < rs.values.length; i++) {
    if (namesMatch_(q, rs.values[i][nameCol])) parties[rs.values[i][partyCol] || ('row' + i)] = true;
  }
  var ids = Object.keys(parties);
  if (ids.length === 0) throw new Error("We couldn't find that name on the guest list. Please enter your full name as it appears on your invitation.");
  if (ids.length > 1) throw new Error('More than one guest matches that name. Please enter your full name, including your middle name, or contact us.');
  var partyId = ids[0];
  var rows = [];
  for (var j = 1; j < rs.values.length; j++) {
    var pid = rs.values[j][partyCol] || ('row' + j);
    if (pid === partyId) {
      var obj = {};
      rs.headers.forEach(function (h, k) { obj[h] = rs.values[j][k]; });
      rows.push({ rowIndex: j, obj: obj });
    }
  }
  return { partyId: partyId, rows: rows };
}

function scheduleById_() {
  var sh = SpreadsheetApp.getActive().getSheetByName('Schedule');
  var map = {};
  (sh ? readRows_(sh) : []).forEach(function (r) { if (r.event_id) map[r.event_id] = r; });
  return map;
}

function lookup_(q) {
  if (normalize_(q).length < 3) return { found: false, error: 'Please enter your full name.' };
  var rs = rsvpSheet_();
  var party;
  try { party = findParty_(rs, q); } catch (err) { return { found: false, error: err.message }; }
  var events = scheduleById_();
  var first = party.rows[0].obj;
  return {
    found: true,
    email: first.email || '',
    message: first.message || '',
    members: party.rows.map(function (r) {
      var o = r.obj;
      return {
        name: o.full_name,
        meal: o.meal || '',
        dietary: o.dietary || '',
        events: rs.eventIds
          .filter(function (id) { return truthy_(o[id + '_invited']); })
          .map(function (id) {
            var ev = events[id] || { title: id };
            return {
              event_id: id, title: ev.title, date: ev.date, start: ev.start, end: ev.end,
              venue: ev.venue, notes: ev.notes, attire: ev.attire, visibility: ev.visibility,
              calendar_start: ev.calendar_start, calendar_end: ev.calendar_end,
              response: o[id + '_response'] || ''
            };
          })
      };
    })
  };
}

function saveRsvp_(body) {
  var rs = rsvpSheet_();
  var party = findParty_(rs, body.q || '');
  var col = function (name) {
    var c = rs.headers.indexOf(name);
    if (c < 0) throw new Error('Missing column: ' + name);
    return c + 1;
  };
  var now = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm');
  var summary = [];

  (body.members || []).forEach(function (m) {
    var row = party.rows.filter(function (r) { return normalize_(r.obj.full_name) === normalize_(m.name); })[0];
    if (!row) throw new Error('Guest not in your party: ' + m.name);
    var r = row.rowIndex + 1; // Sheet row numbers start at 1.
    var line = [row.obj.full_name];
    Object.keys(m.responses || {}).forEach(function (eventId) {
      if (!truthy_(row.obj[eventId + '_invited'])) throw new Error(row.obj.full_name + ' is not invited to ' + eventId);
      var v = m.responses[eventId] === 'yes' ? 'Accepted' : m.responses[eventId] === 'no' ? 'Declined' : '';
      rs.sheet.getRange(r, col(eventId + '_response')).setValue(v);
      line.push(eventId + ': ' + v);
    });
    if (rs.headers.indexOf('meal') >= 0) rs.sheet.getRange(r, col('meal')).setValue(String(m.meal || '').slice(0, 100));
    if (rs.headers.indexOf('dietary') >= 0) rs.sheet.getRange(r, col('dietary')).setValue(String(m.dietary || '').slice(0, 500));
    if (rs.headers.indexOf('email') >= 0) rs.sheet.getRange(r, col('email')).setValue(String(body.email || '').slice(0, 200));
    if (rs.headers.indexOf('message') >= 0) rs.sheet.getRange(r, col('message')).setValue(String(body.message || '').slice(0, 2000));
    if (rs.headers.indexOf('updated_at') >= 0) rs.sheet.getRange(r, col('updated_at')).setValue(now);
    summary.push(line.join(' · '));
  });

  notify_(summary, body);
  return { ok: true };
}

function notify_(summary, body) {
  var to = getSetting_('private_notify_email');
  if (!to || !summary.length) return;
  try {
    MailApp.sendEmail(to, 'New RSVP: ' + summary[0].split(' · ')[0],
      summary.join('\n') + (body.message ? '\n\nMessage: ' + body.message : ''));
  } catch (ignore) {}
}

function getSetting_(key) {
  var sh = SpreadsheetApp.getActive().getSheetByName('Settings');
  if (!sh) return '';
  var hit = readRows_(sh).filter(function (r) { return r.key === key; })[0];
  return hit ? hit.value : '';
}

// ---------- Helpers ----------

function readRows_(sh) {
  var values = sh.getDataRange().getDisplayValues();
  if (values.length < 2) return [];
  var headers = values[0].map(function (h) { return String(h).trim(); });
  return values.slice(1)
    .filter(function (row) { return row.some(function (c) { return String(c).trim() !== ''; }); })
    .map(function (row) {
      var o = {};
      headers.forEach(function (h, i) { if (h) o[h] = row[i]; });
      return o;
    })
    .sort(function (a, b) { return (Number(a.order) || 0) - (Number(b.order) || 0); });
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// ---------- One-time setup ----------

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Wedding site')
    .addItem('Publish changes now (clear cache)', 'clearCache')
    .addItem('Set up / reset content tabs from the website', 'setupSheet')
    .addToUi();
}

/**
 * Creates every content tab and fills it from the website's content.json.
 * WARNING: this overwrites the content tabs. It creates the RSVP tab only if it
 * doesn't exist, and never overwrites an existing RSVP tab.
 */
function setupSheet() {
  var ss = SpreadsheetApp.getActive();
  var data = JSON.parse(UrlFetchApp.fetch(SEED_URL).getContentText());

  Object.keys(CONTENT_TABS).forEach(function (tab) {
    var key = CONTENT_TABS[tab];
    var rows;
    if (tab === 'Settings') {
      rows = Object.keys(data.settings).map(function (k) { return { key: k, value: data.settings[k] }; });
      rows.push({ key: 'private_notify_email', value: '' });
    } else {
      rows = data[key] || [];
    }
    var headers = tab === 'Settings' ? ['key', 'value'] : (rows[0] ? Object.keys(rows[0]) : ['order']);
    var sh = ss.getSheetByName(tab) || ss.insertSheet(tab);
    sh.clear();
    var grid = [headers].concat(rows.map(function (r) { return headers.map(function (h) { return r[h] == null ? '' : String(r[h]); }); }));
    var range = sh.getRange(1, 1, grid.length, headers.length);
    range.setNumberFormat('@'); // Store everything as plain text so Sheets doesn't turn dates and times into numbers.
    range.setValues(grid);
    range.setWrap(true).setVerticalAlignment('top');
    sh.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    sh.setFrozenRows(1);
  });

  if (!ss.getSheetByName(RSVP_TAB)) {
    var events = (data.schedule || []).map(function (e) { return e.event_id; }).filter(String);
    var headers = ['party_id', 'full_name'];
    events.forEach(function (id) { headers.push(id + '_invited', id + '_response'); });
    headers = headers.concat(['meal', 'dietary', 'email', 'message', 'updated_at']);
    var sh = ss.insertSheet(RSVP_TAB, 0);
    sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
    sh.setFrozenRows(1);
    events.forEach(function (id) {
      var c = headers.indexOf(id + '_invited') + 1;
      sh.getRange(2, c, 500, 1).insertCheckboxes();
    });
    // A test guest, invited to the first event only. Delete this row when you're done testing.
    sh.getRange(2, 1, 1, 2).setValues([['test', 'Test Guest']]);
    if (events.length) sh.getRange(2, headers.indexOf(events[0] + '_invited') + 1).check();
  }

  var def = ss.getSheetByName('Sheet1');
  if (def && ss.getSheets().length > 1 && def.getLastRow() === 0) ss.deleteSheet(def);
  clearCache();
}
