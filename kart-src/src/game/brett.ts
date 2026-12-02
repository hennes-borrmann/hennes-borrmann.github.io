// Kippbretter (Strecke Kippbrett): Die Fahrbahn selbst gerät in Schräglage.
//
// Ein Brett ist eine starre, ebene Platte mit einer waagerechten Kippachse durch ihren Drehpunkt. Im festen Takt wechselt
// es zwischen vorgegebenen Neigungen (BoardDef.tilts): jede wird hold Sekunden gehalten, dann dreht das Brett in move
// Sekunden weich zur nächsten (smoothstep – die Bewegung beginnt und endet ohne Ruck). Alles ist eine reine Funktion der
// Rennzeit: Host, Bildschirm, Planer und KI rechnen dasselbe, nichts muss übertragen werden.
//
// Gerechnet wird mit einer Scherung statt einer Drehung: Ein Punkt der Platte bleibt im Grundriss, wo er ist, und hebt bzw.
// senkt sich um lift = k · (Abstand rechts der Achse), k = −tan(Neigung). Bei den kleinen Winkeln (bis 7°) weicht das von
// einer echten Drehung um weniger als 1 % der Länge ab. Dafür bleiben Abschnitte, Banden, Löcher und Rinnen im Grundriss
// fest – und die Darstellung zeigt das Brett mit genau derselben Abbildung (eine Matrix für die ganze Gruppe, boardMatrix):
// Bild und Physik stimmen überein.
//
// Was darauf liegt:
//   – Die Fahrbahn (PathFeatures.tilts): Dort zählt zur Höhe des Bodens der Hub des Bretts (boardLift, in groundNow). An den
//     Enden eines Brettstücks liegt ein Übergang (BOARD_LINK Meter, wie die Rampenbleche der Pontons), über den die Wirkung
//     weich von 0 auf 1 wächst. Diese Abschnitte tragen EDGE_FLOAT: Die stehende Welt zeichnet sie nicht, das tut die
//     Darstellung des Bretts (render/mechanics/kippbrett.ts) – samt Bande, Rinnen und Löchern.
//   – Der Hangabtrieb (sim.ts): Wer auf dem Brett steht, wird zur tiefen Seite gezogen – quer zur Fahrbahn wie eine Böe,
//     mit bis zu BOARD_PULL · tan(Neigung) m/s. Bergauf und bergab wirkt das Gefälle wie jede Steigung aufs Tempo.
//   – Löcher in der Platte (BoardDef.holes): kreisrund, dort ist kein Boden.
//   – Stahlkugeln (BoardDef.balls): Jede liegt in einer geraden Rinne und rollt, sobald das Brett zur anderen Seite kippt,
//     an deren tieferes Ende – erst lag Sekunden nach Beginn der Drehung, dann in roll Sekunden. Liegend sind sie ein
//     Hindernis wie ein Poller; rollend werfen sie ein Kart, das ihnen in den Weg kommt, aus der Bahn (sim.ts).

import type { Track } from './track';

export interface BoardDef {
  /** Drehpunkt [x, z] in Metern (mit scale wie die Stützpunkte). */
  at: [number, number];
  /** Richtung der Kippachse in Grad wie bogen(): 0 = nach Norden (−z), 90 = nach Osten (+x). */
  axis: number;
  /** Höhe der Platte in Ruhe (Meter) – nur für die Darstellung (die Fahrbahn bringt ihre Höhe selbst mit). */
  y: number;
  /** Ausdehnung der Platte im Grundriss: [x0, z0, x1, z1] – nur für die Darstellung. */
  extent: [number, number, number, number];
  /** Neigungen der Reihe nach, in Grad: positiv senkt sich die rechte Seite (in Achsrichtung gesehen). */
  tilts: number[];
  /** Sekunden: jede Neigung wird hold lang gehalten, dann dreht das Brett in move zur nächsten. */
  hold: number;
  move: number;
  /** Versatz im Takt (Sekunden). */
  phase?: number;
  /** Löcher in der Platte: [x, z, Halbmesser] (Meter). */
  holes?: [number, number, number][];
  /**
   * Gruben: Rechtecke [x0, z0, x1, z1] im Grundriss, in denen die Platte fehlt – nur für die Darstellung. Sie liegen hinter
   * offenen Kanten (dort hat die Physik ohnehin keinen Boden); ein Steg darüber zeichnet seine Fahrbahn selbst.
   */
  voids?: [number, number, number, number][];
  /**
   * Stahlkugeln: Rinne von a nach b ([x, z] im Grundriss); radius in Metern (ohne Angabe BALL_RADIUS); lag = so viele
   * Sekunden nach Beginn einer Drehung rollt sie los (ohne Angabe 0,6), roll = so lange braucht sie bis ans andere Ende
   * (ohne Angabe 2,6). Zu Rennbeginn liegt sie am tieferen Ende.
   */
  balls?: { a: [number, number]; b: [number, number]; radius?: number; lag?: number; roll?: number }[];
}

export interface BoardHole {
  x: number;
  z: number;
  r: number;
}

/** Eine Stahlkugel in ihrer Rinne. ends[k] = an welchem Ende (0 = a, 1 = b) sie liegt, solange die Neigung k gilt. */
export interface BoardBall {
  board: number;
  ax: number;
  az: number;
  bx: number;
  bz: number;
  /** Länge der Rinne (Meter). */
  len: number;
  r: number;
  /** In Ticks. */
  lag: number;
  roll: number;
  ends: Uint8Array;
}

export interface Board {
  /** Drehpunkt und Richtung der Achse (Einheitsvektor), dazu „rechts“ der Achse. */
  cx: number;
  cz: number;
  ax: number;
  az: number;
  rx: number;
  rz: number;
  y: number;
  extent: [number, number, number, number];
  /** k = −tan(Neigung) je Stellung. */
  slopes: number[];
  /** In Ticks: Halten, Drehen, eine Stellung (hold + move), der ganze Umlauf, Versatz. */
  hold: number;
  move: number;
  slot: number;
  period: number;
  phase: number;
  holes: BoardHole[];
  voids: [number, number, number, number][];
}

/** Länge des Übergangs an jedem Ende eines Brettstücks (Meter). */
export const BOARD_LINK = 12;
/** Hangabtrieb: seitlicher Zug in m/s je Einheit Quergefälle (bei 6° gut 2,3 m/s). */
export const BOARD_PULL = 22;
/** So lange vor einer Drehung rattern die Zahnräder, Zeiger und Lampen kündigen sie an (Ticks). */
export const BOARD_WARN = 120;
/** Halbmesser einer Stahlkugel (Meter). */
export const BALL_RADIUS = 2.3;
/** Ab diesem Tempo (m/s) wirft eine Kugel ein Kart aus der Bahn; langsamer ist sie ein Hindernis wie ein Poller. */
export const BALL_HIT_SPEED = 3.5;

function smooth(x: number): number {
  const k = x <= 0 ? 0 : x >= 1 ? 1 : x;
  return k * k * (3 - 2 * k);
}

/** Uhr des Bretts: Ticks seit Beginn des Umlaufs. Vor dem Start steht es still – auf dem Stand, mit dem das Rennen beginnt. */
function clock(b: Board, time: number): number {
  const c = (time <= 0 ? 0 : time) + b.phase;
  return ((c % b.period) + b.period) % b.period;
}

/** Gefälle k = −tan(Neigung) zur Rennzeit time (Ticks). */
export function boardSlope(b: Board, time: number): number {
  const c = clock(b, time);
  const i = Math.floor(c / b.slot);
  const u = c - i * b.slot;
  const k0 = b.slopes[i];
  if (u < b.hold) return k0;
  const k1 = b.slopes[(i + 1) % b.slopes.length];
  return k0 + (k1 - k0) * smooth((u - b.hold) / b.move);
}

/** Neigung in Grad (positiv: die rechte Seite ist tiefer) – für Anzeige und Tests. */
export function boardDegrees(b: Board, time: number): number {
  return (Math.atan(-boardSlope(b, time)) * 180) / Math.PI;
}

/** Nummer der Stellung, die gerade gilt bzw. auf die das Brett gerade zudreht. */
export function boardState(b: Board, time: number): number {
  const c = clock(b, time);
  const i = Math.floor(c / b.slot);
  return c - i * b.slot < b.hold ? i : (i + 1) % b.slopes.length;
}

/** Dreht sich das Brett gerade? 0 = steht, sonst Anteil der Drehung (0 … 1). */
export function boardTurning(b: Board, time: number): number {
  const c = clock(b, time);
  const u = c - Math.floor(c / b.slot) * b.slot;
  return u < b.hold ? 0 : Math.max(1e-6, (u - b.hold) / b.move);
}

/** 0 = Ruhe … 1 = die Drehung beginnt gleich (BOARD_WARN Ticks Vorlauf). */
export function boardWarning(b: Board, time: number): number {
  const c = clock(b, time);
  const u = c - Math.floor(c / b.slot) * b.slot;
  return u < b.hold && u > b.hold - BOARD_WARN ? (u - (b.hold - BOARD_WARN)) / BOARD_WARN : 0;
}

/** Ticks bis zur nächsten Drehung (während einer Drehung: 0). */
export function boardUntilTurn(b: Board, time: number): number {
  const c = clock(b, time);
  const u = c - Math.floor(c / b.slot) * b.slot;
  return u < b.hold ? b.hold - u : 0;
}

/** Hub der Platte an der Stelle (x, z) zur Rennzeit time (Meter, ohne Übergang). */
export function boardLiftXZ(b: Board, x: number, z: number, time: number): number {
  return boardSlope(b, time) * ((x - b.cx) * b.rx + (z - b.cz) * b.rz);
}

/**
 * Die Abbildung der Platte zur Rennzeit time als Matrix (Spalten wie THREE.Matrix4.set, Zeile für Zeile): ein Punkt (x, y, z)
 * der ruhenden Platte liegt bei (x, y + lift(x, z), z). out bekommt die 16 Werte zeilenweise.
 */
export function boardMatrix(b: Board, time: number, out: number[]): number[] {
  const k = boardSlope(b, time);
  out.length = 16;
  out[0] = 1;
  out[1] = 0;
  out[2] = 0;
  out[3] = 0;
  out[4] = k * b.rx;
  out[5] = 1;
  out[6] = k * b.rz;
  out[7] = -k * (b.cx * b.rx + b.cz * b.rz);
  out[8] = 0;
  out[9] = 0;
  out[10] = 1;
  out[11] = 0;
  out[12] = 0;
  out[13] = 0;
  out[14] = 0;
  out[15] = 1;
  return out;
}

/** Gewicht des Bretts an einer Stelle (along Meter hinter dem Abschnitt seg): 0 neben dem Brett, im Übergang dazwischen. */
export function boardWeight(t: Track, seg: number, along: number): number {
  const j = along >= 0 ? t.next[seg] : t.prev[seg];
  const f = Math.min(1, Math.abs(along) / t.step);
  return t.boardW[seg] + (t.boardW[j] - t.boardW[seg]) * f;
}

/**
 * Hub des Bretts unter einer projizierten Stelle (Abschnitt seg, along Meter weiter, lat seitlich) zur Rennzeit time – 0
 * neben den Brettern. (Die Stelle im Grundriss ist genau die, aus der projectOnTrack seg, along und lat gemacht hat.)
 */
export function boardLift(t: Track, seg: number, along: number, lat: number, time: number): number {
  if (t.boards.length === 0) return 0;
  const j = along >= 0 ? t.next[seg] : t.prev[seg];
  const k = t.boardOf[seg] >= 0 ? t.boardOf[seg] : t.boardOf[j];
  if (k < 0) return 0;
  const w = boardWeight(t, seg, along);
  if (w <= 0) return 0;
  const x = t.px[seg] + t.tx[seg] * along - t.tz[seg] * lat;
  const z = t.pz[seg] + t.tz[seg] * along + t.tx[seg] * lat;
  return w * boardLiftXZ(t.boards[k], x, z, time);
}

/** Gefälle des Bretts unter dem Abschnitt seg (Hub je Meter nach x bzw. z, samt Gewicht des Übergangs) – nach out. */
export function boardGradient(t: Track, seg: number, time: number, out: { x: number; z: number }): { x: number; z: number } {
  out.x = 0;
  out.z = 0;
  const k = t.boards.length > 0 ? t.boardOf[seg] : -1;
  if (k < 0) return out;
  const b = t.boards[k];
  const s = boardSlope(b, time) * t.boardW[seg];
  out.x = s * b.rx;
  out.z = s * b.rz;
  return out;
}

/** Quergefälle am Abschnitt seg: Hub je Meter nach rechts (wie Track.bank) – 0 neben den Brettern. */
export function boardBank(t: Track, seg: number, time: number): number {
  const k = t.boards.length > 0 ? t.boardOf[seg] : -1;
  if (k < 0) return 0;
  const b = t.boards[k];
  return boardSlope(b, time) * t.boardW[seg] * (b.rx * -t.tz[seg] + b.rz * t.tx[seg]);
}

/** Hangabtrieb am Abschnitt seg: seitlicher Zug in m/s (nach rechts positiv) – zur tiefen Seite. */
export function boardPull(t: Track, seg: number, time: number): number {
  return -BOARD_PULL * boardBank(t, seg, time);
}

/** Liegt die Stelle über einem Loch der Platte? */
export function boardHole(t: Track, seg: number, along: number, lat: number): boolean {
  const a = t.boardHoleAt[seg];
  const e = t.boardHoleAt[seg + 1];
  if (a === e) return false;
  const b = t.boards[t.boardOf[seg]];
  const x = t.px[seg] + t.tx[seg] * along - t.tz[seg] * lat;
  const z = t.pz[seg] + t.tz[seg] * along + t.tx[seg] * lat;
  for (let i = a; i < e; i++) {
    const h = b.holes[t.boardHoleIdx[i]];
    const dx = x - h.x;
    const dz = z - h.z;
    if (dx * dx + dz * dz < h.r * h.r) return true;
  }
  return false;
}

/** Wo eine Kugel zur Rennzeit time liegt: Mitte im Grundriss, Höhe der Mitte, Tempo (m/s) und Lage in der Rinne (0 = a, 1 = b). */
export interface BallPose {
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  u: number;
}

export function newBallPose(): BallPose {
  return { x: 0, y: 0, z: 0, vx: 0, vz: 0, u: 0 };
}

/** Lage einer Kugel in ihrer Rinne (0 = a, 1 = b) und deren Änderung je Tick. */
function ballTravel(b: Board, ball: BoardBall, time: number, out: { u: number; du: number }): void {
  const c = clock(b, time);
  const n = b.slopes.length;
  // Der jüngste Beginn eines Rollens: lag nach dem Beginn der Drehung aus Stellung i.
  const start = b.hold + ball.lag;
  let i = Math.floor((c - start) / b.slot);
  let since = c - start - i * b.slot;
  i = ((i % n) + n) % n;
  const from = ball.ends[i];
  const to = ball.ends[(i + 1) % n];
  if (from === to || since >= ball.roll) {
    out.u = to;
    out.du = 0;
    return;
  }
  if (since < 0) since = 0;
  const x = since / ball.roll;
  const s = x * x * (3 - 2 * x);
  out.u = from + (to - from) * s;
  out.du = ((to - from) * 6 * x * (1 - x)) / ball.roll;
}

const TRAVEL = { u: 0, du: 0 };

/** Lage einer Kugel zur Rennzeit time (Höhe: auf der Platte, samt Hub). */
export function ballPose(t: Track, ball: BoardBall, time: number, out: BallPose): BallPose {
  const b = t.boards[ball.board];
  ballTravel(b, ball, time, TRAVEL);
  out.u = TRAVEL.u;
  out.x = ball.ax + (ball.bx - ball.ax) * TRAVEL.u;
  out.z = ball.az + (ball.bz - ball.az) * TRAVEL.u;
  out.y = b.y + boardLiftXZ(b, out.x, out.z, time) + ball.r;
  out.vx = (ball.bx - ball.ax) * TRAVEL.du * 60;
  out.vz = (ball.bz - ball.az) * TRAVEL.du * 60;
  return out;
}

/**
 * Bretter anlegen (aus track.ts, buildTrack): Nach dem Markieren der Brettstücke (boardOf, EDGE_FLOAT) die Übergänge
 * (boardW), die Löcher je Abschnitt, die Kugeln und die Punkte zum Wiederaufsetzen.
 */
export function buildBoards(t: Track, defs: BoardDef[], scale: number): void {
  for (const d of defs) {
    const a = (d.axis * Math.PI) / 180;
    const ax = Math.sin(a);
    const az = -Math.cos(a);
    const period = Math.round(d.hold * 60) + Math.round(d.move * 60);
    t.boards.push({
      cx: d.at[0] * scale,
      cz: d.at[1] * scale,
      ax,
      az,
      rx: -az,
      rz: ax,
      y: d.y,
      extent: [d.extent[0] * scale, d.extent[1] * scale, d.extent[2] * scale, d.extent[3] * scale],
      slopes: d.tilts.map((deg) => -Math.tan((deg * Math.PI) / 180)),
      hold: Math.round(d.hold * 60),
      move: Math.round(d.move * 60),
      slot: period,
      period: period * d.tilts.length,
      phase: Math.round((d.phase ?? 0) * 60),
      holes: (d.holes ?? []).map(([x, z, r]) => ({ x: x * scale, z: z * scale, r })),
      voids: (d.voids ?? []).map(([x0, z0, x1, z1]) => [x0 * scale, z0 * scale, x1 * scale, z1 * scale]),
    });
  }
  // Übergänge: Die Wirkung wächst über BOARD_LINK Meter vom Ende des Brettstücks her (weich, ohne Knick).
  const reach = Math.ceil(BOARD_LINK / t.step) + 1;
  for (let i = 0; i < t.total; i++) {
    if (t.boardOf[i] < 0) continue;
    let d = reach;
    for (const dir of [t.next, t.prev]) {
      let g = i;
      for (let k = 1; k <= reach; k++) {
        g = dir[g];
        if (t.boardOf[g] !== t.boardOf[i]) {
          d = Math.min(d, k - 0.5);
          break;
        }
      }
    }
    t.boardW[i] = smooth((d * t.step) / BOARD_LINK);
  }
  // Löcher: je Abschnitt die, die ihm nahe genug kommen (für boardHole).
  const at: number[] = [0];
  const idx: number[] = [];
  for (let i = 0; i < t.total; i++) {
    const k = t.boardOf[i];
    if (k >= 0) {
      t.boards[k].holes.forEach((h, j) => {
        if (Math.hypot(t.px[i] - h.x, t.pz[i] - h.z) < t.wh[i] + h.r + 2 * t.step) idx.push(j);
      });
    }
    at.push(idx.length);
  }
  t.boardHoleAt = Int32Array.from(at);
  t.boardHoleIdx = Int32Array.from(idx);
  // Wer in ein Loch fällt, wird auf der Mitte des Abschnitts aufgesetzt – liegt die selbst über einem Loch, weiter
  // zurück, bis 8 m festen Bodens davor liegen.
  for (let i = 0; i < t.total; i++) {
    if (t.boardOf[i] < 0 || !boardHole(t, i, 0, 0)) continue;
    let back = i;
    const holeNear = (seg: number): boolean => {
      for (let j = 0, g = seg; j <= 8; j++, g = t.next[g]) if (t.boardOf[g] >= 0 && boardHole(t, g, 0, 0)) return true;
      return false;
    };
    for (let k = 0; k < 400 && holeNear(back); k++) back = t.prev[back];
    t.respawn[i] = t.respawn[back];
  }
  // Kugeln: an welchem Ende sie bei jeder Stellung liegen (am tieferen; ohne Gefälle längs der Rinne bleibt sie, wo sie war).
  defs.forEach((d, k) => {
    const b = t.boards[k];
    for (const q of d.balls ?? []) {
      const ball: BoardBall = {
        board: k,
        ax: q.a[0] * scale,
        az: q.a[1] * scale,
        bx: q.b[0] * scale,
        bz: q.b[1] * scale,
        len: 0,
        r: q.radius ?? BALL_RADIUS,
        lag: Math.round((q.lag ?? 0.6) * 60),
        roll: Math.round((q.roll ?? 2.6) * 60),
        ends: new Uint8Array(b.slopes.length),
      };
      ball.len = Math.hypot(ball.bx - ball.ax, ball.bz - ball.az);
      const along = (ball.bx - ball.ax) * b.rx + (ball.bz - ball.az) * b.rz;
      let end = 0;
      // zweimal herum: so steht auch für die ersten Stellungen fest, wo sie von früher her liegt
      for (let pass = 0; pass < 2; pass++) {
        b.slopes.forEach((s, i) => {
          const rise = s * along;
          if (Math.abs(rise) > 1e-6) end = rise < 0 ? 1 : 0;
          ball.ends[i] = end;
        });
      }
      t.balls.push(ball);
    }
  });
}

/**
 * KI: Wohin zieht es auf der Abzweigung k zur Rennzeit time – zu ihrer offenen Seite (1), davon weg (−1) oder gar nicht
 * (0)? Gilt für Abzweigungen auf einem Brett, die nur zu einer Seite offen sind (Randsteg); für alle anderen 0.
 */
export function branchLean(t: Track, k: number, time: number): number {
  const br = t.branches[k];
  if (!br) return 0;
  const mid = br.first + (br.count >> 1);
  if (t.boardOf[mid] < 0) return 0;
  const e = t.edge[mid];
  const openL = (e & 1) !== 0;
  const openR = (e & 2) !== 0;
  if (openL === openR) return 0;
  const pull = boardPull(t, mid, time);
  if (Math.abs(pull) < 0.3) return 0;
  return (pull < 0) === openL ? 1 : -1;
}

/**
 * KI: Seitlicher Bereich [lo, hi] (Meter, aus Sicht des Abschnitts g), den das Loch Nummer i (Board.holes) dort
 * einnimmt – oder false, wenn es den Querschnitt durch g nicht schneidet. Ergebnis in out.
 */
export function holeAcross(t: Track, g: number, i: number, out: { lo: number; hi: number }): boolean {
  const h = t.boards[t.boardOf[g]].holes[i];
  const dx = h.x - t.px[g];
  const dz = h.z - t.pz[g];
  const al = dx * t.tx[g] + dz * t.tz[g];
  if (Math.abs(al) >= h.r) return false;
  const half = Math.sqrt(h.r * h.r - al * al);
  const hl = -dx * t.tz[g] + dz * t.tx[g];
  out.lo = hl - half;
  out.hi = hl + half;
  return true;
}
