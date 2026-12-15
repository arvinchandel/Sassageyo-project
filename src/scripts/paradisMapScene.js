import * as THREE from 'three';
import gsap from 'gsap';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

const mapData = [
  {
    id: 'shiganshina',
    name: 'Shiganshina District',
    wall: 'South Wall Maria',
    status: 'RECOVERED / RUINED',
    casualties: '250,000+',
    color: 0xff2a2a,
    x: 0,
    z: 150,
    size: 4,
    desc: 'The hometown of Eren, Mikasa, and Armin. First point of breach in Year 845. Site of the Return to Shiganshina operation.',
  },
  {
    id: 'trost',
    name: 'Trost District',
    wall: 'South Wall Rose',
    status: 'SEALED / SECURE',
    casualties: '207 (Military)',
    color: 0x38bdf8,
    x: 0,
    z: 110,
    size: 4,
    desc: "Breached in Year 850. Site of humanity's first victory where Eren used a boulder to seal the gate.",
  },
  {
    id: 'stohess',
    name: 'Stohess District',
    wall: 'East Wall Sina',
    status: 'HEAVY COLLATERAL',
    casualties: 'Unknown (Civilian)',
    color: 0xffaa00,
    x: 70,
    z: 0,
    size: 4,
    desc: 'Affluent interior district. Destroyed during the capture of the Female Titan.',
  },
  {
    id: 'utgard',
    name: 'Utgard Castle',
    wall: 'Exterior Rose/Maria',
    status: 'DESTROYED',
    casualties: 'Nanaba, Gelgar',
    color: 0x9ca3af,
    x: -90,
    z: 130,
    size: 3,
    desc: 'Ancient ruins besieged by Titans commanded by the Beast Titan.',
  },
  {
    id: 'giant_trees',
    name: 'Giant Tree Forest',
    wall: 'Exterior Maria',
    status: 'WILDERNESS',
    casualties: 'Spec Ops Squad',
    color: 0x22c55e,
    x: -120,
    z: 180,
    size: 3,
    desc: '80-meter-tall trees. The only place outside the walls where ODM gear is effective.',
  },
  {
    id: 'chapel',
    name: 'Underground Chapel',
    wall: 'Interior Wall Sina',
    status: 'CAVED IN',
    casualties: 'Reiss Family',
    color: 0xc084fc,
    x: -10,
    z: -10,
    size: 3,
    desc: 'The cavern where Grisha Yeager stole the Founding Titan from the royal family.',
  },
  {
    id: 'marley',
    name: 'Marley Continent',
    wall: 'Across The Sea',
    status: 'ENEMY COMMAND',
    casualties: 'Classified',
    color: 0x38bdf8,
    x: -380,
    z: 245,
    size: 28,
    desc: 'The global superpower across the ocean. Protected by the Warrior unit. Click to intercept their radar.',
  },
  {
    id: 'scout_hq',
    name: 'Scout Regiment HQ',
    wall: 'Interior Wall Rose',
    status: 'OPERATIONAL',
    casualties: 'High Turnover',
    color: 0x22c55e,
    x: -40,
    z: 80,
    size: 2.5,
    desc: "A repurposed old castle serving as headquarters for the Survey Corps. Contains ODM maintenance facilities and Levi Squad's barracks.",
  },
  {
    id: 'basement',
    name: "Eren's Basement",
    wall: 'Shiganshina Underground',
    status: 'DECRYPTED',
    casualties: 'N/A',
    color: 0xfacc15,
    x: -12,
    z: 155,
    size: 2.5,
    desc: 'Hidden beneath the ruins of the Yeager family home. Holds three journals revealing the truth of the world and the existence of Marley.',
  },
  {
    id: 'execution_platform',
    name: 'The Execution Platform',
    wall: 'Exterior Wall Maria (South)',
    status: 'RUINED / ABANDONED',
    casualties: 'Thousands of Eldians',
    color: 0xf97316,
    x: 0,
    z: 240,
    size: 2.5,
    desc: 'The grim shoreline cliff where Marleyan authorities converted political dissidents and restorationists into Pure Titans.',
  },
  {
    id: 'historias_farm',
    name: "Historia's Orphanage Farm",
    wall: 'Wall Rose Sector',
    status: 'ACTIVE / PEACEFUL',
    casualties: 'None',
    color: 0x4ade80,
    x: 50,
    z: 90,
    size: 2.5,
    desc: 'A quiet agricultural sanctuary managed by Queen Historia Reiss, providing shelter and care for impoverished orphans.',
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

// Shared deterministic elevation field for terrain geometry + grounded 3D architecture
function sampleParadisHeight(x, z) {
  const distFromCenter = Math.hypot(x, z);
  const ang = Math.atan2(z, x);

  const peninsulaNose = Math.exp(-Math.pow(x / 56, 2)) * (z > 120 ? 34 : 0);
  const coastEdge =
    252 +
    peninsulaNose +
    Math.sin(ang * 3 + 0.6) * 20 +
    Math.cos(ang * 5 - 0.8) * 12 +
    (fbm2D(x * 0.012 + 3.1, z * 0.012 + 1.4) - 0.5) * 32;

  const coastMask = 1 - smoothstepJS(coastEdge - 28, coastEdge + 8, distFromCenter);
  if (coastMask <= 0.001) return -4.5;

  const plateau = 4.5 + (1 - smoothstepJS(50, 95, distFromCenter)) * 3.5;
  const hills = (fbm2D(x * 0.014 + 5.2, z * 0.014 + 2.7) - 0.35) * 14;

  const northWeight = smoothstepJS(-60, -210, z);
  const westWeight = smoothstepJS(-125, -245, x) * smoothstepJS(90, -140, z);
  const alpineZone = Math.min(1, northWeight + westWeight * 0.85);
  const ridgeBase = 1 - Math.abs(fbm2D(x * 0.018 + 11.4, z * 0.018 + 6.8) * 2 - 1);
  const alpineHeight = Math.pow(ridgeBase, 1.65) * 58 * alpineZone;

  const riverX = Math.sin(z * 0.022) * 16;
  const distToRiver = Math.abs(x - riverX);
  const riverMask = z > -185 ? 1 - smoothstepJS(2.5, 11.5, distToRiver) : 0;

  const flattenSpots = [
    { fx: 0, fz: 0, r: 30 },
    { fx: 0, fz: 150, r: 22 },
    { fx: 0, fz: 110, r: 20 },
    { fx: 70, fz: 0, r: 18 },
    { fx: 0, fz: -150, r: 18 },
    { fx: 0, fz: -110, r: 18 },
    { fx: 0, fz: 240, r: 14 },
  ];
  let flatFactor = 0;
  for (let i = 0; i < flattenSpots.length; i++) {
    const sp = flattenSpots[i];
    const d = Math.hypot(x - sp.fx, z - sp.fz);
    flatFactor = Math.max(flatFactor, 1 - smoothstepJS(sp.r * 0.4, sp.r, d));
  }

  let h = (plateau + hills * (1 - flatFactor * 0.72) + alpineHeight * (1 - flatFactor)) * coastMask;
  h -= riverMask * 5.2 * coastMask;
  return Math.max(-4.5, h);
}

// Procedural PBR Canvas Textures for masonry stone blocks, tiled roofs, and redwood bark
function createStoneBumpTexture(repX = 32, repY = 3) {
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
    const g = 70 + Math.floor(Math.random() * 110);
    ctx.fillStyle = `rgb(${g},${g},${g})`;
    ctx.fillRect(x, 0, 2, 128);
  }
  const tex = new THREE.CanvasTexture(cvs);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 4);
  return tex;
}

function createSoftGlowTexture() {
  const cvs = document.createElement('canvas');
  cvs.width = 32;
  cvs.height = 32;
  const ctx = cvs.getContext('2d');
  const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,200,120,0.65)');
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
  scene.fog = new THREE.FogExp2(0x0b121c, 0.00115);

  const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 1.5, 2200);
  camera.position.set(135, 210, 355);
  camera.lookAt(0, 10, 20);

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
        float r = texture2D(tDiffuse, vUv + dir * 0.0011).r;
        float g = texture2D(tDiffuse, vUv).g;
        float b = texture2D(tDiffuse, vUv - dir * 0.0011).b;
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
  controls.minDistance = 48;
  controls.maxDistance = 740;

  // --- 1. ATMOSPHERIC SKY DOME + CYCLES-STYLE SHADOW-CASTING SUN ---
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

  const hemiLight = new THREE.HemisphereLight(0x9bc4f2, 0x262930, 0.58);
  scene.add(hemiLight);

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

  // Rim bounce fill light from cool sky opposite sun
  const fillLight = new THREE.DirectionalLight(0x4c78a8, 0.38);
  fillLight.position.set(-220, 110, -190);
  scene.add(fillLight);

  // --- 2. BLENDER-STYLE PBR TERRAIN (MeshStandardMaterial + PCFSoftShadowMap + onBeforeCompile) ---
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

  const terrainMat = new THREE.MeshStandardMaterial({
    roughness: 0.90,
    metalness: 0.04,
  });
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

        // Wet shoreline basalt -> sandy cove -> lush meadow & forest moss -> granite -> snow peaks
        vec3 cShore = mix(vec3(0.055, 0.052, 0.048), vec3(0.24, 0.21, 0.16), smoothstep(0.5, 2.2, tH));
        vec3 cMeadow = mix(vec3(0.075, 0.135, 0.065), vec3(0.155, 0.165, 0.088), fbm2(tXZ * 0.025));
        vec3 cCliff = mix(vec3(0.13, 0.125, 0.12), vec3(0.23, 0.22, 0.21), tDet);
        vec3 cSnow = vec3(0.78, 0.83, 0.89);

        vec3 tAlbedo = mix(cShore, cMeadow, smoothstep(1.2, 4.2, tH));
        tAlbedo = mix(tAlbedo, cCliff, smoothstep(0.16, 0.42, tSlope));
        float snowM = smoothstep(27.0, 40.0, tH + (tDet - 0.5) * 8.0) * (1.0 - smoothstep(0.38, 0.65, tSlope));
        tAlbedo = mix(tAlbedo, cSnow, snowM);

        // Cobblestone royal highway network (Central North-South + East Stohess Road)
        float nsRoad = 1.0 - smoothstep(1.1, 2.6, abs(tXZ.x - sin(tXZ.y * 0.022) * 16.0 - 7.5));
        float ewRoad = 1.0 - smoothstep(1.1, 2.6, abs(tXZ.y));
        float roadMask = max(nsRoad * step(-150.0, tXZ.y) * step(tXZ.y, 165.0), ewRoad * step(-70.0, tXZ.x) * step(tXZ.x, 75.0)) * step(2.0, tH);
        tAlbedo = mix(tAlbedo, vec3(0.22, 0.20, 0.17), roadMask * 0.72);

        // Baked Ambient Occlusion & Contact Shadow along Wall Maria, Rose, and Sina bases
        float aoM = exp(-pow((tR - 150.0) / 3.0, 2.0));
        float aoR = exp(-pow((tR - 110.0) / 2.8, 2.0));
        float aoS = exp(-pow((tR - 70.0) / 2.6, 2.0));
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

  // --- 3. REAL SHADED OCEAN WITH COASTLINE SEAFOAM ---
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
          float fogAmt = 1.0 - exp(-pow(camDist * 0.00115, 2.0));
          vec3 fogCol = mix(vec3(0.06, 0.10, 0.15), vec3(0.16, 0.03, 0.02), uDefcon);
          col = mix(col, fogCol, clamp(fogAmt, 0.0, 0.94));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
  oceanMesh.rotation.x = -Math.PI / 2;
  oceanMesh.position.y = 0.0;
  scene.add(oceanMesh);

  // --- 4. BLENDER-GRADE FORTIFICATIONS: STONE MASONRY WALLS + BUTTRESSES + OUTLYING BASTIONS ---
  const stoneBump = createStoneBumpTexture(40, 2);
  const wallStoneMat = new THREE.MeshStandardMaterial({
    color: 0x7e7a72,
    bumpMap: stoneBump,
    bumpScale: 0.48,
    roughness: 0.86,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  const wallTopMat = new THREE.MeshStandardMaterial({
    color: 0x999389,
    roughness: 0.78,
    metalness: 0.1,
    side: THREE.DoubleSide,
  });

  const wallRadii = [150, 110, 70];
  const dummy = new THREE.Object3D();

  wallRadii.forEach((radius, idx) => {
    const wHeight = 14 - idx * 1.1;
    // Outer battered curtain wall + inner wall face
    const outerWall = new THREE.Mesh(new THREE.CylinderGeometry(radius + 0.8, radius + 2.2, wHeight, 128, 1, true), wallStoneMat);
    outerWall.position.y = 4.2 + wHeight * 0.5;
    outerWall.castShadow = true;
    outerWall.receiveShadow = true;
    scene.add(outerWall);

    const innerWall = new THREE.Mesh(new THREE.CylinderGeometry(radius - 0.8, radius - 1.5, wHeight, 128, 1, true), wallStoneMat);
    innerWall.position.y = 4.2 + wHeight * 0.5;
    innerWall.castShadow = true;
    innerWall.receiveShadow = true;
    scene.add(innerWall);

    const walkDeck = new THREE.Mesh(new THREE.RingGeometry(radius - 0.9, radius + 0.9, 128), wallTopMat);
    walkDeck.rotation.x = -Math.PI / 2;
    walkDeck.position.y = 4.2 + wHeight;
    walkDeck.receiveShadow = true;
    scene.add(walkDeck);

    // Subtle sentinel crest line
    const crestRing = new THREE.Mesh(
      new THREE.RingGeometry(radius - 0.25, radius + 0.25, 128),
      new THREE.MeshBasicMaterial({
        color: idx === 0 ? 0xff3b2f : idx === 1 ? 0x38bdf8 : 0xfacc15,
        transparent: true,
        opacity: 0.7,
        side: THREE.DoubleSide,
      })
    );
    crestRing.rotation.x = -Math.PI / 2;
    crestRing.position.y = 4.25 + wHeight;
    scene.add(crestRing);

    // Protruding semicircular Outlying Gate Bastions (N/S/E/W lore districts!)
    const angles = [0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2];
    angles.forEach((ang) => {
      const bx = Math.cos(ang) * (radius + 6);
      const bz = Math.sin(ang) * (radius + 6);
      const bastion = new THREE.Mesh(new THREE.CylinderGeometry(10, 11.5, wHeight - 1.2, 24, 1, true), wallStoneMat);
      bastion.position.set(bx, 4.2 + (wHeight - 1.2) * 0.5, bz);
      bastion.castShadow = true;
      bastion.receiveShadow = true;
      scene.add(bastion);
    });
  });

  // Instanced Buttress Piers wrapping all 3 Walls (216 piers -> 1 draw call!)
  const pierCount = 72 * 3;
  const pierGeo = new THREE.BoxGeometry(1.6, 1, 2.8);
  pierGeo.translate(0, 0.5, 0);
  const pierInstanced = new THREE.InstancedMesh(pierGeo, wallStoneMat, pierCount);
  pierInstanced.castShadow = true;
  pierInstanced.receiveShadow = true;
  let pIdx = 0;
  wallRadii.forEach((radius, idx) => {
    const wHeight = 14 - idx * 1.1;
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const px = Math.cos(a) * (radius + 1.5);
      const pz = Math.sin(a) * (radius + 1.5);
      dummy.position.set(px, 3.8, pz);
      dummy.rotation.set(0, -a + Math.PI / 2, 0);
      dummy.scale.set(1, wHeight + 0.8, 1);
      dummy.updateMatrix();
      pierInstanced.setMatrixAt(pIdx++, dummy.matrix);
    }
  });
  pierInstanced.instanceMatrix.needsUpdate = true;
  scene.add(pierInstanced);

  // Mitras Royal Palace Basilica (Multi-Part Sculpted Architectural Centerpiece)
  const palaceGroup = new THREE.Group();
  const baseY = sampleParadisHeight(0, 0);
  palaceGroup.position.set(0, baseY - 0.5, 0);
  scene.add(palaceGroup);

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(16, 19, 4, 16), wallStoneMat);
  plinth.position.y = 2;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  palaceGroup.add(plinth);

  const hall = new THREE.Mesh(new THREE.CylinderGeometry(9, 10.5, 11, 12), wallStoneMat);
  hall.position.y = 9;
  hall.castShadow = true;
  hall.receiveShadow = true;
  palaceGroup.add(hall);

  const domeMat = new THREE.MeshStandardMaterial({ color: 0x3f4c5e, roughness: 0.45, metalness: 0.45 });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(8.6, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), domeMat);
  dome.position.y = 14.5;
  dome.castShadow = true;
  palaceGroup.add(dome);

  const spire = new THREE.Mesh(new THREE.ConeGeometry(1.4, 14, 8), domeMat);
  spire.position.y = 28;
  spire.castShadow = true;
  palaceGroup.add(spire);

  for (let s = 0; s < 4; s++) {
    const a = (s / 4) * Math.PI * 2 + Math.PI / 4;
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.0, 16, 8), wallStoneMat);
    tower.position.set(Math.cos(a) * 11.5, 11, Math.sin(a) * 11.5);
    tower.castShadow = true;
    tower.receiveShadow = true;
    palaceGroup.add(tower);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.1, 5.5, 8), domeMat);
    roof.position.set(Math.cos(a) * 11.5, 21.5, Math.sin(a) * 11.5);
    roof.castShadow = true;
    palaceGroup.add(roof);
  }

  // Hero Landmark Keeps: Utgard Castle Ruins & Execution Harbor Pier
  const utgardY = sampleParadisHeight(-90, 130);
  const utgardKeep = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 5.2, 13, 14), wallStoneMat);
  utgardKeep.position.set(-90, utgardY + 6, 130);
  utgardKeep.castShadow = true;
  utgardKeep.receiveShadow = true;
  scene.add(utgardKeep);

  const pierY = sampleParadisHeight(0, 240);
  const harborPier = new THREE.Mesh(
    new THREE.BoxGeometry(8, 3.5, 26),
    new THREE.MeshStandardMaterial({ color: 0x6b665d, bumpMap: stoneBump, bumpScale: 0.3, roughness: 0.85 })
  );
  harborPier.position.set(0, Math.max(2.2, pierY + 1.5), 246);
  harborPier.castShadow = true;
  harborPier.receiveShadow = true;
  scene.add(harborPier);

  // --- 5. TWO-PART MEDIEVAL HOUSES (PLASTER WALLS + PITCHED GABLE/SLATE ROOFS) ---
  const citiesGroup = new THREE.Group();
  scene.add(citiesGroup);
  const citySpecs = [
    { x: 0, z: 150, radius: 13, count: 95 },
    { x: 0, z: 110, radius: 14, count: 110 },
    { x: 70, z: 0, radius: 14, count: 95 },
    { x: 0, z: 0, radius: 26, count: 220 },
  ];
  const totalBuildings = citySpecs.reduce((a, b) => a + b.count, 0);
  const houseBodyGeo = new THREE.BoxGeometry(1.4, 1, 1.4);
  houseBodyGeo.translate(0, 0.5, 0);
  const houseBodyMat = new THREE.MeshStandardMaterial({ color: 0xc8bfb0, bumpMap: stoneBump, bumpScale: 0.18, roughness: 0.78 });
  const houseBodyInst = new THREE.InstancedMesh(houseBodyGeo, houseBodyMat, totalBuildings);
  houseBodyInst.castShadow = true;
  houseBodyInst.receiveShadow = true;

  const roofGeo = new THREE.ConeGeometry(1.22, 0.95, 4);
  roofGeo.rotateY(Math.PI / 4);
  roofGeo.translate(0, 0.475, 0);
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.68, metalness: 0.12 });
  const houseRoofInst = new THREE.InstancedMesh(roofGeo, roofMat, totalBuildings);
  houseRoofInst.castShadow = true;
  houseRoofInst.receiveShadow = true;

  const terracottaCol = new THREE.Color(0x8c422c);
  const slateCol = new THREE.Color(0x3f4a59);
  const mossTileCol = new THREE.Color(0x5b5245);
  const houseColor = new THREE.Color();

  let bIdx = 0;
  citySpecs.forEach((spec) => {
    for (let i = 0; i < spec.count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const r = 4.5 + Math.sqrt(Math.random()) * spec.radius;
      const bx = spec.x + Math.cos(angle) * r;
      const bz = spec.z + Math.sin(angle) * r;
      const by = sampleParadisHeight(bx, bz);
      const sx = 0.85 + Math.random() * 0.7;
      const sz = 0.85 + Math.random() * 0.7;
      const h = 1.1 + Math.random() * 2.8;
      const rotY = Math.random() * Math.PI;

      dummy.position.set(bx, by - 0.35, bz);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(sx, h, sz);
      dummy.updateMatrix();
      houseBodyInst.setMatrixAt(bIdx, dummy.matrix);

      dummy.position.set(bx, by - 0.35 + h, bz);
      dummy.scale.set(sx * 1.08, 0.85 + Math.random() * 0.55, sz * 1.08);
      dummy.updateMatrix();
      houseRoofInst.setMatrixAt(bIdx, dummy.matrix);

      const pick = Math.random();
      houseColor.copy(pick < 0.58 ? terracottaCol : pick < 0.85 ? slateCol : mossTileCol);
      houseRoofInst.setColorAt(bIdx, houseColor);
      bIdx++;
    }
  });
  houseBodyInst.instanceMatrix.needsUpdate = true;
  houseRoofInst.instanceMatrix.needsUpdate = true;
  if (houseRoofInst.instanceColor) houseRoofInst.instanceColor.needsUpdate = true;
  citiesGroup.add(houseBodyInst);
  citiesGroup.add(houseRoofInst);

  // --- 6. MULTI-TIERED GIANT REDWOOD TREES (GNARLED TRUNKS + 3-CROWN LAYERED CANOPIES) ---
  const mountainsGroup = new THREE.Group();
  scene.add(mountainsGroup);
  const barkBump = createBarkBumpTexture();
  const treeClusters = [
    { x: -120, z: 180, radius: 34, count: 220, minH: 10, maxH: 18 },
    { x: 140, z: -95, radius: 38, count: 140, minH: 4.5, maxH: 8.5 },
    { x: -125, z: 65, radius: 28, count: 110, minH: 4.5, maxH: 8.5 },
  ];
  const treeTotal = treeClusters.reduce((a, b) => a + b.count, 0);

  const trunkGeo = new THREE.CylinderGeometry(0.24, 0.45, 1, 6);
  trunkGeo.translate(0, 0.5, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3526, bumpMap: barkBump, bumpScale: 0.35, roughness: 0.92 });
  const trunksInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeTotal);
  trunksInst.castShadow = true;
  trunksInst.receiveShadow = true;

  const crownGeo = new THREE.ConeGeometry(1.25, 1, 7);
  crownGeo.translate(0, 0.5, 0);
  const crownMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, metalness: 0.02 });
  const crownsInst = new THREE.InstancedMesh(crownGeo, crownMat, treeTotal * 3);
  crownsInst.castShadow = true;
  crownsInst.receiveShadow = true;

  const pineColA = new THREE.Color(0x1b4528);
  const pineColB = new THREE.Color(0x275731);
  const pineColC = new THREE.Color(0x163820);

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
      dummy.scale.set(0.85 + Math.random() * 0.45, th * 0.72, 0.85 + Math.random() * 0.45);
      dummy.updateMatrix();
      trunksInst.setMatrixAt(trIdx++, dummy.matrix);

      // 3 stacked conifer canopy boughs
      for (let tier = 0; tier < 3; tier++) {
        const tierFrac = tier / 3;
        const cWidth = (1.35 - tierFrac * 0.48) * (0.85 + th * 0.05);
        const cHeight = th * (0.42 - tier * 0.06);
        dummy.position.set(tx, ty - 0.2 + th * (0.32 + tier * 0.23), tz);
        dummy.rotation.set(0, rot + tier * 0.9, 0);
        dummy.scale.set(cWidth, cHeight, cWidth);
        dummy.updateMatrix();
        crownsInst.setMatrixAt(crIdx, dummy.matrix);
        crownsInst.setColorAt(crIdx, tier === 2 ? pineColB : tier === 1 ? pineColA : pineColC);
        crIdx++;
      }
    }
  });
  trunksInst.instanceMatrix.needsUpdate = true;
  crownsInst.instanceMatrix.needsUpdate = true;
  if (crownsInst.instanceColor) crownsInst.instanceColor.needsUpdate = true;
  mountainsGroup.add(trunksInst);
  mountainsGroup.add(crownsInst);

  // --- 7. ODM TRAILS, TITAN SIGNATURES, ARTILLERY & ATMOSPHERIC DUST ---
  const odmTrailsGroup = new THREE.Group();
  scene.add(odmTrailsGroup);
  const odmOrbs = [];
  function createOdmTrail(sx, sz, ex, ez) {
    const startVec = new THREE.Vector3(sx, sampleParadisHeight(sx, sz) + 4, sz);
    const endVec = new THREE.Vector3(ex, sampleParadisHeight(ex, ez) + 4, ez);
    const mid = startVec.clone().lerp(endVec, 0.5);
    mid.y += 28;
    const curve = new THREE.QuadraticBezierCurve3(startVec, mid, endVec);
    odmTrailsGroup.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(curve, 32, 0.4, 6, false),
        new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.5 })
      )
    );
    const orb = new THREE.Mesh(new THREE.SphereGeometry(1.3, 10, 10), new THREE.MeshBasicMaterial({ color: 0x86efac }));
    odmTrailsGroup.add(orb);
    odmOrbs.push({ curve, orb, progress: Math.random(), speed: 0.005 + Math.random() * 0.003 });
  }
  createOdmTrail(-40, 80, -120, 180);
  createOdmTrail(-120, 180, 0, 150);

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
  createTitanSwarm(-55, 225, 12, 0.04);
  createTitanSwarm(65, 215, 14, 0.05);

  const glowTex = createSoftGlowTexture();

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
    const startX = Math.cos(angle) * 110;
    const startZ = Math.sin(angle) * 110;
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

  // --- 8. GROUNDED INTEL NODES & LABELS ---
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

  create3DLabel('WALL MARIA', new THREE.Vector3(150, 22, 0), 'text-[var(--radar-red)] text-xs tracking-widest opacity-85');
  create3DLabel('WALL ROSE', new THREE.Vector3(110, 20, 0), 'text-[#38bdf8] text-xs tracking-widest opacity-85');
  create3DLabel('WALL SINA', new THREE.Vector3(70, 18, 0), 'text-yellow-400 text-xs tracking-widest opacity-85');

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
    node.add(beam);
    node.add(core);
    node.add(shell);
    node.add(basePulse);
    node.position.set(data.x, nodeY, data.z);
    node.userData = data;

    const hitBox = new THREE.Mesh(new THREE.SphereGeometry(data.id === 'marley' ? 46 : 15, 8, 8), new THREE.MeshBasicMaterial({ visible: false }));
    hitBox.userData = data;
    node.add(hitBox);
    nodeGroup.add(node);
    nodes.push(node);

    create3DLabel(`[ ${data.name.toUpperCase()} ]`, new THREE.Vector3(data.x, nodeY + 8, data.z), 'text-white text-[11px] opacity-85 tracking-widest');
  });

  // --- 9. TOGGLES, DEFCON & CAMERA INTERACTIONS ---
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
    if (data.status.includes('DESTROYED') || data.status.includes('CAVED') || data.status.includes('RUINED')) {
      statusEl.className = 'bg-gray-700 text-white px-2 py-1 text-xs font-bold tracking-widest uppercase';
    } else if (
      data.status.includes('RECOVERED') ||
      data.status.includes('SECURE') ||
      data.status.includes('OPERATIONAL') ||
      data.status.includes('ACTIVE')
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
  let animId = null;

  function animate() {
    animId = requestAnimationFrame(animate);
    const elapsedTime = clock.getElapsedTime();
    controls.update();

    terrainUniforms.uTime.value = elapsedTime * (isDefcon1 ? 1.8 : 1.0);
    if (cinemaPass) cinemaPass.uniforms.uTime.value = elapsedTime;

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
      audioCtx.close().catch(() => {});
    }
  };
}
