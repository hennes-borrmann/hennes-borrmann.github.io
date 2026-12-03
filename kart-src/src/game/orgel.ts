// Orgelwerk: was Bild, Ton und Tests über die Tastenbrücke und den Takt der Strecke wissen müssen (tracks/orgel.ts).
//
// Die Tastenbrücke ist ein Manual aus riesigen Tasten: TASTEN.lanes Tasten nebeneinander über die ganze Fahrbahn, eine
// Reihe nach der anderen (je rund TASTEN.row Meter lang). Wer über eine Taste fährt, drückt sie hinunter, und sie klingt –
// je Kart, mit dem Ton dieser Taste. Die Töne einer Reihe sind Töne ihres Akkords, von links nach rechts aufsteigend wie
// auf einer Tastatur; die Taste, über die die Ideallinie (ai.ts racingLine) führt, spielt den Ton des Themas
// (THEMA, aus dem Orgelstück audio/stuecke/orgel.ts). Wer die Ideallinie fährt, spielt also das Thema – bei vollem Tempo
// etwa im Takt des Stücks (eine Reihe je Viertel), wer anders fährt, spielt seine eigene Begleitung.
//
// Physik gibt es hier keine: Die Tasten geben nur im Bild nach. Alles hängt allein an der Lage der Karts.

import { racingLine } from './ai';
import { SURFACE_INDEX } from './surface';
import type { Track } from './track';
import { TASTEN } from './tracks/orgel';

/**
 * Das Thema auf der Tastenbrücke (MIDI), eine Reihe je Ton, und der Akkord jeder Reihe (Grundton als Tonklasse 0 = C,
 * Akkordtöne als Halbtöne über dem Grundton). a-Moll, wie das Stück: „Aufstieg“ a'–c''–e''–a'', Lauf hinab, Wendung nach
 * E, zurück nach a – und zum Schluss das hohe e''', mit dem die Brücke in die Abfahrt kippt.
 */
export const THEMA = [69, 72, 76, 81, 79, 77, 76, 74, 76, 80, 83, 86, 84, 83, 81, 80, 81, 84, 88, 86, 88];
const AKKORDE: [number, number[]][] = [
  [9, [0, 3, 7]], // a
  [9, [0, 3, 7]],
  [9, [0, 3, 7]],
  [9, [0, 3, 7]],
  [7, [0, 4, 7, 10]], // G7
  [5, [0, 4, 7]], // F
  [0, [0, 4, 7]], // C
  [7, [0, 4, 7]], // G
  [4, [0, 4, 7]], // E
  [4, [0, 4, 7]],
  [4, [0, 4, 7, 10]], // E7
  [4, [0, 4, 7, 10]],
  [2, [0, 3, 7]], // d
  [4, [0, 4, 7]], // E
  [9, [0, 3, 7]], // a
  [4, [0, 4, 7]], // E
  [9, [0, 3, 7]], // a
  [5, [0, 4, 7]], // F
  [9, [0, 3, 7]], // a
  [4, [0, 4, 7, 10]], // E7
  [4, [0, 4, 7]], // E
];

/** Die Tastenbrücke einer Strecke: erster Abschnitt, Zahl der Reihen und ihre Länge (Meter), Ideallinie je Reihe (Taste). */
export interface Tastenfeld {
  first: number;
  count: number;
  rows: number;
  row: number;
  lanes: number;
  /** Taste der Ideallinie je Reihe (0 = links … lanes − 1 = rechts). */
  linie: number[];
}

const FELDER = new WeakMap<Track, Tastenfeld | null>();

/**
 * Die Tastenbrücke der Strecke (null = keine): die Abschnitte der Hauptstrecke mit dem Belag der Tasten (Tempelplatten,
 * tracks/orgel.ts), in gleich lange Reihen geteilt.
 */
export function tastenfeld(t: Track): Tastenfeld | null {
  const have = FELDER.get(t);
  if (have !== undefined) return have;
  let feld: Tastenfeld | null = null;
  if (t.def.theme === 'orgel') {
    const marble = SURFACE_INDEX.marble;
    let first = -1;
    let last = -1;
    for (let i = 0; i < t.n; i++) {
      if (t.surf[i] !== marble) continue;
      if (first < 0) first = i;
      last = i;
    }
    if (first >= 0) {
      const count = last - first + 1;
      const rows = Math.max(1, Math.round((count * t.step) / TASTEN.row));
      const line = racingLine(t);
      const linie: number[] = [];
      for (let r = 0; r < rows; r++) {
        const seg = first + Math.min(count - 1, Math.floor(((r + 0.5) * count) / rows));
        linie.push(laneOf(t, seg, line[seg], TASTEN.lanes));
      }
      feld = { first, count, rows, row: (count * t.step) / rows, lanes: TASTEN.lanes, linie };
    }
  }
  FELDER.set(t, feld);
  return feld;
}

function laneOf(t: Track, seg: number, lat: number, lanes: number): number {
  const w = (2 * t.rh[seg]) / lanes;
  return Math.max(0, Math.min(lanes - 1, Math.floor((lat + t.rh[seg]) / w)));
}

/** Die Taste unter (Abschnitt, seitlich): Reihe · lanes + Taste – oder −1 (nicht auf der Brücke, auf dem Seitenstreifen). */
export function tasteAt(f: Tastenfeld, t: Track, seg: number, lat: number): number {
  const k = seg - f.first;
  if (k < 0 || k >= f.count || Math.abs(lat) > t.rh[seg]) return -1;
  const row = Math.min(f.rows - 1, Math.floor((k * t.step) / f.row));
  return row * f.lanes + laneOf(t, seg, lat, f.lanes);
}

/**
 * Tonhöhe, mit der eine Taste klingt (raceScene → Geräusch 'organkey'), als Faktor zu a' = 440 Hz: eine Oktave unter ihrem
 * Ton – so begleitet sie das Thema im Orgelstück, statt es zu verdoppeln –, die äußeren Tasten in die Lage e … g'' gefaltet.
 */
export function tastenKlang(ton: number): number {
  let m = ton - 12;
  while (m > 79) m -= 12;
  while (m < 52) m += 12;
  return 2 ** ((m - 69) / 12);
}

/** Ton (MIDI) der Taste key (Reihe · lanes + Taste): Akkordtöne von links nach rechts, auf der Ideallinie das Thema. */
export function tastenTon(f: Tastenfeld, key: number): number {
  const row = Math.floor(key / f.lanes);
  const lane = key - row * f.lanes;
  const m = THEMA[row % THEMA.length];
  const [root, chord] = AKKORDE[row % AKKORDE.length];
  // Alle Akkordtöne zwei Oktaven um den Thementon (und der Thementon selbst), aufsteigend.
  const tones: number[] = [];
  for (let x = m - 24; x <= m + 24; x++) if (x === m || chord.includes((((x - root) % 12) + 12) % 12)) tones.push(x);
  const i = tones.indexOf(m) + (lane - f.linie[row]);
  return tones[Math.max(0, Math.min(tones.length - 1, i))];
}
