// Die zehn Spezialrunden der zweiten Staffel (game/mods.ts, hostGame.ts, sim.ts) – und die Wackelköpfe, die jetzt rempeln.

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { HostGame } from '../../src/game/hostGame';
import {
  BLIND_EVERY,
  BLIND_SHOW,
  GIFT_FIRST,
  LAVA_EDGE,
  METEOR_AFTER,
  METEOR_FALL,
  METEOR_FIRST,
  MOD_BLIND,
  MOD_BOBBLE,
  MOD_BOMB,
  MOD_CHAIRS,
  MOD_COUNT,
  MOD_DAVID,
  MOD_GIFT,
  MOD_LAVA,
  MOD_METEOR,
  MOD_NONE,
  MOD_ROLLER,
  MOD_SONIC,
  MOD_STORM,
  MOD_SWAP,
  MOD_WHEEL,
  ROLLER_BACK,
  ROLLER_DELAY,
  STORM_FIRST,
  STORM_RISE,
  STORM_WARN,
  WHEEL_EVERY,
  WHEEL_MODS,
  activeMod,
  blindSeen,
  chairsMark,
  chairsToWire,
  cleanMod,
  modDef,
  pickWheelMod,
  rollerFromWire,
  rollerToWire,
  stormAt,
} from '../../src/game/mods';
import { rollerLocal, rollerPose, newRollerPose } from '../../src/game/roller';
import { NEUTRAL, V_MAX, gridState, stepKart, type KartState } from '../../src/game/sim';
import { TRACK, rightX, rightZ, setTrack, trackHeading } from '../../src/game/track';
import { RACE_RUNNING, THING_METEOR, decodeSnapshot } from '../../src/net/protocol';
import { seeded } from '../../src/render/build';
import { withoutMechanics } from './helpers';

beforeAll(() => {
  (globalThis as unknown as { window: unknown }).window ??= globalThis;
});

afterAll(() => setTrack(0));

const GAS = { steer: 0, buttons: 1 };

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

function runningHost(humans: number[], mod: number, bots = false): HostGame {
  const host = new HostGame(0, { mod });
  host.setRoster(humans, bots);
  host.newRace();
  while (host.phase !== RACE_RUNNING) host.step(NEUTRAL);
  return host;
}

/** So viele Ticks seit „Los“ – der Host zählt die Rennzeit ab dem ersten Tick nach dem Countdown. */
function stepTo(host: HostGame, raceTime: number, cmd = NEUTRAL): void {
  while (host.tick - host.goTick < raceTime) host.step(cmd);
}

describe('Die zweite Staffel', () => {
  it('fünfundzwanzig Modifikationen; die zehn neuen haben Namen, Text und Bild', () => {
    expect(MOD_COUNT).toBe(25);
    for (const id of [MOD_ROLLER, MOD_METEOR, MOD_STORM, MOD_GIFT, MOD_LAVA, MOD_CHAIRS, MOD_BLIND, MOD_WHEEL, MOD_DAVID, MOD_SONIC]) {
      const m = modDef(id);
      expect(m?.id).toBe(id);
      expect(m!.name.length).toBeGreaterThan(3);
      expect(m!.icon).toContain('path');
      expect(cleanMod(id)).toBe(id);
    }
    expect(cleanMod(26)).toBe(0);
  });
});

describe('Glücksrad', () => {
  it('dreht nur Modifikationen ohne langes Gedächtnis und nie zweimal dieselbe hintereinander', () => {
    for (const m of [MOD_BOMB, MOD_SWAP, MOD_ROLLER, MOD_CHAIRS, MOD_WHEEL]) expect(WHEEL_MODS).not.toContain(m);
    const rnd = seeded(3);
    let now = MOD_NONE;
    for (let i = 0; i < 200; i++) {
      const next = pickWheelMod(rnd, now);
      expect(next).not.toBe(now);
      expect(WHEEL_MODS).toContain(next);
      now = next;
    }
    expect(activeMod(MOD_WHEEL, MOD_LAVA)).toBe(MOD_LAVA);
    expect(activeMod(MOD_WHEEL, MOD_BOMB)).toBe(MOD_NONE);
    expect(activeMod(MOD_STORM, 7)).toBe(MOD_STORM);
  });

  it('der Host wechselt im Takt auf die angekündigte – der Snapshot trägt die jetzige und die nächste', () => {
    setTrack(0);
    const host = runningHost([0], MOD_WHEEL);
    const first = decodeSnapshot(new DataView(host.snapshot()))!;
    expect(WHEEL_MODS).toContain(first.modA);
    expect(WHEEL_MODS).toContain(first.modB);
    expect(first.modB).not.toBe(first.modA);
    stepTo(host, WHEEL_EVERY + 1);
    const later = decodeSnapshot(new DataView(host.snapshot()))!;
    expect(later.modA).toBe(first.modB);
    expect(later.modB).not.toBe(later.modA);
  });
});

describe('Dampfwalze', () => {
  it('ihr Weg geht als Viertelmeter durch zwei Bytes – auch vor der Startlinie', () => {
    for (const d of [-ROLLER_BACK - 40, -3.25, 0, 17.5, 4321.75, 15000]) {
      const w = rollerToWire(d);
      expect(w.a).toBeLessThan(256);
      expect(w.b).toBeLessThan(256);
      expect(rollerFromWire(w.a, w.b)).toBeCloseTo(d, 1);
    }
  });

  it('wartet hinter dem Feld, rollt dann los und plättet, wen sie einholt', () => {
    setTrack(0);
    const host = withoutMechanics(() => runningHost([0], MOD_ROLLER));
    const start = host.rollerDist;
    expect(start).toBeLessThan(host.progressOf(0) * TRACK.step - ROLLER_BACK + 1);
    stepTo(host, ROLLER_DELAY - 2);
    expect(host.rollerDist).toBe(start);
    host.debugPlace(0, 240);
    stepTo(host, ROLLER_DELAY + 30);
    expect(host.rollerDist).toBeGreaterThan(start);
    // Direkt vor die Trommel gesetzt: im nächsten Tick ist das Kart platt.
    const s = host.authoritative(0)!;
    const pose = rollerPose(TRACK, host.rollerDist, newRollerPose());
    const ahead = host.rollerDist + 2.5;
    host.debugPlace(0, ahead % (TRACK.n * TRACK.step));
    expect(rollerLocal(TRACK, pose, s.x, s.z).along).toBeGreaterThan(0);
    host.step(NEUTRAL);
    host.step(NEUTRAL);
    expect(s.flat).toBeGreaterThan(0);
  });

  it('weit vorn ist man sicher', () => {
    setTrack(0);
    const host = withoutMechanics(() => runningHost([0], MOD_ROLLER));
    host.debugPlace(0, 400);
    stepTo(host, ROLLER_DELAY + 120);
    expect(host.authoritative(0)!.flat).toBe(0);
  });
});

describe('Meteoritenschauer', () => {
  it('ein Warnkreis erscheint, der Einschlag haut um, wer darin steht, dann ist er weg', () => {
    setTrack(0);
    const host = withoutMechanics(() => runningHost([0], MOD_METEOR));
    host.debugPlace(0, 200);
    stepTo(host, METEOR_FIRST + 1);
    const m = host.things().find((t) => t.kind === THING_METEOR);
    expect(m).toBeDefined();
    // Mitten in den Kreis stellen und stehen bleiben.
    const s = host.authoritative(0)!;
    s.x = m!.x;
    s.z = m!.z;
    s.y = m!.y;
    s.seg = m!.seg;
    s.vx = s.vz = 0;
    let hit = false;
    for (let i = 0; i < METEOR_FALL + 2; i++) {
      host.step(NEUTRAL);
      if (s.spin > 0) hit = true;
      s.x = m!.x;
      s.z = m!.z;
      s.vx = s.vz = 0;
    }
    expect(hit).toBe(true);
    for (let i = 0; i < METEOR_AFTER + 2; i++) host.step(NEUTRAL);
    expect(host.things().some((t) => t.kind === THING_METEOR && t.id === m!.id)).toBe(false);
  });
});

describe('Orkan', () => {
  it('erst die Warnung, dann die Böe, dann Ruhe – die Richtung wechselt zufällig, aber für alle gleich', () => {
    expect(stormAt(STORM_FIRST - STORM_WARN - 1)).toEqual({ dir: expect.any(Number), k: 0, warn: 0 });
    const w = stormAt(STORM_FIRST - 20);
    expect(w.k).toBe(0);
    expect(w.warn).toBeGreaterThan(0.8);
    const g = stormAt(STORM_FIRST + STORM_RISE + 10);
    expect(g.k).toBe(1);
    expect(Math.abs(g.dir)).toBe(1);
    expect(stormAt(STORM_FIRST + STORM_RISE + 10)).toEqual(g);
  });

  it('die Böe schiebt ein Kart quer über die Fahrbahn', () => {
    setTrack(0);
    withoutMechanics(() => {
      const drift = (mod: number): number => {
        const s = gridState(0);
        placeAt(s, 40, 0, 15);
        const t0 = STORM_FIRST + STORM_RISE + 5;
        const g = stormAt(t0);
        const x0 = s.x;
        const z0 = s.z;
        for (let i = 0; i < 40; i++) stepKart(s, GAS, { canDrive: true, speedFactor: 1, time: t0 + i, mod });
        return ((s.x - x0) * rightX(TRACK, 40) + (s.z - z0) * rightZ(TRACK, 40)) * g.dir;
      };
      expect(drift(MOD_STORM)).toBeGreaterThan(drift(MOD_NONE) + 2);
    });
  });
});

describe('Der Boden ist Lava', () => {
  const env = (mod: number) => ({ canDrive: true, speedFactor: 1, time: 100, mod });

  it('wer deutlich neben die Fahrbahn gerät, wird zurückgesetzt – knapp daneben noch nicht', () => {
    setTrack(0);
    withoutMechanics(() => {
      const seg = 60;
      const burnt = s0Burns(seg, TRACK.rh[seg] + LAVA_EDGE + 0.4, MOD_LAVA);
      expect(burnt).toBe(true);
      expect(s0Burns(seg, TRACK.rh[seg] + LAVA_EDGE - 0.4, MOD_LAVA)).toBe(false);
      expect(s0Burns(seg, TRACK.rh[seg] + LAVA_EDGE + 0.4, MOD_NONE)).toBe(false);
    });
    function s0Burns(seg: number, lat: number, mod: number): boolean {
      const s = gridState(0);
      placeAt(s, seg, lat, 0);
      stepKart(s, NEUTRAL, env(mod));
      return s.respawn > 0;
    }
  });

  it('im Gold ist man feuerfest', () => {
    setTrack(0);
    withoutMechanics(() => {
      const s = gridState(0);
      const seg = 60;
      placeAt(s, seg, TRACK.rh[seg] + LAVA_EDGE + 0.4, 0);
      s.gold = 200;
      stepKart(s, NEUTRAL, env(MOD_LAVA));
      expect(s.respawn).toBe(0);
    });
  });
});

describe('Blinde Kuh', () => {
  it('die anderen blitzen in jedem Takt kurz auf und sind sonst weg', () => {
    let shown = 0;
    for (let t = 0; t < BLIND_EVERY * 10; t++) if (blindSeen(t) >= 0.5) shown++;
    expect(shown).toBeGreaterThan(10 * BLIND_SHOW * 0.4);
    expect(shown).toBeLessThan(10 * BLIND_SHOW);
    expect(blindSeen(BLIND_SHOW + 5)).toBe(0);
  });
});

describe('Bescherung', () => {
  it('alle bekommen zugleich dasselbe Item; der Zähler im Snapshot springt', () => {
    setTrack(0);
    const host = withoutMechanics(() => runningHost([0, 1], MOD_GIFT, true));
    stepTo(host, GIFT_FIRST + 1);
    const items = [0, 1, 2, 3].map((slot) => host.authoritative(slot)).filter((s) => !!s).map((s) => s!.nextItem);
    expect(items.length).toBeGreaterThanOrEqual(2);
    expect(new Set(items).size).toBe(1);
    expect(items[0]).toBeGreaterThan(0);
    const snap = decodeSnapshot(new DataView(host.snapshot()))!;
    expect(snap.modA).toBe(items[0]);
    expect(snap.modB).toBe(1);
  });
});

describe('Reise nach Jerusalem', () => {
  it('die Pfiffe liegen gleichmäßig über dem Rennen, der letzte vor dem Ziel', () => {
    expect(chairsMark(1, 2, 3, 300)).toBeCloseTo(300);
    expect(chairsMark(2, 2, 3, 300)).toBeCloseTo(600);
    expect(chairsMark(1, 1, 2, 300)).toBeCloseTo(300);
    expect(chairsToWire(null)).toBe(0);
    expect(chairsToWire(0)).toBe(1);
    expect(chairsToWire(5000)).toBe(255);
  });

  it('beim Pfiff fliegt der Letzte raus, landet hinter allen – und mit zwei übrig ist Schluss', () => {
    setTrack(0);
    const host = withoutMechanics(() => runningHost([0], MOD_CHAIRS, true));
    const len = host.laps * TRACK.n * TRACK.step;
    // Feld auseinanderziehen: 0 vorn, dann 1, 2 – und 3 ganz hinten.
    host.debugPlace(1, 120);
    host.debugPlace(2, 90);
    host.debugPlace(3, 60);
    host.step(NEUTRAL);
    const before = decodeSnapshot(new DataView(host.snapshot()))!;
    expect(before.modA).toBe(0);
    expect(before.modB).toBeGreaterThan(0);
    // Der Führende fährt (ohne Ziel) bis kurz hinter die erste Marke.
    let m = host.progressOf(0) * TRACK.step;
    while (m < len / 3 + 5) {
      m += 40;
      host.debugPlace(0, m % (TRACK.n * TRACK.step));
      host.step(NEUTRAL);
    }
    const st = host.standings();
    const out = st.find((x) => x.slot === 3)!;
    expect(out.finished).toBe(true);
    expect(out.place).toBe(4);
    expect(decodeSnapshot(new DataView(host.snapshot()))!.modA).toBe(1 << 3);
    // Zweiter Pfiff: der Nächste (2) ist dran.
    while (m < (2 * len) / 3 + 5) {
      m += 40;
      host.debugPlace(0, m % (TRACK.n * TRACK.step));
      host.step(NEUTRAL);
    }
    const st2 = host.standings();
    expect(st2.find((x) => x.slot === 2)!.place).toBe(3);
    expect(st2.find((x) => x.slot === 3)!.place).toBe(4);
    const snap = decodeSnapshot(new DataView(host.snapshot()))!;
    expect(snap.modA).toBe((1 << 3) | (1 << 2));
    expect(snap.modB).toBe(0);
    expect(st2.filter((x) => !x.finished)).toHaveLength(2);
  });
});

describe('David gegen Goliath', () => {
  it('vorn winzig, hinten riesig', () => {
    setTrack(0);
    const host = withoutMechanics(() => runningHost([0], MOD_DAVID, true));
    host.debugPlace(0, 200);
    host.debugPlace(1, 150);
    host.debugPlace(2, 120);
    host.debugPlace(3, 60);
    for (let i = 0; i < 10; i++) host.step(NEUTRAL);
    expect(host.authoritative(0)!.size).toBeLessThan(0);
    expect(host.authoritative(3)!.size).toBeGreaterThan(0);
    expect(host.authoritative(1)!.size).toBe(0);
  });
});

describe('Überschall', () => {
  it('deutlich höheres Höchsttempo', () => {
    setTrack(0);
    withoutMechanics(() => {
      const top = (mod: number): number => {
        const s = gridState(0);
        placeAt(s, 10, 0, 0);
        let best = 0;
        for (let i = 0; i < 360; i++) {
          stepKart(s, GAS, { canDrive: true, speedFactor: 1, time: i + 1, mod });
          best = Math.max(best, Math.hypot(s.vx, s.vz));
        }
        return best;
      };
      const normal = top(MOD_NONE);
      expect(normal).toBeGreaterThan(V_MAX * 0.9);
      expect(top(MOD_SONIC)).toBeGreaterThan(normal * 1.2);
    });
  });
});

describe('Wackelköpfe', () => {
  it('die Köpfe stoßen schon aneinander, bevor sich die Karts berühren', () => {
    setTrack(0);
    const gap = (mod: number): number => {
      const host = withoutMechanics(() => runningHost([0, 1], mod));
      host.debugPlace(0, 200, -1.25);
      host.debugPlace(1, 200, 1.25);
      host.step(NEUTRAL);
      const a = host.authoritative(0)!;
      const b = host.authoritative(1)!;
      return Math.hypot(a.x - b.x, a.z - b.z);
    };
    expect(gap(MOD_NONE)).toBeLessThan(2.7);
    expect(gap(MOD_BOBBLE)).toBeGreaterThan(2.9);
  });
});

describe('Blinde Kuh im Spiel', () => {
  it('ist eine gewöhnliche Runde für die Physik (nur das Bild ändert sich)', () => {
    setTrack(0);
    const host = withoutMechanics(() => runningHost([0], MOD_BLIND));
    for (let i = 0; i < 120; i++) host.step(GAS);
    expect(host.progressOf(0)).toBeGreaterThan(0);
  });
});
