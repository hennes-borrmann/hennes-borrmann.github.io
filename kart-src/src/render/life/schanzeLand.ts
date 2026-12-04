// Donnerschanze: die Form des Landes – passend zu den Stützpunkten in game/tracks/schanze.ts.
//
// Ein Hochtal: Im Nordosten liegt der Talboden (−205 m) mit dem Auslauf-Stadion. Von dort steigt der Berg nach Westen und
// Süden an – die Straße windet sich in Kehren den Talhang hinauf, über das Gletscherplateau, der Schanzenlift fährt am
// Westhang zur Bergstation, und die Serpentine führt an der Südflanke bis auf den Schanzenkopf (+240 m). Der
// Aufsprunghang fällt vom Schanzenkopf nach Nordosten ins Stadion. Hinter der Strecke steigt das Gebirge weiter an: im
// Süden und Westen bis über den Schanzenkopf hinaus (dort steht der Kamm vor dem Horizont).
// Alles hier ist reine Darstellung (world.ts nimmt es als Gelände abseits der Fahrbahn) – die Physik kennt nur die Fahrbahn.

import { EDGE_DECK, type Track } from '../../game/track';
import { noise, smooth } from '../build';

/** Talboden um das Stadion. */
export const TAL_Y = -205;
/** Auslauf-Stadion: Mitte des Auslaufbogens, Halbmesser des ebenen Platzes, Höhe des Platzes. */
export const STADION = { x: 252, z: 128, r: 78, y: -200.6 };

/** Gelände abseits der Fahrbahn. */
export function landHeight(t: Track): (x: number, z: number) => number {
  // Grundform: die Höhen der Strecke, weich in die Fläche verteilt (jede dritte Stelle). Unter Schienen und Brücken liegt
  // der Boden ein Stück tiefer.
  const sx: number[] = [];
  const sz: number[] = [];
  const sy: number[] = [];
  for (let i = 0; i < t.total; i += 3) {
    sx.push(t.px[i]);
    sz.push(t.pz[i]);
    sy.push(t.edge[i] & EDGE_DECK ? t.py[i] - 4 : t.py[i]);
  }
  const n = sx.length;
  return (x, z) => {
    let sum = 0;
    let wsum = 0;
    for (let k = 0; k < n; k++) {
      const dx = x - sx[k];
      const dz = z - sz[k];
      const w = 1 / (dx * dx + dz * dz + 400) ** 1.5;
      sum += w * sy[k];
      wsum += w;
    }
    let h = sum / wsum;
    // Gebirge: im Süden und Westen steigt es hinter der Strecke weiter an, mit Graten und Rinnen
    const sued = Math.max(0, -172 - z);
    const west = Math.max(0, -292 - x);
    const grat = (noise(x * 0.012 + 3, z * 0.012) - 0.5) * 70;
    h += sued * 1.15 + west * 1.4 + (sued + west > 0 ? grat * smooth((sued + west) / 60) : 0);
    // Tal: nach Norden und Osten fällt das Land zum Talboden ab
    const tal = Math.max(smooth((z - 205) / 110), smooth((x - 300) / 70));
    if (tal > 0) h += (TAL_Y - h) * tal;
    // Stadion: ein ebener Platz um den Auslauf
    const ds = Math.hypot(x - STADION.x, z - STADION.z);
    if (ds < STADION.r + 50) h += (STADION.y - 0.5 - h) * (1 - smooth((ds - STADION.r) / 50));
    return h;
  };
}
