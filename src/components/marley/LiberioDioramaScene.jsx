// Interactive 3D Liberio Coastal City Diorama (MARLEY-02 // LIBERIO ACTIVE):
// Stratified cutaway coastal slab featuring the walled Eldian Internment Zone,
// Main Checkpoint Gate, Neoclassical civic avenue blocks, Tybur Plaza travertine amphitheater,
// Marleyan Military HQ, animated streetcar tramway, and deepwater Naval Port with ironclad warships.

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

import {
  LIBERIO_SLAB_W,
  LIBERIO_SLAB_D,
  LIBERIO_SLAB_HEIGHT,
  MARLEY_QUALITY_PRESETS,
  LIBERIO_LANDMARKS,
  LIBERIO_TRAM_PATH,
  LIBERIO_SHIP_PATH,
  evalLiberioCoastX,
  sampleLiberioHeight,
} from '../../scripts/marley/marleyLoreData.js';
import { createMarleyWarTableTextures } from '../../scripts/marley/marleyTextures.js';
import {
  createVoidGridFloor,
  createCutawayEarthSlabSkirt,
  createWaterSlabMesh,
  buildWarshipGroup,
  buildGantryCraneGroup,
  buildTramCarGroup,
} from '../../scripts/marley/dioramaBuilders.js';

function createSolidRingGeo(innerR, outerR, height, segments = 32) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outerR, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, Math.max(0.2, innerR), 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelSegments: 1,
    steps: 1,
    bevelSize: 0.08,
    bevelThickness: 0.08,
    curveSegments: segments,
  });
  geo.rotateX(-Math.PI / 2);
  if (geo.attributes.uv && !geo.attributes.uv2) {
    geo.setAttribute('uv2', geo.attributes.uv);
  }
  geo.computeVertexNormals();
  return geo;
}

function buildPlaceholderGeometry(cols, rows) {
  const geo = new THREE.PlaneGeometry(LIBERIO_SLAB_W, LIBERIO_SLAB_D, cols - 1, rows - 1);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colArr = new Float32Array(pos.count * 3);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = sampleLiberioHeight(x, z);
    pos.setY(i, h);

    const coastX = evalLiberioCoastX(z);
    if (x > coastX) {
      colArr[i * 3] = 0.04;
      colArr[i * 3 + 1] = 0.12;
      colArr[i * 3 + 2] = 0.18;
    } else if (x < -88 || z < -60) {
      colArr[i * 3] = 0.24;
      colArr[i * 3 + 1] = 0.32;
      colArr[i * 3 + 2] = 0.16;
    } else {
      colArr[i * 3] = 0.36;
      colArr[i * 3 + 1] = 0.34;
      colArr[i * 3 + 2] = 0.30;
    }
  }
  pos.needsUpdate = true;
  geo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
  geo.setAttribute('uv2', geo.attributes.uv);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

function buildWorkerGeometry(cols, rows, heightData, normalData, colorData) {
  const geo = new THREE.PlaneGeometry(LIBERIO_SLAB_W, LIBERIO_SLAB_D, cols - 1, rows - 1);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const count = Math.min(pos.count, heightData.length);
  for (let i = 0; i < count; i++) {
    pos.setY(i, heightData[i]);
    if (normalData) norm.setXYZ(i, normalData[i * 3], normalData[i * 3 + 1], normalData[i * 3 + 2]);
  }
  pos.needsUpdate = true;
  if (normalData) norm.needsUpdate = true;
  else geo.computeVertexNormals();
  geo.setAttribute('color', new THREE.BufferAttribute(colorData, 3));
  geo.setAttribute('uv2', geo.attributes.uv);
  geo.computeBoundingSphere();
  return geo;
}

export default function LiberioDioramaScene({
  qualityTier,
  defconActive,
  layerFilters,
  onSelectLandmark,
  selectedLandmark,
  focusTrigger,
  fpsRef,
  onWorkerReady,
  onSwitchTier,
  resetKey,
}) {
  const containerRef = useRef(null);
  const labelsRef = useRef(null);
  const [booting, setBooting] = useState(true);
  const [contextLost, setContextLost] = useState(false);

  const sceneRefs = useRef({
    defcon: defconActive ? 1 : 0,
    filters: layerFilters,
    onSelect: onSelectLandmark,
    selectedId: selectedLandmark?.id || null,
  });
  sceneRefs.current.onSelect = onSelectLandmark;
  sceneRefs.current.selectedId = selectedLandmark?.id || null;

  useEffect(() => {
    sceneRefs.current.defcon = defconActive ? 1 : 0;
    const api = sceneRefs.current.liveApi;
    if (api) api.setDefcon(defconActive);
  }, [defconActive]);

  useEffect(() => {
    sceneRefs.current.filters = layerFilters;
    const api = sceneRefs.current.liveApi;
    if (api) api.applyFilters(layerFilters);
  }, [layerFilters]);

  useEffect(() => {
    if (!focusTrigger) return;
    const api = sceneRefs.current.liveApi;
    if (api) api.focusLandmark(focusTrigger.x, focusTrigger.z);
  }, [focusTrigger]);

  useEffect(() => {
    const container = containerRef.current;
    const labelsEl = labelsRef.current;
    if (!container || !labelsEl) return undefined;

    setBooting(true);
    setContextLost(false);
    if (onWorkerReady) onWorkerReady(false);

    const preset = MARLEY_QUALITY_PRESETS[qualityTier] || MARLEY_QUALITY_PRESETS.BALANCED;
    const disposableGeos = [];
    const disposableMats = [];
    const disposableTexs = [];
    const disposableRTs = [];
    const trackGeo = (g) => {
      if (g?.attributes?.uv && !g.attributes.uv2) {
        g.setAttribute('uv2', g.attributes.uv);
      }
      disposableGeos.push(g);
      return g;
    };
    const trackMat = (m) => { disposableMats.push(m); return m; };
    const trackTex = (t) => { disposableTexs.push(t); return t; };

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1620);
    scene.fog = new THREE.FogExp2(0x0b1620, 0.00145);

    const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 1.5, 1600);
    camera.position.set(-24, 165, 198);
    camera.lookAt(4, 2, 2);

    const dpr = Math.min(window.devicePixelRatio || 1, preset.maxDpr);
    const renderer = new THREE.WebGLRenderer({
      antialias: preset.key !== 'LITE',
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(dpr);
    renderer.shadowMap.enabled = preset.key !== 'LITE';
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.78;
    renderer.outputEncoding = THREE.sRGBEncoding;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (e) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored, false);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.rotateSpeed = 0.68;
    controls.zoomSpeed = 0.9;
    controls.maxPolarAngle = Math.PI / 2 - 0.1;
    controls.minDistance = 58;
    controls.maxDistance = 390;
    controls.target.set(4, 2, 2);

    gsap.to(camera.position, {
      x: -14,
      y: 126,
      z: 162,
      duration: 1.35,
      ease: 'power3.out',
    });

    // Calibrated lighting + PMREM bounce across ALL quality tiers
    const sunDir = new THREE.Vector3(-0.75, 0.54, 0.38).normalize();
    let envRT = null;
    try {
      const pmremGen = new THREE.PMREMGenerator(renderer);
      pmremGen.compileEquirectangularShader();
      const iblCvs = document.createElement('canvas');
      iblCvs.width = 128;
      iblCvs.height = 64;
      const ctx = iblCvs.getContext('2d');
      const g = ctx.createLinearGradient(0, 0, 0, 64);
      g.addColorStop(0.0, '#213a56');
      g.addColorStop(0.45, '#597d99');
      g.addColorStop(0.55, '#8c775c');
      g.addColorStop(1.0, '#121d26');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 64);
      const eqTex = new THREE.CanvasTexture(iblCvs);
      eqTex.mapping = THREE.EquirectangularReflectionMapping;
      eqTex.encoding = THREE.sRGBEncoding;
      envRT = pmremGen.fromEquirectangular(eqTex);
      disposableRTs.push(envRT);
      scene.environment = envRT.texture;
      eqTex.dispose();
      pmremGen.dispose();
    } catch {
      envRT = null;
    }

    const hemiLight = new THREE.HemisphereLight(0xaad0ee, 0x4a3f2f, 1.18);
    scene.add(hemiLight);
    const ambLight = new THREE.AmbientLight(0x90b4d0, 0.48);
    scene.add(ambLight);

    const keyLight = new THREE.DirectionalLight(0xffe7c4, 2.9);
    keyLight.position.copy(sunDir).multiplyScalar(235);
    keyLight.castShadow = preset.key !== 'LITE';
    keyLight.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize);
    keyLight.shadow.radius = 3.0;
    keyLight.shadow.camera.left = -135;
    keyLight.shadow.camera.right = 135;
    keyLight.shadow.camera.top = 110;
    keyLight.shadow.camera.bottom = -110;
    keyLight.shadow.camera.near = 40;
    keyLight.shadow.camera.far = 480;
    keyLight.shadow.bias = -0.00025;
    keyLight.shadow.normalBias = 0.03;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x709ec4, 0.48);
    fillLight.position.set(140, 80, -120);
    scene.add(fillLight);

    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const tableTexs = createMarleyWarTableTextures(preset.textureSize, maxAniso);
    Object.values(tableTexs).forEach(trackTex);

    const { mesh: voidGridMesh, mat: voidGridMat } = createVoidGridFloor(trackGeo, trackMat);
    scene.add(voidGridMesh);

    let activeCols = Math.min(180, preset.terrainGrid);
    let activeRows = Math.round(activeCols * (LIBERIO_SLAB_D / LIBERIO_SLAB_W));
    let activeHeightData = null;

    function sampleCurrentHeight(x, z) {
      if (!activeHeightData) return sampleLiberioHeight(x, z);
      const u = (x + LIBERIO_SLAB_W * 0.5) / LIBERIO_SLAB_W;
      const v = (z + LIBERIO_SLAB_D * 0.5) / LIBERIO_SLAB_D;
      const gx = Math.max(0, Math.min(activeCols - 1, Math.round(u * (activeCols - 1))));
      const gz = Math.max(0, Math.min(activeRows - 1, Math.round(v * (activeRows - 1))));
      return activeHeightData[gz * activeCols + gx];
    }

    // --- TERRAIN MESH & STRATIFIED EARTH / SEA CUTAWAY SKIRT ---
    const terrainMat = trackMat(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        normalMap: tableTexs.terrainNormalMap,
        normalScale: new THREE.Vector2(0.9, 0.9),
        roughnessMap: tableTexs.terrainRoughnessMap,
        aoMap: tableTexs.terrainAOMap,
        aoMapIntensity: 0.42,
        roughness: 0.90,
        metalness: 0.0,
        envMapIntensity: 0.30,
      })
    );
    const terrainMesh = new THREE.Mesh(buildPlaceholderGeometry(activeCols, activeRows), terrainMat);
    terrainMesh.castShadow = true;
    terrainMesh.receiveShadow = true;
    scene.add(terrainMesh);

    const cutawaySkirt = createCutawayEarthSlabSkirt({
      width: LIBERIO_SLAB_W,
      depth: LIBERIO_SLAB_D,
      height: LIBERIO_SLAB_HEIGHT,
      waterSurfaceY: 0.0,
      seabedY: -4.2,
      coastXAtZ: evalLiberioCoastX,
      normalMap: tableTexs.masonryNormalMap,
      roughnessMap: tableTexs.masonryRoughnessMap,
      aoMap: tableTexs.masonryAOMap,
      trackGeo,
      trackMat,
    });
    scene.add(cutawaySkirt);

    // Harbor Ocean Surface (transparent above seabed so coastal sand/navy steps read crisply)
    const waterUniforms = {
      uTime: { value: 0 },
      uDefcon: { value: sceneRefs.current.defcon },
      uRadarVis: { value: sceneRefs.current.filters?.radar ? 1 : 0 },
      uSunDir: { value: sunDir.clone() },
    };
    const { waterMesh } = createWaterSlabMesh({
      width: LIBERIO_SLAB_W,
      depth: LIBERIO_SLAB_D,
      uniforms: waterUniforms,
      trackGeo,
      trackMat,
    });
    waterMesh.position.y = 0.0;
    scene.add(waterMesh);

    // --- SHARED PBR ARCHITECTURAL MATERIALS ---
    const limestoneMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xc9beab,
        normalMap: tableTexs.masonryNormalMap,
        normalScale: new THREE.Vector2(0.8, 0.8),
        roughnessMap: tableTexs.masonryRoughnessMap,
        aoMap: tableTexs.masonryAOMap,
        aoMapIntensity: 0.45,
        roughness: 0.85,
        metalness: 0.03,
      })
    );
    const weatheredWallMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xb1a898,
        normalMap: tableTexs.masonryNormalMap,
        normalScale: new THREE.Vector2(0.9, 0.9),
        roughnessMap: tableTexs.masonryRoughnessMap,
        aoMap: tableTexs.masonryAOMap,
        aoMapIntensity: 0.5,
        roughness: 0.88,
        metalness: 0.02,
      })
    );
    const travertineMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd6cab3,
        normalMap: tableTexs.masonryNormalMap,
        normalScale: new THREE.Vector2(0.75, 0.75),
        roughnessMap: tableTexs.masonryRoughnessMap,
        aoMap: tableTexs.masonryAOMap,
        aoMapIntensity: 0.46,
        roughness: 0.82,
        metalness: 0.04,
      })
    );
    const brickMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x9b5d47,
        normalMap: tableTexs.masonryNormalMap,
        normalScale: new THREE.Vector2(0.82, 0.82),
        roughnessMap: tableTexs.masonryRoughnessMap,
        aoMap: tableTexs.masonryAOMap,
        aoMapIntensity: 0.45,
        roughness: 0.88,
        metalness: 0.02,
      })
    );
    const slateRoofMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3b4856,
        normalMap: tableTexs.roofNormalMap,
        normalScale: new THREE.Vector2(0.88, 0.88),
        roughnessMap: tableTexs.roofRoughnessMap,
        roughness: 0.76,
        metalness: 0.06,
      })
    );
    const brassMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xc29f64,
        normalMap: tableTexs.brassNormalMap,
        normalScale: new THREE.Vector2(0.45, 0.45),
        roughnessMap: tableTexs.brassRoughnessMap,
        metalness: 0.72,
        roughness: 0.34,
      })
    );
    const ironMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3d444d, roughness: 0.58, metalness: 0.62 }));

    // =========================================================================
    // LAYER 1: INTERNMENT PERIMETER WALL, WATCHTOWERS & MAIN CHECKPOINT GATE
    // =========================================================================
    const perimeterGroup = new THREE.Group();
    scene.add(perimeterGroup);

    const wallSegments = [
      // North enclosure wall (x: -96..-14 at z=-62, leaving Main Gate gap near x=-14..-4)
      { x: -57, z: -62, w: 78, d: 2.0, h: 4.8 },
      // West enclosure wall
      { x: -96, z: -25, w: 2.0, d: 76, h: 4.8 },
      // South enclosure wall (left & right of South Gate at x=-42)
      { x: -72, z: 12, w: 48, d: 2.0, h: 4.8 },
      { x: -24, z: 12, w: 26, d: 2.0, h: 4.8 },
      // East enclosure wall facing Civic Avenue (gap at Main Checkpoint Gate z=-52..-43)
      { x: -11, z: -57.5, w: 2.0, d: 11, h: 4.8 },
      { x: -11, z: -16, w: 2.0, d: 56, h: 4.8 },
    ];
    wallSegments.forEach((ws) => {
      const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(ws.w, ws.h, ws.d)), weatheredWallMat);
      mesh.position.set(ws.x, 2.0 + ws.h * 0.5, ws.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      perimeterGroup.add(mesh);
    });

    // Guard watchtowers along corners & straight walls with pitched roofs
    const towerCoords = [
      [-96, -62],
      [-55, -62],
      [-11, -62],
      [-96, -25],
      [-96, 12],
      [-48, 12],
      [-11, 12],
      [-11, -20],
    ];
    towerCoords.forEach(([tx, tz]) => {
      const baseY = sampleLiberioHeight(tx, tz);
      const tBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 6.6, 3.2)), weatheredWallMat);
      tBody.position.set(tx, baseY + 3.1, tz);
      tBody.castShadow = true;
      tBody.receiveShadow = true;
      const tRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.6, 1.8, 4)), slateRoofMat);
      tRoof.rotation.y = Math.PI / 4;
      tRoof.position.set(tx, baseY + 7.2, tz);
      tRoof.castShadow = true;
      perimeterGroup.add(tBody, tRoof);
    });

    // Main Checkpoint Gatehouse complex (-11, -48) facing the Northeast Civic Boulevard
    const gateGroup = new THREE.Group();
    const gBaseY = sampleLiberioHeight(-10, -48);
    [-3.6, 3.6].forEach((dz) => {
      const pTower = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.6, 7.2, 3.2)), travertineMat);
      pTower.position.set(0, 3.5, dz);
      pTower.castShadow = true;
      const pCap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.6, 1.8, 4)), slateRoofMat);
      pCap.rotation.y = Math.PI / 4;
      pCap.position.set(0, 7.9, dz);
      pCap.castShadow = true;
      gateGroup.add(pTower, pCap);
    });
    const gateBridge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 2.2, 5.2)), travertineMat);
    gateBridge.position.set(0, 5.2, 0);
    gateBridge.castShadow = true;
    const guardHouse = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.5, 2.6, 4.2)), brickMat);
    guardHouse.position.set(5.2, 1.2, -5.8);
    guardHouse.castShadow = true;
    gateGroup.add(gateBridge, guardHouse);
    gateGroup.position.set(-10, gBaseY, -48);
    perimeterGroup.add(gateGroup);

    // Subtle perimeter glow strip visible when INTERNMENT PERIMETER is active
    const perimGlowMat = trackMat(
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.35 })
    );
    const perimGlowStrip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(86, 0.25, 0.35)), perimGlowMat);
    perimGlowStrip.position.set(-54, 7.05, -62);
    perimeterGroup.add(perimGlowStrip);

    // =========================================================================
    // LAYER 2: TYBUR PLAZA CLASSICAL AMPHITHEATER (HERO CENTERPIECE at 16, 2)
    // =========================================================================
    const tyburGroup = new THREE.Group();
    const tyburY = sampleLiberioHeight(16, 2);
    tyburGroup.position.set(16, tyburY, 2);
    tyburGroup.scale.set(1.12, 1.0, 0.94);
    scene.add(tyburGroup);

    const outerArenaWall = new THREE.Mesh(trackGeo(createSolidRingGeo(12.2, 14.0, 4.6, 36)), travertineMat);
    outerArenaWall.castShadow = true;
    outerArenaWall.receiveShadow = true;
    const midSeatingTier = new THREE.Mesh(trackGeo(createSolidRingGeo(10.0, 12.2, 2.9, 36)), travertineMat);
    midSeatingTier.castShadow = true;
    midSeatingTier.receiveShadow = true;
    const lowerBowlTier = new THREE.Mesh(trackGeo(createSolidRingGeo(8.2, 10.0, 1.5, 32)), limestoneMat);
    lowerBowlTier.receiveShadow = true;
    tyburGroup.add(outerArenaWall, midSeatingTier, lowerBowlTier);

    // Exterior classical colonnade pilasters circling Tybur Plaza
    const pilasterGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.36, 4.8, 8));
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const pil = new THREE.Mesh(pilasterGeo, limestoneMat);
      pil.position.set(Math.cos(a) * 14.1, 2.4, Math.sin(a) * 14.1);
      pil.castShadow = true;
      tyburGroup.add(pil);
    }
    // Speaker stage podium on western rim of the pit
    const stagePodium = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 1.4, 5.2)), travertineMat);
    stagePodium.position.set(-7.6, 0.7, 0);
    stagePodium.castShadow = true;
    tyburGroup.add(stagePodium);

    // Small Classical Portico Temple NW of Tybur Plaza (0, -14)
    const portico = new THREE.Group();
    const pBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.8, 2.8, 5.2)), travertineMat);
    pBase.position.y = 1.4;
    pBase.castShadow = true;
    const pRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(4.8, 1.8, 4)), slateRoofMat);
    pRoof.rotation.y = Math.PI / 4;
    pRoof.position.y = 3.6;
    pRoof.castShadow = true;
    portico.add(pBase, pRoof);
    portico.position.set(0, sampleLiberioHeight(0, -14), -14);
    scene.add(portico);

    // =========================================================================
    // LAYER 3: CIVILIAN & INTERNMENT URBAN DISTRICTS (INSTANCED GABLE HOUSES)
    // =========================================================================
    const civilianGroup = new THREE.Group();
    scene.add(civilianGroup);

    const bldgWallGeo = trackGeo(new THREE.BoxGeometry(1.0, 1.0, 1.0));
    bldgWallGeo.translate(0, 0.5, 0);
    const bldgRoofGeo = trackGeo(new THREE.ConeGeometry(0.78, 0.58, 4));
    bldgRoofGeo.rotateY(Math.PI / 4);
    bldgRoofGeo.translate(0, 0.29, 0);

    const instWallMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        normalMap: tableTexs.masonryNormalMap,
        normalScale: new THREE.Vector2(0.75, 0.75),
        roughnessMap: tableTexs.masonryRoughnessMap,
        aoMap: tableTexs.masonryAOMap,
        aoMapIntensity: 0.45,
        roughness: 0.85,
        metalness: 0.02,
      })
    );
    const instRoofMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        normalMap: tableTexs.roofNormalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughnessMap: tableTexs.roofRoughnessMap,
        roughness: 0.76,
        metalness: 0.05,
      })
    );

    const houseSpecs = [];
    const rng = (() => {
      let s = 44219;
      return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    })();

    // A) Dense Eldian Internment Tenement Grid inside perimeter walls (leaving schoolyard (-58,-18) open)
    const intCols = Math.round(13 * (0.65 + 0.35 * preset.detailScale));
    const intRows = Math.round(10 * (0.65 + 0.35 * preset.detailScale));
    for (let r = 0; r < intRows; r++) {
      for (let c = 0; c < intCols; c++) {
        const bx = -90 + (c / (intCols - 1)) * 73 + (rng() - 0.5) * 1.4;
        const bz = -56 + (r / (intRows - 1)) * 62 + (rng() - 0.5) * 1.4;
        // Clear cobblestone avenues + central schoolyard square (-58, -18)
        if (Math.hypot((bx + 58) * 0.85, (bz + 18) * 1.15) < 10.5) continue;
        if (Math.abs(bx + 52) < 2.2 || Math.abs(bz + 34) < 2.0 || Math.abs(bz + 2) < 2.0) continue;
        houseSpecs.push({
          x: bx,
          z: bz,
          sx: 2.2 + rng() * 2.1,
          sy: 2.2 + rng() * 2.2,
          sz: 2.1 + rng() * 2.0,
          rotY: (Math.round(rng() * 3) * Math.PI) / 2 + (rng() - 0.5) * 0.08,
          zone: 'internment',
          tone: rng(),
        });
      }
    }

    // B) Grand Neoclassical Courtyard Blocks along Front Civic Boulevard & North Avenue
    const civicBlockCenters = [
      [-28, 34],
      [-28, 54],
      [-8, 36],
      [-6, 56],
      [14, 34],
      [14, 54],
      [6, -44],
      [24, -44],
      [24, -24],
    ];
    civicBlockCenters.forEach(([cx, cz]) => {
      // 4 perimeter wings around a courtyard square
      const wings = [
        [0, -4.6, 11.2, 3.2, 0],
        [0, 4.6, 11.2, 3.2, 0],
        [-4.6, 0, 3.2, 6.2, 0],
        [4.6, 0, 3.2, 6.2, 0],
      ];
      wings.forEach(([ox, oz, w, d, rot]) => {
        const wx = cx + ox;
        const wz = cz + oz;
        if (wx > evalLiberioCoastX(wz) - 6.5) return;
        houseSpecs.push({
          x: wx,
          z: wz,
          sx: w,
          sy: 3.4 + rng() * 1.4,
          sz: d,
          rotY: rot,
          zone: 'civic',
          tone: rng(),
        });
      });
    });

    const bldgInst = new THREE.InstancedMesh(bldgWallGeo, instWallMat, Math.max(1, houseSpecs.length));
    bldgInst.castShadow = true;
    bldgInst.receiveShadow = true;
    const roofInst = new THREE.InstancedMesh(bldgRoofGeo, instRoofMat, Math.max(1, houseSpecs.length));
    roofInst.castShadow = true;
    roofInst.receiveShadow = true;

    const dummy = new THREE.Object3D();
    const cIntBrick = new THREE.Color(0x9a5b44);
    const cIntPlaster = new THREE.Color(0xc4b094);
    const cIntOchre = new THREE.Color(0xb28a5e);
    const cCivicLime = new THREE.Color(0xd2c8b4);
    const cRoofSlate = new THREE.Color(0x3a4856);
    const cRoofTerra = new THREE.Color(0x884836);

    houseSpecs.forEach((b, i) => {
      const y = sampleLiberioHeight(b.x, b.z);
      dummy.position.set(b.x, y - 0.1, b.z);
      dummy.rotation.set(0, b.rotY, 0);
      dummy.scale.set(b.sx, b.sy, b.sz);
      dummy.updateMatrix();
      bldgInst.setMatrixAt(i, dummy.matrix);
      bldgInst.setColorAt(
        i,
        b.zone === 'civic'
          ? cCivicLime
          : b.tone < 0.45
          ? cIntBrick
          : b.tone < 0.8
          ? cIntPlaster
          : cIntOchre
      );

      dummy.position.set(b.x, y - 0.1 + b.sy, b.z);
      dummy.scale.set(b.sx * 1.06, Math.min(2.2, b.sy * 0.52), b.sz * 1.06);
      dummy.updateMatrix();
      roofInst.setMatrixAt(i, dummy.matrix);
      roofInst.setColorAt(i, b.zone === 'civic' ? cRoofSlate : b.tone < 0.55 ? cRoofTerra : cRoofSlate);
    });
    bldgInst.instanceMatrix.needsUpdate = true;
    if (bldgInst.instanceColor) bldgInst.instanceColor.needsUpdate = true;
    roofInst.instanceMatrix.needsUpdate = true;
    if (roofInst.instanceColor) roofInst.instanceColor.needsUpdate = true;
    civilianGroup.add(bldgInst, roofInst);

    // =========================================================================
    // LAYER 4: MARLEYAN MILITARY HQ & COASTAL BATTERIES (48, -32)
    // =========================================================================
    const militaryGroup = new THREE.Group();
    scene.add(militaryGroup);
    const hqBaseY = sampleLiberioHeight(48, -32);
    const hqCompound = new THREE.Group();
    hqCompound.position.set(48, hqBaseY, -32);

    // Low fortified garrison perimeter wall around Marleyan HQ
    [
      [0, -16, 36, 1.2],
      [0, 16, 36, 1.2],
      [-18, 0, 1.2, 32],
      [18, 0, 1.2, 32],
    ].forEach(([wx, wz, ww, wd]) => {
      const m = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(ww, 2.6, wd)), limestoneMat);
      m.position.set(wx, 1.3, wz);
      m.castShadow = true;
      m.receiveShadow = true;
      hqCompound.add(m);
    });

    // Grand multi-wing HQ palace + classical mansard roofs
    const hqParts = [
      [0, 0, 22, 4.6, 7.2],     // Central command hall
      [-9.5, 4.8, 6.2, 4.0, 9.6], // West wing
      [9.5, 4.8, 6.2, 4.0, 9.6],  // East wing
      [0, -7.2, 16, 3.6, 4.8],    // Rear barracks wing
    ];
    hqParts.forEach(([px, pz, sx, sy, sz]) => {
      const wing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(sx, sy, sz)), travertineMat);
      wing.position.set(px, sy * 0.5, pz);
      wing.castShadow = true;
      wing.receiveShadow = true;
      const roof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(sx * 0.96, 1.35, sz * 0.96)), slateRoofMat);
      roof.position.set(px, sy + 0.65, pz);
      roof.castShadow = true;
      hqCompound.add(wing, roof);
    });
    // Two coastal artillery casemates guarding the northern harbor headland
    [
      [68, -42],
      [64, -18],
    ].forEach(([bx, bz]) => {
      const bY = sampleLiberioHeight(bx, bz);
      const casemate = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.4, 2.8, 1.8, 10)), travertineMat);
      casemate.position.set(bx, bY + 0.9, bz);
      casemate.castShadow = true;
      const barrel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 4.2, 8)), brassMat);
      barrel.rotation.z = Math.PI / 2;
      barrel.position.set(bx + 2.1, bY + 1.4, bz);
      militaryGroup.add(casemate, barrel);
    });
    militaryGroup.add(hqCompound);

    // =========================================================================
    // LAYER 5: LIBERIO NAVAL PORT (PIERS, WAREHOUSES, CRANES & IRONCLAD FLEET)
    // =========================================================================
    const navalGroup = new THREE.Group();
    scene.add(navalGroup);

    // Cut-stone Quayside Pier Decks, Warehouses & Gantry Cranes along Harbor Curve
    const pierLocations = [
      { z: 6, len: 24 },
      { z: 22, len: 28 },
      { z: 38, len: 28 },
      { z: 54, len: 24 },
    ];
    const hullMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b4550, roughness: 0.54, metalness: 0.45 }));
    const deckMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x6f767d, roughness: 0.66, metalness: 0.25 }));

    pierLocations.forEach((p, idx) => {
      const cx = evalLiberioCoastX(p.z);
      const pier = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(p.len, 1.8, 4.6)), limestoneMat);
      pier.position.set(cx + p.len * 0.5 - 2.0, 0.9, p.z);
      pier.castShadow = true;
      pier.receiveShadow = true;
      navalGroup.add(pier);

      // Red-brick harbor warehouse on quayside behind pier
      if (idx < 3) {
        const wh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.2, 2.8, 10.5)), brickMat);
        wh.position.set(cx - 7.5, sampleLiberioHeight(cx - 7.5, p.z) + 1.4, p.z);
        wh.rotation.y = -0.35;
        wh.castShadow = true;
        wh.receiveShadow = true;
        const whRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(6.8, 1.6, 4)), slateRoofMat);
        whRoof.rotation.y = -0.35 + Math.PI / 4;
        whRoof.position.set(cx - 7.5, sampleLiberioHeight(cx - 7.5, p.z) + 3.5, p.z);
        navalGroup.add(wh, whRoof);
      }

      // Steel lattice gantry crane on alternate piers
      if (idx % 2 === 0) {
        const crane = buildGantryCraneGroup({ ironMat, brassMat, trackGeo });
        crane.position.set(cx + 8.5, 1.8, p.z + 1.2);
        crane.rotation.y = 0.6;
        navalGroup.add(crane);
      }

      // Moored armored cruisers berthed alongside each pier
      const dockedShip = buildWarshipGroup({ hullMat, deckMat, brassMat, trackGeo });
      dockedShip.scale.setScalar(2.4 + (idx % 2) * 0.45);
      dockedShip.position.set(cx + p.len * 0.58, 0.05, p.z + 5.2);
      dockedShip.rotation.y = Math.PI * 0.48;
      navalGroup.add(dockedShip);
    });

    // Large Flagship Battleship cruising slowly offshore in outer harbor
    const wakeMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xdcf4ff, transparent: true, opacity: 0.35, side: THREE.DoubleSide }));
    const wakeGeo = trackGeo(new THREE.BufferGeometry());
    wakeGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.08, -2.5, -2.4, 0.08, -12, 2.4, 0.08, -12], 3));
    const flagshipCurve = new THREE.CatmullRomCurve3(LIBERIO_SHIP_PATH.map(([x, z]) => new THREE.Vector3(x, 0.06, z)), false);
    const flagship = buildWarshipGroup({ hullMat, deckMat, brassMat, trackGeo });
    flagship.scale.setScalar(3.3);
    flagship.add(new THREE.Mesh(wakeGeo, wakeMat));
    navalGroup.add(flagship);

    // =========================================================================
    // LAYER 6: TRAMWAY RAILS, MOVING STREETCAR TRAM & PARK TREES
    // =========================================================================
    const railGroup = new THREE.Group();
    scene.add(railGroup);
    const tramCurve = new THREE.CatmullRomCurve3(
      LIBERIO_TRAM_PATH.map(([rx, rz]) => new THREE.Vector3(rx, sampleLiberioHeight(rx, rz) + 0.14, rz)),
      true
    );
    const railRibbon = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(tramCurve, 120, 0.2, 6, true)), brassMat);
    railGroup.add(railRibbon);

    const tramBodyMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xb97b3e, roughness: 0.55, metalness: 0.15 }));
    const tramCar = buildTramCarGroup({ bodyMat: tramBodyMat, roofMat: slateRoofMat, trackGeo });
    railGroup.add(tramCar);

    // Scattered Instanced Olive-Green Park & Courtyard Trees
    const treeGeo = trackGeo(new THREE.IcosahedronGeometry(1.15, 1));
    const treeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0 }));
    const treePositions = [];
    const targetTrees = Math.round(220 * preset.detailScale);
    let tries = 0;
    while (treePositions.length < targetTrees && tries < 1800) {
      tries++;
      const tx = (rng() - 0.5) * 210;
      const tz = (rng() - 0.5) * 150;
      if (tx > evalLiberioCoastX(tz) - 4) continue;
      // Concentrate around Tybur Park ring, Outer West lawn, and avenues
      const dTybur = Math.hypot(tx - 16, tz - 2);
      const isTyburPark = dTybur > 14.5 && dTybur < 22.5;
      const isOuterPark = tx < -98 || tz < -65;
      if (!isTyburPark && !isOuterPark && rng() > 0.16) continue;
      if (dTybur < 14.5 || Math.hypot(tx - 48, tz + 32) < 19) continue;
      if (tx > -94 && tx < -12 && tz > -60 && tz < 10 && rng() > 0.08) continue;
      treePositions.push({ x: tx, z: tz, s: 0.75 + rng() * 0.75, tint: rng() });
    }
    const treeInst = new THREE.InstancedMesh(treeGeo, treeMat, Math.max(1, treePositions.length));
    treeInst.castShadow = true;
    treeInst.receiveShadow = true;
    const cTreeA = new THREE.Color(0x3f542f);
    const cTreeB = new THREE.Color(0x52693c);
    treePositions.forEach((tr, i) => {
      const ty = sampleLiberioHeight(tr.x, tr.z);
      dummy.position.set(tr.x, ty + tr.s * 0.85, tr.z);
      dummy.rotation.set(0, i * 0.9, 0);
      dummy.scale.set(tr.s * 1.1, tr.s * 0.95, tr.s * 1.1);
      dummy.updateMatrix();
      treeInst.setMatrixAt(i, dummy.matrix);
      treeInst.setColorAt(i, tr.tint < 0.5 ? cTreeA : cTreeB);
    });
    treeInst.instanceMatrix.needsUpdate = true;
    if (treeInst.instanceColor) treeInst.instanceColor.needsUpdate = true;
    scene.add(treeInst);

    // =========================================================================
    // LAYER 7: CLICKABLE CYAN BEACONS, LEADER LINES & LABEL BADGES
    // =========================================================================
    labelsEl.innerHTML = '';
    const beaconGroup = new THREE.Group();
    scene.add(beaconGroup);
    const hitMat = trackMat(new THREE.MeshBasicMaterial({ visible: false }));
    const leaderLineMat = trackMat(new THREE.LineBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.8 }));
    const beaconEntries = [];

    LIBERIO_LANDMARKS.forEach((lm) => {
      const gy = Math.max(0.4, sampleLiberioHeight(lm.x, lm.z)) + 4.2;
      const basePos = new THREE.Vector3(lm.x, gy, lm.z);
      const labelPos = new THREE.Vector3(
        lm.x + (lm.labelOffset?.[0] || 0),
        gy + (lm.labelOffset?.[1] || 13),
        lm.z + (lm.labelOffset?.[2] || 0)
      );

      const pinGroup = new THREE.Group();
      pinGroup.position.copy(basePos);
      pinGroup.userData = lm;

      const core = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.95, 12, 10)),
        trackMat(new THREE.MeshBasicMaterial({ color: 0xe6fcff }))
      );
      const glowSprite = new THREE.Sprite(
        trackMat(
          new THREE.SpriteMaterial({
            map: tableTexs.glowTex,
            color: lm.color,
            transparent: true,
            opacity: 0.92,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          })
        )
      );
      glowSprite.scale.set(6.5, 6.5, 1);
      const hitSphere = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(7.2, 8, 8)), hitMat);
      hitSphere.userData = lm;
      pinGroup.add(core, glowSprite, hitSphere);
      beaconGroup.add(pinGroup);

      const lineGeo = trackGeo(new THREE.BufferGeometry().setFromPoints([basePos, labelPos]));
      const leaderLine = new THREE.Line(lineGeo, leaderLineMat);
      beaconGroup.add(leaderLine);

      const lbl = document.createElement('button');
      lbl.type = 'button';
      lbl.className = 'marley-pin-label';
      lbl.innerHTML = `[ ${lm.name.toUpperCase()} ]`;
      lbl.addEventListener('click', (e) => {
        e.stopPropagation();
        sceneRefs.current.onSelect?.(lm);
      });
      labelsEl.appendChild(lbl);

      beaconEntries.push({ lm, pinGroup, glowSprite, leaderLine, basePos, labelPos, el: lbl, lastOpacity: -1 });
    });

    // --- OFF-MAIN-THREAD LIBERIO TERRAIN WORKER ---
    const worker = new Worker(new URL('../../scripts/marley/liberioTerrainWorker.js', import.meta.url), { type: 'module' });
    let disposed = false;
    worker.onmessage = (ev) => {
      if (disposed) return;
      const { cols, rows, heightData, normalData, colorData, minH, maxH } = ev.data || {};
      if (!heightData || !colorData || !Number.isFinite(minH) || !Number.isFinite(maxH)) return;
      activeCols = cols;
      activeRows = rows;
      activeHeightData = heightData;

      const nextGeo = buildWorkerGeometry(cols, rows, heightData, normalData, colorData);
      const prevGeo = terrainMesh.geometry;
      terrainMesh.geometry = nextGeo;
      prevGeo.dispose();

      setBooting(false);
      if (onWorkerReady) onWorkerReady(true);
    };
    worker.onerror = () => {
      setBooting(false);
      if (onWorkerReady) onWorkerReady(true);
    };
    worker.postMessage({ gridSize: preset.terrainGrid });

    const focusLandmark = (lx, lz) => {
      const gy = Math.max(1, sampleCurrentHeight(lx, lz));
      gsap.to(camera.position, { x: lx - 14, y: gy + 58, z: lz + 72, duration: 1.15, ease: 'power3.inOut' });
      gsap.to(controls.target, { x: lx, y: gy + 2, z: lz, duration: 1.15, ease: 'power3.inOut' });
    };

    const applyFilters = (f) => {
      if (!f) return;
      waterUniforms.uRadarVis.value = f.radar ? 1.0 : 0.0;
      perimeterGroup.visible = f.perimeter !== false;
      civilianGroup.visible = f.civilian !== false;
      militaryGroup.visible = f.military !== false;
      navalGroup.visible = f.naval !== false;
      railGroup.visible = f.rails !== false;
      const showPins = f.pins !== false;
      beaconGroup.visible = showPins;
      labelsEl.style.display = showPins ? 'block' : 'none';
    };
    applyFilters(sceneRefs.current.filters);

    const setDefcon = (active) => {
      const val = active ? 1.0 : 0.0;
      gsap.to(waterUniforms.uDefcon, { value: val, duration: 0.7 });
      gsap.to(voidGridMat.uniforms.uDefcon, { value: val, duration: 0.7 });
      gsap.to(scene.fog.color, active ? { r: 0.14, g: 0.03, b: 0.03, duration: 0.7 } : { r: 0.043, g: 0.086, b: 0.125, duration: 0.7 });
    };

    sceneRefs.current.liveApi = { focusLandmark, applyFilters, setDefcon };

    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();
    let hoveredPin = null;

    const onMouseMove = (event) => {
      mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
      mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
      raycaster.setFromCamera(mouse, camera);
      const hits = raycaster.intersectObjects(beaconGroup.children, true);
      if (hits.length > 0) {
        const obj = hits[0].object.parent;
        if (hoveredPin !== obj) {
          hoveredPin = obj;
          document.body.style.cursor = 'pointer';
          gsap.to(obj.scale, { x: 1.32, y: 1.32, z: 1.32, duration: 0.25 });
        }
      } else if (hoveredPin) {
        gsap.to(hoveredPin.scale, { x: 1, y: 1, z: 1, duration: 0.25 });
        hoveredPin = null;
        document.body.style.cursor = 'default';
      }
    };

    const onMouseClick = (event) => {
      if (event.target.closest('button') || event.target.closest('a') || event.target.closest('input') || event.target.closest('label')) return;
      if (hoveredPin?.userData) {
        sceneRefs.current.onSelect?.(hoveredPin.userData);
      }
    };

    const onResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('click', onMouseClick);
    window.addEventListener('resize', onResize, false);

    // Zero-setState 60 FPS Render Loop + 3.5s Grace FPS Downgrade Monitor
    const clock = new THREE.Clock();
    const projV = new THREE.Vector3();
    let animId = null;
    let fpsFrames = 0;
    let fpsAccum = 0;
    let lowFpsStreak = 0;
    let downgraded = false;

    function animate() {
      animId = requestAnimationFrame(animate);
      const delta = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();

      fpsFrames++;
      fpsAccum += delta;
      if (fpsAccum >= 1.2) {
        const avgFps = Math.round(fpsFrames / fpsAccum);
        if (fpsRef?.current) fpsRef.current.textContent = `${avgFps} FPS`;
        if (elapsed > 3.5 && avgFps < 28 && preset.key !== 'LITE' && !downgraded) {
          lowFpsStreak++;
          if (lowFpsStreak >= 4) {
            downgraded = true;
            onSwitchTier?.(preset.key === 'ULTRA' ? 'BALANCED' : 'LITE', true);
          }
        } else {
          lowFpsStreak = 0;
        }
        fpsFrames = 0;
        fpsAccum = 0;
      }

      controls.update();
      waterUniforms.uTime.value = elapsed;

      if (railGroup.visible) {
        const t = (elapsed * 0.035) % 1;
        const pt = tramCurve.getPointAt(t);
        const lookPt = tramCurve.getPointAt((t + 0.01) % 1);
        tramCar.position.copy(pt);
        tramCar.lookAt(lookPt);
      }

      if (navalGroup.visible) {
        const sT = (elapsed * 0.022) % 1;
        const sPt = flagshipCurve.getPointAt(sT);
        const sLook = flagshipCurve.getPointAt((sT + 0.012) % 1);
        flagship.position.copy(sPt);
        flagship.lookAt(sLook);
      }

      if (beaconGroup.visible) {
        for (let i = 0; i < beaconEntries.length; i++) {
          const be = beaconEntries[i];
          const pulse = 6.2 + Math.sin(elapsed * 2.6 + i) * 0.85;
          be.glowSprite.scale.set(pulse, pulse, 1);
          projV.copy(be.labelPos).project(camera);
          const visible = projV.z >= -1 && projV.z <= 1;
          const sx = (projV.x * 0.5 + 0.5) * window.innerWidth;
          const sy = (projV.y * -0.5 + 0.5) * window.innerHeight;
          const inBounds = visible && sx > 30 && sx < window.innerWidth - 30 && sy > 60 && sy < window.innerHeight - 30;
          if (!inBounds) {
            if (be.lastOpacity !== 0) {
              be.el.style.opacity = '0';
              be.el.style.pointerEvents = 'none';
              be.lastOpacity = 0;
            }
          } else {
            be.el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
            if (be.lastOpacity !== 1) {
              be.el.style.opacity = '1';
              be.el.style.pointerEvents = 'auto';
              be.lastOpacity = 1;
            }
          }
        }
      }

      renderer.render(scene, camera);
    }
    animate();

    return () => {
      disposed = true;
      sceneRefs.current.liveApi = null;
      worker.terminate();
      if (animId) cancelAnimationFrame(animId);

      gsap.killTweensOf(camera.position);
      gsap.killTweensOf(controls.target);
      gsap.killTweensOf(waterUniforms.uDefcon);
      gsap.killTweensOf(voidGridMat.uniforms.uDefcon);
      gsap.killTweensOf(scene.fog.color);

      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('click', onMouseClick);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      document.body.style.cursor = 'default';
      labelsEl.innerHTML = '';

      terrainMesh.geometry.dispose();
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
      disposableTexs.forEach((t) => t.dispose());
      disposableRTs.forEach((rt) => rt.dispose());
      controls.dispose();
      if (renderer.domElement?.parentNode === container) container.removeChild(renderer.domElement);
      renderer.dispose();
    };
  }, [qualityTier, resetKey, onSwitchTier, fpsRef, onWorkerReady]);

  return (
    <>
      <div id="map-container" ref={containerRef} />
      <div id="labels-container" ref={labelsRef} />
      {booting && (
        <div className="paradis-boot-banner">
          <span className="paradis-boot-dot" />
          <span>INITIALIZING LIBERIO SECTOR // LOADING COASTAL CITY...</span>
        </div>
      )}
      {contextLost && (
        <div className="paradis-recovery-overlay interactive">
          <div className="paradis-recovery-card tactical-glass">
            <p className="text-[10px] tracking-[0.35em] text-amber-400 mb-2">&gt; WEBGL CONTEXT LOST</p>
            <h2 className="text-xl font-bold tracking-wider text-white mb-2">LIBERIO TELEMETRY SUSPENDED</h2>
            <p className="text-xs text-slate-300 mb-4 leading-relaxed">
              Graphics memory reset by browser. Switch to LITE quality or retry telemetry feed.
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onSwitchTier?.('LITE', false, true)}
                className="border border-sky-400 text-sky-300 px-3 py-1.5 text-xs tracking-widest hover:bg-sky-400 hover:text-black transition cursor-pointer"
              >
                [ SWITCH TO LITE ]
              </button>
              <button
                type="button"
                onClick={() => onSwitchTier?.(qualityTier, false, true)}
                className="border border-red-500 text-red-400 px-3 py-1.5 text-xs tracking-widest hover:bg-red-500 hover:text-black transition cursor-pointer"
              >
                [ RETRY ]
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
