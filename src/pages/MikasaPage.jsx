import { useRef, useState } from 'react';
import { usePageTitle } from '../hooks/usePageTitle';
import '../styles/mikasa.css';

export default function MikasaPage() {
  usePageTitle('Mikasa Ackerman | Character File');
  const [isEra854, setIsEra854] = useState(false);
  const bladeAudioRef = useRef(null);
  const heartbeatAudioRef = useRef(null);
  const heartbeatStartedRef = useRef(false);

  const handleFirstClick = () => {
    if (heartbeatStartedRef.current) return;
    heartbeatStartedRef.current = true;
    const heartbeat = heartbeatAudioRef.current;
    if (heartbeat && heartbeat.paused) {
      heartbeat.volume = 0.2;
      heartbeat.play().catch(() => {});
    }
  };

  const handleAckermanHover = () => {
    const bladeSound = bladeAudioRef.current;
    if (!bladeSound) return;
    try {
      bladeSound.currentTime = 0;
      bladeSound.play().catch(() => {});
    } catch {
      // Ignore missing audio source
    }
  };

  return (
    <div className={`page-mikasa ${isEra854 ? 'era-854' : ''}`} onClick={handleFirstClick}>
      {/* Ambient Audio (Hidden) */}
      <audio ref={heartbeatAudioRef} id="heartbeat-audio" loop>
        <source src="/assets/audio/slow-heartbeat.mp3" type="audio/mpeg" />
      </audio>
      <audio ref={bladeAudioRef} id="blade-audio">
        <source src="/assets/audio/odm-blade-draw.mp3" type="audio/mpeg" />
      </audio>

      {/* Header & Era Toggle */}
      <header>
        <div className="logo">Ackerman_Dossier</div>
        <div className="era-toggle">
          <span>YEAR 850</span>
          <label className="switch">
            <input type="checkbox" id="eraSwitch" checked={isEra854} onChange={(e) => setIsEra854(e.target.checked)} />
            <span className="slider"></span>
          </label>
          <span>YEAR 854</span>
        </div>
      </header>

      {/* Hero Section */}
      <section className="hero">
        <div className="hero-content">
          <h1>{isEra854 ? 'Mikasa (Year 854)' : 'Mikasa Ackerman'}</h1>
          <p className="quote">
            &quot;This world is cruel... <br />
            <span className="scarf-highlight">but it is also very beautiful.</span>&quot;
          </p>
        </div>
      </section>

      {/* Interactive Lore Panels */}
      <section className="lore-grid">
        <div className="panel ackerman" data-sound="blade" onMouseEnter={handleAckermanHover}>
          <h2>Ackerman Awakening</h2>
          <p>
            A byproduct of Titan science. When her life was threatened in year 844, a dormant genetic power activated, granting her the combat experience of all past Ackermans via the Paths.
          </p>
        </div>

        <div className="panel azumabito" data-sound="hover">
          <h2>Hizuru Heritage</h2>
          <p>
            The last descendant of the Shogun clan residing on Paradis Island. She carries the mark of the Azumabito family, passed down by her mother.
          </p>
          <div className="crest-reveal">Reveal Crest</div>
        </div>

        <div className="panel scars">
          <h2>Battle Scars</h2>
          <p>
            A deep cut below her right eye. Sustained during the Battle of Trost District in Year 850 when Eren Jaeger temporarily lost control of his Attack Titan form.
          </p>
        </div>
      </section>
    </div>
  );
}
