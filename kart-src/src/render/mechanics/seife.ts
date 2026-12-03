// Seifenwerk: Darstellung der Streckenmechanik.
//
// Feststehend: die Düsenfelder der Seifenblasen (Messingplatten mit runden Düsen), das Laugenbecken unter dem
// Blasenaufzug, die Trockenregale beiderseits der Schwamm-Kette, der Große Siedekessel am Kesselsteg (Kupfer, Gerüst mit
// Rührwerk), das Abfluss-Strudelbecken in der Wanne (Wasser, Trichter, Abfluss) und die Bodengitter der Schaumberge.
//
// Im Takt der Rennzeit (auf jedem Bildschirm gleich):
//   – Schaumberge (PULSE_FOAM): quellen aus ihrem Gitter, solange sie stehen; in der Vorwarnung blubbert es im Gitter;
//   – die Pusteringe schweben an ihrer Stelle (ein wenig wippend) und drehen sich;
//   – der Strudel dreht seine Spiralen zum Abfluss, das Rührwerk im Kessel dreht sich.
// Auf die Karts antwortend (observe): Wer in einer Seifenblase steckt, bekommt eine schillernde Blase um sich – sie
// wächst beim Einschließen und zerplatzt in Tropfen, wenn sie platzt.
//
// Dazu die Optik der Schwamm-Trampoline (registerTrampolineSkin 'schwamm'): ein gelber Schwamm mit Poren, unten eine
// grüne Scheuerschicht; als Insel auf Stelzen, an der Bande auf Konsolen. Und das Werksgelände, das world.ts und die
// Kulisse (life/seife.ts) teilen: Zaun, Kachelhöfe und die Farben des Werksbodens (seifeBoden).
//
// Technik: nur eingebaute Materialien, keine Lichtquellen, keine Texturen. Zeichenaufrufe: Feststehendes (Toon + Kontur),
// Flächen (unbeleuchtet), Strudel (unbeleuchtet, Farben je Bild), Schaum (je Berg ein Toon-Körper), Ringe (Toon + Kontur
// je Ring), Rührwerk, Blasen um die Karts (durchscheinend, je Kart eine).

import * as THREE from 'three';
import { BLASE_GRACE, BLASE_RADIUS, BLASE_RING_HALF, type Blase } from '../../game/blasen';
import { PULSE_FOAM, pulseCycle, type Pulse } from '../../game/mechanics';
import { rightX, rightZ, type Track } from '../../game/track';
import { KESSEL, WANNE } from '../../game/tracks/seife';
import type { RenderEntity } from '../../game/view';
import { MeshBuilder, mixRgb, seeded, shade, type RGB, type V3 } from '../build';
import type { FxSink } from '../fxApi';
import type { MechanicView } from '../mechanics';
import { addSmoothNormals, outlineMaterial, rgb, toonMaterial, withOutline } from '../toon';
import type { World } from '../world';
import { boxT, cylT, face, type Xform } from './machineKit';
import { registerTrampolineSkin, TrampolineCloth, type TrampolinePiece, type TrampolineSpec } from './trampolines';

// --- Farben ---------------------------------------------------------------------

const MESSING = rgb(0xd9b154);
const MESSING_D = rgb(0x9a7a32);
const DUESE = rgb(0x3a3046);
const KUPFER = rgb(0xd07a42);
const KUPFER_D = rgb(0xa45a2c);
const KUPFER_H = rgb(0xf0a868);
const STAHL = rgb(0x8a8ca8);
const STAHL_D = rgb(0x5e6078);
const BETON = rgb(0xe6e0ea);
const FLIESE = rgb(0xdff0f8);
const FLIESE_D = rgb(0xa8d0e4);
const LAUGE = rgb(0xb8f0d8);
const LAUGE_D = rgb(0x8fdcc0);
const SCHAUM = rgb(0xfff8fc);
const SCHAUM_ROSA = rgb(0xffe4f2);
const WASSER = rgb(0x7cc8ec);
const WASSER_H = rgb(0xd8f4ff);
const WASSER_D = rgb(0x3d86c0);
const GITTER = rgb(0x4a4058);
const REGAL = rgb(0xb98a5a);
const REGAL_D = rgb(0x8a6440);
const SEIFEN = [0xff8fc4, 0x8fd8ff, 0xc8f08a, 0xffd36a, 0xc8a8ff, 0xffb08a, 0xffffff].map(rgb);
const RING_FARBEN = [0xff6fb5, 0x5fd0ff, 0xffd24a];

/** Höhe des Strudelwassers (knapp unter der Wanne) und des Laugenbeckens. */
const STRUDEL_Y = WANNE.y - 0.7;
const LAUGE_Y = -0.6;
/** Östlicher Rand des Strudelbeckens (hinter dem Blasensteg). */
const STRUDEL_OST = WANNE.x + 27;
/** Innerer Halbmesser des Strudelbeckens (bis zur Innenkante der Wanne). */
const STRUDEL_R = WANNE.r - 8.6;

/** Punkt neben der Strecke: Abschnitt seg, seitlich lat, dy über der Fahrbahn. */
function P(t: Track, seg: number, lat: number, dy = 0): V3 {
  return [t.px[seg] + rightX(t, seg) * lat, t.py[seg] + lat * t.bank[seg] + dy, t.pz[seg] + rightZ(t, seg) * lat];
}

/** Abschnitt k Schritte hinter seg (auf demselben Weg). */
function ahead(t: Track, seg: number, k: number): number {
  let g = seg;
  for (let i = 0; i < k; i++) g = t.next[g];
  return g;
}

/** Ist (x, z) im Strudelbecken? (Landform, world.ts) */
export function inStrudel(x: number, z: number, margin = 0): boolean {
  return Math.hypot(x - WANNE.x, z - WANNE.z) < STRUDEL_R + margin && x < STRUDEL_OST + margin;
}

/**
 * Gelände des Seifenwerks (world.ts landCut): Das Strudelbecken in der Wanne und das Laugenbecken unter dem
 * Blasenaufzug liegen tiefer als ihre Umgebung (die Wanne selbst zieht das Gelände schon zu sich hinunter).
 */
export function seifeCut(t: Track): (x: number, z: number) => number {
  const b = t.blasen[0];
  const box = laugenbecken(t, b);
  return (x, z) => {
    if (inStrudel(x, z, 2)) return STRUDEL_Y - 3.5;
    const dx = x - box.cx;
    const dz = z - box.cz;
    const u = dx * box.ax + dz * box.az;
    const v = -dx * box.az + dz * box.ax;
    if (Math.abs(u) < box.hl + 2 && Math.abs(v) < box.hw + 2) return LAUGE_Y - 2.5;
    return Infinity;
  };
}

// --- Werksgelände: Zaun, Kachelhöfe, Bodenfarben -------------------------------------------------------------------

/** Werkszaun (life/seife.ts zeichnet ihn): ein Rechteck um das ganze Werk, innerhalb des ebenen Geländerasters. */
export const ZAUN = { x0: -400, x1: 150, z0: -370, z1: 276 } as const;

/** Art eines Kachelhofs – bestimmt die beiden Kachelfarben. */
export type HofArt = 'siede' | 'bad' | 'tank' | 'trocken';

/** Kachelhöfe des Werks: Rechtecke (x0, z0, x1, z1) in Weltkoordinaten. Die Kulisse stellt ihre Anlagen hinein. */
export const HOEFE: readonly { x0: number; z0: number; x1: number; z1: number; art: HofArt }[] = [
  // Siedehof: vor dem Siedehaus beiderseits der Start- und Zielgeraden (die Kupferkessel)
  { x0: -205, z0: 122, x1: -30, z1: 222, art: 'siede' },
  // Bad: rings um die Wanne und die Seifenbahn hinab
  { x0: -335, z0: 10, x1: -208, z1: 140, art: 'bad' },
  // Tankhof: die Laugen- und Öltanks
  { x0: -100, z0: -150, x1: -22, z1: -58, art: 'tank' },
  // Trockenhof: Trockenregale mit Seifenstücken
  { x0: -215, z0: -78, x1: -148, z1: 12, art: 'trocken' },
];

const KACHELN: Record<HofArt, [RGB, RGB]> = {
  siede: [rgb(0xfff4f8), rgb(0xf7a2c8)],
  bad: [rgb(0xffffff), rgb(0xaadff2)],
  tank: [rgb(0xfbf8ff), rgb(0xbca6f0)],
  trocken: [rgb(0xfffbea), rgb(0x9fdcae)],
};
/** Randstein um die Höfe und Werksstraße innen am Zaun. */
const RANDSTEIN = rgb(0xb7adcb);
const LAVENDEL_REIHE = rgb(0xc4b2f0);

/**
 * Farben des Werksbodens (world.ts, Gelände des Seifenwerks) – je Rasterfeld, beide Dreiecke eines Felds gleich:
 * warmes Pflaster als Plattenmuster, die Kachelhöfe im Schachbrett mit Randstein, innen am Zaun die Werksstraße,
 * vor dem Zaun Lavendel in Reihen. Was tiefer als der Werksboden liegt (Seifenbahn, Wanne, Becken) oder steil abfällt,
 * ist gekachelt wie ein Bad. g = Bodenfarben des Themas (ground): Lavendel, Pflaster hell, Kachelwand, Pflaster dunkel.
 * Aufruf je Dreieck mit dessen Mitte (x, z), mittlerer Höhe y und Steilheit up (1 = waagrecht).
 */
export function seifeBoden(g: readonly RGB[], x0: number, z0: number, cell: number): (x: number, z: number, y: number, up: number) => RGB {
  return (x, z, y, up) => {
    const ix = Math.floor((x - x0) / cell);
    const iz = Math.floor((z - z0) / cell);
    const cx = x0 + (ix + 0.5) * cell;
    const cz = z0 + (iz + 0.5) * cell;
    const chk = ((ix + iz) & 1) === 0;
    const aussen = Math.max(ZAUN.x0 - cx, cx - ZAUN.x1, ZAUN.z0 - cz, cz - ZAUN.z1);
    if (aussen > 0) return iz % 2 === 0 ? g[0] : LAVENDEL_REIHE;
    if (up < 0.8 || y < 0.8) return chk ? g[2] : KACHELN.bad[1];
    if (aussen > -cell) return RANDSTEIN;
    for (const h of HOEFE) if (cx > h.x0 && cx < h.x1 && cz > h.z0 && cz < h.z1) return KACHELN[h.art][chk ? 0 : 1];
    for (const h of HOEFE) if (cx > h.x0 - cell && cx < h.x1 + cell && cz > h.z0 - cell && cz < h.z1 + cell) return RANDSTEIN;
    return chk ? g[1] : g[3];
  };
}

/** Laugenbecken unter der Lücke des Blasenaufzugs: Mitte, Richtung längs, halbe Länge und Breite. */
function laugenbecken(t: Track, b: Blase): { cx: number; cz: number; ax: number; az: number; hl: number; hw: number } {
  // Von der Kante der Düsen bis zur Galerie: die Lücke auf dem Weg der Blase.
  let first = -1;
  let last = -1;
  for (let i = 0, g = b.seg; i * t.step < b.meters; i++, g = t.next[g]) {
    if ((t.edge[g] & 4) === 0) continue;
    if (first < 0) first = g;
    last = g;
  }
  if (first < 0) first = last = b.seg;
  const cx = (t.px[first] + t.px[last]) / 2;
  const cz = (t.pz[first] + t.pz[last]) / 2;
  const dx = t.px[last] - t.px[first];
  const dz = t.pz[last] - t.pz[first];
  const l = Math.hypot(dx, dz) || 1;
  return { cx, cz, ax: dx / l, az: dz / l, hl: l / 2 + 1, hw: 12 };
}

// --- Schwamm-Trampoline ---------------------------------------------------------------------------------------------

const SCHWAMM = rgb(0xffd458);
const SCHWAMM_D = rgb(0xe8b23a);
const PORE = rgb(0xc98f24);
const SCHEUER = rgb(0x4cba6a);
const SCHEUER_D = rgb(0x2f8f4e);

/** Poren im Schwamm: fester Zufall je Masche. */
function porig(spec: TrampolineSpec): (u: number, v: number) => RGB {
  return (u, v) => {
    const a = Math.floor(u * spec.length * 2.2);
    const b = Math.floor((v + 1) * spec.width * 1.1);
    const h = Math.sin(a * 12.9898 + b * 78.233 + spec.index * 3.7) * 43758.5453;
    const r = h - Math.floor(h);
    return r > 0.86 ? PORE : r > 0.6 ? SCHWAMM_D : SCHWAMM;
  };
}

registerTrampolineSkin('schwamm', (spec): TrampolinePiece => {
  const p = spec.tramp;
  const group = new THREE.Group();
  group.name = `Schwamm ${spec.index + 1}`;
  const cloth = new TrampolineCloth(spec, porig(spec));
  group.add(cloth.mesh);
  const mb = new MeshBuilder();
  const V = (u: number, v: number, lift: number): V3 => {
    const q = spec.at(u, v, lift);
    return [q.x, q.y, q.z];
  };
  const out = (u: number, v: number): V3 => {
    const a = spec.at(u, v, 1);
    const b = spec.at(u, v, 0);
    return [a.x - b.x, a.y - b.y, a.z - b.z];
  };
  const W = spec.width / 2;
  // Der Schwammrand: 0,45 m breit, oben weich gerundet (zwei Stufen), an den Enden 0,35 m.
  const fv = 0.45 / W;
  const eu = 0.35 / spec.length;
  const top = p.wall === 0 ? 0.22 : 0.3;
  // Unterkante: auf der Fahrbahn bündig, als Insel ein dicker Schwamm mit Scheuerschicht, an der Bande vor der Wand.
  const foot = p.island ? -0.7 : p.wall === 0 ? 0 : -0.15;
  const scrub = p.island ? -0.42 : p.wall === 0 ? 0.06 : 0.02;
  const steps = Math.max(2, Math.round(spec.length / 1.5));
  const along = (ua: number, ub: number, v: number, lift: number): V3 => {
    const a = V(ua, v, lift);
    const b = V(ub, v, lift);
    return [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  };
  for (const side of [-1, 1]) {
    const v0 = side;
    const v1 = side * (1 + fv);
    for (let k = 0; k < steps; k++) {
      const ua = -eu + ((1 + 2 * eu) * k) / steps;
      const ub = -eu + ((1 + 2 * eu) * (k + 1)) / steps;
      const up = out((ua + ub) / 2, side);
      const sideOut: V3 = [V(ua, v1, top)[0] - V(ua, v0, top)[0], V(ua, v1, top)[1] - V(ua, v0, top)[1], V(ua, v1, top)[2] - V(ua, v0, top)[2]];
      // Oben: die Kante gerundet (innen höher, außen eine Stufe tiefer)
      const vm = side * (1 + fv * 0.55);
      face(mb, V(ua, v0, top), V(ub, v0, top), V(ub, vm, top), V(ua, vm, top), up, SCHWAMM);
      face(mb, V(ua, vm, top), V(ub, vm, top), V(ub, v1, top - 0.08), V(ua, v1, top - 0.08), up, SCHWAMM_D);
      // Außen: Schwamm, darunter die grüne Scheuerschicht
      face(mb, V(ua, v1, scrub), V(ub, v1, scrub), V(ub, v1, top - 0.08), V(ua, v1, top - 0.08), sideOut, k % 2 === 0 ? SCHWAMM_D : SCHWAMM);
      if (scrub > foot) face(mb, V(ua, v1, foot), V(ub, v1, foot), V(ub, v1, scrub), V(ua, v1, scrub), sideOut, k % 2 === 0 ? SCHEUER : SCHEUER_D);
      const sideIn: V3 = [-sideOut[0], -sideOut[1], -sideOut[2]];
      face(mb, V(ua, v0, 0), V(ub, v0, 0), V(ub, v0, top), V(ua, v0, top), sideIn, SCHWAMM_D);
      // Poren an der Außenseite (nur mit Detail)
      if (spec.detail && (top - 0.08 - scrub) > 0.12) {
        const um = (ua + ub) / 2 + ((k * 7) % 3) * 0.01;
        const lm = (scrub + top - 0.08) / 2;
        const du = 0.07 / spec.length;
        const d = 0.012 * side;
        face(mb, V(um - du, v1 + d / W, lm - 0.05), V(um + du, v1 + d / W, lm - 0.05), V(um + du, v1 + d / W, lm + 0.05), V(um - du, v1 + d / W, lm + 0.05), sideOut, PORE);
      }
    }
  }
  for (const end of [0, 1]) {
    const ua = end === 0 ? -eu : 1;
    const ub = end === 0 ? 0 : 1 + eu;
    const up = out(end, 0);
    face(mb, V(ua, -1 - fv, top - 0.04), V(ub, -1 - fv, top - 0.04), V(ub, 1 + fv, top - 0.04), V(ua, 1 + fv, top - 0.04), up, SCHWAMM);
    const uo = end === 0 ? ua : ub;
    const ui = end === 0 ? ub : ua;
    const dir = along(ui, uo, 0, 0);
    face(mb, V(uo, -1 - fv, scrub), V(uo, 1 + fv, scrub), V(uo, 1 + fv, top - 0.04), V(uo, -1 - fv, top - 0.04), dir, SCHWAMM_D);
    if (scrub > foot) face(mb, V(uo, -1 - fv, foot), V(uo, 1 + fv, foot), V(uo, 1 + fv, scrub), V(uo, -1 - fv, scrub), dir, SCHEUER);
    face(mb, V(ui, -1, 0), V(ui, 1, 0), V(ui, 1, top - 0.04), V(ui, -1, top - 0.04), [-dir[0], -dir[1], -dir[2]], SCHWAMM_D);
  }
  // Insel: die Unterseite und Stelzen bis zum Boden; an der Bande: Konsolen.
  if (p.island) {
    face(mb, V(-eu, -1 - fv, foot), V(1 + eu, -1 - fv, foot), V(1 + eu, 1 + fv, foot), V(-eu, 1 + fv, foot), [0, -1, 0], SCHEUER_D);
    const legs: [number, number][] = [
      [0.08, -0.8],
      [0.08, 0.8],
      [0.92, -0.8],
      [0.92, 0.8],
    ];
    if (spec.length > 9) legs.push([0.5, -0.8], [0.5, 0.8]);
    for (const [u, v] of legs) {
      const q = spec.at(u, v, foot);
      const g = Math.max(q.y - 24, Math.min(q.y - 0.5, spec.groundY(q.x, q.z)));
      const T: Xform = (x, y, z) => [q.x + x, y, q.z + z];
      cylT(mb, T, 0, 0, 0.18, g, q.y, STAHL, STAHL_D, spec.detail ? 8 : 5);
    }
  } else if (p.wall !== 0) {
    const n = Math.max(2, Math.round(spec.length / 3));
    for (let k = 0; k <= n; k++) {
      const u = -eu + ((1 + 2 * eu) * k) / n;
      const q = spec.at(u, -1, -0.45);
      const r = spec.at(u, 1, -0.45);
      const T: Xform = (x, y, z) => [q.x + x, y, q.z + z];
      cylT(mb, T, 0, 0, 0.1, q.y - 0.3, r.y, STAHL, STAHL, 6);
    }
  }
  const geo = mb.build();
  const body = new THREE.Mesh(geo, toonMaterial({ vertexColors: true }));
  body.name = 'Schwammkörper';
  group.add(body);
  if (spec.detail) {
    addSmoothNormals(geo);
    const o = new THREE.Mesh(geo, outlineMaterial(0.04));
    o.name = 'outline';
    body.add(o);
  }
  return {
    group,
    update(dent, u, v) {
      cloth.setDent(dent, u, v);
    },
    dispose() {
      cloth.dispose();
      geo.dispose();
      (body.material as THREE.Material).dispose();
    },
  };
});

// --- Darstellung ----------------------------------------------------------------------------------------------------

/** Ein Schaumberg: Gitter am Boden (feststehend), Schaumkörper (wächst und fällt). */
interface Berg {
  p: Pulse;
  mesh: THREE.Mesh;
  /** Bodenpunkt und Richtung (für Blubbern in der Vorwarnung). */
  x: number;
  y: number;
  z: number;
}

/** Eine Blase um ein Kart. */
interface KartBlase {
  mesh: THREE.Mesh;
  /** Zuletzt gesehener Zustand: Ticks in der Blase, Lage. */
  was: number;
  x: number;
  y: number;
  z: number;
}

export function buildSeife(track: Track, detail: boolean, world: World): MechanicView {
  const t = track;
  const group = new THREE.Group();
  group.name = 'Seifenwerk';
  const disposables: { dispose(): void }[] = [];
  const toon = toonMaterial({ vertexColors: true });
  const flat = new THREE.MeshBasicMaterial({ vertexColors: true });
  disposables.push(toon, flat);
  const bau = new MeshBuilder();
  const boden = new MeshBuilder();
  const rnd = seeded(5150);
  const ground = (x: number, z: number): number => world.groundY(x, z);

  // --- Düsenfelder ---------------------------------------------------------------------------------------------
  for (const b of t.blasen) {
    const n = b.count;
    for (let k = 0; k < n; k++) {
      const g = ahead(t, b.seg, k);
      const h = b.half + 0.3;
      const m = b.lat;
      boden.quad(P(t, g, m - h, 0.02), P(t, g, m + h, 0.02), P(t, t.next[g], m + h, 0.02), P(t, t.next[g], m - h, 0.02), k % 2 === 0 ? MESSING : MESSING_D);
      // Düsen: dunkle Ringe in Reihen (je Abschnitt eine Reihe, versetzt)
      for (let l = -h + 0.9 + (k % 2) * 0.6; l < h - 0.5; l += 1.2) {
        const c = P(t, g, m + l, 0.04);
        const s = 0.32;
        const ax = t.tx[g] * s;
        const az = t.tz[g] * s;
        const rx = rightX(t, g) * s;
        const rz = rightZ(t, g) * s;
        boden.quad([c[0] - rx - ax, c[1], c[2] - rz - az], [c[0] + rx - ax, c[1], c[2] + rz - az], [c[0] + rx + ax, c[1], c[2] + rz + az], [c[0] - rx + ax, c[1], c[2] - rz + az], DUESE);
      }
    }
    // Pfosten mit Schild am Anfang des Felds: eine Seifenblase auf einem Messingrohr (rechts und links)
    for (const side of [-1, 1]) {
      const g = b.seg;
      const q = P(t, g, side * (t.wh[g] + 0.9), 0);
      const T: Xform = (x, y, z) => [q[0] + x, y, q[2] + z];
      cylT(bau, T, 0, 0, 0.12, q[1] - 0.3, q[1] + 3.4, MESSING_D, MESSING, 6);
      bau.add(new THREE.IcosahedronGeometry(0.55, 1), SCHAUM_ROSA, new THREE.Matrix4().makeTranslation(q[0], q[1] + 3.9, q[2]));
    }
  }

  // --- Laugenbecken unter dem Blasenaufzug ---------------------------------------------------------------------
  {
    const b = t.blasen[0];
    const box = laugenbecken(t, b);
    const T: Xform = (u, y, v) => [box.cx + box.ax * u - box.az * v, y, box.cz + box.az * u + box.ax * v];
    // (Oben knapp unter der Fahrbahn an der Düse: Die Stirnwand steht unter ihrem Ende.)
    const top = Math.min(t.py[b.seg] - 0.4, 1.6);
    const floor = LAUGE_Y - 2.4;
    // Wände (Fliesen, oben eine Kante) rings herum
    const hl = box.hl;
    const hw = box.hw;
    const wall = 0.6;
    boxT(bau, T, -hl - wall, hl + wall, floor, top, -hw - wall, -hw, FLIESE, { top: BETON });
    boxT(bau, T, -hl - wall, hl + wall, floor, top, hw, hw + wall, FLIESE, { top: BETON });
    boxT(bau, T, -hl - wall, -hl, floor, top, -hw, hw, FLIESE_D, { top: BETON });
    boxT(bau, T, hl, hl + wall, floor, top, -hw, hw, FLIESE_D, { top: BETON });
    // Lauge: hellgrün, darauf Schaumflocken
    const N = 10;
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < 4; j++) {
        const u0 = -hl + (2 * hl * i) / N;
        const u1 = -hl + (2 * hl * (i + 1)) / N;
        const v0 = -hw + (2 * hw * j) / 4;
        const v1 = -hw + (2 * hw * (j + 1)) / 4;
        boden.quad(T(u0, LAUGE_Y, v1), T(u1, LAUGE_Y, v1), T(u1, LAUGE_Y, v0), T(u0, LAUGE_Y, v0), (i + j) % 2 === 0 ? LAUGE : LAUGE_D);
      }
    }
    for (let k = 0; k < (detail ? 26 : 12); k++) {
      const u = (rnd() * 2 - 1) * (hl - 2);
      const v = (rnd() * 2 - 1) * (hw - 2);
      const r = 0.6 + rnd() * 1.4;
      const c = T(u, LAUGE_Y, v);
      bau.add(new THREE.SphereGeometry(r, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), rnd() < 0.5 ? SCHAUM : SCHAUM_ROSA, new THREE.Matrix4().makeScale(1, 0.45, 1).premultiply(new THREE.Matrix4().makeTranslation(c[0], c[1] - 0.05, c[2])));
    }
  }

  // --- Trockenregale beiderseits der Schwamm-Kette -------------------------------------------------------------
  {
    const islands = t.trampolines.filter((k) => k.island);
    if (islands.length > 0) {
      const a = islands[0].seg;
      const z = islands[islands.length - 1];
      const e = ahead(t, z.seg, z.count);
      // Regale: je Seite eine Reihe Türme (8 m breit, 4 m tief), alle 9 m, vom Anfang bis zum Ende der Kette.
      for (const side of [-1, 1]) {
        for (let g = a, n = 0; n < 200; n++, g = ahead(t, g, 9)) {
          const q = P(t, g, side * 13, 0);
          const yTop = t.py[g] - 1.5;
          const y0 = ground(q[0], q[2]) - 0.5;
          const rot = Math.atan2(t.tx[g], t.tz[g]);
          const c = Math.cos(rot);
          const s = Math.sin(rot);
          const T: Xform = (x, y, zz) => [q[0] + x * c + zz * s, y, q[2] - x * s + zz * c];
          // Pfosten und Böden
          for (const px of [-4, 4]) for (const pz of [-2, 2]) boxT(bau, T, px - 0.2, px + 0.2, y0, yTop + 1, pz - 0.2, pz + 0.2, REGAL_D);
          for (let y = y0 + 2; y < yTop + 0.5; y += 2.6) {
            boxT(bau, T, -4.2, 4.2, y, y + 0.25, -2.2, 2.2, REGAL);
            // Seifenstücke auf dem Boden: kleine bunte Quader in Reihen
            for (let k = 0; k < (detail ? 8 : 4); k++) {
              const sx = -3.6 + (7.2 * (k + 0.5)) / (detail ? 8 : 4);
              const col = SEIFEN[Math.floor(rnd() * SEIFEN.length)];
              boxT(bau, T, sx - 0.35, sx + 0.35, y + 0.25, y + 0.65, -1.4, 1.4, col, { top: shade(col, 1.08) });
            }
          }
          if (g === e || segBetween(t, a, e, g) === false) break;
        }
      }
    }
  }

  // --- Großer Siedekessel --------------------------------------------------------------------------------------
  let paddle: THREE.Group | null = null;
  const kesselDomes: THREE.Mesh[] = [];
  {
    const K = KESSEL;
    const T: Xform = (x, y, z) => [K.x + x, y, K.z + z];
    const g0 = ground(K.x, K.z) - 0.5;
    const sides = detail ? 28 : 18;
    cylT(bau, T, 0, 0, K.r, g0, K.rim - 0.35, KUPFER, undefined, sides);
    // Bänder und Rand
    cylT(bau, T, 0, 0, K.r + 0.15, g0 + 1.2, g0 + 1.6, KUPFER_D, undefined, sides);
    cylT(bau, T, 0, 0, K.r + 0.25, K.rim - 0.35, K.rim, KUPFER_H, KUPFER_H, sides, 'top');
    // Nieten (mit Detail)
    if (detail) {
      for (let k = 0; k < 36; k++) {
        const a = (k / 36) * Math.PI * 2;
        bau.box(K.x + Math.cos(a) * (K.r + 0.2), K.rim - 1.0, K.z + Math.sin(a) * (K.r + 0.2), 0.22, 0.22, 0.22, KUPFER_D);
      }
    }
    // Seifenschaum im Kessel (unbeleuchtet hell, rosa getupft)
    const sy = K.rim - 0.45;
    for (let k = 0; k < sides; k++) {
      const a0 = (k / sides) * Math.PI * 2;
      const a1 = ((k + 1) / sides) * Math.PI * 2;
      boden.tri([K.x, sy, K.z], [K.x + Math.cos(a1) * K.r, sy, K.z + Math.sin(a1) * K.r], [K.x + Math.cos(a0) * K.r, sy, K.z + Math.sin(a0) * K.r], k % 3 === 0 ? SCHAUM_ROSA : SCHAUM);
    }
    // Gerüst über dem Kessel: zwei Beine (Nord und Süd), Querträger, Motor
    const leg = K.r + 2.5;
    const beam = K.rim + 9;
    for (const s of [-1, 1]) {
      boxT(bau, T, -0.5, 0.5, ground(K.x, K.z + s * leg) - 0.5, beam, s * leg - 0.5, s * leg + 0.5, STAHL, { top: STAHL_D });
    }
    boxT(bau, T, -0.6, 0.6, beam, beam + 1.1, -leg - 0.6, leg + 0.6, STAHL_D, { top: STAHL });
    boxT(bau, T, -1.4, 1.4, beam - 2.4, beam, -1.6, 1.6, rgb(0xff8fc4), { top: rgb(0xffb5d8) });
    // Rührwerk: Welle und zwei Paddel, dreht sich
    const pm = new MeshBuilder();
    const PT: Xform = (x, y, z) => [x, y, z];
    cylT(pm, PT, 0, 0, 0.3, sy - 1, beam - 2.4, STAHL_D, STAHL, 8);
    for (const s of [-1, 1]) boxT(pm, PT, s * 1, s * (K.r - 2), sy - 0.8, sy + 0.9, -0.25, 0.25, STAHL, { top: STAHL_D });
    const pgeo = pm.build();
    const pmesh = new THREE.Mesh(pgeo, toon);
    if (detail) withOutline(pmesh, 0.05);
    paddle = new THREE.Group();
    paddle.position.set(K.x, 0, K.z);
    paddle.add(pmesh);
    group.add(paddle);
    disposables.push(pgeo);
    // Blubbernde Kuppeln im Schaum
    const dome = new THREE.SphereGeometry(1, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2);
    disposables.push(dome);
    for (let k = 0; k < (detail ? 6 : 3); k++) {
      const m = new THREE.Mesh(dome, toonMaterial({ color: k % 2 === 0 ? 0xfff6fb : 0xffe0f0 }));
      const a = rnd() * Math.PI * 2;
      const r = 3 + rnd() * (K.r - 5);
      m.position.set(K.x + Math.cos(a) * r, sy, K.z + Math.sin(a) * r);
      m.userData.phase = rnd() * 3;
      group.add(m);
      kesselDomes.push(m);
      disposables.push(m.material as THREE.Material);
    }
  }

  // --- Abfluss-Strudel -----------------------------------------------------------------------------------------
  // Wasser im Becken (Polargitter um die Mitte, östlich bis hinter den Blasensteg), Trichter zum Abfluss. Die Farben
  // laufen jedes Bild als Spiralen zur Mitte.
  const swirl = (() => {
    const W = WANNE;
    const NR = detail ? 12 : 7;
    const NA = detail ? 48 : 28;
    const pos: number[] = [];
    const meta: number[] = []; // je Ecke: Winkel, Halbmesser
    const R0 = 5;
    const vert = (a: number, r: number): void => {
      let x = W.x + Math.cos(a) * r;
      const z = W.z + Math.sin(a) * r;
      // Ostrand: abgeschnitten an der Beckenwand
      x = Math.min(x, STRUDEL_OST);
      // Trichter: innerhalb von R0 sinkt das Wasser zum Abfluss
      const y = r < R0 ? STRUDEL_Y - (1 - r / R0) ** 1.4 * 3.2 : STRUDEL_Y - Math.max(0, (R0 * 2 - r) / (R0 * 2)) * 0.25;
      pos.push(x, y, z);
      meta.push(a, r);
    };
    const rad = (k: number): number => (k === 0 ? 1.2 : 1.2 + ((STRUDEL_R + 1.5 - 1.2) * (k / NR) ** 1.25));
    for (let i = 0; i < NA; i++) {
      const a0 = (i / NA) * Math.PI * 2;
      const a1 = ((i + 1) / NA) * Math.PI * 2;
      for (let k = 0; k < NR; k++) {
        const r0 = rad(k);
        const r1 = rad(k + 1);
        // gegen den Uhrzeigersinn von oben
        vert(a0, r0);
        vert(a1, r1);
        vert(a1, r0);
        vert(a0, r0);
        vert(a0, r1);
        vert(a1, r1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const col = new THREE.BufferAttribute(new Float32Array(pos.length), 3).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('color', col);
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    mesh.name = 'Strudel';
    group.add(mesh);
    disposables.push(geo, mesh.material as THREE.Material);
    // Abfluss: ein dunkles Loch mit Messinggitter
    const T: Xform = (x, y, z) => [W.x + x, y, W.z + z];
    cylT(bau, T, 0, 0, 1.25, STRUDEL_Y - 3.6, STRUDEL_Y - 3.25, DUESE, DUESE, 10, 'top');
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI;
      bau.box(W.x, STRUDEL_Y - 3.2, W.z, 2.4 * Math.abs(Math.cos(a)) + 0.12, 0.08, 2.4 * Math.abs(Math.sin(a)) + 0.12, MESSING, a);
    }
    // Beckenrand im Osten (hinter dem Blasensteg): eine gekachelte Mauer
    const z0 = W.z - Math.sqrt(Math.max(0, (STRUDEL_R + 1.5) ** 2 - (STRUDEL_OST - W.x) ** 2));
    const z1 = 2 * W.z - z0;
    const top = ground(STRUDEL_OST + 3, W.z) + 0.6;
    bau.box(STRUDEL_OST + 0.4, (STRUDEL_Y - 3 + top) / 2, W.z, 0.8, top - STRUDEL_Y + 3, z1 - z0, FLIESE, 0, BETON);
    return { geo, col, meta, N: pos.length / 3 };
  })();

  // --- Schaumberge ---------------------------------------------------------------------------------------------
  const berge: Berg[] = [];
  {
    const puff = new MeshBuilder();
    // Ein Schaumberg: gestapelte Kugeln, oben rosa getupft (Halbmesser etwa 2,6 m, Höhe 3 m bei voller Größe)
    const kugeln: [number, number, number, number, RGB][] = [
      [0, 0.6, 0, 1.5, SCHAUM],
      [1.2, 0.5, 0.4, 1.1, SCHAUM],
      [-1.1, 0.5, -0.5, 1.15, SCHAUM_ROSA],
      [0.3, 0.45, -1.2, 1.0, SCHAUM],
      [-0.4, 0.45, 1.2, 1.0, SCHAUM],
      [0.2, 1.7, 0.1, 1.05, SCHAUM],
      [-0.3, 2.5, -0.2, 0.7, SCHAUM_ROSA],
    ];
    for (const [x, y, z, r, c] of kugeln) puff.add(new THREE.IcosahedronGeometry(r, detail ? 1 : 0), c, new THREE.Matrix4().makeTranslation(x, y, z));
    const geo = puff.build();
    disposables.push(geo);
    for (const p of t.pulses) {
      if (p.kind !== PULSE_FOAM) continue;
      const m = new THREE.Mesh(geo, toon);
      if (detail) withOutline(m, 0.05);
      m.position.set(p.x, p.y, p.z);
      m.rotation.y = rnd() * Math.PI * 2;
      m.visible = false;
      group.add(m);
      berge.push({ p, mesh: m, x: p.x, y: p.y, z: p.z });
      // Bodengitter: dunkles Viereck mit hellen Stäben
      const g = p.seg;
      const s = 1.5;
      const ax = t.tx[g];
      const az = t.tz[g];
      const rx = rightX(t, g);
      const rz = rightZ(t, g);
      const Q = (u: number, v: number, dy: number): V3 => [p.x + ax * u + rx * v, p.y + dy, p.z + az * u + rz * v];
      boden.quad(Q(-s, -s, 0.03), Q(-s, s, 0.03), Q(s, s, 0.03), Q(s, -s, 0.03), GITTER);
      for (let k = -2; k <= 2; k++) boden.quad(Q(-s, k * 0.6 - 0.07, 0.05), Q(-s, k * 0.6 + 0.07, 0.05), Q(s, k * 0.6 + 0.07, 0.05), Q(s, k * 0.6 - 0.07, 0.05), STAHL);
    }
  }

  // --- Pusteringe ----------------------------------------------------------------------------------------------
  const ringe: { mesh: THREE.Mesh; y: number; phase: number }[] = [];
  {
    const torus = new THREE.TorusGeometry(BLASE_RING_HALF + 0.5, 0.22, 8, detail ? 28 : 16);
    disposables.push(torus);
    let n = 0;
    for (const b of t.blasen) {
      for (const r of b.rings) {
        const g = ahead(t, b.seg, Math.round(r.m / t.step));
        const q = P(t, g, r.lat, 0);
        const m = new THREE.Mesh(torus, toonMaterial({ color: RING_FARBEN[n % RING_FARBEN.length], emissive: RING_FARBEN[n % RING_FARBEN.length], emissiveIntensity: 0.25 }));
        disposables.push(m.material as THREE.Material);
        if (detail) withOutline(m, 0.06);
        m.position.set(q[0], r.y, q[2]);
        m.rotation.y = Math.atan2(t.tx[g], t.tz[g]);
        group.add(m);
        ringe.push({ mesh: m, y: r.y, phase: n * 1.7 });
        n++;
      }
    }
  }

  // --- Blasen um die Karts -------------------------------------------------------------------------------------
  const blasen = new Map<number, KartBlase>();
  const kugel = new THREE.SphereGeometry(BLASE_RADIUS, detail ? 20 : 12, detail ? 14 : 8);
  // Schillern: Eckenfarben von Rosa über Gelb zu Hellblau, je nach Höhe und Seite.
  {
    const p = kugel.getAttribute('position');
    const c = new Float32Array(p.count * 3);
    const a = rgb(0xffb8e0);
    const b = rgb(0xfff2a8);
    const d = rgb(0xa8e8ff);
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) / BLASE_RADIUS;
      const x = p.getX(i) / BLASE_RADIUS;
      const k = (y + x * 0.5 + 1.5) / 3;
      const m = k < 0.5 ? mixRgb(a, b, k * 2) : mixRgb(b, d, (k - 0.5) * 2);
      c[i * 3] = m[0];
      c[i * 3 + 1] = m[1];
      c[i * 3 + 2] = m[2];
    }
    kugel.setAttribute('color', new THREE.BufferAttribute(c, 3));
  }
  const haut = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.32, depthWrite: false });
  const glanz = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false });
  const glanzGeo = new THREE.SphereGeometry(0.32, 8, 6);
  disposables.push(kugel, haut, glanz, glanzGeo);
  const kartBlase = (slot: number): KartBlase => {
    let k = blasen.get(slot);
    if (!k) {
      const mesh = new THREE.Mesh(kugel, haut);
      mesh.renderOrder = 3;
      const hl = new THREE.Mesh(glanzGeo, glanz);
      hl.position.set(-0.8, 1.1, -0.6);
      hl.scale.set(1, 0.6, 1);
      mesh.add(hl);
      mesh.visible = false;
      group.add(mesh);
      k = { mesh, was: 0, x: 0, y: 0, z: 0 };
      blasen.set(slot, k);
    }
    return k;
  };

  // --- Strömung in der Wanne: helle Schlieren ziehen mit dem Wasser ------------------------------------------
  const strom = (() => {
    const items: { segs: number[]; along: number; across: number; lat0: number; lat1: number; u0: number; v0: number }[] = [];
    for (const b of t.belts) {
      if (b.swim) continue;
      const segs: number[] = [];
      for (let i = 0, g = b.first; i < b.count; i++, g = t.next[g]) segs.push(g);
      const n = Math.max(2, Math.round((b.count * (b.lat1 - b.lat0)) / (detail ? 9 : 20)));
      for (let k = 0; k < n; k++) items.push({ segs, along: b.along, across: b.across, lat0: b.lat0, lat1: b.lat1, u0: rnd() * b.count, v0: rnd() * (b.lat1 - b.lat0) });
    }
    if (items.length === 0) return null;
    const pos = new Float32Array(items.length * 6 * 3);
    const geo = new THREE.BufferGeometry();
    const attr = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', attr);
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xe8f8ff, transparent: true, opacity: 0.75, depthWrite: false }));
    mesh.name = 'Strömung';
    mesh.frustumCulled = false;
    group.add(mesh);
    disposables.push(geo, mesh.material as THREE.Material);
    const write = (seconds: number): void => {
      let o = 0;
      const put = (p: V3): void => {
        pos[o++] = p[0];
        pos[o++] = p[1];
        pos[o++] = p[2];
      };
      for (const it of items) {
        const n = it.segs.length;
        const w = it.lat1 - it.lat0;
        let u = (it.u0 + (it.along * seconds) / t.step) % n;
        if (u < 0) u += n;
        let v = (it.v0 + it.across * seconds) % w;
        if (v < 0) v += w;
        const i = Math.min(n - 2, Math.floor(u));
        const g = it.segs[i];
        const f = u - i;
        const a = P(t, g, it.lat0 + v, 0.05);
        const b = P(t, it.segs[i + 1], it.lat0 + v, 0.05);
        const c: V3 = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
        // Richtung der Strömung (längs und quer), Länge nach Tempo; an den Enden des Bands schmal
        const sp = Math.hypot(it.along, it.across) || 1;
        const dx = (t.tx[g] * it.along + rightX(t, g) * it.across) / sp;
        const dz = (t.tz[g] * it.along + rightZ(t, g) * it.across) / sp;
        const fade = Math.min(1, u / 3, (n - u) / 3, v / 0.8, (w - v) / 0.8);
        const L = (0.6 + sp * 0.35) * fade;
        const W = 0.13 * fade;
        const p0: V3 = [c[0] - dx * L - dz * W, c[1], c[2] - dz * L + dx * W];
        const p1: V3 = [c[0] - dx * L + dz * W, c[1], c[2] - dz * L - dx * W];
        const p2: V3 = [c[0] + dx * L + dz * W, c[1], c[2] + dz * L - dx * W];
        const p3: V3 = [c[0] + dx * L - dz * W, c[1], c[2] + dz * L + dx * W];
        put(p0);
        put(p2);
        put(p1);
        put(p0);
        put(p3);
        put(p2);
      }
      attr.needsUpdate = true;
    };
    return { write };
  })();

  // --- Feststehendes zusammenfassen ----------------------------------------------------------------------------
  if (!bau.empty) {
    const geo = bau.build();
    const mesh = new THREE.Mesh(geo, toon);
    if (detail) withOutline(mesh, 0.05);
    group.add(mesh);
    disposables.push(geo);
  }
  if (!boden.empty) {
    const geo = boden.build();
    group.add(new THREE.Mesh(geo, flat));
    disposables.push(geo);
  }

  return {
    group,
    update(time, seconds) {
      // Schaumberge: quellen schnell auf, stehen, sinken am Ende zusammen; in der Vorwarnung ein kleiner, blubbernder Hügel.
      for (const b of berge) {
        const c = pulseCycle(b.p, time);
        let k = 0;
        if (c < b.p.on) {
          const grow = Math.min(1, c / 14);
          const sink = Math.min(1, (b.p.on - c) / 18);
          k = Math.min(grow, sink) * (1 + 0.04 * Math.sin(seconds * 9 + b.x));
        } else if (c >= b.p.period - b.p.warn) {
          const w = (c - (b.p.period - b.p.warn)) / b.p.warn;
          k = 0.12 + 0.2 * w + 0.05 * Math.sin(seconds * 14 + b.z);
        }
        b.mesh.visible = k > 0.02;
        if (b.mesh.visible) b.mesh.scale.set(0.6 + 0.4 * k, k, 0.6 + 0.4 * k);
      }
      // Pusteringe: wippen und drehen sich (die Mitte bleibt, wo die Physik den Ring hat)
      for (const r of ringe) {
        r.mesh.position.y = r.y + Math.sin(seconds * 1.8 + r.phase) * 0.08;
        r.mesh.rotation.z = seconds * 0.9 + r.phase;
      }
      // Rührwerk und Kuppeln im Kessel
      if (paddle) paddle.rotation.y = seconds * 0.5;
      for (const m of kesselDomes) {
        const ph = ((seconds + (m.userData.phase as number)) % 3) / 3;
        const s = ph < 0.8 ? 0.4 + ph * 1.6 : (1 - ph) * 8;
        m.scale.set(s, s * 0.7, s);
      }
      // Strudel: Spiralen laufen zur Mitte
      const col = swirl.col.array as Float32Array;
      const turn = seconds * 1.4;
      for (let i = 0; i < swirl.N; i++) {
        const a = swirl.meta[i * 2];
        const r = swirl.meta[i * 2 + 1];
        const s = Math.sin(a * 3 + r * 0.35 + turn * (1 + 6 / (r + 3)));
        const deep = Math.min(1, r / 8);
        const c = s > 0.55 ? WASSER_H : s > -0.2 ? WASSER : WASSER_D;
        const k = 0.55 + 0.45 * deep;
        col[i * 3] = c[0] * k;
        col[i * 3 + 1] = c[1] * k;
        col[i * 3 + 2] = c[2] * k;
      }
      swirl.col.needsUpdate = true;
      strom?.write(seconds);
    },
    observe(karts: readonly RenderEntity[], _dt: number, fx: FxSink) {
      const seen = new Set<number>();
      for (const e of karts) {
        seen.add(e.slot);
        const k = blasen.get(e.slot);
        if (e.blase > 0) {
          const b = kartBlase(e.slot);
          const s = Math.min(1, 0.35 + (0.65 * e.blase) / BLASE_GRACE);
          b.mesh.visible = true;
          b.mesh.scale.setScalar(s);
          b.mesh.position.set(e.x, e.y + 0.9, e.z);
          b.mesh.rotation.y = e.blase * 0.02;
          b.was = e.blase;
          b.x = e.x;
          b.y = e.y + 0.9;
          b.z = e.z;
        } else if (k && k.mesh.visible) {
          k.mesh.visible = false;
          // Geplatzt: Tropfen fliegen nach allen Seiten, ein kleiner Schaumwölkchen-Ring
          if (k.was > 0) {
            for (let i = 0; i < 14; i++) {
              const a = (i / 14) * Math.PI * 2;
              const u = Math.sin(i * 1.7) * 0.6;
              fx.spark(k.x + Math.cos(a) * BLASE_RADIUS, k.y + u * BLASE_RADIUS, k.z + Math.sin(a) * BLASE_RADIUS, Math.cos(a) * 4, 1.5 + u * 3, Math.sin(a) * 4, 0.45, 0.28, i % 3 === 0 ? 0xffd0ee : i % 3 === 1 ? 0xcff4ff : 0xfff6c0, 6);
            }
            for (let i = 0; i < 5; i++) fx.puff(k.x, k.y, k.z, Math.cos(i * 1.26) * 2, 0.6, Math.sin(i * 1.26) * 2, 0.5, 0.7, 0xfff8fc, 1.6, -1);
          }
          k.was = 0;
        }
      }
      for (const [slot, k] of blasen) if (!seen.has(slot)) k.mesh.visible = false;
    },
    dispose() {
      for (const d of disposables) d.dispose();
      for (const k of blasen.values()) group.remove(k.mesh);
    },
  };
}

/** Liegt g auf dem Weg von a bis e (Abschnitte derselben Strecke, vorwärts)? */
function segBetween(t: Track, a: number, e: number, g: number): boolean {
  let x = a;
  for (let i = 0; i < 2000; i++) {
    if (x === g) return true;
    if (x === e) return false;
    x = t.next[x];
  }
  return false;
}
