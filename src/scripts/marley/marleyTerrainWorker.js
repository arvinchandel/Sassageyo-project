import {
  MARLEY_SLAB_W,
  MARLEY_SLAB_D,
  fbm2D,
  smoothstepJS,
  evalMarleyLandMask,
  evalMarleyRiverMask,
  sampleMarleyMainlandHeight,
} from './marleyLoreData.js';

// Off-main-thread Web Worker building the Marley Imperial War Table terrain mesh:
// stepped clay-table relief heightfield + 8-direction Horizon-Based Ambient Occlusion (HBAO) +
// Blender-grade matte plaster vertex colors + central-difference normals.

function lerpRGB(a, b, t) {
  const k = Math.max(0, Math.min(1, t));
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

// Normalized sRGB -> linear float approximations tuned for ACESFilmic + keyLight 2.85 (warm golden sand, never snow)
const COL_ABYSS = [0.020, 0.056, 0.098];        // Deep Prussian ocean abyss
const COL_SHELF_MID = [0.058, 0.142, 0.218];    // Mid bathymetric contour shelf
const COL_SHELF_SHALLOW = [0.118, 0.248, 0.335];// Crisp coastal teal shelf
const COL_CREAM = [0.385, 0.285, 0.158];        // Warm sandy lowland buff (zero white blowout)
const COL_SAGE = [0.165, 0.235, 0.105];         // Muted sage fertile river plains
const COL_OCHRE = [0.365, 0.225, 0.088];        // Rich golden desert ochre dunes & hills
const COL_MESA = [0.315, 0.148, 0.068];         // Terracotta sandstone Fort Salta cliffs
const COL_GRANITE = [0.125, 0.140, 0.158];      // Dark carved granite alpine ridge cliffs
const COL_SNOW = [0.805, 0.835, 0.865];         // Crisp frosted white alpine crest snow (peaks only)
const COL_RIVER = [0.062, 0.195, 0.258];        // Deep turquoise river channels

const HBAO_DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [0.707, 0.707],
  [-0.707, 0.707],
  [0.707, -0.707],
  [-0.707, -0.707],
];

self.onmessage = (event) => {
  const { gridSize = 208 } = event.data || {};
  const cols = Math.max(64, Math.min(256, gridSize));
  const rows = Math.max(64, Math.min(256, Math.round(gridSize * (MARLEY_SLAB_D / MARLEY_SLAB_W))));
  const count = cols * rows;

  const heightData = new Float32Array(count);
  const erodeDelta = new Float32Array(count);
  const normalData = new Float32Array(count * 3);
  const colorData = new Float32Array(count * 3);
  const splatData = new Uint8Array(count * 4);

  const stepX = MARLEY_SLAB_W / (cols - 1);
  const stepZ = MARLEY_SLAB_D / (rows - 1);

  for (let gz = 0; gz < rows; gz++) {
    const z = -MARLEY_SLAB_D * 0.5 + gz * stepZ;
    for (let gx = 0; gx < cols; gx++) {
      const x = -MARLEY_SLAB_W * 0.5 + gx * stepX;
      heightData[gz * cols + gx] = sampleMarleyMainlandHeight(x, z);
    }
  }

  // Fast deterministic multi-pass hydraulic runoff gullies + thermal scree smoothing on steep slopes
  for (let pass = 0; pass < 3; pass++) {
    erodeDelta.fill(0);
    for (let gz = 1; gz < rows - 1; gz++) {
      for (let gx = 1; gx < cols - 1; gx++) {
        const idx = gz * cols + gx;
        const h = heightData[idx];
        if (h <= 1.1) continue;

        const hL = heightData[idx - 1];
        const hR = heightData[idx + 1];
        const hU = heightData[idx - cols];
        const hD = heightData[idx + cols];
        const minN = Math.min(hL, hR, hU, hD);
        const lap = (hL + hR + hU + hD) * 0.25 - h;

        // Carve natural dendritic valley gullies where concave & deposit gentle alluvial talus
        const incise = lap > 0.08 ? -Math.min(0.22, lap * 0.28) : 0;
        const talus = h - minN > 2.4 ? -(h - minN - 2.4) * 0.08 : 0;
        erodeDelta[idx] = incise + talus;
      }
    }
    for (let i = 0; i < count; i++) {
      heightData[i] += erodeDelta[i];
    }
  }

  let minH = Infinity;
  let maxH = -Infinity;

  for (let gz = 0; gz < rows; gz++) {
    const z = -MARLEY_SLAB_D * 0.5 + gz * stepZ;
    const z0 = Math.max(0, gz - 1);
    const z1 = Math.min(rows - 1, gz + 1);
    for (let gx = 0; gx < cols; gx++) {
      const x = -MARLEY_SLAB_W * 0.5 + gx * stepX;
      const x0 = Math.max(0, gx - 1);
      const x1 = Math.min(cols - 1, gx + 1);
      const idx = gz * cols + gx;
      const h = heightData[idx];
      if (h < minH) minH = h;
      if (h > maxH) maxH = h;

      const hL = heightData[gz * cols + x0];
      const hR = heightData[gz * cols + x1];
      const hU = heightData[z0 * cols + gx];
      const hD = heightData[z1 * cols + gx];

      const dx = (hR - hL) / ((x1 - x0) * stepX || 1);
      const dz = (hD - hU) / ((z1 - z0) * stepZ || 1);
      const nx = -dx;
      const ny = 1.0;
      const nz = -dz;
      const inv = 1.0 / Math.hypot(nx, ny, nz);
      const nny = ny * inv;

      normalData[idx * 3] = nx * inv;
      normalData[idx * 3 + 1] = nny;
      normalData[idx * 3 + 2] = nz * inv;

      // 8-direction Horizon-Based Ambient Occlusion (HBAO) over heightfield
      let occSum = 0;
      for (let d = 0; d < 8; d++) {
        const dirX = HBAO_DIRS[d][0];
        const dirZ = HBAO_DIRS[d][1];
        let maxSin = 0;
        for (let r = 1; r <= 3; r++) {
          const distStep = r * 2.2;
          const sx = Math.max(0, Math.min(cols - 1, Math.round(gx + dirX * distStep)));
          const sz = Math.max(0, Math.min(rows - 1, Math.round(gz + dirZ * distStep)));
          const sh = heightData[sz * cols + sx];
          const rise = sh - h;
          if (rise > 0.05) {
            const worldD = distStep * stepX;
            const sAng = rise / Math.hypot(rise, worldD);
            if (sAng > maxSin) maxSin = sAng;
          }
        }
        occSum += maxSin;
      }
      const hbao = 1.0 - Math.min(0.46, (occSum / 8.0) * 0.92);

      const slope = 1.0 - Math.max(0, Math.min(1, nny));
      const macro = fbm2D(x * 0.042 + 1.5, z * 0.042 + 2.8, 3);
      const microNoise = (fbm2D(x * 0.24 + 9.1, z * 0.24 - 4.3, 2) - 0.5) * 0.08;
      const wadiCrease = 1.0 - Math.abs(fbm2D(x * 0.14 - 3.7, z * 0.14 + 6.2, 3) * 2 - 1);
      const fineWadiShade = smoothstepJS(0.76, 0.96, wadiCrease) * -0.14;
      const gullyShade = erodeDelta[idx] < -0.015 ? Math.max(-0.32, erodeDelta[idx] * 2.8) : 0;
      const land = evalMarleyLandMask(x, z);

      let col;
      if (land <= 0.0) {
        // Crisp 4-band stepped Prussian-blue bathymetric coastal shelf halos
        const shelfBand = smoothstepJS(-0.58, 0.0, land);
        const stepQuant = Math.floor(shelfBand * 4.0) / 4.0;
        const t = shelfBand * 0.28 + stepQuant * 0.72;
        col = t < 0.50 ? lerpRGB(COL_ABYSS, COL_SHELF_MID, t / 0.50) : lerpRGB(COL_SHELF_MID, COL_SHELF_SHALLOW, (t - 0.50) / 0.50);
        col = [col[0] * (0.86 + hbao * 0.14), col[1] * (0.86 + hbao * 0.14), col[2] * (0.86 + hbao * 0.14)];
      } else {
        // Green lush savanna belt along Lago, Paradis Island, and Fort Slava peninsula; cream/ochre deserts N & SE
        const slavaGreen = Math.exp(-Math.pow((x - 76) / 28, 2) - Math.pow((z - 6) / 20, 2));
        const lagoGreen = Math.exp(-Math.pow((x + 14) / 36, 2) - Math.pow((z - 4) / 24, 2));
        const parGreen = Math.exp(-Math.pow((x + 90) / 22, 2) - Math.pow((z + 68) / 26, 2));
        const southDesert = smoothstepJS(6, 52, z) * smoothstepJS(-25, 45, x) * (1 - slavaGreen * 0.8);
        const northDesert = smoothstepJS(-22, -78, z);

        const greenBias = Math.max(slavaGreen * 0.9, lagoGreen * 0.85, parGreen * 0.92);
        const sageFactor = Math.min(1, (smoothstepJS(0.35, 0.66, macro) * 0.6 + greenBias * 0.75) * (1 - southDesert * 0.82) * (1 - northDesert * 0.55));
        col = lerpRGB(COL_CREAM, COL_SAGE, sageFactor);

        const ochreW = Math.min(1, southDesert * 0.82 + northDesert * 0.45 + smoothstepJS(3.8, 7.6, h) * 0.55);
        col = lerpRGB(col, COL_OCHRE, ochreW);

        // Warm golden beach sand lip along gentle shorelines
        const beachLip = (1.0 - smoothstepJS(0.01, 0.08, land)) * (1 - smoothstepJS(0.18, 0.38, slope)) * (1 - sageFactor * 0.65);
        col = lerpRGB(col, [0.42, 0.285, 0.135], beachLip * 0.58);

        const dSalta = Math.hypot((x - 34) * 0.92, (z - 38) * 1.02);
        if (dSalta < 16.5 && slope > 0.20) {
          col = lerpRGB(col, COL_MESA, smoothstepJS(0.20, 0.44, slope));
        } else {
          const rockW = smoothstepJS(0.22, 0.48, slope) * smoothstepJS(3.8, 8.2, h);
          col = lerpRGB(col, COL_GRANITE, rockW);
        }

        if (dSalta > 16.5) {
          const snowW = smoothstepJS(10.2, 15.6, h + (macro - 0.5) * 2.4) * (1 - smoothstepJS(0.54, 0.82, slope));
          col = lerpRGB(col, COL_SNOW, snowW);
        }

        const riv = evalMarleyRiverMask(x, z);
        if (riv > 0.14) {
          col = lerpRGB(col, COL_RIVER, riv * 0.68);
        }

        const bluffEdge = smoothstepJS(0.15, 0.42, slope) * (1.0 - smoothstepJS(0.0, 0.06, land)) * 0.22;
        const aoCombined = hbao * (1.0 - bluffEdge) * (1.0 + microNoise + gullyShade + fineWadiShade);
        col = [col[0] * aoCombined, col[1] * aoCombined, col[2] * aoCombined];
      }

      let sR = 0; let sG = 0; let sB = 0; let sA = 0;
      if (land <= 0.0) {
        sR = 140; sG = 20; sB = 95; sA = 0;
      } else {
        const rockWeight = Math.min(1, smoothstepJS(0.20, 0.50, slope) * smoothstepJS(3.2, 8.0, h));
        const greenWeight = Math.max(
          Math.exp(-Math.pow((x - 76) / 28, 2) - Math.pow((z - 6) / 20, 2)) * 0.9,
          Math.exp(-Math.pow((x + 14) / 36, 2) - Math.pow((z - 4) / 24, 2)) * 0.85,
          Math.exp(-Math.pow((x + 90) / 22, 2) - Math.pow((z + 68) / 26, 2)) * 0.92
        );
        const sandWeight = Math.max(0.15, 1.0 - greenWeight - rockWeight);
        sR = Math.round(Math.min(1, sandWeight) * 255);
        sG = Math.round(Math.min(1, greenWeight) * 255);
        sB = Math.round(Math.min(1, rockWeight) * 255);
        sA = Math.round(Math.min(1, smoothstepJS(10.8, 16.0, h) * 0.5) * 255);
      }
      const sOff = ((rows - 1 - gz) * cols + gx) * 4;
      splatData[sOff] = sR;
      splatData[sOff + 1] = sG;
      splatData[sOff + 2] = sB;
      splatData[sOff + 3] = sA;

      colorData[idx * 3] = Math.max(0.01, Math.min(1, col[0]));
      colorData[idx * 3 + 1] = Math.max(0.01, Math.min(1, col[1]));
      colorData[idx * 3 + 2] = Math.max(0.01, Math.min(1, col[2]));
    }
  }

  self.postMessage(
    {
      cols,
      rows,
      heightData,
      normalData,
      colorData,
      splatData,
      minH,
      maxH,
    },
    [heightData.buffer, normalData.buffer, colorData.buffer, splatData.buffer]
  );
};
