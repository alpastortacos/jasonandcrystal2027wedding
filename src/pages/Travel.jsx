import { useContent } from '../ContentContext.jsx';
import PageHeader from '../components/PageHeader.jsx';
import RichText from '../components/RichText.jsx';

export default function Travel() {
  const { travel } = useContent();
  return (
    <section className="center">
      <PageHeader id="travel" fallbackTitle="Travel" />
      {travel.map((t, i) => (
        <div key={i} className="travel-block">
          {t.heading && <h2 className="section-title">{t.heading}</h2>}
          <RichText text={t.body} />
        </div>
      ))}
    </section>
  );
}
