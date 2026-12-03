import React, { useEffect, useRef, useState } from 'react';
import { SND } from '../game/audio';
import { POSES, drawRig } from '../game/rig';
import { SKINS, Save, TRAILS } from '../game/save';
import { PAL, SkinDef, TAU, TrailDef } from '../game/types';
import { BackIcon, LockIcon } from './Icons';

interface ShopScreenProps {
  active: boolean;
  totalStars: number;
  onBack: () => void;
  onToast: (msg: string) => void;
  onEquipChange: () => void;
}

const SkinThumb: React.FC<{ skin: SkinDef }> = ({ skin }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.save();
    ctx.translate(65, 92);
    ctx.scale(1.85, 1.85);
    drawRig(ctx, skin, POSES.idle(), skin.base || '#ffffff', 0, 8);
    ctx.restore();
  }, [skin]);
  return <canvas ref={ref} width={130} height={150} />;
};

const TrailThumb: React.FC<{ trail: TrailDef }> = ({ trail }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 8; i++) {
      const k = i / 7;
      const x = 18 + k * 88;
      const y = 52 + Math.sin(k * Math.PI * 1.4) * 14;
      const c = trail.colors[i % trail.colors.length];
      ctx.globalAlpha = 0.25 + k * 0.72;
      if (trail.id === 'stardust') {
        ctx.strokeStyle = c;
        ctx.lineWidth = 1.6;
        const sz = 2.5 + k * 3.5;
        ctx.beginPath();
        ctx.moveTo(x - sz, y);
        ctx.lineTo(x + sz, y);
        ctx.moveTo(x, y - sz);
        ctx.lineTo(x, y + sz);
        ctx.stroke();
      } else if (trail.id === 'plasma') {
        ctx.strokeStyle = c;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(x, y, 3 + (1 - k) * 6, 0, TAU);
        ctx.stroke();
      } else {
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.arc(x, y, 2.6 + k * 5.2, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  }, [trail]);
  return <canvas ref={ref} width={124} height={96} />;
};

export const ShopScreen: React.FC<ShopScreenProps> = ({
  active,
  totalStars,
  onBack,
  onToast,
  onEquipChange,
}) => {
  const [tab, setTab] = useState<'skins' | 'trails'>('trails');
  const [equippedSkin, setEquippedSkin] = useState(Save.data.skin);
  const [equippedTrail, setEquippedTrail] = useState(Save.data.trail);
  const [previewSkinId, setPreviewSkinId] = useState(Save.data.skin);
  const [previewTrailId, setPreviewTrailId] = useState(Save.data.trail);
  const previewCvRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (active) {
      setEquippedSkin(Save.data.skin);
      setEquippedTrail(Save.data.trail);
      setPreviewSkinId(Save.data.skin);
      setPreviewTrailId(Save.data.trail);
    }
  }, [active]);

  const activeSkin = SKINS.get(previewSkinId);
  const activeTrail = TRAILS.get(previewTrailId);
  const skinOpen = totalStars >= activeSkin.need;
  const trailOpen = totalStars >= activeTrail.need;

  useEffect(() => {
    if (!active) return;
    let raf = 0;
    const t0 = performance.now();
    const trailPts: { x: number; y: number; a: number; r: number }[] = [];

    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      const cv = previewCvRef.current;
      if (!cv) return;
      const ctx = cv.getContext('2d');
      if (!ctx) return;

      const t = (now - t0) / 1000;
      const W = cv.width;
      const H = cv.height;
      ctx.clearRect(0, 0, W, H);

      // Orbiting stickman preview showcasing equipped skin & selected motion trail
      const px = W * 0.5 + Math.cos(t * 1.9) * (tab === 'trails' ? 68 : 14);
      const py = H * 0.56 + Math.sin(t * 3.8) * (tab === 'trails' ? 22 : 5);

      if (tab === 'trails') {
        trailPts.push({ x: px, y: py, a: 1, r: 6.5 });
        if (trailPts.length > 26) trailPts.shift();
      } else {
        trailPts.length = 0;
      }

      for (let i = trailPts.length - 1; i >= 0; i--) {
        const pt = trailPts[i];
        pt.a -= 0.032;
        if (pt.a <= 0) {
          trailPts.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const c = activeTrail.colors[i % activeTrail.colors.length] || PAL.cyan;
        if (activeTrail.id === 'stardust') {
          ctx.globalAlpha = pt.a * 0.9;
          ctx.strokeStyle = c;
          ctx.lineWidth = 1.6;
          const sz = pt.r * pt.a + 2.4;
          ctx.beginPath();
          ctx.moveTo(pt.x - sz, pt.y);
          ctx.lineTo(pt.x + sz, pt.y);
          ctx.moveTo(pt.x, pt.y - sz);
          ctx.lineTo(pt.x, pt.y + sz);
          ctx.stroke();
        } else if (activeTrail.id === 'plasma') {
          ctx.globalAlpha = pt.a * 0.78;
          ctx.strokeStyle = c;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, (1 - pt.a) * 11 + 3, 0, TAU);
          ctx.stroke();
        } else {
          ctx.globalAlpha = pt.a * 0.7;
          ctx.fillStyle = c;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.r * pt.a + 1.5, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      }

      ctx.save();
      ctx.translate(px, py);
      const sc = tab === 'trails' ? 2.15 : 2.9;
      ctx.scale(sc, sc);
      const p = tab === 'trails' ? POSES.air(t) : POSES.idle(t);
      const col = (tab === 'skins' ? skinOpen : trailOpen) ? activeSkin.base || '#ffffff' : '#6d78a8';
      drawRig(ctx, activeSkin, p, col, t, 12);
      ctx.restore();
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [active, tab, activeSkin, activeTrail, skinOpen, trailOpen]);

  const handleEquip = () => {
    SND.init();
    if (tab === 'skins') {
      if (skinOpen) {
        Save.skin(activeSkin.id);
        setEquippedSkin(activeSkin.id);
        SND.play('light', { i: 2 });
        onEquipChange();
        onToast(`EQUIPPED SKIN · ${activeSkin.name}`);
      } else {
        SND.play('ui');
        onToast(`NEED ${activeSkin.need}★`);
      }
    } else {
      if (trailOpen) {
        Save.trail(activeTrail.id);
        setEquippedTrail(activeTrail.id);
        SND.play('light', { i: 4 });
        onEquipChange();
        onToast(`EQUIPPED TRAIL · ${activeTrail.name}`);
      } else {
        SND.play('ui');
        onToast(`NEED ${activeTrail.need}★`);
      }
    }
  };

  const isUnlocked = tab === 'skins' ? skinOpen : trailOpen;
  const isEquipped = tab === 'skins' ? equippedSkin === activeSkin.id : equippedTrail === activeTrail.id;
  const needStars = tab === 'skins' ? activeSkin.need : activeTrail.need;

  return (
    <div className={`screen${active ? ' active' : ''}`} id="scr-shop">
      <div id="skHead">
        <button
          className="backBtn"
          aria-label="Back to Menu"
          onClick={() => {
            SND.init();
            SND.play('close');
            onBack();
          }}
        >
          <BackIcon />
        </button>
        <h2>NEON SHOP</h2>
        <div id="mStars" style={{ padding: '5px 12px' }}>
          <span className="st">★</span>
          <span>{totalStars}</span>
        </div>
      </div>

      {/* Category Switch Tabs */}
      <div className="shopTabs">
        <button
          className={`btn ${tab === 'trails' ? 'primary' : 'ghost'}`}
          style={{ minWidth: 122, padding: '8px 14px', fontSize: 11 }}
          onClick={() => {
            SND.init();
            SND.play('ui');
            setTab('trails');
          }}
        >
          <span>TRAILS</span>
        </button>
        <button
          className={`btn ${tab === 'skins' ? 'primary' : 'ghost'}`}
          style={{ minWidth: 122, padding: '8px 14px', fontSize: 11 }}
          onClick={() => {
            SND.init();
            SND.play('ui');
            setTab('skins');
          }}
        >
          <span>SKINS</span>
        </button>
      </div>

      {/* Live Preview Stage */}
      <div className="skStage" style={{ maxHeight: 250 }}>
        <i className="cd tl" />
        <i className="cd tr" />
        <i className="cd bl" />
        <i className="cd br" />

        <div className="flex items-center justify-between w-full px-1">
          <div
            style={{
              fontFamily: 'Orbitron, sans-serif',
              fontSize: 14,
              fontWeight: 900,
              letterSpacing: '0.12em',
              color: isUnlocked ? '#23f0c7' : '#ffd94a',
            }}
          >
            {tab === 'skins' ? activeSkin.name : activeTrail.name}
          </div>
          <div
            style={{
              fontFamily: 'Orbitron, sans-serif',
              fontSize: 10,
              fontWeight: 700,
              letterSpacing: '0.08em',
              color: isUnlocked ? '#a8ff3e' : '#ffd94a',
            }}
          >
            {isEquipped ? 'EQUIPPED' : isUnlocked ? 'UNLOCKED' : `${needStars}★ REQUIRED`}
          </div>
        </div>

        <canvas ref={previewCvRef} width={260} height={130} style={{ width: 250, height: 125, display: 'block' }} />

        {tab === 'trails' && (
          <div className="sub" style={{ fontSize: 12, marginTop: -4 }}>
            {activeTrail.desc}
          </div>
        )}

        <button
          className={`btn ${isUnlocked ? (isEquipped ? 'ghost' : 'primary') : 'warn'}`}
          style={{ minWidth: 184, padding: '9px 16px', fontSize: 11 }}
          onClick={handleEquip}
        >
          <span>{isEquipped ? 'EQUIPPED' : isUnlocked ? 'EQUIP' : `NEED ${needStars}★`}</span>
        </button>
      </div>

      {/* Scrollable Catalog Tray */}
      <div className="skCrate">
        <i className="cd tl" />
        <i className="cd tr" />
        <i className="cd bl" />
        <i className="cd br" />

        <div className="skTray" style={{ paddingTop: 12 }}>
          {tab === 'trails'
            ? TRAILS.list.map((tr) => {
                const ok = totalStars >= tr.need;
                const sel = equippedTrail === tr.id;
                const up = previewTrailId === tr.id;
                return (
                  <div
                    key={tr.id}
                    className={`skinCard${ok ? '' : ' lock'}${sel ? ' sel' : ''}${up ? ' up' : ''}`}
                    style={{ flex: '0 0 116px' }}
                    onClick={() => {
                      SND.init();
                      SND.play('ui');
                      setPreviewTrailId(tr.id);
                    }}
                  >
                    <i className="cd tl" />
                    <i className="cd tr" />
                    <i className="cd bl" />
                    <i className="cd br" />
                    <div className="skArt" style={{ aspectRatio: '5/4' }}>
                      <TrailThumb trail={tr} />
                      {!ok && (
                        <div className="lockIc">
                          <LockIcon />
                        </div>
                      )}
                    </div>
                    <div className="skName">{tr.name}</div>
                    <div className="skState">{sel ? 'EQUIPPED' : ok ? 'UNLOCKED' : `${tr.need}★`}</div>
                  </div>
                );
              })
            : SKINS.list.map((sk) => {
                const ok = totalStars >= sk.need;
                const sel = equippedSkin === sk.id;
                const up = previewSkinId === sk.id;
                return (
                  <div
                    key={sk.id}
                    className={`skinCard${ok ? '' : ' lock'}${sel ? ' sel' : ''}${up ? ' up' : ''}`}
                    onClick={() => {
                      SND.init();
                      SND.play('ui');
                      setPreviewSkinId(sk.id);
                    }}
                  >
                    <i className="cd tl" />
                    <i className="cd tr" />
                    <i className="cd bl" />
                    <i className="cd br" />
                    <div className="skArt">
                      <SkinThumb skin={sk} />
                      {!ok && (
                        <div className="lockIc">
                          <LockIcon />
                        </div>
                      )}
                    </div>
                    <div className="skName">{sk.name}</div>
                    <div className="skState">{sel ? 'EQUIPPED' : ok ? 'UNLOCKED' : `${sk.need}★`}</div>
                  </div>
                );
              })}
        </div>
      </div>
    </div>
  );
};
