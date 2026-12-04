// Lindner Weg: Feldweg durchs Flusstal (game/tracks/lindner.ts, Gelände render/life/lindnerLand.ts).

import { afterAll, describe, expect, it } from 'vitest';
import { AI_EASY, AI_HARD, AI_MEDIUM, botCmd, newBrain } from '../../src/game/ai';
import { EV_FALL, gridState, stepKart } from '../../src/game/sim';
import { EDGE_DECK, EDGE_GAP, EDGE_TUNNEL, TRACK, addProgress, progDelta, setTrack } from '../../src/game/track';
import { TRACK_DEFS } from '../../src/game/tracks';
import { BACH, PEGEL, flussAbstand, landHeight, linienAbstand } from '../../src/render/life/lindnerLand';
import { DECK_D, TUNNEL_H } from '../../src/render/world';

const LINDNER = TRACK_DEFS.findIndex((d) => d.id === 'lindner');

afterAll(() => {
  setTrack(0);
});

/** Ein KI-Fahrer allein auf der Strecke, mit allem, was sich bewegt (Heuwagen, Steinschlag, Tropfsteine, Grubenband). */
function rennen(level: number, slot: number, laps: number, route = -1): { runden: number[]; stuerze: number } {
  setTrack(LINDNER);
  const s = gridState(slot);
  const brain = newBrain(slot, level);
  if (route >= 0) {
    brain.route = route;
    brain.routeLock = true;
  }
  let progress = progDelta(TRACK, 0, s.seg);
  const runden: number[] = [];
  let start = 0;
  let stuerze = 0;
  for (let tick = 1; runden.length < laps && tick < laps * 100 * 60; tick++) {
    const cmd = botCmd(s, brain, [], true, { tick, time: tick, place: 1, smoke: false });
    const before = s.seg;
    const ev = stepKart(s, cmd, { canDrive: true, speedFactor: brain.skill, time: tick });
    progress = addProgress(TRACK, progress, before, s.seg);
    if (ev & EV_FALL) stuerze++;
    if (progress >= (runden.length + 1) * TRACK.n) {
      runden.push((tick - start) / 60);
      start = tick;
    }
  }
  return { runden, stuerze };
}

describe('Lindner Weg', () => {
  it('jede KI-Stärke kommt mit allen vier Fahrern drei Runden ohne Sturz durch (Planen, Gleitflug, Sprungplatten)', () => {
    const zeilen: string[] = [];
    for (const level of [AI_EASY, AI_MEDIUM, AI_HARD]) {
      for (let slot = 0; slot < 4; slot++) {
        const r = rennen(level, slot, 3);
        zeilen.push(`  Stärke ${level} Fahrer ${slot + 1}: ${r.runden.map((x) => x.toFixed(1)).join(' / ')} s · Stürze ${r.stuerze}`);
        expect(r.runden.length).toBe(3);
        expect(r.stuerze).toBe(0);
      }
    }
    console.log(`Lindner Weg, drei Runden:\n${zeilen.join('\n')}`);
  });

  it('beide Abzweigungen sind gleichwertig – auch mit Grubenband, Steinschlag und Heuwagen', () => {
    const t = setTrack(LINDNER);
    expect(t.branches.length).toBe(2);
    const mittel: number[] = [];
    for (let route = 0; route < 4; route++) {
      let sum = 0;
      for (let slot = 0; slot < 4; slot++) {
        const r = rennen(AI_HARD, slot, 2, route);
        expect(r.runden.length).toBe(2);
        expect(r.stuerze).toBe(0);
        sum += r.runden[1];
      }
      mittel.push(sum / 4);
    }
    console.log(`Lindner Weg, zweite Runde je Weg (Hauptweg, Steinbruch, Mühlenkamm, beide): ${mittel.map((x) => x.toFixed(1)).join(' / ')} s`);
    expect(Math.max(...mittel) - Math.min(...mittel)).toBeLessThan(2);
  });

  it('Kreuzungen: wo zwei Fahrbahnen übereinander liegen, ist die obere eine Brücke mit voller lichter Höhe', () => {
    const t = setTrack(LINDNER);
    let kreuzungen = 0;
    for (let a = 0; a < t.total; a++) {
      for (let b = a + 1; b < t.total; b++) {
        if (Math.abs(progDelta(t, a, b)) < 70 || t.twin[a] >= 0 || t.twin[b] >= 0) continue;
        const d = Math.hypot(t.px[a] - t.px[b], t.pz[a] - t.pz[b]);
        if (d >= t.wh[a] + t.wh[b]) continue;
        kreuzungen++;
        const [oben, unten] = t.py[a] > t.py[b] ? [a, b] : [b, a];
        expect(t.edge[oben] & EDGE_DECK, `${oben} über ${unten}`).not.toBe(0);
        // Unterkante der Brücke bis zur Fahrbahn darunter: mindestens so hoch wie ein Tunnel
        expect(t.py[oben] - DECK_D - t.py[unten], `${oben} über ${unten}`).toBeGreaterThanOrEqual(TUNNEL_H);
      }
    }
    // Viadukt über Hohlweg und Zufahrt, Mühlenkamm über die Nordstraße
    expect(kreuzungen).toBeGreaterThan(0);
  });

  it('Gelände: der Fluss läuft nur unter der Holzbrücke und dem Gleitflug durch, der Wiesenbach unter den Planen', () => {
    const t = setTrack(LINDNER);
    let unterBruecke = Infinity;
    let unterFlug = Infinity;
    let unterPlanen = Infinity;
    for (let i = 0; i < t.total; i++) {
      const df = flussAbstand(t.px[i], t.pz[i]);
      if (t.edge[i] & EDGE_GAP) {
        if (i < 120) unterPlanen = Math.min(unterPlanen, linienAbstand(t.px[i], t.pz[i], BACH));
        else unterFlug = Math.min(unterFlug, df);
      } else if (t.edge[i] & EDGE_DECK) {
        if (i < t.n) unterBruecke = Math.min(unterBruecke, df);
      } else {
        // Neben einer Fahrbahn auf dem Boden bleibt das Ufer weit genug weg
        expect(df, `Abschnitt ${i}`).toBeGreaterThan(t.wh[i] + 10);
      }
    }
    expect(unterBruecke).toBeLessThan(3);
    expect(unterFlug).toBeLessThan(3);
    expect(unterPlanen).toBeLessThan(3);
  });

  it('Gelände: unter Viadukt und Brücken bleibt Luft, unter Holzbrücke und Gleitflug steht Wasser, über dem Stollen liegt der Felsriegel', () => {
    const t = setTrack(LINDNER);
    let ueberWasser = 0;
    for (let i = 0; i < t.total; i++) {
      if (t.edge[i] & EDGE_DECK) {
        if (flussAbstand(t.px[i], t.pz[i]) < 6) {
          // Das Flussbett liegt unter dem Wasserspiegel (theme.liquidY)
          expect(landHeight(t.px[i], t.pz[i]), `Abschnitt ${i}`).toBeLessThan(PEGEL - 2);
          ueberWasser++;
        } else if (t.py[i] > 4) {
          // Viadukt und Mühlenkamm-Brücke stehen frei (world.ts zieht das Gelände nur unter flache Brücken selbst hinab)
          expect(landHeight(t.px[i], t.pz[i]), `Abschnitt ${i}`).toBeLessThan(t.py[i] - DECK_D);
        }
      }
      // Stollen (Abzweigung Steinbruch): mitten in der Röhre liegt der Berg gut über dem First
      if (t.edge[i] & EDGE_TUNNEL && i >= t.n) {
        let innen = 0;
        for (let a = i, b = i; innen < 12 && t.edge[a] & EDGE_TUNNEL && t.edge[b] & EDGE_TUNNEL; a = t.prev[a], b = t.next[b]) innen++;
        if (innen >= 12) expect(landHeight(t.px[i], t.pz[i]), `Abschnitt ${i}`).toBeGreaterThan(t.py[i] + TUNNEL_H + 2);
      }
    }
    expect(ueberWasser).toBeGreaterThan(10);
  });
});
