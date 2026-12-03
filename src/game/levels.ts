import { Save } from './save';
import { LEVEL_NAMES, LevelDef, PalKey, PlatformDef, U, rng32 } from './types';

function clearOfNeighbors(
  plats: PlatformDef[],
  x: number,
  y: number,
  clearance: number
): { x: number; y: number } {
  let nx = x;
  let ny = y;
  for (let pass = 0; pass < 3; pass++) {
    for (const p of plats) {
      const pr =
        p.spin360
          ? (p.w || 220) * 0.56
          : p.s === 'rect'
            ? Math.max(p.w || 100, p.h || 40) * 0.56
            : (p.r || p.w || 80) * 0.64;
      const dx = nx - p.x;
      const dy = ny - p.y;
      const d = Math.hypot(dx, dy);
      const minD = pr + clearance;
      if (d < minD) {
        if (d < 1) {
          ny -= minD;
        } else {
          const push = minD - d;
          nx += (dx / d) * push * 0.65;
          ny += (dy / d) * push * 0.65;
        }
      }
    }
  }
  return { x: U.clamp(nx, -380, 2350), y: U.clamp(ny, -1080, 560) };
}

function makeShape(
  s: PlatformDef['s'],
  x: number,
  y: number,
  c: PalKey,
  opt: Partial<PlatformDef> = {}
): PlatformDef {
  if (s === 'rect') {
    return { s: 'rect', x, y, w: opt.w ?? 128, h: opt.h ?? 34, c, ...opt };
  }
  if (s === 'square') {
    return { s: 'square', x, y, w: opt.w ?? 92, h: opt.h ?? 92, c, ...opt };
  }
  if (s === 'dia') {
    return { s: 'dia', x, y, w: opt.w ?? 108, h: opt.h ?? 78, c, ...opt };
  }
  if (s === 'tri') {
    return { s: 'tri', x, y, w: opt.w ?? 104, h: opt.h ?? 82, c, ...opt };
  }
  if (s === 'hex') {
    return { s: 'hex', x, y, r: opt.r ?? 46, c, ...opt };
  }
  if (s === 'pent') {
    return { s: 'pent', x, y, r: opt.r ?? 46, c, ...opt };
  }
  return { s: 'ball', x, y, r: opt.r ?? 44, c, ...opt };
}

function buildLevel(i: number): LevelDef {
  const R = rng32(i * 99991 + 17);
  const world = Math.floor(i / 10);
  const helper = i % 5 === 4;

  const themes: PalKey[][] = [
    ['cyan', 'blue', 'purple', 'pink'],
    ['cyan', 'magenta', 'lime'],
    ['pink', 'cyan', 'purple', 'yellow'],
    ['lime', 'purple', 'cyan', 'red'],
    ['yellow', 'pink', 'cyan'],
    ['gold', 'cyan', 'magenta', 'lime'],
  ];
  const theme = themes[world] || themes[0];
  const colAt = (idx: number): PalKey => theme[idx % theme.length];

  const plats: PlatformDef[] = [
    { s: 'rect', x: 0, y: 0, w: 196, h: 32, start: true, c: colAt(0) },
  ];
  let cx = 0;
  let cy = 0;

  const pushPlat = (p: PlatformDef, clearance = 64) => {
    const pos = clearOfNeighbors(plats, p.x, p.y, clearance);
    p.x = pos.x;
    p.y = pos.y;
    plats.push(p);
    cx = p.x;
    cy = p.y;
  };

  const shapesPool: PlatformDef['s'][] = ['rect', 'square', 'dia', 'pent', 'hex', 'tri', 'ball'];

  // =========================================================================
  // LEG 1 (6 blocks total including Start): Organic Staggered Ascent (UP)
  // =========================================================================
  let leg1Side = i % 2 === 0 ? 1 : -1;
  for (let k = 1; k <= 5; k++) {
    leg1Side = R() < 0.7 ? -leg1Side : leg1Side;
    const dx = leg1Side * (115 + R() * 85);
    const dy = -(106 + R() * 24);
    const nx = U.clamp(cx + dx, -220, 220);
    const ny = cy + dy;
    const s = k === 1 ? 'rect' : shapesPool[Math.floor(R() * shapesPool.length)];
    const opt: Partial<PlatformDef> = {};
    if (!helper && i >= 2 && k === 3 && s === 'rect') {
      opt.rotW = (R() < 0.5 ? 1 : -1) * 0.65;
    }
    if (!helper && i >= 1 && k === 4) {
      opt.bounce = true;
    }
    pushPlat(makeShape(s, nx, ny, colAt(k), opt), 62);
  }

  // =========================================================================
  // LEG 2 (9 blocks): Rightward Corridor Across the Top (RIGHT)
  // =========================================================================
  let leg2StarPos = { x: cx + 650, y: cy - 75 };
  for (let k = 0; k < 9; k++) {
    const isBeam1 = k === 4;
    const isRocket = k === 6;
    const stepX = isBeam1 ? 235 : k === 5 ? 235 : k === 7 ? 245 : 178 + R() * 32;
    const stepY = (R() - 0.5) * 56;
    const nx = cx + stepX;
    const ny = U.clamp(cy + stepY, -780, -450);

    if (isBeam1) {
      pushPlat(
        {
          s: 'rect',
          x: nx,
          y: ny,
          w: 226,
          h: 24,
          rot: 0,
          spin360: true,
          c: colAt(3),
        },
        130
      );
      continue;
    }

    if (isRocket) {
      pushPlat(
        makeShape('rect', nx, ny, 'yellow', {
          w: 118,
          h: 36,
          arrow: [1, -0.08],
        }),
        68
      );
      leg2StarPos = { x: nx + 135, y: ny - 48 };
      continue;
    }

    const s = shapesPool[(k + i) % shapesPool.length];
    const opt: Partial<PlatformDef> = {};
    if (!helper && i >= 1 && k === 2) {
      opt.split4 = true;
    }
    if (!helper && i >= 2 && k === 8 && s === 'rect') {
      opt.mv = { ax: 0, ay: 38, per: 2.6, ph: 0.7 };
    }
    if (helper && k === 7) {
      opt.magnet = true;
    }
    pushPlat(makeShape(s, nx, ny, colAt(k + 1), opt), 64);
  }

  // =========================================================================
  // LEG 3 (8 blocks): Right Flank Descent (DOWN)
  // =========================================================================
  const rightSpineX = cx;
  let leg3StarPos = { x: rightSpineX + 95, y: cy + 320 };
  for (let k = 0; k < 8; k++) {
    const isBeam2 = k === 4;
    const zig = k % 2 === 0 ? 1 : -1;
    const dx = isBeam2 ? 0 : zig * (70 + R() * 55);
    const dy = isBeam2 ? 128 : k === 5 ? 132 : 98 + R() * 24;
    const nx = U.clamp(rightSpineX + dx, rightSpineX - 140, rightSpineX + 150);
    const ny = cy + dy;

    if (isBeam2) {
      pushPlat(
        {
          s: 'rect',
          x: nx,
          y: ny,
          w: 230,
          h: 24,
          rot: 0,
          spin360: true,
          c: colAt(2),
        },
        130
      );
      leg3StarPos = { x: nx - 105, y: ny - 70 };
      continue;
    }

    const s = shapesPool[(k + i + 2) % shapesPool.length];
    const opt: Partial<PlatformDef> = {};
    if (!helper && i >= 2 && k === 2) {
      opt.pulse = true;
    }
    if (!helper && i >= 3 && k === 6 && s === 'rect') {
      opt.mv = { ax: 48, ay: 0, per: 2.8, ph: 1.3 };
    }
    if (!helper && world >= 2 && k === 3 && R() < 0.55) {
      opt.fuse = 1.2;
      opt.vanish = false;
    }
    pushPlat(makeShape(s, nx, ny, colAt(k + 2), opt), 64);
  }

  // =========================================================================
  // LEG 4 (7 blocks): Bottom Return Loop Back Toward Start (LEFT)
  // =========================================================================
  const leg4StartIdx = plats.length;
  let leg4StarPos = { x: cx - 560, y: cy - 68 };
  const targetEndX = 290;
  const spanX = Math.max(1150, cx - targetEndX);
  const stepLeft = spanX / 7;

  for (let k = 0; k < 7; k++) {
    const isRocketBack = k === 2;
    const isFinal = k === 6;
    const nx = cx - stepLeft * (isRocketBack ? 0.95 : 1.0);
    const waveY = Math.sin((k / 6) * Math.PI) * -55;
    const ny = isFinal ? 130 : U.clamp(cy + waveY * 0.3 + (R() - 0.5) * 44, 95, 340);

    if (isRocketBack) {
      pushPlat(
        makeShape('rect', nx, ny, 'magenta', {
          w: 118,
          h: 36,
          arrow: [-1, -0.09],
        }),
        68
      );
      leg4StarPos = { x: nx - 130, y: ny - 54 };
      continue;
    }

    if (isFinal) {
      pushPlat(
        makeShape('pent', nx, ny, 'gold', {
          r: 50,
          magnet: helper || i % 3 === 0,
        }),
        72
      );
      continue;
    }

    const s = shapesPool[(k + i + 4) % shapesPool.length];
    const opt: Partial<PlatformDef> = {};
    if (!helper && i >= 1 && k === 4) {
      opt.split4 = true;
    }
    if (!helper && i >= 2 && k === 5) {
      opt.bounce = true;
    }
    pushPlat(makeShape(s, nx, ny, colAt(k + 3), opt), 64);
  }

  // Optional warp tunnel shortcut linking Leg 2 to Leg 4 on mid/higher levels
  if (i >= 3 && leg4StartIdx + 1 < plats.length - 1) {
    const wA = 7;
    const wB = leg4StartIdx + 1;
    if (plats[wA] && plats[wB] && !plats[wA].arrow && !plats[wB].arrow && !plats[wA].spin360 && !plats[wB].spin360) {
      plats[wA].warpId = 1;
      plats[wB].warpId = 1;
      plats[wA].c = 'magenta';
      plats[wB].c = 'cyan';
    }
  }

  const stars = [leg2StarPos, leg3StarPos, leg4StarPos];

  return {
    name: LEVEL_NAMES[i] || `LEVEL ${i + 1}`,
    theme,
    plats,
    stars,
    world,
    helper,
  };
}

export const Levels = {
  count: 60,
  build: buildLevel,
  open(i: number) {
    return i < Save.data.unlocked && (i < 20 || Save.totalStars() >= 50);
  },
};
