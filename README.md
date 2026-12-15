# Attack on Titan — Shinzou wo Sasageyo

An interactive **Attack on Titan (Shingeki no Kyojin)** fan web application built with **React**, **Vite**, **React Router**, **Three.js**, **GSAP**, and **Tailwind CSS**.

## Features & Routes

| Route | View | Highlights |
| :--- | :--- | :--- |
| `/` | Home | Hero landing page, lore overview, 104th Training Corps cards, Marleyan Intelligence decrypt reveal, Paradis dossier |
| `/lore` | Paradis Archives | Tabbed military dossiers (ODM Gear, Tactical Geography, Military Regiments, Advanced Arsenal) with Sketchfab 3D embeds |
| `/gallery` | The Archives | Grayscale-to-color masonry manga & artwork gallery |
| `/titans` | The Nine Titans | Interactive Marleyan Titan Biology database with attribute telemetry and live Sketchfab 3D model viewer |
| `/eren` | Eren Yeager | Character dossier, Titan-shift hover portrait, redacted intel, scroll-animated stats, and Rumbling broadcast terminal |
| `/mikasa` | Mikasa Ackerman | Era toggle (`Year 850` / `Year 854`), Ackerman awakening & Azumabito lore panels, optional audio hooks |
| `/levi` | Levi Ackerman | Canvas ember particles, typewriter intel dossier, Web Audio API blade & gas maintenance console |
| `/basement` | The Basement | Polaroid flip photo, Grisha Yeager's three readable journals, Year 832 diary spread, serum vials, and world map |
| `/zeke` | Zeke Yeager | Marley Public Security terminal boot sequence, Beast Titan dossier, Warrior Unit roster, and Project Euthanization intel |
| `/genesis` | The Paths (`/genesis`) | Interactive 3D Coordinate tree, Ymir state machine, memory orbs, Hallucigenia, and Web Audio ambience |
| `/maps` | Global Command | 3D orbital globe with custom shaders, Biometrics mode, Memory Shards, and Rumbling simulation |
| `/paradis-map` | Paradis Tactical Map | 3D concentric walls, radar sweep, layer toggles, DEFCON 1 mode, and district nodes |
| `/marley-map` | Marley Command | 3D coastal radar, Zeppelins & Dreadnought patrols, Titan Rain, Eldian heatmap, and local Tactical A.I. terminal |
| `/odm-training` | ODM VR Simulation | First/third-person Three.js ODM grapple & Titan combat engine |

*(Legacy `*.html` paths such as `/lore.html`, `/eren.html`, and `/maps.html` automatically redirect to their React routes.)*

## Project Structure

```text
Sassageyo-project/
├── index.html                  # Vite SPA entry point (Tailwind CDN & Google Fonts)
├── package.json                # Dependencies & scripts
├── vite.config.js              # Vite configuration
├── README.md
├── public/
│   └── images/                 # Static artwork, character cards, and lore assets
└── src/
    ├── main.jsx                # React root & BrowserRouter mount
    ├── App.jsx                 # Route definitions and scroll management
    ├── hooks/
    │   └── usePageTitle.js     # Per-route document title hook
    ├── pages/                  # React page components (14 routes)
    ├── scripts/                # Modular Three.js + GSAP scene engines with cleanup
    └── styles/                 # Scoped per-page CSS stylesheets
```

## Getting Started

### Prerequisites

- **Node.js** (v18+ recommended) and **npm**

### Install & Run

```bash
npm install
npm run dev
```

### Production Build & Preview

```bash
npm run build
npm run preview
```

## Disclaimer

This is a fanpage web project made by Pratap. Copyright to the underlying series content and artwork lies with the official creators, publishers, and original artists.
