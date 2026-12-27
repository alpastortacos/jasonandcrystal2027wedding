import { useContent } from '../ContentContext.jsx';
import PageHeader from '../components/PageHeader.jsx';
import RichText from '../components/RichText.jsx';

export default function Faq() {
  const { faq } = useContent();
  return (
    <section className="center">
      <PageHeader id="faq" fallbackTitle="Q&A" />
      <div className="qa-list faq-list">
        {faq.map((q, i) => (
          <div key={i} className="qa">
            <h3>{q.question}</h3>
            <RichText text={q.answer} />
          </div>
        ))}
      </div>
    </section>
  );
}
