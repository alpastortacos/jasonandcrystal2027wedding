import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter, Route, Routes } from 'react-router-dom';
import { ContentProvider } from './ContentContext.jsx';
import Layout from './components/Layout.jsx';
import Welcome from './pages/Welcome.jsx';
import Story from './pages/Story.jsx';
import Schedule from './pages/Schedule.jsx';
import WeddingParty from './pages/WeddingParty.jsx';
import WhereToStay from './pages/WhereToStay.jsx';
import Faq from './pages/Faq.jsx';
import Registry from './pages/Registry.jsx';
import Travel from './pages/Travel.jsx';
import Moments from './pages/Moments.jsx';
import Rsvp from './pages/Rsvp.jsx';
import './theme.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ContentProvider>
      {/* HashRouter: GitHub Pages has no server-side routing, so deep links use /#/page. */}
      <HashRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Welcome />} />
            <Route path="story" element={<Story />} />
            <Route path="schedule" element={<Schedule />} />
            <Route path="wedding-party" element={<WeddingParty />} />
            <Route path="where-to-stay" element={<WhereToStay />} />
            <Route path="faq" element={<Faq />} />
            <Route path="registry" element={<Registry />} />
            <Route path="travel" element={<Travel />} />
            <Route path="moments" element={<Moments />} />
            <Route path="rsvp" element={<Rsvp />} />
            <Route path="*" element={<Welcome />} />
          </Route>
        </Routes>
      </HashRouter>
    </ContentProvider>
  </StrictMode>,
);
