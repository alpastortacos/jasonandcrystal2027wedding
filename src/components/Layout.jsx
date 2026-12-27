import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useContent } from '../ContentContext.jsx';
import { asset } from '../api.js';
import CoupleMessage from './CoupleMessage.jsx';
import useScrollReveal from './useScrollReveal.js';

// Text that fades in the first time it scrolls into view, on every page.
// Photos (banner, carousel, gallery) are left out. See useScrollReveal.js.
const REVEAL = [
  '.page-title', '.section-title', '.event-date', '.rich > *', '.center > p', '.center > .btn',
  '.welcome > :not(.rich)', '.story-block > :not(.rich)', '.travel-block > :not(.rich)',
  '.kicker', '.neighborhoods-intro', '.qa', '.card', '.event', '.person', '.rsvp-form',
].join(', ');

// Nav items in Joy's order. `has` hides an item when its Sheet tab is empty.
const NAV = [
  { to: '/', page: 'welcome', label: 'Welcome', has: () => true },
  { to: '/story', page: 'story', label: 'Our Story', has: (c) => c.story.length || c.storyQA.length },
  { to: '/schedule', page: 'schedule', label: 'Schedule', has: (c) => c.schedule.length },
  { to: '/wedding-party', page: 'wedding-party', label: 'Wedding Party', has: (c) => c.weddingParty.length },
  { to: '/where-to-stay', page: 'where-to-stay', label: 'Where to Stay', has: (c) => c.accommodations.length || c.neighborhoods.length },
  { to: '/faq', page: 'faq', label: 'Q&A', has: (c) => c.faq.length },
  { to: '/registry', page: 'registry', label: 'Registry', has: (c) => c.registry.length },
  { to: '/travel', page: 'travel', label: 'Travel', has: (c) => c.travel.length },
  { to: '/moments', page: 'moments', label: 'Moments', has: (c) => c.moments.length || c.settings.moments_upload_url },
  { to: '/rsvp', page: 'rsvp', label: 'RSVP', has: () => true, cta: true },
];

export default function Layout() {
  const content = useContent();
  const { settings, pages } = content;
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();
  const pageRef = useRef(null);
  useScrollReveal(pageRef, REVEAL, [pathname, content]);

  useEffect(() => {
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);

  const names = settings.couple_names || 'Crystal & Jason';
  const items = content.ready ? NAV.filter((n) => n.has(content)) : NAV;
  const label = (n) => pages.find((p) => p.page === n.page)?.title || n.label;
  const pattern = settings.pattern_url ? { backgroundImage: `url("${asset(settings.pattern_url)}")` } : undefined;

  return (
    <div className="page-bg" style={pattern}>
      <header className="site-header">
        <button className="menu-btn" aria-label="Open menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)}>
          <span /><span /><span />
        </button>
        {settings.date_display && (
          <p className="masthead-meta">
            {settings.date_display}{settings.location_display && <><span className="dot" aria-hidden="true">·</span>{settings.location_display}</>}
          </p>
        )}
        <NavLink to="/" className="names">{names}</NavLink>
        <nav className="nav-desktop" aria-label="Main">
          {items.map((n) => (
            <NavLink key={n.to} to={n.to} end className={n.cta ? 'nav-cta' : undefined}>{label(n)}</NavLink>
          ))}
        </nav>
      </header>

      <div className={`drawer ${menuOpen ? 'open' : ''}`} aria-hidden={!menuOpen}>
        <button className="drawer-close" aria-label="Close menu" onClick={() => setMenuOpen(false)}>×</button>
        <div className="drawer-names">{names}</div>
        <nav aria-label="Mobile">
          {items.map((n) => (
            <NavLink key={n.to} to={n.to} end tabIndex={menuOpen ? 0 : -1}>{label(n)}</NavLink>
          ))}
        </nav>
      </div>

      <main className="site-main">
        {content.ready ? (
          <div className="fade-in" key={pathname} ref={pageRef}><Outlet /></div>
        ) : content.error ? (
          <p className="center muted pad">Sorry, the site couldn't load. Please refresh the page.</p>
        ) : (
          <div className="loader" aria-label="Loading" />
        )}
      </main>

      <footer className="site-footer">
        <div className="footer-names">{names}</div>
        {settings.date_display && <div>{settings.date_display}{settings.location_display ? ` · ${settings.location_display}` : ''}</div>}
      </footer>

      {content.ready && <CoupleMessage />}
    </div>
  );
}
