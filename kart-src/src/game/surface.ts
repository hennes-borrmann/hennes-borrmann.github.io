// Untergründe: worauf gefahren wird. Jeder sieht anders aus (siehe
// render/world.ts) und fährt sich spürbar anders: Sand und Schotter rutschen
// und laden den Drift schnell, Stahl ist schnell und glatt, Fels und der
// Stadtasphalt kleben. Die KI plant mit denselben Werten.

export type SurfaceId = 'asphalt' | 'wood' | 'sand' | 'dirt' | 'gravel' | 'grass' | 'rock' | 'metal' | 'cobble' | 'neon' | 'snow' | 'ice' | 'regolith' | 'panel' | 'marble' | 'meadow' | 'band' | 'concrete' | 'bark' | 'tiles' | 'straw' | 'soap';

export interface Surface {
  id: SurfaceId;
  name: string;
  /** Faktor auf den Halt in Kurven (1 = Asphalt); weniger Halt heißt auch: das Heck rutscht länger. */
  grip: number;
  /** Faktor auf die Höchstgeschwindigkeit. */
  speed: number;
  /** Faktor auf die Beschleunigung. */
  accel: number;
  /** Faktor auf die Bremse. */
  brake: number;
  /** Zusätzliche Drift-Ladung: Anteil der Ticks, in denen der Mini-Turbo doppelt lädt (loser Grund driftet sich gut). */
  charge: number;
  /**
   * Wie gut sich die Nase drehen lässt (ohne Angabe wie grip). Auf Eis ist das viel mehr als der Halt:
   * das Kart zeigt schon in die Kurve, rutscht aber noch geradeaus weiter – man fährt mit dem Heck voraus.
   */
  turn?: number;
  /** Faktor auf die Wirkung des Gefälles (ohne Angabe 1): Auf der Seifenbahn zieht es bergab viel stärker – wie auf einer Rutsche. */
  slope?: number;
}

/** Reihenfolge = Nummer im Feld Track.surf. */
export const SURFACES: Surface[] = [
  { id: 'asphalt', name: 'Asphalt', grip: 1, speed: 1, accel: 1, brake: 1, charge: 0 },
  // Holzbohlen: Stege und Brücken – rumpelt, hält aber ordentlich.
  { id: 'wood', name: 'Holzbohlen', grip: 0.93, speed: 1, accel: 1, brake: 0.9, charge: 0 },
  // Sand: weich und rutschig, kostet Tempo – dafür driftet es sich weit, und der Turbo lädt schnell.
  { id: 'sand', name: 'Sand', grip: 0.72, speed: 0.93, accel: 0.85, brake: 0.8, charge: 0.5 },
  // Waldweg: fester Lehm mit Fahrrinnen – das Heck arbeitet.
  { id: 'dirt', name: 'Waldweg', grip: 0.83, speed: 0.97, accel: 0.93, brake: 0.85, charge: 0.25 },
  // Schotter: lose Steine, das Heck kommt schnell.
  { id: 'gravel', name: 'Schotter', grip: 0.75, speed: 0.96, accel: 0.9, brake: 0.75, charge: 0.4 },
  // Wiese: weich, bremst.
  { id: 'grass', name: 'Wiese', grip: 0.8, speed: 0.91, accel: 0.88, brake: 0.8, charge: 0.25 },
  // Fels: rau und griffig.
  { id: 'rock', name: 'Fels', grip: 1.1, speed: 1, accel: 1, brake: 1.1, charge: 0 },
  // Stahlplatten und Gitterroste: schnell, aber glatt – bremsen dauert.
  { id: 'metal', name: 'Stahl', grip: 0.8, speed: 1.06, accel: 1, brake: 0.6, charge: 0 },
  // Kopfsteinpflaster: holprig, etwas langsamer.
  { id: 'cobble', name: 'Pflaster', grip: 0.9, speed: 0.95, accel: 0.95, brake: 0.9, charge: 0 },
  // Glatter Stadtasphalt mit Leuchtmarkierung: griffig und schnell.
  { id: 'neon', name: 'Neon-Asphalt', grip: 1.08, speed: 1.03, accel: 1.05, brake: 1.1, charge: 0 },
  // Festgefahrener Schnee: etwas weich, das Heck arbeitet leicht.
  { id: 'snow', name: 'Schnee', grip: 0.86, speed: 0.96, accel: 0.92, brake: 0.85, charge: 0.25 },
  // Blankes Eis: schnell, kaum Halt, kaum Bremse – die Nase dreht, das Kart rutscht.
  { id: 'ice', name: 'Eis', grip: 0.45, speed: 1.05, accel: 0.66, brake: 0.3, charge: 0.6, turn: 0.95 },
  // Mondstaub: weich und rutschig, wirbelt auf.
  { id: 'regolith', name: 'Mondstaub', grip: 0.8, speed: 0.97, accel: 0.9, brake: 0.8, charge: 0.35 },
  // Bodenplatten der Mondbasis: griffig und schnell.
  { id: 'panel', name: 'Bodenplatten', grip: 1.05, speed: 1.03, accel: 1.03, brake: 1.05, charge: 0 },
  // Tempelplatten: glatt geschliffener Sandstein – griffig und schnell.
  { id: 'marble', name: 'Tempelplatten', grip: 1.04, speed: 1.02, accel: 1.02, brake: 1.05, charge: 0 },
  // Hohes Gras (Almwiese, Gipfelbahn): richtig langsam – eine Abkürzung darüber lohnt sich nur mit Schub (der hebt die
  // Bremswirkung des Untergrunds auf, siehe sim.ts) oder im Gleitflug darüber hinweg.
  { id: 'meadow', name: 'Hohes Gras', grip: 0.8, speed: 0.56, accel: 0.66, brake: 0.9, charge: 0.2 },
  // Schwebeband: Das Kart schwebt über dem Magnetband – und fährt sich genau wie auf Asphalt (auch an der Wand).
  { id: 'band', name: 'Schwebeband', grip: 1, speed: 1, accel: 1, brake: 1, charge: 0 },
  // Beton (Talsperre: Mauerkrone, Stollen, Schleuse, Wehrkrone): glatt abgezogen, griffig und schnell.
  { id: 'concrete', name: 'Beton', grip: 1.03, speed: 1.02, accel: 1.02, brake: 1.05, charge: 0 },
  // Rinde (Baumkronenpfad: der Ast ohne Geländer): rau und trocken – hält ordentlich, rollt aber nicht ganz so frei wie
  // die glatten Bohlen.
  { id: 'bark', name: 'Rinde', grip: 0.95, speed: 0.99, accel: 0.98, brake: 0.95, charge: 0.1 },
  // Dachziegel (Dächerjagd: der Weg über die Dächer): glatt gebrannt und warm von der Sonne – rollt frei, hält aber nicht
  // ganz so gut wie Pflaster, und gebremst wird auf den gewölbten Ziegeln etwas weicher.
  { id: 'tiles', name: 'Dachziegel', grip: 0.9, speed: 1.01, accel: 1, brake: 0.85, charge: 0.15 },
  // Stroh (Dächerjagd: die Markthalle): Stroh und Sägespäne zwischen den Ständen – zäh wie das hohe Gras der Almwiese; eine
  // Abkürzung hindurch lohnt sich nur mit Schub (der hebt die Bremswirkung des Untergrunds auf, siehe sim.ts).
  { id: 'straw', name: 'Stroh', grip: 0.82, speed: 0.56, accel: 0.66, brake: 0.9, charge: 0.2 },
  // Seifenbahn (Seifenwerk): eine Rinne mit glattem Seifenfilm – schneller als alles andere, aber kaum Halt und kaum Bremse.
  // Anders als auf Eis dreht auch die Nase träge (das Kart schiebt über die Vorderräder), und das Gefälle zieht wie auf einer
  // Rutsche: bergab schießt es los, bergauf verhungert es. Steilkurven und die hohen Ränder halten es in der Rinne.
  { id: 'soap', name: 'Seifenbahn', grip: 0.6, speed: 1.08, accel: 0.8, brake: 0.35, charge: 0.5, turn: 0.82, slope: 2.6 },
];

export const SURFACE_INDEX = Object.fromEntries(SURFACES.map((s, i) => [s.id, i])) as Record<SurfaceId, number>;
