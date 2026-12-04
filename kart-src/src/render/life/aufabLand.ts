// Auf und ab: die Form des Landes – passend zu den Stützpunkten in game/tracks/aufab.ts.
//
// Buckelland: Das Gelände folgt den Wellen der Straße (gewichtetes Mittel ihrer Höhen), weiter draußen liegen eigene,
// runde Hügel, und zum Rand hin steigen die Hügel zu einem Kranz an. Im Osten liegt der Schacht – ein Trichter, in den
// sich die Straße als Spirale hinunterschraubt, in der Mitte ein rundes Loch; an seinem Grund schießt die Kanone die
// Karts hinauf auf den Startberg.
// Alles hier ist reine Darstellung (world.ts nimmt es als Gelände abseits der Fahrbahn) – die Physik kennt nur die Fahrbahn.

import { EDGE_GAP, type Track } from '../../game/track';
import { noise, smooth } from '../build';

/** Der Schacht: Mitte, Halbmesser der Spirale (Mitte der Fahrbahn) und Tiefe des Grunds. */
export const SCHACHT = { x: 140, z: -32, r: 19, grund: -32 };

/** Mitte des Hügellands (für den Kranz am Rand). */
const MITTE = { x: 0, z: -35 };

/** Ferne Hügel: Wellen in zwei Größen, zum Rand hin höher. */
export function huegel(x: number, z: number): number {
  const r = Math.hypot((x - MITTE.x) / 1.15, z - MITTE.z);
  const gross = noise(x * 0.011 + 4.2, z * 0.011 + 1.7) - 0.45;
  const klein = noise(x * 0.03 + 9.1, z * 0.03 + 3.3) - 0.5;
  const h = 3 + gross * 22 + klein * 5 + 26 * smooth((r - 250) / 220);
  // Nie unter die große Grundfläche bis zum Horizont (themes.ts farY = 2): weich nach unten begrenzt – die Mulden
  // dazwischen werden flache Wiesen.
  return smax(h, 3, 4);
}

/** Weiches Maximum von a und b (Übergang etwa k breit). */
function smax(a: number, b: number, k: number): number {
  return (a + b + Math.sqrt((a - b) * (a - b) + k * k)) / 2;
}

export function aufabLand(t: Track): (x: number, z: number) => number {
  const sx: number[] = [];
  const sz: number[] = [];
  const sy: number[] = [];
  for (let i = 0; i < t.total; i += 3) {
    // (Über der Lücke hinter der Kanone fliegt man nur: Sie formt das Land nicht.)
    if (t.edge[i] & EDGE_GAP) continue;
    sx.push(t.px[i]);
    sz.push(t.pz[i]);
    sy.push(t.py[i]);
  }
  return (x, z) => {
    let sum = 0;
    let wsum = 0;
    let near = Infinity;
    for (let k = 0; k < sx.length; k++) {
      const d2 = (x - sx[k]) ** 2 + (z - sz[k]) ** 2;
      if (d2 < near) near = d2;
      const w = 1 / (d2 + 50) ** 1.5;
      sum += w * sy[k];
      wsum += w;
    }
    const idw = sum / wsum;
    // Nahe der Straße die Wellen der Straße (etwas abgerundet), weiter weg die eigenen Hügel.
    const k = smooth((Math.sqrt(near) - 26) / 90);
    let h = idw - 0.4 + (huegel(x, z) - idw) * k;
    // Schacht: Außen folgt der Trichter der Spirale (das gewichtete Mittel oben), innerhalb der Spirale liegt das runde
    // Loch bis hinunter zum Grund.
    const ds = Math.hypot(x - SCHACHT.x, z - SCHACHT.z);
    if (ds < SCHACHT.r - 8) h = Math.min(h, SCHACHT.grund + (h - SCHACHT.grund) * smooth((ds - SCHACHT.r + 11) / 3));
    return h;
  };
}
