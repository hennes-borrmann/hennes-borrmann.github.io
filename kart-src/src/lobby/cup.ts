// Turnier: mehrere Rennen hintereinander, die Strecke wird jedes Mal ausgelost.
// Je Rennen gibt es Sterne nach Platz, am Ende gewinnt, wer die meisten hat.
//
// Hier steht nur die Rechnung (würfeln, werten, Rangfolge) – ohne Netz und ohne
// Anzeige, damit sie sich für sich prüfen lässt. Die Lobby des Hosts hält den Stand
// (hostLobby.ts) und verteilt ihn an alle Bildschirme.

import type { CupDraw, CupState } from '../net/protocol';

/** Wählbare Längen eines Turniers (Rennen). */
export const CUP_SIZES: readonly number[] = [3, 5, 10];
/** Plätze, für die Sterne geführt werden (so viele Karts fahren höchstens). */
const SLOTS = 4;
/** Karten im Streifen der Auslosung und die Stelle, an der er stehen bleibt. */
export const STRIP_LENGTH = 34;
export const STRIP_STOP = 28;

/** 0 (Einzelrennen) oder eine der wählbaren Turnierlängen; alles andere wird 0. */
export function cleanCupRaces(n: unknown): number {
  return typeof n === 'number' && CUP_SIZES.includes(n) ? n : 0;
}

/**
 * Neues Turnier. Ausgeloste Rennen sind Spezialrunden (3 Rennen: 1, 5: 2, 10: 3) (siehe game/mods.ts); verraten wird das erst
 * bei dessen Auslosung.
 * @param rnd Zufall 0 ≤ x < 1 (für die Spezialrunden)
 */
export function newCup(races: number, rnd: () => number = Math.random): CupState {
  const zero = (): number[] => new Array<number>(SLOTS).fill(0);
  return { races, done: 0, stars: zero(), wins: zero(), last: zero(), played: [], draw: null, specials: pickSpecials(races, rnd), vote: null, mod: 0 };
}

/** Ist das nächste Rennen des Turniers eine Spezialrunde? */
export function nextIsSpecial(cup: CupState): boolean {
  return !cupOver(cup) && cup.specials.includes(cup.done);
}

/** So viele Spezialrunden hat ein Turnier: 3 Rennen → 1, 5 → 2, 10 → 3. */
export function specialCount(races: number): number {
  if (races >= 10) return 3;
  if (races >= 5) return 2;
  return races > 0 ? 1 : 0;
}

/** Lost aus, welche Rennen (ab 0 gezählt) Spezialrunden sind – aufsteigend, nie zwei direkt hintereinander. */
export function pickSpecials(races: number, rnd: () => number): number[] {
  let free = [...Array(Math.max(0, Math.floor(races))).keys()];
  const out: number[] = [];
  for (let k = specialCount(races); k > 0 && free.length > 0; k--) {
    const t = free[Math.min(free.length - 1, Math.floor(rnd() * free.length))];
    out.push(t);
    free = free.filter((f) => Math.abs(f - t) > 1);
  }
  return out.sort((a, b) => a - b);
}

export function cupOver(cup: CupState): boolean {
  return cup.done >= cup.races;
}

/** Sterne für einen Platz: einer für jedes Kart, das man hinter sich lässt. */
export function starsFor(place: number, karts: number): number {
  return Math.max(0, Math.min(SLOTS - 1, karts - place));
}

/**
 * Wertet ein Rennen: standings nennt je Kart seinen Platz (1 = Sieger). Liefert den neuen Stand;
 * ein schon beendetes Turnier bleibt, wie es ist.
 */
export function scoreRace(cup: CupState, track: number, standings: { slot: number; place: number }[]): CupState {
  if (cupOver(cup)) return cup;
  const stars = cup.stars.slice();
  const wins = cup.wins.slice();
  const last = new Array<number>(SLOTS).fill(0);
  for (const s of standings) {
    if (s.slot < 0 || s.slot >= SLOTS) continue;
    const got = starsFor(s.place, standings.length);
    stars[s.slot] += got;
    last[s.slot] = got;
    if (s.place === 1) wins[s.slot]++;
  }
  return { ...cup, done: cup.done + 1, stars, wins, last, played: [...cup.played, track], draw: null, vote: null, mod: 0 };
}

/**
 * Startaufstellung (Plätze von vorn nach hinten). Ohne Vorrennen – Einzelrennen und erstes Turnierrennen – wird gelost.
 * Mit Vorrennen (Turnier ab dem zweiten Rennen) gespiegelt: Der Letzte startet ganz vorn, der Sieger ganz hinten; wer im
 * Vorrennen nicht dabei war, startet vor allen anderen.
 * @param slots die Plätze, die mitfahren
 * @param prev  Platzierungen des vorigen Rennens (1 = Sieger) oder null
 * @param rnd   Zufall 0 ≤ x < 1
 */
export function gridOrder(slots: readonly number[], prev: readonly { slot: number; place: number }[] | null, rnd: () => number): number[] {
  const out = slots.slice();
  // Erst mischen (Fisher-Yates) – das bleibt die Reihenfolge, wo das Vorrennen nichts sagt.
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rnd() * (i + 1)));
    [out[i], out[j]] = [out[j], out[i]];
  }
  if (!prev || prev.length === 0) return out;
  const placeOf = new Map<number, number>();
  for (const p of prev) placeOf.set(p.slot, p.place);
  const rankOf = (slot: number): number => placeOf.get(slot) ?? Infinity;
  // Stabil sortiert: schlechtester Platz zuerst; Unbekannte (Infinity) ganz vorn, untereinander gelost.
  return out.map((slot, i) => ({ slot, i })).sort((a, b) => rankOf(b.slot) - rankOf(a.slot) || a.i - b.i).map((e) => e.slot);
}

/** Ein Platz wechselt den Besitzer (Spieler geht, anderer kommt): seine Sterne beginnen bei null. */
export function resetSlot(cup: CupState, slot: number): CupState {
  if (slot < 0 || slot >= SLOTS) return cup;
  const wipe = (a: number[]): number[] => a.map((v, i) => (i === slot ? 0 : v));
  return { ...cup, stars: wipe(cup.stars), wins: wipe(cup.wins), last: wipe(cup.last) };
}

/**
 * Wo die Strecken-Reihum über Turniere hinweg steht: welche Strecken in der laufenden Runde schon dran waren und
 * welche zuletzt. Eine Runde ist voll, wenn jede angebotene Strecke einmal dran war; dann beginnt die nächste.
 */
export interface TrackCycle {
  round: number[];
  /** Zuletzt gefahrene Strecke, −1 = keine. */
  last: number;
}

export const NO_CYCLE: TrackCycle = { round: [], last: -1 };

/**
 * Die Strecken, aus denen gelost wird: eine Zahl n meint alle von 0 bis n−1, eine Liste genau diese (der eigene Lostopf).
 * Doppelte und ungültige Einträge fallen weg; die Reihenfolge bleibt.
 */
export type TrackPool = number | readonly number[];

export function poolTracks(pool: TrackPool): number[] {
  if (typeof pool === 'number') return [...Array(Math.max(1, Math.floor(pool))).keys()];
  const out: number[] = [];
  for (const t of pool) if (Number.isInteger(t) && t >= 0 && !out.includes(t)) out.push(t);
  return out.length > 0 ? out : [0];
}

/**
 * Eigener Lostopf aus der Lobby: aufsteigend, ohne Doppelte, nur Strecken 0 … offered−1. null bleibt null (alle Strecken);
 * eine leere Liste bleibt leer (dann kann das Turnier nicht beginnen).
 */
export function cleanPool(raw: unknown, offered: number): number[] | null {
  if (!Array.isArray(raw)) return null;
  const n = Math.max(1, Math.floor(offered));
  return [...new Set(raw.filter((t): t is number => Number.isInteger(t) && t >= 0 && t < n))].sort((a, b) => a - b);
}

/**
 * Schreibt die Reihum fort: `tracks` sind nacheinander gefahren worden.
 * Einträge außerhalb des Topfs werden übergangen; eine Runde ist voll, wenn jede Strecke des Topfs einmal dran war.
 */
export function advanceCycle(cycle: TrackCycle, tracks: readonly number[], offered: TrackPool): TrackCycle {
  const list = poolTracks(offered);
  const n = list.length;
  const ok = (t: number): boolean => list.includes(t);
  let round = [...new Set(cycle.round.filter(ok))];
  if (round.length >= n) round = [];
  let last = ok(cycle.last) ? cycle.last : -1;
  for (const t of tracks) {
    if (!ok(t)) continue;
    last = t;
    round = round.includes(t) ? [t] : [...round, t];
    if (round.length >= n) round = [];
  }
  return { round, last };
}

/**
 * Würfelt die nächste Strecke: keine zweimal, bevor nicht alle dran waren, und nie dieselbe
 * zweimal hintereinander (sofern es mehr als eine gibt). Das gilt auch über Turniere hinweg, wenn `before` den
 * Stand vom Beginn dieses Turniers mitbringt.
 * @param offered so viele Strecken (0 … offered−1) stehen zur Wahl – oder die Liste des eigenen Lostopfs
 * @param rnd     Zufall 0 ≤ x < 1
 * @param before  Reihum-Stand aus früheren Turnieren
 */
export function pickTrack(cup: CupState, offered: TrackPool, rnd: () => number, before: TrackCycle = NO_CYCLE): number {
  const list = poolTracks(offered);
  const cycle = advanceCycle(before, cup.played, list);
  let pool = list.filter((t) => !cycle.round.includes(t));
  if (pool.length > 1) pool = pool.filter((t) => t !== cycle.last);
  return pool[Math.min(pool.length - 1, Math.floor(rnd() * pool.length))];
}

export function makeDraw(cup: CupState, offered: TrackPool, rnd: () => number, id: number, before: TrackCycle = NO_CYCLE): CupDraw {
  const list = poolTracks(offered);
  const n = list.length;
  const pick = pickTrack(cup, list, rnd, before);
  const strip = new Array<number>(STRIP_LENGTH).fill(pick);
  // Der Streifen zeigt nur Strecken aus dem Topf – keine Nachbarn doppelt (bei zwei Strecken geht es nicht anders).
  const other = (a: number, b: number): number => {
    if (n === 1) return list[0];
    for (let tries = 0; tries < 40; tries++) {
      const t = list[Math.min(n - 1, Math.floor(rnd() * n))];
      if (t !== a && (t !== b || n === 2)) return t;
    }
    for (const t of list) if (t !== a && t !== b) return t;
    return list[(list.indexOf(a) + 1) % n];
  };
  // Von der Haltestelle aus nach beiden Seiten füllen: so stimmen ihre Nachbarn auf jeden Fall.
  for (let i = STRIP_STOP - 1; i >= 0; i--) strip[i] = other(strip[i + 1], -1);
  for (let i = STRIP_STOP + 1; i < STRIP_LENGTH; i++) strip[i] = other(strip[i - 1], -1);
  return { id, strip, stop: STRIP_STOP, nudge: (rnd() - 0.5) * 0.56, special: nextIsSpecial(cup) };
}

export interface CupRank {
  slot: number;
  /** Rang im Turnier, 1 = vorn; gleich bei völligem Gleichstand. */
  rank: number;
  stars: number;
  wins: number;
  /** Sterne aus dem letzten gewerteten Rennen. */
  last: number;
}

/**
 * Rangfolge der genannten Plätze: mehr Sterne, dann mehr Siege, dann das bessere letzte Rennen.
 * Wer danach noch gleichauf liegt, teilt sich den Rang.
 */
export function cupRanking(cup: CupState, slots: number[]): CupRank[] {
  const rows = slots
    .filter((s) => s >= 0 && s < SLOTS)
    .map((slot) => ({ slot, rank: 0, stars: cup.stars[slot] ?? 0, wins: cup.wins[slot] ?? 0, last: cup.last[slot] ?? 0 }));
  const cmp = (a: CupRank, b: CupRank): number => b.stars - a.stars || b.wins - a.wins || b.last - a.last;
  rows.sort((a, b) => cmp(a, b) || a.slot - b.slot);
  rows.forEach((r, i) => (r.rank = i > 0 && cmp(rows[i - 1], r) === 0 ? rows[i - 1].rank : i + 1));
  return rows;
}
