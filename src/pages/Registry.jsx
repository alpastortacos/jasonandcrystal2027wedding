import { useContent } from '../ContentContext.jsx';
import { asset } from '../api.js';
import PageHeader from '../components/PageHeader.jsx';
import RichText from '../components/RichText.jsx';
import Kicker from '../components/Kicker.jsx';

export default function Registry() {
  const { registry } = useContent();
  return (
    <>
      <PageHeader id="registry" fallbackTitle="Registry" />
      <section className="band band-cream center">
        <div className="measure-mid card-grid two">
          {registry.map((r, i) => (
            <div key={i} className="card registry-card">
              {r.image && <img className="card-img" src={asset(r.image)} alt="" loading="lazy" />}
              <Kicker n={i + 1} />
              <h2 className="card-title">{r.title}</h2>
              <RichText text={r.description} />
              {r.url && (
                <a className="btn" href={r.url} target="_blank" rel="noreferrer">{r.button_label || 'View'}</a>
              )}
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
