// Kulisse des Seifenwerks: eine bunte Seifensiederei an einem hellen Vormittag.
//
// Am Siedehof (Start- und Zielgerade) stehen Kupferkessel mit Hauben und Abzugsrohren, aus denen Dampf steigt; im Werk
// stehen helle Hallen mit Sägezahndächern und hohe Schornsteine, die weiße Wolken ausstoßen; außen an der Schaumgasse
// läuft eine Rohrbrücke mit bunten Duftöl-Leitungen; an der Packstraße trägt ein Förderband Seifenstücke zur Packmaschine,
// deren Stempel auf und ab geht; ringsum blühen Lavendelfelder. Über dem ganzen Werk schweben schillernde Seifenblasen
// in die Höhe und vergehen.
//
// Reine Kulisse: nichts steht auf einer Fahrbahn (world.clearance), im Strudelbecken oder am Großen Siedekessel; alles mit
// festem Zufall. Zeichenaufrufe: Bauten (Toon) + Kontur, Stempel (Toon, mit Detail + Kontur), Seifenstücke (eine
// Instanzgruppe), Blasen (eine Instanzgruppe, durchscheinend) = 5–6. Dreiecke: niedrig ≈ 11 000, hoch ≈ 21 000.

import * as THREE from 'three';
import { rightX, rightZ, type Track } from '../../game/track';
import { KESSEL, WANNE } from '../../game/tracks/seife';
import { MeshBuilder, seeded, shade, type RGB } from '../build';
import type { Life } from '../life';
import { inStrudel } from '../mechanics/seife';
import { rgb, toonMaterial, withOutline } from '../toon';
import type { World } from '../world';

const TAU = Math.PI * 2;
const KUPFER = rgb(0xd07a42);
const KUPFER_D = rgb(0xa45a2c);
const KUPFER_H = rgb(0xf0a868);
const STAHL = rgb(0x8a8ca8);
const STAHL_D = rgb(0x5e6078);
const WAND = [0xf6eef6, 0xfde2ee, 0xe2f0fa, 0xf4f0dc].map(rgb);
const DACH = [0xf27fb0, 0xb48ce8, 0x7cc8ec, 0xff9f8a].map(rgb);
const FENSTER = rgb(0x9fd4f0);
const ZIEGEL = rgb(0xe8a0a8);
const ZIEGEL_D = rgb(0xc87884);
const LAVENDEL = rgb(0x9a7ad8);
const LAVENDEL_H = rgb(0xb89ae8);
const BLATT = rgb(0x7fae6a);
const ROHRE = [0xff8fc4, 0x8fe0c0, 0xffd36a].map(rgb);
const BAND = rgb(0x4a4058);
const SEIFEN = [0xff8fc4, 0x8fd8ff, 0xc8f08a, 0xffd36a, 0xc8a8ff, 0xffb08a];
const KARTON = rgb(0xd8b07a);
const KARTON_D = rgb(0xb88c58);

export function buildSeifeLife(world: World): Life {
  const t: Track = world.track;
  const lo = world.detail === 0;
  const hi = world.detail >= 2;
  const group = new THREE.Group();
  const rnd = seeded(2727);
  const toon = toonMaterial({ vertexColors: true });
  const disposables: { dispose(): void }[] = [toon];
  const bau = new MeshBuilder();
  const ground = (x: number, z: number): number => world.groundY(x, z);
  const m4 = new THREE.Matrix4();
  /** Darf hier etwas stehen (Abstand zur Fahrbahn, nicht im Strudelbecken, nicht am Großen Siedekessel)? */
  const frei = (x: number, z: number, r: number): boolean => {
    if (world.clearance(x, z) < r + 2) return false;
    if (inStrudel(x, z, r + 4)) return false;
    if (Math.hypot(x - KESSEL.x, z - KESSEL.z) < KESSEL.r + 20 + r) return false;
    return true;
  };
  const zyl = new THREE.CylinderGeometry(1, 1, 1, lo ? 7 : 10, 1);
  const kuppel = new THREE.SphereGeometry(1, lo ? 7 : 10, 4, 0, TAU, 0, Math.PI / 2);
  disposables.push(zyl, kuppel);
  /** Stehender Zylinder: Mitte x, z, Halbmesser r, von y0 bis y1. */
  const saeule = (x: number, z: number, r: number, y0: number, y1: number, c: RGB): void => {
    m4.makeScale(r, y1 - y0, r).setPosition(x, (y0 + y1) / 2, z);
    bau.add(zyl, c, m4);
  };
  /** Liegender Zylinder (Rohr) von a nach b in der Höhe y. */
  const rohr = (ax: number, az: number, bx: number, bz: number, y: number, r: number, c: RGB): void => {
    const l = Math.hypot(bx - ax, bz - az);
    m4.makeRotationZ(Math.PI / 2)
      .premultiply(new THREE.Matrix4().makeRotationY(-Math.atan2(bz - az, bx - ax)))
      .multiply(new THREE.Matrix4().makeScale(r, l, r))
      .setPosition((ax + bx) / 2, y, (az + bz) / 2);
    bau.add(zyl, c, m4);
  };
  /** Wo Dampf aufsteigt: Schornsteine und Abzugsrohre. */
  const dampf: { x: number; y: number; z: number; rate: number; size: number; acc: number }[] = [];

  // --- Siedehof: Kupferkessel mit Haube und Abzugsrohr beiderseits der Start- und Zielgeraden -------------------------
  const kessel = (x: number, z: number, s: number): void => {
    const y = ground(x, z) - 0.3;
    const r = 4.2 * s;
    const h = 6 * s;
    saeule(x, z, r, y, y + h, KUPFER);
    saeule(x, z, r + 0.2, y + h * 0.3, y + h * 0.3 + 0.5, KUPFER_D);
    saeule(x, z, r + 0.25, y + h - 0.4, y + h, KUPFER_H);
    m4.makeScale(r, r * 0.55, r).setPosition(x, y + h, z);
    bau.add(kuppel, KUPFER_H, m4);
    // Abzugsrohr aus der Haube
    const top = y + h + r * 0.55 + 6 * s;
    saeule(x, z, 0.55 * s, y + h, top, STAHL);
    saeule(x, z, 0.8 * s, top - 0.6, top, STAHL_D);
    // Feuerung unten: dunkle Klappe
    bau.box(x, y + 1.1, z + r * 0.98, 1.8 * s, 1.4 * s, 0.3, STAHL_D);
    // Leiter und Laufsteg (nur mit Detail)
    if (!lo) {
      bau.box(x + r + 0.25, y + h / 2, z, 0.12, h, 0.9, STAHL_D);
      bau.box(x, y + h + 0.1, z, 2 * r + 1.2, 0.2, 1.1, STAHL, 0, STAHL_D);
    }
    dampf.push({ x, y: top + 0.3, z, rate: lo ? 1.6 : 3, size: 1.6 * s, acc: rnd() });
  };
  for (const side of [-1, 1]) {
    for (let x = -160; x <= -50; x += 27) {
      const z = 180 + side * (24 + rnd() * 6);
      const s = 0.85 + rnd() * 0.35;
      if (!frei(x, z, 5 * s)) continue;
      kessel(x, z, s);
    }
  }

  // --- Werkhallen mit Sägezahndach, Schornsteine ----------------------------------------------------------------------
  const halle = (x: number, z: number, w: number, d: number, h: number, rot: number, k: number): void => {
    const y = ground(x, z) - 0.4;
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    const T = (u: number, yy: number, v: number): [number, number, number] => [x + u * c + v * s, yy, z - u * s + v * c];
    const wand = WAND[k % WAND.length];
    const dach = DACH[k % DACH.length];
    bau.box(x, y + h / 2, z, w, h, d, wand, rot, shade(wand, 0.95));
    // Fensterband ringsum
    bau.box(x, y + h * 0.62, z, w + 0.1, 1.6, d + 0.1, FENSTER, rot);
    // Sägezahndach: Zähne quer zur langen Seite, die steile Seite verglast
    const n = Math.max(2, Math.round(w / 9));
    for (let i = 0; i < n; i++) {
      const u0 = -w / 2 + (i * w) / n;
      const u1 = u0 + w / n;
      const yt = y + h + 3.2;
      bau.quad(T(u0, y + h, -d / 2), T(u0, y + h, d / 2), T(u1, yt, d / 2), T(u1, yt, -d / 2), dach);
      bau.quad(T(u1, yt, -d / 2), T(u1, yt, d / 2), T(u1, y + h, d / 2), T(u1, y + h, -d / 2), FENSTER);
      bau.tri(T(u0, y + h, -d / 2), T(u1, yt, -d / 2), T(u1, y + h, -d / 2), shade(wand, 0.9));
      bau.tri(T(u0, y + h, d / 2), T(u1, y + h, d / 2), T(u1, yt, d / 2), shade(wand, 0.9));
    }
    // Tor an der Stirnseite
    const [gx, , gz] = T(0, 0, d / 2 + 0.05);
    bau.box(gx, y + 2.6, gz, Math.min(8, w * 0.3), 5.2, 0.2, shade(dach, 0.85), rot);
  };
  const schornstein = (x: number, z: number, h: number): void => {
    const y = ground(x, z) - 0.4;
    const n = lo ? 3 : 6;
    for (let i = 0; i < n; i++) {
      const y0 = y + (i * h) / n;
      const r = 2.2 - (i * 0.6) / n;
      saeule(x, z, r, y0, y0 + h / n, i % 2 === 0 ? ZIEGEL : ZIEGEL_D);
    }
    saeule(x, z, 1.95, y + h, y + h + 1.2, STAHL_D);
    dampf.push({ x, y: y + h + 1.6, z, rate: lo ? 2.2 : 4, size: 3, acc: rnd() });
  };
  // Hallen im Inneren der Runde und ein paar außen (feste Lagen, nur wo Platz ist)
  const hallen: [number, number, number, number, number, number][] = [
    [-150, -150, 56, 30, 11, 0],
    [-110, -40, 44, 26, 9, Math.PI / 2],
    [-160, 60, 50, 28, 10, 0.2],
    [-70, 100, 40, 24, 8, 0],
    [-40, -200, 38, 24, 9, Math.PI / 2],
    [110, 20, 60, 34, 12, Math.PI / 2],
    [-120, 260, 64, 30, 12, 0],
    [-360, -60, 50, 30, 11, Math.PI / 2],
  ];
  hallen.forEach(([x, z, w, d, h, rot], k) => {
    if (!frei(x, z, Math.hypot(w, d) / 2)) return;
    halle(x, z, w, d, h, rot, k);
    const sx = x + (Math.cos(rot) * w) / 2 + 4;
    const sz = z - (Math.sin(rot) * w) / 2;
    if (k % 2 === 0 && frei(sx, sz, 3)) schornstein(sx, sz, 26 + (k % 3) * 6);
  });

  // --- Rohrbrücke mit Duftöl-Leitungen außen an der Schaumgasse --------------------------------------------------------
  {
    const x0 = 62;
    let last: [number, number] | null = null;
    for (let z = -110; z <= 110; z += 14) {
      const x = x0 + Math.sin(z * 0.01) * 3;
      if (!frei(x, z, 2)) {
        last = null;
        continue;
      }
      const y = ground(x, z) - 0.3;
      bau.box(x - 1.4, y + 3.5, z, 0.35, 7, 0.35, STAHL_D);
      bau.box(x + 1.4, y + 3.5, z, 0.35, 7, 0.35, STAHL_D);
      bau.box(x, y + 6.9, z, 3.4, 0.3, 0.5, STAHL);
      if (last) {
        ROHRE.forEach((c, i) => rohr(last![0] - 1 + i, last![1], x - 1 + i, z, y + 7.4 + (i % 2) * 0.2, 0.32, c));
      }
      last = [x, z];
    }
  }

  // --- Lavendelfelder ringsum ---------------------------------------------------------------------------------------
  {
    const felder: [number, number, number, number][] = [
      [-190, 230, 140, 40],
      [90, -120, 50, 120],
      [-360, 120, 50, 90],
      [-120, -320, 150, 36],
    ];
    for (const [cx, cz, w, d] of felder) {
      const rows = Math.round(d / (lo ? 6 : 3.6));
      for (let r = 0; r < rows; r++) {
        const z = cz - d / 2 + (r + 0.5) * (d / rows);
        const L = lo ? 16 : 10;
        for (let x = cx - w / 2; x < cx + w / 2; x += L) {
          const xm = x + L / 2 + rnd() * 0.6;
          if (!frei(xm, z, L / 2)) continue;
          bau.box(xm, ground(xm, z) + 0.5, z, L - 0.6, 1.0, 1.3, BLATT, 0, r % 3 === 0 ? LAVENDEL_H : LAVENDEL);
        }
      }
    }
  }

  // --- Packstraße: Förderband neben der Fahrbahn, Seifenstücke, Packmaschine mit Stempel, Kartons ---------------------
  // Der Weg des Bands: neben der Ausfahrt aus der Wanne (Packstraße), außen, 6 m neben der Bande.
  const bandWeg: [number, number, number][] = [];
  {
    const a = Math.round(1395 / t.step);
    const e = Math.round(1465 / t.step);
    for (let g = a; g <= e; g += 3) {
      const lat = -(t.wh[g] + 6);
      const x = t.px[g] + rightX(t, g) * lat;
      const z = t.pz[g] + rightZ(t, g) * lat;
      if (world.clearance(x, z) < 4) continue;
      bandWeg.push([x, Math.max(ground(x, z), t.py[g] - 1) + 1.2, z]);
    }
  }
  const weg: { x: number; y: number; z: number; s: number }[] = [];
  let bandLen = 0;
  for (let i = 0; i < bandWeg.length; i++) {
    if (i > 0) bandLen += Math.hypot(bandWeg[i][0] - bandWeg[i - 1][0], bandWeg[i][2] - bandWeg[i - 1][2]);
    weg.push({ x: bandWeg[i][0], y: bandWeg[i][1], z: bandWeg[i][2], s: bandLen });
  }
  for (let i = 1; i < weg.length; i++) {
    const p = weg[i - 1];
    const q = weg[i];
    const l = Math.hypot(q.x - p.x, q.z - p.z);
    const rot = -Math.atan2(q.z - p.z, q.x - p.x);
    bau.box((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2, l + 0.2, 0.25, 1.6, BAND, rot, BAND);
    bau.box((p.x + q.x) / 2, (p.y + q.y) / 2 - 0.25, (p.z + q.z) / 2, l + 0.2, 0.3, 1.9, STAHL, rot);
    const gy = ground(p.x, p.z) - 0.3;
    if (p.y - gy > 0.4) bau.box(p.x, (p.y + gy) / 2, p.z, 0.3, p.y - gy, 1.4, STAHL_D, rot);
  }
  let stempel: THREE.Mesh | null = null;
  if (weg.length > 2) {
    // Packmaschine am Ende des Bands: Kasten mit Fenster, darüber der Stempel; daneben ein Stapel Kartons
    const e = weg[weg.length - 1];
    const p = weg[weg.length - 2];
    const rot = -Math.atan2(e.z - p.z, e.x - p.x);
    const gy = ground(e.x, e.z) - 0.3;
    bau.box(e.x, gy + 2.6, e.z, 3.6, 5.2, 3.2, rgb(0xfde2ee), rot, rgb(0xf27fb0));
    bau.box(e.x, gy + 3.4, e.z, 3.7, 1.0, 2.2, FENSTER, rot);
    const sm = new MeshBuilder();
    sm.box(0, 0, 0, 1.6, 0.6, 1.4, STAHL, 0, STAHL_D);
    sm.box(0, 1.2, 0, 0.4, 2.0, 0.4, STAHL_D);
    const geo = sm.build();
    stempel = new THREE.Mesh(geo, toon);
    const mid = weg[Math.max(0, weg.length - 4)];
    stempel.position.set(mid.x, mid.y + 1.4, mid.z);
    stempel.rotation.y = rot;
    stempel.userData.y = mid.y + 1.4;
    if (!lo) withOutline(stempel, 0.04);
    group.add(stempel);
    disposables.push(geo);
    bau.box(mid.x, mid.y + 3.1, mid.z, 2.4, 0.5, 2.4, STAHL_D, rot);
    for (const s of [-1, 1]) bau.box(mid.x + Math.sin(rot) * s * 1.1, (mid.y + 3.1 + gy) / 2, mid.z + Math.cos(rot) * s * 1.1, 0.3, mid.y + 3.1 - gy, 0.3, STAHL_D, rot);
    for (let k = 0; k < (lo ? 4 : 9); k++) {
      const ox = e.x + Math.cos(-rot) * 4 + (k % 3) * 1.3 - 1.3;
      const oz = e.z + Math.sin(-rot) * 4 + (Math.floor(k / 3) % 2) * 1.3;
      if (!frei(ox, oz, 0.5)) continue;
      bau.box(ox, gy + 0.6 + Math.floor(k / 6) * 1.2, oz, 1.2, 1.2, 1.2, k % 2 === 0 ? KARTON : KARTON_D, 0.1 * k);
    }
  }
  // Seifenstücke auf dem Band (Instanzen): alle 2,2 m eins, fahren mit 1,6 m/s
  const STK = weg.length > 1 ? Math.min(lo ? 14 : 30, Math.floor(bandLen / 2.2)) : 0;
  const stueckGeo = new THREE.BoxGeometry(0.9, 0.38, 0.6);
  const stueckMat = toonMaterial({ color: 0xffffff });
  const stuecke = new THREE.InstancedMesh(stueckGeo, stueckMat, Math.max(1, STK));
  stuecke.count = STK;
  stuecke.frustumCulled = false;
  const farbe = new THREE.Color();
  for (let i = 0; i < STK; i++) stuecke.setColorAt(i, farbe.setHex(SEIFEN[i % SEIFEN.length]));
  group.add(stuecke);
  disposables.push(stueckGeo, stueckMat, stuecke);
  const aufBand = (s: number, out: THREE.Vector3): number => {
    let i = 1;
    while (i < weg.length - 1 && weg[i].s < s) i++;
    const p = weg[i - 1];
    const q = weg[i];
    const f = Math.max(0, Math.min(1, (s - p.s) / Math.max(0.01, q.s - p.s)));
    out.set(p.x + (q.x - p.x) * f, p.y + (q.y - p.y) * f + 0.32, p.z + (q.z - p.z) * f);
    return -Math.atan2(q.z - p.z, q.x - p.x);
  };

  // --- Seifenblasen über dem Werk (Instanzen, durchscheinend) -----------------------------------------------------------
  // Quellen: Kessel des Siedehofs, Hallen, der Große Siedekessel, die Wanne. Jede Blase steigt, schwankt und vergeht.
  const quellen: [number, number][] = [
    [KESSEL.x, KESSEL.z],
    [WANNE.x, WANNE.z],
    [-110, 180],
    [-150, -150],
    [-160, 60],
    [-60, -273],
    [25, 0],
  ];
  const NB = lo ? 24 : hi ? 70 : 44;
  const blasen = Array.from({ length: NB }, (_, i) => {
    const [qx, qz] = quellen[i % quellen.length];
    return { qx: qx + (rnd() - 0.5) * 50, qz: qz + (rnd() - 0.5) * 50, y0: ground(qx, qz) + 2 + rnd() * 4, r: 0.35 + rnd() * 0.9, period: 10 + rnd() * 8, phase: rnd(), wob: rnd() * TAU };
  });
  const blaseGeo = new THREE.IcosahedronGeometry(1, 1);
  const blaseMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.38, depthWrite: false });
  const blasenMesh = new THREE.InstancedMesh(blaseGeo, blaseMat, NB);
  blasenMesh.frustumCulled = false;
  blasenMesh.renderOrder = 2;
  const schimmer = [0xffc4e6, 0xc4ecff, 0xfff2b8, 0xe0d0ff];
  for (let i = 0; i < NB; i++) blasenMesh.setColorAt(i, farbe.setHex(schimmer[i % schimmer.length]));
  group.add(blasenMesh);
  disposables.push(blaseGeo, blaseMat, blasenMesh);

  const bauGeo = bau.build();
  const bauMesh = new THREE.Mesh(bauGeo, toon);
  withOutline(bauMesh, 0.05);
  group.add(bauMesh);
  disposables.push(bauGeo);

  const v = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  return {
    group,
    update(time: number, dt: number, _cam: THREE.Vector3, fx) {
      // Dampf aus Schornsteinen und Abzugsrohren
      for (const d of dampf) {
        d.acc += dt * d.rate;
        while (d.acc >= 1) {
          d.acc -= 1;
          const a = rnd() * TAU;
          fx.puff(d.x + Math.cos(a) * 0.4, d.y, d.z + Math.sin(a) * 0.4, 0.8 + Math.cos(a) * 0.3, 2.2 + rnd() * 0.8, 0.4 + Math.sin(a) * 0.3, 2.4, d.size, rnd() < 0.3 ? 0xffe8f4 : 0xfffbff, d.size * 0.9, -0.3);
        }
      }
      // Seifenstücke auf dem Band
      for (let i = 0; i < STK; i++) {
        const s = (time * 1.6 + i * 2.2) % Math.max(0.01, bandLen);
        const rot = aufBand(s, v);
        q.setFromAxisAngle(up, rot);
        m4.compose(v, q, sc.set(1, 1, 1));
        stuecke.setMatrixAt(i, m4);
      }
      if (STK > 0) stuecke.instanceMatrix.needsUpdate = true;
      // Stempel der Packmaschine: schnell hinunter, langsam hinauf
      if (stempel) {
        const ph = (time * 0.9) % 1;
        const k = ph < 0.15 ? ph / 0.15 : ph < 0.25 ? 1 : 1 - (ph - 0.25) / 0.75;
        stempel.position.y = (stempel.userData.y as number) + 1.4 - k * 1.1;
      }
      // Blasen: steigen, schwanken, wachsen kurz an und vergehen oben
      for (let i = 0; i < NB; i++) {
        const b = blasen[i];
        const u = (time / b.period + b.phase) % 1;
        const r = b.r * Math.min(1, u * 8) * (u > 0.92 ? (1 - u) / 0.08 : 1);
        v.set(b.qx + Math.sin(time * 0.6 + b.wob) * 2 + u * 6, b.y0 + u * 34, b.qz + Math.cos(time * 0.5 + b.wob) * 2);
        q.identity();
        m4.compose(v, q, sc.setScalar(Math.max(0.001, r)));
        blasenMesh.setMatrixAt(i, m4);
      }
      blasenMesh.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}
