import {
  LIBERIO_SLAB_W,
  LIBERIO_SLAB_D,
  fbm2D,
  smoothstepJS,
  evalLiberioCoastX,
  sampleLiberioHeight,
} from './marleyLoreData.js';

// Off-main-thread Web Worker for Liberio Coastal City terrain mesh:
// stratified park lawns, cobblestone avenues, paved quayside apron, sandy shallow seabed -> Prussian harbor,
// plus 8-direction HBAO crevice occlusion and central-difference normals.

function lerpRGB(a, b, t) {
  const k = Math.max(0, Math.min(1, t));
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

// Calibrated linear-space albedos tuned for ACESFilmic + keyLight 2.9 so sand & stone stay rich and warm
const COL_GRASS = [0.118, 0.165, 0.064];       // Lush parkland sage grass
const COL_LAWN_BRIGHT = [0.162, 0.215, 0.085]; // Sunlit grassy park trim
const COL_STREET = [0.195, 0.180, 0.155];      // Cobblestone / paved city boulevard
const COL_PLAZA_SAND = [0.335, 0.228, 0.105];  // Warm grainy dirt schoolyard & Tybur stage sand
const COL_QUAY_STONE = [0.245, 0.228, 0.198];  // Cut-stone harbor quayside deck
const COL_CLIFF_WALL = [0.145, 0.122, 0.098];  // Vertical quay drop & bedrock step
const COL_SAND_BED = [0.185, 0.195, 0.148];    // Shallow sandy harbor bed
const COL_HARBOR_DEEP = [0.018, 0.068, 0.118]; // Deep Prussian harbor bay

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
  const rows = Math.max(64, Math.min(256, Math.round(gridSize * (LIBERIO_SLAB_D / LIBERIO_SLAB_W))));
  const count = cols * rows;

  const heightData = new Float32Array(count);
  const normalData = new Float32Array(count * 3);
  const colorData = new Float32Array(count * 3);
  const splatData = new Uint8Array(count * 4);

  const stepX = LIBERIO_SLAB_W / (cols - 1);
  const stepZ = LIBERIO_SLAB_D / (rows - 1);

  for (let gz = 0; gz < rows; gz++) {
    const z = -LIBERIO_SLAB_D * 0.5 + gz * stepZ;
    for (let gx = 0; gx < cols; gx++) {
      const x = -LIBERIO_SLAB_W * 0.5 + gx * stepX;
      heightData[gz * cols + gx] = sampleLiberioHeight(x, z);
    }
  }

  let minH = Infinity;
  let maxH = -Infinity;

  for (let gz = 0; gz < rows; gz++) {
    const z = -LIBERIO_SLAB_D * 0.5 + gz * stepZ;
    const z0 = Math.max(0, gz - 1);
    const z1 = Math.min(rows - 1, gz + 1);
    for (let gx = 0; gx < cols; gx++) {
      const x = -LIBERIO_SLAB_W * 0.5 + gx * stepX;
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
        const sx = Math.max(0, Math.min(cols - 1, Math.round(gx + HBAO_DIRS[d][0] * 2.2)));
        const sz = Math.max(0, Math.min(rows - 1, Math.round(gz + HBAO_DIRS[d][1] * 2.2)));
        const rise = heightData[sz * cols + sx] - h;
        if (rise > 0.04) occSum += rise / Math.hypot(rise, 2.2 * stepX);
      }
      const hbao = 1.0 - Math.min(0.42, (occSum / 8.0) * 0.9);

      const coastX = evalLiberioCoastX(z);
      const landDist = coastX - x;
      const slope = 1.0 - Math.max(0, Math.min(1, nny));
      const grain = (fbm2D(x * 0.24 + 2.3, z * 0.24 - 4.1, 3) - 0.5) * 0.14 + (speckleHash(gx * 1.1, gz * 1.3) - 0.5) * 0.10;

      let col;
      if (landDist <= 0.0) {
        const shallowT = smoothstepJS(-26, 0, landDist);
        col = lerpRGB(COL_HARBOR_DEEP, COL_SAND_BED, shallowT * 0.72);
      } else {
        // Base paved urban cobblestone across Liberio city core
        col = lerpRGB(COL_STREET, [0.42, 0.39, 0.34], grain + 0.5);

        // Outer green perimeter grass lawns & countryside meadow outside walls
        const outerGrass = Math.max(smoothstepJS(-174, -196, x), smoothstepJS(-108, -134, z), smoothstepJS(58, 86, z) * (1 - smoothstepJS(-34, -14, x)));
        col = lerpRGB(col, COL_GRASS, outerGrass * 0.92);

        // Liberio Hospital shaded garden lawn (-82, -74)
        const dHosp = Math.hypot((x + 82) * 0.78, (z + 74) * 0.92);
        if (dHosp < 24) {
          col = lerpRGB(col, COL_LAWN_BRIGHT, (1.0 - smoothstepJS(16, 24, dHosp)) * 0.88);
        }

        // Tybur Plaza green park lawns ringing the travertine amphitheater (30, -16)
        const dPlaza = Math.hypot(x - 30, z + 16);
        const parkLawn = (1.0 - smoothstepJS(18, 31, dPlaza)) * smoothstepJS(13, 18.5, dPlaza);
        col = lerpRGB(col, COL_LAWN_BRIGHT, parkLawn * 0.90);

        // Sandy stage floor inside Tybur Plaza
        if (dPlaza < 13.5) {
          col = lerpRGB(col, COL_PLAZA_SAND, 1.0 - smoothstepJS(9.5, 13.5, dPlaza));
        }

        // Internment Zone gravel schoolyard courtyard (-104, 14)
        const dYard = Math.hypot((x + 104) * 0.85, (z - 14) * 1.15);
        if (dYard < 18) {
          col = lerpRGB(col, COL_PLAZA_SAND, (1.0 - smoothstepJS(11, 18, dYard)) * 0.88);
        }

        // South Civic Cathedral & Square Park grass (28, 76)
        const dCivicPark = Math.hypot(x - 28, z - 76);
        if (dCivicPark < 16) {
          col = lerpRGB(col, COL_LAWN_BRIGHT, (1.0 - smoothstepJS(9, 16, dCivicPark)) * 0.90);
        }

        // Harbor Quayside granite stone deck apron (landDist 0..32)
        const quayBand = 1.0 - smoothstepJS(18, 34, landDist);
        col = lerpRGB(col, COL_QUAY_STONE, quayBand * 0.88);

        // Steep harbor quay wall / cut face
        if (slope > 0.22) {
          col = lerpRGB(col, COL_CLIFF_WALL, smoothstepJS(0.22, 0.52, slope));
        }

        col = [col[0] * hbao * (1.0 + grain), col[1] * hbao * (1.0 + grain), col[2] * hbao * (1.0 + grain)];
      }

      let sR = 0; let sG = 0; let sB = 0; let sA = 0;
      if (landDist <= 0.0) {
        sR = 175; sG = 0; sB = 80; sA = 0;
      } else {
        const dPlazaS = Math.hypot(x - 30, z + 16);
        const dYardS = Math.hypot((x + 104) * 0.85, (z - 14) * 1.15);
        const dHospS = Math.hypot((x + 82) * 0.78, (z + 74) * 0.92);
        const dCivicParkS = Math.hypot(x - 28, z - 76);
        const sandW = Math.max(
          dPlazaS < 13.5 ? 1 - smoothstepJS(9.5, 13.5, dPlazaS) : 0,
          dYardS < 18 ? 1 - smoothstepJS(11, 18, dYardS) : 0
        );
        const grassW = Math.max(
          smoothstepJS(-174, -196, x),
          smoothstepJS(-108, -134, z),
          smoothstepJS(58, 86, z) * (1 - smoothstepJS(-34, -14, x)),
          dHospS < 24 ? 1 - smoothstepJS(16, 24, dHospS) : 0,
          dCivicParkS < 16 ? 1 - smoothstepJS(9, 16, dCivicParkS) : 0,
          (1 - smoothstepJS(18, 31, dPlazaS)) * smoothstepJS(13, 18.5, dPlazaS)
        );
        const rockW = smoothstepJS(0.22, 0.50, slope);
        const urbanW = Math.max(0.15, 1.0 - Math.max(sandW, grassW, rockW));
        sR = Math.round(Math.min(1, sandW) * 255);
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
