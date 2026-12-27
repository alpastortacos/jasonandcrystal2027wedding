import { useContent } from '../ContentContext.jsx';
import PageHeader from '../components/PageHeader.jsx';
import { EventList } from '../components/EventCard.jsx';

export default function Schedule() {
  const { schedule } = useContent();
  return (
    <section>
      <div className="center"><PageHeader id="schedule" fallbackTitle="Schedule" /></div>
      <EventList events={schedule} showMaps />
    </section>
  );
}
