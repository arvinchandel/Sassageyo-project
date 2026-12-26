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

const COL_GRASS = [0.225, 0.305, 0.148];       // Lush parkland sage grass
const COL_LAWN_BRIGHT = [0.295, 0.382, 0.185]; // Sunlit grassy park trim
const COL_STREET = [0.345, 0.325, 0.288];      // Cobblestone / paved city boulevard
const COL_PLAZA_SAND = [0.585, 0.495, 0.348];  // Internment schoolyard & Tybur stage dirt
const COL_QUAY_STONE = [0.425, 0.405, 0.365];  // Cut-stone harbor quayside deck
const COL_CLIFF_WALL = [0.245, 0.215, 0.182];  // Vertical quay drop & bedrock step
const COL_SAND_BED = [0.295, 0.325, 0.285];    // Shallow sandy harbor bed
const COL_HARBOR_DEEP = [0.025, 0.088, 0.145]; // Deep Prussian harbor bay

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
      const grain = (fbm2D(x * 0.16 + 2.3, z * 0.16 - 4.1, 3) - 0.5) * 0.08;

      let col;
      if (landDist <= 0.0) {
        const shallowT = smoothstepJS(-26, 0, landDist);
        col = lerpRGB(COL_HARBOR_DEEP, COL_SAND_BED, shallowT * 0.72);
      } else {
        // Base paved urban cobblestone across Liberio city core
        col = lerpRGB(COL_STREET, [0.42, 0.39, 0.34], grain + 0.5);

        // Outer green perimeter grass lawns & back hills
        const outerGrass = Math.max(smoothstepJS(-86, -112, x), smoothstepJS(-56, -78, z));
        col = lerpRGB(col, COL_GRASS, outerGrass * 0.88);

        // Tybur Plaza green park lawns ringing the travertine amphitheater (16, 2)
        const dPlaza = Math.hypot(x - 16, z - 2);
        const parkLawn = (1.0 - smoothstepJS(13, 21, dPlaza)) * smoothstepJS(9.5, 13.5, dPlaza);
        col = lerpRGB(col, COL_LAWN_BRIGHT, parkLawn * 0.85);

        // Sandy stage pit inside Tybur arena
        if (dPlaza < 9.5) {
          col = lerpRGB(col, COL_PLAZA_SAND, 1.0 - smoothstepJS(6.5, 9.5, dPlaza));
        }

        // Internment Zone gravel schoolyard courtyard (-58, -18)
        const dYard = Math.hypot((x + 58) * 0.85, (z + 18) * 1.15);
        if (dYard < 11) {
          col = lerpRGB(col, COL_PLAZA_SAND, (1.0 - smoothstepJS(6, 11, dYard)) * 0.88);
        }

        // Harbor Quayside granite stone deck apron (landDist 0..22)
        const quayBand = 1.0 - smoothstepJS(16, 25, landDist);
        col = lerpRGB(col, COL_QUAY_STONE, quayBand * 0.85);

        // Steep harbor quay wall / cut face
        if (slope > 0.22) {
          col = lerpRGB(col, COL_CLIFF_WALL, smoothstepJS(0.22, 0.52, slope));
        }

        col = [col[0] * hbao * (1.0 + grain), col[1] * hbao * (1.0 + grain), col[2] * hbao * (1.0 + grain)];
      }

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
      minH,
      maxH,
    },
    [heightData.buffer, normalData.buffer, colorData.buffer]
  );
};
