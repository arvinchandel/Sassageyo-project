// Interactive 3D Fort Slava Diorama (MID-EAST-01 // SLAVA ACTIVE):
// Rugged coastal hill cutaway featuring the hilltop Citadel Bastion, zigzag sandbag Trench Perimeter,
// concrete pillboxes, Shell Crater Zone, curved stone-arch coastal viaduct with animated armored
// Anti-Titan Railgun train, and eastern Naval Harbor with gantry cranes & ironclad fleet.

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

import {
  SLAVA_SLAB_W,
  SLAVA_SLAB_D,
  SLAVA_SLAB_HEIGHT,
  MARLEY_QUALITY_PRESETS,
  SLAVA_LANDMARKS,
  SLAVA_TRENCH_LINES,
  SLAVA_CRATERS,
  SLAVA_VIADUCT_PATH,
  SLAVA_SHIP_PATH,
  evalSlavaCoastX,
  sampleSlavaHeight,
} from '../../scripts/marley/marleyLoreData.js';
import { createMarleyWarTableTextures } from '../../scripts/marley/marleyTextures.js';
import {
  createSplatTextureBundle,
  buildSplatDataTexture,
  createSplatTerrainMaterial,
  createProjectedDecal,
  createAlphaFoliageGeo,
} from '../../scripts/marley/terrainSplatMaterial.js';
import {
  createVoidGridFloor,
  createCutawayEarthSlabSkirt,
  createWaterSlabMesh,
  buildWarshipGroup,
  buildGantryCraneGroup,
  buildArmoredRailgunTrain,
  buildArchedViaductGroup,
} from '../../scripts/marley/dioramaBuilders.js';

function buildPlaceholderGeometry(cols, rows) {
  const geo = new THREE.PlaneGeometry(SLAVA_SLAB_W, SLAVA_SLAB_D, cols - 1, rows - 1);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colArr = new Float32Array(pos.count * 3);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = sampleSlavaHeight(x, z);
    pos.setY(i, h);

    const cx = evalSlavaCoastX(z);
    if (x > cx) {
      colArr[i * 3] = 0.04;
      colArr[i * 3 + 1] = 0.14;
      colArr[i * 3 + 2] = 0.21;
    } else if (cx - x < 16) {
      colArr[i * 3] = 0.34;
      colArr[i * 3 + 1] = 0.22;
      colArr[i * 3 + 2] = 0.09;
    } else {
      colArr[i * 3] = 0.22;
      colArr[i * 3 + 1] = 0.16;
      colArr[i * 3 + 2] = 0.07;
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
  const geo = new THREE.PlaneGeometry(SLAVA_SLAB_W, SLAVA_SLAB_D, cols - 1, rows - 1);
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

export default function FortSlavaDioramaScene({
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
    camera.position.set(-22, 168, 202);
    camera.lookAt(2, 6, 2);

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
    controls.target.set(2, 6, 2);

    gsap.to(camera.position, {
      x: -12,
      y: 128,
      z: 164,
      duration: 1.35,
      ease: 'power3.out',
    });

    const sunDir = new THREE.Vector3(-0.78, 0.50, 0.36).normalize();
    let envRT = null;
    try {
      const pmremGen = new THREE.PMREMGenerator(renderer);
      pmremGen.compileEquirectangularShader();
      const iblCvs = document.createElement('canvas');
      iblCvs.width = 128;
      iblCvs.height = 64;
      const ctx = iblCvs.getContext('2d');
      const g = ctx.createLinearGradient(0, 0, 0, 64);
      g.addColorStop(0.0, '#22384e');
      g.addColorStop(0.45, '#647f94');
      g.addColorStop(0.55, '#8f7454');
      g.addColorStop(1.0, '#121c24');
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

    const hemiLight = new THREE.HemisphereLight(0xaad0ee, 0x4d3f2c, 1.18);
    scene.add(hemiLight);
    const ambLight = new THREE.AmbientLight(0x90b4d0, 0.48);
    scene.add(ambLight);

    const keyLight = new THREE.DirectionalLight(0xffe5bc, 2.92);
    keyLight.position.copy(sunDir).multiplyScalar(240);
    keyLight.castShadow = preset.key !== 'LITE';
    keyLight.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize);
    keyLight.shadow.radius = 3.0;
    keyLight.shadow.camera.left = -138;
    keyLight.shadow.camera.right = 138;
    keyLight.shadow.camera.top = 112;
    keyLight.shadow.camera.bottom = -112;
    keyLight.shadow.camera.near = 40;
    keyLight.shadow.camera.far = 490;
    keyLight.shadow.bias = -0.00025;
    keyLight.shadow.normalBias = 0.03;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x6e9dc2, 0.46);
    fillLight.position.set(140, 82, -120);
    scene.add(fillLight);

    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const tableTexs = createMarleyWarTableTextures(preset.textureSize, maxAniso);
    Object.values(tableTexs).forEach(trackTex);
    const splatBundle = createSplatTextureBundle(Math.min(256, preset.textureSize), maxAniso);
    Object.values(splatBundle).forEach(trackTex);
    const initSplatTex = trackTex(
      new THREE.DataTexture(new Uint8Array([255, 0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0]), 2, 2, THREE.RGBAFormat)
    );
    initSplatTex.needsUpdate = true;

    const { mesh: voidGridMesh, mat: voidGridMat } = createVoidGridFloor(trackGeo, trackMat);
    scene.add(voidGridMesh);

    let activeCols = Math.min(180, preset.terrainGrid);
    let activeRows = Math.round(activeCols * (SLAVA_SLAB_D / SLAVA_SLAB_W));
    let activeHeightData = null;

    function sampleCurrentHeight(x, z) {
      if (!activeHeightData) return sampleSlavaHeight(x, z);
      const u = (x + SLAVA_SLAB_W * 0.5) / SLAVA_SLAB_W;
      const v = (z + SLAVA_SLAB_D * 0.5) / SLAVA_SLAB_D;
      const gx = Math.max(0, Math.min(activeCols - 1, Math.round(u * (activeCols - 1))));
      const gz = Math.max(0, Math.min(activeRows - 1, Math.round(v * (activeRows - 1))));
      return activeHeightData[gz * activeCols + gx];
    }

    // --- TERRAIN MESH & STRATIFIED EARTH / SEA CUTAWAY SKIRT ---
    const terrainMat = createSplatTerrainMaterial({
      splatBundle,
      splatMapTex: initSplatTex,
      normalMap: tableTexs.terrainNormalMap,
      roughnessMap: tableTexs.terrainRoughnessMap,
      aoMap: tableTexs.terrainAOMap,
      displacementScale: 0.36,
      normalScale: 1.6,
      tileScale: 22.0,
      splatStrength: 0.88,
      trackMat,
    });
    const terrainGroup = new THREE.Group();
    scene.add(terrainGroup);
    const terrainMesh = new THREE.Mesh(buildPlaceholderGeometry(activeCols, activeRows), terrainMat);
    terrainMesh.castShadow = true;
    terrainMesh.receiveShadow = true;
    terrainGroup.add(terrainMesh);

    const cutawaySkirt = createCutawayEarthSlabSkirt({
      width: SLAVA_SLAB_W,
      depth: SLAVA_SLAB_D,
      height: SLAVA_SLAB_HEIGHT,
      waterSurfaceY: 0.0,
      seabedY: -4.3,
      coastXAtZ: evalSlavaCoastX,
      normalMap: tableTexs.masonryNormalMap,
      roughnessMap: tableTexs.masonryRoughnessMap,
      aoMap: tableTexs.masonryAOMap,
      trackGeo,
      trackMat,
    });
    scene.add(cutawaySkirt);

    const waterUniforms = {
      uTime: { value: 0 },
      uDefcon: { value: sceneRefs.current.defcon },
      uRadarVis: { value: sceneRefs.current.filters?.radar ? 1 : 0 },
      uSunDir: { value: sunDir.clone() },
    };
    const { waterMesh } = createWaterSlabMesh({
      width: SLAVA_SLAB_W,
      depth: SLAVA_SLAB_D,
      uniforms: waterUniforms,
      trackGeo,
      trackMat,
    });
    waterMesh.position.y = 0.0;
    scene.add(waterMesh);

    // --- SHARED PBR ARCHITECTURAL MATERIALS ---
    const stoneMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xbcb3a1,
        normalMap: tableTexs.masonryNormalMap,
        normalScale: new THREE.Vector2(0.88, 0.88),
        roughnessMap: tableTexs.masonryRoughnessMap,
        aoMap: tableTexs.masonryAOMap,
        aoMapIntensity: 0.5,
        roughness: 0.86,
        metalness: 0.03,
      })
    );
    const concreteMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x9b968d,
        normalMap: tableTexs.masonryNormalMap,
        normalScale: new THREE.Vector2(0.75, 0.75),
        roughnessMap: tableTexs.masonryRoughnessMap,
        roughness: 0.88,
        metalness: 0.04,
      })
    );
    const brickMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xb07258,
        map: splatBundle.facadeMap,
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
        color: 0x454f58,
        normalMap: tableTexs.roofNormalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughnessMap: tableTexs.roofRoughnessMap,
        roughness: 0.78,
        metalness: 0.05,
      })
    );
    const sandbagMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xb59c72, roughness: 0.94, metalness: 0.0 }));
    const woodMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x614830, roughness: 0.92, metalness: 0.0 }));
    const ironMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x353c44, roughness: 0.52, metalness: 0.68 }));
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
    const darkVoidMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x0b0e12 }));

    // =========================================================================
    // LAYER 1: CITADEL BASTION SUMMIT FORTRESS (-6, -28)
    // =========================================================================
    const citadelGroup = new THREE.Group();
    const citY = 19.2;
    citadelGroup.position.set(-6, citY, -28);
    scene.add(citadelGroup);

    // Outer thick stone bastion curtain walls + crenellation caps
    const wallSpecs = [
      [0, -16, 48, 6.2, 2.8], // North wall
      [0, 16, 48, 6.2, 2.8],  // South wall
      [-24, 0, 2.8, 6.2, 34], // West wall
      [24, 0, 2.8, 6.2, 34],  // East wall
    ];
    wallSpecs.forEach(([wx, wz, sx, sy, sz]) => {
      const m = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(sx, sy, sz)), stoneMat);
      m.position.set(wx, sy * 0.5, wz);
      m.castShadow = true;
      m.receiveShadow = true;
      citadelGroup.add(m);
    });

    // Corner square bastions + taller central watchtower keep
    [
      [-24, -16, 7.6, 8.8],
      [24, -16, 7.6, 8.8],
      [-24, 16, 7.6, 8.2],
      [24, 16, 7.6, 8.2],
      [-10, -15, 7.2, 14.5], // Tall prominent citadel main tower
    ].forEach(([tx, tz, sz, h]) => {
      const tower = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(sz, h, sz)), stoneMat);
      tower.position.set(tx, h * 0.5, tz);
      tower.castShadow = true;
      tower.receiveShadow = true;
      const crown = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(sz + 0.8, 1.0, sz + 0.8)), concreteMat);
      crown.position.set(tx, h + 0.4, tz);
      citadelGroup.add(tower, crown);
    });

    // Recessed main gate portals on South & East curtain walls
    const sGate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.2, 3.8, 3.2)), darkVoidMat);
    sGate.position.set(0, 1.8, 16.0);
    const eGate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 3.8, 5.2)), darkVoidMat);
    eGate.position.set(24.0, 1.8, 2);
    citadelGroup.add(sGate, eGate);

    // Interior gabled barracks wings flanking the central stone courtyard
    [
      [-10, 4, 16, 4.8, 7.5],
      [10, -6, 18, 4.6, 7.0],
      [9, 7, 10, 3.8, 6.2],
    ].forEach(([bx, bz, sx, sy, sz]) => {
      const wing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(sx, sy, sz)), brickMat);
      wing.position.set(bx, sy * 0.5, bz);
      wing.castShadow = true;
      wing.receiveShadow = true;
      const roof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(Math.max(sx, sz) * 0.65, 2.2, 4)), slateRoofMat);
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(sx / Math.max(sx, sz), 1, sz / Math.max(sx, sz));
      roof.position.set(bx, sy + 1.05, bz);
      roof.castShadow = true;
      citadelGroup.add(wing, roof);
    });

    // =========================================================================
    // LAYER 2: TRENCH PERIMETER (SANDBAGS, DUCKBOARDS, PILLBOXES & WIRE)
    // =========================================================================
    const trenchGroup = new THREE.Group();
    scene.add(trenchGroup);

    const bagGeo = trackGeo(new THREE.BoxGeometry(1.1, 0.55, 0.72));
    const bagPositions = [];
    SLAVA_TRENCH_LINES.forEach((pts) => {
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, az] = pts[i];
        const [bx, bz] = pts[i + 1];
        const len = Math.hypot(bx - ax, bz - az);
        const angle = Math.atan2(bz - az, bx - ax);
        const nx = -Math.sin(angle);
        const nz = Math.cos(angle);
        const count = Math.max(3, Math.floor(len / 1.45));
        for (let s = 0; s <= count; s++) {
          const t = s / count;
          const px = ax + (bx - ax) * t;
          const pz = az + (bz - az) * t;
          // Sandbag parapets along both rims
          bagPositions.push({ x: px + nx * 1.9, z: pz + nz * 1.9, rot: -angle });
          bagPositions.push({ x: px - nx * 1.9, z: pz - nz * 1.9, rot: -angle });
        }
        // Timber duckboard floor plank running along trench segment
        const duck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(len, 0.18, 1.35)), woodMat);
        const mx = (ax + bx) * 0.5;
        const mz = (az + bz) * 0.5;
        duck.position.set(mx, sampleSlavaHeight(mx, mz) + 0.12, mz);
        duck.rotation.y = -angle;
        trenchGroup.add(duck);
      }
    });

    const bagInst = new THREE.InstancedMesh(bagGeo, sandbagMat, Math.max(1, bagPositions.length));
    bagInst.castShadow = true;
    bagInst.receiveShadow = true;
    const dummy = new THREE.Object3D();
    bagPositions.forEach((bp, i) => {
      const y = sampleSlavaHeight(bp.x, bp.z);
      dummy.position.set(bp.x, y + 0.25, bp.z);
      dummy.rotation.set(0, bp.rot, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      bagInst.setMatrixAt(i, dummy.matrix);
    });
    bagInst.instanceMatrix.needsUpdate = true;
    trenchGroup.add(bagInst);

    // Concrete machine-gun pillboxes with dark horizontal firing slits
    [
      [-64, 4],
      [-54, 34],
      [-34, -2],
      [-26, 26],
      [-2, 22],
    ].forEach(([px, pz]) => {
      const py = sampleSlavaHeight(px, pz);
      const box = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.8, 2.6, 4.2)), concreteMat);
      box.position.set(px, py + 1.2, pz);
      box.castShadow = true;
      box.receiveShadow = true;
      const slit = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.45, 0.4)), darkVoidMat);
      slit.position.set(px, py + 1.55, pz + 2.05);
      trenchGroup.add(box, slit);
    });

    // Timber lookout watchtower flanking NW ridge behind the trenches
    const wtY = sampleSlavaHeight(-58, -32);
    const wtDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 0.5, 3.2)), woodMat);
    wtDeck.position.set(-58, wtY + 6.4, -32);
    wtDeck.castShadow = true;
    [
      [-1.2, -1.2],
      [1.2, -1.2],
      [-1.2, 1.2],
      [1.2, 1.2],
    ].forEach(([ox, oz]) => {
      const leg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 6.4, 0.32)), woodMat);
      leg.position.set(-58 + ox, wtY + 3.2, -32 + oz);
      trenchGroup.add(leg);
    });
    const wtRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.6, 1.4, 4)), woodMat);
    wtRoof.rotation.y = Math.PI / 4;
    wtRoof.position.set(-58, wtY + 7.4, -32);
    trenchGroup.add(wtDeck, wtRoof);

    // =========================================================================
    // LAYER 3: CURVED STONE-ARCH VIADUCT & ARMORED ANTI-TITAN RAILGUN TRAIN
    // =========================================================================
    const railGroup = new THREE.Group();
    scene.add(railGroup);
    const viaductDeckY = 11.4;
    const viaductCurve = new THREE.CatmullRomCurve3(
      SLAVA_VIADUCT_PATH.map(([rx, rz]) => new THREE.Vector3(rx, viaductDeckY, rz)),
      false
    );

    const viaductGroup = buildArchedViaductGroup({
      curve: viaductCurve,
      deckY: viaductDeckY,
      sampleHeight: sampleSlavaHeight,
      stoneMat,
      concreteMat,
      railMat: brassMat,
      woodMat,
      trackGeo,
    });
    railGroup.add(viaductGroup);

    // Animated Armored Steam Locomotive + Anti-Titan Heavy Railgun Flatcar + Ammo Boxcar
    const artilleryGroup = new THREE.Group();
    scene.add(artilleryGroup);

    const { train: railTrain, railgunTurret } = buildArmoredRailgunTrain({
      ironMat,
      brassMat,
      woodMat,
      darkMat: trackMat(new THREE.MeshStandardMaterial({ color: 0x1d2228, roughness: 0.55, metalness: 0.55 })),
      trackGeo,
    });
    artilleryGroup.add(railTrain);

    // Flanking ridge heavy coastal gun emplacements around Citadel Bastion
    [
      [-40, -24],
      [26, -12],
      [4, -8],
    ].forEach(([gx, gz]) => {
      const gy = sampleSlavaHeight(gx, gz);
      const pad = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.4, 2.8, 1.4, 12)), concreteMat);
      pad.position.set(gx, gy + 0.6, gz);
      pad.castShadow = true;
      const gun = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.25, 4.6, 8)), brassMat);
      gun.rotation.z = Math.PI / 2 - 0.3;
      gun.position.set(gx + 1.8, gy + 1.8, gz);
      artilleryGroup.add(pad, gun);
    });

    // =========================================================================
    // LAYER 4: EASTERN NAVAL HARBOR (PIERS, WAREHOUSES, CRANES & FLEET)
    // =========================================================================
    const navalGroup = new THREE.Group();
    scene.add(navalGroup);

    const hullMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b4550, roughness: 0.54, metalness: 0.45 }));
    const deckMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x6f767d, roughness: 0.66, metalness: 0.25 }));

    [
      { z: 16, len: 24 },
      { z: 36, len: 28 },
      { z: 54, len: 22 },
    ].forEach((p, idx) => {
      const cx = evalSlavaCoastX(p.z);
      const pier = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(p.len, 1.7, 4.4)), stoneMat);
      pier.position.set(cx + p.len * 0.5 - 2.0, 0.85, p.z);
      pier.castShadow = true;
      pier.receiveShadow = true;
      navalGroup.add(pier);

      if (idx < 2) {
        const wh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.8, 2.6, 9.6)), brickMat);
        wh.position.set(cx - 7.0, sampleSlavaHeight(cx - 7.0, p.z) + 1.2, p.z);
        wh.castShadow = true;
        const whRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(6.2, 1.5, 4)), slateRoofMat);
        whRoof.rotation.y = Math.PI / 4;
        whRoof.position.set(cx - 7.0, sampleSlavaHeight(cx - 7.0, p.z) + 3.2, p.z);
        navalGroup.add(wh, whRoof);

        const crane = buildGantryCraneGroup({ ironMat, brassMat, trackGeo });
        crane.position.set(cx + 8.0, 1.7, p.z + 1.0);
        crane.rotation.y = 0.55;
        navalGroup.add(crane);
      }

      const ship = buildWarshipGroup({ hullMat, deckMat, brassMat, trackGeo, trackMat });
      ship.scale.setScalar(2.3 + (idx % 2) * 0.5);
      ship.position.set(cx + p.len * 0.56, 0.05, p.z + 5.0);
      ship.rotation.y = Math.PI * 0.48;
      navalGroup.add(ship);
    });

    const wakeMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xdcf4ff, transparent: true, opacity: 0.35, side: THREE.DoubleSide }));
    const wakeGeo = trackGeo(new THREE.BufferGeometry());
    wakeGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.08, -2.5, -2.4, 0.08, -11.5, 2.4, 0.08, -11.5], 3));
    const patrolCurve = new THREE.CatmullRomCurve3(SLAVA_SHIP_PATH.map(([x, z]) => new THREE.Vector3(x, 0.06, z)), false);
    const patrolShip = buildWarshipGroup({ hullMat, deckMat, brassMat, trackGeo, trackMat });
    patrolShip.scale.setScalar(3.1);
    patrolShip.add(new THREE.Mesh(wakeGeo, wakeMat));
    navalGroup.add(patrolShip);

    // =========================================================================
    // LAYER 5: AIRDROP ZONES & CLICKABLE CYAN BEACON CALLOUTS
    // =========================================================================
    const airdropGroup = new THREE.Group();
    scene.add(airdropGroup);
    const dropRingGeo = trackGeo(new THREE.RingGeometry(5.6, 6.2, 32));
    const dropRingMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffaa00, transparent: true, opacity: 0.48, side: THREE.DoubleSide }));
    const dropRings = [];
    [
      [-6, -28],
      [-44, 46],
      [-62, 2],
    ].forEach(([dx, dz]) => {
      const rm = new THREE.Mesh(dropRingGeo, dropRingMat);
      rm.rotation.x = -Math.PI / 2;
      rm.position.set(dx, sampleSlavaHeight(dx, dz) + 0.85, dz);
      airdropGroup.add(rm);
      dropRings.push({ mesh: rm, x: dx, z: dz });
    });

    labelsEl.innerHTML = '';
    const beaconGroup = new THREE.Group();
    scene.add(beaconGroup);
    const hitMat = trackMat(new THREE.MeshBasicMaterial({ visible: false }));
    const leaderLineMat = trackMat(new THREE.LineBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.82 }));
    const beaconEntries = [];

    SLAVA_LANDMARKS.forEach((lm) => {
      const gy = Math.max(0.4, sampleSlavaHeight(lm.x, lm.z)) + (lm.id === 'anti-titan-railgun' ? 3.5 : 2.8);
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

    // Alpha-masked barbed wire entanglements lining outer trench parapets
    const wireMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: splatBundle.wireAlphaTex,
        alphaTest: 0.35,
        transparent: true,
        side: THREE.DoubleSide,
      })
    );
    SLAVA_TRENCH_LINES.forEach((pts) => {
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, az] = pts[i];
        const [bx, bz] = pts[i + 1];
        const len = Math.hypot(bx - ax, bz - az);
        const angle = Math.atan2(bz - az, bx - ax);
        const mx = (ax + bx) * 0.5 - Math.sin(angle) * 3.1;
        const mz = (az + bz) * 0.5 + Math.cos(angle) * 3.1;
        const wireStrip = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(len, 1.35)), wireMat);
        wireStrip.position.set(mx, sampleSlavaHeight(mx, mz) + 0.72, mz);
        wireStrip.rotation.y = -angle;
        trenchGroup.add(wireStrip);
      }
    });

    // Alpha-cutout coastal scrub bushes & hillside pines
    const scrubGeo = createAlphaFoliageGeo(2.2, trackGeo);
    const scrubMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: splatBundle.foliageTex,
        alphaTest: 0.45,
        side: THREE.DoubleSide,
        roughness: 0.94,
        metalness: 0,
      })
    );
    const scrubPts = [];
    const sRng = (() => {
      let s = 88123;
      return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    })();
    for (let i = 0; i < 260 && scrubPts.length < Math.round(130 * preset.detailScale); i++) {
      const sx = -108 + sRng() * 145;
      const sz = -72 + sRng() * 118;
      if (sx > evalSlavaCoastX(sz) - 18) continue;
      if (Math.hypot(sx + 6, sz + 28) < 28) continue;
      if (sz > 32 && sx < -10) continue;
      scrubPts.push({ x: sx, z: sz, s: 0.65 + sRng() * 0.65 });
    }
    const scrubInst = new THREE.InstancedMesh(scrubGeo, scrubMat, Math.max(1, scrubPts.length));
    const sColorA = new THREE.Color(0x52613a);
    const sColorB = new THREE.Color(0x6b7040);
    scrubPts.forEach((sp, i) => {
      const sy = sampleSlavaHeight(sp.x, sp.z);
      dummy.position.set(sp.x, sy - 0.1, sp.z);
      dummy.rotation.set(0, i * 1.15, 0);
      dummy.scale.set(sp.s, sp.s * 0.9, sp.s);
      dummy.updateMatrix();
      scrubInst.setMatrixAt(i, dummy.matrix);
      scrubInst.setColorAt(i, i % 2 === 0 ? sColorA : sColorB);
    });
    scrubInst.instanceMatrix.needsUpdate = true;
    if (scrubInst.instanceColor) scrubInst.instanceColor.needsUpdate = true;
    terrainGroup.add(scrubInst);

    // Projected Terrain Decals: Scorched Blast Rings inside EVERY shell crater + Harbor Dock Soot
    SLAVA_CRATERS.forEach(([cx, cz, cr]) => {
      terrainGroup.add(
        createProjectedDecal({
          x: cx,
          z: cz,
          width: cr * 2.55,
          depth: cr * 2.55,
          rotY: cx * 0.37,
          tex: splatBundle.decalScorchTex,
          sampleHeight: sampleSlavaHeight,
          yOffset: 0.16,
          opacity: 0.72,
          segs: 5,
          trackGeo,
          trackMat,
        })
      );
    });
    [16, 36].forEach((pz) => {
      const cx = evalSlavaCoastX(pz);
      navalGroup.add(
        createProjectedDecal({
          x: cx - 5.2,
          z: pz,
          width: 15,
          depth: 12,
          tex: splatBundle.decalStainTex,
          sampleHeight: sampleSlavaHeight,
          yOffset: 0.16,
          opacity: 0.56,
          segs: 3,
          trackGeo,
          trackMat,
        })
      );
    });

    // --- OFF-MAIN-THREAD FORT SLAVA TERRAIN WORKER ---
    const worker = new Worker(new URL('../../scripts/marley/slavaTerrainWorker.js', import.meta.url), { type: 'module' });
    let disposed = false;
    worker.onmessage = (ev) => {
      if (disposed) return;
      const { cols, rows, heightData, normalData, colorData, splatData, minH, maxH } = ev.data || {};
      if (!heightData || !colorData || !Number.isFinite(minH) || !Number.isFinite(maxH)) return;
      activeCols = cols;
      activeRows = rows;
      activeHeightData = heightData;

      if (splatData && terrainMat.userData.splatUniformRef) {
        const nextSplatTex = trackTex(buildSplatDataTexture(cols, rows, splatData));
        terrainMat.userData.splatUniformRef.value = nextSplatTex;
      }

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
      const gy = Math.max(2, sampleCurrentHeight(lx, lz));
      gsap.to(camera.position, { x: lx - 14, y: gy + 58, z: lz + 74, duration: 1.15, ease: 'power3.inOut' });
      gsap.to(controls.target, { x: lx, y: gy + 2, z: lz, duration: 1.15, ease: 'power3.inOut' });
    };

    const applyFilters = (f) => {
      if (!f) return;
      waterUniforms.uRadarVis.value = f.radar ? 1.0 : 0.0;
      trenchGroup.visible = f.trenches !== false;
      artilleryGroup.visible = f.artillery !== false;
      navalGroup.visible = f.naval !== false;
      railGroup.visible = f.rails !== false;
      airdropGroup.visible = f.airdrop !== false;
      gsap.to(terrainGroup.scale, { y: f.relief !== false ? 1.0 : 0.35, duration: 0.6, ease: 'power2.out' });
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

      if (artilleryGroup.visible) {
        const trT = 0.56 + Math.sin(elapsed * 0.16) * 0.22;
        const pt = viaductCurve.getPointAt(trT);
        const lookPt = viaductCurve.getPointAt(Math.min(0.99, trT + 0.012));
        railTrain.position.set(pt.x, pt.y + 0.22, pt.z);
        railTrain.lookAt(lookPt.x, lookPt.y + 0.22, lookPt.z);
        railgunTurret.rotation.y = Math.sin(elapsed * 0.72) * 0.45;
      }

      if (navalGroup.visible) {
        const sT = (elapsed * 0.024) % 1;
        const sPt = patrolCurve.getPointAt(sT);
        const sLook = patrolCurve.getPointAt((sT + 0.012) % 1);
        patrolShip.position.copy(sPt);
        patrolShip.lookAt(sLook);
      }

      if (airdropGroup.visible) {
        for (let i = 0; i < dropRings.length; i++) {
          const s = 1 + Math.sin(elapsed * 2.8 + i) * 0.15;
          dropRings[i].mesh.scale.set(s, s, 1);
        }
      }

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
      gsap.killTweensOf(terrainGroup.scale);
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
          <span>INITIALIZING FORT SLAVA // LOADING SIEGE DIORAMA...</span>
        </div>
      )}
      {contextLost && (
        <div className="paradis-recovery-overlay interactive">
          <div className="paradis-recovery-card tactical-glass">
            <p className="text-[10px] tracking-[0.35em] text-amber-400 mb-2">&gt; WEBGL CONTEXT LOST</p>
            <h2 className="text-xl font-bold tracking-wider text-white mb-2">FORT SLAVA TELEMETRY SUSPENDED</h2>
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
