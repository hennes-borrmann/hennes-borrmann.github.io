// Lindner Weg: die Form des Landes – passend zu den Stützpunkten in game/tracks/lindner.ts.
//
// Ein breites Flusstal: Der Fluss kommt von Westen, läuft unter der Holzbrücke durch, am Uferweg entlang nach Osten und
// unter dem Gleitflug hindurch aus dem Tal. Im Süden der Kalksteinbruch (ein Felsriegel, durch den der Stollen der
// Abzweigung führt), im Norden der Mühlenkamm mit den Windmühlen, dazwischen der Kapellenberg über dem Tunnel und die
// Kuppe am Ostende. Hinter dem Start quert der Wiesenbach den Hohlweg (unter den drei Planen). Ringsum steigen die
// Talhänge an.
// Alles hier ist reine Darstellung (world.ts nimmt es als Gelände abseits der Fahrbahn) – die Physik kennt nur die Fahrbahn.

import { smooth } from '../build';

/** Mittellinie des Flusses von West nach Ost: unter der Holzbrücke, am Uferweg entlang, unter dem Gleitflug. */
export const FLUSS: [number, number][] = [
  [-420, -16],
  [-330, -12],
  [-260, -2],
  [-197, -5],
  [-168, -2],
  [-130, 10],
  [-90, 18],
  [-50, 26],
  [-10, 33],
  [25, 31],
  [46, 22],
  [62, 7],
  [92, 0],
  [150, 8],
  [240, 18],
  [330, 22],
  [430, 30],
];

/** Der Wiesenbach: entspringt zwischen Zufahrt und Hohlweg, quert ihn unter den Planen und läuft zum Uferweg. */
export const BACH: [number, number][] = [
  [-84, -70],
  [-80, -54],
  [-76, -40],
  [-72, -28],
];

/** Wasserspiegel (theme.liquidY) und Sohle des Flussbetts. */
export const PEGEL = -5;
const SOHLE = -9;

/** Der Felsriegel des Steinbruchs im Süden (Grat-Linie), Höhe des Grats. */
export const STEINBRUCH: [number, number][] = [
  [150, 150],
  [70, 166],
  [-20, 160],
  [-100, 150],
  [-170, 126],
  [-232, 96],
];
const STEINBRUCH_H = 16;

/** Der Mühlenkamm im Norden (Grat-Linie). */
export const KAMM: [number, number][] = [
  [10, -150],
  [60, -178],
  [120, -186],
  [170, -172],
  [196, -140],
];
const KAMM_H = 9;

/** Kuppen: Mitte, Halbmesser, Höhe – der Kapellenberg über dem Tunnel und die Kuppe am Ostende. */
export const KAPELLE = { x: 36, z: -86 };
const KUPPEN: [number, number, number, number][] = [
  [KAPELLE.x, KAPELLE.z, 40, 15],
  [172, -38, 30, 5],
  [-250, -150, 60, 8],
  [-40, -190, 70, 6],
  [250, 110, 80, 7],
];

function segDist(x: number, z: number, a: [number, number], b: [number, number]): number {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const l = dx * dx + dz * dz;
  const u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l));
  return Math.hypot(x - a[0] - dx * u, z - a[1] - dz * u);
}

/** Abstand zu einer Linie aus Punkten. */
export function linienAbstand(x: number, z: number, linie: [number, number][]): number {
  let d = Infinity;
  for (let k = 0; k + 1 < linie.length; k++) d = Math.min(d, segDist(x, z, linie[k], linie[k + 1]));
  return d;
}

/** Abstand zur Mitte des Flusses. */
export function flussAbstand(x: number, z: number): number {
  return linienAbstand(x, z, FLUSS);
}

/** Gelände abseits der Fahrbahn. */
export function landHeight(x: number, z: number): number {
  let h = 0.3;
  // Talhänge ringsum (das Tal ist von West nach Ost lang gestreckt)
  const r = Math.hypot(x / 1.25, (z + 10) / 0.95);
  h += 38 * smooth((r - 300) / 190);
  for (const [cx, cz, rr, hh] of KUPPEN) {
    const d = Math.hypot(x - cx, z - cz) / rr;
    if (d < 1.8) h += hh * Math.exp(-d * d * 1.6);
  }
  // Mühlenkamm: ein runder Rücken
  const dk = linienAbstand(x, z, KAMM);
  if (dk < 70) h += KAMM_H * (1 - smooth((dk - 12) / 50));
  // Steinbruch: ein Felsriegel mit steiler Nordkante
  const ds = linienAbstand(x, z, STEINBRUCH);
  if (ds < 70) h += STEINBRUCH_H * (1 - smooth((ds - 22) / 34));
  // Fluss: Bett unter dem Wasserspiegel, flache Ufer
  const df = flussAbstand(x, z);
  if (df < 24) h = Math.min(h, SOHLE + (h - SOHLE) * smooth((df - 4) / 17));
  // Wiesenbach: eine schmale Rinne
  const db = linienAbstand(x, z, BACH);
  if (db < 16) h = Math.min(h, -9 + (h + 9) * smooth((db - 3) / 12));
  return h;
}
