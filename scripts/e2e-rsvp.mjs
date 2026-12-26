// End-to-end RSVP test: builds the site (into dist-e2e/, which is gitignored), serves it with
// `vite preview` in this process (which also runs api/*.js) against an in-memory sheet, and walks
// the RSVP flow in headless Chromium.
// Usage: node scripts/e2e-rsvp.mjs
import { build, preview } from 'vite';
import { chromium } from 'playwright';
import { installMockBackend } from './lib/mock-backend.mjs';

const { tabs } = installMockBackend({
  Schedule: [['order', 'event_id', 'visibility', 'title', 'date', 'start'],
    ['1', 'ceremony', 'public', 'Wedding Ceremony', 'Saturday, July 17, 2027', '2:30 PM'],
    ['2', 'reception', 'public', 'Wedding Banquet and Reception', 'Saturday, July 17, 2027', '5:00 PM']],
  Settings: [['key', 'value'], ['couple_names', 'Crystal & Jason']],
  RSVP: [['party_id', 'full_name', 'ceremony_invited', 'ceremony_response', 'reception_invited', 'reception_response', 'meal', 'dietary', 'email', 'message', 'updated_at', 'party_name', 'rsvp_as'],
    ['1', 'Jane Doe', 'TRUE', '', 'TRUE', '', '', '', '', '', '', 'The Doe Family', 'family'],
    ['1', 'John Doe', 'TRUE', '', 'FALSE', '', '', '', '', '', '', 'The Doe Family', 'family'],
    ['2', 'Ann Park', 'TRUE', '', 'TRUE', '', '', '', '', '', '', '', 'individual'],
    ['2', 'Bo Kim', 'TRUE', '', 'TRUE', '', '', '', '', '', '', '', 'individual']],
}, { now: 'now' });

await build({ logLevel: 'silent', build: { outDir: 'dist-e2e' } });
const server = await preview({ logLevel: 'silent', build: { outDir: 'dist-e2e' }, preview: { port: 4181, strictPort: true } });

const b = await chromium.launch();
const p = await b.newPage();
await p.addInitScript(() => sessionStorage.setItem('popup-seen', '1'));
let failed = false;
try {
  await p.goto('http://localhost:4181/#/rsvp');
  await p.fill('input[autocomplete=name]', 'Nobody Real');
  await p.click('button:has-text("Continue")');
  await p.waitForSelector('.error');
  console.log('unknown name →', await p.textContent('.error'));

  // An individual guest sees only themselves.
  await p.fill('input[autocomplete=name]', 'ann park');
  await p.click('button:has-text("Continue")');
  await p.waitForSelector('fieldset.guest');
  const solo = await p.$$eval('fieldset.guest legend', (ls) => ls.map((l) => l.textContent));
  console.log('individual guest →', solo);
  if (solo.join() !== 'Ann Park') throw new Error('Ann should only see herself');
  await p.click('button:has-text("Back")');

  // A family, found by its household name, answers together.
  await p.fill('input[autocomplete=name]', 'the doe family');
  await p.click('button:has-text("Continue")');
  await p.waitForSelector('fieldset.guest');
  console.log('household heading →', await p.textContent('.rsvp-form .section-title'));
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
  await server.close();
  process.exit(failed ? 1 : 0);
}
