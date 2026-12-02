// 25 · Kippbrett – ein haushohes Murmel-Labyrinth aus Holz in einem Spielepark am späten Nachmittag.
//
// Mitten im Park steht das Geschicklichkeitsspiel mit Brett, Löchern und Drehknöpfen, nur riesig: eine Ahornplatte von
// 172 × 108 m auf einem Gestell, 16 m über der Wiese. Die Platte kippt im festen Takt um ihre Ost-West-Achse (brett.ts,
// BRETT): 6,5 s liegt sie 6° nach Süden geneigt, dann dreht sie in 3,5 s auf 6° nach Norden und zurück – ein Umlauf 20 s.
// Zwei Sekunden vorher knarzt das Gestell, die Zahnräder rattern, und die Zeiger an den Drehknöpfen zucken.
//
// Die Runde:
//   1. Start auf der Tartanbahn südlich des Bretts, nach Westen; Rechtskurve und die Holzrampe am Westrand hinauf,
//      Steilkurven-Kehre am Nordende, hinab zur Einwurfklappe.
//   2. Das Brett – ein Labyrinth, die Strecke immer rechts herum nach innen: Einwurf, Westgang (bergauf oder bergab),
//      Nordgang mit zwei Querkugeln, Ostgang mit der Kugel im Gang, Südgang (Gabelung), Westbogen, Lochslalom, Zielloch.
//      Was die Neigung macht: Quer zur Achse (Nord-Süd) geht es bergauf oder bergab; längs (Ost-West) zieht der
//      Hangabtrieb zur tiefen Seite – zu Löchern, zur Kante, zu den Kugeln.
//   3. Durchs Zielloch hinunter in die Rutsche unter dem Brett, durch das Gestell nach Osten hinaus, in den großen
//      Holztrichter und in einer Linkskurve an seiner Wand hinab (Steilkurve), unter der eigenen Rinne hindurch.
//   4. Über die Murmelschanze und die Kugelgrube, in weitem Bogen zurück zur Tartanbahn.
//
// Zwei Gabelungen, beide auf dem Brett:
//   a) Lochsteg ('risk', die einzige echte Abkürzung): geradeaus über die Lochgrube – ein schmaler Steg ohne Bande quer
//      zur Achse, dort zieht der Hangabtrieb immer zur Seite. Spart den ganzen Nordgang, aber wer abrutscht, fällt.
//   b) Südgang: außen der Randsteg (am Rand des Bretts, nach Süden ohne Bande) oder innen der Lochgang (Löcher an der
//      Nordseite). Gleich lang – welcher sicher ist, entscheidet die Neigung: Kippt das Brett nach Süden, zieht es am
//      Randsteg über die Kante, im Lochgang aber weg von den Löchern; kippt es nach Norden, umgekehrt.

import type { TrackDef } from '../track';
import type { BoardDef } from '../brett';

/**
 * Stützpunkte eines Bogens um (cx, cz) mit Halbmesser r: Winkel a0 … a1 in Grad (0 = Norden, also −z; 90 = Osten),
 * steigend = im Uhrzeigersinn (Rechtskurve), fallend = links herum; Höhe gleichmäßig von y0 nach y1, je Stützpunkt step Grad.
 */
function bogen(cx: number, cz: number, r: number, a0: number, a1: number, y0: number, y1: number, step = 45): number[][] {
  const out: number[][] = [];
  const n = Math.max(1, Math.round(Math.abs(a1 - a0) / step));
  for (let k = 0; k <= n; k++) {
    const a = ((a0 + ((a1 - a0) * k) / n) * Math.PI) / 180;
    out.push([+(cx + r * Math.sin(a)).toFixed(2), +(cz - r * Math.cos(a)).toFixed(2), +(y0 + ((y1 - y0) * k) / n).toFixed(2)]);
  }
  return out;
}

/** Höhe der Platte in Ruhe (Meter). */
export const PLATTE = 16;
/** Höhe der Rutsche unter dem Brett (Meter). */
export const RUTSCHE = 8;
/** Lage der Gänge auf dem Brett: x des West- und Ostgangs, z des Nord- und Südgangs. */
export const GANG = { w: -66, e: 66, n: -50, s: 40 };
/** Das Zielloch: ein Langloch in der Platte (x0 … x1 längs der Achse, halbe Breite), darunter die Rutsche. */
export const ZIELLOCH = { x0: 0, x1: 17, half: 7.2 };
/** Die Lochgrube unter dem Lochsteg und der Abgrund hinter dem Randsteg (Grundriss [x0, z0, x1, z1]): dort fehlt die Platte. */
export const LOCHGRUBE: [number, number, number, number] = [-50, -24, 38, -9];
export const RANDGRUBE: [number, number, number, number] = [-10, 52.3, 27, 60];
/** Der Holztrichter: Mitte und Halbmesser der Fahrbahn. */
export const TRICHTER = { x: 160, z: -30, r: 30 };

const Y = PLATTE;

/** Das Brett (brett.ts): Achse Ost-West durch die Mitte, kippt 6° nach Süden bzw. Norden. */
export const BRETT: BoardDef = {
  at: [0, 0],
  axis: 90,
  y: Y,
  extent: [-86, -58, 86, 56],
  tilts: [6, -6],
  hold: 6.5,
  move: 3.5,
  // Das Rennen beginnt mitten in „Süden tief“, alle Kugeln liegen still; die erste Drehung kommt 2,5 s nach dem Start (man
  // hört sie von der Startgeraden), die dritte, wenn die Spitze im Labyrinth ist.
  phase: 4,
  holes: [
    // Lochgang (Südgang innen): drei Löcher an der Nordseite, bis an die Bande
    [24, 30.8, 2.6],
    [8, 29.3, 2.6],
    [-8, 30.7, 2.6],
    // Lochslalom vor dem Zielloch: abwechselnd links und rechts
    [-28, -3.8, 2.5],
    [-19, 3.8, 2.5],
    [-10, -3.8, 2.5],
  ],
  voids: [LOCHGRUBE, RANDGRUBE],
  balls: [
    // Nordgang: zwei Querkugeln, je in einer Rinne quer über den Gang
    { a: [-22, GANG.n - 4.1], b: [-22, GANG.n + 4.1], lag: 0.5, roll: 1.8 },
    { a: [24, GANG.n - 4.1], b: [24, GANG.n + 4.1], lag: 0.9, roll: 1.8 },
    // Ostgang: die Kugel im Gang – rollt an der Ostseite längs hinunter
    { a: [GANG.e + 3.6, -28], b: [GANG.e + 3.6, 20], lag: 0.4, roll: 4.8 },
  ],
};

// Die Runde, Abschnitt für Abschnitt (Stützpunkte) – die Nummern der Enden folgen daraus.
const START = [
  [44, 112, 0],
  [4, 112, 0],
  [-36, 112, 0.3],
  [-76, 112, 0.6],
  [-108, 112, 1],
];
const WESTBOGEN = bogen(-122, 80, 32, 180, 270, 1.3, 2.6);
const RAMPE = [
  [-154, 50, 4.4],
  [-154, 20, 6.8],
  [-154, -10, 9.2],
  [-154, -36, 11.2],
];
const KEHRE = bogen(-142, -40, 12, 270, 450, 11.6, 13.6).slice(1);
const ABSTIEG = [
  [-130, -30, 14.6],
  ...bogen(-114, -16, 16, 270, 180, 15.4, 16),
];
const EINWURF = [
  [-97, 0, Y],
  [-86, 0, Y],
  ...bogen(-78, -12, 12, 180, 90, Y, Y),
];
const WESTGANG = [[GANG.w, -25, Y], ...bogen(-54, -38, 12, 270, 360, Y, Y)];
const NORDGANG = [
  [-26, GANG.n, Y],
  [0, GANG.n, Y],
  [26, GANG.n, Y],
  ...bogen(54, -38, 12, 0, 90, Y, Y),
];
const OSTGANG = [[GANG.e, -18, Y], [GANG.e, 6, Y], ...bogen(54, 28, 12, 90, 180, Y, Y)];
const SUEDGANG = [
  [40, GANG.s, Y],
  [25, 35, Y],
  [10, 33, Y],
  [-8, 34.5, Y],
  [-24, GANG.s, Y],
  ...bogen(-40, 28, 12, 180, 270, Y, Y),
];
const WESTBOGEN_INNEN = [[-52, 20, Y], ...bogen(-40, 12, 12, 270, 360, Y, Y)];
const LOCHSLALOM = [
  [-24, 0, Y],
  [-8, 0, Y],
  [-1.2, 0, Y],
  [-0.6, 0, Y],
];
// Hinter der Kante des Ziellochs fällt die Fahrbahn senkrecht auf die Rutsche (dicht gesetzte Punkte: eine Stufe, keine Rampe).
const RUTSCHE_PUNKTE = [
  [0.6, 0, RUTSCHE],
  [1.2, 0, RUTSCHE],
  [14, 0, RUTSCHE],
  [34, 0, RUTSCHE],
  [56, 0, RUTSCHE],
  [76, 0, RUTSCHE],
  [86, 0, RUTSCHE],
  [98, 0, RUTSCHE],
];
const TRICHTERBAHN = [[118, 0, RUTSCHE], ...bogen(TRICHTER.x, TRICHTER.z, TRICHTER.r, 180, -90, RUTSCHE, 1.6)];
const OSTSEITE = [
  [TRICHTER.x - TRICHTER.r, 2, 1.2],
  [TRICHTER.x - TRICHTER.r, 26, 0.6],
  [TRICHTER.x - TRICHTER.r, 52, 0],
  ...bogen(TRICHTER.x - TRICHTER.r - 34, 78, 34, 90, 180, 0, 0),
  [74, 112, 0],
];

const at = (list: number[][][], k: number): number => list.slice(0, k).reduce((sum, l) => sum + l.length, 0);
const PARTS = [START, WESTBOGEN, RAMPE, KEHRE, ABSTIEG, EINWURF, WESTGANG, NORDGANG, OSTGANG, SUEDGANG, WESTBOGEN_INNEN, LOCHSLALOM, RUTSCHE_PUNKTE, TRICHTERBAHN, OSTSEITE];
/** Erster Stützpunkt jedes Teils. */
const I = {
  rampe: at(PARTS, 2),
  kehre: at(PARTS, 3),
  einwurf: at(PARTS, 5),
  westgang: at(PARTS, 6),
  nordgang: at(PARTS, 7),
  ostgang: at(PARTS, 8),
  suedgang: at(PARTS, 9),
  innen: at(PARTS, 10),
  slalom: at(PARTS, 11),
  rutsche: at(PARTS, 12),
  trichter: at(PARTS, 13),
  ost: at(PARTS, 14),
};

export const KIPPBRETT: TrackDef = {
  id: 'kippbrett',
  name: 'Kippbrett',
  theme: 'kippbrett',
  blurb: 'Ein haushohes Murmel-Labyrinth aus Holz: die Rampe hinauf aufs Brett, durch die Gänge nach innen, durchs Zielloch in die Rutsche, im Holztrichter hinab und über die Murmelschanze.',
  twist: 'Das Brett kippt alle zehn Sekunden zur anderen Seite – bergauf wird bergab, der Hangabtrieb zieht zu Löchern, Kante und rollenden Stahlkugeln. Abkürzung über den Lochsteg ohne Bande.',
  grade: 3,
  surface: 'asphalt',
  points: PARTS.flat(),
  roadHalf: 6.0,
  shoulder: 0.8,
  startAt: 0,
  laps: 3,
  bank: 1.1,
  fallDepth: 6,
  landmarkAt: I.nordgang + 1,
  boards: [BRETT],
  // Das ganze Labyrinth samt Einwurfklappe und Rutsche liegt auf dem Brett (die Übergänge an den Enden: brett.ts).
  tilts: [[I.einwurf, I.rutsche + 6, 0]],
  // Rampe, Kehre und Abstieg stehen auf Holzböcken, die Rinne hinter dem Brett und der Trichter frei.
  decks: [
    [I.rampe - 0.5, I.einwurf + 0.5],
    [I.rutsche + 6, I.ost + 0.5],
  ],
  widths: [
    // Holzrampe und Kehre etwas schmaler, im Trichter breit
    [I.rampe, I.einwurf, 5.4, 0.7],
    [I.trichter + 1, I.ost, 6.4, 0.9],
  ],
  banks: [
    // Steilkurven-Kehre am Nordende der Rampe: rechts herum, gut 22° nach innen
    [I.kehre - 0.6, I.kehre + 3.6, -0.42],
    // Auf dem Brett liegt alles eben – geneigt wird es nur vom Kippen.
    [I.einwurf - 0.4, I.rutsche + 6.4, 0],
    // Der Holztrichter: links herum an seiner Wand hinab, 31° nach innen geneigt
    [I.trichter + 1.6, I.trichter + 6.4, 0.6],
  ],
  surfaces: [
    [I.rampe - 0.6, I.rutsche + 7, 'wood'],
    [I.trichter, I.ost + 0.3, 'wood'],
  ],
  // Murmelschanze: über die Kugelgrube
  ramps: [{ at: I.ost + 1.35, length: 6, height: 1.1, gap: 12 }],
  pads: [
    { at: 1.2, lat: 0 },
    { at: I.ost + 0.9, lat: 0, halfWidth: 0 },
  ],
  boxRows: [0.6, I.rampe + 1.4, I.trichter + 0.4, I.ost + 3.2],
  branches: [
    // a) Lochsteg: vom Einwurf geradeaus über die Lochgrube zum Ostgang – schmal, ohne Bande.
    {
      from: I.einwurf + 1.6,
      to: I.ostgang + 1.5,
      shortcut: 'risk',
      points: [
        [-64, -9, Y],
        [-50, -16, Y],
        [-20, -16, Y],
        [10, -16, Y],
        [38, -16, Y],
        [51, -14, Y],
        [58, -7, Y],
        [60.5, 1, Y],
      ],
      roadHalf: 2.8,
      shoulder: 0.4,
      surface: 'wood',
      open: [[2.05, 4.95, 0]],
      // hinter der Grube wird der Steg breiter: die Kurve in den Ostgang
      widths: [[5.2, 9, 4.6, 0.6]],
      tilts: [[0, 10, 0]],
    },
    // b) Randsteg: außen am Südrand des Bretts – nach Süden ohne Bande.
    {
      from: I.suedgang - 0.7,
      to: I.suedgang + 4.4,
      points: [
        [25, 47, Y],
        [10, 47, Y],
        [-8, 47, Y],
      ],
      roadHalf: 4.8,
      shoulder: 0.5,
      surface: 'wood',
      open: [[1, 3, -1]],
      tilts: [[0, 5, 0]],
    },
  ],
};
