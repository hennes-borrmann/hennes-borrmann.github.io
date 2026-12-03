// 25 · Zirkuskuppel – ein riesiges Zirkuszelt bei Nacht, davor der Zirkusplatz mit den Wagen.
//
// Die Runde in sechs Teilen:
//   1. Zirkusplatz: Start nach Westen zwischen den Wagen, zur Steilwand.
//   2. Steilwand: ein hölzerner Trichter auf dem Platz; innen schraubt sich die Bahn an der Wand in gut einer Windung
//      15 m hinauf – eine echte Steilkurve (bis gut 38° geneigt), der Trichter wird nach oben weiter. Oben über den
//      Hochsteg durch die Zeltwand in die Kuppel.
//   3. Zirkuskanone (mechanics.ts: Cannon): Am Ende des Hochstegs fährt man in die Kanone und wird quer durch die Kuppel
//      geschossen. Das Rohr schwenkt im Takt zwischen drei Zielen – mitten auf das Mastpodest am Hauptmast (der
//      Volltreffer) oder links bzw. rechts ins große Netz davor, von dem man auf das Podest federt (das kostet gut eine
//      halbe Sekunde). Wohin der Schuss geht, entscheidet allein der Moment des Hineinfahrens (Lampen an den Zielen und am
//      Rohr zeigen es an, ein Trommelwirbel kündigt den Wechsel an).
//   4. Hochseil: vom Mastpodest auf einem schmalen Seilsteg ohne Geländer quer über die Hauptmanege. Darunter hängt das
//      Fangnetz (mechanics.ts: Trampoline.net), 7 m tiefer und waagerecht: Wer vom Seil fällt, stürzt nicht ab, sondern
//      federt – ohne Timing bleibt er im Netz (das bremst ein wenig, und das Netz zieht ihn zur Mitte), mit perfektem
//      Timing kommt er zurück aufs Seil. Am Ende springt man vom Seil auf das Abgangspodest; das Netz reicht bis dorthin.
//      Durchs Seil hindurch fängt das Netz nicht – es trägt nur, wo darüber keine Fahrbahn ist.
//   5. Rang-Abfahrt: hinunter in die Manege, an der Ostseite entlang – Gabelung (a) – und durch die Ostmanege – Gabelung (b).
//   6. Durch den Artisteneingang (ein kurzer Gang durch die Zeltwand) hinaus auf den Platz und um die Wagenburg zurück
//      zum Start.
//
// Zwei Abzweigungen mit echter Wahl (beide Wege dauern ähnlich lange):
//   a) Orchestergraben: schnurgerade über den Graben vor der Bühne, auf einer Kette von Sprungtüchern (Inseln), unten spielt
//      die Kapelle – oder außen im Bogen an der Zeltwand entlang (etwas länger, aber ohne Risiko).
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
export const ZELT = { x: 0, z: 0, a: 180, b: 135, wall: 20, top: 58 };
/** Die Steilwand auf dem Zirkusplatz: Mitte, Halbmesser der Bahn unten und oben. */
export const STEILWAND = { x: -118, z: 178, r0: 22, r1: 29 };
/** Mündung der Kanone (Lage und Höhe der Fahrbahn dort) und ihre Schussrichtung (Grad, 0 = +x, 90 = +z). */
export const KANONE = { x: -88, z: 60, y: 16, dir: -38 };
/** Hauptmanege unter dem Seil und Ostmanege (Gabelung b): Mitte und Halbmesser der Piste. */
export const MANEGE = { x: 2, z: -12, r: 14 };
export const OSTMANEGE = { x: 44, z: 60, r: 15 };
/** Höhen: Seil (und Mastpodest), Fangnetz darunter, Abgangspodest. */
export const SEIL_Y = 12;
export const NETZ_TIEFE = 7;
export const ABGANG_Y = 3.5;
/** Länge des Fangnetzes (m): vom Ende des Geländers am Mastpodest bis zum Abgangspodest. */
const NETZ_LAENGE = 88;

/**
 * Orchestergraben (Gabelung a, Stützpunkt-Einheiten der Abzweigung): Beginn und Länge der Lücke (m), Beginn und Länge (m)
 * der drei Sprungtücher (das erste 1 m hinter der Kante – sonst fiele, wer langsam ankommt, schon vor ihm hinunter –,
 * dazwischen 2 m Luft). Die Abzweigung läuft dort schnurgerade – in der Luft lenkt niemand um, eine Kurve über dem Graben
 * wäre eine Falle.
 */
export const GRABEN = { at: 1.29, gap: 50, tuecher: [1.425, 2.183, 2.91], laengen: [15, 14, 14] };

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
    // 31–32: Rang-Abfahrt an der Nordostseite (Gabelung a: Orchestergraben)
    [116, -82, 2.5],
    [124, -58, 1.2],
    // 33–36: an der Ostwand entlang nach Süden, um die Bühne herum
    [142, -30, 0.5],
    [148, 4, 0.5],
    [137, 34, 0.5],
    [122, 58, 0.5],
    // 37–41: nach Westen; Gabelung b: der Ringgang macht einen Bogen an der Südwand, außen um die Ostmanege
    [100, 68, 0.5],
    [80, 64, 0.5],
    [56, 88, 0.5],
    [20, 90, 0.5],
    [-4, 70, 0.5],
    // 42–44: Kehre und durch den Artisteneingang hinaus
    [-26, 64, 0.5],
    [-34, 92, 0.5],
    [-20, 122, 0.5],
    // 45–49: um die Wagenburg zurück zum Start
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
    [K + 2.4, K + 3.75, 9.5, 0.5],
    [K + 3.75, K + 9.6, 2.4, 0.3],
    [K + 10.2, K + 12.6, 11, 0.6],
  ],
  // Das Seil: ohne Geländer
  open: [[K + 4.25, K + 8, 0]],
  banks: [
    // Steilwand: rechts herum, gut 38° nach innen geneigt
    [W0 + 0.4, W1 - 0.2, -0.8],
    // eben: Kanonenpodest, Mastpodest, Seil, Abgangspodest
    [K - 2, K + 13, 0],
    // eben an Gabelung b: Ringgang und Manegenweg liegen dort ineinander und müssen eine Ebene bilden
    [36.8, 38.5, 0],
  ],
  surfaces: [
    // Steilwand, Hochsteg, Mastpodest, Seil, Abgangspodest: Holz
    [W0, K + 13, 'wood'],
    // in der Kuppel: Bohlen des Ringgangs
    [K + 15, 43.6, 'wood'],
  ],
  // Lücke hinter der Mündung (über sie schießt die Kanone) und Absprung vom Seil
  ramps: [
    { at: K, length: 1, height: 0, gap: 66 },
    { at: K + 8, length: 1, height: 0, gap: 10 },
  ],
  trampolines: [
    // Netz hinter der Kanone: zwei Felder über die ganze Breite, nur mit dem kurzen Schuss erreicht. Es fängt Tempo ab:
    // Der Umweg übers Netz kostet gut eine halbe Sekunde gegenüber dem Volltreffer.
    { at: K + 1.05, length: 17.1, halfWidth: 10, power: 0.8, rise: 3, push: -3, aim: false, skin: 'zirkus-netz' },
    { at: K + 1.62, length: 20.3, halfWidth: 10, power: 0.8, rise: 3, push: -3, aim: false, skin: 'zirkus-netz' },
    // Fangnetz unter dem Hochseil, 7 m tiefer, über die Lücke des Absprungs hinweg bis zum Abgangspodest
    { at: K + 4.25, length: NETZ_LAENGE, halfWidth: 12, net: SEIL_Y - NETZ_TIEFE, power: 0.7, rise: 9, push: -1.5, skin: 'zirkus-netz' },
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
      // rechts ins Netz (weiter hinten, ein hoher, langsamer Bogen)
      { at: K + 1.9, lat: 5, time: 2.2, hold: 0.9 },
    ],
  },
  pads: [
    { at: 0.4, lat: 0 },
    { at: K + 5.6, lat: 0, halfWidth: 0 },
    { at: 45.5, lat: 0 },
  ],
  boxRows: [1.3, W1 + 1.6, K + 12.5, 46.5],
  // Artisteneingang: der Gang durch die Zeltwand
  tunnels: [[44.17, 44.62]],
  branches: [
    // a) Orchestergraben: innen an der Bühne vorbei und über den Graben davor – drei Sprungtücher, dazwischen je 2 m Luft.
    {
      from: 32,
      to: 35.8,
      points: [
        // flacher Winkel an der Gabelung: sonst ragte die äußere Bande der Abzweigung in die Hauptstrecke
        [128, -34, 1],
        [123, -14, 0.5],
        [123, 8, 0.5],
        [125, 28, 0.5],
      ],
      roadHalf: 5.2,
      shoulder: 0.6,
      surface: 'wood',
      ramps: [{ at: GRABEN.at, length: 1, height: 0, gap: GRABEN.gap }],
      trampolines: GRABEN.tuecher.map((at, i) => ({ at, length: GRABEN.laengen[i], lat: i % 2 === 0 ? -1 : 1, halfWidth: 3.5, rise: 2, skin: 'zirkus-tuch' })),
    },
    // b) Ostmanege: mitten durch die Sägespäne; quer pendeln zwei Paradewagen, ein Sprungtuch davor trägt über sie hinweg.
    {
      from: 37.5,
      to: 41.6,
      points: [
        [66, 62, 0.5],
        [44, 60, 0.5],
        [22, 62, 0.5],
      ],
      roadHalf: 6,
      shoulder: 0.8,
      surface: 'wood',
      surfaces: [[1.32, 2.68, 'sand']],
      trampolines: [{ at: 1.34, length: 6, power: 1.3, rise: 3, skin: 'zirkus-tuch' }],
      hazards: [
        { at: 1.9, amp: 6.6, period: 3.6, phase: 0 },
        { at: 2.12, amp: 6.6, period: 3.6, phase: Math.PI },
      ],
    },
  ],
};
