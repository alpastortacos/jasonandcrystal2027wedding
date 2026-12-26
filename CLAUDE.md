# CLAUDE.md

Wedding website for Crystal & Jason (Saturday, July 17, 2027, Brooklyn, NY). It replaces their Joy site (withjoy.com/crystal-and-jason-july-17-2027) and copies its pages, content, and look.

## Rules

- **Never `git push` and never trigger a deploy** unless the user explicitly says so in their current message. Every push to `main` redeploys the live site (through GitHub Actions to Pages, and through Vercel once the repo is connected there), and so does running the workflow by hand. Committing locally is fine. An earlier approval doesn't carry over.
- **Hosting is moving to Vercel.** `vercel.json` builds `dist/` at base `/`. Until the move is finished, `.github/workflows/deploy.yml` still publishes to GitHub Pages with `VITE_BASE=/jasonandcrystal2027wedding/`. Delete that workflow once the Vercel site is confirmed working.
- Legacy live site: https://alpastortacos.github.io/jasonandcrystal2027wedding/. Repo: `alpastortacos/jasonandcrystal2027wedding`.
- `gh` is not installed. Read Pages deploy status from the public API: `https://api.github.com/repos/alpastortacos/jasonandcrystal2027wedding/actions/runs`.

## Stack and architecture

React 19 + Vite + react-router-dom (`HashRouter`). It compiles to static files and is hosted on Vercel (moving from GitHub Pages). The data store is a private Google Sheet, read and written through a Google Apps Script web app.

```
Vercel / GitHub Pages (dist/) ──GET ?action=content / ?action=lookup, POST RSVP──► apps-script/Code.gs ──► Google Sheet
```

- **Content flow:** `src/api.js` `getContent()` fetches from Apps Script when `VITE_APPS_SCRIPT_URL` is set, and otherwise falls back to `public/content.json`. `src/ContentContext.jsx` paints the last copy cached in localStorage first, then refreshes it.
- **`public/content.json`** has three jobs: it is the fallback content, the seed data (`setupSheet()` in Code.gs fetches it from the live site to fill the tabs), and the content-shape reference. Keys match the Sheet tabs: `Settings`→`settings` (key/value object), `Pages`, `Story`, `StoryQA`, `Schedule`, `WeddingParty`, `Accommodations`, `Neighborhoods`, `Travel`, `FAQ`→`faq`, `Registry`, `Moments`. When you add a field, add it to content.json too.
- **RSVP tab = the guest list.** One row per guest: `party_id`, `full_name`, then `<event_id>_invited` (a checkbox) and `<event_id>_response` for each event, then `meal`, `dietary`, `email`, `message`, `updated_at`. Event IDs come from the `Schedule` tab. The server re-checks invites on every POST and only updates existing rows, never appends. The `content` endpoint must never expose RSVP data, `private_*` Settings keys, or `invite-only` schedule rows. Tests enforce all three.
- **Apps Script details:**
  - It reads with `getDisplayValues()`, so dates and times stay as typed.
  - `setupSheet()` writes cells as plain text (`@` format).
  - The site POSTs with `Content-Type: text/plain` to avoid a CORS preflight.
  - After editing Code.gs, the user must paste it into the Apps Script editor and use Deploy → Manage deployments → New version. Pushing to git does not update it.
- **Routing:** `HashRouter` (`/#/schedule`). We kept it on Vercel so links already shared keep working. The base path is `/` (`vite.config.js`, overridable with `VITE_BASE`). Build image paths with `asset()` from `src/api.js`, never with a leading `/`.
- **Pages** (`src/pages/`): Welcome, Story, Schedule, WeddingParty, WhereToStay, Faq, Registry, Travel, Moments, Rsvp. Nav items are defined in `src/components/Layout.jsx`, and an item hides itself when its tab is empty.
- **Sheet cell formatting** goes through `src/components/RichText.jsx`: a blank line starts a paragraph, a newline becomes `<br>`, `---` draws a divider, plus `**bold**` and `[text](url)`. Don't render raw HTML from the Sheet.
- **Scroll fade-in (every page):** text fades up the first time it scrolls into view, and then stays shown; scrolling back up doesn't replay it. `src/components/useScrollReveal.js` does this, called once from `Layout.jsx` on the page wrapper, so no page needs its own code.
  - The `REVEAL` selector list in `Layout.jsx` picks what fades: titles, RichText paragraphs, and whole units (`.card`, `.qa`, `.event`, `.person`, `.rsvp-form`). A match nested inside another match is skipped, so a card fades as one piece. To make new page content fade, give it a class and add that class to `REVEAL`.
  - Photos (banner, carousel, gallery) are left out on purpose.
  - The `.reveal` / `.revealed` styles are in `theme.css`. Text is hidden before the first paint, then revealed once its top passes 92% of the window height, with a small stagger when several items show at once. Anything above that line is revealed too, so a jump (End key, restored scroll) never leaves text hidden.
  - It re-runs on route change and when content refreshes. Elements that render later (such as the RSVP steps after the lookup) just appear, without a fade.
  - It is off under `prefers-reduced-motion`. `npm run screenshots` sets reduced motion for that reason, so full-page shots show all the text.
- **Welcome carousel:** `src/components/HeroCarousel.jsx` is a continuous CSS marquee that never pauses, by user request. It renders the photo list twice and animates `translateX(-50%)`. The tiles are 16:9 landscape (`--ratio`), with 1.5 across on desktop and 1.1 on phones (`--cols`), cropped at `object-position: center 35%` by default. A `hero_photos` entry can end in `@NN%` to set its own vertical crop point; `parsePhoto()` handles it. Most photos are portrait, so check every crop after any size change. It stands still under `prefers-reduced-motion`. `SECONDS_PER_PHOTO` sets the speed. Photos come from `settings.hero_photos`, separated by `|`.

## Design (copied from the Joy site)

Variables live in `src/theme.css`:
- cream page `--page: #f9ebde`
- olive content column `--green: #273705`
- wine names on mobile `--wine`
- fonts: Playfair Display for names and titles, Raleway for body text, Montserrat for buttons and the UI

Layout:
- A centered green column, `--col: 1040px`.
- Full-bleed photo strip on the Welcome page.
- On phones (≤760px), the names sit on the cream background with a hamburger menu.
- The "Message from the Couple" popup shows once per session (`sessionStorage` `popup-seen`).
- Don't copy Joy's floral wallpaper art. `settings.pattern_url` lets the couple supply their own.

Content includes Chinese and Vietnamese sections; keep them when editing text.

## Commands

```bash
npm run dev            # http://localhost:5173/
npm run build          # → dist/
npm run preview        # serves dist/ on :4173 (needed by screenshots and test-carousel)
npm test               # Apps Script unit tests (mock sheet) + browser RSVP e2e (mock backend, builds into dist-e2e/)
node scripts/test-carousel.mjs [url]   # marquee checks; defaults to the local preview, or pass the live URL
npm run screenshots    # every page at 1440px and 390px → scripts/out/site/ (reduced motion, so no fade-in)
node scripts/check-reveal.mjs [url] [page ...]   # scroll fade-in checks on every page; needs preview
npm run scrape         # re-render the old Joy site → scripts/out/ (text, theme values, screenshots)
```

After UI changes, run the build and preview, take screenshots, and look at them. Check both desktop and mobile. Run `npm test` before committing anything that touches `apps-script/Code.gs`, `src/api.js`, or `src/pages/Rsvp.jsx`.

## Environment notes

- Windows with Git Bash. The scratchpad can't import project packages, so put Playwright scripts under `scripts/`.
- Don't write `rm`/`fs.rmSync` cleanup into commands; the safety check blocks it. `dist-e2e/` and `scripts/out/` are gitignored, so leave them in place.
- `.env.local` (gitignored) can hold `VITE_APPS_SCRIPT_URL` for local testing against the real Sheet. On Vercel, set `VITE_APPS_SCRIPT_URL` in Project → Settings → Environment Variables. In the Pages workflow, it comes from the repo variable `APPS_SCRIPT_URL`.
- `apps-script/Code.gs` `SEED_URL` still points at the github.io `content.json`. Switch it to the Vercel domain before Pages is turned off.

## Open items (from the Joy migration)

- "Book Room Block" (`accommodations[].book_url`) and the registry "Contribute" links still point to Joy pages. Replace them with the IHG group link and real fund links.
- Some Our Story Q&A answers (Maldives, Paris, Norway, San Diego) may be Joy sample text; the couple should confirm them.
- The Seattle sample content from Joy (schedule, travel, FAQ) was deliberately left out.
- Not done yet: creating the Google Sheet, deploying Apps Script, and setting `APPS_SCRIPT_URL`. Until then, RSVP shows "opening soon".
