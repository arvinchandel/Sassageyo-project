import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';

const BasementPage = lazy(() => import('./pages/BasementPage'));
const ErenPage = lazy(() => import('./pages/ErenPage'));
const GalleryPage = lazy(() => import('./pages/GalleryPage'));
const GenesisPage = lazy(() => import('./pages/GenesisPage'));
const HomePage = lazy(() => import('./pages/HomePage'));
const LeviPage = lazy(() => import('./pages/LeviPage'));
const LorePage = lazy(() => import('./pages/LorePage'));
const MapsPage = lazy(() => import('./pages/MapsPage'));
const MarleyMapPage = lazy(() => import('./pages/MarleyMapPage'));
const MikasaPage = lazy(() => import('./pages/MikasaPage'));
const OdmTrainingPage = lazy(() => import('./pages/OdmTrainingPage'));
const ParadisMapPage = lazy(() => import('./pages/ParadisMapPage'));
const RegionalMapPage = lazy(() => import('./pages/RegionalMapPage'));
const TitansPage = lazy(() => import('./pages/TitansPage'));
const ZekePage = lazy(() => import('./pages/ZekePage'));

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) {
      window.scrollTo(0, 0);
    }
  }, [pathname, hash]);
  return null;
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Suspense fallback={<div style={{ minHeight: '100vh', background: '#010205' }} />}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/index.html" element={<Navigate to="/" replace />} />

          <Route path="/lore" element={<LorePage />} />
          <Route path="/lore.html" element={<Navigate to="/lore" replace />} />

          <Route path="/gallery" element={<GalleryPage />} />
          <Route path="/gallery.html" element={<Navigate to="/gallery" replace />} />

          <Route path="/genesis" element={<GenesisPage />} />
          <Route path="/genesis.html" element={<Navigate to="/genesis" replace />} />

          <Route path="/titans" element={<TitansPage />} />
          <Route path="/titans.html" element={<Navigate to="/titans" replace />} />

          <Route path="/basement" element={<BasementPage />} />
          <Route path="/basement.html" element={<Navigate to="/basement" replace />} />

          <Route path="/eren" element={<ErenPage />} />
          <Route path="/eren.html" element={<Navigate to="/eren" replace />} />

          <Route path="/mikasa" element={<MikasaPage />} />
          <Route path="/mikasa.html" element={<Navigate to="/mikasa" replace />} />

          <Route path="/levi" element={<LeviPage />} />
          <Route path="/levi.html" element={<Navigate to="/levi" replace />} />

          <Route path="/zeke" element={<ZekePage />} />
          <Route path="/zeke.html" element={<Navigate to="/zeke" replace />} />

          <Route path="/maps" element={<MapsPage />} />
          <Route path="/maps.html" element={<Navigate to="/maps" replace />} />
          <Route path="/map.html" element={<Navigate to="/maps" replace />} />

          <Route path="/paradis-map" element={<ParadisMapPage />} />
          <Route path="/paradis-map.html" element={<Navigate to="/paradis-map" replace />} />

          <Route path="/marley-map" element={<MarleyMapPage />} />
          <Route path="/marley-map.html" element={<Navigate to="/marley-map" replace />} />

          <Route path="/mideast-map" element={<RegionalMapPage key="mideast" sector="mideast" />} />
          <Route path="/mideast-map.html" element={<Navigate to="/mideast-map" replace />} />

          <Route path="/hizuru-map" element={<RegionalMapPage key="hizuru" sector="hizuru" />} />
          <Route path="/hizuru-map.html" element={<Navigate to="/hizuru-map" replace />} />

          <Route path="/odm-training" element={<OdmTrainingPage />} />
          <Route path="/odm-training.html" element={<Navigate to="/odm-training" replace />} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </>
  );
}
