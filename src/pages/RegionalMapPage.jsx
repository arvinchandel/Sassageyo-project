import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import MapSwitcherBar from '../components/MapSwitcherBar';
import { usePageTitle } from '../hooks/usePageTitle';
import { initRegionalMapScene, SECTOR_CONFIGS } from '../scripts/regionalMapScene';
import '../styles/map-switcher.css';
import '../styles/regional-map.css';

export default function RegionalMapPage({ sector }) {
  const cfg = SECTOR_CONFIGS[sector] || SECTOR_CONFIGS.mideast;
  usePageTitle(cfg.pageTitle);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!rootRef.current) return undefined;
    return initRegionalMapScene(rootRef.current, sector);
  }, [sector]);

  return (
    <div ref={rootRef} className="page-regional-map" style={{ '--sector-accent': cfg.accentCss }}>
      <div id="map-container"></div>
      <div id="labels-container"></div>
      <div className="crt-overlay"></div>
      <div id="target-reticle"></div>

      <div className="ui-layer top-bar">
        <div>
          <h1
            className="text-3xl font-bold tracking-[0.2em]"
            style={{ fontFamily: "'Oswald', sans-serif", color: cfg.accentCss, textShadow: `0 0 12px ${cfg.accentCss}55` }}
          >
            {cfg.heading}
          </h1>
          <p className="text-xs tracking-[0.28em] text-white opacity-65 mt-1">{cfg.subtitle}</p>
        </div>

        <div className="flex flex-col items-end gap-2 interactive">
          <div className="flex items-center gap-3">
            <button id="sector-alert-btn" type="button" className="btn-sector">
              {cfg.alertNormal}
            </button>
            <Link to="/" className="btn-sector">
              ← ARCHIVES
            </Link>
          </div>
          <MapSwitcherBar />
        </div>
      </div>

      {/* Tactical Layer Toggles */}
      <div className="ui-layer bottom-28 left-8 bg-black bg-opacity-80 p-4 border border-white/15 interactive text-xs tracking-widest space-y-2 shadow-2xl">
        <p className="font-bold border-b border-white/20 pb-2 mb-2" style={{ color: cfg.accentCss }}>
          &gt; SECTOR RADAR LAYERS
        </p>
        <label className="flex items-center gap-2 cursor-pointer text-gray-300 hover:text-white transition">
          <input type="checkbox" id="toggle-radar" defaultChecked /> RADAR SWEEP
        </label>
        <label className="flex items-center gap-2 cursor-pointer text-gray-300 hover:text-white transition">
          <input type="checkbox" id="toggle-patrols" defaultChecked /> PATROL CORRIDORS
        </label>
        <label className="flex items-center gap-2 cursor-pointer text-gray-300 hover:text-white transition">
          <input type="checkbox" id="toggle-relief" defaultChecked /> TOPOGRAPHIC RELIEF
        </label>
      </div>

      {/* Instructions */}
      <div className="ui-layer bottom-8 left-8 text-xs tracking-widest opacity-65 bg-black bg-opacity-75 p-3 border border-gray-800">
        <p className="mb-1 font-bold" style={{ color: cfg.accentCss }}>
          &gt; {cfg.sectorLabel}
        </p>
        <p className="text-gray-300">&gt; DRAG TO ORBIT | SCROLL TO ZOOM | CLICK NODES FOR INTEL</p>
      </div>

      {/* Slide-in Sector Dossier */}
      <div id="data-panel" className="ui-layer interactive">
        <button id="close-panel" className="absolute top-3 right-4 text-2xl text-gray-400 hover:text-white transition cursor-pointer">
          ×
        </button>
        <p className="text-[10px] text-gray-400 tracking-[0.35em] border-b border-gray-800 pb-2 mb-4">SECTOR NODE ACQUIRED</p>
        <h2 id="hud-title" className="text-3xl text-white font-bold tracking-wider mb-3 uppercase" style={{ fontFamily: "'Oswald', sans-serif" }}>
          ---
        </h2>
        <div className="flex gap-3 mb-5">
          <span id="hud-status" className="px-2 py-1 text-xs font-bold tracking-widest uppercase text-black" style={{ background: cfg.accentCss }}>
            ---
          </span>
          <span id="hud-sector" className="border border-white/30 text-white px-2 py-1 text-xs font-bold tracking-widest uppercase">
            ---
          </span>
        </div>
        <div className="bg-black bg-opacity-60 border border-gray-800 p-4 mb-5 min-h-[160px]">
          <p className="text-xs font-bold tracking-widest mb-2" style={{ color: cfg.accentCss }}>
            &gt;&gt; INTELLIGENCE BRIEFING
          </p>
          <p id="hud-desc" className="text-sm leading-relaxed text-gray-200 font-sans"></p>
        </div>
        <div className="flex justify-between items-center border-t border-gray-800 pt-4">
          <div>
            <p className="text-[10px] text-gray-500 tracking-widest">ASSET POSTURE</p>
            <p id="hud-readiness" className="text-sm text-white font-bold tracking-wider">
              ---
            </p>
          </div>
          <button id="focus-btn" type="button" className="btn-sector">
            [ CENTER CAMERA ]
          </button>
        </div>
      </div>
    </div>
  );
}
