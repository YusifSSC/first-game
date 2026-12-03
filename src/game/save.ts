import { SKINS_LIST, SkinDef, TRAILS_LIST, TrailDef, TrailKey } from './types';

export interface SaveData {
  unlocked: number;
  last: number;
  stars: Record<number, number>;
  best: Record<number, number>;
  skin: string;
  trail: TrailKey;
  set: {
    sound: boolean;
    music: boolean;
  };
}

const DEFAULT_SAVE: SaveData = {
  unlocked: 1,
  last: 0,
  stars: {},
  best: {},
  skin: 'classic',
  trail: 'classic',
  set: { sound: true, music: true },
};

export const Save = {
  KEY: 'glowix_rig_v3',
  data: structuredClone(DEFAULT_SAVE) as SaveData,

  load() {
    try {
      const r = localStorage.getItem(this.KEY);
      if (r) {
        const parsed = JSON.parse(r) as Partial<SaveData>;
        this.data = {
          ...structuredClone(DEFAULT_SAVE),
          ...parsed,
          trail: (parsed.trail as TrailKey) || 'classic',
          set: { ...DEFAULT_SAVE.set, ...(parsed.set || {}) },
        };
      } else {
        this.data = structuredClone(DEFAULT_SAVE);
      }
    } catch {
      this.data = structuredClone(DEFAULT_SAVE);
    }
  },

  save() {
    try {
      localStorage.setItem(this.KEY, JSON.stringify(this.data));
    } catch {
      // ignore storage quota errors
    }
  },

  totalStars() {
    let t = 0;
    for (const k in this.data.stars) {
      t += this.data.stars[k] || 0;
    }
    return t;
  },

  result(i: number, s: number, sc: number, totalLevels = 60) {
    const pb = this.data.best[i] || 0;
    this.data.stars[i] = Math.max(this.data.stars[i] || 0, s);
    this.data.best[i] = Math.max(pb, sc);
    this.data.unlocked = Math.max(this.data.unlocked, Math.min(i + 2, totalLevels));
    this.save();
    return { newBest: sc > pb };
  },

  skin(id: string) {
    this.data.skin = id;
    this.save();
  },

  trail(id: TrailKey) {
    this.data.trail = id;
    this.save();
  },

  set(k: 'sound' | 'music', v: boolean) {
    this.data.set[k] = v;
    this.save();
  },

  reset() {
    try {
      localStorage.removeItem(this.KEY);
    } catch {
      // ignore
    }
    this.load();
  },
};

export const SKINS = {
  list: SKINS_LIST,
  get(id: string): SkinDef {
    return SKINS_LIST.find((s) => s.id === id) || SKINS_LIST[0];
  },
  open(s: SkinDef): boolean {
    return Save.totalStars() >= s.need;
  },
};

export const TRAILS = {
  list: TRAILS_LIST,
  get(id: string): TrailDef {
    return TRAILS_LIST.find((t) => t.id === id) || TRAILS_LIST[0];
  },
  open(t: TrailDef): boolean {
    return Save.totalStars() >= t.need;
  },
};
