import { Link } from 'react-router-dom';
import { useContent, usePage } from '../ContentContext.jsx';
import HeroCarousel from '../components/HeroCarousel.jsx';
import Countdown from '../components/Countdown.jsx';
import RichText from '../components/RichText.jsx';

export default function Welcome() {
  const { settings } = useContent();
  const page = usePage('welcome');
  const photos = (settings.hero_photos || '').split('|').map((s) => s.trim()).filter(Boolean);

  return (
    <>
      {photos.length > 0 && <HeroCarousel photos={photos} />}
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
