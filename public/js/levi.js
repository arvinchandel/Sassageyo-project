document.addEventListener("DOMContentLoaded", () => {

    // 1. Post-Battle Embers Background (Canvas) - Updated for warmer/redder embers
    const canvas = document.getElementById('bg-canvas');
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
            vy: Math.random() * -1.5 - 0.5, // Float up
            alpha: Math.random() * 0.8 + 0.2
        });
    }

    function animateEmbers() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        particles.forEach(p => {
            p.x += p.vx;
            p.y += p.vy;
            if (p.y < -10) {
                p.y = canvas.height + 10;
                p.x = Math.random() * canvas.width;
            }
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
            // Glowing orange/blood-red color mix
            const r = 255;
            const g = Math.floor(Math.random() * 80 + 20); // Less green = redder
            ctx.fillStyle = `rgba(${r}, ${g}, 0, ${p.alpha})`;
            ctx.fill();
        });
        requestAnimationFrame(animateEmbers);
    }
    animateEmbers();

    window.addEventListener('resize', () => {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    });

    // 2. Intersection Observer for Scroll Animations & Typewriter
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');

                // Trigger Stat Bars
                entry.target.querySelectorAll('.stat-fill').forEach(stat => {
                    stat.style.width = stat.getAttribute('data-width');
                });

                // Trigger Typewriter Effect for intel text
                entry.target.querySelectorAll('.typing-anim').forEach(textEl => {
                    if (!textEl.hasAttribute('data-typed')) {
                        textEl.setAttribute('data-typed', 'true');
                        const fullText = textEl.getAttribute('data-text');
                        textEl.innerHTML = '';
                        let i = 0;
                        function type() {
                            if (i < fullText.length) {
                                textEl.innerHTML += fullText.charAt(i);
                                i++;
                                // Slight randomization for mechanical typewriter feel
                                setTimeout(type, Math.random() * 20 + 10); 
                            }
                        }
                        setTimeout(type, 400); // Wait for fade-in
                    }
                });

                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.1 });

    document.querySelectorAll('.fade-in-up').forEach(el => observer.observe(el));

    // 3. Web Audio API Engine for Console Feedback
    let audioCtx;
    function initAudio() {
        if (!audioCtx) {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        }
    }

    function playSching() {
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
    }

    function playHiss() {
        if (!audioCtx) return;
        const bufferSize = audioCtx.sampleRate * 0.5; // 0.5 seconds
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
    }

    // 4. Interactive Maintenance Tool Logic
    const btnSharpen = document.getElementById('btn-sharpen');
    const bladeStatus = document.getElementById('blade-status');
    const bladeGauge = document.getElementById('blade-gauge');
    const bladeWarning = document.getElementById('blade-warning');
    const cardBlade = document.getElementById('card-blade');

    btnSharpen.addEventListener('click', () => {
        initAudio();
        playSching();

        // Visual Updates
        cardBlade.classList.add('impact-shake');
        setTimeout(() => cardBlade.classList.remove('impact-shake'), 400);

        bladeStatus.textContent = "100% // RAZOR SHARP";
        bladeStatus.style.color = "white";

        bladeGauge.style.width = "100%";
        bladeGauge.classList.remove('critical');

        bladeWarning.textContent = "OPTIMAL";
        bladeWarning.className = "text-[#A88B5A] text-[10px] border border-[#A88B5A] px-1 font-bold";

        btnSharpen.textContent = "[ MAINTENANCE COMPLETE ]";
        btnSharpen.classList.add('bg-red-900', 'text-white');
    });

    const btnPressurize = document.getElementById('btn-pressurize');
    const gasStatus = document.getElementById('gas-status');
    const gasGauge = document.getElementById('gas-gauge');
    const gasWarning = document.getElementById('gas-warning');
    const cardGas = document.getElementById('card-gas');

    btnPressurize.addEventListener('click', () => {
        initAudio();
        playHiss();

        // Visual Updates
        cardGas.classList.add('impact-shake');
        setTimeout(() => cardGas.classList.remove('impact-shake'), 400);

        gasStatus.textContent = "350 PSI // MAXIMUM";
        gasStatus.style.color = "white";

        gasGauge.style.width = "100%";
        // Brass/Gold gradient for full pressure
        gasGauge.style.background = "repeating-linear-gradient(45deg, var(--brass), var(--brass) 10px, #8B6914 10px, #8B6914 20px)";
        gasGauge.style.boxShadow = "0 0 15px rgba(168,139,90,0.6)";

        gasWarning.textContent = "SEALED";
        gasWarning.className = "text-[#A88B5A] text-[10px] border border-[#A88B5A] px-1 font-bold";

        btnPressurize.textContent = "[ PRESSURE STABILIZED ]";
        btnPressurize.classList.add('bg-red-900', 'text-white');
    });
});
