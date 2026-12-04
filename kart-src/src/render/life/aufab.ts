// Kulisse von Auf und ab: Buckelland an einem Hochsommernachmittag.
//
// Ein Flickenteppich aus goldenen Stoppelfeldern, sattgrünen Weiden und frisch gepflügtem Acker legt sich über die
// Buckel, dazwischen Hecken an den Feldrainen, einzelne alte Eichen und kleine Wäldchen auf den Kuppen. Auf den
// Stoppeln liegen Rundballen, auf den Weiden stehen schwarz-weiße Kühe. Ein Hof mit Scheune und Silo liegt im Norden.
// Auf dem Hügelkranz drehen sich Windräder, darüber treiben Heißluftballone. Im Osten der Schacht: ein Holzzaun um die
// Kante, Warnschilder, Felsbrocken, und an seinem Rand ein altes Fördergerüst, dessen Seilscheibe sich dreht.
//
// Zeichentechnik (siehe tests/unit/shaderregeln.test.ts): keine eigenen Shader, keine Texturen – Netze mit Eckenfarben,
// bewegte Netze. Reine Kulisse: nichts steht näher als 3 m an einer Fahrbahnkante, nichts hängt über einer Fahrbahn.
// Alles mit festem Zufall.

import * as THREE from 'three';
import { EDGE_GAP } from '../../game/track';
import { MeshBuilder, noise, seeded, shade, type RGB, type V3 } from '../build';
import type { Life } from '../life';
import { stab } from '../mechanics/aufab';
import { rgb, toonMaterial, withOutline } from '../toon';
import type { World } from '../world';
import { SCHACHT } from './aufabLand';

const TAU = Math.PI * 2;
const WAND = rgb(0xf3ece0);
const DACH = rgb(0xa8402c);
const FENSTER = rgb(0x2c3442);
const HOLZ = rgb(0x9a6a3e);
const HOLZ_D = rgb(0x5e3f26);
const STAMM = rgb(0x5a4030);
const LAUB = [rgb(0x4f8a34), rgb(0x5f9c3c), rgb(0x3f7a2e), rgb(0x6aa842)];
const HECKE = [rgb(0x3f7430), rgb(0x4a8236), rgb(0x386a2c)];
const STOPPEL = [rgb(0xe6c25a), rgb(0xd9b24c)];
const WEIDE = [rgb(0x78b83e), rgb(0x6aaa38)];
const ACKER = [rgb(0x8a6040), rgb(0x765236)];
const MAIS = [rgb(0x5a9a30), rgb(0x4e8a2a)];
const FELS = [rgb(0x9a958a), rgb(0x857f74), rgb(0xaaa498)];
const STAHL = rgb(0x5a6660);
const STAHL_D = rgb(0x3a423e);
const GELB = rgb(0xf2c230);
const SCHWARZ = rgb(0x22252a);
const WEISS = rgb(0xf4f4f0);

export function buildAufabLife(world: World): Life {
  const t = world.track;
  const lo = world.detail === 0;
  const hi = world.detail === 2;
  const group = new THREE.Group();
  group.name = 'Auf und ab Kulisse';
  const disposables: { dispose(): void }[] = [];
  const rnd = seeded(3434);
  const fest = new MeshBuilder();
  const boden = (x: number, z: number): number => world.groundY(x, z);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const v = new THREE.Vector3();
  const sc = new THREE.Vector3();
  const Y = new THREE.Vector3(0, 1, 0);

  // Abstand zur nächsten Fahrbahnkante – ohne die Lücke hinter der Kanone (darunter ist keine Fahrbahn).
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
  const schacht = (x: number, z: number): number => Math.hypot(x - SCHACHT.x, z - SCHACHT.z);
  const suche = (x0: number, z0: number, r: number): [number, number] | null => {
    for (let k = 0; k < 120; k++) {
      const a = k * 2.4;
      const d = k * 1.5;
      const x = x0 + Math.cos(a) * d;
      const z = z0 + Math.sin(a) * d;
      if (frei(x, z) >= r && schacht(x, z) > 52) return [x, z];
    }
    return null;
  };
  /** Belegte Kreise (Hof, Fördergerüst): dort keine Felder, Bäume, Tiere. */
  const belegt: [number, number, number][] = [];
  const istBelegt = (x: number, z: number, pad: number): boolean => belegt.some(([bx, bz, r]) => Math.hypot(x - bx, z - bz) < r + pad);

  // --- Hof: Wohnhaus, Scheune, Silo -----------------------------------------------------------------------------------
  const haus = (x: number, z: number, rot: number, w: number, d: number, h: number, wand: RGB, dach: RGB): void => {
    const y0 = boden(x, z) - 0.8;
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    const p = (lx: number, ly: number, lz: number): V3 => [x + lx * c + lz * s, y0 + ly, z - lx * s + lz * c];
    fest.box(x, y0 + (h + 0.8) / 2, z, w, h + 0.8, d, wand, rot);
    const yr = h + 0.8 + d * 0.55;
    const ye = h + 0.8;
    const hw = w / 2 + 0.6;
    const hd = d / 2 + 0.6;
    fest.quad(p(-hw, ye - 0.3, hd), p(hw, ye - 0.3, hd), p(hw, yr, 0), p(-hw, yr, 0), dach);
    fest.quad(p(hw, ye - 0.3, -hd), p(-hw, ye - 0.3, -hd), p(-hw, yr, 0), p(hw, yr, 0), shade(dach, 0.82));
    fest.tri(p(w / 2, ye, d / 2), p(w / 2, ye, -d / 2), p(w / 2, yr - 0.3, 0), shade(wand, 0.92));
    fest.tri(p(-w / 2, ye, -d / 2), p(-w / 2, ye, d / 2), p(-w / 2, yr - 0.3, 0), shade(wand, 0.92));
    const n = Math.max(2, Math.floor(w / 3));
    for (const side of [1, -1]) {
      for (let k = 0; k < n; k++) {
        const lx = -w / 2 + (w * (k + 0.5)) / n;
        const fy = h * 0.55 + 0.8;
        const a = p(lx - 0.55, fy - 0.65, side * (d / 2 + 0.06));
        const b = p(lx + 0.55, fy - 0.65, side * (d / 2 + 0.06));
        const cc = p(lx + 0.55, fy + 0.65, side * (d / 2 + 0.06));
        const dd = p(lx - 0.55, fy + 0.65, side * (d / 2 + 0.06));
        if (side === 1) fest.quad(a, b, cc, dd, FENSTER);
        else fest.quad(b, a, dd, cc, FENSTER);
      }
    }
    belegt.push([x, z, Math.max(w, d) / 2 + 2]);
  };
  {
    const hof = suche(-28, 34, 16);
    if (hof) {
      const [x, z] = hof;
      haus(x, z, -0.3, 12, 8, 5, WAND, DACH);
      const sx = x + 15;
      const sz = z + 8;
      if (frei(sx, sz) > 10) {
        haus(sx, sz, -0.3 + Math.PI / 2, 17, 11, 6, rgb(0x9c4a2a), rgb(0x5a4a40));
        // Scheunentor
        const y = boden(sx, sz);
        const rot = -0.3 + Math.PI / 2;
        fest.box(sx + Math.sin(rot) * 5.6, y + 2.2, sz + Math.cos(rot) * 5.6, 5, 4.4, 0.2, HOLZ_D, rot);
      }
      // Silo: hoher Zylinder mit Kuppel
      const ox = x - 10;
      const oz = z + 9;
      if (frei(ox, oz) > 6) {
        const y = boden(ox, oz) - 0.5;
        const zyl = new THREE.CylinderGeometry(2.6, 2.6, 14, 14);
        const kup = new THREE.SphereGeometry(2.7, 14, 6, 0, TAU, 0, Math.PI / 2);
        m.compose(v.set(ox, y + 7, oz), q.identity(), sc.set(1, 1, 1));
        fest.add(zyl, rgb(0xd8dcd8), m);
        m.compose(v.set(ox, y + 14, oz), q.identity(), sc.set(1, 1, 1));
        fest.add(kup, rgb(0x8a9490), m);
        zyl.dispose();
        kup.dispose();
        belegt.push([ox, oz, 4]);
      }
    }
  }

  // --- Fördergerüst am Schachtrand: Stahlbock, Seilscheibe (dreht sich), Maschinenhaus ------------------------------------
  let scheibe: THREE.Mesh | null = null;
  {
    // Am Südwestrand des Schachts; das Gerüst steht über der Kante und schaut hinein.
    let pos: [number, number] | null = null;
    for (let k = 0; k < 40 && !pos; k++) {
      const a = Math.PI * 1.1 + k * 0.07 * (k % 2 ? 1 : -1) * Math.ceil(k / 2);
      const x = SCHACHT.x + Math.cos(a) * 50;
      const z = SCHACHT.z + Math.sin(a) * 50;
      if (frei(x, z) > 9) pos = [x, z];
    }
    if (pos) {
      const [x, z] = pos;
      const y0 = boden(x, z);
      // Richtung zur Schachtmitte
      const dx = (SCHACHT.x - x) / schacht(x, z);
      const dz = (SCHACHT.z - z) / schacht(x, z);
      const px = -dz;
      const pz = dx;
      const H = 22;
      const P = (a: number, b: number, y: number): V3 => [x + dx * a + px * b, y0 + y, z + dz * a + pz * b];
      // Vier Beine, nach oben zusammenlaufend, Querriegel in drei Höhen, Strebe schräg zum Schacht hin
      const beine: [number, number][] = [
        [-3, -3],
        [-3, 3],
        [3, -3],
        [3, 3],
      ];
      for (const [a, b] of beine) stab(fest, P(a, b, -1), P(a * 0.35, b * 0.35, H), 0.32, STAHL);
      for (const yy of [6, 12, 18]) {
        const f = 1 - (yy / H) * 0.65;
        for (let k = 0; k < 4; k++) {
          const [a0, b0] = beine[[0, 1, 3, 2][k]];
          const [a1, b1] = beine[[0, 1, 3, 2][(k + 1) % 4]];
          stab(fest, P(a0 * f, b0 * f, yy), P(a1 * f, b1 * f, yy), 0.18, STAHL_D, 4);
        }
      }
      stab(fest, P(-9, -2.4, -0.5), P(-0.5, -1.2, H - 2), 0.36, STAHL);
      stab(fest, P(-9, 2.4, -0.5), P(-0.5, 1.2, H - 2), 0.36, STAHL);
      // Bühne oben
      fest.box(x, y0 + H + 0.2, z, 4, 0.4, 4, STAHL_D);
      // Maschinenhaus hinter dem Gerüst (vom Schacht weg)
      const mx = x - dx * 16;
      const mz = z - dz * 16;
      if (frei(mx, mz) > 7) haus(mx, mz, Math.atan2(dx, dz) + Math.PI / 2, 10, 7, 4.6, rgb(0xb8644a), rgb(0x4a4440));
      // Seilscheibe: Speichenrad, um die Achse quer zur Blickrichtung drehbar
      const rb = new MeshBuilder();
      const n = 18;
      const R = 2.6;
      for (let k = 0; k < n; k++) {
        const a0 = (k / n) * TAU;
        const a1 = ((k + 1) / n) * TAU;
        const r = (a: number, rr: number, zz: number): V3 => [Math.cos(a) * rr, Math.sin(a) * rr, zz];
        for (const zz of [-0.25, 0.25]) {
          rb.quad(r(a0, R, zz), r(a1, R, zz), r(a1, R - 0.35, zz), r(a0, R - 0.35, zz), k % 2 ? GELB : shade(GELB, 0.85));
          rb.quad(r(a1, R, zz), r(a0, R, zz), r(a0, R - 0.35, zz), r(a1, R - 0.35, zz), shade(GELB, 0.7));
        }
        rb.quad(r(a0, R, -0.25), r(a1, R, -0.25), r(a1, R, 0.25), r(a0, R, 0.25), shade(GELB, 0.75));
      }
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU;
        stab(rb, [0, 0, 0], [Math.cos(a) * (R - 0.3), Math.sin(a) * (R - 0.3), 0], 0.1, SCHWARZ, 4);
      }
      stab(rb, [0, 0, -0.5], [0, 0, 0.5], 0.35, SCHWARZ, 8);
      const geo = rb.build();
      const mat = toonMaterial({ vertexColors: true, side: THREE.DoubleSide });
      disposables.push(geo, mat);
      scheibe = new THREE.Mesh(geo, mat);
      const top = P(0.3, 0, H + 2.9);
      scheibe.position.set(top[0], top[1], top[2]);
      // Achse quer (entlang p): Rad steht in der Ebene aus Schachtrichtung und Höhe
      scheibe.rotation.order = 'YXZ';
      scheibe.rotation.y = Math.atan2(px, pz);
      if (hi) withOutline(scheibe, 0.05);
      group.add(scheibe);
      belegt.push([x, z, 9]);
    }
  }

  // --- Am Schacht: Holzzaun um die Kante, Warnschilder, Felsbrocken -------------------------------------------------------
  {
    const RZ = 47;
    const n = Math.round((TAU * RZ) / 3);
    const pfosten: (V3 | null)[] = [];
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU;
      const x = SCHACHT.x + Math.cos(a) * RZ;
      const z = SCHACHT.z + Math.sin(a) * RZ;
      if (frei(x, z) < 3.5 || istBelegt(x, z, 0)) {
        pfosten.push(null);
        continue;
      }
      const y = boden(x, z);
      fest.box(x, y + 0.6, z, 0.24, 1.6, 0.24, HOLZ_D, -a);
      pfosten.push([x, y, z]);
    }
    for (let k = 0; k < n; k++) {
      const a = pfosten[k];
      const b = pfosten[(k + 1) % n];
      if (!a || !b) continue;
      for (const hh of [0.55, 1.15]) stab(fest, [a[0], a[1] + hh, a[2]], [b[0], b[1] + hh, b[2]], 0.07, HOLZ, 4);
    }
    // Warnschilder: gelbes Dreieck mit schwarzem Rand und Ausrufezeichen, nach außen gewandt
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU + 0.2;
      const x = SCHACHT.x + Math.cos(a) * (RZ + 1.2);
      const z = SCHACHT.z + Math.sin(a) * (RZ + 1.2);
      if (frei(x, z) < 4) continue;
      const y = boden(x, z);
      const ox = Math.cos(a);
      const oz = Math.sin(a);
      const ux = -oz;
      const uz = ox;
      fest.box(x, y + 1.1, z, 0.14, 2.2, 0.14, rgb(0x9aa0a4));
      const S = (u: number, h: number, off: number): V3 => [x + ux * u + ox * off, y + h, z + uz * u + oz * off];
      for (const side of [1, -1]) {
        const off = side * 0.1;
        const tri = (u0: number, h0: number, u1: number, h1: number, u2: number, h2: number, col: RGB): void => {
          if (side === 1) fest.tri(S(u0, h0, off), S(u1, h1, off), S(u2, h2, off), col);
          else fest.tri(S(u1, h1, off), S(u0, h0, off), S(u2, h2, off), col);
        };
        tri(-0.85, 2.0, 0.85, 2.0, 0, 3.45, SCHWARZ);
        tri(-0.62, 2.13, 0.62, 2.13, 0, 3.18, GELB);
        const off2 = side * 0.13;
        const ex = (u0: number, h0: number, u1: number, h1: number): void => {
          if (side === 1) fest.quad(S(u0, h0, off2), S(u1, h0, off2), S(u1, h1, off2), S(u0, h1, off2), SCHWARZ);
          else fest.quad(S(u1, h0, off2), S(u0, h0, off2), S(u0, h1, off2), S(u1, h1, off2), SCHWARZ);
        };
        ex(-0.06, 2.5, 0.06, 2.95);
        ex(-0.06, 2.25, 0.06, 2.37);
      }
    }
    // Felsbrocken an der Schachtwand und auf dem Grund
    const ico = new THREE.DodecahedronGeometry(1, 0);
    for (let k = 0, tries = 0; k < (lo ? 26 : 60) && tries < 600; tries++) {
      const a = rnd() * TAU;
      const r = rnd() < 0.3 ? rnd() * 9 : 24 + rnd() * 24;
      const x = SCHACHT.x + Math.cos(a) * r;
      const z = SCHACHT.z + Math.sin(a) * r;
      if (frei(x, z) < 3 || istBelegt(x, z, 1)) continue;
      const y = boden(x, z);
      const s = 0.8 + rnd() * 2.2;
      q.setFromEuler(new THREE.Euler(rnd() * 0.6, rnd() * 6, rnd() * 0.6));
      m.compose(v.set(x, y + s * 0.3, z), q, sc.set(s * 1.3, s, s * 1.1));
      fest.add(ico, FELS[k % FELS.length], m);
      k++;
    }
    ico.dispose();
  }

  // --- Felder als Flickenteppich, Hecken an den Rainen ------------------------------------------------------------------
  const weiden: [number, number][] = [];
  const stoppeln: [number, number][] = [];
  const hecken: [number, number][] = [];
  {
    const flach = new MeshBuilder();
    const C = 7;
    const BX = 49;
    const BZ = 42;
    const sorteVon = (gx: number, gz: number): number => noise(Math.floor((gx + 1001) / BX) * 0.71 + 3.3, Math.floor((gz + 1001) / BZ) * 0.53 + 1.1);
    for (let gx = -330; gx < 330; gx += C) {
      for (let gz = -320; gz < 230; gz += C) {
        const cx = gx + C / 2;
        const cz = gz + C / 2;
        const sorte = sorteVon(gx, gz);
        if (sorte < 0.3) continue;
        const f = frei(cx, cz);
        if (f < 4.5 || schacht(cx, cz) < 52 || istBelegt(cx, cz, 4)) continue;
        const y00 = boden(gx, gz);
        const y10 = boden(gx + C, gz);
        const y11 = boden(gx + C, gz + C);
        const y01 = boden(gx, gz + C);
        const ys = [y00, y10, y11, y01];
        if (Math.max(...ys) - Math.min(...ys) > 2.6 || Math.max(...ys) > 30) continue;
        const pal = sorte > 0.66 ? MAIS : sorte > 0.53 ? STOPPEL : sorte > 0.42 ? WEIDE : ACKER;
        // Reihen: abwechselnd hell und dunkel quer über das Feld (die Weide gleichmäßig, nur leicht fleckig)
        const col = pal === WEIDE ? pal[noise(cx * 0.08, cz * 0.08) > 0.5 ? 0 : 1] : pal[Math.floor((gx + 1001) / C) % 2];
        const e = 0.16;
        flach.quad([gx, y00 + e, gz], [gx, y01 + e, gz + C], [gx + C, y11 + e, gz + C], [gx + C, y10 + e, gz], col);
        if (pal === WEIDE && f > 8) weiden.push([cx, cz]);
        if (pal === STOPPEL && f > 7) stoppeln.push([cx, cz]);
        // Rain am Westrand bzw. Nordrand eines Feldblocks: Hecke, wo das Nachbarfeld eine andere Sorte hat
        if (Math.floor((gx + 1001) / BX) !== Math.floor((gx - C + 1001) / BX) && Math.abs(sorteVon(gx - C, gz) - sorte) > 0.06) hecken.push([gx, cz]);
        if (Math.floor((gz + 1001) / BZ) !== Math.floor((gz - C + 1001) / BZ) && Math.abs(sorteVon(gx, gz - C) - sorte) > 0.06) hecken.push([cx, gz]);
      }
    }
    const geo = flach.build();
    const mat = toonMaterial({ vertexColors: true });
    mat.polygonOffset = true;
    mat.polygonOffsetFactor = -1;
    mat.polygonOffsetUnits = -2;
    group.add(new THREE.Mesh(geo, mat));
    disposables.push(geo, mat);
  }
  {
    const busch = new THREE.IcosahedronGeometry(1, 0);
    for (const [hx, hz] of hecken) {
      if (lo && rnd() < 0.5) continue;
      // drei Büsche auf 7 m, leicht versetzt
      for (let k = 0; k < 3; k++) {
        const x = hx + (rnd() - 0.5) * 2.2;
        const z = hz + (rnd() - 0.5) * 2.2;
        if (frei(x, z) < 3.5) continue;
        const s = 1.3 + rnd() * 0.9;
        q.setFromAxisAngle(Y, rnd() * 6);
        m.compose(v.set(x, boden(x, z) + s * 0.6, z), q, sc.set(s * 1.2, s, s * 1.2));
        fest.add(busch, HECKE[Math.floor(rnd() * HECKE.length)], m);
      }
    }
    busch.dispose();
  }

  // --- Bäume: einzelne Eichen auf den Weiden, Wäldchen auf den Kuppen ----------------------------------------------------
  {
    const ball = new THREE.IcosahedronGeometry(1, 1);
    const trunk = new THREE.CylinderGeometry(0.3, 0.45, 1, 6);
    const baum = (x: number, z: number, s: number, gross: boolean): void => {
      const y = boden(x, z);
      q.setFromAxisAngle(Y, rnd() * 6);
      const col = LAUB[Math.floor(rnd() * LAUB.length)];
      m.compose(v.set(x, y + 1.4 * s, z), q, sc.set(s, 2.8 * s, s));
      fest.add(trunk, STAMM, m);
      const r = gross ? 4.6 : 3.2;
      m.compose(v.set(x, y + (gross ? 6.2 : 4.8) * s, z), q, sc.set(r * s, r * 0.78 * s, r * s));
      fest.add(ball, col, m);
      m.compose(v.set(x + 1.6 * s, y + (gross ? 7.6 : 5.8) * s, z + 0.8 * s), q, sc.set(r * 0.6 * s, r * 0.55 * s, r * 0.6 * s));
      fest.add(ball, shade(col, 1.1), m);
      if (gross) {
        m.compose(v.set(x - 1.8 * s, y + 6.8 * s, z - 1 * s), q, sc.set(r * 0.55 * s, r * 0.5 * s, r * 0.55 * s));
        fest.add(ball, shade(col, 0.92), m);
      }
    };
    // Solitäreichen mitten auf den Weiden
    const eichen = lo ? 8 : 18;
    for (let k = 0, tries = 0; k < eichen && tries < 400 && weiden.length > 0; tries++) {
      const [x, z] = weiden[Math.floor(rnd() * weiden.length)];
      if (frei(x, z) < 9 || istBelegt(x, z, 6)) continue;
      baum(x, z, 1 + rnd() * 0.3, true);
      belegt.push([x, z, 5]);
      k++;
    }
    // Wäldchen: dort, wo ein langsames Rauschen hoch ist (eher auf den Kuppen außen)
    const want = lo ? 110 : hi ? 340 : 220;
    for (let k = 0, tries = 0; k < want && tries < want * 16; tries++) {
      const x = -420 + rnd() * 840;
      const z = -380 + rnd() * 660;
      if (noise(x * 0.012 + 5.5, z * 0.012 + 2.1) < 0.58) continue;
      if (frei(x, z) < 4 || schacht(x, z) < 50 || istBelegt(x, z, 3)) continue;
      baum(x, z, 0.8 + rnd() * 0.45, false);
      k++;
    }
    ball.dispose();
    trunk.dispose();
  }

  // --- Rundballen auf den Stoppeln, Kühe auf den Weiden ---------------------------------------------------------------
  {
    const rolle = new THREE.CylinderGeometry(0.85, 0.85, 1.3, 12);
    for (let k = 0, tries = 0; k < (lo ? 14 : 36) && tries < 300 && stoppeln.length > 0; tries++) {
      const [x0, z0] = stoppeln[Math.floor(rnd() * stoppeln.length)];
      const x = x0 + (rnd() - 0.5) * 5;
      const z = z0 + (rnd() - 0.5) * 5;
      if (frei(x, z) < 4 || istBelegt(x, z, 1)) continue;
      q.setFromEuler(new THREE.Euler(0, rnd() * 6, Math.PI / 2));
      m.compose(v.set(x, boden(x, z) + 0.8, z), q, sc.set(1, 1, 1));
      fest.add(rolle, k % 5 === 4 ? WEISS : rgb(k % 2 ? 0xe2c45c : 0xd4b04a), m);
      k++;
    }
    rolle.dispose();
    const rumpf = new THREE.BoxGeometry(1, 1, 1);
    for (let k = 0, tries = 0; k < (lo ? 8 : 22) && tries < 300 && weiden.length > 0; tries++) {
      const [x0, z0] = weiden[Math.floor(rnd() * weiden.length)];
      const x = x0 + (rnd() - 0.5) * 5;
      const z = z0 + (rnd() - 0.5) * 5;
      if (frei(x, z) < 5 || istBelegt(x, z, 1)) continue;
      const y = boden(x, z);
      const yaw = rnd() * TAU;
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      const L = (a: number, h: number, b: number): THREE.Vector3 => v.set(x + a * c + b * s, y + h, z - a * s + b * c);
      q.setFromAxisAngle(Y, yaw);
      // Rumpf weiß, schwarze Flecken als zweiter, etwas kleinerer Quader versetzt; Kopf, vier Beine
      m.compose(L(0, 1.25, 0), q, sc.set(2.1, 1.0, 0.95));
      fest.add(rumpf, WEISS, m);
      m.compose(L(0.35 * (k % 2 ? 1 : -1), 1.32, 0.04), q, sc.set(0.9, 0.9, 0.97));
      fest.add(rumpf, SCHWARZ, m);
      m.compose(L(1.25, 1.55, 0), q, sc.set(0.7, 0.62, 0.6));
      fest.add(rumpf, k % 3 ? SCHWARZ : WEISS, m);
      m.compose(L(1.62, 1.42, 0), q, sc.set(0.12, 0.36, 0.44));
      fest.add(rumpf, rgb(0xe8a8a0), m);
      for (const [a, b] of [
        [0.75, 0.3],
        [0.75, -0.3],
        [-0.75, 0.3],
        [-0.75, -0.3],
      ]) {
        m.compose(L(a, 0.4, b), q, sc.set(0.2, 0.8, 0.2));
        fest.add(rumpf, WEISS, m);
      }
      k++;
    }
    rumpf.dispose();
  }

  // --- Windräder auf dem Hügelkranz ------------------------------------------------------------------------------------
  const rotoren: { mesh: THREE.Mesh; w: number; p: number }[] = [];
  {
    const rb = new MeshBuilder();
    // drei Flügel in der x-y-Ebene, Drehachse z; schlank und spitz zulaufend
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * TAU;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const P = (r: number, w: number, z: number): V3 => [c * r - s * w, s * r + c * w, z];
      rb.quad(P(1, -0.7, 0.1), P(21, -0.15, 0.1), P(21, 0.25, 0.1), P(1, 0.9, 0.1), WEISS);
      rb.quad(P(21, -0.15, -0.1), P(1, -0.7, -0.1), P(1, 0.9, -0.1), P(21, 0.25, -0.1), shade(WEISS, 0.86));
      // rote Spitze
      rb.quad(P(18.5, -0.22, 0.12), P(21, -0.15, 0.12), P(21, 0.25, 0.12), P(18.5, 0.36, 0.12), rgb(0xd8402c));
    }
    stab(rb, [0, 0, -1.6], [0, 0, 1.2], 1.1, WEISS, 10);
    const rotorGeo = rb.build();
    const rotorMat = toonMaterial({ vertexColors: true, side: THREE.DoubleSide });
    disposables.push(rotorGeo, rotorMat);
    const turm = new THREE.CylinderGeometry(1.0, 2.0, 52, 12);
    const plaetze: [number, number][] = [
      [-330, -250],
      [-250, -330],
      [-60, -380],
      [120, -360],
      [300, -260],
      [380, -60],
      [-400, 40],
      [-260, 230],
    ];
    const yaw = -0.6; // der Wind kommt aus Westsüdwest: alle schauen in dieselbe Richtung
    for (let k = 0; k < plaetze.length; k++) {
      if (lo && k % 2) continue;
      const [x, z] = plaetze[k];
      const y = boden(x, z) - 1;
      m.compose(v.set(x, y + 26, z), q.identity(), sc.set(1, 1, 1));
      fest.add(turm, WEISS, m);
      // Gondel
      const gx = Math.sin(yaw);
      const gz = Math.cos(yaw);
      fest.box(x - gx * 1, y + 53, z - gz * 1, 2.4, 2.6, 6.5, shade(WEISS, 0.95), yaw);
      const mesh = new THREE.Mesh(rotorGeo, rotorMat);
      mesh.position.set(x + gx * 3, y + 53, z + gz * 3);
      mesh.rotation.order = 'YXZ';
      mesh.rotation.y = yaw;
      if (hi) withOutline(mesh, 0.06);
      group.add(mesh);
      rotoren.push({ mesh, w: 0.7 + (k % 3) * 0.08, p: k * 0.9 });
    }
    turm.dispose();
  }

  // --- Heißluftballone ----------------------------------------------------------------------------------------------
  const ballone: { obj: THREE.Mesh; cx: number; cz: number; r: number; y: number; w: number; p: number }[] = [];
  {
    const farben: [number, number, number][] = [
      [0xe2402c, 0xf6d23a, 0x2a4ab8],
      [0x2a9ad8, 0xf4f0e6, 0xe2402c],
      [0x5ab84a, 0xf6d23a, 0x7a3aa8],
      [0xf08a2a, 0xf4f0e6, 0xd83a6a],
    ];
    const n = lo ? 2 : 4;
    for (let b = 0; b < n; b++) {
      const [c1, c2, c3] = farben[b].map((h) => rgb(h));
      const mb = new MeshBuilder();
      const G = 16;
      // Hülle: Tropfen, Bahnen abwechselnd zweifarbig, ein Band in der dritten Farbe
      const prof: [number, number][] = [
        [0, 0],
        [1.4, 0.2],
        [2.6, 1.2],
        [4.4, 3.4],
        [6.0, 6.2],
        [6.8, 9.2],
        [6.9, 11.6],
        [6.2, 14.2],
        [4.6, 16.4],
        [2.4, 17.7],
        [0, 18.1],
      ];
      for (let i = 0; i + 1 < prof.length; i++) {
        const [r0, y0] = prof[i];
        const [r1, y1] = prof[i + 1];
        for (let k = 0; k < G; k++) {
          const a0 = (k / G) * TAU;
          const a1 = ((k + 1) / G) * TAU;
          const col = i === 5 ? c3 : k % 2 ? c1 : c2;
          const A: V3 = [Math.cos(a0) * r0, y0 + 4, Math.sin(a0) * r0];
          const B: V3 = [Math.cos(a1) * r0, y0 + 4, Math.sin(a1) * r0];
          const Cc: V3 = [Math.cos(a1) * r1, y1 + 4, Math.sin(a1) * r1];
          const D: V3 = [Math.cos(a0) * r1, y1 + 4, Math.sin(a0) * r1];
          mb.quad(A, D, Cc, B, col);
        }
      }
      // Korb und Seile
      mb.box(0, 0.55, 0, 1.4, 1.1, 1.4, HOLZ, 0, HOLZ_D);
      for (const [a, c] of [
        [0.6, 0.6],
        [-0.6, 0.6],
        [0.6, -0.6],
        [-0.6, -0.6],
      ]) stab(mb, [a, 1.1, c], [a * 2.2, 4.3, c * 2.2], 0.04, HOLZ_D, 3);
      const geo = mb.build();
      const mat = toonMaterial({ vertexColors: true });
      disposables.push(geo, mat);
      const mesh = new THREE.Mesh(geo, mat);
      if (hi) withOutline(mesh, 0.05);
      group.add(mesh);
      const a = (b / n) * TAU + 0.6;
      ballone.push({ obj: mesh, cx: Math.cos(a) * 160, cz: -40 + Math.sin(a) * 130, r: 70 + b * 25, y: 70 + b * 16, w: 0.012 + b * 0.003, p: a });
    }
  }
  const setBallone = (time: number): void => {
    for (const b of ballone) {
      const a = b.p + time * b.w;
      b.obj.position.set(b.cx + Math.cos(a) * b.r, b.y + Math.sin(time * 0.13 + b.p) * 4, b.cz + Math.sin(a) * b.r * 0.7);
      b.obj.rotation.y = time * 0.03 + b.p;
    }
  };
  setBallone(0);

  // --- Zusammensetzen ---------------------------------------------------------------------------------------------------
  const festMat = toonMaterial({ vertexColors: true });
  const festMesh = new THREE.Mesh(fest.build(), festMat);
  if (hi) withOutline(festMesh, 0.06);
  group.add(festMesh);
  disposables.push(festMesh.geometry, festMat);

  return {
    group,
    update(time: number): void {
      for (const r of rotoren) r.mesh.rotation.z = r.p + time * r.w;
      if (scheibe) scheibe.rotation.z = time * 0.7;
      setBallone(time);
    },
    dispose(): void {
      for (const d of disposables) d.dispose();
    },
  };
}
