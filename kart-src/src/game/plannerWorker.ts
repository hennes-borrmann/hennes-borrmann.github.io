// Hilfssuche des Autopiloten im Web Worker (siehe planner.ts: HelpMsg). Ein eigener Prozessorkern rechnet hier die
// ganze Zeit weiter – in Scheiben von SLICE_MS, dazwischen kommen die Nachrichten des Planers an (Neustart, Beobachtung,
// festgelegte Schritte). Nach jeder Scheibe, in der sich etwas getan hat, geht der beste Verlauf zurück.

import { AutoPlanner, type HelpMsg } from './planner';
import { TRACK, setTrack } from './track';

/** Länge einer Rechenscheibe (ms) – kurz genug, dass Nachrichten zügig ankommen. */
const SLICE_MS = 6;
/** So viele Scheiben zählen wie ein Tick (16,7 ms, davon gut 90 % gerechnet) – für die Suchbreite. */
const CALLS_PER_TICK = (1000 / 60 / SLICE_MS) * 0.9;

let planner: AutoPlanner | null = null;
let running = false;
const tick = new MessageChannel();

tick.port1.onmessage = (): void => {
  if (!planner || !planner.active) {
    running = false;
    return;
  }
  const sug = planner.think({ ms: SLICE_MS });
  if (sug) postMessage(sug);
  tick.port2.postMessage(null);
};

onmessage = (e: MessageEvent<HelpMsg[]>): void => {
  for (const m of e.data) {
    if (m.type === 'start') {
      if (TRACK.index !== m.track) setTrack(m.track);
      if (!planner || planner.slot !== m.slot) planner = new AutoPlanner(m.slot);
      planner.callsPerTick = CALLS_PER_TICK;
    }
    planner?.help(m);
  }
  if (!running && planner?.active) {
    running = true;
    tick.port2.postMessage(null);
  }
};
