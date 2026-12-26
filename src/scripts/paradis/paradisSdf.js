// Analytical 2D Signed Distance Fields (SDF) for Paradis Island topography,
// concentric walls, protruding gate bastions, canal river, roads, and farmland belts.
// Used both by procedural architecture/foliage placement and terrain GLSL shader masks.

import {
  WALL_MARIA_R,
  WALL_ROSE_R,
  WALL_SINA_R,
  WALL_DISTRICTS,
  getRiverCenterX,
} from './paradisLoreData.js';

const BASTION_SPECS = WALL_DISTRICTS.filter((d) => d.bastion);

export function sdSegment(px, pz, ax, az, bx, bz) {
  const pax = px - ax;
  const paz = pz - az;
  const bax = bx - ax;
  const baz = bz - az;
  const denom = bax * bax + baz * baz;
  const h = denom > 1e-6 ? Math.max(0, Math.min(1, (pax * bax + paz * baz) / denom)) : 0;
  return Math.hypot(pax - bax * h, paz - baz * h);
}

// Distance to concentric stone walls + protruding circular gate bastions (<= 0 inside masonry)
export function sdfWallMasonry(x, z) {
  const r = Math.hypot(x, z);
  const dMaria = Math.abs(r - WALL_MARIA_R) - 1.75;
  const dRose = Math.abs(r - WALL_ROSE_R) - 1.65;
  const dSina = Math.abs(r - WALL_SINA_R) - 1.55;
  let d = Math.min(dMaria, Math.min(dRose, dSina));

  for (let i = 0; i < BASTION_SPECS.length; i++) {
    const b = BASTION_SPECS[i];
    const br = Math.hypot(x - b.x, z - b.z);
    const dBastion = Math.abs(br - 9.95) - 1.35;
    if (dBastion < d) d = dBastion;
  }
  return d;
}

// Negative inside any district's circular bastion gatehouse interior
export function sdfBastionInterior(x, z) {
  let d = 9999;
  for (let i = 0; i < BASTION_SPECS.length; i++) {
    const b = BASTION_SPECS[i];
    const bd = Math.hypot(x - b.x, z - b.z) - 8.4;
    if (bd < d) d = bd;
  }
  return d;
}

// Approximate signed distance to the winding Paradis river channel (<= 0 inside riverbed)
export function sdfRiver(x, z) {
  if (z < -160 || z > 250) return 999;
  const rc = getRiverCenterX(z);
  const rc2 = getRiverCenterX(z + 2.0);
  const slopeComp = Math.sqrt(1 + ((rc2 - rc) * 0.5) ** 2);
  const width = z > 195 ? 5.8 : 4.2;
  return Math.abs(x - rc) / slopeComp - width;
}

// Signed distance to imperial roads, Mitras radial avenues, wall patrol roads & countryside tracks
export function sdfRoads(x, z) {
  const r = Math.hypot(x, z);
  // Imperial N-S highway running cleanly beside the canal embankment (crosses river north of Harbor)
  const riverRoadX = getRiverCenterX(z) + 7.4;
  const dNS = z >= -WALL_MARIA_R - 4 && z <= 242 ? Math.abs(x - riverRoadX) - 2.3 : 999;
  const dEW = x >= -WALL_MARIA_R - 6 && x <= WALL_MARIA_R + 6 ? Math.abs(z) - 2.2 : 999;

  // Circumferential inner patrol avenues hugging each wall
  const dPatrolS = Math.abs(r - (WALL_SINA_R - 4.4)) - 1.65;
  const dPatrolR = Math.abs(r - (WALL_ROSE_R - 4.4)) - 1.65;
  const dPatrolM = Math.abs(r - (WALL_MARIA_R - 4.4)) - 1.65;

  // Mitras concentric avenues & 45-degree radial spoke boulevards
  const dTrackMitrasRing = Math.min(
    Math.abs(r - 23.0) - 1.75,
    Math.abs(r - 44.0) - 1.65,
    Math.abs(r - 58.0) - 1.55
  );
  const dSpokeDiag =
    r >= 12 && r <= WALL_SINA_R - 2
      ? Math.min(Math.abs(x - z), Math.abs(x + z)) * 0.7071 - 1.65
      : 999;

  // Secondary country tracks linking actual wall gates to castles, villages & Giant Forest
  const dTrackScout = sdSegment(x, z, 0, WALL_SINA_R + 6, -45, 88) - 1.8;
  const dTrackUtgard = sdSegment(x, z, -45, 88, -78, 114) - 1.75;
  const dTrackUtgardQuinta = sdSegment(x, z, -78, 114, -(WALL_ROSE_R + 4), 0) - 1.7;
  const dTrackOrph = sdSegment(x, z, 0, WALL_SINA_R + 6, 55, 96) - 1.75;
  const dTrackRagako = sdSegment(x, z, 55, 96, 38, 134) - 1.7;
  const dTrackKaraneseRag = sdSegment(x, z, WALL_ROSE_R + 4, 0, 38, 134) - 1.65;
  const dTrackRagakoShig = sdSegment(x, z, 38, 134, 4, WALL_MARIA_R - 4) - 1.7;
  const dTrackDauper = sdSegment(x, z, -4, WALL_ROSE_R + 6, -64, 136) - 1.7;
  const dTrackGiant = sdSegment(x, z, -64, 136, -102, 178) - 1.7;

  return Math.min(
    dNS,
    dEW,
    dPatrolS,
    dPatrolR,
    dPatrolM,
    dTrackMitrasRing,
    dSpokeDiag,
    dTrackScout,
    dTrackUtgard,
    dTrackUtgardQuinta,
    dTrackOrph,
    dTrackRagako,
    dTrackKaraneseRag,
    dTrackRagakoShig,
    dTrackDauper,
    dTrackGiant
  );
}

// Strict spatial clearance check for procedural buildings via SDF
export function canPlaceBuilding(x, z, minClearance = 2.1, allowOutsideMaria = false) {
  const r = Math.hypot(x, z);
  if (!allowOutsideMaria && r > WALL_MARIA_R + 16) return false;
  if (sdfWallMasonry(x, z) < minClearance) return false;
  if (sdfRiver(x, z) < minClearance + 0.8) return false;
  if (sdfRoads(x, z) < 1.15) return false;
  // Clear central royal glass dome + citadel courtyard (r < 11)
  if (r < 11.2) return false;
  // Clear special landmark hero keeps & cathedrals
  if (Math.hypot(x - -45, z - 88) < 8.0) return false;
  if (Math.hypot(x - -78, z - 114) < 7.5) return false;
  if (Math.hypot(x - 55, z - 96) < 6.5) return false;
  if (Math.hypot(x - -14, z - -28) < 8.2) return false;
  if (Math.hypot(x - 22, z - -22) < 8.2) return false;
  return true;
}

// Spatial check for trees/foliage so trunks never intersect walls, roads, urban plazas, or riverbed
export function canPlaceFoliage(x, z, { allowHedgerow = false, allowInsideMitrasPark = false } = {}) {
  const r = Math.hypot(x, z);
  if (sdfWallMasonry(x, z) < 3.4) return false;
  if (sdfRiver(x, z) < 2.2) return false;
  if (sdfRoads(x, z) < 1.8) return false;

  if (!allowInsideMitrasPark && r < 71) return false;
  if (sdfBastionInterior(x, z) < 2.0) return false;

  const inFarmRing = r > WALL_SINA_R + 3.0 && r < WALL_MARIA_R - 3.0;
  if (inFarmRing && !allowHedgerow) return false;
  return true;
}

// Compute architectural tangent/radial street orientation for urban city blocks
export function evalUrbanOrientation(x, z, district) {
  if (district.id === 'mitras') {
    // Follow concentric avenue angle tangent to Mitras ring roads
    return Math.atan2(x, z) + Math.PI * 0.5;
  }
  const dx = x - district.x;
  const dz = z - district.z;
  return Math.atan2(dx, dz) + Math.PI * 0.5;
}
