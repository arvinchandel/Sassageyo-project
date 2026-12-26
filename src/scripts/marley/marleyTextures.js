// Lightweight procedural 512x512 CanvasTexture & DataTexture PBR maps for Marley Diorama:
// procedural noise heightfields -> Sobel tangent-space normal maps, calibrated roughness maps,
// micro-occlusion aoMap, masonry walls, scalloped roofs, and brushed metallic brass.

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
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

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

function buildNormalAndRoughnessFromHeight(heightBuf, size, strength, roughMin, roughMax, repeat = 1, maxAniso = 4) {
  const normArr = new Uint8Array(size * size * 4);
  const roughArr = new Uint8Array(size * size * 4);
  const hAt = (x, y) => {
    const cx = ((x % size) + size) % size;
    const cy = ((y % size) + size) % size;
    return heightBuf[cy * size + cx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const l = hAt(x - 1, y);
      const r = hAt(x + 1, y);
      const u = hAt(x, y - 1);
      const d = hAt(x, y + 1);
      const dx = (l - r) * strength;
      const dy = (u - d) * strength;
      const inv = 1 / Math.hypot(dx, dy, 1);
      const o = (y * size + x) * 4;
      normArr[o] = Math.round((dx * inv * 0.5 + 0.5) * 255);
      normArr[o + 1] = Math.round((dy * inv * 0.5 + 0.5) * 255);
      normArr[o + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      normArr[o + 3] = 255;

      const hVal = heightBuf[y * size + x];
      const rv = Math.round((roughMin + (1.0 - hVal) * (roughMax - roughMin)) * 255);
      roughArr[o] = rv;
      roughArr[o + 1] = rv;
      roughArr[o + 2] = rv;
      roughArr[o + 3] = 255;
    }
  }

  const normalMap = new THREE.DataTexture(normArr, size, size, THREE.RGBAFormat);
  normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(repeat, repeat);
  normalMap.anisotropy = maxAniso;
  normalMap.needsUpdate = true;

  const roughnessMap = new THREE.DataTexture(roughArr, size, size, THREE.RGBAFormat);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(repeat, repeat);
  roughnessMap.anisotropy = maxAniso;
  roughnessMap.needsUpdate = true;

  return { normalMap, roughnessMap };
}

export function createMarleyWarTableTextures(size = 512, maxAniso = 4) {
  const texSize = Math.min(512, size);

  // 1. War-Table & Diorama Grainy Sand / Earth / Plaster Normal, Roughness & Micro-AO Maps
  const plasterH = new Float32Array(texSize * texSize);
  const aoArr = new Uint8Array(texSize * texSize * 4);
  for (let y = 0; y < texSize; y++) {
    const v = y / texSize;
    for (let x = 0; x < texSize; x++) {
      const u = x / texSize;
      const macro = tileFbm(u, v, 8, 4);
      const midGrain = tileNoise(u * 48, v * 48, 48) * 0.24;
      const sandSpeckle = hash2(x * 1.13 + 17, y * 1.37 + 31) * 0.26;
      const ripple = Math.sin((u * 18 + macro * 1.8) * Math.PI * 2) * 0.08;
      const h = Math.max(0, Math.min(1, macro * 0.44 + midGrain + sandSpeckle + ripple));
      plasterH[y * texSize + x] = h;

      // Subtle crevice AO matching sand grain troughs + gentle diorama edge vignette
      const edgeX = Math.min(u, 1 - u);
      const edgeY = Math.min(v, 1 - v);
      const edgeRim = Math.min(1, Math.min(edgeX, edgeY) / 0.06);
      const ao = Math.round((0.72 + h * 0.28) * (0.86 + edgeRim * 0.14) * 255);
      const o = (y * texSize + x) * 4;
      aoArr[o] = ao;
      aoArr[o + 1] = ao;
      aoArr[o + 2] = ao;
      aoArr[o + 3] = 255;
    }
  }
  const { normalMap: terrainNormalMap, roughnessMap: terrainRoughnessMap } = buildNormalAndRoughnessFromHeight(
    plasterH,
    texSize,
    4.1,
    0.84,
    0.98,
    18,
    maxAniso
  );
  const terrainAOMap = new THREE.DataTexture(aoArr, texSize, texSize, THREE.RGBAFormat);
  terrainAOMap.wrapS = terrainAOMap.wrapT = THREE.ClampToEdgeWrapping;
  terrainAOMap.needsUpdate = true;

  // 2. Architectural Limestone Masonry & Mortar Normal/Roughness/AO Maps (Forts, Cities & Slab Walls)
  const masonSize = Math.min(256, texSize);
  const masonH = new Float32Array(masonSize * masonSize);
  const mCvs = document.createElement('canvas');
  mCvs.width = masonSize;
  mCvs.height = masonSize;
  const mCtx = mCvs.getContext('2d');
  mCtx.fillStyle = '#ddd8cf';
  mCtx.fillRect(0, 0, masonSize, masonSize);
  const rows = 12;
  const cols = 6;
  const bh = masonSize / rows;
  const bw = masonSize / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (bw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const shade = 205 + Math.round((hash2(c + 17, r + 31) - 0.5) * 30);
      mCtx.fillStyle = `rgb(${shade},${shade - 3},${shade - 8})`;
      mCtx.fillRect(c * bw + off + 1, r * bh + 1, bw - 2, bh - 2);
    }
  }
  const mData = mCtx.getImageData(0, 0, masonSize, masonSize).data;
  const mAoArr = new Uint8Array(masonSize * masonSize * 4);
  for (let i = 0; i < masonSize * masonSize; i++) {
    const y = Math.floor(i / masonSize);
    const x = i % masonSize;
    const isMortar = y % Math.round(bh) < 2 || (x + ((Math.floor(y / bh) % 2) * Math.round(bw * 0.5))) % Math.round(bw) < 2;
    const lum = mData[i * 4] / 255;
    const h = Math.max(0, Math.min(1, isMortar ? 0.22 : lum * 0.85 + tileNoise(x * 0.2, y * 0.2, masonSize) * 0.12));
    masonH[i] = h;
    const ao = Math.round((isMortar ? 0.62 : 0.96) * 255);
    mAoArr[i * 4] = ao;
    mAoArr[i * 4 + 1] = ao;
    mAoArr[i * 4 + 2] = ao;
    mAoArr[i * 4 + 3] = 255;
  }
  const { normalMap: masonryNormalMap, roughnessMap: masonryRoughnessMap } = buildNormalAndRoughnessFromHeight(
    masonH,
    masonSize,
    2.8,
    0.72,
    0.94,
    2,
    maxAniso
  );
  const masonryAOMap = new THREE.DataTexture(mAoArr, masonSize, masonSize, THREE.RGBAFormat);
  masonryAOMap.wrapS = masonryAOMap.wrapT = THREE.RepeatWrapping;
  masonryAOMap.repeat.set(2, 2);
  masonryAOMap.needsUpdate = true;

  // 3. Brushed Brass Metallic Normal & Roughness Maps (Rails + War Table Bevel Trim)
  const brassH = new Float32Array(128 * 128);
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 128; x++) {
      brassH[y * 128 + x] = 0.5 + tileNoise(x * 0.15, y * 2.2, 128) * 0.45;
    }
  }
  const { normalMap: brassNormalMap, roughnessMap: brassRoughnessMap } = buildNormalAndRoughnessFromHeight(
    brassH,
    128,
    1.4,
    0.26,
    0.46,
    4,
    maxAniso
  );

  // 4. Scalloped Miniature Roof Tile Normal & Roughness
  const roofH = new Float32Array(128 * 128);
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 128; x++) {
      const row = Math.floor(y / 12);
      const ry = (y % 12) / 12;
      const rx = ((x + (row % 2) * 8) % 16) / 16;
      const ridge = (1 - ry) * 0.55 + Math.sin(rx * Math.PI) * 0.35;
      roofH[y * 128 + x] = Math.max(0, Math.min(1, ridge));
    }
  }
  const { normalMap: roofNormalMap, roughnessMap: roofRoughnessMap } = buildNormalAndRoughnessFromHeight(
    roofH,
    128,
    2.6,
    0.66,
    0.88,
    2,
    maxAniso
  );

  // 5. Soft Additive Beacon Glow Sprite
  const gCvs = document.createElement('canvas');
  gCvs.width = 64;
  gCvs.height = 64;
  const gCtx = gCvs.getContext('2d');
  const grad = gCtx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.32, 'rgba(130,235,255,0.68)');
  grad.addColorStop(0.7, 'rgba(0,180,255,0.18)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  gCtx.fillStyle = grad;
  gCtx.fillRect(0, 0, 64, 64);

  const glowTex = new THREE.CanvasTexture(gCvs);
  glowTex.encoding = THREE.sRGBEncoding;

  return {
    terrainNormalMap,
    terrainRoughnessMap,
    terrainAOMap,
    masonryNormalMap,
    masonryRoughnessMap,
    masonryAOMap,
    brassNormalMap,
    brassRoughnessMap,
    roofNormalMap,
    roofRoughnessMap,
    glowTex,
  };
}
