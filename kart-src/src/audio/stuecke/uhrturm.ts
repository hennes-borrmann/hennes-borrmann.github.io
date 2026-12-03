// Rennstück für den Uhrturm. Eigenkomposition im Datenformat von songs.ts
// (Schreibweise im Kopf jener Datei); songs.ts trägt es unter 'uhrturm' ein.
import type { SongDef } from '../songs';

/**
 * Uhrturm: d-Moll mit einem Ausflug nach F-Dur, 126 BPM, gerade. Das Innere einer gewaltigen Turmuhr – alles tickt:
 * Die Hi-Hat schlägt die Viertel wie die Hemmung („tick“), das Schlagwerk (klirrendes Metall) antwortet auf den Achteln
 * dazwischen („tack“), die Bassdrum ist das Pendel auf Eins und Drei. Klangbild einer Spieluhr im Uhrwerk: Die Leitstimme
 * ist ein schmaler, heller Puls mit kurzem Anschlag und Echo, die Begleitung ein Glockenspiel (Sinus-Arpeggien), der Bass
 * (Dreieck, gezupft) geht im Viertelpuls zwischen Grundton und Quinte hin und her wie ein Pendel.
 * A: Das Uhrwerk läuft – die Melodie zieht Dreiklänge auf wie eine Feder und läuft sie wieder ab:
 * Dm – Gm – C – F – B – Gm – A – A.
 * B: Zur Viertelstunde – ein eigenes Viertelstunden-Geläut in Vierteln, darunter der Bass in halben Takten wie
 * Glockenschläge, das Ticken läuft weiter: F – C – Dm – B – F – C – B – C.
 * C: Der Glockenschlag – Sechzehntelläufe stürzen herab und werden wieder hinaufgezogen, der Bass treibt in Oktaven,
 * Tick und Tack verdoppeln sich: Dm – C – B – A – Dm – Gm – B – A. Abfolge A B A C.
 */
export const UHRTURM_STUECK: SongDef = {
  bpm: 126,
  swing: 0,
  race: true,
  level: 1,
  lead: { wave: 'pulse12', cutoff: 3000, gain: 0.15, detune: 0, vibrato: 0, send: 0.34, gate: 0.5 },
  bass: { wave: 'triangle', cutoff: 700, pluck: 520, q: 2, gain: 0.45, gate: 0.5 },
  comp: { wave: 'sine', cutoff: 4000, gain: 0.11, gate: 0.3, send: 0.3, low: 57, pan: -0.2 },
  drums: { kick: 0.62, snare: 0.22, hat: 0.07, perc: 'clank', percGain: 0.14 },
  order: 'ABAC',
  sections: {
    A: {
      bars: 8,
      melody: `a5:2 f5:2 d5:2 f5:2 a5:2 d6:2 a5:4
             | bb5:2 g5:2 d5:2 g5:2 bb5:2 d6:2 bb5:4
             | c6:2 g5:2 e5:2 g5:2 c6:2 e6:2 d6:2 c6:2
             | a5:4 f5:4 c5:4 -:4
             | d6:2 bb5:2 f5:2 bb5:2 d6:2 f5:2 bb5:4
             | g5:2 bb5:2 d6:2 bb5:2 g5:2 d5:2 g5:4
             | e5:2 a5:2 c#6:2 e6:2 c#6:2 a5:2 e5:4
             | c#6:4 b5:2 a5:2 e5:8`,
      bass: `d2:4 a2:4 d2:4 a2:4
           | g2:4 d3:4 g2:4 d3:4
           | c2:4 g2:4 c2:4 g2:4
           | f2:4 c3:4 f2:4 c3:4
           | bb1:4 f2:4 bb1:4 f2:4
           | g2:4 d3:4 g2:4 bb2:4
           | a1:4 e2:4 a1:4 e2:4
           | a1:4 e2:4 a2:2 g2:2 e2:2 c#2:2`,
      chords: 'Dm | Gm | C | F | Bb | Gm | A | A',
      comp: '0..2..1.0..2..1.',
      kick: 'x.......x.......|x.......x...x...',
      snare: '....x.......x...',
      hat: 'x...x...x...x...',
      perc: '..x...x...x...x.',
    },
    B: {
      bars: 8,
      melody: `c6:4 a5:4 bb5:4 g5:4
             | g5:4 bb5:4 c6:4 a5:4
             | f5:4 a5:4 g5:4 c5:4
             | d5:12 -:4
             | c6:4 a5:4 bb5:4 g5:4
             | e5:4 g5:4 c6:4 e6:4
             | d6:6 c6:2 bb5:4 a5:4
             | g5:8 c6:8`,
      bass: `f2:8 c3:8
           | c2:8 g2:8
           | d2:8 a2:8
           | bb1:8 f2:8
           | f2:8 c3:8
           | c2:8 g2:8
           | bb1:8 d2:8
           | c2:4 c3:4 g2:4 e2:4`,
      chords: 'F | C | Dm | Bb | F | C | Bb | C',
      comp: 'o...o...o...o...',
      kick: 'x...............',
      snare: '........x.......',
      hat: 'x...x...x...x...',
      perc: 'x...............|x.............x.',
    },
    C: {
      bars: 8,
      melody: `d6:1 c6:1 a5:1 f5:1 d5:1 f5:1 a5:1 c6:1 d6:2 a5:2 f5:2 a5:2
             | e6:1 c6:1 g5:1 e5:1 c5:1 e5:1 g5:1 c6:1 e6:2 c6:2 g5:2 c6:2
             | d6:1 bb5:1 f5:1 d5:1 bb4:1 d5:1 f5:1 bb5:1 d6:4 f5:4
             | c#6:1 a5:1 e5:1 c#5:1 a4:1 c#5:1 e5:1 a5:1 c#6:4 e6:4
             | d6:2 a5:2 f5:2 a5:2 d6:4 a5:4
             | d6:2 bb5:2 g5:2 bb5:2 d6:4 g5:4
             | d6:2 bb5:2 f5:2 bb5:2 c6:2 bb5:2 a5:2 g5:2
             | a5:2 c#6:2 e6:2 c#6:2 a5:4 e5:4`,
      bass: `d2:2 d3:2 d2:2 d3:2 a2:2 d3:2 f2:2 d2:2
           | c2:2 c3:2 c2:2 c3:2 g2:2 c3:2 e2:2 c2:2
           | bb1:2 bb2:2 bb1:2 bb2:2 f2:2 bb2:2 d2:2 bb1:2
           | a1:2 a2:2 a1:2 a2:2 e2:2 a2:2 c#2:2 a1:2
           | d2:2 d3:2 d2:2 d3:2 a2:2 d3:2 f2:2 d2:2
           | g2:2 g3:2 g2:2 g3:2 d3:2 g3:2 bb2:2 g2:2
           | bb1:2 bb2:2 bb1:2 bb2:2 f2:2 bb2:2 d2:2 bb1:2
           | a1:2 a2:2 a1:2 a2:2 e2:2 g2:2 a2:2 c#3:2`,
      chords: 'Dm | C | Bb | A | Dm | Gm | Bb | A',
      comp: 'X..x..x.X..x..x.',
      kick: 'x...x...x...x...',
      snare: '....x.......x...|....x..g.x..x...',
      hat: 'x.x.x.x.x.x.x.x.',
      perc: '..x...x...x...x.|..x...x...x.x.x.',
    },
  },
};
