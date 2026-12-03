// Trampoline (game/mechanics.ts „Trampoline“, Track.trampolines): Sprungtücher auf der Fahrbahn, als Inseln über einer
// Lücke und an der Bande.
//
// Standard-Optik (buildDefaultTrampoline): ein gerahmtes Sprungtuch – dunkles Tuch mit orangem Zielring und gelbem
// Mittelpunkt, ringsum ein gepolsterter Rahmen (gelb oben, blau an den Seiten) und Randfedern, die das Tuch halten. Auf
// der Fahrbahn liegt der Rahmen flach auf, als Insel steht er auf Stelzen bis zum Gelände hinunter, an der Bande hängt
// das Tuch in einem Rahmen an Konsolen. Beim Aufprall dellt das Tuch an der Stelle ein, an der das Kart aufkommt, und
// schwingt nach (zeitbasiert aus dem Ereignis: KartState.spring, siehe observe).
//
// Einkleiden je Strecke: Eine Strecke legt in ihrer eigenen Datei unter render/mechanics/ auf oberster Ebene fest, wie
// ihre Trampoline aussehen –
//
//     registerTrampolineSkin('pauke', (spec) => { … return piece; });
//
// – und gibt ihren Trampolinen in der Streckenbeschreibung skin: 'pauke'. Das Bauteil (TrampolinePiece) bekommt alles,
// was es braucht, in spec (Lage über spec.at, Maße, Detailstufe, Gelände) und jedes Bild die Delle (update). Wer nur
// Farben tauschen oder etwas dazustellen will, ruft buildDefaultTrampoline(spec, farben) und hängt Eigenes an dessen
// group; wer das Tuch selbst behalten, aber den Rahmen ersetzen will, nimmt TrampolineCloth. Unbekannte Schlüssel fallen
// auf die Standard-Optik zurück.
//
// Zeichenaufrufe je Trampolin: Rahmen (toon) samt Kontur, Tuch (toon, pro Bild neu geschrieben nur, solange es schwingt).
// Ohne detail: keine Kontur, keine Randfedern, gröberes Tuch, keine Streben an den Stelzen.

import * as THREE from 'three';
import { SPRING_PERFECT, SPRING_WALL, TRAMP_WALL_HEIGHT, type Trampoline } from '../../game/mechanics';
import type { RenderEntity } from '../../game/view';
import { bankAt, centerHeight, proj, projectOnTrack, rightX, rightZ, trampAt, trampWallAt, type Track } from '../../game/track';
import { MeshBuilder, type RGB, type V3 } from '../build';
import type { FxSink } from '../fxApi';
import type { MechanicView } from '../mechanics';
import { addSmoothNormals, outlineMaterial, rgb, toonMaterial } from '../toon';
import type { World } from '../world';
import { cylT, face, type Xform } from './machineKit';

// --- Schnittstelle für die Strecken ---------------------------------------------------------------------------------

/** Alles, was ein Bauteil über sein Trampolin wissen muss. */
export interface TrampolineSpec {
  readonly track: Track;
  /** Nummer in track.trampolines. */
  readonly index: number;
  readonly tramp: Trampoline;
  /** Hohe Detailstufe (false auf schwachen Geräten: weniger Zierde, gleiche Form). */
  readonly detail: boolean;
  /** Länge und Breite des Tuchs (m; an der Bande: Länge und Höhe). */
  readonly length: number;
  readonly width: number;
  /**
   * Punkt in Weltkoordinaten: u = 0 … 1 längs (Anfang … Ende des Tuchs), v = −1 … 1 quer (links … rechts; an der Bande:
   * unten … oben), lift = so weit vor dem Tuch (auf der Fahrbahn: darüber; an der Bande: zur Fahrbahn hin; negativ:
   * dahinter). Ohne out: ein neuer Vektor.
   */
  at(u: number, v: number, lift?: number, out?: THREE.Vector3): THREE.Vector3;
  /** Höhe des Geländes an einer Stelle (für Stützen: in einer Lücke bis hinunter). */
  groundY(x: number, z: number): number;
}

/** Ein Trampolin, wie es gezeichnet wird. */
export interface TrampolinePiece {
  readonly group: THREE.Object3D;
  /**
   * Jedes Bild (nur, solange es zu sehen ist): dent = Delle (m, positiv ins Tuch hinein, negativ: es schwingt heraus) an
   * der Stelle (u, v) wie bei spec.at; seconds = Rennzeit in Sekunden.
   */
  update(dent: number, u: number, v: number, seconds: number): void;
  dispose(): void;
}

export type TrampolineSkin = (spec: TrampolineSpec) => TrampolinePiece;

const SKINS = new Map<string, TrampolineSkin>();

/** Optik für Trampoline mit diesem Schlüssel (PathFeatures.trampolines[].skin) – auf oberster Ebene einer Streckendatei aufrufen. */
export function registerTrampolineSkin(key: string, skin: TrampolineSkin): void {
  SKINS.set(key, skin);
}

/** Farben der Standard-Optik (jede einzeln überschreibbar). */
export interface TrampolineColors {
  cloth: number;
  ring: number;
  dot: number;
  pad: number;
  side: number;
  spring: number;
  post: number;
}

export const TRAMPOLINE_COLORS: TrampolineColors = {
  cloth: 0x252a4e,
  ring: 0xff8a1a,
  dot: 0xffd23a,
  pad: 0xffcf1f,
  side: 0x2a6fdb,
  spring: 0xb9c3d6,
  post: 0x5a6378,
};

// --- Maße und Ablauf ----------------------------------------------------------------------------------------------

/** Tuch über der Fahrbahn, Rahmen: Oberkante, Breite (m). */
const CLOTH_LIFT = 0.07;
const FRAME_TOP = 0.2;
const FRAME_W = 0.42;
/** So weit ragt der Rahmen an den Enden über das Tuch hinaus (m). */
const FRAME_END = 0.32;
/** Stelzen einer Insel: höchstens so tief (m), Halbmesser. */
const POST_MAX = 24;
const POST_R = 0.16;
/** Maschen des Tuchs: Kantenlänge (m) bei hoher und niedriger Detailstufe. */
const CELL = 0.55;
const CELL_LOW = 1.1;
/** Delle: Breite der Mulde (m), Ausschwingen (1/s), Schwingung (Hz), so lange (s) – danach ruht das Tuch. */
const DENT_SIGMA = 1.6;
const DENT_DAMP = 2.6;
const DENT_HZ = 1.4;
const DENT_TIME = 1.8;
/** Delle je m/s Steigen nach dem Federn, Grundwert und Höchstwert (m); perfekt getimt etwas mehr. In der Mulde wird das Tuch
 * dunkler, wo es herausschwingt heller (DENT_SHADE je m) – so liest man die Delle auch von schräg vorn. */
const DENT_SHADE = 1;
const DENT_PER = 0.05;
const DENT_MIN = 0.18;
const DENT_MAX = 0.85;
const DENT_PERFECT = 1.25;
/** Bis zu dieser Entfernung (m) von der Kamera schwingt das Tuch sichtbar. */
const SWING_FAR = 160;

// --- Lage ---------------------------------------------------------------------------------------------------------

/** Die Lage eines Trampolins als TrampolineSpec. */
function makeSpec(t: Track, index: number, detail: boolean, world: World | null): TrampolineSpec {
  const p = t.trampolines[index];
  const segs: number[] = [];
  for (let i = 0, g = p.seg; i <= p.count + 1; i++, g = t.next[g]) segs.push(g);
  const H = TRAMP_WALL_HEIGHT;
  const wall = p.wall;
  const tan = Math.tan(p.tilt);
  const cos = Math.cos(p.tilt);
  const sin = Math.sin(p.tilt);
  const pos = (seg: number, lat: number, dy: number, out: V3): V3 => {
    out[0] = t.px[seg] + rightX(t, seg) * lat;
    // (Ein Fangnetz hängt waagerecht.)
    out[1] = (p.net !== null ? p.net : t.py[seg] + lat * t.bank[seg]) + dy;
    out[2] = t.pz[seg] + rightZ(t, seg) * lat;
    return out;
  };
  const A: V3 = [0, 0, 0];
  const B: V3 = [0, 0, 0];
  return {
    track: t,
    index,
    tramp: p,
    detail,
    length: p.count * t.step,
    width: wall !== 0 ? H : 2 * p.halfWidth,
    at(u, v, lift = 0, out = new THREE.Vector3()) {
      // Längs zwischen zwei Abschnitten gemittelt: Das Tuch reicht vom halben Meter vor dem ersten bis hinter den letzten.
      const a = Math.max(-0.5, Math.min(p.count - 0.5, u * p.count - 0.5)) + 0.5;
      const k = Math.min(p.count, Math.floor(a));
      const f = a - k;
      let lat: number;
      let dy: number;
      if (wall === 0) {
        lat = p.lat + v * p.halfWidth;
        dy = p.up + lift;
      } else {
        // An der Bande: von unten nach oben am (nach hinten geneigten) Tuch entlang, lift zur Fahrbahn hin.
        const h = ((v + 1) / 2) * H;
        lat = p.lat + wall * (h * tan) - wall * cos * lift;
        dy = h * 1 + sin * lift;
      }
      pos(segs[k], lat, dy, A);
      pos(segs[Math.min(segs.length - 1, k + 1)], lat, dy, B);
      return out.set(A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, A[2] + (B[2] - A[2]) * f);
    },
    groundY: (x, z) => (world ? world.groundY(x, z) : -POST_MAX),
  };
}

// --- Das Tuch -----------------------------------------------------------------------------------------------------

/**
 * Das Sprungtuch: ein Netz über spec.at (u = 0 … 1, v = −1 … 1, lift = CLOTH_LIFT bzw. lift), Dreieck für Dreieck eingefärbt
 * (pattern), das an der Delle (setDent) nachgibt – am Rand fest, wo der Rahmen es hält.
 */
export class TrampolineCloth {
  readonly mesh: THREE.Mesh;
  private readonly geo = new THREE.BufferGeometry();
  private readonly base: Float32Array;
  /** Je Ecke: u, v (für die Delle) und die Richtung, in die sie nachgibt. */
  private readonly uv: Float32Array;
  private readonly dir: Float32Array;
  private readonly posAttr: THREE.BufferAttribute;
  private readonly colAttr: THREE.BufferAttribute;
  private readonly baseCol: Float32Array;
  private resting = true;

  /**
   * pattern(u, v) = Farbe eines Dreiecks, dessen Mitte bei (u, v) liegt. lift = so weit über spec.at (m).
   */
  constructor(
    private readonly spec: TrampolineSpec,
    pattern: (u: number, v: number) => RGB,
    lift = CLOTH_LIFT,
  ) {
    const nl = Math.max(3, Math.round(spec.length / (spec.detail ? CELL : CELL_LOW)));
    const nw = Math.max(4, Math.round(spec.width / (spec.detail ? CELL : CELL_LOW)));
    const tris = nl * nw * 2;
    const pos = new Float32Array(tris * 9);
    const col = new Float32Array(tris * 9);
    this.uv = new Float32Array(tris * 6);
    this.dir = new Float32Array(tris * 9);
    const P = new THREE.Vector3();
    const Q = new THREE.Vector3();
    let i = 0;
    const corner = (u: number, v: number, c: RGB): void => {
      spec.at(u, v, lift, P);
      spec.at(u, v, lift - 1, Q);
      pos[i * 3] = P.x;
      pos[i * 3 + 1] = P.y;
      pos[i * 3 + 2] = P.z;
      // Ins Tuch hinein: von der Oberfläche weg, nach unten bzw. zur Bande.
      this.dir[i * 3] = Q.x - P.x;
      this.dir[i * 3 + 1] = Q.y - P.y;
      this.dir[i * 3 + 2] = Q.z - P.z;
      this.uv[i * 2] = u;
      this.uv[i * 2 + 1] = v;
      col[i * 3] = c[0];
      col[i * 3 + 1] = c[1];
      col[i * 3 + 2] = c[2];
      i++;
    };
    for (let a = 0; a < nl; a++) {
      for (let b = 0; b < nw; b++) {
        const u0 = a / nl;
        const u1 = (a + 1) / nl;
        const v0 = -1 + (2 * b) / nw;
        const v1 = -1 + (2 * (b + 1)) / nw;
        // (Je Masche eine Farbe: kantige, klare Felder.)
        const c1 = pattern((u0 + u1) / 2, (v0 + v1) / 2);
        const c2 = c1;
        // (Sichtbar von oben bzw. von der Fahrbahn her: gegen den Uhrzeigersinn, wenn man darauf blickt.)
        corner(u0, v0, c1);
        corner(u1, v1, c1);
        corner(u1, v0, c1);
        corner(u0, v0, c2);
        corner(u0, v1, c2);
        corner(u1, v1, c2);
      }
    }
    // Welche Seite oben ist, hängt am Rahmen (gespiegelt an der linken Bande): notfalls die Dreiecke umdrehen.
    const n = new THREE.Vector3()
      .subVectors(new THREE.Vector3(pos[3], pos[4], pos[5]), new THREE.Vector3(pos[0], pos[1], pos[2]))
      .cross(new THREE.Vector3(pos[6] - pos[0], pos[7] - pos[1], pos[8] - pos[2]));
    if (n.x * -this.dir[0] + n.y * -this.dir[1] + n.z * -this.dir[2] < 0) {
      for (let k = 0; k < tris; k++) {
        for (const arr of [pos, col, this.dir]) {
          for (let c = 0; c < 3; c++) {
            const x = arr[k * 9 + 3 + c];
            arr[k * 9 + 3 + c] = arr[k * 9 + 6 + c];
            arr[k * 9 + 6 + c] = x;
          }
        }
        for (let c = 0; c < 2; c++) {
          const x = this.uv[k * 6 + 2 + c];
          this.uv[k * 6 + 2 + c] = this.uv[k * 6 + 4 + c];
          this.uv[k * 6 + 4 + c] = x;
        }
      }
    }
    this.base = pos.slice();
    this.baseCol = col.slice();
    this.posAttr = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
    this.colAttr = new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute('position', this.posAttr);
    this.geo.setAttribute('color', this.colAttr);
    this.geo.computeVertexNormals();
    this.geo.computeBoundingSphere();
    // (Etwas Luft für die Delle.)
    if (this.geo.boundingSphere) this.geo.boundingSphere.radius += 1;
    this.mesh = new THREE.Mesh(this.geo, toonMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    this.mesh.name = 'Sprungtuch';
  }

  /** Delle (m, positiv hinein) an der Stelle (u, v) – am Rand hält der Rahmen das Tuch fest. */
  setDent(dent: number, u0: number, v0: number): void {
    if (Math.abs(dent) < 0.002) {
      if (this.resting) return;
      this.posAttr.array.set(this.base);
      this.colAttr.array.set(this.baseCol);
      this.resting = true;
    } else {
      this.resting = false;
      const pos = this.posAttr.array as Float32Array;
      const col = this.colAttr.array as Float32Array;
      const L = this.spec.length;
      const W = this.spec.width / 2;
      const s2 = 2 * DENT_SIGMA * DENT_SIGMA;
      for (let i = 0, n = this.base.length / 3; i < n; i++) {
        const u = this.uv[i * 2];
        const v = this.uv[i * 2 + 1];
        const dx = (u - u0) * L;
        const dy = (v - v0) * W;
        // Mulde um die Aufprallstelle, zum Rahmen hin auslaufend; dazu ein flaches Nachgeben des ganzen Tuchs.
        const fade = Math.sin(Math.PI * Math.min(1, Math.max(0, u))) * Math.cos((Math.PI / 2) * Math.min(1, Math.abs(v)));
        const w = dent * fade * (0.75 * Math.exp(-(dx * dx + dy * dy) / s2) + 0.25);
        pos[i * 3] = this.base[i * 3] + this.dir[i * 3] * w;
        pos[i * 3 + 1] = this.base[i * 3 + 1] + this.dir[i * 3 + 1] * w;
        pos[i * 3 + 2] = this.base[i * 3 + 2] + this.dir[i * 3 + 2] * w;
        const shade = Math.max(0.45, Math.min(1.4, 1 - DENT_SHADE * w));
        col[i * 3] = this.baseCol[i * 3] * shade;
        col[i * 3 + 1] = this.baseCol[i * 3 + 1] * shade;
        col[i * 3 + 2] = this.baseCol[i * 3 + 2] * shade;
      }
    }
    this.posAttr.needsUpdate = true;
    this.colAttr.needsUpdate = true;
    this.geo.computeVertexNormals();
  }

  dispose(): void {
    this.geo.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}

// --- Standard-Optik -------------------------------------------------------------------------------------------------

/**
 * Muster des Standard-Tuchs (je Masche eine Farbe – kantig wie der Comic-Look): dunkel, ein Stück innerhalb des Rands ein
 * oranger Streifen rundum, in der Mitte ein gelbes Feld – dort landet man am besten.
 */
function clothPattern(spec: TrampolineSpec, c: TrampolineColors): (u: number, v: number) => RGB {
  const cloth = rgb(c.cloth);
  const ring = rgb(c.ring);
  const dot = rgb(c.dot);
  const rim = rgb(c.cloth).map((x) => x * 0.72) as RGB;
  const L = spec.length;
  const W = spec.width / 2;
  return (u, v) => {
    // Abstand zum Rand in Metern, längs und quer.
    const du = Math.min(u, 1 - u) * L;
    const dv = (1 - Math.abs(v)) * W;
    const edge = Math.min(du, dv);
    if (edge < 0.35) return rim;
    if (edge > 0.7 && edge < 1.25) return ring;
    // Mittelfeld: ein Drittel so lang und breit wie das Tuch (höchstens 2 m)
    if (Math.abs(u - 0.5) * L < Math.min(1, L / 6) && Math.abs(v) * W < Math.min(1, W / 3)) return dot;
    return cloth;
  };
}

/**
 * Die Standard-Optik eines Trampolins – mit eigenen Farben (colors) für Strecken, die nur umfärben. Rahmen, Federn und
 * Stelzen sind ein Netz (mit Kontur), das Tuch ein TrampolineCloth.
 */
export function buildDefaultTrampoline(spec: TrampolineSpec, colors: Partial<TrampolineColors> = {}): TrampolinePiece {
  const c: TrampolineColors = { ...TRAMPOLINE_COLORS, ...colors };
  const p = spec.tramp;
  const group = new THREE.Group();
  group.name = `Trampolin ${spec.index + 1}`;
  const cloth = new TrampolineCloth(spec, clothPattern(spec, c));
  group.add(cloth.mesh);

  const mb = new MeshBuilder();
  const PAD = rgb(c.pad);
  const SIDE = rgb(c.side);
  const SIDE_D = rgb(c.side).map((x) => x * 0.7) as RGB;
  const SPRING = rgb(c.spring);
  const POST = rgb(c.post);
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
  // Quer in v gemessen: so weit reicht der Rahmen über das Tuch hinaus, längs in u.
  const fv = FRAME_W / W;
  const eu = FRAME_END / spec.length;
  const steps = Math.max(2, Math.round(spec.length / 1.5));
  const top = p.wall === 0 ? FRAME_TOP : FRAME_TOP + 0.08;
  const foot = p.wall === 0 ? 0 : -0.15;

  // Rahmen: zwei lange Polster (oben gelb, an den Seiten blau) und zwei kurze an den Enden.
  for (const side of [-1, 1]) {
    const v0 = side;
    const v1 = side * (1 + fv);
    for (let k = 0; k < steps; k++) {
      const ua = -eu + ((1 + 2 * eu) * k) / steps;
      const ub = -eu + ((1 + 2 * eu) * (k + 1)) / steps;
      const up = out((ua + ub) / 2, side);
      face(mb, V(ua, v0, top), V(ub, v0, top), V(ub, v1, top), V(ua, v1, top), up, PAD);
      // Außen- und Innenseite
      const sideOut: V3 = [V(ua, v1, top)[0] - V(ua, v0, top)[0], V(ua, v1, top)[1] - V(ua, v0, top)[1], V(ua, v1, top)[2] - V(ua, v0, top)[2]];
      face(mb, V(ua, v1, foot), V(ub, v1, foot), V(ub, v1, top), V(ua, v1, top), sideOut, k % 2 === 0 ? SIDE : SIDE_D);
      const sideIn: V3 = [-sideOut[0], -sideOut[1], -sideOut[2]];
      face(mb, V(ua, v0, foot), V(ub, v0, foot), V(ub, v0, top), V(ua, v0, top), sideIn, SIDE_D);
    }
  }
  for (const end of [0, 1]) {
    const ua = end === 0 ? -eu : 1;
    const ub = end === 0 ? 0 : 1 + eu;
    const up = out(end, 0);
    face(mb, V(ua, -1, top), V(ub, -1, top), V(ub, 1, top), V(ua, 1, top), up, PAD);
    const uo = end === 0 ? ua : ub;
    const ui = end === 0 ? ub : ua;
    const along: V3 = [V(uo, 0, 0)[0] - V(ui, 0, 0)[0], V(uo, 0, 0)[1] - V(ui, 0, 0)[1], V(uo, 0, 0)[2] - V(ui, 0, 0)[2]];
    face(mb, V(uo, -1 - fv, foot), V(uo, 1 + fv, foot), V(uo, 1 + fv, top), V(uo, -1 - fv, top), along, SIDE);
    face(mb, V(ui, -1, foot), V(ui, 1, foot), V(ui, 1, top), V(ui, -1, top), [-along[0], -along[1], -along[2]], SIDE_D);
    // Ecken
    for (const side of [-1, 1]) face(mb, V(ua, side, top), V(ub, side, top), V(ub, side * (1 + fv), top), V(ua, side * (1 + fv), top), up, PAD);
  }

  // Randfedern: kurze Zickzacks vom Tuch zum Rahmen hinauf (nur mit Detail), an den langen Seiten und an den Enden.
  if (spec.detail) {
    const lo = CLOTH_LIFT + 0.02;
    const zig = 4;
    /** Eine Feder von (ua, va) am Tuch nach (ub, vb) am Rahmen; Ausschlag quer zur Feder: du bzw. dv. */
    const coil = (ua: number, va: number, ub: number, vb: number, du: number, dv: number, up: V3): void => {
      for (let z = 0; z < zig; z++) {
        const f0 = z / zig;
        const f1 = (z + 1) / zig;
        const s0 = z % 2 === 0 ? 1 : -1;
        const a0u = ua + (ub - ua) * f0 + s0 * du;
        const a0v = va + (vb - va) * f0 + s0 * dv;
        const a1u = ua + (ub - ua) * f1 - s0 * du;
        const a1v = va + (vb - va) * f1 - s0 * dv;
        const l0 = lo + (top - lo) * f0;
        const l1 = lo + (top - lo) * f1;
        // ein dünnes Band (5 cm) von Knick zu Knick
        face(mb, V(a0u, a0v, l0), V(a1u, a1v, l1), V(a1u, a1v, l1 + 0.05), V(a0u, a0v, l0 + 0.05), up, SPRING);
      }
    };
    const n = Math.max(3, Math.round(spec.length / 0.75));
    for (const side of [-1, 1]) {
      for (let k = 0; k < n; k++) {
        const u = (k + 0.5) / n;
        coil(u, side * 0.86, u, side, 0.06 / spec.length, 0, out(u, side));
      }
    }
    const m = Math.max(2, Math.round(spec.width / 0.75));
    for (const end of [0, 1]) {
      for (let k = 0; k < m; k++) {
        const v = -1 + (2 * (k + 0.5)) / m;
        coil(end === 0 ? 0.07 : 0.93, v, end, v, 0, 0.06 / W, out(end, v));
      }
    }
  }

  // Stelzen (Insel über einer Lücke) bzw. Konsolen (an der Bande).
  if (p.island) {
    const corners: [number, number][] = [
      [-eu, -1 - fv / 2],
      [-eu, 1 + fv / 2],
      [1 + eu, -1 - fv / 2],
      [1 + eu, 1 + fv / 2],
    ];
    const mid = spec.length > 9 ? [0.5] : [];
    for (const u of mid) corners.push([u, -1 - fv / 2], [u, 1 + fv / 2]);
    for (const [u, v] of corners) {
      const q = spec.at(u, v, foot);
      const g = Math.max(q.y - POST_MAX, Math.min(q.y - 0.5, spec.groundY(q.x, q.z)));
      const T: Xform = (x, y, z) => [q.x + x, y, q.z + z];
      cylT(mb, T, 0, 0, POST_R, g, q.y, POST, POST, spec.detail ? 8 : 5);
    }
  } else if (p.wall !== 0) {
    // An der Bande: Konsolen, die den Rahmen halten.
    const n = Math.max(2, Math.round(spec.length / 3));
    for (let k = 0; k <= n; k++) {
      const u = -eu + ((1 + 2 * eu) * k) / n;
      const q = spec.at(u, -1, -0.5);
      const r = spec.at(u, 1, -0.5);
      const T: Xform = (x, y, z) => [q.x + x, y, q.z + z];
      cylT(mb, T, 0, 0, 0.1, q.y - 0.3, r.y, POST, POST, 6);
    }
  }

  const geo = mb.build();
  const frame = new THREE.Mesh(geo, toonMaterial({ vertexColors: true }));
  frame.name = 'Rahmen';
  group.add(frame);
  let outline: THREE.Mesh | null = null;
  if (spec.detail) {
    addSmoothNormals(geo);
    outline = new THREE.Mesh(geo, outlineMaterial(0.04));
    outline.name = 'outline';
    frame.add(outline);
  }

  return {
    group,
    update(dent, u, v) {
      cloth.setDent(dent, u, v);
    },
    dispose() {
      cloth.dispose();
      geo.dispose();
      (frame.material as THREE.Material).dispose();
    },
  };
}

// --- Alle Trampoline einer Strecke ----------------------------------------------------------------------------------

/** Ein Aufprall: Rennzeit (s), Stärke der Delle (m), Stelle auf dem Tuch. */
interface Hit {
  at: number;
  amp: number;
  u: number;
  v: number;
}

/** Delle zur Zeit tau (s) nach einem Aufprall der Stärke amp: tief hinein, dann schwingt das Tuch aus. */
export function dentAt(amp: number, tau: number): number {
  if (tau < 0 || tau > DENT_TIME) return 0;
  return amp * Math.exp(-DENT_DAMP * tau) * Math.cos(2 * Math.PI * DENT_HZ * tau);
}

export function buildTrampolines(track: Track, detail: boolean, world: World | null): MechanicView {
  const t = track;
  const group = new THREE.Group();
  group.name = 'Trampoline';
  const pieces: TrampolinePiece[] = [];
  const centers: THREE.Vector3[] = [];
  const specs: TrampolineSpec[] = [];
  for (let i = 0; i < t.trampolines.length; i++) {
    const spec = makeSpec(t, i, detail, world);
    const skin = SKINS.get(t.trampolines[i].skin);
    const piece = skin ? skin(spec) : buildDefaultTrampoline(spec);
    pieces.push(piece);
    specs.push(spec);
    centers.push(spec.at(0.5, 0, 0));
    group.add(piece.group);
  }
  const hits: (Hit | null)[] = t.trampolines.map(() => null);
  /** Je Kart (Platz): spring im vorigen Bild. */
  const seen = new Map<number, number>();
  let now = 0;

  return {
    group,
    update(time, _seconds, _dt, cam) {
      now = time / 60;
      for (let i = 0; i < pieces.length; i++) {
        const h = hits[i];
        let dent = 0;
        let u = 0.5;
        let v = 0;
        if (h) {
          if (now - h.at > DENT_TIME) hits[i] = null;
          else if (centers[i].distanceToSquared(cam) < SWING_FAR * SWING_FAR) {
            dent = dentAt(h.amp, now - h.at);
            u = h.u;
            v = h.v;
          }
        }
        pieces[i].update(dent, u, v, now);
      }
    },
    observe(karts: readonly RenderEntity[], _dt: number, _fx: FxSink) {
      for (const e of karts) {
        const was = seen.get(e.slot) ?? 0;
        const sp = e.spring;
        seen.set(e.slot, sp);
        if (sp <= 0 || sp > 30 || (was !== 0 && sp >= was) || e.respawn > 0 || e.seg >= t.total) continue;
        // Gefedert: auf welchem Trampolin, an welcher Stelle?
        projectOnTrack(t, e.x, e.z, e.seg);
        const wall = (e.springKind & SPRING_WALL) !== 0;
        const k = wall ? trampWallAt(t, proj.seg, proj.lat > 0 ? 1 : -1) : trampAt(t, proj.seg, proj.lat);
        if (k < 0) continue;
        const p = t.trampolines[k];
        let off = 0;
        for (let g = p.seg; g !== proj.seg && off <= p.count; g = t.next[g]) off++;
        const u = Math.max(0, Math.min(1, (off + 0.5 + proj.along / t.step) / p.count));
        const road = centerHeight(t, proj.seg, proj.along) + p.lat * bankAt(t, proj.seg, proj.along);
        const v = wall ? Math.max(-1, Math.min(1, ((e.y - road) / TRAMP_WALL_HEIGHT) * 2 - 1)) : Math.max(-1, Math.min(1, (proj.lat - p.lat) / p.halfWidth));
        const amp = Math.min(DENT_MAX, Math.max(DENT_MIN, DENT_MIN + DENT_PER * Math.max(0, e.vy))) * (e.springKind & SPRING_PERFECT ? DENT_PERFECT : 1);
        hits[k] = { at: now - (sp - 1) / 60, amp, u, v };
      }
    },
    dispose() {
      for (const p of pieces) p.dispose();
      specs.length = 0;
    },
  };
}
