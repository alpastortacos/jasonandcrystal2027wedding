import { Link } from 'react-router-dom';
import { useContent, usePage } from '../ContentContext.jsx';
import { asset } from '../api.js';
import Countdown from '../components/Countdown.jsx';
import RichText from '../components/RichText.jsx';

export default function Welcome() {
  const { settings } = useContent();
  const page = usePage('welcome');
  const photos = (settings.hero_photos || '').split('|').map((s) => s.trim()).filter(Boolean);

  return (
    <>
      {photos.length > 0 && (
        <div className={`hero-strip n${Math.min(photos.length, 4)}`}>
          {photos.slice(0, 4).map((p, i) => (
            <img key={p + i} src={asset(p)} alt="" loading={i ? 'lazy' : 'eager'} />
          ))}
        </div>
      )}
      <section className="welcome center">
        {settings.date_display && <p className="welcome-date">{settings.date_display}</p>}
        {settings.location_display && <p className="welcome-place">{settings.location_display}</p>}
        <Countdown to={settings.wedding_datetime} />
        <Link to="/rsvp" className="btn">RSVP</Link>
        <RichText text={page.intro} className="rich intro" />
      </section>
    </>
  );
}
