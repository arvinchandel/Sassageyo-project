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

// Medieval European Half-Timbered Facade + Gothic Ashlar Church + Tiled Roof PBR Maps
export function createBuildingDetailPBR(size = 512, maxAniso = 4) {
  let seed = 77319;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // 1. Half-Timbered Plaster & Stone Plinth Facade (map + emissiveMap + normalMap + roughnessMap)
  const fCvs = document.createElement('canvas');
  fCvs.width = size;
  fCvs.height = size;
  const fCtx = fCvs.getContext('2d');

  const eCvs = document.createElement('canvas');
  eCvs.width = size;
  eCvs.height = size;
  const eCtx = eCvs.getContext('2d');
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  // Limewash plaster upper walls
  fCtx.fillStyle = '#dcd2c0';
  fCtx.fillRect(0, 0, size, size);

  // Stone masonry base plinth (bottom 32%)
  const plinthY = Math.round(size * 0.68);
  fCtx.fillStyle = '#8b8376';
  fCtx.fillRect(0, plinthY, size, size - plinthY);
  const blockH = Math.max(12, Math.round(size / 22));
  const blockW = Math.max(22, Math.round(size / 11));
  for (let y = plinthY; y < size; y += blockH) {
    const off = ((Math.round(y / blockH) % 2) * blockW) >> 1;
    for (let x = -blockW; x < size + blockW; x += blockW) {
      const v = 122 + Math.round((rand() - 0.5) * 26);
      fCtx.fillStyle = `rgb(${v + 8},${v + 2},${v - 8})`;
      fCtx.fillRect(x + off + 1, y + 1, blockW - 2, blockH - 2);
    }
  }

  // Timber-framing grid (vertical posts, horizontal lintels & diagonal braces)
  const beamW = Math.max(4, Math.round(size * 0.022));
  fCtx.fillStyle = '#3f2c1f';
  const rows = [0, Math.round(size * 0.34), plinthY - beamW];
  rows.forEach((ry) => fCtx.fillRect(0, ry, size, beamW));
  const cols = 4;
  for (let c = 0; c <= cols; c++) {
    const cx = Math.min(size - beamW, Math.round((c / cols) * size));
    fCtx.fillRect(cx, 0, beamW, plinthY);
  }
  fCtx.strokeStyle = '#3f2c1f';
  fCtx.lineWidth = Math.max(3, Math.round(beamW * 0.72));
  for (let c = 0; c < cols; c++) {
    const x0 = Math.round((c / cols) * size);
    const x1 = Math.round(((c + 1) / cols) * size);
    if (c % 2 === 0) {
      fCtx.beginPath();
      fCtx.moveTo(x0, 0);
      fCtx.lineTo(x1, Math.round(size * 0.34));
      fCtx.stroke();
    } else {
      fCtx.beginPath();
      fCtx.moveTo(x1, Math.round(size * 0.34));
      fCtx.lineTo(x0, plinthY);
      fCtx.stroke();
    }
  }

  // Medieval multi-pane leaded windows + timber shutters + subtle warm interior glow
  const winW = Math.round(size * 0.11);
  const winH = Math.round(size * 0.15);
  for (let r = 0; r < 2; r++) {
    const wy = r === 0 ? Math.round(size * 0.10) : Math.round(size * 0.43);
    for (let c = 0; c < cols; c++) {
      const wx = Math.round(((c + 0.5) / cols) * size - winW * 0.5);
      // Shutters
      fCtx.fillStyle = '#533b2a';
      fCtx.fillRect(wx - Math.round(winW * 0.28), wy, Math.round(winW * 0.24), winH);
      fCtx.fillRect(wx + winW + Math.round(winW * 0.04), wy, Math.round(winW * 0.24), winH);
      // Recessed mullion glass
      const isLit = rand() < 0.34;
      fCtx.fillStyle = isLit ? '#f4c06e' : '#2a3542';
      fCtx.fillRect(wx, wy, winW, winH);
      if (isLit) {
        eCtx.fillStyle = '#d98a36';
        eCtx.fillRect(wx + 2, wy + 2, winW - 4, winH - 4);
      }
      fCtx.strokeStyle = '#2d2017';
      fCtx.lineWidth = Math.max(2, Math.round(size * 0.008));
      fCtx.strokeRect(wx, wy, winW, winH);
      fCtx.beginPath();
      fCtx.moveTo(wx + winW * 0.5, wy);
      fCtx.lineTo(wx + winW * 0.5, wy + winH);
      fCtx.moveTo(wx, wy + winH * 0.5);
      fCtx.lineTo(wx + winW, wy + winH * 0.5);
      fCtx.stroke();
    }
  }

  // Timber front doors along plinth
  const doorW = Math.round(size * 0.10);
  const doorH = Math.round(size * 0.20);
  for (let c = 0; c < 2; c++) {
    const dx = Math.round(((c * 2 + 1) / 4) * size - doorW * 0.5);
    const dy = size - doorH;
    fCtx.fillStyle = '#473020';
    fCtx.fillRect(dx, dy, doorW, doorH);
    fCtx.strokeStyle = '#2a1c12';
    fCtx.strokeRect(dx, dy, doorW, doorH);
  }

  const facadeMap = new THREE.CanvasTexture(fCvs);
  facadeMap.wrapS = facadeMap.wrapT = THREE.RepeatWrapping;
  facadeMap.encoding = THREE.sRGBEncoding;
  facadeMap.anisotropy = maxAniso;

  const facadeEmissiveMap = new THREE.CanvasTexture(eCvs);
  facadeEmissiveMap.wrapS = facadeEmissiveMap.wrapT = THREE.RepeatWrapping;
  facadeEmissiveMap.encoding = THREE.sRGBEncoding;
  facadeEmissiveMap.anisotropy = maxAniso;

  // Build facade normal & roughness from canvas luminance contrast
  const imgData = fCtx.getImageData(0, 0, size, size).data;
  const normArr = new Uint8Array(size * size * 4);
  const roughArr = new Uint8Array(size * size * 4);
  const lumAt = (x, y) => {
    const cx = ((x % size) + size) % size;
    const cy = ((y % size) + size) % size;
    const idx = (cy * size + cx) * 4;
    return (imgData[idx] * 0.299 + imgData[idx + 1] * 0.587 + imgData[idx + 2] * 0.114) / 255;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = lumAt(x - 1, y) - lumAt(x + 1, y);
      const dy = lumAt(x, y - 1) - lumAt(x, y + 1);
      const nx = Math.max(-1, Math.min(1, dx * 2.4));
      const ny = Math.max(-1, Math.min(1, dy * 2.4));
      const nz = Math.sqrt(Math.max(0.05, 1 - nx * nx - ny * ny));
      const o = (y * size + x) * 4;
      normArr[o] = Math.round((nx * 0.5 + 0.5) * 255);
      normArr[o + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      normArr[o + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      normArr[o + 3] = 255;
      const isGlass = lumAt(x, y) < 0.22;
      const rv = isGlass ? 75 : Math.round(205 + rand() * 32);
      roughArr[o] = rv;
      roughArr[o + 1] = rv;
      roughArr[o + 2] = rv;
      roughArr[o + 3] = 255;
    }
  }
  const facadeNormalMap = new THREE.DataTexture(normArr, size, size, THREE.RGBAFormat);
  facadeNormalMap.wrapS = facadeNormalMap.wrapT = THREE.RepeatWrapping;
  facadeNormalMap.needsUpdate = true;

  const facadeRoughnessMap = new THREE.DataTexture(roughArr, size, size, THREE.RGBAFormat);
  facadeRoughnessMap.wrapS = facadeRoughnessMap.wrapT = THREE.RepeatWrapping;
  facadeRoughnessMap.needsUpdate = true;

  // 2. Gothic Cathedral Ashlar Stone + Lancet Stained Glass Windows
  const cSize = Math.min(512, size);
  const cCvs = document.createElement('canvas');
  cCvs.width = cSize;
  cCvs.height = cSize;
  const cCtx = cCvs.getContext('2d');
  cCtx.fillStyle = '#c4baa8';
  cCtx.fillRect(0, 0, cSize, cSize);
  const csH = Math.max(10, Math.round(cSize / 24));
  const csW = Math.max(18, Math.round(cSize / 12));
  for (let y = 0; y < cSize; y += csH) {
    const off = ((Math.round(y / csH) % 2) * csW) >> 1;
    for (let x = -csW; x < cSize + csW; x += csW) {
      const sh = 178 + Math.round((rand() - 0.5) * 22);
      cCtx.fillStyle = `rgb(${sh + 6},${sh},${sh - 10})`;
      cCtx.fillRect(x + off + 1, y + 1, csW - 2, csH - 2);
    }
  }
  // Tall Gothic pointed lancet stained-glass windows + circular rose window
  const ceCvs = document.createElement('canvas');
  ceCvs.width = cSize;
  ceCvs.height = cSize;
  const ceCtx = ceCvs.getContext('2d');
  ceCtx.fillStyle = '#000000';
  ceCtx.fillRect(0, 0, cSize, cSize);

  const lCount = 4;
  for (let i = 0; i < lCount; i++) {
    const lx = Math.round(((i + 0.5) / lCount) * cSize);
    const lw = Math.round(cSize * 0.11);
    const lh = Math.round(cSize * 0.34);
    const ly = Math.round(cSize * 0.38);
    cCtx.fillStyle = '#334d68';
    cCtx.fillRect(lx - lw * 0.5, ly, lw, lh);
    cCtx.beginPath();
    cCtx.arc(lx, ly, lw * 0.5, Math.PI, 0);
    cCtx.fill();
    ceCtx.fillStyle = '#f2b45c';
    ceCtx.fillRect(lx - lw * 0.4, ly + 2, lw * 0.8, lh - 4);
    cCtx.strokeStyle = '#5f564a';
    cCtx.lineWidth = Math.max(2, Math.round(cSize * 0.01));
    cCtx.strokeRect(lx - lw * 0.5, ly, lw, lh);
  }
  // Rose window medallion near upper nave
  const rx = Math.round(cSize * 0.5);
  const ry = Math.round(cSize * 0.18);
  const rr = Math.round(cSize * 0.095);
  cCtx.fillStyle = '#3e5e84';
  cCtx.beginPath();
  cCtx.arc(rx, ry, rr, 0, Math.PI * 2);
  cCtx.fill();
  ceCtx.fillStyle = '#ffd178';
  ceCtx.beginPath();
  ceCtx.arc(rx, ry, rr * 0.78, 0, Math.PI * 2);
  ceCtx.fill();
  cCtx.strokeStyle = '#706658';
  cCtx.lineWidth = Math.max(3, Math.round(cSize * 0.012));
  cCtx.beginPath();
  cCtx.arc(rx, ry, rr, 0, Math.PI * 2);
  cCtx.stroke();

  const churchMap = new THREE.CanvasTexture(cCvs);
  churchMap.wrapS = churchMap.wrapT = THREE.RepeatWrapping;
  churchMap.encoding = THREE.sRGBEncoding;
  churchMap.anisotropy = maxAniso;

  const churchEmissiveMap = new THREE.CanvasTexture(ceCvs);
  churchEmissiveMap.wrapS = churchEmissiveMap.wrapT = THREE.RepeatWrapping;
  churchEmissiveMap.encoding = THREE.sRGBEncoding;
  churchEmissiveMap.anisotropy = maxAniso;

  // 3. Scalloped Clay Shingle Roof Albedo (neutral white-tint base so instanceColor terracotta/slate multiplies cleanly!)
  const rSize = 256;
  const rCvs = document.createElement('canvas');
  rCvs.width = rSize;
  rCvs.height = rSize;
  const rCtx = rCvs.getContext('2d');
  rCtx.fillStyle = '#e6e4e0';
  rCtx.fillRect(0, 0, rSize, rSize);
  const tileRows = 16;
  const tileCols = 12;
  const tH = rSize / tileRows;
  const tW = rSize / tileCols;
  for (let row = 0; row < tileRows; row++) {
    const xOff = (row % 2) * tW * 0.5;
    for (let col = -1; col <= tileCols; col++) {
      const tone = 204 + Math.round((rand() - 0.5) * 44);
      rCtx.fillStyle = `rgb(${tone},${tone - 2},${tone - 5})`;
      rCtx.fillRect(col * tW + xOff + 1, row * tH + 1, tW - 2, tH - 2);
    }
  }
  const roofTileMap = new THREE.CanvasTexture(rCvs);
  roofTileMap.wrapS = roofTileMap.wrapT = THREE.RepeatWrapping;
  roofTileMap.encoding = THREE.sRGBEncoding;
  roofTileMap.anisotropy = maxAniso;

  return {
    facadeMap,
    facadeEmissiveMap,
    facadeNormalMap,
    facadeRoughnessMap,
    churchMap,
    churchEmissiveMap,
    roofTileMap,
  };
}
