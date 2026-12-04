// Auf und ab: die Schachtkanone am Grund des Schachts (game/mechanics.ts „Zirkuskanone“, hier ohne Zirkus).
//
// Ein schweres Stahlrohr mit genieteten Bändern und gelb-schwarz gestreifter Mündung, auf zwei Stahlböcken über einem
// Betonsockel. Davor ein Ladeportal aus Stahlträgern mit Warnstreifen und einer Signallampe obenauf: Grün heißt bereit,
// nach einem Schuss blinkt sie gelb. Das Rohr zeigt (cannonPose) dorthin, wohin ein Schuss in diesem Moment ginge – hier
// immer hinauf auf den Startberg. Fliegt ein Kart heraus: Pulverrauch und Funken.
//
// Technik: nur eingebaute Materialien, keine Lichtquellen, keine Texturen. Zeichenaufrufe: Gestell (Toon + Kontur), Rohr
// (Toon + Kontur), Signallampe (unbeleuchtet) = 5.

import * as THREE from 'three';
import { cannonPose, type Cannon } from '../../game/mechanics';
import { rightX, rightZ, type Track } from '../../game/track';
import type { RenderEntity } from '../../game/view';
import { MeshBuilder, shade, type RGB, type V3 } from '../build';
import type { MechanicView } from '../mechanics';
import { rgb, toonMaterial, withOutline } from '../toon';
import type { World } from '../world';
import { boxT, face, type Xform } from './machineKit';

const TAU = Math.PI * 2;
const STAHL = rgb(0x4d5a52);
const STAHL_D = rgb(0x343d38);
const NIET = rgb(0x7d8a80);
const GELB = rgb(0xf2c230);
const SCHWARZ = rgb(0x22252a);
const ROT = rgb(0xc8382a);
const BETON = rgb(0xb9b5aa);
const BETON_D = rgb(0x8f8b80);
const LAMPE_BEREIT = new THREE.Color(0x63ff7d);
const LAMPE_LADEN = new THREE.Color(0xffc23a);
const LAMPE_AUS = new THREE.Color(0x2a2c30);

/** Rohr (lokal: Achse +z, Drehpunkt im Ursprung): Halbmesser längs der Achse, Farbe je Abschnitt (null = Warnstreifen). */
const ROHR: [number, number, RGB | null][] = [
  [-1.9, 0.0, STAHL_D],
  [-1.9, 1.3, STAHL_D],
  [-1.5, 1.62, STAHL],
  [0.1, 1.62, NIET],
  [0.1, 1.76, NIET],
  [0.8, 1.76, STAHL],
  [0.8, 1.5, STAHL],
  [2.9, 1.42, NIET],
  [2.9, 1.56, NIET],
  [3.4, 1.56, STAHL],
  [3.4, 1.36, STAHL],
  [5.2, 1.28, ROT],
  [5.2, 1.66, null],
  [6.3, 1.62, SCHWARZ],
  [6.3, 1.12, STAHL_D],
  [4.8, 1.0, STAHL_D],
];

/** Ein Stab von a nach b mit Halbmesser r: ein Prisma mit sides Seiten. */
export function stab(mb: MeshBuilder, a: V3, b: V3, r: number, col: RGB, sides = 6): void {
  const d: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const l = Math.hypot(d[0], d[1], d[2]) || 1;
  d[0] /= l;
  d[1] /= l;
  d[2] /= l;
  const h: V3 = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  let p: V3 = [d[1] * h[2] - d[2] * h[1], d[2] * h[0] - d[0] * h[2], d[0] * h[1] - d[1] * h[0]];
  const pl = Math.hypot(p[0], p[1], p[2]) || 1;
  p = [p[0] / pl, p[1] / pl, p[2] / pl];
  const q: V3 = [d[1] * p[2] - d[2] * p[1], d[2] * p[0] - d[0] * p[2], d[0] * p[1] - d[1] * p[0]];
  const ring = (c: V3, k: number): V3 => {
    const w = (k / sides) * TAU;
    return [c[0] + (p[0] * Math.cos(w) + q[0] * Math.sin(w)) * r, c[1] + (p[1] * Math.cos(w) + q[1] * Math.sin(w)) * r, c[2] + (p[2] * Math.cos(w) + q[2] * Math.sin(w)) * r];
  };
  for (let k = 0; k < sides; k++) {
    const w = ((k + 0.5) / sides) * TAU;
    const out: V3 = [p[0] * Math.cos(w) + q[0] * Math.sin(w), p[1] * Math.cos(w) + q[1] * Math.sin(w), p[2] * Math.cos(w) + q[2] * Math.sin(w)];
    face(mb, ring(a, k), ring(a, k + 1), ring(b, k + 1), ring(b, k), out, col);
  }
}

export function buildSchachtkanone(track: Track, detail: boolean, world: World): MechanicView {
  const group = new THREE.Group();
  group.name = 'Schachtkanone';
  const c = track.cannon as Cannon;
  const toon = toonMaterial({ vertexColors: true });
  const lampMat = new THREE.MeshBasicMaterial({ color: LAMPE_BEREIT });
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [toon, lampMat];

  // Rahmen der Strecke an der Mündung: x = seitlich (rechts), y = Höhe, z = voraus
  const seg = c.seg;
  const fx = track.tx[seg];
  const fz = track.tz[seg];
  const rx = rightX(track, seg);
  const rz = rightZ(track, seg);
  const road = c.y - 2.2;
  const T: Xform = (x, y, z) => [c.x + rx * x + fx * z, y, c.z + rz * x + fz * z];
  const sides = detail ? 16 : 10;

  // --- Gestell: Betonsockel neben der Fahrbahn, zwei Stahlböcke, Ladeportal ---
  const mb = new MeshBuilder();
  const half = track.wh[seg];
  const grund = Math.min(road - 0.5, world.groundY(c.x, c.z));
  for (const s of [-1, 1]) {
    // Sockel außen an der Fahrbahn bis hinunter auf den Grund
    const x0 = s * (half - 0.2);
    const x1 = s * (half + 2.4);
    boxT(mb, T, Math.min(x0, x1), Math.max(x0, x1), grund - 1, road + 1.2, -4, 2.5, BETON, { top: BETON_D, noBottom: true });
    // Bock: zwei schräge Streben vom Sockel zum Zapfen, ein Querriegel
    const zapfen = T(s * 1.95, c.y - 0.2, 0);
    stab(mb, T(s * (half + 0.6), road + 1.2, -2.6), zapfen, 0.32, STAHL_D);
    stab(mb, T(s * (half + 0.6), road + 1.2, 1.6), zapfen, 0.32, STAHL_D);
    stab(mb, T(s * (half + 0.6), road + 1.25, -2.8), T(s * (half + 0.6), road + 1.25, 1.8), 0.26, STAHL);
    // Zapfenlager: kurzer, dicker Stummel quer
    stab(mb, T(s * 1.6, c.y - 0.2, 0), T(s * 2.5, c.y - 0.2, 0), 0.55, NIET, sides);
  }
  // Ladeportal vor dem Rohr: zwei Stützen und ein Riegel, rundum Warnstreifen
  const pz = -6;
  const px = half + 1.0;
  const top = road + 6.2;
  for (const s of [-1, 1]) boxT(mb, T, s * px - 0.45, s * px + 0.45, grund, top, pz - 0.45, pz + 0.45, GELB, { stripes: [SCHWARZ, 0.55], noBottom: true });
  boxT(mb, T, -px - 0.45, px + 0.45, top, top + 1.1, pz - 0.5, pz + 0.5, GELB, { stripes: [SCHWARZ, 0.55], top: STAHL_D });
  // Tafel am Riegel (zur Einfahrt hin): dunkles Feld mit gelbem Pfeil nach oben
  const tf = pz - 0.52;
  face(mb, T(-2.2, top + 0.1, tf), T(2.2, top + 0.1, tf), T(2.2, top + 1.0, tf), T(-2.2, top + 1.0, tf), [-fx, 0, -fz], SCHWARZ);
  mb.tri(T(-0.7, top + 0.2, tf - 0.02), T(0.7, top + 0.2, tf - 0.02), T(0, top + 0.92, tf - 0.02), GELB);
  mb.tri(T(0.7, top + 0.2, tf - 0.02), T(-0.7, top + 0.2, tf - 0.02), T(0, top + 0.92, tf - 0.02), GELB);
  // Lampengehäuse obenauf
  boxT(mb, T, -0.6, 0.6, top + 1.1, top + 1.5, pz - 0.6, pz + 0.6, STAHL_D);
  const base = mb.build();
  geos.push(base);
  const baseMesh = new THREE.Mesh(base, toon);
  baseMesh.name = 'Gestell';
  if (detail) withOutline(baseMesh, 0.05);
  group.add(baseMesh);

  // Signallampe
  const lampGeo = new THREE.IcosahedronGeometry(0.55, 1);
  geos.push(lampGeo);
  const lamp = new THREE.Mesh(lampGeo, lampMat);
  const lp = T(0, top + 1.95, pz);
  lamp.position.set(lp[0], lp[1], lp[2]);
  group.add(lamp);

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
      const inward = i >= ROHR.length - 2;
      const out: V3 = inward ? [-Math.cos(am), -Math.sin(am), 0] : z0 === z1 ? [0, 0, r1 > r0 ? -1 : 1] : [Math.cos(am), Math.sin(am), 0];
      // Nietbänder: jede zweite Fläche etwas dunkler (Bolzenköpfe), die Mündung gelb-schwarz gestreift
      const farbe = col ?? (k % 2 === 0 ? GELB : SCHWARZ);
      face(rohr, ring(z0, r0, a0), ring(z0, r0, a1), ring(z1, r1, a1), ring(z1, r1, a0), out, col === NIET && k % 2 ? shade(NIET, 0.82) : farbe);
    }
  }
  // Seitliche Zapfen am Rohr
  stab(rohr, [-1.95, 0, 0], [1.95, 0, 0], 0.42, STAHL_D, sides);
  const rohrGeo = rohr.build();
  geos.push(rohrGeo);
  const barrel = new THREE.Group();
  barrel.name = 'Rohr';
  barrel.rotation.order = 'YXZ';
  barrel.position.set(c.x, c.y - 0.2, c.z);
  const rohrMesh = new THREE.Mesh(rohrGeo, toon);
  if (detail) withOutline(rohrMesh, 0.05);
  barrel.add(rohrMesh);
  group.add(barrel);

  const pose = { dx: 0, dz: 1, up: 0 };
  const shotWas = new Map<number, number>();
  // Pulverrauch, der nach dem Schuss noch eine Weile aus der Mündung quillt
  let qualm = 0;
  let laden = 0;
  return {
    group,
    update(time, _seconds, dt, _cam, fxs) {
      cannonPose(c, time, pose);
      barrel.rotation.set(-Math.atan(pose.up), Math.atan2(pose.dx, pose.dz), 0);
      // Grün = bereit; nach jedem Schuss blinkt die Lampe gut eine Sekunde gelb (Nachladen).
      if (laden > 0) laden -= dt;
      lampMat.color.copy(laden > 0 ? (Math.floor(laden * 6) % 2 === 0 ? LAMPE_LADEN : LAMPE_AUS) : LAMPE_BEREIT);
      if (qualm > 0) {
        qualm -= dt;
        if (Math.random() < 0.35) {
          const l = Math.hypot(1, pose.up);
          const ox = c.x + (pose.dx * 6.2) / l;
          const oz = c.z + (pose.dz * 6.2) / l;
          const oy = c.y - 0.2 + (pose.up * 6.2) / l;
          fxs.puff(ox, oy, oz, (Math.random() - 0.5) * 1.5, 1.5 + Math.random(), (Math.random() - 0.5) * 1.5, 1.6, 1.1, 0x9a968e, 2.4, -0.6);
        }
      }
    },
    observe(karts: readonly RenderEntity[], _dt: number, fxs) {
      for (const e of karts) {
        const was = shotWas.get(e.slot) ?? 0;
        shotWas.set(e.slot, e.shot);
        if (e.shot <= 0 || (was > 0 && was <= e.shot)) continue;
        // Knall: dicker Pulverrauch, Funken und ein paar glühende Brocken
        const l = Math.hypot(1, pose.up);
        const ax = pose.dx / l;
        const az = pose.dz / l;
        const ay = pose.up / l;
        const ox = c.x + ax * 6.3;
        const oz = c.z + az * 6.3;
        const oy = c.y - 0.2 + ay * 6.3;
        for (let i = 0; i < (detail ? 16 : 8); i++) {
          const a = (i / 16) * TAU;
          const sp = 4 + (i % 3) * 2;
          fxs.puff(ox, oy, oz, Math.cos(a) * 3 + ax * sp * 2, ay * sp * 2 + Math.sin(a) * 1.5, Math.sin(a) * 3 + az * sp * 2, 1.4, 1.8, i % 3 === 0 ? 0xe8e2d4 : 0x8c8880, 2.4, -1);
        }
        for (let i = 0; i < (detail ? 30 : 12); i++) {
          const a = Math.random() * TAU;
          const sp = 3 + Math.random() * 7;
          fxs.spark(ox, oy, oz, ax * 16 + Math.cos(a) * sp, ay * 16 + Math.random() * 4, az * 16 + Math.sin(a) * sp, 0.7 + Math.random() * 0.5, 0.3, i % 4 === 0 ? 0xfff2b0 : 0xff9a2a, 6);
        }
        qualm = 2.5;
        laden = 1.2;
      }
    },
    dispose() {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}
