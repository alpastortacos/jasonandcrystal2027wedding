import { useState } from 'react';
import { useContent } from '../ContentContext.jsx';
import { lookupGuest, submitRsvp } from '../api.js';
import PageHeader from '../components/PageHeader.jsx';
import EventCard from '../components/EventCard.jsx';
import RichText from '../components/RichText.jsx';

const fromSheet = (v) => (v === 'Accepted' ? 'yes' : v === 'Declined' ? 'no' : '');

// A guest answers once for all their regular events, and separately for each event marked rsvp_separately
// in the Schedule (such as the after party). Each group is {key, events, open}; the regular group's key is 'main'.
// rsvp_separately = later lists the event with no buttons (open: false) until RSVP for it opens.
const groupsOf = (events) => {
  const main = events.filter((ev) => !ev.separate);
  return [
    ...(main.length ? [{ key: 'main', events: main, open: true }] : []),
    ...events.filter((ev) => ev.separate).map((ev) => ({ key: ev.event_id, events: [ev], open: ev.rsvpOpen !== false })),
  ];
};
const openGroups = (events) => groupsOf(events).filter((g) => g.open);

// A saved answer is shown only if it's the same for every event in the group.
const savedAnswer = (events) => {
  const all = [...new Set(events.map((ev) => fromSheet(ev.response)))];
  return all.length === 1 ? all[0] : '';
};

// Events without a time yet say so instead of showing just the date.
const when = (ev) => (ev.start ? [ev.date, ev.start].filter(Boolean).join(' · ') : 'Details coming soon');

export default function Rsvp() {
  const { settings, rsvpEnabled } = useContent();
  const [step, setStep] = useState('lookup'); // lookup → form → done
  const [query, setQuery] = useState('');
  const [party, setParty] = useState(null);
  const [answers, setAnswers] = useState({});
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const mealOptions = (settings.meal_options || '').split(',').map((s) => s.trim()).filter(Boolean);

  async function onLookup(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await lookupGuest(query.trim());
      if (!res.found) throw new Error(res.error || "We couldn't find your invitation.");
      setParty(res);
      setEmail(res.email || '');
      setMessage(res.message || '');
      const a = {};
      res.members.forEach((m) => {
        a[m.name] = {
          meal: m.meal,
          dietary: m.dietary,
          attending: Object.fromEntries(openGroups(m.events).map((g) => [g.key, savedAnswer(g.events)])),
        };
      });
      setAnswers(a);
      setStep('form');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const setAnswer = (name, patch) => setAnswers((a) => ({ ...a, [name]: { ...a[name], ...patch } }));

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    const missing = party.members.some((m) => openGroups(m.events).some((g) => !answers[m.name].attending[g.key]));
    if (missing) {
      setError('Please choose accept or decline for each guest and event.');
      return;
    }
    setBusy(true);
    try {
      const res = await submitRsvp({
        q: query.trim(),
        email,
        message,
        members: party.members.map((m) => {
          const { attending, meal, dietary } = answers[m.name];
          const responses = Object.fromEntries(openGroups(m.events).flatMap((g) => g.events.map((ev) => [ev.event_id, attending[g.key]])));
          return { name: m.name, meal, dietary, responses };
        }),
      });
      if (!res.ok) throw new Error(res.error || 'Something went wrong. Please try again.');
      setStep('done');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (!rsvpEnabled) {
    return (
      <section className="center">
        <PageHeader id="rsvp" fallbackTitle="RSVP" />
        <p>Online RSVP is opening soon. Please check back later!</p>
      </section>
    );
  }

  // Every distinct event the party is invited to, including invite-only events.
  const partyEvents = party
    ? [...new Map(party.members.flatMap((m) => m.events).map((ev) => [ev.event_id, ev])).values()]
    : [];
  const anyAccepted = (name) => Object.values(answers[name]?.attending || {}).includes('yes');
  const setAttending = (name, key, v) => setAnswers((a) => ({ ...a, [name]: { ...a[name], attending: { ...a[name].attending, [key]: v } } }));

  return (
    <section className="center rsvp">
      <PageHeader id="rsvp" fallbackTitle="RSVP" />

      {step === 'lookup' && (
        <form className="rsvp-form narrow" onSubmit={onLookup}>
          <RichText text={settings.rsvp_intro || 'Enter your first and last name, or your household name as it appears on your invitation (such as “The Smith Family”).'} />
          <label className="field">
            <span>Your first and last name, or household name</span>
            <input value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="name" placeholder="e.g. Jane Smith or The Smith Family" required minLength={3} />
          </label>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="btn" disabled={busy}>{busy ? 'Finding your invitation…' : 'Continue'}</button>
        </form>
      )}

      {step === 'form' && party && (
        <form className="rsvp-form" onSubmit={onSubmit}>
          {party.partyName && <h2 className="section-title">{party.partyName}</h2>}
          <p>{party.individual || party.members.length === 1
            ? 'We found your invitation! Please respond below.'
            : 'We found your invitation! Please respond for everyone in your party.'}</p>
          {party.members.map((m) => (
            <fieldset key={m.name} className="guest">
              <legend>{m.name}</legend>
              {m.events.length === 0 && <p className="muted">No events to respond to.</p>}
              {groupsOf(m.events).map((g) => (
                <div key={g.key} className="rsvp-event">
                  <ul className="rsvp-invited" aria-label={`${m.name} is invited to`}>
                    {g.events.map((ev) => (
                      <li key={ev.event_id}>
                        <span className="rsvp-event-title">{ev.title}</span>
                        <span className="muted small">{when(ev)}</span>
                      </li>
                    ))}
                  </ul>
                  {!g.open && <p className="muted small rsvp-later">RSVP coming soon</p>}
                  {g.open && <div className="choice" role="radiogroup" aria-label={`${m.name}: ${g.events.map((ev) => ev.title).join(', ')}`}>
                    {[['yes', 'Joyfully accepts'], ['no', 'Regretfully declines']].map(([v, label]) => (
                      <label key={v} className={answers[m.name].attending[g.key] === v ? 'on' : ''}>
                        <input type="radio" name={`${m.name}-${g.key}`} value={v}
                          checked={answers[m.name].attending[g.key] === v}
                          onChange={() => setAttending(m.name, g.key, v)} />
                        {label}
                      </label>
                    ))}
                  </div>}
                </div>
              ))}
              {anyAccepted(m.name) && mealOptions.length > 0 && (
                <label className="field">
                  <span>Meal choice</span>
                  <select value={answers[m.name].meal} onChange={(e) => setAnswer(m.name, { meal: e.target.value })} required>
                    <option value="">Choose…</option>
                    {mealOptions.map((o) => <option key={o}>{o}</option>)}
                  </select>
                </label>
              )}
              {anyAccepted(m.name) && (
                <label className="field">
                  <span>Dietary restrictions or allergies</span>
                  <input value={answers[m.name].dietary} onChange={(e) => setAnswer(m.name, { dietary: e.target.value })} />
                </label>
              )}
            </fieldset>
          ))}
          <label className="field">
            <span>Email (for updates)</span>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
          </label>
          <label className="field">
            <span>A note for the couple (optional)</span>
            <textarea rows={3} value={message} onChange={(e) => setMessage(e.target.value)} />
          </label>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="btn-row">
            <button type="button" className="btn btn-ghost" onClick={() => { setStep('lookup'); setError(''); }}>Back</button>
            <button className="btn" disabled={busy}>{busy ? 'Sending…' : 'Submit RSVP'}</button>
          </div>
        </form>
      )}

      {step === 'done' && (
        <div>
          <h2 className="section-title">Thank you!</h2>
          <p>Your RSVP has been saved. You can come back to this page any time before {settings.rsvp_deadline || 'the deadline'} to change it.</p>
          {partyEvents.length > 0 && (
            <>
              <h2 className="section-title">Your events</h2>
              <div className="events">
                {partyEvents.map((ev, i) => (
                  <EventCard key={ev.event_id} ev={ev} showDate={i === 0 || ev.date !== partyEvents[i - 1].date} showMap={false} />
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}
