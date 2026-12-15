import { useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { usePageTitle } from '../hooks/usePageTitle';
import { initMapsScene } from '../scripts/mapsScene';
import '../styles/maps.css';

export default function MapsPage() {
  usePageTitle('Global Command | Cinematic Theater');
  const rootRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!rootRef.current) return undefined;
    return initMapsScene(rootRef.current, navigate);
  }, [navigate]);

  return (
    <div ref={rootRef} className="page-maps">
      {/* Cinematic Overlays */}
      <div className="cinematic-bar-top"></div>
      <div className="cinematic-bar-bottom"></div>
      <div className="scanlines"></div>
      <div className="cinema-vignette"></div>
      <div id="warning-overlay"></div>
      <div id="paths-flash"></div>
      <div id="paths-anamorphic"></div>
      <div id="warp-flash"></div>

      <div id="shard-flash">
        <div className="cracks"></div>
        <img id="shard-image" src="" alt="Memory Fragment" />
      </div>

      {/* Neural Broadcast Subtitles */}
      <div id="broadcast-text" className="ui-layer"></div>

      {/* Hollywood Split-Theater Paths Anime Feed */}
      <div id="rumbling-theater" className="ui-layer">
        <div className="theater-chrome">
          <div className="theater-header interactive">
            <span className="theater-live-dot"></span>
            <span className="theater-title">PATHS FEED // COORDINATE</span>
            <button id="btn-cam-mode" type="button" className="theater-mini-btn">
              AUTO CAM
            </button>
            <button id="btn-theater-size" type="button" className="theater-mini-btn">
              EXPAND
            </button>
            <span id="theater-timer" className="theater-clock">00:00 / 01:18</span>
          </div>
          <div className="theater-viewport">
            <video id="rumbling-video" src="/video/eren-rumbling.mp4" playsInline preload="auto" />
            <div className="theater-vignette"></div>
            <div className="theater-reticle tl"></div>
            <div className="theater-reticle tr"></div>
            <div className="theater-reticle bl"></div>
            <div className="theater-reticle br"></div>
          </div>
          <div className="theater-progress-track">
            <div id="theater-progress"></div>
          </div>
          <div id="theater-actions" className="theater-actions interactive">
            <button id="btn-replay" type="button" className="theater-action-btn primary">
              [ REPLAY RUMBLING ]
            </button>
            <button id="btn-reset-orbit" type="button" className="theater-action-btn">
              [ RESET ORBIT ]
            </button>
          </div>
        </div>
      </div>

      <div id="canvas-container"></div>
      <div id="labels-container"></div>

      {/* Top Left: Subtle System Info */}
      <div className="ui-layer absolute top-8 left-8 flex flex-col gap-1">
        <h1 className="oswald-font text-lg tracking-[0.2em] text-white opacity-90 uppercase">Global Intelligence Hub</h1>
        <p className="text-[9px] tracking-[0.3em] text-[var(--hud-cyan)] opacity-70">ORBITAL 3D PROJECTION // SECTOR ALPHA</p>
        <p className="text-[9px] tracking-[0.3em] text-gray-500 mt-2">&gt; DRAG TO ROTATE | SCROLL TO ZOOM</p>
      </div>

      {/* Top Right: Navigation & Toggles */}
      <div className="ui-layer absolute top-8 right-8 flex flex-col items-end gap-3 interactive">
        <Link to="/" className="btn-minimal">
          <span>RETURN TO ARCHIVES</span>
          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3"></path>
          </svg>
        </Link>
        <div className="flex items-center gap-4 mt-1">
          <Link to="/paradis-map" className="btn-minimal text-[var(--neon-red)]">
            <span>[ PARADIS RADAR ]</span>
          </Link>
          <Link to="/marley-map" className="btn-minimal text-[var(--hud-cyan)]">
            <span>[ MARLEY RADAR ]</span>
          </Link>
        </div>
        <button id="btn-biometrics" className="btn-minimal text-[var(--holo-yellow)] mt-1">
          <span>[ TOGGLE BIOMETRICS ]</span>
        </button>
      </div>

      {/* Bottom Left: Status + Regional Fall Alert */}
      <div className="ui-layer absolute bottom-8 left-8 flex flex-col gap-2">
        <div id="region-alert-toast" className="region-alert-toast">
          <span className="alert-tag">SIGNAL LOST</span>
          <span id="region-alert-name" className="alert-name">---</span>
        </div>
        <div className="flex items-center gap-3">
          <div className="w-1.5 h-1.5 bg-[var(--hud-cyan)] rounded-full animate-pulse shadow-[0_0_5px_var(--hud-cyan)]" id="status-dot"></div>
          <span className="text-[10px] tracking-widest text-gray-400">EVENT STATUS</span>
          <span id="event-status" className="text-xs font-bold text-white tracking-widest uppercase">
            Monitoring
          </span>
        </div>
        <div className="flex items-center gap-3">
          <div className="w-1.5 h-1.5 bg-gray-600 rounded-full" id="landmass-dot"></div>
          <span className="text-[10px] tracking-widest text-gray-400">LANDMASS COMPROMISED</span>
          <span id="landmass-counter" className="text-xs font-bold text-white tracking-widest font-mono">
            0.00%
          </span>
        </div>
      </div>

      {/* Bottom Right: Population */}
      <div className="ui-layer absolute bottom-8 right-8 pop-container">
        <p className="text-[9px] tracking-[0.4em] text-gray-400 mb-1">ESTIMATED GLOBAL POPULATION</p>
        <div id="population-counter">1,854,920,314</div>
      </div>

      {/* Center Bottom: The Rumbling Trigger */}
      <div className="ui-layer absolute bottom-10 left-1/2 transform -translate-x-1/2 interactive">
        <button id="btn-trigger" className="btn-restricted">
          <span className="mr-2 opacity-70">⚠</span> INITIATE RUMBLING
        </button>
      </div>

      {/* Slide-in Tactical Dossier */}
      <div id="data-panel" className="ui-layer">
        <button id="close-panel" className="absolute top-4 right-6 text-xl text-gray-500 hover:text-white transition cursor-pointer font-bold">
          ✕
        </button>
        <p className="text-[9px] text-[var(--hud-cyan)] tracking-[0.3em] mb-2 font-bold opacity-70">UPLINK ESTABLISHED</p>
        <h2 id="hud-title" className="text-3xl text-white oswald-font font-light tracking-wide mb-6 uppercase">
          ---
        </h2>

        <div className="space-y-4 mb-8">
          <div className="flex justify-between items-end border-b border-gray-700 pb-1">
            <span className="text-[10px] text-gray-400 tracking-widest">THREAT CLASSIFICATION</span>
            <span id="hud-status" className="text-xs font-bold tracking-widest uppercase text-white">
              ---
            </span>
          </div>

          <div className="pt-2">
            <span className="text-[10px] text-[var(--hud-cyan)] tracking-widest block mb-2">&gt; INTEL DECRYPTION</span>
            <p id="hud-desc" className="text-xs leading-relaxed text-gray-300 font-sans opacity-90"></p>
          </div>
        </div>

        <a href="#" id="btn-satellite" className="btn-minimal mt-4 w-full justify-between border-b border-gray-600 pb-2">
          <span id="btn-sat-text">ENTER TACTICAL MAP</span>
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M13 10V3L4 14h7v7l9-11h-7z"></path>
          </svg>
        </a>
      </div>
    </div>
  );
}
