// End-to-end RSVP test: serves Code.gs from a local mock backend, builds the site pointed at it
// (into dist-e2e/, which is gitignored), and walks the RSVP flow in headless Chromium.
// Usage: node scripts/e2e-rsvp.mjs
import fs from 'node:fs';
import http from 'node:http';
import vm from 'node:vm';
import { execSync, spawn } from 'node:child_process';
import { chromium } from 'playwright';

const tabs = {
  Schedule: [['order', 'event_id', 'visibility', 'title', 'date', 'start'],
    ['1', 'ceremony', 'public', 'Wedding Ceremony', 'Saturday, July 17, 2027', '2:30 PM'],
    ['2', 'reception', 'public', 'Wedding Banquet and Reception', 'Saturday, July 17, 2027', '5:00 PM']],
  Settings: [['key', 'value']],
  RSVP: [['party_id', 'full_name', 'ceremony_invited', 'ceremony_response', 'reception_invited', 'reception_response', 'meal', 'dietary', 'email', 'message', 'updated_at'],
    ['1', 'Jane Doe', 'TRUE', '', 'TRUE', '', '', '', '', '', ''],
    ['1', 'John Doe', 'TRUE', '', 'FALSE', '', '', '', '', '', '']],
};
const sheet = (n) => ({
  getDataRange: () => ({ getDisplayValues: () => tabs[n].map((r) => r.slice()) }),
  getRange: (r, c) => ({ setValue: (v) => { tabs[n][r - 1][c - 1] = String(v); } }),
});
const ctx = {
  SpreadsheetApp: { getActive: () => ({ getSheetByName: (n) => (tabs[n] ? sheet(n) : null) }) },
  CacheService: { getScriptCache: () => ({ get: () => null, put() {}, remove() {} }) },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (s) => ({ setMimeType: () => s }) },
  Utilities: { formatDate: () => 'now' }, Session: { getScriptTimeZone: () => 'UTC' }, MailApp: { sendEmail() {} },
};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync('apps-script/Code.gs', 'utf8'), ctx);
const content = JSON.parse(fs.readFileSync('public/content.json', 'utf8'));

const api = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Content-Type', 'application/json');
  if (req.method === 'GET' && u.searchParams.get('action') === 'content') return res.end(JSON.stringify(content));
  if (req.method === 'GET') return res.end(ctx.doGet({ parameter: Object.fromEntries(u.searchParams) }));
  let body = '';
  req.on('data', (d) => (body += d));
  req.on('end', () => res.end(ctx.doPost({ postData: { contents: body } })));
}).listen(4180);

execSync('npx vite build --outDir dist-e2e', { env: { ...process.env, VITE_APPS_SCRIPT_URL: 'http://localhost:4180/exec' }, stdio: 'ignore' });
const preview = spawn('npx', ['vite', 'preview', '--outDir', 'dist-e2e', '--port', '4181', '--strictPort'], { shell: true });
await new Promise((r) => setTimeout(r, 2500));

const b = await chromium.launch();
const p = await b.newPage();
await p.addInitScript(() => sessionStorage.setItem('popup-seen', '1'));
let failed = false;
try {
  await p.goto('http://localhost:4181/jasonandcrystal2027wedding/#/rsvp');
  await p.fill('input[autocomplete=name]', 'Nobody Real');
  await p.click('button:has-text("Continue")');
  await p.waitForSelector('.error');
  console.log('unknown name →', await p.textContent('.error'));

  await p.fill('input[autocomplete=name]', 'jane doe');
  await p.click('button:has-text("Continue")');
  await p.waitForSelector('fieldset.guest');
  const shown = await p.$$eval('fieldset.guest', (fs) => fs.map((f) => f.querySelector('legend').textContent + ': ' + [...f.querySelectorAll('.rsvp-event-title')].map((e) => e.textContent).join(', ')));
  console.log('events shown →', shown);
  if (shown[1] !== 'John Doe: Wedding Ceremony') throw new Error('John should only see the ceremony');

  await p.click('button:has-text("Submit RSVP")');
  console.log('incomplete submit →', await p.textContent('.error'));

  const radios = await p.$$('.choice label');
  await radios[0].click(); // Jane: ceremony, accept
  await radios[3].click(); // Jane: reception, decline
  await radios[4].click(); // John: ceremony, accept
  await p.fill('input[type=email]', 'jane@example.com');
  await p.screenshot({ path: 'scripts/out/site/rsvp-form.png', fullPage: true });
  await p.click('button:has-text("Submit RSVP")');
  await p.waitForSelector('text=Thank you!');
  console.log('sheet rows →', tabs.RSVP.slice(1).map((r) => r.join(' | ')));
  if (tabs.RSVP[1][3] !== 'Accepted' || tabs.RSVP[1][5] !== 'Declined' || tabs.RSVP[2][3] !== 'Accepted') throw new Error('Sheet not updated correctly');
  console.log('RSVP end-to-end test passed ✔');
} catch (err) {
  failed = true;
  console.error('FAILED:', err.message);
} finally {
  await b.close();
  api.close();
  preview.kill();
  process.exit(failed ? 1 : 0);
}
