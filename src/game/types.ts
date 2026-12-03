export const TAU = Math.PI * 2;

export const U = {
  clamp: (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v),
  lerp: (a: number, b: number, t: number) => a + (b - a) * t,
  rand: (a: number, b: number) => a + Math.random() * (b - a),
  damp: (a: number, b: number, r: number, dt: number) => a + (b - a) * (1 - Math.exp(-r * dt)),
  angNorm(a: number) {
    while (a > Math.PI) a -= TAU;
    while (a < -Math.PI) a += TAU;
    return a;
  },
  angDamp(a: number, b: number, r: number, dt: number) {
    return a + U.angNorm(b - a) * (1 - Math.exp(-r * dt));
  },
  rgba(hex: string, al: number) {
    if (hex.startsWith('rgb')) {
      const m = hex.match(/\d+/g);
      if (m && m.length >= 3) return `rgba(${m[0]},${m[1]},${m[2]},${al})`;
    }
    const clean = hex.startsWith('#') ? hex.slice(1) : hex;
    const n = parseInt(clean, 16);
    if (Number.isNaN(n)) return `rgba(255,255,255,${al})`;
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${al})`;
  },
  mix(h1: string, h2: string, t: number) {
    const a = parseInt(h1.slice(1), 16);
    const b = parseInt(h2.slice(1), 16);
    return `rgb(${Math.round(U.lerp((a >> 16) & 255, (b >> 16) & 255, t))},${Math.round(
      U.lerp((a >> 8) & 255, (b >> 8) & 255, t)
    )},${Math.round(U.lerp(a & 255, b & 255, t))})`;
  },
  hexRgb(hex: string) {
    const n = parseInt(hex.slice(1), 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  },
  pick<T>(a: T[]): T {
    return a[Math.floor(Math.random() * a.length)];
  },
  mod(a: number, n: number) {
    return ((a % n) + n) % n;
  },
};

export function rng32(seed: number) {
  let a = seed;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const PAL = {
  blue: '#2e6bff',
  cyan: '#19e3ff',
  pink: '#ff2ea6',
  purple: '#a24bff',
  magenta: '#ff3df0',
  lime: '#a8ff3e',
  yellow: '#ffd23e',
  red: '#ff3355',
  white: '#f4f7ff',
  gold: '#ffd94a',
  teal: '#23f0c7',
  orange: '#ff8a2a',
} as const;

export type PalKey = keyof typeof PAL;

export const CFG = {
  PG: 1050,
  JVX: 325,
  JVY: 670,
  SPIN: 7.4,
  R: 16,
  MAX_FALL: 1320,
  STEP: 1 / 120,
  GLIDE: 0.85,
  AGLIDE: 0.8,
  BLOCK_VMAX: 640,
  HIT_K: 0.25,
  HIT_K2: 0.17,
  REST_V: 1.2,
  REST_A: 0.03,
  STAR_MAG: 172,
  MAG_R: 565,
  MAG_T: 2.9,
  PREP: 0.085,
  BASE_VH: 405,
  MAX_VH: 3600,
};

export interface SkinDef {
  id: string;
  name: string;
  need: number;
  base?: string;
  cape?: string;
  acc?: string;
  accCol?: string;
  hair?: string;
  eyes?: boolean;
  tail?: boolean;
  kat?: 'back' | 'waist';
  scarf?: string;
}

export const SKINS_LIST: SkinDef[] = [
  { id: 'classic', name: 'CLASSIC', need: 0 },
  { id: 'cyan', name: 'CYAN', need: 0, base: '#19e3ff' },
  { id: 'cape', name: 'HERO', need: 6, cape: '#ff2ea6' },
  { id: 'shadow', name: 'SHADOW', need: 8, base: '#dfe3f1', acc: 'ninja2', kat: 'back', scarf: '#16161f' },
  { id: 'shades', name: 'COOL', need: 10, acc: 'shades' },
  { id: 'cap', name: 'CAP', need: 14, acc: 'cap', accCol: '#19e3ff' },
  { id: 'kitsune', name: 'KITSUNE', need: 16, base: '#eceff9', acc: 'kitsune', eyes: true, tail: true },
  { id: 'devil', name: 'DEVIL', need: 18, acc: 'devil' },
  { id: 'angel', name: 'ANGEL', need: 22, acc: 'angel' },
  { id: 'ronin', name: 'RONIN', need: 24, base: '#c9cee0', acc: 'kasa', eyes: true, kat: 'waist' },
  { id: 'bunny', name: 'BUNNY', need: 26, acc: 'bunny' },
  { id: 'tophat', name: 'GENT', need: 30, acc: 'tophat' },
  { id: 'kunoichi', name: 'KUNOICHI', need: 32, base: '#e8ebf6', acc: 'pony', eyes: true, kat: 'back', scarf: '#8a90a8' },
  { id: 'punk', name: 'PUNK', need: 34, acc: 'spiky', hair: '#a8ff3e' },
  { id: 'ninja', name: 'NINJA', need: 38, acc: 'ninja' },
  { id: 'anime', name: 'ANIME', need: 40, base: '#f4f6ff', acc: 'anime', eyes: true },
  { id: 'gold', name: 'GOLD', need: 42, base: '#ffd23e' },
  { id: 'crown', name: 'ROYAL', need: 48, acc: 'crown' },
  { id: 'samurai', name: 'SAMURAI', need: 50, base: '#d3d8ea', acc: 'topknot', eyes: true, kat: 'waist' },
  { id: 'phones', name: 'DJ', need: 54, acc: 'phones' },
  { id: 'oni', name: 'ONI', need: 58, base: '#b9bfd4', acc: 'oni', kat: 'back' },
  { id: 'flower', name: 'BLOOM', need: 60, acc: 'flower' },
  { id: 'mohawk', name: 'REBEL', need: 66, acc: 'mohawk', hair: '#ff2ea6' },
  { id: 'assassin', name: 'ASSASSIN', need: 68, base: '#aeb5cc', acc: 'hood', kat: 'back', scarf: '#16161f' },
  { id: 'visor', name: 'ROBO', need: 72, acc: 'visor' },
  { id: 'flame', name: 'BLAZE', need: 80, acc: 'flame', hair: '#ff8a2a' },
  { id: 'ice', name: 'FROST', need: 88, base: '#bfefff', acc: 'ice', hair: '#bfefff' },
];

export type TrailKey = 'classic' | 'prism' | 'stardust' | 'plasma' | 'blaze';

export interface TrailDef {
  id: TrailKey;
  name: string;
  need: number;
  colors: string[];
  desc: string;
}

export const TRAILS_LIST: TrailDef[] = [
  { id: 'classic', name: 'PURE NEON', need: 0, colors: ['#23f0c7', '#19e3ff'], desc: 'Clean skin-synced neon glow' },
  { id: 'prism', name: 'PRISM CYBER', need: 6, colors: ['#19e3ff', '#ff2ea6', '#a24bff'], desc: 'Tri-tone electric spectrum ribbon' },
  { id: 'stardust', name: 'STARDUST', need: 12, colors: ['#ffd94a', '#ffffff', '#23f0c7'], desc: 'Glittering cosmic star motes' },
  { id: 'plasma', name: 'PLASMA RING', need: 20, colors: ['#23f0c7', '#19e3ff', '#ffffff'], desc: 'Ionized energy pulse rings' },
  { id: 'blaze', name: 'SOLAR BLAZE', need: 30, colors: ['#ff8a2a', '#ffd94a', '#ff3355'], desc: 'Radiant ember comet stream' },
];

export const WORLDS = ['DAWN', 'MOTION', 'ORBIT', 'HAZARD', 'ROCKET', 'BEYOND'];

export const LEVEL_NAMES = [
  'FIRST LIGHT',
  'LONG REACH',
  'TRIANGLE WAY',
  'DIAMOND STEPS',
  'MAGNET DAWN',
  'SIDE TO SIDE',
  'ELEVATOR',
  'SPIN CYCLE',
  'CAROUSEL',
  'MAGNET ORBIT',
  'THIN ICE',
  'BOOM BOX',
  'SPIKE GARDEN',
  'HOT FLOOR',
  'MAGNET RELIEF',
  'FADING BRIDGE',
  'NEEDLE THREAD',
  'CROSSFIRE',
  'GAUNTLET',
  'MAGNET SUMMIT',
  'STAR GATE',
  'ORBITAL',
  'BLINK',
  'CROSS STORM',
  'MAGNET STORM',
  'ICE SPIKES',
  'GYRO',
  'SKY BRIDGE',
  'FINAL RUN',
  'MAGNET ASCENT',
  'BOOSTER',
  'ARROW RAIN',
  'THRUST',
  'SIDE BURN',
  'MAGNET FIELD',
  'IGNITION',
  'AFTERBURN',
  'SLINGSHOT',
  'METEOR',
  'MAGNET VELOCITY',
  'SHATTER',
  'PRISM',
  'CASCADE',
  'FRACTURE',
  'MAGNET MOMENTUM',
  'COLLIDER',
  'GRAVITY WELL',
  'SUPERNOVA',
  'EVENT HORIZON',
  'MAGNET CORE',
  'NEON DAWN',
  'DEEP FIELD',
  'PULSAR',
  'QUASAR',
  'MAGNET NEBULA',
  'STARFALL',
  'ZENITH',
  'APEX',
  'INFINITY',
  'GLOWIX',
];

export interface SpikeSpec {
  e: number;
  a?: number;
  b?: number;
  n: number;
}

export interface MoveSpec {
  ax: number;
  ay: number;
  per: number;
  ph: number;
}

export interface PlatformDef {
  s: 'rect' | 'square' | 'tri' | 'dia' | 'ball' | 'pent' | 'hex';
  x: number;
  y: number;
  w?: number;
  h?: number;
  r?: number;
  rot?: number;
  c: PalKey;
  start?: boolean;
  magnet?: boolean;
  mv?: MoveSpec;
  rotW?: number;
  arrow?: [number, number];
  fuse?: number;
  vanish?: boolean;
  sp?: SpikeSpec[];
  split4?: boolean;
  spin360?: boolean;
  bounce?: boolean;
  pulse?: boolean;
  warpId?: number;
}

export interface LevelDef {
  name: string;
  theme: PalKey[];
  plats: PlatformDef[];
  stars: { x: number; y: number }[];
  world: number;
  helper: boolean;
}

export type GameState =
  | 'splash'
  | 'menu'
  | 'skins'
  | 'shop'
  | 'settings'
  | 'play'
  | 'paused'
  | 'win'
  | 'fail';

export interface WinSummary {
  idx: number;
  stars: number;
  lit: number;
  flips: number;
  score: number;
  newBest: boolean;
  gate: boolean;
}

export interface HudSnapshot {
  levelIdx: number;
  stars: number;
  lit: number;
  total: number;
}
