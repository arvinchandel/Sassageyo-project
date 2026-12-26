import {
  SLAVA_SLAB_W,
  SLAVA_SLAB_D,
  SLAVA_CRATERS,
  SLAVA_TRENCH_LINES,
  fbm2D,
  smoothstepJS,
  evalSlavaCoastX,
  sampleSlavaHeight,
} from './marleyLoreData.js';

// Off-main-thread Web Worker for Fort Slava coastal hill & trench terrain mesh:
// golden beach apron, rugged cliff strata, mossy hilltop grass, scorched artillery craters,
// carved dark earth trenches, shallow turquoise seabed -> deep Prussian harbor, plus 8-dir HBAO.

function lerpRGB(a, b, t) {
  const k = Math.max(0, Math.min(1, t));
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

function distToPoly(x, z, pts) {
  let minD = 9999;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[i + 1];
    const dx = bx - ax;
    const dz = bz - az;
    const lenSq = dx * dx + dz * dz;
    const t = lenSq > 1e-6 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / lenSq)) : 0;
    const d = Math.hypot(x - (ax + dx * t), z - (az + dz * t));
    if (d < minD) minD = d;
  }
  return minD;
}

// Calibrated linear-space albedos tuned for ACESFilmic + keyLight 2.9 so sand reads warm golden-tan (never white snow)
const COL_TURQUOISE = [0.105, 0.265, 0.345]; // Shallow turquoise harbor shelf
const COL_DEEP_SEA = [0.018, 0.068, 0.118];  // Deep Prussian bay
const COL_WET_SAND = [0.185, 0.118, 0.052];  // Damp golden-brown tidal shoreline sand
const COL_BEACH = [0.345, 0.228, 0.092];     // Warm golden-tan dry coastal sand
const COL_GRASS = [0.125, 0.162, 0.062];     // Dry olive coastal scrub grass
const COL_OCHRE_SOIL = [0.255, 0.168, 0.075];// Sunbaked earth & hillside ochre
const COL_CLIFF_ROCK = [0.195, 0.105, 0.058];// Stratified terracotta cliff face
const COL_CLIFF_BAND = [0.275, 0.155, 0.082];// Lighter sandstone sedimentary stratum
const COL_TRENCH_MUD = [0.082, 0.052, 0.030];// Dark excavated trench mud
const COL_SCORCH = [0.072, 0.048, 0.028];    // Artillery blast crater interior
const COL_COURTYARD = [0.275, 0.242, 0.182]; // Weathered stone courtyard atop Citadel plateau

function speckleHash(x, z) {
  const n = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return n - Math.floor(n);
}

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
  const { gridSize = 192 } = event.data || {};
  const cols = Math.max(64, Math.min(256, gridSize));
  const rows = Math.max(64, Math.min(256, Math.round(gridSize * (SLAVA_SLAB_D / SLAVA_SLAB_W))));
  const count = cols * rows;

  const heightData = new Float32Array(count);
  const normalData = new Float32Array(count * 3);
  const colorData = new Float32Array(count * 3);
  const splatData = new Uint8Array(count * 4);

  const stepX = SLAVA_SLAB_W / (cols - 1);
  const stepZ = SLAVA_SLAB_D / (rows - 1);

  for (let gz = 0; gz < rows; gz++) {
    const z = -SLAVA_SLAB_D * 0.5 + gz * stepZ;
    for (let gx = 0; gx < cols; gx++) {
      const x = -SLAVA_SLAB_W * 0.5 + gx * stepX;
      heightData[gz * cols + gx] = sampleSlavaHeight(x, z);
    }
  }

  let minH = Infinity;
  let maxH = -Infinity;

  for (let gz = 0; gz < rows; gz++) {
    const z = -SLAVA_SLAB_D * 0.5 + gz * stepZ;
    const z0 = Math.max(0, gz - 1);
    const z1 = Math.min(rows - 1, gz + 1);
    for (let gx = 0; gx < cols; gx++) {
      const x = -SLAVA_SLAB_W * 0.5 + gx * stepX;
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

      let occSum = 0;
      for (let d = 0; d < 8; d++) {
        const sx = Math.max(0, Math.min(cols - 1, Math.round(gx + HBAO_DIRS[d][0] * 2.4)));
        const sz = Math.max(0, Math.min(rows - 1, Math.round(gz + HBAO_DIRS[d][1] * 2.4)));
        const rise = heightData[sz * cols + sx] - h;
        if (rise > 0.05) occSum += rise / Math.hypot(rise, 2.4 * stepX);
      }
      const hbao = 1.0 - Math.min(0.46, (occSum / 8.0) * 0.92);

      const coastX = evalSlavaCoastX(z);
      const landDist = coastX - x;
      const slope = 1.0 - Math.max(0, Math.min(1, nny));
      const macro = fbm2D(x * 0.055 + 1.2, z * 0.055 + 3.4, 3);
      const midGrain = (fbm2D(x * 0.28 - 2.3, z * 0.28 + 5.7, 3) - 0.5) * 0.18;
      const fineSpeck = (speckleHash(gx * 1.1, gz * 1.3) - 0.5) * 0.14;
      const totalGrain = midGrain + fineSpeck;

      let col;
      if (landDist <= 0.0) {
        const shallowT = smoothstepJS(-24, 0, landDist);
        col = lerpRGB(COL_DEEP_SEA, COL_TURQUOISE, shallowT * 0.80);
      } else {
        // Base dry hillside grass & sunbaked ochre dirt with pebble grain
        col = lerpRGB(COL_OCHRE_SOIL, COL_GRASS, smoothstepJS(0.32, 0.72, macro));

        // Warm grainy sandy beach with darker damp tidal edge near waterline
        const beachW = 1.0 - smoothstepJS(6, 19, landDist);
        const wetBand = 1.0 - smoothstepJS(0.0, 4.2, landDist);
        const sandTint = lerpRGB(COL_BEACH, COL_WET_SAND, wetBand * 0.85);
        col = lerpRGB(col, sandTint, beachW * 0.94);

        // Stratified rocky terracotta cliff walls with horizontal sedimentary bands
        if (slope > 0.18) {
          const strata = Math.sin(h * 1.85 + macro * 2.2) * 0.5 + 0.5;
          const cliffCol = lerpRGB(COL_CLIFF_ROCK, COL_CLIFF_BAND, smoothstepJS(0.35, 0.75, strata));
          col = lerpRGB(col, cliffCol, smoothstepJS(0.18, 0.46, slope));
        }

        // Summit Citadel courtyard gravel/stone pad
        const dCit = Math.hypot((x + 6) * 0.78, (z + 28) * 1.05);
        if (dCit < 24) {
          col = lerpRGB(col, COL_COURTYARD, (1.0 - smoothstepJS(14, 24, dCit)) * 0.85);
        }

        // Dark excavated earth inside zigzag trenches
        for (let l = 0; l < SLAVA_TRENCH_LINES.length; l++) {
          const td = distToPoly(x, z, SLAVA_TRENCH_LINES[l]);
          if (td < 3.6) {
            col = lerpRGB(col, COL_TRENCH_MUD, (1.0 - smoothstepJS(1.0, 3.6, td)) * 0.92);
          }
        }

        // Scorched earth tinting & ejecta ring inside shell blast craters
        for (let i = 0; i < SLAVA_CRATERS.length; i++) {
          const [cx, cz, cr] = SLAVA_CRATERS[i];
          const d = Math.hypot(x - cx, z - cz);
          if (d < cr * 1.35) {
            col = lerpRGB(col, COL_SCORCH, (1.0 - smoothstepJS(cr * 0.2, cr * 1.25, d)) * 0.85);
          }
        }

        const grainScale = beachW > 0.2 ? totalGrain * 1.25 : totalGrain * 0.9;
        col = [col[0] * hbao * (1.0 + grainScale), col[1] * hbao * (1.0 + grainScale), col[2] * hbao * (1.0 + grainScale)];
      }

      let sR = 0; let sG = 0; let sB = 0; let sA = 0;
      if (landDist <= 0.0) {
        sR = 190; sG = 0; sB = 65; sA = 0;
      } else {
        const sandW = 1.0 - smoothstepJS(6, 20, landDist);
        const rockW = smoothstepJS(0.18, 0.46, slope);
        const dCitS = Math.hypot((x + 6) * 0.78, (z + 28) * 1.05);
        const urbanW = dCitS < 24 ? 1.0 - smoothstepJS(14, 24, dCitS) : 0;
        const grassW = Math.max(0, (1.0 - sandW - rockW - urbanW) * smoothstepJS(0.32, 0.72, macro));
        sR = Math.round(Math.min(1, Math.max(sandW, (1 - grassW - rockW - urbanW) * 0.65)) * 255);
        sG = Math.round(Math.min(1, grassW) * 255);
        sB = Math.round(Math.min(1, rockW) * 255);
        sA = Math.round(Math.min(1, urbanW) * 255);
      }
      const sOff = ((rows - 1 - gz) * cols + gx) * 4;
      splatData[sOff] = sR;
      splatData[sOff + 1] = sG;
      splatData[sOff + 2] = sB;
      splatData[sOff + 3] = sA;

      colorData[idx * 3] = Math.max(0.015, Math.min(1, col[0]));
      colorData[idx * 3 + 1] = Math.max(0.015, Math.min(1, col[1]));
      colorData[idx * 3 + 2] = Math.max(0.015, Math.min(1, col[2]));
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
