// Kraterflug: die Form des Landes – passend zu den Stützpunkten in game/tracks/krater.ts.
//
// Im Westen der Vulkan: ein steiler Kegel aus Basalt und Asche, oben ein gezackter Rand, innen die Caldera mit flachem
// Boden auf Höhe der Fahrbahn – in der Mitte der Schlot, der die Karts hinaufschießt. Die Strecke kommt durch einen
// Stollen in der Westflanke hinein. Östlich davon, unter dem Flug, der Kratersee; am Ostufer die Landewiese, dahinter der
// Aussichtshang mit der Wendel. Im Süden Weiden, das Dorf und der Hügel; am Dorfrand im Nordwesten die Schlucht, über
// die die Felsbrücke führt.
// Alles hier ist reine Darstellung (world.ts nimmt es als Gelände abseits der Fahrbahn) – die Physik kennt nur die Fahrbahn.

import { smooth } from '../build';

/** Der Schlot (Mitte der Caldera) – Stützpunkt 4 der Strecke. */
export const SCHLOT = { x: -160, z: -110 };
/** Kegel: Halbmesser des Calderabodens, der Innenkante des Rands, des Rands und des Fußes; Höhe von Boden und Rand. */
export const KEGEL = { boden: 19, innen: 29, rand: 35, fuss: 135, bodenY: 3.1, randY: 50 };

/** Flug über den See (Grundriss): von der Caldera bis zur Landewiese. */
const FLUG: [number, number][] = [
  [-130, -120],
  [-95, -133],
  [-40, -152],
  [15, -172],
  [70, -192],
  [110, -206],
];

/** Die Schlucht am Dorfrand (Mittelpunkte, Halbmesser) – wie im Streckenplan. */
const SCHLUCHT: [number, number, number][] = [
  [-262, -18, 20],
  [-232, -32, 20],
  [-246, -60, 20],
  [-205, -62, 18],
  [-212, -88, 14],
];

/** Der Hügel im Südosten und der Aussichtshang an der Wendel: Mitte, Halbmesser, Höhe. */
const HUEGEL: [number, number, number, number][] = [
  [276, 140, 72, 9],
  [128, -132, 52, 22],
  [-40, 230, 120, 7],
  [-330, 120, 110, 10],
];

function segDist(x: number, z: number, a: [number, number], b: [number, number]): number {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const l = dx * dx + dz * dz;
  const u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l));
  return Math.hypot(x - a[0] - dx * u, z - a[1] - dz * u);
}

/** Abstand zur Fluglinie über dem See. */
export function seeAbstand(x: number, z: number): number {
  let d = Infinity;
  for (let k = 0; k + 1 < FLUG.length; k++) d = Math.min(d, segDist(x, z, FLUG[k], FLUG[k + 1]));
  return d;
}

/** Höhe des Kegels in Abstand r vom Schlot (ohne Zacken). */
export function kegelY(r: number): number {
  const K = KEGEL;
  if (r <= K.boden) return K.bodenY;
  if (r < K.innen) return K.bodenY + (K.randY - 3 - K.bodenY) * smooth((r - K.boden) / (K.innen - K.boden));
  if (r < K.rand) return K.randY - 3 + 3 * smooth((r - K.innen) / (K.rand - K.innen));
  if (r < K.fuss) return K.randY * Math.pow((K.fuss - r) / (K.fuss - K.rand), 1.15);
  return 0;
}

/** Zacken der Kraterkrone (Winkel → 0 … 1). */
export function zacken(a: number): number {
  return 0.5 + 0.3 * Math.sin(a * 7 + 0.6) + 0.2 * Math.sin(a * 13 + 2.1);
}

/** Gelände abseits der Fahrbahn. */
export function landHeight(x: number, z: number): number {
  let h = 0.4;
  for (const [cx, cz, r, hh] of HUEGEL) {
    const d = Math.hypot(x - cx, z - cz) / r;
    if (d < 1.6) h += hh * Math.exp(-d * d * 1.8);
  }
  // Kratersee: eine Senke unter dem Flug, das Wasser steht bei theme.liquidY (−11).
  const ds = seeAbstand(x, z);
  if (ds < 120) h += (-30 - h) * (1 - smooth((ds - 50) / 66));
  // Schlucht: steile Wände bis unter den Wasserspiegel
  for (const [cx, cz, r] of SCHLUCHT) {
    const d = Math.hypot(x - cx, z - cz);
    if (d < r + 14) h = Math.min(h, -30 + 30.4 * smooth((d - r + 6) / 18));
  }
  // Vulkan
  const dx = x - SCHLOT.x;
  const dz = z - SCHLOT.z;
  const r = Math.hypot(dx, dz);
  if (r < KEGEL.fuss) {
    let k = kegelY(r);
    // Zacken am Rand: der Rand ist nicht überall gleich hoch
    if (r > KEGEL.innen - 2 && r < KEGEL.rand + 18) k += (zacken(Math.atan2(dz, dx)) - 0.5) * 7 * (1 - smooth(Math.abs(r - KEGEL.rand) / 18));
    h = r < KEGEL.innen ? k : Math.max(h, k);
  }
  return h;
}
