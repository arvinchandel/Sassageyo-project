// Navbar Scroll Effect
window.addEventListener('scroll', function() {
    const navbar = document.getElementById('navbar');

    if (window.scrollY > 50) {
        navbar.style.backgroundColor = '#ffffff';
        navbar.style.borderBottom = '3px solid #111111';
    } else {
        navbar.style.backgroundColor = 'transparent';
        navbar.style.borderBottom = '3px solid transparent';
    }
});

// Classified Intel Decryption Logic
document.getElementById('unlock-btn').addEventListener('click', function() {
    const content = document.getElementById('intel-content');
    const folder = document.getElementById('intel-folder');

    // 1. Hide the button
    this.style.display = 'none';

    // 2. Change the folder text to show access is granted
    folder.querySelector('h2').textContent = "File Decrypted";
    folder.querySelector('p').textContent = "ACCESS GRANTED - DISPLAYING INTEL";
    folder.classList.replace('border-red-800', 'border-gray-700');
    folder.classList.replace('shadow-[12px_12px_0px_#8B0000]', 'shadow-none');

    // 3. Show the secret content with a fade-in/slide-up animation
    content.classList.remove('hidden');

    // We use a tiny timeout to allow the browser to register the 'display: block' 
    // before we trigger the opacity transition
    setTimeout(() => {
        content.classList.remove('opacity-0', 'translate-y-8');
        content.classList.add('opacity-100', 'translate-y-0');
    }, 50);
});
