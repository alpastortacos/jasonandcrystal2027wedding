// Renders the Joy guest site in headless Chromium and saves text, images,
// theme (computed styles) and screenshots to scripts/out/.
// Usage: npm run scrape
import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';

const BASE = 'https://withjoy.com/crystal-and-jason-july-17-2027';
const PAGES = {
  welcome: '',
  story: '/story',
  schedule: '/schedule',
  vip: '/vip',
  accommodations: '/accommodations',
  faq: '/faq',
  registry: '/registry',
  travel: '/travel',
  moments: '/moments',
  rsvp: '/rsvp',
};
const OUT = path.resolve('scripts/out');

const browser = await chromium.launch();
await fs.mkdir(path.join(OUT, 'screens'), { recursive: true });

async function scrape(name, url, viewport) {
  const page = await browser.newPage({ viewport });
  await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(2500);
  // Scroll to trigger lazy loading.
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 600) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 150));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(800);
  const tag = viewport.width < 600 ? 'mobile' : 'desktop';
  await page.screenshot({ path: path.join(OUT, 'screens', `${name}-${tag}.png`), fullPage: true });
  let data = null;
  if (tag === 'desktop') {
    data = await page.evaluate(() => {
      const style = (el) => {
        if (!el) return null;
        const s = getComputedStyle(el);
        return {
          tag: el.tagName, text: (el.innerText || '').slice(0, 60),
          color: s.color, background: s.backgroundColor, fontFamily: s.fontFamily,
          fontSize: s.fontSize, fontWeight: s.fontWeight, letterSpacing: s.letterSpacing,
          textTransform: s.textTransform, borderColor: s.borderColor,
        };
      };
      const imgs = [...document.querySelectorAll('img')].map((i) => i.currentSrc || i.src);
      const bgImgs = [...document.querySelectorAll('*')]
        .map((e) => getComputedStyle(e).backgroundImage)
        .filter((b) => b && b.startsWith('url('));
      // Distinct background colours actually painted.
      const bgs = {};
      for (const e of document.querySelectorAll('body, body *')) {
        const r = e.getBoundingClientRect();
        if (r.width * r.height < 20000) continue;
        const b = getComputedStyle(e).backgroundColor;
        if (b && b !== 'rgba(0, 0, 0, 0)') bgs[b] = (bgs[b] || 0) + r.width * r.height;
      }
      const fonts = {};
      for (const e of document.querySelectorAll('body *')) {
        if (!e.childNodes.length || ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
        const s = getComputedStyle(e);
        const k = `${s.fontFamily} | ${s.fontSize} | ${s.fontWeight} | ${s.color}`;
        fonts[k] = (fonts[k] || 0) + 1;
      }
      return {
        title: document.title,
        text: document.body.innerText,
        html: document.querySelector('main')?.innerHTML?.slice(0, 200000) || '',
        links: [...document.querySelectorAll('a')].map((a) => ({ text: a.innerText.trim(), href: a.href })),
        images: [...new Set([...imgs, ...bgImgs])],
        theme: {
          body: style(document.body),
          h1: style(document.querySelector('h1')),
          h2: style(document.querySelector('h2')),
          p: style(document.querySelector('p')),
          a: style(document.querySelector('nav a, a')),
          button: style(document.querySelector('button')),
          backgrounds: Object.entries(bgs).sort((a, b) => b[1] - a[1]).slice(0, 8),
          fonts: Object.entries(fonts).sort((a, b) => b[1] - a[1]).slice(0, 15),
          fontFaces: [...document.fonts].map((f) => `${f.family} ${f.weight} ${f.style} ${f.status}`),
        },
      };
    });
  }
  await page.close();
  return data;
}

const results = {};
for (const [name, p] of Object.entries(PAGES)) {
  const url = BASE + p;
  console.log('scraping', url);
  results[name] = await scrape(name, url, { width: 1440, height: 900 });
  await scrape(name, url, { width: 390, height: 844 });
  await fs.writeFile(path.join(OUT, `${name}.json`), JSON.stringify(results[name], null, 2));
}
await browser.close();
console.log('done ->', OUT);
