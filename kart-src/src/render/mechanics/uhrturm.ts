// Uhrturm: Darstellung der Turmuhr und ihrer Mechanik.
//
// Im Takt der Rennzeit (genau die Winkel und Zeiten, mit denen die Physik rechnet – auf jedem Bildschirm gleich):
//   – die vier liegenden Zahnräder (Drehscheiben): Gangrad, Hemmungsrad, Unruh, Minutenrad – Bohlenbelag mit Messingleisten,
//     Zahnkranz, aufgemalte Pfeile in Drehrichtung, feste Nabe mit Achskappe; am Hemmungsrad der Anker, der im Takt kippt,
//     auf der Unruh die Spiralfeder;
//   – das Zifferblatt an der Nordwand mit Stundenzeiger und dem riesigen Minutenzeiger, der als Brücke (Zeigerbrücke) zur
//     Viertelstunde waagrecht liegt, dann weiterschwenkt und beim Einrasten nachfedert;
//   – das Tor der Zeigerbrücke: Schranke und Lampe (grün offen, gelb blinkend kurz vor dem Schließen, rot zu);
//   – die Glocke in der Glockenstube: Der Hammer holt aus, schlägt zur vollen Stunde an, die Glocke schwingt, ein
//     Schallring läuft über die Fahrbahn, Staub rieselt (der Stoß selbst ist eine „Böe“ – game/mechanics.ts winds);
//   – die Gewichte im Schacht unter der Federkette sinken mit dem Stundenzeiger.
// Feststehend: der Querbalken, an dem das Pendel hängt (das Pendel selbst zeichnet things.ts), die Achse des Zifferblatts.
// Dazu die Optik der Uhrfedern (registerTrampolineSkin 'uhrfeder'): Federstahl-Tuch mit Messingrahmen, unter den Inseln
// eine flache Spiralfeder, die beim Federn mitgeht.
//
// Technik: nur eingebaute Materialien (Toon, unbeleuchtet), keine Lichtquellen, keine Texturen. Zeichenaufrufe: Zahnräder
// (je eins, mit Kontur nur bei hoher Detailstufe), Zifferblatt, Stundenzeiger, Minutenzeiger, Anker, Glocke, Hammer,
// Schallring, Schranke, Lampen, Gewichte, Feststehendes ≈ 16.

import * as THREE from 'three';
import { clockHour, clockMinute, gustStrength, gustWarning, planActive, planUntil, TURN_SWING, TURN_TICK, turnAngle, type Turntable } from '../../game/mechanics';
import { rightX, rightZ, type Track } from '../../game/track';
import { GLOCKE, PENDEL, ZIFFERBLATT } from '../../game/tracks/uhrturm';
import { MeshBuilder, shade, type RGB, type V3 } from '../build';
import type { FxSink } from '../fxApi';
import type { MechanicView } from '../mechanics';
import { rgb, toonMaterial, withOutline } from '../toon';
import type { World } from '../world';
import { buildDefaultTrampoline, registerTrampolineSkin } from './trampolines';

// --- Farben ---------------------------------------------------------------------

const MESSING = rgb(0xd9a441);
const MESSING_H = rgb(0xf2cf6e);
const MESSING_D = rgb(0x9c6d22);
const EICHE = rgb(0xa47548);
const EICHE_2 = rgb(0x8e6238);
const EICHE_D = rgb(0x5e3f24);
const STAHL = rgb(0x5d6878);
const STAHL_D = rgb(0x39404c);
const STAHL_BLAU = rgb(0x2e4a7a);
const SANDSTEIN = rgb(0xd8b98a);
const SANDSTEIN_D = rgb(0xb0915f);
const CREME = rgb(0xf6ecd2);
const TUSCHE = rgb(0x231d26);
const ROT = rgb(0xd9482e);
const GELB = rgb(0xffd23a);
const WEISS = rgb(0xf8f4ea);
const LAMPE_AUS: RGB = [0.1, 0.08, 0.08];

// --- Werkzeug -------------------------------------------------------------------

/** Viereck mit gewünschter Außenrichtung n: die Reihenfolge wird so gedreht, dass die Fläche dorthin zeigt. */
function face(b: MeshBuilder, a: V3, c1: V3, c2: V3, d: V3, color: RGB, n: V3): void {
  const ux = c1[0] - a[0];
  const uy = c1[1] - a[1];
  const uz = c1[2] - a[2];
  const vx = c2[0] - a[0];
  const vy = c2[1] - a[1];
  const vz = c2[2] - a[2];
  const nx = uy * vz - uz * vy;
  const ny = uz * vx - ux * vz;
  const nz = ux * vy - uy * vx;
  if (nx * n[0] + ny * n[1] + nz * n[2] >= 0) b.quad(a, c1, c2, d, color);
  else b.quad(a, d, c2, c1, color);
}

/** Dreieck mit gewünschter Außenrichtung n. */
function tri(b: MeshBuilder, a: V3, c1: V3, c2: V3, color: RGB, n: V3): void {
  const ux = c1[0] - a[0];
  const uy = c1[1] - a[1];
  const uz = c1[2] - a[2];
  const vx = c2[0] - a[0];
  const vy = c2[1] - a[1];
  const vz = c2[2] - a[2];
  const d = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2];
  if (d >= 0) b.tri(a, c1, c2, color);
  else b.tri(a, c2, c1, color);
}

/** Punkt auf einem liegenden Kreis um den Ursprung: Peilung a (Radiant, 0 = Norden, im Uhrzeigersinn), Halbmesser r, Höhe y. */
function polar(a: number, r: number, y: number): V3 {
  return [r * Math.sin(a), y, -r * Math.cos(a)];
}

/** Liegender Ring von r0 bis r1 auf Höhe y (Oberseite), n Stücke; Farbe je Stück. */
function annulus(b: MeshBuilder, r0: number, r1: number, y: number, n: number, color: (k: number) => RGB, a0 = 0, a1 = Math.PI * 2): void {
  for (let k = 0; k < n; k++) {
    const p = a0 + ((a1 - a0) * k) / n;
    const q = a0 + ((a1 - a0) * (k + 1)) / n;
    face(b, polar(p, r0, y), polar(q, r0, y), polar(q, r1, y), polar(p, r1, y), color(k), [0, 1, 0]);
  }
}

/** Senkrechtes Band eines Zylinders (Halbmesser r, von y0 bis y1), nach außen (out = 1) oder innen (out = −1). */
function band(b: MeshBuilder, r: number, y0: number, y1: number, n: number, color: RGB, out = 1): void {
  for (let k = 0; k < n; k++) {
    const p = (Math.PI * 2 * k) / n;
    const q = (Math.PI * 2 * (k + 1)) / n;
    const m = (p + q) / 2;
    face(b, polar(p, r, y0), polar(q, r, y0), polar(q, r, y1), polar(p, r, y1), color, [Math.sin(m) * out, 0, -Math.cos(m) * out]);
  }
}

/** Quader zwischen zwei Punkten (Mitte), Querschnitt w × h, längs der Verbindung ausgerichtet (auch schräg). */
function beam(b: MeshBuilder, p: V3, q: V3, w: number, h: number, color: RGB): void {
  const dx = q[0] - p[0];
  const dy = q[1] - p[1];
  const dz = q[2] - p[2];
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-6) return;
  const m = new THREE.Matrix4();
  const dir = new THREE.Vector3(dx / len, dy / len, dz / len);
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  m.compose(new THREE.Vector3((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2), quat, new THREE.Vector3(1, 1, 1));
  const g = new THREE.BoxGeometry(w, len, h);
  b.add(g, color, m);
  g.dispose();
}

/** Fertige three.js-Geometrie einfügen (einfarbig), verschoben und um die Hochachse bzw. alle Achsen gedreht. */
function put(b: MeshBuilder, g: THREE.BufferGeometry, color: RGB, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, s: V3 = [1, 1, 1]): void {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s[0], s[1], s[2]));
  b.add(g, color, m);
  g.dispose();
}

function toonMesh(geo: THREE.BufferGeometry, outline: boolean): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, toonMaterial({ vertexColors: true }));
  if (outline) withOutline(mesh, 0.06);
  return mesh;
}

function flatMesh(geo: THREE.BufferGeometry, transparent = false): THREE.Mesh {
  return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent, depthWrite: !transparent, fog: true }));
}

// --- Zahnräder ------------------------------------------------------------------

/** Halbmesser, auf dem die Fahrbahn über die Scheibe läuft (Mittel der Abschnitte darauf) – dort stehen die Pfeile. */
function laneRadius(t: Track, tt: Turntable): number {
  let sum = 0;
  let n = 0;
  for (let i = 0; i < t.total; i++) {
    const d = Math.hypot(t.px[i] - tt.x, t.pz[i] - tt.z);
    if (d <= tt.r && d >= tt.hub && Math.abs(t.py[i] - tt.y) < 1.5) {
      sum += d;
      n++;
    }
  }
  return n > 0 ? sum / n : (tt.r + tt.hub) / 2;
}

/** Ein liegendes Zahnrad um den Ursprung, Oberkante auf Höhe 0 (dreht als Ganzes). */
function gearGeometry(t: Track, tt: Turntable, detail: boolean): THREE.BufferGeometry {
  const b = new MeshBuilder();
  const top = 0.05;
  const thick = 1.3;
  const n = Math.max(48, Math.round((tt.r * Math.PI * 2) / 2.2));
  // Belag: Bohlen in Sektoren, dazwischen Messingleisten (an ihnen sieht man die Drehung)
  const sectors = 24;
  const per = Math.max(2, Math.round(n / sectors));
  annulus(b, tt.hub, tt.r, top, sectors * per, (k) => {
    const s = Math.floor(k / per);
    if (k % per === 0) return MESSING;
    return s % 2 === 0 ? EICHE : EICHE_2;
  });
  // Messingkranz außen und innen
  annulus(b, tt.r - 0.9, tt.r, top + 0.012, n, () => MESSING_D);
  annulus(b, tt.hub, tt.hub + 0.7, top + 0.012, n, () => MESSING_D);
  band(b, tt.r, -thick, top, n, MESSING);
  band(b, tt.hub, -thick, top, n, MESSING_D, -1);
  annulus(b, tt.hub, tt.r, -thick, n, () => STAHL_D);
  // Zähne
  const teeth = Math.max(24, Math.round((tt.r * Math.PI * 2) / 3.1));
  const hook = tt.kind === TURN_TICK;
  for (let k = 0; k < teeth; k++) {
    const a = (Math.PI * 2 * k) / teeth;
    const w = (Math.PI * 2) / teeth;
    const r0 = tt.r;
    const r1 = tt.r + (hook ? 2.1 : 1.4);
    // Zahn: unten breit, außen schmal; beim Hemmungsrad schräg wie ein Haken
    const a0 = a - w * 0.3;
    const a1 = a + w * 0.3;
    const b0 = hook ? a + w * 0.15 : a - w * 0.17;
    const b1 = hook ? a + w * 0.38 : a + w * 0.17;
    const y0 = -thick + 0.15;
    const y1 = top - 0.12;
    const p = [polar(a0, r0, y0), polar(a1, r0, y0), polar(b1, r1, y0), polar(b0, r1, y0)];
    const q = [polar(a0, r0, y1), polar(a1, r0, y1), polar(b1, r1, y1), polar(b0, r1, y1)];
    face(b, q[0], q[1], q[2], q[3], MESSING_H, [0, 1, 0]);
    face(b, p[0], p[1], p[2], p[3], MESSING_D, [0, -1, 0]);
    for (let e = 0; e < 4; e++) {
      const f = (e + 1) % 4;
      const mx = (p[e][0] + p[f][0]) / 2;
      const mz = (p[e][2] + p[f][2]) / 2;
      const cx = (p[0][0] + p[2][0]) / 2;
      const cz = (p[0][2] + p[2][2]) / 2;
      face(b, p[e], p[f], q[f], q[e], e === 1 ? MESSING_D : MESSING, [mx - cx, 0, mz - cz]);
    }
  }
  // Aufgemalte Pfeile in Drehrichtung auf dem Fahrbahnring (die Unruh: Doppelpfeile – sie schwingt hin und her)
  const lane = laneRadius(t, tt);
  const sign = tt.kind === TURN_SWING ? 0 : Math.sign(tt.spin) || 1;
  const paint = tt.kind === TURN_TICK ? ROT : tt.kind === TURN_SWING ? WEISS : GELB;
  const arrows = Math.max(6, Math.round((lane * Math.PI * 2) / 9));
  for (let k = 0; k < arrows; k++) {
    const a = (Math.PI * 2 * (k + 0.5)) / arrows;
    for (const s of sign === 0 ? [-1, 1] : [sign]) {
      // Winkel (V) auf die Drehrichtung: Spitze bei a + s·d, die Schenkel zurück und nach innen/außen
      const d = 1.4 / lane;
      const tipA = a + s * d * (sign === 0 ? 2.2 : 1);
      const backA = tipA - s * d * 1.6;
      for (const side of [-1, 1]) {
        const rr = lane + side * 1.7;
        const tip0 = polar(tipA, lane, top + 0.03);
        const tip1 = polar(tipA - s * 0.55 / lane, lane, top + 0.03);
        const end0 = polar(backA, rr, top + 0.03);
        const end1 = polar(backA - s * 0.55 / lane, rr, top + 0.03);
        face(b, tip0, end0, end1, tip1, paint, [0, 1, 0]);
      }
    }
  }
  // Zierde: Nieten auf dem Messingkranz, auf der Unruh die Spiralfeder, Speichen-Andeutung am Hemmungsrad
  if (detail) {
    for (let k = 0; k < n; k += 2) {
      const p = polar((Math.PI * 2 * k) / n, tt.r - 0.45, top + 0.05);
      put(b, new THREE.CylinderGeometry(0.16, 0.16, 0.08, 6), MESSING_H, p[0], p[1], p[2]);
    }
  }
  if (tt.kind === TURN_SWING) {
    // Spiralfeder um die Nabe (flach aufgelegt)
    const turns = 5;
    const steps = turns * 28;
    const r0 = tt.hub + 0.5;
    const r1 = Math.min(tt.r - 2, tt.hub + 6.5);
    for (let k = 0; k < steps; k++) {
      const u0 = k / steps;
      const u1 = (k + 1) / steps;
      const a0 = u0 * turns * Math.PI * 2;
      const a1 = u1 * turns * Math.PI * 2;
      const ra = r0 + (r1 - r0) * u0;
      const rb = r0 + (r1 - r0) * u1;
      face(b, polar(a0, ra - 0.14, top + 0.04), polar(a1, rb - 0.14, top + 0.04), polar(a1, rb + 0.14, top + 0.04), polar(a0, ra + 0.14, top + 0.04), STAHL_BLAU, [0, 1, 0]);
    }
  }
  return b.build();
}

/** Feste Nabe mit Achskappe (dreht nicht mit). */
function hubGeometry(tt: Turntable): THREE.BufferGeometry {
  const b = new MeshBuilder();
  const r = Math.max(1.2, tt.hub - 0.4);
  put(b, new THREE.CylinderGeometry(r, r, 0.6, 24), STAHL, 0, 0.32, 0);
  put(b, new THREE.CylinderGeometry(r * 0.55, r * 0.62, 1.6, 6), MESSING_D, 0, 1.3, 0);
  put(b, new THREE.CylinderGeometry(r * 0.3, r * 0.3, 0.5, 12), MESSING_H, 0, 2.3, 0);
  // Achse nach unten bis zum Boden des Turms
  put(b, new THREE.CylinderGeometry(r * 0.35, r * 0.35, 30, 10), STAHL_D, 0, -15, 0);
  return b.build();
}

/** Anker der Hemmung: Bügel mit zwei Paletten, kippt um seine Achse (Ursprung) im Takt. */
function anchorGeometry(): THREE.BufferGeometry {
  const b = new MeshBuilder();
  const S = 1;
  beam(b, [0, 0, 0], [-6 * S, -4.2, 0], 0.9, 0.7, STAHL);
  beam(b, [0, 0, 0], [6 * S, -4.2, 0], 0.9, 0.7, STAHL);
  beam(b, [-6, -4.2, 0], [-5.2, -6.8, 0], 0.8, 0.8, MESSING_H);
  beam(b, [6, -4.2, 0], [5.2, -6.8, 0], 0.8, 0.8, MESSING_H);
  beam(b, [0, 0, 0], [0, 8, 0], 0.7, 0.6, STAHL_D);
  put(b, new THREE.CylinderGeometry(0.9, 0.9, 1.2, 12), MESSING, 0, 0, 0, Math.PI / 2, 0, 0);
  return b.build();
}

// --- Zifferblatt und Zeiger -----------------------------------------------------

/** Zifferblatt in der Ebene z = 0 (Blick von Norden, also aus −z): Ziffernring, Striche, Messingrand. */
function dialGeometry(r: number, detail: boolean): THREE.BufferGeometry {
  const b = new MeshBuilder();
  const n = 72;
  // Ebene x/y, Blick aus −z: Punkt im Uhrzeigersinn (vom Betrachter aus) ab 12 – rechts ist dort −x.
  const P = (a: number, rr: number, z: number): V3 => [-rr * Math.sin(a), rr * Math.cos(a), z];
  const toV = [0, 0, -1] as V3;
  for (let k = 0; k < n; k++) {
    const p = (Math.PI * 2 * k) / n;
    const q = (Math.PI * 2 * (k + 1)) / n;
    tri(b, [0, 0, -0.02], P(p, r * 0.74, -0.02), P(q, r * 0.74, -0.02), CREME, toV);
    face(b, P(p, r * 0.74, -0.03), P(q, r * 0.74, -0.03), P(q, r * 0.97, -0.03), P(p, r * 0.97, -0.03), shade(CREME, 0.93), toV);
    face(b, P(p, r * 0.97, -0.25), P(q, r * 0.97, -0.25), P(q, r * 1.06, -0.25), P(p, r * 1.06, -0.25), MESSING, toV);
    face(b, P(p, r * 1.06, -0.25), P(q, r * 1.06, -0.25), P(q, r * 1.06, 0.6), P(p, r * 1.06, 0.6), MESSING_D, [-Math.sin((p + q) / 2), Math.cos((p + q) / 2), 0]);
  }
  // Rückseite (zum Turm hin) in Sandstein
  for (let k = 0; k < n; k++) {
    const p = (Math.PI * 2 * k) / n;
    const q = (Math.PI * 2 * (k + 1)) / n;
    tri(b, [0, 0, 0.6], P(q, r * 1.06, 0.6), P(p, r * 1.06, 0.6), SANDSTEIN_D, [0, 0, 1]);
  }
  // Minutenstriche und Stundenbalken (Tusche), die Viertel breiter und rot gefasst
  for (let m = 0; m < 60; m++) {
    const a = (Math.PI * 2 * m) / 60;
    const hour = m % 5 === 0;
    const quarter = m % 15 === 0;
    if (!hour && !detail) continue;
    const r0 = hour ? r * (quarter ? 0.78 : 0.8) : r * 0.9;
    const r1 = r * 0.95;
    const w = (hour ? (quarter ? 0.075 : 0.05) : 0.012) * 1;
    face(b, P(a - w, r0, -0.06), P(a + w, r0, -0.06), P(a + w * 0.8, r1, -0.06), P(a - w * 0.8, r1, -0.06), quarter ? ROT : TUSCHE, toV);
  }
  // Mittelstück
  for (let k = 0; k < 24; k++) {
    const p = (Math.PI * 2 * k) / 24;
    const q = (Math.PI * 2 * (k + 1)) / 24;
    tri(b, [0, 0, -0.08], P(p, r * 0.12, -0.08), P(q, r * 0.12, -0.08), MESSING_D, toV);
  }
  return b.build();
}

/** Stundenzeiger: zeigt in Ruhe nach oben (+y), Ebene z = 0, Blick aus −z. */
function hourHandGeometry(len: number): THREE.BufferGeometry {
  const b = new MeshBuilder();
  const w = 1.6;
  const shape: [number, number][] = [
    [-w * 0.5, -3],
    [w * 0.5, -3],
    [w * 0.6, len * 0.75],
    [0, len],
    [-w * 0.6, len * 0.75],
  ];
  for (let k = 1; k < shape.length - 1; k++) {
    tri(b, [shape[0][0], shape[0][1], -0.2], [shape[k + 1][0], shape[k + 1][1], -0.2], [shape[k][0], shape[k][1], -0.2], TUSCHE, [0, 0, -1]);
    tri(b, [shape[0][0], shape[0][1], 0.2], [shape[k][0], shape[k][1], 0.2], [shape[k + 1][0], shape[k + 1][1], 0.2], TUSCHE, [0, 0, 1]);
  }
  for (let k = 0; k < shape.length; k++) {
    const p = shape[k];
    const q = shape[(k + 1) % shape.length];
    face(b, [p[0], p[1], -0.2], [q[0], q[1], -0.2], [q[0], q[1], 0.2], [p[0], p[1], 0.2], STAHL_D, [q[1] - p[1], -(q[0] - p[0]), 0]);
  }
  put(b, new THREE.CylinderGeometry(1.6, 1.6, 0.6, 16), MESSING, 0, 0, -0.1, Math.PI / 2, 0, 0);
  return b.build();
}

/**
 * Minutenzeiger als Brücke: Kastenträger längs x (vom Drehpunkt bis ±half), breit wie die Fahrbahn (quer = z), oben und
 * unten gleich (er dreht ganz herum und liegt einmal so, einmal so herum), mit Seitenwangen über und unter dem Deck. Die
 * Spitze zeigt nach −x, das Gegengewicht nach +x.
 */
function minuteHandGeometry(half: number, width: number, detail: boolean): THREE.BufferGeometry {
  const b = new MeshBuilder();
  const d = 0.45;
  const W = width / 2;
  const wall = 1.05;
  // Deck oben und unten: Stahlplatten mit Messingfugen
  const plates = Math.round((half * 2) / 3);
  for (let k = 0; k < plates; k++) {
    const x0 = -half + (k * half * 2) / plates;
    const x1 = -half + ((k + 1) * half * 2) / plates;
    const c = k % 2 === 0 ? STAHL : shade(STAHL, 0.9);
    face(b, [x0, d, -W], [x1, d, -W], [x1, d, W], [x0, d, W], c, [0, 1, 0]);
    face(b, [x0, -d, -W], [x1, -d, -W], [x1, -d, W], [x0, -d, W], c, [0, -1, 0]);
    if (detail) {
      face(b, [x0, d + 0.01, -W], [x0 + 0.16, d + 0.01, -W], [x0 + 0.16, d + 0.01, W], [x0, d + 0.01, W], MESSING_D, [0, 1, 0]);
      face(b, [x0, -d - 0.01, -W], [x0 + 0.16, -d - 0.01, -W], [x0 + 0.16, -d - 0.01, W], [x0, -d - 0.01, W], MESSING_D, [0, -1, 0]);
    }
  }
  // Mittellinie (gestrichelt, gelb) oben und unten
  for (let x = -half + 1; x < half - 1; x += 4) {
    for (const s of [1, -1]) face(b, [x, s * (d + 0.02), -0.15], [x + 2, s * (d + 0.02), -0.15], [x + 2, s * (d + 0.02), 0.15], [x, s * (d + 0.02), 0.15], GELB, [0, s, 0]);
  }
  // Seitenwangen (Messing, oben schwarz gefasst): über und unter dem Deck
  for (const s of [-1, 1]) {
    const z0 = s * W;
    const z1 = s * (W + 0.35);
    face(b, [-half, -d - wall, z1], [half, -d - wall, z1], [half, d + wall, z1], [-half, d + wall, z1], MESSING, [0, 0, s]);
    face(b, [-half, -d - wall, z0], [half, -d - wall, z0], [half, d + wall, z0], [-half, d + wall, z0], MESSING_D, [0, 0, -s]);
    face(b, [-half, d + wall, z0], [half, d + wall, z0], [half, d + wall, z1], [-half, d + wall, z1], TUSCHE, [0, 1, 0]);
    face(b, [-half, -d - wall, z0], [half, -d - wall, z0], [half, -d - wall, z1], [-half, -d - wall, z1], TUSCHE, [0, -1, 0]);
  }
  // Stirnseiten
  for (const s of [-1, 1]) face(b, [s * half, -d - wall, -W - 0.35], [s * half, -d - wall, W + 0.35], [s * half, d + wall, W + 0.35], [s * half, d + wall, -W - 0.35], MESSING_D, [s, 0, 0]);
  // Spitze (über das Ende hinaus, vor und hinter der Fahrbahn – nicht auf ihr) und Gegengewicht (Ring)
  for (const s of [-1, 1]) {
    const z = s * (W + 0.8);
    const tip = [
      [-half, 2.2],
      [-half - 6, 0],
      [-half, -2.2],
    ];
    for (const n of [-1, 1]) tri(b, [tip[0][0], tip[0][1], z], [tip[1][0], tip[1][1], z], [tip[2][0], tip[2][1], z], TUSCHE, [0, 0, n]);
    put(b, new THREE.TorusGeometry(2.4, 0.55, 6, 16), TUSCHE, half + 2.2, 0, z, 0, 0, 0);
  }
  // Nabe in der Mitte
  put(b, new THREE.CylinderGeometry(2.2, 2.2, width + 1.4, 18), MESSING, 0, 0, 0, Math.PI / 2, 0, 0);
  return b.build();
}

// --- Glocke ---------------------------------------------------------------------

function bellGeometry(): THREE.BufferGeometry {
  const b = new MeshBuilder();
  // Glockenprofil (Halbmesser über der Höhe, Ursprung = Aufhängung, nach unten)
  const prof: [number, number][] = [
    [0.6, 0],
    [1.8, -0.4],
    [2.2, -1.4],
    [2.3, -3.2],
    [2.7, -4.6],
    [3.5, -5.6],
    [3.6, -6.0],
  ];
  const n = 20;
  for (let k = 0; k < prof.length - 1; k++) {
    const [r0, y0] = prof[k];
    const [r1, y1] = prof[k + 1];
    for (let j = 0; j < n; j++) {
      const p = (Math.PI * 2 * j) / n;
      const q = (Math.PI * 2 * (j + 1)) / n;
      const m = (p + q) / 2;
      face(b, polar(p, r0, y0), polar(q, r0, y0), polar(q, r1, y1), polar(p, r1, y1), k === prof.length - 2 ? MESSING_H : k % 2 === 0 ? MESSING : MESSING_D, [Math.sin(m), 0.3, -Math.cos(m)]);
    }
  }
  // Mündung innen dunkel
  annulus(b, 0, 3.55, -5.95, n, () => TUSCHE);
  // Krone und Joch
  put(b, new THREE.BoxGeometry(1.2, 1.4, 1.2), STAHL_D, 0, 0.6, 0);
  return b.build();
}

// --- Uhrfedern (Trampoline) -------------------------------------------------------

registerTrampolineSkin('uhrfeder', (spec) => {
  const piece = buildDefaultTrampoline(spec, { cloth: 0x2b3f63, ring: 0xd9a441, dot: 0xf2cf6e, pad: 0xc8913a, side: 0x5d6878, spring: 0xd8dde6, post: 0x7a5232 });
  if (!spec.tramp.island) return piece;
  // Unter der Insel: eine flache Spiralfeder (Zugfeder einer Uhr), die beim Federn mitgeht.
  const b = new MeshBuilder();
  const c = spec.at(0.5, 0, 0);
  const turns = spec.detail ? 4 : 3;
  const steps = turns * 24;
  const R = Math.min(spec.length, spec.width) * 0.48;
  const ax = spec.at(1, 0, 0).sub(spec.at(0, 0, 0)).normalize();
  const az = spec.at(0.5, 1, 0).sub(spec.at(0.5, -1, 0)).normalize();
  const P = (a: number, r: number, y: number): V3 => [ax.x * Math.cos(a) * r + az.x * Math.sin(a) * r, y, ax.z * Math.cos(a) * r + az.z * Math.sin(a) * r];
  for (let k = 0; k < steps; k++) {
    const a0 = (k / steps) * turns * Math.PI * 2;
    const a1 = ((k + 1) / steps) * turns * Math.PI * 2;
    const r0 = 0.6 + (R - 0.6) * (k / steps);
    const r1 = 0.6 + (R - 0.6) * ((k + 1) / steps);
    face(b, P(a0, r0, -0.6), P(a1, r1, -0.6), P(a1, r1, 0), P(a0, r0, 0), STAHL_BLAU, [Math.cos(a0), 0, Math.sin(a0)]);
    face(b, P(a0, r0 + 0.2, 0), P(a1, r1 + 0.2, 0), P(a1, r1, 0), P(a0, r0, 0), MESSING, [0, 1, 0]);
  }
  const spiral = toonMesh(b.build(), false);
  spiral.position.set(c.x, c.y - 0.9, c.z);
  spiral.name = 'Uhrfeder';
  piece.group.add(spiral);
  return {
    group: piece.group,
    update(dent, u, v, seconds) {
      piece.update(dent, u, v, seconds);
      // Die Feder staucht sich mit der Delle und schwingt nach.
      spiral.scale.y = Math.max(0.3, 1 - Math.max(-0.6, Math.min(1.2, dent)) * 0.5);
    },
    dispose() {
      piece.dispose();
      spiral.geometry.dispose();
      (spiral.material as THREE.Material).dispose();
    },
  };
});

// --- Aufbau ---------------------------------------------------------------------

export function buildUhrturm(track: Track, detail: boolean, world: World): MechanicView {
  const t = track;
  const group = new THREE.Group();
  group.name = 'Uhrturm';
  const disposables: { dispose(): void }[] = [];
  const keep = <M extends THREE.Mesh>(m: M): M => {
    disposables.push(m.geometry, m.material as THREE.Material);
    return m;
  };
  const clock = t.clock;

  // Zahnräder
  const gears: { tt: Turntable; mesh: THREE.Mesh; anchor: THREE.Mesh | null }[] = [];
  for (const tt of t.turntables) {
    const mesh = keep(toonMesh(gearGeometry(t, tt, detail), detail));
    mesh.position.set(tt.x, tt.y, tt.z);
    group.add(mesh);
    const hub = keep(toonMesh(hubGeometry(tt), detail));
    hub.position.set(tt.x, tt.y, tt.z);
    group.add(hub);
    let anchor: THREE.Mesh | null = null;
    if (tt.kind === TURN_TICK) {
      // Der Anker steht auf der Seite der Scheibe, über die keine Fahrbahn läuft: dort, wo die wenigsten Abschnitte sind.
      let best = 0;
      let bestN = Infinity;
      for (let k = 0; k < 8; k++) {
        const a = (Math.PI * 2 * k) / 8;
        const px = tt.x + Math.sin(a) * (tt.r - 3);
        const pz = tt.z - Math.cos(a) * (tt.r - 3);
        let cnt = 0;
        for (let i = 0; i < t.total; i++) if (Math.hypot(t.px[i] - px, t.pz[i] - pz) < 10 && Math.abs(t.py[i] - tt.y) < 3) cnt++;
        if (cnt < bestN) {
          bestN = cnt;
          best = a;
        }
      }
      anchor = keep(toonMesh(anchorGeometry(), detail));
      const r = tt.r + 3.5;
      anchor.position.set(tt.x + Math.sin(best) * r, tt.y + 7.5, tt.z - Math.cos(best) * r);
      anchor.rotation.y = -best;
      group.add(anchor);
      // Pfosten des Ankers
      const pb = new MeshBuilder();
      beam(pb, [0, -8, 0], [0, 0, 0], 1.0, 1.0, EICHE_D);
      beam(pb, [0, -8 - 30, 0], [0, -8, 0], 1.2, 1.2, SANDSTEIN_D);
      const post = keep(toonMesh(pb.build(), detail));
      post.position.copy(anchor.position);
      post.position.y -= 0.0;
      post.translateZ(-1.2);
      group.add(post);
    }
    gears.push({ tt, mesh, anchor });
  }

  // Zifferblatt, Stundenzeiger und der Minutenzeiger (Brücke)
  const hand = t.pontoons.find((p) => p.hand !== null) ?? null;
  let minute: THREE.Mesh | null = null;
  let hour: THREE.Mesh | null = null;
  let pivotY = ZIFFERBLATT.y;
  if (hand) {
    const a = hand.first;
    const z = hand.first + hand.count - 1;
    const mid = hand.first + Math.floor(hand.count / 2);
    const cx = (t.px[a] + t.px[z]) / 2;
    const cz = (t.pz[a] + t.pz[z]) / 2;
    pivotY = t.py[mid] - 0.45;
    const half = Math.hypot(t.px[z] - t.px[a], t.pz[z] - t.pz[a]) / 2 + 0.5;
    const width = 2 * t.wh[mid];
    minute = keep(toonMesh(minuteHandGeometry(half, width, detail), detail));
    minute.position.set(cx, pivotY, cz);
    // Längsachse des Zeigers = Richtung der Abzweigung dort (die Spitze zeigt zum Ende, auf das er zur Viertelstunde weist)
    minute.rotation.order = 'YXZ';
    // (Lokal −x ist die Spitze: Drehung um die Hochachse so, dass −x in Richtung der Abzweigung zeigt.)
    minute.rotation.y = Math.atan2(t.pz[z] - t.pz[a], -(t.px[z] - t.px[a]));
    group.add(minute);
  }
  {
    const dial = keep(toonMesh(dialGeometry(ZIFFERBLATT.r, detail), false));
    dial.position.set(ZIFFERBLATT.x, pivotY, ZIFFERBLATT.z);
    group.add(dial);
    hour = keep(toonMesh(hourHandGeometry(ZIFFERBLATT.r * 0.6), detail));
    hour.position.set(ZIFFERBLATT.x, pivotY, ZIFFERBLATT.z - 0.7);
    group.add(hour);
    // Achse vom Zifferblatt zum Minutenzeiger
    const ab = new MeshBuilder();
    if (minute) beam(ab, [ZIFFERBLATT.x, pivotY, ZIFFERBLATT.z], [ZIFFERBLATT.x, pivotY, minute.position.z + 4], 1.6, 1.6, STAHL_D);
    if (!ab.empty) group.add(keep(toonMesh(ab.build(), detail)));
  }

  // Tor der Zeigerbrücke: Schranke und Lampe
  const gate = t.gates.find((g) => g.only === 0) ?? null;
  let arm: THREE.Mesh | null = null;
  let lamps: THREE.Mesh | null = null;
  const lampQ = { red: 0, amber: 0, green: 0 };
  if (gate) {
    const seg = gate.first + Math.max(0, gate.count - 3);
    const rx = rightX(t, seg);
    const rz = rightZ(t, seg);
    const w = t.wh[seg] + 0.6;
    const y0 = t.py[seg];
    const sb = new MeshBuilder();
    for (const s of [-1, 1]) {
      const px = t.px[seg] + rx * w * s;
      const pz = t.pz[seg] + rz * w * s;
      beam(sb, [px, y0 - 6, pz], [px, y0 + 3.4, pz], 0.6, 0.6, s < 0 ? STAHL_D : MESSING_D);
    }
    // Lampenkasten auf dem linken Pfosten
    const lx = t.px[seg] - rx * w;
    const lz = t.pz[seg] - rz * w;
    put(sb, new THREE.BoxGeometry(1.0, 3.2, 1.0), TUSCHE, lx, y0 + 5.2, lz);
    group.add(keep(toonMesh(sb.build(), detail)));
    const lb = new MeshBuilder();
    const fx = -t.tx[seg] * 0.52;
    const fz = -t.tz[seg] * 0.52;
    put(lb, new THREE.SphereGeometry(0.38, 10, 8), [1, 1, 1], lx + fx, y0 + 6.2, lz + fz);
    put(lb, new THREE.SphereGeometry(0.38, 10, 8), [1, 1, 1], lx + fx, y0 + 5.2, lz + fz);
    put(lb, new THREE.SphereGeometry(0.38, 10, 8), [1, 1, 1], lx + fx, y0 + 4.2, lz + fz);
    lamps = keep(flatMesh(lb.build()));
    group.add(lamps);
    // Lampen: oben rot, Mitte gelb, unten grün (Farbe je Bild über die Eckenfarben)
    const n = (lamps.geometry.getAttribute('position') as THREE.BufferAttribute).count / 3;
    lampQ.red = 0;
    lampQ.amber = n;
    lampQ.green = 2 * n;
    // Schranke: Arm von links nach rechts, rot-weiß, dreht um den linken Pfosten
    const ab = new MeshBuilder();
    const len = 2 * w;
    for (let k = 0; k < 8; k++) put(ab, new THREE.BoxGeometry(len / 8, 0.5, 0.35), k % 2 === 0 ? ROT : WEISS, (k + 0.5) * (len / 8), 0, 0);
    arm = keep(toonMesh(ab.build(), detail));
    arm.position.set(lx, y0 + 2.6, lz);
    arm.rotation.order = 'YXZ';
    arm.rotation.y = Math.atan2(-rz, rx);
    group.add(arm);
  }

  // Glocke in der Glockenstube: Joch auf zwei Pfeilern, Glocke, Hammer, Schallring
  const wind = t.winds[0] ?? null;
  const bell = keep(toonMesh(bellGeometry(), detail));
  bell.position.set(GLOCKE.x, GLOCKE.y, GLOCKE.z);
  group.add(bell);
  {
    const yb = new MeshBuilder();
    const gy = world.groundY(GLOCKE.x, GLOCKE.z);
    for (const s of [-1, 1]) {
      beam(yb, [GLOCKE.x + s * 6, gy, GLOCKE.z + s * 6], [GLOCKE.x + s * 6, GLOCKE.y + 2, GLOCKE.z + s * 6], 1.6, 1.6, SANDSTEIN);
    }
    beam(yb, [GLOCKE.x - 6.5, GLOCKE.y + 1.4, GLOCKE.z - 6.5], [GLOCKE.x + 6.5, GLOCKE.y + 1.4, GLOCKE.z + 6.5], 1.4, 1.2, EICHE_D);
    group.add(keep(toonMesh(yb.build(), detail)));
  }
  const hb = new MeshBuilder();
  beam(hb, [0, 0, 0], [0, -6.5, 0], 0.4, 0.4, EICHE_D);
  put(hb, new THREE.CylinderGeometry(0.9, 0.9, 2.2, 10), STAHL_D, 0, -6.8, 0, 0, 0, Math.PI / 2);
  const hammer = keep(toonMesh(hb.build(), detail));
  // Der Hammer hängt außen neben der Glocke (zur Fahrbahn hin) und schlägt von außen an
  const toRoad = Math.atan2(-60 - GLOCKE.z, -72 - GLOCKE.x) + Math.PI;
  hammer.position.set(GLOCKE.x + Math.cos(toRoad) * 5.2, GLOCKE.y + 1, GLOCKE.z + Math.sin(toRoad) * 5.2);
  hammer.rotation.order = 'YXZ';
  hammer.rotation.y = -toRoad;
  group.add(hammer);
  const ringGeo = new THREE.RingGeometry(0.9, 1, 48);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xfff2c8, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, fog: true });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  disposables.push(ringGeo, ringMat);
  ring.visible = false;
  group.add(ring);

  // Pendel: Querbalken unter dem Hallendach, an dem es hängt
  for (const h of t.hazards) {
    const pb = new MeshBuilder();
    const seg = h.seg;
    const rx = rightX(t, seg);
    const rz = rightZ(t, seg);
    const out = t.wh[seg] + 6;
    const L: V3 = [t.px[seg] - rx * out, PENDEL.top + 1, t.pz[seg] - rz * out];
    const R: V3 = [t.px[seg] + rx * out, PENDEL.top + 1, t.pz[seg] + rz * out];
    beam(pb, L, R, 1.6, 2.0, EICHE_D);
    for (const p of [L, R]) beam(pb, [p[0], world.groundY(p[0], p[2]), p[2]], [p[0], p[1] + 1, p[2]], 2.2, 2.2, SANDSTEIN);
    put(pb, new THREE.CylinderGeometry(0.7, 0.7, 2.4, 10), MESSING_D, t.px[seg], PENDEL.top, t.pz[seg], 0, Math.atan2(t.tx[seg], t.tz[seg]), Math.PI / 2);
    group.add(keep(toonMesh(pb.build(), detail)));
  }

  // Gewichte im Schacht unter der Federkette: an Ketten von einem Balken, sinken mit dem Stundenzeiger
  const weights: THREE.Mesh[] = [];
  const islands = t.trampolines.filter((p) => p.island);
  let weightTop = 0;
  if (islands.length > 0) {
    const first = islands[0].seg;
    const last = islands[islands.length - 1].seg + islands[islands.length - 1].count - 1;
    const mid = (first + last) >> 1;
    const rx = rightX(t, mid);
    const rz = rightZ(t, mid);
    const y = t.py[mid];
    weightTop = y + 22;
    const wb = new MeshBuilder();
    for (const s of [-1, 1]) {
      const px = t.px[mid] + rx * s * 11;
      const pz = t.pz[mid] + rz * s * 11;
      beam(wb, [px - rz * 6, weightTop, pz + rx * 6], [px + rz * 6, weightTop, pz - rx * 6], 1.2, 1.2, EICHE_D);
    }
    group.add(keep(toonMesh(wb.build(), detail)));
    for (const s of [-1, 1]) {
      const g = new MeshBuilder();
      put(g, new THREE.CylinderGeometry(2.2, 2.2, 7, 14), s < 0 ? STAHL : MESSING_D, 0, -3.5, 0);
      put(g, new THREE.CylinderGeometry(2.4, 2.4, 0.5, 14), MESSING_H, 0, -0.3, 0);
      put(g, new THREE.CylinderGeometry(2.4, 2.4, 0.5, 14), MESSING_H, 0, -6.7, 0);
      // Kette nach oben (lang genug für den ganzen Weg)
      for (let k = 0; k < (detail ? 26 : 13); k++) put(g, new THREE.TorusGeometry(0.35, 0.1, 4, 8), STAHL_D, 0, 0.4 + k * (detail ? 1.4 : 2.8), 0, 0, (k % 2) * Math.PI / 2, 0);
      const mesh = keep(toonMesh(g.build(), detail));
      mesh.position.set(t.px[mid] + rx * s * 11, weightTop - 6, t.pz[mid] + rz * s * 11);
      group.add(mesh);
      weights.push(mesh);
    }
  }

  // --- je Bild ---
  const lampCol = (lamp: 'red' | 'amber' | 'green', c: RGB): void => {
    if (!lamps) return;
    const col = lamps.geometry.getAttribute('color') as THREE.BufferAttribute;
    const n = col.count / 3;
    const off = lampQ[lamp];
    for (let k = off; k < off + n; k++) col.setXYZ(k, c[0], c[1], c[2]);
    col.needsUpdate = true;
  };
  let lastStrike = -1e9;
  let lastLamp = '';

  return {
    group,
    update(time: number, seconds: number, _dt: number, cam: THREE.Vector3, fx: FxSink): void {
      const now = Math.max(0, time);
      for (const g of gears) {
        g.mesh.rotation.y = -turnAngle(g.tt, now, clock);
        if (g.anchor) {
          // Der Anker kippt bei jedem Ruck des Hemmungsrads hin und her.
          const k = Math.floor((now + g.tt.phase) / g.tt.period);
          const u = Math.min(1, ((now + g.tt.phase) % g.tt.period) / g.tt.on);
          const from = k % 2 === 0 ? 1 : -1;
          g.anchor.rotation.z = 0.12 * (from + (-2 * from) * (0.5 - 0.5 * Math.cos(Math.PI * u)));
        }
      }
      if (clock) {
        const m = clockMinute(clock, now);
        if (minute) minute.rotation.z = ((m - 90) * Math.PI) / 180;
        if (hour) hour.rotation.z = (clockHour(clock, now) * Math.PI) / 180;
        const hFrac = ((clockHour(clock, now) % 360) + 360) % 360 / 360;
        for (let k = 0; k < weights.length; k++) {
          const f = k === 0 ? hFrac : 1 - hFrac;
          weights[k].position.y = weightTop - 6 - f * 14;
        }
      }
      // Tor: Schranke und Lampe
      if (gate && arm) {
        const shut = planActive(gate.plan, now);
        const until = shut ? 0 : planUntil(gate.plan, now);
        const open = shut ? 0 : 1;
        const goal = open ? Math.PI / 2 - 0.15 : 0;
        arm.rotation.z += (goal - arm.rotation.z) * 0.12;
        const blink = !shut && until < 3 * 60 && Math.floor(seconds * 4) % 2 === 0;
        const state = shut ? 'r' : blink ? 'a' : until < 3 * 60 ? 'x' : 'g';
        if (state !== lastLamp) {
          lastLamp = state;
          lampCol('red', state === 'r' ? ROT : LAMPE_AUS);
          lampCol('amber', state === 'a' ? GELB : LAMPE_AUS);
          lampCol('green', state === 'g' || state === 'x' ? rgb(0x46ff7a) : LAMPE_AUS);
        }
      }
      // Glocke: Ausholen in der Ankündigung, Schlag zum Beginn der Böe, danach schwingt sie aus.
      if (wind) {
        const warn = gustWarning(wind, now);
        const gust = gustStrength(wind, now);
        hammer.rotation.z = warn > 0 ? -0.9 * Math.min(1, warn * 1.4) : gust > 0 ? 0.08 : 0;
        if (gust > 0 && now - lastStrike > 120) {
          lastStrike = now;
          // Staub aus dem Gebälk und von der Glocke
          if (Math.hypot(cam.x - GLOCKE.x, cam.z - GLOCKE.z) < 260) {
            for (let k = 0; k < (detail ? 14 : 6); k++) {
              const a = (k / 14) * Math.PI * 2;
              fx.puff(GLOCKE.x + Math.cos(a) * 3.6, GLOCKE.y - 5.5, GLOCKE.z + Math.sin(a) * 3.6, Math.cos(a) * 4, -1.5, Math.sin(a) * 4, 1.6, 1.8, 0xd8c9a8, 1.2, 3);
            }
          }
        }
        const since = (now - lastStrike) / 60;
        bell.rotation.z = since >= 0 && since < 6 ? Math.sin(since * 5.2) * 0.12 * Math.exp(-since * 0.7) : 0;
        if (since >= 0 && since < 1.4) {
          ring.visible = true;
          const r = 4 + since * 30;
          ring.scale.set(r, 1, r);
          ring.position.set(GLOCKE.x, GLOCKE.y - 14 + since * 1.5, GLOCKE.z);
          ringMat.opacity = 0.55 * (1 - since / 1.4);
        } else ring.visible = false;
      }
    },
    dispose(): void {
      for (const d of disposables) d.dispose();
    },
  };
}
