import { Link } from 'react-router-dom';
import { useContent, usePage } from '../ContentContext.jsx';
import HeroCarousel from '../components/HeroCarousel.jsx';
import Countdown from '../components/Countdown.jsx';
import RichText from '../components/RichText.jsx';

// The welcome text is split at its "---" dividers (English, Chinese, Vietnamese) so each sits in its own column.
const sections = (text) =>
  String(text || '').replace(/\r/g, '').split(/^\s*-{3,}\s*$/m).map((s) => s.trim()).filter(Boolean);

export default function Welcome() {
  const { settings } = useContent();
  const page = usePage('welcome');
  const photos = (settings.hero_photos || '').split('|').map((s) => s.trim()).filter(Boolean);
  const letters = sections(page.intro);

  return (
    <>
      {photos.length > 0 && <HeroCarousel photos={photos} />}
      <section className="band band-olive">
        <div className="measure welcome center">
          {settings.location_display && <p className="kicker welcome-place">{settings.location_display}</p>}
          {settings.date_display && <p className="welcome-date">{settings.date_display}</p>}
          <Countdown to={settings.wedding_datetime} />
          <Link to="/rsvp" className="btn btn-solid">RSVP</Link>
        </div>
      </section>
      {letters.length > 0 && (
        <section className="band band-cream">
          <div className={`measure-wide welcome-letters cols-${Math.min(letters.length, 3)}`}>
            {letters.map((text, i) => <RichText key={i} text={text} className="rich letter" />)}
          </div>
        </section>
      )}
    </>
  );
}
