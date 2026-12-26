// Reusable Blender-grade Terrain Splatting, Tile Color Variation, Alpha Masking,
// Displacement Mapping, Building Facade Atlas, and Terrain-Projected Decals (Three.js r128 safe).

import * as THREE from 'three';

function hash2(ix, iy) {
  const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function tileNoise(x, y, period) {
  const px = ((x % period) + period) % period;
  const py = ((y % period) + period) % period;
  const x0 = Math.floor(px);
  const y0 = Math.floor(py);
  const x1 = (x0 + 1) % period;
  const y1 = (y0 + 1) % period;
  const fx = px - x0;
  const fy = py - y0;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(x0, y0);
  const b = hash2(x1, y0);
  const c = hash2(x0, y1);
  const d = hash2(x1, y1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uz(uy);
}
function uz(t) { return t; }

function tileFbm(u, v, basePeriod = 8, octaves = 4) {
  let sum = 0;
  let amp = 0.5;
  let p = basePeriod;
  for (let i = 0; i < octaves; i++) {
    sum += amp * tileNoise(u * p, v * p, p);
    p *= 2;
    amp *= 0.5;
  }
  return sum;
}

function makeRepeatDataTex(arr, size, repeat = 1, maxAniso = 4, isColor = true) {
  const tex = new THREE.DataTexture(arr, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = maxAniso;
  if (isColor) tex.encoding = THREE.sRGBEncoding;
  tex.needsUpdate = true;
  return tex;
}

export function createSplatTextureBundle(size = 256, maxAniso = 4) {
  const s = Math.min(256, Math.max(128, size));
  const len = s * s * 4;

  // 1. Tileable Displacement Map (ripples + ridges + mineral grain)
  const dispArr = new Uint8Array(len);
  // 2. Sand & Desert Grain Detail Tile (RGB detail + height in A for height-blended alpha splatting)
  const sandArr = new Uint8Array(len);
  // 3. Grass & Scrub Tufts Detail Tile
  const grassArr = new Uint8Array(len);
  // 4. Stratified Cliff Rock & Granite Tile
  const rockArr = new Uint8Array(len);
  // 5. Cobblestone / Urban Paving Detail Tile
  const urbanArr = new Uint8Array(len);

  for (let y = 0; y < s; y++) {
    const v = y / s;
    for (let x = 0; x < s; x++) {
      const u = x / s;
      const o = (y * s + x) * 4;

      const f1 = tileFbm(u, v, 8, 4);
      const speck = hash2(x * 1.13 + 7, y * 1.71 + 19);
      const ripple = Math.sin((u * 14 + f1 * 2.1) * Math.PI * 2) * 0.5 + 0.5;

      // Displacement height (neutral around 0.5 -> subtle micro-carving)
      const dh = Math.max(0, Math.min(1, f1 * 0.62 + ripple * 0.22 + speck * 0.16));
      const dByte = Math.round(dh * 255);
      dispArr[o] = dispArr[o + 1] = dispArr[o + 2] = dByte;
      dispArr[o + 3] = 255;

      // Sand tile: warm grainy mineral variation + subtle wind ripple
      const sg = 0.72 + ripple * 0.16 + speck * 0.22 + (f1 - 0.5) * 0.18;
      sandArr[o] = Math.round(Math.min(255, Math.max(0, sg * 238)));
      sandArr[o + 1] = Math.round(Math.min(255, Math.max(0, sg * 218)));
      sandArr[o + 2] = Math.round(Math.min(255, Math.max(0, sg * 182)));
      sandArr[o + 3] = Math.round(Math.max(0, Math.min(1, 0.35 + ripple * 0.4 + speck * 0.25)) * 255);

      // Grass tile: clumped organic blades & mossy dark specks
      const tuft = tileNoise(u * 28, v * 28, 28) * 0.5 + tileNoise(u * 56, v * 56, 56) * 0.5;
      const gg = 0.66 + tuft * 0.36 + (speck - 0.5) * 0.18;
      grassArr[o] = Math.round(Math.min(255, Math.max(0, gg * 195)));
      grassArr[o + 1] = Math.round(Math.min(255, Math.max(0, gg * 236)));
      grassArr[o + 2] = Math.round(Math.min(255, Math.max(0, gg * 170)));
      grassArr[o + 3] = Math.round(Math.max(0, Math.min(1, 0.25 + tuft * 0.75)) * 255);

      // Rock tile: horizontal fractured strata + crisp slate grain
      const strata = Math.sin((v * 18 + f1 * 2.4) * Math.PI * 2) * 0.5 + 0.5;
      const crack = Math.abs(tileNoise(u * 14, v * 22, 22) * 2 - 1);
      const rg = 0.62 + strata * 0.26 + crack * 0.18 + (speck - 0.5) * 0.12;
      rockArr[o] = Math.round(Math.min(255, Math.max(0, rg * 218)));
      rockArr[o + 1] = Math.round(Math.min(255, Math.max(0, rg * 212)));
      rockArr[o + 2] = Math.round(Math.min(255, Math.max(0, rg * 204)));
      rockArr[o + 3] = Math.round(Math.max(0, Math.min(1, 0.3 + strata * 0.4 + crack * 0.3)) * 255);

      // Urban cobblestone tile: interlocking stone pavers with dark mortar seams
      const row = Math.floor(v * 20);
      const uCob = ((u * 16 + (row % 2) * 0.5) % 1 + 1) % 1;
      const vCob = ((v * 20) % 1 + 1) % 1;
      const isJoint = uCob < 0.11 || vCob < 0.12;
      const stoneShade = 0.72 + hash2(Math.floor(u * 16 + (row % 2) * 0.5), row) * 0.28;
      const ug = isJoint ? 0.48 : stoneShade * 1.05;
      urbanArr[o] = Math.round(Math.min(255, Math.max(0, ug * 222)));
      urbanArr[o + 1] = Math.round(Math.min(255, Math.max(0, ug * 216)));
      urbanArr[o + 2] = Math.round(Math.min(255, Math.max(0, ug * 202)));
      urbanArr[o + 3] = isJoint ? 60 : 225;
    }
  }

  const terrainDispMap = makeRepeatDataTex(dispArr, s, 12, maxAniso, false);
  const texSand = makeRepeatDataTex(sandArr, s, 1, maxAniso, true);
  const texGrass = makeRepeatDataTex(grassArr, s, 1, maxAniso, true);
  const texRock = makeRepeatDataTex(rockArr, s, 1, maxAniso, true);
  const texUrban = makeRepeatDataTex(urbanArr, s, 1, maxAniso, true);

  // 6. European Building Facade Atlas (windows, shutters, cornice ledges, ground-floor arches)
  const fCvs = document.createElement('canvas');
  fCvs.width = 256;
  fCvs.height = 256;
  const fCtx = fCvs.getContext('2d');
  fCtx.fillStyle = '#ddd7cb';
  fCtx.fillRect(0, 0, 256, 256);
  // Subtle plaster weathering noise
  for (let i = 0; i < 650; i++) {
    const px = hash2(i, 3) * 256;
    const py = hash2(i, 11) * 256;
    fCtx.fillStyle = i % 2 === 0 ? 'rgba(90,72,54,0.08)' : 'rgba(255,250,240,0.09)';
    fCtx.fillRect(px, py, 6 + hash2(i, 7) * 14, 3 + hash2(i, 13) * 8);
  }
  // Horizontal masonry floor cornices
  const floors = 4;
  for (let fl = 0; fl < floors; fl++) {
    const yTop = fl * 64;
    fCtx.fillStyle = 'rgba(72,60,48,0.34)';
    fCtx.fillRect(0, yTop + 56, 256, 4);
    fCtx.fillStyle = 'rgba(248,244,234,0.5)';
    fCtx.fillRect(0, yTop + 60, 256, 4);
    for (let w = 0; w < 4; w++) {
      const wx = w * 64 + 14;
      const wy = yTop + (fl === 3 ? 14 : 16);
      const ww = 34;
      const wh = fl === 3 ? 42 : 30;
      // Dark window recess + frame + shutters
      fCtx.fillStyle = '#5c5247';
      fCtx.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);
      fCtx.fillStyle = fl === 3 ? '#2c221b' : '#26333e';
      fCtx.fillRect(wx, wy, ww, wh);
      // Warm glass reflection highlight on upper windows
      if (fl < 3) {
        fCtx.fillStyle = 'rgba(195,215,230,0.28)';
        fCtx.fillRect(wx + 2, wy + 2, ww - 4, 10);
        // Cross mullions
        fCtx.fillStyle = '#c8bfb0';
        fCtx.fillRect(wx + ww * 0.5 - 1, wy, 2, wh);
        fCtx.fillRect(wx, wy + wh * 0.5 - 1, ww, 2);
      } else {
        // Arched wooden storefront / door recess
        fCtx.fillStyle = '#473322';
        fCtx.fillRect(wx + 6, wy + 12, ww - 12, wh - 12);
      }
    }
  }
  const facadeMap = new THREE.CanvasTexture(fCvs);
  facadeMap.wrapS = facadeMap.wrapT = THREE.RepeatWrapping;
  facadeMap.anisotropy = maxAniso;
  facadeMap.encoding = THREE.sRGBEncoding;

  // 7. Alpha-Cutout Foliage Canopy Card (RGBA leaf clusters for alphaTest: 0.45)
  const leafCvs = document.createElement('canvas');
  leafCvs.width = 128;
  leafCvs.height = 128;
  const lCtx = leafCvs.getContext('2d');
  lCtx.clearRect(0, 0, 128, 128);
  for (let i = 0; i < 42; i++) {
    const ang = hash2(i, 5) * Math.PI * 2;
    const rad = Math.sqrt(hash2(i, 9)) * 42;
    const lx = 64 + Math.cos(ang) * rad;
    const ly = 64 + Math.sin(ang) * rad;
    const r = 10 + hash2(i, 15) * 12;
    const g = 74 + Math.round(hash2(i, 21) * 48);
    lCtx.fillStyle = `rgb(${Math.round(g * 0.72)}, ${g}, ${Math.round(g * 0.48)})`;
    lCtx.beginPath();
    lCtx.ellipse(lx, ly, r * 1.15, r * 0.78, ang, 0, Math.PI * 2);
    lCtx.fill();
  }
  const foliageTex = new THREE.CanvasTexture(leafCvs);
  foliageTex.encoding = THREE.sRGBEncoding;

  // 8. Alpha-Masked Barbed Wire / Steel Lattice Texture
  const wCvs = document.createElement('canvas');
  wCvs.width = 128;
  wCvs.height = 64;
  const wCtx = wCvs.getContext('2d');
  wCtx.clearRect(0, 0, 128, 64);
  wCtx.strokeStyle = 'rgba(130, 128, 122, 0.92)';
  wCtx.lineWidth = 2.5;
  for (let x = 0; x < 128; x += 24) {
    wCtx.beginPath();
    wCtx.ellipse(x + 12, 34, 14, 22, 0.2, 0, Math.PI * 2);
    wCtx.stroke();
    wCtx.beginPath();
    wCtx.moveTo(x + 4, 14);
    wCtx.lineTo(x + 18, 52);
    wCtx.stroke();
  }
  const wireAlphaTex = new THREE.CanvasTexture(wCvs);
  wireAlphaTex.wrapS = THREE.RepeatWrapping;
  wireAlphaTex.wrapT = THREE.ClampToEdgeWrapping;
  wireAlphaTex.repeat.set(6, 1);

  // 9. Projected Decal RGBA Textures
  // A) Blast Crater Scorch Ring Decal
  const scCvs = document.createElement('canvas');
  scCvs.width = 128;
  scCvs.height = 128;
  const scCtx = scCvs.getContext('2d');
  const scGrad = scCtx.createRadialGradient(64, 64, 4, 64, 64, 60);
  scGrad.addColorStop(0.0, 'rgba(18, 14, 10, 0.88)');
  scGrad.addColorStop(0.45, 'rgba(42, 30, 18, 0.62)');
  scGrad.addColorStop(0.76, 'rgba(68, 48, 28, 0.24)');
  scGrad.addColorStop(1.0, 'rgba(68, 48, 28, 0.0)');
  scCtx.fillStyle = scGrad;
  scCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 + hash2(i, 4) * 0.2;
    const len = 34 + hash2(i, 8) * 26;
    scCtx.strokeStyle = 'rgba(28, 20, 12, 0.42)';
    scCtx.lineWidth = 2 + hash2(i, 12) * 3;
    scCtx.beginPath();
    scCtx.moveTo(64 + Math.cos(a) * 14, 64 + Math.sin(a) * 14);
    scCtx.lineTo(64 + Math.cos(a) * len, 64 + Math.sin(a) * len);
    scCtx.stroke();
  }
  const decalScorchTex = new THREE.CanvasTexture(scCvs);
  decalScorchTex.encoding = THREE.sRGBEncoding;

  // B) Cartographic War Table Compass Rose Decal
  const cpCvs = document.createElement('canvas');
  cpCvs.width = 256;
  cpCvs.height = 256;
  const cpCtx = cpCvs.getContext('2d');
  cpCtx.clearRect(0, 0, 256, 256);
  cpCtx.strokeStyle = 'rgba(198, 172, 118, 0.52)';
  cpCtx.lineWidth = 2.5;
  cpCtx.beginPath();
  cpCtx.arc(128, 128, 108, 0, Math.PI * 2);
  cpCtx.stroke();
  cpCtx.beginPath();
  cpCtx.arc(128, 128, 86, 0, Math.PI * 2);
  cpCtx.stroke();
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    cpCtx.beginPath();
    cpCtx.moveTo(128 + Math.cos(a) * (i % 3 === 0 ? 78 : 84), 128 + Math.sin(a) * (i % 3 === 0 ? 78 : 84));
    cpCtx.lineTo(128 + Math.cos(a) * 96, 128 + Math.sin(a) * 96);
    cpCtx.stroke();
  }
  cpCtx.fillStyle = 'rgba(205, 178, 122, 0.62)';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const tip = i % 2 === 0 ? 96 : 64;
    cpCtx.beginPath();
    cpCtx.moveTo(128 + Math.cos(a) * tip, 128 + Math.sin(a) * tip);
    cpCtx.lineTo(128 + Math.cos(a + 0.18) * 18, 128 + Math.sin(a + 0.18) * 18);
    cpCtx.lineTo(128 + Math.cos(a - 0.18) * 18, 128 + Math.sin(a - 0.18) * 18);
    cpCtx.closePath();
    cpCtx.fill();
  }
  const decalCompassTex = new THREE.CanvasTexture(cpCvs);
  decalCompassTex.encoding = THREE.sRGBEncoding;

  // C) Classical Radial Stone Plaza Mosaic Decal (Tybur Plaza arena floor)
  const moCvs = document.createElement('canvas');
  moCvs.width = 256;
  moCvs.height = 256;
  const moCtx = moCvs.getContext('2d');
  moCtx.clearRect(0, 0, 256, 256);
  moCtx.strokeStyle = 'rgba(92, 72, 48, 0.45)';
  moCtx.lineWidth = 4;
  [38, 72, 108].forEach((rad) => {
    moCtx.beginPath();
    moCtx.arc(128, 128, rad, 0, Math.PI * 2);
    moCtx.stroke();
  });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    moCtx.beginPath();
    moCtx.moveTo(128 + Math.cos(a) * 38, 128 + Math.sin(a) * 38);
    moCtx.lineTo(128 + Math.cos(a) * 108, 128 + Math.sin(a) * 108);
    moCtx.stroke();
  }
  const decalMosaicTex = new THREE.CanvasTexture(moCvs);
  decalMosaicTex.encoding = THREE.sRGBEncoding;

  // D) Dockside Oil / Grime / Mud Wear Decal
  const stCvs = document.createElement('canvas');
  stCvs.width = 128;
  stCvs.height = 128;
  const stCtx = stCvs.getContext('2d');
  const stGrad = stCtx.createRadialGradient(64, 64, 8, 64, 64, 60);
  stGrad.addColorStop(0.0, 'rgba(32, 26, 20, 0.56)');
  stGrad.addColorStop(0.6, 'rgba(48, 38, 28, 0.25)');
  stGrad.addColorStop(1.0, 'rgba(48, 38, 28, 0.0)');
  stCtx.fillStyle = stGrad;
  stCtx.fillRect(0, 0, 128, 128);
  const decalStainTex = new THREE.CanvasTexture(stCvs);
  decalStainTex.encoding = THREE.sRGBEncoding;

  return {
    terrainDispMap,
    texSand,
    texGrass,
    texRock,
    texUrban,
    facadeMap,
    foliageTex,
    wireAlphaTex,
    decalScorchTex,
    decalCompassTex,
    decalMosaicTex,
    decalStainTex,
  };
}

// Helper creating an RGBA DataTexture splat map from worker-transferred Uint8Array buffer
export function buildSplatDataTexture(cols, rows, splatData) {
  const tex = new THREE.DataTexture(splatData, cols, rows, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// Upgrades MeshStandardMaterial with multi-layer RGBA Texture Splatting, Alpha Height Blending,
// Rotated Dual-Scale Anti-Tiling, Per-Tile Color Variation, and Real Displacement Mapping (r128 safe).
export function createSplatTerrainMaterial({
  splatBundle,
  splatMapTex,
  normalMap,
  roughnessMap,
  aoMap,
  displacementScale = 0.28,
  normalScale = 1.45,
  tileScale = 16.0,
  splatStrength = 0.82,
  trackMat,
}) {
  const splatUniformRef = { value: splatMapTex };
  const mat = trackMat(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      normalMap,
      normalScale: new THREE.Vector2(normalScale, normalScale),
      roughnessMap,
      aoMap,
      aoMapIntensity: 0.50,
      displacementMap: splatBundle.terrainDispMap,
      displacementScale,
      displacementBias: -displacementScale * 0.5,
      roughness: 0.94,
      metalness: 0.0,
      envMapIntensity: 0.24,
    })
  );
  mat.userData.splatUniformRef = splatUniformRef;

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSplatMap = splatUniformRef;
    shader.uniforms.uTexSand = { value: splatBundle.texSand };
    shader.uniforms.uTexGrass = { value: splatBundle.texGrass };
    shader.uniforms.uTexRock = { value: splatBundle.texRock };
    shader.uniforms.uTexUrban = { value: splatBundle.texUrban };
    shader.uniforms.uTileScale = { value: tileScale };
    shader.uniforms.uSplatStrength = { value: splatStrength };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec2 vSplatUv;
        varying vec3 vSplatWp;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vSplatUv = uv;
        vSplatWp = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uSplatMap;
        uniform sampler2D uTexSand;
        uniform sampler2D uTexGrass;
        uniform sampler2D uTexRock;
        uniform sampler2D uTexUrban;
        uniform float uTileScale;
        uniform float uSplatStrength;
        varying vec2 vSplatUv;
        varying vec3 vSplatWp;
        float spHash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        vec2 rot2(vec2 p, float a) {
          float c = cos(a), s = sin(a);
          return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
        }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec4 spW = texture2D(uSplatMap, vSplatUv);
        vec2 baseUv = vSplatWp.xz * (uTileScale * 0.012);
        vec2 altUv = rot2(baseUv * 0.53 + vec2(0.37, 0.71), 0.785398);

        // Dual-scale anti-tiling sample + per-tile world-space color variation jitter
        float tileId = spHash(floor(baseUv * 0.5));
        float tileVar = 0.90 + tileId * 0.22;

        vec4 sA = mix(texture2D(uTexSand, baseUv), texture2D(uTexSand, altUv), 0.36);
        vec4 gA = mix(texture2D(uTexGrass, baseUv), texture2D(uTexGrass, altUv), 0.38);
        vec4 rA = mix(texture2D(uTexRock, baseUv), texture2D(uTexRock, altUv), 0.35);
        vec4 uA = mix(texture2D(uTexUrban, baseUv * 1.15), texture2D(uTexUrban, altUv * 0.9), 0.22);

        // Height-modulated alpha splatting so textures blend organically across edges
        float hS = spW.r * (0.4 + sA.a);
        float hG = spW.g * (0.4 + gA.a);
        float hR = spW.b * (0.4 + rA.a);
        float hU = spW.a * (0.4 + uA.a);
        float hMax = max(max(hS, hG), max(hR, hU)) - 0.26;

        vec4 blendW = max(vec4(hS, hG, hR, hU) - vec4(hMax), vec4(0.0));
        float bSum = blendW.x + blendW.y + blendW.z + blendW.w;
        vec3 splatCol = bSum > 0.001
          ? (sA.rgb * blendW.x + gA.rgb * blendW.y + rA.rgb * blendW.z + uA.rgb * blendW.w) / bSum
          : vec3(1.0);

        // Normalize texture energy near 1.0 so macro linear vertex colors remain calibrated
        vec3 detailMul = clamp(splatCol * 1.24 * tileVar, vec3(0.55), vec3(1.42));
        diffuseColor.rgb *= mix(vec3(1.0), detailMul, uSplatStrength);`
      );
  };

  mat.customProgramCacheKey = () => `marley-splat-${tileScale.toFixed(1)}-${splatStrength.toFixed(2)}`;
  return mat;
}

// Projects a decal quad tightly onto terrain heights with polygonOffset so zero z-fighting
export function createProjectedDecal({
  x,
  z,
  width,
  depth,
  rotY = 0,
  tex,
  sampleHeight,
  yOffset = 0.14,
  opacity = 0.85,
  tint = 0xffffff,
  segs = 6,
  trackGeo,
  trackMat,
}) {
  const geo = trackGeo(new THREE.PlaneGeometry(width, depth, segs, segs));
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i);
    const lz = pos.getZ(i);
    const wx = x + lx * c + lz * s;
    const wz = z - lx * s + lz * c;
    const wy = sampleHeight(wx, wz) + yOffset;
    pos.setXYZ(i, wx, wy, wz);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();

  const mat = trackMat(
    new THREE.MeshBasicMaterial({
      map: tex,
      color: tint,
      transparent: true,
      opacity,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      side: THREE.DoubleSide,
    })
  );
  return new THREE.Mesh(geo, mat);
}

// Crossed 3-plane botanical alpha-cutout canopy geometry for natural leafy trees
export function createAlphaFoliageGeo(size = 1.6, trackGeo) {
  const planes = [];
  for (let i = 0; i < 3; i++) {
    const p = new THREE.PlaneGeometry(size, size);
    p.rotateY((i / 3) * Math.PI);
    planes.push(p);
  }
  const posCount = planes.length * 4;
  const idxCount = planes.length * 6;
  const positions = new Float32Array(posCount * 3);
  const normals = new Float32Array(posCount * 3);
  const uvs = new Float32Array(posCount * 2);
  const indices = new Uint16Array(idxCount);

  planes.forEach((pl, pi) => {
    positions.set(pl.attributes.position.array, pi * 12);
    normals.set(pl.attributes.normal.array, pi * 12);
    uvs.set(pl.attributes.uv.array, pi * 8);
    const idx = pl.index.array;
    for (let k = 0; k < 6; k++) indices[pi * 6 + k] = idx[k] + pi * 4;
    pl.dispose();
  });

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  merged.translate(0, size * 0.46, 0);
  return trackGeo ? trackGeo(merged) : merged;
}

// True extruded pitched gabled European roof geometry with overhanging eaves
export function createGableRoofGeo(trackGeo) {
  const shape = new THREE.Shape();
  shape.moveTo(-0.56, 0);
  shape.lineTo(0.56, 0);
  shape.lineTo(0, 0.56);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.08,
    bevelEnabled: true,
    bevelSize: 0.02,
    bevelThickness: 0.02,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -0.54);
  if (geo.attributes.uv && !geo.attributes.uv2) {
    geo.setAttribute('uv2', geo.attributes.uv);
  }
  geo.computeVertexNormals();
  return trackGeo ? trackGeo(geo) : geo;
}
