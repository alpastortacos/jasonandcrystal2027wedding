import { useCallback, useEffect, useRef, useState } from 'react';
import { asset } from '../api.js';

const SLIDE_MS = 800; // keep in sync with .carousel-track transition in theme.css
const AUTOPLAY_MS = 4500;

function useMedia(query) {
  const [match, setMatch] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setMatch(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return match;
}

/**
 * Full-bleed strip of photos that slides one tile at a time and loops forever.
 * It shows 3 tiles on desktop and 2 on phones, and autoplays unless the visitor prefers reduced motion.
 */
export default function HeroCarousel({ photos }) {
  const phone = useMedia('(max-width: 760px)');
  const reduced = useMedia('(prefers-reduced-motion: reduce)');
  const visible = phone ? 2 : 3;
  const n = photos.length;
  const loops = n > visible;

  const [index, setIndex] = useState(0);
  const [animate, setAnimate] = useState(true);
  const [paused, setPaused] = useState(false);
  const lastMove = useRef(0);
  const touchX = useRef(null);

  // Start over when the layout switches between phone and desktop.
  useEffect(() => { setAnimate(false); setIndex(0); }, [visible]);

  // A slide uses the clone tiles past the end; once it lands there, jump back to the matching real tile without animating.
  useEffect(() => {
    if (index < n) return;
    const t = setTimeout(() => { setAnimate(false); setIndex(index - n); }, SLIDE_MS + 20);
    return () => clearTimeout(t);
  }, [index, n]);

  const canMove = () => {
    const now = Date.now();
    if (now - lastMove.current < SLIDE_MS + 50) return false;
    lastMove.current = now;
    return true;
  };

  const next = useCallback(() => {
    if (!canMove()) return;
    setAnimate(true);
    setIndex((i) => i + 1);
  }, []);

  const prev = useCallback(() => {
    if (!canMove()) return;
    setIndex((i) => {
      if (i > 0) { setAnimate(true); return i - 1; }
      // At the first tile: jump unseen to its clone at the end, then slide back one.
      setAnimate(false);
      requestAnimationFrame(() => requestAnimationFrame(() => { setAnimate(true); setIndex(n - 1); }));
      return n;
    });
  }, [n]);

  useEffect(() => {
    if (!loops || paused || reduced) return;
    const id = setInterval(() => { if (!document.hidden) next(); }, AUTOPLAY_MS);
    return () => clearInterval(id);
  }, [loops, paused, reduced, next]);

  const tiles = loops ? [...photos, ...photos.slice(0, visible)] : photos;
  const cols = loops ? visible : Math.max(n, 1);

  return (
    <div
      className="carousel"
      role="region"
      aria-roledescription="carousel"
      aria-label="Photos of Crystal and Jason"
      tabIndex={loops ? 0 : undefined}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onKeyDown={(e) => {
        if (!loops) return;
        if (e.key === 'ArrowRight') next();
        if (e.key === 'ArrowLeft') prev();
      }}
      onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => {
        if (!loops || touchX.current == null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        touchX.current = null;
        if (dx < -40) next();
        if (dx > 40) prev();
      }}
      style={{ '--cols': cols }}
    >
      <div
        className="carousel-track"
        style={{
          transform: `translateX(-${(index * 100) / cols}%)`,
          transition: animate ? undefined : 'none',
        }}
      >
        {tiles.map((p, i) => {
          const clone = i >= n;
          return (
            <div className="carousel-tile" key={i} aria-hidden={clone || undefined}>
              <img src={asset(p)} alt="" loading={i < visible ? 'eager' : 'lazy'} draggable="false" />
            </div>
          );
        })}
      </div>
      {loops && (
        <>
          <button className="carousel-btn prev" aria-label="Previous photo" onClick={prev}>‹</button>
          <button className="carousel-btn next" aria-label="Next photo" onClick={next}>›</button>
        </>
      )}
    </div>
  );
}
