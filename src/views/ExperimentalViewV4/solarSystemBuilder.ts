import * as THREE from 'three';
import {
  CATEGORY_SYSTEMS,
  yearToRadius,
  type CategorySystemDefinition,
  type PlanetArtStyle,
  type PlanetItemDefinition,
  type QualityPreset,
  type TimelineTick,
} from './galaxyConfig';
import {
  CORE_GLOW_FRAGMENT_SHADER,
  CORE_GLOW_VERTEX_SHADER,
  DURATION_BAND_FRAGMENT_SHADER,
  DURATION_BAND_VERTEX_SHADER,
  PLANET_AURA_FRAGMENT_SHADER,
  PLANET_AURA_VERTEX_SHADER,
  PLANET_FRAGMENT_SHADER,
  PLANET_RING_FRAGMENT_SHADER,
  PLANET_RING_VERTEX_SHADER,
  PLANET_VERTEX_SHADER,
  SUN_FRAGMENT_SHADER,
  SUN_VERTEX_SHADER,
  TIMELINE_DIAL_FRAGMENT_SHADER,
  TIMELINE_DIAL_VERTEX_SHADER,
} from './galaxyShaders';

const STYLE_TO_INDEX: Record<PlanetArtStyle, number> = {
  contour: 0,
  astrolabe: 1,
  crystal: 2,
  swirl: 3,
};

export interface PlanetRuntime {
  def: PlanetItemDefinition;
  orbitGroup: THREE.Group;
  mesh: THREE.Mesh;
  auraMesh: THREE.Mesh;
  auraMat: THREE.ShaderMaterial;
  hitMesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  orbitLine: THREE.LineLoop;
  orbitLineMat: THREE.LineBasicMaterial;
  durationBandMat?: THREE.ShaderMaterial;
  ringMat?: THREE.ShaderMaterial;
  moonMat?: THREE.MeshBasicMaterial;
  moonPivot?: THREE.Group;
  angle: number;
}

export interface TimelineTickAnchor {
  tick: TimelineTick;
  localPos: THREE.Vector3;
}

export interface SolarSystemRig {
  root: THREE.Group;
  planets: PlanetRuntime[];
  hitMeshes: THREE.Mesh[];
  timelineAnchors: TimelineTickAnchor[];
  setSystem: (system: CategorySystemDefinition) => void;
  setReveal: (sunOpacity: number, planetsOpacity: number, worldScale: number) => void;
  update: (time: number, dt: number, camera: THREE.Camera, selectedPlanetId: string | null) => void;
  getPlanetWorldPosition: (planetId: string, out: THREE.Vector3) => boolean;
  dispose: () => void;
}

export function buildSolarSystemRig(preset: QualityPreset): SolarSystemRig {
  const root = new THREE.Group();
  root.visible = false;

  const persistentGeos: THREE.BufferGeometry[] = [];
  const persistentMats: THREE.Material[] = [];

  let dynamicGeos: THREE.BufferGeometry[] = [];
  let dynamicMats: THREE.Material[] = [];
  const planetsContainer = new THREE.Group();
  root.add(planetsContainer);

  const uTime = { value: 0 };
  const uSunOpacity = { value: 0 };
  const uPlanetsOpacity = { value: 0 };

  const uCoreColor = { value: new THREE.Color('#fffbe6') };
  const uMidColor = { value: new THREE.Color('#ffbf47') };
  const uEdgeColor = { value: new THREE.Color('#f2571b') };

  // 1. Animated Central Star (Sun tinted to match the clicked galaxy star!)
  const sunGeo = new THREE.SphereGeometry(1.72, preset.planetSegments, preset.planetSegments);
  const sunMat = new THREE.ShaderMaterial({
    vertexShader: SUN_VERTEX_SHADER,
    fragmentShader: SUN_FRAGMENT_SHADER,
    uniforms: {
      uTime,
      uOpacity: uSunOpacity,
      uCoreColor,
      uMidColor,
      uEdgeColor,
    },
    transparent: true,
  });
  const sunMesh = new THREE.Mesh(sunGeo, sunMat);
  root.add(sunMesh);
  persistentGeos.push(sunGeo);
  persistentMats.push(sunMat);

  // Soft Billboarded Solar Corona Halo (same star flare shader as the galaxy star!)
  const coronaGeo = new THREE.PlaneGeometry(11.5, 11.5);
  const coronaMat = new THREE.ShaderMaterial({
    vertexShader: CORE_GLOW_VERTEX_SHADER,
    fragmentShader: CORE_GLOW_FRAGMENT_SHADER,
    uniforms: {
      uTime,
      uOpacity: uSunOpacity,
      uCoreColor,
      uMidColor,
      uOuterColor: uEdgeColor,
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const coronaMesh = new THREE.Mesh(coronaGeo, coronaMat);
  coronaMesh.renderOrder = 2;
  root.add(coronaMesh);
  persistentGeos.push(coronaGeo);
  persistentMats.push(coronaMat);

  const planets: PlanetRuntime[] = [];
  const hitMeshes: THREE.Mesh[] = [];
  const timelineAnchors: TimelineTickAnchor[] = [];
  const sunWorldPos = new THREE.Vector3();

  const clearDynamicPlanets = () => {
    planetsContainer.clear();
    planets.length = 0;
    hitMeshes.length = 0;
    timelineAnchors.length = 0;
    dynamicGeos.forEach((g) => g.dispose());
    dynamicMats.forEach((m) => m.dispose());
    dynamicGeos = [];
    dynamicMats = [];
  };

  const setSystem = (system: CategorySystemDefinition) => {
    clearDynamicPlanets();

    uCoreColor.value.set(system.sunCoreColor);
    uMidColor.value.set(system.sunMidColor);
    uEdgeColor.value.set(system.sunEdgeColor);

    // Build Projected Radial Timeline Chart on the ecliptic plane (if this system is chronological)
    if (system.timeline) {
      const tl = system.timeline;
      const dialSize = (tl.outerRadius + 2.0) * 2;
      const dialGeo = new THREE.PlaneGeometry(dialSize, dialSize);
      dialGeo.rotateX(-Math.PI / 2);
      const dialMat = new THREE.ShaderMaterial({
        vertexShader: TIMELINE_DIAL_VERTEX_SHADER,
        fragmentShader: TIMELINE_DIAL_FRAGMENT_SHADER,
        uniforms: {
          uInnerR: { value: tl.innerRadius },
          uOuterR: { value: tl.outerRadius },
          uNewestYear: { value: tl.newestYear },
          uOldestYear: { value: tl.oldestYear },
          uAxisAngle: { value: tl.axisAngle },
          uAccentColor: { value: new THREE.Color(system.starColor) },
          uOpacity: uPlanetsOpacity,
          uTime,
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      const dialMesh = new THREE.Mesh(dialGeo, dialMat);
      dialMesh.position.y = -0.06;
      dialMesh.renderOrder = 0;
      planetsContainer.add(dialMesh);
      dynamicGeos.push(dialGeo);
      dynamicMats.push(dialMat);

      for (const tick of tl.ticks) {
        const r = yearToRadius(tick.year, tl);
        timelineAnchors.push({
          tick,
          localPos: new THREE.Vector3(Math.cos(tl.axisAngle) * r, 0.05, Math.sin(tl.axisAngle) * r),
        });
      }
    }

    system.planets.forEach((def, idx) => {
      const orbitGroup = new THREE.Group();
      orbitGroup.rotation.z = def.orbitTilt;
      orbitGroup.rotation.x = def.orbitTilt * 0.6;
      planetsContainer.add(orbitGroup);

      // Subtle glowing orbit track
      const segments = 128;
      const orbitPts: THREE.Vector3[] = [];
      for (let s = 0; s < segments; s++) {
        const a = (s / segments) * Math.PI * 2;
        orbitPts.push(
          new THREE.Vector3(Math.cos(a) * def.orbitRadius, 0, Math.sin(a) * def.orbitRadius)
        );
      }
      const orbitGeo = new THREE.BufferGeometry().setFromPoints(orbitPts);
      const orbitLineMat = new THREE.LineBasicMaterial({
        color: new THREE.Color(def.atmosphereColor),
        transparent: true,
        opacity: 0.22 * uPlanetsOpacity.value,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const orbitLine = new THREE.LineLoop(orbitGeo, orbitLineMat);
      orbitGroup.add(orbitLine);
      dynamicGeos.push(orbitGeo);
      dynamicMats.push(orbitLineMat);

      // Radial Duration Annulus Band (shows start -> end date span on the timeline chart!)
      let durationBandMat: THREE.ShaderMaterial | undefined;
      if (
        def.bandInnerRadius !== undefined &&
        def.bandOuterRadius !== undefined &&
        def.bandOuterRadius > def.bandInnerRadius + 0.08
      ) {
        const bandSize = (def.bandOuterRadius + 0.2) * 2;
        const bandGeo = new THREE.PlaneGeometry(bandSize, bandSize);
        bandGeo.rotateX(-Math.PI / 2);
        durationBandMat = new THREE.ShaderMaterial({
          vertexShader: DURATION_BAND_VERTEX_SHADER,
          fragmentShader: DURATION_BAND_FRAGMENT_SHADER,
          uniforms: {
            uInnerR: { value: def.bandInnerRadius },
            uOuterR: { value: def.bandOuterRadius },
            uPlanetAngle: { value: def.initialAngle },
            uBandColor: { value: new THREE.Color(def.atmosphereColor) },
            uOpacity: uPlanetsOpacity,
            uSelected: { value: 0 },
          },
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
        });
        const bandMesh = new THREE.Mesh(bandGeo, durationBandMat);
        bandMesh.position.y = -0.02 - idx * 0.004;
        bandMesh.renderOrder = 0;
        planetsContainer.add(bandMesh);
        dynamicGeos.push(bandGeo);
        dynamicMats.push(durationBandMat);
      }

      // Stylized Geometry: flat-faceted icosahedron for 'crystal' worlds, smooth sphere otherwise
      let planetGeo: THREE.BufferGeometry;
      if (def.style === 'crystal') {
        const ico = new THREE.IcosahedronGeometry(def.radius * 1.04, 1);
        planetGeo = ico.toNonIndexed();
        ico.dispose();
        planetGeo.computeVertexNormals();
      } else {
        planetGeo = new THREE.SphereGeometry(
          def.radius,
          preset.planetSegments,
          preset.planetSegments
        );
      }

      const planetMat = new THREE.ShaderMaterial({
        vertexShader: PLANET_VERTEX_SHADER,
        fragmentShader: PLANET_FRAGMENT_SHADER,
        uniforms: {
          uColorA: { value: new THREE.Color(def.colorA) },
          uColorB: { value: new THREE.Color(def.colorB) },
          uAtmosphereColor: { value: new THREE.Color(def.atmosphereColor) },
          uSunPos: { value: sunWorldPos },
          uTime,
          uSeed: { value: idx * 1.91 + system.galaxyRadius * 0.7 },
          uStyle: { value: STYLE_TO_INDEX[def.style] },
          uOpacity: uPlanetsOpacity,
          uSelected: { value: 0 },
        },
        transparent: true,
      });
      const planetMesh = new THREE.Mesh(planetGeo, planetMat);
      planetMesh.position.set(
        Math.cos(def.initialAngle) * def.orbitRadius,
        0,
        Math.sin(def.initialAngle) * def.orbitRadius
      );
      orbitGroup.add(planetMesh);
      dynamicGeos.push(planetGeo);
      dynamicMats.push(planetMat);

      // Soft stylized radial aura + crisp selection halo behind each planet
      const auraGeo = new THREE.PlaneGeometry(def.radius * 3.8, def.radius * 3.8);
      const auraMat = new THREE.ShaderMaterial({
        vertexShader: PLANET_AURA_VERTEX_SHADER,
        fragmentShader: PLANET_AURA_FRAGMENT_SHADER,
        uniforms: {
          uAuraColor: { value: new THREE.Color(def.atmosphereColor) },
          uOpacity: uPlanetsOpacity,
          uSelected: { value: 0 },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const auraMesh = new THREE.Mesh(auraGeo, auraMat);
      auraMesh.position.copy(planetMesh.position);
      auraMesh.renderOrder = 1;
      orbitGroup.add(auraMesh);
      dynamicGeos.push(auraGeo);
      dynamicMats.push(auraMat);

      // Generous invisible tap target for effortless clicking & mobile tapping
      const hitRadius = Math.max(def.radius * 2.15, 1.15);
      const hitGeo = new THREE.SphereGeometry(hitRadius, 12, 12);
      const hitMat = new THREE.MeshBasicMaterial({ visible: false });
      const hitMesh = new THREE.Mesh(hitGeo, hitMat);
      hitMesh.userData.planetId = def.id;
      planetMesh.add(hitMesh);
      hitMeshes.push(hitMesh);
      dynamicGeos.push(hitGeo);
      dynamicMats.push(hitMat);

      let ringMat: THREE.ShaderMaterial | undefined;
      if (def.hasRings) {
        const ringGeo = new THREE.PlaneGeometry(def.radius * 4.5, def.radius * 4.5);
        ringGeo.rotateX(-Math.PI / 2);
        ringMat = new THREE.ShaderMaterial({
          vertexShader: PLANET_RING_VERTEX_SHADER,
          fragmentShader: PLANET_RING_FRAGMENT_SHADER,
          uniforms: {
            uRingColor: { value: new THREE.Color(def.ringColor ?? def.atmosphereColor) },
            uTime,
            uOpacity: uPlanetsOpacity,
          },
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
        });
        const ringMesh = new THREE.Mesh(ringGeo, ringMat);
        ringMesh.rotation.z = 0.34;
        ringMesh.rotation.x = 0.22;
        planetMesh.add(ringMesh);
        dynamicGeos.push(ringGeo);
        dynamicMats.push(ringMat);
      }

      let moonPivot: THREE.Group | undefined;
      let moonMat: THREE.MeshBasicMaterial | undefined;
      if (def.hasMoon) {
        moonPivot = new THREE.Group();
        const moonGeo = new THREE.OctahedronGeometry(def.radius * 0.24, 0);
        moonMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(def.atmosphereColor),
          transparent: true,
          opacity: 0.95 * uPlanetsOpacity.value,
        });
        const moonMesh = new THREE.Mesh(moonGeo, moonMat);
        moonMesh.position.set(def.radius * 1.95, def.radius * 0.28, 0);
        moonPivot.add(moonMesh);
        planetMesh.add(moonPivot);
        dynamicGeos.push(moonGeo);
        dynamicMats.push(moonMat);
      }

      planets.push({
        def,
        orbitGroup,
        mesh: planetMesh,
        auraMesh,
        auraMat,
        hitMesh,
        material: planetMat,
        orbitLine,
        orbitLineMat,
        durationBandMat,
        ringMat,
        moonMat,
        moonPivot,
        angle: def.initialAngle,
      });
    });
  };

  // Initialize with the first system so buffers are pre-warmed
  setSystem(CATEGORY_SYSTEMS[0]!);

  const setReveal = (sunOpacity: number, planetsOpacity: number, worldScale: number) => {
    const sOp = Math.max(0, Math.min(1, sunOpacity));
    const pOp = Math.max(0, Math.min(1, planetsOpacity));
    root.visible = sOp > 0.005 || pOp > 0.005;
    planetsContainer.visible = pOp > 0.005;

    uSunOpacity.value = sOp;
    uPlanetsOpacity.value = pOp;
    const clampedScale = Math.max(worldScale, 0.001);
    root.scale.setScalar(clampedScale);

    // Keep the Sun's corona brilliantly luminous while emerging from pinpoint star scale
    const coronaBoost = 1.0 + Math.pow(1.0 - Math.min(clampedScale, 1.0), 1.4) * 1.9;
    coronaMesh.scale.setScalar(coronaBoost);

    for (const p of planets) {
      p.orbitLineMat.opacity = 0.22 * pOp;
      if (p.moonMat) {
        p.moonMat.opacity = 0.9 * pOp;
      }
    }
  };

  const invOrbitQuat = new THREE.Quaternion();

  const update = (
    time: number,
    dt: number,
    camera: THREE.Camera,
    selectedPlanetId: string | null
  ) => {
    uTime.value = time;
    root.getWorldPosition(sunWorldPos);

    coronaMesh.quaternion.copy(camera.quaternion);
    sunMesh.rotation.y = time * 0.12;

    for (const p of planets) {
      const isSelected = p.def.id === selectedPlanetId;
      const speedFactor = selectedPlanetId ? 0.35 : 1.0;
      p.angle += dt * p.def.orbitSpeed * speedFactor;

      const px = Math.cos(p.angle) * p.def.orbitRadius;
      const pz = Math.sin(p.angle) * p.def.orbitRadius;
      p.mesh.position.set(px, 0, pz);
      p.mesh.rotation.y = time * 0.38 + p.def.initialAngle;

      // Billboard the stylized aura halo in orbitGroup's local space
      p.auraMesh.position.set(px, 0, pz);
      p.orbitGroup.getWorldQuaternion(invOrbitQuat).invert();
      p.auraMesh.quaternion.copy(invOrbitQuat).multiply(camera.quaternion);

      if (p.moonPivot) {
        p.moonPivot.rotation.y = time * 1.35;
      }

      const currentSelected = p.material.uniforms.uSelected!.value as number;
      const targetSelected = isSelected ? 1.0 : 0.0;
      const nextSelected =
        currentSelected + (targetSelected - currentSelected) * Math.min(1, dt * 8);
      p.material.uniforms.uSelected!.value = nextSelected;
      p.auraMat.uniforms.uSelected!.value = nextSelected;
      if (p.durationBandMat) {
        p.durationBandMat.uniforms.uSelected!.value = nextSelected;
        p.durationBandMat.uniforms.uPlanetAngle!.value = p.angle;
      }

      const targetLineOpacity = (isSelected ? 0.62 : 0.20) * uPlanetsOpacity.value;
      p.orbitLineMat.opacity += (targetLineOpacity - p.orbitLineMat.opacity) * Math.min(1, dt * 8);
    }
  };

  const getPlanetWorldPosition = (planetId: string, out: THREE.Vector3) => {
    const found = planets.find((p) => p.def.id === planetId);
    if (!found) return false;
    found.mesh.getWorldPosition(out);
    return true;
  };

  const dispose = () => {
    clearDynamicPlanets();
    persistentGeos.forEach((g) => g.dispose());
    persistentMats.forEach((m) => m.dispose());
  };

  return {
    root,
    planets,
    hitMeshes,
    timelineAnchors,
    setSystem,
    setReveal,
    update,
    getPlanetWorldPosition,
    dispose,
  };
}
