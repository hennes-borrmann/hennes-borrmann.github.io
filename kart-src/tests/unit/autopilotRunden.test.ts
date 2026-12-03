// Autopilot über ganze Runden – Messlauf, nicht Teil von `npm test`: Auf jeder Strecke fährt der eigene Fahrer im
// echten Host (mit aller Streckenmechanik: Verkehr, Pressen, Züge, Lawinen, Gezeiten …) zwei Runden lang nur mit dem
// Super-Autopiloten – läuft er ab, wird er sofort neu eingeschaltet (jedes Mal mit 3 s Rechenphase, in der der Profi
// fährt). Zum Vergleich fährt die Profi-KI dieselben zwei Runden allein im selben Host.
//
// „Perfekt“ heißt hier: kein Sturz, keine Treffer durch die Strecke, nie stehen geblieben, kaum Bande – und am Ende
// nicht langsamer als der Profi.
//
// Aufruf (in kart-src/, dauert je Strecke rund eine Minute, mehr bei geteilter CPU):
//   AUTOPILOT_RUNDEN=1 npx vitest run tests/unit/autopilotRunden.test.ts            alle veröffentlichten Strecken
//   AUTOPILOT_RUNDEN=werkshof,talsperre npx vitest run tests/unit/autopilotRunden.test.ts   nur diese (id)

import { afterAll, describe, expect, it } from 'vitest';
import { AI_PRO, botCmd, newBrain } from '../../src/game/ai';
import { HostGame } from '../../src/game/hostGame';
import { BTN_ITEM, ITEM_SUPER, NEUTRAL, forwardSpeed, type Cmd } from '../../src/game/sim';
import { TRACK, setTrack } from '../../src/game/track';
import { RELEASED_TRACKS, TRACK_DEFS } from '../../src/game/tracks';
import { RACE_RUNNING, type FxKind } from '../../src/net/protocol';

const ENV = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const WANT = ENV.AUTOPILOT_RUNDEN ?? '';
const ONLY = WANT === '' || WANT === '1' ? null : WANT.split(',').map((x) => x.trim());
const LAPS = 2;
/** Suchschritte je Tick wie auf einem schnellen Rechner (rund 3 ms je Tick, vgl. autopilot.test.ts). */
const STEPS = 1200;

afterAll(() => {
  setTrack(0);
});

interface Lauf {
  seconds: number;
  finished: boolean;
  falls: number;
  hits: number;
  walls: number;
  /** Sekunden mit weniger als 4 m/s nach dem Start (Hängenbleiben, Warten). */
  stand: number;
  /** Wie oft der Autopilot eingeschaltet wurde (nur gelungene Einschaltungen). */
  activations: number;
  /** Sekunden, in denen der Autopilot aus war und sich nicht einschalten ließ (etwa in einer Seifenblase: dort wirkt kein
   * Item). Früher zählte jeder dieser Ticks als Einschaltung. */
  refused: number;
}

/** Zwei Runden allein im Host: mit Autopilot (auto) oder mit dem Profi-Gehirn als eigener Eingabe. */
function lauf(ti: number, auto: boolean): Lauf {
  setTrack(ti);
  const host = new HostGame(0, { laps: LAPS });
  host.setRoster([0], false);
  host.autoBudgetSteps = STEPS;
  const count: Partial<Record<FxKind, number>> = {};
  host.onFx = (slot, kind) => {
    if (slot === 0) count[kind] = (count[kind] ?? 0) + 1;
  };
  host.newRace();
  let guard = 0;
  while (host.phase !== RACE_RUNNING && guard++ < 60 * 30) host.step(NEUTRAL);
  const me = host.authoritative(0)!;
  const brain = newBrain(0, AI_PRO);
  const limit = LAPS * 120 * 60;
  let stand = 0;
  let activations = 0;
  let refused = 0;
  let ticks = 0;
  let finished = false;
  for (; ticks < limit; ticks++) {
    let cmd: Cmd = NEUTRAL;
    const press = auto && me.auto === 0;
    if (auto) {
      if (press) {
        host.giveItem(0, ITEM_SUPER);
        cmd = { steer: 0, buttons: BTN_ITEM };
      }
    } else {
      cmd = botCmd(me, brain, [], true, { tick: host.tick, time: host.tick - host.goTick, place: 1, smoke: false });
    }
    host.step(cmd);
    if (press) {
      if (me.auto > 0) activations++;
      else refused++;
    }
    if (ticks > 180 && forwardSpeed(me) < 4) stand++;
    if ((count.finish ?? 0) > 0) {
      finished = true;
      break;
    }
  }
  return {
    seconds: ticks / 60,
    finished,
    falls: count.fall ?? 0,
    hits: count.hit ?? 0,
    walls: count.wall ?? 0,
    stand: stand / 60,
    activations,
    refused: refused / 60,
  };
}

const zeilen: string[] = [];

describe.skipIf(WANT === '')('Autopilot über ganze Runden (Messlauf)', () => {
  afterAll(() => {
    console.log(`Autopilot, ${LAPS} Runden je Strecke (Autopilot | Profi):\n${zeilen.join('\n')}`);
  });

  for (let ti = 0; ti < RELEASED_TRACKS; ti++) {
    const def = TRACK_DEFS[ti];
    if (ONLY && !ONLY.includes(def.id) && !ONLY.includes(String(ti))) continue;
    it(`${def.name}: ${LAPS} Runden ohne Sturz, ohne Treffer, ohne Hängenbleiben, nicht langsamer als der Profi`, { timeout: 30 * 60 * 1000 }, () => {
      const a = lauf(ti, true);
      const p = lauf(ti, false);
      const name = TRACK.def.name;
      zeilen.push(
        `${name.padEnd(20)} ${a.seconds.toFixed(1).padStart(6)} s | ${p.seconds.toFixed(1).padStart(6)} s  (${(a.seconds - p.seconds >= 0 ? '+' : '') + (a.seconds - p.seconds).toFixed(1)} s) · Stürze ${a.falls} | ${p.falls} · Treffer ${a.hits} | ${p.hits} · Bande ${a.walls} | ${p.walls} · Stand ${a.stand.toFixed(1)} | ${p.stand.toFixed(1)} s · eingeschaltet ${a.activations}× (gesperrt ${a.refused.toFixed(1)} s)`,
      );
      expect(a.finished, `${name}: nicht ins Ziel gekommen`).toBe(true);
      expect(a.falls, `${name}: Stürze`).toBe(0);
      expect(a.hits, `${name}: Treffer durch die Strecke`).toBe(0);
      expect(a.stand, `${name}: Sekunden unter 4 m/s`).toBeLessThan(1);
      expect(a.walls, `${name}: Bandenkontakte`).toBeLessThanOrEqual(LAPS * 2);
      expect(a.seconds, `${name}: langsamer als der Profi`).toBeLessThanOrEqual(p.seconds + 0.5);
      // Ein Super-Autopilot läuft 30 s: Mehr als drei Einschaltungen je Runde (plus Reserve) hieße, dass er vorzeitig endet.
      expect(a.activations, `${name}: Autopilot zu oft eingeschaltet`).toBeLessThanOrEqual(LAPS * 3 + 2);
    });
  }
});
