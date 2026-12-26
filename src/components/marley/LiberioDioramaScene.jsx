// Interactive 3D Liberio Coastal City Diorama (MARLEY-02 // LIBERIO ACTIVE — 420x294 Metropolis):
// Sprawling canon-accurate Season 4 city featuring:
// • 500+ detailed European gabled buildings (facade window atlas, stone plinths, chimneys, gable roofs)
// • Internment Zone, Liberio Hospital (garden & Falco bench), Yeager Residence, Main Checkpoint Gate
// • Tybur Plaza (colonnade, stage, seating, fountain), Classical Pavilion, Eren's Transformation Basement
// • Marleyan HQ, Neo-Gothic Cathedral Bell Spire, Suburban Farmhouses & Windmill
// • Multi-modal transport: 2 Streetcar Trams, 4 Vintage Motorcars, Supply Carts, Inland Black Steam
//   Freight Train with smoke puffs, Marleyan Zeppelin Airship, 5 Dreadnoughts, 3 Tugboats & Gulls!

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
  LIBERIO_FREIGHT_PATH,
  LIBERIO_SHIP_PATH,
  evalLiberioCoastX,
  sampleLiberioHeight,
} from '../../scripts/marley/marleyLoreData.js';
import { createMarleyWarTableTextures } from '../../scripts/marley/marleyTextures.js';
import {
  createSplatTextureBundle,
  buildSplatDataTexture,
  createSplatTerrainMaterial,
  createProjectedDecal,
  createAlphaFoliageGeo,
  createGableRoofGeo,
} from '../../scripts/marley/terrainSplatMaterial.js';
import {
  createVoidGridFloor,
  createCutawayEarthSlabSkirt,
  createAnimatedHarborWater,
  buildWarshipGroup,
  buildGantryCraneGroup,
  buildTramCarGroup,
  buildWoodenCartGroup,
  buildBlackSteamTrain,
  buildVintageCarGroup,
  buildHarborTugGroup,
  buildZeppelinGroup,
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
    pos.setY(i, sampleLiberioHeight(x, z));
    const cx = evalLiberioCoastX(z);
    if (x > cx) {
      colArr[i * 3] = 0.03;
      colArr[i * 3 + 1] = 0.11;
      colArr[i * 3 + 2] = 0.17;
    } else if (x < -174 || z < -108) {
      colArr[i * 3] = 0.13;
      colArr[i * 3 + 1] = 0.19;
      colArr[i * 3 + 2] = 0.07;
    } else {
      colArr[i * 3] = 0.21;
      colArr[i * 3 + 1] = 0.19;
      colArr[i * 3 + 2] = 0.16;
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

// Strict spatial exclusion keeping instanced tenements clear of streets, Hospital, Yeager House, and Schoolyard
function isInsideCityExclusion(bx, bz) {
  if (bx > -176 && bx < -32) {
    if (Math.abs(bx + 104) < 5.6) return true; // Main vertical street
    if (Math.abs(bz + 44) < 5.8) return true;  // Cross ave to Main Gate
    if (Math.abs(bz + 14) < 4.5) return true;  // Inner schoolyard north street
    if (Math.abs(bz - 34) < 4.5) return true;  // Lower internment avenue
    if (bx > -108 && bx < -56 && bz > -98 && bz < -50) return true; // Liberio Hospital compound & garden
    if (Math.hypot(bx + 104, bz - 14) < 20.5) return true;          // Central gravel schoolyard
    if (Math.hypot(bx + 144, bz + 56) < 12.5) return true;          // Yeager Residence & clinic
  }
  return false;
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
    scene.fog = new THREE.FogExp2(0x0b1620, 0.00095);

    const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 1.5, 2400);
    camera.position.set(-54, 268, 340);
    camera.lookAt(0, 2, -4);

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
    renderer.toneMappingExposure = 0.80;
    renderer.outputEncoding = THREE.sRGBEncoding;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (e) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => setContextLost(false);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored, false);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.rotateSpeed = 0.68;
    controls.zoomSpeed = 0.95;
    controls.maxPolarAngle = Math.PI / 2 - 0.08;
    controls.minDistance = 42;
    controls.maxDistance = 680;
    controls.target.set(0, 2, -4);

    gsap.to(camera.position, {
      x: -36,
      y: 202,
      z: 278,
      duration: 1.4,
      ease: 'power3.out',
    });

    // Global Illumination-inspired golden-hour lighting + rich PMREM sky/sun dome across ALL tiers
    const sunDir = new THREE.Vector3(-0.74, 0.48, 0.46).normalize();
    let envRT = null;
    try {
      const pmremGen = new THREE.PMREMGenerator(renderer);
      pmremGen.compileEquirectangularShader();
      const iblCvs = document.createElement('canvas');
      iblCvs.width = 256;
      iblCvs.height = 128;
      const ctx = iblCvs.getContext('2d');
      const g = ctx.createLinearGradient(0, 0, 0, 128);
      g.addColorStop(0.0, '#1e3c5c');
      g.addColorStop(0.38, '#5f8fb2');
      g.addColorStop(0.50, '#d6b488');
      g.addColorStop(0.60, '#8a6c4c');
      g.addColorStop(1.0, '#141f2a');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 256, 128);
      const sunGlow = ctx.createRadialGradient(54, 48, 2, 54, 48, 36);
      sunGlow.addColorStop(0, 'rgba(255,244,210,1)');
      sunGlow.addColorStop(1, 'rgba(255,210,140,0)');
      ctx.fillStyle = sunGlow;
      ctx.fillRect(0, 0, 256, 128);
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

    const hemiLight = new THREE.HemisphereLight(0xaad4f5, 0x5c4a36, 1.38);
    scene.add(hemiLight);
    const ambLight = new THREE.AmbientLight(0x9ab8d4, 0.52);
    scene.add(ambLight);

    const keyLight = new THREE.DirectionalLight(0xffe0ac, 3.15);
    keyLight.position.copy(sunDir).multiplyScalar(380);
    keyLight.castShadow = preset.key !== 'LITE';
    keyLight.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize);
    keyLight.shadow.radius = 3.5;
    keyLight.shadow.camera.left = -225;
    keyLight.shadow.camera.right = 225;
    keyLight.shadow.camera.top = 175;
    keyLight.shadow.camera.bottom = -175;
    keyLight.shadow.camera.near = 60;
    keyLight.shadow.camera.far = 780;
    keyLight.shadow.bias = -0.00028;
    keyLight.shadow.normalBias = 0.04;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x88b4dc, 0.68);
    fillLight.position.set(220, 110, -180);
    scene.add(fillLight);

    const giBounceLight = new THREE.PointLight(0xffcb88, 1.4, 260, 1.6);
    giBounceLight.position.set(22, 36, -12);
    scene.add(giBounceLight);

    const titanBreachLight = new THREE.PointLight(0xffb438, 2.4, 48, 1.8);
    titanBreachLight.position.set(7.5, 5.2, -16);
    scene.add(titanBreachLight);

    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const tableTexs = createMarleyWarTableTextures(preset.textureSize, maxAniso);
    Object.values(tableTexs).forEach(trackTex);
    const splatBundle = createSplatTextureBundle(Math.min(256, preset.textureSize), maxAniso);
    Object.values(splatBundle).forEach(trackTex);
    const initSplatTex = trackTex(
      new THREE.DataTexture(new Uint8Array([0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0, 255]), 2, 2, THREE.RGBAFormat)
    );
    initSplatTex.needsUpdate = true;

    const { mesh: voidGridMesh, mat: voidGridMat } = createVoidGridFloor(trackGeo, trackMat);
    voidGridMesh.scale.setScalar(1.6);
    scene.add(voidGridMesh);

    let activeCols = Math.min(208, preset.terrainGrid);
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

    // --- TERRAIN MESH (SPLATTING + DISPLACEMENT + TILE COLOR VARIATION) ---
    const terrainMat = createSplatTerrainMaterial({
      splatBundle,
      splatMapTex: initSplatTex,
      normalMap: tableTexs.terrainNormalMap,
      roughnessMap: tableTexs.terrainRoughnessMap,
      aoMap: tableTexs.terrainAOMap,
      displacementScale: 0.16,
      normalScale: 1.45,
      tileScale: 28.0,
      splatStrength: 0.88,
      trackMat,
    });
    const terrainMesh = new THREE.Mesh(buildPlaceholderGeometry(activeCols, activeRows), terrainMat);
    terrainMesh.castShadow = true;
    terrainMesh.receiveShadow = true;
    scene.add(terrainMesh);

    const cutawaySkirt = createCutawayEarthSlabSkirt({
      width: LIBERIO_SLAB_W,
      depth: LIBERIO_SLAB_D,
      height: LIBERIO_SLAB_HEIGHT,
      waterSurfaceY: 0.0,
      seabedY: -4.8,
      coastXAtZ: evalLiberioCoastX,
      normalMap: tableTexs.masonryNormalMap,
      roughnessMap: tableTexs.masonryRoughnessMap,
      aoMap: tableTexs.masonryAOMap,
      trackGeo,
      trackMat,
    });
    scene.add(cutawaySkirt);

    // Subdivided Animated Wave & Fresnel Reflection Harbor Ocean
    const waterUniforms = {
      uTime: { value: 0 },
      uDefcon: { value: sceneRefs.current.defcon },
      uRadarVis: { value: sceneRefs.current.filters?.radar ? 1 : 0 },
      uSunDir: { value: sunDir.clone() },
    };
    const { waterMesh } = createAnimatedHarborWater({
      width: LIBERIO_SLAB_W,
      depth: LIBERIO_SLAB_D,
      uniforms: waterUniforms,
      trackGeo,
      trackMat,
    });
    waterMesh.position.y = 0.0;
    scene.add(waterMesh);

    // --- SHARED PBR MATERIALS ---
    const cityY = 2.2;
    const limestoneMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xcabfae,
        map: splatBundle.facadeMap,
        normalMap: tableTexs.masonryNormalMap,
        normalScale: new THREE.Vector2(0.75, 0.75),
        roughnessMap: tableTexs.masonryRoughnessMap,
        aoMap: tableTexs.masonryAOMap,
        aoMapIntensity: 0.45,
        roughness: 0.85,
        metalness: 0.03,
      })
    );
    const weatheredWallMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xafa696,
        normalMap: tableTexs.masonryNormalMap,
        normalScale: new THREE.Vector2(0.92, 0.92),
        roughnessMap: tableTexs.masonryRoughnessMap,
        aoMap: tableTexs.masonryAOMap,
        aoMapIntensity: 0.52,
        roughness: 0.88,
        metalness: 0.02,
      })
    );
    const travertineMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd8ccb5,
        normalMap: tableTexs.masonryNormalMap,
        normalScale: new THREE.Vector2(0.72, 0.72),
        roughnessMap: tableTexs.masonryRoughnessMap,
        aoMap: tableTexs.masonryAOMap,
        aoMapIntensity: 0.45,
        roughness: 0.82,
        metalness: 0.04,
      })
    );
    const brickMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xa6644c,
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
    const hospitalCreamMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe6dfd2,
        map: splatBundle.facadeMap,
        normalMap: tableTexs.masonryNormalMap,
        normalScale: new THREE.Vector2(0.65, 0.65),
        roughness: 0.82,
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
    const terraRoofMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x8f4c38,
        normalMap: tableTexs.roofNormalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughnessMap: tableTexs.roofRoughnessMap,
        roughness: 0.78,
        metalness: 0.04,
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
    const darkIronMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x22262c, roughness: 0.48, metalness: 0.65 }));
    const blackEngineMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x121418, roughness: 0.34, metalness: 0.70 }));
    const woodMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x6c4c2f, roughness: 0.90 }));
    const grassMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x45602c, roughness: 0.94, metalness: 0 }));
    const canvasMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd0c2a4, roughness: 0.94 }));
    const roadMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b3833, roughness: 0.92, metalness: 0.02 }));
    const curbMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xbdb3a1, roughness: 0.86, metalness: 0.02 }));
    const stripeMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xd8d2c4, transparent: true, opacity: 0.55 }));
    const lampGlowMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffe09c }));

    // =========================================================================
    // LAYER 1: INTERNMENT WALL, BUTTRESSES, WATCHTOWERS & MAIN CHECKPOINT GATE
    // (x: -176..-32, z: -108..+58)
    // =========================================================================
    const perimeterGroup = new THREE.Group();
    scene.add(perimeterGroup);

    const wallSegments = [
      { x: -104, z: -108, w: 146, d: 2.6, h: 6.2 }, // North wall
      { x: -176, z: -25, w: 2.6, d: 168, h: 6.2 },  // West wall
      { x: -144, z: 58, w: 66, d: 2.6, h: 6.2 },    // South wall left
      { x: -64, z: 58, w: 64, d: 2.6, h: 6.2 },     // South wall right (gap -111..-96)
      { x: -32, z: -80, w: 2.6, d: 56, h: 6.2 },    // East wall north of gate
      { x: -32, z: 11, w: 2.6, d: 94, h: 6.2 },     // East wall south of gate (gap -52..-36)
    ];
    wallSegments.forEach((ws) => {
      const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(ws.w, ws.h, ws.d)), weatheredWallMat);
      mesh.position.set(ws.x, cityY + ws.h * 0.5, ws.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      perimeterGroup.add(mesh);
    });

    [
      [-176, -108],
      [-128, -108],
      [-80, -108],
      [-32, -108],
      [-176, -54],
      [-176, 4],
      [-176, 58],
      [-112, 58],
      [-32, 58],
      [-32, 6],
    ].forEach(([tx, tz]) => {
      const tBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.4, 8.6, 4.4)), weatheredWallMat);
      tBody.position.set(tx, cityY + 4.3, tz);
      tBody.castShadow = true;
      const tRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(3.6, 2.3, 4)), slateRoofMat);
      tRoof.rotation.y = Math.PI / 4;
      tRoof.position.set(tx, cityY + 9.75, tz);
      tRoof.castShadow = true;
      perimeterGroup.add(tBody, tRoof);
    });

    // Main Checkpoint Gatehouse (-32, -44) straddling Festival Cross Avenue cleanly
    const gateGroup = new THREE.Group();
    [-7.2, 7.2].forEach((dz) => {
      const pTower = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.8, 9.2, 4.2)), travertineMat);
      pTower.position.set(0, 4.6, dz);
      pTower.castShadow = true;
      const pCap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(3.6, 2.3, 4)), slateRoofMat);
      pCap.rotation.y = Math.PI / 4;
      pCap.position.set(0, 10.3, dz);
      gateGroup.add(pTower, pCap);
    });
    const gateArch = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.8, 2.8, 11.2)), travertineMat);
    gateArch.position.set(0, 7.2, 0);
    gateArch.castShadow = true;
    gateGroup.add(gateArch);
    gateGroup.position.set(-32, cityY, -44);
    perimeterGroup.add(gateGroup);

    const perimGlowMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.34 }));
    const perimGlowStrip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(146, 0.28, 0.4)), perimGlowMat);
    perimGlowStrip.position.set(-104, cityY + 6.45, -108);
    perimeterGroup.add(perimGlowStrip);

    // =========================================================================
    // LAYER 2: HERO CANON LANDMARKS
    // =========================================================================
    const civilianGroup = new THREE.Group();
    scene.add(civilianGroup);
    const hRoofGeo = createGableRoofGeo(trackGeo);

    // A) LIBERIO HOSPITAL (-82, -74) + Garden Lawn & Falco Bench
    const hospitalGroup = new THREE.Group();
    hospitalGroup.position.set(-82, cityY, -74);
    const hospLawn = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(44, 0.16, 38)), grassMat);
    hospLawn.position.set(0, 0.08, 0);
    hospLawn.receiveShadow = true;
    hospitalGroup.add(hospLawn);
    [[0, -19, 44, 0.8], [0, 19, 44, 0.8], [-22, 0, 0.8, 38], [22, 0, 0.8, 38]].forEach(([cx, cz, cw, cd]) => {
      const curb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(cw, 1.3, cd)), weatheredWallMat);
      curb.position.set(cx, 0.65, cz);
      hospitalGroup.add(curb);
    });
    const addHospWing = (px, pz, sx, sy, sz) => {
      const w = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(sx, sy, sz)), hospitalCreamMat);
      w.position.set(px, sy * 0.5, pz);
      w.castShadow = true;
      w.receiveShadow = true;
      const r = new THREE.Mesh(hRoofGeo, slateRoofMat);
      r.position.set(px, sy, pz);
      r.rotation.y = Math.PI / 2;
      r.scale.set(sz * 0.98, 2.5, sx * 0.98);
      r.castShadow = true;
      hospitalGroup.add(w, r);
    };
    addHospWing(0, -6.0, 22, 6.2, 6.8);
    addHospWing(-10.5, -2.0, 6.8, 6.4, 16.4);
    addHospWing(10.5, -2.0, 6.8, 6.4, 16.4);
    const redCrossMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xb91c1c }));
    const rcH = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.0, 0.85, 0.3)), redCrossMat);
    rcH.position.set(0, 4.9, -2.45);
    const rcV = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.85, 3.0, 0.3)), redCrossMat);
    rcV.position.set(0, 4.9, -2.45);
    const benchSeat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.4, 0.25, 0.95)), woodMat);
    benchSeat.position.set(0, 0.6, 10.2);
    const benchBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.4, 0.72, 0.18)), woodMat);
    benchBack.position.set(0, 1.0, 9.8);
    const gravelPath = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.2, 0.18, 12.8)), curbMat);
    gravelPath.position.set(0, 0.09, 12.2);
    hospitalGroup.add(rcH, rcV, benchSeat, benchBack, gravelPath);
    civilianGroup.add(hospitalGroup);

    // B) YEAGER FAMILY RESIDENCE & GRISHA'S CLINIC (-144, -56)
    const yeagerHouse = new THREE.Group();
    yeagerHouse.position.set(-144, cityY, -56);
    const yhBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.6, 5.2, 7.8)), brickMat);
    yhBody.position.y = 2.6;
    yhBody.castShadow = true;
    const yhRoof = new THREE.Mesh(hRoofGeo, terraRoofMat);
    yhRoof.position.y = 5.2;
    yhRoof.rotation.y = Math.PI / 2;
    yhRoof.scale.set(7.8, 2.8, 9.6);
    yhRoof.castShadow = true;
    yeagerHouse.add(yhBody, yhRoof);
    civilianGroup.add(yeagerHouse);

    // C) TYBUR PLAZA (30, -16)
    const tyburGroup = new THREE.Group();
    tyburGroup.position.set(30, cityY, -16);
    scene.add(tyburGroup);
    const outerColonnade = new THREE.Mesh(trackGeo(createSolidRingGeo(18.5, 21.0, 5.4, 44)), travertineMat);
    outerColonnade.castShadow = true;
    outerColonnade.receiveShadow = true;
    const innerStepRing = new THREE.Mesh(trackGeo(createSolidRingGeo(14.6, 18.5, 1.8, 40)), travertineMat);
    innerStepRing.receiveShadow = true;
    tyburGroup.add(outerColonnade, innerStepRing);

    const pilasterGeo = trackGeo(new THREE.CylinderGeometry(0.36, 0.42, 5.8, 8));
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      const pil = new THREE.Mesh(pilasterGeo, travertineMat);
      pil.position.set(Math.cos(a) * 21.1, 2.9, Math.sin(a) * 21.1);
      pil.castShadow = true;
      tyburGroup.add(pil);
    }
    const festivalStage = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.8, 2.1, 15.2)), woodMat);
    festivalStage.position.set(-12.8, 1.05, 0);
    festivalStage.castShadow = true;
    tyburGroup.add(festivalStage);
    for (let r = 0; r < 6; r++) {
      const benchRow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.0, 0.65, 12.6 - r * 0.6)), woodMat);
      benchRow.position.set(-4.0 + r * 2.8, 0.4, 0);
      tyburGroup.add(benchRow);
    }
    const fountainBasin = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(3.2, 3.6, 0.95, 18)), travertineMat);
    fountainBasin.position.set(11.4, 0.48, 0);
    const fountainWater = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(2.7, 2.7, 1.02, 18)),
      trackMat(new THREE.MeshBasicMaterial({ color: 0x2e7594 }))
    );
    fountainWater.position.set(11.4, 0.5, 0);
    tyburGroup.add(fountainBasin, fountainWater);

    // D) CLASSICAL COLONNADE PAVILION TEMPLE NW of Tybur Plaza (4, -52)
    const pavilion = new THREE.Group();
    pavilion.position.set(4, cityY, -52);
    const pavBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(11.2, 4.4, 8.2)), travertineMat);
    pavBase.position.y = 2.2;
    pavBase.castShadow = true;
    const pavRoof = new THREE.Mesh(hRoofGeo, slateRoofMat);
    pavRoof.position.y = 4.4;
    pavRoof.rotation.y = Math.PI / 2;
    pavRoof.scale.set(8.4, 2.8, 11.4);
    pavRoof.castShadow = true;
    for (let c = 0; c < 6; c++) {
      const col = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.3, 0.34, 4.2, 8)), travertineMat);
      col.position.set(-4.2 + c * 1.68, 2.1, 4.6);
      pavilion.add(col);
    }
    pavilion.add(pavBase, pavRoof);
    civilianGroup.add(pavilion);

    // E) EREN'S TRANSFORMATION BASEMENT TENEMENT (4, -16) — BEHIND WILLY TYBUR'S STAGE!
    const erenBldg = new THREE.Group();
    erenBldg.position.set(4, cityY, -16);
    const ebBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.8, 9.2, 13.4)), hospitalCreamMat);
    ebBody.position.y = 4.6;
    ebBody.castShadow = true;
    const ebRoof = new THREE.Mesh(hRoofGeo, terraRoofMat);
    ebRoof.position.y = 9.2;
    ebRoof.scale.set(9.0, 3.2, 13.4);
    ebRoof.castShadow = true;
    const breachMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffd15c }));
    const breachGlow = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(2.6, 10, 8)), breachMat);
    breachGlow.scale.set(0.65, 1.35, 1.6);
    breachGlow.position.set(4.45, 2.4, 0);
    const rubblePile = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(2.1, 0)), weatheredWallMat);
    rubblePile.scale.set(1.4, 0.55, 2.0);
    rubblePile.position.set(5.4, 0.45, 0.8);
    erenBldg.add(ebBody, ebRoof, breachGlow, rubblePile);
    civilianGroup.add(erenBldg);

    // F) LIBERIO NEO-GOTHIC CATHEDRAL & BELL SPIRE (42, 62)
    const cathedral = new THREE.Group();
    cathedral.position.set(42, cityY, 62);
    const nave = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.5, 8.8, 22)), travertineMat);
    nave.position.y = 4.4;
    nave.castShadow = true;
    const naveRoof = new THREE.Mesh(hRoofGeo, slateRoofMat);
    naveRoof.position.y = 8.8;
    naveRoof.scale.set(10.6, 4.2, 22.2);
    naveRoof.castShadow = true;
    const spireBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.6, 18.0, 5.6)), travertineMat);
    spireBase.position.set(0, 9.0, -9.5);
    spireBase.castShadow = true;
    const spireCap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(3.4, 9.5, 4)), slateRoofMat);
    spireCap.rotation.y = Math.PI / 4;
    spireCap.position.set(0, 22.5, -9.5);
    spireCap.castShadow = true;
    cathedral.add(nave, naveRoof, spireBase, spireCap);
    civilianGroup.add(cathedral);

    // G) Outer Western Suburban Farmhouses & Windmill (-190, 22) / (-192, -36)
    [[-190, 22, 0.2], [-192, -36, -0.35]].forEach(([fx, fz, ry]) => {
      const fh = new THREE.Group();
      const fy = sampleLiberioHeight(fx, fz);
      const b = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.2, 3.8, 5.4)), brickMat);
      b.position.y = 1.9;
      b.castShadow = true;
      const r = new THREE.Mesh(hRoofGeo, terraRoofMat);
      r.position.y = 3.8;
      r.rotation.y = Math.PI / 2;
      r.scale.set(5.4, 2.2, 7.2);
      fh.add(b, r);
      fh.position.set(fx, fy, fz);
      fh.rotation.y = ry;
      civilianGroup.add(fh);
    });
    const windmillTower = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.4, 2.6, 10.5, 10)), weatheredWallMat);
    windmillTower.position.set(-192, sampleLiberioHeight(-192, -4) + 5.2, -4);
    windmillTower.castShadow = true;
    const wmBlades = new THREE.Group();
    wmBlades.position.set(-190.2, sampleLiberioHeight(-192, -4) + 8.8, -4);
    for (let i = 0; i < 4; i++) {
      const blade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 6.4, 0.72)), woodMat);
      blade.rotation.x = (i * Math.PI) / 2;
      wmBlades.add(blade);
    }
    civilianGroup.add(windmillTower, wmBlades);

    // =========================================================================
    // LAYER 3: CURBED CITY ROADS, DASHED LANES, CROSSWALKS, STREETLAMPS & CATENARY
    // =========================================================================
    const addRoadSegment = (ax, az, bx, bz, width = 7.4, addLines = true) => {
      const len = Math.hypot(bx - ax, bz - az);
      const yaw = Math.atan2(bx - ax, bz - az);
      const mx = (ax + bx) * 0.5;
      const mz = (az + bz) * 0.5;
      const seg = new THREE.Group();
      const asphalt = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(width, 0.14, len)), roadMat);
      asphalt.receiveShadow = true;
      seg.add(asphalt);
      [-width * 0.5 - 0.55, width * 0.5 + 0.55].forEach((ox) => {
        const sw = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.15, 0.24, len)), curbMat);
        sw.position.set(ox, 0.06, 0);
        sw.receiveShadow = true;
        seg.add(sw);
      });
      if (addLines) {
        const dashCount = Math.floor(len / 9);
        for (let i = 0; i < dashCount; i++) {
          const dz = -len * 0.45 + (i / Math.max(1, dashCount)) * len * 0.9;
          const dash = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.28, 3.6)), stripeMat);
          dash.rotation.x = -Math.PI / 2;
          dash.position.set(0, 0.09, dz);
          seg.add(dash);
        }
      }
      const lampCount = Math.max(2, Math.floor(len / 20));
      for (let i = 0; i <= lampCount; i++) {
        const lz = -len * 0.46 + (i / lampCount) * len * 0.92;
        [-width * 0.5 - 0.65, width * 0.5 + 0.65].forEach((side) => {
          const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.11, 2.9, 5)), ironMat);
          pole.position.set(side, 1.5, lz);
          const bulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.22, 6, 6)), lampGlowMat);
          bulb.position.set(side, 3.0, lz);
          seg.add(pole, bulb);
        });
      }
      seg.position.set(mx, cityY + 0.05, mz);
      seg.rotation.y = yaw;
      civilianGroup.add(seg);
    };

    addRoadSegment(-12, -130, -12, 128, 9.6, false); // Grand Civic Boulevard (tramway runs cleanly inside!)
    addRoadSegment(-168, -44, 96, -44, 7.6);         // Festival Cross Ave through Main Gate
    addRoadSegment(-104, -102, -104, 52, 6.2);       // Internment Zone Main Street
    addRoadSegment(-170, -14, -36, -14, 5.2);        // Internment Schoolyard Cross Street
    addRoadSegment(-170, 34, -36, 34, 5.2);          // Lower Internment Ave
    addRoadSegment(-12, 34, 70, 34, 6.4);            // South Civic North Ave
    addRoadSegment(-12, 108, 52, 108, 5.8);          // South Waterfront Cross Ave

    // Zebra Crosswalk stripes at main intersection (-12, -44)
    [-2.4, -1.2, 0, 1.2, 2.4].forEach((ox) => {
      const cw = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.55, 4.2)), stripeMat);
      cw.rotation.x = -Math.PI / 2;
      cw.position.set(-12 + ox, cityY + 0.15, -39.2);
      civilianGroup.add(cw);
    });

    // =========================================================================
    // LAYER 4: 500+ INSTANCED EUROPEAN BUILDINGS (FACADES, PLINTHS, GABLE ROOFS, CHIMNEYS)
    // =========================================================================
    const bldgWallGeo = trackGeo(new THREE.BoxGeometry(1.0, 1.0, 1.0));
    bldgWallGeo.translate(0, 0.5, 0);
    const bldgPlinthGeo = trackGeo(new THREE.BoxGeometry(1.08, 0.24, 1.08));
    bldgPlinthGeo.translate(0, 0.12, 0);
    const chimneyGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.55, 0.18));
    chimneyGeo.translate(0.24, 0.27, 0.18);
    const bldgRoofGeo = createGableRoofGeo(trackGeo);

    const instWallMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: splatBundle.facadeMap,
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

    // Dense Internment Zone brick tenements strictly clear of roads, Hospital, Yeager House & Schoolyard
    const cols = Math.round(24 * (0.68 + 0.32 * preset.detailScale));
    const rows = Math.round(20 * (0.68 + 0.32 * preset.detailScale));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const bx = -168 + (c / (cols - 1)) * 128;
        const bz = -99 + (r / (rows - 1)) * 148;
        if (isInsideCityExclusion(bx, bz)) continue;
        houseSpecs.push({
          x: bx,
          z: bz,
          sx: 3.4 + rng() * 1.6,
          sy: 3.2 + rng() * 2.8,
          sz: 3.2 + rng() * 1.6,
          rotY: (Math.round(rng() * 3) * Math.PI) / 2,
          zone: 'internment',
          tone: rng(),
        });
      }
    }

    // Grand Neoclassical European U-Shaped Courtyard Blocks across Civic District
    [
      [14, 52],
      [42, 18],
      [14, 88],
      [46, 90],
      [22, -74],
      [22, -102],
      [14, 18],
    ].forEach(([cx, cz]) => {
      [[0, -5.8, 14.2, 3.6], [0, 5.8, 14.2, 3.6], [-5.8, 0, 3.6, 7.6], [5.8, 0, 3.6, 7.6]].forEach(([ox, oz, w, d]) => {
        const wx = cx + ox;
        const wz = cz + oz;
        if (wx > evalLiberioCoastX(wz) - 32) return;
        if (Math.hypot(wx - 42, wz - 62) < 15) return; // Clear Cathedral
        if (Math.hypot(wx - 30, wz + 16) < 23) return; // Clear Tybur Plaza
        houseSpecs.push({
          x: wx,
          z: wz,
          sx: w,
          sy: 4.8 + rng() * 1.8,
          sz: d,
          rotY: 0,
          zone: 'civic',
          tone: rng(),
        });
      });
    });

    const bldgInst = new THREE.InstancedMesh(bldgWallGeo, instWallMat, Math.max(1, houseSpecs.length));
    bldgInst.castShadow = true;
    bldgInst.receiveShadow = true;
    const plinthInst = new THREE.InstancedMesh(bldgPlinthGeo, weatheredWallMat, Math.max(1, houseSpecs.length));
    const roofInst = new THREE.InstancedMesh(bldgRoofGeo, instRoofMat, Math.max(1, houseSpecs.length));
    roofInst.castShadow = true;
    roofInst.receiveShadow = true;
    const chimneyInst = new THREE.InstancedMesh(chimneyGeo, weatheredWallMat, Math.max(1, houseSpecs.length));

    const dummy = new THREE.Object3D();
    const cIntBrick = new THREE.Color(0x9a5b44);
    const cIntPlaster = new THREE.Color(0xc4b094);
    const cIntOchre = new THREE.Color(0xb28a5e);
    const cCivicLime = new THREE.Color(0xd2c8b4);
    const cRoofSlate = new THREE.Color(0x3a4856);
    const cRoofTerra = new THREE.Color(0x884836);

    houseSpecs.forEach((b, i) => {
      dummy.position.set(b.x, cityY - 0.1, b.z);
      dummy.rotation.set(0, b.rotY, 0);
      dummy.scale.set(b.sx, b.sy, b.sz);
      dummy.updateMatrix();
      bldgInst.setMatrixAt(i, dummy.matrix);
      bldgInst.setColorAt(
        i,
        b.zone === 'civic' ? cCivicLime : b.tone < 0.45 ? cIntBrick : b.tone < 0.8 ? cIntPlaster : cIntOchre
      );

      dummy.scale.set(b.sx, 1.8, b.sz);
      dummy.updateMatrix();
      plinthInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(b.x, cityY - 0.1 + b.sy, b.z);
      dummy.scale.set(b.sx * 1.04, Math.min(2.6, b.sy * 0.46), b.sz * 1.04);
      dummy.updateMatrix();
      roofInst.setMatrixAt(i, dummy.matrix);
      roofInst.setColorAt(i, b.zone === 'civic' ? cRoofSlate : b.tone < 0.55 ? cRoofTerra : cRoofSlate);

      dummy.position.set(b.x, cityY - 0.1 + b.sy + 1.0, b.z);
      dummy.scale.set(b.sx, Math.min(2.2, b.sy * 0.45), b.sz);
      dummy.updateMatrix();
      chimneyInst.setMatrixAt(i, dummy.matrix);
    });
    [bldgInst, plinthInst, roofInst, chimneyInst].forEach((inst) => {
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    });
    civilianGroup.add(bldgInst, plinthInst, roofInst, chimneyInst);

    // =========================================================================
    // LAYER 5: MARLEYAN MILITARY HQ & COASTAL BATTERIES (64, -90)
    // =========================================================================
    const militaryGroup = new THREE.Group();
    scene.add(militaryGroup);
    const hqCompound = new THREE.Group();
    hqCompound.position.set(64, cityY, -90);
    [[0, -20, 44, 1.4], [0, 20, 44, 1.4], [-22, 0, 1.4, 40], [22, 0, 1.4, 40]].forEach(([wx, wz, ww, wd]) => {
      const m = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(ww, 3.2, wd)), weatheredWallMat);
      m.position.set(wx, 1.6, wz);
      m.castShadow = true;
      hqCompound.add(m);
    });
    [[0, 0, 26, 6.2, 8.8], [-11.5, 5.8, 7.6, 5.2, 11.4], [11.5, 5.8, 7.6, 5.2, 11.4], [0, -8.8, 20, 4.4, 5.8]].forEach(([px, pz, sx, sy, sz]) => {
      const wing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(sx, sy, sz)), travertineMat);
      wing.position.set(px, sy * 0.5, pz);
      wing.castShadow = true;
      const roof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(sx * 0.96, 1.6, sz * 0.96)), slateRoofMat);
      roof.position.set(px, sy + 0.8, pz);
      hqCompound.add(wing, roof);
    });
    militaryGroup.add(hqCompound);

    // =========================================================================
    // LAYER 6: LIBERIO NAVAL PORT (5 PIERS, WAREHOUSES, CRANES, TUGS, DREADNOUGHTS)
    // =========================================================================
    const navalGroup = new THREE.Group();
    scene.add(navalGroup);
    const hullMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b4550, roughness: 0.54, metalness: 0.45 }));
    const deckMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x6f767d, roughness: 0.66, metalness: 0.25 }));
    const crateMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x8f6b46, roughness: 0.92 }));

    const pierLocations = [
      { z: -86, len: 30 },
      { z: -42, len: 34 },
      { z: 4, len: 36 },
      { z: 48, len: 34 },
      { z: 92, len: 30 },
    ];
    pierLocations.forEach((p, idx) => {
      const cx = evalLiberioCoastX(p.z);
      const pier = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(p.len, 1.9, 5.4)), travertineMat);
      pier.position.set(cx + p.len * 0.5 - 2.0, 0.95, p.z);
      pier.castShadow = true;
      pier.receiveShadow = true;
      navalGroup.add(pier);

      const wh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.8, 3.4, 14.2)), brickMat);
      wh.position.set(cx - 12.2, cityY + 1.7, p.z);
      wh.castShadow = true;
      const whRoof = new THREE.Mesh(hRoofGeo, slateRoofMat);
      whRoof.position.set(cx - 12.2, cityY + 3.4, p.z);
      whRoof.scale.set(9.0, 2.4, 14.2);
      navalGroup.add(wh, whRoof);

      if (idx % 2 === 0) {
        const crane = buildGantryCraneGroup({ ironMat, brassMat, trackGeo });
        crane.position.set(cx + 11.0, 1.9, p.z + 1.4);
        crane.rotation.y = 0.6;
        navalGroup.add(crane);
      }

      for (let b = 0; b < 4; b++) {
        const bollard = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.2, 0.24, 0.55, 6)), darkIronMat);
        bollard.position.set(cx + 5 + b * 6.2, 2.1, p.z + 2.2);
        navalGroup.add(bollard);
      }
      const stack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.4, 1.4, 1.8)), crateMat);
      stack.position.set(cx + 4.2, 2.6, p.z - 1.2);
      navalGroup.add(stack);

      const dockedShip = buildWarshipGroup({ hullMat, deckMat, brassMat, trackGeo, trackMat });
      dockedShip.scale.setScalar(2.85 + (idx % 2) * 0.45);
      dockedShip.position.set(cx + p.len * 0.58, 0.05, p.z + 6.4);
      dockedShip.rotation.y = Math.PI * 0.48;
      navalGroup.add(dockedShip);

      if (idx < 3) {
        const tug = buildHarborTugGroup({ hullMat, deckMat, woodMat, brassMat, trackGeo });
        tug.scale.setScalar(1.85);
        tug.position.set(cx + p.len * 0.36, 0.04, p.z - 5.2);
        tug.rotation.y = Math.PI * 0.46;
        navalGroup.add(tug);
      }

      navalGroup.add(
        createProjectedDecal({
          x: cx - 5.8,
          z: p.z,
          width: 18,
          depth: 14,
          tex: splatBundle.decalStainTex,
          sampleHeight: sampleLiberioHeight,
          yOffset: 0.16,
          opacity: 0.52,
          segs: 3,
          trackGeo,
          trackMat,
        })
      );
    });

    // Lighthouse beacon on southernmost jetty
    const lhZ = 92;
    const lhX = evalLiberioCoastX(lhZ) + 29;
    const lhTower = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.75, 1.25, 7.6, 10)), travertineMat);
    lhTower.position.set(lhX, 4.9, lhZ);
    const lhBeacon = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.65, 8, 8)), lampGlowMat);
    lhBeacon.position.set(lhX, 9.0, lhZ);
    navalGroup.add(lhTower, lhBeacon);

    const wakeMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xdcf4ff, transparent: true, opacity: 0.35, side: THREE.DoubleSide }));
    const wakeGeo = trackGeo(new THREE.BufferGeometry());
    wakeGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.08, -2.5, -2.4, 0.08, -12, 2.4, 0.08, -12], 3));
    const flagshipCurve = new THREE.CatmullRomCurve3(LIBERIO_SHIP_PATH.map(([x, z]) => new THREE.Vector3(x, 0.06, z)), false);
    const flagship = buildWarshipGroup({ hullMat, deckMat, brassMat, trackGeo, trackMat });
    flagship.scale.setScalar(3.85);
    flagship.add(new THREE.Mesh(wakeGeo, wakeMat));
    navalGroup.add(flagship);

    // Marleyan rigid zeppelin airship patrolling over the Raid on Liberio skyline
    const zeppelin = buildZeppelinGroup({
      bodyMat: trackMat(new THREE.MeshStandardMaterial({ color: 0xded8cc, roughness: 0.52, metalness: 0.14 })),
      gondolaMat: darkIronMat,
      trackGeo,
    });
    zeppelin.scale.setScalar(2.65);
    scene.add(zeppelin);

    const gullGeo = trackGeo(new THREE.ConeGeometry(0.32, 1.05, 3));
    gullGeo.rotateZ(Math.PI / 2);
    const gullMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xf4f6f8 }));
    const harborGulls = [];
    for (let i = 0; i < 9; i++) {
      const g = new THREE.Mesh(gullGeo, gullMat);
      navalGroup.add(g);
      harborGulls.push({ mesh: g, r: 28 + i * 5.2, speed: 0.32 + i * 0.04, phase: i * 0.9, h: 18 + (i % 3) * 4.5 });
    }

    // =========================================================================
    // LAYER 7: TRAMWAYS (2 TRAMS), BLACK STEAM TRAIN, 4 VINTAGE CARS & SUPPLY CARTS
    // =========================================================================
    const railGroup = new THREE.Group();
    scene.add(railGroup);
    const tieMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4b3826, roughness: 0.92 }));
    const upVec = new THREE.Vector3(0, 1, 0);

    const tramCurve = new THREE.CatmullRomCurve3(
      LIBERIO_TRAM_PATH.map(([rx, rz]) => new THREE.Vector3(rx, cityY + 0.16, rz)),
      false
    );
    const tramL = [];
    const tramR = [];
    const tieGeo = trackGeo(new THREE.BoxGeometry(1.5, 0.08, 0.25));
    const tramTieInst = new THREE.InstancedMesh(tieGeo, tieMat, 140);
    for (let i = 0; i < 140; i++) {
      const p = tramCurve.getPointAt(i / 139);
      const tan = tramCurve.getTangentAt(i / 139);
      const side = new THREE.Vector3().crossVectors(tan, upVec).normalize();
      tramL.push(p.clone().addScaledVector(side, -0.46));
      tramR.push(p.clone().addScaledVector(side, 0.46));
      dummy.position.set(p.x, p.y - 0.03, p.z);
      dummy.rotation.set(0, Math.atan2(tan.x, tan.z), 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      tramTieInst.setMatrixAt(i, dummy.matrix);
    }
    tramTieInst.instanceMatrix.needsUpdate = true;
    railGroup.add(
      tramTieInst,
      new THREE.Mesh(trackGeo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tramL), 140, 0.08, 5, false)), brassMat),
      new THREE.Mesh(trackGeo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tramR), 140, 0.08, 5, false)), brassMat)
    );
    const tramBodyMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xb97b3e, roughness: 0.55, metalness: 0.15 }));
    const tramCarA = buildTramCarGroup({ bodyMat: tramBodyMat, roofMat: slateRoofMat, trackGeo });
    const tramCarB = buildTramCarGroup({ bodyMat: tramBodyMat, roofMat: slateRoofMat, trackGeo });
    railGroup.add(tramCarA, tramCarB);

    // Strictly inland Harbor Quayside Freight Railway (>15u west of ocean!)
    const freightCurve = new THREE.CatmullRomCurve3(
      LIBERIO_FREIGHT_PATH.map(([fx, fz]) => new THREE.Vector3(fx, cityY + 0.24, fz)),
      false
    );
    const fL = [];
    const fR = [];
    const fTieGeo = trackGeo(new THREE.BoxGeometry(2.15, 0.12, 0.34));
    const fTieInst = new THREE.InstancedMesh(fTieGeo, tieMat, 148);
    for (let i = 0; i < 148; i++) {
      const p = freightCurve.getPointAt(i / 147);
      const tan = freightCurve.getTangentAt(i / 147);
      const side = new THREE.Vector3().crossVectors(tan, upVec).normalize();
      fL.push(p.clone().addScaledVector(side, -0.68));
      fR.push(p.clone().addScaledVector(side, 0.68));
      dummy.position.set(p.x, p.y - 0.04, p.z);
      dummy.rotation.set(0, Math.atan2(tan.x, tan.z), 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      fTieInst.setMatrixAt(i, dummy.matrix);
    }
    fTieInst.instanceMatrix.needsUpdate = true;
    railGroup.add(
      fTieInst,
      new THREE.Mesh(trackGeo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(fL), 150, 0.09, 5, false)), brassMat),
      new THREE.Mesh(trackGeo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(fR), 150, 0.09, 5, false)), brassMat)
    );
    const { train: blackSteamTrain, funnelLocalPos } = buildBlackSteamTrain({
      blackMat: blackEngineMat,
      brassMat,
      woodMat,
      darkIronMat,
      trackGeo,
      trackMat,
    });
    railGroup.add(blackSteamTrain);

    const smokeMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xd0d4d8, transparent: true, opacity: 0.42 }));
    const smokePuffGeo = trackGeo(new THREE.IcosahedronGeometry(0.62, 1));
    const smokePuffs = [];
    for (let i = 0; i < 10; i++) {
      const puff = new THREE.Mesh(smokePuffGeo, smokeMat);
      scene.add(puff);
      smokePuffs.push({ mesh: puff, phase: i / 10 });
    }

    // Vintage 1920s Marleyan Motorcars gliding along paved civic boulevards
    const carColors = [0x1c2228, 0x3f4c38, 0x5c2321, 0x263242];
    const movingCars = [
      { ax: -15.2, az: -116, bx: -15.2, bz: 112, speed: 0.072, c: 0 },
      { ax: -8.8, az: 112, bx: -8.8, bz: -116, speed: 0.068, c: 1 },
      { ax: -140, az: -44, bx: 84, bz: -44, speed: 0.056, c: 2 },
      { ax: -6, az: 34, bx: 62, bz: 34, speed: 0.064, c: 3 },
    ].map((cs) => {
      const car = buildVintageCarGroup({
        bodyMat: trackMat(new THREE.MeshStandardMaterial({ color: carColors[cs.c], roughness: 0.35, metalness: 0.55 })),
        ironMat: darkIronMat,
        brassMat,
        trackGeo,
        trackMat,
      });
      car.scale.setScalar(1.18);
      civilianGroup.add(car);
      return { mesh: car, ...cs };
    });

    // Animated + Parked Wooden Supply Carts
    const movingCarts = [
      { ax: -104, az: -94, bx: -104, bz: 44, speed: 0.036, covered: true },
      { ax: -158, az: -14, bx: -42, bz: -14, speed: 0.044, covered: false },
      { ax: -158, az: 34, bx: -42, bz: 34, speed: 0.040, covered: true },
      { ax: -8, az: 108, bx: 48, bz: 108, speed: 0.048, covered: false },
    ].map((cs) => {
      const cart = buildWoodenCartGroup({ woodMat, ironMat: darkIronMat, canvasMat, covered: cs.covered, trackGeo });
      cart.scale.setScalar(1.18);
      civilianGroup.add(cart);
      return { mesh: cart, ...cs };
    });
    [
      [-48, -54, 0.35, false],
      [-54, -56, 0.1, true],
      [-136, -58, -0.4, false],
      [88, -22, -0.8, true],
      [76, 18, -0.5, false],
      [-178, 12, 0.2, true],
    ].forEach(([cx, cz, ry, cov]) => {
      const pc = buildWoodenCartGroup({ woodMat, ironMat: darkIronMat, canvasMat, covered: cov, trackGeo });
      pc.position.set(cx, sampleLiberioHeight(cx, cz), cz);
      pc.rotation.y = ry;
      pc.scale.setScalar(1.15);
      civilianGroup.add(pc);
    });

    // --- ALPHA-CUTOUT PARK, HOSPITAL, BOULEVARD & MEADOW TREES ---
    const treeGeo = createAlphaFoliageGeo(3.4, trackGeo);
    const treeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: splatBundle.foliageTex,
        alphaTest: 0.45,
        side: THREE.DoubleSide,
        roughness: 0.9,
        metalness: 0,
      })
    );
    const treePositions = [];
    const targetTrees = Math.round(480 * preset.detailScale);
    let tries = 0;
    while (treePositions.length < targetTrees && tries < 3600) {
      tries++;
      const tx = (rng() - 0.5) * 400;
      const tz = (rng() - 0.5) * 276;
      if (tx > evalLiberioCoastX(tz) - 20) continue;
      if (Math.abs(tx + 12) < 8.5 || Math.abs(tz + 44) < 7.5) continue;
      const dTybur = Math.hypot(tx - 30, tz + 16);
      const isTyburPark = dTybur > 21.8 && dTybur < 33.0;
      const isHospGarden = tx > -102 && tx < -62 && tz > -92 && tz < -58 && Math.hypot(tx + 82, tz + 74) > 13;
      const isMeadow = tx < -178 || tz < -112;
      const isSouthPark = Math.hypot(tx - 28, tz - 76) < 15;
      if (!isTyburPark && !isHospGarden && !isMeadow && !isSouthPark) continue;
      treePositions.push({ x: tx, z: tz, s: 0.8 + rng() * 0.78, tint: rng() });
    }
    const treeInst = new THREE.InstancedMesh(treeGeo, treeMat, Math.max(1, treePositions.length));
    const cTreeA = new THREE.Color(0x3f542f);
    const cTreeB = new THREE.Color(0x52693c);
    treePositions.forEach((tr, i) => {
      dummy.position.set(tr.x, sampleLiberioHeight(tr.x, tr.z) + tr.s * 0.4, tr.z);
      dummy.rotation.set(0, i * 0.9, 0);
      dummy.scale.set(tr.s * 1.1, tr.s * 1.0, tr.s * 1.1);
      dummy.updateMatrix();
      treeInst.setMatrixAt(i, dummy.matrix);
      treeInst.setColorAt(i, tr.tint < 0.5 ? cTreeA : cTreeB);
    });
    treeInst.instanceMatrix.needsUpdate = true;
    if (treeInst.instanceColor) treeInst.instanceColor.needsUpdate = true;
    scene.add(treeInst);

    // Projected Surface Decals: Tybur Mosaic, Eren's Transformation Scorch Blast, Schoolyard
    scene.add(
      createProjectedDecal({
        x: 30,
        z: -16,
        width: 28,
        depth: 28,
        tex: splatBundle.decalMosaicTex,
        sampleHeight: () => cityY,
        yOffset: 0.14,
        opacity: 0.68,
        segs: 4,
        trackGeo,
        trackMat,
      })
    );
    scene.add(
      createProjectedDecal({
        x: 6.5,
        z: -16,
        width: 17,
        depth: 17,
        tex: splatBundle.decalScorchTex,
        sampleHeight: () => cityY,
        yOffset: 0.16,
        opacity: 0.76,
        segs: 4,
        trackGeo,
        trackMat,
      })
    );
    scene.add(
      createProjectedDecal({
        x: -104,
        z: 14,
        width: 28,
        depth: 22,
        tex: splatBundle.decalStainTex,
        sampleHeight: () => cityY,
        yOffset: 0.14,
        opacity: 0.42,
        segs: 4,
        trackGeo,
        trackMat,
      })
    );

    // =========================================================================
    // LAYER 8: CLICKABLE CYAN BEACONS, LEADER LINES & LABEL BADGES
    // =========================================================================
    labelsEl.innerHTML = '';
    const beaconGroup = new THREE.Group();
    scene.add(beaconGroup);
    const hitMat = trackMat(new THREE.MeshBasicMaterial({ visible: false }));
    const leaderLineMat = trackMat(new THREE.LineBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.8 }));
    const beaconEntries = [];

    LIBERIO_LANDMARKS.forEach((lm) => {
      const gy = cityY + 6.2;
      const basePos = new THREE.Vector3(lm.x, gy, lm.z);
      const labelPos = new THREE.Vector3(
        lm.x + (lm.labelOffset?.[0] || 0),
        gy + (lm.labelOffset?.[1] || 18),
        lm.z + (lm.labelOffset?.[2] || 0)
      );

      const pinGroup = new THREE.Group();
      pinGroup.position.copy(basePos);
      pinGroup.userData = lm;
      const core = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(1.15, 12, 10)),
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
      glowSprite.scale.set(8.2, 8.2, 1);
      const hitSphere = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(9.0, 8, 8)), hitMat);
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
      const { cols: wCols, rows: wRows, heightData, normalData, colorData, splatData, minH, maxH } = ev.data || {};
      if (!heightData || !colorData || !Number.isFinite(minH) || !Number.isFinite(maxH)) return;
      activeCols = wCols;
      activeRows = wRows;
      activeHeightData = heightData;

      if (splatData && terrainMat.userData.splatUniformRef) {
        const nextSplatTex = trackTex(buildSplatDataTexture(wCols, wRows, splatData));
        terrainMat.userData.splatUniformRef.value = nextSplatTex;
      }

      const nextGeo = buildWorkerGeometry(wCols, wRows, heightData, normalData, colorData);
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
      gsap.to(camera.position, { x: lx - 22, y: gy + 66, z: lz + 86, duration: 1.15, ease: 'power3.inOut' });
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
      breachGlow.scale.setScalar(0.95 + Math.sin(elapsed * 4.2) * 0.14);
      wmBlades.rotation.x = elapsed * 0.85;

      // Marleyan zeppelin cruising across Liberio skyline
      const zAng = elapsed * 0.075;
      zeppelin.position.set(Math.cos(zAng) * 108, 42 + Math.sin(elapsed * 0.9) * 1.4, -18 + Math.sin(zAng) * 64);
      zeppelin.rotation.y = -zAng;

      if (railGroup.visible) {
        const tA = 0.5 + Math.sin(elapsed * 0.16) * 0.42;
        const pA = tramCurve.getPointAt(tA);
        const lA = tramCurve.getPointAt(Math.min(0.99, tA + 0.01));
        tramCarA.position.copy(pA);
        tramCarA.lookAt(lA);

        const tB = 0.5 + Math.sin(elapsed * 0.16 + Math.PI) * 0.42;
        const pB = tramCurve.getPointAt(tB);
        const lB = tramCurve.getPointAt(Math.min(0.99, tB + 0.01));
        tramCarB.position.copy(pB);
        tramCarB.lookAt(lB);

        const ft = 0.5 + Math.sin(elapsed * 0.11) * 0.36;
        const fPt = freightCurve.getPointAt(ft);
        const fLook = freightCurve.getPointAt(Math.min(0.99, ft + 0.012));
        blackSteamTrain.position.copy(fPt);
        blackSteamTrain.lookAt(fLook);
        blackSteamTrain.updateMatrixWorld();

        const funnelWorld = funnelLocalPos.clone().applyMatrix4(blackSteamTrain.matrixWorld);
        smokePuffs.forEach((sp) => {
          const age = (elapsed * 0.55 + sp.phase) % 1;
          sp.mesh.visible = true;
          sp.mesh.position.set(
            funnelWorld.x + age * 2.8 + Math.sin(elapsed + sp.phase * 8) * 0.25,
            funnelWorld.y + age * 8.2,
            funnelWorld.z - age * 2.0
          );
          const sc = 0.5 + age * 2.2;
          sp.mesh.scale.set(sc, sc * 0.85, sc);
        });
      } else {
        smokePuffs.forEach((sp) => { sp.mesh.visible = false; });
      }

      if (civilianGroup.visible) {
        for (let i = 0; i < movingCars.length; i++) {
          const mc = movingCars[i];
          const ct = 0.5 + Math.sin(elapsed * mc.speed * 4.2 + i * 1.7) * 0.44;
          const cx = mc.ax + (mc.bx - mc.ax) * ct;
          const cz = mc.az + (mc.bz - mc.az) * ct;
          const dir = Math.cos(elapsed * mc.speed * 4.2 + i * 1.7) >= 0 ? 1 : -1;
          mc.mesh.position.set(cx, cityY + 0.12, cz);
          mc.mesh.lookAt(cx + (mc.bx - mc.ax) * dir, cityY + 0.12, cz + (mc.bz - mc.az) * dir);
        }
        for (let i = 0; i < movingCarts.length; i++) {
          const mc = movingCarts[i];
          const ct = 0.5 + Math.sin(elapsed * mc.speed * 4.0 + i * 2.1) * 0.42;
          const cx = mc.ax + (mc.bx - mc.ax) * ct;
          const cz = mc.az + (mc.bz - mc.az) * ct;
          const dir = Math.cos(elapsed * mc.speed * 4.0 + i * 2.1) >= 0 ? 1 : -1;
          mc.mesh.position.set(cx, cityY, cz);
          mc.mesh.lookAt(cx + (mc.bx - mc.ax) * dir, cityY, cz + (mc.bz - mc.az) * dir);
        }
      }

      if (navalGroup.visible) {
        const sT = (elapsed * 0.020) % 1;
        const sPt = flagshipCurve.getPointAt(sT);
        const sLook = flagshipCurve.getPointAt((sT + 0.012) % 1);
        flagship.position.set(sPt.x, 0.08 + Math.sin(elapsed * 1.55) * 0.14, sPt.z);
        flagship.lookAt(sLook);
        flagship.rotation.z += Math.sin(elapsed * 1.25) * 0.025;
        lhBeacon.scale.setScalar(0.9 + Math.sin(elapsed * 3.8) * 0.35);

        for (let i = 0; i < harborGulls.length; i++) {
          const hg = harborGulls[i];
          const a = elapsed * hg.speed + hg.phase;
          hg.mesh.position.set(148 + Math.cos(a) * hg.r, hg.h + Math.sin(a * 2.2) * 0.8, 12 + Math.sin(a) * hg.r);
          hg.mesh.rotation.y = -a;
        }
      }

      if (beaconGroup.visible) {
        for (let i = 0; i < beaconEntries.length; i++) {
          const be = beaconEntries[i];
          const pulse = 7.6 + Math.sin(elapsed * 2.6 + i) * 0.95;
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
          <span>INITIALIZING LIBERIO METROPOLIS // LOADING 420x294 CITY...</span>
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
