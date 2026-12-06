import { useContent } from '../ContentContext.jsx';
import PageHeader from '../components/PageHeader.jsx';
import EventCard from '../components/EventCard.jsx';

export default function Schedule() {
  const { schedule } = useContent();
  const seenVenues = new Set();
  return (
    <section>
      <div className="center"><PageHeader id="schedule" fallbackTitle="Schedule" /></div>
      <div className="events">
        {schedule.map((ev, i) => {
          const showDate = i === 0 || ev.date !== schedule[i - 1].date;
          // Show the embedded map once per venue, on that venue's last event of the day, as Joy does.
          const laterSameVenue = schedule.slice(i + 1).some((e) => e.venue === ev.venue);
          const showMap = !laterSameVenue && !seenVenues.has(ev.venue);
          seenVenues.add(ev.venue);
          return <EventCard key={ev.event_id || i} ev={ev} showDate={showDate} showMap={showMap} />;
        })}
      </div>
    </section>
  );
}
