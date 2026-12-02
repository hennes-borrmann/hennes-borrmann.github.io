// Freigefahrene Teile am Kart (progress/cosmetics.ts): Hüte am Kopf, Wimpel am Heck, Motive auf dem Startnummernschild.
// Alles aus einfachen Körpern mit Farbstufen und Tuschekontur wie der Rest der Figuren; nur fürs Auge.
//
// Hut und Wimpel hängen als gewöhnliche Netze an Knochen des Karts (KartVisual.setLook) und machen so jede Bewegung mit –
// auch das Verschwinden in Rakete und Kugel. Netze und Materialien teilen sich alle Karts; nur das Tuch des Wimpels gehört
// jedem selbst (es flattert).

import * as THREE from 'three';
import { toonMaterial, withOutline } from './toon';

const mats = new Map<number, THREE.MeshToonMaterial>();
function mat(color: number, emissive = 0): THREE.MeshToonMaterial {
  const key = color * 2 + (emissive ? 1 : 0);
  let m = mats.get(key);
  if (!m) {
    m = toonMaterial({ color, emissive: emissive ? color : 0x000000, emissiveIntensity: emissive });
    mats.set(key, m);
  }
  return m;
}

const geos = new Map<string, THREE.BufferGeometry>();
function geo(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = geos.get(key);
  if (!g) {
    g = make();
    geos.set(key, g);
  }
  return g;
}

type V3 = [number, number, number];

function part(g: THREE.Group, geometry: THREE.BufferGeometry, color: number, pos: V3, rot: V3 = [0, 0, 0], scale: V3 = [1, 1, 1], line = 0.018, glow = 0): THREE.Mesh {
  const m = new THREE.Mesh(geometry, mat(color, glow));
  m.position.set(pos[0], pos[1], pos[2]);
  m.rotation.set(rot[0], rot[1], rot[2]);
  m.scale.set(scale[0], scale[1], scale[2]);
  if (line > 0) withOutline(m, line);
  g.add(m);
  return m;
}

const sphere = (r: number, w = 14, h = 10, cut = Math.PI): THREE.BufferGeometry => geo(`s${r}:${w}:${h}:${cut}`, () => new THREE.SphereGeometry(r, w, h, 0, Math.PI * 2, 0, cut));
const cyl = (r0: number, r1: number, h: number, n = 16, open = false): THREE.BufferGeometry => geo(`c${r0}:${r1}:${h}:${n}:${open}`, () => new THREE.CylinderGeometry(r0, r1, h, n, 1, open));
const box = (x: number, y: number, z: number): THREE.BufferGeometry => geo(`b${x}:${y}:${z}`, () => new THREE.BoxGeometry(x, y, z));
const torus = (r: number, t: number): THREE.BufferGeometry => geo(`t${r}:${t}`, () => new THREE.TorusGeometry(r, t, 8, 28));

/** Farben, die die Teile teilen. */
const C = {
  white: 0xfdf9f0,
  black: 0x24212b,
  cone: 0xff7a1a,
  card: 0xf2c14e,
  gold: 0xffcf33,
  goldDeep: 0xe5a51c,
  steel: 0xa9b3c1,
  bone: 0xf3ead2,
  hard: 0xffc21a,
  party: 0xff4fb8,
  blue: 0x2f6fe0,
  red: 0xe84b3c,
  ruby: 0xe0314b,
  sapphire: 0x3f7bff,
};

/**
 * Hut Nummer id (1 …), Fuß im Ursprung (auf dem Scheitel), +y nach oben, +z nach vorn.
 * @param paint Lackfarbe des Platzes (die Boxenmütze trägt sie)
 */
export function buildHat(id: number, paint: number): THREE.Group | null {
  const g = new THREE.Group();
  g.name = `hut-${id}`;
  switch (id) {
    case 1: // Boxenmütze
      part(g, sphere(0.2, 16, 10, Math.PI / 2), paint, [0, -0.02, 0], [0, 0, 0], [1, 0.72, 1.04]);
      part(g, cyl(0.15, 0.15, 0.022, 20), paint, [0, 0.0, 0.17], [0.12, 0, 0], [1, 1, 0.75]);
      part(g, sphere(0.03, 8, 6), C.white, [0, 0.135, 0], [0, 0, 0], [1, 1, 1], 0.012);
      break;
    case 2: {
      // Pappkrone
      part(g, cyl(0.17, 0.165, 0.09, 20, true), C.card, [0, 0.03, 0]);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        part(g, cyl(0, 0.05, 0.1, 4), C.card, [Math.sin(a) * 0.15, 0.12, Math.cos(a) * 0.15], [0, a, 0], [1, 1, 1], 0.012);
      }
      break;
    }
    case 3: // Leitkegel
      part(g, box(0.3, 0.03, 0.3), C.cone, [0, 0.0, 0]);
      part(g, cyl(0.035, 0.13, 0.38, 18), C.cone, [0, 0.2, 0]);
      part(g, cyl(0.075, 0.098, 0.06, 18), C.white, [0, 0.21, 0], [0, 0, 0], [1.04, 1, 1.04], 0);
      part(g, cyl(0.045, 0.062, 0.05, 18), C.white, [0, 0.31, 0], [0, 0, 0], [1.05, 1, 1.05], 0);
      break;
    case 4: {
      // Propellermütze
      part(g, sphere(0.19, 16, 10, Math.PI / 2), C.blue, [0, -0.02, 0], [0, 0, 0], [1, 0.8, 1]);
      part(g, sphere(0.192, 16, 10, Math.PI / 2), C.hard, [0, -0.02, 0], [0, Math.PI / 4, 0], [0.32, 0.81, 1.01], 0);
      part(g, cyl(0.012, 0.012, 0.09, 6), C.black, [0, 0.18, 0], [0, 0, 0], [1, 1, 1], 0.008);
      const prop = new THREE.Group();
      prop.name = 'propeller';
      prop.position.set(0, 0.225, 0);
      part(prop, box(0.34, 0.012, 0.05), C.red, [0, 0, 0], [0.25, 0, 0], [1, 1, 1], 0.01);
      part(prop, sphere(0.022, 8, 6), C.hard, [0, 0.005, 0], [0, 0, 0], [1, 1, 1], 0.008);
      g.add(prop);
      break;
    }
    case 5: // Zylinder
      part(g, cyl(0.24, 0.24, 0.022, 24), C.black, [0, 0.0, 0], [0, 0, 0], [1, 1, 0.92]);
      part(g, cyl(0.15, 0.14, 0.3, 20), C.black, [0, 0.16, 0]);
      part(g, cyl(0.143, 0.143, 0.05, 20), C.red, [0, 0.05, 0], [0, 0, 0], [1.03, 1, 1.03], 0);
      break;
    case 6: // Kochmütze
      part(g, cyl(0.15, 0.15, 0.13, 20), C.white, [0, 0.05, 0]);
      part(g, sphere(0.13, 12, 8), C.white, [0, 0.2, 0], [0, 0, 0], [1.25, 0.8, 1.25]);
      part(g, sphere(0.08, 10, 8), C.white, [0.09, 0.22, 0.05]);
      part(g, sphere(0.08, 10, 8), C.white, [-0.08, 0.23, -0.04]);
      break;
    case 7: // Bauhelm
      part(g, sphere(0.21, 16, 10, Math.PI / 2), C.hard, [0, -0.03, 0], [0, 0, 0], [1, 0.78, 1.06]);
      part(g, cyl(0.25, 0.25, 0.018, 24), C.hard, [0, -0.02, 0.025], [0, 0, 0], [1, 1, 1.05]);
      part(g, box(0.05, 0.05, 0.34), C.hard, [0, 0.135, 0], [0, 0, 0], [1, 1, 1], 0.012);
      break;
    case 8: {
      // Partyhut
      const hat = new THREE.Group();
      hat.rotation.set(-0.1, 0, 0.22);
      part(hat, cyl(0, 0.12, 0.34, 18), C.party, [0, 0.16, 0]);
      for (const [y, s] of [
        [0.08, 1],
        [0.2, 0.62],
      ] as [number, number][]) {
        part(hat, cyl(0.12 * s * 0.86, 0.12 * s * 0.98, 0.035, 18), C.hard, [0, y, 0], [0, 0, 0], [1.02, 1, 1.02], 0);
      }
      part(hat, sphere(0.05, 10, 8), C.hard, [0, 0.34, 0], [0, 0, 0], [1, 1, 1], 0.012);
      g.add(hat);
      break;
    }
    case 9: // Hörnerhelm
      part(g, sphere(0.21, 16, 10, Math.PI / 2), C.steel, [0, -0.03, 0], [0, 0, 0], [1, 0.82, 1.04]);
      part(g, cyl(0.212, 0.212, 0.04, 24), 0x7c8594, [0, 0.0, 0], [0, 0, 0], [1, 1, 1.04], 0);
      for (const side of [1, -1]) part(g, cyl(0, 0.05, 0.26, 10), C.bone, [side * 0.22, 0.13, 0], [0, 0, -side * 0.85], [1, 1, 1], 0.014);
      break;
    case 10: {
      // Heiligenschein
      const halo = new THREE.Group();
      halo.name = 'halo';
      halo.position.set(0, 0.2, -0.02);
      part(halo, torus(0.17, 0.024), C.gold, [0, 0, 0], [Math.PI / 2 - 0.12, 0, 0], [1, 1, 1], 0.01, 0.55);
      g.add(halo);
      break;
    }
    case 11: {
      // Goldkrone
      part(g, cyl(0.17, 0.16, 0.09, 24, true), C.gold, [0, 0.03, 0]);
      part(g, cyl(0.172, 0.172, 0.025, 24, true), C.goldDeep, [0, -0.005, 0], [0, 0, 0], [1, 1, 1], 0);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        part(g, cyl(0, 0.05, 0.12, 4), C.gold, [Math.sin(a) * 0.15, 0.13, Math.cos(a) * 0.15], [0, a, 0], [1, 1, 1], 0.012);
        part(g, sphere(0.022, 8, 6), C.gold, [Math.sin(a) * 0.15, 0.2, Math.cos(a) * 0.15], [0, 0, 0], [1, 1, 1], 0.008);
      }
      part(g, sphere(0.035, 10, 8), C.ruby, [0, 0.035, 0.17], [0, 0, 0], [1, 1, 0.6], 0.01);
      part(g, sphere(0.028, 10, 8), C.sapphire, [0.12, 0.035, 0.12], [0, 0, 0], [1, 1, 0.6], 0.01);
      part(g, sphere(0.028, 10, 8), C.sapphire, [-0.12, 0.035, 0.12], [0, 0, 0], [1, 1, 0.6], 0.01);
      break;
    }
    default:
      return null;
  }
  return g;
}

// --- Wimpel ------------------------------------------------------------------------------------------------------------

const FLAG_W = 128;
const FLAG_H = 72;
const flagTextures = new Map<number, THREE.CanvasTexture>();

function flagTexture(id: number): THREE.CanvasTexture | null {
  const hit = flagTextures.get(id);
  if (hit) return hit;
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas');
  cv.width = FLAG_W;
  cv.height = FLAG_H;
  const g = cv.getContext('2d');
  if (!g) return null;
  const W = FLAG_W;
  const H = FLAG_H;
  const fill = (c: string): void => {
    g.fillStyle = c;
    g.fillRect(0, 0, W, H);
  };
  switch (id) {
    case 1: {
      // Zielflagge
      const n = 8;
      const s = W / n;
      for (let y = 0; y < Math.ceil(H / s); y++) for (let x = 0; x < n; x++) {
        g.fillStyle = (x + y) % 2 === 0 ? '#fdf9f0' : '#16131c';
        g.fillRect(x * s, y * s, s, s);
      }
      break;
    }
    case 2:
      fill('#ffd23f');
      g.fillStyle = '#16131c';
      g.fillRect(0, H * 0.42, W, H * 0.16);
      break;
    case 3: {
      fill('#1fc8b6');
      g.strokeStyle = '#fdf9f0';
      g.lineWidth = 8;
      g.lineJoin = 'miter';
      g.beginPath();
      for (let i = 0; i <= 8; i++) g.lineTo(i * (W / 8), i % 2 === 0 ? H * 0.3 : H * 0.7);
      g.stroke();
      break;
    }
    case 4: {
      fill('#ffcf33');
      const draw = (c: string, k: number): void => {
        g.fillStyle = c;
        g.beginPath();
        g.moveTo(0, 0);
        for (let i = 0; i <= 5; i++) {
          const x = (W * (i + 0.5)) / 5.5;
          g.lineTo(x, H * (0.5 - 0.42 * k));
          g.lineTo(x + W * 0.08, H * 0.5);
          g.lineTo(x, H * (0.5 + 0.42 * k));
        }
        g.lineTo(0, H);
        g.closePath();
        g.fill();
      };
      draw('#ff7a1a', 1);
      draw('#e8322a', 0.6);
      break;
    }
    case 5: {
      fill('#1b2a5e');
      g.fillStyle = '#fff1a8';
      g.beginPath();
      const cx = W * 0.4;
      const cy = H * 0.5;
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? H * 0.34 : H * 0.14;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      }
      g.closePath();
      g.fill();
      break;
    }
    case 6: {
      const cols = ['#e84b3c', '#ff9a3d', '#ffd23f', '#45d6a0', '#1fc8b6', '#3f7bff', '#9b87ff'];
      cols.forEach((c, i) => {
        g.fillStyle = c;
        g.fillRect(0, (i * H) / cols.length, W, H / cols.length + 1);
      });
      break;
    }
    case 7: {
      fill('#16131c');
      g.strokeStyle = '#fdf9f0';
      g.lineWidth = 7;
      g.lineCap = 'round';
      const cx = W * 0.42;
      const cy = H * 0.5;
      for (const sgn of [1, -1]) {
        g.beginPath();
        g.moveTo(cx - 22, cy - 22 * sgn);
        g.lineTo(cx + 22, cy + 22 * sgn);
        g.stroke();
        g.beginPath();
        g.arc(cx + 24, cy + 24 * sgn, 7, 0, Math.PI * 2);
        g.stroke();
      }
      break;
    }
    case 8: {
      const gr = g.createLinearGradient(0, 0, W, H);
      gr.addColorStop(0, '#a8650a');
      gr.addColorStop(0.3, '#ffd23f');
      gr.addColorStop(0.5, '#fff1a8');
      gr.addColorStop(0.7, '#ffd23f');
      gr.addColorStop(1, '#a8650a');
      fill('#ffd23f');
      g.fillStyle = gr;
      g.fillRect(0, 0, W, H);
      break;
    }
    default:
      return null;
  }
  // Tuscherand
  g.strokeStyle = '#16131c';
  g.lineWidth = 6;
  g.strokeRect(3, 3, W - 6, H - 6);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  flagTextures.set(id, tex);
  return tex;
}

const clothMats = new Map<number, THREE.MeshToonMaterial>();

export interface Flag {
  group: THREE.Group;
  /** Tuch (eigene Geometrie je Kart – es flattert). */
  cloth: THREE.Mesh;
  /** Ruhelage der Ecken des Tuchs (x, y, z je Ecke). */
  rest: Float32Array;
}

export const FLAG_POLE = 0.95;
const CLOTH_L = 0.5;
const CLOTH_H = 0.29;

/** Wimpel Nummer id: Stange mit Tuch, Fuß im Ursprung, das Tuch weht nach −z. */
export function buildFlag(id: number): Flag | null {
  const tex = flagTexture(id);
  if (!tex && typeof document !== 'undefined') return null;
  const g = new THREE.Group();
  g.name = `wimpel-${id}`;
  part(g, cyl(0.016, 0.02, FLAG_POLE, 6), 0x3a3644, [0, FLAG_POLE / 2, 0], [0, 0, 0], [1, 1, 1], 0.01);
  part(g, sphere(0.035, 8, 6), C.gold, [0, FLAG_POLE + 0.02, 0], [0, 0, 0], [1, 1, 1], 0.01);
  const plane = new THREE.PlaneGeometry(CLOTH_L, CLOTH_H, 8, 1);
  // Kante an der Stange (x = 0), Tuch nach −z
  plane.rotateY(Math.PI / 2);
  plane.translate(0, FLAG_POLE - CLOTH_H / 2 - 0.02, -CLOTH_L / 2);
  let m = clothMats.get(id);
  if (!m) {
    m = toonMaterial({ side: THREE.DoubleSide });
    if (tex) m.map = tex;
    clothMats.set(id, m);
  }
  const cloth = new THREE.Mesh(plane, m);
  cloth.name = 'tuch';
  g.add(cloth);
  const rest = new Float32Array(plane.getAttribute('position').array);
  return { group: g, cloth, rest };
}

/** Lässt das Tuch flattern: stärker mit dem Tempo (0 … 1+). */
export function waveFlag(f: Flag, time: number, speed: number): void {
  const pos = f.cloth.geometry.getAttribute('position') as THREE.BufferAttribute;
  const a = pos.array as Float32Array;
  const amp = 0.025 + 0.06 * Math.min(1.2, speed);
  const freq = 6 + 8 * Math.min(1, speed);
  for (let i = 0; i < pos.count; i++) {
    const z = f.rest[i * 3 + 2];
    const k = Math.min(1, -z / CLOTH_L);
    a[i * 3] = f.rest[i * 3] + Math.sin(time * freq + z * 9) * amp * k;
    // Bei Fahrt hängt das Tuch weniger durch.
    a[i * 3 + 1] = f.rest[i * 3 + 1] - k * k * 0.07 * (1 - Math.min(1, speed));
  }
  pos.needsUpdate = true;
}

export function disposeFlag(f: Flag): void {
  f.cloth.geometry.dispose();
}

// --- Startnummernschild ------------------------------------------------------------------------------------------------

/**
 * Zeichnet das Schild mit Motiv in eine Zelle des Aufkleber-Bilds (Mittelpunkt cx, cy; Zellengröße size). decal = 0:
 * wie bisher nur die Ziffer.
 */
export function drawPlate(g: CanvasRenderingContext2D, cx: number, cy: number, size: number, decal: number, digit: string, paint: string, clear = true): void {
  const r = size * 0.48;
  g.save();
  if (clear) g.clearRect(cx - size / 2, cy - size / 2, size, size);
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.clip();
  const ink = '#16131c';
  if (decal === 1) {
    // Rennstreifen
    g.fillStyle = '#fdf9f0';
    g.fillRect(cx - r, cy - r, 2 * r, 2 * r);
    g.fillStyle = paint;
    g.fillRect(cx - r * 0.62, cy - r, r * 0.34, 2 * r);
    g.fillRect(cx + r * 0.28, cy - r, r * 0.34, 2 * r);
  } else if (decal === 3) {
    g.fillStyle = '#2b2f36';
    g.fillRect(cx - r, cy - r, 2 * r, 2 * r);
    g.fillStyle = '#ffd23f';
    g.beginPath();
    for (const [x, y] of [
      [0.15, -1],
      [-0.45, 0.12],
      [-0.02, 0.12],
      [-0.2, 1],
      [0.5, -0.2],
      [0.06, -0.2],
      [0.3, -1],
    ])
      g.lineTo(cx + x * r, cy + y * r);
    g.closePath();
    g.fill();
  } else if (decal === 4) {
    g.fillStyle = '#16131c';
    g.fillRect(cx - r, cy - r, 2 * r, 2 * r);
    for (const [c, k] of [
      ['#e8322a', 1],
      ['#ff9a3d', 0.72],
      ['#ffd23f', 0.45],
    ] as [string, number][]) {
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(cx - r, cy + r);
      for (let i = 0; i <= 5; i++) {
        const x = cx - r + (i * 2 * r) / 5;
        g.lineTo(x + r * 0.18, cy + r - r * 1.5 * k * (0.7 + 0.3 * Math.sin(i * 2.1)));
        g.lineTo(x + r * 0.4, cy + r - r * 0.5 * k);
      }
      g.lineTo(cx + r, cy + r);
      g.closePath();
      g.fill();
    }
  } else if (decal === 5) {
    const n = 6;
    const s = (2 * r) / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      g.fillStyle = (x + y) % 2 === 0 ? '#fdf9f0' : ink;
      g.fillRect(cx - r + x * s, cy - r + y * s, s, s);
    }
  } else if (decal === 6) {
    g.fillStyle = '#1b2a5e';
    g.fillRect(cx - r, cy - r, 2 * r, 2 * r);
    g.fillStyle = '#fff1a8';
    for (const [x, y, s] of [
      [-0.55, -0.45, 0.22],
      [0.55, -0.35, 0.18],
      [0.4, 0.55, 0.2],
      [-0.5, 0.5, 0.15],
    ]) {
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const rr = (i % 2 === 0 ? s : s * 0.42) * r;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        g.lineTo(cx + x * r + Math.cos(a) * rr, cy + y * r + Math.sin(a) * rr);
      }
      g.closePath();
      g.fill();
    }
  } else if (decal === 7) {
    const gr = g.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    gr.addColorStop(0, '#a8650a');
    gr.addColorStop(0.45, '#fff1a8');
    gr.addColorStop(1, '#e5a51c');
    g.fillStyle = gr;
    g.fillRect(cx - r, cy - r, 2 * r, 2 * r);
    g.fillStyle = '#fdf9f0';
    g.beginPath();
    g.arc(cx, cy, r * 0.74, 0, Math.PI * 2);
    g.fill();
  } else {
    g.fillStyle = '#fdf9f0';
    g.fillRect(cx - r, cy - r, 2 * r, 2 * r);
  }
  g.restore();
  // Ziffer: dunkel auf hellem Grund, sonst hell mit Tuscherand
  const dark = decal === 0 || decal === 1 || decal === 2 || decal === 7;
  g.save();
  g.translate(cx, cy);
  g.transform(1, 0, -0.14, 1, 0, 0);
  const big = digit.length > 1 ? 0.5 : 0.74;
  g.font = `900 ${Math.round(size * big)}px "Arial Black", "Helvetica Neue", Impact, system-ui, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (!dark) {
    g.lineWidth = size * 0.07;
    g.strokeStyle = ink;
    g.lineJoin = 'round';
    g.strokeText(digit, size * 0.03, size * 0.04);
    g.fillStyle = '#fdf9f0';
  } else g.fillStyle = ink;
  g.fillText(digit, size * 0.03, size * 0.04);
  g.restore();
}

// --- Bilder für die Garage ---------------------------------------------------------------------------------------------

const thumbs = new Map<string, string>();

/** Der Wimpel als Bild (für die Garage). */
export function flagDataUrl(id: number): string {
  const key = `f${id}`;
  const hit = thumbs.get(key);
  if (hit !== undefined) return hit;
  const tex = flagTexture(id);
  const cv = tex?.image as HTMLCanvasElement | undefined;
  const url = cv && typeof cv.toDataURL === 'function' ? cv.toDataURL('image/png') : '';
  thumbs.set(key, url);
  return url;
}

/** Das Startnummernschild mit Motiv als Bild (für die Garage). */
export function plateDataUrl(decal: number, digit: string, paint: string): string {
  const key = `p${decal}:${digit}:${paint}`;
  const hit = thumbs.get(key);
  if (hit !== undefined) return hit;
  if (typeof document === 'undefined') return '';
  const size = 160;
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const g = cv.getContext('2d');
  if (!g) return '';
  // Weißer Rand wie das Schild am Kart, dann das Motiv
  g.fillStyle = '#16131c';
  g.beginPath();
  g.arc(size / 2, size / 2, size * 0.5, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#fdf9f0';
  g.beginPath();
  g.arc(size / 2, size / 2, size * 0.46, 0, Math.PI * 2);
  g.fill();
  drawPlate(g, size / 2, size / 2, size * 0.82, decal, digit, paint, false);
  const url = cv.toDataURL('image/png');
  thumbs.set(key, url);
  return url;
}
