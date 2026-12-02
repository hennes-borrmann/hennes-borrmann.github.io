// Kippbrett: Darstellung des Bretts und seiner Mechanik.
//
// Das Brett ist eine eigene Gruppe, deren Matrix je Bild auf die Abbildung der Physik gesetzt wird (brett.ts: boardMatrix –
// eine Scherung: jeder Punkt hebt bzw. senkt sich um den Hub an seiner Stelle im Grundriss). Alles, was auf ihm liegt oder
// an ihm hängt, kippt so genau mit, wie die Physik rechnet: die Ahornplatte mit ihren Löchern, die Gänge (Boden, Pfadlinie,
// Banden), der Lochsteg über der Lochgrube, das Zielloch und die Rutsche darunter samt Streben, die Rinnen der Kugeln und
// die Zahnstangen an Nord- und Südkante. Die stehende Welt zeichnet dort nichts (EDGE_FLOAT).
//
// Je Bild neu gesetzt (Ecken): die Übergänge an Einwurf und Rutsche – dort wächst der Hub weich von 0 auf 1 (boardW), was
// keine Matrix ausdrücken kann. Die Stahlkugeln (ballPose) rollen in ihren Rinnen und drehen sich dabei.
//
// Feststehend: das Gestell (Eckpfosten, Rahmen, Lagerböcke der Achse), die Zahnräder unter den Zahnstangen (drehen sich mit),
// die Drehknöpfe (rot im Süden, blau im Westen; drehen sich mit der Neigung), die Neigungszeiger mit Warnlampen (gelb blinkend
// vor einer Drehung, rot während sie läuft) und der große Holztrichter um die Bahn, die an seiner Wand hinabführt.
//
// Keine eigenen Shader, keine Lichtquelle, keine Texturen. Zeichenaufrufe: Brett (Platte und Gänge, Toon) + Farbe
// (unbeleuchtet) + Banden (Toon), Übergänge (Toon), Kugeln (Instanzen, Toon) mit Kontur und ihre Schatten, Zahnräder und
// Zeiger (je eine Instanzgruppe), zwei Drehknöpfe mit Kontur, Lampen (unbeleuchtet), Gestell und Trichter (Toon) mit
// Kontur = 16; rund 29 000 Dreiecke (gut die Hälfte davon Banden und Boden der Gänge).

import * as THREE from 'three';
import { ballPose, boardLiftXZ, boardMatrix, boardSlope, boardTurning, boardWarning, newBallPose, type Board } from '../../game/brett';
import { EDGE_FREE_L, EDGE_FREE_R, EDGE_OPEN_L, EDGE_OPEN_R, rightX, rightZ, type Track } from '../../game/track';
import { TRICHTER } from '../../game/tracks/kippbrett';
import { MeshBuilder, shade, type RGB, type V3 } from '../build';
import type { MechanicView } from '../mechanics';
import { rgb, toonMaterial, withOutline } from '../toon';
import type { World } from '../world';

const TAU = Math.PI * 2;

// --- Farben ------------------------------------------------------------------------------------------
const AHORN = rgb(0xf0cf96);
const AHORN_2 = rgb(0xe8c488);
const AHORN_D = rgb(0xc89a5e);
const BODEN = rgb(0xf5d8a2);
const BODEN_2 = rgb(0xeccd94);
const RUTSCHE_C = rgb(0xc88a50);
const RUTSCHE_2 = rgb(0xbc7e46);
const NUSS = rgb(0x6e4428);
const NUSS_D = rgb(0x4e2e1a);
const NUSS_H = rgb(0x9a6a40);
/** Banden der Gänge: Kirschholz, oben eine helle Kante. */
const KIRSCH = rgb(0xe0905a);
const KIRSCH_2 = rgb(0xd88450);
const KIRSCH_D = rgb(0xc07444);
const KANTE = rgb(0xf6c890);
const BUCHE = rgb(0xc8884c);
const BUCHE_D = rgb(0x985c30);
const LINIE = rgb(0x2a1e16);
const WEISS = rgb(0xf8f2e4);
const ROT = rgb(0xd8402e);
const ROT_D = rgb(0x9a2a1e);
const BLAU = rgb(0x2f6fc4);
const BLAU_D = rgb(0x1f4a8a);
const MESSING = rgb(0xe0b040);
const MESSING_D = rgb(0xa87a20);
const LOCH = rgb(0x2a1a10);
const RINNE = rgb(0xb88454);
const STAHL = rgb(0xdfe5ec);
const STAHL_D = rgb(0x9aa3ae);
const GELB = rgb(0xffd23a);
const LAMPE_AUS: RGB = [0.12, 0.1, 0.08];
const LAMPE_ROT = rgb(0xff3a2a);

/** Dicke der Platte (Meter) und Höhe der Banden auf dem Brett bzw. in der Rutsche. */
const DICKE = 1.24;
const BANDE_H = 1.35;
const BANDE_T = 0.55;
const RUTSCHE_WAND = 2.6;
/** Rand um jedes Loch (verdeckt die Stufen der Platte und des Bodens). */
const RAND = 1.2;

/** Flächen, deren Ecken je Bild neu gesetzt werden (Dreiecke mit Farbe). */
class Dyn {
  readonly geo = new THREE.BufferGeometry();
  private readonly pos: Float32Array;
  private readonly col: Float32Array;
  private readonly pa: THREE.BufferAttribute;
  private readonly ca: THREE.BufferAttribute;
  private n = 0;
  constructor(private readonly max: number) {
    this.pos = new Float32Array(max * 9);
    this.col = new Float32Array(max * 9);
    this.pa = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
    this.ca = new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute('position', this.pa);
    this.geo.setAttribute('color', this.ca);
    this.geo.setDrawRange(0, 0);
    this.geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  }
  begin(): void {
    this.n = 0;
  }
  tri(a: V3, b: V3, c: V3, col: RGB): void {
    if (this.n >= this.max) return;
    const o = this.n * 9;
    for (let k = 0; k < 3; k++) {
      const p = k === 0 ? a : k === 1 ? b : c;
      this.pos[o + k * 3] = p[0];
      this.pos[o + k * 3 + 1] = p[1];
      this.pos[o + k * 3 + 2] = p[2];
      this.col[o + k * 3] = col[0];
      this.col[o + k * 3 + 1] = col[1];
      this.col[o + k * 3 + 2] = col[2];
    }
    this.n++;
  }
  quad(a: V3, b: V3, c: V3, d: V3, col: RGB): void {
    this.tri(a, b, c, col);
    this.tri(a, c, d, col);
  }
  end(): void {
    this.geo.setDrawRange(0, this.n * 3);
    this.pa.clearUpdateRanges();
    this.pa.addUpdateRange(0, this.n * 9);
    this.pa.needsUpdate = true;
    this.ca.clearUpdateRanges();
    this.ca.addUpdateRange(0, this.n * 9);
    this.ca.needsUpdate = true;
    this.geo.computeVertexNormals();
  }
  dispose(): void {
    this.geo.dispose();
  }
}

/** Stab mit vieleckigem Querschnitt (Halbmesser r) von a nach c. */
function stick(b: MeshBuilder, a: V3, c: V3, r: number, col: RGB, sides = 6): void {
  const dx = c[0] - a[0];
  const dy = c[1] - a[1];
  const dz = c[2] - a[2];
  const L = Math.hypot(dx, dy, dz);
  if (L < 1e-4) return;
  const ux = dx / L;
  const uy = dy / L;
  const uz = dz / L;
  const q: V3 = Math.abs(uy) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  let e1: V3 = [q[1] * uz - q[2] * uy, q[2] * ux - q[0] * uz, q[0] * uy - q[1] * ux];
  const l1 = Math.hypot(e1[0], e1[1], e1[2]);
  e1 = [e1[0] / l1, e1[1] / l1, e1[2] / l1];
  const e2: V3 = [uy * e1[2] - uz * e1[1], uz * e1[0] - ux * e1[2], ux * e1[1] - uy * e1[0]];
  const ring = (p: V3): V3[] => {
    const out: V3[] = [];
    for (let s = 0; s < sides; s++) {
      const an = (s / sides) * TAU + Math.PI / sides;
      const cs = Math.cos(an) * r;
      const sn = Math.sin(an) * r;
      out.push([p[0] + e1[0] * cs + e2[0] * sn, p[1] + e1[1] * cs + e2[1] * sn, p[2] + e1[2] * cs + e2[2] * sn]);
    }
    return out;
  };
  const A = ring(a);
  const C = ring(c);
  for (let s = 0; s < sides; s++) {
    const s1 = (s + 1) % sides;
    b.quad(A[s], A[s1], C[s1], C[s], s % 2 === 0 ? col : shade(col, 0.88));
  }
}

/** Viereck, dessen Vorderseite zur Richtung want zeigt (die Reihenfolge der Ecken wird bei Bedarf umgedreht). */
function fq(out: { quad(a: V3, b: V3, c: V3, d: V3, col: RGB): void }, a: V3, b: V3, c: V3, d: V3, col: RGB, want: V3): void {
  const ux = b[0] - a[0];
  const uy = b[1] - a[1];
  const uz = b[2] - a[2];
  const vx = c[0] - a[0];
  const vy = c[1] - a[1];
  const vz = c[2] - a[2];
  const nx = uy * vz - uz * vy;
  const ny = uz * vx - ux * vz;
  const nz = ux * vy - uy * vx;
  if (nx * want[0] + ny * want[1] + nz * want[2] >= 0) out.quad(a, b, c, d, col);
  else out.quad(d, c, b, a, col);
}

const UP: V3 = [0, 1, 0];
const DOWN: V3 = [0, -1, 0];

/** Liegender Zylinder (Scheibe) um die Achse (ax, 0, az) – Mitte c, Halbmesser r, Dicke d; Kante und beide Stirnseiten. */
function disc(b: MeshBuilder, c: V3, ax: number, az: number, r: number, d: number, side: RGB, face: RGB, n = 24): void {
  const l = Math.hypot(ax, az);
  const nx = ax / l;
  const nz = az / l;
  // in der Scheibe: u waagerecht (quer zur Achse), v senkrecht
  const ux = -nz;
  const uz = nx;
  const P = (a: number, s: number): V3 => [c[0] + ux * Math.cos(a) * r + nx * s, c[1] + Math.sin(a) * r, c[2] + uz * Math.cos(a) * r + nz * s];
  for (let k = 0; k < n; k++) {
    const a0 = (k / n) * TAU;
    const a1 = ((k + 1) / n) * TAU;
    // (u × v zeigt nach −n: im Winkel steigend gezählt liegt die Vorderseite hinten – also umgekehrt aufzählen)
    b.quad(P(a0, d / 2), P(a1, d / 2), P(a1, -d / 2), P(a0, -d / 2), k % 2 === 0 ? side : shade(side, 0.9));
    b.tri([c[0] + nx * (d / 2), c[1], c[2] + nz * (d / 2)], P(a1, d / 2), P(a0, d / 2), face);
    b.tri([c[0] - nx * (d / 2), c[1], c[2] - nz * (d / 2)], P(a0, -d / 2), P(a1, -d / 2), shade(face, 0.85));
  }
}

export function buildKippbrett(t: Track, detail: boolean, world: World): MechanicView {
  const group = new THREE.Group();
  group.name = 'Kippbrett';
  const disposables: { dispose(): void }[] = [];
  const toon = toonMaterial({ vertexColors: true });
  const paintMat = new THREE.MeshBasicMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  disposables.push(toon, paintMat, glowMat);
  const b = t.boards[0] as Board;
  const Y = b.y;
  const [X0, Z0, X1, Z1] = b.extent;

  // --- Punkte der Strecke (in Ruhe, wie die Physik ohne Hub) --------------------------------------------
  const P = (i: number, lat: number, dy: number): V3 => [t.px[i] + rightX(t, i) * lat, t.py[i] + lat * t.bank[i] + dy, t.pz[i] + rightZ(t, i) * lat];
  const onBoard = (i: number): boolean => t.boardOf[i] === 0;
  const full = (i: number): boolean => onBoard(i) && t.boardW[i] > 0.999;
  /** Ein Stück der Fahrbahn: von i zu seinem Nachfolger (an der Kante des Ziellochs keins – dort fällt sie senkrecht). */
  const piece = (i: number): boolean => Math.abs(t.py[t.next[i]] - t.py[i]) < 2;

  // Löcher (rund) und was sonst offen ist: das Zielloch (Rechteck unter der Kante) und die Streifen hinter offenen Kanten.
  const holes = b.holes;
  let lipSeg = -1;
  for (let i = 0; i < t.n; i++) if (onBoard(i) && t.py[i] > Y - 1 && t.py[t.next[i]] < Y - 3) lipSeg = i;
  const lipX = lipSeg >= 0 ? (t.px[lipSeg] + t.px[t.next[lipSeg]]) / 2 : 0;
  /** Das Zielloch: von der Kante bis dahin, wo man sicher unter der Platte ist; so breit wie der Gang samt Banden. */
  const SLOT = { x0: lipX, x1: lipX + 17, z0: -7.4, z1: 7.4 };
  const inHole = (x: number, z: number, pad: number): boolean => {
    for (const h of holes) if ((x - h.x) ** 2 + (z - h.z) ** 2 < (h.r + pad) ** 2) return true;
    return false;
  };
  const inSlot = (x: number, z: number): boolean => x > SLOT.x0 && x < SLOT.x1 && z > SLOT.z0 && z < SLOT.z1;
  /** In einer Grube (hinter einer offenen Kante: dort hat auch die Physik keinen Boden)? */
  const inVoid = (x: number, z: number): boolean => b.voids.some(([x0, z0, x1, z1]) => x > x0 && x < x1 && z > z0 && z < z1);
  const solidAt = (x: number, z: number): boolean => !inHole(x, z, RAND * 0.5) && !inSlot(x, z) && !inVoid(x, z);

  // =======================================================================================================
  // Das Brett (bewegt sich mit der Matrix)
  // =======================================================================================================
  const brett = new THREE.Group();
  brett.name = 'Brett';
  brett.matrixAutoUpdate = false;
  group.add(brett);
  const plate = new MeshBuilder();
  const paint = new MeshBuilder();
  const walls = new MeshBuilder();

  // --- Platte: Reihen zu 1 m, darin Stücke zu 0,5 m – zusammengefasst zu Streifen ---------------------------
  {
    const DZ = 1;
    const DX = 0.5;
    const top = Y - 0.04;
    const bot = Y - DICKE;
    for (let z = Z0; z < Z1 - 1e-6; z += DZ) {
      const za = z;
      const zb = Math.min(Z1, z + DZ);
      const zm = (za + zb) / 2;
      // Leimfugen: die Platte ist aus Streifen verleimt, 4 m breit, abwechselnd heller und dunkler
      const tone = Math.floor((zm - Z0) / 4) % 2 === 0 ? AHORN : AHORN_2;
      let run = Number.NaN;
      for (let x = X0; x <= X1 + 1e-6; x += DX) {
        const solid = x < X1 - 1e-6 && solidAt(x + DX / 2, zm);
        if (solid && run !== run) run = x;
        if ((!solid || x >= X1 - 1e-6) && run === run) {
          const xa = run;
          const xb = Math.min(X1, x);
          plate.quad([xa, top, zb], [xb, top, zb], [xb, top, za], [xa, top, za], tone);
          fq(plate, [xa, bot, za], [xb, bot, za], [xb, bot, zb], [xa, bot, zb], AHORN_D, DOWN);
          // Stirnseiten an den Enden eines Streifens (am Loch, an der Grube, am Rand)
          fq(plate, [xa, bot, za], [xa, bot, zb], [xa, top, zb], [xa, top, za], AHORN_D, [-1, 0, 0]);
          fq(plate, [xb, bot, zb], [xb, bot, za], [xb, top, za], [xb, top, zb], AHORN_D, [1, 0, 0]);
          run = Number.NaN;
        }
      }
    }
    // Seitenflächen längs der Reihen: wo eine Reihe Platte hat und die nächste nicht (Rand, Grube, Zielloch)
    for (let x = X0; x < X1 - 1e-6; x += 0.5) {
      const xm = x + 0.25;
      for (let z = Z0; z <= Z1 + 1e-6; z += 1) {
        const above = z > Z0 + 1e-6 && solidAt(xm, z - 0.5);
        const below = z < Z1 - 1e-6 && solidAt(xm, z + 0.5);
        if (above === below) continue;
        const zz = Math.min(Z1, z);
        fq(plate, [x, Y - DICKE, zz], [x + 0.5, Y - DICKE, zz], [x + 0.5, Y - 0.04, zz], [x, Y - 0.04, zz], AHORN_D, [0, 0, above ? 1 : -1]);
      }
    }
    // Leiste rings um die Platte
    const L = 0.5;
    const H = 0.7;
    plate.box((X0 + X1) / 2, Y + H / 2 - 0.04, Z0 + L / 2, X1 - X0, H, L, NUSS, 0, NUSS_H);
    plate.box((X0 + X1) / 2, Y + H / 2 - 0.04, Z1 - L / 2, X1 - X0, H, L, NUSS, 0, NUSS_H);
    // (an West- und Ostkante nur außerhalb von Einwurf und Rutsche)
    for (const x of [X0 + L / 2, X1 - L / 2]) {
      plate.box(x, Y + H / 2 - 0.04, (Z0 + (-8)) / 2, L, H, -8 - Z0, NUSS, 0, NUSS_H);
      plate.box(x, Y + H / 2 - 0.04, (8 + Z1) / 2, L, H, Z1 - 8, NUSS, 0, NUSS_H);
    }
    // Unterzüge: ein Gitter aus Balken unter der Platte
    for (let x = X0 + 6; x < X1 - 3; x += 14) plate.box(x, Y - DICKE - 0.5, (Z0 + Z1) / 2, 0.8, 1, Z1 - Z0 - 2, BUCHE_D);
    for (let z = Z0 + 6; z < Z1 - 3; z += 12) {
      // (nicht quer durch die Rutsche)
      plate.box((X0 + SLOT.x0) / 2, Y - DICKE - 1.3, z, SLOT.x0 - X0 - 2, 0.6, 0.8, BUCHE_D);
      if (Math.abs(z) > 9) plate.box((SLOT.x0 + X1) / 2, Y - DICKE - 1.3, z, X1 - SLOT.x0 - 2, 0.6, 0.8, BUCHE_D);
    }
  }

  // --- Löcher: Schacht durch die Platte, dunkler Rand, weiße Linie -------------------------------------------
  for (const h of holes) {
    const N = 28;
    for (let k = 0; k < N; k++) {
      const a0 = (k / N) * TAU;
      const a1 = ((k + 1) / N) * TAU;
      const c0 = Math.cos(a0);
      const s0 = Math.sin(a0);
      const c1 = Math.cos(a1);
      const s1 = Math.sin(a1);
      const r0 = h.r;
      const r1 = h.r + RAND;
      // Rand (auf der Platte, etwas erhaben – er deckt die Stufen von Platte und Boden zu)
      fq(plate, [h.x + c0 * r1, Y + 0.012, h.z + s0 * r1], [h.x + c0 * r0, Y + 0.012, h.z + s0 * r0], [h.x + c1 * r0, Y + 0.012, h.z + s1 * r0], [h.x + c1 * r1, Y + 0.012, h.z + s1 * r1], k % 2 === 0 ? NUSS : NUSS_H, UP);
      // Schacht
      fq(plate, [h.x + c0 * r0, Y + 0.012, h.z + s0 * r0], [h.x + c0 * r0, Y - DICKE, h.z + s0 * r0], [h.x + c1 * r0, Y - DICKE, h.z + s1 * r0], [h.x + c1 * r0, Y + 0.012, h.z + s1 * r0], LOCH, [-(c0 + c1), 0, -(s0 + s1)]);
      // weiße Linie außen am Rand
      const w0 = h.r + RAND - 0.28;
      const w1 = h.r + RAND - 0.06;
      fq(paint, [h.x + c0 * w1, Y + 0.03, h.z + s0 * w1], [h.x + c0 * w0, Y + 0.03, h.z + s0 * w0], [h.x + c1 * w0, Y + 0.03, h.z + s1 * w0], [h.x + c1 * w1, Y + 0.03, h.z + s1 * w1], WEISS, UP);
    }
  }

  // --- Das Zielloch: rot-weißer Rahmen, Zielstreifen an der Kante ---------------------------------------------
  {
    const s = SLOT;
    const H = 0.06;
    for (let k = 0; k < 12; k++) {
      const z0 = s.z0 + ((s.z1 - s.z0) * k) / 12;
      const z1 = s.z0 + ((s.z1 - s.z0) * (k + 1)) / 12;
      fq(paint, [s.x0 - 1.4, Y + H, z1], [s.x0, Y + H, z1], [s.x0, Y + H, z0], [s.x0 - 1.4, Y + H, z0], k % 2 === 0 ? LINIE : WEISS, UP);
    }
    plate.box((s.x0 + s.x1) / 2 + 0.7, Y + 0.3, s.z0 - 0.5, s.x1 - s.x0 + 1.4, 0.7, 1, ROT, 0, WEISS);
    plate.box((s.x0 + s.x1) / 2 + 0.7, Y + 0.3, s.z1 + 0.5, s.x1 - s.x0 + 1.4, 0.7, 1, ROT, 0, WEISS);
    plate.box(s.x1 + 0.7, Y + 0.3, 0, 1.4, 0.7, s.z1 - s.z0 + 2, ROT, 0, WEISS);
  }

  // --- Gänge: Boden (Platte unter dem Boden liegt tiefer), Pfadlinie, Banden ----------------------------------
  const dynSegs: number[] = [];
  /** Ein Bodenstück von i nach j zwischen l0 und l1 (in Querstreifen, die um die Löcher ausgespart sind). */
  const floor = (i: number, l0: number, l1: number, c: RGB, out: MeshBuilder): void => {
    const j = t.next[i];
    const near = holes.some((h) => Math.hypot(h.x - t.px[i], h.z - t.pz[i]) < t.wh[i] + h.r + 2);
    if (!near) {
      out.quad(P(i, l0, 0), P(i, l1, 0), P(j, l1, 0), P(j, l0, 0), c);
      return;
    }
    const n = Math.max(1, Math.ceil((l1 - l0) / 0.5));
    for (let k = 0; k < n; k++) {
      const a = l0 + ((l1 - l0) * k) / n;
      const z = l0 + ((l1 - l0) * (k + 1)) / n;
      const q = [P(i, a, 0), P(i, z, 0), P(j, z, 0), P(j, a, 0)];
      if (q.some((p) => inHole(p[0], p[2], 0.05))) continue;
      out.quad(q[0], q[1], q[2], q[3], c);
    }
  };
  for (let i = 0; i < t.total; i++) {
    if (!onBoard(i) || !piece(i)) continue;
    const j = t.next[i];
    if (!full(i) || !full(j)) {
      dynSegs.push(i);
      continue;
    }
    const chute = t.py[i] < Y - 3;
    const e = t.edge[i] | t.edge[j];
    const wh = t.wh[i];
    const tone = Math.floor(i / 4) % 2 === 0;
    const c = chute ? (tone ? RUTSCHE_C : RUTSCHE_2) : tone ? BODEN : BODEN_2;
    // An Gabelung und Einmündung: Die Hauptstrecke zeichnet den Boden; die Abzweigung nur ihre eigene Hälfte.
    const freeSide = t.branchOf[i] >= 0 ? (e & EDGE_FREE_L ? -1 : e & EDGE_FREE_R ? 1 : 0) : 0;
    const l0 = freeSide < 0 ? 0 : -wh;
    const l1 = freeSide > 0 ? 0 : wh;
    floor(i, l0, l1, c, plate);
    // Pfadlinie: gestrichelt in der Mitte (wie auf dem Spielbrett); in der Rutsche keine
    if (!chute && t.branchOf[i] < 0 && i % 6 < 4 && !holes.some((h) => Math.hypot(h.x - t.px[i], h.z - t.pz[i]) < h.r + RAND + 0.4)) {
      paint.quad(P(i, -0.22, 0.02), P(i, 0.22, 0.02), P(j, 0.22, 0.02), P(j, -0.22, 0.02), LINIE);
    }
    // Offene Kante: Stirnseite hinunter und ein dunkler Strich am Rand
    for (const side of [-1, 1]) {
      const open = (t.edge[i] & (side < 0 ? EDGE_OPEN_L : EDGE_OPEN_R)) !== 0;
      const free = (e & (side < 0 ? EDGE_FREE_L : EDGE_FREE_R)) !== 0;
      if (open) {
        const a = P(i, side * wh, 0);
        const bb = P(j, side * wh, 0);
        const a2 = P(i, side * wh, -DICKE);
        const b2 = P(j, side * wh, -DICKE);
        const outward: V3 = [rightX(t, i) * side, 0, rightZ(t, i) * side];
        fq(plate, a, a2, b2, bb, AHORN_D, outward);
        fq(paint, P(i, side * (wh - 0.5), 0.025), P(i, side * wh, 0.025), P(j, side * wh, 0.025), P(j, side * (wh - 0.5), 0.025), LINIE, UP);
        // Unterseite des Stegs über der Grube
        if (!solidAt(t.px[i] + rightX(t, i) * side * (wh + 1), t.pz[i] + rightZ(t, i) * side * (wh + 1))) {
          const u0 = P(i, side * wh, -DICKE);
          const u1 = P(j, side * wh, -DICKE);
          const m0 = P(i, 0, -DICKE);
          const m1 = P(j, 0, -DICKE);
          fq(plate, m0, m1, u1, u0, AHORN_D, DOWN);
        }
        continue;
      }
      if (free) continue;
      // Bande: innen bei wh, BANDE_T dick, in der Rutsche als hohe Seitenwand
      const h = chute ? RUTSCHE_WAND : BANDE_H;
      const lin = side * wh;
      const lout = side * (wh + BANDE_T);
      const ai = P(i, lin, 0);
      const ao = P(i, lout, 0);
      const bi = P(j, lin, 0);
      const bo = P(j, lout, 0);
      const up = (p: V3, d: number): V3 => [p[0], p[1] + d, p[2]];
      const cw = Math.floor(i / 3) % 2 === 0 ? KIRSCH : KIRSCH_2;
      const out: V3 = [rightX(t, i) * side, 0, rightZ(t, i) * side];
      const inn: V3 = [-out[0], 0, -out[2]];
      fq(walls, ai, bi, up(bi, h), up(ai, h), cw, inn);
      fq(walls, bo, ao, up(ao, h), up(bo, h), KIRSCH_D, out);
      fq(walls, up(ai, h), up(bi, h), up(bo, h), up(ao, h), KANTE, UP);
    }
    // Rutsche: hängt an Streben unter der Platte
    if (chute && i % 8 === 0 && t.px[i] > SLOT.x1 + 2 && t.px[i] < X1 - 2) {
      for (const side of [-1, 1]) {
        const p = P(i, side * (wh + BANDE_T * 0.5), RUTSCHE_WAND);
        stick(walls, p, [p[0], Y - DICKE - 0.2, p[2]], 0.22, BUCHE_D, 5);
      }
      walls.box(t.px[i], t.py[i] - 0.5, t.pz[i], 1, 0.6, (wh + BANDE_T) * 2, BUCHE_D);
    }
  }

  // --- Rinnen der Kugeln (Mulden an beiden Enden) --------------------------------------------------------------
  for (const ball of t.balls) {
    const dx = ball.bx - ball.ax;
    const dz = ball.bz - ball.az;
    const l = Math.hypot(dx, dz);
    const nx = -dz / l;
    const nz = dx / l;
    const w = 0.7;
    fq(paint, [ball.ax + nx * w, Y + 0.022, ball.az + nz * w], [ball.bx + nx * w, Y + 0.022, ball.bz + nz * w], [ball.bx - nx * w, Y + 0.022, ball.bz - nz * w], [ball.ax - nx * w, Y + 0.022, ball.az - nz * w], RINNE, UP);
    for (const [x, z] of [
      [ball.ax, ball.az],
      [ball.bx, ball.bz],
    ]) {
      for (let k = 0; k < 16; k++) {
        const a0 = (k / 16) * TAU;
        const a1 = ((k + 1) / 16) * TAU;
        const r = ball.r * 0.55;
        paint.tri([x, Y + 0.024, z], [x + Math.cos(a1) * r, Y + 0.024, z + Math.sin(a1) * r], [x + Math.cos(a0) * r, Y + 0.024, z + Math.sin(a0) * r], shade(RINNE, 0.85));
      }
    }
  }

  // --- Zahnstangen an Nord- und Südkante (gehören zum Brett: sie gehen mit ihm auf und ab) -----------------------
  const RACKS = [
    { x: -24, z: Z0 - 1.6 },
    { x: 24, z: Z0 - 1.6 },
    { x: -24, z: Z1 + 1.6 },
    { x: 24, z: Z1 + 1.6 },
  ];
  for (const r of RACKS) {
    const len = Y + 8;
    walls.box(r.x, Y - len / 2, r.z, 1.4, len, 1.4, STAHL_D, 0, STAHL);
    // Zähne
    const face = r.z < 0 ? -1 : 1;
    for (let y = Y - 2; y > Y - len + 1; y -= 1.1) walls.box(r.x, y, r.z + face * 0.9, 1.2, 0.5, 0.5, STAHL);
    // Kragarm zur Platte
    plate.box(r.x, Y - DICKE / 2, (r.z + (r.z < 0 ? Z0 : Z1)) / 2, 2.2, DICKE, 3.4, BUCHE_D);
  }

  const plateMesh = new THREE.Mesh(plate.build(), toon);
  const paintMesh = new THREE.Mesh(paint.build(), paintMat);
  // (Die Banden ohne Kontur – wie die Banden der stehenden Welt; die helle Kante oben zeichnet sie nach.)
  const wallMesh = new THREE.Mesh(walls.build(), toon);
  for (const m of [plateMesh, paintMesh, wallMesh]) {
    m.frustumCulled = false;
    m.matrixAutoUpdate = false;
    brett.add(m);
    disposables.push(m.geometry);
  }

  // =======================================================================================================
  // Übergänge (Ecken je Bild): Boden und Banden mit weichem Hub
  // =======================================================================================================
  const dyn = new Dyn(dynSegs.length * 16 + 16);
  const dynMesh = new THREE.Mesh(dyn.geo, toon);
  dynMesh.frustumCulled = false;
  group.add(dynMesh);
  disposables.push(dyn);
  const Q = (i: number, lat: number, dy: number, time: number): V3 => {
    const p = P(i, lat, dy);
    p[1] += t.boardW[i] * boardLiftXZ(b, p[0], p[2], time);
    return p;
  };

  // =======================================================================================================
  // Stahlkugeln
  // =======================================================================================================
  // (eine Instanzgruppe für die Kugeln samt Kontur, eine für ihre Schatten)
  const balls: { axis: THREE.Vector3; len: number; r: number }[] = [];
  let ballMesh: THREE.InstancedMesh;
  let shadowMesh: THREE.InstancedMesh;
  {
    const geo = new THREE.IcosahedronGeometry(1, detail ? 3 : 2);
    const pos = geo.getAttribute('position');
    const col = new Float32Array(pos.count * 3);
    for (let k = 0; k < pos.count; k++) {
      const x = pos.getX(k);
      const y = pos.getY(k);
      const z = pos.getZ(k);
      // ein Band rundherum (zeigt, dass sie rollt), oben ein Glanzfleck
      let c = STAHL;
      if (Math.abs(x) < 0.14) c = STAHL_D;
      if (y > 0.5 && z > 0.15 && x < 0.3) c = [1, 1, 1];
      col[k * 3] = c[0];
      col[k * 3 + 1] = c[1];
      col[k * 3 + 2] = c[2];
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const shadowGeo = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({ color: 0x2a1a10, transparent: true, opacity: 0.35, depthWrite: false });
    disposables.push(geo, shadowGeo, shadowMat);
    ballMesh = new THREE.InstancedMesh(geo, toon, Math.max(1, t.balls.length));
    withOutline(ballMesh, 0.03);
    shadowMesh = new THREE.InstancedMesh(shadowGeo, shadowMat, Math.max(1, t.balls.length));
    for (const m of [ballMesh, shadowMesh]) {
      m.frustumCulled = false;
      group.add(m);
    }
    disposables.push(ballMesh, shadowMesh);
    for (const ball of t.balls) {
      const dx = ball.bx - ball.ax;
      const dz = ball.bz - ball.az;
      balls.push({ axis: new THREE.Vector3(dz, 0, -dx).normalize(), len: ball.len, r: ball.r });
    }
  }
  const pose = newBallPose();

  // =======================================================================================================
  // Gestell, Achse, Antrieb, Anzeigen (feststehend)
  // =======================================================================================================
  const frame = new MeshBuilder();
  const ground = (x: number, z: number): number => world.groundY(x, z);
  const RAHMEN_Y = Y + 9;
  const corners: [number, number][] = [
    [X0 - 5, Z0 - 6],
    [X1 + 5, Z0 - 6],
    [X1 + 5, Z1 + 6],
    [X0 - 5, Z1 + 6],
  ];
  // Eckpfosten und Rahmen ganz oben (über der höchsten Lage des Bretts)
  for (const [x, z] of corners) {
    frame.box(x, (ground(x, z) + RAHMEN_Y) / 2, z, 2.6, RAHMEN_Y - ground(x, z), 2.6, BUCHE, 0, BUCHE_D);
    frame.box(x, RAHMEN_Y + 0.8, z, 3.4, 1.6, 3.4, ROT, 0, ROT_D);
  }
  for (let k = 0; k < 4; k++) {
    const [ax, az] = corners[k];
    const [bx, bz] = corners[(k + 1) % 4];
    frame.box((ax + bx) / 2, RAHMEN_Y - 0.6, (az + bz) / 2, Math.abs(bx - ax) + 1.6, 1.2, Math.abs(bz - az) + 1.6, BUCHE, 0, NUSS_H);
  }
  // Mittelpfosten an Nord- und Südseite (dort sitzen die Zahnräder) und Streben
  for (const z of [Z0 - 6, Z1 + 6]) {
    for (const x of [-48, 0, 48]) frame.box(x, (ground(x, z) + RAHMEN_Y) / 2, z, 1.8, RAHMEN_Y - ground(x, z), 1.8, BUCHE, 0, BUCHE_D);
  }
  // Lagerböcke der Achse (West, Mitte-West, Ost) – unter der Platte, die Rutsche bleibt frei
  const LAGER = [X0 + 4, -48, -16];
  for (const x of LAGER) {
    const g0 = ground(x, 0);
    frame.box(x, (g0 + Y - DICKE - 1.6) / 2, 0, 2.4, Y - DICKE - 1.6 - g0, 4, NUSS, 0, NUSS_D);
    disc(frame, [x, Y - DICKE - 1.2, 0], 1, 0, 1.6, 2.6, MESSING_D, MESSING, 18);
  }
  // Portal über der Rutsche an der Ostkante (trägt die Achse dort)
  for (const z of [-9.5, 9.5]) frame.box(X1 + 3, (ground(X1 + 3, z) + Y - 2) / 2, z, 2, Y - 2 - ground(X1 + 3, z), 2, NUSS, 0, NUSS_D);
  frame.box(X1 + 3, Y - 2.5, 0, 2.4, 1.4, 21, NUSS, 0, NUSS_H);
  // Achse: eine Welle längs der Mitte, unter der Platte (wo das Brett sich nicht hebt)
  stick(frame, [X0 + 2, Y - DICKE - 1.2, 0], [SLOT.x0 - 1, Y - DICKE - 1.2, 0], 0.6, MESSING, 10);
  // Zahnräder unter den Zahnstangen: drehen sich, wenn das Brett kippt
  const gearGeo = new MeshBuilder();
  {
    const n = 14;
    const r = 3.2;
    for (let k = 0; k < n; k++) {
      const a0 = (k / n) * TAU;
      const a1 = ((k + 1) / n) * TAU;
      const am = (a0 + a1) / 2;
      gearGeo.quad([Math.cos(a0) * r, Math.sin(a0) * r, -0.6], [Math.cos(a1) * r, Math.sin(a1) * r, -0.6], [Math.cos(a1) * r, Math.sin(a1) * r, 0.6], [Math.cos(a0) * r, Math.sin(a0) * r, 0.6], MESSING_D);
      gearGeo.tri([0, 0, 0.6], [Math.cos(a0) * r, Math.sin(a0) * r, 0.6], [Math.cos(a1) * r, Math.sin(a1) * r, 0.6], MESSING);
      gearGeo.tri([0, 0, -0.6], [Math.cos(a1) * r, Math.sin(a1) * r, -0.6], [Math.cos(a0) * r, Math.sin(a0) * r, -0.6], MESSING);
      const tx = Math.cos(am) * (r + 0.5);
      const ty = Math.sin(am) * (r + 0.5);
      gearGeo.box(tx, ty, 0, 0.9, 0.9, 1.2, MESSING, -am);
    }
    stick(gearGeo, [0, 0, -1.4], [0, 0, 1.4], 0.5, STAHL_D, 8);
  }
  const gearG = gearGeo.build();
  disposables.push(gearG);
  // (eine Instanzgruppe: Lage fest, Drehung je Bild)
  const gearMesh = new THREE.InstancedMesh(gearG, toon, RACKS.length);
  gearMesh.frustumCulled = false;
  group.add(gearMesh);
  disposables.push(gearMesh);
  const gears: { pos: THREE.Vector3; rack: (typeof RACKS)[number] }[] = [];
  for (const r of RACKS) {
    const gy = ground(r.x, r.z) + 4;
    gears.push({ pos: new THREE.Vector3(r.x - 3.4, gy, r.z), rack: r });
    // Lagerbock des Zahnrads
    frame.box(r.x - 3.4, (ground(r.x, r.z) + gy) / 2, r.z + (r.z < 0 ? -1.6 : 1.6), 1.6, gy - ground(r.x, r.z), 1, NUSS_D);
  }
  // Drehknöpfe: rot im Süden (vom Start aus zu sehen), blau im Westen (an der Rampe) – drehen sich mit der Neigung
  const knobGeo = (c: RGB, d: RGB, h: RGB): THREE.BufferGeometry => {
    const kb = new MeshBuilder();
    disc(kb, [0, 0, 0], 0, 1, 7, 2.4, d, c, 32);
    disc(kb, [0, 0, 1.6], 0, 1, 4.2, 1, c, h, 24);
    // Griffrippen
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * TAU;
      kb.box(Math.cos(a) * 7.1, Math.sin(a) * 7.1, 0, 0.8, 0.8, 2.2, d, -a);
    }
    // Zeigerstrich
    kb.box(0, 4.6, 2.15, 0.9, 4.4, 0.2, WEISS);
    const g = kb.build();
    disposables.push(g);
    return g;
  };
  const knobRed = knobGeo(ROT, ROT_D, rgb(0xe85a44));
  const knobBlue = knobGeo(BLAU, BLAU_D, rgb(0x4f8fe0));
  const knobs: THREE.Mesh[] = [];
  const knobAt = (x: number, y: number, z: number, rotY: number, geo: THREE.BufferGeometry): void => {
    const m = new THREE.Mesh(geo, toon);
    withOutline(m, 0.05);
    m.position.set(x, y, z);
    m.rotation.order = 'YXZ';
    m.rotation.y = rotY;
    group.add(m);
    knobs.push(m);
    // Welle in den Rahmen
    stick(frame, [x, y, z], [x - Math.sin(rotY) * 4, y, z - Math.cos(rotY) * 4], 1, STAHL_D, 8);
  };
  knobAt(0, Y - 2, Z1 + 10, 0, knobRed);
  knobAt(X0 - 9, Y - 4, -30, -Math.PI / 2, knobBlue);
  // Neigungszeiger: Halbkreis-Skala mit Zeiger und Lampen – an der Einwurfklappe, am Nordgang, am Südgang
  const dials: { pos: THREE.Vector3; rotY: number }[] = [];
  const needleGeo = new MeshBuilder();
  needleGeo.box(0, 2.6, 0, 0.5, 5.2, 0.3, LINIE);
  disc(needleGeo, [0, 0, 0], 0, 1, 0.7, 0.5, MESSING_D, MESSING, 12);
  const needleG = needleGeo.build();
  disposables.push(needleG);
  const lampDyn = new Dyn(64);
  const lampMesh = new THREE.Mesh(lampDyn.geo, glowMat);
  lampMesh.frustumCulled = false;
  group.add(lampMesh);
  disposables.push(lampDyn);
  const lampPos: { x: number; y: number; z: number; rotY: number }[] = [];
  const dialAt = (x: number, z: number, rotY: number): void => {
    const g0 = ground(x, z);
    const top = Y + 6;
    const fx = Math.sin(rotY);
    const fz = Math.cos(rotY);
    const ux = fz;
    const uz = -fx;
    frame.box(x, (g0 + top) / 2, z, 1.4, top - g0, 1.4, BUCHE, rotY, BUCHE_D);
    // Skala: Halbkreis aus Feldern, links blau (Norden tief), rechts rot (Süden tief)
    const cy = top + 1;
    for (let k = 0; k < 12; k++) {
      const a0 = Math.PI - (k / 12) * Math.PI;
      const a1 = Math.PI - ((k + 1) / 12) * Math.PI;
      const R0 = 3.4;
      const R1 = 6.2;
      const c = k < 6 ? (k % 2 === 0 ? BLAU : BLAU_D) : k % 2 === 0 ? ROT : ROT_D;
      const p = (a: number, r: number): V3 => [x + ux * Math.cos(a) * r + fx * 0.8, cy + Math.sin(a) * r, z + uz * Math.cos(a) * r + fz * 0.8];
      frame.quad(p(a0, R0), p(a1, R0), p(a1, R1), p(a0, R1), c);
      frame.quad(p(a1, R0), p(a0, R0), p(a0, R1), p(a1, R1), WEISS);
    }
    frame.box(x, cy - 0.4, z, 13, 0.8, 1.2, NUSS, rotY, NUSS_H);
    dials.push({ pos: new THREE.Vector3(x + fx * 1.4, cy, z + fz * 1.4), rotY });
    lampPos.push({ x: x - ux * 5, y: cy - 2, z: z - uz * 5, rotY }, { x: x + ux * 5, y: cy - 2, z: z + uz * 5, rotY });
  };
  dialAt(X0 - 12, 14, -Math.PI / 2);
  dialAt(0, Z0 - 10, Math.PI);
  dialAt(64, Z1 + 12, 0);
  // (die Zeiger: eine Instanzgruppe)
  const needleMesh = new THREE.InstancedMesh(needleG, toon, dials.length);
  needleMesh.frustumCulled = false;
  group.add(needleMesh);
  disposables.push(needleMesh);

  // --- Der Holztrichter: Die Bahn läuft an seiner Wand hinab. Innen fällt die Trichterwand von ihrer Kante zum Auslauf,
  //     außen reicht eine Schürze aus Dauben bis zum Boden. -----------------------------------------------------------
  {
    const SPOUT = 9;
    const spoutY = -0.4;
    for (let i = 0; i < t.n; i++) {
      const j = t.next[i];
      const d = Math.hypot(t.px[i] - TRICHTER.x, t.pz[i] - TRICHTER.z);
      if (Math.abs(d - TRICHTER.r) > 3 || onBoard(i) || t.py[i] > 9) continue;
      const lc = (TRICHTER.x - t.px[i]) * rightX(t, i) + (TRICHTER.z - t.pz[i]) * rightZ(t, i);
      const inner = lc > 0 ? 1 : -1;
      const wo = t.wh[i] + 0.5;
      const oi = P(i, -inner * wo, 0);
      const oj = P(j, -inner * wo, 0);
      const stave = Math.floor(i / 2) % 2 === 0 ? BUCHE : shade(BUCHE, 0.9);
      const gi = ground(oi[0], oi[2]) - 0.2;
      const gj = ground(oj[0], oj[2]) - 0.2;
      const outward: V3 = [-inner * rightX(t, i), 0, -inner * rightZ(t, i)];
      fq(frame, oi, oj, [oj[0], gj, oj[2]], [oi[0], gi, oi[2]], stave, outward);
      // Messingband in fester Höhe über dem Boden
      for (const h of [1.4, 4.2]) {
        if (oi[1] - gi < h + 0.6) continue;
        const a1: V3 = [oi[0], gi + h, oi[2]];
        const b1: V3 = [oj[0], gj + h, oj[2]];
        const nx = -inner * rightX(t, i) * 0.08;
        const nz = -inner * rightZ(t, i) * 0.08;
        const A: V3 = [a1[0] + nx, a1[1] - 0.35, a1[2] + nz];
        const B: V3 = [b1[0] + nx, b1[1] - 0.35, b1[2] + nz];
        const C: V3 = [b1[0] + nx, b1[1] + 0.35, b1[2] + nz];
        const D: V3 = [a1[0] + nx, a1[1] + 0.35, a1[2] + nz];
        fq(frame, A, B, C, D, MESSING, outward);
      }
      // Innen: von der Kante zum Auslauf
      const ii = P(i, inner * wo, -0.3);
      const ij = P(j, inner * wo, -0.3);
      const toSpout = (p: V3): V3 => {
        const dx = p[0] - TRICHTER.x;
        const dz = p[2] - TRICHTER.z;
        const l = Math.hypot(dx, dz) || 1;
        return [TRICHTER.x + (dx / l) * SPOUT, spoutY, TRICHTER.z + (dz / l) * SPOUT];
      };
      const si = toSpout(ii);
      const sj = toSpout(ij);
      const c = Math.floor(i / 3) % 2 === 0 ? AHORN : AHORN_2;
      fq(frame, ii, ij, sj, si, c, UP);
    }
    // Auslauf: ein dunkles Loch mit Messingring
    for (let k = 0; k < 24; k++) {
      const a0 = (k / 24) * TAU;
      const a1 = ((k + 1) / 24) * TAU;
      frame.tri([TRICHTER.x, spoutY - 0.05, TRICHTER.z], [TRICHTER.x + Math.cos(a1) * SPOUT, spoutY - 0.05, TRICHTER.z + Math.sin(a1) * SPOUT], [TRICHTER.x + Math.cos(a0) * SPOUT, spoutY - 0.05, TRICHTER.z + Math.sin(a0) * SPOUT], LOCH);
      frame.quad(
        [TRICHTER.x + Math.cos(a0) * SPOUT, spoutY + 0.02, TRICHTER.z + Math.sin(a0) * SPOUT],
        [TRICHTER.x + Math.cos(a1) * SPOUT, spoutY + 0.02, TRICHTER.z + Math.sin(a1) * SPOUT],
        [TRICHTER.x + Math.cos(a1) * (SPOUT + 1.2), spoutY + 0.3, TRICHTER.z + Math.sin(a1) * (SPOUT + 1.2)],
        [TRICHTER.x + Math.cos(a0) * (SPOUT + 1.2), spoutY + 0.3, TRICHTER.z + Math.sin(a0) * (SPOUT + 1.2)],
        MESSING,
      );
    }
  }

  const frameMesh = new THREE.Mesh(frame.build(), toon);
  withOutline(frameMesh, 0.05);
  group.add(frameMesh);
  disposables.push(frameMesh.geometry);

  // =======================================================================================================
  // Je Bild
  // =======================================================================================================
  const M = new THREE.Matrix4();
  const m16: number[] = [];
  const q = new THREE.Quaternion();
  const vec = new THREE.Vector3();
  const scl = new THREE.Vector3();
  const eul = new THREE.Euler();
  return {
    group,
    update(time: number, seconds: number) {
      // Das Brett: dieselbe Abbildung wie die Physik
      boardMatrix(b, time, m16);
      M.set(m16[0], m16[1], m16[2], m16[3], m16[4], m16[5], m16[6], m16[7], m16[8], m16[9], m16[10], m16[11], m16[12], m16[13], m16[14], m16[15]);
      brett.matrix.copy(M);
      brett.matrixWorldNeedsUpdate = true;

      // Übergänge
      dyn.begin();
      for (const i of dynSegs) {
        const j = t.next[i];
        const wh = t.wh[i];
        const tone = Math.floor(i / 4) % 2 === 0;
        const chute = t.py[i] < Y - 3;
        fq(dyn, Q(i, -wh, 0, time), Q(i, wh, 0, time), Q(j, wh, 0, time), Q(j, -wh, 0, time), chute ? (tone ? RUTSCHE_C : RUTSCHE_2) : tone ? BODEN : BODEN_2, UP);
        const h = chute ? RUTSCHE_WAND : BANDE_H;
        for (const side of [-1, 1]) {
          const ai = Q(i, side * wh, 0, time);
          const bi = Q(j, side * wh, 0, time);
          const ao = Q(i, side * (wh + BANDE_T), 0, time);
          const bo = Q(j, side * (wh + BANDE_T), 0, time);
          const up = (p: V3): V3 => [p[0], p[1] + h, p[2]];
          const inn: V3 = [-rightX(t, i) * side, 0, -rightZ(t, i) * side];
          fq(dyn, ai, bi, up(bi), up(ai), KIRSCH, inn);
          fq(dyn, up(ai), up(bi), up(bo), up(ao), KANTE, UP);
        }
        // Stirnseite unter dem Übergang
        fq(dyn, Q(j, -wh, -0.8, time), Q(j, wh, -0.8, time), Q(i, wh, -0.8, time), Q(i, -wh, -0.8, time), NUSS_D, DOWN);
      }
      dyn.end();

      // Kugeln (rollen: Drehung um die Achse quer zur Rinne, so weit, wie sie gerollt sind)
      t.balls.forEach((ball, k) => {
        ballPose(t, ball, time, pose);
        const v = balls[k];
        vec.set(pose.x, pose.y, pose.z);
        q.setFromAxisAngle(v.axis, (pose.u * v.len) / v.r);
        scl.setScalar(v.r);
        M.compose(vec, q, scl);
        ballMesh.setMatrixAt(k, M);
        vec.set(pose.x, pose.y - ball.r + 0.06, pose.z);
        q.identity();
        scl.setScalar(v.r * 0.9);
        M.compose(vec, q, scl);
        shadowMesh.setMatrixAt(k, M);
      });
      ballMesh.instanceMatrix.needsUpdate = true;
      shadowMesh.instanceMatrix.needsUpdate = true;

      // Zahnräder, Drehknöpfe und Zeiger: drehen mit dem Hub bzw. der Neigung
      const k = boardSlope(b, time);
      gears.forEach((g, n) => {
        eul.set(0, 0, boardLiftXZ(b, g.rack.x, g.rack.z, time) / 3.7);
        q.setFromEuler(eul);
        scl.setScalar(1);
        M.compose(g.pos, q, scl);
        gearMesh.setMatrixAt(n, M);
      });
      gearMesh.instanceMatrix.needsUpdate = true;
      for (const m of knobs) m.rotation.z = -Math.atan(k) * 9;
      const warn = boardWarning(b, time);
      const turning = boardTurning(b, time) > 0;
      dials.forEach((d, n) => {
        eul.set(0, d.rotY, Math.atan(k) * 6, 'YXZ');
        q.setFromEuler(eul);
        scl.setScalar(1);
        M.compose(d.pos, q, scl);
        needleMesh.setMatrixAt(n, M);
      });
      needleMesh.instanceMatrix.needsUpdate = true;
      lampDyn.begin();
      lampPos.forEach((p, idx) => {
        const isWarn = idx % 2 === 0;
        let c: RGB = LAMPE_AUS;
        if (isWarn && warn > 0) c = Math.floor((seconds + warn) * (4 + warn * 6)) % 2 === 0 ? GELB : LAMPE_AUS;
        if (!isWarn && turning) c = Math.floor(seconds * 5) % 2 === 0 ? LAMPE_ROT : shade(LAMPE_ROT, 0.5);
        const fx = Math.sin(p.rotY);
        const fz = Math.cos(p.rotY);
        const ux = fz;
        const uz = -fx;
        const r = 1.1;
        const cx = p.x + fx * 1;
        const cz = p.z + fz * 1;
        for (let s = 0; s < 8; s++) {
          const a0 = (s / 8) * TAU;
          const a1 = ((s + 1) / 8) * TAU;
          lampDyn.tri([cx, p.y, cz], [cx + ux * Math.cos(a0) * r, p.y + Math.sin(a0) * r, cz + uz * Math.cos(a0) * r], [cx + ux * Math.cos(a1) * r, p.y + Math.sin(a1) * r, cz + uz * Math.cos(a1) * r], c);
          lampDyn.tri([cx, p.y, cz], [cx + ux * Math.cos(a1) * r, p.y + Math.sin(a1) * r, cz + uz * Math.cos(a1) * r], [cx + ux * Math.cos(a0) * r, p.y + Math.sin(a0) * r, cz + uz * Math.cos(a0) * r], c);
        }
      });
      lampDyn.end();
    },
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}

/** Für die Prüfung: Höhe der Brettoberfläche an (x, z) zur Rennzeit time, wie die Darstellung sie zeigt (Matrix · Punkt). */
export function shownBoardHeight(t: Track, x: number, z: number, time: number): number {
  const b = t.boards[0];
  const m: number[] = [];
  boardMatrix(b, time, m);
  return m[4] * x + m[5] * b.y + m[6] * z + m[7];
}

/** Für die Prüfung: Fasst die Darstellung den Übergang wie die Physik (Gewicht · Hub)? */
export function shownLinkHeight(t: Track, seg: number, lat: number, time: number): number {
  const x = t.px[seg] + rightX(t, seg) * lat;
  const z = t.pz[seg] + rightZ(t, seg) * lat;
  return t.py[seg] + lat * t.bank[seg] + t.boardW[seg] * boardLiftXZ(t.boards[0], x, z, time);
}
