import { ref, onMounted, onUnmounted, type Ref } from 'vue';
import * as THREE from 'three';
import {
  CATEGORY_SYSTEMS,
  detectQualityPreset,
  type CategorySystemDefinition,
  type PlanetItemDefinition,
} from './galaxyConfig';
import { buildGalaxyRig, type GalaxyRig } from './galaxyBuilder';
import { buildSolarSystemRig, type SolarSystemRig } from './solarSystemBuilder';

export type ViewMode = 'galaxy' | 'zooming-in' | 'solar-system' | 'zooming-out';

export interface ScreenMarkerLabel {
  id: string;
  name: string;
  subtitle: string;
  color: string;
  x: number;
  y: number;
  visible: boolean;
}

export interface TimelineScreenLabel {
  id: string;
  label: string;
  isPrimary: boolean;
  x: number;
  y: number;
  visible: boolean;
}

const ORIGIN = new THREE.Vector3(0, 0, 0);
const Z_MAX = 44;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function useGalaxySimulation(canvasRef: Ref<HTMLCanvasElement | null>) {
  const mode = ref<ViewMode>('galaxy');
  const activeSystem = ref<CategorySystemDefinition | null>(null);
  const selectedPlanet = ref<PlanetItemDefinition | null>(null);
  const hoveredSystemId = ref<string | null>(null);
  const hoveredGalaxy = ref(false);
  const hoveredPlanetId = ref<string | null>(null);
  const qualityTier = ref<'high' | 'mobile'>('high');

  const categoryLabels = ref<ScreenMarkerLabel[]>(
    CATEGORY_SYSTEMS.map((sys) => ({
      id: sys.id,
      name: sys.name,
      subtitle: sys.tagline,
      color: sys.starColor,
      x: 0,
      y: 0,
      visible: false,
    }))
  );

  const planetLabels = ref<ScreenMarkerLabel[]>([]);
  const timelineLabels = ref<TimelineScreenLabel[]>([]);

  // Exposed imperative actions
  let triggerEnterSystem = (_systemId?: string) => {};
  let triggerReturnToGalaxy = () => {};
  let selectPlanetById = (_id: string | null) => {};

  onMounted(() => {
    const canvas = canvasRef.value;
    if (!canvas) return;

    const preset = detectQualityPreset();
    qualityTier.value = preset.tier;

    // Scene & Camera
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x03050c);

    const getViewportSize = () => ({
      width: Math.max(canvas.clientWidth || window.innerWidth, 1),
      height: Math.max(canvas.clientHeight || window.innerHeight, 1),
    });

    const initialSize = getViewportSize();
    const initialAspect = initialSize.width / initialSize.height;

    const baseFov = 50;
    const camera = new THREE.PerspectiveCamera(baseFov, initialAspect, 0.1, 600);

    const pixelRatio = Math.min(window.devicePixelRatio || 1, preset.maxPixelRatio);
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: preset.tier === 'high',
      powerPreference: 'high-performance',
      alpha: false,
    });
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(initialSize.width, initialSize.height, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;

    // Build Galaxy & Solar System Rigs
    const galaxyRig: GalaxyRig = buildGalaxyRig(preset, pixelRatio);
    const solarRig: SolarSystemRig = buildSolarSystemRig(preset);

    scene.add(galaxyRig.backdropMesh);
    scene.add(galaxyRig.bgStars);
    scene.add(galaxyRig.root);
    scene.add(solarRig.root);

    const getGalaxyDefaultRadius = (aspect: number) =>
      aspect < 1 ? clamp(26 / Math.max(aspect, 0.56), 28, 44) : 26.5;
    const getSolarDefaultRadius = (aspect: number, sys: CategorySystemDefinition | null) => {
      const maxPlanetOrbit = sys ? Math.max(...sys.planets.map((p) => p.orbitRadius), 15) : 16;
      const maxOrbit = Math.max(maxPlanetOrbit, sys?.timeline?.outerRadius ?? 0);
      const base = Math.max(30, maxOrbit * 2.26);
      return aspect < 1 ? clamp((base * 1.15) / Math.max(aspect, 0.56), base + 4, 68) : base;
    };

    // Damped spherical orbit state
    const orbit = {
      radius: getGalaxyDefaultRadius(initialAspect),
      targetRadius: getGalaxyDefaultRadius(initialAspect),
      azimuth: 0.48,
      targetAzimuth: 0.48,
      polar: 0.84,
      targetPolar: 0.84,
      target: new THREE.Vector3(0, 0, 0),
      desiredTarget: new THREE.Vector3(0, 0, 0),
    };

    const setCameraFromSpherical = (
      target: THREE.Vector3,
      radius: number,
      polar: number,
      azimuth: number
    ) => {
      const sinPhi = Math.sin(polar);
      camera.position.set(
        target.x + radius * sinPhi * Math.sin(azimuth),
        target.y + radius * Math.cos(polar),
        target.z + radius * sinPhi * Math.cos(azimuth)
      );
      camera.lookAt(target);
    };

    setCameraFromSpherical(orbit.target, orbit.radius, orbit.polar, orbit.azimuth);

    // Continuous star-zoom transition state
    const transition = {
      progress: 0,
      duration: 2.45,
      systemId: CATEGORY_SYSTEMS[0]!.id,
      startStarWorldPos: new THREE.Vector3(),
      startTarget: new THREE.Vector3(),
      startRadius: 26.5,
      startPolar: 0.84,
      startAzimuth: 0.48,
      endRadius: 28,
      endPolar: 0.96,
      endAzimuth: 1.0,
      spinStart: 0,
      spinTarget: 0,
    };

    const scratchLocalStar = new THREE.Vector3();
    const scratchRotatedStar = new THREE.Vector3();
    const scratchStarAnchor = new THREE.Vector3();
    const scratchLookAt = new THREE.Vector3();
    const scratchProj = new THREE.Vector3();
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();

    let totalTime = 0;
    let isPointerDown = false;
    let lastInteractionTime = 0;

    // Multi-touch pinch state
    const activePointers = new Map<number, { x: number; y: number }>();
    let downX = 0;
    let downY = 0;
    let prevX = 0;
    let prevY = 0;
    let pointerTravel = 0;
    let prevPinchDist = 0;

    const syncPlanetLabelsForSystem = (sys: CategorySystemDefinition) => {
      planetLabels.value = sys.planets.map((p) => ({
        id: p.id,
        name: p.name,
        subtitle: p.subtitle,
        color: p.atmosphereColor,
        x: 0,
        y: 0,
        visible: false,
      }));
      timelineLabels.value = (sys.timeline?.ticks ?? []).map((t) => ({
        id: `tl-${t.year}-${t.label}`,
        label: t.label,
        isPrimary: Boolean(t.isPrimary),
        x: 0,
        y: 0,
        visible: false,
      }));
    };

    triggerEnterSystem = (systemId?: string) => {
      if (mode.value !== 'galaxy') return;

      const sys =
        CATEGORY_SYSTEMS.find((s) => s.id === systemId) ?? CATEGORY_SYSTEMS[0]!;

      activeSystem.value = sys;
      selectedPlanet.value = null;
      hoveredGalaxy.value = false;
      hoveredSystemId.value = null;

      solarRig.setSystem(sys);
      syncPlanetLabelsForSystem(sys);

      // Ensure galaxy is at unit scale before reading star's starting world position
      galaxyRig.root.scale.setScalar(1);
      galaxyRig.root.position.set(0, 0, 0);
      galaxyRig.getCategoryStarWorldPosition(sys.id, transition.startStarWorldPos);

      const { width, height } = getViewportSize();
      const aspect = width / height;

      transition.progress = 0;
      transition.duration = 2.45;
      transition.systemId = sys.id;
      transition.startTarget.copy(orbit.target);
      transition.startRadius = orbit.radius;
      transition.startPolar = orbit.polar;
      transition.startAzimuth = orbit.azimuth;
      transition.endRadius = getSolarDefaultRadius(aspect, sys);
      transition.endPolar = 0.86;
      // Preserve user's azimuth with a gentle cinematic sweep so there is zero camera whip
      transition.endAzimuth = orbit.azimuth + 0.58;
      transition.spinStart = galaxyRig.uniforms.uSpinBoost.value;
      transition.spinTarget = transition.spinStart + 3.2;

      mode.value = 'zooming-in';
    };

    triggerReturnToGalaxy = () => {
      if (mode.value !== 'solar-system' || !activeSystem.value) return;

      const sys = activeSystem.value;
      selectedPlanet.value = null;
      hoveredPlanetId.value = null;

      const { width, height } = getViewportSize();
      const aspect = width / height;

      transition.progress = 0;
      transition.duration = 2.1;
      transition.systemId = sys.id;
      transition.startTarget.copy(orbit.target);
      transition.startRadius = orbit.radius;
      transition.startPolar = orbit.polar;
      transition.startAzimuth = orbit.azimuth;
      transition.endRadius = getGalaxyDefaultRadius(aspect);
      transition.endPolar = 0.84;
      transition.endAzimuth = orbit.azimuth - 0.5;
      transition.spinStart = galaxyRig.uniforms.uSpinBoost.value;
      transition.spinTarget = transition.spinStart - 2.2;

      // Compute where the star will land in unit-scale galaxy space at the end of zoom-out
      galaxyRig.getCategoryStarLocalPosition(sys.id, scratchLocalStar);
      transition.startStarWorldPos
        .copy(scratchLocalStar)
        .applyQuaternion(galaxyRig.root.quaternion);

      mode.value = 'zooming-out';
    };

    selectPlanetById = (id: string | null) => {
      if (mode.value !== 'solar-system' || !activeSystem.value) return;
      if (!id) {
        selectedPlanet.value = null;
        const { width, height } = getViewportSize();
        orbit.targetRadius = getSolarDefaultRadius(width / height, activeSystem.value);
        return;
      }
      const found = activeSystem.value.planets.find((p) => p.id === id) ?? null;
      selectedPlanet.value = found;
      if (found) {
        orbit.targetRadius = Math.max(found.radius * 9.2, 10.8);
      }
    };

    // --- Pointer & Wheel Handlers ---
    const updateNdc = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (e: PointerEvent) => {
      canvas.setPointerCapture(e.pointerId);
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      lastInteractionTime = totalTime;

      if (activePointers.size === 1) {
        isPointerDown = true;
        downX = e.clientX;
        downY = e.clientY;
        prevX = e.clientX;
        prevY = e.clientY;
        pointerTravel = 0;
      } else if (activePointers.size === 2) {
        const pts = Array.from(activePointers.values());
        prevPinchDist = Math.hypot(pts[1]!.x - pts[0]!.x, pts[1]!.y - pts[0]!.y);
        pointerTravel = 999;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (activePointers.has(e.pointerId)) {
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }

      if (activePointers.size === 2) {
        const pts = Array.from(activePointers.values());
        const dist = Math.hypot(pts[1]!.x - pts[0]!.x, pts[1]!.y - pts[0]!.y);
        if (prevPinchDist > 0) {
          const delta = (prevPinchDist - dist) * 0.065;
          const minR = mode.value === 'solar-system' ? 7.0 : 9.5;
          const maxR = mode.value === 'solar-system' ? 72 : 46;
          orbit.targetRadius = clamp(orbit.targetRadius + delta, minR, maxR);
        }
        prevPinchDist = dist;
        return;
      }

      if (isPointerDown && (mode.value === 'galaxy' || mode.value === 'solar-system')) {
        const dx = e.clientX - prevX;
        const dy = e.clientY - prevY;
        prevX = e.clientX;
        prevY = e.clientY;
        pointerTravel += Math.hypot(dx, dy);

        orbit.targetAzimuth -= dx * 0.0058;
        orbit.targetPolar = clamp(orbit.targetPolar - dy * 0.0052, 0.24, Math.PI - 0.24);
        lastInteractionTime = totalTime;
        return;
      }

      // Desktop hover detection
      if (e.pointerType === 'mouse') {
        updateNdc(e.clientX, e.clientY);
        raycaster.setFromCamera(pointerNdc, camera);

        if (mode.value === 'galaxy') {
          const starHits = raycaster.intersectObjects(galaxyRig.categoryHitMeshes, false);
          const sid = (starHits[0]?.object.userData.systemId as string | undefined) ?? null;
          hoveredSystemId.value = sid;
          hoveredGalaxy.value = sid !== null || raycaster.intersectObject(galaxyRig.hitDisc, false).length > 0;
          hoveredPlanetId.value = null;
        } else if (mode.value === 'solar-system') {
          hoveredGalaxy.value = false;
          hoveredSystemId.value = null;
          const hits = raycaster.intersectObjects(solarRig.hitMeshes, false);
          const pid = (hits[0]?.object.userData.planetId as string | undefined) ?? null;
          hoveredPlanetId.value = pid;
        } else {
          hoveredGalaxy.value = false;
          hoveredSystemId.value = null;
          hoveredPlanetId.value = null;
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (canvas.hasPointerCapture(e.pointerId)) {
        canvas.releasePointerCapture(e.pointerId);
      }
      activePointers.delete(e.pointerId);

      const wasClick =
        isPointerDown &&
        activePointers.size === 0 &&
        pointerTravel < 9 &&
        Math.hypot(e.clientX - downX, e.clientY - downY) < 9;

      if (activePointers.size === 0) {
        isPointerDown = false;
        prevPinchDist = 0;
      }

      if (!wasClick) return;

      updateNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointerNdc, camera);

      if (mode.value === 'galaxy') {
        // First check direct click on a Category Star
        const starHits = raycaster.intersectObjects(galaxyRig.categoryHitMeshes, false);
        const directSysId = starHits[0]?.object.userData.systemId as string | undefined;
        if (directSysId) {
          triggerEnterSystem(directSysId);
          return;
        }
        // Clicking anywhere else on the galaxy dives into the nearest category star
        const discHits = raycaster.intersectObject(galaxyRig.hitDisc, false);
        if (discHits.length > 0 && discHits[0]?.point) {
          const nearest = galaxyRig.findNearestCategorySystem(discHits[0].point);
          triggerEnterSystem(nearest.id);
        }
      } else if (mode.value === 'solar-system') {
        const hits = raycaster.intersectObjects(solarRig.hitMeshes, false);
        const pid = (hits[0]?.object.userData.planetId as string | undefined) ?? null;
        selectPlanetById(pid);
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (mode.value !== 'galaxy' && mode.value !== 'solar-system') return;
      e.preventDefault();
      lastInteractionTime = totalTime;
      const minR = mode.value === 'solar-system' ? 7.0 : 9.5;
      const maxR = mode.value === 'solar-system' ? 54 : 46;
      orbit.targetRadius = clamp(orbit.targetRadius + e.deltaY * 0.016, minR, maxR);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (selectedPlanet.value) {
          selectPlanetById(null);
        } else if (mode.value === 'solar-system') {
          triggerReturnToGalaxy();
        }
      }
    };

    const handleResize = () => {
      const { width, height } = getViewportSize();
      const aspect = width / height;
      const pr = Math.min(window.devicePixelRatio || 1, preset.maxPixelRatio);
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(pr);
      renderer.setSize(width, height, false);
      galaxyRig.uniforms.uPixelRatio.value = pr;
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('resize', handleResize);
    window.addEventListener('keydown', onKeyDown);

    let isTabHidden = document.hidden;
    const onVisibilityChange = () => {
      isTabHidden = document.hidden;
      if (!isTabHidden) {
        lastFrameTs = performance.now();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    // Project 3D coordinates to 2D floating labels
    const updateProjectedLabels = () => {
      const { width, height } = getViewportSize();
      const showCategories = mode.value === 'galaxy';
      const showPlanets = mode.value === 'solar-system';

      for (let i = 0; i < galaxyRig.categoryStars.length; i++) {
        const star = galaxyRig.categoryStars[i]!;
        const label = categoryLabels.value[i]!;
        if (!showCategories) {
          label.visible = false;
          continue;
        }
        galaxyRig.getCategoryStarWorldPosition(star.def.id, scratchProj);
        scratchProj.y += 0.65;
        scratchProj.project(camera);

        const inFront = scratchProj.z > -1 && scratchProj.z < 1;
        const x = (scratchProj.x * 0.5 + 0.5) * width;
        const y = (-scratchProj.y * 0.5 + 0.5) * height;
        label.x = x;
        label.y = y;
        label.visible = inFront && x > 24 && x < width - 24 && y > 24 && y < height - 24;
      }

      for (let i = 0; i < solarRig.planets.length; i++) {
        const p = solarRig.planets[i]!;
        const label = planetLabels.value[i];
        if (!label) continue;
        if (!showPlanets) {
          label.visible = false;
          continue;
        }
        p.mesh.getWorldPosition(scratchProj);
        scratchProj.y += p.def.radius + 0.65;
        scratchProj.project(camera);

        const inFront = scratchProj.z > -1 && scratchProj.z < 1;
        const x = (scratchProj.x * 0.5 + 0.5) * width;
        const y = (-scratchProj.y * 0.5 + 0.5) * height;
        label.x = x;
        label.y = y;
        label.visible = inFront && x > 24 && x < width - 24 && y > 24 && y < height - 24;
      }

      for (let i = 0; i < solarRig.timelineAnchors.length; i++) {
        const anchor = solarRig.timelineAnchors[i]!;
        const tlLabel = timelineLabels.value[i];
        if (!tlLabel) continue;
        if (!showPlanets) {
          tlLabel.visible = false;
          continue;
        }
        scratchProj.copy(anchor.localPos).applyMatrix4(solarRig.root.matrixWorld);
        scratchProj.project(camera);

        const inFront = scratchProj.z > -1 && scratchProj.z < 1;
        const x = (scratchProj.x * 0.5 + 0.5) * width;
        const y = (-scratchProj.y * 0.5 + 0.5) * height;
        tlLabel.x = x;
        tlLabel.y = y;
        tlLabel.visible = inFront && x > 28 && x < width - 28 && y > 28 && y < height - 28;
      }
    };

    // Main Render Loop
    let rafId = 0;
    let lastFrameTs = performance.now();

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      if (isTabHidden) return;

      const dt = Math.min((now - lastFrameTs) * 0.001, 0.05);
      lastFrameTs = now;
      totalTime += dt;

      galaxyRig.uniforms.uTime.value = totalTime;

      if (mode.value === 'galaxy') {
        if (!isPointerDown && totalTime - lastInteractionTime > 1.2) {
          orbit.targetAzimuth += dt * 0.026;
        }
        orbit.desiredTarget.set(0, 0, 0);

        const damp = 1 - Math.exp(-dt * 6.5);
        orbit.radius += (orbit.targetRadius - orbit.radius) * damp;
        orbit.azimuth += (orbit.targetAzimuth - orbit.azimuth) * damp;
        orbit.polar += (orbit.targetPolar - orbit.polar) * damp;
        orbit.target.lerp(orbit.desiredTarget, damp);

        setCameraFromSpherical(orbit.target, orbit.radius, orbit.polar, orbit.azimuth);

        galaxyRig.root.visible = true;
        galaxyRig.root.scale.setScalar(1);
        galaxyRig.root.position.set(0, 0, 0);
        galaxyRig.uniforms.uOpacity.value = 1;
        galaxyRig.uniforms.uWarpStretch.value = 0;
        galaxyRig.uniforms.uSolarMode.value = 0;
        galaxyRig.updateCategoryStars(totalTime, camera, 1, hoveredSystemId.value, null, 0);
        solarRig.setReveal(0, 0, 1 / Z_MAX);
      } else if (mode.value === 'zooming-in') {
        transition.progress = Math.min(1, transition.progress + dt / transition.duration);
        const t = transition.progress;

        // 1. Spin galaxy into a luminous vortex as we dive into the chosen star
        const spinEase = easeInOutCubic(smoothstep(0.0, 0.88, t));
        galaxyRig.uniforms.uSpinBoost.value =
          transition.spinStart + (transition.spinTarget - transition.spinStart) * spinEase;
        galaxyRig.uniforms.uWarpStretch.value = Math.sin(Math.PI * smoothstep(0.05, 0.82, t)) * 0.85;

        // 2. Exponential universe zoom Z: 1 -> Z_MAX centered strictly on the clicked star
        const zoomEase = easeInOutCubic(t);
        const Z = Math.pow(Z_MAX, zoomEase);

        // Compute where the target star sits in unscaled rotated galaxy space
        galaxyRig.getCategoryStarLocalPosition(transition.systemId, scratchLocalStar);
        scratchRotatedStar.copy(scratchLocalStar).applyQuaternion(galaxyRig.root.quaternion);

        // Glide the star's world anchor smoothly from its galaxy position -> ORIGIN (0,0,0)
        const anchorT = easeOutCubic(t);
        scratchStarAnchor.copy(transition.startStarWorldPos).lerp(ORIGIN, anchorT);

        // Anchor galaxyRig so the clicked star lands at scratchStarAnchor at every single frame
        galaxyRig.root.scale.setScalar(Z);
        galaxyRig.root.position
          .copy(scratchStarAnchor)
          .addScaledVector(scratchRotatedStar, -Z);

        // Anchor solarRig at the EXACT SAME star position, scaling continuously from pinpoint star -> full solar system!
        solarRig.root.position.copy(scratchStarAnchor);
        const solarScale = Z / Z_MAX;
        const sunOpacity = smoothstep(0.0, 0.14, t);
        const planetsOpacity = smoothstep(0.46, 0.86, t);
        solarRig.setReveal(sunOpacity, planetsOpacity, solarScale);

        // 3. Single unbroken camera flight continuously focusing onto the star
        const lookT = easeOutCubic(smoothstep(0.0, 0.45, t));
        scratchLookAt.copy(transition.startTarget).lerp(scratchStarAnchor, lookT);

        const flightT = easeInOutCubic(t);
        // Gentle inward speed-dip in distance at mid-dive for realistic acceleration feel
        const radiusDip = Math.sin(Math.PI * t) * 4.2;
        const curRadius =
          transition.startRadius + (transition.endRadius - transition.startRadius) * flightT - radiusDip;
        const curPolar =
          transition.startPolar + (transition.endPolar - transition.startPolar) * flightT;
        const curAzimuth =
          transition.startAzimuth + (transition.endAzimuth - transition.startAzimuth) * flightT;

        setCameraFromSpherical(scratchLookAt, curRadius, curPolar, curAzimuth);

        // Subtle warp FOV swell
        camera.fov = baseFov + Math.sin(Math.PI * smoothstep(0.08, 0.90, t)) * 10;
        camera.updateProjectionMatrix();

        // Fade the surrounding galaxy out softly only after its arms have expanded past the camera
        const galaxyOpacity = 1 - smoothstep(0.56, 0.92, t);
        galaxyRig.uniforms.uOpacity.value = galaxyOpacity;
        galaxyRig.root.visible = galaxyOpacity > 0.004;
        galaxyRig.uniforms.uSolarMode.value = smoothstep(0.45, 0.94, t);
        galaxyRig.updateCategoryStars(
          totalTime,
          camera,
          galaxyOpacity,
          null,
          transition.systemId,
          t
        );

        solarRig.update(totalTime, dt, camera, null);

        if (t >= 1) {
          camera.fov = baseFov;
          camera.updateProjectionMatrix();
          galaxyRig.root.visible = false;
          solarRig.root.position.set(0, 0, 0);
          solarRig.setReveal(1, 1, 1);

          orbit.radius = transition.endRadius;
          orbit.targetRadius = transition.endRadius;
          orbit.polar = transition.endPolar;
          orbit.targetPolar = transition.endPolar;
          orbit.azimuth = transition.endAzimuth;
          orbit.targetAzimuth = transition.endAzimuth;
          orbit.target.set(0, 0, 0);
          orbit.desiredTarget.set(0, 0, 0);
          lastInteractionTime = totalTime;

          mode.value = 'solar-system';
        }
      } else if (mode.value === 'solar-system') {
        if (!isPointerDown && !selectedPlanet.value && totalTime - lastInteractionTime > 1.5) {
          orbit.targetAzimuth += dt * 0.022;
        }

        if (selectedPlanet.value) {
          solarRig.getPlanetWorldPosition(selectedPlanet.value.id, orbit.desiredTarget);
        } else {
          orbit.desiredTarget.set(0, 0, 0);
        }

        const damp = 1 - Math.exp(-dt * 6.0);
        orbit.radius += (orbit.targetRadius - orbit.radius) * damp;
        orbit.azimuth += (orbit.targetAzimuth - orbit.azimuth) * damp;
        orbit.polar += (orbit.targetPolar - orbit.polar) * damp;
        orbit.target.lerp(orbit.desiredTarget, damp);

        setCameraFromSpherical(orbit.target, orbit.radius, orbit.polar, orbit.azimuth);

        galaxyRig.root.visible = false;
        galaxyRig.uniforms.uSolarMode.value = 1;
        solarRig.root.position.set(0, 0, 0);
        solarRig.setReveal(1, 1, 1);
        solarRig.update(totalTime, dt, camera, selectedPlanet.value?.id ?? null);
      } else if (mode.value === 'zooming-out') {
        transition.progress = Math.min(1, transition.progress + dt / transition.duration);
        const t = transition.progress;
        const u = 1 - t; // Reverse zoom parameter: 1 -> 0

        const spinEase = easeInOutCubic(smoothstep(0.10, 1.0, t));
        galaxyRig.uniforms.uSpinBoost.value =
          transition.spinStart + (transition.spinTarget - transition.spinStart) * spinEase;
        galaxyRig.uniforms.uWarpStretch.value = Math.sin(Math.PI * smoothstep(0.08, 0.88, t)) * 0.65;

        // Shrink universe scale Z continuously from Z_MAX back down to 1.0
        const zoomEase = easeInOutCubic(u);
        const Z = Math.pow(Z_MAX, zoomEase);

        galaxyRig.getCategoryStarLocalPosition(transition.systemId, scratchLocalStar);
        scratchRotatedStar.copy(scratchLocalStar).applyQuaternion(galaxyRig.root.quaternion);

        // Glide the star's world anchor from ORIGIN (0,0,0) back out to its natural spiral-arm spot
        const anchorT = easeInOutCubic(t);
        scratchStarAnchor.copy(ORIGIN).lerp(scratchRotatedStar, anchorT);

        galaxyRig.root.scale.setScalar(Z);
        galaxyRig.root.position
          .copy(scratchStarAnchor)
          .addScaledVector(scratchRotatedStar, -Z);

        // Shrink the Solar System right back down into that glowing pinpoint star!
        solarRig.root.position.copy(scratchStarAnchor);
        const solarScale = Z / Z_MAX;
        const planetsOpacity = 1 - smoothstep(0.06, 0.44, t);
        const sunOpacity = 1 - smoothstep(0.78, 0.96, t);
        solarRig.setReveal(sunOpacity, planetsOpacity, solarScale);

        // Smooth continuous pull-back from star center back to galaxy center (0,0,0)
        const lookT = easeInOutCubic(smoothstep(0.32, 1.0, t));
        scratchLookAt.copy(transition.startTarget).lerp(scratchStarAnchor, smoothstep(0.0, 0.25, t));
        scratchLookAt.lerp(ORIGIN, lookT);

        const flightT = easeInOutCubic(t);
        const curRadius =
          transition.startRadius + (transition.endRadius - transition.startRadius) * flightT;
        const curPolar =
          transition.startPolar + (transition.endPolar - transition.startPolar) * flightT;
        const curAzimuth =
          transition.startAzimuth + (transition.endAzimuth - transition.startAzimuth) * flightT;

        setCameraFromSpherical(scratchLookAt, curRadius, curPolar, curAzimuth);

        camera.fov = baseFov + Math.sin(Math.PI * smoothstep(0.08, 0.88, t)) * 8;
        camera.updateProjectionMatrix();

        const galaxyOpacity = smoothstep(0.10, 0.48, t);
        galaxyRig.uniforms.uOpacity.value = galaxyOpacity;
        galaxyRig.root.visible = galaxyOpacity > 0.004;
        galaxyRig.uniforms.uSolarMode.value = 1 - smoothstep(0.12, 0.62, t);
        galaxyRig.updateCategoryStars(
          totalTime,
          camera,
          galaxyOpacity,
          null,
          transition.systemId,
          u
        );

        if (sunOpacity > 0.004 || planetsOpacity > 0.004) {
          solarRig.update(totalTime, dt, camera, null);
        }

        if (t >= 1) {
          camera.fov = baseFov;
          camera.updateProjectionMatrix();
          galaxyRig.root.scale.setScalar(1);
          galaxyRig.root.position.set(0, 0, 0);
          galaxyRig.uniforms.uOpacity.value = 1;
          galaxyRig.uniforms.uWarpStretch.value = 0;
          galaxyRig.uniforms.uSolarMode.value = 0;
          solarRig.setReveal(0, 0, 1 / Z_MAX);

          orbit.radius = transition.endRadius;
          orbit.targetRadius = transition.endRadius;
          orbit.polar = transition.endPolar;
          orbit.targetPolar = transition.endPolar;
          orbit.azimuth = transition.endAzimuth;
          orbit.targetAzimuth = transition.endAzimuth;
          orbit.target.set(0, 0, 0);
          orbit.desiredTarget.set(0, 0, 0);
          activeSystem.value = null;
          lastInteractionTime = totalTime;

          mode.value = 'galaxy';
        }
      }

      galaxyRig.bgStars.rotation.y = totalTime * 0.004;

      renderer.render(scene, camera);
      updateProjectedLabels();
    };

    rafId = window.requestAnimationFrame(tick);

    onUnmounted(() => {
      window.cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('visibilitychange', onVisibilityChange);

      galaxyRig.dispose();
      solarRig.dispose();
      renderer.dispose();
    });
  });

  return {
    mode,
    activeSystem,
    selectedPlanet,
    hoveredSystemId,
    hoveredGalaxy,
    hoveredPlanetId,
    qualityTier,
    categoryLabels,
    planetLabels,
    timelineLabels,
    enterSystem: (systemId?: string) => triggerEnterSystem(systemId),
    returnToGalaxy: () => triggerReturnToGalaxy(),
    selectPlanet: (id: string | null) => selectPlanetById(id),
  };
}
