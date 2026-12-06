// Checks the Welcome-page photo marquee.
// Usage: node scripts/test-carousel.mjs [url]   (defaults to the local preview: npm run build && npm run preview)
import { chromium } from 'playwright';

const URL = process.argv[2] || 'http://localhost:4173/jasonandcrystal2027wedding/';
const b = await chromium.launch();
const errors = [];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// Current horizontal offset of the track in px, read from the live animation.
const x = (p) => p.$eval('.carousel-track', (t) => new DOMMatrix(getComputedStyle(t).transform).m41);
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
  await wait(500);
  return p;
}

for (const [w, h, cols] of [[1440, 900, 1.5], [390, 844, 1.1]]) {
  const p = await open({ width: w, height: h });
  const tileW = await p.$eval('.carousel-tile', (t) => t.getBoundingClientRect().width);
  check(Math.abs(tileW - w / cols) < 2, `${w}px: ${cols} photos across (tile ${Math.round(tileW)}px)`);
  check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${w}px: no horizontal page scroll`);
  const box = await p.$eval('.carousel-tile', (t) => t.getBoundingClientRect());
  check(box.width > box.height * 1.3, `${w}px: landscape tiles (${Math.round(box.width)}×${Math.round(box.height)})`);

  // Moves steadily left, second after second, with no pauses.
  const xs = [];
  for (let i = 0; i < 4; i++) { xs.push(await x(p)); await wait(1000); }
  const steps = xs.slice(1).map((v, i) => xs[i] - v);
  check(steps.every((d) => d > 5), `${w}px: scrolls continuously (px/sec: ${steps.map(Math.round).join(', ')})`);

  // Hovering does not stop it.
  await p.hover('.carousel');
  const h0 = await x(p); await wait(1000);
  check(h0 - (await x(p)) > 5, `${w}px: keeps scrolling while hovered`);

  // Seamless loop: the second set of photos repeats the first, and the animation runs forever.
  const loop = await p.evaluate(() => {
    const t = document.querySelector('.carousel-track');
    const imgs = [...t.querySelectorAll('img')].map((i) => i.getAttribute('src'));
    const n = imgs.length / 2;
    return { halfMatches: imgs.slice(0, n).join() === imgs.slice(n).join(), anim: getComputedStyle(t).animationIterationCount };
  });
  check(loop.halfMatches && loop.anim === 'infinite', `${w}px: loops forever with duplicated photo set`);
}

// Reduced motion: still strip.
const r = await open({ width: 1440, height: 900 }, { reducedMotion: 'reduce' });
const r0 = await x(r); await wait(1500);
check(r0 === (await x(r)), 'reduced motion: does not scroll');

await b.close();
check(errors.length === 0, `no console errors ${errors.length ? JSON.stringify(errors) : ''}`);
process.exit(ok ? 0 : 1);
