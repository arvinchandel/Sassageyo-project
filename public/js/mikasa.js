document.addEventListener("DOMContentLoaded", () => {
  const eraSwitch = document.getElementById("eraSwitch");
  const body = document.body;
  const bladeSound = document.getElementById("blade-audio");
  const ackermanPanel = document.querySelector(".panel.ackerman");

  // Era Toggle Logic
  eraSwitch.addEventListener("change", (e) => {
    if (e.target.checked) {
      // Switch to Year 854 (Marley Arc)
      body.classList.add("era-854");
      document.querySelector("h1").innerText = "Mikasa (Year 854)";
      // You can also swap out the hero background image here to her black armor render
    } else {
      // Switch to Year 850 (Paradis Arc)
      body.classList.remove("era-854");
      document.querySelector("h1").innerText = "Mikasa Ackerman";
      // Swap back to the default background
    }
  });

  // Sound Effects on Hover (Ackerman Panel)
  ackermanPanel.addEventListener("mouseenter", () => {
    // Reset and play sound (wrapped in try/catch to prevent autoplay errors if no audio file exists yet)
    try {
      bladeSound.currentTime = 0;
      bladeSound.play();
    } catch (err) {
      console.log("Add audio file to play ODM gear sound.");
    }
  });

  // Ambient Heartbeat (Start on first click anywhere on page to bypass browser autoplay rules)
  document.body.addEventListener("click", () => {
    const heartbeat = document.getElementById("heartbeat-audio");
    if(heartbeat.paused) {
       heartbeat.volume = 0.2; // Keep it subtle
       heartbeat.play().catch(e => console.log("Waiting for audio source."));
    }
  }, { once: true });
});
