import { useContent } from '../ContentContext.jsx';
import { asset } from '../api.js';
import PageHeader from '../components/PageHeader.jsx';
import RichText from '../components/RichText.jsx';

export default function Story() {
  const { story, storyQA } = useContent();
  return (
    <section className="center">
      <PageHeader id="story" fallbackTitle="Our Story" />
      {story.map((s, i) => (
        <div key={i} className="story-block">
          {i > 0 && <hr className="divider" />}
          {s.heading && <h2 className="section-title">{s.heading}</h2>}
          {s.photo && <img className="story-photo" src={asset(s.photo)} alt="" loading="lazy" />}
          <RichText text={s.body} />
        </div>
      ))}
      {storyQA.length > 0 && story.length > 0 && <hr className="divider" />}
      {storyQA.length > 0 && (
        <div className="qa-list story-qa">
          {storyQA.map((q, i) => (
            <div key={i} className="qa">
              <h3>{q.question}</h3>
              <RichText text={q.answer} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
