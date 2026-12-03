import { SND } from './audio';
import { Body, Contact, collide, solve } from './physics';
import { PK, POSES, Pose, drawRig, rigJoints } from './rig';
import { CFG, PAL, SkinDef, TAU, TrailKey, U } from './types';

export interface PlayerHost {
  world: { bodies: Body[] };
  onJump: (p: Player, dir: number, air: boolean) => void;
  onAttach: (p: Player, b: Body, top: boolean) => void;
  touch: (b: Body, c: Contact, ivx: number, ivy: number) => void;
}

export class Player {
  g: PlayerHost;
  skin: SkinDef;
  x: number;
  y: number;
  vx = 0;
  vy = 0;
  shape: 'circle' = 'circle';
  r = CFG.R;
  rest = 0.12;
  fric = 0.6;
  sleeping = false;
  mass = 1;
  invM = 1;
  I = 0.5 * CFG.R * CFG.R;
  invI = 1 / (0.5 * CFG.R * CFG.R);
  kind: 'player' = 'player';
  tint: { r: number; g: number; b: number };
  tt: { r: number; g: number; b: number };
  angle = 0;
  aT = 0;
  av = 0;
  state: 'wait' | 'portal' | 'cling' | 'air' | 'abyss' = 'wait';
  cling: Body | null = null;
  anchor = { x: 0, y: 0 };
  ln = { x: 0, y: 1 };
  form: 'ball' | 'stick' = 'ball';
  grow = 0;
  anim = 'respawn';
  at = 0;
  airJumps = 0;
  facing = 1;
  t = 0;
  runPh = 0;
  dead = false;
  win = false;
  ignore: Body | null = null;
  ignoreT = 0;
  prepT = 0;
  pendDir = 0;
  dissolve = 0;
  warpCooldown = 0;
  portalT = 0;
  abyssT = 0;
  abyssPortal = { x: 0, y: 0 };
  rocketT = 0;
  rocketVx = 0;
  rocketVy = 0;
  trailStyle: TrailKey = 'classic';
  trail: { x: number; y: number; a: number; r: number }[] = [];
  P: Pose = POSES.idle(0);

  constructor(g: PlayerHost, x: number, y: number, skin: SkinDef) {
    this.g = g;
    this.skin = skin;
    this.x = x;
    this.y = y;
    const b = skin.base || '#ffffff';
    this.tint = U.hexRgb(b);
    this.tt = { ...this.tint };
  }

  aabb() {
    return { x0: this.x - this.r, x1: this.x + this.r, y0: this.y - this.r, y1: this.y + this.r };
  }

  setTint(hex: string) {
    const t = U.hexRgb(hex);
    this.tint.r = U.lerp(this.tint.r, t.r, 0.6);
    this.tint.g = U.lerp(this.tint.g, t.g, 0.6);
    this.tint.b = U.lerp(this.tint.b, t.b, 0.6);
    this.tt = t;
  }

  col() {
    return `rgb(${this.tint.r | 0},${this.tint.g | 0},${this.tint.b | 0})`;
  }

  setAnim(a: string) {
    if (this.anim !== a) {
      this.anim = a;
      this.at = 0;
    }
  }

  press(dir: number) {
    if (this.dead || this.win || this.state === 'wait' || this.state === 'portal' || this.state === 'abyss') return;
    if (this.form === 'ball') this.form = 'stick';
    if (this.rocketT > 0) {
      this.rocketT = 0;
      if (this.airJumps > 0) {
        this.airJumps--;
        this.launch(dir, true);
      }
      return;
    }
    if (this.state === 'cling') {
      if (this.prepT > 0) return;
      this.prepT = CFG.PREP;
      this.pendDir = dir;
      this.setAnim('prep');
      SND.play('prep');
    } else if (this.airJumps > 0) {
      this.airJumps--;
      this.launch(dir, true);
    }
  }

  launch(dir: number, air: boolean) {
    let pvx = 0;
    let pvy = 0;
    let nx = 0;
    let ny = 0;
    if (!air && this.cling) {
      const b = this.cling;
      const pv = b.velAt(this.x, this.y);
      pvx = pv.x * 0.85;
      pvy = pv.y * 0.85;
      const c = Math.cos(b.angle);
      const s = Math.sin(b.angle);
      nx = -(this.ln.x * c - this.ln.y * s);
      ny = -(this.ln.x * s + this.ln.y * c);
      this.x += nx * 8;
      this.y += ny * 8;
      b.impulse(-dir * CFG.JVX * 0.22, CFG.JVY * 0.22, this.x, this.y);
      this.ignore = b;
      this.ignoreT = 0.5;
    }
    let vx = dir * CFG.JVX + pvx;
    let vy = -CFG.JVY + pvy;
    if (!air && vx * nx + vy * ny < 0) {
      vx += nx * 200;
      vy += ny * 200;
    }
    this.vx = vx;
    this.vy = vy;
    this.state = 'air';
    this.cling = null;
    this.av = dir * CFG.SPIN;
    if (!air) this.airJumps = 1;
    this.facing = dir;
    this.prepT = 0;
    this.setAnim('jump');
    this.g.onJump(this, dir, air);
  }

  attach(b: Body, c: Contact) {
    this.state = 'cling';
    this.cling = b;
    this.anchor = b.toL(this.x, this.y);
    const cc = Math.cos(-b.angle);
    const ss = Math.sin(-b.angle);
    this.ln = { x: c.nx * cc - c.ny * ss, y: c.nx * ss + c.ny * cc };
    const pv = b.velAt(this.x, this.y);
    this.vx = pv.x;
    this.vy = pv.y;
    this.aT = Math.atan2(-c.nx, c.ny);
    this.angle = U.angDamp(this.angle, this.aT, 24, 0.08);
    this.av = 0;
    this.airJumps = 0;
    this.ignore = null;
    this.prepT = 0;
    const top = c.ny < -0.55;
    this.setAnim(top ? 'land' : 'swing');
    this.setTint(b.color);
    this.g.onAttach(this, b, top);
  }

  step(dt: number) {
    this.t += dt;
    this.at += dt;
    if (this.warpCooldown > 0) this.warpCooldown = Math.max(0, this.warpCooldown - dt);

    // Update motion trail fade
    for (let i = this.trail.length - 1; i >= 0; i--) {
      this.trail[i].a -= dt * 3.8;
      if (this.trail[i].a <= 0) this.trail.splice(i, 1);
    }

    if (this.dead) {
      this.dissolve = Math.min(1, this.dissolve + dt * 2.2);
      return;
    }

    if (this.state === 'wait') {
      this.pose(dt);
      return;
    }

    if (this.state === 'portal') {
      this.portalT += dt;
      if (this.portalT > 0.22) {
        this.vy = Math.min(this.vy + CFG.PG * 0.9 * dt, 780);
        const sp = Math.hypot(this.vx, this.vy);
        const n = Math.max(1, Math.ceil((sp * dt) / (this.r * 0.6)));
        for (let k = 0; k < n; k++) {
          this.x += (this.vx * dt) / n;
          this.y += (this.vy * dt) / n;
          if (this.hit()) break;
        }
        if (Math.random() < dt * 28) {
          this.trail.push({ x: this.x, y: this.y, a: 0.55, r: 5.5 });
        }
      }
      this.pose(dt);
      return;
    }

    if (this.state === 'abyss') {
      this.abyssT += dt;
      this.form = 'stick';
      this.grow = 1;
      this.x = U.damp(this.x, this.abyssPortal.x, 4.2, dt);
      // Smooth, steady normal-speed fall straight into the void portal
      this.vy = U.damp(this.vy, 360, 4.8, dt);
      this.y += this.vy * dt;
      const targetAngle = Math.PI + Math.sin(this.t * 4.8) * 0.16;
      this.angle = U.angDamp(this.angle, targetAngle, 7.5, dt);
      this.setAnim('fall');
      if (Math.random() < dt * 22) {
        this.trail.push({ x: this.x + U.rand(-5, 5), y: this.y - 6, a: 0.56, r: 5.2 });
      }
      this.pose(dt);
      return;
    }

    if (this.anim === 'respawn' && this.at > 0.55) this.setAnim('idle');
    if (this.prepT > 0) {
      this.prepT -= dt;
      if (this.prepT <= 0) this.launch(this.pendDir, false);
    }
    this.ignoreT = Math.max(0, this.ignoreT - dt);
    this.grow = U.damp(this.grow, this.form === 'ball' ? 0 : 1, 11, dt);
    for (const k of ['r', 'g', 'b'] as const) {
      this.tint[k] = U.damp(this.tint[k], this.tt[k], 13, dt);
      if (Math.abs(this.tint[k] - this.tt[k]) < 2) this.tint[k] = this.tt[k];
    }

    if (this.state === 'cling') {
      const b = this.cling;
      if (!b || b.removed) {
        this.state = 'air';
        this.av = this.facing * 3;
        this.setAnim('fall');
      } else {
        const w = b.toW(this.anchor.x, this.anchor.y);
        this.x = w.x;
        this.y = w.y;
        const pv = b.velAt(this.x, this.y);
        this.vx = pv.x;
        this.vy = pv.y;
        const c = Math.cos(b.angle);
        const s = Math.sin(b.angle);
        const nx = this.ln.x * c - this.ln.y * s;
        const ny = this.ln.x * s + this.ln.y * c;
        this.aT = Math.atan2(-nx, ny);
        this.angle = U.angDamp(this.angle, this.aT, 18, dt);
        if (this.prepT <= 0 && !this.win && this.form === 'stick') {
          const top = ny < -0.55;
          if (!top) this.setAnim('swing');
          else if (this.anim === 'land' && this.at < 0.2) {
            // keep land pose briefly
          } else {
            const tx = -ny;
            const ty = nx;
            const vt = (this.vx - pv.x) * tx + (this.vy - pv.y) * ty;
            const steep = ny > -0.72;
            if (steep && Math.abs(vt) > 60) {
              this.setAnim('slide');
              this.runPh += Math.abs(vt) * dt * 0.06;
            } else if (Math.abs(vt) > 90) {
              this.setAnim('run');
              this.runPh += vt * dt * 0.075;
            } else {
              this.setAnim('idle');
            }
          }
        }
        if (this.win) this.setAnim('win');
      }
    } else if (this.rocketT > 0) {
      this.rocketT = Math.max(0, this.rocketT - dt);
      this.vx = this.rocketVx;
      this.vy = this.rocketVy;
      const targetA = Math.atan2(this.rocketVy, this.rocketVx) + Math.PI / 2;
      this.angle = U.angDamp(this.angle, targetA, 18, dt);
      this.setAnim('air');
      const sp = Math.hypot(this.vx, this.vy);
      if (Math.random() < dt * 48) {
        this.trail.push({ x: this.x, y: this.y, a: 0.72, r: 7 });
      }
      const n = Math.max(1, Math.ceil((sp * dt) / (this.r * 0.6)));
      for (let k = 0; k < n; k++) {
        this.x += (this.vx * dt) / n;
        this.y += (this.vy * dt) / n;
        if (this.hit()) break;
      }
      if (this.rocketT <= 0 && (this.state as string) === 'air') {
        this.vx *= 0.62;
        this.vy *= 0.62;
        this.av = this.facing * 4.5;
        this.setAnim('fall');
      }
    } else {
      this.vy = Math.min(this.vy + CFG.PG * dt, CFG.MAX_FALL);
      const sp = Math.hypot(this.vx, this.vy);
      if (sp > 200 && Math.random() < dt * 36) {
        this.trail.push({ x: this.x, y: this.y, a: 0.45, r: 6 });
      }
      const n = Math.max(1, Math.ceil((sp * dt) / (this.r * 0.6)));
      for (let k = 0; k < n; k++) {
        this.x += (this.vx * dt) / n;
        this.y += (this.vy * dt) / n;
        if (this.hit()) break;
      }
      if ((this.state as string) === 'air') {
        this.angle += this.av * dt;
        if (this.anim === 'jump' && this.at > 0.15) this.setAnim('flip');
        if (this.anim === 'flip' && this.vy > 110) this.setAnim('fall');
        if (this.anim === 'air' && this.vy > 110) this.setAnim('fall');
      }
    }
    this.pose(dt);
  }

  hit(): boolean {
    const g = this.g;
    for (let it = 0; it < 2; it++) {
      let any = false;
      for (const b of g.world.bodies) {
        if (b.removed || b.kind !== 'block' || b.passiveSplit) continue;
        if (b === this.ignore) {
          const d = Math.hypot(this.x - b.x, this.y - b.y);
          if (this.ignoreT > 0 && d < b.boundR + this.r + 8) continue;
          this.ignore = null;
        }
        const A = this.aabb();
        const B = b.aabb();
        if (A.x1 < B.x0 || B.x1 < A.x0 || A.y1 < B.y0 || B.y1 < A.y0) continue;
        const c = collide(this, b);
        if (!c) continue;
        any = true;
        const ivx = this.vx;
        const ivy = this.vy;
        const vn = solve(this, b, c);
        const wasSpecialLaunch =
          b.bounce || !!b.arrow || (b.split4 && !b.lit) || (b.warpId && this.warpCooldown <= 0);
        if (this.rocketT > 0 && !b.arrow) {
          this.rocketT = 0;
        }
        g.touch(b, c, ivx, ivy);
        if (wasSpecialLaunch && (this.state as string) === 'air') return false;
        if (vn < 70 && !b.removed) {
          this.attach(b, c);
          return true;
        }
      }
      if (!any) break;
    }
    return false;
  }

  pose(dt: number) {
    let T: Pose;
    switch (this.anim) {
      case 'respawn':
      case 'idle':
        T = POSES.idle(this.t);
        break;
      case 'prep':
        T = POSES.prep();
        break;
      case 'jump':
        T = POSES.jump();
        break;
      case 'flip':
        T = POSES.tuck(this.t);
        break;
      case 'air':
        T = POSES.air(this.t);
        break;
      case 'fall':
        T = POSES.fall(this.t);
        break;
      case 'land':
        T = POSES.land();
        break;
      case 'run':
        T = POSES.run(this.runPh);
        break;
      case 'slide':
        T = POSES.slide();
        break;
      case 'swing':
        T = POSES.swing(this.t);
        break;
      case 'win':
        T = POSES.win(this.t);
        break;
      case 'abyss':
        T = POSES.abyss(this.t);
        break;
      default:
        T = POSES.idle(this.t);
    }
    const rate = this.anim === 'abyss' ? 32 : this.anim === 'fall' ? 22 : this.anim === 'flip' ? 28 : 20;
    for (const k of PK) this.P[k] = U.damp(this.P[k], T[k], rate, dt);
  }

  draw(ctx: CanvasRenderingContext2D) {
    if (this.state === 'wait' || (this.dead && (this.state === 'abyss' || this.dissolve >= 1))) return;
    const col = this.col();

    // Motion after-image trail in air / portal drop using equipped Shop trail
    if (this.trail.length > 0 && !this.dead) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < this.trail.length; i++) {
        const tr = this.trail[i];
        if (this.state === 'abyss') {
          ctx.globalAlpha = tr.a * 0.48;
          ctx.fillStyle = PAL.purple;
          ctx.beginPath();
          ctx.arc(tr.x, tr.y, tr.r * tr.a + 1, 0, TAU);
          ctx.fill();
          continue;
        }
        if (this.trailStyle === 'prism') {
          const cols = [PAL.cyan, PAL.pink, PAL.purple];
          ctx.globalAlpha = tr.a * 0.68;
          ctx.fillStyle = cols[i % cols.length];
          ctx.beginPath();
          ctx.arc(tr.x, tr.y, tr.r * tr.a + 1.8, 0, TAU);
          ctx.fill();
        } else if (this.trailStyle === 'stardust') {
          ctx.globalAlpha = tr.a * 0.85;
          ctx.strokeStyle = i % 2 === 0 ? PAL.gold : '#ffffff';
          ctx.lineWidth = 1.6;
          const sz = tr.r * tr.a + 2.2;
          ctx.beginPath();
          ctx.moveTo(tr.x - sz, tr.y);
          ctx.lineTo(tr.x + sz, tr.y);
          ctx.moveTo(tr.x, tr.y - sz);
          ctx.lineTo(tr.x, tr.y + sz);
          ctx.stroke();
        } else if (this.trailStyle === 'plasma') {
          ctx.globalAlpha = tr.a * 0.72;
          ctx.strokeStyle = i % 2 === 0 ? PAL.teal : PAL.cyan;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(tr.x, tr.y, (1 - tr.a) * 10 + 3, 0, TAU);
          ctx.stroke();
        } else if (this.trailStyle === 'blaze') {
          const cols = [PAL.orange, PAL.gold, PAL.red];
          ctx.globalAlpha = tr.a * 0.74;
          ctx.fillStyle = cols[i % cols.length];
          ctx.beginPath();
          ctx.arc(tr.x, tr.y - (1 - tr.a) * 6, tr.r * tr.a + 2.2, 0, TAU);
          ctx.fill();
        } else {
          ctx.globalAlpha = tr.a * 0.55;
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(tr.x, tr.y, tr.r * tr.a + 1.2, 0, TAU);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    ctx.save();
    ctx.translate(this.x, this.y);

    if (this.state === 'portal') {
      const k = U.clamp((this.portalT - 0.05) / 0.24, 0.15, 1);
      ctx.scale(k, k);
    } else if (this.state === 'abyss') {
      const dist = Math.max(0, this.abyssPortal.y - this.y);
      const shrink = dist < 110 ? U.clamp(dist / 110, 0.12, 1) : 1;
      ctx.scale(shrink, shrink);
    }

    if (this.grow < 0.06 && !this.dead) {
      const r = 8.6 + Math.sin(this.t * 3) * 0.7;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 3.4);
      g.addColorStop(0, U.rgba(col, 0.5));
      g.addColorStop(1, U.rgba(col, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r * 3.4, 0, TAU);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = col;
      ctx.shadowColor = col;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TAU);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.fillStyle = 'rgba(255,255,255,.55)';
      ctx.beginPath();
      ctx.arc(-r * 0.3, -r * 0.32, r * 0.3, 0, TAU);
      ctx.fill();

      if (this.anim === 'respawn') {
        const k = U.clamp(this.at / 0.55, 0, 1);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = U.rgba('#ffffff', 0.55 * (1 - k));
        ctx.lineWidth = 2;
        for (let i = 0; i < 10; i++) {
          const a = (i * TAU) / 10 + k * 2;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * 13, Math.sin(a) * 13);
          ctx.lineTo(Math.cos(a) * (22 + 42 * (1 - k)), Math.sin(a) * (22 + 42 * (1 - k)));
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.restore();
      return;
    }

    ctx.translate(0, -7.5);
    ctx.rotate(this.angle);

    if (this.dead) {
      const d = this.dissolve;
      ctx.globalAlpha = 1 - d;
      const J = rigJoints(this.P);
      const pts = [J.head, J.neck, J.hip, J.eL, J.hL, J.eR, J.hR, J.kL, J.fL, J.kR, J.fR];
      ctx.fillStyle = col;
      ctx.shadowColor = col;
      ctx.shadowBlur = 10;
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        for (let k = 0; k < 3; k++) {
          const a = (i * 3 + k) * 1.7;
          ctx.beginPath();
          ctx.arc(p.x + Math.cos(a) * d * 26, p.y + Math.sin(a) * d * 26 - d * 14, 2.2 * (1 - d) + 0.4, 0, TAU);
          ctx.fill();
        }
      }
      ctx.shadowBlur = 0;
      ctx.restore();
      return;
    }

    let sx = 1;
    let sy = 1;
    if (this.anim === 'land') {
      const k = U.clamp(1 - this.at / 0.22, 0, 1);
      sy = 1 - 0.24 * k;
      sx = 1 + 0.18 * k;
    } else if (this.anim === 'jump') {
      const k = U.clamp(1 - this.at / 0.16, 0, 1);
      sy = 1 + 0.2 * k;
      sx = 1 - 0.12 * k;
    }
    ctx.scale(sx * U.lerp(0.55, 1, this.grow), sy * U.lerp(0.55, 1, this.grow));
    ctx.globalAlpha = U.clamp(this.grow * 1.4, 0, 1);
    drawRig(ctx, this.skin, this.P, col, this.t);
    ctx.restore();
  }
}
