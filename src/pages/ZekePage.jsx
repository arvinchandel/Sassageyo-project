import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { usePageTitle } from '../hooks/usePageTitle';
import '../styles/zeke.css';

const bootMessages = [
  '> INITIALIZING SECURE CONNECTION...',
  '> BYPASSING PARADIS FIREWALL...',
  '> ACCESSING MARLEYAN PUBLIC SECURITY RECORDS...',
  '> DECRYPTING FILE: YEAGER, ZEKE...',
  '> FILE LOADED. PROCEED WITH CAUTION.',
];

export default function ZekePage() {
  usePageTitle('CONFIDENTIAL: Zeke Yeager | Marley Public Security');
  const [lines, setLines] = useState([]);
  const [bootDone, setBootDone] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let tid = null;
    let msgIndex = 0;
    let charIndex = 0;
    const currentLines = [];

    function typeLine() {
      if (cancelled) return;
      if (msgIndex < bootMessages.length) {
        if (charIndex < bootMessages[msgIndex].length) {
          currentLines[msgIndex] = bootMessages[msgIndex].slice(0, charIndex + 1);
          setLines([...currentLines]);
          charIndex++;
          tid = setTimeout(typeLine, Math.random() * 20 + 10);
        } else {
          msgIndex++;
          charIndex = 0;
          tid = setTimeout(typeLine, 300);
        }
      } else {
        setBootDone(true);
      }
    }

    tid = setTimeout(typeLine, 500);
    return () => {
      cancelled = true;
      if (tid) clearTimeout(tid);
    };
  }, []);

  return (
    <div className="page-zeke">
      {/* The Screen Scanlines */}
      <div className="crt-overlay"></div>

      {/* Top Security Navbar */}
      <nav className="w-full bg-[#1a1c23] border-b-4 border-[var(--marley-red)] py-4 sticky top-0 z-50 shadow-md">
        <div className="max-w-6xl mx-auto flex justify-between items-center px-6">
          <div className="flex items-center gap-4">
            <div className="w-3 h-3 bg-red-600 rounded-full animate-pulse"></div>
            <span className="typewriter text-red-500 font-bold tracking-widest text-sm md:text-base">MARLEY PUBLIC SECURITY // DATABASE</span>
          </div>
          <Link
            to="/basement"
            className="typewriter text-xs md:text-sm text-gray-400 hover:text-white border border-gray-600 px-4 py-2 hover:bg-gray-800 transition"
          >
            [ ABORT &amp; CLOSE FILE ]
          </Link>
        </div>
      </nav>

      <main className="max-w-6xl mx-auto py-12 px-4 relative z-10">
        <div className="mb-12">
          <div className="bg-black p-4 rounded-sm border border-gray-700 mb-8 shadow-lg">
            <p id="boot-text" className="typewriter text-green-500 text-xs md:text-sm">
              {lines.map((line, idx) => (
                <span key={idx}>
                  {line}
                  {(idx < lines.length - 1 || bootDone) && <br />}
                </span>
              ))}
              {bootDone && <span className="animate-pulse">_</span>}
            </p>
          </div>

          <div className="flex flex-col md:flex-row justify-between items-end border-b-2 border-black pb-4">
            <div>
              <h1 className="heading-marley text-5xl md:text-7xl tracking-tighter mb-2">ZEKE YEAGER</h1>
              <p className="typewriter text-xl text-gray-600 tracking-widest font-bold">WAR CHIEF // THE BOY WONDER</p>
            </div>
            <div className="stamp mt-4 md:mt-0 transform rotate-3 shadow-sm">THREAT: EXTREME</div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mb-16">
          {/* Left: Profile Image */}
          <div className="lg:col-span-4 relative group">
            <div className="absolute -top-4 -left-4 w-12 h-12 border-t-4 border-l-4 border-[var(--marley-red)] z-20 transition-all group-hover:-top-6 group-hover:-left-6"></div>
            <div className="absolute -bottom-4 -right-4 w-12 h-12 border-b-4 border-r-4 border-[var(--marley-red)] z-20 transition-all group-hover:-bottom-6 group-hover:-right-6"></div>

            <div className="bg-white p-4 shadow-xl transform -rotate-2 hover:rotate-0 transition duration-300">
              <img src="/images/zeke/Zeke smonking.jpg" alt="Zeke Yeager Profile" className="mugshot w-full h-auto object-cover" />
              <p className="typewriter text-center text-xs mt-3 font-bold text-gray-500 uppercase">SUBJECT: YEAGER, Z. (YEAR 854)</p>
            </div>
          </div>

          {/* Right: Psychological Profile */}
          <div className="lg:col-span-8 dossier-card p-8 md:p-12">
            <h3 className="heading-marley text-2xl mb-6 text-[var(--marley-red)] flex items-center gap-3">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="square"
                  strokeLinejoin="miter"
                  strokeWidth="3"
                  d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                ></path>
              </svg>
              Psychological Profile &amp; Background
            </h3>

            <div className="typewriter text-sm md:text-base leading-relaxed space-y-6">
              <p>
                <strong>Origin:</strong> Born in the Liberio Internment Zone to Grisha Yeager and Dina Fritz. Both parents were highly active leaders of the underground <span className="redacted">Eldian Restorationist</span> movement.
              </p>
              <p>
                <strong>The Betrayal:</strong> At age seven, Subject Z was placed into the Warrior Candidate program. He showed incredibly poor physical aptitude, ranking dead last. His parents pushed him relentlessly, viewing him merely as a tool to infiltrate Marley and steal the Founding Titan.
              </p>
              <p className="bg-gray-200 p-4 border-l-4 border-gray-400 italic">
                &quot;To save his grandparents from implication and execution, the subject turned his own parents over to Public Security. This absolute loyalty to Marley earned him the title of <strong>&apos;Boy Wonder&apos;</strong> and secured his inheritance of the Beast Titan.&quot;
              </p>
              <p>
                <strong>Assessment:</strong> Highly intelligent, emotionally detached, and ruthlessly pragmatic. He exhibits zero remorse for Eldians of Paradis Island. However, extreme caution is advised: his physical traits suggest he may possess <span className="redacted">hidden Royal Blood</span>.
              </p>
            </div>
          </div>
        </div>

        <div className="w-full bg-[#111] text-white p-8 md:p-12 mb-16 shadow-2xl relative overflow-hidden border-2 border-gray-800">
          <div
            className="absolute inset-0 opacity-10"
            style={{
              backgroundImage: 'linear-gradient(#333 1px, transparent 1px), linear-gradient(90deg, #333 1px, transparent 1px)',
              backgroundSize: '20px 20px',
            }}
          ></div>

          <div className="relative z-10 flex flex-col lg:flex-row gap-12 items-center">
            <div className="lg:w-1/2">
              <h2 className="heading-marley text-4xl mb-2 text-red-500">THE BEAST TITAN</h2>
              <p className="typewriter text-xs text-gray-400 mb-8 border-b border-gray-700 pb-4">
                MILITARY ASSET CLASSIFICATION: SIEGE ARTILLERY
              </p>

              <ul className="typewriter space-y-6 text-sm">
                <li className="flex gap-4">
                  <span className="text-red-500 font-bold">[ HEIGHT ]</span>
                  <span className="text-gray-300">17 Meters. Noticeably disproportionate limbs, specifically elongated arms reaching past the knees.</span>
                </li>
                <li className="flex gap-4">
                  <span className="text-red-500 font-bold">[ COMBAT ]</span>
                  <span className="text-gray-300">
                    Devastating pitching accuracy. Utilizing his elongated arms, the subject can crush boulders and throw the debris like buckshot at supersonic speeds. Can wipe out entire battalions from miles away.
                  </span>
                </li>
                <li className="flex gap-4">
                  <span className="text-red-500 font-bold">[ ANOMALY ]</span>
                  <span className="text-gray-300">
                    Subject Z possesses an unprecedented ability. By administering his{' '}
                    <span className="text-red-400 font-bold bg-red-900 bg-opacity-30 px-1">spinal fluid</span> (via gas or injection) into Eldians, he can trigger their transformation into Pure Titans with a single scream. These Titans obey his direct verbal commands.
                  </span>
                </li>
              </ul>
            </div>

            <div className="lg:w-1/2 w-full glitch-container border-4 border-gray-700 p-2">
              <p className="typewriter absolute top-4 left-4 z-20 text-xs bg-black px-2 text-green-400">CAM_FEED_04 // SHIGANSHINA</p>
              <img
                src="/images/zeke/download (48).jpg"
                alt="The Beast Titan"
                className="glitch-img w-full h-auto object-cover aspect-[3/4] md:aspect-square lg:aspect-[3/4]"
              />
            </div>
          </div>
        </div>

        {/* TACTICAL RECORDS */}
        <div className="mb-16 dossier-card p-8 md:p-12 relative overflow-hidden">
          <div className="absolute -right-10 top-10 opacity-5 transform rotate-12 pointer-events-none">
            <svg width="300" height="300" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2L2 22h20L12 2zm0 4.5l7.5 14h-15L12 6.5z" />
            </svg>
          </div>

          <h3 className="heading-marley text-3xl mb-8 text-[var(--marley-ink)] border-b-4 border-[var(--marley-gray)] pb-2 inline-block">
            TACTICAL RECORDS // NOTABLE OPERATIONS
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="border-2 border-[var(--marley-gray)] bg-white p-6 shadow-sm relative group hover:border-[var(--marley-red)] transition">
              <div className="absolute top-0 right-0 bg-[var(--marley-ink)] group-hover:bg-[var(--marley-red)] transition text-white text-xs px-3 py-1 font-mono font-bold tracking-widest">
                YEAR 850
              </div>
              <h4 className="font-bold text-xl mb-1 font-mono text-gray-900">OP: RETURN TO SHIGANSHINA</h4>
              <p className="text-xs font-mono text-[var(--marley-red)] mb-4 font-bold border-b border-gray-200 pb-2">
                TACTIC: HEMMING &amp; BOMBARDMENT
              </p>
              <p className="text-sm typewriter leading-relaxed text-gray-700">
                Subject Z strategically trapped the Paradis Survey Corps using a semi-circle formation of Pure Titans. Once corralled, he systematically bombarded the enemy lines with crushed boulders thrown at supersonic speeds like shotgun shrapnel. This maneuver resulted in the near-total annihilation of the enemy forces, including their Commander, Erwin Smith.
              </p>
            </div>

            <div className="border-2 border-[var(--marley-gray)] bg-white p-6 shadow-sm relative group hover:border-[var(--marley-red)] transition">
              <div className="absolute top-0 right-0 bg-[var(--marley-ink)] group-hover:bg-[var(--marley-red)] transition text-white text-xs px-3 py-1 font-mono font-bold tracking-widest">
                YEAR 854
              </div>
              <h4 className="font-bold text-xl mb-1 font-mono text-gray-900">OP: FORT SLAVA SIEGE</h4>
              <p className="text-xs font-mono text-[var(--marley-red)] mb-4 font-bold border-b border-gray-200 pb-2">
                TACTIC: KINETIC TITAN AIR-DROP
              </p>
              <p className="text-sm typewriter leading-relaxed text-gray-700">
                Utilized heavily sedated Eldian prisoners injected with Beast Titan spinal fluid. Subject Z commanded a high-altitude airship drop over the Mid-East Allied forces&apos; fortress, using his scream to trigger mid-air transformations. The resulting &quot;Titan Rain&quot; caused devastating structural damage and unparalleled psychological terror.
              </p>
            </div>
          </div>
        </div>

        {/* SUBORDINATES WITH MUGSHOTS */}
        <div className="mb-20">
          <h3 className="heading-marley text-3xl mb-8 text-black border-b-2 border-black pb-2">SUBORDINATES // WARRIOR UNIT</h3>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-6 typewriter text-sm">
            <div className="warrior-tag shadow-md cursor-pointer">
              <img src="/images/character_cards/Reiner.jpg" alt="Reiner Braun" className="warrior-img" />
              <div className="p-3">
                <p className="font-bold text-gray-900">REINER B.</p>
                <p className="text-xs text-[var(--marley-red)] mt-1 font-bold tracking-wider">Armored Titan</p>
              </div>
            </div>

            <div className="warrior-tag shadow-md cursor-pointer">
              <img src="/images/zeke/berthodlt.jpg" alt="Bertholdt Hoover" className="warrior-img" />
              <div className="p-3">
                <p className="font-bold text-gray-900">BERTHOLDT H.</p>
                <p className="text-xs text-[var(--marley-red)] mt-1 font-bold tracking-wider">Colossal Titan</p>
              </div>
            </div>

            <div className="warrior-tag shadow-md cursor-pointer">
              <img src="/images/zeke/Annie Leonhart.jpg" alt="Annie Leonhart" className="warrior-img" />
              <div className="p-3">
                <p className="font-bold text-gray-900">ANNIE L.</p>
                <p className="text-xs text-[var(--marley-red)] mt-1 font-bold tracking-wider">Female Titan</p>
              </div>
            </div>

            <div className="warrior-tag shadow-md cursor-pointer">
              <img src="/images/zeke/Pieck Finger by Pogzart.jpg" alt="Pieck Finger" className="warrior-img" />
              <div className="p-3">
                <p className="font-bold text-gray-900">PIECK F.</p>
                <p className="text-xs text-[var(--marley-red)] mt-1 font-bold tracking-wider">Cart Titan</p>
              </div>
            </div>

            <div className="warrior-tag shadow-md cursor-pointer">
              <img src="/images/zeke/porco.jpg" alt="Porco Galliard" className="warrior-img" />
              <div className="p-3">
                <p className="font-bold text-gray-900">PORCO G.</p>
                <p className="text-xs text-[var(--marley-red)] mt-1 font-bold tracking-wider">Jaw Titan</p>
              </div>
            </div>

            <div className="warrior-tag shadow-md cursor-pointer border-l-[var(--marley-bg)]">
              <img src="https://placehold.co/400x400/e2e4e8/1a1c23?text=COLT+G." alt="Colt Grice" className="warrior-img opacity-70" />
              <div className="p-3 bg-gray-100">
                <p className="font-bold text-gray-500">COLT G.</p>
                <p className="text-xs text-gray-500 mt-1 tracking-wider">Successor</p>
              </div>
            </div>
          </div>
        </div>

        <div className="relative w-full border-8 border-black shadow-[15px_15px_0px_rgba(168,16,16,1)] bg-white overflow-hidden group">
          <div className="absolute -top-8 -right-12 bg-yellow-400 text-black font-bold transform rotate-45 px-16 py-2 typewriter text-sm z-30 shadow-md border-y-2 border-black">
            LEVEL 10 ONLY
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2">
            <div className="relative p-2 bg-black">
              <img
                src="/images/zeke/Zeke Yeager by @Jasonzartwork (twitter).jpg"
                alt="Zeke in the Paths"
                className="w-full h-full object-cover filter grayscale group-hover:grayscale-0 transition duration-700 opacity-90"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent opacity-80"></div>
              <p className="absolute bottom-6 left-6 text-white typewriter text-xl italic font-bold">&quot;I will save them all...&quot;</p>
            </div>

            <div className="p-8 md:p-12 flex flex-col justify-center bg-[var(--marley-paper)]">
              <h2 className="heading-marley text-3xl mb-4 text-black border-b-4 border-[var(--marley-red)] pb-2 inline-block w-fit">
                DECRYPTED INTEL: THE TRUE AGENDA
              </h2>

              <div className="typewriter space-y-4 mt-6 text-gray-800">
                <p>
                  <span className="text-red-700 font-bold">&gt; WARNING:</span> Intercepted communications between Zeke Yeager and the Paradis Island infiltrators reveal his loyalty to Marley is a complete fabrication.
                </p>
                <p>
                  <span className="text-red-700 font-bold">&gt; MENTOR:</span> Tom Ksaver (Former Beast Titan). He instilled within Zeke the belief that the Eldian race is a curse upon the world, and that their suffering can only end through non-existence.
                </p>
                <p className="bg-black text-white p-4 shadow-inner mt-4 font-bold tracking-wide">
                  <span className="text-red-500">&gt; PROJECT EUTHANIZATION:</span>
                  <br />
                  <br />
                  Zeke&apos;s true goal is to make contact with his half-brother, Eren Yeager, who holds the Founding Titan. Utilizing Zeke&apos;s Royal Blood and Eren&apos;s Founder, they intend to alter the biology of all Subjects of Ymir, rendering them entirely <span className="text-yellow-400">sterile</span>.
                </p>
                <p className="italic text-gray-500 mt-4 text-sm">
                  &quot;If Eldians can no longer have children, the Titans will slowly die out, and the world will be free of the fear we cause.&quot;
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="w-full bg-[#111] text-center py-8 border-t-2 border-gray-800 mt-12 relative z-10">
        <p className="typewriter text-xs text-gray-500 uppercase tracking-widest">
          Marley Public Security Database // Authorized Personnel Only
          <br />
          <span className="text-gray-700 mt-2 block">Fanpage web project by Pratap. Copyrights belong to original creators.</span>
        </p>
      </footer>
    </div>
  );
}
