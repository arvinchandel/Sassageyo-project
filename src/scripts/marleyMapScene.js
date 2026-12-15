import * as THREE from 'three';
import gsap from 'gsap';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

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
  scene.fog = new THREE.FogExp2(0x010408, 0.0017);

  const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 1, 2000);
  camera.position.set(-80, 280, 320);
  camera.lookAt(0, 0, 0);

  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(dpr);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  container.appendChild(renderer.domElement);

  let composer = null;
  let bloomPass = null;
  try {
    const renderScene = new RenderPass(scene, camera);
    bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.45, 0.35, 0.82);
    composer = new EffectComposer(renderer);
    composer.setPixelRatio(dpr);
    composer.addPass(renderScene);
    composer.addPass(bloomPass);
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
  gridHelper.position.y = -2;
  scene.add(gridHelper);

  // Smooth Gradient Radar Sweep Shader
  const sweepGeo = new THREE.CircleGeometry(1200, 64);
  const sweepMat = new THREE.ShaderMaterial({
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
  });
  const radarSweep = new THREE.Mesh(sweepGeo, sweepMat);
  radarSweep.rotation.x = -Math.PI / 2;
  radarSweep.position.y = -1;
  scene.add(radarSweep);

  // 3D Marley Landmass
  const landGeo = new THREE.PlaneGeometry(1000, 1400, 50, 70);
  landGeo.rotateX(-Math.PI / 2);
  landGeo.translate(-150, -3, 0);
  const landPos = landGeo.attributes.position;
  for (let i = 0; i < landPos.count; i++) {
    const x = landPos.getX(i);
    const z = landPos.getZ(i);
    let elevation = Math.sin(x * 0.02) * Math.cos(z * 0.02) * 15 + Math.sin(x * 0.005) * 20;
    if (x > 280) elevation = -20;
    landPos.setY(i, elevation);
  }
  landGeo.computeVertexNormals();
  const landMesh = new THREE.Mesh(landGeo, new THREE.MeshBasicMaterial({ color: 0x031a36, wireframe: true, transparent: true, opacity: 0.8 }));
  scene.add(landMesh);

  // Geographical Features
  const mountainGroup = new THREE.Group();
  scene.add(mountainGroup);
  const mtMat = new THREE.MeshBasicMaterial({ color: 0x0088ff, wireframe: true, transparent: true, opacity: 0.72 });
  for (let m = 0; m < 15; m++) {
    const mx = -280 + m * 25 + Math.random() * 15;
    const mz = -400 + m * 55 + Math.random() * 30;
    const height = 25 + Math.random() * 35;
    const mtGeo = new THREE.ConeGeometry(18, height, 4);
    const mountain = new THREE.Mesh(mtGeo, mtMat);
    mountain.position.set(mx, height / 2, mz);
    mountain.rotation.y = Math.random() * Math.PI;
    mountainGroup.add(mountain);
  }

  const riverPoints = [
    new THREE.Vector3(-100, 4, -450),
    new THREE.Vector3(-50, 1, -200),
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(100, -1, 150),
    new THREE.Vector3(250, -2, 400),
  ];
  const riverCurve = new THREE.CatmullRomCurve3(riverPoints);
  const riverGeo = new THREE.TubeGeometry(riverCurve, 80, 2.5, 8, false);
  const riverMat = new THREE.MeshBasicMaterial({ color: 0x00ffff, transparent: true, opacity: 0.85 });
  const riverMesh = new THREE.Mesh(riverGeo, riverMat);
  scene.add(riverMesh);

  // GPU Vertex-Displaced 3D Ocean (Zero per-frame CPU buffer upload!)
  const oceanUniforms = { uTime: { value: 0 } };
  const oceanGeo = new THREE.PlaneGeometry(600, 1400, 32, 72);
  oceanGeo.rotateX(-Math.PI / 2);
  oceanGeo.translate(550, -2, 0);
  const oceanMat = new THREE.ShaderMaterial({
    uniforms: oceanUniforms,
    wireframe: true,
    transparent: true,
    vertexShader: `
      uniform float uTime;
      varying float vWave;
      void main() {
        vec3 pos = position;
        float w = sin(pos.x * 0.03 + uTime * 1.4) * 2.5 + cos(pos.z * 0.025 + uTime * 1.1) * 2.5;
        pos.y += w;
        vWave = w;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: `
      varying float vWave;
      void main() {
        float crest = smoothstep(-3.0, 4.0, vWave);
        vec3 col = mix(vec3(0.0, 0.07, 0.18), vec3(0.0, 0.45, 0.72), crest);
        gl_FragColor = vec4(col, 0.72);
      }
    `,
  });
  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  scene.add(ocean);

  const coastPoints = [new THREE.Vector3(280, 0, -700), new THREE.Vector3(280, 0, 700)];
  const coastLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(coastPoints),
    new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.3, linewidth: 2 })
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
  create3DLabel('THE EASTERN OCEAN >>', new THREE.Vector3(450, 10, 0), 'text-[#00ffff] text-xl font-bold tracking-[0.4em] opacity-40');
  create3DLabel('MARLEYAN CONTINENT', new THREE.Vector3(-300, 10, 0), 'text-[#0077ff] text-3xl font-bold tracking-[0.5em] opacity-40');

  // InstancedMesh Cities
  function createInstancedCity(x, z, count, boxWidth, boxHeightMax, boxColor) {
    const group = new THREE.Group();
    const geo = new THREE.BoxGeometry(boxWidth, 1, boxWidth);
    geo.translate(0, 0.5, 0);
    const mat = new THREE.MeshBasicMaterial({ color: boxColor, wireframe: true, transparent: true, opacity: 0.85 });
    const instancedMesh = new THREE.InstancedMesh(geo, mat, count);
    const dummy = new THREE.Object3D();

    for (let i = 0; i < count; i++) {
      const px = (Math.random() - 0.5) * 120;
      const pz = (Math.random() - 0.5) * 120;
      const h = 1 + Math.random() * boxHeightMax;
      dummy.position.set(px, 0, pz);
      dummy.scale.set(1, h, 1);
      dummy.updateMatrix();
      instancedMesh.setMatrixAt(i, dummy.matrix);
    }
    instancedMesh.instanceMatrix.needsUpdate = true;
    group.add(instancedMesh);
    group.position.set(x, 0, z);
    scene.add(group);
  }

  createInstancedCity(0, 0, 150, 2.5, 5, 0xff0044);
  createInstancedCity(50, 50, 90, 6, 15, 0x00ffff);
  createInstancedCity(-60, -40, 110, 6, 12, 0x00ffff);
  createInstancedCity(-250, -180, 70, 5, 10, 0x00ffff);
  createInstancedCity(150, 100, 80, 5, 12, 0x00ffff);
  createInstancedCity(250, -150, 100, 6, 14, 0x00ffff);
  createInstancedCity(-180, 220, 90, 5, 10, 0x00ffff);

  // Instanced Farmlands (220 fields -> 1 draw call!)
  const farmCenters = [
    [-150, 50, 40],
    [-200, 150, 50],
    [50, 250, 30],
    [100, -200, 40],
    [-50, -250, 60],
  ];
  const totalFarms = farmCenters.reduce((a, b) => a + b[2], 0);
  const farmGeo = new THREE.PlaneGeometry(1, 1);
  farmGeo.rotateX(-Math.PI / 2);
  const farmMat = new THREE.MeshBasicMaterial({ color: 0x00ff66, wireframe: true, transparent: true, opacity: 0.45 });
  const farmInstanced = new THREE.InstancedMesh(farmGeo, farmMat, totalFarms);
  const farmDummy = new THREE.Object3D();
  let fIdx = 0;
  farmCenters.forEach(([fx, fz, count]) => {
    for (let i = 0; i < count; i++) {
      const w = 15 + Math.random() * 25;
      const d = 15 + Math.random() * 25;
      farmDummy.position.set(fx + (Math.random() - 0.5) * 150, 0.5, fz + (Math.random() - 0.5) * 150);
      farmDummy.scale.set(w, 1, d);
      farmDummy.updateMatrix();
      farmInstanced.setMatrixAt(fIdx++, farmDummy.matrix);
    }
  });
  farmInstanced.instanceMatrix.needsUpdate = true;
  scene.add(farmInstanced);

  // Coastal Anti-Air Turrets
  const turrets = [];
  const turretGroup = new THREE.Group();
  scene.add(turretGroup);
  const turretBaseGeo = new THREE.CylinderGeometry(3, 4, 3, 8);
  const turretBarrelGeo = new THREE.CylinderGeometry(0.5, 0.5, 12, 8);
  turretBarrelGeo.translate(0, 6, 0);
  turretBarrelGeo.rotateX(Math.PI / 2);
  const turretMat = new THREE.MeshBasicMaterial({ color: 0x00ffff, wireframe: true });

  function createTurret(x, z) {
    const base = new THREE.Mesh(turretBaseGeo, turretMat);
    const barrel = new THREE.Mesh(turretBarrelGeo, turretMat);
    barrel.position.y = 1.5;
    const group = new THREE.Group();
    group.add(base);
    group.add(barrel);
    group.position.set(x, 0, z);
    turretGroup.add(group);
    turrets.push({ group, barrel });
  }
  createTurret(-230, -160);
  createTurret(-270, -180);
  createTurret(220, -120);
  createTurret(260, -130);

  // Armored Train Network
  const trainGroup = new THREE.Group();
  scene.add(trainGroup);
  const railPoints = [new THREE.Vector3(0, 0.5, 0), new THREE.Vector3(-120, 0.5, -90), new THREE.Vector3(-250, 0.5, -180)];
  const railCurve = new THREE.CatmullRomCurve3(railPoints);
  const railGeo = new THREE.TubeGeometry(railCurve, 60, 0.8, 6, false);
  const railMat = new THREE.MeshBasicMaterial({ color: 0xffaa00, wireframe: true, transparent: true, opacity: 0.7 });
  const railMesh = new THREE.Mesh(railGeo, railMat);
  trainGroup.add(railMesh);

  const trainCarGeo = new THREE.BoxGeometry(3, 2.5, 8);
  const trainCarMat = new THREE.MeshBasicMaterial({ color: 0xffaa00, wireframe: true });
  const armoredTrain = new THREE.Mesh(trainCarGeo, trainCarMat);
  armoredTrain.position.y = 2;
  trainGroup.add(armoredTrain);
  let trainProgress = 0;

  // GPU Shader Rain (Zero CPU per-frame loop!)
  const rainGeo = new THREE.BufferGeometry();
  const rainCount = 1500;
  const rainPos = new Float32Array(rainCount * 3);
  for (let i = 0; i < rainCount * 3; i += 3) {
    rainPos[i] = (Math.random() - 0.5) * 1400;
    rainPos[i + 1] = Math.random() * 400;
    rainPos[i + 2] = (Math.random() - 0.5) * 1400;
  }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.ShaderMaterial({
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
        gl_FragColor = vec4(0.32, 0.62, 1.0, 0.55 * (1.0 - d * 2.0));
      }
    `,
  });
  const rain = new THREE.Points(rainGeo, rainMat);
  scene.add(rain);

  // Zeppelins Fleet
  const airships = [];
  const airshipGroupContainer = new THREE.Group();
  scene.add(airshipGroupContainer);
  const airshipGeo = new THREE.SphereGeometry(6, 16, 16);
  airshipGeo.scale(1, 1, 3);
  for (let i = 0; i < 8; i++) {
    const shipGroup = new THREE.Group();
    const ship = new THREE.Mesh(airshipGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.95 }));
    shipGroup.add(ship);
    const navLight = new THREE.Mesh(new THREE.SphereGeometry(1.5, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff1a1a }));
    navLight.position.set(0, -3, -5);
    shipGroup.add(navLight);

    const hitBox = new THREE.Mesh(new THREE.BoxGeometry(15, 15, 25), new THREE.MeshBasicMaterial({ visible: false }));
    shipGroup.add(hitBox);

    shipGroup.position.set((Math.random() - 0.5) * 800, 90 + Math.random() * 50, (Math.random() - 0.5) * 800);
    shipGroup.userData = { type: 'ZEPPELIN PATROL', speed: 0.4 + Math.random() * 0.5, angle: Math.random() * Math.PI * 2, navLight };
    airshipGroupContainer.add(shipGroup);
    airships.push(shipGroup);
  }

  // Dreadnought Patrols
  const navalGroup = new THREE.Group();
  scene.add(navalGroup);
  const navalOrbs = [];
  function createNavalRoute(startVec, endVec, colorHex) {
    const mid = startVec.clone().lerp(endVec, 0.5);
    mid.y -= 1;
    const curve = new THREE.QuadraticBezierCurve3(startVec, mid, endVec);
    const points = curve.getPoints(80);
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(points),
      new THREE.LineDashedMaterial({ color: colorHex, dashSize: 4, gapSize: 2, transparent: true, opacity: 0.6 })
    );
    line.computeLineDistances();
    navalGroup.add(line);

    const shipCluster = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(4, 3, 10), new THREE.MeshBasicMaterial({ color: colorHex, wireframe: true }));
    const bowGeo = new THREE.ConeGeometry(2, 4, 4);
    bowGeo.rotateX(Math.PI / 2);
    bowGeo.rotateZ(Math.PI / 4);
    const bow = new THREE.Mesh(bowGeo, new THREE.MeshBasicMaterial({ color: colorHex, wireframe: true }));
    bow.position.z = 7;
    const tower = new THREE.Mesh(new THREE.BoxGeometry(2, 4, 3), new THREE.MeshBasicMaterial({ color: colorHex, wireframe: true }));
    tower.position.set(0, 3.5, -1);

    const hitBox = new THREE.Mesh(new THREE.BoxGeometry(15, 15, 20), new THREE.MeshBasicMaterial({ visible: false }));

    shipCluster.add(hull);
    shipCluster.add(bow);
    shipCluster.add(tower);
    shipCluster.add(hitBox);
    shipCluster.userData = { type: 'DREADNOUGHT CLASS', speed: 0.0008 + Math.random() * 0.0012 };
    navalGroup.add(shipCluster);

    navalOrbs.push({ curve, ship: shipCluster, progress: Math.random(), speed: shipCluster.userData.speed });
  }
  createNavalRoute(new THREE.Vector3(300, 0, -300), new THREE.Vector3(550, 0, -120), 0x00ffff);
  createNavalRoute(new THREE.Vector3(320, 0, 250), new THREE.Vector3(550, 0, 150), 0x00ffff);
  createNavalRoute(new THREE.Vector3(350, 0, 0), new THREE.Vector3(550, 0, 0), 0x00ffff);

  // Nodes
  const nodes = [];
  const nodeGroup = new THREE.Group();
  scene.add(nodeGroup);
  mapData.forEach((data) => {
    const core = new THREE.Mesh(new THREE.SphereGeometry(15, 16, 16), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    const ringMat = new THREE.MeshBasicMaterial({ color: data.color, transparent: true, opacity: 1.0 });
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(data.id === 'paradis' ? 40 : 22, 3.5, 8, 32), ringMat);
    ring1.rotation.x = Math.PI / 2;
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(data.id === 'paradis' ? 50 : 30, 3.5, 8, 32), ringMat);
    ring2.rotation.y = Math.PI / 2;
    const node = new THREE.Group();
    node.add(core);
    node.add(ring1);
    node.add(ring2);
    node.position.set(data.x, 15, data.z);
    node.userData = data;
    const hitBox = new THREE.Mesh(new THREE.SphereGeometry(data.id === 'paradis' ? 80 : 40, 8, 8), new THREE.MeshBasicMaterial({ visible: false }));
    hitBox.userData = data;
    node.add(hitBox);
    nodeGroup.add(node);
    nodes.push(node);
    create3DLabel(`[ ${data.name.toUpperCase()} ]`, new THREE.Vector3(data.x, -5, data.z), 'text-white text-xs opacity-90 tracking-widest font-bold');
  });

  // Eldian Threat Heatmap
  const heatmapGroup = new THREE.Group();
  scene.add(heatmapGroup);
  heatmapGroup.visible = false;
  function createHeatmapZone(x, z, radius) {
    const heatGeo = new THREE.CircleGeometry(radius, 36);
    const heatMat = new THREE.MeshBasicMaterial({ color: 0xff1a1a, transparent: true, opacity: 0.32, side: THREE.DoubleSide });
    const heatPlane = new THREE.Mesh(heatGeo, heatMat);
    heatPlane.rotation.x = -Math.PI / 2;
    heatPlane.position.set(x, 1, z);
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
    const pingGeo = new THREE.RingGeometry(1, 4, 32);
    const pingMat = new THREE.MeshBasicMaterial({ color: 0xff1a1a, transparent: true, opacity: 1, side: THREE.DoubleSide });
    const ping = new THREE.Mesh(pingGeo, pingMat);
    ping.rotation.x = -Math.PI / 2;
    ping.position.set(x, 5, z);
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

  function setDefcon(level) {
    if (level === 1) {
      defconBadge.textContent = 'DEFCON 1: ACTIVE CONFLICT';
      defconBadge.classList.add('defcon-1');
      gsap.to(scene.fog.color, { r: 0.05, g: 0.01, b: 0.01, duration: 1.2 });
    } else {
      defconBadge.textContent = 'DEFCON 4: SECURE';
      defconBadge.classList.remove('defcon-1');
      gsap.to(scene.fog.color, { r: 0.01, g: 0.04, b: 0.08, duration: 1.2 });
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
    const intersects = raycaster.intersectObjects([landMesh, ocean]);
    if (intersects.length > 0) {
      const pt = intersects[0].point;
      const ringGeo = new THREE.RingGeometry(3, 6, 32);
      const ringMat = new THREE.MeshBasicMaterial({ color: 0xffaa00, transparent: true, opacity: 1, side: THREE.DoubleSide });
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
      ship.userData.target = new THREE.Vector3(-250 + (Math.random() - 0.5) * 80, 80 + Math.random() * 20, -180 + (Math.random() - 0.5) * 80);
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
          const titanGeo = new THREE.SphereGeometry(1.8, 8, 8);
          const titanMat = new THREE.MeshBasicMaterial({ color: 0xffaa00 });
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
        shipGroup.position.set((Math.random() - 0.5) * 800, 90 + Math.random() * 50, (Math.random() - 0.5) * 800);
      }

      shipGroup.lookAt(shipGroup.position.x + dx, shipGroup.position.y, shipGroup.position.z + dz);
      if (shipGroup.userData.navLight) shipGroup.userData.navLight.visible = Math.sin(t * 8) > 0;
    }

    for (let i = titanDrops.length - 1; i >= 0; i--) {
      let drop = titanDrops[i];
      drop.position.y += drop.userData.velocity;
      drop.userData.velocity -= 0.05;
      if (drop.position.y <= 0) {
        scene.remove(drop);
        titanDrops.splice(i, 1);

        const ringGeo = new THREE.RingGeometry(2, 6, 16);
        const ringMat = new THREE.MeshBasicMaterial({ color: 0xffaa00, transparent: true, side: THREE.DoubleSide });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.copy(drop.position);
        ring.position.y = 1;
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
      let fx = activeEffects[i];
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
    controls.dispose();
    if (renderer.domElement && renderer.domElement.parentNode === container) {
      container.removeChild(renderer.domElement);
    }
    renderer.dispose();
  };
}
