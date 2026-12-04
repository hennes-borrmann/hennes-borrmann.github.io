// Rennstück für den Lindner Weg. Eigenkomposition im Datenformat von songs.ts
// (Schreibweise im Kopf jener Datei); songs.ts trägt es unter 'lindner' ein.
import type { SongDef } from '../songs';

/**
 * Lindner Weg: 138 BPM, gerade, in D-Dur – eine flotte Landpartie im Polkaschritt. Klangbild einer kleinen Dorfkapelle:
 * Ziehharmonika als Leitstimme (schmaler Puls, zwei leicht gegeneinander verstimmte Stimmen), Bass im Wechselschritt
 * Grundton–Quinte, die Begleitung schlägt auf die Zwischenzeiten (Hm-ta).
 * A: Feldweg – eine Melodie, die im Dreiklang hinaufläuft und auf der Quinte ausruht: D – G – A – D – D – G – A7 – D.
 * B: Mühlenkamm – Auftakte in Sechzehnteln, eine Stufe heller in G: G – D – Em – A – G – D – A7 – D.
 * C: Über den Fluss – halbes Tempo im Gefühl, lange Töne über gebrochenen Akkorden in h-Moll: Hm – G – D – A – Hm – G –
 * Em – A.
 * Abfolge A B A C.
 */
export const LINDNER_STUECK: SongDef = {
  bpm: 138,
  swing: 0,
  race: true,
  level: 1,
  lead: { wave: 'pulse25', cutoff: 2300, gain: 0.12, detune: 14, vibrato: 6, send: 0.24, gate: 0.82 },
  bass: { wave: 'triangle', cutoff: 700, pluck: 520, q: 1.4, gain: 0.5, gate: 0.55 },
  comp: { wave: 'pulse12', cutoff: 1700, gain: 0.07, gate: 0.35, send: 0.18, low: 55, pan: -0.2 },
  drums: { kick: 0.66, snare: 0.28, hat: 0.06, perc: 'shaker', percGain: 0.08 },
  order: 'ABAC',
  sections: {
    A: {
      bars: 8,
      melody: `a5:2 f#5:2 a5:2 d6:2 c#6:2 b5:2 a5:4
             | b5:2 g5:2 b5:2 d6:2 b5:2 a5:2 g5:4
             | e5:2 a5:2 c#6:2 e6:2 c#6:2 b5:2 a5:4
             | f#5:2 a5:2 d5:2 f#5:2 a5:6 -:2
             | d6:2 c#6:2 b5:2 a5:2 f#5:2 a5:2 d6:4
             | e6:2 d6:2 b5:2 g5:2 b5:2 d6:2 g5:4
             | a5:2 c#6:2 e6:2 g5:2 f#5:2 e5:2 c#5:4
             | d5:4 f#5:2 a5:2 d6:6 -:2`,
      bass: `d2:4 a1:4 d2:4 a1:4
           | g2:4 d2:4 g2:4 d2:4
           | a1:4 e2:4 a1:4 e2:4
           | d2:4 a1:4 d2:4 f#2:4
           | d2:4 a1:4 d2:4 a1:4
           | g2:4 d2:4 g2:4 b1:4
           | a1:4 e2:4 a1:4 c#2:4
           | d2:4 a1:4 d2:8`,
      chords: 'D | G | A | D | D | G | A7 | D',
      comp: '..x...x...x...x.',
      kick: 'x.......x.......',
      snare: '....x.......x...|....x.......x...|....x.......x...|....x.......x.g.',
      hat: 'x.x.x.x.x.x.x.x.',
      perc: '..x...x...x...x.',
    },
    B: {
      bars: 8,
      melody: `g5:1 a5:1 b5:2 d6:2 b5:2 g5:2 b5:2 d6:4
             | f#5:1 g5:1 a5:2 d6:2 a5:2 f#5:2 a5:2 d6:4
             | e5:1 f#5:1 g5:2 b5:2 g5:2 e6:4 d6:2 b5:2
             | a5:2 b5:2 c#6:2 d6:2 e6:4 c#6:4
             | d6:2 b5:2 g5:2 b5:2 d6:2 g5:2 b5:4
             | a5:2 f#5:2 d5:2 f#5:2 a5:2 d6:2 f#5:4
             | e5:2 g5:2 c#6:2 e6:2 d6:2 c#6:2 a5:4
             | d6:4 a5:2 f#5:2 d5:4 -:4`,
      bass: `g2:4 d2:4 g2:4 d2:4
           | d2:4 a1:4 d2:4 a1:4
           | e2:4 b1:4 e2:4 b1:4
           | a1:4 e2:4 a1:4 c#2:4
           | g2:4 d2:4 g2:4 d2:4
           | d2:4 a1:4 d2:4 a1:4
           | a1:4 e2:4 g2:4 e2:4
           | d2:4 a1:4 d2:8`,
      chords: 'G | D | Em | A | G | D | A7 | D',
      comp: '..x...X...x...X.',
      kick: 'x.......x.......|x.......x.......|x.......x.......|x.......x...x...',
      snare: '....x.......x...|....x.......x...|....x.......x...|....x...x.x.gggg',
      hat: 'x.x.x.x.x.x.x.x.',
      perc: 'x.x.x.x.x.x.x.x.',
    },
    C: {
      bars: 8,
      melody: `f#5:6 d5:2 b4:8
             | d5:6 b4:2 g5:8
             | a5:8 f#5:4 d5:4
             | e5:8 c#5:4 e5:4
             | d6:6 c#6:2 b5:8
             | b5:6 a5:2 g5:8
             | g5:4 b5:4 e6:6 d6:2
             | c#6:8 e5:4 a5:4`,
      bass: `b1:8 f#2:8
           | g2:8 d2:8
           | d2:8 a1:8
           | a1:8 e2:8
           | b1:8 f#2:8
           | g2:8 d2:8
           | e2:8 b1:8
           | a1:8 a1:4 c#2:4`,
      chords: 'Bm | G | D | A | Bm | G | Em | A',
      comp: '0.1.2.1.0.1.2.1.',
      kick: 'x...............',
      snare: '........x.......',
      hat: '..x...x...x...x.',
      perc: '................|................|................|............x.x.',
    },
  },
};
