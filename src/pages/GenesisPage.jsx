import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePageTitle } from '../hooks/usePageTitle';
import { initGenesisScene } from '../scripts/genesisScene';
import '../styles/genesis.css';

export default function GenesisPage() {
  usePageTitle('The Paths | The Coordinate');
  const rootRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!rootRef.current) return undefined;
    return initGenesisScene(rootRef.current, navigate);
  }, [navigate]);

  return (
    <div ref={rootRef} className="page-genesis">
      <div id="vignette"></div>
      <div id="bar-top" className="cinematic-bar"></div>
      <div id="bar-bottom" className="cinematic-bar"></div>
      <div id="flash-overlay"></div>

      <div id="intro-screen">
        <p className="intro-text" id="intro-p1">
          &quot;For two eons, she has wandered the wastes.&quot;
        </p>
        <p className="intro-text" id="intro-p2" style={{ display: 'none', marginTop: '10px' }}>
          &quot;A slave to the bloodline, sculpting titans from the sands of time.&quot;
        </p>
        <button id="btn-begin" className="btn-enter">
          ENTER THE PATHS
        </button>
      </div>

      <div id="canvas-container"></div>
      <div id="reticle"></div>
      <div id="labels-container"></div>

      <button id="btn-home">[ SEVER CONNECTION ]</button>

      <div id="nav-panel">
        <strong style={{ color: 'white', fontSize: '0.85rem', textShadow: '0 0 5px rgba(255,255,255,0.5)' }}>THE COORDINATE</strong>
        <br />
        <br />
        [ LEFT-CLICK + DRAG ] TO PAN VISION
        <br />
        <br />
        [ CLICK SPHERES ] TO ACCESS MEMORIES
        <br />
        <br />
        [ SCROLL ] TO ZOOM
      </div>

      <div id="memory-ui">
        <div className="memory-card" id="memory-card">
          <h2 id="card-title" className="orb-title">
            ---
          </h2>
          <div id="card-subtitle" className="orb-subtitle">
            ---
          </div>
          <p id="card-desc" className="orb-desc">
            ---
          </p>
          <button
            id="close-memory"
            className="bg-transparent border border-white text-white px-8 py-3 font-serif tracking-widest hover:bg-white hover:text-black transition duration-500 cursor-pointer"
          >
            RETURN TO THE SANDS
          </button>
        </div>
      </div>

      <div id="ymir-tooltip">
        <strong style={{ color: 'white', fontSize: '1.1rem', letterSpacing: '1px' }}>FOUNDER YMIR</strong>
        <br />
        <span style={{ fontFamily: "'Inter', sans-serif", fontSize: '0.75rem', opacity: 0.8 }}>Molding the sands of time.</span>
      </div>
    </div>
  );
}
