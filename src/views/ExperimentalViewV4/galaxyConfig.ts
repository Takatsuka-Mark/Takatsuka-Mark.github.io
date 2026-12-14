import { experiences, education } from '../../data/experiences';

export interface QualityPreset {
  tier: 'high' | 'mobile';
  starCount: number;
  nebulaCount: number;
  dustCount: number;
  bgStarCount: number;
  maxPixelRatio: number;
  planetSegments: number;
}

export type PlanetArtStyle = 'contour' | 'astrolabe' | 'crystal' | 'swirl';

export interface TimelineTick {
  year: number;
  label: string;
  isPrimary?: boolean;
}

export interface TimelineConfig {
  newestYear: number;
  oldestYear: number;
  innerRadius: number;
  outerRadius: number;
  axisAngle: number; // radians in ecliptic XZ plane where year ticks sit
  ticks: TimelineTick[];
}

export interface PlanetItemDefinition {
  id: string;
  name: string;
  subtitle: string;
  date?: string;
  startDate?: number;
  endDate?: number;
  description: string;
  tags: string[];
  link?: string;
  isPlaceholder?: boolean;
  orbitRadius: number;
  bandInnerRadius?: number;
  bandOuterRadius?: number;
  orbitSpeed: number;
  orbitTilt: number;
  initialAngle: number;
  radius: number;
  style: PlanetArtStyle;
  colorA: string;
  colorB: string;
  atmosphereColor: string;
  hasRings?: boolean;
  ringColor?: string;
  hasMoon?: boolean;
}

export interface CategorySystemDefinition {
  id: string;
  name: string;
  tagline: string;
  armType: 'primary' | 'spur';
  armIndex: number;
  galaxyRadius: number;
  angleOffset?: number;
  heightOffset?: number;
  starColor: string;
  sunCoreColor: string;
  sunMidColor: string;
  sunEdgeColor: string;
  timeline?: TimelineConfig;
  planets: PlanetItemDefinition[];
}

// Maps chronological year -> radial distance on the solar system ecliptic:
// Earliest (oldestYear) is closest to the central star (innerRadius),
// Most recent (newestYear / NOW) is furthest outward (outerRadius).
export function yearToRadius(year: number, timeline: TimelineConfig): number {
  const span = Math.max(timeline.newestYear - timeline.oldestYear, 0.001);
  const t = Math.max(0, Math.min(1, (year - timeline.oldestYear) / span));
  return timeline.innerRadius + t * (timeline.outerRadius - timeline.innerRadius);
}

export function detectQualityPreset(): QualityPreset {
  if (typeof window === 'undefined') {
    return {
      tier: 'high',
      starCount: 42000,
      nebulaCount: 560,
      dustCount: 360,
      bgStarCount: 3000,
      maxPixelRatio: 2,
      planetSegments: 48,
    };
  }

  const isSmallViewport = window.innerWidth < 820;
  const isCoarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const lowCores = (navigator.hardwareConcurrency ?? 8) <= 4;
  const isMobile = isSmallViewport || isCoarsePointer || lowCores;

  if (isMobile) {
    return {
      tier: 'mobile',
      starCount: 18000,
      nebulaCount: 280,
      dustCount: 170,
      bgStarCount: 1500,
      maxPixelRatio: 1.5,
      planetSegments: 32,
    };
  }

  return {
    tier: 'high',
    starCount: 45000,
    nebulaCount: 580,
    dustCount: 380,
    bgStarCount: 3200,
    maxPixelRatio: 2,
    planetSegments: 48,
  };
}

export const GALAXY_CONSTANTS = {
  radius: 13.5,
  coreRadius: 2.4,
  barStrength: 0.34,
  armCount: 2,
  spiralTightness: 2.85,
};

// --- Experience Timeline (2020 inside -> Present / NOW outside) ---
const EXPERIENCE_TIMELINE: TimelineConfig = {
  newestYear: 2027.0,
  oldestYear: 2020.0,
  innerRadius: 4.8,
  outerRadius: 19.2,
  axisAngle: 0.68,
  ticks: [
    { year: 2020.0, label: '2020', isPrimary: true },
    { year: 2021.0, label: '2021' },
    { year: 2022.0, label: '2022' },
    { year: 2023.0, label: '2023' },
    { year: 2024.0, label: '2024' },
    { year: 2025.0, label: '2025' },
    { year: 2026.0, label: '2026' },
    { year: 2026.95, label: 'NOW', isPrimary: true },
  ],
};

// Visual presets ordered chronologically: earliest (innermost) -> most recent (outermost)
const experiencePlanetVisuals: Array<{
  orbitSpeed: number;
  orbitTilt: number;
  initialAngle: number;
  radius: number;
  style: PlanetArtStyle;
  colorA: string;
  colorB: string;
  atmosphereColor: string;
  hasRings?: boolean;
  ringColor?: string;
  hasMoon?: boolean;
  tags: string[];
}> = [
  {
    orbitSpeed: 0.25,
    orbitTilt: -0.012,
    initialAngle: 2.15,
    radius: 0.62,
    style: 'contour',
    colorA: '#d1a3ff',
    colorB: '#4f22a8',
    atmosphereColor: '#ead1ff',
    tags: ['Internship', 'Databases', 'Security'],
  },
  {
    orbitSpeed: 0.19,
    orbitTilt: 0.012,
    initialAngle: 4.15,
    radius: 0.58,
    style: 'crystal',
    colorA: '#4ff5d0',
    colorB: '#126e7d',
    atmosphereColor: '#a2ffea',
    tags: ['Internship', 'DevOps', 'Automation'],
  },
  {
    orbitSpeed: 0.14,
    orbitTilt: -0.014,
    initialAngle: 5.5,
    radius: 0.86,
    style: 'swirl',
    colorA: '#ffb86c',
    colorB: '#b9386b',
    atmosphereColor: '#ffe0a3',
    hasRings: true,
    ringColor: '#ffd48a',
    tags: ['DevOps', 'Cloud Systems', 'Software Engineering'],
  },
  {
    orbitSpeed: 0.10,
    orbitTilt: 0.012,
    initialAngle: 1.75,
    radius: 0.78,
    style: 'astrolabe',
    colorA: '#5ce1ff',
    colorB: '#233b9c',
    atmosphereColor: '#9ef0ff',
    hasMoon: true,
    tags: ['Current Role', 'Backend Infrastructure', 'Vector DBs'],
  },
];

// Sort experiences strictly earliest (inside) -> most recent (outside)
const sortedExperiences = [...experiences].sort((a, b) => {
  const startA = a.startDate ?? 2020;
  const startB = b.startDate ?? 2020;
  return startA - startB;
});

const experiencePlanets: PlanetItemDefinition[] = sortedExperiences.map((exp, i) => {
  const vis = experiencePlanetVisuals[i % experiencePlanetVisuals.length]!;
  const sameCompanyCount = experiences.filter((e) => e.company === exp.company).length;
  const label =
    sameCompanyCount > 1 && exp.title.toLowerCase().includes('intern')
      ? `${exp.company} (Intern)`
      : exp.company;

  const isCurrent = exp.date.toLowerCase().includes('current');
  const startDate = exp.startDate ?? 2020.5;
  const endDate = isCurrent ? 2026.95 : (exp.endDate ?? startDate + 0.5);

  const bandInnerRadius = yearToRadius(startDate, EXPERIENCE_TIMELINE);
  const bandOuterRadius = yearToRadius(endDate, EXPERIENCE_TIMELINE);
  const orbitRadius = (bandInnerRadius + bandOuterRadius) * 0.5;

  return {
    id: `exp-${i}`,
    name: label,
    subtitle: exp.title,
    date: exp.date,
    startDate,
    endDate,
    description:
      exp.details && exp.details[0] && exp.details[0] !== 'placeholder'
        ? exp.details.join(' · ')
        : `Placeholder details for ${exp.title} at ${exp.company}.`,
    tags: vis.tags,
    link: exp.link,
    isPlaceholder: true,
    orbitRadius,
    bandInnerRadius,
    bandOuterRadius,
    orbitSpeed: vis.orbitSpeed,
    orbitTilt: vis.orbitTilt,
    initialAngle: vis.initialAngle,
    radius: vis.radius,
    style: vis.style,
    colorA: vis.colorA,
    colorB: vis.colorB,
    atmosphereColor: vis.atmosphereColor,
    hasRings: vis.hasRings,
    ringColor: vis.ringColor,
    hasMoon: vis.hasMoon,
  };
});

// --- Projects Timeline (2022 inside -> 2026 / NOW outside) ---
const PROJECTS_TIMELINE: TimelineConfig = {
  newestYear: 2027.0,
  oldestYear: 2021.5,
  innerRadius: 4.8,
  outerRadius: 18.6,
  axisAngle: 0.68,
  ticks: [
    { year: 2022.0, label: '2022', isPrimary: true },
    { year: 2023.0, label: '2023' },
    { year: 2024.0, label: '2024' },
    { year: 2025.0, label: '2025' },
    { year: 2026.0, label: '2026' },
    { year: 2026.95, label: 'NOW', isPrimary: true },
  ],
};

// --- Education Timeline (2018 inside -> 2022 outside) ---
const EDUCATION_TIMELINE: TimelineConfig = {
  newestYear: 2022.2,
  oldestYear: 2018.3,
  innerRadius: 5.0,
  outerRadius: 18.4,
  axisAngle: 0.68,
  ticks: [
    { year: 2018.5, label: '2018', isPrimary: true },
    { year: 2019.0, label: '2019' },
    { year: 2020.0, label: '2020' },
    { year: 2021.0, label: '2021' },
    { year: 2022.0, label: '2022', isPrimary: true },
  ],
};

const ritEdu = education[0];

export const CATEGORY_SYSTEMS: CategorySystemDefinition[] = [
  {
    id: 'experience',
    name: 'Experience',
    tagline: 'Career Timeline · 2020 → Present',
    armType: 'primary',
    armIndex: 0,
    galaxyRadius: 5.5,
    angleOffset: 0.04,
    heightOffset: 0.08,
    starColor: '#ffd27d',
    sunCoreColor: '#fffbe6',
    sunMidColor: '#ffbf47',
    sunEdgeColor: '#f2571b',
    timeline: EXPERIENCE_TIMELINE,
    planets: experiencePlanets,
  },
  {
    id: 'projects',
    name: 'Projects',
    tagline: 'Builds Timeline · 2022 → 2026',
    armType: 'primary',
    armIndex: 1,
    galaxyRadius: 7.0,
    angleOffset: -0.05,
    heightOffset: -0.06,
    starColor: '#76d4ff',
    sunCoreColor: '#f0fbff',
    sunMidColor: '#5ec8ff',
    sunEdgeColor: '#1f5eff',
    timeline: PROJECTS_TIMELINE,
    planets: [
      {
        id: 'proj-engine',
        name: 'Game Engine',
        subtitle: 'Custom C++ / OpenGL',
        date: '2022 – 2023',
        startDate: 2022.0,
        endDate: 2023.1,
        description:
          'Placeholder planet for custom real-time graphics rendering experiments and physics tooling.',
        tags: ['C++', 'OpenGL', 'Shaders'],
        isPlaceholder: true,
        bandInnerRadius: yearToRadius(2022.0, PROJECTS_TIMELINE),
        bandOuterRadius: yearToRadius(2023.1, PROJECTS_TIMELINE),
        orbitRadius:
          (yearToRadius(2022.0, PROJECTS_TIMELINE) + yearToRadius(2023.1, PROJECTS_TIMELINE)) * 0.5,
        orbitSpeed: 0.25,
        orbitTilt: 0.012,
        initialAngle: 2.35,
        radius: 0.62,
        style: 'contour',
        colorA: '#ff9e64',
        colorB: '#a62666',
        atmosphereColor: '#ffd1a8',
      },
      {
        id: 'proj-vector',
        name: 'Vector Engine',
        subtitle: 'Distributed Retrieval Lab',
        date: '2024 – 2025',
        startDate: 2024.0,
        endDate: 2025.4,
        description:
          'Placeholder planet for high-throughput vector indexing, similarity search, and microservice benchmarks.',
        tags: ['Vector DBs', 'C#', 'Distributed'],
        isPlaceholder: true,
        bandInnerRadius: yearToRadius(2024.0, PROJECTS_TIMELINE),
        bandOuterRadius: yearToRadius(2025.4, PROJECTS_TIMELINE),
        orbitRadius:
          (yearToRadius(2024.0, PROJECTS_TIMELINE) + yearToRadius(2025.4, PROJECTS_TIMELINE)) * 0.5,
        orbitSpeed: 0.165,
        orbitTilt: -0.014,
        initialAngle: 4.3,
        radius: 0.86,
        style: 'crystal',
        colorA: '#4ff5c8',
        colorB: '#125e78',
        atmosphereColor: '#9effe4',
        hasRings: true,
        ringColor: '#8cf7dc',
      },
      {
        id: 'proj-cosmos',
        name: 'Galaxy Portfolio',
        subtitle: 'Interactive WebGL Cosmos',
        date: '2026',
        startDate: 2026.0,
        endDate: 2026.95,
        description:
          'Placeholder planet for the procedural Three.js / GLSL galaxy simulation and solar system navigation.',
        tags: ['Three.js', 'GLSL', 'Vue 3'],
        isPlaceholder: true,
        bandInnerRadius: yearToRadius(2026.0, PROJECTS_TIMELINE),
        bandOuterRadius: yearToRadius(2026.95, PROJECTS_TIMELINE),
        orbitRadius:
          (yearToRadius(2026.0, PROJECTS_TIMELINE) + yearToRadius(2026.95, PROJECTS_TIMELINE)) * 0.5,
        orbitSpeed: 0.11,
        orbitTilt: 0.012,
        initialAngle: 5.55,
        radius: 0.74,
        style: 'astrolabe',
        colorA: '#5ce1ff',
        colorB: '#28329e',
        atmosphereColor: '#a8f2ff',
        hasMoon: true,
      },
    ],
  },
  {
    id: 'education',
    name: 'Education',
    tagline: 'Academic Timeline · 2018 → 2021',
    armType: 'spur',
    armIndex: 0,
    galaxyRadius: 7.4,
    angleOffset: 0.1,
    heightOffset: 0.09,
    starColor: '#cda4ff',
    sunCoreColor: '#faf5ff',
    sunMidColor: '#c084fc',
    sunEdgeColor: '#6d28d9',
    timeline: EDUCATION_TIMELINE,
    planets: [
      {
        id: 'edu-rit',
        name: 'RIT',
        subtitle: ritEdu?.title ?? 'B.S. in Computer Science',
        date: ritEdu?.date ?? 'Aug. 2018 - Dec. 2021',
        startDate: 2018.66,
        endDate: 2021.92,
        description:
          'Rochester Institute of Technology — B.S. in Computer Science with a Minor in Mathematics (GPA 3.90).',
        tags: ['Computer Science', 'GPA 3.90', 'RIT'],
        isPlaceholder: true,
        bandInnerRadius: yearToRadius(2018.66, EDUCATION_TIMELINE),
        bandOuterRadius: yearToRadius(2021.92, EDUCATION_TIMELINE),
        orbitRadius: yearToRadius(2018.95, EDUCATION_TIMELINE),
        orbitSpeed: 0.24,
        orbitTilt: -0.012,
        initialAngle: 2.35,
        radius: 0.86,
        style: 'swirl',
        colorA: '#ffbe6b',
        colorB: '#b53b6e',
        atmosphereColor: '#ffe2ad',
        hasRings: true,
        ringColor: '#ffdca3',
      },
      {
        id: 'edu-math',
        name: 'Mathematics',
        subtitle: 'Minor in Mathematics',
        date: '2019 – 2021',
        startDate: 2019.65,
        endDate: 2020.85,
        description:
          'Placeholder planet for mathematical foundations: linear algebra, probability, discrete math, and numerical methods.',
        tags: ['Linear Algebra', 'Probability', 'Discrete Math'],
        isPlaceholder: true,
        bandInnerRadius: yearToRadius(2019.65, EDUCATION_TIMELINE),
        bandOuterRadius: yearToRadius(2020.85, EDUCATION_TIMELINE),
        orbitRadius:
          (yearToRadius(2019.65, EDUCATION_TIMELINE) + yearToRadius(2020.85, EDUCATION_TIMELINE)) *
          0.5,
        orbitSpeed: 0.16,
        orbitTilt: 0.014,
        initialAngle: 4.2,
        radius: 0.66,
        style: 'crystal',
        colorA: '#d2a6ff',
        colorB: '#4f249e',
        atmosphereColor: '#ebd4ff',
        hasMoon: true,
      },
      {
        id: 'edu-coursework',
        name: 'Systems & Theory',
        subtitle: 'Upper-Division CS Coursework',
        date: '2020 – 2021',
        startDate: 2020.7,
        endDate: 2021.92,
        description:
          'Placeholder planet for distributed systems, algorithms, operating systems, and software architecture coursework.',
        tags: ['Algorithms', 'Distributed Systems', 'OS'],
        isPlaceholder: true,
        bandInnerRadius: yearToRadius(2020.7, EDUCATION_TIMELINE),
        bandOuterRadius: yearToRadius(2021.92, EDUCATION_TIMELINE),
        orbitRadius:
          (yearToRadius(2020.7, EDUCATION_TIMELINE) + yearToRadius(2021.92, EDUCATION_TIMELINE)) *
          0.5,
        orbitSpeed: 0.115,
        orbitTilt: -0.012,
        initialAngle: 5.5,
        radius: 0.62,
        style: 'astrolabe',
        colorA: '#6bb8ff',
        colorB: '#25399c',
        atmosphereColor: '#b3dbff',
      },
    ],
  },
  {
    id: 'contact',
    name: 'Contact',
    tagline: 'Signals & Social Links',
    armType: 'spur',
    armIndex: 1,
    galaxyRadius: 8.6,
    angleOffset: -0.08,
    heightOffset: -0.07,
    starColor: '#ff85b3',
    sunCoreColor: '#fff1f5',
    sunMidColor: '#ff6ba3',
    sunEdgeColor: '#be185d',
    planets: [
      {
        id: 'contact-github',
        name: 'GitHub',
        subtitle: 'Code & Repositories',
        description: 'Placeholder beacon for open-source code, experiments, and repositories.',
        tags: ['Takatsuka-Mark', 'Open Source'],
        link: 'https://github.com/Takatsuka-Mark',
        isPlaceholder: true,
        orbitRadius: 5.8,
        orbitSpeed: 0.25,
        orbitTilt: 0.02,
        initialAngle: 1.4,
        radius: 0.66,
        style: 'crystal',
        colorA: '#d7e3ff',
        colorB: '#3d4c85',
        atmosphereColor: '#eef4ff',
      },
      {
        id: 'contact-linkedin',
        name: 'LinkedIn',
        subtitle: 'Professional Network',
        description: 'Placeholder beacon for connecting professionally and career updates.',
        tags: ['Network', 'Profile'],
        link: 'https://www.linkedin.com/in/mark-takatsuka',
        isPlaceholder: true,
        orbitRadius: 10.2,
        orbitSpeed: 0.17,
        orbitTilt: -0.02,
        initialAngle: 3.4,
        radius: 0.72,
        style: 'astrolabe',
        colorA: '#5cb8ff',
        colorB: '#253599',
        atmosphereColor: '#a8dbff',
        hasMoon: true,
      },
      {
        id: 'contact-email',
        name: 'Email',
        subtitle: 'Direct Transmission',
        description: 'Placeholder beacon for reaching out directly for collaborations or a quick hello.',
        tags: ['Direct Message', 'Collaborate'],
        link: 'mailto:takatsuka.mark@gmail.com',
        isPlaceholder: true,
        orbitRadius: 14.6,
        orbitSpeed: 0.12,
        orbitTilt: 0.02,
        initialAngle: 5.1,
        radius: 0.62,
        style: 'contour',
        colorA: '#ff82b8',
        colorB: '#851e6e',
        atmosphereColor: '#ffc2dc',
        hasRings: true,
        ringColor: '#ffb3d6',
      },
    ],
  },
];
