import * as THREE from 'three';
import gsap from 'gsap';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

const regionData = [
  {
    id: 'paradis',
    name: 'Paradis Island',
    status: 'OMEGA (FOUNDING TITAN)',
    color: 0xff2a2a,
    desc: 'An isolated island nation completely surrounded by walls. Acts as the final stronghold for the Subjects of Ymir. Intelligence confirms millions of dormant Colossal Titans.',
    link: '/paradis-map',
    btnText: 'ENTER PARADIS TACTICAL MAP',
    lat: -18,
    lon: 45,
  },
  {
    id: 'marley',
    name: 'Marley Continent',
    status: 'GLOBAL SUPERPOWER',
    color: 0x66d9ff,
    desc: "The dominant military superpower spanning the western continent. Marley relies on captured Eldian 'Warriors' wielding the Nine Titans. Coastal defenses are heavily fortified.",
    link: '/marley-map',
    btnText: 'ENTER MARLEY TACTICAL MAP',
    lat: 25,
    lon: -20,
  },
  {
    id: 'mideast',
    name: 'Mid-East Alliance',
    status: 'ACTIVE WARZONE',
    color: 0xffaa00,
    desc: 'A coalition currently locked in a brutal trench and naval war against Marley. They have developed advanced Anti-Titan Artillery capable of piercing the Armored Titan.',
    link: '/mideast-map',
    btnText: 'ENTER MID-EAST TACTICAL MAP',
    lat: 20,
    lon: 40,
  },
  {
    id: 'hizuru',
    name: 'Hizuru',
    status: 'NEUTRAL / OBSERVING',
    color: 0xb855ff,
    desc: "An isolated, technologically advanced nation in the Orient. They harbor secret diplomatic ties to Paradis Island and are developing the world's first flying boat.",
    link: '/hizuru-map',
    btnText: 'ENTER HIZURU TACTICAL MAP',
    lat: 10,
    lon: 130,
  },
];

const NOISE_GLSL = `
  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
          mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
          mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }
  float fbm(vec3 p) {
    float f = 0.0;
    f += 0.5000 * noise(p); p *= 2.02;
    f += 0.2500 * noise(p); p *= 2.03;
    f += 0.1250 * noise(p); p *= 2.01;
    f += 0.0625 * noise(p); p *= 2.02;
    f += 0.03125 * noise(p);
    return f / 0.96875;
  }
`;

export function initMapsScene(rootEl, navigate) {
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

  const container = q('canvas-container');
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x010205);

  const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 1, 3000);
  camera.position.set(0, 12, 168);

  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(dpr);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputEncoding = THREE.sRGBEncoding;
  container.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.045;
  controls.rotateSpeed = 0.55;
  controls.zoomSpeed = 0.75;
  controls.minDistance = 72;
  controls.maxDistance = 320;
  controls.enablePan = false;

  // Track user drag so auto-rotation yields smoothly
  let isUserInteracting = false;
  const onControlStart = () => {
    isUserInteracting = true;
  };
  const onControlEnd = () => {
    isUserInteracting = false;
  };
  controls.addEventListener('start', onControlStart);
  controls.addEventListener('end', onControlEnd);

  // Subtle high-threshold bloom + custom filmic ShaderPass (chromatic aberration, crimson LUT, 35mm grain)
  let composer = null;
  let bloomPass = null;
  let cinemaPass = null;
  const CinemaShader = {
    uniforms: {
      tDiffuse: { value: null },
      uTime: { value: 0 },
      uChromatic: { value: 0.0 },
      uGradeMix: { value: 0.0 },
      uGrain: { value: 0.0 },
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
      uniform float uChromatic;
      uniform float uGradeMix;
      uniform float uGrain;
      varying vec2 vUv;
      float hash12(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * 0.1031);
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.x + p3.y) * p3.z);
      }
      void main() {
        vec2 dir = vUv - 0.5;
        float dist = length(dir);
        vec2 offset = dir * uChromatic * (0.45 + dist * 2.1);
        float r = texture2D(tDiffuse, vUv + offset).r;
        float g = texture2D(tDiffuse, vUv).g;
        float b = texture2D(tDiffuse, vUv - offset).b;
        vec3 col = vec3(r, g, b);

        vec3 crimsonGrade = vec3(col.r * 1.12 + 0.012, col.g * 0.87, col.b * 0.83);
        col = mix(col, crimsonGrade, uGradeMix);

        float grain = (hash12(vUv * vec2(1280.0, 720.0) + fract(uTime * 17.3) * 100.0) - 0.5) * uGrain;
        col += grain * (0.35 + 0.65 * dot(col, vec3(0.299, 0.587, 0.114)));
        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }
    `,
  };
  try {
    const renderTarget = new THREE.WebGLMultisampleRenderTarget(
      Math.floor(window.innerWidth * dpr),
      Math.floor(window.innerHeight * dpr),
      { format: THREE.RGBAFormat, encoding: THREE.sRGBEncoding, samples: 4 }
    );
    const renderScene = new RenderPass(scene, camera);
    bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.32, 0.45, 0.88);
    cinemaPass = new ShaderPass(CinemaShader);
    composer = new EffectComposer(renderer, renderTarget);
    composer.setPixelRatio(dpr);
    composer.addPass(renderScene);
    composer.addPass(bloomPass);
    composer.addPass(cinemaPass);
  } catch {
    composer = null;
  }

  // Sun direction: illuminates right/front limb while keeping left limb in deep space shadow
  const sunDirection = new THREE.Vector3(0.82, 0.22, 0.52).normalize();

  // --- 1. DEEP SPACE MILKY WAY NEBULA BACKDROP ---
  const spaceBackdrop = new THREE.Mesh(
    new THREE.SphereGeometry(1200, 48, 32),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec3 vDir;
        ${NOISE_GLSL}
        void main() {
          float band = exp(-pow((vDir.y * 0.72 + vDir.x * 0.45) * 3.8, 2.0));
          float neb1 = fbm(vDir * 3.5);
          float neb2 = fbm(vDir * 8.0 + vec3(4.2));
          vec3 base = vec3(0.004, 0.006, 0.014);
          vec3 dust = mix(vec3(0.015, 0.028, 0.065), vec3(0.035, 0.025, 0.07), neb2);
          vec3 col = base + dust * band * smoothstep(0.32, 0.78, neb1) * 0.55;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
  scene.add(spaceBackdrop);

  // --- 2. CRISP MULTI-TEMPERATURE TWINKLING STARFIELD (6,000 stars) ---
  const starCount = 6000;
  const starPositions = new Float32Array(starCount * 3);
  const starColors = new Float32Array(starCount * 3);
  const starSizes = new Float32Array(starCount);
  const starPhases = new Float32Array(starCount);
  const palette = [
    new THREE.Color(0xffffff),
    new THREE.Color(0xcad8ff),
    new THREE.Color(0xfff1d6),
    new THREE.Color(0x9bbcff),
    new THREE.Color(0xffd7a3),
  ];

  for (let i = 0; i < starCount; i++) {
    const r = 420 + Math.random() * 680;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = r * Math.cos(phi);
    starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

    const c = palette[Math.floor(Math.random() * palette.length)];
    const brightness = 0.45 + Math.pow(Math.random(), 2.2) * 0.55;
    starColors[i * 3] = c.r * brightness;
    starColors[i * 3 + 1] = c.g * brightness;
    starColors[i * 3 + 2] = c.b * brightness;

    starSizes[i] = 0.75 + Math.pow(Math.random(), 3.0) * 2.6;
    starPhases[i] = Math.random() * Math.PI * 2;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  starGeo.setAttribute('aColor', new THREE.BufferAttribute(starColors, 3));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSizes, 1));
  starGeo.setAttribute('aPhase', new THREE.BufferAttribute(starPhases, 1));

  const starUniforms = { uTime: { value: 0 }, uOpacity: { value: 1.0 } };
  const starMat = new THREE.ShaderMaterial({
    uniforms: starUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute float aSize;
      attribute vec3 aColor;
      attribute float aPhase;
      uniform float uTime;
      varying vec3 vColor;
      varying float vTwinkle;
      void main() {
        vColor = aColor;
        vTwinkle = 0.72 + 0.28 * sin(uTime * 1.4 + aPhase);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * (340.0 / -mvPosition.z);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      varying vec3 vColor;
      varying float vTwinkle;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float core = exp(-d * d * 24.0);
        gl_FragColor = vec4(vColor, core * vTwinkle * uOpacity);
      }
    `,
  });
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

  // --- 3. DISTANT SUN CORONA & ORBITING MOON + SATELLITES ---
  const sunGroup = new THREE.Group();
  sunGroup.position.copy(sunDirection).multiplyScalar(680);
  const sunCore = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 24), new THREE.MeshBasicMaterial({ color: 0xfff8e8 }));
  const sunHalo = new THREE.Mesh(
    new THREE.PlaneGeometry(140, 140),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        varying vec2 vUv;
        void main() {
          float d = length(vUv - vec2(0.5)) * 2.0;
          float glow = exp(-d * 3.8) * 0.65 + exp(-d * 10.0) * 0.85;
          gl_FragColor = vec4(1.0, 0.88, 0.68, glow * smoothstep(1.0, 0.2, d));
        }
      `,
    })
  );
  sunGroup.add(sunCore);
  sunGroup.add(sunHalo);
  scene.add(sunGroup);

  // Orbiting Moon with crater shading
  const moonPivot = new THREE.Group();
  scene.add(moonPivot);
  const moonMesh = new THREE.Mesh(
    new THREE.SphereGeometry(4.2, 32, 32),
    new THREE.ShaderMaterial({
      uniforms: { uSunDir: { value: sunDirection } },
      vertexShader: `
        varying vec3 vNormalW;
        varying vec3 vLocal;
        void main() {
          vLocal = position;
          vNormalW = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uSunDir;
        varying vec3 vNormalW;
        varying vec3 vLocal;
        ${NOISE_GLSL}
        void main() {
          float cr = fbm(normalize(vLocal) * 6.0);
          vec3 albedo = mix(vec3(0.24, 0.25, 0.27), vec3(0.52, 0.53, 0.55), cr);
          float lit = smoothstep(-0.05, 0.7, dot(vNormalW, uSunDir));
          gl_FragColor = vec4(albedo * (lit * 0.95 + 0.03), 1.0);
        }
      `,
    })
  );
  moonMesh.position.set(-108, 22, -45);
  moonPivot.add(moonMesh);

  // Subtle Orbital Reconnaissance Satellites & Telemetry Rings
  const satRing1 = new THREE.Mesh(
    new THREE.RingGeometry(64.0, 64.18, 160),
    new THREE.MeshBasicMaterial({ color: 0x55aaff, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false })
  );
  satRing1.rotation.x = Math.PI / 2.25;
  satRing1.rotation.y = 0.28;
  scene.add(satRing1);

  const satRing2 = new THREE.Mesh(
    new THREE.RingGeometry(74.0, 74.16, 160),
    new THREE.MeshBasicMaterial({ color: 0x88ccff, transparent: true, opacity: 0.09, side: THREE.DoubleSide, depthWrite: false })
  );
  satRing2.rotation.x = -Math.PI / 2.8;
  satRing2.rotation.z = 0.45;
  scene.add(satRing2);

  function createSatellite(orbitRadius, tiltX, tiltZ, speed, beaconColor) {
    const pivot = new THREE.Group();
    pivot.rotation.x = tiltX;
    pivot.rotation.z = tiltZ;
    const craft = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 1.2), new THREE.MeshBasicMaterial({ color: 0xd0e2ff }));
    const panel = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.08, 0.7), new THREE.MeshBasicMaterial({ color: 0x2266cc }));
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), new THREE.MeshBasicMaterial({ color: beaconColor }));
    beacon.position.y = 0.6;
    craft.add(body);
    craft.add(panel);
    craft.add(beacon);
    craft.position.set(orbitRadius, 0, 0);
    pivot.add(craft);
    scene.add(pivot);
    return { pivot, craft, beacon, speed };
  }

  const satellites = [
    createSatellite(64.1, Math.PI / 2.25 - Math.PI / 2, 0.28, 0.14, 0x00ffff),
    createSatellite(74.1, -Math.PI / 2.8 - Math.PI / 2, 0.45, -0.09, 0xffaa00),
  ];

  // Occasional Shooting Stars
  const meteors = [];
  for (let i = 0; i < 4; i++) {
    const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(-18, -5, 0)]);
    const lineMat = new THREE.LineBasicMaterial({ color: 0xdbeafe, transparent: true, opacity: 0 });
    const line = new THREE.Line(lineGeo, lineMat);
    scene.add(line);
    meteors.push({
      mesh: line,
      mat: lineMat,
      active: false,
      timer: 2 + i * 3.5,
      vel: new THREE.Vector3(),
      life: 0,
    });
  }

  // --- 4. GLOBE & PHOTOREALISTIC EARTH SHADER ---
  const globeGroup = new THREE.Group();
  scene.add(globeGroup);
  const radius = 50;

  const globeUniforms = {
    uSunDir: { value: sunDirection },
    uTime: { value: 0 },
    uRumbleRadius: { value: 0 },
    uParadisPos: { value: new THREE.Vector3() },
    uBioMix: { value: 0 },
  };

  const globeGeo = new THREE.SphereGeometry(radius, 128, 128);
  const globeMat = new THREE.ShaderMaterial({
    uniforms: globeUniforms,
    vertexShader: `
      uniform vec3 uSunDir;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vLocalPos;
      varying vec3 vLocalSun;
      void main() {
        vLocalPos = position;
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPosition.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vec3 c0 = vec3(modelMatrix[0][0], modelMatrix[0][1], modelMatrix[0][2]);
        vec3 c1 = vec3(modelMatrix[1][0], modelMatrix[1][1], modelMatrix[1][2]);
        vec3 c2 = vec3(modelMatrix[2][0], modelMatrix[2][1], modelMatrix[2][2]);
        vLocalSun = normalize(vec3(dot(c0, uSunDir), dot(c1, uSunDir), dot(c2, uSunDir)));
        gl_Position = projectionMatrix * viewMatrix * worldPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      uniform float uTime;
      uniform float uRumbleRadius;
      uniform vec3 uParadisPos;
      uniform float uBioMix;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vLocalPos;
      varying vec3 vLocalSun;
      ${NOISE_GLSL}

      void main() {
        vec3 p = normalize(vLocalPos);
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);

        // Domain-warped fractal continents
        vec3 warp = vec3(
          fbm(p * 2.2 + vec3(1.4, 0.2, 3.1)),
          fbm(p * 2.2 + vec3(5.2, 1.3, 2.7)),
          fbm(p * 2.2 + vec3(2.8, 4.9, 1.1))
        );
        float continent = fbm(p * 2.55 + warp * 0.65);
        float micro = fbm(p * 14.0);
        float landMask = smoothstep(0.465, 0.485, continent);
        float shelf = smoothstep(0.425, 0.47, continent) * (1.0 - landMask);

        // Oceans: deep cobalt abyss -> sapphire -> coastal cyan shelf
        vec3 deepSea = vec3(0.012, 0.042, 0.125);
        vec3 midSea = vec3(0.025, 0.105, 0.255);
        vec3 coastal = vec3(0.055, 0.24, 0.36);
        vec3 oceanCol = mix(deepSea, midSea, smoothstep(0.25, 0.46, continent));
        oceanCol = mix(oceanCol, coastal, shelf * 0.75);

        // Continents: temperate green forests, subtropical arid ochre, mountain peaks, polar ice
        float lat = abs(p.y);
        float aridity = smoothstep(0.35, 0.7, fbm(p * 4.2 + vec3(7.1))) * (1.0 - smoothstep(0.25, 0.62, lat));
        vec3 forest = mix(vec3(0.06, 0.125, 0.05), vec3(0.11, 0.18, 0.08), micro);
        vec3 desert = mix(vec3(0.30, 0.24, 0.14), vec3(0.42, 0.34, 0.20), micro);
        vec3 landCol = mix(forest, desert, aridity);
        float ridge = smoothstep(0.58, 0.74, continent + (micro - 0.5) * 0.16);
        landCol = mix(landCol, vec3(0.24, 0.22, 0.20), ridge);
        float polarIce = smoothstep(0.76, 0.88, lat + (micro - 0.5) * 0.12);
        landCol = mix(landCol, vec3(0.68, 0.74, 0.80), polarIce);

        vec3 albedo = mix(oceanCol, landCol, landMask);

        // Cloud shadow projection onto planet surface for 3D depth
        vec3 cloudSamplePos = normalize(p + vec3(uTime * 0.004, 0.0, uTime * 0.002));
        vec3 cWarp = vec3(fbm(cloudSamplePos * 2.4 + vec3(uTime * 0.005, 0.0, 0.0)), fbm(cloudSamplePos * 2.4 + 3.7), 0.0);
        float cloudShadow = smoothstep(0.49, 0.74, fbm(cloudSamplePos * 3.1 + cWarp * 0.75));

        // Procedural terrain bump normal perturbation for realistic coastline & mountain ridge relief
        vec3 tangentX = normalize(cross(abs(p.y) < 0.95 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), p));
        vec3 tangentY = normalize(cross(p, tangentX));
        float hCenter = (continent + (micro - 0.5) * 0.14) * landMask;
        float hDx = (fbm(normalize(p + tangentX * 0.012) * 2.55 + warp * 0.65) + (micro - 0.5) * 0.14) * landMask;
        float hDy = (fbm(normalize(p + tangentY * 0.012) * 2.55 + warp * 0.65) + (micro - 0.5) * 0.14) * landMask;
        vec3 bumpLocal = normalize(p + tangentX * (hCenter - hDx) * 7.2 + tangentY * (hCenter - hDy) * 7.2);

        // Crisp physical solar lighting + subtle terrain relief (preserves crisp previous Blue Marble look)
        float ndotl = mix(dot(N, uSunDir), dot(bumpLocal, normalize(vLocalSun)), landMask * 0.55);
        float diffuse = smoothstep(-0.08, 0.68, ndotl);
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.4);
        float twilight = exp(-pow((ndotl + 0.02) * 8.5, 2.0));

        // Subtle atmospheric limb scatter over day side + subtle back-limb legibility
        vec3 skyTint = vec3(0.14, 0.42, 0.85) * fresnel * (0.16 + 0.84 * smoothstep(-0.15, 0.45, ndotl)) * 0.55;

        // Subtle ocean sun glint
        vec3 H = normalize(uSunDir + V);
        float spec = pow(max(dot(N, H), 0.0), 54.0) * (1.0 - landMask) * smoothstep(0.0, 0.25, ndotl);

        vec3 dayLit = albedo * (diffuse * 0.96 + 0.045) * (1.0 - cloudShadow * 0.30 * diffuse);
        vec3 twilightGlow = vec3(0.05, 0.16, 0.40) * twilight * 0.22;
        vec3 nightLights = vec3(0.0);
        if (landMask > 0.5 && ndotl < 0.0) {
          float regionMask = smoothstep(0.64, 0.80, fbm(p * 16.0));
          float cityDot = smoothstep(0.74, 0.88, noise(p * 115.0));
          float nightMask = 1.0 - smoothstep(-0.26, 0.0, ndotl);
          nightLights = vec3(1.0, 0.84, 0.55) * cityDot * regionMask * nightMask * 0.36;
        }

        vec3 finalColor = dayLit + twilightGlow + skyTint + vec3(0.35, 0.52, 0.72) * spec * 0.42 + nightLights;

        // The Rumbling Shockwave, Boiling Oceans & Marching Titan Wavefront
        if (uRumbleRadius > 0.08) {
          float cosArc = clamp(dot(p, normalize(uParadisPos)), -1.0, 1.0);
          float arcDist = acos(cosArc) * 30.0;
          float waveWarp = (fbm(p * 6.5 + vec3(0.0, uTime * 0.04, 0.0)) - 0.5) * 4.0 + (micro - 0.5) * 1.4;
          float distToParadis = max(0.0, arcDist + waveWarp);

          if (distToParadis < uRumbleRadius) {
            float dry = smoothstep(uRumbleRadius - 8.5, uRumbleRadius, distToParadis);
            float ashTex = smoothstep(0.25, 0.78, micro);
            if (landMask < 0.5) {
              vec3 abyss = vec3(0.025, 0.010, 0.012);
              vec3 boilSteam = vec3(0.62, 0.46, 0.40) * (0.65 + 0.35 * ashTex);
              finalColor = mix(abyss, boilSteam, dry * 0.85);
              finalColor += vec3(0.45, 0.11, 0.02) * dry * 0.45;
            } else {
              finalColor = mix(vec3(0.012, 0.010, 0.010), vec3(0.06, 0.02, 0.015), dry);
            }
            float crack = fbm(p * 15.0 + vec3(0.0, uTime * 0.025, 0.0));
            float pulse = 0.78 + 0.22 * sin(uTime * 3.4 + micro * 7.0);
            float crackHeat = mix(0.75, 1.45, dry);
            if (crack > 0.60) {
              finalColor += vec3(1.15, 0.22, 0.025) * smoothstep(0.60, 0.71, crack) * crackHeat * pulse;
            }
          } else if (distToParadis < uRumbleRadius + 5.2) {
            float edge = (distToParadis - uRumbleRadius) / 5.2;
            float waveCore = smoothstep(0.36, 0.0, edge);
            float waveHalo = smoothstep(0.95, 0.0, edge);
            float titanCells = smoothstep(0.54, 0.78, fbm(p * 34.0 - vec3(uTime * 0.12)));
            float steamVeil = smoothstep(0.35, 0.85, fbm(p * 11.0 + vec3(uTime * 0.08))) * smoothstep(1.0, 0.2, edge);
            finalColor = mix(finalColor, vec3(0.58, 0.42, 0.36), steamVeil * 0.62);
            finalColor += vec3(1.15, 0.24, 0.03) * waveHalo * 1.15;
            finalColor += vec3(1.35, 0.78, 0.28) * (waveCore * 0.85 + titanCells * waveHalo * 1.15);
          }
        }

        // Smooth Biometrics transition blend
        finalColor = mix(finalColor, vec3(0.02, 0.03, 0.05), uBioMix * 0.92);

        gl_FragColor = vec4(finalColor, 1.0);
      }
    `,
  });
  const globe = new THREE.Mesh(globeGeo, globeMat);
  globeGroup.add(globe);

  // --- 5. SWIRLING CYCLONIC CLOUD LAYER (ShaderMaterial) ---
  const cloudGeo = new THREE.SphereGeometry(radius + 0.55, 96, 96);
  const cloudMat = new THREE.ShaderMaterial({
    uniforms: {
      uSunDir: { value: sunDirection },
      uTime: globeUniforms.uTime,
      uOpacity: { value: 1.0 },
      uRumbleRadius: globeUniforms.uRumbleRadius,
      uParadisPos: globeUniforms.uParadisPos,
      uStormMix: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec3 vWorldNormal;
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      uniform float uTime;
      uniform float uOpacity;
      uniform float uRumbleRadius;
      uniform vec3 uParadisPos;
      uniform float uStormMix;
      varying vec3 vWorldNormal;
      varying vec3 vLocalPos;
      ${NOISE_GLSL}

      void main() {
        vec3 p = normalize(vLocalPos);
        vec3 warp = vec3(
          fbm(p * 2.4 + vec3(uTime * 0.006, 0.0, 0.0)),
          fbm(p * 2.4 + vec3(3.7, uTime * 0.004, 1.2)),
          fbm(p * 2.4 + vec3(1.5, 2.9, uTime * 0.005))
        );
        float c = fbm(p * 3.1 + warp * 0.78);
        float wispy = fbm(p * 9.5 + warp * 0.4);
        float density = smoothstep(0.47, 0.75, c * 0.82 + wispy * 0.18);

        float ndotl = dot(normalize(vWorldNormal), uSunDir);
        float lit = smoothstep(-0.10, 0.52, ndotl);
        float twilight = exp(-pow((ndotl + 0.02) * 8.0, 2.0));

        vec3 cloudCol = mix(vec3(0.04, 0.06, 0.12), vec3(0.86, 0.90, 0.95), lit);
        cloudCol += vec3(0.16, 0.28, 0.48) * twilight * 0.22;

        if (uRumbleRadius > 0.08 || uStormMix > 0.01) {
          float cosArc = clamp(dot(p, normalize(uParadisPos)), -1.0, 1.0);
          float arcDist = acos(cosArc) * 30.0 + (c - 0.5) * 4.2;
          float passed = smoothstep(uRumbleRadius + 2.5, uRumbleRadius - 4.5, arcDist) * step(0.1, uRumbleRadius);
          float steamBand = exp(-pow((arcDist - uRumbleRadius - 0.8) / 3.6, 2.0)) * step(0.1, uRumbleRadius);

          float steamTex = smoothstep(0.32, 0.76, wispy * 0.6 + c * 0.4);
          density = clamp(density + steamBand * steamTex * 0.55 + passed * 0.18, 0.0, 1.0);

          vec3 sootCol = mix(vec3(0.04, 0.015, 0.015), vec3(0.24, 0.06, 0.03), lit);
          cloudCol = mix(cloudCol, sootCol, max(passed * 0.85, uStormMix * 0.45));
          cloudCol = mix(cloudCol, vec3(0.95, 0.46, 0.22), steamBand * steamTex * 0.65);
        }

        gl_FragColor = vec4(cloudCol, density * 0.74 * uOpacity);
      }
    `,
  });
  const clouds = new THREE.Mesh(cloudGeo, cloudMat);
  globeGroup.add(clouds);

  // --- 6. THIN SUNLIT RAYLEIGH ATMOSPHERE RIM ---
  const atmosUniforms = {
    uSunDir: { value: sunDirection },
    uGlowColor: { value: new THREE.Color(0x3a8bff) },
    uIntensity: { value: 0.95 },
  };
  const atmosMat = new THREE.ShaderMaterial({
    uniforms: atmosUniforms,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec3 vViewNormal;
      varying vec3 vWorldNormal;
      void main() {
        vViewNormal = normalize(normalMatrix * normal);
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      uniform vec3 uGlowColor;
      uniform float uIntensity;
      varying vec3 vViewNormal;
      varying vec3 vWorldNormal;
      void main() {
        float rim = pow(0.62 - dot(vViewNormal, vec3(0.0, 0.0, 1.0)), 4.4);
        float daySide = smoothstep(-0.22, 0.45, dot(normalize(vWorldNormal), uSunDir));
        gl_FragColor = vec4(uGlowColor, 1.0) * rim * (0.16 + 0.84 * daySide) * uIntensity;
      }
    `,
  });
  const atmosphere = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.06, 96, 96), atmosMat);
  scene.add(atmosphere);

  // --- 7. BIOMETRICS WIREFRAME & POINT CLOUD ---
  const bioGlobe = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 1.002, 40, 40),
    new THREE.MeshBasicMaterial({ color: 0x1e3a5f, wireframe: true, transparent: true, opacity: 0 })
  );
  bioGlobe.visible = false;
  globeGroup.add(bioGlobe);

  const bioPtsCount = 16000;
  const bioPtsPos = new Float32Array(bioPtsCount * 3);
  let bioIdx = 0;
  for (let i = 0; i < 45000; i++) {
    if (bioIdx >= bioPtsCount) break;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    if (phi < 0.45 || phi > Math.PI - 0.45) continue;
    if (Math.sin(theta * 5) * Math.cos(phi * 5) + Math.random() > 0.5) {
      const r = radius * 1.012;
      bioPtsPos[bioIdx * 3] = r * Math.sin(phi) * Math.cos(theta);
      bioPtsPos[bioIdx * 3 + 1] = r * Math.cos(phi);
      bioPtsPos[bioIdx * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      bioIdx++;
    }
  }
  const bioPtsMat = new THREE.PointsMaterial({
    color: 0xffea00,
    size: 0.48,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
  });
  const bioPts = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(bioPtsPos, 3)), bioPtsMat);
  bioPts.visible = false;
  globeGroup.add(bioPts);

  // --- 8. RUMBLING STEAM & EMBER PLUME + PATHS PILLAR ---
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = 32;
  glowCanvas.height = 32;
  const gCtx = glowCanvas.getContext('2d');
  const gGrad = gCtx.createRadialGradient(16, 16, 0, 16, 16, 16);
  gGrad.addColorStop(0, 'rgba(255,255,255,1)');
  gGrad.addColorStop(0.35, 'rgba(255,180,100,0.65)');
  gGrad.addColorStop(1, 'rgba(0,0,0,0)');
  gCtx.fillStyle = gGrad;
  gCtx.fillRect(0, 0, 32, 32);
  const glowTex = new THREE.CanvasTexture(glowCanvas);

  const emberCount = 1200;
  const emberPos = new Float32Array(emberCount * 3);
  const emberCol = new Float32Array(emberCount * 3);
  const emberMeta = [];
  for (let i = 0; i < emberCount; i++) {
    emberPos[i * 3] = 0;
    emberPos[i * 3 + 1] = 0;
    emberPos[i * 3 + 2] = 0;
    const isFront = i < 720;
    if (isFront) {
      emberCol[i * 3] = 1.0;
      emberCol[i * 3 + 1] = 0.54 + Math.random() * 0.30;
      emberCol[i * 3 + 2] = 0.14 + Math.random() * 0.12;
    } else {
      emberCol[i * 3] = 0.92;
      emberCol[i * 3 + 1] = 0.20 + Math.random() * 0.18;
      emberCol[i * 3 + 2] = 0.04;
    }
    emberMeta.push({
      isFront,
      az: Math.random() * Math.PI * 2,
      azDrift: (Math.random() - 0.5) * 0.18,
      lag: isFront ? (Math.random() - 0.35) * 3.8 : 0.1 + Math.random() * 0.88,
      altitude: Math.random() * 5.2,
      speed: 0.45 + Math.random() * 1.15,
      phase: Math.random() * Math.PI * 2,
    });
  }
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  emberGeo.setAttribute('color', new THREE.BufferAttribute(emberCol, 3));
  const emberMat = new THREE.PointsMaterial({
    size: 1.85,
    map: glowTex,
    vertexColors: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const emberSystem = new THREE.Points(emberGeo, emberMat);
  globeGroup.add(emberSystem);

  // Foreground Space Ash & Ember Snow
  const ashCount = 420;
  const ashPos = new Float32Array(ashCount * 3);
  const ashMeta = [];
  for (let i = 0; i < ashCount; i++) {
    ashPos[i * 3] = (Math.random() - 0.5) * 190;
    ashPos[i * 3 + 1] = (Math.random() - 0.5) * 120;
    ashPos[i * 3 + 2] = 25 + Math.random() * 88;
    ashMeta.push({
      vx: (Math.random() - 0.5) * 1.4,
      vy: 1.2 + Math.random() * 2.6,
      vz: (Math.random() - 0.5) * 1.2,
      phase: Math.random() * Math.PI * 2,
    });
  }
  const ashGeo = new THREE.BufferGeometry();
  ashGeo.setAttribute('position', new THREE.BufferAttribute(ashPos, 3));
  const ashMat = new THREE.PointsMaterial({
    color: 0xff6b3d,
    size: 0.9,
    map: glowTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const ashSystem = new THREE.Points(ashGeo, ashMat);
  scene.add(ashSystem);

  // Coordinate Paths Tree (rooted on Paradis Island once paradisVec is computed)
  const pathsGroup = new THREE.Group();
  const pathsSpin = new THREE.Group();
  pathsGroup.visible = false;
  pathsGroup.add(pathsSpin);
  globeGroup.add(pathsGroup);

  const shockRing = new THREE.Mesh(
    new THREE.RingGeometry(1.4, 2.2, 64),
    new THREE.MeshBasicMaterial({
      color: 0xffe484,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  shockRing.rotation.x = -Math.PI / 2;
  shockRing.position.y = 0.6;
  pathsGroup.add(shockRing);

  const pTrunk = new THREE.Mesh(
    new THREE.CylinderGeometry(3.2, 11, 780, 32, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xb86bff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  pTrunk.position.y = 385;
  pathsSpin.add(pTrunk);

  const pCore = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 4.2, 740, 24, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xfff1a8,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  pCore.position.y = 365;
  pathsSpin.add(pCore);

  const pThreadMat = new THREE.MeshBasicMaterial({
    color: 0xffe066,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  for (let i = 0; i < 80; i++) {
    const ang = Math.random() * Math.PI * 2;
    const pts = [
      new THREE.Vector3(Math.cos(ang) * 2.5, -2, Math.sin(ang) * 2.5),
      new THREE.Vector3(Math.cos(ang) * 8, 60 + Math.random() * 80, Math.sin(ang) * 8),
      new THREE.Vector3(Math.cos(ang) * (130 + Math.random() * 240), 320 + Math.random() * 380, Math.sin(ang) * (130 + Math.random() * 240)),
    ];
    const tMesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 36, 0.55, 8, false), pThreadMat);
    pathsSpin.add(tMesh);
    // Fractal secondary Paths sub-branching off mid-canopy
    if (i % 3 === 0) {
      const forkAng = ang + (Math.random() - 0.5) * 0.75;
      const midPt = pts[1].clone().lerp(pts[2], 0.45);
      const branchPts = [
        midPt,
        midPt.clone().add(new THREE.Vector3(Math.cos(forkAng) * 55, 110, Math.sin(forkAng) * 55)),
        midPt.clone().add(new THREE.Vector3(Math.cos(forkAng) * 140, 250 + Math.random() * 140, Math.sin(forkAng) * 140)),
      ];
      const bMesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(branchPts), 20, 0.34, 6, false), pThreadMat);
      pathsSpin.add(bMesh);
    }
  }

  // Upper-atmosphere Coordinate lightning arcs radiating across Paradis at 10.4s
  const lightningMat = new THREE.LineBasicMaterial({
    color: 0xf4d3ff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  for (let l = 0; l < 4; l++) {
    const boltPts = [];
    const baseAng = (l / 4) * Math.PI * 2 + 0.3;
    for (let s = 0; s <= 12; s++) {
      const f = s / 12;
      const rSpan = 2 + f * 26;
      const angle = baseAng + Math.sin(f * 6.0 + l) * 0.35;
      boltPts.push(new THREE.Vector3(Math.cos(angle) * rSpan, 1.5 + Math.sin(f * Math.PI) * 5.5 + (Math.random() - 0.5) * 2.2, Math.sin(angle) * rSpan));
    }
    const boltGeo = new THREE.BufferGeometry().setFromPoints(boltPts);
    pathsSpin.add(new THREE.Line(boltGeo, lightningMat));
  }

  // Instanced 3D Colossal Titan Silhouettes marching along the live Rumbling wavefront
  const titanCount = 360;
  const titanGeom = new THREE.ConeGeometry(0.28, 1.75, 5);
  titanGeom.translate(0, 0.875, 0);
  const titanMat = new THREE.MeshBasicMaterial({ color: 0x160503, transparent: true, opacity: 0.94 });
  const instancedTitans = new THREE.InstancedMesh(titanGeom, titanMat, titanCount);
  instancedTitans.frustumCulled = false;
  instancedTitans.visible = false;
  globeGroup.add(instancedTitans);

  const titanMeta = [];
  const titanDummy = new THREE.Object3D();
  const titanNormal = new THREE.Vector3();
  const titanUp = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < titanCount; i++) {
    titanMeta.push({
      az: (i / titanCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.04,
      lag: (Math.random() - 0.5) * 2.2,
      scaleXZ: 0.65 + Math.random() * 0.65,
      scaleY: 0.75 + Math.random() * 0.85,
      phase: Math.random() * Math.PI * 2,
    });
    titanDummy.scale.set(0, 0, 0);
    titanDummy.updateMatrix();
    instancedTitans.setMatrixAt(i, titanDummy.matrix);
  }
  instancedTitans.instanceMatrix.needsUpdate = true;

  // --- 9. REGION NODES, LABELS, FLEET ARCS & MEMORY SHARDS ---
  function latLonToVector3(lat, lon, r) {
    const phi = (90 - lat) * (Math.PI / 180);
    const theta = (lon + 90) * (Math.PI / 180);
    return new THREE.Vector3(-(r * Math.sin(phi) * Math.cos(theta)), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(theta));
  }

  const nodes = [];
  const labelsContainer = q('labels-container');
  labelsContainer.innerHTML = '';
  const mapLabels = [];
  function create3DLabel(text, position, colorClass) {
    const el = document.createElement('div');
    el.className = `map-label ${colorClass}`;
    el.innerHTML = text;
    labelsContainer.appendChild(el);
    mapLabels.push({ el, pos: position, lastOpacity: -1 });
  }

  regionData.forEach((data) => {
    const pos = latLonToVector3(data.lat, data.lon, radius + 1.4);
    const nodeGroup = new THREE.Group();
    nodeGroup.position.copy(pos);
    nodeGroup.lookAt(0, 0, 0);

    const outerRing = new THREE.Mesh(
      new THREE.RingGeometry(1.75, 2.0, 36),
      new THREE.MeshBasicMaterial({ color: data.color, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
    );
    const pulseRing = new THREE.Mesh(
      new THREE.RingGeometry(2.3, 2.45, 36),
      new THREE.MeshBasicMaterial({ color: data.color, transparent: true, opacity: 0.4, side: THREE.DoubleSide })
    );
    const core = new THREE.Mesh(new THREE.CircleGeometry(0.55, 20), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    nodeGroup.add(outerRing);
    nodeGroup.add(pulseRing);
    nodeGroup.add(core);
    nodeGroup.userData.pulseRing = pulseRing;

    const hitBox = new THREE.Mesh(new THREE.SphereGeometry(4.5, 16, 16), new THREE.MeshBasicMaterial({ visible: false }));
    hitBox.userData = data;
    nodeGroup.add(hitBox);
    globeGroup.add(nodeGroup);
    nodes.push(nodeGroup);

    let cc =
      data.id === 'paradis'
        ? 'text-[var(--neon-red)]'
        : data.id === 'mideast'
        ? 'text-[#ffaa00]'
        : data.id === 'hizuru'
        ? 'text-[#c084fc]'
        : 'text-[var(--hud-cyan)]';
    create3DLabel(`[ ${data.name} ]`, pos.clone().multiplyScalar(1.075), cc);
  });

  const paradisVec = latLonToVector3(regionData[0].lat, regionData[0].lon, radius);
  globeUniforms.uParadisPos.value.copy(paradisVec);
  const pAxis = paradisVec.clone().normalize();
  const pRef = Math.abs(pAxis.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  const pU = new THREE.Vector3().crossVectors(pRef, pAxis).normalize();
  const pV = new THREE.Vector3().crossVectors(pAxis, pU).normalize();
  pathsGroup.position.copy(paradisVec);
  pathsGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), pAxis);
  pathsGroup.scale.set(0.08, 0.005, 0.08);
  const marleyVec = latLonToVector3(regionData[1].lat, regionData[1].lon, radius + 1);
  const midEastVec = latLonToVector3(regionData[2].lat, regionData[2].lon, radius + 1);

  // Geodesic arc distances from Paradis for live regional fall alerts
  const regionMilestones = regionData.slice(1).map((data) => {
    const dir = latLonToVector3(data.lat, data.lon, 1).normalize();
    return {
      id: data.id,
      name: data.name,
      arcDist: Math.acos(Math.max(-1, Math.min(1, pAxis.dot(dir)))) * radius,
      fired: false,
    };
  });

  const fleetGroup = new THREE.Group();
  globeGroup.add(fleetGroup);
  const fleetOrbs = [];
  function createFleetPath(start, end, color) {
    const mid = start.clone().lerp(end, 0.5).normalize().multiplyScalar(radius + 4.5);
    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 24, 0.055, 6, false),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.32 })
    );
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    fleetGroup.add(tube);
    fleetGroup.add(orb);
    fleetOrbs.push({ curve, orb, progress: Math.random(), speed: 0.002 + Math.random() * 0.003 });
  }
  createFleetPath(marleyVec, midEastVec, 0xffaa00);
  createFleetPath(midEastVec, marleyVec, 0xffaa00);

  // Floating Crystal Memory Shards
  const shards = [];
  const shardImages = [
    'https://placehold.co/600x400/000/fff?text=MEMORY+FRAGMENT:\\nTHE+BASEMENT+KEY',
    'https://placehold.co/600x400/000/fff?text=MEMORY+FRAGMENT:\\nTHAT+SCENERY',
    'https://placehold.co/600x400/000/fff?text=MEMORY+FRAGMENT:\\nYMIR%27S+PIG',
  ];
  for (let i = 0; i < 3; i++) {
    const sGroup = new THREE.Group();
    const mesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.9, 0),
      new THREE.MeshBasicMaterial({ color: 0x99d5ff, wireframe: true, transparent: true, opacity: 0.9 })
    );
    const inner = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    const hitbox = new THREE.Mesh(new THREE.SphereGeometry(3.8, 8, 8), new THREE.MeshBasicMaterial({ visible: false }));
    hitbox.userData = { isShard: true, img: shardImages[i] };
    sGroup.add(mesh);
    sGroup.add(inner);
    sGroup.add(hitbox);
    scene.add(sGroup);
    shards.push({
      group: sGroup,
      mesh,
      ang1: Math.random() * Math.PI * 2,
      ang2: Math.random() * Math.PI,
      speed: 0.0022 + Math.random() * 0.0022,
      rad: 68 + Math.random() * 18,
    });
  }

  // --- 10. WEB AUDIO & INTERACTIONS ---
  let audioCtx, rumbleOsc, rumbleSub, rumbleGain, rumbleNoiseBuf;
  function initAudio() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    if (!rumbleNoiseBuf) {
      const len = audioCtx.sampleRate * 0.6;
      rumbleNoiseBuf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
      const dat = rumbleNoiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) dat[i] = Math.random() * 2 - 1;
    }
  }
  function playCoordinateChime() {
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    [220, 330, 554.37].forEach((freq, idx) => {
      const osc = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.015, now + 2.2);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(idx === 0 ? 0.09 : 0.045, now + 0.14);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 2.6);
      osc.connect(g).connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 2.65);
    });
  }
  function playTitanFootstep() {
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    const thud = audioCtx.createOscillator();
    const thudGain = audioCtx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(60, now);
    thud.frequency.exponentialRampToValueAtTime(22, now + 0.45);
    thudGain.gain.setValueAtTime(0.001, now);
    thudGain.gain.linearRampToValueAtTime(0.22, now + 0.035);
    thudGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.65);
    thud.connect(thudGain).connect(audioCtx.destination);
    thud.start(now);
    thud.stop(now + 0.68);

    if (rumbleNoiseBuf) {
      const nSrc = audioCtx.createBufferSource();
      nSrc.buffer = rumbleNoiseBuf;
      const lp = audioCtx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(140, now);
      lp.frequency.exponentialRampToValueAtTime(48, now + 0.55);
      const nGain = audioCtx.createGain();
      nGain.gain.setValueAtTime(0.001, now);
      nGain.gain.linearRampToValueAtTime(0.10, now + 0.04);
      nGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.6);
      nSrc.connect(lp).connect(nGain).connect(audioCtx.destination);
      nSrc.start(now);
    }
  }
  function playRadio() {
    if (!audioCtx) return;
    const len = audioCtx.sampleRate * 0.25;
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const dat = buf.getChannelData(0);
    for (let i = 0; i < len; i++) dat[i] = Math.random() * 2 - 1;
    const src = audioCtx.createBufferSource();
    src.buffer = buf;
    const bp = audioCtx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1500;
    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.03, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.25);
    src.connect(bp).connect(gain).connect(audioCtx.destination);
    src.start();
  }

  let isRumbling = false;
  let rumblingRadius = 0;
  let globalPopulation = 1854920314;
  const counterEl = q('population-counter');
  const landmassEl = q('landmass-counter');
  const raycaster = new THREE.Raycaster();
  const mouse = new THREE.Vector2();
  const dataPanel = q('data-panel');
  let hoveredNode = null;
  let selectedNode = null;

  const onMouseMove = (e) => {
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
    if (isRumbling) return;

    raycaster.setFromCamera(mouse, camera);
    const intersects = raycaster.intersectObjects([...globeGroup.children, ...shards.map((s) => s.group)], true);
    let hitNode = null;
    let hitShard = null;
    for (let obj of intersects) {
      if (obj.object.userData && obj.object.userData.id) {
        hitNode = obj.object.parent;
        break;
      }
      if (obj.object.userData && obj.object.userData.isShard) {
        hitShard = obj.object;
        break;
      }
    }

    if (hitNode || hitShard) {
      if (hoveredNode !== (hitNode || hitShard)) {
        hoveredNode = hitNode || hitShard;
        document.body.style.cursor = 'crosshair';
        if (hitNode) gsap.to(hoveredNode.scale, { x: 1.4, y: 1.4, z: 1.4, duration: 0.35, ease: 'back.out(1.7)' });
      }
    } else if (hoveredNode) {
      if (hoveredNode.parent === globeGroup) gsap.to(hoveredNode.scale, { x: 1, y: 1, z: 1, duration: 0.3 });
      hoveredNode = null;
      document.body.style.cursor = 'default';
    }
  };

  const onClick = (e) => {
    if (e.target.closest('button') || e.target.closest('a') || isRumbling) return;
    initAudio();
    if (hoveredNode) {
      if (hoveredNode.userData && hoveredNode.userData.isShard) {
        const flash = q('shard-flash');
        q('shard-image').src = hoveredNode.userData.img;
        flash.style.opacity = 1;
        addTimeout(() => {
          flash.style.opacity = 0;
        }, 500);
        return;
      }
      playRadio();
      selectedNode = hoveredNode;
      const data = selectedNode.children.find((c) => c.userData.id).userData;
      q('hud-title').textContent = data.name;
      const statusEl = q('hud-status');
      statusEl.textContent = data.status;
      const linkBtn = q('btn-satellite');

      if (data.id === 'paradis') {
        statusEl.style.color = 'var(--neon-red)';
        q('btn-sat-text').style.color = 'var(--neon-red)';
        linkBtn.style.pointerEvents = 'auto';
      } else if (data.id === 'mideast') {
        statusEl.style.color = '#ffaa00';
        q('btn-sat-text').style.color = '#ffaa00';
        linkBtn.style.pointerEvents = 'auto';
      } else if (data.id === 'hizuru') {
        statusEl.style.color = '#c084fc';
        q('btn-sat-text').style.color = '#c084fc';
        linkBtn.style.pointerEvents = 'auto';
      } else {
        statusEl.style.color = 'var(--hud-cyan)';
        q('btn-sat-text').style.color = 'var(--hud-cyan)';
        linkBtn.style.pointerEvents = 'auto';
      }

      linkBtn.setAttribute('data-route', data.link);
      q('btn-sat-text').innerText = data.btnText;
      q('hud-desc').innerText = data.desc;
      dataPanel.classList.add('active');

      const targetPos = selectedNode.position.clone().normalize();
      const euler = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(targetPos, new THREE.Vector3(0, 0, 1)));
      gsap.to(globeGroup.rotation, { x: euler.x, y: euler.y, z: euler.z, duration: 1.4, ease: 'power3.inOut' });
      gsap.to(camera.position, { x: 0, y: 8, z: 102, duration: 1.4, ease: 'power3.inOut' });
    }
  };

  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('click', onClick);

  const closePanelBtn = q('close-panel');
  const onClosePanel = () => {
    selectedNode = null;
    dataPanel.classList.remove('active');
    gsap.to(camera.position, { x: 0, y: 12, z: 168, duration: 1.4, ease: 'power2.out' });
  };
  closePanelBtn.addEventListener('click', onClosePanel);

  const satBtn = q('btn-satellite');
  const onSatelliteClick = (e) => {
    e.preventDefault();
    if (satBtn.style.pointerEvents === 'none') return;
    const route = satBtn.getAttribute('data-route');
    if (!route || route === '#') return;
    dataPanel.classList.remove('active');
    gsap.to(camera.position, { x: 0, y: 0, z: 54, duration: 0.65, ease: 'power3.in' });
    gsap.to(camera, { fov: 88, duration: 0.65, ease: 'power3.in', onUpdate: () => camera.updateProjectionMatrix() });
    q('warp-flash').style.opacity = 1;
    addTimeout(() => {
      navigate(route);
    }, 650);
  };
  satBtn.addEventListener('click', onSatelliteClick);

  let isBioMode = false;
  const bioBtn = q('btn-biometrics');
  const onBioToggle = () => {
    isBioMode = !isBioMode;
    if (isBioMode) {
      bioBtn.style.color = 'var(--holo-yellow)';
      bioBtn.style.textShadow = '0 0 10px rgba(255,234,0,0.5)';
      bioGlobe.visible = true;
      bioPts.visible = true;
      gsap.to(globeUniforms.uBioMix, { value: 1, duration: 0.9, ease: 'power2.inOut' });
      gsap.to(cloudMat.uniforms.uOpacity, { value: 0, duration: 0.6 });
      gsap.to(bioGlobe.material, { opacity: 0.28, duration: 0.9 });
      gsap.to(bioPtsMat, { opacity: 0.78, duration: 0.9 });
    } else {
      bioBtn.style.color = 'rgba(255,255,255,0.65)';
      bioBtn.style.textShadow = 'none';
      gsap.to(globeUniforms.uBioMix, { value: 0, duration: 0.9, ease: 'power2.inOut' });
      gsap.to(cloudMat.uniforms.uOpacity, { value: 1, duration: 0.8 });
      gsap.to(bioGlobe.material, {
        opacity: 0,
        duration: 0.8,
        onComplete: () => {
          if (!isBioMode) bioGlobe.visible = false;
        },
      });
      gsap.to(bioPtsMat, {
        opacity: 0,
        duration: 0.8,
        onComplete: () => {
          if (!isBioMode) bioPts.visible = false;
        },
      });
    }
  };
  bioBtn.addEventListener('click', onBioToggle);

  const rumbleState = {
    arcFrac: 0,
    coverage: 0,
    cloudSpeed: 0.014,
    tremorStrength: 0,
    pathsPulse: 0,
  };
  const camBaseTarget = { x: 0, y: 0, z: 0 };
  let lastStepTime = -999;
  let rumbleStartTime = 0;
  let displayPop = globalPopulation;
  let rumbleTl = null;
  let voiceAudio = null;
  let activeCueIdx = -1;
  let cueJpSpan = null;
  let cueEnSpan = null;
  let broadcastElRef = null;
  const theaterEl = q('rumbling-theater');
  const theaterChrome = theaterEl ? theaterEl.querySelector('.theater-chrome') : null;
  const theaterTimerEl = q('theater-timer');
  const theaterProgEl = q('theater-progress');
  const theaterActionsEl = q('theater-actions');
  const replayBtn = q('btn-replay');
  const resetOrbitBtn = q('btn-reset-orbit');
  const camModeBtn = q('btn-cam-mode');
  const theaterSizeBtn = q('btn-theater-size');
  const regionAlertToast = q('region-alert-toast');
  const regionAlertName = q('region-alert-name');
  const rumbleVideo = q('rumbling-video');
  const pathsAnamorphic = q('paths-anamorphic');
  let videoRouted = false;
  let stepIntervalId = null;
  let sequenceFinished = false;
  let autoCam = true;
  let analyser = null;
  let freqData = null;

  const onCamModeToggle = () => {
    autoCam = !autoCam;
    if (camModeBtn) {
      camModeBtn.textContent = autoCam ? 'AUTO CAM' : 'FREE ORBIT';
      camModeBtn.classList.toggle('active', !autoCam);
    }
    if (autoCam && isRumbling) {
      const isCompact = window.innerWidth <= 960;
      gsap.to(camBaseTarget, { x: isCompact ? 0 : -20, y: isCompact ? 12 : -1, z: 0, duration: 1.2, ease: 'power2.out' });
      gsap.to(camera.position, { x: isCompact ? 0 : -20, y: isCompact ? 12 : -1, z: isCompact ? 130 : 114, duration: 1.4, ease: 'power2.out' });
    }
  };
  const onTheaterSizeToggle = () => {
    if (!theaterEl || !theaterSizeBtn) return;
    const expanded = theaterEl.classList.toggle('theater-expanded');
    theaterSizeBtn.textContent = expanded ? 'DOCK' : 'EXPAND';
    theaterSizeBtn.classList.toggle('active', expanded);
  };
  if (camModeBtn) camModeBtn.addEventListener('click', onCamModeToggle);
  if (theaterSizeBtn) theaterSizeBtn.addEventListener('click', onTheaterSizeToggle);

  const formatMmSs = (sec) => {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  };

  const speechCues = [
    { start: 0.0, end: 3.6, jp: '壁を失ってまで攻撃するなんて！', en: 'To think he would even sacrifice the walls just to attack!', speaker: 'witness' },
    { start: 3.8, end: 7.3, jp: 'マーレに集結した連合軍を潰すだけなら…', en: 'If all he wanted was to crush the allied forces gathered in Marley...', speaker: 'witness' },
    { start: 7.4, end: 10.0, jp: 'それだけなら、こんなに…！', en: 'If that were all... why this much?!', speaker: 'witness' },
    { start: 10.4, end: 14.9, jp: 'すべてのユミルの民に告ぐ。', en: 'Hear me, all Subjects of Ymir.', speaker: 'eren' },
    { start: 15.2, end: 18.7, jp: 'あ… 今、エレンの声が…', en: "Just now... Eren's voice...", speaker: 'witness' },
    { start: 19.0, end: 22.4, jp: '俺の名は、エレン・イェーガー。', en: 'My name is Eren Yeager.', speaker: 'eren' },
    { start: 22.6, end: 29.2, jp: '始祖の巨人の力を介し、すべてのユミルの民へ話しかけている。', en: 'I am speaking to all Subjects of Ymir via the power of the Founding Titan.', speaker: 'eren' },
    { start: 29.5, end: 38.2, jp: 'パラディ島にある全ての壁の硬質化は解かれ、その中に埋められていた全ての巨人は、歩み始めた。', en: 'The hardening of all walls on Paradis has been undone, and all Titans buried inside have begun their march.', speaker: 'eren' },
    { start: 38.5, end: 46.5, jp: '俺の目的は、俺が生まれ育ったパラディ島の人々を守ることにある。', en: 'My goal is to protect the people of Paradis Island, where I was born and raised.', speaker: 'eren' },
    { start: 46.7, end: 52.6, jp: 'しかし世界は、パラディ島の人々が死滅することを望み、', en: 'However, the world wishes for the people of Paradis Island to perish,', speaker: 'eren' },
    { start: 52.8, end: 60.2, jp: 'この島のみならず、すべてのユミルの民が殺され尽くすまで止まらないだろう。', en: 'and will not stop until not only this island, but all Subjects of Ymir are slaughtered.', speaker: 'eren' },
    { start: 60.5, end: 63.6, jp: '俺は、その望みを拒む。', en: 'I reject that desire.', speaker: 'eren' },
    { start: 63.8, end: 71.0, jp: '壁の巨人は、この島の外にあるすべての地表を踏み鳴らす。', en: 'The Wall Titans shall trample all earth outside this island.', speaker: 'eren' },
    { start: 71.2, end: 77.8, jp: 'そこにある命を……この世から駆逐するまで。', en: 'Until all life existing there... has been exterminated from this world.', speaker: 'eren' },
  ];

  const triggerBtn = q('btn-trigger');
  const resetRumblingSequence = (autoReplay = false) => {
    timeouts.forEach((id) => clearTimeout(id));
    timeouts.length = 0;
    intervals.forEach((id) => clearInterval(id));
    intervals.length = 0;
    stepIntervalId = null;
    if (rumbleTl) {
      rumbleTl.kill();
      rumbleTl = null;
    }
    if (rumbleOsc) {
      try {
        rumbleOsc.stop();
        rumbleOsc.disconnect();
      } catch {
        // Ignore already-stopped oscillator
      }
      rumbleOsc = null;
    }
    if (rumbleSub) {
      try {
        rumbleSub.stop();
        rumbleSub.disconnect();
      } catch {
        // Ignore already-stopped oscillator
      }
      rumbleSub = null;
    }
    if (rumbleVideo) {
      rumbleVideo.pause();
      rumbleVideo.currentTime = 0;
    }
    if (voiceAudio) {
      voiceAudio.pause();
      voiceAudio = null;
    }

    isRumbling = false;
    sequenceFinished = false;
    autoCam = true;
    activeCueIdx = -1;
    regionMilestones.forEach((m) => (m.fired = false));
    if (regionAlertToast) regionAlertToast.classList.remove('visible');
    if (camModeBtn) {
      camModeBtn.textContent = 'AUTO CAM';
      camModeBtn.classList.remove('active');
    }
    if (theaterSizeBtn && theaterEl) {
      theaterEl.classList.remove('theater-expanded');
      theaterSizeBtn.textContent = 'EXPAND';
      theaterSizeBtn.classList.remove('active');
    }
    rumbleState.arcFrac = 0;
    rumbleState.coverage = 0;
    rumbleState.cloudSpeed = 0.014;
    rumbleState.tremorStrength = 0;
    rumbleState.pathsPulse = 0;
    globeUniforms.uRumbleRadius.value = 0;
    cloudMat.uniforms.uStormMix.value = 0;
    if (cinemaPass) {
      cinemaPass.uniforms.uGradeMix.value = 0;
      cinemaPass.uniforms.uChromatic.value = 0;
      cinemaPass.uniforms.uGrain.value = 0;
    }
    instancedTitans.visible = false;
    lightningMat.opacity = 0;
    displayPop = globalPopulation;
    counterEl.innerText = formatNumber(globalPopulation);
    counterEl.classList.remove('critical');
    landmassEl.innerText = '0.00%';

    rootEl.classList.remove('is-rumbling');
    q('warning-overlay').classList.remove('active');
    if (theaterChrome) theaterChrome.classList.remove('rumble-active');
    if (theaterActionsEl) theaterActionsEl.classList.remove('ready');
    if (theaterProgEl) theaterProgEl.style.width = '0%';
    if (theaterTimerEl) theaterTimerEl.textContent = '00:00 / 01:18';
    if (broadcastElRef) gsap.set(broadcastElRef, { opacity: 0 });
    if (theaterEl) gsap.to(theaterEl, { opacity: 0, scale: 0.92, duration: 0.6, ease: 'power2.in' });

    pathsGroup.visible = false;
    pathsGroup.scale.set(0.08, 0.005, 0.08);
    pTrunk.material.opacity = 0;
    pCore.material.opacity = 0;
    pThreadMat.opacity = 0;
    shockRing.material.opacity = 0;
    emberMat.opacity = 0;
    ashMat.opacity = 0;

    gsap.to(starUniforms.uOpacity, { value: 1.0, duration: 1.4 });
    gsap.to(satRing1.material, { opacity: 0.2, duration: 1.2 });
    gsap.to(satRing2.material, { opacity: 0.14, duration: 1.2 });
    gsap.to(atmosUniforms.uGlowColor.value, { r: 0.227, g: 0.545, b: 1.0, duration: 1.5 });
    gsap.to(atmosUniforms.uIntensity, { value: 0.95, duration: 1.5 });
    if (bloomPass) gsap.to(bloomPass, { strength: 0.32, threshold: 0.88, duration: 1.5 });

    if (autoReplay) {
      addTimeout(() => onTriggerRumbling(), 120);
      return;
    }

    q('event-status').innerText = 'Monitoring';
    q('event-status').style.color = '#fff';
    q('status-dot').style.backgroundColor = 'var(--hud-cyan)';
    q('status-dot').style.boxShadow = '0 0 5px var(--hud-cyan)';
    q('landmass-dot').style.backgroundColor = '#4b5563';
    nodes.forEach((n) => (n.visible = true));
    fleetGroup.visible = true;
    labelsContainer.style.opacity = '1';
    triggerBtn.style.display = '';
    triggerBtn.style.pointerEvents = 'auto';
    gsap.fromTo(triggerBtn, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.8 });
    bioBtn.style.display = '';
    gsap.to(bioBtn, { opacity: 1, duration: 0.8 });
    gsap.to(camBaseTarget, { x: 0, y: 0, z: 0, duration: 1.6, ease: 'power3.out' });
    gsap.to(camera.position, { x: 0, y: 12, z: 168, duration: 1.8, ease: 'power3.out' });
    gsap.to(camera, { fov: 38, duration: 1.2, onUpdate: () => camera.updateProjectionMatrix() });
  };

  const onReplayClick = () => resetRumblingSequence(true);
  const onResetOrbitClick = () => resetRumblingSequence(false);
  if (replayBtn) replayBtn.addEventListener('click', onReplayClick);
  if (resetOrbitBtn) resetOrbitBtn.addEventListener('click', onResetOrbitClick);

  const onTriggerRumbling = () => {
    initAudio();
    isRumbling = true;
    sequenceFinished = false;
    rumbleStartTime = clock.getElapsedTime();
    activeCueIdx = -1;
    if (theaterActionsEl) theaterActionsEl.classList.remove('ready');
    rootEl.classList.add('is-rumbling');
    triggerBtn.style.pointerEvents = 'none';
    gsap.to(triggerBtn, { opacity: 0, y: 12, duration: 0.7, ease: 'power2.in', onComplete: () => (triggerBtn.style.display = 'none') });
    dataPanel.classList.remove('active');
    labelsContainer.style.opacity = '0';
    nodes.forEach((n) => (n.visible = false));
    fleetGroup.visible = false;
    if (isBioMode) bioBtn.click();
    gsap.to(bioBtn, { opacity: 0, duration: 0.6, onComplete: () => (bioBtn.style.display = 'none') });

    counterEl.classList.add('critical');
    q('event-status').innerText = 'WALL BREACH DETECTED';
    q('event-status').style.color = '#ff9d47';
    q('status-dot').style.backgroundColor = '#ff9d47';
    q('status-dot').style.boxShadow = '0 0 12px #ff9d47';
    q('landmass-dot').style.backgroundColor = 'var(--neon-red)';

    broadcastElRef = q('broadcast-text');
    cueJpSpan = document.createElement('span');
    cueJpSpan.className = 'jp-line';
    cueEnSpan = document.createElement('span');
    cueEnSpan.className = 'en-line';
    broadcastElRef.replaceChildren(cueJpSpan, cueEnSpan);

    // Reveal the Hollywood Split-Theater 4K Anime Paths Feed & play with audio
    if (theaterEl) {
      gsap.to(theaterEl, { opacity: 1, scale: 1, duration: 1.35, ease: 'power3.out' });
    }
    if (rumbleVideo) {
      rumbleVideo.currentTime = 0;
      rumbleVideo.volume = 0.96;
      if (audioCtx && !videoRouted) {
        try {
          const vSrc = audioCtx.createMediaElementSource(rumbleVideo);
          analyser = audioCtx.createAnalyser();
          analyser.fftSize = 256;
          analyser.smoothingTimeConstant = 0.78;
          freqData = new Uint8Array(analyser.frequencyBinCount);
          const vGain = audioCtx.createGain();
          vGain.gain.value = 1.0;
          vSrc.connect(analyser).connect(vGain).connect(audioCtx.destination);
          videoRouted = true;
        } catch {
          // Fallback to native HTMLVideoElement audio output
        }
      }
      rumbleVideo.play().catch(() => {
        // Fallback audio-only track if video playback is blocked
        voiceAudio = new Audio('/audio/eren-rumbling-jp.mp3');
        voiceAudio.volume = 0.96;
        voiceAudio.play().catch(() => {});
      });
    }

    // Beat 1 (0.0s -> 10.4s): Oblique orbital push-in across Paradis curvature
    const isCompact = window.innerWidth <= 960;
    const heroAim = new THREE.Vector3(0.26, 0.16, 0.95).normalize();
    const euler = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(pAxis, heroAim));
    gsap.to(globeGroup.rotation, { x: euler.x, y: euler.y, z: euler.z, duration: 3.4, ease: 'power3.inOut' });
    if (isCompact) {
      gsap.to(camBaseTarget, { x: 0, y: 12, z: 0, duration: 3.4, ease: 'power3.inOut' });
      gsap.to(camera.position, { x: 0, y: 12, z: 130, duration: 3.6, ease: 'power3.inOut' });
    } else {
      gsap.to(camBaseTarget, { x: -20, y: 0, z: 0, duration: 3.4, ease: 'power3.inOut' });
      gsap.to(camera.position, { x: -14, y: 7, z: 104, duration: 3.6, ease: 'power3.inOut' });
    }

    gsap.to(starUniforms.uOpacity, { value: 0.28, duration: 3.5 });
    gsap.to(satRing1.material, { opacity: 0, duration: 1.8 });
    gsap.to(satRing2.material, { opacity: 0, duration: 1.8 });

    // Unified Master Timeline locked to the 00:00 -> 01:18 4K clip cue structure
    const pathsFlash = q('paths-flash');
    rumbleTl = gsap.timeline();

    // Act 1B (10.4s): "すべてのユミルの民に告ぐ" — Coordinate lightning flash & Paths tree eruption
    rumbleTl.call(
      () => {
        q('event-status').innerText = 'COORDINATE AWAKENING';
        q('event-status').style.color = '#ffe066';
        q('status-dot').style.backgroundColor = '#ffe066';
        q('status-dot').style.boxShadow = '0 0 12px #ffe066';

        playCoordinateChime();
        if (pathsFlash) {
          gsap.to(pathsFlash, {
            opacity: 0.92,
            duration: 0.16,
            ease: 'power2.out',
            onComplete: () => gsap.to(pathsFlash, { opacity: 0, duration: 2.0, ease: 'power2.out' }),
          });
        }
        if (pathsAnamorphic) {
          gsap.fromTo(
            pathsAnamorphic,
            { opacity: 0, scaleX: 0.15 },
            {
              opacity: 0.95,
              scaleX: 1.15,
              duration: 0.22,
              ease: 'power3.out',
              onComplete: () => gsap.to(pathsAnamorphic, { opacity: 0, scaleX: 1.45, duration: 1.35, ease: 'power2.out' }),
            }
          );
        }
        gsap.fromTo(shockRing.scale, { x: 0.4, y: 0.4, z: 0.4 }, { x: 18, y: 18, z: 18, duration: 2.2, ease: 'power3.out' });
        gsap.fromTo(shockRing.material, { opacity: 0.85 }, { opacity: 0, duration: 2.2, ease: 'power2.out' });
        gsap.fromTo(lightningMat, { opacity: 0.95 }, { opacity: 0, duration: 1.6, ease: 'power2.out' });
        if (cinemaPass) {
          gsap.fromTo(cinemaPass.uniforms.uChromatic, { value: 0.0065 }, { value: 0.0008, duration: 1.4, ease: 'power2.out' });
        }
        gsap.to(camera, {
          fov: 34.5,
          duration: 0.28,
          ease: 'power2.out',
          onComplete: () => gsap.to(camera, { fov: 40, duration: 1.8, ease: 'power2.out', onUpdate: () => camera.updateProjectionMatrix() }),
          onUpdate: () => camera.updateProjectionMatrix(),
        });
        // Beat 2 (10.4s): Low-angle vertical reveal looking up at the towering Paths Coordinate tree
        if (!isCompact && autoCam) {
          gsap.to(camBaseTarget, { x: -20, y: 3, z: 0, duration: 2.6, ease: 'power3.out' });
          gsap.to(camera.position, { x: -25, y: -15, z: 96, duration: 2.6, ease: 'power3.out' });
        }
        pathsGroup.visible = true;
        gsap.to(pathsGroup.scale, { x: 1, y: 1, z: 1, duration: 2.5, ease: 'expo.out' });
        gsap.to(pTrunk.material, { opacity: 0.22, duration: 2.0, ease: 'power2.out' });
        gsap.to(pCore.material, { opacity: 0.44, duration: 1.8, ease: 'power2.out' });
        gsap.to(pThreadMat, { opacity: 0.48, duration: 2.4, ease: 'power2.out' });
        gsap.to(rumbleState, { pathsPulse: 1, duration: 1.8 });
      },
      null,
      10.4
    );

    // Wall fracture & initial Paradis expansion (10.4s -> 29.5s)
    rumbleTl.to(rumbleState, { arcFrac: 0.055, coverage: 0.03, duration: 19.1, ease: 'power2.in' }, 10.4);

    // Act 2 (29.5s): "...全ての巨人は、歩み始めた" — Colossal Footsteps, Crimson Storm & Global March
    rumbleTl.call(
      () => {
        q('event-status').innerText = 'THE RUMBLING';
        q('event-status').style.color = 'var(--neon-red)';
        q('status-dot').style.backgroundColor = 'var(--neon-red)';
        q('status-dot').style.boxShadow = '0 0 12px var(--neon-red)';
        q('warning-overlay').classList.add('active');
        if (theaterChrome) theaterChrome.classList.add('rumble-active');

        if (audioCtx) {
          const now = audioCtx.currentTime;
          const lp = audioCtx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(80, now);
          lp.frequency.linearRampToValueAtTime(155, now + 5.0);

          rumbleGain = audioCtx.createGain();
          rumbleGain.gain.setValueAtTime(0.0001, now);
          rumbleGain.gain.linearRampToValueAtTime(0.16, now + 3.5);

          rumbleOsc = audioCtx.createOscillator();
          rumbleOsc.type = 'sawtooth';
          rumbleOsc.frequency.setValueAtTime(36, now);

          rumbleSub = audioCtx.createOscillator();
          rumbleSub.type = 'sine';
          rumbleSub.frequency.setValueAtTime(28, now);

          rumbleOsc.connect(lp).connect(rumbleGain).connect(audioCtx.destination);
          rumbleSub.connect(rumbleGain);
          rumbleOsc.start(now);
          rumbleSub.start(now);
        }

        const fireStep = () => {
          lastStepTime = clock.getElapsedTime();
          playTitanFootstep();
        };
        fireStep();
        stepIntervalId = addInterval(fireStep, 1180);

        // Beat 3 (29.5s): ANNIHILATION BEGINS — Crane boom over Earth's fiery horizon + wide FOV impact + orbital sweep
        if (autoCam) {
          gsap.to(camera, {
            fov: 35,
            duration: 0.35,
            ease: 'power2.out',
            onComplete: () => gsap.to(camera, { fov: 43, duration: 2.6, ease: 'power3.out', onUpdate: () => camera.updateProjectionMatrix() }),
            onUpdate: () => camera.updateProjectionMatrix(),
          });
          if (!isCompact) {
            gsap.to(camBaseTarget, { x: -19.5, y: -2, z: 0, duration: 3.4, ease: 'power2.inOut' });
            gsap.to(camera.position, {
              x: -7,
              y: 24,
              z: 92,
              duration: 3.4,
              ease: 'power2.inOut',
              onComplete: () => {
                if (isRumbling && autoCam && !isCompact) {
                  gsap.to(camera.position, { x: -27, y: 14, z: 112, duration: 20.4, ease: 'sine.inOut' });
                }
              },
            });
          } else {
            gsap.to(camBaseTarget, { x: 0, y: 10, z: 0, duration: 3.2, ease: 'power2.inOut' });
            gsap.to(camera.position, { x: 10, y: 26, z: 122, duration: 3.4, ease: 'power2.inOut' });
          }
        }
        instancedTitans.visible = true;
        if (cinemaPass) {
          gsap.to(cinemaPass.uniforms.uGradeMix, { value: 1.0, duration: 6.0, ease: 'power2.inOut' });
          gsap.to(cinemaPass.uniforms.uGrain, { value: 0.024, duration: 3.0 });
        }
        gsap.to(atmosUniforms.uGlowColor.value, { r: 0.92, g: 0.12, b: 0.04, duration: 4.0, ease: 'power2.inOut' });
        gsap.to(atmosUniforms.uIntensity, { value: 1.22, duration: 4.0 });
        gsap.to(cloudMat.uniforms.uStormMix, { value: 1, duration: 5.5, ease: 'power2.inOut' });
        gsap.to(emberMat, { opacity: 0.92, duration: 2.2 });
        gsap.to(ashMat, { opacity: 0.56, duration: 3.8 });
        if (bloomPass) {
          gsap.to(bloomPass, { strength: 0.52, threshold: 0.80, duration: 3.0 });
        }
        gsap.to(rumbleState, { cloudSpeed: 0.042, tremorStrength: 0.24, duration: 4.0, ease: 'power2.inOut' });
      },
      null,
      29.5
    );

    // Phase 2 sweep across front hemisphere (29.5s -> 53.5s)
    rumbleTl.to(rumbleState, { arcFrac: 0.56, coverage: 0.62, duration: 24.0, ease: 'power1.inOut' }, 29.5);

    // Beat 4 (53.5s -> 77.2s): Wide extinction crane pullback framing full scorched planet in crimson void
    rumbleTl.call(
      () => {
        if (autoCam) {
          gsap.to(camera, { fov: 38, duration: 22.0, ease: 'power1.out', onUpdate: () => camera.updateProjectionMatrix() });
          if (!isCompact) {
            gsap.to(camBaseTarget, { x: -20, y: 0, z: 0, duration: 22.0, ease: 'power1.out' });
            gsap.to(camera.position, { x: -20, y: -5, z: 134, duration: 22.0, ease: 'power1.out' });
          } else {
            gsap.to(camBaseTarget, { x: 0, y: 12, z: 0, duration: 22.0, ease: 'power1.out' });
            gsap.to(camera.position, { x: 0, y: 8, z: 142, duration: 22.0, ease: 'power1.out' });
          }
        }
      },
      null,
      53.5
    );
    rumbleTl.to(rumbleState, { arcFrac: 1.0, coverage: 1.0, duration: 23.7, ease: 'power2.out' }, 53.5);

    // Act 3 Epilogue (77.6s): settle footsteps, ease sub-bass drone, reveal replay/reset controls
    rumbleTl.call(
      () => {
        if (sequenceFinished) return;
        sequenceFinished = true;
        if (stepIntervalId) {
          clearInterval(stepIntervalId);
          stepIntervalId = null;
        }
        if (rumbleGain && audioCtx) {
          rumbleGain.gain.cancelScheduledValues(audioCtx.currentTime);
          rumbleGain.gain.linearRampToValueAtTime(0.02, audioCtx.currentTime + 2.8);
        }
        gsap.to(rumbleState, { tremorStrength: 0, duration: 1.8 });
        if (theaterActionsEl) theaterActionsEl.classList.add('ready');
      },
      null,
      77.6
    );
  };
  triggerBtn.addEventListener('click', onTriggerRumbling);

  function formatNumber(num) {
    return Math.floor(num)
      .toString()
      .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  const clock = new THREE.Clock();
  const ORIGIN = new THREE.Vector3(0, 0, 0);
  const tempVec = new THREE.Vector3();
  const tempWorldVec = new THREE.Vector3();
  let animId = null;

  function animate() {
    animId = requestAnimationFrame(animate);
    const delta = Math.min(clock.getDelta(), 0.05);
    const t = clock.getElapsedTime();

    globeUniforms.uTime.value = t;
    starUniforms.uTime.value = t;
    if (cinemaPass) cinemaPass.uniforms.uTime.value = t;
    sunHalo.lookAt(camera.position);

    // Gentle orbital motion of moon, satellites, and distant stars
    moonPivot.rotation.y = t * 0.025;
    moonMesh.rotation.y = t * 0.04;
    satRing1.rotation.z += delta * 0.03;
    satRing2.rotation.z -= delta * 0.02;
    satellites.forEach((sat, idx) => {
      sat.pivot.rotation.y += delta * sat.speed;
      sat.beacon.visible = Math.sin(t * 6 + idx * 2) > 0;
    });

    // Shooting stars
    for (let i = 0; i < meteors.length; i++) {
      const m = meteors[i];
      if (!m.active) {
        m.timer -= delta;
        if (m.timer <= 0) {
          m.active = true;
          m.life = 0;
          const sx = (Math.random() - 0.2) * 500;
          const sy = (Math.random() - 0.5) * 300;
          const sz = -250 - Math.random() * 250;
          m.mesh.position.set(sx, sy, sz);
          m.vel.set(220 + Math.random() * 140, 50 + Math.random() * 40, 0);
          m.mesh.rotation.z = Math.atan2(m.vel.y, m.vel.x);
        }
      } else {
        m.life += delta;
        m.mesh.position.addScaledVector(m.vel, delta);
        m.mat.opacity = Math.sin(Math.min(m.life / 0.85, 1) * Math.PI) * 0.65;
        if (m.life >= 0.85) {
          m.active = false;
          m.mat.opacity = 0;
          m.timer = 4 + Math.random() * 7;
        }
      }
    }

    shards.forEach((s) => {
      s.ang1 += s.speed;
      s.ang2 += s.speed * 0.5;
      s.group.position.set(Math.cos(s.ang1) * s.rad, Math.sin(s.ang2) * s.rad, Math.sin(s.ang1) * s.rad);
      s.mesh.rotation.x += 0.015;
      s.mesh.rotation.y += 0.012;
    });

    if (!isRumbling) {
      if (!selectedNode && !isUserInteracting) globeGroup.rotation.y += delta * 0.025;
      clouds.rotation.y += delta * 0.014;
      fleetOrbs.forEach((route) => {
        route.progress += route.speed;
        if (route.progress > 1) route.progress = 0;
        route.orb.position.copy(route.curve.getPointAt(route.progress));
      });

      nodes.forEach((n, idx) => {
        const pulse = 1 + Math.sin(t * 2.2 + idx) * 0.16;
        n.userData.pulseRing.scale.set(pulse, pulse, 1);
      });

      const camDist = camera.position.distanceTo(ORIGIN);
      for (let i = 0; i < mapLabels.length; i++) {
        const label = mapLabels[i];
        tempWorldVec.copy(label.pos).applyMatrix4(globeGroup.matrixWorld);
        const posDist = camera.position.distanceTo(tempWorldVec);
        tempVec.copy(tempWorldVec).project(camera);

        if (tempVec.z > 1 || tempVec.z < -1 || posDist > camDist * 0.98) {
          if (label.lastOpacity !== 0) {
            label.el.style.opacity = '0';
            label.lastOpacity = 0;
          }
        } else {
          const sx = (tempVec.x * 0.5 + 0.5) * window.innerWidth;
          const sy = (tempVec.y * -0.5 + 0.5) * window.innerHeight;
          label.el.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -50%)`;
          if (label.lastOpacity !== 1) {
            label.el.style.opacity = '1';
            label.lastOpacity = 1;
          }
        }
      }
    } else {
      globeGroup.rotation.y += delta * 0.016;
      clouds.rotation.y += delta * rumbleState.cloudSpeed;

      // Sync subtitles, theater progress & timeline directly to live 4K video playback
      const durationSec = rumbleVideo && Number.isFinite(rumbleVideo.duration) && rumbleVideo.duration > 10 ? rumbleVideo.duration : 77.8;
      const syncTime =
        rumbleVideo && !rumbleVideo.paused && rumbleVideo.currentTime > 0
          ? rumbleVideo.currentTime
          : voiceAudio && !voiceAudio.paused && voiceAudio.currentTime > 0
          ? voiceAudio.currentTime
          : t - rumbleStartTime;
      if (theaterTimerEl) theaterTimerEl.textContent = `${formatMmSs(Math.min(syncTime, durationSec))} / ${formatMmSs(durationSec)}`;
      if (theaterProgEl) theaterProgEl.style.width = `${Math.min(100, (syncTime / durationSec) * 100).toFixed(2)}%`;
      if (rumbleTl && Math.abs(rumbleTl.time() - syncTime) > 0.18 && syncTime < 78) {
        rumbleTl.time(syncTime, false);
      }
      if (broadcastElRef && cueJpSpan && cueEnSpan) {
        let nextIdx = -1;
        for (let i = 0; i < speechCues.length; i++) {
          if (syncTime >= speechCues[i].start && syncTime <= speechCues[i].end) {
            nextIdx = i;
            break;
          }
        }
        if (nextIdx !== activeCueIdx) {
          activeCueIdx = nextIdx;
          gsap.killTweensOf(broadcastElRef);
          if (nextIdx === -1) {
            gsap.to(broadcastElRef, { opacity: 0, scale: 1.02, duration: 0.35, ease: 'power2.in' });
          } else {
            const cue = speechCues[nextIdx];
            broadcastElRef.classList.toggle('speaker-witness', cue.speaker === 'witness');
            cueJpSpan.textContent = cue.jp;
            cueEnSpan.textContent = cue.en;
            gsap.fromTo(broadcastElRef, { opacity: 0, scale: 0.96 }, { opacity: 1, scale: 1, duration: 0.4, ease: 'power2.out' });
          }
        }
      }

      const maxArc = Math.PI * radius;
      rumblingRadius = rumbleState.arcFrac * (maxArc + 2.5);
      globeUniforms.uRumbleRadius.value = rumblingRadius;

      // Live Web Audio AnalyserNode telemetry driving Paths voice reactivity & bass glow
      let vocalReactive = 0;
      let subReactive = 0;
      if (analyser && freqData) {
        analyser.getByteFrequencyData(freqData);
        let subSum = 0;
        for (let b = 0; b < 5; b++) subSum += freqData[b];
        subReactive = subSum / (5 * 255);
        let vocSum = 0;
        for (let b = 5; b < 28; b++) vocSum += freqData[b];
        vocalReactive = vocSum / (23 * 255);
        if (theaterChrome) {
          theaterChrome.style.setProperty('--bass-glow', (0.14 + subReactive * 0.34).toFixed(3));
        }
        if (cinemaPass && rumbleState.pathsPulse > 0.2) {
          cinemaPass.uniforms.uChromatic.value = 0.0007 + subReactive * 0.0014;
        }
      }

      if (pathsGroup.visible) {
        pathsSpin.rotation.y += delta * 0.085;
        if (rumbleState.pathsPulse > 0.2) {
          const shimmer = 0.85 + 0.15 * Math.sin(t * 3.2) + vocalReactive * 0.42;
          pCore.material.opacity = Math.min(0.88, 0.42 * shimmer * rumbleState.pathsPulse);
          pThreadMat.opacity = Math.min(0.82, (0.44 + vocalReactive * 0.28) * rumbleState.pathsPulse);
        }
      }

      // Instanced 3D Colossal Titan silhouettes marching around the curved horizon wavefront
      if (instancedTitans.visible) {
        for (let i = 0; i < titanCount; i++) {
          const tm = titanMeta[i];
          const arc = rumblingRadius + tm.lag;
          if (arc <= 0.5 || arc >= maxArc - 0.4) {
            titanDummy.scale.set(0, 0, 0);
            titanDummy.updateMatrix();
            instancedTitans.setMatrixAt(i, titanDummy.matrix);
            continue;
          }
          const ang = arc / radius;
          const sinA = Math.sin(ang);
          const cosA = Math.cos(ang);
          const az = tm.az + t * 0.015;
          const cosZ = Math.cos(az);
          const sinZ = Math.sin(az);
          titanNormal.set(
            pAxis.x * cosA + (pU.x * cosZ + pV.x * sinZ) * sinA,
            pAxis.y * cosA + (pU.y * cosZ + pV.y * sinZ) * sinA,
            pAxis.z * cosA + (pU.z * cosZ + pV.z * sinZ) * sinA
          );
          titanDummy.position.copy(titanNormal).multiplyScalar(radius - 0.05);
          titanDummy.quaternion.setFromUnitVectors(titanUp, titanNormal);
          const marchBob = 0.85 + 0.15 * Math.abs(Math.sin(t * 2.6 + tm.phase));
          titanDummy.scale.set(tm.scaleXZ, tm.scaleY * marchBob, tm.scaleXZ);
          titanDummy.updateMatrix();
          instancedTitans.setMatrixAt(i, titanDummy.matrix);
        }
        instancedTitans.instanceMatrix.needsUpdate = true;
      }

      // Geodesic Regional Fall Alerts as the wavefront engulfs Marley, Mid-East, and Hizuru
      for (let i = 0; i < regionMilestones.length; i++) {
        const rm = regionMilestones[i];
        if (!rm.fired && rumblingRadius >= rm.arcDist + 1.5) {
          rm.fired = true;
          if (regionAlertToast && regionAlertName) {
            regionAlertName.textContent = `${rm.name} ENGULFED`;
            regionAlertToast.classList.add('visible');
            addTimeout(() => {
              if (regionAlertName.textContent.includes(rm.name)) {
                regionAlertToast.classList.remove('visible');
              }
            }, 3400);
          }
        }
      }

      const eArr = emberGeo.attributes.position.array;
      for (let i = 0; i < emberCount; i++) {
        const m = emberMeta[i];
        m.altitude += delta * m.speed * 2.8;
        if (m.altitude > 5.8) m.altitude = 0.15;

        if (rumblingRadius < 0.6) {
          eArr[i * 3] = 0;
          eArr[i * 3 + 1] = 0;
          eArr[i * 3 + 2] = 0;
          continue;
        }

        const arc = m.isFront
          ? rumblingRadius + m.lag + Math.sin(t * 1.4 + m.phase) * 0.75
          : rumblingRadius * m.lag;

        if (arc <= 0.1 || arc >= maxArc) {
          eArr[i * 3] = 0;
          eArr[i * 3 + 1] = 0;
          eArr[i * 3 + 2] = 0;
          continue;
        }

        const ang = arc / radius;
        const sinA = Math.sin(ang);
        const cosA = Math.cos(ang);
        const az = m.az + t * m.azDrift;
        const cosZ = Math.cos(az);
        const sinZ = Math.sin(az);
        const r = radius + 0.35 + m.altitude;

        eArr[i * 3] = r * (pAxis.x * cosA + (pU.x * cosZ + pV.x * sinZ) * sinA);
        eArr[i * 3 + 1] = r * (pAxis.y * cosA + (pU.y * cosZ + pV.y * sinZ) * sinA);
        eArr[i * 3 + 2] = r * (pAxis.z * cosA + (pU.z * cosZ + pV.z * sinZ) * sinA);
      }
      emberGeo.attributes.position.needsUpdate = true;

      if (ashMat.opacity > 0.01) {
        const aArr = ashGeo.attributes.position.array;
        for (let i = 0; i < ashCount; i++) {
          const am = ashMeta[i];
          aArr[i * 3] += (am.vx + Math.sin(t * 0.8 + am.phase) * 1.1) * delta;
          aArr[i * 3 + 1] += am.vy * delta;
          aArr[i * 3 + 2] += am.vz * delta;
          if (aArr[i * 3 + 1] > 60) {
            aArr[i * 3 + 1] = -60;
            aArr[i * 3] = (Math.random() - 0.5) * 190;
          }
        }
        ashGeo.attributes.position.needsUpdate = true;
      }

      // Smooth Colossal Footstep damped sinusoidal camera tremor around split-screen base target
      if (autoCam) {
        const stepAge = t - lastStepTime;
        if (stepAge >= 0 && stepAge < 1.1 && rumbleState.tremorStrength > 0.01) {
          const decay = Math.exp(-stepAge * 4.4);
          const ty = Math.sin(stepAge * 26) * rumbleState.tremorStrength * decay;
          const tx = Math.cos(stepAge * 19) * rumbleState.tremorStrength * 0.45 * decay;
          controls.target.set(camBaseTarget.x + tx, camBaseTarget.y + ty, camBaseTarget.z);
        } else {
          controls.target.set(camBaseTarget.x, camBaseTarget.y, camBaseTarget.z);
        }
      }

      const pct = Math.min(Math.max(rumbleState.coverage, 0), 1);
      landmassEl.innerText = (pct * 100).toFixed(2) + '%';
      const targetPop = globalPopulation * (1 - pct);
      displayPop += (targetPop - displayPop) * Math.min(1, delta * 14);
      if (pct >= 0.999) displayPop = 0;
      counterEl.innerText = displayPop <= 0.5 ? '0' : formatNumber(displayPop);
    }

    controls.update();
    if (isRumbling && autoCam && rumbleState.tremorStrength > 0.01) {
      const stepAge = t - lastStepTime;
      const pulseRoll = stepAge >= 0 && stepAge < 1.1 ? Math.sin(stepAge * 22) * 0.011 * rumbleState.tremorStrength * Math.exp(-stepAge * 4.5) : 0;
      camera.rotation.z += pulseRoll + Math.sin(t * 0.35) * 0.004;
    }
    if (composer) composer.render();
    else renderer.render(scene, camera);
  }

  const onResize = () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    if (composer) composer.setSize(window.innerWidth, window.innerHeight);
  };
  window.addEventListener('resize', onResize);

  animate();

  return () => {
    if (animId) cancelAnimationFrame(animId);
    timeouts.forEach((id) => clearTimeout(id));
    intervals.forEach((id) => clearInterval(id));
    if (rumbleTl) rumbleTl.kill();
    if (rumbleVideo) {
      rumbleVideo.pause();
    }
    if (voiceAudio) {
      voiceAudio.pause();
      voiceAudio.src = '';
    }
    gsap.killTweensOf(camBaseTarget);
    if (theaterEl) gsap.killTweensOf(theaterEl);
    gsap.killTweensOf(camera.position);
    gsap.killTweensOf(camera);
    gsap.killTweensOf(globeGroup.rotation);
    gsap.killTweensOf(globeUniforms.uBioMix);
    gsap.killTweensOf(starUniforms.uOpacity);
    gsap.killTweensOf(satRing1.material);
    gsap.killTweensOf(satRing2.material);
    gsap.killTweensOf(atmosUniforms.uGlowColor.value);
    gsap.killTweensOf(atmosUniforms.uIntensity);
    if (bloomPass) gsap.killTweensOf(bloomPass);
    gsap.killTweensOf(cloudMat.uniforms.uOpacity);
    gsap.killTweensOf(cloudMat.uniforms.uStormMix);
    gsap.killTweensOf(pathsGroup.scale);
    gsap.killTweensOf(pTrunk.material);
    gsap.killTweensOf(pCore.material);
    gsap.killTweensOf(pThreadMat);
    gsap.killTweensOf(rumbleState);
    gsap.killTweensOf(emberMat);
    gsap.killTweensOf(ashMat);
    gsap.killTweensOf(q('broadcast-text'));
    gsap.killTweensOf(q('paths-flash'));
    if (pathsAnamorphic) gsap.killTweensOf(pathsAnamorphic);
    if (cinemaPass) {
      gsap.killTweensOf(cinemaPass.uniforms.uChromatic);
      gsap.killTweensOf(cinemaPass.uniforms.uGradeMix);
      gsap.killTweensOf(cinemaPass.uniforms.uGrain);
    }
    gsap.killTweensOf(lightningMat);
    gsap.killTweensOf(shockRing.scale);
    gsap.killTweensOf(shockRing.material);
    gsap.killTweensOf(triggerBtn);
    gsap.killTweensOf(bioBtn);
    rootEl.classList.remove('is-rumbling');
    if (replayBtn) replayBtn.removeEventListener('click', onReplayClick);
    if (resetOrbitBtn) resetOrbitBtn.removeEventListener('click', onResetOrbitClick);
    if (camModeBtn) camModeBtn.removeEventListener('click', onCamModeToggle);
    if (theaterSizeBtn) theaterSizeBtn.removeEventListener('click', onTheaterSizeToggle);

    controls.removeEventListener('start', onControlStart);
    controls.removeEventListener('end', onControlEnd);
    window.removeEventListener('mousemove', onMouseMove);
    window.removeEventListener('click', onClick);
    window.removeEventListener('resize', onResize);
    closePanelBtn.removeEventListener('click', onClosePanel);
    satBtn.removeEventListener('click', onSatelliteClick);
    bioBtn.removeEventListener('click', onBioToggle);
    triggerBtn.removeEventListener('click', onTriggerRumbling);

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
