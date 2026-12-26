// Interactive 3D Marley Mainland War Table (MARLEY-01 // WAR TABLE):
// Inverted upside-down Africa + Paradis Island diorama slab with matte plaster topography,
// stepped Prussian-blue sea shelves, brushed brass rail splines, cruising fleets, zeppelins,
// and click-to-open portals into Liberio, Fort Slava, and Paradis Island.

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

import {
  MARLEY_SLAB_W,
  MARLEY_SLAB_D,
  MARLEY_SLAB_HEIGHT,
  MARLEY_QUALITY_PRESETS,
  MARLEY_LANDMARKS,
  MARLEY_SECONDARY_OUTPOSTS,
  MARLEY_BRIDGE_LINKS,
  MARLEY_RAIL_LINES,
  MARLEY_AIRSHIP_PATHS,
  MARLEY_NAVAL_PATHS,
  sampleMarleyMainlandHeight,
  evalMarleyLandMask,
  evalMarleyRiverMask,
  fbm2D,
  smoothstepJS,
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
  createDioramaSlabSkirt,
  createWaterSlabMesh,
  buildWarshipGroup,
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
  const geo = new THREE.PlaneGeometry(MARLEY_SLAB_W, MARLEY_SLAB_D, cols - 1, rows - 1);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colArr = new Float32Array(pos.count * 3);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = sampleMarleyMainlandHeight(x, z);
    pos.setY(i, h);

    const land = evalMarleyLandMask(x, z);
    const m = fbm2D(x * 0.04 + 1.5, z * 0.04 + 2.8, 2);
    let r;
    let g;
    let b;
    if (land <= 0) {
      const shelf = smoothstepJS(-0.42, 0.0, land);
      const t = shelf;
      r = t < 0.52 ? 0.022 + (0.068 - 0.022) * (t / 0.52) : 0.068 + (0.138 - 0.068) * ((t - 0.52) / 0.48);
      g = t < 0.52 ? 0.062 + (0.160 - 0.062) * (t / 0.52) : 0.160 + (0.278 - 0.160) * ((t - 0.52) / 0.48);
      b = t < 0.52 ? 0.105 + (0.242 - 0.105) * (t / 0.52) : 0.242 + (0.368 - 0.242) * ((t - 0.52) / 0.48);
    } else {
      const southD = smoothstepJS(6, 52, z) * smoothstepJS(-25, 45, x);
      const sageW = smoothstepJS(0.35, 0.66, m) * (1 - southD * 0.8);
      r = 0.645 * (1 - sageW) + 0.285 * sageW;
      g = 0.545 * (1 - sageW) + 0.378 * sageW;
      b = 0.398 * (1 - sageW) + 0.205 * sageW;
      const ochreW = Math.min(1, southD * 0.82 + smoothstepJS(3.8, 7.6, h) * 0.55);
      r = r * (1 - ochreW) + 0.575 * ochreW;
      g = g * (1 - ochreW) + 0.405 * ochreW;
      b = b * (1 - ochreW) + 0.188 * ochreW;
      if (h > 10.2 && Math.hypot(x - 34, z - 38) > 16.5) {
        const sn = smoothstepJS(10.2, 15.6, h);
        r = r * (1 - sn) + 0.855 * sn;
        g = g * (1 - sn) + 0.875 * sn;
        b = b * (1 - sn) + 0.898 * sn;
      }
      const riv = evalMarleyRiverMask(x, z);
      if (riv > 0.16) {
        r = r * (1 - riv * 0.65) + 0.085 * riv * 0.65;
        g = g * (1 - riv * 0.65) + 0.245 * riv * 0.65;
        b = b * (1 - riv * 0.65) + 0.315 * riv * 0.65;
      }
    }
    colArr[i * 3] = r;
    colArr[i * 3 + 1] = g;
    colArr[i * 3 + 2] = b;
  }
  pos.needsUpdate = true;
  geo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
  geo.setAttribute('uv2', geo.attributes.uv);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

function buildWorkerGeometry(cols, rows, heightData, normalData, colorData) {
  const geo = new THREE.PlaneGeometry(MARLEY_SLAB_W, MARLEY_SLAB_D, cols - 1, rows - 1);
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

export default function MarleyMainlandScene({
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
    focusTrigger: null,
  });
  sceneRefs.current.onSelect = onSelectLandmark;
  sceneRefs.current.selectedId = selectedLandmark?.id || null;

  // Live prop updates into Three.js uniforms & groups without reinitializing scene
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

    const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 1.5, 1800);
    camera.position.set(-10, 178, 224);
    camera.lookAt(-2, 0, 2);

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
    controls.minDistance = 68;
    controls.maxDistance = 420;
    controls.target.set(-2, 0, 2);

    gsap.to(camera.position, {
      x: 0,
      y: 146,
      z: 194,
      duration: 1.4,
      ease: 'power3.out',
    });

    // Procedural PMREM environment bounce + raking left-upper sunlight for sculpted relief shadows
    const sunDir = new THREE.Vector3(-0.78, 0.48, 0.38).normalize();
    let envRT = null;
    try {
      const pmremGen = new THREE.PMREMGenerator(renderer);
      pmremGen.compileEquirectangularShader();
      const iblCvs = document.createElement('canvas');
      iblCvs.width = 128;
      iblCvs.height = 64;
      const ctx = iblCvs.getContext('2d');
      const g = ctx.createLinearGradient(0, 0, 0, 64);
      g.addColorStop(0.0, '#1e3550');
      g.addColorStop(0.45, '#557996');
      g.addColorStop(0.55, '#8a7456');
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

    const hemiLight = new THREE.HemisphereLight(0xaad0ee, 0x453b2c, 1.15);
    scene.add(hemiLight);
    const ambLight = new THREE.AmbientLight(0x90b4d0, 0.48);
    scene.add(ambLight);

    const keyLight = new THREE.DirectionalLight(0xffe6bf, 2.85);
    keyLight.position.copy(sunDir).multiplyScalar(260);
    keyLight.castShadow = preset.key !== 'LITE';
    keyLight.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize);
    keyLight.shadow.radius = 3.2;
    keyLight.shadow.camera.left = -148;
    keyLight.shadow.camera.right = 148;
    keyLight.shadow.camera.top = 130;
    keyLight.shadow.camera.bottom = -130;
    keyLight.shadow.camera.near = 45;
    keyLight.shadow.camera.far = 520;
    keyLight.shadow.bias = -0.00025;
    keyLight.shadow.normalBias = 0.03;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x6c9cc4, 0.45);
    fillLight.position.set(160, 85, -140);
    scene.add(fillLight);

    // Coordinate Void Grid Floor
    const { mesh: voidGrid, mat: voidGridMat } = createVoidGridFloor(trackGeo, trackMat);
    scene.add(voidGrid);

    // Textures & Terrain Mesh (instant placeholder -> seamless worker upgrade)
    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const tableTexs = createMarleyWarTableTextures(preset.textureSize, maxAniso);
    Object.values(tableTexs).forEach(trackTex);
    const splatBundle = createSplatTextureBundle(Math.min(256, preset.textureSize), maxAniso);
    Object.values(splatBundle).forEach(trackTex);
    const initSplatTex = trackTex(
      new THREE.DataTexture(new Uint8Array([255, 0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0]), 2, 2, THREE.RGBAFormat)
    );
    initSplatTex.needsUpdate = true;

    let activeCols = 80;
    let activeRows = 68;
    let activeHeightData = null;
    const sampleCurrentHeight = (x, z) => {
      if (!activeHeightData) return sampleMarleyMainlandHeight(x, z);
      const gx = ((x + MARLEY_SLAB_W * 0.5) / MARLEY_SLAB_W) * (activeCols - 1);
      const gz = ((z + MARLEY_SLAB_D * 0.5) / MARLEY_SLAB_D) * (activeRows - 1);
      const cx = Math.max(0, Math.min(activeCols - 1.001, gx));
      const cz = Math.max(0, Math.min(activeRows - 1.001, gz));
      const x0 = Math.floor(cx);
      const z0 = Math.floor(cz);
      const u = cx - x0;
      const v = cz - z0;
      const i00 = z0 * activeCols + x0;
      return (
        activeHeightData[i00] * (1 - u) * (1 - v) +
        activeHeightData[i00 + 1] * u * (1 - v) +
        activeHeightData[i00 + activeCols] * (1 - u) * v +
        activeHeightData[i00 + activeCols + 1] * u * v
      );
    };

    const terrainMat = createSplatTerrainMaterial({
      splatBundle,
      splatMapTex: initSplatTex,
      normalMap: tableTexs.terrainNormalMap,
      roughnessMap: tableTexs.terrainRoughnessMap,
      aoMap: tableTexs.terrainAOMap,
      displacementScale: 0.28,
      normalScale: 1.45,
      tileScale: 16.0,
      splatStrength: 0.80,
      trackMat,
    });
    const terrainGroup = new THREE.Group();
    scene.add(terrainGroup);

    const terrainMesh = new THREE.Mesh(buildPlaceholderGeometry(activeCols, activeRows), terrainMat);
    terrainMesh.castShadow = true;
    terrainMesh.receiveShadow = true;
    terrainGroup.add(terrainMesh);

    const brassMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xc9a66b,
        normalMap: tableTexs.brassNormalMap,
        normalScale: new THREE.Vector2(0.45, 0.45),
        roughnessMap: tableTexs.brassRoughnessMap,
        metalness: 0.74,
        roughness: 0.32,
        envMapIntensity: 1.25,
      })
    );

    // Cutaway War Table Slate Skirt + Translucent Ocean Edge Band
    const slabSkirt = createDioramaSlabSkirt({
      width: MARLEY_SLAB_W,
      depth: MARLEY_SLAB_D,
      height: MARLEY_SLAB_HEIGHT,
      wallColor: 0x16222c,
      normalMap: tableTexs.masonryNormalMap,
      roughnessMap: tableTexs.masonryRoughnessMap,
      aoMap: tableTexs.masonryAOMap,
      trackGeo,
      trackMat,
    });
    scene.add(slabSkirt);

    const waterUniforms = {
      uTime: { value: 0 },
      uDefcon: { value: sceneRefs.current.defcon },
      uRadarVis: { value: layerFilters.radar ? 1.0 : 0.0 },
      uSunDir: { value: sunDir },
    };
    const { waterMesh } = createWaterSlabMesh({
      width: MARLEY_SLAB_W,
      depth: MARLEY_SLAB_D,
      uniforms: waterUniforms,
      trackGeo,
      trackMat,
    });
    scene.add(waterMesh);

    // --- BRASS CONTINENTAL RAILWAY SPLINES ---
    const railGroup = new THREE.Group();
    scene.add(railGroup);
    let railMeshes = [];
    function rebuildBrassRails() {
      railMeshes.forEach((m) => {
        railGroup.remove(m);
        m.geometry.dispose();
      });
      railMeshes = [];
      MARLEY_RAIL_LINES.forEach((pts) => {
        const dense = [];
        for (let i = 0; i < pts.length - 1; i++) {
          const [ax, az] = pts[i];
          const [bx, bz] = pts[i + 1];
          const segs = 10;
          for (let s = 0; s < segs; s++) {
            const t = s / segs;
            const rx = ax + (bx - ax) * t;
            const rz = az + (bz - az) * t;
            dense.push(new THREE.Vector3(rx, Math.max(0.45, sampleCurrentHeight(rx, rz)) + 0.24, rz));
          }
        }
        const [lx, lz] = pts[pts.length - 1];
        dense.push(new THREE.Vector3(lx, Math.max(0.45, sampleCurrentHeight(lx, lz)) + 0.24, lz));
        const curve = new THREE.CatmullRomCurve3(dense);
        const geo = new THREE.TubeGeometry(curve, 96, 0.22, 6, false);
        const mesh = new THREE.Mesh(geo, brassMat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        railGroup.add(mesh);
        railMeshes.push(mesh);
      });
    }
    rebuildBrassRails();

    // --- SCULPTED MINIATURE SETTLEMENTS, WALLS & HERO LANDMARKS (INSTANCED & POOLS) ---
    const urbanGroup = new THREE.Group();
    scene.add(urbanGroup);

    const creamStoneMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xc4b59d,
        normalMap: tableTexs.masonryNormalMap,
        normalScale: new THREE.Vector2(0.75, 0.75),
        roughnessMap: tableTexs.masonryRoughnessMap,
        aoMap: tableTexs.masonryAOMap,
        aoMapIntensity: 0.45,
        roughness: 0.86,
        metalness: 0.04,
        side: THREE.DoubleSide,
      })
    );
    const brickWallMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xa2664d,
        normalMap: tableTexs.masonryNormalMap,
        normalScale: new THREE.Vector2(0.8, 0.8),
        roughnessMap: tableTexs.masonryRoughnessMap,
        aoMap: tableTexs.masonryAOMap,
        aoMapIntensity: 0.45,
        roughness: 0.88,
        metalness: 0.02,
      })
    );
    const slateRoofMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x455360,
        normalMap: tableTexs.roofNormalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughnessMap: tableTexs.roofRoughnessMap,
        roughness: 0.78,
        metalness: 0.06,
      })
    );
    const sandstoneMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xb38252,
        normalMap: tableTexs.masonryNormalMap,
        normalScale: new THREE.Vector2(0.95, 0.95),
        roughnessMap: tableTexs.masonryRoughnessMap,
        aoMap: tableTexs.masonryAOMap,
        aoMapIntensity: 0.5,
        roughness: 0.90,
        metalness: 0.0,
        side: THREE.DoubleSide,
      })
    );
    const darkHangarsMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x0b1016 }));

    // 1. Paradis Island Solid Concentric Stone Walls + Bastions & Mitras Dome (-90, -68)
    const paradisMini = new THREE.Group();
    [
      [2.65, 3.15, 1.35, 32],
      [4.75, 5.25, 1.35, 36],
      [6.9, 7.45, 1.4, 40],
    ].forEach(([ri, ro, wh, segs]) => {
      const ring = new THREE.Mesh(trackGeo(createSolidRingGeo(ri, ro, wh, segs)), creamStoneMat);
      ring.castShadow = true;
      ring.receiveShadow = true;
      paradisMini.add(ring);
    });
    [0, Math.PI / 2, Math.PI, Math.PI * 1.5].forEach((ang) => {
      const bastion = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.75, 0.85, 1.48, 12)), creamStoneMat);
      bastion.position.set(Math.cos(ang) * 7.55, 0.72, Math.sin(ang) * 7.55);
      bastion.castShadow = true;
      paradisMini.add(bastion);
    });
    const parCenter = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.15, 1.35, 0.95, 14)), creamStoneMat);
    parCenter.position.y = 0.48;
    parCenter.castShadow = true;
    const parDome = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.85, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5)),
      slateRoofMat
    );
    parDome.position.y = 0.94;
    parDome.castShadow = true;
    paradisMini.add(parCenter, parDome);
    urbanGroup.add(paradisMini);

    // 2. Liberio Solid Walled Citadel, Tybur Oval Amphitheater & Bay Piers (-54, -46)
    const liberioMini = new THREE.Group();
    const libWall = new THREE.Mesh(trackGeo(createSolidRingGeo(6.2, 6.9, 1.45, 32)), creamStoneMat);
    libWall.castShadow = true;
    libWall.receiveShadow = true;
    liberioMini.add(libWall);
    const tyburOval = new THREE.Mesh(trackGeo(createSolidRingGeo(1.25, 1.75, 0.95, 20)), sandstoneMat);
    tyburOval.scale.set(1.25, 1.0, 0.9);
    tyburOval.position.set(2.6, 0.0, 1.4);
    tyburOval.castShadow = true;
    liberioMini.add(tyburOval);
    [-1.8, 1.8].forEach((dz) => {
      const pier = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.0, 0.65, 1.0)), creamStoneMat);
      pier.position.set(-7.6, 0.25, dz);
      pier.castShadow = true;
      pier.receiveShadow = true;
      liberioMini.add(pier);
    });
    const libWarehouse = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.6, 0.85, 2.8)), brickWallMat);
    libWarehouse.position.set(-5.8, 0.42, 0.0);
    libWarehouse.castShadow = true;
    liberioMini.add(libWarehouse);
    urbanGroup.add(liberioMini);

    // 2b. Karifa Harbor Staging Piers & Warehouses (-72, -18)
    const karifaMini = new THREE.Group();
    [-1.6, 0.4, 2.4].forEach((dz) => {
      const kPier = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.8, 0.55, 0.85)), creamStoneMat);
      kPier.position.set(-4.2, 0.22, dz);
      kPier.castShadow = true;
      karifaMini.add(kPier);
    });
    urbanGroup.add(karifaMini);

    // 2c. Lakua Western Bastion Perimeter (-104, 18)
    const lakuaMini = new THREE.Group();
    const lakuaWall = new THREE.Mesh(trackGeo(createSolidRingGeo(4.1, 4.75, 1.35, 10)), creamStoneMat);
    lakuaWall.castShadow = true;
    lakuaWall.receiveShadow = true;
    lakuaMini.add(lakuaWall);
    urbanGroup.add(lakuaMini);

    // 3. Fort Salta Monumental Mesa Ramparts (ground-aligned) + Twin Carved Hangar Tunnels (34, 38)
    const saltaTopGroup = new THREE.Group();
    const saltaRing = new THREE.Mesh(trackGeo(createSolidRingGeo(8.8, 9.6, 1.65, 24)), sandstoneMat);
    saltaRing.castShadow = true;
    saltaRing.receiveShadow = true;
    saltaTopGroup.add(saltaRing);
    for (let t = 0; t < 8; t++) {
      const ang = (t / 8) * Math.PI * 2;
      const merlon = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.65, 0.78, 2.25, 8)), creamStoneMat);
      merlon.position.set(Math.cos(ang) * 9.2, 1.1, Math.sin(ang) * 9.2);
      merlon.castShadow = true;
      saltaTopGroup.add(merlon);
    }
    const saltaKeep = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.4, 1.5, 2.8)), sandstoneMat);
    saltaKeep.position.y = 0.75;
    saltaKeep.castShadow = true;
    saltaTopGroup.add(saltaKeep);
    urbanGroup.add(saltaTopGroup);

    // Twin iconic grey-concrete dirigible hangar bays jutting horizontally SE from Fort Salta mesa base
    const saltaHangarGroup = new THREE.Group();
    const concreteMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x8f8a80,
        normalMap: tableTexs.masonryNormalMap,
        normalScale: new THREE.Vector2(0.7, 0.7),
        roughnessMap: tableTexs.masonryRoughnessMap,
        roughness: 0.84,
        metalness: 0.06,
      })
    );
    [
      [42.8, 47.4, -0.78],
      [46.2, 43.8, -0.68],
    ].forEach(([hx, hz, ry]) => {
      const bunker = new THREE.Group();
      // Shell laid horizontal along local X so outer bunker.rotation.y points cleanly without tilt
      const shell = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.78, 1.88, 6.4, 14, 1, false, 0, Math.PI)), concreteMat);
      shell.rotation.z = Math.PI / 2;
      shell.castShadow = true;
      shell.receiveShadow = true;
      const portal = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.3, 1.3, 0.4, 12, 1, false, 0, Math.PI)), darkHangarsMat);
      portal.rotation.z = Math.PI / 2;
      portal.position.set(3.08, 0.0, 0);
      const apron = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.4, 0.35, 3.8)), creamStoneMat);
      apron.position.set(4.1, -0.1, 0);
      bunker.add(shell, portal, apron);
      bunker.rotation.y = ry;
      bunker.position.set(hx, 0, hz);
      bunker.userData = { hx, hz };
      saltaHangarGroup.add(bunker);
    });
    urbanGroup.add(saltaHangarGroup);

    // 4. Coastal Stone Viaduct Bridges spanning shallow channels along southern gulf & Karifa
    const bridgeGroup = new THREE.Group();
    MARLEY_BRIDGE_LINKS.forEach((br) => {
      const bridgeMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(br.len, 0.65, 1.05)), creamStoneMat);
      bridgeMesh.position.set(br.x, 0.55, br.z);
      bridgeMesh.rotation.y = br.rotY;
      bridgeMesh.castShadow = true;
      bridgeMesh.receiveShadow = true;
      bridgeGroup.add(bridgeMesh);
    });
    urbanGroup.add(bridgeGroup);

    // 4. Fort Slava Star Bastion, Corner Turrets & Keep Roof (92, 4)
    const slavaMini = new THREE.Group();
    const slavaOuter = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(6.8, 7.6, 2.0, 8)), creamStoneMat);
    slavaOuter.position.y = 1.0;
    slavaOuter.castShadow = true;
    slavaOuter.receiveShadow = true;
    for (let t = 0; t < 4; t++) {
      const ang = (t / 4) * Math.PI * 2 + Math.PI / 4;
      const turret = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.75, 0.9, 2.7, 8)), creamStoneMat);
      turret.position.set(Math.cos(ang) * 6.8, 1.35, Math.sin(ang) * 6.8);
      turret.castShadow = true;
      slavaMini.add(turret);
    }
    const slavaKeep = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.2, 2.1, 3.6)), brickWallMat);
    slavaKeep.position.y = 2.35;
    slavaKeep.castShadow = true;
    const slavaKeepRoof = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.2, 2.9, 1.2, 4)), slateRoofMat);
    slavaKeepRoof.rotation.y = Math.PI / 4;
    slavaKeepRoof.position.y = 3.95;
    slavaKeepRoof.castShadow = true;
    slavaMini.add(slavaOuter, slavaKeep, slavaKeepRoof);
    urbanGroup.add(slavaMini);

    // 5. Odiha Harbor Piers, Brick Warehouses & Crane Silhouette (86, 68)
    const odihaMini = new THREE.Group();
    [-3.4, -1.0, 1.4, 3.8].forEach((px) => {
      const pier = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.0, 0.65, 6.4)), creamStoneMat);
      pier.position.set(px, 0.25, 4.4);
      pier.castShadow = true;
      pier.receiveShadow = true;
      odihaMini.add(pier);
    });
    const odihaStore = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.8, 1.15, 2.0)), brickWallMat);
    odihaStore.position.set(0.2, 0.6, 0.2);
    odihaStore.castShadow = true;
    const odihaCrane = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 2.4, 0.28)), brassMat);
    odihaCrane.position.set(3.8, 1.3, 5.2);
    odihaCrane.castShadow = true;
    odihaMini.add(odihaStore, odihaCrane);
    urbanGroup.add(odihaMini);

    // 6. Instanced Miniature European Gabled Houses (facade window atlas + overhanging gable roofs)
    const miniBldgGeo = trackGeo(new THREE.BoxGeometry(0.95, 1.0, 0.95));
    miniBldgGeo.translate(0, 0.5, 0);
    const miniRoofGeo = createGableRoofGeo(trackGeo);

    const miniBldgMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: splatBundle.facadeMap,
        normalMap: tableTexs.masonryNormalMap,
        normalScale: new THREE.Vector2(0.7, 0.7),
        roughnessMap: tableTexs.masonryRoughnessMap,
        aoMap: tableTexs.masonryAOMap,
        aoMapIntensity: 0.42,
        roughness: 0.86,
        metalness: 0.02,
      })
    );
    const miniRoofMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        normalMap: tableTexs.roofNormalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughnessMap: tableTexs.roofRoughnessMap,
        roughness: 0.78,
        metalness: 0.05,
      })
    );
    const miniLayouts = [];
    const rng = (() => {
      let s = 33981;
      return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    })();
    const townHubs = [
      { x: -54, z: -46, r: 5.2, n: 68 }, // Liberio
      { x: -72, z: -18, r: 3.6, n: 26 }, // Karifa
      { x: -104, z: 18, r: 3.6, n: 24 }, // Lakua
      { x: -6, z: 12, r: 4.5, n: 34 },   // Lago
      { x: 86, z: 68, r: 5.4, n: 40 },   // Odiha
      { x: 92, z: 4, r: 4.4, n: 26 },    // Fort Slava interior
      { x: 34, z: 38, r: 7.4, n: 32, onMesa: true }, // Fort Salta mesa top
      { x: -90, z: -68, r: 4.4, n: 24 }, // Paradis
      ...MARLEY_SECONDARY_OUTPOSTS,
    ];
    townHubs.forEach((hub) => {
      const n = Math.max(4, Math.round(hub.n * preset.detailScale));
      for (let i = 0; i < n; i++) {
        const a = rng() * Math.PI * 2;
        const rad = Math.sqrt(rng()) * hub.r;
        miniLayouts.push({
          x: hub.x + Math.cos(a) * rad,
          z: hub.z + Math.sin(a) * rad,
          sx: 0.68 + rng() * 0.78,
          sy: 0.58 + rng() * 0.98,
          sz: 0.68 + rng() * 0.78,
          rotY: rng() * Math.PI,
          isBrick: rng() < 0.45,
          isSlate: rng() < 0.25,
          roofTone: rng(),
          onMesa: Boolean(hub.onMesa),
        });
      }
    });
    const miniBldgInst = new THREE.InstancedMesh(miniBldgGeo, miniBldgMat, Math.max(1, miniLayouts.length));
    miniBldgInst.castShadow = true;
    miniBldgInst.receiveShadow = true;
    miniBldgInst.count = miniLayouts.length;

    const miniRoofInst = new THREE.InstancedMesh(miniRoofGeo, miniRoofMat, Math.max(1, miniLayouts.length));
    miniRoofInst.castShadow = true;
    miniRoofInst.receiveShadow = true;
    miniRoofInst.count = miniLayouts.length;
    urbanGroup.add(miniBldgInst, miniRoofInst);

    // 7. Alpha-Cutout Instanced Valley Trees & Woodland Clusters across green plains & Paradis hills
    const foliageGeo = createAlphaFoliageGeo(1.7, trackGeo);
    const foliageMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: splatBundle.foliageTex,
        alphaTest: 0.45,
        side: THREE.DoubleSide,
        roughness: 0.92,
        metalness: 0.0,
      })
    );
    const treeSpecs = [];
    const targetTreeCount = Math.round(320 * preset.detailScale);
    let treeTries = 0;
    while (treeSpecs.length < targetTreeCount && treeTries < 2200) {
      treeTries++;
      const tx = (rng() - 0.5) * 230;
      const tz = (rng() - 0.5) * 185;
      const land = evalMarleyLandMask(tx, tz);
      if (land < 0.08) continue;
      if (evalMarleyRiverMask(tx, tz) > 0.25) continue;
      const slavaGreen = Math.exp(-Math.pow((tx - 76) / 28, 2) - Math.pow((tz - 6) / 20, 2));
      const lagoGreen = Math.exp(-Math.pow((tx + 14) / 36, 2) - Math.pow((tz - 4) / 24, 2));
      const parGreen = Math.exp(-Math.pow((tx + 90) / 20, 2) - Math.pow((tz + 68) / 24, 2));
      if (Math.max(slavaGreen, lagoGreen, parGreen) < 0.28 && rng() > 0.14) continue;
      if (Math.hypot(tx - 34, tz - 38) < 19) continue;
      treeSpecs.push({ x: tx, z: tz, s: 0.55 + rng() * 0.65, tint: rng() });
    }
    const treeInst = new THREE.InstancedMesh(foliageGeo, foliageMat, Math.max(1, treeSpecs.length));
    treeInst.castShadow = true;
    treeInst.receiveShadow = true;
    treeInst.count = treeSpecs.length;
    urbanGroup.add(treeInst);

    const dummy = new THREE.Object3D();
    const cCream = new THREE.Color(0xcabca6);
    const cBrick = new THREE.Color(0x9e5f47);
    const cSlate = new THREE.Color(0x4a5866);
    const cRoofSlate = new THREE.Color(0x3a4754);
    const cRoofTerra = new THREE.Color(0x8c4d3b);
    const cRoofWarm = new THREE.Color(0x6d5243);
    const cTreeA = new THREE.Color(0x4e623d);
    const cTreeB = new THREE.Color(0x617347);

    function groundSettlements() {
      paradisMini.position.set(-90, Math.max(0.4, sampleCurrentHeight(-90, -68)) - 0.1, -68);
      liberioMini.position.set(-54, Math.max(0.4, sampleCurrentHeight(-54, -46)) - 0.1, -46);
      karifaMini.position.set(-72, Math.max(0.2, sampleCurrentHeight(-72, -18)) - 0.1, -18);
      lakuaMini.position.set(-104, Math.max(0.3, sampleCurrentHeight(-104, 18)) - 0.1, 18);
      const saltaTopY = sampleCurrentHeight(34, 38);
      saltaTopGroup.position.set(34, Math.max(14, saltaTopY) - 0.15, 38);
      saltaHangarGroup.children.forEach((b) => {
        const bh = Math.max(1.2, sampleCurrentHeight(b.userData.hx, b.userData.hz));
        b.position.y = bh + 0.55;
      });
      slavaMini.position.set(92, Math.max(0.8, sampleCurrentHeight(92, 4)) - 0.2, 4);
      odihaMini.position.set(86, Math.max(0.2, sampleCurrentHeight(86, 68)) - 0.1, 68);

      for (let i = 0; i < miniLayouts.length; i++) {
        const m = miniLayouts[i];
        const y = m.onMesa ? Math.max(14, saltaTopY) : Math.max(0.4, sampleCurrentHeight(m.x, m.z));
        dummy.position.set(m.x, y - 0.15, m.z);
        dummy.rotation.set(0, m.rotY, 0);
        dummy.scale.set(m.sx, m.sy, m.sz);
        dummy.updateMatrix();
        miniBldgInst.setMatrixAt(i, dummy.matrix);
        miniBldgInst.setColorAt(i, m.isSlate ? cSlate : m.isBrick ? cBrick : cCream);

        dummy.position.set(m.x, y - 0.15 + m.sy, m.z);
        dummy.scale.set(m.sx * 1.06, Math.max(0.55, m.sy * 0.72), m.sz * 1.06);
        dummy.updateMatrix();
        miniRoofInst.setMatrixAt(i, dummy.matrix);
        miniRoofInst.setColorAt(i, m.roofTone < 0.45 ? cRoofTerra : m.roofTone < 0.78 ? cRoofSlate : cRoofWarm);
      }
      miniBldgInst.instanceMatrix.needsUpdate = true;
      if (miniBldgInst.instanceColor) miniBldgInst.instanceColor.needsUpdate = true;
      miniRoofInst.instanceMatrix.needsUpdate = true;
      if (miniRoofInst.instanceColor) miniRoofInst.instanceColor.needsUpdate = true;

      for (let i = 0; i < treeSpecs.length; i++) {
        const tr = treeSpecs[i];
        const ty = sampleCurrentHeight(tr.x, tr.z);
        if (ty < 0.5 || ty > 10.5) {
          dummy.scale.set(0, 0, 0);
        } else {
          dummy.position.set(tr.x, ty + 0.18, tr.z);
          dummy.rotation.set(0, i * 1.1, 0);
          dummy.scale.set(tr.s * 1.15, tr.s * 0.72, tr.s * 1.15);
        }
        dummy.updateMatrix();
        treeInst.setMatrixAt(i, dummy.matrix);
        treeInst.setColorAt(i, tr.tint < 0.5 ? cTreeA : cTreeB);
      }
      treeInst.instanceMatrix.needsUpdate = true;
      if (treeInst.instanceColor) treeInst.instanceColor.needsUpdate = true;
    }
    groundSettlements();

    // --- CRUISING WARSHIP FLEETS, ANCHORED SHIPS & WAKES ---
    const fleetGroup = new THREE.Group();
    scene.add(fleetGroup);
    const hullMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b4550, roughness: 0.55, metalness: 0.45 }));
    const deckMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x6c737a, roughness: 0.65, metalness: 0.25 }));
    const wakeMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xdcf4ff, transparent: true, opacity: 0.34, side: THREE.DoubleSide }));
    const wakeGeo = trackGeo(new THREE.BufferGeometry());
    wakeGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.08, -1.6, -1.4, 0.08, -7.2, 1.4, 0.08, -7.2], 3));

    const movingFleets = [];
    MARLEY_NAVAL_PATHS.forEach((pts, idx) => {
      const vecs = pts.map(([x, z]) => new THREE.Vector3(x, 0.04, z));
      const curve = new THREE.CatmullRomCurve3(vecs);
      const ship = buildWarshipGroup({ hullMat, deckMat, brassMat, trackGeo, trackMat });
      const wake = new THREE.Mesh(wakeGeo, wakeMat);
      ship.add(wake);
      ship.scale.setScalar(1.1);
      fleetGroup.add(ship);
      movingFleets.push({ curve, mesh: ship, progress: idx * 0.28, speed: 0.016 + idx * 0.004 });
    });
    // Anchored harbor vessels off Odiha, Liberio/Karifa channel, and Fort Slava bay
    [
      { x: 102, z: 82, ry: -2.2, s: 1.25, wake: true },
      { x: 96, z: 75, ry: -0.9, s: 0.85, wake: false },
      { x: -82, z: -28, ry: 1.4, s: 1.05, wake: true },
      { x: 104, z: 22, ry: -2.6, s: 0.82, wake: false },
    ].forEach((sv) => {
      const vessel = buildWarshipGroup({ hullMat, deckMat, brassMat, trackGeo, trackMat });
      if (sv.wake) vessel.add(new THREE.Mesh(wakeGeo, wakeMat));
      vessel.position.set(sv.x, 0.04, sv.z);
      vessel.rotation.y = sv.ry;
      vessel.scale.setScalar(sv.s);
      fleetGroup.add(vessel);
    });

    // --- ANIMATED ZEPPELIN AIRSHIPS, MOORED SALTA ZEPPELIN & SUBTLE CORRIDORS ---
    const airshipGroup = new THREE.Group();
    scene.add(airshipGroup);
    const zeppelinMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xded8cc, roughness: 0.50, metalness: 0.14 }));
    const gondolaMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2c333b, roughness: 0.65, metalness: 0.55 }));
    const corridorMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffd180, transparent: true, opacity: 0.14 }));

    const movingBlimps = [];
    MARLEY_AIRSHIP_PATHS.forEach((pts, idx) => {
      const vecs = pts.map(([x, z]) => new THREE.Vector3(x, 21 + idx * 2.5, z));
      const curve = new THREE.CatmullRomCurve3(vecs, true);
      const arcLine = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(curve, 64, 0.08, 4, true)), corridorMat);
      airshipGroup.add(arcLine);

      const blimp = buildZeppelinGroup({ bodyMat: zeppelinMat, gondolaMat, trackGeo });
      blimp.scale.setScalar(1.25);
      airshipGroup.add(blimp);
      movingBlimps.push({ curve, mesh: blimp, progress: idx * 0.33, speed: 0.014 + idx * 0.003 });
    });
    // Parked Marleyan airship hovering outside Fort Salta's hangar doors & one east of Slava
    const parkedSaltaBlimp = buildZeppelinGroup({ bodyMat: zeppelinMat, gondolaMat, trackGeo });
    parkedSaltaBlimp.position.set(52, 6.8, 49);
    parkedSaltaBlimp.rotation.y = -0.65;
    parkedSaltaBlimp.scale.setScalar(1.15);
    const slavaBlimp = buildZeppelinGroup({ bodyMat: zeppelinMat, gondolaMat, trackGeo });
    slavaBlimp.position.set(112, 11.5, 16);
    slavaBlimp.rotation.y = -1.75;
    slavaBlimp.scale.setScalar(1.3);
    airshipGroup.add(parkedSaltaBlimp, slavaBlimp);

    // --- TITAN AIRDROP ZONES (SLEEK HALO RINGS) ---
    const airdropGroup = new THREE.Group();
    scene.add(airdropGroup);
    const dropRingGeo = trackGeo(new THREE.RingGeometry(4.4, 4.72, 32));
    const dropRingMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.44, side: THREE.DoubleSide }));
    const dropRings = [];
    [
      [-54, -46],
      [92, 4],
      [-6, 12],
      [-90, -68],
    ].forEach(([dx, dz]) => {
      const rm = new THREE.Mesh(dropRingGeo, dropRingMat);
      rm.rotation.x = -Math.PI / 2;
      rm.position.set(dx, Math.max(0.6, sampleCurrentHeight(dx, dz)) + 0.7, dz);
      airdropGroup.add(rm);
      dropRings.push({ mesh: rm, x: dx, z: dz });
    });

    // --- CLEAN CYAN BEACON DOTS, 3D LEADER LINES & BRACKETED LABELS ---
    labelsEl.innerHTML = '';
    const beaconGroup = new THREE.Group();
    scene.add(beaconGroup);
    const hitMat = trackMat(new THREE.MeshBasicMaterial({ visible: false }));
    const leaderLineMat = trackMat(new THREE.LineBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.78 }));
    const beaconEntries = [];

    MARLEY_LANDMARKS.forEach((lm) => {
      const gy = Math.max(0.5, sampleCurrentHeight(lm.x, lm.z));
      const basePos = new THREE.Vector3(lm.x, gy + (lm.id === 'fort-salta' ? 1.8 : 1.3), lm.z);
      const labelPos = new THREE.Vector3(
        lm.x + (lm.labelOffset?.[0] || 0),
        gy + (lm.labelOffset?.[1] || 13),
        lm.z + (lm.labelOffset?.[2] || 0)
      );

      const pinGroup = new THREE.Group();
      pinGroup.position.copy(basePos);
      pinGroup.userData = lm;

      // Crisp glowing circular cyan orb + soft radial halo sprite (matches reference War Table callouts)
      const core = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.95, 12, 10)),
        trackMat(new THREE.MeshBasicMaterial({ color: 0xdffbff }))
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

      // Angled hairline leader connecting the glowing orb directly to the CSS label bottom
      const lineGeo = trackGeo(new THREE.BufferGeometry().setFromPoints([basePos, labelPos]));
      const leaderLine = new THREE.Line(lineGeo, leaderLineMat);
      beaconGroup.add(leaderLine);

      const lbl = document.createElement('button');
      lbl.type = 'button';
      lbl.className = `marley-pin-label${lm.portalTarget ? ' is-portal' : ''}`;
      lbl.innerHTML = `[ ${lm.name.toUpperCase()} ]`;
      lbl.addEventListener('click', (e) => {
        e.stopPropagation();
        sceneRefs.current.onSelect?.(lm);
      });
      labelsEl.appendChild(lbl);

      beaconEntries.push({ lm, pinGroup, glowSprite, leaderLine, basePos, labelPos, el: lbl, lastOpacity: -1 });
    });

    // Projected War Table Decals (Cartographic Compass Rose + Siege Scorch Ring at Fort Slava)
    const compassDecal = createProjectedDecal({
      x: -102,
      z: 84,
      width: 34,
      depth: 34,
      tex: splatBundle.decalCompassTex,
      sampleHeight: () => -0.05,
      yOffset: 0.08,
      opacity: 0.78,
      segs: 2,
      trackGeo,
      trackMat,
    });
    scene.add(compassDecal);
    const slavaScorchDecal = createProjectedDecal({
      x: 92,
      z: 4,
      width: 24,
      depth: 24,
      tex: splatBundle.decalScorchTex,
      sampleHeight: sampleCurrentHeight,
      yOffset: 0.16,
      opacity: 0.34,
      segs: 6,
      trackGeo,
      trackMat,
    });
    scene.add(slavaScorchDecal);

    // --- OFF-MAIN-THREAD TERRAIN WORKER ---
    const worker = new Worker(new URL('../../scripts/marley/marleyTerrainWorker.js', import.meta.url), { type: 'module' });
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

      rebuildBrassRails();
      groundSettlements();
      dropRings.forEach((dr) => {
        dr.mesh.position.y = Math.max(0.6, sampleCurrentHeight(dr.x, dr.z)) + 0.85;
      });
      beaconEntries.forEach((be) => {
        const gy = Math.max(0.5, sampleCurrentHeight(be.lm.x, be.lm.z));
        const pinY = gy + (be.lm.id === 'fort-salta' ? 1.8 : 1.3);
        be.basePos.set(be.lm.x, pinY, be.lm.z);
        be.pinGroup.position.copy(be.basePos);
        be.labelPos.y = gy + (be.lm.labelOffset?.[1] || 13);
        be.leaderLine.geometry.setFromPoints([be.basePos, be.labelPos]);
      });

      setBooting(false);
      if (onWorkerReady) onWorkerReady(true);
    };
    worker.onerror = () => {
      setBooting(false);
      if (onWorkerReady) onWorkerReady(true);
    };
    worker.postMessage({ gridSize: preset.terrainGrid });

    // Live Control API exposed to React props without re-mounting WebGL
    const focusLandmark = (lx, lz) => {
      const gy = Math.max(1, sampleCurrentHeight(lx, lz));
      gsap.to(camera.position, { x: lx - 14, y: gy + 64, z: lz + 78, duration: 1.15, ease: 'power3.inOut' });
      gsap.to(controls.target, { x: lx, y: gy + 2, z: lz, duration: 1.15, ease: 'power3.inOut' });
    };

    const applyFilters = (f) => {
      if (!f) return;
      waterUniforms.uRadarVis.value = f.radar ? 1.0 : 0.0;
      airdropGroup.visible = Boolean(f.airdrop);
      fleetGroup.visible = Boolean(f.fleets);
      railGroup.visible = Boolean(f.rails);
      urbanGroup.visible = Boolean(f.cities);
      airshipGroup.visible = Boolean(f.airships);
      gsap.to(terrainGroup.scale, { y: f.relief ? 1.0 : 0.25, duration: 0.6, ease: 'power2.out' });
    };
    applyFilters(sceneRefs.current.filters);

    const setDefcon = (active) => {
      const val = active ? 1.0 : 0.0;
      gsap.to(waterUniforms.uDefcon, { value: val, duration: 0.7 });
      gsap.to(voidGridMat.uniforms.uDefcon, { value: val, duration: 0.7 });
      gsap.to(scene.fog.color, active ? { r: 0.14, g: 0.03, b: 0.03, duration: 0.7 } : { r: 0.043, g: 0.086, b: 0.125, duration: 0.7 });
    };

    sceneRefs.current.liveApi = { focusLandmark, applyFilters, setDefcon };

    // Mouse hover/click raycasting on 3D pins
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

    // Zero-setState 60 FPS Render Loop + 3s Grace FPS Downgrade Monitor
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

      if (fleetGroup.visible) {
        for (let i = 0; i < movingFleets.length; i++) {
          const fl = movingFleets[i];
          fl.progress = (fl.progress + delta * fl.speed) % 1;
          const pt = fl.curve.getPointAt(fl.progress);
          const lookPt = fl.curve.getPointAt((fl.progress + 0.01) % 1);
          fl.mesh.position.copy(pt);
          fl.mesh.lookAt(lookPt);
        }
      }

      if (airshipGroup.visible) {
        for (let i = 0; i < movingBlimps.length; i++) {
          const bl = movingBlimps[i];
          bl.progress = (bl.progress + delta * bl.speed) % 1;
          const pt = bl.curve.getPointAt(bl.progress);
          const lookPt = bl.curve.getPointAt((bl.progress + 0.015) % 1);
          bl.mesh.position.copy(pt);
          bl.mesh.position.y += Math.sin(elapsed * 1.4 + i) * 0.45;
          bl.mesh.lookAt(lookPt);
        }
      }

      if (airdropGroup.visible) {
        for (let i = 0; i < dropRings.length; i++) {
          const s = 1 + Math.sin(elapsed * 2.8 + i) * 0.16;
          dropRings[i].mesh.scale.set(s, s, 1);
        }
      }

      // Project crisp bracketed CSS label callouts cleanly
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

      railMeshes.forEach((m) => m.geometry.dispose());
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
          <span>INITIALIZING WAR TABLE // LOADING MARLEY CONTINENT...</span>
        </div>
      )}
      {contextLost && (
        <div className="paradis-recovery-overlay interactive">
          <div className="paradis-recovery-card tactical-glass">
            <p className="text-[10px] tracking-[0.35em] text-amber-400 mb-2">&gt; WEBGL CONTEXT LOST</p>
            <h2 className="text-xl font-bold tracking-wider text-white mb-2">WAR TABLE TELEMETRY SUSPENDED</h2>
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
