# CLAUDE.md

Wedding website for Crystal & Jason (Saturday, July 17, 2027, Brooklyn, NY). It replaces their Joy site (withjoy.com/crystal-and-jason-july-17-2027) and copies its pages, content, and look.

## Rules

- **Never `git push` and never deploy** (including `vercel deploy`) unless the user explicitly says so in their current message. Once the repo is connected to Vercel, every push to `main` redeploys the live site, and other branches get preview deploys. Committing locally is fine. An earlier approval doesn't carry over.
- Hosting is Vercel only. The GitHub Pages workflow was removed, so the old github.io site no longer updates. Repo: `alpastortacos/jasonandcrystal2027wedding`. `gh` is not installed.

## Stack and architecture

React 19 + Vite + react-router-dom (`HashRouter`), hosted on Vercel. The static build (`dist/`) plus Vercel Functions in `api/` that read and write a private Google Sheet through the Sheets API, signed in as a service account.

```
browser ──GET /api/content, GET /api/lookup?q=, POST /api/rsvp──► api/*.js ──Sheets API──► Google Sheet
```

- **API (`api/`):** each route file exports `GET`/`POST` as `(Request) => Response` and calls `api/_lib/http.js`. `_lib/` (underscore = not a route) holds:
  - `core.js`: all the rules (content filtering, name matching, invite checks, cell writes), with no Google code. Tests run against it.
  - `backend.js`: Sheets read/write with a hand-signed service-account JWT (no SDK), Resend email, and the `updated_at` timestamp. `getBackend()` returns `globalThis.__weddingBackend` when tests install the in-memory sheet from `scripts/lib/mock-backend.mjs`.
  - Env vars: `GOOGLE_SHEET_ID`, `GOOGLE_SERVICE_ACCOUNT_KEY` (whole JSON key), optional `RESEND_API_KEY`, `RSVP_EMAIL_FROM`, `TIME_ZONE`. Missing Google vars → `/api/content` returns 204 (site uses content.json quietly), lookup and RSVP return 503 "not connected".
  - It reads only the site's tabs (`CONTENT_TABS` + `RSVP`), never other tabs in the spreadsheet. It reads `formattedValue`s, so dates and times stay as typed. It writes with `valueInputOption: RAW`, so guest text never becomes a formula.
  - `/api/content` is cached by Vercel's CDN (`s-maxage=60`), so Sheet edits show within about a minute. The other routes are `no-store`.
- **Local API:** the `vercelApi()` plugin in `vite.config.js` serves `api/*.js` under `npm run dev` and `npm run preview`, and loads `.env.local` into `process.env`. No Vercel CLI needed.
- **Content flow:** `src/api.js` `getContent()` fetches `/api/content` and falls back to `public/content.json` if that fails. It sets `rsvpEnabled` to true only when the Sheet answered; `Rsvp.jsx` shows "opening soon" otherwise. `src/ContentContext.jsx` paints the last copy cached in localStorage first, then refreshes it.
- **`public/content.json`** has three jobs: it is the fallback content, the seed data (`npm run setup-sheet` reads it to fill the tabs), and the content-shape reference. Keys match the Sheet tabs: `Settings`→`settings` (key/value object), `Pages`, `Story`, `StoryQA`, `Schedule`, `WeddingParty`, `Accommodations`, `Neighborhoods`, `Travel`, `FAQ`→`faq`, `Registry`, `Moments`. When you add a field, add it to content.json too.
- **RSVP tab = the guest list.** One row per guest: `party_id`, `party_name`, `rsvp_as`, `full_name`, then `<event_id>_invited` (a checkbox) and `<event_id>_response` for each event, then `meal`, `dietary`, `email`, `message`, `updated_at`. Event IDs come from the `Schedule` tab. A lookup matches `full_name` only (first + last is enough; case, accents and punctuation are ignored). Typing a household name finds nothing; `party_name` is just the form heading. Rows sharing a `party_id` answer together, unless any row's `rsvp_as` is `individual`: then each guest gets only their own row. `findParty()` in `core.js` applies this for both lookup and POST. In the form, each guest gives one accept/decline for all their regular events, plus a separate one for each event whose Schedule `rsvp_separately` column is `yes`. `later` lists the event on its own with "RSVP coming soon" and no buttons, and the server refuses answers for it (the after party, for now). An event with no `start` shows "Details coming soon" there. The server re-checks invites on every POST and only updates existing rows, never appends. The `content` endpoint must never expose RSVP data, `private_*` Settings keys, or `invite-only` schedule rows. Tests enforce all three.
- **`scripts/setup-sheet.mjs`** (`npm run setup-sheet`) creates the tabs as plain text (TEXT format), plus the RSVP tab with checkbox validation and a test guest. It refuses to overwrite existing content tabs without `--overwrite`, and never overwrites RSVP.
- **`apps-script/Code.gs`** is the old Apps Script backend, kept for reference only. Nothing uses it.
- **Routing:** `HashRouter` (`/#/schedule`). We kept it on Vercel so links already shared keep working. The base path is `/`. Build image paths with `asset()` from `src/api.js`, never with a leading `/` (API calls use `/api/...`).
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

Layout ("editorial" style, chosen by the couple over invitation / Chinatown-night alternatives, which stay on local `style/*` branches):
- No boxed column: full-width sections alternate olive (cream text) and cream (olive text, wine headings); the colour variables switch per section so links, buttons and RSVP inputs work on both.
- Cream masthead: dateline, wine Playfair names, nav between rules, RSVP as an olive pill. Deep olive footer.
- Pages with a banner open with it full width and the title overlaid (`PageHeader.jsx`); a banner listed in `hero_photos` with `@NN%` reuses that crop. Pages without a banner open on an olive title band.
- Full-bleed photo strip on the Welcome page, then the welcome text in EN / 中文 / Tiếng Việt columns (split at its `---` dividers).
- Story chapters are photo-beside-text spreads that borrow `hero_photos`; small numbered eyebrows come from `Kicker.jsx`.
- On phones (≤760px), the names sit on the cream background with a hamburger menu.
- The "Message from the Couple" popup shows once per session (`sessionStorage` `popup-seen`).
- Don't copy Joy's floral wallpaper art. `settings.pattern_url` lets the couple supply their own.

Content includes Chinese and Vietnamese sections; keep them when editing text.

## Commands

```bash
npm run dev            # http://localhost:5173/
npm run build          # → dist/
npm run preview        # serves dist/ on :4173 (needed by screenshots and test-carousel)
npm test               # API unit tests (in-memory sheet) + browser RSVP e2e (vite preview in-process, builds into dist-e2e/)
npm run setup-sheet    # fill the real Sheet from public/content.json (needs .env.local)
node scripts/test-carousel.mjs [url]   # marquee checks; defaults to the local preview, or pass the live URL
npm run screenshots    # every page at 1440px and 390px → scripts/out/site/ (reduced motion, so no fade-in)
node scripts/check-reveal.mjs [url] [page ...]   # scroll fade-in checks on every page; needs preview
npm run scrape         # re-render the old Joy site → scripts/out/ (text, theme values, screenshots)
```

After UI changes, run the build and preview, take screenshots, and look at them. Check both desktop and mobile. Run `npm test` before committing anything that touches `api/`, `vite.config.js`, `src/api.js`, or `src/pages/Rsvp.jsx`.

## Environment notes

- Windows with Git Bash. The scratchpad can't import project packages, so put Playwright scripts under `scripts/`.
- Don't write `rm`/`fs.rmSync` cleanup into commands; the safety check blocks it. `dist-e2e/` and `scripts/out/` are gitignored, so leave them in place.
- `.env.local` (gitignored) holds the API env vars for local testing against the real Sheet (see `.env.example`). On Vercel they go in Project → Settings → Environment Variables. Never commit the service account key.

## Open items (from the Joy migration)

- The registry "Contribute" links still point to Joy pages. Replace them with real fund links. (The hotel block now uses the IHG group link, code CJW, Jul 16–18; Joy's rate, deadline and phone details were dropped by request.)
- Some Our Story Q&A answers (Maldives, Paris, Norway, San Diego) may be Joy sample text; the couple should confirm them.
- The Seattle sample content from Joy (schedule, travel, FAQ) was deliberately left out.
- The website Sheet exists ("Crystal & Jason Wedding Website", id in `.env.local`), separate from the couple's planning spreadsheet. Its RSVP tab was filled from their Guest List Tracker (179 guests; ceremony, reception and after party ticked for all, tea ceremony for the couple to tick). `npm run setup-sheet` has been run, so all 13 tabs exist. The service account is `wedding-website@wedding-website-518921.iam.gserviceaccount.com`; its key is in `.env.local`.
- The schedule has four events: `tea_ceremony` (invite-only, time and venue still blank), `ceremony`, `reception`, and `after_party` (public, everyone invited, `rsvp_separately: later` (switch to `yes` to open its RSVP); time and venue blank, notes say "More details coming soon").
- Live since 2026-12-26 at https://jasonandcrystal2027wedding.vercel.app (Vercel team `jason-and-crystal-wedding`, project `jasonandcrystal2027wedding`, Git-connected; this folder is linked via `.vercel/`). `GOOGLE_SHEET_ID` and `GOOGLE_SERVICE_ACCOUNT_KEY` are set for **Production only**, so preview deploys show RSVP as "opening soon" and can't write to the real guest list. Env var changes need a redeploy. Until then, RSVP shows "opening soon".
