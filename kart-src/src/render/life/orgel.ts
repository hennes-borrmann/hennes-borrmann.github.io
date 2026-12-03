// Kulisse des Orgelwerks: das Innere einer haushohen Orgel an einem Konzertabend.
//
// Rundum das Gehäuse aus dunklem Nussholz mit goldenen Gesimsen und Pilastern; davor, auf dem Boden und auf einer
// umlaufenden Galerie, die Pfeifen der Register – Pfeifentürme (die längsten in der Mitte) im Wechsel mit Flachfeldern.
// Ihre Münder leuchten warm und pulsen auf jedem Schlag des Takts (TAKT, aus der Rennzeit). In der Mitte der Steilkurve
// steht die 32-Fuß-Pfeife (GROSSE_PFEIFE), im Pfeifenwald stehen große Pfeifen links und rechts der Slalomstrecke, auf der
// Windlade (dem Tunnel vor der Empore) ein Pfeifenstock. Hinter der Empore der riesige Spieltisch: drei Manuale,
// Registerknöpfe, das Notenpult mit dem Thema der Tastenbrücke (game/orgel.ts THEMA), die Orgelbank, das Pedal. Daneben
// heben und senken sich zwei Blasebälge im Takt (je zwei Takte ein Hub, gegenläufig). Unter der Decke schwingen drei
// Kronleuchter mit Kerzen; Staub tanzt im Licht. Auf dem Boden der Halle ein Tafelparkett mit Fries und Rauten,
// Windkanäle aus Eichenholz und Böcke mit Ersatzpfeifen.
//
// Reine Kulisse: nichts steht auf einer Fahrbahn (world.clearance). Alles mit festem Zufall.
//
// Zeichenaufrufe: Wände des Gehäuses, Pfeifen und Spieltisch (Toon), Pfeifenmünder und Kerzen (unbeleuchtet), zwei
// Blasebälge, je Kronleuchter Körper und Flammen = 11 (mit Kontur an den Pfeifen 12).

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

const NUSS = rgb(0x4a2a1a);
const NUSS_2 = rgb(0x3e2416);
const NUSS_D = rgb(0x2a180e);
const EICHE = rgb(0x8a5a34);
const GOLD = rgb(0xe0b04a);
const GOLD_D = rgb(0xa8782a);
const ZINN = rgb(0xc8ccd2);
const ZINN_2 = rgb(0xb4b8c0);
const ZINN_D = rgb(0x8a8e96);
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
/** Tafelparkett: heller Fries um jedes Feld, eine Raute in der Mitte; Deckel der Windkanäle. */
const FRIES = rgb(0x6a4428);
const RAUTE = rgb(0x5a3820);
const KANAL_D = rgb(0x6c4426);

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
  const mb = new MeshBuilder();
  /** Wände des Gehäuses (ohne Kontur: Von außen – in der Übersicht von oben – sieht man durch sie hindurch). */
  const wall = new MeshBuilder();
  const glow = new MeshBuilder();
  const sides = lo ? 6 : 8;
  const free = (x: number, z: number, r: number): boolean => world.clearance(x, z) > r + 1.5;

  /** Eine Orgelpfeife: Fuß (Kegel), Körper aus Zinn, oben offen; der Mund (leuchtend) zeigt nach (nx, nz). */
  const pfeife = (x: number, z: number, y0: number, r: number, h: number, nx: number, nz: number, col: RGB = ZINN): void => {
    // (Ein kurzer, breiter Fuß – ein langer spitzer sähe aus wie ein Bleistift.)
    const foot = Math.min(h * 0.1, 0.8 + r * 0.9);
    frustum(mb, x, z, y0, y0 + foot, r * 0.55, r, ZINN_D, sides);
    cylT(mb, (a, b, c) => [a, b, c], x, z, r, y0 + foot, y0 + h, col, MUND, sides, 'top');
    if (r > 1.6) frustum(mb, x, z, y0 + h - r * 0.4, y0 + h, r * 1.06, r * 1.06, GOLD, sides);
    // Mund vorn am Körper, knapp über dem Fuß: der dunkle Aufschnitt, unten die leuchtende Kernspalte, darüber das
    // spitze Oberlabium.
    const w = r * 0.62;
    const mh = r * 0.7;
    const cx = x + nx * (r + 0.02);
    const cz = z + nz * (r + 0.02);
    const ox = -nz * w;
    const oz = nx * w;
    const yb = y0 + foot + r * 0.25;
    const slit = Math.max(0.12, mh * 0.2);
    face(glow, [cx - ox, yb, cz - oz], [cx + ox, yb, cz + oz], [cx + ox, yb + slit, cz + oz], [cx - ox, yb + slit, cz - oz], [nx, 0, nz], MUND_GLUT);
    face(mb, [cx - ox, yb + slit, cz - oz], [cx + ox, yb + slit, cz + oz], [cx + ox, yb + mh, cz + oz], [cx - ox, yb + mh, cz - oz], [nx, 0, nz], MUND);
    const lx = cx + nx * 0.02;
    const lz = cz + nz * 0.02;
    face(mb, [lx - ox, yb + mh, lz - oz], [lx + ox, yb + mh, lz + oz], [lx, yb + mh + w * 1.3, lz], [lx, yb + mh + w * 1.3, lz], [nx, 0, nz], ZINN_D);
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

  // --- Gehäuse: vier Wände mit Paneelen, Pilastern, Galerie und Gesims; davor die Pfeifen ---
  const walls: [number, number, number, number][] = [
    [X0, Z0, X1, Z0],
    [X1, Z0, X1, Z1],
    [X1, Z1, X0, Z1],
    [X0, Z1, X0, Z0],
  ];
  const cx0 = (X0 + X1) / 2;
  const cz0 = (Z0 + Z1) / 2;
  for (const [ax, az, bx, bz] of walls) {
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
    // Pfeifen: unten Türme und Flachfelder im Wechsel, auf der Galerie kleinere Felder
    const step = lo ? 9 : 5.5;
    for (let s = 8; s < len - 8; s += step) {
      const bayPos = (s % bay) / bay;
      const tower = Math.floor(s / bay) % 2 === 0;
      const arch = Math.sin(bayPos * Math.PI);
      const r = tower ? 1.6 + arch * 1.3 : 1.1 + 0.4 * rnd();
      const h = tower ? 34 + arch * 40 : 18 + 10 * (1 - arch) + 4 * rnd();
      const [x, , z] = at(s, 6 + r, 0);
      if (world.clearance(x, z) > r + 2) pfeife(x, z, 3, r, Math.min(h, GAL - 9), nx, nz, tower ? ZINN : ZINN_2);
      if (!lo) {
        const g = 0.8 + 0.5 * Math.abs(Math.sin(s * 0.11));
        const [gx, , gz] = at(s, 5, 0);
        pfeife(gx, gz, GAL, g, 14 + 22 * arch * (tower ? 1 : 0.5) + 6 * rnd(), nx, nz, ZINN_2);
      }
    }
  }

  // --- Die 32-Fuß-Pfeife in der Mitte der Steilkurve ---
  {
    const { x, z } = GROSSE_PFEIFE;
    const y0 = world.groundY(x, z);
    const r = 8;
    const s = lo ? 12 : 18;
    frustum(mb, x, z, y0, y0 + 16, 3, r, ZINN_D, s);
    cylT(mb, (a, b, c) => [a, b, c], x, z, r, y0 + 16, y0 + 112, ZINN, MUND, s, 'top');
    for (const y of [y0 + 44, y0 + 78, y0 + 108]) frustum(mb, x, z, y, y + 2.5, r * 1.05, r * 1.05, GOLD, s);
    // Der Mund zeigt nach Osten, zur Halle hin; darüber das Labium
    for (const [nx, nz] of [
      [1, 0],
      [-1, 0],
    ]) {
      const w = 5.2;
      const cx = x + nx * (r + 0.05);
      face(glow, [cx, y0 + 19, z - w * nx], [cx, y0 + 19, z + w * nx], [cx, y0 + 27, z + w * nx], [cx, y0 + 27, z - w * nx], [nx, 0, nz], MUND_GLUT);
      face(mb, [cx + nx * 0.1, y0 + 27, z - w * nx], [cx + nx * 0.1, y0 + 27, z + w * nx], [cx + nx * 0.1, y0 + 33, z], [cx + nx * 0.1, y0 + 33, z], [nx, 0, nz], ZINN_D);
    }
  }

  // --- Pfeifenwald: große Pfeifen links und rechts der Slalomstrecke ---
  {
    let placed = 0;
    for (let i = 0; i < t.n && placed < (lo ? 14 : 28); i += 9) {
      if (t.px[i] < 0 || t.px[i] > 175 || t.pz[i] < 40 || t.pz[i] > 80) continue;
      for (const side of [-1, 1]) {
        const r = 1.4 + rnd() * 1.4;
        const lat = side * (t.wh[i] + r + 2 + rnd() * 7);
        const x = t.px[i] + rightX(t, i) * lat;
        const z = t.pz[i] + rightZ(t, i) * lat;
        if (!free(x, z, r)) continue;
        const nx = -rightX(t, i) * side;
        const nz = -rightZ(t, i) * side;
        pfeife(x, z, world.groundY(x, z), r, 22 + rnd() * 30, nx, nz);
        placed++;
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
      pfeife(x, z, t.py[i] + TUNNEL_H + 1, r, 3 + 9 * rnd(), t.tx[i], t.tz[i], ZINN_2);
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
    // Ersatzpfeifen: zwei Böcke, darauf vier bis sechs liegende Pfeifen (offen: dunkler Mund an den Enden).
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
        lying(mb, cx - ux * l2, y + 1.6 + r, cz - uz * l2, cx + ux * l2, y + 1.6 + r, cz + uz * l2, r, k % 2 ? ZINN : ZINN_2, MUND, sides);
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
  solid.name = 'Pfeifen und Spieltisch';
  if (hi) withOutline(solid, 0.06);
  group.add(solid);
  disposables.push(geo, solid.material as THREE.Material);
  const glowGeo = glow.build();
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const glowMesh = new THREE.Mesh(glowGeo, glowMat);
  glowMesh.name = 'Pfeifenmünder';
  group.add(glowMesh);
  disposables.push(glowGeo, glowMat);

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
