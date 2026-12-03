// Kulisse der Flipperhalle: ein haushoher Flipperautomat in einer nächtlichen Spielhalle.
//
// Das Gehäuse (life/flipperLand.ts gibt die Maße): dicke Seitenwände mit Chromleiste und Lauflichtern, innen eine Reihe
// warmer Lampen; am Kopf das Rückgehäuse mit der bemalten Scheibe (Strahlenkranz, Sterne, Schriftzug) und der Punkteanzeige
// darunter (sieben Segmente, sie zählt im Takt der Rennzeit hoch), rings um die Scheibe Glühbirnen im Lauflicht; am Fuß die
// Frontwand mit dem Verriegelungsbügel; vier Beine bis zum Hallenboden. Auf der Schürze vor den Flipperarmen die beiden
// Spielregelkarten. In der Halle: zwei weitere Riesenflipper links und rechts, eine Reihe hoher Spielautomaten hinter dem
// Kopf (Bildschirme im Vorführbetrieb), unter der Decke Reihen von Leuchten.
//
// Reine Kulisse: nichts steht auf einer Fahrbahn (die Wände liegen außerhalb des Spielfelds, die Karten prüfen
// world.clearance). Alles mit festem Zufall.
//
// Zeichenaufrufe: Gehäuse und Hallenautomaten (Toon), Bemaltes und Leuchten (unbeleuchtet, fest), Lauflichter und Anzeige
// (unbeleuchtet, Farben je Bild), Schriftzug (Textur) = 4. Dreiecke: niedrig ≈ 6 000, hoch ≈ 9 000.

import * as THREE from 'three';
import { FELD, feldY } from '../../game/tracks/flipper';
import { MeshBuilder, mixRgb, seeded, shade, textTexture, type RGB, type V3 } from '../build';
import type { Life } from '../life';
import { rgb, toonMaterial, withOutline } from '../toon';
import type { World } from '../world';
import { HALLE_Y, KASTEN } from './flipperLand';

const KORPUS = rgb(0x2a1450);
const KORPUS_D = rgb(0x1c0d38);
const CHROM = rgb(0xc9d2e2);
const CHROM_D = rgb(0x8a94a8);
const ROSA = rgb(0xff3fae);
const CYAN = rgb(0x4ff0ff);
const GELB = rgb(0xffe45c);
const ORANGE = rgb(0xff8a2a);
const WARM = rgb(0xffe2a8);
const WEISS = rgb(0xf4f2fa);
const SCHWARZ = rgb(0x120c1c);
const ROT = rgb(0xff3a4e);
const VIOLETT = rgb(0x9a5cff);
const GRUEN = rgb(0x5cff8a);

/** Unterkante des Gehäuses (darunter die Beine bis zum Hallenboden). */
const UNTEN = -22;
/** Rückgehäuse: Vorderseite (z), Tiefe, Unter- und Oberkante. */
const BOX = { z: KASTEN.z0 - KASTEN.wand, tief: 24, y0: feldY(KASTEN.z0) + KASTEN.hoch + 2, y1: feldY(KASTEN.z0) + 172, x: 128 };

/** Siebensegment: welche Segmente a…g leuchten. */
const SEGS = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f];

/** Flächen mit fester Lage, deren Farbe je Bild gesetzt wird (zwischen gedimmt und an). */
class Leuchten {
  private pos: number[] = [];
  private on: RGB[] = [];
  readonly geo = new THREE.BufferGeometry();
  private col: THREE.BufferAttribute | null = null;
  get count(): number {
    return this.on.length;
  }
  quad(a: V3, b: V3, c: V3, d: V3, on: RGB): number {
    for (const v of [a, b, c, a, c, d]) this.pos.push(v[0], v[1], v[2]);
    this.on.push(on);
    return this.on.length - 1;
  }
  finish(): void {
    this.geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    this.col = new THREE.BufferAttribute(new Float32Array(this.pos.length), 3).setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute('color', this.col);
    this.geo.computeBoundingSphere();
    for (let q = 0; q < this.on.length; q++) this.set(q, 1);
  }
  set(q: number, k: number): void {
    if (!this.col) return;
    const a = this.col.array as Float32Array;
    const c = this.on[q];
    const v: RGB = k <= 1 ? mixRgb(shade(c, 0.16), c, Math.max(0, k)) : mixRgb(c, WEISS, Math.min(1, k - 1));
    for (let j = 0; j < 6; j++) {
      a[q * 18 + j * 3] = v[0];
      a[q * 18 + j * 3 + 1] = v[1];
      a[q * 18 + j * 3 + 2] = v[2];
    }
    this.col.needsUpdate = true;
  }
}

export function buildFlipperLife(world: World): Life {
  const lo = world.detail === 0;
  const group = new THREE.Group();
  group.name = 'Flipperhalle Kulisse';
  const rnd = seeded(2929 + 7);
  const disposables: { dispose(): void }[] = [];
  const fest = new MeshBuilder();
  const bunt = new MeshBuilder();
  const licht = new Leuchten();
  const K = KASTEN;
  const W = K.wand;
  const top = (z: number): number => feldY(z) + K.hoch;

  /** Wandkörper über dem Grundriss x0…x1 × za…zb, unten UNTEN, oben top (schräg wie das Feld; ein Knick am Fuß). */
  const wand = (x0: number, x1: number, za: number, zb: number, col: RGB, cap: RGB): void => {
    const zs = [za, ...[FELD.fuss].filter((z) => z > za && z < zb), zb];
    for (let k = 0; k + 1 < zs.length; k++) {
      const a = zs[k];
      const b = zs[k + 1];
      const ya = top(a);
      const yb = top(b);
      // außen links (−x), außen rechts (+x), oben
      fest.quad([x0, UNTEN, a], [x0, UNTEN, b], [x0, yb, b], [x0, ya, a], col);
      fest.quad([x1, UNTEN, b], [x1, UNTEN, a], [x1, ya, a], [x1, yb, b], shade(col, 0.9));
      fest.quad([x0, ya, a], [x0, yb, b], [x1, yb, b], [x1, ya, a], cap);
    }
    // Stirnseiten
    fest.quad([x1, UNTEN, za], [x0, UNTEN, za], [x0, top(za), za], [x1, top(za), za], shade(col, 0.85));
    fest.quad([x0, UNTEN, zb], [x1, UNTEN, zb], [x1, top(zb), zb], [x0, top(zb), zb], shade(col, 0.85));
  };

  // --- Gehäuse ---------------------------------------------------------------------------------------------------------
  wand(K.x0 - W, K.x0, K.z0 - W, K.z1 + W, KORPUS, CHROM);
  wand(K.x1, K.x1 + W, K.z0 - W, K.z1 + W, KORPUS, CHROM);
  // Kopf- und Frontwand (zwischen den Seitenwänden)
  {
    const zk0 = K.z0 - W;
    const yk = top(K.z0);
    fest.box(0, (UNTEN + yk) / 2, K.z0 - W / 2, 2 * K.x1, yk - UNTEN, W, KORPUS_D, 0, CHROM);
    const yf = top(K.z1);
    fest.box(0, (UNTEN + yf) / 2, K.z1 + W / 2, 2 * K.x1, yf - UNTEN, W, KORPUS, 0, KORPUS_D);
    // Verriegelungsbügel (Chrom) auf der Frontwand
    fest.box(0, yf + 1.2, K.z1 + W / 2, 2 * K.x1 + 2 * W, 2.4, W * 0.7, CHROM);
    // Unterseite (man sieht sie von weit draußen)
    fest.quad([K.x0 - W, UNTEN, zk0], [K.x1 + W, UNTEN, zk0], [K.x1 + W, UNTEN, K.z1 + W], [K.x0 - W, UNTEN, K.z1 + W], KORPUS_D);
  }
  // Beine mit Stellfüßen
  for (const [x, z] of [
    [K.x0 - W / 2, K.z0 + 10],
    [K.x1 + W / 2, K.z0 + 10],
    [K.x0 - W / 2, K.z1 - 10],
    [K.x1 + W / 2, K.z1 - 10],
  ]) {
    fest.box(x, (HALLE_Y + 3 + UNTEN) / 2, z, 9, UNTEN - HALLE_Y - 3, 9, CHROM_D, 0, CHROM);
    fest.box(x, HALLE_Y + 1.5, z, 13, 3, 13, SCHWARZ);
  }

  // Seitenwände: innen warme Lampen, oben auf der Chromleiste ein Lauflicht, außen Zierstreifen
  const lauf: number[] = [];
  for (const sx of [-1, 1]) {
    const xi = sx < 0 ? K.x0 + 0.05 : K.x1 - 0.05;
    const xo = sx < 0 ? K.x0 - W - 0.06 : K.x1 + W + 0.06;
    const xc = sx < 0 ? K.x0 - W / 2 : K.x1 + W / 2;
    for (let z = K.z0 + 8; z < K.z1 - 4; z += 14) {
      const y = feldY(z) + K.hoch * 0.55;
      const r = 1.1;
      // (Scheibe in der Wand, zur Feldmitte gewandt)
      const pt = (a: number): V3 => [xi, y + Math.sin(a) * r, z + Math.cos(a) * r * -sx];
      for (let s = 0; s < 8; s += 2) {
        const A = (s * Math.PI) / 4;
        const B = ((s + 1) * Math.PI) / 4;
        const C = ((s + 2) * Math.PI) / 4;
        bunt.quad([xi, y, z], pt(A), pt(B), pt(C), WARM);
      }
    }
    for (let z = K.z0 - W + 2; z < K.z1 + W - 4; z += 7) {
      const y0 = top(z) + 0.06;
      const y1 = top(z + 4) + 0.06;
      lauf.push(licht.quad([xc - 1.2, y0, z], [xc + 1.2, y0, z], [xc + 1.2, y1, z + 4], [xc - 1.2, y1, z + 4], lauf.length % 3 === 0 ? ROSA : lauf.length % 3 === 1 ? CYAN : GELB));
    }
    // außen: zwei Neonstreifen längs der Wand
    for (const dy of [-3, -9]) {
      const p = (z: number, d: number): V3 => [xo, top(z) + dy + d, z];
      const col = dy === -3 ? ROSA : CYAN;
      // (zwei Stücke: schräg am Feld entlang, eben an der Schürze)
      for (const [za, zb] of [
        [K.z0 - W, FELD.fuss],
        [FELD.fuss, K.z1 + W],
      ]) bunt.quad(p(za, 0), p(zb, 0), p(zb, 0.8), p(za, 0.8), col);
    }
  }

  // --- Rückgehäuse mit Scheibe und Anzeige --------------------------------------------------------------------------------
  /** erstes Segment jeder Ziffer der Anzeige (je sieben: a … g) */
  const segs: number[] = [];
  {
    const zf = BOX.z;
    const zb = zf - BOX.tief;
    fest.box(0, (BOX.y0 + BOX.y1) / 2, (zf + zb) / 2, 2 * BOX.x, BOX.y1 - BOX.y0, BOX.tief, KORPUS, 0, CHROM);
    // Sockel bis auf die Kopfwand
    fest.box(0, (top(K.z0) + BOX.y0) / 2, (zf + zb) / 2, 2 * BOX.x - 8, BOX.y0 - top(K.z0) + 0.5, BOX.tief + 6, KORPUS_D);
    const zs = zf + 0.08;
    // Scheibe: dunkler Grund, Strahlenkranz aus der Mitte, Sterne
    const gx = BOX.x - 10;
    const gy0 = BOX.y0 + 34;
    const gy1 = BOX.y1 - 8;
    bunt.quad([-gx, gy0, zs], [gx, gy0, zs], [gx, gy1, zs], [-gx, gy1, zs], SCHWARZ);
    const cx = 0;
    const cy = (gy0 + gy1) / 2 - 8;
    const rays = 18;
    const zr = zs + 0.05;
    for (let k = 0; k < rays; k++) {
      const a0 = (k / rays) * Math.PI * 2;
      const a1 = ((k + 0.5) / rays) * Math.PI * 2;
      const R = 200;
      const clip = (a: number): V3 => {
        // Strahl bis zum Rand der Scheibe
        const dx = Math.cos(a);
        const dy = Math.sin(a);
        const f = Math.min(Math.abs(dx) > 1e-3 ? gx / Math.abs(dx) : R, Math.abs(dy) > 1e-3 ? (dy > 0 ? (gy1 - cy) / dy : (cy - gy0) / -dy) : R);
        return [cx + dx * f, cy + dy * f, zr];
      };
      bunt.tri([cx, cy, zr], clip(a0), clip(a1), k % 2 === 0 ? rgb(0x5a1a8a) : rgb(0x3a1470));
    }
    // großer Stern in der Mitte, kleine Sterne verstreut
    const stern = (x: number, y: number, r: number, col: RGB, z: number): void => {
      for (let s = 0; s < 5; s++) {
        const a = Math.PI / 2 + (s / 5) * Math.PI * 2;
        const tip: V3 = [x + Math.cos(a) * r, y + Math.sin(a) * r, z];
        const l: V3 = [x + Math.cos(a - 0.63) * r * 0.4, y + Math.sin(a - 0.63) * r * 0.4, z];
        const rr: V3 = [x + Math.cos(a + 0.63) * r * 0.4, y + Math.sin(a + 0.63) * r * 0.4, z];
        bunt.tri([x, y, z], l, tip, col);
        bunt.tri([x, y, z], tip, rr, col);
      }
    };
    stern(cx, cy, 34, GELB, zr + 0.05);
    stern(cx, cy, 20, ORANGE, zr + 0.1);
    for (let k = 0; k < 14; k++) {
      const x = -gx + 12 + rnd() * (2 * gx - 24);
      const y = gy0 + 10 + rnd() * (gy1 - gy0 - 20);
      if (Math.hypot(x - cx, y - cy) < 46) continue;
      stern(x, y, 4 + rnd() * 6, [CYAN, ROSA, GELB, GRUEN][k % 4], zr + 0.05);
    }
    // Glühbirnen rings um die Scheibe (Lauflicht)
    const birnen: [number, number][] = [];
    const step = 9;
    for (let x = -gx; x <= gx; x += step) birnen.push([x, gy1 + 3.5], [x, gy0 - 3.5]);
    for (let y = gy0; y <= gy1; y += step) birnen.push([-gx - 3.5, y], [gx + 3.5, y]);
    for (const [x, y] of birnen) {
      const r = 1.4;
      lauf.push(licht.quad([x - r, y - r, zs + 0.2], [x + r, y - r, zs + 0.2], [x + r, y + r, zs + 0.2], [x - r, y + r, zs + 0.2], WARM));
    }
    // Anzeige: dunkles Feld, acht Ziffern aus sieben Segmenten (orange)
    const dy0 = BOX.y0 + 6;
    const dy1 = BOX.y0 + 28;
    bunt.quad([-78, dy0, zs], [78, dy0, zs], [78, dy1, zs], [-78, dy1, zs], rgb(0x1a0a06));
    const digitW = 13;
    for (let d = 0; d < 8; d++) {
      const x0 = -72 + d * 18;
      const y0 = dy0 + 3;
      const h = dy1 - dy0 - 6;
      const w = digitW;
      const t = 1.6;
      const z = zs + 0.15;
      const seg = (ax: number, ay: number, bx: number, by: number): number => licht.quad([ax, ay, z], [bx, ay, z], [bx, by, z], [ax, by, z], ORANGE);
      const first = seg(x0 + t, y0 + h - t, x0 + w - t, y0 + h); // a
      seg(x0 + w - t, y0 + h / 2, x0 + w, y0 + h - t); // b
      seg(x0 + w - t, y0 + t, x0 + w, y0 + h / 2); // c
      seg(x0 + t, y0, x0 + w - t, y0 + t); // d
      seg(x0, y0 + t, x0 + t, y0 + h / 2); // e
      seg(x0, y0 + h / 2, x0 + t, y0 + h - t); // f
      seg(x0 + t, y0 + h / 2 - t / 2, x0 + w - t, y0 + h / 2 + t / 2); // g
      segs.push(first);
    }
  }

  // Schriftzug über der Anzeige (Textur)
  const titleTex = textTexture('FLIPPERHALLE', { w: 1024, h: 160, fg: '#ffe45c', font: '900 SIZEpx "Arial Black", "Arial Narrow", Arial, sans-serif' });
  const titleMat = new THREE.MeshBasicMaterial({ map: titleTex, transparent: true, depthWrite: false });
  const title = new THREE.Mesh(new THREE.PlaneGeometry(190, 30), titleMat);
  title.position.set(0, BOX.y1 - 30, BOX.z + 0.6);
  group.add(title);
  disposables.push(titleTex, titleMat, title.geometry);

  // --- Spielregelkarten auf der Schürze ----------------------------------------------------------------------------------
  for (const sx of [-1, 1]) {
    const cx = sx * 78;
    const cz = (FELD.fuss + FELD.schuerze) / 2;
    if (world.clearance(cx, cz) < 18) continue;
    const y = world.groundY(cx, cz) + 0.1;
    bunt.quad([cx - 26, y, cz + 11], [cx + 26, y, cz + 11], [cx + 26, y, cz - 11], [cx - 26, y, cz - 11], WEISS);
    for (let k = 0; k < 5; k++) {
      const zz = cz - 8 + k * 4;
      const len = 40 - (k % 2) * 12;
      bunt.quad([cx - 22, y + 0.02, zz + 1.2], [cx - 22 + len, y + 0.02, zz + 1.2], [cx - 22 + len, y + 0.02, zz], [cx - 22, y + 0.02, zz], k === 0 ? ROT : rgb(0x3a2a5e));
    }
  }

  // --- Die Halle --------------------------------------------------------------------------------------------------------
  // Zwei weitere Riesenflipper neben diesem (gleiche Größe), ihre Rückgehäuse leuchten.
  const nachbarn: { q: number; n: number; phase: number }[] = [];
  for (const sx of [-1, 1]) {
    const cx = sx * 430;
    const half = K.x1 + W;
    const za = K.z0 - W;
    const zb = K.z1 + W;
    const ya = top(za) + 2;
    const yb = top(zb) + 2;
    // Korpus (schräge Oberseite)
    fest.quad([cx - half, UNTEN, zb], [cx + half, UNTEN, zb], [cx + half, yb, zb], [cx - half, yb, zb], shade(KORPUS, 0.85));
    fest.quad([cx - half, ya, za], [cx - half, yb, zb], [cx + half, yb, zb], [cx + half, ya, za], rgb(0x23307a));
    fest.quad([cx - half, UNTEN, za], [cx - half, UNTEN, zb], [cx - half, yb, zb], [cx - half, ya, za], KORPUS);
    fest.quad([cx + half, UNTEN, zb], [cx + half, UNTEN, za], [cx + half, ya, za], [cx + half, yb, zb], shade(KORPUS, 0.9));
    for (const [x, z] of [
      [cx - half + 6, za + 10],
      [cx + half - 6, za + 10],
      [cx - half + 6, zb - 10],
      [cx + half - 6, zb - 10],
    ]) fest.box(x, (HALLE_Y + UNTEN) / 2, z, 9, UNTEN - HALLE_Y, 9, CHROM_D);
    fest.box(cx, (BOX.y0 + BOX.y1) / 2, za - BOX.tief / 2, 2 * BOX.x, BOX.y1 - BOX.y0, BOX.tief, KORPUS, 0, CHROM);
    // leuchtende Scheibe in Feldern (Vorführbetrieb: sie wechseln die Farbe)
    const q = licht.count;
    const cols = [ROSA, CYAN, GELB, VIOLETT, ORANGE, GRUEN];
    for (let i = 0; i < 6; i++) {
      for (let j = 0; j < 4; j++) {
        const x0 = cx - 110 + i * 37;
        const y0 = BOX.y0 + 20 + j * 34;
        licht.quad([x0, y0, za + 0.2], [x0 + 33, y0, za + 0.2], [x0 + 33, y0 + 30, za + 0.2], [x0, y0 + 30, za + 0.2], cols[(i + j * 2) % cols.length]);
      }
    }
    nachbarn.push({ q, n: licht.count - q, phase: sx });
    // Lampen auf ihrem Feld (verstreut)
    for (let k = 0; k < (lo ? 20 : 45); k++) {
      const x = cx - half + 14 + rnd() * (2 * half - 28);
      const z = za + 14 + rnd() * (zb - za - 28);
      const y = top(z) + 2.1;
      const r = 2 + rnd() * 3;
      bunt.quad([x - r, y, z + r], [x + r, y, z + r], [x + r, y, z - r], [x - r, y, z - r], [ROSA, CYAN, GELB, GRUEN, ORANGE][k % 5]);
    }
  }
  // Hohe Spielautomaten hinter dem Kopf: Gehäuse, leuchtende Bildschirme, Leuchtkasten oben
  const schirme: { q: number; phase: number }[] = [];
  for (let k = 0; k < 5; k++) {
    const cx = -360 + k * 180;
    const cz = -470 - (k % 2) * 30;
    const w = 110;
    const h = 300;
    fest.box(cx, HALLE_Y + h / 2, cz, w, h, 90, k % 2 === 0 ? rgb(0x1f2a6e) : rgb(0x3a1460), 0, SCHWARZ);
    const zf = cz + 45.2;
    const q = licht.count;
    licht.quad([cx - 40, HALLE_Y + 150, zf], [cx + 40, HALLE_Y + 150, zf], [cx + 40, HALLE_Y + 230, zf], [cx - 40, HALLE_Y + 230, zf], [CYAN, ROSA, GRUEN, GELB, VIOLETT][k]);
    licht.quad([cx - 50, HALLE_Y + 255, zf], [cx + 50, HALLE_Y + 255, zf], [cx + 50, HALLE_Y + 285, zf], [cx - 50, HALLE_Y + 285, zf], [GELB, CYAN, ROSA, ORANGE, GRUEN][k]);
    schirme.push({ q, phase: k * 1.3 });
    // Bedienpult
    fest.box(cx, HALLE_Y + 115, cz + 55, w, 14, 30, SCHWARZ);
  }
  // Leuchten unter der Hallendecke
  {
    const y = 330;
    for (let x = -600; x <= 600; x += 150) {
      for (let z = -700; z <= 700; z += 150) {
        if (lo && (x / 150 + z / 150) % 2 !== 0) continue;
        bunt.quad([x - 30, y, z - 5], [x + 30, y, z - 5], [x + 30, y, z + 5], [x - 30, y, z + 5], (x / 150 + z / 150) % 3 === 0 ? CYAN : WARM);
      }
    }
  }

  // --- Zusammensetzen ---------------------------------------------------------------------------------------------------
  const festMat = toonMaterial({ vertexColors: true });
  const festMesh = new THREE.Mesh(fest.build(), festMat);
  if (world.detail === 2) withOutline(festMesh, 0.12);
  const buntMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  const buntMesh = new THREE.Mesh(bunt.build(), buntMat);
  licht.finish();
  const lichtMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
  const lichtMesh = new THREE.Mesh(licht.geo, lichtMat);
  group.add(festMesh, buntMesh, lichtMesh);
  disposables.push(festMesh.geometry, festMat, buntMesh.geometry, buntMat, licht.geo, lichtMat);

  return {
    group,
    update(time: number, _dt: number, _cam: THREE.Vector3, _fx, raceTime = 0): void {
      // Lauflichter: Wellen laufen die Wände entlang und um die Scheibe
      for (let k = 0; k < lauf.length; k++) licht.set(lauf[k], 0.3 + 0.9 * Math.max(0, Math.sin(time * 4 - k * 0.55)));
      // Punkte: zählen im Takt der Rennzeit (vor dem Start: Vorführbetrieb mit Achten)
      const score = raceTime > 0 ? Math.floor(raceTime * 37 + Math.floor(raceTime / 150) * 25000) : -1;
      for (let d = 0; d < segs.length; d++) {
        const place = segs.length - 1 - d;
        const digit = score < 0 ? 8 : Math.floor(score / 10 ** place) % 10;
        const show = score < 0 ? Math.floor(time * 2) % 2 === 0 : score >= 10 ** place || place === 0;
        const mask = show ? SEGS[digit] : 0;
        for (let s = 0; s < 7; s++) licht.set(segs[d] + s, (mask >> s) & 1 ? 1 : 0);
      }
      // Nachbarn: Felder der Scheiben wechseln
      for (const nb of nachbarn) for (let k = 0; k < nb.n; k++) licht.set(nb.q + k, Math.floor(time * 1.5 + k * 0.7 + nb.phase) % 3 === 0 ? 1.2 : 0.35);
      for (const s of schirme) {
        licht.set(s.q, 0.6 + 0.5 * Math.sin(time * 1.7 + s.phase));
        licht.set(s.q + 1, Math.floor(time * 2 + s.phase) % 2 === 0 ? 1.1 : 0.5);
      }
    },
    dispose(): void {
      for (const d of disposables) d.dispose();
    },
  };
}
