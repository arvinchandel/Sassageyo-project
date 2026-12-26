import { Suspense, useCallback, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import MapSwitcherBar from '../components/MapSwitcherBar';
import MapErrorBoundary from '../components/paradis/MapErrorBoundary';
import QualityController from '../components/paradis/QualityController';
import ParadisScene from '../components/paradis/ParadisScene';
import { usePageTitle } from '../hooks/usePageTitle';
import '../styles/map-switcher.css';
import '../styles/paradis-map.css';

export default function ParadisMapPage() {
  usePageTitle('Tactical Map | Paradis Island Command');
  const rootRef = useRef(null);
  const fpsRef = useRef(null);
  const navigate = useNavigate();

  const [qualityTier, setQualityTier] = useState(() => {
    const param = new URLSearchParams(window.location.search).get('quality');
    return param === 'ULTRA' || param === 'BALANCED' || param === 'LITE' ? param : 'BALANCED';
  });
  const [autoDowngraded, setAutoDowngraded] = useState(false);
  const [workerReady, setWorkerReady] = useState(false);
  const [resetKey, setResetKey] = useState(0);

  const handleSwitchTier = useCallback((nextTier, isAuto = false, forceReset = false) => {
    setQualityTier(nextTier);
    setAutoDowngraded(Boolean(isAuto));
    if (forceReset) setResetKey((k) => k + 1);
  }, []);

  return (
    <div ref={rootRef} className="page-paradis-map">
      <MapErrorBoundary
        onSwitchLite={() => handleSwitchTier('LITE', false, true)}
        onRetry={() => handleSwitchTier(qualityTier, false, true)}
      >
        <Suspense
          fallback={
            <div className="paradis-boot-banner">
              <span className="paradis-boot-dot" />
              <span>INITIALIZING ORBITAL TELEMETRY // ERODING TOPOGRAPHY...</span>
            </div>
          }
        >
          <ParadisScene
            rootRef={rootRef}
            navigate={navigate}
            qualityTier={qualityTier}
            onSwitchTier={handleSwitchTier}
            fpsRef={fpsRef}
            onWorkerReady={setWorkerReady}
            resetKey={resetKey}
          />
        </Suspense>
      </MapErrorBoundary>

      <div id="labels-container"></div>
      <div id="crt-overlay" className="crt-overlay"></div>
      <div id="target-reticle"></div>

      <div className="ui-layer top-bar w-full">
        <div>
          <h1
            id="main-title"
            className="text-3xl font-bold tracking-[0.2em] text-slate-200 transition-colors duration-500"
            style={{ fontFamily: "'Oswald', sans-serif", textShadow: '0 2px 16px rgba(0, 0, 0, 0.85)' }}
          >
            PARADIS ISLAND // COMMAND
          </h1>
          <p className="text-[11px] tracking-[0.3em] text-sky-300/80 mt-1">ORBITAL TOPOGRAPHIC RECONNAISSANCE // 3D RELIEF FEED</p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <div className="flex gap-4">
            <button id="defcon-btn" className="interactive btn-defcon">
              [ DEFCON 1 // NORMAL ]
            </button>
            <Link to="/" className="interactive btn-return">
              ← ABORT &amp; RETURN
            </Link>
          </div>
          <MapSwitcherBar />
        </div>
      </div>

      {/* Toggle & Threat Filter Controls */}
      <div className="ui-layer tactical-glass absolute bottom-52 left-8 p-4 interactive text-xs tracking-widest space-y-2 shadow-2xl">
        <p className="text-sky-300 font-bold border-b border-white/15 pb-2 mb-2">&gt; TACTICAL LAYER FILTERS</p>
        <label className="flex items-center gap-2 cursor-pointer hover:text-white transition">
          <input type="checkbox" id="toggle-radar" defaultChecked className="accent-[var(--radar-red)]" /> RADAR SWEEP
        </label>
        <label className="flex items-center gap-2 cursor-pointer hover:text-white transition">
          <input type="checkbox" id="toggle-titans" defaultChecked className="accent-[var(--radar-red)]" /> TITAN SWARM DETECTORS
        </label>
        <label className="flex items-center gap-2 cursor-pointer hover:text-white transition">
          <input type="checkbox" id="toggle-weather" defaultChecked className="accent-[var(--radar-red)]" /> ATMOSPHERIC EMBERS
        </label>
        <label className="flex items-center gap-2 cursor-pointer hover:text-white transition">
          <input type="checkbox" id="toggle-artillery" defaultChecked className="accent-[var(--radar-red)]" /> ARTILLERY BATTERIES
        </label>
        <label className="flex items-center gap-2 cursor-pointer hover:text-white transition">
          <input type="checkbox" id="toggle-cities" defaultChecked className="accent-[var(--radar-red)]" /> URBAN DISTRICTS
        </label>
        <label className="flex items-center gap-2 cursor-pointer hover:text-white transition">
          <input type="checkbox" id="toggle-mountains" defaultChecked className="accent-[var(--radar-red)]" /> TOPOGRAPHY RELIEF
        </label>
        <label className="flex items-center gap-2 cursor-pointer hover:text-white transition">
          <input type="checkbox" id="toggle-odm" defaultChecked className="accent-[var(--radar-red)]" /> SCOUT ODM TRAILS
        </label>
      </div>

      {/* Sector Grid Coordinates, Instructions & Quality Controller */}
      <div className="ui-layer tactical-glass absolute bottom-8 left-8 text-[11px] tracking-widest text-slate-300/85 p-3">
        <p className="mb-1 text-amber-300 font-bold">&gt; SECTOR: PARADIS-01 // RELIEF ACTIVE</p>
        <p>&gt; LEFT CLICK + DRAG to Rotate Camera</p>
        <p>&gt; SCROLL WHEEL to Zoom</p>
        <p>&gt; CLICK GLOWING NODES for Tactical Intel</p>
        <QualityController
          qualityTier={qualityTier}
          onChangeTier={(tier) => handleSwitchTier(tier, false)}
          fpsRef={fpsRef}
          workerReady={workerReady}
          autoDowngraded={autoDowngraded}
        />
      </div>

      <div id="data-panel" className="ui-layer interactive tech-border">
        <button id="close-panel" className="absolute top-2 right-4 text-2xl text-gray-500 hover:text-white transition cursor-pointer">
          ×
        </button>
        <p className="text-[10px] text-gray-400 tracking-[0.4em] border-b border-gray-800 pb-2 mb-4">TARGET ACQUIRED</p>
        <h2 id="hud-title" className="text-4xl text-white font-bold tracking-wider mb-2" style={{ fontFamily: "'Oswald', sans-serif" }}>
          ---
        </h2>
        <div className="flex gap-4 mb-6">
          <span id="hud-status" className="bg-[var(--radar-red)] text-black px-2 py-1 text-xs font-bold tracking-widest uppercase">
            STATUS: ---
          </span>
          <span id="hud-wall" className="border border-[var(--hud-cyan)] text-[var(--hud-cyan)] px-2 py-1 text-xs font-bold tracking-widest uppercase">
            LOCATION: ---
          </span>
        </div>
        <div className="bg-black bg-opacity-50 border border-gray-800 p-4 mb-4 h-[250px] overflow-y-auto relative">
          <div className="absolute top-0 right-0 w-2 h-2 border-r border-t border-[var(--radar-red)] m-1"></div>
          <div className="absolute bottom-0 left-0 w-2 h-2 border-l border-b border-[var(--radar-red)] m-1"></div>
          <p className="text-xs text-[var(--radar-red)] mb-2 font-bold tracking-widest">&gt;&gt; HISTORICAL LOG // DECRYPTING...</p>
          <p id="hud-desc" className="text-sm leading-relaxed text-gray-300"></p>
          <span id="hud-cursor" className="cursor"></span>
        </div>
        <div className="flex justify-between items-end border-t border-gray-800 pt-4">
          <div>
            <p className="text-[10px] text-gray-500 tracking-widest">CASUALTY ESTIMATE</p>
            <p id="hud-cas" className="text-xl text-white font-bold tracking-wider">
              ---
            </p>
          </div>
          <button
            id="focus-btn"
            className="border border-[var(--radar-red)] text-[var(--radar-red)] px-4 py-2 text-xs tracking-widest hover:bg-[var(--radar-red)] hover:text-black transition"
          >
            [ CENTER CAMERA ]
          </button>
        </div>
      </div>
    </div>
  );
}
