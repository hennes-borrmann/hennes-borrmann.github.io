// Turnier: Strecken-Reihum über Turniere hinweg (lobby/cup.ts, lobby/cupCycle.ts, Host-Lobby).

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NO_CYCLE, advanceCycle, newCup, pickTrack } from '../../src/lobby/cup';
import { loadCycle, saveCycle } from '../../src/lobby/cupCycle';
import { HostLobby } from '../../src/lobby/hostLobby';
import { seeded } from '../../src/render/build';

class MemoryStorage {
  private m = new Map<string, string>();
  getItem(k: string): string | null {
    return this.m.get(k) ?? null;
  }
  setItem(k: string, v: string): void {
    this.m.set(k, String(v));
  }
  removeItem(k: string): void {
    this.m.delete(k);
  }
}

beforeEach(() => {
  (globalThis as unknown as { window: unknown }).window ??= globalThis;
  (globalThis as unknown as { localStorage: MemoryStorage }).localStorage = new MemoryStorage();
});

describe('Reihum-Stand', () => {
  it('füllt eine Runde und beginnt nach der letzten Strecke eine neue', () => {
    let c = advanceCycle(NO_CYCLE, [2, 0], 4);
    expect(c).toEqual({ round: [2, 0], last: 0 });
    c = advanceCycle(c, [3, 1], 4);
    expect(c).toEqual({ round: [], last: 1 });
    c = advanceCycle(c, [1], 4);
    expect(c).toEqual({ round: [1], last: 1 });
  });

  it('übergeht Strecken, die es nicht (mehr) gibt, und kommt mit weniger Strecken zurecht', () => {
    expect(advanceCycle({ round: [7, 1, 1, -3], last: 9 }, [], 4)).toEqual({ round: [1], last: -1 });
    // Stehen nur noch zwei zur Wahl und waren beide dran, beginnt eine neue Runde.
    expect(advanceCycle({ round: [0, 1, 5], last: 5 }, [], 2)).toEqual({ round: [], last: -1 });
  });

  it('wird gespeichert; kaputter oder fehlender Speicher ergibt eine leere Runde', () => {
    expect(loadCycle()).toEqual(NO_CYCLE);
    saveCycle({ round: [4, 2], last: 2 });
    expect(loadCycle()).toEqual({ round: [4, 2], last: 2 });
    localStorage.setItem('kart.cupCycle', '{kaputt');
    expect(loadCycle()).toEqual(NO_CYCLE);
    localStorage.setItem('kart.cupCycle', JSON.stringify({ round: ['a'], last: 1 }));
    expect(loadCycle()).toEqual(NO_CYCLE);
  });
});

describe('Auslosung über Turniere hinweg', () => {
  it('das nächste Turnier lost nur Strecken aus, die in dieser Runde noch nicht dran waren', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const rnd = seeded(seed);
      const before = { round: [0, 3, 5], last: 5 };
      let cup = newCup(3);
      for (let race = 0; race < 3; race++) {
        const t = pickTrack(cup, 8, rnd, before);
        expect(before.round).not.toContain(t);
        expect(cup.played).not.toContain(t);
        cup = { ...cup, played: [...cup.played, t] };
      }
    }
  });

  it('an der Rundengrenze nie dieselbe Strecke wie zuletzt', () => {
    for (let seed = 1; seed <= 40; seed++) {
      expect(pickTrack(newCup(3), 8, seeded(seed), { round: [], last: 6 })).not.toBe(6);
    }
  });
});

describe('Host-Lobby: mehrere Turniere nacheinander', () => {
  const open: HostLobby[] = [];
  afterEach(() => {
    for (const l of open.splice(0)) l.close();
    vi.useRealTimers();
  });

  /** Spielt ein ganzes Turnier in einer frischen Lobby (wie nach einem Neuladen) und gibt die Strecken zurück. */
  function playCup(races: number, offered: number, rnd: () => number): number[] {
    const lobby = new HostLobby('ABCD', 'token-host', 'Anna');
    open.push(lobby);
    lobby.setCupRaces(races);
    lobby.startCup(rnd);
    const tracks: number[] = [];
    for (let r = 0; r < races; r++) {
      tracks.push(lobby.beginDraw(offered, rnd));
      expect(lobby.finishDraw(rnd)).not.toBe('none');
      lobby.scoreCupRace([{ slot: 0, place: 1 }]);
    }
    expect(lobby.cup?.played).toEqual(tracks);
    return tracks;
  }

  it('jede Strecke kommt einmal dran, bevor sich eine wiederholt – auch über Turniergrenzen und Neuladen hinweg', () => {
    vi.useFakeTimers();
    const offered = 30;
    for (let seed = 1; seed <= 5; seed++) {
      localStorage.removeItem('kart.cupCycle');
      const rnd = seeded(seed);
      const all: number[] = [];
      // 3 + 5 + 10 + 3 + 5 + 10 + 3 + 5 + 10 + 3 + 3 = 60 Rennen = zwei volle Runden.
      for (const races of [3, 5, 10, 3, 5, 10, 3, 5, 10, 3, 3]) all.push(...playCup(races, offered, rnd));
      expect(all).toHaveLength(60);
      const full = [...Array(offered).keys()];
      expect([...all.slice(0, 30)].sort((a, b) => a - b)).toEqual(full);
      expect([...all.slice(30, 60)].sort((a, b) => a - b)).toEqual(full);
      for (let i = 1; i < all.length; i++) expect(all[i]).not.toBe(all[i - 1]);
    }
  });

  it('ein abgebrochenes Rennen zählt nicht als gefahren', () => {
    vi.useFakeTimers();
    const rnd = seeded(9);
    const lobby = new HostLobby('ABCD', 'token-host', 'Anna');
    open.push(lobby);
    lobby.setCupRaces(3);
    lobby.startCup(rnd);
    lobby.beginDraw(8, rnd);
    lobby.finishDraw(rnd);
    // Nie gewertet: Der Speicher bleibt leer.
    expect(loadCycle()).toEqual(NO_CYCLE);
  });
});
