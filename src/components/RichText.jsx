import { Fragment } from 'react';

/**
 * Renders the light formatting allowed in Sheet cells:
 *   blank line   → new paragraph
 *   line break   → <br>
 *   ---          → divider
 *   **bold**     → bold text
 *   [text](url)  → link
 */
export default function RichText({ text, className = 'rich' }) {
  if (!text) return null;
  const blocks = String(text).replace(/\r/g, '').split(/\n\s*\n/);
  return (
    <div className={className}>
      {blocks.map((block, i) =>
        /^\s*-{3,}\s*$/.test(block) ? (
          <hr key={i} className="divider" />
        ) : (
          <p key={i}>
            {block.split('\n').map((line, j) => (
              <Fragment key={j}>
                {j > 0 && <br />}
                {inline(line)}
              </Fragment>
            ))}
          </p>
        ),
      )}
    </div>
  );
}

function inline(line) {
  const parts = [];
  const re = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  let m;
  while ((m = re.exec(line))) {
    if (m.index > last) parts.push(line.slice(last, m.index));
    if (m[1]) parts.push(<strong key={m.index}>{m[1]}</strong>);
    else {
      const external = /^https?:/.test(m[3]);
      parts.push(
        <a key={m.index} href={m[3]} {...(external ? { target: '_blank', rel: 'noreferrer' } : {})}>
          {m[2]}
        </a>,
      );
    }
    last = re.lastIndex;
  }
  if (last < line.length) parts.push(line.slice(last));
  return parts;
}
