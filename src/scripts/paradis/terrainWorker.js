import {
  TERRAIN_SPAN,
  sampleParadisBaseHeight,
  getUrbanProtectMask,
} from './paradisLoreData.js';

// Off-main-thread Web Worker running procedural heightfield generation,
// hydraulic droplet erosion, thermal talus slumping, central-difference normals,
// and RGBA splat/erosion mask packing with Transferable zero-copy buffers.

self.onmessage = (event) => {
  const { gridSize = 192, qualityKey = 'BALANCED' } = event.data || {};
  const N = Math.max(64, Math.min(288, gridSize));
  const span = TERRAIN_SPAN;
  const half = span * 0.5;
  const step = span / (N - 1);

  const heightGrid = new Float32Array(N * N);
  const flowGrid = new Float32Array(N * N);
  const protectGrid = new Float32Array(N * N);
  const talusGrid = new Float32Array(N * N);

  for (let gz = 0; gz < N; gz++) {
    const z = -half + gz * step;
    for (let gx = 0; gx < N; gx++) {
      const x = -half + gx * step;
      const idx = gz * N + gx;
      heightGrid[idx] = sampleParadisBaseHeight(x, z);
      protectGrid[idx] = getUrbanProtectMask(x, z);
    }
  }

  // Deterministic PRNG for reproducible geological drainage channels
  let seed = 791943;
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

  // 1. Hydraulic soil erosion (droplets scaled cleanly by quality tier)
  const droplets = qualityKey === 'ULTRA' ? 14000 : qualityKey === 'BALANCED' ? 9000 : 4500;
  const maxSteps = 28;
  for (let d = 0; d < droplets; d++) {
    let px = 8 + rand() * (N - 17);
    let pz = 8 + rand() * (N - 17);
    let dirX = 0;
    let dirZ = 0;
    let speed = 1.0;
    let water = 1.0;
    let sediment = 0.0;

    for (let s = 0; s < maxSteps; s++) {
      if (px < 2 || px >= N - 3 || pz < 2 || pz >= N - 3) break;
      const cell = sampleBilinear(px, pz);
      if (cell.h <= -0.8) break;

      dirX = dirX * 0.64 - cell.gx * 0.36;
      dirZ = dirZ * 0.64 - cell.gz * 0.36;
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
      flowGrid[idx] += water * 0.17 * prot;

      const cap = Math.max(-deltaH, 0.02) * speed * water * 4.0;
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

      speed = Math.sqrt(Math.max(0.05, speed * speed + Math.max(-deltaH, 0) * 3.1));
      water *= 0.94;
      px = nx;
      pz = nz;
    }
  }

  // 2. Thermal talus erosion (angle-of-repose scree stabilization on steep mountain ridges)
  const thermalIters = qualityKey === 'ULTRA' ? 5 : 3;
  const talusThreshold = step * 0.85;
  const neighborOffsets = [-1, 1, -N, N];
  for (let iter = 0; iter < thermalIters; iter++) {
    for (let gz = 1; gz < N - 1; gz++) {
      for (let gx = 1; gx < N - 1; gx++) {
        const idx = gz * N + gx;
        const hC = heightGrid[idx];
        if (hC < 8.0) continue;
        const prot = protectGrid[idx];
        let maxDiff = 0;
        let lowIdx = -1;
        for (let k = 0; k < 4; k++) {
          const nIdx = idx + neighborOffsets[k];
          const diff = hC - heightGrid[nIdx];
          if (diff > maxDiff) {
            maxDiff = diff;
            lowIdx = nIdx;
          }
        }
        if (maxDiff > talusThreshold && lowIdx >= 0) {
          const slump = (maxDiff - talusThreshold) * 0.24 * prot;
          heightGrid[idx] -= slump;
          heightGrid[lowIdx] += slump;
          talusGrid[lowIdx] = Math.min(1.0, talusGrid[lowIdx] + slump * 0.45);
        }
      }
    }
  }

  // 3. Central-difference normals + NaN/Infinity guards + RGBA splat/erosion mask packing
  const normalData = new Float32Array(N * N * 3);
  const splatMask = new Uint8Array(N * N * 4);
  let minH = Infinity;
  let maxH = -Infinity;

  for (let i = 0; i < heightGrid.length; i++) {
    const h = Number.isFinite(heightGrid[i]) ? heightGrid[i] : -4.8;
    heightGrid[i] = h;
    if (h < minH) minH = h;
    if (h > maxH) maxH = h;
  }

  for (let gz = 0; gz < N; gz++) {
    for (let gx = 0; gx < N; gx++) {
      const idx = gz * N + gx;
      const hL = heightGrid[gz * N + Math.max(0, gx - 1)];
      const hR = heightGrid[gz * N + Math.min(N - 1, gx + 1)];
      const hD = heightGrid[Math.max(0, gz - 1) * N + gx];
      const hU = heightGrid[Math.min(N - 1, gz + 1) * N + gx];

      const nx = (hL - hR) / (2 * step);
      const ny = 1.0;
      const nz = (hD - hU) / (2 * step);
      const inv = 1.0 / (Math.hypot(nx, ny, nz) || 1.0);
      normalData[idx * 3] = nx * inv;
      normalData[idx * 3 + 1] = ny * inv;
      normalData[idx * 3 + 2] = nz * inv;

      const avgN = (hL + hR + hD + hU) * 0.25;
      const concavity = Math.max(0, Math.min(1, (avgN - heightGrid[idx]) * 0.34 + 0.5));
      const normH = Math.max(0, Math.min(1, (heightGrid[idx] + 5) / 108));
      const flow = Math.max(0, Math.min(1, Math.log1p(flowGrid[idx] * 2.6) * 0.46));
      const scree = Math.max(0, Math.min(1, talusGrid[idx] * 0.8 + (1 - protectGrid[idx]) * 0.2));

      splatMask[idx * 4] = Math.round(normH * 255);
      splatMask[idx * 4 + 1] = Math.round(flow * 255);
      splatMask[idx * 4 + 2] = Math.round(concavity * 255);
      splatMask[idx * 4 + 3] = Math.round(scree * 255);
    }
  }

  self.postMessage(
    {
      gridSize: N,
      qualityKey,
      minH,
      maxH,
      heightData: heightGrid,
      normalData,
      splatMask,
    },
    [heightGrid.buffer, normalData.buffer, splatMask.buffer]
  );
};
