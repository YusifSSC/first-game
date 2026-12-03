import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BackIcon,
  FingerIcon,
  GearIcon,
  MusicIcon,
  MuteIcon,
  PlayIcon,
  RestartIcon,
  ShirtIcon,
  ShopIcon,
  SoundIcon,
} from './components/Icons';
import { ShopScreen } from './components/ShopScreen';
import { SkinsScreen } from './components/SkinsScreen';
import { LevelPathStickmenCanvas, ModalHangingStickmen, SplashStickmanCanvas } from './components/StickmanDecor';
import { SND } from './game/audio';
import { GameEngine } from './game/engine';
import { Levels } from './game/levels';
import { Save } from './game/save';
import { GameState, HudSnapshot, TAU, U, WORLDS, WinSummary } from './game/types';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const pathWrapRef = useRef<HTMLDivElement | null>(null);
  const btnLRef = useRef<HTMLDivElement | null>(null);
  const btnRRef = useRef<HTMLDivElement | null>(null);

  const [screen, setScreen] = useState<GameState>('splash');
  const [settingsFrom, setSettingsFrom] = useState<'menu' | 'paused'>('menu');
  const [confirmReset, setConfirmReset] = useState(false);

  const [hud, setHud] = useState<HudSnapshot>({ levelIdx: 0, stars: 0, lit: 0, total: 1 });
  const [introText, setIntroText] = useState<string>('');
  const [introKey, setIntroKey] = useState(0);
  const [toastText, setToastText] = useState<string>('');
  const [toastKey, setToastKey] = useState(0);
  const [wipeKey, setWipeKey] = useState(0);
  const [depthKey, setDepthKey] = useState(0);
  const [depthRecede, setDepthRecede] = useState(false);
  const [winExiting, setWinExiting] = useState(false);

  const [tutTip, setTutTip] = useState<{ text: string; x: number; y: number } | null>(null);
  const [finger, setFinger] = useState<{ show: boolean; side: number; press: boolean }>({
    show: false,
    side: 0,
    press: false,
  });
  const [pressL, setPressL] = useState(false);
  const [pressR, setPressR] = useState(false);
  const [ripples, setRipples] = useState<{ id: number; side: number }[]>([]);

  const [winData, setWinData] = useState<WinSummary | null>(null);
  const [winStarsShown, setWinStarsShown] = useState(0);
  const [animScore, setAnimScore] = useState(0);
  const [failData, setFailData] = useState<{ why: 'spike' | 'fall'; pct: number } | null>(null);

  const [soundOn, setSoundOn] = useState(true);
  const [musicOn, setMusicOn] = useState(true);
  const [saveRev, setSaveRev] = useState(0);
  const [pathWidth, setPathWidth] = useState(360);
  const [waitPortal, setWaitPortal] = useState(false);
  const [droplets, setDroplets] = useState<{ id: number; x: number; y: number }[]>([]);

  const triggerToast = useCallback((msg: string) => {
    setToastText(msg);
    setToastKey((k) => k + 1);
  }, []);

  const spawnRipple = useCallback((side: number) => {
    const id = Date.now() + Math.random();
    setRipples((prev) => [...prev, { id, side }]);
    setTimeout(() => {
      setRipples((prev) => prev.filter((r) => r.id !== id));
    }, 520);
  }, []);

  useEffect(() => {
    Save.load();
    setSoundOn(Save.data.set.sound);
    setMusicOn(Save.data.set.music);
    setSaveRev((v) => v + 1);

    const cv = canvasRef.current;
    if (!cv) return;

    const eng = new GameEngine(cv, {
      onStateChange: (s) => {
        setScreen(s);
        setSaveRev((v) => v + 1);
        if (s !== 'win') setWinExiting(false);
        if (s === 'play') setDroplets([]);
      },
      onHud: (h) => setHud(h),
      onIntro: (title) => {
        setIntroText(title);
        setIntroKey((k) => k + 1);
      },
      onToast: triggerToast,
      onTutorial: (tip) => setTutTip(tip),
      onFinger: (f) => {
        setFinger((prev) => {
          if (f.show && f.press && !prev.press) {
            spawnRipple(f.side);
          }
          return f;
        });
      },
      onWaitPortal: (waiting) => setWaitPortal(waiting),
      onWin: (summary) => {
        setWinData(summary);
        setWinStarsShown(0);
        setSaveRev((v) => v + 1);
      },
      onFail: (why, pct) => {
        setFailData({ why, pct });
        setSaveRev((v) => v + 1);
      },
      onWipe: () => setWipeKey((k) => k + 1),
    });

    engineRef.current = eng;
    eng.init();

    const onResize = () => {
      eng.resize();
      if (pathWrapRef.current) setPathWidth(pathWrapRef.current.clientWidth || 360);
    };
    const onVis = () => {
      SND.resume();
      if (document.hidden && eng.state === 'play') eng.pause();
    };
    const onGest = () => {
      SND.init();
      SND.resume();
    };
    const onGlobalBtnPointer = (e: PointerEvent) => {
      if (eng.state === 'play') return;
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const btn = target.closest('button, .lvB, .skinCard, .iconBtn, .pillBtn, .bigRound, .backBtn, .circT');
      if (!btn) return;
      const id = Date.now() + Math.random();
      const rect = btn.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      setDroplets((prev) => [...prev.slice(-10), { id, x, y }]);
      window.setTimeout(() => {
        setDroplets((prev) => prev.filter((d) => d.id !== id));
      }, 860);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.repeat) return;
      if (eng.state === 'splash') {
        eng.endSplash();
        return;
      }
      if (eng.state === 'play') {
        if (eng.p && eng.p.state === 'wait') {
          if (['Space', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD', 'KeyW', 'Enter'].includes(e.code)) {
            eng.triggerPortal();
          }
          return;
        }
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') eng.press(-1);
        if (e.code === 'ArrowRight' || e.code === 'KeyD') eng.press(1);
        if ((e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') && eng.p) {
          eng.press(eng.p.facing);
        }
      }
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (eng.state === 'play') eng.pause();
        else if (eng.state === 'paused') eng.resume();
      }
      if (e.code === 'KeyR' && ['play', 'paused', 'fail', 'win'].includes(eng.state)) {
        eng.restart();
      }
      if (e.code === 'Enter') {
        if (eng.state === 'win') handleNextLevel();
        else if (eng.state === 'fail') eng.restart();
        else if (eng.state === 'menu') eng.playContinue();
      }
    };

    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', onVis);
    document.addEventListener('pointerdown', onGest);
    document.addEventListener('pointerdown', onGlobalBtnPointer, true);
    document.addEventListener('keydown', onGest);
    window.addEventListener('keydown', onKeyDown);

    return () => {
      eng.destroy();
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVis);
      document.removeEventListener('pointerdown', onGest);
      document.removeEventListener('pointerdown', onGlobalBtnPointer, true);
      document.removeEventListener('keydown', onGest);
      window.removeEventListener('keydown', onKeyDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Animate victory stars sequentially and smoothly count up final score
  useEffect(() => {
    if (screen !== 'win' || !winData) return;
    setWinStarsShown(0);
    setAnimScore(0);
    const timers: number[] = [];
    for (let i = 0; i < winData.stars; i++) {
      const t = window.setTimeout(() => {
        setWinStarsShown((c) => Math.max(c, i + 1));
        SND.play('star', { i });
      }, 520 + i * 290);
      timers.push(t);
    }
    let raf = 0;
    const t0 = performance.now();
    const dur = 880;
    const tick = (now: number) => {
      const p = U.clamp((now - t0) / dur, 0, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      setAnimScore(Math.round(winData.score * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      timers.forEach(clearTimeout);
      cancelAnimationFrame(raf);
    };
  }, [screen, winData]);

  // Measure path width and scroll current level cleanly into view
  useEffect(() => {
    if (screen !== 'menu') return;
    const wrap = pathWrapRef.current;
    if (!wrap) return;
    requestAnimationFrame(() => {
      setPathWidth(wrap.clientWidth || 360);
      const step = 138;
      const H = Levels.count * step + 185;
      const cur = Math.min(Save.data.unlocked - 1, Levels.count - 1);
      const top = H - 125 - cur * step - 76;
      wrap.scrollTop = Math.max(0, top - wrap.clientHeight * 0.56);
    });
  }, [screen, saveRev]);

  const handleNextLevel = () => {
    const eng = engineRef.current;
    if (!eng || winExiting) return;
    SND.init();
    SND.play('open');
    setWinExiting(true);
    setDepthKey((k) => k + 1);
    setTimeout(() => {
      setWinExiting(false);
      eng.next();
      setDepthRecede(false);
      requestAnimationFrame(() => {
        setDepthRecede(true);
      });
      setTimeout(() => setDepthRecede(false), 640);
    }, 390);
  };

  const toggleSound = () => {
    SND.init();
    const next = !Save.data.set.sound;
    Save.set('sound', next);
    setSoundOn(next);
    SND.apply();
    SND.play('ui');
  };

  const toggleMusic = () => {
    SND.init();
    const next = !Save.data.set.music;
    Save.set('music', next);
    setMusicOn(next);
    SND.apply();
    SND.play('ui');
  };

  const totalStars = useMemo(() => {
    void saveRev;
    return Save.totalStars();
  }, [saveRev]);

  const clearedCount = useMemo(() => {
    void saveRev;
    return Object.keys(Save.data.stars).length;
  }, [saveRev]);

  const currentWorldName = useMemo(() => {
    void saveRev;
    return WORLDS[Math.min(5, Math.floor((Save.data.unlocked - 1) / 10))];
  }, [saveRev]);

  const pathNodes = useMemo(() => {
    void saveRev;
    const N = Levels.count;
    const step = 138;
    const H = N * step + 185;
    const items = [];
    for (let i = 0; i < N; i++) {
      const x = i % 2 === 0 ? 0.32 : 0.68;
      const top = H - 125 - i * step - 76;
      const un = Levels.open(i);
      const cur = i === Save.data.unlocked - 1 && un;
      const st = Save.data.stars[i] || 0;
      const gate = i >= 20 && totalStars < 50 && i < Save.data.unlocked;
      items.push({ i, x, top, un, cur, st, gate });
    }
    return { H, items };
  }, [saveRev, totalStars]);

  const pathD = useMemo(() => {
    const W = pathWidth;
    let d = '';
    const pts = pathNodes.items;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const ax = a.x * W;
      const ay = a.top + 38;
      const bx = b.x * W;
      const by = b.top + 38;
      d += `M ${ax} ${ay - 38} C ${ax} ${ay - 90}, ${bx} ${by + 90}, ${bx} ${by + 38} `;
    }
    return d;
  }, [pathNodes, pathWidth]);

  const inGame = screen === 'play' || screen === 'paused';
  const ringOffset = 100.5 * (1 - (hud.total ? hud.lit / hud.total : 0));

  // Position pointing finger over the active TAP pad
  const fingerPos = useMemo(() => {
    if (!finger.show) return { left: -200, top: -200 };
    const el = finger.side === 0 ? btnLRef.current : btnRRef.current;
    if (!el) return { left: -200, top: -200 };
    const r = el.getBoundingClientRect();
    return { left: r.left + r.width / 2 - 28, top: r.bottom - 30 };
  }, [finger.show, finger.side]);

  // Fail pie SVG arc
  const failPiePath = useMemo(() => {
    if (!failData) return '';
    const pct = failData.pct;
    if (pct >= 100) return '';
    const R = 30;
    const cx = 33;
    const cy = 33;
    const a = (1 - pct / 100) * TAU - Math.PI / 2;
    const x = cx + Math.cos(a) * R;
    const y = cy + Math.sin(a) * R;
    const lg = 1 - pct / 100 > 0.5 ? 1 : 0;
    return `M ${cx} ${cy} L ${cx} ${cy - R} A ${R} ${R} 0 ${lg} 1 ${x.toFixed(2)} ${y.toFixed(2)} Z`;
  }, [failData]);

  return (
    <>
      <canvas
        ref={canvasRef}
        id="game"
        className={depthRecede ? 'depth-recede' : ''}
        onPointerDown={(e) => {
          e.preventDefault();
          SND.init();
          if (engineRef.current && engineRef.current.state === 'play') {
            engineRef.current.press(e.clientX < window.innerWidth / 2 ? -1 : 1);
          }
        }}
        onContextMenu={(e) => e.preventDefault()}
      />
      <div id="vig" />
      {wipeKey > 0 && <div id="wipe" key={wipeKey} className="play" />}
      {depthKey > 0 && <div id="depthFlash" key={`df-${depthKey}`} className="play" />}

      <div id="ui">
        {/* HUD (ONLY RENDERED DURING GAMEPLAY OR PAUSE) */}
        {inGame && (
          <div id="hud">
            <div id="ringWrap">
              <svg width="44" height="44">
                <circle cx="22" cy="22" r="16" fill="none" stroke="rgba(60,70,130,.4)" strokeWidth="3.2" />
                <circle
                  id="ringFg"
                  cx="22"
                  cy="22"
                  r="16"
                  fill="none"
                  stroke="#23f0c7"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  strokeDasharray="100.5"
                  strokeDashoffset={ringOffset}
                  style={{ filter: 'drop-shadow(0 0 4px rgba(35,240,199,.8))' }}
                />
              </svg>
              <div id="ringNum">{hud.levelIdx + 1}</div>
            </div>

            <div id="hudStars">
              {[0, 1, 2].map((idx) => (
                <svg key={idx} className={`hs${idx < hud.stars ? ' on' : ''}`} viewBox="0 0 24 24">
                  <path d="M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8-6.1-3.5-6.1 3.5 1.4-6.8L2.2 9.1l6.9-.8z" />
                </svg>
              ))}
            </div>

            <div id="hudRight">
              <button
                className={`hudBtn${!soundOn ? ' muted' : ''}`}
                id="hMute"
                aria-label="Toggle Sound"
                onClick={toggleSound}
              >
                {soundOn ? <SoundIcon /> : <MuteIcon />}
              </button>
              <button
                className="hudBtn"
                id="hRst"
                aria-label="Restart Level"
                onClick={() => {
                  SND.init();
                  SND.play('ui');
                  engineRef.current?.restart();
                }}
              >
                <RestartIcon />
              </button>
              <button
                className="hudBtn"
                id="hPause"
                aria-label="Pause"
                onClick={() => {
                  SND.init();
                  SND.play('open');
                  engineRef.current?.pause();
                }}
              >
                <i />
                <i />
              </button>
            </div>
          </div>
        )}

        {/* TAP TO START PORTAL PROMPT */}
        {screen === 'play' && waitPortal && (
          <div
            id="waitPrompt"
            onPointerDown={(e) => {
              e.preventDefault();
              SND.init();
              engineRef.current?.triggerPortal();
            }}
          >
            <div className="waitBadge">TAP TO START</div>
            <div className="waitSub">OPEN PORTAL TO BEGIN</div>
          </div>
        )}

        {/* TOUCH CONTROLS (ONLY AFTER PORTAL STARTS) */}
        {screen === 'play' && !waitPortal && (
          <div id="ctrlBar">
            <div
              ref={btnLRef}
              id="btnL"
              className={`jbtn${pressL || (finger.show && finger.side === 0 && finger.press) ? ' press' : ''}`}
              onPointerDown={(e) => {
                e.preventDefault();
                SND.init();
                setPressL(true);
                engineRef.current?.press(-1);
              }}
              onPointerUp={() => setPressL(false)}
              onPointerCancel={() => setPressL(false)}
              onPointerLeave={() => setPressL(false)}
            >
              <span className="tap">&lsaquo; TAP</span>
              {ripples
                .filter((r) => r.side === 0)
                .map((r) => (
                  <span key={r.id} className="ripple" />
                ))}
            </div>

            <div
              ref={btnRRef}
              id="btnR"
              className={`jbtn${pressR || (finger.show && finger.side === 1 && finger.press) ? ' press' : ''}`}
              onPointerDown={(e) => {
                e.preventDefault();
                SND.init();
                setPressR(true);
                engineRef.current?.press(1);
              }}
              onPointerUp={() => setPressR(false)}
              onPointerCancel={() => setPressR(false)}
              onPointerLeave={() => setPressR(false)}
            >
              <span className="tap">TAP &rsaquo;</span>
              {ripples
                .filter((r) => r.side === 1)
                .map((r) => (
                  <span key={r.id} className="ripple" />
                ))}
            </div>
          </div>
        )}

        {/* POINTING INDEX FINGER TUTORIAL */}
        {finger.show && (
          <div
            className={`finger${finger.press ? ' press' : ''}`}
            style={{ left: fingerPos.left, top: fingerPos.top }}
          >
            <FingerIcon />
          </div>
        )}

        {tutTip && screen === 'play' && !waitPortal && (
          <div
            id="tutTip"
            className="pulse"
            style={{
              left: U.clamp(tutTip.x, 100, window.innerWidth - 100),
              top: Math.max(76, tutTip.y),
            }}
          >
            {tutTip.text}
          </div>
        )}

        {introKey > 0 && (
          <div id="intro" key={`intro-${introKey}`} className="show">
            <div className="big">{introText}</div>
          </div>
        )}

        {toastKey > 0 && (
          <div id="toast" key={`toast-${toastKey}`} className="show">
            {toastText}
          </div>
        )}

        {/* SPLASH (FLICKER + SMOOTH SWEEP + REAL WHITE NEON STICKMAN) */}
        <div
          className={`screen${screen === 'splash' ? ' active' : ''}`}
          id="scr-splash"
          onPointerDown={() => engineRef.current?.endSplash()}
        >
          <div className="splashAura">
            <div className="splashGlowOrb" />
            <div className="splashLogoWrap">
              <div className="splashSweepMask">
                <svg id="splashLogo" viewBox="0 0 640 150">
                  <text x="320" y="112" textAnchor="middle">
                    GLOWIX
                  </text>
                </svg>
                <div className="splashSweep" />
              </div>

              {screen === 'splash' && <SplashStickmanCanvas />}
            </div>
            <div id="splashRule" />
            <div id="splashSub">NEON PHYSICS PLATFORMER</div>
            <div id="splashStudio">STUDIO EDITION</div>
          </div>
          <div id="splashBy">
            by <b>ssc63</b>
          </div>
          <div id="splashSkip">TAP TO SKIP</div>
        </div>

        {/* MENU */}
        <div className={`screen${screen === 'menu' ? ' active' : ''}`} id="scr-menu">
          <div id="menuTop">
            <div id="mStars">
              <span className="st">★</span>
              <span id="mStarNum">{totalStars}</span>
            </div>
            <div id="menuLogo">
              <span className="menuLogoTxt">GLOWIX</span>
              <span className="menuLogoSweep" aria-hidden="true" />
              <span className="menuLogoLine" aria-hidden="true" />
            </div>
            <div className="topBtns">
              <button
                className={`iconBtn${!soundOn ? ' muted' : ''}`}
                id="mMute"
                aria-label="Toggle Sound"
                onClick={toggleSound}
              >
                {soundOn ? <SoundIcon /> : <MuteIcon />}
              </button>
              <button
                className="iconBtn"
                id="mGear"
                aria-label="Settings"
                onClick={() => {
                  SND.init();
                  SND.play('open');
                  setSettingsFrom('menu');
                  engineRef.current?.setState('settings');
                }}
              >
                <GearIcon />
              </button>
            </div>
          </div>

          <div id="menuBody">
            <div id="heroPanel">
              <i className="cd tl" />
              <i className="cd tr" />
              <i className="cd bl" />
              <i className="cd br" />
              <div className="logo">GLOWIX</div>
              <div className="tagline">JUMP. FLIP. GLOW.</div>
              <div className="sub" style={{ textAlign: 'left' }}>
                Blocks float weightless: hit one harder and it glides farther, then stays where it stops. Light them
                all — 4-split, 360° spin, bouncer, warp, and magnet blocks create wild chain reactions.
              </div>
              <div id="heroStats">
                <div className="statRow">
                  <span>STARS</span>
                  <b>{totalStars}</b>
                </div>
                <div className="statRow">
                  <span>CLEARED</span>
                  <b>{clearedCount}</b>
                </div>
                <div className="statRow">
                  <span>WORLD</span>
                  <b>{currentWorldName}</b>
                </div>
              </div>
            </div>

            <div id="pathViewportWrap">
              <div id="pathWrap" ref={pathWrapRef}>
                <div id="pathInner" style={{ height: pathNodes.H }}>
                  <svg id="pathSvg" width={pathWidth} height={pathNodes.H}>
                    <path
                      d={pathD}
                      fill="none"
                      stroke="#b9a0ff"
                      strokeWidth="3.2"
                      strokeLinecap="round"
                      strokeDasharray="1 12"
                      opacity="0.7"
                    />
                  </svg>

                  {pathNodes.items.map(({ i, x, top, un, cur, st, gate }) => (
                    <React.Fragment key={i}>
                      {i % 10 === 0 && (
                        <div className="worldLbl" style={{ top: top + 88 }}>
                          WORLD {i / 10 + 1} · {WORLDS[i / 10]}
                        </div>
                      )}
                      {i === 20 && (
                        <div className={`gateLbl${totalStars >= 50 ? ' open' : ''}`} style={{ top: top + 92 }}>
                          {totalStars >= 50 ? '★ 50 REACHED · OPEN' : '🔒 50★ REQUIRED'}
                        </div>
                      )}
                      <div
                        className={`lvB${!un ? (gate ? ' gatelock' : ' locked') : ''}${cur ? ' current' : ''}${
                          i % 5 === 4 ? ' helper' : ''
                        }`}
                        style={{ left: `calc(${x * 100}% - 38px)`, top }}
                        onClick={() => {
                          SND.init();
                          if (un) {
                            SND.play('open');
                            engineRef.current?.start(i);
                          } else if (gate) {
                            SND.play('ui');
                            triggerToast(`COLLECT 50★ (${totalStars}/50)`);
                          }
                        }}
                      >
                        <span className="lvBGlass" aria-hidden="true" />
                        <span className="lvNum">{i + 1}</span>
                        {i % 5 === 4 && (
                          <span className="lvHelperStar" aria-hidden="true">
                            ★
                          </span>
                        )}
                      </div>
                      <div className="lvStars" style={{ left: `calc(${x * 100}% - 21px)`, top: top - 19 }}>
                        {[0, 1, 2].map((k) => (
                          <span key={k} className={k < st ? 'on' : ''}>
                            ★
                          </span>
                        ))}
                      </div>
                    </React.Fragment>
                  ))}
                </div>
              </div>
              <LevelPathStickmenCanvas
                active={screen === 'menu'}
                width={pathWidth}
                height={pathNodes.H}
                nodes={pathNodes.items}
                scrollWrapRef={pathWrapRef}
              />
            </div>
          </div>

          <div id="menuBottom">
            <button
              className="pillBtn"
              id="bSkins"
              onClick={() => {
                SND.init();
                SND.play('open');
                engineRef.current?.setState('skins');
              }}
            >
              <ShirtIcon />
              <span>SKINS</span>
            </button>
            <button
              id="bPlay"
              aria-label="Play"
              onClick={() => {
                SND.init();
                SND.play('open');
                engineRef.current?.playContinue();
              }}
            >
              <PlayIcon />
            </button>
            <button
              className="pillBtn"
              id="bShop"
              onClick={() => {
                SND.init();
                SND.play('open');
                engineRef.current?.setState('shop');
              }}
            >
              <ShopIcon />
              <span>SHOP</span>
            </button>
          </div>
        </div>

        {/* SKINS CARD BOX */}
        <SkinsScreen
          active={screen === 'skins'}
          totalStars={totalStars}
          onBack={() => engineRef.current?.setState('menu')}
          onToast={triggerToast}
        />

        {/* NEON SHOP (SKINS + TRAIL EFFECTS) */}
        <ShopScreen
          active={screen === 'shop'}
          totalStars={totalStars}
          onBack={() => engineRef.current?.setState('menu')}
          onToast={triggerToast}
          onEquipChange={() => setSaveRev((v) => v + 1)}
        />

        {/* SETTINGS */}
        <div className={`screen${screen === 'settings' ? ' active' : ''}`} id="scr-settings">
          <div className="panel">
            <i className="cd tl" />
            <i className="cd tr" />
            <i className="cd bl" />
            <i className="cd br" />
            <div className="logo small">SETTINGS</div>
            <div className="circRow">
              <div className="circCol">
                <button className={`circT${soundOn ? ' on' : ''}`} id="tSnd" onClick={toggleSound}>
                  <SoundIcon />
                </button>
                <div className="circLbl">SOUND</div>
              </div>
              <div className="circCol">
                <button className={`circT${musicOn ? ' on' : ''}`} id="tMus" onClick={toggleMusic}>
                  <MusicIcon />
                </button>
                <div className="circLbl">MUSIC</div>
              </div>
            </div>
            <div className="divider" />
            {!confirmReset ? (
              <button
                className="btn ghost"
                id="tReset"
                onClick={() => {
                  SND.init();
                  SND.play('ui');
                  setConfirmReset(true);
                }}
              >
                <span>RESET PROGRESS</span>
              </button>
            ) : (
              <div className="flex flex-col items-center gap-2 w-full">
                <div className="sub" style={{ color: '#ff3355' }}>
                  Erase all stars and unlocked levels?
                </div>
                <div className="flex gap-2">
                  <button
                    className="btn warn"
                    style={{ minWidth: 110, padding: '8px 14px', fontSize: 11 }}
                    onClick={() => {
                      SND.init();
                      SND.play('ui');
                      Save.reset();
                      setSoundOn(Save.data.set.sound);
                      setMusicOn(Save.data.set.music);
                      SND.apply();
                      setConfirmReset(false);
                      setSaveRev((v) => v + 1);
                      triggerToast('PROGRESS RESET');
                    }}
                  >
                    <span>CONFIRM</span>
                  </button>
                  <button
                    className="btn ghost"
                    style={{ minWidth: 110, padding: '8px 14px', fontSize: 11 }}
                    onClick={() => {
                      SND.init();
                      SND.play('ui');
                      setConfirmReset(false);
                    }}
                  >
                    <span>CANCEL</span>
                  </button>
                </div>
              </div>
            )}
            <button
              className="btn primary"
              id="setDone"
              onClick={() => {
                SND.init();
                SND.play('close');
                setConfirmReset(false);
                engineRef.current?.setState(settingsFrom === 'paused' ? 'paused' : 'menu');
              }}
            >
              <span>DONE</span>
            </button>
          </div>
        </div>

        {/* PAUSE */}
        <div className={`screen${screen === 'paused' ? ' active' : ''}`} id="scr-pause">
          <div className="panel">
            <i className="cd tl" />
            <i className="cd tr" />
            <i className="cd bl" />
            <i className="cd br" />
            <div className="logo small">PAUSED</div>
            <button
              className="btn primary"
              id="pResume"
              onClick={() => {
                SND.init();
                SND.play('close');
                engineRef.current?.resume();
              }}
            >
              <span>RESUME</span>
            </button>
            <button
              className="btn"
              id="pRestart"
              onClick={() => {
                SND.init();
                SND.play('ui');
                engineRef.current?.restart();
              }}
            >
              <span>RESTART</span>
            </button>
            <button
              className="btn"
              id="pSettings"
              onClick={() => {
                SND.init();
                SND.play('open');
                setSettingsFrom('paused');
                engineRef.current?.setState('settings');
              }}
            >
              <span>SETTINGS</span>
            </button>
            <button
              className="btn ghost"
              id="pMenu"
              onClick={() => {
                SND.init();
                SND.play('close');
                engineRef.current?.toMenu();
              }}
            >
              <span>MAIN MENU</span>
            </button>
          </div>
        </div>

        {/* VICTORY (FULL-MAP REVEAL FIRST, THEN STAGGERED ANIMATED CARD + HANGING STICKMEN) */}
        <div
          className={`screen${screen === 'win' && winData ? (winExiting ? ' next-exit' : ' active') : ''}`}
          id="scr-win"
          style={{ justifyContent: 'flex-start', paddingTop: 'calc(14px + env(safe-area-inset-top))' }}
        >
          {winData && (
            <>
              <div className="banner winBannerAnim">
                <div className="rule" />
                <div className="btxt" id="winBanner">
                  LEVEL {winData.idx + 1}
                  <br />
                  COMPLETE
                </div>
                <div className="rule" />
              </div>

              <div className="starRow winStarsAnim" style={{ marginTop: 10 }}>
                {[0, 1, 2].map((i) => (
                  <span key={i} className={`starSlot${i < winStarsShown ? ' filled' : ''}`}>
                    ★
                  </span>
                ))}
              </div>

              {winData.newBest && (
                <div className="badge winBadgeAnim" id="newBest" style={{ marginTop: 2 }}>
                  NEW BEST!
                </div>
              )}

              {winData.gate && (
                <div className="sub" id="gateMsg" style={{ color: 'var(--gold)' }}>
                  COLLECT 50★ TO OPEN WORLD 3+
                </div>
              )}

              <div className="panel winCardAnim" style={{ marginTop: 8, background: 'rgba(11,6,34,.84)' }}>
                <ModalHangingStickmen mode="win" active={screen === 'win' && !winExiting} />
                <i className="cd tl" />
                <i className="cd tr" />
                <i className="cd bl" />
                <i className="cd br" />
                <div className="breakdown" id="bd">
                  <div>
                    <span>STARS ×{winData.stars}</span>
                    <span>{winData.stars * 100}</span>
                  </div>
                  <div>
                    <span>BLOCKS LIT ×{winData.lit}</span>
                    <span>{winData.lit * 50}</span>
                  </div>
                  <div>
                    <span>FLIPS</span>
                    <span>{winData.flips}</span>
                  </div>
                  <div>
                    <span>FINISH</span>
                    <span>300</span>
                  </div>
                  <div className="total">
                    <span>TOTAL</span>
                    <span>{animScore}</span>
                  </div>
                </div>
              </div>

              <div style={{ flex: 1 }} />
              <button className="bigRound winNextAnim" id="wNext" aria-label="Next Level" onClick={handleNextLevel}>
                <PlayIcon />
              </button>
              <div className="winActionsAnim" style={{ display: 'flex', gap: 10, marginTop: 10 }}>
                <button
                  className="btn ghost"
                  id="wReplay"
                  onClick={() => {
                    SND.init();
                    SND.play('ui');
                    engineRef.current?.restart();
                  }}
                >
                  <span>REPLAY</span>
                </button>
                <button
                  className="btn ghost"
                  id="wMenu"
                  onClick={() => {
                    SND.init();
                    SND.play('close');
                    engineRef.current?.toMenu();
                  }}
                >
                  <span>MAIN MENU</span>
                </button>
              </div>
              <div style={{ height: 8 }} />
            </>
          )}
        </div>

        {/* FAIL */}
        <div className={`screen${screen === 'fail' && failData ? ' active' : ''}`} id="scr-fail">
          {failData && (
            <div className="panel purple">
              <ModalHangingStickmen mode="fail" active={screen === 'fail' && !!failData} />
              <i className="cd tl" />
              <i className="cd tr" />
              <i className="cd bl" />
              <i className="cd br" />
              <h2 id="failTitle">GAME OVER</h2>
              <div className="pieWrap">
                <div className="pie">
                  <svg width="66" height="66">
                    <circle cx="33" cy="33" r="30" fill="#23f0c7" />
                    {failPiePath && <path id="failSlice" d={failPiePath} fill="#0b0630" />}
                  </svg>
                </div>
                <div className="piePct" id="failPct">
                  {failData.pct}%
                </div>
              </div>
              <div className="sub" id="failWhy">
                {failData.why === 'spike' ? 'Spikes! Watch the red edges.' : 'You fell into the void.'}
              </div>
              <div id="failStars">★ {totalStars}</div>
              <button
                className="btn primary"
                id="fRetry"
                onClick={() => {
                  SND.init();
                  SND.play('ui');
                  engineRef.current?.restart();
                }}
              >
                <span>RESTART LEVEL</span>
              </button>
              <button
                className="btn warn"
                id="fMenu"
                onClick={() => {
                  SND.init();
                  SND.play('close');
                  engineRef.current?.toMenu();
                }}
              >
                <span>MAIN MENU</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* WATER DROPLET RIPPLE LAYER */}
      <div id="dropletLayer">
        {droplets.map((d) => (
          <div key={d.id} className="waterDrop" style={{ left: d.x, top: d.y }}>
            <span className="dropCore" />
            <span className="dropRing r1" />
            <span className="dropRing r2" />
            <span className="dropRing r3" />
          </div>
        ))}
      </div>
    </>
  );
}
