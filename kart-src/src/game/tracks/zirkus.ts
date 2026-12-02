// 25 · Zirkuskuppel – ein riesiges Zirkuszelt bei Nacht, davor der Zirkusplatz mit den Wagen.
//
// Die Runde in sechs Teilen:
//   1. Zirkusplatz: Start nach Westen zwischen den Wagen, zur Steilwand.
//   2. Steilwand: ein hölzerner Trichter auf dem Platz; innen schraubt sich die Bahn an der Wand in gut einer Windung
//      15 m hinauf – eine echte Steilkurve (bis gut 38° geneigt), der Trichter wird nach oben weiter. Oben über den
//      Hochsteg durch die Zeltwand in die Kuppel.
//   3. Zirkuskanone (mechanics.ts: Cannon): Am Ende des Hochstegs fährt man in die Kanone und wird quer durch die Kuppel
//      geschossen. Das Rohr schwenkt im Takt zwischen drei Zielen – mitten auf das Mastpodest am Hauptmast (der
//      Volltreffer) oder links bzw. rechts ins große Fangnetz davor, von dem man auf das Podest federt. Wohin der Schuss
//      geht, entscheidet allein der Moment des Hineinfahrens (Lampen an den Zielen und am Rohr zeigen es an).
//   4. Hochseil: vom Mastpodest auf einem schmalen Seilsteg ohne Geländer quer über die Hauptmanege. Darunter hängt links
//      und rechts das Fangnetz (Trampoline 7 m tiefer): Wer vom Seil fällt, stürzt nicht ab, sondern federt – ohne Timing
//      bleibt er im Netz (das bremst ein wenig), mit perfektem Timing kommt er zurück aufs Seil. Am Ende springt man vom
//      Seil auf das Abgangspodest; das Netz reicht bis dorthin.
//   5. Rang-Abfahrt: hinunter in die Manege, an der Ostseite entlang – Gabelung (a) – und durch die Ostmanege – Gabelung (b).
//   6. Durch den Artisteneingang hinaus auf den Platz und um die Wagenburg zurück zum Start.
//
// Zwei Abzweigungen mit echter Wahl (beide Wege dauern ähnlich lange):
//   a) Orchestergraben: geradeaus über den Graben vor der Bühne, auf einer Kette von Sprungtüchern (Inseln), unten spielt
//      die Kapelle – oder außen um den Graben herum an der Zeltwand entlang.
//   b) Ostmanege: mitten durch die Manege über die Sägespäne (weicher Grund), wo der Paradezug quer hindurchzieht – ein
//      Sprungtuch davor trägt über die Wagen hinweg – oder außen herum auf den Bohlen des Ringgangs.
//
// Trampoline mit drei verschiedenen Aufgaben: Fangnetz unter dem Seil (auffangen, mit Timing zurück hinauf), Netz hinter der
// Kanone (der kurze Schuss landet darin) und die Sprungtuch-Kette über den Orchestergraben (eine Lücke überqueren); dazu
// das Sprungtuch vor dem Paradezug (über ein Hindernis hinweg).

import type { TrackDef } from '../track';

/** Punkt dist Meter von p in Richtung ang (Grad: 0 = +x, 90 = +z) – Höhe y. */
function entlang(p: number[], ang: number, dist: number, y: number): number[] {
  const a = (ang * Math.PI) / 180;
  return [+(p[0] + Math.cos(a) * dist).toFixed(2), +(p[1] + Math.sin(a) * dist).toFixed(2), y];
}

/**
 * Schraube um (cx, cz): count Punkte von Winkel a0 bis a1 (Grad: 0 = +x, 90 = +z; steigend = im Bild im Uhrzeigersinn,
 * also rechts herum), Halbmesser r0 … r1 und Höhe y0 … y1 gleichmäßig.
 */
function schraube(cx: number, cz: number, r0: number, r1: number, a0: number, a1: number, count: number, y0: number, y1: number): number[][] {
  const out: number[][] = [];
  for (let i = 0; i < count; i++) {
    const k = i / (count - 1);
    const a = ((a0 + (a1 - a0) * k) * Math.PI) / 180;
    const r = r0 + (r1 - r0) * k;
    out.push([+(cx + Math.cos(a) * r).toFixed(2), +(cz + Math.sin(a) * r).toFixed(2), +(y0 + (y1 - y0) * k).toFixed(2)]);
  }
  return out;
}

/** Das Zelt: Mitte und Halbachsen des ovalen Grundrisses (Meter), Höhe der Seitenwand und der Kuppel. */
export const ZELT = { x: 0, z: 0, a: 150, b: 110, wall: 20, top: 58 };
/** Die Steilwand auf dem Zirkusplatz: Mitte, Halbmesser der Bahn unten und oben. */
export const STEILWAND = { x: -118, z: 178, r0: 22, r1: 29 };
/** Mündung der Kanone (Lage und Höhe der Fahrbahn dort) und ihre Schussrichtung (Grad, 0 = +x, 90 = +z). */
export const KANONE = { x: -88, z: 60, y: 16, dir: -38 };
/** Hauptmanege unter dem Seil und Ostmanege (Gabelung b): Mitte und Halbmesser der Piste. */
export const MANEGE = { x: 2, z: -12, r: 14 };
export const OSTMANEGE = { x: 62, z: 44, r: 15 };
/** Höhen: Seil (und Mastpodest), Fangnetz darunter, Abgangspodest. */
export const SEIL_Y = 12;
export const NETZ_TIEFE = 7;
export const ABGANG_Y = 3.5;

const M = [KANONE.x, KANONE.z, KANONE.y];
const D = KANONE.dir;
const WAND = schraube(STEILWAND.x, STEILWAND.z, STEILWAND.r0, STEILWAND.r1, 90, 540, 11, 1, 16);

// Stützpunkte, an denen die Teile beginnen.
const W0 = 4; // Steilwand unten
const W1 = W0 + WAND.length - 1; // oben
const K = W1 + 4; // Mündung der Kanone

export const ZIRKUS: TrackDef = {
  id: 'zirkus',
  name: 'Zirkuskuppel',
  theme: 'zirkus',
  blurb: 'Nachts im Riesenzelt: die Steilwand hinauf, mit der Kanone quer durch die Kuppel, über das Hochseil hoch über der Manege – mit Fangnetz darunter –, über den Orchestergraben und mitten durch den Paradezug.',
  twist: 'Die Kanone schwenkt im Takt: Wer im richtigen Moment hineinfährt, landet auf dem Mastpodest, sonst im Netz. Das Hochseil hat kein Geländer, aber ein Fangnetz – mit perfektem Timing federt man zurück hinauf. Trampoline über dem Orchestergraben und vor dem Paradezug.',
  grade: 3,
  surface: 'asphalt',
  points: [
    // 0–3: Zirkusplatz, Start nach Westen
    [80, 212, 0.5],
    [40, 212, 0.5],
    [0, 210, 0.5],
    [-40, 206, 0.5],
    // 4–14: Steilwand, rechts herum hinauf
    ...WAND,
    // 15–17: Hochsteg durch die Zeltwand, Kanonenpodest
    [-150, 140, 16],
    [-130, 105, 16],
    entlang(M, D + 180, 18, 16),
    // 18: Mündung der Kanone; dahinter die Lücke mit dem Fangnetz
    M,
    entlang(M, D, 28, SEIL_Y),
    entlang(M, D, 58, SEIL_Y),
    // 21: Mastpodest; 22–26: Hochseil
    entlang(M, D, 78, SEIL_Y),
    entlang(M, D, 92, SEIL_Y),
    entlang(M, D, 122, SEIL_Y),
    entlang(M, D, 152, SEIL_Y),
    entlang(M, D, 172, SEIL_Y),
    entlang(M, D, 178, SEIL_Y),
    // 27–28: über der Lücke des Absprungs (dort hängt das Netz eben); 29–30: Abgangspodest
    entlang(M, D, 182.5, SEIL_Y - NETZ_TIEFE),
    entlang(M, D, 187, SEIL_Y - NETZ_TIEFE - 0.6),
    entlang(M, D, 192, ABGANG_Y),
    entlang(M, D, 206, ABGANG_Y),
    // 31–33: Rang-Abfahrt an der Nordostseite
    [100, -84, 2.5],
    [126, -60, 1.5],
    [140, -24, 0.5],
    // 34–36: Ostseite nach Süden (Gabelung a: Orchestergraben)
    [140, 16, 0.5],
    [128, 52, 0.5],
    [100, 76, 0.5],
    // 37–39: Ringgang außen um die Ostmanege (Gabelung b)
    [60, 84, 0.5],
    [20, 70, 0.5],
    [-15, 52, 0.5],
    // 40–41: durch den Artisteneingang hinaus
    [-30, 80, 0.5],
    [-20, 120, 0.5],
    // 42–46: um die Wagenburg zurück zum Start
    [15, 150, 0.5],
    [70, 165, 0.5],
    [120, 170, 0.5],
    [140, 195, 0.5],
    [120, 215, 0.5],
  ],
  roadHalf: 6.4,
  shoulder: 1.6,
  startAt: 0,
  laps: 3,
  bank: 1.2,
  fallDepth: 9,
  landmarkAt: K + 3,
  // Steilwand, Hochsteg, Kanonenpodest, Mastpodest, Seil und Abgangspodest stehen frei über dem Boden.
  decks: [[W0 + 0.3, 32.5]],
  widths: [
    // Steilwand: etwas schmaler, kaum Seitenstreifen
    [W0 + 0.2, W1, 6, 0.6],
    // Hochsteg und Ladetrichter der Kanone
    [W1 + 0.3, K - 0.9, 5.2, 0.6],
    [K - 0.9, K, 3.6, 0.4],
    // Mastpodest (breit), Hochseil (schmal), Abgangspodest (breit: dort landet auch, wer im Netz war)
    [K + 2.4, K + 3.86, 9.5, 0.5],
    [K + 3.95, K + 8, 2.4, 0.3],
    [K + 10.2, K + 12.6, 11, 0.6],
  ],
  // Das Seil: ohne Geländer
  open: [[K + 3.95, K + 8, 0]],
  banks: [
    // Steilwand: rechts herum, gut 38° nach innen geneigt
    [W0 + 0.4, W1 - 0.2, -0.8],
    // eben: Kanonenpodest, Mastpodest, Seil, Abgangspodest
    [K - 2, K + 13, 0],
  ],
  surfaces: [
    // Steilwand, Hochsteg, Mastpodest, Seil, Abgangspodest: Holz
    [W0, K + 13, 'wood'],
    // in der Kuppel: Bohlen des Ringgangs
    [K + 15, 40.6, 'wood'],
  ],
  // Lücke hinter der Mündung (über sie schießt die Kanone) und Absprung vom Seil
  ramps: [
    { at: K, length: 1, height: 0, gap: 66 },
    { at: K + 8, length: 1, height: 0, gap: 10 },
  ],
  trampolines: [
    // Netz hinter der Kanone: zwei Felder über die ganze Breite, nur mit dem kurzen Schuss erreicht
    { at: K + 1.05, length: 17.1, halfWidth: 10, power: 0.8, rise: 3, aim: false, skin: 'zirkus-netz' },
    { at: K + 1.62, length: 20.3, halfWidth: 10, power: 0.8, rise: 3, aim: false, skin: 'zirkus-netz' },
    // Fangnetz unter dem Hochseil (links, rechts), 7 m tiefer – in der Lücke des Absprungs auf derselben Höhe weiter
    { at: K + 3.95, length: 86.5, lat: -7.5, halfWidth: 4.35, up: -NETZ_TIEFE, power: 0.7, rise: 9, push: -1.5, aim: false, skin: 'zirkus-netz' },
    { at: K + 3.95, length: 86.5, lat: 7.5, halfWidth: 4.35, up: -NETZ_TIEFE, power: 0.7, rise: 9, push: -1.5, aim: false, skin: 'zirkus-netz' },
    { at: K + 9, length: 6.5, lat: -7.5, halfWidth: 4.35, power: 0.7, rise: 9, push: -1.5, aim: false, skin: 'zirkus-netz' },
    { at: K + 9, length: 6.5, lat: 7.5, halfWidth: 4.35, power: 0.7, rise: 9, push: -1.5, aim: false, skin: 'zirkus-netz' },
  ],
  cannon: {
    at: K,
    muzzle: 2.2,
    load: 4,
    phase: 0,
    aims: [
      // mitten auf das Mastpodest
      { at: K + 3.2, lat: 0, time: 2.6, hold: 1.6 },
      // links ins Netz
      { at: K + 1.35, lat: -5, time: 1.4, hold: 0.9 },
      // mitten aufs Podest
      { at: K + 3.2, lat: 0, time: 2.6, hold: 1.6 },
      // rechts ins Netz (weiter hinten)
      { at: K + 1.9, lat: 5, time: 1.7, hold: 0.9 },
    ],
  },
  pads: [
    { at: 0.4, lat: 0 },
    { at: K + 5.6, lat: 0, halfWidth: 0 },
    { at: 42.5, lat: 0 },
  ],
  boxRows: [1.3, W1 + 1.6, K + 12.5, 43.5],
  tunnels: [[40.45, 41]],
};
