import { Body } from './physics';
import { CFG, PAL, TAU, U } from './types';

function sprite(b: Body): HTMLCanvasElement {
  const key = b.lit ? '_L' : '_U';
  if (b[key]) return b[key]!;
  const Q = Math.min(window.devicePixelRatio || 1, 1.6);
  const pad = 44;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;

  if (b.shape === 'circle') {
    x0 = -b.r;
    y0 = -b.r;
    x1 = b.r;
    y1 = b.r;
  } else if (b.verts) {
    for (const v of b.verts) {
      x0 = Math.min(x0, v[0]);
      x1 = Math.max(x1, v[0]);
      y0 = Math.min(y0, v[1]);
      y1 = Math.max(y1, v[1]);
    }
  }
  for (const s of b.spikes) {
    for (const t of s.tris) {
      for (const v of t) {
        x0 = Math.min(x0, v[0]);
        x1 = Math.max(x1, v[0]);
        y0 = Math.min(y0, v[1]);
        y1 = Math.max(y1, v[1]);
      }
    }
  }

  const w = x1 - x0 + pad * 2;
  const h = y1 - y0 + pad * 2;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w * Q);
  cv.height = Math.ceil(h * Q);
  const c = cv.getContext('2d')!;
  c.scale(Q, Q);
  c.translate(pad - x0, pad - y0);

  const path = () => {
    c.beginPath();
    if (b.shape === 'circle') c.arc(0, 0, b.r, 0, TAU);
    else if (b.verts) {
      b.verts.forEach((v, i) => (i ? c.lineTo(v[0], v[1]) : c.moveTo(v[0], v[1])));
      c.closePath();
    }
  };

  if (b.lit) {
    path();
    c.fillStyle = b.color;
    c.globalAlpha = 0.94;
    c.fill();
    c.shadowColor = b.color;
    c.shadowBlur = 26;
    c.globalAlpha = 1;
    c.strokeStyle = U.mix(b.color, '#ffffff', 0.6);
    c.lineWidth = 3;
    path();
    c.stroke();
    c.shadowBlur = 0;
  } else {
    path();
    // Unlit start block stays colorless until portal drop lands, with crisp neutral outline
    c.fillStyle = b.start ? 'rgba(215,228,255,0.08)' : U.rgba(b.color, 0.06);
    c.fill();
    c.shadowColor = b.start ? '#b8c8f5' : b.color;
    c.shadowBlur = b.start ? 10 : 10;
    c.strokeStyle = b.start ? 'rgba(215,228,255,0.74)' : U.rgba(b.color, 0.84);
    c.lineWidth = 2.4;
    path();
    c.stroke();
    c.shadowBlur = 0;
  }

  if (b.shape === 'poly' && b.verts) {
    for (const v of b.verts) {
      c.beginPath();
      c.arc(v[0], v[1], 3.2, 0, TAU);
      c.fillStyle = b.lit ? '#ffffff' : b.start ? 'rgba(200,215,255,0.55)' : b.color;
      c.shadowColor = b.color;
      c.shadowBlur = 8;
      c.fill();
      c.shadowBlur = 0;
    }
  }

  const ink = b.lit ? 'rgba(8,8,26,.85)' : 'rgba(255,255,255,.92)';
  const minDim = Math.min(x1 - x0, y1 - y0);

  if (b.magnet) {
    const L = b.r * 0.34;
    c.strokeStyle = ink;
    c.lineWidth = 3.4;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    for (const s of [-1, 1]) {
      const bx = s * L * 1.15;
      c.beginPath();
      c.moveTo(bx + s * L * 0.5, -L * 0.62);
      c.lineTo(bx - s * L * 0.34, 0);
      c.lineTo(bx + s * L * 0.5, L * 0.62);
      c.stroke();
    }
    c.globalAlpha = 0.4;
    c.lineWidth = 1.6;
    c.beginPath();
    c.arc(0, 0, b.r * 0.62, 0, TAU);
    c.stroke();
    c.globalAlpha = 1;
  }

  if (b.split4 && !b.passiveSplit) {
    const hw = (x1 - x0) * 0.44;
    const hh = (y1 - y0) * 0.44;
    c.save();
    c.strokeStyle = b.lit ? 'rgba(8,8,26,0.9)' : '#e6ffff';
    c.shadowColor = b.lit ? 'transparent' : PAL.cyan;
    c.shadowBlur = b.lit ? 0 : 8;
    c.lineWidth = 2.2;
    c.lineCap = 'round';
    c.setLineDash([5, 4]);
    c.beginPath();
    c.moveTo(-hw, 0);
    c.lineTo(hw, 0);
    c.moveTo(0, -hh);
    c.lineTo(0, hh);
    c.stroke();
    c.setLineDash([]);
    // Fracture center & quadrant indicators
    c.fillStyle = b.lit ? 'rgba(8,8,26,0.9)' : PAL.cyan;
    c.beginPath();
    c.arc(0, 0, 3.2, 0, TAU);
    c.fill();
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        c.beginPath();
        c.arc(sx * hw * 0.45, sy * hh * 0.45, 2.2, 0, TAU);
        c.fill();
      }
    }
    c.restore();
  }

  if (b.spin360) {
    const halfW = (x1 - x0) * 0.44;
    const r = Math.max(10, Math.min(13, (y1 - y0) * 0.45));
    c.save();
    c.strokeStyle = b.lit ? 'rgba(8,8,26,0.9)' : '#e9ffff';
    c.fillStyle = b.lit ? 'rgba(8,8,26,0.92)' : '#ffffff';
    c.shadowColor = b.lit ? 'transparent' : PAL.cyan;
    c.shadowBlur = b.lit ? 0 : 8;
    c.lineWidth = 2.2;
    c.lineCap = 'round';
    c.lineJoin = 'round';

    // Subtle side symmetry ticks on the long rotating beam
    for (const s of [-1, 1]) {
      c.globalAlpha = 0.45;
      c.beginPath();
      c.moveTo(s * (r + 12), 0);
      c.lineTo(s * (halfW - 14), 0);
      c.stroke();
    }
    c.globalAlpha = 1;

    // Circular rotating double-arc arrows (360 icon) in center
    const dir = b.spin360Dir >= 0 ? 1 : -1;
    for (let k = 0; k < 2; k++) {
      const off = k * Math.PI;
      const a0 = off + 0.35;
      const a1 = off + Math.PI - 0.35;
      c.beginPath();
      c.arc(0, 0, r, a0, a1);
      c.stroke();

      const tipA = dir > 0 ? a1 : a0;
      const tx = Math.cos(tipA) * r;
      const ty = Math.sin(tipA) * r;
      const tangX = -Math.sin(tipA) * dir;
      const tangY = Math.cos(tipA) * dir;
      const radX = Math.cos(tipA);
      const radY = Math.sin(tipA);
      c.beginPath();
      c.moveTo(tx - tangX * 4.5 + radX * 3.5, ty - tangY * 4.5 + radY * 3.5);
      c.lineTo(tx + tangX * 1.4, ty + tangY * 1.4);
      c.lineTo(tx - tangX * 4.5 - radX * 3.5, ty - tangY * 4.5 - radY * 3.5);
      c.stroke();
    }

    // Center pivot core dot
    c.beginPath();
    c.arc(0, 0, 2.8, 0, TAU);
    c.fill();
    c.restore();
  }

  if (b.bounce) {
    const L = minDim * 0.24;
    c.strokeStyle = ink;
    c.lineWidth = 3;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    for (const off of [-L * 0.32, L * 0.32]) {
      c.beginPath();
      c.moveTo(-L * 0.7, off + L * 0.3);
      c.lineTo(0, off - L * 0.35);
      c.lineTo(L * 0.7, off + L * 0.3);
      c.stroke();
    }
  }

  if (b.pulse) {
    const R2 = minDim * 0.28;
    c.strokeStyle = ink;
    c.lineWidth = 2.2;
    c.beginPath();
    c.arc(0, 0, R2 * 0.45, 0, TAU);
    c.stroke();
    c.beginPath();
    c.arc(0, 0, R2, 0, TAU);
    c.stroke();
  }

  if (b.warpId) {
    const R2 = minDim * 0.26;
    c.strokeStyle = ink;
    c.lineWidth = 2.6;
    c.beginPath();
    c.ellipse(0, 0, R2, R2 * 0.58, -0.45, 0, TAU);
    c.stroke();
    c.beginPath();
    c.arc(0, 0, 3, 0, TAU);
    c.fillStyle = ink;
    c.fill();
  }

  if (b.arrow) {
    const al = Math.hypot(b.arrow[0], b.arrow[1]) || 1;
    const ax = b.arrow[0] / al;
    const ay = b.arrow[1] / al;
    const L = minDim * 0.26;
    c.save();
    c.strokeStyle = b.lit ? 'rgba(8,8,26,0.9)' : PAL.yellow;
    c.shadowColor = b.lit ? 'transparent' : PAL.yellow;
    c.shadowBlur = b.lit ? 0 : 8;
    c.lineWidth = 3.2;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    for (const o of [-L * 0.75, 0, L * 0.75]) {
      const cx = ax * o;
      const cy = ay * o;
      const px = -ay;
      const py = ax;
      c.beginPath();
      c.moveTo(cx - ax * L * 0.36 + px * L * 0.42, cy - ay * L * 0.36 + py * L * 0.42);
      c.lineTo(cx + ax * L * 0.32, cy + ay * L * 0.32);
      c.lineTo(cx - ax * L * 0.36 - px * L * 0.42, cy - ay * L * 0.36 - py * L * 0.42);
      c.stroke();
    }
    c.restore();
  }

  if (b.rotW) {
    const R2 = minDim * 0.16;
    c.strokeStyle = ink;
    c.lineWidth = 2.4;
    c.lineCap = 'round';
    c.beginPath();
    c.arc(0, 0, R2, 0.5, TAU - 0.9);
    c.stroke();
    const ea = TAU - 0.9;
    const ex = Math.cos(ea) * R2;
    const ey = Math.sin(ea) * R2;
    c.beginPath();
    c.moveTo(ex, ey);
    c.lineTo(ex - 4, ey - 5);
    c.moveTo(ex, ey);
    c.lineTo(ex + 5, ey - 3);
    c.stroke();
    c.beginPath();
    c.arc(0, 0, R2, Math.PI + 0.5, Math.PI + TAU - 0.9);
    c.stroke();
    const eb = Math.PI + TAU - 0.9;
    const fx = Math.cos(eb) * R2;
    const fy = Math.sin(eb) * R2;
    c.beginPath();
    c.moveTo(fx, fy);
    c.lineTo(fx + 4, fy + 5);
    c.moveTo(fx, fy);
    c.lineTo(fx - 5, fy + 3);
    c.stroke();
  }

  for (const s of b.spikes) {
    for (const t of s.tris) {
      c.beginPath();
      c.moveTo(t[0][0], t[0][1]);
      c.lineTo(t[1][0], t[1][1]);
      c.lineTo(t[2][0], t[2][1]);
      c.closePath();
      c.fillStyle = 'rgba(255,51,85,.35)';
      c.fill();
      c.shadowColor = PAL.red;
      c.shadowBlur = 12;
      c.strokeStyle = PAL.red;
      c.lineWidth = 2;
      c.stroke();
      c.shadowBlur = 0;
    }
  }

  b[key] = cv;
  b._ox = x0 - pad;
  b._oy = y0 - pad;
  b._w = w;
  b._h = h;
  return cv;
}

export function drawBlock(ctx: CanvasRenderingContext2D, b: Body, time: number) {
  if (b.removed) return;
  const s = sprite(b);

  if (b.lit) {
    const R = b.boundR * 2.3 * (1 + 0.06 * Math.sin(time * 2 + b.ph));
    const a = 0.3 * b.alpha * (b.litT < 0.4 ? 1.6 : 1);
    const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, R);
    g.addColorStop(0, U.rgba(b.color, Math.min(0.55, a)));
    g.addColorStop(0.4, U.rgba(b.color, a * 0.4));
    g.addColorStop(1, U.rgba(b.color, 0));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(b.x, b.y, R, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // Active 360-spin motion trail ring
  if (b.spin360Rem > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = b.color;
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.boundR * 1.18, b.angle, b.angle + Math.PI * 1.35);
    ctx.stroke();
    ctx.restore();
  }

  if (b.magnetT > 0) {
    const k = b.magnetT / CFG.MAG_T;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      ctx.globalAlpha = 0.26 * k;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.boundR * (1.4 + i * 0.7) * (1.2 - k * 0.5), 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle);
  ctx.globalAlpha = b.alpha;
  ctx.drawImage(s, b._ox, b._oy, b._w, b._h);
  if (b.lit) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = b.alpha * (0.12 + 0.08 * Math.sin(time * 2.2 + b.ph) + (b.litT < 0.3 ? (0.3 - b.litT) * 2 : 0));
    ctx.drawImage(s, b._ox, b._oy, b._w, b._h);
  }
  ctx.restore();
}
