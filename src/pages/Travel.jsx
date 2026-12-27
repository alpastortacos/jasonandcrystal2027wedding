import { useContent } from '../ContentContext.jsx';
import PageHeader from '../components/PageHeader.jsx';
import RichText from '../components/RichText.jsx';

export default function Travel() {
  const { travel } = useContent();
  return (
    <section className="center">
      <PageHeader id="travel" fallbackTitle="Travel" />
      <div className="card-grid travel-grid">
        {travel.map((t, i) => (
          <div key={i} className="card travel-block">
            {t.heading && <h2 className="card-title">{t.heading}</h2>}
            <RichText text={t.body} />
          </div>
        ))}
      </div>
    </section>
  );
}
