/** A small Montserrat eyebrow above a heading: an optional "01"-style number, then an optional label. */
export default function Kicker({ n, children }) {
  return (
    <p className="kicker">
      {n != null && <span className="kicker-num">{String(n).padStart(2, '0')}</span>}
      {children && <span className="kicker-label">{children}</span>}
    </p>
  );
}
