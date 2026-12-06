import { usePage } from '../ContentContext.jsx';
import { asset } from '../api.js';
import RichText from './RichText.jsx';

/** A page's banner photo, title, and intro text, all from that page's row in the Pages tab. */
export default function PageHeader({ id, fallbackTitle, showIntro = true }) {
  const page = usePage(id);
  return (
    <>
      {page.banner && (
        <div className="banner">
          <img src={asset(page.banner)} alt="" />
        </div>
      )}
      <h1 className="page-title">{page.title || fallbackTitle}</h1>
      {showIntro && page.intro && <RichText text={page.intro} className="rich intro" />}
    </>
  );
}
