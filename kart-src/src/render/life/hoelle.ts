// Kulisse der Abfahrt der Hölle: eine Bergschlucht unter einer totalen Sonnenfinsternis.
//
// Am Himmel steht die schwarze Scheibe (world.ts zeichnet sie nach theme.disc) mit einem weißen Strahlenkranz und ein paar
// roten Protuberanzen; rings um den Horizont glüht der Dämmerungsring (Himmelsfarben in themes.ts). Im Osten dunkler
// Tannenwald, durch den die Standseilbahn zur Bergstation hinauffährt; im Süden die Häuserzeile des Dorfs mit warm
// erleuchteten Fenstern, darunter der Bach im Tobel, über den die Karts gleiten. In der Mitte der Höllenschlund: tief unten
// glüht es rot, Funken steigen auf, wenn man nah ist. Im Westen der Bergsee mit dem Bohlendamm, um den Felsgarten im
// Nordwesten Felstürme, im Norden auf dem Teufelsfels die Sternwarte, durch deren Spalt Licht fällt.
//
// Zeichentechnik (siehe tests/unit/shaderregeln.test.ts): keine eigenen Shader – Netze mit Eckenfarben, ein paar
// Leuchtflächen ohne Licht, der Strahlenkranz additiv. Reine Kulisse: nichts steht näher als 3 m an einer Fahrbahnkante,
// nichts hängt über einer Fahrbahn. Alles mit festem Zufall.

import * as THREE from 'three';
import { MeshBuilder, mixRgb, noise, seeded, shade, type RGB, type V3 } from '../build';
import type { Life } from '../life';
import { rgb, toonMaterial, withOutline } from '../toon';
import type { World } from '../world';
import { BACH, BACH_Y, FELS, SCHLUND, SCHLUND_Y, SEE, bachAbstand, landHeight, seeMass } from './hoelleLand';

const NADEL = [rgb(0x1e3a32), rgb(0x24443a), rgb(0x1a332c)];
const STAMM = rgb(0x3a2a26);
const FELS_C = [rgb(0x5a5058), rgb(0x4a4048), rgb(0x655a5e)];
const KALK = rgb(0xe8e0d0);
const BALKEN = rgb(0x3a2620);
const DACH = [rgb(0x4a2a2a), rgb(0x3a2a30), rgb(0x5a3428)];
const STEIN = rgb(0x8a8078);
const STEIN_D = rgb(0x5a524c);
const LICHT = rgb(0xffc06a);
const LICHT_W = rgb(0xffe2a8);
const GLUT = rgb(0xff4a1a);
const GLUT_D = rgb(0x8a1a10);

export function buildHoelleLife(world: World): Life {
  const t = world.track;
  const lo = world.detail === 0;
  const hi = world.detail === 2;
  const group = new THREE.Group();
  group.name = 'Abfahrt der Hölle Kulisse';
  const disposables: { dispose(): void }[] = [];
  const rnd = seeded(6661);
  const fest = new MeshBuilder();
  /** Was von selbst leuchtet (Fenster, Glut, Lampen): ohne Licht und Schatten gezeichnet. */
  const hell = new MeshBuilder();
  const frei = (x: number, z: number): number => world.clearance(x, z);
  const boden = (x: number, z: number): number => world.groundY(x, z);

  // --- Strahlenkranz um die schwarze Sonne -------------------------------------------------------------------------------
  // (Er steht wie Sonne und Himmel fest zur Kamera; additiv – außen läuft er schwarz, also ins Himmelsblau, aus.)
  const th = world.theme;
  const dir = new THREE.Vector3(th.sunDir[0], th.sunDir[1], th.sunDir[2]).normalize();
  const R = 2600 * 0.93;
  const kranz = new MeshBuilder();
  {
    const r0 = th.discSize * 3.2;
    const n = 72;
    const innen = rgb(0xfff6e6);
    const mitte = rgb(0x9a90b0);
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2;
      const a1 = ((i + 1) / n) * Math.PI * 2;
      // Strahlen: unterschiedlich lang, an den Polen kürzer (wie die Korona im Fernrohr)
      const len = (a: number): number => r0 * (1.5 + 1.6 * noise(Math.cos(a) * 2 + 4, Math.sin(a) * 2) * (0.55 + 0.45 * Math.abs(Math.cos(a))));
      const P = (a: number, r: number): V3 => [Math.cos(a) * r, Math.sin(a) * r, 0];
      const rm0 = r0 * 1.18;
      kranz.quad(P(a0, r0 * 0.98), P(a1, r0 * 0.98), P(a1, rm0), P(a0, rm0), innen);
      // (Eckenfarben je Ecke: innen hell, außen schwarz – das additive Material blendet damit weich aus.)
      const q0 = P(a0, rm0);
      const q1 = P(a1, rm0);
      const e0 = P(a0, len(a0));
      const e1 = P(a1, len(a1));
      kranz.tri(q0, q1, e1, mitte);
      kranz.tri(q0, e1, e0, mitte);
    }
    // Protuberanzen: kleine rote Bögen am Rand
    for (const a of [0.6, 2.3, 4.1, 5.3]) {
      const P = (da: number, r: number): V3 => [Math.cos(a + da) * r, Math.sin(a + da) * r, 0.1];
      kranz.quad(P(-0.05, r0 * 0.99), P(0.05, r0 * 0.99), P(0.03, r0 * 1.12), P(-0.03, r0 * 1.12), rgb(0xff3a5a));
    }
  }
  const kranzGeo = kranz.build();
  // Außenkante dunkel: Eckenfarben nach dem Abstand von der Mitte ausblenden
  {
    const pos = kranzGeo.getAttribute('position');
    const col = kranzGeo.getAttribute('color');
    const r0 = th.discSize * 3.2;
    for (let i = 0; i < pos.count; i++) {
      const r = Math.hypot(pos.getX(i), pos.getY(i));
      const k = Math.max(0, Math.min(1, (r - r0 * 1.18) / (r0 * 1.6)));
      if (k > 0) col.setXYZ(i, col.getX(i) * (1 - k) ** 2, col.getY(i) * (1 - k) ** 2, col.getZ(i) * (1 - k) ** 2);
    }
    col.needsUpdate = true;
  }
  const kranzMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const kranzMesh = new THREE.Mesh(kranzGeo, kranzMat);
  kranzMesh.renderOrder = -9;
  kranzMesh.frustumCulled = false;
  group.add(kranzMesh);
  disposables.push(kranzGeo, kranzMat);
  const kranzAt = (cam: THREE.Vector3): void => {
    kranzMesh.position.set(cam.x + dir.x * R, dir.y * R, cam.z + dir.z * R);
    kranzMesh.lookAt(cam.x, 0, cam.z);
  };
  kranzAt(new THREE.Vector3(world.center.x, 0, world.center.z));

  // --- Bergsee und Bach --------------------------------------------------------------------------------------------------
  const wasser = new MeshBuilder();
  const tief = rgb(th.liquid[0]);
  const flach = rgb(th.liquid[1]);
  const schein = rgb(th.liquid[2]);
  {
    // Raster über dem See: nur, wo das Gelände unter dem Spiegel liegt. Zur Sonne hin spiegelt sich der Dämmerungsring.
    const cell = lo ? 6 : 4;
    const x0 = SEE.x - SEE.rx * 1.3;
    const z0 = SEE.z - SEE.rz * 1.3;
    const nx = Math.ceil((SEE.rx * 2.6) / cell);
    const nz = Math.ceil((SEE.rz * 2.6) / cell);
    const farbe = (x: number, z: number): RGB => {
      const s = (x - SEE.x) * dir.x + (z - SEE.z) * dir.z;
      const k = Math.max(0, Math.min(1, 0.5 + s / (SEE.rx * 2)));
      return mixRgb(mixRgb(tief, flach, noise(x * 0.05, z * 0.05)), schein, k * k * 0.45);
    };
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < nz; j++) {
        const xa = x0 + i * cell;
        const za = z0 + j * cell;
        if (seeMass(xa + cell / 2, za + cell / 2) > 1.25) continue;
        if (boden(xa + cell / 2, za + cell / 2) > SEE.y + 0.5) continue;
        const y = SEE.y;
        wasser.quad([xa, y, za + cell], [xa + cell, y, za + cell], [xa + cell, y, za], [xa, y, za], farbe(xa, za));
      }
    }
    // Bach: ein Band im Tobel unter dem Gleitflug
    const yb = BACH_Y - 0.4;
    for (let k = 0; k + 1 < BACH.length; k++) {
      const [ax, az] = BACH[k];
      const [bx, bz] = BACH[k + 1];
      const l = Math.hypot(bx - ax, bz - az);
      const nx2 = -(bz - az) / l;
      const nz2 = (bx - ax) / l;
      const w = 4.5;
      wasser.quad([ax - nx2 * w, yb, az - nz2 * w], [ax + nx2 * w, yb, az + nz2 * w], [bx + nx2 * w, yb, bz + nz2 * w], [bx - nx2 * w, yb, bz - nz2 * w], k % 2 ? flach : mixRgb(flach, schein, 0.2));
    }
  }
  const wasserGeo = wasser.build();
  const wasserMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  group.add(new THREE.Mesh(wasserGeo, wasserMat));
  disposables.push(wasserGeo, wasserMat);

  // --- Höllenschlund: Glut auf dem Grund ----------------------------------------------------------------------------------
  for (const [cx, cz, r] of SCHLUND) {
    const n = 18;
    const c: V3 = [cx, SCHLUND_Y + 1.2, cz];
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2;
      const a1 = ((i + 1) / n) * Math.PI * 2;
      const rr = (a: number): number => (r - 6) * (0.7 + 0.3 * noise(Math.cos(a) * 3 + cx, Math.sin(a) * 3));
      hell.tri(c, [cx + Math.cos(a1) * rr(a1), SCHLUND_Y + 1, cz + Math.sin(a1) * rr(a1)], [cx + Math.cos(a0) * rr(a0), SCHLUND_Y + 1, cz + Math.sin(a0) * rr(a0)], i % 3 ? GLUT : mixRgb(GLUT, GLUT_D, 0.5));
    }
  }

  // --- Platzsuche ---------------------------------------------------------------------------------------------------------
  const belegt: [number, number, number][] = [];
  const platz = (x: number, z: number, r: number): boolean => {
    if (frei(x, z) < r) return false;
    if (seeMass(x, z) < 1.15 || bachAbstand(x, z) < 12) return false;
    for (const [cx, cz, cr] of SCHLUND) if (Math.hypot(x - cx, z - cz) < cr + 10) return false;
    for (const [bx, bz, br] of belegt) if (Math.hypot(x - bx, z - bz) < r + br) return false;
    return true;
  };

  // --- Häuserzeile im Dorf: Fachwerk, warme Fenster ------------------------------------------------------------------------
  const haus = (x: number, z: number, rot: number, w: number, d: number, h: number, dach: RGB): void => {
    const y0 = boden(x, z) - 0.6;
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    const p = (lx: number, ly: number, lz: number): V3 => [x + lx * c + lz * s, y0 + ly, z - lx * s + lz * c];
    fest.box(x, y0 + (h + 0.6) / 2, z, w, h + 0.6, d, KALK, rot);
    // Fachwerk: Schwellen, Rähm und Ständer auf allen vier Seiten
    for (const side of [1, -1]) {
      const zz = side * (d / 2 + 0.05);
      for (const yy of [0.9, h * 0.5 + 0.6, h + 0.4]) {
        const a = p(-w / 2, yy - 0.15, zz);
        const b = p(w / 2, yy - 0.15, zz);
        const cc = p(w / 2, yy + 0.15, zz);
        const dd = p(-w / 2, yy + 0.15, zz);
        if (side > 0) fest.quad(a, b, cc, dd, BALKEN);
        else fest.quad(b, a, dd, cc, BALKEN);
      }
      const n = Math.max(3, Math.round(w / 2.2));
      for (let k = 0; k <= n; k++) {
        const lx = -w / 2 + (w * k) / n;
        const a = p(lx - 0.14, 0.6, zz);
        const b = p(lx + 0.14, 0.6, zz);
        const cc = p(lx + 0.14, h + 0.6, zz);
        const dd = p(lx - 0.14, h + 0.6, zz);
        if (side > 0) fest.quad(a, b, cc, dd, BALKEN);
        else fest.quad(b, a, dd, cc, BALKEN);
        // Fenster zwischen den Ständern (oben jedes, unten jedes zweite), warm erleuchtet
        if (k < n) {
          const fx = lx + w / n / 2;
          for (const [fy, on] of [
            [h * 0.75 + 0.6, true],
            [h * 0.28 + 0.6, k % 2 === 0],
          ] as [number, boolean][]) {
            if (!on) continue;
            const zf = side * (d / 2 + 0.08);
            const e = [p(fx - 0.45, fy - 0.55, zf), p(fx + 0.45, fy - 0.55, zf), p(fx + 0.45, fy + 0.55, zf), p(fx - 0.45, fy + 0.55, zf)];
            const col = rnd() < 0.75 ? LICHT : LICHT_W;
            if (side > 0) hell.quad(e[0], e[1], e[2], e[3], col);
            else hell.quad(e[1], e[0], e[3], e[2], col);
          }
        }
      }
    }
    // Steiles Satteldach
    const o = 0.6;
    const yr = h + 0.6 + d * 0.7;
    const ye = h + 0.6;
    const hw = w / 2 + o;
    const hd = d / 2 + o;
    fest.quad(p(-hw, ye - 0.3, hd), p(hw, ye - 0.3, hd), p(hw, yr, 0), p(-hw, yr, 0), dach);
    fest.quad(p(hw, ye - 0.3, -hd), p(-hw, ye - 0.3, -hd), p(-hw, yr, 0), p(hw, yr, 0), shade(dach, 0.8));
    fest.tri(p(w / 2, ye, d / 2), p(w / 2, ye, -d / 2), p(w / 2, yr - 0.3, 0), KALK);
    fest.tri(p(-w / 2, ye, -d / 2), p(-w / 2, ye, d / 2), p(-w / 2, yr - 0.3, 0), KALK);
    // Schornstein
    const sc = p(w * 0.25, yr - 1, -d * 0.2);
    fest.box(sc[0], sc[1] + 1, sc[2], 0.9, 2.6, 0.9, STEIN_D, rot);
  };
  // Die vier Häuser aus dem Streckenplan (Planer: z ≈ 92, x −44 … 40), giebelständig zur Dorfstraße; dahinter weitere.
  for (const [px, pz] of [
    [-35.5, 74],
    [-13, 74],
    [10.3, 74],
    [32.4, 73.6],
    [-24, 92],
    [0, 94],
    [22, 92],
    [-52, 80],
  ]) {
    const x = px + (rnd() - 0.5) * 2;
    const z = pz + (rnd() - 0.5) * 2;
    if (!platz(x, z, 7)) continue;
    haus(x, z, (rnd() - 0.5) * 0.2, 8 + rnd() * 2, 7 + rnd() * 1.5, 5.5 + rnd() * 1.5, DACH[Math.floor(rnd() * DACH.length)]);
    belegt.push([x, z, 6]);
  }

  // --- Standseilbahn: Tal- und Bergstation neben den Schienen --------------------------------------------------------------
  const station = (seg: number, side: number, gross: boolean): void => {
    const lat = side * (t.wh[seg] + 6.5);
    const x = t.px[seg] + -t.tz[seg] * lat;
    const z = t.pz[seg] + t.tx[seg] * lat;
    if (frei(x, z) < 3.5) return;
    const rot = Math.atan2(t.tx[seg], t.tz[seg]);
    const y0 = Math.min(boden(x, z), t.py[seg]) - 0.5;
    const w = gross ? 9 : 7;
    const l = gross ? 14 : 11;
    const hgt = t.py[seg] - y0 + 4.5;
    fest.box(x, y0 + hgt / 2, z, w, hgt, l, STEIN, rot);
    fest.box(x, y0 + hgt + 0.3, z, w + 1.6, 0.6, l + 1.6, DACH[0], rot);
    // Leuchtschrift-Band und Fenster zur Bahn hin
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    const p = (lx: number, ly: number, lz: number): V3 => [x + lx * c + lz * s, y0 + ly, z - lx * s + lz * c];
    const fs = -side * (w / 2 + 0.06);
    for (let k = 0; k < 4; k++) {
      const lz = -l / 2 + 1.5 + (k * (l - 3)) / 3;
      const fy = hgt - 2.2;
      const e = [p(fs, fy - 0.7, lz - 0.9), p(fs, fy - 0.7, lz + 0.9), p(fs, fy + 0.7, lz + 0.9), p(fs, fy + 0.7, lz - 0.9)];
      if (side > 0) hell.quad(e[0], e[1], e[2], e[3], LICHT);
      else hell.quad(e[1], e[0], e[3], e[2], LICHT);
    }
    belegt.push([x, z, Math.max(w, l) / 2 + 2]);
  };
  {
    // Stützpunkt 6 (Talstation) und 9 (Bergstation) – der nächste Abschnitt zum Punkt
    const S = t.def.scale ?? 1;
    const nah = (k: number): number => {
      const [px, pz] = t.def.points[k];
      let best = 0;
      let bd = Infinity;
      for (let i = 0; i < t.n; i++) {
        const d = Math.hypot(t.px[i] - px * S, t.pz[i] - pz * S);
        if (d < bd) {
          bd = d;
          best = i;
        }
      }
      return best;
    };
    station(nah(6), -1, false);
    station(nah(9), 1, true);
  }

  // --- Teufelsfels: die Sternwarte --------------------------------------------------------------------------------------
  {
    const x = FELS.x;
    const z = FELS.z;
    const y0 = landHeight(x, z) - 0.4;
    fest.box(x, y0 + 3, z, 9, 6, 9, STEIN, 0.4);
    fest.box(x + 6, y0 + 2, z + 2, 5, 4, 4, STEIN_D, 0.4);
    // Kuppel aus Ringen, mit einem hellen Spalt (das Fernrohr schaut zur schwarzen Sonne)
    const ringe = 6;
    const seg = 16;
    const r = 5.6;
    const yk = y0 + 6;
    const spalt = Math.atan2(dir.z, dir.x);
    for (let i = 0; i < ringe; i++) {
      const b0 = (i / ringe) * (Math.PI / 2);
      const b1 = ((i + 1) / ringe) * (Math.PI / 2);
      for (let j = 0; j < seg; j++) {
        const a0 = (j / seg) * Math.PI * 2;
        const a1 = ((j + 1) / seg) * Math.PI * 2;
        const P = (a: number, b: number): V3 => [x + Math.cos(a) * Math.cos(b) * r, yk + Math.sin(b) * r, z + Math.sin(a) * Math.cos(b) * r];
        const im = Math.abs(Math.atan2(Math.sin((a0 + a1) / 2 - spalt), Math.cos((a0 + a1) / 2 - spalt))) < 0.2;
        if (im) hell.quad(P(a0, b0), P(a0, b1), P(a1, b1), P(a1, b0), LICHT_W);
        else fest.quad(P(a0, b0), P(a0, b1), P(a1, b1), P(a1, b0), j % 2 ? rgb(0xc8c4cc) : rgb(0xb8b4c0));
      }
    }
  }

  // --- Felstürme im Felsgarten (Planer: um −220, 80) ----------------------------------------------------------------------
  {
    const geo = new THREE.DodecahedronGeometry(1, 0);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    for (const [cx, cz] of [
      [-178.4, 49.8],
      [-208, 71.8],
      [-172.8, 89.4],
      [-145.8, 61],
      [-196, 26],
      [-236, 92],
    ]) {
      const room = frei(cx, cz) - 3;
      if (room < 3) continue;
      const rad = Math.min(9, room);
      const y0 = boden(cx, cz) - 1;
      const hoch = 14 + rnd() * 16;
      for (let k = 0, y = 0; y < hoch; k++) {
        const s = rad * (1 - (y / hoch) * 0.55) * (0.8 + rnd() * 0.25);
        e.set(rnd() * 3, rnd() * 3, rnd() * 3);
        m.compose(new THREE.Vector3(cx + (rnd() - 0.5) * rad * 0.3, y0 + y + s * 0.6, cz + (rnd() - 0.5) * rad * 0.3), q.setFromEuler(e), new THREE.Vector3(s, s * 1.1, s));
        fest.add(geo, shade(FELS_C[k % FELS_C.length], 0.85 + rnd() * 0.3), m);
        y += s * 1.1;
      }
      belegt.push([cx, cz, rad + 2]);
    }
    geo.dispose();
  }

  // --- Tannenwald im Osten (und einzelne Tannen am Rand der Schlucht) -----------------------------------------------------
  {
    const cone = new THREE.ConeGeometry(1, 1, 7);
    const trunk = new THREE.CylinderGeometry(0.3, 0.42, 1, 5);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const v = new THREE.Vector3();
    const sc = new THREE.Vector3();
    const want = lo ? 90 : hi ? 280 : 190;
    for (let k = 0, tries = 0; k < want && tries < want * 14; tries++) {
      // vier Fünftel im Wald im Osten, der Rest verstreut
      const ost = rnd() < 0.8;
      const x = ost ? 50 + rnd() * 160 : -300 + rnd() * 480;
      const z = ost ? -50 + rnd() * 130 : -140 + rnd() * 260;
      if (!platz(x, z, 3.5)) continue;
      if (!ost && noise(x * 0.015 + 7, z * 0.015) < 0.55) continue;
      const y = boden(x, z);
      if (y < SCHLUND_Y + 20) continue;
      const s = 0.8 + rnd() * 0.7;
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * 6);
      m.compose(v.set(x, y + 1.2 * s, z), q, sc.set(s, 2.4 * s, s));
      fest.add(trunk, STAMM, m);
      const col = NADEL[Math.floor(rnd() * NADEL.length)];
      m.compose(v.set(x, y + 5 * s, z), q, sc.set(3 * s, 6.5 * s, 3 * s));
      fest.add(cone, col, m);
      m.compose(v.set(x, y + 8.6 * s, z), q, sc.set(2.1 * s, 5 * s, 2.1 * s));
      fest.add(cone, shade(col, 1.12), m);
      k++;
    }
    cone.dispose();
    trunk.dispose();
  }

  // --- Zusammensetzen ---------------------------------------------------------------------------------------------------
  const festMat = toonMaterial({ vertexColors: true });
  const festMesh = new THREE.Mesh(fest.build(), festMat);
  if (hi) withOutline(festMesh, 0.06);
  group.add(festMesh);
  disposables.push(festMesh.geometry, festMat);
  const hellMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const hellMesh = new THREE.Mesh(hell.build(), hellMat);
  group.add(hellMesh);
  disposables.push(hellMesh.geometry, hellMat);

  let funken = 0;
  return {
    group,
    update(_time: number, dt: number, cam: THREE.Vector3, fx): void {
      kranzAt(cam);
      // Funken aus dem Höllenschlund, wenn man in der Nähe ist
      const [sx, sz] = [SCHLUND[1][0], SCHLUND[1][1]];
      if (Math.hypot(cam.x - sx, cam.z - sz) > 220) return;
      funken -= dt;
      while (funken <= 0) {
        funken += lo ? 0.3 : 0.12;
        const [cx, cz, r] = SCHLUND[Math.floor(Math.random() * SCHLUND.length)];
        const a = Math.random() * Math.PI * 2;
        const d = Math.random() * (r - 6);
        fx.spark(cx + Math.cos(a) * d, SCHLUND_Y + 2, cz + Math.sin(a) * d, (Math.random() - 0.5) * 2, 10 + Math.random() * 12, (Math.random() - 0.5) * 2, 2.4, 0.6 + Math.random() * 0.6, Math.random() < 0.5 ? 0xff7a2a : 0xff3a1a, 4);
      }
    },
    dispose(): void {
      for (const d of disposables) d.dispose();
    },
  };
}
