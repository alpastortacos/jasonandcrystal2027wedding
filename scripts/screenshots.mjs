// Screenshots every page of the local preview (npm run build && npm run preview) at desktop and mobile widths.
import { chromium } from 'playwright';
const out = process.argv[2] || 'scripts/out/site';
import fs from 'node:fs'; fs.mkdirSync(out, { recursive: true });
const base = 'http://localhost:4173/jasonandcrystal2027wedding/';
const pages = ['', 'story', 'schedule', 'wedding-party', 'where-to-stay', 'faq', 'registry', 'travel', 'moments', 'rsvp'];
const b = await chromium.launch();
const errors = [];
for (const [w, h, tag] of [[1440, 900, 'desktop'], [390, 844, 'mobile']]) {
  // Reduced motion turns off the scroll fade-in, so full-page shots show all the text.
  const ctx = await b.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
  await ctx.addInitScript(() => sessionStorage.setItem('popup-seen', '1'));
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  for (const pg of pages) {
    await p.goto(base + '#/' + pg);
    await p.waitForTimeout(900);
    await p.screenshot({ path: `${out}/${pg || 'welcome'}-${tag}.png`, fullPage: true });
  }
  await ctx.close();
}
await b.close();
console.log('errors:', errors.length ? errors : 'none');
