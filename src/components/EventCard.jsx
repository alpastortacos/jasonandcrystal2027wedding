import { Link } from 'react-router-dom';
import RichText from './RichText.jsx';

const mapsSearch = (q) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
const mapsEmbed = (q) => `https://www.google.com/maps?q=${encodeURIComponent(q)}&output=embed`;

// "2027-07-17T14:30" → "20270717T143000"
const calStamp = (s) => s.replace(/[-:]/g, '').replace(/^(\d{8}T\d{4})$/, '$100');

function googleCalUrl(ev) {
  const p = new URLSearchParams({
    action: 'TEMPLATE',
    text: ev.title,
    dates: `${calStamp(ev.calendar_start)}/${calStamp(ev.calendar_end || ev.calendar_start)}`,
    ctz: 'America/New_York',
    location: ev.venue || '',
    details: (ev.notes || '').split('\n\n')[0],
  });
  return `https://calendar.google.com/calendar/render?${p}`;
}

function icsUrl(ev) {
  const esc = (s) => String(s || '').replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//wedding//EN', 'BEGIN:VEVENT',
    `UID:${ev.event_id || ev.title}-${calStamp(ev.calendar_start)}@wedding`,
    `DTSTART;TZID=America/New_York:${calStamp(ev.calendar_start)}`,
    `DTEND;TZID=America/New_York:${calStamp(ev.calendar_end || ev.calendar_start)}`,
    `SUMMARY:${esc(ev.title)}`, `LOCATION:${esc(ev.venue)}`,
    `DESCRIPTION:${esc((ev.notes || '').split('\n\n')[0])}`,
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`;
}

// Small line icons, drawn in the text colour, instead of emoji (which render differently on each system).
const Icon = ({ d }) => (
  <svg className="event-icon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
    <path d={d} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
const ICON_ATTIRE = 'M9 3l3 3 3-3M9 3L5 5.5 6.5 10 8 9v12h8V9l1.5 1L19 5.5 15 3M12 6v4';
const ICON_PIN = 'M12 21s-6.5-6.1-6.5-11a6.5 6.5 0 0 1 13 0c0 4.9-6.5 11-6.5 11zM12 12.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4z';

/** Events grouped by day: the date once as a heading, then each event as time | details. */
export function EventList({ events, showMaps = false }) {
  const days = [];
  for (const ev of events) {
    const last = days[days.length - 1];
    if (last && last.date === ev.date) last.events.push(ev);
    else days.push({ date: ev.date, events: [ev] });
  }
  const seenVenues = new Set();
  return (
    <div className="events">
      {days.map((day, d) => (
        <div key={d} className="event-day">
          <h2 className="event-date"><span>{day.date || 'To Be Announced'}</span></h2>
          {day.events.map((ev, i) => {
            // Show the embedded map once per venue, on that venue's last event, as Joy does.
            const rest = events.slice(events.indexOf(ev) + 1);
            const showMap = showMaps && !rest.some((e) => e.venue === ev.venue) && !seenVenues.has(ev.venue);
            seenVenues.add(ev.venue);
            return <EventCard key={ev.event_id || i} ev={ev} n={events.indexOf(ev) + 1} showMap={showMap} />;
          })}
        </div>
      ))}
    </div>
  );
}

/** One event: number and time | details. */
export default function EventCard({ ev, n, showMap }) {
  const time = [ev.start, ev.end].filter(Boolean).join(' to ');
  return (
    <div className="event">
      <div className="event-time">
        {n != null && <span className="event-num" aria-hidden="true">{String(n).padStart(2, '0')}</span>}
        {time}
      </div>
      <div className="event-body">
        <h3 className="event-title">{ev.title}</h3>
        <RichText text={ev.notes} />
        {ev.attire && <p className="event-meta"><Icon d={ICON_ATTIRE} /> {ev.attire}</p>}
        {ev.venue && (
          <p className="event-meta">
            <Icon d={ICON_PIN} />{' '}
            <a href={ev.map_url || mapsSearch(ev.venue)} target="_blank" rel="noreferrer">{ev.venue}</a>
          </p>
        )}
        {showMap && ev.venue && (
          <iframe className="map" title={`Map of ${ev.venue}`} src={mapsEmbed(ev.venue)} loading="lazy" />
        )}
        <div className="event-links">
          {ev.calendar_start && (
            <details className="cal">
              <summary>Add to Calendar</summary>
              <div className="cal-menu">
                <a href={googleCalUrl(ev)} target="_blank" rel="noreferrer">Google Calendar</a>
                <a href={icsUrl(ev)} download={`${ev.event_id || 'event'}.ics`}>Apple / Outlook (.ics)</a>
              </div>
            </details>
          )}
          <Link to="/where-to-stay">Where to Stay</Link>
          {ev.venue && <a href={ev.map_url || mapsSearch(ev.venue)} target="_blank" rel="noreferrer">Directions</a>}
        </div>
      </div>
    </div>
  );
}
