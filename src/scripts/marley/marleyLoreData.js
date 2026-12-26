// Canonical Attack on Titan Marley Mainland, Liberio, and Fort Slava tactical geography,
// War Table elevation relief (inverted Africa + Paradis channel), rail splines, and Intel Dossiers.

export const MARLEY_SLAB_W = 264;
export const MARLEY_SLAB_D = 224;
export const MARLEY_SLAB_HEIGHT = 12;

export const MARLEY_QUALITY_PRESETS = {
  ULTRA: {
    key: 'ULTRA',
    label: 'ULTRA',
    terrainGrid: 256,
    shadowMapSize: 2048,
    textureSize: 512,
    maxDpr: 1.5,
    bloom: true,
    detailScale: 1.0,
  },
  BALANCED: {
    key: 'BALANCED',
    label: 'BALANCED',
    terrainGrid: 208,
    shadowMapSize: 1024,
    textureSize: 512,
    maxDpr: 1.25,
    bloom: true,
    detailScale: 0.85,
  },
  LITE: {
    key: 'LITE',
    label: 'LITE',
    terrainGrid: 136,
    shadowMapSize: 512,
    textureSize: 256,
    maxDpr: 1.15,
    bloom: false,
    detailScale: 0.5,
  },
};

// Clickable landmarks across the Marley Mainland Imperial War Table
export const MARLEY_LANDMARKS = [
  {
    id: 'paradis',
    name: 'Paradis Island',
    portalTarget: '/paradis-map',
    portalType: 'route',
    region: 'PARADIS CHANNEL // NW',
    status: 'HOSTILE // WALLS INTACT',
    readiness: 'FOUNDING THREAT',
    color: 0x38bdf8,
    x: -90,
    z: -68,
    labelOffset: [-22, 10, -8],
    size: 3.4,
    desc: 'Isolated island kingdom separated from the Marleyan mainland by a deep ocean trench. Guarded by three concentric fifty-meter walls enclosing the last remnants of Old Eldia.',
  },
  {
    id: 'liberio',
    name: 'Liberio',
    portalTarget: 'liberio',
    portalType: 'sector',
    region: 'NORTHWEST COASTAL BASIN',
    status: 'PORTAL AVAILABLE // ACTIVE',
    readiness: 'WARRIOR HQ & FLEET',
    color: 0x00ffff,
    x: -54,
    z: -46,
    labelOffset: [0, 11, -3],
    size: 3.5,
    desc: 'Coastal industrial metropolis housing the walled Eldian Internment Zone, the classical Tybur amphitheater plaza, Marleyan Military Headquarters, and a major deepwater naval dockyard.',
  },
  {
    id: 'karifa',
    name: 'Karifa',
    portalTarget: null,
    region: 'NORTHWEST CHANNEL PORT',
    status: 'PORT // LOGISTICS HUB',
    readiness: 'NAVAL SUPPLY STAGING',
    color: 0x38bdf8,
    x: -72,
    z: -18,
    labelOffset: [-20, 4, 2],
    size: 2.4,
    desc: 'Fortified deepwater staging port facing the Paradis strait. Handles military cargo barges, Eldian labor shipments, and patrol destroyer sorties across the channel.',
  },
  {
    id: 'lakua',
    name: 'Lakua',
    portalTarget: null,
    region: 'WESTERN GARRISON PENINSULA',
    status: 'FORTIFIED // STANDBY',
    readiness: 'COASTAL ARTILLERY',
    color: 0x38bdf8,
    x: -104,
    z: 18,
    labelOffset: [-18, 9, -4],
    size: 2.5,
    desc: 'Walled western peninsula fortress guarding the outer Atlantic approaches with heavy coastal batteries and railhead depots linked to the interior trunk line.',
  },
  {
    id: 'lago',
    name: 'Lago',
    portalTarget: null,
    region: 'CENTRAL SAVANNA RAIL JUNCTION',
    status: 'INLAND HUB // SECURE',
    readiness: 'REGIONAL RAIL DEPOT',
    color: 0x38bdf8,
    x: -6,
    z: 12,
    labelOffset: [14, 11, -6],
    size: 2.6,
    desc: 'Historic walled interior settlement nestled beside the fertile central plains and river fork, serving as the primary inland hub on the trans-Marley brass railway.',
  },
  {
    id: 'fort-salta',
    name: 'Fort Salta',
    portalTarget: null,
    region: 'SOUTHERN ARID MESA',
    status: 'HIGH COMMAND // ACTIVE',
    readiness: 'ZEPPELIN HANGAR CITADEL',
    color: 0xffaa00,
    x: 34,
    z: 38,
    labelOffset: [0, 11, -1],
    size: 3.6,
    desc: 'Formidable sandstone mesa fortress perched above the southern desert plateau. Features twin arched mountainside hangar bays sheltering Marley’s rigid airship fleet.',
  },
  {
    id: 'fort-slava',
    name: 'Fort Slava',
    portalTarget: 'slava',
    portalType: 'sector',
    region: 'EASTERN PENINSULA // MID-EAST',
    status: 'PORTAL AVAILABLE // SIEGE ZONE',
    readiness: 'RAILGUN & HARBOR BAY',
    color: 0xffaa00,
    x: 92,
    z: 4,
    labelOffset: [14, 13, -8],
    size: 3.5,
    desc: 'Coastal star-bastion fortress constructed by the Mid-East Allied Forces overlooking the eastern strait. Defended by zigzag trench rings, concrete pillboxes, and an armored anti-Titan railgun.',
  },
  {
    id: 'odiha',
    name: 'Odiha',
    portalTarget: null,
    region: 'SOUTHEASTERN HARBOR BAY',
    status: 'PORT // DRYDOCK ACTIVE',
    readiness: 'SEAPLANE & FLEET REPAIR',
    color: 0x38bdf8,
    x: 86,
    z: 68,
    labelOffset: [20, 6, 4],
    size: 2.7,
    desc: 'Southeastern maritime enclave featuring brick warehouses, crane piers, and naval repair basins serving southern continental sea lanes and Azumabito hangar craft.',
  },
];

// Secondary unnamed outposts / port towns visible on the reference War Table
export const MARLEY_SECONDARY_OUTPOSTS = [
  { x: -64, z: 58, r: 2.6, n: 12 },   // SW fjord port cluster
  { x: -86, z: 48, r: 2.2, n: 9 },    // Outer SW desert cliff hamlet
  { x: -16, z: 74, r: 2.6, n: 12 },   // Southern archipelago bridge port
  { x: -42, z: -26, r: 2.2, n: 9 },   // Karifa-Lago river crossing town
  { x: 18, z: -12, r: 2.2, n: 9 },    // Central plateau rail siding
  { x: -16, z: -72, r: 2.4, n: 10 },  // Northern alpine frontier outpost
  { x: 56, z: 68, r: 2.2, n: 8 },     // Salta-Odiha coastal pass
];

// Brass continental railway splines linking cities, plateaus, and coastal spurs across the War Table
export const MARLEY_RAIL_LINES = [
  // West coast trunk: Liberio -> Karifa -> Lakua
  [
    [-54, -46],
    [-64, -32],
    [-72, -18],
    [-88, 0],
    [-104, 18],
  ],
  // Trans-continental spine: Liberio -> Lago -> Fort Salta -> Odiha
  [
    [-54, -46],
    [-40, -26],
    [-24, -6],
    [-6, 12],
    [14, 24],
    [34, 38],
    [62, 54],
    [86, 68],
  ],
  // Eastern plateau line: Lago -> Fort Slava
  [
    [-6, 12],
    [22, -4],
    [54, -2],
    [76, 2],
    [92, 4],
  ],
  // Salta -> Slava eastern flank line
  [
    [34, 38],
    [66, 26],
    [82, 16],
    [92, 4],
  ],
  // Northern alpine cape spur from Liberio
  [
    [-54, -46],
    [-34, -64],
    [-16, -74],
    [-8, -90],
  ],
  // Central-northern junction loop
  [
    [-16, -74],
    [6, -52],
    [4, -24],
    [-6, 12],
  ],
  // Southern canyon & archipelago coastal branch
  [
    [-72, -18],
    [-68, 28],
    [-64, 58],
    [-44, 62],
    [-16, 74],
    [18, 56],
    [34, 38],
  ],
];

// Airship rigid-zeppelin patrol loops converging on Fort Salta & Liberio
export const MARLEY_AIRSHIP_PATHS = [
  [
    [34, 36],
    [62, 28],
    [88, 18],
    [54, 12],
    [34, 36],
  ],
  [
    [-54, -48],
    [-76, -54],
    [-86, -34],
    [-66, -24],
    [-54, -48],
  ],
  [
    [34, 36],
    [10, 48],
    [-24, 32],
    [6, 20],
    [34, 36],
  ],
];

// Warship offshore patrol corridors along deep Prussian ocean shelves
export const MARLEY_NAVAL_PATHS = [
  [
    [98, 86],
    [116, 56],
    [112, 18],
    [96, -12],
  ],
  [
    [-92, -38],
    [-108, -10],
    [-118, 22],
    [-108, 48],
  ],
  [
    [18, -72],
    [48, -42],
    [78, -22],
    [108, -10],
  ],
];

// Deterministic hash & fBM utilities shared by main thread and terrain worker
function hash2(ix, iz) {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function noise2D(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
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

export function smoothstepJS(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

function distToPoly(x, z, pts) {
  let minD = 9999;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[i + 1];
    const dx = bx - ax;
    const dz = bz - az;
    const lenSq = dx * dx + dz * dz;
    const t = lenSq > 1e-6 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / lenSq)) : 0;
    const px = ax + dx * t;
    const pz = az + dz * t;
    const d = Math.hypot(x - px, z - pz);
    if (d < minD) minD = d;
  }
  return minD;
}

// Analytical Inverted-Africa Mainland + Paradis Island coastline signed-mask (> 0 on land, < 0 in sea)
export function evalMarleyLandMask(x, z) {
  // Paradis Island across the upper-left strait (tilted SW-to-NE just like canon/reference War Table)
  const dxP = x + 90;
  const dzP = z + 68;
  const alongNE = dxP * 0.64 - dzP * 0.77;
  const perpNW = dxP * 0.77 + dzP * 0.64;
  const pFbm = (fbm2D(x * 0.09 + 1.3, z * 0.09 + 6.7, 3) - 0.5) * 0.16;
  const dParadis = 1.0 - Math.hypot(perpNW / 13.0, alongNE / 28.0) + pFbm;

  // Inverted Africa-shaped Marley Mainland sculpted tectonic lobes + bays + archipelago
  const coastNoise = (fbm2D(x * 0.048 + 4.1, z * 0.048 + 2.3, 4) - 0.5) * 0.24;
  const microCoast = (fbm2D(x * 0.14 + 8.7, z * 0.14 - 3.1, 3) - 0.5) * 0.11;

  // 1. Narrow Northern Cape Horn curving up to z = -100
  const northCape = 1.0 - Math.hypot((x + 4 - (z + 82) * 0.18) / 28, (z + 72) / 34);
  // 2. Central broad plateau
  const centralLobe = 1.0 - Math.hypot((x + 12) / 68, (z - 2) / 48);
  // 3. Western bulge + sharp Lakua cape reaching x = -114
  const westPeninsula = 1.0 - Math.hypot((x + 68) / 48, (z - 10) / 32);
  const lakuaHead = 1.0 - Math.hypot((x + 98) / 20, (z - 16) / 14);
  // 4. Eastern Fort Slava peninsula jutting east to x = +112
  const eastHorn = 1.0 - Math.hypot((x - 80) / 40, (z - 6) / 20);
  // 5. Southern desert massif around Fort Salta & Odiha bay
  const southMassif = 1.0 - Math.hypot((x - 42) / 66, (z - 42) / 36);
  // 6. Slender Southwest Desert Peninsula below the Red-Sea-like strait
  const swPeninsula = 1.0 - Math.hypot((x + 66 - (z - 56) * 0.45) / 26, (z - 56) / 16);

  let mainland = Math.max(northCape, centralLobe, westPeninsula, lakuaHead, eastHorn, southMassif, swPeninsula);

  // Carve signature bays, inland sea inlets, Liberio harbor cove, and SW fjord channel
  const gulfCut = Math.exp(-Math.pow((x + 8) / 36, 2) - Math.pow((z - 66) / 22, 2)) * 0.68;
  const swChannel = Math.exp(-Math.pow((x + 64 - (z - 50) * 0.72) / 8.5, 2) - Math.pow((z - 48) / 28, 2)) * 0.56;
  const paradisStrait = Math.exp(-Math.pow((x + 74) / 14, 2) - Math.pow((z + 58) / 28, 2)) * 0.44;
  const liberioBay = Math.exp(-Math.pow((x + 62) / 10, 2) - Math.pow((z + 36) / 9, 2)) * 0.34;
  const neBay = Math.exp(-Math.pow((x - 58) / 36, 2) - Math.pow((z + 44) / 30, 2)) * 0.74;
  const odihaBay = Math.exp(-Math.pow((x - 82) / 14, 2) - Math.pow((z - 76) / 12, 2)) * 0.44;
  // Inland triangular rift lake southeast of Liberio / east of Karifa
  const riftLake = Math.exp(-Math.pow((x + 50) / 5.5, 2) - Math.pow((z + 16) / 5.2, 2)) * 0.48;

  // Fragmented Southern Archipelago islands inside the gulf
  const isl1 = 1.0 - Math.hypot((x + 14) / 10.5, (z - 76) / 8.5);
  const isl2 = 1.0 - Math.hypot((x - 14) / 9.0, (z - 72) / 7.0);
  const isl3 = 1.0 - Math.hypot((x + 36) / 7.5, (z - 68) / 6.5);
  const isl4 = 1.0 - Math.hypot((x - 36) / 8.0, (z - 78) / 6.5);
  const rockIslets =
    Math.exp(-Math.pow((x + 50) / 4.2, 2) - Math.pow((z - 84) / 3.8, 2)) * 0.45 +
    Math.exp(-Math.pow((x - 62) / 4.5, 2) - Math.pow((z - 82) / 4.0, 2)) * 0.45;
  const archipelago = Math.max(isl1, isl2, isl3, isl4, rockIslets - 0.12);

  mainland =
    Math.max(mainland, archipelago * 0.72) +
    coastNoise +
    microCoast -
    gulfCut -
    swChannel -
    paradisStrait -
    liberioBay -
    neBay -
    odihaBay -
    riftLake;

  return Math.max(dParadis, mainland);
}

// Rivers snaking naturally through interior cream plains, rift basin & south gulf
export function evalMarleyRiverMask(x, z) {
  const wiggle = (fbm2D(x * 0.065 + 2.1, z * 0.065 - 1.7, 2) - 0.5) * 3.8;
  const wx = x + wiggle;
  const wz = z - wiggle * 0.65;
  const r1 = [
    [-10, -76],
    [-22, -46],
    [-34, -18],
    [-50, -16],
    [-64, -18],
  ];
  const r2 = [
    [-28, -22],
    [-26, 2],
    [-6, 12],
    [-24, 34],
    [-36, 56],
    [-26, 68],
  ];
  const r3 = [
    [48, -6],
    [28, 12],
    [12, 34],
    [8, 60],
  ];
  const r4 = [
    [-6, 12],
    [22, 6],
    [48, 16],
    [66, 36],
  ];
  const r5 = [
    [-12, -88],
    [4, -68],
    [-16, -42],
  ];
  const d = Math.min(
    distToPoly(wx, wz, r1),
    distToPoly(wx, wz, r2),
    distToPoly(wx, wz, r3),
    distToPoly(wx, wz, r4),
    distToPoly(wx, wz, r5)
  );
  return 1.0 - smoothstepJS(0.65, 2.0, d);
}

// Coastal stone viaduct bridges spanning shallow channels along rail routes
export const MARLEY_BRIDGE_LINKS = [
  { x: -49, z: 54, len: 10.5, rotY: 0.72 },
  { x: -24, z: 68, len: 9.0, rotY: -0.38 },
  { x: -67, z: -22, len: 6.5, rotY: -0.52 },
];

// Sample exact War Table height at (x, z) matching terrain worker
export function sampleMarleyMainlandHeight(x, z) {
  const edgeFade =
    smoothstepJS(-MARLEY_SLAB_W * 0.485, -MARLEY_SLAB_W * 0.435, x) *
    (1 - smoothstepJS(MARLEY_SLAB_W * 0.435, MARLEY_SLAB_W * 0.485, x)) *
    smoothstepJS(-MARLEY_SLAB_D * 0.485, -MARLEY_SLAB_D * 0.435, z) *
    (1 - smoothstepJS(MARLEY_SLAB_D * 0.435, MARLEY_SLAB_D * 0.485, z));

  const landMask = evalMarleyLandMask(x, z);

  if (landMask <= 0) {
    // 4-tier stepped Prussian-blue bathymetric shelves beneath water surface
    const shelf = smoothstepJS(-0.58, 0.0, landMask);
    const quant = Math.floor(shelf * 4.0) / 4.0;
    return (-3.8 + (shelf * 0.35 + quant * 0.65) * 3.35) * edgeFade + (-3.8) * (1 - edgeFade);
  }

  const coastRamp = smoothstepJS(0.0, 0.12, landMask);
  const macro = fbm2D(x * 0.038 + 7.2, z * 0.038 + 1.8, 4);
  const detail = fbm2D(x * 0.13 - 2.4, z * 0.13 + 5.1, 3);
  const dune = 1.0 - Math.abs(fbm2D(x * 0.075 + 3.0, z * 0.075 + 1.1, 3) * 2 - 1);

  // Base sculpted plaster relief plateau + subtle desert ridges
  let h = 1.35 + coastRamp * 1.95 + macro * 2.5 + dune * 1.25 + (detail - 0.5) * 0.75;

  // Sharp Ridged Multifractal alpine chains matching reference image peaks:
  // 1) West-Central snowy alpine cluster SE of Lakua / S of Karifa (-58, +14)
  // 2) Northern Cape snowy peak ridge (-12, -88)
  // 3) Central rocky spire NW of Fort Salta (+6, +26)
  // 4) Northeast desert rim ridge (+12, -46)
  const ridgeVal = 0.55 + 0.95 * Math.pow(1.0 - Math.abs(fbm2D(x * 0.085, z * 0.085, 4) * 2 - 1), 1.35);
  const mWest = Math.exp(-Math.pow((x + 60 + (z - 14) * 0.4) / 12.5, 2) - Math.pow((z - 14) / 19, 2));
  const mNorth = Math.exp(-Math.pow((x + 11) / 13.5, 2) - Math.pow((z + 88) / 13.5, 2));
  const mSpire = Math.exp(-Math.pow((x - 6) / 6.5, 2) - Math.pow((z - 26) / 6.5, 2));
  const mNERidge = Math.exp(-Math.pow((x - 8) / 10, 2) - Math.pow((z + 48) / 14, 2));
  h += (mWest * 15.5 + mNorth * 13.8 + mSpire * 7.8 + mNERidge * 4.6) * ridgeVal * coastRamp;

  // Fort Salta iconic steep-sided fluted sandstone mesa citadel (x = 34, z = 38)
  const dxS = x - 34;
  const dzS = z - 38;
  const angS = Math.atan2(dzS, dxS);
  const flute = Math.sin(angS * 16.0) * 0.55 + Math.cos(angS * 9.0) * 0.35;
  const dSalta = Math.hypot(dxS * 0.92, dzS * 1.02) + flute * 0.65;
  const saltaMesa = (1.0 - smoothstepJS(9.8, 15.2, dSalta)) * 14.8;
  // Surrounding radial scree/apron beneath Fort Salta
  const saltaApron = Math.exp(-Math.pow(Math.hypot(dxS, dzS) / 22, 2)) * 2.2;
  h += saltaMesa + saltaApron;

  // Fort Slava coastal bastion bluff overlooking the eastern bay (x = 92, z = 4)
  const dSlava = Math.hypot(x - 92, z - 4);
  h += (1.0 - smoothstepJS(7.2, 14.5, dSlava)) * 5.4;

  // Paradis Island tilted interior highlands (NW ridge + level central ring-wall basin)
  const dxP = x + 90;
  const dzP = z + 68;
  const dPar = Math.hypot(dxP, dzP);
  if (dPar < 30) {
    const parEastRidge = Math.exp(-Math.pow((dxP - 4) / 6, 2) - Math.pow((dzP + 4) / 14, 2)) * 3.6;
    const parBasin = (1.0 - smoothstepJS(6, 16, dPar)) * 1.3;
    h = Math.max(h, (1.7 + parBasin + parEastRidge) * coastRamp);
  }

  // Gently flatten city/harbor pads around Liberio, Karifa, Lakua, Lago, Odiha
  const pads = [
    [-54, -46, 9.0],
    [-72, -18, 6.2],
    [-104, 18, 6.5],
    [-6, 12, 7.2],
    [86, 68, 8.8],
  ];
  for (let i = 0; i < pads.length; i++) {
    const [px, pz, pr] = pads[i];
    const d = Math.hypot(x - px, z - pz);
    if (d < pr) {
      const w = 1.0 - smoothstepJS(pr * 0.45, pr, d);
      h = h * (1 - w * 0.68) + 2.4 * (w * 0.68);
    }
  }

  // Carve crisp branching river valleys cleanly into terrain
  const riv = evalMarleyRiverMask(x, z);
  h -= riv * 1.55 * coastRamp;

  return Math.max(-3.8, h * coastRamp);
}

// ============================================================================
// STEP 2: LIBERIO COASTAL CITY DIORAMA — SPRAWLING METROPOLIS MASTERPLAN (420x294)
// ============================================================================
export const LIBERIO_SLAB_W = 420;
export const LIBERIO_SLAB_D = 294;
export const LIBERIO_SLAB_HEIGHT = 14;

export const LIBERIO_LAYER_FILTERS = [
  ['radar', 'RADAR SWEEP'],
  ['perimeter', 'INTERNMENT PERIMETER'],
  ['civilian', 'CIVILIAN DISTRICTS'],
  ['military', 'MILITARY HQ & BATTERIES'],
  ['naval', 'NAVAL PORT & DOCKS'],
  ['rails', 'TRAMWAY & RAIL LINES'],
  ['pins', 'RECON PIN MARKERS'],
];

export const LIBERIO_LANDMARKS = [
  {
    id: 'internment-zone',
    name: 'Liberio Internment Zone',
    portalTarget: null,
    region: 'SECTOR MARLEY-02 // WEST DISTRICT',
    status: 'LOCKED DOWN // CURFEW ACTIVE',
    readiness: 'ELDIAN POPULATION WARD',
    color: 0x38bdf8,
    x: -104,
    z: 14,
    labelOffset: [-28, 18, 6],
    size: 3.6,
    desc: 'Massive walled residential ward housing Liberio’s Eldian citizens behind buttressed masonry curtain walls. Includes dense European brick tenements, the gravel schoolyard square, and the Yeager family clinic.',
  },
  {
    id: 'liberio-hospital',
    name: 'Liberio Hospital',
    portalTarget: null,
    region: 'INTERNMENT ZONE // NORTH GARDEN',
    status: 'CONTAINED // INFILTRATED',
    readiness: 'PATIENT WING & BENCH COURTYARD',
    color: 0x38bdf8,
    x: -82,
    z: -74,
    labelOffset: [-18, 22, -10],
    size: 3.0,
    desc: 'H-shaped cream plaster hospital inside the Internment Zone where Eren Yeager posed as injured veteran “Mr. Kruger” and met Falco Grice on the shaded courtyard bench beside the garden lawn.',
  },
  {
    id: 'main-gate',
    name: 'Main Checkpoint Gate',
    portalTarget: null,
    region: 'EASTERN WALL ACCESS // ARTERIAL',
    status: 'GUARDED // ID VERIFICATION',
    readiness: 'GARRISON CHECKPOINT',
    color: 0x38bdf8,
    x: -32,
    z: -44,
    labelOffset: [-10, 20, -12],
    size: 3.0,
    desc: 'Twin-towered stone gateway connecting the Internment Zone directly onto the Grand Civic Boulevard and Festival Avenue. Staffed by Marleyan Public Security riflemen.',
  },
  {
    id: 'transformation-basement',
    name: 'Transformation Basement',
    portalTarget: null,
    region: 'REAR TENEMENT // TYBUR STAGE',
    status: 'CRITICAL // BREACH ORIGIN',
    readiness: 'ATTACK VS. WAR HAMMER SITE',
    color: 0xffaa00,
    x: 4,
    z: -16,
    labelOffset: [-22, 26, 6],
    size: 3.4,
    desc: 'Four-story tenement directly behind Willy Tybur’s festival stage where Eren met Reiner Braun beneath the cellar rafters before transforming into the Attack Titan to destroy the War Hammer Titan.',
  },
  {
    id: 'tybur-plaza',
    name: 'Tybur Plaza',
    portalTarget: null,
    region: 'CENTRAL CIVIC FORUM',
    status: 'FESTIVAL ASSEMBLY // LIVE',
    readiness: 'DECLARATION OF WAR STAGE',
    color: 0x00ffff,
    x: 30,
    z: -16,
    labelOffset: [20, 18, -6],
    size: 3.6,
    desc: 'Monumental travertine amphitheater colosseum with elevated wooden theatrical stage, foreign ambassador seating, park fountain, and tree-lined promenade where Willy Tybur declared war on Paradis.',
  },
  {
    id: 'marleyan-hq',
    name: 'Marleyan HQ',
    portalTarget: null,
    region: 'NORTHEAST CITADEL COMPOUND',
    status: 'HIGH COMMAND // ALERT',
    readiness: 'COMMAND & COASTAL GUNS',
    color: 0xffaa00,
    x: 64,
    z: -90,
    labelOffset: [16, 22, -8],
    size: 3.4,
    desc: 'Symmetrical neoclassical limestone military headquarters behind a fortified courtyard wall overseeing Liberio’s garrison, coastal batteries, and Warrior Unit briefings.',
  },
  {
    id: 'liberion-cathedral',
    name: 'Liberio Cathedral',
    portalTarget: null,
    region: 'SOUTH CIVIC SQUARE',
    status: 'HISTORIC LANDMARK',
    readiness: 'OBSERVATION BELL SPIRE',
    color: 0x38bdf8,
    x: 42,
    z: 62,
    labelOffset: [18, 22, 8],
    size: 3.0,
    desc: 'Neo-Gothic stone bell tower and cathedral overlooking the grand southern civic boulevard, courtyard apartment blocks, and harbor railhead.',
  },
  {
    id: 'naval-port',
    name: 'Liberio Naval Port',
    portalTarget: null,
    region: 'EASTERN HARBOR ANCHORAGE',
    status: 'HOME FLEET DOCKED',
    readiness: 'IRONCLAD SQUADRON',
    color: 0x38bdf8,
    x: 118,
    z: 46,
    labelOffset: [22, 16, 6],
    size: 3.5,
    desc: 'Deepwater naval port with five cut-stone piers, brick dockyard warehouses, gantry cranes, inland freight railhead, tugboats, and ironclad dreadnought warships.',
  },
];

// Wide diagonal coastline keeping all city districts, roads, and freight rails comfortably inland (>16u dry land!)
export function evalLiberioCoastX(z) {
  const s = smoothstepJS(-147, 147, z);
  return 164 - s * 86 + Math.sin(z * 0.025) * 3.0;
}

export function sampleLiberioHeight(x, z) {
  const coastX = evalLiberioCoastX(z);
  const landDist = coastX - x;

  if (landDist <= 0) {
    const deep = smoothstepJS(0, -64, landDist);
    return -0.55 - deep * 4.25;
  }

  const quayRamp = smoothstepJS(0, 2.5, landDist);
  const gentleRoll = (fbm2D(x * 0.020 + 3.1, z * 0.020 - 1.4, 3) - 0.5) * 0.35;
  const westMeadow = smoothstepJS(-176, -206, x) * 2.8 + smoothstepJS(-108, -142, z) * 1.4;
  let h = 2.15 * quayRamp + Math.max(0, gentleRoll) * 0.6 + westMeadow;

  if (x > -176 && x < coastX - 10 && z > -130 && z < 130) {
    h = 2.2;
  }
  return Math.max(-0.4, h);
}

// Grand Civic Boulevard double-lane streetcar tramway (x = -14 & x = -10, safely east of Internment Wall at -32!)
export const LIBERIO_TRAM_PATH = [
  [-12, -124],
  [-12, -62],
  [-12, -16],
  [-12, 34],
  [-12, 82],
  [-12, 122],
];

// Harbor Quayside Freight Railway (100% strictly inland, >15u west of water, clear of HQ, Plaza & warehouses!)
export const LIBERIO_FREIGHT_PATH = [
  [120, -132],
  [114, -88],
  [104, -44],
  [92, 0],
  [78, 44],
  [66, 88],
  [54, 130],
];

// Offshore flagship patrol arc strictly east of all piers
export const LIBERIO_SHIP_PATH = [
  [184, -92],
  [180, -24],
  [172, 44],
  [158, 108],
  [128, 134],
];

// ============================================================================
// STEP 3: FORT SLAVA COASTAL FORTRESS DIORAMA DATA & EVALUATORS (MID-EAST-01)
// ============================================================================
export const SLAVA_SLAB_W = 240;
export const SLAVA_SLAB_D = 168;
export const SLAVA_SLAB_HEIGHT = 12;

export const SLAVA_LAYER_FILTERS = [
  ['radar', 'RADAR SWEEP'],
  ['trenches', 'TRENCH NETWORKS'],
  ['artillery', 'ANTI-TITAN ARTILLERY'],
  ['naval', 'NAVAL FLEET'],
  ['rails', 'RAILGUN TRACKS'],
  ['relief', 'TOPOGRAPHY RELIEF'],
  ['airdrop', 'AIRDROP ZONES'],
];

export const SLAVA_LANDMARKS = [
  {
    id: 'citadel-bastion',
    name: 'Citadel Bastion',
    portalTarget: null,
    region: 'SECTOR MID-EAST-01 // SUMMIT RIDGE',
    status: 'FORTIFIED // SIEGE ALERT',
    readiness: 'GARRISON & WATCHTOWERS',
    color: 0xffaa00,
    x: -6,
    z: -28,
    labelOffset: [18, 16, -6],
    size: 3.6,
    desc: 'Multi-level masonry and concrete hilltop fortress crowning Fort Slava. Houses central command barracks, crenellated corner bastions, inner courtyard, and flanking heavy coastal gun emplacements.',
  },
  {
    id: 'trench-perimeter',
    name: 'Trench Perimeter',
    portalTarget: null,
    region: 'WESTERN MID-SLOPE DEFENSE LINE',
    status: 'CONTESTED // UNDER FIRE',
    readiness: 'PILLBOXES & SANDBAGS',
    color: 0x38bdf8,
    x: -62,
    z: 2,
    labelOffset: [-18, 16, -4],
    size: 3.0,
    desc: 'Layered zigzag infantry trenches excavated across the western cliff flank. Reinforced with timber duckboards, ochre sandbag parapets, concrete machine-gun pillboxes, and barbed wire.',
  },
  {
    id: 'anti-titan-railgun',
    name: 'Anti-Titan Railgun',
    portalTarget: null,
    region: 'COASTAL VIADUCT SPUR',
    status: 'ARMED // TRACKING TARGETS',
    readiness: '100MM ARMORED TURRET',
    color: 0xffaa00,
    x: 24,
    z: 8,
    labelOffset: [22, 16, -6],
    size: 3.3,
    desc: 'Heavy revolving armor-piercing cannon mounted on an armored railway carriage spanning Fort Slava’s curved stone-arch cliff viaduct. Engineered by the Mid-East Alliance to pierce Armored Titan plating.',
  },
  {
    id: 'naval-harbor',
    name: 'Naval Harbor',
    portalTarget: null,
    region: 'EASTERN COASTAL BAY',
    status: 'ACTIVE // FLEET ANCHORED',
    readiness: 'DESTROYER SQUADRON',
    color: 0x38bdf8,
    x: 72,
    z: 40,
    labelOffset: [20, 12, 6],
    size: 3.2,
    desc: 'Sheltered coastal supply port sitting beneath the eastern cliff face. Features stone quay piers, brick dockside warehouses, lattice cranes, moored patrol boats, and allied warships in bay waters.',
  },
  {
    id: 'shell-crater-zone',
    name: 'Shell Crater Zone',
    portalTarget: null,
    region: 'SOUTHWESTERN APPROACH FIELD',
    status: 'DEVASTATED // NO-MAN’S LAND',
    readiness: 'ARTILLERY KILL ZONE',
    color: 0x38bdf8,
    x: -44,
    z: 46,
    labelOffset: [-18, 12, 6],
    size: 2.8,
    desc: 'Scorched sandy coastal slopes scarred by heavy siege bombardment leading from the trench perimeter down to the harbor beachhead.',
  },
];

// Deterministic zigzag trench networks carved across the western/mid slopes
export const SLAVA_TRENCH_LINES = [
  [
    [-86, -16],
    [-70, -8],
    [-64, 4],
    [-46, 10],
    [-34, -2],
  ],
  [
    [-78, 16],
    [-62, 22],
    [-54, 34],
    [-38, 38],
    [-26, 26],
  ],
  [
    [-52, -26],
    [-38, -16],
    [-28, -22],
  ],
];

// Deterministic artillery blast craters scarring the lower coastal front ridge
export const SLAVA_CRATERS = [
  [-62, 46, 6.2, 2.2],
  [-48, 52, 7.0, 2.6],
  [-36, 48, 5.4, 2.1],
  [-24, 54, 6.8, 2.4],
  [-58, 36, 4.8, 1.8],
  [-42, 64, 5.6, 2.0],
  [-74, 36, 5.0, 1.8],
  [-30, 62, 4.4, 1.6],
  [-18, 42, 4.8, 1.9],
  [-82, 26, 4.6, 1.7],
  [-68, 58, 4.5, 1.6],
  [-92, 44, 5.8, 2.1],
  [-12, 58, 4.0, 1.5],
  [-50, 42, 3.8, 1.4],
];

// Curved cliffside railway viaduct carrying the armored locomotive & anti-Titan railgun
export const SLAVA_VIADUCT_PATH = [
  [-92, 16],
  [-52, 14],
  [-18, 18],
  [12, 14],
  [34, 2],
  [50, -18],
  [54, -46],
];

// Offshore naval patrol arc across the eastern bay
export const SLAVA_SHIP_PATH = [
  [104, -56],
  [98, -12],
  [94, 28],
  [84, 64],
  [46, 76],
];

// Diagonal coastline separating the rugged cliff/beach from the eastern harbor bay
export function evalSlavaCoastX(z) {
  const s = smoothstepJS(-58, 84, z);
  let cx = 74 - s * 78 + Math.sin(z * 0.05 + 0.6) * 4.2;
  if (z > 4 && z < 44) cx += 6.5 * Math.sin(((z - 4) / 40) * Math.PI);
  return cx;
}

export function sampleSlavaHeight(x, z) {
  const coastX = evalSlavaCoastX(z);
  const landDist = coastX - x;

  if (landDist <= 0) {
    const deep = smoothstepJS(0, -48, landDist);
    return -0.45 - deep * 3.85;
  }

  // Gentle sandy beach ramp rising into dramatic coastal bluff/plateau
  const beach = smoothstepJS(0, 14, landDist);
  const cliff = smoothstepJS(14, 34, landDist);
  const noise = (fbm2D(x * 0.042 + 2.4, z * 0.042 - 1.7, 4) - 0.5) * 2.2;
  const fine = (fbm2D(x * 0.14 - 4.1, z * 0.14 + 3.2, 3) - 0.5) * 0.7;

  // Base terrain stepping from flat harbor apron -> rocky bluff -> high coastal ridge
  let h = 0.75 * beach + 9.2 * cliff + noise * (0.4 + cliff * 0.8) + fine;

  // Elevated summit plateau centered under Citadel Bastion (-6, -28)
  const dCit = Math.hypot((x + 6) * 0.78, (z + 28) * 1.05);
  const summit = (1.0 - smoothstepJS(26, 48, dCit)) * 9.8;
  h += summit;

  // Secondary western ridge behind the trenches
  const wRidge = Math.exp(-Math.pow((x + 76) / 36, 2) - Math.pow((z + 32) / 32, 2)) * 5.2;
  h += wRidge * cliff;

  // Smoothly flatten harbor stone apron behind the piers
  if (landDist < 22 && z > -10 && z < 60) {
    const apronW = (1.0 - smoothstepJS(12, 22, landDist)) * smoothstepJS(-10, 2, z) * (1.0 - smoothstepJS(48, 60, z));
    h = h * (1 - apronW * 0.85) + 1.45 * (apronW * 0.85);
  }

  // Smoothly flatten Citadel summit courtyard plateau
  if (dCit < 26) {
    const padW = 1.0 - smoothstepJS(16, 26, dCit);
    h = h * (1 - padW * 0.88) + 19.2 * (padW * 0.88);
  }

  // Carve zigzag infantry trenches cleanly into the mid-slope
  for (let l = 0; l < SLAVA_TRENCH_LINES.length; l++) {
    const td = distToPoly(x, z, SLAVA_TRENCH_LINES[l]);
    if (td < 4.5) {
      const cut = 1.0 - smoothstepJS(1.3, 3.2, td);
      const lip = smoothstepJS(1.5, 2.8, td) * (1.0 - smoothstepJS(2.8, 4.5, td));
      h = h - cut * 2.15 + lip * 0.65;
    }
  }

  // Carve artillery shell craters with raised scorched earth rims
  for (let i = 0; i < SLAVA_CRATERS.length; i++) {
    const [cx, cz, cr, cd] = SLAVA_CRATERS[i];
    const d = Math.hypot(x - cx, z - cz);
    if (d < cr * 1.45) {
      const bowl = 1.0 - smoothstepJS(cr * 0.18, cr * 0.92, d);
      const rim = Math.exp(-Math.pow((d - cr * 0.98) / (cr * 0.28), 2));
      h += rim * cd * 0.34 - bowl * cd;
    }
  }

  return Math.max(-0.3, h);
}
