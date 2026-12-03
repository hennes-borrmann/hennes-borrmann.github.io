// Dampfwalze (Spezialrunde): Wo die Walze gerade ist. Sie rollt die Hauptstrecke entlang – ihr Weg ist der Weg ab der
// Startlinie in Metern, über die Runden gezählt. Host (Plätten), Bild und Karte fragen dieselbe Rechnung.

import type { Track } from './track';
import { rightX, rightZ } from './track';

export interface RollerPose {
  x: number;
  y: number;
  z: number;
  /** Fahrtrichtung (wie heading der Karts: vorwärts = (sin, cos)). */
  heading: number;
  /** Abschnitt der Hauptstrecke. */
  seg: number;
  /** Halbe Fahrbahnbreite dort. */
  half: number;
}

export function newRollerPose(): RollerPose {
  return { x: 0, y: 0, z: 0, heading: 0, seg: 0, half: 4 };
}

/** Lage der Walze bei diesem Weg (m ab Startlinie; auch negativ: noch vor der Linie). */
export function rollerPose(t: Track, dist: number, out: RollerPose): RollerPose {
  const n = t.n;
  const u = dist / t.step;
  const i0 = Math.floor(u);
  const f = u - i0;
  const a = ((i0 % n) + n) % n;
  const b = (a + 1) % n;
  out.x = t.px[a] + (t.px[b] - t.px[a]) * f;
  out.y = t.py[a] + (t.py[b] - t.py[a]) * f;
  out.z = t.pz[a] + (t.pz[b] - t.pz[a]) * f;
  const tx = t.tx[a] + (t.tx[b] - t.tx[a]) * f;
  const tz = t.tz[a] + (t.tz[b] - t.tz[a]) * f;
  out.heading = Math.atan2(tx, tz);
  out.seg = f < 0.5 ? a : b;
  out.half = t.rh[a] + (t.rh[b] - t.rh[a]) * f;
  return out;
}

/** Lage eines Punkts im Rahmen der Walze: längs (vorwärts positiv) und quer (rechts positiv). */
export function rollerLocal(t: Track, p: RollerPose, x: number, z: number): { along: number; across: number } {
  const dx = x - p.x;
  const dz = z - p.z;
  const fx = Math.sin(p.heading);
  const fz = Math.cos(p.heading);
  return { along: dx * fx + dz * fz, across: dx * rightX(t, p.seg) + dz * rightZ(t, p.seg) };
}
