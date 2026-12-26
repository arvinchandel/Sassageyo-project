// Procedural Architecture Shape Grammar & Multi-Part Instanced Mesh Templates
// Splits medieval/European urban districts, noble guild manors, fortified gate keeps,
// wall towers, rural farmsteads, and canon hero citadels into reusable low-draw-call templates.

import * as THREE from 'three';
import {
  WALL_MARIA_R,
  WALL_ROSE_R,
  WALL_SINA_R,
  WALL_HEIGHT,
  WALL_DISTRICTS,
  getRiverCenterX,
} from './paradisLoreData.js';
import {
  sdfWallMasonry,
  sdfRiver,
  sdfRoads,
  canPlaceBuilding,
  evalUrbanOrientation,
} from './paradisSdf.js';

// Dependency-free non-indexed geometry merger normalizing position, normal & uv
export function mergeGeometriesClean(geometries) {
  const nonIdx = geometries.map((g) => (g.index ? g.toNonIndexed() : g.clone()));
  let totalVerts = 0;
  for (let i = 0; i < nonIdx.length; i++) {
    if (!nonIdx[i].attributes.normal) nonIdx[i].computeVertexNormals();
    totalVerts += nonIdx[i].attributes.position.count;
  }

  const posArr = new Float32Array(totalVerts * 3);
  const normArr = new Float32Array(totalVerts * 3);
  const uvArr = new Float32Array(totalVerts * 2);

  let offset3 = 0;
  let offset2 = 0;
  for (let i = 0; i < nonIdx.length; i++) {
    const g = nonIdx[i];
    const p = g.attributes.position;
    const n = g.attributes.normal;
    const u = g.attributes.uv;
    posArr.set(p.array, offset3);
    normArr.set(n.array, offset3);
    if (u && u.array.length >= p.count * 2) {
      uvArr.set(u.array.subarray(0, p.count * 2), offset2);
    }
    offset3 += p.count * 3;
    offset2 += p.count * 2;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normArr, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
  merged.computeBoundingSphere();
  return merged;
}

// Create a steep pitched European gable roof prism centered at y=0..height
function buildPitchedGableRoof(w, h, d) {
  const geo = new THREE.CylinderGeometry(0.02, 1.0, d, 3, 1);
  // Rotate triangular prism horizontally so ridge runs along Z or X
  geo.rotateZ(Math.PI / 2);
  geo.scale(w * 0.54, h * 1.15, d * 0.52);
  //Wait: orient triangular prism: Box-like gable prism built cleanly with 6-vertex ExtrudeGeometry for crisp normals/UVs
  geo.dispose();

  const hw = w * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(0, h);
  shape.closePath();

  const extrude = new THREE.ExtrudeGeometry(shape, {
    depth: d,
    bevelEnabled: false,
    steps: 1,
  });
  extrude.translate(0, 0, -d * 0.5);
  extrude.computeVertexNormals();
  return extrude;
}

// Triangular gable wall section (stucco/timber wall end sitting atop rectangular story) with normalized [0..1] UVs
function buildGableWallSection(w, baseY, peakH, d) {
  const hw = w * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(0, peakH);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false, steps: 1 });
  geo.translate(0, baseY, -d * 0.5);
  geo.computeVertexNormals();
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    uv.setXY(i, (px / Math.max(0.1, w)) + 0.5 + (pz / Math.max(0.1, d)) * 0.35, (py - baseY) / Math.max(0.1, peakH) * 0.45);
  }
  uv.needsUpdate = true;
  return geo;
}

// Dual overhanging pitched roof slabs + ridge cap beam (clean Box UVs for crisp shingled tile courses!)
function buildOverhangingPitchedRoof(w, dropH, d, overhangX = 0.22, overhangZ = 0.16, peakY = 0.02) {
  const halfW = w * 0.5 + overhangX;
  const totalDrop = dropH * (halfW / Math.max(0.1, w * 0.5));
  const slopeLen = Math.hypot(halfW, totalDrop);
  const angle = Math.atan2(totalDrop, halfW);
  const roofDepth = d + overhangZ * 2;
  const midY = peakY - totalDrop * 0.5;

  const leftSlope = new THREE.BoxGeometry(slopeLen, 0.11, roofDepth);
  leftSlope.rotateZ(angle);
  leftSlope.translate(-halfW * 0.5, midY, 0);

  const rightSlope = new THREE.BoxGeometry(slopeLen, 0.11, roofDepth);
  rightSlope.rotateZ(-angle);
  rightSlope.translate(halfW * 0.5, midY, 0);

  const ridgeBeam = new THREE.BoxGeometry(0.16, 0.12, roofDepth + 0.04);
  ridgeBeam.translate(0, peakY + 0.02, 0);

  return [leftSlope, rightSlope, ridgeBeam];
}

// Builds split-grammar paired body + roof geometries for 7 detailed architectural house & church archetypes
export function createArchitectureArchetypeGeos() {
  // 1. EUROPEAN JETTY TOWNHOUSE (ashlar plinth + overhanging timber story + gable wall ends + entry porch)
  const thBase = new THREE.BoxGeometry(1.26, 0.28, 1.08);
  thBase.translate(0, 0.14, 0);
  const thUpper = new THREE.BoxGeometry(1.38, 0.40, 1.20);
  thUpper.translate(0, 0.48, 0);
  const thGable = buildGableWallSection(1.38, 0.68, 0.32, 1.20);
  const thPorch = new THREE.BoxGeometry(0.46, 0.30, 0.22);
  thPorch.translate(0, 0.15, 0.64);
  const townhouseWallGeo = mergeGeometriesClean([thBase, thUpper, thGable, thPorch]);

  const thSlopes = buildOverhangingPitchedRoof(1.38, 0.32, 1.20, 0.20, 0.16, 0.02);
  const thDormerL = new THREE.BoxGeometry(0.38, 0.20, 0.32);
  thDormerL.translate(-0.34, -0.14, 0.18);
  const thDormerR = new THREE.BoxGeometry(0.38, 0.20, 0.32);
  thDormerR.translate(0.34, -0.14, -0.18);
  const thChimney = new THREE.BoxGeometry(0.18, 0.38, 0.18);
  thChimney.translate(0.32, 0.04, 0.26);
  const townhouseRoofGeo = mergeGeometriesClean([...thSlopes, thDormerL, thDormerR, thChimney]);

  // 2. NOBLE GUILD MANOR (L-shaped courtyard wings + gable ends + hexagonal stair turret + portico)
  const gmWingA = new THREE.BoxGeometry(1.74, 0.68, 1.04);
  gmWingA.translate(0, 0.34, -0.2);
  const gmGableA = buildGableWallSection(1.74, 0.68, 0.32, 1.04);
  gmGableA.translate(0, 0, -0.2);
  const gmWingB = new THREE.BoxGeometry(0.98, 0.64, 1.50);
  gmWingB.translate(0.42, 0.32, 0.35);
  const gmGableB = buildGableWallSection(1.50, 0.64, 0.30, 0.98);
  gmGableB.rotateY(Math.PI * 0.5);
  gmGableB.translate(0.42, 0, 0.35);
  const gmTurret = new THREE.CylinderGeometry(0.30, 0.34, 0.88, 6);
  gmTurret.translate(-0.56, 0.44, 0.28);
  const gmPortico = new THREE.BoxGeometry(0.62, 0.34, 0.34);
  gmPortico.translate(-0.15, 0.17, 0.50);
  const manorWallGeo = mergeGeometriesClean([gmWingA, gmGableA, gmWingB, gmGableB, gmTurret, gmPortico]);

  const gmRoofA = buildOverhangingPitchedRoof(1.74, 0.32, 1.04, 0.18, 0.14, 0.02);
  gmRoofA.forEach((p) => p.translate(0, 0, -0.2));
  const gmRoofB = buildOverhangingPitchedRoof(1.50, 0.30, 0.98, 0.16, 0.14, -0.04);
  gmRoofB.forEach((p) => {
    p.rotateY(Math.PI * 0.5);
    p.translate(0.42, 0, 0.35);
  });
  const gmDormer = new THREE.ConeGeometry(0.40, 0.58, 6);
  gmDormer.translate(-0.56, 0.16, 0.28);
  const gmChimney = new THREE.BoxGeometry(0.20, 0.42, 0.20);
  gmChimney.translate(0.52, 0.05, -0.32);
  const manorRoofGeo = mergeGeometriesClean([...gmRoofA, ...gmRoofB, gmDormer, gmChimney]);

  // 3. FORTIFIED WALL WATCHTOWER (tapered octagonal stone shaft + cantilevered corbel gallery + spire & finial)
  const wtShaft = new THREE.CylinderGeometry(0.72, 0.88, 0.82, 8);
  wtShaft.translate(0, 0.41, 0);
  const wtGallery = new THREE.BoxGeometry(1.58, 0.22, 1.58);
  wtGallery.translate(0, 0.90, 0);
  const towerWallGeo = mergeGeometriesClean([wtShaft, wtGallery]);

  const wtSpire = new THREE.ConeGeometry(1.08, 1.28, 8);
  wtSpire.translate(0, 0.64, 0);
  const wtFinial = new THREE.CylinderGeometry(0.05, 0.08, 0.56, 5);
  wtFinial.translate(0, 1.44, 0);
  const towerRoofGeo = mergeGeometriesClean([wtSpire, wtFinial]);

  // 4. RURAL FARMSTEAD COMPLEX (stone cottage + long pitched barn + grain silo + fenced paddock)
  const fmHouse = new THREE.BoxGeometry(1.20, 0.52, 1.00);
  fmHouse.translate(-0.35, 0.26, 0);
  const fmHouseGable = buildGableWallSection(1.20, 0.52, 0.26, 1.00);
  fmHouseGable.translate(-0.35, 0, 0);
  const fmBarn = new THREE.BoxGeometry(1.62, 0.50, 1.12);
  fmBarn.translate(0.45, 0.25, 0.55);
  const fmBarnGable = buildGableWallSection(1.62, 0.50, 0.28, 1.12);
  fmBarnGable.translate(0.45, 0, 0.55);
  const fmSilo = new THREE.CylinderGeometry(0.32, 0.34, 0.96, 10);
  fmSilo.translate(1.18, 0.48, -0.28);
  const fmFence = new THREE.BoxGeometry(1.1, 0.18, 0.10);
  fmFence.translate(-0.45, 0.09, 0.78);
  const farmWallGeo = mergeGeometriesClean([fmHouse, fmHouseGable, fmBarn, fmBarnGable, fmSilo, fmFence]);

  const fmRoofA = buildOverhangingPitchedRoof(1.20, 0.26, 1.00, 0.16, 0.14, -0.20);
  fmRoofA.forEach((p) => p.translate(-0.35, 0, 0));
  const fmRoofB = buildOverhangingPitchedRoof(1.62, 0.28, 1.12, 0.18, 0.14, -0.20);
  fmRoofB.forEach((p) => p.translate(0.45, 0, 0.55));
  const fmSiloCap = new THREE.ConeGeometry(0.37, 0.36, 10);
  fmSiloCap.translate(1.18, 0.10, -0.28);
  const farmRoofGeo = mergeGeometriesClean([...fmRoofA, ...fmRoofB, fmSiloCap]);

  // 5. GOTHIC DISTRICT CHURCH / CHAPEL (Latin cross nave + gable ends + transepts + apse + belfry spire & cross)
  const chNave = new THREE.BoxGeometry(1.06, 0.68, 2.02);
  chNave.translate(0, 0.34, 0);
  const chNaveGable = buildGableWallSection(1.06, 0.68, 0.32, 2.02);
  const chTransept = new THREE.BoxGeometry(2.04, 0.64, 0.70);
  chTransept.translate(0, 0.32, 0.16);
  const chTranseptGable = buildGableWallSection(0.70, 0.64, 0.28, 2.04);
  chTranseptGable.rotateY(Math.PI * 0.5);
  chTranseptGable.translate(0, 0, 0.16);
  const chApse = new THREE.CylinderGeometry(0.44, 0.48, 0.76, 8);
  chApse.translate(0, 0.38, 1.04);
  const chPortal = new THREE.BoxGeometry(0.68, 0.56, 0.32);
  chPortal.translate(0, 0.28, -1.10);
  const chTowerBase = new THREE.BoxGeometry(0.58, 1.0, 0.58);
  chTowerBase.translate(0, 0.5, -0.78);
  const churchWallGeo = mergeGeometriesClean([chNave, chNaveGable, chTransept, chTranseptGable, chApse, chPortal, chTowerBase]);

  const chNaveRoof = buildOverhangingPitchedRoof(1.06, 0.32, 2.02, 0.16, 0.12, 0.02);
  const chTranseptRoof = buildOverhangingPitchedRoof(0.70, 0.28, 2.04, 0.14, 0.12, -0.06);
  chTranseptRoof.forEach((p) => {
    p.rotateY(Math.PI * 0.5);
    p.translate(0, 0, 0.16);
  });
  const chApseCap = new THREE.ConeGeometry(0.50, 0.38, 8);
  chApseCap.translate(0, -0.05, 1.04);
  const chBelfry = new THREE.BoxGeometry(0.52, 0.68, 0.52);
  chBelfry.translate(0, 0.34, -0.78);
  const chSpire = new THREE.ConeGeometry(0.42, 1.24, 8);
  chSpire.translate(0, 1.30, -0.78);
  const chCrossV = new THREE.BoxGeometry(0.06, 0.28, 0.06);
  chCrossV.translate(0, 2.02, -0.78);
  const chCrossH = new THREE.BoxGeometry(0.18, 0.05, 0.06);
  chCrossH.translate(0, 2.07, -0.78);
  const churchRoofGeo = mergeGeometriesClean([...chNaveRoof, ...chTranseptRoof, chApseCap, chBelfry, chSpire, chCrossV, chCrossH]);

  // 6. CROW-STEPPED MERCHANT WORKSHOP (deep rowhouse + gable wall + timber shopfront awning + stepped facade)
  const gcPlinth = new THREE.BoxGeometry(1.16, 0.28, 1.46);
  gcPlinth.translate(0, 0.14, 0);
  const gcUpper = new THREE.BoxGeometry(1.24, 0.40, 1.52);
  gcUpper.translate(0, 0.48, 0);
  const gcGable = buildGableWallSection(1.24, 0.68, 0.32, 1.52);
  const gcStepA = new THREE.BoxGeometry(0.68, 0.18, 0.12);
  gcStepA.translate(0, 0.90, 0.72);
  const gcAwning = new THREE.BoxGeometry(1.14, 0.07, 0.36);
  gcAwning.rotateX(0.32);
  gcAwning.translate(0, 0.28, 0.86);
  const gableWallGeo = mergeGeometriesClean([gcPlinth, gcUpper, gcGable, gcStepA, gcAwning]);

  const gcSlopes = buildOverhangingPitchedRoof(1.24, 0.32, 1.52, 0.18, 0.16, 0.02);
  const gcChimney = new THREE.BoxGeometry(0.18, 0.36, 0.18);
  gcChimney.translate(-0.32, 0.04, -0.35);
  const gableRoofGeo = mergeGeometriesClean([...gcSlopes, gcChimney]);

  // 7. OUTER SUBURB VILLA / TAVERN LODGE (wide horizontal hall + gable wing + covered veranda + overhanging hip roof)
  const ovHall = new THREE.BoxGeometry(1.86, 0.68, 1.12);
  ovHall.translate(0, 0.34, 0);
  const ovGable = buildGableWallSection(1.86, 0.68, 0.32, 1.12);
  const ovVeranda = new THREE.BoxGeometry(1.62, 0.32, 0.40);
  ovVeranda.translate(0, 0.16, 0.72);
  const ovAnnex = new THREE.BoxGeometry(0.84, 0.60, 0.92);
  ovAnnex.translate(-0.56, 0.30, -0.64);
  const ovAnnexGable = buildGableWallSection(0.84, 0.60, 0.24, 0.92);
  ovAnnexGable.translate(-0.56, 0, -0.64);
  const villaWallGeo = mergeGeometriesClean([ovHall, ovGable, ovVeranda, ovAnnex, ovAnnexGable]);

  const ovMainSlopes = buildOverhangingPitchedRoof(1.86, 0.32, 1.12, 0.22, 0.18, 0.02);
  const ovVerandaRoof = buildOverhangingPitchedRoof(1.62, 0.14, 0.42, 0.12, 0.10, -0.52);
  ovVerandaRoof.forEach((p) => p.translate(0, 0, 0.72));
  const ovAnnexSlopes = buildOverhangingPitchedRoof(0.84, 0.24, 0.92, 0.14, 0.12, -0.14);
  ovAnnexSlopes.forEach((p) => p.translate(-0.56, 0, -0.64));
  const ovChimney = new THREE.BoxGeometry(0.22, 0.42, 0.22);
  ovChimney.translate(0.54, 0.02, -0.15);
  const villaRoofGeo = mergeGeometriesClean([...ovMainSlopes, ...ovVerandaRoof, ...ovAnnexSlopes, ovChimney]);

  return {
    townhouseWallGeo,
    townhouseRoofGeo,
    manorWallGeo,
    manorRoofGeo,
    towerWallGeo,
    towerRoofGeo,
    farmWallGeo,
    farmRoofGeo,
    churchWallGeo,
    churchRoofGeo,
    gableWallGeo,
    gableRoofGeo,
    villaWallGeo,
    villaRoofGeo,
  };
}

// Shape-grammar urban city generator respecting SDF walls, streets, river & district hierarchy
export function generateShapeGrammarCityLayouts(sampleHeight, preset, rng) {
  const townhouses = [];
  const manors = [];
  const watchtowers = [];
  const farmsteads = [];
  const churches = [];
  const gableShops = [];
  const outerVillas = [];

  // 1. Concentric & radial city block split-grammar inside all 13 walled districts
  WALL_DISTRICTS.forEach((spec) => {
    const countTarget = Math.round(spec.houses * preset.houseScale);
    const isMitras = spec.id === 'mitras';
    let placed = 0;
    let attempts = 0;

    while (placed < countTarget && attempts < countTarget * 5) {
      attempts++;
      const ang = rng() * Math.PI * 2;
      let rad;
      if (isMitras) {
        // Dense concentric terraced avenues filling inside Wall Sina (4 distinct urban belts separated by avenues)
        const ringBand = rng();
        rad =
          ringBand < 0.20
            ? 11.4 + rng() * 9.0
            : ringBand < 0.48
              ? 25.0 + rng() * 16.5
              : ringBand < 0.76
                ? 46.2 + rng() * 9.5
                : 60.2 + rng() * 9.5;
      } else {
        rad = 1.3 + Math.sqrt(rng()) * spec.radius * 0.88;
      }

      const bx = spec.x + Math.cos(ang) * rad;
      const bz = spec.z + Math.sin(ang) * rad;
      if (!canPlaceBuilding(bx, bz, isMitras ? 2.1 : 1.65)) continue;

      const rotY = evalUrbanOrientation(bx, bz, spec) + (rng() - 0.5) * 0.14;
      const roll = rng();

      const manorChance = isMitras ? 0.18 : spec.wall === 'Wall Sina' ? 0.14 : 0.08;
      const towerChance = isMitras ? 0.035 : 0.03;
      const gableChance = isMitras ? 0.24 : 0.26;
      const villaChance = isMitras ? 0.06 : 0.18;

      if (roll < towerChance) {
        watchtowers.push({
          bx,
          bz,
          sx: 1.05 + rng() * 0.35,
          sy: (isMitras ? 4.0 : 3.2) + rng() * 1.4,
          sz: 1.05 + rng() * 0.35,
          rh: 1.2 + rng() * 0.35,
          rotY,
          isSlate: true,
        });
      } else if (roll < towerChance + manorChance) {
        const sy = (isMitras ? 1.85 : 1.50) + rng() * 0.85;
        manors.push({
          bx,
          bz,
          sx: (isMitras ? 1.45 : 1.25) + rng() * 0.42,
          sy,
          sz: (isMitras ? 1.45 : 1.25) + rng() * 0.42,
          rh: sy * (0.94 + rng() * 0.14),
          rotY,
          isTerracotta: rng() < 0.58,
          warmWall: rng() > 0.35,
        });
      } else if (roll < towerChance + manorChance + gableChance) {
        const sy = (isMitras ? 1.65 : 1.35) + rng() * 0.80;
        gableShops.push({
          bx,
          bz,
          sx: (isMitras ? 1.42 : 1.22) + rng() * 0.40,
          sy,
          sz: (isMitras ? 1.48 : 1.28) + rng() * 0.42,
          rh: sy * (0.96 + rng() * 0.12),
          rotY,
          isTerracotta: rng() < 0.68,
          warmWall: rng() > 0.4,
        });
      } else if (roll < towerChance + manorChance + gableChance + villaChance) {
        const sy = 1.25 + rng() * 0.65;
        outerVillas.push({
          bx,
          bz,
          sx: 1.32 + rng() * 0.42,
          sy,
          sz: 1.26 + rng() * 0.38,
          rh: sy * (0.94 + rng() * 0.12),
          rotY,
          isTerracotta: rng() < 0.62,
          warmWall: rng() > 0.45,
        });
      } else {
        const sy = (isMitras ? 1.55 : 1.25) + rng() * 0.85;
        townhouses.push({
          bx,
          bz,
          sx: (isMitras ? 1.48 : 1.28) + rng() * 0.45,
          sy,
          sz: (isMitras ? 1.38 : 1.22) + rng() * 0.42,
          rh: sy * (0.95 + rng() * 0.14),
          rotY,
          isTerracotta: rng() < 0.76,
          warmWall: rng() > 0.45,
        });
      }
      placed++;
    }
  });

  // 2. Gothic District Churches inside Mitras neighborhoods, gate towns, and rural parishes
  const churchSpots = [
    { x: -32, z: -18, rotY: 0.3, sc: 1.35, sy: 2.8 },
    { x: 34, z: 16, rotY: -0.5, sc: 1.30, sy: 2.7 },
    { x: -28, z: 32, rotY: 1.1, sc: 1.25, sy: 2.6 },
    { x: 52, z: -26, rotY: -1.1, sc: 1.20, sy: 2.5 },
    { x: -54, z: -8, rotY: 1.4, sc: 1.18, sy: 2.4 },
    { x: 18, z: 54, rotY: 0.2, sc: 1.22, sy: 2.5 },
    { x: 4, z: WALL_MARIA_R + 7.5, rotY: 0.0, sc: 1.22, sy: 2.5 },   // Shiganshina Parish Church
    { x: -5, z: WALL_ROSE_R + 7.0, rotY: 0.25, sc: 1.25, sy: 2.6 },  // Trost Parish Church
    { x: WALL_SINA_R + 6.5, z: -4, rotY: -1.4, sc: 1.25, sy: 2.6 },  // Stohess Parish Church
    { x: -4, z: WALL_SINA_R + 6.2, rotY: 0.1, sc: 1.15, sy: 2.3 },   // Ehrmich Chapel
    { x: WALL_ROSE_R + 6.0, z: 4, rotY: -1.5, sc: 1.15, sy: 2.3 },   // Karanese Chapel
    { x: -WALL_ROSE_R - 6.0, z: -3, rotY: 1.5, sc: 1.15, sy: 2.3 },  // Krolva Chapel
    { x: -WALL_SINA_R - 6.0, z: 3, rotY: 1.6, sc: 1.15, sy: 2.3 },   // Yarckel Chapel
    { x: 4, z: -WALL_SINA_R - 6.0, rotY: 3.1, sc: 1.15, sy: 2.3 },   // Orvud Chapel
    { x: 52, z: 90, rotY: -0.6, sc: 1.15, sy: 2.3 },                 // Historia's Orphanage Chapel
    { x: 38, z: 134, rotY: 0.4, sc: 1.12, sy: 2.2 },                 // Ragako Village Church
    { x: -64, z: 136, rotY: -0.4, sc: 1.12, sy: 2.2 },               // Dauper Village Church
  ];
  churchSpots.forEach((cs) => {
    churches.push({
      bx: cs.x,
      bz: cs.z,
      sx: cs.sc,
      sy: cs.sy,
      sz: cs.sc,
      rh: cs.sy * 0.96,
      rotY: cs.rotY,
      isSlate: true,
      isChurchStone: true,
    });
  });

  // 3. Outer Countryside Villages & Suburban Clusters (outside Mitras across Rose & Maria rings)
  const outerHamlets = [
    { x: 38, z: 134, radius: 14, count: 34 },   // Ragako Village
    { x: -64, z: 136, radius: 13, count: 30 },  // Dauper Village
    { x: -94, z: 102, radius: 13, count: 32 },  // 104th Training Corps Barracks
    { x: -16, z: 105, radius: 12, count: 28 },  // Trost North Canal Suburb
    { x: 14, z: 144, radius: 12, count: 30 },   // Shiganshina Inner Approach Town
    { x: 132, z: 14, radius: 13, count: 28 },   // Karanese Eastern Staging Hamlet
    { x: 96, z: 22, radius: 12, count: 28 },    // Stohess Outer Suburb
    { x: -96, z: -22, radius: 11, count: 24 },  // Yarckel Outer Mill Quarter
  ];
  outerHamlets.forEach((hm) => {
    const target = Math.round(hm.count * preset.houseScale);
    let placed = 0;
    let tries = 0;
    while (placed < target && tries < target * 5) {
      tries++;
      const a = rng() * Math.PI * 2;
      const rad = 2.0 + Math.sqrt(rng()) * hm.radius;
      const bx = hm.x + Math.cos(a) * rad;
      const bz = hm.z + Math.sin(a) * rad;
      if (!canPlaceBuilding(bx, bz, 2.0)) continue;
      const rotY = evalUrbanOrientation(bx, bz, { id: 'hamlet', x: hm.x, z: hm.z }) + (rng() - 0.5) * 0.4;
      const rRoll = rng();
      if (rRoll < 0.44) {
        const sy = 1.25 + rng() * 0.55;
        outerVillas.push({
          bx,
          bz,
          sx: 1.32 + rng() * 0.42,
          sy,
          sz: 1.26 + rng() * 0.38,
          rh: sy * (0.94 + rng() * 0.12),
          rotY,
          isTerracotta: rng() < 0.65,
          warmWall: rng() > 0.38,
        });
      } else if (rRoll < 0.76) {
        const sy = 1.25 + rng() * 0.65;
        gableShops.push({
          bx,
          bz,
          sx: 1.24 + rng() * 0.38,
          sy,
          sz: 1.30 + rng() * 0.40,
          rh: sy * (0.95 + rng() * 0.12),
          rotY,
          isTerracotta: rng() < 0.72,
          warmWall: rng() > 0.45,
        });
      } else {
        const sy = 1.20 + rng() * 0.70;
        townhouses.push({
          bx,
          bz,
          sx: 1.26 + rng() * 0.38,
          sy,
          sz: 1.20 + rng() * 0.36,
          rh: sy * (0.95 + rng() * 0.12),
          rotY,
          isTerracotta: rng() < 0.78,
          warmWall: rng() > 0.42,
        });
      }
      placed++;
    }
  });

  // 4. Grammar rule: Flanking Gatehouse Twin Watchtowers at every major wall portal
  WALL_DISTRICTS.filter((d) => d.bastion).forEach((d) => {
    const r = Math.hypot(d.x, d.z);
    const nx = d.x / Math.max(1, r);
    const nz = d.z / Math.max(1, r);
    // Tangent along wall to flank gate portal left/right
    const tx = -nz;
    const tz = nx;
    const gateRadius = r + 5.2;
    [-4.8, 4.8].forEach((side) => {
      const gx = nx * (r - 5.2) + tx * side;
      const gz = nz * (r - 5.2) + tz * side;
      watchtowers.push({
        bx: gx,
        bz: gz,
        sx: 1.55,
        sy: WALL_HEIGHT + 2.6,
        sz: 1.55,
        rh: 2.3,
        rotY: Math.atan2(nx, nz),
        isSlate: true,
        isWallPortal: true,
        wallCenterR: gateRadius,
      });
    });
  });

  // Mitras Inner Royal Citadel 8-tower octagonal ring framing the royal palace dome
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    watchtowers.push({
      bx: Math.cos(a) * 20.6,
      bz: Math.sin(a) * 20.6,
      sx: 1.15,
      sy: 6.2,
      sz: 1.15,
      rh: 1.35,
      rotY: a,
      isSlate: false,
    });
  }

  // 5. Rural Agricultural Farmstead Grammar in Sina-Rose & Rose-Maria rings
  const farmCount = Math.round(92 * preset.houseScale);
  let fTries = 0;
  while (farmsteads.length < farmCount && fTries < farmCount * 6) {
    fTries++;
    const ringPick = rng() < 0.42 ? 1 : 2;
    const rMin = ringPick === 1 ? WALL_SINA_R + 7.5 : WALL_ROSE_R + 7.5;
    const rMax = ringPick === 1 ? WALL_ROSE_R - 7.5 : WALL_MARIA_R - 7.5;
    const ang = rng() * Math.PI * 2;
    const rad = rMin + rng() * (rMax - rMin);
    const fx = Math.cos(ang) * rad;
    const fz = Math.sin(ang) * rad;
    if (sdfWallMasonry(fx, fz) < 5.0) continue;
    if (sdfRiver(fx, fz) < 5.5) continue;
    if (sdfRoads(fx, fz) < 3.2) continue;
    const fy = sampleHeight(fx, fz);
    if (fy < 2.2 || fy > 15.0) continue;

    // Align barn/cottage to farmland parcel grid axis
    const rotY = Math.floor(rng() * 4) * (Math.PI * 0.5) + (rng() - 0.5) * 0.08;
    const sy = 1.25 + rng() * 0.40;
    farmsteads.push({
      bx: fx,
      bz: fz,
      sx: 1.25 + rng() * 0.45,
      sy,
      sz: 1.25 + rng() * 0.45,
      rh: sy * (0.94 + rng() * 0.12),
      rotY,
      isTerracotta: rng() < 0.85,
      warmWall: rng() > 0.3,
    });
  }

  return { townhouses, manors, watchtowers, farmsteads, churches, gableShops, outerVillas };
}

// World-dressing micro-props generator (cranes, windmills, wagons, lamps, stalls, barrels, fences, milestones)
export function generateWorldDressingLayouts(sampleHeight, preset, rng) {
  const scale = preset.key === 'ULTRA' ? 1.0 : preset.key === 'BALANCED' ? 0.78 : 0.45;
  const windmills = [];
  const wagons = [];
  const cranes = [];
  const hayBales = [];
  const streetLamps = [];
  const marketStalls = [];
  const barrels = [];
  const fences = [];
  const milestones = [];

  // Windmills overlooking cultivated slopes between Sina, Rose & Maria
  const wmCount = Math.max(4, Math.round(16 * scale));
  for (let i = 0; i < wmCount * 4 && windmills.length < wmCount; i++) {
    const r = (rng() < 0.5 ? WALL_SINA_R + 18 : WALL_ROSE_R + 16) + (rng() - 0.5) * 14;
    const a = rng() * Math.PI * 2;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (sdfWallMasonry(x, z) < 6.0 || sdfRiver(x, z) < 6.5 || sdfRoads(x, z) < 4.0) continue;
    const h = sampleHeight(x, z);
    if (h < 2.8 || h > 16.0) continue;
    windmills.push({ x, z, rotY: rng() * Math.PI * 2, sc: 0.85 + rng() * 0.4 });
  }

  // Supply wagons moving along imperial highways, rural tracks & staging yards
  const wagonTarget = Math.max(10, Math.round(36 * scale));
  for (let i = 0; i < wagonTarget; i++) {
    if (i < wagonTarget * 0.45) {
      // North-South Imperial Highway up to Harbor
      const wz = -72 + rng() * 295;
      const wx = getRiverCenterX(wz) + 7.2 + (rng() - 0.5) * 1.4;
      if (sdfWallMasonry(wx, wz) > 1.5) {
        wagons.push({ x: wx, z: wz, rotY: (rng() < 0.5 ? 0 : Math.PI) + (rng() - 0.5) * 0.12 });
      }
    } else if (i < wagonTarget * 0.78) {
      // East-West Trost/Karanese/Quinta supply highway
      const wx = -WALL_MARIA_R + 14 + rng() * (WALL_MARIA_R * 2 - 28);
      const wz = (rng() - 0.5) * 1.6;
      if (sdfWallMasonry(wx, wz) > 1.5 && Math.abs(wx) > 22) {
        wagons.push({ x: wx, z: wz, rotY: (rng() < 0.5 ? Math.PI * 0.5 : -Math.PI * 0.5) + (rng() - 0.5) * 0.12 });
      }
    } else {
      // Trost -> Scout HQ -> Utgard convoy track
      const t = 0.15 + rng() * 0.7;
      const wx = -45 * t + (rng() - 0.5) * 1.2;
      const wz = (WALL_SINA_R + 2) * (1 - t) + 88 * t + (rng() - 0.5) * 1.2;
      wagons.push({ x: wx, z: wz, rotY: -Math.atan2(-45, 88 - WALL_SINA_R) });
    }
  }

  // Wall-top wooden cargo/artillery hoisting cranes mounted on primary gate bastions
  const craneDistricts = ['shiganshina', 'trost', 'karanese', 'stohess', 'ehrmich', 'orvud'];
  WALL_DISTRICTS.filter((d) => craneDistricts.includes(d.id)).forEach((d) => {
    const r = Math.hypot(d.x, d.z);
    const baseA = Math.atan2(d.z, d.x);
    [-0.08, 0.08].forEach((da) => {
      const a = baseA + da;
      const cx = Math.cos(a) * r;
      const cz = Math.sin(a) * r;
      cranes.push({ x: cx, z: cz, rotY: -a + Math.PI * 0.5 });
    });
  });

  // Clustered golden hay bales on agricultural fields
  const baleCount = Math.round(78 * scale);
  for (let i = 0; i < baleCount * 3 && hayBales.length < baleCount; i++) {
    const r = WALL_SINA_R + 10 + rng() * (WALL_MARIA_R - WALL_SINA_R - 20);
    const a = rng() * Math.PI * 2;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (sdfWallMasonry(x, z) < 5.0 || sdfRiver(x, z) < 6.0 || sdfRoads(x, z) < 3.0) continue;
    hayBales.push({ x, z, rotY: rng() * Math.PI });
  }

  // Iron Streetlamps lining Mitras avenues & Imperial N-S/E-W trunks
  [23.0, 44.0, 58.0].forEach((ringR, rIdx) => {
    const lampCount = Math.round((16 + rIdx * 10) * scale);
    for (let i = 0; i < lampCount; i++) {
      const a = (i / lampCount) * Math.PI * 2 + rIdx * 0.17;
      const lx = Math.cos(a) * (ringR + (i % 2 === 0 ? 1.8 : -1.8));
      const lz = Math.sin(a) * (ringR + (i % 2 === 0 ? 1.8 : -1.8));
      if (sdfRiver(lx, lz) < 2.2) continue;
      streetLamps.push({ x: lx, z: lz, rotY: -a + (i % 2 === 0 ? Math.PI : 0) });
    }
  });
  for (let wz = -140; wz <= 215; wz += Math.round(18 / scale)) {
    const lx = getRiverCenterX(wz) + 9.2;
    if (sdfWallMasonry(lx, wz) > 2.2) streetLamps.push({ x: lx, z: wz, rotY: -Math.PI * 0.5 });
  }

  // Market stalls & barrel/crate clusters in urban centers & Southern Harbor Wharf
  const marketCenters = [
    { x: 0, z: 0, rMin: 12, rMax: 48, n: 32 },
    { x: 0, z: WALL_ROSE_R + 5.5, rMin: 2, rMax: 9, n: 12 },
    { x: 0, z: WALL_MARIA_R + 5.5, rMin: 2, rMax: 9, n: 12 },
    { x: WALL_SINA_R + 5.5, z: 0, rMin: 2, rMax: 8, n: 10 },
    { x: WALL_ROSE_R + 5.5, z: 0, rMin: 2, rMax: 8, n: 10 },
    { x: 0, z: 236, rMin: 2, rMax: 7, n: 8 },
  ];
  marketCenters.forEach((mc) => {
    const n = Math.max(2, Math.round(mc.n * scale));
    for (let i = 0; i < n * 3 && marketStalls.length < 160; i++) {
      const a = rng() * Math.PI * 2;
      const rad = mc.rMin + rng() * (mc.rMax - mc.rMin);
      const x = mc.x + Math.cos(a) * rad;
      const z = mc.z + Math.sin(a) * rad;
      if (sdfWallMasonry(x, z) < 2.2 || sdfRiver(x, z) < 2.5) continue;
      const rotY = rng() * Math.PI;
      marketStalls.push({ x, z, rotY });
      barrels.push({ x: x + Math.cos(rotY) * 1.1, z: z + Math.sin(rotY) * 1.1, rotY });
    }
  });

  // Countryside wooden fences along agricultural road approaches & pastures
  const fenceSegs = [
    [0, WALL_SINA_R + 4, -45, 88, 12],
    [-45, 88, -78, 114, 9],
    [0, WALL_SINA_R + 4, 55, 96, 12],
    [55, 96, 38, 134, 10],
    [-6, WALL_ROSE_R + 8, -64, 136, 12],
  ];
  fenceSegs.forEach(([ax, az, bx, bz, cnt]) => {
    const steps = Math.max(3, Math.round(cnt * scale));
    const yaw = Math.atan2(bx - ax, bz - az);
    const nx = Math.cos(yaw);
    const nz = -Math.sin(yaw);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const side = i % 2 === 0 ? 2.4 : -2.4;
      const fx = ax + (bx - ax) * t + nx * side;
      const fz = az + (bz - az) * t + nz * side;
      if (sdfWallMasonry(fx, fz) > 3.0) {
        fences.push({ x: fx, z: fz, rotY: yaw });
      }
    }
  });

  // Imperial granite milestones at key road junctions & gate entries
  [
    { x: 10, z: WALL_SINA_R - 4 },
    { x: 10, z: WALL_ROSE_R - 4 },
    { x: 10, z: WALL_MARIA_R - 4 },
    { x: WALL_SINA_R - 4, z: 3 },
    { x: WALL_ROSE_R - 4, z: 3 },
    { x: -WALL_ROSE_R + 4, z: 3 },
    { x: -WALL_MARIA_R + 4, z: 3 },
    { x: -18, z: 86 },
    { x: 28, z: 92 },
    { x: 4, z: 224 },
  ].forEach((m) => {
    if (sdfWallMasonry(m.x, m.z) > 1.8) milestones.push({ x: m.x, z: m.z, rotY: rng() * 0.4 });
  });

  return { windmills, wagons, cranes, hayBales, streetLamps, marketStalls, barrels, fences, milestones };
}
