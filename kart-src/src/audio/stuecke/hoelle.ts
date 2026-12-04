// Rennstück für die Abfahrt der Hölle. Eigenkomposition im Datenformat von songs.ts
// (Schreibweise im Kopf jener Datei); songs.ts trägt es unter 'hoelle' ein.
import type { SongDef } from '../songs';

/**
 * Abfahrt der Hölle: 146 BPM, gerade, in d-Moll mit harmonischem Leitton (A-Dur als Dominante). Klangbild: schneidende
 * Leitstimme (schmaler Puls, leicht doppelt), harter Achtelbass (Sägezahn, stark gezupft), kurze Orgelschläge, Toms.
 * A: Die Bergfahrt – ein Riff, das im Moll-Dreiklang hinaufsteigt und über Bb und C zur Dominante drängt:
 * Dm – Bb – C – A7 – Dm – Gm – A7 – Dm.
 * B: Die Abfahrt – Läufe, die Takt für Takt eine Stufe tiefer stürzen, darunter ein Bass, der in Ganztönen hinabsteigt:
 * Dm – C – Bb – A – Dm – C – Bb – A7.
 * C: Die Finsternis – halbes Tempo im Gefühl, lange Töne über F-Dur, bevor es wieder hinabgeht:
 * F – C – Dm – Bb – F – C – Gm – A7.
 * Abfolge A B A C.
 */
export const HOELLE_STUECK: SongDef = {
  bpm: 146,
  swing: 0,
  race: true,
  level: 1,
  lead: { wave: 'pulse25', cutoff: 2300, gain: 0.1, detune: 8, vibrato: 12, send: 0.3, gate: 0.82 },
  bass: { wave: 'sawtooth', cutoff: 820, pluck: 760, q: 2.4, gain: 0.44, gate: 0.55 },
  comp: { wave: 'square', cutoff: 1500, gain: 0.05, gate: 0.36, send: 0.24, low: 57, pan: -0.15 },
  drums: { kick: 0.82, snare: 0.36, hat: 0.07, perc: 'tom', percGain: 0.13 },
  order: 'ABAC',
  sections: {
    A: {
      bars: 8,
      melody: `d5:2 f5:2 a5:2 d6:4 c6:2 a5:2 f5:2
             | bb5:3 a5:1 g5:2 f5:2 d5:4 f5:4
             | e5:2 g5:2 c6:3 bb5:1 a5:2 g5:2 e5:2 c5:2
             | c#5:2 e5:2 a5:2 c#6:4 a5:2 g5:2 e5:2
             | f5:2 a5:2 d6:2 f5:2 a5:2 d6:2 e6:4
             | d6:3 c6:1 bb5:2 g5:2 bb5:2 d6:2 g5:4
             | e6:2 c#6:2 a5:2 g5:2 e5:2 c#5:2 e5:2 g5:2
             | f5:4 d5:2 a4:2 d5:6 -:2`,
      bass: `d2:2 d2:2 a2:2 d2:2 d2:2 a2:2 d2:2 c2:2
           | bb1:2 bb1:2 f2:2 bb1:2 bb1:2 f2:2 bb1:2 f2:2
           | c2:2 c2:2 g2:2 c2:2 c2:2 g2:2 c2:2 g2:2
           | a1:2 a1:2 e2:2 a1:2 a1:2 e2:2 c#2:2 e2:2
           | d2:2 d2:2 a2:2 d2:2 d2:2 a2:2 d2:2 f2:2
           | g2:2 g2:2 d2:2 g2:2 g2:2 d2:2 g2:2 bb2:2
           | a1:2 a1:2 e2:2 a1:2 c#2:2 e2:2 g2:2 e2:2
           | d2:2 d2:2 a1:2 d2:2 d2:4 a1:2 c#2:2`,
      chords: 'Dm | Bb | C | A7 | Dm | Gm | A7 | Dm',
      comp: 'x..x...x..x..x..',
      kick: 'x..x..x.x...x...|x..x..x.x..x.x..',
      snare: '....x.......x...|....x.......x.gg',
      hat: 'x.x.x.x.x.x.x.x.',
      perc: '................|................|................|............xxxx',
    },
    B: {
      bars: 8,
      melody: `a5:1 g5:1 f5:1 e5:1 d5:2 a5:2 d6:2 a5:2 f5:2 d5:2
             | g5:1 f5:1 e5:1 d5:1 c5:2 g5:2 c6:2 g5:2 e5:2 c5:2
             | f5:1 e5:1 d5:1 c5:1 bb4:2 f5:2 bb5:2 f5:2 d5:2 bb4:2
             | e5:2 a5:2 c#6:2 e6:2 c#6:2 a5:2 e5:2 c#5:2
             | d6:4 a5:2 f5:2 d6:4 e6:4
             | e6:4 c6:2 g5:2 e6:4 d6:4
             | d6:2 bb5:2 f5:2 d5:2 f5:2 bb5:2 d6:2 f5:2
             | e6:2 -:2 c#6:2 -:2 a5:8`,
      bass: `d2:2 d2:2 d2:2 d2:2 d2:2 d2:2 d2:2 d2:2
           | c2:2 c2:2 c2:2 c2:2 c2:2 c2:2 c2:2 c2:2
           | bb1:2 bb1:2 bb1:2 bb1:2 bb1:2 bb1:2 bb1:2 bb1:2
           | a1:2 a1:2 a1:2 a1:2 a1:2 a1:2 a1:2 a1:2
           | d2:2 d2:2 d2:2 d2:2 d2:2 d2:2 d2:2 d2:2
           | c2:2 c2:2 c2:2 c2:2 c2:2 c2:2 c2:2 c2:2
           | bb1:2 bb1:2 bb1:2 bb1:2 bb1:2 bb1:2 bb1:2 bb1:2
           | a1:2 a1:2 a1:2 a1:2 a1:2 c#2:2 e2:2 g2:2`,
      chords: 'Dm | C | Bb | A | Dm | C | Bb | A7',
      comp: 'x.x.x.x.x.x.x.x.',
      kick: 'x...x...x...x...',
      snare: '....x.......x...|....x.......x...|....x.......x...|....x...x...x.x.|....x.......x...|....x.......x...|..x...x...x...x.|gggggggggggggggg',
      hat: 'x.xxx.xxx.xxx.xx',
      perc: '................|................|................|................|................|................|................|x.x.x.x.xxxxxxxx',
    },
    C: {
      bars: 8,
      melody: `a5:6 c6:2 f5:8
             | g5:6 e5:2 c5:8
             | d5:4 f5:4 a5:4 d6:4
             | d6:6 c6:2 bb5:8
             | a5:4 c6:4 a5:8
             | g5:4 c6:4 e5:8
             | d5:4 g5:4 bb5:6 a5:2
             | a5:8 c#6:4 e6:4`,
      bass: `f2:8 c2:8
           | c2:8 g2:8
           | d2:8 a1:8
           | bb1:8 f2:8
           | f2:8 c2:8
           | c2:8 e2:8
           | g2:8 d2:8
           | a1:8 a1:4 c#2:4`,
      chords: 'F | C | Dm | Bb | F | C | Gm | A7',
      comp: 'o.......o.......|o.......o.......|o.......o.......|o.......o.......|o.......o.......|o.......o.......|o.......o.......|x.x.x.x.X.X.X.X.',
      kick: 'x.........x.....',
      snare: '........x.......|........x.......|........x.......|........x.......|........x.......|........x.......|........x.......|....x...x.x.gggg',
      hat: 'x...x...x...x...',
      perc: '................|................|................|............x.x.',
    },
  },
};
