// Kulisse des Seifenwerks: das Werksgelände einer bunten Seifensiederei an einem klaren Vormittag.
//
// Mitten im Werk steht das Siedehaus: eine lange Halle mit himbeerrotem Satteldach, zwei Kupferhauben im First, davor
// der rosa Siedeturm mit Kuppel und dem großen Seifenstück im Wappen. Auf dem Siedehof (Kachelhof beiderseits der Start-
// und Zielgeraden) stehen Kupferkessel, Rohre führen von ihren Hauben ins Siedehaus; aus den Abzügen dampft es. Hinter
// dem Siedehaus und überall im Werk ragen Schornsteine in Ziegelstreifen auf – aus ihnen steigen Seifenblasen statt
// Rauch. Im Tankhof stehen bunte Laugen- und Öltanks, eine Rohrbrücke trägt die Duftöl-Leitungen zum Siedehaus; im
// Trockenhof stehen Regale voller bunter Seifenstücke; der Seifenspender-Turm ist das Wahrzeichen. Rundum Lagerhallen
// mit Tonnen-, Sattel- und Sägezahndächern, davor Laderampen, Paletten mit Seifenkartons und Fässer. An der Packstraße
// trägt ein Förderband Seifenstücke zur Packmaschine, deren Stempel auf und ab geht. Ein Werkszaun umschließt alles;
// davor blühen Lavendelfelder (Boden: mechanics/seife.ts seifeBoden), am Horizont steht die Silhouette weiterer Werke.
//
// Reine Kulisse: nichts steht auf einer Fahrbahn (world.clearance), im Strudelbecken oder am Großen Siedekessel; alles mit
// festem Zufall. Zeichenaufrufe: Bauten (Toon) + Kontur, ferne Silhouette (Toon), Stempel (Toon, mit Detail + Kontur),
// Seifenstücke (eine Instanzgruppe: Band und Trockenregale), Blasen (eine Instanzgruppe, durchscheinend), Glanzpunkte der
// Blasen (eine Instanzgruppe, nicht auf der niedrigen Stufe) = 8 (niedrig 6: ohne Glanzpunkte, Stempel ohne Kontur).
// Dreiecke (Instanzen voll, Konturen doppelt gezählt): niedrig ≈ 18 000, mittel ≈ 35 000, hoch ≈ 43 000 – den Rahmen je
// Stufe prüft tests/unit/seife.test.ts (Werksgelände).

import * as THREE from 'three';
import { rightX, rightZ, type Track } from '../../game/track';
import { KESSEL, WANNE } from '../../game/tracks/seife';
import { MeshBuilder, mixRgb, seeded, shade, type RGB, type V3 } from '../build';
import type { Life } from '../life';
import { HOEFE, ZAUN, inStrudel } from '../mechanics/seife';
import { rgb, toonMaterial, withOutline } from '../toon';
import type { World } from '../world';

const TAU = Math.PI * 2;
const KUPFER = rgb(0xd9773a);
const KUPFER_D = rgb(0xa8552a);
const KUPFER_H = rgb(0xf4a868);
const STAHL = rgb(0x8a8ca8);
const STAHL_D = rgb(0x5e6078);
const WEISS = rgb(0xfdf8fc);
const FENSTER = rgb(0x8fd0f0);
const ZIEGEL = rgb(0xe98ca6);
const ZIEGEL_D = rgb(0xc8607e);
const CREME = rgb(0xfff2e4);
const ROSA = rgb(0xf7b2c8);
const HIMBEER = rgb(0xe2508c);
const TUERKIS = rgb(0x3fb4dc);
const KORALLE = rgb(0xff8060);
const LILA = rgb(0x9a74e0);
const MINZE = rgb(0x5ccfa6);
const ZITRONE = rgb(0xffcc4a);
const HIMMEL = rgb(0x6cb8f0);
const PFIRSICH = rgb(0xffa784);
const PINK = rgb(0xf58cbc);
const BAND = rgb(0x4a4058);
const HOLZ = rgb(0xc89a62);
const KARTON = rgb(0xd8b07a);
const REGAL_FARBE = rgb(0xb98a5a);
const SEIFEN = [0xff8fc4, 0x8fd8ff, 0xc8f08a, 0xffd36a, 0xc8a8ff, 0xffb08a];
const KISTEN = [rgb(0xff9fcc), rgb(0x9fe0c8), rgb(0xffe08a), rgb(0xb8d8ff), KARTON];
const FASS = [PINK, MINZE, ZITRONE, HIMMEL, LILA];
const WAENDE = [CREME, rgb(0xeef6ff), rgb(0xeefaf2), rgb(0xfff0f4), rgb(0xf4eeff)];
const DUNST = rgb(0xc4d4ee);
/** Die große Grundfläche bis zum Horizont liegt unter dem Werksboden (world.ts: rim − 0,2); die ferne Silhouette steht
 *  etwas tiefer, damit nichts schwebt. */
const FERN_Y = -12;

type Dach = 'giebel' | 'tonne' | 'saege';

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
  const seg = lo ? 6 : 8;
  // Offene Zylinder (ohne Böden), Deckel, Kuppel, Kugel, Scheibe – je einmal, beim Einfügen kopiert
  const zyl = new THREE.CylinderGeometry(1, 1, 1, seg, 1, true);
  const deckel = new THREE.CircleGeometry(1, seg).rotateX(-Math.PI / 2);
  const kuppel = new THREE.SphereGeometry(1, seg, 3, 0, TAU, 0, Math.PI / 2);
  const kugel = new THREE.IcosahedronGeometry(1, 0);
  const scheibe = new THREE.CircleGeometry(1, 14);
  disposables.push(zyl, deckel, kuppel, kugel, scheibe);
  /** Stehender Zylinder: Mitte x, z, Halbmesser r, von y0 bis y1; mit Deckel, wenn eine Farbe dafür angegeben ist. */
  const saeule = (b: MeshBuilder, x: number, z: number, r: number, y0: number, y1: number, c: RGB, oben?: RGB): void => {
    m4.makeScale(r, y1 - y0, r).setPosition(x, (y0 + y1) / 2, z);
    b.add(zyl, c, m4);
    if (oben) {
      m4.makeScale(r, 1, r).setPosition(x, y1, z);
      b.add(deckel, oben, m4);
    }
  };
  const haube = (b: MeshBuilder, x: number, y: number, z: number, r: number, hy: number, c: RGB): void => {
    m4.makeScale(r, hy, r).setPosition(x, y, z);
    b.add(kuppel, c, m4);
  };
  const blase = (x: number, y: number, z: number, r: number, c: RGB): void => {
    m4.makeScale(r, r, r).setPosition(x, y, z);
    bau.add(kugel, c, m4);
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
  /** Rahmen eines Baus: Mitte x, z, um rot gedreht; u längs, v quer (+v = Vorderseite). */
  const rahmen = (x: number, z: number, rot: number) => {
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    return (u: number, y: number, v: number): V3 => [x + u * c + v * s, y, z - u * s + v * c];
  };
  type Rahmen = ReturnType<typeof rahmen>;
  /** Quader ohne Boden (steht auf dem Gelände) im Rahmen T: u, v Mitte, Breite w (längs u), Tiefe d, von y0 bis y1. */
  const kasten = (b: MeshBuilder, T: Rahmen, u: number, v: number, w: number, d: number, y0: number, y1: number, c: RGB, oben: RGB | null): void => {
    const a = u - w / 2;
    const e = u + w / 2;
    const n = v - d / 2;
    const f = v + d / 2;
    b.quad(T(a, y0, f), T(e, y0, f), T(e, y1, f), T(a, y1, f), c);
    b.quad(T(e, y0, n), T(a, y0, n), T(a, y1, n), T(e, y1, n), shade(c, 0.95));
    b.quad(T(e, y0, f), T(e, y0, n), T(e, y1, n), T(e, y1, f), shade(c, 0.9));
    b.quad(T(a, y0, n), T(a, y0, f), T(a, y1, f), T(a, y1, n), shade(c, 0.9));
    if (oben) b.quad(T(a, y1, f), T(e, y1, f), T(e, y1, n), T(a, y1, n), oben);
  };
  /** Fläche auf einer Wand v = const (Fenster, Tor, Band), sichtbar nach außen. */
  const tafel = (T: Rahmen, u0: number, u1: number, y0: number, y1: number, v: number, c: RGB): void => {
    if (v > 0) bau.quad(T(u0, y0, v), T(u1, y0, v), T(u1, y1, v), T(u0, y1, v), c);
    else bau.quad(T(u1, y0, v), T(u0, y0, v), T(u0, y1, v), T(u1, y1, v), c);
  };
  /** Fläche auf einer Stirnwand u = const, sichtbar nach außen. */
  const tafelU = (T: Rahmen, u: number, v0: number, v1: number, y0: number, y1: number, c: RGB): void => {
    if (u > 0) bau.quad(T(u, y0, v1), T(u, y0, v0), T(u, y1, v0), T(u, y1, v1), c);
    else bau.quad(T(u, y0, v0), T(u, y0, v1), T(u, y1, v1), T(u, y1, v0), c);
  };
  /** Satteldach im Rahmen T, First längs u in der Höhe yh + hr; die Dachfläche geht durch die Wandoberkante und steht
   *  um ue über, die Giebel in Wandfarbe. */
  const giebel = (b: MeshBuilder, T: Rahmen, w: number, d: number, yh: number, hr: number, ue: number, dach: RGB, wand: RGB): void => {
    const yr = yh + hr;
    const D = d / 2 + ue;
    const W = w / 2 + ue;
    const ye = yr - (D / (d / 2)) * hr;
    b.quad(T(-W, ye, D), T(W, ye, D), T(W, yr, 0), T(-W, yr, 0), dach);
    b.quad(T(W, ye, -D), T(-W, ye, -D), T(-W, yr, 0), T(W, yr, 0), shade(dach, 0.9));
    b.tri(T(w / 2, yh, d / 2), T(w / 2, yh, -d / 2), T(w / 2, yr, 0), shade(wand, 0.9));
    b.tri(T(-w / 2, yh, -d / 2), T(-w / 2, yh, d / 2), T(-w / 2, yr, 0), shade(wand, 0.9));
  };
  /** Wo Dampf aufsteigt (Abzüge der Kupferkessel) und wo Seifenblasen aufsteigen (Schornsteine, Hauben, Spender). */
  const dampf: { x: number; y: number; z: number; rate: number; size: number; acc: number }[] = [];
  const blasQuellen: { x: number; y: number; z: number }[] = [];

  // --- Hallen ---------------------------------------------------------------------------------------------------------
  /**
   * Halle mit Dach (Satteldach, Tonnendach oder Sägezahn), Fensterband, farbigem Band unter der Traufe und Toren an der
   * Vorderseite (+v); rampe: Laderampe mit Paletten davor. Gibt die Bodenhöhe zurück.
   */
  const halle = (x: number, z: number, w: number, d: number, h: number, rot: number, wand: RGB, dach: RGB, art: Dach, rampe = false): number => {
    const y = ground(x, z) - 0.4;
    const T = rahmen(x, z, rot);
    const yh = y + h;
    kasten(bau, T, 0, 0, w, d, y, yh, wand, art === 'saege' ? shade(wand, 0.92) : null);
    // Band unter der Traufe in Dachfarbe, Fensterband an den Längsseiten
    const off = 0.06;
    for (const v of [d / 2 + off, -d / 2 - off]) {
      tafel(T, -w / 2, w / 2, yh - 1.1, yh, v, shade(dach, 0.92));
      if (!lo) tafel(T, -w / 2 + 2, w / 2 - 2, y + h * 0.5, y + h * 0.5 + 1.8, v, FENSTER);
    }
    for (const u of [w / 2 + off, -w / 2 - off]) tafelU(T, u, -d / 2, d / 2, yh - 1.1, yh, shade(dach, 0.85));
    // Tore mit weißem Streifen und Vordach
    const tw = Math.min(8, w * 0.2);
    const tg = Math.min(6, h * 0.62);
    const tore = w > 44 ? [-w / 4, w / 4] : [0];
    for (const u of tore) {
      tafel(T, u - tw / 2, u + tw / 2, y + 0.4, y + tg, d / 2 + off * 2, shade(dach, 0.78));
      if (!lo) tafel(T, u - tw / 2, u + tw / 2, y + tg * 0.62, y + tg * 0.72, d / 2 + off * 3, WEISS);
      const [vx, , vz] = T(u, 0, d / 2 + 1.2);
      bau.box(vx, y + tg + 0.5, vz, tw + 1.6, 0.3, 2.4, dach, rot);
    }
    if (art === 'giebel') {
      giebel(bau, T, w, d, yh, d * 0.28, 0.8, dach, wand);
    } else if (art === 'tonne') {
      // Tonnendach: Bogen über die Breite, an den Stirnseiten 0,8 m überstehend
      const n = lo ? 4 : 6;
      const rise = d * 0.27;
      const W = w / 2 + 0.8;
      const P = (k: number): [number, number] => [(d / 2) * Math.cos((Math.PI * k) / n), yh + rise * Math.sin((Math.PI * k) / n)];
      for (let k = 0; k < n; k++) {
        const [va, ya] = P(k);
        const [vb, yb] = P(k + 1);
        bau.quad(T(-W, ya, va), T(W, ya, va), T(W, yb, vb), T(-W, yb, vb), k % 2 === 0 ? dach : shade(dach, 0.93));
        bau.tri(T(w / 2, yh, 0), T(w / 2, yb, vb), T(w / 2, ya, va), shade(wand, 0.9));
        bau.tri(T(-w / 2, yh, 0), T(-w / 2, ya, va), T(-w / 2, yb, vb), shade(wand, 0.9));
      }
    } else {
      // Sägezahndach: Zähne quer zur langen Seite, die steile Seite verglast
      const n = Math.max(2, Math.round(w / 9));
      for (let i = 0; i < n; i++) {
        const u0 = -w / 2 + (i * w) / n;
        const u1 = u0 + w / n;
        const yt = yh + 3.4;
        bau.quad(T(u0, yh, -d / 2), T(u0, yh, d / 2), T(u1, yt, d / 2), T(u1, yt, -d / 2), i % 2 === 0 ? dach : shade(dach, 0.93));
        bau.quad(T(u1, yt, -d / 2), T(u1, yt, d / 2), T(u1, yh, d / 2), T(u1, yh, -d / 2), FENSTER);
        bau.tri(T(u0, yh, -d / 2), T(u1, yt, -d / 2), T(u1, yh, -d / 2), shade(wand, 0.9));
        bau.tri(T(u0, yh, d / 2), T(u1, yh, d / 2), T(u1, yt, d / 2), shade(wand, 0.9));
      }
    }
    if (rampe) {
      // Laderampe vor den Toren, davor Paletten mit Seifenkartons
      const [rx, , rz] = T(0, 0, d / 2 + 1.6);
      bau.box(rx, y + 0.6, rz, w * 0.8, 1.2, 3.2, rgb(0xd8d0e0), rot, rgb(0xc8c0d4));
      const n = lo ? 2 : 4;
      for (let k = 0; k < n; k++) {
        const u = -w * 0.35 + (k / Math.max(1, n - 1)) * w * 0.7 + (rnd() - 0.5) * 2;
        const [px, , pz] = T(u, 0, d / 2 + 6 + rnd() * 3);
        if (!frei(px, pz, 1.2)) continue;
        palette(px, pz, rot + (rnd() - 0.5) * 0.3, KISTEN[k % KISTEN.length]);
      }
    }
    return y;
  };
  /** Palette mit einem Stapel Kartons darauf. */
  const palette = (x: number, z: number, rot: number, c: RGB): void => {
    const y = ground(x, z) - 0.2;
    const hk = 1.0 + Math.floor(rnd() * 2) * 0.8;
    bau.box(x, y + 0.15, z, 1.5, 0.3, 1.25, HOLZ, rot);
    bau.box(x, y + 0.3 + hk / 2, z, 1.4, hk, 1.15, c, rot, shade(c, 1.08));
  };
  /** Gruppe Fässer (je ein offener Zylinder mit Deckel). */
  const faesser = (x: number, z: number, n: number): void => {
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU + rnd() * 0.4;
      const rr = k === 0 ? 0 : 1.35;
      const fx = x + Math.cos(a) * rr * (k % 2 === 0 ? 1 : 1.8);
      const fz = z + Math.sin(a) * rr * (k % 2 === 0 ? 1 : 1.8);
      if (!frei(fx, fz, 0.7)) continue;
      const y = ground(fx, fz) - 0.2;
      const c = FASS[Math.floor(rnd() * FASS.length)];
      saeule(bau, fx, fz, 0.62, y, y + 1.35, c, shade(c, 0.85));
    }
  };

  // --- Kupferkessel (Siedehof) --------------------------------------------------------------------------------------
  /** Kupferkessel mit Haube, Abzug und Feuerung; gibt die Höhe der Haube zurück. */
  const kessel = (x: number, z: number, s: number, front: number): number => {
    const y = ground(x, z) - 0.3;
    const r = 4.2 * s;
    const h = 5.6 * s;
    saeule(bau, x, z, r, y, y + h, KUPFER);
    saeule(bau, x, z, r + 0.2, y + h * 0.32, y + h * 0.32 + 0.5, KUPFER_D);
    saeule(bau, x, z, r + 0.25, y + h - 0.45, y + h, KUPFER_H);
    haube(bau, x, y + h, z, r, r * 0.55, KUPFER_H);
    const top = y + h + r * 0.55 + 5 * s;
    saeule(bau, x, z, 0.55 * s, y + h, top, STAHL);
    saeule(bau, x, z, 0.8 * s, top - 0.6, top, STAHL_D);
    // Feuerung: dunkle Klappe zur Fahrbahn hin
    bau.box(x, y + 1.1, z + front * r * 0.98, 1.8 * s, 1.4 * s, 0.3, STAHL_D);
    if (!lo) {
      bau.box(x + r + 0.25, y + h / 2, z, 0.14, h, 0.9, STAHL_D);
      bau.box(x, y + h + 0.1, z, 2 * r + 1.2, 0.2, 1.1, STAHL, 0, STAHL_D);
    }
    dampf.push({ x, y: top + 0.3, z, rate: lo ? 0.8 : 1.6, size: 1.5 * s, acc: rnd() });
    return y + h + r * 0.3;
  };

  // --- Schornsteine: Ziegelstreifen, oben weißer Kranz; aus ihnen steigen Seifenblasen ---------------------------------
  const schornstein = (x: number, z: number, h: number): void => {
    if (!frei(x, z, 3)) return;
    const y = ground(x, z) - 0.4;
    const n = lo ? 2 : 4;
    for (let i = 0; i < n; i++) {
      const y0 = y + (i * h) / n;
      saeule(bau, x, z, 2.4 - (i * 0.5) / n, y0, y0 + h / n, i % 2 === 0 ? ZIEGEL : WEISS);
    }
    saeule(bau, x, z, 2.15, y + h, y + h + 1.4, ZIEGEL_D);
    blasQuellen.push({ x, y: y + h + 1.6, z });
  };

  // --- Siedehaus mit Siedeturm ----------------------------------------------------------------------------------------
  {
    const sx = -120;
    const sz = 98;
    const w = 96;
    const d = 32;
    const h = 13;
    const y = halle(sx, sz, w, d, h, 0, CREME, HIMBEER, 'giebel');
    const T = rahmen(sx, sz, 0);
    // Ziegelsockel ringsum, Bogenfenster in zwei Reihen (vorn und, mit Detail, hinten)
    for (const v of [d / 2 + 0.07, -d / 2 - 0.07]) tafel(T, -w / 2, w / 2, y, y + 2.2, v, ZIEGEL);
    for (const u of [w / 2 + 0.07, -w / 2 - 0.07]) tafelU(T, u, -d / 2, d / 2, y, y + 2.2, ZIEGEL_D);
    for (const v of lo ? [d / 2 + 0.08] : [d / 2 + 0.08, -d / 2 - 0.08]) {
      for (let u = -42; u <= 42; u += 10.5) {
        if (Math.abs(u) < 11) continue;
        for (const [y0, y1] of [[3.4, 6.6], [8.2, 10.4]]) {
          tafel(T, u - 1.6, u + 1.6, y + y0, y + y1, v, FENSTER);
          const sg = v > 0 ? 1 : -1;
          if (sg > 0) bau.tri(T(u - 1.6, y + y1, v), T(u + 1.6, y + y1, v), T(u, y + y1 + 1.2, v), FENSTER);
          else bau.tri(T(u + 1.6, y + y1, v), T(u - 1.6, y + y1, v), T(u, y + y1 + 1.2, v), FENSTER);
        }
      }
    }
    // Zwei Kupferhauben im First, aus ihren Abzügen steigen Blasen
    const yr = y + h + d * 0.28;
    for (const u of [-30, 30]) {
      haube(bau, sx + u, yr - 1.2, sz, 6, 3.8, KUPFER);
      saeule(bau, sx + u, sz, 6.15, yr - 1.6, yr - 0.9, KUPFER_D);
      saeule(bau, sx + u, sz, 0.8, yr + 2, yr + 7.5, KUPFER_H);
      saeule(bau, sx + u, sz, 1.1, yr + 7.5, yr + 8.3, KUPFER_D);
      blasQuellen.push({ x: sx + u, y: yr + 8.6, z: sz });
    }
    // Siedeturm vor der Mitte: rosa, weißes Gesims, Kupferkuppel mit Spitze; vorn das Wappen mit dem Seifenstück
    const tz = sz + d / 2 - 1;
    const tw = 16;
    const td = 14;
    const th = 26;
    const TT = rahmen(sx, tz, 0);
    kasten(bau, TT, 0, 0, tw, td, y, y + th, ROSA, null);
    bau.box(sx, y + th + 0.5, tz, tw + 1.4, 1, td + 1.4, WEISS);
    haube(bau, sx, y + th + 1, tz, 7.2, 6.5, KUPFER);
    saeule(bau, sx, tz, 0.35, y + th + 7, y + th + 12, KUPFER_D);
    blase(sx, y + th + 12.6, tz, 0.9, WEISS);
    tafel(TT, -3.2, 3.2, y + 0.4, y + 8, td / 2 + 0.06, shade(HIMBEER, 0.8));
    bau.tri(TT(-3.2, y + 8, td / 2 + 0.06), TT(3.2, y + 8, td / 2 + 0.06), TT(0, y + 10.2, td / 2 + 0.06), shade(HIMBEER, 0.8));
    for (const u of [-5.4, 5.4]) tafel(TT, u - 1, u + 1, y + 11, y + 15.5, td / 2 + 0.06, FENSTER);
    const wy = y + 19.5;
    const wz = tz + td / 2 + 0.1;
    m4.makeScale(5.4, 5.4, 1).setPosition(sx, wy, wz);
    bau.add(scheibe, WEISS, m4);
    m4.makeScale(4.6, 4.6, 1).setPosition(sx, wy, wz + 0.05);
    bau.add(scheibe, rgb(0xbfe8fa), m4);
    bau.box(sx, wy - 0.3, wz + 0.6, 6.2, 2.8, 1.1, PINK, 0, rgb(0xffc4e0));
    bau.box(sx, wy - 0.3, wz + 1.2, 4.4, 1.6, 0.3, rgb(0xffc4e0));
    blase(sx + 2.9, wy + 2.2, wz + 1.2, 0.9, WEISS);
    blase(sx + 4.0, wy + 3.6, wz + 1.4, 0.6, rgb(0xd8f0ff));
    blase(sx - 3.4, wy + 2.4, wz + 1.2, 0.7, WEISS);
    // Schornsteine hinter dem Siedehaus
    schornstein(sx - 42, sz - d / 2 - 6, 36);
    schornstein(sx + 42, sz - d / 2 - 6, 40);

    // Kupferkessel vor dem Siedehaus (Rohr von der Haube in die Wand) und gegenüber an der Geraden
    for (let x = -180; x <= -60; x += 24) {
      const s = 0.95 + rnd() * 0.25;
      const z = 151 + rnd() * 3;
      if (!frei(x, z, 5 * s)) continue;
      const ky = kessel(x, z, s, 1);
      const wall = Math.abs(x - sx) < tw / 2 + 1 ? tz + td / 2 : sz + d / 2;
      rohr(x, z - 4.2 * s, x, wall, ky + 1.2, 0.45, KUPFER_D);
    }
    let last: [number, number] | null = null;
    for (let x = -170; x <= -45; x += 25) {
      const s = 0.9 + rnd() * 0.25;
      const z = 207 + rnd() * 3;
      if (!frei(x, z, 5 * s)) {
        last = null;
        continue;
      }
      const ky = kessel(x, z, s, -1);
      // Sammelleitung von Kessel zu Kessel
      if (last) rohr(last[0], z + 0.5, x, z + 0.5, ky + 2.2, 0.35, KUPFER_D);
      last = [x, ky];
    }
  }

  // --- Hallen rund um das Werk (feste Lagen; nur, wo Platz ist) -----------------------------------------------------
  const hallen: [number, number, number, number, number, number, RGB, Dach, boolean][] = [
    // Lagerhallen im Norden des Inneren
    [-180, -205, 56, 26, 10, 0, HIMBEER, 'tonne', true],
    [-95, -205, 60, 26, 11, 0, TUERKIS, 'saege', true],
    // Halle am Tankhof, Laugenküche am Bad
    [-62, -20, 46, 28, 10, 0, KORALLE, 'saege', false],
    [-178, 48, 36, 22, 9, 0, LILA, 'giebel', false],
    // Versandhallen im Süden (Tore zur Strecke)
    [-205, 246, 52, 26, 10, Math.PI, LILA, 'tonne', true],
    [-130, 246, 60, 28, 11, Math.PI, TUERKIS, 'giebel', true],
    [-55, 246, 56, 26, 10, Math.PI, PINK, 'saege', true],
    [20, 242, 40, 24, 9, Math.PI, ZITRONE, 'tonne', false],
    // Norden, hinter der Schwamm-Kette
    [-215, -330, 56, 26, 10, 0, ZITRONE, 'saege', true],
    [-140, -332, 60, 28, 11, 0, PINK, 'tonne', true],
    [-65, -330, 52, 26, 10, 0, TUERKIS, 'giebel', true],
    [5, -330, 44, 24, 9, 0, LILA, 'tonne', false],
    // Osten, hinter der Rohrbrücke
    [110, 75, 50, 30, 12, -Math.PI / 2, KORALLE, 'giebel', true],
    [105, -150, 44, 28, 10, -Math.PI / 2, TUERKIS, 'tonne', false],
    // Westen, hinter der Seifenbahn
    [-368, -215, 50, 28, 10, Math.PI / 2, KORALLE, 'giebel', true],
    [-365, -120, 56, 30, 11, Math.PI / 2, LILA, 'saege', false],
    [-368, 200, 44, 26, 10, Math.PI / 2, MINZE, 'tonne', true],
    // Formenhalle mitten im Werk, Hallen im Nordosten und Südosten
    [-120, 0, 40, 24, 9, 0, ZITRONE, 'giebel', true],
    [100, -262, 50, 28, 10, -Math.PI / 2, PINK, 'tonne', true],
    [105, 150, 40, 26, 10, -Math.PI / 2, LILA, 'saege', false],
  ];
  hallen.forEach(([x, z, w, d, h, rot, dach, art, rampe], k) => {
    if (lo && rampe === false && k > 6) return;
    if (!frei(x, z, Math.hypot(w, d) / 2)) return;
    halle(x, z, w, d, h, rot, WAENDE[k % WAENDE.length], dach, art, rampe && !lo);
  });
  for (const [x, z, h] of [
    [-34, -40, 28],
    [-100, -352, 36],
    [40, -346, 30],
    [135, -100, 32],
    [-350, 60, 34],
    [60, 252, 30],
  ]) {
    if (lo && h < 31) continue;
    schornstein(x, z, h);
  }

  // --- Kontorhaus im Südosten: Büros mit Fensterreihen, auf dem Dach ein großes Seifenstück mit Blasen ---------------
  {
    const x = 95;
    const z = 215;
    if (frei(x, z, 26)) {
      const y = ground(x, z) - 0.4;
      // Vorderseite (+v) nach Norden zur Strecke
      const T = rahmen(x, z, Math.PI);
      const w = 44;
      const d = 20;
      const h = 16;
      kasten(bau, T, 0, 0, w, d, y, y + h, rgb(0xe6f6ff), rgb(0xc8b8e8));
      tafel(T, -w / 2, w / 2, y, y + 2.2, d / 2 + 0.06, TUERKIS);
      for (let r = 0; r < (lo ? 2 : 3); r++) {
        for (let u = -18; u <= 18; u += 6) {
          if (r === 0 && Math.abs(u) < 3) continue;
          tafel(T, u - 1.8, u + 1.8, y + 3.4 + r * 4.2, y + 5.8 + r * 4.2, d / 2 + 0.06, FENSTER);
        }
      }
      tafel(T, -2.6, 2.6, y + 0.3, y + 4.4, d / 2 + 0.1, shade(TUERKIS, 0.75));
      const [vx, , vz] = T(0, 0, d / 2 + 1.4);
      bau.box(vx, y + 4.8, vz, 8, 0.4, 2.8, TUERKIS);
      // Dachschild: Seifenstück auf zwei Stützen, schräg zur Strecke geneigt
      for (const u of [-6, 6]) {
        const [px, , pz] = T(u, 0, 0);
        bau.box(px, y + h + 2, pz, 0.5, 4, 0.5, STAHL_D);
      }
      const [sx, , sz] = T(0, 0, 0.6);
      bau.box(sx, y + h + 6.4, sz, 18, 5.6, 2.4, PINK, 0, rgb(0xffc4e0));
      bau.box(sx, y + h + 6.4, sz - 1.3, 13, 3.4, 0.4, rgb(0xffc4e0));
      blase(sx + 8.6, y + h + 10.6, sz - 1, 1.4, WEISS);
      blase(sx + 10.4, y + h + 12.6, sz - 1, 0.9, rgb(0xd8f0ff));
      blase(sx - 9.4, y + h + 9.8, sz - 1, 1.1, WEISS);
    }
  }

  // --- Tankhof: bunte Tanks mit weißen Bändern und Kuppeln, Stege zwischen den Tanks ---------------------------------
  const tank = (x: number, z: number, r: number, h: number, c: RGB): number => {
    const y = ground(x, z) - 0.3;
    saeule(bau, x, z, r, y, y + h, c);
    saeule(bau, x, z, r + 0.12, y + h * 0.22, y + h * 0.22 + 0.8, WEISS);
    if (!lo) saeule(bau, x, z, r + 0.12, y + h * 0.78, y + h * 0.78 + 0.8, WEISS);
    haube(bau, x, y + h, z, r, r * 0.42, shade(c, 1.12));
    bau.box(x + r + 0.15, y + h / 2, z, 0.25, h, 0.9, STAHL_D);
    return y + h;
  };
  {
    const tanks: [number, number, number, number][] = [
      [-84, -134, 7, 20],
      [-62, -136, 6, 25],
      [-40, -131, 7, 18],
      [-84, -106, 6, 16],
      [-61, -104, 8, 23],
      [-38, -101, 6, 27],
      [-82, -76, 5, 13],
      [-58, -74, 5, 15],
    ];
    const oben: [number, number, number][] = [];
    tanks.forEach(([x, z, r, h], k) => {
      if (lo && k >= 6) return;
      if (!frei(x, z, r)) return;
      oben.push([x, z, tank(x, z, r, h, [MINZE, LILA, PFIRSICH, HIMMEL, PINK, ZITRONE][k % 6])]);
    });
    if (!lo) {
      for (let i = 1; i < oben.length; i++) {
        const a = oben[i - 1];
        const b = oben[i];
        if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 30) continue;
        rohr(a[0], a[1], b[0], b[1], Math.min(a[2], b[2]) - 1.5, 0.4, i % 2 === 0 ? STAHL : rgb(0xffd36a));
      }
    }
    // Tanks im Osten und Westen
    for (const [x, z, r, h, k] of [
      [100, -50, 10, 16, 4],
      [100, -18, 9, 21, 0],
      [100, 14, 10, 15, 1],
      [-362, -38, 8, 18, 5],
      [-362, -8, 7, 22, 3],
    ]) {
      if (frei(x, z, r)) tank(x, z, r, h, [MINZE, LILA, PFIRSICH, HIMMEL, PINK, ZITRONE][k]);
    }
  }

  // --- Rohrbrücken: Tankhof → Siedehaus, Duftöl-Leitungen außen an der Schaumgasse ------------------------------------
  const rohrbruecke = (pts: [number, number][], hy: number, farben: RGB[]): void => {
    const st: [number, number][] = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i];
      const [bx, bz] = pts[i + 1];
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 17));
      for (let k = 0; k < n; k++) st.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
    }
    st.push(pts[pts.length - 1]);
    const yb = ground(pts[0][0], pts[0][1]) - 0.3;
    const quer = (i: number): [number, number, number] => {
      const [px, pz] = st[Math.max(0, i - 1)];
      const [nx, nz] = st[Math.min(st.length - 1, i + 1)];
      const l = Math.hypot(nx - px, nz - pz) || 1;
      return [-(nz - pz) / l, (nx - px) / l, -Math.atan2(nz - pz, nx - px)];
    };
    for (let i = 0; i < st.length; i++) {
      const [x, z] = st[i];
      if (!frei(x, z, 2)) continue;
      const [ox, oz, rot] = quer(i);
      const y = ground(x, z) - 0.3;
      for (const sg of [-1.5, 1.5]) bau.box(x + ox * sg, (y + yb + hy) / 2, z + oz * sg, 0.35, yb + hy - y, 0.35, STAHL_D, rot);
      bau.box(x, yb + hy - 0.15, z, 0.5, 0.3, 3.8, STAHL, rot);
    }
    // Die Rohre: je gerades Stück ein Zylinder über alle Stützen hinweg
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i];
      const [bx, bz] = pts[i + 1];
      const l = Math.hypot(bx - ax, bz - az) || 1;
      const ox = -(bz - az) / l;
      const oz = (bx - ax) / l;
      farben.forEach((c, j) => {
        const o = (j - (farben.length - 1) / 2) * 0.95;
        rohr(ax + ox * o, az + oz * o, bx + ox * o, bz + oz * o, yb + hy + 0.35 + (j % 2) * 0.15, 0.32, c);
      });
    }
  };
  rohrbruecke([[-28, -64], [-28, 96], [-71, 96]], 8, lo ? [PINK, MINZE] : [PINK, MINZE, ZITRONE]);
  rohrbruecke([[62, -110], [64, 0], [62, 110]], 7, lo ? [PINK, MINZE] : [PINK, MINZE, ZITRONE]);

  // --- Seifenspender-Turm: das Wahrzeichen ----------------------------------------------------------------------------
  {
    const x = -150;
    const z = -128;
    if (frei(x, z, 9)) {
      const y = ground(x, z) - 0.3;
      for (const [ox, oz] of [[-5, -5], [5, -5], [5, 5], [-5, 5]]) bau.box(x + ox, y + 8, z + oz, 0.9, 16, 0.9, STAHL_D);
      if (!lo) {
        bau.box(x, y + 7, z - 5, 10, 0.4, 0.4, STAHL);
        bau.box(x, y + 7, z + 5, 10, 0.4, 0.4, STAHL);
        bau.box(x - 5, y + 7, z, 0.4, 0.4, 10, STAHL);
        bau.box(x + 5, y + 7, z, 0.4, 0.4, 10, STAHL);
      }
      saeule(bau, x, z, 8, y + 16, y + 17, STAHL, STAHL_D);
      // Flasche: rosa, weißes Etikett, Schulter, Hals und mintgrüner Pumpkopf mit Tülle
      saeule(bau, x, z, 7, y + 17, y + 33, PINK);
      saeule(bau, x, z, 7.12, y + 21, y + 28, WEISS);
      saeule(bau, x, z, 7.2, y + 23.5, y + 25.5, rgb(0x9fdcff));
      haube(bau, x, y + 33, z, 7, 3.4, PINK);
      saeule(bau, x, z, 2.2, y + 35.8, y + 39, MINZE);
      bau.box(x, y + 40, z, 4.2, 2.2, 4.2, MINZE, 0, rgb(0x8fe8c8));
      bau.box(x, y + 40.4, z + 4.2, 1.4, 1.2, 5, MINZE);
      bau.box(x, y + 39.4, z + 6.3, 1.0, 1.4, 1.0, shade(MINZE, 0.85));
      const ty = y + 37.6;
      m4.makeScale(0.7, 1.1, 0.7).setPosition(x, ty, z + 6.3);
      bau.add(kugel, rgb(0xffc4e0), m4);
      blase(x + 1.6, y + 42.6, z + 5, 0.9, WEISS);
      blase(x - 1.2, y + 44, z + 6.4, 0.6, rgb(0xd8f0ff));
      blasQuellen.push({ x, y: y + 41.5, z: z + 6.3 });
    }
  }

  // --- Trockenhof: Regale voller bunter Seifenstücke (Stücke als Instanzen, siehe unten) --------------------------
  const regalStuecke: THREE.Matrix4[] = [];
  {
    const hof = HOEFE.find((h) => h.art === 'trocken')!;
    const reihen = lo ? 2 : hi ? 3 : 2;
    const proReihe = lo ? 2 : 4;
    const boeden = lo ? 2 : 3;
    const L = 13;
    for (let r = 0; r < reihen; r++) {
      const x = hof.x0 + 12 + r * 18;
      for (let k = 0; k < proReihe; k++) {
        const z = hof.z0 + 12 + k * 22;
        if (!frei(x, z, L / 2)) continue;
        const y = ground(x, z) - 0.2;
        const H = 1.3 * boeden + 0.6;
        for (const s of [-1, 1]) bau.box(x, y + H / 2, z + (s * L) / 2, 1.8, H, 0.3, REGAL_FARBE);
        for (let b = 0; b < boeden; b++) bau.box(x, y + 0.5 + b * 1.3, z, 1.7, 0.14, L, shade(REGAL_FARBE, 0.9));
        bau.box(x, y + H + 0.1, z, 2.4, 0.18, L + 0.8, [HIMBEER, TUERKIS, ZITRONE][(r + k) % 3]);
        for (let b = 0; b < boeden; b++) {
          for (let i = 0; i < 9; i++) {
            const m = new THREE.Matrix4().makeRotationY(Math.PI / 2 + (rnd() - 0.5) * 0.2);
            m.setPosition(x, y + 0.5 + b * 1.3 + 0.26, z - L / 2 + 0.9 + i * 1.4);
            regalStuecke.push(m);
          }
        }
      }
    }
  }

  // --- Paletten und Fässer im Werk --------------------------------------------------------------------------------
  for (const [x, z, n] of [
    [-120, 40, 6],
    [-96, 58, 5],
    [-140, 64, 4],
    [-190, 85, 5],
    [-110, -150, 5],
    [-30, -165, 4],
    [-10, 130, 5],
    [85, -95, 6],
    [-345, -170, 5],
    [-300, 220, 4],
  ]) {
    if (lo && n < 5) continue;
    faesser(x, z, n);
  }
  if (!lo) {
    for (const [x, z, rot] of [
      [-100, 30, 0.2],
      [-104, 33, 0.1],
      [-160, -150, 0],
      [-157, -146, 0.3],
      [-14, 116, -0.2],
      [-12, 120, 0.4],
      [-200, 72, 0.1],
    ]) {
      if (frei(x, z, 1.2)) palette(x, z, rot, KISTEN[Math.floor(rnd() * KISTEN.length)]);
    }
  }

  // --- Werkszaun: weiße Mauer mit rosa Abdeckung, lila Pfeiler --------------------------------------------------------
  {
    const ecken: [number, number][] = [
      [ZAUN.x0, ZAUN.z0],
      [ZAUN.x1, ZAUN.z0],
      [ZAUN.x1, ZAUN.z1],
      [ZAUN.x0, ZAUN.z1],
      [ZAUN.x0, ZAUN.z0],
    ];
    const L = lo ? 60 : 40;
    for (let i = 0; i < 4; i++) {
      const [ax, az] = ecken[i];
      const [bx, bz] = ecken[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      const n = Math.ceil(len / L);
      const rot = -Math.atan2(bz - az, bx - ax);
      for (let k = 0; k < n; k++) {
        const x = ax + ((bx - ax) * (k + 0.5)) / n;
        const z = az + ((bz - az) * (k + 0.5)) / n;
        const y = ground(x, z) - 0.3;
        bau.box(x, y + 1.4, z, len / n + 0.05, 2.8, 0.6, k % 2 === 0 ? WEISS : rgb(0xffe6f0), rot, ROSA);
        if (!lo) {
          const px = ax + ((bx - ax) * k) / n;
          const pz = az + ((bz - az) * k) / n;
          bau.box(px, ground(px, pz) + 1.6, pz, 1.2, 3.8, 1.2, LILA, rot, WEISS);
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
      bau.box(ox, gy + 0.6 + Math.floor(k / 6) * 1.2, oz, 1.2, 1.2, 1.2, k % 2 === 0 ? KARTON : shade(KARTON, 0.85), 0.1 * k);
    }
  }
  // Seifenstücke (Instanzen): zuerst die auf dem Band – alle 2,2 m eins, fahren mit 1,6 m/s –, dahinter die in den
  // Trockenregalen (stehen still).
  const STK = weg.length > 1 ? Math.min(lo ? 14 : 30, Math.floor(bandLen / 2.2)) : 0;
  const NS = STK + regalStuecke.length;
  const stueckGeo = new THREE.BoxGeometry(0.9, 0.38, 0.6);
  const stueckMat = toonMaterial({ color: 0xffffff });
  const stuecke = new THREE.InstancedMesh(stueckGeo, stueckMat, Math.max(1, NS));
  stuecke.count = NS;
  stuecke.frustumCulled = false;
  const farbe = new THREE.Color();
  for (let i = 0; i < NS; i++) stuecke.setColorAt(i, farbe.setHex(SEIFEN[(i * 7 + (i >> 2)) % SEIFEN.length]));
  regalStuecke.forEach((m, i) => stuecke.setMatrixAt(STK + i, m));
  stuecke.instanceMatrix.needsUpdate = true;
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

  // --- Ferne Silhouette: weitere Werke am Horizont (eigenes Netz ohne Kontur, im Dunst) -----------------------------
  // Je Werk ein gepflasterter Hof (flacher Sockel über der großen Grundfläche – so steht es sichtbar auf dem Boden), darauf
  // eine Halle, oft ein Schornstein in Ziegelstreifen und ein Tank.
  const fern = new MeshBuilder();
  {
    const cx = world.center.x;
    const cz = world.center.z;
    const nf = lo ? 22 : hi ? 40 : 32;
    const daecher = [HIMBEER, TUERKIS, LILA, KORALLE, MINZE, ZITRONE, PINK].map((c) => mixRgb(c, DUNST, 0.18));
    const waende = WAENDE.map((c) => mixRgb(c, DUNST, 0.15));
    const hof = mixRgb(rgb(0xc4b8d6), DUNST, 0.2);
    const ziegel = mixRgb(ZIEGEL, DUNST, 0.25);
    const weiss = mixRgb(WEISS, DUNST, 0.25);
    for (let i = 0; i < nf; i++) {
      const a = ((i + 0.15 + rnd() * 0.7) / nf) * TAU;
      const R = 540 + rnd() * 300;
      // u quer zur Blickrichtung aus dem Werk, −v zum Werk hin
      const T = rahmen(cx + Math.cos(a) * R, cz + Math.sin(a) * R, Math.PI / 2 - a);
      const c = daecher[i % daecher.length];
      const wand = waende[i % waende.length];
      const w = 40 + rnd() * 50;
      const d = 22 + rnd() * 20;
      const h = 12 + rnd() * 22;
      kasten(fern, T, 0, 0, w + 44, d + 26, FERN_Y, -8.4, shade(hof, 0.92), hof);
      const dach = rnd() < 0.6;
      kasten(fern, T, 0, 0, w, d, FERN_Y, h, wand, dach ? null : c);
      if (dach) giebel(fern, T, w, d, h, d * 0.3, 0, c, wand);
      else fern.box(...T(0, h + 1.6, -d / 2 - 0.1), w * 0.5, 3.2, 0.6, c, Math.PI / 2 - a);
      if (rnd() < 0.55) {
        // Schornstein: zwei Ziegelstreifen, oben dunkler Kranz
        const [sx, , sz] = T(w / 2 + 9, 0, -d / 4);
        const r = 4.5 + rnd() * 2;
        const hs = 38 + rnd() * 26;
        saeule(fern, sx, sz, r, FERN_Y, hs * 0.5, ziegel);
        saeule(fern, sx, sz, r * 0.92, hs * 0.5, hs * 0.8, weiss);
        saeule(fern, sx, sz, r * 0.85, hs * 0.8, hs, ziegel);
      }
      if (rnd() < 0.4) {
        const r = 8 + rnd() * 6;
        const ht = 10 + rnd() * 12;
        const [tx, , tz] = T(-w / 2 - r - 5, 0, 0);
        saeule(fern, tx, tz, r, FERN_Y, ht, daecher[(i + 3) % daecher.length]);
        haube(fern, tx, ht, tz, r, r * 0.4, weiss);
      }
    }
  }
  const fernGeo = fern.build();
  const fernMesh = new THREE.Mesh(fernGeo, toon);
  group.add(fernMesh);
  disposables.push(fernGeo);

  // --- Seifenblasen (Instanzen, durchscheinend) mit Glanzpunkt -----------------------------------------------------
  // Zwei Sorten: Ströme aus Schornsteinen, Kupferhauben und Spender (steigen, treiben mit dem Wind ab, wachsen,
  // zerplatzen oben) und einzeln schwebende über dem Werk.
  const proQuelle = lo ? 3 : hi ? 5 : 4;
  const strom = blasQuellen.flatMap((q, e) =>
    Array.from({ length: proQuelle }, (_, j) => ({ ...q, period: 6 + (e % 3) * 1.2, phase: j / proQuelle + e * 0.37, wob: rnd() * TAU, r: 1.1 + rnd() * 0.7 })),
  );
  const quellen: [number, number][] = [
    [KESSEL.x, KESSEL.z],
    [WANNE.x, WANNE.z],
    [-110, 180],
    [-60, -100],
    [-180, -30],
    [-60, -273],
    [25, 0],
  ];
  const NF = lo ? 12 : hi ? 24 : 18;
  const schweben = Array.from({ length: NF }, (_, i) => {
    const [qx, qz] = quellen[i % quellen.length];
    return { qx: qx + (rnd() - 0.5) * 50, qz: qz + (rnd() - 0.5) * 50, y0: ground(qx, qz) + 2 + rnd() * 4, r: 0.4 + rnd() * 0.9, period: 10 + rnd() * 8, phase: rnd(), wob: rnd() * TAU };
  });
  const NB = strom.length + NF;
  const blaseGeo = new THREE.IcosahedronGeometry(1, hi ? 1 : 0);
  const blaseMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.46, depthWrite: false });
  const blasenMesh = new THREE.InstancedMesh(blaseGeo, blaseMat, NB);
  blasenMesh.frustumCulled = false;
  blasenMesh.renderOrder = 2;
  const schimmer = [0xff9fd0, 0x9fdcff, 0xfff09f, 0xc8a8ff, 0xa8f0d0];
  for (let i = 0; i < NB; i++) blasenMesh.setColorAt(i, farbe.setHex(schimmer[i % schimmer.length]));
  group.add(blasenMesh);
  disposables.push(blaseGeo, blaseMat, blasenMesh);
  let glanz: THREE.InstancedMesh | null = null;
  if (!lo) {
    const g = new THREE.IcosahedronGeometry(1, 0);
    const gm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false });
    glanz = new THREE.InstancedMesh(g, gm, NB);
    glanz.frustumCulled = false;
    glanz.renderOrder = 3;
    group.add(glanz);
    disposables.push(g, gm, glanz);
  }

  const bauGeo = bau.build();
  const bauMesh = new THREE.Mesh(bauGeo, toon);
  withOutline(bauMesh, 0.05);
  group.add(bauMesh);
  disposables.push(bauGeo);

  const v = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  /** Blase i an (x, y, z) mit Halbmesser r setzen, dazu ihr Glanzpunkt oben auf der Sonnenseite. */
  const setze = (i: number, x: number, y: number, z: number, r: number): void => {
    q.identity();
    m4.compose(v.set(x, y, z), q, sc.setScalar(Math.max(0.001, r)));
    blasenMesh.setMatrixAt(i, m4);
    if (glanz) {
      m4.compose(v.set(x - r * 0.3, y + r * 0.55, z + r * 0.3), q, sc.set(Math.max(0.001, r * 0.26), Math.max(0.001, r * 0.16), Math.max(0.001, r * 0.26)));
      glanz.setMatrixAt(i, m4);
    }
  };
  return {
    group,
    update(time: number, dt: number, _cam: THREE.Vector3, fx) {
      // Dampf aus den Abzügen der Kupferkessel
      for (const d of dampf) {
        d.acc += dt * d.rate;
        while (d.acc >= 1) {
          d.acc -= 1;
          const a = rnd() * TAU;
          fx.puff(d.x + Math.cos(a) * 0.4, d.y, d.z + Math.sin(a) * 0.4, 0.8 + Math.cos(a) * 0.3, 2.2 + rnd() * 0.8, 0.4 + Math.sin(a) * 0.3, 2.4, d.size, rnd() < 0.3 ? 0xffe8f4 : 0xfffbff, d.size * 0.9, -0.3);
        }
      }
      // Seifenstücke auf dem Band (nur die ersten STK Instanzen bewegen sich)
      for (let i = 0; i < STK; i++) {
        const s = (time * 1.6 + i * 2.2) % Math.max(0.01, bandLen);
        const rot = aufBand(s, v);
        q.setFromAxisAngle(up, rot);
        m4.compose(v, q, sc.set(1, 1, 1));
        stuecke.setMatrixAt(i, m4);
      }
      if (STK > 0) {
        stuecke.instanceMatrix.clearUpdateRanges();
        stuecke.instanceMatrix.addUpdateRange(0, STK * 16);
        stuecke.instanceMatrix.needsUpdate = true;
      }
      // Stempel der Packmaschine: schnell hinunter, langsam hinauf
      if (stempel) {
        const ph = (time * 0.9) % 1;
        const k = ph < 0.15 ? ph / 0.15 : ph < 0.25 ? 1 : 1 - (ph - 0.25) / 0.75;
        stempel.position.y = (stempel.userData.y as number) + 1.4 - k * 1.1;
      }
      // Blasenströme: steigen 24 m, treiben ab, wachsen und zerplatzen oben
      for (let i = 0; i < strom.length; i++) {
        const b = strom[i];
        const u = (time / b.period + b.phase) % 1;
        const r = b.r * (0.35 + u * 0.9) * Math.min(1, u * 10) * (u > 0.9 ? (1 - u) / 0.1 : 1);
        setze(i, b.x + u * 9 + Math.sin(time * 1.3 + b.wob + u * 6) * 1.2, b.y + u * 24, b.z + u * 5 + Math.cos(time * 1.1 + b.wob) * 1.2, r);
      }
      // Schwebende Blasen: steigen langsam, schwanken, wachsen kurz an und vergehen oben
      for (let j = 0; j < NF; j++) {
        const b = schweben[j];
        const u = (time / b.period + b.phase) % 1;
        const r = b.r * Math.min(1, u * 8) * (u > 0.92 ? (1 - u) / 0.08 : 1);
        setze(strom.length + j, b.qx + Math.sin(time * 0.6 + b.wob) * 2 + u * 6, b.y0 + u * 34, b.qz + Math.cos(time * 0.5 + b.wob) * 2, r);
      }
      blasenMesh.instanceMatrix.needsUpdate = true;
      if (glanz) glanz.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}

