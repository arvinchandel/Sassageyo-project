import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { usePageTitle } from '../hooks/usePageTitle';
import '../styles/basement.css';

const journalData = {
  1: {
    title: 'File 1: The Blimp and the River',
    content: `
      <p>My name is Grisha Yeager. To whoever finds this, you must understand the sin I committed before I even knew the cruelty of this world.</p>
      <p>It was the day the blimp flew over Liberio. I took my little sister, Faye, beyond the internment zone. We just wanted to look at the sky. We didn't have armbands. We didn't have passes.</p>
      <p>The Marleyan officers found us. One beat me. The other... took Faye. They said they were taking her home. They fed her to the dogs.</p>
      <p>That was the day I realized the truth. We Eldians are trapped in a cage, treated worse than animals. The anger in me was born on that riverbank.</p>
    `,
  },
  2: {
    title: 'File 2: The Owl and The Betrayal',
    content: `
      <p>We formed the Eldian Restorationists. We swore to tear down Marley and restore the Eldian Empire to its former glory. We were led by a shadowy figure known only as 'The Owl.'</p>
      <p>I married Dina Fritz, a woman of royal blood. We had a son, Zeke. We pushed our ideology onto him. We demanded he become our weapon, our salvation.</p>
      <p>We were fools. We placed the burden of the world onto a child's shoulders. To save himself, and his grandparents, Zeke turned us in to the Marleyan Public Security authorities.</p>
      <p>We were sent to Paradis. Turned into Pure Titans. Dina... Dina was transformed before my eyes. But The Owl saved me. His name was Eren Kruger. He possessed the Attack Titan, and he entrusted it to me.</p>
    `,
  },
  3: {
    title: 'File 3: The King of the Walls',
    content: `
      <p>I have made it inside the walls. I have found a new life, a new wife, Carla, and another son. I named him Eren, after the man who saved me.</p>
      <p>But the mission remains. The King of the Walls is a coward. He wiped the memories of the people here. They think they are the last humans on earth. They are cattle, waiting to be slaughtered when Marley eventually comes for the resources of this island.</p>
      <p>I must find the Reiss family. I must steal the Founding Titan from them before the armor breaks the walls. If I fail, Eldia has no future.</p>
      <p>Eren... if you are reading this... you must use this power. You must fight. If you don't fight, you can't win.</p>
    `,
  },
};

export default function BasementPage() {
  usePageTitle('The Basement | The Truth of this World');
  const [activeId, setActiveId] = useState(null);
  const readingPaneRef = useRef(null);

  useEffect(() => {
    if (activeId && readingPaneRef.current) {
      readingPaneRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeId]);

  const activeJournal = activeId ? journalData[activeId] : null;

  return (
    <div className="page-basement">
      <div className="candle-light"></div>

      <nav className="absolute top-0 w-full p-8 z-50">
        <Link
          to="/eren"
          className="text-sm tracking-widest text-[#D4AF37] hover:text-white transition uppercase border-b border-transparent hover:border-white font-bold"
        >
          [ Close the Drawer ]
        </Link>
      </nav>

      <main className="min-h-screen flex flex-col items-center py-20 px-4 relative z-10 max-w-6xl mx-auto">
        <div className="text-center mb-20 drop-shadow-lg">
          <h1 className="text-4xl tracking-widest text-[#D4AF37] mb-2 font-bold">THE FALSE FLOOR</h1>
          <p className="text-sm uppercase tracking-widest text-gray-300">You have discovered Grisha Yeager&apos;s hidden desk.</p>
        </div>

        {/* The Photograph Centerpiece */}
        <div className="photo-container mb-32 group">
          <div className="photo-inner">
            <div className="photo-front"></div>
            <div className="photo-back shadow-inner">
              <p className="handwriting text-center transform -rotate-2">
                &quot;This is not an illustration. <br />
                This is a reflection of light burned onto special paper. <br />
                It&apos;s called a photograph.<br />
                <br />
                I come from outside the walls, where humanity lives in elegance.<br />
                <br />
                <strong>Humanity has not perished.</strong>&quot;
              </p>
            </div>
          </div>
          <p className="text-center text-xs mt-6 opacity-60 uppercase tracking-widest transition group-hover:opacity-100 group-hover:text-[#D4AF37] text-gray-300">
            [ Hover over the photograph ]
          </p>
        </div>

        <div className="w-full mb-32">
          <p className="text-center text-sm mb-8 text-[#D4AF37] font-bold tracking-widest border-b border-[#D4AF37] pb-4 mx-auto w-64">
            THE THREE JOURNALS
          </p>

          <div className="flex justify-center gap-8 md:gap-16 mb-16 h-64">
            <div
              className={`journal-book w-20 flex items-center justify-center p-4 ${activeId === 1 ? 'active' : ''}`}
              onClick={() => setActiveId(1)}
              id="book-1"
            >
              <h3 className="text-2xl">The Early Life</h3>
            </div>
            <div
              className={`journal-book w-20 flex items-center justify-center p-4 ${activeId === 2 ? 'active' : ''}`}
              onClick={() => setActiveId(2)}
              id="book-2"
            >
              <h3 className="text-2xl">The Restorationists</h3>
            </div>
            <div
              className={`journal-book w-20 flex items-center justify-center p-4 ${activeId === 3 ? 'active' : ''}`}
              onClick={() => setActiveId(3)}
              id="book-3"
            >
              <h3 className="text-2xl">The Mission</h3>
            </div>
          </div>

          <div
            ref={readingPaneRef}
            id="reading-pane"
            className={`reading-pane p-8 md:p-12 max-w-3xl mx-auto rounded-sm transform rotate-1 ${activeJournal ? 'visible' : ''}`}
          >
            <div className="text-right opacity-50 mb-6">
              <button onClick={() => setActiveId(null)} className="text-sm font-bold uppercase hover:text-red-800 transition cursor-pointer">
                ✕ Close Book
              </button>
            </div>
            <h2 id="journal-title" className="font-bold text-2xl mb-6 uppercase tracking-widest border-b-2 border-[#2b1f18] pb-2">
              {activeJournal?.title || ''}
            </h2>
            <div
              id="journal-content"
              className="handwriting text-xl space-y-6"
              dangerouslySetInnerHTML={{ __html: activeJournal?.content || '' }}
            />
          </div>
        </div>

        {/* NEW: The Open Personal Diary (Marley Life, Dina & Zeke) */}
        <div className="w-full mb-32 relative">
          <p className="text-center text-sm mb-12 text-[#D4AF37] font-bold tracking-widest border-b border-[#D4AF37] pb-4 mx-auto w-64">
            PERSONAL LOG - YEAR 832
          </p>

          <div className="diary-spread w-full max-w-5xl mx-auto flex flex-col md:flex-row transform -rotate-1">
            {/* Left Page */}
            <div className="diary-page">
              <p className="handwriting mb-6">
                Before I came to this island, I lived in the Liberio Internment Zone in Marley. We were treated as devils, forced to wear armbands, confined to cages.
              </p>
              <p className="handwriting mb-6">
                But I found hope. I married <strong style={{ fontSize: '1.8rem' }}>Dina Fritz</strong>. She possessed the royal blood of the founders. She was the light of the Eldian Restorationists. Our motive was clear: to overthrow Marley and restore the glory of Eldia.
              </p>
              <p className="handwriting text-2xl mt-8 text-center font-bold">Together, we had a son.</p>
            </div>

            {/* Right Page */}
            <div className="diary-page">
              <p className="handwriting mb-6">
                We placed the entire burden of our cursed history onto his tiny shoulders. We demanded he become a warrior, a spy for our cause.
              </p>
              <p className="handwriting mb-6">
                I realize now... I was a terrible father. I stole his childhood for a rebellion. In return, to save his grandparents from execution, our son{' '}
                <Link to="/zeke" className="diary-link" title="Open Marleyan Security File: Zeke Yeager">
                  Zeke
                </Link>{' '}
                betrayed us to the Marleyan Security.
              </p>
              <p className="handwriting">
                Dina... my Dina. They injected her. They turned her into a mindless monster right before my eyes. All because of my failure.
              </p>
            </div>
          </div>
        </div>

        <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-16 mb-32 items-center">
          <div className="medical-kit flex flex-col items-center">
            <p className="text-[#a88b5a] text-xs tracking-widest uppercase border-b border-[#332] pb-2 w-full text-center mb-8">
              Medical Supplies
            </p>
            <div className="flex gap-8">
              {/* Standard Spinal Fluid */}
              <div className="flex flex-col items-center gap-4 group">
                <div className="vial-container">
                  <div className="fluid fluid-spinal"></div>
                </div>
                <p className="font-mono text-xs opacity-50 group-hover:opacity-100 transition text-[#a88b5a]">Titan Spinal Fluid</p>
              </div>
              {/* Armor Serum */}
              <div className="flex flex-col items-center gap-4 group">
                <div className="vial-container">
                  <div className="fluid fluid-armor"></div>
                </div>
                <p className="font-mono text-xs opacity-50 group-hover:opacity-100 transition text-red-400">&quot;Armor&quot; (Braun)</p>
              </div>
            </div>
          </div>

          <div className="px-8">
            <div className="note-scrap transform -rotate-1">
              <p className="handwriting text-2xl mb-4">
                &quot;The science of the Titans is beyond the walls&apos; understanding. When injected, the spinal fluid evaporates upon exposure to air, making it incredibly difficult to study. <br />
                <br />
                I must keep these safe. If the Military Police find them, I will be executed as a traitor.&quot;
              </p>
              <p className="text-xs font-mono opacity-60 uppercase tracking-widest mt-4">-- Doctor&apos;s Log, Year 832</p>
            </div>
          </div>
        </div>

        <div className="w-full mb-32 flex flex-col md:flex-row gap-12 lg:gap-16 items-center">
          <div className="w-full md:w-5/12 lg:w-1/3 max-w-sm mx-auto">
            <div className="sketch-paper">
              <div className="sketch-drawing">
                <p className="font-mono text-xs opacity-30">[ Charcoal sketch of an Airship ]</p>
              </div>
              <p className="handwriting mt-4 text-center text-xl">&quot;Faye and the Blimp.&quot;</p>
            </div>
          </div>

          <div className="w-full md:w-7/12 lg:w-2/3 flex flex-col justify-center">
            <div className="note-scrap transform rotate-1">
              <p className="handwriting text-2xl mb-4">
                &quot;I drew this from memory. It was the last day she was alive. We just wanted to see the machine that could fly. We didn&apos;t know the price of looking at the sky.&quot;
              </p>
            </div>
          </div>
        </div>

        <div className="w-full mb-20 relative">
          <p className="text-center text-sm mb-8 text-[#D4AF37] font-bold tracking-widest border-b border-[#D4AF37] pb-4 mx-auto w-64">
            THE WORLD MAP
          </p>

          <div className="world-map w-full min-h-[300px] md:min-h-[500px] aspect-video md:aspect-auto p-4 md:p-8 flex flex-col items-center justify-center">
            <div className="text-center note-scrap p-6 md:p-8 max-w-3xl mx-auto shadow-2xl" style={{ transform: 'rotate(1deg)' }}>
              <p className="handwriting text-2xl md:text-3xl mb-6 font-bold text-[#2b1f18]">
                &quot;The continent of Marley spans across the ocean.&quot;
              </p>
              <p className="handwriting text-xl md:text-2xl">
                &quot;Paradis is just a small island. The enemy is not the mindless Titans roaming outside the walls. The true enemy is the rest of the world. They fear us. They hate us. And eventually, they will come to wipe us out.&quot;
              </p>
            </div>
            <p className="absolute bottom-4 right-4 font-mono text-xs opacity-80 text-white drop-shadow-md font-bold">
              RESTORATIONIST INTEL
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
