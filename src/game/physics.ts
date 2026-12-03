import { CFG, MoveSpec, PAL, SpikeSpec, TAU, U } from './types';

export type Vec2 = [number, number];

export interface SpikeGroup {
  tris: [Vec2, Vec2, Vec2][];
}

export interface AABB {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

export interface Contact {
  nx: number;
  ny: number;
  depth: number;
  px: number;
  py: number;
}

export interface BodyOptions {
  x?: number;
  y?: number;
  vx?: number;
  vy?: number;
  angle?: number;
  av?: number;
  shape?: 'poly' | 'circle';
  verts?: Vec2[] | null;
  r?: number;
  rest?: number;
  fric?: number;
  sleeping?: boolean;
  kind?: 'block' | 'debris' | 'player';
  color?: string;
  lit?: boolean;
  removed?: boolean;
  anchor?: boolean;
  mv?: MoveSpec | null;
  rotW?: number;
  fuse?: number;
  fuseT?: number;
  vanish?: boolean;
  arrow?: [number, number] | null;
  rocketT?: number;
  magnet?: boolean;
  magnetT?: number;
  start?: boolean;
  split4?: boolean;
  spin360?: boolean;
  bounce?: boolean;
  pulse?: boolean;
  warpId?: number | null;
  isSplitChild?: boolean;
  passiveSplit?: boolean;
}

function area(vs: Vec2[]) {
  let a = 0;
  for (let i = 0; i < vs.length; i++) {
    const p = vs[i];
    const q = vs[(i + 1) % vs.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return Math.abs(a) / 2;
}

function inertia(vs: Vec2[], m: number) {
  let n = 0;
  let d = 0;
  for (let i = 0; i < vs.length; i++) {
    const p = vs[i];
    const q = vs[(i + 1) % vs.length];
    const c = Math.abs(p[0] * q[1] - p[1] * q[0]);
    n += c * (p[0] * p[0] + p[0] * q[0] + q[0] * q[0] + p[1] * p[1] + p[1] * q[1] + q[1] * q[1]);
    d += c;
  }
  return d > 0 ? (m * n) / (6 * d) : m * 100;
}

export class Body {
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  angle = 0;
  av = 0;
  shape: 'poly' | 'circle' = 'poly';
  verts: Vec2[] | null = null;
  r = 0;
  rest = 0.4;
  fric = 0.45;
  sleeping = true;
  kind: 'block' | 'debris' | 'player' = 'block';
  color: string = PAL.cyan;
  lit = false;
  removed = false;
  anchor = false;
  mass = 1;
  I = 100;
  invM = 0;
  invI = 0;
  boundR = 20;
  baseX = 0;
  baseY = 0;
  baseA = 0;
  hx = 0;
  hy = 0;
  ha = 0;
  spinA = 0;
  freeT = 0;
  amp = U.rand(5, 10);
  f1 = U.rand(0.22, 0.42);
  f2 = U.rand(0.18, 0.38);
  f3 = U.rand(0.15, 0.3);
  t = U.rand(0, 40);
  ph = U.rand(0, TAU);
  mv: MoveSpec | null = null;
  rotW = 0;
  fuse = 0;
  fuseT = 0;
  vanish = false;
  arrow: [number, number] | null = null;
  rocketT = 0;
  magnet = false;
  magnetT = 0;
  spikes: SpikeGroup[] = [];
  alpha = 1;
  litT = 0;
  start = false;
  touched = false;

  // New special block features
  split4 = false;
  spin360 = false;
  spin360Active = false;
  spin360Speed = 1.24;
  spin360Rem = 0;
  spin360Dir = 1;
  bounce = false;
  pulse = false;
  warpId: number | null = null;
  isSplitChild = false;
  passiveSplit = false;

  _dX = 0;
  _dY = 0;
  _dA = 0;
  _L?: HTMLCanvasElement;
  _U?: HTMLCanvasElement;
  _ox = 0;
  _oy = 0;
  _w = 0;
  _h = 0;

  private _wv: Vec2[] | null = null;
  private _x = NaN;
  private _y = NaN;
  private _a = NaN;

  constructor(o: BodyOptions) {
    Object.assign(this, o);
    this.baseX = this.x;
    this.baseY = this.y;
    this.baseA = this.angle;
    this.hx = this.x;
    this.hy = this.y;
    this.ha = this.angle;

    if (this.shape === 'poly' && this.verts) {
      this.mass = Math.max(0.6, area(this.verts) / 2400);
      this.I = inertia(this.verts, this.mass);
      let b = 0;
      for (const v of this.verts) b = Math.max(b, Math.hypot(v[0], v[1]));
      this.boundR = b;
    } else {
      this.mass = Math.max(0.6, (Math.PI * this.r * this.r) / 2400);
      this.I = 0.5 * this.mass * this.r * this.r;
      this.boundR = this.r;
    }
    this.invM = 0;
    this.invI = 0;
  }

  wake() {
    if (this.sleeping && !this.anchor) {
      this.sleeping = false;
      this.invM = 1 / this.mass;
      this.invI = 1 / this.I;
    }
  }

  wv(): Vec2[] {
    if (this.shape !== 'poly' || !this.verts) return [];
    if (this._x === this.x && this._y === this.y && this._a === this.angle && this._wv) return this._wv;
    this._x = this.x;
    this._y = this.y;
    this._a = this.angle;
    const c = Math.cos(this.angle);
    const s = Math.sin(this.angle);
    this._wv = this.verts.map((v) => [this.x + v[0] * c - v[1] * s, this.y + v[0] * s + v[1] * c]);
    return this._wv;
  }

  aabb(): AABB {
    if (this.shape === 'circle') {
      return { x0: this.x - this.r, x1: this.x + this.r, y0: this.y - this.r, y1: this.y + this.r };
    }
    const v = this.wv();
    let a = Infinity;
    let b = -Infinity;
    let c = Infinity;
    let d = -Infinity;
    for (const p of v) {
      a = Math.min(a, p[0]);
      b = Math.max(b, p[0]);
      c = Math.min(c, p[1]);
      d = Math.max(d, p[1]);
    }
    return { x0: a, x1: b, y0: c, y1: d };
  }

  toW(lx: number, ly: number) {
    const c = Math.cos(this.angle);
    const s = Math.sin(this.angle);
    return { x: this.x + lx * c - ly * s, y: this.y + lx * s + ly * c };
  }

  toL(wx: number, wy: number) {
    const c = Math.cos(-this.angle);
    const s = Math.sin(-this.angle);
    const dx = wx - this.x;
    const dy = wy - this.y;
    return { x: dx * c - dy * s, y: dx * s + dy * c };
  }

  velAt(px: number, py: number) {
    return { x: this.vx - this.av * (py - this.y), y: this.vy + this.av * (px - this.x) };
  }

  impulse(ix: number, iy: number, px: number, py: number) {
    if (this.sleeping) return;
    const rx = px - this.x;
    const ry = py - this.y;
    this.vx += ix * this.invM;
    this.vy += iy * this.invM;
    this.av += this.invI * (rx * iy - ry * ix);
  }

  force(fx: number, fy: number, dt: number) {
    if (this.sleeping) return;
    this.vx += fx * this.invM * dt;
    this.vy += fy * this.invM * dt;
  }

  cap() {
    const s = Math.hypot(this.vx, this.vy);
    const m = this.kind === 'debris' ? 1700 : CFG.BLOCK_VMAX;
    if (s > m) {
      this.vx *= m / s;
      this.vy *= m / s;
    }
    this.av = U.clamp(this.av, -15, 15);
  }
}

export function closest(px: number, py: number, vs: Vec2[]) {
  let bx = 0;
  let by = 0;
  let bd = Infinity;
  let ins = true;
  let nx = 0;
  let ny = 1;
  const n = vs.length;
  for (let i = 0; i < n; i++) {
    const a = vs[i];
    const b = vs[(i + 1) % n];
    const ax = b[0] - a[0];
    const ay = b[1] - a[1];
    const px_ = px - a[0];
    const py_ = py - a[1];
    if (ax * py_ - ay * px_ < 0) ins = false;
    const l2 = ax * ax + ay * ay;
    const t = l2 > 0 ? U.clamp((px_ * ax + py_ * ay) / l2, 0, 1) : 0;
    const qx = a[0] + ax * t;
    const qy = a[1] + ay * t;
    const dx = px - qx;
    const dy = py - qy;
    const d2 = dx * dx + dy * dy;
    if (d2 < bd) {
      bd = d2;
      bx = qx;
      by = qy;
      const il = 1 / Math.sqrt(l2 || 1);
      nx = ay * il;
      ny = -ax * il;
    }
  }
  return { qx: bx, qy: by, d: Math.sqrt(bd), ins, nx, ny };
}

function proj(vs: Vec2[], ax: number, ay: number): [number, number] {
  let mn = Infinity;
  let mx = -Infinity;
  for (const v of vs) {
    const d = v[0] * ax + v[1] * ay;
    mn = Math.min(mn, d);
    mx = Math.max(mx, d);
  }
  return [mn, mx];
}

function sup(vs: Vec2[], ax: number, ay: number): Vec2 {
  let b = vs[0];
  let bd = -Infinity;
  for (const v of vs) {
    const d = v[0] * ax + v[1] * ay;
    if (d > bd) {
      bd = d;
      b = v;
    }
  }
  return b;
}

export interface ColliderLike {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  av: number;
  shape: 'poly' | 'circle';
  r: number;
  rest: number;
  fric: number;
  invM: number;
  invI: number;
  wv?: () => Vec2[];
}

export function collide(a: ColliderLike, b: ColliderLike): Contact | null {
  if (a.shape === 'circle' && b.shape === 'circle') {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const d = Math.hypot(dx, dy);
    const rs = a.r + b.r;
    if (d >= rs || d < 1e-6) return null;
    return {
      nx: dx / d,
      ny: dy / d,
      depth: rs - d,
      px: a.x + (dx / d) * (a.r - (rs - d) / 2),
      py: a.y + (dy / d) * (a.r - (rs - d) / 2),
    };
  }
  if (a.shape === 'circle' && b.shape === 'poly' && b.wv) {
    const c = closest(a.x, a.y, b.wv());
    if (c.ins) return { nx: -c.nx, ny: -c.ny, depth: a.r + c.d, px: c.qx, py: c.qy };
    if (c.d >= a.r) return null;
    return {
      nx: (c.qx - a.x) / (c.d || 1),
      ny: (c.qy - a.y) / (c.d || 1),
      depth: a.r - c.d,
      px: c.qx,
      py: c.qy,
    };
  }
  if (a.shape === 'poly' && b.shape === 'circle') {
    const r = collide(b, a);
    return r ? { nx: -r.nx, ny: -r.ny, depth: r.depth, px: r.px, py: r.py } : null;
  }
  if (!a.wv || !b.wv) return null;
  const va = a.wv();
  const vb = b.wv();
  let mo = Infinity;
  let ax = 0;
  let ay = 0;
  for (const vs of [va, vb]) {
    for (let i = 0; i < vs.length; i++) {
      const p = vs[i];
      const q = vs[(i + 1) % vs.length];
      let nx = -(q[1] - p[1]);
      let ny = q[0] - p[0];
      const l = Math.hypot(nx, ny);
      if (l < 1e-6) continue;
      nx /= l;
      ny /= l;
      const pa = proj(va, nx, ny);
      const pb = proj(vb, nx, ny);
      const ov = Math.min(pa[1], pb[1]) - Math.max(pa[0], pb[0]);
      if (ov <= 0) return null;
      if (ov < mo) {
        mo = ov;
        ax = nx;
        ay = ny;
      }
    }
  }
  if ((b.x - a.x) * ax + (b.y - a.y) * ay < 0) {
    ax = -ax;
    ay = -ay;
  }
  const sa = sup(va, ax, ay);
  const sb = sup(vb, -ax, -ay);
  return { nx: ax, ny: ay, depth: mo, px: (sa[0] + sb[0]) / 2, py: (sa[1] + sb[1]) / 2 };
}

export function solve(a: ColliderLike, b: ColliderLike, c: Contact) {
  const rax = c.px - a.x;
  const ray = c.py - a.y;
  const rbx = c.px - b.x;
  const rby = c.py - b.y;
  const rvx = b.vx - b.av * rby - (a.vx - a.av * ray);
  const rvy = b.vy + b.av * rbx - (a.vy + a.av * rax);
  const vn = rvx * c.nx + rvy * c.ny;
  const is = a.invM + b.invM;
  if (is <= 0) return vn;
  if (vn < 0) {
    const ra = rax * c.ny - ray * c.nx;
    const rb = rbx * c.ny - rby * c.nx;
    const den = is + ra * ra * a.invI + rb * rb * b.invI;
    const j = (-(1 + Math.min(a.rest, b.rest)) * vn) / den;
    a.vx -= j * c.nx * a.invM;
    a.vy -= j * c.ny * a.invM;
    a.av -= a.invI * ra * j;
    b.vx += j * c.nx * b.invM;
    b.vy += j * c.ny * b.invM;
    b.av += b.invI * rb * j;
    let tx = rvx - vn * c.nx;
    let ty = rvy - vn * c.ny;
    const tl = Math.hypot(tx, ty);
    if (tl > 1e-4) {
      tx /= tl;
      ty /= tl;
      const rt = rax * ty - ray * tx;
      const rbt = rbx * ty - rby * tx;
      const dt = is + rt * rt * a.invI + rbt * rbt * b.invI;
      const mu = Math.sqrt(a.fric * b.fric);
      const jt = U.clamp(-(rvx * tx + rvy * ty) / dt, -j * mu, j * mu);
      a.vx -= jt * tx * a.invM;
      a.vy -= jt * ty * a.invM;
      a.av -= a.invI * rt * jt;
      b.vx += jt * tx * b.invM;
      b.vy += jt * ty * b.invM;
      b.av += b.invI * rbt * jt;
    }
  }
  const k = (Math.max(c.depth - 0.3, 0) / is) * 0.8;
  a.x -= c.nx * k * a.invM;
  a.y -= c.ny * k * a.invM;
  b.x += c.nx * k * b.invM;
  b.y += c.ny * k * b.invM;
  return vn;
}

export class World {
  bodies: Body[] = [];
  arena: { x0: number; x1: number; floor: number } | null = null;
  onSpread: ((b: Body, px: number, py: number) => void) | null = null;

  step(dt: number) {
    for (const b of this.bodies) {
      if (b.removed) continue;
      if (b.kind === 'block') {
        b.t += dt;
        if (b.rotW) b.spinA = U.angNorm(b.spinA + b.rotW * dt);
        // Continuous steady 360-degree rotation once lit on fixed-pivot beams
        if (b.spin360 && b.spin360Active) {
          b.spinA = U.angNorm(b.spinA + b.spin360Speed * b.spin360Dir * dt);
          b.av = b.spin360Speed * b.spin360Dir;
        } else if (b.spin360Rem > 0) {
          const stepA = Math.min(b.spin360Rem, 11.5 * dt);
          b.spinA = U.angNorm(b.spinA + stepA * b.spin360Dir);
          b.spin360Rem -= stepA;
        }
        let mvx = 0;
        let mvy = 0;
        if (b.mv && !b.spin360) {
          const k = (1 - Math.cos((TAU / b.mv.per) * b.t + (b.mv.ph || 0))) / 2;
          mvx = (b.mv.ax || 0) * k;
          mvy = (b.mv.ay || 0) * k;
        }
        const dX = b.spin360 ? 0 : mvx + Math.sin(b.t * b.f1 + b.ph) * b.amp;
        const dY = b.spin360 ? 0 : mvy + Math.cos(b.t * b.f2 + b.ph * 1.7) * b.amp * 0.85;
        const dA = b.spin360 ? b.spinA : b.spinA + Math.sin(b.t * b.f3 + b.ph * 2.3) * 0.05;
        b.hx = b.baseX + dX;
        b.hy = b.baseY + dY;
        b.ha = b.baseA + dA;
        b._dX = dX;
        b._dY = dY;
        b._dA = dA;
        if (b.sleeping) {
          b.x = b.hx;
          b.y = b.hy;
          b.angle = b.ha;
          continue;
        }
      }
      if (b.sleeping) continue;
      if (b.kind === 'debris') {
        b.vy += CFG.PG * 1.15 * dt;
        b.vx *= Math.exp(-0.12 * dt);
        b.av *= Math.exp(-0.4 * dt);
      } else if (b.isSplitChild && b.passiveSplit) {
        // Decorative non-colliding shards drift and swirl gracefully around the burst area
        b.vx *= Math.exp(-0.85 * dt);
        b.vy *= Math.exp(-0.85 * dt);
        b.vx += (Math.sin(b.t * 1.7 + b.ph) * 42 + (b.baseX - b.x) * 0.45) * dt;
        b.vy += (Math.cos(b.t * 1.4 + b.ph) * 38 + (b.baseY - b.y) * 0.45) * dt;
        if (Math.abs(b.av) > 1.5) b.av *= Math.exp(-0.75 * dt);
      } else if (b.freeT > 0) {
        b.freeT -= dt;
        b.vx *= Math.exp(-0.55 * dt);
        b.vy *= Math.exp(-0.55 * dt);
        b.av *= Math.exp(-0.7 * dt);
      } else {
        b.vx *= Math.exp(-CFG.GLIDE * dt);
        b.vy *= Math.exp(-CFG.GLIDE * dt);
        b.av *= Math.exp(-CFG.AGLIDE * dt);
        if (
          Math.hypot(b.vx, b.vy) < CFG.REST_V &&
          Math.abs(b.av) < CFG.REST_A &&
          !b.rocketT &&
          !b.magnetT &&
          b.spin360Rem <= 0
        ) {
          b.baseX = b.x - b._dX;
          b.baseY = b.y - b._dY;
          b.baseA = b.angle - b._dA;
          b.hx = b.x;
          b.hy = b.y;
          b.ha = b.angle;
          b.vx = 0;
          b.vy = 0;
          b.av = 0;
          b.sleeping = true;
          b.invM = 0;
          b.invI = 0;
          continue;
        }
      }
      b.cap();
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.angle += b.av * dt;
      // Soft horizontal keep-in-bounds for flying split4 fragments so they stay reachable
      if (b.isSplitChild) {
        if (b.x < -380) {
          b.x = -380;
          b.vx = Math.abs(b.vx) * 0.7;
        } else if (b.x > 380) {
          b.x = 380;
          b.vx = -Math.abs(b.vx) * 0.7;
        }
      }
      if (b.kind === 'block') {
        // Reactive start platform floats gently and springs softly back toward origin after impulses
        if (b.start) {
          b.vx += (0 - b.baseX) * 6.5 * dt;
          b.vy += (0 - b.baseY) * 6.5 * dt;
          b.av += (0 - b.baseA) * 8.0 * dt;
          b.vx *= Math.exp(-3.2 * dt);
          b.vy *= Math.exp(-3.2 * dt);
          b.av *= Math.exp(-4.0 * dt);
        }
        b.baseX = b.x - b._dX;
        b.baseY = b.y - b._dY;
        b.baseA = b.angle - b._dA;
      }
      if (b.kind === 'debris' && this.arena) {
        const A = this.arena;
        const e = 0.86;
        if (b.x < A.x0 + b.r) {
          b.x = A.x0 + b.r;
          b.vx = Math.abs(b.vx) * e;
          b.av += U.rand(-3, 3);
        }
        if (b.x > A.x1 - b.r) {
          b.x = A.x1 - b.r;
          b.vx = -Math.abs(b.vx) * e;
          b.av += U.rand(-3, 3);
        }
        if (b.y > A.floor - b.r) {
          b.y = A.floor - b.r;
          b.vy = -Math.abs(b.vy) * e;
          b.vx *= 0.97;
          if (Math.abs(b.vy) < 70) b.vy = -U.rand(200, 360);
        }
      }
    }

    const act = this.bodies.filter((b) => !b.removed);
    for (let i = 0; i < act.length; i++) {
      for (let j = i + 1; j < act.length; j++) {
        const a = act[i];
        const b = act[j];
        if (a.passiveSplit || b.passiveSplit) continue;
        if (a.sleeping && b.sleeping) continue;
        if (a.kind === 'debris' && b.kind === 'debris') continue;
        const A = a.aabb();
        const B = b.aabb();
        if (A.x1 < B.x0 || B.x1 < A.x0 || A.y1 < B.y0 || B.y1 < A.y0) continue;
        const c = collide(a, b);
        if (!c) continue;
        solve(a, b, c);
        if (this.onSpread && a.kind === 'block' && b.kind === 'block') {
          if (a.lit && !b.lit) this.onSpread(b, c.px, c.py);
          else if (b.lit && !a.lit) this.onSpread(a, c.px, c.py);
        }
      }
    }
  }
}

export const SHAPES = {
  rect(w: number, h: number): BodyOptions {
    return {
      shape: 'poly',
      verts: [
        [-w / 2, -h / 2],
        [w / 2, -h / 2],
        [w / 2, h / 2],
        [-w / 2, h / 2],
      ],
    };
  },
  square(s: number): BodyOptions {
    return SHAPES.rect(s, s);
  },
  tri(w: number, h: number): BodyOptions {
    return {
      shape: 'poly',
      verts: [
        [0, -h / 2],
        [w / 2, h / 2],
        [-w / 2, h / 2],
      ],
    };
  },
  dia(w: number, h: number): BodyOptions {
    return {
      shape: 'poly',
      verts: [
        [0, -h / 2],
        [w / 2, 0],
        [0, h / 2],
        [-w / 2, 0],
      ],
    };
  },
  pent(r: number): BodyOptions {
    const v: Vec2[] = [];
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i * TAU) / 5;
      v.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    return { shape: 'poly', verts: v };
  },
  hex(r: number): BodyOptions {
    const k = r * 0.866;
    return {
      shape: 'poly',
      verts: [
        [r * 0.5, -k],
        [r, 0],
        [r * 0.5, k],
        [-r * 0.5, k],
        [-r, 0],
        [-r * 0.5, -k],
      ],
    };
  },
  ball(r: number): BodyOptions {
    return { shape: 'circle', r };
  },
};

export function addSpikes(b: Body, sp?: SpikeSpec[]) {
  if (!sp || b.shape !== 'poly' || !b.verts) return;
  for (const s of sp) {
    const a = b.verts[s.e];
    const bb = b.verts[(s.e + 1) % b.verts.length];
    const ax = bb[0] - a[0];
    const ay = bb[1] - a[1];
    const len = Math.hypot(ax, ay);
    const nx = ay / len;
    const ny = -ax / len;
    const H = 15;
    const t0 = s.a !== undefined ? s.a : 0;
    const t1 = s.b !== undefined ? s.b : 1;
    const tris: [Vec2, Vec2, Vec2][] = [];
    for (let i = 0; i < s.n; i++) {
      const u0 = U.lerp(t0, t1, i / s.n);
      const u1 = U.lerp(t0, t1, (i + 1) / s.n);
      const um = (u0 + u1) / 2;
      tris.push([
        [a[0] + ax * u0, a[1] + ay * u0],
        [a[0] + ax * um + nx * H, a[1] + ay * um + ny * H],
        [a[0] + ax * u1, a[1] + ay * u1],
      ]);
    }
    b.spikes.push({ tris });
  }
}
