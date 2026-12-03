// Flipperhalle: Darstellung der Mechanik auf dem Spielfeld (game/flipper.ts, game/tracks/flipper.ts).
//
// Feststehend: die Pilzbumper im Pilzfeld (Fuß mit Lampenkranz, Schaft, Kappe mit Stern), das Gehäuse der Flipperarme,
// der Spinner über dem Boost-Feld vor der Drahtrampe, Lampenkränze um Senkloch und Kickerloch, bunte Einsätze im Spielfeld
// (Pfeile, Sterne, Kreise – manche leuchten im Lauflicht).
//
// Im Takt der Rennzeit (auf jedem Bildschirm gleich):
//   – die Flipperarme: Der linke liegt am Rand seines Schlagfelds auf der Plexiglas-Abzweigung und schlägt quer darüber,
//     der rechte (am Spielfeld neben dem Ausguss) schießt im selben Takt die Stahlkugel ab. Vor jedem Schlag läuft das
//     Lauflicht im Schlagfeld auf die Rampe zu (flipperLamps) – dazu vier große Lampen an der Gabelung;
//   – die Stahlkugeln (ballAt) mit ihrem Schatten; wo eine Kugel gleich die Fahrbahn quert, blinken dort Warnpfeile quer
//     über die Fahrbahn (BALL_WARN vorher) – und solange sie rollt, ein Lichtkranz um die Stelle, an der sie gerade ist.
// Auf Karts antwortend (observe, reine Zierde): Ein Pilzbumper blitzt auf, wenn ihn ein Kart berührt; der Spinner dreht
// sich, wenn ein Kart unter ihm hindurchfährt.
//
// Sprungtücher im Flipper-Stil (registerTrampolineSkin 'flipper'): Gummiband statt Tuchrahmen – weißes Gummi, rosa Polster,
// darum ein Lichtband, das nach jedem Federn aufleuchtet.
//
// Technik: nur eingebaute Materialien, keine Lichtquellen, keine Texturen. Zeichenaufrufe: Feststehendes (Toon + Kontur),
// Einsätze (unbeleuchtet), Lampen (unbeleuchtet, Farben je Bild), Flipperarme (2 × Toon + Kontur), Spinner (Toon),
// je Kugel Kugel (Toon + Kontur) und Schatten.

import * as THREE from 'three';
import { BALL_WARN, FLIPPER_LAMPS, ballAt, flipperLamps, flipperStrikes, flipperSwing, type Ball, type Flipper } from '../../game/flipper';
import type { RenderEntity } from '../../game/view';
import { EDGE_GAP, rightX, rightZ, type Track } from '../../game/track';
import { AUSGUSS, FLIPPER_R, feldY } from '../../game/tracks/flipper';
import { MeshBuilder, mixRgb, seeded, shade, type RGB, type V3 } from '../build';
import type { FxSink } from '../fxApi';
import type { MechanicView } from '../mechanics';
import { rgb, toonMaterial, withOutline } from '../toon';
import type { World } from '../world';
import { buildDefaultTrampoline, registerTrampolineSkin } from './trampolines';

// --- Farben -----------------------------------------------------------------------------------------------------------

const WEISS = rgb(0xf4f2fa);
const CHROM = rgb(0xc9d2e2);
const CHROM_D = rgb(0x7d889c);
const ROSA = rgb(0xff3fae);
const ROT = rgb(0xff3a4e);
const GELB = rgb(0xffe45c);
const CYAN = rgb(0x4ff0ff);
const BLAU = rgb(0x3a6bff);
const GRUEN = rgb(0x5cff8a);
const ORANGE = rgb(0xff9a2a);
const VIOLETT = rgb(0x9a5cff);
const SCHWARZ = rgb(0x1a1424);
const LAMPEN = [ROSA, GELB, CYAN, GRUEN, ORANGE, VIOLETT, ROT, BLAU];

// --- Kleine Bauhilfen -------------------------------------------------------------------------------------------------

/** Senkrechter (auch kegeliger) Zylinder um (x, z) von y0 (Halbmesser r0) bis y1 (r1), mit Deckel oben. */
function zylinder(b: MeshBuilder, x: number, z: number, y0: number, y1: number, r0: number, r1: number, sides: number, col: RGB, top?: RGB): void {
  for (let k = 0; k < sides; k++) {
    const a0 = (k / sides) * Math.PI * 2;
    const a1 = ((k + 1) / sides) * Math.PI * 2;
    const p = (a: number, r: number, y: number): V3 => [x + Math.cos(a) * r, y, z + Math.sin(a) * r];
    b.quad(p(a1, r0, y0), p(a0, r0, y0), p(a0, r1, y1), p(a1, r1, y1), k % 2 === 0 ? col : shade(col, 0.93));
    if (top && r1 > 0.01) b.tri([x, y1, z], p(a1, r1, y1), p(a0, r1, y1), top);
  }
}

/** Lampen: feste Flächen, deren Farbe je Bild zwischen aus (gedimmt) und an wechselt. */
class Lampen {
  private pos: number[] = [];
  private on: RGB[] = [];
  readonly geo = new THREE.BufferGeometry();
  private col: THREE.BufferAttribute | null = null;
  get count(): number {
    return this.on.length;
  }
  /** Ein Viereck (gegen den Uhrzeigersinn von oben); gibt seine Nummer zurück. */
  quad(a: V3, b: V3, c: V3, d: V3, on: RGB): number {
    for (const v of [a, b, c, a, c, d]) this.pos.push(v[0], v[1], v[2]);
    this.on.push(on);
    return this.on.length - 1;
  }
  /** Flache runde Lampe (Achteck) um (x, y, z) mit Halbmesser r, nach oben gewandt. */
  disc(x: number, y: number, z: number, r: number, on: RGB): number {
    const first = this.on.length;
    for (let k = 0; k < 8; k += 2) {
      const p = (a: number): V3 => [x + Math.cos((a * Math.PI) / 4) * r, y, z + Math.sin((a * Math.PI) / 4) * r];
      this.quad([x, y, z], p(k + 2), p(k + 1), p(k), on);
    }
    return first;
  }
  finish(): void {
    this.geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    this.col = new THREE.BufferAttribute(new Float32Array(this.pos.length), 3).setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute('color', this.col);
    this.geo.computeBoundingSphere();
    for (let q = 0; q < this.on.length; q++) this.set(q, 0);
  }
  /** Helligkeit k (0 aus … 1 an, darüber: weißer). */
  set(q: number, k: number, n = 1): void {
    if (!this.col) return;
    const a = this.col.array as Float32Array;
    for (let m = q; m < q + n; m++) {
      const c = this.on[m];
      const off = shade(c, 0.2);
      const v: RGB = k <= 1 ? mixRgb(off, c, k) : mixRgb(c, WEISS, Math.min(1, k - 1));
      for (let j = 0; j < 6; j++) {
        a[m * 18 + j * 3] = v[0];
        a[m * 18 + j * 3 + 1] = v[1];
        a[m * 18 + j * 3 + 2] = v[2];
      }
    }
    this.col.needsUpdate = true;
  }
}

/**
 * Flipperarm, liegend in seinem eigenen Raum: Drehpunkt im Ursprung, er reicht längs +z (Länge len), rund am Drehpunkt
 * (Halbmesser r0), zur Spitze schmaler (r1); Körper weiß, rundum ein rotes Gummi, oben ein Drehteller aus Chrom.
 */
function armGeometry(len: number, r0: number, r1: number, h: number): THREE.BufferGeometry {
  const b = new MeshBuilder();
  // Umriss (von oben gegen den Uhrzeigersinn): hinten um den Drehpunkt herum, vorn um die Spitze; je Punkt die Mitte seines
  // Bogens (für das Gummi, das ein Stück weiter außen liegt).
  const out: { x: number; z: number; cz: number; r: number }[] = [];
  const N = 10;
  for (let k = 0; k <= N; k++) {
    const a = (k / N) * Math.PI;
    out.push({ x: Math.cos(a) * r0, z: -Math.sin(a) * r0, cz: 0, r: r0 });
  }
  for (let k = 0; k <= N; k++) {
    const a = Math.PI + (k / N) * Math.PI;
    out.push({ x: Math.cos(a) * r1, z: len - Math.sin(a) * r1, cz: len, r: r1 });
  }
  const at = (o: (typeof out)[number], grow: number, y: number): V3 => {
    const f = 1 + grow / o.r;
    return [o.x * f, y, o.cz + (o.z - o.cz) * f];
  };
  const ring = (y0: number, y1: number, grow: number, col: RGB): void => {
    for (let k = 0; k < out.length; k++) {
      const A = out[k];
      const B = out[(k + 1) % out.length];
      b.quad(at(A, grow, y0), at(B, grow, y0), at(B, grow, y1), at(A, grow, y1), col);
    }
  };
  ring(0, h * 0.35, 0, WEISS);
  ring(h * 0.35, h * 0.72, 0.18, ROT);
  ring(h * 0.72, h, 0, WEISS);
  // Deckel (der Umriss ist konvex: Fächer um seine Mitte)
  const c: V3 = [0, h, len / 2];
  for (let k = 0; k < out.length; k++) {
    const A = out[k];
    const B = out[(k + 1) % out.length];
    b.tri(c, [A.x, h, A.z], [B.x, h, B.z], WEISS);
  }
  // Drehteller
  zylinder(b, 0, 0, h, h + 0.35, r0 * 0.55, r0 * 0.5, 10, CHROM, CHROM);
  return b.build();
}

// --- Sprungtücher im Flipper-Stil -------------------------------------------------------------------------------------

registerTrampolineSkin('flipper', (spec) => {
  const piece = buildDefaultTrampoline(spec, { cloth: 0x1c1238, ring: 0xff3fae, dot: 0xffe45c, pad: 0xf4f2fa, side: 0xff3fae, spring: 0xc9d2e2, post: 0x7d889c });
  // Lichtband rings um das Gummi: leuchtet nach jedem Federn auf und klingt ab.
  const lamps = new Lampen();
  const n = Math.max(4, Math.round(spec.length / 1.6));
  const v = new THREE.Vector3();
  const w = new THREE.Vector3();
  const strip = (side: number): void => {
    for (let k = 0; k < n; k++) {
      const u0 = (k + 0.15) / n;
      const u1 = (k + 0.85) / n;
      const a = spec.at(u0, side * 1.08, 0.3, v).toArray() as V3;
      const b = spec.at(u1, side * 1.08, 0.3, w).toArray() as V3;
      const a2 = spec.at(u0, side * 1.2, 0.3).toArray() as V3;
      const b2 = spec.at(u1, side * 1.2, 0.3).toArray() as V3;
      if (side > 0) lamps.quad(a, b, b2, a2, k % 2 === 0 ? CYAN : ROSA);
      else lamps.quad(a2, b2, b, a, k % 2 === 0 ? CYAN : ROSA);
    }
  };
  strip(-1);
  strip(1);
  lamps.finish();
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(lamps.geo, mat);
  piece.group.add(mesh);
  let glow = 0;
  let last = 0;
  let lastDent = 0;
  return {
    group: piece.group,
    update(dent: number, u: number, vv: number, seconds: number): void {
      piece.update(dent, u, vv, seconds);
      const dt = Math.max(0, Math.min(0.2, seconds - last));
      last = seconds;
      if (dent > 0.12 && dent > lastDent + 0.05) glow = 1.8;
      lastDent = dent;
      glow = Math.max(0, glow - dt * 2.2);
      // im Ruhezustand ein sanftes Lauflicht, nach dem Federn hell
      for (let q = 0; q < lamps.count; q++) {
        const chase = 0.35 + 0.35 * Math.max(0, Math.sin(seconds * 5 - q * 0.9));
        lamps.set(q, Math.max(chase, glow));
      }
    },
    dispose(): void {
      piece.dispose();
      lamps.geo.dispose();
      mat.dispose();
    },
  };
});

// --- Die Mechanik -------------------------------------------------------------------------------------------------------

interface Crossing {
  ball: number;
  /** Sekunden ab Beginn des Laufs, zu denen die Kugel die Fahrbahn erreicht. */
  at: number;
  seg: number;
  /** erstes Viereck der Warnpfeile und ihre Zahl */
  q: number;
  n: number;
}

/** Ticks, bis die Kugel b wieder an der Stelle ihres Laufs ist, die sie at Sekunden nach Laufbeginn erreicht (≥ 0). */
export function ballUntilPoint(b: Ball, time: number, at: number): number {
  const k = Math.max(time, 1) + b.phase;
  let cycle = Math.floor(k / b.period);
  const want = at * 60;
  if (k - cycle * b.period > want) cycle++;
  for (let g = 0; g < b.every + 1; g++) {
    if (b.every <= 1 || ((cycle % b.every) + b.every) % b.every === b.slot) return cycle * b.period + want - k;
    cycle++;
  }
  return Infinity;
}

/** Wo die Kugeln die Fahrbahn queren: je Kugel die Stellen (Abschnitt, Sekunden ab Laufbeginn). */
export function ballCrossings(t: Track): { ball: number; at: number; seg: number }[] {
  const out: { ball: number; at: number; seg: number }[] = [];
  t.pinballs.forEach((b, bi) => {
    let inside = -1;
    for (let i = 1; i < b.n; i++) {
      const steps = Math.max(1, Math.ceil(Math.hypot(b.x[i] - b.x[i - 1], b.z[i] - b.z[i - 1])));
      for (let s = 0; s < steps; s++) {
        const f = s / steps;
        const x = b.x[i - 1] + (b.x[i] - b.x[i - 1]) * f;
        const z = b.z[i - 1] + (b.z[i] - b.z[i - 1]) * f;
        const y = b.y[i - 1] + (b.y[i] - b.y[i - 1]) * f;
        let best = -1;
        let bd = Infinity;
        for (let k = 0; k < t.total; k++) {
          // (nur Fahrbahn auf Höhe der Kugel – nicht die Rampen darüber)
          if (Math.abs(t.py[k] + b.radius - y) > 3) continue;
          const d = Math.hypot(x - t.px[k], z - t.pz[k]);
          if (d < bd) {
            bd = d;
            best = k;
          }
        }
        const on = best >= 0 && bd < t.wh[best] + b.radius;
        if (on && inside < 0) {
          inside = best;
          out.push({ ball: bi, at: b.at[i - 1] + (b.at[i] - b.at[i - 1]) * f, seg: best });
        } else if (!on) inside = -1;
      }
    }
  });
  return out;
}

export function buildFlipper(t: Track, detail: boolean, world: World): MechanicView {
  const group = new THREE.Group();
  group.name = 'Flipperhalle';
  const disposables: { dispose(): void }[] = [];
  const fest = new MeshBuilder();
  const flach = new MeshBuilder();
  const lampen = new Lampen();
  const rnd = seeded(2929);
  const ground = (x: number, z: number): number => world.groundY(x, z);

  /** Punkt auf der Fahrbahn: Abschnitt i, seitlich lat, up darüber, along voraus. */
  const P = (i: number, lat: number, up: number, along = 0): V3 => [
    t.px[i] + rightX(t, i) * lat + t.tx[i] * along,
    t.py[i] + lat * t.bank[i] + up,
    t.pz[i] + rightZ(t, i) * lat + t.tz[i] * along,
  ];

  // --- Pilzbumper ------------------------------------------------------------------------------------------------------
  const popLamp: number[] = [];
  const popFlash = new Float32Array(t.pops.length);
  t.pops.forEach((p, k) => {
    const r = p.radius;
    const y = p.y;
    // Fuß (weißer Kunststoff), Schaft (Chrom), Kappe mit Kragen
    zylinder(fest, p.x, p.z, y - 0.3, y + 0.55, r * 1.35, r * 1.3, 14, WEISS, WEISS);
    zylinder(fest, p.x, p.z, y + 0.55, y + 1.9, r * 0.95, r * 0.95, 12, CHROM);
    const cap = k % 2 === 0 ? ROT : BLAU;
    zylinder(fest, p.x, p.z, y + 1.9, y + 2.3, r * 1.2, r * 1.25, 14, WEISS);
    zylinder(fest, p.x, p.z, y + 2.3, y + 2.75, r * 1.25, r * 1.05, 14, cap);
    zylinder(fest, p.x, p.z, y + 2.75, y + 3.0, r * 1.05, 0.01, 14, cap);
    // Stern auf der Kappe (unbeleuchtet, flach)
    for (let s = 0; s < 5; s++) {
      const a = (s / 5) * Math.PI * 2;
      const tip: V3 = [p.x + Math.cos(a) * r * 0.8, y + 3.02, p.z + Math.sin(a) * r * 0.8];
      const l: V3 = [p.x + Math.cos(a - 0.6) * r * 0.3, y + 3.02, p.z + Math.sin(a - 0.6) * r * 0.3];
      const rr: V3 = [p.x + Math.cos(a + 0.6) * r * 0.3, y + 3.02, p.z + Math.sin(a + 0.6) * r * 0.3];
      flach.tri([p.x, y + 3.02, p.z], rr, tip, GELB);
      flach.tri([p.x, y + 3.02, p.z], tip, l, GELB);
    }
    // Lampenkranz am Fuß (blitzt bei Berührung)
    const q = lampen.count;
    for (let s = 0; s < 10; s++) {
      const a0 = (s / 10) * Math.PI * 2 + 0.05;
      const a1 = ((s + 1) / 10) * Math.PI * 2 - 0.05;
      const R0 = r * 1.31;
      const R1 = r * 1.36;
      const pt = (a: number, R: number, yy: number): V3 => [p.x + Math.cos(a) * R, yy, p.z + Math.sin(a) * R];
      lampen.quad(pt(a1, R1, y + 0.1), pt(a0, R1, y + 0.1), pt(a0, R0, y + 0.5), pt(a1, R0, y + 0.5), cap === ROT ? GELB : CYAN);
    }
    popLamp.push(q);
  });

  // --- Flipperarme ------------------------------------------------------------------------------------------------------
  interface Arm {
    pivot: THREE.Group;
    f: Flipper | null;
    heading: number;
    /** Ausschlag beim Schlag (Bogenmaß, mit Vorzeichen) */
    sweep: number;
    rest: number;
  }
  const arms: Arm[] = [];
  const armMat = toonMaterial({ vertexColors: true });
  disposables.push(armMat);
  const addArm = (x: number, y: number, z: number, heading: number, rest: number, sweep: number, len: number, f: Flipper | null): void => {
    const geo = armGeometry(len, 2.2, 1.1, 1.6);
    disposables.push(geo);
    const mesh = new THREE.Mesh(geo, armMat);
    if (detail) withOutline(mesh, 0.07);
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);
    pivot.rotation.y = heading + rest;
    pivot.add(mesh);
    group.add(pivot);
    arms.push({ pivot, f, heading, sweep, rest });
    // Lagerbock unter dem Drehpunkt
    zylinder(fest, x, z, y - 0.6, y + 0.05, 2.9, 2.7, 12, CHROM_D);
  };
  // Linker Arm: am linken Rand seines Schlagfelds, Drehpunkt am Anfang, die Spitze zeigt die Rampe hinauf; er schlägt quer
  // über das Feld.
  const flipperLamp: { f: Flipper; q: number; n: number; big: number }[] = [];
  for (const f of t.flippers) {
    const i0 = f.first;
    const i1 = f.first + f.count - 1;
    const side = f.side;
    const lat0 = side * (t.wh[i0] + 1.6);
    const a = P(i0, lat0, 0);
    const b = P(i1, side * (t.wh[i1] + 1.6), 0);
    const heading = Math.atan2(b[0] - a[0], b[2] - a[2]);
    const len = Math.hypot(b[0] - a[0], b[2] - a[2]) * 0.92;
    // (Drehsinn: lokal +x ist links. Ein Arm links schlägt nach rechts, also im Uhrzeigersinn: negativer Winkel.)
    addArm(a[0], Math.max(t.py[i0], ground(a[0], a[2])) + 0.05, a[2], heading, side < 0 ? 0.04 : -0.04, side < 0 ? -0.62 : 0.62, len, f);
    // Lauflicht: FLIPPER_LAMPS Pfeile im Feld, die zur Rampe hin nacheinander angehen
    const q = lampen.count;
    for (let k = 0; k < FLIPPER_LAMPS; k++) {
      const s = Math.round(i0 + ((k + 0.5) / FLIPPER_LAMPS) * (i1 - i0));
      const w = t.wh[s] * 0.55;
      const up = 0.07;
      const tipP = P(s, 0, up, 2.2);
      const l0 = P(s, -w, up, -1.6);
      const r0 = P(s, w, up, -1.6);
      const l1 = P(s, -w * 0.45, up, -0.4);
      const r1 = P(s, w * 0.45, up, -0.4);
      // Pfeil als zwei Vierecke (Spitze doppelt)
      lampen.quad(l0, l1, tipP, tipP, k % 2 === 0 ? GELB : ORANGE);
      lampen.quad(r1, r0, tipP, tipP, k % 2 === 0 ? GELB : ORANGE);
    }
    // Vier große Lampen vor der Gabelung (auf einer Tafel außen an der Hauptstrecke, den Ankommenden zugewandt): an der
    // ersten Stelle, die frei von jeder Fahrbahn ist.
    let sBig = i0;
    for (let k = 0; k < 14; k++) sBig = t.prev[sBig];
    let bp = P(sBig, -side * (t.wh[sBig] + 5), 0);
    for (let k = 0; k < 30 && world.clearance(bp[0], bp[2]) < 3.5; k++) {
      sBig = t.prev[sBig];
      bp = P(sBig, -side * (t.wh[sBig] + 5), 0);
    }
    const by = ground(bp[0], bp[2]);
    fest.box(bp[0], by + 3, bp[2], 0.6, 6, 0.6, CHROM_D);
    const h0 = Math.atan2(t.tx[sBig], t.tz[sBig]);
    fest.box(bp[0], by + 7.2, bp[2], 9, 3.4, 0.5, SCHWARZ, h0);
    const big = lampen.count;
    for (let k = 0; k < FLIPPER_LAMPS; k++) {
      const off = (k - (FLIPPER_LAMPS - 1) / 2) * 2.1;
      const cx = bp[0] + Math.cos(h0) * off - Math.sin(h0) * 0.3;
      const cz = bp[2] - Math.sin(h0) * off - Math.cos(h0) * 0.3;
      // Scheibe senkrecht, zur ankommenden Fahrt hin (−Fahrtrichtung)
      const R = 0.8;
      const pt = (a: number): V3 => [cx + Math.cos(h0) * Math.cos(a) * R, by + 7.2 + Math.sin(a) * R, cz - Math.sin(h0) * Math.cos(a) * R];
      for (let s = 0; s < 8; s += 2) {
        const A = (s * Math.PI) / 4;
        const B = ((s + 1) * Math.PI) / 4;
        const C = ((s + 2) * Math.PI) / 4;
        lampen.quad([cx, by + 7.2, cz], pt(A), pt(B), pt(C), k === FLIPPER_LAMPS - 1 ? ROT : GELB);
      }
    }
    flipperLamp.push({ f, q, n: FLIPPER_LAMPS * 2, big });
  }
  // Rechter Arm: neben dem Ausguss auf dem Spielfeld (nur Zierde – er schießt die Kugel ab), im Takt der Flipperarme.
  {
    const x = FLIPPER_R.x;
    const z = FLIPPER_R.z;
    const heading = Math.atan2(AUSGUSS.x - x, AUSGUSS.z - z);
    addArm(x, feldY(z), z, heading, 0, -0.75, 19, t.flippers[0] ? { ...t.flippers[0] } : null);
  }

  // --- Spinner über dem Boost-Feld vor der Drahtrampe ---------------------------------------------------------------------
  interface Spinner {
    plate: THREE.Group;
    seg: number;
    spin: number;
    angle: number;
  }
  const spinners: Spinner[] = [];
  const spinMat = toonMaterial({ vertexColors: true });
  disposables.push(spinMat);
  for (const pad of t.pads) {
    if (t.branchOf[pad.seg] >= 0) continue;
    // Nur der einzelne Pfeil vor der Drahtrampe (die Abzugsfeder hat zwei hintereinander)
    if (t.pads.some((o) => o !== pad && Math.abs(o.seg - pad.seg) < 30)) continue;
    const i = pad.seg;
    const w = t.wh[i] + 0.8;
    const H = 6.4;
    const l = P(i, -w, 0);
    const r = P(i, w, 0);
    fest.box(l[0], l[1] + H / 2, l[2], 0.9, H, 0.9, CHROM);
    fest.box(r[0], r[1] + H / 2, r[2], 0.9, H, 0.9, CHROM);
    const hd = Math.atan2(t.tx[i], t.tz[i]);
    const mid: V3 = [(l[0] + r[0]) / 2, (l[1] + r[1]) / 2 + H, (l[2] + r[2]) / 2];
    fest.box(mid[0], mid[1], mid[2], 2 * w + 0.9, 0.7, 0.9, ROSA, hd);
    // Platte: hängt an der Querstange (dreht um sie), oben gelb, unten mit Streifen
    const b = new MeshBuilder();
    const half = w * 0.78;
    const pl = (y0: number, y1: number, c: RGB): void => {
      b.quad([half, y0, 0.08], [-half, y0, 0.08], [-half, y1, 0.08], [half, y1, 0.08], c);
      b.quad([-half, y0, -0.08], [half, y0, -0.08], [half, y1, -0.08], [-half, y1, -0.08], c);
    };
    pl(-2.3, -1.5, GELB);
    pl(-1.5, -0.9, SCHWARZ);
    pl(-0.9, -0.35, GELB);
    const geo = b.build();
    disposables.push(geo);
    const mesh = new THREE.Mesh(geo, spinMat);
    const plate = new THREE.Group();
    plate.position.set(mid[0], mid[1] - 0.35, mid[2]);
    plate.rotation.order = 'YXZ';
    plate.rotation.y = hd + Math.PI / 2 - Math.PI / 2;
    plate.add(mesh);
    group.add(plate);
    spinners.push({ plate, seg: i, spin: 0, angle: 0 });
  }

  // --- Löcher im Spielfeld: Senkloch und Kickerloch (Lampenkranz an den Kanten) -----------------------------------------
  const lochLamp: { q: number; n: number }[] = [];
  for (let k = 0; k < t.branches.length; k++) {
    const br = t.branches[k];
    let a = -1;
    let e = -1;
    for (let j = 0; j < br.count; j++) {
      const i = br.first + j;
      if ((t.edge[i] & EDGE_GAP) !== 0) {
        if (a < 0) a = i;
        e = i;
      }
    }
    if (a < 0) continue;
    const q = lampen.count;
    for (let i = a; i <= e; i += 3) {
      // (außen an der Kante der Grube – world.ts senkt das Gelände bis gut 7 m neben der Fahrbahn ab)
      for (const s of [-1, 1]) {
        const x = t.px[i] + rightX(t, i) * s * (t.wh[i] + 8.5);
        const z = t.pz[i] + rightZ(t, i) * s * (t.wh[i] + 8.5);
        if (world.clearance(x, z) < 1.5) continue;
        lampen.disc(x, ground(x, z) + 0.12, z, 0.8, (i - a) % 6 === 0 ? ROT : GELB);
      }
    }
    lochLamp.push({ q, n: lampen.count - q });
  }

  // --- Einsätze im Spielfeld -----------------------------------------------------------------------------------------------
  // Pfeile, Sterne, Kreise und Dreiecke, wie sie auf jedem Spielfeld liegen – manche leuchten im Lauflicht.
  const einsatz: { q: number; n: number; phase: number }[] = [];
  {
    const n = detail ? 150 : 80;
    const want = (x: number, z: number): boolean => world.clearance(x, z) > 2.5 && z > -150 && z < 232 && x > -116 && x < 116;
    for (let tries = 0, made = 0; made < n && tries < n * 20; tries++) {
      const x = -116 + rnd() * 232;
      const z = -150 + rnd() * 380;
      if (!want(x, z)) continue;
      const size = 1.6 + rnd() * 3.4;
      if (world.clearance(x, z) < size + 1.5) continue;
      made++;
      const y = ground(x, z) + 0.08;
      const kind = Math.floor(rnd() * 4);
      const col = LAMPEN[Math.floor(rnd() * LAMPEN.length)];
      const rot = Math.floor(rnd() * 8) * (Math.PI / 4);
      const pt = (dx: number, dz: number): V3 => {
        const xx = x + dx * Math.cos(rot) - dz * Math.sin(rot);
        const zz = z + dx * Math.sin(rot) + dz * Math.cos(rot);
        return [xx, Math.max(y, ground(xx, zz) + 0.08), zz];
      };
      const lit = rnd() < 0.45;
      const q = lampen.count;
      const put = (a: V3, b: V3, c: V3, d: V3, cc: RGB): void => {
        if (lit) lampen.quad(a, b, c, d, cc);
        else flach.quad(a, b, c, d, shade(cc, 0.62));
      };
      if (kind === 0) {
        // Pfeil
        put(pt(-size * 0.35, -size), pt(size * 0.35, -size), pt(size * 0.35, 0), pt(-size * 0.35, 0), col);
        put(pt(-size * 0.8, 0), pt(size * 0.8, 0), pt(0, size), pt(0, size), col);
      } else if (kind === 1) {
        // Kreis (Achteck)
        for (let s = 0; s < 8; s += 2) {
          const A = (s * Math.PI) / 4;
          const B = ((s + 1) * Math.PI) / 4;
          const C = ((s + 2) * Math.PI) / 4;
          put(pt(0, 0), pt(Math.cos(C) * size * 0.7, Math.sin(C) * size * 0.7), pt(Math.cos(B) * size * 0.7, Math.sin(B) * size * 0.7), pt(Math.cos(A) * size * 0.7, Math.sin(A) * size * 0.7), col);
        }
      } else if (kind === 2) {
        // Dreieck (Spitze voraus)
        put(pt(-size * 0.7, -size * 0.5), pt(size * 0.7, -size * 0.5), pt(0, size * 0.7), pt(0, size * 0.7), col);
      } else {
        // Stern: fünf Zacken
        for (let s = 0; s < 5; s++) {
          const A = (s / 5) * Math.PI * 2;
          put(pt(0, 0), pt(Math.cos(A + 0.55) * size * 0.32, Math.sin(A + 0.55) * size * 0.32), pt(Math.cos(A) * size * 0.85, Math.sin(A) * size * 0.85), pt(Math.cos(A - 0.55) * size * 0.32, Math.sin(A - 0.55) * size * 0.32), col);
        }
      }
      if (lit) einsatz.push({ q, n: lampen.count - q, phase: rnd() * Math.PI * 2 });
    }
  }

  // --- Kugeln, ihre Schatten und die Warnungen ----------------------------------------------------------------------------
  interface KugelView {
    b: Ball;
    mesh: THREE.Mesh;
    shadow: THREE.Mesh;
    roll: THREE.Quaternion;
    last: { x: number; z: number } | null;
  }
  const kugeln: KugelView[] = [];
  const ballMat = toonMaterial({ vertexColors: true });
  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x0a0716, transparent: true, opacity: 0.55, depthWrite: false });
  disposables.push(ballMat, shadowMat);
  for (const b of t.pinballs) {
    const geo = new THREE.SphereGeometry(b.radius, detail ? 22 : 14, detail ? 16 : 10);
    // Chrom mit Spiegelbändern – so sieht man sie rollen
    const pos = geo.getAttribute('position');
    const col = new Float32Array(pos.count * 3);
    for (let v = 0; v < pos.count; v++) {
      const x = pos.getX(v) / b.radius;
      const y = pos.getY(v) / b.radius;
      const z = pos.getZ(v) / b.radius;
      const band = Math.abs(y) < 0.12 || Math.abs(x) < 0.08;
      const c: RGB = band ? shade(CHROM_D, 0.8) : y > 0.55 ? WEISS : z > 0.4 ? rgb(0xa7b5cc) : CHROM;
      col[v * 3] = c[0];
      col[v * 3 + 1] = c[1];
      col[v * 3 + 2] = c[2];
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    disposables.push(geo);
    const mesh = new THREE.Mesh(geo, ballMat);
    if (detail) withOutline(mesh, 0.08);
    mesh.visible = false;
    group.add(mesh);
    const sgeo = new THREE.CircleGeometry(b.radius * 1.15, 18);
    sgeo.rotateX(-Math.PI / 2);
    disposables.push(sgeo);
    const shadow = new THREE.Mesh(sgeo, shadowMat);
    shadow.visible = false;
    group.add(shadow);
    kugeln.push({ b, mesh, shadow, roll: new THREE.Quaternion(), last: null });
  }
  const crossings: Crossing[] = [];
  for (const c of ballCrossings(t)) {
    const q = lampen.count;
    const i = c.seg;
    // Warnpfeile quer über die Fahrbahn: zeigen, woher die Kugel kommt
    const b = t.pinballs[c.ball];
    const k = Math.max(1, Math.min(b.n - 1, b.at.findIndex((a) => a > c.at)));
    const dirX = b.x[k] - b.x[k - 1];
    const dirZ = b.z[k] - b.z[k - 1];
    const across = Math.sign(dirX * rightX(t, i) + dirZ * rightZ(t, i)) || 1;
    for (let s = -2; s <= 2; s++) {
      const lat = s * t.wh[i] * 0.38;
      const up = 0.09;
      const tip = P(i, lat + across * 1.1, up);
      const back = (o: number): V3 => P(i, lat - across * 0.9, up, o);
      lampen.quad(back(-1.4), back(-0.5), tip, tip, ROT);
      lampen.quad(back(0.5), back(1.4), tip, tip, ROT);
    }
    crossings.push({ ball: c.ball, at: c.at, seg: i, q, n: lampen.count - q });
  }

  // --- Zusammensetzen --------------------------------------------------------------------------------------------------
  const festMat = toonMaterial({ vertexColors: true });
  const festMesh = new THREE.Mesh(fest.build(), festMat);
  if (detail) withOutline(festMesh, 0.06);
  const flachMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  const flachMesh = new THREE.Mesh(flach.build(), flachMat);
  lampen.finish();
  const lampMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
  const lampMesh = new THREE.Mesh(lampen.geo, lampMat);
  group.add(festMesh, flachMesh, lampMesh);
  disposables.push(festMesh.geometry, festMat, flachMesh.geometry, flachMat, lampen.geo, lampMat);

  const pose = { x: 0, y: 0, z: 0, vx: 0, vz: 0 };
  const axis = new THREE.Vector3();
  const dq = new THREE.Quaternion();
  let lastSeconds = 0;

  function update(time: number, seconds: number, fx: FxSink | null): void {
    const dt = Math.max(0, Math.min(0.1, seconds - lastSeconds));
    lastSeconds = seconds;
    // Flipperarme
    for (const a of arms) {
      const sw = a.f ? flipperSwing(a.f, time) : 0;
      a.pivot.rotation.y = a.heading + a.rest + a.sweep * sw;
    }
    // Lauflicht im Schlagfeld und an der Gabelung; beim Schlag blitzt alles weiß
    for (const fl of flipperLamp) {
      const on = flipperLamps(fl.f, time);
      const hit = flipperStrikes(fl.f, time);
      for (let k = 0; k < FLIPPER_LAMPS; k++) {
        const lit = hit ? 2 : k < on ? 1 : 0.05;
        lampen.set(fl.q + k * 2, lit, 2);
        lampen.set(fl.big + k * 4, hit ? 2 : k < on ? 1 : 0.05, 4);
      }
    }
    // Pilzbumper: Lampenkranz pulsiert, blitzt nach Berührung
    t.pops.forEach((_, k) => {
      popFlash[k] = Math.max(0, popFlash[k] - dt * 3);
      const idle = 0.45 + 0.3 * Math.sin(seconds * 3 + k * 1.7);
      lampen.set(popLamp[k], popFlash[k] > 0 ? 1 + popFlash[k] : idle, 10);
    });
    // Einsätze: Lauflicht
    for (const e of einsatz) lampen.set(e.q, 0.25 + 0.75 * Math.max(0, Math.sin(seconds * 2.2 + e.phase)), e.n);
    // Löcher: blinken gegenläufig
    for (const l of lochLamp) {
      for (let k = 0; k < l.n; k += 4) lampen.set(l.q + k, Math.floor(seconds * 3 + k / 4) % 2 === 0 ? 1 : 0.15, Math.min(4, l.n - k));
    }
    // Kugeln
    for (const kv of kugeln) {
      const on = ballAt(kv.b, time, pose);
      kv.mesh.visible = on;
      kv.shadow.visible = on;
      if (!on) {
        kv.last = null;
        continue;
      }
      kv.mesh.position.set(pose.x, pose.y, pose.z);
      const gy = Math.max(ground(pose.x, pose.z), pose.y - kv.b.radius - 0.4);
      kv.shadow.position.set(pose.x, gy + 0.12, pose.z);
      // Rollen: um die Achse quer zur Bewegung, so weit, wie sie seit dem letzten Bild gerollt ist
      if (kv.last) {
        const dx = pose.x - kv.last.x;
        const dz = pose.z - kv.last.z;
        const d = Math.hypot(dx, dz);
        if (d > 1e-4 && d < 20) {
          axis.set(dz / d, 0, -dx / d);
          dq.setFromAxisAngle(axis, d / kv.b.radius);
          kv.roll.premultiply(dq);
          kv.mesh.quaternion.copy(kv.roll);
        }
      }
      kv.last = { x: pose.x, z: pose.z };
      // Funken, wo sie aufsetzt und an den Bumpern abprallt (nur Zierde)
      if (fx && Math.random() < 0.18) fx.spark(pose.x, gy + 0.3, pose.z, (Math.random() - 0.5) * 6, 2 + Math.random() * 3, (Math.random() - 0.5) * 6, 0.35, 0.5, Math.random() < 0.5 ? 0xfff2b0 : 0x9fe8ff, 9);
    }
    // Warnpfeile: blinken schneller, je näher die Kugel ist; brennen, solange sie quert
    for (const c of crossings) {
      const b = t.pinballs[c.ball];
      const until = ballUntilPoint(b, time, c.at);
      const near = until <= BALL_WARN || until > b.period * b.every - 60;
      let lit = 0.05;
      if (near && time > 0) {
        const rate = until < 30 ? 10 : 5;
        lit = Math.floor(seconds * rate) % 2 === 0 ? 1.4 : 0.2;
      }
      lampen.set(c.q, lit, c.n);
    }
    // Spinner: dreht aus
    for (const s of spinners) {
      s.spin *= Math.exp(-dt * 0.9);
      s.angle += s.spin * dt;
      s.plate.rotation.x = s.angle;
    }
  }

  update(0, 0, null);
  return {
    group,
    update(time: number, seconds: number, _dt: number, _cam: THREE.Vector3, fx: FxSink): void {
      update(time, seconds, fx);
    },
    observe(karts: readonly RenderEntity[], _dt: number, fx: FxSink): void {
      for (const e of karts) {
        // Pilzbumper: berührt? – blitzen und Funken
        t.pops.forEach((p, k) => {
          const d = Math.hypot(e.x - p.x, e.z - p.z);
          if (d < p.radius + 2.2 && e.y < p.y + 3 && popFlash[k] < 0.6) {
            popFlash[k] = 1;
            for (let s = 0; s < (detail ? 14 : 7); s++) {
              const a = Math.random() * Math.PI * 2;
              fx.spark(p.x + Math.cos(a) * p.radius * 1.3, p.y + 2.4, p.z + Math.sin(a) * p.radius * 1.3, Math.cos(a) * 9, 3 + Math.random() * 4, Math.sin(a) * 9, 0.45, 0.7, s % 2 === 0 ? 0xffe45c : 0xff3fae, 6);
            }
          }
        });
        // Spinner: wer darunter durchfährt, dreht ihn an
        for (const s of spinners) {
          if (Math.hypot(e.x - t.px[s.seg], e.z - t.pz[s.seg]) < 3) {
            const v = Math.hypot(e.vx, e.vz);
            s.spin = Math.max(s.spin, v * 0.9);
          }
        }
      }
    },
    dispose(): void {
      for (const d of disposables) d.dispose();
    },
  };
}
