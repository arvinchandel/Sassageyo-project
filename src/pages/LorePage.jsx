import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { usePageTitle } from '../hooks/usePageTitle';
import '../styles/lore.css';

export default function LorePage() {
  usePageTitle('Currently Disclosable Information | Paradis Archives');
  const [activeTab, setActiveTab] = useState('odm');
  const [animateStats, setAnimateStats] = useState(false);

  useEffect(() => {
    if (activeTab !== 'corps') {
      setAnimateStats(false);
      return undefined;
    }
    const tid = setTimeout(() => setAnimateStats(true), 100);
    return () => clearTimeout(tid);
  }, [activeTab]);

  return (
    <div className="page-lore min-h-screen flex flex-col p-4 md:p-8">
      <nav className="w-full flex justify-between items-center mb-8 border-b-4 border-[var(--ink-black)] pb-4 max-w-7xl mx-auto">
        <Link
          to="/"
          className="impact-font text-xl md:text-2xl text-[var(--ink-black)] hover:text-[var(--military-red)] transition uppercase tracking-widest"
        >
          ← Return to Surface
        </Link>
        <div className="text-right">
          <h1 className="title-font text-2xl md:text-4xl font-black uppercase tracking-widest text-[var(--ink-black)]">Paradis Archives</h1>
          <p className="text-sm font-bold opacity-70">CURRENTLY DISCLOSABLE INFORMATION</p>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto w-full flex flex-col lg:flex-row gap-8 flex-grow">
        {/* Sidebar Navigation */}
        <aside className="w-full lg:w-1/4 flex flex-col gap-2 flex-shrink-0">
          <div className="bg-[var(--ink-black)] text-[var(--parchment-bg)] p-4 mb-4 text-center">
            <p className="impact-font text-xl tracking-widest uppercase">Select Archive File</p>
          </div>

          <button className={`tab-btn text-left py-4 px-6 font-bold text-lg cursor-pointer ${activeTab === 'odm' ? 'active' : ''}`} onClick={() => setActiveTab('odm')}>
            01. ODM Gear Mechanics
          </button>
          <button
            className={`tab-btn text-left py-4 px-6 font-bold text-lg cursor-pointer ${activeTab === 'terrain' ? 'active' : ''}`}
            onClick={() => setActiveTab('terrain')}
          >
            02. Tactical Geography
          </button>
          <button
            className={`tab-btn text-left py-4 px-6 font-bold text-lg cursor-pointer ${activeTab === 'corps' ? 'active' : ''}`}
            onClick={() => setActiveTab('corps')}
          >
            03. Military Regiments
          </button>
          <button
            className={`tab-btn text-left py-4 px-6 font-bold text-lg cursor-pointer ${activeTab === 'weapons' ? 'active' : ''}`}
            onClick={() => setActiveTab('weapons')}
          >
            04. Advanced Arsenal
          </button>
        </aside>

        {/* Main Content Area */}
        <section className="w-full lg:w-3/4 info-card-container p-6 md:p-12 min-h-[600px]">
          {/* 01: ODM Gear Mechanics */}
          <div id="odm" className={`content-section ${activeTab === 'odm' ? 'active' : ''}`}>
            <h2 className="title-font text-4xl md:text-5xl font-black mb-2 border-b-2 border-[var(--ink-black)] pb-4 inline-block">
              Omni-Directional Mobility Gear
            </h2>
            <p className="text-sm font-bold opacity-60 mb-8 uppercase tracking-widest">Classification: Standard Infantry Issue</p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
              <div>
                <p className="text-lg leading-relaxed mb-6 font-bold">
                  The ODM Gear is the absolute pinnacle of Paradis Island engineering. It allows the user to fight in a 3D space, leveling the playing field against towering Titans.
                </p>

                <h3 className="impact-font text-2xl uppercase mb-2 text-[var(--military-red)]">Core Mechanics</h3>
                <ul className="space-y-4 mb-8">
                  <li className="border-l-4 border-[var(--ink-black)] pl-4">
                    <strong className="text-xl">Iceburst Stone Gas:</strong> The entire system is powered by highly compressed gas mined from deep within the island. The gas turns a turbine that spools the grapple cables at blinding speeds.
                  </li>
                  <li className="border-l-4 border-[var(--ink-black)] pl-4">
                    <strong className="text-xl">Ultrahard Steel:</strong> The blades are forged from &quot;Iron Bamboo,&quot; a material capable of slicing through Titan flesh. They are designed with intentional fault lines so they snap off cleanly when dull, allowing quick replacement.
                  </li>
                  <li className="border-l-4 border-[var(--ink-black)] pl-4">
                    <strong className="text-xl">Pneumatic Grapples:</strong> Dual hooks fired from the hip units. Once anchored into brick or wood, the gas turbine retracts the wire, catapulting the user forward.
                  </li>
                </ul>

                <div className="bg-[var(--ink-black)] text-[var(--parchment-bg)] p-4">
                  <p className="impact-font text-lg tracking-widest uppercase mb-1">Human Limitations</p>
                  <p className="text-sm">
                    The G-Force exerted by 3D maneuvering is lethal to the untrained. Mastery requires immense abdominal core strength simply to avoid a snapped spine during pendulum swings.
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-6">
                <div className="model-container w-full aspect-square relative group">
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-0">
                    <span className="font-mono text-gray-500 animate-pulse text-xs tracking-widest">LOADING 3D SCHEMATIC...</span>
                  </div>
                  <iframe
                    title="ODM Main Unit"
                    className="relative z-10 w-full h-full"
                    frameBorder="0"
                    allow="autoplay; fullscreen; xr-spatial-tracking"
                    allowFullScreen
                    src="https://sketchfab.com/models/cdacb54d8f004787b8820a97003651e7/embed?autostart=1&ui_theme=dark&dnt=1"
                  ></iframe>
                  <p className="absolute bottom-2 right-2 text-white font-mono text-xs opacity-90 bg-[var(--ink-black)] px-2 py-1 z-20 pointer-events-none">
                    FIG. 1: LIVE 3D ODM SCHEMATIC
                  </p>
                </div>

                <div className="model-container w-full aspect-[3/4] relative group">
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-0">
                    <span className="font-mono text-gray-500 animate-pulse text-xs tracking-widest">LOADING 3D SCHEMATIC...</span>
                  </div>
                  <iframe
                    title="ODM Full-Body Harness"
                    className="relative z-10 w-full h-full"
                    frameBorder="0"
                    allow="autoplay; fullscreen; xr-spatial-tracking"
                    allowFullScreen
                    src="https://sketchfab.com/models/0386834e63b94b84a9a957fbc018e1fa/embed?autostart=1&ui_theme=dark&dnt=1"
                  ></iframe>
                  <p className="absolute bottom-2 right-2 text-white font-mono text-xs opacity-90 bg-[var(--ink-black)] px-2 py-1 z-20 pointer-events-none">
                    FIG. 2: FULL-BODY HARNESS
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* 02: Tactical Geography */}
          <div id="terrain" className={`content-section ${activeTab === 'terrain' ? 'active' : ''}`}>
            <h2 className="title-font text-4xl md:text-5xl font-black mb-2 border-b-2 border-[var(--ink-black)] pb-4 inline-block">
              Tactical Geography
            </h2>
            <p className="text-sm font-bold opacity-60 mb-8 uppercase tracking-widest">Classification: Topographic Threat Assessment</p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
              <div className="flex flex-col gap-8">
                <div className="model-container w-full h-64 relative">
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-0">
                    <span className="font-mono text-gray-500 animate-pulse text-xs tracking-widest">UPLINKING TOPOGRAPHY...</span>
                  </div>
                  <iframe
                    title="Giant Tree Forest"
                    className="relative z-10 w-full h-full"
                    frameBorder="0"
                    allow="autoplay; fullscreen; xr-spatial-tracking"
                    allowFullScreen
                    src="https://sketchfab.com/models/03a12ca9383340b69afad697892c55cd/embed?autostart=1&ui_theme=dark&dnt=1"
                  ></iframe>
                  <p className="absolute top-2 left-2 text-white font-mono text-xs opacity-90 bg-[var(--ink-black)] px-2 py-1 z-20 pointer-events-none">
                    SECTOR: GIANT TREE FOREST
                  </p>
                </div>

                <div className="model-container w-full h-64 relative">
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-0">
                    <span className="font-mono text-gray-500 animate-pulse text-xs tracking-widest">UPLINKING TOPOGRAPHY...</span>
                  </div>
                  <iframe
                    title="Urban District Shiganshina"
                    className="relative z-10 w-full h-full"
                    frameBorder="0"
                    allow="autoplay; fullscreen; xr-spatial-tracking"
                    allowFullScreen
                    src="https://sketchfab.com/models/319ba98515b4472dba4301a3a34f23ee/embed?autostart=1&ui_theme=dark&dnt=1"
                  ></iframe>
                  <p className="absolute top-2 left-2 text-white font-mono text-xs opacity-90 bg-[var(--ink-black)] px-2 py-1 z-20 pointer-events-none">
                    SECTOR: URBAN DISTRICT (SHIGANSHINA)
                  </p>
                </div>
              </div>

              <div>
                <p className="text-lg leading-relaxed mb-8">
                  The effectiveness of ODM gear is entirely dependent on the surrounding environment. Without elevated structures to anchor grappling hooks, soldiers are effectively grounded and vulnerable.
                </p>

                <div className="space-y-8">
                  <div className="border border-[var(--ink-black)] p-5 relative">
                    <div className="absolute -top-3 left-4 bg-[var(--parchment-bg)] px-2 font-bold impact-font text-xl">
                      The Giant Tree Forest
                    </div>
                    <p className="mt-2 text-sm leading-relaxed font-bold">
                      Scattered across Paradis are anomalies known as Giant Tree Forests, with trees reaching 80 meters. These are the Survey Corps&apos; greatest assets outside the walls. They provide perfect verticality for ODM ambushes and safe resting points where pure Titans cannot reach.
                    </p>
                  </div>

                  <div className="border border-[var(--ink-black)] p-5 relative">
                    <div className="absolute -top-3 left-4 bg-[var(--parchment-bg)] px-2 font-bold impact-font text-xl">Urban Districts</div>
                    <p className="mt-2 text-sm leading-relaxed font-bold">
                      The labyrinth of houses within wall districts (like Trost and Shiganshina) allows for unparalleled agility. Soldiers can slingshot around corners to strike Titan napes blindly. However, collateral damage to civilian infrastructure is unavoidable.
                    </p>
                  </div>

                  <div className="border border-[var(--military-red)] bg-[var(--military-red)] bg-opacity-10 p-5 relative">
                    <div className="absolute -top-3 left-4 bg-[var(--parchment-bg)] px-2 font-bold impact-font text-xl text-[var(--military-red)]">
                      Open Plains (Death Zones)
                    </div>
                    <p className="mt-2 text-sm leading-relaxed font-bold">
                      Extending between the walls and the forests. ODM gear is entirely useless here. Soldiers must rely exclusively on horses to outrun Titans, and utilize the Long-Distance Enemy Scouting Formation (smoke flares) to avoid encounters altogether. Engaging in combat here is suicide.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 03: Military Regiments */}
          <div id="corps" className={`content-section ${activeTab === 'corps' ? 'active' : ''}`}>
            <h2 className="title-font text-4xl md:text-5xl font-black mb-2 border-b-2 border-[var(--ink-black)] pb-4 inline-block">
              The Military Regiments
            </h2>
            <p className="text-sm font-bold opacity-60 mb-8 uppercase tracking-widest">Classification: Structural Command</p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {/* Survey Corps */}
              <div className="border-2 border-[var(--ink-black)] p-6 hover:shadow-[8px_8px_0px_rgba(0,0,0,0.8)] transition bg-white bg-opacity-40">
                <div className="text-center mb-4 border-b border-[var(--ink-black)] pb-4">
                  <h3 className="impact-font text-3xl uppercase">Survey Corps</h3>
                  <p className="text-sm font-bold opacity-60">&quot;Wings of Freedom&quot;</p>
                </div>
                <p className="text-sm font-bold mb-6 min-h-[80px]">
                  Tasked with exploration outside the walls and Titan combat. They possess the highest mortality rate, but house the most elite soldiers in humanity.
                </p>
                <div className="space-y-3 text-xs font-bold uppercase tracking-wider">
                  <div>
                    <div className="flex justify-between mb-1">
                      <span>Combat Focus</span>
                      <span>95%</span>
                    </div>
                    <div className="stat-bg">
                      <div className="stat-fill" style={{ width: animateStats ? '95%' : '0%' }}></div>
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between mb-1">
                      <span>Survival Rate</span>
                      <span className="text-[var(--military-red)]">15%</span>
                    </div>
                    <div className="stat-bg">
                      <div className="stat-fill red" style={{ width: animateStats ? '15%' : '0%' }}></div>
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between mb-1">
                      <span>Wall Authority</span>
                      <span>20%</span>
                    </div>
                    <div className="stat-bg">
                      <div className="stat-fill" style={{ width: animateStats ? '20%' : '0%' }}></div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Garrison */}
              <div className="border-2 border-[var(--ink-black)] p-6 hover:shadow-[8px_8px_0px_rgba(0,0,0,0.8)] transition bg-white bg-opacity-40">
                <div className="text-center mb-4 border-b border-[var(--ink-black)] pb-4">
                  <h3 className="impact-font text-3xl uppercase">Garrison</h3>
                  <p className="text-sm font-bold opacity-60">&quot;Fighting Roses&quot;</p>
                </div>
                <p className="text-sm font-bold mb-6 min-h-[80px]">
                  The largest branch, responsible for patrolling and defending the walls. They specialize in stationary artillery, crowd control, and emergency evacuations.
                </p>
                <div className="space-y-3 text-xs font-bold uppercase tracking-wider">
                  <div>
                    <div className="flex justify-between mb-1">
                      <span>Combat Focus</span>
                      <span>50%</span>
                    </div>
                    <div className="stat-bg">
                      <div className="stat-fill" style={{ width: animateStats ? '50%' : '0%' }}></div>
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between mb-1">
                      <span>Survival Rate</span>
                      <span>80%</span>
                    </div>
                    <div className="stat-bg">
                      <div className="stat-fill" style={{ width: animateStats ? '80%' : '0%' }}></div>
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between mb-1">
                      <span>Wall Authority</span>
                      <span>60%</span>
                    </div>
                    <div className="stat-bg">
                      <div className="stat-fill" style={{ width: animateStats ? '60%' : '0%' }}></div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Military Police */}
              <div className="border-2 border-[var(--ink-black)] p-6 hover:shadow-[8px_8px_0px_rgba(0,0,0,0.8)] transition bg-white bg-opacity-40">
                <div className="text-center mb-4 border-b border-[var(--ink-black)] pb-4">
                  <h3 className="impact-font text-3xl uppercase">Military Police</h3>
                  <p className="text-sm font-bold opacity-60">&quot;The Unicorn&quot;</p>
                </div>
                <p className="text-sm font-bold mb-6 min-h-[80px]">
                  Reserved for the top 10 cadets of a graduating class. They reside in the safe, inner Wall Sina. They act as the King&apos;s guard and handle human-on-human crime.
                </p>
                <div className="space-y-3 text-xs font-bold uppercase tracking-wider">
                  <div>
                    <div className="flex justify-between mb-1">
                      <span>Combat Focus</span>
                      <span>10%</span>
                    </div>
                    <div className="stat-bg">
                      <div className="stat-fill" style={{ width: animateStats ? '10%' : '0%' }}></div>
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between mb-1">
                      <span>Survival Rate</span>
                      <span>99%</span>
                    </div>
                    <div className="stat-bg">
                      <div className="stat-fill" style={{ width: animateStats ? '99%' : '0%' }}></div>
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between mb-1">
                      <span>Wall Authority</span>
                      <span>100%</span>
                    </div>
                    <div className="stat-bg">
                      <div className="stat-fill" style={{ width: animateStats ? '100%' : '0%' }}></div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 04: Advanced Arsenal */}
          <div id="weapons" className={`content-section ${activeTab === 'weapons' ? 'active' : ''}`}>
            <h2 className="title-font text-4xl md:text-5xl font-black mb-2 border-b-2 border-[var(--ink-black)] pb-4 inline-block">
              Advanced Arsenal
            </h2>
            <p className="text-sm font-bold opacity-60 mb-8 uppercase tracking-widest">Classification: Specialized Warfare</p>

            <div className="flex flex-col gap-12">
              {/* Thunder Spears */}
              <div className="flex flex-col md:flex-row gap-8 items-center">
                <div className="w-full md:w-1/3 model-container aspect-square transform -rotate-2">
                  <iframe
                    title="Thunder Spear"
                    className="w-full h-full"
                    frameBorder="0"
                    allow="autoplay; fullscreen; xr-spatial-tracking"
                    allowFullScreen
                    src="https://sketchfab.com/models/d3949c0f81d44d958738e2496252ad24/embed?autostart=1&ui_theme=dark&dnt=1"
                  ></iframe>
                  <p className="absolute bottom-2 right-2 text-white font-mono text-[10px] opacity-90 bg-[var(--ink-black)] px-2 py-1 z-20 pointer-events-none">
                    THUNDER SPEAR
                  </p>
                </div>
                <div className="w-full md:w-2/3">
                  <h3 className="impact-font text-3xl uppercase mb-2">The Thunder Spear</h3>
                  <p className="text-sm uppercase tracking-widest text-[var(--military-red)] font-bold mb-4">Anti-Armor Ordinance</p>
                  <p className="text-lg leading-relaxed font-bold">
                    Developed specifically by Hange Zoë to combat the Armored Titan. Traditional Ultrahard Steel blades shatter against Titan hardening. The Thunder Spear is a massive, arm-mounted shaped charge. It functions like a rocket launcher, firing a spike that embeds into armor before detonating on a delay.
                  </p>
                  <p className="mt-4 text-sm bg-[var(--ink-black)] text-white p-3 inline-block">
                    WARNING: Requires extreme proximity and a stationary target. Detonation without proper physical bracing or distance results in immediate lethal shrapnel damage to the user.
                  </p>
                </div>
              </div>

              <hr className="border-[var(--ink-fade)] opacity-30" />

              {/* Anti-Personnel Gear */}
              <div className="flex flex-col md:flex-row gap-8 items-center">
                <div className="w-full md:w-2/3 order-2 md:order-1">
                  <h3 className="impact-font text-3xl uppercase mb-2">Anti-Personnel ODM Gear</h3>
                  <p className="text-sm uppercase tracking-widest text-[var(--military-red)] font-bold mb-4">Internal Suppression Equipment</p>
                  <p className="text-lg leading-relaxed font-bold">
                    A heavily modified version of ODM gear engineered secretly by the Interior Military Police (Kenny&apos;s Squad). It was designed solely to kill humans, specifically the Survey Corps.
                  </p>
                  <ul className="mt-4 space-y-2 text-sm font-bold border-l-4 border-[var(--ink-black)] pl-4">
                    <li>&gt; Grappling hooks are fired from the forearms, not the hips, allowing for precise forward aiming.</li>
                    <li>&gt; Replaces bladed swords with dual-wielded, gas-powered shotguns.</li>
                    <li>&gt; Lethal at mid-range, but extremely vulnerable from the rear while reloading. Useless against Titans.</li>
                  </ul>
                </div>
                <div className="w-full md:w-1/3 order-1 md:order-2 model-container aspect-square transform rotate-2">
                  <iframe
                    title="Anti-Personnel ODM Mount"
                    className="w-full h-full"
                    frameBorder="0"
                    allow="autoplay; fullscreen; xr-spatial-tracking"
                    allowFullScreen
                    src="https://sketchfab.com/models/fe3ebbf02c954bd3abf5533436fb383b/embed?autostart=1&ui_theme=dark&dnt=1"
                  ></iframe>
                  <p className="absolute bottom-2 right-2 text-white font-mono text-[10px] opacity-90 bg-[var(--ink-black)] px-2 py-1 z-20 pointer-events-none">
                    ANTI-PERSONNEL MOUNT
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Floating VR Training Button */}
      <Link
        to="/odm-training"
        className="fixed bottom-8 right-8 z-50 bg-[var(--ink-black)] text-[var(--parchment-bg)] border-2 border-[var(--military-red)] px-6 py-4 flex items-center gap-4 hover:bg-[var(--military-red)] hover:text-white transition-all duration-300 shadow-[0_0_15px_rgba(139,0,0,0.6)] hover:shadow-[0_0_25px_rgba(139,0,0,1)] hover:-translate-y-1 group"
      >
        <div className="w-3 h-3 bg-red-500 rounded-full animate-pulse shadow-[0_0_8px_#ff0000]"></div>
        <div>
          <p className="font-mono text-[10px] text-red-400 font-bold tracking-widest group-hover:text-white transition-colors">
            &gt;&gt; RESTRICTED ACCESS
          </p>
          <p className="impact-font tracking-widest text-lg uppercase mt-1">Run VR Simulation</p>
        </div>
      </Link>
    </div>
  );
}
