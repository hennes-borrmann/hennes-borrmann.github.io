// Autopilot (Item): Zehn Sekunden lenkt, bremst und driftet die KI für den Fahrer – wie der Profi auf der Ideallinie, mit
// Drift-Turbos auch auf breiten Geraden, über die Boost-Felder, auf dem schnellsten Weg, und er überholt mit Abstand.
// Schneller als das Kart fahren kann, wird es nicht; Items setzt er nicht ein. (sim.ts: ITEM_AUTO, KartState.auto;
// ai.ts: newAutoBrain, autoCmd; hostGame.ts/clientGame.ts: wer die Eingaben rechnet; protocol.ts.)

import { afterAll, describe, expect, it } from 'vitest';
import { AI_PRO, autoCmd, botCmd, botSpeed, newAutoBrain, newBrain, type BotBrain } from '../../src/game/ai';
import {
  AUTO_TICKS,
  BTN_GAS,
  BTN_ITEM,
  EV_FALL,
  ITEM_AUTO,
  ITEM_BOOST,
  ITEM_COUNT,
  ITEM_NONE,
  NEUTRAL,
  V_MAX,
  copyState,
  forwardSpeed,
  gridState,
  newState,
  stepKart,
  type KartState,
} from '../../src/game/sim';
import { TRACK, TRACK_COUNT, addProgress, buildTrack, progDelta, proj, projectOnTrack, rightX, rightZ, setTrack, trackHeading, useTrack, type Track } from '../../src/game/track';
import { HostGame } from '../../src/game/hostGame';
import { RACE_RUNNING, decodeSnapshot, encodeSnapshot } from '../../src/net/protocol';

afterAll(() => {
  setTrack(0);
});

const ENV = { canDrive: true, speedFactor: 1, time: 0 };

function placeAt(s: KartState, seg: number, lat = 0, v = 0): void {
  const t = TRACK;
  s.seg = seg;
  s.x = t.px[seg] + rightX(t, seg) * lat;
  s.z = t.pz[seg] + rightZ(t, seg) * lat;
  s.y = t.py[seg] + lat * t.bank[seg];
  s.heading = trackHeading(t, seg);
  s.vx = Math.sin(s.heading) * v;
  s.vz = Math.cos(s.heading) * v;
  s.vy = 0;
  s.flags = 0;
}

/** Prüfstrecke: langes Oval, zwei 600 m lange, breite Geraden. */
function longOval(): Track {
  return buildTrack({
    id: 'langoval',
    name: 'Langes Oval',
    theme: 'werkshof',
    blurb: '',
    grade: 1,
    points: [
      [0, 0, 0],
      [0, 200, 0],
      [0, 400, 0],
      [0, 600, 0],
      [45, 650, 0],
      [90, 600, 0],
      [90, 300, 0],
      [90, 0, 0],
      [45, -50, 0],
    ],
    roadHalf: 6.5,
    shoulder: 3,
    startAt: 0,
    laps: 1,
    surface: 'asphalt',
    pads: [],
    boxRows: [],
  });
}

/** Drei Runden allein mit diesem Gehirn (mit Streckenmechanik): Zeit ab „Los“ und Zahl der Stürze. */
function race(brain: BotBrain, slot: number): { time: number; falls: number } {
  const s = gridState(0, slot);
  let progress = progDelta(TRACK, 0, s.seg);
  let falls = 0;
  for (let tick = 1; tick < 3 * 150 * 60; tick++) {
    const before = s.seg;
    const ctx = { tick, time: tick, place: 1, smoke: false };
    const cmd = brain.auto ? autoCmd(s, brain, [], true, ctx, NEUTRAL) : botCmd(s, brain, [], true, ctx);
    if (stepKart(s, cmd, { canDrive: true, speedFactor: brain.auto ? 1 : botSpeed(brain, brain.skill), time: tick }) & EV_FALL) falls++;
    progress = addProgress(TRACK, progress, before, s.seg);
    if (progress >= 3 * TRACK.n) return { time: tick / 60, falls };
  }
  return { time: Infinity, falls };
}

describe('Autopilot', () => {
  it('Item: übernimmt AUTO_TICKS lang (10 s), zählt herunter, ein zweiter bleibt aufgehoben', () => {
    setTrack(0);
    expect(ITEM_COUNT).toBe(17);
    expect(AUTO_TICKS).toBe(600);
    const s = gridState(0);
    s.item = ITEM_AUTO;
    stepKart(s, { steer: 0, buttons: BTN_GAS | BTN_ITEM }, ENV);
    expect(s.item).toBe(ITEM_NONE);
    expect(s.auto).toBe(AUTO_TICKS);
    for (let i = 0; i < 100; i++) stepKart(s, { steer: 0, buttons: BTN_GAS }, ENV);
    expect(s.auto).toBe(AUTO_TICKS - 100);
    s.item = ITEM_AUTO;
    stepKart(s, { steer: 0, buttons: BTN_GAS | BTN_ITEM }, ENV);
    expect(s.item).toBe(ITEM_AUTO);
    for (let i = 0; i < AUTO_TICKS; i++) stepKart(s, NEUTRAL, ENV);
    expect(s.auto).toBe(0);
  });

  it('Eingabe: Lenkung, Gas, Drift aus der KI – die Item-Taste bleibt beim Fahrer, eigene Items setzt er nicht ein', () => {
    setTrack(0);
    const s = gridState(0);
    for (let i = 0; i < 30; i++) stepKart(s, { steer: 0, buttons: BTN_GAS }, ENV);
    s.item = ITEM_BOOST;
    const b = newAutoBrain(0);
    let pressed = 0;
    for (let i = 0; i < 900; i++) {
      const c = autoCmd(s, b, [], true, { tick: i, time: i, place: 1, smoke: false }, NEUTRAL);
      if (c.buttons & BTN_ITEM) pressed++;
      expect(c.buttons & BTN_GAS || forwardSpeed(s) > 5).toBeTruthy();
      stepKart(s, c, ENV);
    }
    expect(pressed).toBe(0);
    expect(s.item).toBe(ITEM_BOOST);
    const c = autoCmd(s, b, [], true, { tick: 900, time: 900, place: 1, smoke: false }, { steer: -127, buttons: BTN_ITEM });
    expect(c.buttons & BTN_ITEM).toBeTruthy();
  });

  it('Drift auf breiter Gerade: holt Mini-Turbos ohne Kurve, bleibt in der Fahrbahn und ist schneller als der Profi', () => {
    useTrack(longOval());
    const run = (brain: BotBrain): { way: number; turbos: number; worst: number } => {
      const s = gridState(0);
      placeAt(s, 10, 0, V_MAX);
      let progress = progDelta(TRACK, 0, s.seg);
      let turbos = 0;
      let worst = 0;
      for (let tick = 0; tick < 600; tick++) {
        const before = s.seg;
        const charge = s.driftCharge;
        const ctx = { tick, time: tick, place: 1, smoke: false };
        stepKart(s, brain.auto ? autoCmd(s, brain, [], true, ctx, NEUTRAL) : botCmd(s, brain, [], true, ctx), ENV);
        if (charge > 0 && s.driftCharge === 0 && s.boost > 0) turbos++;
        progress = addProgress(TRACK, progress, before, s.seg);
        projectOnTrack(TRACK, s.x, s.z, s.seg);
        if (s.seg < 560) worst = Math.max(worst, Math.abs(proj.lat));
      }
      return { way: progress * TRACK.step, turbos, worst };
    };
    const auto = run(newAutoBrain(0));
    const pro = run({ ...newBrain(0, AI_PRO), line: 0 });
    console.log(`Gerade 10 s: Autopilot ${auto.way.toFixed(1)} m (${auto.turbos} Turbos, bis ${auto.worst.toFixed(1)} m neben der Mitte), Profi ${pro.way.toFixed(1)} m (${pro.turbos} Turbos)`);
    expect(auto.turbos).toBeGreaterThanOrEqual(2);
    expect(auto.worst).toBeLessThan(TRACK.rh[100] - 0.9);
    expect(auto.way).toBeGreaterThan(pro.way + 8);
  });

  it('überholt einen langsamen Fahrer auf seiner Linie, ohne ihn zu berühren', () => {
    useTrack(longOval());
    for (const lat of [0, -3, 3]) {
      const s = gridState(0);
      placeAt(s, 10, 0, V_MAX);
      const o = gridState(1);
      placeAt(o, 45, lat, 12);
      const b = newAutoBrain(0);
      let closest = Infinity;
      for (let tick = 0; tick < 420; tick++) {
        projectOnTrack(TRACK, o.x, o.z, o.seg);
        const keep = Math.round(Math.max(-1, Math.min(1, (lat - proj.lat) * 0.3)) * 127);
        stepKart(o, { steer: keep, buttons: forwardSpeed(o) < 12 ? BTN_GAS : 0 }, ENV);
        stepKart(s, autoCmd(s, b, [o], true, { tick, time: tick, place: 2, smoke: false }, NEUTRAL), ENV);
        closest = Math.min(closest, Math.hypot(s.x - o.x, s.z - o.z));
      }
      console.log(`Überholen (langsamer Fahrer bei ${lat} m): geringster Abstand ${closest.toFixed(2)} m`);
      expect(closest).toBeGreaterThan(2.1);
      expect(s.seg).toBeGreaterThan(o.seg + 20);
    }
  });

  it('auf allen Strecken: drei Runden ohne Absturz und so schnell wie der Profi oder schneller', { timeout: 300000 }, () => {
    const rows: string[] = [];
    const results: { name: string; auto: { time: number; falls: number }; pro: { time: number; falls: number } }[] = [];
    for (let ti = 0; ti < TRACK_COUNT; ti++) {
      setTrack(ti);
      const auto = race(newAutoBrain(0), 0);
      const pro = race(newBrain(0, AI_PRO), 0);
      rows.push(`${TRACK.def.name.padEnd(20)} Autopilot ${auto.time.toFixed(1)} s (${auto.falls} Stürze) · Profi ${pro.time.toFixed(1)} s (${pro.falls})`);
      results.push({ name: TRACK.def.name, auto, pro });
    }
    console.log(rows.join('\n'));
    for (const { name, auto, pro } of results) {
      expect(auto.time, name).toBeLessThan(Infinity);
      expect(auto.falls, name).toBeLessThanOrEqual(pro.falls);
      expect(auto.time, name).toBeLessThan(pro.time + 1.5);
    }
  });

  it('Host: die KI und der eigene Fahrer fahren mit Autopilot; der Snapshot trägt ihn und Item 16 mit', () => {
    setTrack(0);
    const host = new HostGame(0);
    host.setRoster([0], true);
    host.newRace();
    while (host.phase !== RACE_RUNNING) host.step(NEUTRAL);
    for (let i = 0; i < 60; i++) host.step({ steer: 0, buttons: BTN_GAS });
    // Der eigene Fahrer schaltet ihn ein und lässt dann alles los: Das Kart fährt trotzdem weiter.
    host.giveItem(0, ITEM_AUTO);
    host.step({ steer: 0, buttons: BTN_ITEM });
    const me = host.authoritative(0)!;
    expect(me.auto).toBeGreaterThan(AUTO_TICKS - 3);
    const from = me.seg;
    for (let i = 0; i < 300; i++) host.step(NEUTRAL);
    expect(forwardSpeed(me)).toBeGreaterThan(15);
    expect(me.seg).toBeGreaterThan(from + 110);
    // Die KI setzt ihn auch ein.
    host.giveItem(1, ITEM_AUTO);
    let botAuto = 0;
    for (let i = 0; i < 200; i++) {
      host.step(NEUTRAL);
      botAuto = Math.max(botAuto, host.authoritative(1)!.auto);
    }
    expect(botAuto).toBeGreaterThan(0);
    // Snapshot: Restzeit und die Item-Nummer 16 (fünftes Bit) kommen heil an.
    const st = copyState(newState(), me);
    st.auto = 437;
    st.item = ITEM_AUTO;
    st.nextItem = ITEM_AUTO;
    const snap = decodeSnapshot(
      new DataView(
        encodeSnapshot({ tick: 1, raceId: 1, phase: RACE_RUNNING, goTick: 0, laps: 1, boxes: 0, track: 0, karts: [{ slot: 0, bot: false, ptick: 1, ack: 1, state: st, lap: 1, place: 1, finished: false, finishTicks: 0 }], things: [] }),
      ),
    )!;
    expect([snap.karts[0].state.auto, snap.karts[0].state.item, snap.karts[0].state.nextItem]).toEqual([437, ITEM_AUTO, ITEM_AUTO]);
  });

  it('Verteilung: auf jedem Platz zu haben, nach hinten häufiger', () => {
    setTrack(0);
    const host = new HostGame(0);
    host.setRoster([0, 1, 2, 3], false);
    host.newRace();
    const pick = (host as unknown as { pickItem(place: number, count: number): number }).pickItem.bind(host);
    const share = (place: number): number => {
      let n = 0;
      for (let i = 0; i < 6000; i++) if (pick(place, 4) === ITEM_AUTO) n++;
      return n / 6000;
    };
    const s = [1, 2, 3, 4].map(share);
    console.log(`Autopilot je Platz: ${s.map((x) => (x * 100).toFixed(1) + ' %').join(' · ')}`);
    expect(s[0]).toBeGreaterThan(0.015);
    for (let i = 1; i < 4; i++) expect(s[i]).toBeGreaterThan(s[i - 1]);
    expect(s[3]).toBeLessThan(0.12);
  });
});
