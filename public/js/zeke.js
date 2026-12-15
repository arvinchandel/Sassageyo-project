// Terminal Boot-up Text Effect
document.addEventListener("DOMContentLoaded", () => {
    const bootText = document.getElementById('boot-text');
    const messages = [
        "> INITIALIZING SECURE CONNECTION...",
        "> BYPASSING PARADIS FIREWALL...",
        "> ACCESSING MARLEYAN PUBLIC SECURITY RECORDS...",
        "> DECRYPTING FILE: YEAGER, ZEKE...",
        "> FILE LOADED. PROCEED WITH CAUTION."
    ];

    let msgIndex = 0;
    let charIndex = 0;

    function typeLine() {
        if (msgIndex < messages.length) {
            if (charIndex < messages[msgIndex].length) {
                bootText.innerHTML += messages[msgIndex].charAt(charIndex);
                charIndex++;
                setTimeout(typeLine, Math.random() * 20 + 10);
            } else {
                bootText.innerHTML += "<br>";
                msgIndex++;
                charIndex = 0;
                setTimeout(typeLine, 300); // Pause between lines
            }
        } else {
            bootText.innerHTML += "<span class='animate-pulse'>_</span>";
        }
    }

    setTimeout(typeLine, 500);
});
