import * as THREE from 'three';

export function hash2D(x, z) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

export function noise2D(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2D(ix, iz);
  const b = hash2D(ix + 1, iz);
  const c = hash2D(ix, iz + 1);
  const d = hash2D(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export function fbm2D(x, z) {
  let v = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < 4; i++) {
    v += amp * noise2D(x * freq, z * freq);
    freq *= 2.04;
    amp *= 0.5;
  }
  return v;
}

export function smoothstepJS(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

export const TERRAIN_NOISE_GLSL = `
  float hash2(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash2(i + vec2(0.0, 0.0)), hash2(i + vec2(1.0, 0.0)), u.x),
      mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }
  float fbm2(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * vnoise(p);
      p *= 2.03;
      a *= 0.5;
    }
    return v;
  }
`;

export const RAYLEIGH_SKY_GLSL = `
  uniform vec3 uSunDir;
  uniform float uDefcon;
  varying vec3 vDir;
  vec3 evalRayleighSky(vec3 dir, vec3 sunD, float defcon) {
    float cosTheta = dot(normalize(dir), normalize(sunD));
    float elev = max(dir.y, 0.0);
    float optDepth = 1.0 / (elev + 0.14);
    vec3 betaR = vec3(0.18, 0.42, 0.88);
    vec3 rayleigh = exp(-betaR * optDepth * 0.42);
    vec3 skyBase = mix(vec3(0.08, 0.16, 0.30), vec3(0.32, 0.50, 0.74), clamp(1.0 - elev * 1.1, 0.0, 1.0)) * rayleigh;
    vec3 horizonHaze = mix(vec3(0.28, 0.42, 0.58), vec3(0.42, 0.10, 0.06), defcon);
    vec3 col = mix(skyBase, horizonHaze, exp(-elev * 5.2));
    float sunDot = max(cosTheta, 0.0001);
    float mie = pow(sunDot, 16.0) * 0.50 + pow(sunDot, 128.0) * 1.25;
    col += mix(vec3(1.0, 0.76, 0.46), vec3(1.0, 0.28, 0.10), defcon) * mie;
    vec3 stormZenith = vec3(0.06, 0.012, 0.014);
    col = mix(col, mix(stormZenith, horizonHaze, exp(-elev * 3.8)), defcon * 0.82);
    return max(col, vec3(0.02));
  }
`;

export function heightCanvasToNormalTexture(heightCanvas, strength, repX, repY) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const src = heightCanvas.getContext('2d').getImageData(0, 0, w, h).data;
  const normCvs = document.createElement('canvas');
  normCvs.width = w;
  normCvs.height = h;
  const dstCtx = normCvs.getContext('2d');
  const dstImg = dstCtx.createImageData(w, h);
  const dst = dstImg.data;
  const lum = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (lum(x + 1, y) - lum(x - 1, y)) * strength;
      const dy = (lum(x, y + 1) - lum(x, y - 1)) * strength;
      const inv = 1 / Math.hypot(dx, dy, 1.0);
      const i = (y * w + x) * 4;
      dst[i] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      dst[i + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      dst[i + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      dst[i + 3] = 255;
    }
  }
  dstCtx.putImageData(dstImg, 0, 0);
  const tex = new THREE.CanvasTexture(normCvs);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repX, repY);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  return tex;
}

export function createBiomeSplatTextures(maxAniso = 4) {
  const makeTile = (baseRgb, detailFn) => {
    const size = 512;
    const cvs = document.createElement('canvas');
    cvs.width = size;
    cvs.height = size;
    const ctx = cvs.getContext('2d');
    const img = ctx.createImageData(size, size);
    const d = img.data;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const nx = Math.cos((x / size) * Math.PI * 2) * 2.2 + 4.0;
        const ny = Math.sin((x / size) * Math.PI * 2) * 2.2 + 4.0;
        const nz = Math.cos((y / size) * Math.PI * 2) * 2.2 + 4.0;
        const nw = Math.sin((y / size) * Math.PI * 2) * 2.2 + 4.0;
        const n1 = fbm2D(nx * 1.4 + nz * 0.7, ny * 1.4 + nw * 0.7);
        const n2 = noise2D(nx * 5.2 - nw * 3.1, ny * 5.2 + nz * 3.1);
        const grain = detailFn(n1, n2, x, y);
        const idx = (y * size + x) * 4;
        d[idx] = Math.max(0, Math.min(255, Math.round(baseRgb[0] * grain[0])));
        d[idx + 1] = Math.max(0, Math.min(255, Math.round(baseRgb[1] * grain[1])));
        d[idx + 2] = Math.max(0, Math.min(255, Math.round(baseRgb[2] * grain[2])));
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
    return tex;
  };

  return {
    grassTex: makeTile([44, 76, 40], (n1, n2) => {
      const shade = 0.74 + n1 * 0.42 + (n2 - 0.5) * 0.24;
      return [shade * (0.95 + n2 * 0.14), shade * 1.05, shade * 0.88];
    }),
    dirtTex: makeTile([86, 72, 54], (n1, n2) => {
      const grit = 0.72 + n1 * 0.36 + (n2 - 0.5) * 0.3;
      return [grit * 1.04, grit * 0.98, grit * 0.9];
    }),
    rockTex: makeTile([72, 71, 70], (n1, n2, _x, y) => {
      const strata = Math.sin(y * 0.09 + n1 * 6.0) * 0.14;
      const shade = 0.68 + n1 * 0.45 + (n2 - 0.5) * 0.28 + strata;
      return [shade, shade * 0.99, shade * 0.98];
    }),
    snowTex: makeTile([210, 222, 236], (n1, n2) => {
      const drift = 0.88 + n1 * 0.16 + (n2 - 0.5) * 0.1;
      return [drift, drift * 1.01, drift * 1.03];
    }),
  };
}

export function createWeatheredConcretePBR(repX = 16, repY = 1) {
  const w = 512;
  const h = 256;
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

  aCtx.fillStyle = '#b4b0a8';
  aCtx.fillRect(0, 0, w, h);
  hCtx.fillStyle = '#888';
  hCtx.fillRect(0, 0, w, h);
  rCtx.fillStyle = '#ccc';
  rCtx.fillRect(0, 0, w, h);

  const rows = 10;
  const cols = 16;
  const rh = h / rows;
  const cw = w / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const n = fbm2D(c * 0.4 + r * 0.7, r * 0.5);
      const v = 148 + Math.floor(n * 54);
      aCtx.fillStyle = `rgb(${v + 4},${v + 2},${v - 3})`;
      aCtx.fillRect(c * cw + off + 1, r * rh + 1, cw - 2, rh - 2);

      const hv = 110 + Math.floor(n * 85);
      hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
      hCtx.fillRect(c * cw + off + 1, r * rh + 1, cw - 2, rh - 2);

      const rv = 172 + Math.floor((1 - n) * 68);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(c * cw + off + 1, r * rh + 1, cw - 2, rh - 2);
    }
  }

  for (let s = 0; s < 48; s++) {
    const sx = Math.random() * w;
    const len = 35 + Math.random() * 140;
    const grad = aCtx.createLinearGradient(sx, 0, sx, len);
    grad.addColorStop(0, 'rgba(40, 42, 44, 0.25)');
    grad.addColorStop(1, 'rgba(40, 42, 44, 0)');
    aCtx.fillStyle = grad;
    aCtx.fillRect(sx, 0, 2 + Math.random() * 4, len);
  }

  const dampGrad = aCtx.createLinearGradient(0, h * 0.7, 0, h);
  dampGrad.addColorStop(0, 'rgba(28, 30, 28, 0)');
  dampGrad.addColorStop(1, 'rgba(24, 28, 24, 0.55)');
  aCtx.fillStyle = dampGrad;
  aCtx.fillRect(0, h * 0.7, w, h * 0.3);

  const map = new THREE.CanvasTexture(albedoCvs);
  const roughnessMap = new THREE.CanvasTexture(roughCvs);
  const normalMap = heightCanvasToNormalTexture(heightCvs, 3.0, repX, repY);
  [map, roughnessMap].forEach((t) => {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repX, repY);
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
  });
  return { map, normalMap, roughnessMap };
}

export function createRoofPBR(repX = 3, repY = 3) {
  const size = 256;
  const hCvs = document.createElement('canvas');
  hCvs.width = size;
  hCvs.height = size;
  const ctx = hCvs.getContext('2d');
  ctx.fillStyle = '#999';
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 16) {
    ctx.fillStyle = '#555';
    ctx.fillRect(0, y, size, 3);
    for (let x = ((y / 16) % 2) * 12; x < size; x += 24) {
      const shade = 120 + Math.floor(Math.random() * 75);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(x + 1, y + 3, 22, 13);
    }
  }
  const roughnessMap = new THREE.CanvasTexture(hCvs);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(repX, repY);
  roughnessMap.minFilter = THREE.LinearMipmapLinearFilter;
  roughnessMap.generateMipmaps = true;
  const normalMap = heightCanvasToNormalTexture(hCvs, 2.8, repX, repY);
  return { normalMap, roughnessMap };
}

// Pre-compute hydraulic erosion + drainage flow DataTexture on any base height sampler
export function buildErodedHeightfield({ gridSize, spanX, spanZ, offsetX = 0, offsetZ = 0, sampleBaseHeight, getProtectMask, droplets = 10000, maxSteps = 26, seaThreshold = -0.8, maxNormH = 80 }) {
  const N = gridSize;
  const heightGrid = new Float32Array(N * N);
  const flowGrid = new Float32Array(N * N);
  const protectGrid = new Float32Array(N * N);
  const stepX = spanX / (N - 1);
  const stepZ = spanZ / (N - 1);
  const minX = offsetX - spanX * 0.5;
  const minZ = offsetZ - spanZ * 0.5;

  for (let gz = 0; gz < N; gz++) {
    const z = minZ + gz * stepZ;
    for (let gx = 0; gx < N; gx++) {
      const x = minX + gx * stepX;
      const idx = gz * N + gx;
      heightGrid[idx] = sampleBaseHeight(x, z);
      protectGrid[idx] = getProtectMask ? getProtectMask(x, z) : 1.0;
    }
  }

  let seed = 982451;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const sampleBilinear = (px, pz) => {
    const x0 = Math.floor(px);
    const z0 = Math.floor(pz);
    const u = px - x0;
    const v = pz - z0;
    const i00 = z0 * N + x0;
    const h00 = heightGrid[i00];
    const h10 = heightGrid[i00 + 1];
    const h01 = heightGrid[i00 + N];
    const h11 = heightGrid[i00 + N + 1];
    const gx = (h10 - h00) * (1 - v) + (h11 - h01) * v;
    const gz = (h01 - h00) * (1 - u) + (h11 - h10) * u;
    const h = h00 * (1 - u) * (1 - v) + h10 * u * (1 - v) + h01 * (1 - u) * v + h11 * u * v;
    return { h, gx, gz, u, v, x0, z0 };
  };

  for (let d = 0; d < droplets; d++) {
    let px = 10 + rand() * (N - 21);
    let pz = 10 + rand() * (N - 21);
    let dirX = 0;
    let dirZ = 0;
    let speed = 1.0;
    let water = 1.0;
    let sediment = 0.0;

    for (let s = 0; s < maxSteps; s++) {
      if (px < 2 || px >= N - 3 || pz < 2 || pz >= N - 3) break;
      const cell = sampleBilinear(px, pz);
      if (cell.h <= seaThreshold) break;

      dirX = dirX * 0.62 - cell.gx * 0.38;
      dirZ = dirZ * 0.62 - cell.gz * 0.38;
      const len = Math.hypot(dirX, dirZ);
      if (len < 1e-5) break;
      dirX /= len;
      dirZ /= len;

      const nx = px + dirX;
      const nz = pz + dirZ;
      if (nx < 2 || nx >= N - 3 || nz < 2 || nz >= N - 3) break;

      const nextH = sampleBilinear(nx, nz).h;
      const deltaH = nextH - cell.h;
      const idx = cell.z0 * N + cell.x0;
      const prot = protectGrid[idx];
      flowGrid[idx] += water * 0.16 * prot;

      const cap = Math.max(-deltaH, 0.02) * speed * water * 3.8;
      if (sediment > cap || deltaH > 0) {
        const dep = (deltaH > 0 ? Math.min(deltaH, sediment) : (sediment - cap) * 0.25) * prot;
        sediment -= dep;
        heightGrid[idx] += dep * (1 - cell.u) * (1 - cell.v);
        heightGrid[idx + 1] += dep * cell.u * (1 - cell.v);
        heightGrid[idx + N] += dep * (1 - cell.u) * cell.v;
        heightGrid[idx + N + 1] += dep * cell.u * cell.v;
      } else {
        const erode = Math.min((cap - sediment) * 0.28, -deltaH + 0.08) * prot;
        sediment += erode;
        for (let oz = -1; oz <= 1; oz++) {
          for (let ox = -1; ox <= 1; ox++) {
            const w = ox === 0 && oz === 0 ? 0.32 : ox === 0 || oz === 0 ? 0.12 : 0.05;
            heightGrid[idx + oz * N + ox] -= erode * w;
          }
        }
      }

      speed = Math.sqrt(Math.max(0.05, speed * speed + Math.max(-deltaH, 0) * 3.2));
      water *= 0.94;
      px = nx;
      pz = nz;
    }
  }

  const texData = new Uint8Array(N * N * 4);
  for (let gz = 0; gz < N; gz++) {
    for (let gx = 0; gx < N; gx++) {
      const idx = gz * N + gx;
      const hL = heightGrid[gz * N + Math.max(0, gx - 1)];
      const hR = heightGrid[gz * N + Math.min(N - 1, gx + 1)];
      const hU = heightGrid[Math.max(0, gz - 1) * N + gx];
      const hD = heightGrid[Math.min(N - 1, gz + 1) * N + gx];
      const avgN = (hL + hR + hU + hD) * 0.25;
      const concavity = Math.max(0, Math.min(1, (avgN - heightGrid[idx]) * 0.32 + 0.5));
      const normH = Math.max(0, Math.min(1, (heightGrid[idx] + 6) / maxNormH));
      const flow = Math.max(0, Math.min(1, Math.log1p(flowGrid[idx] * 2.5) * 0.45));
      texData[idx * 4] = Math.round(normH * 255);
      texData[idx * 4 + 1] = Math.round(flow * 255);
      texData[idx * 4 + 2] = Math.round(concavity * 255);
      texData[idx * 4 + 3] = 255;
    }
  }

  const erosionTex = new THREE.DataTexture(texData, N, N, THREE.RGBAFormat);
  erosionTex.magFilter = THREE.LinearFilter;
  erosionTex.minFilter = THREE.LinearMipmapLinearFilter;
  erosionTex.generateMipmaps = true;
  erosionTex.needsUpdate = true;

  const sampleHeight = (x, z) => {
    const gx = ((x - minX) / spanX) * (N - 1);
    const gz = ((z - minZ) / spanZ) * (N - 1);
    const cx = Math.max(0, Math.min(N - 1.001, gx));
    const cz = Math.max(0, Math.min(N - 1.001, gz));
    const x0 = Math.floor(cx);
    const z0 = Math.floor(cz);
    const u = cx - x0;
    const v = cz - z0;
    const i00 = z0 * N + x0;
    return (
      heightGrid[i00] * (1 - u) * (1 - v) +
      heightGrid[i00 + 1] * u * (1 - v) +
      heightGrid[i00 + N] * (1 - u) * v +
      heightGrid[i00 + N + 1] * u * v
    );
  };

  const sampleNormal = (x, z, out) => {
    const hL = sampleHeight(x - stepX, z);
    const hR = sampleHeight(x + stepX, z);
    const hD = sampleHeight(x, z - stepZ);
    const hU = sampleHeight(x, z + stepZ);
    return out.set((hL - hR) / (2 * stepX), 1, (hD - hU) / (2 * stepZ)).normalize();
  };

  return { sampleHeight, sampleNormal, erosionTex };
}
