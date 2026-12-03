// Eigener Lostopf im Turnier: Der Host kann die Strecken festlegen, aus denen gelost wird – muss aber nicht (vorgegeben:
// alle). Die Regeln der Auslosung gelten im Topf genauso: keine Strecke zweimal, bevor alle im Topf dran waren, nie
// dieselbe zweimal hintereinander.

import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { advanceCycle, cleanPool, makeDraw, newCup, pickTrack, poolTracks, scoreRace } from '../../src/lobby/cup';
import { loadCycle, loadPool, savePool } from '../../src/lobby/cupCycle';
import { HostLobby } from '../../src/lobby/hostLobby';
import { seeded } from '../../src/render/build';

beforeAll(() => {
  (globalThis as unknown as { window: unknown }).window ??= globalThis;
  if (!(globalThis as { localStorage?: unknown }).localStorage) {
    const store = new Map<string, string>();
    (globalThis as unknown as { localStorage: Storage }).localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, String(v)),
      removeItem: (k: string) => void store.delete(k),
      clear: () => store.clear(),
      key: () => null,
      length: 0,
    } as Storage;
  }
});

describe('Lostopf: Rechnung', () => {
  it('eine Zahl meint alle Strecken, eine Liste genau diese', () => {
    expect(poolTracks(4)).toEqual([0, 1, 2, 3]);
    expect(poolTracks([5, 2, 5, -1, 1.5, 9])).toEqual([5, 2, 9]);
    expect(poolTracks([])).toEqual([0]);
    expect(cleanPool(null, 10)).toBeNull();
    expect(cleanPool('x', 10)).toBeNull();
    expect(cleanPool([7, 3, 3, 12, -2, 2.5], 10)).toEqual([3, 7]);
    expect(cleanPool([], 10)).toEqual([]);
  });

  it('gelost wird nur aus dem Topf – jede Strecke einmal je Runde, nie zweimal hintereinander', () => {
    const pool = [4, 11, 17, 23];
    for (let seed = 1; seed <= 30; seed++) {
      const rnd = seeded(seed);
      let cup = newCup(10, rnd);
      const got: number[] = [];
      for (let r = 0; r < 10; r++) {
        const t = pickTrack(cup, pool, rnd);
        expect(pool).toContain(t);
        got.push(t);
        cup = scoreRace(cup, t, [{ slot: 0, place: 1 }]);
      }
      expect([...got.slice(0, 4)].sort((a, b) => a - b)).toEqual(pool);
      expect([...got.slice(4, 8)].sort((a, b) => a - b)).toEqual(pool);
      for (let i = 1; i < got.length; i++) expect(got[i]).not.toBe(got[i - 1]);
    }
  });

  it('der Streifen zeigt nur Strecken aus dem Topf und bleibt auf einer davon stehen', () => {
    const pool = [2, 9, 13];
    for (let seed = 1; seed <= 20; seed++) {
      const d = makeDraw(newCup(5), pool, seeded(seed), seed);
      for (const t of d.strip) expect(pool).toContain(t);
      for (let i = 1; i < d.strip.length; i++) expect(d.strip[i]).not.toBe(d.strip[i - 1]);
    }
    // Eine einzige Strecke im Topf: Dann kommt eben immer sie.
    const one = makeDraw(newCup(3), [6], seeded(1), 1);
    expect(one.strip.every((t) => t === 6)).toBe(true);
  });

  it('die Reihum früherer Turniere gilt auch im Topf: was schon dran war, kommt erst später', () => {
    // Aus früheren Turnieren sind 3 und 8 schon dran gewesen (8 zuletzt).
    const before = { round: [3, 1, 8], last: 8 };
    for (let seed = 1; seed <= 40; seed++) {
      const t = pickTrack(newCup(3), [3, 5, 8], seeded(seed), before);
      expect(t).toBe(5);
    }
    // Waren alle Strecken des Topfs schon dran, beginnt im Topf eine neue Runde – nur die letzte nicht gleich wieder.
    const full = advanceCycle({ round: [3, 5, 8, 0], last: 5 }, [], [3, 5, 8]);
    expect(full).toEqual({ round: [], last: 5 });
    for (let seed = 1; seed <= 40; seed++) expect(pickTrack(newCup(3), [3, 5, 8], seeded(seed), { round: [3, 5, 8, 0], last: 5 })).not.toBe(5);
  });
});

describe('Lostopf: Lobby des Hosts', () => {
  const open: HostLobby[] = [];
  afterEach(() => {
    for (const l of open.splice(0)) l.close();
    vi.useRealTimers();
  });
  const lobby = (): HostLobby => {
    const l = new HostLobby('ABCD', 'token-host', 'Anna');
    open.push(l);
    return l;
  };

  it('vorgegeben sind alle Strecken; eine eigene Auswahl wird bereinigt und an alle verteilt', () => {
    vi.useFakeTimers();
    const l = lobby();
    expect(l.pool).toBeNull();
    expect(l.state().pool).toBeNull();
    expect(l.poolFor(8)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    l.setPool([5, 1, 5, 40], 30);
    expect(l.pool).toEqual([1, 5]);
    expect(l.state().pool).toEqual([1, 5]);
    expect(l.poolFor(30)).toEqual([1, 5]);
    l.setPool(null, 30);
    expect(l.pool).toBeNull();
  });

  it('mit leerem eigenem Topf lässt sich kein Turnier starten – ein Einzelrennen schon', () => {
    vi.useFakeTimers();
    const l = lobby();
    l.setPool([], 30);
    expect(l.canStart()).toBe(true);
    l.setCupRaces(3);
    expect(l.canStart()).toBe(false);
    l.setPool([4], 30);
    expect(l.canStart()).toBe(true);
  });

  it('das Turnier lost nur aus dem Topf, und solange es läuft, bleibt der Topf, wie er ist', () => {
    vi.useFakeTimers();
    localStorage.removeItem('kart.cupCycle');
    const rnd = seeded(7);
    const l = lobby();
    l.setCupRaces(5);
    l.setPool([3, 12, 20], 30);
    l.startCup(rnd);
    const got: number[] = [];
    for (let r = 0; r < 5; r++) {
      const t = l.beginDraw(30, rnd);
      expect([3, 12, 20]).toContain(t);
      for (const s of l.cup!.draw!.strip) expect([3, 12, 20]).toContain(s);
      if (r === 1) {
        l.setPool([0, 1], 30);
        expect(l.pool).toEqual([3, 12, 20]);
      }
      expect(l.finishDraw(rnd)).not.toBe('none');
      expect(l.track).toBe(t);
      got.push(t);
      l.scoreCupRace([{ slot: 0, place: 1 }]);
    }
    expect([...got.slice(0, 3)].sort((a, b) => a - b)).toEqual([3, 12, 20]);
    // Die gefahrenen Strecken zählen auch für die Reihum über alle Strecken.
    expect(loadCycle().round.length).toBeGreaterThan(0);
    for (const t of loadCycle().round) expect([3, 12, 20]).toContain(t);
    // Nach dem Turnier lässt er sich wieder ändern.
    l.setPool([0, 1], 30);
    expect(l.pool).toEqual([0, 1]);
  });

  it('übersteht ein Neuladen des Host-Bildschirms', () => {
    vi.useFakeTimers();
    const l = lobby();
    l.setCupRaces(3);
    l.setPool([8, 2], 30);
    const again = new HostLobby('ABCD', 'token-host', 'Anna', l.toSave());
    open.push(again);
    expect(again.pool).toEqual([2, 8]);
    const old = new HostLobby('ABCD', 'token-host', 'Anna', { ...l.toSave(), pool: undefined });
    open.push(old);
    expect(old.pool).toBeNull();
  });

  it('die eigene Auswahl merkt sich das Gerät', () => {
    localStorage.removeItem('kart.lostopf');
    expect(loadPool()).toEqual([]);
    savePool([4, 9]);
    expect(loadPool()).toEqual([4, 9]);
    localStorage.setItem('kart.lostopf', '{kaputt');
    expect(loadPool()).toEqual([]);
  });
});
