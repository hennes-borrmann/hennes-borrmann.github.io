// Rennstück für die Donnerschanze. Eigenkomposition im Datenformat von songs.ts
// (Schreibweise im Kopf jener Datei); songs.ts trägt es unter 'schanze' ein.
import type { SongDef } from '../songs';

/**
 * Donnerschanze: 144 BPM, gerade, in e-Moll mit H-Dur als Dominante. Klangbild: helle, schmale Leitstimme mit Vibrato
 * (Eis und Flutlicht), gezupfter Sägezahnbass, Rechteck-Begleitung, Schellen (Shaker) wie Schlittenglöckchen.
 * A: Der Anlauf – ein Riff, das im Moll-Dreiklang hinaufsteigt und Takt für Takt höher ansetzt:
 * Em – C – G – D – Em – C – Am – B7.
 * B: Der Flug – lange, weite Töne, darunter ein ruhiger Bass in Vierteln, das Schlagzeug fast still:
 * C – G – D – Em – C – G – Am – B.
 * C: Das Gewitter – Sechzehntel-Läufe von oben herab über durchgehenden Achteln im Bass:
 * Em – Em – C – D – Em – Em – C – B7.
 * Abfolge A B A C.
 */
export const SCHANZE_STUECK: SongDef = {
  bpm: 144,
  swing: 0,
  race: true,
  level: 1,
  lead: { wave: 'pulse12', cutoff: 2600, gain: 0.1, detune: 6, vibrato: 14, send: 0.36, gate: 0.8 },
  bass: { wave: 'sawtooth', cutoff: 760, pluck: 700, q: 2.2, gain: 0.42, gate: 0.55 },
  comp: { wave: 'square', cutoff: 1700, gain: 0.05, gate: 0.34, send: 0.3, low: 57, pan: 0.15 },
  drums: { kick: 0.78, snare: 0.32, hat: 0.07, perc: 'shaker', percGain: 0.09 },
  order: 'ABAC',
  sections: {
    A: {
      bars: 8,
      melody: `e5:2 g5:2 b5:2 e6:4 d6:2 b5:2 g5:2
             | c6:3 b5:1 a5:2 g5:2 e5:4 g5:4
             | d5:2 g5:2 b5:3 a5:1 g5:2 d5:2 b4:2 d5:2
             | f#5:2 a5:2 d6:4 c6:2 a5:2 f#5:2 d5:2
             | e5:2 b5:2 e6:2 b5:2 g5:2 e5:2 b5:4
             | c6:2 e6:2 c6:2 g5:2 e5:2 g5:2 c6:4
             | a5:2 c6:2 e6:2 c6:2 a5:2 e5:2 a5:2 c6:2
             | b5:4 d#6:2 b5:2 f#5:6 -:2`,
      bass: `e2:2 e2:2 b1:2 e2:2 e2:2 b1:2 e2:2 g2:2
           | c2:2 c2:2 g2:2 c2:2 c2:2 g2:2 c2:2 e2:2
           | g2:2 g2:2 d2:2 g2:2 g2:2 d2:2 g2:2 b1:2
           | d2:2 d2:2 a1:2 d2:2 d2:2 a1:2 d2:2 f#2:2
           | e2:2 e2:2 b1:2 e2:2 e2:2 b1:2 e2:2 d2:2
           | c2:2 c2:2 g2:2 c2:2 c2:2 g2:2 c2:2 g2:2
           | a1:2 a1:2 e2:2 a1:2 a1:2 e2:2 a1:2 c2:2
           | b1:2 b1:2 f#2:2 b1:2 d#2:2 f#2:2 a2:2 f#2:2`,
      chords: 'Em | C | G | D | Em | C | Am | B7',
      comp: 'x..x..x...x..x..',
      kick: 'x...x...x...x...|x...x...x..xx...',
      snare: '....x.......x...|....x.......x.gg',
      hat: 'x.x.x.x.x.x.x.x.',
      perc: 'x.xxx.xxx.xxx.xx',
    },
    B: {
      bars: 8,
      melody: `g5:8 e6:8
             | d6:6 b5:2 g5:8
             | a5:6 d6:2 f#5:8
             | g5:4 b5:4 e6:8
             | e6:6 d6:2 c6:4 g5:4
             | b5:6 a5:2 g5:4 d5:4
             | c6:4 b5:2 a5:2 e5:4 a5:4
             | b5:8 d#6:4 f#5:4`,
      bass: `c2:4 g2:4 c2:4 e2:4
           | g2:4 d2:4 g2:4 b1:4
           | d2:4 a1:4 d2:4 f#2:4
           | e2:4 b1:4 e2:4 g2:4
           | c2:4 g2:4 c2:4 g2:4
           | g2:4 d2:4 b1:4 d2:4
           | a1:4 e2:4 a1:4 c2:4
           | b1:4 f#2:4 b1:4 a2:4`,
      chords: 'C | G | D | Em | C | G | Am | B',
      comp: 'o.......o.......',
      kick: 'x.......x.......',
      snare: '........x.......|........x.......|........x.......|........x...x.x.',
      hat: 'x...x...x...x...',
      perc: '................|................|................|............x.x.',
    },
    C: {
      bars: 8,
      melody: `e6:1 d6:1 b5:1 g5:1 e5:2 b5:2 e6:2 b5:2 g5:2 e5:2
             | e6:1 d6:1 b5:1 a5:1 g5:2 e5:2 g5:2 b5:2 e6:4
             | c6:1 b5:1 a5:1 g5:1 e5:2 g5:2 c6:2 e6:2 c6:4
             | d6:1 c6:1 a5:1 f#5:1 d5:2 f#5:2 a5:2 d6:2 c6:4
             | b5:2 e6:2 b5:2 g5:2 e5:2 g5:2 b5:2 e6:2
             | d6:2 b5:2 g5:2 e5:2 b4:4 e5:4
             | c6:2 e6:2 c6:2 a5:2 g5:2 e5:2 g5:2 c6:2
             | b5:2 -:2 d#6:2 -:2 f#5:2 a5:2 b5:4`,
      bass: `e2:2 e2:2 e2:2 e2:2 e2:2 e2:2 e2:2 e2:2
           | e2:2 e2:2 e2:2 e2:2 g2:2 g2:2 b1:2 b1:2
           | c2:2 c2:2 c2:2 c2:2 c2:2 c2:2 g2:2 g2:2
           | d2:2 d2:2 d2:2 d2:2 a1:2 a1:2 f#2:2 f#2:2
           | e2:2 e2:2 e2:2 e2:2 e2:2 e2:2 e2:2 e2:2
           | e2:2 e2:2 b1:2 b1:2 g2:2 g2:2 e2:2 e2:2
           | c2:2 c2:2 c2:2 c2:2 c2:2 c2:2 e2:2 e2:2
           | b1:2 b1:2 b1:2 b1:2 d#2:2 f#2:2 a2:2 b1:2`,
      chords: 'Em | Em | C | D | Em | Em | C | B7',
      comp: 'x.x.x.x.x.x.x.x.',
      kick: 'x..x..x.x..x..x.',
      snare: '....x.......x...|....x.......x...|....x.......x...|....x...x...x.x.',
      hat: 'x.xxx.xxx.xxx.xx',
      perc: '................|...........x.x.x',
    },
  },
};
