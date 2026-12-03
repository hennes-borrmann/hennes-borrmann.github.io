// Strecken-Reihum über Turniere hinweg: Welche Strecken der Gastgeber in der laufenden Runde schon gefahren hat,
// steht im Speicher seines Browsers (localStorage). So bringt das nächste Turnier andere Strecken, bis jede einmal
// dran war. Im privaten Modus oder bei gelöschten Website-Daten fängt die Runde neu an. Nichts davon verlässt das Gerät.

import { NO_CYCLE, type TrackCycle } from './cup';

const KEY = 'kart.cupCycle';

/** Gespeicherter Stand; fehlt er oder ist er kaputt: leere Runde. */
export function loadCycle(): TrackCycle {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<TrackCycle> | null;
    if (raw && Array.isArray(raw.round) && raw.round.every((t) => Number.isInteger(t)) && Number.isInteger(raw.last)) {
      return { round: [...raw.round], last: raw.last! };
    }
  } catch {
    // (Kein Speicher.)
  }
  return NO_CYCLE;
}

export function saveCycle(cycle: TrackCycle): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ round: cycle.round, last: cycle.last }));
  } catch {
    // (Kein Speicher: Die Reihum gilt dann nur innerhalb eines Turniers.)
  }
}
