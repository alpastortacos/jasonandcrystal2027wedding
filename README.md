# Crystal & Jason · July 17, 2027

Our wedding website. It's a React app that Vite compiles to static files, hosted free on GitHub Pages. A Google Sheet holds all the content and the RSVPs.

```
GitHub Pages (React build) ──fetch──► Apps Script web app ──► Google Sheet (private)
```

## 1. Set up the Google Sheet (once, about 10 minutes)

1. Create a new Google Sheet, for example "Wedding Website".
2. Open **Extensions → Apps Script**. Delete the sample code, paste in all of [`apps-script/Code.gs`](apps-script/Code.gs), and save.
3. Pick **`setupSheet`** in the function dropdown and click **Run**. Approve the permissions prompt. Google warns that the app isn't verified because it's your own script: click Advanced → Go to project.
   - This creates every tab and fills it from the website's `content.json`. It also creates the **RSVP** tab with checkbox columns and one test guest.
   - It downloads `content.json` from the live site, so push the site first (section 3). Otherwise, temporarily change `SEED_URL` at the top of the script.
4. Click **Deploy → New deployment → Web app**, then set:
   - Execute as: **Me**
   - Who has access: **Anyone**
5. Copy the Web app URL. It ends in `/exec`.
6. Optional: on the **Settings** tab, put your email in `private_notify_email` to get an email for every RSVP.

> After changing `Code.gs`, choose **Deploy → Manage deployments → Edit → New version**. That keeps the same URL.

## 2. Manage your guest list (the RSVP tab)

Each row is one guest. You fill in the first columns, and the site fills in the rest.

| party_id | full_name | ceremony_invited | ceremony_response | reception_invited | reception_response | meal | dietary | email | message | updated_at |
|---|---|---|---|---|---|---|---|---|---|---|
| 12 | Jane Doe | ☑ | *(site)* | ☑ | *(site)* | | | | | |
| 12 | John Doe | ☑ | *(site)* | ☐ | | | | | | |

- **party_id** groups a household. Anyone in the party can look up their name and RSVP for everyone in it.
- Tick **`<event>_invited`** for each event a guest may attend. Guests only see and answer events that are ticked for them, and the server checks the ticks again on submit.
- To **add an event**, such as a rehearsal dinner:
  1. Add a row to **Schedule** with an `event_id` like `rehearsal`. Set `visibility` to `invite-only` to hide it from the public schedule; invited guests see it after they RSVP.
  2. Add the columns `rehearsal_invited` and `rehearsal_response` to RSVP. Use Insert → Checkbox for the first one.
- Guests are matched by full name. Case, accents, punctuation, and a missing middle name don't matter. Only people you list can RSVP, and the site never adds rows.
- Set **`meal_options`** in Settings to a comma-separated list, for example `Beef, Fish, Vegetarian`, to show a meal question. Leave it blank to hide the question.

## 3. Deploy the website (Vercel)

1. In Vercel, choose **Add New → Project** and import `alpastortacos/jasonandcrystal2027wedding`. `vercel.json` sets the build, so keep the defaults.
2. Under **Project → Settings → Environment Variables**, add `VITE_APPS_SCRIPT_URL` with your `/exec` URL, then redeploy.
3. Every push to `main` deploys to production. Every other branch gets its own preview URL.

Without `VITE_APPS_SCRIPT_URL`, the site still works from the bundled `public/content.json`, and the RSVP page says "opening soon".

**Custom domain:** add it under **Project → Settings → Domains** and point DNS at Vercel as shown there. Then set `SEED_URL` in `apps-script/Code.gs` to `https://<your-domain>/content.json`.

**Legacy GitHub Pages:** `.github/workflows/deploy.yml` still publishes to https://alpastortacos.github.io/jasonandcrystal2027wedding/ (using the repo variable `APPS_SCRIPT_URL`). Delete it and turn off Pages once Vercel is live.

## 4. Edit content

Edit the Sheet. Changes appear on the site within 5 minutes, or right away if you use **Wedding site → Publish changes now** in the Sheet's menu bar.

| Tab | What it controls |
|---|---|
| Settings | Names, date and time (`wedding_datetime` drives the countdown), the Welcome-page carousel photos in `hero_photos` (separated by `\|`; add as many as you like; end a photo with `@NN%`, e.g. `photos/x.jpg@70%`, to move its crop lower or higher), the popup message, RSVP text, `meal_options`, `moments_upload_url` (for example, a shared Google Photos album link), and `pattern_url` (a background image) |
| Pages | Each page's title, banner photo, and intro text |
| Story / StoryQA | The Our Story page |
| Schedule | Events, with `event_id` and `visibility` |
| WeddingParty, Accommodations, Neighborhoods, Travel, FAQ, Registry, Moments | The matching pages. A page disappears from the nav when its tab is empty. |

**Formatting in cells:** a blank line starts a new paragraph, `**bold**` makes text bold, `[text](https://link)` makes a link, and a line containing only `---` draws a divider.

**Photos:** add them to `public/photos/` and refer to them as `photos/name.jpg`, or paste any full image URL. Shared Google Drive image links don't display reliably.

## Development

```bash
npm install
cp .env.example .env.local   # optional: add VITE_APPS_SCRIPT_URL to test against the real Sheet
npm run dev                  # http://localhost:5173/
npm test                     # Apps Script logic tests + browser RSVP test (mock backend)
npm run build && npm run preview && npm run screenshots   # screenshots go to scripts/out/site/
npm run scrape               # re-capture the old Joy site (text, theme, screenshots) into scripts/out/
```
