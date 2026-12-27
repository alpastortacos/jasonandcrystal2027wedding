import { useContent } from '../ContentContext.jsx';
import { asset } from '../api.js';
import PageHeader from '../components/PageHeader.jsx';
import RichText from '../components/RichText.jsx';

const initials = (name) =>
  name.split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase();

export default function WeddingParty() {
  const { weddingParty } = useContent();
  return (
    <>
      <PageHeader id="wedding-party" fallbackTitle="Wedding Party" />
      <section className="band band-cream center">
        <div className="measure-wide party-grid">
          {weddingParty.map((p, i) => (
            <div key={i} className="person">
              {p.photo ? (
                <img className="avatar" src={asset(p.photo)} alt="" loading="lazy" />
              ) : (
                <div className="avatar avatar-initials" aria-hidden>{initials(p.name)}</div>
              )}
              <div className="person-role">{p.role}</div>
              <div className="person-name">{p.name}</div>
              {p.bio && <RichText text={p.bio} className="rich small" />}
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
