import * as THREE from 'three';
import gsap from 'gsap';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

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
    link: '#',
    btnText: 'RESTRICTED ACCESS',
    lat: 20,
    lon: 40,
  },
  {
    id: 'hizuru',
    name: 'Hizuru',
    status: 'NEUTRAL / OBSERVING',
    color: 0xb855ff,
    desc: "An isolated, technologically advanced nation in the Orient. They harbor secret diplomatic ties to Paradis Island and are developing the world's first flying boat.",
    link: '#',
    btnText: 'RESTRICTED ACCESS',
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
  const addTimeout = (fn, ms) => {
    const id = setTimeout(fn, ms);
    timeouts.push(id);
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

  // Subtle high-threshold bloom: only bright cores, embers, sun corona, and magma glow
  let composer = null;
  let bloomPass = null;
  try {
    const renderTarget = new THREE.WebGLMultisampleRenderTarget(
      Math.floor(window.innerWidth * dpr),
      Math.floor(window.innerHeight * dpr),
      { format: THREE.RGBAFormat, encoding: THREE.sRGBEncoding, samples: 4 }
    );
    const renderScene = new RenderPass(scene, camera);
    bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.32, 0.45, 0.88);
    composer = new EffectComposer(renderer, renderTarget);
    composer.setPixelRatio(dpr);
    composer.addPass(renderScene);
    composer.addPass(bloomPass);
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
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPosition.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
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

        // Crisp physical solar lighting (zero blowout!)
        float ndotl = dot(N, uSunDir);
        float diffuse = smoothstep(-0.08, 0.68, ndotl);
        float twilight = exp(-pow((ndotl + 0.02) * 8.5, 2.0));

        // Subtle atmospheric limb scatter over day side
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.4);
        vec3 skyTint = vec3(0.14, 0.42, 0.85) * fresnel * smoothstep(-0.15, 0.45, ndotl) * 0.55;

        // Subtle ocean sun glint
        vec3 H = normalize(uSunDir + V);
        float spec = pow(max(dot(N, H), 0.0), 54.0) * (1.0 - landMask) * smoothstep(0.0, 0.25, ndotl);

        vec3 dayLit = albedo * (diffuse * 0.96 + 0.025) * (1.0 - cloudShadow * 0.30 * diffuse);
        vec3 twilightGlow = vec3(0.26, 0.09, 0.03) * twilight * 0.32;
        vec3 nightLights = vec3(0.0);
        if (landMask > 0.5 && ndotl < 0.02) {
          float cityNoise = fbm(p * 34.0);
          if (cityNoise > 0.62) {
            float nightMask = 1.0 - smoothstep(-0.22, 0.02, ndotl);
            nightLights = vec3(1.0, 0.68, 0.25) * smoothstep(0.62, 0.80, cityNoise) * nightMask * 0.85;
          }
        }

        vec3 finalColor = dayLit + twilightGlow + skyTint + vec3(0.35, 0.52, 0.72) * spec * 0.42 + nightLights;

        // The Rumbling Shockwave & Scorched Earth
        float distToParadis = distance(vWorldPos, uParadisPos);
        if (uRumbleRadius > 0.1) {
          if (distToParadis < uRumbleRadius) {
            float dry = smoothstep(uRumbleRadius - 7.5, uRumbleRadius, distToParadis);
            if (landMask < 0.5) {
              vec3 boiled = mix(vec3(0.03, 0.01, 0.01), vec3(0.55, 0.62, 0.70), dry);
              finalColor = boiled + vec3(0.35, 0.08, 0.02) * (1.0 - dry) * 0.35;
            } else {
              finalColor = vec3(0.015, 0.012, 0.012);
            }
            float crack = fbm(p * 14.0 + vec3(0.0, uTime * 0.02, 0.0));
            float pulse = 0.82 + 0.18 * sin(uTime * 4.0 + micro * 6.0);
            if (crack > 0.61) {
              finalColor += vec3(1.2, 0.20, 0.02) * smoothstep(0.61, 0.70, crack) * 2.2 * pulse;
            }
          } else if (distToParadis < uRumbleRadius + 3.0) {
            float edge = (distToParadis - uRumbleRadius) / 3.0;
            float waveCore = smoothstep(0.42, 0.0, edge);
            float waveHalo = smoothstep(1.0, 0.0, edge);
            finalColor += vec3(1.3, 0.28, 0.04) * waveHalo * 1.4 + vec3(1.2, 0.85, 0.45) * waveCore * 1.4;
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

        vec3 cloudCol = mix(vec3(0.02, 0.03, 0.06), vec3(0.84, 0.88, 0.94), lit);
        cloudCol += vec3(0.32, 0.14, 0.06) * twilight * 0.35;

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
        gl_FragColor = vec4(uGlowColor, 1.0) * rim * (0.12 + 0.88 * daySide) * uIntensity;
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
  const emberMeta = [];
  for (let i = 0; i < emberCount; i++) {
    emberPos[i * 3] = 0;
    emberPos[i * 3 + 1] = -999;
    emberPos[i * 3 + 2] = 0;
    emberMeta.push({
      theta: Math.random() * Math.PI * 2,
      phi: Math.acos(2 * Math.random() - 1),
      altitude: Math.random() * 6,
      speed: 0.4 + Math.random() * 1.1,
    });
  }
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  const emberMat = new THREE.PointsMaterial({
    color: 0xff5511,
    size: 1.8,
    map: glowTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const emberSystem = new THREE.Points(emberGeo, emberMat);
  globeGroup.add(emberSystem);

  const pathsGroup = new THREE.Group();
  pathsGroup.visible = false;
  scene.add(pathsGroup);
  const pTrunk = new THREE.Mesh(
    new THREE.CylinderGeometry(10, 32, 1000, 32, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xbb66ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  pTrunk.position.y = 400;
  pathsGroup.add(pTrunk);

  const pThreadMat = new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0, blending: THREE.AdditiveBlending });
  for (let i = 0; i < 80; i++) {
    const ang = Math.random() * Math.PI * 2;
    const pts = [
      new THREE.Vector3(Math.cos(ang) * 18, -50, Math.sin(ang) * 18),
      new THREE.Vector3(Math.cos(ang) * 9, 100 + Math.random() * 100, Math.sin(ang) * 9),
      new THREE.Vector3(Math.cos(ang) * (200 + Math.random() * 500), 600 + Math.random() * 600, Math.sin(ang) * (200 + Math.random() * 500)),
    ];
    const tMesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 36, 0.7, 10, false), pThreadMat);
    pathsGroup.add(tMesh);
  }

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
  const marleyVec = latLonToVector3(regionData[1].lat, regionData[1].lon, radius + 1);
  const midEastVec = latLonToVector3(regionData[2].lat, regionData[2].lon, radius + 1);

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
  let audioCtx, rumbleOsc, rumbleGain;
  function initAudio() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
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
      } else if (data.id === 'mideast' || data.id === 'hizuru') {
        statusEl.style.color = '#ffaa00';
        q('btn-sat-text').style.color = '#ffaa00';
        linkBtn.style.pointerEvents = 'none';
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
    gsap.to(camera.position, { x: 0, y: 0, z: 54, duration: 1.2, ease: 'power4.in' });
    gsap.to(camera, { fov: 96, duration: 1.2, ease: 'power4.in', onUpdate: () => camera.updateProjectionMatrix() });
    q('warp-flash').style.opacity = 1;
    addTimeout(() => {
      navigate(route);
    }, 1200);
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

  const triggerBtn = q('btn-trigger');
  const onTriggerRumbling = () => {
    initAudio();
    triggerBtn.style.display = 'none';
    isRumbling = true;
    dataPanel.classList.remove('active');
    labelsContainer.style.opacity = '0';
    nodes.forEach((n) => (n.visible = false));
    fleetGroup.visible = false;
    if (isBioMode) bioBtn.click();
    bioBtn.style.display = 'none';

    rumbleOsc = audioCtx.createOscillator();
    rumbleOsc.type = 'sawtooth';
    rumbleOsc.frequency.setValueAtTime(30, audioCtx.currentTime);
    rumbleGain = audioCtx.createGain();
    rumbleGain.gain.setValueAtTime(0, audioCtx.currentTime);
    rumbleGain.gain.linearRampToValueAtTime(0.45, audioCtx.currentTime + 3);
    rumbleOsc.connect(rumbleGain).connect(audioCtx.destination);
    rumbleOsc.start();

    q('warning-overlay').classList.add('active');
    counterEl.classList.add('critical');
    q('event-status').innerText = 'THE RUMBLING';
    q('event-status').style.color = 'var(--neon-red)';
    q('status-dot').style.backgroundColor = 'var(--neon-red)';
    q('status-dot').style.boxShadow = '0 0 10px var(--neon-red)';
    q('landmass-dot').style.backgroundColor = 'var(--neon-red)';

    gsap.to(starUniforms.uOpacity, { value: 0.25, duration: 2.5 });
    gsap.to(satRing1.material, { opacity: 0, duration: 1.5 });
    gsap.to(satRing2.material, { opacity: 0, duration: 1.5 });
    gsap.to(atmosUniforms.uGlowColor.value, { r: 0.95, g: 0.14, b: 0.05, duration: 2.5 });
    gsap.to(atmosUniforms.uIntensity, { value: 1.25, duration: 2.5 });
    gsap.to(emberMat, { opacity: 0.85, duration: 2.5 });
    if (bloomPass) {
      gsap.to(bloomPass, { strength: 0.65, threshold: 0.72, duration: 2.5 });
    }

    pathsGroup.visible = true;
    gsap.to(pTrunk.material, { opacity: 0.14, duration: 3 });
    gsap.to(pThreadMat, { opacity: 0.35, duration: 3 });

    const targetPos = paradisVec.clone().normalize();
    const euler = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(targetPos, new THREE.Vector3(0, 0, 1)));
    gsap.to(globeGroup.rotation, { x: euler.x, y: euler.y, z: euler.z, duration: 3, ease: 'power2.inOut' });
    gsap.to(camera.position, { x: 0, y: 0, z: 112, duration: 3.5, ease: 'power2.inOut' });

    const speech = [
      'Hear me, all Subjects of Ymir.',
      'My name is Eren Yeager.',
      'I have undone the hardening of the walls on Paradis.',
      'The Titans have begun their march.',
      'My goal is to protect the people of Paradis.',
      'But the world desires our extinction.',
      'I reject that desire.',
      'The Wall Titans shall trample all earth outside this island.',
      'Until all life existing there... has been exterminated.',
    ];
    const broadcastEl = q('broadcast-text');
    let sIdx = 0;
    function showNextSubtitle() {
      if (sIdx < speech.length) {
        broadcastEl.innerText = speech[sIdx];
        gsap.to(broadcastEl, {
          opacity: 1,
          duration: 0.5,
          onComplete: () => {
            gsap.to(broadcastEl, {
              opacity: 0,
              duration: 0.5,
              delay: 3.5,
              onComplete: () => {
                sIdx++;
                showNextSubtitle();
              },
            });
          },
        });
      }
    }
    addTimeout(showNextSubtitle, 2800);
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
      globeGroup.rotation.y += delta * 0.02;
      clouds.rotation.y += delta * 0.036;
      rumblingRadius += delta * 3.0;
      globeUniforms.uRumbleRadius.value = rumblingRadius;

      const eArr = emberGeo.attributes.position.array;
      for (let i = 0; i < emberCount; i++) {
        const m = emberMeta[i];
        m.altitude += delta * m.speed * 3.2;
        if (m.altitude > 7.5) m.altitude = 0.2;
        const r = radius + 0.6 + m.altitude;
        eArr[i * 3] = r * Math.sin(m.phi) * Math.cos(m.theta);
        eArr[i * 3 + 1] = r * Math.cos(m.phi);
        eArr[i * 3 + 2] = r * Math.sin(m.phi) * Math.sin(m.theta);
      }
      emberGeo.attributes.position.needsUpdate = true;

      controls.target.set(Math.sin(t * 37) * 0.16, Math.cos(t * 43) * 0.16, 0);

      const percentage = Math.min((Math.PI * Math.pow(rumblingRadius, 2)) / (4 * Math.PI * Math.pow(radius, 2)), 1);
      landmassEl.innerText = (percentage * 100).toFixed(2) + '%';
      if (percentage > 0) {
        let currentPop = globalPopulation * (1 - Math.pow(percentage, 1.2));
        counterEl.innerText = formatNumber(Math.max(currentPop, 0));
        if (currentPop <= 0 && counterEl.innerText !== '0') counterEl.innerText = '0';
      }
    }

    controls.update();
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
    gsap.killTweensOf(camera.position);
    gsap.killTweensOf(camera);
    gsap.killTweensOf(globeGroup.rotation);
    gsap.killTweensOf(globeUniforms.uBioMix);
    gsap.killTweensOf(cloudMat.uniforms.uOpacity);
    gsap.killTweensOf(q('broadcast-text'));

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
