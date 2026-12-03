import React, { useEffect, useRef, useState } from 'react';
import { SND } from '../game/audio';
import { POSES, drawRig } from '../game/rig';
import { SKINS, Save } from '../game/save';
import { SkinDef } from '../game/types';
import { BackIcon, LockIcon } from './Icons';

interface SkinsScreenProps {
  active: boolean;
  totalStars: number;
  onBack: () => void;
  onToast: (msg: string) => void;
}

const SkinThumbnail: React.FC<{ skin: SkinDef }> = ({ skin }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.save();
    ctx.translate(75, 110);
    ctx.scale(2.1, 2.1);
    drawRig(ctx, skin, POSES.idle(), skin.base || '#ffffff', 0, 8);
    ctx.restore();
  }, [skin]);
  return <canvas ref={ref} width={150} height={180} />;
};

export const SkinsScreen: React.FC<SkinsScreenProps> = ({ active, totalStars, onBack, onToast }) => {
  const [equippedId, setEquippedId] = useState(Save.data.skin);
  const [raisedId, setRaisedId] = useState<string | null>(null);
  const [stageId, setStageId] = useState<string>(Save.data.skin);
  const stageCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    if (active) {
      setEquippedId(Save.data.skin);
      setStageId(Save.data.skin);
      setRaisedId(null);
    }
  }, [active]);

  const stageSkin = SKINS.get(stageId);
  const stageUnlocked = totalStars >= stageSkin.need;
  const stageEquipped = equippedId === stageSkin.id;

  // Live animated center showcase canvas
  useEffect(() => {
    if (!active) return;
    let raf = 0;
    const start = performance.now();
    const render = (now: number) => {
      const cv = stageCanvasRef.current;
      if (cv) {
        const ctx = cv.getContext('2d');
        if (ctx) {
          const t = (now - start) / 1000;
          ctx.clearRect(0, 0, cv.width, cv.height);
          ctx.save();
          ctx.translate(cv.width / 2, cv.height * 0.64 + Math.sin(t * 2.4) * 4);
          ctx.scale(3.3, 3.3);
          const col = stageUnlocked ? stageSkin.base || '#ffffff' : '#6d78a8';
          drawRig(ctx, stageSkin, POSES.idle(), col, t, stageUnlocked ? 12 : 4);
          ctx.restore();
        }
      }
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [active, stageSkin, stageUnlocked]);

  const unlockedCount = SKINS.list.filter((s) => totalStars >= s.need).length;
  const pct = Math.round((unlockedCount / SKINS.list.length) * 100);

  const handleCardTap = (s: SkinDef) => {
    SND.init();
    if (raisedId !== s.id) {
      // First tap: raise card out of the box tray
      setRaisedId(s.id);
      SND.play('ui');
      cardRefs.current[s.id]?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      return;
    }
    // Second tap on raised card: bring it onto the large center preview stage
    setStageId(s.id);
    SND.play('open');
  };

  const handleEquipStage = () => {
    SND.init();
    if (stageUnlocked) {
      Save.skin(stageSkin.id);
      setEquippedId(stageSkin.id);
      setRaisedId(null);
      SND.play('light', { i: 2 });
      onToast(`EQUIPPED · ${stageSkin.name}`);
    } else {
      SND.play('ui');
      onToast(`NEED ${stageSkin.need}★`);
    }
  };

  return (
    <div className={`screen${active ? ' active' : ''}`} id="scr-skins">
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
        <h2>SKINS BOX</h2>
        <div id="skPie">
          <svg width="46" height="46">
            <circle cx="23" cy="23" r="18" fill="none" stroke="rgba(60,70,130,.4)" strokeWidth="5" />
            <circle
              id="pieFg"
              cx="23"
              cy="23"
              r="18"
              fill="none"
              stroke="#23f0c7"
              strokeWidth="5"
              strokeDasharray="113.1"
              strokeDashoffset={113.1 * (1 - pct / 100)}
            />
          </svg>
          <div id="skPct">{pct}%</div>
        </div>
      </div>

      {/* Center Stage Preview */}
      <div className="skStage" key={stageSkin.id}>
        <i className="cd tl" />
        <i className="cd tr" />
        <i className="cd bl" />
        <i className="cd br" />

        <div className="flex items-center justify-between w-full px-1">
          <div
            style={{
              fontFamily: 'Orbitron, sans-serif',
              fontSize: 15,
              fontWeight: 900,
              letterSpacing: '0.14em',
              color: stageUnlocked ? '#23f0c7' : '#ffd94a',
            }}
          >
            {stageSkin.name}
          </div>
          <div
            style={{
              fontFamily: 'Orbitron, sans-serif',
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: '0.08em',
              color: stageUnlocked ? '#a8ff3e' : '#ffd94a',
            }}
          >
            {stageEquipped ? 'EQUIPPED' : stageUnlocked ? 'UNLOCKED' : `${stageSkin.need}★ REQUIRED`}
          </div>
        </div>

        <canvas
          ref={stageCanvasRef}
          width={240}
          height={165}
          style={{ width: 220, height: 150, display: 'block', cursor: 'pointer' }}
          onClick={handleEquipStage}
        />

        <button
          className={`btn ${stageUnlocked ? (stageEquipped ? 'ghost' : 'primary') : 'warn'}`}
          style={{ minWidth: 190, padding: '10px 18px', fontSize: 12 }}
          onClick={handleEquipStage}
        >
          <span>{stageEquipped ? 'EQUIPPED' : stageUnlocked ? 'EQUIP SKIN' : `NEED ${stageSkin.need}★`}</span>
        </button>
      </div>

      {/* Horizontal Card Box at the Bottom */}
      <div className="skCrate">
        <i className="cd tl" />
        <i className="cd tr" />
        <i className="cd bl" />
        <i className="cd br" />

        <div
          style={{
            textAlign: 'center',
            fontFamily: 'Orbitron, sans-serif',
            fontSize: 10,
            letterSpacing: '0.18em',
            color: '#9aa6d8',
            marginBottom: -4,
          }}
        >
          TAP ONCE TO LIFT · TAP AGAIN TO PREVIEW
        </div>

        <div className="skTray">
          {SKINS.list.map((s) => {
            const ok = totalStars >= s.need;
            const sel = equippedId === s.id;
            const up = raisedId === s.id;
            return (
              <div
                key={s.id}
                ref={(el) => {
                  cardRefs.current[s.id] = el;
                }}
                className={`skinCard${ok ? '' : ' lock'}${sel ? ' sel' : ''}${up ? ' up' : ''}`}
                onClick={() => handleCardTap(s)}
              >
                <i className="cd tl" />
                <i className="cd tr" />
                <i className="cd bl" />
                <i className="cd br" />
                <div className="skArt">
                  <SkinThumbnail skin={s} />
                  {!ok && (
                    <div className="lockIc">
                      <LockIcon />
                    </div>
                  )}
                </div>
                <div className="skName">{s.name}</div>
                <div className="skState">
                  {sel ? 'EQUIPPED' : up ? 'TAP TO VIEW' : ok ? 'UNLOCKED' : `${s.need}★`}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
