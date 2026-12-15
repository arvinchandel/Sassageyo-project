document.addEventListener("DOMContentLoaded", () => {
    // Intersection Observer for Cinematic Scroll
    const observerOptions = {
        threshold: 0.1,
        rootMargin: "0px 0px -50px 0px"
    };

    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');

                // If the element has stats, animate the bars
                const statFills = entry.target.querySelectorAll('.stat-fill');
                statFills.forEach(stat => {
                    stat.style.width = stat.getAttribute('data-width');
                });

                observer.unobserve(entry.target);
            }
        });
    }, observerOptions);

    document.querySelectorAll('.fade-in-up').forEach(el => {
        observer.observe(el);
    });

    // --- TERMINAL TYPEWRITER LOGIC ---
    const decryptBtn = document.getElementById('decrypt-btn');
    const typingText = document.getElementById('typing-text');
    const cursor = document.getElementById('cursor');

    const transmission = `"Hear me, all Subjects of Ymir. My name is Eren Yeager. I now use the Founding Titan's power to address all of Ymir's subjects. The hardening of all the walls present on Paradis has come undone, and all titans entrapped within them have started marching. My objective is to protect the people of Paradis, the place where I was born and raised. However, the world desires the extinction of the people of Paradis. I reject this desire. The Titans of the Walls will trample and rumble all the lands beyond this island... Until the lives there... are eliminated from this world."`;

    decryptBtn.addEventListener('click', () => {
        // Hide button, show cursor
        decryptBtn.style.display = 'none';
        cursor.classList.remove('hidden');
        typingText.innerHTML = '';

        let i = 0;
        // Randomize typing speed slightly for realism (between 20ms and 60ms)
        function typeWriter() {
            if (i < transmission.length) {
                typingText.innerHTML += transmission.charAt(i);
                i++;
                let speed = Math.floor(Math.random() * 40) + 20; 

                // Add longer pauses at periods and commas
                if (transmission.charAt(i-1) === '.') speed += 400;
                if (transmission.charAt(i-1) === ',') speed += 200;

                setTimeout(typeWriter, speed);
            } else {
                // Keep cursor blinking at the end
                cursor.classList.add('animate-pulse');
            }
        }

        // Start typing
        typeWriter();
    });
});
