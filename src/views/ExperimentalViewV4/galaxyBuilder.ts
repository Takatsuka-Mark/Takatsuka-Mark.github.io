import * as THREE from 'three';
import {
  CATEGORY_SYSTEMS,
  GALAXY_CONSTANTS,
  type CategorySystemDefinition,
  type QualityPreset,
} from './galaxyConfig';
import {
  BG_STAR_FRAGMENT_SHADER,
  BG_STAR_VERTEX_SHADER,
  CORE_GLOW_FRAGMENT_SHADER,
  CORE_GLOW_VERTEX_SHADER,
  COSMIC_BACKDROP_FRAGMENT_SHADER,
  COSMIC_BACKDROP_VERTEX_SHADER,
  GALAXY_STAR_FRAGMENT_SHADER,
  GALAXY_STAR_VERTEX_SHADER,
  NEBULA_FRAGMENT_SHADER,
  NEBULA_VERTEX_SHADER,
  SPIRAL_DISC_FRAGMENT_SHADER,
  SPIRAL_DISC_VERTEX_SHADER,
} from './galaxyShaders';

// Deterministic PRNG (Mulberry32) for curated, consistent galaxy structure
function createRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createGaussian(rand: () => number) {
  return () => {
    const u = Math.max(rand(), 1e-7);
    const v = rand();
    return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
  };
}

export function spiralArmAngle(radius: number, armIndex: number, pitch = 2.65): number {
  const baseArm = (armIndex / GALAXY_CONSTANTS.armCount) * Math.PI * 2;
  return baseArm + Math.log(1.0 + radius / 0.95) * pitch;
}

export function starAngularSpeed(radius: number): number {
  // Subtle differential curve so spiral arms remain coherent over long sessions
  return 0.052 + 0.018 / (1.0 + radius * 0.45);
}

export interface CategoryStarRuntime {
  def: CategorySystemDefinition;
  group: THREE.Group;
  flareMesh: THREE.Mesh;
  flareMat: THREE.ShaderMaterial;
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  hitMesh: THREE.Mesh;
  radius: number;
  baseAngle: number;
  height: number;
  speed: number;
}

export interface GalaxyRig {
  root: THREE.Group;
  backdropMesh: THREE.Mesh;
  bgStars: THREE.Points;
  hitDisc: THREE.Mesh;
  categoryStars: CategoryStarRuntime[];
  categoryHitMeshes: THREE.Mesh[];
  uniforms: {
    uTime: { value: number };
    uSpinBoost: { value: number };
    uPixelRatio: { value: number };
    uOpacity: { value: number };
    uWarpStretch: { value: number };
    uSolarMode: { value: number };
  };
  getCategoryStarLocalPosition: (systemId: string, out: THREE.Vector3) => THREE.Vector3;
  getCategoryStarWorldPosition: (systemId: string, out: THREE.Vector3) => THREE.Vector3;
  findNearestCategorySystem: (worldPoint: THREE.Vector3) => CategorySystemDefinition;
  updateCategoryStars: (
    time: number,
    camera: THREE.Camera,
    opacity: number,
    hoveredSystemId: string | null,
    activeZoomSystemId: string | null,
    activeZoomBlend: number
  ) => void;
  dispose: () => void;
}

export function buildGalaxyRig(preset: QualityPreset, pixelRatio: number): GalaxyRig {
  const rand = createRng(42091);
  const gauss = createGaussian(rand);

  const root = new THREE.Group();
  // Slight artistic inclination for dramatic composition
  root.rotation.x = 0.08;
  root.rotation.z = -0.14;

  const sharedUniforms = {
    uTime: { value: 0 },
    uSpinBoost: { value: 0 },
    uPixelRatio: { value: pixelRatio },
    uOpacity: { value: 1 },
    uWarpStretch: { value: 0 },
    uSolarMode: { value: 0 },
  };

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  // 1. Deep-Space Cosmic Backdrop Dome
  const backdropGeo = new THREE.SphereGeometry(260, 24, 16);
  const backdropMat = new THREE.ShaderMaterial({
    vertexShader: COSMIC_BACKDROP_VERTEX_SHADER,
    fragmentShader: COSMIC_BACKDROP_FRAGMENT_SHADER,
    uniforms: {
      uTime: sharedUniforms.uTime,
      uSolarMode: sharedUniforms.uSolarMode,
    },
    side: THREE.BackSide,
    depthWrite: false,
  });
  const backdropMesh = new THREE.Mesh(backdropGeo, backdropMat);
  geometries.push(backdropGeo);
  materials.push(backdropMat);

  // 2. Deep-Field Background Starfield
  const bgGeo = new THREE.BufferGeometry();
  const bgPos = new Float32Array(preset.bgStarCount * 3);
  const bgSize = new Float32Array(preset.bgStarCount);
  const bgPhase = new Float32Array(preset.bgStarCount);
  const bgColor = new Float32Array(preset.bgStarCount * 3);

  const bgPalette = [
    new THREE.Color('#dbeafe'),
    new THREE.Color('#ffffff'),
    new THREE.Color('#ffe8cc'),
    new THREE.Color('#c7d2fe'),
    new THREE.Color('#ffd1dc'),
  ];

  for (let i = 0; i < preset.bgStarCount; i++) {
    const r = 95 + rand() * 145;
    const theta = rand() * Math.PI * 2;
    const phi = Math.acos(2 * rand() - 1);

    bgPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    bgPos[i * 3 + 1] = r * Math.cos(phi);
    bgPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

    bgSize[i] = 1.1 + Math.pow(rand(), 3.4) * 4.2;
    bgPhase[i] = rand();

    const col = bgPalette[Math.floor(rand() * bgPalette.length)]!;
    const dim = 0.45 + rand() * 0.55;
    bgColor[i * 3] = col.r * dim;
    bgColor[i * 3 + 1] = col.g * dim;
    bgColor[i * 3 + 2] = col.b * dim;
  }

  bgGeo.setAttribute('position', new THREE.BufferAttribute(bgPos, 3));
  bgGeo.setAttribute('aSize', new THREE.BufferAttribute(bgSize, 1));
  bgGeo.setAttribute('aPhase', new THREE.BufferAttribute(bgPhase, 1));
  bgGeo.setAttribute('aColor', new THREE.BufferAttribute(bgColor, 3));

  const bgMat = new THREE.ShaderMaterial({
    vertexShader: BG_STAR_VERTEX_SHADER,
    fragmentShader: BG_STAR_FRAGMENT_SHADER,
    uniforms: {
      uTime: sharedUniforms.uTime,
      uPixelRatio: sharedUniforms.uPixelRatio,
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const bgStars = new THREE.Points(bgGeo, bgMat);
  geometries.push(bgGeo);
  materials.push(bgMat);

  // 3. Dark Absorbing Dust Lanes
  const dustGeo = new THREE.BufferGeometry();
  const dustDummyPos = new Float32Array(preset.dustCount * 3);
  const dustR = new Float32Array(preset.dustCount);
  const dustAngle = new Float32Array(preset.dustCount);
  const dustH = new Float32Array(preset.dustCount);
  const dustSize = new Float32Array(preset.dustCount);
  const dustSpeed = new Float32Array(preset.dustCount);
  const dustSeed = new Float32Array(preset.dustCount);
  const dustDensity = new Float32Array(preset.dustCount);
  const dustCol = new Float32Array(preset.dustCount * 3);

  const darkDustColor = new THREE.Color('#090714');
  const warmDustColor = new THREE.Color('#180d18');

  for (let i = 0; i < preset.dustCount; i++) {
    const arm = i % 2;
    const t = Math.pow(rand(), 0.85);
    const r = 1.4 + t * (GALAXY_CONSTANTS.radius * 0.82);
    const baseAngle = spiralArmAngle(r, arm) - 0.16;
    const angle = baseAngle + gauss() * (0.12 + 0.08 * t);
    const h = gauss() * (0.14 * Math.exp(-r * 0.08));

    dustR[i] = r;
    dustAngle[i] = angle;
    dustH[i] = h;
    dustSize[i] = 1.3 + rand() * 1.9 + t * 0.9;
    dustSpeed[i] = starAngularSpeed(r);
    dustSeed[i] = rand();
    dustDensity[i] = (0.16 + rand() * 0.14) * (1.0 - t * 0.45);

    const c = darkDustColor.clone().lerp(warmDustColor, rand());
    dustCol[i * 3] = c.r;
    dustCol[i * 3 + 1] = c.g;
    dustCol[i * 3 + 2] = c.b;
  }

  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustDummyPos, 3));
  dustGeo.setAttribute('aRadius', new THREE.BufferAttribute(dustR, 1));
  dustGeo.setAttribute('aAngle', new THREE.BufferAttribute(dustAngle, 1));
  dustGeo.setAttribute('aHeight', new THREE.BufferAttribute(dustH, 1));
  dustGeo.setAttribute('aSize', new THREE.BufferAttribute(dustSize, 1));
  dustGeo.setAttribute('aSpeed', new THREE.BufferAttribute(dustSpeed, 1));
  dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(dustSeed, 1));
  dustGeo.setAttribute('aDensity', new THREE.BufferAttribute(dustDensity, 1));
  dustGeo.setAttribute('aColor', new THREE.BufferAttribute(dustCol, 3));

  const dustMat = new THREE.ShaderMaterial({
    vertexShader: NEBULA_VERTEX_SHADER,
    fragmentShader: NEBULA_FRAGMENT_SHADER,
    uniforms: {
      uTime: sharedUniforms.uTime,
      uSpinBoost: sharedUniforms.uSpinBoost,
      uPixelRatio: sharedUniforms.uPixelRatio,
      uOpacity: sharedUniforms.uOpacity,
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  dustPoints.frustumCulled = false;
  dustPoints.renderOrder = 1;
  root.add(dustPoints);
  geometries.push(dustGeo);
  materials.push(dustMat);

  // 4. Volumetric 3D Nebula Wisps (provides rich 3D volume when tilting edge-on)
  const nebGeo = new THREE.BufferGeometry();
  const nebDummyPos = new Float32Array(preset.nebulaCount * 3);
  const nebR = new Float32Array(preset.nebulaCount);
  const nebAngle = new Float32Array(preset.nebulaCount);
  const nebH = new Float32Array(preset.nebulaCount);
  const nebSize = new Float32Array(preset.nebulaCount);
  const nebSpeed = new Float32Array(preset.nebulaCount);
  const nebSeed = new Float32Array(preset.nebulaCount);
  const nebDensity = new Float32Array(preset.nebulaCount);
  const nebCol = new Float32Array(preset.nebulaCount * 3);

  const colCoreWarm = new THREE.Color('#ffbe78');
  const colArmCyan = new THREE.Color('#4aa8ff');
  const colArmIndigo = new THREE.Color('#5a58f2');
  const colH2Rose = new THREE.Color('#ff4f9a');
  const colOuterViolet = new THREE.Color('#7c4dff');

  for (let i = 0; i < preset.nebulaCount; i++) {
    const p = i / preset.nebulaCount;
    let r = 0;
    let angle = 0;
    let h = 0;
    let size = 1.8;
    let density = 0.05;
    const c = new THREE.Color();

    if (p < 0.16) {
      r = Math.pow(rand(), 1.2) * 3.4;
      angle = rand() * Math.PI * 2;
      h = gauss() * 0.34;
      size = 1.9 + rand() * 1.9;
      density = 0.048 + rand() * 0.032;
      c.copy(colCoreWarm).lerp(new THREE.Color('#ffe2b8'), rand() * 0.45);
    } else if (p < 0.80) {
      const arm = i % 2;
      const isSpur = rand() < 0.28;
      const t = Math.pow(rand(), 0.82);
      r = 1.5 + t * (GALAXY_CONSTANTS.radius * 0.94);
      const baseAngle = isSpur
        ? spiralArmAngle(r, arm, 2.35) + Math.PI * 0.48
        : spiralArmAngle(r, arm);
      angle = baseAngle + gauss() * (0.20 + 0.14 * t);
      h = gauss() * (0.34 * Math.exp(-r * 0.07) + 0.05);
      size = 2.0 + rand() * 2.6 + t * 1.2;
      density = (0.075 + rand() * 0.055) * (1.0 - t * 0.32);

      if (t < 0.35) {
        c.copy(colCoreWarm).lerp(colArmCyan, t / 0.35);
      } else if (t < 0.72) {
        c.copy(colArmCyan).lerp(colArmIndigo, (t - 0.35) / 0.37);
      } else {
        c.copy(colArmIndigo).lerp(colOuterViolet, (t - 0.72) / 0.28);
      }
    } else {
      const arm = i % 2;
      const t = 0.14 + rand() * 0.68;
      r = t * GALAXY_CONSTANTS.radius;
      angle = spiralArmAngle(r, arm) + gauss() * 0.11;
      h = gauss() * 0.16;
      size = 1.4 + rand() * 1.6;
      density = 0.095 + rand() * 0.06;
      c.copy(colH2Rose).lerp(new THREE.Color('#ff85c0'), rand() * 0.45);
    }

    nebR[i] = r;
    nebAngle[i] = angle;
    nebH[i] = h;
    nebSize[i] = size;
    nebSpeed[i] = starAngularSpeed(r);
    nebSeed[i] = rand();
    nebDensity[i] = density;

    nebCol[i * 3] = c.r;
    nebCol[i * 3 + 1] = c.g;
    nebCol[i * 3 + 2] = c.b;
  }

  nebGeo.setAttribute('position', new THREE.BufferAttribute(nebDummyPos, 3));
  nebGeo.setAttribute('aRadius', new THREE.BufferAttribute(nebR, 1));
  nebGeo.setAttribute('aAngle', new THREE.BufferAttribute(nebAngle, 1));
  nebGeo.setAttribute('aHeight', new THREE.BufferAttribute(nebH, 1));
  nebGeo.setAttribute('aSize', new THREE.BufferAttribute(nebSize, 1));
  nebGeo.setAttribute('aSpeed', new THREE.BufferAttribute(nebSpeed, 1));
  nebGeo.setAttribute('aSeed', new THREE.BufferAttribute(nebSeed, 1));
  nebGeo.setAttribute('aDensity', new THREE.BufferAttribute(nebDensity, 1));
  nebGeo.setAttribute('aColor', new THREE.BufferAttribute(nebCol, 3));

  const nebMat = new THREE.ShaderMaterial({
    vertexShader: NEBULA_VERTEX_SHADER,
    fragmentShader: NEBULA_FRAGMENT_SHADER,
    uniforms: {
      uTime: sharedUniforms.uTime,
      uSpinBoost: sharedUniforms.uSpinBoost,
      uPixelRatio: sharedUniforms.uPixelRatio,
      uOpacity: sharedUniforms.uOpacity,
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const nebPoints = new THREE.Points(nebGeo, nebMat);
  nebPoints.frustumCulled = false;
  nebPoints.renderOrder = 2;
  root.add(nebPoints);
  geometries.push(nebGeo);
  materials.push(nebMat);

  // 5. Layered GPU Procedural Spiral Nebula & Dust Disc
  const discLayers = [
    { y: -0.15, offset: -1.0, weight: 0.26 },
    { y: 0.0, offset: 0.0, weight: 0.56 },
    { y: 0.15, offset: 1.0, weight: 0.26 },
  ];
  const discGeo = new THREE.PlaneGeometry(33.5, 33.5);
  discGeo.rotateX(-Math.PI / 2);
  geometries.push(discGeo);

  for (const layer of discLayers) {
    const discMat = new THREE.ShaderMaterial({
      vertexShader: SPIRAL_DISC_VERTEX_SHADER,
      fragmentShader: SPIRAL_DISC_FRAGMENT_SHADER,
      uniforms: {
        uTime: sharedUniforms.uTime,
        uSpinBoost: sharedUniforms.uSpinBoost,
        uOpacity: sharedUniforms.uOpacity,
        uLayerOffset: { value: layer.offset },
        uLayerWeight: { value: layer.weight },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const discMesh = new THREE.Mesh(discGeo, discMat);
    discMesh.position.y = layer.y;
    discMesh.renderOrder = 2;
    root.add(discMesh);
    materials.push(discMat);
  }

  // 6. Primary Stellar Population
  const starCount = preset.starCount;
  const starGeo = new THREE.BufferGeometry();
  const starDummyPos = new Float32Array(starCount * 3);
  const starR = new Float32Array(starCount);
  const starAngle = new Float32Array(starCount);
  const starH = new Float32Array(starCount);
  const starSize = new Float32Array(starCount);
  const starSpeed = new Float32Array(starCount);
  const starPhase = new Float32Array(starCount);
  const starBrightness = new Float32Array(starCount);
  const starCol = new Float32Array(starCount * 3);

  const cCoreWhite = new THREE.Color('#fff9ed');
  const cCoreGold = new THREE.Color('#ffc982');
  const cPeach = new THREE.Color('#ff9b6a');
  const cBlueWhite = new THREE.Color('#d9ecff');
  const cBlueGiant = new THREE.Color('#6ec0ff');
  const cIndigo = new THREE.Color('#807bff');
  const cRose = new THREE.Color('#ff6eb0');
  const cHaloAmber = new THREE.Color('#e8b88a');

  const knotCount = 18;
  const knots: { r: number; angle: number }[] = [];
  for (let k = 0; k < knotCount; k++) {
    const arm = k % 2;
    const kr = 2.6 + (k / knotCount) * (GALAXY_CONSTANTS.radius * 0.68) + (rand() - 0.5) * 0.8;
    knots.push({
      r: kr,
      angle: spiralArmAngle(kr, arm) + (rand() - 0.5) * 0.14,
    });
  }

  for (let i = 0; i < starCount; i++) {
    const pop = rand();
    let r = 0;
    let angle = 0;
    let h = 0;
    let size = 1.0;
    let brightness = 1.0;
    const c = new THREE.Color();

    if (pop < 0.15) {
      const u = Math.pow(rand(), 1.45);
      const rawR = u * GALAXY_CONSTANTS.coreRadius * 1.55;
      const theta = rand() * Math.PI * 2;
      const bx = Math.cos(theta) * rawR * (1.0 + GALAXY_CONSTANTS.barStrength);
      const bz = Math.sin(theta) * rawR * (1.0 - GALAXY_CONSTANTS.barStrength * 0.45);
      r = Math.sqrt(bx * bx + bz * bz);
      angle = Math.atan2(bz, bx);
      h = gauss() * (0.62 * Math.exp(-r * 0.38) + 0.07);
      size = 0.56 + Math.pow(rand(), 3.0) * 1.55;
      brightness = 0.20 + Math.pow(rand(), 2.4) * 0.44;

      const tCore = Math.min(r / 3.4, 1.0);
      c.copy(cCoreWhite).lerp(cCoreGold, 0.35 + tCore * 0.65).lerp(cPeach, rand() * tCore * 0.4);
    } else if (pop < 0.67) {
      const arm = i % 2;
      const t = Math.pow(rand(), 0.78);
      r = 0.65 + t * (GALAXY_CONSTANTS.radius - 0.65);
      const baseAngle = spiralArmAngle(r, arm);
      const spread = 0.16 + 0.24 * t;
      angle = baseAngle + gauss() * spread;

      const discThickness = 0.34 * Math.exp(-r * 0.16) + 0.055;
      h = gauss() * discThickness;

      const lum = Math.pow(rand(), 3.2);
      size = 0.68 + lum * 3.5;
      brightness = 0.46 + lum * 1.65;

      if (t < 0.26) {
        c.copy(cCoreGold).lerp(cBlueWhite, t / 0.26);
      } else if (t < 0.70) {
        c.copy(cBlueWhite).lerp(cBlueGiant, (t - 0.26) / 0.44);
      } else {
        c.copy(cBlueGiant).lerp(cIndigo, (t - 0.70) / 0.30);
      }
      if (rand() < 0.15) {
        c.lerp(cCoreGold, 0.65);
      }
    } else if (pop < 0.82) {
      const arm = i % 2;
      const t = Math.pow(rand(), 0.85);
      r = 2.0 + t * (GALAXY_CONSTANTS.radius * 0.92 - 2.0);
      const baseAngle = spiralArmAngle(r, arm, 2.38) + Math.PI * 0.48;
      angle = baseAngle + gauss() * (0.28 + 0.22 * t);
      h = gauss() * (0.28 * Math.exp(-r * 0.14) + 0.06);

      const lum = Math.pow(rand(), 3.8);
      size = 0.58 + lum * 2.5;
      brightness = 0.34 + lum * 1.15;

      c.copy(cBlueWhite).lerp(cIndigo, 0.35 + t * 0.55);
    } else if (pop < 0.89) {
      const knot = knots[Math.floor(rand() * knots.length)]!;
      r = Math.max(0.8, knot.r + gauss() * 0.42);
      angle = knot.angle + gauss() * 0.065;
      h = gauss() * 0.09;

      const lum = Math.pow(rand(), 2.5);
      size = 0.85 + lum * 2.7;
      brightness = 0.65 + lum * 1.25;

      c.copy(cRose).lerp(cBlueWhite, rand() * 0.35);
    } else {
      const isHalo = rand() < 0.35;
      if (isHalo) {
        const rad = Math.pow(rand(), 1.25) * (GALAXY_CONSTANTS.radius * 1.12);
        const theta = rand() * Math.PI * 2;
        const phi = Math.acos(2 * rand() - 1);
        const px = rad * Math.sin(phi) * Math.cos(theta);
        const py = rad * Math.cos(phi) * 0.42;
        const pz = rad * Math.sin(phi) * Math.sin(theta);
        r = Math.sqrt(px * px + pz * pz);
        angle = Math.atan2(pz, px);
        h = py;
        c.copy(cHaloAmber).lerp(cBlueWhite, rand() * 0.65);
      } else {
        r = Math.pow(rand(), 0.72) * (GALAXY_CONSTANTS.radius * 1.08);
        angle = rand() * Math.PI * 2;
        h = gauss() * (0.36 * Math.exp(-r * 0.11) + 0.08);
        c.copy(cBlueWhite).lerp(cIndigo, Math.min(r / GALAXY_CONSTANTS.radius, 1.0) * 0.75);
      }

      const lum = Math.pow(rand(), 3.8);
      size = 0.52 + lum * 1.9;
      brightness = 0.26 + lum * 0.8;
    }

    starR[i] = r;
    starAngle[i] = angle;
    starH[i] = h;
    starSize[i] = size;
    starSpeed[i] = starAngularSpeed(r);
    starPhase[i] = rand();
    starBrightness[i] = brightness;

    starCol[i * 3] = c.r;
    starCol[i * 3 + 1] = c.g;
    starCol[i * 3 + 2] = c.b;
  }

  starGeo.setAttribute('position', new THREE.BufferAttribute(starDummyPos, 3));
  starGeo.setAttribute('aRadius', new THREE.BufferAttribute(starR, 1));
  starGeo.setAttribute('aAngle', new THREE.BufferAttribute(starAngle, 1));
  starGeo.setAttribute('aHeight', new THREE.BufferAttribute(starH, 1));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSize, 1));
  starGeo.setAttribute('aSpeed', new THREE.BufferAttribute(starSpeed, 1));
  starGeo.setAttribute('aPhase', new THREE.BufferAttribute(starPhase, 1));
  starGeo.setAttribute('aBrightness', new THREE.BufferAttribute(starBrightness, 1));
  starGeo.setAttribute('aColor', new THREE.BufferAttribute(starCol, 3));

  const starMat = new THREE.ShaderMaterial({
    vertexShader: GALAXY_STAR_VERTEX_SHADER,
    fragmentShader: GALAXY_STAR_FRAGMENT_SHADER,
    uniforms: {
      uTime: sharedUniforms.uTime,
      uSpinBoost: sharedUniforms.uSpinBoost,
      uPixelRatio: sharedUniforms.uPixelRatio,
      uOpacity: sharedUniforms.uOpacity,
      uWarpStretch: sharedUniforms.uWarpStretch,
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const starPoints = new THREE.Points(starGeo, starMat);
  starPoints.frustumCulled = false;
  starPoints.renderOrder = 3;
  root.add(starPoints);
  geometries.push(starGeo);
  materials.push(starMat);

  // 7. Category Stars (each category is an actual luminous star embedded in the spiral arms)
  const categoryStars: CategoryStarRuntime[] = [];
  const categoryHitMeshes: THREE.Mesh[] = [];

  const flareGeo = new THREE.PlaneGeometry(1.55, 1.55);
  const ringGeo = new THREE.RingGeometry(0.32, 0.36, 48);
  ringGeo.rotateX(-Math.PI / 2);
  const starHitGeo = new THREE.SphereGeometry(1.35, 12, 12);
  geometries.push(flareGeo, ringGeo, starHitGeo);

  for (const def of CATEGORY_SYSTEMS) {
    const baseAngle =
      (def.armType === 'primary'
        ? spiralArmAngle(def.galaxyRadius, def.armIndex)
        : spiralArmAngle(def.galaxyRadius, def.armIndex, 2.38) + Math.PI * 0.48) +
      (def.angleOffset ?? 0);
    const speed = starAngularSpeed(def.galaxyRadius);
    const height = def.heightOffset ?? 0;

    const group = new THREE.Group();

    const flareMat = new THREE.ShaderMaterial({
      vertexShader: CORE_GLOW_VERTEX_SHADER,
      fragmentShader: CORE_GLOW_FRAGMENT_SHADER,
      uniforms: {
        uTime: sharedUniforms.uTime,
        uOpacity: { value: 1 },
        uCoreColor: { value: new THREE.Color(def.sunCoreColor) },
        uMidColor: { value: new THREE.Color(def.sunMidColor) },
        uOuterColor: { value: new THREE.Color(def.sunEdgeColor) },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const flareMesh = new THREE.Mesh(flareGeo, flareMat);
    flareMesh.renderOrder = 5;

    const ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(def.starColor),
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.renderOrder = 4;

    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const hitMesh = new THREE.Mesh(starHitGeo, hitMat);
    hitMesh.userData.systemId = def.id;

    group.add(flareMesh, ringMesh, hitMesh);
    root.add(group);
    materials.push(flareMat, ringMat, hitMat);
    categoryHitMeshes.push(hitMesh);

    categoryStars.push({
      def,
      group,
      flareMesh,
      flareMat,
      ringMesh,
      ringMat,
      hitMesh,
      radius: def.galaxyRadius,
      baseAngle,
      height,
      speed,
    });
  }

  // 8. Invisible Hit Disc for clicking anywhere on the galaxy (dives into nearest category star)
  const hitDiscGeo = new THREE.CircleGeometry(GALAXY_CONSTANTS.radius * 1.05, 48);
  hitDiscGeo.rotateX(-Math.PI / 2);
  const hitDiscMat = new THREE.MeshBasicMaterial({
    visible: false,
    side: THREE.DoubleSide,
  });
  const hitDisc = new THREE.Mesh(hitDiscGeo, hitDiscMat);
  root.add(hitDisc);
  geometries.push(hitDiscGeo);
  materials.push(hitDiscMat);

  const computeLocalPos = (star: CategoryStarRuntime, out: THREE.Vector3) => {
    const angle =
      star.baseAngle +
      sharedUniforms.uTime.value * star.speed +
      sharedUniforms.uSpinBoost.value * (0.45 + 1.35 / (1.0 + star.radius * 0.28));
    return out.set(Math.cos(angle) * star.radius, star.height, Math.sin(angle) * star.radius);
  };

  const getCategoryStarLocalPosition = (systemId: string, out: THREE.Vector3) => {
    const star = categoryStars.find((s) => s.def.id === systemId) ?? categoryStars[0]!;
    return computeLocalPos(star, out);
  };

  const getCategoryStarWorldPosition = (systemId: string, out: THREE.Vector3) => {
    getCategoryStarLocalPosition(systemId, out);
    root.updateMatrixWorld();
    return out.applyMatrix4(root.matrixWorld);
  };

  const scratchFind = new THREE.Vector3();
  const findNearestCategorySystem = (worldPoint: THREE.Vector3): CategorySystemDefinition => {
    let best = categoryStars[0]!.def;
    let bestDistSq = Infinity;
    for (const s of categoryStars) {
      getCategoryStarWorldPosition(s.def.id, scratchFind);
      const dSq = scratchFind.distanceToSquared(worldPoint);
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = s.def;
      }
    }
    return best;
  };

  const invRootQuat = new THREE.Quaternion();
  const updateCategoryStars = (
    time: number,
    camera: THREE.Camera,
    opacity: number,
    hoveredSystemId: string | null,
    activeZoomSystemId: string | null,
    activeZoomBlend: number
  ) => {
    // Billboard flare quads in root's local space so they always face the camera cleanly
    root.getWorldQuaternion(invRootQuat).invert();

    for (let i = 0; i < categoryStars.length; i++) {
      const s = categoryStars[i]!;
      computeLocalPos(s, s.group.position);

      s.flareMesh.quaternion.copy(invRootQuat).multiply(camera.quaternion);

      const isHovered = hoveredSystemId === s.def.id;
      const isActiveTarget = activeZoomSystemId === s.def.id;

      // Reticle rings fade immediately on zoom so only natural starlight rushes past the lens
      const ringFade = activeZoomSystemId ? Math.max(0, 1 - activeZoomBlend * 5.0) : opacity;

      // Target star's flare hands off seamlessly to solarRig's real 3D Sun & corona;
      // non-target category flares gently shrink/fade so they blend back into normal stars during zoom
      const flareFade = isActiveTarget
        ? Math.max(0, 1 - Math.max(0, activeZoomBlend - 0.18) * 2.6)
        : activeZoomSystemId
          ? opacity * Math.max(0, 1 - activeZoomBlend * 1.6)
          : opacity;

      const pulse = 1.0 + 0.14 * Math.sin(time * 2.2 + i * 1.6);
      const hoverBoost = isHovered ? 1.32 : 1.0;
      const nonTargetDamp = activeZoomSystemId && !isActiveTarget ? Math.max(0.35, 1 - activeZoomBlend * 0.85) : 1.0;

      s.flareMesh.scale.setScalar(hoverBoost * nonTargetDamp * (0.94 + 0.08 * pulse));
      s.flareMat.uniforms.uOpacity!.value = flareFade * (isHovered ? 1.0 : 0.92);

      s.ringMesh.scale.setScalar(pulse * hoverBoost);
      s.ringMat.opacity = (isHovered ? 0.85 : 0.36) * ringFade;
      s.ringMesh.visible = ringFade > 0.01;

      s.group.visible = flareFade > 0.01 || ringFade > 0.01;
    }
  };

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
  };

  return {
    root,
    backdropMesh,
    bgStars,
    hitDisc,
    categoryStars,
    categoryHitMeshes,
    uniforms: sharedUniforms,
    getCategoryStarLocalPosition,
    getCategoryStarWorldPosition,
    findNearestCategorySystem,
    updateCategoryStars,
    dispose,
  };
}
