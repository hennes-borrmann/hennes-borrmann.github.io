// Rennstück für das Kippbrett. Eigenkomposition im Datenformat von songs.ts
// (Schreibweise im Kopf jener Datei); songs.ts trägt es unter 'kippbrett' ein.
import type { SongDef } from '../songs';

/**
 * Kippbrett: G-Dur mit Ausflügen nach e-Moll, 132 BPM, leicht geschaukelt. Ein Spielepark am späten Nachmittag, mitten
 * darin das riesige Murmel-Labyrinth – verspielt, ein bisschen wacklig, immer in Bewegung. Klangbild einer Spieluhr aus
 * Holz: Die Leitstimme ist ein kurzer, heller Puls (Viertelpuls, kurz angeschlagen wie Murmeln auf Holz, mit Echo), die
 * Begleitung zupft Arpeggien (Dreieck), der Bass (Dreieck, gezupft) schaukelt zwischen Grundton und Quinte hin und her wie
 * eine Wippe, als Schlagwerk klappern Holzblöcke.
 * A: Die Murmeln rollen los – die Melodie rollt in Dreiklängen hinauf und kullert zurück, der Bass wippt im Achtelpuls:
 * G – D – Em – C – G – D – C – D.
 * B: Das Brett kippt – lange Töne, die zur einen Seite hinabgleiten und zur anderen wieder hinauf, darunter der Bass in
 * ganzen Takten, das Schlagzeug im halben Tempo; der Schluss wird nach H-Dur gezogen und kippt zurück:
 * Em – C – Am – H – Em – C – D – D.
 * C: Durchs Zielloch – Sechzehntelläufe kreiseln abwärts wie eine Kugel im Trichter, der Bass treibt in Oktaven:
 * G – Em – C – D – G – Em – Am – D, das D führt zurück zum Anfang. Abfolge A B A C.
 */
export const KIPPBRETT_STUECK: SongDef = {
  bpm: 132,
  swing: 0.08,
  race: true,
  level: 1,
  lead: { wave: 'pulse25', cutoff: 2600, gain: 0.17, detune: 6, vibrato: 9, send: 0.3, gate: 0.62 },
  bass: { wave: 'triangle', cutoff: 760, pluck: 620, q: 1.8, gain: 0.44, gate: 0.55 },
  comp: { wave: 'triangle', cutoff: 3200, gain: 0.1, gate: 0.38, send: 0.24, low: 55, pan: 0.2 },
  drums: { kick: 0.66, snare: 0.24, hat: 0.06, perc: 'clank', percGain: 0.12 },
  order: 'ABAC',
  sections: {
    A: {
      bars: 8,
      melody: `g4:1 b4:1 d5:2 g5:2 d5:2 b4:2 d5:2 g5:4
             | f#5:2 e5:2 d5:2 a4:2 d5:4 f#5:4
             | e5:2 g5:2 b5:2 g5:2 e5:2 b4:2 e5:4
             | c5:2 e5:2 g5:2 a5:2 g5:4 e5:4
             | g4:1 b4:1 d5:2 g5:2 b5:2 a5:2 g5:2 d5:4
             | f#5:2 a5:2 d6:4 c6:2 b5:2 a5:4
             | g5:2 e5:2 c5:2 e5:2 g5:2 a5:2 b5:4
             | a5:4 f#5:2 d5:2 a5:8`,
      bass: `g2 d3 g2 d3 g2 d3 b2 d3
           | d2 a2 d2 a2 d2 a2 f#2 a2
           | e2 b2 e2 b2 e2 b2 g2 b2
           | c2 g2 c2 g2 c2 g2 e2 g2
           | g2 d3 g2 d3 g2 d3 b2 d3
           | d2 a2 d2 a2 d2 a2 c3 a2
           | c2 g2 c2 g2 e2 g2 c3 g2
           | d2 a2 d2 a2 f#2 a2 c3 a2`,
      chords: 'G | D | Em | C | G | D | C | D',
      comp: '0.1.2.1.0.1.2.1.',
      kick: 'x.......x.......|x.......x.....x.',
      snare: '....x.......x...',
      hat: 'x.x.x.x.x.x.x.x.',
      perc: '..x..x....x..x..|..x..x....x.x.x.',
    },
    B: {
      bars: 8,
      melody: `b5:6 a5:2 g5:4 e5:4
             | g5:6 e5:2 c5:8
             | e5:6 c5:2 a4:4 c5:4
             | d#5:8 f#5:4 b4:4
             | e5:4 g5:4 b5:6 a5:2
             | g5:4 e5:4 c6:6 b5:2
             | a5:4 f#5:4 d5:4 a5:4
             | d6:8 c6:4 a5:4`,
      bass: `e2:8 b1:8
           | c2:8 g2:8
           | a1:8 e2:8
           | b1:8 f#2:8
           | e2:4 e3:4 b2:4 e2:4
           | c2:4 c3:4 g2:4 c2:4
           | d2:4 d3:4 a2:4 f#2:4
           | d2:2 d2:2 d2:2 d2:2 a2:2 a2:2 c3:2 c3:2`,
      chords: 'Em | C | Am | B | Em | C | D | D',
      comp: 'o.......o.......',
      kick: 'x...............|x.......x.......',
      snare: '........x.......',
      hat: 'x...x...x...x...',
      perc: '................|............x.x.',
    },
    C: {
      bars: 8,
      melody: `d6:1 b5:1 g5:1 d5:1 b5:1 g5:1 d5:1 b4:1 g5:2 d5:2 b4:2 d5:2
             | b5:1 g5:1 e5:1 b4:1 g5:1 e5:1 b4:1 g4:1 e5:2 b4:2 g4:2 b4:2
             | c6:1 g5:1 e5:1 c5:1 g5:1 e5:1 c5:1 g4:1 e5:4 g5:4
             | a5:1 f#5:1 d5:1 a4:1 f#5:1 d5:1 a4:1 d5:1 f#5:4 a5:4
             | d6:2 b5:2 g5:2 b5:2 d6:4 g5:4
             | e6:2 b5:2 g5:2 b5:2 e6:4 b5:4
             | c6:2 a5:2 e5:2 a5:2 c6:2 b5:2 a5:2 e5:2
             | d5:2 f#5:2 a5:2 c6:2 d6:4 f#5:4`,
      bass: `g2:2 g3:2 g2:2 g3:2 d3:2 g3:2 b2:2 g2:2
           | e2:2 e3:2 e2:2 e3:2 b2:2 e3:2 g2:2 e2:2
           | c2:2 c3:2 c2:2 c3:2 g2:2 c3:2 e2:2 c2:2
           | d2:2 d3:2 d2:2 d3:2 a2:2 d3:2 f#2:2 d2:2
           | g2:2 g3:2 g2:2 g3:2 d3:2 g3:2 b2:2 g2:2
           | e2:2 e3:2 e2:2 e3:2 b2:2 e3:2 g2:2 e2:2
           | a1:2 a2:2 a1:2 a2:2 e2:2 a2:2 c3:2 a2:2
           | d2:2 d3:2 d2:2 d3:2 a2:2 f#2:2 a2:2 c3:2`,
      chords: 'G | Em | C | D | G | Em | Am | D',
      comp: 'x.x.x.x.x.x.x.x.',
      kick: 'x...x...x...x...',
      snare: '....x.......x...|....x.......x.xx',
      hat: 'xxoxxxoxxxoxxxox',
      perc: 'x..x..x.x..x..x.',
    },
  },
};
