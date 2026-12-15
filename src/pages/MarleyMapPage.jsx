import { useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import MapSwitcherBar from '../components/MapSwitcherBar';
import { usePageTitle } from '../hooks/usePageTitle';
import { initMarleyMapScene } from '../scripts/marleyMapScene';
import '../styles/map-switcher.css';
import '../styles/marley-map.css';

export default function MarleyMapPage() {
  usePageTitle('Marley Continental Command | Tactical Map');
  const rootRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!rootRef.current) return undefined;
    return initMarleyMapScene(rootRef.current, navigate);
  }, [navigate]);

  return (
    <div ref={rootRef} className="page-marley-map">
      <div id="binocular-overlay"></div>
      <div id="sector-grid"></div>

      <div id="map-container"></div>
      <div id="labels-container"></div>
      <div className="crt-overlay"></div>
      <div id="target-reticle"></div>
      <div id="asset-tooltip"></div>

      <div id="defcon-badge" className="dynamic-border dynamic-text">
        DEFCON 4: SECURE
      </div>

      <div className="ui-layer top-bar w-full dynamic-border">
        <div>
          <h1 className="text-3xl font-bold tracking-[0.2em] dynamic-title" style={{ fontFamily: "'Oswald', sans-serif" }}>
            MARLEY CONTINENTAL COMMAND
          </h1>
          <p className="text-xs tracking-[0.3em] text-[#ffffff] opacity-70 mt-1">GLOBAL MILITARY RADAR // MAINLAND SECURE</p>
        </div>
        <div className="flex flex-col items-end gap-2 interactive">
          <Link to="/" className="btn-return dynamic-border dynamic-text">
            ← ARCHIVES
          </Link>
          <MapSwitcherBar />
        </div>
      </div>

      <div id="warrior-roster" className="ui-layer absolute top-32 left-8 w-64 bg-[#010408] bg-opacity-90 border dynamic-border p-4 shadow-lg">
        <h3 className="dynamic-text font-bold tracking-widest border-b dynamic-border pb-2 mb-3 text-xs uppercase">&gt; WARRIOR UNIT STATUS</h3>
        <div className="space-y-3 font-mono text-[10px] tracking-wider">
          <div className="flex justify-between items-center">
            <span className="text-white">ARMORED (BRAUN)</span> <span className="text-[var(--radar-primary)]">ON STANDBY</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-white">BEAST (YEAGER)</span> <span className="text-[#ffaa00]">DEPLOYED</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-white">JAW (GALLIARD)</span> <span className="text-[var(--radar-primary)]">ON STANDBY</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-white">CART (FINGER)</span> <span className="text-[#ffaa00]">DEPLOYED</span>
          </div>
        </div>
      </div>

      <div className="ui-layer absolute bottom-12 left-8 flex flex-col gap-3">
        <button
          id="titan-rain-btn"
          className="interactive btn-action px-4 py-2 text-xs font-bold tracking-widest uppercase shadow-lg w-fit !text-[#ffaa00] !border-[#ffaa00] hover:!bg-[#ffaa00] hover:!text-black transition"
        >
          [ EXECUTE TITAN RAIN ]
        </button>
        <button id="heatmap-btn" className="interactive btn-action px-4 py-2 text-xs font-bold tracking-widest uppercase shadow-lg w-fit">
          [ TOGGLE ELDIAN HEATMAP ]
        </button>
        <div className="text-xs tracking-widest opacity-90 bg-[#010408] p-4 border dynamic-border shadow-lg mt-2">
          <p className="mb-1 dynamic-text font-bold">&gt; SYSTEM INSTRUCTIONS:</p>
          <p className="text-white">
            &gt; <span className="text-[var(--radar-primary)]">LEFT CLICK + DRAG</span> to Pan Satellite
          </p>
          <p className="text-white">
            &gt; <span className="text-[var(--radar-primary)]">SCROLL UP</span> to engage Binocular Optics
          </p>
          <p className="text-white">
            &gt; <span className="text-[var(--radar-primary)]">DBL-CLICK</span> anywhere to Deploy Artillery
          </p>
        </div>
      </div>

      <div className="ui-layer absolute top-[280px] left-8 w-80 pointer-events-auto">
        <button id="toggle-ai-btn" className="w-full btn-action px-4 py-2 text-xs font-bold tracking-widest uppercase shadow-lg">
          [ INITIALIZE MARLEY A.I. ]
        </button>
        <div
          id="ai-terminal"
          className="hidden mt-2 bg-black bg-opacity-90 border border-[var(--radar-primary)] shadow-[0_0_20px_rgba(0,255,255,0.3)] flex flex-col h-[350px]"
        >
          <div className="bg-[var(--radar-primary)] text-black text-xs font-bold tracking-widest uppercase p-2 border-b border-[var(--radar-primary)] flex justify-between">
            <span>MARLEY.SYS // TACTICAL A.I.</span>
            <button id="close-ai-btn" className="cursor-pointer hover:text-white font-bold">
              X
            </button>
          </div>
          <div
            id="ai-chat-box"
            className="flex-grow p-3 overflow-y-auto text-xs font-sans space-y-3 flex flex-col"
            style={{ scrollbarWidth: 'thin', scrollbarColor: 'var(--radar-primary) transparent' }}
          >
            <div className="text-white">&gt; MARLEY COMMAND A.I. ONLINE. LOCAL MODE ENGAGED. AWAITING INQUIRY.</div>
          </div>
          <div className="p-2 border-t border-[var(--radar-primary)] flex gap-2">
            <input
              type="text"
              id="ai-input"
              className="w-full bg-transparent border border-gray-700 text-white text-xs p-2 outline-none font-mono focus:border-[var(--radar-primary)] transition"
              placeholder="ENTER QUERY..."
            />
            <button
              id="ai-send-btn"
              className="border border-[var(--radar-primary)] text-[var(--radar-primary)] px-3 text-xs font-bold hover:bg-[var(--radar-primary)] hover:text-black transition"
            >
              &gt;
            </button>
          </div>
        </div>
      </div>

      <div id="data-panel" className="ui-layer interactive">
        <button id="close-panel" className="absolute top-2 right-4 text-2xl text-gray-400 hover:text-white transition cursor-pointer">
          ×
        </button>
        <p className="text-[10px] text-gray-300 tracking-[0.4em] border-b border-gray-700 pb-2 mb-4">ASSET ACQUIRED</p>
        <h2 id="hud-title" className="text-4xl text-white font-bold tracking-wider mb-2 uppercase" style={{ fontFamily: "'Oswald', sans-serif" }}>
          ---
        </h2>

        <div className="flex gap-4 mb-6">
          <span
            id="hud-status"
            className="bg-[var(--radar-primary)] text-black px-2 py-1 text-xs font-bold tracking-widest uppercase transition-colors duration-1000"
          >
            CLASSIFICATION: ---
          </span>
          <span id="hud-def" className="border border-white text-white px-2 py-1 text-xs font-bold tracking-widest uppercase">
            DEFENSE LEVEL: ---
          </span>
        </div>

        <div className="bg-black bg-opacity-80 border border-gray-800 p-4 mb-4 h-[260px] overflow-y-auto relative">
          <div className="absolute top-0 left-0 w-3 h-3 border-l-2 border-t-2 dynamic-border"></div>
          <div className="absolute bottom-0 right-0 w-3 h-3 border-r-2 border-b-2 dynamic-border"></div>
          <p className="text-xs dynamic-text mb-3 font-bold tracking-widest uppercase">&gt; ACCESSING MILITARY ARCHIVE...</p>
          <p id="hud-desc" className="text-sm leading-relaxed text-gray-200 font-sans"></p>
          <span id="hud-cursor" className="cursor"></span>
        </div>

        <button
          id="focus-btn"
          className="w-full border-2 dynamic-border text-white px-4 py-3 text-sm tracking-widest font-bold hover:bg-white hover:text-black transition uppercase"
        >
          [ INITIATE TARGET LOCK ]
        </button>
      </div>

      <div className="ticker-wrap">
        <div className="ticker-text">
          &gt;&gt; MID-EAST ALLIANCE FLEET SPOTTED IN SECTOR H4... &gt;&gt; TYBUR FAMILY DEPARTS FOR LIBERIO FESTIVAL... &gt;&gt; WARRIOR CANDIDATE EVALUATIONS COMPLETE... &gt;&gt; ABNORMAL TITAN ACTIVITY DETECTED NEAR PARADIS SHORES... &gt;&gt; LOGISTICS TRAIN DELAYED AT ODIHA... &gt;&gt;
        </div>
      </div>
    </div>
  );
}
