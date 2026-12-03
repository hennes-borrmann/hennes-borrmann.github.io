// Rennstück für die Zirkuskuppel. Eigenkomposition im Datenformat von songs.ts
// (Schreibweise im Kopf jener Datei); songs.ts trägt es unter 'zirkus' ein.
import type { SongDef } from '../songs';

/**
 * Zirkuskuppel: ein Zirkusmarsch in F-Dur, 138 BPM, gerade. Klangbild einer kleinen Zirkuskapelle: Die Leitstimme ist
 * blechern (Sägezahn, leicht verstimmt doppelt – Trompete und Kornett), der Bass macht das „Hm“ der Tuba auf jedem
 * Viertel, die Begleitung das „Ta“ dazwischen (Rechteck, kurz angeschlagen), dazu Marschtrommel mit leisen Wirbeln und
 * Kesselpauken.
 * A: Einmarsch – die Melodie springt im Dreiklang hinauf, schlägt einen chromatischen Haken und landet auf dem Ton
 * darüber: F – C7 – F – C – F – B – C7 – F.
 * B: Die Clowns – d-Moll, gestolpert: kurze Töne mit Lücken, der Schlussakkord stolpert ins C7 zurück:
 * Dm – A7 – Dm – A7 – Gm – Dm – Gm – C7.
 * C: Trio in B-Dur – lange, gesungene Töne über gehaltenen Akkorden; dann der Trommelwirbel, und mit dem Tusch geht
 * es zurück in den Einmarsch: B – Gm – Es – F7 – B – Gm – C7 – C7. Abfolge A B A C.
 */
export const ZIRKUS_STUECK: SongDef = {
  bpm: 138,
  swing: 0,
  race: true,
  level: 1,
  lead: { wave: 'sawtooth', cutoff: 2300, gain: 0.13, detune: 9, vibrato: 11, send: 0.2, gate: 0.78 },
  bass: { wave: 'triangle', cutoff: 720, pluck: 520, q: 1.6, gain: 0.5, gate: 0.48 },
  comp: { wave: 'square', cutoff: 2100, gain: 0.075, gate: 0.32, send: 0.14, low: 58, pan: -0.15 },
  drums: { kick: 0.7, snare: 0.3, hat: 0.06, perc: 'tom', percGain: 0.14 },
  order: 'ABAC',
  sections: {
    A: {
      bars: 8,
      melody: `c5:2 f5:2 a5:2 c6:4 a5:2 f5:2 c5:2
             | bb5:2 a5:2 g5:2 e5:4 g5:2 bb5:2 g5:2
             | a5:2 g#5:1 a5:1 c6:4 a5:2 f5:2 a5:4
             | g5:4 e5:2 c5:2 g5:8
             | c5:2 f5:2 a5:2 c6:4 d6:2 c6:2 a5:2
             | bb5:2 d6:2 f6:4 d6:2 bb5:2 g5:4
             | e5:2 g5:2 c6:2 bb5:2 a5:2 g5:2 e5:2 g5:2
             | f5:4 a5:2 c6:2 f5:4 -:4`,
      bass: `f2:4 c3:4 f2:4 c3:4
           | c2:4 g2:4 c2:4 g2:4
           | f2:4 c3:4 f2:4 a2:4
           | c2:4 g2:4 e2:4 g2:4
           | f2:4 c3:4 f2:4 c3:4
           | bb1:4 f2:4 bb1:4 d2:4
           | c2:4 g2:4 bb2:4 e2:4
           | f2:4 c3:4 f2:2 e2:2 d2:2 c2:2`,
      chords: 'F | C7 | F | C | F | Bb | C7 | F',
      comp: '..x...x...x...x.',
      kick: 'x.......x.......',
      snare: '....x.......x...|....x.......x.gg',
      hat: 'x.x.x.x.x.x.x.x.',
      perc: '................|................|................|..............xx',
    },
    B: {
      bars: 8,
      melody: `d5:1 -:1 f5:1 -:1 a5:2 -:2 d6:2 c#6:2 d6:4
             | e6:2 -:2 c#6:2 a5:2 g5:2 e5:2 c#5:4
             | f5:1 -:1 a5:1 -:1 d6:2 -:2 f6:2 e6:2 d6:4
             | c#6:2 e6:2 a5:2 g5:2 f5:2 e5:2 a4:4
             | g5:2 bb5:2 d6:2 bb5:2 g5:2 d5:2 g5:4
             | f5:2 a5:2 d6:2 a5:2 f5:2 d5:2 f5:4
             | bb5:2 a5:2 g5:2 d5:2 g5:2 a5:2 bb5:4
             | c6:2 bb5:2 a5:2 g5:2 e5:2 c5:2 g5:2 bb5:2`,
      bass: `d2:4 a2:4 d2:4 a2:4
           | a1:4 e2:4 a1:4 e2:4
           | d2:4 a2:4 d2:4 f2:4
           | a1:4 e2:4 c#2:4 e2:4
           | g2:4 d2:4 g2:4 d2:4
           | d2:4 a2:4 d2:4 a2:4
           | g2:4 d2:4 bb1:4 d2:4
           | c2:4 g2:4 c3:2 bb2:2 a2:2 g2:2`,
      chords: 'Dm | A7 | Dm | A7 | Gm | Dm | Gm | C7',
      comp: '..x...x...x...x.|..x.....x.x.....',
      kick: 'x.....x...x.....',
      snare: '....x.......x..g',
      hat: 'x.xxx.x.x.xxx.x.',
      perc: 'x.....x.........|................',
    },
    C: {
      bars: 8,
      melody: `d5:6 f5:2 bb5:8
             | a5:4 bb5:4 g5:8
             | g5:6 bb5:2 eb6:8
             | d6:4 c6:4 a5:8
             | f5:6 bb5:2 d6:8
             | d6:4 c6:4 bb5:4 g5:4
             | c5:1 c5:1 c5:2 e5:2 g5:2 c6:4 bb5:4
             | c6:1 c6:1 c6:2 -:2 g5:1 g5:1 e6:6 -:2`,
      bass: `bb1:4 f2:4 bb1:4 f2:4
           | g2:4 d2:4 g2:4 d2:4
           | eb2:4 bb2:4 eb2:4 bb2:4
           | f2:4 c3:4 f2:4 a2:4
           | bb1:4 f2:4 bb1:4 d2:4
           | g2:4 d2:4 g2:4 bb2:4
           | c2:4 g2:4 c2:4 e2:4
           | c2:2 c2:2 c2:2 -:2 g2:2 g2:2 c3:2 -:2`,
      chords: 'Bb | Gm | Eb | F7 | Bb | Gm | C7 | C7',
      comp: 'o.......o.......|o.......o.......|o.......o.......|o.......o.......|o.......o.......|o.......o.......|X...X...X.X.X.X.|X.X.X...X.......',
      kick: 'x.......x.......|x.......x.......|x.......x.......|x.......x.......|x.......x.......|x.......x.......|x...x...x...x...|X.X.X...X.......',
      snare: '....x.......x...|....x.......x...|....x.......x...|....x.......x...|....x.......x...|....x.......x...|gggggggggggggggg|X.X.X...X.......',
      hat: 'x...x...x...x...',
      perc: '................|................|................|................|................|................|............xxxx|X...............',
    },
  },
};
