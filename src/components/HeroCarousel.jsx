import { asset } from '../api.js';

const SECONDS_PER_PHOTO = 6; // scroll speed: how long one photo takes to pass

/**
 * Full-bleed strip of photos that scrolls left continuously and loops forever.
 * It shows 3 photos across on desktop and 2 on phones. The photos are rendered twice, and the
 * CSS animation moves the track by exactly one set, so the loop has no visible seam.
 * Visitors whose device asks for reduced motion get a still strip.
 */
export default function HeroCarousel({ photos }) {
  const n = photos.length;
  const scrolls = n >= 3;
  const tiles = scrolls ? [...photos, ...photos] : photos;

  return (
    <div
      className={`carousel ${scrolls ? 'scrolling' : 'static'}`}
      aria-label="Photos of Crystal and Jason"
      role="img"
      style={{ '--n': n, '--duration': `${n * SECONDS_PER_PHOTO}s` }}
    >
      <div className="carousel-track">
        {tiles.map((p, i) => (
          <div className="carousel-tile" key={i} aria-hidden="true">
            <img src={asset(p)} alt="" loading={i < 4 ? 'eager' : 'lazy'} draggable="false" />
          </div>
        ))}
      </div>
    </div>
  );
}
