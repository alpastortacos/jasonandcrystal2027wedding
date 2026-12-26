# Crystal & Jason · July 17, 2027

Our wedding website. It's a React app hosted on Vercel. A few small Vercel functions in `api/` read and write a private Google Sheet, which holds all the content and the RSVPs.

```
Vercel: React build + api/ functions ──Google Sheets API──► Google Sheet (private)
```

## 1. Set up the Google Sheet (once, about 15 minutes)

**a. Create the Sheet.** Make a new, empty Google Sheet, for example "Wedding Website". Copy its id from the URL: `docs.google.com/spreadsheets/d/<id>/edit`. Keep it separate from any planning spreadsheet: the site's service account can edit the whole file it's shared with. The site reads only its own tabs (the ones in section 4, plus RSVP) and ignores any others.

**b. Create a service account** (the robot user the site signs in as):
1. Open [console.cloud.google.com](https://console.cloud.google.com/) and create a project, for example "wedding-site".
2. Go to **APIs & Services → Library**, search for **Google Sheets API**, and click **Enable**.
3. Go to **IAM & Admin → Service Accounts → Create service account**. Give it a name, and skip the optional role steps.
4. Open the new account, go to **Keys → Add key → Create new key → JSON**. A `.json` file downloads. Keep it private, and never commit it.
5. Copy the account's email (it ends in `.iam.gserviceaccount.com`). In the Sheet, click **Share**, paste that email, and give it **Editor** access.

**c. Fill the Sheet.** Copy `.env.example` to `.env.local`, then set:
- `GOOGLE_SHEET_ID` to the id from step a
- `GOOGLE_SERVICE_ACCOUNT_KEY` to the whole JSON file's contents, on one line, in single quotes. The easy way: `node scripts/set-key.mjs "<path to the downloaded .json>"` writes it for you and checks that the site can open the Sheet (`--check` re-runs only the check).

Then run:

```bash
npm run setup-sheet
```

This creates every tab and fills it from `public/content.json`. It also creates the **RSVP** tab, with a checkbox column per event, a `family`/`individual` dropdown, and four test guests, unless an RSVP tab already exists. It refuses to touch content tabs that already exist; `npm run setup-sheet -- --overwrite` replaces them. It never overwrites the RSVP tab.

**d. Optional RSVP emails.** Put your email in `private_notify_email` on the **Settings** tab, create a free [resend.com](https://resend.com) account, and set `RESEND_API_KEY`. To send to anyone other than your own Resend account email, verify a domain in Resend and set `RSVP_EMAIL_FROM`, for example `Crystal & Jason <rsvp@yourdomain.com>`.

## 2. Manage your guest list (the RSVP tab)

Each row is one guest. You fill in the first columns, and the site fills in the rest.

| party_id | party_name | rsvp_as | full_name | ceremony_invited | ceremony_response | reception_invited | reception_response | meal | dietary | email | message | updated_at |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| doe | The Doe Family | family | Jane Doe | ☑ | *(site)* | ☑ | *(site)* | | | | | |
| doe | The Doe Family | family | John Doe | ☑ | *(site)* | ☐ | | | | | | |
| pals | | individual | Ann Park | ☑ | *(site)* | ☑ | *(site)* | | | | | |
| pals | | individual | Bo Kim | ☑ | *(site)* | ☑ | *(site)* | | | | | |

- **party_id** groups people who were invited together. Give every row in the group the same value (any text, such as `doe` or `12`).
- **rsvp_as** sets how a party responds. Pick it from the dropdown:
  - `family` (or blank): anyone in the party types their own name or the `party_name` and answers for everyone in it. Every person needs an answer before the form submits.
  - `individual`: each person types their own name and answers only for themselves. The others don't see or change those answers. If any row in a party says `individual`, the whole party works this way.
- **party_name** (optional) lets a family find their invitation by its household name, such as `The Doe Family`. "The" is optional when typing, but a bare surname like `Doe` doesn't match, so strangers can't open an invitation by guessing a common surname. It also shows as the form's heading. Fill it in on at least one row of the party; it does nothing for `individual` parties.
- Tick **`<event>_invited`** for each event a guest may attend. Guests only see and answer events that are ticked for them, and the server checks the ticks again on submit.
- To **add an event**, such as a rehearsal dinner:
  1. Add a row to **Schedule** with an `event_id` like `rehearsal`. Set `visibility` to `invite-only` to hide it from the public schedule; invited guests see it after they RSVP.
  2. Add the columns `rehearsal_invited` and `rehearsal_response` to RSVP. Use Insert → Checkbox for the first one.
- Guests are matched by full name (or `party_name`). Case, accents, punctuation, and a missing middle name don't matter. Only people you list can RSVP, and the site never adds rows.
- Set **`meal_options`** in Settings to a comma-separated list, for example `Beef, Fish, Vegetarian`, to show a meal question. Leave it blank to hide the question.

## 3. Deploy the website (Vercel)

1. In Vercel, choose **Add New → Project** and import `alpastortacos/jasonandcrystal2027wedding`. `vercel.json` sets the build, so keep the defaults.
2. Under **Project → Settings → Environment Variables**, add `GOOGLE_SHEET_ID` and `GOOGLE_SERVICE_ACCOUNT_KEY` (paste the JSON as is; quotes aren't needed here), plus `RESEND_API_KEY` and `RSVP_EMAIL_FROM` if you use them. Then redeploy.
3. Every push to `main` deploys to production. Every other branch gets its own preview URL.

Until the Google variables are set, the site runs from the bundled `public/content.json`, and the RSVP page says "opening soon".

**Custom domain:** add it under **Project → Settings → Domains** and point DNS at Vercel as shown there.

## 4. Edit content

Edit the Sheet. Changes appear on the site within about a minute: Vercel caches the content for 60 seconds.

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
cp .env.example .env.local   # optional: add the Google variables to test against the real Sheet
npm run dev                  # http://localhost:5173/ (also serves api/, like Vercel)
npm test                     # API logic tests + browser RSVP test (in-memory sheet)
npm run setup-sheet          # create and fill the Sheet's tabs from public/content.json
npm run build && npm run preview && npm run screenshots   # screenshots go to scripts/out/site/
npm run scrape               # re-capture the old Joy site (text, theme, screenshots) into scripts/out/
```

`apps-script/Code.gs` is the old Apps Script backend. The site no longer uses it; `api/` replaced it.
