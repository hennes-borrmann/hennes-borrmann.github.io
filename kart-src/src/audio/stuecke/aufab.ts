// Rennstück für Auf und ab. Eigenkomposition im Datenformat von songs.ts
// (Schreibweise im Kopf jener Datei); songs.ts trägt es unter 'aufab' ein.
import type { SongDef } from '../songs';

/**
 * Auf und ab: 146 BPM, gerade, in F-Dur – ein Sommertag mit offenem Verdeck. Leitstimme ein heller Rechteckton, Bass im
 * Wechselschritt Grundton–Quinte, die Begleitung klopft auf die Zwischenzeiten, Klatscher auf zwei und vier.
 * A: Wellen – jede Phrase läuft im Dreiklang hinauf, steht kurz oben und rollt wieder hinunter: F – C – Dm – B – F – C –
 * B C – F.
 * B: Kuppen – ein schneller Anlauf, dann ein langer, hoher Ton: die Luft über der Kuppe. B – F – Gm – C – B – F – C – C7.
 * C: Der Schacht – nach d-Moll, die Linie schraubt sich Stufe um Stufe hinab, der Bass in halben Noten; am Ende ein
 * Wirbel auf dem A-Dur-Akkord: die Kanone. Dm – C – B – A – Dm – C – B – A7.
 * Abfolge A B A C.
 */
export const AUFAB_STUECK: SongDef = {
  bpm: 146,
  swing: 0,
  race: true,
  level: 1,
  lead: { wave: 'square', cutoff: 2400, gain: 0.11, detune: 9, vibrato: 7, send: 0.26, gate: 0.82 },
  bass: { wave: 'triangle', cutoff: 760, pluck: 560, q: 1.4, gain: 0.5, gate: 0.6 },
  comp: { wave: 'pulse12', cutoff: 1800, gain: 0.075, gate: 0.38, send: 0.18, low: 55, pan: 0.22 },
  drums: { kick: 0.66, snare: 0.28, hat: 0.065, perc: 'clap', percGain: 0.09 },
  order: 'ABAC',
  sections: {
    A: {
      bars: 8,
      melody: `c5:2 f5:2 a5:2 c6:4 a5:2 f5:2 c5:2
             | e5:2 g5:2 c6:2 e6:4 c6:2 g5:2 e5:2
             | d5:2 f5:2 a5:2 d6:4 a5:2 f5:2 d5:2
             | d5:2 f5:2 bb5:2 d6:6 -:4
             | f5:2 a5:2 c6:2 f5:2 a5:2 c6:2 e6:4
             | d6:2 c6:2 a5:2 g5:2 e5:2 g5:2 c6:4
             | bb5:2 a5:2 g5:2 f5:2 e5:2 g5:2 c6:4
             | a5:4 f5:2 c5:2 f5:6 -:2`,
      bass: `f2:4 c2:4 f2:4 c2:4
           | c2:4 g2:4 c2:4 g2:4
           | d2:4 a1:4 d2:4 a1:4
           | bb1:4 f2:4 bb1:4 f2:4
           | f2:4 c2:4 f2:4 a1:4
           | c2:4 g2:4 e2:4 c2:4
           | bb1:4 f2:4 c2:4 g2:4
           | f2:4 c2:4 f2:8`,
      chords: 'F | C | Dm | Bb | F | C | Bb C | F',
      comp: '..x...x...x...x.',
      kick: 'x.......x.......',
      snare: '....x.......x...|....x.......x...|....x.......x...|....x.......x.g.',
      hat: 'x.x.x.x.x.x.x.x.',
      perc: '....x.......x...',
    },
    B: {
      bars: 8,
      melody: `d5:1 f5:1 bb5:2 d6:8 c6:2 bb5:2
             | c5:1 f5:1 a5:2 c6:8 a5:2 f5:2
             | d5:1 g5:1 bb5:2 d6:6 c6:2 bb5:2 g5:2
             | e5:2 g5:2 c6:2 e6:6 -:4
             | d6:2 bb5:2 f5:2 d5:2 f5:2 bb5:2 d6:4
             | c6:2 a5:2 f5:2 c5:2 f5:2 a5:2 c6:4
             | e6:4 d6:2 c6:2 bb5:2 a5:2 g5:4
             | e5:2 g5:2 bb5:2 c6:10`,
      bass: `bb1:4 f2:4 bb1:4 f2:4
           | f2:4 c2:4 f2:4 c2:4
           | g2:4 d2:4 g2:4 d2:4
           | c2:4 g2:4 c2:4 e2:4
           | bb1:4 f2:4 bb1:4 d2:4
           | f2:4 c2:4 a1:4 c2:4
           | c2:4 g2:4 c2:4 g2:4
           | c2:2 c2:2 e2:2 g2:2 c2:2 e2:2 g2:4`,
      chords: 'Bb | F | Gm | C | Bb | F | C | C7',
      comp: '..x...X...x...X.',
      kick: 'x.......x.......|x.......x.......|x.......x.......|x.......x...x...',
      snare: '....x.......x...|....x.......x...|....x.......x...|....x...x.x.gggg',
      hat: 'x.x.x.x.x.x.x.x.|x.x.x.x.x.x.x.o.',
      perc: '....x.......x...|....x.......x.x.',
    },
    C: {
      bars: 8,
      melody: `a5:2 g5:2 f5:2 e5:2 d5:4 f5:4
             | g5:2 f5:2 e5:2 d5:2 c5:4 e5:4
             | f5:2 e5:2 d5:2 c5:2 d5:8
             | c#5:4 e5:4 a5:8
             | d6:2 c6:2 a5:2 f5:2 d5:4 a5:4
             | c6:2 bb5:2 g5:2 e5:2 c5:4 g5:4
             | bb5:2 a5:2 f5:2 d5:2 f5:2 a5:2 d6:4
             | a5:2 a5:2 c#6:2 c#6:2 e6:8`,
      bass: `d2:8 a1:8
           | c2:8 g2:8
           | bb1:8 f2:8
           | a1:8 e2:8
           | d2:4 d2:4 a1:4 a1:4
           | c2:4 c2:4 g2:4 g2:4
           | bb1:4 bb1:4 f2:4 f2:4
           | a1:2 a1:2 a1:2 a1:2 c#2:2 c#2:2 e2:4`,
      chords: 'Dm | C | Bb | A | Dm | C | Bb | A7',
      comp: '0.1.2.1.0.1.2.1.',
      kick: 'x.......x.......',
      snare: '........x.......|........x.......|........x.......|........x.......|....x.......x...|....x.......x...|....x.......x...|x.x.x.x.xxxxXXXX',
      hat: '..x...x...x...x.',
      perc: '................|................|................|............x.x.',
    },
  },
};
