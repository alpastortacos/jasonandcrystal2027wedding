import { useContent, usePage } from '../ContentContext.jsx';
import { asset } from '../api.js';
import PageHeader from '../components/PageHeader.jsx';
import RichText from '../components/RichText.jsx';
import Kicker from '../components/Kicker.jsx';
import { parsePhoto } from '../components/HeroCarousel.jsx';

const num = (n) => String(n).padStart(2, '0');

export default function Story() {
  const { story, storyQA, settings } = useContent();
  const page = usePage('story');
  // A chapter without its own photo borrows one of the Welcome photos (not the banner already shown above it).
  const banner = page.banner || '';
  const pool = (settings.hero_photos || '').split('|').map((s) => s.trim()).filter(Boolean)
    .map(parsePhoto).filter((p) => p.src !== banner);
  const photoFor = (s, i) => (s.photo ? { src: s.photo, focus: null } : pool.length ? pool[i % pool.length] : null);
  const band = (i) => (i % 2 ? 'olive' : 'cream');

  return (
    <>
      <PageHeader id="story" fallbackTitle="Our Story" />
      {story.map((s, i) => {
        const photo = photoFor(s, i);
        return (
          <section key={i} className={`band band-${band(i)} story-chapter${i % 2 ? ' flip' : ''}`}>
            <div className={`measure-wide story-spread${photo ? '' : ' no-photo'}`}>
              {photo && (
                <figure className="story-figure">
                  <img src={asset(photo.src)} alt="" loading="lazy"
                    style={photo.focus ? { objectPosition: `center ${photo.focus}` } : undefined} />
                </figure>
              )}
              <div className="story-block">
                <Kicker n={i + 1}>{`/ ${num(story.length)}`}</Kicker>
                {s.heading && <h2 className="section-title">{s.heading}</h2>}
                <RichText text={s.body} className={`rich story-text${i === 0 ? ' dropcap' : ''}`} />
              </div>
            </div>
          </section>
        );
      })}
      {storyQA.length > 0 && (
        <section className={`band band-${band(story.length)}`}>
          <div className="measure-wide">
            <div className="qa-list story-qa">
              {storyQA.map((q, i) => (
                <div key={i} className="qa">
                  <span className="qa-num" aria-hidden="true">{num(i + 1)}</span>
                  <h3>{q.question}</h3>
                  <RichText text={q.answer} />
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
