const journalData = {
    1: {
        title: "File 1: The Blimp and the River",
        content: `
            <p>My name is Grisha Yeager. To whoever finds this, you must understand the sin I committed before I even knew the cruelty of this world.</p>
            <p>It was the day the blimp flew over Liberio. I took my little sister, Faye, beyond the internment zone. We just wanted to look at the sky. We didn't have armbands. We didn't have passes.</p>
            <p>The Marleyan officers found us. One beat me. The other... took Faye. They said they were taking her home. They fed her to the dogs.</p>
            <p>That was the day I realized the truth. We Eldians are trapped in a cage, treated worse than animals. The anger in me was born on that riverbank.</p>
        `
    },
    2: {
        title: "File 2: The Owl and The Betrayal",
        content: `
            <p>We formed the Eldian Restorationists. We swore to tear down Marley and restore the Eldian Empire to its former glory. We were led by a shadowy figure known only as 'The Owl.'</p>
            <p>I married Dina Fritz, a woman of royal blood. We had a son, Zeke. We pushed our ideology onto him. We demanded he become our weapon, our salvation.</p>
            <p>We were fools. We placed the burden of the world onto a child's shoulders. To save himself, and his grandparents, Zeke turned us in to the Marleyan Public Security authorities.</p>
            <p>We were sent to Paradis. Turned into Pure Titans. Dina... Dina was transformed before my eyes. But The Owl saved me. His name was Eren Kruger. He possessed the Attack Titan, and he entrusted it to me.</p>
        `
    },
    3: {
        title: "File 3: The King of the Walls",
        content: `
            <p>I have made it inside the walls. I have found a new life, a new wife, Carla, and another son. I named him Eren, after the man who saved me.</p>
            <p>But the mission remains. The King of the Walls is a coward. He wiped the memories of the people here. They think they are the last humans on earth. They are cattle, waiting to be slaughtered when Marley eventually comes for the resources of this island.</p>
            <p>I must find the Reiss family. I must steal the Founding Titan from them before the armor breaks the walls. If I fail, Eldia has no future.</p>
            <p>Eren... if you are reading this... you must use this power. You must fight. If you don't fight, you can't win.</p>
        `
    }
};

const readingPane = document.getElementById('reading-pane');
const journalTitle = document.getElementById('journal-title');
const journalContent = document.getElementById('journal-content');
const books = [document.getElementById('book-1'), document.getElementById('book-2'), document.getElementById('book-3')];

function openJournal(id) {
    books.forEach(book => book.classList.remove('active'));
    document.getElementById('book-' + id).classList.add('active');

    journalTitle.innerHTML = journalData[id].title;
    journalContent.innerHTML = journalData[id].content;

    readingPane.classList.add('visible');
    readingPane.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function closeJournal() {
    readingPane.classList.remove('visible');
    books.forEach(book => book.classList.remove('active'));
}
