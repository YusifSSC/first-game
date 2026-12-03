import { SND } from './audio';
import { drawBlock } from './blockRender';
import { FX, drawPortal } from './fx';
import { Levels } from './levels';
import { Body, Contact, SHAPES, World, addSpikes, closest } from './physics';
import { Player } from './player';
import { POSES, drawRig, pose, rigJoints } from './rig';
import { SKINS, Save } from './save';
import { CFG, GameState, HudSnapshot, PAL, SkinDef, TAU, U, WinSummary } from './types';

export interface GameCallbacks {
  onStateChange: (state: GameState) => void;
  onHud: (hud: HudSnapshot) => void;
  onIntro: (title: string) => void;
  onToast: (msg: string) => void;
  onTutorial: (tip: { text: string; x: number; y: number } | null) => void;
  onFinger: (f: { show: boolean; side: number; press: boolean }) => void;
  onWaitPortal: (waiting: boolean) => void;
  onWin: (summary: WinSummary) => void;
  onFail: (why: 'spike' | 'fall', pct: number) => void;
  onWipe: () => void;
}

interface StarEntity {
  x: number;
  y: number;
  hx: number;
  hy: number;
  ph: number;
  taken: boolean;
  bob: number;
}

interface PortalEntrance {
  x: number;
  y: number;
  t: number;
  scale: number;
  closing: boolean;
  color: string;
  variant: 'spawn' | 'abyss';
}

export class GameEngine {
  cv: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  cb: GameCallbacks;
  fx = new FX();
  world = new World();
  blocks: Body[] = [];
  stars: StarEntity[] = [];
  mb: Body[] = [];
  p: Player | null = null;
  portal: PortalEntrance | null = null;
  private spawnPos = { x: 0, y: 0, color: PAL.cyan as string };

  state: GameState = 'splash';
  token = 0;
  time = 0;
  acc = 0;
  last = 0;
  idx = 0;
  score = 0;
  gotStars = 0;
  flips = 0;
  lit = 0;
  total = 0;
  pending = false;
  killY = 500;
  killMinX = -1200;
  killMaxX = 2400;
  dpr = 1;
  W = window.innerWidth;
  H = window.innerHeight;
  bg: HTMLCanvasElement | null = null;

  cam = { x: 0, y: 0, vh: CFG.BASE_VH, scale: 1, shT: 0, shM: 0, shX: 0, shY: 0 };
  dust: { x: number; y: number; s: number; a: number; v: number }[] = [];
  sky: { fx: number; fy: number; r: number; ph: number; l: number }[] = [];
  met: { x: number; y: number; vx: number; vy: number; life: number; age: number }[] = [];
  metT = 1;
  props: {
    fx: number;
    fy: number;
    w: number;
    kind: number;
    side: number;
    man: string;
    ph: number;
    rot: number;
    bc: string;
    skin: SkinDef;
  }[];

  idle = 0;
  fOn = false;
  fT = 0;
  fSide = -1;
  wasP = false;
  tut = -1;
  praiseAt = 0;
  splashT = 0;
  rafId = 0;
  private ro: ResizeObserver | null = null;

  constructor(cv: HTMLCanvasElement, cb: GameCallbacks) {
    this.cv = cv;
    this.ctx = cv.getContext('2d')!;
    this.cb = cb;

    for (let i = 0; i < 42; i++) {
      this.dust.push({ x: Math.random(), y: Math.random(), s: U.rand(0.6, 2.2), a: U.rand(0.05, 0.18), v: U.rand(4, 16) });
    }
    for (let i = 0; i < 95; i++) {
      this.sky.push({ fx: Math.random(), fy: Math.random(), r: U.rand(0.5, 1.9), ph: U.rand(0, TAU), l: U.rand(0.2, 1) });
    }
    this.props = [
      { fx: 0.2, fy: 0.2, w: 118, kind: 0, side: 1, man: '#ffffff', ph: 0.4, rot: -0.05, bc: PAL.cyan, skin: SKINS.get('kitsune') },
      { fx: 0.77, fy: 0.36, w: 134, kind: 1, side: -1, man: '#eaf1ff', ph: 1.7, rot: 0.04, bc: PAL.pink, skin: SKINS.get('ronin') },
      { fx: 0.27, fy: 0.6, w: 110, kind: 2, side: 1, man: '#ffe3f3', ph: 3.1, rot: -0.03, bc: PAL.purple, skin: SKINS.get('angel') },
      { fx: 0.76, fy: 0.82, w: 118, kind: 3, side: -1, man: '#e6ffe0', ph: 4.6, rot: 0.05, bc: PAL.lime, skin: SKINS.get('shadow') },
    ];
  }

  init() {
    Save.load();
    this.resize();
    this.menuScene();
    if (typeof ResizeObserver !== 'undefined') {
      this.ro = new ResizeObserver(() => this.resize());
      this.ro.observe(this.cv);
    }
    // ~6.8s studio intro: flicker + light sweep + white neon stickman run & wave
    this.splashT = window.setTimeout(() => this.endSplash(), 6800);
    this.last = performance.now();
    const loop = (t: number) => {
      this.rafId = requestAnimationFrame(loop);
      try {
        this.frame(t);
      } catch (err) {
        console.error('GLOWIX frame error:', err);
      }
    };
    this.rafId = requestAnimationFrame(loop);
  }

  destroy() {
    clearTimeout(this.splashT);
    cancelAnimationFrame(this.rafId);
    this.ro?.disconnect();
    this.ro = null;
  }

  setState(s: GameState) {
    this.state = s;
    if (s === 'play' || s === 'paused' || s === 'win' || s === 'fail') {
      SND.setMusicMode('play');
    } else {
      SND.setMusicMode('menu');
    }
    this.cb.onStateChange(s);
  }

  endSplash() {
    if (this.state !== 'splash') return;
    clearTimeout(this.splashT);
    SND.init();
    SND.play('open');
    this.setState('menu');
  }

  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.round(this.cv.clientWidth || window.innerWidth || 0);
    const h = Math.round(this.cv.clientHeight || window.innerHeight || 0);
    if (w < 2 || h < 2) {
      this.W = 0;
      this.H = 0;
      this.bg = null;
      return;
    }
    this.W = w;
    this.H = h;
    this.cv.width = Math.max(1, Math.round(w * this.dpr));
    this.cv.height = Math.max(1, Math.round(h * this.dpr));
    this.bg = null;
    if (this.cam.vh > 0) {
      this.cam.scale = this.H / this.cam.vh;
    }
  }

  menuScene() {
    this.mb = [];
    const defs = [SHAPES.dia(120, 90), SHAPES.hex(70), SHAPES.ball(56)];
    const cols = [PAL.magenta, PAL.yellow, PAL.cyan];
    const pos = [
      [60, -500],
      [430, -220],
      [200, -30],
    ];
    for (let i = 0; i < 3; i++) {
      const b = new Body(
        Object.assign(
          {
            x: pos[i][0],
            y: pos[i][1],
            color: cols[i],
            lit: true,
            angle: U.rand(0, TAU),
            av: U.rand(-0.12, 0.12),
            magnet: i === 2,
          },
          defs[i]
        )
      );
      b.alpha = 0.94;
      b.sleeping = false;
      b.invM = 0;
      b.invI = 0;
      this.mb.push(b);
    }
  }

  triggerPortal() {
    if (this.state !== 'play' || !this.p || this.p.state !== 'wait') return;
    this.cb.onWaitPortal(false);
    this.p.state = 'portal';
    this.p.portalT = 0;
    this.p.vx = 0;
    this.p.vy = 45;
    this.portal = {
      x: this.spawnPos.x,
      y: this.spawnPos.y,
      t: 0,
      scale: 0.15,
      closing: false,
      color: this.spawnPos.color,
      variant: 'spawn',
    };
    SND.play('respawn');
    this.fx.bloom(this.spawnPos.x, this.spawnPos.y, PAL.cyan, 175, 0.58);
    this.fx.pins(this.spawnPos.x, this.spawnPos.y, ['#ffffff', PAL.cyan, PAL.teal], 24, 280);
  }

  press(d: number) {
    if (this.state === 'play' && this.p) {
      if (this.p.state === 'wait') {
        this.triggerPortal();
        return;
      }
      if (this.p.state === 'portal') return;
      this.idle = 0;
      this.p.press(d);
    }
  }

  playContinue() {
    let i = U.clamp(Save.data.last || 0, 0, Save.data.unlocked - 1);
    while (i > 0 && !Levels.open(i)) i--;
    this.start(i);
  }

  start(i: number) {
    this.token++;
    this.idx = i;
    Save.data.last = i;
    Save.save();
    const def = Levels.build(i);
    this.world = new World();
    this.blocks = [];
    let maxY = 0;
    let minX = 0;
    let maxX = 0;
    this.world.onSpread = (b, px, py) => this.spread(b, px, py);

    for (const p of def.plats) {
      const sh = p.s === 'ball' || p.s === 'pent' || p.s === 'hex' ? SHAPES[p.s](p.r!) : SHAPES[p.s](p.w!, p.h!);
      const b = new Body(
        Object.assign(
          {
            x: p.x,
            y: p.y,
            angle: p.rot || 0,
            color: PAL[p.c || def.theme[0]],
            mv: p.mv || null,
            rotW: p.rotW || 0,
            fuse: p.fuse || 0,
            vanish: !!p.vanish,
            arrow: p.arrow || null,
            magnet: !!p.magnet,
            start: !!p.start,
            split4: !!p.split4,
            spin360: !!p.spin360,
            bounce: !!p.bounce,
            pulse: !!p.pulse,
            warpId: p.warpId || null,
          },
          sh
        )
      );
      addSpikes(b, p.sp);
      if (b.spin360) {
        b.anchor = true;
        b.amp = 0;
      }
      b.fuseT = b.fuse;
      this.world.bodies.push(b);
      this.blocks.push(b);
      const rad = p.w ? p.w / 2 : p.r || 40;
      minX = Math.min(minX, p.x - rad);
      maxX = Math.max(maxX, p.x + rad);
      maxY = Math.max(maxY, p.y + (p.h ? p.h / 2 : p.r || 40));
    }

    this.killY = maxY + 360;
    this.killMinX = minX - 380;
    this.killMaxX = maxX + 380;
    this.stars = def.stars.map((s, k) => ({ x: s.x, y: s.y, hx: s.x, hy: s.y, ph: k * 2.1, taken: false, bob: 0 }));
    this.total = this.blocks.length;
    this.lit = 0;
    this.score = 0;
    this.gotStars = 0;
    this.flips = 0;
    this.pending = false;

    const b0 = this.blocks[0];
    b0.anchor = false;
    b0.lit = false;
    b0.litT = 0;
    b0.amp = 5.5;

    const topY = b0.shape === 'circle' ? b0.y - b0.r : b0.y + Math.min(...(b0.verts || [[0, -16]]).map((v) => v[1]));
    const spawnY = topY - 145;
    this.spawnPos = { x: b0.x, y: spawnY, color: b0.color };

    // Ensure zero platforms or stars overlap the portal spawn capsule above the start block
    for (const b of this.blocks) {
      if (b === b0) continue;
      if (Math.abs(b.x - b0.x) < b.boundR + 96 && b.y + b.boundR > spawnY - 104 && b.y - b.boundR < topY + 28) {
        const pushSide = b.x >= b0.x ? 1 : -1;
        const shiftX = (b.boundR + 112 - Math.abs(b.x - b0.x)) * pushSide;
        b.x += shiftX;
        b.baseX += shiftX;
        b.hx += shiftX;
      }
    }
    for (const s of this.stars) {
      if (Math.hypot(s.x - b0.x, s.y - spawnY) < 92) {
        const dir = s.x >= b0.x ? 1 : -1;
        s.x += dir * 108;
        s.hx = s.x;
      }
    }

    this.p = new Player(this, b0.x, spawnY, SKINS.get(Save.data.skin));
    this.p.trailStyle = Save.data.trail;
    this.p.state = 'wait';
    this.p.portalT = 0;
    this.p.vx = 0;
    this.p.vy = 0;
    this.p.cling = null;
    this.p.setTint(b0.color);

    this.portal = null;

    this.fx.clear();
    this.acc = 0;
    this.idle = 0;
    this.tut = i === 0 ? 0 : -1;
    this.praiseAt = 0;
    if (this.fOn) {
      this.fOn = false;
      this.cb.onFinger({ show: false, side: 0, press: false });
    }

    this.cam.x = b0.x;
    this.cam.y = topY - 95;
    this.cam.vh = CFG.BASE_VH;
    this.cam.scale = this.H / this.cam.vh;

    this.setState('play');
    this.cb.onWipe();
    this.cb.onWaitPortal(true);
    this.cb.onHud({ levelIdx: i, stars: 0, lit: 0, total: this.total });
    this.cb.onIntro(`LEVEL ${i + 1}`);
    if (def.helper) {
      setTimeout(() => {
        if (this.state === 'play') this.cb.onToast('RELIEF LEVEL · FIND THE >< BLOCK');
      }, 950);
    }
  }

  restart() {
    this.start(this.idx);
  }

  next() {
    const n = this.idx + 1;
    if (n >= Levels.count) {
      this.toMenu();
      return;
    }
    if (n >= 20 && Save.totalStars() < 50) {
      this.cb.onToast(`COLLECT 50★ (${Save.totalStars()}/50)`);
      this.toMenu();
      return;
    }
    this.start(n);
  }

  pause() {
    if (this.state !== 'play') return;
    this.setState('paused');
  }

  resume() {
    if (this.state !== 'paused') return;
    this.acc = 0;
    this.setState('play');
  }

  toMenu() {
    this.token++;
    this.tut = -1;
    this.cb.onTutorial(null);
    this.cb.onWaitPortal(false);
    this.setState('menu');
  }

  touch(b: Body, c: Contact, ivx: number, ivy: number) {
    const firstLight = !b.lit;
    if (firstLight) {
      this.light(b, c.px, c.py, ivx, ivy, false);
    } else {
      const s = Math.hypot(ivx, ivy);
      if (s > 110) {
        b.wake();
        b.impulse(ivx * CFG.HIT_K2 * b.mass, ivy * CFG.HIT_K2 * b.mass, c.px, c.py);
        this.fx.dots(c.px, c.py, b.color, 10, 210, 0.45, 2.4, 300);
        SND.play('boing');
      }
    }

    if (b.arrow && !b.removed && this.p) {
      const cosA = Math.cos(b.angle);
      const sinA = Math.sin(b.angle);
      const rx = b.arrow[0] * cosA - b.arrow[1] * sinA;
      const ry = b.arrow[0] * sinA + b.arrow[1] * cosA;
      const len = Math.hypot(rx, ry) || 1;
      const ax = rx / len;
      const ay = ry / len;
      const spd = 460;
      this.p.rocketVx = ax * spd;
      this.p.rocketVy = ay * spd;
      this.p.rocketT = 0.54;
      this.p.vx = this.p.rocketVx;
      this.p.vy = this.p.rocketVy;
      this.p.x += ax * 14;
      this.p.y += ay * 14;
      this.p.state = 'air';
      this.p.cling = null;
      this.p.airJumps = 1;
      this.p.ignore = b;
      this.p.ignoreT = 0.36;
      this.p.facing = ax >= 0 ? 1 : -1;
      this.p.setAnim('jump');
      SND.play('rocket');
      this.fx.bloom(b.x, b.y, PAL.yellow, 140, 0.45);
      this.fx.pins(this.p.x, this.p.y, [PAL.yellow, PAL.cyan, '#ffffff'], 24, 300);
      this.fx.text(b.x, b.y - 38, 'ROCKET!', PAL.yellow, 18);
    } else if (b.bounce && !b.removed && this.p) {
      this.p.vx = U.clamp(this.p.vx * 0.7, -260, 260);
      this.p.vy = -790;
      this.p.state = 'air';
      this.p.cling = null;
      this.p.airJumps = 1;
      this.p.ignore = b;
      this.p.ignoreT = 0.25;
      this.p.setAnim('jump');
      SND.play('bounce');
      this.fx.ring(b.x, b.y, b.color, 10, 96, 0.4, 4);
      this.fx.text(b.x, b.y - 36, 'BOUNCE!', b.color, 18);
    }

    if (b.warpId && !b.removed && this.p && this.p.warpCooldown <= 0) {
      const twin = this.blocks.find((o) => o !== b && !o.removed && o.warpId === b.warpId);
      if (twin) {
        this.p.warpCooldown = 0.65;
        this.fx.burst(this.p.x, this.p.y, b.color, 0.9);
        const topTwin =
          twin.shape === 'circle'
            ? twin.y - twin.r
            : twin.y + Math.min(...(twin.verts || [[0, -20]]).map((v) => v[1]));
        this.p.x = twin.x;
        this.p.y = topTwin - CFG.R - 14;
        this.p.vx = 0;
        this.p.vy = -260;
        this.p.state = 'air';
        this.p.cling = null;
        this.p.airJumps = 1;
        this.p.ignore = twin;
        this.p.ignoreT = 0.3;
        SND.play('warp');
        this.fx.burst(this.p.x, this.p.y, twin.color, 1.1);
        this.fx.text(this.p.x, this.p.y - 40, 'WARP!', twin.color, 18);
        if (!twin.lit) {
          this.light(twin, twin.x, twin.y, 0, 120, true);
        }
      }
    }

    b.touched = true;
  }

  private triggerSplit4(b: Body) {
    b.removed = true;
    SND.play('split');
    this.fx.burst(b.x, b.y, b.color, 1.35);
    this.fx.text(b.x, b.y - 44, '4-SPLIT!', PAL.cyan, 20);

    const sz = Math.max(36, Math.min(48, b.boundR * 0.56));
    const dirs: [number, number][] = [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ];
    const cols = [b.color, PAL.cyan, PAL.magenta, PAL.lime];

    for (let k = 0; k < 4; k++) {
      const [dx, dy] = dirs[k];
      const sh = k % 2 === 0 ? SHAPES.dia(sz * 1.15, sz * 0.9) : SHAPES.square(sz * 0.88);
      const child = new Body(
        Object.assign(
          {
            x: b.x + dx * (sz * 0.65),
            y: b.y + dy * (sz * 0.55),
            vx: dx * U.rand(185, 250),
            vy: dy * U.rand(155, 225) - 55,
            angle: U.rand(0, TAU),
            av: dx * U.rand(2.5, 5.2),
            color: cols[k],
            lit: true,
            sleeping: false,
            isSplitChild: true,
            passiveSplit: true,
            freeT: 1.4,
          },
          sh
        )
      );
      child.litT = 0;
      child.invM = 1 / child.mass;
      child.invI = 1 / child.I;
      this.world.bodies.push(child);
      this.blocks.push(child);
      this.fx.burst(child.x, child.y, cols[k], 0.6);
    }

    if (this.p) {
      this.p.vy = -440;
      this.p.vx = U.clamp(this.p.vx, -220, 220);
      this.p.state = 'air';
      this.p.cling = null;
      this.p.airJumps = 1;
      this.p.setAnim('jump');
    }
    this.cb.onHud({ levelIdx: this.idx, stars: this.gotStars, lit: this.lit, total: this.total });
    if (this.lit >= this.total) {
      this.cb.onToast('ALL BLOCKS LIT!');
      this.pending = true;
    }
  }

  light(b: Body, px: number, py: number, ivx?: number, ivy?: number, sp = false) {
    if (b.lit || b.removed) return;
    b.lit = true;
    b.litT = 0;
    b.wake();
    this.lit++;
    this.score += sp ? 25 : 50;

    if (b.split4) {
      this.triggerSplit4(b);
      return;
    }

    if (b.spin360) {
      b.spin360Active = true;
      b.spin360Speed = 1.24;
      b.spin360Dir = ivx && ivx < 0 ? -1 : 1;
      SND.play('spin360');
      this.fx.ring(b.x, b.y, b.color, b.boundR * 0.45, b.boundR * 1.15, 0.5, 4);
      this.fx.text(b.x, b.y - 38, '360° SPIN!', b.color, 18);
    } else if (b.pulse) {
      SND.play('pulse');
      this.fx.ring(b.x, b.y, b.color, 12, 260, 0.55, 5);
      this.fx.text(b.x, b.y - 38, 'PULSE!', b.color, 18);
      for (const o of this.blocks) {
        if (o === b || o.removed) continue;
        const dx = o.x - b.x;
        const dy = o.y - b.y;
        const d = Math.hypot(dx, dy);
        if (d < 360 && d > 1) {
          o.wake();
          o.freeT = Math.max(o.freeT, 0.85);
          const f = 320 * (1 - d / 360) * o.mass;
          o.impulse((dx / d) * f, (dy / d) * f, o.x, o.y);
        }
      }
    } else {
      SND.play(sp ? 'spread' : 'light', { i: this.lit });
    }

    if (!sp && ivx !== undefined && ivy !== undefined && !b.start && !b.spin360) {
      const s = Math.hypot(ivx, ivy) || 1;
      const f = s * CFG.HIT_K * b.mass;
      b.impulse((ivx / s) * f, (ivy / s) * f, px, py);
    }

    if (sp) {
      this.fx.bloom(px, py, b.color, 120, 0.42);
      this.fx.pins(px, py, [b.color, '#ffffff'], 22, 320);
      this.fx.confetti(px, py, [b.color, '#ffffff', PAL.gold], 10, 280);
      this.fx.ring(px, py, b.color, 6, 60, 0.4, 3);
    } else {
      this.fx.burst(px, py, b.color, 1.2);
    }

    if (b.magnet) {
      b.magnetT = CFG.MAG_T;
      SND.play('magnet');
      this.fx.inward(b.x, b.y, b.color, CFG.MAG_R * 0.5);
      this.fx.ring(b.x, b.y, b.color, CFG.MAG_R * 0.5, b.boundR, 0.7, 5);
      this.cb.onToast('MAGNET! BLOCKS PULLED IN');
      for (const o of this.blocks) {
        if (o !== b && !o.removed && Math.hypot(o.x - b.x, o.y - b.y) < CFG.MAG_R) {
          o.wake();
          o.freeT = CFG.MAG_T + 0.5;
        }
      }
    }

    this.cb.onHud({ levelIdx: this.idx, stars: this.gotStars, lit: this.lit, total: this.total });

    if (!sp && !b.start && this.time > this.praiseAt && this.p) {
      this.praiseAt = this.time + 2.4;
      this.fx.text(
        this.p.x,
        this.p.y - 64,
        U.pick(['NICE!', 'AMAZING!', 'BEAUTIFUL!', 'GREAT!', 'KEEP JUMPING']),
        '#ffffff',
        20
      );
      SND.play('praise');
    }

    if (this.tut === 2 && this.lit >= this.total) this.tut = -1;
    if (this.lit >= this.total) {
      this.cb.onToast('ALL BLOCKS LIT!');
      this.pending = true;
    }
  }

  spread(b: Body, px: number, py: number) {
    this.light(b, px, py, undefined, undefined, true);
  }

  onJump(p: Player, _dir: number, air: boolean) {
    SND.play(air ? 'double' : 'jump');
    this.fx.dots(p.x, p.y + CFG.R * 0.6, '#ffffff', air ? 16 : 10, air ? 220 : 160, 0.45, 2.4, 300);
    this.fx.confetti(p.x, p.y, [p.col(), '#ffffff'], air ? 10 : 5, 220);
    if (air) {
      this.flips++;
      this.score += 25;
      this.fx.text(p.x, p.y - 48, 'DOUBLE JUMP!', '#ffffff', 20);
      this.fx.ring(p.x, p.y, PAL.cyan, 6, 52, 0.4, 3);
      this.fx.pins(p.x, p.y, [PAL.cyan, '#ffffff'], 20, 280);
      if (this.tut === 1) {
        this.tut = 2;
        this.cb.onToast('GREAT! DOUBLE JUMP AGAIN');
      }
    } else if (this.tut === 0) {
      this.tut = 1;
    }
  }

  onAttach(p: Player, b: Body, top: boolean) {
    if (this.portal && !this.portal.closing) {
      this.portal.closing = true;
    }
    SND.play(top ? 'land' : 'cling');
    this.fx.dots(p.x, p.y + CFG.R * 0.5, b.color, 16, 200, 0.5, 2.8, 350);
    this.fx.ring(p.x, p.y, b.color, 6, 42, 0.4, 3);
    this.fx.confetti(p.x, p.y + CFG.R * 0.4, [b.color, '#ffffff'], 7, 190);
  }

  onStar(s: StarEntity) {
    this.gotStars++;
    this.score += 100;
    SND.play('star', { i: this.gotStars - 1 });
    this.fx.pins(s.x, s.y, [PAL.gold, '#ffffff', PAL.cyan], 30, 360);
    this.fx.confetti(s.x, s.y, [PAL.gold, '#ffffff', PAL.cyan], 16, 300);
    this.fx.bloom(s.x, s.y, PAL.gold, 130, 0.45);
    this.fx.text(s.x, s.y - 20, '+100', PAL.gold);
    this.cb.onHud({ levelIdx: this.idx, stars: this.gotStars, lit: this.lit, total: this.total });
  }

  explode(b: Body) {
    b.removed = true;
    SND.play('boom');
    this.cam.shT = 0.4;
    this.cam.shM = 9;
    this.fx.pins(b.x, b.y, [b.color, PAL.yellow, '#ffffff'], 52, 620);
    this.fx.confetti(b.x, b.y, [b.color, PAL.yellow, '#ffffff'], 26, 460);
    this.fx.bloom(b.x, b.y, b.color, 270, 0.6);

    for (const o of this.world.bodies) {
      if (o.removed || o === b || o.sleeping || o.kind !== 'block') continue;
      const dx = o.x - b.x;
      const dy = o.y - b.y;
      const d = Math.hypot(dx, dy);
      if (d < 240 && d > 1) {
        o.freeT = Math.max(o.freeT, 0.9);
        o.impulse((dx / d) * 330 * (1 - d / 240) * o.mass, (dy / d) * 330 * (1 - d / 240) * o.mass, o.x, o.y);
      }
    }

    const p = this.p;
    if (p) {
      const dx = p.x - b.x;
      const dy = p.y - b.y;
      const d = Math.hypot(dx, dy);
      if (d < 220 && d > 1) {
        p.vx += (dx / d) * 380 * (1 - d / 220);
        p.vy += (dy / d) * 380 * (1 - d / 220);
        if (p.cling === b) {
          p.state = 'air';
          p.cling = null;
          p.setAnim('fall');
        }
      }
    }
  }

  shatter() {
    const p = this.p;
    if (!p) return;
    const cols = [p.col(), PAL.cyan, PAL.magenta, PAL.gold, PAL.lime, '#ffffff'];
    this.world.arena = { x0: p.x - 560, x1: p.x + 560, floor: this.killY };
    this.fx.bloom(p.x, p.y, p.col(), 250, 0.6);
    this.fx.pins(p.x, p.y, cols, 46, 500);
    this.fx.confetti(p.x, p.y, cols, 28, 420);
    for (let i = 0; i < 20; i++) {
      const a = U.rand(0, TAU);
      const s = U.rand(240, 600);
      const d = new Body({
        x: p.x + U.rand(-8, 8),
        y: p.y + U.rand(-8, 8),
        shape: 'circle',
        r: U.rand(4, 8),
        kind: 'debris',
        color: cols[i % cols.length],
        rest: 0.88,
        fric: 0.05,
        sleeping: false,
        vx: Math.cos(a) * s,
        vy: -Math.abs(Math.sin(a) * s) - 140,
        av: U.rand(-10, 10),
      });
      d.invM = 1 / d.mass;
      d.invI = 1 / d.I;
      this.world.bodies.push(d);
    }
  }

  win() {
    if (this.state !== 'play' || !this.p) return;
    this.setState('win');
    this.pending = false;
    this.tut = -1;
    this.cb.onTutorial(null);
    this.cb.onWaitPortal(false);
    this.p.win = true;
    this.p.form = 'stick';
    this.p.setAnim('win');
    this.score += 300;
    const res = Save.result(this.idx, this.gotStars, this.score, Levels.count);
    SND.play('win');
    this.cam.shT = 0.25;
    this.cam.shM = 3;
    const p = this.p;
    const tk = this.token;
    for (let i = 0; i < 3; i++) {
      setTimeout(() => {
        if (this.token !== tk) return;
        const c = [PAL.cyan, PAL.pink, PAL.gold][i];
        this.fx.pins(p.x + U.rand(-90, 90), p.y - U.rand(30, 140), [c, '#ffffff', PAL.gold], 38, 440);
        this.fx.waves(p.x, p.y - U.rand(20, 120), [c, PAL.magenta, PAL.cyan], 18, 470);
        this.fx.confetti(p.x, p.y - U.rand(10, 90), [c, '#ffffff', PAL.gold, PAL.magenta], 24, 400);
        this.fx.bloom(p.x, p.y, c, 210, 0.6);
      }, i * 220);
    }
    const gate = this.idx + 1 >= 20 && this.idx + 1 < Levels.count && Save.totalStars() < 50;
    const d: WinSummary = {
      idx: this.idx,
      stars: this.gotStars,
      lit: this.lit,
      flips: this.flips * 25,
      score: this.score,
      newBest: res.newBest,
      gate,
    };
    setTimeout(() => {
      if (this.token === tk && this.state === 'win') this.cb.onWin(d);
    }, 1750);
  }

  fail(why: 'spike' | 'fall') {
    if (this.state !== 'play' || !this.p) return;
    this.setState('fail');
    this.p.dead = true;
    this.tut = -1;
    this.cb.onTutorial(null);
    this.cb.onWaitPortal(false);
    if (this.portal && this.portal.variant === 'abyss') {
      this.portal.closing = true;
    }
    if (why === 'spike') {
      this.shatter();
      SND.play('death');
      this.cam.shT = 0.45;
      this.cam.shM = 12;
    } else {
      // Pure void-portal absorption: no explosion shatter or old death SFX
      this.cam.shT = 0;
      this.cam.shM = 0;
    }
    const pct = Math.round((this.lit / Math.max(1, this.total)) * 100);
    const tk = this.token;
    setTimeout(() => {
      if (this.token === tk && this.state === 'fail') this.cb.onFail(why, pct);
    }, why === 'fall' ? 880 : 1250);
  }

  step(dt: number) {
    if (!this.p) return;
    if (this.p.state !== 'wait' && this.p.state !== 'portal' && this.p.state !== 'abyss') {
      this.idle += dt;
    }

    if (this.portal) {
      this.portal.t += dt;
      if (this.portal.closing) {
        this.portal.scale = Math.max(0, this.portal.scale - dt * 2.4);
        if (this.portal.scale <= 0) this.portal = null;
      } else {
        this.portal.scale = U.damp(this.portal.scale, 1.08, 10, dt);
      }
    }

    for (const b of this.blocks) {
      if (b.removed) continue;
      b.litT += dt;
      if (b.sleeping) continue;
      if (b.magnetT > 0) {
        b.magnetT -= dt;
        if (Math.random() < dt * 30) this.fx.inward(b.x, b.y, b.color, CFG.MAG_R * 0.42);
        for (const o of this.blocks) {
          if (o === b || o.removed) continue;
          const dx = b.x - o.x;
          const dy = b.y - o.y;
          const d = Math.hypot(dx, dy);
          if (d < CFG.MAG_R && d > b.boundR + o.boundR * 0.6) {
            o.wake();
            o.freeT = Math.max(o.freeT, 0.25);
            const f = 1150 * (1 - d / CFG.MAG_R) + 280;
            o.force((dx / d) * f * o.mass, (dy / d) * f * o.mass, dt);
            o.vx *= Math.exp(-1.1 * dt);
            o.vy *= Math.exp(-1.1 * dt);
          }
        }
      }
      if (b.rocketT > 0 && b.arrow) {
        b.rocketT -= dt;
        const c = Math.cos(b.angle);
        const s = Math.sin(b.angle);
        const ax = b.arrow[0] * c - b.arrow[1] * s;
        const ay = b.arrow[0] * s + b.arrow[1] * c;
        b.force(ax * b.mass * 2200, ay * b.mass * 2200, dt);
        this.fx.add({
          t: 'pin',
          x: b.x - ax * 30,
          y: b.y - ay * 30,
          vx: -ax * U.rand(160, 320) + U.rand(-50, 50),
          vy: -ay * U.rand(160, 320) + U.rand(-50, 50),
          life: 0.4,
          size: U.rand(1.5, 3.2),
          col: PAL.yellow,
          grav: 0,
        });
      }
      if (b.touched && b.fuse > 0) {
        b.fuseT -= dt;
        b.alpha = b.vanish
          ? U.clamp(b.fuseT / b.fuse, 0, 1)
          : 0.6 + 0.4 * Math.sin(b.t * (14 + 30 * (1 - U.clamp(b.fuseT / b.fuse, 0, 1))));
        if (b.fuseT <= 0) this.explode(b);
      }
    }

    if (Math.random() < dt * 20) {
      const b = this.blocks[Math.floor(Math.random() * this.blocks.length)];
      if (b && !b.removed && b.lit) {
        this.fx.add({
          t: 'dot',
          x: b.x + U.rand(-26, 26),
          y: b.y + U.rand(-26, 14),
          vx: U.rand(-18, 18),
          vy: U.rand(-40, -14),
          life: U.rand(0.8, 1.6),
          size: U.rand(1, 2.6),
          col: b.color,
          grav: -16,
        });
      }
    }

    if (Math.random() < dt * 10) {
      const b = this.blocks[Math.floor(Math.random() * this.blocks.length)];
      if (b && !b.removed && !b.lit) {
        this.fx.add({
          t: 'dot',
          x: b.x + U.rand(-30, 30),
          y: b.y + U.rand(-30, 30),
          vx: U.rand(-8, 8),
          vy: U.rand(-12, -3),
          life: U.rand(0.7, 1.4),
          size: U.rand(0.7, 1.6),
          col: b.color,
          grav: -8,
        });
      }
    }

    if (Math.random() < dt * 14) {
      const a = U.rand(0, TAU);
      const d = U.rand(120, 520);
      this.fx.add({
        t: 'dot',
        x: this.p.x + Math.cos(a) * d,
        y: this.p.y + Math.sin(a) * d,
        vx: U.rand(-14, 14),
        vy: U.rand(-26, -6),
        life: U.rand(0.8, 1.8),
        size: U.rand(0.8, 2),
        col: U.pick([PAL.cyan, PAL.pink, PAL.gold, '#ffffff']),
        grav: -14,
      });
    }

    this.world.step(dt);
    this.p.step(dt);
    const p = this.p;
    if (p.rocketT > 0) {
      const sp = Math.hypot(p.rocketVx, p.rocketVy) || 1;
      const bx = -p.rocketVx / sp;
      const by = -p.rocketVy / sp;
      for (let k = 0; k < 2; k++) {
        this.fx.add({
          t: k === 0 ? 'pin' : 'dot',
          x: p.x + bx * 14 + U.rand(-5, 5),
          y: p.y + by * 14 + U.rand(-5, 5),
          vx: bx * U.rand(120, 260) + U.rand(-45, 45),
          vy: by * U.rand(120, 260) + U.rand(-45, 45),
          life: U.rand(0.24, 0.44),
          size: U.rand(1.8, 3.8),
          col: U.pick([PAL.yellow, PAL.orange, PAL.cyan, '#ffffff']),
          grav: 0,
        });
      }
    }

    for (const s of this.stars) {
      if (s.taken) continue;
      s.bob = Math.sin(this.time * 2.4 + s.ph) * 4;
      const dx = p.x - s.x;
      const dy = p.y - (s.y + s.bob);
      const d = Math.hypot(dx, dy);
      if (d < CFG.STAR_MAG && d > 1) {
        const pull = 1 - d / CFG.STAR_MAG;
        const sp = 90 + 540 * pull * pull;
        s.x += (dx / d) * sp * dt;
        s.y += (dy / d) * sp * dt;
        if (Math.random() < dt * 16) {
          this.fx.add({ t: 'dot', x: s.x, y: s.y, vx: U.rand(-24, 24), vy: U.rand(-24, 24), life: 0.4, size: 1.6, col: PAL.gold, grav: 0 });
        }
      } else {
        s.x = U.damp(s.x, s.hx, 1.2, dt);
        s.y = U.damp(s.y, s.hy, 1.2, dt);
      }
      if (d < CFG.R + 16) {
        s.taken = true;
        this.onStar(s);
      }
    }

    for (const b of this.blocks) {
      if (b.removed || !b.spikes.length) continue;
      const c = Math.cos(b.angle);
      const s = Math.sin(b.angle);
      for (const sp of b.spikes) {
        for (const t of sp.tris) {
          const wv = t.map((v) => [b.x + v[0] * c - v[1] * s, b.y + v[0] * s + v[1] * c]) as [number, number][];
          const cl = closest(p.x, p.y, wv);
          if ((cl.ins ? -cl.d : cl.d) < CFG.R * 0.8) {
            this.fail('spike');
            return;
          }
        }
      }
    }

    if (p.state === 'abyss') {
      if (Math.random() < dt * 20) {
        this.fx.add({
          t: 'dot',
          x: p.abyssPortal.x + U.rand(-48, 48),
          y: p.abyssPortal.y + U.rand(-16, 10),
          vx: (p.abyssPortal.x - p.x) * 0.35,
          vy: U.rand(-160, -70),
          life: 0.46,
          size: 2.0,
          col: U.pick([PAL.purple, PAL.magenta, PAL.red]),
          grav: 0,
        });
      }
      this.camera(dt);
      if (p.y >= p.abyssPortal.y - 6 || p.abyssT >= 1.25) {
        this.fx.ring(p.abyssPortal.x, p.abyssPortal.y, PAL.purple, 10, 130, 0.55, 3.5);
        this.fail('fall');
      }
      return;
    }

    if (p.y > this.killY - 140 || p.x < this.killMinX || p.x > this.killMaxX) {
      const px = p.x;
      const py = p.y + 235;
      p.state = 'abyss';
      p.abyssT = 0;
      p.cling = null;
      p.rocketT = 0;
      p.form = 'stick';
      p.grow = 1;
      p.vy = Math.min(Math.max(p.vy, 180), 380);
      p.setAnim('fall');
      p.abyssPortal = { x: px, y: py };
      this.portal = {
        x: px,
        y: py,
        t: 0,
        scale: 0.24,
        closing: false,
        color: PAL.red,
        variant: 'abyss',
      };
      SND.play('abyss');
      this.fx.bloom(px, py, PAL.purple, 195, 0.72);
      this.fx.ring(px, py, PAL.magenta, 14, 118, 0.52, 3.6);
      this.camera(dt);
      return;
    }
    this.camera(dt);
    if (this.pending) this.win();
  }

  camera(dt: number) {
    const p = this.p;
    if (!p) return;
    const asp = this.W / Math.max(1, this.H);

    if (p.state === 'abyss' && this.state === 'play') {
      this.cam.vh = U.damp(this.cam.vh, 430, 3.2, dt);
      this.cam.scale = this.H / this.cam.vh;
      this.cam.x = U.damp(this.cam.x, p.abyssPortal.x, 5.5, dt);
      this.cam.y = U.damp(this.cam.y, U.lerp(p.y, p.abyssPortal.y, 0.45), 6.0, dt);
      this.cam.shX = 0;
      this.cam.shY = 0;
      return;
    }

    if (this.state === 'win' || this.state === 'fail') {
      let x0 = p.x - 160;
      let x1 = p.x + 160;
      let y0 = p.y - 160;
      let y1 = p.y + 160;
      for (const b of this.blocks) {
        if (b.removed) continue;
        const a = b.aabb();
        x0 = Math.min(x0, a.x0);
        x1 = Math.max(x1, a.x1);
        y0 = Math.min(y0, a.y0);
        y1 = Math.max(y1, a.y1);
      }
      const pad = 210;
      const sx = x1 - x0 + pad * 2;
      const sy = y1 - y0 + pad * 2;
      const targetVh = U.clamp(Math.max(sy, sx / asp), 780, CFG.MAX_VH);
      this.cam.vh = U.damp(this.cam.vh, targetVh, 2.0, dt);
      this.cam.scale = this.H / this.cam.vh;
      const cx = (x0 + x1) / 2;
      const cy = (y0 + y1) / 2;
      this.cam.x = U.damp(this.cam.x, cx, 2.5, dt);
      this.cam.y = U.damp(this.cam.y, cy, 2.5, dt);
      this.cam.shT = Math.max(0, this.cam.shT - dt);
      const k = this.cam.shT > 0 ? this.cam.shM * this.cam.shT : 0;
      this.cam.shX = U.rand(-k, k);
      this.cam.shY = U.rand(-k, k);
      return;
    }

    const downReach = p.y < -220 ? Math.min(520, 220 + Math.abs(p.y + 220) * 0.52) : 165;
    let x0 = p.x - 140;
    let x1 = p.x + 140;
    let y0 = p.y - 190;
    let y1 = p.y + downReach;

    const unlit = this.blocks.filter((b) => !b.removed && !b.lit);
    const activePlay = p.state !== 'wait' && p.state !== 'portal';
    const focusLastUnlit = activePlay && unlit.length > 0 && unlit.length <= 2;

    for (const b of this.blocks) {
      if (b.removed) continue;
      const isLastTarget = focusLastUnlit && !b.lit;
      const isLowerUnlit = activePlay && !b.lit && b.y > p.y && b.y - p.y < 1050;
      const dx = Math.abs(b.x - p.x);
      const dy = b.y - p.y;
      if (!isLastTarget && !isLowerUnlit && !(dx < 620 && dy > -540 && dy < 760)) continue;
      const a = b.aabb();
      x0 = Math.min(x0, a.x0);
      x1 = Math.max(x1, a.x1);
      y0 = Math.min(y0, a.y0);
      y1 = Math.max(y1, a.y1);
    }

    const pad = focusLastUnlit ? 145 : 105;
    const sx = x1 - x0 + pad * 2;
    const sy = y1 - y0 + pad * 2;
    const maxActiveVh = focusLastUnlit ? 2600 : 1780;
    const targetVh = U.clamp(Math.max(sy, sx / asp), CFG.BASE_VH, maxActiveVh);
    this.cam.vh = U.damp(this.cam.vh, targetVh, 2.7, dt);
    this.cam.scale = this.H / this.cam.vh;

    const midX = (x0 + x1) / 2;
    const midY = (y0 + y1) / 2;
    const tx = focusLastUnlit ? U.lerp(midX, p.x, 0.34) : U.lerp(midX, p.x, 0.5);
    const ty = (focusLastUnlit ? U.lerp(midY, p.y, 0.34) : U.lerp(midY, p.y, 0.48)) - this.cam.vh * 0.03;

    this.cam.x = U.damp(this.cam.x, tx, 4.6, dt);
    this.cam.y = U.damp(this.cam.y, ty, 4.6, dt);
    this.cam.shT = Math.max(0, this.cam.shT - dt);
    const k = this.cam.shT > 0 ? this.cam.shM * this.cam.shT : 0;
    this.cam.shX = U.rand(-k, k);
    this.cam.shY = U.rand(-k, k);
  }

  fingers(dt: number) {
    if (this.state !== 'play' || !this.p || this.p.state === 'wait' || this.p.state === 'portal') {
      if (this.fOn) {
        this.fOn = false;
        this.cb.onFinger({ show: false, side: 0, press: false });
      }
      return;
    }
    if (this.idle > 3) {
      if (!this.fOn) {
        this.fOn = true;
        this.fT = 0;
        this.fSide = -1;
      }
      this.fT += dt;
      const cyc = this.fT % 2;
      const side = cyc < 1 ? 0 : 1;
      const ph = cyc % 1;
      const p = ph > 0.25 && ph < 0.62;
      if (side !== this.fSide || p !== this.wasP) {
        this.fSide = side;
        this.wasP = p;
        this.cb.onFinger({ show: true, side, press: p });
      }
    } else if (this.fOn) {
      this.fOn = false;
      this.cb.onFinger({ show: false, side: 0, press: false });
    }
  }

  tutTip() {
    if (this.tut < 0 || !this.p || this.p.state === 'wait' || this.p.state === 'portal') {
      this.cb.onTutorial(null);
      return;
    }
    const c = this.cam;
    const sx = (this.p.x - c.x) * c.scale + this.W / 2;
    const sy = (this.p.y - c.y) * c.scale + this.H / 2 - 58 * c.scale;
    const text =
      this.tut === 0
        ? 'TAP RIGHT TO JUMP'
        : this.tut === 1
          ? 'TAP A SECOND TIME TO DOUBLE JUMP'
          : 'TOUCH ALL THE BLOCKS';
    this.cb.onTutorial({ text, x: sx, y: sy });
  }

  skyUpd(dt: number) {
    this.metT -= dt;
    if (this.metT <= 0) {
      this.metT = U.rand(1.2, 3.2);
      this.met.push({
        x: U.rand(0.1, 0.95) * this.W,
        y: U.rand(-0.1, 0.25) * this.H,
        vx: U.rand(-330, -150),
        vy: U.rand(190, 350),
        life: U.rand(0.7, 1.2),
        age: 0,
      });
    }
    for (let i = this.met.length - 1; i >= 0; i--) {
      const m = this.met[i];
      m.age += dt;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (m.age >= m.life) this.met.splice(i, 1);
    }
  }

  drawSky(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
    const W = this.W;
    const H = this.H;
    for (const s of this.sky) {
      const px = U.mod(s.fx * W - cx * 0.06 * s.l, W);
      const py = U.mod(s.fy * H - cy * 0.06 * s.l, H);
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(this.time * (0.6 + s.l) + s.ph));
      ctx.globalAlpha = tw * 0.7 * s.l;
      ctx.fillStyle = '#dfe8ff';
      ctx.fillRect(px - s.r, py - s.r, s.r * 2, s.r * 2);
    }
    ctx.globalAlpha = 1;
    for (const m of this.met) {
      const k = 1 - m.age / m.life;
      const g = ctx.createLinearGradient(m.x, m.y, m.x - m.vx * 0.12, m.y - m.vy * 0.12);
      g.addColorStop(0, `rgba(255,255,255,${0.85 * k})`);
      g.addColorStop(1, 'rgba(120,160,255,0)');
      ctx.strokeStyle = g;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(m.x, m.y);
      ctx.lineTo(m.x - m.vx * 0.12, m.y - m.vy * 0.12);
      ctx.stroke();
      ctx.fillStyle = `rgba(255,255,255,${0.9 * k})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, 1.8, 0, TAU);
      ctx.fill();
    }
  }

  drawSplashFX(ctx: CanvasRenderingContext2D) {
    const W = this.W;
    const H = this.H;
    const cx = W / 2;
    const cy = H * 0.45;
    const T = this.time;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Expanding studio shockwave rings
    for (let i = 0; i < 3; i++) {
      const ph = (T * 0.35 + i / 3) % 1;
      const rad = ph * Math.min(W, H) * 0.52;
      ctx.globalAlpha = (1 - ph) * 0.25;
      ctx.strokeStyle = [PAL.teal, PAL.cyan, PAL.purple][i];
      ctx.lineWidth = 2.2 * (1 - ph) + 0.5;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, TAU);
      ctx.stroke();
    }

    // Orbiting studio particles
    for (let i = 0; i < 24; i++) {
      const a = T * (0.4 + (i % 3) * 0.2) + (i * TAU) / 24;
      const rx = Math.min(W * 0.4, 290) + Math.sin(T * 1.5 + i) * 18;
      const ry = Math.min(H * 0.22, 130) + Math.cos(T * 1.2 + i) * 14;
      const px = cx + Math.cos(a) * rx;
      const py = cy + Math.sin(a) * ry;
      ctx.globalAlpha = 0.35 + 0.4 * Math.sin(T * 3 + i);
      ctx.fillStyle = i % 2 === 0 ? PAL.cyan : PAL.magenta;
      ctx.beginPath();
      ctx.arc(px, py, (i % 3) + 1.2, 0, TAU);
      ctx.fill();
    }

    ctx.restore();
  }

  drawProps(ctx: CanvasRenderingContext2D) {
    const W = this.W;
    const H = this.H;
    const sc = U.clamp(H / 950, 0.82, 1.32);
    const T = this.time;
    const ms = 0.72 * sc;
    const wide = W >= 960;
    const rr = (x: number, y: number, w: number, h: number, r: number) => {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    };

    for (const p of this.props) {
      const fx = wide ? (p.fx < 0.5 ? 0.1 : 0.9) : p.fx;
      const x = fx * W + Math.sin(T * 0.18 + p.ph) * 16;
      const y = p.fy * H + Math.sin(T * 0.7 + p.ph) * 6;
      const w = p.w * sc;
      const h = 24 * sc;
      const t = T + p.ph;
      const sd = p.side;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(p.rot + Math.sin(T * 0.35 + p.ph) * 0.03);
      ctx.strokeStyle = p.bc;
      ctx.fillStyle = U.rgba(p.bc, 0.58);
      ctx.globalAlpha = 0.24;
      ctx.lineWidth = 8 * sc;
      ctx.strokeRect(-w / 2, -h / 2, w, h);
      ctx.globalAlpha = 0.56;
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.globalAlpha = 0.96;
      ctx.lineWidth = 2.2;
      ctx.strokeRect(-w / 2, -h / 2, w, h);
      ctx.globalAlpha = 1;

      let P = POSES.idle(t);
      let sit = false;
      let ox = 0;
      if (p.kind === 0) {
        P = POSES.idle(t);
        P.uaR = 2.55 + Math.sin(t * 7) * 0.28;
        P.faR = 0.5 + Math.sin(t * 7 + 1) * 0.45;
        P.crouch = Math.sin(t * 2) * 0.3;
        ox = -w * 0.12;
      } else if (p.kind === 1) {
        P = pose({
          crouch: 13,
          lean: 0.5,
          uaL: 0.3,
          faL: 0.1,
          uaR: -1.8,
          faR: 0.2,
          thL: 1.3,
          shL: -2.2,
          thR: -1,
          shR: 2,
          headY: -1.4 + Math.sin(t * 1.6) * 0.4,
        });
        ox = -w * 0.1;
      } else if (p.kind === 2) {
        sit = true;
        P = pose({
          lean: 0.04,
          uaL: 0.4,
          faL: 0.2,
          uaR: -0.3,
          faR: -0.1,
          thL: 1.45,
          shL: -1.45 + Math.sin(t * 2.2) * 0.35,
          thR: 1.35,
          shR: -1.3 - Math.sin(t * 2.2) * 0.35,
        });
        ox = w / 2 - 6 * sc;
      } else {
        sit = true;
        P = pose({
          lean: 0.42,
          headY: 2.6 + Math.sin(t * 1.1) * 0.5,
          uaL: 0.5,
          faL: 0.9,
          uaR: 0.7,
          faR: 1,
          thL: 1.45,
          shL: -1.35,
          thR: 1.38,
          shR: -1.2,
        });
        ox = w / 2 - 6 * sc;
      }

      const J = rigJoints(P);
      const base = sit ? -J.hip.y : -Math.max(J.fL.y, J.fR.y);
      ctx.save();
      ctx.translate(sd * ox, -h / 2 + base * ms - (sit ? 1 : 0.4));
      ctx.scale(sd * ms, ms);
      drawRig(ctx, p.skin, P, p.skin.base || p.man, t, 13);
      ctx.restore();

      if (p.kind === 0) {
        const m = (T + p.ph * 3) % 8;
        if (m < 2.6) {
          const a = Math.min(1, Math.sin((Math.PI * m) / 2.6) * 3);
          const bx = sd * ox + sd * 20 * sc;
          const by = -h / 2 - 62 * sc;
          const bw = 40 * sc;
          const bh = 22 * sc;
          ctx.globalAlpha = a * 0.95;
          ctx.fillStyle = '#f4f7ff';
          rr(bx - bw / 2, by - bh / 2, bw, bh, 8 * sc);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(bx - 8 * sc, by + bh / 2 - 1);
          ctx.lineTo(bx - 14 * sc, by + bh / 2 + 8 * sc);
          ctx.lineTo(bx - 1 * sc, by + bh / 2 - 1);
          ctx.fill();
          ctx.fillStyle = '#120a34';
          ctx.font = `bold ${12 * sc}px Orbitron,sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('HI!', bx, by + 1);
        }
      } else if (p.kind === 1) {
        const sx = -w / 2 + 16 * sc;
        const len = 34 * sc + Math.sin(T * 1.1 + p.ph) * 8 * sc;
        const cy = h / 2 + len;
        ctx.globalAlpha = 0.5;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(sx, h / 2);
        ctx.lineTo(sx, cy);
        ctx.stroke();
        ctx.globalAlpha = 0.95;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(sx, cy, 2.6 * sc, 0, TAU);
        ctx.fill();
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        for (let k = 0; k < 4; k++) {
          for (const q of [-1, 1]) {
            ctx.moveTo(sx, cy);
            ctx.lineTo(sx + q * (4 + k) * sc, cy + (-2.4 + k * 1.9) * sc);
          }
        }
        ctx.stroke();
      } else if (p.kind === 2) {
        const sp = 0.5 + 0.5 * Math.sin(T * 2.4 + p.ph);
        const sx = -w / 2 + 14 * sc;
        const sy = -h / 2 - 30 * sc;
        ctx.globalAlpha = 0.4 + 0.5 * sp;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(sx - 5 * sp * sc, sy);
        ctx.lineTo(sx + 5 * sp * sc, sy);
        ctx.moveTo(sx, sy - 5 * sp * sc);
        ctx.lineTo(sx, sy + 5 * sp * sc);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (let i = 0; i < 3; i++) {
          const ph = (T * 0.3 + i / 3) % 1;
          ctx.globalAlpha = (1 - ph) * 0.8;
          ctx.font = `bold ${(9 + i * 3) * sc}px Orbitron,sans-serif`;
          ctx.fillText('z', sd * ox - sd * 10 * sc + sd * ph * 16 * sc, -h / 2 - 26 * sc - ph * 34 * sc);
        }
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  frame(t: number) {
    const cw = Math.round(this.cv.clientWidth || window.innerWidth || 0);
    const ch = Math.round(this.cv.clientHeight || window.innerHeight || 0);
    if (cw >= 2 && ch >= 2 && (cw !== this.W || ch !== this.H || this.cv.width < 2 || this.cv.height < 2)) {
      this.resize();
    }
    if (this.W < 2 || this.H < 2 || this.cv.width < 2 || this.cv.height < 2) {
      this.last = t;
      return;
    }

    const dt = Math.min(Math.max(0.001, (t - this.last) / 1000), 0.05);
    this.last = t;
    this.time += dt;
    this.skyUpd(dt);
    this.fingers(dt);
    const menuish = ['menu', 'skins', 'shop', 'settings', 'splash'].includes(this.state);

    if (this.state === 'play') {
      this.acc += dt;
      let n = 0;
      while (this.acc >= CFG.STEP && n < 6 && this.state === 'play') {
        this.step(CFG.STEP);
        this.acc -= CFG.STEP;
        n++;
      }
      if (n === 6) this.acc = 0;
      this.tutTip();
    } else if (menuish) {
      for (const b of this.mb) {
        b.angle += b.av * dt;
        b.y += Math.sin(this.time * 0.6 + b.x) * 0.15;
      }
      if (Math.random() < dt * 6) {
        this.fx.add({
          t: 'dot',
          x: U.rand(-80, 540),
          y: U.rand(-660, 90),
          vx: U.rand(-14, 14),
          vy: U.rand(-30, -8),
          life: U.rand(1.5, 3),
          size: U.rand(1, 2.6),
          col: [PAL.cyan, PAL.pink, PAL.purple, PAL.gold][Math.floor(U.rand(0, 4))],
          grav: 0,
        });
      }
    } else if ((this.state === 'win' || this.state === 'fail') && this.p) {
      this.world.step(dt);
      this.p.step(dt);
      this.camera(dt);
    }

    this.fx.update(dt);
    this.render(menuish);
  }

  render(menuish: boolean) {
    const ctx = this.ctx;
    const dpr = this.dpr;
    const W = this.W;
    const H = this.H;
    if (W < 2 || H < 2 || this.cv.width < 2 || this.cv.height < 2) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (!this.bg || this.bg.width !== this.cv.width || this.bg.height !== this.cv.height) {
      const c = document.createElement('canvas');
      c.width = this.cv.width;
      c.height = this.cv.height;
      const x = c.getContext('2d')!;
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      const g = x.createRadialGradient(W / 2, H * 0.42, 40, W / 2, H * 0.5, Math.max(W, H) * 0.85);
      g.addColorStop(0, '#1d1254');
      g.addColorStop(0.55, '#0c0630');
      g.addColorStop(1, '#040211');
      x.fillStyle = g;
      x.fillRect(0, 0, W, H);
      const neb = (px: number, py: number, r: number, col: string, al: number) => {
        const n = x.createRadialGradient(px, py, 0, px, py, r);
        n.addColorStop(0, U.rgba(col, al));
        n.addColorStop(1, U.rgba(col, 0));
        x.fillStyle = n;
        x.fillRect(px - r, py - r, r * 2, r * 2);
      };
      neb(W * 0.2, H * 0.3, Math.max(W, H) * 0.42, PAL.purple, 0.11);
      neb(W * 0.8, H * 0.6, Math.max(W, H) * 0.38, PAL.cyan, 0.09);
      this.bg = c;
    }

    if (this.bg && this.bg.width > 0 && this.bg.height > 0) {
      ctx.drawImage(this.bg, 0, 0, W, H);
    }
    const cx = menuish ? 240 : this.cam.x;
    const cy = menuish ? -280 : this.cam.y;
    this.drawSky(ctx, cx, cy);

    ctx.fillStyle = '#9fb8ff';
    for (const d of this.dust) {
      d.y -= d.v * 0.0004;
      if (d.y < -0.02) {
        d.y = 1.02;
        d.x = Math.random();
      }
      ctx.globalAlpha = d.a;
      ctx.beginPath();
      ctx.arc(d.x * W, d.y * H, d.s, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    if (this.state === 'splash') {
      this.drawSplashFX(ctx);
      return;
    }

    if (menuish) {
      const s = H / 950;
      const mx = 240;
      const my = -280;
      ctx.setTransform(dpr * s, 0, 0, dpr * s, dpr * (W / 2 - mx * 0.55 * s), dpr * (H / 2 - my * 0.55 * s));
      this.grid(ctx, mx * 0.55, my * 0.55, W / s, H / s, s);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.drawProps(ctx);
      ctx.setTransform(dpr * s, 0, 0, dpr * s, dpr * (W / 2 - mx * s), dpr * (H / 2 - my * s));
      for (const b of this.mb) drawBlock(ctx, b, this.time);
      this.fx.draw(ctx);
    } else {
      const c = this.cam;
      const s = c.scale;
      ctx.setTransform(dpr * s, 0, 0, dpr * s, dpr * (W / 2 - (c.x + c.shX) * 0.55 * s), dpr * (H / 2 - (c.y + c.shY) * 0.55 * s));
      this.grid(ctx, c.x * 0.55, c.y * 0.55, W / s, H / s, s);
      ctx.setTransform(dpr * s, 0, 0, dpr * s, dpr * (W / 2 - (c.x + c.shX) * s), dpr * (H / 2 - (c.y + c.shY) * s));

      for (const b of this.blocks) drawBlock(ctx, b, this.time);

      for (const b of this.world.bodies) {
        if (b.kind === 'debris' && !b.removed) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r * 3.5);
          g.addColorStop(0, U.rgba(b.color, 0.5));
          g.addColorStop(1, U.rgba(b.color, 0));
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r * 3.5, 0, TAU);
          ctx.fill();
          ctx.restore();
          ctx.fillStyle = b.color;
          ctx.shadowColor = b.color;
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r, 0, TAU);
          ctx.fill();
          ctx.shadowBlur = 0;
        }
      }

      if (this.portal) {
        drawPortal(ctx, this.portal.x, this.portal.y, this.portal.t, this.portal.scale, this.portal.color, this.portal.variant);
      }

      this.drawStars(ctx);
      if (this.p) this.p.draw(ctx);
      this.fx.draw(ctx);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  grid(ctx: CanvasRenderingContext2D, px: number, py: number, vw: number, vh: number, s: number) {
    if (!Number.isFinite(vw) || !Number.isFinite(vh) || s <= 0.001) return;
    const hue = (Math.sin(this.time * 0.08) + 1) / 2;
    ctx.strokeStyle = `rgba(${Math.round(U.lerp(80, 160, hue))},${Math.round(U.lerp(105, 130, hue))},${Math.round(
      U.lerp(225, 110, hue)
    )},.13)`;
    ctx.lineWidth = 1 / s;
    const g = 90;
    ctx.beginPath();
    for (let x = Math.floor((px - vw / 2) / g) * g; x < px + vw / 2 + g; x += g) {
      ctx.moveTo(x, py - vh / 2 - g);
      ctx.lineTo(x, py + vh / 2 + g);
    }
    for (let y = Math.floor((py - vh / 2) / g) * g; y < py + vh / 2 + g; y += g) {
      ctx.moveTo(px - vw / 2 - g, y);
      ctx.lineTo(px + vw / 2 + g, y);
    }
    ctx.stroke();
  }

  drawStars(ctx: CanvasRenderingContext2D) {
    for (const s of this.stars) {
      if (s.taken) continue;
      const k = 1 + 0.14 * Math.sin(this.time * 3 + s.ph);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(s.x, s.y + s.bob, 0, s.x, s.y + s.bob, 36);
      g.addColorStop(0, 'rgba(255,217,74,.45)');
      g.addColorStop(1, 'rgba(255,217,74,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(s.x, s.y + s.bob, 36, 0, TAU);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(s.x, s.y + s.bob);
      ctx.rotate(Math.sin(this.time * 0.9 + s.ph) * 0.35);
      ctx.scale(k, k);
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 13 : 5.5;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        if (i) ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,217,74,.5)';
      ctx.fill();
      ctx.shadowColor = PAL.gold;
      ctx.shadowBlur = 16;
      ctx.strokeStyle = PAL.gold;
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.restore();
    }
  }
}
