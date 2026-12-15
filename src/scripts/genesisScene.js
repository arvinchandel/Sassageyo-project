import * as THREE from 'three';
import gsap from 'gsap';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';

const memoryData = {
  origin: {
    title: 'The Origin',
    subtitle: 'Year 0 // The Anomaly',
    desc: "A young slave girl, hunted by dogs, falls into the depths of a subterranean anomaly. There, she makes contact with the source of all living matter. She does not die; instead, she becomes the first Titan, cursed to serve the King's bloodline forever.",
  },
  empire: {
    title: 'The Empire',
    subtitle: 'Year 1 - 1000 // Eldian Conquest',
    desc: 'Using the power of the Nine Titans, the Eldian Empire conquers the globe. They build roads and bridges, but also enact centuries of brutal ethnic cleansing against the Marleyans and other nations. The world learns to fear the Subjects of Ymir.',
  },
  vow: {
    title: 'The Vow',
    subtitle: 'Year 145th King // The Retreat',
    desc: "King Karl Fritz, burdened by the immense guilt of his ancestors' sins, conspires to collapse his own empire. He retreats with his people to Paradis Island, using millions of Colossal Titans to build three massive walls. He makes a pacifist vow: if attacked, Eldia will accept its extermination.",
  },
  attack: {
    title: 'The Attack',
    subtitle: 'Year 845 // The Breach',
    desc: 'Marley, seeking the resources of Paradis Island and the power of the Founding Titan, sends four child warriors to breach the walls. The Colossal Titan kicks down the gate of Shiganshina, ending a century of false peace and igniting the final war for survival.',
  },
};

export function initGenesisScene(rootEl, navigate) {
  const q = (id) => rootEl.querySelector(`#${id}`);
  const timeouts = [];
  const addTimeout = (fn, ms) => {
    const id = setTimeout(fn, ms);
    timeouts.push(id);
    return id;
  };

  let isIntroPlaying = true;
  let isInMemory = false;
  let isOverrideActive = false;
  let t = 0;

  // --- WEB AUDIO API ---
  let audioCtx, windGain, humGain, humOsc;
  function initAudio() {
    if (audioCtx) return;
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();

    const bufferSize = audioCtx.sampleRate * 2;
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

    const noiseSource = audioCtx.createBufferSource();
    noiseSource.buffer = buffer;
    noiseSource.loop = true;

    const lowpass = audioCtx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 350;

    windGain = audioCtx.createGain();
    windGain.gain.value = 0.12;

    noiseSource.connect(lowpass).connect(windGain).connect(audioCtx.destination);
    noiseSource.start();

    humOsc = audioCtx.createOscillator();
    humOsc.type = 'sine';
    humOsc.frequency.value = 40;

    humGain = audioCtx.createGain();
    humGain.gain.value = 0.05;

    humOsc.connect(humGain).connect(audioCtx.destination);
    humOsc.start();
  }

  // --- THREE.JS SETUP ---
  const container = q('canvas-container');
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x010306, 0.0025);

  const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 1, 4000);
  camera.position.set(30, 5, 55);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.6;
  renderer.shadowMap.enabled = true;
  container.appendChild(renderer.domElement);

  const ambientLight = new THREE.AmbientLight(0x1a2030, 1.2);
  scene.add(ambientLight);

  const treeLight = new THREE.PointLight(0xcceeff, 1.5, 3000);
  treeLight.position.set(0, 500, 0);
  treeLight.castShadow = true;
  scene.add(treeLight);

  const renderScene = new RenderPass(scene, camera);
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 1.5, 0.5, 0.85);
  const bokehPass = new BokehPass(scene, camera, {
    focus: 250.0,
    aperture: 0.000015,
    maxblur: 0.01,
    width: window.innerWidth,
    height: window.innerHeight,
  });

  const composer = new EffectComposer(renderer);
  composer.addPass(renderScene);
  composer.addPass(bloomPass);
  composer.addPass(bokehPass);

  // 1. Procedural Sand Texture
  const canvasTex = document.createElement('canvas');
  canvasTex.width = 512;
  canvasTex.height = 512;
  const ctx = canvasTex.getContext('2d');
  const imgData = ctx.createImageData(512, 512);
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      let wave = Math.sin(y * 0.1) * 0.5 + 0.5;
      let noise = Math.random() * 0.4;
      let val = (wave * 0.3 + noise * 0.7) * 255;
      let idx = (y * 512 + x) * 4;
      imgData.data[idx] = imgData.data[idx + 1] = imgData.data[idx + 2] = val;
      imgData.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(imgData, 0, 0);
  const sandTex = new THREE.CanvasTexture(canvasTex);
  sandTex.wrapS = THREE.RepeatWrapping;
  sandTex.wrapT = THREE.RepeatWrapping;
  sandTex.repeat.set(100, 100);

  const sandMat = new THREE.MeshStandardMaterial({ color: 0x9a9588, roughness: 1.0, metalness: 0.0, bumpMap: sandTex, bumpScale: 0.5 });

  // The Desert Floor
  const sandGeo = new THREE.PlaneGeometry(4000, 4000, 300, 300);
  sandGeo.rotateX(-Math.PI / 2);
  const sPos = sandGeo.attributes.position.array;
  for (let i = 0; i < sPos.length; i += 3) {
    const x = sPos[i];
    const z = sPos[i + 2];
    let y = Math.sin(x * 0.003) * Math.cos(z * 0.003) * 50;
    y += Math.sin(x * 0.015 + z * 0.01) * 15;
    y += Math.sin(x * 0.05 - z * 0.05) * 2;
    sPos[i + 1] = y;
  }
  sandGeo.computeVertexNormals();
  const sand = new THREE.Mesh(sandGeo, sandMat);
  sand.receiveShadow = true;
  scene.add(sand);

  // Dynamic Post-Rumbling Ash Blizzard
  const ashGeo = new THREE.BufferGeometry();
  const ashCount = 6000;
  const ashPos = new Float32Array(ashCount * 3);
  const ashColor = new Float32Array(ashCount * 3);
  for (let i = 0; i < ashCount; i++) {
    ashPos[i * 3] = (Math.random() - 0.5) * 3000;
    ashPos[i * 3 + 1] = Math.random() * 1500;
    ashPos[i * 3 + 2] = (Math.random() - 0.5) * 3000;
    let isEmber = Math.random() > 0.8;
    let c = new THREE.Color(isEmber ? 0xff4400 : 0x111111);
    ashColor[i * 3] = c.r;
    ashColor[i * 3 + 1] = c.g;
    ashColor[i * 3 + 2] = c.b;
  }
  ashGeo.setAttribute('position', new THREE.BufferAttribute(ashPos, 3));
  ashGeo.setAttribute('color', new THREE.BufferAttribute(ashColor, 3));
  const ashMat = new THREE.PointsMaterial({ size: 3.5, vertexColors: true, transparent: true, opacity: 0, depthWrite: false });
  const ashSystem = new THREE.Points(ashGeo, ashMat);
  scene.add(ashSystem);

  // Cosmic Starfield
  const starsGeo = new THREE.BufferGeometry();
  const starsCount = 5000;
  const starPos = new Float32Array(starsCount * 3);
  for (let i = 0; i < starsCount * 3; i += 3) {
    starPos[i] = (Math.random() - 0.5) * 4000;
    starPos[i + 1] = 200 + Math.random() * 2000;
    starPos[i + 2] = (Math.random() - 0.5) * 4000;
  }
  starsGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starsMat = new THREE.PointsMaterial({ color: 0xffffff, size: 2.0, transparent: true, opacity: 0.8 });
  const stars = new THREE.Points(starsGeo, starsMat);
  scene.add(stars);

  // Phantom Shifters in the Fog
  const phantomEyeMat = new THREE.MeshBasicMaterial({ color: 0xff3300, transparent: true, opacity: 0, fog: false });
  const phantoms = [];
  for (let i = 0; i < 6; i++) {
    let angle = (i / 6) * Math.PI * 2 + Math.PI / 6;
    let dist = 1200;
    let sx = Math.cos(angle) * dist;
    let sz = Math.sin(angle) * dist;
    let sy = Math.sin(sx * 0.003) * Math.cos(sz * 0.003) * 50 + 50;

    let phantom = new THREE.Group();
    let body = new THREE.Mesh(
      new THREE.CylinderGeometry(15, 30, 250, 8),
      new THREE.MeshBasicMaterial({ color: 0x010306, fog: false, transparent: true, opacity: 0.4 })
    );
    phantom.add(body);

    let eyes = new THREE.Mesh(new THREE.BoxGeometry(12, 3, 3), phantomEyeMat);
    eyes.position.set(0, 100, 15);
    phantom.add(eyes);

    phantom.position.set(sx, sy, sz);
    phantom.lookAt(0, sy, 0);
    scene.add(phantom);
    phantoms.push(phantom);
  }

  // The Footprints of the Brothers
  const printGeo = new THREE.PlaneGeometry(1.5, 2.5);
  printGeo.rotateX(-Math.PI / 2);
  const brothersPath = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-250, 0, 300),
    new THREE.Vector3(-100, 0, 150),
    new THREE.Vector3(20, 0, 20)
  );
  const footMatEren = new THREE.MeshBasicMaterial({ color: 0x4a4740, transparent: true, opacity: 0.7, depthWrite: false });
  const footMatZeke = new THREE.MeshBasicMaterial({ color: 0x2a2720, transparent: true, opacity: 0.9, depthWrite: false });

  for (let i = 0; i < 50; i++) {
    let pt = brothersPath.getPoint(i / 50);
    let ptNext = brothersPath.getPoint((i + 1) / 50);
    let angle = Math.atan2(ptNext.x - pt.x, ptNext.z - pt.z);
    let groundY = Math.sin(pt.x * 0.003) * Math.cos(pt.z * 0.003) * 50 + Math.sin(pt.x * 0.015 + pt.z * 0.01) * 15;

    let erenPrint = new THREE.Mesh(printGeo, footMatEren);
    erenPrint.position.set(pt.x + Math.cos(angle) * 3, groundY + 0.5, pt.z - Math.sin(angle) * 3);
    erenPrint.rotation.z = angle;
    scene.add(erenPrint);

    let zekePrint = new THREE.Mesh(printGeo, footMatZeke);
    zekePrint.position.set(pt.x - Math.cos(angle) * 3, groundY + 0.5, pt.z + Math.sin(angle) * 3);
    zekePrint.rotation.z = angle;
    scene.add(zekePrint);
  }

  // Floating Glass Memory Shards
  const shardGeo = new THREE.ConeGeometry(2, 6, 3);
  shardGeo.rotateX(Math.PI / 2);
  const shardMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transmission: 0.9,
    opacity: 1,
    metalness: 0.2,
    roughness: 0.1,
    ior: 1.5,
    side: THREE.DoubleSide,
  });

  const shardCount = 150;
  const shardInstanced = new THREE.InstancedMesh(shardGeo, shardMat, shardCount);
  const dummy = new THREE.Object3D();
  const shardData = [];

  for (let i = 0; i < shardCount; i++) {
    const angle = Math.random() * Math.PI * 2;
    const radius = 60 + Math.random() * 250;
    const y = 30 + Math.random() * 200;

    dummy.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    dummy.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
    const scale = 0.5 + Math.random();
    dummy.scale.set(scale, scale, scale);
    dummy.updateMatrix();
    shardInstanced.setMatrixAt(i, dummy.matrix);

    shardData.push({
      x: dummy.position.x,
      y: dummy.position.y,
      z: dummy.position.z,
      rx: dummy.rotation.x,
      ry: dummy.rotation.y,
      rz: dummy.rotation.z,
      speed: 0.002 + Math.random() * 0.005,
      rotSpeed: 0.01 + Math.random() * 0.02,
    });
  }
  scene.add(shardInstanced);

  // The Coordinate (Fibrous Threads of Light)
  const coordinateGroup = new THREE.Group();
  scene.add(coordinateGroup);

  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.08,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const coreTrunk = new THREE.Mesh(new THREE.CylinderGeometry(20, 40, 1500, 32, 1, true), coreMat);
  coreTrunk.position.y = 750;

  const trunkHitbox = new THREE.Mesh(new THREE.CylinderGeometry(45, 60, 500, 16), new THREE.MeshBasicMaterial({ visible: false }));
  trunkHitbox.position.y = 250;
  trunkHitbox.userData = { isTree: true };
  coordinateGroup.add(coreTrunk);
  coordinateGroup.add(trunkHitbox);

  const threadMat = new THREE.MeshBasicMaterial({ color: 0xcceeff, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending });
  const threadThickMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending });

  for (let i = 0; i < 180; i++) {
    const angle = Math.random() * Math.PI * 2;
    const rootRadius = 30 + Math.random() * 180;
    const trunkRadius = 5 + Math.random() * 30;
    const branchRadius = 300 + Math.random() * 1200;

    const points = [
      new THREE.Vector3(Math.cos(angle) * rootRadius, -20, Math.sin(angle) * rootRadius),
      new THREE.Vector3(Math.cos(angle) * trunkRadius, 80 + Math.random() * 50, Math.sin(angle) * trunkRadius),
      new THREE.Vector3(Math.cos(angle) * trunkRadius, 500 + Math.random() * 300, Math.sin(angle) * trunkRadius),
      new THREE.Vector3(Math.cos(angle) * branchRadius, 1200 + Math.random() * 800, Math.sin(angle) * branchRadius),
    ];

    const curve = new THREE.CatmullRomCurve3(points);
    const isThick = Math.random() > 0.85;
    const tubeGeo = new THREE.TubeGeometry(curve, 50, isThick ? 2.5 : 0.8, 8, false);
    const tube = new THREE.Mesh(tubeGeo, isThick ? threadThickMat : threadMat);
    coordinateGroup.add(tube);
  }

  // The Hallucigenia
  const halluGroup = new THREE.Group();
  const halluPoints = [];
  for (let i = 0; i <= 30; i++) {
    let ht = i / 30;
    let angle = ht * Math.PI * 6;
    let radius = 45 - ht * 25;
    let y = -5 + ht * 100;
    halluPoints.push(new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius));
  }
  const halluCurve = new THREE.CatmullRomCurve3(halluPoints);
  const halluGeo = new THREE.TubeGeometry(halluCurve, 128, 4.5, 16, false);
  const halluMat = new THREE.MeshPhysicalMaterial({
    color: 0xcc88ff,
    emissive: 0x330066,
    transmission: 0.8,
    opacity: 0.9,
    transparent: true,
    roughness: 0.1,
    ior: 1.5,
  });
  const hallu = new THREE.Mesh(halluGeo, halluMat);
  halluGroup.add(hallu);

  for (let i = 2; i < 28; i++) {
    let pt = halluCurve.getPoint(i / 30);
    let ptNext = halluCurve.getPoint((i + 0.1) / 30);
    let spine = new THREE.Mesh(new THREE.ConeGeometry(0.8, 18, 5), halluMat);
    spine.position.copy(pt);
    spine.lookAt(ptNext);
    spine.rotateX(Math.PI / 2);
    halluGroup.add(spine);
  }
  scene.add(halluGroup);

  // Memory Orbs
  const orbGroup = new THREE.Group();
  scene.add(orbGroup);
  const labelsContainer = q('labels-container');
  labelsContainer.innerHTML = '';
  const domLabels = [];
  const orbs = [];

  const orbPositions = [
    { x: -50, z: 120, id: 'origin', name: '[ THE ORIGIN ]' },
    { x: -25, z: 60, id: 'empire', name: '[ THE EMPIRE ]' },
    { x: 25, z: 60, id: 'vow', name: '[ THE VOW ]' },
    { x: 50, z: 120, id: 'attack', name: '[ THE ATTACK ]' },
  ];

  const shellMat = new THREE.MeshStandardMaterial({ color: 0x88bbff, transparent: true, opacity: 0.3, roughness: 0.1, metalness: 0.5 });
  const coreOrbMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  orbPositions.forEach((data) => {
    const orbPivot = new THREE.Group();
    const groundY = Math.sin(data.x * 0.003) * Math.cos(data.z * 0.003) * 50 + Math.sin(data.x * 0.015 + data.z * 0.01) * 15;
    orbPivot.position.set(data.x, groundY + 15, data.z);

    const shell = new THREE.Mesh(new THREE.SphereGeometry(6, 32, 32), shellMat);
    const core = new THREE.Mesh(new THREE.SphereGeometry(2, 16, 16), coreOrbMat);

    const hitbox = new THREE.Mesh(new THREE.SphereGeometry(10, 16, 16), new THREE.MeshBasicMaterial({ visible: false }));
    hitbox.userData = { id: data.id, basePosition: new THREE.Vector3(data.x, groundY + 15, data.z) };

    const ringGeo = new THREE.RingGeometry(8, 12, 32);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x88bbff, transparent: true, opacity: 0.4, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(data.x, groundY + 0.5, data.z);
    scene.add(ring);

    const beaconMat = new THREE.MeshBasicMaterial({
      color: 0x88bbff,
      transparent: true,
      opacity: 0.08,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const beacon = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 800, 16, 1, true), beaconMat);
    beacon.position.y = 400;

    orbPivot.add(shell);
    orbPivot.add(core);
    orbPivot.add(hitbox);
    orbPivot.add(beacon);
    orbGroup.add(orbPivot);
    orbs.push({ pivot: orbPivot, ring, shell, beacon, baseY: groundY + 15 });

    const el = document.createElement('div');
    el.className = 'orb-label';
    el.innerHTML = data.name;
    labelsContainer.appendChild(el);
    domLabels.push({ el, pos: new THREE.Vector3(data.x, groundY + 30, data.z) });
  });

  // Ymir's Sand Sculpture
  const faceGroup = new THREE.Group();
  const skullGeo = new THREE.SphereGeometry(12, 32, 32);
  skullGeo.scale(1, 1.3, 1.1);
  const skull = new THREE.Mesh(skullGeo, sandMat);
  const faceX = 45;
  const faceZ = 0;
  const faceY = Math.sin(faceX * 0.003) * Math.cos(faceZ * 0.003) * 50 + Math.sin(faceX * 0.015 + faceZ * 0.01) * 15;
  faceGroup.position.set(faceX, faceY - 5, faceZ - 10);
  faceGroup.rotation.y = -Math.PI / 2;
  faceGroup.add(skull);

  const eyeSocketMat = new THREE.MeshBasicMaterial({ color: 0x111111 });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(2, 8, 8), eyeSocketMat);
  eyeL.position.set(4, 3, 11);
  faceGroup.add(eyeL);
  const eyeR = new THREE.Mesh(new THREE.SphereGeometry(2, 8, 8), eyeSocketMat);
  eyeR.position.set(-4, 3, 11);
  faceGroup.add(eyeR);
  scene.add(faceGroup);

  // Ymir Articulated Model & State Machine
  const ymirGroup = new THREE.Group();
  scene.add(ymirGroup);
  const ymirMat = new THREE.MeshStandardMaterial({ color: 0x111111, transparent: true, opacity: 0.7, roughness: 1.0 });

  const torsoPivot = new THREE.Group();
  torsoPivot.position.y = 8;
  ymirGroup.add(torsoPivot);

  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.5, 8, 8), ymirMat);
  body.position.y = 4;
  torsoPivot.add(body);

  const head = new THREE.Mesh(new THREE.SphereGeometry(1.8, 16, 16), ymirMat);
  head.position.y = 9;
  torsoPivot.add(head);

  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1, 3, 8), new THREE.MeshStandardMaterial({ color: 0x332211, roughness: 0.9 }));
  bucket.position.set(2.5, 4, 2);
  bucket.rotation.z = Math.PI / 8;
  torsoPivot.add(bucket);

  const ymirHitbox = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 20, 8), new THREE.MeshBasicMaterial({ visible: false }));
  ymirHitbox.position.y = 10;
  ymirHitbox.userData = { isYmir: true };
  ymirGroup.add(ymirHitbox);

  ymirGroup.position.set(10, 0, 40);
  let ymirAngle = Math.PI / 2.5;
  let ymirState = 'walking';
  let ymirTimer = 0;
  let hasBuiltThisCycle = false;

  const bucketSandGeo = new THREE.BufferGeometry();
  const bSandCount = 150;
  const bSandPos = new Float32Array(bSandCount * 3);
  const bSandVel = [];
  for (let i = 0; i < bSandCount; i++) {
    bSandPos[i * 3] = 0;
    bSandPos[i * 3 + 1] = -100;
    bSandPos[i * 3 + 2] = 0;
    bSandVel.push({ y: 0, life: 0 });
  }
  bucketSandGeo.setAttribute('position', new THREE.BufferAttribute(bSandPos, 3));
  const bucketSandMat = new THREE.PointsMaterial({ color: 0xffffff, size: 1.5, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending });
  const bucketSand = new THREE.Points(bucketSandGeo, bucketSandMat);
  scene.add(bucketSand);

  const footprints = [];

  const raycaster = new THREE.Raycaster();
  const mouse = new THREE.Vector2();
  const reticle = q('reticle');
  const ymirTooltip = q('ymir-tooltip');
  let hoveredOrb = null;
  let isDragging = false;
  let previousMousePosition = { x: 0, y: 0 };
  let cameraAngleX = 0;
  let cameraAngleY = Math.asin(80 / 250);
  let cameraDistance = 250;
  const targetLookAt = new THREE.Vector3(0, 40, 0);

  let idlePan = gsap.to(camera.position, { z: 65, x: 25, duration: 15, ease: 'none', repeat: -1, yoyo: true });
  const introLookAt = () => {
    if (isIntroPlaying) camera.lookAt(0, 10, 0);
  };
  gsap.ticker.add(introLookAt);

  const onMouseMove = (e) => {
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;

    ymirTooltip.style.left = e.clientX + 15 + 'px';
    ymirTooltip.style.top = e.clientY + 15 + 'px';

    if (isDragging && !isIntroPlaying && !isInMemory) {
      const deltaMove = { x: e.clientX - previousMousePosition.x, y: e.clientY - previousMousePosition.y };
      cameraAngleX -= deltaMove.x * 0.005;
      cameraAngleY -= deltaMove.y * 0.005;
      cameraAngleY = Math.max(0.05, Math.min(Math.PI / 2.2, cameraAngleY));
    }
    previousMousePosition = { x: e.clientX, y: e.clientY };

    if (isIntroPlaying || isInMemory) return;

    raycaster.setFromCamera(mouse, camera);

    const ymirIntersects = raycaster.intersectObject(ymirHitbox);
    if (ymirIntersects.length > 0) {
      document.body.style.cursor = 'help';
      ymirTooltip.style.opacity = 1;
    } else {
      ymirTooltip.style.opacity = 0;

      const intersects = raycaster.intersectObjects([...orbGroup.children, trunkHitbox], true);
      let hitTarget = false;

      if (intersects.length > 0) {
        let object = intersects[0].object;
        while (object && !object.userData.id && !object.userData.isTree) object = object.parent;

        if (object) {
          hitTarget = true;
          document.body.style.cursor = 'pointer';
          reticle.classList.add('active');
          reticle.style.left = e.clientX + 'px';
          reticle.style.top = e.clientY + 'px';

          if (object.userData.id) {
            reticle.classList.remove('override');
            if (hoveredOrb !== object) {
              hoveredOrb = object;
              gsap.to(hoveredOrb.scale, { x: 1.3, y: 1.3, z: 1.3, duration: 0.3 });
            }
          } else if (object.userData.isTree) {
            reticle.classList.add('override');
          }
        }
      }

      if (!hitTarget) {
        if (hoveredOrb) {
          gsap.to(hoveredOrb.scale, { x: 1, y: 1, z: 1, duration: 0.3 });
          hoveredOrb = null;
        }
        document.body.style.cursor = 'default';
        reticle.classList.remove('active', 'override');
      }
    }
  };

  const onMouseDown = () => {
    isDragging = true;
  };
  const onMouseUp = () => {
    isDragging = false;
  };
  const onWheel = (e) => {
    if (!isIntroPlaying && !isInMemory) {
      cameraDistance += e.deltaY * 0.5;
      cameraDistance = Math.max(100, Math.min(800, cameraDistance));
    }
  };

  const onClick = () => {
    if (isIntroPlaying || isInMemory) return;

    raycaster.setFromCamera(mouse, camera);
    const intersects = raycaster.intersectObjects([...orbGroup.children, trunkHitbox], true);

    if (intersects.length > 0) {
      let object = intersects[0].object;
      while (object && !object.userData.id && !object.userData.isTree) object = object.parent;

      if (object && object.userData.isTree && !isOverrideActive) {
        isOverrideActive = true;

        if (audioCtx) {
          const dropOsc = audioCtx.createOscillator();
          dropOsc.type = 'sawtooth';
          dropOsc.frequency.setValueAtTime(150, audioCtx.currentTime);
          dropOsc.frequency.exponentialRampToValueAtTime(20, audioCtx.currentTime + 1.5);
          const dropGain = audioCtx.createGain();
          dropGain.gain.setValueAtTime(0.8, audioCtx.currentTime);
          dropGain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 3);
          dropOsc.connect(dropGain).connect(audioCtx.destination);
          dropOsc.start();
          dropOsc.stop(audioCtx.currentTime + 3);

          humOsc.frequency.linearRampToValueAtTime(80, audioCtx.currentTime + 2);
          humGain.gain.linearRampToValueAtTime(0.4, audioCtx.currentTime + 2);
        }

        gsap.to(scene.fog.color, { r: 0.1, g: 0, b: 0, duration: 4 });
        gsap.to(ambientLight.color, { r: 1, g: 0.2, b: 0.2, duration: 4 });
        gsap.to(treeLight.color, { r: 1, g: 0.2, b: 0, duration: 4 });

        threadMat.color.setHex(0xff3300);
        threadThickMat.color.setHex(0xffaa00);
        coreMat.color.setHex(0xff0000);
        coreMat.opacity = 0.1;

        gsap.to(halluMat.emissive, { r: 1, g: 0, b: 0, duration: 4 });
        gsap.to(halluMat.color, { r: 1, g: 1, b: 1, duration: 4 });
        gsap.to(phantomEyeMat, { opacity: 1, duration: 4 });
        gsap.to(starsMat, { opacity: 0, duration: 4 });
        gsap.to(ashMat, { opacity: 1, duration: 4 });
        gsap.to(shardMat, { opacity: 0, duration: 2 });

        shardData.forEach((d) => {
          d.speed *= 10;
          d.rotSpeed *= 10;
        });

        orbs.forEach((orb) => {
          gsap.to(orb.shell.material.color, { r: 1, g: 0.2, b: 0, duration: 2 });
          gsap.to(orb.ring.material.color, { r: 1, g: 0, b: 0, duration: 2 });
          gsap.to(orb.beacon.material.color, { r: 1, g: 0, b: 0, duration: 2 });
        });

        rootEl.querySelectorAll('.orb-label').forEach((lbl) => {
          lbl.style.color = '#ff4444';
          lbl.style.textShadow = '0 0 10px rgba(255,0,0,0.8)';
        });
      } else if (hoveredOrb) {
        isInMemory = true;
        const data = memoryData[hoveredOrb.userData.id];
        q('card-title').textContent = data.title;
        q('card-subtitle').textContent = data.subtitle;
        q('card-desc').textContent = data.desc;

        const uiColor = isOverrideActive ? '#ff4444' : '#88bbff';
        q('card-subtitle').style.color = uiColor;

        q('nav-panel').style.opacity = 0;
        q('labels-container').style.opacity = 0;
        q('btn-home').style.opacity = 0;
        ymirTooltip.style.opacity = 0;
        reticle.classList.remove('active');
        document.body.style.cursor = 'default';

        const targetPos = hoveredOrb.userData.basePosition;

        gsap.to(bokehPass.uniforms.focus, { value: 10.0, duration: 1.5 });
        gsap.to(bokehPass.uniforms.aperture, { value: 0.00005, duration: 1.5 });

        gsap.to(camera.position, {
          x: targetPos.x,
          y: targetPos.y,
          z: targetPos.z + 15,
          duration: 2.0,
          ease: 'power3.inOut',
        });

        addTimeout(() => {
          q('memory-ui').style.opacity = 1;
          q('memory-card').classList.add('active');
        }, 1500);
      }
    }
  };

  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('wheel', onWheel);
  window.addEventListener('click', onClick);

  const closeMemoryBtn = q('close-memory');
  const onCloseMemory = () => {
    q('memory-ui').style.opacity = 0;
    q('memory-card').classList.remove('active');

    gsap.to(bokehPass.uniforms.aperture, { value: 0.000015, duration: 1.5 });

    gsap.to(camera.position, {
      x: Math.sin(cameraAngleX) * Math.cos(cameraAngleY) * cameraDistance,
      y: Math.sin(cameraAngleY) * cameraDistance,
      z: Math.cos(cameraAngleX) * Math.cos(cameraAngleY) * cameraDistance,
      duration: 2.0,
      ease: 'power3.inOut',
      onUpdate: () => {
        bokehPass.uniforms.focus.value = camera.position.distanceTo(targetLookAt);
      },
      onComplete: () => {
        isInMemory = false;
        q('nav-panel').style.opacity = 1;
        q('labels-container').style.opacity = 1;
        q('btn-home').style.opacity = 1;
      },
    });
  };
  closeMemoryBtn.addEventListener('click', onCloseMemory);

  // Intro & Outro Logic
  addTimeout(() => {
    gsap.to(q('intro-p1'), { opacity: 1, y: 0, duration: 2 });
    addTimeout(() => {
      q('intro-p2').style.display = 'block';
      gsap.to(q('intro-p2'), { opacity: 1, y: 0, duration: 2 });
    }, 3000);
    addTimeout(() => {
      gsap.to(q('btn-begin'), { opacity: 1, duration: 1 });
    }, 6000);
  }, 1000);

  const btnBegin = q('btn-begin');
  const onBegin = () => {
    idlePan.kill();
    gsap.ticker.remove(introLookAt);
    initAudio();

    q('intro-screen').style.opacity = 0;
    q('bar-top').classList.add('open');
    q('bar-bottom').classList.add('open');
    addTimeout(() => {
      q('intro-screen').style.display = 'none';
    }, 2000);

    gsap.to(camera.position, {
      x: 80,
      y: 20,
      z: 150,
      duration: 3.5,
      ease: 'power2.inOut',
      onUpdate: () => {
        camera.lookAt(targetLookAt);
        bokehPass.uniforms.focus.value = camera.position.distanceTo(targetLookAt);
      },
      onComplete: () => {
        gsap.to(camera.position, {
          x: 0,
          y: 80,
          z: 250,
          duration: 4.5,
          ease: 'power2.out',
          onUpdate: () => {
            camera.lookAt(targetLookAt);
            bokehPass.uniforms.focus.value = camera.position.distanceTo(targetLookAt);
          },
          onComplete: () => {
            isIntroPlaying = false;
            q('nav-panel').style.opacity = 1;
            q('labels-container').style.opacity = 1;
            const homeBtn = q('btn-home');
            homeBtn.style.opacity = 1;
            homeBtn.style.pointerEvents = 'auto';
          },
        });
      },
    });
  };
  btnBegin.addEventListener('click', onBegin);

  const btnHome = q('btn-home');
  const onHome = () => {
    isIntroPlaying = true;
    q('nav-panel').style.opacity = 0;
    q('labels-container').style.opacity = 0;
    q('btn-home').style.opacity = 0;

    q('bar-top').classList.remove('open');
    q('bar-bottom').classList.remove('open');
    q('bar-top').classList.add('closed');
    q('bar-bottom').classList.add('closed');

    addTimeout(() => {
      q('flash-overlay').style.opacity = 1;
    }, 1500);
    addTimeout(() => {
      navigate('/');
    }, 2500);
  };
  btnHome.addEventListener('click', onHome);

  const onResize = () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setSize(window.innerWidth, window.innerHeight);
    if (bokehPass.uniforms.aspect) {
      bokehPass.uniforms.aspect.value = camera.aspect;
    }
  };
  window.addEventListener('resize', onResize);

  const clock = new THREE.Clock();
  const tempV = new THREE.Vector3();
  let animId = null;

  function animate() {
    animId = requestAnimationFrame(animate);
    t = clock.getElapsedTime();

    stars.rotation.y = t * 0.005;

    if (humGain && !isOverrideActive) {
      let dist = camera.position.distanceTo(targetLookAt);
      let vol = 1.0 - (Math.max(100, Math.min(800, dist)) - 100) / 700;
      humGain.gain.value = 0.05 + vol * 0.35;
      humOsc.frequency.value = 40 + vol * 30;
    }

    if (isOverrideActive) {
      halluGroup.rotation.y = Math.sin(t * 10) * 0.1;

      const aPos = ashSystem.geometry.attributes.position.array;
      for (let i = 0; i < ashCount; i++) {
        aPos[i * 3 + 1] -= 8.0;
        aPos[i * 3] += Math.sin(t + i) * 2.0;
        if (aPos[i * 3 + 1] < -50) {
          aPos[i * 3 + 1] = 1500;
          aPos[i * 3] = (Math.random() - 0.5) * 3000;
          aPos[i * 3 + 2] = (Math.random() - 0.5) * 3000;
        }
      }
      ashSystem.geometry.attributes.position.needsUpdate = true;
    } else {
      halluGroup.rotation.y = Math.sin(t) * 0.02;
    }

    for (let i = 0; i < shardCount; i++) {
      shardInstanced.getMatrixAt(i, dummy.matrix);
      dummy.position.set(shardData[i].x, shardData[i].y, shardData[i].z);

      const radius = Math.sqrt(dummy.position.x * dummy.position.x + dummy.position.z * dummy.position.z);
      let angle = Math.atan2(dummy.position.z, dummy.position.x);
      angle -= shardData[i].speed;
      dummy.position.x = Math.cos(angle) * radius;
      dummy.position.z = Math.sin(angle) * radius;

      dummy.rotation.set(
        shardData[i].rx + t * shardData[i].rotSpeed,
        shardData[i].ry + t * shardData[i].rotSpeed,
        shardData[i].rz + t * shardData[i].rotSpeed
      );
      dummy.updateMatrix();
      shardInstanced.setMatrixAt(i, dummy.matrix);
    }
    shardInstanced.instanceMatrix.needsUpdate = true;

    ymirTimer += 0.01;
    let normalizedAngle = ((ymirAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);

    if (ymirState === 'walking') {
      ymirAngle -= 0.002;
      ymirGroup.position.x = Math.cos(ymirAngle) * 45;
      ymirGroup.position.z = Math.sin(ymirAngle) * 45;
      ymirGroup.lookAt(
        ymirGroup.position.x - Math.sin(ymirAngle),
        ymirGroup.position.y,
        ymirGroup.position.z + Math.cos(ymirAngle)
      );

      const groundY =
        Math.sin(ymirGroup.position.x * 0.003) * Math.cos(ymirGroup.position.z * 0.003) * 50 +
        Math.sin(ymirGroup.position.x * 0.015 + ymirGroup.position.z * 0.01) * 15;
      ymirGroup.position.y = groundY + Math.sin(t * 5) * 0.8;
      torsoPivot.rotation.x = THREE.MathUtils.lerp(torsoPivot.rotation.x, 0, 0.05);

      if (Math.random() > 0.95) {
        const print = new THREE.Mesh(
          printGeo,
          new THREE.MeshBasicMaterial({ color: 0x4a4740, transparent: true, opacity: 0.4, depthWrite: false })
        );
        print.position.copy(ymirGroup.position);
        print.position.y = groundY + 0.1;
        print.rotation.x = -Math.PI / 2;
        print.rotation.z = -ymirAngle;
        scene.add(print);
        footprints.push({ mesh: print, life: 1.0 });
      }

      if (normalizedAngle < 0.05 && normalizedAngle > 0 && !hasBuiltThisCycle) {
        ymirState = 'building';
        ymirTimer = 0;
        hasBuiltThisCycle = true;
        ymirGroup.lookAt(faceGroup.position.x, ymirGroup.position.y, faceGroup.position.z);
      }

      if (normalizedAngle > Math.PI) hasBuiltThisCycle = false;
    } else if (ymirState === 'building') {
      const groundY =
        Math.sin(ymirGroup.position.x * 0.003) * Math.cos(ymirGroup.position.z * 0.003) * 50 +
        Math.sin(ymirGroup.position.x * 0.015 + ymirGroup.position.z * 0.01) * 15;
      ymirGroup.position.y = groundY;
      torsoPivot.rotation.x = THREE.MathUtils.lerp(torsoPivot.rotation.x, Math.PI / 2.5, 0.05);

      if (torsoPivot.rotation.x > 1.0) {
        const bucketPos = new THREE.Vector3();
        bucket.getWorldPosition(bucketPos);
        const bPosArray = bucketSand.geometry.attributes.position.array;
        for (let i = 0; i < 3; i++) {
          let idx = Math.floor(Math.random() * bSandCount);
          if (bSandVel[idx].life <= 0) {
            bPosArray[idx * 3] = bucketPos.x + (Math.random() - 0.5) * 2;
            bPosArray[idx * 3 + 1] = bucketPos.y;
            bPosArray[idx * 3 + 2] = bucketPos.z + (Math.random() - 0.5) * 2;
            bSandVel[idx].life = 1.0;
            bSandVel[idx].y = -0.5 - Math.random();
          }
        }
      }

      if (ymirTimer > 8) {
        ymirState = 'walking';
        ymirTimer = 0;
      }
    }

    const bPosArray = bucketSand.geometry.attributes.position.array;
    for (let i = 0; i < bSandCount; i++) {
      if (bSandVel[i].life > 0) {
        bPosArray[i * 3 + 1] += bSandVel[i].y;
        bSandVel[i].life -= 0.02;
        if (bSandVel[i].life <= 0 || bPosArray[i * 3 + 1] < -50) bPosArray[i * 3 + 1] = -100;
      }
    }
    bucketSand.geometry.attributes.position.needsUpdate = true;

    for (let i = footprints.length - 1; i >= 0; i--) {
      let fp = footprints[i];
      fp.life -= 0.002;
      fp.mesh.material.opacity = fp.life * 0.4;
      if (fp.life <= 0) {
        scene.remove(fp.mesh);
        fp.mesh.material.dispose();
        footprints.splice(i, 1);
      }
    }

    orbs.forEach((orb, i) => {
      orb.pivot.position.y = orb.baseY + Math.sin(t * 1.5 + i) * 2;
      orb.shell.rotation.y += 0.01;
      orb.shell.rotation.x += 0.02;
    });

    if (!isIntroPlaying && !isInMemory) {
      domLabels.forEach((lbl) => {
        tempV.copy(lbl.pos);
        tempV.y += Math.sin(t * 1.5 + domLabels.indexOf(lbl)) * 2;
        tempV.project(camera);
        if (tempV.z > 1) {
          lbl.el.style.opacity = 0;
        } else {
          lbl.el.style.opacity = 1;
          const x = (tempV.x * 0.5 + 0.5) * window.innerWidth;
          const y = (tempV.y * -0.5 + 0.5) * window.innerHeight;
          lbl.el.style.transform = `translate(-50%, -50%) translate(${x}px, ${y}px)`;
        }
      });
    }

    if (!isIntroPlaying && !isInMemory) {
      let currentYAngle = cameraAngleY;
      if (!isDragging) currentYAngle += Math.sin(t * 1.5) * 0.01;
      camera.position.x = Math.sin(cameraAngleX) * Math.cos(currentYAngle) * cameraDistance;
      camera.position.y = Math.sin(currentYAngle) * cameraDistance;
      camera.position.z = Math.cos(cameraAngleX) * Math.cos(currentYAngle) * cameraDistance;
      camera.lookAt(targetLookAt);
      bokehPass.uniforms.focus.value = camera.position.distanceTo(targetLookAt);
    }

    composer.render();
  }

  animate();

  return () => {
    if (animId) cancelAnimationFrame(animId);
    timeouts.forEach((id) => clearTimeout(id));
    idlePan.kill();
    gsap.ticker.remove(introLookAt);
    gsap.killTweensOf(camera.position);
    gsap.killTweensOf(scene.fog.color);
    gsap.killTweensOf(ambientLight.color);
    gsap.killTweensOf(treeLight.color);

    window.removeEventListener('mousemove', onMouseMove);
    window.removeEventListener('mousedown', onMouseDown);
    window.removeEventListener('mouseup', onMouseUp);
    window.removeEventListener('wheel', onWheel);
    window.removeEventListener('click', onClick);
    window.removeEventListener('resize', onResize);

    closeMemoryBtn.removeEventListener('click', onCloseMemory);
    btnBegin.removeEventListener('click', onBegin);
    btnHome.removeEventListener('click', onHome);

    document.body.style.cursor = 'default';
    labelsContainer.innerHTML = '';
    if (renderer.domElement && renderer.domElement.parentNode === container) {
      container.removeChild(renderer.domElement);
    }
    renderer.dispose();
    if (audioCtx) {
      audioCtx.close().catch(() => {});
    }
  };
}
