import { PAL, TAU, U } from './types';

export interface Particle {
  t: 'dot' | 'pin' | 'wave' | 'conf' | 'bloom' | 'ring' | 'txt';
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  age: number;
  size?: number;
  col: string;
  grav?: number;
  ph?: number;
  rot?: number;
  rv?: number;
  r0?: number;
  r1?: number;
  w?: number;
  s?: string;
}

export class FX {
  l: Particle[] = [];
  max: number;
  c = 0;

  constructor(max = 1700) {
    this.max = max;
  }

  clear() {
    this.l.length = 0;
  }

  add(p: Omit<Particle, 'age'>) {
    const item: Particle = { ...p, age: 0 };
    if (this.l.length < this.max) this.l.push(item);
    else {
      this.l[this.c] = item;
      this.c = (this.c + 1) % this.max;
    }
  }

  dots(x: number, y: number, col: string, n: number, sp: number, life = 0.6, size = 3, grav = 600) {
    for (let i = 0; i < n; i++) {
      const a = U.rand(0, TAU);
      const s = U.rand(sp * 0.3, sp);
      this.add({
        t: 'dot',
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: U.rand(life * 0.5, life),
        size: U.rand(size * 0.5, size),
        col,
        grav,
      });
    }
  }

  pins(x: number, y: number, cols: string[], n = 30, sp = 470) {
    for (let i = 0; i < n; i++) {
      const a = U.rand(0, TAU);
      const s = U.rand(sp * 0.35, sp);
      this.add({
        t: 'pin',
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: U.rand(0.45, 1.05),
        size: U.rand(1.6, 3.6),
        col: cols[i % cols.length],
        grav: U.rand(140, 430),
      });
    }
  }

  waves(x: number, y: number, cols: string[], n = 16, sp = 520) {
    for (let i = 0; i < n; i++) {
      const a = U.rand(0, TAU);
      const s = U.rand(sp * 0.4, sp);
      this.add({
        t: 'wave',
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: U.rand(0.6, 1.25),
        size: U.rand(1.4, 2.8),
        col: cols[i % cols.length],
        grav: U.rand(60, 240),
        ph: U.rand(0, TAU),
      });
    }
  }

  confetti(x: number, y: number, cols: string[], n = 22, sp = 380) {
    for (let i = 0; i < n; i++) {
      const a = U.rand(0, TAU);
      const s = U.rand(sp * 0.25, sp);
      this.add({
        t: 'conf',
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - 60,
        life: U.rand(0.7, 1.5),
        size: U.rand(2.4, 5),
        col: cols[i % cols.length],
        grav: U.rand(260, 520),
        rot: U.rand(0, TAU),
        rv: U.rand(-9, 9),
      });
    }
  }

  inward(x: number, y: number, col: string, r: number) {
    for (let i = 0; i < 18; i++) {
      const a = U.rand(0, TAU);
      const d = r * U.rand(0.7, 1.2);
      this.add({
        t: 'pin',
        x: x + Math.cos(a) * d,
        y: y + Math.sin(a) * d,
        vx: -Math.cos(a) * d * 1.9,
        vy: -Math.sin(a) * d * 1.9,
        life: 0.5,
        size: 2.2,
        col,
        grav: 0,
      });
    }
  }

  bloom(x: number, y: number, col: string, r = 170, life = 0.55) {
    this.add({ t: 'bloom', x, y, vx: 0, vy: 0, grav: 0, life, size: r, col });
  }

  ring(x: number, y: number, col: string, r0: number, r1: number, life = 0.5, w = 3) {
    this.add({ t: 'ring', x, y, r0, r1, life, w, col, vx: 0, vy: 0, grav: 0 });
  }

  text(x: number, y: number, s: string, col: string, size = 18) {
    this.add({ t: 'txt', x, y, vx: 0, vy: -52, life: 1.1, s, col, grav: 0, size });
  }

  burst(x: number, y: number, col: string, power = 1) {
    const cols = [col, '#ffffff', PAL.gold, PAL.cyan, PAL.magenta];
    this.bloom(x, y, col, 168 * power, 0.62);
    this.pins(x, y, cols, Math.round(40 * power), 470 * power);
    this.dots(x, y, col, Math.round(28 * power), 340, 0.85, 3.2, 340);
    this.confetti(x, y, cols, Math.round(18 * power), 360);
    this.waves(x, y, cols, Math.round(9 * power), 430);
    this.ring(x, y, col, 8, 126 * power, 0.5, 4);
  }

  update(dt: number) {
    for (let i = this.l.length - 1; i >= 0; i--) {
      const p = this.l[i];
      p.age += dt;
      if (p.age >= p.life) {
        this.l[i] = this.l[this.l.length - 1];
        this.l.pop();
        continue;
      }
      p.vy += (p.grav || 0) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.t === 'pin' || p.t === 'wave') {
        p.vx *= Math.exp(-1.3 * dt);
        p.vy *= Math.exp(-0.7 * dt);
      }
      if (p.t === 'conf' && p.rot !== undefined && p.rv !== undefined) {
        p.rot += p.rv * dt;
        p.vx *= Math.exp(-0.9 * dt);
      }
    }
  }

  draw(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.l) {
      const k = 1 - p.age / p.life;
      if (p.t === 'dot') {
        ctx.globalAlpha = k;
        ctx.fillStyle = p.col;
        ctx.beginPath();
        ctx.arc(p.x, p.y, (p.size || 2) * k + 0.4, 0, TAU);
        ctx.fill();
      } else if (p.t === 'pin') {
        ctx.globalAlpha = k * 0.95;
        ctx.strokeStyle = p.col;
        ctx.lineWidth = Math.max(0.6, (p.size || 2) * 0.42 * k);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x - p.vx * 0.075, p.y - p.vy * 0.075);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
        ctx.fillStyle = p.col;
        ctx.beginPath();
        ctx.arc(p.x, p.y, (p.size || 2) * k * 0.9 + 0.5, 0, TAU);
        ctx.fill();
      } else if (p.t === 'wave') {
        ctx.globalAlpha = k * 0.9;
        ctx.strokeStyle = p.col;
        ctx.lineWidth = (p.size || 2) * k + 0.4;
        ctx.lineCap = 'round';
        const L = 0.11;
        const px = -p.vy;
        const py = p.vx;
        const pl = Math.hypot(px, py) || 1;
        ctx.beginPath();
        for (let s = 0; s <= 6; s++) {
          const f = s / 6;
          const bx = p.x - p.vx * L * f;
          const by = p.y - p.vy * L * f;
          const off = Math.sin((p.ph || 0) + f * 7 + p.age * 10) * 7 * f * k;
          const X = bx + (px / pl) * off;
          const Y = by + (py / pl) * off;
          if (s) ctx.lineTo(X, Y);
          else ctx.moveTo(X, Y);
        }
        ctx.stroke();
      } else if (p.t === 'conf') {
        ctx.globalAlpha = k;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot || 0);
        ctx.fillStyle = p.col;
        const sz = p.size || 3;
        ctx.fillRect(-sz * 0.5, -sz * 0.28, sz, sz * 0.56);
        ctx.restore();
      } else if (p.t === 'bloom') {
        const r = (p.size || 100) * (0.5 + 1.1 * (1 - k));
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
        g.addColorStop(0, U.rgba(p.col, 0.5 * k));
        g.addColorStop(0.45, U.rgba(p.col, 0.22 * k));
        g.addColorStop(1, U.rgba(p.col, 0));
        ctx.globalAlpha = 1;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, TAU);
        ctx.fill();
      } else if (p.t === 'ring') {
        ctx.globalAlpha = k * 0.9;
        ctx.strokeStyle = p.col;
        ctx.lineWidth = (p.w || 3) * k + 0.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, U.lerp(p.r0 || 6, p.r1 || 60, 1 - k), 0, TAU);
        ctx.stroke();
      }
    }
    ctx.globalCompositeOperation = 'source-over';
    for (const p of this.l) {
      if (p.t === 'txt' && p.s) {
        const k = 1 - p.age / p.life;
        ctx.globalAlpha = Math.min(1, k * 1.6);
        ctx.font = `700 ${p.size || 18}px Rajdhani,sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = p.col;
        ctx.shadowColor = p.col;
        ctx.shadowBlur = 10;
        ctx.fillText(p.s, p.x, p.y);
        ctx.shadowBlur = 0;
      }
    }
    ctx.restore();
  }
}

export function drawPortal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  t: number,
  scale: number,
  col: string,
  variant: 'spawn' | 'abyss' = 'spawn'
) {
  if (scale <= 0.02) return;
  const abyss = variant === 'abyss';
  const c1 = abyss ? PAL.red : PAL.cyan;
  const c2 = abyss ? PAL.magenta : PAL.teal;
  const c3 = abyss ? PAL.purple : PAL.magenta;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale * 0.42);
  ctx.globalCompositeOperation = 'lighter';

  // Outer radial glow
  const g = ctx.createRadialGradient(0, 0, 4, 0, 0, abyss ? 96 : 74);
  g.addColorStop(0, abyss ? 'rgba(255,210,235,0.95)' : 'rgba(255,255,255,0.92)');
  g.addColorStop(0.28, U.rgba(c1, 0.78));
  g.addColorStop(0.65, U.rgba(c3, 0.42));
  g.addColorStop(1, U.rgba(col, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, abyss ? 96 : 74, 0, TAU);
  ctx.fill();

  // Spinning portal rings
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.rotate(t * (abyss ? 4.2 + i * 1.8 : 2.6 + i * 1.4) * (i % 2 ? -1 : 1));
    ctx.strokeStyle = [c1, c2, c3][i];
    ctx.lineWidth = (abyss ? 4.0 : 3.2) - i * 0.6;
    ctx.beginPath();
    ctx.arc(0, 0, (abyss ? 62 : 48) - i * 12, 0.25, Math.PI * 1.55);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, (abyss ? 62 : 48) - i * 12, Math.PI + 0.25, TAU - 0.35);
    ctx.stroke();
    ctx.restore();
  }

  // Vertical portal beam shimmer (downward on spawn, upward suction funnel on abyss)
  ctx.restore();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const beamH = (abyss ? -175 : 125) * scale;
  const beam = ctx.createLinearGradient(x, y, x, y + beamH);
  beam.addColorStop(0, U.rgba(c1, (abyss ? 0.44 : 0.34) * scale));
  beam.addColorStop(1, U.rgba(c1, 0));
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(x - (abyss ? 48 : 36) * scale, y);
  ctx.lineTo(x + (abyss ? 48 : 36) * scale, y);
  ctx.lineTo(x + (abyss ? 18 : 14) * scale, y + beamH);
  ctx.lineTo(x - (abyss ? 18 : 14) * scale, y + beamH);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
