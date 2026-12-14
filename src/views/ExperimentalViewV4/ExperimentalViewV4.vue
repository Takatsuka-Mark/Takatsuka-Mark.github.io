<template>
  <div
    class="v4-stage"
    :class="{
      'is-clickable':
        (mode === 'galaxy' && (hoveredGalaxy || Boolean(hoveredSystemId))) ||
        (mode === 'solar-system' && Boolean(hoveredPlanetId)),
    }"
  >
    <canvas ref="canvasRef" class="v4-canvas" aria-label="Interactive 3D Galaxy and Solar Systems"></canvas>

    <!-- Subtle Top Bar -->
    <header class="v4-hud-top">
      <div class="v4-brand">
        <router-link to="/" class="v4-home-link" title="Back to Home">
          ← Home
        </router-link>
        <span class="v4-divider">/</span>
        <button
          v-if="activeSystem && (mode === 'solar-system' || mode === 'zooming-in')"
          type="button"
          class="v4-crumb-btn"
          @click="returnToGalaxy"
        >
          Galaxy
        </button>
        <span v-else class="v4-location">Spiral Galaxy</span>

        <template v-if="activeSystem && (mode === 'solar-system' || mode === 'zooming-in')">
          <span class="v4-divider">/</span>
          <span class="v4-location" :style="{ color: activeSystem.starColor }">
            {{ activeSystem.name }}
          </span>
        </template>
      </div>

      <Transition name="hud-fade">
        <button
          v-if="mode === 'solar-system'"
          type="button"
          class="v4-pill-btn"
          @click="returnToGalaxy"
        >
          ← Return to Galaxy
        </button>
      </Transition>
    </header>

    <!-- Projected 3D Category Star Labels (Galaxy Mode) -->
    <div v-if="mode === 'galaxy'" class="v4-marker-labels" aria-label="Galaxy Star Systems">
      <button
        v-for="label in categoryLabels"
        :key="label.id"
        type="button"
        class="v4-marker-label v4-marker-label--star"
        :class="{ 'is-highlighted': hoveredSystemId === label.id }"
        :style="{
          transform: `translate3d(${label.x}px, ${label.y}px, 0) translate(-50%, -100%)`,
          opacity: label.visible ? 1 : 0,
          pointerEvents: label.visible ? 'auto' : 'none',
          '--accent': label.color,
        }"
        @mouseenter="hoveredSystemId = label.id"
        @mouseleave="hoveredSystemId = null"
        @click.stop="enterSystem(label.id)"
      >
        <span class="v4-marker-dot"></span>
        <span class="v4-marker-name">{{ label.name }}</span>
      </button>
    </div>

    <!-- Projected 3D Radial Timeline Year Ticks (Solar System Mode) -->
    <div
      v-if="mode === 'solar-system' && timelineLabels.length > 0"
      class="v4-timeline-labels"
      aria-hidden="true"
    >
      <span
        v-for="tick in timelineLabels"
        :key="tick.id"
        class="v4-timeline-tick"
        :class="{ 'is-primary': tick.isPrimary }"
        :style="{
          transform: `translate3d(${tick.x}px, ${tick.y}px, 0) translate(-50%, -50%)`,
          opacity: tick.visible ? (selectedPlanet ? 0.42 : 0.92) : 0,
        }"
      >
        {{ tick.label }}
      </span>
    </div>

    <!-- Projected 3D Item Planet Labels (Solar System Mode) -->
    <div v-if="mode === 'solar-system'" class="v4-marker-labels" aria-label="Solar System Planets">
      <button
        v-for="label in planetLabels"
        :key="label.id"
        type="button"
        class="v4-marker-label v4-marker-label--planet"
        :class="{ 'is-highlighted': selectedPlanet?.id === label.id }"
        :style="{
          transform: `translate3d(${label.x}px, ${label.y}px, 0) translate(-50%, -100%)`,
          opacity: label.visible ? 1 : 0,
          pointerEvents: label.visible ? 'auto' : 'none',
          '--accent': label.color,
        }"
        @click.stop="selectPlanet(label.id)"
      >
        <span class="v4-marker-dot"></span>
        <span class="v4-marker-name">{{ label.name }}</span>
      </button>
    </div>

    <!-- Bottom Prompt in Galaxy Mode -->
    <Transition name="hud-fade">
      <div v-if="mode === 'galaxy'" class="v4-hud-bottom">
        <div class="v4-hero-caption">
          <p class="v4-eyebrow">INTERACTIVE COSMOS</p>
          <p class="v4-hint">Drag to orbit · Scroll or pinch to zoom · Click any star system to dive in</p>
        </div>
        <div class="v4-system-pills">
          <button
            v-for="label in categoryLabels"
            :key="'pill-' + label.id"
            type="button"
            class="v4-system-pill"
            :style="{ '--accent': label.color }"
            @mouseenter="hoveredSystemId = label.id"
            @mouseleave="hoveredSystemId = null"
            @click="enterSystem(label.id)"
          >
            <span class="v4-marker-dot"></span>
            <span>{{ label.name }}</span>
          </button>
        </div>
      </div>
    </Transition>

    <!-- Bottom Hint in Solar System Mode (when no planet is selected) -->
    <Transition name="hud-fade">
      <div
        v-if="mode === 'solar-system' && activeSystem && !selectedPlanet"
        class="v4-hud-bottom v4-hud-bottom--subtle"
      >
        <p class="v4-eyebrow" :style="{ color: activeSystem.starColor }">
          {{ activeSystem.name }} System · {{ activeSystem.tagline }}
        </p>
        <p class="v4-hint">
          <template v-if="activeSystem.timeline">
            Radial timeline: earliest near center → most recent outward · Click any planet to inspect
          </template>
          <template v-else>
            Click any planet to inspect · Press Esc to zoom back out
          </template>
        </p>
      </div>
    </Transition>

    <!-- Placeholder Planet Item Detail Card -->
    <Transition name="card-slide">
      <aside v-if="mode === 'solar-system' && selectedPlanet" class="v4-planet-card">
        <div class="v4-card-header">
          <div>
            <p class="v4-card-eyebrow" :style="{ color: selectedPlanet.atmosphereColor }">
              {{ selectedPlanet.subtitle }}
            </p>
            <h2 class="v4-card-title">{{ selectedPlanet.name }}</h2>
            <p v-if="selectedPlanet.date" class="v4-card-date">{{ selectedPlanet.date }}</p>
          </div>
          <button
            type="button"
            class="v4-card-close"
            aria-label="Close planet details"
            @click="selectPlanet(null)"
          >
            ✕
          </button>
        </div>

        <p class="v4-card-body">{{ selectedPlanet.description }}</p>

        <div class="v4-card-tags">
          <span
            v-for="tag in selectedPlanet.tags"
            :key="tag"
            class="v4-card-tag"
            :style="{ borderColor: selectedPlanet.atmosphereColor + '44' }"
          >
            {{ tag }}
          </span>
        </div>

        <div class="v4-card-footer">
          <p class="v4-card-placeholder-note">Placeholder detail view — full writeup coming soon.</p>
          <a
            v-if="selectedPlanet.link"
            :href="selectedPlanet.link"
            target="_blank"
            rel="noopener noreferrer"
            class="v4-card-link"
            :style="{ color: selectedPlanet.atmosphereColor }"
          >
            Open Link ↗
          </a>
        </div>
      </aside>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useGalaxySimulation } from './useGalaxySimulation';

const canvasRef = ref<HTMLCanvasElement | null>(null);

const {
  mode,
  activeSystem,
  selectedPlanet,
  hoveredSystemId,
  hoveredGalaxy,
  hoveredPlanetId,
  categoryLabels,
  planetLabels,
  timelineLabels,
  enterSystem,
  returnToGalaxy,
  selectPlanet,
} = useGalaxySimulation(canvasRef);
</script>

<style scoped>
.v4-stage {
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100dvh;
  overflow: hidden;
  background: #03050c;
  color: #eef4ff;
  font-family: 'Space Grotesk', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  user-select: none;
  -webkit-user-select: none;
}

.v4-stage.is-clickable .v4-canvas {
  cursor: pointer;
}

.v4-canvas {
  display: block;
  width: 100%;
  height: 100%;
  touch-action: none;
  cursor: grab;
}

.v4-canvas:active {
  cursor: grabbing;
}

/* Top HUD */
.v4-hud-top {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  padding: max(16px, env(safe-area-inset-top)) max(20px, env(safe-area-inset-right)) 12px max(20px, env(safe-area-inset-left));
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  pointer-events: none;
  z-index: 20;
}

.v4-brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 8px 14px;
  border-radius: 999px;
  background: rgba(8, 12, 26, 0.56);
  border: 1px solid rgba(164, 194, 255, 0.16);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  pointer-events: auto;
  font-size: 0.85rem;
  letter-spacing: 0.02em;
}

.v4-home-link,
.v4-crumb-btn {
  color: rgba(214, 228, 255, 0.78);
  text-decoration: none;
  background: none;
  border: none;
  padding: 0;
  font: inherit;
  cursor: pointer;
  transition: color 0.2s ease;
}

.v4-home-link:hover,
.v4-crumb-btn:hover {
  color: #ffffff;
}

.v4-divider {
  color: rgba(164, 194, 255, 0.35);
}

.v4-location {
  color: #f8fbff;
  font-weight: 500;
}

.v4-pill-btn {
  pointer-events: auto;
  padding: 9px 16px;
  border-radius: 999px;
  border: 1px solid rgba(164, 194, 255, 0.28);
  background: rgba(12, 18, 38, 0.72);
  color: #f1f6ff;
  font-size: 0.85rem;
  font-weight: 500;
  letter-spacing: 0.02em;
  cursor: pointer;
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  transition: background 0.2s ease, border-color 0.2s ease, transform 0.2s ease;
}

.v4-pill-btn:hover {
  background: rgba(34, 52, 102, 0.82);
  border-color: rgba(186, 214, 255, 0.52);
  transform: translateY(-1px);
}

/* Bottom HUD */
.v4-hud-bottom {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 16px max(20px, env(safe-area-inset-right)) max(22px, env(safe-area-inset-bottom)) max(20px, env(safe-area-inset-left));
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  pointer-events: none;
  z-index: 20;
  text-align: center;
}

.v4-hud-bottom--subtle {
  gap: 5px;
  padding-bottom: max(18px, env(safe-area-inset-bottom));
}

.v4-hero-caption {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.v4-eyebrow {
  margin: 0;
  font-size: 0.72rem;
  letter-spacing: 0.24em;
  color: rgba(182, 208, 255, 0.78);
  text-transform: uppercase;
}

.v4-hint {
  margin: 0;
  font-size: 0.85rem;
  color: rgba(214, 226, 250, 0.72);
  text-shadow: 0 2px 12px rgba(0, 0, 0, 0.85);
}

.v4-system-pills {
  pointer-events: auto;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
}

.v4-system-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 15px;
  border-radius: 999px;
  border: 1px solid rgba(164, 194, 255, 0.22);
  background: rgba(10, 15, 32, 0.68);
  color: #eef4ff;
  font-size: 0.84rem;
  font-weight: 500;
  letter-spacing: 0.03em;
  cursor: pointer;
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  transition: transform 0.2s ease, border-color 0.2s ease, background 0.2s ease, box-shadow 0.2s ease;
}

.v4-system-pill:hover {
  transform: translateY(-2px);
  border-color: var(--accent);
  background: rgba(20, 30, 60, 0.84);
  box-shadow: 0 0 20px color-mix(in srgb, var(--accent) 32%, transparent);
}

/* Projected 3D Radial Timeline Year Ticks */
.v4-timeline-labels {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 12;
}

.v4-timeline-tick {
  position: fixed;
  top: 0;
  left: 0;
  padding: 3px 9px;
  border-radius: 999px;
  background: rgba(4, 7, 18, 0.76);
  border: 1px solid rgba(164, 194, 255, 0.24);
  color: rgba(218, 232, 255, 0.92);
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 0.85rem;
  font-weight: 500;
  letter-spacing: 0.08em;
  text-shadow: 0 1px 6px rgba(0, 0, 0, 0.9);
  white-space: nowrap;
  transition: opacity 0.25s ease;
  will-change: transform;
}

.v4-timeline-tick.is-primary {
  padding: 4px 11px;
  background: rgba(8, 14, 32, 0.88);
  border-color: rgba(255, 222, 160, 0.48);
  color: #fff8ea;
  font-size: 0.95rem;
  font-weight: 600;
}

/* Projected 3D Labels (Category Stars & Item Planets) */
.v4-marker-labels {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 15;
}

.v4-marker-label {
  position: fixed;
  top: 0;
  left: 0;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 5px 11px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(7, 11, 24, 0.64);
  color: rgba(236, 244, 255, 0.92);
  font-size: 0.76rem;
  font-weight: 500;
  letter-spacing: 0.04em;
  cursor: pointer;
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  transition: border-color 0.2s ease, background 0.2s ease, opacity 0.2s ease;
  will-change: transform;
}

.v4-marker-label--star {
  background: rgba(7, 11, 24, 0.52);
  border-color: rgba(255, 255, 255, 0.18);
}

.v4-marker-label--planet {
  font-size: 1.14rem;
  padding: 7px 16px;
  gap: 10px;
}

.v4-marker-label--planet .v4-marker-dot {
  width: 10px;
  height: 10px;
}

.v4-marker-label:hover,
.v4-marker-label.is-highlighted {
  border-color: var(--accent);
  background: rgba(15, 23, 46, 0.88);
  color: #ffffff;
}

.v4-marker-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--accent);
  box-shadow: 0 0 10px var(--accent);
}

/* Placeholder Planet Item Detail Card */
.v4-planet-card {
  position: fixed;
  right: max(20px, env(safe-area-inset-right));
  bottom: max(22px, env(safe-area-inset-bottom));
  width: min(370px, calc(100vw - 32px));
  padding: 20px 22px;
  border-radius: 16px;
  background: rgba(9, 14, 30, 0.84);
  border: 1px solid rgba(164, 194, 255, 0.22);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  box-shadow: 0 16px 48px rgba(0, 0, 0, 0.55);
  z-index: 25;
}

.v4-card-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 10px;
}

.v4-card-eyebrow {
  margin: 0 0 2px;
  font-size: 0.72rem;
  text-transform: uppercase;
  letter-spacing: 0.14em;
  font-weight: 600;
}

.v4-card-title {
  margin: 0;
  font-size: 1.38rem;
  font-weight: 600;
  color: #ffffff;
}

.v4-card-date {
  margin: 3px 0 0;
  font-size: 0.78rem;
  color: rgba(180, 198, 232, 0.72);
}

.v4-card-close {
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(255, 255, 255, 0.05);
  color: rgba(226, 236, 255, 0.8);
  width: 30px;
  height: 30px;
  border-radius: 50%;
  cursor: pointer;
  display: grid;
  place-items: center;
  font-size: 0.85rem;
  flex-shrink: 0;
  transition: background 0.2s ease, color 0.2s ease;
}

.v4-card-close:hover {
  background: rgba(255, 255, 255, 0.15);
  color: #ffffff;
}

.v4-card-body {
  margin: 0 0 14px;
  font-size: 0.9rem;
  line-height: 1.55;
  color: rgba(216, 228, 250, 0.86);
}

.v4-card-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 14px;
}

.v4-card-tag {
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid rgba(164, 194, 255, 0.24);
  background: rgba(255, 255, 255, 0.04);
  font-size: 0.74rem;
  color: rgba(232, 240, 255, 0.9);
}

.v4-card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-top: 10px;
  border-top: 1px solid rgba(164, 194, 255, 0.12);
}

.v4-card-placeholder-note {
  margin: 0;
  font-size: 0.74rem;
  color: rgba(164, 186, 224, 0.65);
  font-style: italic;
}

.v4-card-link {
  font-size: 0.8rem;
  font-weight: 500;
  text-decoration: none;
  white-space: nowrap;
}

.v4-card-link:hover {
  text-decoration: underline;
}

/* Transitions */
.hud-fade-enter-active,
.hud-fade-leave-active {
  transition: opacity 0.4s ease, transform 0.4s ease;
}

.hud-fade-enter-from,
.hud-fade-leave-to {
  opacity: 0;
  transform: translateY(8px);
}

.card-slide-enter-active,
.card-slide-leave-active {
  transition: opacity 0.3s ease, transform 0.3s cubic-bezier(0.22, 1, 0.36, 1);
}

.card-slide-enter-from,
.card-slide-leave-to {
  opacity: 0;
  transform: translateY(16px) scale(0.97);
}

@media (max-width: 640px) {
  .v4-hint {
    font-size: 0.75rem;
    max-width: 310px;
  }

  .v4-system-pill {
    padding: 7px 12px;
    font-size: 0.78rem;
  }

  .v4-marker-label--planet {
    font-size: 0.96rem;
    padding: 6px 13px;
    gap: 8px;
  }

  .v4-marker-label--planet .v4-marker-dot {
    width: 8px;
    height: 8px;
  }

  .v4-planet-card {
    left: 16px;
    right: 16px;
    width: auto;
    bottom: max(16px, env(safe-area-inset-bottom));
  }
}
</style>
