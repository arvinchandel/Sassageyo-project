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
  scene.background = new THREE.Color(0x020307);
  scene.fog = new THREE.FogExp2(0x020307, 0.0012);

  const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 1, 2000);
  camera.position.set(0, 15, 168);

  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(dpr);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.outputEncoding = THREE.sRGBEncoding;
  container.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.rotateSpeed = 0.65;
  controls.zoomSpeed = 0.85;
  controls.minDistance = 68;
  controls.maxDistance = 320;
  controls.enablePan = false;

  const ambientLight = new THREE.AmbientLight(0xb8c8e8, 0.35);
  scene.add(ambientLight);

  const sunLight = new THREE.DirectionalLight(0xfffaf0, 2.6);
  sunLight.position.set(140, 45, 140);
  scene.add(sunLight);

  const rimLight = new THREE.DirectionalLight(0x3377cc, 0.75);
  rimLight.position.set(-140, -30, -120);
  scene.add(rimLight);

  let composer = null;
  let bloomPass = null;
  try {
    const renderTarget = new THREE.WebGLMultisampleRenderTarget(
      Math.floor(window.innerWidth * dpr),
      Math.floor(window.innerHeight * dpr),
      { format: THREE.RGBAFormat, encoding: THREE.sRGBEncoding, samples: 4 }
    );
    const renderScene = new RenderPass(scene, camera);
    bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.72, 0.55, 0.78);
    composer = new EffectComposer(renderer, renderTarget);
    composer.setPixelRatio(dpr);
    composer.addPass(renderScene);
    composer.addPass(bloomPass);
  } catch {
    composer = null;
  }

  const globeGroup = new THREE.Group();
  scene.add(globeGroup);
  const radius = 50;

  const noiseGLSL = `
    float hash(vec3 p) { p = fract(p * 0.3183099 + .1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float noise(vec3 x) {
      vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
                 mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
    }
    float fbm(vec3 p) {
      float f = 0.0; f += 0.5000 * noise(p); p *= 2.02; f += 0.2500 * noise(p); p *= 2.03; f += 0.1250 * noise(p); p *= 2.01; f += 0.0625 * noise(p); return f / 0.9375;
    }
  `;

  const customUniforms = {
    rumbleRadius: { value: 0.0 },
    paradisPos: { value: new THREE.Vector3() },
    time: { value: 0.0 },
    sunPosition: { value: sunLight.position },
  };

  // Procedural Globe with Coastal Shelf, Specular Ocean Glint, Night Cities & Rumbling Shockwave
  const globeGeo = new THREE.SphereGeometry(radius, 128, 128);
  const globeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0.12 });
  globeMat.onBeforeCompile = (shader) => {
    shader.uniforms.rumbleRadius = customUniforms.rumbleRadius;
    shader.uniforms.paradisPos = customUniforms.paradisPos;
    shader.uniforms.time = customUniforms.time;
    shader.uniforms.sunPosition = customUniforms.sunPosition;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n varying vec3 vWorldPos;\n varying vec3 vLocalPos;`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>\n vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;\n vLocalPos = position;`);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\n varying vec3 vWorldPos;\n varying vec3 vLocalPos;\n uniform float rumbleRadius;\n uniform vec3 paradisPos;\n uniform float time;\n uniform vec3 sunPosition;\n ${noiseGLSL}`
      )
      .replace(
        '#include <color_fragment>',
        `
         #include <color_fragment>
         vec3 normalizedPos = normalize(vLocalPos);
         float n = fbm(normalizedPos * 3.4);
         float detail = fbm(normalizedPos * 12.0);
         float landBlend = smoothstep(0.435, 0.46, n);
         float coastShelf = smoothstep(0.39, 0.44, n) * (1.0 - landBlend);

         vec3 deepOcean = vec3(0.015, 0.05, 0.13);
         vec3 shallowOcean = vec3(0.05, 0.17, 0.28);
         vec3 oceanColor = mix(deepOcean, shallowOcean, smoothstep(0.24, 0.44, n)) + vec3(0.04, 0.12, 0.18) * coastShelf;

         vec3 landLow = mix(vec3(0.09, 0.14, 0.08), vec3(0.17, 0.21, 0.12), smoothstep(0.46, 0.62, n));
         vec3 landHigh = mix(landLow, vec3(0.28, 0.27, 0.25), smoothstep(0.62, 0.80, n));
         vec3 baseColor = mix(oceanColor, landHigh, landBlend);
         float customRoughness = mix(0.14, 0.88, landBlend);

         vec3 sunDir = normalize(sunPosition);
         vec3 worldNormal = normalize(vWorldPos);
         float sunDot = dot(worldNormal, sunDir);
         float terminator = smoothstep(-0.18, 0.15, sunDot);
         float twilightBand = exp(-pow((sunDot + 0.02) * 7.0, 2.0));

         vec3 finalColor = baseColor * (terminator * 1.25 + 0.26) + vec3(0.18, 0.07, 0.03) * twilightBand * 0.55;

         // Night-side golden city clusters
         if (landBlend > 0.5 && sunDot < -0.02) {
             float cityNoise = fbm(normalizedPos * 34.0);
             if (cityNoise > 0.61) {
                 float nightFade = 1.0 - smoothstep(-0.22, -0.02, sunDot);
                 finalColor += vec3(1.1, 0.72, 0.26) * smoothstep(0.61, 0.78, cityNoise) * nightFade * 2.2;
             }
         }

         // The Rumbling Shockwave & Scorched Earth
         float distToParadis = distance(vWorldPos, paradisPos);
         if (rumbleRadius > 0.1) {
             if (distToParadis < rumbleRadius) {
                 float dry = smoothstep(rumbleRadius - 7.5, rumbleRadius, distToParadis);
                 if (landBlend < 0.5) {
                     vec3 boiled = mix(vec3(0.03, 0.01, 0.01), vec3(0.75, 0.82, 0.90), dry);
                     finalColor = boiled + vec3(0.4, 0.1, 0.02) * (1.0 - dry) * 0.4;
                     customRoughness = mix(0.85, 0.15, dry);
                 } else {
                     finalColor = vec3(0.015, 0.012, 0.012);
                     customRoughness = 0.95;
                 }
                 float crack = fbm(normalizedPos * 14.0 + vec3(0.0, time * 0.02, 0.0));
                 float pulse = 0.8 + 0.2 * sin(time * 4.0 + detail * 6.0);
                 if (crack > 0.61) {
                     finalColor += vec3(1.4, 0.22, 0.02) * smoothstep(0.61, 0.70, crack) * 2.8 * pulse;
                 }
             } else if (distToParadis < rumbleRadius + 3.2) {
                 float edge = (distToParadis - rumbleRadius) / 3.2;
                 float waveCore = smoothstep(0.45, 0.0, edge);
                 float waveHalo = smoothstep(1.0, 0.0, edge);
                 finalColor += vec3(1.8, 0.35, 0.05) * waveHalo * 2.4 + vec3(1.6, 1.1, 0.65) * waveCore * 2.2;
             }
         }
         diffuseColor.rgb = finalColor;
    `
      )
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n roughnessFactor = customRoughness;`);
  };
  const globe = new THREE.Mesh(globeGeo, globeMat);
  globeGroup.add(globe);

  // Biometrics Wireframe & Points
  const bioGlobe = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 0.992, 36, 36),
    new THREE.MeshBasicMaterial({ color: 0x334455, wireframe: true, transparent: true, opacity: 0.22 })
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
  const bioPts = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(bioPtsPos, 3)),
    new THREE.PointsMaterial({ color: 0xffea00, size: 0.55, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending })
  );
  bioPts.visible = false;
  globeGroup.add(bioPts);

  // Cloud Layer
  const cloudGeo = new THREE.SphereGeometry(radius + 0.55, 96, 96);
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xeef6ff, transparent: true, opacity: 0.24, roughness: 1.0, depthWrite: false });
  cloudMat.onBeforeCompile = (shader) => {
    shader.uniforms.time = customUniforms.time;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n varying vec3 vLocalPos;`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>\n vLocalPos = position;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n varying vec3 vLocalPos;\n uniform float time;\n ${noiseGLSL}`)
      .replace(
        '#include <color_fragment>',
        `
         #include <color_fragment>
         float c = fbm(normalize(vLocalPos) * 2.6 + vec3(time * 0.012, 0.0, time * 0.008));
         diffuseColor.a = smoothstep(0.44, 0.66, c) * 0.48;
    `
      );
  };
  const clouds = new THREE.Mesh(cloudGeo, cloudMat);
  globeGroup.add(clouds);

  // Atmospheric Fresnel Shell (shifts to crimson storm during Rumbling)
  const atmosUniforms = {
    glowColor: { value: new THREE.Color(0x1f6feb) },
    intensityBoost: { value: 0.95 },
  };
  const atmosMat = new THREE.ShaderMaterial({
    uniforms: atmosUniforms,
    vertexShader: `varying vec3 vNormal; void main() { vNormal = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 glowColor;
      uniform float intensityBoost;
      varying vec3 vNormal;
      void main() {
        float intensity = pow(0.68 - dot(vNormal, vec3(0, 0, 1.0)), 3.6);
        gl_FragColor = vec4(glowColor, 1.0) * intensity * intensityBoost;
      }
    `,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
  });
  const atmosphere = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.15, 64, 64), atmosMat);
  scene.add(atmosphere);

  // Subtle Orbital Reticle Ring around Globe
  const orbitalRing = new THREE.Mesh(
    new THREE.RingGeometry(radius * 1.24, radius * 1.248, 128),
    new THREE.MeshBasicMaterial({ color: 0x4ea8ff, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })
  );
  orbitalRing.rotation.x = Math.PI / 2.35;
  orbitalRing.rotation.y = 0.25;
  scene.add(orbitalRing);

  // Soft Glowing Starfield
  const starCanvas = document.createElement('canvas');
  starCanvas.width = 32;
  starCanvas.height = 32;
  const starCtx = starCanvas.getContext('2d');
  const starGrad = starCtx.createRadialGradient(16, 16, 0, 16, 16, 16);
  starGrad.addColorStop(0, 'rgba(255,255,255,1)');
  starGrad.addColorStop(0.35, 'rgba(200,225,255,0.6)');
  starGrad.addColorStop(1, 'rgba(0,0,0,0)');
  starCtx.fillStyle = starGrad;
  starCtx.fillRect(0, 0, 32, 32);
  const starTex = new THREE.CanvasTexture(starCanvas);

  const starsMat = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 2.2,
    map: starTex,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const stars = new THREE.Points(
    new THREE.BufferGeometry().setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(4000 * 3).map(() => (Math.random() - 0.5) * 950), 3)
    ),
    starsMat
  );
  scene.add(stars);

  // Rumbling Steam & Ember Plume Particles (GPU Soft Glow)
  const emberCount = 1400;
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
      speed: 0.4 + Math.random() * 1.2,
    });
  }
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  const emberMat = new THREE.PointsMaterial({
    color: 0xff5511,
    size: 2.0,
    map: starTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const emberSystem = new THREE.Points(emberGeo, emberMat);
  globeGroup.add(emberSystem);

  // Coordinate Paths Light Pillar (Hidden until Rumbling)
  const pathsGroup = new THREE.Group();
  pathsGroup.visible = false;
  scene.add(pathsGroup);
  const pTrunk = new THREE.Mesh(
    new THREE.CylinderGeometry(12, 36, 1000, 32, 1, true),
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
    const tMesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 36, 0.75, 10, false), pThreadMat);
    pathsGroup.add(tMesh);
  }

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
    const pos = latLonToVector3(data.lat, data.lon, radius + 1.8);
    const nodeGroup = new THREE.Group();
    nodeGroup.position.copy(pos);
    nodeGroup.lookAt(0, 0, 0);

    const outerRing = new THREE.Mesh(
      new THREE.RingGeometry(2.1, 2.35, 36),
      new THREE.MeshBasicMaterial({ color: data.color, transparent: true, opacity: 0.75, side: THREE.DoubleSide })
    );
    const pulseRing = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 2.75, 36),
      new THREE.MeshBasicMaterial({ color: data.color, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
    );
    const core = new THREE.Mesh(new THREE.CircleGeometry(0.65, 20), new THREE.MeshBasicMaterial({ color: 0xffffff }));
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
        ? 'text-[#b855ff]'
        : 'text-[var(--hud-cyan)]';
    create3DLabel(`[ ${data.name} ]`, pos.clone().multiplyScalar(1.09), cc);
  });

  const paradisVec = latLonToVector3(regionData[0].lat, regionData[0].lon, radius);
  customUniforms.paradisPos.value.copy(paradisVec);
  const marleyVec = latLonToVector3(regionData[1].lat, regionData[1].lon, radius + 1);
  const midEastVec = latLonToVector3(regionData[2].lat, regionData[2].lon, radius + 1);

  const fleetGroup = new THREE.Group();
  globeGroup.add(fleetGroup);
  const fleetOrbs = [];
  function createFleetPath(start, end, color) {
    const mid = start.clone().lerp(end, 0.5).normalize().multiplyScalar(radius + 4.5);
    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 24, 0.06, 6, false),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.25 })
    );
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    fleetGroup.add(tube);
    fleetGroup.add(orb);
    fleetOrbs.push({ curve, orb, progress: Math.random(), speed: 0.002 + Math.random() * 0.003 });
  }
  createFleetPath(marleyVec, midEastVec, 0xffaa00);
  createFleetPath(midEastVec, marleyVec, 0xffaa00);

  const shards = [];
  const shardImages = [
    'https://placehold.co/600x400/000/fff?text=MEMORY+FRAGMENT:\\nTHE+BASEMENT+KEY',
    'https://placehold.co/600x400/000/fff?text=MEMORY+FRAGMENT:\\nTHAT+SCENERY',
    'https://placehold.co/600x400/000/fff?text=MEMORY+FRAGMENT:\\nYMIR%27S+PIG',
  ];
  for (let i = 0; i < 3; i++) {
    const sGroup = new THREE.Group();
    const mesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.95, 0),
      new THREE.MeshPhysicalMaterial({ color: 0xcceeff, emissive: 0x112244, transmission: 0.85, opacity: 1, roughness: 0.1, ior: 1.5 })
    );
    const hitbox = new THREE.Mesh(new THREE.SphereGeometry(3.5, 8, 8), new THREE.MeshBasicMaterial({ visible: false }));
    hitbox.userData = { isShard: true, img: shardImages[i] };
    sGroup.add(mesh);
    sGroup.add(hitbox);
    scene.add(sGroup);
    shards.push({
      group: sGroup,
      mesh,
      ang1: Math.random() * Math.PI * 2,
      ang2: Math.random() * Math.PI,
      speed: 0.0025 + Math.random() * 0.0025,
      rad: 68 + Math.random() * 18,
    });
  }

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
        if (hitNode) gsap.to(hoveredNode.scale, { x: 1.35, y: 1.35, z: 1.35, duration: 0.35, ease: 'back.out(1.7)' });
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
      gsap.to(camera.position, { x: 0, y: 10, z: 92, duration: 1.4, ease: 'power3.inOut' });
    }
  };

  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('click', onClick);

  const closePanelBtn = q('close-panel');
  const onClosePanel = () => {
    selectedNode = null;
    dataPanel.classList.remove('active');
    gsap.to(camera.position, { x: 0, y: 15, z: 168, duration: 1.4, ease: 'power2.out' });
  };
  closePanelBtn.addEventListener('click', onClosePanel);

  const satBtn = q('btn-satellite');
  const onSatelliteClick = (e) => {
    e.preventDefault();
    if (satBtn.style.pointerEvents === 'none') return;
    const route = satBtn.getAttribute('data-route');
    if (!route || route === '#') return;
    dataPanel.classList.remove('active');
    gsap.to(camera.position, { x: 0, y: 0, z: 52, duration: 1.35, ease: 'power4.in' });
    gsap.to(camera, { fov: 100, duration: 1.35, ease: 'power4.in', onUpdate: () => camera.updateProjectionMatrix() });
    q('warp-flash').style.opacity = 1;
    addTimeout(() => {
      navigate(route);
    }, 1350);
  };
  satBtn.addEventListener('click', onSatelliteClick);

  let isBioMode = false;
  const bioBtn = q('btn-biometrics');
  const onBioToggle = () => {
    isBioMode = !isBioMode;
    if (isBioMode) {
      bioBtn.style.color = 'var(--holo-yellow)';
      bioBtn.style.textShadow = '0 0 10px rgba(255,234,0,0.5)';
      gsap.to(globeMat, { opacity: 0, duration: 0.8 });
      globe.visible = false;
      bioGlobe.visible = true;
      bioPts.visible = true;
    } else {
      bioBtn.style.color = 'rgba(255,255,255,0.6)';
      bioBtn.style.textShadow = 'none';
      globe.visible = true;
      gsap.to(globeMat, { opacity: 1, duration: 0.8 });
      bioGlobe.visible = false;
      bioPts.visible = false;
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

    gsap.to(starsMat, { opacity: 0, duration: 2 });
    gsap.to(orbitalRing.material, { opacity: 0, duration: 1.5 });
    gsap.to(atmosUniforms.glowColor.value, { r: 0.9, g: 0.1, b: 0.04, duration: 2.5 });
    gsap.to(atmosUniforms.intensityBoost, { value: 1.35, duration: 2.5 });
    gsap.to(emberMat, { opacity: 0.85, duration: 2.5 });
    if (bloomPass) gsap.to(bloomPass, { strength: 1.05, duration: 2.5 });

    pathsGroup.visible = true;
    gsap.to(pTrunk.material, { opacity: 0.14, duration: 3 });
    gsap.to(pThreadMat, { opacity: 0.38, duration: 3 });
    gsap.to(ambientLight.color, { r: 1, g: 0.12, b: 0.08, duration: 3 });
    gsap.to(sunLight.color, { r: 1, g: 0.08, b: 0.02, duration: 3 });

    const targetPos = paradisVec.clone().normalize();
    const euler = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(targetPos, new THREE.Vector3(0, 0, 1)));
    gsap.to(globeGroup.rotation, { x: euler.x, y: euler.y, z: euler.z, duration: 3, ease: 'power2.inOut' });
    gsap.to(camera.position, { x: 0, y: 0, z: 104, duration: 3.5, ease: 'power2.inOut' });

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
    customUniforms.time.value = t;

    orbitalRing.rotation.z += delta * 0.08;

    shards.forEach((s) => {
      s.ang1 += s.speed;
      s.ang2 += s.speed * 0.5;
      s.group.position.set(Math.cos(s.ang1) * s.rad, Math.sin(s.ang2) * s.rad, Math.sin(s.ang1) * s.rad);
      s.mesh.rotation.x += 0.018;
      s.mesh.rotation.y += 0.012;
    });

    if (!isRumbling) {
      if (!selectedNode && !isBioMode) globeGroup.rotation.y += delta * 0.032;
      clouds.rotation.y += delta * 0.018;
      fleetOrbs.forEach((route) => {
        route.progress += route.speed;
        if (route.progress > 1) route.progress = 0;
        route.orb.position.copy(route.curve.getPointAt(route.progress));
      });

      nodes.forEach((n, idx) => {
        const pulse = 1 + Math.sin(t * 2.5 + idx) * 0.14;
        n.userData.pulseRing.scale.set(pulse, pulse, 1);
      });

      const camDist = camera.position.distanceTo(ORIGIN);
      for (let i = 0; i < mapLabels.length; i++) {
        const label = mapLabels[i];
        tempWorldVec.copy(label.pos).applyMatrix4(globeGroup.matrixWorld);
        const posDist = camera.position.distanceTo(tempWorldVec);
        tempVec.copy(tempWorldVec).project(camera);

        if (tempVec.z > 1 || tempVec.z < -1 || posDist > camDist) {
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
      globeGroup.rotation.y += delta * 0.022;
      clouds.rotation.y += delta * 0.04;
      rumblingRadius += delta * 3.2;
      customUniforms.rumbleRadius.value = rumblingRadius;

      // Update ember plumes along globe surface near Rumbling wave
      const eArr = emberGeo.attributes.position.array;
      for (let i = 0; i < emberCount; i++) {
        const m = emberMeta[i];
        m.altitude += delta * m.speed * 3.5;
        if (m.altitude > 7.5) m.altitude = 0.2;
        const r = radius + 0.6 + m.altitude;
        eArr[i * 3] = r * Math.sin(m.phi) * Math.cos(m.theta);
        eArr[i * 3 + 1] = r * Math.cos(m.phi);
        eArr[i * 3 + 2] = r * Math.sin(m.phi) * Math.sin(m.theta);
      }
      emberGeo.attributes.position.needsUpdate = true;

      // Smooth non-drifting seismic micro-tremor on target
      controls.target.set(Math.sin(t * 37) * 0.18, Math.cos(t * 43) * 0.18, 0);

      const percentage = Math.min((Math.PI * Math.pow(rumblingRadius, 2)) / (4 * Math.PI * Math.pow(radius, 2)), 1);
      landmassEl.innerText = (percentage * 100).toFixed(2) + '%';
      if (percentage > 0) {
        let currentPop = globalPopulation * (1 - Math.pow(percentage, 1.2));
        counterEl.innerText = formatNumber(Math.max(currentPop, 0));
        if (currentPop <= 0 && counterEl.innerText !== '0') counterEl.innerText = '0';
      }
    }

    controls.update();
    if (composer && !isBioMode) composer.render();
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
    gsap.killTweensOf(q('broadcast-text'));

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
