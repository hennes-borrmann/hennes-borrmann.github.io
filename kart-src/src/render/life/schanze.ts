// Kulisse der Donnerschanze: eine Skiflugschanze im Hochgebirge zur blauen Stunde.
//
// Auf dem Schanzenkopf steht der Schanzenturm mit erleuchteter Kabine und roter Flugwarnleuchte. Den Aufsprunghang säumen
// Flutlichtmasten, unten am Hang stehen die Weitenmarken (blau, am K-Punkt rot, an der Hillsize grün) und seitlich der
// Kampfrichterturm. Im Auslauf-Stadion zwei Tribünen voller Publikum und die Anzeigetafel; im Tal und am Hang Chalets mit
// warmen Fenstern, verschneite Tannen, Tal- und Bergstation des Schanzenlifts. Es schneit leicht.
//
// Zeichentechnik (siehe tests/unit/shaderregeln.test.ts): keine eigenen Shader, keine Texturen – Netze mit Eckenfarben,
// Leuchtflächen ohne Licht. Reine Kulisse: nichts steht näher als 3 m an einer Fahrbahnkante, nichts hängt über einer
// Fahrbahn. Alles mit festem Zufall.

import * as THREE from 'three';
import { MeshBuilder, noise, seeded, shade, type RGB, type V3 } from '../build';
import type { Life } from '../life';
import { rgb, toonMaterial, withOutline } from '../toon';
import type { World } from '../world';
import { STADION } from './schanzeLand';

const NADEL = [rgb(0x1e3a36), rgb(0x24443e), rgb(0x1a332f)];
const SCHNEE = rgb(0xf2f6ff);
const STAMM = rgb(0x3a2a26);
const BETON = rgb(0xb4b8c4);
const BETON_D = rgb(0x7a7e8c);
const STAHL = rgb(0x5a606e);
const HOLZ = [rgb(0x7a4e30), rgb(0x6a4228), rgb(0x8a5a36)];
const LICHT = rgb(0xffc87a);
const LICHT_W = rgb(0xfff2d0);
const FLUT = rgb(0xf4f8ff);
const WARN = rgb(0xff2a2a);
const JACKEN = [0xd8382e, 0x2f6fd8, 0xf2c230, 0x2aa86a, 0xf4f6ff, 0xe86aa8, 0x1a1e2c, 0xff8a2a].map(rgb);

export function buildSchanzeLife(world: World): Life {
  const t = world.track;
  const lo = world.detail === 0;
  const hi = world.detail === 2;
  const group = new THREE.Group();
  group.name = 'Donnerschanze Kulisse';
  const disposables: { dispose(): void }[] = [];
  const rnd = seeded(3535);
  const fest = new MeshBuilder();
  /** Was von selbst leuchtet (Fenster, Flutlicht, Anzeigetafel): ohne Licht und Schatten gezeichnet. */
  const hell = new MeshBuilder();
  /** Flugwarnleuchten: blinken. */
  const warn = new MeshBuilder();
  const frei = (x: number, z: number): number => world.clearance(x, z);
  const boden = (x: number, z: number): number => world.groundY(x, z);

  /** Nächster Abschnitt der Hauptstrecke zu (x, z). */
  const naechster = (x: number, z: number): number => {
    let best = 0;
    let bd = Infinity;
    for (let i = 0; i < t.n; i++) {
      const d = (t.px[i] - x) ** 2 + (t.pz[i] - z) ** 2;
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    return best;
  };
  const S = t.def.scale ?? 1;
  const punkt = (k: number): number => naechster(t.def.points[k][0] * S, t.def.points[k][1] * S);

  const belegt: [number, number, number][] = [];
  const platz = (x: number, z: number, r: number): boolean => {
    if (frei(x, z) < r) return false;
    for (const [bx, bz, br] of belegt) if (Math.hypot(x - bx, z - bz) < r + br) return false;
    return true;
  };
  /** Rahmen eines Bauwerks: Mitte, Drehung (lokales z zeigt nach (sin rot, cos rot)), Fuß. */
  const rahmen = (x: number, z: number, rot: number, y0: number) => {
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    return (lx: number, ly: number, lz: number): V3 => [x + lx * c + lz * s, y0 + ly, z - lx * s + lz * c];
  };
  /** Viereck in der Ebene lokal z = lz (nach +z bzw. −z gewandt, je nach front). */
  const fenster = (b: MeshBuilder, p: (lx: number, ly: number, lz: number) => V3, lx: number, ly: number, lz: number, w: number, h: number, front: number, col: RGB): void => {
    const e = [p(lx - w / 2, ly - h / 2, lz), p(lx + w / 2, ly - h / 2, lz), p(lx + w / 2, ly + h / 2, lz), p(lx - w / 2, ly + h / 2, lz)];
    if (front > 0) b.quad(e[1], e[0], e[3], e[2], col);
    else b.quad(e[0], e[1], e[2], e[3], col);
  };

  // --- Der Drop: Richtung vom Schanzenkopf (Stützpunkt 74) zum Fuß des Hangs (Stützpunkt 0) -------------------------------
  const kopf = t.def.points[74];
  const fuss = t.def.points[0];
  const dl = Math.hypot(fuss[0] - kopf[0], fuss[1] - kopf[1]);
  const ux = (fuss[0] - kopf[0]) / dl;
  const uz = (fuss[1] - kopf[1]) / dl;
  const rotDrop = Math.atan2(ux, uz);
  /** Punkt neben dem Drop: s Meter vom Kopf, quer lat (rechts positiv), dazu der Abschnitt darunter. */
  const amHang = (s: number, lat: number): { x: number; z: number; seg: number } => {
    const x = kopf[0] * S + ux * s + uz * lat;
    const z = kopf[1] * S + uz * s - ux * lat;
    return { x, z, seg: naechster(kopf[0] * S + ux * s, kopf[1] * S + uz * s) };
  };

  // --- Schanzenturm auf dem Kopf: Betonschaft, verglaste Kabine, Flugwarnleuchte --------------------------------------------
  {
    const seg = punkt(74);
    for (const side of [-1, 1]) {
      const lat = side * (t.wh[seg] + 9);
      const x = t.px[seg] + -t.tz[seg] * lat;
      const z = t.pz[seg] + t.tx[seg] * lat;
      if (!platz(x, z, 6)) continue;
      const y0 = Math.min(boden(x, z), t.py[seg]) - 1;
      const top = t.py[seg] + 24;
      const hgt = top - y0;
      const rot = Math.atan2(t.tx[seg], t.tz[seg]);
      fest.box(x, y0 + hgt / 2, z, 6, hgt, 6, BETON, rot);
      for (let y = y0 + 6; y < top - 2; y += 6) fest.box(x, y, z, 6.3, 0.35, 6.3, BETON_D, rot);
      // Kabine: rundum Fenster, darüber ein flaches Dach mit Schneekappe
      fest.box(x, top + 2, z, 8, 4, 8, BETON_D, rot);
      fest.box(x, top + 4.3, z, 9, 0.6, 9, SCHNEE, rot);
      const p = rahmen(x, z, rot, top);
      for (const f of [-1, 1]) {
        for (const lx of [-2.5, 0, 2.5]) fenster(hell, p, lx, 2, f * 4.03, 2, 1.8, f, LICHT_W);
        for (const lz of [-2.5, 0, 2.5]) {
          const e = [p(f * 4.03, 1.1, lz - 1), p(f * 4.03, 1.1, lz + 1), p(f * 4.03, 2.9, lz + 1), p(f * 4.03, 2.9, lz - 1)];
          if (f > 0) hell.quad(e[0], e[1], e[2], e[3], LICHT_W);
          else hell.quad(e[1], e[0], e[3], e[2], LICHT_W);
        }
      }
      fest.box(x, top + 7, z, 0.3, 5, 0.3, STAHL);
      warn.box(x, top + 9.7, z, 0.7, 0.7, 0.7, WARN);
      belegt.push([x, z, 7]);
      break;
    }
  }

  // --- Flutlichtmasten am Aufsprunghang ------------------------------------------------------------------------------------
  const mast = (x: number, z: number, roadY: number, zu: [number, number]): void => {
    const y0 = boden(x, z) - 0.5;
    const top = Math.max(y0 + 22, roadY + 18);
    const hgt = top - y0;
    fest.box(x, y0 + hgt / 2, z, 0.7, hgt, 0.7, STAHL);
    // Lampenkranz zur Fahrbahn hin
    const rot = Math.atan2(zu[0], zu[1]);
    fest.box(x, top + 0.8, z, 4.4, 2.2, 0.6, STAHL, rot);
    const p = rahmen(x, z, rot, top + 0.8);
    for (const lx of [-1.5, 0, 1.5]) for (const ly of [-0.55, 0.55]) fenster(hell, p, lx, ly, 0.32, 1.2, 0.85, 1, FLUT);
    warn.box(x, top + 2.2, z, 0.4, 0.4, 0.4, WARN);
    belegt.push([x, z, 2.5]);
  };
  for (const s of [24, 64, 104, 144, 184]) {
    for (const side of [-1, 1]) {
      const a = amHang(s, side * 22);
      if (!platz(a.x, a.z, 4)) continue;
      mast(a.x, a.z, t.py[a.seg], [-uz * side, ux * side]);
    }
  }

  // --- Weitenmarken am Aufsprunghang: blau, am K-Punkt rot, an der Hillsize grün --------------------------------------------
  for (let s = 110; s <= 200; s += 10) {
    for (const side of [-1, 1]) {
      const a = amHang(s, side * (t.wh[0] + 3.2));
      if (frei(a.x, a.z) < 2) continue;
      const y = boden(a.x, a.z);
      const col = s === 150 ? rgb(0xd8382e) : s === 180 ? rgb(0x2aa86a) : rgb(0x2f6fd8);
      fest.box(a.x, y + 0.6, a.z, 2.2, 1.2, 0.25, col, rotDrop + Math.PI / 2);
      fest.box(a.x, y + 1.25, a.z, 2.3, 0.12, 0.3, SCHNEE, rotDrop + Math.PI / 2);
    }
  }

  // --- Kampfrichterturm neben dem Aufsprunghang -----------------------------------------------------------------------------
  {
    for (const side of [1, -1]) {
      const a = amHang(150, side * 40);
      if (!platz(a.x, a.z, 8)) continue;
      const y0 = boden(a.x, a.z) - 1;
      const rot = rotDrop + (side > 0 ? -Math.PI / 2 : Math.PI / 2);
      const floors = 5;
      const hgt = floors * 3.2;
      fest.box(a.x, y0 + hgt / 2, a.z, 7, hgt, 6, BETON, rot);
      fest.box(a.x, y0 + hgt + 0.3, a.z, 8, 0.6, 7, SCHNEE, rot);
      const p = rahmen(a.x, a.z, rot, y0);
      for (let f = 0; f < floors; f++) fenster(hell, p, 0, 1.6 + f * 3.2 + 0.4, 3.03, 6, 1.4, 1, f % 2 ? LICHT : LICHT_W);
      belegt.push([a.x, a.z, 7]);
      break;
    }
  }

  // --- Auslauf-Stadion: Tribünen mit Publikum, Anzeigetafel, Flutlicht ---------------------------------------------------------
  const tribuene = (x: number, z: number, breite: number, reihen: number): void => {
    // Front zum Platz (lokal +z), die Reihen steigen nach hinten
    const rot = Math.atan2(STADION.x - x, STADION.z - z);
    const y0 = boden(x, z) - 0.4;
    const p = rahmen(x, z, rot, y0);
    for (let r = 0; r < reihen; r++) {
      const c = p(0, 0, -r * 1.3);
      const h = 0.8 + r * 0.7;
      fest.box(c[0], y0 + h / 2, c[2], breite, h, 1.3, r % 2 ? BETON : BETON_D, rot, SCHNEE);
      const step = lo ? 1.6 : 0.8;
      for (let lx = -breite / 2 + 0.6; lx < breite / 2 - 0.4; lx += step) {
        if (rnd() < 0.12) continue;
        const q = p(lx + (rnd() - 0.5) * 0.2, h, -r * 1.3);
        const jacke = JACKEN[Math.floor(rnd() * JACKEN.length)];
        fest.box(q[0], q[1] + 0.4, q[2], 0.46, 0.8, 0.34, jacke, rot);
        fest.box(q[0], q[1] + 0.98, q[2], 0.3, 0.3, 0.3, rnd() < 0.5 ? jacke : rgb(0xf0d0b0), rot);
      }
    }
    // Dach über den hinteren Reihen, auf Stützen
    const tiefe = reihen * 1.3;
    const dachY = 0.8 + reihen * 0.7 + 3.2;
    for (const lx of [-breite / 2 + 0.5, 0, breite / 2 - 0.5]) {
      const q = p(lx, 0, -tiefe + 0.6);
      fest.box(q[0], y0 + dachY / 2, q[2], 0.4, dachY, 0.4, STAHL, rot);
    }
    const d = p(0, 0, -tiefe / 2 - 0.2);
    fest.box(d[0], y0 + dachY, d[2], breite + 1, 0.4, tiefe + 1.6, STAHL, rot, SCHNEE);
    // Lichtband unter dem Dach
    fenster(hell, p, 0, dachY - 0.4, 0.62 - 0.0, breite * 0.9, 0.25, 1, LICHT_W);
    belegt.push([x, z, Math.max(breite / 2, tiefe) + 2]);
  };
  // Haupttribüne außen am Auslaufbogen (Osten), Gegentribüne im Norden hinter der Startgeraden
  {
    const kandidaten: [number, number, number, number][] = [
      [312, 118, 46, 9],
      [278, 196, 36, 7],
      [214, 210, 30, 6],
    ];
    for (const [x, z, b, r] of kandidaten) {
      if (!platz(x, z, Math.max(b / 2, r * 1.3) - 2)) continue;
      tribuene(x, z, b, r);
    }
  }
  // Anzeigetafel: am Nordende der Haupttribüne, hoch auf zwei Stützen
  {
    const x = 318;
    const z = 164;
    if (platz(x, z, 6)) {
      const rot = Math.atan2(STADION.x - x, STADION.z - z);
      const y0 = boden(x, z) - 0.4;
      for (const lx of [-4, 4]) {
        const q = rahmen(x, z, rot, y0)(lx, 0, 0);
        fest.box(q[0], y0 + 7, q[2], 0.6, 14, 0.6, STAHL, rot);
      }
      fest.box(x, y0 + 17, z, 14, 7, 0.8, rgb(0x1a1e2c), rot);
      const p = rahmen(x, z, rot, y0 + 17);
      fenster(hell, p, 0, 0, 0.42, 13, 6, 1, rgb(0x0e1a3a));
      // Zeilen der Ergebnisliste: Leuchtpunkte in Gelb und Weiß
      for (let row = 0; row < 5; row++) fenster(hell, p, -1.2, 2.2 - row * 1.1, 0.45, 9, 0.45, 1, row === 0 ? rgb(0xffd23f) : rgb(0xe8f0ff));
      for (let row = 0; row < 5; row++) fenster(hell, p, 5, 2.2 - row * 1.1, 0.45, 1.6, 0.45, 1, rgb(0x5ff3ff));
      belegt.push([x, z, 9]);
    }
  }
  // Flutlicht um das Stadion
  for (let k = 0; k < 6; k++) {
    const a = -1.3 + (k / 5) * 2.4;
    const x = STADION.x + Math.cos(a) * (STADION.r + 12);
    const z = STADION.z + Math.sin(a) * (STADION.r + 12);
    if (!platz(x, z, 3)) continue;
    mast(x, z, STADION.y, [STADION.x - x, STADION.z - z]);
  }

  // --- Chalets: im Tal um das Stadion und am Talhang --------------------------------------------------------------------
  const chalet = (x: number, z: number, rot: number, w: number, d: number, h: number): void => {
    const y0 = boden(x, z) - 0.8;
    const holz = HOLZ[Math.floor(rnd() * HOLZ.length)];
    fest.box(x, y0 + 0.9, z, w + 0.3, 1.8, d + 0.3, BETON_D, rot);
    fest.box(x, y0 + (h + 1.8) / 2 + 0.6, z, w, h, d, holz, rot);
    const p = rahmen(x, z, rot, y0);
    // Fenster in zwei Reihen auf beiden Längsseiten, warm erleuchtet
    for (const f of [-1, 1]) {
      const n = Math.max(2, Math.round(w / 2.4));
      for (let k = 0; k < n; k++) {
        const lx = -w / 2 + (w * (k + 0.5)) / n;
        for (const ly of [2.4, 2.4 + h * 0.5]) {
          if (rnd() < 0.25) continue;
          fenster(hell, p, lx, ly, f * (d / 2 + 0.04), 0.9, 1.0, f, rnd() < 0.7 ? LICHT : LICHT_W);
        }
      }
    }
    // flaches Satteldach mit dicker Schneeauflage, weit überstehend
    const o = 1.1;
    const ye = 0.6 + 1.8 / 2 + h + 0.5;
    const yr = ye + d * 0.32;
    const hw = w / 2 + o;
    const hd = d / 2 + o;
    fest.quad(p(-hw, ye - 0.2, hd), p(hw, ye - 0.2, hd), p(hw, yr, 0), p(-hw, yr, 0), SCHNEE);
    fest.quad(p(hw, ye - 0.2, -hd), p(-hw, ye - 0.2, -hd), p(-hw, yr, 0), p(hw, yr, 0), shade(SCHNEE, 0.86));
    fest.tri(p(w / 2, ye - 0.3, d / 2), p(w / 2, ye - 0.3, -d / 2), p(w / 2, yr - 0.3, 0), holz);
    fest.tri(p(-w / 2, ye - 0.3, -d / 2), p(-w / 2, ye - 0.3, d / 2), p(-w / 2, yr - 0.3, 0), holz);
    // Balkon an der Giebelseite
    const bq = p(w / 2 + 0.7, 0, 0);
    fest.box(bq[0], y0 + 2.4 + h * 0.5, bq[2], 1.2, 0.9, d * 0.8, shade(holz, 0.7), rot);
    belegt.push([x, z, Math.max(w, d) / 2 + 2]);
  };
  {
    const want = lo ? 8 : hi ? 22 : 15;
    for (let k = 0, tries = 0; k < want && tries < want * 30; tries++) {
      // die Hälfte im Dorf nördlich des Stadions, der Rest verstreut am Talhang
      const dorf = k < want / 2;
      const x = dorf ? 150 + rnd() * 200 : -250 + rnd() * 520;
      const z = dorf ? 200 + rnd() * 110 : 60 + rnd() * 230;
      if (!platz(x, z, 9)) continue;
      const y = boden(x, z);
      if (y > -60) continue;
      chalet(x, z, (noise(x * 0.01, z * 0.01) - 0.5) * 1.2 + (rnd() < 0.5 ? 0 : Math.PI / 2), 8 + rnd() * 3, 7 + rnd() * 2, 4.5 + rnd() * 1.5);
      k++;
    }
  }

  // --- Schanzenlift: Tal- und Bergstation neben den Schienen ------------------------------------------------------------------
  const station = (seg: number, side: number, gross: boolean): void => {
    const lat = side * (t.wh[seg] + 7);
    const x = t.px[seg] + -t.tz[seg] * lat;
    const z = t.pz[seg] + t.tx[seg] * lat;
    if (frei(x, z) < 3.5) return;
    const rot = Math.atan2(t.tx[seg], t.tz[seg]);
    const y0 = Math.min(boden(x, z), t.py[seg]) - 0.5;
    const w = gross ? 9 : 7;
    const l = gross ? 14 : 11;
    const hgt = t.py[seg] - y0 + 5;
    fest.box(x, y0 + hgt / 2, z, w, hgt, l, HOLZ[0], rot);
    fest.box(x, y0 + hgt + 0.4, z, w + 2, 0.8, l + 2, SCHNEE, rot);
    const p = rahmen(x, z, rot, y0);
    const fs = -side * (w / 2 + 0.06);
    for (let k = 0; k < 4; k++) {
      const lz = -l / 2 + 1.5 + (k * (l - 3)) / 3;
      const e = [p(fs, hgt - 2.9, lz - 0.9), p(fs, hgt - 2.9, lz + 0.9), p(fs, hgt - 1.5, lz + 0.9), p(fs, hgt - 1.5, lz - 0.9)];
      if (side > 0) hell.quad(e[0], e[1], e[2], e[3], LICHT);
      else hell.quad(e[1], e[0], e[3], e[2], LICHT);
    }
    belegt.push([x, z, Math.max(w, l) / 2 + 2]);
  };
  station(punkt(40), 1, false);
  station(punkt(47), -1, true);

  // --- Verschneite Tannen am Hang ------------------------------------------------------------------------------------------
  {
    const cone = new THREE.ConeGeometry(1, 1, 7);
    const trunk = new THREE.CylinderGeometry(0.3, 0.42, 1, 5);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const v = new THREE.Vector3();
    const sc = new THREE.Vector3();
    const want = lo ? 120 : hi ? 420 : 260;
    for (let k = 0, tries = 0; k < want && tries < want * 12; tries++) {
      const x = -330 + rnd() * 680;
      const z = -260 + rnd() * 560;
      if (noise(x * 0.013 + 2, z * 0.013 + 5) < 0.42) continue;
      if (Math.hypot(x - STADION.x, z - STADION.z) < STADION.r + 20) continue;
      if (!platz(x, z, 3.5)) continue;
      const y = boden(x, z);
      // Wald bis zur Baumgrenze
      if (y > 130) continue;
      const s = 0.8 + rnd() * 0.8;
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * 6);
      m.compose(v.set(x, y + 1.2 * s, z), q, sc.set(s, 2.4 * s, s));
      fest.add(trunk, STAMM, m);
      const col = NADEL[Math.floor(rnd() * NADEL.length)];
      m.compose(v.set(x, y + 5 * s, z), q, sc.set(3 * s, 6.5 * s, 3 * s));
      fest.add(cone, col, m);
      m.compose(v.set(x, y + 8.6 * s, z), q, sc.set(2.1 * s, 5 * s, 2.1 * s));
      fest.add(cone, shade(col, 1.12), m);
      // Schnee auf den Zweigen
      m.compose(v.set(x, y + 10.2 * s, z), q, sc.set(1.3 * s, 2.6 * s, 1.3 * s));
      fest.add(cone, SCHNEE, m);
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
  const warnMesh = new THREE.Mesh(warn.build(), hellMat);
  group.add(warnMesh);
  disposables.push(warnMesh.geometry);

  let flocken = 0;
  return {
    group,
    update(time: number, dt: number, cam: THREE.Vector3, fx): void {
      warnMesh.visible = time % 1.6 < 0.8;
      // Leichter Schneefall um die Kamera
      if (lo) return;
      flocken -= dt;
      while (flocken <= 0) {
        flocken += hi ? 0.03 : 0.06;
        const x = cam.x + (Math.random() - 0.5) * 70;
        const z = cam.z + (Math.random() - 0.5) * 70;
        fx.spark(x, cam.y + 8 + Math.random() * 14, z, 1.2 + Math.random(), -2.5 - Math.random(), 0.6, 5, 0.22, 0xe8f0ff, 0);
      }
    },
    dispose(): void {
      for (const d of disposables) d.dispose();
    },
  };
}
