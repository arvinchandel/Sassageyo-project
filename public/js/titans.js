// Comprehensive Titan Database with Sketchfab API IDs
const titanDB = {
    founding: {
        name: "Founding Titan",
        threat: "OMEGA / APOCALYPTIC",
        height: "13m+",
        heightPercent: "20%", 
        holders: "Eren Yeager, Frieda Reiss, Uri Reiss, Karl Fritz, Ymir Fritz",
        desc: "The absolute pinnacle of Titan biology, connected to the 'Coordinate' where all Eldian paths intersect. It holds supreme dominion over the Subjects of Ymir, capable of rewriting genetic structures, altering memories, and commanding legions of Pure Titans. It is less a weapon of war and more a biological god. However, a vow renouncing war severely limits its use by royal bloodlines.",
        tacticalNote: "DIRECTIVE: CAPTURE ONLY. Engagement is strictly prohibited without overwhelming anti-titan artillery. If the subject makes contact with a Titan of Royal Blood, a global extinction event (The Rumbling) is highly probable. Do not engage in open combat.",
        image: "https://placehold.co/800x800/0a0a0c/a81010?text=CLASSIFIED:\nFOUNDING+TITAN",
        modelId: "0eefb3627ea3427ab5a5ba15eb938291", // Real Sketchfab ID: Eren Founding Titan
        stats: { power: "100", speed: "30", hard: "100", regen: "100" },
        abilities: [
            { name: "The Coordinate", desc: "Telepathic link to all Eldians across space and time. Can issue unbreakable commands." },
            { name: "Anatomy Alteration", desc: "Can change the biology of the Eldian race, providing immunity to diseases or sterilizing the population." },
            { name: "Titan Creation", desc: "Commands the Founder Ymir to mold massive structures and Wall Titans from the sands of the Paths." }
        ]
    },
    attack: {
        name: "Attack Titan",
        threat: "EXTREME / UNPREDICTABLE",
        height: "15m",
        heightPercent: "25%",
        holders: "Eren Yeager, Grisha Yeager, Eren Kruger",
        desc: "A vanguard unit that historically defies authority. It boasts incredible physical strength, stamina, and martial adaptability. Unlike other Titans that are bound to the past or to Marley's control, the Attack Titan's unique neural network allows it to receive memories from its future inheritors, making it a master of predetermined outcomes.",
        tacticalNote: "Subject is highly erratic. Shows extreme resistance to standard suppression tactics and mind-control. Do not attempt psychological warfare or predictive ambushes; subject operates on future knowledge and will counter-ambush.",
        image: "https://placehold.co/800x800/0a0a0c/a81010?text=VISUAL:\nATTACK+TITAN",
        modelId: "277992266a834961b56b97b400f36ddf", // Real Sketchfab ID: Realistic Attack Titan
        stats: { power: "85", speed: "80", hard: "75", regen: "85" },
        abilities: [
            { name: "Future Memory Inheritance", desc: "Transcends linear time. Receives glimpses of the future from subsequent holders, allowing for retroactive manipulation." },
            { name: "Berserk State", desc: "Can bypass physical limits through sheer willpower, burning its own biology to generate extreme heat and strength." },
            { name: "Combat Adaptability", desc: "Possesses a highly muscular, versatile humanoid frame ideal for complex martial arts and grappling." }
        ]
    },
    colossal: {
        name: "Colossal Titan",
        threat: "GOD OF DESTRUCTION",
        height: "60m",
        heightPercent: "100%",
        holders: "Armin Arlert, Bertholdt Hoover",
        desc: "A towering mountain of muscle and heat, standing at 60 meters. It serves as Marley's ultimate deterrent. Its initial transformation acts as a tactical nuclear weapon, instantly vaporizing everything in a multi-kilometer radius. Though incredibly slow, its sheer mass makes it immune to conventional artillery.",
        tacticalNote: "Deployment is an absolute last resort. Caloric burn is astronomically high, limiting transformation time. Target the nape immediately after a steam emission ceases, as the subject is entirely defenseless and immobile while venting.",
        image: "https://placehold.co/800x800/0a0a0c/a81010?text=VISUAL:\nCOLOSSAL+TITAN",
        modelId: "b83d1f1139944362a802bde676e0e87c", // Real Sketchfab ID: Colossal Titan
        stats: { power: "100", speed: "10", hard: "0", regen: "40" },
        abilities: [
            { name: "Explosive Transformation", desc: "User can precisely control the energy output of the shift, ranging from a strong wind to a devastating tactical nuke." },
            { name: "Steam Emission", desc: "Rapidly vaporizes its own muscle mass to emit superheated, flesh-melting steam to repel ODM gear attacks." },
            { name: "Unmatched Mass", desc: "Can crush reinforced 50m walls and entire city blocks simply by walking or kicking." }
        ]
    },
    armored: {
        name: "Armored Titan",
        threat: "HIGH / SIEGE CLASS",
        height: "15m",
        heightPercent: "25%",
        holders: "Reiner Braun",
        desc: "The Shield of Marley. Covered head-to-toe in hardened, bone-like armor plating capable of withstanding cannon fire, artillery, and standard bladed weapons. It serves as the primary battering ram for breaching fortified enemy positions, though the heavy plating significantly reduces its agility.",
        tacticalNote: "Optimal for spearheading frontline assaults. However, Mid-East Allied Anti-Titan Artillery (APFSDS rounds) can penetrate the plating. Exploit the unarmored joints (back of knees, armpits) if close-quarters combat is necessary.",
        image: "https://placehold.co/800x800/0a0a0c/a81010?text=VISUAL:\nARMORED+TITAN",
        modelId: "0581d327aefb4fc2bb5055b54fd44498", // Authentic Armored Titan ID
        stats: { power: "80", speed: "40", hard: "100", regen: "60" },
        abilities: [
            { name: "Subdermal Plating", desc: "Impervious to standard Paradis ODM gear blades and early-era cannon fire." },
            { name: "Kinetic Tackle", desc: "Utilizes its immense armored weight and a running start to smash through iron and stone gates." },
            { name: "Armor Shedding", desc: "Can selectively detach plates behind the knees and elbows to temporarily boost sprinting speed." }
        ]
    },
    female: {
        name: "Female Titan",
        threat: "HIGH / VERSATILE",
        height: "14m",
        heightPercent: "23%",
        holders: "Annie Leonhart",
        desc: "An incredibly versatile infiltration unit characterized by high mobility and endurance. Its greatest asset is biological mimicry—it can easily absorb and manifest the traits of other Titans by consuming parts of them. Combined with its agility, it is perfect for solo covert operations.",
        tacticalNote: "Exceptional at titan-control and martial combat. High risk of capture due to smaller size. If overwhelmed, subject will use an impenetrable selective crystallization to protect the human body inside the nape.",
        image: "https://placehold.co/800x800/0a0a0c/a81010?text=VISUAL:\nFEMALE+TITAN",
        modelId: "eea601c6eda24be4b5bf594317bd7675", // Updated: Verified active Female Titan ID
        stats: { power: "75", speed: "90", hard: "85", regen: "80" },
        abilities: [
            { name: "Selective Hardening", desc: "Can instantly crystalize localized body parts (fists, nape, shins) to shatter steel or protect itself." },
            { name: "Titan Attraction Scream", desc: "A piercing cry that draws hordes of Pure Titans to her location, often used as a distraction to escape." },
            { name: "Biological Mimicry", desc: "Highly receptive to ingesting spinal fluid from other Nine Titans to quickly gain their abilities." }
        ]
    },
    beast: {
        name: "Beast Titan",
        threat: "EXTREME / ARTILLERY",
        height: "17m",
        heightPercent: "28%",
        holders: "Zeke Yeager, Tom Ksaver",
        desc: "A unique Titan that takes on the physical characteristics of different animals depending on the user (currently a massive, elongated ape). Under Subject Z, it acts as devastating long-range artillery, using its incredibly long arms to wipe out fleets and battalions from miles away.",
        tacticalNote: "Subject is extremely vulnerable in close-quarters combat due to its top-heavy build. Must be kept at maximum range and paired with the Cart Titan for ammunition resupply. Keep strictly away from the Ackerman clan.",
        image: "https://placehold.co/800x800/0a0a0c/a81010?text=VISUAL:\nBEAST+TITAN",
        modelId: "6c13f989c02b42ca8fed17238e2990fd", // Authentic Beast Titan ID
        stats: { power: "95", speed: "35", hard: "50", regen: "60" },
        abilities: [
            { name: "Devastating Pitching", desc: "Throws crushed boulders like supersonic buckshot, annihilating human waves and airships." },
            { name: "Royal Control", desc: "Zeke's hidden royal blood allows him to turn Eldians into Titans via spinal fluid gas, and command them verbally." },
            { name: "Animal Manifestation", desc: "Takes a different animalistic form per generation (e.g., Ape, Ram, Crocodile) based on the user." }
        ]
    },
    jaw: {
        name: "Jaw Titan",
        threat: "HIGH / ASSAULT",
        height: "5m",
        heightPercent: "8%",
        holders: "Falco Grice, Porco Galliard, Ymir, Marcel Galliard",
        desc: "The smallest, fastest, and most agile of the Nine. It acts as an assassin and heavy-breacher. It possesses devastatingly powerful, hardened jaws and claws capable of crushing almost any material in the world, including the supposedly unbreakable crystal of the War Hammer.",
        tacticalNote: "Deploy strictly in urban or forested terrain where its unmatched vertical mobility can be utilized. Avoid open plains at all costs; the subject lacks armor and can be easily decimated by concentrated rifle fire.",
        image: "https://placehold.co/800x800/0a0a0c/a81010?text=VISUAL:\nJAW+TITAN",
        modelId: "70fbc11770e34ff5a615b2616b94cad0", // Authentic Jaw Titan ID
        stats: { power: "70", speed: "100", hard: "85", regen: "75" },
        abilities: [
            { name: "Crushing Jaws", desc: "Its facial structure and claws can bite through steel railways and Titan crystal enclosures effortlessly." },
            { name: "Extreme Agility", desc: "Small stature allows it to leap massive distances and hang from walls or trees like a predator." },
            { name: "Avian Manifestation", desc: "(Falco Grice anomaly) Ingesting Beast fluid allowed this generation to sprout wings and achieve sustained flight." }
        ]
    },
    cart: {
        name: "Cart Titan",
        threat: "MODERATE / SUPPORT",
        height: "4m",
        heightPercent: "6%",
        holders: "Pieck Finger",
        desc: "A quadrupedal Titan renowned for its phenomenal endurance and stamina. While lacking in raw hand-to-hand combat power, it can remain transformed for months at a time. It serves as Marley's primary beast of burden, scout, and mobile heavy weapons platform.",
        tacticalNote: "Combat utility is heavily reliant on the human 'Panzer Unit' escort mounting its back. Regenerative abilities are the weakest of the Nine. If the Panzer unit is destroyed, subject must immediately disengage.",
        image: "https://placehold.co/800x800/0a0a0c/a81010?text=VISUAL:\nCART+TITAN",
        modelId: "1561a97872244095af2491e7b8060255", // Authentic Cart Titan ID
        stats: { power: "40", speed: "85", hard: "20", regen: "95" },
        abilities: [
            { name: "Extreme Endurance", desc: "Can stay in Titan form for months on end without exhausting the human shifter inside." },
            { name: "Rapid Transformation", desc: "Can eject from the nape and shift into a brand new Titan body hundreds of times in a row without fatigue." },
            { name: "Panzer Unit Mount", desc: "Fitted with custom Marleyan machine gun turrets and anti-titan artillery cannons on its back." }
        ]
    },
    warhammer: {
        name: "War Hammer Titan",
        threat: "EXTREME / SPECIALIST",
        height: "15m",
        heightPercent: "25%",
        holders: "Eren Yeager, Lara Tybur",
        desc: "The ultimate weaponsmith. It can generate flexible, highly-durable hardened structures from the ground up to create massive weapons. Unlike all other Titans, the shifter is not housed in the nape, but hidden underground in an unbreakable crystal, connected to the Titan body by a fleshy tether.",
        tacticalNote: "Locate and sever the umbilical tether immediately; the Titan's nape is a decoy. Combat endurance is extremely low due to the massive stamina required to forge weapons. The shifter's crystal is vulnerable only to the Jaw Titan.",
        image: "https://placehold.co/800x800/0a0a0c/a81010?text=VISUAL:\nWAR+HAMMER+TITAN",
        modelId: "fc8460a251e443409990aa6f79e7c2e0", // Real Sketchfab ID: War Hammer Titan
        stats: { power: "95", speed: "50", hard: "100", regen: "30" },
        abilities: [
            { name: "Weapon Generation", desc: "Forges massive pikes, crossbows, broadswords, and its signature hammer from hardened white Titan flesh." },
            { name: "Remote Operation", desc: "The user controls the Titan via a cable while hidden safely in an underground crystal casing." },
            { name: "Structural Creation", desc: "Can spawn fields of massive, lethal spikes from the earth instantly to impale enemies from below." }
        ]
    }
};

// DOM Elements
const titanList = document.getElementById('titan-list');
const displayScreen = document.getElementById('display-screen');
const tImage = document.getElementById('t-image');
const sketchfabViewer = document.getElementById('sketchfab-viewer');

const dName = document.getElementById('t-name');
const dThreat = document.getElementById('t-threat');
const dHeightVal = document.getElementById('t-height-val');
const dHeightBar = document.getElementById('t-height-bar');
const dHolders = document.getElementById('t-holders');
const dDesc = document.getElementById('t-desc');
const dTactical = document.getElementById('t-tactical');
const dAbilities = document.getElementById('t-abilities');

// Stat DOM Elements
const sPowerVal = document.getElementById('stat-power-val');
const sPower = document.getElementById('stat-power');
const sSpeedVal = document.getElementById('stat-speed-val');
const sSpeed = document.getElementById('stat-speed');
const sHardVal = document.getElementById('stat-hard-val');
const sHard = document.getElementById('stat-hard');
const sRegenVal = document.getElementById('stat-regen-val');
const sRegen = document.getElementById('stat-regen');

let typingTimeout;

// Initialize Sidebar Buttons
function initSidebar() {
    const titanKeys = Object.keys(titanDB);
    titanKeys.forEach((key, index) => {
        const btn = document.createElement('button');
        btn.className = `titan-tab w-full text-left py-4 px-6 bg-[#141518] border-b border-gray-800 focus:outline-none ${index === 0 ? 'active' : ''}`;
        btn.innerHTML = `<span class="text-sm font-mono-custom opacity-50 mr-2">0${index + 1}</span> ${titanDB[key].name}`;

        btn.onclick = () => {
            document.querySelectorAll('.titan-tab').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            loadTitanData(key);
        };

        titanList.appendChild(btn);
    });
}

// Typewriter Effect for Tactical Assessment
function typeTacticalText(text) {
    clearTimeout(typingTimeout);
    dTactical.innerHTML = '';
    let i = 0;

    function typeWriter() {
        if (i < text.length) {
            dTactical.innerHTML += text.charAt(i);
            i++;
            typingTimeout = setTimeout(typeWriter, 15);
        } else {
            dTactical.innerHTML += '<span class="animate-pulse text-red-500">_</span>';
        }
    }
    typeWriter();
}

// Load Data to Screen
function loadTitanData(key) {
    const data = titanDB[key];

    // Trigger Fade Out
    displayScreen.classList.add('fading');
    clearTimeout(typingTimeout);

    setTimeout(() => {
        // Update Text Content
        dName.textContent = data.name;
        dThreat.textContent = `THREAT LEVEL: ${data.threat}`;
        dThreat.className = `font-mono-custom font-bold tracking-widest bg-opacity-20 inline-block px-3 py-1 ${data.threat.includes('EXTREME') || data.threat.includes('OMEGA') || data.threat.includes('GOD') ? 'text-red-500 bg-red-900 animate-pulse border border-red-500' : 'text-yellow-500 bg-yellow-900'}`;

        dHeightVal.textContent = data.height;
        dHeightBar.style.width = '0%'; // Reset
        dHolders.textContent = data.holders;
        dDesc.textContent = data.desc;

        // --- RESTORED: Update 2D Image ---
        tImage.src = data.image;

        // --- NEW: Load Sketchfab 3D Model API ---
        if(data.modelId) {
            // Autostart=1 triggers the 3D model to load without needing the user to click a play button
            sketchfabViewer.src = `https://sketchfab.com/models/${data.modelId}/embed?autostart=1&ui_theme=dark&dnt=1`;
        } else {
            sketchfabViewer.src = "";
        }

        // Reset Stat Bars
        sPower.style.width = '0%';
        sSpeed.style.width = '0%';
        sHard.style.width = '0%';
        sRegen.style.width = '0%';

        // Update Abilities
        dAbilities.innerHTML = '';
        data.abilities.forEach(ability => {
            const card = document.createElement('div');
            card.className = 'bg-[#141518] border border-gray-800 p-4 border-t-2 border-t-red-800 hover:bg-[#1a1c22] transition shadow-lg';
            card.innerHTML = `
                <h4 class="font-mono-custom text-red-500 font-bold mb-2 text-sm">${ability.name}</h4>
                <p class="text-xs text-gray-400 font-sans leading-relaxed">${ability.desc}</p>
            `;
            dAbilities.appendChild(card);
        });

        // Trigger Fade In
        displayScreen.classList.remove('fading');

        // Animate Bars and Typewriter
        setTimeout(() => {
            dHeightBar.style.width = data.heightPercent;

            sPowerVal.textContent = data.stats.power + "%";
            sPower.style.width = data.stats.power + "%";

            sSpeedVal.textContent = data.stats.speed + "%";
            sSpeed.style.width = data.stats.speed + "%";

            sHardVal.textContent = data.stats.hard + "%";
            sHard.style.width = data.stats.hard + "%";

            sRegenVal.textContent = data.stats.regen + "%";
            sRegen.style.width = data.stats.regen + "%";

            typeTacticalText(data.tacticalNote);
        }, 100);

    }, 300);
}

// Run on Load
document.addEventListener('DOMContentLoaded', () => {
    initSidebar();
    loadTitanData('founding'); 
});
