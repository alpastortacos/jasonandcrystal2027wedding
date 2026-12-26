import { useState } from 'react';
import { useContent } from '../ContentContext.jsx';
import { lookupGuest, submitRsvp } from '../api.js';
import PageHeader from '../components/PageHeader.jsx';
import EventCard from '../components/EventCard.jsx';
import RichText from '../components/RichText.jsx';

const fromSheet = (v) => (v === 'Accepted' ? 'yes' : v === 'Declined' ? 'no' : '');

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
          responses: Object.fromEntries(m.events.map((ev) => [ev.event_id, fromSheet(ev.response)])),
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
  const setResponse = (name, id, v) =>
    setAnswers((a) => ({ ...a, [name]: { ...a[name], responses: { ...a[name].responses, [id]: v } } }));

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    const missing = party.members.some((m) => m.events.some((ev) => !answers[m.name].responses[ev.event_id]));
    if (missing) {
      setError('Please choose accept or decline for every event.');
      return;
    }
    setBusy(true);
    try {
      const res = await submitRsvp({
        q: query.trim(),
        email,
        message,
        members: party.members.map((m) => ({ name: m.name, ...answers[m.name] })),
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
  const anyAccepted = (name) => Object.values(answers[name]?.responses || {}).includes('yes');

  return (
    <section className="center rsvp">
      <PageHeader id="rsvp" fallbackTitle="RSVP" />

      {step === 'lookup' && (
        <form className="rsvp-form narrow" onSubmit={onLookup}>
          <RichText text={settings.rsvp_intro || 'Enter your full name, or your household name as it appears on your invitation (such as “The Smith Family”).'} />
          <label className="field">
            <span>Your name or household name</span>
            <input value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="name" placeholder="First and last name, or “The … Family”" required minLength={3} />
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
              {m.events.map((ev) => (
                <div key={ev.event_id} className="rsvp-event">
                  <div>
                    <div className="rsvp-event-title">{ev.title}</div>
                    <div className="muted small">{[ev.date, ev.start].filter(Boolean).join(' · ')}</div>
                  </div>
                  <div className="choice" role="radiogroup" aria-label={`${m.name}: ${ev.title}`}>
                    {[['yes', 'Joyfully accepts'], ['no', 'Regretfully declines']].map(([v, label]) => (
                      <label key={v} className={answers[m.name].responses[ev.event_id] === v ? 'on' : ''}>
                        <input type="radio" name={`${m.name}-${ev.event_id}`} value={v}
                          checked={answers[m.name].responses[ev.event_id] === v}
                          onChange={() => setResponse(m.name, ev.event_id, v)} />
                        {label}
                      </label>
                    ))}
                  </div>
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
