import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { usePageTitle } from '../hooks/usePageTitle';
import '../styles/titans.css';

// Comprehensive Titan Database with Sketchfab API IDs
const titanDB = {
  founding: {
    name: 'Founding Titan',
    threat: 'OMEGA / APOCALYPTIC',
    height: '13m+',
    heightPercent: '20%',
    holders: 'Eren Yeager, Frieda Reiss, Uri Reiss, Karl Fritz, Ymir Fritz',
    desc: "The absolute pinnacle of Titan biology, connected to the 'Coordinate' where all Eldian paths intersect. It holds supreme dominion over the Subjects of Ymir, capable of rewriting genetic structures, altering memories, and commanding legions of Pure Titans. It is less a weapon of war and more a biological god. However, a vow renouncing war severely limits its use by royal bloodlines.",
    tacticalNote:
      'DIRECTIVE: CAPTURE ONLY. Engagement is strictly prohibited without overwhelming anti-titan artillery. If the subject makes contact with a Titan of Royal Blood, a global extinction event (The Rumbling) is highly probable. Do not engage in open combat.',
    image: 'https://placehold.co/800x800/0a0a0c/a81010?text=CLASSIFIED:\nFOUNDING+TITAN',
    modelId: '0eefb3627ea3427ab5a5ba15eb938291',
    stats: { power: '100', speed: '30', hard: '100', regen: '100' },
    abilities: [
      { name: 'The Coordinate', desc: 'Telepathic link to all Eldians across space and time. Can issue unbreakable commands.' },
      { name: 'Anatomy Alteration', desc: 'Can change the biology of the Eldian race, providing immunity to diseases or sterilizing the population.' },
      { name: 'Titan Creation', desc: 'Commands the Founder Ymir to mold massive structures and Wall Titans from the sands of the Paths.' },
    ],
  },
  attack: {
    name: 'Attack Titan',
    threat: 'EXTREME / UNPREDICTABLE',
    height: '15m',
    heightPercent: '25%',
    holders: 'Eren Yeager, Grisha Yeager, Eren Kruger',
    desc: "A vanguard unit that historically defies authority. It boasts incredible physical strength, stamina, and martial adaptability. Unlike other Titans that are bound to the past or to Marley's control, the Attack Titan's unique neural network allows it to receive memories from its future inheritors, making it a master of predetermined outcomes.",
    tacticalNote:
      'Subject is highly erratic. Shows extreme resistance to standard suppression tactics and mind-control. Do not attempt psychological warfare or predictive ambushes; subject operates on future knowledge and will counter-ambush.',
    image: 'https://placehold.co/800x800/0a0a0c/a81010?text=VISUAL:\nATTACK+TITAN',
    modelId: '277992266a834961b56b97b400f36ddf',
    stats: { power: '85', speed: '80', hard: '75', regen: '85' },
    abilities: [
      { name: 'Future Memory Inheritance', desc: 'Transcends linear time. Receives glimpses of the future from subsequent holders, allowing for retroactive manipulation.' },
      { name: 'Berserk State', desc: 'Can bypass physical limits through sheer willpower, burning its own biology to generate extreme heat and strength.' },
      { name: 'Combat Adaptability', desc: 'Possesses a highly muscular, versatile humanoid frame ideal for complex martial arts and grappling.' },
    ],
  },
  colossal: {
    name: 'Colossal Titan',
    threat: 'GOD OF DESTRUCTION',
    height: '60m',
    heightPercent: '100%',
    holders: 'Armin Arlert, Bertholdt Hoover',
    desc: "A towering mountain of muscle and heat, standing at 60 meters. It serves as Marley's ultimate deterrent. Its initial transformation acts as a tactical nuclear weapon, instantly vaporizing everything in a multi-kilometer radius. Though incredibly slow, its sheer mass makes it immune to conventional artillery.",
    tacticalNote:
      'Deployment is an absolute last resort. Caloric burn is astronomically high, limiting transformation time. Target the nape immediately after a steam emission ceases, as the subject is entirely defenseless and immobile while venting.',
    image: 'https://placehold.co/800x800/0a0a0c/a81010?text=VISUAL:\nCOLOSSAL+TITAN',
    modelId: 'b83d1f1139944362a802bde676e0e87c',
    stats: { power: '100', speed: '10', hard: '0', regen: '40' },
    abilities: [
      { name: 'Explosive Transformation', desc: 'User can precisely control the energy output of the shift, ranging from a strong wind to a devastating tactical nuke.' },
      { name: 'Steam Emission', desc: 'Rapidly vaporizes its own muscle mass to emit superheated, flesh-melting steam to repel ODM gear attacks.' },
      { name: 'Unmatched Mass', desc: 'Can crush reinforced 50m walls and entire city blocks simply by walking or kicking.' },
    ],
  },
  armored: {
    name: 'Armored Titan',
    threat: 'HIGH / SIEGE CLASS',
    height: '15m',
    heightPercent: '25%',
    holders: 'Reiner Braun',
    desc: 'The Shield of Marley. Covered head-to-toe in hardened, bone-like armor plating capable of withstanding cannon fire, artillery, and standard bladed weapons. It serves as the primary battering ram for breaching fortified enemy positions, though the heavy plating significantly reduces its agility.',
    tacticalNote:
      'Optimal for spearheading frontline assaults. However, Mid-East Allied Anti-Titan Artillery (APFSDS rounds) can penetrate the plating. Exploit the unarmored joints (back of knees, armpits) if close-quarters combat is necessary.',
    image: 'https://placehold.co/800x800/0a0a0c/a81010?text=VISUAL:\nARMORED+TITAN',
    modelId: '0581d327aefb4fc2bb5055b54fd44498',
    stats: { power: '80', speed: '40', hard: '100', regen: '60' },
    abilities: [
      { name: 'Subdermal Plating', desc: 'Impervious to standard Paradis ODM gear blades and early-era cannon fire.' },
      { name: 'Kinetic Tackle', desc: 'Utilizes its immense armored weight and a running start to smash through iron and stone gates.' },
      { name: 'Armor Shedding', desc: 'Can selectively detach plates behind the knees and elbows to temporarily boost sprinting speed.' },
    ],
  },
  female: {
    name: 'Female Titan',
    threat: 'HIGH / VERSATILE',
    height: '14m',
    heightPercent: '23%',
    holders: 'Annie Leonhart',
    desc: 'An incredibly versatile infiltration unit characterized by high mobility and endurance. Its greatest asset is biological mimicry—it can easily absorb and manifest the traits of other Titans by consuming parts of them. Combined with its agility, it is perfect for solo covert operations.',
    tacticalNote:
      'Exceptional at titan-control and martial combat. High risk of capture due to smaller size. If overwhelmed, subject will use an impenetrable selective crystallization to protect the human body inside the nape.',
    image: 'https://placehold.co/800x800/0a0a0c/a81010?text=VISUAL:\nFEMALE+TITAN',
    modelId: 'eea601c6eda24be4b5bf594317bd7675',
    stats: { power: '75', speed: '90', hard: '85', regen: '80' },
    abilities: [
      { name: 'Selective Hardening', desc: 'Can instantly crystalize localized body parts (fists, nape, shins) to shatter steel or protect itself.' },
      { name: 'Titan Attraction Scream', desc: 'A piercing cry that draws hordes of Pure Titans to her location, often used as a distraction to escape.' },
      { name: 'Biological Mimicry', desc: 'Highly receptive to ingesting spinal fluid from other Nine Titans to quickly gain their abilities.' },
    ],
  },
  beast: {
    name: 'Beast Titan',
    threat: 'EXTREME / ARTILLERY',
    height: '17m',
    heightPercent: '28%',
    holders: 'Zeke Yeager, Tom Ksaver',
    desc: 'A unique Titan that takes on the physical characteristics of different animals depending on the user (currently a massive, elongated ape). Under Subject Z, it acts as devastating long-range artillery, using its incredibly long arms to wipe out fleets and battalions from miles away.',
    tacticalNote:
      'Subject is extremely vulnerable in close-quarters combat due to its top-heavy build. Must be kept at maximum range and paired with the Cart Titan for ammunition resupply. Keep strictly away from the Ackerman clan.',
    image: 'https://placehold.co/800x800/0a0a0c/a81010?text=VISUAL:\nBEAST+TITAN',
    modelId: '6c13f989c02b42ca8fed17238e2990fd',
    stats: { power: '95', speed: '35', hard: '50', regen: '60' },
    abilities: [
      { name: 'Devastating Pitching', desc: 'Throws crushed boulders like supersonic buckshot, annihilating human waves and airships.' },
      { name: 'Royal Control', desc: "Zeke's hidden royal blood allows him to turn Eldians into Titans via spinal fluid gas, and command them verbally." },
      { name: 'Animal Manifestation', desc: 'Takes a different animalistic form per generation (e.g., Ape, Ram, Crocodile) based on the user.' },
    ],
  },
  jaw: {
    name: 'Jaw Titan',
    threat: 'HIGH / ASSAULT',
    height: '5m',
    heightPercent: '8%',
    holders: 'Falco Grice, Porco Galliard, Ymir, Marcel Galliard',
    desc: 'The smallest, fastest, and most agile of the Nine. It acts as an assassin and heavy-breacher. It possesses devastatingly powerful, hardened jaws and claws capable of crushing almost any material in the world, including the supposedly unbreakable crystal of the War Hammer.',
    tacticalNote:
      'Deploy strictly in urban or forested terrain where its unmatched vertical mobility can be utilized. Avoid open plains at all costs; the subject lacks armor and can be easily decimated by concentrated rifle fire.',
    image: 'https://placehold.co/800x800/0a0a0c/a81010?text=VISUAL:\nJAW+TITAN',
    modelId: '70fbc11770e34ff5a615b2616b94cad0',
    stats: { power: '70', speed: '100', hard: '85', regen: '75' },
    abilities: [
      { name: 'Crushing Jaws', desc: 'Its facial structure and claws can bite through steel railways and Titan crystal enclosures effortlessly.' },
      { name: 'Extreme Agility', desc: 'Small stature allows it to leap massive distances and hang from walls or trees like a predator.' },
      { name: 'Avian Manifestation', desc: '(Falco Grice anomaly) Ingesting Beast fluid allowed this generation to sprout wings and achieve sustained flight.' },
    ],
  },
  cart: {
    name: 'Cart Titan',
    threat: 'MODERATE / SUPPORT',
    height: '4m',
    heightPercent: '6%',
    holders: 'Pieck Finger',
    desc: "A quadrupedal Titan renowned for its phenomenal endurance and stamina. While lacking in raw hand-to-hand combat power, it can remain transformed for months at a time. It serves as Marley's primary beast of burden, scout, and mobile heavy weapons platform.",
    tacticalNote:
      "Combat utility is heavily reliant on the human 'Panzer Unit' escort mounting its back. Regenerative abilities are the weakest of the Nine. If the Panzer unit is destroyed, subject must immediately disengage.",
    image: 'https://placehold.co/800x800/0a0a0c/a81010?text=VISUAL:\nCART+TITAN',
    modelId: '1561a97872244095af2491e7b8060255',
    stats: { power: '40', speed: '85', hard: '20', regen: '95' },
    abilities: [
      { name: 'Extreme Endurance', desc: 'Can stay in Titan form for months on end without exhausting the human shifter inside.' },
      { name: 'Rapid Transformation', desc: 'Can eject from the nape and shift into a brand new Titan body hundreds of times in a row without fatigue.' },
      { name: 'Panzer Unit Mount', desc: 'Fitted with custom Marleyan machine gun turrets and anti-titan artillery cannons on its back.' },
    ],
  },
  warhammer: {
    name: 'War Hammer Titan',
    threat: 'EXTREME / SPECIALIST',
    height: '15m',
    heightPercent: '25%',
    holders: 'Eren Yeager, Lara Tybur',
    desc: 'The ultimate weaponsmith. It can generate flexible, highly-durable hardened structures from the ground up to create massive weapons. Unlike all other Titans, the shifter is not housed in the nape, but hidden underground in an unbreakable crystal, connected to the Titan body by a fleshy tether.',
    tacticalNote:
      "Locate and sever the umbilical tether immediately; the Titan's nape is a decoy. Combat endurance is extremely low due to the massive stamina required to forge weapons. The shifter's crystal is vulnerable only to the Jaw Titan.",
    image: 'https://placehold.co/800x800/0a0a0c/a81010?text=VISUAL:\nWAR+HAMMER+TITAN',
    modelId: 'fc8460a251e443409990aa6f79e7c2e0',
    stats: { power: '95', speed: '50', hard: '100', regen: '30' },
    abilities: [
      { name: 'Weapon Generation', desc: 'Forges massive pikes, crossbows, broadswords, and its signature hammer from hardened white Titan flesh.' },
      { name: 'Remote Operation', desc: 'The user controls the Titan via a cable while hidden safely in an underground crystal casing.' },
      { name: 'Structural Creation', desc: 'Can spawn fields of massive, lethal spikes from the earth instantly to impale enemies from below.' },
    ],
  },
};

const titanKeys = Object.keys(titanDB);

export default function TitansPage() {
  usePageTitle('The 9 Titans | Marley Titan Biology Research Lab');
  const [selectedKey, setSelectedKey] = useState('founding');
  const [displayKey, setDisplayKey] = useState('founding');
  const [fading, setFading] = useState(false);
  const [barsReady, setBarsReady] = useState(false);
  const [tacticalTyped, setTacticalTyped] = useState('');
  const [tacticalDone, setTacticalDone] = useState(false);

  const timersRef = useRef([]);

  const clearAllTimers = () => {
    timersRef.current.forEach((id) => clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    clearAllTimers();
    setFading(true);
    setBarsReady(false);
    setTacticalTyped('');
    setTacticalDone(false);

    const fadeTid = setTimeout(() => {
      setDisplayKey(selectedKey);
      setFading(false);

      const barTid = setTimeout(() => {
        setBarsReady(true);
        const text = titanDB[selectedKey].tacticalNote;
        let i = 0;
        function typeWriter() {
          if (i < text.length) {
            i++;
            setTacticalTyped(text.slice(0, i));
            const tTid = setTimeout(typeWriter, 15);
            timersRef.current.push(tTid);
          } else {
            setTacticalDone(true);
          }
        }
        typeWriter();
      }, 100);
      timersRef.current.push(barTid);
    }, 300);

    timersRef.current.push(fadeTid);
    return clearAllTimers;
  }, [selectedKey]);

  const data = titanDB[displayKey];
  const isHighThreat = data.threat.includes('EXTREME') || data.threat.includes('OMEGA') || data.threat.includes('GOD');

  return (
    <div className="page-titans lab-grid-bg relative h-screen overflow-hidden flex flex-col">
      <div className="scanlines"></div>

      {/* Top Navigation Bar */}
      <header className="w-full bg-[#0a0a0c] border-b-2 border-[#a81010] py-4 px-6 md:px-12 flex justify-between items-center z-50 flex-shrink-0">
        <div className="flex items-center gap-4">
          <div className="w-3 h-3 bg-red-600 rounded-full animate-pulse shadow-[0_0_8px_#ff0000]"></div>
          <div>
            <h1 className="font-impact text-2xl tracking-widest uppercase text-white">Marleyan Titan Biology Research</h1>
            <p className="font-mono-custom text-xs text-red-500 font-bold tracking-widest">CLEARANCE: LEVEL 5 // DATABASE_9</p>
          </div>
        </div>
        <Link
          to="/"
          className="font-mono-custom text-xs md:text-sm text-gray-400 hover:text-white border border-gray-600 px-4 py-2 hover:bg-[#a81010] hover:border-[#a81010] transition uppercase"
        >
          [ Terminate Session ]
        </Link>
      </header>

      {/* Main Dashboard Area */}
      <main className="flex-grow flex flex-col md:flex-row w-full max-w-[1600px] mx-auto overflow-hidden relative z-10">
        {/* Left Sidebar: Titan Selection */}
        <aside className="w-full md:w-1/4 lg:w-1/5 bg-[#0a0a0c] border-r-2 border-[#1f2126] flex flex-col p-4 overflow-y-auto h-[30vh] md:h-full flex-shrink-0 custom-scrollbar">
          <p className="font-mono-custom text-xs text-gray-500 mb-4 border-b border-gray-800 pb-2 uppercase tracking-widest">Select Subject</p>

          <nav id="titan-list" className="flex flex-col gap-2 font-impact text-lg uppercase tracking-wider">
            {titanKeys.map((key, index) => (
              <button
                key={key}
                onClick={() => setSelectedKey(key)}
                className={`titan-tab w-full text-left py-4 px-6 bg-[#141518] border-b border-gray-800 focus:outline-none cursor-pointer ${
                  selectedKey === key ? 'active' : ''
                }`}
              >
                <span className="text-sm font-mono-custom opacity-50 mr-2">0{index + 1}</span> {titanDB[key].name}
              </button>
            ))}
          </nav>
        </aside>

        {/* Right Side: Main Display Screen */}
        <section className="w-full md:w-3/4 lg:w-4/5 h-[70vh] md:h-full p-4 md:p-8 overflow-y-auto custom-scrollbar">
          <div id="display-screen" className={`w-full flex flex-col ${fading ? 'fading' : ''}`}>
            <div className="flex flex-col lg:flex-row gap-8 mb-8">
              {/* Left Column: Title & Stats */}
              <div className="w-full lg:w-1/2 flex flex-col">
                <div className="mb-6 border-b-2 border-red-900 pb-4">
                  <h2 id="t-name" className="font-impact text-5xl md:text-7xl text-white tracking-tight uppercase mb-2">
                    {data.name}
                  </h2>
                  <p
                    id="t-threat"
                    className={`font-mono-custom font-bold tracking-widest bg-opacity-20 inline-block px-3 py-1 ${
                      isHighThreat ? 'text-red-500 bg-red-900 animate-pulse border border-red-500' : 'text-yellow-500 bg-yellow-900'
                    }`}
                  >
                    THREAT LEVEL: {data.threat}
                  </p>
                </div>

                <div className="space-y-6 font-mono-custom text-sm">
                  {/* Height Stat */}
                  <div>
                    <div className="flex justify-between text-gray-400 mb-1 font-bold">
                      <span>[ SUBJECT HEIGHT ]</span>
                      <span id="t-height-val" className="text-white">
                        {data.height}
                      </span>
                    </div>
                    <div className="data-bar-bg">
                      <div id="t-height-bar" className="data-bar-fill" style={{ width: barsReady ? data.heightPercent : '0%' }}></div>
                    </div>
                  </div>

                  {/* Holders */}
                  <div className="bg-[#141518] border border-gray-800 p-4">
                    <span className="block text-red-500 font-bold mb-2">[ KNOWN SHIFTERS ]</span>
                    <p id="t-holders" className="text-gray-300 leading-relaxed uppercase">
                      {data.holders}
                    </p>
                  </div>

                  {/* Description */}
                  <div>
                    <span className="block text-gray-500 font-bold mb-2 border-b border-gray-800 pb-1">[ COMBAT PROFILE ]</span>
                    <p id="t-desc" className="text-gray-300 leading-relaxed font-sans text-base">
                      {data.desc}
                    </p>
                  </div>

                  {/* Tactical Assessment */}
                  <div className="bg-[#1a0f0f] border border-red-900/50 p-4 relative mt-4 shadow-[inset_0_0_15px_rgba(168,16,16,0.1)]">
                    <div className="absolute top-0 right-0 bg-red-800 text-white text-[9px] px-2 py-1 font-bold tracking-widest uppercase">
                      CLASSIFIED INTEL
                    </div>
                    <span className="block text-red-500 font-bold mb-2 flex items-center gap-2">
                      <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></span>
                      [ TACTICAL ASSESSMENT &amp; PROTOCOLS ]
                    </span>
                    <p id="t-tactical" className="text-gray-400 leading-relaxed font-sans text-sm italic">
                      {tacticalTyped}
                      {tacticalDone && <span className="animate-pulse text-red-500">_</span>}
                    </p>
                  </div>
                </div>
              </div>

              {/* Right Column: Visual Data Hologram */}
              <div className="w-full lg:w-1/2 flex flex-col gap-6">
                <div className="hologram-container w-full h-[300px] lg:h-[400px] bg-black flex items-center justify-center relative group">
                  <span className="absolute top-2 left-2 font-mono-custom text-[10px] text-red-500 z-20 pointer-events-none">
                    REC_VISUAL // CAM_01
                  </span>

                  <img
                    id="t-image"
                    src={data.image}
                    alt="Titan Visual"
                    className="w-full h-full object-cover relative z-10 filter brightness-[0.85] contrast-125 sepia-[0.2] transition duration-500 group-hover:brightness-100 group-hover:sepia-0"
                  />

                  <div className="absolute inset-0 border-[1px] border-red-900 border-opacity-30 pointer-events-none z-20"></div>
                  <div className="absolute top-1/2 left-0 w-full h-[1px] bg-red-500 opacity-20 pointer-events-none z-20"></div>
                  <div className="absolute top-0 left-1/2 w-[1px] h-full bg-red-500 opacity-20 pointer-events-none z-20"></div>
                </div>

                {/* Combat Attributes Telemetry */}
                <div className="bg-[#141518] border border-gray-800 p-6 shadow-[inset_0_0_20px_rgba(0,0,0,0.5)]">
                  <span className="block text-gray-500 font-bold mb-4 text-xs tracking-widest border-b border-gray-800 pb-2 flex items-center gap-2">
                    <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse"></span>
                    [ BIOLOGICAL ATTRIBUTE TELEMETRY ]
                  </span>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-5 font-mono-custom">
                    <div>
                      <div className="flex justify-between stat-label mb-1 font-bold">
                        <span>DESTRUCTIVE POWER</span>
                        <span id="stat-power-val" className="text-white">
                          {barsReady ? `${data.stats.power}%` : '--%'}
                        </span>
                      </div>
                      <div className="stat-track">
                        <div id="stat-power" className="stat-fill" style={{ width: barsReady ? `${data.stats.power}%` : '0%' }}></div>
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between stat-label mb-1 font-bold">
                        <span>AGILITY / MOBILITY</span>
                        <span id="stat-speed-val" className="text-white">
                          {barsReady ? `${data.stats.speed}%` : '--%'}
                        </span>
                      </div>
                      <div className="stat-track">
                        <div id="stat-speed" className="stat-fill" style={{ width: barsReady ? `${data.stats.speed}%` : '0%' }}></div>
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between stat-label mb-1 font-bold">
                        <span>ARMOR / HARDENING</span>
                        <span id="stat-hard-val" className="text-white">
                          {barsReady ? `${data.stats.hard}%` : '--%'}
                        </span>
                      </div>
                      <div className="stat-track">
                        <div id="stat-hard" className="stat-fill" style={{ width: barsReady ? `${data.stats.hard}%` : '0%' }}></div>
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between stat-label mb-1 font-bold">
                        <span>REGENERATION RATE</span>
                        <span id="stat-regen-val" className="text-white">
                          {barsReady ? `${data.stats.regen}%` : '--%'}
                        </span>
                      </div>
                      <div className="stat-track">
                        <div id="stat-regen" className="stat-fill" style={{ width: barsReady ? `${data.stats.regen}%` : '0%' }}></div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Row: Abilities */}
            <div className="w-full mt-auto">
              <h3 className="font-impact text-2xl text-white uppercase tracking-wider mb-4 border-l-4 border-red-600 pl-3">
                Unique Biological Traits
              </h3>
              <div id="t-abilities" className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {data.abilities.map((ability) => (
                  <div
                    key={ability.name}
                    className="bg-[#141518] border border-gray-800 p-4 border-t-2 border-t-red-800 hover:bg-[#1a1c22] transition shadow-lg"
                  >
                    <h4 className="font-mono-custom text-red-500 font-bold mb-2 text-sm">{ability.name}</h4>
                    <p className="text-xs text-gray-400 font-sans leading-relaxed">{ability.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* 3D SKETCHFAB API VIEWER */}
            <div className="w-full mt-16 pt-10 border-t-2 border-red-900/50">
              <h3 className="font-impact text-3xl text-white uppercase tracking-wider mb-2 flex items-center gap-3">
                <span className="w-2 h-2 bg-red-600 animate-pulse shadow-[0_0_8px_#ff0000]"></span>
                Live 3D Asset Viewer
              </h3>
              <p className="font-mono-custom text-xs text-gray-400 mb-6 tracking-widest">
                DRAG TO ROTATE // SCROLL TO ZOOM // ASSETS SOURCED VIA SKETCHFAB API
              </p>

              <div className="w-full h-[450px] lg:h-[600px] bg-black border border-gray-800 shadow-[0_0_30px_rgba(168,16,16,0.2)] relative">
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <span className="font-mono-custom text-gray-600 text-sm animate-pulse">ESTABLISHING 3D UPLINK...</span>
                </div>

                <iframe
                  title={`${data.name} 3D Model`}
                  id="sketchfab-viewer"
                  className="w-full h-full relative z-10"
                  frameBorder="0"
                  allow="autoplay; fullscreen; xr-spatial-tracking"
                  allowFullScreen
                  src={data.modelId ? `https://sketchfab.com/models/${data.modelId}/embed?autostart=1&ui_theme=dark&dnt=1` : ''}
                ></iframe>
              </div>
            </div>

            <footer className="mt-16 pt-8 pb-8 border-t border-gray-900 text-center">
              <h3 className="font-impact text-xl text-gray-600 tracking-widest mb-2">Marley Titan Biology Research</h3>
              <p className="font-mono-custom text-[10px] text-gray-700 uppercase tracking-widest">
                Classified Database // Authorized Personnel Only
              </p>
            </footer>
          </div>
        </section>
      </main>
    </div>
  );
}
