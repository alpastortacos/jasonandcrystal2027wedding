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

/** One event in Joy's schedule layout: date | time | details. */
export default function EventCard({ ev, showDate, showMap }) {
  const time = [ev.start, ev.end].filter(Boolean).join(' to ');
  return (
    <div className="event">
      <div className="event-date">{showDate ? ev.date || 'To Be Announced' : ''}</div>
      <div className="event-time">{time}</div>
      <div className="event-body">
        <h3 className="event-title">{ev.title}</h3>
        <RichText text={ev.notes} />
        {ev.attire && <p className="event-meta"><span aria-hidden>👔</span> {ev.attire}</p>}
        {ev.venue && (
          <p className="event-meta">
            <span aria-hidden>📍</span>{' '}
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
