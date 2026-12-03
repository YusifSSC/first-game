import { PAL, SkinDef, TAU } from './types';

export const RIG = { TORSO: 17, HEAD: 5.6, UA: 9.5, FA: 9, TH: 12, SH: 11.5 };

export type PoseKey =
  | 'lean'
  | 'crouch'
  | 'uaL'
  | 'faL'
  | 'uaR'
  | 'faR'
  | 'thL'
  | 'shL'
  | 'thR'
  | 'shR'
  | 'headY';

export const PK: PoseKey[] = ['lean', 'crouch', 'uaL', 'faL', 'uaR', 'faR', 'thL', 'shL', 'thR', 'shR', 'headY'];

export type Pose = Record<PoseKey, number>;

export function pose(o: Partial<Pose>): Pose {
  const p = {} as Pose;
  for (const k of PK) p[k] = 0;
  return Object.assign(p, o);
}

export const POSES = {
  idle: (t = 0) => {
    const sw = Math.sin(t * 2.5);
    const br = Math.sin(t * 3.8);
    return pose({
      lean: sw * 0.06,
      crouch: br * 0.45,
      headY: br * 0.25,
      uaL: -0.32 + sw * 0.08,
      faL: -0.22 - sw * 0.05,
      uaR: 0.32 + sw * 0.08,
      faR: 0.22 - sw * 0.05,
      thL: -0.14 + sw * 0.03,
      shL: 0.08,
      thR: 0.14 - sw * 0.03,
      shR: -0.08,
    });
  },
  prep: () => pose({ crouch: 9, lean: 0.3, uaL: -1.1, faL: -0.55, uaR: -0.95, faR: -0.55, thL: 1.05, shL: -1.75, thR: -0.82, shR: 1.62 }),
  jump: () => pose({ lean: 0.16, uaL: -2.65, faL: -0.25, uaR: -2.45, faR: -0.35, thL: -0.45, shL: 0.3, thR: 0.42, shR: -0.65 }),
  air: (t = 0) => {
    const w = Math.sin(t * 10) * 0.14;
    return pose({
      lean: 0.38,
      crouch: 3,
      uaL: -2.1 + w,
      faL: -0.65,
      uaR: 2.1 - w,
      faR: 0.65,
      thL: 0.9,
      shL: -1.25,
      thR: -0.6,
      shR: 1.05,
    });
  },
  tuck: (t = 0) => {
    const p = Math.sin(t * 14) * 0.1;
    return pose({
      crouch: 11,
      lean: 0.4,
      uaL: 1.82 + p,
      faL: 2.0,
      uaR: 2.0 - p,
      faR: 2.0,
      thL: 1.62,
      shL: -2.68,
      thR: 1.8,
      shR: -2.68,
      headY: 2.4,
    });
  },
  fall: (t: number) => {
    const f = Math.sin(t * 9.5) * 0.28;
    return pose({
      lean: -0.1,
      uaL: -2.25 + f,
      faL: -0.55 + f * 0.3,
      uaR: 2.25 - f,
      faR: 0.55 - f * 0.3,
      thL: 0.62 + f * 0.55,
      shL: -0.42,
      thR: -0.56 - f * 0.55,
      shR: 0.45,
      headY: -0.5,
    });
  },
  land: () => pose({ crouch: 14, lean: 0.34, uaL: 0.98, faL: 0.55, uaR: 0.88, faR: 0.55, thL: 1.4, shL: -2.35, thR: -1.3, shR: 2.42 }),
  run: (p: number) =>
    pose({
      lean: 0.24,
      crouch: 2 + Math.abs(Math.sin(p)) * 1.8,
      thL: Math.sin(p) * 1.05,
      shL: -(1 + Math.cos(p)) * 0.85 - 0.15,
      thR: Math.sin(p + Math.PI) * 1.05,
      shR: -(1 + Math.cos(p + Math.PI)) * 0.85 - 0.15,
      uaL: Math.sin(p + Math.PI) * 0.9 - 0.15,
      faL: -0.75,
      uaR: Math.sin(p) * 0.9 - 0.15,
      faR: -0.75,
    }),
  slide: () => pose({ crouch: 12, lean: -0.48, uaL: -1.55, faL: -0.32, uaR: -1.35, faR: -0.32, thL: 1.48, shL: -0.36, thR: -1.28, shR: 2.35 }),
  swing: (t: number) =>
    pose({
      crouch: 11,
      lean: 0.24,
      uaR: 0.18 + Math.sin(t * 3) * 0.08,
      faR: 0.06,
      uaL: -2.42 + Math.sin(t * 2.5) * 0.16,
      faL: -0.42,
      thL: 1.25 + Math.sin(t * 2.5) * 0.12,
      shL: -2.1,
      thR: -1.15 - Math.sin(t * 2.5) * 0.12,
      shR: 2.2,
      headY: 0.2,
    }),
  win: (t: number) => {
    const hop = Math.abs(Math.sin(t * 7.5));
    return pose({
      crouch: (1 - hop) * 3.5,
      lean: Math.sin(t * 4) * 0.08,
      uaL: -2.9 + Math.sin(t * 8) * 0.36,
      faL: -0.25,
      uaR: 2.9 - Math.sin(t * 8 + 0.6) * 0.36,
      faR: 0.25,
      thL: -0.22 * hop,
      shL: 0.18 * hop,
      thR: 0.22 * hop,
      shR: -0.18 * hop,
      headY: -hop * 0.8,
    });
  },
  abyss: (t: number) => {
    const flail = Math.sin(t * 21);
    const kick = Math.cos(t * 18);
    return pose({
      lean: Math.sin(t * 14) * 0.24,
      crouch: 3 + Math.sin(t * 16) * 2.2,
      uaL: -2.42 + flail * 0.68,
      faL: -0.48 + kick * 0.48,
      uaR: 2.42 - flail * 0.68,
      faR: 0.48 - kick * 0.48,
      thL: 0.68 + kick * 0.54,
      shL: -0.58 + flail * 0.44,
      thR: -0.68 - kick * 0.54,
      shR: 0.58 - flail * 0.44,
      headY: -1.1 + Math.sin(t * 17) * 0.8,
    });
  },
};

export function rigJoints(P: Pose) {
  const c = P.crouch;
  const tl = RIG.TORSO * (1 - Math.min(0.45, c * 0.028));
  const hip = { x: 0, y: c };
  const neck = { x: Math.sin(P.lean) * 4, y: c - tl };
  const head = { x: Math.sin(P.lean) * 5.2, y: neck.y - 6 + P.headY };
  const seg = (o: { x: number; y: number }, a: number, l: number) => ({
    x: o.x + Math.sin(a) * l,
    y: o.y + Math.cos(a) * l,
  });
  const eL = seg(neck, P.uaL, RIG.UA);
  const hL = seg(eL, P.uaL + P.faL, RIG.FA);
  const eR = seg(neck, P.uaR, RIG.UA);
  const hR = seg(eR, P.uaR + P.faR, RIG.FA);
  const hipL = { x: -1.7, y: c };
  const hipR = { x: 1.7, y: c };
  const kL = seg(hipL, P.thL, RIG.TH);
  const fL = seg(kL, P.thL + P.shL, RIG.SH);
  const kR = seg(hipR, P.thR, RIG.TH);
  const fR = seg(kR, P.thR + P.shR, RIG.SH);
  return { hip, neck, head, eL, hL, eR, hR, kL, fL, kR, fR, hipL, hipR };
}

const INK = '#12121c';
const SIL = '#cfd4e6';
const PAPER = '#f2f4ff';

function katana(ctx: CanvasRenderingContext2D, px: number, py: number, tx: number, ty: number) {
  const dx = tx - px;
  const dy = ty - py;
  const l = Math.hypot(dx, dy) || 1;
  const ux = dx / l;
  const uy = dy / l;
  const gx = tx - ux * 6;
  const gy = ty - uy * 6;
  ctx.save();
  ctx.shadowBlur = 0;
  ctx.lineCap = 'butt';
  ctx.strokeStyle = SIL;
  ctx.lineWidth = 3.6;
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(gx, gy);
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(px + ux, py + uy);
  ctx.lineTo(gx, gy);
  ctx.stroke();
  ctx.strokeStyle = PAPER;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(gx, gy);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  for (let i = 1; i < 3; i++) {
    const k = i / 3;
    const cx = gx + (tx - gx) * k;
    const cy = gy + (ty - gy) * k;
    ctx.moveTo(cx - uy * 1.5, cy + ux * 1.5);
    ctx.lineTo(cx + uy * 1.5, cy - ux * 1.5);
  }
  ctx.stroke();
  ctx.strokeStyle = SIL;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(gx - uy * 2.7, gy + ux * 2.7);
  ctx.lineTo(gx + uy * 2.7, gy - ux * 2.7);
  ctx.stroke();
  ctx.restore();
}

function headClip(ctx: CanvasRenderingContext2D, hx: number, hy: number, fn: () => void) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(hx, hy, RIG.HEAD, 0, TAU);
  ctx.clip();
  fn();
  ctx.restore();
}

function inkShape(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = INK;
  ctx.strokeStyle = SIL;
  ctx.lineWidth = 0.8;
  ctx.lineJoin = 'round';
  ctx.fill();
  ctx.stroke();
}

export function drawRig(
  ctx: CanvasRenderingContext2D,
  skin: Partial<SkinDef>,
  P: Pose,
  col: string,
  t: number,
  glow?: number
) {
  const J = rigJoints(P);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (skin.cape) {
    ctx.fillStyle = skin.cape;
    ctx.globalAlpha = 0.88;
    ctx.beginPath();
    ctx.moveTo(J.neck.x - 1.6, J.neck.y);
    const w = Math.sin(t * 6) * 3 + 4;
    ctx.quadraticCurveTo(-11 - w, J.hip.y + 6, -8 - w, J.hip.y + 20);
    ctx.lineTo(-1.6, J.hip.y + 7);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  if (skin.acc === 'angel') {
    ctx.fillStyle = 'rgba(255,255,255,.92)';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(J.neck.x, J.neck.y + 2);
      ctx.quadraticCurveTo(J.neck.x + s * 13, J.neck.y - 8 + Math.sin(t * 10) * 3, J.neck.x + s * 17, J.neck.y + 4);
      ctx.quadraticCurveTo(J.neck.x + s * 9, J.neck.y + 6, J.neck.x, J.neck.y + 6);
      ctx.closePath();
      ctx.fill();
    }
  }

  ctx.shadowBlur = 0;

  if (skin.tail) {
    const w = Math.sin(t * 5) * 3;
    const hx0 = J.hip.x;
    const hy0 = J.hip.y;
    ctx.beginPath();
    ctx.moveTo(hx0 - 1.5, hy0 + 1);
    ctx.quadraticCurveTo(hx0 - 12, hy0 - 2 + w, hx0 - 17, hy0 - 12 + w);
    ctx.quadraticCurveTo(hx0 - 8, hy0 - 7 + w * 0.5, hx0 + 0.5, hy0 - 3);
    ctx.closePath();
    inkShape(ctx);
    ctx.fillStyle = PAPER;
    ctx.beginPath();
    ctx.moveTo(hx0 - 14.4, hy0 - 8.4 + w);
    ctx.lineTo(hx0 - 17, hy0 - 12 + w);
    ctx.lineTo(hx0 - 11.4, hy0 - 8.6 + w * 0.7);
    ctx.closePath();
    ctx.fill();
  }

  if (skin.kat === 'back') katana(ctx, J.hip.x - 7, J.hip.y + 9, J.neck.x + 8, J.neck.y - 4);

  if (skin.scarf) {
    const w = Math.sin(t * 7) * 2.2;
    const w2 = Math.sin(t * 7 + 1.3) * 2.6;
    const nx = J.neck.x;
    const ny = J.neck.y;
    ctx.beginPath();
    ctx.moveTo(nx - 1, ny + 0.5);
    ctx.quadraticCurveTo(nx - 9, ny - 1 + w, nx - 18, ny + 2 + w2);
    ctx.lineTo(nx - 17, ny + 6 + w2);
    ctx.quadraticCurveTo(nx - 8, ny + 3.8 + w, nx - 1, ny + 3.4);
    ctx.closePath();
    ctx.fillStyle = skin.scarf;
    ctx.strokeStyle = SIL;
    ctx.lineWidth = 0.8;
    ctx.fill();
    ctx.stroke();
  }

  ctx.strokeStyle = col;
  ctx.shadowColor = col;
  ctx.shadowBlur = glow === undefined ? 11 : glow;

  const limb = (a: { x: number; y: number }, b: { x: number; y: number }, c: { x: number; y: number }, w: number) => {
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(b.x, b.y, c.x, c.y);
    ctx.stroke();
  };

  limb(J.neck, J.eL, J.hL, 4.0);
  limb(J.neck, J.eR, J.hR, 4.0);
  limb(J.hipL, J.kL, J.fL, 4.4);
  limb(J.hipR, J.kR, J.fR, 4.4);

  ctx.lineWidth = 5.4;
  ctx.beginPath();
  ctx.moveTo(J.neck.x, J.neck.y);
  ctx.quadraticCurveTo(J.neck.x * 0.35, (J.neck.y + J.hip.y) / 2, J.hip.x, J.hip.y);
  ctx.stroke();

  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.arc(J.head.x, J.head.y, RIG.HEAD, 0, TAU);
  ctx.fill();
  ctx.shadowBlur = 0;

  if (glow === 0) return J;

  const a = skin.acc;
  const hc = skin.hair || col;
  const hx = J.head.x;
  const hy = J.head.y;

  if (skin.kat === 'waist') {
    const hx0 = J.hip.x;
    const hy0 = J.hip.y;
    ctx.save();
    ctx.lineCap = 'butt';
    ctx.strokeStyle = SIL;
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(hx0 - 4.6, hy0 - 0.6);
    ctx.lineTo(hx0 + 4.6, hy0 - 0.6);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(hx0 - 4.6, hy0 - 0.6);
    ctx.lineTo(hx0 + 4.6, hy0 - 0.6);
    ctx.stroke();
    ctx.restore();
    katana(ctx, hx0 - 11, hy0 + 6, hx0 + 9, hy0 - 3);
  }

  if (skin.eyes) {
    ctx.fillStyle = INK;
    for (const q of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(hx + q * 2.1, hy + 0.9, 0.95, 1.6, 0, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#fff';
    for (const q of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(hx + q * 2.1 - 0.3, hy + 0.2, 0.4, 0, TAU);
      ctx.fill();
    }
  }

  if (a === 'shades') {
    ctx.fillStyle = '#0a0a14';
    ctx.fillRect(hx - 4.4, hy - 1.6, 8.8, 3);
  } else if (a === 'cap') {
    ctx.fillStyle = skin.accCol || PAL.cyan;
    ctx.beginPath();
    ctx.arc(hx, hy - 1.2, 4.9, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(hx - 1, hy - 2.2, 7.8, 2);
  } else if (a === 'devil') {
    ctx.fillStyle = PAL.red;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(hx + s * 2.2, hy - 3.4);
      ctx.lineTo(hx + s * 4.8, hy - 8.8);
      ctx.lineTo(hx + s * 4.8, hy - 2.8);
      ctx.closePath();
      ctx.fill();
    }
  } else if (a === 'angel') {
    ctx.strokeStyle = PAL.gold;
    ctx.lineWidth = 1.8;
    ctx.shadowColor = PAL.gold;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.ellipse(hx, hy - 8.2, 4.3, 1.5, 0, 0, TAU);
    ctx.stroke();
    ctx.shadowBlur = 0;
  } else if (a === 'bunny') {
    ctx.fillStyle = '#e8e2ff';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(hx + s * 2.3, hy - 9.2, 1.9, 5.9, s * 0.25, 0, TAU);
      ctx.fill();
    }
  } else if (a === 'tophat') {
    ctx.fillStyle = '#181430';
    ctx.fillRect(hx - 5.4, hy - 4.9, 10.8, 2);
    ctx.fillRect(hx - 3.4, hy - 11.8, 6.8, 7);
    ctx.fillStyle = PAL.purple;
    ctx.fillRect(hx - 3.4, hy - 6.7, 6.8, 1.5);
  } else if (a === 'spiky') {
    ctx.fillStyle = hc;
    ctx.beginPath();
    for (let i = -2; i <= 2; i++) {
      ctx.moveTo(hx + i * 2 - 1.1, hy - 2.9);
      ctx.lineTo(hx + i * 2 - 0.4, hy - 9.4 + Math.abs(i) * 1.5);
      ctx.lineTo(hx + i * 2 + 1.1, hy - 2.9);
    }
    ctx.fill();
  } else if (a === 'mohawk') {
    ctx.fillStyle = hc;
    ctx.beginPath();
    ctx.moveTo(hx - 1.2, hy - 3.4);
    for (let i = 0; i < 5; i++) {
      ctx.lineTo(hx - 1.2 + i * 0.6, hy - 10.4 + Math.abs(i - 2) * 1.4);
      ctx.lineTo(hx - 1.2 + (i + 0.5) * 0.6, hy - 4.4);
    }
    ctx.lineTo(hx + 1.2, hy - 3.4);
    ctx.closePath();
    ctx.fill();
  } else if (a === 'flame') {
    ctx.fillStyle = hc;
    ctx.beginPath();
    for (let i = -2; i <= 2; i++) {
      ctx.moveTo(hx + i * 1.9 - 1, hy - 2.6);
      ctx.quadraticCurveTo(hx + i * 1.9 - 0.8, hy - 9.8 + Math.sin(t * 8 + i) * 2, hx + i * 1.9, hy - 10.8 + Math.abs(i) * 1.8);
      ctx.quadraticCurveTo(hx + i * 1.9 + 0.8, hy - 8, hx + i * 1.9 + 1, hy - 2.6);
    }
    ctx.fill();
  } else if (a === 'ice') {
    ctx.fillStyle = hc;
    ctx.beginPath();
    for (let i = -2; i <= 2; i++) {
      ctx.moveTo(hx + i * 2 - 0.9, hy - 2.9);
      ctx.lineTo(hx + i * 2, hy - 8.4 + Math.abs(i) * 1.2);
      ctx.lineTo(hx + i * 2 + 0.9, hy - 2.9);
    }
    ctx.fill();
  } else if (a === 'ninja') {
    ctx.fillStyle = '#20203a';
    ctx.fillRect(hx - 4.6, hy - 2.2, 9.2, 2.5);
    ctx.strokeStyle = PAL.pink;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(hx + 4.6, hy - 1.2);
    ctx.quadraticCurveTo(hx + 9.2, hy + 2, hx + 12, hy + 3.8);
    ctx.stroke();
  } else if (a === 'crown') {
    ctx.fillStyle = PAL.gold;
    ctx.beginPath();
    ctx.moveTo(hx - 4.4, hy - 3.4);
    ctx.lineTo(hx - 4.4, hy - 7.9);
    ctx.lineTo(hx - 2.2, hy - 5);
    ctx.lineTo(hx, hy - 8.7);
    ctx.lineTo(hx + 2.2, hy - 5);
    ctx.lineTo(hx + 4.4, hy - 7.9);
    ctx.lineTo(hx + 4.4, hy - 3.4);
    ctx.closePath();
    ctx.fill();
  } else if (a === 'phones') {
    ctx.strokeStyle = '#20203a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(hx, hy - 0.8, 5.5, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = '#20203a';
    ctx.fillRect(hx - 6.7, hy - 2, 2.6, 4.4);
    ctx.fillRect(hx + 4.1, hy - 2, 2.6, 4.4);
    ctx.fillStyle = PAL.teal;
    ctx.fillRect(hx - 6.1, hy - 1.2, 1.5, 2.6);
    ctx.fillRect(hx + 4.7, hy - 1.2, 1.5, 2.6);
  } else if (a === 'flower') {
    ctx.fillStyle = '#ff7cc8';
    for (let i = 0; i < 5; i++) {
      const ang = (i * TAU) / 5;
      ctx.beginPath();
      ctx.arc(hx + 4.2 + Math.cos(ang) * 2, hy - 4.2 + Math.sin(ang) * 2, 1.4, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = PAL.gold;
    ctx.beginPath();
    ctx.arc(hx + 4.2, hy - 4.2, 1.2, 0, TAU);
    ctx.fill();
  } else if (a === 'visor') {
    ctx.fillStyle = 'rgba(35,240,199,.85)';
    ctx.fillRect(hx - 4.6, hy - 2.2, 9.2, 2.8);
    ctx.strokeStyle = PAL.teal;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(hx + 3.2, hy - 4.8);
    ctx.lineTo(hx + 5.4, hy - 7.9);
    ctx.stroke();
    ctx.fillStyle = PAL.teal;
    ctx.beginPath();
    ctx.arc(hx + 5.6, hy - 8.3, 1.1, 0, TAU);
    ctx.fill();
  } else if (a === 'ninja2') {
    const w = Math.sin(t * 8) * 1.8;
    headClip(ctx, hx, hy, () => {
      ctx.fillStyle = INK;
      ctx.fillRect(hx - 6, hy + 1.3, 12, 6);
      ctx.fillRect(hx - 6, hy - 6, 12, 3.2);
      ctx.fillStyle = PAPER;
      ctx.fillRect(hx - 6, hy - 2.8, 12, 2.2);
    });
    ctx.fillStyle = INK;
    ctx.fillRect(hx - 2.2, hy - 2.6, 4.4, 1.8);
    ctx.fillStyle = INK;
    for (const q of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(hx + q * 2.3, hy + 0.3, 0.9, 0.65, 0, 0, TAU);
      ctx.fill();
    }
    ctx.strokeStyle = PAPER;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(hx - 5.3, hy - 1.7);
    ctx.quadraticCurveTo(hx - 9, hy - 2 + w, hx - 13.5, hy - 1 + w);
    ctx.moveTo(hx - 5.3, hy - 1.4);
    ctx.quadraticCurveTo(hx - 9, hy + 1.4 - w, hx - 12.5, hy + 2.6 - w);
    ctx.stroke();
  } else if (a === 'kitsune') {
    for (const q of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(hx + q * 5.2, hy - 3);
      ctx.lineTo(hx + q * 4.8, hy - 10.8);
      ctx.lineTo(hx + q * 0.8, hy - 5.2);
      ctx.closePath();
      inkShape(ctx);
    }
    ctx.fillStyle = SIL;
    for (const q of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(hx + q * 4.4, hy - 5);
      ctx.lineTo(hx + q * 4.2, hy - 8.6);
      ctx.lineTo(hx + q * 2.2, hy - 5.6);
      ctx.closePath();
      ctx.fill();
    }
    ctx.save();
    ctx.translate(hx + 4.6, hy - 3.6);
    ctx.rotate(0.5);
    ctx.fillStyle = PAPER;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.ellipse(0, 0, 2.9, 3.6, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-1.6, -0.6);
    ctx.lineTo(-0.4, -0.2);
    ctx.moveTo(1.6, -0.6);
    ctx.lineTo(0.4, -0.2);
    ctx.moveTo(-1.6, 1.4);
    ctx.lineTo(-0.4, 1);
    ctx.moveTo(1.6, 1.4);
    ctx.lineTo(0.4, 1);
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(0, 1.5, 0.55, 0, TAU);
    ctx.fill();
    ctx.restore();
  } else if (a === 'kasa') {
    ctx.beginPath();
    ctx.moveTo(hx - 11.4, hy - 2.4);
    ctx.lineTo(hx, hy - 11);
    ctx.lineTo(hx + 11.4, hy - 2.4);
    ctx.quadraticCurveTo(hx, hy - 0.6, hx - 11.4, hy - 2.4);
    ctx.closePath();
    inkShape(ctx);
    ctx.strokeStyle = SIL;
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    for (let i = -2; i <= 2; i++) {
      ctx.moveTo(hx, hy - 10.6);
      ctx.lineTo(hx + i * 3.6, hy - 2);
    }
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(hx - 5.2, hy - 1.4);
    ctx.lineTo(hx - 4, hy + 5);
    ctx.moveTo(hx + 5.2, hy - 1.4);
    ctx.lineTo(hx + 4, hy + 5);
    ctx.stroke();
  } else if (a === 'pony') {
    const sw = Math.sin(t * 6) * 2.4;
    const sw2 = Math.sin(t * 6 + 1) * 3;
    ctx.lineCap = 'round';
    ctx.strokeStyle = SIL;
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(hx - 3, hy - 5);
    ctx.quadraticCurveTo(hx - 11, hy - 9 + sw, hx - 14.5, hy + 1 + sw2);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(hx - 3, hy - 5);
    ctx.quadraticCurveTo(hx - 11, hy - 9 + sw, hx - 14.5, hy + 1 + sw2);
    ctx.stroke();
    headClip(ctx, hx, hy, () => {
      ctx.fillStyle = INK;
      ctx.fillRect(hx - 6, hy - 6, 12, 3.6);
      ctx.fillRect(hx - 6, hy - 3, 2, 4.6);
      ctx.fillRect(hx + 4, hy - 3, 2, 4.6);
      ctx.beginPath();
      ctx.moveTo(hx - 4, hy - 2.6);
      ctx.lineTo(hx - 2.6, hy - 0.4);
      ctx.lineTo(hx - 1.2, hy - 2.6);
      ctx.lineTo(hx + 0.2, hy - 0.2);
      ctx.lineTo(hx + 1.6, hy - 2.6);
      ctx.lineTo(hx + 3, hy - 0.6);
      ctx.lineTo(hx + 4.2, hy - 2.8);
      ctx.closePath();
      ctx.fill();
    });
    ctx.fillStyle = SIL;
    ctx.beginPath();
    ctx.arc(hx - 3.2, hy - 4.8, 1.2, 0, TAU);
    ctx.fill();
  } else if (a === 'anime') {
    ctx.beginPath();
    ctx.moveTo(hx - 6, hy + 0.6);
    ctx.lineTo(hx - 8.6, hy - 4.6);
    ctx.lineTo(hx - 5.2, hy - 3.4);
    ctx.lineTo(hx - 5.8, hy - 9.4);
    ctx.lineTo(hx - 2.4, hy - 6.2);
    ctx.lineTo(hx - 0.6, hy - 11.6);
    ctx.lineTo(hx + 1.6, hy - 6.4);
    ctx.lineTo(hx + 4.8, hy - 10);
    ctx.lineTo(hx + 4.6, hy - 4.4);
    ctx.lineTo(hx + 8.4, hy - 5.2);
    ctx.lineTo(hx + 6, hy + 0.6);
    ctx.lineTo(hx + 4.2, hy - 1.4);
    ctx.lineTo(hx + 2.6, hy - 2.6);
    ctx.lineTo(hx + 1.2, hy - 0.4);
    ctx.lineTo(hx - 0.4, hy - 2.8);
    ctx.lineTo(hx - 1.8, hy - 0.6);
    ctx.lineTo(hx - 3.4, hy - 2.6);
    ctx.lineTo(hx - 4.6, hy - 1.2);
    ctx.closePath();
    inkShape(ctx);
    const sp = 0.5 + 0.5 * Math.sin(t * 3);
    const sx = hx + 10;
    const sy = hy - 9;
    ctx.strokeStyle = PAPER;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(sx - 3 * sp, sy);
    ctx.lineTo(sx + 3 * sp, sy);
    ctx.moveTo(sx, sy - 3 * sp);
    ctx.lineTo(sx, sy + 3 * sp);
    ctx.stroke();
  } else if (a === 'topknot') {
    headClip(ctx, hx, hy, () => {
      ctx.fillStyle = INK;
      ctx.fillRect(hx - 6, hy - 6, 12, 3.4);
      ctx.fillRect(hx - 6, hy - 3, 1.8, 3.6);
      ctx.fillRect(hx + 4.2, hy - 3, 1.8, 3.6);
    });
    ctx.beginPath();
    ctx.arc(hx, hy - 8.2, 2.7, 0, TAU);
    inkShape(ctx);
    ctx.strokeStyle = SIL;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(hx - 5, hy - 8.4);
    ctx.lineTo(hx + 5, hy - 7.6);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(hx - 4, hy - 2.3);
    ctx.lineTo(hx - 1.2, hy - 1.3);
    ctx.moveTo(hx + 4, hy - 2.3);
    ctx.lineTo(hx + 1.2, hy - 1.3);
    ctx.stroke();
  } else if (a === 'oni') {
    for (const q of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(hx + q * 3.8, hy - 4.4);
      ctx.quadraticCurveTo(hx + q * 7.2, hy - 9, hx + q * 4.8, hy - 12.4);
      ctx.quadraticCurveTo(hx + q * 1.8, hy - 8.8, hx + q * 1.4, hy - 5.2);
      ctx.closePath();
      ctx.fillStyle = PAPER;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.6;
      ctx.fill();
      ctx.stroke();
    }
    headClip(ctx, hx, hy, () => {
      ctx.fillStyle = INK;
      ctx.fillRect(hx - 6, hy + 0.9, 12, 6);
    });
    ctx.fillStyle = PAPER;
    ctx.beginPath();
    for (let i = -2; i <= 2; i++) {
      ctx.moveTo(hx + i * 2 - 0.9, hy + 0.9);
      ctx.lineTo(hx + i * 2, hy + 2.9);
      ctx.lineTo(hx + i * 2 + 0.9, hy + 0.9);
    }
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(hx - 4, hy - 2.2);
    ctx.lineTo(hx - 1.2, hy - 0.8);
    ctx.moveTo(hx + 4, hy - 2.2);
    ctx.lineTo(hx + 1.2, hy - 0.8);
    ctx.stroke();
  } else if (a === 'hood') {
    ctx.beginPath();
    ctx.moveTo(hx - 5, hy - 4.6);
    ctx.lineTo(hx - 11.8, hy - 1.6);
    ctx.lineTo(hx - 5.8, hy + 2);
    ctx.closePath();
    inkShape(ctx);
    ctx.beginPath();
    ctx.arc(hx, hy, 6.7, 0, TAU);
    inkShape(ctx);
    ctx.fillStyle = '#04040a';
    ctx.beginPath();
    ctx.ellipse(hx + 0.6, hy + 0.5, 4.3, 3.5, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = PAPER;
    for (const q of [-1, 1]) {
      ctx.save();
      ctx.translate(hx + 0.6 + q * 1.9, hy + 0.1);
      ctx.rotate(q * -0.35);
      ctx.beginPath();
      ctx.ellipse(0, 0, 1.15, 0.5, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }

  return J;
}
