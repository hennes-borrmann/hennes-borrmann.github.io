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

// Der eigene Lostopf des Gastgebers: Welche Strecken er zuletzt ausgewählt hat, merkt sich sein Browser – so steht die
// Auswahl beim nächsten Mal wieder da, wenn er „Eigene Auswahl“ wählt. Ob überhaupt aus einer eigenen Auswahl gelost
// wird, entscheidet er in jeder Lobby neu (vorgegeben: alle Strecken).

const POOL_KEY = 'kart.lostopf';

/** Zuletzt gewählte eigene Auswahl (Streckennummern); fehlt sie oder ist sie kaputt: leer. */
export function loadPool(): number[] {
  try {
    const raw = JSON.parse(localStorage.getItem(POOL_KEY) ?? 'null') as unknown;
    if (Array.isArray(raw)) return raw.filter((t): t is number => Number.isInteger(t) && t >= 0);
  } catch {
    // (Kein Speicher.)
  }
  return [];
}

export function savePool(pool: readonly number[]): void {
  try {
    localStorage.setItem(POOL_KEY, JSON.stringify(pool));
  } catch {
    // (Kein Speicher: Die Auswahl gilt dann nur in dieser Lobby.)
  }
}
