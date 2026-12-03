// Kulisse des Kraterflugs: ein schlafender, aber warmer Vulkan über einem Bergdorf.
//
// In der Caldera glüht ein Lavasee (die Fahrbahn führt trocken hindurch zum Schlot), von der Innenwand fallen Lavafälle,
// außen rinnen ein paar Glutadern die Flanke hinab. Über dem Nordrand steigt eine helle Dampffahne auf und zieht nach
// Norden weg – weg vom Flug. Auf dem Kratersee kreuzen Segelboote, hoch darüber kreisen zwei Gleitschirme. Am Ostufer die
// Landewiese mit Windsack, auf dem Hügel ein Aussichtsturm, im Süden das Dorf mit Kirche, Häusern und Bäumen.
//
// Zeichentechnik (siehe tests/unit/shaderregeln.test.ts): keine eigenen Shader, keine Texturen – Netze mit Eckenfarben,
// Instanzen, bewegte Netze; die Glut ändert je Bild ihre Eckenfarben auf der CPU.
// Reine Kulisse: nichts steht näher als 3 m an einer Fahrbahnkante (Lava im Krater: 1,5 m), nichts hängt über einer
// Fahrbahn. Alles mit festem Zufall.

import * as THREE from 'three';
import { EDGE_GAP } from '../../game/track';
import { MeshBuilder, mixRgb, noise, seeded, shade, type RGB, type V3 } from '../build';
import type { Life } from '../life';
import { addSmoothNormals, outlineMaterial, rgb, toonMaterial, withOutline } from '../toon';
import type { World } from '../world';
import { KEGEL, SCHLOT, seeAbstand } from './kraterLand';

// Glut: Kruste, dunkelrot, orange, gelb, weißglühend
const L_CRUST = rgb(0x3a1a14);
const L_DARK = rgb(0xa8300f);
const L_MID = rgb(0xff6418);
const L_HOT = rgb(0xffae38);
const L_WHITE = rgb(0xffeaa0);

const WAENDE = [rgb(0xf3ebdc), rgb(0xeadbc0), rgb(0xdcc9a8), rgb(0xf6f1e8), rgb(0xe3d2c4)];
const DAECHER = [rgb(0xb3452e), rgb(0x8e3a2a), rgb(0x6b4c3c), rgb(0xc4662e), rgb(0x7a3326)];
const FENSTER = rgb(0x2c3442);
const HOLZ = rgb(0x8a6040);
const HOLZ_D = rgb(0x5c3d28);
const STEIN = rgb(0x8f877c);
const STEIN_D = rgb(0x625a52);
const BASALT = rgb(0x3c3534);
const NADEL = [rgb(0x2f5e3a), rgb(0x3a6b40), rgb(0x284f33)];
const LAUB = [rgb(0x5f9440), rgb(0x6fa548), rgb(0x4e8238), rgb(0x86ad4a)];
const STAMM = rgb(0x5a4030);
const SEGEL = [rgb(0xf7f3ea), rgb(0xffd54a), rgb(0xe8573a)];
const SCHIRM = [rgb(0xff5a3c), rgb(0x2f8fe0), rgb(0xffd23f), rgb(0x34c08a)];

function glutFarbe(h: number): RGB {
  if (h < 0.35) return mixRgb(L_CRUST, L_DARK, h / 0.35);
  if (h < 0.65) return mixRgb(L_DARK, L_MID, (h - 0.35) / 0.3);
  if (h < 0.9) return mixRgb(L_MID, L_HOT, (h - 0.65) / 0.25);
  return mixRgb(L_HOT, L_WHITE, Math.min(1, (h - 0.9) / 0.3));
}

/** Glühende Flächen: jede Ecke hat eine Grundglut, einen Ausschlag und eine Phase – die Farbe wird je Bild gerechnet. */
class Glut {
  private pos: number[] = [];
  private heat: number[] = [];
  private amp: number[] = [];
  private ph: number[] = [];
  private speed: number[] = [];
  readonly geo = new THREE.BufferGeometry();
  private col: THREE.BufferAttribute | null = null;
  vert(p: V3, heat: number, amp: number, phase: number, speed: number): void {
    this.pos.push(p[0], p[1], p[2]);
    this.heat.push(heat);
    this.amp.push(amp);
    this.ph.push(phase);
    this.speed.push(speed);
  }
  get empty(): boolean {
    return this.pos.length === 0;
  }
  finish(): void {
    this.geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    this.col = new THREE.BufferAttribute(new Float32Array(this.pos.length), 3).setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute('color', this.col);
    this.geo.computeBoundingSphere();
    this.update(0);
  }
  update(time: number): void {
    if (!this.col) return;
    const a = this.col.array as Float32Array;
    for (let i = 0; i < this.heat.length; i++) {
      const c = glutFarbe(this.heat[i] + this.amp[i] * Math.sin(this.ph[i] + time * this.speed[i]));
      a[i * 3] = c[0];
      a[i * 3 + 1] = c[1];
      a[i * 3 + 2] = c[2];
    }
    this.col.needsUpdate = true;
  }
}

export function buildKraterLife(world: World): Life {
  const t = world.track;
  const lo = world.detail === 0;
  const hi = world.detail === 2;
  const group = new THREE.Group();
  group.name = 'Kraterflug Kulisse';
  const disposables: { dispose(): void }[] = [];
  const rnd = seeded(3131);
  const fest = new MeshBuilder();
  const glut = new Glut();
  const seeY = world.theme.liquidY ?? -11;

  // Abstand zur nächsten Fahrbahnkante – ohne die Flugstrecke (unter ihr ist keine Fahrbahn).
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
  const boden = (x: number, z: number): number => world.groundY(x, z);

  // --- Lavasee in der Caldera ------------------------------------------------------------------------------------------
  {
    const rings = 7;
    const steps = lo ? 32 : 56;
    const r0 = 2.5;
    const r1 = KEGEL.boden + 5;
    const at = (k: number, j: number): V3 => {
      const r = r0 + ((r1 - r0) * k) / rings;
      const a = (j / steps) * Math.PI * 2;
      const x = SCHLOT.x + Math.cos(a) * r;
      const z = SCHLOT.z + Math.sin(a) * r;
      return [x, boden(x, z) + 0.2, z];
    };
    for (let k = 0; k < rings; k++) {
      for (let j = 0; j < steps; j++) {
        const a = at(k, j);
        const b = at(k + 1, j);
        const c = at(k + 1, j + 1);
        const d = at(k, j + 1);
        const cx = (a[0] + c[0]) / 2;
        const cz = (a[2] + c[2]) / 2;
        if (frei(cx, cz) < 1.5) continue;
        // Zum Rand hin Kruste, in der Mitte heiß; Schollen treiben (Rauschen)
        const glow = (p: V3): number => 0.55 + 0.45 * noise(p[0] * 0.18, p[2] * 0.18) - 0.25 * ((Math.hypot(p[0] - SCHLOT.x, p[2] - SCHLOT.z) - r0) / (r1 - r0));
        for (const p of [a, b, c, a, c, d]) glut.vert(p, glow(p), 0.22, p[0] * 0.3 + p[2] * 0.2, 1.4);
      }
    }
  }

  // --- Lavafälle innen und Glutadern außen ------------------------------------------------------------------------------
  const strom = (winkel: number, rA: number, rB: number, breite: number, schritte: number, hoch: boolean): void => {
    const pts: { l: V3; r: V3; s: number }[] = [];
    for (let k = 0; k <= schritte; k++) {
      const u = k / schritte;
      const r = rA + (rB - rA) * u;
      const a = winkel + (noise(r * 0.08, winkel * 3) - 0.5) * 0.25;
      const x = SCHLOT.x + Math.cos(a) * r;
      const z = SCHLOT.z + Math.sin(a) * r;
      if (frei(x, z) < 3) break;
      const w = breite * (0.7 + 0.6 * u) * 0.5;
      const nx = -Math.sin(a);
      const nz = Math.cos(a);
      const xl = x - nx * w;
      const zl = z - nz * w;
      const xr = x + nx * w;
      const zr = z + nz * w;
      pts.push({ l: [xl, boden(xl, zl) + (hoch ? 0.6 : 0.35), zl], r: [xr, boden(xr, zr) + (hoch ? 0.6 : 0.35), zr], s: r });
    }
    for (let k = 0; k + 1 < pts.length; k++) {
      const p = pts[k];
      const q = pts[k + 1];
      const h = (s: number, edge: boolean): number => (edge ? 0.55 : 0.78) - (hoch ? 0 : (s - rA) / Math.abs(rB - rA) * 0.25);
      // Mitte heiß, Ränder kühler: zwei Streifen
      const m1: V3 = [(p.l[0] + p.r[0]) / 2, (p.l[1] + p.r[1]) / 2 + 0.05, (p.l[2] + p.r[2]) / 2];
      const m2: V3 = [(q.l[0] + q.r[0]) / 2, (q.l[1] + q.r[1]) / 2 + 0.05, (q.l[2] + q.r[2]) / 2];
      const flow = (s: number): number => -s * 0.4;
      for (const [v, s, e] of [
        [p.l, p.s, true],
        [q.l, q.s, true],
        [m2, q.s, false],
        [p.l, p.s, true],
        [m2, q.s, false],
        [m1, p.s, false],
        [m1, p.s, false],
        [m2, q.s, false],
        [q.r, q.s, true],
        [m1, p.s, false],
        [q.r, q.s, true],
        [p.r, p.s, true],
      ] as [V3, number, boolean][]) glut.vert(v, h(s, e), 0.3, flow(s), hoch ? 3.2 : 2);
    }
  };
  // Der Weg kommt von Westen in den Krater (≈ 163°), der Flug geht nach Osten (≈ −19°): dort keine Lava an den Wänden.
  for (const w of [75, 108, -95, -128]) strom((w * Math.PI) / 180, KEGEL.innen + 2, KEGEL.boden - 1, 3.8, 10, true);
  for (const w of [62, 118, -70, -150]) strom((w * Math.PI) / 180, KEGEL.rand + 3, KEGEL.rand + 40 + rnd() * 25, 3, lo ? 10 : 18, false);

  // Basaltbrocken rings um den Schlot (neben der Fahrbahn)
  {
    const geo = new THREE.IcosahedronGeometry(1, 0);
    const m = new THREE.Matrix4();
    for (let k = 0, tries = 0; k < 14 && tries < 200; tries++) {
      const a = rnd() * Math.PI * 2;
      const r = KEGEL.boden + 2 + rnd() * 8;
      const x = SCHLOT.x + Math.cos(a) * r;
      const z = SCHLOT.z + Math.sin(a) * r;
      if (frei(x, z) < 3) continue;
      const s = 1.2 + rnd() * 2.2;
      m.compose(new THREE.Vector3(x, boden(x, z) + s * 0.4, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 3, rnd() * 3, 0)), new THREE.Vector3(s * 1.3, s, s * 1.1));
      fest.add(geo, shade(BASALT, 0.8 + rnd() * 0.4), m);
      k++;
    }
    geo.dispose();
  }

  // --- Häuser, Kirche ---------------------------------------------------------------------------------------------------
  const haus = (x: number, z: number, rot: number, w: number, d: number, h: number, wand: RGB, dach: RGB): void => {
    const y0 = boden(x, z) - 0.6;
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    const p = (lx: number, ly: number, lz: number): V3 => [x + lx * c + lz * s, y0 + ly, z - lx * s + lz * c];
    fest.box(x, y0 + (h + 0.6) / 2, z, w, h + 0.6, d, wand, rot);
    const o = 0.6;
    const yr = h + 0.6 + d * 0.42;
    const ye = h + 0.6;
    const hw = w / 2 + o;
    const hd = d / 2 + o;
    fest.quad(p(-hw, ye - 0.3, hd), p(hw, ye - 0.3, hd), p(hw, yr, 0), p(-hw, yr, 0), dach);
    fest.quad(p(hw, ye - 0.3, -hd), p(-hw, ye - 0.3, -hd), p(-hw, yr, 0), p(hw, yr, 0), shade(dach, 0.82));
    fest.tri(p(w / 2, ye, d / 2), p(w / 2, ye, -d / 2), p(w / 2, yr - 0.3, 0), shade(wand, 0.92));
    fest.tri(p(-w / 2, ye, -d / 2), p(-w / 2, ye, d / 2), p(-w / 2, yr - 0.3, 0), shade(wand, 0.92));
    // Fenster und Tür auf beiden Langseiten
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
    }
  };
  const kirche = (x: number, z: number, rot: number): void => {
    haus(x, z, rot, 18, 10, 8, rgb(0xf4efe4), rgb(0x7a3a2c));
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    const tx = x + -11 * c;
    const tz = z - -11 * s;
    const y0 = boden(tx, tz) - 0.6;
    fest.box(tx, y0 + 12, tz, 5.5, 24, 5.5, rgb(0xefe8da), rot);
    fest.box(tx, y0 + 21, tz, 5.9, 1, 5.9, STEIN, rot);
    // Spitzhelm
    const top: V3 = [tx, y0 + 33, tz];
    const r = 3.4;
    const corner = (k: number): V3 => {
      const a = rot + Math.PI / 4 + (k * Math.PI) / 2;
      return [tx + Math.cos(a) * r, y0 + 24, tz - Math.sin(a) * r];
    };
    for (let k = 0; k < 4; k++) fest.tri(corner(k + 1), corner(k), top, k % 2 ? rgb(0x2f4a52) : rgb(0x3a5a62));
    // Uhr (eine helle Scheibe auf zwei Seiten)
    for (const side of [1, -1]) {
      const ux = tx + side * -2.8 * s;
      const uz = tz + side * -2.8 * c;
      fest.box(ux, y0 + 18, uz, 2.4, 2.4, 0.2, rgb(0xfff6dc), rot);
    }
  };
  // Häuser: zuerst die Stellen aus dem Streckenplan, dann entlang der Dorfstraße
  const haeuser: [number, number][] = [];
  const platz = (x: number, z: number, r: number): boolean => {
    if (frei(x, z) < r) return false;
    if (Math.hypot(x - SCHLOT.x, z - SCHLOT.z) < KEGEL.fuss + 6) return false;
    if (seeAbstand(x, z) < 70) return false;
    const y = boden(x, z);
    if (y < -0.5 || y > 16) return false;
    for (const [hx, hz] of haeuser) if (Math.hypot(x - hx, z - hz) < r + 7) return false;
    return true;
  };
  let kircheSteht = false;
  for (const [x, z] of [
    [-82, 81.6],
    [-82, -50.3],
    [-16.7, -7.2],
    [-197.7, 22.4],
    [63.4, 99.8],
    [159.6, 49.3],
    [-265, 77.6],
    [-273.7, 30.5],
    [-202.4, -25.4],
  ]) {
    if (!kircheSteht && platz(x, z, 12)) {
      kirche(x, z, 0.35);
      haeuser.push([x, z]);
      kircheSteht = true;
      continue;
    }
    if (!platz(x, z, 5)) continue;
    haus(x, z, rnd() * Math.PI, 8 + rnd() * 4, 6.5 + rnd() * 2, 4.5 + rnd() * 2.5, WAENDE[Math.floor(rnd() * WAENDE.length)], DAECHER[Math.floor(rnd() * DAECHER.length)]);
    haeuser.push([x, z]);
  }
  // Dorfstraße: Stützpunkte 29–31 und 0 (vom Ende des Hügels bis zur Felsbrücke)
  {
    const sp = t.def.points;
    let from = 0;
    let bd = Infinity;
    for (let i = 0; i < t.n; i++) {
      const d = Math.hypot(t.px[i] - sp[29][0], t.pz[i] - sp[29][1]);
      if (d < bd) {
        bd = d;
        from = i;
      }
    }
    const step = lo ? 30 : 19;
    for (let i = from; i < t.n + 10; i += step) {
      const q = i % t.n;
      const hx = t.tx[q];
      const hz = t.tz[q];
      const rot = Math.atan2(hx, hz) + Math.PI / 2;
      for (const side of [1, -1]) {
        if (rnd() < 0.25) continue;
        const off = t.wh[q] + 9 + rnd() * 5;
        const x = t.px[q] - hz * off * side + (rnd() - 0.5) * 4;
        const z = t.pz[q] + hx * off * side + (rnd() - 0.5) * 4;
        if (!platz(x, z, 5)) continue;
        haus(x, z, rot, 8 + rnd() * 4, 6.5 + rnd() * 2, 4.5 + rnd() * 2.5, WAENDE[Math.floor(rnd() * WAENDE.length)], DAECHER[Math.floor(rnd() * DAECHER.length)]);
        haeuser.push([x, z]);
      }
    }
  }

  // --- Bäume ------------------------------------------------------------------------------------------------------------
  {
    const cone = new THREE.ConeGeometry(1, 1, 7);
    const ball = new THREE.IcosahedronGeometry(1, 0);
    const trunk = new THREE.CylinderGeometry(0.3, 0.42, 1, 5);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const v = new THREE.Vector3();
    const sc = new THREE.Vector3();
    const want = lo ? 70 : hi ? 220 : 150;
    for (let k = 0, tries = 0; k < want && tries < want * 12; tries++) {
      const x = -340 + rnd() * 690;
      const z = -290 + rnd() * 580;
      if (!platz(x, z, 4)) continue;
      if (noise(x * 0.012 + 3, z * 0.012) < 0.42) continue;
      const y = boden(x, z);
      const s = 0.8 + rnd() * 0.6;
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * 6);
      if (rnd() < 0.55) {
        m.compose(v.set(x, y + 1.2 * s, z), q, sc.set(s, 2.4 * s, s));
        fest.add(trunk, STAMM, m);
        const col = NADEL[Math.floor(rnd() * NADEL.length)];
        m.compose(v.set(x, y + 5 * s, z), q, sc.set(3 * s, 6 * s, 3 * s));
        fest.add(cone, col, m);
        m.compose(v.set(x, y + 8 * s, z), q, sc.set(2.2 * s, 4.6 * s, 2.2 * s));
        fest.add(cone, shade(col, 1.1), m);
      } else {
        m.compose(v.set(x, y + 1.4 * s, z), q, sc.set(s, 2.8 * s, s));
        fest.add(trunk, STAMM, m);
        m.compose(v.set(x, y + 4.4 * s, z), q, sc.set(3.4 * s, 2.9 * s, 3.4 * s));
        fest.add(ball, LAUB[Math.floor(rnd() * LAUB.length)], m);
      }
      k++;
    }
    cone.dispose();
    ball.dispose();
    trunk.dispose();
  }

  // --- Landewiese: Windsack; Aussichtsturm auf dem Hügel -----------------------------------------------------------------
  const suche = (x0: number, z0: number, r: number): [number, number] | null => {
    for (let k = 0; k < 80; k++) {
      const a = k * 2.4;
      const d = k * 1.5;
      const x = x0 + Math.cos(a) * d;
      const z = z0 + Math.sin(a) * d;
      if (frei(x, z) >= r) return [x, z];
    }
    return null;
  };
  let sack: THREE.Mesh | null = null;
  const sackPos = suche(150, -196, 5);
  if (sackPos) {
    const [x, z] = sackPos;
    const y = boden(x, z);
    fest.box(x, y + 6, z, 0.45, 12, 0.45, rgb(0xe8e4dc));
    fest.box(x, y + 0.3, z, 2.2, 0.6, 2.2, STEIN_D);
    const sb = new MeshBuilder();
    // Kegel aus fünf Ringen, abwechselnd orange und weiß, zeigt längs +x
    const seg = 8;
    for (let k = 0; k < 5; k++) {
      const x0 = k * 0.9;
      const x1 = x0 + 0.9;
      const r0 = 0.75 - k * 0.09;
      const r1 = r0 - 0.09;
      const col = k % 2 ? rgb(0xf6f1e6) : rgb(0xff6a1f);
      for (let j = 0; j < seg; j++) {
        const a0 = (j / seg) * Math.PI * 2;
        const a1 = ((j + 1) / seg) * Math.PI * 2;
        const ring = (xx: number, r: number, a: number): V3 => [xx, Math.cos(a) * r - 0.2 * xx * 0.3, Math.sin(a) * r];
        sb.quad(ring(x0, r0, a0), ring(x1, r1, a0), ring(x1, r1, a1), ring(x0, r0, a1), col);
        sb.quad(ring(x0, r0, a1), ring(x1, r1, a1), ring(x1, r1, a0), ring(x0, r0, a0), shade(col, 0.7));
      }
    }
    const mat = toonMaterial({ vertexColors: true });
    sack = new THREE.Mesh(sb.build(), mat);
    sack.position.set(x, y + 11.4, z);
    group.add(sack);
    disposables.push(sack.geometry, mat);
  }
  const turmPos = suche(186, 151, 6);
  if (turmPos) {
    const [x, z] = turmPos;
    const y = boden(x, z) - 0.5;
    fest.box(x, y + 8, z, 6, 16, 6, STEIN, 0.3, STEIN_D);
    fest.box(x, y + 16.4, z, 9, 0.8, 9, HOLZ, 0.3);
    for (const [ox, oz] of [
      [-4, -4],
      [4, -4],
      [4, 4],
      [-4, 4],
    ]) {
      const c = Math.cos(0.3);
      const s = Math.sin(0.3);
      fest.box(x + ox * c + oz * s, y + 18.4, z - ox * s + oz * c, 0.4, 3.2, 0.4, HOLZ_D);
    }
    const top: V3 = [x, y + 24, z];
    const corner = (k: number): V3 => {
      const a = 0.3 + Math.PI / 4 + (k * Math.PI) / 2;
      return [x + Math.cos(a) * 6.6, y + 19.9, z - Math.sin(a) * 6.6];
    };
    for (let k = 0; k < 4; k++) fest.tri(corner(k + 1), corner(k), top, k % 2 ? rgb(0x8e3a2a) : rgb(0xa8452f));
    // Fahne
    fest.box(x, y + 26.5, z, 0.2, 5, 0.2, rgb(0xdedad2));
    fest.quad([x, y + 28.8, z], [x + 3.2, y + 28.2, z], [x + 3.2, y + 26.8, z], [x, y + 27.4, z], rgb(0xff6a1f));
    fest.quad([x + 3.2, y + 28.2, z], [x, y + 28.8, z], [x, y + 27.4, z], [x + 3.2, y + 26.8, z], rgb(0xff6a1f));
  }

  // --- Boote auf dem Kratersee, Gleitschirme darüber ---------------------------------------------------------------------
  const boote: { mesh: THREE.Mesh; cx: number; cz: number; r: number; w: number; p: number }[] = [];
  {
    const spots: [number, number][] = [
      [-20, -110],
      [40, -215],
      [-60, -195],
    ];
    const mat = toonMaterial({ vertexColors: true });
    disposables.push(mat);
    spots.forEach(([cx, cz], k) => {
      if (seeAbstand(cx, cz) > 60 || boden(cx, cz) > seeY - 1) return;
      const b = new MeshBuilder();
      b.box(0, 0.3, 0, 5.5, 1, 2, rgb(0xf4efe6), 0, rgb(0x9a6a44));
      b.box(0, 3.6, 0, 0.18, 6, 0.18, HOLZ_D);
      const col = SEGEL[k % SEGEL.length];
      b.tri([0.15, 1.2, 0], [2.6, 1.2, 0], [0.15, 6.4, 0], col);
      b.tri([2.6, 1.2, 0], [0.15, 1.2, 0], [0.15, 6.4, 0], shade(col, 0.85));
      const mesh = new THREE.Mesh(b.build(), mat);
      if (hi) withOutline(mesh, 0.05);
      group.add(mesh);
      disposables.push(mesh.geometry);
      boote.push({ mesh, cx, cz, r: 14 + k * 5, w: 0.05 + k * 0.012, p: k * 2.1 });
    });
  }
  const schirme: { mesh: THREE.Mesh; cx: number; cz: number; r: number; y: number; w: number; p: number }[] = [];
  {
    const mat = toonMaterial({ vertexColors: true, side: THREE.DoubleSide });
    disposables.push(mat);
    for (let k = 0; k < 2; k++) {
      const b = new MeshBuilder();
      // Kappe: gewölbter Bogen aus Bahnen, quer zur Flugrichtung (+z ist vorn)
      const n = 8;
      const span = 10;
      for (let j = 0; j < n; j++) {
        const a0 = -0.9 + (1.8 * j) / n;
        const a1 = -0.9 + (1.8 * (j + 1)) / n;
        const p = (a: number, zz: number): V3 => [Math.sin(a) * span * 0.55, Math.cos(a) * 3.2, zz];
        const col = SCHIRM[(j + k * 2) % SCHIRM.length];
        b.quad(p(a0, -1.4), p(a1, -1.4), p(a1, 1.4), p(a0, 1.4), col);
      }
      b.box(0, -5.5, 0, 0.8, 1.1, 0.8, rgb(0x2a2f3a));
      const mesh = new THREE.Mesh(b.build(), mat);
      group.add(mesh);
      disposables.push(mesh.geometry);
      schirme.push({ mesh, cx: k === 0 ? -10 : 70, cz: k === 0 ? -150 : -175, r: 45 + k * 15, y: 118 + k * 22, w: 0.11 - k * 0.025, p: k * 3 });
    }
  }

  // --- Dampffahne über dem Nordrand ------------------------------------------------------------------------------------
  const nPuff = lo ? 22 : 40;
  const puffGeo = addSmoothNormals(new THREE.IcosahedronGeometry(1, lo ? 0 : 1));
  const puffMat = toonMaterial({});
  const puffs = new THREE.InstancedMesh(puffGeo, puffMat, nPuff);
  puffs.frustumCulled = false;
  group.add(puffs);
  disposables.push(puffGeo, puffMat, puffs);
  if (hi) {
    const ol = new THREE.InstancedMesh(puffGeo, outlineMaterial(0.12), nPuff);
    ol.instanceMatrix = puffs.instanceMatrix;
    ol.frustumCulled = false;
    group.add(ol);
    disposables.push(ol, ol.material as THREE.Material);
  }
  const LIFE = 26;
  const QUELLE = { x: SCHLOT.x - 2, y: 40, z: SCHLOT.z - 26 };
  const WIND = { x: 1.6, z: -3.6 };
  const age = new Float32Array(nPuff);
  const seed = new Float32Array(nPuff);
  for (let k = 0; k < nPuff; k++) {
    age[k] = (k / nPuff) * LIFE;
    seed[k] = rnd();
  }
  const m4 = new THREE.Matrix4();
  const pv = new THREE.Vector3();
  const pq = new THREE.Quaternion();
  const ps = new THREE.Vector3();
  const pc = new THREE.Color();
  const warm = new THREE.Color(0xe2d2c4);
  const grau = new THREE.Color(0xd9d7d3);
  const hell = new THREE.Color(0xf3f2ef);
  const setPuffs = (): void => {
    for (let k = 0; k < nPuff; k++) {
      const a = age[k];
      const u = a / LIFE;
      const sd = seed[k];
      const rise = 7 * a - 0.08 * a * a;
      pv.set(QUELLE.x + WIND.x * a + (sd - 0.5) * 10, QUELLE.y + rise, QUELLE.z + WIND.z * a + (seed[(k + 7) % nPuff] - 0.5) * 10);
      const s = (5 + a * 1.25) * (0.8 + sd * 0.4) * (u > 0.85 ? 1 - (u - 0.85) / 0.15 : 1) * Math.min(1, a / 1.2);
      ps.set(s, s * 0.85, s);
      m4.compose(pv, pq, ps);
      puffs.setMatrixAt(k, m4);
      pc.copy(warm).lerp(grau, Math.min(1, u * 2.2)).lerp(hell, Math.max(0, u - 0.45));
      puffs.setColorAt(k, pc);
    }
    puffs.instanceMatrix.needsUpdate = true;
    if (puffs.instanceColor) puffs.instanceColor.needsUpdate = true;
  };
  setPuffs();

  // --- Zusammensetzen ---------------------------------------------------------------------------------------------------
  const festMat = toonMaterial({ vertexColors: true });
  const festMesh = new THREE.Mesh(fest.build(), festMat);
  if (hi) withOutline(festMesh, 0.06);
  group.add(festMesh);
  disposables.push(festMesh.geometry, festMat);
  glut.finish();
  const glutMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  const glutMesh = new THREE.Mesh(glut.geo, glutMat);
  group.add(glutMesh);
  disposables.push(glut.geo, glutMat);

  let funken = 0;
  return {
    group,
    update(time: number, dt: number, cam: THREE.Vector3, fx): void {
      glut.update(time);
      for (let k = 0; k < nPuff; k++) {
        age[k] += dt;
        if (age[k] > LIFE) {
          age[k] -= LIFE;
          seed[k] = (seed[k] * 7.31 + 0.37) % 1;
        }
      }
      setPuffs();
      for (const b of boote) {
        const a = b.p + time * b.w;
        b.mesh.position.set(b.cx + Math.cos(a) * b.r, seeY + 0.1 + Math.sin(time * 1.3 + b.p) * 0.12, b.cz + Math.sin(a) * b.r);
        b.mesh.rotation.set(0, -a, Math.sin(time * 0.9 + b.p) * 0.05);
      }
      for (const s of schirme) {
        const a = s.p + time * s.w;
        s.mesh.position.set(s.cx + Math.cos(a) * s.r, s.y + Math.sin(time * 0.4 + s.p) * 4, s.cz + Math.sin(a) * s.r);
        // Tangential fliegen (+z ist vorn), leicht in die Kurve gelegt
        s.mesh.rotation.set(0, -a, 0.25);
      }
      if (sack) sack.rotation.y = -0.6 + Math.sin(time * 0.35) * 0.35;
      // Funken aus dem Lavasee, wenn man in der Nähe ist
      const near = Math.hypot(cam.x - SCHLOT.x, cam.z - SCHLOT.z) < 260;
      if (near) {
        funken -= dt;
        while (funken <= 0) {
          funken += lo ? 0.25 : 0.09;
          const a = Math.random() * Math.PI * 2;
          const r = 4 + Math.random() * (KEGEL.boden - 2);
          const x = SCHLOT.x + Math.cos(a) * r;
          const z = SCHLOT.z + Math.sin(a) * r;
          if (frei(x, z) < 2) continue;
          fx.spark(x, boden(x, z) + 0.6, z, (Math.random() - 0.5) * 3, 6 + Math.random() * 9, (Math.random() - 0.5) * 3, 1.4, 0.5 + Math.random() * 0.5, Math.random() < 0.5 ? 0xffa040 : 0xff6a20, 12);
        }
      }
    },
    dispose(): void {
      for (const d of disposables) d.dispose();
    },
  };
}
