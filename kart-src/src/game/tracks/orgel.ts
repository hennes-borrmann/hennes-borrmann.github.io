// 26 · Orgelwerk – im Inneren einer haushohen Orgel, an einem Konzertabend.
//
// Die ganze Strecke spielt im Takt (TAKT: 144 Schläge je Minute, ein Takt = vier Schläge = 1⅔ s). Alles, was sich hier
// bewegt, folgt allein der Rennzeit – auf jedem Bildschirm gleich, unabhängig vom Ton: Registerzug und Pfeifen im
// Windschacht, das Ein- und Ausatmen der Pfeifen. Die Klänge der Mechanik spielen als Effekte im Augenblick des Ereignisses.
// Die Runde in sieben Teilen:
//   1. Empore: Start auf den Holzbohlen der Orgelempore, am Spieltisch vorbei nach Osten.
//   2. Tastenbrücke: Die Fahrbahn ist ein Manual aus riesigen Tasten – fünf Tasten nebeneinander, eine Reihe nach der
//      anderen (TASTEN). Wer über eine Taste fährt, drückt sie hinunter, und sie klingt (je Taste ein Ton, je Kart). Auf der
//      Ideallinie durch die S-Kurven ergibt sich das Thema des Orgelstücks; wer anders fährt, spielt eine eigene Begleitung.
//   3. Paukenkehre: eine enge Kehre hinunter, außen an der Bande hängen Pauken (Trampoline an der Bande) – wer zu weit
//      hinausträgt, wird zurückgeworfen; perfekt getimt mit Schub.
//   4. Pfeifenwald: Slalom zwischen den Füßen der großen Pfeifen; rechts am Rand liegt eine schmale Pauke – wer sie
//      ansteuert und perfekt timt, bekommt Schub.
//   5. Registerzug: Gabelung (a). Außen herum steigt die Hauptstraße in einem weiten Bogen um den Pfeifenstock zur Galerie
//      hinauf. Geradeaus geht es über den Windschacht – nur wenn der Registerzug gezogen ist: Dann strömt der Wind in die
//      Pfeifen im Schacht, sie blasen und tragen die Karts auf einem Luftpolster über den Schacht auf die höhere Galerie.
//   6. Galerie: hoch an der Pfeifenfront entlang, dann in der großen Steilkurve um die 32-Fuß-Pfeife hinunter.
//   7. Orchestergraben: geradeaus über die Paukenkette (drei Pauken als Inseln über dem Graben) – oder an Gabelung (b)
//      außen um den Graben herum auf festem Boden. Durch die Windlade (Tunnel unter den Pfeifenstöcken) zurück zur Empore.
//
// Eine echte Abkürzung mit Preis:
//   a) Windschacht ('window'): Der Registerzug an der Mündung fährt im Takt heraus und hinein – gezogen ist der Weg offen
//      (sechs Schläge von sechzehn: die ersten anderthalb Takte jeder Viertaktgruppe des Orgelstücks), und dann blasen die
//      Pfeifen im Schacht lange genug, dass hinüberkommt, wer bei grünen Lampen mit Schwung einfährt (wer langsam und spät
//      kommt, riskiert den Sturz). Ohne Wind fiele man in den Schacht. Die Mündung ist lang (die Abzweigung löst sich in
//      weitem Bogen); darum sperrt der Registerzug nur die Einfahrt (entryOnly): Wer beim Einfahren des Registers schon
//      hinter der Bandenlinie der Hauptstrecke ist, fährt weiter; wer es noch nicht ist, bleibt auf der Hauptstrecke, an
//      der durchlaufenden Bande entlang – niemand sitzt in der Mündung fest. Gelb blinken die Lampen, wenn es dafür zu
//      spät ist.
// Der Weg außen um den Orchestergraben (b) ist keine Abkürzung: etwa so schnell wie die Paukenkette ohne Timing – mit
// perfektem Timing ist die Kette etwas schneller.

import type { TrackDef } from '../track';

/** Der Takt der Strecke: Schläge je Minute, Ticks je Schlag und je Takt (vier Schläge). Alles folgt der Rennzeit. */
export const TAKT = { bpm: 144, beat: 25, bar: 100 };

/** Sekunden aus Schlägen. */
const schlag = (n: number): number => (n * TAKT.beat) / 60;

/**
 * Registerzug und Windschacht: Der Zyklus dauert vier Takte (16 Schläge). Gezogen (Mündung offen) ist der Register auf
 * den Schlägen 0 … open, der Wind bläst im Schacht von Schlag 0 bis blow, und die Pfeifen holen breath Schläge vorher
 * hörbar Luft.
 */
export const REGISTER = { beats: 16, open: 6, blow: 11, breath: 2 };

/**
 * Tastenbrücke: von from bis to (Stützpunkt-Einheiten der Hauptstrecke) Tastenreihen von row Metern, je lanes Tasten
 * nebeneinander (gleich breit über die ganze Fahrbahn).
 */
export const TASTEN = { from: 3.35, to: 10.1, row: 13, lanes: 5 };

/**
 * Stützpunkte eines Bogens um (cx, cz) mit Halbmesser r: Winkel a0 … a1 in Grad (0 = Norden, also −z; 90 = Osten),
 * steigend = im Uhrzeigersinn (Rechtskurve), fallend = links herum; Höhe gleichmäßig von y0 nach y1, je Stützpunkt step Grad.
 */
function bogen(cx: number, cz: number, r: number, a0: number, a1: number, y0: number, y1: number, step = 30): number[][] {
  const out: number[][] = [];
  const n = Math.max(1, Math.round(Math.abs(a1 - a0) / step));
  for (let k = 0; k <= n; k++) {
    const a = ((a0 + ((a1 - a0) * k) / n) * Math.PI) / 180;
    out.push([+(cx + r * Math.sin(a)).toFixed(2), +(cz - r * Math.cos(a)).toFixed(2), +(y0 + ((y1 - y0) * k) / n).toFixed(2)]);
  }
  return out;
}

/** Die 32-Fuß-Pfeife, um die sich die Steilkurve windet: Mitte und Halbmesser der Fahrbahn. */
export const GROSSE_PFEIFE = { x: -245, z: -15, r: 42 };
/** Paukenkehre: Mitte und Halbmesser. */
export const PAUKENKEHRE = { x: 214, z: 64, r: 24 };

const KEHRE = bogen(PAUKENKEHRE.x, PAUKENKEHRE.z, PAUKENKEHRE.r, 90, -60, 7, 4);
const SCHLEIFE = bogen(GROSSE_PFEIFE.x, GROSSE_PFEIFE.z, GROSSE_PFEIFE.r, 180, 450, 11, 3.5);

export const ORGEL: TrackDef = {
  id: 'orgel',
  name: 'Orgelwerk',
  theme: 'orgel',
  blurb: 'Im Inneren einer haushohen Orgel: über die Tastenbrücke, die unter den Karts klingt, durch die Paukenkehre und den Pfeifenwald, im Wind der Pfeifen über den Windschacht, an der Pfeifenfront entlang und über die Paukenkette.',
  twist: 'Alles spielt im Takt: Die Tasten klingen unter jedem Kart, auf der Ideallinie das Thema. Der Registerzug öffnet im Takt den Weg über den Windschacht, wo die Pfeifen die Karts auf einem Luftpolster tragen. Pauken federn wie Trampoline.',
  grade: 3,
  surface: 'wood',
  points: [
    // 0–2: Empore, Start nach Osten am Spieltisch vorbei
    [-140, 160, 4],
    [-100, 160, 4],
    [-62, 156, 4.5],
    // 3–10: Tastenbrücke, in S-Kurven hinauf über die Halle
    [-25, 146, 6.5],
    [12, 128, 9.5],
    [50, 120, 12],
    [88, 130, 13],
    [125, 148, 13],
    [163, 150, 13],
    [198, 134, 12.5],
    [222, 108, 11],
    // 11–17: Abfahrt vom Manual, Paukenkehre links herum
    [236, 80, 8.5],
    ...KEHRE,
    // 18–23: Pfeifenwald nach Westen
    [165, 64, 3],
    [135, 54, 2.5],
    [105, 66, 2.2],
    [75, 56, 2],
    [45, 66, 2],
    [15, 58, 2],
    // 24–30: Gabelung (a) bei 23,95; der Bogen um den Pfeifenstock hinauf zur Galerie
    [-12, 52, 2.2],
    [-38, 30, 3.2],
    [-55, -10, 5],
    [-72, -50, 7],
    [-105, -75, 9],
    [-145, -72, 10.5],
    [-172, -45, 11],
    // 31–32: Galerie an der Pfeifenfront, über die eigene Strecke (bei 32,9 mündet der Windschacht von links)
    [-192, -10, 11],
    [-212, 18, 11],
    // 33–42: Steilkurve rechts herum um die 32-Fuß-Pfeife (drei Viertel), hinunter
    ...SCHLEIFE,
    // 43–47: Orchestergraben, geradeaus über die Paukenkette (Gabelung b bei 43,3: außen herum)
    [-201, 22, 3],
    [-202, 52, 2.5],
    [-203, 82, 2.5],
    [-204, 112, 2.5],
    [-200, 136, 2.8],
    // 48–49: durch die Windlade zurück zur Empore
    [-190, 152, 3.2],
    [-168, 160, 3.8],
  ],
  roadHalf: 7,
  shoulder: 1.4,
  startAt: 0,
  laps: 3,
  bank: 1.2,
  fallDepth: 6,
  landmarkAt: 36,
  // Tastenbrücke, Galerie und Steilkurve stehen frei in der Halle (Stützen und Pfeifenstöcke zeichnet die Kulisse).
  decks: [
    [3, 11.6],
    [25, 42.4],
  ],
  tunnels: [[47.7, 49.3]],
  surfaces: [[TASTEN.from - 0.1, TASTEN.to + 0.1, 'marble']],
  widths: [
    // Paukenkehre: ohne Seitenstreifen vor den Pauken an der Bande
    [12.4, 16.6, 7, 0.4],
  ],
  banks: [
    // Steilkurve rechts herum um die 32-Fuß-Pfeife, gut 26° nach innen geneigt
    [33.3, 41.7, -0.5],
    // flach an Gabelungen und Einmündungen
    [23.7, 25, 0],
    [32, 33.1, 0],
    [43, 43.8, 0],
    [47.1, 47.9, 0],
  ],
  // Orchestergraben: hinter der Kante 57 m ohne Boden – darin drei Pauken als Inseln (die Paukenkette).
  ramps: [{ at: 44.1, length: 1, height: 0, gap: 57 }],
  trampolines: [
    // Paukenkehre: zwei Pauken außen an der Bande
    { at: 13.1, length: 12, wall: 1, tilt: 25, skin: 'pauke' },
    { at: 14.7, length: 12, wall: 1, tilt: 25, skin: 'pauke' },
    // Pfeifenwald: eine schmale Pauke rechts am Rand
    { at: 20.2, length: 6, lat: 4.2, halfWidth: 1.8, skin: 'pauke' },
    // Paukenkette über den Orchestergraben: drei Inseln, je 3 m Luft dazwischen, leicht versetzt. Die erste beginnt 1 m
    // hinter der Kante (17 m lang) – sonst fiele, wer langsam ankommt, schon vor ihr hinunter.
    { at: 44.167, length: 17, halfWidth: 3.5, lat: -1.5, rise: 2, skin: 'pauke' },
    { at: 44.833, length: 15, halfWidth: 3.5, lat: 1.5, rise: 2, skin: 'pauke' },
    { at: 45.433, length: 15, halfWidth: 3.5, lat: -1.5, rise: 2, skin: 'pauke' },
  ],
  pads: [{ at: 0.3, lat: 0 }],
  boxRows: [0.7, 18.5, 33.1, 42.7],
  branches: [
    // a) Windschacht: geradeaus über den Schacht – nur, wenn der Registerzug gezogen ist. Drüben im Bogen um den
    // Pfeifenstock herum und neben der Galerie her; er mündet flach von links kurz vor der Steilkurve.
    {
      from: 23.95,
      to: 32.9,
      shortcut: 'window',
      points: [
        [-36, 49, 3.4],
        [-56, 42, 5],
        [-71, 36, 8.5],
        [-90, 27, 8.8],
        [-112, 15, 9.6],
        [-127, -1, 10.4],
        [-141, -16, 10.8],
        [-156, -24, 11],
        [-167, -21, 11],
        [-173, -6, 11],
        [-182, 9, 11],
        [-194, 22, 11],
        [-209, 27.5, 11],
      ],
      roadHalf: 5,
      shoulder: 0.6,
      decks: [[1.4, 13.9]],
      gates: [{ every: schlag(REGISTER.beats), closes: schlag(REGISTER.open), opens: schlag(REGISTER.beats), entryOnly: true }],
      // Der Schacht: hinter der Kante 14 m ohne Boden; drüben liegt die Galerie 3,5 m höher.
      ramps: [{ at: 2, length: 1, height: 0, gap: 14 }],
      // Die Pfeifen im Schacht: blasen vom Ziehen des Registers an elf Schläge lang, tragen bis 4,3 m über die Kante.
      pipes: [{ from: 1.65, to: 3.2, top: 5.9, carry: 16, period: schlag(REGISTER.beats), on: schlag(REGISTER.blow), warn: schlag(REGISTER.breath) }],
    },
    // b) Außen um den Orchestergraben herum – fester Boden statt der Paukenkette.
    {
      from: 43.05,
      to: 47.5,
      points: [
        [-219, 70, 2.4],
        [-221, 92, 2.2],
        [-216, 114, 2.5],
      ],
      roadHalf: 5.5,
      shoulder: 1,
      pads: [{ at: 1.2, lat: 0 }],
    },
  ],
};
