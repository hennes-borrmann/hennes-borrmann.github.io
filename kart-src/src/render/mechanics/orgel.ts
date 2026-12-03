// Orgelwerk: Darstellung der Mechanik (game/tracks/orgel.ts, game/orgel.ts).
//
//   – Pauken: die Optik „pauke“ für die Trampoline der Strecke (registerTrampolineSkin) – ein rundes Fell aus hellem
//     Kalbsleder in einem breiten Kupferreifen, rundum Spannschrauben mit Messinggriffen; ein langes Tuch trägt mehrere
//     Pauken nebeneinander (je Fell rund, dazwischen dunkle Zwickel). Als Insel über dem Orchestergraben hängt unter jeder
//     der Kupferkessel auf einer Säule, an der Bande steht er hinter dem Fell. Federt ein Kart, dellt das Fell ein, und
//     der Reifen schwirrt (Wirbel).
//   – Tastenbrücke: Reihen aus fünf riesigen Tasten über die Fahrbahn, Elfenbein und Ebenholz je nach Ton (game/orgel.ts
//     tastenTon). Fährt ein Kart darüber, sinkt die Taste unter ihm und leuchtet warm auf; danach federt sie zurück.
//   – Registerzug: an der Mündung des Windschachts eine Schleife (ein langes Brett mit Windlöchern), die im Takt in den
//     Boden fährt, wenn der Register gezogen ist; daneben der große Registerknopf, der herausfährt, und Lampen:
//     grün offen, rot zu, gelb im Takt der letzten vier Schläge vor dem Ziehen (Einzählen) und der letzten zwei vor dem
//     Einfahren.
//   – Windschacht: Pfeifen stehen im Schacht. Bevor sie blasen, holen sie Luft (sie ziehen sich zusammen, Staub zittert
//     und wird hineingesogen); solange sie blasen, strömt der Wind sichtbar nach oben (Windsäulen, Wolken aus Luft).
//
// Alles im Takt der Rennzeit (game/mechanics.ts: planActive, pipeBlowing, pipeBreath) – auf jedem Bildschirm gleich.
// Technik: nur eingebaute Materialien, keine Lichtquellen, keine Texturen, kein eigener Shader.
// Zeichenaufrufe: Tasten 1 (+ Kontur), Schleife 1 (+ Kontur), Knopf 1, Feststehendes 1 (+ Kontur), Lampen 1,
// Pfeifen im Schacht 1 (+ Kontur), Windsäulen 1 = 7 (mit Detail 11); je Pauke 2 (+ 1 Kontur).

import * as THREE from 'three';
import { planActive, pipeBlowing, pipeBreath, pipeCycle, type Gate, type Pipe } from '../../game/mechanics';
import { tasteAt, tastenTon, tastenfeld, type Tastenfeld } from '../../game/orgel';
import { EDGE_GAP, proj, projectOnTrack, rightX, rightZ, type Track } from '../../game/track';
import { REGISTER, TAKT } from '../../game/tracks/orgel';
import type { RenderEntity } from '../../game/view';
import { MeshBuilder, mixRgb, seeded, shade, type RGB, type V3 } from '../build';
import type { FxSink } from '../fxApi';
import type { MechanicView } from '../mechanics';
import { addSmoothNormals, outlineMaterial, rgb, toonMaterial, withOutline } from '../toon';
import type { World } from '../world';
import { cylT, face, type Xform } from './machineKit';
import { TrampolineCloth, registerTrampolineSkin, type TrampolinePiece, type TrampolineSpec } from './trampolines';

// --- Farben ---------------------------------------------------------------------------------------------------------

const FELL = rgb(0xf0e2c2);
const FELL_RAND = rgb(0xd8c49c);
const FELL_MITTE = rgb(0xe2cfa6);
/** Zwickel zwischen den runden Fellen einer Pauken-Reihe. */
const ZWICKEL = rgb(0x2a1a12);
const KUPFER = rgb(0xc8743a);
const KUPFER_HELL = rgb(0xe89a5a);
const KUPFER_D = rgb(0x8e4a22);
const EISEN = rgb(0x3a3236);
const MESSING = rgb(0xe0b04a);
const ELFENBEIN = rgb(0xf4ead2);
const ELFENBEIN_D = rgb(0xcfc2a2);
const EBENHOLZ = rgb(0x2a201c);
const EBENHOLZ_D = rgb(0x17110e);
const LICHT = rgb(0xffb64a);
const EICHE = rgb(0x8a5a34);
const EICHE_D = rgb(0x5e3a20);
const NUSS = rgb(0x4a2c1a);
const ZINN = rgb(0xc4c8cc);
const ZINN_D = rgb(0x8c9096);
const MUND = rgb(0x1c1416);
const PORZELLAN = rgb(0xf6f0e2);
const LAMPE_AUS: RGB = [0.1, 0.07, 0.06];
const ROT = rgb(0xff3a2a);
const GRUEN = rgb(0x46ff7a);
const GELB = rgb(0xffc23a);

/** Punkt auf Abschnitt seg, seitlich lat (auf der geneigten Fahrbahn), dy darüber. */
function at(t: Track, seg: number, lat: number, dy = 0): V3 {
  return [t.px[seg] + rightX(t, seg) * lat, t.py[seg] + lat * t.bank[seg] + dy, t.pz[seg] + rightZ(t, seg) * lat];
}

// --- Pauke ----------------------------------------------------------------------------------------------------------

function buildPauke(spec: TrampolineSpec): TrampolinePiece {
  const p = spec.tramp;
  const group = new THREE.Group();
  group.name = `Pauke ${spec.index + 1}`;
  const L = spec.length;
  const W = spec.width / 2;
  // Ein langes Tuch trägt mehrere Pauken nebeneinander, jede mit rundem Fell – eine Pauke ist rund, kein Brett.
  const nd = Math.max(1, Math.round(L / spec.width));
  /** Pauke d: Mitte längs (u); Halbmesser längs (in u). */
  const uc = (d: number): number => (d + 0.5) / nd;
  const ur = 0.5 / nd;
  /** Rand des Fells von Pauke d beim Winkel a (scale > 1: weiter draußen). */
  const rim = (d: number, a: number, scale = 1): [number, number] => [uc(d) + ur * scale * Math.cos(a), scale * Math.sin(a)];
  const drumOf = (u: number): number => Math.min(nd - 1, Math.max(0, Math.floor(u * nd)));
  // Fell: hell, zum Rand etwas dunkler, in der Mitte ein matter Fleck; zwischen den runden Fellen dunkle Zwickel.
  const cloth = new TrampolineCloth(spec, (u, v) => {
    const d = drumOf(u);
    const r = ((u - uc(d)) / ur) ** 2 + v * v;
    if (r > 1) return ZWICKEL;
    if (r > 0.78) return FELL_RAND;
    if (((u - uc(d)) * L) ** 2 + (v * W) ** 2 < Math.min(0.8, W * 0.3) ** 2) return FELL_MITTE;
    return FELL;
  });
  group.add(cloth.mesh);

  const mb = new MeshBuilder();
  const n = spec.detail ? 32 : 16;
  const V = (u: number, v: number, lift: number): V3 => {
    const q = spec.at(u, v, lift);
    return [q.x, q.y, q.z];
  };
  const up = (u: number, v: number): V3 => {
    const a = spec.at(u, v, 1);
    const b = spec.at(u, v, 0);
    return [a.x - b.x, a.y - b.y, a.z - b.z];
  };
  // Reifen: ein breites Kupferband rund um jedes Fell, oben eine Messingkante – von weitem der helle Ring der Pauke.
  const hoopOut = 1 + 0.34 / Math.max(1, W);
  const top = p.wall === 0 ? 0.3 : 0.36;
  for (let d = 0; d < nd; d++) {
    const c0 = spec.at(uc(d), 0, 0);
    const outward = (u: number, v: number): V3 => {
      const a = spec.at(u, v, 0);
      return [a.x - c0.x, a.y - c0.y, a.z - c0.z];
    };
    for (let k = 0; k < n; k++) {
      const a0 = (k / n) * Math.PI * 2;
      const a1 = ((k + 1) / n) * Math.PI * 2;
      const [u0, v0] = rim(d, a0);
      const [u1, v1] = rim(d, a1);
      const [uo0, vo0] = rim(d, a0, hoopOut);
      const [uo1, vo1] = rim(d, a1, hoopOut);
      const [um, vm] = rim(d, (a0 + a1) / 2);
      const out = outward(um, vm);
      const inn: V3 = [-out[0], -out[1], -out[2]];
      face(mb, V(u0, v0, -0.05), V(u1, v1, -0.05), V(u1, v1, top), V(u0, v0, top), inn, k % 2 ? KUPFER : KUPFER_HELL);
      face(mb, V(u0, v0, top), V(u1, v1, top), V(uo1, vo1, top), V(uo0, vo0, top), up(um, vm), MESSING);
      face(mb, V(uo0, vo0, -0.35), V(uo1, vo1, -0.35), V(uo1, vo1, top), V(uo0, vo0, top), out, k % 2 ? KUPFER : KUPFER_D);
    }
    // Spannschrauben rund um den Reifen: Eisenstangen vom Kessel bis über den Reifen, oben ein Messinggriff (T).
    const lugs = spec.detail ? 10 : 6;
    const du = 0.07 / L;
    const dv = 0.07 / Math.max(1, W);
    for (let k = 0; k < lugs; k++) {
      const a = ((k + 0.5) / lugs) * Math.PI * 2;
      const [u, v] = rim(d, a, hoopOut + 0.1 / Math.max(1, W));
      const c: [number, number][] = [
        [u - du, v - dv],
        [u + du, v - dv],
        [u + du, v + dv],
        [u - du, v + dv],
      ];
      for (let s = 0; s < 4; s++) {
        const [ua, va] = c[s];
        const [ub, vb] = c[(s + 1) % 4];
        const mid = outward((ua + ub) / 2, (va + vb) / 2);
        const out = outward(u, v);
        const o: V3 = [mid[0] - out[0] * 0.98, mid[1] - out[1] * 0.98, mid[2] - out[2] * 0.98];
        face(mb, V(ua, va, -0.7), V(ub, vb, -0.7), V(ub, vb, top + 0.2), V(ua, va, top + 0.2), o, EISEN);
      }
      // Griff: quer zum Reifen, flach, aus Messing
      const ta = a + Math.PI / 2;
      const gu = (0.22 * Math.cos(ta)) / L;
      const gv = (0.22 * Math.sin(ta)) / Math.max(1, W);
      const hu = du * 1.4;
      const hv = dv * 1.4;
      face(mb, V(u - gu - hu, v - gv - hv, top + 0.22), V(u + gu - hu, v + gv - hv, top + 0.22), V(u + gu + hu, v + gv + hv, top + 0.22), V(u - gu + hu, v - gv + hv, top + 0.22), up(u, v), MESSING);
    }
    // Kessel: als Insel darunter (auf einer Säule bis zum Grund des Grabens), an der Bande dahinter. Auf der Fahrbahn
    // steckt er im Boden.
    if (p.island || p.wall !== 0) {
      const D = p.island ? Math.min(2.6, W * 0.8) : 1.6;
      const rings: [number, number][] = [
        [0.35, hoopOut],
        [0.35 * D, 0.99 * hoopOut],
        [0.65 * D, 0.86 * hoopOut],
        [0.88 * D, 0.62 * hoopOut],
        [D, 0.24 * hoopOut],
      ];
      const dn = up(uc(d), 0);
      for (let r = 0; r + 1 < rings.length; r++) {
        const [d0, s0] = rings[r];
        const [d1, s1] = rings[r + 1];
        for (let k = 0; k < n; k++) {
          const a0 = (k / n) * Math.PI * 2;
          const a1 = ((k + 1) / n) * Math.PI * 2;
          const [ua0, va0] = rim(d, a0, s0);
          const [ub0, vb0] = rim(d, a1, s0);
          const [ua1, va1] = rim(d, a0, s1);
          const [ub1, vb1] = rim(d, a1, s1);
          const [um, vm] = rim(d, (a0 + a1) / 2);
          const o = outward(um, vm);
          const out: V3 = [o[0] - dn[0] * 2, o[1] - dn[1] * 2, o[2] - dn[2] * 2];
          face(mb, V(ua0, va0, -d0), V(ub0, vb0, -d0), V(ub1, vb1, -d1), V(ua1, va1, -d1), out, (k + r) % 2 ? KUPFER : KUPFER_HELL);
        }
      }
      // Boden des Kessels
      const bottom = V(uc(d), 0, -D - 0.05);
      for (let k = 0; k < n; k++) {
        const [ua, va] = rim(d, (k / n) * Math.PI * 2, 0.24 * hoopOut);
        const [ub, vb] = rim(d, ((k + 1) / n) * Math.PI * 2, 0.24 * hoopOut);
        face(mb, bottom, V(ua, va, -D), V(ub, vb, -D), bottom, [-dn[0], -dn[1], -dn[2]], KUPFER_D);
      }
      if (p.island) {
        // Säule bis zum Grund, unten ein Fuß
        const q = spec.at(uc(d), 0, -D);
        const g = Math.max(q.y - 24, Math.min(q.y - 0.5, spec.groundY(q.x, q.z)));
        const T: Xform = (x, y, z) => [q.x + x, y, q.z + z];
        cylT(mb, T, 0, 0, 0.32, g + 0.4, q.y, EISEN, EISEN, spec.detail ? 8 : 6);
        cylT(mb, T, 0, 0, 1.1, g, g + 0.4, NUSS, NUSS, spec.detail ? 10 : 6);
      }
    }
  }
  const geo = mb.build();
  const frame = new THREE.Mesh(geo, toonMaterial({ vertexColors: true }));
  frame.name = 'Kessel';
  group.add(frame);
  if (spec.detail) {
    addSmoothNormals(geo);
    const outline = new THREE.Mesh(geo, outlineMaterial(0.04));
    outline.name = 'outline';
    frame.add(outline);
  }
  return {
    group,
    update(dent, u, v, seconds) {
      cloth.setDent(dent, u, v);
      // Wirbel: Solange das Fell schwingt, schwirrt der Reifen mit.
      const a = Math.min(1, Math.abs(dent));
      frame.position.y = a > 0.01 ? Math.sin(seconds * Math.PI * 2 * 26) * 0.035 * a : 0;
    },
    dispose() {
      cloth.dispose();
      geo.dispose();
      (frame.material as THREE.Material).dispose();
    },
  };
}

registerTrampolineSkin('pauke', buildPauke);

// --- Tastenbrücke ---------------------------------------------------------------------------------------------------

/** So hoch stehen die Tasten über der Fahrbahn, so tief sinken sie (m), Fuge zwischen ihnen (m). */
const KEY_UP = 0.2;
const KEY_DROP = 0.16;
const KEY_GAP = 0.09;
const ROW_GAP = 0.22;
/** Taste sinkt in so vielen Sekunden hinab, federt in so vielen zurück. */
const KEY_DOWN_S = 0.06;
const KEY_BACK_S = 0.35;
/** Halbtöne, die auf einer Klaviatur schwarz sind. */
const SHARP = new Set([1, 3, 6, 8, 10]);

interface Keys {
  mesh: THREE.Mesh;
  /** Je Taste: erste Ecke, Ecken der Oberseite bis, letzte Ecke (exklusiv), Farbe oben. */
  start: Int32Array;
  topEnd: Int32Array;
  end: Int32Array;
  top: RGB[];
  base: Float32Array;
  press: Float32Array;
  shown: Float32Array;
}

function buildKeys(t: Track, f: Tastenfeld, detail: boolean): Keys {
  const mb = new MeshBuilder();
  const nKeys = f.rows * f.lanes;
  const start = new Int32Array(nKeys);
  const topEnd = new Int32Array(nKeys);
  const end = new Int32Array(nKeys);
  const top: RGB[] = [];
  const rowSegs = f.row / t.step;
  /** Punkt bei s Abschnitten hinter dem ersten der Brücke (gebrochen), seitlich lat, dy darüber. */
  const pt = (s: number, lat: number, dy: number): V3 => {
    const i = Math.max(0, Math.min(f.count - 1, Math.floor(s)));
    const a = f.first + i;
    const b = i + 1 < f.count ? a + 1 : a;
    const k = Math.max(0, Math.min(1, s - i));
    const A = at(t, a, lat, dy);
    const B = at(t, b, lat, dy);
    return [A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k, A[2] + (B[2] - A[2]) * k];
  };
  const rhAt = (s: number): number => t.rh[f.first + Math.max(0, Math.min(f.count - 1, Math.round(s)))];
  const step = detail ? 1 : 2;
  for (let r = 0; r < f.rows; r++) {
    const s0 = r * rowSegs + ROW_GAP / t.step;
    const s1 = Math.min(f.count - 0.5, (r + 1) * rowSegs - ROW_GAP / t.step);
    const cuts: number[] = [s0];
    for (let s = Math.ceil(s0); s < s1; s += step) if (s - cuts[cuts.length - 1] > 0.3) cuts.push(s);
    cuts.push(s1);
    for (let l = 0; l < f.lanes; l++) {
      const key = r * f.lanes + l;
      const tone = tastenTon(f, key);
      const sharp = SHARP.has(((tone % 12) + 12) % 12);
      const cTop = sharp ? EBENHOLZ : ELFENBEIN;
      const cSide = sharp ? EBENHOLZ_D : ELFENBEIN_D;
      top.push(cTop);
      const lat = (s: number, side: number): number => {
        const rh = rhAt(s);
        const w = (2 * rh) / f.lanes;
        return side < 0 ? -rh + l * w + KEY_GAP : -rh + (l + 1) * w - KEY_GAP;
      };
      start[key] = mb.triangles * 3;
      for (let c = 0; c + 1 < cuts.length; c++) {
        const a = cuts[c];
        const b = cuts[c + 1];
        face(mb, pt(a, lat(a, 1), KEY_UP), pt(a, lat(a, -1), KEY_UP), pt(b, lat(b, -1), KEY_UP), pt(b, lat(b, 1), KEY_UP), [0, 1, 0], cTop);
      }
      topEnd[key] = mb.triangles * 3;
      for (let c = 0; c + 1 < cuts.length; c++) {
        const a = cuts[c];
        const b = cuts[c + 1];
        for (const side of [-1, 1]) {
          const out: V3 = [rightX(t, f.first) * side, 0, rightZ(t, f.first) * side];
          const o = pt((a + b) / 2, lat((a + b) / 2, side) + side, 0);
          const m = pt((a + b) / 2, lat((a + b) / 2, side), 0);
          out[0] = o[0] - m[0];
          out[2] = o[2] - m[2];
          face(mb, pt(a, lat(a, side), -0.1), pt(b, lat(b, side), -0.1), pt(b, lat(b, side), KEY_UP), pt(a, lat(a, side), KEY_UP), out, cSide);
        }
      }
      // Stirnseiten: vorn (zur Fahrt hin) dunkler, wie die Kante einer Taste
      for (const [s, dir] of [
        [s0, -1],
        [s1, 1],
      ] as const) {
        const a = pt(s, lat(s, -1), -0.1);
        const b = pt(s, lat(s, 1), -0.1);
        const o = pt(s + dir, 0, 0);
        const m = pt(s, 0, 0);
        face(mb, a, b, pt(s, lat(s, 1), KEY_UP), pt(s, lat(s, -1), KEY_UP), [o[0] - m[0], 0, o[2] - m[2]], dir < 0 ? shade(cSide, 0.8) : cSide);
      }
      end[key] = mb.triangles * 3;
    }
  }
  const geo = mb.build();
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const col = geo.getAttribute('color') as THREE.BufferAttribute;
  pos.setUsage(THREE.DynamicDrawUsage);
  col.setUsage(THREE.DynamicDrawUsage);
  const mesh = new THREE.Mesh(geo, toonMaterial({ vertexColors: true }));
  mesh.name = 'Tastenbrücke';
  if (detail) withOutline(mesh, 0.035);
  // (Die Kontur hängt an denselben Ecken: Sie sinkt mit den Tasten.)
  geo.computeBoundingSphere();
  if (geo.boundingSphere) geo.boundingSphere.radius += 1;
  return {
    mesh,
    start,
    topEnd,
    end,
    top,
    base: (pos.array as Float32Array).slice(),
    press: new Float32Array(nKeys),
    shown: new Float32Array(nKeys),
  };
}

// --- Alles zusammen ---------------------------------------------------------------------------------------------------

export function buildOrgel(track: Track, detail: boolean, _world: World): MechanicView {
  const t = track;
  const group = new THREE.Group();
  group.name = 'Orgelwerk';
  const disposables: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T): T => {
    disposables.push(x);
    return x;
  };

  // --- Tastenbrücke ---
  const feld = tastenfeld(t);
  const keys = feld ? buildKeys(t, feld, detail) : null;
  if (keys) {
    group.add(keys.mesh);
    keep(keys.mesh.geometry);
    keep(keys.mesh.material as THREE.Material);
  }
  const pressedNow = new Uint8Array(keys ? keys.press.length : 0);

  // --- Registerzug: Schleife, Knopf und Lampen an der Mündung des Windschachts ---
  const gate: Gate | undefined = t.gates.find((g) => g.only === 0 && t.branchOf[g.first] >= 0);
  const solid = new MeshBuilder();
  const lampMb = new MeshBuilder();
  /** Lampen: je Lampe die Ecken (Anfang, Ende) im Netz der Lampen. */
  const lamps: [number, number][] = [];
  const lamp = (c: V3, r: number): void => {
    const a = lampMb.triangles * 3;
    const T: Xform = (x, y, z) => [c[0] + x, c[1] + y, c[2] + z];
    cylT(lampMb, T, 0, 0, r, -r, r, LAMPE_AUS, LAMPE_AUS, 8);
    lamps.push([a, lampMb.triangles * 3]);
  };
  let slider: THREE.Mesh | null = null;
  let knob: THREE.Mesh | null = null;
  let knobDir: V3 = [0, 0, 0];
  if (gate) {
    const bi = t.branchOf[gate.first];
    const side = t.branches[bi].side;
    let mMin = -1;
    let mMax = -1;
    for (let k = gate.first; k < gate.first + gate.count; k++) {
      const m = t.twin[k];
      if (m < 0) continue;
      if (mMin < 0 || t.prog[m] < t.prog[mMin]) mMin = m;
      if (mMax < 0 || t.prog[m] > t.prog[mMax]) mMax = m;
    }
    if (mMin >= 0) {
      // Die Schleife: ein Eichenbrett auf der Bandenlinie der Hauptstrecke, mit Windlöchern; fährt in den Boden.
      const sb = new MeshBuilder();
      const H = 1.4;
      const T2 = 0.14;
      const segs: number[] = [];
      for (let m = t.prev[mMin], i = 0; i < 200; i++, m = t.next[m]) {
        segs.push(m);
        if (m === t.next[mMax]) break;
      }
      for (let i = 0; i + 1 < segs.length; i++) {
        const a = segs[i];
        const b = segs[i + 1];
        const la = side * t.wh[a];
        const lb = side * t.wh[b];
        const out: V3 = [rightX(t, a) * side, 0, rightZ(t, a) * side];
        const inn: V3 = [-out[0], 0, -out[2]];
        const c = i % 4 < 2 ? EICHE : EICHE_D;
        face(sb, at(t, a, la - side * T2, -0.2), at(t, b, lb - side * T2, -0.2), at(t, b, lb - side * T2, H), at(t, a, la - side * T2, H), inn, c);
        face(sb, at(t, a, la + side * T2, -0.2), at(t, b, lb + side * T2, -0.2), at(t, b, lb + side * T2, H), at(t, a, la + side * T2, H), out, c);
        face(sb, at(t, a, la - side * T2, H), at(t, b, lb - side * T2, H), at(t, b, lb + side * T2, H), at(t, a, la + side * T2, H), [0, 1, 0], MESSING);
        // Windlöcher: dunkle Scheiben auf der Fahrbahnseite
        if (i % 3 === 1) {
          const m = at(t, a, la - side * (T2 + 0.01), H * 0.5);
          const dx = (t.px[b] - t.px[a]) * 0.35;
          const dz = (t.pz[b] - t.pz[a]) * 0.35;
          face(sb, [m[0] - dx, m[1] - 0.3, m[2] - dz], [m[0] + dx, m[1] - 0.3, m[2] + dz], [m[0] + dx, m[1] + 0.3, m[2] + dz], [m[0] - dx, m[1] + 0.3, m[2] - dz], inn, MUND);
        }
      }
      const sgeo = keep(sb.build());
      slider = new THREE.Mesh(sgeo, keep(toonMaterial({ vertexColors: true })));
      slider.name = 'Schleife';
      if (detail) withOutline(slider, 0.035);
      group.add(slider);
      // Pfosten mit Lampen an beiden Enden der Schleife
      for (const m of [t.prev[mMin], t.next[mMax]]) {
        const base = at(t, m, side * (t.wh[m] + 0.5), 0);
        const T: Xform = (x, y, z) => [base[0] + x, base[1] + y, base[2] + z];
        cylT(solid, T, 0, 0, 0.22, -0.5, 2.4, NUSS, MESSING, 8);
        lamp([base[0], base[1] + 2.75, base[2]], 0.34);
      }
      // Registerknopf: ein Pult gegenüber der Mündung, der Knopf zeigt zur Fahrbahn und fährt heraus, wenn gezogen ist.
      const ks = (() => {
        let m = mMin;
        for (let i = 0; i < 14; i++) m = t.prev[m];
        return m;
      })();
      const kl = -side * (t.wh[ks] + 2.2);
      const kb = at(t, ks, kl, 0);
      const rx = rightX(t, ks);
      const rz = rightZ(t, ks);
      const tx = t.tx[ks];
      const tz = t.tz[ks];
      // Pult im Rahmen der Strecke: x quer (zur Fahrbahn hin positiv), z längs.
      const toward = side; // von kl aus zur Fahrbahn hin
      const P: Xform = (x, y, z) => [kb[0] + rx * x * toward + tx * z, kb[1] + y, kb[2] + rz * x * toward + tz * z];
      const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: RGB, topC?: RGB): void => {
        const corners = (y: number): V3[] => [P(x0, y, z0), P(x1, y, z0), P(x1, y, z1), P(x0, y, z1)];
        const lo = corners(y0);
        const hi = corners(y1);
        const ctr = P((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
        for (let s = 0; s < 4; s++) {
          const n2 = (s + 1) % 4;
          const mid: V3 = [(lo[s][0] + lo[n2][0]) / 2 - ctr[0], 0, (lo[s][2] + lo[n2][2]) / 2 - ctr[2]];
          face(solid, lo[s], lo[n2], hi[n2], hi[s], mid, c);
        }
        face(solid, hi[0], hi[1], hi[2], hi[3], [0, 1, 0], topC ?? c);
      };
      box(-1.2, 1.2, 0, 3.6, -1.6, 1.6, NUSS, EICHE_D);
      box(-1.4, 1.4, 3.6, 3.9, -1.8, 1.8, EICHE, MESSING);
      // Schild unter dem Knopf (Porzellan, wie an einem Spieltisch)
      box(1.2, 1.25, 1.3, 1.9, -0.7, 0.7, PORZELLAN);
      lamp(P(0, 4.3, -1.1), 0.3);
      lamp(P(0, 4.3, 1.1), 0.3);
      // Der Knopf selbst: eine dicke Scheibe auf einem Stiel (eigenes Netz, fährt heraus)
      const kmb = new MeshBuilder();
      const KN: Xform = (x, y, z) => [x, y, z];
      cylT(kmb, KN, 0, 0, 0.16, -1.2, 0.2, EBENHOLZ, EBENHOLZ, 8);
      cylT(kmb, KN, 0, 0, 0.7, 0.2, 0.6, PORZELLAN, MESSING, detail ? 16 : 10);
      const kgeo = keep(kmb.build());
      knob = new THREE.Mesh(kgeo, keep(toonMaterial({ vertexColors: true })));
      knob.name = 'Registerknopf';
      // Achse des Knopfs (y im Netz) zeigt zur Fahrbahn.
      knobDir = [rx * toward, 0, rz * toward];
      knob.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(knobDir[0], 0, knobDir[2]));
      const kp = P(1.2, 2.6, 0);
      knob.position.set(kp[0], kp[1], kp[2]);
      knob.userData.home = kp;
      if (detail) withOutline(knob, 0.03);
      group.add(knob);
    }
  }

  // --- Windschacht: Pfeifen im Schacht ---
  const pipe: Pipe | undefined = t.pipes[0];
  let shaft: THREE.Group | null = null;
  let streaks: THREE.Mesh | null = null;
  let streakMat: THREE.MeshBasicMaterial | null = null;
  const tops: V3[] = [];
  let shaftCenter: V3 = [0, 0, 0];
  if (pipe) {
    // Die Lücke im Feld: dort stehen die Pfeifen.
    const gap: number[] = [];
    for (let k = 0; k < pipe.count; k++) if (t.edge[pipe.first + k] & EDGE_GAP) gap.push(pipe.first + k);
    const segs = gap.length > 0 ? gap : [pipe.first + (pipe.count >> 1)];
    const mid = segs[segs.length >> 1];
    shaftCenter = at(t, mid, pipe.lat, -9);
    shaft = new THREE.Group();
    shaft.name = 'Pfeifen im Schacht';
    shaft.position.set(shaftCenter[0], shaftCenter[1], shaftCenter[2]);
    group.add(shaft);
    const pmb = new MeshBuilder();
    const rnd = seeded(2626);
    const rows = Math.max(2, Math.round((segs.length * t.step) / 3.6));
    const cols = 4;
    for (let r = 0; r < rows; r++) {
      const seg = segs[Math.min(segs.length - 1, Math.round(((r + 0.5) / rows) * segs.length - 0.5))];
      for (let c = 0; c < cols; c++) {
        const lat = pipe.lat + ((c + 0.5) / cols - 0.5) * 2 * (pipe.half - 0.6);
        const radius = 0.6 + 0.35 * rnd();
        const foot = at(t, seg, lat, -9);
        const road = at(t, seg, lat, 0);
        const h = road[1] - foot[1] - 0.9 - 0.9 * rnd();
        const T: Xform = (x, y, z) => [foot[0] - shaftCenter[0] + x, y - shaftCenter[1], foot[2] - shaftCenter[2] + z];
        // Fuß (Kegel), Körper aus Zinn, oben offen (dunkler Deckel), vorn der Mund.
        cylT(pmb, T, 0, 0, radius * 0.45, foot[1], foot[1] + 1.4, ZINN_D, ZINN_D, detail ? 10 : 6);
        cylT(pmb, T, 0, 0, radius, foot[1] + 1.4, foot[1] + h, (r + c) % 2 ? ZINN : shade(ZINN, 0.92), MUND, detail ? 12 : 8, 'top');
        const mx = foot[0] + t.tx[seg] * -radius * 0.98;
        const mz = foot[2] + t.tz[seg] * -radius * 0.98;
        const w = radius * 0.55;
        const rxx = rightX(t, seg) * w;
        const rzz = rightZ(t, seg) * w;
        const my = foot[1] + 1.6;
        face(pmb, [mx - rxx - shaftCenter[0], my - shaftCenter[1], mz - rzz - shaftCenter[2]], [mx + rxx - shaftCenter[0], my - shaftCenter[1], mz + rzz - shaftCenter[2]], [mx + rxx - shaftCenter[0], my + w * 1.2 - shaftCenter[1], mz + rzz - shaftCenter[2]], [mx - rxx - shaftCenter[0], my + w * 1.2 - shaftCenter[1], mz - rzz - shaftCenter[2]], [-t.tx[seg], 0, -t.tz[seg]], MUND);
        tops.push([foot[0], foot[1] + h, foot[2]]);
      }
    }
    // Schachtwände: dunkles Holz rundum unter der Fahrbahn (die Lücke selbst lässt world.ts offen).
    for (const side of [-1, 1]) {
      for (let i = 0; i + 1 < segs.length; i++) {
        const a = segs[i];
        const b = segs[i + 1];
        const la = pipe.lat + side * (pipe.half + 0.2);
        const T0 = (s: number, l: number, dy: number): V3 => {
          const q = at(t, s, l, dy);
          return [q[0] - shaftCenter[0], q[1] - shaftCenter[1], q[2] - shaftCenter[2]];
        };
        // (Eine Bohle mit Dicke, von innen wie von außen zu sehen: Unter dem Steg hängt der Schacht frei in der Halle.)
        for (const o of [-1, 1]) {
          const l = la + (o > 0 ? side * 0.35 : 0);
          face(pmb, T0(a, l, -9.5), T0(b, l, -9.5), T0(b, l, -0.4), T0(a, l, -0.4), [rightX(t, a) * side * o, 0, rightZ(t, a) * side * o], i % 2 ? NUSS : EICHE_D);
        }
      }
    }
    const pgeo = keep(pmb.build());
    const pmesh = new THREE.Mesh(pgeo, keep(toonMaterial({ vertexColors: true })));
    pmesh.name = 'Pfeifen';
    if (detail) withOutline(pmesh, 0.04);
    shaft.add(pmesh);
    // Windsäulen: gestrichelte, gekreuzte Bänder über jeder Pfeife – sie wandern nach oben, solange der Wind bläst.
    const smb = new MeshBuilder();
    const DASH = 1.6;
    const RISE = pipe.top + 1.5;
    for (const q of tops) {
      for (let y = q[1]; y < RISE; y += DASH) {
        const y1 = Math.min(RISE + DASH, y + DASH * 0.55);
        for (const [dx, dz] of [
          [0.45, 0],
          [0, 0.45],
        ]) {
          const a: V3 = [q[0] - dx - shaftCenter[0], y - shaftCenter[1], q[2] - dz - shaftCenter[2]];
          const b: V3 = [q[0] + dx - shaftCenter[0], y - shaftCenter[1], q[2] + dz - shaftCenter[2]];
          const c: V3 = [q[0] + dx - shaftCenter[0], y1 - shaftCenter[1], q[2] + dz - shaftCenter[2]];
          const d: V3 = [q[0] - dx - shaftCenter[0], y1 - shaftCenter[1], q[2] - dz - shaftCenter[2]];
          smb.quad(a, b, c, d, PORZELLAN);
        }
      }
    }
    streakMat = keep(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
    streaks = new THREE.Mesh(keep(smb.build()), streakMat);
    streaks.name = 'Windsäulen';
    streaks.visible = false;
    shaft.add(streaks);
  }

  // Feststehendes und Lampen
  if (!solid.empty) {
    const geo = keep(solid.build());
    const m = new THREE.Mesh(geo, keep(toonMaterial({ vertexColors: true })));
    m.name = 'Registerpult';
    if (detail) withOutline(m, 0.035);
    group.add(m);
  }
  let lampMesh: THREE.Mesh | null = null;
  let lampState = -1;
  if (!lampMb.empty) {
    const geo = keep(lampMb.build());
    (geo.getAttribute('color') as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
    lampMesh = new THREE.Mesh(geo, keep(new THREE.MeshBasicMaterial({ vertexColors: true })));
    lampMesh.name = 'Registerlampen';
    group.add(lampMesh);
  }
  const setLamps = (c: RGB): void => {
    if (!lampMesh) return;
    const col = lampMesh.geometry.getAttribute('color') as THREE.BufferAttribute;
    const arr = col.array as Float32Array;
    for (const [a, b] of lamps) {
      for (let i = a; i < b; i++) {
        arr[i * 3] = c[0];
        arr[i * 3 + 1] = c[1];
        arr[i * 3 + 2] = c[2];
      }
    }
    col.needsUpdate = true;
  };

  const camNear = new THREE.Vector3();
  let fxClock = 0;
  const fxRnd = seeded(77);

  return {
    group,
    update(time, _seconds, dt, cam, fx) {
      // --- Registerzug ---
      if (gate) {
        const P = gate.plan.period;
        const c = ((time % P) + P) % P;
        const closed = planActive(gate.plan, time);
        const openUntil = REGISTER.open * TAKT.beat;
        // Schleife: fährt in den ersten Ticks nach dem Ziehen hinab, im letzten Moment vor dem Schließen wieder hinauf.
        let down = 0;
        if (!closed) down = Math.min(1, c / 10) * Math.min(1, Math.max(0, (openUntil - c) / 10));
        if (slider) slider.position.y = -1.7 * down;
        if (knob) {
          const h = knob.userData.home as V3;
          const out = 0.9 * down;
          knob.position.set(h[0] + knobDir[0] * out, h[1], h[2] + knobDir[2] * out);
        }
        // Lampen: grün offen, rot zu; gelb im Takt beim Einzählen (letzte vier Schläge) und in den letzten zwei Schlägen offen
        // (wer dann erst einfährt, ist nicht mehr durch die lange Mündung, bevor der Register einfährt).
        const beat = Math.floor(c / TAKT.beat);
        const inBeat = (c % TAKT.beat) / TAKT.beat;
        let state: number;
        if (!closed) state = c >= openUntil - 2 * TAKT.beat && inBeat < 0.5 ? 2 : 1;
        else state = beat >= REGISTER.beats - 4 && inBeat < 0.5 ? 2 : c >= REGISTER.beats * TAKT.beat - 4 * TAKT.beat ? 3 : 0;
        if (state !== lampState) {
          lampState = state;
          setLamps(state === 1 ? GRUEN : state === 2 ? GELB : state === 3 ? shade(GELB, 0.35) : ROT);
        }
      }
      // --- Windschacht ---
      if (pipe && shaft) {
        const blowing = pipeBlowing(pipe, time);
        const breath = pipeBreath(pipe, time);
        const cyc = pipeCycle(pipe, time);
        // Luft holen: die Pfeifen ziehen sich zusammen; beim Blasen strecken sie sich und zittern.
        const squeeze = breath > 0 ? 0.06 * breath : 0;
        const jolt = blowing ? Math.max(0, 1 - cyc / 12) * 0.08 : 0;
        const shake = blowing ? Math.sin(time * 1.9) * 0.012 : breath > 0 ? Math.sin(time * 2.7) * 0.01 * breath : 0;
        shaft.scale.set(1 - squeeze + shake, 1 - squeeze * 0.5 + jolt, 1 - squeeze - shake);
        if (streaks && streakMat) {
          streaks.visible = blowing;
          if (blowing) {
            streakMat.opacity = 0.32 * Math.min(1, cyc / 6) * Math.min(1, (pipe.on - cyc) / 20);
            streaks.position.y = ((time / 60) * 9) % 1.6;
          }
        }
        // Staub und Luft (nur in der Nähe der Kamera)
        camNear.set(shaftCenter[0], shaftCenter[1], shaftCenter[2]);
        fxClock += dt;
        if (camNear.distanceToSquared(cam) < 170 * 170 && fxClock > (detail ? 0.05 : 0.12)) {
          fxClock = 0;
          if (blowing && tops.length > 0) {
            const q = tops[Math.floor(fxRnd() * tops.length)];
            fx.puff(q[0] + (fxRnd() - 0.5), q[1] + 0.3, q[2] + (fxRnd() - 0.5), (fxRnd() - 0.5) * 1.5, 9 + fxRnd() * 5, (fxRnd() - 0.5) * 1.5, 0.9, 0.7 + fxRnd() * 0.5, 0xf6f0e2, 1.4, 4);
          } else if (breath > 0 && tops.length > 0) {
            // Staub zittert über den Mündungen und wird hineingesogen
            const q = tops[Math.floor(fxRnd() * tops.length)];
            const a = fxRnd() * Math.PI * 2;
            const r = 1.6 + fxRnd() * 1.2;
            fx.puff(q[0] + Math.cos(a) * r, q[1] + 1 + fxRnd() * 1.5, q[2] + Math.sin(a) * r, -Math.cos(a) * r * 1.4, -1.6, -Math.sin(a) * r * 1.4, 0.6, 0.35, 0xb8a080, -0.3, 0);
          }
        }
      }
    },
    observe(karts: readonly RenderEntity[], dt: number, _fx: FxSink) {
      if (!keys || !feld) return;
      pressedNow.fill(0);
      for (const e of karts) {
        if (e.respawn > 0 || e.seg >= t.total) continue;
        const k = e.seg - feld.first;
        if (k < -2 || k > feld.count + 2) continue;
        projectOnTrack(t, e.x, e.z, e.seg);
        const key = tasteAt(feld, t, proj.seg, proj.lat);
        if (key < 0) continue;
        // Nur wer auf der Taste steht (nicht hoch darüber fliegt), drückt sie.
        if (e.y - (t.py[proj.seg] + proj.lat * t.bank[proj.seg]) > 0.9) continue;
        pressedNow[key] = 1;
      }
      const pos = keys.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
      const col = keys.mesh.geometry.getAttribute('color') as THREE.BufferAttribute;
      const pa = pos.array as Float32Array;
      const ca = col.array as Float32Array;
      let dirty = false;
      for (let key = 0; key < keys.press.length; key++) {
        const want = pressedNow[key];
        const p = keys.press[key];
        const next = want ? Math.min(1, p + dt / KEY_DOWN_S) : Math.max(0, p - dt / KEY_BACK_S);
        keys.press[key] = next;
        if (Math.abs(next - keys.shown[key]) < 0.02 && !(next === 0 && keys.shown[key] !== 0)) continue;
        keys.shown[key] = next;
        dirty = true;
        const drop = KEY_DROP * next;
        for (let i = keys.start[key]; i < keys.end[key]; i++) pa[i * 3 + 1] = keys.base[i * 3 + 1] - drop;
        const lit = mixRgb(keys.top[key], LICHT, 0.75 * next);
        for (let i = keys.start[key]; i < keys.topEnd[key]; i++) {
          ca[i * 3] = lit[0];
          ca[i * 3 + 1] = lit[1];
          ca[i * 3 + 2] = lit[2];
        }
      }
      if (dirty) {
        pos.needsUpdate = true;
        col.needsUpdate = true;
      }
    },
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}
