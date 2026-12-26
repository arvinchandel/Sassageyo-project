import * as THREE from 'three';
import gsap from 'gsap';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

// Canonical Wall radii scaled directly from 480 km : 380 km : 250 km
const WALL_MARIA_R = 155;
const WALL_ROSE_R = 122;
const WALL_SINA_R = 80;
const WALL_HEIGHT = 14; // Uniform 50-meter Titan-hardened limestone height across all 3 Walls

const mapData = [
  {
    id: 'shiganshina',
    name: 'Shiganshina District',
    wall: 'South Wall Maria',
    status: 'BREACHED / RECOVERED',
    casualties: '250,000+',
    color: 0xff2a2a,
    x: 0,
    z: WALL_MARIA_R,
    size: 4,
    desc: 'Outlying southern district of Wall Maria and hometown of Eren, Mikasa, and Armin. Breached by the Colossal and Armored Titans in Year 845; retaken in the Return to Shiganshina operation.',
  },
  {
    id: 'trost',
    name: 'Trost District',
    wall: 'South Wall Rose',
    status: 'GATE SEALED',
    casualties: '207 (Military)',
    color: 0x38bdf8,
    x: 0,
    z: WALL_ROSE_R,
    size: 4,
    desc: "Southern bastion of Wall Rose. Site of humanity's first victory against the Titans when Eren Yeager lifted a massive boulder to plug the shattered outer gate.",
  },
  {
    id: 'karanes',
    name: 'Karanes District',
    wall: 'East Wall Rose',
    status: 'EXPEDITION GATE',
    casualties: 'Moderate',
    color: 0x22c55e,
    x: WALL_ROSE_R,
    z: 0,
    size: 3,
    desc: 'Eastern gate district of Wall Rose serving as the Survey Corps staging hub for the 57th Exterior Scouting Expedition.',
  },
  {
    id: 'stohess',
    name: 'Stohess District',
    wall: 'East Wall Sina',
    status: 'WALL TITAN EXPOSED',
    casualties: 'Heavy Civilian',
    color: 0xffaa00,
    x: WALL_SINA_R,
    z: 0,
    size: 3.5,
    desc: 'Eastern district of Wall Sina where Annie Leonhart (Female Titan) was cornered, damaging the wall masonry and exposing a dormant Wall Titan face.',
  },
  {
    id: 'orvud',
    name: 'Orvud District',
    wall: 'North Wall Sina',
    status: 'SECURED / CRATERED',
    casualties: 'Minimal',
    color: 0xfacc15,
    x: 0,
    z: -WALL_SINA_R,
    size: 3,
    desc: "Northernmost district of Wall Sina overlooking frigid highlands. Site where Historia Reiss slew Rod Reiss's colossal 120-meter Abnormal Titan.",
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
    size: 3,
    desc: 'Abandoned stone watchtower lying between Wall Maria and Wall Rose where Survey Corps veterans defended 104th recruits through a moonlit Titan siege.',
  },
  {
    id: 'giant_trees',
    name: 'Forest of Giant Trees',
    wall: 'Exterior Wall Maria (SW)',
    status: 'WILDERNESS',
    casualties: 'Levi Squad',
    color: 0x22c55e,
    x: -105,
    z: 175,
    size: 3.5,
    desc: 'Ancient 80-meter broadleaf giant trees outside Wall Maria—ideal terrain for Scout Regiment ODM interception maneuvers.',
  },
  {
    id: 'chapel',
    name: 'Reiss Underground Chapel',
    wall: 'Interior Wall Sina',
    status: 'COLLAPSED',
    casualties: 'Reiss Family',
    color: 0xc084fc,
    x: -12,
    z: -12,
    size: 3,
    desc: 'Luminous ice-crystal cavern beneath the Reiss estate chapel near Mitras where Founding Titan inheritance rituals took place.',
  },
  {
    id: 'scout_hq',
    name: 'Scout Regiment HQ',
    wall: 'Interior Wall Rose',
    status: 'OPERATIONAL',
    casualties: 'High Turnover',
    color: 0x22c55e,
    x: -45,
    z: 88,
    size: 2.5,
    desc: 'Repurposed stone castle quarters of the Survey Corps and Old Levi Squad between Wall Sina and Wall Rose.',
  },
  {
    id: 'basement',
    name: 'Yeager Residence Basement',
    wall: 'Shiganshina West Canal',
    status: 'TRUTH UNCOVERED',
    casualties: 'N/A',
    color: 0xfacc15,
    x: -10,
    z: 162,
    size: 2.5,
    desc: "Ruins of Dr. Grisha Yeager's home containing the locked subterranean cellar holding the photograph and journals revealing Marley.",
  },
  {
    id: 'execution_platform',
    name: 'Southern Cliff Port (The Wall)',
    wall: 'Southern Coastline',
    status: 'MARLEY PORT / SECURED',
    casualties: 'Thousands of Eldians',
    color: 0xf97316,
    x: 0,
    z: 240,
    size: 3,
    desc: 'Towering coastal concrete pier where Marleyan ships docked to inject Eldian Restorationists and drive Pure Titans north across Paradis.',
  },
  {
    id: 'historias_farm',
    name: "Historia's Orphanage",
    wall: 'Southern Wall Rose',
    status: 'ACTIVE SANCTUARY',
    casualties: 'None',
    color: 0x4ade80,
    x: 55,
    z: 96,
    size: 2.5,
    desc: 'Rural ranch sanctuary overseen by Queen Historia Reiss inside the southern Wall Rose plains.',
  },
  {
    id: 'marley',
    name: 'Marley Mainland',
    wall: 'Across The Ocean',
    status: 'HOSTILE SUPERPOWER',
    casualties: 'Classified',
    color: 0x38bdf8,
    x: -380,
    z: 245,
    size: 26,
    desc: 'The western continent across the sea. Click node to jump orbital uplink directly to Marley Continental Command.',
  },
];

function hash2D(x, z) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}
function noise2D(x, z) {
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
function fbm2D(x, z) {
  let v = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < 4; i++) {
    v += amp * noise2D(x * freq, z * freq);
    freq *= 2.04;
    amp *= 0.5;
  }
  return v;
}
function smoothstepJS(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

function sampleParadisHeight(x, z) {
  const distFromCenter = Math.hypot(x, z);
  const ang = Math.atan2(z, x);

  const peninsulaNose = Math.exp(-Math.pow(x / 54, 2)) * (z > 120 ? 34 : 0);
  const coastEdge =
    250 +
    peninsulaNose +
    Math.sin(ang * 3 + 0.5) * 18 +
    Math.cos(ang * 5 - 0.8) * 10 +
    (fbm2D(x * 0.012 + 3.1, z * 0.012 + 1.4) - 0.5) * 26;

  const coastMask = 1 - smoothstepJS(coastEdge - 26, coastEdge + 8, distFromCenter);
  if (coastMask <= 0.001) return -4.5;

  // Gentle terraced elevation inside Sina, Rose, Maria
  const plateau = 4.6 + (1 - smoothstepJS(65, 115, distFromCenter)) * 2.4;
  const hills = (fbm2D(x * 0.013 + 5.2, z * 0.013 + 2.7) - 0.35) * 11;

  // Cold Northern Alpine Highlands beyond Orvud / Utopia + Western ridges
  const northWeight = smoothstepJS(-85, -215, z);
  const westWeight = smoothstepJS(-145, -250, x) * smoothstepJS(70, -140, z);
  const alpineZone = Math.min(1, northWeight + westWeight * 0.85);
  const ridgeBase = 1 - Math.abs(fbm2D(x * 0.018 + 11.4, z * 0.018 + 6.8) * 2 - 1);
  const alpineHeight = Math.pow(ridgeBase, 1.65) * 56 * alpineZone;

  // Main Shiganshina-Trost-Mitras River Channel flowing north -> south into ocean
  const riverX = Math.sin(z * 0.022) * 14;
  const distToRiver = Math.abs(x - riverX);
  const riverMask = z > -165 ? 1 - smoothstepJS(2.4, 9.8, distToRiver) : 0;

  // Flatten canonical town districts & outlying bastion bases
  const flattenSpots = [
    { fx: 0, fz: 0, r: 28 },
    { fx: 0, fz: WALL_MARIA_R, r: 20 },
    { fx: 0, fz: WALL_ROSE_R, r: 18 },
    { fx: WALL_ROSE_R, fz: 0, r: 16 },
    { fx: -WALL_ROSE_R, fz: 0, r: 16 },
    { fx: 0, fz: -WALL_ROSE_R, r: 16 },
    { fx: WALL_SINA_R, fz: 0, r: 16 },
    { fx: -WALL_SINA_R, fz: 0, r: 16 },
    { fx: 0, fz: WALL_SINA_R, r: 16 },
    { fx: 0, fz: -WALL_SINA_R, r: 16 },
    { fx: 0, fz: 240, r: 14 },
  ];
  let flatFactor = 0;
  for (let i = 0; i < flattenSpots.length; i++) {
    const sp = flattenSpots[i];
    const d = Math.hypot(x - sp.fx, z - sp.fz);
    flatFactor = Math.max(flatFactor, 1 - smoothstepJS(sp.r * 0.4, sp.r, d));
  }

  let h = (plateau + hills * (1 - flatFactor * 0.78) + alpineHeight * (1 - flatFactor)) * coastMask;
  h -= riverMask * 5.0 * coastMask;
  return Math.max(-4.5, h);
}

// Stratified Titan-Hardened Limestone Wall Texture (vertical hardened crystalline strata)
function createHardenedWallTexture() {
  const cvs = document.createElement('canvas');
  cvs.width = 512;
  cvs.height = 256;
  const ctx = cvs.getContext('2d');
  ctx.fillStyle = '#a8a296';
  ctx.fillRect(0, 0, 512, 256);
  // Subtle vertical crystalline hardening ribs & fine limestone courses
  for (let x = 0; x < 512; x += 4) {
    const v = 148 + Math.floor(Math.random() * 44);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, 0, 3, 256);
  }
  for (let y = 0; y < 256; y += 22) {
    ctx.fillStyle = 'rgba(70,66,60,0.22)';
    ctx.fillRect(0, y, 512, 2);
  }
  const tex = new THREE.CanvasTexture(cvs);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(48, 1);
  return tex;
}

function createStoneBumpTexture(repX = 16, repY = 2) {
  const cvs = document.createElement('canvas');
  cvs.width = 256;
  cvs.height = 256;
  const ctx = cvs.getContext('2d');
  ctx.fillStyle = '#888';
  ctx.fillRect(0, 0, 256, 256);
  const rows = 12;
  const cols = 8;
  const rh = 256 / rows;
  const cw = 256 / cols;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const shade = 115 + Math.floor(Math.random() * 75);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(c * cw + offset + 1.5, r * rh + 1.5, cw - 3, rh - 3);
    }
  }
  const tex = new THREE.CanvasTexture(cvs);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repX, repY);
  return tex;
}

function createBarkBumpTexture() {
  const cvs = document.createElement('canvas');
  cvs.width = 128;
  cvs.height = 128;
  const ctx = cvs.getContext('2d');
  ctx.fillStyle = '#555';
  ctx.fillRect(0, 0, 128, 128);
  for (let x = 0; x < 128; x += 3) {
    const g = 75 + Math.floor(Math.random() * 105);
    ctx.fillStyle = `rgb(${g},${g},${g})`;
    ctx.fillRect(x, 0, 2, 128);
  }
  const tex = new THREE.CanvasTexture(cvs);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 5);
  return tex;
}

function createSoftGlowTexture() {
  const cvs = document.createElement('canvas');
  cvs.width = 32;
  cvs.height = 32;
  const ctx = cvs.getContext('2d');
  const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,210,140,0.65)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(cvs);
}

const NOISE_GLSL = `
  float hash2(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash2(i + vec2(0.0, 0.0)), hash2(i + vec2(1.0, 0.0)), u.x),
      mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }
  float fbm2(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * vnoise(p);
      p *= 2.03;
      a *= 0.5;
    }
    return v;
  }
`;

export function initParadisMapScene(rootEl, navigate) {
  const q = (id) => rootEl.querySelector(`#${id}`);
  const intervals = [];
  const addInterval = (fn, ms) => {
    const id = setInterval(fn, ms);
    intervals.push(id);
    return id;
  };

  let audioCtx = null;
  function initAudio() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
  }
  function playSound(type) {
    try {
      initAudio();
      if (!audioCtx) return;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      if (type === 'hover') {
        osc.frequency.setValueAtTime(920, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(1240, audioCtx.currentTime + 0.04);
        gain.gain.setValueAtTime(0.015, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.04);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.04);
      } else if (type === 'click') {
        osc.frequency.setValueAtTime(420, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(210, audioCtx.currentTime + 0.08);
        gain.gain.setValueAtTime(0.04, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.08);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.08);
      } else if (type === 'defcon') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(520, audioCtx.currentTime);
        osc.frequency.setValueAtTime(780, audioCtx.currentTime + 0.1);
        gain.gain.setValueAtTime(0.05, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.2);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.2);
      }
    } catch {
      // ignore audio errors
    }
  }

  const container = q('map-container');
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x0b121c, 0.00112);

  const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 1.5, 2200);
  camera.position.set(225, 290, 470);
  camera.lookAt(0, 6, 10);

  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(dpr);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.outputEncoding = THREE.sRGBEncoding;
  container.appendChild(renderer.domElement);

  const CinemaShader = {
    uniforms: {
      tDiffuse: { value: null },
      uTime: { value: 0 },
      uDefcon: { value: 0 },
    },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform float uTime;
      uniform float uDefcon;
      varying vec2 vUv;
      float hash12(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * 0.1031);
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.x + p3.y) * p3.z);
      }
      void main() {
        vec2 dir = vUv - 0.5;
        float r = texture2D(tDiffuse, vUv + dir * 0.001).r;
        float g = texture2D(tDiffuse, vUv).g;
        float b = texture2D(tDiffuse, vUv - dir * 0.001).b;
        vec3 col = vec3(r, g, b);
        vec3 crimson = vec3(col.r * 1.15 + 0.01, col.g * 0.84, col.b * 0.80);
        col = mix(col, crimson, uDefcon);
        float vig = 1.0 - dot(dir, dir) * 0.42;
        col *= vig;
        float grain = (hash12(vUv * vec2(1280.0, 720.0) + fract(uTime * 15.7) * 80.0) - 0.5) * 0.016;
        col += grain;
        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }
    `,
  };

  let composer = null;
  let bloomPass = null;
  let cinemaPass = null;
  try {
    const renderTarget = new THREE.WebGLMultisampleRenderTarget(
      Math.floor(window.innerWidth * dpr),
      Math.floor(window.innerHeight * dpr),
      { format: THREE.RGBAFormat, encoding: THREE.sRGBEncoding, samples: 4 }
    );
    composer = new EffectComposer(renderer, renderTarget);
    composer.setPixelRatio(dpr);
    composer.addPass(new RenderPass(scene, camera));
    bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.28, 0.42, 0.88);
    cinemaPass = new ShaderPass(CinemaShader);
    composer.addPass(bloomPass);
    composer.addPass(cinemaPass);
  } catch {
    composer = null;
  }

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.055;
  controls.rotateSpeed = 0.65;
  controls.zoomSpeed = 0.85;
  controls.maxPolarAngle = Math.PI / 2 - 0.08;
  controls.minDistance = 42;
  controls.maxDistance = 740;

  let isUserInteracting = false;
  let introFinished = false;
  const onCtrlStart = () => {
    isUserInteracting = true;
    introFinished = true;
  };
  const onCtrlEnd = () => {
    isUserInteracting = false;
  };
  controls.addEventListener('start', onCtrlStart);
  controls.addEventListener('end', onCtrlEnd);

  gsap.to(camera.position, {
    x: 130,
    y: 185,
    z: 325,
    duration: 2.3,
    ease: 'power3.out',
    onComplete: () => {
      introFinished = true;
    },
  });

  // --- 1. ATMOSPHERIC SKY DOME + GOLDEN-HOUR DIRECTIONAL SUN ---
  const sunDir = new THREE.Vector3(0.74, 0.40, 0.53).normalize();
  const skyUniforms = { uSunDir: { value: sunDir }, uDefcon: { value: 0 } };
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(1400, 48, 32),
    new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform vec3 uSunDir;
        uniform float uDefcon;
        varying vec3 vDir;
        void main() {
          float h = clamp(vDir.y, 0.0, 1.0);
          vec3 zenith = mix(vec3(0.018, 0.028, 0.055), vec3(0.05, 0.008, 0.01), uDefcon);
          vec3 horizon = mix(vec3(0.10, 0.16, 0.23), vec3(0.24, 0.04, 0.02), uDefcon);
          vec3 col = mix(horizon, zenith, pow(h, 0.48));
          float sunGlow = pow(max(dot(vDir, uSunDir), 0.0), 20.0);
          col += mix(vec3(0.62, 0.46, 0.28), vec3(0.78, 0.20, 0.04), uDefcon) * sunGlow * 0.72;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
  scene.add(skyDome);

  scene.add(new THREE.HemisphereLight(0x9bc4f2, 0x262930, 0.58));

  const keyLight = new THREE.DirectionalLight(0xffe8c8, 1.65);
  keyLight.position.copy(sunDir).multiplyScalar(380);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.left = -260;
  keyLight.shadow.camera.right = 260;
  keyLight.shadow.camera.top = 260;
  keyLight.shadow.camera.bottom = -260;
  keyLight.shadow.camera.near = 60;
  keyLight.shadow.camera.far = 850;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.08;
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0x4c78a8, 0.38);
  fillLight.position.set(-220, 110, -190);
  scene.add(fillLight);

  // --- 2. CANONICAL PARADIS TERRAIN WITH REAL SHADOWS & AGRICULTURAL PLAINS ---
  const terrainUniforms = {
    uTime: { value: 0 },
    uDefcon: { value: 0 },
    uRadarVis: { value: 1.0 },
    uContours: { value: 1.0 },
  };
  const terrainGeo = new THREE.PlaneGeometry(780, 780, 240, 240);
  terrainGeo.rotateX(-Math.PI / 2);
  const tPos = terrainGeo.attributes.position;
  for (let i = 0; i < tPos.count; i++) {
    tPos.setY(i, sampleParadisHeight(tPos.getX(i), tPos.getZ(i)));
  }
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0.04 });
  terrainMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = terrainUniforms.uTime;
    shader.uniforms.uDefcon = terrainUniforms.uDefcon;
    shader.uniforms.uRadarVis = terrainUniforms.uRadarVis;
    shader.uniforms.uContours = terrainUniforms.uContours;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vTerrainWorldPos;
        varying vec3 vTerrainWorldNorm;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vTerrainWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vTerrainWorldNorm = normalize(mat3(modelMatrix) * normal);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uDefcon;
        uniform float uRadarVis;
        uniform float uContours;
        varying vec3 vTerrainWorldPos;
        varying vec3 vTerrainWorldNorm;
        ${NOISE_GLSL}`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 tXZ = vTerrainWorldPos.xz;
        float tH = vTerrainWorldPos.y;
        float tR = length(tXZ);
        float tDet = fbm2(tXZ * 0.09);
        float tSlope = 1.0 - max(vTerrainWorldNorm.y, 0.0);

        // Shore -> agricultural pastoral fields inside Rose/Maria -> meadow -> alpine granite -> snow
        vec3 cShore = mix(vec3(0.055, 0.052, 0.048), vec3(0.24, 0.21, 0.16), smoothstep(0.5, 2.2, tH));
        vec3 cMeadow = mix(vec3(0.08, 0.145, 0.068), vec3(0.17, 0.18, 0.092), fbm2(tXZ * 0.025));
        float farmPatch = smoothstep(0.38, 0.62, vnoise(floor(tXZ * 0.095))) * smoothstep(155.0, 125.0, tR) * step(82.0, tR);
        cMeadow = mix(cMeadow, vec3(0.15, 0.19, 0.09), farmPatch * 0.35);

        vec3 cCliff = mix(vec3(0.13, 0.125, 0.12), vec3(0.23, 0.22, 0.21), tDet);
        vec3 cSnow = vec3(0.78, 0.83, 0.89);

        vec3 tAlbedo = mix(cShore, cMeadow, smoothstep(1.2, 4.2, tH));
        tAlbedo = mix(tAlbedo, cCliff, smoothstep(0.16, 0.42, tSlope));
        float snowM = smoothstep(26.0, 39.0, tH + (tDet - 0.5) * 8.0) * (1.0 - smoothstep(0.38, 0.65, tSlope));
        tAlbedo = mix(tAlbedo, cSnow, snowM);

        // Imperial paved road arteries linking N/S/E/W gates into Mitras
        float nsRoad = 1.0 - smoothstep(1.0, 2.4, abs(tXZ.x - sin(tXZ.y * 0.022) * 14.0 - 6.8));
        float ewRoad = 1.0 - smoothstep(1.0, 2.4, abs(tXZ.y));
        float roadMask = max(nsRoad * step(-155.0, tXZ.y) * step(tXZ.y, 162.0), ewRoad * step(-122.0, tXZ.x) * step(tXZ.x, 122.0)) * step(2.0, tH);
        tAlbedo = mix(tAlbedo, vec3(0.22, 0.20, 0.17), roadMask * 0.72);

        // Baked Contact AO along exact 155 / 122 / 80 Wall footprints
        float aoM = exp(-pow((tR - 155.0) / 3.0, 2.0));
        float aoR = exp(-pow((tR - 122.0) / 2.8, 2.0));
        float aoS = exp(-pow((tR - 80.0) / 2.6, 2.0));
        float wallAO = 1.0 - max(max(aoM, aoR), aoS) * 0.48;
        tAlbedo *= wallAO * (0.85 + 0.15 * tDet);

        diffuseColor.rgb = tAlbedo;`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        float bC = fbm2(vTerrainWorldPos.xz * 0.14);
        float bX = fbm2((vTerrainWorldPos.xz + vec2(0.8, 0.0)) * 0.14);
        float bZ = fbm2((vTerrainWorldPos.xz + vec2(0.0, 0.8)) * 0.14);
        normal = normalize(normal + vec3(bC - bX, 0.0, bC - bZ) * 0.35);`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float contourVal = abs(fract(vTerrainWorldPos.y * 0.22) - 0.5);
        float contourLine = 1.0 - smoothstep(0.0, 0.042, contourVal);
        vec3 hudTint = mix(vec3(0.10, 0.72, 0.92), vec3(1.0, 0.22, 0.12), uDefcon);
        totalEmissiveRadiance += hudTint * contourLine * 0.11 * uContours * smoothstep(1.5, 6.0, vTerrainWorldPos.y);

        float rDist = length(vTerrainWorldPos.xz);
        float ang = (atan(vTerrainWorldPos.z, vTerrainWorldPos.x) + 3.14159265) / 6.2831853;
        float sweep = fract(ang - uTime * 0.18);
        float sweepBeam = smoothstep(0.0, 0.14, sweep) * (1.0 - smoothstep(0.135, 0.14, sweep));
        totalEmissiveRadiance += hudTint * sweepBeam * 0.20 * uRadarVis * step(rDist, 290.0);`
      );
  };

  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  scene.add(terrainMesh);

  // --- 3. SHADED ATLANTIC OCEAN + CLIFF FOAM ---
  const oceanUniforms = {
    uTime: terrainUniforms.uTime,
    uSunDir: { value: sunDir },
    uDefcon: terrainUniforms.uDefcon,
  };
  const oceanMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1800, 1800, 1, 1),
    new THREE.ShaderMaterial({
      uniforms: oceanUniforms,
      vertexShader: `varying vec3 vWorldPos; void main() { vec4 wp = modelMatrix * vec4(position, 1.0); vWorldPos = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform float uDefcon;
        varying vec3 vWorldPos;
        ${NOISE_GLSL}
        void main() {
          vec2 xz = vWorldPos.xz;
          float w1 = fbm2(xz * 0.045 + vec2(uTime * 0.35, -uTime * 0.2));
          float w2 = fbm2(xz * 0.12 - vec2(uTime * 0.22, uTime * 0.28));
          vec3 N = normalize(vec3((w1 - 0.5) * 0.22, 1.0, (w2 - 0.5) * 0.22));
          vec3 V = normalize(cameraPosition - vWorldPos);
          float fres = pow(1.0 - max(dot(N, V), 0.0), 4.0);
          vec3 H = normalize(uSunDir + V);
          float spec = pow(max(dot(N, H), 0.0), 82.0);
          vec3 abyss = mix(vec3(0.015, 0.045, 0.095), vec3(0.04, 0.015, 0.02), uDefcon);
          vec3 skyRefl = mix(vec3(0.10, 0.18, 0.28), vec3(0.28, 0.06, 0.04), uDefcon);
          vec3 col = mix(abyss, skyRefl, fres * 0.72);
          col += mix(vec3(0.95, 0.85, 0.70), vec3(0.95, 0.35, 0.15), uDefcon) * spec * 0.72;
          float dist = length(xz);
          float shallow = exp(-pow((dist - 250.0) * 0.025, 2.0));
          float foam = smoothstep(0.56, 0.78, w1 * 0.6 + w2 * 0.4) * shallow;
          col = mix(col, vec3(0.60, 0.72, 0.80), foam * 0.48);
          float camDist = length(cameraPosition - vWorldPos);
          float fogAmt = 1.0 - exp(-pow(camDist * 0.00112, 2.0));
          vec3 fogCol = mix(vec3(0.06, 0.10, 0.15), vec3(0.16, 0.03, 0.02), uDefcon);
          col = mix(col, fogCol, clamp(fogAmt, 0.0, 0.94));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
  oceanMesh.rotation.x = -Math.PI / 2;
  scene.add(oceanMesh);

  // --- 4. CANONICAL SMOOTH 50M TITAN-HARDENED WALLS + 12 BAIT DISTRICTS + EXPOSED WALL TITAN ---
  const hardenedWallBump = createHardenedWallTexture();
  const stoneBump = createStoneBumpTexture(16, 2);

  // Authentic pale cream-ivory hardened limestone finish (smooth sheer face, no medieval buttress spikes!)
  const wallHardenedMat = new THREE.MeshStandardMaterial({
    color: 0xc2b9a7,
    bumpMap: hardenedWallBump,
    bumpScale: 0.26,
    roughness: 0.78,
    metalness: 0.06,
    side: THREE.DoubleSide,
  });
  const wallTopMat = new THREE.MeshStandardMaterial({
    color: 0xd6cfc2,
    roughness: 0.72,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });

  const wallRadii = [WALL_MARIA_R, WALL_ROSE_R, WALL_SINA_R];
  const dummy = new THREE.Object3D();

  wallRadii.forEach((radius, idx) => {
    const outerWall = new THREE.Mesh(new THREE.CylinderGeometry(radius + 0.85, radius + 1.5, WALL_HEIGHT, 160, 1, true), wallHardenedMat);
    outerWall.position.y = 4.2 + WALL_HEIGHT * 0.5;
    outerWall.castShadow = true;
    outerWall.receiveShadow = true;
    scene.add(outerWall);

    const innerWall = new THREE.Mesh(new THREE.CylinderGeometry(radius - 0.85, radius - 1.3, WALL_HEIGHT, 160, 1, true), wallHardenedMat);
    innerWall.position.y = 4.2 + WALL_HEIGHT * 0.5;
    innerWall.castShadow = true;
    innerWall.receiveShadow = true;
    scene.add(innerWall);

    const walkDeck = new THREE.Mesh(new THREE.RingGeometry(radius - 0.9, radius + 0.9, 160), wallTopMat);
    walkDeck.rotation.x = -Math.PI / 2;
    walkDeck.position.y = 4.2 + WALL_HEIGHT;
    walkDeck.receiveShadow = true;
    scene.add(walkDeck);

    // Wall-top Garrison Cannon Track Steel Rail
    const trackRing = new THREE.Mesh(
      new THREE.RingGeometry(radius - 0.16, radius + 0.16, 160),
      new THREE.MeshBasicMaterial({
        color: idx === 0 ? 0xff4d3d : idx === 1 ? 0x38bdf8 : 0xfacc15,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
      })
    );
    trackRing.rotation.x = -Math.PI / 2;
    trackRing.position.y = 4.26 + WALL_HEIGHT;
    scene.add(trackRing);

    // 4 Protruding Semi-Circular Bait Districts (N/S/E/W compass gates per Wall = 12 iconic anime districts)
    const angles = [0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2];
    angles.forEach((ang) => {
      const bx = Math.cos(ang) * (radius + 5.5);
      const bz = Math.sin(ang) * (radius + 5.5);
      const bastion = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 10.4, WALL_HEIGHT - 0.6, 28, 1, true), wallHardenedMat);
      bastion.position.set(bx, 4.2 + (WALL_HEIGHT - 0.6) * 0.5, bz);
      bastion.castShadow = true;
      bastion.receiveShadow = true;
      scene.add(bastion);

      const bastionDeck = new THREE.Mesh(new THREE.RingGeometry(8.9, 9.7, 28), wallTopMat);
      bastionDeck.rotation.x = -Math.PI / 2;
      bastionDeck.position.set(bx, 4.2 + (WALL_HEIGHT - 0.6), bz);
      scene.add(bastionDeck);
    });
  });

  // ICONIC ANIME DETAILS:
  // 1) Exposed Wall Titan Face inside Stohess East Wall Sina (80, 0)
  const wallTitanGroup = new THREE.Group();
  wallTitanGroup.position.set(WALL_SINA_R + 1.0, 4.2 + WALL_HEIGHT * 0.55, 4.5);
  wallTitanGroup.rotation.y = Math.PI / 2;
  const wallNiche = new THREE.Mesh(new THREE.BoxGeometry(3.4, 5.5, 0.8), new THREE.MeshStandardMaterial({ color: 0x1e1311, roughness: 0.95 }));
  const wallTitanFace = new THREE.Mesh(
    new THREE.SphereGeometry(1.45, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0xb85845, emissive: 0x3b0c06, roughness: 0.7 })
  );
  wallTitanFace.position.z = 0.2;
  wallTitanGroup.add(wallNiche);
  wallTitanGroup.add(wallTitanFace);
  scene.add(wallTitanGroup);

  // 2) Shiganshina Wall Maria South Gate Breach Rubble & Armored Titan Charge Debris (0, 155+15)
  const breachGroup = new THREE.Group();
  const shigGround = sampleParadisHeight(0, WALL_MARIA_R + 14);
  const rubbleMat = new THREE.MeshStandardMaterial({ color: 0x9c9487, bumpMap: stoneBump, bumpScale: 0.35, roughness: 0.9 });
  for (let r = 0; r < 14; r++) {
    const chunk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.9 + Math.random() * 1.1, 0), rubbleMat);
    chunk.position.set((Math.random() - 0.5) * 8, shigGround + 0.4, WALL_MARIA_R + 12 + Math.random() * 7);
    chunk.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    chunk.castShadow = true;
    breachGroup.add(chunk);
  }
  scene.add(breachGroup);

  // 3) Trost District Giant Boulder plugging the Outer Gate (0, 122 + 14.5)
  const trostY = sampleParadisHeight(0, WALL_ROSE_R + 14);
  const sealBoulder = new THREE.Mesh(
    new THREE.DodecahedronGeometry(3.4, 1),
    new THREE.MeshStandardMaterial({ color: 0x766e64, bumpMap: stoneBump, bumpScale: 0.45, roughness: 0.92 })
  );
  sealBoulder.position.set(0, trostY + 2.8, WALL_ROSE_R + 14.5);
  sealBoulder.castShadow = true;
  scene.add(sealBoulder);

  // 4) Orvud North Wall Sina Dark Crater Scar where Rod Reiss's 120m Titan exploded (0, -80)
  const orvudScar = new THREE.Mesh(
    new THREE.CircleGeometry(7.5, 24),
    new THREE.MeshBasicMaterial({ color: 0x1a0b08, transparent: true, opacity: 0.65 })
  );
  orvudScar.rotation.x = -Math.PI / 2;
  orvudScar.position.set(0, sampleParadisHeight(0, -WALL_SINA_R) + 0.5, -WALL_SINA_R - 4);
  scene.add(orvudScar);

  // 5) Mitras Capital Royal Inner Enclosure & Classical Citadel (0, 0)
  const palaceGroup = new THREE.Group();
  const baseY = sampleParadisHeight(0, 0);
  palaceGroup.position.set(0, baseY - 0.4, 0);
  scene.add(palaceGroup);

  const innerRoyalWall = new THREE.Mesh(new THREE.CylinderGeometry(21, 21.5, 5.5, 48, 1, true), wallHardenedMat);
  innerRoyalWall.position.y = 2.75;
  innerRoyalWall.castShadow = true;
  innerRoyalWall.receiveShadow = true;
  palaceGroup.add(innerRoyalWall);

  const royalKeep = new THREE.Mesh(new THREE.BoxGeometry(12, 7.5, 10), wallHardenedMat);
  royalKeep.position.y = 3.75;
  royalKeep.castShadow = true;
  royalKeep.receiveShadow = true;
  palaceGroup.add(royalKeep);

  const slateMat = new THREE.MeshStandardMaterial({ color: 0x3b4858, roughness: 0.55, metalness: 0.25 });
  const royalKeepRoof = new THREE.Mesh(new THREE.ConeGeometry(8.8, 4.5, 4), slateMat);
  royalKeepRoof.rotation.y = Math.PI / 4;
  royalKeepRoof.position.y = 9.7;
  royalKeepRoof.castShadow = true;
  palaceGroup.add(royalKeepRoof);

  // --- 5. CANON LANDMARKS: YEAGER HOUSE, UTGARD RUINS, CHAPEL, HARBOR PIER & MARLEY STEAMSHIPS ---
  // Yeager Residence & Basement (-10, 162) in Shiganshina West Canal
  const yeagerY = sampleParadisHeight(-10, 162);
  const yeagerHouse = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.2, 2.8), new THREE.MeshStandardMaterial({ color: 0xd1c7b7, roughness: 0.85 }));
  yeagerHouse.position.set(-10, yeagerY + 1.0, 162);
  yeagerHouse.castShadow = true;
  scene.add(yeagerHouse);
  const yeagerRoof = new THREE.Mesh(new THREE.ConeGeometry(2.6, 1.8, 4), new THREE.MeshStandardMaterial({ color: 0x853b27, roughness: 0.72 }));
  yeagerRoof.rotation.y = Math.PI / 4;
  yeagerRoof.position.set(-10, yeagerY + 3.0, 162);
  yeagerRoof.castShadow = true;
  scene.add(yeagerRoof);

  // Utgard Ruined Cylindrical Keep (-78, 114) between Wall Maria & Rose
  const utgardY = sampleParadisHeight(-78, 114);
  const utgardKeep = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.9, 10.5, 16, 1, true), wallHardenedMat);
  utgardKeep.position.set(-78, utgardY + 5.0, 114);
  utgardKeep.castShadow = true;
  utgardKeep.receiveShadow = true;
  scene.add(utgardKeep);

  // Historia's Farm Manor & Barn (55, 96)
  const farmY = sampleParadisHeight(55, 96);
  const manorBody = new THREE.Mesh(new THREE.BoxGeometry(5.5, 3.0, 4.0), wallHardenedMat);
  manorBody.position.set(55, farmY + 1.4, 96);
  manorBody.castShadow = true;
  scene.add(manorBody);
  const manorRoof = new THREE.Mesh(new THREE.ConeGeometry(4.2, 2.4, 4), new THREE.MeshStandardMaterial({ color: 0x853b27, roughness: 0.72 }));
  manorRoof.rotation.y = Math.PI / 4;
  manorRoof.position.set(55, farmY + 4.1, 96);
  manorRoof.castShadow = true;
  scene.add(manorRoof);

  // Scout Regiment Old Castle HQ (-45, 88)
  const hqY = sampleParadisHeight(-45, 88);
  const scoutKeep = new THREE.Mesh(new THREE.BoxGeometry(7.2, 5.0, 7.2), wallHardenedMat);
  scoutKeep.position.set(-45, hqY + 2.3, 88);
  scoutKeep.castShadow = true;
  scene.add(scoutKeep);
  const scoutRoof = new THREE.Mesh(new THREE.ConeGeometry(5.6, 3.2, 4), slateMat);
  scoutRoof.rotation.y = Math.PI / 4;
  scoutRoof.position.set(-45, hqY + 6.3, 88);
  scoutRoof.castShadow = true;
  scene.add(scoutRoof);

  // Reiss Underground Chapel Estate (-12, -12)
  const chapelY = sampleParadisHeight(-12, -12);
  const chapelSanctuary = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.5, 3.2, 12), wallHardenedMat);
  chapelSanctuary.position.set(-12, chapelY + 1.5, -12);
  chapelSanctuary.castShadow = true;
  scene.add(chapelSanctuary);

  // Southern Cliff Execution Port Pier ("The Wall", 0, 240)
  const pierY = sampleParadisHeight(0, 240);
  const pierBase = new THREE.Mesh(
    new THREE.BoxGeometry(7.5, 7.0, 28),
    new THREE.MeshStandardMaterial({ color: 0x7a756c, bumpMap: stoneBump, bumpScale: 0.35, roughness: 0.88 })
  );
  pierBase.position.set(0, Math.max(2.4, pierY + 1.2), 246);
  pierBase.castShadow = true;
  pierBase.receiveShadow = true;
  scene.add(pierBase);

  // Flowing Central River Ribbon through Mitras -> Ehrmich -> Trost -> Shiganshina -> Ocean
  const riverPts = [];
  for (let rz = -155; rz <= 238; rz += 8) {
    const rx = Math.sin(rz * 0.022) * 14;
    const ry = Math.max(0.25, sampleParadisHeight(rx, rz) + 1.35);
    riverPts.push(new THREE.Vector3(rx, ry, rz));
  }
  const riverCurve = new THREE.CatmullRomCurve3(riverPts);
  const riverGeo = new THREE.TubeGeometry(riverCurve, 120, 3.4, 8, false);
  riverGeo.scale(1, 0.22, 1);
  const riverWaterMat = new THREE.ShaderMaterial({
    uniforms: { uTime: terrainUniforms.uTime, uDefcon: terrainUniforms.uDefcon },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float uTime; uniform float uDefcon; varying vec2 vUv;
      ${NOISE_GLSL}
      void main() {
        float flow = fbm2(vec2(vUv.x * 24.0 - uTime * 1.4, vUv.y * 5.0));
        vec3 base = mix(vec3(0.05, 0.19, 0.30), vec3(0.18, 0.05, 0.04), uDefcon);
        vec3 foam = mix(vec3(0.45, 0.68, 0.82), vec3(0.75, 0.28, 0.12), uDefcon);
        vec3 col = mix(base, foam, smoothstep(0.55, 0.82, flow) * 0.7);
        gl_FragColor = vec4(col, 0.88);
      }
    `,
    transparent: true,
  });
  scene.add(new THREE.Mesh(riverGeo, riverWaterMat));

  // Stone Arch Bridges + Wooden Refugee Canal Barges
  [-12, 126, 160].forEach((bz) => {
    const bx = Math.sin(bz * 0.022) * 14;
    const by = Math.max(2.5, sampleParadisHeight(bx, bz) + 3.1);
    const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(15, 1.6, 4.8), wallHardenedMat);
    bridgeDeck.position.set(bx, by, bz);
    bridgeDeck.castShadow = true;
    bridgeDeck.receiveShadow = true;
    scene.add(bridgeDeck);
  });

  // --- 6. MEDIEVAL PITCHED-ROOF HOUSES ACROSS ALL CANONICAL DISTRICTS ---
  const citiesGroup = new THREE.Group();
  scene.add(citiesGroup);
  const citySpecs = [
    { x: 0, z: WALL_MARIA_R + 4, radius: 11, count: 90 }, // Shiganshina
    { x: 0, z: WALL_ROSE_R + 4, radius: 11, count: 105 }, // Trost
    { x: WALL_ROSE_R + 4, z: 0, radius: 9, count: 65 }, // Karanes
    { x: WALL_SINA_R + 4, z: 0, radius: 10, count: 85 }, // Stohess
    { x: 0, z: -WALL_SINA_R - 4, radius: 9, count: 60 }, // Orvud
    { x: 0, z: WALL_SINA_R + 4, radius: 9, count: 60 }, // Ehrmich
    { x: 0, z: 0, radius: 24, count: 190 }, // Mitras Capital
  ];
  const totalBuildings = citySpecs.reduce((a, b) => a + b.count, 0);
  const houseBodyGeo = new THREE.BoxGeometry(1.3, 1, 1.3);
  houseBodyGeo.translate(0, 0.5, 0);
  const houseBodyMat = new THREE.MeshStandardMaterial({ color: 0xd4cbb8, bumpMap: stoneBump, bumpScale: 0.16, roughness: 0.8 });
  const houseBodyInst = new THREE.InstancedMesh(houseBodyGeo, houseBodyMat, totalBuildings);
  houseBodyInst.castShadow = true;
  houseBodyInst.receiveShadow = true;

  const roofGeo = new THREE.ConeGeometry(1.15, 0.92, 4);
  roofGeo.rotateY(Math.PI / 4);
  roofGeo.translate(0, 0.46, 0);
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72, metalness: 0.08 });
  const houseRoofInst = new THREE.InstancedMesh(roofGeo, roofMat, totalBuildings);
  houseRoofInst.castShadow = true;
  houseRoofInst.receiveShadow = true;

  const terracottaCol = new THREE.Color(0x94432a); // Classic AOT orange-terracotta roofs
  const slateCol = new THREE.Color(0x3f4c5c);
  const houseColor = new THREE.Color();

  let bIdx = 0;
  citySpecs.forEach((spec) => {
    for (let i = 0; i < spec.count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const r = 2.8 + Math.sqrt(Math.random()) * spec.radius;
      const bx = spec.x + Math.cos(angle) * r;
      const bz = spec.z + Math.sin(angle) * r;
      const by = sampleParadisHeight(bx, bz);
      const sx = 0.8 + Math.random() * 0.65;
      const sz = 0.8 + Math.random() * 0.65;
      const h = 1.0 + Math.random() * 2.4;
      const rotY = Math.random() * Math.PI;

      dummy.position.set(bx, by - 0.35, bz);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(sx, h, sz);
      dummy.updateMatrix();
      houseBodyInst.setMatrixAt(bIdx, dummy.matrix);

      dummy.position.set(bx, by - 0.35 + h, bz);
      dummy.scale.set(sx * 1.08, 0.8 + Math.random() * 0.5, sz * 1.08);
      dummy.updateMatrix();
      houseRoofInst.setMatrixAt(bIdx, dummy.matrix);

      houseColor.copy(Math.random() < 0.74 ? terracottaCol : slateCol);
      houseRoofInst.setColorAt(bIdx, houseColor);
      bIdx++;
    }
  });
  houseBodyInst.instanceMatrix.needsUpdate = true;
  houseRoofInst.instanceMatrix.needsUpdate = true;
  if (houseRoofInst.instanceColor) houseRoofInst.instanceColor.needsUpdate = true;
  citiesGroup.add(houseBodyInst);
  citiesGroup.add(houseRoofInst);

  // Warm Flickering Town Windows / Street Lanterns
  const lanternCount = 340;
  const lanternPos = new Float32Array(lanternCount * 3);
  let lIdx = 0;
  citySpecs.forEach((spec) => {
    const share = Math.round((spec.count / totalBuildings) * lanternCount);
    for (let i = 0; i < share && lIdx < lanternCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const r = 2.5 + Math.sqrt(Math.random()) * spec.radius;
      const lx = spec.x + Math.cos(ang) * r;
      const lz = spec.z + Math.sin(ang) * r;
      lanternPos[lIdx * 3] = lx;
      lanternPos[lIdx * 3 + 1] = sampleParadisHeight(lx, lz) + 1.3;
      lanternPos[lIdx * 3 + 2] = lz;
      lIdx++;
    }
  });
  const lanternMat = new THREE.PointsMaterial({
    color: 0xffc164,
    size: 2.1,
    map: createSoftGlowTexture(),
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  citiesGroup.add(new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(lanternPos, 3)), lanternMat));

  // --- 7. BROADLEAF GIANT TREES (80m UMBRELLA CANOPIES) + HIGHLAND WOODS ---
  const mountainsGroup = new THREE.Group();
  scene.add(mountainsGroup);
  const barkBump = createBarkBumpTexture();
  const treeClusters = [
    { x: -105, z: 175, radius: 34, count: 210, minH: 13, maxH: 22, isGiant: true }, // Forest of Giant Trees (broadleaf umbrella tops!)
    { x: 148, z: -85, radius: 36, count: 130, minH: 4.5, maxH: 8.5, isGiant: false },
    { x: -135, z: 45, radius: 28, count: 100, minH: 4.5, maxH: 8.5, isGiant: false },
  ];
  const treeTotal = treeClusters.reduce((a, b) => a + b.count, 0);

  const trunkGeo = new THREE.CylinderGeometry(0.26, 0.52, 1, 7);
  trunkGeo.translate(0, 0.5, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4636, bumpMap: barkBump, bumpScale: 0.35, roughness: 0.92 });
  const trunksInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeTotal);
  trunksInst.castShadow = true;
  trunksInst.receiveShadow = true;

  // Umbrella/broadleaf foliage spheres squashed slightly into layered organic canopies
  const crownGeo = new THREE.DodecahedronGeometry(1.3, 1);
  crownGeo.scale(1.25, 0.52, 1.25);
  const crownMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, metalness: 0.02 });
  const crownsInst = new THREE.InstancedMesh(crownGeo, crownMat, treeTotal * 2);
  crownsInst.castShadow = true;
  crownsInst.receiveShadow = true;

  const greenA = new THREE.Color(0x1f4d2c);
  const greenB = new THREE.Color(0x2c6135);
  const greenC = new THREE.Color(0x183e22);

  let trIdx = 0;
  let crIdx = 0;
  treeClusters.forEach((cl) => {
    for (let i = 0; i < cl.count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = Math.sqrt(Math.random()) * cl.radius;
      const tx = cl.x + Math.cos(ang) * rad;
      const tz = cl.z + Math.sin(ang) * rad;
      const ty = Math.max(0.6, sampleParadisHeight(tx, tz));
      const th = cl.minH + Math.random() * (cl.maxH - cl.minH);
      const rot = Math.random() * Math.PI * 2;

      dummy.position.set(tx, ty - 0.3, tz);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.set(cl.isGiant ? 1.1 : 0.75, th * 0.85, cl.isGiant ? 1.1 : 0.75);
      dummy.updateMatrix();
      trunksInst.setMatrixAt(trIdx++, dummy.matrix);

      // 2 Broadleaf Umbrella Crowns perched atop high bare trunk
      for (let tier = 0; tier < 2; tier++) {
        const w = (cl.isGiant ? 2.1 : 1.3) * (1 - tier * 0.25);
        dummy.position.set(tx + (tier - 0.5) * 0.5, ty + th * (0.82 + tier * 0.14), tz + (tier - 0.5) * 0.4);
        dummy.rotation.set(0, rot + tier * 1.1, 0);
        dummy.scale.set(w, w * 0.65, w);
        dummy.updateMatrix();
        crownsInst.setMatrixAt(crIdx, dummy.matrix);
        crownsInst.setColorAt(crIdx, tier === 1 ? greenB : Math.random() > 0.5 ? greenA : greenC);
        crIdx++;
      }
    }
  });
  trunksInst.instanceMatrix.needsUpdate = true;
  crownsInst.instanceMatrix.needsUpdate = true;
  if (crownsInst.instanceColor) crownsInst.instanceColor.needsUpdate = true;
  mountainsGroup.add(trunksInst);
  mountainsGroup.add(crownsInst);

  // Coastal Basalt Boulders & Sea Stacks
  const rockCount = 140;
  const rockInst = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(2.0, 0),
    new THREE.MeshStandardMaterial({ color: 0x484b52, bumpMap: stoneBump, bumpScale: 0.3, roughness: 0.92 }),
    rockCount
  );
  rockInst.castShadow = true;
  rockInst.receiveShadow = true;
  for (let i = 0; i < rockCount; i++) {
    const a = (i / rockCount) * Math.PI * 2 + Math.random() * 0.15;
    const rad = 228 + Math.random() * 32;
    const rx = Math.cos(a) * rad;
    const rz = Math.sin(a) * rad;
    dummy.position.set(rx, Math.max(-0.8, sampleParadisHeight(rx, rz)) + 0.4, rz);
    dummy.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    dummy.scale.set(0.7 + Math.random() * 1.6, 0.5 + Math.random() * 1.4, 0.7 + Math.random() * 1.5);
    dummy.updateMatrix();
    rockInst.setMatrixAt(i, dummy.matrix);
  }
  rockInst.instanceMatrix.needsUpdate = true;
  scene.add(rockInst);

  // --- 8. RAIL-MOUNTED WALL CANNONS + MARLEY STEEL IRONCLADS + RIVER BARGES + SCOUT FLARES ---
  const cannonCount = 24;
  const cannonGeo = new THREE.CylinderGeometry(0.28, 0.42, 3.2, 8);
  cannonGeo.rotateX(Math.PI / 2);
  cannonGeo.translate(0, 0, 1.3);
  const cannonInst = new THREE.InstancedMesh(
    cannonGeo,
    new THREE.MeshStandardMaterial({ color: 0x262a30, roughness: 0.45, metalness: 0.78 }),
    cannonCount
  );
  cannonInst.castShadow = true;
  const cannonMeta = [];
  for (let i = 0; i < cannonCount; i++) {
    const isOuter = i < 16;
    const r = isOuter ? WALL_MARIA_R : WALL_ROSE_R;
    const a = (i / (isOuter ? 16 : 8)) * Math.PI * 2;
    cannonMeta.push({ x: Math.cos(a) * r, y: 4.8 + WALL_HEIGHT, z: Math.sin(a) * r, baseYaw: -a + Math.PI / 2, phase: i * 0.7 });
  }
  scene.add(cannonInst);

  // Marleyan Coal-Fired Steel Steamships / Ironclad Dreadnoughts (Canon Era Naval Tech!)
  const shipsGroup = new THREE.Group();
  scene.add(shipsGroup);
  const ships = [];
  const steelHullMat = new THREE.MeshStandardMaterial({ color: 0x242930, roughness: 0.52, metalness: 0.72 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0x8f887d, roughness: 0.65, metalness: 0.4 });
  for (let i = 0; i < 3; i++) {
    const sGroup = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.6, 10.5), steelHullMat);
    hull.position.y = 0.8;
    hull.castShadow = true;
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.8, 2.8), brassMat);
    bridge.position.set(0, 2.2, -0.5);
    const stack1 = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 2.6, 8), steelHullMat);
    stack1.position.set(0, 2.6, 1.8);
    const stack2 = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 2.2, 8), steelHullMat);
    stack2.position.set(0, 2.4, -2.5);
    sGroup.add(hull, bridge, stack1, stack2);
    shipsGroup.add(sGroup);
    ships.push({ group: sGroup, orbitR: 285 + i * 24, angle: 0.6 + i * 1.4, speed: 0.014 + i * 0.003, phase: i * 1.5 });
  }

  // Royal Road Convoys + River Evacuation Barges
  const convoyCount = 10;
  const convoyInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.1, 0.9, 1.8), new THREE.MeshBasicMaterial({ color: 0xffd166 }), convoyCount);
  const convoyMeta = [];
  for (let i = 0; i < convoyCount; i++) {
    convoyMeta.push({ isRiver: i < 4, isNS: i >= 4 && i < 8, prog: i / convoyCount, speed: 0.016 + Math.random() * 0.01 });
  }
  scene.add(convoyInst);

  // Drifting Highland Cloud Wisps + Green/Red Survey Corps Smoke Flares
  const cloudsGroup = new THREE.Group();
  scene.add(cloudsGroup);
  const glowTex = createSoftGlowTexture();
  const cloudSprites = [];
  for (let i = 0; i < 16; i++) {
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xb8cde0, transparent: true, opacity: 0.09, depthWrite: false }));
    spr.position.set((Math.random() - 0.5) * 420, 62 + Math.random() * 30, (Math.random() - 0.5) * 420);
    spr.scale.set(95 + Math.random() * 75, 42 + Math.random() * 28, 1);
    cloudsGroup.add(spr);
    cloudSprites.push({ spr, speedX: 1.8 + Math.random() * 2.0 });
  }

  const odmTrailsGroup = new THREE.Group();
  scene.add(odmTrailsGroup);
  const odmOrbs = [];
  function createOdmTrail(sx, sz, ex, ez, col = 0x22c55e) {
    const startVec = new THREE.Vector3(sx, sampleParadisHeight(sx, sz) + 12, sz);
    const endVec = new THREE.Vector3(ex, sampleParadisHeight(ex, ez) + 12, ez);
    const mid = startVec.clone().lerp(endVec, 0.5);
    mid.y += 28;
    const curve = new THREE.QuadraticBezierCurve3(startVec, mid, endVec);
    odmTrailsGroup.add(
      new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 0.4, 6, false), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.48 }))
    );
    const orb = new THREE.Mesh(new THREE.SphereGeometry(1.3, 10, 10), new THREE.MeshBasicMaterial({ color: 0x86efac }));
    odmTrailsGroup.add(orb);
    odmOrbs.push({ curve, orb, progress: Math.random(), speed: 0.005 + Math.random() * 0.003 });
  }
  createOdmTrail(-45, 88, -105, 175); // Scout HQ -> Giant Forest
  createOdmTrail(-105, 175, 0, WALL_MARIA_R); // Giant Forest -> Shiganshina
  createOdmTrail(WALL_ROSE_R, 0, WALL_SINA_R, 0, 0x38bdf8); // Karanes -> Stohess

  // Survey Corps Smoke Flares (Green formation signal & Red Titan warning plumes)
  const flarePositions = [
    { x: -105, z: 175, col: 0x22c55e },
    { x: -65, z: 195, col: 0xff2a2a },
    { x: 52, z: 205, col: 0xff2a2a },
  ];
  flarePositions.forEach((fp) => {
    const fy = sampleParadisHeight(fp.x, fp.z);
    const colCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(fp.x, fy + 2, fp.z),
      new THREE.Vector3(fp.x + 2, fy + 18, fp.z - 2),
      new THREE.Vector3(fp.x + 5, fy + 34, fp.z - 4),
    ]);
    odmTrailsGroup.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(colCurve, 16, 0.75, 6, false),
        new THREE.MeshBasicMaterial({ color: fp.col, transparent: true, opacity: 0.42 })
      )
    );
  });

  // Exterior Pure Titans roaming South & SW outside Wall Maria
  const titanSwarms = new THREE.Group();
  scene.add(titanSwarms);
  const titanSwarmsList = [];
  function createTitanSwarm(startX, startZ, count, speed) {
    const swarmGroup = new THREE.Group();
    swarmGroup.position.set(startX, 0, startZ);
    const titanGeo = new THREE.CylinderGeometry(0.8, 1.4, 5.2, 6);
    titanGeo.translate(0, 2.6, 0);
    const titanMat = new THREE.MeshBasicMaterial({ color: 0xff3b1f, transparent: true, opacity: 0.88 });
    for (let i = 0; i < count; i++) {
      const titan = new THREE.Mesh(titanGeo, titanMat);
      const ox = (Math.random() - 0.5) * 38;
      const oz = (Math.random() - 0.5) * 38;
      titan.position.set(ox, Math.max(0.6, sampleParadisHeight(startX + ox, startZ + oz)), oz);
      swarmGroup.add(titan);
    }
    titanSwarms.add(swarmGroup);
    titanSwarmsList.push({ group: swarmGroup, speed });
  }
  createTitanSwarm(-55, 212, 12, 0.04);
  createTitanSwarm(60, 206, 14, 0.05);

  const artillerySparksGroup = new THREE.Group();
  scene.add(artillerySparksGroup);
  const sparkCount = 30;
  const sparkPos = new Float32Array(sparkCount * 3);
  const sparkVel = [];
  for (let i = 0; i < sparkCount; i++) {
    sparkPos[i * 3 + 1] = -100;
    sparkVel.push(new THREE.Vector3());
  }
  const sparks = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(sparkPos, 3)),
    new THREE.PointsMaterial({ color: 0xffaa22, size: 5.5, map: glowTex, transparent: true, opacity: 1.0, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  artillerySparksGroup.add(sparks);
  addInterval(() => {
    const toggleEl = q('toggle-artillery');
    if (!toggleEl || !toggleEl.checked) return;
    const angle = Math.random() * Math.PI * 2;
    const startX = Math.cos(angle) * WALL_ROSE_R;
    const startZ = Math.sin(angle) * WALL_ROSE_R;
    for (let i = 0; i < 5; i++) {
      const sIdx = Math.floor(Math.random() * sparkCount);
      const pos = sparks.geometry.attributes.position.array;
      pos[sIdx * 3] = startX;
      pos[sIdx * 3 + 1] = 18;
      pos[sIdx * 3 + 2] = startZ;
      sparkVel[sIdx].set(Math.cos(angle) * (2.8 + Math.random() * 2), 0.6 + Math.random() * 1.8, Math.sin(angle) * (2.8 + Math.random() * 2));
    }
  }, 1500);

  const embersGroup = new THREE.Group();
  scene.add(embersGroup);
  const embersCount = 650;
  const embersPos = new Float32Array(embersCount * 3);
  for (let i = 0; i < embersCount * 3; i += 3) {
    embersPos[i] = (Math.random() - 0.5) * 760;
    embersPos[i + 1] = Math.random() * 160;
    embersPos[i + 2] = (Math.random() - 0.5) * 760;
  }
  const embersMesh = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(embersPos, 3)),
    new THREE.PointsMaterial({ size: 2.4, color: 0xff7b29, map: glowTex, transparent: true, opacity: 0.58, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  embersGroup.add(embersMesh);

  // --- 9. GROUNDED CANON LABELS & INTEL NODES ---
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

  create3DLabel('WALL MARIA (480km)', new THREE.Vector3(WALL_MARIA_R, 22, 0), 'text-[var(--radar-red)] text-xs tracking-widest opacity-85');
  create3DLabel('WALL ROSE (380km)', new THREE.Vector3(WALL_ROSE_R, 21, -24), 'text-[#38bdf8] text-xs tracking-widest opacity-85');
  create3DLabel('WALL SINA (250km)', new THREE.Vector3(-WALL_SINA_R, 21, 0), 'text-yellow-400 text-xs tracking-widest opacity-85');
  create3DLabel('MITRAS CAPITAL', new THREE.Vector3(0, baseY + 18, 0), 'text-amber-200 text-xs tracking-widest opacity-90');
  create3DLabel('UTOPIA DISTRICT', new THREE.Vector3(0, 22, -WALL_ROSE_R), 'text-sky-200/70 text-[10px] tracking-widest');
  create3DLabel('KROLVA DISTRICT', new THREE.Vector3(-WALL_ROSE_R, 22, 0), 'text-sky-200/70 text-[10px] tracking-widest');
  create3DLabel('EHRMICH DISTRICT', new THREE.Vector3(0, 22, WALL_SINA_R), 'text-amber-200/70 text-[10px] tracking-widest');
  create3DLabel('YARCKEL DISTRICT', new THREE.Vector3(-WALL_SINA_R, 22, -16), 'text-amber-200/70 text-[10px] tracking-widest');

  const nodes = [];
  const nodeGroup = new THREE.Group();
  scene.add(nodeGroup);
  mapData.forEach((data) => {
    const groundY = Math.max(0.5, sampleParadisHeight(data.x, data.z));
    const nodeY = groundY + (data.id === 'marley' ? 14 : 11);

    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.25, 0.25, 11, 8),
      new THREE.MeshBasicMaterial({ color: data.color, transparent: true, opacity: 0.55 })
    );
    beam.position.y = -5.5;

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(data.size > 4 ? 4.5 : 2.1, 0), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    const shell = new THREE.Mesh(
      new THREE.OctahedronGeometry(data.size > 4 ? 7.5 : 3.6, 0),
      new THREE.MeshBasicMaterial({ color: data.color, wireframe: true, transparent: true, opacity: 0.9 })
    );
    const basePulse = new THREE.Mesh(
      new THREE.RingGeometry(data.size * 1.1, data.size * 1.45, 28),
      new THREE.MeshBasicMaterial({ color: data.color, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
    );
    basePulse.rotation.x = -Math.PI / 2;
    basePulse.position.y = -9.5;

    const node = new THREE.Group();
    node.add(beam, core, shell, basePulse);
    node.position.set(data.x, nodeY, data.z);
    node.userData = data;

    const hitBox = new THREE.Mesh(new THREE.SphereGeometry(data.id === 'marley' ? 46 : 15, 8, 8), new THREE.MeshBasicMaterial({ visible: false }));
    hitBox.userData = data;
    node.add(hitBox);
    nodeGroup.add(node);
    nodes.push(node);

    create3DLabel(`[ ${data.name.toUpperCase()} ]`, new THREE.Vector3(data.x, nodeY + 8, data.z), 'text-white text-[11px] opacity-85 tracking-widest');
  });

  // --- 10. TOGGLES, DEFCON & CAMERA INTERACTIONS ---
  const tRadar = q('toggle-radar');
  const tTitans = q('toggle-titans');
  const tWeather = q('toggle-weather');
  const tCities = q('toggle-cities');
  const tMountains = q('toggle-mountains');
  const tOdm = q('toggle-odm');
  const tArtillery = q('toggle-artillery');

  const onRadarChange = (e) => (terrainUniforms.uRadarVis.value = e.target.checked ? 1.0 : 0.0);
  const onTitansChange = (e) => (titanSwarms.visible = e.target.checked);
  const onWeatherChange = (e) => (embersGroup.visible = e.target.checked);
  const onCitiesChange = (e) => (citiesGroup.visible = e.target.checked);
  const onMountainsChange = (e) => {
    mountainsGroup.visible = e.target.checked;
    terrainUniforms.uContours.value = e.target.checked ? 1.0 : 0.0;
  };
  const onOdmChange = (e) => (odmTrailsGroup.visible = e.target.checked);
  const onArtilleryChange = (e) => {
    artillerySparksGroup.visible = e.target.checked;
    if (!e.target.checked) {
      const pos = sparks.geometry.attributes.position.array;
      for (let i = 0; i < sparkCount; i++) pos[i * 3 + 1] = -100;
      sparks.geometry.attributes.position.needsUpdate = true;
    }
  };

  tRadar.addEventListener('change', onRadarChange);
  tTitans.addEventListener('change', onTitansChange);
  tWeather.addEventListener('change', onWeatherChange);
  tCities.addEventListener('change', onCitiesChange);
  tMountains.addEventListener('change', onMountainsChange);
  tOdm.addEventListener('change', onOdmChange);
  tArtillery.addEventListener('change', onArtilleryChange);

  let isDefcon1 = false;
  const defconBtn = q('defcon-btn');
  const crtOverlay = q('crt-overlay');
  const mainTitle = q('main-title');

  const onDefconClick = () => {
    isDefcon1 = !isDefcon1;
    playSound('defcon');
    const targetVal = isDefcon1 ? 1.0 : 0.0;
    gsap.to(terrainUniforms.uDefcon, { value: targetVal, duration: 0.9 });
    gsap.to(skyUniforms.uDefcon, { value: targetVal, duration: 0.9 });
    if (cinemaPass) gsap.to(cinemaPass.uniforms.uDefcon, { value: targetVal, duration: 0.9 });
    if (isDefcon1) {
      defconBtn.textContent = '[ DEFCON 1 // ACTIVE ]';
      defconBtn.classList.add('active');
      crtOverlay.classList.add('defcon');
      mainTitle.style.color = '#ff2a2a';
      gsap.to(scene.fog.color, { r: 0.14, g: 0.025, b: 0.02, duration: 0.9 });
      if (bloomPass) gsap.to(bloomPass, { strength: 0.56, duration: 0.8 });
    } else {
      defconBtn.textContent = '[ DEFCON 1 // NORMAL ]';
      defconBtn.classList.remove('active');
      crtOverlay.classList.remove('defcon');
      mainTitle.style.color = '#e2e8f0';
      gsap.to(scene.fog.color, { r: 0.043, g: 0.071, b: 0.11, duration: 0.9 });
      if (bloomPass) gsap.to(bloomPass, { strength: 0.28, duration: 0.8 });
    }
  };
  defconBtn.addEventListener('click', onDefconClick);

  const raycaster = new THREE.Raycaster();
  const mouse = new THREE.Vector2();
  const reticle = q('target-reticle');
  let hoveredNode = null;
  let selectedNode = null;
  let typeInterval;
  const hudDesc = q('hud-desc');
  const hudCursor = q('hud-cursor');

  function onMouseMove(event) {
    mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
    reticle.style.setProperty('--rx', `${event.clientX}px`);
    reticle.style.setProperty('--ry', `${event.clientY}px`);
    raycaster.setFromCamera(mouse, camera);
    const intersects = raycaster.intersectObjects(nodeGroup.children, true);
    if (intersects.length > 0) {
      const object = intersects[0].object.parent;
      if (hoveredNode !== object) {
        hoveredNode = object;
        document.body.style.cursor = 'crosshair';
        reticle.classList.add('active');
        playSound('hover');
        gsap.to(hoveredNode.scale, { x: 1.45, y: 1.45, z: 1.45, duration: 0.3, ease: 'back.out(1.7)' });
      }
    } else if (hoveredNode) {
      gsap.to(hoveredNode.scale, { x: 1, y: 1, z: 1, duration: 0.3 });
      hoveredNode = null;
      document.body.style.cursor = 'default';
      reticle.classList.remove('active');
    }
  }

  function focusCamera(targetPos) {
    gsap.to(camera.position, { x: targetPos.x + 36, y: targetPos.y + 42, z: targetPos.z + 58, duration: 1.35, ease: 'power3.inOut' });
    gsap.to(controls.target, { x: targetPos.x, y: targetPos.y - 4, z: targetPos.z, duration: 1.35, ease: 'power3.inOut' });
  }

  function typeWriter(text, element, speed = 16) {
    clearInterval(typeInterval);
    element.innerHTML = '';
    hudCursor.style.display = 'inline-block';
    let i = 0;
    typeInterval = addInterval(() => {
      if (i < text.length) {
        element.innerHTML += text.charAt(i);
        i++;
      } else {
        clearInterval(typeInterval);
      }
    }, speed);
  }

  function openHUD(data) {
    const panel = q('data-panel');
    q('hud-title').textContent = data.name;
    const statusEl = q('hud-status');
    statusEl.textContent = 'STATUS: ' + data.status;
    if (data.status.includes('DESTROYED') || data.status.includes('COLLAPSED') || data.status.includes('RUINED')) {
      statusEl.className = 'bg-gray-700 text-white px-2 py-1 text-xs font-bold tracking-widest uppercase';
    } else if (
      data.status.includes('RECOVERED') ||
      data.status.includes('SEALED') ||
      data.status.includes('OPERATIONAL') ||
      data.status.includes('ACTIVE') ||
      data.status.includes('SECURED')
    ) {
      statusEl.className = 'bg-emerald-500 text-black px-2 py-1 text-xs font-bold tracking-widest uppercase';
    } else {
      statusEl.className = 'bg-[var(--radar-red)] text-black px-2 py-1 text-xs font-bold tracking-widest uppercase';
    }
    q('hud-wall').textContent = data.wall;
    q('hud-cas').textContent = data.casualties;
    panel.classList.add('active');
    typeWriter(data.desc, hudDesc);
  }

  function onMouseClick(event) {
    if (event.target.closest('button') || event.target.closest('a') || event.target.closest('input') || event.target.closest('label')) return;
    if (hoveredNode) {
      playSound('click');
      selectedNode = hoveredNode;
      const data = selectedNode.userData;
      if (data.id === 'marley') {
        q('hud-title').textContent = data.name;
        q('hud-status').textContent = 'WARNING: ENEMY TERRITORY';
        q('data-panel').classList.add('active');
        typeWriter('INITIATING SATELLITE TRANSFER TO MARLEY COMMAND...', hudDesc);
        gsap.to(camera.position, {
          x: selectedNode.position.x + 40,
          y: selectedNode.position.y + 30,
          z: selectedNode.position.z + 40,
          duration: 1.1,
          ease: 'power3.in',
        });
        gsap.to(controls.target, {
          x: selectedNode.position.x,
          y: selectedNode.position.y,
          z: selectedNode.position.z,
          duration: 1.1,
          ease: 'power3.in',
          onComplete: () => navigate('/marley-map'),
        });
        return;
      }
      openHUD(data);
      focusCamera(selectedNode.position);
    }
  }

  const closePanelBtn = q('close-panel');
  const onClosePanel = () => {
    selectedNode = null;
    q('data-panel').classList.remove('active');
    clearInterval(typeInterval);
    hudDesc.innerHTML = '';
    gsap.to(camera.position, { x: 130, y: 185, z: 325, duration: 1.4, ease: 'power3.inOut' });
    gsap.to(controls.target, { x: 0, y: 6, z: 10, duration: 1.4, ease: 'power3.inOut' });
  };
  closePanelBtn.addEventListener('click', onClosePanel);

  const focusBtn = q('focus-btn');
  const onFocusClick = () => {
    if (selectedNode) focusCamera(selectedNode.position);
  };
  focusBtn.addEventListener('click', onFocusClick);

  const onResize = () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    if (composer) composer.setSize(window.innerWidth, window.innerHeight);
  };

  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('click', onMouseClick);
  window.addEventListener('resize', onResize, false);

  const clock = new THREE.Clock();
  const tempV = new THREE.Vector3();
  const animDummy = new THREE.Object3D();
  let animId = null;

  function animate() {
    animId = requestAnimationFrame(animate);
    const delta = Math.min(clock.getDelta(), 0.05);
    const elapsedTime = clock.getElapsedTime();

    if (introFinished && !isUserInteracting && !selectedNode) {
      const rotAng = delta * 0.028;
      const dx = camera.position.x - controls.target.x;
      const dz = camera.position.z - controls.target.z;
      camera.position.x = controls.target.x + dx * Math.cos(rotAng) - dz * Math.sin(rotAng);
      camera.position.z = controls.target.z + dx * Math.sin(rotAng) + dz * Math.cos(rotAng);
    }

    controls.update();

    terrainUniforms.uTime.value = elapsedTime * (isDefcon1 ? 1.8 : 1.0);
    if (cinemaPass) cinemaPass.uniforms.uTime.value = elapsedTime;
    lanternMat.opacity = 0.52 + 0.18 * Math.sin(elapsedTime * 3.1);

    for (let i = 0; i < cannonCount; i++) {
      const cm = cannonMeta[i];
      animDummy.position.set(cm.x, cm.y, cm.z);
      animDummy.rotation.set(0.08, cm.baseYaw + Math.sin(elapsedTime * 0.45 + cm.phase) * 0.28, 0);
      animDummy.scale.set(1, 1, 1);
      animDummy.updateMatrix();
      cannonInst.setMatrixAt(i, animDummy.matrix);
    }
    cannonInst.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < ships.length; i++) {
      const sh = ships[i];
      sh.angle += delta * sh.speed;
      const sx = Math.cos(sh.angle) * sh.orbitR;
      const sz = Math.sin(sh.angle) * sh.orbitR;
      sh.group.position.set(sx, 0.15 + Math.sin(elapsedTime * 1.6 + sh.phase) * 0.35, sz);
      sh.group.rotation.y = -sh.angle;
      sh.group.rotation.z = Math.sin(elapsedTime * 1.4 + sh.phase) * 0.05;
    }

    for (let i = 0; i < convoyCount; i++) {
      const cv = convoyMeta[i];
      cv.prog = (cv.prog + delta * cv.speed) % 1;
      if (cv.isRiver) {
        const rz = -75 + cv.prog * 245;
        const rx = Math.sin(rz * 0.022) * 14;
        const ry = Math.max(0.5, sampleParadisHeight(rx, rz) + 1.5);
        animDummy.position.set(rx, ry, rz);
        animDummy.rotation.set(0, 0, 0);
      } else if (cv.isNS) {
        const cz = -150 + cv.prog * 310;
        const cx = Math.sin(cz * 0.022) * 14 + 6.8;
        const cy = sampleParadisHeight(cx, cz);
        animDummy.position.set(cx, Math.max(1.2, cy + 0.6), cz);
        animDummy.rotation.set(0, 0, 0);
      } else {
        const cx = -115 + cv.prog * 230;
        const cy = sampleParadisHeight(cx, 0);
        animDummy.position.set(cx, Math.max(1.2, cy + 0.6), 0);
        animDummy.rotation.set(0, Math.PI / 2, 0);
      }
      animDummy.scale.set(1, 1, 1);
      animDummy.updateMatrix();
      convoyInst.setMatrixAt(i, animDummy.matrix);
    }
    convoyInst.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < cloudSprites.length; i++) {
      const cs = cloudSprites[i];
      cs.spr.position.x += delta * cs.speedX;
      if (cs.spr.position.x > 260) cs.spr.position.x = -260;
    }

    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      const shell = node.children[2];
      const pulse = node.children[3];
      shell.rotation.y += 0.014;
      shell.rotation.x += 0.008;
      const pScale = 1 + Math.sin(elapsedTime * 2.4 + i) * 0.22;
      pulse.scale.set(pScale, pScale, 1);
    }

    if (titanSwarms.visible) {
      for (let s = 0; s < titanSwarmsList.length; s++) {
        const swarm = titanSwarmsList[s];
        const spd = isDefcon1 ? swarm.speed * 1.9 : swarm.speed;
        swarm.group.position.z -= spd;
        if (swarm.group.position.z < -25) swarm.group.position.z = 55;
      }
    }

    for (let i = 0; i < odmOrbs.length; i++) {
      const trail = odmOrbs[i];
      trail.progress += trail.speed;
      if (trail.progress > 1) trail.progress = 0;
      trail.orb.position.copy(trail.curve.getPointAt(trail.progress));
    }

    if (embersGroup.visible) {
      const ePos = embersMesh.geometry.attributes.position.array;
      for (let i = 0; i < embersCount; i++) {
        ePos[i * 3 + 1] += isDefcon1 ? 0.65 : 0.25;
        ePos[i * 3] += Math.sin(elapsedTime + i) * 0.12;
        if (ePos[i * 3 + 1] > 160) ePos[i * 3 + 1] = 2;
      }
      embersMesh.geometry.attributes.position.needsUpdate = true;
    }

    if (artillerySparksGroup.visible) {
      const sPos = sparks.geometry.attributes.position.array;
      for (let i = 0; i < sparkCount; i++) {
        if (sPos[i * 3 + 1] > -50) {
          sPos[i * 3] += sparkVel[i].x;
          sPos[i * 3 + 1] += sparkVel[i].y;
          sPos[i * 3 + 2] += sparkVel[i].z;
          sparkVel[i].y -= 0.06;
          if (sPos[i * 3 + 1] < 0) sPos[i * 3 + 1] = -100;
        }
      }
      sparks.geometry.attributes.position.needsUpdate = true;
    }

    for (let i = 0; i < mapLabels.length; i++) {
      const label = mapLabels[i];
      tempV.copy(label.pos).project(camera);
      if (tempV.z > 1) {
        if (label.lastOpacity !== 0) {
          label.el.style.opacity = '0';
          label.lastOpacity = 0;
        }
      } else {
        const x = (tempV.x * 0.5 + 0.5) * window.innerWidth;
        const y = (tempV.y * -0.5 + 0.5) * window.innerHeight;
        label.el.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
        if (label.lastOpacity !== 1) {
          label.el.style.opacity = '1';
          label.lastOpacity = 1;
        }
      }
    }

    if (composer) composer.render();
    else renderer.render(scene, camera);
  }
  animate();

  return () => {
    if (animId) cancelAnimationFrame(animId);
    intervals.forEach((id) => clearInterval(id));
    gsap.killTweensOf(camera.position);
    gsap.killTweensOf(controls.target);
    gsap.killTweensOf(scene.fog.color);
    gsap.killTweensOf(terrainUniforms.uDefcon);
    gsap.killTweensOf(skyUniforms.uDefcon);
    if (cinemaPass) gsap.killTweensOf(cinemaPass.uniforms.uDefcon);
    if (bloomPass) gsap.killTweensOf(bloomPass);

    tRadar.removeEventListener('change', onRadarChange);
    tTitans.removeEventListener('change', onTitansChange);
    tWeather.removeEventListener('change', onWeatherChange);
    tCities.removeEventListener('change', onCitiesChange);
    tMountains.removeEventListener('change', onMountainsChange);
    tOdm.removeEventListener('change', onOdmChange);
    tArtillery.removeEventListener('change', onArtilleryChange);

    defconBtn.removeEventListener('click', onDefconClick);
    closePanelBtn.removeEventListener('click', onClosePanel);
    focusBtn.removeEventListener('click', onFocusClick);
    controls.removeEventListener('start', onCtrlStart);
    controls.removeEventListener('end', onCtrlEnd);
    window.removeEventListener('mousemove', onMouseMove);
    window.removeEventListener('click', onMouseClick);
    window.removeEventListener('resize', onResize);

    document.body.style.cursor = 'default';
    labelsContainer.innerHTML = '';
    controls.dispose();
    if (renderer.domElement && renderer.domElement.parentNode === container) {
      container.removeChild(renderer.domElement);
    }
    renderer.dispose();
    if (audioCtx) {
      audioCtx.close().catch(() => { });
    }
  };
}
