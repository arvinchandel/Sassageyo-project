import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { usePageTitle } from '../hooks/usePageTitle';
import '../styles/eren.css';

const transmission = `"Hear me, all Subjects of Ymir. My name is Eren Yeager. I now use the Founding Titan's power to address all of Ymir's subjects. The hardening of all the walls present on Paradis has come undone, and all titans entrapped within them have started marching. My objective is to protect the people of Paradis, the place where I was born and raised. However, the world desires the extinction of the people of Paradis. I reject this desire. The Titans of the Walls will trample and rumble all the lands beyond this island... Until the lives there... are eliminated from this world."`;

export default function ErenPage() {
  usePageTitle('Eren Yeager | The Slave of Freedom');
  const rootRef = useRef(null);
  const timeoutRef = useRef(null);
  const [isDecrypting, setIsDecrypting] = useState(false);
  const [typedText, setTypedText] = useState('');

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            const statFills = entry.target.querySelectorAll('.stat-fill');
            statFills.forEach((stat) => {
              stat.style.width = stat.getAttribute('data-width');
            });
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -50px 0px' }
    );

    root.querySelectorAll('.fade-in-up').forEach((el) => observer.observe(el));

    return () => {
      observer.disconnect();
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  const handleDecrypt = () => {
    setIsDecrypting(true);
    setTypedText('');
    let i = 0;

    function typeWriter() {
      if (i < transmission.length) {
        const nextChar = transmission.charAt(i);
        i++;
        setTypedText(transmission.slice(0, i));
        let speed = Math.floor(Math.random() * 40) + 20;
        if (nextChar === '.') speed += 400;
        if (nextChar === ',') speed += 200;
        timeoutRef.current = setTimeout(typeWriter, speed);
      }
    }

    typeWriter();
  };

  return (
    <div ref={rootRef} className="page-eren bg-gray-100">
      <nav className="w-full bg-white border-b-4 border-black py-6 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto flex justify-between items-center px-8">
          <Link to="/" className="gothic-title text-2xl text-black hover:text-red-800 transition">
            ← BACK TO HOME
          </Link>
          <h1 className="text-3xl gothic-title text-black">EREN YEAGER ARCHIVE</h1>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto py-16 px-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-16">
          {/* Main Portrait with Titan Shift */}
          <div className="titan-container manga-panel p-2 fade-in-up">
            {/* Human Eren */}
            <img src="/images/eren/download (54).jpg" alt="Eren Yeager" className="titan-img w-full h-auto" />
            {/* Titan Shift Eren */}
            <img src="/images/attack_titan.jpg" alt="Attack Titan" className="titan-shift w-full h-auto" />
          </div>

          {/* Biographical Arc */}
          <div className="flex flex-col fade-in-up">
            <h1 className="text-7xl gothic-title text-black mb-2">Eren Yeager</h1>
            <div className="w-20 h-2 bg-red-800 mb-8"></div>

            <p className="text-2xl impact-text text-gray-800 mb-8 italic">&quot;Slave of Freedom.&quot;</p>

            <div className="blood-line pl-6 py-2 mb-8 bg-white border border-gray-200 shadow-sm">
              <h3 className="gothic-title text-3xl mb-4 text-red-800">THE PATH OF THE FOUNDING TITAN</h3>
              <p className="leading-relaxed text-gray-700">
                Eren Yeager was born in Shiganshina District to Grisha Yeager and Carla Yeager. His life began with the illusion of peace, but his destiny was written in the blood of his predecessors. After witnessing the fall of his home and the death of his mother, his path was set toward a violent, inevitable future.
                <br />
                <br />
                He did not choose the path of the monster; he inherited it. Through his father, Grisha, he was injected with the Titan serum, consuming his own father to inherit both the Attack Titan and the Founding Titan. This was the moment he became the vessel for his people’s history, and the slave to his own future.
              </p>
            </div>
          </div>
        </div>

        {/* Intelligence Dossier with Redacted Text & Stats */}
        <section className="mt-16 p-8 intel-box fade-in-up">
          <h2 className="text-3xl gothic-title mb-6">LINEAGE &amp; INTEL DOSSIER</h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            <div>
              <h4 className="font-bold uppercase tracking-widest text-red-800 text-sm">Family Lineage</h4>
              <ul className="text-sm mt-2 text-gray-800 font-medium space-y-1">
                <li>
                  <strong>Father:</strong> Grisha Yeager
                </li>
                <li>
                  <strong>Mother:</strong> Carla Yeager
                </li>
                <li>
                  <strong>Half-Brother:</strong> Zeke Yeager
                </li>
                <li>
                  <strong>Grandparents:</strong> Mr. &amp; Mrs. Yeager
                </li>
                <li>
                  <strong>Adoptive Sister:</strong> Mikasa Ackerman
                </li>
              </ul>
            </div>
            <div>
              <h4 className="font-bold uppercase tracking-widest text-red-800 text-sm">Titan Inheritance</h4>
              <p className="text-xs mt-2 text-gray-700 italic">&quot;The sins of the father are passed to the son.&quot;</p>
              <p className="text-sm mt-2 text-gray-800 font-medium">
                Inherited from Grisha via injection in year 845. Carries the memories of <span className="redacted">Eren Kruger</span>, Grisha, and the Founding Titans.
              </p>
            </div>
            <div>
              <h4 className="font-bold uppercase tracking-widest text-red-800 text-sm">Status</h4>
              <p className="text-sm mt-2 text-gray-800 font-medium italic">
                &quot;The man who <span className="redacted">destroyed the world</span> to set it free.&quot;
              </p>
            </div>
            {/* Animated Combat Stats */}
            <div>
              <h4 className="font-bold uppercase tracking-widest text-red-800 text-sm mb-3">Combat Statistics</h4>
              <div className="space-y-3">
                <div>
                  <div className="flex justify-between text-xs font-bold text-gray-800">
                    <span>Combat</span>
                    <span>9/10</span>
                  </div>
                  <div className="stat-bar-bg">
                    <div className="stat-fill" data-width="90%"></div>
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-xs font-bold text-gray-800">
                    <span>Initiative</span>
                    <span>10/10</span>
                  </div>
                  <div className="stat-bar-bg">
                    <div className="stat-fill" data-width="100%"></div>
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-xs font-bold text-gray-800">
                    <span>Wits</span>
                    <span>3/10</span>
                  </div>
                  <div className="stat-bar-bg">
                    <div className="stat-fill" data-width="30%"></div>
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-xs font-bold text-red-800">
                    <span>Ruthlessness</span>
                    <span>11/10</span>
                  </div>
                  <div className="stat-bar-bg">
                    <div className="stat-fill bg-red-900" data-width="100%"></div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Bonds of the Paths */}
        <section className="mt-16 fade-in-up">
          <h2 className="text-3xl gothic-title mb-6">BONDS OF THE PATHS</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="border-2 border-black p-4 hover:bg-red-900 hover:text-white transition cursor-pointer">
              <h4 className="gothic-title text-2xl">Mikasa</h4>
              <p className="text-sm italic">&quot;You&apos;re family.&quot;</p>
            </div>
            <div className="border-2 border-black p-4 hover:bg-red-900 hover:text-white transition cursor-pointer">
              <h4 className="gothic-title text-2xl">Levi</h4>
              <p className="text-sm italic">&quot;Believe in your own choices.&quot;</p>
            </div>
            <div className="border-2 border-black p-4 hover:bg-red-900 hover:text-white transition cursor-pointer">
              <h4 className="gothic-title text-2xl">Zeke</h4>
              <p className="text-sm italic">&quot;Victims of our father.&quot;</p>
            </div>
            <div className="border-2 border-black p-4 hover:bg-red-900 hover:text-white transition cursor-pointer">
              <h4 className="gothic-title text-2xl">Sasha</h4>
              <p className="text-sm italic">&quot;Meat... I want to eat meat again.&quot;</p>
            </div>
          </div>
        </section>

        <section className="mt-24 border-t-4 border-black pt-16">
          <p className="font-mono text-center text-red-800 font-bold tracking-widest mb-2 fade-in-up">ATTACHMENT #004 // VISUAL EVIDENCE</p>
          <h2 className="text-5xl gothic-title mb-12 text-center text-black uppercase tracking-widest fade-in-up">
            Recovered Memory Fragments
          </h2>

          <div className="space-y-16 max-w-4xl mx-auto">
            <div className="bg-[#e5e7eb] p-8 border-l-8 border-red-800 shadow-md fade-in-up relative">
              <div className="absolute -top-4 -left-4 classified-stamp text-xs" style={{ transform: 'rotate(-5deg)' }}>
                INTERCEPTED
              </div>
              <p className="font-mono text-red-800 text-sm uppercase mb-2 font-bold">Audio Surveillance: Liberio Internment Zone</p>
              <p className="text-2xl font-serif italic mb-4 text-black">&quot;I just keep moving forward. Until my enemies are destroyed.&quot;</p>
              <p className="text-gray-700 font-mono text-sm border-t border-gray-400 pt-2">
                Analysis: The declaration of intent shortly before the massacre of Marleyan high command.
              </p>
            </div>

            <div className="bg-[#e5e7eb] p-8 border-l-8 border-red-800 shadow-md fade-in-up relative">
              <div className="absolute -top-4 -right-4 classified-stamp text-xs" style={{ transform: 'rotate(10deg)' }}>
                VERIFIED
              </div>
              <p className="font-mono text-red-800 text-sm uppercase mb-2 font-bold">The Paths: Intercepted Broadcast</p>
              <p className="text-2xl font-serif italic mb-4 text-black">
                &quot;Hear me, all Subjects of Ymir. My name is Eren Yeager... The titans of the walls have been unhardened.&quot;
              </p>
              <p className="text-gray-700 font-mono text-sm border-t border-gray-400 pt-2">
                Analysis: The moment of global doom. The activation of millions of Colossal Titans.
              </p>
            </div>
          </div>
        </section>

        {/* Intercepted Visuals */}
        <section className="mt-16 grid grid-cols-1 md:grid-cols-2 gap-8 bg-[#111] p-8 border-4 border-red-900">
          <div className="manga-panel p-2 fade-in-up relative bg-white">
            <p className="font-mono text-xs mb-2 text-black font-bold">EVIDENCE_A.JPG // AWAKENING</p>
            <img src="/images/eren/awakening.jpg" alt="Eren Memories" className="w-full h-auto grayscale hover:grayscale-0 transition duration-500" />
          </div>
          <div className="manga-panel p-2 fade-in-up relative bg-white">
            <p className="font-mono text-xs mb-2 text-black font-bold">EVIDENCE_B.JPG // THE RUMBLING</p>
            <img src="/images/eren/rumbling.jpg" alt="Rebirth" className="w-full h-auto grayscale hover:grayscale-0 transition duration-500" />
          </div>
        </section>

        {/* The Origin & Marley Infiltration Link */}
        <section className="mt-24 p-10 bg-[#f4f4f4] border-8 border-black shadow-[16px_16px_0px_#8B0000] relative fade-in-up z-20">
          <div className="absolute -top-8 right-2 md:-top-10 md:-right-4 classified-stamp text-2xl md:text-3xl z-40" style={{ transform: 'rotate(12deg)' }}>
            LEVEL 10 CLEARANCE
          </div>

          <h2 className="text-4xl gothic-title mb-4 text-black border-b-4 border-red-800 pb-2 inline-block">
            ADDENDUM: CHRONOLOGICAL ANOMALY
          </h2>

          <div className="mt-6 font-mono text-gray-800 leading-relaxed space-y-4">
            <p>
              <span className="text-red-800 font-bold">&gt; BACKGROUND_ANALYSIS:</span> To comprehend the current global extinction event, Allied Intelligence requires a full review of the 2,000-year Titan lineage, tracing back to Founder Ymir and the anomaly of the shining centipede.
            </p>
            <p>
              <span className="text-red-800 font-bold">&gt; TERRIFYING_REVELATION:</span> Recent psychic intercepts indicate this conflict was not inherited, but <span className="redacted">orchestrated retroactively</span>. Subject Eren Yeager utilized the transcendent nature of the Attack Titan to send memories back to his father, Grisha Yeager, forcing him to slaughter the Reiss family. He manipulated his predecessor, Eren Kruger. <span className="text-black font-bold bg-yellow-300 px-1">Everything that has transpired has gone according to his will.</span>
            </p>
            <p>
              <span className="text-red-800 font-bold">&gt; MARLEY_INFILTRATION:</span> This predetermined path includes his covert infiltration of the Marleyan military hospital as an amputee veteran, deceiving Falco Grice, and launching the devastating surprise attack on the Liberio Internment Zone during the Tybur festival. He saw the future, and he forced it into existence.
            </p>
          </div>

          <div className="mt-10 text-center">
            <p className="text-xs font-bold tracking-widest text-gray-500 mb-3 uppercase">Decrypting the 2000-year history file...</p>
            <Link
              to="/genesis"
              className="inline-block bg-black text-white font-mono font-bold text-xl px-12 py-4 border-2 border-red-800 hover:bg-red-800 hover:text-white transition-all shadow-[6px_6px_0px_rgba(139,0,0,0.5)] hover:translate-y-1 hover:shadow-[2px_2px_0px_rgba(139,0,0,0.5)]"
            >
              ACCESS ARCHIVE: THE GENESIS DIRECTIVE
            </Link>
          </div>
        </section>

        {/* TERMINAL OVERRIDE // THE RUMBLING BROADCAST */}
        <section className="mt-24 p-10 bg-black border-4 border-red-900 shadow-[0_0_30px_#8B0000] relative fade-in-up z-20 overflow-hidden">
          <div
            className="absolute inset-0 opacity-10 pointer-events-none"
            style={{ backgroundImage: 'repeating-linear-gradient(0deg, transparent, transparent 2px, #fff 2px, #fff 4px)' }}
          ></div>

          <div className="border-b-2 border-red-800 pb-4 mb-6 flex justify-between items-center">
            <h2 className="text-2xl font-mono text-red-600 font-bold animate-pulse">!! CRITICAL SYSTEM OVERRIDE !!</h2>
            <span className="bg-red-800 text-white font-mono text-xs px-3 py-1 font-bold tracking-widest">UNAUTHORIZED FREQUENCY</span>
          </div>

          <div className="font-mono text-sm text-green-500 mb-8 space-y-2 opacity-80">
            <p>&gt; ATTEMPTING TO SECURE MILITARY MAINFRAME...</p>
            <p className="text-red-500">&gt; FAILED.</p>
            <p>&gt; UNKNOWN NEURAL FREQUENCY DETECTED CONNECTING TO ALL SUBJECTS OF YMIR.</p>
            <p>&gt; SOURCE: PARADIS ISLAND - THE COORDINATE.</p>
            <p>&gt; INTERCEPTING AUDIO PROTOCOL...</p>
          </div>

          <div id="terminal-screen" className="bg-[#050505] border border-gray-700 p-8 min-h-[250px] mb-8 relative font-mono shadow-inner">
            <p id="typing-text" className="text-red-600 text-lg leading-relaxed md:text-xl">
              {typedText}
            </p>
            <span id="cursor" className={`inline-block w-3 h-5 bg-red-600 animate-pulse ml-1 ${isDecrypting ? '' : 'hidden'}`}></span>
          </div>

          <div className="text-center relative z-30">
            {!isDecrypting && (
              <button
                id="decrypt-btn"
                onClick={handleDecrypt}
                className="bg-transparent border-2 border-red-600 text-red-600 font-mono font-bold text-xl px-12 py-4 hover:bg-red-600 hover:text-black transition-all shadow-[0_0_15px_rgba(220,38,38,0.3)] hover:shadow-[0_0_25px_rgba(220,38,38,0.8)] cursor-pointer"
              >
                [ PLAY INTERCEPTED TRANSMISSION ]
              </button>
            )}
          </div>
        </section>
      </main>

      {/* Basement Golden Padlock */}
      <Link to="/basement" className="key-float" title="Access Classified Intel">
        <svg
          width="48"
          height="48"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#D4AF37"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ filter: 'drop-shadow(0px 4px 6px rgba(0,0,0,0.6))' }}
        >
          <rect x="5" y="11" width="14" height="11" rx="2" ry="2" fill="#222"></rect>
          <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
          <circle cx="12" cy="16" r="1" fill="#D4AF37"></circle>
        </svg>
      </Link>

      {/* Full-Width Pratap Credit Footer */}
      <footer className="w-full bg-[#050505] text-center py-12 px-4 border-t-4 border-black relative z-40">
        <h3 className="gothic-title text-3xl text-gray-200 mb-4 tracking-widest">Shingeki no Kyojin Fan Project</h3>
        <p className="text-sm font-medium text-gray-500 uppercase tracking-widest leading-relaxed max-w-2xl mx-auto">
          Fanpage web project creatively crafted by Pratap. <br />
          Copyright to the content lies with official creators.
        </p>
      </footer>
    </div>
  );
}
