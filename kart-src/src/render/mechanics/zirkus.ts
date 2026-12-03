// Zirkuskuppel: Darstellung der Zirkuskanone und der Trampoline (Fangnetze, Sprungtücher).
//
// Die Kanone (game/mechanics.ts „Zirkuskanone“): eine bunte Lafette mit zwei großen Speichenrädern am Ende des Hochstegs,
// davor ein Ladering, durch den man hineinfährt. Das Rohr schwenkt im Takt der Rennzeit (cannonPose) zwischen den Zielen –
// genau dorthin, wohin ein Schuss in diesem Moment ginge. Am Mündungsring leuchten Lampen: Grün heißt Volltreffer (die
// Landestelle liegt auf der Fahrbahn), Orange heißt Netz. An jedem Ziel steht eine Zielscheibe, die leuchtet, solange das
// Rohr auf sie zeigt, und blinkt, kurz bevor es zu ihr schwenkt (CANNON_WARN). Fliegt ein Kart heraus: Rauch und Konfetti.
//
// Trampoline mit eigener Optik (registerTrampolineSkin, auf oberster Ebene dieser Datei):
//   'zirkus-netz' – ein Sicherheitsnetz aus hellen Seilen mit roter Kante, an rot-weißen Masten mit Abspannseilen;
//   'zirkus-tuch' – ein Sprungtuch in Zirkusrot mit cremefarbenem Ring und goldenem Rahmen.
//
// Technik: nur eingebaute Materialien, keine Lichtquellen, keine Texturen, keine Instanzen. Zeichenaufrufe der Kanone:
// Lafette und Ladering (Toon + Kontur), Rohr (Toon + Kontur), Lampen am Rohr und Zielscheiben (unbeleuchtet) = 6.

import * as THREE from 'three';
import { CANNON_WARN, cannonAim, cannonLeft, cannonPose, type Cannon } from '../../game/mechanics';
import { rightX, rightZ, type Track } from '../../game/track';
import type { RenderEntity } from '../../game/view';
import { MeshBuilder, shade, type RGB, type V3 } from '../build';
import type { FxSink } from '../fxApi';
import type { MechanicView } from '../mechanics';
import { addSmoothNormals, outlineMaterial, rgb, toonMaterial, withOutline } from '../toon';
import type { World } from '../world';
import { cylT, face, type Xform } from './machineKit';
import { buildDefaultTrampoline, registerTrampolineSkin, TrampolineCloth, type TrampolinePiece } from './trampolines';

const TAU = Math.PI * 2;
const ROT = rgb(0xd8282f);
const ROT_D = rgb(0x9a1a22);
const CREME = rgb(0xf4ead2);
const GOLD = rgb(0xf2b632);
const GOLD_D = rgb(0xb8801e);
const BLAU = rgb(0x2a4ab8);
const DUNKEL = rgb(0x2a1c26);
const SEIL = rgb(0xeadcbc);
const SEIL_D = rgb(0xc8b48c);
const LOCH = rgb(0x231a2c);
/** Lampen: Volltreffer, Netz, aus. */
const LAMPE_TREFFER = new THREE.Color(0x5dff7a);
const LAMPE_NETZ = new THREE.Color(0xffa22a);
const LAMPE_AUS = new THREE.Color(0x2a2230);

/** Ein Stab (Seil, Strebe) von a nach b mit Halbmesser r: ein Prisma mit sides Seiten. */
function stab(mb: MeshBuilder, a: V3, b: V3, r: number, col: RGB, sides = 5): void {
  const ax = b[0] - a[0];
  const ay = b[1] - a[1];
  const az = b[2] - a[2];
  const len = Math.hypot(ax, ay, az) || 1;
  const d: V3 = [ax / len, ay / len, az / len];
  // Zwei Querrichtungen senkrecht zur Achse
  const h: V3 = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  let p: V3 = [d[1] * h[2] - d[2] * h[1], d[2] * h[0] - d[0] * h[2], d[0] * h[1] - d[1] * h[0]];
  const pl = Math.hypot(p[0], p[1], p[2]) || 1;
  p = [p[0] / pl, p[1] / pl, p[2] / pl];
  const q: V3 = [d[1] * p[2] - d[2] * p[1], d[2] * p[0] - d[0] * p[2], d[0] * p[1] - d[1] * p[0]];
  const ring = (c: V3, k: number): V3 => {
    const w = (k / sides) * TAU;
    const cx = Math.cos(w) * r;
    const sx = Math.sin(w) * r;
    return [c[0] + p[0] * cx + q[0] * sx, c[1] + p[1] * cx + q[1] * sx, c[2] + p[2] * cx + q[2] * sx];
  };
  for (let k = 0; k < sides; k++) {
    const w = ((k + 0.5) / sides) * TAU;
    const out: V3 = [p[0] * Math.cos(w) + q[0] * Math.sin(w), p[1] * Math.cos(w) + q[1] * Math.sin(w), p[2] * Math.cos(w) + q[2] * Math.sin(w)];
    face(mb, ring(a, k), ring(a, k + 1), ring(b, k + 1), ring(b, k), out, col);
  }
}

// --- Trampoline -------------------------------------------------------------------------------------------------------

/** Sprungtuch: Zirkusrot mit cremefarbenem Ring und goldenem Mittelfeld, goldene Polster mit blauen Seiten. */
registerTrampolineSkin('zirkus-tuch', (spec) =>
  buildDefaultTrampoline(spec, { cloth: 0xc8202a, ring: 0xf4ead2, dot: 0xffc83a, pad: 0xf2b632, side: 0x2a4ab8, spring: 0xd8d8e0, post: 0x5a3a2e }),
);

/**
 * Sicherheitsnetz: helle Seile in Maschen (dunkle Löcher dazwischen), rote Kante; ringsum ein dickes Randseil, an den
 * Längsseiten alle gut 11 m ein rot-weißer Mast bis zum Boden, oben mit Abspannseil nach außen.
 */
registerTrampolineSkin('zirkus-netz', (spec): TrampolinePiece => {
  const group = new THREE.Group();
  group.name = `Netz ${spec.index + 1}`;
  const L = spec.length;
  const W = spec.width;
  const cell = spec.detail ? 0.55 : 1.1;
  const nl = Math.max(3, Math.round(L / cell));
  const nw = Math.max(4, Math.round(W / cell));
  const cloth = new TrampolineCloth(spec, (u, v) => {
    // Kante: rot (gut einen halben Meter breit)
    if (Math.min(u, 1 - u) * L < 0.6 || (1 - Math.abs(v)) * (W / 2) < 0.6) return ROT;
    const a = Math.floor(u * nl);
    const b = Math.floor(((v + 1) / 2) * nw);
    return a % 2 === 0 || b % 2 === 0 ? ((a + b) % 4 === 0 ? SEIL_D : SEIL) : LOCH;
  });
  group.add(cloth.mesh);

  const mb = new MeshBuilder();
  const V = (u: number, v: number, lift: number): V3 => {
    const q = spec.at(u, v, lift);
    return [q.x, q.y, q.z];
  };
  // Randseil ringsum
  const steps = Math.max(2, Math.round(L / 4));
  for (const v of [-1, 1]) for (let k = 0; k < steps; k++) stab(mb, V(k / steps, v, 0.12), V((k + 1) / steps, v, 0.12), 0.13, SEIL_D, spec.detail ? 6 : 4);
  for (const u of [0, 1]) stab(mb, V(u, -1, 0.12), V(u, 1, 0.12), 0.13, SEIL_D, spec.detail ? 6 : 4);
  // Masten an den Längsseiten, rot-weiß geringelt, mit Abspannseil nach außen
  const posts = Math.max(1, Math.round(L / 11));
  for (const v of [-1, 1]) {
    for (let k = 0; k <= posts; k++) {
      const u = k / posts;
      const top = spec.at(u, v * 1.06, 1.6);
      const foot = spec.groundY(top.x, top.z);
      if (top.y - foot > 30) continue;
      const T: Xform = (x, y, z) => [top.x + x, y, top.z + z];
      const n = Math.max(2, Math.round((top.y - foot) / 1.6));
      for (let i = 0; i < n; i++) {
        const y0 = foot + ((top.y - foot) * i) / n;
        const y1 = foot + ((top.y - foot) * (i + 1)) / n;
        cylT(mb, T, 0, 0, 0.22, y0, y1, i % 2 === 0 ? ROT : CREME, i === n - 1 ? GOLD : undefined, spec.detail ? 8 : 5);
      }
      // Halteseil vom Mast zur Netzkante und eines schräg nach außen zum Boden
      stab(mb, [top.x, top.y - 0.2, top.z], V(u, v, 0.12), 0.06, SEIL_D, 4);
      if (spec.detail) {
        const out = spec.at(u, v * 1.06 + v * (6 / Math.max(1, W / 2)), 0);
        stab(mb, [top.x, top.y - 0.1, top.z], [out.x, spec.groundY(out.x, out.z), out.z], 0.05, SEIL_D, 4);
      }
    }
  }
  const geo = mb.build();
  const frame = new THREE.Mesh(geo, toonMaterial({ vertexColors: true }));
  frame.name = 'Masten';
  group.add(frame);
  if (spec.detail) {
    addSmoothNormals(geo);
    const o = new THREE.Mesh(geo, outlineMaterial(0.035));
    o.name = 'outline';
    frame.add(o);
  }
  return {
    group,
    update(dent, u, v) {
      cloth.setDent(dent, u, v);
    },
    dispose() {
      cloth.dispose();
      geo.dispose();
      (frame.material as THREE.Material).dispose();
    },
  };
});

// --- Kanone -----------------------------------------------------------------------------------------------------------

/** Rohr (lokal: Achse +z, Drehpunkt im Ursprung): Halbmesser längs der Achse, Farbe je Abschnitt. */
const ROHR: [number, number, RGB][] = [
  [-1.6, 0.0, GOLD_D],
  [-1.6, 1.25, GOLD],
  [-1.2, 1.5, ROT],
  [0.6, 1.48, ROT],
  [0.6, 1.56, GOLD],
  [1.1, 1.56, GOLD],
  [1.1, 1.44, CREME],
  [2.8, 1.38, CREME],
  [2.8, 1.46, BLAU],
  [3.3, 1.46, BLAU],
  [3.3, 1.34, ROT],
  [5.4, 1.26, ROT],
  [5.4, 1.72, GOLD],
  [6.2, 1.66, GOLD],
  [6.2, 1.16, DUNKEL],
  [4.8, 1.05, DUNKEL],
];

/** Lampen am Mündungsring (lokal) und ihr Abstand zur Achse. */
const BULBS = 10;

export function buildZirkus(track: Track, detail: boolean, world: World): MechanicView {
  const group = new THREE.Group();
  group.name = 'Zirkuskanone';
  const c = track.cannon as Cannon;
  const toon = toonMaterial({ vertexColors: true });
  const lampMat = new THREE.MeshBasicMaterial({ color: LAMPE_AUS });
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [toon, lampMat];

  // Lage: Mündung (Drehpunkt des Rohrs), Richtung der Strecke dort, rechts.
  const seg = c.seg;
  const fx0 = track.tx[seg];
  const fz0 = track.tz[seg];
  const rx = rightX(track, seg);
  const rz = rightZ(track, seg);
  const road = c.y - 2.2;
  const P = (along: number, lat: number, y: number): V3 => [c.x + fx0 * along + rx * lat, y, c.z + fz0 * along + rz * lat];

  // --- Lafette, Räder, Ladering (fest) ---
  const mb = new MeshBuilder();
  const sides = detail ? 16 : 10;
  // Speichenrad: Felge (Ring aus Vierecken), Nabe, Speichen – in der Ebene quer zur Fahrt (Achse = rechts).
  const rad = (along: number, lat: number, R: number): void => {
    const cx = P(along, lat, road + R);
    const ring = (r: number, k: number, off: number): V3 => {
      const w = (k / sides) * TAU;
      return [cx[0] + fx0 * Math.cos(w) * r + rx * off, cx[1] + Math.sin(w) * r, cx[2] + fz0 * Math.cos(w) * r + rz * off];
    };
    for (let k = 0; k < sides; k++) {
      for (const off of [-0.25, 0.25]) face(mb, ring(R, k, off), ring(R, k + 1, off), ring(R - 0.35, k + 1, off), ring(R - 0.35, k, off), [rx * off, 0, rz * off], k % 2 === 0 ? GOLD : GOLD_D);
      const w = ((k + 0.5) / sides) * TAU;
      face(mb, ring(R, k, -0.25), ring(R, k + 1, -0.25), ring(R, k + 1, 0.25), ring(R, k, 0.25), [fx0 * Math.cos(w), Math.sin(w), fz0 * Math.cos(w)], ROT_D);
    }
    for (let k = 0; k < 8; k++) {
      const w = (k / 8) * TAU;
      stab(mb, [cx[0] + fx0 * Math.cos(w) * 0.4, cx[1] + Math.sin(w) * 0.4, cx[2] + fz0 * Math.cos(w) * 0.4], [cx[0] + fx0 * Math.cos(w) * (R - 0.3), cx[1] + Math.sin(w) * (R - 0.3), cx[2] + fz0 * Math.cos(w) * (R - 0.3)], 0.11, ROT, 4);
    }
    stab(mb, [cx[0] - rx * 0.45, cx[1], cx[2] - rz * 0.45], [cx[0] + rx * 0.45, cx[1], cx[2] + rz * 0.45], 0.5, GOLD, sides);
  };
  const R = 2.4;
  for (const s of [-1, 1]) rad(-0.6, s * 4.6, R);
  // Achse unter dem Rohr und zwei Wangen bis zum Drehpunkt
  const axL = P(-0.6, -4.6, road + R);
  const axR = P(-0.6, 4.6, road + R);
  stab(mb, axL, axR, 0.32, DUNKEL, 8);
  for (const s of [-1, 1]) {
    const a = P(-0.6, s * 4.1, road + R);
    const b = P(0, s * 1.9, c.y);
    const d = P(-3.5, s * 3.4, road + 0.3);
    stab(mb, a, b, 0.3, BLAU, 6);
    stab(mb, a, d, 0.3, BLAU, 6);
  }
  // Ladering über dem Ende des Stegs: rot-weiß, mit Glühbirnen-Gold an der Kante
  const ringAt = -4.5;
  const RR = 4.4;
  const rc = P(ringAt, 0, road + 1.2);
  for (let k = 0; k < sides * 2; k++) {
    const w0 = (k / (sides * 2)) * Math.PI - 0.08;
    const w1 = ((k + 1) / (sides * 2)) * Math.PI - 0.08;
    const pt = (w: number, r: number, along: number): V3 => [rc[0] + rx * Math.cos(w) * r + fx0 * along, rc[1] + Math.sin(w) * r, rc[2] + rz * Math.cos(w) * r + fz0 * along];
    const col = k % 2 === 0 ? ROT : CREME;
    const mid = (w0 + w1) / 2;
    face(mb, pt(w0, RR, -0.5), pt(w1, RR, -0.5), pt(w1, RR, 0.5), pt(w0, RR, 0.5), [rx * Math.cos(mid), Math.sin(mid), rz * Math.cos(mid)], col);
    face(mb, pt(w0, RR - 0.6, 0.5), pt(w1, RR - 0.6, 0.5), pt(w1, RR - 0.6, -0.5), pt(w0, RR - 0.6, -0.5), [-rx * Math.cos(mid), -Math.sin(mid), -rz * Math.cos(mid)], shade(col, 0.8));
    for (const along of [-0.5, 0.5]) face(mb, pt(w0, RR, along), pt(w1, RR, along), pt(w1, RR - 0.6, along), pt(w0, RR - 0.6, along), [fx0 * along, 0, fz0 * along], GOLD);
  }
  const base = mb.build();
  geos.push(base);
  const baseMesh = new THREE.Mesh(base, toon);
  baseMesh.name = 'Lafette';
  if (detail) withOutline(baseMesh, 0.05);
  group.add(baseMesh);

  // --- Rohr (dreht sich) ---
  const rohr = new MeshBuilder();
  for (let i = 0; i + 1 < ROHR.length; i++) {
    const [z0, r0, col] = ROHR[i];
    const [z1, r1] = ROHR[i + 1];
    for (let k = 0; k < sides; k++) {
      const a0 = (k / sides) * TAU;
      const a1 = ((k + 1) / sides) * TAU;
      const am = (a0 + a1) / 2;
      const ring = (z: number, r: number, a: number): V3 => [Math.cos(a) * r, Math.sin(a) * r, z];
      // Nach außen zeigt die Fläche, wo der Halbmesser wächst oder gleich bleibt; die Innenseite der Mündung nach innen.
      const inward = i >= ROHR.length - 2;
      const out: V3 = inward ? [-Math.cos(am), -Math.sin(am), 0] : z0 === z1 ? [0, 0, r1 > r0 ? -1 : 1] : [Math.cos(am), Math.sin(am), 0];
      face(rohr, ring(z0, r0, a0), ring(z0, r0, a1), ring(z1, r1, a1), ring(z1, r1, a0), out, col);
    }
  }
  // Sterne auf dem roten Mittelstück (goldene Rauten)
  for (let k = 0; k < (detail ? 6 : 3); k++) {
    const a = (k / (detail ? 6 : 3)) * TAU + 0.3;
    const z = 4.35;
    const r = 1.32;
    const n: V3 = [Math.cos(a), Math.sin(a), 0];
    const t: V3 = [-Math.sin(a), Math.cos(a), 0];
    const C: V3 = [n[0] * r, n[1] * r, z];
    const s = 0.42;
    face(rohr, [C[0] + t[0] * s, C[1] + t[1] * s, z], [C[0], C[1], z + s * 1.3], [C[0] - t[0] * s, C[1] - t[1] * s, z], [C[0], C[1], z - s * 1.3], n, GOLD);
  }
  const rohrGeo = rohr.build();
  geos.push(rohrGeo);
  const barrel = new THREE.Group();
  barrel.name = 'Rohr';
  barrel.rotation.order = 'YXZ';
  barrel.position.set(c.x, c.y - 0.2, c.z);
  const rohrMesh = new THREE.Mesh(rohrGeo, toon);
  if (detail) withOutline(rohrMesh, 0.05);
  barrel.add(rohrMesh);
  // Lampen am Mündungsring (eine Gruppe, eine Farbe je Bild)
  const lamps = new MeshBuilder();
  const bulb = new THREE.IcosahedronGeometry(0.22, 0);
  geos.push(bulb);
  const m4 = new THREE.Matrix4();
  for (let k = 0; k < BULBS; k++) {
    const a = (k / BULBS) * TAU;
    m4.makeTranslation(Math.cos(a) * 1.69, Math.sin(a) * 1.69, 5.8);
    lamps.add(bulb, [1, 1, 1], m4);
  }
  const lampGeo = lamps.build();
  geos.push(lampGeo);
  const lampMesh = new THREE.Mesh(lampGeo, lampMat);
  barrel.add(lampMesh);
  group.add(barrel);

  // --- Zielscheiben an den Landestellen ---
  // Je verschiedenes Ziel eine runde Scheibe auf einem Mast: auf der Fahrbahn (Volltreffer) groß und hoch über dem Podest,
  // im Netz außen an dessen Rand. Sie schaut zur Kanone.
  interface Scheibe {
    aims: number[];
    hit: boolean;
    mat: THREE.MeshBasicMaterial;
  }
  const scheiben: Scheibe[] = [];
  const stand = new MeshBuilder();
  const keyOf = new Map<string, Scheibe>();
  c.aims.forEach((a, i) => {
    const key = `${a.seg}:${a.lat}`;
    const have = keyOf.get(key);
    if (have) {
      have.aims.push(i);
      return;
    }
    const hit = track.trampA[a.seg] < 0;
    const mat = new THREE.MeshBasicMaterial({ color: LAMPE_AUS });
    mats.push(mat);
    const s: Scheibe = { aims: [i], hit, mat };
    keyOf.set(key, s);
    scheiben.push(s);
    // Lage: Volltreffer über der Landestelle (12 m hoch, ein Stück dahinter), Netz außen neben ihm.
    const g = a.seg;
    const side = a.lat === 0 ? 0 : Math.sign(a.lat);
    const lat = side === 0 ? 0 : side * (track.wh[g] + 1.5);
    const behind = hit ? 9 : 0;
    const x = track.px[g] + track.tx[g] * behind + rightX(track, g) * lat;
    const z = track.pz[g] + track.tz[g] * behind + rightZ(track, g) * lat;
    const y = a.y + (hit ? 11 : 4.5);
    // Mast bis zum Boden der Welt (bzw. bis zur Fahrbahn: der Volltreffer hängt am Hauptmast, den zeichnet die Kulisse)
    const foot = hit ? a.y + 0.2 : Math.min(a.y - 6, world.groundY(x, z));
    const T: Xform = (px, py, pz) => [x + px, py, z + pz];
    if (!hit) cylT(stand, T, 0, 0, 0.18, foot, y - 1.7, CREME, undefined, 6);
    // Scheibe: zur Kanone gedreht, Ringe rot-weiß (die Mitte leuchtet)
    const dx = c.x - x;
    const dz = c.z - z;
    const l = Math.hypot(dx, dz) || 1;
    const nx = dx / l;
    const nz = dz / l;
    const ux = -nz;
    const uz = nx;
    const R0 = hit ? 2.6 : 1.8;
    const ringe: [number, number, RGB][] = [
      [R0, R0 * 0.78, ROT],
      [R0 * 0.78, R0 * 0.56, CREME],
      [R0 * 0.56, R0 * 0.36, ROT],
    ];
    const n = detail ? 20 : 12;
    for (const [ra, rb, col] of ringe) {
      for (let k = 0; k < n; k++) {
        const w0 = (k / n) * TAU;
        const w1 = ((k + 1) / n) * TAU;
        const q = (w: number, r: number, off: number): V3 => [x + ux * Math.cos(w) * r + nx * off, y + Math.sin(w) * r, z + uz * Math.cos(w) * r + nz * off];
        face(stand, q(w0, ra, 0.05), q(w1, ra, 0.05), q(w1, rb, 0.05), q(w0, rb, 0.05), [nx, 0, nz], col);
        face(stand, q(w0, ra, -0.05), q(w1, ra, -0.05), q(w1, rb, -0.05), q(w0, rb, -0.05), [-nx, 0, -nz], DUNKEL);
      }
    }
    // Leuchtende Mitte (eigene Farbe je Scheibe: ein Netz je Scheibe, wenige Dreiecke)
    const mid = new MeshBuilder();
    for (let k = 0; k < n; k++) {
      const w0 = (k / n) * TAU;
      const w1 = ((k + 1) / n) * TAU;
      const q = (w: number, r: number): V3 => [x + ux * Math.cos(w) * r + nx * 0.08, y + Math.sin(w) * r, z + uz * Math.cos(w) * r + nz * 0.08];
      mid.tri([x + nx * 0.08, y, z + nz * 0.08], q(w1, R0 * 0.36), q(w0, R0 * 0.36), [1, 1, 1]);
      mid.tri([x + nx * 0.08, y, z + nz * 0.08], q(w0, R0 * 0.36), q(w1, R0 * 0.36), [1, 1, 1]);
    }
    // Ein Kranz aus Lampen um die Scheibe
    for (let k = 0; k < (detail ? 12 : 8); k++) {
      const w = (k / (detail ? 12 : 8)) * TAU;
      m4.makeTranslation(x + ux * Math.cos(w) * (R0 + 0.35), y + Math.sin(w) * (R0 + 0.35), z + uz * Math.cos(w) * (R0 + 0.35));
      mid.add(bulb, [1, 1, 1], m4);
    }
    const mg = mid.build();
    geos.push(mg);
    group.add(new THREE.Mesh(mg, mat));
  });
  const standGeo = stand.build();
  geos.push(standGeo);
  const standMesh = new THREE.Mesh(standGeo, toon);
  if (detail) withOutline(standMesh, 0.04);
  group.add(standMesh);

  const pose = { dx: 0, dz: 1, up: 0 };
  /** Letzter Stand von KartState.shot je Kart – so kommt jeder Knall genau einmal an. */
  const shotWas = new Map<number, number>();
  return {
    group,
    update(time) {
      cannonPose(c, time, pose);
      barrel.rotation.set(-Math.atan(pose.up), Math.atan2(pose.dx, pose.dz), 0);
      const k = cannonAim(c, time);
      const left = cannonLeft(c, time);
      const now = c.aims[k];
      const hitNow = track.trampA[now.seg] < 0;
      // Mündung: grün = Volltreffer, orange = Netz; kurz vor dem Schwenk flackert sie in der Farbe des nächsten Ziels.
      const nextK = (k + 1) % c.aims.length;
      const hitNext = track.trampA[c.aims[nextK].seg] < 0;
      const blink = left <= CANNON_WARN && Math.floor(time / 5) % 2 === 0;
      lampMat.color.copy(blink ? (hitNext ? LAMPE_TREFFER : LAMPE_NETZ) : hitNow ? LAMPE_TREFFER : LAMPE_NETZ);
      for (const s of scheiben) {
        const on = s.aims.includes(k);
        const soon = left <= CANNON_WARN && s.aims.includes(nextK);
        const col = s.hit ? LAMPE_TREFFER : LAMPE_NETZ;
        if (on) s.mat.color.copy(col);
        else if (soon) s.mat.color.copy(Math.floor(time / 5) % 2 === 0 ? col : LAMPE_AUS);
        else s.mat.color.copy(LAMPE_AUS);
      }
    },
    observe(karts: readonly RenderEntity[], _dt: number, fx: FxSink) {
      for (const e of karts) {
        const was = shotWas.get(e.slot) ?? 0;
        shotWas.set(e.slot, e.shot);
        if (e.shot <= 0 || (was > 0 && was <= e.shot)) continue;
        // Knall: Rauch aus der Mündung, Konfetti in allen Farben
        const ox = c.x + pose.dx * 6;
        const oz = c.z + pose.dz * 6;
        const oy = c.y - 0.2 + pose.up * 6 * 0.8;
        for (let i = 0; i < (detail ? 14 : 7); i++) {
          const a = (i / 14) * TAU;
          fx.puff(ox, oy, oz, Math.cos(a) * 3 + pose.dx * 6, 2 + Math.sin(a) * 2, Math.sin(a) * 3 + pose.dz * 6, 1.2, 1.6, i % 3 === 0 ? 0xf4ead2 : 0xd8d0c4, 2.2, -1);
        }
        const farben = [0xff3a4a, 0xffd23a, 0x3ad0ff, 0x7aff5a, 0xff7ad8, 0xffffff];
        for (let i = 0; i < (detail ? 40 : 16); i++) {
          const a = Math.random() * TAU;
          const sp = 4 + Math.random() * 8;
          fx.spark(ox, oy, oz, pose.dx * 14 + Math.cos(a) * sp, 4 + Math.random() * 7, pose.dz * 14 + Math.sin(a) * sp, 1.6 + Math.random() * 0.8, 0.35, farben[i % farben.length], 4);
        }
      }
    },
    dispose() {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}
