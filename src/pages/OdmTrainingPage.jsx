import { useEffect, useRef } from 'react';
import { usePageTitle } from '../hooks/usePageTitle';
import { initOdmTrainingScene } from '../scripts/odmTrainingScene';
import '../styles/odm-training.css';

export default function OdmTrainingPage() {
  usePageTitle('3rd-Person ODM Combat Simulation | Hybrid Engine');
  const rootRef = useRef(null);

  useEffect(() => {
    if (!rootRef.current) return undefined;
    return initOdmTrainingScene(rootRef.current);
  }, []);

  return (
    <div ref={rootRef} className="page-odm-training" onContextMenu={(e) => e.preventDefault()}>
      <div id="start-screen">
        <h1 className="text-5xl font-bold text-[#00ffff] mb-2 tracking-widest uppercase" style={{ fontFamily: "'Oswald', sans-serif" }}>
          OPEN WORLD ENGINE
        </h1>
        <p className="text-gray-400 text-lg tracking-[0.5em] mb-4 text-center uppercase border-b border-[#00ffff] border-opacity-30 pb-4">
          VR Combat Simulation
        </p>

        <div id="loading-status" className="text-yellow-500 font-mono text-sm mb-8 animate-pulse">
          Checking for Downloaded 3D Models in /models/ folder...
        </div>

        <button id="btn-start" className="btn-launch hidden">
          [ DEPLOY ]
        </button>
      </div>

      <div id="ui-layer">
        <div id="crosshair"></div>
        <div id="lock-on-cursor"></div>
        <div id="speed-lines"></div>
        <div id="blood-splatter"></div>

        <div className="absolute top-8 left-8 text-white font-bold" style={{ fontFamily: "'Oswald', sans-serif" }}>
          <div className="text-2xl text-red-500 tracking-widest">
            SLAIN:{' '}
            <span id="kills-val" className="text-5xl text-white">
              0
            </span>
          </div>
        </div>

        <div className="hud-panel">
          <div className="mb-4">
            <div className="text-xs tracking-widest text-gray-400 font-bold mb-1">VELOCITY</div>
            <div className="text-2xl font-bold font-sans" id="speed-text">
              0 KPH
            </div>
          </div>
          <div className="mb-4">
            <div className="text-xs tracking-widest text-gray-400 font-bold">GAS PRESSURE</div>
            <div className="gauge-bar">
              <div className="gauge-fill" id="gas-fill" style={{ width: '100%' }}></div>
            </div>
          </div>
          <div>
            <div className="text-xs tracking-widest text-gray-400 font-bold">BLADE INTEGRITY</div>
            <div className="gauge-bar">
              <div className="gauge-fill" id="blade-fill" style={{ width: '100%', background: '#fff' }}></div>
            </div>
          </div>
        </div>

        <div className="absolute top-8 right-8 text-right text-white text-xs opacity-70 tracking-widest space-y-1 bg-black bg-opacity-50 p-4 border border-gray-800">
          <p>
            <span className="font-bold text-[#00ffff]">W A S D</span> Maneuver
          </p>
          <p>
            <span className="font-bold text-[#00ffff]">L/R CLICK</span> Grapple Hooks
          </p>
          <p>
            <span className="font-bold text-[#00ffff]">SHIFT</span> Gas Boost
          </p>
          <p>
            <span className="font-bold text-[#00ffff]">E</span> Lock-on Nape
          </p>
          <p>
            <span className="font-bold text-[#00ffff]">F</span> Execute Slash
          </p>
          <p>
            <span className="font-bold text-[#00ffff]">R</span> Reload Blades
          </p>
        </div>
      </div>

      <div id="death-screen">
        <h1 className="text-[#ff3333] text-8xl mb-4 font-bold tracking-[0.3em]" style={{ fontFamily: "'Oswald', sans-serif" }}>
          M.I.A.
        </h1>
        <p className="text-white tracking-widest mb-10 font-mono">VITAL SIGNS LOST.</p>
        <button id="btn-retry" className="btn-launch" style={{ borderColor: '#ff3333', color: '#ff3333' }}>
          [ RESTART MODULE ]
        </button>
      </div>

      <div id="game-container"></div>
    </div>
  );
}
