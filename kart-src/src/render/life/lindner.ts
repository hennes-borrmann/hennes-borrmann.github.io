// Kulisse des Lindner Wegs: ein Flusstal an einem Frühlingsmorgen.
//
// Auf dem Mühlenkamm im Norden drehen sich vier Windmühlen, auf dem Kapellenberg über dem Tunnel steht die Kapelle, am
// Fluss klappert die Wassermühle, an der Kurve hinter dem Hof liegt der Lindnerhof mit Scheune und Heuballen. Dazwischen
// ein Flickenteppich aus Rapsfeldern, jungem Getreide und frisch gepflügtem Acker, blühende Obstbäume, Pappeln am Ufer
// und ein paar Schafe. Im Süden der Kalksteinbruch: helle Abbruchkanten, Blöcke und Geröll. Über dem Wasser und den
// Wiesen zieht Morgennebel.
//
// Zeichentechnik (siehe tests/unit/shaderregeln.test.ts): keine eigenen Shader, keine Texturen – Netze mit Eckenfarben,
// Instanzen, bewegte Netze.
// Reine Kulisse: nichts steht näher als 3 m an einer Fahrbahnkante, nichts hängt über einer Fahrbahn. Alles mit festem
// Zufall.

import * as THREE from 'three';
import { EDGE_GAP } from '../../game/track';
import { MeshBuilder, noise, seeded, shade, type RGB, type V3 } from '../build';
import type { Life } from '../life';
import { buildDefaultTrampoline, registerTrampolineSkin } from '../mechanics/trampolines';
import { rgb, toonMaterial, withOutline } from '../toon';
import type { World } from '../world';
import { KAPELLE, PEGEL, STEINBRUCH, flussAbstand, linienAbstand } from './lindnerLand';

/** Die drei Planen über dem Wiesenbach: grüne Wagenplane im Holzrahmen, gelber Rapsfleck in der Mitte. */
registerTrampolineSkin('plane', (spec) =>
  buildDefaultTrampoline(spec, { cloth: 0x3f6b3a, ring: 0xf2ead2, dot: 0xf4d23a, pad: 0x9a6a3e, side: 0x5e3f26, spring: 0xc9ccd2, post: 0x6b4a2e }),
);

const WAENDE = [rgb(0xf6f1e6), rgb(0xf0e4cc), rgb(0xe9dcc6)];
const DACH = rgb(0xb4492f);
const DACH_D = rgb(0x8a3a28);
const FENSTER = rgb(0x2c3442);
const HOLZ = rgb(0x9a6a3e);
const HOLZ_D = rgb(0x5e3f26);
const FACHWERK = rgb(0x4a3020);
const KALK = [rgb(0xe9e2d0), rgb(0xd8cfb8), rgb(0xc9bea4), rgb(0xf2ecdc)];
const LAUB = [rgb(0x5f9a40), rgb(0x6fae48), rgb(0x4f8a38), rgb(0x86b84e)];
const BLUETE = [rgb(0xfbf3f4), rgb(0xf6dbe4), rgb(0xfff8ee)];
const PAPPEL = [rgb(0x4f8a3c), rgb(0x5d9a44)];
const STAMM = rgb(0x5a4030);
const RAPS = [rgb(0xf4d23a), rgb(0xe8c42c)];
const SAAT = [rgb(0x7fb84a), rgb(0x6aa53e)];
const ACKER = [rgb(0x8a6644), rgb(0x7a583a)];
const WOLLE = rgb(0xf4f0e6);

export function buildLindnerLife(world: World): Life {
  const t = world.track;
  const lo = world.detail === 0;
  const hi = world.detail === 2;
  const group = new THREE.Group();
  group.name = 'Lindner Weg Kulisse';
  const disposables: { dispose(): void }[] = [];
  const rnd = seeded(3232);
  const fest = new MeshBuilder();
  const boden = (x: number, z: number): number => world.groundY(x, z);

  // Abstand zur nächsten Fahrbahnkante – ohne Lücken (Gleitflug, Wiesenbach): darunter ist keine Fahrbahn.
  const road: number[] = [];
  for (let i = 0; i < t.total; i += 2) if ((t.edge[i] & EDGE_GAP) === 0) road.push(i);
  const frei = (x: number, z: number): number => {
    let best = Infinity;
    for (const i of road) {
      const d = Math.hypot(x - t.px[i], z - t.pz[i]) - t.wh[i];
      if (d < best) best = d;
    }
    return best;
  };
  // Freie Stelle nahe (x0, z0) auf einer Spirale suchen
  const suche = (x0: number, z0: number, r: number): [number, number] | null => {
    for (let k = 0; k < 90; k++) {
      const a = k * 2.4;
      const d = k * 1.5;
      const x = x0 + Math.cos(a) * d;
      const z = z0 + Math.sin(a) * d;
      if (frei(x, z) >= r && flussAbstand(x, z) > 16) return [x, z];
    }
    return null;
  };
  const belegt: [number, number, number][] = [];

  // --- Häuser: Wohnhaus, Scheune, Kapelle, Mühle --------------------------------------------------------------------------
  const haus = (x: number, z: number, rot: number, w: number, d: number, h: number, wand: RGB, dach: RGB, fachwerk: boolean): void => {
    const y0 = boden(x, z) - 0.6;
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    const p = (lx: number, ly: number, lz: number): V3 => [x + lx * c + lz * s, y0 + ly, z - lx * s + lz * c];
    fest.box(x, y0 + (h + 0.6) / 2, z, w, h + 0.6, d, wand, rot);
    const o = 0.6;
    const yr = h + 0.6 + d * 0.5;
    const ye = h + 0.6;
    const hw = w / 2 + o;
    const hd = d / 2 + o;
    fest.quad(p(-hw, ye - 0.3, hd), p(hw, ye - 0.3, hd), p(hw, yr, 0), p(-hw, yr, 0), dach);
    fest.quad(p(hw, ye - 0.3, -hd), p(-hw, ye - 0.3, -hd), p(-hw, yr, 0), p(hw, yr, 0), shade(dach, 0.82));
    fest.tri(p(w / 2, ye, d / 2), p(w / 2, ye, -d / 2), p(w / 2, yr - 0.3, 0), shade(wand, 0.92));
    fest.tri(p(-w / 2, ye, -d / 2), p(-w / 2, ye, d / 2), p(-w / 2, yr - 0.3, 0), shade(wand, 0.92));
    const n = Math.max(2, Math.floor(w / 3));
    for (const side of [1, -1]) {
      for (let k = 0; k < n; k++) {
        const lx = -w / 2 + (w * (k + 0.5)) / n;
        const door = side === 1 && k === Math.floor(n / 2);
        const fy = door ? 1.1 : h * 0.55 + 0.6;
        const fh = door ? 2.2 : 1.3;
        const a = p(lx - 0.55, fy - fh / 2, side * (d / 2 + 0.06));
        const b = p(lx + 0.55, fy - fh / 2, side * (d / 2 + 0.06));
        const cc = p(lx + 0.55, fy + fh / 2, side * (d / 2 + 0.06));
        const dd = p(lx - 0.55, fy + fh / 2, side * (d / 2 + 0.06));
        if (side === 1) fest.quad(a, b, cc, dd, door ? HOLZ_D : FENSTER);
        else fest.quad(b, a, dd, cc, FENSTER);
      }
      // Fachwerk: dunkle Balken an der Langseite
      if (fachwerk) {
        const zz = side * (d / 2 + 0.04);
        const q = (lx0: number, ly0: number, lx1: number, ly1: number): void => {
          const a = p(lx0, ly0, zz);
          const b = p(lx1, ly1, zz);
          const up: V3 = [0, 0.12, 0];
          const A: V3 = [a[0], a[1] - up[1], a[2]];
          const B: V3 = [b[0], b[1] - up[1], b[2]];
          const C: V3 = [b[0], b[1] + up[1], b[2]];
          const D: V3 = [a[0], a[1] + up[1], a[2]];
          if (side === 1) fest.quad(A, B, C, D, FACHWERK);
          else fest.quad(B, A, D, C, FACHWERK);
        };
        q(-w / 2, 0.7, w / 2, 0.7);
        q(-w / 2, ye - 0.1, w / 2, ye - 0.1);
        q(-w / 2, ye * 0.55, w / 2, ye * 0.55);
        for (let k = 0; k <= n; k++) {
          const lx = -w / 2 + (w * k) / n;
          q(lx - 0.1, 0.7, lx + 0.1, ye - 0.1);
        }
      }
    }
    belegt.push([x, z, Math.max(w, d) / 2 + 2]);
  };

  // Lindnerhof: Wohnhaus mit Fachwerk, Scheune, Heuballen – innen an der Kurve hinter dem Hof
  const hof = suche(-112, 40, 12);
  if (hof) {
    const [x, z] = hof;
    haus(x, z, 0.35, 13, 8, 5.2, WAENDE[0], DACH, true);
    const sx = x - 16;
    const sz = z - 12;
    if (frei(sx, sz) > 9) {
      haus(sx, sz, 0.35 + Math.PI / 2, 16, 10, 5.5, rgb(0xa8582e), DACH_D, false);
      // großes Scheunentor
      const y = boden(sx, sz);
      fest.box(sx + Math.sin(0.35 + Math.PI / 2) * 5.1, y + 2, sz + Math.cos(0.35 + Math.PI / 2) * 5.1, 4.6, 4, 0.2, HOLZ_D, 0.35 + Math.PI / 2);
    }
    // Heuballen (runde Rollen) auf der Wiese daneben
    const ball = new THREE.CylinderGeometry(0.9, 0.9, 1.3, 12);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    for (let k = 0; k < 7; k++) {
      const bx = x + 10 + rnd() * 16;
      const bz = z + 4 + rnd() * 14;
      if (frei(bx, bz) < 4) continue;
      q.setFromEuler(new THREE.Euler(0, rnd() * 6, Math.PI / 2));
      m.compose(new THREE.Vector3(bx, boden(bx, bz) + 0.85, bz), q, new THREE.Vector3(1, 1, 1));
      fest.add(ball, rgb(k % 2 ? 0xe2c45c : 0xd8b84e), m);
    }
    ball.dispose();
  }

  // Kapelle auf dem Kapellenberg (über dem Tunnel): weiß, rotes Dach, Dachreiter mit Glocke
  {
    const pos = suche(KAPELLE.x, KAPELLE.z - 4, 10);
    if (pos) {
      const [x, z] = pos;
      const rot = 0.15;
      haus(x, z, rot, 10, 6.5, 5, rgb(0xfbf7ee), DACH, false);
      const y0 = boden(x, z) - 0.6;
      const tx = x - 6.8 * Math.cos(rot);
      const tz = z + 6.8 * Math.sin(rot);
      fest.box(tx, y0 + 6, tz, 3.4, 12, 3.4, rgb(0xfbf7ee), rot);
      fest.box(tx, y0 + 10, tz, 1.4, 1.6, 3.5, FENSTER, rot);
      const top: V3 = [tx, y0 + 18, tz];
      const corner = (k: number): V3 => {
        const a = rot + Math.PI / 4 + (k * Math.PI) / 2;
        return [tx + Math.cos(a) * 2.4, y0 + 12, tz - Math.sin(a) * 2.4];
      };
      for (let k = 0; k < 4; k++) fest.tri(corner(k + 1), corner(k), top, k % 2 ? DACH_D : DACH);
      fest.box(tx, y0 + 19.2, tz, 0.16, 2.4, 0.16, rgb(0xd8b04a));
      fest.box(tx, y0 + 19.6, tz, 1.1, 0.16, 0.16, rgb(0xd8b04a), rot);
    }
  }

  // --- Windmühlen auf dem Mühlenkamm --------------------------------------------------------------------------------------
  const fluegel: { mesh: THREE.Mesh; w: number; p: number }[] = [];
  {
    const rb = new MeshBuilder();
    // Nabe und vier Flügel mit Gitter (Segeltuch hell, Rahmen Holz) in der x-y-Ebene, Drehachse z
    rb.box(0, 0, 0.3, 1.2, 1.2, 1.0, HOLZ_D);
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const P = (r: number, q: number, z: number): V3 => [c * r - s * q, s * r + c * q, z];
      // Rute
      rb.quad(P(0.4, -0.18, 0.75), P(8.6, -0.18, 0.75), P(8.6, 0.18, 0.75), P(0.4, 0.18, 0.75), HOLZ);
      rb.quad(P(8.6, -0.18, 0.7), P(0.4, -0.18, 0.7), P(0.4, 0.18, 0.7), P(8.6, 0.18, 0.7), HOLZ_D);
      // Tuch auf einer Seite der Rute
      rb.quad(P(2.2, 0.2, 0.72), P(8.4, 0.2, 0.72), P(8.4, 1.9, 0.72), P(2.2, 1.9, 0.72), rgb(0xf3ecdc));
      rb.quad(P(8.4, 0.2, 0.7), P(2.2, 0.2, 0.7), P(2.2, 1.9, 0.7), P(8.4, 1.9, 0.7), rgb(0xd9cfba));
      for (let j = 0; j < 4; j++) {
        const r = 2.4 + j * 2;
        rb.quad(P(r, 0.2, 0.76), P(r + 0.14, 0.2, 0.76), P(r + 0.14, 1.9, 0.76), P(r, 1.9, 0.76), HOLZ_D);
      }
    }
    const rotorGeo = rb.build();
    const rotorMat = toonMaterial({ vertexColors: true, side: THREE.DoubleSide });
    disposables.push(rotorGeo, rotorMat);
    const turm = new THREE.CylinderGeometry(2.1, 3.3, 11, 10);
    const kappe = new THREE.ConeGeometry(2.9, 3.4, 10);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const muehlen: [number, number][] = [
      [48, -196],
      [92, -202],
      [136, -200],
      [186, -182],
    ];
    for (let k = 0; k < muehlen.length; k++) {
      const pos = suche(muehlen[k][0], muehlen[k][1], 9);
      if (!pos) continue;
      const [x, z] = pos;
      const y = boden(x, z) - 0.4;
      q.identity();
      m.compose(new THREE.Vector3(x, y + 5.5, z), q, new THREE.Vector3(1, 1, 1));
      fest.add(turm, k % 2 ? rgb(0xf4efe2) : rgb(0xeae2d0), m);
      m.compose(new THREE.Vector3(x, y + 12.6, z), q, new THREE.Vector3(1, 1, 1));
      fest.add(kappe, k % 2 ? DACH_D : rgb(0x5e4a3a), m);
      // Tür und Galerie
      fest.box(x, y + 1.3, z + 3.15, 1.3, 2.4, 0.3, HOLZ_D);
      fest.box(x, y + 4.2, z, 7.6, 0.3, 7.6, HOLZ);
      // Flügel schauen nach Süden ins Tal (leicht verdreht), sie drehen sich im Wind
      const yaw = -0.25 + k * 0.17;
      const mesh = new THREE.Mesh(rotorGeo, rotorMat);
      mesh.position.set(x + Math.sin(yaw) * 2.7, y + 11.2, z + Math.cos(yaw) * 2.7);
      mesh.rotation.set(0, yaw, 0);
      if (hi) withOutline(mesh, 0.05);
      group.add(mesh);
      fluegel.push({ mesh, w: 0.55 + k * 0.08, p: k * 1.3 });
      belegt.push([x, z, 6]);
    }
    turm.dispose();
    kappe.dispose();
  }

  // --- Wassermühle am Fluss, östlich des Gleitflugs --------------------------------------------------------------------
  let rad: THREE.Mesh | null = null;
  {
    const x = 118;
    const z = -12;
    if (frei(x, z) > 8) {
      haus(x, z, 0.05, 10, 7, 4.6, WAENDE[1], DACH_D, true);
      // Wasserrad am Ufer, zum Fluss hin (Süden)
      const rb = new MeshBuilder();
      const n = 12;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2;
        const a1 = ((k + 1) / n) * Math.PI * 2;
        const R = 3.2;
        for (const zz of [-0.7, 0.7]) {
          rb.quad([Math.cos(a) * R, Math.sin(a) * R, zz - 0.08], [Math.cos(a1) * R, Math.sin(a1) * R, zz - 0.08], [Math.cos(a1) * R, Math.sin(a1) * R, zz + 0.08], [Math.cos(a) * R, Math.sin(a) * R, zz + 0.08], HOLZ_D);
        }
        // Schaufel
        rb.quad([Math.cos(a) * 2.2, Math.sin(a) * 2.2, -0.7], [Math.cos(a) * 3.6, Math.sin(a) * 3.6, -0.7], [Math.cos(a) * 3.6, Math.sin(a) * 3.6, 0.7], [Math.cos(a) * 2.2, Math.sin(a) * 2.2, 0.7], HOLZ);
        // Speiche
        rb.quad([0, 0, -0.06], [Math.cos(a) * 3.2, Math.sin(a) * 3.2, -0.06], [Math.cos(a) * 3.2, Math.sin(a) * 3.2, 0.06], [0, 0, 0.06], HOLZ_D);
      }
      const geo = rb.build();
      const mat = toonMaterial({ vertexColors: true, side: THREE.DoubleSide });
      disposables.push(geo, mat);
      rad = new THREE.Mesh(geo, mat);
      // Das Rad steht längs zur Strömung vor der Südwand, die Achse zeigt ins Haus
      rad.position.set(x, Math.max(PEGEL + 2.4, boden(x, z + 7) + 1.2), z + 6.2);
      group.add(rad);
    }
  }

  // --- Steinbruch: helle Abbruchkanten, Blöcke, Geröll ---------------------------------------------------------------
  {
    const ico = new THREE.DodecahedronGeometry(1, 0);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    // Felsstufen entlang der Kante des Riegels
    for (let k = 0; k + 1 < STEINBRUCH.length; k++) {
      const [ax, az] = STEINBRUCH[k];
      const [bx, bz] = STEINBRUCH[k + 1];
      const L = Math.hypot(bx - ax, bz - az);
      const n = Math.ceil(L / 9);
      for (let j = 0; j < n; j++) {
        const u = (j + rnd()) / n;
        // Nordkante: 14–26 m vor dem Grat zur Talseite hin (Norden: −z, im Westen eher −x)
        const nx = -(bz - az) / L;
        const nz = (bx - ax) / L;
        const off = -(14 + rnd() * 12);
        const x = ax + (bx - ax) * u + nx * off;
        const z = az + (bz - az) * u + nz * off;
        if (frei(x, z) < 4) continue;
        const y = boden(x, z);
        const s = 2.4 + rnd() * 3.4;
        q.setFromEuler(new THREE.Euler(rnd() * 0.4, rnd() * 6, rnd() * 0.4));
        m.compose(new THREE.Vector3(x, y + s * 0.35, z), q, new THREE.Vector3(s * 1.4, s, s * 1.2));
        fest.add(ico, KALK[Math.floor(rnd() * KALK.length)], m);
      }
    }
    // Gesägte Blöcke gestapelt an der Grube
    for (let k = 0; k < 26; k++) {
      const [ax, az] = STEINBRUCH[1 + (k % 3)];
      const x = ax - 30 + rnd() * 60;
      const z = az - 46 + rnd() * 20;
      if (frei(x, z) < 4 || linienAbstand(x, z, STEINBRUCH) < 10) continue;
      const y = boden(x, z);
      const h = 1.2 + rnd() * 0.6;
      fest.box(x, y + h / 2 - 0.1, z, 2.2 + rnd(), h, 1.6 + rnd() * 0.6, KALK[k % KALK.length], rnd() * 0.6, KALK[3]);
      if (rnd() < 0.5) fest.box(x + 0.3, y + h * 1.5 - 0.1, z, 1.8, h, 1.4, KALK[(k + 1) % KALK.length], rnd() * 0.6, KALK[3]);
    }
    ico.dispose();
  }

  // --- Felder: Raps, Saat und Acker als Flickenteppich --------------------------------------------------------------------
  {
    const flach = new MeshBuilder();
    const C = 7;
    for (let gx = -300; gx < 300; gx += C) {
      for (let gz = -250; gz < 220; gz += C) {
        const cx = gx + C / 2;
        const cz = gz + C / 2;
        // Felder in Blöcken von gut 40 m: jedes Feld eine Sorte
        const fx = Math.floor((gx + 1000) / 42);
        const fz = Math.floor((gz + 1000) / 36);
        const sorte = noise(fx * 0.71 + 3.3, fz * 0.53 + 1.1);
        if (sorte < 0.34) continue;
        if (frei(cx, cz) < 5 || flussAbstand(cx, cz) < 20 || linienAbstand(cx, cz, STEINBRUCH) < 52) continue;
        if (belegt.some(([bx, bz, r]) => Math.hypot(cx - bx, cz - bz) < r + 6)) continue;
        const y00 = boden(gx, gz);
        const y10 = boden(gx + C, gz);
        const y11 = boden(gx + C, gz + C);
        const y01 = boden(gx, gz + C);
        const ys = [y00, y10, y11, y01];
        if (Math.max(...ys) - Math.min(...ys) > 1.4 || Math.min(...ys) < PEGEL + 1.5 || Math.max(...ys) > 14) continue;
        const pal = sorte > 0.62 ? RAPS : sorte > 0.48 ? SAAT : ACKER;
        // Reihen: abwechselnd hell und dunkel quer über das Feld
        const col = pal[Math.floor((gx + 1000) / C) % 2];
        const e = 0.14;
        flach.quad([gx, y00 + e, gz], [gx, y01 + e, gz + C], [gx + C, y11 + e, gz + C], [gx + C, y10 + e, gz], col);
      }
    }
    const geo = flach.build();
    const mat = toonMaterial({ vertexColors: true });
    mat.polygonOffset = true;
    mat.polygonOffsetFactor = -1;
    mat.polygonOffsetUnits = -2;
    const mesh = new THREE.Mesh(geo, mat);
    group.add(mesh);
    disposables.push(geo, mat);
  }

  // --- Bäume: Laubbäume, blühende Obstbäume, Pappeln am Ufer ---------------------------------------------------------
  {
    const ball = new THREE.IcosahedronGeometry(1, 1);
    const trunk = new THREE.CylinderGeometry(0.28, 0.4, 1, 5);
    const spindel = new THREE.CylinderGeometry(0.2, 1, 1, 7);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const v = new THREE.Vector3();
    const sc = new THREE.Vector3();
    const want = lo ? 90 : hi ? 280 : 190;
    for (let k = 0, tries = 0; k < want && tries < want * 14; tries++) {
      const x = -360 + rnd() * 720;
      const z = -300 + rnd() * 560;
      const df = flussAbstand(x, z);
      if (frei(x, z) < 4 || df < 13) continue;
      if (belegt.some(([bx, bz, r]) => Math.hypot(x - bx, z - bz) < r + 3)) continue;
      const y = boden(x, z);
      if (y < PEGEL + 1) continue;
      const s = 0.8 + rnd() * 0.5;
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * 6);
      if (df < 26) {
        // Pappeln: schlank und hoch am Ufer
        m.compose(v.set(x, y + 1 * s, z), q, sc.set(s, 2 * s, s));
        fest.add(trunk, STAMM, m);
        m.compose(v.set(x, y + 7.5 * s, z), q, sc.set(2 * s, 12 * s, 2 * s));
        fest.add(spindel, PAPPEL[k % 2], m);
      } else {
        // Obstwiese (blühend) oder Laubbaum – Obstbäume eher in den Wiesen um den Hof
        const obst = noise(x * 0.02 + 7, z * 0.02) > 0.55;
        if (!obst && noise(x * 0.015 + 2, z * 0.015 + 5) < 0.45) continue;
        m.compose(v.set(x, y + 1.3 * s, z), q, sc.set(s, 2.6 * s, s));
        fest.add(trunk, STAMM, m);
        const col = obst ? BLUETE[Math.floor(rnd() * BLUETE.length)] : LAUB[Math.floor(rnd() * LAUB.length)];
        const r = obst ? 2.4 : 3.4;
        m.compose(v.set(x, y + (obst ? 3.6 : 4.6) * s, z), q, sc.set(r * s, r * 0.85 * s, r * s));
        fest.add(ball, col, m);
        if (!obst && rnd() < 0.5) {
          m.compose(v.set(x + 1.2 * s, y + 5.6 * s, z + 0.6 * s), q, sc.set(2.2 * s, 2 * s, 2.2 * s));
          fest.add(ball, shade(col, 1.08), m);
        }
      }
      k++;
    }
    ball.dispose();
    trunk.dispose();
    spindel.dispose();
  }

  // --- Schafe auf der Weide am Kapellenberg ---------------------------------------------------------------------------
  {
    const koerper = new THREE.IcosahedronGeometry(1, 0);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    for (let k = 0, tries = 0; k < 14 && tries < 200; tries++) {
      const x = KAPELLE.x - 50 + rnd() * 100;
      const z = KAPELLE.z - 60 + rnd() * 50;
      if (frei(x, z) < 5) continue;
      const y = boden(x, z);
      const yaw = rnd() * 6;
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
      m.compose(new THREE.Vector3(x, y + 0.85, z), q, new THREE.Vector3(1.1, 0.75, 0.7));
      fest.add(koerper, WOLLE, m);
      fest.box(x + Math.cos(yaw) * 1.05, y + 1.05, z - Math.sin(yaw) * 1.05, 0.5, 0.5, 0.4, rgb(0x3a3230), yaw);
      k++;
    }
    koerper.dispose();
  }

  // --- Morgennebel: flache Schwaden über Fluss und Wiesen ----------------------------------------------------------------
  const nNebel = lo ? 0 : hi ? 46 : 28;
  const nebel: { x: number; y: number; z: number; s: number; p: number }[] = [];
  let nebelMesh: THREE.InstancedMesh | null = null;
  if (nNebel > 0) {
    for (let k = 0, tries = 0; k < nNebel && tries < nNebel * 30; tries++) {
      const x = -330 + rnd() * 660;
      const z = -40 + rnd() * 120;
      if (flussAbstand(x, z) > 40) continue;
      nebel.push({ x, y: PEGEL + 2.2 + rnd() * 1.5, z, s: 7 + rnd() * 8, p: rnd() * 6 });
      k++;
    }
    const geo = new THREE.IcosahedronGeometry(1, 1);
    const mat = new THREE.MeshBasicMaterial({ color: 0xf6f1ec, transparent: true, opacity: 0.2, depthWrite: false });
    nebelMesh = new THREE.InstancedMesh(geo, mat, nebel.length);
    nebelMesh.frustumCulled = false;
    group.add(nebelMesh);
    disposables.push(geo, mat);
  }
  const nm = new THREE.Matrix4();
  const nq = new THREE.Quaternion();
  const nv = new THREE.Vector3();
  const ns = new THREE.Vector3();
  const setNebel = (time: number): void => {
    if (!nebelMesh) return;
    for (let k = 0; k < nebel.length; k++) {
      const n = nebel[k];
      // langsam talabwärts treiben und wieder von vorn
      const dx = ((n.p * 40 + time * 0.8) % 80) - 40;
      nv.set(n.x + dx, n.y + Math.sin(time * 0.2 + n.p) * 0.3, n.z + Math.sin(time * 0.05 + n.p) * 4);
      ns.set(n.s, n.s * 0.14, n.s * 0.55);
      nm.compose(nv, nq, ns);
      nebelMesh.setMatrixAt(k, nm);
    }
    nebelMesh.instanceMatrix.needsUpdate = true;
  };
  setNebel(0);

  // --- Zusammensetzen ---------------------------------------------------------------------------------------------------
  const festMat = toonMaterial({ vertexColors: true });
  const festMesh = new THREE.Mesh(fest.build(), festMat);
  if (hi) withOutline(festMesh, 0.06);
  group.add(festMesh);
  disposables.push(festMesh.geometry, festMat);

  return {
    group,
    update(time: number): void {
      for (const f of fluegel) f.mesh.rotation.z = f.p + time * f.w;
      if (rad) rad.rotation.z = -time * 0.9;
      setNebel(time);
    },
    dispose(): void {
      for (const d of disposables) d.dispose();
    },
  };
}
