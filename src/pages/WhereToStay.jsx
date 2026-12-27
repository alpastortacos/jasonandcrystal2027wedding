import { useContent } from '../ContentContext.jsx';
import { asset } from '../api.js';
import PageHeader from '../components/PageHeader.jsx';
import RichText from '../components/RichText.jsx';

export default function WhereToStay() {
  const { accommodations, neighborhoods } = useContent();
  return (
    <section className="center">
      <PageHeader id="where-to-stay" fallbackTitle="Where to Stay" />

      {accommodations.map((h, i) => (
        <div key={i} className="card hotel">
          {h.photo && <img className="card-img" src={asset(h.photo)} alt="" loading="lazy" />}
          {h.label && <div className="eyebrow">{h.label}</div>}
          <h2 className="card-title">{h.name}</h2>
          {h.address && (
            <a className="muted hotel-address" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(h.address)}`} target="_blank" rel="noreferrer">
              {h.address}
            </a>
          )}
          {h.distance && <div className="muted">{h.distance}</div>}
          <RichText text={h.description} />
          <div className="facts">
            {h.check_in && <div><span>Check in</span>{h.check_in}</div>}
            {h.check_out && <div><span>Check out</span>{h.check_out}</div>}
            {h.book_before && <div><span>Book before</span>{h.book_before}</div>}
            {h.rate && <div><span>Group rate</span>{h.rate}</div>}
            {h.code && <div><span>Group code</span>{h.code}</div>}
          </div>
          <div className="btn-row">
            {h.book_url && <a className="btn" href={h.book_url} target="_blank" rel="noreferrer">Book Room Block</a>}
            {h.phone && <a className="btn btn-ghost" href={`tel:${h.phone.replace(/[^\d+,]/g, '')}`}>Call {h.phone}</a>}
          </div>
        </div>
      ))}

      {neighborhoods.length > 0 && (
        <>
          <h2 className="section-title">Recommended Neighborhoods</h2>
          <p className="muted neighborhoods-intro">
            If you'd like to stay together as a group, have a more independent stay, or turn the trip into a longer
            getaway, explore the best neighborhoods near our venue.
          </p>
          <div className="card-grid neighborhoods">
            {neighborhoods.map((n, i) => (
              <div key={i} className="card">
                {n.tag && <div className="eyebrow">{n.tag}</div>}
                <h3 className="card-title">{n.name}</h3>
                {n.distance && <div className="muted">{n.distance}</div>}
                <ul className="bullets">
                  {(n.highlights || '').split('|').filter(Boolean).map((b, j) => <li key={j}>{b.trim()}</li>)}
                </ul>
                {n.url && <a className="link" href={n.url} target="_blank" rel="noreferrer">Search rentals →</a>}
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
