// Autopilot: die geplante Bahn als leuchtend blaues Band auf der Fahrbahn vor dem eigenen Kart – wie die Anzeige eines
// selbstfahrenden Autos. Nur auf dem eigenen Bildschirm: Die Bahn kommt aus dem Planer dieses Geräts (planner.ts) und
// reist nicht über das Netz.
//
// Das Band folgt den Punkten des Plans (je halben Suchschritt einer), weich gerundet (Catmull-Rom), quer zur Strecke
// ausgerichtet und mit ihrer Querneigung gekippt (so liegt es auch in der Steilkurve auf der Fahrbahn). Quer: helle Mitte,
// weicher Rand. Längs: beginnt unter dem Kart, läuft voll und klingt zum Ende des Plans aus. Solange der Weg berechnet
// wird, pulsiert es und wächst mit der Suche nach vorn.

import * as THREE from 'three';
import { TRACK, rightX, rightZ } from '../game/track';

/** Quer zum Band: Abstand zur Mitte (m) und Deckkraft je Spalte. */
const COLS: readonly (readonly [number, number])[] = [
  [-1.4, 0],
  [-0.8, 0.6],
  [-0.3, 0.95],
  [0.3, 0.95],
  [0.8, 0.6],
  [1.4, 0],
];
/** So viele Zwischenpunkte je Abschnitt zwischen zwei Planpunkten. */
const SUB = 3;
/** Höchstzahl der Reihen (Planpunkte × SUB). */
const MAX_ROWS = 1200;
/** So hoch über der Fahrbahn (m) – knapp, damit es nicht flimmert. */
const LIFT = 0.07;
/** Einblenden über so viele Meter ab dem Kart, Ausklingen auf dem letzten Anteil der Bahn. */
const FADE_IN = 2.5;
const FADE_OUT = 0.3;
/** Farben: Mitte und Rand (linear, wie die anderen Vertexfarben). */
const CORE = new THREE.Color(0x5b8cff);
const EDGE = new THREE.Color(0x1f4fe0);

export class AutoPathView {
  readonly mesh: THREE.Mesh;
  private readonly pos = new Float32Array(MAX_ROWS * COLS.length * 3);
  private readonly col = new Float32Array(MAX_ROWS * COLS.length * 4);
  private readonly geo = new THREE.BufferGeometry();
  private readonly mat: THREE.MeshBasicMaterial;
  /** Wie sichtbar das Band gerade ist (weich ein- und ausgeblendet). */
  private shown = 0;
  private readonly pts: number[] = [];

  constructor() {
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    const idx: number[] = [];
    const c = COLS.length;
    for (let r = 0; r < MAX_ROWS - 1; r++) {
      for (let k = 0; k < c - 1; k++) {
        const a = r * c + k;
        idx.push(a, a + c, a + 1, a + 1, a + c, a + c + 1);
      }
    }
    this.geo.setIndex(idx);
    this.geo.setDrawRange(0, 0);
    this.mat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.name = 'Autopilot-Bahn';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    this.mesh.visible = false;
  }

  /**
   * Neu zeichnen. path: Punkte des Plans (x, y, z, Abschnitt je Punkt; leer = keine Bahn), from: wo das Kart gerade
   * gezeichnet wird (x, y, z, Abschnitt), calc: der Weg wird noch berechnet (pulsieren), time: Sekunden für das Pulsieren.
   */
  update(path: readonly number[], from: readonly number[], calc: boolean, time: number, dt: number): void {
    const want = path.length >= 8 ? 1 : 0;
    this.shown += (want - this.shown) * Math.min(1, dt * (want ? 6 : 4));
    if (this.shown < 0.01 || path.length < 8) {
      this.mesh.visible = this.shown >= 0.01 && this.geo.drawRange.count > 0;
      this.mat.opacity = this.shown;
      return;
    }
    this.mesh.visible = true;
    this.mat.opacity = 1;
    // Punkte: ab dem Kart, dann die des Plans.
    const p = this.pts;
    p.length = 0;
    p.push(...from);
    for (let i = 0; i < path.length; i += 4) {
      // (Punkte, die schon hinter dem Kart liegen oder fast auf ihm, fallen weg.)
      if (p.length === 4 && Math.hypot(path[i] - from[0], path[i + 2] - from[2]) < 0.8) continue;
      p.push(path[i], path[i + 1], path[i + 2], path[i + 3]);
    }
    const n = p.length / 4;
    if (n < 2) return;
    // Länge der Bahn (für Ein- und Ausblenden).
    let total = 0;
    for (let i = 1; i < n; i++) total += Math.hypot(p[i * 4] - p[i * 4 - 4], p[i * 4 + 2] - p[i * 4 - 2]);
    const pulse = calc ? 0.6 + 0.3 * Math.sin(time * 7) : 1;
    const t = TRACK;
    const c = COLS.length;
    let rows = 0;
    let run = 0;
    let lx = p[0];
    let lz = p[2];
    for (let i = 0; i < n - 1 && rows < MAX_ROWS; i++) {
      const i0 = Math.max(0, i - 1);
      const i2 = i + 1;
      const i3 = Math.min(n - 1, i + 2);
      for (let k = 0; k < (i === n - 2 ? SUB + 1 : SUB) && rows < MAX_ROWS; k++) {
        const u = k / SUB;
        const x = catmull(p[i0 * 4], p[i * 4], p[i2 * 4], p[i3 * 4], u);
        const y = catmull(p[i0 * 4 + 1], p[i * 4 + 1], p[i2 * 4 + 1], p[i3 * 4 + 1], u);
        const z = catmull(p[i0 * 4 + 2], p[i * 4 + 2], p[i2 * 4 + 2], p[i3 * 4 + 2], u);
        const seg = Math.max(0, Math.min(t.total - 1, Math.round(u < 0.5 ? p[i * 4 + 3] : p[i2 * 4 + 3])));
        run += Math.hypot(x - lx, z - lz);
        lx = x;
        lz = z;
        const rx = rightX(t, seg);
        const rz = rightZ(t, seg);
        const bank = t.bank[seg];
        const fade = Math.min(1, run / FADE_IN) * Math.min(1, (total - run) / (total * FADE_OUT));
        const a = Math.max(0, fade) * pulse * this.shown;
        for (let q = 0; q < c; q++) {
          const [lat, alpha] = COLS[q];
          const o = (rows * c + q) * 3;
          this.pos[o] = x + rx * lat;
          this.pos[o + 1] = y + lat * bank + LIFT;
          this.pos[o + 2] = z + rz * lat;
          const m = Math.abs(lat) < 0.5 ? CORE : EDGE;
          const oc = (rows * c + q) * 4;
          this.col[oc] = m.r;
          this.col[oc + 1] = m.g;
          this.col[oc + 2] = m.b;
          this.col[oc + 3] = alpha * a;
        }
        rows++;
      }
    }
    (this.geo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (this.geo.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
    this.geo.setDrawRange(0, Math.max(0, rows - 1) * (c - 1) * 6);
  }

  dispose(): void {
    this.geo.dispose();
    this.mat.dispose();
  }
}

function catmull(p0: number, p1: number, p2: number, p3: number, u: number): number {
  const u2 = u * u;
  const u3 = u2 * u;
  return 0.5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (3 * p1 - p0 - 3 * p2 + p3) * u3);
}
