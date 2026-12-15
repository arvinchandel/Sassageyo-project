import * as THREE from 'three';
import gsap from 'gsap';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const mapData = [
  {
    id: 'shiganshina',
    name: 'Shiganshina District',
    wall: 'South Wall Maria',
    status: 'RECOVERED / RUINED',
    casualties: '250,000+',
    color: 0xff0000,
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
    color: 0x00ffff,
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
    color: 0x888888,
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
    color: 0x00ff00,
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
    color: 0xaa00ff,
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
    color: 0x0077ff,
    x: -500,
    z: 250,
    size: 40,
    desc: 'The global superpower across the ocean. Protected by the Warrior unit. Click to intercept their radar.',
  },
  {
    id: 'scout_hq',
    name: 'Scout Regiment HQ',
    wall: 'Interior Wall Rose',
    status: 'OPERATIONAL',
    casualties: 'High Turnover',
    color: 0x00ff00,
    x: -40,
    z: 80,
    size: 2,
    desc: "A repurposed old castle serving as headquarters for the Survey Corps. Contains ODM maintenance facilities and Levi Squad's barracks.",
  },
  {
    id: 'basement',
    name: "Eren's Basement",
    wall: 'Shiganshina Underground',
    status: 'DECRYPTED',
    casualties: 'N/A',
    color: 0xffff00,
    x: -12,
    z: 155,
    size: 2,
    desc: 'Hidden beneath the ruins of the Yeager family home. Holds three journals revealing the truth of the world and the existence of Marley.',
  },
  {
    id: 'execution_platform',
    name: 'The Execution Platform',
    wall: 'Exterior Wall Maria (South)',
    status: 'RUINED / ABANDONED',
    casualties: 'Thousands of Eldians',
    color: 0xff4400,
    x: 0,
    z: 240,
    size: 2,
    desc: 'The grim shoreline cliff where Marleyan authorities converted political dissidents and restorationists into Pure Titans.',
  },
  {
    id: 'historias_farm',
    name: "Historia's Orphanage Farm",
    wall: 'Wall Rose Sector',
    status: 'ACTIVE / PEACEFUL',
    casualties: 'None',
    color: 0x44ff88,
    x: 50,
    z: 90,
    size: 2,
    desc: 'A quiet agricultural sanctuary managed by Queen Historia Reiss, providing shelter and care for impoverished orphans.',
  },
];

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
        osc.frequency.setValueAtTime(900, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(1200, audioCtx.currentTime + 0.04);
        gain.gain.setValueAtTime(0.015, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.04);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.04);
      } else if (type === 'click') {
        osc.frequency.setValueAtTime(400, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(200, audioCtx.currentTime + 0.08);
        gain.gain.setValueAtTime(0.04, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.08);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.08);
      } else if (type === 'defcon') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(520, audioCtx.currentTime);
        osc.frequency.setValueAtTime(780, audioCtx.currentTime + 0.1);
        gain.gain.setValueAtTime(0.06, audioCtx.currentTime);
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
  scene.fog = new THREE.FogExp2(0x050505, 0.002);

  const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 1, 1500);
  camera.position.set(0, 350, 450);
  camera.lookAt(0, 0, 0);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(window.devicePixelRatio);
  container.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.05;
  controls.maxPolarAngle = Math.PI / 2 - 0.1;
  controls.minDistance = 50;
  controls.maxDistance = 800;

  const gridHelper = new THREE.GridHelper(1000, 50, 0x5a0000, 0x2a0000);
  gridHelper.position.y = -2;
  scene.add(gridHelper);

  const mountainsGroup = new THREE.Group();
  scene.add(mountainsGroup);
  const mountainPositions = [
    { x: -220, z: -100 },
    { x: -260, z: -50 },
    { x: -240, z: 50 },
    { x: -180, z: -200 },
    { x: -100, z: -240 },
    { x: 0, z: -250 },
    { x: 180, z: -180 },
    { x: 230, z: -100 },
  ];
  mountainPositions.forEach((pos) => {
    const cluster = new THREE.Group();
    const peakCount = 2 + Math.floor(Math.random() * 2);
    for (let p = 0; p < peakCount; p++) {
      const height = 40 + Math.random() * 45;
      const radius = 16 + Math.random() * 12;
      const mtGeo = new THREE.ConeGeometry(radius, height, 4);
      const mtMat = new THREE.MeshBasicMaterial({ color: 0x661111, wireframe: true, transparent: true, opacity: 0.4 });
      const mountain = new THREE.Mesh(mtGeo, mtMat);
      mountain.position.set((p - peakCount / 2) * 12, height / 2 - 2, (Math.random() - 0.5) * 12);
      cluster.add(mountain);
    }
    cluster.position.set(pos.x, 0, pos.z);
    mountainsGroup.add(cluster);
  });

  const riverPoints = [
    new THREE.Vector3(0, -1.2, -190),
    new THREE.Vector3(12, -1.2, -90),
    new THREE.Vector3(-15, -1.2, 0),
    new THREE.Vector3(10, -1.2, 90),
    new THREE.Vector3(0, -1.2, 150),
  ];
  const riverCurve = new THREE.CatmullRomCurve3(riverPoints);
  const riverGeo = new THREE.TubeGeometry(riverCurve, 120, 3.2, 10, false);
  const riverMat = new THREE.MeshBasicMaterial({ color: 0x00ffff, transparent: true, opacity: 0.65 });
  const riverMesh = new THREE.Mesh(riverGeo, riverMat);
  scene.add(riverMesh);

  const radarGeo = new THREE.CircleGeometry(400, 64);
  const radarMat = new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color(0x00ffff) }, time: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 color; uniform float time; varying vec2 vUv;
      void main() {
        vec2 uv = vUv - vec2(0.5); float angle = atan(uv.y, uv.x);
        float normalizedAngle = (angle + 3.14159) / (2.0 * 3.14159);
        float sweep = fract(normalizedAngle - time);
        float opacity = smoothstep(0.0, 0.25, sweep) * (1.0 - smoothstep(0.24, 0.25, sweep));
        opacity *= smoothstep(0.5, 0.45, length(uv));
        gl_FragColor = vec4(color, opacity * 0.4);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const radarMesh = new THREE.Mesh(radarGeo, radarMat);
  radarMesh.rotation.x = -Math.PI / 2;
  radarMesh.position.y = -1.5;
  scene.add(radarMesh);

  const wallRadii = [150, 110, 70];
  wallRadii.forEach((radius) => {
    const wall = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, 15, 64, 2, true),
      new THREE.MeshBasicMaterial({ color: 0x8b0000, wireframe: true, transparent: true, opacity: 0.6, side: THREE.DoubleSide })
    );
    wall.position.y = 7.5;
    scene.add(wall);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(radius - 0.5, radius + 0.5, 64),
      new THREE.MeshBasicMaterial({ color: 0xff1a1a, side: THREE.DoubleSide, transparent: true, opacity: 0.8 })
    );
    ring.rotation.x = -Math.PI / 2;
    scene.add(ring);
  });

  const capital = new THREE.Mesh(
    new THREE.CylinderGeometry(5, 10, 20, 8),
    new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.8 })
  );
  capital.position.y = 10;
  scene.add(capital);

  const labelsContainer = q('labels-container');
  labelsContainer.innerHTML = '';
  const mapLabels = [];
  function create3DLabel(text, position, className) {
    const el = document.createElement('div');
    el.className = `map-label ${className}`;
    el.innerHTML = text;
    labelsContainer.appendChild(el);
    mapLabels.push({ el, pos: position });
  }

  create3DLabel('NORTH [SECTOR 01]', new THREE.Vector3(0, 0, -395), 'text-gray-500 text-xl font-bold tracking-widest');
  create3DLabel('SOUTH [SECTOR 04]', new THREE.Vector3(0, 0, 395), 'text-gray-500 text-xl font-bold tracking-widest');
  create3DLabel('EAST [SECTOR 02]', new THREE.Vector3(395, 0, 0), 'text-gray-500 text-xl font-bold tracking-widest');
  create3DLabel('WEST [SECTOR 03]', new THREE.Vector3(-395, 0, 0), 'text-gray-500 text-xl font-bold tracking-widest');
  create3DLabel('WALL MARIA', new THREE.Vector3(150, 15, 0), 'text-[var(--radar-red)] text-sm tracking-widest opacity-80');
  create3DLabel('WALL ROSE', new THREE.Vector3(110, 15, 0), 'text-[var(--hud-cyan)] text-sm tracking-widest opacity-80');
  create3DLabel('WALL SINA', new THREE.Vector3(70, 15, 0), 'text-yellow-500 text-sm tracking-widest opacity-80');

  const citiesGroup = new THREE.Group();
  scene.add(citiesGroup);
  function createCityCluster(x, z, radius, buildingCount) {
    const cityCluster = new THREE.Group();
    const boxGeo = new THREE.BoxGeometry(1.5, 1, 1.5);
    boxGeo.translate(0, 0.5, 0);
    const boxMat = new THREE.MeshBasicMaterial({ color: 0x666666, wireframe: true, transparent: true, opacity: 0.5 });
    for (let i = 0; i < buildingCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * radius;
      const height = 1 + Math.random() * 4;
      const building = new THREE.Mesh(boxGeo, boxMat);
      building.position.set(x + Math.cos(angle) * r, 0, z + Math.sin(angle) * r);
      building.scale.y = height;
      cityCluster.add(building);
    }
    citiesGroup.add(cityCluster);
  }
  createCityCluster(0, 150, 15, 60);
  createCityCluster(0, 110, 20, 80);
  createCityCluster(70, 0, 18, 70);
  createCityCluster(0, 0, 30, 200);

  const animatedTrees = [];
  function createEcologyZone(x, z, radius) {
    const treeGeo = new THREE.OctahedronGeometry(3, 0);
    const treeMat = new THREE.MeshBasicMaterial({ color: 0x00ff00, wireframe: true, transparent: true, opacity: 0.9 });
    for (let i = 0; i < 12; i++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = Math.random() * radius * 0.5 + radius * 0.3;
      const tree = new THREE.Mesh(treeGeo, treeMat);
      tree.position.set(x + Math.cos(angle) * dist, 4 + Math.random() * 2, z + Math.sin(angle) * dist);
      scene.add(tree);
      animatedTrees.push(tree);
    }
  }
  createEcologyZone(-120, 180, 45);
  createEcologyZone(160, -100, 35);

  const odmTrailsGroup = new THREE.Group();
  scene.add(odmTrailsGroup);
  const odmOrbs = [];
  function createOdmTrail(startVec, endVec) {
    const mid = startVec.clone().lerp(endVec, 0.5);
    mid.y += 25;
    const curve = new THREE.QuadraticBezierCurve3(startVec, mid, endVec);
    const tubeGeo = new THREE.TubeGeometry(curve, 30, 0.4, 6, false);
    const tubeMat = new THREE.MeshBasicMaterial({ color: 0x00ff66, transparent: true, opacity: 0.4 });
    odmTrailsGroup.add(new THREE.Mesh(tubeGeo, tubeMat));

    const orb = new THREE.Mesh(new THREE.SphereGeometry(1.2, 8, 8), new THREE.MeshBasicMaterial({ color: 0x00ffaa }));
    odmTrailsGroup.add(orb);
    odmOrbs.push({ curve, orb, progress: Math.random(), speed: 0.005 + Math.random() * 0.004 });
  }
  createOdmTrail(new THREE.Vector3(-40, 10, 80), new THREE.Vector3(-120, 10, 180));
  createOdmTrail(new THREE.Vector3(-120, 10, 180), new THREE.Vector3(0, 10, 150));

  const titanSwarms = new THREE.Group();
  scene.add(titanSwarms);
  const titanSwarmsList = [];
  function createTitanSwarm(startX, startZ, count, speed) {
    const swarmGroup = new THREE.Group();
    swarmGroup.position.set(startX, 0, startZ);
    const titanGeo = new THREE.TetrahedronGeometry(3, 0);
    const titanMat = new THREE.MeshBasicMaterial({ color: 0xff0000, wireframe: true, transparent: true, opacity: 0.9 });
    for (let i = 0; i < count; i++) {
      const titan = new THREE.Mesh(titanGeo, titanMat);
      titan.position.set((Math.random() - 0.5) * 40, 3, (Math.random() - 0.5) * 40);
      swarmGroup.add(titan);
    }
    titanSwarms.add(swarmGroup);
    titanSwarmsList.push({ group: swarmGroup, speed });
  }
  createTitanSwarm(0, 350, 15, 0.05);
  createTitanSwarm(-100, 300, 8, 0.03);
  createTitanSwarm(150, 320, 20, 0.06);

  const supplyRoutes = new THREE.Group();
  scene.add(supplyRoutes);
  const supplyRoutesList = [];
  function createSupplyLine(startData, endData, hexColor) {
    const start = new THREE.Vector3(startData.x, 10, startData.z);
    const end = new THREE.Vector3(endData.x, 10, endData.z);
    const mid = start.clone().lerp(end, 0.5);
    mid.y += 40;
    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    const points = curve.getPoints(50);
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(points),
      new THREE.LineBasicMaterial({ color: hexColor, transparent: true, opacity: 0.4 })
    );
    supplyRoutes.add(line);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(1.5, 8, 8), new THREE.MeshBasicMaterial({ color: hexColor, transparent: true, opacity: 0.9 }));
    supplyRoutes.add(orb);
    supplyRoutesList.push({ curve, orb, progress: Math.random(), speed: 0.002 + Math.random() * 0.003 });
  }
  createSupplyLine(mapData[0], mapData[1], 0x00ffff);
  createSupplyLine(mapData[1], mapData[2], 0xffaa00);

  const artillerySparksGroup = new THREE.Group();
  scene.add(artillerySparksGroup);
  const sparkCount = 30;
  const sparkPos = new Float32Array(sparkCount * 3);
  const sparkVel = [];
  for (let i = 0; i < sparkCount; i++) {
    sparkPos[i * 3] = 0;
    sparkPos[i * 3 + 1] = -100;
    sparkPos[i * 3 + 2] = 0;
    sparkVel.push(new THREE.Vector3());
  }
  const sparks = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(sparkPos, 3)),
    new THREE.PointsMaterial({ color: 0xffaa00, size: 3, transparent: true, opacity: 1.0 })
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
      pos[sIdx * 3 + 1] = 15;
      pos[sIdx * 3 + 2] = startZ;
      sparkVel[sIdx].set(Math.cos(angle) * (3 + Math.random() * 2), Math.random() * 2, Math.sin(angle) * (3 + Math.random() * 2));
    }
  }, 1500);

  const embersGroup = new THREE.Group();
  scene.add(embersGroup);
  const embersCount = 800;
  const embersPos = new Float32Array(embersCount * 3);
  for (let i = 0; i < embersCount * 3; i += 3) {
    embersPos[i] = (Math.random() - 0.5) * 800;
    embersPos[i + 1] = Math.random() * 200;
    embersPos[i + 2] = (Math.random() - 0.5) * 800;
  }
  const embersMesh = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(embersPos, 3)),
    new THREE.PointsMaterial({ size: 1.5, color: 0xff5500, transparent: true, opacity: 0.6 })
  );
  embersGroup.add(embersMesh);

  const nodes = [];
  const nodeGroup = new THREE.Group();
  scene.add(nodeGroup);
  mapData.forEach((data) => {
    const core = new THREE.Mesh(new THREE.SphereGeometry(data.size > 2 ? 3 : 1.5, 16, 16), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(data.size, 8, 8),
      new THREE.MeshBasicMaterial({ color: data.color, wireframe: true, transparent: true, opacity: 0.8 })
    );
    const node = new THREE.Group();
    node.add(core);
    node.add(shell);
    node.position.set(data.x, 10, data.z);
    node.userData = data;
    const hitBox = new THREE.Mesh(new THREE.SphereGeometry(data.id === 'marley' ? 60 : 15, 8, 8), new THREE.MeshBasicMaterial({ visible: false }));
    hitBox.userData = data;
    node.add(hitBox);
    nodeGroup.add(node);
    nodes.push(node);
    create3DLabel(`[ ${data.name.toUpperCase()} ]`, new THREE.Vector3(data.x, -10, data.z), 'text-white text-xs opacity-70 tracking-widest');
  });

  const tRadar = q('toggle-radar');
  const tTitans = q('toggle-titans');
  const tWeather = q('toggle-weather');
  const tCities = q('toggle-cities');
  const tMountains = q('toggle-mountains');
  const tOdm = q('toggle-odm');
  const tArtillery = q('toggle-artillery');

  const onRadarChange = (e) => (radarMesh.visible = e.target.checked);
  const onTitansChange = (e) => (titanSwarms.visible = e.target.checked);
  const onWeatherChange = (e) => (embersGroup.visible = e.target.checked);
  const onCitiesChange = (e) => (citiesGroup.visible = e.target.checked);
  const onMountainsChange = (e) => (mountainsGroup.visible = e.target.checked);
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
    if (isDefcon1) {
      defconBtn.textContent = '[ DEFCON 1 // ACTIVE ]';
      defconBtn.classList.add('active');
      crtOverlay.classList.add('defcon');
      mainTitle.style.color = '#ff0000';
      scene.fog.color.setHex(0x1a0000);
    } else {
      defconBtn.textContent = '[ DEFCON 1 // NORMAL ]';
      defconBtn.classList.remove('active');
      crtOverlay.classList.remove('defcon');
      mainTitle.style.color = '#ff1a1a';
      scene.fog.color.setHex(0x050505);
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
    reticle.style.left = event.clientX + 'px';
    reticle.style.top = event.clientY + 'px';
    raycaster.setFromCamera(mouse, camera);
    const intersects = raycaster.intersectObjects(nodeGroup.children, true);
    if (intersects.length > 0) {
      const object = intersects[0].object.parent;
      if (hoveredNode !== object) {
        hoveredNode = object;
        document.body.style.cursor = 'crosshair';
        reticle.classList.add('active');
        playSound('hover');
        gsap.to(hoveredNode.scale, { x: 1.5, y: 1.5, z: 1.5, duration: 0.3, ease: 'back.out(1.7)' });
      }
    } else if (hoveredNode) {
      gsap.to(hoveredNode.scale, { x: 1, y: 1, z: 1, duration: 0.3 });
      hoveredNode = null;
      document.body.style.cursor = 'default';
      reticle.classList.remove('active');
    }
  }

  function onMouseClick(event) {
    if (event.target.tagName === 'BUTTON' || event.target.tagName === 'A' || event.target.tagName === 'INPUT') return;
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
          y: selectedNode.position.y + 20,
          z: selectedNode.position.z + 40,
          duration: 1.5,
          ease: 'power3.in',
        });
        gsap.to(controls.target, {
          x: selectedNode.position.x,
          y: selectedNode.position.y,
          z: selectedNode.position.z,
          duration: 1.5,
          ease: 'power3.in',
          onComplete: () => {
            navigate('/marley-map');
          },
        });
        return;
      }
      openHUD(data);
      focusCamera(selectedNode.position);
    }
  }

  function focusCamera(targetPos) {
    gsap.to(camera.position, { x: targetPos.x + 30, y: targetPos.y + 40, z: targetPos.z + 50, duration: 1.5, ease: 'power3.inOut' });
    gsap.to(controls.target, { x: targetPos.x, y: targetPos.y, z: targetPos.z, duration: 1.5, ease: 'power3.inOut', onUpdate: () => controls.update() });
  }

  function typeWriter(text, element, speed = 20) {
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
      statusEl.className = 'bg-gray-600 text-white px-2 py-1 text-xs font-bold tracking-widest uppercase';
    } else if (
      data.status.includes('RECOVERED') ||
      data.status.includes('SECURE') ||
      data.status.includes('OPERATIONAL') ||
      data.status.includes('ACTIVE')
    ) {
      statusEl.className = 'bg-green-600 text-black px-2 py-1 text-xs font-bold tracking-widest uppercase';
    } else {
      statusEl.className = 'bg-[var(--radar-red)] text-black px-2 py-1 text-xs font-bold tracking-widest uppercase';
    }
    q('hud-wall').textContent = data.wall;
    q('hud-cas').textContent = data.casualties;
    panel.classList.add('active');
    typeWriter(data.desc, hudDesc);
  }

  const closePanelBtn = q('close-panel');
  const onClosePanel = () => {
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

    const sweepSpeed = isDefcon1 ? 1.5 : 0.5;
    radarMat.uniforms.time.value = elapsedTime * sweepSpeed;
    nodeGroup.rotation.y = Math.sin(elapsedTime * 0.1) * 0.05;

    riverMat.opacity = 0.5 + Math.sin(elapsedTime * 3) * 0.2;

    nodes.forEach((node) => {
      const shell = node.children[1];
      shell.rotation.y += 0.01;
      shell.rotation.x += 0.01;
      if (hoveredNode !== node && selectedNode !== node) {
        const scale = 1 + Math.sin(elapsedTime * 3 + node.position.x) * 0.1;
        node.scale.set(scale, scale, scale);
      }
    });

    if (titanSwarms.visible) {
      titanSwarmsList.forEach((swarm) => {
        const spd = isDefcon1 ? swarm.speed * 2 : swarm.speed;
        swarm.group.position.z -= spd;
        if (swarm.group.position.z < 160) swarm.group.position.z = 350 + Math.random() * 50;
        swarm.group.children.forEach((titan, index) => {
          titan.position.y = 3 + Math.sin(elapsedTime * 3 + index) * 2;
          titan.rotation.y += 0.02;
        });
      });
    }

    animatedTrees.forEach((tree, index) => {
      tree.rotation.y += 0.005 + index * 0.0001;
      tree.position.y = 4 + Math.sin(elapsedTime * 2 + index) * 0.5;
    });
    supplyRoutesList.forEach((route) => {
      route.progress += route.speed;
      if (route.progress > 1) route.progress = 0;
      route.orb.position.copy(route.curve.getPointAt(route.progress));
    });

    odmOrbs.forEach((trail) => {
      trail.progress += trail.speed;
      if (trail.progress > 1) trail.progress = 0;
      trail.orb.position.copy(trail.curve.getPointAt(trail.progress));
    });

    if (embersGroup.visible) {
      const ePos = embersMesh.geometry.attributes.position.array;
      for (let i = 0; i < embersCount; i++) {
        ePos[i * 3 + 1] += isDefcon1 ? 1.2 : 0.5;
        ePos[i * 3] += Math.sin(elapsedTime + i) * 0.2;
        if (ePos[i * 3 + 1] > 200) ePos[i * 3 + 1] = 0;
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
          sparkVel[i].y -= 0.08;
          if (sPos[i * 3 + 1] < 0) sPos[i * 3 + 1] = -100;
        }
      }
      sparks.geometry.attributes.position.needsUpdate = true;
    }

    mapLabels.forEach((label) => {
      tempV.copy(label.pos);
      tempV.project(camera);
      if (tempV.z > 1) label.el.style.opacity = 0;
      else {
        const x = (tempV.x * 0.5 + 0.5) * window.innerWidth;
        const y = (tempV.y * -0.5 + 0.5) * window.innerHeight;
        label.el.style.transform = `translate(-50%, -50%) translate(${x}px, ${y}px)`;
        label.el.style.opacity = 1;
      }
    });
    renderer.render(scene, camera);
  }
  animate();

  return () => {
    if (animId) cancelAnimationFrame(animId);
    intervals.forEach((id) => clearInterval(id));
    gsap.killTweensOf(camera.position);
    gsap.killTweensOf(controls.target);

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
