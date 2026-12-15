import * as THREE from 'three';
import gsap from 'gsap';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { SkeletonUtils } from 'three/examples/jsm/utils/SkeletonUtils.js';

export function initOdmTrainingScene(rootEl) {
  const q = (id) => rootEl.querySelector(`#${id}`);
  const timeouts = [];
  const addTimeout = (fn, ms) => {
    const id = setTimeout(fn, ms);
    timeouts.push(id);
    return id;
  };

  // --- 1. Init Audio ---
  let audioCtx, windGain;
  function initAudio() {
    if (audioCtx) return;
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const bufferSize = audioCtx.sampleRate * 2;
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const noise = audioCtx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 600;
    windGain = audioCtx.createGain();
    windGain.gain.value = 0;
    noise.connect(filter).connect(windGain).connect(audioCtx.destination);
    noise.start();
  }

  // --- 2. Scene Setup ---
  const gameContainer = q('game-container');
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x3a6a96);
  scene.fog = new THREE.FogExp2(0x3a6a96, 0.0015);
  const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 8000);
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  gameContainer.appendChild(renderer.domElement);

  const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444444, 0.6);
  scene.add(hemiLight);
  const sunLight = new THREE.DirectionalLight(0xffeebb, 1.2);
  sunLight.position.set(500, 800, 300);
  sunLight.castShadow = true;
  sunLight.shadow.camera.left = -1500;
  sunLight.shadow.camera.right = 1500;
  sunLight.shadow.camera.top = 1500;
  sunLight.shadow.camera.bottom = -1500;
  scene.add(sunLight);

  // --- 3. Asset Loading ---
  let loadedTitanModel = null;
  let loadedTitanAnimations = null;

  function checkLoading() {
    const status = q('loading-status');
    const startBtn = q('btn-start');
    if (status) status.style.display = 'none';
    if (startBtn) startBtn.classList.remove('hidden');
  }

  const gltfLoader = new GLTFLoader();
  gltfLoader.load(
    '/models/titan.glb',
    (gltf) => {
      loadedTitanModel = gltf.scene;
      loadedTitanAnimations = gltf.animations;
      const status = q('loading-status');
      if (status) {
        status.innerText = '3D Model Loaded Successfully!';
        status.style.color = '#00ff00';
      }
      addTimeout(checkLoading, 1000);
    },
    undefined,
    () => {
      const status = q('loading-status');
      if (status) {
        status.innerText = 'No model found in /models/. Using Procedural Fallback.';
      }
      addTimeout(checkLoading, 1500);
    }
  );

  // Procedural Textures
  function createNoiseTexture(c1, c2, vertical = false) {
    const cvs = document.createElement('canvas');
    cvs.width = 256;
    cvs.height = 256;
    const ctx = cvs.getContext('2d');
    for (let x = 0; x < 256; x++) {
      for (let y = 0; y < 256; y++) {
        ctx.fillStyle = Math.random() > 0.5 ? c1 : c2;
        if (vertical) ctx.fillRect(x, y, 1, Math.random() * 20);
        else ctx.fillRect(x, y, 2, 2);
      }
    }
    const tex = new THREE.CanvasTexture(cvs);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }
  const texGrass = createNoiseTexture('#2a401c', '#1d3312');
  texGrass.repeat.set(100, 100);
  const texBark = createNoiseTexture('#2b1c10', '#1a1008', true);
  const texFlesh = createNoiseTexture('#e6bea5', '#d1a486');

  function createTitanFace() {
    const cvs = document.createElement('canvas');
    cvs.width = 512;
    cvs.height = 512;
    const ctx = cvs.getContext('2d');
    ctx.fillStyle = '#e6bea5';
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.arc(190, 256, 25, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(320, 256, 25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f00';
    ctx.beginPath();
    ctx.arc(190, 256, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(320, 256, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4a0000';
    ctx.beginPath();
    ctx.arc(256, 360, 110, 0, Math.PI);
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.arc(256, 360, 100, 0, Math.PI);
    ctx.stroke();
    ctx.lineWidth = 4;
    for (let i = 0; i < 15; i++) {
      let x = 160 + i * 13.5;
      ctx.beginPath();
      ctx.moveTo(x, 360);
      ctx.lineTo(x, 460);
      ctx.stroke();
    }
    return new THREE.CanvasTexture(cvs);
  }
  const texTitanFace = createTitanFace();

  function getElevation(x, z) {
    return Math.sin(x * 0.001) * Math.cos(z * 0.001) * 150 + Math.sin(x * 0.005) * 30;
  }

  const terrainGeo = new THREE.PlaneGeometry(16000, 16000, 100, 100);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position.array;
  for (let i = 0; i < posAttr.length; i += 3) posAttr[i + 1] = getElevation(posAttr[i], posAttr[i + 2]);
  terrainGeo.computeVertexNormals();
  scene.add(new THREE.Mesh(terrainGeo, new THREE.MeshStandardMaterial({ map: texGrass, roughness: 0.9 })));

  const treeCount = 600;
  const trees = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(15, 25, 1200, 12),
    new THREE.MeshStandardMaterial({ map: texBark, roughness: 1.0 }),
    treeCount
  );
  const dummy = new THREE.Object3D();
  const treeData = [];
  for (let i = 0; i < treeCount; i++) {
    const x = (Math.random() - 0.5) * 12000;
    const z = (Math.random() - 0.5) * 12000;
    const y = getElevation(x, z);
    const radius = 15 + Math.random() * 10;
    treeData[i] = { x, z, radius };
    dummy.position.set(x, y + 600, z);
    dummy.scale.set(radius / 15, 1, radius / 15);
    dummy.updateMatrix();
    trees.setMatrixAt(i, dummy.matrix);
  }
  scene.add(trees);

  let player = {
    pos: new THREE.Vector3(0, 300, 0),
    vel: new THREE.Vector3(0, 0, 0),
    isDead: false,
    health: 100,
    gas: 100,
    blades: 100,
    kills: 0,
    actionState: 'idle',
  };
  let camYaw = 0;
  let camPitch = Math.PI / 3;
  const keys = {};
  const grapples = { L: { active: false, pt: new THREE.Vector3(), len: 0, mesh: null }, R: { active: false, pt: new THREE.Vector3(), len: 0, mesh: null } };

  const cableMat = new THREE.LineBasicMaterial({ color: 0xcccccc, linewidth: 2 });
  grapples.L.mesh = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), cableMat);
  grapples.R.mesh = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), cableMat);
  scene.add(grapples.L.mesh);
  scene.add(grapples.R.mesh);
  const raycaster = new THREE.Raycaster();

  const activeTitans = [];
  const matSkin = new THREE.MeshStandardMaterial({ map: texFlesh, roughness: 0.8 });
  const matSkinAb = new THREE.MeshStandardMaterial({ color: 0xffaaaa, map: texFlesh, roughness: 0.5 });
  const matFace = new THREE.MeshStandardMaterial({ map: texTitanFace, roughness: 0.8 });
  let lockedTitan = null;

  function spawnTitan() {
    if (activeTitans.length > 15) return;
    const titan = new THREE.Group();

    const d = {
      isGLTF: false,
      mixer: null,
      isAbnormal: Math.random() < 0.25,
      scale: 2 + Math.random() * 4,
      speed: 15 + Math.random() * 15,
      walkOffset: Math.random() * 100,
      isAttacking: false,
      attackTimer: 0,
      napePos: new THREE.Vector3(),
    };

    if (d.isAbnormal) d.speed += 20;

    if (loadedTitanModel) {
      const model = SkeletonUtils.clone(loadedTitanModel);
      titan.add(model);
      d.isGLTF = true;
      if (loadedTitanAnimations && loadedTitanAnimations.length > 0) {
        d.mixer = new THREE.AnimationMixer(model);
        d.mixer.clipAction(loadedTitanAnimations[0]).play();
      }
    } else {
      const skin = d.isAbnormal ? matSkinAb : matSkin;
      d.torso = new THREE.Mesh(new THREE.CylinderGeometry(3, 2.2, 10, 8), skin);
      d.torso.position.y = 12;
      titan.add(d.torso);
      d.head = new THREE.Mesh(new THREE.SphereGeometry(2.5, 16, 16), matFace);
      d.head.position.y = 6.5;
      d.head.rotation.y = -Math.PI / 2;
      d.torso.add(d.head);
      function createLimb(rad, len, x, y, z) {
        const p = new THREE.Group();
        p.position.set(x, y, z);
        const m = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad * 0.7, len, 8), skin);
        m.position.y = -len / 2;
        p.add(m);
        return p;
      }
      d.armL = createLimb(0.9, 14, 3.5, 4, 0);
      d.torso.add(d.armL);
      d.armR = createLimb(0.9, 14, -3.5, 4, 0);
      d.torso.add(d.armR);
      d.legL = createLimb(1.2, 11, 1.5, -5, 0);
      d.torso.add(d.legL);
      d.legR = createLimb(1.2, 11, -1.5, -5, 0);
      d.torso.add(d.legR);
    }

    titan.scale.set(d.scale, d.scale, d.scale);
    const angle = Math.random() * Math.PI * 2;
    titan.position.set(player.pos.x + Math.cos(angle) * 800, 0, player.pos.z + Math.sin(angle) * 800);

    titan.userData = d;
    scene.add(titan);
    activeTitans.push(titan);
  }

  let isStarted = false;
  let hitstopTimer = 0;

  const btnStart = q('btn-start');
  const onStartClick = () => {
    initAudio();
    q('start-screen').style.display = 'none';
    document.body.requestPointerLock();
    isStarted = true;
    for (let i = 0; i < 8; i++) spawnTitan();
  };
  btnStart.addEventListener('click', onStartClick);

  const onKeyDown = (e) => {
    keys[e.code.toLowerCase()] = true;
  };
  const onKeyUp = (e) => {
    keys[e.code.toLowerCase()] = false;
  };
  const onMouseMove = (e) => {
    if (document.pointerLockElement === document.body && hitstopTimer <= 0) {
      camYaw -= e.movementX * 0.003;
      camPitch -= e.movementY * 0.003;
      camPitch = Math.max(0.05, Math.min(Math.PI - 0.05, camPitch));
    }
  };
  const onMouseDown = (e) => {
    if (document.pointerLockElement !== document.body) return;
    raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
    const intersects = raycaster.intersectObject(trees);
    const side = e.button === 0 ? 'L' : 'R';
    if (lockedTitan && player.pos.distanceTo(lockedTitan.userData.napePos) < 800) {
      grapples[side].active = true;
      grapples[side].pt.copy(lockedTitan.userData.napePos);
      grapples[side].len = player.pos.distanceTo(lockedTitan.userData.napePos) * 0.7;
    } else if (intersects.length > 0 && intersects[0].distance < 1200) {
      grapples[side].active = true;
      grapples[side].pt.copy(intersects[0].point);
      grapples[side].len = intersects[0].distance * 0.8;
    }
  };
  const onMouseUp = (e) => {
    if (e.button === 0) grapples.L.active = false;
    if (e.button === 2) grapples.R.active = false;
  };
  const onKeyPress = (e) => {
    if (e.code === 'KeyE') {
      if (lockedTitan) {
        lockedTitan = null;
        q('lock-on-cursor').classList.remove('active');
      } else {
        let closest = null;
        let minD = Infinity;
        const fwd = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(camPitch, camYaw, 0, 'YXZ'));
        activeTitans.forEach((t) => {
          const dir = t.position.clone().sub(player.pos).normalize();
          if (fwd.dot(dir) > 0.8 && player.pos.distanceTo(t.position) < 1200 && player.pos.distanceTo(t.position) < minD) {
            minD = player.pos.distanceTo(t.position);
            closest = t;
          }
        });
        if (closest) {
          lockedTitan = closest;
          q('lock-on-cursor').classList.add('active');
        }
      }
    }
    if (e.code === 'KeyF' && lockedTitan && player.pos.distanceTo(lockedTitan.userData.napePos) < 80) {
      hitstopTimer = 0.3;
      const bloodEl = q('blood-splatter');
      bloodEl.style.opacity = 1;
      gsap.to(bloodEl, { opacity: 0, duration: 1.5 });
      player.kills++;
      q('kills-val').innerText = player.kills;
      player.blades -= 25;
      addTimeout(() => {
        scene.remove(lockedTitan);
        activeTitans.splice(activeTitans.indexOf(lockedTitan), 1);
        lockedTitan = null;
        q('lock-on-cursor').classList.remove('active');
        player.vel.y += 150;
        addTimeout(spawnTitan, 2000);
      }, 50);
    }
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  document.addEventListener('keypress', onKeyPress);

  const onResize = () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  };
  window.addEventListener('resize', onResize);

  const clock = new THREE.Clock();
  let animTime = 0;
  const tempV = new THREE.Vector3();
  let animId = null;

  function animate() {
    animId = requestAnimationFrame(animate);
    if (!isStarted || player.isDead) {
      renderer.render(scene, camera);
      return;
    }
    let dt = Math.min(clock.getDelta(), 0.05);
    if (hitstopTimer > 0) {
      dt *= 0.05;
      hitstopTimer -= clock.getDelta();
    }
    animTime += dt;

    const fwd = new THREE.Vector3(-Math.sin(camYaw), 0, -Math.cos(camYaw));
    const rht = new THREE.Vector3(Math.cos(camYaw), 0, -Math.sin(camYaw));

    if (keys['shiftleft'] && player.gas > 0) {
      const b = 800 * dt;
      if (keys['keyw']) player.vel.addScaledVector(fwd, b);
      if (keys['keys']) player.vel.addScaledVector(fwd, -b);
      if (keys['keya']) player.vel.addScaledVector(rht, -b);
      if (keys['keyd']) player.vel.addScaledVector(rht, b);
      player.gas -= 15 * dt;
      gsap.to(camera, { fov: 90, duration: 0.2, onUpdate: () => camera.updateProjectionMatrix() });
      q('speed-lines').style.opacity = 0.5;
    } else {
      player.gas = Math.min(100, player.gas + 5 * dt);
      gsap.to(camera, { fov: 70, duration: 0.4, onUpdate: () => camera.updateProjectionMatrix() });
      q('speed-lines').style.opacity = 0;
    }

    if (keys['keyr']) player.blades = 100;

    player.vel.y -= 400 * dt;
    ['L', 'R'].forEach((s) => {
      const g = grapples[s];
      if (g.active) {
        const dist = player.pos.distanceTo(g.pt);
        g.len = Math.max(10, g.len - 300 * dt);
        if (dist > g.len) {
          const dir = new THREE.Vector3().subVectors(g.pt, player.pos).normalize();
          const dot = player.vel.dot(dir);
          if (dot < 0) player.vel.sub(dir.clone().multiplyScalar(dot));
          player.vel.addScaledVector(dir, (dist - g.len) * 15 * dt);
        }
        player.vel.add(new THREE.Vector3().subVectors(g.pt, player.pos).normalize().multiplyScalar(200 * dt));
        player.vel.y += 120 * dt;
        g.mesh.visible = true;
        const p = g.mesh.geometry.attributes.position.array;
        p[0] = player.pos.x + rht.x * (s === 'L' ? -2 : 2);
        p[1] = player.pos.y - 2;
        p[2] = player.pos.z + rht.z * (s === 'L' ? -2 : 2);
        p[3] = g.pt.x;
        p[4] = g.pt.y;
        p[5] = g.pt.z;
        g.mesh.geometry.attributes.position.needsUpdate = true;
      } else g.mesh.visible = false;
    });

    if (!grapples.L.active && !grapples.R.active) {
      player.vel.x *= 0.99;
      player.vel.z *= 0.99;
      player.vel.y -= player.vel.y * (0.5 * dt);
    }
    player.pos.addScaledVector(player.vel, dt);
    const gY = getElevation(player.pos.x, player.pos.z);
    if (player.pos.y <= gY + 5) {
      player.pos.y = gY + 5;
      player.vel.y = 0;
      if (player.vel.length() > 500) {
        player.isDead = true;
        if (document.pointerLockElement === document.body) document.exitPointerLock();
        q('death-screen').style.opacity = 1;
        q('death-screen').style.pointerEvents = 'auto';
      }
    }

    camera.position.lerp(
      new THREE.Vector3(
        player.pos.x + Math.sin(camPitch) * Math.sin(camYaw) * 40,
        player.pos.y + 10 + Math.cos(camPitch) * 40,
        player.pos.z + Math.sin(camPitch) * Math.cos(camYaw) * 40
      ),
      0.3
    );
    camera.lookAt(player.pos.x, player.pos.y + 15, player.pos.z);

    activeTitans.forEach((t) => {
      const d = t.userData;
      t.position.y = getElevation(t.position.x, t.position.z);
      d.napePos.set(0, 16 * d.scale, -2.5 * d.scale).applyMatrix4(t.matrixWorld);

      const dir = player.pos.clone().sub(t.position);
      dir.y = 0;
      dir.normalize();
      let rotDiff = Math.atan2(dir.x, dir.z) - t.rotation.y;
      while (rotDiff < -Math.PI) rotDiff += Math.PI * 2;
      while (rotDiff > Math.PI) rotDiff -= Math.PI * 2;
      t.rotation.y += rotDiff * 0.05;

      if (t.position.distanceTo(player.pos) > 150) {
        t.position.add(dir.multiplyScalar(d.speed * dt));
        d.isAttacking = false;
      } else d.isAttacking = true;

      if (d.isGLTF && d.mixer) d.mixer.update(dt);
      else if (!d.isGLTF) {
        const cyc = animTime * (d.isAbnormal ? 6 : 3) + d.walkOffset;
        d.torso.rotation.z = Math.sin(cyc) * 0.1;
        if (d.isAttacking) {
          d.head.rotation.x = Math.sin(cyc * 10) * 0.5;
          d.armL.rotation.x = Math.PI - Math.sin(cyc * 15) * 0.5;
          d.armR.rotation.x = Math.PI + Math.sin(cyc * 15) * 0.5;
        } else {
          d.head.rotation.x = 0;
          d.armL.rotation.x = Math.sin(cyc) * 1.5;
          d.armR.rotation.x = -Math.sin(cyc) * 1.5;
          d.legL.rotation.x = -Math.sin(cyc);
          d.legR.rotation.x = Math.sin(cyc);
        }
      }
    });

    if (lockedTitan) {
      tempV.copy(lockedTitan.userData.napePos).project(camera);
      const ui = q('lock-on-cursor');
      if (tempV.z < 1) {
        ui.style.left = (tempV.x * 0.5 + 0.5) * window.innerWidth + 'px';
        ui.style.top = (tempV.y * -0.5 + 0.5) * window.innerHeight + 'px';
        ui.style.opacity = 1;
      } else ui.style.opacity = 0;
    }

    const spd = player.vel.length();
    q('speed-text').innerText = Math.round(spd * 0.36) + ' KPH';
    const altEl = q('alt-val');
    if (altEl) altEl.innerText = Math.max(0, Math.round(player.pos.y - gY));
    q('gas-fill').style.width = player.gas + '%';
    q('blade-fill').style.width = player.blades + '%';
    q('blade-fill').style.background = player.blades <= 0 ? '#f00' : '#fff';
    if (windGain) windGain.gain.value = Math.min(spd / 400, 0.8);

    renderer.render(scene, camera);
  }

  animate();

  return () => {
    if (animId) cancelAnimationFrame(animId);
    timeouts.forEach((id) => clearTimeout(id));
    gsap.killTweensOf(camera);

    btnStart.removeEventListener('click', onStartClick);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('mousemove', onMouseMove);
    window.removeEventListener('mousedown', onMouseDown);
    window.removeEventListener('mouseup', onMouseUp);
    document.removeEventListener('keypress', onKeyPress);
    window.removeEventListener('resize', onResize);

    if (document.pointerLockElement === document.body) {
      document.exitPointerLock();
    }
    if (renderer.domElement && renderer.domElement.parentNode === gameContainer) {
      gameContainer.removeChild(renderer.domElement);
    }
    renderer.dispose();
    if (audioCtx) {
      audioCtx.close().catch(() => {});
    }
  };
}
