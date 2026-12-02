// Rennstück für das Orgelwerk. Eigenkomposition im Datenformat von songs.ts
// (Schreibweise im Kopf jener Datei); songs.ts trägt es unter 'orgel' ein.
import type { SongDef } from '../songs';

/**
 * Orgelwerk: a-Moll, 144 BPM, gerade – genau im Takt der Strecke (tracks/orgel.ts TAKT). Ein Konzertabend im Inneren
 * einer haushohen Orgel. Klangbild einer kleinen Orgel aus dem Synthesizer: Die Leitstimme ist ein Prinzipal (Rechteck,
 * zwei leicht gegeneinander verstimmte Pfeifenreihen, die schweben, kein Vibrato, gebunden, viel Nachhall), die
 * Begleitung liegt als gehaltene Flötenakkorde darunter (Dreieck), der Bass ist eine Pedalposaune (Sägezahn, kaum
 * Anschlag). Statt Trommeln spielen Pauken (Tom-Toms); die Becken bleiben leise.
 *
 * Jeder Abschnitt besteht aus zwei Viertaktgruppen, so lang wie ein Registerzyklus (tracks/orgel.ts REGISTER): Auf der
 * Eins jeder Gruppe wird der Registerzug gezogen (Paukenschlag), in den letzten zwei Schlägen holen die Pfeifen im
 * Windschacht Luft (Paukenwirbel). Läuft das Stück im Takt der Rennzeit (takt), fällt beides zusammen.
 * A: Toccata – Sechzehntel-Figuren pendeln um einen liegenden Ton (das e'' bzw. die Quinte des Akkords) und schießen
 * am Taktende nach oben, darunter liegt der Pedalbass in halben Noten: Am – Dm – G – E – Am – F – Dm E – Am.
 * B: das Thema der Tastenbrücke (game/orgel.ts THEMA) in Vierteln – Aufstieg a'–c''–e''–a'', Lauf hinab, Wendung nach
 * E, zum hohen e''' und zurück; der Bass geht in Vierteln: Am – G7 F C G – E E7 – Dm E Am E – Am F Am E7 – E7 – F G – Am.
 * C: das Pedalsolo – der Bass läuft in Achteln gebrochene Akkorde auf und ab, die Leitstimme hält darüber lange Töne,
 * die Pauken schlagen auf Eins und Drei: F – G – C – E – Dm – G – E – E7, das E7 führt zurück ins Thema. Abfolge A B C B.
 */
export const ORGEL_STUECK: SongDef = {
  bpm: 144,
  swing: 0,
  race: true,
  level: 1,
  takt: true,
  lead: { wave: 'square', cutoff: 2600, gain: 0.13, detune: 6, vibrato: 0, send: 0.32, gate: 0.96 },
  bass: { wave: 'sawtooth', cutoff: 380, pluck: 160, q: 1, gain: 0.32, gate: 0.92 },
  comp: { wave: 'triangle', cutoff: 2400, gain: 0.12, gate: 0.95, send: 0.35, low: 57, pan: -0.2 },
  drums: { kick: 0.6, snare: 0.18, hat: 0.04, perc: 'tom', percGain: 0.2 },
  order: 'ABCB',
  sections: {
    A: {
      bars: 8,
      melody: `a5:1 e5:1 c6:1 e5:1 b5:1 e5:1 a5:1 e5:1 c6:1 e5:1 d6:1 e5:1 e6:4
             | d6:1 f5:1 a5:1 f5:1 c6:1 f5:1 a5:1 f5:1 d6:2 c6:2 a5:4
             | g5:1 d5:1 b5:1 d5:1 a5:1 d5:1 g5:1 d5:1 b5:2 d6:2 g5:4
             | e5:2 g#5:2 b5:2 e6:2 d6:4 b5:4
             | a5:1 e5:1 c6:1 e5:1 b5:1 e5:1 a5:1 e5:1 c6:1 e5:1 d6:1 e5:1 e6:2 c6:2
             | f5:1 c5:1 a5:1 c5:1 c6:1 c5:1 a5:1 c5:1 f6:4 e6:4
             | d6:2 c6:2 b5:2 a5:2 g#5:2 a5:2 b5:2 g#5:2
             | a5:8 -:4 e5:2 g#5:2`,
      bass: `a1:8 a2:8
           | d2:8 f2:8
           | g2:8 b2:8
           | e2:8 g#2:4 b2:4
           | a1:8 a2:8
           | f2:8 c3:8
           | d2:8 e2:8
           | a1:8 e2:8`,
      chords: 'Am | Dm | G | E | Am | F | Dm E | Am',
      comp: 'o.......o.......',
      kick: 'x.......x.......|x.......x.......|x.......x.......|x...x...x.......',
      snare: '........x.......|........x.......|........x.......|................',
      hat: '..x...x...x...x.',
      perc: 'X...............|................|................|........x.x.xxxx',
    },
    B: {
      bars: 8,
      melody: `a4:4 c5:4 e5:4 a5:4
             | g5:4 f5:4 e5:4 d5:4
             | e5:4 g#5:4 b5:4 d6:4
             | c6:4 b5:4 a5:4 g#5:4
             | a5:4 c6:4 e6:4 d6:4
             | e6:8 d6:4 b5:4
             | c6:4 a5:4 b5:4 g5:4
             | a5:12 -:4`,
      bass: `a2:4 e2:4 c3:4 a2:4
           | g2:4 f2:4 c3:4 g2:4
           | e2:4 g#2:4 b2:4 d3:4
           | d2:4 e2:4 a1:4 e2:4
           | a1:4 f2:4 a2:4 e2:4
           | e2:4 b2:4 g#2:4 e2:4
           | f2:4 c3:4 g2:4 d3:4
           | a1:4 e2:4 a2:8`,
      chords: 'Am | G7 F C G | E E7 | Dm E Am E | Am F Am E7 | E7 | F G | Am',
      comp: 'o...o...o...o...',
      kick: 'x...x...x...x...',
      snare: '....x.......x...',
      hat: 'x.x.x.x.x.x.x.x.',
      perc: 'X...............|........x.......|................|........x.x.xxxx',
    },
    C: {
      bars: 8,
      melody: `a5:8 c6:8
             | b5:8 d6:8
             | e6:8 c6:4 g5:4
             | g#5:8 b5:8
             | a5:8 f5:4 d6:4
             | d6:8 b5:4 g5:4
             | g#5:4 b5:4 e6:4 d6:4
             | b5:4 g#5:4 e5:8`,
      bass: `f2 a2 c3 a2 f2 c2 f2 a2
           | g2 b2 d3 b2 g2 d2 g2 b2
           | c3 e3 g3 e3 c3 g2 c3 e3
           | e2 g#2 b2 e3 d3 b2 g#2 e2
           | d2 f2 a2 d3 f3 d3 a2 f2
           | g2 d3 b2 g2 b2 d3 g3 f3
           | e2 b2 g#2 e2 g#2 b2 e3 d3
           | e2:2 -:2 e2:2 -:2 b1:8`,
      chords: 'F | G | C | E | Dm | G | E | E7',
      comp: 'o.......o.o.o.o.',
      kick: 'x.......x.......|x.......x.......|x.......x.......|x.......x.x.x.x.',
      snare: '................|....x.......x...',
      hat: 'x...x...x...x...',
      perc: 'X.......x.......|X.......x.......|X.......x.......|........x.x.xxxx',
    },
  },
};
