import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import BasementPage from './pages/BasementPage';
import ErenPage from './pages/ErenPage';
import GalleryPage from './pages/GalleryPage';
import GenesisPage from './pages/GenesisPage';
import HomePage from './pages/HomePage';
import LeviPage from './pages/LeviPage';
import LorePage from './pages/LorePage';
import MapsPage from './pages/MapsPage';
import MarleyMapPage from './pages/MarleyMapPage';
import MikasaPage from './pages/MikasaPage';
import OdmTrainingPage from './pages/OdmTrainingPage';
import ParadisMapPage from './pages/ParadisMapPage';
import TitansPage from './pages/TitansPage';
import ZekePage from './pages/ZekePage';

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

        <Route path="/odm-training" element={<OdmTrainingPage />} />
        <Route path="/odm-training.html" element={<Navigate to="/odm-training" replace />} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
