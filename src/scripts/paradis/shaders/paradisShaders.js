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
           // GPU ridged vertex displacement accentuating northern mountain crags & peaks
           float ridgeAmp = smoothstep(14.0, 44.0, transformed.y);
           float cragN = 1.0 - abs(fbm2(transformed.xz * 0.055 + vec2(3.7, 8.1)) * 2.0 - 1.0);
           transformed.y += cragN * ridgeAmp * 11.5;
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

         // Segmented patchwork agricultural farmland grids inside Sina-Rose-Maria rings
         float ringBelt = smoothstep(81.5, 87.5, tR) * (1.0 - smoothstep(148.5, 154.5, tR)) * smoothstep(2.0, 4.5, tH) * (1.0 - smoothstep(0.16, 0.30, slope));
         vec2 farmCell = floor(tXZ * 0.085);
         vec2 farmFract = fract(tXZ * 0.085);
         float parcelId = hash2(farmCell);
         float parcelEdge = smoothstep(0.0, 0.09, farmFract.x) * smoothstep(0.0, 0.09, farmFract.y) * smoothstep(1.0, 0.91, farmFract.x) * smoothstep(1.0, 0.91, farmFract.y);
         vec3 cropWheat = vec3(0.28, 0.24, 0.09);
         vec3 cropOlive = vec3(0.11, 0.17, 0.06);
         vec3 cropPlowed = vec3(0.15, 0.11, 0.07);
         vec3 farmTone = mix(cropOlive, mix(cropWheat, cropPlowed, step(0.66, parcelId)), step(0.33, parcelId));
         farmTone *= 0.88 + 0.12 * sin((tXZ.x + tXZ.y) * 1.4);
         farmTone = mix(cDirt * 0.72, farmTone, parcelEdge);
         cGrass = mix(cGrass, farmTone, ringBelt * 0.74);

         // Shore transition & slate cliffs
         float shoreW = (1.0 - smoothstep(0.2, 2.2, tH)) * smoothstep(-3.0, 0.0, tH);
         float dirtW = clamp(smoothstep(0.14, 0.32, slope) * 0.45 + flowW * 0.50 + screeW * 0.45, 0.0, 1.0);
         float rockW = smoothstep(0.20, 0.44, slope + (macro - 0.5) * 0.12);
         float snowW = smoothstep(29.0, 46.0, tH + (macro - 0.5) * 7.0) * (1.0 - smoothstep(0.42, 0.68, slope));
         snowW = max(snowW, smoothstep(32.0, 50.0, tH) * smoothstep(0.54, 0.78, concavity) * 0.78);

         vec3 tAlbedo = mix(cGrass, cDirt, dirtW);
         tAlbedo = mix(tAlbedo, cRock, rockW);
         tAlbedo = mix(tAlbedo, vec3(0.11, 0.11, 0.10), shoreW * 0.82);
         tAlbedo = mix(tAlbedo, cSnow, snowW);

         // Imperial paved stone roads linking N/S/E/W gates into Mitras
         float riverOff = sin(tXZ.y * 0.022) * 14.0 + cos(tXZ.y * 0.011) * 3.5;
         float nsRoad = 1.0 - smoothstep(1.0, 2.4, abs(tXZ.x - riverOff - 7.0));
         float ewRoad = 1.0 - smoothstep(1.0, 2.4, abs(tXZ.y));
         float roadMask = max(nsRoad * step(-${WALL_MARIA_R}.0, tXZ.y) * step(tXZ.y, ${WALL_MARIA_R + 7}.0), ewRoad * step(-${WALL_ROSE_R}.0, tXZ.x) * step(tXZ.x, ${WALL_ROSE_R}.0)) * step(2.0, tH);
         tAlbedo = mix(tAlbedo, vec3(0.22, 0.19, 0.15), roadMask * 0.78);

         // Contact AO along Wall Maria / Rose / Sina bases + gully crevice AO + soft drifting cloud shadows
         float aoM = exp(-pow((tR - ${WALL_MARIA_R}.0) / 3.2, 2.0));
         float aoR = exp(-pow((tR - ${WALL_ROSE_R}.0) / 3.0, 2.0));
         float aoS = exp(-pow((tR - ${WALL_SINA_R}.0) / 2.8, 2.0));
         float wallAO = 1.0 - max(max(aoM, aoR), aoS) * 0.42;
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
         roughnessFactor = mix(0.92, 0.72, clamp(flowW * 0.35 + terrainSnow * 0.55, 0.0, 1.0));`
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
    envMapIntensity: 0.28,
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
         varying vec3 vWallWorld;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
         vWallUv = uv;
         vWallWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`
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
         varying vec3 vWallWorld;`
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
      float r = texture2D(tDiffuse, vUv + dir * 0.0008).r;
      float g = texture2D(tDiffuse, vUv).g;
      float b = texture2D(tDiffuse, vUv - dir * 0.0008).b;
      vec3 col = vec3(r, g, b);
      vec3 crimson = vec3(col.r * 1.15 + 0.01, col.g * 0.84, col.b * 0.80);
      col = mix(col, crimson, uDefcon);
      float vig = 1.0 - dot(dir, dir) * 0.34;
      col *= vig;
      float grain = (hash12(vUv * vec2(1280.0, 720.0) + fract(uTime * 15.7) * 80.0) - 0.5) * 0.012;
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
