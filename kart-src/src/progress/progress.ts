// Fortschritt dieses Geräts: Erfahrung (XP) aus jedem Rennen, daraus die Fahrerstufe und die Seiten des Hefts
// (Saisonpass, „Ausgabe 1“), dazu freigeschaltete und angelegte Teile (cosmetics.ts).
//
// Steht im Speicher des Browsers (kart.progress), wie Spielzeit und Figur. Es gibt keinen Server: Wer die Website-Daten
// löscht oder privat surft, fängt von vorn an, und wer im Speicher schreibt, kann schummeln. Für eine Freundesrunde ist
// das in Ordnung – Ranglisten gehören deshalb nicht darauf.
//
// Die Rechnung (XP je Rennen, Stufen, Seiten) ist rein und ohne Speicher prüfbar; die Klasse Progress hält den Stand.

import type { PlayerLook } from '../net/protocol';
import { CATALOG, cosmetic, itemKey, type Cosmetic, type SlotKind } from './cosmetics';

const KEY = 'kart.progress';

// --- XP je Rennen ----------------------------------------------------------------------------------------------------

export const XP_FINISH = 100;
export const XP_DNF = 40;
/** Je Kart, das man hinter sich lässt (wie die Sterne im Turnier). */
export const XP_PER_BEATEN = 30;
export const XP_WIN = 50;
export const XP_SPECIAL = 50;
export const XP_FIRST_TODAY = 100;
/** Turnier zu Ende: nach Rang. */
export const XP_CUP = [0, 250, 120, 60, 60];

export interface RaceResult {
  /** Eigener Platz (1 …). */
  place: number;
  /** Karts im Rennen (Menschen und KI). */
  karts: number;
  finished: boolean;
  /** Spezialrunde gefahren. */
  special: boolean;
}

export interface XpLine {
  label: string;
  xp: number;
}

/** XP für ein Rennen, aufgeschlüsselt (ohne Tagesbonus – den kennt nur der Stand). */
export function raceXp(r: RaceResult): XpLine[] {
  const lines: XpLine[] = [];
  if (!r.finished) lines.push({ label: 'Dabei gewesen', xp: XP_DNF });
  else {
    lines.push({ label: 'Im Ziel', xp: XP_FINISH });
    const beaten = Math.max(0, r.karts - r.place);
    if (beaten > 0) lines.push({ label: beaten === 1 ? '1 Kart hinter dir' : `${beaten} Karts hinter dir`, xp: beaten * XP_PER_BEATEN });
    if (r.place === 1 && r.karts > 1) lines.push({ label: 'Sieg', xp: XP_WIN });
  }
  if (r.special) lines.push({ label: 'Spezialrunde', xp: XP_SPECIAL });
  return lines;
}

// --- Fahrerstufe -------------------------------------------------------------------------------------------------------

/** XP von Stufe n zur nächsten. */
export function levelCost(n: number): number {
  return Math.min(1000, 250 + 50 * (Math.max(1, n) - 1));
}

export interface LevelInfo {
  level: number;
  /** XP innerhalb der Stufe und was sie insgesamt kostet. */
  into: number;
  need: number;
}

export function levelOf(xp: number): LevelInfo {
  let level = 1;
  let rest = Math.max(0, Math.floor(xp));
  while (level < 999 && rest >= levelCost(level)) {
    rest -= levelCost(level);
    level++;
  }
  return { level, into: rest, need: levelCost(level) };
}

/** Belohnungen der Fahrerstufe: [Stufe, Art, Nummer]. */
export const LEVEL_REWARDS: readonly [number, SlotKind, number][] = [
  [1, 'title', 1],
  [5, 'hat', 2],
  [10, 'title', 5],
  [15, 'hat', 10],
  [30, 'title', 11],
];

// --- Das Heft (Saisonpass) ---------------------------------------------------------------------------------------------

export interface Issue {
  id: number;
  name: string;
  /** Untertitel der Ausgabe. */
  theme: string;
  /** XP je Seite. */
  perPage: number;
  /** Belohnung je Seite (Index 0 = Seite 1). */
  pages: readonly (readonly [SlotKind, number])[];
}

/** Ausgabe 1. Sie läuft nicht ab – eine zweite Ausgabe kommt dazu, statt die erste zu ersetzen. */
export const ISSUE_1: Issue = {
  id: 1,
  name: 'Ausgabe 1',
  theme: 'Schräg ab Werk',
  perPage: 450,
  pages: [
    ['hat', 1],
    ['flag', 2],
    ['title', 2],
    ['decal', 1],
    ['hat', 3],
    ['flag', 1],
    ['title', 3],
    ['decal', 5],
    ['hat', 6],
    ['flag', 3],
    ['decal', 2],
    ['title', 4],
    ['hat', 7],
    ['flag', 4],
    ['hat', 4],
    ['decal', 3],
    ['title', 6],
    ['flag', 5],
    ['hat', 8],
    ['decal', 4],
    ['title', 7],
    ['flag', 6],
    ['hat', 5],
    ['decal', 6],
    ['flag', 7],
    ['hat', 9],
    ['title', 10],
    ['decal', 7],
    ['flag', 8],
    ['hat', 11],
  ],
};

export const CURRENT_ISSUE = ISSUE_1;
/** Wer die letzte Seite erreicht, bekommt zusätzlich diesen Titel. */
export const ISSUE_DONE_TITLE: [SlotKind, number] = ['title', 12];

export interface PageInfo {
  /** Erreichte Seiten (0 … pages.length). */
  page: number;
  into: number;
  need: number;
  done: boolean;
}

export function pageOf(issue: Issue, xp: number): PageInfo {
  const total = issue.pages.length;
  const page = Math.min(total, Math.floor(Math.max(0, xp) / issue.perPage));
  const done = page >= total;
  return { page, into: done ? issue.perPage : Math.max(0, xp) - page * issue.perPage, need: issue.perPage, done };
}

/** Erfolge mit eigenem Titel. */
export const ACHIEVEMENTS: readonly { title: number; label: string; test: (st: Stats) => boolean }[] = [
  { title: 8, label: 'Ein Turnier gewonnen', test: (st) => st.cupWins >= 1 },
  { title: 9, label: 'Drei Spezialrunden gefahren', test: (st) => st.specials >= 3 },
];

// --- Stand -------------------------------------------------------------------------------------------------------------

export interface Stats {
  races: number;
  wins: number;
  cupWins: number;
  specials: number;
}

interface Stored {
  v: 1;
  xp: number;
  /** XP je Ausgabe des Hefts. */
  issues: Record<string, number>;
  unlocked: string[];
  /** Teile, die man in der Garage schon gesehen hat (der Rest ist „neu“). */
  seen: string[];
  equip: { hat: number; flag: number; decal: number; title: number };
  /** Tag (JJJJ-MM-TT, Ortszeit) des letzten Rennens mit Tagesbonus. */
  bonusDay: string;
  stats: Stats;
}

/** Zwei Gutschriften hintereinander als eine (Rennen und Turnierende zusammen im Zieleinlauf). */
export function mergeAwards(a: Award, b: Award): Award {
  return {
    lines: [...a.lines, ...b.lines],
    gained: a.gained + b.gained,
    levelBefore: a.levelBefore,
    levelAfter: b.levelAfter,
    pageBefore: a.pageBefore,
    pageAfter: b.pageAfter,
    unlocked: [...a.unlocked, ...b.unlocked],
  };
}

export interface Award {
  lines: XpLine[];
  gained: number;
  levelBefore: number;
  levelAfter: number;
  pageBefore: number;
  pageAfter: number;
  /** Neu freigeschaltete Teile. */
  unlocked: Cosmetic[];
}

function fresh(): Stored {
  return {
    v: 1,
    xp: 0,
    issues: {},
    unlocked: [itemKey('title', 1)],
    seen: [itemKey('title', 1)],
    equip: { hat: 0, flag: 0, decal: 0, title: 1 },
    bonusDay: '',
    stats: { races: 0, wins: 0, cupWins: 0, specials: 0 },
  };
}

function today(): string {
  const d = new Date();
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function num(v: unknown, min = 0): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.floor(v)) : min;
}

/** Was eine bestimmte XP-Summe (gesamt und im Heft) und Statistik freischaltet. */
export function earnedKeys(xp: number, issueXp: number, stats: Stats): string[] {
  const out: string[] = [];
  const lvl = levelOf(xp).level;
  for (const [at, kind, id] of LEVEL_REWARDS) if (lvl >= at) out.push(itemKey(kind, id));
  const pg = pageOf(CURRENT_ISSUE, issueXp);
  for (let i = 0; i < pg.page; i++) out.push(itemKey(CURRENT_ISSUE.pages[i][0], CURRENT_ISSUE.pages[i][1]));
  if (pg.done) out.push(itemKey(ISSUE_DONE_TITLE[0], ISSUE_DONE_TITLE[1]));
  for (const a of ACHIEVEMENTS) if (a.test(stats)) out.push(itemKey('title', a.title));
  return out;
}

/** Woher ein Teil kommt (für gesperrte Teile in der Garage). */
export function sourceOf(kind: SlotKind, id: number): string {
  for (const [at, k, i] of LEVEL_REWARDS) if (k === kind && i === id) return `Fahrerstufe ${at}`;
  const p = CURRENT_ISSUE.pages.findIndex(([k, i]) => k === kind && i === id);
  if (p >= 0) return `Heft, Seite ${p + 1}`;
  if (ISSUE_DONE_TITLE[0] === kind && ISSUE_DONE_TITLE[1] === id) return 'Heft komplett';
  const a = ACHIEVEMENTS.find((x) => kind === 'title' && x.title === id);
  if (a) return a.label;
  return '';
}

export class Progress {
  private st: Stored = fresh();
  /** Etwas hat sich geändert (Anzeige nachziehen). */
  onChange: (() => void) | null = null;

  constructor() {
    this.load();
  }

  get xp(): number {
    return this.st.xp;
  }

  get issueXp(): number {
    return this.st.issues[String(CURRENT_ISSUE.id)] ?? 0;
  }

  get stats(): Stats {
    return { ...this.st.stats };
  }

  level(): LevelInfo {
    return levelOf(this.st.xp);
  }

  page(): PageInfo {
    return pageOf(CURRENT_ISSUE, this.issueXp);
  }

  has(kind: SlotKind, id: number): boolean {
    return id === 0 || this.st.unlocked.includes(itemKey(kind, id));
  }

  isNew(kind: SlotKind, id: number): boolean {
    const key = itemKey(kind, id);
    return this.st.unlocked.includes(key) && !this.st.seen.includes(key);
  }

  newCount(): number {
    return this.st.unlocked.filter((k) => !this.st.seen.includes(k)).length;
  }

  markSeen(kind: SlotKind): void {
    let changed = false;
    for (const c of CATALOG[kind]) {
      const key = itemKey(kind, c.id);
      if (this.st.unlocked.includes(key) && !this.st.seen.includes(key)) {
        this.st.seen.push(key);
        changed = true;
      }
    }
    if (changed) this.save();
  }

  equipped(kind: SlotKind): number {
    return this.st.equip[kind];
  }

  equip(kind: SlotKind, id: number): void {
    if (!this.has(kind, id) || this.st.equip[kind] === id) return;
    this.st.equip[kind] = id;
    this.save();
    this.onChange?.();
  }

  /** Was die anderen sehen (geht in die Lobby). */
  look(): PlayerLook {
    return { ...this.st.equip, level: this.level().level };
  }

  /**
   * Ein Rennen ist gewertet (r) oder ein Turnier zu Ende (cupRank > 0): XP gutschreiben, Freischaltungen nachziehen.
   * Liefert, was es gab.
   */
  award(r: RaceResult | null, cupRank = 0): Award {
    const before = { level: this.level().level, page: this.page().page };
    const lines = r ? raceXp(r) : [];
    const day = today();
    if (r && this.st.bonusDay !== day) {
      lines.push({ label: 'Erstes Rennen heute', xp: XP_FIRST_TODAY });
      this.st.bonusDay = day;
    }
    if (cupRank > 0) lines.push({ label: cupRank === 1 ? 'Turniersieg' : `Turnier: Platz ${cupRank}`, xp: XP_CUP[Math.min(cupRank, XP_CUP.length - 1)] });
    const gained = lines.reduce((a, l) => a + l.xp, 0);
    this.st.xp += gained;
    const ik = String(CURRENT_ISSUE.id);
    this.st.issues[ik] = (this.st.issues[ik] ?? 0) + gained;
    if (r) {
      this.st.stats.races++;
      if (r.finished && r.place === 1 && r.karts > 1) this.st.stats.wins++;
      if (r.special) this.st.stats.specials++;
    }
    if (cupRank === 1) this.st.stats.cupWins++;
    const unlocked = this.sync();
    this.save();
    this.onChange?.();
    return { lines, gained, levelBefore: before.level, levelAfter: this.level().level, pageBefore: before.page, pageAfter: this.page().page, unlocked };
  }

  /** Alles freischalten, was der Stand hergibt; liefert das Neue. */
  private sync(): Cosmetic[] {
    const out: Cosmetic[] = [];
    for (const key of earnedKeys(this.st.xp, this.issueXp, this.st.stats)) {
      if (this.st.unlocked.includes(key)) continue;
      this.st.unlocked.push(key);
      const [kind, id] = key.split(':') as [SlotKind, string];
      const c = cosmetic(kind, Number(id));
      if (c) out.push(c);
    }
    return out;
  }

  private load(): void {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Stored> | null;
      if (!raw || raw.v !== 1) return;
      const st = fresh();
      st.xp = num(raw.xp);
      if (raw.issues && typeof raw.issues === 'object') for (const [k, v] of Object.entries(raw.issues)) st.issues[k] = num(v);
      const keys = (a: unknown): string[] => (Array.isArray(a) ? a.filter((x): x is string => typeof x === 'string') : []);
      st.unlocked = [...new Set([...st.unlocked, ...keys(raw.unlocked)])];
      st.seen = [...new Set([...st.seen, ...keys(raw.seen)])];
      st.bonusDay = typeof raw.bonusDay === 'string' ? raw.bonusDay : '';
      const s = (raw.stats ?? {}) as Partial<Stats>;
      st.stats = { races: num(s.races), wins: num(s.wins), cupWins: num(s.cupWins), specials: num(s.specials) };
      this.st = st;
      this.sync();
      const e = (raw.equip ?? {}) as Partial<Stored['equip']>;
      for (const kind of ['hat', 'flag', 'decal', 'title'] as const) {
        if (e[kind] === undefined) continue;
        const id = num(e[kind]);
        st.equip[kind] = id !== 0 && cosmetic(kind, id) && this.has(kind, id) ? id : 0;
      }
    } catch {
      /* kein oder kaputter Speicher: von vorn */
    }
  }

  private save(): void {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.st));
    } catch {
      /* gilt dann nur für diese Sitzung */
    }
  }
}
