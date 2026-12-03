// Kulisse des Orgelwerks: das Innere einer haushohen Kirchenorgel an einem Konzertabend.
//
// Rundum das Gehäuse aus dunklem Nussholz mit goldenen Gesimsen und Pilastern. Zwischen je zwei Pilastern ein Prospekt:
// unten ein Pfeifenfeld, nach Länge gestaffelt (ein Turm – die längste Pfeife in der Mitte – im Wechsel mit einem
// Harfenfeld, außen die längsten), vor einem fast schwarzen Feldgrund, darüber vergoldete Schleierbretter und ein
// Gesims; auf der umlaufenden Galerie kleinere Felder, einige aus Kupfer oder Gold. Darüber hohe Kirchenfenster aus
// farbigem Glas, in der Nordwand eine Fensterrose; durch die Fenster der Ost- und Südwand fallen warme Lichtbahnen schräg
// in die Halle.
//
// Die Pfeifen sind aus Orgelmetall: hell silbrig mit kühlem Glanz (ein eigenes Material mit bläulichem Schimmer, damit
// das warme Licht der Halle sie nicht beige färbt, dazu ein Glanzstreif und eine dunkle Spiegelung), auf einem langen
// Kegelfuß; am Ansatz des Körpers das Labium – der dunkle Aufschnitt mit der leuchtenden Kernspalte, darüber das spitze
// Oberlabium, darunter das Unterlabium. In einem Feld stehen alle Münder auf einer Linie. Die Münder pulsen auf jedem
// Schlag des Takts (TAKT, aus der Rennzeit).
//
// In der Mitte der Steilkurve steht die 32-Fuß-Pfeife (GROSSE_PFEIFE). Den Pfeifenwald säumen Gehäusetürme: auf der
// Nordseite der Slalomstrecke hohe Türme mit Schleierwerk und Krone, auf der Südseite niedrige Felder auf Pfeifenstöcken;
// die Münder zeigen zur Fahrbahn. Auf der Windlade (dem Tunnel vor der Empore) ein Pfeifenstock. Hinter der Empore der
// riesige Spieltisch: drei Manuale, Registerknöpfe, das Notenpult mit dem Thema der Tastenbrücke (game/orgel.ts THEMA),
// die Orgelbank, das Pedal. Daneben heben und senken sich zwei Blasebälge im Takt (je zwei Takte ein Hub, gegenläufig).
// Unter der Decke schwingen drei Kronleuchter mit Kerzen; Staub tanzt im Licht. Auf dem Boden der Halle ein Tafelparkett
// mit Fries und Rauten, Windkanäle aus Eichenholz und Böcke mit Ersatzpfeifen.
//
// Reine Kulisse: nichts steht auf einer Fahrbahn (world.clearance). Alles mit festem Zufall.
//
// Zeichenaufrufe: Wände des Gehäuses, Zinnpfeifen, Holz und Gold samt Spieltisch (Toon), Pfeifenmünder und Kerzen
// (unbeleuchtet), Fenster und Lichtbahnen (additiv), zwei Blasebälge, je Kronleuchter Körper und Flammen = 13 (mit Kontur
// an Pfeifen und Holz 15). Auf niedriger Stufe weniger Pfeifen, keine Galeriefelder und keine Lichtbahnen.

import * as THREE from 'three';
import { EDGE_GAP, EDGE_TUNNEL, rightX, rightZ, type Track } from '../../game/track';
import { THEMA } from '../../game/orgel';
import { GROSSE_PFEIFE, TAKT } from '../../game/tracks/orgel';
import { MeshBuilder, seeded, shade, type RGB, type V3 } from '../build';
import type { FxSink } from '../fxApi';
import type { Life } from '../life';
import { cylT, face, type Xform } from '../mechanics/machineKit';
import { rgb, toonMaterial, withOutline } from '../toon';
import { TUNNEL_H, type World } from '../world';

const NUSS = rgb(0x4e2c1a);
const NUSS_2 = rgb(0x42261a);
const NUSS_D = rgb(0x2a180e);
/** Der Grund hinter einem Pfeifenfeld: fast schwarz, damit das Metall davor leuchtet. */
const FELDGRUND = rgb(0x170d08);
const EICHE = rgb(0x8a5a34);
const GOLD = rgb(0xe0b04a);
const GOLD_D = rgb(0xa8782a);
const GOLD_H = rgb(0xffd77a);
const MUND = rgb(0x1c1416);
const ELFENBEIN = rgb(0xf4ead2);
const EBENHOLZ = rgb(0x231a16);
const PORZELLAN = rgb(0xf6f0e2);
const LEDER = rgb(0xa8322a);
const LEDER_D = rgb(0x7a2018);
const PAPIER = rgb(0xf2e6c4);
const TINTE = rgb(0x2a1e1a);
const SAMT = rgb(0x6a1a22);
const MUND_GLUT = rgb(0xffc06a);
const FLAMME = rgb(0xffd890);
const KERZE = rgb(0xfff4dc);
/** Tafelparkett: heller Fries um jedes Feld, eine dunkle Raute in der Mitte; Deckel der Windkanäle. */
const FRIES = rgb(0x9a683a);
const RAUTE = rgb(0x2e1a10);
const KANAL_D = rgb(0x6c4426);

/**
 * Metall einer Pfeife: Glanzstreif, heller Ton, Mittelton, dunkle Spiegelung, Labien. kalt: Zinn – es kommt in das
 * eigene Material mit kühlem Schimmer; Gold und Kupfer zum Holz. goldLabium: vergoldete Labien auf Zinn.
 */
interface Metall {
  glanz: RGB;
  hell: RGB;
  mitte: RGB;
  dunkel: RGB;
  lippe: RGB;
  kalt: boolean;
  goldLabium?: boolean;
}
const ZINN: Metall = { glanz: rgb(0xf6f9ff), hell: rgb(0xccd4e0), mitte: rgb(0xa6b0be), dunkel: rgb(0x566072), lippe: rgb(0xeef2f8), kalt: true };
const ZINN_GL: Metall = { ...ZINN, lippe: rgb(0xf6c858), goldLabium: true };
const GOLDPF: Metall = { glanz: rgb(0xfff4c0), hell: rgb(0xf2c860), mitte: rgb(0xd6a442), dunkel: rgb(0x8a5c1c), lippe: rgb(0xffe49a), kalt: false };
const KUPFERPF: Metall = { glanz: rgb(0xffd6b0), hell: rgb(0xe8945a), mitte: rgb(0xc8723c), dunkel: rgb(0x70341a), lippe: rgb(0xf8b488), kalt: false };
/** Kühler Schimmer des Zinns (Eigenleuchten seines Materials). */
const ZINN_SCHIMMER = 0x3e6a8e;

/** Farbiges Glas der Kirchenfenster: Rubin, Kobalt, Gold, Smaragd, Violett. */
const GLAS: RGB[] = [rgb(0xb8182e), rgb(0x1e3cc0), rgb(0xe0a020), rgb(0x1a8a48), rgb(0x7a2aa8)];
/** Warme Lichtbahn am Fenster (additiv; sie läuft nach unten ins Dunkle aus). */
const LICHTBAHN = rgb(0x5a4020);
/** Richtung der Lichtbahnen: von hoch oben aus Südost schräg in die Halle. */
const LICHT_DIR: V3 = [-0.62, -0.5, -0.6];

const sub3 = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

/** Dreieck, sichtbar von der Seite out; entartete fallen weg. */
function triOut(mb: MeshBuilder, a: V3, b: V3, c: V3, out: V3, col: RGB): void {
  const u = sub3(b, a);
  const v = sub3(c, a);
  const n: V3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  if (n[0] * n[0] + n[1] * n[1] + n[2] * n[2] < 1e-12) return;
  if (n[0] * out[0] + n[1] * out[1] + n[2] * out[2] >= 0) mb.tri(a, b, c, col);
  else mb.tri(a, c, b, col);
}

/** Viereck a→b→c→d, sichtbar von der Seite out (auch mit einer entarteten Ecke, etwa einer Spitze). */
function quadOut(mb: MeshBuilder, a: V3, b: V3, c: V3, d: V3, out: V3, col: RGB): void {
  triOut(mb, a, b, c, out, col);
  triOut(mb, a, c, d, out, col);
}

/**
 * Ton einer Fläche des Pfeifenkörpers, phi in Grad vom Mund aus: vorn hell, rechts daneben der Glanzstreif, links zum Rand
 * hin erst der Mittelton, dann die dunkle Spiegelung – ein runder Körper, keine Klinge.
 */
function ton(m: Metall, phi: number): RGB {
  if (phi >= -20 && phi <= 14) return m.hell;
  if (phi > 14 && phi <= 62) return m.glanz;
  if (phi > 62 && phi <= 100) return m.hell;
  if (phi >= -100 && phi <= -62) return m.dunkel;
  return m.mitte;
}

/** Ein Rahmen für Felder und Gehäuse: s längs, d nach vorn (zur Seite der Münder), y Höhe. */
type Frame = (s: number, d: number, y: number) => V3;
/** Form eines Pfeifenfelds: Turm – die längste in der Mitte; Harfe – außen die längsten; flach – sacht fallend. */
type Form = 'turm' | 'harfe' | 'flach';
interface Top {
  s: number;
  top: number;
}

/** Kegelstumpf um die senkrechte Achse durch (x, z) von y0 (Halbmesser r0) bis y1 (r1). */
function frustum(mb: MeshBuilder, x: number, z: number, y0: number, y1: number, r0: number, r1: number, col: RGB, sides: number, cap?: RGB): void {
  for (let k = 0; k < sides; k++) {
    const a0 = (k / sides) * Math.PI * 2;
    const a1 = ((k + 1) / sides) * Math.PI * 2;
    const am = (a0 + a1) / 2;
    const p = (a: number, y: number, r: number): V3 => [x + Math.cos(a) * r, y, z + Math.sin(a) * r];
    face(mb, p(a0, y0, r0), p(a1, y0, r0), p(a1, y1, r1), p(a0, y1, r1), [Math.cos(am), 0, Math.sin(am)], k % 2 ? col : shade(col, 0.9));
    if (cap) face(mb, [x, y1, z], p(a0, y1, r1), p(a1, y1, r1), [x, y1, z], [0, 1, 0], cap);
  }
}

/** Liegender Zylinder von (ax, ay, az) bis (bx, by, bz), Halbmesser r; die Enden in der Farbe end (eine Ersatzpfeife). */
function lying(mb: MeshBuilder, ax: number, ay: number, az: number, bx: number, by: number, bz: number, r: number, col: RGB, end: RGB, sides: number): void {
  const L = Math.hypot(bx - ax, by - ay, bz - az);
  const u: V3 = [(bx - ax) / L, (by - ay) / L, (bz - az) / L];
  // Quer dazu: waagrecht (p) und darüber (q)
  const pl = Math.hypot(u[2], u[0]) || 1;
  const p: V3 = [-u[2] / pl, 0, u[0] / pl];
  const q: V3 = [u[1] * p[2] - u[2] * p[1], u[2] * p[0] - u[0] * p[2], u[0] * p[1] - u[1] * p[0]];
  const ring = (x: number, y: number, z: number, a: number): V3 => {
    const c = Math.cos(a) * r;
    const s = Math.sin(a) * r;
    return [x + p[0] * c + q[0] * s, y + p[1] * c + q[1] * s, z + p[2] * c + q[2] * s];
  };
  for (let k = 0; k < sides; k++) {
    const a0 = (k / sides) * Math.PI * 2;
    const a1 = ((k + 1) / sides) * Math.PI * 2;
    const am = (a0 + a1) / 2;
    const n: V3 = [p[0] * Math.cos(am) + q[0] * Math.sin(am), p[1] * Math.cos(am) + q[1] * Math.sin(am), p[2] * Math.cos(am) + q[2] * Math.sin(am)];
    face(mb, ring(ax, ay, az, a0), ring(bx, by, bz, a0), ring(bx, by, bz, a1), ring(ax, ay, az, a1), n, k % 2 ? col : shade(col, 0.9));
    face(mb, [ax, ay, az], ring(ax, ay, az, a0), ring(ax, ay, az, a1), [ax, ay, az], [-u[0], -u[1], -u[2]], end);
    face(mb, [bx, by, bz], ring(bx, by, bz, a0), ring(bx, by, bz, a1), [bx, by, bz], u, end);
  }
}

export function buildOrgelLife(world: World): Life {
  const t: Track = world.track;
  const hi = world.detail >= 2;
  const lo = world.detail === 0;
  const group = new THREE.Group();
  group.name = 'Orgelwerk – Kulisse';
  const rnd = seeded(2626);
  const disposables: { dispose(): void }[] = [];
  /** Holz, Gold, Kupfer, Spieltisch. */
  const mb = new MeshBuilder();
  /** Zinnpfeifen (eigenes Material mit kühlem Schimmer). */
  const metal = new MeshBuilder();
  /** Wände des Gehäuses (ohne Kontur: Von außen – in der Übersicht von oben – sieht man durch sie hindurch). */
  const wall = new MeshBuilder();
  const glow = new MeshBuilder();
  /** Fenster und Lichtbahnen: additiv, mit Farben je Ecke (die Bahnen laufen ins Dunkle aus). */
  const lichtPos: number[] = [];
  const lichtCol: number[] = [];
  const licht = (a: V3, ca: RGB, b: V3, cb: RGB, c: V3, cc: RGB): void => {
    lichtPos.push(...a, ...b, ...c);
    lichtCol.push(...ca, ...cb, ...cc);
  };
  const sides = lo ? 6 : 8;
  const free = (x: number, z: number, r: number): boolean => world.clearance(x, z) > r + 1.5;

  /**
   * Das Labium einer Pfeife (Halbmesser r), deren Fuß bei yj in den Körper übergeht; der Mund zeigt nach (nx, nz).
   * Oberlabium, Mund und Unterlabium liegen als gebogene Schilde auf dem Körper bzw. dem Fuß (footR: dessen Halbmesser
   * in der Höhe y).
   */
  const labium = (x: number, z: number, yj: number, r: number, nx: number, nz: number, m: Metall, footR: (y: number) => number): void => {
    const out = m.kalt && !m.goldLabium ? metal : mb;
    const w = r * 0.72;
    const mh = Math.max(0.2, r * 0.46);
    const up = w * 1.75;
    const dn = w * 1.1;
    const fs = hi && r > 1.3 ? [-1, -0.5, 0, 0.5, 1] : [-1, 0, 1];
    const L = 0.03 + r * 0.02;
    const sx = -nz;
    const sz = nx;
    const P = (f: number, y: number, rr: number, lift: number): V3 => {
      const q = f * w;
      const d = Math.sqrt(Math.max(rr * rr - q * q, 0)) + lift;
      return [x + nx * d + sx * q, y, z + nz * d + sz * q];
    };
    const pk = (f: number): number => Math.pow(1 - Math.abs(f), 0.75);
    const yb = yj + mh;
    const slit = Math.max(0.08, mh * 0.32);
    const low = shade(m.lippe, 0.86);
    for (let i = 0; i + 1 < fs.length; i++) {
      const f0 = fs[i];
      const f1 = fs[i + 1];
      const fm = (f0 + f1) / 2;
      const o: V3 = [nx + sx * fm * 0.7, 0, nz + sz * fm * 0.7];
      // Oberlabium: ein Spitzbogen über dem Mund
      quadOut(out, P(f0, yb, r, L), P(f1, yb, r, L), P(f1, yb + up * pk(f1), r, L), P(f0, yb + up * pk(f0), r, L), o, m.lippe);
      // Unterlabium: die Spitze zeigt nach unten in den Fuß
      const ya = yj - dn * pk(f0);
      const yc = yj - dn * pk(f1);
      quadOut(out, P(f0, yj, footR(yj), L), P(f1, yj, footR(yj), L), P(f1, yc, footR(yc), L), P(f0, ya, footR(ya), L), o, low);
      // Mund: der dunkle Aufschnitt, unten die leuchtende Kernspalte
      const g0 = f0 * 0.88;
      const g1 = f1 * 0.88;
      const lm = L * 1.6;
      quadOut(mb, P(g0, yj + slit, r, lm), P(g1, yj + slit, r, lm), P(g1, yb, r, lm), P(g0, yb, r, lm), o, MUND);
      quadOut(glow, P(g0, yj, r, lm), P(g1, yj, r, lm), P(g1, yj + slit, r, lm), P(g0, yj + slit, r, lm), o, MUND_GLUT);
    }
  };

  /**
   * Eine Orgelpfeife auf (x, y0, z), h lang: ein langer Kegelfuß (foot), darauf der Körper, oben offen; am Übergang das
   * Labium, der Mund zeigt nach (nx, nz). Je Fläche ein fester Ton (Glanzstreif, Spiegelung) – so glänzt das Metall
   * auch in Comic-Stufen.
   */
  const pfeife = (x: number, z: number, y0: number, r: number, h: number, nx: number, nz: number, m: Metall = ZINN, foot = Math.min(h * 0.18, 0.4 + r * 2), n = lo ? 6 : hi && r > 1.7 ? 12 : 8): void => {
    const out = m.kalt ? metal : mb;
    const yj = y0 + foot;
    const y1 = y0 + h;
    const rb = r * 0.5;
    const a0 = Math.atan2(nz, nx);
    const ring = (a: number, y: number, rr: number): V3 => [x + Math.cos(a) * rr, y, z + Math.sin(a) * rr];
    for (let k = 0; k < n; k++) {
      const am = a0 + (k / n) * Math.PI * 2;
      const aL = am - Math.PI / n;
      const aR = am + Math.PI / n;
      const deg = (k / n) * 360;
      const c = ton(m, deg > 180 ? deg - 360 : deg);
      const o: V3 = [Math.cos(am), 0, Math.sin(am)];
      quadOut(out, ring(aL, yj, r), ring(aR, yj, r), ring(aR, y1, r), ring(aL, y1, r), o, c);
      quadOut(out, ring(aL, y0, rb), ring(aR, y0, rb), ring(aR, yj, r), ring(aL, yj, r), o, shade(c, 0.86));
      // oben offen: das dunkle Innere
      triOut(mb, [x, y1, z], ring(aL, y1, r), ring(aR, y1, r), [0, 1, 0], MUND);
    }
    labium(x, z, yj, r, nx, nz, m, (y) => rb + (r - rb) * Math.min(1, Math.max(0, (y - y0) / foot)));
  };

  /**
   * Ein Pfeifenfeld im Rahmen P: n Pfeifen von s0 bis s1 in der Tiefe d, auf y0; nach Länge gestaffelt (form), alle
   * mit demselben Fuß – so stehen die Münder auf einer Linie. Gibt je Pfeife Lage und Oberkante zurück.
   */
  const feld = (P: Frame, nx: number, nz: number, s0: number, s1: number, d: number, y0: number, n: number, hLo: number, hHi: number, rLo: number, rHi: number, form: Form, m: Metall, foot = rLo * 2 + 0.4): Top[] => {
    const sp = (s1 - s0) / n;
    const tops: Top[] = [];
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      const e = n > 1 ? Math.abs(2 * u - 1) / (1 - 1 / n) : 0;
      const g = form === 'turm' ? 1 - e : form === 'harfe' ? e : 1 - 0.3 * e;
      const h = hLo + (hHi - hLo) * Math.pow(g, 1.15);
      const r = Math.min(sp * 0.42, rLo + (rHi - rLo) * g);
      const s = s0 + u * (s1 - s0);
      const [x, , z] = P(s, d, 0);
      pfeife(x, z, y0, r, h, nx, nz, m, foot);
      tops.push({ s, top: y0 + h });
    }
    return tops;
  };

  /**
   * Schleierbretter: vergoldetes Schnitzwerk über den Pfeifen eines Felds, in der Tiefe d vor den Pfeifen (sichtbar von
   * (nx, nz) aus). Es folgt den Oberkanten: über jeder Pfeife ein Bogen, dazwischen hängt es in Spitzen herab; unten
   * eine helle Kante, oben eine goldene Leiste und ein dunkles Gesims, auf einem Turm eine Krone. Gibt die Oberkante
   * des Gesimses zurück: an den Enden (a, b) und die höchste (top).
   */
  const schleier = (P: Frame, nx: number, nz: number, tops: Top[], s0: number, s1: number, d: number, crown: boolean): { a: number; b: number; top: number } => {
    const o: V3 = [nx, 0, nz];
    const n = tops.length;
    const sp = (s1 - s0) / n;
    const band = 1.6 + sp * 0.42;
    const arc = (i: number): number => tops[Math.max(0, Math.min(n - 1, i))].top + sp * 0.3;
    const tip = (i: number): number => Math.min(tops[Math.max(0, i - 1)].top, tops[Math.min(n - 1, i)].top) - sp * (i === 0 || i === n ? 0.12 : 0.42);
    const upGap = (i: number): number => Math.max(arc(i - 1), arc(i)) + band * 0.62;
    const upMid = (i: number): number => arc(i) + band;
    // die Kante unten und oben als Linienzug: Lücke, Pfeife, Lücke, …
    const lowPts: [number, number][] = [];
    const upPts: [number, number][] = [];
    for (let i = 0; i <= n; i++) {
      lowPts.push([s0 + i * sp, tip(i)]);
      upPts.push([s0 + i * sp, upGap(i)]);
      if (i < n) {
        lowPts.push([s0 + (i + 0.5) * sp, arc(i)]);
        upPts.push([s0 + (i + 0.5) * sp, upMid(i)]);
      }
    }
    let top = -Infinity;
    for (let j = 0; j + 1 < lowPts.length; j++) {
      const [sa, la] = lowPts[j];
      const [sb, lb] = lowPts[j + 1];
      const ua = upPts[j][1];
      const ub = upPts[j + 1][1];
      top = Math.max(top, ua + 2.4, ub + 2.4);
      quadOut(mb, P(sa, d, la), P(sb, d, lb), P(sb, d, ub), P(sa, d, ua), o, GOLD_D);
      quadOut(mb, P(sa, d + 0.04, la), P(sb, d + 0.04, lb), P(sb, d + 0.04, lb + 0.5), P(sa, d + 0.04, la + 0.5), o, GOLD_H);
      quadOut(mb, P(sa, d + 0.2, ua), P(sb, d + 0.2, ub), P(sb, d + 0.2, ub + 1), P(sa, d + 0.2, ua + 1), o, GOLD);
      quadOut(mb, P(sa, d + 0.35, ua + 1), P(sb, d + 0.35, ub + 1), P(sb, d + 0.35, ub + 2.4), P(sa, d + 0.35, ua + 2.4), o, NUSS_D);
    }
    // ein Durchbruch im Schnitzwerk über jeder Pfeife
    if (hi) {
      for (let i = 0; i < n; i++) {
        const mid = s0 + (i + 0.5) * sp;
        const hy = arc(i) + 0.5 + (band - 0.5) / 2;
        const q = Math.min(sp * 0.16, (band - 0.5) * 0.28);
        if (q > 0.3) quadOut(mb, P(mid - q, d + 0.06, hy), P(mid, d + 0.06, hy - q * 1.4), P(mid + q, d + 0.06, hy), P(mid, d + 0.06, hy + q * 1.4), o, NUSS_D);
      }
    }
    if (crown) {
      const i = n >> 1;
      const sc = s0 + (i + 0.5) * sp;
      const y = upMid(i) + 2.4;
      const wc = Math.max(sp * 0.9, (s1 - s0) * 0.16);
      quadOut(mb, P(sc - wc, d + 0.35, y), P(sc + wc, d + 0.35, y), P(sc, d + 0.35, y + wc * 1.2), P(sc, d + 0.35, y + wc * 1.2), o, GOLD);
      quadOut(mb, P(sc - wc * 0.5, d + 0.45, y + 0.5), P(sc + wc * 0.5, d + 0.45, y + 0.5), P(sc, d + 0.45, y + 0.5 + wc * 0.66), P(sc, d + 0.45, y + 0.5 + wc * 0.66), o, NUSS_D);
      top = Math.max(top, y + wc * 1.2);
    }
    return { a: upPts[0][1] + 2.4, b: upPts[upPts.length - 1][1] + 2.4, top };
  };

  /** Quader im Rahmen P: s0…s1 längs, d0…d1 in der Tiefe, y0…y1; oben die Farbe top. */
  const kasten = (P: Frame, ux: number, uz: number, nx: number, nz: number, s0: number, s1: number, d0: number, d1: number, y0: number, y1: number, col: RGB, top: RGB = col): void => {
    quadOut(mb, P(s0, d1, y0), P(s1, d1, y0), P(s1, d1, y1), P(s0, d1, y1), [nx, 0, nz], col);
    quadOut(mb, P(s0, d0, y0), P(s1, d0, y0), P(s1, d0, y1), P(s0, d0, y1), [-nx, 0, -nz], shade(col, 0.85));
    quadOut(mb, P(s0, d0, y0), P(s0, d1, y0), P(s0, d1, y1), P(s0, d0, y1), [-ux, 0, -uz], shade(col, 0.92));
    quadOut(mb, P(s1, d0, y0), P(s1, d1, y0), P(s1, d1, y1), P(s1, d0, y1), [ux, 0, uz], shade(col, 0.92));
    quadOut(mb, P(s0, d0, y1), P(s1, d0, y1), P(s1, d1, y1), P(s0, d1, y1), [0, 1, 0], top);
    quadOut(mb, P(s0, d0, y0), P(s1, d0, y0), P(s1, d1, y0), P(s0, d1, y0), [0, -1, 0], NUSS_D);
  };

  /** Ein Kirchenfenster (Lanzette) in der Wand: Scheiben aus farbigem Glas, oben ein Spitzbogen; im Rahmen P, d = 0.4. */
  const lanzette = (P: Frame, nx: number, nz: number, sc: number, W: number, yb: number, yt: number, k: number): void => {
    const o: V3 = [nx, 0, nz];
    const cols = 4;
    const rows = Math.max(4, Math.round((yt - yb) / 7.5));
    const gap = 0.32;
    const innen = [2, 0, 1, 2, 3, 0, 1, 2, 4, 0];
    const aussen = [1, 1, 0, 1, 1, 0, 1, 1, 0, 1];
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        const s0 = sc - W / 2 + (c * W) / cols + gap;
        const s1 = sc - W / 2 + ((c + 1) * W) / cols - gap;
        const y0 = yb + (r * (yt - yb)) / rows + gap;
        const y1 = yb + ((r + 1) * (yt - yb)) / rows - gap;
        const pal = c === 0 || c === cols - 1 ? aussen : innen;
        const col = GLAS[pal[(r + k) % pal.length]];
        const a = P(s0, 0.4, y0);
        const b = P(s1, 0.4, y0);
        const cc = P(s1, 0.4, y1);
        const dd = P(s0, 0.4, y1);
        licht(a, col, b, col, cc, col);
        licht(a, col, cc, col, dd, col);
      }
    }
    // Spitzbogen: zwei goldene Hälften, dazwischen ein Steg
    const ya = yt + W * 0.55;
    for (const side of [-1, 1]) {
      const e = sc + side * (W / 2 - gap);
      const m = sc + side * gap;
      licht(P(e, 0.4, yt + gap), GLAS[2], P(m, 0.4, yt + gap), GLAS[2], P(m, 0.4, ya - gap * 2), GLAS[2]);
    }
    // Laibung: ein goldener Rahmen in der Wand
    const fr = 1.1;
    const W2 = W / 2;
    quadOut(wall, P(sc - W2 - fr, 0.3, yb - fr), P(sc - W2, 0.3, yb - fr), P(sc - W2, 0.3, yt), P(sc - W2 - fr, 0.3, yt), o, GOLD_D);
    quadOut(wall, P(sc + W2, 0.3, yb - fr), P(sc + W2 + fr, 0.3, yb - fr), P(sc + W2 + fr, 0.3, yt), P(sc + W2, 0.3, yt), o, GOLD_D);
    quadOut(wall, P(sc - W2, 0.3, yb - fr), P(sc + W2, 0.3, yb - fr), P(sc + W2, 0.3, yb), P(sc - W2, 0.3, yb), o, EICHE);
    for (const side of [-1, 1]) {
      quadOut(wall, P(sc + side * (W2 + fr), 0.3, yt), P(sc + side * W2, 0.3, yt), P(sc, 0.3, ya), P(sc, 0.3, ya + fr * 1.6), o, GOLD_D);
    }
  };

  /** Eine Lichtbahn aus einem Fenster (Mitte sc, yb … yt, Breite W) in Richtung LICHT_DIR: zwei gekreuzte, weiche Bänder. */
  const lichtbahn = (P: Frame, sc: number, W: number, yb: number, yt: number): void => {
    const ym = (yb + yt) / 2;
    const len = (ym / -LICHT_DIR[1]) * 0.95;
    const at = (p: V3, f: number): V3 => [p[0] + LICHT_DIR[0] * len * f, p[1] + LICHT_DIR[1] * len * f, p[2] + LICHT_DIR[2] * len * f];
    const C = LICHTBAHN;
    const C2 = shade(LICHTBAHN, 0.6);
    const Z: RGB = [0, 0, 0];
    for (const [e0, mid, e1] of [
      [P(sc, 0.6, yt - 2), P(sc, 0.6, ym), P(sc, 0.6, yb + 2)],
      [P(sc - W / 2, 0.6, ym), P(sc, 0.6, ym), P(sc + W / 2, 0.6, ym)],
    ]) {
      // Querschnitt: am Rand dunkel, in der Mitte hell; längs: am Fenster hell, nach 45 % noch 60 %, am Ende dunkel.
      for (const [a, b, ca, cb] of [
        [0, 0.45, C, C2],
        [0.45, 1, C2, Z],
      ] as [number, number, RGB, RGB][]) {
        for (const e of [e0, e1]) {
          licht(at(e, a), Z, at(mid, a), ca, at(mid, b), cb);
          licht(at(e, a), Z, at(mid, b), cb, at(e, b), Z);
        }
      }
    }
  };

  // --- Grenzen der Halle ---
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < t.total; i++) {
    minX = Math.min(minX, t.px[i]);
    maxX = Math.max(maxX, t.px[i]);
    minZ = Math.min(minZ, t.pz[i]);
    maxZ = Math.max(maxZ, t.pz[i]);
  }
  const M = 85;
  const X0 = minX - M;
  const X1 = maxX + M;
  const Z0 = minZ - M;
  const Z1 = maxZ + M + 40;
  const H = 150;
  const GAL = 48;

  // --- Gehäuse: vier Wände mit Paneelen, Pilastern, Galerie und Gesims; davor die Prospekte, darüber Fenster ---
  // (Reihenfolge: Nord, Ost, Süd, West. Lichtbahnen fallen durch die Fenster der Ost- und Südwand.)
  const walls: [number, number, number, number][] = [
    [X0, Z0, X1, Z0],
    [X1, Z0, X1, Z1],
    [X1, Z1, X0, Z1],
    [X0, Z1, X0, Z0],
  ];
  const cx0 = (X0 + X1) / 2;
  const cz0 = (Z0 + Z1) / 2;
  for (let wi = 0; wi < walls.length; wi++) {
    const [ax, az, bx, bz] = walls[wi];
    const len = Math.hypot(bx - ax, bz - az);
    const ux = (bx - ax) / len;
    const uz = (bz - az) / len;
    // nach innen
    let nx = -uz;
    let nz = ux;
    if ((cx0 - ax) * nx + (cz0 - az) * nz < 0) {
      nx = -nx;
      nz = -nz;
    }
    const at = (s: number, d: number, y: number): V3 => [ax + ux * s + nx * d, y, az + uz * s + nz * d];
    const panel = 30;
    for (let s = 0; s < len; s += panel) {
      const e = Math.min(len, s + panel);
      const k = Math.round(s / panel);
      face(wall, at(s, 0, -2), at(e, 0, -2), at(e, 0, H), at(s, 0, H), [nx, 0, nz], k % 2 ? NUSS : NUSS_2);
    }
    // Galerie: eine Brüstung mit goldener Leiste
    face(wall, at(0, 12, GAL), at(len, 12, GAL), at(len, 0, GAL), at(0, 0, GAL), [0, 1, 0], NUSS_D);
    face(wall, at(0, 12, GAL - 3), at(len, 12, GAL - 3), at(len, 12, GAL + 1.5), at(0, 12, GAL + 1.5), [nx, 0, nz], GOLD_D);
    face(wall, at(0, 12, GAL - 3), at(len, 12, GAL - 3), at(len, 0, GAL - 3), at(0, 0, GAL - 3), [0, -1, 0], NUSS_D);
    // Gesims oben
    face(wall, at(0, 6, H - 8), at(len, 6, H - 8), at(len, 6, H - 4), at(0, 6, H - 4), [nx, 0, nz], GOLD);
    face(wall, at(0, 6, H - 8), at(len, 6, H - 8), at(len, 0, H - 8), at(0, 0, H - 8), [0, -1, 0], NUSS_D);
    // Pilaster mit goldenen Kapitellen
    const bay = 54;
    for (let s = bay; s < len - 10; s += bay) {
      for (const [y0, y1, c] of [
        [-2, GAL - 3, NUSS_D],
        [GAL + 1.5, H - 8, NUSS_D],
        [GAL - 8, GAL - 3, GOLD],
        [H - 14, H - 8, GOLD],
      ] as [number, number, RGB][]) {
        face(wall, at(s - 2.5, 3, y0), at(s + 2.5, 3, y0), at(s + 2.5, 3, y1), at(s - 2.5, 3, y1), [nx, 0, nz], c);
        face(wall, at(s - 2.5, 0, y0), at(s - 2.5, 3, y0), at(s - 2.5, 3, y1), at(s - 2.5, 0, y1), [-ux, 0, -uz], shade(c, 0.8));
        face(wall, at(s + 2.5, 3, y0), at(s + 2.5, 0, y0), at(s + 2.5, 0, y1), at(s + 2.5, 3, y1), [ux, 0, uz], shade(c, 0.8));
      }
    }
    // Pfeifenstöcke: ein Holzsockel unten an der Wand, auf dem die Pfeifen stehen
    face(wall, at(0, 12, 3), at(len, 12, 3), at(len, 12, -2), at(0, 12, -2), [nx, 0, nz], NUSS_D);
    face(wall, at(0, 12, 3), at(len, 12, 3), at(len, 0, 3), at(0, 0, 3), [0, 1, 0], EICHE);
    // Prospekte: je Feld zwischen zwei Pilastern unten ein Pfeifenfeld (Turm und Harfe im Wechsel) vor dunklem
    // Feldgrund mit Schleierbrettern und Gesims; auf der Galerie ein kleineres Feld in der Gegenform. In jedem zweiten
    // Feld darüber ein Kirchenfenster, in der Mitte der Nordwand die Fensterrose.
    const P: Frame = (s, d, y) => at(s, d, y);
    const edges = [0];
    for (let s = bay; s < len - 10; s += bay) edges.push(s);
    edges.push(len);
    const rose = wi === 0 ? Math.floor((edges.length - 1) / 2) : -1;
    for (let k = 0; k + 1 < edges.length; k++) {
      const s0 = edges[k] + 5.5;
      const s1 = edges[k + 1] - 5.5;
      if (s1 - s0 < 18) continue;
      const sc = (s0 + s1) / 2;
      const fenster = k % 2 === 0 || k === rose;
      // unten: Turm (vergoldete Labien) oder Harfe
      const form: Form = fenster ? 'turm' : 'harfe';
      const rHi = form === 'turm' ? 1.85 : 1.6;
      const hHi = form === 'turm' ? 34 : 31;
      const n = 2 * Math.floor((s1 - s0) / (lo ? 7 : hi ? 4.6 : 5.2) / 2) + 1;
      const dp = 6 + rHi;
      const ok = [s0, sc, s1].every((s) => {
        const [x, , z] = P(s, dp, 0);
        return world.clearance(x, z) > rHi + 2;
      });
      if (ok) {
        const tops = feld(P, nx, nz, s0, s1, dp, 3, n, form === 'turm' ? 15 : 17, hHi, 1.15, rHi, form, form === 'turm' ? ZINN_GL : ZINN);
        const sch = schleier(P, nx, nz, tops, s0, s1, dp + rHi + 0.6, false);
        face(wall, at(s0 - 1, 0.5, 3), at(s1 + 1, 0.5, 3), at(s1 + 1, 0.5, sch.top + 1), at(s0 - 1, 0.5, sch.top + 1), [nx, 0, nz], FELDGRUND);
      }
      // Galerie: kleinere Felder, einige aus Kupfer oder Gold; unter einem Fenster ein niedriges Harfenfeld ohne Schleier
      if (!lo) {
        const gForm: Form = fenster ? 'harfe' : 'turm';
        const gn = 2 * Math.floor((s1 - s0) / (hi ? 6 : 7) / 2) + 1;
        const gm = k % 4 === 1 ? KUPFERPF : k % 4 === 3 ? GOLDPF : ZINN;
        const ghHi = fenster ? 24 : 32;
        const tops = feld(P, nx, nz, s0, s1, 5, GAL, gn, fenster ? 8 : 11, ghHi, 0.75, 1.25, gForm, gm);
        if (!fenster) {
          const sch = schleier(P, nx, nz, tops, s0, s1, 5 + 1.25 + 0.6, true);
          face(wall, at(s0 - 1, 0.5, GAL), at(s1 + 1, 0.5, GAL), at(s1 + 1, 0.5, sch.top), at(s0 - 1, 0.5, sch.top), [nx, 0, nz], FELDGRUND);
        }
      }
      // Fenster: Lanzette (bzw. die Rose); durch die Fenster der Ost- und Südwand fällt Licht
      if (k === rose) {
        const R = Math.min(22, (s1 - s0) / 2 - 2);
        const yR = 102;
        const ring = (a: number, rr: number, d = 0.4): V3 => P(sc + Math.cos(a) * rr, d, yR + Math.sin(a) * rr);
        // Mitte aus Gold, ein Kranz aus acht Blättern, außen sechzehn Felder; dazwischen bleibt die Wand (Bleiruten)
        const segs: [number, number, number, (j: number) => RGB][] = [
          [0, R * 0.17, 12, () => GLAS[2]],
          [R * 0.21, R * 0.55, 8, (j) => GLAS[j % 2 ? 1 : 0]],
          [R * 0.59, R * 0.95, 16, (j) => GLAS[[1, 2, 1, 0, 1, 3, 1, 4][j % 8]]],
        ];
        for (const [r0, r1, m, colOf] of segs) {
          const g = r0 > 0 ? 0.035 : 0;
          for (let j = 0; j < m; j++) {
            const a0 = (j / m) * Math.PI * 2 + g;
            const a1 = ((j + 1) / m) * Math.PI * 2 - g;
            const col = colOf(j);
            licht(ring(a0, r0), col, ring(a1, r0), col, ring(a1, r1), col);
            licht(ring(a0, r0), col, ring(a1, r1), col, ring(a0, r1), col);
          }
        }
        for (let j = 0; j < 32; j++) {
          const a0 = (j / 32) * Math.PI * 2;
          const a1 = ((j + 1) / 32) * Math.PI * 2;
          quadOut(wall, ring(a0, R, 0.3), ring(a1, R, 0.3), ring(a1, R + 2, 0.3), ring(a0, R + 2, 0.3), [nx, 0, nz], j % 2 ? GOLD : GOLD_D);
        }
      } else if (fenster) {
        const W = 16;
        const yb = GAL + 18;
        const yt = H - 32;
        lanzette(P, nx, nz, sc, W, yb, yt, k + wi);
        if (!lo && (wi === 1 || wi === 2)) lichtbahn(P, sc, W, yb, yt);
      }
    }
  }

  // --- Die 32-Fuß-Pfeife in der Mitte der Steilkurve ---
  {
    const { x, z } = GROSSE_PFEIFE;
    const y0 = world.groundY(x, z);
    const r = 8;
    const foot = 22;
    const n = lo ? 12 : 20;
    // Zwei Münder, nach Osten und nach Westen, mit vergoldeten Labien; oben zwei goldene Ringe
    pfeife(x, z, y0, r, 112, 1, 0, ZINN_GL, foot, n);
    labium(x, z, y0 + foot, r, -1, 0, ZINN_GL, (y) => r * 0.5 + r * 0.5 * Math.min(1, Math.max(0, (y - y0) / foot)));
    for (const y of [y0 + 70, y0 + 106]) frustum(mb, x, z, y, y + 2.5, r * 1.04, r * 1.04, GOLD, n);
  }

  // --- Pfeifenwald: Gehäusetürme links und rechts der Slalomstrecke ---
  // Auf der Nordseite hohe Türme (Turm und Harfe im Wechsel) mit Pfosten, Schleierwerk vorn und hinten, Gesims und
  // Krone; auf der Südseite niedrige Felder auf Pfeifenstöcken, einige aus Kupfer oder Gold. Die Münder zeigen zur
  // Fahrbahn. (Eigener Zufall: Die Kulisse dahinter bleibt, wie sie war.)
  {
    const rw = seeded(2628);
    const kinds = [
      { form: 'turm' as Form, n: 5, sp: 5.4, hLo: 28, hHi: 50, rLo: 1.5, rHi: 2.3, foot: 3.6, m: ZINN_GL, big: true },
      { form: 'harfe' as Form, n: hi ? 7 : 5, sp: 3.8, hLo: 22, hHi: 38, rLo: 1.2, rHi: 1.6, foot: 3, m: ZINN, big: true },
      { form: 'turm' as Form, n: 5, sp: 2.8, hLo: 9, hHi: 19, rLo: 0.75, rHi: 1.15, foot: 1.9, m: ZINN, big: false },
    ];
    const smallMetal = [ZINN, KUPFERPF, ZINN, GOLDPF];
    const lastEnd = [-Infinity, -Infinity];
    const placed = [0, 0];
    let run = 0;
    for (let i = 1; i < t.n; i++) {
      run += Math.hypot(t.px[i] - t.px[i - 1], t.pz[i] - t.pz[i - 1]);
      if (t.px[i] < 12 || t.px[i] > 175 || t.pz[i] < 40 || t.pz[i] > 80) continue;
      for (let si = 0; si < 2; si++) {
        const side = si === 0 ? 1 : -1;
        const rx = rightX(t, i) * side;
        const rz = rightZ(t, i) * side;
        const big = rz < 0;
        const kind = big ? kinds[placed[si] % 2] : kinds[2];
        const L = kind.n * kind.sp;
        if (run - L / 2 < lastEnd[si] + (big ? 7 : 10)) continue;
        const D = 2 * kind.rHi + 3;
        const ux = t.tx[i];
        const uz = t.tz[i];
        // Münder zur Fahrbahn: vorn (d > 0) ist die Seite zur Strecke
        const nx = -rx;
        const nz = -rz;
        let frame: Frame | null = null;
        for (let j = 0; j < 4 && !frame; j++) {
          const lat = t.wh[i] + 3 + D / 2 + j * 3.5 + rw() * 2;
          const cx = t.px[i] + rx * lat;
          const cz = t.pz[i] + rz * lat;
          const F: Frame = (s, d, y) => [cx + ux * s + nx * d, y, cz + uz * s + nz * d];
          let ok = true;
          for (const s of [-L / 2 - 2, -L / 4, 0, L / 4, L / 2 + 2]) {
            for (const d of [-D / 2, 0, D / 2]) {
              const [x, , z] = F(s, d, 0);
              if (world.clearance(x, z) < 1.5) ok = false;
            }
          }
          if (ok) frame = F;
        }
        if (!frame) continue;
        const F = frame;
        const [gx, , gz] = F(0, 0, 0);
        const y0 = world.groundY(gx, gz);
        const s0 = -L / 2;
        const s1 = L / 2;
        const plinth = kind.big ? 3.5 : 2.2;
        const m = kind.big ? kind.m : smallMetal[placed[si] % smallMetal.length];
        const form: Form = kind.big ? kind.form : placed[si] % 2 ? 'harfe' : 'turm';
        // Pfeifenstock: dunkler Kasten mit goldener Leiste vorn und hinten
        kasten(F, ux, uz, nx, nz, s0 - 1, s1 + 1, -D / 2, D / 2, y0, y0 + plinth, NUSS, EICHE);
        for (const d of [D / 2 + 0.05, -D / 2 - 0.05]) {
          quadOut(mb, F(s0 - 1, d, y0 + plinth - 0.6), F(s1 + 1, d, y0 + plinth - 0.6), F(s1 + 1, d, y0 + plinth), F(s0 - 1, d, y0 + plinth), [nx * Math.sign(d), 0, nz * Math.sign(d)], GOLD);
        }
        const hHi = kind.hHi + (kind.big ? rw() * 6 : rw() * 4);
        const tops = feld(F, nx, nz, s0, s1, 0, y0 + plinth, kind.n, kind.hLo, hHi, kind.rLo, kind.rHi, form, m, kind.foot);
        if (kind.big) {
          // Gehäuse: Schleierwerk in der Ebene der Pfeifen, nach vorn und nach hinten (es folgt den Pfeifen, auf dem Turm
          // eine Krone; zwei Bretter hintereinander zeigten schräg von vorn das hintere als dunkle Kontur), an den Enden je
          // ein Pfosten bis unter das Gesims, oben ein goldener Knauf
          const dS = 0.03;
          const sch = schleier(F, nx, nz, tops, s0, s1, dS, form === 'turm');
          schleier((s, d, y) => F(-s, -d, y), -nx, -nz, [...tops].reverse().map((q) => ({ s: -q.s, top: q.top })), s0, s1, dS, form === 'turm');
          for (const [a, b, y1] of [
            [s0 - 2.2, s0 - 0.4, sch.a],
            [s1 + 0.4, s1 + 2.2, sch.b],
          ]) {
            kasten(F, ux, uz, nx, nz, a, b, -D / 2 + 0.4, D / 2 - 0.4, y0 + plinth, y1 + 0.6, NUSS_D, GOLD);
            quadOut(mb, F(a + 0.3, D / 2 - 0.35, y0 + plinth), F(b - 0.3, D / 2 - 0.35, y0 + plinth), F(b - 0.3, D / 2 - 0.35, y1), F(a + 0.3, D / 2 - 0.35, y1), [nx, 0, nz], GOLD_D);
            const [px, , pz] = F((a + b) / 2, 0, 0);
            frustum(mb, px, pz, y1 + 0.6, y1 + 3.2, 1.1, 0.2, GOLD, 6);
          }
        }
        lastEnd[si] = run + L / 2;
        placed[si]++;
      }
    }
  }

  // --- Orchestergraben: Stühle und Notenpulte auf dem Grund unter der Paukenkette ---
  {
    let n = 0;
    for (let i = 0; i < t.n && n < (lo ? 8 : 18); i += 5) {
      if ((t.edge[i] & EDGE_GAP) === 0 || t.branchOf[i] >= 0) continue;
      for (const lat of [-5, 0, 5]) {
        if (rnd() < 0.35) continue;
        const x = t.px[i] + rightX(t, i) * (lat + (rnd() - 0.5) * 2);
        const z = t.pz[i] + rightZ(t, i) * (lat + (rnd() - 0.5) * 2);
        const y = world.groundY(x, z);
        const fx2 = t.tx[i];
        const fz2 = t.tz[i];
        // Stuhl (Sitz, Lehne) und davor ein Pult mit Blatt
        const T: Xform = (a, b, c) => [x + a, y + b, z + c];
        cylT(mb, T, 0, 0, 0.08, 0, 1.1, NUSS_D, undefined, 4);
        const seat = (a: number, b: number): V3 => [x + fx2 * a - fz2 * b, y + 1.1, z + fz2 * a + fx2 * b];
        face(mb, seat(-0.5, -0.5), seat(0.5, -0.5), seat(0.5, 0.5), seat(-0.5, 0.5), [0, 1, 0], SAMT);
        const back = (a: number, h: number): V3 => [x - fx2 * 0.5 - fz2 * a, y + h, z - fz2 * 0.5 + fx2 * a];
        face(mb, back(-0.5, 1.1), back(0.5, 1.1), back(0.5, 2.2), back(-0.5, 2.2), [fx2, 0, fz2], NUSS);
        const sx = x + fx2 * 1.4;
        const sz = z + fz2 * 1.4;
        const S: Xform = (a, b, c) => [sx + a, y + b, sz + c];
        cylT(mb, S, 0, 0, 0.05, 0, 1.4, NUSS_D, undefined, 4);
        const desk = (a: number, h: number, d: number): V3 => [sx - fz2 * a + fx2 * d, y + h, sz + fx2 * a + fz2 * d];
        face(mb, desk(-0.45, 1.3, 0), desk(0.45, 1.3, 0), desk(0.45, 1.9, 0.25), desk(-0.45, 1.9, 0.25), [-fx2, 0.4, -fz2], PAPIER);
        n++;
      }
    }
  }

  // --- Windlade: ein Pfeifenstock auf dem Tunnel vor der Empore ---
  for (let i = 0; i < t.n; i += 4) {
    if ((t.edge[i] & EDGE_TUNNEL) === 0) continue;
    for (const lat of [-4.5, -1.5, 1.5, 4.5]) {
      const r = 0.45 + 0.35 * rnd();
      const x = t.px[i] + rightX(t, i) * lat;
      const z = t.pz[i] + rightZ(t, i) * lat;
      pfeife(x, z, t.py[i] + TUNNEL_H + 1, r, 3 + 9 * rnd(), t.tx[i], t.tz[i], ZINN);
    }
  }

  // --- Der Spieltisch hinter der Empore ---
  {
    const cx = -100;
    const cz = Math.max(maxZ + 48, 212);
    const y0 = world.groundY(cx, cz);
    // Rahmen: x quer (Osten), y hoch, z nach hinten (vom Spieler weg, also +z)
    const P: Xform = (x, y, z) => [cx + x, y0 + y, cz + z];
    const box = (x0: number, x1: number, y1: number, y2: number, z0: number, z1: number, c: RGB, top?: RGB): void => {
      const lo4 = [P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)];
      const hi4 = [P(x0, y2, z0), P(x1, y2, z0), P(x1, y2, z1), P(x0, y2, z1)];
      const outs: V3[] = [
        [0, 0, -1],
        [1, 0, 0],
        [0, 0, 1],
        [-1, 0, 0],
      ];
      for (let s = 0; s < 4; s++) face(mb, lo4[s], lo4[(s + 1) % 4], hi4[(s + 1) % 4], hi4[s], outs[s], c);
      face(mb, hi4[0], hi4[1], hi4[2], hi4[3], [0, 1, 0], top ?? c);
    };
    // Unterbau, Wangen und Rückwand
    box(-30, 30, 0, 7, 4, 30, NUSS);
    box(-34, -30, 0, 20, -2, 30, NUSS_2, GOLD);
    box(30, 34, 0, 20, -2, 30, NUSS_2, GOLD);
    box(-30, 30, 7, 26, 22, 30, NUSS_2, GOLD);
    // Drei Manuale, nach hinten ansteigend: Untertasten aus Elfenbein, Obertasten aus Ebenholz
    const keysPerManual = lo ? 28 : 42;
    for (let m = 0; m < 3; m++) {
      const y = 8 + m * 1.6;
      const z0 = 6 + m * 4.2;
      box(-29, 29, y - 1.2, y, z0, z0 + 4.4, NUSS_D);
      const w = 56 / keysPerManual;
      for (let k = 0; k < keysPerManual; k++) {
        const x = -28 + k * w;
        box(x + 0.06, x + w - 0.06, y, y + 0.45, z0 - 0.2, z0 + 4.2, ELFENBEIN);
        const pc = k % 7;
        if (pc !== 2 && pc !== 6 && k + 1 < keysPerManual) box(x + w * 0.62, x + w * 1.38, y + 0.45, y + 0.95, z0 + 1.6, z0 + 4.2, EBENHOLZ);
      }
    }
    // Registerknöpfe an den Wangen: weiße Köpfe auf dunklen Stielen
    for (const side of [-1, 1]) {
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 3; c++) {
          const x = side * (30 + 0.1);
          const y = 10 + r * 2.6;
          const z = 6 + c * 3.2;
          const T: Xform = (a, b, d) => [cx + x - side * b, y0 + y + a, cz + z + d];
          cylT(mb, T, 0, 0, 0.3, 0, 1.2, EBENHOLZ, EBENHOLZ, 6);
          cylT(mb, T, 0, 0, 0.75, 1.2, 1.6, PORZELLAN, PORZELLAN, 8);
        }
      }
    }
    // Notenpult mit dem Thema der Tastenbrücke
    const pz0 = 20;
    box(-14, 14, 26, 27, pz0 - 3, pz0 + 1, NUSS_D);
    const sheet = (u: number, v: number, d = 0): V3 => P(-12 + u * 24, 27 + v * 9, pz0 - 2.2 + v * 2.2 - d);
    face(mb, sheet(0, 0), sheet(1, 0), sheet(1, 1), sheet(0, 1), [0, 0.2, -1], PAPIER);
    for (const sys of [0.18, 0.62]) {
      for (let l = 0; l < 5; l++) {
        const v = sys + l * 0.05;
        face(mb, sheet(0.04, v, 0.03), sheet(0.96, v, 0.03), sheet(0.96, v + 0.008, 0.03), sheet(0.04, v + 0.008, 0.03), [0, 0.2, -1], TINTE);
      }
    }
    THEMA.forEach((m, i) => {
      const row = i < 11 ? 0 : 1;
      const u = 0.08 + ((i % 11) / 11) * 0.88;
      const v = (row === 0 ? 0.62 : 0.18) + ((m - 72) / 2) * 0.025;
      face(mb, sheet(u, v - 0.02, 0.05), sheet(u + 0.035, v - 0.02, 0.05), sheet(u + 0.035, v + 0.02, 0.05), sheet(u, v + 0.02, 0.05), [0, 0.2, -1], TINTE);
    });
    // Orgelbank mit Samtpolster, davor das Pedal
    box(-18, 18, 0, 5, -10, -5, NUSS);
    box(-18, 18, 5, 5.6, -10, -5, SAMT);
    for (let k = 0; k < (lo ? 10 : 20); k++) {
      const x = -26 + k * 2.7;
      box(x, x + 2, 0, 0.8, -4, 3, k % 3 === 2 ? EBENHOLZ : EICHE);
    }
    // Zwei Leuchter auf den Wangen
    for (const side of [-1, 1]) {
      const T: Xform = (a, b, d) => [cx + side * 32 + a, y0 + b, cz + 4 + d];
      cylT(mb, T, 0, 0, 0.5, 20, 23, GOLD, GOLD, 8);
      cylT(mb, T, 0, 0, 0.35, 23, 26, KERZE, KERZE, 6);
      cylT(glow, T, 0, 0, 0.3, 26.1, 27.4, FLAMME, FLAMME, 6);
    }
  }

  // --- Boden der Halle: Tafelparkett, Windkanäle, Ersatzpfeifen ---
  // Die großen freien Flächen zwischen den Fahrbahnen: ein Tafelparkett aus großen Feldern mit hellem Fries und einer
  // Raute in der Mitte; darauf Windkanäle aus Eichenholz (vom Gebläse zu den Pfeifen, mit Messingbändern) und Böcke mit
  // Ersatzpfeifen. (Eigener Zufall: Die Kulisse davor bleibt, wie sie war.)
  {
    const rf = seeded(2627);
    const fy = (x: number, z: number): number => world.groundY(x, z) + 0.06;
    const flat = (pts: [number, number][], col: RGB): void => {
      const v = pts.map(([x, z]): V3 => [x, fy(x, z), z]);
      face(wall, v[0], v[1], v[2], v[3], [0, 1, 0], col);
    };
    // Tafelparkett: Felder von C m, nur wo das ganze Feld frei liegt.
    const C = lo ? 24 : 16;
    const fr = 0.45;
    for (let x = X0 + 4; x + C < X1 - 4; x += C) {
      for (let z = Z0 + 4; z + C < Z1 - 4; z += C) {
        const mx = x + C / 2;
        const mz = z + C / 2;
        if (world.clearance(mx, mz) < C * 0.72 + 2) continue;
        flat([[x, z], [x + C, z], [x + C, z + fr], [x, z + fr]], FRIES);
        flat([[x, z + C - fr], [x + C, z + C - fr], [x + C, z + C], [x, z + C]], FRIES);
        flat([[x, z + fr], [x + fr, z + fr], [x + fr, z + C - fr], [x, z + C - fr]], FRIES);
        flat([[x + C - fr, z + fr], [x + C, z + fr], [x + C, z + C - fr], [x + C - fr, z + C - fr]], FRIES);
        const d = C * 0.22;
        flat([[mx - d, mz], [mx, mz - d], [mx + d, mz], [mx, mz + d]], RAUTE);
        if (!lo) flat([[mx - d * 0.4, mz], [mx, mz - d * 0.4], [mx + d * 0.4, mz], [mx, mz + d * 0.4]], GOLD_D);
      }
    }
    // Windkanäle: lange Kästen auf dem Boden, längs oder quer zur Halle.
    const box = (x0: number, z0: number, x1: number, z1: number, h: number, wdt: number): void => {
      const len = Math.hypot(x1 - x0, z1 - z0);
      const ux = (x1 - x0) / len;
      const uz = (z1 - z0) / len;
      const px = -uz * (wdt / 2);
      const pz = ux * (wdt / 2);
      const y = world.groundY((x0 + x1) / 2, (z0 + z1) / 2);
      const P = (a: number, s: number, yy: number): V3 => [x0 + ux * a + px * s, y + yy, z0 + uz * a + pz * s];
      face(mb, P(0, -1, 0), P(len, -1, 0), P(len, -1, h), P(0, -1, h), [-px, 0, -pz], EICHE);
      face(mb, P(0, 1, 0), P(len, 1, 0), P(len, 1, h), P(0, 1, h), [px, 0, pz], EICHE);
      face(mb, P(0, -1, h), P(len, -1, h), P(len, 1, h), P(0, 1, h), [0, 1, 0], KANAL_D);
      face(mb, P(0, -1, 0), P(0, 1, 0), P(0, 1, h), P(0, -1, h), [-ux, 0, -uz], NUSS);
      face(mb, P(len, -1, 0), P(len, 1, 0), P(len, 1, h), P(len, -1, h), [ux, 0, uz], NUSS);
      // Messingbänder rundum
      for (let a = 2; a < len - 1; a += 5) {
        const e = 0.18;
        face(mb, P(a, -1.02, 0), P(a + e, -1.02, 0), P(a + e, -1.02, h + 0.02), P(a, -1.02, h + 0.02), [-px, 0, -pz], GOLD);
        face(mb, P(a, 1.02, 0), P(a + e, 1.02, 0), P(a + e, 1.02, h + 0.02), P(a, 1.02, h + 0.02), [px, 0, pz], GOLD);
        face(mb, P(a, -1.02, h + 0.02), P(a + e, -1.02, h + 0.02), P(a + e, 1.02, h + 0.02), P(a, 1.02, h + 0.02), [0, 1, 0], GOLD);
      }
    };
    let ducts = 0;
    for (let tries = 0; tries < 400 && ducts < (lo ? 5 : 12); tries++) {
      const x = X0 + 12 + rf() * (X1 - X0 - 24);
      const z = Z0 + 12 + rf() * (Z1 - Z0 - 24);
      const len = 20 + rf() * 26;
      const along = rf() < 0.5;
      const x1 = along ? x + len : x;
      const z1 = along ? z : z + len;
      if (x1 > X1 - 12 || z1 > Z1 - 12) continue;
      let ok = true;
      for (let a = 0; a <= len && ok; a += 4) ok = free(along ? x + a : x, along ? z : z + a, 3);
      if (!ok) continue;
      box(x, z, x1, z1, 1.6 + rf() * 0.8, 2.2 + rf() * 0.8);
      ducts++;
    }
    // Ersatzpfeifen: zwei Böcke, darauf vier bis sechs liegende Pfeifen aus Zinn (offen: die Enden dunkel).
    let racks = 0;
    for (let tries = 0; tries < 300 && racks < (lo ? 4 : 10); tries++) {
      const x = X0 + 10 + rf() * (X1 - X0 - 20);
      const z = Z0 + 10 + rf() * (Z1 - Z0 - 20);
      if (!free(x, z, 9)) continue;
      const a = rf() * Math.PI;
      const ux = Math.cos(a);
      const uz = Math.sin(a);
      const len = 8 + rf() * 8;
      const y = world.groundY(x, z);
      for (const s of [-0.32, 0.32]) {
        const bx = x + ux * s * len;
        const bz = z + uz * s * len;
        const T: Xform = (p, q, r) => [bx + p, y + q, bz + r];
        cylT(mb, T, -uz * 1.2, ux * 1.2, 0.12, 0, 1.6, NUSS_D, undefined, 4);
        cylT(mb, T, uz * 1.2, -ux * 1.2, 0.12, 0, 1.6, NUSS_D, undefined, 4);
      }
      const count = 4 + Math.floor(rf() * 3);
      for (let k = 0; k < count; k++) {
        const r = 0.28 + rf() * 0.22;
        const off = (k - (count - 1) / 2) * 0.62;
        const cx = x - uz * off;
        const cz = z + ux * off;
        const l2 = (len / 2) * (0.75 + rf() * 0.25);
        lying(metal, cx - ux * l2, y + 1.6 + r, cz - uz * l2, cx + ux * l2, y + 1.6 + r, cz + uz * l2, r, k % 2 ? ZINN.hell : ZINN.mitte, ZINN.dunkel, sides);
      }
      racks++;
    }
  }

  // --- Feststehendes zusammenfügen ---
  const wallGeo = wall.build();
  const wallMesh = new THREE.Mesh(wallGeo, toonMaterial({ vertexColors: true }));
  wallMesh.name = 'Orgelgehäuse – Wände';
  group.add(wallMesh);
  disposables.push(wallGeo, wallMesh.material as THREE.Material);
  const geo = mb.build();
  const solid = new THREE.Mesh(geo, toonMaterial({ vertexColors: true }));
  solid.name = 'Holz, Gold und Spieltisch';
  if (hi) withOutline(solid, 0.06);
  group.add(solid);
  disposables.push(geo, solid.material as THREE.Material);
  const metalGeo = metal.build();
  const tin = new THREE.Mesh(metalGeo, toonMaterial({ vertexColors: true, emissive: ZINN_SCHIMMER, emissiveIntensity: 0.8 }));
  tin.name = 'Zinnpfeifen';
  if (hi) withOutline(tin, 0.045);
  group.add(tin);
  disposables.push(metalGeo, tin.material as THREE.Material);
  const glowGeo = glow.build();
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const glowMesh = new THREE.Mesh(glowGeo, glowMat);
  glowMesh.name = 'Pfeifenmünder';
  group.add(glowMesh);
  disposables.push(glowGeo, glowMat);
  // Fenster und Lichtbahnen: additiv, ohne Dunst (sonst addierte der Dunst seine Farbe), zuletzt gezeichnet; beidseitig
  // in einem Durchgang (beim Addieren ist die Reihenfolge gleich – sonst zeichnete three.js Rück- und Vorderseiten
  // getrennt, ein Zeichenaufruf mehr)
  const lichtGeo = new THREE.BufferGeometry();
  lichtGeo.setAttribute('position', new THREE.Float32BufferAttribute(lichtPos, 3));
  lichtGeo.setAttribute('color', new THREE.Float32BufferAttribute(lichtCol, 3));
  lichtGeo.computeBoundingSphere();
  const lichtMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, forceSinglePass: true });
  const lichtMesh = new THREE.Mesh(lichtGeo, lichtMat);
  lichtMesh.name = 'Fenster und Lichtbahnen';
  lichtMesh.renderOrder = 3;
  group.add(lichtMesh);
  disposables.push(lichtGeo, lichtMat);

  // --- Blasebälge: heben und senken sich ---
  const baelge: THREE.Mesh[] = [];
  {
    const bx = 10;
    const bz = Math.max(maxZ + 55, 220);
    for (let k = 0; k < 2; k++) {
      const b = new MeshBuilder();
      const L = 26;
      const W = 14;
      const h = 9;
      const folds = 4;
      const corner = (sx: number, sz: number, y: number, inset: number): V3 => [sx * (L / 2 - inset), y, sz * (W / 2 - inset)];
      // Leder: Falten im Zickzack, außen rot, innen dunkler
      for (let f = 0; f < folds; f++) {
        const ya = (f / folds) * h + 1.2;
        const yb = ((f + 0.5) / folds) * h + 1.2;
        const yc = ((f + 1) / folds) * h + 1.2;
        const sides4: [number, number, number, number][] = [
          [-1, -1, 1, -1],
          [1, -1, 1, 1],
          [1, 1, -1, 1],
          [-1, 1, -1, -1],
        ];
        for (const [ax, az, cx2, cz2] of sides4) {
          const out: V3 = [(ax + cx2) / 2, 0, (az + cz2) / 2];
          face(b, corner(ax, az, ya, 0.8), corner(cx2, cz2, ya, 0.8), corner(cx2, cz2, yb, -0.6), corner(ax, az, yb, -0.6), out, LEDER);
          face(b, corner(ax, az, yb, -0.6), corner(cx2, cz2, yb, -0.6), corner(cx2, cz2, yc, 0.8), corner(ax, az, yc, 0.8), out, LEDER_D);
        }
      }
      // Bodenbrett und Deckel (Eiche), darauf Gewichte
      const slab = (y0: number, y1: number, c: RGB): void => {
        const lo4 = [corner(-1, -1, y0, -0.3), corner(1, -1, y0, -0.3), corner(1, 1, y0, -0.3), corner(-1, 1, y0, -0.3)];
        const hi4 = [corner(-1, -1, y1, -0.3), corner(1, -1, y1, -0.3), corner(1, 1, y1, -0.3), corner(-1, 1, y1, -0.3)];
        const outs: V3[] = [
          [0, 0, -1],
          [1, 0, 0],
          [0, 0, 1],
          [-1, 0, 0],
        ];
        for (let s = 0; s < 4; s++) face(b, lo4[s], lo4[(s + 1) % 4], hi4[(s + 1) % 4], hi4[s], outs[s], shade(c, 0.85));
        face(b, hi4[0], hi4[1], hi4[2], hi4[3], [0, 1, 0], c);
      };
      slab(0, 1.2, EICHE);
      slab(h + 1.2, h + 2.2, EICHE);
      for (const sx of [-0.5, 0.5]) {
        const T: Xform = (a, y, c) => [sx * L * 0.5 + a, y, c];
        cylT(b, T, 0, 0, 1.6, h + 2.2, h + 3.6, rgb(0x6a6466), rgb(0x8a8486), 8);
      }
      const bgeo = b.build();
      const mesh = new THREE.Mesh(bgeo, toonMaterial({ vertexColors: true }));
      mesh.name = `Blasebalg ${k + 1}`;
      const x = bx + k * 34;
      mesh.position.set(x, world.groundY(x, bz), bz);
      group.add(mesh);
      baelge.push(mesh);
      disposables.push(bgeo, mesh.material as THREE.Material);
    }
  }

  // --- Kronleuchter ---
  const leuchter: THREE.Group[] = [];
  const flammen: THREE.MeshBasicMaterial[] = [];
  {
    const spots: [number, number, number][] = [
      [-150, 82, 70],
      [10, 88, 95],
      [150, 80, 80],
    ];
    for (const [x, y, z] of spots) {
      const g = new THREE.Group();
      g.position.set(x, H, z);
      const b = new MeshBuilder();
      const f = new MeshBuilder();
      const drop = H - y;
      const id: Xform = (a, c, d) => [a, c, d];
      // Kette
      cylT(b, id, 0, 0, 0.25, -drop + 4, 0, GOLD_D, undefined, 4);
      // zwei Ringe mit Kerzen
      for (const [rr, yy, n] of [
        [9, -drop, lo ? 8 : 12],
        [5, -drop + 3.5, lo ? 5 : 8],
      ] as [number, number, number][]) {
        frustum(b, 0, 0, yy - 0.6, yy, rr * 0.92, rr, GOLD, lo ? 10 : 16);
        for (let k = 0; k < n; k++) {
          const a = (k / n) * Math.PI * 2;
          const px = Math.cos(a) * rr;
          const pz = Math.sin(a) * rr;
          const T: Xform = (q, c, d) => [px + q, c, pz + d];
          cylT(b, T, 0, 0, 0.22, yy, yy + 1.6, KERZE, KERZE, 5);
          cylT(f, T, 0, 0, 0.2, yy + 1.7, yy + 2.6, FLAMME, FLAMME, 5);
        }
        // Speichen zur Mitte
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * Math.PI * 2;
          face(b, [0, yy - 0.3, 0], [Math.cos(a) * rr, yy - 0.3, Math.sin(a) * rr], [Math.cos(a) * rr, yy, Math.sin(a) * rr], [0, yy + 0.8, 0], [-Math.sin(a), 0, Math.cos(a)], GOLD_D);
        }
      }
      frustum(b, 0, 0, -drop - 3, -drop + 4, 0.4, 1.2, GOLD, 8, GOLD);
      const bg = b.build();
      const fg = f.build();
      const body = new THREE.Mesh(bg, toonMaterial({ vertexColors: true }));
      body.name = 'Kronleuchter';
      const fm = new THREE.MeshBasicMaterial({ vertexColors: true });
      const fl = new THREE.Mesh(fg, fm);
      g.add(body, fl);
      group.add(g);
      leuchter.push(g);
      flammen.push(fm);
      disposables.push(bg, fg, body.material as THREE.Material, fm);
    }
  }

  const dust = seeded(99);
  let dustClock = 0;
  return {
    group,
    update(time: number, dt: number, cam: THREE.Vector3, fx: FxSink, raceTime = 0): void {
      // Die Pfeifenmünder pulsen auf jedem Schlag (aus der Rennzeit: auf jedem Bildschirm gleich).
      const beat = (((raceTime % TAKT.beat) + TAKT.beat) % TAKT.beat) / TAKT.beat;
      const bar = (((raceTime % TAKT.bar) + TAKT.bar) % TAKT.bar) / TAKT.bar;
      const accent = bar < 0.25 ? 1 : 0.6;
      glowMat.color.setScalar(0.72 + 0.5 * accent * Math.exp(-beat * 5));
      // Das Licht in den Fenstern atmet langsam (Wolken ziehen draußen vorbei).
      lichtMat.color.setScalar(0.88 + 0.12 * Math.sin(time * 0.31) * Math.sin(time * 0.17 + 1));
      // Blasebälge: je zwei Takte ein Hub, gegenläufig
      for (let k = 0; k < baelge.length; k++) {
        const ph = ((raceTime / (2 * TAKT.bar)) + k * 0.5) * Math.PI * 2;
        baelge[k].scale.y = 0.78 + 0.22 * (0.5 + 0.5 * Math.sin(ph));
      }
      // Kronleuchter schwingen sacht, die Kerzen flackern
      for (let k = 0; k < leuchter.length; k++) {
        leuchter[k].rotation.z = Math.sin(time * 0.35 + k * 2.1) * 0.012;
        leuchter[k].rotation.x = Math.sin(time * 0.27 + k * 1.3) * 0.01;
        flammen[k].color.setScalar(0.85 + 0.15 * Math.sin(time * 9 + k * 3) * Math.sin(time * 5.3 + k));
      }
      // Staub tanzt im Licht, rund um die Kamera
      dustClock += dt;
      if (!lo && dustClock > 0.12) {
        dustClock = 0;
        const a = dust() * Math.PI * 2;
        const r = 4 + dust() * 14;
        fx.spark(cam.x + Math.cos(a) * r, cam.y + (dust() - 0.3) * 6, cam.z + Math.sin(a) * r, (dust() - 0.5) * 0.4, 0.15 + dust() * 0.2, (dust() - 0.5) * 0.4, 2.5, 0.12, 0xffe2a8, 0);
      }
    },
    dispose(): void {
      for (const d of disposables) d.dispose();
    },
  };
}
