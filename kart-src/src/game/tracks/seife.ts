// 27 · Seifenwerk – eine bunte Seifensiederei an einem hellen Vormittag: Siedekessel aus Kupfer, Duftöl-Leitungen,
// Trockenregale voller Seifenstücke, überall Schaum und schillernde Blasen.
//
// Die Runde (gegen den Uhrzeigersinn, von oben gesehen):
//   1. Siedehof: Startgerade nach Osten zwischen den Kesseln, weite Kurve nach Norden.
//   2. Schaumgasse: In drei Reihen quellen Schaumberge aus Bodengittern, reihum (mechanics.ts PULSE_FOAM) – eine Spur ist
//      immer frei. Rechts vor der mittleren Reihe liegt ein schmaler Schwamm: Mit Timing fliegt man über den Schaumberg.
//   3. Großer Siedekessel (Gabelung 1): außen herum auf der breiten Straße mit einer Kistenreihe – oder links auf den
//      Kesselsteg, einen schmalen Gitterrost am Kesselrand ohne Geländer zur Kesselseite, mit zwei Boost-Feldern (wer
//      hineinfällt, wird neu aufgesetzt). Beide Wege sind etwa gleich schnell: Items gegen Schub und Risiko.
//   4. Ecke nach Westen: an ihrer Außenbande hängt ein Schwamm, der zurückfedert.
//   5. Blasenaufzug: Ein Düsenfeld über die ganze Breite – jede und jeder wird von einer Seifenblase eingeschlossen und
//      schwebt über das Laugenbecken zehn Meter hinauf auf die Galerie (blasen.ts). Lenken verschiebt die Blase: Wer durch
//      die zwei Pusteringe in der Bahn lenkt, wird schneller voran geblasen.
//   6. Trockenregal-Galerie: über die Lücke zwischen zwei Regaltürmen auf einer Kette aus vier Schwamm-Inseln.
//   7. Seifenbahn: eine geschwungene Rinne mit hohen Rändern und glattem Seifenfilm (Untergrund soap), fünf Steilkurven,
//      14 m hinunter – kaum Halt, aber bergab schießt es los.
//   8. Abfluss-Strudel: eine runde Wanne, deren Wasser spiralig zum Abfluss in der Mitte strömt (Bänder: längs mit, quer
//      nach innen; innen stärker). Außen herum ist sicher und lang, innen trägt die Strömung schneller – aber hinter der
//      Innenkante zieht der Strudel hinunter (Sturz). Abkürzung (Gabelung 2, 'risk'): geradeaus auf den Blasensteg, am
//      Ende in eine Blase und quer über den Strudel.
//   9. Packstraße: aus der Wanne hinauf und zurück auf den Siedehof.

import type { TrackDef } from '../track';

/** Abfluss-Strudel: Mitte, Halbmesser der Fahrbahnmitte, Höhe der Fahrbahn. */
export const WANNE = { x: -263, z: 74, r: 40, y: -4 };
/** Großer Siedekessel (Gabelung 1): Mitte, Halbmesser, Höhe des Rands (gut einen halben Meter unter dem Kesselsteg). */
export const KESSEL = { x: 15, z: -165.8, r: 13, rim: 5.6 };
/** Schaumberge: Takt (Sekunden). */
const SCHAUM = 4;

/** Drei Schaumberge quer über die Bahn bei at – reihum, so dass immer einer zusammengefallen ist (versatz in Sekunden). */
function schaumReihe(at: number, versatz: number): { at: number; lat: number; period: number; phase: number }[] {
  return [-4.4, 0, 4.4].map((lat, k) => ({ at, lat, period: SCHAUM, phase: versatz + (k * SCHAUM) / 3 }));
}

export const SEIFE: TrackDef = {
  id: 'seife',
  name: 'Seifenwerk',
  theme: 'seife',
  blurb: 'Bunte Seifensiederei: Schaumberge in der Gasse, in der Seifenblase hinauf auf die Galerie, über Schwamm-Inseln, die glatte Seifenbahn hinunter und um den Abfluss-Strudel.',
  twist: 'Seifenblasen tragen dich über Abgründe – lenken verschiebt sie, Pusteringe geben Schub. Schaumberge quellen im Takt, die Seifenbahn hat kaum Halt, und am Strudel zieht der Abfluss. Abkürzung: in der Blase quer über den Strudel.',
  grade: 3,
  surface: 'concrete',
  points: [
    [-170, 180, 2], // 0 start
    [-142.0, 180.0, 2.0],
    [-114.0, 180.0, 2.0],
    [-86.0, 180.0, 2.0],
    [-58.0, 180.0, 2.0],
    [-30.0, 180.0, 2.0], // 5 Startgerade
    [-17.8, 178.6, 2.0],
    [-6.1, 174.6, 2.0],
    [4.3, 168.0, 2.0],
    [13.0, 159.3, 2.0],
    [19.6, 148.9, 2.0], // 10
    [23.6, 137.2, 2.0],
    [25.0, 125.0, 2.0], // 12 Ecke Süd-Ost
    [25.0, 95.3, 2.0],
    [25.0, 65.6, 2.0], // 14 Schaumgasse
    [25.5, 53.4, 2.0], // 15
    [27.0, 41.3, 2.0],
    [29.5, 29.3, 2.0],
    [31.9, 17.4, 2.0],
    [33.4, 5.2, 2.0],
    [33.9, -7.0, 2.0], // 20
    [33.4, -19.2, 2.0],
    [31.9, -31.3, 2.0],
    [29.5, -43.3, 2.0],
    [27.0, -55.2, 2.0],
    [25.5, -67.3, 2.0], // 25
    [25.0, -79.6, 2.0],
    [25.0, -104.6, 2.0], // 27 vor dem Kessel
    [26.7, -116.0, 2.0],
    [31.6, -126.5, 2.0],
    [39.3, -135.2, 2.0], // 30 Kessel rechts
    [48.2, -145.8, 2.0],
    [53.0, -158.9, 2.0],
    [53.0, -172.8, 2.0],
    [48.2, -185.8, 2.0],
    [39.3, -196.5, 2.0], // 35 Kessel
    [31.6, -205.1, 2.0],
    [26.7, -215.6, 2.0],
    [25.0, -227.1, 2.0], // 38 Kessel Ende
    [25.0, -241.1, 2.0],
    [22.6, -253.4, 2.0], // 40
    [15.6, -263.7, 2.0],
    [5.2, -270.7, 2.0],
    [-7.0, -273.1, 2.0], // 43 Ecke Nord-Ost
    [-27.0, -273.1, 2.0], // 44 vor den Düsen
    [-33.0, -273.1, 2.0], // 45 Düsen
    [-59.0, -273.1, 7.0],
    [-85.0, -273.1, 12.0], // 47 Laugenbecken
    [-107.5, -273.1, 12.0],
    [-130.0, -273.1, 12.0], // 49 Galerie
    [-166.0, -273.1, 12.0], // 50
    [-202.0, -273.1, 12.0], // 51 Kette
    [-215.0, -273.1, 12.0],
    [-226.5, -270.8, 11.75],
    [-236.2, -264.3, 11.5],
    [-242.7, -254.6, 11.25], // 55
    [-245.0, -243.1, 11.0], // 56 Ecke Nord-West
    [-246.7, -231.6, 10.33],
    [-251.6, -221.1, 9.67],
    [-259.3, -212.5, 9.0], // 59 Seifenbahn
    [-268.2, -201.8, 8.4], // 60
    [-273.0, -188.8, 7.8],
    [-273.0, -174.9, 7.2],
    [-268.2, -161.8, 6.6],
    [-259.3, -151.2, 6.0],
    [-250.4, -140.6, 5.4], // 65
    [-245.6, -127.5, 4.8],
    [-245.6, -113.6, 4.2],
    [-250.4, -100.6, 3.6],
    [-259.3, -89.9, 3.0],
    [-268.2, -79.3, 2.4], // 70
    [-273.0, -66.2, 1.8],
    [-273.0, -52.3, 1.2],
    [-268.2, -39.3, 0.6],
    [-259.3, -28.6, 0.0],
    [-251.6, -20.0, -0.67], // 75
    [-246.7, -9.5, -1.33],
    [-245.0, 2.0, -2.0],
    [-245.0, 16.0, -3.0], // 78 vor der Wanne
    [-247.4, 25.0, -3.33],
    [-254.0, 31.6, -3.67], // 80
    [-263.0, 34.0, -4.0], // 81 Wanne
    [-275.4, 36.0, -4.0],
    [-286.5, 41.7, -4.0],
    [-295.4, 50.5, -4.0],
    [-301.0, 61.7, -4.0], // 85
    [-303.0, 74.0, -4.0],
    [-301.0, 86.4, -4.0],
    [-295.4, 97.5, -4.0],
    [-286.5, 106.4, -4.0],
    [-275.4, 112.1, -4.0], // 90
    [-263.0, 114.0, -4.0],
    [-254.0, 116.4, -4.0],
    [-247.4, 123.0, -4.0],
    [-245.0, 132.0, -4.0], // 94 Wanne Ende
    [-245.0, 150.0, -3.0], // 95
    [-242.7, 161.5, -1.75],
    [-236.2, 171.2, -0.5],
    [-226.5, 177.7, 0.75],
    [-215.0, 180.0, 2.0], // 99 Packstraße
  ],
  roadHalf: 6.5,
  shoulder: 1.2,
  startAt: 0,
  laps: 3,
  bank: 1.2,
  fallDepth: 6,
  landmarkAt: 32,
  // Galerie und oberer Teil der Seifenbahn stehen auf Gerüsten.
  decks: [[46.9, 66]],
  widths: [
    // Schaumgasse: breit genug für drei Spuren
    [14, 26.5, 7.6, 1.0],
    // Ecke nach Westen: schmaler Seitenstreifen vor dem Schwamm an der Bande
    [39.4, 42.6, 6.5, 0.8],
    // Seifenbahn: eine Rinne
    [57.0, 77.6, 6.0, 0.3],
    // Wanne: breiter Rand
    [80.0, 93.0, 8.2, 0.5],
  ],
  banks: [
    // Ecke auf der Galerie und die fünf Steilkurven der Seifenbahn (links +, rechts −)
    [52.3, 55.8, 0.3],
    [56.3, 58.7, -0.46],
    [59.3, 63.7, 0.48],
    [64.3, 68.7, -0.48],
    [69.3, 73.7, 0.48],
    [74.3, 76.7, -0.42],
    // flach an Gabelungen, Düsen, Kette und in der Wanne
    [26.4, 28.6, 0],
    [37.2, 39.4, 0],
    [43.4, 51.6, 0],
    [77.4, 99, 0],
  ],
  surfaces: [
    // Galerie zwischen den Trockenregalen: Holzbohlen
    [47, 56.2, 'wood'],
    // Seifenbahn
    [56.2, 77.6, 'soap'],
    // Wanne: nasse Kacheln
    [78.4, 94.6, 'tiles'],
  ],
  // Abfluss-Strudel: Hinter der Innenkante (links) zieht der Abfluss hinunter.
  open: [[81.3, 90.7, -1]],
  // Die Strömung in der Wanne: längs mit, quer zur Mitte – innen stärker.
  belts: [
    { from: 81.2, to: 90.8, lat0: 2, lat1: 9, along: 1, across: -0.6 },
    { from: 81.2, to: 90.8, lat0: -9, lat1: -3.6, along: 5, across: -2.1 },
    { from: 81.2, to: 90.8, lat0: -3.6, lat1: 2, along: 2.8, across: -1.2 },
  ],
  // Schaumgasse: drei Reihen
  foams: [...schaumReihe(14.46, 0), ...schaumReihe(18.2, 1.1), ...schaumReihe(21.9, 2.3)],
  ramps: [
    // Laugenbecken unter dem Blasenaufzug
    { at: 45.0, length: 1, height: 0, gap: 50 },
    // Lücke zwischen den Regaltürmen
    { at: 49.0, length: 1, height: 0, gap: 72 },
  ],
  // Blasenaufzug: Düsenfeld über die ganze Breite, über das Laugenbecken auf die Galerie (zwei Pusteringe)
  blasen: [{ at: 44.0, length: 6, to: 47.1, time: 2.6, up: 2.2, rings: [{ at: 45.5, lat: -2.2 }, { at: 46.55, lat: 2.2 }] }],
  trampolines: [
    // Schaumgasse: schmaler Schwamm rechts vor der mittleren Reihe – mit Timing über den Schaumberg
    { at: 16.61, length: 5, lat: 4.4, halfWidth: 1.7, power: 1.25, skin: 'schwamm' },
    // Ecke nach Westen: Schwamm an der Außenbande
    { at: 40.4, length: 14, wall: 1, tilt: 30, skin: 'schwamm' },
    // Kette über die Lücke zwischen den Regaltürmen
    { at: 49.083, length: 15, halfWidth: 3.5, lat: -1.5, rise: 2, skin: 'schwamm' },
    { at: 49.583, length: 15, halfWidth: 3.5, lat: 1.5, rise: 2, skin: 'schwamm' },
    { at: 50.083, length: 15, halfWidth: 3.5, lat: -1.5, rise: 2, skin: 'schwamm' },
    { at: 50.583, length: 15, halfWidth: 3.5, lat: 1.5, rise: 2, skin: 'schwamm' },
  ],
  pads: [{ at: 95.6, lat: 0 }],
  // (Kistenreihe am Kessel nur außen herum: Der Kesselsteg hat dafür zwei Boost-Felder.)
  boxRows: [2.4, 32.5, 51.6, 66.5, 97.6],
  branches: [
    // Gabelung 1: Kesselsteg – links am Rand des Großen Siedekessels, schmaler Gitterrost ohne Geländer zur Kesselseite.
    {
      from: 26.6,
      to: 38.7,
      points: [
        [23.3, -116.0, 3.36],
        [18.4, -126.5, 4.73],
        [10.7, -135.2, 6.09],
        [1.8, -145.8, 7],
        [-3.0, -158.9, 7],
        [-3.0, -172.8, 7],
        [1.8, -185.8, 7],
        [10.7, -196.5, 6.09],
        [18.4, -205.1, 4.73],
        [23.3, -215.6, 3.36],
      ],
      roadHalf: 4.0,
      shoulder: 0.4,
      surface: 'metal',
      decks: [[1.5, 9.5]],
      open: [[3, 8, 1]],
      pads: [{ at: 2.6, lat: 0 }, { at: 6.4, lat: 0 }],
    },
    // Gabelung 2 (Abkürzung mit Risiko): Blasensteg – geradeaus auf einen schmalen Steg in die Wanne, am Ende ein
    // Düsenfeld, in der Blase quer über den Strudel. Wer vom Steg rutscht oder in der Blase getroffen wird, fällt hinein.
    {
      from: 77.3,
      to: 94.7,
      shortcut: 'risk',
      points: [
        [-245, 30, -2.5],
        [-245, 44, -2.5],
        [-245, 64, 2],
        [-245, 84, 2],
        [-245, 104, -2.5],
        [-245, 118, -3.5],
      ],
      roadHalf: 3.4,
      shoulder: 0.4,
      surface: 'wood',
      decks: [[0.8, 5.8]],
      open: [[0.9, 2.0, 0], [5.0, 5.6, 0]],
      ramps: [{ at: 2.0, length: 1, height: 0, gap: 59 }],
      blasen: [{ at: 1.57, length: 6, to: 5.25, time: 2.65, up: 3, rings: [{ at: 3.5, lat: 3 }] }],
    },
  ],
};
