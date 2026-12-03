// Rennstück für das Seifenwerk. Eigenkomposition im Datenformat von songs.ts
// (Schreibweise im Kopf jener Datei); songs.ts trägt es unter 'seife' ein.
import type { SongDef } from '../songs';

/**
 * Seifenwerk: F-Dur mit einem Abstecher nach d-Moll, 126 BPM, leicht geschaukelt. Eine bunte Seifensiederei an einem
 * hellen Vormittag – leicht, sauber, ein bisschen albern, überall steigen Blasen. Klangbild: Die Leitstimme ist ein runder,
 * kurz angeschlagener Sinus mit viel Echo (wie Blasen, die aufsteigen und zerplatzen), die Begleitung tupft Arpeggien im
 * Dreieck, der Bass (Dreieck, gezupft) hüpft in Oktaven, dazu ein Shaker wie rieselndes Seifenpulver.
 * A: Blasen steigen – Dreiklänge hinauf mit kleinen Pausen dazwischen (die Blase löst sich), oben ein Bogen zurück:
 * F – Dm – B – C – F – Am – B C – F.
 * B: Schaum – lange, weiche Töne in d-Moll, die sich wie Schaum auftürmen und zusammensinken, der Bass in halben und
 * ganzen Noten, das Schlagzeug im halben Tempo; am Ende zieht A-Dur zurück, C führt nach F:
 * Dm – B – Gm – A – Dm – B – Gm C – C.
 * C: Blasen platzen – kurze Töne mit Lücken („plopp, plopp“), dann Läufe hinauf; der Bass treibt in Oktaven:
 * F – C – Dm – B – F – C – B – C. Abfolge A B A C.
 */
export const SEIFE_STUECK: SongDef = {
  bpm: 126,
  swing: 0.1,
  race: true,
  level: 1,
  lead: { wave: 'sine', cutoff: 3600, gain: 0.24, detune: 4, vibrato: 10, send: 0.38, gate: 0.58 },
  bass: { wave: 'triangle', cutoff: 820, pluck: 560, q: 1.6, gain: 0.44, gate: 0.6 },
  comp: { wave: 'triangle', cutoff: 3400, gain: 0.1, gate: 0.4, send: 0.28, low: 57, pan: -0.2 },
  drums: { kick: 0.62, snare: 0.22, hat: 0.06, perc: 'shaker', percGain: 0.1 },
  order: 'ABAC',
  sections: {
    A: {
      bars: 8,
      melody: `a4:1 c5:1 f5:2 a5:2 -:2 c6:2 bb5:2 a5:4
             | d5:2 f5:2 a5:2 -:2 d6:2 c6:2 a5:4
             | bb4:1 d5:1 f5:2 bb5:2 -:2 a5:2 bb5:2 d5:4
             | c5:2 e5:2 g5:2 c6:2 bb5:2 g5:2 e5:4
             | f5:2 -:1 f5:1 a5:2 c6:2 a5:2 f5:2 c5:4
             | e5:2 a5:2 c6:2 e6:2 d6:2 c6:2 a5:4
             | d5:2 f5:2 bb5:4 e5:2 g5:2 c6:4
             | a5:4 c6:2 a5:2 f5:8`,
      bass: `f2 f3 c3 f3 f2 f3 a2 c3
           | d2 d3 a2 d3 d2 d3 f2 a2
           | bb1 bb2 f2 bb2 bb1 bb2 d2 f2
           | c2 c3 g2 c3 c2 c3 e2 g2
           | f2 f3 c3 f3 f2 f3 a2 c3
           | a1 a2 e2 a2 a1 a2 c3 e2
           | bb1 bb2 f2 bb2 c2 c3 g2 e2
           | f2 f3 c3 a2 f2:4 c2:4`,
      chords: 'F | Dm | Bb | C | F | Am | Bb C | F',
      comp: '.0.1.2.1.0.1.2.3',
      kick: 'x.......x.......|x.......x...x...',
      snare: '....x.......x...',
      hat: '..x...x...x...x.',
      perc: '.x.x.x.x.x.x.x.x',
    },
    B: {
      bars: 8,
      melody: `a5:6 g5:2 f5:4 d5:4
             | f5:6 d5:2 bb4:8
             | d5:4 g5:4 bb5:6 a5:2
             | c#6:8 a5:4 e5:4
             | d6:6 c6:2 a5:4 f5:4
             | bb5:4 a5:4 g5:4 f5:4
             | g5:4 bb5:4 c6:4 e5:4
             | g5:8 -:4 c5:2 e5:2`,
      bass: `d2:8 a1:8
           | bb1:8 f2:8
           | g2:8 d2:8
           | a1:8 e2:8
           | d2:4 d3:4 a2:4 d2:4
           | bb1:4 bb2:4 f2:4 bb1:4
           | g2:8 c2:8
           | c2:2 c2:2 c3:2 c2:2 g2:2 c3:2 e2:2 g2:2`,
      chords: 'Dm | Bb | Gm | A | Dm | Bb | Gm C | C',
      comp: 'o.......o.......',
      kick: 'x...............|x.......x.......',
      snare: '........x.......',
      hat: 'x...x...x...x...',
      perc: '................|..........x.x.x.',
    },
    C: {
      bars: 8,
      melody: `c6:1 -:1 a5:1 -:1 f5:1 -:1 c5:1 -:1 f5:2 a5:2 c6:4
             | bb5:1 -:1 g5:1 -:1 e5:1 -:1 c5:1 -:1 e5:2 g5:2 bb5:4
             | a5:1 -:1 f5:1 -:1 d5:1 -:1 a4:1 -:1 d5:2 f5:2 a5:4
             | bb5:2 f5:2 d5:2 f5:2 bb5:2 d6:2 c6:4
             | f5:2 a5:2 c6:2 a5:2 f5:2 c5:2 f5:4
             | e5:2 g5:2 c6:2 g5:2 e6:4 c6:4
             | d6:2 bb5:2 f5:2 d5:2 bb4:2 d5:2 f5:4
             | g5:2 bb5:2 c6:2 e5:2 g5:4 c5:4`,
      bass: `f2:2 f3:2 f2:2 f3:2 c3:2 f3:2 a2:2 f2:2
           | c2:2 c3:2 c2:2 c3:2 g2:2 c3:2 e2:2 c2:2
           | d2:2 d3:2 d2:2 d3:2 a2:2 d3:2 f2:2 d2:2
           | bb1:2 bb2:2 bb1:2 bb2:2 f2:2 bb2:2 d2:2 bb1:2
           | f2:2 f3:2 f2:2 f3:2 c3:2 f3:2 a2:2 f2:2
           | c2:2 c3:2 c2:2 c3:2 g2:2 c3:2 e2:2 c2:2
           | bb1:2 bb2:2 bb1:2 bb2:2 f2:2 bb2:2 d2:2 bb1:2
           | c2:2 c3:2 c2:2 c3:2 g2:2 e2:2 g2:2 bb2:2`,
      chords: 'F | C | Dm | Bb | F | C | Bb | C',
      comp: '0.2.1.3.0.2.1.3.',
      kick: 'x...x...x...x...',
      snare: '....x.......x...|....x.......x.xx',
      hat: 'x.xox.xox.xox.xo',
      perc: 'x.x.x.x.x.x.x.x.',
    },
  },
};
