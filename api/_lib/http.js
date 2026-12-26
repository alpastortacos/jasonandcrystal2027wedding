// Request → Response handlers behind api/content.js, api/lookup.js and api/rsvp.js.
import { getBackend, NotConfiguredError } from './backend.js';
import { buildContent, getSetting, GuestError, lookup, planRsvp, RSVP_TAB } from './core.js';

const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers },
  });

/** An unexpected error → 503 (not set up yet) or 500, without leaking details. `extra` is merged into the body. */
function failure(err, extra = {}) {
  if (err instanceof NotConfiguredError) return json({ ...extra, error: 'The guest list is not connected yet.' }, 503);
  console.error(err);
  return json({ ...extra, error: 'Something went wrong. Please try again in a minute.' }, 500);
}

/**
 * GET /api/content: every public content tab. Cached by Vercel's CDN for a minute.
 * 204 (no Sheet connected yet) tells the site to use its bundled content.json, without a console error.
 */
export async function content() {
  try {
    const tabs = await getBackend().read();
    return json(buildContent(tabs), 200, { 'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=300' });
  } catch (err) {
    if (err instanceof NotConfiguredError) return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
    return failure(err);
  }
}

/** GET /api/lookup?q=NAME: the guest's party and the events each member is invited to. */
export async function lookupGuest(request) {
  try {
    const q = (new URL(request.url).searchParams.get('q') || '').slice(0, 200);
    return json(lookup(await getBackend().read(), q));
  } catch (err) {
    return failure(err);
  }
}

/** POST /api/rsvp {q, members, email, message}: saves answers into the guest's existing rows. */
export async function saveRsvp(request) {
  let body;
  try {
    const text = await request.text();
    if (text.length > 50_000) return json({ ok: false, error: 'That RSVP is too long.' }, 413);
    body = JSON.parse(text);
  } catch {
    return json({ ok: false, error: 'Invalid request.' }, 400);
  }
  try {
    const backend = getBackend();
    // Re-read the Sheet on every save: invites are checked against what's there now.
    const tabs = await backend.read();
    const { updates, summary } = planRsvp(tabs, body || {}, backend.now());
    await backend.write(RSVP_TAB, updates);
    if (summary.length) {
      try {
        await backend.notify(
          getSetting(tabs, 'private_notify_email'),
          'New RSVP: ' + summary[0].split(' · ')[0],
          summary.join('\n') + (body.message ? '\n\nMessage: ' + body.message : ''),
        );
      } catch (err) {
        console.warn('RSVP email failed', err);
      }
    }
    return json({ ok: true });
  } catch (err) {
    if (err instanceof GuestError) return json({ ok: false, error: err.message });
    return failure(err, { ok: false });
  }
}
