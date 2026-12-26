import { createContext, useContext, useEffect, useState } from 'react';
import { cachedContent, getContent } from './api.js';

const ContentContext = createContext(null);

const EMPTY = {
  settings: {}, pages: [], story: [], storyQA: [], schedule: [], weddingParty: [],
  accommodations: [], neighborhoods: [], travel: [], faq: [], registry: [], moments: [],
  rsvpEnabled: false,
};

export function ContentProvider({ children }) {
  // Stale-while-revalidate: paint the last-seen content at once, then refresh from the Sheet.
  const [content, setContent] = useState(() => cachedContent());
  const [error, setError] = useState(null);

  useEffect(() => {
    getContent()
      .then(setContent)
      .catch((err) => setError(err));
  }, []);

  const value = content ? { ...EMPTY, ...content, ready: true } : { ...EMPTY, ready: false, error };
  return <ContentContext.Provider value={value}>{children}</ContentContext.Provider>;
}

export function useContent() {
  return useContext(ContentContext);
}

/** The Pages row for a page id: {title, intro, banner}. */
export function usePage(id) {
  const { pages } = useContent();
  return pages.find((p) => p.page === id) || {};
}
