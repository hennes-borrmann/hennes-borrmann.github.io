// Flipperhalle: die Form des Automaten – passend zu game/tracks/flipper.ts.
//
// Das Gelände ist das Spielfeld: eine schräge Platte, die vom Fuß (den Flipperarmen, Süden) zum Kopf (Norden) ansteigt
// (feldY), davor die ebene Schürze. Neben dem Gehäuse fällt es senkrecht zum Boden der Spielhalle ab – die Wände des
// Gehäuses zeichnet life/flipper.ts davor. Senkloch und Kickerloch schneidet world.ts als Grube unter den Lücken ein
// (gapPit), den Unterbau legt es wie einen Stollen unter die Schürze (die Platte bleibt darüber liegen).
// Alles hier ist reine Darstellung – die Physik kennt nur die Fahrbahn.

import { FELD, feldY } from '../../game/tracks/flipper';

/**
 * Das Gehäuse: Innenkante der Seitenwände (x), Kopf- und Fußwand (z), Wandstärke, Höhe der Wand über dem Feld. Die Wände
 * sind dick: Unter ihnen fällt das Raster des Geländes vom Feld zum Hallenboden ab (ein Rasterfeld breit, höchstens 11 m)
 * – der Abfall liegt so ganz im Wandkörper.
 */
export const KASTEN = { x0: FELD.x0 - 4, x1: FELD.x1 + 4, z0: FELD.z0 - 5, z1: FELD.schuerze + 6, wand: 13, hoch: 7 };
/** Boden der Spielhalle (so tief steht der Automat auf seinen Beinen). */
export const HALLE_Y = -40;
/** So weit unter der Spielfeld-Oberkante liegt das Gelände des Felds (die Fahrbahn liegt bündig darauf). */
const UNTER = 0.25;

/** Liegt (x, z) im Gehäuse (innerhalb der Wände, bis rand Meter in sie hinein)? */
export function imKasten(x: number, z: number, rand = 0): boolean {
  return x > KASTEN.x0 - rand && x < KASTEN.x1 + rand && z > KASTEN.z0 - rand && z < KASTEN.z1 + rand;
}

/** Höhe des Geländes: im Gehäuse das Spielfeld bzw. die Schürze, draußen der Hallenboden. */
export function flipperLand(x: number, z: number): number {
  if (!imKasten(x, z, 1.5)) return HALLE_Y;
  return feldY(z) - UNTER;
}
