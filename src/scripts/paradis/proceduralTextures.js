import * as THREE from 'three';
import { fbm2D, noise2D, heightCanvasToNormalTexture } from '../terrainPbrUtils.js';

// Generates lightweight mipmapped procedural PBR textures (512px or 1024px)
// calibrated for sRGBEncoding + ACESFilmicToneMapping without external assets.

function makeSeamlessTile(size, maxAniso, isColor, pixelFn) {
  const cvs = document.createElement('canvas');
  cvs.width = size;
  cvs.height = size;
  const ctx = cvs.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;

  for (let y = 0; y < size; y++) {
    const ay = (y / size) * Math.PI * 2;
    const cy = Math.cos(ay) * 2.2 + 4.0;
    const sy = Math.sin(ay) * 2.2 + 4.0;
    for (let x = 0; x < size; x++) {
      const ax = (x / size) * Math.PI * 2;
      const cx = Math.cos(ax) * 2.2 + 4.0;
      const sx = Math.sin(ax) * 2.2 + 4.0;
      const n1 = fbm2D(cx * 1.4 + cy * 0.7, sx * 1.4 + sy * 0.7);
      const n2 = noise2D(cx * 5.2 - sy * 3.1, sx * 5.2 + cy * 3.1);
      const [r, g, b] = pixelFn(n1, n2, x, y, size);
      const idx = (y * size + x) * 4;
      d[idx] = Math.max(0, Math.min(255, Math.round(r)));
      d[idx + 1] = Math.max(0, Math.min(255, Math.round(g)));
      d[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
      d[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cvs);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = maxAniso;
  if (isColor) tex.encoding = THREE.sRGBEncoding;
  return tex;
}

export function createParadisBiomeTextures(texSize = 512, maxAniso = 4) {
  const grassTex = makeSeamlessTile(texSize, maxAniso, true, (n1, n2) => {
    const shade = 0.78 + n1 * 0.36 + (n2 - 0.5) * 0.18;
    return [92 * shade * (0.95 + n2 * 0.12), 132 * shade * 1.04, 68 * shade * 0.9];
  });

  const dirtTex = makeSeamlessTile(texSize, maxAniso, true, (n1, n2) => {
    const grit = 0.76 + n1 * 0.32 + (n2 - 0.5) * 0.22;
    return [142 * grit * 1.04, 118 * grit * 0.98, 88 * grit * 0.88];
  });

  const rockTex = makeSeamlessTile(texSize, maxAniso, true, (n1, n2, _x, y, sz) => {
    const strata = Math.sin((y / sz) * 44.0 + n1 * 6.0) * 0.12;
    const shade = 0.74 + n1 * 0.38 + (n2 - 0.5) * 0.22 + strata;
    return [128 * shade, 126 * shade, 124 * shade * 1.02];
  });

  const snowTex = makeSeamlessTile(texSize, maxAniso, true, (n1, n2) => {
    const drift = 0.91 + n1 * 0.12 + (n2 - 0.5) * 0.06;
    return [230 * drift, 238 * drift, 248 * drift];
  });

  // Procedural tileable terrain detail height -> tangent normal & roughness maps
  const detSize = Math.min(512, texSize);
  const hCvs = document.createElement('canvas');
  hCvs.width = detSize;
  hCvs.height = detSize;
  const hCtx = hCvs.getContext('2d');
  const hImg = hCtx.createImageData(detSize, detSize);
  const rCvs = document.createElement('canvas');
  rCvs.width = detSize;
  rCvs.height = detSize;
  const rCtx = rCvs.getContext('2d');
  const rImg = rCtx.createImageData(detSize, detSize);

  for (let y = 0; y < detSize; y++) {
    const ay = (y / detSize) * Math.PI * 2;
    const cy = Math.cos(ay) * 2.4 + 3.0;
    const sy = Math.sin(ay) * 2.4 + 3.0;
    for (let x = 0; x < detSize; x++) {
      const ax = (x / detSize) * Math.PI * 2;
      const cx = Math.cos(ax) * 2.4 + 3.0;
      const sx = Math.sin(ax) * 2.4 + 3.0;
      const nA = fbm2D(cx * 2.1 + cy * 1.1, sx * 2.1 + sy * 1.1);
      const nB = noise2D(cx * 7.5 - sy * 4.2, sx * 7.5 + cy * 4.2);
      const val = Math.max(0, Math.min(255, Math.round((nA * 0.7 + nB * 0.3) * 255)));
      const rgh = Math.max(165, Math.min(250, Math.round(185 + (1 - nA) * 58)));
      const idx = (y * detSize + x) * 4;
      hImg.data[idx] = val;
      hImg.data[idx + 1] = val;
      hImg.data[idx + 2] = val;
      hImg.data[idx + 3] = 255;
      rImg.data[idx] = rgh;
      rImg.data[idx + 1] = rgh;
      rImg.data[idx + 2] = rgh;
      rImg.data[idx + 3] = 255;
    }
  }
  hCtx.putImageData(hImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const terrainNormalMap = heightCanvasToNormalTexture(hCvs, 2.4, 24, 24);
  terrainNormalMap.anisotropy = maxAniso;

  const terrainRoughnessMap = new THREE.CanvasTexture(rCvs);
  terrainRoughnessMap.wrapS = THREE.RepeatWrapping;
  terrainRoughnessMap.wrapT = THREE.RepeatWrapping;
  terrainRoughnessMap.repeat.set(24, 24);
  terrainRoughnessMap.minFilter = THREE.LinearMipmapLinearFilter;
  terrainRoughnessMap.generateMipmaps = true;
  terrainRoughnessMap.anisotropy = maxAniso;

  return { grassTex, dirtTex, rockTex, snowTex, terrainNormalMap, terrainRoughnessMap };
}

// Tileable Warm Light-Grey Stone Masonry PBR Maps (#a7a298 - #b8b0a0)
export function createWallMasonryPBR(texSize = 512, repX = 48, repY = 1, maxAniso = 4) {
  const w = texSize;
  const h = Math.max(256, Math.round(texSize * 0.5));

  const albedoCvs = document.createElement('canvas');
  albedoCvs.width = w;
  albedoCvs.height = h;
  const aCtx = albedoCvs.getContext('2d');

  const heightCvs = document.createElement('canvas');
  heightCvs.width = w;
  heightCvs.height = h;
  const hCtx = heightCvs.getContext('2d');

  const roughCvs = document.createElement('canvas');
  roughCvs.width = w;
  roughCvs.height = h;
  const rCtx = roughCvs.getContext('2d');

  aCtx.fillStyle = '#8b8479';
  aCtx.fillRect(0, 0, w, h);
  hCtx.fillStyle = '#505050';
  hCtx.fillRect(0, 0, w, h);
  rCtx.fillStyle = '#dadada';
  rCtx.fillRect(0, 0, w, h);

  const rows = 14;
  const cols = 22;
  const rh = h / rows;
  const cw = w / cols;

  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const n = fbm2D(c * 0.45 + r * 0.72, r * 0.61);
      const tone = 172 + Math.floor(n * 38);
      aCtx.fillStyle = `rgb(${tone + 6},${tone + 2},${tone - 6})`;
      aCtx.fillRect(c * cw + off + 1.5, r * rh + 1.5, cw - 3, rh - 3);

      const hv = 150 + Math.floor(n * 92);
      hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
      hCtx.fillRect(c * cw + off + 1.5, r * rh + 1.5, cw - 3, rh - 3);

      const rv = 175 + Math.floor((1 - n) * 58);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(c * cw + off + 1.5, r * rh + 1.5, cw - 3, rh - 3);
    }
  }

  for (let x = 0; x < w; x += 6) {
    const streak = fbm2D(x * 0.08, 3.1);
    aCtx.fillStyle = streak > 0.55 ? 'rgba(235,230,220,0.09)' : 'rgba(62,58,52,0.08)';
    aCtx.fillRect(x, 0, 2, h);
  }

  const map = new THREE.CanvasTexture(albedoCvs);
  map.encoding = THREE.sRGBEncoding;
  const roughnessMap = new THREE.CanvasTexture(roughCvs);
  const normalMap = heightCanvasToNormalTexture(heightCvs, 2.8, repX, repY);
  normalMap.anisotropy = maxAniso;

  [map, roughnessMap].forEach((t) => {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repX, repY);
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = maxAniso;
  });

  return { map, normalMap, roughnessMap };
}

// Procedural RGBA Alpha-Cutout Foliage Textures (pine boughs, giant broadleaf, Mitras cherry blossoms)
export function createFoliageAlphaTextures(maxAniso = 4) {
  let seed = 88213;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // 1. Pine Bough Alpha Card (layered triangular pine branchlets & radiating needles)
  const pineSize = 256;
  const pineCvs = document.createElement('canvas');
  pineCvs.width = pineSize;
  pineCvs.height = pineSize;
  const pCtx = pineCvs.getContext('2d');
  pCtx.clearRect(0, 0, pineSize, pineSize);

  pCtx.strokeStyle = '#473323';
  pCtx.lineWidth = 6;
  pCtx.beginPath();
  pCtx.moveTo(128, 248);
  pCtx.lineTo(128, 32);
  pCtx.stroke();

  for (let row = 0; row < 14; row++) {
    const y = 32 + row * 15;
    const span = 18 + (row / 13) * 86;
    const sideCount = Math.round(span / 4.2);
    for (let s = -sideCount; s <= sideCount; s++) {
      const x = 128 + s * 4.0 + (rand() - 0.5) * 4;
      const len = 10 + rand() * 14;
      const ang = -Math.PI / 2 + (s / Math.max(1, sideCount)) * 1.15 + (rand() - 0.5) * 0.4;
      const shade = 0.80 + rand() * 0.55;
      pCtx.strokeStyle = `rgb(${Math.round(62 * shade)}, ${Math.round(126 * shade)}, ${Math.round(62 * shade)})`;
      pCtx.lineWidth = 2.6;
      pCtx.beginPath();
      pCtx.moveTo(x, y);
      pCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      pCtx.stroke();
    }
  }
  const pineFoliageTex = new THREE.CanvasTexture(pineCvs);
  pineFoliageTex.encoding = THREE.sRGBEncoding;
  pineFoliageTex.minFilter = THREE.LinearMipmapLinearFilter;
  pineFoliageTex.generateMipmaps = true;
  pineFoliageTex.anisotropy = maxAniso;

  // 2. Broadleaf Canopy Alpha Cluster (Forest of Giant Trees)
  const leafSize = 256;
  const leafCvs = document.createElement('canvas');
  leafCvs.width = leafSize;
  leafCvs.height = leafSize;
  const lCtx = leafCvs.getContext('2d');
  lCtx.clearRect(0, 0, leafSize, leafSize);

  for (let i = 0; i < 240; i++) {
    const ang = rand() * Math.PI * 2;
    const rad = Math.pow(rand(), 0.65) * 98;
    const cx = 128 + Math.cos(ang) * rad;
    const cy = 128 + Math.sin(ang) * rad;
    const rx = 10 + rand() * 12;
    const ry = 6 + rand() * 7;
    const edgeLight = 0.68 + (1 - rad / 110) * 0.15 + rand() * 0.42;
    lCtx.save();
    lCtx.translate(cx, cy);
    lCtx.rotate(ang + (rand() - 0.5) * 0.9);
    lCtx.fillStyle = `rgb(${Math.round(48 * edgeLight)}, ${Math.round(98 * edgeLight)}, ${Math.round(44 * edgeLight)})`;
    lCtx.beginPath();
    lCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    lCtx.fill();
    lCtx.restore();
  }
  const broadleafFoliageTex = new THREE.CanvasTexture(leafCvs);
  broadleafFoliageTex.encoding = THREE.sRGBEncoding;
  broadleafFoliageTex.minFilter = THREE.LinearMipmapLinearFilter;
  broadleafFoliageTex.generateMipmaps = true;
  broadleafFoliageTex.anisotropy = maxAniso;

  // 3. Mitras Cherry Blossom Alpha Cluster
  const blsSize = 128;
  const blsCvs = document.createElement('canvas');
  blsCvs.width = blsSize;
  blsCvs.height = blsSize;
  const bCtx = blsCvs.getContext('2d');
  bCtx.clearRect(0, 0, blsSize, blsSize);
  for (let i = 0; i < 120; i++) {
    const ang = rand() * Math.PI * 2;
    const rad = Math.pow(rand(), 0.6) * 48;
    const cx = 64 + Math.cos(ang) * rad;
    const cy = 64 + Math.sin(ang) * rad;
    const tint = 0.8 + rand() * 0.25;
    bCtx.fillStyle = `rgb(${Math.round(236 * tint)}, ${Math.round(168 * tint)}, ${Math.round(188 * tint)})`;
    bCtx.beginPath();
    bCtx.arc(cx, cy, 5 + rand() * 6, 0, Math.PI * 2);
    bCtx.fill();
  }
  const blossomFoliageTex = new THREE.CanvasTexture(blsCvs);
  blossomFoliageTex.encoding = THREE.sRGBEncoding;
  blossomFoliageTex.minFilter = THREE.LinearMipmapLinearFilter;
  blossomFoliageTex.generateMipmaps = true;
  blossomFoliageTex.anisotropy = maxAniso;

  return { pineFoliageTex, broadleafFoliageTex, blossomFoliageTex };
}

export function createSoftGlowTexture() {
  const cvs = document.createElement('canvas');
  cvs.width = 64;
  cvs.height = 64;
  const ctx = cvs.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.32, 'rgba(255,215,150,0.68)');
  g.addColorStop(0.7, 'rgba(255,140,60,0.18)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(cvs);
  tex.encoding = THREE.sRGBEncoding;
  return tex;
}
