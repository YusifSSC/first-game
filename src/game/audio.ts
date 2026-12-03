import { Save } from './save';
import { U } from './types';

const BG_MUSIC_URL = '/assets/aistudio/arxafonmahnisi_2258e968.mp3';

class AudioEngine {
  private ctx: AudioContext | null = null;
  private out!: GainNode;
  private sfx!: GainNode;
  private mus!: GainNode;
  private nb!: AudioBuffer;
  private bgBuf: AudioBuffer | null = null;
  private bgSrc: AudioBufferSourceNode | null = null;
  private loadingStarted = false;
  private musicActive = false;
  private musicMode: 'menu' | 'play' = 'menu';
  private v = 0;
  private readonly MAX = 24;
  private lastSoftAt = 0;
  private lastChimeAt = 0;

  init() {
    if (this.ctx) {
      this.resume();
      return;
    }
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
    } catch {
      return;
    }
    const c = this.ctx;
    this.out = c.createGain();
    this.out.gain.value = 0.96;

    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 20;
    comp.ratio.value = 6;
    comp.attack.value = 0.003;
    comp.release.value = 0.18;
    this.out.connect(comp);
    comp.connect(c.destination);

    this.sfx = c.createGain();
    this.sfx.connect(this.out);

    this.mus = c.createGain();
    this.mus.connect(this.out);

    const n = Math.floor(c.sampleRate);
    this.nb = c.createBuffer(1, n, c.sampleRate);
    const d = this.nb.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;

    this.apply();
    this.loadMusic();
    this.resume();
  }

  private async loadMusic() {
    if (this.loadingStarted || !this.ctx) return;
    this.loadingStarted = true;
    try {
      const bgRes = await fetch(BG_MUSIC_URL);
      if (bgRes.ok && this.ctx) {
        const buf = await bgRes.arrayBuffer();
        this.bgBuf = await this.ctx.decodeAudioData(buf);
        this.ensureMusicLoop();
      }
    } catch {
      // ignore fetch errors
    }
  }

  private ensureMusicLoop() {
    if (!this.ctx || !this.bgBuf || this.musicActive) return;
    const s = Save.data.set;
    if (!s.music || !s.sound) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.bgBuf;
    src.loop = true;
    src.connect(this.mus);
    src.start(0);
    src.onended = () => {
      if (this.bgSrc === src) {
        this.bgSrc = null;
        this.musicActive = false;
      }
    };
    this.bgSrc = src;
    this.musicActive = true;
  }

  setMusicMode(mode: 'menu' | 'play') {
    this.musicMode = mode;
    this.apply();
  }

  resume() {
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') {
      this.ctx
        .resume()
        .then(() => this.ensureMusicLoop())
        .catch(() => {});
    } else {
      this.ensureMusicLoop();
    }
  }

  apply() {
    if (!this.ctx) return;
    const s = Save.data.set;
    const t = this.ctx.currentTime;
    const musTarget = s.music && s.sound ? (this.musicMode === 'play' ? 0.06 : 0.25) : 0;
    this.mus.gain.setTargetAtTime(musTarget, t, 0.14);
    this.sfx.gain.setTargetAtTime(s.sound ? 1.0 : 0, t, 0.04);
    if (s.music && s.sound) {
      this.ensureMusicLoop();
    }
  }

  private slot() {
    if (this.v >= this.MAX) return false;
    this.v++;
    return true;
  }

  /** Robotic glitch/buzz chirp on UI button press */
  private playRoboticClick() {
    const c = this.ctx;
    if (!c) return;
    const t = c.currentTime;
    // Rapid stepped robotic modulation
    this.tone('sawtooth', 980, 340, 0.022, 0.18, t);
    this.tone('square', 640, 1280, 0.024, 0.14, t + 0.014);
    this.tone('sawtooth', 420, 180, 0.026, 0.15, t + 0.028);
    // Crisp digital buzz static
    this.noise('bandpass', 2400, 1100, 0.042, 0.22, t, this.sfx, 5.2);
  }

  /** Soft pillowy marimba-like tap for routine block landings/touches */
  private playSoftTouch(pitchScale = 1) {
    const now = performance.now();
    if (now - this.lastSoftAt < 34) return;
    this.lastSoftAt = now;
    const c = this.ctx;
    if (!c) return;
    const t = c.currentTime;
    const f = 220 * pitchScale;
    this.tone('sine', f, f * 0.58, 0.11, 0.24, t);
    this.tone('triangle', f * 2.0, f * 1.35, 0.065, 0.09, t);
  }

  /** Warm soft bell-chime when coloring/lighting a block */
  private playSoftLight(idx = 0) {
    const now = performance.now();
    if (now - this.lastChimeAt < 32) return;
    this.lastChimeAt = now;
    const c = this.ctx;
    if (!c) return;
    const t = c.currentTime;
    const notes = [392, 440, 493.88, 587.33, 659.25, 739.99, 880, 987.77];
    const f = notes[U.clamp(idx, 0, 100) % notes.length];
    // Pillowy fundamental + soft harmonic bloom
    this.tone('sine', f, f * 1.005, 0.36, 0.26, t);
    this.tone('triangle', f * 1.5, f * 1.5, 0.22, 0.08, t + 0.01);
    this.tone('sine', f * 2, f * 2, 0.28, 0.07, t + 0.02);
  }

  private tone(
    type: OscillatorType,
    f0: number,
    f1: number,
    dur: number,
    vol: number,
    when?: number,
    dest?: AudioNode
  ) {
    const c = this.ctx;
    if (!c || !this.slot()) return;
    const w = when || c.currentTime;
    const d = dest || this.sfx;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(20, f0), w);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), w + dur);
    g.gain.setValueAtTime(0.0001, w);
    g.gain.exponentialRampToValueAtTime(Math.max(0.001, vol), w + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, w + dur);
    o.connect(g);
    g.connect(d);
    o.start(w);
    o.stop(w + dur + 0.05);
    o.onended = () => {
      this.v--;
      try {
        o.disconnect();
        g.disconnect();
      } catch {
        // ignore
      }
    };
  }

  private noise(
    ft: BiquadFilterType,
    f0: number,
    f1: number,
    dur: number,
    vol: number,
    when?: number,
    dest?: AudioNode,
    q = 1
  ) {
    const c = this.ctx;
    if (!c || !this.slot()) return;
    const w = when || c.currentTime;
    const d = dest || this.sfx;
    const s = c.createBufferSource();
    s.buffer = this.nb;
    const f = c.createBiquadFilter();
    f.type = ft;
    f.Q.value = q;
    f.frequency.setValueAtTime(Math.max(40, f0), w);
    f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), w + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, w);
    g.gain.exponentialRampToValueAtTime(Math.max(0.001, vol), w + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, w + dur);
    s.connect(f);
    f.connect(g);
    g.connect(d);
    s.start(w);
    s.stop(w + dur + 0.04);
    s.onended = () => {
      this.v--;
      try {
        s.disconnect();
        f.disconnect();
        g.disconnect();
      } catch {
        // ignore
      }
    };
  }

  play(n: string, o: { i?: number } = {}) {
    if (!Save.data.set.sound) return;
    this.init();
    if (!this.ctx) return;
    this.resume();
    const t = this.ctx.currentTime;

    switch (n) {
      case 'ui':
        this.playRoboticClick();
        break;
      case 'open':
        this.playRoboticClick();
        this.tone('sine', 380, 720, 0.12, 0.1, t + 0.015);
        break;
      case 'close':
        this.playRoboticClick();
        this.tone('sine', 620, 310, 0.11, 0.09, t + 0.015);
        break;
      case 'prep':
        this.tone('sine', 190, 130, 0.075, 0.14);
        break;
      case 'jump':
        this.tone('sine', 300, 680, 0.17, 0.28);
        this.noise('bandpass', 780, 1650, 0.1, 0.1);
        break;
      case 'double':
        this.noise('bandpass', 520, 2300, 0.18, 0.22);
        this.tone('triangle', 520, 1040, 0.15, 0.2);
        this.tone('sine', 1180, 1620, 0.13, 0.1, t + 0.04);
        break;
      case 'land':
        this.playSoftTouch(0.95);
        break;
      case 'cling':
        this.playSoftTouch(1.06);
        break;
      case 'boing':
        this.playSoftTouch(1.16);
        break;
      case 'light':
        this.playSoftTouch(1.0);
        this.playSoftLight(o.i || 0);
        break;
      case 'spread':
        this.playSoftLight((o.i || 0) + 2);
        break;
      case 'split':
        this.playSoftLight((o.i || 0) + 1);
        this.tone('triangle', 520, 960, 0.16, 0.15);
        this.noise('highpass', 3200, 6400, 0.14, 0.12);
        break;
      case 'spin360':
        this.playSoftLight(3);
        this.tone('sine', 360, 940, 0.32, 0.2);
        this.tone('triangle', 940, 460, 0.24, 0.1, t + 0.1);
        break;
      case 'bounce':
        this.playSoftTouch(1.22);
        this.tone('sine', 250, 820, 0.24, 0.28);
        break;
      case 'pulse':
        this.playSoftLight(2);
        this.tone('sine', 260, 90, 0.34, 0.3);
        this.noise('bandpass', 580, 2000, 0.26, 0.16);
        break;
      case 'warp':
        this.tone('sine', 420, 1260, 0.22, 0.22);
        this.tone('triangle', 1260, 630, 0.2, 0.16, t + 0.08);
        break;
      case 'star': {
        const f = [880, 1108.73, 1318.51][(o.i || 0) % 3];
        this.tone('sine', f, f, 0.4, 0.36);
        this.tone('sine', f * 1.5, f * 1.5, 0.28, 0.13);
        this.noise('highpass', 5800, 8800, 0.15, 0.06);
        break;
      }
      case 'praise':
        this.tone('triangle', 880, 1320, 0.14, 0.14);
        this.tone('sine', 1320, 1760, 0.13, 0.09, t + 0.05);
        break;
      case 'magnet':
        this.tone('sine', 180, 760, 0.46, 0.24);
        this.noise('bandpass', 300, 1850, 0.5, 0.18);
        this.tone('triangle', 760, 310, 0.42, 0.12, t + 0.1);
        break;
      case 'rocket':
        this.noise('bandpass', 320, 2400, 0.56, 0.28);
        this.tone('sawtooth', 160, 520, 0.48, 0.14);
        this.tone('sine', 260, 740, 0.44, 0.16, t + 0.04);
        break;
      case 'boom':
        this.noise('lowpass', 3000, 140, 0.48, 0.5);
        this.tone('sine', 98, 40, 0.4, 0.44);
        break;
      case 'death':
        this.tone('sawtooth', 220, 55, 0.65, 0.32);
        this.noise('lowpass', 1700, 140, 0.55, 0.3);
        this.tone('sine', 310, 92, 0.45, 0.18, t + 0.05);
        break;
      case 'respawn':
        this.tone('sine', 280, 940, 0.42, 0.22);
        this.tone('triangle', 520, 1220, 0.34, 0.11, t + 0.08);
        this.noise('highpass', 1800, 6200, 0.32, 0.09);
        break;
      case 'abyss':
        this.noise('bandpass', 1200, 320, 0.72, 0.14, t, this.sfx, 1.4);
        this.tone('sine', 320, 145, 0.68, 0.14, t);
        this.tone('triangle', 480, 210, 0.52, 0.08, t + 0.05);
        break;
      case 'win':
        [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, i) =>
          this.tone('triangle', f, f, 0.36, 0.28, t + i * 0.09)
        );
        [523.25, 659.25, 783.99].forEach((f) => this.tone('sine', f, f, 1.3, 0.07, t + 0.45));
        this.noise('highpass', 4000, 8800, 0.55, 0.08, t + 0.1);
        break;
    }
  }
}

export const SND = new AudioEngine();
