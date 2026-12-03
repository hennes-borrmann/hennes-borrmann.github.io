// Abfahrt der Hölle: fahrbar für jede KI-Stärke, drei gleich schnelle Wege, Brücken mit Luft darunter, Raketenkisten
// (PathFeatures.rocketRows; hostGame.ts: rocketBoxItem) – nie eine Rakete für den Ersten.

import { afterAll, describe, expect, it } from 'vitest';
import { AI_EASY, AI_HARD, AI_MEDIUM, botCmd, newBrain } from '../../src/game/ai';
import { HostGame } from '../../src/game/hostGame';
import { BTN_GAS, EV_FALL, ITEM_NONE, ITEM_ROCKET, NEUTRAL, gridState, stepKart, type Cmd } from '../../src/game/sim';
import { EDGE_GAP, TRACK, addProgress, progDelta, rightX, rightZ, segDelta, setTrack } from '../../src/game/track';
import { TRACK_DEFS } from '../../src/game/tracks';
import { RACE_RUNNING } from '../../src/net/protocol';
import { withoutMechanics } from './helpers';

const HOELLE = TRACK_DEFS.findIndex((d) => d.id === 'hoelle');
const GAS: Cmd = { steer: 0, buttons: BTN_GAS };

afterAll(() => {
  setTrack(0);
});

/** Ein KI-Fahrer allein auf der Strecke; route ≥ 0 legt den Weg fest (Bit k = Abzweigung k). */
function lauf(slot: number, level: number, laps: number, route = -1): { lapTimes: number[]; falls: number; onBranch: number[] } {
  const s = gridState(slot);
  const brain = newBrain(slot, level);
  if (route >= 0) {
    brain.route = route;
    brain.routeLock = true;
  }
  let progress = progDelta(TRACK, 0, s.seg);
  const lapTimes: number[] = [];
  const onBranch = TRACK.branches.map(() => 0);
  let lapStart = 0;
  let falls = 0;
  for (let tick = 1; lapTimes.length < laps && tick < laps * 120 * 60; tick++) {
    const cmd = botCmd(s, brain, [], true, { tick, time: tick, place: 1, smoke: false });
    const before = s.seg;
    const ev = stepKart(s, cmd, { canDrive: true, speedFactor: brain.skill, time: tick });
    if (ev & EV_FALL) falls++;
    const b = TRACK.branchOf[s.seg];
    if (b >= 0 && TRACK.twin[s.seg] < 0) onBranch[b]++;
    progress = addProgress(TRACK, progress, before, s.seg);
    if (progress >= (lapTimes.length + 1) * TRACK.n) {
      lapTimes.push((tick - lapStart) / 60);
      lapStart = tick;
    }
  }
  return { lapTimes, falls, onBranch };
}

function runningHost(): HostGame {
  const host = new HostGame(0);
  host.setRoster([0], true);
  host.newRace();
  while (host.phase !== RACE_RUNNING) host.step(NEUTRAL);
  return host;
}

/** Ein Kart an eine Stelle setzen – in Schritten, damit der Rennfortschritt mitzählt. */
function place(host: HostGame, slot: number, meters: number, lat = 0): void {
  const from = host.progressOf(slot) * TRACK.step;
  const n = Math.max(1, Math.ceil(Math.abs(meters - from) / 250));
  for (let i = 1; i <= n; i++) host.debugPlace(slot, from + ((meters - from) * i) / n, lat);
}

describe('Abfahrt der Hölle', () => {
  it('jede KI-Stärke kommt ohne Sturz durch, auch die schwächste in unter 90 s je Runde', () => {
    setTrack(HOELLE);
    const rows: string[] = [];
    for (const level of [AI_EASY, AI_MEDIUM, AI_HARD]) {
      for (let slot = 0; slot < 4; slot++) {
        const r = lauf(slot, level, 2);
        rows.push(`Stärke ${level} F${slot + 1}: ${r.lapTimes.map((x) => x.toFixed(1)).join(' / ')} s`);
        expect(r.lapTimes.length, `Stärke ${level} F${slot + 1}`).toBe(2);
        expect(r.falls, `Stärke ${level} F${slot + 1}`).toBe(0);
        for (const lap of r.lapTimes) expect(lap).toBeLessThan(90);
      }
    }
    console.log(rows.join('\n'));
  }, 300000);

  it('Sandpiste, Bohlendamm und Hauptstraße sind für die starke KI gleich schnell (unter 2 s)', () => {
    setTrack(HOELLE);
    expect(TRACK.branches.length).toBe(2);
    const times: number[] = [];
    for (let route = 0; route < 4; route++) {
      let sum = 0;
      for (let slot = 0; slot < 4; slot++) {
        const r = withoutMechanics(() => lauf(slot, AI_HARD, 2, route));
        sum += r.lapTimes[1];
        // Der Weg wird wirklich gefahren – frei von der Hauptstrecke, nicht nur an Gabelung und Einmündung
        for (let k = 0; k < 2; k++) {
          if (route & (1 << k)) expect(r.onBranch[k]).toBeGreaterThan(100);
          else expect(r.onBranch[k]).toBe(0);
        }
      }
      times.push(sum / 4);
    }
    console.log(`Rundenzeiten je Weg (Haupt / Sand / Damm / beide): ${times.map((x) => x.toFixed(2)).join(' / ')} s`);
    expect(Math.max(...times) - Math.min(...times)).toBeLessThan(2);
  }, 300000);

  it('wo sich Fahrbahnen im Grundriss kreuzen, liegt eine mindestens 8 m über der anderen', () => {
    const t = setTrack(HOELLE);
    let crossings = 0;
    let least = Infinity;
    for (let i = 0; i < t.total; i += 2) {
      if (t.edge[i] & EDGE_GAP) continue;
      for (let j = i + 2; j < t.total; j += 2) {
        if (t.edge[j] & EDGE_GAP) continue;
        // Gabelung und Einmündung: dort liegen beide absichtlich ineinander
        if (t.twin[i] >= 0 || t.twin[j] >= 0) continue;
        if (Math.abs(t.prog[i] - t.prog[j]) < 80 || Math.abs(t.prog[i] - t.prog[j]) > t.n - 80) continue;
        if (t.branchOf[i] === t.branchOf[j] && Math.abs(segDelta(t, i, j)) < 80) continue;
        const d = Math.hypot(t.px[i] - t.px[j], t.pz[i] - t.pz[j]);
        if (d > t.wh[i] + t.wh[j]) continue;
        crossings++;
        least = Math.min(least, Math.abs(t.py[i] - t.py[j]));
      }
    }
    // Viadukt über die Talstraße (Punkt 3 über Punkt 19 im Entwurf)
    expect(crossings).toBeGreaterThan(0);
    expect(least).toBeGreaterThan(8);
  });

  it('zwei Reihen Raketenkisten auf der Hauptstraße, insgesamt sieben Reihen', () => {
    const t = setTrack(HOELLE);
    const rockets = t.boxes.filter((b) => b.rocket);
    expect(rockets.length).toBe(8);
    for (const b of rockets) expect(t.branchOf[b.seg]).toBe(-1);
    const def = t.def;
    const rows = (def.boxRows?.length ?? 0) + (def.rocketRows?.length ?? 0) + (def.branches ?? []).reduce((n, b) => n + (b.boxRows?.length ?? 0), 0);
    expect(rows).toBe(7);
    expect(t.boxes.length).toBeLessThanOrEqual(32);
    // Alle anderen Strecken haben keine
    for (let ti = 0; ti < TRACK_DEFS.length; ti++) {
      if (ti === HOELLE) continue;
      expect(setTrack(ti).boxes.some((b) => b.rocket)).toBe(false);
    }
  });

  it('Raketenkiste: hinter dem Ersten immer eine Rakete, auf Platz 1 und allein nie', () => {
    setTrack(HOELLE);
    const host = runningHost();
    const pick = (host as unknown as { rocketBoxItem(place: number, count: number, behind?: number): number }).rocketBoxItem.bind(host);
    for (let i = 0; i < 2000; i++) {
      expect(pick(1, 4)).not.toBe(ITEM_ROCKET);
      expect(pick(1, 1)).not.toBe(ITEM_ROCKET);
    }
    for (const count of [2, 3, 4]) for (let p = 2; p <= count; p++) expect(pick(p, count, 40)).toBe(ITEM_ROCKET);
  });

  it('im Rennen: der Führende zieht aus der roten Kiste keine Rakete, der Zweite schon', () => {
    const t = setTrack(HOELLE);
    const rows = [...new Set(t.boxes.filter((b) => b.rocket).map((b) => b.seg))].sort((a, b) => a - b);
    expect(rows.length).toBe(2);
    const fahrt = (lead: boolean, row: number): number => {
      const host = runningHost();
      for (let i = 0; i < 60; i++) host.step(GAS);
      const box = t.boxes.find((b) => b.rocket && b.seg === row)!;
      const lat = (box.x - t.px[box.seg]) * rightX(t, box.seg) + (box.z - t.pz[box.seg]) * rightZ(t, box.seg);
      const at = box.seg * t.step;
      const vor = 4 * t.step;
      // Die anderen ein Stück dahinter – oder einer weit voraus
      place(host, 1, lead ? at - 60 : at + 300);
      place(host, 2, at - 80, -3);
      place(host, 3, at - 100, 3);
      // (kurz vor die Kiste gesetzt: bis er dort ist, sind die Plätze neu gezählt)
      place(host, 0, at - vor, lat);
      host.giveItem(0, ITEM_NONE);
      const s = host.authoritative(0)!;
      for (let i = 0; i < 90 && s.nextItem === ITEM_NONE && s.item === ITEM_NONE; i++) host.step(GAS);
      return s.nextItem !== ITEM_NONE ? s.nextItem : s.item;
    };
    for (const row of rows) {
      const first = fahrt(true, row);
      expect(first).not.toBe(ITEM_NONE);
      expect(first).not.toBe(ITEM_ROCKET);
      expect(fahrt(false, row)).toBe(ITEM_ROCKET);
    }
  });
});
