import { useContent } from '../ContentContext.jsx';
import { asset } from '../api.js';
import PageHeader from '../components/PageHeader.jsx';
import RichText from '../components/RichText.jsx';

export default function Registry() {
  const { registry, settings } = useContent();
  return (
    <section className="center">
      <PageHeader id="registry" fallbackTitle="Registry" showIntro={false} />
      {settings.date_display && <p className="muted">{settings.date_display}</p>}
      <PageIntro />
      <div className="card-grid two">
        {registry.map((r, i) => (
          <div key={i} className="card registry-card">
            {r.image && <img className="card-img" src={asset(r.image)} alt="" loading="lazy" />}
            <h2 className="card-title">{r.title}</h2>
            <RichText text={r.description} />
            {r.url && (
              <a className="btn" href={r.url} target="_blank" rel="noreferrer">{r.button_label || 'View'}</a>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

function PageIntro() {
  const { pages } = useContent();
  const intro = pages.find((p) => p.page === 'registry')?.intro;
  return <RichText text={intro} className="rich intro" />;
}
