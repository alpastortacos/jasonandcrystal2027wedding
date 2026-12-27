import { useContent } from '../ContentContext.jsx';
import PageHeader from '../components/PageHeader.jsx';
import RichText from '../components/RichText.jsx';
import Kicker from '../components/Kicker.jsx';

export default function Travel() {
  const { travel } = useContent();
  return (
    <>
      <PageHeader id="travel" fallbackTitle="Travel" />
      <section className="band band-cream">
        <div className="measure-wide card-grid travel-grid">
          {travel.map((t, i) => (
            <div key={i} className="card travel-block">
              <Kicker n={i + 1} />
              {t.heading && <h2 className="card-title">{t.heading}</h2>}
              <RichText text={t.body} />
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
