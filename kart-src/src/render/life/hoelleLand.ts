// Abfahrt der Hölle: die Form des Landes – passend zu den Stützpunkten in game/tracks/hoelle.ts.
//
// Eine Bergschlucht: Im Osten bewaldete Kuppen (dort fährt die Standseilbahn hinauf), im Süden das Dorf am Bach, über
// den die Karts gleiten. In der Mitte der Höllenschlund, ein tiefer Spalt, aus dem es rot glüht. Im Westen ein Bergsee,
// über den der Bohlendamm führt, und dahinter die Felskante, an der das Land ins Bodenlose abbricht (die Kanzel). Um den
// Felsgarten im Nordwesten stehen Felstürme, im Norden ragt der Teufelsfels mit der Sternwarte auf.
// Alles hier ist reine Darstellung (world.ts nimmt es als Gelände abseits der Fahrbahn) – die Physik kennt nur die Fahrbahn.
// Lagen in Weltkoordinaten (die Strecke hat scale 0.8: Planer-Koordinaten × 0,8).

import { smooth } from '../build';

/** Bergsee im Westen: Mitte, Halbachsen (Ost-West, Nord-Süd), Spiegel. */
export const SEE = { x: -240, z: -59, rx: 46, rz: 30, y: 1.5 };
/** Höllenschlund: Kreise (Mitte, Halbmesser), Boden. */
export const SCHLUND: [number, number, number][] = [
  [-114, -36, 20],
  [-95, -27, 22],
  [-78, -22, 18],
  [-106, 0, 18],
];
export const SCHLUND_Y = -62;
/** Westkante: Westlich davon bricht das Land ins Bodenlose ab. */
export const KANTE_X = -318;
/** Bach unter dem Gleitflug: Linie und Bett. */
export const BACH: [number, number][] = [
  [20, 52],
  [52, 26],
  [78, 6],
  [104, -14],
  [140, -40],
];
export const BACH_Y = -22;
/** Teufelsfels mit der Sternwarte. */
export const FELS = { x: 2, z: -88, r: 13 };

function segDist(x: number, z: number, a: [number, number], b: [number, number]): number {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const l = dx * dx + dz * dz;
  const u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l));
  return Math.hypot(x - a[0] - dx * u, z - a[1] - dz * u);
}

/** Abstand zur Mittellinie des Bachs. */
export function bachAbstand(x: number, z: number): number {
  let d = Infinity;
  for (let k = 0; k + 1 < BACH.length; k++) d = Math.min(d, segDist(x, z, BACH[k], BACH[k + 1]));
  return d;
}

/** Wie weit (x, z) im Bergsee liegt: < 1 innen. */
export function seeMass(x: number, z: number): number {
  return Math.hypot((x - SEE.x) / SEE.rx, (z - SEE.z) / SEE.rz);
}

/** Gelände abseits der Fahrbahn. */
export function landHeight(x: number, z: number): number {
  // Grund: leicht gewellt, nach Osten zu den Waldkuppen ansteigend
  let h = 2 + 6 * smooth((x - 40) / 120) + 4 * Math.sin(x * 0.021 + 1.3) * Math.sin(z * 0.017 + 0.4);
  // Felsgarten im Nordwesten (um die Felstürme) liegt höher
  const dr = Math.hypot(x + 178, z - 66);
  if (dr < 70) h += 14 * (1 - smooth(dr / 70));
  // Bergsee: eine Mulde, das Wasser steht bei SEE.y
  const s = seeMass(x, z);
  if (s < 1.6) h += (SEE.y - 7 - h) * (1 - smooth((s - 0.85) / 0.7));
  // Bach: ein Tobel unter dem Gleitflug
  const db = bachAbstand(x, z);
  if (db < 40) h += (BACH_Y - 1 - h) * (1 - smooth((db - 6) / 30));
  // Höllenschlund: steile Wände bis tief hinunter
  for (const [cx, cz, r] of SCHLUND) {
    const d = Math.hypot(x - cx, z - cz);
    if (d < r + 16) h = Math.min(h, SCHLUND_Y + (h - SCHLUND_Y) * smooth((d - r + 4) / 18));
  }
  // Westkante: das Land bricht ab
  if (x < KANTE_X + 10) h += (SCHLUND_Y - h) * smooth((KANTE_X + 10 - x) / 26);
  // Teufelsfels: ein Felsturm im Ring der Strecke
  const df = Math.hypot(x - FELS.x, z - FELS.z);
  if (df < FELS.r + 10) h = Math.max(h, -26 + 30 * (1 - smooth((df - FELS.r + 4) / 12)));
  return h;
}
