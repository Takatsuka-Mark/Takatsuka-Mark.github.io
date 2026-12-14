// Custom GLSL shaders for a realistic yet artsy GPU-driven galaxy and solar system

export const GALAXY_STAR_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uSpinBoost;
  uniform float uPixelRatio;
  uniform float uOpacity;
  uniform float uWarpStretch;

  attribute float aRadius;
  attribute float aAngle;
  attribute float aHeight;
  attribute float aSize;
  attribute float aSpeed;
  attribute float aPhase;
  attribute float aBrightness;
  attribute vec3 aColor;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vBrightness;
  varying float vPhase;

  void main() {
    // Differential Keplerian-inspired rotation on GPU
    float angle = aAngle + uTime * aSpeed + uSpinBoost * (0.45 + 1.35 / (1.0 + aRadius * 0.28));

    vec3 pos = vec3(
      cos(angle) * aRadius,
      aHeight,
      sin(angle) * aRadius
    );

    // Subtle vertical breathing wave for artsy life
    pos.y += sin(uTime * 0.35 + aPhase + aRadius * 0.4) * 0.025 * (aRadius * 0.08);

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float dist = max(-mvPosition.z, 0.35);

    // Gentle twinkle
    float twinkle = 0.84 + 0.16 * sin(uTime * (1.8 + aPhase * 0.35) + aPhase * 6.2831);

    float pointSize = aSize * uPixelRatio * (34.0 / dist) * (1.0 + uWarpStretch * 0.45);
    gl_PointSize = clamp(pointSize, 1.1, 38.0);

    // Smoothly fade stars before they pass right through the camera lens during exponential zoom
    float nearFade = smoothstep(1.2, 4.8, dist);

    vColor = aColor;
    vBrightness = aBrightness * twinkle;
    vAlpha = uOpacity * nearFade;
    vPhase = aPhase;
  }
`;

export const GALAXY_STAR_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vBrightness;
  varying float vPhase;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    // Sharp glowing stellar core + soft exponential halo
    float core = exp(-d * d * 46.0);
    float halo = exp(-d * 5.2) * 0.72;

    // Subtle 4-point diffraction cross only on brightest hero stars
    float spike = 0.0;
    if (vBrightness > 1.25) {
      float ax = exp(-abs(uv.y) * 26.0) * exp(-abs(uv.x) * 5.5);
      float ay = exp(-abs(uv.x) * 26.0) * exp(-abs(uv.y) * 5.5);
      spike = (ax + ay) * 0.34 * (vBrightness - 1.15);
    }

    float intensity = (core * 1.1 + halo + spike) * vBrightness;

    // Preserve rich star color in halo while keeping only the tightest center hot white
    vec3 finalColor = mix(vColor, vec3(1.0, 0.98, 0.94), clamp(core * 0.68, 0.0, 1.0));

    float alpha = clamp(intensity * vAlpha, 0.0, 1.0);
    gl_FragColor = vec4(finalColor * intensity, alpha);
  }
`;

export const NEBULA_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uSpinBoost;
  uniform float uPixelRatio;
  uniform float uOpacity;

  attribute float aRadius;
  attribute float aAngle;
  attribute float aHeight;
  attribute float aSize;
  attribute float aSpeed;
  attribute float aSeed;
  attribute float aDensity;
  attribute vec3 aColor;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vSeed;

  void main() {
    float angle = aAngle + uTime * aSpeed + uSpinBoost * (0.45 + 1.2 / (1.0 + aRadius * 0.28));

    vec3 pos = vec3(
      cos(angle) * aRadius,
      aHeight,
      sin(angle) * aRadius
    );

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float dist = max(-mvPosition.z, 1.0);
    float pointSize = aSize * uPixelRatio * (115.0 / dist);
    gl_PointSize = clamp(pointSize, 4.0, 150.0);

    float nearFade = smoothstep(0.9, 3.6, dist);

    vColor = aColor;
    vAlpha = aDensity * uOpacity * nearFade;
    vSeed = aSeed;
  }
`;

export const NEBULA_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vSeed;

  // Lightweight procedural wispy cloud pattern (no texture fetches)
  float waveNoise(vec2 p, float seed) {
    float n = 0.0;
    n += sin(p.x * 3.2 + seed * 6.283) * cos(p.y * 2.9 - seed * 4.1);
    n += 0.55 * sin((p.x * 5.7 - p.y * 4.3) + seed * 11.3);
    n += 0.3 * cos((p.x * 8.1 + p.y * 7.4) - seed * 7.9);
    return n * 0.28 + 0.58;
  }

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    // Rotate UV per cloud so every billboard has unique orientation
    float c = cos(vSeed * 6.28318);
    float s = sin(vSeed * 6.28318);
    vec2 ruv = mat2(c, -s, s, c) * uv;

    // Slightly elliptical cloud silhouette
    vec2 stretched = vec2(ruv.x * 0.86, ruv.y * 1.18);
    float d = length(stretched);
    if (d > 0.5) discard;

    float radial = smoothstep(0.5, 0.0, d);
    radial = radial * radial * (3.0 - 2.0 * radial);

    float wisps = clamp(waveNoise(ruv * 2.4, vSeed), 0.15, 1.0);
    float alpha = radial * wisps * vAlpha;

    gl_FragColor = vec4(vColor, alpha);
  }
`;

export const SPIRAL_DISC_VERTEX_SHADER = /* glsl */ `
  varying vec2 vXZ;
  void main() {
    vXZ = position.xz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const SPIRAL_DISC_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uSpinBoost;
  uniform float uOpacity;
  uniform float uLayerOffset;
  uniform float uLayerWeight;

  varying vec2 vXZ;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      v += a * noise2(p);
      p = rot * p * 2.05 + vec2(1.7, -1.2);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    float r = length(vXZ);
    if (r > 16.5) discard;

    float theta = atan(vXZ.y, vXZ.x);

    // Match exact GPU star rotation formula so nebula clouds stay locked to spiral arms
    float rot = uTime * (0.052 + 0.018 / (1.0 + r * 0.45))
              + uSpinBoost * (0.45 + 1.35 / (1.0 + r * 0.28));
    float sTheta = theta - rot;

    vec2 rotXZ = vec2(cos(sTheta), sin(sTheta)) * r;

    // Domain-warped organic interstellar clouds
    float warpN = fbm(rotXZ * 0.34 + vec2(uLayerOffset * 3.1, -uLayerOffset * 2.3));
    float cloudN = fbm(rotXZ * 0.52 + vec2(warpN * 1.45, -warpN * 1.15));
    float fineN = fbm(rotXZ * 1.35 - vec2(warpN * 1.8, cloudN * 1.4));

    // Exact primary logarithmic spiral arm phase matching spiralArmAngle(r, arm, 2.65)
    float spiralWrap = log(1.0 + r / 0.95) * 2.65;
    float armPhase = sTheta - spiralWrap + (warpN - 0.5) * 0.55;

    // Primary grand-design 2 arms
    float armWave = cos(armPhase * 2.0) * 0.5 + 0.5;
    float primaryArm = pow(armWave, 2.5);
    float armSpine = pow(armWave, 6.0);

    // Secondary spur filaments between main arms
    float spurPhase = sTheta - log(1.0 + r / 0.95) * 2.38 - 1.50 + (cloudN - 0.5) * 0.65;
    float spurArm = pow(cos(spurPhase * 2.0) * 0.5 + 0.5, 3.4);

    // Radial falloff envelopes
    float radialArmFade = smoothstep(0.45, 2.0, r) * exp(-max(r - 2.4, 0.0) * 0.14) * smoothstep(16.0, 10.2, r);
    float discHalo = exp(-r * 0.22) * smoothstep(15.6, 9.2, r);

    // Subtle galactic bar & silky warm core bulge bridging smoothly into the inner arms
    vec2 barXZ = vec2(rotXZ.x * 0.68, rotXZ.y * 1.32);
    float rBar = length(barXZ);
    float innerCore = exp(-r * r * 0.42) * 0.72;
    float barBulge = exp(-rBar * 0.48) * 0.62;

    // Dark dust lane filaments tucked inside concave edge of primary spiral arms
    float dustSide = pow(max(0.0, sin(armPhase * 2.0 + 0.55)), 2.2);
    float dustFilament = dustSide * smoothstep(0.32, 0.74, fineN) * smoothstep(1.0, 3.0, r) * smoothstep(12.5, 6.5, r);
    float dustAttenuation = 1.0 - dustFilament * 0.62;

    // Astrophysical + artsy color palette
    vec3 colCoreIvory = vec3(1.0, 0.94, 0.82);
    vec3 colGoldAmber = vec3(1.0, 0.66, 0.34);
    vec3 colCyanBlue  = vec3(0.24, 0.66, 1.0);
    vec3 colSapphire  = vec3(0.26, 0.42, 0.98);
    vec3 colViolet    = vec3(0.56, 0.30, 0.96);
    vec3 colH2Magenta = vec3(1.0, 0.26, 0.62);

    float rNorm = clamp(r / 13.5, 0.0, 1.0);
    vec3 armColor = mix(colGoldAmber, colCyanBlue, smoothstep(0.08, 0.38, rNorm));
    armColor = mix(armColor, colSapphire, smoothstep(0.35, 0.70, rNorm));
    armColor = mix(armColor, colViolet, smoothstep(0.62, 0.98, rNorm));

    // Glowing rose/magenta H-II star-forming knots woven along the arm spine
    float h2Mask = armSpine * smoothstep(0.50, 0.80, fineN * 0.65 + cloudN * 0.45) * radialArmFade;

    vec3 nebula = vec3(0.0);
    nebula += colCoreIvory * innerCore * 0.52;
    nebula += colGoldAmber * barBulge * (0.48 + 0.38 * cloudN);
    nebula += armColor * primaryArm * radialArmFade * (0.28 + 0.72 * cloudN) * 0.72;
    nebula += mix(colCyanBlue, colViolet, rNorm) * spurArm * radialArmFade * (0.22 + 0.62 * fineN) * 0.38;
    nebula += mix(colGoldAmber, colSapphire, rNorm) * discHalo * (0.14 + 0.28 * cloudN) * 0.22;
    nebula += colH2Magenta * h2Mask * 0.75;

    nebula *= dustAttenuation;

    // With AdditiveBlending (SrcAlpha, One), avoid squaring nebula brightness via length(nebula)
    float edgeFade = smoothstep(16.4, 12.8, r);
    float alpha = clamp(uLayerWeight * uOpacity * edgeFade, 0.0, 1.0);

    gl_FragColor = vec4(nebula, alpha);
  }
`;

export const CORE_GLOW_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const CORE_GLOW_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform vec3 uCoreColor;
  uniform vec3 uMidColor;
  uniform vec3 uOuterColor;
  varying vec2 vUv;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float d = length(p);

    float innerCore = exp(-d * d * 12.0);
    float midGlow = exp(-d * d * 3.8) * 0.62;
    float outerHalo = exp(-d * 2.5) * 0.38;

    // Subtle artsy 4-point star flare
    float flareX = exp(-abs(p.y) * 18.0) * exp(-abs(p.x) * 2.8);
    float flareY = exp(-abs(p.x) * 18.0) * exp(-abs(p.y) * 2.8);
    float flare = (flareX + flareY) * 0.35;

    float pulse = 0.96 + 0.04 * sin(uTime * 1.4);

    vec3 color = uCoreColor * (innerCore + flare * 0.7) + uMidColor * midGlow + uOuterColor * outerHalo;
    float alpha = clamp((innerCore + midGlow * 0.75 + outerHalo * 0.45 + flare * 0.4) * pulse * uOpacity, 0.0, 1.0);

    // Smooth edge cutoff to avoid quad clipping
    alpha *= smoothstep(1.0, 0.72, d);

    gl_FragColor = vec4(color, alpha);
  }
`;

export const COSMIC_BACKDROP_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const COSMIC_BACKDROP_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uSolarMode;
  varying vec3 vWorldDir;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
          mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
          mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }

  void main() {
    vec3 dir = normalize(vWorldDir);

    // Very subtle cosmic gradient & galactic plane shimmer
    float n1 = noise(dir * 3.2 + vec3(0.0, uTime * 0.005, 0.0));
    float n2 = noise(dir * 6.5 - vec3(1.4, 0.7, 2.1));
    float band = exp(-abs(dir.y * 2.4 + dir.x * 0.45) * 3.0);

    vec3 deepSpace = vec3(0.010, 0.015, 0.032);
    vec3 indigoMist = vec3(0.032, 0.045, 0.115) * n1;
    vec3 roseMist = vec3(0.068, 0.025, 0.075) * n2 * band;

    // When zoomed into the solar system, bring out a subtle distant Milky Way sky band
    float milkyWay = band * (0.45 + 0.55 * n1 * n2) * uSolarMode;
    vec3 milkyWayCol = mix(vec3(0.07, 0.09, 0.18), vec3(0.14, 0.10, 0.16), n2) * milkyWay;

    vec3 col = deepSpace + indigoMist * 0.65 + roseMist * 0.45 + milkyWayCol;
    gl_FragColor = vec4(col, 1.0);
  }
`;

export const BG_STAR_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;

  attribute float aSize;
  attribute float aPhase;
  attribute vec3 aColor;

  varying vec3 vColor;
  varying float vTwinkle;

  void main() {
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    gl_PointSize = clamp(aSize * uPixelRatio, 1.0, 6.5);
    vColor = aColor;
    vTwinkle = 0.65 + 0.35 * sin(uTime * (0.9 + aPhase * 1.4) + aPhase * 12.56);
  }
`;

export const BG_STAR_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vTwinkle;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d > 0.5) discard;
    float core = exp(-d * d * 34.0);
    float alpha = core * vTwinkle;
    gl_FragColor = vec4(vColor * (0.85 + core * 0.5), alpha);
  }
`;

// --- Solar System Shaders ---

export const SUN_VERTEX_SHADER = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vPos;
  varying vec3 vViewDir;

  void main() {
    vPos = position;
    vNormal = normalize(normalMatrix * normal);
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

export const SUN_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform vec3 uCoreColor;
  uniform vec3 uMidColor;
  uniform vec3 uEdgeColor;

  varying vec3 vNormal;
  varying vec3 vPos;
  varying vec3 vViewDir;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
          mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
          mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }

  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * 2.05 + vec3(0.4, -0.3, 0.2);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 p = normalize(vPos) * 2.2;
    float plasma = fbm(p + vec3(uTime * 0.14, -uTime * 0.10, uTime * 0.08));

    // Stylized stepped solar bands for a clean illustrated glow
    float step1 = smoothstep(0.32, 0.39, plasma);
    float step2 = smoothstep(0.56, 0.63, plasma);

    float ndv = clamp(dot(normalize(vNormal), normalize(vViewDir)), 0.0, 1.0);
    float centerGlow = smoothstep(0.18, 0.92, ndv);
    float rim = smoothstep(0.45, 0.05, ndv);

    vec3 col = mix(uEdgeColor, uMidColor, 0.35 + step1 * 0.65);
    col = mix(col, uCoreColor, step2 * 0.55 + centerGlow * 0.48);
    // Crisp luminous rim highlight
    col += uCoreColor * rim * 0.42;

    gl_FragColor = vec4(col, uOpacity);
  }
`;

export const PLANET_VERTEX_SHADER = /* glsl */ `
  varying vec3 vLocalPos;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    vLocalPos = normalize(position);
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

export const PLANET_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform vec3 uAtmosphereColor;
  uniform vec3 uSunPos;
  uniform float uTime;
  uniform float uSeed;
  uniform float uStyle;
  uniform float uOpacity;
  uniform float uSelected;

  varying vec3 vLocalPos;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 L = normalize(uSunPos - vWorldPos);
    vec3 V = normalize(cameraPosition - vWorldPos);

    float ndotl = dot(N, L);
    float ndotv = max(dot(N, V), 0.0);

    // Spherical coordinates for crisp graphic motifs
    float lat = asin(clamp(vLocalPos.y, -1.0, 1.0));
    float lon = atan(vLocalPos.z, vLocalPos.x);

    // Base smooth jewel gradient across the sphere
    float grad = smoothstep(-0.85, 0.85, vLocalPos.y * 0.7 + vLocalPos.x * 0.45);
    vec3 baseCol = mix(uColorB, uColorA, grad);
    float accentGlow = 0.0;

    if (uStyle < 0.5) {
      // Style 0: Graphic Contour Ribbons (clean flowing editorial waves + luminous contour line)
      float wave = sin(vLocalPos.y * 5.2 + sin(lon * 2.0 + uSeed) * 0.85 + uSeed);
      float band = smoothstep(-0.08, 0.08, wave);
      float contourLine = 1.0 - smoothstep(0.0, 0.075, abs(wave));
      baseCol = mix(uColorB, uColorA, 0.18 + band * 0.82);
      accentGlow = contourLine * 0.48;
    } else if (uStyle < 1.5) {
      // Style 1: Celestial Astrolabe (minimalist glowing meridians + equatorial ring)
      float equator = 1.0 - smoothstep(0.0, 0.055, abs(lat));
      float latArcs = 1.0 - smoothstep(0.0, 0.04, abs(abs(lat) - 0.58));
      float lonGrid = 1.0 - smoothstep(0.0, 0.05, abs(sin(lon * 3.0 + uSeed)));
      float capMask = smoothstep(1.25, 0.95, abs(lat));
      accentGlow = max(equator * 0.85, max(latArcs * 0.45, lonGrid * capMask * 0.35));
      baseCol = mix(uColorB, uColorA, smoothstep(-0.6, 0.7, vLocalPos.y) * 0.75 + 0.15);
    } else if (uStyle < 2.5) {
      // Style 2: Faceted Crystal Jewel (flat-shaded icosahedron catches crisp cel light)
      float facetHighlight = smoothstep(0.4, 0.95, abs(vLocalPos.y * 0.6 + vLocalPos.z * 0.6));
      baseCol = mix(uColorB, uColorA, 0.25 + facetHighlight * 0.75);
      // Subtle crystalline inner glint
      accentGlow = pow(max(dot(reflect(-L, N), V), 0.0), 10.0) * 0.35;
    } else {
      // Style 3: Bold Editorial S-Swirl (sleek dual-tone sculpture + crisp accent stripe)
      float swirl = vLocalPos.y * 1.35 + sin(lon + uSeed * 2.0) * 0.55;
      float split = smoothstep(-0.06, 0.06, swirl);
      float stripe = 1.0 - smoothstep(0.0, 0.085, abs(swirl - 0.32));
      baseCol = mix(uColorB, uColorA, split);
      accentGlow = stripe * 0.65;
    }

    // Crisp 3-step stylized cel shading (never muddy grey/brown)
    float litHigh = smoothstep(0.32, 0.42, ndotl);
    float litMid = smoothstep(-0.14, -0.02, ndotl);

    // Rich cosmic shadow tint instead of flat black
    vec3 shadowTint = mix(uColorB * 0.48, vec3(0.08, 0.09, 0.24), 0.42);
    vec3 midTone = baseCol * 0.88;
    vec3 highlightTone = mix(baseCol * 1.18, uAtmosphereColor, 0.22);

    vec3 shaded = mix(shadowTint, midTone, litMid);
    shaded = mix(shaded, highlightTone, litHigh);

    // Crisp graphic cel specular pill
    vec3 H = normalize(L + V);
    float spec = smoothstep(0.93, 0.965, max(dot(N, H), 0.0)) * litMid;

    // Bold stylized luminous rim outline
    float fresnel = 1.0 - ndotv;
    float crispRim = smoothstep(0.54, 0.82, fresnel);
    float softRim = pow(fresnel, 2.4);

    vec3 col = shaded;
    col += uAtmosphereColor * accentGlow * (0.45 + 0.55 * litMid);
    col += mix(uAtmosphereColor, vec3(1.0), 0.45) * spec * 0.55;
    col += uAtmosphereColor * (crispRim * 0.72 + softRim * 0.32);

    // Selection glow boost
    col += uAtmosphereColor * uSelected * (0.20 + crispRim * 0.55);

    gl_FragColor = vec4(col, uOpacity);
  }
`;

export const PLANET_RING_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const PLANET_RING_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uRingColor;
  uniform float uTime;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    if (r < 0.50 || r > 1.0) discard;

    float angle = atan(p.y, p.x);

    // Stylized geometric armillary/astrolabe rings instead of dusty realistic rings
    float innerRing = 1.0 - smoothstep(0.0, 0.024, abs(r - 0.58));
    float midBand = smoothstep(0.65, 0.67, r) * (1.0 - smoothstep(0.75, 0.77, r));
    float midDashes = smoothstep(-0.15, 0.25, sin(angle * 18.0 + uTime * 0.6));
    float outerThin = 1.0 - smoothstep(0.0, 0.018, abs(r - 0.90));
    float outerArc = smoothstep(-0.35, 0.1, sin(angle * 3.0 - uTime * 0.35));

    // Soft translucent glass fill between inner and outer rings
    float glassFill = smoothstep(0.54, 0.62, r) * (1.0 - smoothstep(0.86, 0.96, r)) * 0.14;

    float pattern = max(innerRing * 0.85, max(midBand * (0.22 + 0.58 * midDashes), outerThin * (0.25 + 0.7 * outerArc)));
    float alpha = clamp((pattern + glassFill) * 0.85 * uOpacity, 0.0, 0.95);

    vec3 col = mix(uRingColor, vec3(1.0), innerRing * 0.45 + outerThin * 0.35);

    gl_FragColor = vec4(col, alpha);
  }
`;

export const PLANET_AURA_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const PLANET_AURA_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uAuraColor;
  uniform float uOpacity;
  uniform float uSelected;
  varying vec2 vUv;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float d = length(p);
    if (d > 1.0) discard;

    float glow = exp(-d * d * 4.5) * (0.34 + uSelected * 0.28);
    float haloRing = (1.0 - smoothstep(0.0, 0.045, abs(d - 0.76))) * (0.14 + uSelected * 0.45);
    float edgeFade = smoothstep(1.0, 0.78, d);

    float alpha = clamp((glow + haloRing) * edgeFade * uOpacity, 0.0, 0.85);
    gl_FragColor = vec4(uAuraColor, alpha);
  }
`;

export const TIMELINE_DIAL_VERTEX_SHADER = /* glsl */ `
  varying vec2 vXZ;
  void main() {
    vXZ = position.xz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const TIMELINE_DIAL_FRAGMENT_SHADER = /* glsl */ `
  uniform float uInnerR;
  uniform float uOuterR;
  uniform float uNewestYear;
  uniform float uOldestYear;
  uniform float uAxisAngle;
  uniform vec3 uAccentColor;
  uniform float uOpacity;
  uniform float uTime;

  varying vec2 vXZ;

  void main() {
    float r = length(vXZ);
    if (r < uInnerR - 0.8 || r > uOuterR + 1.4) discard;

    float angle = atan(vXZ.y, vXZ.x);
    float spanR = max(uOuterR - uInnerR, 0.001);
    float spanY = max(uNewestYear - uOldestYear, 0.001);
    float normR = clamp((r - uInnerR) / spanR, 0.0, 1.0);
    float inDial = smoothstep(uInnerR - 0.08, uInnerR + 0.04, r) * (1.0 - smoothstep(uOuterR - 0.04, uOuterR + 0.08, r));

    // 1. Crisp thin wireframe concentric integer year rings (earliest inside -> most recent outside)
    float yearVal = uOldestYear + normR * spanY;
    float unitsPerYear = spanR / spanY;
    float yearDist = abs(fract(yearVal + 0.5) - 0.5) * unitsPerYear;
    float yearRing = (1.0 - smoothstep(0.008, 0.036, yearDist)) * inDial;

    // Clean inner (Present/Youngest) and outer (Oldest) wireframe boundary rings
    float innerBorder = 1.0 - smoothstep(0.008, 0.042, abs(r - uInnerR));
    float outerBorder = 1.0 - smoothstep(0.008, 0.046, abs(r - uOuterR));

    // 2. Delicate wireframe radial compass spokes (8 hairlines)
    float relAngle = angle - uAxisAngle;
    float spokeDist = abs(sin(relAngle * 4.0)) * r;
    float compassSpokes = (1.0 - smoothstep(0.008, 0.032, spokeDist)) * inDial * 0.14;

    // 3. Clean wireframe Primary Timeline Axis Spoke (+ subtle year tick marks)
    float axisDiff = atan(sin(relAngle), cos(relAngle));
    float axisPerpDist = abs(axisDiff) * r;
    float onAxisRay = step(abs(axisDiff), 0.55);
    float axisLine = (1.0 - smoothstep(0.008, 0.034, axisPerpDist)) * onAxisRay * inDial;

    // Perpendicular wireframe hash marks along the timeline axis
    float halfYearDist = abs(fract(yearVal * 2.0 + 0.5) - 0.5) * (unitsPerYear * 0.5);
    float majorTick = (1.0 - smoothstep(0.008, 0.034, yearDist)) * (1.0 - smoothstep(0.28, 0.36, axisPerpDist)) * onAxisRay * inDial;
    float minorTick = (1.0 - smoothstep(0.008, 0.028, halfYearDist)) * (1.0 - smoothstep(0.11, 0.16, axisPerpDist)) * onAxisRay * inDial * 0.4;

    // 4. Minimal outer wireframe astrolabe ticks
    float degRingMask = smoothstep(uOuterR + 0.10, uOuterR + 0.15, r) * (1.0 - smoothstep(uOuterR + 0.42, uOuterR + 0.48, r));
    float degMajor = smoothstep(0.95, 0.995, cos(relAngle * 24.0));
    float degMinor = smoothstep(0.94, 0.995, cos(relAngle * 72.0)) * 0.35;
    float outerTicks = max(degMajor, degMinor) * degRingMask * 0.34;

    // Pure wireframe styling: no background wash, clean understated celestial lines
    vec3 wireTint = mix(vec3(0.62, 0.74, 0.96), uAccentColor, 0.22 * normR);
    float shimmer = 0.95 + 0.05 * sin(uTime * 0.8 - normR * 4.0);

    float lineAlpha =
      yearRing * 0.18 +
      innerBorder * 0.28 +
      outerBorder * 0.24 +
      compassSpokes +
      axisLine * 0.34 +
      majorTick * 0.48 +
      minorTick * 0.24 +
      outerTicks;

    vec3 col = mix(wireTint, vec3(0.90, 0.95, 1.0), clamp(axisLine * 0.4 + majorTick * 0.45, 0.0, 0.65));
    float alpha = clamp(lineAlpha * shimmer * uOpacity, 0.0, 0.72);

    gl_FragColor = vec4(col, alpha);
  }
`;

export const DURATION_BAND_VERTEX_SHADER = /* glsl */ `
  varying vec2 vXZ;
  void main() {
    vXZ = position.xz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const DURATION_BAND_FRAGMENT_SHADER = /* glsl */ `
  uniform float uInnerR;
  uniform float uOuterR;
  uniform float uPlanetAngle;
  uniform vec3 uBandColor;
  uniform float uOpacity;
  uniform float uSelected;

  varying vec2 vXZ;

  void main() {
    float r = length(vXZ);
    if (r < uInnerR || r > uOuterR) discard;

    float angle = atan(vXZ.y, vXZ.x);
    // Subtle angular falloff behind the planet rather than heavy full-ring highlight
    float delta = mod(uPlanetAngle - angle + 6.2831853, 6.2831853);
    float sweep = exp(-delta * 1.4) * 0.65 + 0.35;

    // Razor-thin wireframe inner & outer duration boundary circles
    float innerEdge = 1.0 - smoothstep(0.006, 0.038, abs(r - uInnerR));
    float outerEdge = 1.0 - smoothstep(0.006, 0.038, abs(r - uOuterR));
    float edges = max(innerEdge, outerEdge);

    // Subtle wireframe dashed look at rest; clean light highlight only when selected
    float dash = 0.45 + 0.55 * smoothstep(-0.1, 0.2, sin(angle * 48.0));
    float edgePattern = mix(dash, 1.0, uSelected);

    float fillStrength = uSelected * 0.042 * mix(0.65, 1.2, sweep);
    float edgeStrength = (0.09 + uSelected * 0.28) * edgePattern * mix(0.65, 1.15, sweep);

    float alpha = clamp((fillStrength + edges * edgeStrength) * uOpacity, 0.0, 0.55);
    vec3 col = mix(uBandColor, vec3(0.95, 0.98, 1.0), edges * 0.25);

    gl_FragColor = vec4(col, alpha);
  }
`;
