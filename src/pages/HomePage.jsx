import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { usePageTitle } from '../hooks/usePageTitle';
import '../styles/index.css';

export default function HomePage() {
  usePageTitle('Attack on Titan | Shinzou wo Sasageyo');
  const [isScrolled, setIsScrolled] = useState(false);
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [isIntelVisible, setIsIntelVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setIsScrolled(window.scrollY > 50);
    };
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleUnlock = () => {
    setIsUnlocked(true);
    setTimeout(() => {
      setIsIntelVisible(true);
    }, 50);
  };

  return (
    <div className="page-index">
      <nav
        className="fixed w-full z-50 transition-all duration-300"
        id="navbar"
        style={{
          backgroundColor: isScrolled ? '#ffffff' : 'transparent',
          borderBottom: isScrolled ? '3px solid #111111' : '3px solid transparent',
        }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-20">
            {/* LOGO AND TITLE */}
            <div className="flex-shrink-0 flex items-center gap-3">
              {/* mix-blend-multiply removes the white background from the jpeg! */}
              <img src="/images/logo.jpg" alt="Wings of Freedom" className="h-12 w-auto mix-blend-multiply" />
              <span className="text-3xl font-bold gothic-title tracking-widest text-black">
                Shingeki <span className="text-red-800">no Kyojin</span>
              </span>
            </div>
            <div className="hidden md:block">
              <div className="flex items-baseline space-x-8 impact-text">
                <a href="#" className="text-black hover:text-red-700 px-3 py-2 text-lg uppercase tracking-wider transition">
                  Home
                </a>
                <Link to="/lore" className="text-gray-600 hover:text-red-700 px-3 py-2 text-lg uppercase tracking-wider transition">
                  Lore
                </Link>
                <a href="#characters" className="text-gray-600 hover:text-red-700 px-3 py-2 text-lg uppercase tracking-wider transition">
                  Characters
                </a>
                <Link to="/maps" className="text-gray-600 hover:text-red-700 px-3 py-2 text-lg uppercase tracking-wider transition">
                  Map
                </Link>
              </div>
            </div>
          </div>
        </div>
      </nav>

      {/* CENTERED HERO SECTION */}
      <header className="pt-32 pb-16 px-4 min-h-screen flex flex-col items-center justify-center text-center border-b-4 border-black relative overflow-hidden">
        {/* Faint background logo */}
        <img
          src="/images/logo.jpg"
          alt="Wings of Freedom"
          className="absolute inset-0 w-full h-full object-contain opacity-5 mix-blend-multiply pointer-events-none scale-150"
        />

        <div className="relative z-10 max-w-4xl mx-auto flex flex-col items-center">
          <h2 className="text-red-800 text-xl md:text-2xl font-bold impact-text tracking-[0.3em] mb-4 uppercase">
            Shinzou wo Sasageyo
          </h2>
          <h1 className="text-7xl md:text-8xl lg:text-9xl text-black gothic-title tracking-tight mb-8 leading-none">
            Attack on Titan
          </h1>

          <div className="border-t-4 border-b-4 border-black py-6 mb-10 bg-white">
            <p className="text-black text-lg md:text-2xl impact-text px-8">
              IT&apos;S ONE OF THE MOST POPULAR ANIME SERIES. IT TEACHES US HOW TO LIVE WITH PRIDE AND HOW WE CAN LIVE WITH FREEDOM.
            </p>
          </div>

          <a
            href="#lore"
            className="btn-manga impact-text px-12 py-5 text-2xl font-bold tracking-widest inline-block shadow-[6px_6px_0px_#8B0000]"
          >
            Uncover the Truth
          </a>
        </div>
      </header>

      {/* LORE SECTION */}
      <section id="lore" className="py-24 px-4 max-w-7xl mx-auto border-b-4 border-black">
        <div className="flex flex-col md:flex-row items-center gap-12">
          <div className="md:w-1/2 manga-panel p-2 bg-white">
            <img src="/images/ATTACK ON TITAN.jpg" alt="Attack on Titan Lore" className="w-full h-auto border-2 border-black" />
          </div>
          <div className="md:w-1/2">
            <h2 className="text-5xl md:text-6xl font-bold gothic-title text-black mb-6">The Walls Hide a Dark Secret</h2>
            <div className="w-24 h-2 bg-red-800 mb-6"></div>
            <p className="text-lg mb-6 font-semibold leading-relaxed">
              In a dystopian future, humanity is forced to live behind three massive walls to protect themselves from the flesh-eating Titans.
              For a century, humanity lived in a fleeting peace, ignorant of the terrifying truth slumbering right beneath their fingertips.
            </p>
            <p className="text-gray-700 mb-8 leading-relaxed">
              The history of the world is written in blood. To defeat monsters, we must be willing to discard our humanity.
              Explore the origins of Ymir, the history of Eldia, and the terrifying power of the Nine Titans.
            </p>
            <a
              href="#paradis"
              className="inline-block border-b-2 border-black text-black hover:text-red-700 hover:border-red-700 transition impact-text text-xl uppercase tracking-wider"
            >
              {'Explore Paradis \\'}
            </a>
          </div>
        </div>
      </section>

      {/* CHARACTERS SECTION */}
      <section id="characters" className="py-24 px-4 max-w-7xl mx-auto">
        <div className="text-center mb-16">
          <h2 className="text-5xl md:text-6xl font-bold gothic-title text-black mb-4">The 104th Training Corps</h2>
          <div className="w-24 h-2 bg-black mx-auto"></div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {/* Character Card: Eren */}
          <div className="manga-panel flex flex-col">
            <img src="/images/character_cards/eren_character_card (1).jpg" alt="Eren Yeager" className="w-full h-64 object-cover border-b-4 border-black" />
            <div className="p-6 flex-grow flex flex-col bg-white">
              <h3 className="text-3xl font-bold impact-text mb-2 uppercase">Eren Yeager</h3>
              <p className="text-gray-700 text-sm mb-6 flex-grow font-medium">
                &quot;I&apos;ll wrap that scarf around you as many times as you want. Now and forever.&quot;
              </p>
              <Link to="/eren" className="btn-manga text-center py-2 transition impact-text text-lg tracking-wider">
                Inspect File
              </Link>
            </div>
          </div>

          {/* Character Card: Mikasa */}
          <div className="manga-panel flex flex-col">
            <img src="/images/character_cards/Mikasa.jpg" alt="Mikasa Ackerman" className="w-full h-64 object-cover border-b-4 border-black" />
            <div className="p-6 flex-grow flex flex-col bg-white">
              <h3 className="text-3xl font-bold impact-text mb-2 uppercase">Mikasa Ackerman</h3>
              <p className="text-gray-700 text-sm mb-6 flex-grow font-medium">
                &quot;This world is cruel, and it is also very beautiful.&quot;
              </p>
              <Link to="/mikasa" className="btn-manga text-center py-2 transition impact-text text-lg tracking-wider">
                Inspect File
              </Link>
            </div>
          </div>

          {/* Character Card: Armin */}
          <div className="manga-panel flex flex-col">
            <img src="/images/character_cards/armin_character_card.jpg" alt="Armin Arlert" className="w-full h-64 object-cover border-b-4 border-black" />
            <div className="p-6 flex-grow flex flex-col bg-white">
              <h3 className="text-3xl font-bold impact-text mb-2 uppercase">Armin Arlert</h3>
              <p className="text-gray-700 text-sm mb-6 flex-grow font-medium">
                &quot;A person who cannot sacrifice everything, cannot change anything.&quot;
              </p>
              <a href="armin.html" className="btn-manga text-center py-2 transition impact-text text-lg tracking-wider">
                Inspect File
              </a>
            </div>
          </div>

          {/* Character Card: Levi */}
          <div className="manga-panel flex flex-col">
            <img src="/images/character_cards/levi_character_card.jpg" alt="Levi Ackerman" className="w-full h-64 object-cover border-b-4 border-black" />
            <div className="p-6 flex-grow flex flex-col bg-white">
              <h3 className="text-3xl font-bold impact-text mb-2 uppercase">Levi Ackerman</h3>
              <p className="text-gray-700 text-sm mb-6 flex-grow font-medium">
                &quot;The only thing we&apos;re allowed to do is believe that we won&apos;t regret the choice we made.&quot;
              </p>
              <Link to="/levi" className="btn-manga text-center py-2 transition impact-text text-lg tracking-wider">
                Inspect File
              </Link>
            </div>
          </div>

          {/* Character Card: Jean */}
          <div className="manga-panel flex flex-col">
            <img src="/images/character_cards/jean.jpg" alt="Jean Kirstein" className="w-full h-64 object-cover border-b-4 border-black" />
            <div className="p-6 flex-grow flex flex-col bg-white">
              <h3 className="text-3xl font-bold impact-text mb-2 uppercase">Jean Kirstein</h3>
              <p className="text-gray-700 text-sm mb-6 flex-grow font-medium">
                &quot;I just don&apos;t want those charred bones I saw to be disappointed in me.&quot;
              </p>
              <a href="#" className="btn-manga text-center py-2 transition impact-text text-lg tracking-wider">
                Inspect File
              </a>
            </div>
          </div>

          {/* Character Card: Sasha */}
          <div className="manga-panel flex flex-col">
            <img src="/images/character_cards/Sasha.jpg" alt="Sasha Blouse" className="w-full h-64 object-cover border-b-4 border-black" />
            <div className="p-6 flex-grow flex flex-col bg-white">
              <h3 className="text-3xl font-bold impact-text mb-2 uppercase">Sasha Braus</h3>
              <p className="text-gray-700 text-sm mb-6 flex-grow font-medium">
                &quot;Are you saying... I can&apos;t have this potato?&quot;
              </p>
              <a href="#" className="btn-manga text-center py-2 transition impact-text text-lg tracking-wider">
                Inspect File
              </a>
            </div>
          </div>

          {/* Character Card: Connie */}
          <div className="manga-panel flex flex-col">
            <img src="/images/character_cards/connie.jpg" alt="Connie Springer" className="w-full h-64 object-cover border-b-4 border-black" />
            <div className="p-6 flex-grow flex flex-col bg-white">
              <h3 className="text-3xl font-bold impact-text mb-2 uppercase">Connie Springer</h3>
              <p className="text-gray-700 text-sm mb-6 flex-grow font-medium">
                &quot;I&apos;m a genius! I just... need to think.&quot;
              </p>
              <a href="#" className="btn-manga text-center py-2 transition impact-text text-lg tracking-wider">
                Inspect File
              </a>
            </div>
          </div>

          {/* Character Card: Reiner */}
          <div className="manga-panel flex flex-col">
            <img src="/images/character_cards/Reiner.jpg" alt="Reiner Braun" className="w-full h-64 object-cover border-b-4 border-black" />
            <div className="p-6 flex-grow flex flex-col bg-white">
              <h3 className="text-3xl font-bold impact-text mb-2 uppercase">Reiner Braun</h3>
              <p className="text-gray-700 text-sm mb-6 flex-grow font-medium">
                &quot;I don&apos;t know what&apos;s right anymore... but I do know I have to face the consequences.&quot;
              </p>
              <a href="#" className="btn-manga text-center py-2 transition impact-text text-lg tracking-wider">
                Inspect File
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* FIXED MANGA ART GALLERY */}
      <section id="art" className="py-24 px-4 bg-[#111111] border-t-4 border-black">
        <div className="mt-16 text-center">
          <Link
            to="/gallery"
            className="inline-block border-2 border-white text-white px-10 py-4 impact-text text-xl hover:bg-white hover:text-black transition uppercase tracking-widest"
          >
            Explore Full Archives
          </Link>
        </div>

        {/* Clean 2-Column Masonry */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
          {/* Left Column */}
          <div className="flex flex-col gap-8">
            <div className="relative group">
              <img
                src="/images/aot_poster.jpg"
                alt="Poster"
                className="w-full h-auto border-4 border-white grayscale hover:grayscale-0 transition duration-500 shadow-[8px_8px_0px_#8B0000]"
              />
            </div>
          </div>

          {/* Right Column */}
          <div className="flex flex-col gap-8">
            {/* Text Panel */}
            <div className="bg-white p-8 border-4 border-white text-center shadow-[8px_8px_0px_#8B0000]">
              <h3 className="gothic-title text-4xl text-black mb-4">The Founding Titan</h3>
              <p className="impact-text text-black text-lg">To surpass monsters, you must be willing to abandon your humanity.</p>
            </div>
          </div>
        </div>

        {/* FIXED: Freedom Poster (Constrained width for portrait ratio) */}
        <div className="mt-20 max-w-4xl mx-auto relative group">
          <div className="absolute inset-0 bg-red-800 translate-x-4 translate-y-4 transition-transform group-hover:translate-x-6 group-hover:translate-y-6"></div>
          <img
            src="/images/freedom_poster.jpg"
            alt="Freedom Poster"
            className="relative z-10 w-full h-auto border-4 border-white object-contain grayscale hover:grayscale-0 transition duration-500"
          />
        </div>
      </section>

      {/* CLASSIFIED MARLEYAN INTEL (The Nine Titans) */}
      <section id="intel" className="py-24 px-4 bg-[#050505] border-t-4 border-red-800 relative overflow-hidden">
        {/* Faint background accent */}
        <div
          className="absolute top-0 left-0 w-full h-full opacity-10 pointer-events-none"
          style={{ backgroundImage: 'repeating-linear-gradient(45deg, #8B0000 0, #8B0000 2px, transparent 2px, transparent 10px)' }}
        ></div>

        <div className="max-w-5xl mx-auto relative z-10">
          {/* Closed Folder UI */}
          <div
            id="intel-folder"
            className={`bg-[#111111] border-2 p-10 md:p-16 text-center transition-all duration-500 ${
              isUnlocked ? 'border-gray-700 shadow-none' : 'border-red-800 shadow-[12px_12px_0px_#8B0000]'
            }`}
          >
            <p className="text-red-600 font-bold tracking-[0.4em] mb-3 uppercase text-sm">
              {isUnlocked ? 'ACCESS GRANTED - DISPLAYING INTEL' : 'Level 5 Clearance Required'}
            </p>
            <h2 className="text-5xl md:text-6xl font-bold gothic-title text-white mb-6">
              {isUnlocked ? 'File Decrypted' : 'Marleyan Intelligence'}
            </h2>
            <p className="text-gray-400 impact-text text-xl mb-10 tracking-widest">SUBJECT: THE NINE TITAN POWERS</p>
            {!isUnlocked && (
              <button
                id="unlock-btn"
                onClick={handleUnlock}
                className="btn-manga bg-red-800 border-red-800 px-10 py-4 text-xl tracking-widest text-white shadow-[6px_6px_0px_#000000] hover:shadow-[2px_2px_0px_#000000] hover:translate-y-1 transition-all cursor-pointer"
              >
                DECRYPT FILE
              </button>
            )}
          </div>

          {/* Opened Intel View (Hidden by default via React state) */}
          <div
            id="intel-content"
            className={`${isUnlocked ? '' : 'hidden'} mt-16 transition-all duration-700 transform ${
              isIntelVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'
            }`}
          >
            <div className="flex items-center justify-center gap-4 mb-10">
              <div className="w-16 h-1 bg-red-800"></div>
              <h3 className="text-4xl gothic-title text-white text-center">Known Shifter Profiles</h3>
              <div className="w-16 h-1 bg-red-800"></div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {/* Titan 1 */}
              <div className="border-2 border-gray-800 bg-black p-4 hover:border-red-800 transition-colors group">
                <img src="/images/attack_titan.jpg" alt="Attack Titan" className="w-full h-auto mb-4 grayscale group-hover:grayscale-0 transition" />
                <h4 className="text-white impact-text text-2xl tracking-wider uppercase mb-1">Attack Titan</h4>
                <p className="text-red-600 text-xs font-mono mb-3">CURRENT HOLDER: EREN YEAGER</p>
                <p className="text-gray-400 text-sm">Known for always moving forward, fighting for freedom regardless of the era.</p>
              </div>
              {/* Titan 2 */}
              <div className="border-2 border-gray-800 bg-black p-4 hover:border-red-800 transition-colors group">
                <img src="/images/armored_titan.jpg" alt="Armored Titan" className="w-full h-auto mb-4 grayscale group-hover:grayscale-0 transition" />
                <h4 className="text-white impact-text text-2xl tracking-wider uppercase mb-1">Armored Titan</h4>
                <p className="text-red-600 text-xs font-mono mb-3">CURRENT HOLDER: REINER BRAUN</p>
                <p className="text-gray-400 text-sm">Possesses hardened, armor-like plates over its skin, making it highly durable.</p>
              </div>
              {/* Titan 3 */}
              <div className="border-2 border-gray-800 bg-black p-4 hover:border-red-800 transition-colors group">
                <img src="/images/colossal_titan.jpg" alt="Colossal Titan" className="w-full h-auto mb-4 grayscale group-hover:grayscale-0 transition" />
                <h4 className="text-white impact-text text-2xl tracking-wider uppercase mb-1">Colossal Titan</h4>
                <p className="text-red-600 text-xs font-mono mb-3">CURRENT HOLDER: ARMIN ARLERT</p>
                <p className="text-gray-400 text-sm">Known as the &quot;Heirbringer of Destruction.&quot; Emits massive amounts of scalding steam.</p>
              </div>
            </div>

            {/* NEW: Grant Full Access Button */}
            <div className="mt-12 text-center">
              <Link
                to="/titans"
                className="btn-manga bg-transparent border-red-800 text-red-600 hover:bg-red-800 hover:text-white px-10 py-3 text-lg tracking-widest inline-block transition-all shadow-[4px_4px_0px_#8B0000] hover:shadow-[2px_2px_0px_#000000]"
              >
                GRANT FULL ACCESS TO ALL 9 TITANS
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* PARADIS ISLAND */}
      <section id="paradis" className="py-24 px-4 bg-gray-100 border-t-4 border-black">
        <div className="max-w-6xl mx-auto text-center">
          <h2 className="text-5xl md:text-6xl font-bold gothic-title text-black mb-6">Paradis Island</h2>
          <div className="w-24 h-2 bg-red-800 mx-auto mb-10"></div>

          <div className="bg-white border-4 border-black shadow-[12px_12px_0px_#111111] p-10 md:p-16 text-left">
            <p className="impact-text text-2xl mb-6 text-red-800 tracking-widest uppercase">Target Intelligence Dossier</p>
            <p className="text-xl leading-relaxed mb-6 font-medium">
              The final bastion of humanity resides on Paradis Island, isolated from the outside world. It is protected by three enormous concentric walls, each measuring fifty meters in height.
            </p>
            <ul className="text-lg space-y-4 mb-8">
              <li className="flex items-center gap-4">
                <span className="w-4 h-4 bg-black block rounded-full"></span>
                <strong>Wall Maria:</strong> The outermost wall, breached in the year 845.
              </li>
              <li className="flex items-center gap-4">
                <span className="w-4 h-4 bg-black block rounded-full"></span>
                <strong>Wall Rose:</strong> The middle wall, heavily fortified and constantly under threat.
              </li>
              <li className="flex items-center gap-4">
                <span className="w-4 h-4 bg-black block rounded-full"></span>
                <strong>Wall Sina:</strong> The innermost wall, safeguarding the capital and the King.
              </li>
            </ul>
            {/* Map Link Updated */}
            <Link
              to="/maps"
              className="btn-manga impact-text px-8 py-4 text-xl tracking-wider inline-block shadow-[6px_6px_0px_#111111] hover:shadow-[2px_2px_0px_#111111]"
            >
              Access Interactive Map
            </Link>
          </div>
        </div>
      </section>

      {/* NEW: FOOTER */}
      <footer className="bg-[#0a0a0a] py-12 border-t-4 border-black text-center px-4">
        <div className="max-w-3xl mx-auto">
          <h3 className="gothic-title text-3xl text-white mb-4">Shingeki no Kyojin Fan Project</h3>
          <div className="w-16 h-1 bg-red-800 mx-auto mb-6"></div>
          <p className="text-gray-500 text-sm font-medium leading-relaxed uppercase tracking-wide">
            This is a fanpage web project made by Pratap.
            <br />
            <br />
            Copyright to the content lies with the official creators, publishers, and original artists. Sources used can be found all over the internet through some effort.
          </p>
          <p className="text-red-900 impact-text text-lg mt-8 tracking-[0.3em] uppercase">Shinzou wo Sasageyo!</p>
        </div>
      </footer>
    </div>
  );
}
