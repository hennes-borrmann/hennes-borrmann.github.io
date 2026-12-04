// 35 · Donnerschanze – entworfen im Streckenplaner (kart-editor/) und hier für das Spiel nachgebaut.
//
// Eine Skiflugschanze im Hochgebirge zur blauen Stunde, über dem Grat zieht ein Wintergewitter auf. Start und Ziel liegen
// im Auslauf-Stadion tief im Tal (−200 m). Von dort windet sich die Bergstraße in Kehren den Talhang hinauf (Pistenraupe,
// Blitze am Felsriegel, Sprung über eine Gletscherspalte), über das Gletscherplateau (Lawine, zweite Spalte), mit dem
// Schanzenlift auf Schienen zur Bergstation und in sieben Steilkurven-Kehren bis auf den Schanzenkopf (+240 m). Die
// Turbo-Anlaufspur schießt jedes Kart über den Schanzentisch – und dann geht es 440 m hinunter: gut fünf Sekunden Flug
// über den Aufsprunghang bis in den Auslauf.
//
// Der lange Drop (Stützpunkte 74 → 0) liegt in Grundriss und Höhe genau wie im Plan (Plan-Punkt 19 → 0). Fahrbar wird er
// so (Physik in sim.ts): Am Boden folgt ein Kart dem Hang nur bis 14 m/s Fallgeschwindigkeit – schon ein Gefälle von 0,7
// lässt es bei Vollgas abheben. 440 m auf 224 m sind deshalb ein Flug, kein Abhang: aus dem Stand fiele man 5,4 s, und in
// der Zeit legt ein Kart mit 20 bis 34 m/s 110 bis 185 m zurück. Also: oben ein flacher Schanzentisch mit kleinem Kicker,
// darunter fällt der Hang steiler ab als jede Flugbahn (keiner setzt dort auf), ab 120 m der Aufsprunghang mit Neigung 0,55
// (darauf bleibt man auch mit 34 m/s am Boden), ab 205 m eben. Die Fahrbahn reicht ohne Lücke bis unten: Wer oben langsam
// ankommt (Dreher, Treffer), rutscht und hüpft den Hang hinab – abstürzen kann hier niemand.
//
// Hinauf geht es dafür gleichmäßig: Die Haarnadeln des Plans sind mit 18–20 m gerundet (Steilkurven), und die 440 m Höhe
// verteilen sich über Talhang, Plateau, Lift und Serpentine – auf den Geraden 33–36 % (ab 30 % kostet Steigung kein Tempo
// mehr), in den Kehren rund 20 % (dort ist die Innenlinie steiler; steilere Kehren ließen die Karts abheben), am Lift 56 %
// (die Kette zieht bis gut 0,66). Im Plan lag das Plateau flach auf 0 m, danach stieg jeder Abschnitt um 30 m bis in die
// Haarnadeln hinein.
//
// Abgestimmt (tests/unit/schanze.test.ts): alle KI-Stärken ohne Sturz, auf dem Drop über vier Sekunden Flug, Landung vor
// dem Auslaufbogen.

import type { TrackDef } from '../track';

// Die beiden Schienen des Schanzenlifts liegen 2 m links und rechts der Mitte.
const L = -2;
const R = 2;

/** Schubmagnete am Schanzenlift: links und rechts im Wechsel (wie am Achterbahn-Rummel). */
const kick = (at: number, phase: number): { at: number; lat: number; period: number; phase: number }[] => [
  { at, lat: L, period: 3, phase },
  { at, lat: R, period: 3, phase: phase + 1.5 },
];

/** Steilkurve in einer Kehre: knapp 20° nach innen (rechts herum negativ). */
const STEIL = 0.36;
/** Die Kehren am Talhang und auf dem Plateau: etwas flacher. */
const KEHRE = 0.3;

export const SCHANZE: TrackDef = {
  id: 'schanze',
  name: 'Donnerschanze',
  theme: 'schanze',
  blurb: 'Vom Auslauf-Stadion in Kehren den Berg hinauf, über Gletscherspalten, mit dem Schanzenlift zur Bergstation, durch sieben Steilkurven auf den Schanzenkopf – und 440 m hinunter im längsten Flug des Spiels.',
  twist: 'Die Turbo-Anlaufspur schießt jedes Kart über den Schanzentisch: gut fünf Sekunden Flug bis in den Auslauf. Unterwegs eine Pistenraupe, Blitze am Felsriegel und eine Lawine.',
  grade: 2,
  surface: 'asphalt',
  // Wintergewitter über dem Grat: Wetterleuchten (und die Blitze am Felsriegel) hellen die blaue Stunde für Augenblicke auf
  dark: {
    flashes: [
      { period: 9.7, phase: 3.1, power: 0.5 },
      { period: 14.3, phase: 8.2, power: 0.7 },
    ],
  },
  points: [
    [276.4, 88.9, -200], // 0 Fuß des Aufsprunghangs (Plan-Punkt 0)
    [281.1, 104.1, -200], // 1 Auslaufbogen
    [280.5, 120.1, -200], // 2 Auslaufbogen
    [274.7, 134.9, -200], // 3 Auslaufbogen
    [264.4, 147.1, -200], // 4 Auslaufbogen
    [247.6, 161.3, -200], // 5 Startgerade
    [230.8, 175.5, -200], // 6 Startlinie
    [178.7, 171.2, -182.7], // 7 Plan-Punkt 1
    [124.5, 200.3, -162.3], // 8 Kehre an Plan-Punkt 2
    [114.6, 202.7, -160.3], // 9 Kehre an Plan-Punkt 2
    [104.8, 199.9, -158.3], // 10 Plan-Punkt 2
    [97.7, 192.7, -156.3], // 11 Kehre an Plan-Punkt 2
    [67.8, 140.9, -136.5], // 12 Plan-Punkt 3
    [42.8, 98.9, -120.3], // 13 Kehre an Plan-Punkt 4
    [35.3, 92, -118.3], // 14 Kehre an Plan-Punkt 4
    [25.3, 90.2, -116.3], // 15 Plan-Punkt 4
    [15.9, 94.2, -114.2], // 16 Kehre an Plan-Punkt 4
    [-44.3, 143.3, -88.5], // 17 Kehre an Plan-Punkt 5
    [-52.3, 147, -86.8], // 18 Kehre an Plan-Punkt 5
    [-61.1, 146.5, -85], // 19 Plan-Punkt 5
    [-68.6, 141.9, -83.2], // 20 Kehre an Plan-Punkt 5
    [-73, 134.2, -81.5], // 21 Kehre an Plan-Punkt 5
    [-85.5, 89.5, -66], // 22 Kehre an Plan-Punkt 6
    [-89.7, 82, -64.3], // 23 Kehre an Plan-Punkt 6
    [-97.1, 77.3, -62.5], // 24 Plan-Punkt 6
    [-105.7, 76.6, -60.8], // 25 Kehre an Plan-Punkt 6
    [-159.9, 85.5, -42.5], // 26 Kehre an Plan-Punkt 7
    [-169.3, 84.6, -40.6], // 27 Kehre an Plan-Punkt 7
    [-176.9, 79, -38.7], // 28 Plan-Punkt 7
    [-180.6, 70.4, -36.8], // 29 Kehre an Plan-Punkt 7
    [-179.5, 61, -34.9], // 30 Kehre an Plan-Punkt 7
    [-175.8, 51.7, -31.6], // 31 Kehre an Plan-Punkt 8
    [-174.5, 43.8, -30], // 32 Kehre an Plan-Punkt 8
    [-176.8, 36.1, -28.4], // 33 Plan-Punkt 8
    [-182.1, 30.2, -26.8], // 34 Kehre an Plan-Punkt 8
    [-189.6, 27.2, -25.2], // 35 Kehre an Plan-Punkt 8
    [-264, 15.2, 0], // 36 Kehre an Plan-Punkt 9
    [-273.1, 10.8, 2], // 37 Kehre an Plan-Punkt 9
    [-278.5, 2.3, 4], // 38 Plan-Punkt 9
    [-278.4, -7.8, 6], // 39 Kehre an Plan-Punkt 9
    [-274.9, -19.2, 10], // 40 Talstation
    [-265.4, -50.2, 28.1], // 41 Plan-Punkt 10
    [-237.3, -106.5, 63.1], // 42 Plan-Punkt 11
    [-208.8, -132.2, 84.5], // 43 Kehre an Plan-Punkt 12
    [-200.9, -136.4, 87.5], // 44 Kehre an Plan-Punkt 12
    [-192, -136.2, 90.5], // 45 Plan-Punkt 12
    [-184.2, -131.8, 93.4], // 46 Kehre an Plan-Punkt 12
    [-165.4, -113.7, 108], // 47 Bergstation
    [-158.6, -107.2, 111.3], // 48 Kehre an Plan-Punkt 13
    [-150.1, -102.6, 113.4], // 49 Kehre an Plan-Punkt 13
    [-140.4, -103.1, 115.5], // 50 Plan-Punkt 13
    [-132.4, -108.5, 117.6], // 51 Kehre an Plan-Punkt 13
    [-108.1, -137.3, 130.9], // 52 Kehre an Plan-Punkt 14
    [-99.8, -142.8, 133.1], // 53 Kehre an Plan-Punkt 14
    [-89.8, -143.1, 135.2], // 54 Plan-Punkt 14
    [-81.3, -138, 137.3], // 55 Kehre an Plan-Punkt 14
    [-51, -106, 153], // 56 Kehre an Plan-Punkt 15
    [-42.8, -101, 155.1], // 57 Kehre an Plan-Punkt 15
    [-33.1, -101, 157.1], // 58 Plan-Punkt 15
    [-24.8, -106, 159.2], // 59 Kehre an Plan-Punkt 15
    [6.2, -139.2, 175.3], // 60 Kehre an Plan-Punkt 16
    [14.9, -144.3, 177.5], // 61 Kehre an Plan-Punkt 16
    [24.9, -144, 179.6], // 62 Plan-Punkt 16
    [33.2, -138.4, 181.8], // 63 Kehre an Plan-Punkt 16
    [56.7, -110.1, 194.8], // 64 Kehre an Plan-Punkt 17
    [64.7, -104.5, 196.9], // 65 Kehre an Plan-Punkt 17
    [74.5, -104, 199], // 66 Plan-Punkt 17
    [83.1, -108.6, 201.1], // 67 Kehre an Plan-Punkt 17
    [125.3, -149.5, 222], // 68 Kehre an Plan-Punkt 18
    [132, -153.6, 223.7], // 69 Kehre an Plan-Punkt 18
    [139.8, -154.5, 225.3], // 70 Plan-Punkt 18
    [147.2, -152, 227], // 71 Kehre an Plan-Punkt 18
    [152.9, -146.5, 228.7], // 72 Kehre an Plan-Punkt 18
    [167.3, -124.7, 238], // 73 Schanzenturm
    [176.1, -111.4, 240], // 74 Schanzenkopf (Plan-Punkt 19)
    [178.3, -106.9, 240], // 75 Drop, 5 m
    [180.6, -102.5, 240], // 76 Drop, 10 m: Kante des Schanzentischs
    [183.3, -97.1, 236.8], // 77 Drop, 16 m
    [186, -91.7, 230.5], // 78 Drop, 22 m
    [188.6, -86.4, 219.9], // 79 Drop, 28 m
    [191.3, -81, 205.2], // 80 Drop, 34 m
    [194.9, -73.8, 179.1], // 81 Drop, 42 m
    [199.4, -64.9, 140.3], // 82 Drop, 52 m
    [204.8, -54.2, 92.3], // 83 Drop, 64 m
    [211, -41.7, 36.3], // 84 Drop, 78 m
    [217.3, -29.1, -19.7], // 85 Drop, 92 m
    [223.6, -16.6, -75.7], // 86 Drop, 106 m
    [228.9, -5.9, -123.7], // 87 Drop, 118 m
    [233.4, 3.1, -153.9], // 88 Drop, 128 m
    [237.9, 12, -163.1], // 89 Drop, 138 m
    [243.3, 22.7, -169.8], // 90 Drop, 150 m
    [248.6, 33.5, -176.3], // 91 Drop, 162 m
    [254, 44.2, -182.9], // 92 Drop, 174 m
    [259.4, 54.9, -189.5], // 93 Drop, 186 m
    [263.9, 63.9, -195], // 94 Drop, 196 m
    [268.3, 72.8, -199.2], // 95 Drop, 206 m
    [272.8, 81.7, -200], // 96 Drop, 216 m
  ],
  roadHalf: 6.4,
  shoulder: 2.4,
  startAt: 6,
  laps: 3,
  bank: 1.3,
  fallDepth: 8,
  // der Schanzenturm auf dem Gipfel
  landmarkAt: 74,
  surfaces: [
    // Gletscherplateau
    [21.6, 39.6, 'snow'],
    // Aufsprunghang und Auslauf
    [76, 0.6, 'snow'],
  ],
  // Schanzenlift: zwei Schienen, schmal, Stahl; die Kette zieht mit 20 m/s die Talstation hinauf zur Bergstation
  widths: [[39.8, 47.2, 3.6, 0.8]],
  rails: [{ from: 40, to: 47, lanes: [L, R], lifts: [[40.2, 46.9, 20]] }],
  // (aus dem Boostfeld des Plans auf dem Lift – Plan 12,47 – werden Schubmagnete)
  kicks: [...kick(43.6, 0), ...kick(45.6, 0)],
  banks: [
    // Talhang und Plateau
    [7.7, 11.3, -KEHRE],
    [12.7, 16.3, KEHRE],
    [16.7, 21.3, -KEHRE],
    [21.7, 25.3, KEHRE],
    [25.7, 30.3, -KEHRE],
    [30.7, 35.3, KEHRE],
    [35.7, 39.3, -KEHRE],
    // die sieben Kehren zum Schanzenkopf (Plan: Neigung 20° von 11,42 bis 18,13)
    [47.7, 51.3, STEIL],
    [51.7, 55.3, -STEIL],
    [55.7, 59.3, STEIL],
    [59.7, 63.3, -STEIL],
    [63.7, 67.2, STEIL],
    [67.8, 72.3, -STEIL],
  ],
  // Schanzentisch: ein flacher Kicker an der Kante (Stützpunkt 76)
  ramps: [
    { at: 74.2, length: 9, height: 1.2 },
    // Gletscherspalten: am Talhang und auf dem Plateau
    { at: 16.5, length: 10, height: 1.3, gap: 7 },
    { at: 35.4, length: 10, height: 1.3, gap: 7 },
  ],
  // Kuppe hinter der vorletzten Kehre (Plan 17,13)
  bumps: [{ at: 67.32, length: 15, height: 1.3 }],
  // Pistenraupe, die quer über die Straße pendelt (Plan 1,19 – zwölf Meter weiter oben, dort weicht ihr auch der Autopilot
  // in jeder Phase aus: tests/unit/autopilot.test.ts)
  hazards: [{ at: 7.45, amp: 3.6, period: 4.6, phase: 0 }],
  // Blitze am Felsriegel (Plan 3,24 / 3,42 / 3,63)
  bolts: [
    { at: 12.34, lat: -0.4, period: 5, phase: 0 },
    { at: 12.6, lat: 4, period: 5, phase: 1.7 },
    { at: 12.9, lat: 3.4, period: 5, phase: 3.4 },
  ],
  // Lawine am Rand des Plateaus (Plan 5,61), vom Hang rechts
  avalanches: [{ at: 21.6, lat: 7, period: 5, phase: 2 }],
  pads: [
    // aus dem Plan: an den Ausgängen der Kehren
    { at: 6.64, lat: -3.1 },
    { at: 11.56, lat: -4 },
    { at: 16.45, lat: -2.1 },
    { at: 51.45, lat: -4.2 },
    { at: 55.55, lat: -1.1 },
    { at: 59.5, lat: 0, halfWidth: 0 },
    { at: 67.75, lat: 3.5 },
    // Anlauf zur Spalte auf dem Plateau
    { at: 35.24, lat: 0, halfWidth: 0 },
    // Turbo-Anlaufspur (Plan: „ein langes Boostfeld“ 18,38 … 19,94): über die ganze Breite, eins alle 10 m bis zur Kante –
    // wer darauf fährt, bleibt durchgehend auf Schub. In der Luft wirkt kein Feld; im Auslauf liegen die letzten.
    { at: 72.1, lat: 0, halfWidth: 0 },
    { at: 72.5, lat: 0, halfWidth: 0 },
    { at: 72.9, lat: 0, halfWidth: 0 },
    { at: 73.3, lat: 0, halfWidth: 0 },
    { at: 73.9, lat: 0, halfWidth: 0 },
    { at: 74.6, lat: 0, halfWidth: 0 },
    { at: 75.6, lat: 0, halfWidth: 0 },
    { at: 94.8, lat: 0, halfWidth: 0 },
    { at: 95.6, lat: 0, halfWidth: 0 },
  ],
  // Acht Reihen (32 Kisten) aus den 26 des Plans: an den Ausgängen der Kehren, keine auf dem Lift und keine in der Luft
  boxRows: [6.3, 11.3, 16.9, 25.9, 35.0, 48.1, 55.2, 63.5],
};
