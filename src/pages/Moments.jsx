import { useEffect, useState } from 'react';
import { useContent } from '../ContentContext.jsx';
import { asset } from '../api.js';
import PageHeader from '../components/PageHeader.jsx';

export default function Moments() {
  const { moments, settings } = useContent();
  const [open, setOpen] = useState(-1);

  useEffect(() => {
    if (open < 0) return;
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(-1);
      if (e.key === 'ArrowRight') setOpen((i) => (i + 1) % moments.length);
      if (e.key === 'ArrowLeft') setOpen((i) => (i - 1 + moments.length) % moments.length);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, moments.length]);

  return (
    <>
      <PageHeader id="moments" fallbackTitle="Moments">
        {settings.moments_upload_url && (
          <a className="btn" href={settings.moments_upload_url} target="_blank" rel="noreferrer">Share your photos</a>
        )}
      </PageHeader>
      <section className="band band-cream">
        <div className="measure-wide gallery">
          {moments.map((m, i) => (
            <button key={i} className="gallery-item" onClick={() => setOpen(i)} aria-label={m.caption || `Photo ${i + 1}`}>
              <img src={asset(m.photo)} alt={m.caption || ''} loading="lazy" />
            </button>
          ))}
        </div>
      </section>

      {open >= 0 && moments[open] && (
        <div className="lightbox" onClick={() => setOpen(-1)} role="dialog" aria-modal="true">
          <button className="lb-x" aria-label="Close">×</button>
          {moments.length > 1 && (
            <button className="lb-prev" aria-label="Previous" onClick={(e) => { e.stopPropagation(); setOpen((open - 1 + moments.length) % moments.length); }}>‹</button>
          )}
          <figure onClick={(e) => e.stopPropagation()}>
            <img src={asset(moments[open].photo)} alt={moments[open].caption || ''} />
            {moments[open].caption && <figcaption>{moments[open].caption}</figcaption>}
          </figure>
          {moments.length > 1 && (
            <button className="lb-next" aria-label="Next" onClick={(e) => { e.stopPropagation(); setOpen((open + 1) % moments.length); }}>›</button>
          )}
        </div>
      )}
    </>
  );
}
