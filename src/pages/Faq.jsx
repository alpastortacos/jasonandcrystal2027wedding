import { useContent } from '../ContentContext.jsx';
import PageHeader from '../components/PageHeader.jsx';
import RichText from '../components/RichText.jsx';

export default function Faq() {
  const { faq } = useContent();
  return (
    <>
      <PageHeader id="faq" fallbackTitle="Q&A" />
      <section className="band band-cream">
        <div className="measure qa-list faq-list">
          {faq.map((q, i) => (
            <div key={i} className="qa">
              <span className="qa-num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
              <div>
                <h3>{q.question}</h3>
                <RichText text={q.answer} />
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
