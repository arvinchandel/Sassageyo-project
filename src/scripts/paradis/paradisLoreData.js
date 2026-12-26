// Canonical Attack on Titan Paradis Island geography, concentric wall telemetry,
// district coordinates, and tactical recon dossier entries.
// Scale: 1 world unit ≈ 3.1 km (480 km -> 155, 380 km -> 122, 250 km -> 80)

export const WALL_MARIA_R = 155;
export const WALL_ROSE_R = 122;
export const WALL_SINA_R = 80;
export const WALL_HEIGHT = 14; // ~50m canon Titan-hardened limestone height
export const TERRAIN_SPAN = 780;
export const ISLAND_COAST_RADIUS = 250;

export const QUALITY_PRESETS = {
  ULTRA: {
    key: 'ULTRA',
    label: 'ULTRA',
    terrainGrid: 256,
    shadowMapSize: 2048,
    textureSize: 1024,
    maxDpr: 1.5,
    bloom: true,
    houseScale: 1.0,
    treeScale: 1.0,
    emberCount: 850,
    wallSegments: 192,
  },
  BALANCED: {
    key: 'BALANCED',
    label: 'BALANCED',
    terrainGrid: 192,
    shadowMapSize: 1024,
    textureSize: 512,
    maxDpr: 1.25,
    bloom: true,
    houseScale: 0.78,
    treeScale: 0.75,
    emberCount: 550,
    wallSegments: 160,
  },
  LITE: {
    key: 'LITE',
    label: 'LITE',
    terrainGrid: 128,
    shadowMapSize: 512,
    textureSize: 512,
    maxDpr: 1.15,
    bloom: false,
    houseScale: 0.45,
    treeScale: 0.45,
    emberCount: 280,
    wallSegments: 112,
  },
};

export const WALL_RINGS = [
  { id: 'maria', name: 'Wall Maria', radiusKm: 480, radius: WALL_MARIA_R, trackColor: 0xff4d3d, label: 'WALL MARIA (480km)' },
  { id: 'rose', name: 'Wall Rose', radiusKm: 380, radius: WALL_ROSE_R, trackColor: 0x38bdf8, label: 'WALL ROSE (380km)' },
  { id: 'sina', name: 'Wall Sina', radiusKm: 250, radius: WALL_SINA_R, trackColor: 0xfacc15, label: 'WALL SINA (250km)' },
];

// All protruding semicircular gatehouse districts & urban settlements
export const WALL_DISTRICTS = [
  // Wall Maria (480 km) — South & West bait towns + North/East unnamed perimeter bastions
  { id: 'shiganshina', name: 'Shiganshina District', wall: 'Wall Maria', x: 0, z: WALL_MARIA_R + 5.5, bastion: true, houses: 165, radius: 11.2, priority: 'primary' },
  { id: 'quinta', name: 'Quinta District', wall: 'Wall Maria', x: -(WALL_MARIA_R + 5.5), z: 0, bastion: true, houses: 108, radius: 9.8, priority: 'secondary' },
  { id: 'maria_north_bastion', name: 'North Maria Gate', wall: 'Wall Maria', x: 0, z: -(WALL_MARIA_R + 5.5), bastion: true, houses: 28, radius: 6.8, unnamed: true },
  { id: 'maria_east_bastion', name: 'East Maria Gate', wall: 'Wall Maria', x: WALL_MARIA_R + 5.5, z: 0, bastion: true, houses: 28, radius: 6.8, unnamed: true },

  // Wall Rose (380 km)
  { id: 'utopia', name: 'Utopia District', wall: 'Wall Rose', x: 0, z: -(WALL_ROSE_R + 5.5), bastion: true, houses: 106, radius: 9.8, priority: 'secondary' },
  { id: 'karanese', name: 'Karanese District', wall: 'Wall Rose', x: WALL_ROSE_R + 5.5, z: 0, bastion: true, houses: 125, radius: 10.2, priority: 'primary' },
  { id: 'trost', name: 'Trost District', wall: 'Wall Rose', x: 0, z: WALL_ROSE_R + 5.5, bastion: true, houses: 175, radius: 11.6, priority: 'primary' },
  { id: 'krolva', name: 'Krolva District', wall: 'Wall Rose', x: -(WALL_ROSE_R + 5.5), z: 0, bastion: true, houses: 108, radius: 9.8, priority: 'secondary' },

  // Wall Sina (250 km)
  { id: 'orvud', name: 'Orvud District', wall: 'Wall Sina', x: 0, z: -(WALL_SINA_R + 5.5), bastion: true, houses: 110, radius: 9.8, priority: 'primary' },
  { id: 'stohess', name: 'Stohess District', wall: 'Wall Sina', x: WALL_SINA_R + 5.5, z: 0, bastion: true, houses: 145, radius: 10.8, priority: 'primary' },
  { id: 'ehrmich', name: 'Ehrmich District', wall: 'Wall Sina', x: 0, z: WALL_SINA_R + 5.5, bastion: true, houses: 120, radius: 10.0, priority: 'secondary' },
  { id: 'yarckel', name: 'Yarckel District', wall: 'Wall Sina', x: -(WALL_SINA_R + 5.5), z: 0, bastion: true, houses: 108, radius: 9.8, priority: 'secondary' },

  // Capital interior (packed across concentric terraced rings filling inside Wall Sina)
  { id: 'mitras', name: 'Mitras Capital', wall: 'Wall Sina Interior', x: 0, z: 0, bastion: false, houses: 780, radius: 68, priority: 'primary' },
];

export const TERRAIN_FLATTEN_SPOTS = [
  { fx: 0, fz: 0, r: 30 },
  { fx: 0, fz: WALL_MARIA_R, r: 22 },
  { fx: -WALL_MARIA_R, fz: 0, r: 18 },
  { fx: WALL_MARIA_R, fz: 0, r: 16 },
  { fx: 0, fz: -WALL_MARIA_R, r: 22 },
  { fx: 0, fz: WALL_ROSE_R, r: 20 },
  { fx: WALL_ROSE_R, fz: 0, r: 18 },
  { fx: -WALL_ROSE_R, fz: 0, r: 18 },
  { fx: 0, fz: -WALL_ROSE_R, r: 18 },
  { fx: WALL_SINA_R, fz: 0, r: 18 },
  { fx: -WALL_SINA_R, fz: 0, r: 18 },
  { fx: 0, fz: WALL_SINA_R, r: 18 },
  { fx: 0, fz: -WALL_SINA_R, r: 18 },
  { fx: 0, fz: 240, r: 16 },
  { fx: -45, fz: 88, r: 14 },
  { fx: 55, fz: 96, r: 14 },
  { fx: -78, fz: 114, r: 13 },
];

// Clickable tactical intel nodes preserving full canon Attack on Titan spellings & lore
export const PARADIS_INTEL_NODES = [
  {
    id: 'mitras',
    name: 'Mitras Capital',
    wall: 'Center of Wall Sina',
    status: 'ROYAL CAPITAL // SECURE',
    casualties: 'Minimal',
    color: 0xfacc15,
    x: 0,
    z: 0,
    size: 4.4,
    tier: 'primary',
    desc: 'Seat of the Royal Government inside innermost Wall Sina. Features the domed royal palace precinct, ceremonial avenues lined with cherry blossoms, and dense terraced European stone districts.',
  },
  {
    id: 'chapel',
    name: 'Reiss Underground Chapel',
    wall: 'North of Mitras (Wall Sina)',
    status: 'COLLAPSED // RESTRICTED',
    casualties: 'Reiss Family',
    color: 0xc084fc,
    x: -14,
    z: -28,
    size: 2.8,
    tier: 'secondary',
    desc: 'Subterranean glowing ice-crystal cavern beneath the Reiss family estate chapel north of Mitras, where Founding Titan inheritance ceremonies occurred for over a century.',
  },
  {
    id: 'orvud',
    name: 'Orvud District',
    wall: 'North Wall Sina',
    status: 'SECURED / CRATERED',
    casualties: 'Minimal',
    color: 0xfacc15,
    x: 0,
    z: -WALL_SINA_R - 4,
    size: 3.2,
    tier: 'primary',
    desc: "Northern garrison of Wall Sina bordering frigid alpine foothills. Site where the Survey Corps and Historia Reiss intercepted and destroyed Rod Reiss's 120-meter Abnormal Titan.",
  },
  {
    id: 'stohess',
    name: 'Stohess District',
    wall: 'East Wall Sina',
    status: 'WALL TITAN EXPOSED',
    casualties: 'Heavy Civilian',
    color: 0xffaa00,
    x: WALL_SINA_R + 4,
    z: 0,
    size: 3.5,
    tier: 'primary',
    desc: 'Eastern Wall Sina hub patrolled heavily by the Military Police Brigade. Site of the Survey Corps ambush that captured Annie Leonhart (Female Titan), exposing a dormant Wall Titan face.',
  },
  {
    id: 'ehrmich',
    name: 'Ehrmich District',
    wall: 'South Wall Sina',
    status: 'REFUGEE LOGISTICS HUB',
    casualties: 'Moderate',
    color: 0xfacc15,
    x: 0,
    z: WALL_SINA_R + 4,
    size: 2.8,
    tier: 'secondary',
    desc: 'Southern gateway of Wall Sina controlling river canal and highway transit from Wall Rose; heavily congested with evacuees after the Fall of Wall Maria.',
  },
  {
    id: 'yarckel',
    name: 'Yarckel District',
    wall: 'West Wall Sina',
    status: 'ACTIVE // COMMERCIAL',
    casualties: 'None',
    color: 0xfacc15,
    x: -(WALL_SINA_R + 4),
    z: 0,
    size: 2.7,
    tier: 'secondary',
    desc: 'Western Sina commercial bastion regulating interior commerce, grain distribution, and courier routes between Mitras and western Wall Rose.',
  },
  {
    id: 'utopia',
    name: 'Utopia District',
    wall: 'North Wall Rose',
    status: 'ACTIVE GARRISON',
    casualties: 'None',
    color: 0x38bdf8,
    x: 0,
    z: -(WALL_ROSE_R + 4),
    size: 2.8,
    tier: 'secondary',
    desc: 'Northern perimeter town of Wall Rose entrenched along rocky alpine slopes facing the jagged mountain divide.',
  },
  {
    id: 'karanese',
    name: 'Karanese District',
    wall: 'East Wall Rose',
    status: 'EXPEDITION GATE',
    casualties: 'Moderate',
    color: 0x22c55e,
    x: WALL_ROSE_R + 4,
    z: 0,
    size: 3.1,
    tier: 'primary',
    desc: 'Eastern Wall Rose gatehouse serving as Commander Erwin Smith’s launch staging point for the 57th Exterior Scouting Formation toward Shiganshina.',
  },
  {
    id: 'trost',
    name: 'Trost District',
    wall: 'South Wall Rose',
    status: 'GATE SEALED',
    casualties: '207 (Military)',
    color: 0x38bdf8,
    x: 0,
    z: WALL_ROSE_R + 4,
    size: 3.8,
    tier: 'primary',
    desc: "Southern protruding bastion of Wall Rose. Site of humanity's first decisive victory against the Titans when Eren Yeager carried a massive boulder to seal the breached outer gate.",
  },
  {
    id: 'krolva',
    name: 'Krolva District',
    wall: 'West Wall Rose',
    status: 'INDUSTRIAL SECTOR',
    casualties: 'None',
    color: 0x38bdf8,
    x: -(WALL_ROSE_R + 4),
    z: 0,
    size: 2.7,
    tier: 'secondary',
    desc: 'Western industrial and wagon-supply town of Wall Rose supporting Garrison artillery fabrication and western frontier patrols.',
  },
  {
    id: 'shiganshina',
    name: 'Shiganshina District',
    wall: 'South Wall Maria',
    status: 'BREACHED / RECOVERED',
    casualties: '250,000+',
    color: 0xff2a2a,
    x: 0,
    z: WALL_MARIA_R + 4,
    size: 4.1,
    tier: 'primary',
    desc: 'Outlying southern bait town of Wall Maria and hometown of Eren Yeager, Mikasa Ackerman, and Armin Arlert. Shattered by the Colossal and Armored Titans in Year 845; retaken in the Battle of Shiganshina.',
  },
  {
    id: 'basement',
    name: 'Yeager Residence (Basement)',
    wall: 'Shiganshina West Canal',
    status: 'TRUTH UNCOVERED',
    casualties: 'N/A',
    color: 0xfacc15,
    x: -11,
    z: WALL_MARIA_R + 8,
    size: 2.4,
    tier: 'secondary',
    desc: "Ruins of Dr. Grisha Yeager's home along Shiganshina's west canal. Its locked subterranean basement concealed the photograph and three notebooks revealing Marley and the outside world.",
  },
  {
    id: 'quinta',
    name: 'Quinta District',
    wall: 'West Wall Maria',
    status: 'EVACUATED / FALLEN',
    casualties: 'Mass Evacuation',
    color: 0xff4d3d,
    x: -(WALL_MARIA_R + 4),
    z: 0,
    size: 3.0,
    tier: 'secondary',
    desc: 'Western outlying bastion of Wall Maria forced to evacuate inward following the Year 845 breach; later reclaimed as the Survey Corps secured the outer perimeter.',
  },
  {
    id: 'scout_hq',
    name: 'Scout Regiment HQ',
    wall: 'Between Wall Sina & Rose',
    status: 'OPERATIONAL',
    casualties: 'High Turnover',
    color: 0x22c55e,
    x: -45,
    z: 88,
    size: 2.7,
    tier: 'primary',
    desc: 'Fortified medieval stone castle quartering the Survey Corps and Old Levi Squad on the rolling plains between Wall Sina and Wall Rose.',
  },
  {
    id: 'historias_farm',
    name: "Historia's Orphanage",
    wall: 'East-SE Wall Rose Plains',
    status: 'ACTIVE SANCTUARY',
    casualties: 'None',
    color: 0x4ade80,
    x: 55,
    z: 96,
    size: 2.6,
    tier: 'secondary',
    desc: 'Agricultural ranch sanctuary funded by Queen Historia Reiss across the fertile pastureland rings between Wall Sina and Wall Rose.',
  },
  {
    id: 'utgard',
    name: 'Utgard Castle',
    wall: 'Interior Wall Maria (SW)',
    status: 'RUINED KEEP',
    casualties: 'Nanaba, Gelgar',
    color: 0x9ca3af,
    x: -78,
    z: 114,
    size: 2.8,
    tier: 'primary',
    desc: 'Crumbling stone frontier watchtower between Wall Maria and Wall Rose where Survey Corps veterans held off nocturnal Pure Titans alongside 104th Training Corps recruits.',
  },
  {
    id: 'giant_trees',
    name: 'Forest of Giant Trees',
    wall: 'SE Exterior Shiganshina Approach',
    status: 'WILDERNESS // ODM ZONE',
    casualties: 'Levi Squad',
    color: 0x22c55e,
    x: -102,
    z: 178,
    size: 3.4,
    tier: 'primary',
    desc: 'Dense stand of ~80-meter ancient colossal redwood-like trees outside Wall Maria—premier ambush terrain enabling vertical 3D Maneuver Gear interception.',
  },
  {
    id: 'ragako',
    name: 'Ragako Village',
    wall: 'Southern Wall Rose Sector',
    status: 'ABANDONED // CONTAMINATED',
    casualties: 'Entire Village',
    color: 0xf97316,
    x: 58,
    z: 136,
    size: 2.3,
    tier: 'secondary',
    desc: 'Small agricultural hamlet inside southern Wall Rose whose inhabitants were transformed by Zeke Yeager’s spinal-fluid gas attack.',
  },
  {
    id: 'dauper',
    name: 'Dauper Village',
    wall: 'Southern Wall Rose Mountains',
    status: 'EVACUATED',
    casualties: 'Minimal',
    color: 0x38bdf8,
    x: -44,
    z: 136,
    size: 2.3,
    tier: 'secondary',
    desc: 'Isolated forest hunting village tucked inside the southern Wall Rose border—home to Sasha Braus.',
  },
  {
    id: 'training_corps',
    name: '104th Training Corps',
    wall: 'Southern Wall Rose Barracks',
    status: 'MILITARY ACADEMY',
    casualties: 'N/A',
    color: 0x38bdf8,
    x: 28,
    z: 134,
    size: 2.3,
    tier: 'secondary',
    desc: 'Southern Division cadet training compound where the 104th Cadet Corps mastered vertical ODM rigging, blade combat, and Titan weak-spot drills.',
  },
  {
    id: 'execution_platform',
    name: 'Paradis Harbor',
    wall: 'Southern Coastline',
    status: 'MARLEY PORT / SECURED',
    casualties: 'Thousands of Eldians',
    color: 0xf97316,
    x: 0,
    z: 240,
    size: 3.0,
    tier: 'primary',
    desc: 'Towering southern coastal concrete pier ("The Wall") where Marleyan ships disembarked Eldian Restorationists to inject Pure Titan serum and release them toward Wall Maria.',
  },
  {
    id: 'marley',
    name: 'Marley Mainland',
    wall: 'Across The Ocean',
    status: 'HOSTILE SUPERPOWER',
    casualties: 'Classified',
    color: 0x38bdf8,
    x: -360,
    z: 240,
    size: 22,
    tier: 'primary',
    desc: 'The western continent across the sea. Click node to jump orbital uplink directly to Marley Continental Command.',
  },
];

// Deterministic math utilities shared by placeholder sampler & Web Worker
export function hash2D(x, z) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

export function noise2D(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2D(ix, iz);
  const b = hash2D(ix + 1, iz);
  const c = hash2D(ix, iz + 1);
  const d = hash2D(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export function fbm2D(x, z, octaves = 4) {
  let v = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    v += amp * noise2D(x * freq, z * freq);
    freq *= 2.04;
    amp *= 0.5;
  }
  return v;
}

export function ridgedFbm2D(x, z, octaves = 4) {
  let sum = 0;
  let amp = 0.52;
  let freq = 1.0;
  let weight = 1.0;
  for (let i = 0; i < octaves; i++) {
    const n = noise2D(x * freq, z * freq);
    let signal = 1.0 - Math.abs(n * 2.0 - 1.0);
    signal *= signal * weight;
    weight = Math.max(0.0, Math.min(1.0, signal * 1.8));
    sum += signal * amp;
    freq *= 2.07;
    amp *= 0.48;
  }
  return sum;
}

export function smoothstepJS(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

export function getRiverCenterX(z) {
  // Smooth canal & river spline curving past Mitras eastern moat (+26) and flowing straight
  // through the water-gate arches of Orvud (-80), Ehrmich (+80), Trost (+122), and Shiganshina (+155)
  const g = (center, width) => Math.exp(-Math.pow((z - center) / width, 2));
  return (
    -9.0 * g(-118, 17) +
    11.0 * g(-42, 16) +
    26.0 * g(0, 19) -
    10.5 * g(42, 15) +
    8.5 * g(101, 10) -
    7.5 * g(139, 8.5) +
    11.5 * g(196, 20)
  );
}

export function sampleParadisBaseHeight(x, z) {
  const distFromCenter = Math.hypot(x, z);
  const ang = Math.atan2(z, x);

  const peninsulaNose = Math.exp(-Math.pow(x / 54, 2)) * (z > 120 ? 34 : 0);
  // Broad northern alpine headland spanning NW -> N -> NE behind Wall Maria for multi-tier snowy peaks
  const northHeadland = Math.exp(-Math.pow(x / 275, 2)) * (z < -105 ? 108 : 0);
  const nwWing = Math.exp(-Math.pow((x + 175) / 110, 2)) * (z < -95 ? 42 : 0);
  const neWing = Math.exp(-Math.pow((x - 175) / 110, 2)) * (z < -95 ? 42 : 0);
  const coastEdge =
    ISLAND_COAST_RADIUS +
    peninsulaNose +
    northHeadland +
    nwWing +
    neWing +
    Math.sin(ang * 3 + 0.5) * 18 +
    Math.cos(ang * 5 - 0.8) * 10 +
    (fbm2D(x * 0.012 + 3.1, z * 0.012 + 1.4) - 0.5) * 26;

  const coastMask = 1 - smoothstepJS(coastEdge - 30, coastEdge + 12, distFromCenter);
  if (coastMask <= 0.001) return -4.8;

  // Flat interior Mitras basin & gently terraced farmland rings between Sina/Rose/Maria
  const plateau = 4.6 + (1 - smoothstepJS(65, 118, distFromCenter)) * 2.2;
  const hills = (fbm2D(x * 0.013 + 5.2, z * 0.013 + 2.7) - 0.35) * 9.5;

  // Towering Multi-Tier Jagged Northern Mountain Divide (front foothills + sweeping high snow massif behind Wall Maria)
  const northWeight = smoothstepJS(-145, -212, z);
  const farBackMassif = smoothstepJS(-205, -285, z);
  const westWeight = smoothstepJS(-165, -245, x) * smoothstepJS(35, -155, z);
  const eastWeight = smoothstepJS(165, 248, x) * smoothstepJS(25, -155, z);
  const alpineZone = Math.min(1.42, northWeight + farBackMassif * 0.42 + westWeight * 0.72 + eastWeight * 0.68);
  const ridgedMain = ridgedFbm2D(x * 0.012 + 11.4, z * 0.012 + 6.8, 5);
  const ridgedBack = ridgedFbm2D(x * 0.0095 - 7.3, z * 0.0095 - 3.6, 5);
  const ridgedSpurs = ridgedFbm2D(x * 0.028 - 4.2, z * 0.028 + 9.1, 3);
  const alpineHeight =
    (ridgedMain * 88 + ridgedBack * 44 * farBackMassif + ridgedSpurs * 24) * alpineZone;

  // Main River Valley north -> south from interior mountains through Mitras -> Trost -> Shiganshina -> Ocean
  const riverX = getRiverCenterX(z);
  const distToRiver = Math.abs(x - riverX);
  const riverMask = z > -155 ? 1 - smoothstepJS(2.4, 9.8, distToRiver) : 0;

  let flatFactor = 0;
  for (let i = 0; i < TERRAIN_FLATTEN_SPOTS.length; i++) {
    const sp = TERRAIN_FLATTEN_SPOTS[i];
    const d = Math.hypot(x - sp.fx, z - sp.fz);
    flatFactor = Math.max(flatFactor, 1 - smoothstepJS(sp.r * 0.4, sp.r, d));
  }

  let h = (plateau + hills * (1 - flatFactor * 0.80) + alpineHeight * (1 - flatFactor * 0.94)) * coastMask;
  h -= riverMask * 5.2 * coastMask;
  return Math.max(-4.8, h);
}

export function getUrbanProtectMask(x, z) {
  const r = Math.hypot(x, z);
  // Protect Wall ring footprints and urban flatten zones from excessive erosion
  let mask = 1.0;
  const nearMaria = Math.abs(r - WALL_MARIA_R);
  const nearRose = Math.abs(r - WALL_ROSE_R);
  const nearSina = Math.abs(r - WALL_SINA_R);
  const wallGuard = Math.min(nearMaria, nearRose, nearSina);
  mask = Math.min(mask, smoothstepJS(2.0, 7.0, wallGuard) * 0.88 + 0.12);

  for (let i = 0; i < TERRAIN_FLATTEN_SPOTS.length; i++) {
    const sp = TERRAIN_FLATTEN_SPOTS[i];
    const d = Math.hypot(x - sp.fx, z - sp.fz);
    if (d < sp.r) {
      mask = Math.min(mask, smoothstepJS(sp.r * 0.45, sp.r, d) * 0.92 + 0.08);
    }
  }
  return mask;
}
