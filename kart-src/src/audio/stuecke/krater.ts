// Rennstück für den Kraterflug. Eigenkomposition im Datenformat von songs.ts
// (Schreibweise im Kopf jener Datei); songs.ts trägt es unter 'krater' ein.
import type { SongDef } from '../songs';

/**
 * Kraterflug: 140 BPM, gerade, in e-Moll mit einem Gleitflug in G-Dur. Klangbild einer kleinen Rockband: kantige
 * Leitstimme (Rechteck, leicht doppelt), treibender Achtelbass (Sägezahn, gezupft), Gitarrenschläge in der Begleitung.
 * A: Anfahrt – ein Riff, das im Dreiklang hinaufspringt und auf dem Grundton landet; am Ende H7 als Sprungbrett:
 * Em – C – D – Em – Am – C – D – H7.
 * B: Der Schlot – gleiche Achtelfiguren, die sich jeden Takt eine Stufe höher schieben; der Bass pumpt auf einem Ton,
 * die Trommel wirbelt in den Abschuss: C – D – Em – Em – C – D – H7 – H7.
 * C: Gleitflug – halbes Tempo im Gefühl, lange Töne über offenen Akkorden in G-Dur: G – D – Em – C – G – D – C – D.
 * Abfolge A B A C.
 */
export const KRATER_STUECK: SongDef = {
  bpm: 140,
  swing: 0,
  race: true,
  level: 1,
  lead: { wave: 'square', cutoff: 2500, gain: 0.11, detune: 6, vibrato: 9, send: 0.26, gate: 0.84 },
  bass: { wave: 'sawtooth', cutoff: 880, pluck: 640, q: 2, gain: 0.44, gate: 0.6 },
  comp: { wave: 'sawtooth', cutoff: 1800, gain: 0.06, gate: 0.42, send: 0.2, low: 55, pan: 0.15 },
  drums: { kick: 0.8, snare: 0.34, hat: 0.07, perc: 'tom', percGain: 0.12 },
  order: 'ABAC',
  sections: {
    A: {
      bars: 8,
      melody: `e5:2 g5:2 b5:3 a5:1 g5:2 e5:2 d5:2 e5:2
             | e5:2 c5:2 e5:2 g5:4 a5:2 g5:2 e5:2
             | d5:2 f#5:2 a5:3 g5:1 f#5:2 d5:2 a4:2 d5:2
             | e5:4 b5:4 g5:2 f#5:2 e5:4
             | a5:2 c6:2 e6:3 d6:1 c6:2 a5:2 e5:2 a5:2
             | g5:2 e5:2 c5:2 e5:2 g5:4 c6:4
             | d6:2 c6:2 b5:2 a5:2 f#5:2 d5:2 f#5:2 a5:2
             | b5:4 d#5:2 f#5:2 b5:6 -:2`,
      bass: `e2:2 e2:2 b2:2 e2:2 e2:2 b2:2 e2:2 b2:2
           | c2:2 c2:2 g2:2 c2:2 c2:2 g2:2 c2:2 g2:2
           | d2:2 d2:2 a2:2 d2:2 d2:2 a2:2 d2:2 a2:2
           | e2:2 e2:2 b2:2 e2:2 g2:2 f#2:2 e2:2 d2:2
           | a1:2 a1:2 e2:2 a1:2 a1:2 e2:2 a1:2 c2:2
           | c2:2 c2:2 g2:2 c2:2 c2:2 g2:2 c2:2 e2:2
           | d2:2 d2:2 a2:2 d2:2 d2:2 a2:2 f#2:2 a2:2
           | b1:2 b1:2 f#2:2 b1:2 b1:4 b1:2 d#2:2`,
      chords: 'Em | C | D | Em | Am | C | D | B7',
      comp: 'x..x..x.x..x..x.',
      kick: 'x...x...x...x...|x...x...x..x.x..',
      snare: '....x.......x...|....x.......x..g',
      hat: 'x.x.x.x.x.x.x.x.',
      perc: '................|................|................|..............xx',
    },
    B: {
      bars: 8,
      melody: `e5:1 g5:1 c6:2 e5:1 g5:1 c6:2 e5:1 g5:1 c6:2 b5:2 a5:2
             | f#5:1 a5:1 d6:2 f#5:1 a5:1 d6:2 f#5:1 a5:1 d6:2 c6:2 a5:2
             | g5:1 b5:1 e6:2 g5:1 b5:1 e6:2 d6:2 b5:2 g5:2 b5:2
             | e6:6 d6:2 b5:4 g5:4
             | e5:1 g5:1 c6:2 e5:1 g5:1 c6:2 e6:4 c6:4
             | f#5:1 a5:1 d6:2 f#5:1 a5:1 d6:2 e6:4 d6:4
             | d#6:2 b5:2 f#5:2 d#5:2 f#5:2 b5:2 d#6:4
             | e6:2 -:2 d#6:2 -:2 b5:8`,
      bass: `c2:2 c2:2 c2:2 c2:2 c2:2 c2:2 c2:2 c2:2
           | d2:2 d2:2 d2:2 d2:2 d2:2 d2:2 d2:2 d2:2
           | e2:2 e2:2 e2:2 e2:2 e2:2 e2:2 e2:2 e2:2
           | e2:2 e2:2 e2:2 e2:2 g2:2 g2:2 a2:2 a2:2
           | c2:2 c2:2 c2:2 c2:2 c2:2 c2:2 c2:2 c2:2
           | d2:2 d2:2 d2:2 d2:2 d2:2 d2:2 d2:2 d2:2
           | b1:2 b1:2 b1:2 b1:2 b1:2 b1:2 b1:2 b1:2
           | b1:2 b1:2 b1:2 b1:2 b1:2 c2:2 c#2:2 d#2:2`,
      chords: 'C | D | Em | Em | C | D | B7 | B7',
      comp: 'x.x.x.x.x.x.x.x.',
      kick: 'x...x...x...x...',
      snare: '....x.......x...|....x.......x...|....x.......x...|....x...x...x...|....x.......x...|....x.......x...|..x...x...x...x.|gggggggggggggggg',
      hat: 'x.x.x.x.x.x.x.x.',
      perc: '................|................|................|................|................|................|................|x...x...x.x.x.xx',
    },
    C: {
      bars: 8,
      melody: `d6:6 b5:2 g5:8
             | a5:6 f#5:2 d5:8
             | e5:4 g5:4 b5:4 e6:4
             | e6:6 d6:2 c6:8
             | b5:6 d6:2 g5:8
             | a5:4 d6:4 f#5:8
             | e5:4 g5:4 c6:6 b5:2
             | a5:8 b5:4 d6:4`,
      bass: `g2:8 d2:8
           | d2:8 a1:8
           | e2:8 b1:8
           | c2:8 g2:8
           | g2:8 d2:8
           | d2:8 f#2:8
           | c2:8 e2:8
           | d2:8 d2:4 f#2:4`,
      chords: 'G | D | Em | C | G | D | C | D',
      comp: 'o.......o.......|o.......o.......|o.......o.......|o.......o.......|o.......o.......|o.......o.......|o.......o.......|x.x.x.x.x.x.X.X.',
      kick: 'x.........x.....',
      snare: '........x.......|........x.......|........x.......|........x.......|........x.......|........x.......|........x.......|....x...x.x.gggg',
      hat: '..x...x...x...x.',
      perc: '................|................|................|..............x.',
    },
  },
};
