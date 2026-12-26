import * as THREE from 'three';
import gsap from 'gsap';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import {
  fbm2D,
  smoothstepJS,
  TERRAIN_NOISE_GLSL,
  RAYLEIGH_SKY_GLSL,
  createBiomeSplatTextures,
  createWeatheredConcretePBR,
  createRoofPBR,
  buildErodedHeightfield,
} from './terrainPbrUtils.js';

const mapData = [
  {
    id: 'liberio',
    name: 'Liberio Internment Zone',
    defense: 'MAXIMUM (TITAN PRESENCE)',
    status: 'SECURE / CAPITAL',
    color: 0x00ffff,
    x: 0,
    z: 0,
    desc: 'The heart of Marley and the designated internment zone for Eldians (Subjects of Ymir) on the mainland. It serves as the primary base for the Warrior Unit. High-value military assets and the Tybur family estate are located nearby.',
  },
  {
    id: 'slava',
    name: 'Fort Slava',
    defense: 'COMPROMISED / FRONTLINE',
    status: 'MID-EAST ALLIANCE',
    color: 0xffaa00,
    x: -250,
    z: -180,
    desc: "A massive, heavily fortified stronghold overlooking the ocean. It was the site of the war's climax between Marley and the Mid-East Allied Forces. Captured only after devastating deployment of the Armored, Jaw, and Beast Titans.",
  },
  {
    id: 'warrior_hq',
    name: 'Warrior Training Facility',
    defense: 'HIGH',
    status: 'MILITARY RESERVATION',
    color: 0x00ffff,
    x: 120,
    z: 80,
    desc: 'The brutal testing grounds where Eldian children are trained, evaluated, and ranked to inherit the power of the Nine Titans. Only the most brainwashed and physically capable candidates survive the curriculum.',
  },
  {
    id: 'acirfa',
    name: 'Port of Acirfa',
    defense: 'NAVAL BLOCKADE',
    status: 'NAVAL HEADQUARTERS',
    color: 0x00ffff,
    x: 250,
    z: -120,
    desc: "Marley's primary southern naval port. Home to their massive dreadnought fleet. Intelligence suggests extreme vulnerability to a Colossal Titan-scale explosive event.",
  },
  {
    id: 'odiha',
    name: 'Odiha Harbor',
    defense: 'LOW',
    status: 'AERONAUTICAL DOCKS',
    color: 0x00ffff,
    x: -180,
    z: 220,
    desc: "A coastal city known for housing Marley's experimental flying boats and advanced aeronautics research. Essential for rapid deployment across the continent.",
  },
  {
    id: 'paradis',
    name: 'Paradis Island',
    defense: 'UNKNOWN / COLOSSAL THREAT',
    status: 'ISOLATED ENEMY',
    color: 0xff1a1a,
    x: 550,
    z: 0,
    desc: 'The island of devils. Protected by three walls and millions of Colossal Titans. Proceed with extreme caution.',
  },
];

// Deterministic PRNG for reproducible architectural scatter & fleet layouts
function createSeededRng(seedStart = 42197) {
  let s = seedStart >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Marley Tactical Aerial Color Grading & Subtle Threat Vignette Pass
const MarleyCinemaShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uDefcon: { value: 0.0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uDefcon;
    varying vec2 vUv;
    void main() {
      vec2 uv = vUv;
      vec2 d = uv - 0.5;
      float r2 = dot(d, d);
      float shift = (0.0007 + uDefcon * 0.0014) * r2;
      float r = texture2D(tDiffuse, uv + vec2(shift, 0.0)).r;
      float g = texture2D(tDiffuse, uv).g;
      float b = texture2D(tDiffuse, uv - vec2(shift, 0.0)).b;
      vec3 col = vec3(r, g, b);
      float scan = sin(uv.y * 540.0 + uTime * 1.8) * 0.008;
      col -= scan;
      float vig = clamp(1.0 - r2 * (0.48 + uDefcon * 0.24), 0.26, 1.0);
      col *= vig;
      col = mix(col, col * vec3(1.10, 0.88, 0.86), uDefcon * 0.35);
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `,
};

export function initMarleyMapScene(rootEl, navigate) {
  const q = (id) => rootEl.querySelector(`#${id}`);
  const timeouts = [];
  const intervals = [];
  const addTimeout = (fn, ms) => {
    const id = setTimeout(fn, ms);
    timeouts.push(id);
    return id;
  };
  const addInterval = (fn, ms) => {
    const id = setInterval(fn, ms);
    intervals.push(id);
    return id;
  };

  // Setup Sector Grid dynamically
  const gridEl = q('sector-grid');
  gridEl.innerHTML = '';
  const rows = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'];
  for (let i = 0; i < 12; i++) {
    for (let j = 1; j <= 12; j++) {
      const cell = document.createElement('div');
      cell.className = 'sector-cell';
      cell.innerText = `${rows[i]}${j}`;
      gridEl.appendChild(cell);
    }
  }

  const container = q('map-container');
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0c1926);
  scene.fog = new THREE.FogExp2(0x132436, 0.00072);

  const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 1, 2400);
  camera.position.set(-80, 280, 320);
  camera.lookAt(0, 0, 0);

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(dpr);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.outputEncoding = THREE.sRGBEncoding;
  container.appendChild(renderer.domElement);

  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const disposableGeos = [];
  const disposableMats = [];
  const disposableTexs = [];
  const trackGeo = (g) => {
    disposableGeos.push(g);
    return g;
  };
  const trackMat = (m) => {
    disposableMats.push(m);
    return m;
  };

  // --- RAYLEIGH SKY DOME + ONE-TIME PMREM IBL ENVIRONMENT ---
  const sunDir = new THREE.Vector3(0.45, 0.36, -0.52).normalize();
  const skyUniforms = {
    uSunDir: { value: sunDir },
    uDefcon: { value: 0.0 },
  };
  const skyMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        ${RAYLEIGH_SKY_GLSL}
        void main() {
          vec3 col = evalRayleighSky(vDir, uSunDir, uDefcon);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
  const skyMesh = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(1700, 32, 20)), skyMat);
  scene.add(skyMesh);

  let envRenderTarget = null;
  try {
    const pmremGen = new THREE.PMREMGenerator(renderer);
    pmremGen.compileEquirectangularShader();
    const iblScene = new THREE.Scene();
    const iblSkyGeo = new THREE.SphereGeometry(50, 24, 16);
    const iblSkyMesh = new THREE.Mesh(iblSkyGeo, skyMat);
    iblScene.add(iblSkyMesh);
    envRenderTarget = pmremGen.fromScene(iblScene, 0.04, 0.1, 200);
    scene.environment = envRenderTarget.texture;
    iblSkyGeo.dispose();
    pmremGen.dispose();
  } catch {
    envRenderTarget = null;
  }

  // --- NATURAL ATMOSPHERIC LIGHTING & TIGHTLY BOUNDED 2048x2048 SHADOWS ---
  const hemiLight = new THREE.HemisphereLight(0x94bbe2, 0x3b4432, 0.56);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff1dc, 1.9);
  keyLight.position.set(340, 270, -280);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.06;
  keyLight.shadow.camera.left = -460;
  keyLight.shadow.camera.right = 460;
  keyLight.shadow.camera.top = 460;
  keyLight.shadow.camera.bottom = -460;
  keyLight.shadow.camera.near = 25;
  keyLight.shadow.camera.far = 1150;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x6c9bd8, 0.44);
  rimLight.position.set(-340, 150, 290);
  scene.add(rimLight);

  let composer = null;
  let bloomPass = null;
  let cinemaPass = null;
  try {
    const renderScene = new RenderPass(scene, camera);
    bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.34, 0.38, 0.86);
    cinemaPass = new ShaderPass(MarleyCinemaShader);
    composer = new EffectComposer(renderer);
    composer.setPixelRatio(dpr);
    composer.addPass(renderScene);
    composer.addPass(bloomPass);
    composer.addPass(cinemaPass);
  } catch {
    composer = null;
  }

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.rotateSpeed = 0.7;
  controls.zoomSpeed = 0.85;
  controls.maxPolarAngle = Math.PI / 2 - 0.08;
  controls.minDistance = 55;
  controls.maxDistance = 1000;

  const gridHelper = new THREE.GridHelper(1400, 70, 0x0077ff, 0x002255);
  gridHelper.position.y = -2.2;
  gridHelper.material.transparent = true;
  gridHelper.material.opacity = 0.16;
  scene.add(gridHelper);

  // Smooth Gradient Radar Sweep Shader
  const sweepGeo = trackGeo(new THREE.CircleGeometry(1200, 64));
  const sweepMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(0x00ffff) }, uTime: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          vec2 uv = vUv - vec2(0.5);
          float dist = length(uv);
          float angle = atan(uv.y, uv.x);
          float normA = (angle + 3.14159265) / 6.2831853;
          float sweep = fract(normA + uTime * 0.14);
          float beam = smoothstep(0.0, 0.12, sweep) * (1.0 - smoothstep(0.115, 0.12, sweep));
          beam *= smoothstep(0.5, 0.44, dist);
          gl_FragColor = vec4(uColor, beam * 0.22);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const radarSweep = new THREE.Mesh(sweepGeo, sweepMat);
  radarSweep.rotation.x = -Math.PI / 2;
  radarSweep.position.y = -0.35;
  scene.add(radarSweep);

  // --- PRE-COMPUTED PROCEDURAL + HYDRAULICALLY ERODED MARLEY HEIGHTFIELD ---
  const riverPoints = [
    new THREE.Vector3(-100, 4, -450),
    new THREE.Vector3(-50, 1, -200),
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(100, -1, 150),
    new THREE.Vector3(250, -2, 400),
  ];
  const riverCurve = new THREE.CatmullRomCurve3(riverPoints);
  const riverSamples = riverCurve.getPoints(72);

  function distToPolylineXZ(x, z, pts) {
    let minD = 9999;
    for (let i = 0; i < pts.length - 1; i++) {
      const ax = pts[i].x;
      const az = pts[i].z;
      const bx = pts[i + 1].x;
      const bz = pts[i + 1].z;
      const abx = bx - ax;
      const abz = bz - az;
      const apx = x - ax;
      const apz = z - az;
      const lenSq = abx * abx + abz * abz || 1;
      const t = Math.max(0, Math.min(1, (apx * abx + apz * abz) / lenSq));
      const cx = ax + abx * t;
      const cz = az + abz * t;
      const d = Math.hypot(x - cx, z - cz);
      if (d < minD) minD = d;
    }
    return minD;
  }

  function getMarleyCoastX(z) {
    return 268 + Math.sin(z * 0.0085) * 28 + Math.cos(z * 0.021) * 14 - smoothstepJS(190, 320, z) * 42;
  }

  function getMarleyProtectMask(x, z) {
    const flatZone = (cx, cz, r, floorVal = 0.04) => {
      const d = Math.hypot(x - cx, z - cz);
      return smoothstepJS(r * 0.45, r, d) * (1 - floorVal) + floorVal;
    };
    let mask = 1.0;
    mask = Math.min(mask, flatZone(0, 0, 74, 0.02)); // Liberio internment district & plaza
    mask = Math.min(mask, flatZone(50, 50, 48, 0.05)); // Marley Capital civic sector
    mask = Math.min(mask, flatZone(-60, -40, 46, 0.05)); // Old Quarter
    mask = Math.min(mask, flatZone(120, 80, 48, 0.03)); // Warrior HQ
    mask = Math.min(mask, flatZone(250, -120, 44, 0.02)); // Port of Acirfa docks
    mask = Math.min(mask, flatZone(-180, 220, 48, 0.02)); // Odiha Harbor & airfield
    mask = Math.min(mask, flatZone(-250, -180, 34, 0.06)); // Fort Slava fortress crown
    return mask;
  }

  function sampleMarleyBaseHeight(x, z) {
    const coastX = getMarleyCoastX(z);
    // Eastern Ocean drop-off + Odiha southern bay embayment
    const bayMask = Math.exp(-Math.pow((x + 175) / 85, 2) - Math.pow((z - 335) / 85, 2));
    const inlandDist = coastX - x - bayMask * 95;
    const continentMask = smoothstepJS(-24, 58, inlandDist);

    // Distant Paradis Island outcrop around (550, 0)
    const pdx = (x - 550) / 76;
    const pdz = z / 108;
    const pdDist = Math.hypot(pdx, pdz);
    const paradisIsland = smoothstepJS(1.08, 0.42, pdDist);

    // Mainland plains rolling hills
    const macro = (fbm2D(x * 0.0042 + 7.4, z * 0.0042 - 3.1) - 0.35) * 18;
    const micro = (fbm2D(x * 0.017 - 1.9, z * 0.017 + 4.8) - 0.45) * 4.6;
    let h = -5.2 + continentMask * (7.2 + Math.max(0, macro) + micro);

    // Northern / Western Marley alpine cordillera + Fort Slava strategic massif
    const northWestMassif = smoothstepJS(-35, -360, z) * smoothstepJS(40, -240, x) + smoothstepJS(-230, -560, x) * 0.72;
    if (northWestMassif > 0.01) {
      const r1 = 1.0 - Math.abs(fbm2D(x * 0.0075 + 2.3, z * 0.0075 + 1.1) * 2.0 - 1.0);
      const r2 = 1.0 - Math.abs(fbm2D(x * 0.016 - 5.1, z * 0.016 + 3.4) * 2.0 - 1.0);
      h += Math.min(1.25, northWestMassif) * (r1 * r1 * 48 + r2 * 14) * continentMask;
    }

    // Elevated plateau for Fort Slava (-250, -180)
    const dSlava = Math.hypot(x + 250, z + 180);
    if (dSlava < 70) {
      const slavaPlateau = smoothstepJS(70, 22, dSlava);
      h = THREE.MathUtils.lerp(h, 24.5, slavaPlateau * 0.85);
    }

    // Flatten Harbor/City urban plains softly so coastlines meet Acirfa (-120) & Odiha (+220) cleanly
    const flattenTo = (cx, cz, radius, targetY, strength) => {
      const d = Math.hypot(x - cx, z - cz);
      if (d < radius) {
        const w = smoothstepJS(radius, radius * 0.35, d) * strength;
        h = THREE.MathUtils.lerp(h, targetY, w);
      }
    };
    flattenTo(0, 0, 72, 2.2, 0.92);
    flattenTo(50, 50, 48, 3.0, 0.82);
    flattenTo(-60, -40, 48, 3.2, 0.82);
    flattenTo(120, 80, 48, 3.8, 0.9);
    flattenTo(250, -120, 46, 1.4, 0.9);
    flattenTo(-180, 220, 48, 1.6, 0.9);

    // Paradis Island mountain silhouette on the Eastern Ocean horizon
    if (paradisIsland > 0.01) {
      const pRidge = 1.0 - Math.abs(fbm2D(x * 0.024 + 9.2, z * 0.024 - 6.7) * 2.0 - 1.0);
      const paradisElev = 2.0 + paradisIsland * (10.5 + pRidge * 18.0);
      h = Math.max(h, paradisElev);
    }

    // Liberio River bed channel carving across mainland
    const dRiver = distToPolylineXZ(x, z, riverSamples);
    if (dRiver < 24 && inlandDist > -8) {
      const groove = smoothstepJS(24, 3.5, dRiver);
      h -= groove * 3.8;
    }

    return h;
  }

  const TERRAIN_SPAN = 1400;
  const { sampleHeight, sampleNormal, erosionTex } = buildErodedHeightfield({
    gridSize: 256,
    spanX: TERRAIN_SPAN,
    spanZ: TERRAIN_SPAN,
    offsetX: 0,
    offsetZ: 0,
    sampleBaseHeight: sampleMarleyBaseHeight,
    getProtectMask: getMarleyProtectMask,
    droplets: 11000,
    maxSteps: 26,
    seaThreshold: -0.6,
    maxNormH: 76,
  });
  disposableTexs.push(erosionTex);

  // --- SINGLE-SHADER PBR TEXTURE SPLATTING + RAYLEIGH DISTANCE HAZE ---
  const { grassTex, dirtTex, rockTex, snowTex } = createBiomeSplatTextures(maxAniso);
  disposableTexs.push(grassTex, dirtTex, rockTex, snowTex);

  const terrainUniforms = {
    uGrassTex: { value: grassTex },
    uDirtTex: { value: dirtTex },
    uRockTex: { value: rockTex },
    uSnowTex: { value: snowTex },
    uErosionTex: { value: erosionTex },
    uSunDir: { value: sunDir },
    uDefcon: { value: 0.0 },
    uTerrainSpan: { value: TERRAIN_SPAN },
  };

  const terrainMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.9,
      metalness: 0.02,
    })
  );

  terrainMat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, terrainUniforms);

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vWorldPos;
         varying vec3 vWorldNorm;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
         vec4 wpTerrain = modelMatrix * vec4(transformed, 1.0);
         vWorldPos = wpTerrain.xyz;
         vWorldNorm = normalize(mat3(modelMatrix) * normal);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         ${TERRAIN_NOISE_GLSL}
         uniform sampler2D uGrassTex;
         uniform sampler2D uDirtTex;
         uniform sampler2D uRockTex;
         uniform sampler2D uSnowTex;
         uniform sampler2D uErosionTex;
         uniform vec3 uSunDir;
         uniform float uDefcon;
         uniform float uTerrainSpan;
         varying vec3 vWorldPos;
         varying vec3 vWorldNorm;
         vec4 triplanarRock(vec3 p, vec3 n) {
           vec3 an = abs(n);
           an = pow(an, vec3(4.0));
           an /= max(an.x + an.y + an.z, 0.0001);
           vec4 tx = texture2D(uRockTex, p.zy * 0.042);
           vec4 ty = texture2D(uRockTex, p.xz * 0.042);
           vec4 tz = texture2D(uRockTex, p.xy * 0.042);
           return tx * an.x + ty * an.y + tz * an.z;
         }`
      )
      .replace(
        '#include <map_fragment>',
        `
         vec2 eUv = clamp((vWorldPos.xz + uTerrainSpan * 0.5) / uTerrainSpan, 0.001, 0.999);
         vec3 ero = texture2D(uErosionTex, eUv).rgb;
         float flowW = ero.g;
         float concavity = ero.b;
         float slope = 1.0 - clamp(vWorldNorm.y, 0.0, 1.0);
         float macro = fbm2(vWorldPos.xz * 0.014);

         vec2 uvGrass = vWorldPos.xz * 0.055;
         vec2 uvDirt = vWorldPos.xz * 0.068;
         vec2 uvSnow = vWorldPos.xz * 0.05;

         vec3 cGrass = texture2D(uGrassTex, uvGrass).rgb * (0.86 + 0.24 * macro);
         vec3 cDirt = texture2D(uDirtTex, uvDirt).rgb;
         vec3 cRock = triplanarRock(vWorldPos, normalize(vWorldNorm)).rgb;
         vec3 cSnow = texture2D(uSnowTex, uvSnow).rgb;

         // Liberio <-> Fort Slava military supply corridor roadbed
         vec2 railA = vec2(0.0, 0.0);
         vec2 railB = vec2(-250.0, -180.0);
         vec2 ab = railB - railA;
         float rt = clamp(dot(vWorldPos.xz - railA, ab) / dot(ab, ab), 0.0, 1.0);
         float distRail = length(vWorldPos.xz - (railA + ab * rt));
         float roadMask = 1.0 - smoothstep(4.5, 13.0, distRail);

         // Coastal limestone beach belt near waterline
         float beachMask = (1.0 - smoothstep(0.0, 2.6, vWorldPos.y)) * smoothstep(-3.0, -0.4, vWorldPos.y);
         float dirtW = clamp(smoothstep(0.14, 0.34, slope) * 0.55 + flowW * 0.65 + smoothstep(0.58, 0.85, macro) * 0.35 + roadMask * 0.9, 0.0, 1.0);
         float rockW = smoothstep(0.32, 0.56, slope + (macro - 0.5) * 0.14);
         float snowW = smoothstep(28.0, 44.0, vWorldPos.y + (macro - 0.5) * 7.0) * (1.0 - smoothstep(0.45, 0.72, slope));

         vec3 splatCol = mix(cGrass, cDirt, dirtW);
         splatCol = mix(splatCol, cRock, rockW);
         splatCol = mix(splatCol, vec3(0.68, 0.63, 0.52), beachMask * 0.78);
         splatCol = mix(splatCol, cSnow, snowW);

         float gullyAO = mix(1.0, 0.68, clamp((concavity - 0.48) * 1.8, 0.0, 1.0) * 0.85 + flowW * 0.42);
         splatCol *= gullyAO;

         float snowFactor = snowW;
         diffuseColor.rgb *= splatCol;
        `
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
         roughnessFactor = mix(0.92, 0.72, clamp(flowW * 0.4 + snowFactor * 0.6, 0.0, 1.0));`
      )
      .replace(
        '#include <fog_fragment>',
        `#include <fog_fragment>
         float distAerial = length(cameraPosition - vWorldPos);
         float aerial = 1.0 - exp(-distAerial * 0.00078);
         vec3 hazeCol = mix(vec3(0.34, 0.46, 0.60), vec3(0.38, 0.10, 0.07), uDefcon);
         gl_FragColor.rgb = mix(gl_FragColor.rgb, hazeCol, aerial * 0.64);`
      );
  };

  // --- 3x3 FRUSTUM-CULLED GEOMETRY LOD CLIPMAP TILES ---
  const terrainGroup = new THREE.Group();
  scene.add(terrainGroup);
  const terrainLods = [];
  const tempNorm = new THREE.Vector3();

  function buildTerrainTileGeo(tileSize, offsetX, offsetZ, segs) {
    const geo = new THREE.PlaneGeometry(tileSize, tileSize, segs, segs);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const norm = geo.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) + offsetX;
      const wz = pos.getZ(i) + offsetZ;
      pos.setY(i, sampleHeight(wx, wz));
      sampleNormal(wx, wz, tempNorm);
      norm.setXYZ(i, tempNorm.x, tempNorm.y, tempNorm.z);
    }
    pos.needsUpdate = true;
    norm.needsUpdate = true;
    geo.computeBoundingSphere();
    return trackGeo(geo);
  }

  const tileSpan = TERRAIN_SPAN / 3;
  const tileSegs = [96, 48, 22];
  const tileDistances = [0, 420, 760];
  for (let tz = -1; tz <= 1; tz++) {
    for (let tx = -1; tx <= 1; tx++) {
      const cx = tx * tileSpan;
      const cz = tz * tileSpan;
      const lod = new THREE.LOD();
      lod.position.set(cx, 0, cz);
      for (let lvl = 0; lvl < tileSegs.length; lvl++) {
        const g = buildTerrainTileGeo(tileSpan, cx, cz, tileSegs[lvl]);
        const mesh = new THREE.Mesh(g, terrainMat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = true;
        lod.addLevel(mesh, tileDistances[lvl]);
      }
      terrainGroup.add(lod);
      terrainLods.push(lod);
    }
  }

  // --- LIBERIO WATERWAY / RIVER SHADER ---
  const riverPointsElevated = riverCurve.getPoints(48).map((p) => {
    const h = sampleHeight(p.x, p.z);
    return new THREE.Vector3(p.x, Math.max(-1.05, h + 0.55), p.z);
  });
  const elevatedRiverCurve = new THREE.CatmullRomCurve3(riverPointsElevated);
  const riverGeo = trackGeo(new THREE.TubeGeometry(elevatedRiverCurve, 84, 3.2, 8, false));
  riverGeo.scale(1, 0.28, 1);

  const oceanUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: sunDir },
    uDefcon: { value: 0.0 },
  };

  const riverMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: oceanUniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        ${TERRAIN_NOISE_GLSL}
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform float uDefcon;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
          float flow = fbm2(vec2(vWorldPos.x * 0.14, vWorldPos.z * 0.14 - uTime * 0.9));
          vec3 baseCol = mix(vec3(0.05, 0.22, 0.34), vec3(0.14, 0.44, 0.58), flow);
          vec3 viewDir = normalize(cameraPosition - vWorldPos);
          float spec = pow(max(dot(normalize(uSunDir + viewDir), vec3(0.0, 1.0, 0.0)), 0.0), 48.0);
          vec3 col = baseCol + vec3(0.9, 0.85, 0.72) * spec * 0.65;
          col = mix(col, vec3(0.28, 0.08, 0.06), uDefcon * 0.32);
          float dCam = length(cameraPosition - vWorldPos);
          float fogA = 1.0 - exp(-dCam * 0.00072);
          col = mix(col, mix(vec3(0.32, 0.44, 0.58), vec3(0.36, 0.10, 0.07), uDefcon), fogA * 0.58);
          gl_FragColor = vec4(col, 0.84);
        }
      `,
    })
  );
  const riverMesh = new THREE.Mesh(riverGeo, riverMat);
  scene.add(riverMesh);

  // --- SHADED EASTERN OCEAN & HARBOR SEA SHADER ---
  const oceanGeo = trackGeo(new THREE.PlaneGeometry(1400, 1400, 128, 128));
  oceanGeo.rotateX(-Math.PI / 2);
  oceanGeo.translate(0, -1.2, 0);
  const oceanMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: oceanUniforms,
      vertexShader: `
        ${TERRAIN_NOISE_GLSL}
        uniform float uTime;
        varying vec3 vWorldPos;
        varying float vWave;
        void main() {
          vec3 p = position;
          float w = sin(p.x * 0.045 + uTime * 1.15) * 0.32 + cos(p.z * 0.038 - uTime * 0.95) * 0.28;
          p.y += w;
          vWave = w;
          vec4 wp = modelMatrix * vec4(p, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        ${TERRAIN_NOISE_GLSL}
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform float uDefcon;
        varying vec3 vWorldPos;
        varying float vWave;
        void main() {
          vec2 uv = vWorldPos.xz * 0.042;
          float n1 = fbm2(uv + vec2(uTime * 0.18, uTime * 0.11));
          float n2 = fbm2(uv * 2.1 - vec2(uTime * 0.24, -uTime * 0.15));
          vec3 nrm = normalize(vec3((n1 - 0.5) * 0.42, 1.0, (n2 - 0.5) * 0.42));
          vec3 viewDir = normalize(cameraPosition - vWorldPos);
          float fres = pow(1.0 - max(dot(viewDir, nrm), 0.0), 3.6);
          vec3 deepCol = mix(vec3(0.025, 0.085, 0.15), vec3(0.06, 0.02, 0.025), uDefcon * 0.55);
          vec3 shallowCol = mix(vec3(0.06, 0.22, 0.30), vec3(0.16, 0.06, 0.05), uDefcon * 0.5);
          vec3 skyRefl = mix(vec3(0.28, 0.46, 0.66), vec3(0.40, 0.14, 0.10), uDefcon);
          vec3 col = mix(deepCol, shallowCol, clamp(n1 * 0.7 + vWave * 0.35, 0.0, 1.0));
          col = mix(col, skyRefl, fres * 0.62);
          float spec = pow(max(dot(reflect(-uSunDir, nrm), viewDir), 0.0), 64.0);
          col += mix(vec3(1.0, 0.88, 0.68), vec3(1.0, 0.45, 0.25), uDefcon) * spec * 0.75;
          float dist = length(cameraPosition - vWorldPos);
          float aerial = 1.0 - exp(-dist * 0.00078);
          vec3 hazeCol = mix(vec3(0.34, 0.46, 0.60), vec3(0.38, 0.10, 0.07), uDefcon);
          col = mix(col, hazeCol, aerial * 0.68);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  scene.add(ocean);

  // Coastal Hydrographic Border Line matching Marley shoreline contour
  const coastPts = [];
  for (let z = -680; z <= 680; z += 24) {
    coastPts.push(new THREE.Vector3(getMarleyCoastX(z) - 8, 0.2, z));
  }
  const coastLine = new THREE.Line(
    trackGeo(new THREE.BufferGeometry().setFromPoints(coastPts)),
    trackMat(new THREE.LineBasicMaterial({ color: 0x99d6ff, transparent: true, opacity: 0.28 }))
  );
  scene.add(coastLine);

  const labelsContainer = q('labels-container');
  labelsContainer.innerHTML = '';
  const mapLabels = [];
  function create3DLabel(text, position, className) {
    const el = document.createElement('div');
    el.className = `map-label ${className}`;
    el.innerHTML = text;
    labelsContainer.appendChild(el);
    mapLabels.push({ el, pos: position, lastOpacity: -1 });
  }
  create3DLabel('THE EASTERN OCEAN >>', new THREE.Vector3(410, 12, -160), 'text-[#00ffff] text-xl font-bold tracking-[0.4em] opacity-40');
  create3DLabel('MARLEYAN CONTINENT', new THREE.Vector3(-320, 32, 40), 'text-[#0077ff] text-3xl font-bold tracking-[0.5em] opacity-40');

  // --- SHARED PBR MATERIALS FOR MARLEYAN ARCHITECTURE & MODELS ---
  const wallPBR = createWeatheredConcretePBR(14, 1.5);
  disposableTexs.push(wallPBR.map, wallPBR.normalMap, wallPBR.roughnessMap);
  const concreteMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: wallPBR.map,
      normalMap: wallPBR.normalMap,
      roughnessMap: wallPBR.roughnessMap,
      roughness: 0.88,
      metalness: 0.05,
    })
  );
  // Dedicated material per InstancedMesh to avoid Three.js r128 instanceColor shader-cache mismatch
  const cityWallMat = trackMat(concreteMat.clone());
  const internmentWallMat = trackMat(concreteMat.clone());

  const roofPBR = createRoofPBR(2, 2);
  disposableTexs.push(roofPBR.normalMap, roofPBR.roughnessMap);
  const roofMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      normalMap: roofPBR.normalMap,
      roughnessMap: roofPBR.roughnessMap,
      roughness: 0.72,
      metalness: 0.08,
    })
  );

  const darkSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3a434d,
      normalMap: wallPBR.normalMap,
      roughness: 0.44,
      metalness: 0.78,
    })
  );
  const hullSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5c6672,
      normalMap: wallPBR.normalMap,
      roughness: 0.48,
      metalness: 0.72,
    })
  );
  const airshipFabricMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd8dce2,
      normalMap: roofPBR.normalMap,
      roughness: 0.62,
      metalness: 0.16,
    })
  );
  const brassArmorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8f7448,
      roughness: 0.42,
      metalness: 0.72,
    })
  );

  // --- TWO-PART PBR INSTANCED MARLEYAN CITIES (GROUNDED ON ERODED TERRAIN) ---
  const rng = createSeededRng(7331);
  const citySpecs = [
    { x: 0, z: 0, count: 145, w: 2.6, hMax: 5.5, spread: 96, internment: true }, // Liberio Internment Zone
    { x: 50, z: 50, count: 95, w: 4.8, hMax: 12.5, spread: 108, internment: false }, // Liberio Main Capital
    { x: -60, z: -40, count: 105, w: 4.5, hMax: 10.5, spread: 106, internment: false }, // Western Quarter
    { x: -250, z: -180, count: 48, w: 3.8, hMax: 8.5, spread: 72, internment: false }, // Slava Garrison Houses
    { x: 120, z: 80, count: 72, w: 4.2, hMax: 9.5, spread: 92, internment: false }, // Warrior Cantonment
    { x: 245, z: -120, count: 88, w: 4.4, hMax: 10.0, spread: 84, internment: false }, // Port of Acirfa
    { x: -180, z: 220, count: 80, w: 4.0, hMax: 8.8, spread: 88, internment: false }, // Odiha Harbor Town
  ];
  const totalBuildings = citySpecs.reduce((acc, s) => acc + s.count, 0);

  const wallUnitGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
  wallUnitGeo.translate(0, 0.5, 0);
  const roofUnitGeo = trackGeo(new THREE.ConeGeometry(0.76, 0.72, 4));
  roofUnitGeo.rotateY(Math.PI / 4);
  roofUnitGeo.translate(0, 0.36, 0);

  const cityWallsInst = new THREE.InstancedMesh(wallUnitGeo, cityWallMat, totalBuildings);
  const cityRoofsInst = new THREE.InstancedMesh(roofUnitGeo, roofMat, totalBuildings);
  cityWallsInst.castShadow = true;
  cityWallsInst.receiveShadow = true;
  cityRoofsInst.castShadow = true;
  cityRoofsInst.receiveShadow = true;

  const buildingDummy = new THREE.Object3D();
  const roofDummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();
  let bIdx = 0;

  citySpecs.forEach((spec) => {
    for (let i = 0; i < spec.count; i++) {
      const px = spec.x + (rng() - 0.5) * spec.spread;
      const pz = spec.z + (rng() - 0.5) * spec.spread;
      const baseH = sampleHeight(px, pz);
      const bw = spec.w * (0.75 + rng() * 0.65);
      const bd = spec.w * (0.75 + rng() * 0.65);
      const bh = 2.0 + rng() * spec.hMax;
      const yaw = Math.floor(rng() * 4) * (Math.PI / 2) + (rng() - 0.5) * 0.14;
      const groundY = baseH < -0.4 ? -0.4 : baseH;

      buildingDummy.position.set(px, groundY - 0.4, pz);
      buildingDummy.rotation.set(0, yaw, 0);
      buildingDummy.scale.set(bw, bh, bd);
      buildingDummy.updateMatrix();
      cityWallsInst.setMatrixAt(bIdx, buildingDummy.matrix);

      if (spec.internment) {
        tmpColor.setHex(0x887968).offsetHSL((rng() - 0.5) * 0.04, 0, (rng() - 0.5) * 0.08);
      } else {
        tmpColor.setHex(0xd2cbc0).offsetHSL((rng() - 0.5) * 0.03, 0, (rng() - 0.5) * 0.08);
      }
      cityWallsInst.setColorAt(bIdx, tmpColor);

      roofDummy.position.set(px, groundY - 0.4 + bh, pz);
      roofDummy.rotation.set(0, yaw, 0);
      roofDummy.scale.set(bw * 1.06, Math.max(1.2, bw * 0.6), bd * 1.06);
      roofDummy.updateMatrix();
      cityRoofsInst.setMatrixAt(bIdx, roofDummy.matrix);

      if (spec.internment) {
        tmpColor.setHex(rng() > 0.4 ? 0x5c463c : 0x454a52);
      } else {
        tmpColor.setHex(rng() > 0.35 ? 0x8d4332 : 0x3b4856);
      }
      cityRoofsInst.setColorAt(bIdx, tmpColor);
      bIdx++;
    }
  });
  cityWallsInst.instanceMatrix.needsUpdate = true;
  if (cityWallsInst.instanceColor) cityWallsInst.instanceColor.needsUpdate = true;
  cityRoofsInst.instanceMatrix.needsUpdate = true;
  if (cityRoofsInst.instanceColor) cityRoofsInst.instanceColor.needsUpdate = true;
  scene.add(cityWallsInst);
  scene.add(cityRoofsInst);

  // --- LIBERIO INTERNMENT ZONE BRICK PERIMETER WALL & FORT SLAVA / ACIRFA / ODIHA LANDMARKS ---
  const landmarksGroup = new THREE.Group();
  scene.add(landmarksGroup);

  // Liberio Internment Wall Ring (radius 48)
  const wallSegCount = 24;
  const internmentWallGeo = trackGeo(new THREE.BoxGeometry(11.5, 4.2, 1.6));
  const internmentWallInst = new THREE.InstancedMesh(internmentWallGeo, internmentWallMat, wallSegCount);
  internmentWallInst.castShadow = true;
  internmentWallInst.receiveShadow = true;
  for (let i = 0; i < wallSegCount; i++) {
    const ang = (i / wallSegCount) * Math.PI * 2;
    const wx = Math.cos(ang) * 48;
    const wz = Math.sin(ang) * 48;
    const wy = sampleHeight(wx, wz);
    buildingDummy.position.set(wx, wy + 1.8, wz);
    buildingDummy.rotation.set(0, -ang + Math.PI / 2, 0);
    buildingDummy.scale.set(1, i % 6 === 0 ? 1.45 : 1.0, 1);
    buildingDummy.updateMatrix();
    internmentWallInst.setMatrixAt(i, buildingDummy.matrix);
  }
  internmentWallInst.instanceMatrix.needsUpdate = true;
  landmarksGroup.add(internmentWallInst);

  // Fort Slava Mountain Citadel (-250, -180)
  const slavaBaseY = sampleHeight(-250, -180);
  const slavaCitadel = new THREE.Group();
  slavaCitadel.position.set(-250, slavaBaseY, -180);
  const slavaKeep = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(16, 20, 10, 8)), concreteMat);
  slavaKeep.position.y = 5;
  slavaKeep.castShadow = true;
  slavaKeep.receiveShadow = true;
  const slavaDome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(11, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2)), darkSteelMat);
  slavaDome.position.y = 10;
  slavaDome.castShadow = true;
  const slavaRing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(46, 5.5, 46)), concreteMat);
  slavaRing.position.y = 2.6;
  slavaRing.castShadow = true;
  slavaRing.receiveShadow = true;
  slavaCitadel.add(slavaKeep, slavaDome, slavaRing);
  landmarksGroup.add(slavaCitadel);

  // Port of Acirfa Concrete Piers & Naval Cranes (250, -120)
  const acirfaPierGroup = new THREE.Group();
  const acirfaY = Math.max(0.2, sampleHeight(250, -120));
  for (let p = 0; p < 3; p++) {
    const pier = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(36, 2.2, 5.5)), concreteMat);
    pier.position.set(274, acirfaY - 0.5, -134 + p * 14);
    pier.castShadow = true;
    pier.receiveShadow = true;
    acirfaPierGroup.add(pier);
    const crane = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2, 9, 2)), darkSteelMat);
    crane.position.set(264, acirfaY + 4, -134 + p * 14);
    crane.castShadow = true;
    acirfaPierGroup.add(crane);
  }
  landmarksGroup.add(acirfaPierGroup);

  // Odiha Harbor Seaplane Hangar & Slipway (-180, 220)
  const odihaY = sampleHeight(-180, 220);
  const odihaHangar = new THREE.Group();
  odihaHangar.position.set(-180, odihaY, 220);
  const hangarArch = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(8.5, 8.5, 22, 16, 1, false, 0, Math.PI)), hullSteelMat);
  hangarArch.rotation.z = Math.PI / 2;
  hangarArch.rotation.y = Math.PI / 2;
  hangarArch.position.y = 1.5;
  hangarArch.castShadow = true;
  hangarArch.receiveShadow = true;
  const slipway = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(16, 1.4, 24)), concreteMat);
  slipway.position.set(0, -0.4, 18);
  slipway.rotation.x = 0.08;
  slipway.receiveShadow = true;
  odihaHangar.add(hangarArch, slipway);
  landmarksGroup.add(odihaHangar);

  // --- PBR AGRICULTURAL FARMLANDS (GROUNDED INSTANCED MESH) ---
  const farmCenters = [
    [-150, 50, 40],
    [-200, 150, 50],
    [50, 250, 30],
    [100, -200, 40],
    [-50, -250, 60],
  ];
  const totalFarms = farmCenters.reduce((a, b) => a + b[2], 0);
  const farmGeo = trackGeo(new THREE.BoxGeometry(1, 0.35, 1));
  const farmMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      normalMap: roofPBR.normalMap,
      roughness: 0.92,
      metalness: 0.0,
    })
  );
  const farmInstanced = new THREE.InstancedMesh(farmGeo, farmMat, totalFarms);
  farmInstanced.receiveShadow = true;
  const farmDummy = new THREE.Object3D();
  const upVec = new THREE.Vector3(0, 1, 0);
  const slopeNorm = new THREE.Vector3();
  let fIdx = 0;
  farmCenters.forEach(([fx, fz, count]) => {
    for (let i = 0; i < count; i++) {
      const px = fx + (rng() - 0.5) * 150;
      const pz = fz + (rng() - 0.5) * 150;
      const fy = sampleHeight(px, pz);
      const w = 14 + rng() * 22;
      const d = 14 + rng() * 22;
      farmDummy.position.set(px, fy + 0.12, pz);
      sampleNormal(px, pz, slopeNorm);
      farmDummy.quaternion.setFromUnitVectors(upVec, slopeNorm);
      farmDummy.rotateY((rng() - 0.5) * 0.45);
      farmDummy.scale.set(w, 1, d);
      farmDummy.updateMatrix();
      farmInstanced.setMatrixAt(fIdx, farmDummy.matrix);
      tmpColor.setHex(rng() > 0.4 ? 0x4b6935 : 0x6f683a).offsetHSL((rng() - 0.5) * 0.03, 0, (rng() - 0.5) * 0.06);
      farmInstanced.setColorAt(fIdx, tmpColor);
      fIdx++;
    }
  });
  farmInstanced.instanceMatrix.needsUpdate = true;
  if (farmInstanced.instanceColor) farmInstanced.instanceColor.needsUpdate = true;
  scene.add(farmInstanced);

  // --- MULTI-PART COASTAL ANTI-AIR CONCRETE TURRETS (PBR) ---
  const turrets = [];
  const turretGroup = new THREE.Group();
  scene.add(turretGroup);
  const turretBaseGeo = trackGeo(new THREE.CylinderGeometry(3.2, 4.4, 3.2, 8));
  const turretCupolaGeo = trackGeo(new THREE.SphereGeometry(2.5, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2));
  const turretBarrelGeo = trackGeo(new THREE.CylinderGeometry(0.42, 0.55, 12.5, 8));
  turretBarrelGeo.translate(0, 6.25, 0);
  turretBarrelGeo.rotateX(Math.PI / 2);

  function createTurret(x, z) {
    const ty = sampleHeight(x, z);
    const base = new THREE.Mesh(turretBaseGeo, concreteMat);
    base.castShadow = true;
    base.receiveShadow = true;
    const cupola = new THREE.Mesh(turretCupolaGeo, darkSteelMat);
    cupola.position.y = 1.6;
    cupola.castShadow = true;

    const barrelPivot = new THREE.Group();
    barrelPivot.position.y = 2.0;
    const barrelLeft = new THREE.Mesh(turretBarrelGeo, darkSteelMat);
    barrelLeft.position.x = -0.85;
    barrelLeft.castShadow = true;
    const barrelRight = new THREE.Mesh(turretBarrelGeo, darkSteelMat);
    barrelRight.position.x = 0.85;
    barrelRight.castShadow = true;
    barrelPivot.add(barrelLeft, barrelRight);

    const group = new THREE.Group();
    group.add(base, cupola, barrelPivot);
    group.position.set(x, ty + 1.4, z);
    turretGroup.add(group);
    turrets.push({ group, barrel: barrelPivot });
  }
  createTurret(-230, -160);
  createTurret(-270, -180);
  createTurret(220, -120);
  createTurret(260, -130);

  // --- ARMORED WAR TRAIN NETWORK (TERRAIN-FOLLOWING BALLAST & MULTI-CAR TRAIN) ---
  const trainGroup = new THREE.Group();
  scene.add(trainGroup);
  const rawRailWaypoints = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(-120, 0, -90),
    new THREE.Vector3(-250, 0, -180),
  ];
  const baseRailCurve = new THREE.CatmullRomCurve3(rawRailWaypoints);
  const sampledRailPts = baseRailCurve.getPoints(48).map((p) => {
    const y = sampleHeight(p.x, p.z);
    return new THREE.Vector3(p.x, y + 1.1, p.z);
  });
  const railCurve = new THREE.CatmullRomCurve3(sampledRailPts);

  const railGeo = trackGeo(new THREE.TubeGeometry(railCurve, 80, 1.35, 6, false));
  railGeo.scale(1, 0.35, 1);
  const railMesh = new THREE.Mesh(railGeo, darkSteelMat);
  railMesh.castShadow = true;
  railMesh.receiveShadow = true;
  trainGroup.add(railMesh);

  // Procedural Multi-Part Armored Train Model (Locomotive + Armored Boiler + Artillery Car)
  const armoredTrain = new THREE.Group();
  const locoBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.4, 2.8, 9.5)), darkSteelMat);
  locoBody.position.y = 1.6;
  locoBody.castShadow = true;
  const locoProw = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.3, 3.6, 4)), hullSteelMat);
  locoProw.rotation.x = Math.PI / 2;
  locoProw.rotation.z = Math.PI / 4;
  locoProw.position.set(0, 1.5, 6.2);
  const smokestack = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.45, 0.65, 2.2, 8)), darkSteelMat);
  smokestack.position.set(0, 3.6, 2.6);
  const turretCar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 2.4, 7.5)), brassArmorMat);
  turretCar.position.set(0, 1.4, -9.2);
  turretCar.castShadow = true;
  const trainGun = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.36, 5.2, 8)), darkSteelMat);
  trainGun.rotation.x = Math.PI / 2;
  trainGun.position.set(0, 3.0, -7.8);
  armoredTrain.add(locoBody, locoProw, smokestack, turretCar, trainGun);
  trainGroup.add(armoredTrain);
  let trainProgress = 0;

  // GPU Shader Rain (Zero CPU per-frame loop!)
  const rainGeo = trackGeo(new THREE.BufferGeometry());
  const rainCount = 1500;
  const rainPos = new Float32Array(rainCount * 3);
  for (let i = 0; i < rainCount * 3; i += 3) {
    rainPos[i] = (Math.random() - 0.5) * 1400;
    rainPos[i + 1] = Math.random() * 400;
    rainPos[i + 2] = (Math.random() - 0.5) * 1400;
  }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: { uTime: oceanUniforms.uTime },
      transparent: true,
      depthWrite: false,
      vertexShader: `
        uniform float uTime;
        void main() {
          vec3 p = position;
          p.y = mod(p.y - uTime * 220.0, 400.0);
          vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = clamp(320.0 / -mvPosition.z, 1.0, 3.5);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          gl_FragColor = vec4(0.58, 0.76, 0.96, 0.42 * (1.0 - d * 2.0));
        }
      `,
    })
  );
  const rain = new THREE.Points(rainGeo, rainMat);
  scene.add(rain);

  // --- MULTI-PART PROCEDURAL ZEPPELIN FLEET (PBR MODELS) ---
  const airships = [];
  const airshipGroupContainer = new THREE.Group();
  scene.add(airshipGroupContainer);
  const zeppelinEnvelopeGeo = trackGeo(new THREE.SphereGeometry(5.6, 18, 14));
  zeppelinEnvelopeGeo.scale(1, 1, 3.2);
  const zeppelinGondolaGeo = trackGeo(new THREE.BoxGeometry(2.2, 2.0, 8.5));
  const zeppelinFinVGeo = trackGeo(new THREE.BoxGeometry(0.35, 6.2, 5.0));
  const zeppelinFinHGeo = trackGeo(new THREE.BoxGeometry(6.8, 0.35, 5.0));
  const zeppelinHitGeo = trackGeo(new THREE.BoxGeometry(16, 16, 32));
  const navLightGeo = trackGeo(new THREE.SphereGeometry(1.1, 8, 8));
  const navLightMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xff1a1a }));
  const hitBoxMat = trackMat(new THREE.MeshBasicMaterial({ visible: false }));

  for (let i = 0; i < 8; i++) {
    const shipGroup = new THREE.Group();
    const hull = new THREE.Mesh(zeppelinEnvelopeGeo, airshipFabricMat);
    hull.castShadow = true;
    const gondola = new THREE.Mesh(zeppelinGondolaGeo, darkSteelMat);
    gondola.position.set(0, -5.8, 1.5);
    gondola.castShadow = true;
    const finV = new THREE.Mesh(zeppelinFinVGeo, hullSteelMat);
    finV.position.set(0, 0, -14.5);
    const finH = new THREE.Mesh(zeppelinFinHGeo, hullSteelMat);
    finH.position.set(0, 0, -14.5);

    const navLight = new THREE.Mesh(navLightGeo, navLightMat);
    navLight.position.set(0, -6.8, -4.5);
    const hitBox = new THREE.Mesh(zeppelinHitGeo, hitBoxMat);

    shipGroup.add(hull, gondola, finV, finH, navLight, hitBox);
    shipGroup.position.set((rng() - 0.5) * 760, 96 + rng() * 48, (rng() - 0.5) * 760);
    shipGroup.userData = { type: 'ZEPPELIN PATROL', speed: 0.4 + rng() * 0.5, angle: rng() * Math.PI * 2, navLight };
    airshipGroupContainer.add(shipGroup);
    airships.push(shipGroup);
  }

  // --- MULTI-PART PROCEDURAL STEEL DREADNOUGHT FLEET (PBR MODELS) ---
  const navalGroup = new THREE.Group();
  scene.add(navalGroup);
  const navalOrbs = [];
  const shipHullGeo = trackGeo(new THREE.BoxGeometry(4.4, 2.8, 13.5));
  const shipBowGeo = trackGeo(new THREE.ConeGeometry(2.6, 5.4, 4));
  shipBowGeo.rotateX(Math.PI / 2);
  shipBowGeo.rotateZ(Math.PI / 4);
  const shipBridgeGeo = trackGeo(new THREE.BoxGeometry(2.4, 4.2, 4.0));
  const shipStackGeo = trackGeo(new THREE.CylinderGeometry(0.6, 0.75, 3.6, 8));
  const shipTurretGeo = trackGeo(new THREE.BoxGeometry(1.9, 1.3, 2.2));
  const shipGunGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 3.8, 6));
  shipGunGeo.rotateX(Math.PI / 2);
  const shipHitGeo = trackGeo(new THREE.BoxGeometry(16, 16, 22));

  function createNavalRoute(startVec, endVec, colorHex) {
    const mid = startVec.clone().lerp(endVec, 0.5);
    mid.y = -0.8;
    const curve = new THREE.QuadraticBezierCurve3(startVec, mid, endVec);
    const points = curve.getPoints(80);
    const line = new THREE.Line(
      trackGeo(new THREE.BufferGeometry().setFromPoints(points)),
      trackMat(new THREE.LineDashedMaterial({ color: colorHex, dashSize: 4, gapSize: 2, transparent: true, opacity: 0.42 }))
    );
    line.computeLineDistances();
    navalGroup.add(line);

    const shipCluster = new THREE.Group();
    const hull = new THREE.Mesh(shipHullGeo, hullSteelMat);
    hull.castShadow = true;
    hull.receiveShadow = true;
    const bow = new THREE.Mesh(shipBowGeo, hullSteelMat);
    bow.position.z = 9.4;
    bow.castShadow = true;
    const bridge = new THREE.Mesh(shipBridgeGeo, darkSteelMat);
    bridge.position.set(0, 3.2, -0.8);
    bridge.castShadow = true;
    const stack = new THREE.Mesh(shipStackGeo, darkSteelMat);
    stack.position.set(0, 3.6, -3.5);
    const foreTurret = new THREE.Mesh(shipTurretGeo, brassArmorMat);
    foreTurret.position.set(0, 2.0, 4.2);
    const foreBarrels = new THREE.Mesh(shipGunGeo, darkSteelMat);
    foreBarrels.position.set(0, 2.1, 6.4);

    const hitBox = new THREE.Mesh(shipHitGeo, hitBoxMat);

    shipCluster.add(hull, bow, bridge, stack, foreTurret, foreBarrels, hitBox);
    shipCluster.userData = { type: 'DREADNOUGHT CLASS', speed: 0.0008 + rng() * 0.0012 };
    navalGroup.add(shipCluster);

    navalOrbs.push({ curve, ship: shipCluster, progress: rng(), speed: shipCluster.userData.speed });
  }
  createNavalRoute(new THREE.Vector3(300, -0.8, -300), new THREE.Vector3(490, -0.8, -120), 0x00ffff);
  createNavalRoute(new THREE.Vector3(320, -0.8, 250), new THREE.Vector3(490, -0.8, 150), 0x00ffff);
  createNavalRoute(new THREE.Vector3(320, -0.8, 0), new THREE.Vector3(475, -0.8, 0), 0x00ffff);

  // Nodes (Positioned clearly above sculpted terrain)
  const nodes = [];
  const nodeGroup = new THREE.Group();
  scene.add(nodeGroup);
  mapData.forEach((data) => {
    const core = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(15, 16, 16)), trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff })));
    const ringMat = trackMat(new THREE.MeshBasicMaterial({ color: data.color, transparent: true, opacity: 1.0 }));
    const ring1 = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(data.id === 'paradis' ? 40 : 22, 3.5, 8, 32)), ringMat);
    ring1.rotation.x = Math.PI / 2;
    const ring2 = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(data.id === 'paradis' ? 50 : 30, 3.5, 8, 32)), ringMat);
    ring2.rotation.y = Math.PI / 2;
    const groundY = Math.max(0, sampleHeight(data.x, data.z));
    const node = new THREE.Group();
    node.add(core);
    node.add(ring1);
    node.add(ring2);
    node.position.set(data.x, groundY + 18, data.z);
    node.userData = data;
    const hitBox = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(data.id === 'paradis' ? 80 : 40, 8, 8)), hitBoxMat);
    hitBox.userData = data;
    node.add(hitBox);
    nodeGroup.add(node);
    nodes.push(node);
    create3DLabel(`[ ${data.name.toUpperCase()} ]`, new THREE.Vector3(data.x, groundY - 2, data.z), 'text-white text-xs opacity-90 tracking-widest font-bold');
  });

  // Eldian Threat Heatmap
  const heatmapGroup = new THREE.Group();
  scene.add(heatmapGroup);
  heatmapGroup.visible = false;
  function createHeatmapZone(x, z, radius) {
    const hy = Math.max(0.5, sampleHeight(x, z) + 1.4);
    const heatGeo = trackGeo(new THREE.CircleGeometry(radius, 36));
    const heatMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xff1a1a, transparent: true, opacity: 0.34, side: THREE.DoubleSide }));
    const heatPlane = new THREE.Mesh(heatGeo, heatMat);
    heatPlane.rotation.x = -Math.PI / 2;
    heatPlane.position.set(x, hy, z);
    heatmapGroup.add(heatPlane);
  }
  createHeatmapZone(0, 0, 60);
  createHeatmapZone(120, 80, 45);

  const heatmapBtn = q('heatmap-btn');
  const onHeatmapClick = (e) => {
    heatmapGroup.visible = !heatmapGroup.visible;
    e.currentTarget.classList.toggle('active');
  };
  heatmapBtn.addEventListener('click', onHeatmapClick);

  const activeEffects = [];

  addInterval(() => {
    const x = (Math.random() - 0.5) * 1000;
    const z = (Math.random() - 0.5) * 1000;
    const y = Math.max(2, sampleHeight(x, z) + 4);
    const pingGeo = trackGeo(new THREE.RingGeometry(1, 4, 32));
    const pingMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xff1a1a, transparent: true, opacity: 1, side: THREE.DoubleSide }));
    const ping = new THREE.Mesh(pingGeo, pingMat);
    ping.rotation.x = -Math.PI / 2;
    ping.position.set(x, y, z);
    scene.add(ping);
    activeEffects.push({ mesh: ping, type: 'ping', age: 0, maxAge: 100 });
  }, 12000);

  const raycaster = new THREE.Raycaster();
  const mouse = new THREE.Vector2();
  const reticle = q('target-reticle');
  const tooltip = q('asset-tooltip');
  const defconBadge = q('defcon-badge');
  const binoEl = q('binocular-overlay');
  let lastBinoOpacity = -1;
  let hoveredNode = null;
  let selectedNode = null;
  let isParadisMode = false;
  let typeInterval;

  const defconTargets = [skyUniforms.uDefcon, terrainUniforms.uDefcon, oceanUniforms.uDefcon];
  if (cinemaPass) defconTargets.push(cinemaPass.uniforms.uDefcon);

  function setDefcon(level) {
    if (level === 1) {
      defconBadge.textContent = 'DEFCON 1: ACTIVE CONFLICT';
      defconBadge.classList.add('defcon-1');
      gsap.to(scene.fog.color, { r: 0.22, g: 0.05, b: 0.04, duration: 1.2 });
      gsap.to(defconTargets, { value: 1.0, duration: 1.2 });
    } else {
      defconBadge.textContent = 'DEFCON 4: SECURE';
      defconBadge.classList.remove('defcon-1');
      gsap.to(scene.fog.color, { r: 0.075, g: 0.141, b: 0.212, duration: 1.2 });
      gsap.to(defconTargets, { value: 0.0, duration: 1.2 });
    }
  }

  function shiftPalette(toParadis) {
    if (toParadis && !isParadisMode) {
      isParadisMode = true;
      rootEl.style.setProperty('--radar-primary', '#ff1a1a');
      sweepMat.uniforms.uColor.value.setHex(0xff1a1a);
      setDefcon(1);
      gsap.to(gridHelper.material.color, { r: 0.22, g: 0.0, b: 0.0, duration: 1.2 });
    } else if (!toParadis && isParadisMode) {
      isParadisMode = false;
      rootEl.style.setProperty('--radar-primary', '#00ffff');
      sweepMat.uniforms.uColor.value.setHex(0x00ffff);
      setDefcon(4);
      gsap.to(gridHelper.material.color, { r: 0.0, g: 0.46, b: 1.0, duration: 1.2 });
    }
  }

  const onMouseMove = (e) => {
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
    reticle.style.setProperty('--rx', `${e.clientX}px`);
    reticle.style.setProperty('--ry', `${e.clientY}px`);
    raycaster.setFromCamera(mouse, camera);

    const nodeIntersects = raycaster.intersectObjects(nodeGroup.children, true);
    if (nodeIntersects.length > 0) {
      const object = nodeIntersects[0].object.parent;
      if (hoveredNode !== object) {
        hoveredNode = object;
        document.body.style.cursor = 'crosshair';
        reticle.classList.add('active');
        gsap.to(hoveredNode.scale, { x: 1.5, y: 1.5, z: 1.5, duration: 0.3, ease: 'back.out(1.7)' });
      }
    } else if (hoveredNode) {
      gsap.to(hoveredNode.scale, { x: 1, y: 1, z: 1, duration: 0.3 });
      hoveredNode = null;
      document.body.style.cursor = 'default';
      reticle.classList.remove('active');
    }

    let hitAsset = null;
    const assetIntersects = raycaster.intersectObjects([...airshipGroupContainer.children, ...navalGroup.children], true);
    if (assetIntersects.length > 0) {
      let obj = assetIntersects[0].object;
      while (obj && !obj.userData.type) obj = obj.parent;
      if (obj && obj.userData.type) {
        hitAsset = obj;
        tooltip.innerHTML = `[ ] ${obj.userData.type}<br>VELOCITY: ${(obj.userData.speed * 100).toFixed(1)} KTS`;
        tooltip.style.opacity = 1;
        tooltip.style.transform = `translate3d(${e.clientX + 20}px, ${e.clientY + 20}px, 0)`;
      }
    }
    if (!hitAsset) tooltip.style.opacity = 0;
  };

  const onDblClick = (e) => {
    if (e.target.tagName === 'BUTTON' || e.target.tagName === 'A' || e.target.tagName === 'INPUT' || e.target.id === 'defcon-badge') return;
    raycaster.setFromCamera(mouse, camera);
    const intersects = raycaster.intersectObjects([...terrainLods, ocean], true);
    if (intersects.length > 0) {
      const pt = intersects[0].point;
      const ringGeo = trackGeo(new THREE.RingGeometry(3, 6, 32));
      const ringMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffaa00, transparent: true, opacity: 1, side: THREE.DoubleSide }));
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(pt.x, pt.y + 2, pt.z);
      scene.add(ring);
      activeEffects.push({ mesh: ring, type: 'artillery', age: 0, maxAge: 60 });
      setDefcon(1);
    }
  };

  const onClick = (e) => {
    if (e.target.tagName === 'BUTTON' || e.target.tagName === 'A' || e.target.tagName === 'INPUT' || e.target.id === 'defcon-badge') return;
    if (hoveredNode) {
      selectedNode = hoveredNode;
      const data = selectedNode.userData;
      if (data.id === 'paradis') {
        shiftPalette(true);
        q('hud-title').textContent = data.name;
        q('hud-status').textContent = 'CLASSIFICATION: ' + data.status;
        q('hud-def').textContent = 'DEFENSE: ' + data.defense;
        q('data-panel').classList.add('active');
        typeWriter('INITIATING SATELLITE TRANSFER TO PARADIS COMMAND...', q('hud-desc'));

        gsap.to(camera.position, {
          x: selectedNode.position.x - 80,
          y: selectedNode.position.y + 30,
          z: selectedNode.position.z + 30,
          duration: 1.4,
          ease: 'power3.in',
        });
        gsap.to(controls.target, {
          x: selectedNode.position.x,
          y: selectedNode.position.y,
          z: selectedNode.position.z,
          duration: 1.4,
          ease: 'power3.in',
          onComplete: () => {
            navigate('/maps');
          },
        });
        return;
      }
      shiftPalette(false);
      openHUD(data);
      gsap.to(camera.position, { x: selectedNode.position.x + 50, y: selectedNode.position.y + 80, z: selectedNode.position.z + 100, duration: 1.5, ease: 'power3.inOut' });
      gsap.to(controls.target, {
        x: selectedNode.position.x,
        y: selectedNode.position.y,
        z: selectedNode.position.z,
        duration: 1.5,
        ease: 'power3.inOut',
        onUpdate: () => controls.update(),
      });
    }
  };

  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('dblclick', onDblClick);
  window.addEventListener('click', onClick);

  let titanRainTriggered = false;
  const titanDrops = [];
  const titanRainBtn = q('titan-rain-btn');
  const onTitanRain = () => {
    titanRainTriggered = true;
    titanRainBtn.style.display = 'none';
    setDefcon(1);
    airships.forEach((ship) => {
      ship.userData.target = new THREE.Vector3(-250 + (Math.random() - 0.5) * 80, 95 + Math.random() * 25, -180 + (Math.random() - 0.5) * 80);
      ship.userData.hasDropped = false;
    });
  };
  titanRainBtn.addEventListener('click', onTitanRain);

  function typeWriter(text, el) {
    clearInterval(typeInterval);
    el.innerHTML = '';
    q('hud-cursor').style.display = 'inline-block';
    let i = 0;
    typeInterval = addInterval(() => {
      if (i < text.length) el.innerHTML += text.charAt(i++);
      else clearInterval(typeInterval);
    }, 14);
  }

  function openHUD(data) {
    q('hud-title').textContent = data.name;
    q('hud-status').textContent = 'CLASSIFICATION: ' + data.status;
    q('hud-def').textContent = 'DEFENSE: ' + data.defense;
    q('data-panel').classList.add('active');
    typeWriter(data.desc, q('hud-desc'));
  }

  const closePanelBtn = q('close-panel');
  const onClosePanel = () => {
    selectedNode = null;
    q('data-panel').classList.remove('active');
    clearInterval(typeInterval);
    q('hud-desc').innerHTML = '';
    if (isParadisMode) {
      shiftPalette(false);
      gsap.to(camera.position, { x: -80, y: 280, z: 320, duration: 1.5 });
      gsap.to(controls.target, { x: 0, y: 0, z: 0, duration: 1.5 });
    }
  };
  closePanelBtn.addEventListener('click', onClosePanel);

  const focusBtn = q('focus-btn');
  const onFocus = () => {
    if (selectedNode) {
      gsap.to(camera.position, { x: selectedNode.position.x + 50, y: selectedNode.position.y + 80, z: selectedNode.position.z + 100, duration: 1.5, ease: 'power3.inOut' });
    }
  };
  focusBtn.addEventListener('click', onFocus);

  const onResize = () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    if (composer) composer.setSize(window.innerWidth, window.innerHeight);
  };
  window.addEventListener('resize', onResize);

  const clock = new THREE.Clock();
  const tempV = new THREE.Vector3();
  let animId = null;

  function animate() {
    animId = requestAnimationFrame(animate);
    const t = clock.getElapsedTime();
    oceanUniforms.uTime.value = t;
    sweepMat.uniforms.uTime.value = t;
    if (cinemaPass) cinemaPass.uniforms.uTime.value = t;
    controls.update();

    controls.target.x = THREE.MathUtils.clamp(controls.target.x, -450, 450);
    controls.target.z = THREE.MathUtils.clamp(controls.target.z, -550, 550);

    const dist = camera.position.distanceTo(controls.target);
    const nextBinoOpacity = dist < 200 ? Number((1 - dist / 200).toFixed(2)) : 0;
    if (nextBinoOpacity !== lastBinoOpacity) {
      binoEl.style.opacity = nextBinoOpacity;
      lastBinoOpacity = nextBinoOpacity;
    }

    gridEl.style.transform = `translate3d(${camera.position.x * 0.1}px, ${camera.position.z * 0.1}px, 0)`;

    trainProgress += 0.0015;
    if (trainProgress > 1) trainProgress = 0;
    const trainPt = railCurve.getPointAt(trainProgress);
    const trainNextPt = railCurve.getPointAt(Math.min(trainProgress + 0.01, 1));
    armoredTrain.position.copy(trainPt);
    armoredTrain.lookAt(trainNextPt);

    for (let i = 0; i < airships.length; i++) {
      const shipGroup = airships[i];
      if (titanRainTriggered && shipGroup.userData.target) {
        const dx = shipGroup.userData.target.x - shipGroup.position.x;
        const dz = shipGroup.userData.target.z - shipGroup.position.z;
        const distToTarget = Math.sqrt(dx * dx + dz * dz);

        if (distToTarget > 5) {
          shipGroup.userData.angle = Math.atan2(dz, dx);
        } else if (!shipGroup.userData.hasDropped) {
          shipGroup.userData.hasDropped = true;
          const titanGeo = trackGeo(new THREE.SphereGeometry(1.8, 8, 8));
          const titanMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffaa00 }));
          const titan = new THREE.Mesh(titanGeo, titanMat);
          titan.position.copy(shipGroup.position);
          titan.userData.velocity = -0.5;
          scene.add(titan);
          titanDrops.push(titan);
        }
      }

      const dx = Math.cos(shipGroup.userData.angle) * shipGroup.userData.speed;
      const dz = Math.sin(shipGroup.userData.angle) * shipGroup.userData.speed;
      shipGroup.position.x += dx;
      shipGroup.position.z += dz;

      if (
        !titanRainTriggered &&
        (shipGroup.position.x > 800 || shipGroup.position.x < -800 || shipGroup.position.z > 800 || shipGroup.position.z < -800)
      ) {
        shipGroup.position.set((Math.random() - 0.5) * 760, 96 + Math.random() * 48, (Math.random() - 0.5) * 760);
      }

      shipGroup.lookAt(shipGroup.position.x + dx, shipGroup.position.y, shipGroup.position.z + dz);
      if (shipGroup.userData.navLight) shipGroup.userData.navLight.visible = Math.sin(t * 8) > 0;
    }

    for (let i = titanDrops.length - 1; i >= 0; i--) {
      const drop = titanDrops[i];
      drop.position.y += drop.userData.velocity;
      drop.userData.velocity -= 0.05;
      const impactY = Math.max(0, sampleHeight(drop.position.x, drop.position.z));
      if (drop.position.y <= impactY) {
        scene.remove(drop);
        titanDrops.splice(i, 1);

        const ringGeo = trackGeo(new THREE.RingGeometry(2, 6, 16));
        const ringMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffaa00, transparent: true, side: THREE.DoubleSide }));
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(drop.position.x, impactY + 1.2, drop.position.z);
        scene.add(ring);
        activeEffects.push({ mesh: ring, type: 'titanImpact', age: 0, maxAge: 80 });
      }
    }

    for (let i = 0; i < navalOrbs.length; i++) {
      const route = navalOrbs[i];
      route.progress += route.speed;
      if (route.progress > 1) route.progress = 0;
      const currPos = route.curve.getPointAt(route.progress);
      const nextPos = route.curve.getPointAt(Math.min(route.progress + 0.01, 1));
      route.ship.position.copy(currPos);
      route.ship.lookAt(nextPos);
    }

    for (let ti = 0; ti < turrets.length; ti++) {
      const turret = turrets[ti];
      let closestDist = 300;
      let target = null;
      for (let i = 0; i < airships.length; i++) {
        const d = turret.group.position.distanceTo(airships[i].position);
        if (d < closestDist) {
          closestDist = d;
          target = airships[i];
        }
      }
      for (let i = 0; i < navalOrbs.length; i++) {
        const d = turret.group.position.distanceTo(navalOrbs[i].ship.position);
        if (d < closestDist) {
          closestDist = d;
          target = navalOrbs[i].ship;
        }
      }
      if (target) turret.barrel.lookAt(target.position);
    }

    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      n.children[1].rotation.z += 0.02;
      n.children[2].rotation.x -= 0.02;
      if (hoveredNode !== n && selectedNode !== n) {
        const s = 1 + Math.sin(t * 2 + n.position.x) * 0.05;
        n.scale.set(s, s, s);
      }
    }

    for (let i = activeEffects.length - 1; i >= 0; i--) {
      const fx = activeEffects[i];
      fx.age++;
      if (fx.type === 'artillery') {
        fx.mesh.scale.set(1 + fx.age * 0.8, 1 + fx.age * 0.8, 1);
      } else if (fx.type === 'ping') {
        fx.mesh.scale.set(1 + fx.age * 0.3, 1 + fx.age * 0.3, 1);
      } else if (fx.type === 'titanImpact') {
        fx.mesh.scale.set(1 + fx.age * 0.2, 1 + fx.age * 0.2, 1);
      }
      fx.mesh.material.opacity = 1 - fx.age / fx.maxAge;
      if (fx.age >= fx.maxAge) {
        scene.remove(fx.mesh);
        activeEffects.splice(i, 1);
      }
    }

    for (let i = 0; i < mapLabels.length; i++) {
      const lbl = mapLabels[i];
      tempV.copy(lbl.pos).project(camera);
      if (tempV.z > 1) {
        if (lbl.lastOpacity !== 0) {
          lbl.el.style.opacity = '0';
          lbl.lastOpacity = 0;
        }
      } else {
        const sx = (tempV.x * 0.5 + 0.5) * window.innerWidth;
        const sy = (tempV.y * -0.5 + 0.5) * window.innerHeight;
        lbl.el.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -50%)`;
        if (lbl.lastOpacity !== 1) {
          lbl.el.style.opacity = '1';
          lbl.lastOpacity = 1;
        }
      }
    }

    if (composer) composer.render();
    else renderer.render(scene, camera);
  }
  animate();

  // --- LOCAL TACTICAL A.I. LOGIC ---
  const toggleAiBtn = q('toggle-ai-btn');
  const aiTerminal = q('ai-terminal');
  const closeAiBtn = q('close-ai-btn');
  const aiInput = q('ai-input');
  const aiSendBtn = q('ai-send-btn');
  const aiChatBox = q('ai-chat-box');

  const onToggleAi = () => aiTerminal.classList.toggle('hidden');
  const onCloseAi = () => aiTerminal.classList.add('hidden');
  toggleAiBtn.addEventListener('click', onToggleAi);
  closeAiBtn.addEventListener('click', onCloseAi);

  function sendAiQuery() {
    const query = aiInput.value.trim();
    if (!query) return;

    const userMsg = document.createElement('div');
    userMsg.className = 'text-white self-end bg-gray-800 bg-opacity-50 p-2 border-r-2 border-white max-w-[80%]';
    userMsg.textContent = query;
    aiChatBox.appendChild(userMsg);
    aiInput.value = '';
    aiChatBox.scrollTop = aiChatBox.scrollHeight;

    const loadingMsg = document.createElement('div');
    loadingMsg.className = 'text-[var(--radar-primary)] self-start p-2 max-w-[80%] animate-pulse';
    loadingMsg.innerHTML = '> PROCESSING<span class="cursor"></span>';
    aiChatBox.appendChild(loadingMsg);
    aiChatBox.scrollTop = aiChatBox.scrollHeight;

    addTimeout(() => {
      if (loadingMsg.parentNode === aiChatBox) aiChatBox.removeChild(loadingMsg);

      let aiText = 'RECORD NOT FOUND. Please specify parameters regarding Paradis, Warrior Unit, or Fleet Status.';
      const lowerQuery = query.toLowerCase();

      if (lowerQuery.includes('paradis') || lowerQuery.includes('island')) {
        aiText =
          'PARADIS ISLAND STATUS: Threat Level Omega. Home to the Founding Titan and millions of Colossal Wall Titans. Naval blockade currently active to prevent Eldian expansion.';
      } else if (lowerQuery.includes('warrior') || lowerQuery.includes('titan')) {
        aiText =
          'WARRIOR UNIT: Our greatest asset. The Armored, Beast, Cart, and Jaw titans are heavily monitored and deployed across Mid-East fronts to secure Marleyan supremacy.';
      } else if (lowerQuery.includes('fleet') || lowerQuery.includes('ship')) {
        aiText =
          'NAVAL STATUS: The Marleyan Mid-East fleet is patrolling the Eastern Ocean borders. All dreadnoughts are fully armed with anti-titan artillery cannons.';
      }

      const aiMsg = document.createElement('div');
      aiMsg.className =
        'text-white self-start bg-[var(--radar-primary)] bg-opacity-10 p-2 border-l-2 border-[var(--radar-primary)] max-w-[90%] leading-relaxed';
      aiMsg.innerHTML = '';
      aiChatBox.appendChild(aiMsg);

      let i = 0;
      const typingInterval = addInterval(() => {
        if (i < aiText.length) {
          aiMsg.innerHTML += aiText.charAt(i);
          i++;
          aiChatBox.scrollTop = aiChatBox.scrollHeight;
        } else {
          clearInterval(typingInterval);
        }
      }, 20);
    }, 800);
  }

  const onAiKeyPress = (e) => {
    if (e.key === 'Enter') sendAiQuery();
  };
  aiSendBtn.addEventListener('click', sendAiQuery);
  aiInput.addEventListener('keypress', onAiKeyPress);

  return () => {
    if (animId) cancelAnimationFrame(animId);
    timeouts.forEach((id) => clearTimeout(id));
    intervals.forEach((id) => clearInterval(id));
    gsap.killTweensOf(camera.position);
    gsap.killTweensOf(controls.target);
    gsap.killTweensOf(scene.fog.color);
    gsap.killTweensOf(gridHelper.material.color);
    defconTargets.forEach((u) => gsap.killTweensOf(u));

    window.removeEventListener('mousemove', onMouseMove);
    window.removeEventListener('dblclick', onDblClick);
    window.removeEventListener('click', onClick);
    window.removeEventListener('resize', onResize);

    heatmapBtn.removeEventListener('click', onHeatmapClick);
    titanRainBtn.removeEventListener('click', onTitanRain);
    closePanelBtn.removeEventListener('click', onClosePanel);
    focusBtn.removeEventListener('click', onFocus);
    toggleAiBtn.removeEventListener('click', onToggleAi);
    closeAiBtn.removeEventListener('click', onCloseAi);
    aiSendBtn.removeEventListener('click', sendAiQuery);
    aiInput.removeEventListener('keypress', onAiKeyPress);

    document.body.style.cursor = 'default';
    labelsContainer.innerHTML = '';
    gridEl.innerHTML = '';

    disposableGeos.forEach((g) => g.dispose());
    disposableMats.forEach((m) => m.dispose());
    disposableTexs.forEach((t) => t.dispose());
    if (envRenderTarget) envRenderTarget.dispose();

    controls.dispose();
    if (renderer.domElement && renderer.domElement.parentNode === container) {
      container.removeChild(renderer.domElement);
    }
    renderer.dispose();
  };
}
