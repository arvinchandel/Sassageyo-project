import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

import {
  WALL_MARIA_R,
  WALL_ROSE_R,
  WALL_SINA_R,
  WALL_HEIGHT,
  TERRAIN_SPAN,
  QUALITY_PRESETS,
  WALL_RINGS,
  WALL_DISTRICTS,
  PARADIS_INTEL_NODES,
  fbm2D,
  getRiverCenterX,
  sampleParadisBaseHeight,
} from '../../scripts/paradis/paradisLoreData.js';
import {
  createParadisBiomeTextures,
  createWallMasonryPBR,
  createFoliageAlphaTextures,
  createSoftGlowTexture,
  createBuildingDetailPBR,
} from '../../scripts/paradis/proceduralTextures.js';
import { createRoofPBR } from '../../scripts/terrainPbrUtils.js';
import {
  createParadisSkyMaterial,
  createParadisTerrainMaterial,
  createWallWeatheredMaterial,
  createOceanMaterial,
  createRiverMaterial,
  createEmbersShaderMaterial,
  createOdmTrailMaterial,
  createVolumetricCloudMaterial,
  createVolumetricShaftMaterial,
  createValleyFogLayerMaterial,
  PARADIS_CINEMA_SHADER,
} from '../../scripts/paradis/shaders/paradisShaders.js';
import { canPlaceFoliage, sdfRiver, sdfWallMasonry } from '../../scripts/paradis/paradisSdf.js';
import {
  mergeGeometriesClean,
  createArchitectureArchetypeGeos,
  generateShapeGrammarCityLayouts,
  generateWorldDressingLayouts,
} from '../../scripts/paradis/proceduralArchitecture.js';

function createRng(seedInit = 51893) {
  let s = seedInit >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function buildTerrainGeometryFromData(gridSize, heightData, normalData) {
  const geo = new THREE.PlaneGeometry(TERRAIN_SPAN, TERRAIN_SPAN, gridSize - 1, gridSize - 1);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const count = Math.min(pos.count, heightData.length);
  for (let i = 0; i < count; i++) {
    pos.setY(i, heightData[i]);
    if (normalData) {
      norm.setXYZ(i, normalData[i * 3], normalData[i * 3 + 1], normalData[i * 3 + 2]);
    }
  }
  pos.needsUpdate = true;
  if (normalData) norm.needsUpdate = true;
  else geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

// Build multi-plane crossed alpha-cutout card BufferGeometry for lush 3D foliage silhouettes
function buildAlphaCanopyCardGeo(width, height, withTopCap = true) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  let vBase = 0;

  const pushQuad = (mat4, upBias = 0.65) => {
    const corners = [
      [-width * 0.5, -height * 0.4, 0, 0, 0],
      [width * 0.5, -height * 0.4, 0, 1, 0],
      [width * 0.5, height * 0.6, 0, 1, 1],
      [-width * 0.5, height * 0.6, 0, 0, 1],
    ];
    const tmp = new THREE.Vector3();
    const nVec = new THREE.Vector3(0, upBias, 0.75).applyMatrix4(new THREE.Matrix4().extractRotation(mat4)).normalize();
    corners.forEach(([x, y, z, u, v]) => {
      tmp.set(x, y, z).applyMatrix4(mat4);
      positions.push(tmp.x, tmp.y, tmp.z);
      normals.push(nVec.x, Math.max(0.45, Math.abs(nVec.y)), nVec.z);
      uvs.push(u, v);
    });
    indices.push(vBase, vBase + 1, vBase + 2, vBase, vBase + 2, vBase + 3);
    vBase += 4;
  };

  const m = new THREE.Matrix4();
  const rX = new THREE.Matrix4();
  const rY = new THREE.Matrix4();
  for (let i = 0; i < 3; i++) {
    rY.makeRotationY((i * Math.PI) / 3);
    rX.makeRotationX(0.22);
    m.multiplyMatrices(rY, rX);
    pushQuad(m, 0.72);
  }
  if (withTopCap) {
    rX.makeRotationX(-Math.PI / 2 + 0.14);
    m.copy(rX);
    m.setPosition(0, height * 0.18, 0);
    pushQuad(m, 1.0);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  return geo;
}

function buildAlphaPineBoughGeo(width, height) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  let vBase = 0;
  const rY = new THREE.Matrix4();
  const tmp = new THREE.Vector3();

  for (let i = 0; i < 3; i++) {
    rY.makeRotationY((i * Math.PI) / 3);
    const corners = [
      [-width * 0.5, 0, 0, 0, 0],
      [width * 0.5, 0, 0, 1, 0],
      [width * 0.5, height, 0, 1, 1],
      [-width * 0.5, height, 0, 0, 1],
    ];
    corners.forEach(([x, y, z, u, v]) => {
      tmp.set(x, y, z).applyMatrix4(rY);
      positions.push(tmp.x, tmp.y, tmp.z);
      // Upward-weighted soft foliage normal for consistent sunlight & shadow shading
      const nx = x === 0 ? 0 : Math.sign(x) * 0.25;
      tmp.set(nx, 0.85, 0.35).applyMatrix4(rY).normalize();
      normals.push(tmp.x, Math.max(0.55, tmp.y), tmp.z);
      uvs.push(u, v);
    });
    indices.push(vBase, vBase + 1, vBase + 2, vBase, vBase + 2, vBase + 3);
    vBase += 4;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  return geo;
}

export default function ParadisScene({
  rootRef,
  navigate,
  qualityTier,
  onSwitchTier,
  fpsRef,
  onWorkerReady,
  resetKey,
}) {
  const containerRef = useRef(null);
  const [booting, setBooting] = useState(true);
  const [contextLost, setContextLost] = useState(false);

  // AudioContext persists lightly across quality switches without leaking
  const audioRef = useRef(null);

  useEffect(() => {
    const rootEl = rootRef.current;
    const container = containerRef.current;
    if (!rootEl || !container) return undefined;

    setBooting(true);
    setContextLost(false);
    if (onWorkerReady) onWorkerReady(false);

    const preset = QUALITY_PRESETS[qualityTier] || QUALITY_PRESETS.BALANCED;
    const q = (id) => rootEl.querySelector(`#${id}`);

    const disposableGeos = [];
    const disposableMats = [];
    const disposableTexs = [];
    const disposableRTs = [];
    const trackGeo = (g) => {
      disposableGeos.push(g);
      return g;
    };
    const trackMat = (m) => {
      disposableMats.push(m);
      return m;
    };
    const trackTex = (t) => {
      disposableTexs.push(t);
      return t;
    };

    const intervals = [];
    const chunkRafIds = [];
    const addInterval = (fn, ms) => {
      const id = setInterval(fn, ms);
      intervals.push(id);
      return id;
    };

    function playSound(type) {
      try {
        if (!audioRef.current) {
          audioRef.current = new (window.AudioContext || window.webkitAudioContext)();
        }
        const ctx = audioRef.current;
        if (ctx.state === 'suspended') ctx.resume();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        if (type === 'hover') {
          osc.frequency.setValueAtTime(920, ctx.currentTime);
          osc.frequency.exponentialRampToValueAtTime(1240, ctx.currentTime + 0.04);
          gain.gain.setValueAtTime(0.015, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.04);
          osc.start();
          osc.stop(ctx.currentTime + 0.04);
        } else if (type === 'click') {
          osc.frequency.setValueAtTime(420, ctx.currentTime);
          osc.frequency.exponentialRampToValueAtTime(210, ctx.currentTime + 0.08);
          gain.gain.setValueAtTime(0.04, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.08);
          osc.start();
          osc.stop(ctx.currentTime + 0.08);
        } else if (type === 'defcon') {
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(520, ctx.currentTime);
          osc.frequency.setValueAtTime(780, ctx.currentTime + 0.1);
          gain.gain.setValueAtTime(0.05, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.2);
          osc.start();
          osc.stop(ctx.currentTime + 0.2);
        }
      } catch {
        // Ignore audio policy restrictions
      }
    }

    // --- SCENE, CAMERA, RENDERER ---
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0c1824);
    scene.fog = new THREE.FogExp2(0x0d1a26, 0.00068);

    const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 1.5, 2400);
    camera.position.set(225, 285, 465);
    camera.lookAt(0, 6, 10);

    const dpr = Math.min(window.devicePixelRatio || 1, preset.maxDpr);
    const renderer = new THREE.WebGLRenderer({
      antialias: preset.key !== 'LITE',
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(dpr);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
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

    let composer = null;
    let bloomPass = null;
    let cinemaPass = null;
    let msaaTarget = null;
    if (preset.bloom) {
      try {
        msaaTarget = new THREE.WebGLMultisampleRenderTarget(
          Math.floor(window.innerWidth * dpr),
          Math.floor(window.innerHeight * dpr),
          { format: THREE.RGBAFormat, encoding: THREE.sRGBEncoding, samples: preset.key === 'ULTRA' ? 4 : 2 }
        );
        disposableRTs.push(msaaTarget);
        composer = new EffectComposer(renderer, msaaTarget);
        composer.setPixelRatio(dpr);
        composer.addPass(new RenderPass(scene, camera));
        bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.24, 0.54, 0.84);
        cinemaPass = new ShaderPass(PARADIS_CINEMA_SHADER);
        composer.addPass(bloomPass);
        composer.addPass(cinemaPass);
      } catch {
        composer = null;
      }
    }

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.055;
    controls.rotateSpeed = 0.65;
    controls.zoomSpeed = 0.85;
    controls.maxPolarAngle = Math.PI / 2 - 0.08;
    controls.minDistance = 42;
    controls.maxDistance = 740;

    let isUserInteracting = false;
    let introFinished = false;
    const onCtrlStart = () => {
      isUserInteracting = true;
      introFinished = true;
    };
    const onCtrlEnd = () => {
      isUserInteracting = false;
    };
    controls.addEventListener('start', onCtrlStart);
    controls.addEventListener('end', onCtrlEnd);

    gsap.to(camera.position, {
      x: 132,
      y: 185,
      z: 325,
      duration: 2.2,
      ease: 'power3.out',
      onComplete: () => {
        introFinished = true;
      },
    });

    // --- RAYLEIGH SKY DOME + PROCEDURAL PMREM IBL + DRAMATIC LOW-ANGLE CROSS-LIGHT SUN ---
    // Low-angle cross-light from East-Northeast casts long crisp shadows from walls, mountains, and trees
    const sunDir = new THREE.Vector3(0.88, 0.27, -0.36).normalize();
    const skyUniforms = { uSunDir: { value: sunDir }, uDefcon: { value: 0.0 } };
    const skyMat = trackMat(createParadisSkyMaterial(skyUniforms));
    const skyDome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(1550, 40, 24)), skyMat);
    scene.add(skyDome);

    let envRT = null;
    try {
      const pmremGen = new THREE.PMREMGenerator(renderer);
      pmremGen.compileEquirectangularShader();
      // Build an LDR equirectangular sky canvas for PMREMGenerator.fromEquirectangular
      // (avoids ShaderMaterial RGBEEncoding overflow in Three.js r128 fromScene)
      const iblCvs = document.createElement('canvas');
      iblCvs.width = 256;
      iblCvs.height = 128;
      const iblCtx = iblCvs.getContext('2d');
      // Multi-stop sky/horizon/terrain-bounce equirectangular IBL for rich GI reflections & glass sheen
      const iblGrad = iblCtx.createLinearGradient(0, 0, 0, 128);
      iblGrad.addColorStop(0.0, '#0f1f36');
      iblGrad.addColorStop(0.32, '#274363');
      iblGrad.addColorStop(0.46, '#496d90');
      iblGrad.addColorStop(0.51, '#8f6d4c');
      iblGrad.addColorStop(0.58, '#24291b');
      iblGrad.addColorStop(1.0, '#0b141c');
      iblCtx.fillStyle = iblGrad;
      iblCtx.fillRect(0, 0, 256, 128);
      const sunGlow = iblCtx.createRadialGradient(212, 54, 2, 212, 54, 44);
      sunGlow.addColorStop(0, 'rgba(255, 232, 186, 0.78)');
      sunGlow.addColorStop(0.38, 'rgba(222, 162, 102, 0.28)');
      sunGlow.addColorStop(1, 'rgba(180, 130, 80, 0)');
      iblCtx.fillStyle = sunGlow;
      iblCtx.fillRect(0, 0, 256, 128);

      const equiTex = new THREE.CanvasTexture(iblCvs);
      equiTex.mapping = THREE.EquirectangularReflectionMapping;
      equiTex.encoding = THREE.sRGBEncoding;
      envRT = pmremGen.fromEquirectangular(equiTex);
      disposableRTs.push(envRT);
      scene.environment = envRT.texture;
      equiTex.dispose();
      pmremGen.dispose();
    } catch {
      envRT = null;
    }

    // L2 Spherical Harmonics LightProbe + Multi-Bounce GI Fill Lights
    const shGI = new THREE.SphericalHarmonics3();
    shGI.coefficients[0].set(0.44, 0.48, 0.54);
    shGI.coefficients[1].set(-0.06, 0.05, 0.16);
    shGI.coefficients[2].set(0.05, 0.03, -0.04);
    shGI.coefficients[3].set(0.22, 0.15, 0.05);
    shGI.coefficients[4].set(0.03, 0.02, 0.01);
    shGI.coefficients[6].set(0.02, 0.03, 0.05);
    const giProbe = new THREE.LightProbe(shGI, 0.85);
    scene.add(giProbe);

    scene.add(new THREE.HemisphereLight(0x75a4da, 0x202619, 0.40));
    scene.add(new THREE.AmbientLight(0x88aac8, 0.10));

    const keyLight = new THREE.DirectionalLight(0xffdfb4, 1.66);
    keyLight.position.copy(sunDir).multiplyScalar(380);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize);
    keyLight.shadow.radius = 3.5;
    keyLight.shadow.camera.left = -285;
    keyLight.shadow.camera.right = 285;
    keyLight.shadow.camera.top = 340;
    keyLight.shadow.camera.bottom = -235;
    keyLight.shadow.camera.near = 60;
    keyLight.shadow.camera.far = 920;
    keyLight.shadow.bias = -0.00025;
    keyLight.shadow.normalBias = 0.03;
    scene.add(keyLight);

    // Opposite-azimuth terrain & limestone bounce GI light + subtle alpine sky rim fill
    const bounceLight = new THREE.DirectionalLight(0x8d7b5d, 0.30);
    bounceLight.position.set(-sunDir.x * 260, 110, -sunDir.z * 260);
    scene.add(bounceLight);

    const fillLight = new THREE.DirectionalLight(0x4b7cb2, 0.20);
    fillLight.position.set(-220, 145, 200);
    scene.add(fillLight);

    // --- HEIGHT SAMPLER (SYNCS TO WORKER TRANSFERABLE BUFFER WHEN READY) ---
    let activeGridSize = 96;
    let activeHeightData = null;
    const sampleCurrentHeight = (x, z) => {
      if (!activeHeightData) return sampleParadisBaseHeight(x, z);
      const half = TERRAIN_SPAN * 0.5;
      const gx = ((x + half) / TERRAIN_SPAN) * (activeGridSize - 1);
      const gz = ((z + half) / TERRAIN_SPAN) * (activeGridSize - 1);
      const cx = Math.max(0, Math.min(activeGridSize - 1.001, gx));
      const cz = Math.max(0, Math.min(activeGridSize - 1.001, gz));
      const x0 = Math.floor(cx);
      const z0 = Math.floor(cz);
      const u = cx - x0;
      const v = cz - z0;
      const i00 = z0 * activeGridSize + x0;
      return (
        activeHeightData[i00] * (1 - u) * (1 - v) +
        activeHeightData[i00 + 1] * u * (1 - v) +
        activeHeightData[i00 + activeGridSize] * (1 - u) * v +
        activeHeightData[i00 + activeGridSize + 1] * u * v
      );
    };

    // --- TEXTURES & TERRAIN PLACEHOLDER + WORKER UPGRADE ---
    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const biomeTexs = createParadisBiomeTextures(preset.textureSize, maxAniso);
    trackTex(biomeTexs.grassTex);
    trackTex(biomeTexs.dirtTex);
    trackTex(biomeTexs.rockTex);
    trackTex(biomeTexs.snowTex);
    trackTex(biomeTexs.terrainNormalMap);
    trackTex(biomeTexs.terrainRoughnessMap);

    const foliageTexs = createFoliageAlphaTextures(maxAniso);
    trackTex(foliageTexs.pineFoliageTex);
    trackTex(foliageTexs.broadleafFoliageTex);
    trackTex(foliageTexs.blossomFoliageTex);

    const wallPBR = createWallMasonryPBR(preset.textureSize, 48, 1, maxAniso);
    trackTex(wallPBR.map);
    trackTex(wallPBR.normalMap);
    trackTex(wallPBR.roughnessMap);

    const roofPBR = createRoofPBR(2, 2);
    trackTex(roofPBR.normalMap);
    trackTex(roofPBR.roughnessMap);

    const bldgPBR = createBuildingDetailPBR(preset.textureSize, maxAniso);
    trackTex(bldgPBR.facadeMap);
    trackTex(bldgPBR.facadeEmissiveMap);
    trackTex(bldgPBR.facadeNormalMap);
    trackTex(bldgPBR.facadeRoughnessMap);
    trackTex(bldgPBR.churchMap);
    trackTex(bldgPBR.churchEmissiveMap);
    trackTex(bldgPBR.roofTileMap);

    const glowTex = trackTex(createSoftGlowTexture());

    // Initial 1x1 neutral erosion mask before worker returns eroded RGBA DataTexture
    let splatMaskTex = trackTex(
      new THREE.DataTexture(new Uint8Array([128, 0, 128, 0]), 1, 1, THREE.RGBAFormat)
    );
    splatMaskTex.needsUpdate = true;

    const terrainUniforms = {
      uTime: { value: 0 },
      uDefcon: { value: 0 },
      uRadarVis: { value: 1.0 },
      uContours: { value: 1.0 },
      uReliefScale: { value: 1.0 },
      uReflectClip: { value: 0.0 },
      uVolFog: { value: 1.0 },
      uSunDir: { value: sunDir },
    };

    const placeholderHeights = new Float32Array(activeGridSize * activeGridSize);
    const placeholderStep = TERRAIN_SPAN / (activeGridSize - 1);
    for (let gz = 0; gz < activeGridSize; gz++) {
      const z = -TERRAIN_SPAN * 0.5 + gz * placeholderStep;
      for (let gx = 0; gx < activeGridSize; gx++) {
        const x = -TERRAIN_SPAN * 0.5 + gx * placeholderStep;
        placeholderHeights[gz * activeGridSize + gx] = sampleParadisBaseHeight(x, z);
      }
    }
    const placeholderGeo = buildTerrainGeometryFromData(activeGridSize, placeholderHeights, null);

    const terrainMat = trackMat(
      createParadisTerrainMaterial({ biomeTexs, splatMaskTex, terrainUniforms })
    );
    const terrainMesh = new THREE.Mesh(placeholderGeo, terrainMat);
    terrainMesh.castShadow = true;
    terrainMesh.receiveShadow = true;
    scene.add(terrainMesh);

    // --- PLANAR REFLECTION TARGET & OCEAN / RIVERS ---
    const reflRes = preset.key === 'ULTRA' ? 512 : preset.key === 'BALANCED' ? 384 : 256;
    const reflTarget = new THREE.WebGLRenderTarget(reflRes, reflRes, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      encoding: THREE.sRGBEncoding,
      generateMipmaps: false,
      depthBuffer: true,
    });
    disposableRTs.push(reflTarget);

    const reflectCamera = camera.clone();
    const reflectMatrix = new THREE.Matrix4();
    const reflectView = new THREE.Vector3();
    const reflectTargetVec = new THREE.Vector3();
    const reflectUp = new THREE.Vector3();
    const reflectNormal = new THREE.Vector3(0, 1, 0);

    const oceanUniforms = {
      uTime: terrainUniforms.uTime,
      uSunDir: { value: sunDir },
      uDefcon: terrainUniforms.uDefcon,
      uGridVis: { value: 1.0 },
      uReflectTex: { value: reflTarget.texture },
      uReflectMatrix: { value: reflectMatrix },
      uReflectStrength: { value: preset.key === 'LITE' ? 0.72 : 0.88 },
    };
    const oceanMesh = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(3400, 3400, 1, 1)),
      trackMat(createOceanMaterial(oceanUniforms))
    );
    oceanMesh.rotation.x = -Math.PI / 2;
    scene.add(oceanMesh);

    const wallMat = trackMat(createWallWeatheredMaterial(wallPBR, terrainUniforms));
    const riverWaterMat = trackMat(createRiverMaterial(oceanUniforms));
    let riverMesh = null;
    let quayMesh = null;
    function rebuildRiverMesh() {
      if (riverMesh) {
        scene.remove(riverMesh);
        riverMesh.geometry.dispose();
      }
      if (quayMesh) {
        scene.remove(quayMesh);
        quayMesh.geometry.dispose();
      }

      // 1. Flat terrain-hugging flowing water ribbon (recessed cleanly inside canal banks)
      const zStart = -154;
      const zEnd = 240;
      const lenSegs = 180;
      const widthSegs = 4;
      const rPos = [];
      const rUv = [];
      const rIdx = [];
      for (let i = 0; i <= lenSegs; i++) {
        const t = i / lenSegs;
        const rz = zStart + t * (zEnd - zStart);
        const rx = getRiverCenterX(rz);
        const rxNext = getRiverCenterX(rz + 1.5);
        const tx = (rxNext - rx) / 1.5;
        const invL = 1 / Math.hypot(tx, 1);
        const nx = invL;
        const nz = -tx * invL;
        const halfW = rz > 195 ? 4.8 : 3.5;
        const bankH = sampleCurrentHeight(rx + nx * (halfW + 3.2), rz);
        const bedH = sampleCurrentHeight(rx, rz);
        const waterY = Math.max(0.35, Math.min(bankH - 0.35, bedH + 1.65));

        for (let j = 0; j <= widthSegs; j++) {
          const uW = j / widthSegs;
          const off = (uW - 0.5) * 2.0 * halfW;
          rPos.push(rx + nx * off, waterY, rz + nz * off);
          rUv.push(t, uW);
        }
      }
      const stride = widthSegs + 1;
      for (let i = 0; i < lenSegs; i++) {
        for (let j = 0; j < widthSegs; j++) {
          const a = i * stride + j;
          const b = a + stride;
          rIdx.push(a, a + 1, b + 1, a, b + 1, b);
        }
      }
      const rGeo = new THREE.BufferGeometry();
      rGeo.setAttribute('position', new THREE.Float32BufferAttribute(rPos, 3));
      rGeo.setAttribute('uv', new THREE.Float32BufferAttribute(rUv, 2));
      rGeo.setIndex(rIdx);
      rGeo.computeVertexNormals();
      riverMesh = new THREE.Mesh(rGeo, riverWaterMat);
      riverMesh.receiveShadow = true;
      scene.add(riverMesh);

      // 2. Continuous dressed-stone canal quay walls lining left & right embankments inside Paradis
      const qGeos = [];
      [-1, 1].forEach((side) => {
        const qPos = [];
        const qUv = [];
        const qIdx = [];
        const qSteps = 130;
        for (let i = 0; i <= qSteps; i++) {
          const t = i / qSteps;
          const qz = -148 + t * (234 - -148);
          const qx = getRiverCenterX(qz);
          const qxNext = getRiverCenterX(qz + 1.5);
          const tx = (qxNext - qx) / 1.5;
          const invL = 1 / Math.hypot(tx, 1);
          const nx = invL;
          const nz = -tx * invL;
          const bankOff = (qz > 195 ? 4.9 : 3.65) * side;
          const outerOff = bankOff + 0.85 * side;
          const bedY = Math.max(-0.5, sampleCurrentHeight(qx, qz) - 0.8);
          const crestY = Math.max(2.1, sampleCurrentHeight(qx + nx * bankOff * 1.4, qz) + 0.65);

          qPos.push(qx + nx * bankOff, bedY, qz + nz * bankOff);
          qUv.push(t * 24, 0);
          qPos.push(qx + nx * bankOff, crestY, qz + nz * bankOff);
          qUv.push(t * 24, 1);
          qPos.push(qx + nx * outerOff, crestY, qz + nz * outerOff);
          qUv.push(t * 24, 0.7);
        }
        for (let i = 0; i < qSteps; i++) {
          const b0 = i * 3;
          const b1 = b0 + 3;
          if (side > 0) {
            qIdx.push(b0, b1, b1 + 1, b0, b1 + 1, b0 + 1);
            qIdx.push(b0 + 1, b1 + 1, b1 + 2, b0 + 1, b1 + 2, b0 + 2);
          } else {
            qIdx.push(b0, b1 + 1, b1, b0, b0 + 1, b1 + 1);
            qIdx.push(b0 + 1, b1 + 2, b1 + 1, b0 + 1, b0 + 2, b1 + 2);
          }
        }
        const gSide = new THREE.BufferGeometry();
        gSide.setAttribute('position', new THREE.Float32BufferAttribute(qPos, 3));
        gSide.setAttribute('uv', new THREE.Float32BufferAttribute(qUv, 2));
        gSide.setIndex(qIdx);
        gSide.computeVertexNormals();
        qGeos.push(gSide);
      });
      quayMesh = new THREE.Mesh(mergeGeometriesClean(qGeos), wallMat);
      qGeos.forEach((g) => g.dispose());
      quayMesh.castShadow = true;
      quayMesh.receiveShadow = true;
      scene.add(quayMesh);
    }
    rebuildRiverMesh();

    // --- THREE CONCENTRIC CRENELLATED STONE WALLS + BUTTRESSES + GATE BASTIONS ---
    const wallTopMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xa29b8e,
        map: wallPBR.map,
        roughness: 0.84,
        metalness: 0.04,
        envMapIntensity: 0.28,
        side: THREE.DoubleSide,
      })
    );
    // Dedicated un-tinted material for InstancedMesh crenels & buttress ribs (no setColorAt)
    const wallDetailInstMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x9b9488,
        normalMap: wallPBR.normalMap,
        roughness: 0.88,
        metalness: 0.04,
        envMapIntensity: 0.26,
      })
    );

    const crenelDummy = new THREE.Object3D();
    const bastionSpecs = WALL_DISTRICTS.filter((d) => d.bastion);
    let totalCrenels = bastionSpecs.length * 16;
    let totalButtresses = bastionSpecs.length * 10;
    WALL_RINGS.forEach((ring) => {
      totalCrenels += Math.round((2 * Math.PI * ring.radius) / 5.5);
      totalButtresses += Math.round((2 * Math.PI * ring.radius) / 14);
    });
    const crenelInst = new THREE.InstancedMesh(
      trackGeo(new THREE.BoxGeometry(2.1, 1.3, 0.55)),
      wallDetailInstMat,
      totalCrenels
    );
    crenelInst.castShadow = true;
    const buttressInst = new THREE.InstancedMesh(
      trackGeo(new THREE.BoxGeometry(1.1, WALL_HEIGHT * 0.92, 0.9)),
      wallDetailInstMat,
      totalButtresses
    );
    buttressInst.castShadow = true;
    buttressInst.receiveShadow = true;

    let cIdx = 0;
    let btIdx = 0;
    const ringWallEntries = [];
    const wallTrackEntries = [];

    // Helper: update wall ring vertex heights so every stone wall anchors into terrain without floating or burying
    function updateRingWallGeometry(geo, radius, segs, halfThick, isTopDeck) {
      const pos = geo.attributes.position;
      const ringCols = segs + 1;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vz = pos.getZ(i);
        const ang = Math.atan2(vz, vx);
        const gx = Math.cos(ang) * radius;
        const gz = Math.sin(ang) * radius;
        const gh = sampleCurrentHeight(gx, gz);
        const topY = Math.max(4.5, gh) + WALL_HEIGHT;
        const botY = Math.max(-0.8, gh - 2.2);
        if (isTopDeck) {
          pos.setY(i, topY);
        } else {
          // CylinderGeometry top ring is rows 0..ringCols-1, bottom ring is ringCols..count-1
          pos.setY(i, i < ringCols ? topY : botY);
        }
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
      void halfThick;
    }

    WALL_RINGS.forEach((ring) => {
      const r = ring.radius;
      const outerGeo = trackGeo(new THREE.CylinderGeometry(r + 0.9, r + 1.55, WALL_HEIGHT, preset.wallSegments, 1, true));
      updateRingWallGeometry(outerGeo, r, preset.wallSegments, 0.9, false);
      const outerWall = new THREE.Mesh(outerGeo, wallMat);
      outerWall.castShadow = true;
      outerWall.receiveShadow = true;
      scene.add(outerWall);

      const innerGeo = trackGeo(new THREE.CylinderGeometry(r - 0.9, r - 1.35, WALL_HEIGHT, preset.wallSegments, 1, true));
      updateRingWallGeometry(innerGeo, r, preset.wallSegments, -0.9, false);
      const innerWall = new THREE.Mesh(innerGeo, wallMat);
      innerWall.castShadow = true;
      innerWall.receiveShadow = true;
      scene.add(innerWall);

      const deckGeo = trackGeo(new THREE.RingGeometry(r - 0.95, r + 0.95, preset.wallSegments));
      deckGeo.rotateX(-Math.PI / 2);
      updateRingWallGeometry(deckGeo, r, preset.wallSegments, 0, true);
      const walkDeck = new THREE.Mesh(deckGeo, wallTopMat);
      walkDeck.receiveShadow = true;
      scene.add(walkDeck);

      ringWallEntries.push({ radius: r, segs: preset.wallSegments, outerGeo, innerGeo, deckGeo });

      const railGeo = trackGeo(new THREE.RingGeometry(r - 0.16, r + 0.16, preset.wallSegments));
      railGeo.rotateX(-Math.PI / 2);
      updateRingWallGeometry(railGeo, r, preset.wallSegments, 0, true);
      const trackRing = new THREE.Mesh(
        railGeo,
        trackMat(
          new THREE.MeshBasicMaterial({
            color: ring.trackColor,
            transparent: true,
            opacity: 0.68,
            side: THREE.DoubleSide,
          })
        )
      );
      trackRing.position.y = 0.08;
      scene.add(trackRing);
      wallTrackEntries.push({ radius: r, segs: preset.wallSegments, railGeo });
    });

    function syncWallDetailsAndBastions() {
      cIdx = 0;
      btIdx = 0;
      WALL_RINGS.forEach((ring) => {
        const r = ring.radius;
        const ringCrenels = Math.round((2 * Math.PI * r) / 5.5);
        for (let i = 0; i < ringCrenels && cIdx < totalCrenels; i++) {
          const ang = (i / ringCrenels) * Math.PI * 2;
          const gx = Math.cos(ang) * r;
          const gz = Math.sin(ang) * r;
          const topY = Math.max(4.5, sampleCurrentHeight(gx, gz)) + WALL_HEIGHT;
          crenelDummy.position.set(Math.cos(ang) * (r + 0.72), topY + 0.65, Math.sin(ang) * (r + 0.72));
          crenelDummy.rotation.set(0, -ang + Math.PI / 2, 0);
          crenelDummy.scale.set(1, 1, 1);
          crenelDummy.updateMatrix();
          crenelInst.setMatrixAt(cIdx++, crenelDummy.matrix);
        }

        const ringButtresses = Math.round((2 * Math.PI * r) / 14);
        for (let i = 0; i < ringButtresses && btIdx < totalButtresses; i++) {
          const ang = (i / ringButtresses) * Math.PI * 2;
          const gx = Math.cos(ang) * r;
          const gz = Math.sin(ang) * r;
          const gh = Math.max(4.5, sampleCurrentHeight(gx, gz));
          crenelDummy.position.set(Math.cos(ang) * (r + 1.25), gh + WALL_HEIGHT * 0.46, Math.sin(ang) * (r + 1.25));
          crenelDummy.rotation.set(0, -ang + Math.PI / 2, 0);
          crenelDummy.scale.set(1, 1, 1);
          crenelDummy.updateMatrix();
          buttressInst.setMatrixAt(btIdx++, crenelDummy.matrix);
        }
      });

      // Add crenellated battlements & buttress piers around all 12 semicircular gate bastions
      bastionSpecs.forEach((d) => {
        const gh = Math.max(4.2, sampleCurrentHeight(d.x, d.z));
        for (let i = 0; i < 16 && cIdx < totalCrenels; i++) {
          const a = (i / 16) * Math.PI * 2;
          crenelDummy.position.set(d.x + Math.cos(a) * 9.65, gh + WALL_HEIGHT + 0.55, d.z + Math.sin(a) * 9.65);
          crenelDummy.rotation.set(0, -a + Math.PI / 2, 0);
          crenelDummy.scale.set(0.95, 1, 1);
          crenelDummy.updateMatrix();
          crenelInst.setMatrixAt(cIdx++, crenelDummy.matrix);
        }
        for (let i = 0; i < 10 && btIdx < totalButtresses; i++) {
          const a = (i / 10) * Math.PI * 2;
          crenelDummy.position.set(d.x + Math.cos(a) * 10.25, gh + WALL_HEIGHT * 0.42, d.z + Math.sin(a) * 10.25);
          crenelDummy.rotation.set(0, -a + Math.PI / 2, 0);
          crenelDummy.scale.set(1.05, 0.96, 1.05);
          crenelDummy.updateMatrix();
          buttressInst.setMatrixAt(btIdx++, crenelDummy.matrix);
        }
      });

      crenelInst.count = cIdx;
      crenelInst.instanceMatrix.needsUpdate = true;
      buttressInst.count = btIdx;
      buttressInst.instanceMatrix.needsUpdate = true;
    }
    syncWallDetailsAndBastions();
    scene.add(crenelInst);
    scene.add(buttressInst);

    // Semicircular Gatehouse Bastions across all 12 districts (grounded on terrain)
    const bastionEntries = [];
    WALL_DISTRICTS.filter((d) => d.bastion).forEach((d) => {
      const gh = Math.max(4.2, sampleCurrentHeight(d.x, d.z));
      const bastion = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(9.6, 10.5, WALL_HEIGHT + 1.2, 28, 1, true)),
        wallMat
      );
      bastion.position.set(d.x, gh + (WALL_HEIGHT - 1.8) * 0.5, d.z);
      bastion.castShadow = true;
      bastion.receiveShadow = true;
      scene.add(bastion);

      const bastionDeck = new THREE.Mesh(
        trackGeo(new THREE.RingGeometry(8.9, 9.75, 28)),
        wallTopMat
      );
      bastionDeck.rotation.x = -Math.PI / 2;
      bastionDeck.position.set(d.x, gh + WALL_HEIGHT - 0.3, d.z);
      scene.add(bastionDeck);
      bastionEntries.push({ d, bastion, bastionDeck });
    });

    // --- CANON STORY DETAILS & ROYAL MITRAS DOME ---
    const landmarksGroup = new THREE.Group();
    scene.add(landmarksGroup);
    const groundSyncedProps = [];
    const registerGroundedProp = (mesh, x, z, yOffset) => {
      mesh.position.set(x, sampleCurrentHeight(x, z) + yOffset, z);
      groundSyncedProps.push({ mesh, x, z, yOffset });
    };

    // Stohess Exposed Wall Titan Face
    const wallTitanGroup = new THREE.Group();
    wallTitanGroup.position.set(WALL_SINA_R + 1.0, 4.2 + WALL_HEIGHT * 0.55, 4.5);
    wallTitanGroup.rotation.y = Math.PI / 2;
    const wallNiche = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.4, 5.5, 0.8)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x1e1311, roughness: 0.95 }))
    );
    const wallTitanFace = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(1.45, 12, 12)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xb85845, emissive: 0x3b0c06, roughness: 0.7 }))
    );
    wallTitanFace.position.z = 0.2;
    wallTitanGroup.add(wallNiche, wallTitanFace);
    landmarksGroup.add(wallTitanGroup);

    // Shiganshina Wall Breach Rubble
    const rubbleMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x9c9487, normalMap: wallPBR.normalMap, roughness: 0.9 })
    );
    const rng = createRng(10421);
    for (let r = 0; r < 14; r++) {
      const rx = (rng() - 0.5) * 8;
      const rz = WALL_MARIA_R + 12 + rng() * 7;
      const chunk = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.9 + rng() * 1.1, 0)), rubbleMat);
      chunk.rotation.set(rng() * 3, rng() * 3, rng() * 3);
      chunk.castShadow = true;
      registerGroundedProp(chunk, rx, rz, 0.4);
      landmarksGroup.add(chunk);
    }

    // Trost Sealing Boulder
    const sealBoulder = new THREE.Mesh(
      trackGeo(new THREE.DodecahedronGeometry(3.4, 1)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x766e64, normalMap: wallPBR.normalMap, roughness: 0.92 }))
    );
    sealBoulder.castShadow = true;
    registerGroundedProp(sealBoulder, 0, WALL_ROSE_R + 14.5, 2.8);
    landmarksGroup.add(sealBoulder);

    // Orvud Rod Reiss Crater Scar
    const orvudScar = new THREE.Mesh(
      trackGeo(new THREE.CircleGeometry(7.5, 24)),
      trackMat(new THREE.MeshBasicMaterial({ color: 0x1a0b08, transparent: true, opacity: 0.65 }))
    );
    orvudScar.rotation.x = -Math.PI / 2;
    registerGroundedProp(orvudScar, 0, -WALL_SINA_R - 4, 0.55);
    landmarksGroup.add(orvudScar);

    // Mitras Royal Citadel Palace Complex (Terraced Courtyard + Slate Mansard Wings + Colonnade Drum + Ribbed Glass Dome)
    const palaceGroup = new THREE.Group();
    registerGroundedProp(palaceGroup, 0, 0, -0.4);
    landmarksGroup.add(palaceGroup);

    const slateMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b4858, map: bldgPBR.roofTileMap, normalMap: roofPBR.normalMap, roughness: 0.58, metalness: 0.22, envMapIntensity: 0.45 }));
    const goldTrimMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd4a94e, roughness: 0.34, metalness: 0.82, envMapIntensity: 1.2 }));
    const palaceStoneMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe2dacb,
        map: bldgPBR.churchMap,
        normalMap: wallPBR.normalMap,
        emissive: 0xffd088,
        emissiveMap: bldgPBR.churchEmissiveMap,
        emissiveIntensity: 0.48,
        roughness: 0.78,
        envMapIntensity: 0.42,
      })
    );

    // Citadel terrace courtyard slab + perimeter wall + parapet crest + 4 cardinal palace gatehouses
    const royalTerrace = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(20.8, 21.3, 1.4, 48)), wallTopMat);
    royalTerrace.position.y = 0.7;
    royalTerrace.receiveShadow = true;
    palaceGroup.add(royalTerrace);

    const innerRoyalWall = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(21, 21.5, 5.2, 48, 1, true)), wallMat);
    innerRoyalWall.position.y = 2.6;
    innerRoyalWall.castShadow = true;
    innerRoyalWall.receiveShadow = true;
    palaceGroup.add(innerRoyalWall);

    const innerRoyalParapet = new THREE.Mesh(trackGeo(new THREE.RingGeometry(20.1, 21.3, 48)), wallTopMat);
    innerRoyalParapet.rotation.x = -Math.PI / 2;
    innerRoyalParapet.position.y = 5.2;
    palaceGroup.add(innerRoyalParapet);

    [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5].forEach((ga) => {
      const gateArch = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.6, 5.8, 2.2)), palaceStoneMat);
      gateArch.position.set(Math.sin(ga) * 21.0, 2.9, Math.cos(ga) * 21.0);
      gateArch.rotation.y = ga;
      gateArch.castShadow = true;
      palaceGroup.add(gateArch);
      const gateCap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.6, 2.2, 4)), slateMat);
      gateCap.position.set(Math.sin(ga) * 21.0, 6.8, Math.cos(ga) * 21.0);
      gateCap.rotation.y = ga + Math.PI / 4;
      gateCap.castShadow = true;
      palaceGroup.add(gateCap);
    });

    // Main Cross-Shaped Imperial Palace Core + Steep Slate Mansard Roofs + Southern 4-Column Portico
    const royalMainHall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(14.8, 4.8, 9.6)), palaceStoneMat);
    royalMainHall.position.y = 3.4;
    royalMainHall.castShadow = true;
    royalMainHall.receiveShadow = true;
    palaceGroup.add(royalMainHall);

    const royalCrossHall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.6, 4.8, 14.8)), palaceStoneMat);
    royalCrossHall.position.y = 3.4;
    royalCrossHall.castShadow = true;
    royalCrossHall.receiveShadow = true;
    palaceGroup.add(royalCrossHall);

    const roofMainCap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(8.8, 2.4, 4)), slateMat);
    roofMainCap.rotation.y = Math.PI / 4;
    roofMainCap.scale.set(1.28, 1.0, 0.85);
    roofMainCap.position.y = 7.0;
    roofMainCap.castShadow = true;
    palaceGroup.add(roofMainCap);

    const roofCrossCap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(8.8, 2.4, 4)), slateMat);
    roofCrossCap.rotation.y = Math.PI / 4;
    roofCrossCap.scale.set(0.85, 1.0, 1.28);
    roofCrossCap.position.y = 7.0;
    roofCrossCap.castShadow = true;
    palaceGroup.add(roofCrossCap);

    // Southern Ceremonial 4-Column Classical Pediment Portico (z = +7.9)
    const porticoBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.8, 0.8, 2.2)), wallTopMat);
    porticoBase.position.set(0, 1.4, 8.1);
    palaceGroup.add(porticoBase);
    [-2.4, -0.8, 0.8, 2.4].forEach((cx) => {
      const col = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.28, 3.8, 8)), palaceStoneMat);
      col.position.set(cx, 3.7, 8.6);
      col.castShadow = true;
      palaceGroup.add(col);
    });
    const porticoPediment = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(4.4, 1.8, 4)), slateMat);
    porticoPediment.rotation.y = Math.PI / 4;
    porticoPediment.scale.set(1.15, 1.0, 0.52);
    porticoPediment.position.set(0, 6.4, 8.1);
    palaceGroup.add(porticoPediment);

    // Symmetrical East & West Palace Wing Pavilions with Hipped Slate Mansard Roofs & Corner Cupolas
    [-11.2, 11.2].forEach((wx) => {
      const wing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.6, 4.0, 13.8)), palaceStoneMat);
      wing.position.set(wx, 3.0, 0);
      wing.castShadow = true;
      wing.receiveShadow = true;
      palaceGroup.add(wing);

      const wingRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(4.4, 2.2, 4)), slateMat);
      wingRoof.rotation.y = Math.PI / 4;
      wingRoof.scale.set(0.78, 1.0, 2.15);
      wingRoof.position.set(wx, 6.1, 0);
      wingRoof.castShadow = true;
      palaceGroup.add(wingRoof);

      [-5.8, 5.8].forEach((pz) => {
        const pavRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(1.75, 2.4, 6)), slateMat);
        pavRoof.position.set(wx, 6.4, pz);
        pavRoof.castShadow = true;
        palaceGroup.add(pavRoof);
        const pavFinial = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.28, 6, 6)), goldTrimMat);
        pavFinial.position.set(wx, 7.65, pz);
        palaceGroup.add(pavFinial);
      });
    });

    // Colonnaded Stone Tambour Drum Supporting the Ribbed Royal Glass Dome + Golden Cupola Lantern
    const domeDrum = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(5.5, 5.9, 2.6, 16)), palaceStoneMat);
    domeDrum.position.y = 7.1;
    domeDrum.castShadow = true;
    palaceGroup.add(domeDrum);

    const drumCornice = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(6.1, 5.8, 0.45, 16)), goldTrimMat);
    drumCornice.position.y = 8.45;
    palaceGroup.add(drumCornice);

    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const dCol = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.20, 0.23, 2.4, 6)), palaceStoneMat);
      dCol.position.set(Math.cos(a) * 5.85, 7.1, Math.sin(a) * 5.85);
      palaceGroup.add(dCol);
    }

    const glassDomeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xaad8f5,
        roughness: 0.14,
        metalness: 0.18,
        transparent: true,
        opacity: 0.76,
        envMapIntensity: 1.65,
      })
    );
    const royalGlassDome = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(5.45, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2)),
      glassDomeMat
    );
    royalGlassDome.position.y = 8.6;
    palaceGroup.add(royalGlassDome);

    // 8 Curved Gilded Bronze Dome Ribs framing the Royal Glass Conservatory + Lantern Cupola
    for (let i = 0; i < 4; i++) {
      const rib = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(5.48, 0.13, 6, 22, Math.PI)), goldTrimMat);
      rib.rotation.y = (i * Math.PI) / 4;
      rib.position.y = 8.6;
      palaceGroup.add(rib);
    }
    const cupolaBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.15, 1.35, 1.4, 8)), palaceStoneMat);
    cupolaBase.position.y = 14.3;
    palaceGroup.add(cupolaBase);
    const cupolaDome = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(1.35, 2.1, 8)), goldTrimMat);
    cupolaDome.position.y = 15.95;
    palaceGroup.add(cupolaDome);

    // Yeager House, Utgard Keep, Historia's Farm, Scout HQ, Chapel, Southern Cliff Port
    const yeagerHouse = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.2, 2.2, 2.8)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xd1c7b7, roughness: 0.85 }))
    );
    yeagerHouse.castShadow = true;
    registerGroundedProp(yeagerHouse, -11, WALL_MARIA_R + 8, 1.0);
    const yeagerRoof = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(2.6, 1.8, 4)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x853b27, roughness: 0.72 }))
    );
    yeagerRoof.rotation.y = Math.PI / 4;
    yeagerRoof.castShadow = true;
    registerGroundedProp(yeagerRoof, -11, WALL_MARIA_R + 8, 3.0);
    landmarksGroup.add(yeagerHouse, yeagerRoof);

    const utgardKeep = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(4.2, 4.9, 10.5, 16, 1, true)), wallMat);
    utgardKeep.castShadow = true;
    utgardKeep.receiveShadow = true;
    registerGroundedProp(utgardKeep, -78, 114, 5.0);
    const utgardCrown = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(4.6, 4.6, 1.4, 16)), wallDetailInstMat);
    utgardCrown.castShadow = true;
    registerGroundedProp(utgardCrown, -78, 114, 10.5);
    const utgardBailey = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(8.5, 9.0, 2.8, 18, 1, true)), wallMat);
    utgardBailey.castShadow = true;
    registerGroundedProp(utgardBailey, -78, 114, 1.4);
    landmarksGroup.add(utgardKeep, utgardCrown, utgardBailey);

    const manorBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.5, 3.0, 4.0)), wallDetailInstMat);
    manorBody.castShadow = true;
    registerGroundedProp(manorBody, 55, 96, 1.4);
    const manorRoof = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(4.2, 2.4, 4)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x853b27, roughness: 0.72 }))
    );
    manorRoof.rotation.y = Math.PI / 4;
    manorRoof.castShadow = true;
    registerGroundedProp(manorRoof, 55, 96, 4.1);
    landmarksGroup.add(manorBody, manorRoof);

    const scoutKeep = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.2, 5.0, 7.2)), wallDetailInstMat);
    scoutKeep.castShadow = true;
    registerGroundedProp(scoutKeep, -45, 88, 2.3);
    const scoutRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(5.6, 3.2, 4)), slateMat);
    scoutRoof.rotation.y = Math.PI / 4;
    scoutRoof.castShadow = true;
    registerGroundedProp(scoutRoof, -45, 88, 6.3);
    const scoutYard = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(8.2, 8.6, 2.4, 4, 1, true)), wallMat);
    scoutYard.rotation.y = Math.PI / 4;
    scoutYard.castShadow = true;
    registerGroundedProp(scoutYard, -45, 88, 1.1);
    landmarksGroup.add(scoutKeep, scoutRoof, scoutYard);

    const churchHeroMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd8cfc0,
        map: bldgPBR.churchMap,
        normalMap: wallPBR.normalMap,
        emissive: 0xffc870,
        emissiveMap: bldgPBR.churchEmissiveMap,
        emissiveIntensity: 0.72,
        roughness: 0.84,
        envMapIntensity: 0.36,
      })
    );

    const archGeos = createArchitectureArchetypeGeos();
    Object.values(archGeos).forEach((g) => trackGeo(g));

    // Reiss Estate Gothic Chapel (-14, -28) & Mitras Grand Cathedral (22, -22)
    [
      { x: -14, z: -28, sc: 2.15, h: 4.2, rotY: 0.25 },
      { x: 22, z: -22, sc: 2.55, h: 5.0, rotY: -0.65 },
    ].forEach((cat) => {
      const cBody = new THREE.Mesh(archGeos.churchWallGeo, churchHeroMat);
      cBody.scale.set(cat.sc, cat.h, cat.sc);
      cBody.rotation.y = cat.rotY;
      cBody.castShadow = true;
      cBody.receiveShadow = true;
      registerGroundedProp(cBody, cat.x, cat.z, -0.35);

      const cRoof = new THREE.Mesh(archGeos.churchRoofGeo, slateMat);
      cRoof.scale.set(cat.sc * 1.04, cat.h * 0.98, cat.sc * 1.04);
      cRoof.rotation.y = cat.rotY;
      cRoof.castShadow = true;
      cRoof.receiveShadow = true;
      registerGroundedProp(cRoof, cat.x, cat.z, cat.h - 0.35);
      landmarksGroup.add(cBody, cRoof);
    });

    const pierBase = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(7.0, 5.5, 16)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x6c665d, normalMap: wallPBR.normalMap, roughness: 0.90, envMapIntensity: 0.4 }))
    );
    pierBase.castShadow = true;
    pierBase.receiveShadow = true;
    registerGroundedProp(pierBase, 0, 238, 1.0);
    landmarksGroup.add(pierBase);

    // Paradis Southern Harbor wooden finger docks & coastal beacon lighthouse
    [-6.5, 6.5].forEach((dx) => {
      const dock = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(2.6, 1.2, 14.0)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x5c422c, normalMap: wallPBR.normalMap, roughness: 0.90 }))
      );
      dock.castShadow = true;
      dock.receiveShadow = true;
      registerGroundedProp(dock, dx, 241, 0.8);
      landmarksGroup.add(dock);
    });
    const lhTower = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.1, 1.65, 8.2, 10)), churchHeroMat);
    lhTower.castShadow = true;
    registerGroundedProp(lhTower, 12.5, 240, 4.0);
    const lhBeacon = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.95, 10, 10)),
      trackMat(new THREE.MeshBasicMaterial({ color: 0xffd27a }))
    );
    registerGroundedProp(lhBeacon, 12.5, 240, 8.6);
    const lhCap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(1.4, 1.6, 10)), slateMat);
    lhCap.castShadow = true;
    registerGroundedProp(lhCap, 12.5, 240, 9.8);
    landmarksGroup.add(lhTower, lhBeacon, lhCap);

    // Arched Stone Canal Bridges with parapet walls across Mitras Eastern Canal, Trost & Outer Highways
    [-42, 0, 44, 101, 139, 196].forEach((bz) => {
      const bx = getRiverCenterX(bz);
      const bParts = [];
      const deck = new THREE.BoxGeometry(13.5, 1.4, 4.6);
      const pN = new THREE.BoxGeometry(13.5, 1.0, 0.45);
      pN.translate(0, 1.0, 2.05);
      const pS = new THREE.BoxGeometry(13.5, 1.0, 0.45);
      pS.translate(0, 1.0, -2.05);
      bParts.push(deck, pN, pS);
      const bridgeDeck = new THREE.Mesh(trackGeo(mergeGeometriesClean(bParts)), wallDetailInstMat);
      bridgeDeck.castShadow = true;
      bridgeDeck.receiveShadow = true;
      registerGroundedProp(bridgeDeck, bx, bz, 3.2);
      landmarksGroup.add(bridgeDeck);
    });

    // Architectural Water-Gate Sluice Portals & Iron Portcullis Arches where river pierces Wall Sina, Rose & Maria
    const tunnelDarkMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x0b0c10 }));
    const portcullisMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x262a30, roughness: 0.45, metalness: 0.82 }));
    [-WALL_SINA_R, -(WALL_SINA_R + 9.5), WALL_SINA_R, WALL_SINA_R + 9.5, WALL_ROSE_R, WALL_ROSE_R + 9.5, WALL_MARIA_R, WALL_MARIA_R + 9.5].forEach((wz) => {
      const wx = getRiverCenterX(wz);
      const wgGroup = new THREE.Group();
      const voidBox = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.4, 6.2, 4.2)), tunnelDarkMat);
      voidBox.position.y = 3.1;
      wgGroup.add(voidBox);

      [-3.8, 3.8].forEach((px) => {
        const pier = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.8, 9.2, 4.8)), wallMat);
        pier.position.set(px, 4.6, 0);
        pier.castShadow = true;
        pier.receiveShadow = true;
        wgGroup.add(pier);
      });

      const lintel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.4, 2.2, 4.8)), wallDetailInstMat);
      lintel.position.y = 7.4;
      lintel.castShadow = true;
      wgGroup.add(lintel);

      // Iron water-gate portcullis grill
      for (let b = -2.2; b <= 2.21; b += 1.1) {
        const bar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 3.8, 5)), portcullisMat);
        bar.position.set(b, 4.2, 0);
        wgGroup.add(bar);
      }

      registerGroundedProp(wgGroup, wx, wz, 0.2);
      landmarksGroup.add(wgGroup);
    });

    // --- SHAPE-GRAMMAR PROCEDURAL ARCHITECTURE + SDF URBAN DISTRICTS + WORLD DRESSING ---
    const citiesGroup = new THREE.Group();
    scene.add(citiesGroup);

    const houseBodyMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: bldgPBR.facadeMap,
        normalMap: bldgPBR.facadeNormalMap,
        roughnessMap: bldgPBR.facadeRoughnessMap,
        emissive: 0xffd28a,
        emissiveMap: bldgPBR.facadeEmissiveMap,
        emissiveIntensity: 0.44,
        roughness: 0.88,
        envMapIntensity: 0.32,
      })
    );
    const churchBodyMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: bldgPBR.churchMap,
        normalMap: wallPBR.normalMap,
        emissive: 0xffcb78,
        emissiveMap: bldgPBR.churchEmissiveMap,
        emissiveIntensity: 0.62,
        roughness: 0.86,
        envMapIntensity: 0.36,
      })
    );
    const houseRoofMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: bldgPBR.roofTileMap,
        normalMap: roofPBR.normalMap,
        roughnessMap: roofPBR.roughnessMap,
        roughness: 0.78,
        metalness: 0.05,
        envMapIntensity: 0.36,
      })
    );

    const archLayouts = generateShapeGrammarCityLayouts(sampleCurrentHeight, preset, rng);
    const dressLayouts = generateWorldDressingLayouts(sampleCurrentHeight, preset, rng);

    const makeInstPair = (wallG, roofG, count, bodyMatOverride = houseBodyMat) => {
      const safeCount = Math.max(1, count);
      const bodyInst = new THREE.InstancedMesh(wallG, bodyMatOverride, safeCount);
      bodyInst.castShadow = true;
      bodyInst.receiveShadow = true;
      bodyInst.count = count;
      const roofInst = new THREE.InstancedMesh(roofG, houseRoofMat, safeCount);
      roofInst.castShadow = true;
      roofInst.receiveShadow = true;
      roofInst.count = count;
      citiesGroup.add(bodyInst, roofInst);
      return { bodyInst, roofInst };
    };

    const townInsts = makeInstPair(archGeos.townhouseWallGeo, archGeos.townhouseRoofGeo, archLayouts.townhouses.length);
    const manorInsts = makeInstPair(archGeos.manorWallGeo, archGeos.manorRoofGeo, archLayouts.manors.length);
    const towerInsts = makeInstPair(archGeos.towerWallGeo, archGeos.towerRoofGeo, archLayouts.watchtowers.length, churchBodyMat);
    const farmInsts = makeInstPair(archGeos.farmWallGeo, archGeos.farmRoofGeo, archLayouts.farmsteads.length);
    const churchInsts = makeInstPair(archGeos.churchWallGeo, archGeos.churchRoofGeo, archLayouts.churches.length, churchBodyMat);
    const gableInsts = makeInstPair(archGeos.gableWallGeo, archGeos.gableRoofGeo, archLayouts.gableShops.length);
    const villaInsts = makeInstPair(archGeos.villaWallGeo, archGeos.villaRoofGeo, archLayouts.outerVillas.length);

    // World Dressing Instanced Props: Wall Hoisting Cranes, Farmland Windmills, Supply Wagons & Hay Bales
    const woodMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x6b4b32, normalMap: wallPBR.normalMap, roughness: 0.90 }));
    const canvasMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd6cbb8, roughness: 0.88 }));
    const hayMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xc29b45, roughness: 0.96 }));

    // Hoisting Crane geometry (mast + angled boom + pulley weight)
    const crMast = new THREE.BoxGeometry(0.45, 3.6, 0.45);
    crMast.translate(0, 1.8, 0);
    const crBoom = new THREE.BoxGeometry(0.32, 0.32, 3.4);
    crBoom.rotateX(-0.35);
    crBoom.translate(0, 3.4, 1.1);
    const crCable = new THREE.CylinderGeometry(0.06, 0.06, 2.2, 5);
    crCable.translate(0, 2.5, 2.45);
    const craneGeo = trackGeo(mergeGeometriesClean([crMast, crBoom, crCable]));
    const craneInst = new THREE.InstancedMesh(craneGeo, woodMat, Math.max(1, dressLayouts.cranes.length));
    craneInst.castShadow = true;
    craneInst.count = dressLayouts.cranes.length;
    citiesGroup.add(craneInst);

    // Agricultural Windmill geometry (tapered stone tower + 4 cross sails)
    const wmTower = new THREE.CylinderGeometry(0.9, 1.45, 3.8, 8);
    wmTower.translate(0, 1.9, 0);
    const wmCap = new THREE.ConeGeometry(1.1, 1.3, 8);
    wmCap.translate(0, 4.4, 0);
    const wmSailA = new THREE.BoxGeometry(4.4, 0.38, 0.14);
    wmSailA.translate(0, 3.2, 1.15);
    const wmSailB = new THREE.BoxGeometry(0.38, 4.4, 0.14);
    wmSailB.translate(0, 3.2, 1.15);
    const windmillGeo = trackGeo(mergeGeometriesClean([wmTower, wmCap, wmSailA, wmSailB]));
    const windmillInst = new THREE.InstancedMesh(windmillGeo, canvasMat, Math.max(1, dressLayouts.windmills.length));
    windmillInst.castShadow = true;
    windmillInst.receiveShadow = true;
    windmillInst.count = dressLayouts.windmills.length;
    citiesGroup.add(windmillInst);

    // Covered Supply Wagon geometry
    const wgBed = new THREE.BoxGeometry(1.05, 0.55, 2.1);
    wgBed.translate(0, 0.45, 0);
    const wgCanopy = new THREE.CylinderGeometry(0.55, 0.55, 1.9, 8, 1, false, 0, Math.PI);
    wgCanopy.rotateZ(Math.PI / 2);
    wgCanopy.rotateY(Math.PI / 2);
    wgCanopy.translate(0, 0.72, 0);
    const wagonGeo = trackGeo(mergeGeometriesClean([wgBed, wgCanopy]));
    const wagonInst = new THREE.InstancedMesh(wagonGeo, canvasMat, Math.max(1, dressLayouts.wagons.length));
    wagonInst.castShadow = true;
    wagonInst.count = dressLayouts.wagons.length;
    citiesGroup.add(wagonInst);

    // Harvest Hay Bales
    const baleGeo = trackGeo(new THREE.CylinderGeometry(0.55, 0.55, 0.85, 8));
    baleGeo.rotateZ(Math.PI / 2);
    baleGeo.translate(0, 0.45, 0);
    const hayBaleInst = new THREE.InstancedMesh(baleGeo, hayMat, Math.max(1, dressLayouts.hayBales.length));
    hayBaleInst.castShadow = true;
    hayBaleInst.count = dressLayouts.hayBales.length;
    citiesGroup.add(hayBaleInst);

    // Wrought-iron Roadside Streetlamps (post + arm + lantern cage)
    const ironMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x22262c, roughness: 0.52, metalness: 0.72 }));
    const slPost = new THREE.CylinderGeometry(0.07, 0.11, 2.2, 6);
    slPost.translate(0, 1.1, 0);
    const slArm = new THREE.BoxGeometry(0.07, 0.07, 0.52);
    slArm.translate(0, 2.15, 0.22);
    const slHead = new THREE.BoxGeometry(0.22, 0.28, 0.22);
    slHead.translate(0, 1.98, 0.42);
    const streetLampGeo = trackGeo(mergeGeometriesClean([slPost, slArm, slHead]));
    const streetLampInst = new THREE.InstancedMesh(streetLampGeo, ironMat, Math.max(1, dressLayouts.streetLamps.length));
    streetLampInst.castShadow = true;
    streetLampInst.count = dressLayouts.streetLamps.length;
    citiesGroup.add(streetLampInst);

    // Striped Canvas Market Stalls (legs + counter + sloped canopy)
    const stallMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xc97f50, roughness: 0.84 }));
    const stCounter = new THREE.BoxGeometry(1.3, 0.55, 0.8);
    stCounter.translate(0, 0.28, 0);
    const stPostL = new THREE.BoxGeometry(0.09, 1.15, 0.09);
    stPostL.translate(-0.56, 0.58, 0.34);
    const stPostR = new THREE.BoxGeometry(0.09, 1.15, 0.09);
    stPostR.translate(0.56, 0.58, 0.34);
    const stAwning = new THREE.BoxGeometry(1.45, 0.10, 1.15);
    stAwning.rotateX(0.24);
    stAwning.translate(0, 1.15, 0);
    const stallGeo = trackGeo(mergeGeometriesClean([stCounter, stPostL, stPostR, stAwning]));
    const marketStallInst = new THREE.InstancedMesh(stallGeo, stallMat, Math.max(1, dressLayouts.marketStalls.length));
    marketStallInst.castShadow = true;
    marketStallInst.count = dressLayouts.marketStalls.length;
    citiesGroup.add(marketStallInst);

    // Wooden Barrel & Supply Crate Clusters
    const brCaskA = new THREE.CylinderGeometry(0.22, 0.24, 0.52, 8);
    brCaskA.translate(-0.22, 0.26, 0);
    const brCaskB = new THREE.CylinderGeometry(0.20, 0.22, 0.48, 8);
    brCaskB.translate(0.22, 0.24, 0.18);
    const brCrate = new THREE.BoxGeometry(0.46, 0.42, 0.46);
    brCrate.translate(0.18, 0.21, -0.26);
    const barrelGeo = trackGeo(mergeGeometriesClean([brCaskA, brCaskB, brCrate]));
    const barrelInst = new THREE.InstancedMesh(barrelGeo, woodMat, Math.max(1, dressLayouts.barrels.length));
    barrelInst.castShadow = true;
    barrelInst.count = dressLayouts.barrels.length;
    citiesGroup.add(barrelInst);

    // Roadside Timber Post-and-Rail Fences
    const fnPostA = new THREE.BoxGeometry(0.10, 0.68, 0.10);
    fnPostA.translate(0, 0.34, -0.95);
    const fnPostB = new THREE.BoxGeometry(0.10, 0.68, 0.10);
    fnPostB.translate(0, 0.34, 0.95);
    const fnRailTop = new THREE.BoxGeometry(0.08, 0.08, 2.2);
    fnRailTop.translate(0, 0.56, 0);
    const fnRailLow = new THREE.BoxGeometry(0.08, 0.08, 2.2);
    fnRailLow.translate(0, 0.30, 0);
    const fenceGeo = trackGeo(mergeGeometriesClean([fnPostA, fnPostB, fnRailTop, fnRailLow]));
    const fenceInst = new THREE.InstancedMesh(fenceGeo, woodMat, Math.max(1, dressLayouts.fences.length));
    fenceInst.castShadow = true;
    fenceInst.count = dressLayouts.fences.length;
    citiesGroup.add(fenceInst);

    // Imperial Granite Crossroads Milestones
    const milestoneGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.30, 1.05, 6));
    milestoneGeo.translate(0, 0.52, 0);
    const milestoneInst = new THREE.InstancedMesh(milestoneGeo, wallDetailInstMat, Math.max(1, dressLayouts.milestones.length));
    milestoneInst.castShadow = true;
    milestoneInst.count = dressLayouts.milestones.length;
    citiesGroup.add(milestoneInst);

    // River Canal Barges (animated gliding along Paradis canal inside populate/animate)
    const riverBoats = [];
    const boatHullGeo = trackGeo(new THREE.BoxGeometry(1.4, 0.75, 4.4));
    const boatCargoGeo = trackGeo(new THREE.BoxGeometry(0.95, 0.65, 2.2));
    boatCargoGeo.translate(0, 0.6, 0);
    const bargeGeo = trackGeo(mergeGeometriesClean([boatHullGeo, boatCargoGeo]));
    [-42, 48, 138, 184].forEach((startZ, idx) => {
      const barge = new THREE.Mesh(bargeGeo, woodMat);
      barge.castShadow = true;
      scene.add(barge);
      riverBoats.push({ mesh: barge, z: startZ, dir: idx % 2 === 0 ? 1 : -1, speed: 1.6 + idx * 0.35 });
    });

    const buildingLayouts = [
      ...archLayouts.townhouses,
      ...archLayouts.manors,
      ...archLayouts.watchtowers,
      ...archLayouts.farmsteads,
      ...archLayouts.churches,
      ...archLayouts.gableShops,
      ...archLayouts.outerVillas,
    ];
    const terracottaCol = new THREE.Color(0x963b22);
    const slateCol = new THREE.Color(0x364354);
    const copperCol = new THREE.Color(0x3e544d);
    const stuccoA = new THREE.Color(0xc2b6a2);
    const stuccoB = new THREE.Color(0xa99e8b);
    const stoneCol = new THREE.Color(0x9a9386);

    // Cherry Blossom Trees framing Mitras Royal Palace inside Wall Sina
    const blossomCount = Math.round(48 * preset.treeScale);
    const blossomTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.24, 1.8, 6));
    blossomTrunkGeo.translate(0, 0.9, 0);
    const blossomTrunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4b382e, roughness: 0.92 }));
    const blossomTrunkInst = new THREE.InstancedMesh(blossomTrunkGeo, blossomTrunkMat, blossomCount);
    const blossomCrownGeo = trackGeo(buildAlphaCanopyCardGeo(2.3, 1.6, true));
    const blossomCrownMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: foliageTexs.blossomFoliageTex,
        alphaTest: 0.40,
        side: THREE.DoubleSide,
        roughness: 0.85,
        metalness: 0.0,
        envMapIntensity: 0.28,
      })
    );
    const blossomCrownInst = new THREE.InstancedMesh(blossomCrownGeo, blossomCrownMat, blossomCount);
    blossomCrownInst.castShadow = true;
    blossomCrownInst.receiveShadow = true;
    blossomCrownInst.customDepthMaterial = trackMat(
      new THREE.MeshDepthMaterial({
        depthPacking: THREE.RGBADepthPacking,
        map: foliageTexs.blossomFoliageTex,
        alphaTest: 0.40,
      })
    );

    const blossomLayouts = [];
    for (let i = 0; i < blossomCount; i++) {
      const ang = (i / blossomCount) * Math.PI * 2 + (rng() - 0.5) * 0.25;
      const rad = 14 + rng() * 14;
      blossomLayouts.push({ x: Math.cos(ang) * rad, z: Math.sin(ang) * rad, sc: 0.85 + rng() * 0.45 });
    }
    citiesGroup.add(blossomTrunkInst, blossomCrownInst);

    // Warm Town Lanterns
    const lanternCount = Math.round(320 * preset.houseScale);
    const lanternPos = new Float32Array(lanternCount * 3);
    for (let i = 0; i < lanternCount && buildingLayouts.length > 0; i++) {
      const b = buildingLayouts[Math.floor((i / lanternCount) * buildingLayouts.length)];
      lanternPos[i * 3] = b.bx;
      lanternPos[i * 3 + 1] = sampleCurrentHeight(b.bx, b.bz) + b.sy + 0.5;
      lanternPos[i * 3 + 2] = b.bz;
    }
    const lanternGeo = trackGeo(new THREE.BufferGeometry());
    lanternGeo.setAttribute('position', new THREE.BufferAttribute(lanternPos, 3));
    const lanternMat = trackMat(
      new THREE.PointsMaterial({
        color: 0xffc164,
        size: 2.0,
        map: glowTex,
        transparent: true,
        opacity: 0.6,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    const lanternPoints = new THREE.Points(lanternGeo, lanternMat);
    citiesGroup.add(lanternPoints);

    // --- GIANT TREES + DENSE PINE FORESTS (CLIPPED OUTSIDE WALLS / RIVERS / FARMS) ---
    const mountainsGroup = new THREE.Group();
    scene.add(mountainsGroup);

    const giantClusters = [{ x: -102, z: 178, radius: 34, count: Math.round(210 * preset.treeScale), minH: 13, maxH: 22 }];
    const pineZones = [
      { x: 148, z: -85, radius: 42, count: Math.round(180 * preset.treeScale) },
      { x: -145, z: 45, radius: 36, count: Math.round(150 * preset.treeScale) },
      { x: 85, z: 195, radius: 44, count: Math.round(190 * preset.treeScale) },
      { x: -72, z: -185, radius: 42, count: Math.round(170 * preset.treeScale) },
      { x: 96, z: -175, radius: 42, count: Math.round(160 * preset.treeScale) },
      { x: -175, z: -55, radius: 36, count: Math.round(150 * preset.treeScale) },
    ];

    const giantCount = giantClusters[0].count;
    const giantTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.56, 1, 7));
    giantTrunkGeo.translate(0, 0.5, 0);
    const giantTrunkMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x563928, normalMap: wallPBR.normalMap, roughness: 0.92, envMapIntensity: 0.24 })
    );
    const giantTrunksInst = new THREE.InstancedMesh(giantTrunkGeo, giantTrunkMat, giantCount);
    giantTrunksInst.castShadow = true;

    const giantCrownGeo = trackGeo(buildAlphaCanopyCardGeo(3.2, 1.8, true));
    const giantCrownMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: foliageTexs.broadleafFoliageTex,
        alphaTest: 0.42,
        side: THREE.DoubleSide,
        roughness: 0.86,
        metalness: 0.0,
        envMapIntensity: 0.24,
      })
    );
    const giantCrownsInst = new THREE.InstancedMesh(giantCrownGeo, giantCrownMat, giantCount * 2);
    giantCrownsInst.castShadow = true;
    giantCrownsInst.receiveShadow = true;
    giantCrownsInst.customDepthMaterial = trackMat(
      new THREE.MeshDepthMaterial({
        depthPacking: THREE.RGBADepthPacking,
        map: foliageTexs.broadleafFoliageTex,
        alphaTest: 0.42,
      })
    );

    const giantLayouts = [];
    for (let i = 0; i < giantCount; i++) {
      const ang = rng() * Math.PI * 2;
      const rad = Math.sqrt(rng()) * giantClusters[0].radius;
      const tx = giantClusters[0].x + Math.cos(ang) * rad;
      const tz = giantClusters[0].z + Math.sin(ang) * rad;
      const th = giantClusters[0].minH + rng() * (giantClusters[0].maxH - giantClusters[0].minH);
      giantLayouts.push({ tx, tz, th, rot: rng() * Math.PI * 2, shade: rng() });
    }

    // Conifer/Pine forests + Roadside/Farmland Hedgerow Oaks + Woodland Understory (strict SDF clearance)
    const pineLayouts = [];
    pineZones.forEach((pz) => {
      for (let i = 0; i < pz.count; i++) {
        const ang = rng() * Math.PI * 2;
        const rad = Math.sqrt(rng()) * pz.radius;
        const tx = pz.x + Math.cos(ang) * rad;
        const tz = pz.z + Math.sin(ang) * rad;
        if (!canPlaceFoliage(tx, tz)) continue;
        const hEst = sampleParadisBaseHeight(tx, tz);
        if (hEst < 1.2 || hEst > 35) continue;
        pineLayouts.push({ tx, tz, th: 3.4 + rng() * 4.2, rot: rng() * Math.PI * 2, shade: rng() });
      }
    });

    // Agricultural hedgerow oaks & riverbank deciduous trees lining surveyed polar parcel borders & riverbanks
    const hedgeLayouts = [];
    const hedgeTarget = Math.round(440 * preset.treeScale);
    const thetaStep = Math.PI / 14.0;
    const radStep = 1.0 / 0.082;
    for (let i = 0; i < hedgeTarget * 3 && hedgeLayouts.length < hedgeTarget; i++) {
      let hx;
      let hz;
      if (i % 5 === 0) {
        // Riverbank riparian oak corridor from Mitras to Shiganshina
        hz = -55 + rng() * 255;
        hx = getRiverCenterX(hz) + (rng() < 0.5 ? -5.8 : 5.8) + (rng() - 0.5) * 1.8;
      } else {
        // Snap strictly onto polar-aligned agricultural parcel border seams between Wall Sina and Wall Maria
        const ang = rng() * Math.PI * 2;
        const rad = WALL_SINA_R + 7.5 + rng() * (WALL_MARIA_R - WALL_SINA_R - 14.5);
        if (rng() < 0.55) {
          const snappedR = Math.round(rad / radStep) * radStep + (rng() - 0.5) * 0.5;
          hx = Math.cos(ang) * snappedR;
          hz = Math.sin(ang) * snappedR;
        } else {
          const snappedA = Math.round(ang / thetaStep) * thetaStep + (rng() - 0.5) * 0.01;
          hx = Math.cos(snappedA) * rad;
          hz = Math.sin(snappedA) * rad;
        }
      }
      if (!canPlaceFoliage(hx, hz, { allowHedgerow: true })) continue;
      if (sdfRiver(hx, hz) < 1.6) continue;
      const hEst = sampleParadisBaseHeight(hx, hz);
      if (hEst < 1.8 || hEst > 18) continue;
      hedgeLayouts.push({ tx: hx, tz: hz, sc: 0.72 + rng() * 0.65, rot: rng() * Math.PI * 2, shade: rng() });
    }
    const hedgeTotal = Math.max(1, hedgeLayouts.length);
    const hedgeTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.24, 1, 5));
    hedgeTrunkGeo.translate(0, 0.5, 0);
    const hedgeCrownGeo = trackGeo(buildAlphaCanopyCardGeo(2.4, 1.55, false));
    const hedgeTrunksInst = new THREE.InstancedMesh(hedgeTrunkGeo, giantTrunkMat, hedgeTotal);
    const hedgeCrownsInst = new THREE.InstancedMesh(hedgeCrownGeo, giantCrownMat, hedgeTotal);
    hedgeCrownsInst.castShadow = true;
    hedgeCrownsInst.receiveShadow = true;
    hedgeCrownsInst.customDepthMaterial = giantCrownsInst.customDepthMaterial;
    hedgeTrunksInst.count = hedgeLayouts.length;
    hedgeCrownsInst.count = hedgeLayouts.length;

    const pineTotal = Math.max(1, pineLayouts.length);
    const pineTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.28, 1, 5));
    pineTrunkGeo.translate(0, 0.5, 0);
    const pineCrownGeo = trackGeo(buildAlphaPineBoughGeo(2.5, 2.8));
    const pineCrownMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: foliageTexs.pineFoliageTex,
        alphaTest: 0.40,
        side: THREE.DoubleSide,
        roughness: 0.88,
        metalness: 0.0,
        envMapIntensity: 0.24,
      })
    );
    const pineTrunksInst = new THREE.InstancedMesh(pineTrunkGeo, giantTrunkMat, pineTotal);
    const pineCrownsInst = new THREE.InstancedMesh(pineCrownGeo, pineCrownMat, pineTotal);
    pineCrownsInst.castShadow = true;
    pineCrownsInst.receiveShadow = true;
    pineCrownsInst.customDepthMaterial = trackMat(
      new THREE.MeshDepthMaterial({
        depthPacking: THREE.RGBADepthPacking,
        map: foliageTexs.pineFoliageTex,
        alphaTest: 0.40,
      })
    );
    mountainsGroup.add(giantTrunksInst, giantCrownsInst, pineTrunksInst, pineCrownsInst, hedgeTrunksInst, hedgeCrownsInst);

    // Coastal Basalt + Alpine Foothill Scree Boulders
    const rockCount = Math.round(210 * preset.treeScale);
    const rockInst = new THREE.InstancedMesh(
      trackGeo(new THREE.DodecahedronGeometry(2.0, 0)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x484b52, normalMap: wallPBR.normalMap, roughness: 0.92 })),
      rockCount
    );
    rockInst.castShadow = true;
    const rockLayouts = [];
    for (let i = 0; i < rockCount; i++) {
      if (i < rockCount * 0.62) {
        const a = (i / (rockCount * 0.62)) * Math.PI * 2 + rng() * 0.15;
        const rad = 228 + rng() * 32;
        rockLayouts.push({
          rx: Math.cos(a) * rad,
          rz: Math.sin(a) * rad,
          rotX: rng() * 3,
          rotY: rng() * 3,
          rotZ: rng() * 3,
          sx: 0.7 + rng() * 1.5,
          sy: 0.5 + rng() * 1.3,
          sz: 0.7 + rng() * 1.5,
        });
      } else {
        // Northern mountain talus & foothill boulders
        const rx = (rng() - 0.5) * 320;
        const rz = -115 - rng() * 115;
        if (sdfWallMasonry(rx, rz) < 4) continue;
        rockLayouts.push({
          rx,
          rz,
          rotX: rng() * 3,
          rotY: rng() * 3,
          rotZ: rng() * 3,
          sx: 0.6 + rng() * 1.6,
          sy: 0.45 + rng() * 1.2,
          sz: 0.6 + rng() * 1.6,
        });
      }
    }
    rockInst.count = rockLayouts.length;
    scene.add(rockInst);

    // Chunked matrix population across animation frames to keep mount silky smooth
    const popDummy = new THREE.Object3D();
    // Neutral-to-warm foliage tint multipliers so RGBA leaf/pine maps keep their natural dark-green & highlight tones
    const greenA = new THREE.Color(0xc2e0be);
    const greenB = new THREE.Color(0xdcf0d4);
    const greenC = new THREE.Color(0xa6cca4);
    const pineColA = new THREE.Color(0xb8dab8);
    const pineColB = new THREE.Color(0xd2ecd0);
    const hedgeColA = new THREE.Color(0x9fc48d);
    const hedgeColB = new THREE.Color(0xb8d49a);
    const popColor = new THREE.Color();

    function populateGroundedInstances(chunked = true) {
      let bCursor = 0;
      let pCursor = 0;

      const applyArchSet = (list, instPair, start = 0, end = list.length) => {
        for (let i = start; i < end && i < list.length; i++) {
          const b = list[i];
          const by = sampleCurrentHeight(b.bx, b.bz);
          popDummy.position.set(b.bx, by - 0.35, b.bz);
          popDummy.rotation.set(0, b.rotY, 0);
          popDummy.scale.set(b.sx, b.sy, b.sz);
          popDummy.updateMatrix();
          instPair.bodyInst.setMatrixAt(i, popDummy.matrix);
          instPair.bodyInst.setColorAt(
            i,
            b.isChurchStone || b.isWallPortal ? stoneCol : b.warmWall ? stuccoA : stuccoB
          );

          popDummy.position.set(b.bx, by - 0.35 + b.sy, b.bz);
          popDummy.scale.set(b.sx * 1.04, b.rh, b.sz * 1.04);
          popDummy.updateMatrix();
          instPair.roofInst.setMatrixAt(i, popDummy.matrix);
          if (b.isSlate) popColor.copy(slateCol);
          else if (b.isTerracotta) popColor.copy(terracottaCol);
          else popColor.copy(rng() < 0.25 ? copperCol : slateCol);
          instPair.roofInst.setColorAt(i, popColor);
        }
        instPair.bodyInst.instanceMatrix.needsUpdate = true;
        if (instPair.bodyInst.instanceColor) instPair.bodyInst.instanceColor.needsUpdate = true;
        instPair.roofInst.instanceMatrix.needsUpdate = true;
        if (instPair.roofInst.instanceColor) instPair.roofInst.instanceColor.needsUpdate = true;
      };

      const applyHousesSlice = (start, end) => {
        applyArchSet(archLayouts.townhouses, townInsts, start, end);
      };

      const applyPinesSlice = (start, end) => {
        for (let i = start; i < end && i < pineLayouts.length; i++) {
          const p = pineLayouts[i];
          const rawH = sampleCurrentHeight(p.tx, p.tz);
          if (rawH < 1.8) {
            popDummy.position.set(0, -100, 0);
            popDummy.scale.set(0, 0, 0);
            popDummy.updateMatrix();
            pineTrunksInst.setMatrixAt(i, popDummy.matrix);
            pineCrownsInst.setMatrixAt(i, popDummy.matrix);
            continue;
          }
          popDummy.position.set(p.tx, rawH - 0.25, p.tz);
          popDummy.rotation.set(0, p.rot, 0);
          popDummy.scale.set(0.7, p.th * 0.42, 0.7);
          popDummy.updateMatrix();
          pineTrunksInst.setMatrixAt(i, popDummy.matrix);

          popDummy.position.set(p.tx, rawH + p.th * 0.32, p.tz);
          popDummy.scale.set(0.85 + p.shade * 0.35, p.th * 0.38, 0.85 + p.shade * 0.35);
          popDummy.updateMatrix();
          pineCrownsInst.setMatrixAt(i, popDummy.matrix);
          pineCrownsInst.setColorAt(i, p.shade > 0.48 ? pineColA : pineColB);
        }
        pineTrunksInst.count = pineLayouts.length;
        pineCrownsInst.count = pineLayouts.length;
        pineTrunksInst.instanceMatrix.needsUpdate = true;
        pineCrownsInst.instanceMatrix.needsUpdate = true;
        if (pineCrownsInst.instanceColor) pineCrownsInst.instanceColor.needsUpdate = true;
      };

      const applyGiantsAndMisc = () => {
        applyArchSet(archLayouts.manors, manorInsts);
        applyArchSet(archLayouts.watchtowers, towerInsts);
        applyArchSet(archLayouts.farmsteads, farmInsts);
        applyArchSet(archLayouts.churches, churchInsts);
        applyArchSet(archLayouts.gableShops, gableInsts);
        applyArchSet(archLayouts.outerVillas, villaInsts);

        // Hedgerow oaks & riparian foliage
        for (let i = 0; i < hedgeLayouts.length; i++) {
          const ho = hedgeLayouts[i];
          const hy = sampleCurrentHeight(ho.tx, ho.tz);
          popDummy.position.set(ho.tx, hy - 0.2, ho.tz);
          popDummy.rotation.set(0, ho.rot, 0);
          popDummy.scale.set(ho.sc, ho.sc * 2.1, ho.sc);
          popDummy.updateMatrix();
          hedgeTrunksInst.setMatrixAt(i, popDummy.matrix);
          popDummy.position.set(ho.tx, hy + ho.sc * 1.9, ho.tz);
          popDummy.scale.set(ho.sc * 0.92, ho.sc * 0.92, ho.sc * 0.92);
          popDummy.updateMatrix();
          hedgeCrownsInst.setMatrixAt(i, popDummy.matrix);
          hedgeCrownsInst.setColorAt(i, ho.shade > 0.5 ? hedgeColA : hedgeColB);
        }
        hedgeTrunksInst.instanceMatrix.needsUpdate = true;
        hedgeCrownsInst.instanceMatrix.needsUpdate = true;
        if (hedgeCrownsInst.instanceColor) hedgeCrownsInst.instanceColor.needsUpdate = true;

        // World Dressing: Cranes on walls, Windmills on ridges, Supply Wagons, Hay Bales
        for (let i = 0; i < dressLayouts.cranes.length; i++) {
          const cr = dressLayouts.cranes[i];
          const cy = Math.max(4.5, sampleCurrentHeight(cr.x, cr.z)) + WALL_HEIGHT;
          popDummy.position.set(cr.x, cy, cr.z);
          popDummy.rotation.set(0, cr.rotY, 0);
          popDummy.scale.set(1, 1, 1);
          popDummy.updateMatrix();
          craneInst.setMatrixAt(i, popDummy.matrix);
        }
        craneInst.instanceMatrix.needsUpdate = true;

        for (let i = 0; i < dressLayouts.windmills.length; i++) {
          const wm = dressLayouts.windmills[i];
          const wy = sampleCurrentHeight(wm.x, wm.z);
          popDummy.position.set(wm.x, wy - 0.2, wm.z);
          popDummy.rotation.set(0, wm.rotY, 0);
          popDummy.scale.set(wm.sc, wm.sc, wm.sc);
          popDummy.updateMatrix();
          windmillInst.setMatrixAt(i, popDummy.matrix);
        }
        windmillInst.instanceMatrix.needsUpdate = true;

        for (let i = 0; i < dressLayouts.wagons.length; i++) {
          const wg = dressLayouts.wagons[i];
          const wgy = sampleCurrentHeight(wg.x, wg.z);
          popDummy.position.set(wg.x, wgy + 0.05, wg.z);
          popDummy.rotation.set(0, wg.rotY, 0);
          popDummy.scale.set(0.85, 0.85, 0.85);
          popDummy.updateMatrix();
          wagonInst.setMatrixAt(i, popDummy.matrix);
        }
        wagonInst.instanceMatrix.needsUpdate = true;

        for (let i = 0; i < dressLayouts.hayBales.length; i++) {
          const hb = dressLayouts.hayBales[i];
          const hby = sampleCurrentHeight(hb.x, hb.z);
          popDummy.position.set(hb.x, hby + 0.02, hb.z);
          popDummy.rotation.set(0, hb.rotY, 0);
          popDummy.scale.set(1.0, 1.0, 1.0);
          popDummy.updateMatrix();
          hayBaleInst.setMatrixAt(i, popDummy.matrix);
        }
        hayBaleInst.instanceMatrix.needsUpdate = true;

        for (let i = 0; i < dressLayouts.streetLamps.length; i++) {
          const sl = dressLayouts.streetLamps[i];
          const sly = sampleCurrentHeight(sl.x, sl.z);
          popDummy.position.set(sl.x, sly, sl.z);
          popDummy.rotation.set(0, sl.rotY, 0);
          popDummy.scale.set(1.0, 1.0, 1.0);
          popDummy.updateMatrix();
          streetLampInst.setMatrixAt(i, popDummy.matrix);
        }
        streetLampInst.instanceMatrix.needsUpdate = true;

        for (let i = 0; i < dressLayouts.marketStalls.length; i++) {
          const ms = dressLayouts.marketStalls[i];
          const msy = sampleCurrentHeight(ms.x, ms.z);
          popDummy.position.set(ms.x, msy, ms.z);
          popDummy.rotation.set(0, ms.rotY, 0);
          popDummy.scale.set(1.0, 1.0, 1.0);
          popDummy.updateMatrix();
          marketStallInst.setMatrixAt(i, popDummy.matrix);
        }
        marketStallInst.instanceMatrix.needsUpdate = true;

        for (let i = 0; i < dressLayouts.barrels.length; i++) {
          const br = dressLayouts.barrels[i];
          const bry = sampleCurrentHeight(br.x, br.z);
          popDummy.position.set(br.x, bry, br.z);
          popDummy.rotation.set(0, br.rotY, 0);
          popDummy.scale.set(1.0, 1.0, 1.0);
          popDummy.updateMatrix();
          barrelInst.setMatrixAt(i, popDummy.matrix);
        }
        barrelInst.instanceMatrix.needsUpdate = true;

        for (let i = 0; i < dressLayouts.fences.length; i++) {
          const fn = dressLayouts.fences[i];
          const fny = sampleCurrentHeight(fn.x, fn.z);
          popDummy.position.set(fn.x, fny, fn.z);
          popDummy.rotation.set(0, fn.rotY, 0);
          popDummy.scale.set(1.0, 1.0, 1.0);
          popDummy.updateMatrix();
          fenceInst.setMatrixAt(i, popDummy.matrix);
        }
        fenceInst.instanceMatrix.needsUpdate = true;

        for (let i = 0; i < dressLayouts.milestones.length; i++) {
          const ml = dressLayouts.milestones[i];
          const mly = sampleCurrentHeight(ml.x, ml.z);
          popDummy.position.set(ml.x, mly, ml.z);
          popDummy.rotation.set(0, ml.rotY, 0);
          popDummy.scale.set(1.0, 1.0, 1.0);
          popDummy.updateMatrix();
          milestoneInst.setMatrixAt(i, popDummy.matrix);
        }
        milestoneInst.instanceMatrix.needsUpdate = true;

        for (let i = 0; i < giantLayouts.length; i++) {
          const g = giantLayouts[i];
          const gy = Math.max(0.6, sampleCurrentHeight(g.tx, g.tz));
          popDummy.position.set(g.tx, gy - 0.3, g.tz);
          popDummy.rotation.set(0, g.rot, 0);
          popDummy.scale.set(1.12, g.th * 0.85, 1.12);
          popDummy.updateMatrix();
          giantTrunksInst.setMatrixAt(i, popDummy.matrix);

          for (let tier = 0; tier < 2; tier++) {
            const w = 2.1 * (1 - tier * 0.25);
            popDummy.position.set(g.tx + (tier - 0.5) * 0.5, gy + g.th * (0.82 + tier * 0.14), g.tz + (tier - 0.5) * 0.4);
            popDummy.rotation.set(0, g.rot + tier * 1.1, 0);
            popDummy.scale.set(w, w * 0.65, w);
            popDummy.updateMatrix();
            giantCrownsInst.setMatrixAt(i * 2 + tier, popDummy.matrix);
            giantCrownsInst.setColorAt(i * 2 + tier, tier === 1 ? greenB : g.shade > 0.5 ? greenA : greenC);
          }
        }
        giantTrunksInst.instanceMatrix.needsUpdate = true;
        giantCrownsInst.instanceMatrix.needsUpdate = true;
        if (giantCrownsInst.instanceColor) giantCrownsInst.instanceColor.needsUpdate = true;

        for (let i = 0; i < blossomLayouts.length; i++) {
          const bl = blossomLayouts[i];
          const by = sampleCurrentHeight(bl.x, bl.z);
          popDummy.position.set(bl.x, by - 0.2, bl.z);
          popDummy.rotation.set(0, i * 0.7, 0);
          popDummy.scale.set(bl.sc, bl.sc, bl.sc);
          popDummy.updateMatrix();
          blossomTrunkInst.setMatrixAt(i, popDummy.matrix);
          popDummy.position.set(bl.x, by + 1.8 * bl.sc, bl.z);
          blossomCrownInst.setMatrixAt(i, popDummy.matrix);
        }
        blossomTrunkInst.instanceMatrix.needsUpdate = true;
        blossomCrownInst.instanceMatrix.needsUpdate = true;

        for (let i = 0; i < rockLayouts.length; i++) {
          const rk = rockLayouts[i];
          popDummy.position.set(rk.rx, Math.max(-0.8, sampleCurrentHeight(rk.rx, rk.rz)) + 0.4, rk.rz);
          popDummy.rotation.set(rk.rotX, rk.rotY, rk.rotZ);
          popDummy.scale.set(rk.sx, rk.sy, rk.sz);
          popDummy.updateMatrix();
          rockInst.setMatrixAt(i, popDummy.matrix);
        }
        rockInst.instanceMatrix.needsUpdate = true;

        for (let i = 0; i < lanternCount && buildingLayouts.length > 0; i++) {
          const b = buildingLayouts[Math.floor((i / lanternCount) * buildingLayouts.length)];
          lanternPos[i * 3 + 1] = sampleCurrentHeight(b.bx, b.bz) + b.sy + 0.5;
        }
        lanternGeo.attributes.position.needsUpdate = true;
      };

      if (!chunked) {
        applyHousesSlice(0, archLayouts.townhouses.length);
        applyPinesSlice(0, pineLayouts.length);
        applyGiantsAndMisc();
        return;
      }

      applyGiantsAndMisc();
      const CHUNK = 480;
      const stepChunk = () => {
        if (bCursor < archLayouts.townhouses.length) {
          applyHousesSlice(bCursor, bCursor + CHUNK);
          bCursor += CHUNK;
        } else if (pCursor < pineLayouts.length) {
          applyPinesSlice(pCursor, pCursor + CHUNK);
          pCursor += CHUNK;
        } else {
          return;
        }
        chunkRafIds.push(requestAnimationFrame(stepChunk));
      };
      stepChunk();
    }
    populateGroundedInstances(false);

    // --- ARTILLERY BATTERIES, IRONCLADS, ODM TRAILS, TITAN SWARMS, GPU EMBERS ---
    const artilleryGroup = new THREE.Group();
    scene.add(artilleryGroup);

    const cannonCount = 28;
    const cannonGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.42, 3.2, 8));
    cannonGeo.rotateX(Math.PI / 2);
    cannonGeo.translate(0, 0, 1.3);
    const cannonInst = new THREE.InstancedMesh(
      cannonGeo,
      trackMat(new THREE.MeshStandardMaterial({ color: 0x262a30, roughness: 0.45, metalness: 0.78 })),
      cannonCount
    );
    cannonInst.castShadow = true;
    const cannonMeta = [];
    for (let i = 0; i < cannonCount; i++) {
      const isOuter = i < 16;
      const r = isOuter ? WALL_MARIA_R : WALL_ROSE_R;
      const a = (i / (isOuter ? 16 : 12)) * Math.PI * 2;
      cannonMeta.push({ x: Math.cos(a) * r, y: 4.8 + WALL_HEIGHT, z: Math.sin(a) * r, baseYaw: -a + Math.PI / 2, phase: i * 0.7 });
    }
    artilleryGroup.add(cannonInst);

    const sparkCount = 30;
    const sparkPos = new Float32Array(sparkCount * 3);
    const sparkVel = [];
    for (let i = 0; i < sparkCount; i++) {
      sparkPos[i * 3 + 1] = -100;
      sparkVel.push(new THREE.Vector3());
    }
    const sparksGeo = trackGeo(new THREE.BufferGeometry());
    sparksGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
    const sparks = new THREE.Points(
      sparksGeo,
      trackMat(
        new THREE.PointsMaterial({
          color: 0xffaa22,
          size: 5.5,
          map: glowTex,
          transparent: true,
          opacity: 1.0,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      )
    );
    artilleryGroup.add(sparks);
    addInterval(() => {
      const toggleEl = q('toggle-artillery');
      if (!toggleEl || !toggleEl.checked) return;
      const angle = Math.random() * Math.PI * 2;
      const startX = Math.cos(angle) * WALL_ROSE_R;
      const startZ = Math.sin(angle) * WALL_ROSE_R;
      for (let i = 0; i < 5; i++) {
        const sIdx = Math.floor(Math.random() * sparkCount);
        const pos = sparks.geometry.attributes.position.array;
        pos[sIdx * 3] = startX;
        pos[sIdx * 3 + 1] = 18;
        pos[sIdx * 3 + 2] = startZ;
        sparkVel[sIdx].set(Math.cos(angle) * (2.8 + Math.random() * 2), 0.6 + Math.random() * 1.8, Math.sin(angle) * (2.8 + Math.random() * 2));
      }
    }, 1500);

    // Marleyan Ironclads orbiting ocean
    const ships = [];
    const steelHullMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x242930, roughness: 0.52, metalness: 0.72 }));
    const brassMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x8f887d, roughness: 0.65, metalness: 0.4 }));
    for (let i = 0; i < 3; i++) {
      const sGroup = new THREE.Group();
      const hull = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.8, 1.6, 10.5)), steelHullMat);
      hull.position.y = 0.8;
      hull.castShadow = true;
      const bridge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.8, 1.8, 2.8)), brassMat);
      bridge.position.set(0, 2.2, -0.5);
      const stack1 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.32, 0.36, 2.6, 8)), steelHullMat);
      stack1.position.set(0, 2.6, 1.8);
      const stack2 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.32, 0.36, 2.2, 8)), steelHullMat);
      stack2.position.set(0, 2.4, -2.5);
      sGroup.add(hull, bridge, stack1, stack2);
      scene.add(sGroup);
      ships.push({ group: sGroup, orbitR: 285 + i * 24, angle: 0.6 + i * 1.4, speed: 0.014 + i * 0.003, phase: i * 1.5 });
    }

    // Scout ODM Trails (GPU animated dashed splines + orbs + smoke flares)
    const odmTrailsGroup = new THREE.Group();
    scene.add(odmTrailsGroup);
    const odmOrbs = [];
    const odmEntries = [];
    const trailGreenMat = trackMat(createOdmTrailMaterial(0x22c55e, terrainUniforms.uTime));
    const trailCyanMat = trackMat(createOdmTrailMaterial(0x38bdf8, terrainUniforms.uTime));
    const odmOrbMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x86efac }));

    function buildOdmTrail(sx, sz, ex, ez, useCyan = false) {
      const startVec = new THREE.Vector3(sx, sampleCurrentHeight(sx, sz) + 12, sz);
      const endVec = new THREE.Vector3(ex, sampleCurrentHeight(ex, ez) + 12, ez);
      const mid = startVec.clone().lerp(endVec, 0.5);
      mid.y += 28;
      const curve = new THREE.QuadraticBezierCurve3(startVec, mid, endVec);
      const tubeMesh = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(curve, 36, 0.45, 6, false)), useCyan ? trailCyanMat : trailGreenMat);
      odmTrailsGroup.add(tubeMesh);
      const orb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(1.3, 10, 10)), odmOrbMat);
      odmTrailsGroup.add(orb);
      odmOrbs.push({ curve, orb, progress: Math.random(), speed: 0.005 + Math.random() * 0.003 });
      odmEntries.push({ sx, sz, ex, ez, tubeMesh });
    }
    buildOdmTrail(WALL_ROSE_R + 4, 0, 0, WALL_MARIA_R + 4, false); // Karanese -> Shiganshina
    buildOdmTrail(0, WALL_ROSE_R + 4, -102, 178, false); // Trost -> Giant Trees
    buildOdmTrail(-102, 178, 0, WALL_MARIA_R + 4, false); // Giant Trees -> Shiganshina
    buildOdmTrail(WALL_ROSE_R + 4, 0, WALL_SINA_R + 4, 0, true); // Karanese -> Stohess

    const flareSpots = [
      { x: -102, z: 178, col: 0x22c55e },
      { x: -65, z: 195, col: 0xff2a2a },
      { x: 52, z: 205, col: 0xff2a2a },
    ];
    flareSpots.forEach((fp) => {
      const fy = sampleCurrentHeight(fp.x, fp.z);
      const colCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(fp.x, fy + 2, fp.z),
        new THREE.Vector3(fp.x + 2, fy + 18, fp.z - 2),
        new THREE.Vector3(fp.x + 5, fy + 34, fp.z - 4),
      ]);
      odmTrailsGroup.add(
        new THREE.Mesh(
          trackGeo(new THREE.TubeGeometry(colCurve, 16, 0.72, 6, false)),
          trackMat(new THREE.MeshBasicMaterial({ color: fp.col, transparent: true, opacity: 0.44 }))
        )
      );
    });

    // Titan Swarm Detectors outside Wall Maria on solid southern plains (never floating over water)
    const titanSwarms = new THREE.Group();
    scene.add(titanSwarms);
    const titanSwarmsList = [];
    const titanGeo = trackGeo(new THREE.CylinderGeometry(0.45, 0.85, 2.4, 6));
    titanGeo.translate(0, 1.2, 0);
    const titanMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xff3b1f, transparent: true, opacity: 0.9 }));
    const titanPulseRingGeo = trackGeo(new THREE.RingGeometry(4.5, 6.0, 28));
    const titanPulseRingMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffaa00, transparent: true, opacity: 0.6, side: THREE.DoubleSide }));

    function createTitanSwarm(startX, startZ, count, speed) {
      const swarmGroup = new THREE.Group();
      swarmGroup.position.set(startX, 0, startZ);
      const members = [];
      for (let i = 0; i < count; i++) {
        const ox = (Math.random() - 0.5) * 26;
        const oz = (Math.random() - 0.5) * 22;
        const gy = sampleCurrentHeight(startX + ox, startZ + oz);
        if (gy < 1.0) continue;
        const titan = new THREE.Mesh(titanGeo, titanMat);
        titan.position.set(ox, gy, oz);
        swarmGroup.add(titan);
        members.push({ mesh: titan, ox, oz });
      }
      const detectorRing = new THREE.Mesh(titanPulseRingGeo, titanPulseRingMat);
      detectorRing.rotation.x = -Math.PI / 2;
      detectorRing.position.set(0, Math.max(1.8, sampleCurrentHeight(startX, startZ) + 1.4), 0);
      swarmGroup.add(detectorRing);
      titanSwarms.add(swarmGroup);
      titanSwarmsList.push({ group: swarmGroup, detectorRing, members, startX, startZ, speed });
    }
    createTitanSwarm(-38, 178, 10, 0.035);
    createTitanSwarm(44, 176, 12, 0.04);
    createTitanSwarm(-6, 188, 9, 0.035);

    // GPU Atmospheric Embers (zero per-frame JS vertex upload!)
    const embersGroup = new THREE.Group();
    scene.add(embersGroup);
    const embersCount = preset.emberCount;
    const embersPos = new Float32Array(embersCount * 3);
    const embersSeeds = new Float32Array(embersCount);
    for (let i = 0; i < embersCount; i++) {
      embersPos[i * 3] = (Math.random() - 0.5) * 760;
      embersPos[i * 3 + 1] = Math.random() * 165;
      embersPos[i * 3 + 2] = (Math.random() - 0.5) * 760;
      embersSeeds[i] = Math.random();
    }
    const embersGeo = trackGeo(new THREE.BufferGeometry());
    embersGeo.setAttribute('position', new THREE.BufferAttribute(embersPos, 3));
    embersGeo.setAttribute('aSeed', new THREE.BufferAttribute(embersSeeds, 1));
    const embersMat = trackMat(createEmbersShaderMaterial(glowTex, terrainUniforms));
    embersGroup.add(new THREE.Points(embersGeo, embersMat));

    // --- ANIMATED VOLUMETRIC CLOUDS, GOD-RAY SHAFTS & VALLEY VOLUMETRIC FOG ---
    const cloudGroup = new THREE.Group();
    scene.add(cloudGroup);
    const cloudMat = trackMat(createVolumetricCloudMaterial(terrainUniforms));
    const cloudDecks = [
      { x: -115, y: 58, z: -175, w: 195, h: 130, rx: -Math.PI / 2 + 0.08, ry: 0.14 },
      { x: 5, y: 66, z: -195, w: 230, h: 145, rx: -Math.PI / 2 + 0.06, ry: -0.05 },
      { x: 122, y: 55, z: -172, w: 190, h: 125, rx: -Math.PI / 2 + 0.09, ry: -0.18 },
      { x: -65, y: 44, z: -135, w: 150, h: 95, rx: -Math.PI / 2, ry: 0.22 },
      { x: 75, y: 46, z: -138, w: 155, h: 95, rx: -Math.PI / 2, ry: -0.2 },
      { x: -215, y: 52, z: 35, w: 210, h: 160, rx: -Math.PI / 2, ry: 0.4 },
      { x: 225, y: 48, z: 55, w: 200, h: 150, rx: -Math.PI / 2, ry: -0.35 },
      { x: 0, y: 74, z: -245, w: 320, h: 160, rx: -Math.PI / 2 + 0.12, ry: 0 },
      { x: -165, y: 68, z: -270, w: 230, h: 145, rx: -Math.PI / 2 + 0.09, ry: 0.18 },
      { x: 165, y: 66, z: -265, w: 230, h: 145, rx: -Math.PI / 2 + 0.09, ry: -0.18 },
      { x: -140, y: 42, z: 210, w: 180, h: 120, rx: -Math.PI / 2, ry: 0.25 },
      { x: 145, y: 40, z: 195, w: 175, h: 120, rx: -Math.PI / 2, ry: -0.28 },
    ];
    const activeCloudCount = preset.key === 'LITE' ? 6 : cloudDecks.length;
    for (let i = 0; i < activeCloudCount; i++) {
      const cd = cloudDecks[i];
      const cm = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(cd.w, cd.h, 1, 1)), cloudMat);
      cm.position.set(cd.x, cd.y, cd.z);
      cm.rotation.set(cd.rx, cd.ry, 0);
      cm.userData.baseY = cd.y;
      cm.userData.phase = i * 1.13;
      cloudGroup.add(cm);
    }

    const shaftGroup = new THREE.Group();
    scene.add(shaftGroup);
    const shaftMat = trackMat(createVolumetricShaftMaterial(terrainUniforms));
    const shaftQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), sunDir);
    const shaftSpecs = [
      { x: -62, y: 4, z: -136, topR: 6, botR: 34, len: 185 },
      { x: 24, y: 6, z: -132, topR: 8, botR: 40, len: 195 },
      { x: 92, y: 4, z: -124, topR: 5, botR: 30, len: 175 },
      { x: -8, y: 8, z: 6, topR: 9, botR: 42, len: 195 },
      { x: -88, y: 5, z: 158, topR: 6, botR: 32, len: 175 },
    ];
    const activeShaftCount = preset.key === 'LITE' ? 3 : shaftSpecs.length;
    for (let i = 0; i < activeShaftCount; i++) {
      const sp = shaftSpecs[i];
      const sGeo = trackGeo(new THREE.CylinderGeometry(sp.topR, sp.botR, sp.len, 18, 1, true));
      const sMesh = new THREE.Mesh(sGeo, shaftMat);
      sMesh.quaternion.copy(shaftQuat);
      sMesh.position.set(sp.x, sp.y, sp.z).addScaledVector(sunDir, sp.len * 0.42);
      shaftGroup.add(sMesh);
    }

    const valleyFogGroup = new THREE.Group();
    scene.add(valleyFogGroup);
    const valleyFogMat = trackMat(createValleyFogLayerMaterial(terrainUniforms));
    const valleyZones = [
      { x: -6, y: 15.5, z: -146, w: 185, h: 92 },
      { x: -95, y: 14.5, z: -132, w: 145, h: 88 },
      { x: 95, y: 14.5, z: -135, w: 145, h: 88 },
      { x: -102, y: 5.4, z: 176, w: 118, h: 96 },
      { x: 2, y: 4.5, z: 132, w: 92, h: 120 },
      { x: 4, y: 4.8, z: 58, w: 84, h: 96 },
      { x: 0, y: 2.3, z: 12, w: 470, h: 470 },
    ];
    valleyZones.forEach((vz) => {
      const vm = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(vz.w, vz.h, 1, 1)), valleyFogMat);
      vm.rotation.x = -Math.PI / 2;
      vm.position.set(vz.x, vz.y, vz.z);
      valleyFogGroup.add(vm);
    });

    // --- COLLISION-AWARE LABELS & CLICKABLE GLOWING INTEL NODES ---
    const labelsContainer = q('labels-container');
    labelsContainer.innerHTML = '';
    const mapLabels = [];
    function create3DLabel(text, position, className, tier = 'primary', withLeader = false) {
      const el = document.createElement('div');
      el.className = `map-label ${className}${withLeader ? ' has-leader' : ''}`;
      el.innerHTML = text;
      labelsContainer.appendChild(el);
      mapLabels.push({ el, pos: position, tier, lastOpacity: -1, lastScale: -1, approxW: Math.max(76, text.length * 6.8) });
      return el;
    }

    // Spread wall ring telemetry tags onto non-overlapping readable arcs
    WALL_RINGS.forEach((ring, idx) => {
      const pos =
        idx === 0
          ? new THREE.Vector3(ring.radius * 0.76, 24, ring.radius * 0.56)
          : idx === 1
            ? new THREE.Vector3(ring.radius * 0.72, 24, -ring.radius * 0.66)
            : new THREE.Vector3(-ring.radius * 0.86, 24, -ring.radius * 0.36);
      const cls =
        idx === 0
          ? 'text-cyan-300 text-xs font-bold tracking-widest opacity-95'
          : idx === 1
            ? 'text-sky-300 text-xs font-bold tracking-widest opacity-95'
            : 'text-amber-300 text-xs font-bold tracking-widest opacity-95';
      create3DLabel(ring.label, pos, cls, 'wall', false);
    });

    const nodes = [];
    const nodeGroup = new THREE.Group();
    scene.add(nodeGroup);
    const hitBoxMat = trackMat(new THREE.MeshBasicMaterial({ visible: false }));
    const nodeEntries = [];

    PARADIS_INTEL_NODES.forEach((data) => {
      const groundY = Math.max(0.5, sampleCurrentHeight(data.x, data.z));
      const nodeY = groundY + (data.id === 'marley' ? 14 : 11);

      const beam = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.25, 0.25, 11, 8)),
        trackMat(new THREE.MeshBasicMaterial({ color: data.color, transparent: true, opacity: 0.55 }))
      );
      beam.position.y = -5.5;

      const core = new THREE.Mesh(
        trackGeo(new THREE.OctahedronGeometry(data.size > 4 ? 4.5 : 2.1, 0)),
        trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff }))
      );
      const shell = new THREE.Mesh(
        trackGeo(new THREE.OctahedronGeometry(data.size > 4 ? 7.5 : 3.6, 0)),
        trackMat(new THREE.MeshBasicMaterial({ color: data.color, wireframe: true, transparent: true, opacity: 0.9 }))
      );
      const basePulse = new THREE.Mesh(
        trackGeo(new THREE.RingGeometry(data.size * 1.1, data.size * 1.45, 28)),
        trackMat(new THREE.MeshBasicMaterial({ color: data.color, transparent: true, opacity: 0.55, side: THREE.DoubleSide }))
      );
      basePulse.rotation.x = -Math.PI / 2;
      basePulse.position.y = -9.5;

      const node = new THREE.Group();
      node.add(beam, core, shell, basePulse);
      node.position.set(data.x, nodeY, data.z);
      node.userData = data;

      const hitBox = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(data.id === 'marley' ? 46 : 15, 8, 8)), hitBoxMat);
      hitBox.userData = data;
      node.add(hitBox);
      nodeGroup.add(node);
      nodes.push(node);

      const labelPos = new THREE.Vector3(data.x, nodeY + 8, data.z);
      const lblCls =
        data.tier === 'primary'
          ? 'text-white text-[11px] opacity-90 tracking-widest font-bold'
          : 'text-sky-200/85 text-[10px] tracking-widest';
      create3DLabel(`[ ${data.name.toUpperCase()} ]`, labelPos, lblCls, data.tier, true);
      nodeEntries.push({ node, data, labelPos });
    });

    // --- OFF-MAIN-THREAD WEB WORKER FOR ERODED TOPOGRAPHY ---
    const worker = new Worker(new URL('../../scripts/paradis/terrainWorker.js', import.meta.url), { type: 'module' });
    let disposed = false;
    worker.onmessage = (ev) => {
      if (disposed) return;
      const { gridSize, heightData, normalData, splatMask, minH, maxH } = ev.data || {};
      if (!heightData || !gridSize) return;
      if (!Number.isFinite(minH) || !Number.isFinite(maxH)) return;

      activeGridSize = gridSize;
      activeHeightData = heightData;

      const nextTerrainGeo = buildTerrainGeometryFromData(gridSize, heightData, normalData);
      const prevGeo = terrainMesh.geometry;
      terrainMesh.geometry = nextTerrainGeo;
      prevGeo.dispose();

      // Update RGBA erosion/splat DataTexture safely (LinearFilter avoids NPOT mipmap failure in 192px BALANCED mode)
      const nextMaskTex = new THREE.DataTexture(splatMask, gridSize, gridSize, THREE.RGBAFormat);
      nextMaskTex.magFilter = THREE.LinearFilter;
      nextMaskTex.minFilter = THREE.LinearFilter;
      nextMaskTex.generateMipmaps = false;
      nextMaskTex.needsUpdate = true;

      const oldMaskTex = splatMaskTex;
      splatMaskTex = nextMaskTex;
      trackTex(splatMaskTex);
      if (terrainMat.userData?.shader?.uniforms?.uSplatMaskTex) {
        terrainMat.userData.shader.uniforms.uSplatMaskTex.value = splatMaskTex;
      }
      if (oldMaskTex && oldMaskTex.image?.width === 1) {
        oldMaskTex.dispose();
      }

      // Re-anchor terrain-conforming extruded walls, bastions, cannons, river, props & nodes onto eroded terrain
      ringWallEntries.forEach(({ radius, segs, outerGeo, innerGeo, deckGeo }) => {
        updateRingWallGeometry(outerGeo, radius, segs, 0.9, false);
        updateRingWallGeometry(innerGeo, radius, segs, -0.9, false);
        updateRingWallGeometry(deckGeo, radius, segs, 0, true);
      });
      wallTrackEntries.forEach(({ radius, segs, railGeo }) => {
        updateRingWallGeometry(railGeo, radius, segs, 0, true);
      });
      bastionEntries.forEach(({ d, bastion, bastionDeck }) => {
        const gh = Math.max(4.2, sampleCurrentHeight(d.x, d.z));
        bastion.position.y = gh + (WALL_HEIGHT - 1.8) * 0.5;
        bastionDeck.position.y = gh + WALL_HEIGHT - 0.3;
      });
      syncWallDetailsAndBastions();
      for (let i = 0; i < cannonCount; i++) {
        const cm = cannonMeta[i];
        cm.y = Math.max(4.5, sampleCurrentHeight(cm.x, cm.z)) + WALL_HEIGHT + 0.5;
      }
      titanSwarmsList.forEach((swarm) => {
        swarm.detectorRing.position.y = Math.max(1.8, sampleCurrentHeight(swarm.startX, swarm.startZ) + 1.4);
        swarm.members.forEach((m) => {
          m.mesh.position.y = Math.max(1.0, sampleCurrentHeight(swarm.startX + m.ox, swarm.startZ + m.oz));
        });
      });

      rebuildRiverMesh();
      groundSyncedProps.forEach(({ mesh, x, z, yOffset }) => {
        mesh.position.y = sampleCurrentHeight(x, z) + yOffset;
      });
      nodeEntries.forEach(({ node, data, labelPos }) => {
        const gy = Math.max(0.5, sampleCurrentHeight(data.x, data.z));
        const ny = gy + (data.id === 'marley' ? 14 : 11);
        node.position.y = ny;
        labelPos.y = ny + 8;
      });
      populateGroundedInstances(false);

      setBooting(false);
      if (onWorkerReady) onWorkerReady(true);
    };

    // Keep reference to compiled shader uniforms so worker mask texture updates live without full recompile
    const origOnBeforeCompile = terrainMat.onBeforeCompile;
    terrainMat.onBeforeCompile = (shader, rendererRef) => {
      origOnBeforeCompile(shader, rendererRef);
      shader.uniforms.uSplatMaskTex.value = splatMaskTex;
      terrainMat.userData.shader = shader;
    };

    worker.onerror = () => {
      setBooting(false);
      if (onWorkerReady) onWorkerReady(true);
    };
    worker.postMessage({ gridSize: preset.terrainGrid, qualityKey: preset.key });

    // --- TACTICAL LAYER CHECKBOX WIRING & DEFCON ---
    const tRadar = q('toggle-radar');
    const tTitans = q('toggle-titans');
    const tWeather = q('toggle-weather');
    const tCities = q('toggle-cities');
    const tMountains = q('toggle-mountains');
    const tOdm = q('toggle-odm');
    const tArtillery = q('toggle-artillery');

    const applyLayerStates = () => {
      if (tRadar) terrainUniforms.uRadarVis.value = tRadar.checked ? 1.0 : 0.0;
      if (tTitans) titanSwarms.visible = tTitans.checked;
      if (tWeather) {
        embersGroup.visible = tWeather.checked;
        cloudGroup.visible = tWeather.checked;
        shaftGroup.visible = tWeather.checked;
        valleyFogGroup.visible = tWeather.checked;
      }
      if (tCities) citiesGroup.visible = tCities.checked;
      if (tMountains) {
        mountainsGroup.visible = tMountains.checked;
        terrainUniforms.uContours.value = tMountains.checked ? 1.0 : 0.0;
        terrainUniforms.uReliefScale.value = tMountains.checked ? 1.0 : 0.22;
      }
      if (tOdm) odmTrailsGroup.visible = tOdm.checked;
      if (tArtillery) artilleryGroup.visible = tArtillery.checked;
    };
    applyLayerStates();

    const onRadarChange = (e) => {
      terrainUniforms.uRadarVis.value = e.target.checked ? 1.0 : 0.0;
    };
    const onTitansChange = (e) => {
      titanSwarms.visible = e.target.checked;
    };
    const onWeatherChange = (e) => {
      embersGroup.visible = e.target.checked;
      cloudGroup.visible = e.target.checked;
      shaftGroup.visible = e.target.checked;
      valleyFogGroup.visible = e.target.checked;
    };
    const onCitiesChange = (e) => {
      citiesGroup.visible = e.target.checked;
    };
    const onMountainsChange = (e) => {
      mountainsGroup.visible = e.target.checked;
      terrainUniforms.uContours.value = e.target.checked ? 1.0 : 0.0;
      gsap.to(terrainUniforms.uReliefScale, { value: e.target.checked ? 1.0 : 0.22, duration: 0.65, ease: 'power2.out' });
    };
    const onOdmChange = (e) => {
      odmTrailsGroup.visible = e.target.checked;
    };
    const onArtilleryChange = (e) => {
      artilleryGroup.visible = e.target.checked;
      if (!e.target.checked) {
        const pos = sparks.geometry.attributes.position.array;
        for (let i = 0; i < sparkCount; i++) pos[i * 3 + 1] = -100;
        sparks.geometry.attributes.position.needsUpdate = true;
      }
    };

    tRadar?.addEventListener('change', onRadarChange);
    tTitans?.addEventListener('change', onTitansChange);
    tWeather?.addEventListener('change', onWeatherChange);
    tCities?.addEventListener('change', onCitiesChange);
    tMountains?.addEventListener('change', onMountainsChange);
    tOdm?.addEventListener('change', onOdmChange);
    tArtillery?.addEventListener('change', onArtilleryChange);

    let isDefcon1 = false;
    const defconBtn = q('defcon-btn');
    const crtOverlay = q('crt-overlay');
    const mainTitle = q('main-title');

    const onDefconClick = () => {
      isDefcon1 = !isDefcon1;
      playSound('defcon');
      const targetVal = isDefcon1 ? 1.0 : 0.0;
      gsap.to(terrainUniforms.uDefcon, { value: targetVal, duration: 0.9 });
      gsap.to(skyUniforms.uDefcon, { value: targetVal, duration: 0.9 });
      if (cinemaPass) gsap.to(cinemaPass.uniforms.uDefcon, { value: targetVal, duration: 0.9 });
      if (isDefcon1) {
        defconBtn.textContent = '[ DEFCON 1 // ACTIVE ]';
        defconBtn.classList.add('active');
        crtOverlay.classList.add('defcon');
        mainTitle.style.color = '#ff2a2a';
        gsap.to(scene.fog.color, { r: 0.14, g: 0.025, b: 0.02, duration: 0.9 });
        gsap.to(bounceLight.color, { r: 0.78, g: 0.24, b: 0.16, duration: 0.9 });
        gsap.to(giProbe, { intensity: 1.05, duration: 0.9 });
        gsap.to(renderer, { toneMappingExposure: 1.10, duration: 0.9 });
        if (bloomPass) gsap.to(bloomPass, { strength: 0.48, duration: 0.8 });
      } else {
        defconBtn.textContent = '[ DEFCON 1 // NORMAL ]';
        defconBtn.classList.remove('active');
        crtOverlay.classList.remove('defcon');
        mainTitle.style.color = '#e2e8f0';
        gsap.to(scene.fog.color, { r: 0.043, g: 0.071, b: 0.11, duration: 0.9 });
        gsap.to(bounceLight.color, { r: 0.553, g: 0.482, b: 0.365, duration: 0.9 });
        gsap.to(giProbe, { intensity: 0.85, duration: 0.9 });
        gsap.to(renderer, { toneMappingExposure: 1.04, duration: 0.9 });
        if (bloomPass) gsap.to(bloomPass, { strength: 0.24, duration: 0.8 });
      }
    };
    defconBtn?.addEventListener('click', onDefconClick);

    // --- MOUSE RAYCAST, RETICLE, HUD DOSSIER ---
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
      reticle.style.setProperty('--rx', `${event.clientX}px`);
      reticle.style.setProperty('--ry', `${event.clientY}px`);
      raycaster.setFromCamera(mouse, camera);
      const intersects = raycaster.intersectObjects(nodeGroup.children, true);
      if (intersects.length > 0) {
        const object = intersects[0].object.parent;
        if (hoveredNode !== object) {
          hoveredNode = object;
          document.body.style.cursor = 'crosshair';
          reticle.classList.add('active');
          playSound('hover');
          gsap.to(hoveredNode.scale, { x: 1.45, y: 1.45, z: 1.45, duration: 0.3, ease: 'back.out(1.7)' });
        }
      } else if (hoveredNode) {
        gsap.to(hoveredNode.scale, { x: 1, y: 1, z: 1, duration: 0.3 });
        hoveredNode = null;
        document.body.style.cursor = 'default';
        reticle.classList.remove('active');
      }
    }

    function focusCamera(targetPos) {
      gsap.to(camera.position, { x: targetPos.x + 36, y: targetPos.y + 42, z: targetPos.z + 58, duration: 1.35, ease: 'power3.inOut' });
      gsap.to(controls.target, { x: targetPos.x, y: targetPos.y - 4, z: targetPos.z, duration: 1.35, ease: 'power3.inOut' });
    }

    function typeWriter(text, element, speed = 15) {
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
      if (data.status.includes('DESTROYED') || data.status.includes('COLLAPSED') || data.status.includes('RUINED') || data.status.includes('ABANDONED')) {
        statusEl.className = 'bg-gray-700 text-white px-2 py-1 text-xs font-bold tracking-widest uppercase';
      } else if (
        data.status.includes('RECOVERED') ||
        data.status.includes('SEALED') ||
        data.status.includes('OPERATIONAL') ||
        data.status.includes('ACTIVE') ||
        data.status.includes('SECURED')
      ) {
        statusEl.className = 'bg-emerald-500 text-black px-2 py-1 text-xs font-bold tracking-widest uppercase';
      } else {
        statusEl.className = 'bg-[var(--radar-red)] text-black px-2 py-1 text-xs font-bold tracking-widest uppercase';
      }
      q('hud-wall').textContent = data.wall;
      q('hud-cas').textContent = data.casualties;
      panel.classList.add('active');
      typeWriter(data.desc, hudDesc);
    }

    function onMouseClick(event) {
      if (event.target.closest('button') || event.target.closest('a') || event.target.closest('input') || event.target.closest('label')) return;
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
            y: selectedNode.position.y + 30,
            z: selectedNode.position.z + 40,
            duration: 1.1,
            ease: 'power3.in',
          });
          gsap.to(controls.target, {
            x: selectedNode.position.x,
            y: selectedNode.position.y,
            z: selectedNode.position.z,
            duration: 1.1,
            ease: 'power3.in',
            onComplete: () => navigate('/marley-map'),
          });
          return;
        }
        openHUD(data);
        focusCamera(selectedNode.position);
      }
    }

    const closePanelBtn = q('close-panel');
    const onClosePanel = () => {
      selectedNode = null;
      q('data-panel').classList.remove('active');
      clearInterval(typeInterval);
      hudDesc.innerHTML = '';
      gsap.to(camera.position, { x: 132, y: 185, z: 325, duration: 1.4, ease: 'power3.inOut' });
      gsap.to(controls.target, { x: 0, y: 6, z: 10, duration: 1.4, ease: 'power3.inOut' });
    };
    closePanelBtn?.addEventListener('click', onClosePanel);

    const focusBtn = q('focus-btn');
    const onFocusClick = () => {
      if (selectedNode) focusCamera(selectedNode.position);
    };
    focusBtn?.addEventListener('click', onFocusClick);

    const onResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
      if (composer) composer.setSize(window.innerWidth, window.innerHeight);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('click', onMouseClick);
    window.addEventListener('resize', onResize, false);

    // --- ZERO-SETSTATE ANIMATION LOOP + ADAPTIVE FPS MONITOR ---
    const clock = new THREE.Clock();
    const tempV = new THREE.Vector3();
    const animDummy = new THREE.Object3D();
    let animId = null;

    let fpsFrames = 0;
    let fpsAccum = 0;
    let lowFpsStreak = 0;
    let hasTriggeredAutoDowngrade = false;

    const placedBoxes = [];
    let frameIndex = 0;

    function updatePlanarReflection() {
      camera.updateMatrixWorld();
      reflectView.set(0, 0, -1).applyQuaternion(camera.quaternion);
      reflectTargetVec.copy(camera.position).add(reflectView);
      reflectTargetVec.y = -reflectTargetVec.y;

      reflectUp.set(0, 1, 0).applyQuaternion(camera.quaternion).reflect(reflectNormal);

      reflectCamera.position.set(camera.position.x, -camera.position.y, camera.position.z);
      reflectCamera.up.copy(reflectUp);
      reflectCamera.lookAt(reflectTargetVec);
      reflectCamera.fov = camera.fov;
      reflectCamera.aspect = camera.aspect;
      reflectCamera.near = camera.near;
      reflectCamera.far = camera.far;
      reflectCamera.updateMatrixWorld();
      reflectCamera.updateProjectionMatrix();

      reflectMatrix.set(
        0.5, 0.0, 0.0, 0.5,
        0.0, 0.5, 0.0, 0.5,
        0.0, 0.0, 0.5, 0.5,
        0.0, 0.0, 0.0, 1.0
      );
      reflectMatrix.multiply(reflectCamera.projectionMatrix);
      reflectMatrix.multiply(reflectCamera.matrixWorldInverse);

      const prevRT = renderer.getRenderTarget();
      const prevShadowAuto = renderer.shadowMap.autoUpdate;
      const prevNodeVis = nodeGroup.visible;
      const prevSwarmVis = titanSwarms.visible;
      const prevOdmVis = odmTrailsGroup.visible;

      renderer.shadowMap.autoUpdate = false;
      oceanMesh.visible = false;
      nodeGroup.visible = false;
      titanSwarms.visible = false;
      odmTrailsGroup.visible = false;
      terrainUniforms.uReflectClip.value = 1.0;

      try {
        renderer.setRenderTarget(reflTarget);
        renderer.clear();
        renderer.render(scene, reflectCamera);
      } finally {
        renderer.setRenderTarget(prevRT);
        renderer.shadowMap.autoUpdate = prevShadowAuto;
        oceanMesh.visible = true;
        nodeGroup.visible = prevNodeVis;
        titanSwarms.visible = prevSwarmVis;
        odmTrailsGroup.visible = prevOdmVis;
        terrainUniforms.uReflectClip.value = 0.0;
      }
    }

    function animate() {
      animId = requestAnimationFrame(animate);
      frameIndex++;
      const delta = Math.min(clock.getDelta(), 0.05);
      const elapsedTime = clock.getElapsedTime();

      if (cloudGroup.visible) {
        for (let i = 0; i < cloudGroup.children.length; i++) {
          const cm = cloudGroup.children[i];
          cm.position.y = cm.userData.baseY + Math.sin(elapsedTime * 0.25 + cm.userData.phase) * 1.4;
        }
      }

      // Adaptive rolling FPS monitor (updates HUD ref directly without React re-renders)
      fpsFrames++;
      fpsAccum += delta;
      if (fpsAccum >= 1.2) {
        const avgFps = Math.round(fpsFrames / fpsAccum);
        if (fpsRef?.current) {
          fpsRef.current.textContent = `${avgFps} FPS`;
        }
        if (elapsedTime > 3.5 && avgFps < 28 && preset.key !== 'LITE' && !hasTriggeredAutoDowngrade) {
          lowFpsStreak++;
          if (lowFpsStreak >= 4) {
            hasTriggeredAutoDowngrade = true;
            const nextTier = preset.key === 'ULTRA' ? 'BALANCED' : 'LITE';
            if (onSwitchTier) onSwitchTier(nextTier, true);
          }
        } else {
          lowFpsStreak = 0;
        }
        fpsFrames = 0;
        fpsAccum = 0;
      }

      if (introFinished && !isUserInteracting && !selectedNode) {
        const rotAng = delta * 0.025;
        const dx = camera.position.x - controls.target.x;
        const dz = camera.position.z - controls.target.z;
        camera.position.x = controls.target.x + dx * Math.cos(rotAng) - dz * Math.sin(rotAng);
        camera.position.z = controls.target.z + dx * Math.sin(rotAng) + dz * Math.cos(rotAng);
      }

      controls.update();

      terrainUniforms.uTime.value = elapsedTime * (isDefcon1 ? 1.8 : 1.0);
      if (cinemaPass) cinemaPass.uniforms.uTime.value = elapsedTime;
      lanternMat.opacity = 0.52 + 0.18 * Math.sin(elapsedTime * 3.1);

      if (artilleryGroup.visible) {
        for (let i = 0; i < cannonCount; i++) {
          const cm = cannonMeta[i];
          animDummy.position.set(cm.x, cm.y, cm.z);
          animDummy.rotation.set(0.08, cm.baseYaw + Math.sin(elapsedTime * 0.45 + cm.phase) * 0.28, 0);
          animDummy.scale.set(1, 1, 1);
          animDummy.updateMatrix();
          cannonInst.setMatrixAt(i, animDummy.matrix);
        }
        cannonInst.instanceMatrix.needsUpdate = true;

        const sPos = sparks.geometry.attributes.position.array;
        for (let i = 0; i < sparkCount; i++) {
          if (sPos[i * 3 + 1] > -50) {
            sPos[i * 3] += sparkVel[i].x;
            sPos[i * 3 + 1] += sparkVel[i].y;
            sPos[i * 3 + 2] += sparkVel[i].z;
            sparkVel[i].y -= 0.06;
            if (sPos[i * 3 + 1] < 0) sPos[i * 3 + 1] = -100;
          }
        }
        sparks.geometry.attributes.position.needsUpdate = true;
      }

      for (let i = 0; i < riverBoats.length; i++) {
        const rb = riverBoats[i];
        rb.z += delta * rb.speed * rb.dir;
        if (rb.z > 224) rb.dir = -1;
        else if (rb.z < -75) rb.dir = 1;
        const bx = getRiverCenterX(rb.z);
        const by = Math.max(0.45, sampleCurrentHeight(bx, rb.z) + 1.55);
        const nx = getRiverCenterX(rb.z + 2.0 * rb.dir);
        rb.mesh.position.set(bx, by + Math.sin(elapsedTime * 2.2 + i) * 0.08, rb.z);
        rb.mesh.rotation.y = Math.atan2(nx - bx, 2.0 * rb.dir);
      }

      for (let i = 0; i < ships.length; i++) {
        const sh = ships[i];
        sh.angle += delta * sh.speed;
        const sx = Math.cos(sh.angle) * sh.orbitR;
        const sz = Math.sin(sh.angle) * sh.orbitR;
        sh.group.position.set(sx, 0.15 + Math.sin(elapsedTime * 1.6 + sh.phase) * 0.35, sz);
        sh.group.rotation.y = -sh.angle;
        sh.group.rotation.z = Math.sin(elapsedTime * 1.4 + sh.phase) * 0.05;
      }

      for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i];
        const shell = node.children[2];
        const pulse = node.children[3];
        shell.rotation.y += 0.014;
        shell.rotation.x += 0.008;
        const pScale = 1 + Math.sin(elapsedTime * 2.4 + i) * 0.22;
        pulse.scale.set(pScale, pScale, 1);
      }

      if (titanSwarms.visible) {
        for (let s = 0; s < titanSwarmsList.length; s++) {
          const swarm = titanSwarmsList[s];
          const spd = isDefcon1 ? swarm.speed * 1.9 : swarm.speed;
          swarm.group.position.z -= spd;
          if (swarm.group.position.z < -12) swarm.group.position.z = 14;
          const ringS = 1 + Math.sin(elapsedTime * 3.5 + s * 1.4) * 0.45;
          swarm.detectorRing.scale.set(ringS, ringS, 1);
        }
      }

      if (odmTrailsGroup.visible) {
        for (let i = 0; i < odmOrbs.length; i++) {
          const trail = odmOrbs[i];
          trail.progress += trail.speed;
          if (trail.progress > 1) trail.progress = 0;
          trail.orb.position.copy(trail.curve.getPointAt(trail.progress));
        }
      }

      // Collision-aware, distance-faded CSS projection for labels
      const camDistCenter = camera.position.length();
      const citiesChecked = !tCities || tCities.checked;
      placedBoxes.length = 0;

      for (let i = 0; i < mapLabels.length; i++) {
        const label = mapLabels[i];
        tempV.copy(label.pos).project(camera);

        let show = tempV.z <= 1 && tempV.z >= -1;
        const sx = (tempV.x * 0.5 + 0.5) * window.innerWidth;
        let sy = (tempV.y * -0.5 + 0.5) * window.innerHeight;

        if (show && (sx < -60 || sx > window.innerWidth + 60 || sy < 40 || sy > window.innerHeight - 30)) {
          show = false;
        }

        const labelDist = camera.position.distanceTo(label.pos);
        if (show && label.tier === 'secondary') {
          if (!citiesChecked || (labelDist > 340 && camDistCenter > 310)) {
            show = false;
          }
        }

        // Screen-space collision decluttering: push overlapping primary/wall labels apart vertically, hide crowded secondary labels
        if (show) {
          const hw = label.approxW * 0.5;
          const hh = 11;
          for (let j = 0; j < placedBoxes.length; j++) {
            const box = placedBoxes[j];
            if (Math.abs(sx - box.x) < hw + box.hw && Math.abs(sy - box.y) < hh + box.hh) {
              if (label.tier === 'secondary') {
                show = false;
                break;
              }
              sy = box.y + (sy >= box.y ? 22 : -22);
            }
          }
          if (show) placedBoxes.push({ x: sx, y: sy, hw, hh });
        }

        if (!show) {
          if (label.lastOpacity !== 0) {
            label.el.style.opacity = '0';
            label.lastOpacity = 0;
          }
        } else {
          const targetOp = label.tier === 'secondary' ? Math.max(0.35, Math.min(0.95, 1 - (labelDist - 190) / 170)) : 0.92;
          const roundOp = Number(targetOp.toFixed(2));
          const scale = label.tier === 'secondary' ? 0.92 : 1.0;
          label.el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%) scale(${scale})`;
          if (label.lastOpacity !== roundOp) {
            label.el.style.opacity = String(roundOp);
            label.lastOpacity = roundOp;
          }
        }
      }

      if (preset.key !== 'LITE' || frameIndex % 2 === 0) {
        updatePlanarReflection();
      }
      if (composer) composer.render();
      else renderer.render(scene, camera);
    }
    animate();

    return () => {
      disposed = true;
      worker.terminate();
      if (animId) cancelAnimationFrame(animId);
      chunkRafIds.forEach((id) => cancelAnimationFrame(id));
      intervals.forEach((id) => clearInterval(id));

      gsap.killTweensOf(camera.position);
      gsap.killTweensOf(controls.target);
      gsap.killTweensOf(scene.fog.color);
      gsap.killTweensOf(bounceLight.color);
      gsap.killTweensOf(giProbe);
      gsap.killTweensOf(renderer);
      gsap.killTweensOf(terrainUniforms.uDefcon);
      gsap.killTweensOf(terrainUniforms.uReliefScale);
      gsap.killTweensOf(skyUniforms.uDefcon);
      if (cinemaPass) gsap.killTweensOf(cinemaPass.uniforms.uDefcon);
      if (bloomPass) gsap.killTweensOf(bloomPass);

      tRadar?.removeEventListener('change', onRadarChange);
      tTitans?.removeEventListener('change', onTitansChange);
      tWeather?.removeEventListener('change', onWeatherChange);
      tCities?.removeEventListener('change', onCitiesChange);
      tMountains?.removeEventListener('change', onMountainsChange);
      tOdm?.removeEventListener('change', onOdmChange);
      tArtillery?.removeEventListener('change', onArtilleryChange);

      defconBtn?.removeEventListener('click', onDefconClick);
      closePanelBtn?.removeEventListener('click', onClosePanel);
      focusBtn?.removeEventListener('click', onFocusClick);
      controls.removeEventListener('start', onCtrlStart);
      controls.removeEventListener('end', onCtrlEnd);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('click', onMouseClick);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      document.body.style.cursor = 'default';
      labelsContainer.innerHTML = '';

      if (riverMesh) riverMesh.geometry.dispose();
      if (quayMesh) quayMesh.geometry.dispose();
      terrainMesh.geometry.dispose();
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
      disposableTexs.forEach((t) => t.dispose());
      disposableRTs.forEach((rt) => rt.dispose());
      if (composer) {
        composer.renderTarget1?.dispose();
        composer.renderTarget2?.dispose();
        bloomPass?.dispose?.();
      }
      controls.dispose();
      if (renderer.domElement && renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      renderer.dispose();
      if (audioRef.current) {
        audioRef.current.close().catch(() => {});
        audioRef.current = null;
      }
    };
  }, [rootRef, navigate, qualityTier, resetKey, onSwitchTier, fpsRef, onWorkerReady]);

  return (
    <>
      <div id="map-container" ref={containerRef} />
      {booting && (
        <div className="paradis-boot-banner">
          <span className="paradis-boot-dot" />
          <span>INITIALIZING ORBITAL TELEMETRY // ERODING TOPOGRAPHY...</span>
        </div>
      )}
      {contextLost && (
        <div className="paradis-recovery-overlay interactive">
          <div className="paradis-recovery-card tactical-glass">
            <p className="text-[10px] tracking-[0.35em] text-amber-400 mb-2">&gt; WEBGL CONTEXT LOST</p>
            <h2 className="text-xl font-bold tracking-wider text-white mb-2">GPU TELEMETRY SUSPENDED</h2>
            <p className="text-xs text-slate-300 mb-4 leading-relaxed">
              Graphics memory reset by browser. Switch to LITE quality or retry telemetry feed.
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onSwitchTier && onSwitchTier('LITE', false)}
                className="border border-sky-400 text-sky-300 px-3 py-1.5 text-xs tracking-widest hover:bg-sky-400 hover:text-black transition cursor-pointer"
              >
                [ SWITCH TO LITE MODE ]
              </button>
              <button
                type="button"
                onClick={() => onSwitchTier && onSwitchTier(qualityTier, false, true)}
                className="border border-red-500 text-red-400 px-3 py-1.5 text-xs tracking-widest hover:bg-red-500 hover:text-black transition cursor-pointer"
              >
                [ RETRY TELEMETRY ]
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
