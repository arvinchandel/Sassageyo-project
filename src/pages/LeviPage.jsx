import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { usePageTitle } from '../hooks/usePageTitle';
import '../styles/levi.css';

export default function LeviPage() {
  usePageTitle("Levi Ackerman | Humanity's Strongest Soldier");
  const rootRef = useRef(null);
  const canvasRef = useRef(null);
  const audioCtxRef = useRef(null);
  const timeoutsRef = useRef([]);

  const [bladeDone, setBladeDone] = useState(false);
  const [bladeShaking, setBladeShaking] = useState(false);
  const [gasDone, setGasDone] = useState(false);
  const [gasShaking, setGasShaking] = useState(false);

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!root || !canvas) return undefined;

    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const particles = [];
    for (let i = 0; i < 80; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        radius: Math.random() * 2 + 0.5,
        vx: (Math.random() - 0.5) * 0.5,
        vy: Math.random() * -1.5 - 0.5,
        alpha: Math.random() * 0.8 + 0.2,
      });
    }

    let animId = null;
    function animateEmbers() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      particles.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        if (p.y < -10) {
          p.y = canvas.height + 10;
          p.x = Math.random() * canvas.width;
        }
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        const r = 255;
        const g = Math.floor(Math.random() * 80 + 20);
        ctx.fillStyle = `rgba(${r}, ${g}, 0, ${p.alpha})`;
        ctx.fill();
      });
      animId = requestAnimationFrame(animateEmbers);
    }
    animateEmbers();

    const onResize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', onResize);

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible');

            entry.target.querySelectorAll('.stat-fill').forEach((stat) => {
              stat.style.width = stat.getAttribute('data-width');
            });

            entry.target.querySelectorAll('.typing-anim').forEach((textEl) => {
              if (!textEl.hasAttribute('data-typed')) {
                textEl.setAttribute('data-typed', 'true');
                const fullText = textEl.getAttribute('data-text');
                textEl.innerHTML = '';
                let i = 0;
                function type() {
                  if (i < fullText.length) {
                    textEl.innerHTML += fullText.charAt(i);
                    i++;
                    const tid = setTimeout(type, Math.random() * 20 + 10);
                    timeoutsRef.current.push(tid);
                  }
                }
                const startTid = setTimeout(type, 400);
                timeoutsRef.current.push(startTid);
              }
            });

            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1 }
    );

    root.querySelectorAll('.fade-in-up').forEach((el) => observer.observe(el));

    return () => {
      if (animId) cancelAnimationFrame(animId);
      window.removeEventListener('resize', onResize);
      observer.disconnect();
      timeoutsRef.current.forEach((id) => clearTimeout(id));
      timeoutsRef.current = [];
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, []);

  const initAudio = () => {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new (window.AudioContext || window.webkitAudioContext)();
    }
  };

  const playSching = () => {
    const audioCtx = audioCtxRef.current;
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(800, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(2000, audioCtx.currentTime + 0.1);
    gainNode.gain.setValueAtTime(0.5, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
    osc.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.3);
  };

  const playHiss = () => {
    const audioCtx = audioCtxRef.current;
    if (!audioCtx) return;
    const bufferSize = audioCtx.sampleRate * 0.5;
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noise = audioCtx.createBufferSource();
    noise.buffer = buffer;

    const filter = audioCtx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1000;

    const gainNode = audioCtx.createGain();
    gainNode.gain.setValueAtTime(0.5, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.4);

    noise.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    noise.start();
  };

  const handleSharpen = () => {
    initAudio();
    playSching();
    setBladeShaking(true);
    const tid = setTimeout(() => setBladeShaking(false), 400);
    timeoutsRef.current.push(tid);
    setBladeDone(true);
  };

  const handlePressurize = () => {
    initAudio();
    playHiss();
    setGasShaking(true);
    const tid = setTimeout(() => setGasShaking(false), 400);
    timeoutsRef.current.push(tid);
    setGasDone(true);
  };

  return (
    <div ref={rootRef} className="page-levi custom-scrollbar relative">
      <canvas ref={canvasRef} id="bg-canvas"></canvas>

      <nav className="w-full bg-black bg-opacity-95 border-b-2 border-red-900 py-4 sticky top-0 z-50 backdrop-blur-md">
        <div className="max-w-7xl mx-auto flex justify-between items-center px-8">
          <div className="flex items-center gap-4">
            <div className="w-3 h-3 bg-red-700 rounded-full animate-pulse shadow-[0_0_10px_#8B0000]"></div>
            <Link to="/" className="typewriter-text text-sm md:text-base text-gray-400 hover:text-white transition tracking-widest uppercase font-bold">
              [ ← CLOSE DOSSIER ]
            </Link>
          </div>
          <h1 className="text-2xl md:text-3xl gothic-title text-[#d8d0be] drop-shadow-[0_0_8px_rgba(255,255,255,0.2)]">
            SURVEY CORPS // SPECIAL OPS
          </h1>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto py-16 px-4 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
          {/* Biographical Arc */}
          <div className="flex flex-col fade-in-up">
            <p className="typewriter-text text-red-700 font-bold text-sm mb-2 tracking-[0.3em]">DOSSIER: 9948-ACKERMAN-L</p>
            <h1 className="text-7xl md:text-8xl gothic-title text-white mb-2 drop-shadow-lg">Levi Ackerman</h1>
            <div className="w-24 h-1 bg-red-800 mb-8 shadow-[0_0_15px_#8B0000]"></div>

            <p className="text-3xl impact-text text-gray-300 mb-8 uppercase tracking-wider italic">
              &quot;Humanity&apos;s Strongest Soldier.&quot;
            </p>

            <div className="blood-line pl-8 py-4 mb-8 bg-black bg-opacity-60 backdrop-blur-sm">
              <h3 className="typewriter-text text-[#A88B5A] text-lg mb-4 font-bold tracking-widest">&gt; THE UNDERGROUND ORIGIN</h3>
              <p className="leading-relaxed text-gray-400 font-sans text-lg">
                Born in the brutal underground slums of Wall Sina, Levi survived through raw instinct, blinding speed, and lethal precision before being forcibly recruited by Commander Erwin Smith into the Survey Corps.
                <br />
                <br />
                As the captain of the Special Operations Squad, he possesses combat prowess equivalent to an entire brigade. His unique <span className="text-red-500 font-bold">Ackerman awakening</span> grants him superhuman reflexes and combat intuition, allowing him to slice through multiple Abnormal Titans in seconds using his signature high-velocity spinning blade technique.
              </p>
            </div>
          </div>

          {/* Main Portrait Panel */}
          <div className="manga-panel p-4 fade-in-up relative flex flex-col justify-between group">
            <div className="absolute top-0 left-0 w-full h-full border-2 border-transparent group-hover:border-red-800 transition duration-500 pointer-events-none z-20"></div>
            <div className="absolute -top-4 right-4 bg-black text-red-600 border border-red-800 typewriter-text text-xs px-4 py-1 font-bold shadow-[0_0_10px_rgba(139,0,0,0.5)] z-30">
              BLOODLINE: ACKERMAN
            </div>

            <div className="w-full bg-[#050505] border border-gray-800 p-2 relative overflow-hidden h-[500px]">
              <div
                className="absolute inset-0 opacity-20 pointer-events-none z-10"
                style={{ backgroundImage: "url('https://www.transparenttextures.com/patterns/dust.png')", mixBlendMode: 'overlay' }}
              ></div>
              <img
                src="/images/levi 2.jpg"
                alt="Levi Ackerman"
                className="w-full h-full object-cover object-top grayscale-[70%] contrast-125 sepia-[20%] group-hover:grayscale-0 group-hover:sepia-0 group-hover:scale-105 transition duration-700"
              />
            </div>

            <div className="typewriter-text font-bold text-xs text-gray-500 mt-4 flex justify-between px-2">
              <span>STATUS: ACTIVE</span>
              <span className="text-red-600 animate-pulse">AWAITING ORDERS...</span>
            </div>
          </div>
        </div>

        <section className="mt-24 p-10 intel-box fade-in-up relative shadow-2xl">
          <div className="absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 border-red-800"></div>
          <div className="absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 border-red-800"></div>
          <div className="absolute bottom-0 left-0 w-4 h-4 border-b-2 border-l-2 border-red-800"></div>
          <div className="absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 border-red-800"></div>

          <div className="flex justify-between items-end mb-10 border-b border-gray-800 pb-4">
            <h2 className="text-4xl gothic-title text-white tracking-widest">OPERATIONAL DOSSIER</h2>
            <span className="typewriter-text font-bold text-xs text-red-500 border border-red-800 px-3 py-1 bg-red-900 bg-opacity-20">
              [ DECRYPTING RECORD ]
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
            <div className="lg:col-span-2 space-y-8 typewriter-text text-sm md:text-base">
              <div>
                <h4 className="font-bold text-[#A88B5A] mb-2">&gt; AFFILIATION &amp; RANK</h4>
                <p
                  className="text-gray-300 typing-anim"
                  data-text="Survey Corps // Special Operations Squad Leader (Captain). Direct subordinate to Commander Erwin Smith."
                ></p>
              </div>
              <div>
                <h4 className="font-bold text-[#A88B5A] mb-2">&gt; COMBAT SPECIALIZATION</h4>
                <p
                  className="text-gray-300 typing-anim"
                  data-text="Mastery of Vertical Maneuvering Equipment. Signature tactic: High-Velocity Spin-Slash. Lethal efficiency in anti-personnel and Titan subjugation."
                ></p>
              </div>
              <div className="bg-black bg-opacity-50 p-4 border-l-2 border-[#A88B5A]">
                <h4 className="font-bold text-gray-500 text-xs mb-2 uppercase tracking-widest">Psychological Profile Note</h4>
                <p className="text-gray-400 text-sm italic">
                  &quot;Extreme germaphobe. Insists on absolute cleanliness across all military quarters before and after expeditions.{' '}
                  <span className="redacted">Do not touch his cravat.</span>&quot;
                </p>
              </div>
            </div>

            {/* Combat Stats */}
            <div className="bg-black bg-opacity-80 p-6 border border-gray-800 shadow-inner">
              <h4 className="typewriter-text font-bold text-red-600 text-sm mb-6 uppercase tracking-widest border-b border-gray-700 pb-2">
                Combat Statistics
              </h4>
              <div className="space-y-5 typewriter-text text-xs">
                <div>
                  <div className="flex justify-between font-bold text-gray-300 mb-1">
                    <span>AGILITY</span>
                    <span className="text-red-500">11/10</span>
                  </div>
                  <div className="stat-bar-bg">
                    <div className="stat-fill" data-width="100%"></div>
                  </div>
                </div>
                <div>
                  <div className="flex justify-between font-bold text-gray-300 mb-1">
                    <span>EXECUTION</span>
                    <span className="text-red-500">10/10</span>
                  </div>
                  <div className="stat-bar-bg">
                    <div className="stat-fill" data-width="95%"></div>
                  </div>
                </div>
                <div>
                  <div className="flex justify-between font-bold text-gray-300 mb-1">
                    <span>RUTHLESSNESS</span>
                    <span className="text-red-500">10/10</span>
                  </div>
                  <div className="stat-bar-bg">
                    <div className="stat-fill" data-width="95%"></div>
                  </div>
                </div>
                <div>
                  <div className="flex justify-between font-bold text-gray-300 mb-1">
                    <span>TEAMWORK</span>
                    <span className="text-yellow-600">2/10</span>
                  </div>
                  <div className="stat-bar-bg">
                    <div className="stat-fill bg-yellow-600 shadow-[0_0_10px_#ca8a04]" data-width="20%"></div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* INTERACTIVE GEAR MAINTENANCE & CALIBRATION CONSOLE */}
        <section className="mt-24 maintenance-console p-8 md:p-12 relative fade-in-up" id="maintenance-section">
          <div className="absolute -top-4 left-8 bg-[#050505] text-red-600 border border-red-800 px-4 py-1 typewriter-text text-xs font-bold tracking-widest uppercase shadow-[0_0_10px_rgba(139,0,0,0.5)]">
            QUARTERMASTER LOG // ODM CALIBRATION
          </div>

          <h2 className="text-3xl md:text-4xl gothic-title mb-2 text-white uppercase tracking-wider mt-4">Field Maintenance Protocol</h2>
          <p className="text-gray-400 text-sm typewriter-text mb-10 border-b border-gray-800 pb-6">
            Execute pre-deployment diagnostics on Ultrahard Steel blades and Iceburst gas pressure reservoirs. Audio feedback enabled.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 typewriter-text">
            {/* Tool 1: Blade Sharpness */}
            <div
              className={`bg-black bg-opacity-90 border border-gray-800 p-6 flex flex-col justify-between shadow-md ${
                bladeShaking ? 'impact-shake' : ''
              }`}
              id="card-blade"
            >
              <div>
                <div className="flex justify-between items-start mb-4">
                  <h4 className="text-[#A88B5A] font-bold text-sm uppercase tracking-widest">1. Ultrahard Steel</h4>
                  <span
                    className={
                      bladeDone
                        ? 'text-[#A88B5A] text-[10px] border border-[#A88B5A] px-1 font-bold'
                        : 'text-red-500 text-[10px] border border-red-500 px-1 animate-pulse font-bold'
                    }
                    id="blade-warning"
                  >
                    {bladeDone ? 'OPTIMAL' : 'DULL'}
                  </span>
                </div>
                <p className="text-xs text-gray-500 mb-4 line-clamp-2">
                  Monitor durability matrix of dual snap-off backup blades. Carbon scoring detected.
                </p>

                <div className="text-2xl font-bold text-white mb-1 font-sans" id="blade-status">
                  {bladeDone ? '100% // RAZOR SHARP' : '30% // DEGRADED'}
                </div>
                <div className="gauge-container mb-6">
                  <div
                    className={`gauge-fill ${bladeDone ? '' : 'critical'}`}
                    id="blade-gauge"
                    style={bladeDone ? { width: '100%' } : undefined}
                  ></div>
                </div>
              </div>
              <button
                onClick={handleSharpen}
                className={`btn-military py-4 px-4 text-xs font-bold uppercase tracking-widest mt-auto cursor-pointer ${
                  bladeDone ? 'bg-red-900 text-white' : ''
                }`}
                id="btn-sharpen"
              >
                {bladeDone ? '[ MAINTENANCE COMPLETE ]' : '[ SHARPEN BLADES ]'}
              </button>
            </div>

            {/* Tool 2: Gas Pressure */}
            <div
              className={`bg-black bg-opacity-90 border border-gray-800 p-6 flex flex-col justify-between shadow-md ${
                gasShaking ? 'impact-shake' : ''
              }`}
              id="card-gas"
            >
              <div>
                <div className="flex justify-between items-start mb-4">
                  <h4 className="text-[#A88B5A] font-bold text-sm uppercase tracking-widest">2. Iceburst Gas</h4>
                  <span
                    className={
                      gasDone
                        ? 'text-[#A88B5A] text-[10px] border border-[#A88B5A] px-1 font-bold'
                        : 'text-yellow-600 text-[10px] border border-yellow-600 px-1 font-bold'
                    }
                    id="gas-warning"
                  >
                    {gasDone ? 'SEALED' : 'LEAK DETECTED'}
                  </span>
                </div>
                <p className="text-xs text-gray-500 mb-4 line-clamp-2">Compressor tank pressure check. Turbine seal integrity compromised.</p>

                <div className="text-2xl font-bold text-white mb-1 font-sans" id="gas-status">
                  {gasDone ? '350 PSI // MAXIMUM' : '120 PSI // LOW'}
                </div>
                <div className="gauge-container mb-6">
                  <div
                    className="gauge-fill"
                    style={
                      gasDone
                        ? {
                            width: '100%',
                            background: 'repeating-linear-gradient(45deg, var(--brass), var(--brass) 10px, #8B6914 10px, #8B6914 20px)',
                            boxShadow: '0 0 15px rgba(168,139,90,0.6)',
                          }
                        : {
                            width: '25%',
                            background: 'repeating-linear-gradient(45deg, #ca8a04, #ca8a04 10px, #a16207 10px, #a16207 20px)',
                            boxShadow: '0 0 10px rgba(202,138,4,0.5)',
                          }
                    }
                    id="gas-gauge"
                  ></div>
                </div>
              </div>
              <button
                onClick={handlePressurize}
                className={`btn-military py-4 px-4 text-xs font-bold uppercase tracking-widest mt-auto cursor-pointer ${
                  gasDone ? 'bg-red-900 text-white' : ''
                }`}
                id="btn-pressurize"
              >
                {gasDone ? '[ PRESSURE STABILIZED ]' : '[ PRESSURIZE TANKS ]'}
              </button>
            </div>

            {/* Tool 3: Simulation Launcher */}
            <div className="bg-[#0f0a0a] border border-red-900 p-6 flex flex-col justify-between relative overflow-hidden shadow-lg">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(139,0,0,0.15)_0%,transparent_70%)] pointer-events-none"></div>
              <div>
                <h4 className="text-red-600 font-bold mb-4 text-sm uppercase tracking-widest border-b border-red-900 pb-2">
                  3. Combat Deployment
                </h4>
                <p className="text-xs text-gray-400 mb-6">
                  Hardware calibration complete. Initiate deployment to the Giant Tree Forest sector.
                </p>
                <div className="text-sm font-bold text-green-500 mb-2 flex items-center gap-2">
                  <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse shadow-[0_0_5px_#22c55e]"></div>
                  SYSTEMS READY
                </div>
              </div>
              <Link
                to="/odm-training"
                className="btn-military py-4 px-4 text-xs font-bold uppercase tracking-widest mt-auto text-center block bg-red-950 text-white hover:text-white border-red-500"
              >
                [ LAUNCH VR SIMULATOR ]
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="w-full bg-[#030303] text-center py-12 px-4 border-t border-gray-900 mt-16">
        <h3 className="gothic-title text-2xl text-gray-600 mb-4 tracking-widest">Shingeki no Kyojin Archive</h3>
        <p className="text-xs typewriter-text text-gray-600 uppercase tracking-widest leading-relaxed max-w-2xl mx-auto">
          Tactical web project by Pratap. Copyrights belong to original creators. <br />
          <span className="text-red-900 mt-2 block font-bold">&quot;Give up your dreams and die.&quot;</span>
        </p>
      </footer>
    </div>
  );
}
