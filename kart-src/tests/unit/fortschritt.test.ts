// Fortschritt: XP je Rennen, Fahrerstufe, Heft, Freischalten und Anlegen der Teile, Aussehen übers Netz.

import { beforeEach, describe, expect, it } from 'vitest';
import { CATALOG, cleanLook, cosmetic, itemKey, sameLook } from '../../src/progress/cosmetics';
import {
  CURRENT_ISSUE,
  LEVEL_REWARDS,
  Progress,
  XP_FIRST_TODAY,
  earnedKeys,
  levelCost,
  levelOf,
  mergeAwards,
  pageOf,
  raceXp,
  sourceOf,
} from '../../src/progress/progress';

/** Speicher des Browsers für Node. */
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
  clear(): void {
    this.m.clear();
  }
}

beforeEach(() => {
  (globalThis as unknown as { localStorage: MemoryStorage }).localStorage = new MemoryStorage();
});

describe('XP und Stufen', () => {
  it('ein Rennen bringt XP nach Platz; wer nicht ankommt, bekommt etwas fürs Dabeisein', () => {
    const sum = (l: { xp: number }[]): number => l.reduce((a, b) => a + b.xp, 0);
    expect(sum(raceXp({ place: 1, karts: 4, finished: true, special: false }))).toBe(100 + 90 + 50);
    expect(sum(raceXp({ place: 4, karts: 4, finished: true, special: false }))).toBe(100);
    expect(sum(raceXp({ place: 2, karts: 4, finished: true, special: true }))).toBe(100 + 60 + 50);
    expect(sum(raceXp({ place: 4, karts: 4, finished: false, special: false }))).toBe(40);
    // Allein gefahren: kein Sieg
    expect(sum(raceXp({ place: 1, karts: 1, finished: true, special: false }))).toBe(100);
  });

  it('Stufen werden teurer, aber nie mehr als 1000 XP', () => {
    expect(levelOf(0)).toEqual({ level: 1, into: 0, need: 250 });
    expect(levelOf(249).level).toBe(1);
    expect(levelOf(250)).toEqual({ level: 2, into: 0, need: 300 });
    expect(levelCost(100)).toBe(1000);
    let xp = 0;
    for (let n = 1; n < 10; n++) xp += levelCost(n);
    expect(levelOf(xp).level).toBe(10);
  });

  it('das Heft: dreißig Seiten, am Ende voll', () => {
    expect(CURRENT_ISSUE.pages).toHaveLength(30);
    expect(pageOf(CURRENT_ISSUE, 0)).toEqual({ page: 0, into: 0, need: CURRENT_ISSUE.perPage, done: false });
    expect(pageOf(CURRENT_ISSUE, CURRENT_ISSUE.perPage * 3 + 10).page).toBe(3);
    expect(pageOf(CURRENT_ISSUE, 1e9)).toMatchObject({ page: 30, done: true });
  });

  it('jedes Teil hat genau eine Quelle (Heft, Stufe oder Erfolg), und alle gibt es irgendwo', () => {
    const all = new Set<string>();
    for (const kind of ['hat', 'flag', 'decal', 'title'] as const) for (const c of CATALOG[kind]) all.add(itemKey(kind, c.id));
    const sources = earnedKeys(1e9, 1e9, { races: 99, wins: 99, cupWins: 9, specials: 9 });
    expect(new Set(sources).size).toBe(sources.length);
    expect(new Set(sources)).toEqual(all);
    for (const key of all) {
      const [kind, id] = key.split(':') as ['hat', string];
      expect(sourceOf(kind, Number(id))).not.toBe('');
    }
    for (const [, kind, id] of LEVEL_REWARDS) expect(cosmetic(kind, id)).not.toBeNull();
  });
});

describe('Stand im Speicher', () => {
  it('XP sammeln, Seiten freischalten, Teile anlegen – und nach dem Neuladen ist alles noch da', () => {
    const p = new Progress();
    expect(p.look()).toEqual({ hat: 0, flag: 0, decal: 0, title: 1, level: 1 });
    const first = p.award({ place: 1, karts: 4, finished: true, special: true });
    // Tagesbonus nur beim ersten Rennen des Tages
    expect(first.lines.some((l) => l.label === 'Erstes Rennen heute' && l.xp === XP_FIRST_TODAY)).toBe(true);
    const second = p.award({ place: 1, karts: 4, finished: true, special: false });
    expect(second.lines.some((l) => l.label === 'Erstes Rennen heute')).toBe(false);
    expect(p.xp).toBe(first.gained + second.gained);
    // Seite 1 des Hefts (Boxenmütze) ist geschafft
    expect(first.gained + second.gained).toBeGreaterThanOrEqual(CURRENT_ISSUE.perPage);
    expect([...first.unlocked, ...second.unlocked].map((c) => c.name)).toContain('Boxenmütze');
    expect(p.has('hat', 1)).toBe(true);
    expect(p.isNew('hat', 1)).toBe(true);
    p.markSeen('hat');
    expect(p.isNew('hat', 1)).toBe(false);
    // Nur Freigeschaltetes lässt sich anlegen.
    p.equip('hat', 5);
    expect(p.equipped('hat')).toBe(0);
    p.equip('hat', 1);
    expect(p.look().hat).toBe(1);
    expect(p.stats.specials).toBe(1);

    const again = new Progress();
    expect(again.xp).toBe(p.xp);
    expect(again.look()).toEqual(p.look());
    expect(again.isNew('hat', 1)).toBe(false);
  });

  it('Turnierende: Bonus nach Rang, und der Turniersieg schaltet seinen Titel frei', () => {
    const p = new Progress();
    const a = p.award(null, 1);
    expect(a.gained).toBe(250);
    expect(a.unlocked.map((c) => c.name)).toContain('Turnierschreck');
    expect(p.stats.races).toBe(0);
    const both = mergeAwards(p.award({ place: 2, karts: 3, finished: true, special: false }), p.award(null, 3));
    expect(both.gained).toBe(both.lines.reduce((s, l) => s + l.xp, 0));
  });

  it('ein kaputter Speicher fängt von vorn an; unbekannte Teile werden nicht angelegt', () => {
    // (Was als freigeschaltet im Speicher steht, gilt – schummeln lässt sich ohne Server ohnehin, siehe progress.ts.)
    localStorage.setItem('kart.progress', JSON.stringify({ v: 1, xp: 0, unlocked: ['hat:11'], equip: { hat: 11, flag: 99, title: 'x' } }));
    const p = new Progress();
    expect(p.look().hat).toBe(11);
    expect(p.look().flag).toBe(0);
    localStorage.setItem('kart.progress', '{kaputt');
    expect(new Progress().xp).toBe(0);
  });
});

describe('Aussehen übers Netz', () => {
  it('unbekannte Teile werden zu „keins“, die Stufe bleibt im Rahmen', () => {
    expect(cleanLook({ hat: 3, flag: 999, decal: -1, title: 2, level: 5000 })).toEqual({ hat: 3, flag: 0, decal: 0, title: 2, level: 999 });
    expect(cleanLook(null)).toEqual({ hat: 0, flag: 0, decal: 0, title: 0, level: 1 });
    expect(cleanLook('Hut')).toEqual({ hat: 0, flag: 0, decal: 0, title: 0, level: 1 });
    expect(sameLook(cleanLook({ hat: 1 }), cleanLook({ hat: 1 }))).toBe(true);
  });
});
