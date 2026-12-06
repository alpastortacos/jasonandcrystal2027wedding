// Checks the Welcome-page carousel against the local preview.
// Usage: npm run build && npm run preview   (in another terminal)   then: node scripts/test-carousel.mjs
import { chromium } from 'playwright';

const URL = process.argv[2] || 'http://localhost:4173/jasonandcrystal2027wedding/';
const b = await chromium.launch();
const errors = [];
const tx = (p) => p.$eval('.carousel-track', (t) => t.style.transform);
// Current offset in tiles, read from the track's translateX percentage.
const pos = async (p, cols = 3) => Math.round((-parseFloat((await tx(p)).match(/-?[\d.]+/)[0]) * cols) / 100);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let ok = true;
const check = (cond, msg) => { console.log((cond ? 'PASS ' : 'FAIL ') + msg); ok &&= cond; };

async function open(viewport, opts = {}) {
  const ctx = await b.newContext({ viewport, ...opts });
  const p = await ctx.newPage();
  await p.addInitScript(() => sessionStorage.setItem('popup-seen', '1'));
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await p.goto(URL);
  await p.waitForSelector('.carousel-track');
  return p;
}

// Layout + autoplay at desktop and phone widths.
for (const [w, h, cols] of [[1440, 900, 3], [390, 844, 2]]) {
  const p = await open({ width: w, height: h });
  const tileW = await p.$eval('.carousel-tile', (t) => t.getBoundingClientRect().width);
  check(Math.abs(tileW - w / cols) < 2, `${w}px: ${cols} tiles visible (tile ${Math.round(tileW)}px)`);
  check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${w}px: no horizontal scroll`);
  const t0 = await tx(p);
  await wait(5200);
  const t1 = await tx(p);
  check(t0 !== t1, `${w}px: autoplay moved ${t0} → ${t1}`);
}

// Manual controls and wrap-around (hovering pauses autoplay).
const p = await open({ width: 1440, height: 900 });
await p.hover('.carousel');
const n = (await p.$$('.carousel-tile')).length - 3; // real photos, excluding the 3 clones
await p.click('.carousel-btn.prev');
await wait(1000);
check((await pos(p)) === n - 1, `prev from first wraps to last photo (tile ${await pos(p)} of ${n})`);
await p.click('.carousel-btn.next');
await wait(1000);
check((await pos(p)) === 0, `next from last wraps back to first (tile ${await pos(p)})`);
await p.click('.carousel-btn.next');
await wait(1000);
check((await pos(p)) === 1, `next advances one tile (tile ${await pos(p)})`);
await p.focus('.carousel');
await p.keyboard.press('ArrowLeft');
await wait(1000);
check((await pos(p)) === 0, `ArrowLeft key moves back (tile ${await pos(p)})`);
const before = await tx(p);
await wait(5500);
check((await tx(p)) === before, 'autoplay pauses while hovered/focused');

// Reduced motion: no autoplay.
const r = await open({ width: 1440, height: 900 }, { reducedMotion: 'reduce' });
const rt = await tx(r);
await wait(5200);
check((await tx(r)) === rt, 'reduced motion: no autoplay');

await b.close();
check(errors.length === 0, `no console errors ${errors.length ? JSON.stringify(errors) : ''}`);
process.exit(ok ? 0 : 1);
