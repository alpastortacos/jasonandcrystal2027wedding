import { useContent } from '../ContentContext.jsx';
import PageHeader from '../components/PageHeader.jsx';
import { EventList } from '../components/EventCard.jsx';

export default function Schedule() {
  const { schedule } = useContent();
  return (
    <>
      <PageHeader id="schedule" fallbackTitle="Schedule" />
      <section className="band band-cream">
        <div className="measure-mid"><EventList events={schedule} showMaps /></div>
      </section>
    </>
  );
}
