// Shared 3D Diorama Builders for Marley War Table, Liberio, and Fort Slava:
// cutaway slab skirts, Prussian-blue animated water surface, coordinate void grid,
// miniature early-20th-century warships, and rigid Marleyan zeppelin airships.

import * as THREE from 'three';

const NOISE_GLSL = `
float mHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}
float mNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mHash(i), mHash(i + vec2(1.0, 0.0)), u.x),
    mix(mHash(i + vec2(0.0, 1.0)), mHash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}
float mFbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    v += a * mNoise(p);
    p *= 2.03;
    a *= 0.5;
  }
  return v;
}
`;

export function createVoidGridFloor(trackGeo, trackMat) {
  const mat = trackMat(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uDefcon: { value: 0 },
      },
      vertexShader: `
        varying vec3 vWp;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWp = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uDefcon;
        varying vec3 vWp;
        void main() {
          vec2 cell = abs(fract(vWp.xz * 0.045) - 0.5);
          float line = 1.0 - smoothstep(0.0, 0.025, min(cell.x, cell.y));
          float r = length(vWp.xz);
          float fade = (1.0 - smoothstep(140.0, 460.0, r)) * smoothstep(20.0, 80.0, r);
          vec3 col = mix(vec3(0.10, 0.36, 0.52), vec3(0.55, 0.14, 0.10), uDefcon);
          gl_FragColor = vec4(col, line * fade * 0.28);
        }
      `,
    })
  );
  const mesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1200, 1200, 1, 1)), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = -14.2;
  return { mesh, mat };
}

// Thick dark-slate vertical diorama cutaway walls + translucent ocean cross-section edge band
export function createDioramaSlabSkirt({
  width,
  depth,
  height = 12,
  wallColor = 0x16222c,
  normalMap = null,
  roughnessMap = null,
  aoMap = null,
  trackGeo,
  trackMat,
}) {
  const group = new THREE.Group();
  const mat = trackMat(
    new THREE.MeshStandardMaterial({
      color: wallColor,
      normalMap,
      normalScale: normalMap ? new THREE.Vector2(0.85, 0.85) : undefined,
      roughnessMap,
      aoMap,
      aoMapIntensity: aoMap ? 0.48 : 0,
      roughness: 0.88,
      metalness: 0.06,
    })
  );
  const trimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0d151d,
      roughness: 0.90,
      metalness: 0.12,
    })
  );
  const waterCutMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x1d435b,
      roughness: 0.18,
      metalness: 0.05,
      transparent: true,
      opacity: 0.64,
    })
  );

  const ensureUv2 = (geo) => {
    if (geo.attributes.uv && !geo.attributes.uv2) {
      geo.setAttribute('uv2', geo.attributes.uv);
    }
    return geo;
  };

  const seaBandH = 3.65;
  const rockWallH = Math.max(4, height - seaBandH);

  // North / South lower bedrock walls
  const nsGeo = ensureUv2(trackGeo(new THREE.BoxGeometry(width + 0.6, rockWallH, 1.1)));
  [-depth * 0.5 - 0.35, depth * 0.5 + 0.35].forEach((z) => {
    const m = new THREE.Mesh(nsGeo, mat);
    m.position.set(0, -3.8 - rockWallH * 0.5, z);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
  });

  // East / West lower bedrock walls
  const ewGeo = ensureUv2(trackGeo(new THREE.BoxGeometry(1.1, rockWallH, depth + 0.6)));
  [-width * 0.5 - 0.35, width * 0.5 + 0.35].forEach((x) => {
    const m = new THREE.Mesh(ewGeo, mat);
    m.position.set(x, -3.8 - rockWallH * 0.5, 0);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
  });

  // Upper perimeter ocean cross-section slice matching cutaway water table thickness
  const waterNS = trackGeo(new THREE.BoxGeometry(width + 0.62, seaBandH, 1.12));
  [-depth * 0.5 - 0.35, depth * 0.5 + 0.35].forEach((z) => {
    const w = new THREE.Mesh(waterNS, waterCutMat);
    w.position.set(0, -0.15 - seaBandH * 0.5, z);
    group.add(w);
  });
  const waterEW = trackGeo(new THREE.BoxGeometry(1.12, seaBandH, depth + 0.62));
  [-width * 0.5 - 0.35, width * 0.5 + 0.35].forEach((x) => {
    const w = new THREE.Mesh(waterEW, waterCutMat);
    w.position.set(x, -0.15 - seaBandH * 0.5, 0);
    group.add(w);
  });

  // Recessed chamfered base shadow plinth
  const baseTray = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(width + 1.2, 1.4, depth + 1.2)), trimMat);
  baseTray.position.y = -3.8 - rockWallH - 0.5;
  group.add(baseTray);

  return group;
}

// Animated Prussian-blue stepped bathymetry surface with Fresnel sky shimmer & expanding Radar Sweep
export function createWaterSlabMesh({ width, depth, uniforms, trackGeo, trackMat }) {
  const waterMat = trackMat(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms,
      vertexShader: `
        varying vec3 vWp;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWp = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uDefcon;
        uniform float uRadarVis;
        uniform vec3 uSunDir;
        varying vec3 vWp;
        ${NOISE_GLSL}
        void main() {
          vec2 xz = vWp.xz;
          float w1 = mFbm(xz * 0.08 + vec2(uTime * 0.25, -uTime * 0.16));
          float w2 = mFbm(xz * 0.19 - vec2(uTime * 0.20, uTime * 0.22));
          vec3 N = normalize(vec3((w1 - 0.5) * 0.22, 1.0, (w2 - 0.5) * 0.22));
          vec3 V = normalize(cameraPosition - vWp);
          float fres = pow(max(1.0 - max(dot(N, V), 0.0), 0.0001), 3.6);
          float spec = pow(max(dot(N, normalize(uSunDir + V)), 0.0001), 54.0);

          vec3 prussian = mix(vec3(0.05, 0.14, 0.21), vec3(0.14, 0.04, 0.04), uDefcon);
          vec3 skyTint = mix(vec3(0.28, 0.48, 0.62), vec3(0.45, 0.12, 0.08), uDefcon);
          vec3 col = mix(prussian, skyTint, fres * 0.58);
          col += vec3(0.96, 0.90, 0.76) * spec * 0.52;

          // Expanding tactical sonar/radar pulse ring across war table surface
          float rDist = length(xz);
          float sweepR = fract(uTime * 0.12) * 165.0;
          float ring = exp(-pow((rDist - sweepR) * 0.24, 2.0));
          vec3 radarCol = mix(vec3(0.15, 0.85, 1.0), vec3(1.0, 0.25, 0.15), uDefcon);
          col += radarCol * ring * 0.30 * uRadarVis;

          float alpha = clamp(0.28 + fres * 0.26 + ring * 0.16 * uRadarVis, 0.26, 0.62);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    })
  );

  const waterMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(width, depth, 1, 1)), waterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.y = -0.15;
  return { waterMesh, waterMat };
}

// Builds a procedural 1900s Marleyan armored cruiser / warship (no external .glb needed)
export function buildWarshipGroup({ hullMat, deckMat, brassMat, trackGeo }) {
  const ship = new THREE.Group();
  const hull = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.98, 0.56, 4.1)), hullMat);
  hull.position.y = 0.22;
  hull.castShadow = true;
  const bow = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.50, 1.25, 4)), hullMat);
  bow.rotation.x = Math.PI / 2;
  bow.rotation.z = Math.PI / 4;
  bow.position.set(0, 0.22, 2.55);
  const deckPlate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.80, 0.12, 3.6)), deckMat);
  deckPlate.position.set(0, 0.50, 0.1);
  const bridge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.58, 0.65, 1.0)), deckMat);
  bridge.position.set(0, 0.82, 0.45);
  bridge.castShadow = true;
  const mast = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.035, 0.055, 1.55, 6)), brassMat);
  mast.position.set(0, 1.35, 0.65);
  const stackA = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.13, 0.82, 8)), hullMat);
  stackA.position.set(0, 0.88, -0.35);
  const stackB = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.13, 0.76, 8)), hullMat);
  stackB.position.set(0, 0.85, -0.85);
  const turretF = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.20, 0.24, 0.22, 8)), brassMat);
  turretF.position.set(0, 0.62, 1.45);
  const turretA = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 0.20, 8)), brassMat);
  turretA.position.set(0, 0.60, -1.45);
  ship.add(hull, bow, deckPlate, bridge, mast, stackA, stackB, turretF, turretA);
  return ship;
}

// Builds a procedural rigid Marleyan zeppelin airship with gondola & cruciform tail fins
export function buildZeppelinGroup({ bodyMat, gondolaMat, trackGeo }) {
  const blimp = new THREE.Group();
  const gasBag = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(1.18, 16, 12)), bodyMat);
  gasBag.scale.set(0.84, 0.84, 3.15);
  gasBag.castShadow = true;
  const noseCap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.05, 0.35, 0.45, 10)), gondolaMat);
  noseCap.rotation.x = Math.PI / 2;
  noseCap.position.set(0, 0, 3.65);
  const gondola = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 0.30, 1.55)), gondolaMat);
  gondola.position.set(0, -1.04, 0.15);
  const finV = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 1.45, 1.05)), bodyMat);
  finV.position.set(0, 0.1, -2.65);
  const finH = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.45, 0.08, 1.05)), bodyMat);
  finH.position.set(0, 0, -2.65);
  blimp.add(gasBag, noseCap, gondola, finV, finH);
  return blimp;
}

// Stratified earth & coastal water cutaway slab walls for regional city dioramas (Liberio / Fort Slava)
export function createCutawayEarthSlabSkirt({
  width,
  depth,
  height = 12,
  waterSurfaceY = 0.0,
  seabedY = -4.2,
  coastXAtZ,
  normalMap = null,
  roughnessMap = null,
  aoMap = null,
  trackGeo,
  trackMat,
}) {
  const group = new THREE.Group();
  const earthTopMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5c4734,
      normalMap,
      normalScale: normalMap ? new THREE.Vector2(0.85, 0.85) : undefined,
      roughnessMap,
      aoMap,
      aoMapIntensity: aoMap ? 0.48 : 0,
      roughness: 0.9,
      metalness: 0.02,
    })
  );
  const earthDeepMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x35291f,
      normalMap,
      normalScale: normalMap ? new THREE.Vector2(0.75, 0.75) : undefined,
      roughness: 0.92,
      metalness: 0.04,
    })
  );
  const waterCutMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x204d66,
      roughness: 0.16,
      metalness: 0.06,
      transparent: true,
      opacity: 0.62,
    })
  );
  const plinthMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x16120f,
      roughness: 0.92,
      metalness: 0.08,
    })
  );

  const ensureUv2 = (geo) => {
    if (geo.attributes.uv && !geo.attributes.uv2) {
      geo.setAttribute('uv2', geo.attributes.uv);
    }
    return geo;
  };

  const upperH = 4.6;
  const lowerH = Math.max(4, height - upperH);
  const halfW = width * 0.5;
  const halfD = depth * 0.5;

  // Back wall (-Z): split at coastX(-halfD) into land cross-section and right ocean edge
  const backSplitX = Math.max(-halfW + 4, Math.min(halfW - 4, coastXAtZ(-halfD)));
  const backLandW = backSplitX - (-halfW);
  const backWaterW = halfW - backSplitX;

  if (backLandW > 1) {
    const m = new THREE.Mesh(ensureUv2(trackGeo(new THREE.BoxGeometry(backLandW, upperH, 1.0))), earthTopMat);
    m.position.set(-halfW + backLandW * 0.5, 2.3 - upperH * 0.5, -halfD - 0.35);
    m.castShadow = true;
    group.add(m);
  }
  if (backWaterW > 1) {
    const seaH = waterSurfaceY - seabedY;
    const w = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(backWaterW, seaH, 1.0)), waterCutMat);
    w.position.set(backSplitX + backWaterW * 0.5, waterSurfaceY - seaH * 0.5, -halfD - 0.35);
    group.add(w);
  }
  const backBase = new THREE.Mesh(ensureUv2(trackGeo(new THREE.BoxGeometry(width + 0.8, lowerH, 1.0))), earthDeepMat);
  backBase.position.set(0, seabedY - lowerH * 0.5 + 1.8, -halfD - 0.35);
  group.add(backBase);

  // Front wall (+Z): split at coastX(+halfD)
  const frontSplitX = Math.max(-halfW + 4, Math.min(halfW - 4, coastXAtZ(halfD)));
  const frontLandW = frontSplitX - (-halfW);
  const frontWaterW = halfW - frontSplitX;

  if (frontLandW > 1) {
    const m = new THREE.Mesh(ensureUv2(trackGeo(new THREE.BoxGeometry(frontLandW, upperH, 1.0))), earthTopMat);
    m.position.set(-halfW + frontLandW * 0.5, 2.3 - upperH * 0.5, halfD + 0.35);
    m.castShadow = true;
    group.add(m);
  }
  if (frontWaterW > 1) {
    const seaH = waterSurfaceY - seabedY;
    const w = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(frontWaterW, seaH, 1.0)), waterCutMat);
    w.position.set(frontSplitX + frontWaterW * 0.5, waterSurfaceY - seaH * 0.5, halfD + 0.35);
    group.add(w);
  }
  const frontBase = new THREE.Mesh(ensureUv2(trackGeo(new THREE.BoxGeometry(width + 0.8, lowerH, 1.0))), earthDeepMat);
  frontBase.position.set(0, seabedY - lowerH * 0.5 + 1.8, halfD + 0.35);
  group.add(frontBase);

  // West wall (-X): full stratified earth cliff
  const westUpper = new THREE.Mesh(ensureUv2(trackGeo(new THREE.BoxGeometry(1.0, upperH + 1.2, depth + 0.6))), earthTopMat);
  westUpper.position.set(-halfW - 0.35, 2.6 - (upperH + 1.2) * 0.5, 0);
  const westLower = new THREE.Mesh(ensureUv2(trackGeo(new THREE.BoxGeometry(1.0, lowerH, depth + 0.6))), earthDeepMat);
  westLower.position.set(-halfW - 0.35, seabedY - lowerH * 0.5 + 1.8, 0);
  group.add(westUpper, westLower);

  // East wall (+X): translucent ocean water slice over deep bedrock
  const eastSeaH = waterSurfaceY - seabedY;
  const eastWater = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.0, eastSeaH, depth + 0.6)), waterCutMat);
  eastWater.position.set(halfW + 0.35, waterSurfaceY - eastSeaH * 0.5, 0);
  const eastLower = new THREE.Mesh(ensureUv2(trackGeo(new THREE.BoxGeometry(1.0, lowerH, depth + 0.6))), earthDeepMat);
  eastLower.position.set(halfW + 0.35, seabedY - lowerH * 0.5 + 1.8, 0);
  group.add(eastWater, eastLower);

  const tray = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(width + 1.2, 1.2, depth + 1.2)), plinthMat);
  tray.position.y = seabedY - lowerH + 1.2;
  group.add(tray);

  return group;
}

// Early-20th-century steel harbor gantry crane
export function buildGantryCraneGroup({ ironMat, brassMat, trackGeo }) {
  const crane = new THREE.Group();
  const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 1.2, 2.2)), ironMat);
  base.position.y = 0.6;
  base.castShadow = true;
  const tower = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.9, 4.6, 0.9)), ironMat);
  tower.position.y = 3.4;
  tower.castShadow = true;
  const cab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 1.3, 1.5)), brassMat);
  cab.position.set(0, 5.4, 0.2);
  cab.castShadow = true;
  const boom = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, 0.45, 7.6)), ironMat);
  boom.rotation.x = -0.45;
  boom.position.set(0, 7.1, 2.8);
  boom.castShadow = true;
  const cable = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 3.6, 4)), ironMat);
  cable.position.set(0, 6.4, 5.4);
  crane.add(base, tower, cab, boom, cable);
  return crane;
}

// Miniature streetcar tram with roof pantograph
export function buildTramCarGroup({ bodyMat, roofMat, trackGeo }) {
  const tram = new THREE.Group();
  const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.35, 1.15, 3.6)), bodyMat);
  body.position.y = 0.65;
  body.castShadow = true;
  const roof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.42, 0.26, 3.7)), roofMat);
  roof.position.y = 1.34;
  const panto = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, 0.35, 0.55)), roofMat);
  panto.position.y = 1.62;
  tram.add(body, roof, panto);
  return tram;
}
