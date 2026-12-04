// Donnerschanze: Der lange Drop (Schanzenkopf +240 m → Auslauf −200 m) ist ein Flug – fahrbar für jede KI-Stärke, ohne
// Sturz, mit über vier Sekunden in der Luft und einer Landung auf dem Aufsprunghang vor dem Auslaufbogen. Dazu: der Drop
// liegt in Grundriss und Höhe wie im Plan, und die Elemente des Plans sind da.

import { afterAll, describe, expect, it } from 'vitest';
import { AI_EASY, AI_HARD, AI_MEDIUM, botCmd, newBrain } from '../../src/game/ai';
import { EV_FALL, EV_TAKEOFF, FLAG_AIR, gridState, stepKart } from '../../src/game/sim';
import { RELEASED_TRACKS, TRACK_DEFS } from '../../src/game/tracks';
import { TRACK, addProgress, progDelta, segDelta, setTrack, type Track } from '../../src/game/track';

const SCHANZE = TRACK_DEFS.findIndex((d) => d.id === 'schanze');
const DEF = TRACK_DEFS[SCHANZE];
/** Stützpunkte: Schanzenkopf (Plan-Punkt 19), Kante des Schanzentischs, Fuß des Aufsprunghangs (Plan-Punkt 0). */
const KOPF = 74;
const KANTE = 76;
const FUSS = 0;

afterAll(() => {
  setTrack(0);
});

/** Nächster Abschnitt der Hauptstrecke zum Stützpunkt k. */
function segOf(t: Track, k: number): number {
  const [x, z] = DEF.points[k];
  let best = 0;
  let bd = Infinity;
  for (let i = 0; i < t.n; i++) {
    const d = Math.hypot(t.px[i] - x, t.pz[i] - z);
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  return best;
}

interface Flug {
  from: number;
  to: number;
  ticks: number;
}

/** Ein KI-Fahrer allein auf der Strecke: Rundenzeiten, Stürze und alle Flüge (Absprung → Landung). */
function lauf(slot: number, level: number, laps: number): { lapTimes: number[]; falls: number; fluege: Flug[] } {
  const s = gridState(slot);
  const brain = newBrain(slot, level);
  let progress = progDelta(TRACK, 0, s.seg);
  const lapTimes: number[] = [];
  const fluege: Flug[] = [];
  let lapStart = 0;
  let falls = 0;
  let from = -1;
  let air = 0;
  for (let tick = 1; lapTimes.length < laps && tick < laps * 150 * 60; tick++) {
    const cmd = botCmd(s, brain, [], true, { tick, time: tick, place: 1, smoke: false });
    const before = s.seg;
    const ev = stepKart(s, cmd, { canDrive: true, speedFactor: brain.skill, time: tick });
    if (ev & EV_FALL) falls++;
    if (ev & EV_TAKEOFF) {
      from = before;
      air = 0;
    }
    if (s.flags & FLAG_AIR) air++;
    else if (air > 0) {
      fluege.push({ from, to: s.seg, ticks: air });
      air = 0;
    }
    progress = addProgress(TRACK, progress, before, s.seg);
    if (progress >= (lapTimes.length + 1) * TRACK.n) {
      lapTimes.push((tick - lapStart) / 60);
      lapStart = tick;
    }
  }
  return { lapTimes, falls, fluege };
}

describe('Donnerschanze', () => {
  it('ist freigegeben: Grad 2, Thema Schanze', () => {
    expect(SCHANZE).toBeGreaterThanOrEqual(0);
    expect(SCHANZE).toBeLessThan(RELEASED_TRACKS);
    expect(DEF.name).toBe('Donnerschanze');
    expect(DEF.grade).toBe(2);
    expect(DEF.theme).toBe('schanze');
  });

  it('der Drop liegt wie im Plan: vom Schanzenkopf (+240 m) gerade hinunter bis zum Fuß (−200 m), 224 m im Grundriss', () => {
    expect(DEF.points[KOPF]).toEqual([176.1, -111.4, 240]);
    expect(DEF.points[FUSS]).toEqual([276.4, 88.9, -200]);
    const [ax, az] = DEF.points[KOPF];
    const [bx, bz] = DEF.points[FUSS];
    const len = Math.hypot(bx - ax, bz - az);
    expect(len).toBeGreaterThan(223);
    expect(len).toBeLessThan(225);
    // Alle Stützpunkte dazwischen liegen auf der Geraden, und es geht nur bergab.
    let y = 240;
    for (let k = KOPF + 1; k < DEF.points.length; k++) {
      const [x, z, h] = DEF.points[k];
      const quer = Math.abs((x - ax) * (bz - az) - (z - az) * (bx - ax)) / len;
      expect(quer).toBeLessThan(0.3);
      expect(h).toBeLessThanOrEqual(y);
      y = h;
    }
  });

  it('der Aufsprunghang trägt: unten ist er höchstens so steil, dass man mit 34 m/s am Boden bleibt (Neigung 0,6)', () => {
    const t = setTrack(SCHANZE);
    const kante = segOf(t, KANTE);
    const fuss = segOf(t, FUSS);
    // ab 130 m hinter der Kante bis zum Fuß
    for (let i = (kante + 130) % t.n; i !== fuss; i = (i + 1) % t.n) {
      const slope = (t.py[(i + 1) % t.n] - t.py[i]) / t.step;
      expect(slope).toBeGreaterThan(-0.62);
    }
    // keine Lücke auf dem ganzen Drop: wer langsam ankommt, rutscht hinunter
    expect(t.def.ramps?.filter((r) => r.gap && r.at >= KOPF)).toHaveLength(0);
  });

  it('die Elemente des Plans sind da – höchstens 32 Kisten', () => {
    const t = setTrack(SCHANZE);
    expect(t.boxes.length).toBeLessThanOrEqual(32);
    expect(t.boxes.length).toBeGreaterThanOrEqual(24);
    expect(DEF.hazards).toHaveLength(1);
    expect(DEF.bolts).toHaveLength(3);
    expect(DEF.avalanches).toHaveLength(1);
    expect(DEF.bumps).toHaveLength(1);
    expect(DEF.rails).toHaveLength(1);
    expect((DEF.banks ?? []).length).toBeGreaterThanOrEqual(6);
    // Gletscherspalten und der Kicker am Schanzentisch
    expect(DEF.ramps?.filter((r) => r.gap)).toHaveLength(2);
    expect(DEF.ramps?.some((r) => !r.gap && r.at > KOPF && r.at < KANTE)).toBe(true);
    // Turbo-Anlaufspur: Felder über die ganze Breite bis zur Kante
    const spur = (DEF.pads ?? []).filter((p) => p.at >= 72 && p.at <= KANTE && p.halfWidth === 0);
    expect(spur.length).toBeGreaterThanOrEqual(6);
    expect(t.pads.length).toBe((DEF.pads ?? []).length);
  });

  it('jede KI-Stärke fährt ohne Sturz; auf dem Drop über vier Sekunden Flug, gelandet vor dem Auslaufbogen', () => {
    const t = setTrack(SCHANZE);
    const kante = segOf(t, KANTE);
    const fuss = segOf(t, FUSS);
    const bisFuss = segDelta(t, kante, fuss);
    for (const level of [AI_EASY, AI_MEDIUM, AI_HARD]) {
      for (let slot = 0; slot < 4; slot++) {
        const r = lauf(slot, level, 2);
        expect(r.lapTimes, `Stärke ${level}, Platz ${slot}`).toHaveLength(2);
        expect(r.falls, `Stärke ${level}, Platz ${slot}`).toBe(0);
        // (Kurze Hopser auf dem Schanzentisch zählen nicht: gemeint ist der Flug ab der Kante.)
        const drop = r.fluege.filter((f) => Math.abs(segDelta(t, kante, f.from)) < 12 && f.ticks > 30);
        expect(drop.length, `Stärke ${level}, Platz ${slot}`).toBeGreaterThanOrEqual(2);
        for (const f of drop) {
          expect(f.ticks / 60).toBeGreaterThan(4);
          const weit = segDelta(t, kante, f.to);
          expect(weit).toBeGreaterThan(100);
          expect(weit).toBeLessThan(bisFuss);
        }
      }
    }
  }, 120000);
});
