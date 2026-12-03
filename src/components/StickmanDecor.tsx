import React, { useEffect, useRef } from 'react';
import { POSES, drawRig, pose, rigJoints } from '../game/rig';
import { SKINS } from '../game/save';
import { PAL, TAU, U } from '../game/types';

/**
 * Splash white neon stickman:
 * Appears smoothly already standing beside the X of GLOWIX,
 * leaning calmly against the letter with subtle breathing (no running in from off-screen).
 */
export function SplashStickmanCanvas() {
  const cvRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const cv = cvRef.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;

    const W = 136;
    const H = 136;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = W * dpr;
    cv.height = H * dpr;

    const skin = SKINS.get('classic');
    const col = skin.base || '#ffffff';
    const sc = 1.44;
    const groundY = 108;
    const standX = 30;
    const t0 = performance.now();
    let raf = 0;

    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      const t = (now - t0) / 1000;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      // Reveal smoothly as the GLOWIX L-to-R light sweep completes
      if (t < 3.05) return;

      const fadeIn = U.clamp((t - 3.05) / 0.55, 0, 1);
      const breath = Math.sin(t * 2.1);

      const leanPose = pose({
        lean: -0.28 + breath * 0.018,
        crouch: 2.2 + breath * 0.55,
        headY: breath * 0.25,
        // Left shoulder/hand resting casually against the X of GLOWIX
        uaL: -0.88,
        faL: -0.62,
        // Right arm resting relaxed along side / hip
        uaR: 0.42 + Math.sin(t * 1.4) * 0.05,
        faR: 0.56 - Math.sin(t * 1.4) * 0.05,
        thL: -0.22,
        shL: 0.14,
        thR: 0.24,
        shR: -0.04,
      });

      // Soft neon reflection on ground beneath feet
      ctx.save();
      ctx.globalAlpha = 0.26 * fadeIn;
      const g = ctx.createRadialGradient(standX, groundY + 1, 1, standX, groundY + 1, 24);
      g.addColorStop(0, PAL.cyan);
      g.addColorStop(1, 'rgba(25,227,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(standX, groundY + 1, 22, 5, 0, 0, TAU);
      ctx.fill();
      ctx.restore();

      const J = rigJoints(leanPose);
      const footBase = Math.max(J.fL.y, J.fR.y);

      ctx.save();
      ctx.globalAlpha = fadeIn;
      ctx.translate(standX, groundY - footBase * sc);
      ctx.scale(sc, sc);
      drawRig(ctx, skin, leanPose, col, t, 14);
      ctx.restore();
      ctx.globalAlpha = 1;
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  return <canvas ref={cvRef} className="splashStickCanvas" aria-hidden="true" />;
}

interface PathNodeItem {
  i: number;
  x: number;
  top: number;
  un: boolean;
}

/**
 * Renders calm, detailed costumed stickmen standing, sitting, and waving peacefully
 * on floating ledges between level buttons along the scrollable level track.
 */
export function LevelPathStickmenCanvas({
  active,
  width,
  height,
  nodes,
  scrollWrapRef,
}: {
  active: boolean;
  width: number;
  height: number;
  nodes: PathNodeItem[];
  scrollWrapRef: React.RefObject<HTMLDivElement | null>;
}) {
  const cvRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!active) return;
    const cv = cvRef.current;
    const wrap = scrollWrapRef.current;
    if (!cv || !wrap) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const t0 = performance.now();

    const poolSkins = [
      SKINS.get('kitsune'),
      SKINS.get('ronin'),
      SKINS.get('angel'),
      SKINS.get('cyber'),
      SKINS.get('shadow'),
      SKINS.get('classic'),
      SKINS.get('anime'),
      SKINS.get('samurai'),
    ];

    const render = (now: number) => {
      raf = requestAnimationFrame(render);
      const t = (now - t0) / 1000;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const vw = Math.max(1, wrap.clientWidth || width);
      const vh = Math.max(1, wrap.clientHeight || 400);

      if (cv.width !== Math.round(vw * dpr) || cv.height !== Math.round(vh * dpr)) {
        cv.width = Math.round(vw * dpr);
        cv.height = Math.round(vh * dpr);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, vw, vh);

      const st = wrap.scrollTop;
      const sc = 0.72;

      for (let idx = 0; idx < nodes.length - 1; idx++) {
        const a = nodes[idx];
        const b = nodes[idx + 1];
        const midY = (a.top + b.top) / 2 + 38 - st;
        if (midY < -70 || midY > vh + 70) continue;

        const sideRight = a.x < 0.5;
        const sceneX = sideRight ? vw * 0.76 : vw * 0.24;
        const pyBase = midY + 20;
        const kind = idx % 3;
        const skin = poolSkins[idx % poolSkins.length];
        const col = skin.base || (idx % 2 === 0 ? PAL.cyan : '#f4f7ff');

        if (kind === 0) {
          // Detailed costumed stickman standing calmly on a sleek floating neon platform
          const pw = 66;
          ctx.save();
          ctx.translate(sceneX, pyBase);

          ctx.strokeStyle = PAL.cyan;
          ctx.fillStyle = 'rgba(25,227,255,0.14)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.roundRect(-pw / 2, 0, pw, 7, 3);
          ctx.fill();
          ctx.stroke();

          // Tiny glowing pillar marker on one edge of the platform
          ctx.fillStyle = PAL.teal;
          ctx.globalAlpha = 0.65;
          ctx.beginPath();
          ctx.arc(sideRight ? pw / 2 - 8 : -pw / 2 + 8, -4, 2.1, 0, TAU);
          ctx.fill();
          ctx.globalAlpha = 1;

          const pStand = pose({
            lean: (sideRight ? -0.06 : 0.06) + Math.sin(t * 1.4 + idx) * 0.025,
            crouch: 1.5 + Math.sin(t * 2.1 + idx) * 0.5,
            headY: Math.sin(t * 1.7 + idx) * 0.35,
            uaL: -0.35,
            faL: -0.45,
            uaR: 0.35,
            faR: 0.42,
            thL: -0.14,
            shL: 0.06,
            thR: 0.16,
            shR: -0.04,
          });
          const J = rigJoints(pStand);
          ctx.translate(0, -Math.max(J.fL.y, J.fR.y) * sc);
          ctx.scale(sideRight ? -sc : sc, sc);
          drawRig(ctx, skin, pStand, col, t + idx * 0.5, 10);
          ctx.restore();
        } else if (kind === 1) {
          // Calm stickman sitting peacefully on the edge of a floating neon bar, swinging legs softly
          const pw = 58;
          ctx.save();
          ctx.translate(sceneX, pyBase - 4);

          ctx.strokeStyle = PAL.purple;
          ctx.fillStyle = 'rgba(162,75,255,0.16)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.roundRect(-pw / 2, 0, pw, 7, 3);
          ctx.fill();
          ctx.stroke();

          const pSit = pose({
            lean: 0.08 + Math.sin(t * 1.5 + idx) * 0.03,
            headY: 1.2 + Math.sin(t * 1.4 + idx) * 0.3,
            uaL: -0.42,
            faL: -0.35,
            uaR: 0.44,
            faR: 0.32,
            thL: 1.42,
            shL: -1.36 + Math.sin(t * 2.2 + idx) * 0.24,
            thR: 1.38,
            shR: -1.32 - Math.sin(t * 2.2 + idx) * 0.24,
          });
          const J = rigJoints(pSit);
          ctx.translate(sideRight ? -8 : 8, -J.hip.y * sc - 1);
          ctx.scale(sideRight ? -sc : sc, sc);
          drawRig(ctx, skin, pSit, col, t + idx * 0.7, 10);
          ctx.restore();
        } else {
          // Relaxed costumed stickman standing & giving a slow friendly wave
          const pw = 54;
          ctx.save();
          ctx.translate(sceneX, pyBase);

          ctx.strokeStyle = PAL.teal;
          ctx.fillStyle = 'rgba(35,240,199,0.15)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.roundRect(-pw / 2, 0, pw, 7, 3);
          ctx.fill();
          ctx.stroke();

          const pWave = pose({
            crouch: 1.4 + Math.sin(t * 2.0 + idx) * 0.45,
            headY: Math.sin(t * 1.8 + idx) * 0.25,
            uaL: -0.38,
            faL: -0.32,
            uaR: 2.38 + Math.sin(t * 4.2 + idx) * 0.26,
            faR: 0.42 + Math.sin(t * 4.2 + idx + 0.6) * 0.22,
            thL: -0.15,
            shL: 0.06,
            thR: 0.16,
            shR: -0.06,
          });
          const J = rigJoints(pWave);
          ctx.translate(0, -Math.max(J.fL.y, J.fR.y) * sc);
          ctx.scale(sideRight ? -sc : sc, sc);
          drawRig(ctx, skin, pWave, col, t + idx * 0.4, 10);
          ctx.restore();
        }
      }
    };

    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [active, width, height, nodes, scrollWrapRef]);

  return (
    <canvas
      ref={cvRef}
      className="pathStickCanvas"
      aria-hidden="true"
    />
  );
}

/**
 * Animated stickmen hanging/swinging and sitting on the Level Complete & Game Over windows.
 */
export function ModalHangingStickmen({
  mode,
  active,
}: {
  mode: 'win' | 'fail';
  active: boolean;
}) {
  const cvRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!active) return;
    const cv = cvRef.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;

    const W = 440;
    const H = mode === 'win' ? 120 : 112;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = W * dpr;
    cv.height = H * dpr;

    let raf = 0;
    const t0 = performance.now();

    const sLeft = SKINS.get(mode === 'win' ? 'cyber' : 'shadow');
    const sRight = SKINS.get(mode === 'win' ? 'kitsune' : 'classic');

    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      const t = (now - t0) / 1000;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      const sc = 0.84;

      if (mode === 'win') {
        const swL = Math.sin(t * 2.7) * 0.24;
        const pHangL = pose({
          crouch: 6,
          lean: 0.14,
          uaL: -3.02,
          faL: -0.06,
          uaR: 2.35 + Math.sin(t * 8.5) * 0.42,
          faR: 0.42 + Math.sin(t * 8.5 + 0.6) * 0.3,
          thL: 0.55 + Math.sin(t * 3.8) * 0.2,
          shL: -0.95,
          thR: -0.35 - Math.sin(t * 3.8) * 0.2,
          shR: 0.85,
        });
        ctx.save();
        ctx.translate(46, 6);
        ctx.strokeStyle = PAL.teal;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-6, 0);
        ctx.lineTo(6, 0);
        ctx.stroke();
        ctx.rotate(swL);
        ctx.translate(0, 26);
        ctx.scale(sc, sc);
        drawRig(ctx, sLeft, pHangL, sLeft.base || PAL.cyan, t, 12);
        ctx.restore();

        const swR = Math.sin(t * 2.5 + 1.2) * 0.22;
        const pHangR = pose({
          crouch: 7,
          lean: -0.14,
          uaR: 3.04,
          faR: 0.06,
          uaL: -2.3 - Math.sin(t * 7.8) * 0.38,
          faL: -0.38,
          thL: -0.45 + Math.sin(t * 4.2) * 0.24,
          shL: 1.05,
          thR: 0.65 - Math.sin(t * 4.2) * 0.24,
          shR: -1.1,
        });
        ctx.save();
        ctx.translate(W - 46, 6);
        ctx.strokeStyle = PAL.gold;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-6, 0);
        ctx.lineTo(6, 0);
        ctx.stroke();
        ctx.rotate(swR);
        ctx.translate(0, 26);
        ctx.scale(-sc, sc);
        drawRig(ctx, sRight, pHangR, sRight.base || PAL.gold, t + 1, 12);
        ctx.restore();
      } else {
        const pSit = pose({
          lean: 0.08 + Math.sin(t * 1.8) * 0.05,
          headY: 1.4 + Math.sin(t * 1.5) * 0.4,
          uaL: -0.35,
          faL: -0.25,
          uaR: 0.38,
          faR: 0.25,
          thL: 1.4,
          shL: -1.35 + Math.sin(t * 2.4) * 0.3,
          thR: 1.35,
          shR: -1.3 - Math.sin(t * 2.4) * 0.3,
        });
        const J = rigJoints(pSit);
        ctx.save();
        ctx.translate(58, 36 - J.hip.y * sc);
        ctx.scale(sc, sc);
        drawRig(ctx, sLeft, pSit, sLeft.base || PAL.purple, t, 12);
        ctx.restore();

        const swR = Math.sin(t * 2.1 + 0.8) * 0.16;
        const pHang = pose({
          crouch: 6,
          lean: 0.18,
          uaL: -3.02,
          faL: -0.05,
          uaR: 0.35 + Math.sin(t * 2.5) * 0.14,
          faR: 0.45,
          thL: 0.25,
          shL: -0.35,
          thR: -0.25,
          shR: 0.4,
          headY: 1.2,
        });
        ctx.save();
        ctx.translate(W - 44, 34);
        ctx.rotate(swR);
        ctx.translate(0, 24);
        ctx.scale(-sc, sc);
        drawRig(ctx, sRight, pHang, sRight.base || '#ffffff', t + 0.5, 12);
        ctx.restore();
      }
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [active, mode]);

  return <canvas ref={cvRef} className={`modalStickCanvas ${mode}`} aria-hidden="true" />;
}
