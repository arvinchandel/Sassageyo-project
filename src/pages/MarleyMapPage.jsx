// Unified Marley Continental Command Page (Step 1: Marley Mainland War Table +
// Drill-down Portal Routing to Liberio Coastal City, Fort Slava & Paradis Island).

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import MapSwitcherBar from '../components/MapSwitcherBar';
import MapErrorBoundary from '../components/paradis/MapErrorBoundary';
import QualityController from '../components/paradis/QualityController';
import IntelDossier from '../components/marley/IntelDossier';
import MarleyMainlandScene from '../components/marley/MarleyMainlandScene';
import LiberioDioramaScene from '../components/marley/LiberioDioramaScene';
import { LIBERIO_LAYER_FILTERS } from '../scripts/marley/marleyLoreData.js';
import { usePageTitle } from '../hooks/usePageTitle';
import '../styles/map-switcher.css';
import '../styles/marley-map.css';

const SECTOR_META = {
  mainland: {
    heading: 'MARLEY MAINLAND // COMMAND',
    sectorLabel: 'SECTOR: MARLEY-01 // WAR TABLE',
    accent: '#00ffff',
  },
  liberio: {
    heading: 'LIBERIO COASTAL CITY // COMMAND',
    sectorLabel: 'SECTOR: MARLEY-02 // LIBERIO ACTIVE',
    accent: '#00ffff',
  },
  slava: {
    heading: 'FORT SLAVA // COMMAND',
    sectorLabel: 'SECTOR: MID-EAST-01 // SLAVA ACTIVE',
    accent: '#ffaa00',
  },
};

export default function MarleyMapPage() {
  usePageTitle('Marley Mainland Command | Tactical Map');
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const fpsRef = useRef(null);

  const initialSector = searchParams.get('sector');
  const [activeSector, setActiveSector] = useState(
    initialSector === 'liberio' || initialSector === 'slava' ? initialSector : 'mainland'
  );
  const [wiping, setWiping] = useState(false);

  const [qualityTier, setQualityTier] = useState(() => {
    const q = searchParams.get('quality');
    return q === 'ULTRA' || q === 'BALANCED' || q === 'LITE' ? q : 'BALANCED';
  });
  const [autoDowngraded, setAutoDowngraded] = useState(false);
  const [workerReady, setWorkerReady] = useState(false);
  const [resetKey, setResetKey] = useState(0);
  const [defconActive, setDefconActive] = useState(false);

  const [activeAsset, setActiveAsset] = useState(null);
  const [focusTrigger, setFocusTrigger] = useState(null);

  const [filters, setFilters] = useState({
    radar: true,
    airdrop: true,
    fleets: true,
    rails: true,
    cities: true,
    relief: true,
    airships: true,
  });

  const [liberioFilters, setLiberioFilters] = useState({
    radar: true,
    perimeter: true,
    civilian: true,
    military: true,
    naval: true,
    rails: true,
    pins: true,
  });

  const handleSwitchTier = useCallback((nextTier, isAuto = false, forceReset = false) => {
    setQualityTier(nextTier);
    setAutoDowngraded(Boolean(isAuto));
    if (forceReset) setResetKey((k) => k + 1);
  }, []);

  // Seamless ~250ms tactical reticle wipe when drilling into sub-sectors
  const transitionToSector = useCallback(
    (nextSector) => {
      if (nextSector === activeSector) return;
      setActiveAsset(null);
      setWiping(true);
      window.setTimeout(() => {
        setActiveSector(nextSector);
        if (nextSector === 'mainland') {
          searchParams.delete('sector');
        } else {
          searchParams.set('sector', nextSector);
        }
        setSearchParams(searchParams, { replace: true });
        window.setTimeout(() => setWiping(false), 120);
      }, 150);
    },
    [activeSector, searchParams, setSearchParams]
  );

  // Escape key drills back out to Marley Mainland from Liberio / Fort Slava
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (activeAsset) setActiveAsset(null);
        else if (activeSector !== 'mainland') transitionToSector('mainland');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeAsset, activeSector, transitionToSector]);

  // Portal vs Intel Dossier selection on War Table landmarks
  const handleSelectLandmark = useCallback(
    (landmark) => {
      if (landmark.portalTarget === '/paradis-map') {
        navigate('/paradis-map');
        return;
      }
      if (landmark.portalType === 'sector') {
        transitionToSector(landmark.portalTarget);
        return;
      }
      setActiveAsset(landmark);
      setFocusTrigger({ x: landmark.x, z: landmark.z, ts: Date.now() });
    },
    [navigate, transitionToSector]
  );

  const handleEnterPortalFromDossier = useCallback(
    (asset) => {
      if (!asset?.portalTarget) return;
      if (asset.portalType === 'route') navigate(asset.portalTarget);
      else transitionToSector(asset.portalTarget);
    },
    [navigate, transitionToSector]
  );

  const handleAbort = () => {
    if (activeSector !== 'mainland') {
      transitionToSector('mainland');
    } else {
      navigate('/');
    }
  };

  const handleSwitcherNavigate = (path) => {
    if (path === '/marley-map') {
      transitionToSector('mainland');
      return;
    }
    if (path === '/mideast-map') {
      transitionToSector('slava');
      return;
    }
    navigate(path);
  };

  const toggleFilter = (key) => {
    setFilters((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleLiberioFilter = (key) => {
    setLiberioFilters((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const meta = SECTOR_META[activeSector] || SECTOR_META.mainland;

  return (
    <div className="page-marley-map war-table-theme">
      <MapErrorBoundary
        onSwitchLite={() => handleSwitchTier('LITE', false, true)}
        onRetry={() => handleSwitchTier(qualityTier, false, true)}
      >
        <Suspense
          fallback={
            <div className="paradis-boot-banner">
              <span className="paradis-boot-dot" />
              <span>INITIALIZING WAR TABLE // LOADING SECTOR...</span>
            </div>
          }
        >
          {activeSector === 'mainland' ? (
            <MarleyMainlandScene
              qualityTier={qualityTier}
              defconActive={defconActive}
              layerFilters={filters}
              onSelectLandmark={handleSelectLandmark}
              selectedLandmark={activeAsset}
              focusTrigger={focusTrigger}
              fpsRef={fpsRef}
              onWorkerReady={setWorkerReady}
              onSwitchTier={handleSwitchTier}
              resetKey={resetKey}
            />
          ) : activeSector === 'liberio' ? (
            <LiberioDioramaScene
              qualityTier={qualityTier}
              defconActive={defconActive}
              layerFilters={liberioFilters}
              onSelectLandmark={handleSelectLandmark}
              selectedLandmark={activeAsset}
              focusTrigger={focusTrigger}
              fpsRef={fpsRef}
              onWorkerReady={setWorkerReady}
              onSwitchTier={handleSwitchTier}
              resetKey={resetKey}
            />
          ) : (
            <div className="marley-sector-standby">
              <div className="tactical-glass p-8 max-w-lg text-center border border-sky-400/35">
                <p className="text-[11px] tracking-[0.35em] text-amber-300 mb-2">
                  &gt; {meta.sectorLabel}
                </p>
                <h2
                  className="text-3xl font-bold tracking-wider text-white mb-3"
                  style={{ fontFamily: "'Oswald', sans-serif" }}
                >
                  {meta.heading}
                </h2>
                <p className="text-xs text-slate-300 leading-relaxed mb-6">
                  Portal link verified for Fort Slava (Citadel Bastion, Trench Perimeter, Anti-Titan Railgun &amp; Naval Harbor). Ready for Step 3 diorama integration.
                </p>
                <button
                  type="button"
                  onClick={() => transitionToSector('mainland')}
                  className="interactive btn-return"
                >
                  ← RETURN TO MARLEY MAINLAND WAR TABLE
                </button>
              </div>
            </div>
          )}
        </Suspense>
      </MapErrorBoundary>

      <div className={`marley-reticle-wipe${wiping ? ' active' : ''}`} />
      <div className="crt-overlay" />

      {/* Top Recon Header */}
      <div className="ui-layer top-bar w-full">
        <div>
          <h1
            className="text-3xl font-bold tracking-[0.2em] text-slate-100"
            style={{ fontFamily: "'Oswald', sans-serif", textShadow: '0 2px 16px rgba(0,0,0,0.85)' }}
          >
            {meta.heading}
          </h1>
          <p className="text-[11px] tracking-[0.3em] text-sky-300/80 mt-1">
            ORBITAL TOPOGRAPHIC RECONNAISSANCE // 3D RELIEF FEED
          </p>
        </div>

        <div className="flex flex-col items-end gap-2 interactive">
          <div className="flex gap-3 items-center">
            <button
              type="button"
              onClick={() => setDefconActive((v) => !v)}
              className={`btn-defcon${defconActive ? ' active' : ''}`}
            >
              {defconActive ? '[ DEFCON 1 // ACTIVE ]' : '[ DEFCON 1 // NORMAL ]'}
            </button>
            <button type="button" onClick={handleAbort} className="btn-return">
              ← ABORT
            </button>
          </div>
          <MapSwitcherBar
            onNavigate={handleSwitcherNavigate}
            activePathOverride={activeSector === 'slava' ? '/mideast-map' : '/marley-map'}
          />
        </div>
      </div>

      {/* Tactical Layer Filters (Bottom-Left) */}
      {(activeSector === 'mainland' || activeSector === 'liberio') && (
        <div className="ui-layer tactical-glass absolute bottom-44 left-8 p-4 interactive text-xs tracking-widest space-y-2 shadow-2xl">
          <p className="text-sky-300 font-bold border-b border-white/15 pb-2 mb-2">
            &gt; TACTICAL LAYER FILTERS
          </p>
          {(activeSector === 'mainland'
            ? [
                ['radar', 'RADAR SWEEP'],
                ['airdrop', 'TITAN AIRDROP ZONES'],
                ['fleets', 'WARSHIP FLEETS'],
                ['rails', 'BRASS RAIL NETWORK'],
                ['cities', 'URBAN DISTRICTS'],
                ['relief', 'TOPOGRAPHY RELIEF'],
                ['airships', 'AIRSHIP CORRIDORS'],
              ]
            : LIBERIO_LAYER_FILTERS
          ).map(([key, label]) => {
            const activeMap = activeSector === 'mainland' ? filters : liberioFilters;
            const onToggle = activeSector === 'mainland' ? toggleFilter : toggleLiberioFilter;
            return (
              <label key={key} className="flex items-center gap-2 cursor-pointer text-slate-200 hover:text-white transition">
                <input
                  type="checkbox"
                  checked={Boolean(activeMap[key])}
                  onChange={() => onToggle(key)}
                  className="accent-sky-400"
                />
                {label}
              </label>
            );
          })}
        </div>
      )}

      {/* Telemetry & Quality Controller (Bottom-Left Anchor) */}
      <div className="ui-layer tactical-glass absolute bottom-8 left-8 text-[11px] tracking-widest text-slate-300/85 p-3">
        <p className="mb-1 text-amber-300 font-bold">&gt; {meta.sectorLabel}</p>
        <p>&gt; LEFT CLICK • DRAG to Rotate Camera</p>
        <p>&gt; SCROLL WHEEL to Zoom</p>
        <p>&gt; CLICK GLOWING NODES for Tactical Intel / Portals</p>
        <QualityController
          qualityTier={qualityTier}
          onChangeTier={(tier) => handleSwitchTier(tier, false)}
          fpsRef={fpsRef}
          workerReady={workerReady}
          autoDowngraded={autoDowngraded}
        />
      </div>

      {/* Right-Side Slide-In Tactical Intel Dossier */}
      <IntelDossier
        activeAsset={activeAsset}
        onClose={() => setActiveAsset(null)}
        onFocus={() => activeAsset && setFocusTrigger({ x: activeAsset.x, z: activeAsset.z, ts: Date.now() })}
        onEnterPortal={handleEnterPortalFromDossier}
        accentHex={meta.accent}
      />
    </div>
  );
}
