import * as THREE from 'three';
import gsap from 'gsap';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

export const SECTOR_CONFIGS = {
  mideast: {
    pageTitle: 'Mid-East Alliance Command | Tactical Map',
    heading: 'MID-EAST ALLIANCE COMMAND',
    subtitle: 'COALITION NAVAL & TRENCH RADAR // STANDARD TACTICAL PROJECTION',
    sectorLabel: 'SECTOR 07-EAST // FRONTLINE ACTIVE',
    accentCss: '#ffaa00',
    accentHex: 0xffaa00,
    secondaryHex: 0x38bdf8,
    gridColorA: 0x7c4a03,
    gridColorB: 0x261805,
    fogHex: 0x070604,
    alertNormal: '[ ALERT STATUS: COALITION STANDBY ]',
    alertActive: '[ ALERT STATUS: ANTI-TITAN BARRAGE ]',
    terrainSeed: 1.7,
    nodes: [
      {
        id: 'slava_citadel',
        name: 'Fort Slava Peninsula',
        sector: 'Coastal Citadel',
        status: 'HEAVY ARTILLERY',
        readiness: '4-Year Siege Front',
        color: 0xffaa00,
        x: -35,
        z: 45,
        desc: 'Elevated peninsula fortress overlooking the southern sea lanes. Equipped with twin rail-mounted anti-Titan artillery batteries built to counter Marleyan Warrior assaults.',
      },
      {
        id: 'ironclad_armada',
        name: 'Coalition Naval Armada',
        sector: 'Southern Straits',
        status: 'ACTIVE PATROL',
        readiness: 'Dreadnought Squadron',
        color: 0x38bdf8,
        x: 110,
        z: 95,
        desc: 'Modernized Mid-East ironclad fleet enforcing sea control along the eastern corridor and guarding allied supply convoys.',
      },
      {
        id: 'armored_rail',
        name: 'Eastern Rail Corridor',
        sector: 'Inland Logistics',
        status: 'OPERATIONAL',
        readiness: 'Armored Munitions',
        color: 0xfbbf24,
        x: -115,
        z: -60,
        desc: 'Fortified rail spine running behind extensive trench works, rapid-deploying heavy ordnance across mountain passes.',
      },
      {
        id: 'allied_hq',
        name: 'Coalition High Command',
        sector: 'Interior Citadel',
        status: 'CLASSIFIED HQ',
        readiness: 'Command Uplink',
        color: 0xffffff,
        x: 45,
        z: -105,
        desc: 'Joint headquarters coordinating diplomatic strategy and wartime intelligence across allied Mid-East states.',
      },
    ],
  },
  hizuru: {
    pageTitle: 'Hizuru Archipelago Command | Tactical Map',
    heading: 'HIZURU SOVEREIGN ARCHIPELAGO',
    subtitle: 'ORIENTAL MARITIME & AERONAUTICS RADAR // STANDARD TACTICAL PROJECTION',
    sectorLabel: 'SECTOR 11-ORIENT // DIPLOMATIC OBSERVATION',
    accentCss: '#c084fc',
    accentHex: 0xc084fc,
    secondaryHex: 0x67e8f9,
    gridColorA: 0x581c87,
    gridColorB: 0x1e0b36,
    fogHex: 0x05040a,
    alertNormal: '[ PROTOCOL: NEUTRAL OBSERVATION ]',
    alertActive: '[ PROTOCOL: ICEBURST INTERCEPT ]',
    terrainSeed: 4.3,
    nodes: [
      {
        id: 'azumabito_port',
        name: 'Azumabito Sovereign Port',
        sector: 'Capital Harbor',
        status: 'ACTIVE PORT',
        readiness: 'Royal Trade Seal',
        color: 0xc084fc,
        x: -20,
        z: 35,
        desc: 'Principal deep-water harbor overseen by Clan Azumabito, coordinating maritime commerce and clandestine diplomatic expeditions.',
      },
      {
        id: 'flying_boat_bay',
        name: 'Iceburst Aeronautics Bay',
        sector: 'Experimental Drydock',
        status: 'R&D ACTIVE',
        readiness: 'Prototype Hangar',
        color: 0x67e8f9,
        x: 95,
        z: 75,
        desc: "Coastal engineering docks testing high-output Iceburst Stone engines for the world's first long-range armored flying boat.",
      },
      {
        id: 'northern_watch',
        name: 'Northern Archipelago Watch',
        sector: 'Outer Strait',
        status: 'MONITORING',
        readiness: 'Early Warning',
        color: 0xe879f9,
        x: -105,
        z: -70,
        desc: 'Automated coastal listening outposts tracking Pacific currents and foreign dreadnought movements along Hizuru waters.',
      },
      {
        id: 'paradis_envoy',
        name: 'Paradis Envoy Relay',
        sector: 'Classified Cove',
        status: 'COVERT LINK',
        readiness: 'Iceburst Treaty',
        color: 0xff2a2a,
        x: 65,
        z: -95,
        desc: 'Discreet naval relay supporting technological exchange and rare mineral negotiations between Hizuru and Paradis Island.',
      },
    ],
  },
};

export function initRegionalMapScene(rootEl, sectorKey) {
  const cfg = SECTOR_CONFIGS[sectorKey] || SECTOR_CONFIGS.mideast;
  const q = (id) => rootEl.querySelector(`#${id}`);
  const intervals = [];
  const addInterval = (fn, ms) => {
    const id = setInterval(fn, ms);
    intervals.push(id);
    return id;
  };

  const container = q('map-container');
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(cfg.fogHex, 0.0018);

  const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 1, 1600);
  camera.position.set(0, 220, 320);

  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(dpr);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  container.appendChild(renderer.domElement);

  let composer = null;
  let bloomPass = null;
  try {
    composer = new EffectComposer(renderer);
    composer.setPixelRatio(dpr);
    composer.addPass(new RenderPass(scene, camera));
    bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.42, 0.4, 0.84);
    composer.addPass(bloomPass);
  } catch {
    composer = null;
  }

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.maxPolarAngle = Math.PI / 2 - 0.08;
  controls.minDistance = 75;
  controls.maxDistance = 640;

  const gridHelper = new THREE.GridHelper(760, 44, cfg.gridColorA, cfg.gridColorB);
  gridHelper.position.y = -2;
  scene.add(gridHelper);

  [120, 210, 300].forEach((r) => {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(r - 0.45, r + 0.45, 96),
      new THREE.MeshBasicMaterial({ color: cfg.accentHex, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = -1.6;
    scene.add(ring);
  });

  // Procedural Sector Coastline Relief Mesh (standard topography)
  const reliefGroup = new THREE.Group();
  scene.add(reliefGroup);
  const terrainGeo = new THREE.PlaneGeometry(420, 420, 56, 56);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const dist = Math.hypot(x, z);
    const ridge = Math.sin(x * 0.028 + cfg.terrainSeed) * Math.cos(z * 0.026 - cfg.terrainSeed) * 18;
    const falloff = Math.max(0, 1 - dist / 245);
    const elevation = Math.max(-1.5, (ridge + 10) * falloff * 1.15);
    posAttr.setY(i, elevation);
  }
  terrainGeo.computeVertexNormals();
  const terrainMesh = new THREE.Mesh(
    terrainGeo,
    new THREE.MeshBasicMaterial({ color: cfg.accentHex, wireframe: true, transparent: true, opacity: 0.14 })
  );
  reliefGroup.add(terrainMesh);

  // Rotating Holographic Radar Sweep
  const radarMat = new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color(cfg.accentHex) }, time: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 color; uniform float time; varying vec2 vUv;
      void main() {
        vec2 uv = vUv - vec2(0.5);
        float angle = atan(uv.y, uv.x);
        float normAngle = (angle + 3.14159265) / 6.2831853;
        float sweep = fract(normAngle - time);
        float op = smoothstep(0.0, 0.25, sweep) * (1.0 - smoothstep(0.24, 0.25, sweep));
        op *= smoothstep(0.5, 0.44, length(uv));
        gl_FragColor = vec4(color, op * 0.36);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const radarMesh = new THREE.Mesh(new THREE.CircleGeometry(300, 64), radarMat);
  radarMesh.rotation.x = -Math.PI / 2;
  radarMesh.position.y = -1.2;
  scene.add(radarMesh);

  // Tactical Sector Nodes & Patrol Arcs
  const labelsContainer = q('labels-container');
  labelsContainer.innerHTML = '';
  const mapLabels = [];
  const nodeGroup = new THREE.Group();
  scene.add(nodeGroup);
  const nodes = [];

  cfg.nodes.forEach((data) => {
    const node = new THREE.Group();
    node.position.set(data.x, 12, data.z);
    node.userData = data;

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(2.8, 0), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    const halo = new THREE.Mesh(
      new THREE.OctahedronGeometry(5.2, 0),
      new THREE.MeshBasicMaterial({ color: data.color, wireframe: true, transparent: true, opacity: 0.85 })
    );
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(6.5, 7.6, 28),
      new THREE.MeshBasicMaterial({ color: data.color, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = -10;

    const hitBox = new THREE.Mesh(new THREE.SphereGeometry(18, 10, 10), new THREE.MeshBasicMaterial({ visible: false }));
    hitBox.userData = data;

    node.add(core);
    node.add(halo);
    node.add(ring);
    node.add(hitBox);
    nodeGroup.add(node);
    nodes.push(node);

    const el = document.createElement('div');
    el.className = 'map-label';
    el.textContent = `[ ${data.name.toUpperCase()} ]`;
    labelsContainer.appendChild(el);
    mapLabels.push({ el, pos: new THREE.Vector3(data.x, 22, data.z), lastOpacity: -1 });
  });

  const patrolGroup = new THREE.Group();
  scene.add(patrolGroup);
  const patrolOrbs = [];
  for (let i = 0; i < cfg.nodes.length - 1; i++) {
    const a = cfg.nodes[i];
    const b = cfg.nodes[i + 1];
    const p1 = new THREE.Vector3(a.x, 12, a.z);
    const p2 = new THREE.Vector3(b.x, 12, b.z);
    const mid = p1.clone().lerp(p2, 0.5);
    mid.y += 38;
    const curve = new THREE.QuadraticBezierCurve3(p1, mid, p2);
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 32, 0.45, 6, false),
      new THREE.MeshBasicMaterial({ color: cfg.secondaryHex, transparent: true, opacity: 0.42 })
    );
    const orb = new THREE.Mesh(new THREE.SphereGeometry(1.6, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    patrolGroup.add(tube);
    patrolGroup.add(orb);
    patrolOrbs.push({ curve, orb, progress: Math.random(), speed: 0.003 + Math.random() * 0.002 });
  }

  // Layer Filter & Alert State Controls
  const tRadar = q('toggle-radar');
  const tPatrols = q('toggle-patrols');
  const tRelief = q('toggle-relief');
  const onRadarToggle = (e) => (radarMesh.visible = e.target.checked);
  const onPatrolToggle = (e) => (patrolGroup.visible = e.target.checked);
  const onReliefToggle = (e) => (reliefGroup.visible = e.target.checked);
  if (tRadar) tRadar.addEventListener('change', onRadarToggle);
  if (tPatrols) tPatrols.addEventListener('change', onPatrolToggle);
  if (tRelief) tRelief.addEventListener('change', onReliefToggle);

  let isAlert = false;
  const alertBtn = q('sector-alert-btn');
  const onAlertClick = () => {
    isAlert = !isAlert;
    if (alertBtn) {
      alertBtn.textContent = isAlert ? cfg.alertActive : cfg.alertNormal;
      alertBtn.classList.toggle('active', isAlert);
    }
    if (bloomPass) {
      gsap.to(bloomPass, { strength: isAlert ? 0.72 : 0.42, duration: 0.7 });
    }
  };
  if (alertBtn) alertBtn.addEventListener('click', onAlertClick);

  // Interactive Raycast & HUD Dossier
  const raycaster = new THREE.Raycaster();
  const mouse = new THREE.Vector2();
  const reticle = q('target-reticle');
  const dataPanel = q('data-panel');
  const hudTitle = q('hud-title');
  const hudStatus = q('hud-status');
  const hudSector = q('hud-sector');
  const hudReadiness = q('hud-readiness');
  const hudDesc = q('hud-desc');
  let hoveredNode = null;
  let selectedNode = null;
  let typeTimer = null;

  const typeWriter = (text) => {
    if (typeTimer) clearInterval(typeTimer);
    if (!hudDesc) return;
    hudDesc.textContent = '';
    let i = 0;
    typeTimer = addInterval(() => {
      if (i < text.length) {
        hudDesc.textContent += text.charAt(i++);
      } else {
        clearInterval(typeTimer);
        typeTimer = null;
      }
    }, 16);
  };

  const focusNode = (pos) => {
    gsap.to(camera.position, { x: pos.x + 35, y: pos.y + 70, z: pos.z + 95, duration: 1.25, ease: 'power3.inOut' });
    gsap.to(controls.target, { x: pos.x, y: pos.y, z: pos.z, duration: 1.25, ease: 'power3.inOut' });
  };

  const onMouseMove = (e) => {
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
    if (reticle) {
      reticle.style.setProperty('--rx', `${e.clientX}px`);
      reticle.style.setProperty('--ry', `${e.clientY}px`);
    }
    raycaster.setFromCamera(mouse, camera);
    const hits = raycaster.intersectObjects(nodeGroup.children, true);
    if (hits.length > 0) {
      const obj = hits[0].object.parent;
      if (hoveredNode !== obj) {
        hoveredNode = obj;
        document.body.style.cursor = 'crosshair';
        if (reticle) reticle.classList.add('active');
        gsap.to(hoveredNode.scale, { x: 1.35, y: 1.35, z: 1.35, duration: 0.3, ease: 'back.out(1.7)' });
      }
    } else if (hoveredNode) {
      gsap.to(hoveredNode.scale, { x: 1, y: 1, z: 1, duration: 0.25 });
      hoveredNode = null;
      document.body.style.cursor = 'default';
      if (reticle) reticle.classList.remove('active');
    }
  };

  const onMouseClick = (e) => {
    if (e.target.closest('button') || e.target.closest('a') || e.target.closest('label')) return;
    if (hoveredNode) {
      selectedNode = hoveredNode;
      const d = selectedNode.userData;
      if (hudTitle) hudTitle.textContent = d.name;
      if (hudStatus) hudStatus.textContent = d.status;
      if (hudSector) hudSector.textContent = d.sector;
      if (hudReadiness) hudReadiness.textContent = d.readiness;
      if (dataPanel) dataPanel.classList.add('active');
      typeWriter(d.desc);
      focusNode(selectedNode.position);
    }
  };

  const closePanelBtn = q('close-panel');
  const focusBtn = q('focus-btn');
  const onClosePanel = () => {
    selectedNode = null;
    if (dataPanel) dataPanel.classList.remove('active');
    if (typeTimer) clearInterval(typeTimer);
  };
  const onFocusClick = () => {
    if (selectedNode) focusNode(selectedNode.position);
  };
  if (closePanelBtn) closePanelBtn.addEventListener('click', onClosePanel);
  if (focusBtn) focusBtn.addEventListener('click', onFocusClick);

  const onResize = () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    if (composer) composer.setSize(window.innerWidth, window.innerHeight);
  };

  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('click', onMouseClick);
  window.addEventListener('resize', onResize);

  const clock = new THREE.Clock();
  const tempV = new THREE.Vector3();
  let animId = null;

  function animate() {
    animId = requestAnimationFrame(animate);
    const t = clock.getElapsedTime();
    controls.update();

    radarMat.uniforms.time.value = t * (isAlert ? 0.95 : 0.42);
    nodes.forEach((n, idx) => {
      n.children[1].rotation.y += 0.014;
      const pScale = 1 + Math.sin(t * 2.4 + idx) * 0.2;
      n.children[2].scale.set(pScale, pScale, 1);
    });
    patrolOrbs.forEach((route) => {
      route.progress += route.speed * (isAlert ? 1.8 : 1);
      if (route.progress > 1) route.progress = 0;
      route.orb.position.copy(route.curve.getPointAt(route.progress));
    });

    for (let i = 0; i < mapLabels.length; i++) {
      const label = mapLabels[i];
      tempV.copy(label.pos).project(camera);
      if (tempV.z > 1) {
        if (label.lastOpacity !== 0) {
          label.el.style.opacity = '0';
          label.lastOpacity = 0;
        }
      } else {
        const sx = (tempV.x * 0.5 + 0.5) * window.innerWidth;
        const sy = (tempV.y * -0.5 + 0.5) * window.innerHeight;
        label.el.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -50%)`;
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
    if (bloomPass) gsap.killTweensOf(bloomPass);

    if (tRadar) tRadar.removeEventListener('change', onRadarToggle);
    if (tPatrols) tPatrols.removeEventListener('change', onPatrolToggle);
    if (tRelief) tRelief.removeEventListener('change', onReliefToggle);
    if (alertBtn) alertBtn.removeEventListener('click', onAlertClick);
    if (closePanelBtn) closePanelBtn.removeEventListener('click', onClosePanel);
    if (focusBtn) focusBtn.removeEventListener('click', onFocusClick);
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
  };
}
