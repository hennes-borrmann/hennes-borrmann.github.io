// Rennstück für die Flipperhalle. Eigenkomposition im Datenformat von songs.ts
// (Schreibweise im Kopf jener Datei); songs.ts trägt es unter 'flipper' ein.
import type { SongDef } from '../songs';

/**
 * Flipperhalle: a-Moll mit Abstechern nach C-Dur, 146 BPM, gerade. Eine Spielhalle bei Nacht, mittendrin ein
 * riesiger Flipper – bunt, laut, ein bisschen albern. Klangbild eines Spielautomaten: Die Leitstimme ist eine
 * schmale Pulswelle (12,5 %), zwei Stimmen leicht verstimmt, mit schnellem Vibrato auf langen Tönen; die Begleitung
 * perlt in Arpeggien (Rechteckpuls 25 %) wie die Lauflichter, der Bass (Rechteck, kräftig gezupft) springt in Oktaven,
 * das Blech-Schlagwerk klingelt wie die Glocke des Automaten.
 * A: das Spielfeld – ein hüpfendes Motiv mit doppeltem Anschlag (a-aa-e-a) und einem Sprung in die Höhe, über
 * Am – F – C – G – Am – F – Dm – E; der Bass treibt in Achtel-Oktaven, die Bassdrum geht gerade.
 * B: Multiball – Stop-and-go: kurze Töne mit Lücken, wie Kugeln, die zwischen Pilzbumpern hin- und herspringen,
 * jeweils zweimal derselbe Sprung, dann die Antwort; C – G – Am – Em – F – C – Dm – E; der Bass stampft in Vierteln,
 * die Begleitung schlägt nur einzelne Akkorde.
 * A noch einmal, dann C: die Bonusrunde – Sechzehntel-Dreiklänge rasen auf und ab wie die Zählwerke beim Punkte-
 * zählen, der Bass hüpft in punktierten Figuren; F – G – Em – Am – Dm – G – C – E, das E zieht zurück zum Anfang.
 * Abfolge A B A C.
 */
export const FLIPPER_STUECK: SongDef = {
  bpm: 146,
  swing: 0,
  race: true,
  level: 1,
  lead: { wave: 'pulse12', cutoff: 3000, gain: 0.13, detune: 6, vibrato: 12, send: 0.2, gate: 0.8 },
  bass: { wave: 'square', cutoff: 500, pluck: 900, q: 2.5, gain: 0.3, gate: 0.55 },
  comp: { wave: 'pulse25', cutoff: 3400, gain: 0.08, gate: 0.4, send: 0.28, low: 57, pan: -0.2 },
  drums: { kick: 0.7, snare: 0.28, hat: 0.06, perc: 'clank', percGain: 0.1 },
  order: 'ABAC',
  sections: {
    A: {
      bars: 8,
      melody: `a5:2 a5:1 a5:1 e5:2 a5:2 c6:3 b5:1 a5:2 e5:2
             | f5:2 a5:2 c6:2 f6:2 e6:4 c6:4
             | g5:2 g5:1 g5:1 e5:2 g5:2 c6:3 d6:1 e6:2 c6:2
             | d6:4 b5:2 g5:2 d5:4 g5:4
             | a5:2 a5:1 a5:1 e5:2 a5:2 c6:3 b5:1 a5:2 c6:2
             | f6:3 e6:1 d6:2 c6:2 a5:4 f5:4
             | d5:2 f5:2 a5:2 d6:2 c6:2 a5:2 f5:2 d5:2
             | e5:2 g#5:2 b5:2 e6:2 d6:4 b5:4`,
      bass: `a1 a2 a1 a2 a1 a2 g2 a2
           | f2 f3 f2 f3 f2 f3 e3 f3
           | c2 c3 c2 c3 c2 c3 b2 c3
           | g2 g3 g2 g3 d3 g2 b2 d3
           | a1 a2 a1 a2 e2 a2 c3 e3
           | f2 f3 f2 f3 c3 f2 a2 c3
           | d2 d3 d2 d3 a2 d3 f2 a2
           | e2 e3 e2 e3 b2 e3 g#2 b2`,
      chords: 'Am | F | C | G | Am | F | Dm | E',
      comp: 'X.0.1.2.x.3.2.1.',
      kick: 'x...x...x...x...|x...x...x..x.x..',
      snare: '....x.......x...|....x.......x.xx',
      hat: 'x.x.x.x.x.x.x.x.',
      perc: '..x.......x.....|..x.......x...x.',
    },
    B: {
      bars: 8,
      melody: `e6:1 -:1 c6:1 -:1 g5:2 -:2 e6:1 -:1 c6:1 -:1 g5:2 c6:2
             | d6:1 -:1 b5:1 -:1 g5:2 -:2 d6:1 -:1 b5:1 -:1 g5:2 b5:2
             | c6:1 -:1 a5:1 -:1 e5:2 -:2 c6:1 -:1 a5:1 -:1 e5:2 a5:2
             | b5:4 g5:2 e5:2 g5:2 b5:2 e6:4
             | a5:1 -:1 f5:1 -:1 c5:2 -:2 a5:1 -:1 f5:1 -:1 c6:2 a5:2
             | g5:1 -:1 e5:1 -:1 c5:2 -:2 g5:1 -:1 e5:1 -:1 c6:2 e6:2
             | f6:2 e6:2 d6:2 c6:2 a5:2 f5:2 d5:2 f5:2
             | e5:2 g#5:2 b5:2 d6:2 e6:6 -:2`,
      bass: `c2:4 c3:4 c2:4 g2:4
           | g2:4 d3:4 g2:4 b2:4
           | a1:4 a2:4 a1:4 e2:4
           | e2:4 b2:4 e2:4 g2:4
           | f2:2 f2:2 c3:2 f2:2 f2:2 f2:2 a2:2 c3:2
           | c2:2 c2:2 g2:2 c2:2 c2:2 c2:2 e2:2 g2:2
           | d2:2 d3:2 a2:2 d3:2 f2:2 a2:2 d3:2 a2:2
           | e2:2 e2:2 e2:2 e2:2 e3:4 e2:4`,
      chords: 'C | G | Am | Em | F | C | Dm | E',
      comp: 'X.....x.X.....x.',
      kick: 'x..x..x.x.......|x..x..x.x...x.x.',
      snare: '........x.......|........x...xxxx',
      hat: 'x.xox.xox.xox.xo',
      perc: 'x.....x.........',
    },
    C: {
      bars: 8,
      melody: `f5:1 a5:1 c6:1 f6:1 c6:1 a5:1 f5:1 a5:1 c6:2 a5:2 f5:4
             | g5:1 b5:1 d6:1 g5:1 b5:1 d6:1 g5:1 b5:1 d6:4 b5:4
             | e5:1 g5:1 b5:1 e6:1 b5:1 g5:1 e5:1 g5:1 b5:2 e6:2 d6:2 b5:2
             | c6:3 b5:1 a5:2 e5:2 a5:4 -:2 e5:2
             | d6:1 a5:1 f5:1 a5:1 d6:1 a5:1 f5:1 a5:1 f6:4 d6:4
             | d6:1 b5:1 g5:1 b5:1 d6:1 b5:1 g5:1 b5:1 f6:2 e6:2 d6:2 b5:2
             | c6:2 e6:2 g5:2 c6:2 e6:4 g5:2 c6:2
             | b5:2 g#5:2 e5:2 g#5:2 b5:2 e6:2 g#5:4`,
      bass: `f2:2 c3:1 f3:1 f2:2 c3:2 f2:2 c3:1 f3:1 a2:2 c3:2
           | g2:2 d3:1 g3:1 g2:2 d3:2 g2:2 d3:1 g3:1 b2:2 d3:2
           | e2:2 b2:1 e3:1 e2:2 b2:2 e2:2 b2:1 e3:1 g2:2 b2:2
           | a1:2 e2:1 a2:1 a1:2 e2:2 a1:2 e2:1 a2:1 c2:2 e2:2
           | d2:2 a2:1 d3:1 d2:2 a2:2 d2:2 a2:1 d3:1 f2:2 a2:2
           | g2:2 d3:1 g3:1 g2:2 d3:2 g2:2 d3:1 g3:1 b2:2 d3:2
           | c2:2 g2:1 c3:1 c2:2 g2:2 c2:2 g2:1 c3:1 e2:2 g2:2
           | e2:2 e2:2 b2:2 b2:2 g#2:2 g#2:2 e2:4`,
      chords: 'F | G | Em | Am | Dm | G | C | E',
      comp: '0.3.1.4.2.5.1.4.',
      kick: 'x...x...x...x...',
      snare: '....x.......x...|....x.......xxxx',
      hat: 'x.x.x.x.x.x.x.x.',
      perc: '..x...x...x...x.',
    },
  },
};
