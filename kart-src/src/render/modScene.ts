// Spezialrunden, die etwas Eigenes in die Welt stellen: die Dampfwalze, Meteoriten mit ihren Warnkreisen, die glühenden
// Lavaränder, die Sturmschlieren – dazu die Augenblicke, in denen sich etwas für alle ändert (Bescherung, Glücksrad,
// Ausscheiden). Gerechnet wird das alles beim Host (hostGame.ts); hier wird es nur gezeigt und hörbar gemacht.

import * as THREE from 'three';
import {
  LAVA_EDGE,
  METEOR_AFTER,
  METEOR_FALL,
  METEOR_RADIUS,
  MOD_CHAIRS,
  MOD_GIFT,
  MOD_LAVA,
  MOD_METEOR,
  MOD_ROLLER,
  MOD_STORM,
  MOD_WHEEL,
  ROLLER_DELAY,
  rollerFromWire,
  rollerSpeed,
  stormAt,
} from '../game/mods';
import { newRollerPose, rollerPose } from '../game/roller';
import { LAVA_SKIP } from '../game/sim';
import { EDGE_FREE_L, EDGE_FREE_R, rightX, rightZ, type Track } from '../game/track';
import type { RaceView, RenderEntity } from '../game/view';
import { THING_METEOR, type SnapshotThing } from '../net/protocol';
import type { FxSink } from './fxApi';
import type { SceneEvent } from './raceScene';
import { toonMaterial, withOutline } from './toon';

/** Was die Spezialrunden von der Szene brauchen: Teilchen, Comic-Wörter, Töne, Wackeln. */
export interface ModHost {
  readonly fx: FxSink;
  burst(x: number, y: number, z: number, count: number, speed: number, hex: number, glow: boolean, size?: number, life?: number, up?: number): void;
  popAt(word: string, x: number, y: number, z: number, style: string, size: number): void;
  /** Ton an einem Ort der Welt (Lautstärke und Richtung aus Sicht der Kamera). */
  sound(kind: SceneEvent['kind'], x: number, y: number, z: number, reach?: number): void;
  /** Ton für das eigene Kart (voll, mittig). */
  soundHere(kind: SceneEvent['kind']): void;
  shake(amount: number): void;
}

const CONFETTI = [0xff5a4e, 0xffd23f, 0x45d6a0, 0x4fa8ff, 0xc77dff, 0xffffff];

// --- Dampfwalze ------------------------------------------------------------------------------------------------------

const DRUM_R = 1.2;
const DRUM_AT = 1.0;
/** Wie weit die Trommel über die Fahrbahnkante reicht (m, je Seite) – so weit, wie sie plättet. */
const DRUM_OVER = 1.1;

function stripeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 16;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ffc21a';
  g.fillRect(0, 0, 64, 16);
  g.fillStyle = '#1d1b22';
  for (let x = -16; x < 64; x += 16) {
    g.beginPath();
    g.moveTo(x, 16);
    g.lineTo(x + 8, 16);
    g.lineTo(x + 16, 0);
    g.lineTo(x + 8, 0);
    g.closePath();
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface RollerParts {
  group: THREE.Group;
  /** Teile, deren Breite sich nach der Fahrbahn richtet (Trommel, Joch, Gefahrenstreifen). */
  drum: THREE.Mesh;
  yoke: THREE.Mesh;
  stripe: THREE.Mesh;
  stripeTex: THREE.CanvasTexture;
  plates: THREE.Mesh[];
  rims: THREE.Mesh[];
  wheels: THREE.Group[];
  beacon: THREE.MeshToonMaterial;
  beaconMesh: THREE.Mesh;
  lamps: THREE.MeshToonMaterial;
}

function buildRoller(): RollerParts {
  const group = new THREE.Group();
  group.name = 'Dampfwalze';
  const yellow = toonMaterial({ color: 0xf2b324 });
  const dark = toonMaterial({ color: 0x3b414d });
  const steel = toonMaterial({ color: 0x5d6574 });
  const rubber = toonMaterial({ color: 0x24262c });
  const glass = toonMaterial({ color: 0x2c4a66, emissive: 0x7fb4d9, emissiveIntensity: 0.18 });
  const cream = toonMaterial({ color: 0xf4ead2 });
  const lamps = toonMaterial({ color: 0xfff4c2, emissive: 0xffe9a0, emissiveIntensity: 0.6 });
  const beacon = toonMaterial({ color: 0xff7a1a, emissive: 0xff5a00, emissiveIntensity: 0.4 });
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, line = 0.05): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (line > 0) withOutline(m, line);
    group.add(m);
    return m;
  };

  // Vorn die Trommel (Achse quer), Länge 1 – die Breite setzt frame().
  const drumGeo = new THREE.CylinderGeometry(DRUM_R, DRUM_R, 1, 28, 1);
  drumGeo.rotateZ(Math.PI / 2);
  const drum = add(drumGeo, steel, 0, DRUM_R, DRUM_AT, 0.06);
  // Rillen auf der Trommel, damit man sie rollen sieht.
  const grooveGeo = new THREE.BoxGeometry(1, 0.12, 0.16);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const g = new THREE.Mesh(grooveGeo, dark);
    g.position.set(0, Math.sin(a) * (DRUM_R - 0.02), Math.cos(a) * (DRUM_R - 0.02));
    g.rotation.x = -a;
    drum.add(g);
  }
  const rimGeo = new THREE.CylinderGeometry(DRUM_R + 0.07, DRUM_R + 0.07, 0.2, 28);
  rimGeo.rotateZ(Math.PI / 2);
  const rims = [add(rimGeo, yellow, 0, DRUM_R, DRUM_AT, 0.04), add(rimGeo, yellow, 0, DRUM_R, DRUM_AT, 0.04)];
  // Das Joch über der Trommel und die Seitenplatten.
  const yoke = add(new THREE.BoxGeometry(1, 0.42, 0.6), yellow, 0, 2.62, DRUM_AT - 0.15, 0.05);
  const stripeTex = stripeTexture();
  const stripeMat = new THREE.MeshToonMaterial({ color: 0xffffff, map: stripeTex });
  const stripe = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.3), stripeMat);
  stripe.position.set(0, 2.62, DRUM_AT + 0.16);
  group.add(stripe);
  const plateGeo = new THREE.BoxGeometry(0.22, 1.9, 1.5);
  const plates = [add(plateGeo, yellow, 0, 1.7, DRUM_AT - 0.1, 0.05), add(plateGeo, yellow, 0, 1.7, DRUM_AT - 0.1, 0.05)];
  // Rumpf, Motorhaube, Kabine mit Dach, Schornstein, Rundumleuchte.
  add(new THREE.BoxGeometry(2.9, 1.25, 3.0), yellow, 0, 1.3, -1.85, 0.06);
  add(new THREE.BoxGeometry(2.2, 0.55, 1.5), yellow, 0, 2.15, -0.95, 0.05);
  add(new THREE.BoxGeometry(2.5, 0.16, 0.16), dark, 0, 0.72, -0.3, 0.03);
  add(new THREE.BoxGeometry(2.1, 1.0, 1.35), glass, 0, 2.45, -2.55, 0.05);
  add(new THREE.BoxGeometry(0.16, 1.0, 0.16), cream, 1.05, 2.45, -1.9, 0.03);
  add(new THREE.BoxGeometry(0.16, 1.0, 0.16), cream, -1.05, 2.45, -1.9, 0.03);
  add(new THREE.BoxGeometry(2.6, 0.2, 1.9), cream, 0, 3.05, -2.45, 0.05);
  add(new THREE.CylinderGeometry(0.17, 0.22, 1.05, 12), dark, 0.78, 2.75, -0.75, 0.04);
  add(new THREE.CylinderGeometry(0.25, 0.25, 0.1, 12), steel, 0.78, 3.25, -0.75, 0.03);
  const beaconMesh = add(new THREE.CylinderGeometry(0.14, 0.17, 0.24, 12), beacon, -0.7, 3.27, -2.45, 0.03);
  // Scheinwerfer oben auf dem Joch, nach vorn gerichtet.
  const lampGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.16, 14);
  lampGeo.rotateX(Math.PI / 2);
  const caseGeo = new THREE.BoxGeometry(0.5, 0.4, 0.3);
  for (const x of [0.9, -0.9]) {
    add(caseGeo, dark, x, 3.0, DRUM_AT - 0.2, 0.03);
    add(lampGeo, lamps, x, 3.0, DRUM_AT - 0.02, 0.03);
  }
  // Hinten zwei große Räder.
  const wheels: THREE.Group[] = [];
  const tyreGeo = new THREE.CylinderGeometry(0.98, 0.98, 0.62, 22);
  tyreGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.66, 12);
  hubGeo.rotateZ(Math.PI / 2);
  const spokeGeo = new THREE.BoxGeometry(0.68, 0.14, 1.5);
  for (const side of [-1, 1]) {
    const w = new THREE.Group();
    w.position.set(side * 1.72, 0.98, -2.45);
    const tyre = new THREE.Mesh(tyreGeo, rubber);
    withOutline(tyre, 0.05);
    const hub = new THREE.Mesh(hubGeo, yellow);
    const spoke = new THREE.Mesh(spokeGeo, dark);
    w.add(tyre, hub, spoke);
    group.add(w);
    wheels.push(w);
  }
  group.visible = false;
  return { group, drum, yoke, stripe, stripeTex, plates, rims, wheels, beacon, beaconMesh, lamps };
}

// --- Meteoriten ------------------------------------------------------------------------------------------------------

interface MeteorView {
  id: number;
  group: THREE.Group;
  ring: THREE.Mesh;
  fill: THREE.Mesh;
  scorch: THREE.Mesh;
  rock: THREE.Group;
  /** Geschätztes Alter in Ticks (zwischen den Ständen weitergezählt). */
  age: number;
  hit: boolean;
  whistled: boolean;
  /** Woher er kommt (Einheitsvektor waagerecht). */
  dx: number;
  dz: number;
  x: number;
  y: number;
  z: number;
  seen: boolean;
}

const METEOR_HEIGHT = 72;
const METEOR_SIDE = 44;

// --- Lavaränder ------------------------------------------------------------------------------------------------------

function lavaTexture(): THREE.CanvasTexture {
  const w = 128;
  const h = 128;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.fillStyle = '#c7260f';
  g.fillRect(0, 0, w, h);
  // Glühende Adern und helle Blasen – kachelbar (alles, was über den Rand ragt, noch einmal auf der anderen Seite).
  let seed = 7;
  const rnd = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const blob = (x: number, y: number, r: number, color: string): void => {
    for (const ox of [-w, 0, w]) {
      for (const oy of [-h, 0, h]) {
        g.beginPath();
        g.ellipse(x + ox, y + oy, r, r * 0.7, 0, 0, Math.PI * 2);
        g.fillStyle = color;
        g.fill();
      }
    }
  };
  for (let i = 0; i < 34; i++) blob(rnd() * w, rnd() * h, 6 + rnd() * 14, '#ff5a1a');
  for (let i = 0; i < 26; i++) blob(rnd() * w, rnd() * h, 4 + rnd() * 8, '#ff9a2a');
  for (let i = 0; i < 18; i++) blob(rnd() * w, rnd() * h, 2 + rnd() * 4, '#ffe066');
  // Dunkle Krusten.
  for (let i = 0; i < 14; i++) blob(rnd() * w, rnd() * h, 3 + rnd() * 7, '#5a160c');
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Ab hier (m neben der Fahrbahn) glüht es; die Lava selbst beginnt bei LAVA_EDGE. */
const LAVA_FROM = 0.25;
const LAVA_WIDTH = 4.5;

/** Zwei glühende Streifen links und rechts entlang aller Fahrbahnen (nicht an Gabelungen, Lücken und Sonderstrecken). */
function buildLava(t: Track, tex: THREE.CanvasTexture): THREE.Mesh {
  const pos: number[] = [];
  const uv: number[] = [];
  const col: number[] = [];
  const v = new Float64Array(t.total);
  // Weg längs je Abschnitt (für die Textur).
  for (let i = 0; i < t.total; i++) v[i] = i * t.step;
  const edgeOk = (i: number, sgn: number): boolean => (t.edge[i] & (LAVA_SKIP | (sgn < 0 ? EDGE_FREE_L : EDGE_FREE_R))) === 0;
  const point = (i: number, lat: number, out: number[]): void => {
    out.push(t.px[i] + rightX(t, i) * lat, t.py[i] + lat * t.bank[i] + 0.045, t.pz[i] + rightZ(t, i) * lat);
  };
  const a: number[] = [];
  const b: number[] = [];
  const c: number[] = [];
  const d: number[] = [];
  for (let i = 0; i < t.total; i++) {
    const j = t.next[i];
    if (j < 0 || j >= t.total) continue;
    for (const sgn of [-1, 1]) {
      if (!edgeOk(i, sgn) || !edgeOk(j, sgn)) continue;
      // Nicht über die Bande hinaus: so weit, wie Platz ist (mindestens bis knapp hinter die tödliche Linie).
      const outI = Math.max(LAVA_EDGE + 0.6, Math.min(LAVA_WIDTH, t.wh[i] - t.rh[i]));
      const outJ = Math.max(LAVA_EDGE + 0.6, Math.min(LAVA_WIDTH, t.wh[j] - t.rh[j]));
      a.length = b.length = c.length = d.length = 0;
      point(i, sgn * (t.rh[i] + LAVA_FROM), a);
      point(i, sgn * (t.rh[i] + outI), b);
      point(j, sgn * (t.rh[j] + LAVA_FROM), c);
      point(j, sgn * (t.rh[j] + outJ), d);
      // Ein Sprung im Netz (Einmündung) – lieber auslassen als quer über die Strecke ziehen.
      if (Math.abs(a[0] - c[0]) + Math.abs(a[2] - c[2]) > t.step * 4) continue;
      const v0 = v[i] / 7;
      const v1 = v0 + t.step / 7;
      const quad = sgn > 0 ? [a, b, c, c, b, d] : [a, c, b, b, c, d];
      const uvs = sgn > 0 ? [0, v0, 1, v0, 0, v1, 0, v1, 1, v0, 1, v1] : [0, v0, 0, v1, 1, v0, 1, v0, 0, v1, 1, v1];
      for (const p of quad) pos.push(p[0], p[1], p[2]);
      uv.push(...uvs);
      // Am inneren Rand dunkler (Kruste), nach außen voll.
      for (const p of quad) {
        const inner = p === a || p === c;
        col.push(inner ? 0.55 : 1, inner ? 0.35 : 1, inner ? 0.3 : 1);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeBoundingSphere();
  const mat = new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'Lavaränder';
  mesh.frustumCulled = false;
  return mesh;
}

// --- Sturmschlieren --------------------------------------------------------------------------------------------------

const STREAKS = 70;

export class ModScene {
  readonly group = new THREE.Group();
  private track: Track | null = null;
  private roller: RollerParts | null = null;
  private rollerDist = Number.NaN;
  private rollerWire = Number.NaN;
  private rollerWireAt = 0;
  private rollerV = 0;
  private rollerRumble = 0;
  private rollerWhistle = 0;
  private rollerSmoke = 0;
  private readonly pose = newRollerPose();
  private readonly meteors: MeteorView[] = [];
  private meteorGeo: { ring: THREE.RingGeometry; fill: THREE.CircleGeometry; rock: THREE.IcosahedronGeometry; shell: THREE.SphereGeometry } | null = null;
  private meteorMats: { ring: THREE.MeshBasicMaterial; rock: THREE.MeshToonMaterial; shell: THREE.MeshBasicMaterial } | null = null;
  private lava: THREE.Mesh | null = null;
  private lavaTex: THREE.CanvasTexture | null = null;
  private streaks: THREE.LineSegments | null = null;
  private streakPos: Float32Array | null = null;
  private streakLife = new Float32Array(STREAKS);
  private stormWas = 0;
  private stormWait = 0;
  private giftCount = -1;
  private wheelMod = -1;
  private outMask = 0;
  private time = 0;

  constructor(private readonly host: ModHost) {
    this.group.name = 'Spezialrunde';
  }

  /** Neue Strecke: alles, was an ihr hängt, neu bauen (die Lavaränder erst, wenn sie gebraucht werden). */
  setTrack(t: Track): void {
    if (this.track === t) return;
    this.track = t;
    if (this.lava) {
      this.group.remove(this.lava);
      this.lava.geometry.dispose();
      (this.lava.material as THREE.Material).dispose();
      this.lava = null;
    }
    this.reset();
  }

  /** Vor jedem Rennen: nichts nachwirken lassen. */
  reset(): void {
    this.rollerDist = Number.NaN;
    this.rollerWire = Number.NaN;
    this.rollerV = 0;
    this.giftCount = -1;
    this.wheelMod = -1;
    this.outMask = 0;
    this.stormWas = 0;
    for (const m of this.meteors) m.group.visible = false;
    if (this.roller) this.roller.group.visible = false;
    if (this.streaks) this.streaks.visible = false;
  }

  /**
   * Pro Bild. mod ist die gerade geltende Modifikation (beim Glücksrad die gedrehte), race.mod die der Runde.
   * outMask: Reise nach Jerusalem – wer schon raus ist (für den Knall beim Ausscheiden).
   */
  frame(race: RaceView, mod: number, entities: RenderEntity[], me: RenderEntity | null, things: SnapshotThing[], dt: number, nowSec: number): void {
    const t = this.track;
    if (!t) return;
    this.time += dt;
    this.updateRoller(t, race, me, dt, nowSec);
    this.updateMeteors(things, mod === MOD_METEOR || things.some((th) => th.kind === THING_METEOR), me, dt);
    this.updateLava(t, mod === MOD_LAVA, dt);
    this.updateStorm(t, mod === MOD_STORM, race, me, dt);
    this.moments(race, mod, entities, me);
  }

  // --- Dampfwalze ----------------------------------------------------------------------------------------------------

  private updateRoller(t: Track, race: RaceView, me: RenderEntity | null, dt: number, nowSec: number): void {
    if (race.mod !== MOD_ROLLER) {
      if (this.roller) this.roller.group.visible = false;
      return;
    }
    if (!this.roller) {
      this.roller = buildRoller();
      this.group.add(this.roller.group);
    }
    const r = this.roller;
    const wire = rollerFromWire(race.modA, race.modB);
    // Zwischen den Ständen weiterrollen; das Tempo aus den letzten Ständen (holt sie auf, ist sie schneller).
    if (wire !== this.rollerWire) {
      if (this.rollerWire === this.rollerWire && nowSec > this.rollerWireAt) {
        const inst = (wire - this.rollerWire) / Math.max(1 / 90, nowSec - this.rollerWireAt);
        if (inst >= 0 && inst < 80) this.rollerV += (inst - this.rollerV) * 0.35;
      }
      this.rollerWire = wire;
      this.rollerWireAt = nowSec;
    }
    if (race.time < ROLLER_DELAY) this.rollerV = 0;
    else this.rollerV = Math.max(this.rollerV, rollerSpeed(race.time) * 0.9);
    if (this.rollerDist !== this.rollerDist || Math.abs(wire - this.rollerDist) > 25) this.rollerDist = wire;
    else {
      this.rollerDist += this.rollerV * dt;
      this.rollerDist += (wire - this.rollerDist) * Math.min(1, dt * 3);
    }
    const p = rollerPose(t, this.rollerDist, this.pose);
    const g = r.group;
    g.visible = true;
    // Neigung: längs wie die Strecke, quer wie die Fahrbahn.
    const a = p.seg;
    const slope = (t.py[t.next[a]] - t.py[t.prev[a]]) / (2 * t.step);
    g.position.set(p.x, p.y, p.z);
    g.rotation.set(-Math.atan(slope), p.heading, -Math.atan(t.bank[a]), 'YXZ');
    // Breite nach der Fahrbahn.
    const half = p.half + DRUM_OVER;
    r.drum.scale.x = half * 2;
    r.drum.rotation.x = -this.rollerDist / DRUM_R;
    r.yoke.scale.x = half * 2 + 0.5;
    r.stripe.scale.x = half * 2 + 0.5;
    r.stripeTex.repeat.x = (half * 2 + 0.5) / 1.2;
    r.plates[0].position.x = half + 0.13;
    r.plates[1].position.x = -half - 0.13;
    r.rims[0].position.x = half - 0.1;
    r.rims[1].position.x = -half + 0.1;
    for (const w of r.wheels) w.rotation.x = -this.rollerDist / 0.98;
    const on = race.time >= ROLLER_DELAY;
    r.beacon.emissiveIntensity = on ? 0.3 + 1.4 * Math.max(0, Math.sin(this.time * 9)) : 0.2;
    r.beaconMesh.rotation.y += dt * 8;
    r.lamps.emissiveIntensity = on ? 0.9 : 0.4;

    // Rauch aus dem Schornstein, Staub an der Trommel.
    const fx = Math.sin(p.heading);
    const fz = Math.cos(p.heading);
    const rx = rightX(t, p.seg);
    const rz = rightZ(t, p.seg);
    this.rollerSmoke -= dt;
    if (this.rollerSmoke <= 0) {
      this.rollerSmoke = on ? 0.06 : 0.22;
      // Schornstein: 0,78 m nach links (lokal +x ist links), 0,75 m nach hinten.
      const sx = p.x - rx * 0.78 - fx * 0.75;
      const sz = p.z - rz * 0.78 - fz * 0.75;
      this.host.fx.puff(sx, p.y + 3.4, sz, (Math.random() - 0.5) * 0.8 - fx * this.rollerV * 0.3, 2.6 + Math.random(), (Math.random() - 0.5) * 0.8 - fz * this.rollerV * 0.3, 1.1, 0.5, on ? 0x55525c : 0x8a8792, 0.9, -0.6);
      if (on && this.rollerV > 5) {
        for (const side of [-1, 1]) {
          const ex = p.x + rx * side * half + fx * (DRUM_AT + DRUM_R * 0.8);
          const ez = p.z + rz * side * half + fz * (DRUM_AT + DRUM_R * 0.8);
          this.host.fx.puff(ex, p.y + 0.3, ez, fx * 3 + rx * side * 2, 0.8, fz * 3 + rz * side * 2, 0.6, 0.6, 0xb9ad98, 1.6, 0);
        }
      }
    }
    if (!me || !on) return;
    // Wie nah sie dem eigenen Kart im Nacken sitzt: Grollen, Pfeife, der Boden bebt.
    const d = Math.hypot(me.x - p.x, me.z - p.z);
    if (d < 45 && me.respawn === 0) this.host.shake(0.18 * (1 - d / 45));
    this.rollerRumble -= dt;
    if (d < 80 && this.rollerRumble <= 0) {
      this.rollerRumble = 1.9;
      this.host.sound('rumble', p.x, p.y + 1, p.z, 110);
    }
    this.rollerWhistle -= dt;
    if (d < 32 && this.rollerWhistle <= 0) {
      this.rollerWhistle = 7;
      this.host.sound('whistle', p.x, p.y + 3, p.z, 150);
    }
  }

  // --- Meteoriten ----------------------------------------------------------------------------------------------------

  private meteorView(): MeteorView {
    for (const m of this.meteors) if (!m.seen && !m.group.visible) return m;
    if (!this.meteorGeo || !this.meteorMats) {
      this.meteorGeo = {
        ring: new THREE.RingGeometry(METEOR_RADIUS - 0.32, METEOR_RADIUS, 48),
        fill: new THREE.CircleGeometry(METEOR_RADIUS, 48),
        rock: new THREE.IcosahedronGeometry(1.25, 1),
        shell: new THREE.SphereGeometry(1.75, 16, 12),
      };
      this.meteorGeo.ring.rotateX(-Math.PI / 2);
      this.meteorGeo.fill.rotateX(-Math.PI / 2);
      // Kantig, nicht rund.
      const pos = this.meteorGeo.rock.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const k = 0.82 + 0.3 * Math.abs(Math.sin(pos.getX(i) * 4.1 + pos.getY(i) * 2.3 + pos.getZ(i) * 3.7));
        pos.setXYZ(i, pos.getX(i) * k, pos.getY(i) * k, pos.getZ(i) * k);
      }
      this.meteorGeo.rock.computeVertexNormals();
      this.meteorMats = {
        ring: new THREE.MeshBasicMaterial({ color: 0xff3b1f, transparent: true, opacity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
        rock: toonMaterial({ color: 0x5b4334, emissive: 0xff4a10, emissiveIntensity: 0.35 }),
        shell: new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }),
      };
    }
    const geo = this.meteorGeo;
    const mats = this.meteorMats!;
    const group = new THREE.Group();
    group.name = 'Meteorit';
    const ring = new THREE.Mesh(geo.ring, mats.ring.clone());
    const fill = new THREE.Mesh(geo.fill, mats.ring.clone());
    const scorch = new THREE.Mesh(geo.fill, new THREE.MeshBasicMaterial({ color: 0x241612, transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    ring.renderOrder = fill.renderOrder = scorch.renderOrder = 2;
    const rock = new THREE.Group();
    const body = new THREE.Mesh(geo.rock, mats.rock);
    withOutline(body, 0.07);
    const shell = new THREE.Mesh(geo.shell, mats.shell);
    rock.add(body, shell);
    group.add(ring, fill, scorch, rock);
    this.group.add(group);
    const m: MeteorView = { id: -1, group, ring, fill, scorch, rock, age: 0, hit: false, whistled: false, dx: 0, dz: 1, x: 0, y: 0, z: 0, seen: false };
    this.meteors.push(m);
    return m;
  }

  private updateMeteors(things: SnapshotThing[], active: boolean, me: RenderEntity | null, dt: number): void {
    for (const m of this.meteors) m.seen = false;
    if (active) {
      for (const th of things) {
        if (th.kind !== THING_METEOR) continue;
        let m = this.meteors.find((x) => x.id === th.id && x.group.visible);
        if (!m) {
          m = this.meteorView();
          m.id = th.id;
          m.age = th.age;
          m.hit = th.stage > 0 || th.age >= METEOR_FALL;
          m.whistled = m.hit;
          // Woher: je Meteorit fest, schräg von der Seite.
          const a = th.id * 2.399;
          m.dx = Math.cos(a);
          m.dz = Math.sin(a);
          m.group.visible = true;
        }
        m.seen = true;
        m.x = th.x;
        m.y = th.y;
        m.z = th.z;
        // Weiterzählen, aber nicht weit von dem weg, was der Host sagt.
        m.age += dt * 60;
        if (m.age < th.age) m.age = th.age;
        else if (m.age > th.age + 8) m.age = th.age + 8;
        if (th.stage > 0 && !m.hit) m.age = Math.max(m.age, METEOR_FALL);
        this.stepMeteor(m, me, dt);
      }
    }
    for (const m of this.meteors) {
      if (m.seen || !m.group.visible) continue;
      m.group.visible = false;
      m.id = -1;
    }
  }

  private stepMeteor(m: MeteorView, me: RenderEntity | null, dt: number): void {
    m.group.position.set(m.x, m.y, m.z);
    const k = Math.min(1, m.age / METEOR_FALL);
    const ringMat = m.ring.material as THREE.MeshBasicMaterial;
    const fillMat = m.fill.material as THREE.MeshBasicMaterial;
    const scorchMat = m.scorch.material as THREE.MeshBasicMaterial;
    if (!m.hit && m.age >= METEOR_FALL) {
      m.hit = true;
      const h = this.host;
      h.burst(m.x, m.y + 0.8, m.z, 30, 13, 0xff8a2a, true, 0.9, 0.7, 8);
      h.burst(m.x, m.y + 0.6, m.z, 14, 7, 0x4a3a36, false, 1.3, 1.2, 4);
      for (let i = 0; i < 10; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = 5 + Math.random() * 7;
        h.fx.puff(m.x, m.y + 0.5, m.z, Math.cos(a) * s, 6 + Math.random() * 6, Math.sin(a) * s, 0.9, 0.35, 0x6b5040, 0, 18);
      }
      h.sound('bomb', m.x, m.y, m.z, 120);
      const d = me ? Math.hypot(me.x - m.x, me.z - m.z) : 99;
      if (d < 36) {
        h.shake(0.7 * (1 - d / 36));
        h.popAt('KRACH!', m.x, m.y + 3, m.z, 'hot', 4.4);
      }
    }
    if (!m.whistled && m.age >= METEOR_FALL - 48) {
      m.whistled = true;
      this.host.sound('meteor', m.x, m.y + 20, m.z, 140);
    }
    if (!m.hit) {
      // Warnkreis: pulsiert schneller, je näher der Einschlag; innen füllt er sich.
      const beat = 0.5 + 0.5 * Math.sin(this.time * (8 + 22 * k));
      ringMat.opacity = 0.55 + 0.4 * beat;
      ringMat.color.setHex(k > 0.7 && beat > 0.5 ? 0xffd23f : 0xff3b1f);
      m.ring.scale.setScalar(1 + 0.05 * beat);
      m.fill.visible = true;
      m.fill.scale.setScalar(Math.max(0.01, k));
      fillMat.opacity = 0.22 + 0.15 * k;
      m.scorch.visible = false;
      // Der Brocken: schräg von oben, immer schneller (k²), mit Feuerschweif.
      const u = 1 - k * k;
      m.rock.visible = true;
      m.rock.position.set(m.dx * METEOR_SIDE * u, 0.8 + METEOR_HEIGHT * u, m.dz * METEOR_SIDE * u);
      m.rock.rotation.x += dt * 3.1;
      m.rock.rotation.z += dt * 2.3;
      const wx = m.x + m.rock.position.x;
      const wy = m.y + m.rock.position.y;
      const wz = m.z + m.rock.position.z;
      for (let i = 0; i < 2; i++) {
        this.host.fx.spark(wx + (Math.random() - 0.5), wy + (Math.random() - 0.5), wz + (Math.random() - 0.5), m.dx * 6, 9, m.dz * 6, 0.45, 1.1, Math.random() < 0.5 ? 0xff7a1a : 0xffd23f, 0);
      }
      if (Math.random() < 0.6) this.host.fx.puff(wx, wy + 0.5, wz, m.dx * 2, 3, m.dz * 2, 1.1, 1.1, 0x4a4248, 1.4, -0.5);
    } else {
      // Krater: dunkel, glimmt nach und verblasst.
      const after = Math.min(1, (m.age - METEOR_FALL) / METEOR_AFTER);
      m.rock.visible = false;
      m.fill.visible = false;
      m.scorch.visible = true;
      m.scorch.scale.setScalar(0.85);
      scorchMat.opacity = 0.85 * (1 - after);
      ringMat.color.setHex(0xff6a1a);
      ringMat.opacity = 0.7 * (1 - after) * (0.7 + 0.3 * Math.sin(this.time * 14));
      m.ring.scale.setScalar(0.8 + 0.25 * after);
      if (Math.random() < 0.3 * (1 - after)) {
        const a = Math.random() * Math.PI * 2;
        const r = Math.random() * METEOR_RADIUS * 0.7;
        this.host.fx.spark(m.x + Math.cos(a) * r, m.y + 0.2, m.z + Math.sin(a) * r, 0, 1.6, 0, 0.6, 0.35, 0xff7a1a, -1);
      }
    }
  }

  // --- Lava ----------------------------------------------------------------------------------------------------------

  private updateLava(t: Track, on: boolean, dt: number): void {
    if (!on) {
      if (this.lava) this.lava.visible = false;
      return;
    }
    if (!this.lava) {
      this.lavaTex ??= lavaTexture();
      this.lava = buildLava(t, this.lavaTex);
      this.group.add(this.lava);
    }
    this.lava.visible = true;
    if (this.lavaTex) {
      // Die Lava fließt langsam und brodelt (zwei Wellen gegeneinander).
      this.lavaTex.offset.y -= dt * 0.08;
      this.lavaTex.offset.x = Math.sin(this.time * 0.7) * 0.06;
    }
    const mat = this.lava.material as THREE.MeshBasicMaterial;
    const glow = 0.88 + 0.12 * Math.sin(this.time * 3.3);
    mat.color.setRGB(glow, glow, glow);
  }

  // --- Orkan ---------------------------------------------------------------------------------------------------------

  private updateStorm(t: Track, on: boolean, race: RaceView, me: RenderEntity | null, dt: number): void {
    const st = on && race.time > 0 ? stormAt(race.time) : { dir: 0, k: 0, warn: 0 };
    if (!me || (st.k <= 0 && st.warn <= 0)) {
      if (this.streaks) this.streaks.visible = false;
      this.stormWas = 0;
      return;
    }
    if (!this.streaks) {
      this.streakPos = new Float32Array(STREAKS * 6);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(this.streakPos, 3));
      const mat = new THREE.LineBasicMaterial({ color: 0xf4f8ff, transparent: true, opacity: 0.6, depthWrite: false });
      this.streaks = new THREE.LineSegments(geo, mat);
      this.streaks.name = 'Sturmschlieren';
      this.streaks.frustumCulled = false;
      this.group.add(this.streaks);
      this.streakLife.fill(0);
    }
    const seg = me.seg < t.total ? me.seg : 0;
    // Wohin es bläst (Richtung der Böe quer zur Fahrbahn) und wie stark.
    const dir = st.dir || 1;
    const wx = rightX(t, seg) * dir;
    const wz = rightZ(t, seg) * dir;
    const k = Math.max(st.k, st.warn * 0.25);
    // Die Böe setzt ein: ein Fauchen.
    if (st.k > 0 && this.stormWas === 0) this.host.sound('gust', me.x - wx * 20, me.y + 2, me.z - wz * 20, 90);
    this.stormWas = st.k;
    if (st.k > 0.3) {
      this.stormWait -= dt;
      if (this.stormWait <= 0) {
        this.stormWait = 0.3;
        this.host.soundHere('storm');
      }
      this.host.shake(0.08 * st.k);
    }
    const pos = this.streakPos!;
    const speed = 26 + 18 * st.k;
    const len = 1.5 + 3.5 * st.k;
    const fx = Math.sin(me.heading);
    const fz = Math.cos(me.heading);
    const live = Math.round(STREAKS * Math.min(1, k));
    for (let i = 0; i < STREAKS; i++) {
      let life = this.streakLife[i] - dt;
      const o = i * 6;
      if (i >= live) {
        // Abgeschaltet: auf einen Punkt zusammenfallen lassen.
        pos[o + 3] = pos[o];
        pos[o + 4] = pos[o + 1];
        pos[o + 5] = pos[o + 2];
        this.streakLife[i] = 0;
        continue;
      }
      if (life <= 0) {
        // Neu: auf der Seite, von der der Wind kommt, irgendwo vor und neben dem Kart.
        life = 0.5 + Math.random() * 0.5;
        const along = -6 + Math.random() * 34;
        const across = -16 - Math.random() * 10;
        pos[o] = me.x + fx * along + wx * across;
        pos[o + 1] = me.y + 0.3 + Math.random() * 5;
        pos[o + 2] = me.z + fz * along + wz * across;
      } else {
        pos[o] += wx * speed * dt + me.vx * dt * 0.6;
        pos[o + 1] += Math.sin(this.time * 3 + i) * dt * 0.6;
        pos[o + 2] += wz * speed * dt + me.vz * dt * 0.6;
      }
      pos[o + 3] = pos[o] - wx * len;
      pos[o + 4] = pos[o + 1];
      pos[o + 5] = pos[o + 2] - wz * len;
      this.streakLife[i] = life;
    }
    const s = this.streaks!;
    s.visible = true;
    (s.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (s.material as THREE.LineBasicMaterial).opacity = 0.25 + 0.45 * k;
    // Laub und Staub, der quer über die Bahn fegt.
    if (st.k > 0.2 && Math.random() < st.k * 0.8) {
      const along = Math.random() * 24;
      const across = -10 - Math.random() * 6;
      this.host.fx.puff(me.x + fx * along + wx * across, me.y + 0.4 + Math.random(), me.z + fz * along + wz * across, wx * speed * 0.7, 0.6, wz * speed * 0.7, 0.9, 0.3, Math.random() < 0.5 ? 0x9a8a5a : 0x6f8a3a, 0, 0);
    }
  }

  // --- Augenblicke: Bescherung, Glücksrad, Ausscheiden ---------------------------------------------------------------

  private moments(race: RaceView, mod: number, entities: RenderEntity[], me: RenderEntity | null): void {
    const h = this.host;
    // Bescherung: Konfetti über jedem Kart.
    if (race.mod === MOD_GIFT || mod === MOD_GIFT) {
      const count = race.mod === MOD_GIFT ? race.modB : -1;
      if (count >= 0 && this.giftCount >= 0 && count !== this.giftCount) {
        for (const e of entities) {
          if (e.finished || e.respawn > 0) continue;
          for (const c of CONFETTI) h.burst(e.x, e.y + 2.2, e.z, 4, 5, c, false, 0.32, 1.1, 7);
        }
        if (me) h.popAt('BESCHERUNG!', me.x + me.vx * 0.5, me.y + 3, me.z + me.vz * 0.5, 'warm', 4.4);
        h.soundHere('ring');
      }
      this.giftCount = count;
    } else this.giftCount = -1;
    // Glücksrad: Die Regel wechselt – golden wirbelnd um das eigene Kart.
    if (race.mod === MOD_WHEEL) {
      if (this.wheelMod >= 0 && race.modA !== this.wheelMod && me) {
        h.burst(me.x, me.y + 1.6, me.z, 22, 9, 0xffd23f, true, 0.55, 0.7, 4);
        h.popAt('DREH!', me.x + me.vx * 0.5, me.y + 3, me.z + me.vz * 0.5, 'warm', 4);
        h.soundHere('portal');
      }
      this.wheelMod = race.modA;
    } else this.wheelMod = -1;
    // Reise nach Jerusalem: Wer rausfliegt, verpufft mit Knall – und die Pfeife schrillt für alle.
    if (race.mod === MOD_CHAIRS) {
      const fresh = race.modA & ~this.outMask;
      if (fresh !== 0 && race.time > 0) {
        for (const e of entities) {
          if ((fresh & (1 << e.slot)) === 0) continue;
          h.burst(e.x, e.y + 1.2, e.z, 26, 11, 0xff8a3d, true, 0.8, 0.7, 6);
          h.burst(e.x, e.y + 1, e.z, 14, 6, 0x5a5560, false, 1.2, 1.1, 3);
          h.popAt('RAUS!', e.x, e.y + 3, e.z, 'hot', 5);
          h.sound('bomb', e.x, e.y, e.z, 140);
        }
        h.soundHere('whistle');
        if (me && (fresh & (1 << me.slot)) !== 0) h.shake(0.8);
      }
      this.outMask = race.modA;
    } else this.outMask = 0;
  }

  dispose(): void {
    if (this.lava) {
      this.lava.geometry.dispose();
      (this.lava.material as THREE.Material).dispose();
    }
    this.lavaTex?.dispose();
    this.roller?.stripeTex.dispose();
    if (this.meteorGeo) for (const g of Object.values(this.meteorGeo)) g.dispose();
    this.streaks?.geometry.dispose();
    this.group.clear();
  }
}
