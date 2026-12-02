// Autopilot (Item): Zehn Sekunden (Super-Autopilot: 30 Sekunden) fährt der Computer für den Fahrer. Er plant laufend
// (planner.ts) mit der Spielphysik die Eingaben, mit denen das Kart am weitesten vorn ist – zehn Sekunden voraus, samt
// pendelnder Hindernisse und der anderen Karts; als Rückgrat dient der Profi mit den Autopilot-Regeln (ai.ts:
// newAutoBrain – überholt mit Abstand, driftet auf breiten Geraden). Schneller als das Kart fahren kann, wird es nicht;
// Items setzt er nicht ein. (sim.ts: ITEM_AUTO, KartState.auto; hostGame.ts/clientGame.ts: wer die Eingaben rechnet;
// protocol.ts.)

import { afterAll, describe, expect, it } from 'vitest';
import { AI_PRO, botCmd, newAutoBrain, newBrain, type BotBrain } from '../../src/game/ai';
import { AutoPilot } from '../../src/game/planner';
import { TRACK_DEFS } from '../../src/game/tracks';
import {
  AUTO_CALC_TICKS,
  AUTO_PLAN_TICKS,
  AUTO_TICKS,
  ITEM_SUPER,
  SUPER_TICKS,
  ITEM_TOP,
  BTN_GAS,
  BTN_ITEM,
  BOX_RADIUS,
  EV_FALL,
  EV_WALL,
  HAZARD_RADIUS,
  KART_RADIUS,
  ITEM_AUTO,
  ITEM_BOOST,
  ITEM_COUNT,
  ITEM_NONE,
  NEUTRAL,
  V_MAX,
  copyState,
  forwardSpeed,
  gridState,
  hitKart,
  newState,
  stepKart,
  type KartState,
} from '../../src/game/sim';
import {
  TRACK,
  TRACK_COUNT,
  addProgress,
  buildTrack,
  hazardLat,
  progDelta,
  proj,
  projectOnTrack,
  rightX,
  rightZ,
  segDelta,
  setTrack,
  trackHeading,
  useTrack,
  walk,
  type Track,
} from '../../src/game/track';
import { HostGame, isTester } from '../../src/game/hostGame';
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

/** Startpunkte auf der Strecke: Der Autopilot-Profi fährt los, alle 25 s wird ein Stand genommen (mit Rennzeit). */
function starts(count: number): { s: KartState; time: number }[] {
  const s = gridState(0);
  const b = newAutoBrain(0);
  const out: { s: KartState; time: number }[] = [];
  for (let tick = 1; out.length < count && tick < 200 * 60; tick++) {
    stepKart(s, botCmd(s, b, [], true, { tick, time: tick, place: 1, smoke: false }), { canDrive: true, speedFactor: 1, time: tick });
    if (tick % 1500 === 0) out.push({ s: copyState(newState(), s), time: tick });
  }
  return out;
}

/** Ein Tick wie auf dem Host: stepKart, dazu die pendelnden Hindernisse (hostGame: stepItems). true = getroffen. */
function hostStep(s: KartState, c: { steer: number; buttons: number }, time: number, tick: number): { ev: number; hit: boolean } {
  const ev = stepKart(s, c, { canDrive: true, speedFactor: 1, time });
  const t = TRACK;
  let hit = false;
  for (const h of t.hazards) {
    const lat = hazardLat(h, tick);
    const hy = t.py[h.seg] + lat * t.bank[h.seg];
    if (Math.abs(s.y - hy) > 1.6) continue;
    if (Math.hypot(s.x - t.px[h.seg] - rightX(t, h.seg) * lat, s.z - t.pz[h.seg] - rightZ(t, h.seg) * lat) < HAZARD_RADIUS + KART_RADIUS && hitKart(s) !== 0) hit = true;
  }
  return { ev, hit };
}

/**
 * Zehn Sekunden Autopilot ab diesem Stand: mit dem Planer (budget Schritte je Tick) oder nur mit dem Profi-Gehirn. Danach
 * (Übergabe) fährt noch zwei Sekunden lang der Profi weiter: Stürze und Bande dort zählen extra (afterFalls, afterWalls).
 */
function tenSeconds(
  from: { s: KartState; time: number },
  budget: number,
): { meters: number; falls: number; plans: number; turbos: number; walls: number; box: boolean; afterFalls: number; afterWalls: number } {
  const s = copyState(newState(), from.s);
  s.auto = AUTO_TICKS;
  const pilot = new AutoPilot(0);
  const brain = newAutoBrain(0);
  let prog = 0;
  let falls = 0;
  let turbos = 0;
  let walls = 0;
  let box = false;
  for (let k = 0; k < AUTO_TICKS; k++) {
    const time = from.time + k;
    const ctx = { tick: time, time, place: 1, smoke: false };
    const c = budget > 0 ? pilot.cmd(s, [], true, ctx, NEUTRAL, 1, { steps: budget }) : botCmd(s, brain, [], true, ctx);
    const before = s.seg;
    const charge = s.driftCharge;
    const { ev } = hostStep(s, c, time, time);
    if (ev & EV_FALL) falls++;
    if (ev & EV_WALL) walls++;
    if (charge > 0 && s.driftDir === 0 && s.boost > 0) turbos++;
    prog = addProgress(TRACK, prog, before, s.seg);
    // Durch eine Item-Kiste gefahren? (wie hostGame: stepItems)
    for (const b of TRACK.boxes) if (Math.abs(segDelta(TRACK, b.seg, s.seg)) <= 6 && Math.abs(s.y - b.y) <= 2.5 && Math.hypot(s.x - b.x, s.z - b.z) < BOX_RADIUS) box = true;
  }
  let afterFalls = 0;
  let afterWalls = 0;
  const next = newAutoBrain(0);
  for (let k = AUTO_TICKS; k < AUTO_TICKS + 120; k++) {
    const time = from.time + k;
    const { ev } = hostStep(s, botCmd(s, next, [], true, { tick: time, time, place: 1, smoke: false }), time, time);
    if (ev & EV_FALL) afterFalls++;
    if (ev & EV_WALL) afterWalls++;
  }
  return { meters: prog * TRACK.step, falls, plans: pilot.planner.stats.plans, turbos, walls, box, afterFalls, afterWalls };
}

describe('Autopilot', () => {
  it('Item: übernimmt AUTO_TICKS lang (3 s Weg berechnen + 10 s Plan), zählt herunter, ein zweiter bleibt aufgehoben', () => {
    setTrack(0);
    expect(ITEM_COUNT).toBe(18);
    expect([AUTO_CALC_TICKS, AUTO_PLAN_TICKS, AUTO_TICKS]).toEqual([180, 600, 780]);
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
    s.auto = AUTO_TICKS;
    const pilot = new AutoPilot(0);
    let pressed = 0;
    for (let i = 0; i < 500; i++) {
      const c = pilot.cmd(s, [], true, { tick: i, time: i, place: 1, smoke: false }, NEUTRAL, 1, { steps: 1500 });
      if (c.buttons & BTN_ITEM) pressed++;
      stepKart(s, c, ENV);
    }
    expect(pressed).toBe(0);
    expect(s.item).toBe(ITEM_BOOST);
    expect(forwardSpeed(s)).toBeGreaterThan(15);
    const c = pilot.cmd(s, [], true, { tick: 500, time: 500, place: 1, smoke: false }, { steer: -127, buttons: BTN_ITEM }, 1, { steps: 1500 });
    expect(c.buttons & BTN_ITEM).toBeTruthy();
  });

  it('Rückgrat (Profi mit Autopilot-Regeln) – Drift auf breiter Gerade: holt Mini-Turbos ohne Kurve, bleibt in der Fahrbahn', () => {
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
        stepKart(s, botCmd(s, brain, [], true, ctx), ENV);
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

  it('Rückgrat – überholt einen langsamen Fahrer auf seiner Linie, ohne ihn zu berühren', () => {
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
        stepKart(s, botCmd(s, b, [o], true, { tick, time: tick, place: 2, smoke: false }), ENV);
        closest = Math.min(closest, Math.hypot(s.x - o.x, s.z - o.z));
      }
      console.log(`Überholen (langsamer Fahrer bei ${lat} m): geringster Abstand ${closest.toFixed(2)} m`);
      expect(closest).toBeGreaterThan(2.1);
      expect(s.seg).toBeGreaterThan(o.seg + 20);
    }
  });

  it('Planer auf allen Strecken: 3 + 10 Sekunden ohne Sturz, nie spürbar langsamer als der Profi, im Schnitt deutlich weiter, viele Mini-Turbos, kaum Wand; übergibt so, dass es danach weitergeht', { timeout: 600000 }, () => {
    const rows: string[] = [];
    let gain = 0;
    let n = 0;
    const sum = { turbos: 0, proTurbos: 0, walls: 0, proWalls: 0, boxes: 0, proBoxes: 0, afterFalls: 0, afterWalls: 0 };
    for (let ti = 0; ti < TRACK_COUNT; ti++) {
      setTrack(ti);
      const cells: string[] = [];
      for (const from of starts(4)) {
        const pro = tenSeconds(from, 0);
        // (Rechenzeit wie im Spiel auf einem schnellen Rechner: rund 3 ms je Tick ≈ 1200 Schritte.)
        const plan = tenSeconds(from, 1200);
        cells.push(`${(plan.meters - pro.meters >= 0 ? '+' : '') + (plan.meters - pro.meters).toFixed(0)} m${plan.falls ? ' STURZ' : ''}`);
        expect(plan.falls, TRACK.def.name).toBe(0);
        expect(plan.meters, TRACK.def.name).toBeGreaterThan(pro.meters - 4);
        gain += plan.meters - pro.meters;
        n++;
        sum.turbos += plan.turbos;
        sum.proTurbos += pro.turbos;
        sum.walls += plan.walls;
        sum.proWalls += pro.walls;
        if (plan.box) sum.boxes++;
        if (pro.box) sum.proBoxes++;
        sum.afterFalls += plan.afterFalls;
        sum.afterWalls += plan.afterWalls;
      }
      rows.push(`${TRACK.def.name.padEnd(20)} ${cells.join('  ')}`);
    }
    console.log(
      `Planer gegen Profi, je 13 s:\n${rows.join('\n')}\nim Schnitt ${(gain / n).toFixed(1)} m weiter · Mini-Turbos ${sum.turbos} (Profi ${sum.proTurbos}) · Wand-Ticks ${sum.walls} (Profi ${sum.proWalls}) · mit Kiste ${sum.boxes} (Profi ${sum.proBoxes}) von ${n} · nach der Übergabe (2 s Profi): Stürze ${sum.afterFalls}, Wand-Ticks ${sum.afterWalls}`,
    );
    expect(gain / n).toBeGreaterThan(50);
    // Er reiht Mini-Turbos aneinander (Drift kurz lösen, gleich wieder ansetzen – in Kurven zur selben Seite, auf breiter
    // Strecke im Zickzack) – viel öfter als der Profi.
    expect(sum.turbos).toBeGreaterThan(sum.proTurbos * 8);
    // Item-Kisten sammelt er unterwegs ein (ohne Item in der Hand) – öfter als der Profi.
    expect(sum.boxes).toBeGreaterThan(sum.proBoxes);
    // Und nicht auf Kosten der Bande.
    expect(sum.walls).toBeLessThanOrEqual(sum.proWalls + n / 4);
    // Übergabe (Nachlauf): Er holt in den letzten Schritten keine Meter mehr heraus, wenn das Kart danach stürzt oder an die
    // Bande prallt – wer dann fährt, übernimmt es in einem Stand, aus dem es weitergeht.
    expect(sum.afterFalls).toBe(0);
    expect(sum.afterWalls).toBeLessThanOrEqual(n / 10);
  });

  it('Planer: zu Beginn der Rechenphase fährt der Profi und die Bahn wächst nach vorn; danach steht der ganze Plan', () => {
    setTrack(0);
    const [from] = starts(1);
    const s = copyState(newState(), from.s);
    s.auto = AUTO_TICKS;
    const pilot = new AutoPilot(0);
    const brain = newAutoBrain(0);
    const ghost = copyState(newState(), from.s);
    const path: number[] = [];
    const lengths: number[] = [];
    for (let k = 0; k < AUTO_CALC_TICKS + 30; k++) {
      const time = from.time + k;
      const ctx = { tick: time, time, place: 1, smoke: false };
      const c = pilot.cmd(s, [], true, ctx, NEUTRAL, 1, { steps: 1200 });
      // In den ersten zwei Dritteln der Rechenphase genau die Eingaben des Profis (mit Autopilot-Regeln) – danach darf der
      // Planer schon übernehmen, wenn seine Suche weit genug voraus ist.
      if (k < AUTO_CALC_TICKS * 0.6) {
        const p = botCmd(ghost, brain, [], true, ctx);
        expect([c.steer, c.buttons]).toEqual([p.steer, p.buttons & ~BTN_ITEM]);
        stepKart(ghost, p, { canDrive: true, speedFactor: 1, time });
      }
      stepKart(s, c, { canDrive: true, speedFactor: 1, time });
      if (k % 30 === 0) lengths.push(pilot.planner.path(path).length / 4);
      // Die Bahn beginnt beim Kart.
      if (path.length > 0 && k % 30 === 0) expect(Math.hypot(path[0] - s.x, path[2] - s.z)).toBeLessThan(6);
    }
    console.log(`Punkte der Bahn alle 0,5 s: ${lengths.join(', ')}`);
    expect(pilot.planner.stats.done).toBe(true);
    expect(lengths[1]).toBeLessThan(lengths[5]);
    expect(lengths[lengths.length - 1]).toBeGreaterThan(100);
  });

  it('Planer: dieselbe Rechenmenge ergibt dieselben Eingaben; nach einem Rempler plant er vom neuen Stand aus neu', () => {
    setTrack(0);
    const [from] = starts(1);
    const drive = (bump: boolean): { cmds: string; plans: number } => {
      const s = copyState(newState(), from.s);
      s.auto = AUTO_TICKS;
      const pilot = new AutoPilot(0);
      const out: number[] = [];
      for (let k = 0; k < 200; k++) {
        const time = from.time + k;
        const c = pilot.cmd(s, [], true, { tick: time, time, place: 1, smoke: false }, NEUTRAL, 1, { steps: 800 });
        out.push(c.steer, c.buttons);
        stepKart(s, c, { canDrive: true, speedFactor: 1, time });
        if (bump && k === 95) s.vx += 4;
      }
      return { cmds: out.join(','), plans: pilot.planner.stats.plans };
    };
    const a = drive(false);
    expect(drive(false).cmds).toBe(a.cmds);
    expect(a.plans).toBe(1);
    expect(drive(true).plans).toBeGreaterThan(1);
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

  it('Planer driftet auf breiter Gerade im Zickzack (Turbo an Turbo) – nahe an dem, was die Physik hergibt', { timeout: 120000 }, () => {
    useTrack(longOval());
    const run = (plan: boolean): { meters: number; turbos: number; walls: number } => {
      const s = gridState(0);
      placeAt(s, 10, 0, V_MAX);
      s.auto = AUTO_TICKS;
      const pilot = new AutoPilot(0);
      const brain = newAutoBrain(0);
      let prog = 0;
      let turbos = 0;
      let walls = 0;
      for (let k = 0; k < AUTO_TICKS; k++) {
        const ctx = { tick: k, time: k, place: 1, smoke: false };
        const c = plan ? pilot.cmd(s, [], true, ctx, NEUTRAL, 1, { steps: 1200 }) : botCmd(s, brain, [], true, ctx);
        const charge = s.driftCharge;
        const before = s.seg;
        if (stepKart(s, c, ENV) & EV_WALL) walls++;
        if (charge > 0 && s.driftDir === 0 && s.boost > 0) turbos++;
        if (k >= AUTO_CALC_TICKS) prog = addProgress(TRACK, prog, before, s.seg);
      }
      return { meters: prog * TRACK.step, turbos, walls };
    };
    const plan = run(true);
    const pro = run(false);
    console.log(`Gerade, 10 s Plan: Planer ${plan.meters.toFixed(0)} m (${plan.turbos} Turbos, ${plan.walls} Wand-Ticks), Profi ${pro.meters.toFixed(0)} m (${pro.turbos} Turbos)`);
    // Dauerhaft im Schub wären es rund 330 m (gemessen mit einem festen Zickzack-Muster); geradeaus ohne Drift gut 260 m.
    expect(plan.meters).toBeGreaterThan(pro.meters + 25);
    expect(plan.turbos).toBeGreaterThanOrEqual(12);
    expect(plan.walls).toBe(0);
  });

  it('Planer weicht pendelnden Hindernissen aus (Krabbe, Container, Gondel …) – zu jedem Zeitpunkt der Pendelbewegung', { timeout: 300000 }, () => {
    const rows: string[] = [];
    let hits = 0;
    let proHits = 0;
    for (let ti = 0; ti < TRACK_COUNT; ti++) {
      setTrack(ti);
      const t = TRACK;
      const h = t.hazards[0];
      if (!h) continue;
      // Anfahrt aus gut 200 m – nach den drei Sekunden Rechenphase fährt der Plan; drei Phasen der Pendelbewegung.
      const at = walk(t, h.seg, -Math.round(200 / t.step));
      const cells: string[] = [];
      for (let phase = 0; phase < 3; phase++) {
        const t0 = 5000 + Math.round((phase * h.period) / 3);
        const run = (plan: boolean): number => {
          const s = gridState(0);
          placeAt(s, at, 0, 24);
          s.auto = AUTO_TICKS;
          const pilot = new AutoPilot(0);
          const brain = newAutoBrain(0);
          let n = 0;
          for (let k = 0; k < 600; k++) {
            const tick = t0 + k;
            const ctx = { tick, time: tick, place: 1, smoke: false };
            const c = plan ? pilot.cmd(s, [], true, ctx, NEUTRAL, 1, { steps: 1200 }) : botCmd(s, brain, [], true, ctx);
            if (hostStep(s, c, tick, tick).hit) n++;
          }
          return n;
        };
        const plan = run(true);
        const pro = run(false);
        hits += plan;
        proHits += pro;
        cells.push(`${plan}/${pro}`);
      }
      rows.push(`${t.def.name}: ${cells.join(' ')}`);
    }
    console.log(`Treffer durch Hindernisse (Planer/Profi): ${rows.join(' · ')}`);
    expect(hits).toBe(0);
  });

  it('Planer weicht auch in der Rechenphase aus: Würde der Profi dort getroffen, endet sie früher (Notausgang)', { timeout: 300000 }, () => {
    const rows: string[] = [];
    let hits = 0;
    let proHits = 0;
    for (let ti = 0; ti < TRACK_COUNT; ti++) {
      setTrack(ti);
      const t = TRACK;
      const h = t.hazards[0];
      if (!h) continue;
      // Anfahrt aus 40 bzw. 80 m: Das Hindernis kommt, solange in der Rechenphase eigentlich noch der Profi fährt.
      const cells: string[] = [];
      for (const dist of [40, 80]) {
        const at = walk(t, h.seg, -Math.round(dist / t.step));
        for (let phase = 0; phase < 3; phase++) {
          const t0 = 5000 + Math.round((phase * h.period) / 3);
          const run = (plan: boolean): number => {
            const s = gridState(0);
            placeAt(s, at, 0, 24);
            s.auto = AUTO_TICKS;
            const pilot = new AutoPilot(0);
            const brain = newAutoBrain(0);
            let n = 0;
            for (let k = 0; k < AUTO_CALC_TICKS; k++) {
              const tick = t0 + k;
              const ctx = { tick, time: tick, place: 1, smoke: false };
              const c = plan ? pilot.cmd(s, [], true, ctx, NEUTRAL, 1, { steps: 1200 }) : botCmd(s, brain, [], true, ctx);
              if (hostStep(s, c, tick, tick).hit) n++;
            }
            return n;
          };
          const plan = run(true);
          const pro = run(false);
          hits += plan;
          proHits += pro;
          cells.push(`${plan}/${pro}`);
        }
      }
      rows.push(`${t.def.name}: ${cells.join(' ')}`);
    }
    console.log(`Treffer in der Rechenphase (Planer/Profi): ${rows.join(' · ')}`);
    expect(proHits).toBeGreaterThan(0);
    expect(hits).toBe(0);
  });

  it('Planer überholt einen langsamen Fahrer auf seiner Linie, ohne ihn zu berühren', { timeout: 120000 }, () => {
    useTrack(longOval());
    for (const lat of [0, -3, 3]) {
      const s = gridState(0);
      placeAt(s, 10, 0, V_MAX);
      s.auto = AUTO_TICKS;
      const o = gridState(1);
      placeAt(o, 120, lat, 12);
      const pilot = new AutoPilot(0);
      let closest = Infinity;
      for (let tick = 0; tick < 600; tick++) {
        projectOnTrack(TRACK, o.x, o.z, o.seg);
        const keep = Math.round(Math.max(-1, Math.min(1, (lat - proj.lat) * 0.3)) * 127);
        stepKart(o, { steer: keep, buttons: forwardSpeed(o) < 12 ? BTN_GAS : 0 }, ENV);
        const c = pilot.cmd(s, [o], true, { tick, time: tick, place: 2, smoke: false }, NEUTRAL, 1, { steps: 1200 });
        stepKart(s, c, ENV);
        closest = Math.min(closest, Math.hypot(s.x - o.x, s.z - o.z));
      }
      console.log(`Planer überholt (langsamer Fahrer bei ${lat} m): geringster Abstand ${closest.toFixed(2)} m`);
      expect(closest).toBeGreaterThan(2.1);
      expect(progDelta(TRACK, o.seg, s.seg)).toBeGreaterThan(20);
    }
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
    expect(s[3]).toBeLessThan(0.14);
  });

  it('Super-Autopilot: 3 s Weg berechnen + 30 s Plan; rollend geplant, ohne Sturz (auch im Gleitflug der Talsperre), weiter als der Profi', { timeout: 300000 }, () => {
    expect(SUPER_TICKS).toBe(180 + 1800);
    const s0 = gridState(0);
    s0.item = ITEM_SUPER;
    stepKart(s0, { steer: 0, buttons: BTN_GAS | BTN_ITEM }, ENV);
    expect([s0.item, s0.auto, s0.autoLen]).toEqual([ITEM_NONE, SUPER_TICKS, SUPER_TICKS]);
    const rows: string[] = [];
    for (const ti of [0, 11, TRACK_DEFS.findIndex((d) => d.id === 'talsperre')]) {
      setTrack(ti);
      const [from] = starts(1);
      const run = (plan: boolean): { meters: number; falls: number; plans: number } => {
        const s = copyState(newState(), from.s);
        s.auto = s.autoLen = SUPER_TICKS;
        const pilot = new AutoPilot(0);
        const brain = newAutoBrain(0);
        let prog = 0;
        let falls = 0;
        for (let k = 0; k < SUPER_TICKS; k++) {
          const time = from.time + k;
          const ctx = { tick: time, time, place: 1, smoke: false };
          const c = plan ? pilot.cmd(s, [], true, ctx, NEUTRAL, 1, { steps: 1200 }) : botCmd(s, brain, [], true, ctx);
          const before = s.seg;
          if (hostStep(s, c, time, time).ev & EV_FALL) falls++;
          prog = addProgress(TRACK, prog, before, s.seg);
        }
        return { meters: prog * TRACK.step, falls, plans: pilot.planner.stats.plans };
      };
      const pro = run(false);
      const plan = run(true);
      rows.push(`${TRACK.def.name}: Planer ${plan.meters.toFixed(0)} m, Profi ${pro.meters.toFixed(0)} m`);
      expect(plan.falls, TRACK.def.name).toBe(0);
      expect(plan.meters, TRACK.def.name).toBeGreaterThan(pro.meters + 80);
    }
    console.log(`Super-Autopilot, 33 s: ${rows.join(' · ')}`);
  });

  it('Super-Autopilot: nur auf dem letzten Platz, genau 1 %, zu gleichen Teilen von den drei häufigsten Items', () => {
    setTrack(0);
    const host = new HostGame(0);
    host.setRoster([0, 1, 2, 3], false);
    host.newRace();
    const h = host as unknown as { random: () => number; pickItem(place: number, count: number, behind?: number): number };
    const N = 100000;
    const odds = (place: number, count: number, behind = 0): number[] => {
      const n = new Array<number>(ITEM_COUNT).fill(0);
      let k = 0;
      h.random = () => (k++ + 0.5) / N;
      for (let i = 0; i < N; i++) n[h.pickItem(place, count, behind)]++;
      return n.map((x) => x / N);
    };
    for (const count of [1, 2, 3, 4]) {
      for (let place = 1; place <= count; place++) {
        const o = odds(place, count);
        if (place === count) expect(o[ITEM_SUPER]).toBeCloseTo(0.01, 3);
        else expect(o[ITEM_SUPER]).toBe(0);
      }
    }
    expect(odds(4, 4, 200)[ITEM_SUPER]).toBeCloseTo(0.01, 3);
    // Platz 4: Brummkreisel, Autopilot und Bohrer geben je ein Drittel Prozentpunkt ab.
    const last = odds(4, 4);
    expect(last[ITEM_TOP]).toBeCloseTo(0.122 - 0.0033, 2);
    expect(last[ITEM_AUTO]).toBeCloseTo(0.115 - 0.0033, 2);
  });

  it('Test-Name: wer ihn trägt, bekommt aus jeder Kiste den Super-Autopiloten', () => {
    expect(isTester('Y79kfMPwdxnPuC')).toBe(true);
    expect(isTester(' Y79kfMPwdxnPuC ')).toBe(true);
    expect(isTester('y79kfMPwdxnPuC')).toBe(false);
    expect(isTester('Hennes')).toBe(false);
    expect(isTester('')).toBe(false);
    setTrack(0);
    const host = new HostGame(0);
    host.setRoster([0], true);
    host.nameOf = (slot) => (slot === 0 ? 'Y79kfMPwdxnPuC' : 'KI');
    host.newRace();
    while (host.phase !== RACE_RUNNING) host.step(NEUTRAL);
    // Hennes wird nacheinander auf mehrere Kisten gesetzt – jede bringt den Super-Autopiloten.
    const got: number[] = [];
    for (const box of TRACK.boxes.filter((b) => TRACK.branchOf[b.seg] < 0).slice(0, 6)) {
      projectOnTrack(TRACK, box.x, box.z, box.seg);
      host.debugPlace(0, box.seg * TRACK.step, proj.lat);
      const me = host.authoritative(0)!;
      me.item = ITEM_NONE;
      me.nextItem = ITEM_NONE;
      me.roulette = 0;
      for (let i = 0; i < 3 && me.roulette === 0; i++) host.step(NEUTRAL);
      if (me.roulette > 0) got.push(me.nextItem);
    }
    expect(got.length).toBeGreaterThan(2);
    expect(new Set(got)).toEqual(new Set([ITEM_SUPER]));
  });
});
