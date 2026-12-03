// Abfahrt der Hölle: die Schranke vor dem Bohlendamm.
//
// Die Abzweigung über den Bergsee hat an ihrer Mündung ein Tor nach Fahrplan (TrackDef gates mit every): solange es zu ist,
// läuft die Bande der Hauptstrecke durch. Gezeichnet ist es als rot-weiße Schranke quer über den Damm, gleich hinter der
// Mündung, mit einer Ampel am Pfosten: grün, solange offen; drei Sekunden vor dem Schließen blinkt sie gelb, zu ist sie rot
// (die Glocke dazu läutet raceScene.ts). Beim Schließen senkt sich der Baum in einer halben Sekunde, beim Öffnen hebt er
// sich ebenso. Rein eine Funktion der Rennzeit; keine eigenen Shader, keine Lichtquellen.

import * as THREE from 'three';
import { planActive, planSince, planUntil, type Gate } from '../../game/mechanics';
import { rightX, rightZ, type Track } from '../../game/track';
import { MeshBuilder } from '../build';
import type { MechanicView } from '../mechanics';
import { rgb, toonMaterial, withOutline } from '../toon';

const ROT = rgb(0xe0302a);
const WEISS = rgb(0xf4f0e8);
const STAHL = rgb(0x3a3640);
const AUS = new THREE.Color(0x2a2226);
const GRUEN = new THREE.Color(0x4cff7a);
const GELB = new THREE.Color(0xffd23f);
const ROT_L = new THREE.Color(0xff3a2a);

/** Ticks, in denen sich der Baum senkt bzw. hebt. */
const SCHWENK = 30;

export function buildHoelle(track: Track, detail: boolean): MechanicView {
  const t = track;
  const group = new THREE.Group();
  group.name = 'Schranke';
  const disposables: { dispose(): void }[] = [];
  const gate: Gate | undefined = t.gates.find((g) => g.only === 0 && t.branchOf[g.first] >= 0 && g.plan.period > 0);
  let baum: THREE.Group | null = null;
  let lampe: THREE.MeshBasicMaterial | null = null;
  let seite = 1;
  if (gate) {
    const br = t.branches[t.branchOf[gate.first]];
    // Gleich hinter der Mündung: der erste Abschnitt, auf dem die Abzweigung frei von der Hauptstrecke liegt
    let seg = gate.first;
    while (seg < br.first + br.count - 1 && t.twin[seg] >= 0) seg++;
    seg = Math.min(seg + 2, br.first + br.count - 1);
    const side = br.side;
    seite = side;
    const wh = t.wh[seg];
    const rx = rightX(t, seg);
    const rz = rightZ(t, seg);
    // Pfosten außen (von der Hauptstrecke abgewandt), der Baum reicht über die ganze Breite
    const lat = side * (wh + 0.9);
    const fx = t.px[seg] + rx * lat;
    const fz = t.pz[seg] + rz * lat;
    const fy = t.py[seg] + lat * t.bank[seg];
    const fest = new MeshBuilder();
    fest.box(fx, fy + 1.3, fz, 0.5, 2.6, 0.5, STAHL);
    fest.box(fx, fy + 0.2, fz, 1.4, 0.4, 1.4, STAHL);
    // Gegenpfosten mit Auflage auf der anderen Seite
    const gl = -side * (wh + 0.6);
    const gx = t.px[seg] + rx * gl;
    const gz = t.pz[seg] + rz * gl;
    const gy = t.py[seg] + gl * t.bank[seg];
    fest.box(gx, gy + 0.55, gz, 0.35, 1.1, 0.35, STAHL);
    // Ampelkasten am Pfosten, zur Anfahrt hin
    const ax = fx - t.tx[seg] * 0.35;
    const az = fz - t.tz[seg] * 0.35;
    const rot = Math.atan2(t.tx[seg], t.tz[seg]);
    fest.box(ax, fy + 3.3, az, 0.9, 1.4, 0.5, STAHL, rot);
    const festMat = toonMaterial({ vertexColors: true });
    const festMesh = new THREE.Mesh(fest.build(), festMat);
    if (detail) withOutline(festMesh, 0.05);
    group.add(festMesh);
    disposables.push(festMesh.geometry, festMat);
    // Lampe: eine Scheibe vor dem Kasten
    lampe = new THREE.MeshBasicMaterial({ color: GRUEN });
    const lg = new THREE.CircleGeometry(0.42, 14);
    const lm = new THREE.Mesh(lg, lampe);
    lm.position.set(ax - t.tx[seg] * 0.27, fy + 3.3, az - t.tz[seg] * 0.27);
    lm.lookAt(lm.position.x - t.tx[seg], lm.position.y, lm.position.z - t.tz[seg]);
    group.add(lm);
    disposables.push(lg, lampe);
    // Baum: gestreift, dreht um die Fahrtrichtung am Pfosten
    const len = 2 * wh + 1.2;
    const bb = new MeshBuilder();
    const n = 7;
    for (let k = 0; k < n; k++) bb.box(0, 0, -side * (len * (k + 0.5)) / n, 0.32, 0.32, len / n, k % 2 ? WEISS : ROT);
    const bMat = toonMaterial({ vertexColors: true });
    const bMesh = new THREE.Mesh(bb.build(), bMat);
    if (detail) withOutline(bMesh, 0.05);
    disposables.push(bMesh.geometry, bMat);
    baum = new THREE.Group();
    baum.add(bMesh);
    baum.position.set(fx, fy + 1.15, fz);
    // Lokal: z quer zur Fahrbahn (nach rechts), Drehachse längs der Fahrt
    baum.rotation.order = 'YXZ';
    baum.rotation.y = Math.atan2(rx, rz);
    group.add(baum);
  }

  const update = (time: number): void => {
    if (!gate || !baum || !lampe) return;
    const shut = planActive(gate.plan, time);
    // 0 = oben (offen), 1 = unten (zu)
    let down: number;
    if (shut) down = Math.min(1, planSince(gate.plan, time) / SCHWENK);
    else {
      // Seit dem Öffnen hebt er sich (vor dem Start steht der Plan still: offen).
      const P = gate.plan.period;
      const opened = (((time % P) - (gate.plan.spans[1] % P)) % P + P) % P;
      down = time > 0 && opened < SCHWENK ? 1 - opened / SCHWENK : 0;
    }
    const k = down * down * (3 - 2 * down);
    baum.rotation.x = (1 - k) * 1.35 * seite;
    const until = shut ? 0 : planUntil(gate.plan, time);
    if (shut) lampe.color.copy(ROT_L);
    else if (until < 3 * 60) lampe.color.copy(Math.floor(time / 15) % 2 === 0 ? GELB : AUS);
    else lampe.color.copy(GRUEN);
  };
  update(0);

  return {
    group,
    update(time: number): void {
      update(time);
    },
    dispose(): void {
      for (const d of disposables) d.dispose();
    },
  };
}
