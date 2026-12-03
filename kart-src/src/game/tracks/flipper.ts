// 26 · Flipperhalle – auf dem Spielfeld eines haushohen Flipperautomaten, nachts in einer Spielhalle.
//
// Das Spielfeld liegt wie bei jedem Flipper schräg: Es steigt vom Fuß (den Flipperarmen, im Süden) zum Kopf (der
// Umlaufbahn, im Norden) um gut 10 % an (feldY). Die Fahrbahnen sind Bahnen auf dem Spielfeld, eingefasst von verchromten
// Führungsschienen; darüber spannen sich Rampen aus Draht und Plexiglas. Die Runde:
//   1. Abschussrinne: Start ganz rechts, schmal und schnurgerade bergauf; unten schießt die Abzugsfeder (Boost-Felder),
//      oben liegt rechts am Rand das Skill-Shot-Sprungtuch (mit Timing gibt es Schub in die Umlaufbahn).
//   2. Die Wahl (a): in der Umlaufbahn, einer weiten Steilkurve, links herum oben um das ganze Spielfeld – oder geradeaus
//      quer über den Kopf des Felds durch die Senkloch-Gasse, über eine Kette aus drei Sprungtüchern hinweg.
//   3. Linke Seite hinunter, durch die Kehre ins Pilzfeld: Pilzbumper stoßen kräftig ab, wer sie streift, bekommt Schub.
//   4. Drahtrampe: steil hinauf und in einer Schleife rechts herum hoch über die eigene Abschussrinne, dann hinab aufs Feld.
//   5. Abfahrt durch die Mitte (S-Kurve) – hier quert die Stahlkugel; zwischen den Schleudern (schräge Sprungtücher an
//      beiden Banden) hinunter zum linken Flipperarm.
//   6. Die Wahl (b): Wer im Schlagfeld steht, wenn der Arm im Takt schlägt, fliegt die Plexiglasrampe hinauf und über den
//      Ausguss zur Abschussrinne (Abkürzung mit Zeitfenster). Sonst geht es durch den Ausguss hinab in den Unterbau des
//      Automaten (Kugeltrog, Spulen, Kabelbäume) und mit dem Kugellift wieder hinauf in die Abschussrinne.
//
// Die Stahlkugel rollt nach Fahrplan: Der rechte Flipperarm schießt sie im Takt das Spielfeld hinauf, sie prallt zwischen
// den Bumpern links unten hin und her und rollt zurück – zweimal quert sie dabei die Abfahrt. Jeden dritten Lauf ist
// Multiball: Dann rollen drei Kugeln.

import type { TrackDef } from '../track';

/** Das Spielfeld: steigt vom Fuß (Flipper, Süden, z = fuss) nach Norden um neigung an; davor liegt die ebene Schürze. */
export const FELD = { x0: -122, x1: 122, z0: -165, fuss: 238, schuerze: 268, neigung: 0.105 };

/** Höhe des Spielfelds an der Stelle z (Meter; vor dem Fuß eben auf 0). */
export function feldY(z: number): number {
  return FELD.neigung * (FELD.fuss - Math.min(z, FELD.fuss));
}

/** Stützpunkt auf dem Spielfeld (dy Meter darüber). */
function P(x: number, z: number, dy = 0): number[] {
  return [x, z, +(feldY(z) + dy).toFixed(2)];
}

/** Stützpunkt mit fester Höhe (im Unterbau, unter dem Spielfeld). */
function A(x: number, z: number, y: number): number[] {
  return [x, z, y];
}

/** Bogen um (cx, cz) mit Halbmesser r auf dem Spielfeld: Winkel a0 … a1 in Grad (0 = Norden, 90 = Osten). */
function bogen(cx: number, cz: number, r: number, a0: number, a1: number, step = 30): number[][] {
  const out: number[][] = [];
  const n = Math.max(1, Math.round(Math.abs(a1 - a0) / step));
  for (let k = 0; k <= n; k++) {
    const a = ((a0 + ((a1 - a0) * k) / n) * Math.PI) / 180;
    out.push(P(+(cx + r * Math.sin(a)).toFixed(2), +(cz - r * Math.cos(a)).toFixed(2)));
  }
  return out;
}

/** Umlaufbahn: oben um das Spielfeld (Mitte und Halbmesser der Fahrbahnmitte). */
export const ORBIT = { x: 0, z: -40, r: 108 };
/** Drehpunkt des rechten Flipperarms (er schießt die Kugel ab; der linke liegt am Schlagfeld der Flipperrampe) und der Ausguss. */
export const FLIPPER_R = { x: 30, z: 206 };
export const AUSGUSS = { x: 4, z: 226 };
/** Takt der Flipperarme (Sekunden) – beide schlagen zugleich. */
export const FLIPPERTAKT = { period: 3, phase: 0.4 };
/** Takt der Stahlkugel (Sekunden): Sie wird im Takt des rechten Arms abgeschossen. */
export const KUGELTAKT = { period: 24, phase: 0.4 - 21 };
/** Tiefe des Unterbaus (Höhe seiner Sohle). */
export const UNTERBAU_Y = -12.5;

const UMLAUF = bogen(ORBIT.x, ORBIT.z, ORBIT.r, 60, -60, 30);

/** Bumper, an denen die Kugel abprallt (Mitte auf dem Spielfeld) – zwischen ihnen springt sie hin und her. */
export const KUGELBUMPER: [number, number][] = [
  [42, 86],
  [-62, 88],
  [-84, 132],
  [-46, 124],
];

/** Weg einer Kugel: vom rechten Flipper hinauf, durch die Bumper, zurück (Punkte [x, z, Tempo]). */
function kugelweg(off: number, lift: number): number[][] {
  const R = 3.2;
  const w: [number, number, number][] = [
    [FLIPPER_R.x - 4, FLIPPER_R.z - 3, 34],
    [40 + off, 150, 27],
    [38, 92 - off, 20],
    [-8, 98 + off, 30],
    [-56, 94, 24],
    [-78 + off, 126, 26],
    [-48, 118 + off, 22],
    [-6 + off, 140, 24],
    [24, 172, 28],
    [FLIPPER_R.x - 4, FLIPPER_R.z - 3 + lift, 18],
  ];
  return w.map(([x, z, v]) => [x, z, +(feldY(z) + R).toFixed(2), v]);
}

export const FLIPPER: TrackDef = {
  id: 'flipper',
  name: 'Flipperhalle',
  theme: 'flipper',
  blurb: 'Auf dem Spielfeld eines haushohen Flipperautomaten bei Nacht: die Abschussrinne hinauf, in der Umlaufbahn um das Feld oder über die Sprungtücher der Senkloch-Gasse, durchs Pilzfeld, über die Drahtrampe, zwischen den Schleudern hinunter zum Flipper.',
  twist: 'Flipperarme schlagen im Takt: Wer im Schlagfeld steht, fliegt die Rampe hinauf – sonst geht es durch den Ausguss in den Unterbau. Pilzbumper stoßen ab, eine riesige Stahlkugel rollt übers Feld, beim Multiball drei.',
  grade: 3,
  surface: 'asphalt',
  points: [
    // 0–2: Abschussrinne nach Norden (Start)
    P(104, 70),
    P(104, 20),
    P(104, -25),
    // 3–7: Umlaufbahn oben um das Spielfeld, links herum
    ...UMLAUF,
    // 8–9: links hinunter
    P(-104, -40),
    P(-104, 0),
    // 10–12: Kehre links herum
    P(-98, 38),
    P(-76, 54),
    P(-52, 36),
    // 13–15: Pilzfeld
    P(-30, 8),
    P(-6, -12),
    P(18, -28),
    // 16–17: Drahtrampe hinauf
    P(42, -38, 1),
    P(64, -44, 5),
    // 18–22: Schleife rechts herum über die Abschussrinne
    P(82, -46, 8),
    P(99, -36, 10),
    P(106, -16, 11),
    P(98, 4, 11),
    P(80, 12, 10),
    // 23–25: hinunter aufs Spielfeld
    P(58, 16, 7),
    P(38, 22, 3),
    P(20, 32, 0.6),
    // 26–29: Abfahrt durch die Mitte (S-Kurve)
    P(6, 60),
    P(16, 88),
    P(2, 116),
    P(-16, 140),
    // 30–31: zwischen den Schleudern
    P(-24, 160),
    P(-32, 178),
    // 32–33: über den linken Flipperarm zum Ausguss
    P(-30, 196),
    P(-18, 212),
    // 34–35: Ausguss
    P(0, 222),
    A(16, 232, -3),
    // 36–40: Unterbau
    A(36, 243, -9.5),
    A(62, 251, UNTERBAU_Y),
    A(90, 246, UNTERBAU_Y),
    A(104, 226, -9.5),
    A(106, 202, -3),
    // 41–42: Kugellift und Abschussrinne hinauf
    P(104, 172),
    P(104, 120),
  ],
  roadHalf: 6.2,
  shoulder: 1.2,
  startAt: 0,
  laps: 3,
  bank: 1.1,
  fallDepth: 6,
  landmarkAt: 5,
  widths: [
    // Abschussrinne: schmal
    [41.2, 2.6, 5.2, 0.8],
    // Pilzfeld: breit, die Pilze stehen darin
    [11.9, 14.9, 10.5, 1.2],
    // Drahtrampe: schmal, ohne Seitenstreifen
    [16.2, 25.4, 5.4, 0.5],
    // zwischen den Schleudern: ohne Seitenstreifen (er bremste sonst, bevor man das Sprungtuch erreicht)
    [29.2, 30.4, 6.2, 0.3],
  ],
  banks: [
    // Umlaufbahn: links herum, knapp 30° nach innen geneigt – die Neigung beginnt erst, wo die Senkloch-Gasse sich
    // ganz gelöst hat, und endet, bevor sie wieder einmündet (sonst lägen beide Fahrbahnen dort nicht in einer Ebene)
    [3.74, 6.29, 0.57],
    // Kehre links herum
    [9.6, 11.6, 0.3],
    // Schleife der Drahtrampe: rechts herum, gut 22°
    [17.6, 22.4, -0.42],
    // an der Gabelung zur Senkloch-Gasse quer so geneigt wie das Spielfeld: die Gasse löst sich in seiner Ebene
    [2.6, 3.68, 0.065],
    // flach an den übrigen Gabelungen und Einmündungen
    [6.6, 7.2, 0],
    [30.2, 31.2, 0],
    // dahinter der Bogen links herum zum Ausguss, leicht nach innen geneigt: so liegt die Flipperrampe, die sich hier im
    // Bogen nach Osten löst, bis zuletzt in seiner Ebene
    [31.3, 31.8, 0.06],
    [41.8, 42.8, 0],
  ],
  decks: [
    // Drahtrampe: frei über dem Spielfeld
    [16.5, 25.2],
  ],
  tunnels: [
    // Unterbau des Automaten
    [35.6, 40.2],
  ],
  surfaces: [
    // Drahtrampe: verchromter Draht
    [16.2, 25.4, 'metal'],
    // Unterbau: der Boden des Gehäuses
    [35.2, 40.6, 'wood'],
  ],
  pads: [
    // Abzugsfeder: unten in der Abschussrinne
    { at: 41.15, lat: 0, halfWidth: 0 },
    { at: 41.4, lat: 0, halfWidth: 0 },
    // vor der Drahtrampe
    { at: 16.1, lat: 0, halfWidth: 0 },
  ],
  boxRows: [0.4, 8.6, 25.7, 37.6],
  trampolines: [
    // Skill-Shot: schmal am rechten Rand der Abschussrinne – wer es nimmt und timt, geht mit Schub in die Umlaufbahn
    { at: 1.55, length: 6, lat: 3, halfWidth: 1.7, skin: 'flipper' },
    // Schleudern: schräge Sprungtücher an beiden Banden über dem Flipper – sie werfen quer zurück in die Bahn
    { at: 29.35, length: 14, wall: -1, tilt: 0, power: 1.1, skin: 'flipper' },
    { at: 29.35, length: 14, wall: 1, tilt: 0, power: 1.1, skin: 'flipper' },
  ],
  pops: [
    { at: 12.55, lat: -3.6 },
    { at: 13.15, lat: 4.2 },
    { at: 13.75, lat: -2.2 },
    { at: 14.35, lat: 4.8 },
  ],
  pinballs: [
    // Kugel 1: jeden Lauf
    { points: kugelweg(0, 0), period: KUGELTAKT.period, phase: KUGELTAKT.phase },
    // Multiball: jeden dritten Lauf zwei weitere, etwas versetzt
    { points: kugelweg(8, 0), period: KUGELTAKT.period, phase: KUGELTAKT.phase - 2.5, every: 3, slot: 2 },
    { points: kugelweg(-7, 0), period: KUGELTAKT.period, phase: KUGELTAKT.phase - 5, every: 3, slot: 2 },
  ],
  branches: [
    // a) Senkloch-Gasse: quer über das obere Spielfeld statt außen in der Umlaufbahn herum – über das Senkloch trägt eine
    //    Kette aus drei Sprungtüchern (Inseln in der Lücke), dahinter ein Schlenker. Die Gasse liegt quer zur Neigung, also
    //    fast waagerecht.
    {
      from: 2.8,
      to: 7.25,
      points: [P(78, -105.5), P(40, -107), P(10, -107), P(-20, -107), P(-48, -97), P(-78, -105.5)],
      roadHalf: 5.6,
      shoulder: 0.8,
      // Kette wie in trampolin.test.ts („Kette über eine Lücke“), nur mit drei Inseln: Lücke 57 m, Inseln je 15 m mit 3 m
      // Luft, versetzt. (Inseln ab der Kante bei 2,1: 1, 20 und 38 m – die Stützpunkte 2 … 5 liegen 30 m auseinander.)
      ramps: [{ at: 2.1, length: 1, height: 0, gap: 57 }],
      trampolines: [
        { at: 2.14, length: 15, halfWidth: 3.5, lat: -1.5, rise: 2, skin: 'flipper' },
        { at: 2.8, length: 15, halfWidth: 3.5, lat: 1.5, rise: 2, skin: 'flipper' },
        { at: 3.4, length: 15, halfWidth: 3.5, lat: -1.5, rise: 2, skin: 'flipper' },
      ],
    },
    // b) Flipperrampe: Nur wer im Schlagfeld des linken Arms steht, wenn er schlägt, kommt hinauf – über das Kickerloch
    //    hinweg auf die Plexiglasrampe, über den Ausguss und den rechten Arm hinab in die Abschussrinne.
    {
      from: 30.6,
      to: 42.45,
      shortcut: 'window',
      points: [P(-27.9, 191.4), P(-2, 196.5), P(16, 195, 6.5), P(38, 194, 9), P(62, 193, 10), P(86, 185, 9), P(94, 162, 6), P(98, 140, 3.5)],
      roadHalf: 5.4,
      shoulder: 0.6,
      surface: 'panel',
      flippers: [{ from: 1.25, to: 1.98, land: 3.3, side: -1, period: FLIPPERTAKT.period, phase: FLIPPERTAKT.phase }],
      ramps: [{ at: 2.05, length: 1, height: 0, gap: 16 }],
      decks: [[2.0, 7.4]],
      surfaces: [[0, 2.05, 'asphalt']],
    },
  ],
};
