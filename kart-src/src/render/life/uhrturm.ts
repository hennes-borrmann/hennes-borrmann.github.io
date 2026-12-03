// Kulisse des Uhrturms: eine Uhrmacherstadt auf einem Hügel in der goldenen Stunde, mitten darin das offene Turmgerüst.
//
// Die Schauseite des Turms rahmt das Zifferblatt (mechanics/uhrturm.ts): zwei Sandsteinpfeiler, darüber Sturz, Gesims,
// ein steiles Schieferdach mit Laterne, Turmhelm, goldener Kugel und Wetterfahne (dreht sich im Wind). Um den Eckpfeiler,
// den die Strecke umrundet, steht eine achteckige Säule. Unten in der Stadt Fachwerkhäuser mit roten und schieferblauen
// Dächern und rauchenden Schornsteinen, am Marktplatz an der Start- und Zielgeraden Marktstände mit gestreiften Planen
// und ein Brunnen; dazwischen Laubbäume und schlanke Zypressen. Tauben kreisen um den Turmhelm.
//
// Reine Kulisse: nichts steht auf einer Fahrbahn (world.clearance), alles mit festem Zufall.
// Zeichenaufrufe: Bauten und Bäume (Toon) + Kontur, Wetterfahne (Toon), Tauben (eine Instanzgruppe) = 4.
// Dreiecke: niedrig ≈ 7 000, mittel ≈ 17 000, hoch ≈ 22 000.

import * as THREE from 'three';
import { ZIFFERBLATT } from '../../game/tracks/uhrturm';
import { MeshBuilder, seeded, shade, type RGB, type V3 } from '../build';
import type { FxSink } from '../fxApi';
import type { Life } from '../life';
import { rgb, toonMaterial, withOutline } from '../toon';
import type { World } from '../world';

const TAU = Math.PI * 2;
const SANDSTEIN = rgb(0xd8b98a);
const SANDSTEIN_D = rgb(0xb0915f);
const SCHIEFER = rgb(0x4a5568);
const SCHIEFER_D = rgb(0x363e4c);
const EICHE_D = rgb(0x5e3f24);
const MESSING = rgb(0xd9a441);
const GOLD = rgb(0xf2cf6e);
const FENSTER = rgb(0x2e3a52);
const FENSTER_RAHMEN = rgb(0xf6ecd2);
const PUTZ = [0xf3e3c3, 0xf0d2a8, 0xe8c4b0, 0xf6ead6, 0xe9d59a, 0xdcc6a6].map(rgb);
const DACH = [0xb8432e, 0xa63d2a, 0xc25a36, 0x4a5568, 0x8e3a2a].map(rgb);
const LAUB = [rgb(0x6f9a3c), rgb(0x86ad4a), rgb(0x5c8a34)];
const ZYPRESSE = rgb(0x3f6a34);
const STAMM = rgb(0x7a5638);
const PLANE = [0xd9482e, 0x2f6fc4, 0x46a85a, 0xe8a92a].map(rgb);
const WEISS = rgb(0xf8f4ea);
const WASSER = rgb(0x5ca8cf);

export function buildUhrturmLife(world: World): Life {
  const lo = world.detail === 0;
  const hi = world.detail >= 2;
  const group = new THREE.Group();
  const rnd = seeded(2828);
  const toon = toonMaterial({ vertexColors: true });
  const disposables: { dispose(): void }[] = [toon];
  const bau = new MeshBuilder();
  const ground = (x: number, z: number): number => world.groundY(x, z);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const euler = new THREE.Euler();
  /** Fertige Grundform einfügen (verschoben, gedreht, skaliert). */
  const put = (geo: THREE.BufferGeometry, col: RGB, x: number, y: number, z: number, ry = 0, s: V3 = [1, 1, 1]): void => {
    q.setFromEuler(euler.set(0, ry, 0));
    m4.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s[0], s[1], s[2]));
    bau.add(geo, col, m4);
  };
  const kugel = new THREE.IcosahedronGeometry(1, lo ? 0 : 1);
  const korb = new THREE.IcosahedronGeometry(1, 0);
  const kegel8 = new THREE.ConeGeometry(1, 1, 8);
  const saeule8 = new THREE.CylinderGeometry(1, 1, 1, 8);
  disposables.push(kugel, korb, kegel8, saeule8);

  // Das Turmgerüst samt Uhrwerk ist in der Mitte; die Stadt liegt ringsum davor.
  const KERN = { x0: -112, x1: 92, z0: -146, z1: 122 };
  const imKern = (x: number, z: number, r: number): boolean => x > KERN.x0 - r && x < KERN.x1 + r && z > KERN.z0 - r && z < KERN.z1 + r;
  const frei = (x: number, z: number, r: number): boolean => world.clearance(x, z) >= r + 3 && !imKern(x, z, r);

  // --- Schauseite des Turms: Pfeiler, Sturz, Gesims, Dach, Laterne, Helm -----------------------------
  const ZX = ZIFFERBLATT.x;
  const ZZ = ZIFFERBLATT.z;
  const rand = ZIFFERBLATT.r * 1.06;
  const top = ZIFFERBLATT.y + rand + 9;
  const halb = rand + 4.0;
  /** Viereck mit gewünschter Blickrichtung n (dreht die Reihenfolge um, wenn nötig). */
  const flaeche = (a: V3, b: V3, c: V3, d: V3, col: RGB, n: V3): void => {
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    const dot = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2];
    if (dot >= 0) bau.quad(a, b, c, d, col);
    else bau.quad(d, c, b, a, col);
  };
  for (const sx of [-1, 1]) {
    const x = ZX + sx * (rand + 2.2);
    const y0 = ground(x, ZZ) - 1;
    bau.box(x, (y0 + top) / 2, ZZ - 0.2, 3.6, top - y0, 3.0, SANDSTEIN, 0, SANDSTEIN_D);
    // Lisenen und Gesimsbänder (dunkler Sandstein) am Pfeiler
    for (let y = y0 + 8; y < top - 2; y += 9) bau.box(x, y, ZZ - 0.2, 4.0, 0.8, 3.4, SANDSTEIN_D);
    bau.box(x, y0 + 1.5, ZZ - 0.2, 4.6, 3, 3.8, SANDSTEIN_D);
  }
  // Sturz über dem Zifferblatt, Brüstung darunter; dazwischen die Wand mit dem runden Ausschnitt fürs Blatt (Zwickel)
  {
    const R = rand + 0.3;
    const innen = rand + 0.4;
    const zv = ZZ - 0.6;
    const zh = ZZ + 1.8;
    const yc = ZIFFERBLATT.y;
    bau.box(ZX, (yc + R + top) / 2, ZZ + 0.4, 2 * halb, top - yc - R, 3.0, SANDSTEIN, 0, SANDSTEIN_D);
    const yb = Math.min(yc - R, ground(ZX, ZZ) - 1);
    bau.box(ZX, (yb + yc - R) / 2, ZZ + 0.6, 2 * innen, yc - R - yb, 2.4, SANDSTEIN_D);
    const N = lo ? 6 : 12;
    for (const sx of [-1, 1])
      for (const sy of [-1, 1])
        for (let k = 0; k < N; k++) {
          const p0 = (k / N) * (Math.PI / 2);
          const p1 = ((k + 1) / N) * (Math.PI / 2);
          const c0x = ZX + sx * R * Math.cos(p0);
          const c1x = ZX + sx * R * Math.cos(p1);
          const y0 = yc + sy * R * Math.sin(p0);
          const y1 = yc + sy * R * Math.sin(p1);
          const ex = ZX + sx * innen;
          const col = k % 2 === 0 ? SANDSTEIN : shade(SANDSTEIN, 0.95);
          flaeche([c0x, y0, zv], [ex, y0, zv], [ex, y1, zv], [c1x, y1, zv], col, [0, 0, -1]);
          flaeche([c0x, y0, zh], [ex, y0, zh], [ex, y1, zh], [c1x, y1, zh], shade(col, 0.9), [0, 0, 1]);
          // Leibung: die Schnittfläche zum Blatt hin
          const pm = (p0 + p1) / 2;
          flaeche([c0x, y0, zv], [c1x, y1, zv], [c1x, y1, zh], [c0x, y0, zh], SANDSTEIN_D, [-sx * Math.cos(pm), -sy * Math.sin(pm), 0]);
        }
  }
  bau.box(ZX, top + 0.6, ZZ + 0.4, 2 * halb + 2.4, 1.2, 5.4, SANDSTEIN_D);
  // Satteldach (First quer zur Schauseite), Giebel in Sandstein
  {
    const xa = ZX - halb - 0.8;
    const xb = ZX + halb + 0.8;
    const ye = top + 1.2;
    const yr = ye + 12;
    const za = ZZ - 3.4;
    const zb = ZZ + 4.2;
    const zm = (za + zb) / 2;
    bau.quad([xa, ye, zb], [xb, ye, zb], [xb, yr, zm], [xa, yr, zm], SCHIEFER);
    bau.quad([xb, ye, za], [xa, ye, za], [xa, yr, zm], [xb, yr, zm], SCHIEFER_D);
    bau.tri([xb, ye, zb], [xb, ye, za], [xb, yr, zm], SANDSTEIN_D);
    bau.tri([xa, ye, za], [xa, ye, zb], [xa, yr, zm], SANDSTEIN_D);
    // Dachgauben mit Fenstern auf der Schauseite (zum Zifferblatt hin, −z)
    for (const gx of [-halb * 0.55, halb * 0.55]) {
      bau.box(ZX + gx, ye + 3.2, za + 1.6, 3.2, 3.2, 2.4, SANDSTEIN, 0, SCHIEFER_D);
      bau.quad([ZX + gx + 0.9, ye + 2.2, za + 0.35], [ZX + gx - 0.9, ye + 2.2, za + 0.35], [ZX + gx - 0.9, ye + 4.2, za + 0.35], [ZX + gx + 0.9, ye + 4.2, za + 0.35], FENSTER);
    }
    // Laterne auf dem First: achteckiger Aufsatz mit Säulchen, darüber der Helm
    const ly = yr - 1;
    put(saeule8, SANDSTEIN, ZX, ly + 0.6, zm, Math.PI / 8, [4.6, 1.2, 4.6]);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU;
      put(saeule8, SANDSTEIN, ZX + Math.sin(a) * 3.6, ly + 4.2, zm + Math.cos(a) * 3.6, 0, [0.45, 6, 0.45]);
    }
    put(saeule8, MESSING, ZX, ly + 7.6, zm, Math.PI / 8, [4.8, 1.0, 4.8]);
    put(kegel8, SCHIEFER, ZX, ly + 8.1 + 9, zm, Math.PI / 8, [4.6, 18, 4.6]);
    put(kugel, GOLD, ZX, ly + 26.8, zm, 0, [1.1, 1.1, 1.1]);
    put(saeule8, EICHE_D, ZX, ly + 29, zm, 0, [0.12, 4, 0.12]);
  }
  const fahneY = top + 1.2 + 12 - 1 + 30.2;
  const fahneZ = (ZZ - 3.4 + ZZ + 4.2) / 2;

  // --- Eckpfeiler, um den die Strecke biegt: achteckige Säule mit Kapitell und Kugel --------------------
  {
    const ex = 70;
    const ez = -80;
    const r = Math.max(1.5, Math.min(3.6, world.clearance(ex, ez) - 1.5));
    const y0 = ground(ex, ez) - 1;
    const h = 48 - y0;
    put(saeule8, SANDSTEIN_D, ex, y0 + 1.5, ez, Math.PI / 8, [r * 1.35, 3, r * 1.35]);
    put(saeule8, SANDSTEIN, ex, y0 + h / 2, ez, Math.PI / 8, [r, h, r]);
    for (let y = y0 + 10; y < y0 + h - 3; y += 10) put(saeule8, SANDSTEIN_D, ex, y, ez, Math.PI / 8, [r * 1.08, 0.7, r * 1.08]);
    put(saeule8, SANDSTEIN_D, ex, y0 + h + 0.6, ez, Math.PI / 8, [r * 1.4, 1.2, r * 1.4]);
    put(kugel, GOLD, ex, y0 + h + 2.4, ez, 0, [1.4, 1.4, 1.4]);
  }

  // --- Fachwerkhäuser -------------------------------------------------------------------------------
  const chimneys: { x: number; y: number; z: number }[] = [];
  const haus = (cx: number, cz: number, rot: number, w: number, d: number, floors: number): void => {
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    const P = (x: number, y: number, z: number): V3 => [cx + x * c + z * s, y, cz - x * s + z * c];
    /** Fachwerkbalken als Fläche auf der Traufseite z (Blick nach außen). */
    const balken = (x0: number, x1: number, y0: number, y1: number, z: number): void => {
      const zz = z + Math.sign(z) * 0.03;
      if (z > 0) bau.quad(P(x0, y0, zz), P(x1, y0, zz), P(x1, y1, zz), P(x0, y1, zz), EICHE_D);
      else bau.quad(P(x1, y0, zz), P(x0, y0, zz), P(x0, y1, zz), P(x1, y1, zz), EICHE_D);
    };
    let gmin = Infinity;
    let gmax = -Infinity;
    for (const [x, z] of [
      [-w / 2, -d / 2],
      [w / 2, -d / 2],
      [w / 2, d / 2],
      [-w / 2, d / 2],
    ]) {
      const p = P(x, 0, z);
      const g = ground(p[0], p[2]);
      gmin = Math.min(gmin, g);
      gmax = Math.max(gmax, g);
    }
    const putz = PUTZ[Math.floor(rnd() * PUTZ.length)];
    const dach = DACH[Math.floor(rnd() * DACH.length)];
    const fh = 3.2;
    const y0 = gmax + 0.4;
    const h = floors * fh;
    // Sockel aus Sandstein (gleicht den Hang aus), darauf der verputzte Bau
    bau.box(cx, (gmin - 1 + y0) / 2, cz, w + 0.4, y0 - gmin + 1, d + 0.4, SANDSTEIN_D, rot);
    bau.box(cx, y0 + h / 2, cz, w, h, d, putz, rot);
    // Fachwerk und Fenster auf beiden Traufseiten (±z)
    for (const side of [-1, 1]) {
      const z = side * (d / 2 + 0.06);
      const nWin = Math.max(1, Math.floor(w / 2.8));
      for (let f = 0; f < floors; f++) {
        const yb = y0 + f * fh;
        if (!lo) {
          // Schwelle und Ständer (flach auf dem Putz)
          balken(-w / 2, w / 2, yb, yb + 0.3, z);
          for (let k = 0; k <= nWin; k++) {
            const x = -w / 2 + 0.15 + (k * (w - 0.3)) / nWin;
            balken(x - 0.13, x + 0.13, yb, yb + fh, z);
          }
        }
        for (let k = 0; k < nWin; k++) {
          const xm = -w / 2 + ((k + 0.5) * w) / nWin;
          const x0 = xm - 0.55;
          const x1 = xm + 0.55;
          const ya = yb + 1.0;
          const yb2 = yb + 2.4;
          if (f === 0 && k === nWin >> 1 && side === 1) {
            // Haustür
            const a = P(xm + 0.7, yb + 0.02, z + side * 0.02);
            const b = P(xm - 0.7, yb + 0.02, z + side * 0.02);
            const cc = P(xm - 0.7, yb + 2.4, z + side * 0.02);
            const dd = P(xm + 0.7, yb + 2.4, z + side * 0.02);
            bau.quad(b, a, dd, cc, EICHE_D);
            continue;
          }
          const fr = side * 0.02;
          const A = P(x0 - 0.15, ya - 0.15, z + fr);
          const B = P(x1 + 0.15, ya - 0.15, z + fr);
          const C = P(x1 + 0.15, yb2 + 0.15, z + fr);
          const D = P(x0 - 0.15, yb2 + 0.15, z + fr);
          const a = P(x0, ya, z + fr * 2);
          const b = P(x1, ya, z + fr * 2);
          const cc = P(x1, yb2, z + fr * 2);
          const dd = P(x0, yb2, z + fr * 2);
          if (side === 1) {
            bau.quad(A, B, C, D, FENSTER_RAHMEN);
            bau.quad(a, b, cc, dd, FENSTER);
          } else {
            bau.quad(B, A, D, C, FENSTER_RAHMEN);
            bau.quad(b, a, dd, cc, FENSTER);
          }
        }
      }
      if (!lo) balken(-w / 2, w / 2, y0 + h - 0.3, y0 + h, z);
    }
    // Satteldach, First längs (x), mit Überstand; Giebeldreiecke im Putz
    const o = 0.6;
    const ye = y0 + h;
    const yr = ye + d * 0.62;
    bau.quad(P(-w / 2 - o, ye - 0.3, d / 2 + o), P(w / 2 + o, ye - 0.3, d / 2 + o), P(w / 2 + o, yr, 0), P(-w / 2 - o, yr, 0), dach);
    bau.quad(P(w / 2 + o, ye - 0.3, -d / 2 - o), P(-w / 2 - o, ye - 0.3, -d / 2 - o), P(-w / 2 - o, yr, 0), P(w / 2 + o, yr, 0), shade(dach, 0.82));
    bau.tri(P(w / 2, ye, d / 2), P(w / 2, ye, -d / 2), P(w / 2, yr - 0.4, 0), putz);
    bau.tri(P(-w / 2, ye, -d / 2), P(-w / 2, ye, d / 2), P(-w / 2, yr - 0.4, 0), putz);
    // Schornstein
    const kx = (rnd() - 0.5) * w * 0.6;
    const ch = P(kx, (ye + yr) / 2 + 1.6, d * 0.2);
    bau.box(ch[0], ch[1], ch[2], 0.9, yr - ye + 0.4, 0.9, SANDSTEIN_D, rot, rgb(0x3a3236));
    chimneys.push({ x: ch[0], y: ch[1] + (yr - ye + 0.4) / 2, z: ch[2] });
  };

  /** Richtung zur Stadtmitte (der Turm): Häuser stehen mit der Traufe zum Hügel. */
  const zurMitte = (x: number, z: number): number => Math.atan2(x - ZX, z - ZZ * 0.2);
  const nHaus = lo ? 30 : hi ? 70 : 55;
  for (let n = 0, tries = 0; n < nHaus && tries < 5000; tries++) {
    const a = rnd() * TAU;
    const d = 165 + rnd() * 170;
    const x = -20 + Math.sin(a) * d * 1.05;
    const z = 15 + Math.cos(a) * d * 1.1;
    const w = 6 + rnd() * 5;
    const dd = 5.5 + rnd() * 2.5;
    if (!frei(x, z, Math.max(w, dd) * 0.75)) continue;
    haus(x, z, zurMitte(x, z) + (rnd() - 0.5) * 0.5, w, dd, 1 + Math.floor(rnd() * 3));
    n++;
  }
  // dichter am Marktplatz und am Fuß des Hügels (Gassen)
  for (let n = 0, tries = 0; n < (lo ? 8 : 18) && tries < 3000; tries++) {
    const x = -150 + rnd() * 260;
    const z = 120 + rnd() * 110;
    const w = 6 + rnd() * 4;
    const dd = 5.5 + rnd() * 2;
    if (!frei(x, z, Math.max(w, dd) * 0.75)) continue;
    haus(x, z, Math.round((zurMitte(x, z) / Math.PI) * 2) * (Math.PI / 2), w, dd, 2 + Math.floor(rnd() * 2));
    n++;
  }

  // --- Marktstände an der Start- und Zielgeraden und ein Brunnen ------------------------------------
  const stand = (x: number, z: number, rot: number, col: RGB): void => {
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    const P = (lx: number, y: number, lz: number): V3 => [x + lx * c + lz * s, y, z - lx * s + lz * c];
    const y0 = ground(x, z);
    bau.box(x, y0 + 0.5, z, 3.6, 1.0, 1.8, rgb(0xa47548), rot, rgb(0xc8a070));
    for (const lx of [-1.7, 1.7]) for (const lz of [-0.8, 0.8]) bau.box(...P(lx, y0 + 1.4, lz), 0.14, 2.8, 0.14, EICHE_D, rot);
    // Plane in Streifen, vorn tiefer
    for (let k = 0; k < 6; k++) {
      const xa = -2 + (k * 4) / 6;
      const xb = -2 + ((k + 1) * 4) / 6;
      const cc = k % 2 === 0 ? col : WEISS;
      bau.quad(P(xa, y0 + 2.5, 1.3), P(xb, y0 + 2.5, 1.3), P(xb, y0 + 3.2, -1.1), P(xa, y0 + 3.2, -1.1), cc);
      bau.quad(P(xb, y0 + 2.5, 1.3), P(xa, y0 + 2.5, 1.3), P(xa, y0 + 3.2, -1.1), P(xb, y0 + 3.2, -1.1), shade(cc, 0.75));
    }
    // Ware: Uhren! (kleine Messingscheiben) und Obstkörbe
    for (let k = 0; k < 3; k++) put(korb, k === 1 ? MESSING : PLANE[(k + 2) % PLANE.length], ...P(-1.1 + k * 1.1, y0 + 1.25, 0.2), rot, [0.42, 0.3, 0.42]);
  };
  let nStand = 0;
  for (let k = 0; k < 16 && nStand < (lo ? 4 : 9); k++) {
    const x = -95 + k * 9;
    const z = 170 + 17 + (k % 2) * 2;
    if (world.clearance(x, z) < 5) continue;
    stand(x, z, Math.PI, PLANE[k % PLANE.length]);
    nStand++;
  }
  {
    let bx = -40;
    let bz = 202;
    for (let n = 0; n < 20 && world.clearance(bx, bz) < 9; n++) bz += 4;
    const y0 = ground(bx, bz);
    put(saeule8, SANDSTEIN_D, bx, y0 + 0.5, bz, Math.PI / 8, [5, 1.0, 5]);
    put(saeule8, WASSER, bx, y0 + 0.95, bz, Math.PI / 8, [4.5, 0.2, 4.5]);
    put(saeule8, SANDSTEIN, bx, y0 + 2.6, bz, 0, [0.6, 3.4, 0.6]);
    put(saeule8, SANDSTEIN_D, bx, y0 + 4.3, bz, Math.PI / 8, [1.8, 0.4, 1.8]);
    put(kugel, GOLD, bx, y0 + 5.1, bz, 0, [0.6, 0.6, 0.6]);
    // Brunnen auf dem Weg nach oben: ein Wasserstrahl aus jeder Seite (Andeutung, feste Bögen)
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU + Math.PI / 4;
      put(kugel, rgb(0xbfe4f2), bx + Math.sin(a) * 1.4, y0 + 2.9, bz + Math.cos(a) * 1.4, 0, [0.25, 0.25, 0.25]);
    }
  }

  // --- Bäume: Laubbäume und Zypressen -----------------------------------------------------------------
  const baum = (x: number, z: number, sc: number): void => {
    const y = ground(x, z) - 0.3;
    if (rnd() < 0.45) {
      put(saeule8, STAMM, x, y + 0.8 * sc, z, 0, [0.3 * sc, 1.6 * sc, 0.3 * sc]);
      put(kegel8, ZYPRESSE, x, y + 1.4 * sc + 3.2 * sc, z, rnd(), [1.3 * sc, 7.2 * sc, 1.3 * sc]);
      return;
    }
    put(saeule8, STAMM, x, y + 1.6 * sc, z, 0, [0.4 * sc, 3.2 * sc, 0.4 * sc]);
    const col = LAUB[Math.floor(rnd() * LAUB.length)];
    for (let k = 0; k < (hi ? 2 : 1); k++) {
      const r = (2.2 + rnd() * 1.2) * sc;
      put(kugel, k === 0 ? col : shade(col, 1.12), x + (k ? 0.9 : 0) * sc, y + 3.6 * sc + r * 0.5 + k * 0.9 * sc, z, rnd() * TAU, [r, r * 0.9, r]);
    }
  };
  const nBaum = lo ? 24 : hi ? 50 : 40;
  for (let n = 0, tries = 0; n < nBaum && tries < 4000; tries++) {
    const a = rnd() * TAU;
    const d = 150 + rnd() * 220;
    const x = -20 + Math.sin(a) * d;
    const z = 15 + Math.cos(a) * d * 1.1;
    const sc = 1 + rnd() * 0.8;
    if (!frei(x, z, 3 * sc)) continue;
    baum(x, z, sc);
    n++;
  }
  // ein paar Bäume am Hang zwischen den Wegen (nicht im Turm selbst)
  for (let n = 0, tries = 0; n < (lo ? 5 : 12) && tries < 2000; tries++) {
    const x = -160 + rnd() * 300;
    const z = 100 + rnd() * 120;
    const sc = 0.9 + rnd() * 0.5;
    if (!frei(x, z, 3 * sc)) continue;
    baum(x, z, sc);
    n++;
  }

  const bauMesh = new THREE.Mesh(bau.build(), toon);
  withOutline(bauMesh, 0.05);
  group.add(bauMesh);
  disposables.push(bauMesh.geometry);

  // --- Wetterfahne auf dem Turmhelm (dreht sich langsam im Wind) --------------------------------------
  const fb = new MeshBuilder();
  {
    // Pfeil mit Hahn: Schaft, Spitze, Fahne; dreht um die eigene Hochachse
    fb.box(0, 0, 0, 0.18, 0.18, 6, GOLD);
    fb.tri([0, 0.6, -3.6], [0, -0.6, -3.6], [0, 0, -4.6], GOLD);
    fb.tri([0, -0.6, -3.6], [0, 0.6, -3.6], [0, 0, -4.6], GOLD);
    for (const sx of [1, -1]) {
      const x = sx * 0.06;
      const pts: V3[] = [
        [x, 0.1, 1.2],
        [x, 0.1, 3.2],
        [x, 2.2, 3.0],
        [x, 2.6, 2.0],
        [x, 1.6, 1.2],
      ];
      for (let k = 1; k + 1 < pts.length; k++) {
        if (sx > 0) fb.tri(pts[0], pts[k], pts[k + 1], MESSING);
        else fb.tri(pts[0], pts[k + 1], pts[k], MESSING);
      }
    }
  }
  const fahne = new THREE.Mesh(fb.build(), toon);
  fahne.position.set(ZX, fahneY, fahneZ);
  group.add(fahne);
  disposables.push(fahne.geometry);

  // --- Tauben: kreisen um den Turmhelm (Instanzen) ----------------------------------------------------
  const NT = lo ? 6 : hi ? 18 : 12;
  const taubeGeo = new THREE.BufferGeometry();
  // Flügel als flaches V (Spannweite 1,4 m), der Rumpf als schmales Dreieck
  taubeGeo.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array([-0.7, 0.18, 0.1, 0, 0, 0.25, 0, 0, -0.2, 0.7, 0.18, 0.1, 0, 0, -0.2, 0, 0, 0.25, 0, 0.02, 0.45, -0.1, 0, -0.35, 0.1, 0, -0.35]), 3),
  );
  taubeGeo.computeVertexNormals();
  const taubeMat = new THREE.MeshBasicMaterial({ color: 0x6a6670, side: THREE.DoubleSide });
  const tauben = new THREE.InstancedMesh(taubeGeo, taubeMat, NT);
  tauben.frustumCulled = false;
  group.add(tauben);
  disposables.push(taubeGeo, taubeMat, tauben);
  const bahnen = Array.from({ length: NT }, (_, i) => ({
    r: 14 + rnd() * 22,
    y: fahneY - 26 + rnd() * 22,
    w: (0.35 + rnd() * 0.25) * (i % 3 === 0 ? -1 : 1),
    p: rnd() * TAU,
    flap: 7 + rnd() * 3,
  }));

  // Schornsteine, die rauchen: die der Strecke nächsten
  const rauch = lo ? [] : chimneys.sort((a, b) => world.clearance(a.x, a.z) - world.clearance(b.x, b.z)).slice(0, hi ? 8 : 5);
  let rauchAcc = 0;

  const v = new THREE.Vector3();
  const sc = new THREE.Vector3();
  const rq = new THREE.Quaternion();
  const re = new THREE.Euler(0, 0, 0, 'YXZ');
  return {
    group,
    update(time: number, dt: number, _cam: THREE.Vector3, fx: FxSink) {
      // Wetterfahne: pendelt um die Westwind-Richtung
      fahne.rotation.y = 0.9 + Math.sin(time * 0.23) * 0.5 + Math.sin(time * 1.3) * 0.08;
      // Tauben: Kreise um den Helm, leicht auf und ab, mit Flügelschlag
      bahnen.forEach((b, i) => {
        const a = b.p + time * b.w;
        v.set(ZX + Math.sin(a) * b.r, b.y + Math.sin(time * 0.7 + i) * 2, fahneZ + Math.cos(a) * b.r);
        re.set(0, a + (b.w > 0 ? Math.PI / 2 : -Math.PI / 2), (b.w > 0 ? -1 : 1) * 0.35);
        rq.setFromEuler(re);
        const f = Math.sin(time * b.flap + i);
        sc.set(1, f > 0 ? 1 : -0.6, 1);
        m4.compose(v, rq, sc);
        tauben.setMatrixAt(i, m4);
      });
      tauben.instanceMatrix.needsUpdate = true;
      // Rauch aus den Schornsteinen
      rauchAcc += dt * rauch.length * 1.6;
      while (rauchAcc >= 1 && rauch.length > 0) {
        rauchAcc -= 1;
        const c = rauch[Math.floor(Math.random() * rauch.length)];
        fx.puff(c.x, c.y + 0.4, c.z, 0.6 + Math.random() * 0.4, 1.4, 0.3, 2.6, 0.7, Math.random() < 0.5 ? 0xe9e2da : 0xcfc6c0, 1.6, -0.1);
      }
    },
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}
