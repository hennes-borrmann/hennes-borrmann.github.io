// Flipperhalle: Flipperarme, Pilzbumper und die Stahlkugel – Maße, Fahrplan und Formeln. Was sie mit einem Kart tun,
// rechnet sim.ts (stepKart: „Pilzbumper“, „Flipperarm“, „Stahlkugel“), gezeichnet wird in render/mechanics/flipper.ts.
// Alles ist eine reine Funktion der Rennzeit (Ticks seit „Los“): Jeder Bildschirm sieht dasselbe, die KI kann vorausrechnen.
//
//   * Flipperarm (PathFeatures.flippers): Ein Schlagfeld auf der Fahrbahn, an dessen Rand der Arm liegt. Er schlägt im
//     festen Takt (Lauflicht vorher: FLIPPER_LAMPS Lampen gehen nacheinander an). Wer beim Schlag im Feld steht, wird die
//     Rampe hinaufgeschossen: auf einer festen Flugbahn genau auf den Landepunkt zu, in FLIPPER_FLIGHT Ticks – bei jeder
//     Schwerkraft gleich weit (Mondscheinfahrt: flacher). Wer nicht drinsteht, fährt einfach weiter.
//   * Pilzbumper (PathFeatures.pops): runde Pilze auf der Fahrbahn. Wer dagegen fährt, wird kräftig abgestoßen – mindestens
//     mit POP_KICK; wer sie nur streift, bekommt dazu Schub wie von einem Boost-Feld.
//   * Stahlkugel (TrackDef.pinballs): Eine riesige Kugel rollt nach Fahrplan auf festem Weg über das Spielfeld und prallt an
//     Bumpern ab (die Ecken ihres Wegs). Wer von ihr getroffen wird, schleudert. Mehrere Kugeln mit every/slot ergeben
//     Multiball-Phasen.

import type { Track } from './track';

// --- Flipperarme -------------------------------------------------------------------------------------------------

/** Ein Flipperarm mit seinem Schlagfeld. */
export interface Flipper {
  /** Schlagfeld: Abschnitte first … first+count−1 (zusammenhängend auf dem Weg, auf dem es liegt). */
  first: number;
  count: number;
  /** Landepunkt der Flugbahn (Fahrbahnmitte) und sein Abschnitt. */
  x: number;
  y: number;
  z: number;
  seg: number;
  /** Takt und Versatz (Ticks): Im Zyklus c < FLIPPER_STRIKE schlägt er. */
  period: number;
  phase: number;
  /** Flugzeit bis zum Landepunkt (Ticks). */
  flight: number;
  /** Auf welcher Seite des Felds der Arm liegt (−1 links, 1 rechts) – von dort schlägt er quer hinüber. */
  side: number;
}

/** So viele Ticks lang schlägt der Arm (so lange zählt, wer im Feld ist). */
export const FLIPPER_STRIKE = 8;
/** Flugzeit, wenn nichts anderes angegeben ist (Ticks). */
export const FLIPPER_FLIGHT = 66;
/** So viele Lampen laufen vor dem Schlag auf den Arm zu (gleichmäßig über die letzten FLIPPER_WARN Ticks). */
export const FLIPPER_LAMPS = 4;
export const FLIPPER_WARN = 96;
/** Nur wer höchstens so hoch über dem Feld ist (Meter), wird geschlagen. */
export const FLIPPER_REACH = 1.6;
/** So weit (Anteil) übernimmt die Landung die seitliche Lage im Feld – zwei Karts landen nicht aufeinander. */
export const FLIPPER_SPREAD = 0.6;

/** Stand im Takt: 0 ≤ c < period (0 = Schlag beginnt). */
export function flipperCycle(f: Flipper, time: number): number {
  const c = (time + f.phase) % f.period;
  return c < 0 ? c + f.period : c;
}

/** Schlägt der Arm zur Rennzeit time? (Vor dem Start nie.) */
export function flipperStrikes(f: Flipper, time: number): boolean {
  return time > 0 && flipperCycle(f, time) < FLIPPER_STRIKE;
}

/** Ticks bis zum nächsten Schlag (0 = er schlägt gerade). */
export function flipperUntil(f: Flipper, time: number): number {
  if (time <= 0) return flipperUntil(f, 1) + 1 - time;
  const c = flipperCycle(f, time);
  return c < FLIPPER_STRIKE ? 0 : f.period - c;
}

/** Ausschlag des Arms 0 (Ruhe) … 1 (oben) zur Rennzeit time – für die Darstellung (hoch in 4 Ticks, oben bis 22, zurück bis 40). */
export function flipperSwing(f: Flipper, time: number): number {
  if (time <= 0) return 0;
  const c = flipperCycle(f, time);
  if (c < 4) return c / 4;
  if (c < 22) return 1;
  if (c < 40) return 1 - (c - 22) / 18;
  return 0;
}

/** Wie viele Lampen des Lauflichts brennen (0 … FLIPPER_LAMPS). */
export function flipperLamps(f: Flipper, time: number): number {
  const left = flipperUntil(f, time);
  if (left === 0 || left > FLIPPER_WARN) return 0;
  return Math.min(FLIPPER_LAMPS, FLIPPER_LAMPS - Math.floor(((left - 1) * FLIPPER_LAMPS) / FLIPPER_WARN));
}

/**
 * Wohin und wie schnell ein Kart fliegt, das an (x, y, z) mit der seitlichen Lage lat geschlagen wird: Landepunkt (seitlich
 * versetzt um FLIPPER_SPREAD · lat, höchstens bis 2 m vor den Rand) und Geschwindigkeit für die Flugzeit f.flight bei der
 * Fallbeschleunigung g (m/s²).
 */
export function flipperShot(t: Track, f: Flipper, x: number, y: number, z: number, lat: number, g: number, out: { x: number; y: number; z: number; vx: number; vy: number; vz: number }): void {
  const room = Math.max(0, t.rh[f.seg] - 2);
  const l = Math.max(-room, Math.min(room, lat * FLIPPER_SPREAD));
  out.x = t.px[f.seg] - t.tz[f.seg] * l;
  out.z = t.pz[f.seg] + t.tx[f.seg] * l;
  out.y = f.y + l * t.bank[f.seg];
  const T = f.flight / 60;
  out.vx = (out.x - x) / T;
  out.vz = (out.z - z) / T;
  out.vy = (out.y - y) / T + 0.5 * g * T;
}

// --- Pilzbumper --------------------------------------------------------------------------------------------------

/** Ein Pilzbumper auf der Fahrbahn: Mitte (Meter) und Halbmesser des Schafts. */
export interface Pop {
  seg: number;
  lat: number;
  x: number;
  y: number;
  z: number;
  radius: number;
}

/** Halbmesser des Schafts (Meter), wenn nichts angegeben ist, und Höhe: wer höher fliegt, kommt darüber. */
export const POP_RADIUS = 2.4;
export const POP_HEIGHT = 2.6;
/** Er stößt mindestens so schnell ab (m/s) – ein harter Aufprall kommt zum Teil (POP_BACK) zurück. */
export const POP_KICK = 9;
export const POP_BACK = 0.7;
/** Gestreift: Wer mit weniger als diesem Anteil seines Tempos auf ihn zufährt (und schnell genug ist), bekommt Schub. */
export const POP_GRAZE = 0.4;
export const POP_GRAZE_SPEED = 12;

// --- Stahlkugel --------------------------------------------------------------------------------------------------

/**
 * Eine Stahlkugel: rollt in jedem Zyklus (period Ticks, versetzt um phase) einmal ihren Weg ab – Punkte (x, y, z) mit dem
 * Tempo an jedem Punkt (dazwischen gleichmäßig). y ist die Höhe der Kugelmitte. Danach liegt sie unsichtbar im Trog unter dem
 * Spielfeld, bis der nächste Zyklus beginnt. Mit every > 1 rollt sie nur in jedem every-ten Zyklus (Nummer slot) – Multiball.
 */
export interface Ball {
  n: number;
  x: Float64Array;
  y: Float64Array;
  z: Float64Array;
  /** Sekunden ab Beginn des Zyklus bis zum Punkt i. */
  at: Float64Array;
  /** Dauer eines Laufs (Sekunden). */
  duration: number;
  period: number;
  phase: number;
  radius: number;
  every: number;
  slot: number;
}

/** Halbmesser der Kugel (Meter), wenn nichts angegeben ist. */
export const BALL_RADIUS = 3.2;
/** So lange vorher kündigt sich ein Lauf an (Ticks): Lampen an den Stellen, wo sie die Fahrbahn quert. */
export const BALL_WARN = 90;

/** Baut eine Kugel aus der Beschreibung (Punkte [x, z, y, Tempo]; Takt in Sekunden). */
export function makeBall(points: number[][], period: number, phase: number, radius: number, every: number, slot: number): Ball {
  const n = points.length;
  const x = new Float64Array(n);
  const y = new Float64Array(n);
  const z = new Float64Array(n);
  const at = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    x[i] = points[i][0];
    z[i] = points[i][1];
    y[i] = points[i][2];
    if (i > 0) {
      const d = Math.hypot(x[i] - x[i - 1], z[i] - z[i - 1]);
      const v = Math.max(1, (points[i][3] + points[i - 1][3]) / 2);
      at[i] = at[i - 1] + d / v;
    }
  }
  return { n, x, y, z, at, duration: at[n - 1], period: Math.round(period * 60), phase: Math.round(phase * 60), radius, every: Math.max(1, every), slot };
}

/** Lage der Kugel zur Rennzeit time (Ticks): out gefüllt, true – oder false, wenn sie gerade nicht auf dem Spielfeld rollt. */
export function ballAt(b: Ball, time: number, out: { x: number; y: number; z: number; vx: number; vz: number }): boolean {
  if (time <= 0) return false;
  const k = time + b.phase;
  const cycle = Math.floor(k / b.period);
  if (b.every > 1 && ((cycle % b.every) + b.every) % b.every !== b.slot) return false;
  const c = (k - cycle * b.period) / 60;
  if (c >= b.duration) return false;
  let lo = 0;
  let hi = b.n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (b.at[mid] <= c) lo = mid;
    else hi = mid;
  }
  const span = b.at[hi] - b.at[lo];
  const f = span > 0 ? (c - b.at[lo]) / span : 0;
  out.x = b.x[lo] + (b.x[hi] - b.x[lo]) * f;
  out.y = b.y[lo] + (b.y[hi] - b.y[lo]) * f;
  out.z = b.z[lo] + (b.z[hi] - b.z[lo]) * f;
  out.vx = span > 0 ? (b.x[hi] - b.x[lo]) / span : 0;
  out.vz = span > 0 ? (b.z[hi] - b.z[lo]) / span : 0;
  return true;
}

/** Ticks bis zum nächsten Lauf der Kugel (0 = sie rollt gerade). */
export function ballUntil(b: Ball, time: number): number {
  const probe = { x: 0, y: 0, z: 0, vx: 0, vz: 0 };
  if (ballAt(b, time, probe)) return 0;
  const t0 = Math.max(1, time);
  for (let d = 0; d <= b.period * b.every; d++) {
    const c = (((t0 + d + b.phase) % b.period) + b.period) % b.period;
    if (c === 0 && ballAt(b, t0 + d, probe)) return t0 + d - time;
  }
  return Infinity;
}
