// 28 · Uhrturm – durch das Innere eines gewaltigen Turmuhrwerks hinauf, hinter das Zifferblatt und außen daran entlang.
//
// Eine Uhrmacherstadt auf einem Hügel in der goldenen Stunde; mitten darin der Uhrturm, ein offenes Gerüst aus Sandstein,
// Eichenbalken und Messing, in dem das Uhrwerk frei steht. Auf dem Zifferblatt läuft Spielzeit: eine Sekunde Rennzeit ist
// eine Minute (UHR). Die Runde in sechs Teilen:
//   1. Marktplatz (Start) und Burgsteig hinauf zum Turmtor.
//   2. Pendelhalle: Das riesige Pendel schwingt quer über die Bahn (hazards) – tick … tack.
//   3. Gangwerk: Die Fahrbahn führt über liegende Zahnräder, die sich drehen und mitnehmen (turntables): das große Gangrad
//      in der Kehre dreht mit (Hilfe), dahinter die Federkette über den Gewichtsschacht (Uhrfedern als Inseln), dann die
//      Kehre über das Hemmungsrad, das ruckweise gegen die Fahrtrichtung tickt (Kampf – innen bleiben!).
//   4. Abzweigung (a): über den Rand der Unruh, die hin und her schwingt (wer sie in der richtigen Richtung erwischt, wird
//      mitgerissen), oder durch das Federhaus über drei Uhrfedern (wer im Aufprall drückt, bekommt Schub).
//   5. Zeigerwerk: Das Minutenrad dreht sich mit dem Minutenzeiger und nimmt in der Kurve mit; hinter dem Zifferblatt
//      entlang, um den Eckpfeiler hinaus und vor dem Zifferblatt zurück – außen über die Galerie oder (b) quer über den
//      Minutenzeiger, solange er zur Viertelstunde waagrecht liegt (hands, Tor nach Fahrplan).
//   6. Glockenstube (zur vollen Stunde schlägt die Glocke, der Schlag stößt – winds), Federwand in der Kehre, Abfahrt in
//      Schwüngen durch die Stadt zurück zum Marktplatz.
//
// Eine echte Abkürzung, mit Zeitfenster:
//   b) Zeigerbrücke ('window'): Der Minutenzeiger springt zu jeder Viertelstunde um 90° und steht dann zehn Sekunden still;
//      zur Viertelstunde (Viertel nach, Viertel vor) liegt er waagrecht vor dem Zifferblatt – eine Brücke. Das Tor an der
//      Mündung ist nur offen, solange man vor dem nächsten Sprung hinüberkommt; wer zu spät ist, wird abgeworfen.

import type { TrackDef } from '../track';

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

/**
 * Die Turmuhr: Viertelstunde (s), Schwenk des Minutenzeigers am Ende jeder Viertelstunde (s), Versatz (s). Mit dem Versatz
 * einer Viertelstunde beginnt das Rennen um Viertel nach zwölf: Der Zeiger liegt gerade waagrecht (Brücke), um 1 Uhr –
 * 45 s nach „Los“ – schlägt die Glocke zum ersten Mal.
 */
export const UHR = { quarter: 15, swing: 5, phase: 15 };
/** Zifferblatt an der Nordwand des Turms: Mitte (x, Höhe der Zeigerachse, z der Wand), Halbmesser; Zeigerlänge je Seite. */
export const ZIFFERBLATT = { x: 0, y: 29.5, z: -80, r: 24, hand: 28 };
/** Das große Pendel in der Pendelhalle: Aufhängung (Höhe), Ausschlag (m) und Schwingdauer (s). */
export const PENDEL = { top: 64, amp: 5.8, period: 4 };
/** Die Glocke in der Glockenstube (Nordwestecke, über dem Innenrand der Kurve): Lage und Höhe der Aufhängung. */
export const GLOCKE = { x: -85, z: -73, y: 46 };
/** Das große Gangrad (Kehre 1), das Hemmungsrad (Kehre 2), die Unruh und das Minutenrad: Mitte und Höhe. */
export const GANGRAD = { x: 20, z: -50, y: 10 };
export const HEMMUNGSRAD = { x: -22.5, z: 93, y: 20 };
export const UNRUH = { x: -55, z: 25, y: 20 };
export const MINUTENRAD = { x: -30, z: -55, y: 30 };

const KEHRE1 = bogen(GANGRAD.x, GANGRAD.z, 20, 90, -90, GANGRAD.y, GANGRAD.y, 30);
const KEHRE2 = bogen(HEMMUNGSRAD.x, HEMMUNGSRAD.z, 22.5, 90, 270, HEMMUNGSRAD.y, HEMMUNGSRAD.y, 30);
const ZEIGERWERK = bogen(MINUTENRAD.x, MINUTENRAD.z, 15, 270, 360, MINUTENRAD.y, MINUTENRAD.y, 45);
const ECKE = bogen(70, -80, 12, 180, 0, 30, 30, 45);
const STUBE = bogen(-72, -60, 30, 0, -90, 30, 30, 45);

// Stützpunkte, an denen die Teile beginnen.
const K1 = 8;
const K2 = 20;
const Z0 = 32;
const G0 = 49;

/** Die Fahrbahn über einer Drehscheibe ist eben: dort keine Querneigung. */
const FLACH: [number, number, number][] = [
  [K1 - 0.4, K1 + 6.4, 0],
  [K2 - 0.4, K2 + 6.4, 0],
  [27.3, 29.6, 0],
  [Z0 - 0.4, Z0 + 2.4, 0],
  // (Gabelung und Einmündung der Zeigerbrücke: beide Fahrbahnen eben, damit sie ineinander passen.)
  [41.9, 43.8, 0],
  [G0 - 1.6, G0 - 0.6, 0],
];

export const UHRTURM: TrackDef = {
  id: 'uhrturm',
  name: 'Uhrturm',
  theme: 'uhrturm',
  blurb: 'Durch das Innere eines riesigen Turmuhrwerks: über drehende Zahnräder, an der Unruh und dem Pendel vorbei, über Uhrfedern, hinter das Zifferblatt und vor ihm über den Minutenzeiger.',
  twist: 'Zahnräder als Drehscheiben nehmen mit – mal mit dir, mal gegen dich. Der Minutenzeiger ist zur Viertelstunde eine Brücke; zur vollen Stunde schlägt die Glocke.',
  grade: 3,
  surface: 'wood',
  points: [
    // 0–2: Marktplatz, nach Osten
    [-85, 170, 0],
    [-25, 170, 0],
    [18, 168, 0],
    // 3–4: Linkskurve nach Norden, Burgsteig zum Turmtor
    [37, 150, 1.5],
    [40, 128, 5],
    // 5–7: Pendelhalle
    [40, 80, 7],
    [40, 25, 8.5],
    [40, -30, 10],
    // 8–14: Kehre 1 über das große Gangrad (links herum)
    ...KEHRE1,
    // 15–19: hinauf zum Gewichtsschacht, Federkette, nach Süden
    [0, -30, 10.6],
    [0, -10, 15],
    [0, 12, 20],
    [0, 45, 20],
    [0, 75, 20],
    // 20–26: Kehre 2 über das Hemmungsrad (rechts herum)
    ...KEHRE2,
    // 27–31: an der Unruh vorbei nach Norden, hinauf zum Zeigerwerk
    [-45, 70, 20],
    [-45, 40, 20],
    [-45, 10, 20],
    [-45, -15, 24.6],
    [-45, -38, 29.3],
    // 32–34: rechts herum über das Minutenrad
    ...ZEIGERWERK,
    // 35–37: hinter dem Zifferblatt nach Osten
    [0, -70, 30],
    [35, -70, 30],
    [60, -70, 30],
    // 38–42: Kehre um den Eckpfeiler hinaus
    ...ECKE,
    // 43–48: vor dem Zifferblatt nach Westen, außen über die Galerie
    [50, -93, 30],
    [37, -116, 30],
    [14, -138, 30],
    [-14, -138, 30],
    [-37, -116, 30],
    [-55, -91, 30],
    // 49–51: Glockenstube, links herum nach Süden
    ...STUBE,
    // 52–57: Abfahrt in Schwüngen durch die Stadt
    [-104, -36, 28],
    [-130, 0, 22],
    [-100, 45, 15],
    [-130, 95, 8],
    [-118, 140, 2],
    [-100, 166, 0],
  ],
  roadHalf: 6,
  shoulder: 1,
  startAt: 1,
  laps: 3,
  bank: 1.1,
  fallDepth: 7,
  landmarkAt: 36,
  // Im Turm stehen die Fahrbahnen frei auf Balken (die Kehren über den Zahnrädern, die Rampen, die Galerie).
  decks: [[4.6, 52.2]],
  banks: FLACH,
  // Breiter: der Ausgang der Kehre um den Eckpfeiler (dort läuft man mit Schwung weit hinaus) und die Glockenstube.
  widths: [
    [41.6, 43.6, 7, 1],
    [G0 - 0.6, G0 + 1.4, 7, 1],
  ],
  // (Die Zahnräder tragen oben einen Belag aus Eichenbohlen wie die Stege – auf blankem Messing hielte in den Kehren keiner.)
  surfaces: [[56.6, 4.5, 'cobble']],
  // Das große Pendel: schwingt quer über die Pendelhalle (tick … tack).
  hazards: [{ at: 5.6, amp: PENDEL.amp, period: PENDEL.period, phase: 0 }],
  // Gewichtsschacht: eine Lücke von 52 m, darüber drei Uhrfedern als Inseln (je 15 m, 2,5 m Luft dazwischen).
  ramps: [{ at: 17.2, length: 1, height: 0, gap: 52 }],
  trampolines: [
    { at: 17.26, length: 15, halfWidth: 3.6, lat: -1.2, rise: 2.2, skin: 'uhrfeder' },
    { at: 17.83, length: 15, halfWidth: 3.6, lat: 1.2, rise: 2.2, skin: 'uhrfeder' },
    { at: 18.4, length: 15, halfWidth: 3.6, lat: -1.2, rise: 2.2, skin: 'uhrfeder' },
    // Federwand in der Glockenstube: Wer außen an die Bande kommt (oder vom Glockenschlag hinübergestoßen wird), federt
    // zurück und hoch.
    { at: G0 + 0.3, length: 26, wall: 1, tilt: 25, skin: 'uhrfeder' },
  ],
  // Glockenschlag: zur vollen Stunde (45 s nach „Los“, dann jede Minute) stößt der Schlag quer durch die Glockenstube.
  winds: [{ from: G0 - 0.4, to: G0 + 2.2, push: 5, period: 60, phase: 15, gust: 1 }],
  pads: [
    { at: 2.2, lat: 0 },
    { at: 36.4, lat: -2.5 },
    { at: 54.2, lat: 2.5 },
  ],
  boxRows: [1.6, 6.3, 35.6, 53.4],
  clock: UHR,
  turntables: [
    // Kehre 1: das große Gangrad – dreht mit (links herum), gleichmäßig.
    { x: GANGRAD.x, z: GANGRAD.z, y: GANGRAD.y, r: 27.4, hub: 12.6, kind: 'gang', spin: -18 },
    // Kehre 2: das Hemmungsrad – tickt ruckweise gegen die Fahrtrichtung (links herum, die Kehre ist rechts herum).
    { x: HEMMUNGSRAD.x, z: HEMMUNGSRAD.z, y: HEMMUNGSRAD.y, r: 29.9, hub: 15.1, kind: 'hemmung', spin: -3.5, period: 0.5, on: 0.25 },
    // Die Unruh: schwingt hin und her; die Hauptstrecke fährt über ihren Ostrand.
    { x: UNRUH.x, z: UNRUH.z, y: UNRUH.y, r: 20, hub: 3, kind: 'unruh', spin: 32, period: 5 },
    // Das Minutenrad: dreht mit dem Minutenzeiger (im Uhrzeigersinn, also mit der Kurve).
    { x: MINUTENRAD.x, z: MINUTENRAD.z, y: MINUTENRAD.y, r: 22.4, hub: 7.6, kind: 'minute', spin: 1 },
  ],
  branches: [
    // a) Federhaus: neben der Unruh über drei Uhrfedern.
    {
      from: 26.5,
      to: 31.7,
      points: [
        [-38, 55, 20],
        [-30, 38, 20],
        [-28, 14, 20],
        [-33, -12, 21.5],
        [-41, -30, 25.8],
      ],
      roadHalf: 5,
      shoulder: 0.8,
      // Steht wie die Hauptstrecke im Turm frei auf Balken (das Gelände steigt nicht zu ihr an).
      decks: [[0, 6]],
      // Die Einmündung liegt auf dem Minutenrad: eben wie die Hauptstrecke dort.
      banks: [[4.2, 6, 0]],
      trampolines: [
        { at: 1.8, length: 7, power: 0.9, rise: 2.4, skin: 'uhrfeder' },
        { at: 2.25, length: 7, power: 0.9, rise: 2.4, skin: 'uhrfeder' },
        { at: 2.7, length: 7, power: 0.9, rise: 2.4, skin: 'uhrfeder' },
      ],
    },
    // b) Zeigerbrücke: quer über den Minutenzeiger – nur zur Viertelstunde.
    {
      from: 42.4,
      to: 48.7,
      shortcut: 'window',
      points: [
        [28, -88.5, 30],
        [0, -88.5, 30],
        [-28, -88.5, 30],
        [-40, -88.5, 30],
      ],
      roadHalf: 4.5,
      shoulder: 0.5,
      surface: 'metal',
      // Frei vor dem Zifferblatt: kein Gelände, das zur Brücke ansteigt (den Zeiger selbst zeichnet mechanics/uhrturm.ts).
      decks: [[0, 5]],
      hands: [{ from: 1, to: 3 }],
      banks: [
        [0, 0.9, 0],
        [3.6, 5, 0],
      ],
      // Offen von einer Sekunde vor dem Einrasten (Viertel nach bzw. vor) bis 4 s vor dem nächsten Sprung. Es sperrt nur die
      // Einfahrt: Die Mündung ist lang – wer beim Zugehen schon drin ist, fährt weiter, statt von der durchlaufenden Bande
      // der Hauptstrecke gegen den Keil gedrückt zu werden (er säße sonst fest, bis das Tor wieder aufgeht).
      gates: [{ every: 30, closes: 5, opens: 29, entryOnly: true }],
    },
  ],
};
