// Kulisse der Zirkuskuppel: ein riesiges Zirkuszelt bei Nacht, davor der Zirkusplatz mit der Wagenburg.
//
// Das Zelt: eine ovale Wand in Rot und Creme mit goldener Bordüre, darüber die gestreifte Kuppel auf vier Königsmasten mit
// Wimpeln; Lichterketten hängen von den Mastspitzen zur Wand. Wo eine Fahrbahn durch die Wand führt, ist sie offen (über
// dem Hochsteg nur oben). Innen ringsum Ränge mit Publikum, das in Blöcken zur La-Ola aufspringt; Scheinwerferkegel
// wandern über die Hauptmanege, einer folgt der Kamera; von der Kuppel rieselt immer wieder Konfetti.
// Die Hauptmanege unter dem Hochseil (Sägespäne, Piste rot-gold) umrundet eine Parade: Clowns, Stelzenläufer und Trommler.
// Am Mastpodest und am Abgangspodest stehen je zwei Masten mit Querbalken (daran hängt die Zielscheibe der Kanone –
// mechanics/zirkus.ts). Im Orchestergraben unter den Sprungtüchern spielt die Kapelle, daneben steht die Bühne mit rotem
// Vorhang und Rampenlicht. Die Ostmanege hat ihre eigene Piste (offen, wo die Fahrbahn hindurchführt).
// Draußen: die Steilwand – ein hölzerner Trichter um die Schraube der Bahn –, Zirkuswagen der Wagenburg, Lichtmasten mit
// Girlanden am Platz.
//
// Reine Kulisse: nichts steht auf einer Fahrbahn, alles mit festem Zufall. Zeichenaufrufe: Bauten (Toon + Kontur), Zelttuch
// (Toon, beidseitig), Publikum (Toon, ein Netz je Block), Parade (Toon, je Figur), Kapelle (Toon), Lampen (unbeleuchtet),
// Scheinwerfer (unbeleuchtet, additiv, je Kegel und Lichtfleck).

import * as THREE from 'three';
import { EDGE_GAP, type Track } from '../../game/track';
import { MANEGE, OSTMANEGE, STEILWAND, ZELT } from '../../game/tracks/zirkus';
import { MeshBuilder, seeded, shade, type RGB, type V3 } from '../build';
import type { Life } from '../life';
import { rgb, toonMaterial, withOutline } from '../toon';
import type { World } from '../world';
import { face } from '../mechanics/machineKit';

const TAU = Math.PI * 2;
const ROT = rgb(0xd8282f);
const ROT_D = rgb(0xa81c24);
const CREME = rgb(0xf4ead2);
const CREME_D = rgb(0xd8c8a8);
const GOLD = rgb(0xf2b632);
const GOLD_D = rgb(0xb8801e);
const BLAU = rgb(0x2a4ab8);
const HOLZ = rgb(0x9a6a40);
const HOLZ_D = rgb(0x6e4a2c);
const HOLZ_H = rgb(0xc08a52);
const SPAENE = rgb(0xd8b878);
const SPAENE_D = rgb(0xc4a060);
const DUNKEL = rgb(0x2a1c26);
const HAUT = [rgb(0xf0c8a0), rgb(0xd8a478), rgb(0xa8704a), rgb(0x7a4a2e)];
const KLEID = [0xd8282f, 0x2a4ab8, 0xf2b632, 0x3aa85a, 0xf4ead2, 0x8a4ad8, 0xff8a2a, 0x2ac4c4, 0xe85aa8].map(rgb);
const WAGEN = [0xd8282f, 0x2a4ab8, 0x3aa85a, 0x8a4ad8, 0xff8a2a].map(rgb);

/** Höhe der Kuppel über der Stelle (x, z) – Wand am Rand, zur Mitte hin spitz bis ZELT.top, über den Masten Zipfel. */
function kuppel(x: number, z: number, masten: readonly { x: number; z: number }[]): number {
  const r = Math.min(1, Math.hypot((x - ZELT.x) / ZELT.a, (z - ZELT.z) / ZELT.b));
  let h = ZELT.wall + (ZELT.top - 4 - ZELT.wall) * Math.pow(1 - r, 0.7);
  for (const m of masten) h += 12 * Math.max(0, 1 - Math.hypot(x - m.x, z - m.z) / 34) ** 2;
  return h;
}

export function buildZirkusLife(world: World): Life {
  const t: Track = world.track;
  const lo = world.detail === 0;
  const hi = world.detail >= 2;
  const group = new THREE.Group();
  const rnd = seeded(2626);
  const toon = toonMaterial({ vertexColors: true });
  const tuchMat = toonMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xffe2a0 });
  const disposables: { dispose(): void }[] = [toon, tuchMat, lampMat];
  const bau = new MeshBuilder();
  const tuch = new MeshBuilder();
  const lampen = new MeshBuilder();
  const ground = (x: number, z: number): number => world.groundY(x, z);
  const kugel = new THREE.IcosahedronGeometry(1, 0);
  const kugelFein = new THREE.IcosahedronGeometry(1, 1);
  disposables.push(kugel, kugelFein);
  const m4 = new THREE.Matrix4();
  const lampe = (x: number, y: number, z: number, r: number): void => {
    m4.makeScale(r, r, r).setPosition(x, y, z);
    lampen.add(kugel, [1, 1, 1], m4);
  };

  /** Nächste Fahrbahn (Abstand zum Rand, Meter) – wahlweise nur solche, die tiefer als top liegen. */
  const road = (x: number, z: number, top = Infinity): { d: number; seg: number } => {
    let d = Infinity;
    let seg = -1;
    for (let k = 0; k < t.total; k += 2) {
      if (t.py[k] > top) continue;
      const e = Math.hypot(x - t.px[k], z - t.pz[k]) - t.wh[k];
      if (e < d) {
        d = e;
        seg = k;
      }
    }
    return { d, seg };
  };
  /** Ein Stab von a nach b (Seil, Strebe) als Prisma. */
  const stab = (mb: MeshBuilder, a: V3, b: V3, r: number, col: RGB, sides = 5): void => {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const len = d.length() || 1;
    d.divideScalar(len);
    const p = new THREE.Vector3(0, 1, 0);
    if (Math.abs(d.y) > 0.9) p.set(1, 0, 0);
    p.cross(d).normalize();
    const q = new THREE.Vector3().crossVectors(d, p);
    const ring = (c: V3, k: number): V3 => {
      const w = (k / sides) * TAU;
      return [c[0] + (p.x * Math.cos(w) + q.x * Math.sin(w)) * r, c[1] + (p.y * Math.cos(w) + q.y * Math.sin(w)) * r, c[2] + (p.z * Math.cos(w) + q.z * Math.sin(w)) * r];
    };
    for (let k = 0; k < sides; k++) {
      const w = ((k + 0.5) / sides) * TAU;
      face(mb, ring(a, k), ring(a, k + 1), ring(b, k + 1), ring(b, k), [p.x * Math.cos(w) + q.x * Math.sin(w), p.y * Math.cos(w) + q.y * Math.sin(w), p.z * Math.cos(w) + q.z * Math.sin(w)], col);
    }
  };
  /** Senkrechte Säule (Mast), rund, von y0 bis y1. */
  const saeule = (mb: MeshBuilder, x: number, z: number, r: number, y0: number, y1: number, col: RGB, ringe?: RGB): void => {
    const sides = lo ? 6 : 10;
    const n = ringe ? Math.max(1, Math.round((y1 - y0) / 3)) : 1;
    for (let i = 0; i < n; i++) {
      const a = y0 + ((y1 - y0) * i) / n;
      const b = y0 + ((y1 - y0) * (i + 1)) / n;
      for (let k = 0; k < sides; k++) {
        const w0 = (k / sides) * TAU;
        const w1 = ((k + 1) / sides) * TAU;
        const wm = (w0 + w1) / 2;
        face(mb, [x + Math.cos(w0) * r, a, z + Math.sin(w0) * r], [x + Math.cos(w1) * r, a, z + Math.sin(w1) * r], [x + Math.cos(w1) * r, b, z + Math.sin(w1) * r], [x + Math.cos(w0) * r, b, z + Math.sin(w0) * r], [Math.cos(wm), 0, Math.sin(wm)], ringe && i % 2 === 1 ? ringe : col);
      }
    }
  };
  /** Lichterkette von a nach b, durchhängend (sag Meter in der Mitte), n Birnen. */
  const kette = (a: V3, b: V3, sag: number, n: number, r = 0.22): void => {
    for (let i = 1; i < n; i++) {
      const u = i / n;
      lampe(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - sag * 4 * u * (1 - u), a[2] + (b[2] - a[2]) * u, r);
    }
  };

  // --- Königsmasten (vier, abseits des Seils und der Fahrbahnen) -----------------------------------------
  const masten: { x: number; z: number }[] = [];
  for (const [x0, z0] of [
    [15, 28],
    [-35, -35],
    [50, 1],
    [-70, -7],
  ]) {
    let x = x0;
    let z = z0;
    for (let n = 0; n < 20 && road(x, z).d < 8; n++) {
      x += (x - ZELT.x) * 0.06;
      z += (z - ZELT.z) * 0.06;
    }
    masten.push({ x, z });
  }
  for (const m of masten) {
    const top = kuppel(m.x, m.z, masten);
    saeule(bau, m.x, m.z, 0.9, ground(m.x, m.z) - 0.5, top + 3, CREME, ROT);
    // Wimpel auf der Spitze (über dem Tuch)
    bau.box(m.x, top + 6, m.z, 0.2, 6, 0.2, GOLD_D);
    face(bau, [m.x, top + 8.6, m.z], [m.x + 3.2, top + 7.8, m.z], [m.x + 3.2, top + 7.6, m.z], [m.x, top + 6.8, m.z], [0, 0, 1], ROT);
    face(bau, [m.x, top + 6.8, m.z], [m.x + 3.2, top + 7.6, m.z], [m.x + 3.2, top + 7.8, m.z], [m.x, top + 8.6, m.z], [0, 0, -1], ROT_D);
  }

  // --- Zeltwand und Kuppel ---------------------------------------------------------------------------
  const N = lo ? 64 : 96;
  const wandPunkt = (i: number): [number, number] => {
    const w = (i / N) * TAU;
    return [ZELT.x + Math.cos(w) * ZELT.a, ZELT.z + Math.sin(w) * ZELT.b];
  };
  const ell = (x: number, z: number): number => Math.hypot((x - ZELT.x) / ZELT.a, (z - ZELT.z) / ZELT.b);
  // Wo der Hochsteg durch die Wand führt, ist das Zelt zu einem Tor hochgezogen (die Traufe steigt dort an).
  let tor: { x: number; z: number; y: number } | null = null;
  for (let i = 0; i < t.n; i++) {
    const j = t.next[i];
    if (t.py[i] > 8 && (ell(t.px[i], t.pz[i]) - 1) * (ell(t.px[j], t.pz[j]) - 1) <= 0) tor = { x: t.px[i], z: t.pz[i], y: t.py[i] };
  }
  const traufe = (x: number, z: number): number => (tor ? ZELT.wall + Math.max(0, tor.y + 11 - ZELT.wall) * Math.max(0, 1 - Math.hypot(x - tor.x, z - tor.z) / 26) ** 2 : ZELT.wall);
  /** Je Feld der Wand: offen (Fahrbahn am Boden) bzw. Höhe des Stegs, der hindurchführt (sonst 0). */
  const offen: boolean[] = [];
  const steg: number[] = [];
  for (let i = 0; i < N; i++) {
    const [xa, za] = wandPunkt(i);
    const [xb, zb] = wandPunkt(i + 1);
    // (An mehreren Stellen des Felds gemessen – ein breites Feld kann eine Fahrbahn sonst zwischen zwei Mitten verfehlen.)
    let r = road((xa + xb) / 2, (za + zb) / 2);
    for (const u of [0.1, 0.3, 0.7, 0.9]) {
      const q = road(xa + (xb - xa) * u, za + (zb - za) * u);
      if (q.d < r.d) r = q;
    }
    offen.push(r.d < 5 && t.py[r.seg] <= 8);
    steg.push(r.d < 2 && t.py[r.seg] > 8 ? t.py[r.seg] : 0);
  }
  const voll = (i: number): boolean => !offen[i] && steg[i] === 0;
  for (let i = 0; i < N; i++) {
    if (offen[i]) continue;
    const [xa, za] = wandPunkt(i);
    const [xb, zb] = wandPunkt(i + 1);
    const ya = ground(xa, za) - 0.5;
    const yb = ground(xb, zb) - 0.5;
    const ta = traufe(xa, za);
    const tb = traufe(xb, zb);
    const out: V3 = [(xa + xb) / 2 - ZELT.x, 0, (za + zb) / 2 - ZELT.z];
    const col = i % 2 === 0 ? ROT : CREME;
    const sy = steg[i];
    if (sy > 0) {
      // Unter dem Steg bis kurz unter die Fahrbahn, darüber ein Sturz bis zur Traufe
      tuch.quad([xa, ya, za], [xb, yb, zb], [xb, sy - 1.6, zb], [xa, sy - 1.6, za], col);
      if (Math.min(ta, tb) > sy + 7) tuch.quad([xa, sy + 7, za], [xb, sy + 7, zb], [xb, tb, zb], [xa, ta, za], col);
      continue;
    }
    tuch.quad([xa, ya, za], [xb, yb, zb], [xb, tb, zb], [xa, ta, za], col);
    // Bordüre: goldene Zacken unter der Oberkante (außen)
    const xm = (xa + xb) / 2;
    const zm = (za + zb) / 2;
    const k = 1.004;
    face(bau, [ZELT.x + (xa - ZELT.x) * k, ta, ZELT.z + (za - ZELT.z) * k], [ZELT.x + (xb - ZELT.x) * k, tb, ZELT.z + (zb - ZELT.z) * k], [ZELT.x + (xm - ZELT.x) * k, (ta + tb) / 2 - 2.2, ZELT.z + (zm - ZELT.z) * k], [ZELT.x + (xm - ZELT.x) * k, (ta + tb) / 2 - 2.2, ZELT.z + (zm - ZELT.z) * k], out, GOLD);
  }
  // Kuppel: Ringe vom Rand zur Mitte, Bahnen abwechselnd rot und creme
  const NR = lo ? 7 : 12;
  const roofAt = (i: number, j: number): V3 => {
    const w = (i / N) * TAU;
    const r = 1 - j / NR;
    const x = ZELT.x + Math.cos(w) * ZELT.a * r;
    const z = ZELT.z + Math.sin(w) * ZELT.b * r;
    return [x, j === 0 ? traufe(x, z) : Math.max(kuppel(x, z, masten), traufe(x, z) + 1.5), z];
  };
  for (let i = 0; i < N; i++) {
    const col = i % 2 === 0 ? ROT : CREME;
    for (let j = 0; j < NR; j++) {
      if (j === NR - 1) tuch.tri(roofAt(i, j), roofAt(i + 1, j), [ZELT.x, kuppel(ZELT.x, ZELT.z, masten), ZELT.z], shade(col, 0.92));
      else tuch.quad(roofAt(i, j), roofAt(i + 1, j), roofAt(i + 1, j + 1), roofAt(i, j + 1), j % 3 === 2 ? shade(col, 0.92) : col);
    }
  }
  // Lichterketten: von jeder Mastspitze zur Wand hinaus (innen, knapp unter dem Tuch)
  for (const m of masten) {
    const top = kuppel(m.x, m.z, masten) - 2.5;
    const n = lo ? 5 : 8;
    for (let k = 0; k < n; k++) {
      const w = (k / n) * TAU + m.x * 0.01;
      const wx = ZELT.x + Math.cos(w) * ZELT.a * 0.93;
      const wz = ZELT.z + Math.sin(w) * ZELT.b * 0.93;
      kette([m.x, top, m.z], [wx, traufe(wx, wz) + 1, wz], 4, lo ? 10 : 16, 0.3);
    }
  }

  // --- Ränge mit Publikum (innen an der Wand) -----------------------------------------------------------
  const ROWS = lo ? 4 : hi ? 8 : 6;
  const BLOCKS = 12;
  const publikum: MeshBuilder[] = [];
  for (let b = 0; b < BLOCKS; b++) publikum.push(new MeshBuilder());
  const rangPunkt = (i: number, inset: number): [number, number] => {
    const w = (i / N) * TAU;
    const c = Math.cos(w);
    const s = Math.sin(w);
    // Nach innen: entlang der Normalen der Ellipse
    const nx = c / ZELT.a;
    const nz = s / ZELT.b;
    const nl = Math.hypot(nx, nz);
    return [ZELT.x + c * ZELT.a - (nx / nl) * inset, ZELT.z + s * ZELT.b - (nz / nl) * inset];
  };
  const step = lo ? 1.2 : 0.8;
  for (let i = 0; i < N; i++) {
    // Frei? (Die ganze Tiefe der Ränge – auch unter dem Hochsteg ist dort ein Zugang.)
    let frei = voll(i);
    for (const inset of [2, 8, 2 + ROWS * 1.4]) {
      const [x, z] = rangPunkt(i + 0.5, inset);
      if (road(x, z).d < 4) frei = false;
    }
    if (!frei) continue;
    const blk = publikum[Math.floor((i / N) * BLOCKS) % BLOCKS];
    for (let r = 0; r < ROWS; r++) {
      const i0 = 2 + r * 1.4;
      const i1 = i0 + 1.4;
      const [ax, az] = rangPunkt(i, i1);
      const [bx, bz] = rangPunkt(i + 1, i1);
      const [cx, cz] = rangPunkt(i + 1, i0);
      const [dx, dz] = rangPunkt(i, i0);
      const g = ground((ax + cx) / 2, (az + cz) / 2) - 0.2;
      const y = g + 0.5 + r * 1.15;
      const yv = g + 0.5 + (r - 1) * 1.15;
      // Stufe: Sitzfläche und Setzstufe (zur Manege hin)
      bau.quad([dx, y, dz], [cx, y, cz], [bx, y, bz], [ax, y, az], r % 2 === 0 ? HOLZ : HOLZ_D);
      const inward: V3 = [ZELT.x - (ax + bx) / 2, 0, ZELT.z - (az + bz) / 2];
      face(bau, [ax, Math.min(yv, y - 1.15), az], [bx, Math.min(yv, y - 1.15), bz], [bx, y, bz], [ax, y, az], inward, HOLZ_D);
      // Publikum: sitzt am vorderen Rand der Stufe, schaut zur Mitte
      const len = Math.hypot(bx - ax, bz - az);
      const n = Math.max(1, Math.floor(len / step));
      const il = Math.hypot(inward[0], inward[2]) || 1;
      const ix = inward[0] / il;
      const iz = inward[2] / il;
      for (let k = 0; k < n; k++) {
        if (rnd() < 0.12) continue;
        const u = (k + 0.5) / n;
        const px = ax + (bx - ax) * u + ix * 0.2;
        const pz = az + (bz - az) * u + iz * 0.2;
        const tx = (bx - ax) / len;
        const tz = (bz - az) / len;
        const w = 0.3;
        const kc = KLEID[Math.floor(rnd() * KLEID.length)];
        const hc = HAUT[Math.floor(rnd() * HAUT.length)];
        const body: V3[] = [
          [px - tx * w, y, pz - tz * w],
          [px + tx * w, y, pz + tz * w],
          [px + tx * w, y + 0.9, pz + tz * w],
          [px - tx * w, y + 0.9, pz - tz * w],
        ];
        face(blk, body[0], body[1], body[2], body[3], [ix, 0, iz], kc);
        const h = 0.2;
        face(blk, [px - tx * h, y + 0.93, pz - tz * h], [px + tx * h, y + 0.93, pz + tz * h], [px + tx * h, y + 1.36, pz + tz * h], [px - tx * h, y + 1.36, pz - tz * h], [ix, 0, iz], hc);
      }
    }
  }
  const publikumMeshes = publikum.filter((p) => !p.empty).map((p) => {
    const m = new THREE.Mesh(p.build(), toon);
    disposables.push(m.geometry);
    group.add(m);
    return m;
  });

  // --- Hauptmanege und Ostmanege -------------------------------------------------------------------------
  const manege = (cx: number, cz: number, r: number, offen: boolean): void => {
    const n = lo ? 32 : 56;
    const g0 = ground(cx, cz);
    for (let k = 0; k < n; k++) {
      const w0 = (k / n) * TAU;
      const w1 = ((k + 1) / n) * TAU;
      const wm = (w0 + w1) / 2;
      const P = (w: number, rr: number, y: number): V3 => [cx + Math.cos(w) * rr, y, cz + Math.sin(w) * rr];
      // Sägespäne (Fläche bis zur Piste)
      bau.tri(P(0, 0, g0 + 0.06), P(w1, r, g0 + 0.06), P(w0, r, g0 + 0.06), k % 2 === 0 ? SPAENE : SPAENE_D);
      // Piste: niedrige, rot-goldene Bande – offen, wo eine Fahrbahn am Boden hindurchführt
      if (offen) {
        const [x, , z] = P(wm, r, 0);
        if (road(x, z, g0 + 4).d < 1.5) continue;
      }
      face(bau, P(w0, r + 0.6, g0 - 0.2), P(w1, r + 0.6, g0 - 0.2), P(w1, r + 0.6, g0 + 0.9), P(w0, r + 0.6, g0 + 0.9), [Math.cos(wm), 0, Math.sin(wm)], k % 2 === 0 ? ROT : ROT_D);
      face(bau, P(w0, r, g0 + 0.9), P(w1, r, g0 + 0.9), P(w1, r, g0 - 0.2), P(w0, r, g0 - 0.2), [-Math.cos(wm), 0, -Math.sin(wm)], ROT_D);
      face(bau, P(w0, r, g0 + 0.9), P(w0, r + 0.6, g0 + 0.9), P(w1, r + 0.6, g0 + 0.9), P(w1, r, g0 + 0.9), [0, 1, 0], GOLD);
    }
  };
  manege(MANEGE.x, MANEGE.z, MANEGE.r, false);
  manege(OSTMANEGE.x, OSTMANEGE.z, OSTMANEGE.r, true);

  // --- Masten mit Querbalken am Mastpodest und am Abgangspodest ---------------------------------------
  // Mastpodest: dort, wo der Volltreffer landet (+9 m, über ihm hängt die Zielscheibe); Abgangspodest: Ende des Seils.
  const c = t.cannon;
  const portal = (seg: number, y: number, hoch: number): void => {
    const rx = -t.tz[seg];
    const rz = t.tx[seg];
    const w = t.wh[seg] + 1.6;
    const tops: V3[] = [];
    for (const s of [-1, 1]) {
      const x = t.px[seg] + rx * w * s;
      const z = t.pz[seg] + rz * w * s;
      const g = ground(x, z) - 0.5;
      saeule(bau, x, z, 0.55, g, y + hoch, CREME, ROT);
      tops.push([x, y + hoch, z]);
      // Abspannseil schräg nach außen zum Boden
      const ox = x + rx * s * 10;
      const oz = z + rz * s * 10;
      stab(bau, [x, y + hoch - 0.3, z], [ox, ground(ox, oz), oz], 0.07, CREME_D, 4);
      lampe(x, y + hoch + 0.5, z, 0.45);
    }
    stab(bau, tops[0], tops[1], 0.32, GOLD, lo ? 5 : 8);
    kette([tops[0][0], tops[0][1] - 0.4, tops[0][2]], [tops[1][0], tops[1][1] - 0.4, tops[1][2]], 1.2, lo ? 6 : 12, 0.2);
  };
  if (c) {
    const hit = c.aims.find((a) => t.trampA[a.seg] < 0);
    if (hit) {
      let seg = hit.seg;
      for (let k = 0; k < 9; k++) seg = t.next[seg];
      portal(seg, hit.y, 14);
    }
    // Abgangspodest: erster Abschnitt hinter dem Netz, auf dem man wieder fährt
    let ab = -1;
    for (let k = 0; k < t.trampolines.length; k++) {
      const p = t.trampolines[k];
      if (p.net === null) continue;
      ab = p.seg;
      for (let i = 0; i < p.count + 8; i++) ab = t.next[ab];
    }
    if (ab >= 0) portal(ab, t.py[ab], 9);
  }

  // --- Orchestergraben: Bühne daneben, Kapelle darin -----------------------------------------------------
  const kapelle = new MeshBuilder();
  for (let bi = 0; bi < t.branches.length; bi++) {
    const br = t.branches[bi];
    const gap: number[] = [];
    for (let k = 0; k < br.count; k++) if ((t.edge[br.first + k] & EDGE_GAP) !== 0) gap.push(br.first + k);
    if (gap.length < 20) continue;
    const mid = gap[gap.length >> 1];
    const rx = -t.tz[mid];
    const rz = t.tx[mid];
    // Die Bühne steht auf der Seite, die von der Hauptstrecke weg zeigt.
    const other = road(t.px[mid] + rx * 25, t.pz[mid] + rz * 25, 4);
    const side = other.d < road(t.px[mid] - rx * 25, t.pz[mid] - rz * 25, 4).d ? -1 : 1;
    const L = gap.length;
    const off = t.wh[mid] + 3.5;
    const depth = 11;
    const sx = rx * side;
    const sz = rz * side;
    const A = gap[0];
    const B = gap[gap.length - 1];
    const fx = t.px[B] - t.px[A];
    const fz = t.pz[B] - t.pz[A];
    const fl = Math.hypot(fx, fz) || 1;
    const ux = fx / fl;
    const uz = fz / fl;
    const cx = (t.px[A] + t.px[B]) / 2 + sx * (off + depth / 2);
    const cz = (t.pz[A] + t.pz[B]) / 2 + sz * (off + depth / 2);
    if (road(cx, cz, 4).d > depth / 2 + 1) {
      const g = ground(cx, cz);
      const H = 1.6;
      const Q = (a: number, b: number, y: number): V3 => [cx + ux * a + sx * b, y, cz + uz * a + sz * b];
      const half = L / 2;
      // Podium aus Brettern: Deckel, Vorderkante (zum Graben), Seiten
      face(bau, Q(-half, -depth / 2, g + H), Q(half, -depth / 2, g + H), Q(half, depth / 2, g + H), Q(-half, depth / 2, g + H), [0, 1, 0], HOLZ_H);
      face(bau, Q(-half, -depth / 2, g - 0.4), Q(half, -depth / 2, g - 0.4), Q(half, -depth / 2, g + H), Q(-half, -depth / 2, g + H), [-sx, 0, -sz], HOLZ_D);
      // Rückwand der Bühne (von hinten sieht man Bretter, nicht durch den Vorhang)
      face(bau, Q(-half, depth / 2, g - 0.4), Q(half, depth / 2, g - 0.4), Q(half, depth / 2, g + H + 12), Q(-half, depth / 2, g + H + 12), [sx, 0, sz], HOLZ_D);
      for (const e of [-1, 1]) face(bau, Q(e * half, -depth / 2, g - 0.4), Q(e * half, depth / 2, g - 0.4), Q(e * half, depth / 2, g + H), Q(e * half, -depth / 2, g + H), [ux * e, 0, uz * e], HOLZ);
      // Bühnenbogen in Gold, roter Vorhang in Falten
      const back = depth / 2 - 0.8;
      for (const e of [-1, 1]) {
        const [x, , z] = Q(e * (half - 1), back, 0);
        saeule(bau, x, z, 0.7, g + H, g + H + 11, GOLD, GOLD_D);
      }
      stab(bau, Q(-half + 1, back, g + H + 11), Q(half - 1, back, g + H + 11), 0.8, GOLD, lo ? 6 : 8);
      const folds = Math.max(6, Math.round((L - 2) / 1.6));
      for (let k = 0; k < folds; k++) {
        const a0 = -half + 1 + ((L - 2) * k) / folds;
        const a1 = -half + 1 + ((L - 2) * (k + 1)) / folds;
        const d0 = back + (k % 2 === 0 ? 0 : 0.5);
        const d1 = back + (k % 2 === 0 ? 0.5 : 0);
        face(bau, Q(a0, d0, g + H), Q(a1, d1, g + H), Q(a1, d1, g + H + 10.5), Q(a0, d0, g + H + 10.5), [-sx, 0, -sz], k % 2 === 0 ? ROT : ROT_D);
      }
      // Rampenlicht an der Vorderkante
      for (let a = -half + 1; a < half; a += lo ? 3 : 1.6) {
        const [x, y, z] = Q(a, -depth / 2 + 0.4, g + H + 0.2);
        lampe(x, y, z, 0.2);
      }
    }
    // Die Kapelle: zwei Reihen Musiker auf dem Grund des Grabens, links und rechts neben den Sprungtüchern
    for (let k = 2; k < gap.length - 2; k += lo ? 7 : 4) {
      const g = gap[k];
      for (const lat of [1.1 - t.wh[g], t.wh[g] - 1.1]) {
        const x = t.px[g] - t.tz[g] * lat;
        const z = t.pz[g] + t.tx[g] * lat;
        const y = ground(x, z) - 0.1;
        const rot = Math.atan2(-t.tx[g], -t.tz[g]);
        const kind = (k + (lat > 0 ? 1 : 0)) % 3;
        kapelle.box(x, y + 0.55, z, 0.5, 1.1, 0.35, ROT_D, rot);
        kapelle.box(x, y + 1.3, z, 0.62, 0.55, 0.42, ROT, rot, GOLD);
        m4.makeScale(0.24, 0.26, 0.24).setPosition(x, y + 1.82, z);
        kapelle.add(kugelFein, HAUT[(k >> 1) % HAUT.length], m4);
        kapelle.box(x, y + 2.08, z, 0.5, 0.08, 0.5, DUNKEL, rot);
        const fx2 = -Math.sin(rot);
        const fz2 = -Math.cos(rot);
        if (kind === 0) {
          // Tuba: großer goldener Trichter über der Schulter
          m4.makeScale(0.42, 0.42, 0.42).setPosition(x + fx2 * 0.1, y + 2.1, z + fz2 * 0.1);
          kapelle.add(kugel, GOLD, m4);
          kapelle.box(x + fx2 * 0.25, y + 1.4, z + fz2 * 0.25, 0.25, 0.7, 0.25, GOLD_D, rot);
        } else if (kind === 1) {
          // Trommel vor dem Bauch
          kapelle.box(x + fx2 * 0.45, y + 1.15, z + fz2 * 0.45, 0.7, 0.5, 0.5, CREME, rot, ROT);
        } else {
          // Trompete nach vorn
          kapelle.box(x + fx2 * 0.5, y + 1.6, z + fz2 * 0.5, 0.1, 0.1, 0.9, GOLD, rot);
          m4.makeScale(0.14, 0.14, 0.14).setPosition(x + fx2 * 0.95, y + 1.6, z + fz2 * 0.95);
          kapelle.add(kugel, GOLD, m4);
        }
      }
    }
  }
  const kapelleMesh = new THREE.Mesh(kapelle.build(), toon);
  disposables.push(kapelleMesh.geometry);
  group.add(kapelleMesh);

  // --- Steilwand: hölzerner Trichter um die Schraube ---------------------------------------------------
  {
    const R = STEILWAND.r1 + 9.5;
    const n = lo ? 40 : 72;
    const top = 19;
    for (let k = 0; k < n; k++) {
      const w0 = (k / n) * TAU;
      const w1 = ((k + 1) / n) * TAU;
      const wm = (w0 + w1) / 2;
      const x0 = STEILWAND.x + Math.cos(w0) * R;
      const z0 = STEILWAND.z + Math.sin(w0) * R;
      const x1 = STEILWAND.x + Math.cos(w1) * R;
      const z1 = STEILWAND.z + Math.sin(w1) * R;
      if (road((x0 + x1) / 2, (z0 + z1) / 2).d < 1.5) continue;
      const g0 = ground(x0, z0) - 0.4;
      const g1 = ground(x1, z1) - 0.4;
      const out: V3 = [Math.cos(wm), 0, Math.sin(wm)];
      const col = k % 2 === 0 ? HOLZ : HOLZ_H;
      // Bretter mit Stärke (innen R, außen R + 0,4 m, oben ein Deckbrett), außen das rote Band
      const D = 0.4;
      const ox0 = x0 + Math.cos(w0) * D;
      const oz0 = z0 + Math.sin(w0) * D;
      const ox1 = x1 + Math.cos(w1) * D;
      const oz1 = z1 + Math.sin(w1) * D;
      face(bau, [ox0, g0, oz0], [ox1, g1, oz1], [ox1, top - 1.6, oz1], [ox0, top - 1.6, oz0], out, col);
      face(bau, [ox0, top - 1.6, oz0], [ox1, top - 1.6, oz1], [ox1, top, oz1], [ox0, top, oz0], out, ROT);
      face(bau, [x0, top, z0], [x1, top, z1], [x1, g1, z1], [x0, g0, z0], [-out[0], 0, -out[2]], shade(col, 0.8));
      face(bau, [x0, top, z0], [x1, top, z1], [ox1, top, oz1], [ox0, top, oz0], [0, 1, 0], HOLZ_D);
      if (k % 2 === 0) lampe(x0, top + 0.3, z0, 0.3);
      // Streben außen
      if (k % 4 === 0) stab(bau, [x0, top - 2, z0], [x0 + out[0] * 6, ground(x0 + out[0] * 6, z0 + out[2] * 6), z0 + out[2] * 6], 0.25, HOLZ_D, 4);
    }
  }

  // --- Wagenburg und Lichtmasten auf dem Platz (außerhalb des Zelts) ---------------------------------------
  const draussen = (x: number, z: number): boolean => Math.hypot((x - ZELT.x) / ZELT.a, (z - ZELT.z) / ZELT.b) > 1.06 && Math.hypot(x - STEILWAND.x, z - STEILWAND.z) > STEILWAND.r1 + 14;
  const wagen = (x: number, z: number, rot: number, col: RGB): void => {
    const y = ground(x, z) - 0.1;
    bau.box(x, y + 2.3, z, 6.4, 2.8, 2.7, col, rot, CREME);
    // Dach: flacher Giebel
    const c0 = Math.cos(rot);
    const s0 = Math.sin(rot);
    const P = (a: number, b: number, h: number): V3 => [x + a * c0 + b * s0, y + h, z - a * s0 + b * c0];
    face(bau, P(-3.4, -1.55, 3.7), P(3.4, -1.55, 3.7), P(3.4, 0, 4.5), P(-3.4, 0, 4.5), [0, 1, 0], shade(col, 0.75));
    face(bau, P(3.4, 1.55, 3.7), P(-3.4, 1.55, 3.7), P(-3.4, 0, 4.5), P(3.4, 0, 4.5), [0, 1, 0], shade(col, 0.75));
    face(bau, P(-3.4, -1.55, 3.7), P(-3.4, 0, 4.5), P(-3.4, 1.55, 3.7), P(-3.4, 1.55, 3.7), [-c0, 0, s0], shade(col, 0.85));
    face(bau, P(3.4, -1.55, 3.7), P(3.4, 0, 4.5), P(3.4, 1.55, 3.7), P(3.4, 1.55, 3.7), [c0, 0, -s0], shade(col, 0.85));
    // Fenster (hell) und Goldleiste
    for (const a of [-1.8, 0, 1.8]) {
      const p = P(a, 1.37, 2.6);
      bau.box(p[0], p[1], p[2], 0.9, 0.8, 0.06, rgb(0xffe8a0), rot);
    }
    bau.box(P(0, 0, 1.15)[0], y + 1.15, P(0, 0, 1.15)[2], 6.5, 0.2, 2.8, GOLD, rot);
    // Räder
    for (const a of [-2.2, 2.2]) {
      for (const b of [-1.45, 1.45]) {
        const p = P(a, b, 0.75);
        bau.box(p[0], p[1], p[2], 1.5, 1.5, 0.25, GOLD_D, rot);
      }
    }
  };
  let nWagen = 0;
  for (let tries = 0; tries < 400 && nWagen < (lo ? 7 : 14); tries++) {
    const x = -40 + rnd() * 200;
    const z = 150 + rnd() * 110;
    if (!draussen(x, z) || road(x, z).d < 6) continue;
    wagen(x, z, rnd() * TAU, WAGEN[nWagen % WAGEN.length]);
    nWagen++;
  }
  // Lichtmasten mit Girlanden an der Start- und Zielgeraden (beide Seiten) und um die Wagenburg
  const pfosten: V3[] = [];
  for (let i = 0; i < t.n; i += 22) {
    if (t.py[i] > 3) continue;
    for (const s of [-1, 1]) {
      const lat = s * (t.wh[i] + 3);
      const x = t.px[i] - t.tz[i] * lat;
      const z = t.pz[i] + t.tx[i] * lat;
      if (!draussen(x, z) || road(x, z).d < 2) continue;
      const g = ground(x, z);
      saeule(bau, x, z, 0.2, g - 0.3, g + 7, BLAU, CREME);
      lampe(x, g + 7.3, z, 0.4);
      pfosten.push([x, g + 6.8, z]);
    }
  }
  for (let k = 0; k + 2 < pfosten.length; k++) {
    const a = pfosten[k];
    const b = pfosten[k + 2];
    if (Math.hypot(a[0] - b[0], a[2] - b[2]) < 40) kette(a, b, 1.6, lo ? 6 : 12, 0.22);
  }

  // --- Netze bauen -----------------------------------------------------------------------------------------
  const bauMesh = new THREE.Mesh(bau.build(), toon);
  if (!lo) withOutline(bauMesh, 0.05);
  const tuchMesh = new THREE.Mesh(tuch.build(), tuchMat);
  const lampMesh = new THREE.Mesh(lampen.build(), lampMat);
  group.add(bauMesh, tuchMesh, lampMesh);
  disposables.push(bauMesh.geometry, tuchMesh.geometry, lampMesh.geometry);

  // --- Parade um die Hauptmanege ----------------------------------------------------------------------------
  const figur = (kind: number): THREE.BufferGeometry => {
    const f = new MeshBuilder();
    const H = (y: number, r: number, col: RGB, x = 0, z = 0, sy = 1): void => {
      m4.makeScale(r, r * sy, r).setPosition(x, y, z);
      f.add(kugelFein, col, m4);
    };
    if (kind === 0) {
      // Clown: große Schuhe, weite Hose, dicker Bauch mit Tupfen, rote Nase, spitzer Hut
      f.box(0.3, 0.12, 0.2, 0.35, 0.24, 0.9, ROT);
      f.box(-0.3, 0.12, 0.2, 0.35, 0.24, 0.9, ROT);
      f.box(0, 0.65, 0, 0.85, 0.85, 0.55, BLAU);
      H(1.45, 0.62, rgb(0xf2d23a), 0, 0, 1.05);
      for (const [x, y] of [
        [0.3, 1.6],
        [-0.25, 1.3],
        [0.05, 1.85],
      ])
        H(y, 0.12, ROT, x, -0.55);
      H(2.3, 0.34, HAUT[0]);
      H(2.28, 0.1, ROT, 0, -0.34);
      m4.makeScale(0.28, 0.6, 0.28).setPosition(0, 2.85, 0);
      f.add(new THREE.ConeGeometry(1, 1, 6), rgb(0x3aa85a), m4);
    } else if (kind === 1) {
      // Stelzenläufer: lange rot-weiße Beine, langer Mantel, Zylinder
      for (const x of [-0.25, 0.25]) for (let k = 0; k < 4; k++) f.box(x, 0.35 + k * 0.7, 0, 0.16, 0.7, 0.16, k % 2 === 0 ? ROT : CREME);
      f.box(0, 3.3, 0, 0.75, 1.3, 0.45, rgb(0x8a4ad8));
      f.box(0, 3.95, 0, 0.9, 0.15, 0.5, GOLD);
      H(4.3, 0.3, HAUT[1]);
      f.box(0, 4.85, 0, 0.42, 0.55, 0.42, DUNKEL);
      f.box(0, 4.6, 0, 0.7, 0.06, 0.7, DUNKEL);
      f.box(0.55, 3.6, 0, 0.14, 0.9, 0.14, rgb(0x8a4ad8));
      f.box(-0.55, 3.6, 0, 0.14, 0.9, 0.14, rgb(0x8a4ad8));
    } else {
      // Trommler: Uniform mit gekreuzten Riemen, Trommel vor dem Bauch, hohe Mütze mit Federbusch
      f.box(0.15, 0.45, 0, 0.22, 0.9, 0.25, DUNKEL);
      f.box(-0.15, 0.45, 0, 0.22, 0.9, 0.25, DUNKEL);
      f.box(0, 1.3, 0, 0.6, 0.85, 0.38, ROT, 0, GOLD);
      f.box(0, 1.3, -0.2, 0.08, 0.85, 0.02, CREME);
      H(1.95, 0.24, HAUT[2]);
      f.box(0, 2.4, 0, 0.36, 0.5, 0.36, BLAU, 0, GOLD);
      H(2.75, 0.1, CREME);
      m4.makeRotationX(Math.PI / 2).scale(new THREE.Vector3(0.42, 0.32, 0.42)).setPosition(0, 1.1, -0.45);
      f.add(new THREE.CylinderGeometry(1, 1, 1, 10), CREME, m4);
    }
    return f.build();
  };
  const figurGeo = [figur(0), figur(1), figur(2)];
  disposables.push(...figurGeo);
  const parade: { mesh: THREE.Mesh; phase: number }[] = [];
  const nParade = lo ? 5 : 10;
  for (let k = 0; k < nParade; k++) {
    const mesh = new THREE.Mesh(figurGeo[k % 3], toon);
    if (hi) withOutline(mesh, 0.03);
    group.add(mesh);
    parade.push({ mesh, phase: (k / nParade) * TAU });
  }
  const PARADE_R = MANEGE.r + 5;
  const paradeY = ground(MANEGE.x, MANEGE.z);

  // --- Scheinwerfer ------------------------------------------------------------------------------------------
  const kegelGeo = new THREE.ConeGeometry(1, 1, lo ? 10 : 18, 1, true);
  const fleckGeo = new THREE.CircleGeometry(1, lo ? 12 : 24);
  fleckGeo.rotateX(-Math.PI / 2);
  disposables.push(kegelGeo, fleckGeo);
  const spots: { kegel: THREE.Mesh; fleck: THREE.Mesh; src: THREE.Vector3; target: THREE.Vector3; mode: number }[] = [];
  const quellen: [number, number, number][] = [
    [MANEGE.x - 40, MANEGE.z + 40, 0],
    [MANEGE.x + 45, MANEGE.z - 30, 1],
    [MANEGE.x - 10, MANEGE.z - 60, 2],
  ];
  if (!lo) quellen.push([OSTMANEGE.x + 30, OSTMANEGE.z + 10, 3]);
  for (const [x, z, mode] of quellen) {
    const col = mode === 2 ? 0xfff6d8 : mode === 1 ? 0xffd2e8 : 0xd8ecff;
    const km = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.09, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const fm = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false });
    disposables.push(km, fm);
    const kegel = new THREE.Mesh(kegelGeo, km);
    const fleck = new THREE.Mesh(fleckGeo, fm);
    kegel.frustumCulled = false;
    kegel.renderOrder = 2;
    fleck.renderOrder = 2;
    group.add(kegel, fleck);
    spots.push({ kegel, fleck, src: new THREE.Vector3(x, kuppel(x, z, masten) - 3, z), target: new THREE.Vector3(MANEGE.x, paradeY, MANEGE.z), mode });
    // Der Scheinwerfer selbst: ein kleiner Kasten unter der Kuppel
    lampe(x, kuppel(x, z, masten) - 3, z, 0.9);
  }
  const UP = new THREE.Vector3(0, 1, 0);
  const dir = new THREE.Vector3();
  const want = new THREE.Vector3();
  let konfettiWait = 2;

  return {
    group,
    update(time: number, dt: number, cam: THREE.Vector3, fx) {
      // La-Ola: läuft einmal in 14 s rings um das Zelt
      publikumMeshes.forEach((m, k) => {
        const ph = (time * TAU) / 14 - (k / publikumMeshes.length) * TAU;
        m.position.y = 0.32 * Math.max(0, Math.sin(ph)) ** 3 + 0.03 * Math.sin(time * 9 + k);
      });
      // Parade: im Schritt um die Manege (gut 1,4 m/s), mit Wippen
      for (let k = 0; k < parade.length; k++) {
        const p = parade[k];
        const w = p.phase + (time * 1.4) / PARADE_R;
        p.mesh.position.set(MANEGE.x + Math.cos(w) * PARADE_R, paradeY + Math.abs(Math.sin(time * 5 + k)) * 0.12, MANEGE.z + Math.sin(w) * PARADE_R);
        p.mesh.rotation.set(0, -w + Math.PI, Math.sin(time * 5 + k) * 0.06);
      }
      // Kapelle wippt im Takt
      kapelleMesh.position.y = 0.05 * Math.abs(Math.sin(time * 4.2));
      // Lichterketten: leises Funkeln
      lampMat.color.setRGB(1, 0.86 + 0.08 * Math.sin(time * 3.1), 0.58 + 0.1 * Math.sin(time * 2.3));
      // Scheinwerfer
      const inside = Math.hypot((cam.x - ZELT.x) / ZELT.a, (cam.z - ZELT.z) / ZELT.b) < 1;
      for (const s of spots) {
        if (s.mode === 3 && inside) want.set(cam.x, ground(cam.x, cam.z), cam.z);
        else {
          const w = time * (0.31 + s.mode * 0.07) + s.mode * 2.1;
          const r = s.mode === 2 ? 9 : 16 + 8 * Math.sin(time * 0.23 + s.mode);
          want.set(MANEGE.x + Math.cos(w) * r, paradeY, MANEGE.z + Math.sin(w * 1.3) * r * 0.8);
        }
        s.target.lerp(want, Math.min(1, dt * 2.5));
        dir.subVectors(s.src, s.target);
        const L = dir.length();
        s.kegel.position.addVectors(s.src, s.target).multiplyScalar(0.5);
        s.kegel.quaternion.setFromUnitVectors(UP, dir.divideScalar(L));
        s.kegel.scale.set(5.5, L, 5.5);
        s.fleck.position.set(s.target.x, s.target.y + 0.15, s.target.z);
        s.fleck.scale.setScalar(5.5);
      }
      // Konfetti von der Kuppel über die Manege (nur, wenn die Kamera nicht weit weg ist)
      konfettiWait -= dt;
      if (konfettiWait <= 0) {
        konfettiWait = 4 + Math.random() * 3;
        if (Math.hypot(cam.x - MANEGE.x, cam.z - MANEGE.z) < 160) {
          const farben = [0xff3a4a, 0xffd23a, 0x3ad0ff, 0x7aff5a, 0xff7ad8, 0xffffff];
          const y = kuppel(MANEGE.x, MANEGE.z, masten) - 6;
          for (let i = 0; i < (lo ? 20 : 48); i++) {
            const a = Math.random() * TAU;
            const r = Math.random() * 14;
            fx.spark(MANEGE.x + Math.cos(a) * r, y, MANEGE.z + Math.sin(a) * r, (Math.random() - 0.5) * 2, -1 - Math.random(), (Math.random() - 0.5) * 2, 5 + Math.random() * 2, 0.4, farben[i % farben.length], 0.6);
          }
        }
      }
    },
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}
