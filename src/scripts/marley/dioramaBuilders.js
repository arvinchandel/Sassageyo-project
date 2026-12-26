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

// Builds a sculpted early-20th-century dreadnought / armored cruiser (bow aligned to +Z)
export function buildWarshipGroup({ hullMat, deckMat, brassMat, trackGeo, trackMat }) {
  const ship = new THREE.Group();

  // Curved flared-bow warship hull planform extruded vertically (bow -> +Z after rotateX(+PI/2))
  const hullShape = new THREE.Shape();
  hullShape.moveTo(0, 3.05);
  hullShape.quadraticCurveTo(0.42, 2.25, 0.58, 1.15);
  hullShape.lineTo(0.64, -0.55);
  hullShape.quadraticCurveTo(0.58, -1.95, 0.34, -2.62);
  hullShape.lineTo(0, -2.72);
  hullShape.lineTo(-0.34, -2.62);
  hullShape.quadraticCurveTo(-0.58, -1.95, -0.64, -0.55);
  hullShape.lineTo(-0.58, 1.15);
  hullShape.quadraticCurveTo(-0.42, 2.25, 0, 3.05);

  const hullGeo = trackGeo(
    new THREE.ExtrudeGeometry(hullShape, {
      depth: 0.44,
      bevelEnabled: true,
      bevelSegments: 1,
      bevelSize: 0.03,
      bevelThickness: 0.04,
      curveSegments: 10,
    })
  );
  hullGeo.rotateX(Math.PI / 2);
  hullGeo.translate(0, 0.46, 0);
  const hull = new THREE.Mesh(hullGeo, hullMat);
  hull.castShadow = true;
  hull.receiveShadow = true;

  // Raised forecastle step + teak wooden upper deck
  const fcGeo = trackGeo(new THREE.BoxGeometry(0.92, 0.14, 1.85));
  const forecastle = new THREE.Mesh(fcGeo, deckMat);
  forecastle.position.set(0, 0.53, 1.25);
  forecastle.castShadow = true;

  const mainDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.96, 0.07, 4.35)), deckMat);
  mainDeck.position.set(0, 0.49, -0.25);

  // Red-oxide lower waterline anti-fouling belt hint
  const bootMat = trackMat
    ? trackMat(new THREE.MeshStandardMaterial({ color: 0x6c2c24, roughness: 0.72, metalness: 0.12 }))
    : hullMat;
  const bootStrip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.16, 0.14, 4.6)), bootMat);
  bootStrip.position.set(0, 0.07, -0.15);

  // Stepped armored superstructure & flying bridge wings
  const casemateDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.84, 0.24, 2.35)), hullMat);
  casemateDeck.position.set(0, 0.64, -0.15);
  casemateDeck.castShadow = true;

  const conningTower = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.62, 0.42, 0.92)), deckMat);
  conningTower.position.set(0, 0.96, 0.52);
  conningTower.castShadow = true;

  const bridgeWings = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.14, 0.12, 0.34)), deckMat);
  bridgeWings.position.set(0, 1.12, 0.62);
  bridgeWings.castShadow = true;

  const upperBridge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.28, 0.56)), hullMat);
  upperBridge.position.set(0, 1.28, 0.48);

  const rangefinder = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.76, 0.08, 0.12)), brassMat);
  rangefinder.position.set(0, 1.44, 0.56);

  // Raked elliptical twin smokestacks with soot caps
  const stackA = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.17, 0.92, 10)), hullMat);
  stackA.scale.set(0.82, 1, 1.22);
  stackA.rotation.x = -0.1;
  stackA.position.set(0, 1.14, -0.22);
  stackA.castShadow = true;

  const stackB = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.17, 0.86, 10)), hullMat);
  stackB.scale.set(0.82, 1, 1.22);
  stackB.rotation.x = -0.1;
  stackB.position.set(0, 1.10, -0.82);
  stackB.castShadow = true;

  // Tripod foremast & mainmast with yardarms
  const foreMast = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.025, 0.05, 1.75, 6)), brassMat);
  foreMast.position.set(0, 1.56, 0.32);
  const yardArmF = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.82, 0.035, 0.035)), brassMat);
  yardArmF.position.set(0, 2.02, 0.32);
  const mainMast = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.022, 0.042, 1.38, 6)), brassMat);
  mainMast.position.set(0, 1.34, -1.18);
  const yardArmA = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.62, 0.03, 0.03)), brassMat);
  yardArmA.position.set(0, 1.74, -1.18);

  // Twin-barrel main gun turrets (forward A/B & aft X)
  const addTurret = (x, y, z, yaw = 0) => {
    const tGroup = new THREE.Group();
    const barbette = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.25, 0.14, 10)), hullMat);
    const housing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 0.2, 0.44)), brassMat);
    housing.position.y = 0.12;
    housing.castShadow = true;
    [-0.08, 0.08].forEach((bx) => {
      const barrel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.022, 0.03, 0.72, 6)), hullMat);
      barrel.rotation.x = Math.PI / 2 - 0.06;
      barrel.position.set(bx, 0.15, 0.42);
      tGroup.add(barrel);
    });
    tGroup.add(barbette, housing);
    tGroup.position.set(x, y, z);
    tGroup.rotation.y = yaw;
    return tGroup;
  };

  const turretF1 = addTurret(0, 0.62, 1.72, 0);
  const turretF2 = addTurret(0, 0.78, 1.18, 0);
  const turretA = addTurret(0, 0.56, -1.78, Math.PI);

  // Midships lifeboats flanking superstructure
  [-0.50, 0.50].forEach((lx) => {
    const boat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.1, 0.48)), deckMat);
    boat.position.set(lx, 0.80, -0.45);
    ship.add(boat);
  });

  ship.add(
    hull,
    bootStrip,
    mainDeck,
    forecastle,
    casemateDeck,
    conningTower,
    bridgeWings,
    upperBridge,
    rangefinder,
    stackA,
    stackB,
    foreMast,
    yardArmF,
    mainMast,
    yardArmA,
    turretF1,
    turretF2,
    turretA
  );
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

// Sculpted Armored Steam Locomotive + Multi-Axle Anti-Titan Heavy Railgun Flatcar + Ammo Boxcar
export function buildArmoredRailgunTrain({ ironMat, brassMat, woodMat, darkMat, trackGeo }) {
  const train = new THREE.Group();

  const wheelGeo = trackGeo(new THREE.CylinderGeometry(0.42, 0.42, 0.16, 12));
  wheelGeo.rotateZ(Math.PI / 2);

  // --- 1. Armored Steam Locomotive (leading along +Z) ---
  const loco = new THREE.Group();
  loco.position.set(0, 0.15, 6.2);

  const chassis = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.15, 0.48, 6.4)), darkMat);
  chassis.position.set(0, 0.62, 0);
  chassis.castShadow = true;

  // Riveted cylindrical steam boiler barrel
  const boiler = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.84, 0.88, 3.65, 14)), ironMat);
  boiler.rotation.x = Math.PI / 2;
  boiler.position.set(0, 1.56, 1.15);
  boiler.castShadow = true;

  const smokeboxCap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.76, 0.85, 0.32, 14)), darkMat);
  smokeboxCap.rotation.x = Math.PI / 2;
  smokeboxCap.position.set(0, 1.56, 3.05);

  const prow = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.95, 1.25, 4)), ironMat);
  prow.rotation.x = Math.PI / 2;
  prow.rotation.z = Math.PI / 4;
  prow.scale.set(1.1, 1, 0.55);
  prow.position.set(0, 0.48, 3.55);

  const smokestack = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.32, 0.24, 1.1, 10)), darkMat);
  smokestack.position.set(0, 2.55, 2.35);
  const stackRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.32, 0.05, 6, 12)), brassMat);
  stackRing.rotation.x = Math.PI / 2;
  stackRing.position.set(0, 3.08, 2.35);

  const steamDome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.42, 10, 8)), ironMat);
  steamDome.position.set(0, 2.36, 0.95);
  const sandDome = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.34, 0.45, 10)), brassMat);
  sandDome.position.set(0, 2.42, 0.0);

  // Enclosed armored cab with overhanging roof
  const cab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.35, 1.95, 2.2)), ironMat);
  cab.position.set(0, 1.82, -1.75);
  cab.castShadow = true;
  const cabRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.22, 2.65)), darkMat);
  cabRoof.position.set(0, 2.86, -1.75);

  // Three pairs of flanged drive wheels + side coupling rods
  [-1.08, 1.08].forEach((sideX) => {
    [-1.4, 0.0, 1.4, 2.45].forEach((wz) => {
      const wh = new THREE.Mesh(wheelGeo, brassMat);
      wh.position.set(sideX, 0.42, wz);
      loco.add(wh);
    });
    const rod = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.12, 3.2)), brassMat);
    rod.position.set(sideX * 1.12, 0.42, 0.0);
    loco.add(rod);
  });

  loco.add(chassis, boiler, smokeboxCap, prow, smokestack, stackRing, steamDome, sandDome, cab, cabRoof);

  // --- 2. Heavy Multi-Axle Anti-Titan Railgun Flatcar (center z = -1.6) ---
  const railcar = new THREE.Group();
  railcar.position.set(0, 0.15, -1.6);

  const girderDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.68, 0.52, 7.6)), ironMat);
  girderDeck.position.set(0, 0.92, 0);
  girderDeck.castShadow = true;

  const sideTruss = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.88, 0.34, 6.2)), darkMat);
  sideTruss.position.set(0, 0.68, 0);

  // Twin 4-wheel bogie trucks
  [-2.4, 2.4].forEach((bz) => {
    const bogieFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.3, 0.32, 1.9)), darkMat);
    bogieFrame.position.set(0, 0.44, bz);
    railcar.add(bogieFrame);
    [-1.08, 1.08].forEach((sx) => {
      [-0.58, 0.58].forEach((wz) => {
        const w = new THREE.Mesh(wheelGeo, darkMat);
        w.position.set(sx, 0.42, bz + wz);
        railcar.add(w);
      });
    });
  });

  const ringBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.18, 1.32, 0.38, 16)), brassMat);
  ringBase.position.set(0, 1.32, 0);

  const railgunTurret = new THREE.Group();
  railgunTurret.position.set(0, 1.52, 0);

  const turretHousing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.05, 1.35, 3.1)), ironMat);
  turretHousing.position.y = 0.68;
  turretHousing.castShadow = true;
  const turretRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.25, 0.18, 3.3)), darkMat);
  turretRoof.position.y = 1.42;

  // Heavy tapered steel barrel + recuperator recoil cylinders + muzzle ring
  const barrelMain = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.19, 0.36, 9.2, 12)), darkMat);
  barrelMain.rotation.x = Math.PI / 2 - 0.28;
  barrelMain.position.set(0, 1.85, 3.8);
  barrelMain.castShadow = true;

  const muzzleRing = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.28, 0.55, 12)), brassMat);
  muzzleRing.rotation.x = Math.PI / 2 - 0.28;
  muzzleRing.position.set(0, 3.04, 8.02);

  [-0.28, 0.28].forEach((rx) => {
    const recoil = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.10, 0.12, 3.2, 8)), brassMat);
    recoil.rotation.x = Math.PI / 2 - 0.28;
    recoil.position.set(rx, 1.15, 1.9);
    railgunTurret.add(recoil);
  });

  railgunTurret.add(turretHousing, turretRoof, barrelMain, muzzleRing);
  railcar.add(girderDeck, sideTruss, ringBase, railgunTurret);

  // --- 3. Ribbed Steel Ammunition Supply Boxcar (trailing z = -8.6) ---
  const ammoCar = new THREE.Group();
  ammoCar.position.set(0, 0.15, -8.6);
  const aDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.3, 0.38, 4.8)), darkMat);
  aDeck.position.set(0, 0.72, 0);
  const aBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 1.85, 4.6)), woodMat);
  aBody.position.set(0, 1.82, 0);
  aBody.castShadow = true;
  const aRoof = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.18, 1.18, 4.7, 12, 1, false, 0, Math.PI)), darkMat);
  aRoof.rotation.z = Math.PI / 2;
  aRoof.rotation.y = Math.PI / 2;
  aRoof.scale.set(0.32, 1, 1);
  aRoof.position.set(0, 2.74, 0);
  [-1.02, 1.02].forEach((sx) => {
    [-1.4, 1.4].forEach((wz) => {
      const w = new THREE.Mesh(wheelGeo, darkMat);
      w.position.set(sx, 0.42, wz);
      ammoCar.add(w);
    });
  });
  ammoCar.add(aDeck, aBody, aRoof);

  train.add(loco, railcar, ammoCar);
  return { train, railgunTurret };
}

// True Curved Stone-Arch Railway Viaduct: open masonry arches, tapered piers, parapet deck,
// twin steel rails, and instanced timber railway sleepers!
export function buildArchedViaductGroup({
  curve,
  deckY,
  sampleHeight,
  stoneMat,
  concreteMat,
  railMat,
  woodMat,
  trackGeo,
}) {
  const group = new THREE.Group();
  const spans = 12;
  const pierPts = [];
  for (let i = 0; i <= spans; i++) {
    pierPts.push(curve.getPointAt(i / spans));
  }

  // Tapered masonry piers + plinth footing + cornice cap
  pierPts.forEach((pt) => {
    const gy = sampleHeight(pt.x, pt.z);
    const h = Math.max(2.0, deckY - gy + 1.2);
    const pier = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, h, 2.8)), stoneMat);
    pier.position.set(pt.x, gy + h * 0.5 - 0.6, pt.z);
    pier.castShadow = true;
    pier.receiveShadow = true;
    const cap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 0.55, 3.4)), concreteMat);
    cap.position.set(pt.x, deckY - 0.2, pt.z);
    group.add(pier, cap);
  });

  // Real open semicircular masonry arch spandrel spans + deck + low parapet coping walls
  for (let i = 0; i < spans; i++) {
    const a = pierPts[i];
    const b = pierPts[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const spanLen = Math.hypot(dx, dz);
    const yaw = Math.atan2(dx, dz);
    const mx = (a.x + b.x) * 0.5;
    const mz = (a.z + b.z) * 0.5;

    const spanGroup = new THREE.Group();
    spanGroup.position.set(mx, deckY, mz);
    spanGroup.rotation.y = yaw;

    // Flat masonry deck + left/right parapet curb walls
    const deck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.4, 0.65, spanLen + 0.6)), concreteMat);
    deck.position.y = -0.15;
    deck.castShadow = true;
    deck.receiveShadow = true;
    spanGroup.add(deck);

    [-1.55, 1.55].forEach((px) => {
      const curb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.65, spanLen + 0.6)), stoneMat);
      curb.position.set(px, 0.42, 0);
      curb.castShadow = true;
      spanGroup.add(curb);
    });

    // Extruded masonry arch spandrel with semicircular cutout hole underneath
    const archH = 5.4;
    const archR = Math.max(1.5, Math.min(spanLen * 0.42, archH - 1.1));
    const s = new THREE.Shape();
    s.moveTo(-spanLen * 0.5, -archH);
    s.lineTo(-archR, -archH);
    s.absarc(0, -archH, archR, Math.PI, 0, true);
    s.lineTo(spanLen * 0.5, -archH);
    s.lineTo(spanLen * 0.5, 0);
    s.lineTo(-spanLen * 0.5, 0);
    s.closePath();

    const archGeo = trackGeo(
      new THREE.ExtrudeGeometry(s, {
        depth: 2.5,
        bevelEnabled: false,
        curveSegments: 12,
      })
    );
    archGeo.rotateY(Math.PI / 2);
    archGeo.translate(-1.25, -0.35, 0);
    const archMesh = new THREE.Mesh(archGeo, stoneMat);
    archMesh.castShadow = true;
    archMesh.receiveShadow = true;
    spanGroup.add(archMesh);

    group.add(spanGroup);
  }

  // Twin parallel running rails + instanced timber sleepers along the curved viaduct deck
  const leftPts = [];
  const rightPts = [];
  const sleeperCount = 96;
  const sleeperGeo = trackGeo(new THREE.BoxGeometry(2.35, 0.14, 0.36));
  const sleeperInst = new THREE.InstancedMesh(sleeperGeo, woodMat, sleeperCount);
  const dummy = new THREE.Object3D();
  const up = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i < sleeperCount; i++) {
    const t = i / (sleeperCount - 1);
    const p = curve.getPointAt(t);
    const tan = curve.getTangentAt(t);
    const side = new THREE.Vector3().crossVectors(tan, up).normalize();
    leftPts.push(p.clone().addScaledVector(side, -0.78).add(new THREE.Vector3(0, 0.32, 0)));
    rightPts.push(p.clone().addScaledVector(side, 0.78).add(new THREE.Vector3(0, 0.32, 0)));

    dummy.position.set(p.x, p.y + 0.22, p.z);
    dummy.rotation.set(0, Math.atan2(tan.x, tan.z), 0);
    dummy.updateMatrix();
    sleeperInst.setMatrixAt(i, dummy.matrix);
  }
  sleeperInst.instanceMatrix.needsUpdate = true;
  group.add(sleeperInst);

  const leftCurve = new THREE.CatmullRomCurve3(leftPts);
  const rightCurve = new THREE.CatmullRomCurve3(rightPts);
  const railL = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(leftCurve, 120, 0.11, 5, false)), railMat);
  const railR = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(rightCurve, 120, 0.11, 5, false)), railMat);
  group.add(railL, railR);

  return group;
}

// Detailed early-20th-century wooden supply cart / merchant wagon with spoked wheels & canvas cover
export function buildWoodenCartGroup({ woodMat, ironMat, canvasMat, covered = false, trackGeo }) {
  const cart = new THREE.Group();
  const bed = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.15, 0.34, 2.25)), woodMat);
  bed.position.y = 0.56;
  bed.castShadow = true;
  cart.add(bed);

  // Side rails
  [-0.56, 0.56].forEach((sx) => {
    const rail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.28, 2.25)), woodMat);
    rail.position.set(sx, 0.86, 0);
    cart.add(rail);
  });

  // Four spoked-look iron-rimmed wagon wheels
  const wheelGeo = trackGeo(new THREE.TorusGeometry(0.32, 0.06, 6, 12));
  wheelGeo.rotateY(Math.PI / 2);
  const hubGeo = trackGeo(new THREE.CylinderGeometry(0.07, 0.07, 0.12, 6));
  hubGeo.rotateZ(Math.PI / 2);
  [-0.64, 0.64].forEach((wx) => {
    [-0.68, 0.68].forEach((wz) => {
      const w = new THREE.Mesh(wheelGeo, ironMat);
      w.position.set(wx, 0.36, wz);
      w.castShadow = true;
      const hub = new THREE.Mesh(hubGeo, woodMat);
      hub.position.set(wx, 0.36, wz);
      cart.add(w, hub);
    });
  });

  // Pulling shafts extending forward (+Z)
  [-0.32, 0.32].forEach((sx) => {
    const shaft = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.06, 1.05)), woodMat);
    shaft.position.set(sx, 0.54, 1.58);
    cart.add(shaft);
  });

  if (covered && canvasMat) {
    const canopy = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.62, 0.62, 2.05, 10, 1, false, 0, Math.PI)), canvasMat);
    canopy.rotation.z = Math.PI / 2;
    canopy.rotation.y = Math.PI / 2;
    canopy.position.set(0, 0.96, -0.05);
    canopy.castShadow = true;
    cart.add(canopy);
  } else {
    // Open crate & barrel cargo
    const crateA = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.56, 0.44, 0.62)), canvasMat || woodMat);
    crateA.position.set(-0.18, 0.94, 0.32);
    crateA.castShadow = true;
    const barrel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.56, 10)), woodMat);
    barrel.rotation.z = Math.PI / 2;
    barrel.position.set(0.16, 0.92, -0.45);
    cart.add(crateA, barrel);
  }

  return cart;
}

// Detailed glossy-black steam engine locomotive + coal tender + wooden cargo boxcars
export function buildBlackSteamTrain({ blackMat, brassMat, woodMat, darkIronMat, trackGeo, trackMat }) {
  const train = new THREE.Group();
  const wheelGeo = trackGeo(new THREE.CylinderGeometry(0.42, 0.42, 0.16, 12));
  wheelGeo.rotateZ(Math.PI / 2);

  // --- 1. Black Steam Locomotive (bow forward along +Z) ---
  const loco = new THREE.Group();
  loco.position.set(0, 0.14, 5.8);

  const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.05, 0.42, 6.2)), darkIronMat);
  frame.position.set(0, 0.58, 0);
  frame.castShadow = true;

  const boiler = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.84, 0.88, 3.85, 16)), blackMat);
  boiler.rotation.x = Math.PI / 2;
  boiler.position.set(0, 1.56, 1.15);
  boiler.castShadow = true;

  // Brass boiler bands
  [0.2, 1.25, 2.35].forEach((bz) => {
    const band = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.86, 0.035, 6, 16)), brassMat);
    band.position.set(0, 1.56, bz);
    loco.add(band);
  });

  const smokeboxDoor = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.76, 0.84, 0.34, 14)), blackMat);
  smokeboxDoor.rotation.x = Math.PI / 2;
  smokeboxDoor.position.set(0, 1.56, 3.12);

  // Warm glowing brass headlamp
  const lampBody = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.28, 10)), brassMat);
  lampBody.rotation.x = Math.PI / 2;
  lampBody.position.set(0, 2.15, 3.24);
  const lampLensMat = trackMat ? trackMat(new THREE.MeshBasicMaterial({ color: 0xffe8a3 })) : brassMat;
  const lampLens = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.14, 8, 8)), lampLensMat);
  lampLens.position.set(0, 2.15, 3.36);

  const cowcatcher = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.96, 1.15, 4)), darkIronMat);
  cowcatcher.rotation.x = Math.PI / 2;
  cowcatcher.rotation.z = Math.PI / 4;
  cowcatcher.scale.set(1.06, 1, 0.52);
  cowcatcher.position.set(0, 0.44, 3.45);

  const stack = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.32, 0.24, 1.18, 12)), blackMat);
  stack.position.set(0, 2.58, 2.38);
  const stackCrown = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.32, 0.055, 6, 14)), brassMat);
  stackCrown.rotation.x = Math.PI / 2;
  stackCrown.position.set(0, 3.14, 2.38);

  const domeA = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.40, 12, 8)), blackMat);
  domeA.position.set(0, 2.36, 0.95);
  const domeB = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.26, 0.32, 0.46, 10)), brassMat);
  domeB.position.set(0, 2.42, -0.05);

  const cab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.25, 1.92, 2.1)), blackMat);
  cab.position.set(0, 1.80, -1.78);
  cab.castShadow = true;
  const cabRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.5, 0.22, 2.55)), darkIronMat);
  cabRoof.position.set(0, 2.84, -1.78);

  [-1.04, 1.04].forEach((sx) => {
    [-1.4, 0.0, 1.4, 2.45].forEach((wz) => {
      const w = new THREE.Mesh(wheelGeo, darkIronMat);
      w.position.set(sx, 0.42, wz);
      loco.add(w);
    });
    const rod = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.12, 3.15)), brassMat);
    rod.position.set(sx * 1.12, 0.42, 0.0);
    loco.add(rod);
  });

  loco.add(frame, boiler, smokeboxDoor, lampBody, lampLens, cowcatcher, stack, stackCrown, domeA, domeB, cab, cabRoof);

  // --- 2. Black Coal Tender ---
  const tender = new THREE.Group();
  tender.position.set(0, 0.14, 0.25);
  const tHull = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.05, 1.38, 3.65)), blackMat);
  tHull.position.y = 1.18;
  tHull.castShadow = true;
  const coalMound = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 0.48, 2.9)), darkIronMat);
  coalMound.position.y = 1.98;
  [-1.0, 1.0].forEach((sx) => {
    [-1.05, 1.05].forEach((wz) => {
      const w = new THREE.Mesh(wheelGeo, darkIronMat);
      w.position.set(sx, 0.42, wz);
      tender.add(w);
    });
  });
  tender.add(tHull, coalMound);

  // --- 3. Two Wooden Freight Boxcars ---
  const makeBoxcar = (zPos) => {
    const car = new THREE.Group();
    car.position.set(0, 0.14, zPos);
    const deck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.15, 0.36, 4.9)), darkIronMat);
    deck.position.y = 0.72;
    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.05, 1.82, 4.7)), woodMat);
    body.position.y = 1.80;
    body.castShadow = true;
    const roof = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.12, 1.12, 4.8, 12, 1, false, 0, Math.PI)), darkIronMat);
    roof.rotation.z = Math.PI / 2;
    roof.rotation.y = Math.PI / 2;
    roof.scale.set(0.32, 1, 1);
    roof.position.y = 2.72;
    [-1.0, 1.0].forEach((sx) => {
      [-1.4, 1.4].forEach((wz) => {
        const w = new THREE.Mesh(wheelGeo, darkIronMat);
        w.position.set(sx, 0.42, wz);
        car.add(w);
      });
    });
    car.add(deck, body, roof);
    return car;
  };

  train.add(loco, tender, makeBoxcar(-4.8), makeBoxcar(-10.5));
  return { train, funnelLocalPos: new THREE.Vector3(0, 3.3, 8.18) };
}

// High-detail Animated Wave & Fresnel Reflection Harbor Water (subdivided Gerstner swell + sun glitter + foam)
export function createAnimatedHarborWater({ width, depth, uniforms, trackGeo, trackMat }) {
  const waterMat = trackMat(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms,
      vertexShader: `
        uniform float uTime;
        varying vec3 vWp;
        varying float vWaveH;
        void main() {
          vec3 p = position;
          vec4 baseWp = modelMatrix * vec4(p, 1.0);
          float w1 = sin(baseWp.x * 0.14 + uTime * 1.45) * 0.16;
          float w2 = cos(baseWp.z * 0.18 - uTime * 1.25 + baseWp.x * 0.06) * 0.12;
          float w3 = sin((baseWp.x + baseWp.z) * 0.28 + uTime * 2.15) * 0.06;
          float wave = w1 + w2 + w3;
          p.z += wave; // PlaneGeometry is rotated -PI/2 on X, so local +Z is world +Y
          vWaveH = wave;
          vec4 wp = modelMatrix * vec4(p, 1.0);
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
        varying float vWaveH;
        ${NOISE_GLSL}
        void main() {
          vec2 xz = vWp.xz;
          float n1 = mFbm(xz * 0.14 + vec2(uTime * 0.35, -uTime * 0.24));
          float n2 = mFbm(xz * 0.32 - vec2(uTime * 0.28, uTime * 0.30));
          float n3 = mNoise(xz * 0.65 + vec2(uTime * 0.55, uTime * 0.42));
          vec3 N = normalize(vec3((n1 - 0.5) * 0.36 + (n3 - 0.5) * 0.14, 1.0, (n2 - 0.5) * 0.36 + (n3 - 0.5) * 0.14));
          vec3 V = normalize(cameraPosition - vWp);
          float fres = pow(max(1.0 - max(dot(N, V), 0.0), 0.0001), 3.0);
          vec3 H = normalize(uSunDir + V);
          float specSharp = pow(max(dot(N, H), 0.0001), 96.0);
          float specBroad = pow(max(dot(N, H), 0.0001), 18.0);

          vec3 deepCol = mix(vec3(0.035, 0.125, 0.195), vec3(0.14, 0.04, 0.04), uDefcon);
          vec3 shallowTint = mix(vec3(0.10, 0.28, 0.38), vec3(0.28, 0.08, 0.06), uDefcon);
          vec3 skyRefl = mix(vec3(0.42, 0.62, 0.78), vec3(0.55, 0.18, 0.12), uDefcon);
          vec3 sunRefl = vec3(1.0, 0.88, 0.66);

          vec3 col = mix(deepCol, shallowTint, clamp(vWaveH * 1.8 + 0.35, 0.0, 1.0));
          col = mix(col, skyRefl, fres * 0.68);
          col += sunRefl * (specBroad * 0.18 + specSharp * 0.85);

          // Crisp sunlit crest foam glints
          float crestFoam = smoothstep(0.18, 0.31, vWaveH + (n2 - 0.5) * 0.12);
          col = mix(col, vec3(0.76, 0.88, 0.94), crestFoam * 0.28);

          // Expanding tactical sonar/radar pulse ring across bay surface
          float rDist = length(xz);
          float sweepR = fract(uTime * 0.12) * 165.0;
          float ring = exp(-pow((rDist - sweepR) * 0.24, 2.0));
          vec3 radarCol = mix(vec3(0.15, 0.85, 1.0), vec3(1.0, 0.25, 0.15), uDefcon);
          col += radarCol * ring * 0.32 * uRadarVis;

          float alpha = clamp(0.42 + fres * 0.30 + crestFoam * 0.14 + ring * 0.14 * uRadarVis, 0.40, 0.82);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    })
  );

  const waterMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(width, depth, 64, 48)), waterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.y = 0.0;
  return { waterMesh, waterMat };
}

// Vintage 1910s–1920s Marleyan motorcar / military staff sedan (bow aligned along +Z)
export function buildVintageCarGroup({ bodyMat, ironMat, brassMat, trackGeo, trackMat }) {
  const car = new THREE.Group();
  const chassis = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.18, 0.24, 2.55)), ironMat);
  chassis.position.y = 0.34;
  chassis.castShadow = true;

  const hood = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.92, 0.42, 0.96)), bodyMat);
  hood.position.set(0, 0.62, 0.72);
  hood.castShadow = true;

  const grille = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.76, 0.36, 0.08)), brassMat);
  grille.position.set(0, 0.60, 1.22);

  const cabin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.06, 0.68, 1.28)), bodyMat);
  cabin.position.set(0, 0.80, -0.32);
  cabin.castShadow = true;

  const roof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.14, 0.14, 1.38)), ironMat);
  roof.position.set(0, 1.18, -0.32);

  const lampMat = trackMat ? trackMat(new THREE.MeshBasicMaterial({ color: 0xffe8a3 })) : brassMat;
  [-0.36, 0.36].forEach((lx) => {
    const hl = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.11, 6, 6)), lampMat);
    hl.position.set(lx, 0.56, 1.26);
    car.add(hl);
  });

  const wheelGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.28, 0.14, 10));
  wheelGeo.rotateZ(Math.PI / 2);
  [-0.62, 0.62].forEach((sx) => {
    [-0.82, 0.86].forEach((wz) => {
      const w = new THREE.Mesh(wheelGeo, ironMat);
      w.position.set(sx, 0.28, wz);
      car.add(w);
    });
  });

  car.add(chassis, hood, grille, cabin, roof);
  return car;
}

// Detailed harbor tugboat / coastal freight barge
export function buildHarborTugGroup({ hullMat, deckMat, woodMat, brassMat, trackGeo }) {
  const tug = new THREE.Group();
  const hull = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.15, 0.55, 2.8)), hullMat);
  hull.position.y = 0.22;
  hull.castShadow = true;
  const bow = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.58, 0.9, 4)), hullMat);
  bow.rotation.x = Math.PI / 2;
  bow.rotation.z = Math.PI / 4;
  bow.position.set(0, 0.22, 1.82);
  const wheelhouse = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.76, 0.72, 0.96)), woodMat);
  wheelhouse.position.set(0, 0.78, 0.25);
  wheelhouse.castShadow = true;
  const roof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.84, 0.12, 1.05)), deckMat);
  roof.position.set(0, 1.18, 0.25);
  const funnel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.20, 0.9, 8)), brassMat);
  funnel.position.set(0, 0.96, -0.58);
  tug.add(hull, bow, wheelhouse, roof, funnel);
  return tug;
}
