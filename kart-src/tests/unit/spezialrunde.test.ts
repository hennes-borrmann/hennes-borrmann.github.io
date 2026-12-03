// Spezialrunde: Auswahl und Auszählung der Abstimmung, Turnier und Lobby, und was die Modifikationen im Rennen bewirken.

import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { HostGame } from '../../src/game/hostGame';
import {
  BOMB_PASS_LOCK,
  BOUNCE_EVERY,
  MOD_BOMB,
  MOD_BOUNCY,
  MOD_CHAIN,
  MOD_COUNT,
  MOD_GIANTS,
  MOD_LEADFOOT,
  MOD_LEAK,
  MOD_MOON,
  MOD_PINBALL,
  MOD_ROCKETS,
  MOD_SURPRISE,
  MOD_SWAP,
  MODS,
  PINBALL_KICK,
  SWAP_EVERY,
  VOTE_OPTIONS,
  bounceNow,
  cleanMod,
  countVotes,
  nextSwapAt,
  pickVoteOptions,
  robinFactor,
  tallyVotes,
} from '../../src/game/mods';
import { SIZE_TICKS } from '../../src/game/mechanics';
import { FLAG_AIR, ITEM_GOLD, ITEM_HOOK, ITEM_KITE, ITEM_ROCKET, ITEM_DRILL, ITEM_WING, NEUTRAL, V_MAX, gridState, hitKart, stepKart, type KartState } from '../../src/game/sim';
import { TRACK, rightX, rightZ, setTrack, sideLimit, trackHeading } from '../../src/game/track';
import { cupOver, makeDraw, newCup, nextIsSpecial, scoreRace } from '../../src/lobby/cup';
import { HostLobby, VOTE_MS, VOTE_REVEAL_MS, VOTE_SETTLE_MS } from '../../src/lobby/hostLobby';
import { RACE_RUNNING, decodeSnapshot, encodeSnapshot } from '../../src/net/protocol';
import { seeded } from '../../src/render/build';
import { withoutMechanics } from './helpers';

beforeAll(() => {
  (globalThis as unknown as { window: unknown }).window ??= globalThis;
});

afterAll(() => setTrack(0));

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

describe('Modifikationen und Abstimmung', () => {
  it('fünfundzwanzig Modifikationen mit eigenem Namen, Text und Bild', () => {
    const real = MODS.filter((m) => m.id > 0);
    expect(real).toHaveLength(MOD_COUNT);
    expect(new Set(real.map((m) => m.name)).size).toBe(MOD_COUNT);
    for (const m of real) {
      expect(m.text.length).toBeGreaterThan(10);
      expect(m.icon).toContain('path');
    }
    expect(cleanMod(7)).toBe(7);
    expect(cleanMod(0)).toBe(0);
    expect(cleanMod(MOD_COUNT + 1)).toBe(0);
    expect(cleanMod('3')).toBe(0);
  });

  it('zur Wahl stehen fünf verschiedene, und mit der Zeit kommen alle fünfundzwanzig dran', () => {
    const rnd = seeded(5);
    const seen = new Set<number>();
    for (let i = 0; i < 60; i++) {
      const o = pickVoteOptions(rnd);
      expect(o).toHaveLength(VOTE_OPTIONS);
      expect(new Set(o).size).toBe(VOTE_OPTIONS);
      for (const m of o) {
        expect(m).toBeGreaterThanOrEqual(1);
        expect(m).toBeLessThanOrEqual(MOD_COUNT);
        seen.add(m);
      }
    }
    expect(seen.size).toBe(MOD_COUNT);
  });

  it('die meisten Stimmen gewinnen; bei Gleichstand und ohne Stimmen entscheidet das Los', () => {
    expect(countVotes(5, [2, 2, 0, -1])).toEqual([1, 0, 2, 0, 0]);
    expect(tallyVotes(5, [2, 2, 0, -1], () => 0.99)).toBe(2);
    // Gleichstand zwischen 0 und 3
    expect(tallyVotes(5, [0, 3, -1, -1], () => 0)).toBe(0);
    expect(tallyVotes(5, [0, 3, -1, -1], () => 0.99)).toBe(3);
    // Niemand hat gewählt: alle fünf sind im Los
    const picks = new Set<number>();
    for (let i = 0; i < 5; i++) picks.add(tallyVotes(5, [-1, -1, -1, -1], () => i / 5));
    expect(picks.size).toBe(5);
  });

  it('Robin Hood: hinten schneller, vorn langsamer; Flummi hüpft versetzt; Platztausch im festen Takt', () => {
    expect(robinFactor(1, 4)).toBeLessThan(1);
    expect(robinFactor(4, 4)).toBeGreaterThan(1);
    expect(robinFactor(1, 1)).toBe(1);
    let hops = 0;
    for (let t = 1; t <= BOUNCE_EVERY * 10; t++) if (bounceNow(t, 0)) hops++;
    expect(hops).toBe(10);
    expect([1, 2, 3].some((c) => bounceNow(BOUNCE_EVERY, c) !== bounceNow(BOUNCE_EVERY, 0))).toBe(true);
    expect(nextSwapAt(0)).toBe(SWAP_EVERY);
    expect(nextSwapAt(SWAP_EVERY)).toBe(2 * SWAP_EVERY);
  });
});

describe('Spezialrunde im Turnier', () => {
  it('ein gespeichertes Turnier aus der älteren Fassung behält seine eine Spezialrunde', () => {
    (globalThis as unknown as { window: unknown }).window ??= globalThis;
    const lobby = new HostLobby('ABCD', 'token-host', 'Anna');
    lobby.setCupRaces(5);
    lobby.startCup(() => 0);
    const saved = lobby.toSave();
    lobby.close();
    const { specials: _s, ...old } = saved.cup!;
    const again = new HostLobby('ABCD', 'token-host', 'Anna', { ...saved, cup: { ...old, special: 3 } as never });
    expect(again.cup?.specials).toEqual([3]);
    expect('special' in again.cup!).toBe(false);
    again.close();
  });

  it('3 Rennen: 1 Spezialrunde, 5: 2, 10: 3 – nie zwei hintereinander, nur deren Auslosung ist golden', () => {
    const want: Record<number, number> = { 3: 1, 5: 2, 10: 3 };
    for (const races of [3, 5, 10]) {
      for (let k = 0; k < 40; k++) {
        let cup = newCup(races, seeded(k + races));
        expect(cup.specials).toHaveLength(want[races]);
        for (const s of cup.specials) expect(s >= 0 && s < races).toBe(true);
        for (let i = 1; i < cup.specials.length; i++) expect(cup.specials[i] - cup.specials[i - 1]).toBeGreaterThan(1);
        let golden = 0;
        while (!cupOver(cup)) {
          const draw = makeDraw(cup, 25, seeded(cup.done + 1), cup.done + 1);
          expect(draw.special).toBe(cup.specials.includes(cup.done));
          if (draw.special) golden++;
          cup = scoreRace(cup, draw.strip[draw.stop], [{ slot: 0, place: 1 }]);
          expect(cup.mod).toBe(0);
          expect(cup.vote).toBeNull();
        }
        expect(golden).toBe(want[races]);
        expect(nextIsSpecial(cup)).toBe(false);
      }
    }
  });

  describe('Abstimmung in der Lobby des Hosts', () => {
    const open: HostLobby[] = [];
    afterEach(() => {
      for (const l of open.splice(0)) l.close();
      vi.useRealTimers();
    });

    function lobbyWithSpecialFirst(): HostLobby {
      vi.useFakeTimers();
      const lobby = new HostLobby('ABCD', 'token-host', 'Anna');
      open.push(lobby);
      lobby.setCupRaces(3);
      lobby.startCup(() => 0);
      expect(lobby.cup?.specials[0]).toBe(0);
      expect(lobby.beginDraw(25, seeded(3))).toBeGreaterThanOrEqual(0);
      expect(lobby.state().cup?.draw?.special).toBe(true);
      return lobby;
    }

    it('nach der goldenen Auslosung wird abgestimmt; die gewählte Karte gilt im Rennen', () => {
      const lobby = lobbyWithSpecialFirst();
      expect(lobby.finishDraw(() => 0)).toBe('vote');
      const vote = lobby.state().cup!.vote!;
      expect(vote.options).toHaveLength(VOTE_OPTIONS);
      expect(vote.pick).toBe(-1);
      expect(vote.left).toBeGreaterThan(VOTE_MS - 50);
      lobby.castLocalVote(vote.id, 3);
      // Eine Stimme für eine fremde Abstimmung oder eine Karte, die es nicht gibt, zählt nicht.
      lobby.castLocalVote(vote.id + 1, 1);
      lobby.castLocalVote(vote.id, 9);
      expect(lobby.state().cup!.vote!.votes[0]).toBe(3);
      // Alle (hier: nur der Host) haben gewählt: gleich danach steht das Ergebnis fest …
      expect(lobby.pollVote()).toBe(false);
      vi.advanceTimersByTime(VOTE_SETTLE_MS + 10);
      expect(lobby.pollVote()).toBe(false);
      expect(lobby.state().cup!.vote!.pick).toBe(3);
      // … wird kurz gezeigt, und dann gilt es.
      vi.advanceTimersByTime(VOTE_REVEAL_MS + 10);
      expect(lobby.pollVote()).toBe(true);
      expect(lobby.raceMod()).toBe(vote.options[3]);
      expect(lobby.state().cup!.vote).toBeNull();
    });

    it('ohne Stimmen entscheidet nach Ablauf der Zeit das Los', () => {
      const lobby = lobbyWithSpecialFirst();
      lobby.finishDraw(() => 0);
      vi.advanceTimersByTime(VOTE_MS - 1000);
      expect(lobby.pollVote()).toBe(false);
      expect(lobby.state().cup!.vote!.pick).toBe(-1);
      vi.advanceTimersByTime(1100);
      lobby.pollVote(() => 0.5);
      expect(lobby.state().cup!.vote!.pick).toBe(2);
    });

    it('ein Neuladen des Hosts mitten in der Abstimmung verliert sie, die Spezialrunde bleibt', () => {
      const lobby = lobbyWithSpecialFirst();
      lobby.finishDraw(() => 0);
      const saved = lobby.toSave();
      expect(saved.cup?.vote).toBeNull();
      const again = new HostLobby('ABCD', 'token-host', 'Anna', saved);
      open.push(again);
      expect(again.cup?.specials).toEqual(lobby.cup?.specials);
      expect(again.raceMod()).toBe(0);
      expect(again.beginDraw(25, seeded(4))).toBeGreaterThanOrEqual(0);
      expect(again.state().cup?.draw?.special).toBe(true);
    });
  });
});

describe('Modifikationen in der Physik', () => {
  const env = (mod: number, time = 1) => ({ canDrive: true, speedFactor: 1, time, mod });

  it('Mondscheinfahrt: ein Kart fällt deutlich langsamer', () => {
    setTrack(0);
    const fall = (mod: number): number => {
      const s = gridState(0);
      placeAt(s, 40);
      s.y += 6;
      s.flags = FLAG_AIR;
      for (let i = 0; i < 30; i++) stepKart(s, NEUTRAL, env(mod));
      return s.y - TRACK.py[s.seg];
    };
    const normal = fall(0);
    const moon = fall(MOD_MOON);
    expect(moon).toBeGreaterThan(normal + 2);
  });

  it('Bleifuß: ohne Gas wird das Kart schneller, und die Bremse hält es nicht auf', () => {
    setTrack(0);
    withoutMechanics(() => {
      const s = gridState(0);
      placeAt(s, 30);
      for (let i = 0; i < 60; i++) stepKart(s, NEUTRAL, env(MOD_LEADFOOT, i + 1));
      const v1 = Math.hypot(s.vx, s.vz);
      expect(v1).toBeGreaterThan(10);
      for (let i = 0; i < 30; i++) stepKart(s, { steer: 0, buttons: 2 }, env(MOD_LEADFOOT, 61 + i));
      expect(Math.hypot(s.vx, s.vz)).toBeGreaterThanOrEqual(v1 - 0.5);
    });
  });

  it('Flummi: ein stehendes Kart hüpft im Takt von selbst', () => {
    setTrack(0);
    withoutMechanics(() => {
      const s = gridState(0);
      placeAt(s, 30);
      let air = 0;
      for (let t = 1; t <= BOUNCE_EVERY * 2 + 5; t++) {
        stepKart(s, NEUTRAL, env(MOD_BOUNCY, t));
        if (s.flags & FLAG_AIR) air++;
      }
      expect(air).toBeGreaterThan(10);
      // Ohne die Modifikation bleibt es stehen.
      const n = gridState(0);
      placeAt(n, 30);
      for (let t = 1; t <= BOUNCE_EVERY * 2 + 5; t++) stepKart(n, NEUTRAL, env(0, t));
      expect(n.flags & FLAG_AIR).toBe(0);
    });
  });

  it('Flipperkasten: die Bande wirft mit Schwung zurück', () => {
    setTrack(0);
    withoutMechanics(() => {
      const bounce = (mod: number): number => {
        const s = gridState(0);
        const seg = 60;
        const limit = sideLimit(TRACK, seg, 1) - 1.6;
        placeAt(s, seg, limit, 0);
        // quer auf die rechte Bande zu (die Nase zeigt hin, sonst bremst der Seitenhalt das Kart vorher ab)
        s.heading = Math.atan2(rightX(TRACK, seg), rightZ(TRACK, seg));
        s.vx = rightX(TRACK, seg) * 8;
        s.vz = rightZ(TRACK, seg) * 8;
        let back = 0;
        for (let i = 0; i < 14; i++) {
          stepKart(s, NEUTRAL, env(mod, i + 1));
          back = Math.max(back, -(s.vx * rightX(TRACK, s.seg) + s.vz * rightZ(TRACK, s.seg)));
        }
        return back;
      };
      expect(bounce(MOD_PINBALL)).toBeGreaterThan(PINBALL_KICK * 0.8);
      expect(bounce(0)).toBeLessThan(PINBALL_KICK * 0.6);
    });
  });

  it('Dickschiffe: alle bleiben riesig', () => {
    setTrack(0);
    const s = gridState(0);
    placeAt(s, 30);
    for (let i = 0; i < 900; i++) stepKart(s, NEUTRAL, env(MOD_GIANTS, i + 1));
    expect(s.size).toBeGreaterThan(SIZE_TICKS - 5);
  });
});

describe('Modifikationen beim Host', () => {
  it('Raketenhagel: jede Kiste gibt eine Rakete', () => {
    setTrack(0);
    const host = runningHost([0], MOD_ROCKETS);
    const s = host.authoritative(0)!;
    const box = TRACK.boxes[0];
    s.x = box.x;
    s.z = box.z;
    s.y = box.y;
    s.seg = box.seg;
    host.step(NEUTRAL);
    expect(s.nextItem).toBe(ITEM_ROCKET);
  });

  it('Überraschungsei: jede Kiste knallt oder gibt ein starkes Item', () => {
    setTrack(0);
    let duds = 0;
    let goods = 0;
    for (let k = 0; k < 12; k++) {
      const host = runningHost([0, 1], MOD_SURPRISE);
      host.debugPlace(1, 300);
      const s = host.authoritative(0)!;
      const box = TRACK.boxes[0];
      s.x = box.x;
      s.z = box.z;
      s.y = box.y;
      s.seg = box.seg;
      for (let i = 0; i < k; i++) host.step(NEUTRAL);
      host.step(NEUTRAL);
      if (s.spin > 0) duds++;
      else if ([ITEM_GOLD, ITEM_ROCKET, ITEM_KITE, ITEM_HOOK, ITEM_DRILL, ITEM_WING].includes(s.nextItem)) goods++;
    }
    expect(duds + goods).toBe(12);
  });

  it('Heiße Kartoffel: die Bombe kommt, wandert per Berührung weiter und knallt', () => {
    setTrack(0);
    const host = withoutMechanics(() => runningHost([0, 1], MOD_BOMB));
    host.debugPlace(0, 100, -2);
    host.debugPlace(1, 160, 2);
    for (let i = 0; i < 200 && host.bombHolder < 0; i++) host.step(NEUTRAL);
    expect(host.bombHolder).toBeGreaterThanOrEqual(0);
    const first = host.bombHolder;
    for (let i = 0; i < BOMB_PASS_LOCK + 2; i++) host.step(NEUTRAL);
    // Der andere fährt heran: die Bombe springt über.
    const other = first === 0 ? 1 : 0;
    const h = host.authoritative(first)!;
    const o = host.authoritative(other)!;
    o.x = h.x + 1;
    o.z = h.z;
    o.y = h.y;
    o.seg = h.seg;
    host.step(NEUTRAL);
    expect(host.bombHolder).toBe(other);
    // Zündschnur ab: der Träger fliegt.
    host.bombFuse = 1;
    host.step(NEUTRAL);
    expect(host.bombHolder).toBe(-1);
    expect(host.authoritative(other)!.spin).toBeGreaterThan(0);
  });

  it('Bäumchen wechsel dich: zwei Fahrer tauschen Ort und Rennstand', () => {
    setTrack(0);
    const host = withoutMechanics(() => runningHost([0, 1], MOD_SWAP));
    host.debugPlace(0, 300);
    host.debugPlace(1, 60);
    const before = [host.progressOf(0), host.progressOf(1)];
    let swapped = false;
    for (let i = 0; i < SWAP_EVERY + 5 && !swapped; i++) {
      host.step(NEUTRAL);
      swapped = host.swapCount > 0;
    }
    expect(swapped).toBe(true);
    expect(host.progressOf(0)).toBeLessThan(before[0] - 100 / TRACK.step);
    expect(host.progressOf(1)).toBeGreaterThan(before[1] + 100 / TRACK.step);
    const snap = decodeSnapshot(new DataView(host.snapshot()))!;
    expect(snap.mod).toBe(MOD_SWAP);
    expect(snap.modB).toBe(host.swapCount);
  });

  it('Leck im Tank: Ölflecken entstehen von selbst', () => {
    setTrack(0);
    const host = withoutMechanics(() => runningHost([0], MOD_LEAK));
    for (let i = 0; i < 600; i++) host.step({ steer: 0, buttons: 1 });
    expect(host.things().filter((t) => t.kind === 2).length).toBeGreaterThanOrEqual(2);
  });

  it('Kettenreaktion: ein Treffer reißt den Nachbarn mit', () => {
    setTrack(0);
    const host = withoutMechanics(() => runningHost([0, 1], MOD_CHAIN));
    host.debugPlace(0, 120, -2);
    host.debugPlace(1, 125, 2);
    host.step(NEUTRAL);
    hitKart(host.authoritative(0)!);
    for (let i = 0; i < 30; i++) host.step(NEUTRAL);
    expect(host.authoritative(1)!.spin).toBeGreaterThan(0);
  });

  it('der Snapshot trägt die Modifikation (der Mitspieler rechnet mit derselben)', () => {
    const buf = encodeSnapshot({ tick: 5, raceId: 1, phase: 1, goTick: 0, laps: 3, boxes: 0, track: 0, mod: MOD_BOMB, modA: 2, modB: 40, karts: [], things: [] });
    const snap = decodeSnapshot(new DataView(buf))!;
    expect([snap.mod, snap.modA, snap.modB]).toEqual([MOD_BOMB, 2, 40]);
    expect(V_MAX).toBeGreaterThan(0);
  });
});
