// Kraterflug: Abschuss aus dem Schlot, Gleitflug über den Kratersee, Landeanflug (TrackDef.flight; sim.ts „Gleitflug“).

import { afterAll, describe, expect, it } from 'vitest';
import { AI_EASY, AI_HARD, botCmd, newBrain } from '../../src/game/ai';
import { GLIDE_SINK } from '../../src/game/mechanics';
import { EV_FALL, FLAG_AIR, FLAG_GLIDE, gridState, stepKart, type KartState } from '../../src/game/sim';
import { EDGE_GLIDE, TRACK, TRACK_COUNT, getTrack, rightX, rightZ, setTrack, trackHeading } from '../../src/game/track';
import { TRACK_DEFS } from '../../src/game/tracks';
import { KEGEL, SCHLOT, kegelY } from '../../src/render/life/kraterLand';

const KRATER = TRACK_DEFS.findIndex((d) => d.id === 'krater');

afterAll(() => {
  setTrack(0);
});

/** Ein KI-Fahrer fährt eine Runde; je Bild wird beobachtet. */
function runde(level: number, slot: number, seen: (s: KartState, ev: number) => void): void {
  setTrack(KRATER);
  const s = gridState(slot);
  const brain = newBrain(slot, level);
  for (let tick = 1; tick < 100 * 60; tick++) {
    const cmd = botCmd(s, brain, [], true, { tick, time: tick, place: 1, smoke: false });
    const ev = stepKart(s, cmd, { canDrive: true, speedFactor: brain.skill, time: tick });
    seen(s, ev);
    if (TRACK.prog[s.seg] * TRACK.step > 600 && TRACK.prog[s.seg] * TRACK.step < 620) break;
  }
}

describe('Kraterflug', () => {
  it('der Schlot schießt jeden hoch über den Kraterrand', () => {
    for (const level of [AI_EASY, AI_HARD]) {
      let overRim = Infinity;
      let apex = 0;
      runde(level, level === AI_EASY ? 3 : 0, (s) => {
        const r = Math.hypot(s.x - SCHLOT.x, s.z - SCHLOT.z);
        // Über dem Rand und noch ein Stück darüber hinaus (die Zacken der Krone ragen bis 3,5 m höher)
        if (r > KEGEL.innen && r < KEGEL.rand + 14 && s.flags & FLAG_AIR) overRim = Math.min(overRim, s.y - kegelY(r) - 3.5);
        apex = Math.max(apex, s.y);
      });
      expect(overRim).toBeGreaterThan(4);
      expect(apex).toBeGreaterThan(KEGEL.randY + 12);
    }
  });

  it('der Gleiter öffnet sich erst kurz vor dem Scheitel – vorher fliegt das Kart ballistisch', () => {
    let rising = 0;
    let glidingFast = 0;
    runde(AI_HARD, 0, (s) => {
      if (!(TRACK.edge[s.seg] & EDGE_GLIDE)) return;
      if (s.vy > 20) rising++;
      if (s.vy > TRACK.glideRise + 1 && s.flags & FLAG_GLIDE) glidingFast++;
    });
    expect(rising).toBeGreaterThan(30);
    expect(glidingFast).toBe(0);
  });

  it('langsame wie schnelle Karts kommen auf der Landewiese an, ohne abzustürzen', () => {
    for (const level of [AI_EASY, AI_HARD]) {
      for (let slot = 0; slot < 4; slot++) {
        let falls = 0;
        runde(level, slot, (_s, ev) => {
          if (ev & EV_FALL) falls++;
        });
        expect(falls).toBe(0);
      }
    }
  });

  it('Landeanflug: hoch über der Ideallinie sinkt das Kart schneller als im Gleitflug', () => {
    const t = setTrack(KRATER);
    // Ein Stück vor dem Ende der Flugstrecke, wo die Ideallinie zur Landung abfällt
    let seg = 0;
    for (let i = 0; i < t.n; i++) if (t.edge[i] & EDGE_GLIDE) seg = i;
    seg -= 60;
    const sink = (above: number): number => {
      const s = gridState(0);
      s.seg = seg;
      s.x = t.px[seg] + rightX(t, seg) * 0;
      s.z = t.pz[seg] + rightZ(t, seg) * 0;
      s.y = t.py[seg] + above;
      s.heading = trackHeading(t, seg);
      s.vx = Math.sin(s.heading) * 29;
      s.vz = Math.cos(s.heading) * 29;
      s.vy = -t.glideSink;
      s.flags = FLAG_AIR | FLAG_GLIDE;
      s.wing = 0;
      const y0 = s.y;
      for (let k = 0; k < 30; k++) stepKart(s, { steer: 0, buttons: 1 }, { canDrive: true, speedFactor: 1, time: 1000 + k });
      return (y0 - s.y) / 0.5;
    };
    expect(sink(2)).toBeLessThan(t.glideSink + 0.5);
    expect(sink(20)).toBeGreaterThan(t.glideSink + 4);
  });

  it('alle anderen Strecken fliegen wie bisher (ohne flight: Sinken wie immer, kein ballistischer Flug, kein Landeanflug)', () => {
    for (let ti = 0; ti < TRACK_COUNT; ti++) {
      const t = getTrack(ti);
      if (t.def.flight) continue;
      expect(t.glideSink).toBe(GLIDE_SINK);
      expect(t.glideRise).toBe(Infinity);
      expect(t.glideLand).toBe(Infinity);
    }
  });
});
