// Seifenblasen (Seifenwerk): Aus einem Düsenfeld in der Fahrbahn steigen große Seifenblasen. Wer darüberfährt, wird von
// einer eingeschlossen und schwebt in ihr einen festen Weg entlang – über das Laugenbecken hinauf auf die Galerie, quer
// über den Abfluss-Strudel –, bis sie an der Landung platzt.
//
// Der Weg ist die Mittellinie der Strecke von der Düse bis zur Landung (PathFeatures.blasen): Die Blase gleitet mit festem
// Tempo an ihr entlang (ohne Ringe dauert die Fahrt immer gleich lang), die Höhe folgt einem festen Bogen (blaseHeight) von der
// Fahrbahn an der Düse zur Fahrbahn an der Landung, in der Mitte um up Meter angehoben. Lenken verschiebt die Blase quer
// (BLASE_STEER m/s) – so trifft man die Pusteringe in der Bahn: Jeder durchflogene bläst die Blase schneller voran.
//
// Die Blase platzt
//   – an der Landung: das Kart setzt mit dem Tempo der Blase auf;
//   – wenn das Kart darin getroffen wird (Item, Strecke): es fällt – über einem Abgrund hinein, wie bei jeder Lücke;
//   – wenn ein Kart ohne Blase sie berührt (hostGame.ts, collideKarts) – erst, wenn sie fertig gewachsen ist (BLASE_GRACE).
// Zwei Blasen prallen dagegen sanft voneinander ab, wie echte Seifenblasen.
//
// Alles ist eine reine Funktion von Zustand und Eingabe (sim.ts: stepBlase) – Host, Vorhersage, Planer und KI rechnen
// dasselbe. Im Zustand stehen nur KartState.blase (Ticks in der Blase, 0 = keine) und KartState.blaseK (welche Blase, dazu
// die durchflogenen Ringe).

import type { Track } from './track';

/** Beschreibung in der Strecke (PathFeatures.blasen): at, to und rings[].at in Stützpunkt-Einheiten desselben Wegs. */
export interface BlaseDef {
  /** Beginn des Düsenfelds. */
  at: number;
  /** Wo die Blase platzt (Landung; dahinter muss Fahrbahn sein). */
  to: number;
  /** Länge des Düsenfelds in Metern (ohne Angabe BLASE_FIELD). */
  length?: number;
  /** Seitliche Mitte und halbe Breite des Düsenfelds (ohne Angabe bzw. 0: ganze Fahrbahn). */
  lat?: number;
  halfWidth?: number;
  /** So hoch hebt sich der Bogen in der Mitte über die Verbindung von Düse und Landung (Meter, ohne Angabe 2). */
  up?: number;
  /** So lange dauert die Fahrt von der Düse bis zur Landung (Sekunden). */
  time: number;
  /** Pusteringe in der Bahn: Stelle (Stützpunkt-Einheiten) und seitliche Lage (Meter). */
  rings?: { at: number; lat: number }[];
}

/** Eine Blasenbahn, wie sie gerechnet wird. */
export interface Blase {
  /** Erster Abschnitt des Düsenfelds, Anzahl der Abschnitte; seitliche Mitte und halbe Breite. */
  seg: number;
  count: number;
  lat: number;
  half: number;
  /** Abschnitt der Landung. */
  to: number;
  /** Weg vom Anfang des Düsenfelds bis zur Landung (Meter). */
  meters: number;
  /** Tempo der Blase längs (m/s). */
  speed: number;
  /** Hub des Bogens (m); Höhe der Fahrbahn an Düse und Landung. */
  up: number;
  y0: number;
  y1: number;
  /** Pusteringe: Meter ab dem Düsenfeld, seitliche Lage, Höhe der Mitte. */
  rings: { m: number; lat: number; y: number }[];
}

/** Halbmesser einer Blase um ein Kart (Meter) – für Berührungen und das Bild. */
export const BLASE_RADIUS = 1.9;
/** So schnell verschiebt Lenken die Blase quer (m/s). */
export const BLASE_STEER = 3.2;
/** So nah kommt die Mitte der Blase dem Fahrbahnrand (Meter). */
export const BLASE_MARGIN = 1.5;
/** So schnell steigt das Kart beim Einschließen höchstens zum Bogen hinauf (m/s). */
export const BLASE_RISE = 7;
/** So hoch schwebt das Kart über dem Bogen (Meter): An der Landung fällt es diese Handbreit auf die Fahrbahn. */
export const BLASE_FLOAT = 0.3;
/** Solange wächst eine Blase noch (Ticks) – erst danach bringt ein Kart ohne Blase sie zum Platzen. */
export const BLASE_GRACE = 30;
/** Länge eines Düsenfelds ohne Angabe (Meter). */
export const BLASE_FIELD = 6;
/** Pustering: halbe lichte Weite (Meter, quer und in der Höhe). */
export const BLASE_RING_HALF = 1.8;
/**
 * Jeder durchflogene Ring bläst die Blase so viel schneller voran (Anteil ihres Grundtempos) – bis zur Landung, und mit
 * diesem Tempo setzt das Kart auf. (Kein Turbo: Wer schneller ist, als er fahren kann, rollt einfach aus – vor der
 * Schwamm-Kette auf der Galerie kann die KI so wie gewohnt auf ihr Anlauftempo bremsen.)
 */
export const BLASE_RING_PUSH = 0.15;
/** KartState.blaseK: die unteren Bits sind die Nummer der Blasenbahn, darüber je ein Bit pro durchflogenem Ring. */
export const BLASE_INDEX = 15;
export const BLASE_RING_BIT = 16;

function smooth(u: number): number {
  const x = Math.max(0, Math.min(1, u));
  return x * x * (3 - 2 * x);
}

/** Höhe des Karts in der Blase, m Meter hinter dem Anfang des Düsenfelds. */
export function blaseHeight(b: Blase, m: number): number {
  const u = Math.max(0, Math.min(1, m / b.meters));
  return b.y0 + (b.y1 - b.y0) * smooth(u) + b.up * Math.sin(Math.PI * u) + BLASE_FLOAT;
}

/**
 * Baut eine Blasenbahn aus der Beschreibung. segAt: Abschnitt einer Stelle des Wegs (Stützpunkt-Einheiten), meters: Meter
 * ab Wegbeginn. rh: halbe Fahrbahnbreite. Die Abschnitte eines Wegs sind fortlaufend nummeriert (auf der Hauptstrecke
 * ringsum), step ist ihre Länge.
 */
export function buildBlase(t: Track, d: BlaseDef, segAt: (u: number) => number, meters: (u: number) => number, closed: boolean): Blase {
  const seg = segAt(d.at);
  const to = segAt(d.to);
  const n = t.n;
  const along = (a: number, b: number): number => (closed ? (((b - a) % n) + n) % n : b - a);
  const count = Math.max(1, Math.round((d.length ?? BLASE_FIELD) / t.step));
  const segs = along(seg, to);
  if (segs <= count) throw new Error(`${t.def.id}: Blasenbahn bei ${d.at} endet im Düsenfeld`);
  const dist = segs * t.step;
  const b: Blase = {
    seg,
    count,
    lat: d.lat ?? 0,
    half: d.halfWidth === undefined || d.halfWidth === 0 ? t.rh[seg] - 0.3 : d.halfWidth,
    to,
    meters: dist,
    speed: dist / d.time,
    up: d.up ?? 2,
    y0: t.py[seg],
    y1: t.py[to],
    rings: [],
  };
  const m0 = meters(d.at);
  for (const r of d.rings ?? []) {
    const m = meters(r.at) - m0;
    b.rings.push({ m, lat: r.lat, y: blaseHeight(b, m) + 0.6 });
  }
  return b;
}

/**
 * Düsenfeld unter dieser Stelle (Nummer in t.blasen) – −1, wenn dort keins liegt. delta = Abschnitte hinter dem Beginn des
 * Düsenfelds (dasselbe Wegstück), lat = seitliche Lage.
 */
export function blaseField(t: Track, seg: number, lat: number): number {
  for (let k = 0; k < t.blasen.length; k++) {
    const b = t.blasen[k];
    if (t.branchOf[b.seg] !== t.branchOf[seg]) continue;
    let d = seg - b.seg;
    if (t.branchOf[seg] < 0) d = ((d % t.n) + t.n) % t.n;
    if (d < 0 || d > b.count) continue;
    if (Math.abs(lat - b.lat) <= b.half + 0.5) return k;
  }
  return -1;
}

/** Wie weit (Meter) ist ein Kart auf Abschnitt seg (along Meter dahinter) auf dem Weg der Blase b? NaN = nicht auf ihm. */
export function blaseMeters(t: Track, b: Blase, seg: number, along: number): number {
  if (t.branchOf[b.seg] !== t.branchOf[seg]) return Number.NaN;
  let d = seg - b.seg;
  if (t.branchOf[seg] < 0) {
    d = ((d % t.n) + t.n) % t.n;
    if (d > t.n / 2) d -= t.n;
  }
  return d * t.step + along;
}

/** Zahl der durchflogenen Ringe in blaseK. */
export function blaseRings(blaseK: number): number {
  let n = 0;
  for (let k = blaseK >> 4; k > 0; k >>= 1) n += k & 1;
  return n;
}
