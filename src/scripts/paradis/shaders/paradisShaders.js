import * as THREE from 'three';
import { TERRAIN_NOISE_GLSL, RAYLEIGH_SKY_GLSL } from '../../terrainPbrUtils.js';
import { WALL_MARIA_R, WALL_ROSE_R, WALL_SINA_R, TERRAIN_SPAN } from '../paradisLoreData.js';

export function createParadisSkyMaterial(skyUniforms) {
  return new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      ${RAYLEIGH_SKY_GLSL}
      void main() {
        vec3 col = evalRayleighSky(vDir, uSunDir, uDefcon);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

// Photorealistic Terrain Shader: Triplanar granite rock, hydraulic drainage AO,
// segmented agricultural farm grids, altitude/slope splatting, micro-normal detail,
// topographic contour lines, and concentric radar sweep (with NaN-safe pow guards).
export function createParadisTerrainMaterial({ biomeTexs, splatMaskTex, terrainUniforms }) {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    normalMap: biomeTexs.terrainNormalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: biomeTexs.terrainRoughnessMap,
    roughness: 0.92,
    metalness: 0.02,
    envMapIntensity: 0.26,
    vertexColors: false,
  });

  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, terrainUniforms, {
      uGrassTex: { value: biomeTexs.grassTex },
      uDirtTex: { value: biomeTexs.dirtTex },
      uRockTex: { value: biomeTexs.rockTex },
      uSnowTex: { value: biomeTexs.snowTex },
      uSplatMaskTex: { value: splatMaskTex },
      uTerrainSpan: { value: TERRAIN_SPAN },
    });

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         ${TERRAIN_NOISE_GLSL}
         uniform float uReliefScale;
         varying vec3 vTerrainWorldPos;
         varying vec3 vTerrainWorldNorm;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         if (transformed.y > 0.0) {
           // GPU ridged vertex displacement accentuating northern mountain crags & snow peaks
           float ridgeAmp = smoothstep(13.0, 42.0, transformed.y);
           float cragN = 1.0 - abs(fbm2(transformed.xz * 0.052 + vec2(3.7, 8.1)) * 2.0 - 1.0);
           transformed.y += cragN * ridgeAmp * 14.5;
           transformed.y *= mix(0.24, 1.0, uReliefScale);
         }`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
         vec4 wpParadis = modelMatrix * vec4(transformed, 1.0);
         vTerrainWorldPos = wpParadis.xyz;
         vTerrainWorldNorm = normalize(mat3(modelMatrix) * normal);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         ${TERRAIN_NOISE_GLSL}
         uniform sampler2D uGrassTex;
         uniform sampler2D uDirtTex;
         uniform sampler2D uRockTex;
         uniform sampler2D uSnowTex;
         uniform sampler2D uSplatMaskTex;
         uniform float uTime;
         uniform float uDefcon;
         uniform float uRadarVis;
         uniform float uContours;
         uniform float uTerrainSpan;
         uniform float uReflectClip;
         uniform float uVolFog;
         uniform vec3 uSunDir;
         varying vec3 vTerrainWorldPos;
         varying vec3 vTerrainWorldNorm;
         vec4 triplanarRock(vec3 p, vec3 n) {
           vec3 an = pow(max(abs(n), vec3(0.0001)), vec3(4.0));
           an /= max(an.x + an.y + an.z, 0.0001);
           vec4 tx = texture2D(uRockTex, p.zy * 0.048);
           vec4 ty = texture2D(uRockTex, p.xz * 0.048);
           vec4 tz = texture2D(uRockTex, p.xy * 0.048);
           return tx * an.x + ty * an.y + tz * an.z;
         }
         float sdSeg2(vec2 p, vec2 a, vec2 b) {
           vec2 pa = p - a;
           vec2 ba = b - a;
           float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
           return length(pa - ba * h);
         }
         float evalRiverX(float z) {
           float g0 = exp(-pow((z + 118.0) / 17.0, 2.0));
           float g1 = exp(-pow((z + 42.0) / 16.0, 2.0));
           float g2 = exp(-pow(z / 19.0, 2.0));
           float g3 = exp(-pow((z - 42.0) / 15.0, 2.0));
           float g4 = exp(-pow((z - 101.0) / 10.0, 2.0));
           float g5 = exp(-pow((z - 139.0) / 8.5, 2.0));
           float g6 = exp(-pow((z - 196.0) / 20.0, 2.0));
           return -9.0 * g0 + 11.0 * g1 + 26.0 * g2 - 10.5 * g3 + 8.5 * g4 - 7.5 * g5 + 11.5 * g6;
         }`
      )
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
         if (uReflectClip > 0.5 && vTerrainWorldPos.y < -0.15) discard;`
      )
      .replace(
        '#include <map_fragment>',
        `
         vec2 eUv = clamp((vTerrainWorldPos.xz + uTerrainSpan * 0.5) / uTerrainSpan, 0.001, 0.999);
         vec4 splat = texture2D(uSplatMaskTex, eUv);
         float flowW = splat.g;
         float concavity = splat.b;
         float screeW = splat.a;

         vec2 tXZ = vTerrainWorldPos.xz;
         float tH = vTerrainWorldPos.y;
         float tR = length(tXZ);
         float slope = 1.0 - clamp(vTerrainWorldNorm.y, 0.0, 1.0);
         float macro = fbm2(tXZ * 0.016);

         vec3 cGrass = texture2D(uGrassTex, tXZ * 0.068).rgb * (0.48 + 0.16 * macro);
         vec3 cDirt = texture2D(uDirtTex, tXZ * 0.075).rgb * 0.58;
         vec3 cRock = triplanarRock(vTerrainWorldPos, normalize(vTerrainWorldNorm)).rgb * 0.38;
         vec3 cSnow = texture2D(uSnowTex, tXZ * 0.055).rgb * 0.96;

         // Compute exact River & Road SDF distances first so agricultural fields strictly terminate at road verges & riverbanks
         float riverX = evalRiverX(tXZ.y);
         float riverX2 = evalRiverX(tXZ.y + 2.0);
         float riverSlope = sqrt(1.0 + pow((riverX2 - riverX) * 0.5, 2.0));
         float riverDist = (tXZ.y >= -160.0 && tXZ.y <= 250.0) ? abs(tXZ.x - riverX) / riverSlope : 999.0;

         float nsDist = (tXZ.y >= -${WALL_MARIA_R + 4}.0 && tXZ.y <= 242.0) ? abs(tXZ.x - riverX - 7.4) : 999.0;
         float ewDist = (abs(tXZ.x) <= ${WALL_MARIA_R + 6}.0) ? abs(tXZ.y) : 999.0;
         float patrolDist = min(abs(tR - ${WALL_SINA_R - 4}.4), min(abs(tR - ${WALL_ROSE_R - 4}.4), abs(tR - ${WALL_MARIA_R - 4}.4)));
         float mitrasAveDist = min(abs(tR - 23.0), min(abs(tR - 44.0), abs(tR - 58.0)));
         float diagDist = (tR >= 12.0 && tR <= ${WALL_SINA_R - 2}.0) ? min(abs(tXZ.x - tXZ.y), abs(tXZ.x + tXZ.y)) * 0.7071 : 999.0;
         float pavedDist = min(min(nsDist, ewDist), min(mitrasAveDist, diagDist));

         float trScout = sdSeg2(tXZ, vec2(0.0, ${WALL_SINA_R + 6}.0), vec2(-45.0, 88.0));
         float trUtg = sdSeg2(tXZ, vec2(-45.0, 88.0), vec2(-78.0, 114.0));
         float trQuinta = sdSeg2(tXZ, vec2(-78.0, 114.0), vec2(-${WALL_ROSE_R + 4}.0, 0.0));
         float trOrph = sdSeg2(tXZ, vec2(0.0, ${WALL_SINA_R + 6}.0), vec2(55.0, 96.0));
         float trRag = sdSeg2(tXZ, vec2(55.0, 96.0), vec2(38.0, 134.0));
         float trKaranRag = sdSeg2(tXZ, vec2(${WALL_ROSE_R + 4}.0, 0.0), vec2(38.0, 134.0));
         float trRagShig = sdSeg2(tXZ, vec2(38.0, 134.0), vec2(4.0, ${WALL_MARIA_R - 4}.0));
         float trDauper = sdSeg2(tXZ, vec2(-4.0, ${WALL_ROSE_R + 6}.0), vec2(-64.0, 136.0));
         float trGiant = sdSeg2(tXZ, vec2(-64.0, 136.0), vec2(-102.0, 178.0));
         float ruralDist = min(patrolDist, min(min(min(trScout, trUtg), min(trQuinta, trOrph)), min(min(trRag, trKaranRag), min(trRagShig, min(trDauper, trGiant)))));
         float minCorridor = min(riverDist - 2.2, min(pavedDist, ruralDist));

         // Surveyed polar-aligned agricultural estates inside Sina-Rose-Maria rings (never bleeding across roads or river!)
         float ringBelt = smoothstep(81.5, 86.5, tR) * (1.0 - smoothstep(149.0, 154.0, tR)) * smoothstep(2.0, 4.5, tH) * (1.0 - smoothstep(0.18, 0.32, slope));
         float corridorCut = smoothstep(2.6, 4.8, minCorridor);
         float theta = atan(tXZ.y, tXZ.x) + 3.14159265;
         vec2 polarUv = vec2(theta * 14.0, tR * 0.082);
         vec2 farmCell = floor(polarUv);
         vec2 farmFract = fract(polarUv);
         float parcelId = hash2(farmCell);
         float borderMin = min(min(farmFract.x, 1.0 - farmFract.x), min(farmFract.y, 1.0 - farmFract.y));
         float parcelEdge = smoothstep(0.035, 0.11, borderMin);
         float hedgeBand = (1.0 - smoothstep(0.02, 0.07, borderMin)) * smoothstep(0.0, 0.025, borderMin);

         float plowRow = 0.90 + 0.10 * sin((polarUv.y + step(0.5, fract(parcelId * 7.3)) * polarUv.x) * 26.0);
         vec3 cropGoldenWheat = vec3(0.42, 0.33, 0.11) * plowRow;
         vec3 cropLushClover = vec3(0.12, 0.24, 0.07) * plowRow;
         vec3 cropSpringGreen = vec3(0.19, 0.30, 0.09) * plowRow;
         vec3 cropTilledLoam = vec3(0.14, 0.10, 0.065) * plowRow;
         vec3 farmTone = mix(cropLushClover, mix(cropGoldenWheat, mix(cropTilledLoam, cropSpringGreen, step(0.76, parcelId)), step(0.50, parcelId)), step(0.24, parcelId));
         farmTone = mix(vec3(0.12, 0.10, 0.08), farmTone, parcelEdge);
         farmTone = mix(farmTone, vec3(0.055, 0.11, 0.035), hedgeBand * 0.72);
         cGrass = mix(cGrass, farmTone, ringBelt * corridorCut * 0.88);

         // Shore transition & slate cliffs
         float shoreW = (1.0 - smoothstep(0.2, 2.2, tH)) * smoothstep(-3.0, 0.0, tH);
         float dirtW = clamp(smoothstep(0.14, 0.32, slope) * 0.45 + flowW * 0.50 + screeW * 0.45, 0.0, 1.0);
         float rockW = smoothstep(0.20, 0.44, slope + (macro - 0.5) * 0.12);
         float snowW = smoothstep(22.0, 39.0, tH + (macro - 0.5) * 7.5) * (1.0 - smoothstep(0.46, 0.74, slope));
         snowW = max(snowW, smoothstep(26.0, 44.0, tH) * smoothstep(0.50, 0.76, concavity) * 0.85);

         vec3 tAlbedo = mix(cGrass, cDirt, dirtW);
         tAlbedo = mix(tAlbedo, cRock, rockW);
         tAlbedo = mix(tAlbedo, vec3(0.11, 0.11, 0.10), shoreW * 0.82);
         tAlbedo = mix(tAlbedo, cSnow, snowW);

         // Wet stone margin & sandy gravel embankment along river canal passage
         float canalBankMask = (1.0 - smoothstep(3.2, 6.4, riverDist)) * smoothstep(-1.5, 2.5, tH);
         tAlbedo = mix(tAlbedo, vec3(0.21, 0.19, 0.16), canalBankMask * 0.82);

         // Analytical SDF urban plazas (Mitras Capital & 12 circular gate bastions)
         float dBastionS = min(min(length(tXZ - vec2(0.0, ${WALL_SINA_R + 5.5})), length(tXZ - vec2(0.0, -${WALL_SINA_R + 5.5}))), min(length(tXZ - vec2(${WALL_SINA_R + 5.5}, 0.0)), length(tXZ - vec2(-${WALL_SINA_R + 5.5}, 0.0)))) - 10.2;
         float dBastionR = min(min(length(tXZ - vec2(0.0, ${WALL_ROSE_R + 5.5})), length(tXZ - vec2(0.0, -${WALL_ROSE_R + 5.5}))), min(length(tXZ - vec2(${WALL_ROSE_R + 5.5}, 0.0)), length(tXZ - vec2(-${WALL_ROSE_R + 5.5}, 0.0)))) - 11.0;
         float dBastionM = min(min(length(tXZ - vec2(0.0, ${WALL_MARIA_R + 5.5})), length(tXZ - vec2(0.0, -${WALL_MARIA_R + 5.5}))), min(length(tXZ - vec2(${WALL_MARIA_R + 5.5}, 0.0)), length(tXZ - vec2(-${WALL_MARIA_R + 5.5}, 0.0)))) - 11.0;
         float dBastionAny = min(dBastionS, min(dBastionR, dBastionM));
         float dMitrasPlaza = tR - 70.0;
         float dUrbanPlaza = min(dMitrasPlaza, dBastionAny);
         float plazaMask = (1.0 - smoothstep(-2.5, 2.5, dUrbanPlaza)) * step(1.8, tH) * (1.0 - smoothstep(0.24, 0.42, slope));
         vec2 cobbleGrid = abs(fract(tXZ * 0.72) - 0.5);
         float cobbleStone = 0.86 + 0.14 * smoothstep(0.05, 0.25, min(cobbleGrid.x, cobbleGrid.y));
         vec3 plazaCol = mix(cDirt * 0.86, vec3(0.28, 0.26, 0.23) * cobbleStone, 0.72);
         tAlbedo = mix(tAlbedo, plazaCol, plazaMask * 0.76);

         // Crisp Imperial Dressed-Limestone Highways (high contrast curb & cobblestone surface)
         float pavedMask = (1.0 - smoothstep(1.65, 2.65, pavedDist)) * step(1.8, tH) * (1.0 - smoothstep(0.30, 0.48, slope));
         float pavedCurb = exp(-pow((pavedDist - 2.35) / 0.52, 2.0)) * step(1.8, tH) * (1.0 - smoothstep(0.30, 0.48, slope));
         vec3 pavedCol = vec3(0.55, 0.50, 0.42) * (0.90 + 0.10 * smoothstep(0.1, 0.4, min(cobbleGrid.x, cobbleGrid.y)));
         tAlbedo = mix(tAlbedo, vec3(0.14, 0.13, 0.11), pavedCurb * 0.62);
         tAlbedo = mix(tAlbedo, pavedCol, pavedMask * 0.94);

         // Packed Sandy-Ochre Countryside Roads with grassy verge & twin wagon-wheel tracks
         float ruralMask = (1.0 - smoothstep(1.45, 2.45, ruralDist)) * step(1.8, tH) * (1.0 - smoothstep(0.30, 0.48, slope));
         float ruralVerge = exp(-pow((ruralDist - 2.2) / 0.55, 2.0)) * step(1.8, tH) * (1.0 - smoothstep(0.30, 0.48, slope));
         float wheelRuts = smoothstep(0.28, 0.78, abs(ruralDist - 0.68));
         vec3 dirtRoadCol = mix(vec3(0.31, 0.24, 0.16), vec3(0.49, 0.40, 0.28), wheelRuts);
         tAlbedo = mix(tAlbedo, vec3(0.11, 0.14, 0.06), ruralVerge * 0.55);
         tAlbedo = mix(tAlbedo, dirtRoadCol, ruralMask * 0.92);
         float anyRoadMask = max(pavedMask, ruralMask);

         // Contact AO along Wall Maria / Rose / Sina + bastion bases + gully crevice AO + soft drifting cloud shadows
         float aoM = exp(-pow((tR - ${WALL_MARIA_R}.0) / 3.2, 2.0));
         float aoR = exp(-pow((tR - ${WALL_ROSE_R}.0) / 3.0, 2.0));
         float aoS = exp(-pow((tR - ${WALL_SINA_R}.0) / 2.8, 2.0));
         float aoBastion = exp(-pow(abs(dBastionAny) / 2.4, 2.0));
         float wallAO = 1.0 - max(max(aoM, aoR), max(aoS, aoBastion * 0.85)) * 0.44;
         float gullyAO = mix(1.0, 0.74, clamp((concavity - 0.48) * 1.6, 0.0, 1.0) * 0.75 + flowW * 0.30);
         float cloudField = fbm2(tXZ * 0.0072 + vec2(uTime * 0.013, uTime * 0.005));
         float cloudShadow = mix(1.0, 0.68, smoothstep(0.47, 0.78, cloudField) * uVolFog);
         tAlbedo *= wallAO * gullyAO * cloudShadow;

         float terrainSnow = snowW;
         diffuseColor.rgb = tAlbedo;
        `
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
         float mC = fbm2(vTerrainWorldPos.xz * 0.16);
         float mX = fbm2((vTerrainWorldPos.xz + vec2(0.75, 0.0)) * 0.16);
         float mZ = fbm2((vTerrainWorldPos.xz + vec2(0.0, 0.75)) * 0.16);
         normal = normalize(normal + vec3(mC - mX, 0.0, mC - mZ) * 0.36);`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
         roughnessFactor = mix(0.92, 0.72, clamp(flowW * 0.35 + terrainSnow * 0.55 + anyRoadMask * 0.32, 0.0, 1.0));`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
         float contourVal = abs(fract(vTerrainWorldPos.y * 0.22) - 0.5);
         float contourLine = 1.0 - smoothstep(0.0, 0.042, contourVal);
         vec3 hudTint = mix(vec3(0.12, 0.74, 0.94), vec3(1.0, 0.24, 0.14), uDefcon);
         totalEmissiveRadiance += hudTint * contourLine * 0.11 * uContours * smoothstep(1.5, 6.0, vTerrainWorldPos.y);

         float rDist = length(vTerrainWorldPos.xz);
         float ang = (atan(vTerrainWorldPos.z, vTerrainWorldPos.x) + 3.14159265) / 6.2831853;
         float sweep = fract(ang - uTime * 0.18);
         float sweepBeam = smoothstep(0.0, 0.14, sweep) * (1.0 - smoothstep(0.135, 0.14, sweep));
         totalEmissiveRadiance += hudTint * sweepBeam * 0.20 * uRadarVis * step(rDist, 290.0);`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
         // Multi-bounce Global Illumination: sky zenith fill, snow/farmland cliff bounce & Mitras warm radiance bleed
         float skyGIMask = clamp(0.5 + 0.5 * vTerrainWorldNorm.y, 0.0, 1.0);
         vec3 skyGICol = mix(vec3(0.09, 0.16, 0.25), vec3(0.24, 0.05, 0.04), uDefcon);
         float sunBounceFace = clamp(0.35 - 0.65 * dot(normalize(vTerrainWorldNorm.xz + vec2(0.0001)), normalize(uSunDir.xz)), 0.0, 1.0);
         vec3 alpineBounceCol = mix(vec3(0.20, 0.23, 0.14), vec3(0.44, 0.50, 0.58), terrainSnow);
         vec3 ringWarmBounce = mix(alpineBounceCol, vec3(0.32, 0.25, 0.14), step(75.0, tR) * step(tR, 158.0) * (1.0 - terrainSnow));
         float urbanRadiance = (1.0 - smoothstep(14.0, 48.0, tR)) * smoothstep(2.0, 5.0, vTerrainWorldPos.y);
         vec3 urbanGlowCol = mix(vec3(0.28, 0.18, 0.08), vec3(0.46, 0.11, 0.05), uDefcon);
         vec3 terrainGI = skyGICol * skyGIMask * 0.30 + ringWarmBounce * sunBounceFace * 0.38 + urbanGlowCol * urbanRadiance * 0.24;
         reflectedLight.indirectDiffuse += terrainGI * diffuseColor.rgb;`
      )
      .replace(
        '#include <fog_fragment>',
        `#include <fog_fragment>
         if (uVolFog > 0.5) {
           vec3 vRay = cameraPosition - vTerrainWorldPos;
           float vDist = length(vRay);
           vec3 vDirN = vRay / max(vDist, 0.0001);
           float heightDensity = exp(-max(vTerrainWorldPos.y, 0.0) * 0.036);
           float volFactor = (1.0 - exp(-vDist * 0.00185)) * mix(0.24, 0.78, heightDensity);
           float mie = pow(max(dot(-vDirN, normalize(uSunDir)), 0.0001), 5.0);
           vec3 vFogBase = mix(vec3(0.09, 0.16, 0.23), vec3(0.20, 0.04, 0.03), uDefcon);
           vec3 vFogSun = mix(vec3(0.54, 0.44, 0.33), vec3(0.62, 0.18, 0.10), uDefcon);
           vec3 vFogCol = mix(vFogBase, vFogSun, mie * 0.55);
           gl_FragColor.rgb = mix(gl_FragColor.rgb, vFogCol, clamp(volFactor, 0.0, 0.80));
         }`
      );
  };

  return mat;
}

// Weathered PBR Wall Masonry Material: vertical rain streaks, base moss/dirt, parapet wear + volumetric fog
export function createWallWeatheredMaterial(wallPBR, terrainUniforms) {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xa7a298,
    map: wallPBR.map,
    normalMap: wallPBR.normalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: wallPBR.roughnessMap,
    roughness: 0.88,
    metalness: 0.03,
    envMapIntensity: 0.42,
    side: THREE.DoubleSide,
  });

  mat.onBeforeCompile = (shader) => {
    if (terrainUniforms) {
      Object.assign(shader.uniforms, {
        uDefcon: terrainUniforms.uDefcon,
        uVolFog: terrainUniforms.uVolFog,
        uSunDir: terrainUniforms.uSunDir,
      });
    }
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec2 vWallUv;
         varying vec3 vWallWorld;
         varying vec3 vWallWorldNorm;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
         vWallUv = uv;
         vWallWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
         vWallWorldNorm = normalize(mat3(modelMatrix) * normal);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         ${TERRAIN_NOISE_GLSL}
         uniform float uDefcon;
         uniform float uVolFog;
         uniform vec3 uSunDir;
         varying vec2 vWallUv;
         varying vec3 vWallWorld;
         varying vec3 vWallWorldNorm;`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
         float rainStreak = fbm2(vec2(vWallWorld.x * 0.24 + vWallWorld.z * 0.24, vWallUv.y * 1.4));
         float streakMask = smoothstep(0.42, 0.85, rainStreak) * (1.0 - smoothstep(0.18, 0.96, vWallUv.y));
         float baseMoss = 1.0 - smoothstep(0.0, 0.26, vWallUv.y);
         float topWear = smoothstep(0.86, 1.0, vWallUv.y);
         diffuseColor.rgb *= mix(1.0, 0.74, streakMask * 0.55);
         diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.24, 0.30, 0.18), baseMoss * 0.45);
         diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.84, 0.82, 0.77), topWear * 0.28);`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
         // Ground-to-wall warm bounce irradiance + upper sky skylight fill
         vec3 wN = normalize(vWallWorldNorm);
         float groundBounce = (1.0 - smoothstep(0.0, 0.65, vWallUv.y)) * (0.45 + 0.55 * max(dot(-wN.xz, normalize(uSunDir.xz)), 0.0));
         vec3 giGround = mix(vec3(0.22, 0.24, 0.15), vec3(0.38, 0.12, 0.08), uDefcon) * groundBounce;
         vec3 giSky = mix(vec3(0.11, 0.18, 0.27), vec3(0.22, 0.06, 0.05), uDefcon) * smoothstep(0.32, 1.0, vWallUv.y);
         reflectedLight.indirectDiffuse += (giGround + giSky) * diffuseColor.rgb * 0.34 * (1.0 - baseMoss * 0.28);`
      )
      .replace(
        '#include <fog_fragment>',
        `#include <fog_fragment>
         if (uVolFog > 0.5) {
           vec3 wRay = cameraPosition - vWallWorld;
           float wDist = length(wRay);
           vec3 wDir = wRay / max(wDist, 0.0001);
           float hDen = exp(-max(vWallWorld.y, 0.0) * 0.035);
           float vf = (1.0 - exp(-wDist * 0.0017)) * mix(0.18, 0.64, hDen);
           float mie = pow(max(dot(-wDir, normalize(uSunDir)), 0.0001), 4.5);
           vec3 wFogCol = mix(mix(vec3(0.09, 0.16, 0.23), vec3(0.20, 0.04, 0.03), uDefcon), mix(vec3(0.52, 0.42, 0.31), vec3(0.58, 0.16, 0.10), uDefcon), mie * 0.5);
           gl_FragColor.rgb = mix(gl_FragColor.rgb, wFogCol, clamp(vf, 0.0, 0.72));
         }`
      );
  };

  return mat;
}

export function createOceanMaterial(oceanUniforms) {
  return new THREE.ShaderMaterial({
    uniforms: oceanUniforms,
    vertexShader: `
      uniform mat4 uReflectMatrix;
      varying vec3 vWorldPos;
      varying vec4 vReflectCoord;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vReflectCoord = uReflectMatrix * wp;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform float uDefcon;
      uniform float uGridVis;
      uniform sampler2D uReflectTex;
      uniform float uReflectStrength;
      varying vec3 vWorldPos;
      varying vec4 vReflectCoord;
      ${TERRAIN_NOISE_GLSL}
      void main() {
        vec2 xz = vWorldPos.xz;
        float w1 = fbm2(xz * 0.048 + vec2(uTime * 0.34, -uTime * 0.21));
        float w2 = fbm2(xz * 0.13 - vec2(uTime * 0.24, uTime * 0.27));
        vec3 N = normalize(vec3((w1 - 0.5) * 0.26, 1.0, (w2 - 0.5) * 0.26));
        vec3 V = normalize(cameraPosition - vWorldPos);
        float fresBase = max(1.0 - max(dot(N, V), 0.0), 0.0001);
        float fres = pow(fresBase, 3.6);
        vec3 H = normalize(uSunDir + V);
        float spec = pow(max(dot(N, H), 0.0001), 76.0);

        float dist = length(xz);
        float shallowMask = smoothstep(330.0, 232.0, dist);
        // Deep slate-blue ocean (#10202e -> #1a3142) matching orbital reconnaissance palette
        vec3 abyss = mix(vec3(0.063, 0.125, 0.180), vec3(0.08, 0.025, 0.025), uDefcon);
        vec3 coastal = mix(vec3(0.102, 0.192, 0.259), vec3(0.14, 0.045, 0.035), uDefcon);
        vec3 baseWater = mix(abyss, coastal, shallowMask * 0.9);
        vec3 skyRefl = mix(vec3(0.16, 0.27, 0.38), vec3(0.36, 0.08, 0.05), uDefcon);

        // Real-time Planar Reflection sampling with wave-normal distortion
        float validW = step(0.001, vReflectCoord.w);
        vec2 reflUv = (vReflectCoord.xy / max(vReflectCoord.w, 0.0001)) + vec2(N.x, N.z) * 0.095;
        vec2 clampedUv = clamp(reflUv, 0.002, 0.998);
        vec3 planarCol = texture2D(uReflectTex, clampedUv).rgb;
        float planarWeight = validW * uReflectStrength * (1.0 - smoothstep(420.0, 920.0, dist));
        vec3 envRefl = mix(skyRefl, planarCol, planarWeight);

        vec3 col = mix(baseWater, envRefl, clamp(fres * 0.86 + 0.12 * planarWeight, 0.0, 0.94));
        col += mix(vec3(0.96, 0.86, 0.70), vec3(0.96, 0.35, 0.15), uDefcon) * spec * 0.82;

        float shoreBand = exp(-pow((dist - 250.0) * 0.026, 2.0));
        float foam = smoothstep(0.54, 0.78, w1 * 0.6 + w2 * 0.4) * shoreBand;
        col = mix(col, vec3(0.68, 0.78, 0.86), foam * 0.56);

        // Crisp subtle orbital coordinate grid fading cleanly toward horizon
        vec2 gridCell = abs(fract(xz * 0.016) - 0.5);
        float gridLine = 1.0 - smoothstep(0.0, 0.022, min(gridCell.x, gridCell.y));
        float gridFade = smoothstep(262.0, 315.0, dist) * (1.0 - smoothstep(500.0, 760.0, dist));
        col += mix(vec3(0.10, 0.42, 0.58), vec3(0.58, 0.14, 0.10), uDefcon) * gridLine * gridFade * 0.22 * uGridVis;

        float camDist = length(cameraPosition - vWorldPos);
        float fogAmt = 1.0 - exp(-pow(camDist * 0.00088, 2.0));
        float sunAlign = pow(max(dot(-V, normalize(uSunDir)), 0.0001), 4.0);
        vec3 fogBase = mix(vec3(0.075, 0.135, 0.195), vec3(0.18, 0.035, 0.025), uDefcon);
        vec3 fogCol = mix(fogBase, mix(vec3(0.36, 0.31, 0.26), vec3(0.42, 0.12, 0.08), uDefcon), sunAlign * 0.48);
        col = mix(col, fogCol, clamp(fogAmt, 0.0, 0.90));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

export function createRiverMaterial(uniforms) {
  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uDefcon;
      uniform vec3 uSunDir;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      ${TERRAIN_NOISE_GLSL}
      void main() {
        float wA = fbm2(vec2(vUv.x * 26.0 - uTime * 1.45, vUv.y * 5.0));
        float wB = fbm2(vec2(vUv.x * 48.0 - uTime * 2.1, vUv.y * 9.0 + 3.1));
        vec3 N = normalize(vec3((wA - 0.5) * 0.25, 1.0, (wB - 0.5) * 0.25));
        vec3 V = normalize(cameraPosition - vWorldPos);
        float fres = pow(max(1.0 - max(dot(N, V), 0.0), 0.0001), 3.2);
        float spec = pow(max(dot(N, normalize(uSunDir + V)), 0.0001), 64.0);
        vec3 shallowBank = mix(vec3(0.10, 0.34, 0.42), vec3(0.22, 0.06, 0.05), uDefcon);
        vec3 centerDeep = mix(vec3(0.06, 0.18, 0.28), vec3(0.14, 0.03, 0.03), uDefcon);
        float edgeMask = abs(vUv.y - 0.5) * 2.0;
        vec3 col = mix(centerDeep, shallowBank, smoothstep(0.35, 0.95, edgeMask));
        col = mix(col, mix(vec3(0.34, 0.52, 0.66), vec3(0.45, 0.14, 0.10), uDefcon), fres * 0.48);
        col += vec3(0.92, 0.86, 0.72) * spec * 0.65;
        col = mix(col, vec3(0.72, 0.86, 0.92), smoothstep(0.58, 0.84, wA * 0.6 + wB * 0.4) * 0.35);
        gl_FragColor = vec4(col, 0.92);
      }
    `,
    transparent: true,
  });
}

// GPU-driven atmospheric embers (zero per-frame JS vertex upload)
export function createEmbersShaderMaterial(glowTex, uniforms) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: uniforms.uTime,
      uDefcon: uniforms.uDefcon,
      uGlowTex: { value: glowTex },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute float aSeed;
      uniform float uTime;
      uniform float uDefcon;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        float spd = mix(4.0, 12.0, uDefcon) * (0.7 + aSeed * 0.6);
        p.y = mod(p.y + uTime * spd, 165.0);
        p.x += sin(uTime * 0.9 + aSeed * 40.0) * 6.0;
        p.z += cos(uTime * 0.7 + aSeed * 28.0) * 6.0;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp((220.0 + uDefcon * 110.0) / -mv.z, 1.5, 5.5);
        vAlpha = mix(0.45, 0.82, uDefcon) * smoothstep(0.0, 20.0, p.y) * smoothstep(165.0, 130.0, p.y);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform sampler2D uGlowTex;
      uniform float uDefcon;
      varying float vAlpha;
      void main() {
        vec4 t = texture2D(uGlowTex, gl_PointCoord);
        vec3 col = mix(vec3(1.0, 0.66, 0.28), vec3(1.0, 0.26, 0.12), uDefcon);
        gl_FragColor = vec4(col * t.rgb, t.a * vAlpha);
      }
    `,
  });
}

// GPU animated dashed Scout ODM spline trail material
export function createOdmTrailMaterial(colorHex, uTimeUniform) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: uTimeUniform,
      uColor: { value: new THREE.Color(colorHex) },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float pulse = fract(vUv.x * 8.0 - uTime * 0.65);
        float dash = smoothstep(0.0, 0.18, pulse) * (1.0 - smoothstep(0.55, 0.72, pulse));
        float endFade = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
        gl_FragColor = vec4(uColor * (0.45 + 0.95 * dash), (0.18 + 0.65 * dash) * endFade);
      }
    `,
  });
}

export const PARADIS_CINEMA_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uDefcon: { value: 0 },
  },
  vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uDefcon;
    varying vec2 vUv;
    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }
    void main() {
      vec2 dir = vUv - 0.5;
      float rDist = length(dir);
      float caAmt = 0.00045 + rDist * 0.0014;
      float r = texture2D(tDiffuse, vUv + dir * caAmt).r;
      float g = texture2D(tDiffuse, vUv).g;
      float b = texture2D(tDiffuse, vUv - dir * caAmt).b;
      vec3 col = vec3(r, g, b);

      // Subtle thresholded warm anamorphic halation on bright snow peaks, beacons & specular glints
      vec3 hL = texture2D(tDiffuse, vUv + vec2(-0.0032, 0.0)).rgb;
      vec3 hR = texture2D(tDiffuse, vUv + vec2(0.0032, 0.0)).rgb;
      vec3 hU = texture2D(tDiffuse, vUv + vec2(0.0, 0.0022)).rgb;
      vec3 hD = texture2D(tDiffuse, vUv + vec2(0.0, -0.0022)).rgb;
      vec3 blurSample = (hL + hR + hU + hD) * 0.25;
      float luma = dot(blurSample, vec3(0.299, 0.587, 0.114));
      float halationMask = smoothstep(0.68, 0.96, luma);
      vec3 halationTint = mix(vec3(1.0, 0.78, 0.52), vec3(1.0, 0.34, 0.18), uDefcon);
      col += blurSample * halationTint * halationMask * 0.16;

      // Dual-tone cinema split-toning: cool steel-cobalt shadows + warm golden-ivory highlights
      float colLuma = dot(col, vec3(0.299, 0.587, 0.114));
      vec3 coolShadow = mix(vec3(0.04, 0.08, 0.14), vec3(0.11, 0.02, 0.02), uDefcon);
      vec3 warmHigh = mix(vec3(1.04, 0.99, 0.93), vec3(1.12, 0.84, 0.76), uDefcon);
      col = mix(col + coolShadow * 0.12 * (1.0 - smoothstep(0.0, 0.38, colLuma)), col * warmHigh, smoothstep(0.35, 0.92, colLuma));

      // Gentle filmic S-curve contrast + DEFCON crimson grade
      col = mix(col, col * col * (3.0 - 2.0 * col), 0.18);
      vec3 crimson = vec3(col.r * 1.15 + 0.01, col.g * 0.84, col.b * 0.80);
      col = mix(col, crimson, uDefcon * 0.72);

      // Oval cinema vignette + ultra-fine film grain
      vec2 vDir = dir * vec2(1.05, 1.18);
      float vig = 1.0 - dot(vDir, vDir) * 0.32;
      col *= vig;
      float grain = (hash12(vUv * vec2(1280.0, 720.0) + fract(uTime * 15.7) * 80.0) - 0.5) * 0.011;
      col += grain;
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `,
};

// Animated Volumetric Cloud & Mountain Mist Deck Material
export function createVolumetricCloudMaterial(uniforms) {
  return new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uDefcon;
      uniform vec3 uSunDir;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      ${TERRAIN_NOISE_GLSL}
      void main() {
        vec2 centered = (vUv - 0.5) * 2.0;
        float radial = 1.0 - smoothstep(0.32, 1.0, length(centered));
        vec2 flowUv = vWorldPos.xz * 0.011 + vec2(uTime * 0.022, -uTime * 0.009);
        float d1 = fbm2(flowUv);
        float d2 = fbm2(flowUv * 2.3 + vec2(-uTime * 0.018, uTime * 0.012));
        float density = smoothstep(0.42, 0.78, d1 * 0.65 + d2 * 0.35) * radial;
        if (density < 0.01) discard;

        vec3 V = normalize(cameraPosition - vWorldPos);
        float hg = pow(max(dot(-V, normalize(uSunDir)), 0.0001), 4.0);
        vec3 shadowCol = mix(vec3(0.20, 0.28, 0.38), vec3(0.26, 0.08, 0.07), uDefcon);
        vec3 sunlitCol = mix(vec3(0.88, 0.84, 0.76), vec3(0.88, 0.36, 0.22), uDefcon);
        vec3 scatterCol = mix(vec3(0.98, 0.88, 0.72), vec3(1.0, 0.42, 0.22), uDefcon);
        vec3 col = mix(shadowCol, sunlitCol, smoothstep(0.25, 0.85, d2));
        col += scatterCol * hg * 0.32;

        float distFade = 1.0 - smoothstep(460.0, 960.0, length(cameraPosition - vWorldPos));
        gl_FragColor = vec4(col, density * 0.34 * distFade);
      }
    `,
  });
}

// Animated Volumetric God-Ray / Sun-Shaft Light Volume Material
export function createVolumetricShaftMaterial(uniforms) {
  return new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNorm;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNorm = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uDefcon;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNorm;
      ${TERRAIN_NOISE_GLSL}
      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos);
        float edgeFade = pow(max(abs(dot(normalize(vWorldNorm), V)), 0.0001), 1.85);
        float vFade = smoothstep(0.0, 0.32, vUv.y) * smoothstep(1.0, 0.18, vUv.y);
        float streak = fbm2(vec2(vUv.x * 9.0 + uTime * 0.045, vUv.y * 2.2 - uTime * 0.025));
        float intensity = edgeFade * vFade * smoothstep(0.28, 0.86, streak);
        vec3 shaftCol = mix(vec3(0.95, 0.80, 0.56), vec3(0.96, 0.28, 0.14), uDefcon);
        gl_FragColor = vec4(shaftCol, intensity * mix(0.09, 0.13, uDefcon));
      }
    `,
  });
}

// Animated Volumetric Low-Lying Valley, River & Alpine Ravine Fog Volume
export function createValleyFogLayerMaterial(uniforms) {
  return new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uDefcon;
      uniform vec3 uSunDir;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      ${TERRAIN_NOISE_GLSL}
      void main() {
        vec2 c = (vUv - 0.5) * 2.0;
        float maskR = 1.0 - smoothstep(0.35, 1.0, length(c));
        vec2 mistUv = vWorldPos.xz * 0.018 + vec2(uTime * 0.016, uTime * 0.009);
        float nA = fbm2(mistUv);
        float nB = fbm2(mistUv * 2.1 - vec2(uTime * 0.014, -uTime * 0.008));
        float mist = smoothstep(0.38, 0.80, nA * 0.6 + nB * 0.4) * maskR;
        if (mist < 0.01) discard;

        vec3 V = normalize(cameraPosition - vWorldPos);
        float sunForward = pow(max(dot(-V, normalize(uSunDir)), 0.0001), 3.2);
        vec3 baseMist = mix(vec3(0.30, 0.42, 0.52), vec3(0.38, 0.12, 0.10), uDefcon);
        vec3 warmMist = mix(vec3(0.76, 0.68, 0.58), vec3(0.72, 0.24, 0.15), uDefcon);
        vec3 col = mix(baseMist, warmMist, sunForward * 0.55);
        gl_FragColor = vec4(col, mist * 0.24);
      }
    `,
  });
}
