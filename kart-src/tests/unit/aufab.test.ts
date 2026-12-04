// Auf und ab (Strecke 34) – Buckelland mit Schacht und Kanone.
//
// Geprüft wird, was die Strecke verspricht:
//   – große Höhenunterschiede: knapp 47 m zwischen der höchsten Kuppe und dem Grund des Schachts, die Wellen wechseln
//     sich ab (mindestens fünf Kuppen über 10 m, zwischen denen die Straße jedes Mal unter 2 m fällt);
//   – jede KI-Stärke kommt ohne Sturz durch, und auf jeder Runde ist sie lange in der Luft;
//   – die Kanone: Wer zu irgendeiner Rennzeit in den Ladetrichter fährt, wird abgeschossen, fliegt über die Schachtkante
//     und landet ohne Sturz auf dem Startberg;
//   – Kisten, Schanzen, Sprungplatten und Turbofelder sind da;
//   – die Kanone baut in Node und dreht ihr Rohr zum Ziel.

import { afterAll, describe, expect, it } from 'vitest';
import { AI_EASY, AI_HARD, AI_MEDIUM, botCmd, newBrain } from '../../src/game/ai';
import { cannonAim } from '../../src/game/mechanics';
import { EV_FALL, FLAG_AIR, gridState, stepKart, type KartState } from '../../src/game/sim';
import { EDGE_GAP, EDGE_RAMP, TRACK, addProgress, getTrack, progDelta, segDelta, setTrack, trackHeading } from '../../src/game/track';
import { TRACK_DEFS } from '../../src/game/tracks';

const AUFAB = TRACK_DEFS.findIndex((d) => d.id === 'aufab');

afterAll(() => setTrack(0));

/** Kart auf Abschnitt seg, mittig, in Fahrtrichtung, mit Tempo v. */
function placeAt(s: KartState, seg: number, v: number): void {
  const t = TRACK;
  s.seg = seg;
  s.x = t.px[seg];
  s.z = t.pz[seg];
  s.y = t.py[seg];
  s.heading = trackHeading(t, seg);
  s.vx = Math.sin(s.heading) * v;
  s.vz = Math.cos(s.heading) * v;
  s.vy = 0;
  s.flags = 0;
}

describe('Auf und ab', () => {
  const t = getTrack(AUFAB);
  const c = t.cannon!;

  it('über 45 m Höhenunterschied, und die Wellen wechseln sich ab', () => {
    let hi = -Infinity;
    let lo = Infinity;
    for (let i = 0; i < t.n; i++) {
      if (t.edge[i] & EDGE_GAP) continue;
      hi = Math.max(hi, t.py[i]);
      lo = Math.min(lo, t.py[i]);
    }
    expect(hi - lo).toBeGreaterThan(45);
    // Kuppen über 10 m, zwischen denen die Straße unter 2 m fällt
    let kuppen = 0;
    let unten = true;
    for (let i = 0; i < t.n; i++) {
      if (unten && t.py[i] > 10) {
        kuppen++;
        unten = false;
      } else if (!unten && t.py[i] < 2) unten = true;
    }
    expect(kuppen).toBeGreaterThanOrEqual(5);
    // Der Grund des Schachts liegt an der Kanone
    expect(Math.abs(t.py[c.seg] - lo)).toBeLessThan(2);
    // Die Landung der Kanone liegt so hoch wie der Startberg (Stützpunkt 0)
    expect(Math.abs(c.aims[0].y - t.def.points[0][2])).toBeLessThan(0.5);
  });

  it('jede KI-Stärke kommt ohne Sturz durch und ist lange in der Luft', () => {
    setTrack(AUFAB);
    const rows: string[] = [];
    for (const level of [AI_EASY, AI_MEDIUM, AI_HARD]) {
      for (let slot = 0; slot < 4; slot++) {
        const s = gridState(slot);
        const brain = newBrain(slot, level);
        let progress = progDelta(TRACK, 0, s.seg);
        const laps: number[] = [];
        let lapStart = 0;
        let falls = 0;
        let air = 0;
        for (let tick = 1; laps.length < 2 && tick < 2 * 90 * 60; tick++) {
          const before = s.seg;
          const ev = stepKart(s, botCmd(s, brain, [], true, { tick, time: tick, place: 1, smoke: false }), { canDrive: true, speedFactor: brain.skill, time: tick });
          if (ev & EV_FALL) falls++;
          if (s.flags & FLAG_AIR) air++;
          progress = addProgress(TRACK, progress, before, s.seg);
          if (progress >= (laps.length + 1) * TRACK.n) {
            laps.push((tick - lapStart) / 60);
            lapStart = tick;
          }
        }
        rows.push(`Stärke ${level} F${slot + 1}: ${laps.map((x) => x.toFixed(1)).join(' / ')} s, ${(air / 60 / 2).toFixed(1)} s Luft je Runde`);
        expect(laps.length).toBe(2);
        expect(falls).toBe(0);
        // Gut ein Viertel der Runde in der Luft
        expect(air / 60 / 2).toBeGreaterThan(12);
      }
    }
    console.log(rows.join('\n'));
  }, 300000);

  it('Kanone: zu jeder Rennzeit abgeschossen, über die Kante und ohne Sturz auf den Startberg', () => {
    setTrack(AUFAB);
    const start = (c.seg - Math.round(60 / t.step) + t.n) % t.n;
    const landing = c.aims[0].seg;
    for (let off = 0; off < c.period; off += 37) {
      const s = gridState(0);
      placeAt(s, start, 14);
      const brain = newBrain(0, AI_MEDIUM);
      let shot = false;
      let falls = 0;
      let top = -Infinity;
      let landed = false;
      for (let tick = 0; tick < 20 * 60 && !landed; tick++) {
        const time = 3000 + off + tick;
        const ev = stepKart(s, botCmd(s, brain, [], true, { tick, time, place: 1, smoke: false }), { canDrive: true, speedFactor: 1, time });
        if (ev & EV_FALL) falls++;
        if (s.shot > 0) shot = true;
        if (shot) top = Math.max(top, s.y);
        if (shot && !(s.flags & FLAG_AIR) && segDelta(t, c.last, s.seg) > 0) landed = true;
      }
      expect(cannonAim(c, 3000 + off)).toBe(0);
      expect(shot, `Versatz ${off}: kein Schuss`).toBe(true);
      expect(falls, `Versatz ${off}: Sturz`).toBe(0);
      expect(landed, `Versatz ${off}: nicht gelandet`).toBe(true);
      // Im Bogen hoch über die Schachtkante, gelandet nahe dem Ziel auf dem Startberg
      expect(top).toBeGreaterThan(t.py[landing] + 3);
      expect(Math.abs(segDelta(t, landing, s.seg))).toBeLessThan(25);
      expect(Math.abs(s.y - t.py[landing])).toBeLessThan(2);
    }
  });

  it('Kisten, Schanzen, Sprungplatten und Turbofelder', () => {
    expect(t.boxes.length).toBeGreaterThanOrEqual(20);
    expect(t.boxes.length).toBeLessThanOrEqual(32);
    let schanzen = 0;
    for (let i = 0; i < t.n; i++) if (t.edge[i] & EDGE_RAMP && !(t.edge[t.prev[i]] & EDGE_RAMP)) schanzen++;
    expect(schanzen).toBeGreaterThanOrEqual(4);
    expect(t.def.launchers?.length).toBe(3);
    expect(t.def.pads?.length).toBe(3);
  });

  it('Optik: die Schachtkanone baut in Node und zeigt mit dem Rohr zum Ziel', async () => {
    const { buildSchachtkanone } = await import('../../src/render/mechanics/aufab');
    const world = { groundY: () => -40 } as unknown as Parameters<typeof buildSchachtkanone>[2];
    for (const detail of [true, false]) {
      const view = buildSchachtkanone(t, detail, world);
      view.update(100, 1, 1 / 60, null as never, { spark() {}, puff() {} } as never);
      const rohr = view.group.getObjectByName('Rohr')!;
      // Das Rohr schaut steil nach oben und in Richtung der Landung
      const a = c.aims[0];
      const dx = t.px[a.seg] - c.x;
      const dz = t.pz[a.seg] - c.z;
      const yaw = Math.atan2(dx, dz);
      expect(Math.abs(Math.atan2(Math.sin(rohr.rotation.y - yaw), Math.cos(rohr.rotation.y - yaw)))).toBeLessThan(0.3);
      expect(-rohr.rotation.x).toBeGreaterThan(0.9);
      view.dispose();
    }
  });
});
