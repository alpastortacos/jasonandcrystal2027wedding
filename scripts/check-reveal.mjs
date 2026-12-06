// Checks the scroll fade-in (useScrollReveal) on every page: text starts hidden
// below the fold and is all showing after scrolling to the bottom.
// Usage: node scripts/check-reveal.mjs [base-url] [page ...]   (needs `npm run preview`)
import { chromium } from 'playwright';
const base = process.argv[2] || 'http://localhost:4173/jasonandcrystal2027wedding/';
const pages = process.argv.slice(3);
const list = pages.length ? pages : ['', 'story', 'schedule', 'wedding-party', 'where-to-stay', 'faq', 'registry', 'travel', 'moments', 'rsvp'];
const b = await chromium.launch();
let failed = 0;
for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  const ctx = await b.newContext({ viewport: vp });
  await ctx.addInitScript(() => sessionStorage.setItem('popup-seen', '1'));
  const p = await ctx.newPage();
  for (const page of list) {
    await p.goto(base + '#/' + page); await p.waitForTimeout(1200);
    const stats = () => p.$$eval('.reveal', (els) => ({
      total: els.length,
      shown: els.filter((e) => e.classList.contains('revealed')).length,
      nested: els.filter((e) => e.parentElement.closest('.reveal')).length,
    }));
    const top = await stats();
    for (let y = 0; y < 20000; y += 400) { await p.mouse.wheel(0, 400); await p.waitForTimeout(40); }
    await p.waitForTimeout(400);
    const end = await stats();
    const ok = end.total > 0 && end.shown === end.total && end.nested === 0;
    if (!ok) failed++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${vp.width} /${page || 'welcome'}: ${top.shown}/${top.total} on load, ${end.shown}/${end.total} after scroll, nested ${end.nested}`);
  }
  await ctx.close();
}
await b.close();
process.exit(failed ? 1 : 0);
