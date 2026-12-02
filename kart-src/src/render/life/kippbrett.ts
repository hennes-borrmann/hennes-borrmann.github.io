// Kulisse des Kippbretts: ein Spielepark am späten Nachmittag rings um das große Murmel-Labyrinth.
//
// Laubbäume mit runden Kronen und Hecken auf der Wiese; an der Start- und Zielgeraden eine hölzerne Zuschauertribüne mit
// bunten Zuschauern und Wimpelketten; riesige Glasmurmeln liegen in der Wiese verstreut und auf einer Murmelpyramide; zwei
// Kugelbahn-Türme, an denen im Zickzack unablässig Kugeln hinabrollen und unten vom Aufzug wieder hinaufgetragen werden;
// ein Kreisel aus Holz, der sich dreht, Wimpel auf den Eckpfosten des Gestells, die im Wind flattern, und in der Lücke unter
// der Murmelschanze eine Grube voller bunter Murmeln.
//
// Reine Kulisse: nichts steht auf einer Fahrbahn (world.clearance) oder unter dem Brett, alles mit festem Zufall.
// Zeichenaufrufe: Bauten und Bäume (Toon) + Kontur, Murmeln (Toon), rollende Kugeln (eine Instanzgruppe), Wimpel (Toon,
// Ecken je Bild) = 5. Dreiecke: niedrig ≈ 9 000, hoch ≈ 16 000.

import * as THREE from 'three';
import { EDGE_GAP, EDGE_GLIDE, type Track } from '../../game/track';
import { TRICHTER } from '../../game/tracks/kippbrett';
import { MeshBuilder, seeded, shade, type RGB, type V3 } from '../build';
import type { Life } from '../life';
import { rgb, toonMaterial, withOutline } from '../toon';
import type { World } from '../world';

const TAU = Math.PI * 2;
const STAMM = rgb(0x8a6040);
const STAMM_D = rgb(0x6a4630);
const LAUB = [rgb(0x5f9e3c), rgb(0x76b048), rgb(0x4f8a34), rgb(0x8cbc4c)];
const HECKE = rgb(0x4a8a3a);
const HOLZ = rgb(0xd8a468);
const HOLZ_D = rgb(0xa8743e);
const ROT = rgb(0xd8402e);
const BLAU = rgb(0x2f6fc4);
const GELB = rgb(0xf2c23a);
const GRUEN = rgb(0x46a85a);
const WEISS = rgb(0xf6f0e4);
const MESSING = rgb(0xe0b040);
const MURMEL = [0x3f8fe0, 0xe84a3a, 0x46c46a, 0xf2c23a, 0x8a5ad8, 0x2fc4c4, 0xff8a2a].map(rgb);
const ZUSCHAUER = [0xe84a3a, 0x3a8ee8, 0xf2c23a, 0x46b46a, 0xf2f0ea, 0xff8a2a, 0x8a5ad8, 0x2fc4c4].map(rgb);

export function buildKippbrettLife(world: World): Life {
  const t: Track = world.track;
  const lo = world.detail === 0;
  const hi = world.detail >= 2;
  const group = new THREE.Group();
  const rnd = seeded(2525);
  const toon = toonMaterial({ vertexColors: true });
  const disposables: { dispose(): void }[] = [toon];
  const bau = new MeshBuilder();
  const kugeln = new MeshBuilder();
  const ground = (x: number, z: number): number => world.groundY(x, z);
  const b = t.boards[0];
  const [X0, Z0, X1, Z1] = b ? b.extent : [0, 0, 0, 0];
  /** Darf hier etwas stehen (Abstand zur Fahrbahn, nicht unter dem Brett samt Gestell, nicht im Trichter)? */
  const frei = (x: number, z: number, r: number): boolean => {
    if (world.clearance(x, z) < r + 2) return false;
    if (b && x > X0 - 10 - r && x < X1 + 10 + r && z > Z0 - 12 - r && z < Z1 + 14 + r) return false;
    if (Math.hypot(x - TRICHTER.x, z - TRICHTER.z) < TRICHTER.r + 14 + r) return false;
    return true;
  };
  const kugel = new THREE.IcosahedronGeometry(1, lo ? 1 : 2);
  disposables.push(kugel);
  const m4 = new THREE.Matrix4();

  // --- Bäume und Hecken ---------------------------------------------------------------------------
  const baum = (x: number, z: number, s: number): void => {
    const y = ground(x, z) - 0.3;
    const h = 5 * s;
    // Stamm (achteckig, oben schmaler)
    for (let k = 0; k < 6; k++) {
      const a0 = (k / 6) * TAU;
      const a1 = ((k + 1) / 6) * TAU;
      const r0 = 0.7 * s;
      const r1 = 0.45 * s;
      bau.quad([x + Math.cos(a0) * r0, y, z + Math.sin(a0) * r0], [x + Math.cos(a0) * r1, y + h, z + Math.sin(a0) * r1], [x + Math.cos(a1) * r1, y + h, z + Math.sin(a1) * r1], [x + Math.cos(a1) * r0, y, z + Math.sin(a1) * r0], k % 2 === 0 ? STAMM : STAMM_D);
    }
    // Krone: zwei, drei runde Ballen
    const n = 2 + Math.floor(rnd() * 2);
    const c = LAUB[Math.floor(rnd() * LAUB.length)];
    for (let k = 0; k < n; k++) {
      const r = (2.6 + rnd() * 1.6) * s;
      const a = rnd() * TAU;
      const d = k === 0 ? 0 : 1.6 * s;
      m4.makeScale(r, r * 0.92, r).setPosition(x + Math.cos(a) * d, y + h + r * 0.6 + k * 0.8 * s, z + Math.sin(a) * d);
      bau.add(kugel, k === 0 ? c : shade(c, 1.1), m4);
    }
  };
  const nBaum = lo ? 46 : hi ? 110 : 80;
  for (let n = 0, tries = 0; n < nBaum && tries < 3000; tries++) {
    const a = rnd() * TAU;
    const d = 150 + rnd() * 230;
    const x = 20 + Math.cos(a) * d * 1.15;
    const z = 20 + Math.sin(a) * d * 0.85;
    const s = 1.4 + rnd() * 1.3;
    if (!frei(x, z, 4 * s)) continue;
    baum(x, z, s);
    n++;
  }
  // ein paar Bäume näher an der Strecke (Schatten, Tiefe)
  for (let n = 0, tries = 0; n < (lo ? 10 : 24) && tries < 1500; tries++) {
    const x = -200 + rnd() * 420;
    const z = -110 + rnd() * 260;
    const s = 1.1 + rnd() * 0.8;
    if (!frei(x, z, 4.5 * s)) continue;
    baum(x, z, s);
    n++;
  }
  // Hecken: lange, niedrige Quader an der Tartanbahn entlang (nördlich, zwischen Bahn und Brett)
  for (let x = -100; x < 90; x += 12) {
    const z = 96;
    if (!frei(x, z, 3)) continue;
    bau.box(x, ground(x, z) + 0.9, z, 10, 2.2, 2.4, HECKE, 0, shade(HECKE, 1.15));
  }

  // --- Zuschauertribüne an der Start- und Zielgeraden (Südseite) -------------------------------------
  {
    const L = lo ? 60 : 84;
    const x = 0;
    const z = 128;
    const rows = 8;
    const yb = ground(x, z) - 0.4;
    for (let r = 0; r < rows; r++) {
      const zz = z + r * 1.6;
      const yy = yb + r * 0.85;
      bau.box(x, yy + 0.42, zz, L, 0.85, 1.6, r % 2 === 0 ? HOLZ : HOLZ_D);
      const n = lo ? 16 : 34;
      for (let s = 0; s < n; s++) {
        if (rnd() < 0.2) continue;
        const sx = x - L / 2 + 1 + (s + rnd() * 0.5) * ((L - 2) / n);
        bau.box(sx, yy + 1.15, zz - 0.2, 0.7, 0.9, 0.55, ZUSCHAUER[Math.floor(rnd() * ZUSCHAUER.length)], 0, rgb(0xf0c8a0));
      }
    }
    bau.box(x, yb + (rows * 0.85) / 2 + 2, z + rows * 1.6 + 0.4, L, rows * 0.85 + 4, 0.6, HOLZ_D);
    for (let s = -L / 2; s <= L / 2; s += 14) bau.box(x + s, yb + (rows * 0.85) / 2 + 4.5, z + rows * 1.6, 0.6, rows * 0.85 + 9, 0.6, HOLZ_D);
    // Dach in Rot und Weiß
    const ty = yb + rows * 0.85 + 8;
    for (let s = 0; s < 8; s++) {
      const x0 = x - L / 2 + (s * L) / 8;
      const x1 = x0 + L / 8;
      const a: V3 = [x0, ty, z + rows * 1.6];
      const bb: V3 = [x1, ty, z + rows * 1.6];
      const c: V3 = [x1, ty - 2.2, z - 1.5];
      const d: V3 = [x0, ty - 2.2, z - 1.5];
      const col = s % 2 === 0 ? ROT : WEISS;
      bau.quad(bb, a, d, c, col);
      bau.quad(a, bb, c, d, shade(col, 0.8));
    }
  }

  // --- Riesige Glasmurmeln in der Wiese und eine Murmelpyramide ----------------------------------------
  const murmel = (x: number, y: number, z: number, r: number, col: RGB): void => {
    m4.makeScale(r, r, r).setPosition(x, y + r, z);
    kugeln.add(kugel, col, m4);
    // ein heller Wirbel in der Murmel (kleinere, hellere Kugel, leicht versetzt)
    m4.makeScale(r * 0.55, r * 0.3, r * 0.55).setPosition(x + r * 0.2, y + r * 1.1, z - r * 0.2);
    kugeln.add(kugel, shade(col, 1.35), m4);
  };
  for (let n = 0, tries = 0; n < (lo ? 10 : 22) && tries < 2000; tries++) {
    const x = -190 + rnd() * 400;
    const z = -120 + rnd() * 270;
    const r = 1.4 + rnd() * 2.2;
    if (!frei(x, z, r + 1)) continue;
    murmel(x, ground(x, z) - 0.25 * r, z, r, MURMEL[Math.floor(rnd() * MURMEL.length)]);
    n++;
  }
  {
    // Pyramide aus Murmeln (3 · 3, 2 · 2, 1) auf einem Holzpodest, westlich der Rampe
    let px = -200;
    let pz = 40;
    for (let n = 0; n < 30 && !frei(px, pz, 9); n++) pz += 10;
    const y0 = ground(px, pz);
    bau.box(px, y0 + 0.5, pz, 14, 1.4, 14, HOLZ, 0, HOLZ_D);
    const r = 2.2;
    let lvl = 0;
    for (const k of [3, 2, 1]) {
      const off = ((k - 1) * r * 2) / 2;
      for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) murmel(px - off + i * r * 2, y0 + 1.2 + lvl * r * 1.42, pz - off + j * r * 2, r, MURMEL[(i + j * 3 + lvl) % MURMEL.length]);
      lvl++;
    }
  }

  // --- Kugelgrube unter der Murmelschanze: bunte Murmeln in der Lücke ---------------------------------------
  for (let i = 0; i < t.n; i++) {
    if ((t.edge[i] & EDGE_GAP) === 0 || (t.edge[i] & EDGE_GLIDE) !== 0 || i % 2 !== 0) continue;
    for (let l = -t.wh[i] + 1; l < t.wh[i] - 0.5; l += 1.9) {
      const r = 0.8 + rnd() * 0.35;
      const x = t.px[i] + -t.tz[i] * l + (rnd() - 0.5) * 0.6;
      const z = t.pz[i] + t.tx[i] * l + (rnd() - 0.5) * 0.6;
      murmel(x, ground(x, z) - 1.2 + rnd() * 0.5, z, r, MURMEL[Math.floor(rnd() * MURMEL.length)]);
    }
  }

  // --- Kugelbahn-Türme: Zickzack hinab, Aufzug hinauf -------------------------------------------------
  const towers: { x: number; z: number; y0: number; h: number; w: number }[] = [];
  for (const [x0, z0] of [
    [-40, 150],
    [210, 40],
  ]) {
    let x = x0;
    let z = z0;
    for (let n = 0; n < 30 && !frei(x, z, 12); n++) z += 8;
    const y0 = ground(x, z);
    const h = 28;
    const w = 14;
    towers.push({ x, z, y0, h, w });
    // Gerüst: vier Pfosten, Querriegel
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) bau.box(x + (sx * w) / 2, y0 + h / 2, z + sz * 2.2, 0.8, h, 0.8, HOLZ_D);
    for (let y = y0 + 4; y < y0 + h; y += 6) for (const sz of [-1, 1]) bau.box(x, y, z + sz * 2.2, w, 0.4, 0.4, HOLZ_D);
    // Zickzack-Rinnen (sechs Rampen, abwechselnd nach links und rechts geneigt)
    for (let k = 0; k < 6; k++) {
      const yA = y0 + h - 2 - k * 4;
      const dir = k % 2 === 0 ? 1 : -1;
      const a: V3 = [x - (dir * w) / 2, yA, z];
      const c: V3 = [x + (dir * w) / 2, yA - 3, z];
      const col = [ROT, BLAU, GELB, GRUEN][k % 4];
      // Rinne: Boden und zwei Seitenbretter
      const q = (dy: number, dz: number, h2: number, cc: RGB): void => {
        bau.quad([a[0], a[1] + dy, z + dz], [c[0], c[1] + dy, z + dz], [c[0], c[1] + dy + h2, z + dz], [a[0], a[1] + dy + h2, z + dz], cc);
        bau.quad([c[0], c[1] + dy, z + dz], [a[0], a[1] + dy, z + dz], [a[0], a[1] + dy + h2, z + dz], [c[0], c[1] + dy + h2, z + dz], shade(cc, 0.85));
      };
      bau.quad([a[0], a[1], z - 0.9], [a[0], a[1], z + 0.9], [c[0], c[1], z + 0.9], [c[0], c[1], z - 0.9], col);
      bau.quad([a[0], a[1], z + 0.9], [a[0], a[1], z - 0.9], [c[0], c[1], z - 0.9], [c[0], c[1], z + 0.9], shade(col, 0.8));
      q(0, -0.9, 0.7, col);
      q(0, 0.9, 0.7, col);
    }
    // Aufzug: ein Messingrohr an der Seite
    bau.box(x + w / 2 + 1.2, y0 + h / 2, z, 1.4, h, 1.4, MESSING, 0, shade(MESSING, 1.1));
    // Fahne oben
    bau.box(x, y0 + h + 3, z, 0.25, 6, 0.25, HOLZ_D);
  }

  // --- Holzkreisel auf einem Podest (dreht sich) ----------------------------------------------------
  const kreiselGeo = new MeshBuilder();
  {
    const N = 16;
    const prof: [number, number][] = [
      [0, 0],
      [1.2, 2.2],
      [4.2, 4.5],
      [4.4, 5.4],
      [3.2, 6.2],
      [0.7, 6.8],
      [0.7, 9.5],
      [0, 9.5],
    ];
    for (let k = 0; k < N; k++) {
      const a0 = (k / N) * TAU;
      const a1 = ((k + 1) / N) * TAU;
      for (let p = 0; p + 1 < prof.length; p++) {
        const [r0, y0] = prof[p];
        const [r1, y1] = prof[p + 1];
        const col = p === 2 ? (k % 2 === 0 ? ROT : GELB) : p === 3 ? (k % 2 === 0 ? BLAU : WEISS) : HOLZ;
        kreiselGeo.quad([Math.cos(a1) * r0, y0, Math.sin(a1) * r0], [Math.cos(a0) * r0, y0, Math.sin(a0) * r0], [Math.cos(a0) * r1, y1, Math.sin(a0) * r1], [Math.cos(a1) * r1, y1, Math.sin(a1) * r1], col);
      }
    }
  }
  const kreiselG = kreiselGeo.build();
  disposables.push(kreiselG);
  const kreisel = new THREE.Mesh(kreiselG, toon);
  {
    let x = 150;
    let z = 130;
    for (let n = 0; n < 30 && !frei(x, z, 8); n++) x += 8;
    kreisel.position.set(x, ground(x, z), z);
    withOutline(kreisel, 0.05);
    group.add(kreisel);
  }

  // --- Wimpel auf den Eckpfosten des Gestells (Ecken je Bild) -----------------------------------------
  const flags: { x: number; y: number; z: number; col: RGB }[] = [];
  if (b) {
    const Y = b.y + 9 + 1.6;
    for (const [x, z] of [
      [X0 - 5, Z0 - 6],
      [X1 + 5, Z0 - 6],
      [X1 + 5, Z1 + 6],
      [X0 - 5, Z1 + 6],
    ]) {
      bau.box(x, Y + 3, z, 0.3, 6, 0.3, HOLZ_D);
      flags.push({ x, y: Y + 5.4, z, col: flags.length % 2 === 0 ? ROT : BLAU });
    }
  }
  for (const tw of towers) flags.push({ x: tw.x, y: tw.y0 + tw.h + 5.4, z: tw.z, col: GELB });
  const bauMesh = new THREE.Mesh(bau.build(), toon);
  withOutline(bauMesh, 0.05);
  const kugelMesh = new THREE.Mesh(kugeln.build(), toon);
  group.add(bauMesh, kugelMesh);
  disposables.push(bauMesh.geometry, kugelMesh.geometry);

  // --- Rollende Kugeln an den Türmen (Instanzen) ----------------------------------------------------
  const PER = lo ? 3 : 6;
  const ballGeo = new THREE.IcosahedronGeometry(0.65, 1);
  const ballMat = toonMaterial({ color: 0xdfe5ec });
  const balls = new THREE.InstancedMesh(ballGeo, ballMat, towers.length * PER);
  balls.frustumCulled = false;
  group.add(balls);
  disposables.push(ballGeo, ballMat, balls);
  /** Lage einer Kugel am Turm: u 0 … 1 = die Zickzack-Rinnen hinab, dann im Aufzug hinauf. */
  const towerBall = (tw: (typeof towers)[number], u: number, out: THREE.Vector3): void => {
    const down = 0.78;
    if (u < down) {
      const f = (u / down) * 6;
      const k = Math.min(5, Math.floor(f));
      const v = f - k;
      const dir = k % 2 === 0 ? 1 : -1;
      const yA = tw.y0 + tw.h - 2 - k * 4;
      out.set(tw.x - (dir * tw.w) / 2 + dir * tw.w * v, yA - 3 * v + 0.65, tw.z);
    } else {
      const v = (u - down) / (1 - down);
      out.set(tw.x + tw.w / 2 + 1.2, tw.y0 + 1 + v * (tw.h - 3), tw.z);
    }
  };

  const flagGeo = new THREE.BufferGeometry();
  const SEGS = 6;
  const flagPos = new Float32Array(flags.length * SEGS * 6 * 3);
  const flagCol = new Float32Array(flags.length * SEGS * 6 * 3);
  flags.forEach((f, i) => {
    for (let k = 0; k < SEGS * 6; k++) {
      const o = (i * SEGS * 6 + k) * 3;
      flagCol[o] = f.col[0];
      flagCol[o + 1] = f.col[1];
      flagCol[o + 2] = f.col[2];
    }
  });
  const flagAttr = new THREE.BufferAttribute(flagPos, 3).setUsage(THREE.DynamicDrawUsage);
  flagGeo.setAttribute('position', flagAttr);
  flagGeo.setAttribute('color', new THREE.BufferAttribute(flagCol, 3));
  const flagMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const flagMesh = new THREE.Mesh(flagGeo, flagMat);
  flagMesh.frustumCulled = false;
  group.add(flagMesh);
  disposables.push(flagGeo, flagMat);

  const v = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  return {
    group,
    update(time: number) {
      // Kugeln an den Türmen: gleichmäßig verteilt, eine Runde in 9 s
      towers.forEach((tw, i) => {
        for (let k = 0; k < PER; k++) {
          const u = (time / 9 + k / PER + i * 0.37) % 1;
          towerBall(tw, u, v);
          m4.compose(v, q, one);
          balls.setMatrixAt(i * PER + k, m4);
        }
      });
      balls.instanceMatrix.needsUpdate = true;
      kreisel.rotation.y = time * 2.4;
      kreisel.rotation.z = Math.sin(time * 0.7) * 0.06;
      // Wimpel: flattern im Wind (Westwind), Welle läuft zur Spitze
      flags.forEach((f, i) => {
        for (let k = 0; k < SEGS; k++) {
          const u0 = k / SEGS;
          const u1 = (k + 1) / SEGS;
          const w0 = Math.sin(time * 6 + u0 * 5 + i) * 0.5 * u0;
          const w1 = Math.sin(time * 6 + u1 * 5 + i) * 0.5 * u1;
          const L = 5;
          const H = 2.4 * (1 - u0 * 0.7);
          const H1 = 2.4 * (1 - u1 * 0.7);
          const P = (u: number, w: number, y: number): number[] => [f.x + u * L, f.y + y, f.z + w];
          const pts = [P(u0, w0, 0), P(u1, w1, (2.4 - H1) / 2), P(u1, w1, (2.4 + H1) / 2), P(u0, w0, 0), P(u1, w1, (2.4 + H1) / 2), P(u0, w0, H)];
          pts.forEach((p, n) => {
            const o = ((i * SEGS + k) * 6 + n) * 3;
            flagPos[o] = p[0];
            flagPos[o + 1] = p[1] - 1.2;
            flagPos[o + 2] = p[2];
          });
        }
      });
      flagAttr.needsUpdate = true;
    },
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}
