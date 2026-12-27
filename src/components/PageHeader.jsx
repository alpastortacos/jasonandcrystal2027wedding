import { useContent, usePage } from '../ContentContext.jsx';
import { asset } from '../api.js';
import RichText from './RichText.jsx';
import Kicker from './Kicker.jsx';
import { parsePhoto } from './HeroCarousel.jsx';

/**
 * A page's opening, from that page's row in the Pages tab.
 * With a banner photo: the photo runs full width with the title set over it, and the intro follows on an olive band.
 * Without one: an olive band holding the title and intro. `children` render between the title and the intro.
 */
export default function PageHeader({ id, fallbackTitle, showIntro = true, children }) {
  const page = usePage(id);
  const { settings } = useContent();
  const title = page.title || fallbackTitle;
  // If the banner is also a Welcome photo with an "@NN%" crop point, use the same crop here.
  const focus = (settings.hero_photos || '').split('|').map((x) => parsePhoto(x.trim()))
    .find((x) => x.src === page.banner)?.focus;
  const intro = showIntro && page.intro ? <RichText text={page.intro} className="rich intro lede" /> : null;

  if (page.banner) {
    return (
      <>
        <header className="page-hero">
          <img src={asset(page.banner)} alt="" style={focus ? { objectPosition: `center ${focus}` } : undefined} />
          <div className="page-hero-text">
            {settings.date_display && <Kicker>{settings.date_display}</Kicker>}
            <h1 className="page-title">{title}</h1>
          </div>
        </header>
        {(intro || children) && (
          <section className="band band-olive band-lede center">
            <div className="measure">{children}{intro}</div>
          </section>
        )}
      </>
    );
  }
  return (
    <header className="band band-olive page-hero-plain center">
      <div className="measure">
        {settings.date_display && <Kicker>{settings.date_display}</Kicker>}
        <h1 className="page-title">{title}</h1>
        {children}
        {intro}
      </div>
    </header>
  );
}
