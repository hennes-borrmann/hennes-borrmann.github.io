// Orgelwerk (Strecke 26) – was die Strecke verspricht:
//   – Messlatte: rund 1,5 km, Höhenwechsel, eine Steilkurve über 25°, zwei Abzweigungen (eine echte Abkürzung mit Zeitfenster,
//     eine gleichwertige), Stellen über der eigenen Strecke;
//   – der Takt: Registerzug (Tor) und Orgelwind folgen der Rennzeit auf ganzen Schlägen (TAKT, REGISTER); das Orgelstück
//     läuft im selben Tempo und richtet sich nach der Rennzeit (Register auf der Eins jeder Viertaktgruppe);
//   – der Windschacht: Solange die Pfeifen blasen, hebt ihr Wind über den Schacht auf die höhere Galerie und führt zur Mitte;
//     ohne Wind fällt man hinein. Wer durch die offene Mündung fährt, kommt hinüber – auch langsam, auch bei geringer
//     Schwerkraft. Die KI nimmt den Schacht nur bei offener Mündung und spart dann 1,5–4 s;
//   – Pauken (Trampoline mit eigener Optik) in drei Rollen: an der Bande der Paukenkehre, schmal am Rand des Pfeifenwalds,
//     als Kette über den Orchestergraben. Der Plan der KI trägt jede Stärke, keine Stufe stürzt, Timing bringt etwas;
//   – die Tastenbrücke: Reihen aus fünf Tasten; wer die Ideallinie fährt, spielt das Thema.

import { afterAll, describe, expect, it } from 'vitest';
import { taktSchritt } from '../../src/audio/music';
import { SONGS, compileSong } from '../../src/audio/songs';
import { ORGEL_STUECK } from '../../src/audio/stuecke/orgel';
import { AI_EASY, AI_HARD, AI_LEVEL_NAMES, AI_MEDIUM, AI_PRO, AI_VERY_EASY, botCmd, botSpeed, newBrain, racingLine, trampPlan } from '../../src/game/ai';
import { PIPE_ABOVE, SPRING_PERFECT, pipeBlowing, pipeBreath, pipeCycle, planActive } from '../../src/game/mechanics';
import { MOD_MOON } from '../../src/game/mods';
import { tasteAt, tastenKlang, tastenTon, tastenfeld, THEMA } from '../../src/game/orgel';
import { BTN_DRIFT, BTN_GAS, EV_FALL, EV_WALL, FLAG_AIR, TURBO_TICKS, gridState, springEvent, stepKart, type Cmd, type KartState } from '../../src/game/sim';
import { EDGE_DECK, EDGE_GAP, TRACK, addProgress, gateShut, getTrack, pipeAt, progDelta, proj, projectOnTrack, rightX, rightZ, setTrack, trackHeading } from '../../src/game/track';
import { TRACK_DEFS } from '../../src/game/tracks';
import { REGISTER, TAKT } from '../../src/game/tracks/orgel';
import { withoutMechanics } from './helpers';

const ORGEL = TRACK_DEFS.findIndex((d) => d.id === 'orgel');
const COAST: Cmd = { steer: 0, buttons: 0 };

afterAll(() => setTrack(0));

/** Kart auf Abschnitt seg, seitlich lat, in Fahrtrichtung, mit Tempo v. */
function placeAt(s: KartState, seg: number, lat = 0, v = 0): void {
  const t = TRACK;
  s.seg = seg;
  s.x = t.px[seg] + rightX(t, seg) * lat;
  s.z = t.pz[seg] + rightZ(t, seg) * lat;
  s.y = t.py[seg] + lat * t.bank[seg];
  s.heading = trackHeading(t, seg);
  s.vx = Math.sin(s.heading) * v;
  s.vz = Math.cos(s.heading) * v;
}

/** Lenkt auf die Fahrbahn 10 m voraus (Mitte oder seitlich lat); Gas nach Wunsch. */
function follow(s: KartState, gas: boolean, lat = 0): Cmd {
  const t = TRACK;
  projectOnTrack(t, s.x, s.z, s.seg);
  let a = proj.seg;
  for (let k = 0; k < 10; k++) a = t.next[a];
  let err = Math.atan2(t.px[a] + rightX(t, a) * lat - s.x, t.pz[a] + rightZ(t, a) * lat - s.z) - s.heading;
  while (err > Math.PI) err -= 2 * Math.PI;
  while (err < -Math.PI) err += 2 * Math.PI;
  return { steer: Math.max(-127, Math.min(127, Math.round(-err * 400))), buttons: gas ? BTN_GAS : 0 };
}

/**
 * KI-Fahrer von start bis goal (Abschnitte der Hauptstrecke) ab Rennzeit t0, Weg fest (route ≥ 0) oder frei gewählt (−1):
 * Fahrzeit (s), Stürze, ob er auf der Abzweigung k war und wann er ihre Mündung erreichte.
 */
function run(start: number, goal: number, route: number, t0: number, k: number, level = AI_HARD): { time: number; falls: number; onBranch: boolean; mouth: number } {
  const t = TRACK;
  const s = gridState(0);
  placeAt(s, start, 0, 22);
  const brain = newBrain(0, level);
  if (route >= 0) {
    brain.route = route;
    brain.routeLock = true;
  }
  let progress = t.prog[start];
  const need = progress + progDelta(t, start, goal);
  let falls = 0;
  let onBranch = false;
  let mouth = -1;
  for (let tick = t0; tick < t0 + 60 * 60; tick++) {
    const cmd = botCmd(s, brain, [], true, { tick, time: tick, place: 1, smoke: false });
    const before = s.seg;
    if (stepKart(s, cmd, { canDrive: true, speedFactor: brain.skill, time: tick }) & EV_FALL) falls++;
    if (mouth < 0 && t.branchOf[s.seg] === k && t.twin[s.seg] < 0) mouth = tick;
    if (t.branchOf[s.seg] === k && t.twin[s.seg] < 0) onBranch = true;
    progress = addProgress(t, progress, before, s.seg);
    if (progress >= need) return { time: (tick - t0) / 60, falls, onBranch, mouth };
  }
  return { time: Infinity, falls, onBranch, mouth };
}

describe('Orgelwerk', () => {
  const t = getTrack(ORGEL);

  it('erfüllt die Messlatte: Länge, Höhen, Steilkurve, Abzweigungen, Brücken über der eigenen Strecke', () => {
    expect(t.length).toBeGreaterThan(1400);
    expect(t.length).toBeLessThan(1560);
    let lo = Infinity;
    let hi = -Infinity;
    let bank = 0;
    let turn = 0;
    let deck = 0;
    for (let s = 0; s < t.n; s++) {
      lo = Math.min(lo, t.py[s]);
      hi = Math.max(hi, t.py[s]);
      bank = Math.max(bank, Math.abs(t.bank[s]));
      const n = (s + 1) % t.n;
      turn += Math.abs(Math.atan2(t.tx[s] * t.tz[n] - t.tz[s] * t.tx[n], t.tx[s] * t.tx[n] + t.tz[s] * t.tz[n]));
      if (t.edge[s] & EDGE_DECK) deck += t.step;
    }
    console.log(`Orgelwerk: ${t.length.toFixed(0)} m, Höhe ${lo.toFixed(1)} … ${hi.toFixed(1)} m, Steilkurve ${((Math.atan(bank) * 180) / Math.PI).toFixed(1)}°, ${(turn / (2 * Math.PI)).toFixed(2)} Umdrehungen, frei stehend ${deck.toFixed(0)} m`);
    expect(hi - lo).toBeGreaterThan(10);
    expect((Math.atan(bank) * 180) / Math.PI).toBeGreaterThan(25);
    expect(turn / (2 * Math.PI)).toBeGreaterThan(3);
    expect(deck).toBeGreaterThan(500);
    // Zwei Abzweigungen: der Windschacht (Zeitfenster) und außen um den Orchestergraben (gleichwertig).
    expect(t.def.branches!.map((b) => b.shortcut)).toEqual(['window', undefined]);
    // Die Galerie führt über die eigene Strecke (die Ausfahrt der Steilkurve läuft darunter hindurch).
    let crossing = false;
    for (let a = 0; a < t.n && !crossing; a += 2) {
      for (let b = 0; b < t.n; b += 2) {
        if (Math.abs(progDelta(t, a, b)) < 80) continue;
        if (Math.hypot(t.px[a] - t.px[b], t.pz[a] - t.pz[b]) < 4 && Math.abs(t.py[a] - t.py[b]) > 6) crossing = true;
      }
    }
    expect(crossing).toBe(true);
  });

  it('der Takt: Registerzug und Orgelwind folgen der Rennzeit auf ganzen Schlägen', () => {
    setTrack(ORGEL);
    expect(TAKT.beat).toBe(Math.round((60 * 60) / TAKT.bpm));
    expect(TAKT.bar).toBe(4 * TAKT.beat);
    const P = REGISTER.beats * TAKT.beat;
    const gate = t.gates.find((g) => t.branchOf[g.first] === 0)!;
    const w = t.pipes[0];
    expect(t.pipes.length).toBe(1);
    expect(gate.plan.period).toBe(P);
    expect(w.period).toBe(P);
    expect(w.on).toBe(REGISTER.blow * TAKT.beat);
    expect(w.warn).toBe(REGISTER.breath * TAKT.beat);
    // Alles auf ganzen Schlägen: Mit dem Ziehen des Registers (Schlag 0) beginnen die Pfeifen zu blasen.
    for (let k = 1; k < 4; k++) {
      const z = k * P;
      expect(planActive(gate.plan, z - 1)).toBe(true);
      expect(planActive(gate.plan, z)).toBe(false);
      expect(planActive(gate.plan, z + REGISTER.open * TAKT.beat - 1)).toBe(false);
      expect(planActive(gate.plan, z + REGISTER.open * TAKT.beat)).toBe(true);
      expect(pipeBlowing(w, z - 1)).toBe(false);
      expect(pipeBlowing(w, z)).toBe(true);
      expect(pipeBlowing(w, z + w.on - 1)).toBe(true);
      expect(pipeBlowing(w, z + w.on)).toBe(false);
      // Die Pfeifen holen vorher Luft (Vorwarnung), sonst ist Ruhe.
      expect(pipeBreath(w, z - 1)).toBeGreaterThan(0.9);
      expect(pipeBreath(w, z - w.warn - 1)).toBe(0);
      expect(pipeCycle(w, z) % TAKT.beat).toBe(0);
    }
  });

  it('Musik im Takt: das Orgelstück teilt Tempo und Viertaktgruppen mit der Strecke, der Sequenzer folgt der Rennzeit', () => {
    setTrack(ORGEL);
    expect(ORGEL_STUECK.takt).toBe(true);
    expect(SONGS.orgel).toBe(ORGEL_STUECK);
    expect(ORGEL_STUECK.bpm).toBe(TAKT.bpm);
    const song = compileSong(ORGEL_STUECK, 'orgel');
    // Ein Registerzyklus = vier Takte des Stücks (je Schlag vier Schritte); jede Wiederholung beginnt wieder auf seiner Eins.
    const cycle = REGISTER.beats * 4;
    expect(song.steps % cycle).toBe(0);
    for (const s of Object.values(ORGEL_STUECK.sections)) expect((s.bars * 16) % cycle).toBe(0);
    const dur = 15 / ORGEL_STUECK.bpm;
    // Nah am Takt: sanft nachziehen, derselbe Schritt.
    let r = taktSchritt(10 + 5 * dur + 0.01, 10 + 5 * dur - 0.06, 10, dur, song.steps, 5);
    expect(r.step).toBe(5);
    expect(r.time).toBeCloseTo(10 + 5 * dur + 0.0075, 9);
    // Falscher Schritt oder zu weit daneben: auf den ersten Schritt nach jetzt springen.
    r = taktSchritt(10.5, 10.43, 10, dur, song.steps, 77);
    expect(r.step).toBe(Math.ceil(0.45 / dur));
    expect(r.time).toBeCloseTo(10 + r.step * dur, 9);
    // Während des Countdowns (Rennzeit negativ) zählt das Stück auf seine Eins bei „Los“ hin.
    r = taktSchritt(17.5, 17, 20, dur, song.steps, 0);
    expect(song.steps - r.step).toBe(Math.floor(2.98 / dur));
    // Ein Sequenzer, der frei vor dem Rennen läuft und dann der Rennzeit folgt (Rennzeit 0 bei Audiozeit 3, Pumpen alle
    // 25 ms wie in audio/index.ts): Danach liegt jeder Schritt genau im Takt, und auf der Eins jeder Viertaktgruppe des
    // Stücks wird der Registerzug gezogen – das Tor zum Windschacht geht auf.
    const gate = t.gates.find((g) => t.branchOf[g.first] === 0)!;
    const anchor = 3;
    let next = 0.06;
    let step = 0;
    let checked = 0;
    for (let now = 0; now < 60; now += 0.025) {
      if (now > 1) ({ time: next, step } = taktSchritt(next, now, anchor, dur, song.steps, step));
      while (next < now + 0.12) {
        if (now > 1.2) {
          const k = Math.round((next - anchor) / dur);
          expect(Math.abs(next - (anchor + k * dur))).toBeLessThan(1e-6);
          expect(((k % song.steps) + song.steps) % song.steps).toBe(step);
          const tick = Math.round((next - anchor) * 60);
          if (step % cycle === 0 && tick >= 0) {
            expect(planActive(gate.plan, tick)).toBe(false);
            expect(planActive(gate.plan, tick - 1)).toBe(tick === 0 ? planActive(gate.plan, -1) : true);
            checked++;
          }
        }
        next += dur;
        step = (step + 1) % song.steps;
      }
    }
    expect(checked).toBeGreaterThan(8);
  });

  it('Windschacht: der Wind trägt über den Schacht auf die Galerie und führt zur Mitte – ohne Wind fällt man hinein', () => {
    setTrack(ORGEL);
    const w = t.pipes[0];
    // Kante, Schacht und Galerie: hinter dem Schacht liegt die Fahrbahn gut 3 m höher als davor.
    let lip = -1;
    let far = -1;
    for (let i = w.first; i < w.first + w.count; i++) {
      if (lip < 0 && t.edge[i] & EDGE_GAP) lip = i - 1;
      if (lip >= 0 && far < 0 && !(t.edge[i] & EDGE_GAP)) far = i;
    }
    expect(lip).toBeGreaterThan(0);
    expect(far).toBeGreaterThan(lip);
    expect(t.py[far] - t.py[lip]).toBeGreaterThan(3);
    expect(w.top).toBeGreaterThan(t.py[far] + 0.5);
    const gate = t.gates.find((g) => t.branchOf[g.first] === 0)!;
    /** Ein Kart fährt mit Tempo v und seitlich lat auf die Kante zu (Start zur Rennzeit start, from: Abschnitt). */
    const cross = (v: number, lat: number, start: number, mod = 0, from = w.first - 12): { fell: boolean; maxY: number; farLat: number } => {
      const s = gridState(0);
      placeAt(s, from, lat, v);
      let maxY = -Infinity;
      let farLat = Number.NaN;
      for (let tick = start; tick < start + 6 * 60; tick++) {
        // Geradeaus, ohne zu lenken – der Wind soll führen.
        const ev = stepKart(s, { steer: 0, buttons: BTN_GAS }, { canDrive: true, speedFactor: 1, time: tick, mod });
        if (ev & EV_FALL) return { fell: true, maxY, farLat };
        maxY = Math.max(maxY, s.y);
        if (s.seg === far + 3) {
          projectOnTrack(t, s.x, s.z, s.seg);
          farLat = proj.lat;
        }
        if (s.seg > far + 30 && (s.flags & FLAG_AIR) === 0) return { fell: false, maxY, farLat };
      }
      return { fell: true, maxY, farLat };
    };
    const P = w.period;
    // Bläst der Wind: hinüber – ob schnell oder langsam, mittig oder schräg vom Rand (er führt zur Mitte).
    for (const [v, lat] of [
      [26, 0],
      [16, 0],
      [12, 0],
      [26, 3.5],
      [20, -3.5],
    ]) {
      const r = cross(v, lat, 10 * P);
      expect(r.fell, `${v} m/s, seitlich ${lat}`).toBe(false);
      expect(r.maxY).toBeLessThan(w.top + PIPE_ABOVE);
      expect(Math.abs(r.farLat), `${v} m/s, seitlich ${lat}`).toBeLessThan(2.5);
    }
    // Auch bei geringer Schwerkraft (Mondscheinfahrt) trägt er.
    expect(cross(22, 0, 10 * P, MOD_MOON).fell).toBe(false);
    // Bläst er nicht: Man fällt in den Schacht. (Start hinter der Mündung – ist der Register eingefahren, sperrt sie.)
    expect(gate.first + gate.count).toBeLessThan(w.first);
    expect(cross(26, 0, 10 * P + w.on + 5, 0, gate.first + gate.count).fell).toBe(true);
    // Wer im letzten Augenblick durch die offene Mündung fährt, kommt mit 12 m/s noch hinüber: Der Wind bläst lange genug.
    const s = gridState(0);
    const lastOpen = 10 * P + REGISTER.open * TAKT.beat - 1;
    placeAt(s, gate.first + gate.count - 1, 0, 12);
    let fell = false;
    for (let tick = lastOpen; tick < lastOpen + 8 * 60; tick++) {
      const cmd = follow(s, true);
      // (Langsam bleiben: höchstens 12 m/s, solange er am Boden ist.)
      if ((s.flags & FLAG_AIR) === 0 && Math.hypot(s.vx, s.vz) > 12) cmd.buttons = 0;
      if (stepKart(s, cmd, { canDrive: true, speedFactor: 1, time: tick }) & EV_FALL) fell = true;
      if (s.seg > far + 20) break;
    }
    expect(fell).toBe(false);
    // Unter dem Schacht reicht der Wind nicht hinab – wer zu tief gefallen ist, bleibt unten.
    expect(pipeAt(t, lip + 3, 0, w.base - 10)).toBe(-1);
  });

  it('Mündung: Der Registerzug sperrt nur die Einfahrt – wer drin ist, fährt weiter, und niemand sitzt fest', () => {
    // Ein Mensch steuert vor der Gabelung in den Windschacht; ist der Register eingefahren, bevor er drin ist, bleibt er
    // auf der Hauptstrecke. Gemessen: wie lange er höchstens auf der Stelle steht (in 1,5 m Umkreis), und wohin er kommt.
    // Angefahren wird die Gabelung vom Öffnen bis kurz nach dem Schließen, voll und mit wenig Tempo. (Früher drückte
    // die durchlaufende Bande, wer beim Zugehen tief in der Mündung steckte, gegen den Keil – bis zu 4 s fest.)
    const t = setTrack(ORGEL);
    const gate = t.gates.find((g) => t.branchOf[g.first] >= 0)!;
    expect(gate.entryOnly).toBe(true);
    const k = t.branchOf[gate.first];
    const b = t.branches[k];
    const P = gate.plan.period;
    const close = gate.plan.spans[0];
    const fork = t.twin[gate.first];
    const far = gate.first + 70;
    const near = (s: KartState, from: number): number => {
      let best = from;
      let bd = Infinity;
      for (let q = Math.max(0, from - 5); q < Math.min(b.count, from + 30); q++) {
        const d = Math.hypot(t.px[b.first + q] - s.x, t.pz[b.first + q] - s.z);
        if (d < bd) {
          bd = d;
          best = q;
        }
      }
      return best;
    };
    /** v: so schnell fährt er höchstens (am Boden, Gas los darüber; 0 = Vollgas); lead: so viele Ticks vor dem Schließen ist er an der Gabelung (ungefähr). */
    const drive = (v: number, lead: number): { at: number; out: 'drüber' | 'Haupt' | 'Sturz'; stuck: number } => {
      const s = gridState(0);
      let m0 = fork;
      for (let q = 0; q < 12; q++) m0 = t.prev[m0];
      const v0 = v > 0 ? v : 26;
      placeAt(s, m0, 0, v0);
      const t0 = P * 10 + close - lead - Math.round(((12 * t.step) / v0) * 60);
      let j = 0;
      let ax = s.x;
      let az = s.z;
      let still = t0;
      let stuck = 0;
      let main = false;
      let at = NaN;
      let gone = 0;
      for (let tick = t0; tick < t0 + 15 * 60; tick++) {
        if (Number.isNaN(at) && (s.seg === fork || t.branchOf[s.seg] === k)) at = tick - P * 10 - close;
        // Ist der Register zu und er auf der Hauptstrecke, gibt er auf und fährt dort weiter.
        if (!main && !Number.isNaN(at) && t.branchOf[s.seg] < 0 && gateShut(t, gate.first, tick, 0)) main = true;
        let to: number;
        if (!main) {
          j = near(s, j);
          to = b.first + Math.min(b.count - 1, j + 8);
        } else {
          to = t.branchOf[s.seg] >= 0 && t.twin[s.seg] >= 0 ? t.twin[s.seg] : s.seg;
          for (let q = 0; q < 10; q++) to = t.next[to];
          gone++;
        }
        let err = Math.atan2(t.px[to] - s.x, t.pz[to] - s.z) - s.heading;
        while (err > Math.PI) err -= 2 * Math.PI;
        while (err < -Math.PI) err += 2 * Math.PI;
        const gas = v === 0 || (s.flags & FLAG_AIR) !== 0 || Math.hypot(s.vx, s.vz) < v;
        const ev = stepKart(s, { steer: Math.max(-127, Math.min(127, Math.round(-err * 400))), buttons: gas ? BTN_GAS : 0 }, { canDrive: true, speedFactor: 1, time: tick });
        if (ev & EV_FALL) return { at, out: 'Sturz', stuck };
        if (Math.hypot(s.x - ax, s.z - az) > 1.5) {
          ax = s.x;
          az = s.z;
          still = tick;
        } else stuck = Math.max(stuck, tick - still);
        if (!main && s.seg >= far && t.branchOf[s.seg] === k) return { at, out: 'drüber', stuck };
        if (main && gone > 240) return { at, out: 'Haupt', stuck };
      }
      return { at, out: main ? 'Haupt' : 'Sturz', stuck };
    };
    const lines: string[] = [];
    let worst = 0;
    for (const v of [0, 12, 6]) {
      const row: string[] = [];
      for (let lead = 145; lead >= -15; lead -= 5) {
        const r = drive(v, lead);
        row.push(`${r.at}:${r.out}${r.stuck > 15 ? ` ${(r.stuck / 60).toFixed(2)} s` : ''}`);
        worst = Math.max(worst, r.stuck);
        expect(r.stuck, `${v || 'Vollgas'} m/s, an der Gabelung ${r.at} Ticks vor dem Schließen`).toBeLessThan(30);
        // Wer erst bei geschlossenem Register an der Gabelung ist, kommt nicht hinein.
        if (r.at >= 0) expect(r.out, `${v || 'Vollgas'} m/s, an der Gabelung ${r.at} Ticks nach dem Schließen`).toBe('Haupt');
        // Voll: Niemand stürzt. Wer bei grünen Lampen an der Gabelung ist, ist beim Schließen drin und kommt hinüber;
        // wer erst bei gelben kommt, bleibt draußen (oder ist gerade noch drin).
        if (v === 0) {
          expect(r.out).not.toBe('Sturz');
          if (r.at < -2 * TAKT.beat) expect(r.out, `voll, an der Gabelung ${r.at} Ticks vor dem Schließen`).toBe('drüber');
        }
      }
      lines.push(`${v || 'Vollgas'}${v ? ' m/s' : ''}: ${row.join(' ')}`);
    }
    console.log(`Orgelwerk Mündung (an der Gabelung, Ticks relativ zum Schließen : Ausgang): längstes Stehen ${(worst / 60).toFixed(2)} s\n  ${lines.join('\n  ')}`);
  });

  it('Windschacht: die KI nimmt ihn nur bei offener Mündung, stürzt nie und spart dann 1,5–4 s', () => {
    setTrack(ORGEL);
    const k = 0;
    const b = t.branches[k];
    const start = (b.from - 90 + t.n) % t.n;
    const goal = (b.to + 20) % t.n;
    const around = withoutMechanics(() => run(start, goal, 0, 600, k));
    const gate = t.gates.find((g) => t.branchOf[g.first] === k)!;
    let best = Infinity;
    let used = 0;
    let runs = 0;
    let worst = 0;
    for (const level of [AI_HARD, AI_PRO]) {
      for (let t0 = 600; t0 < 600 + gate.plan.period; t0 += 20) {
        const r = run(start, goal, -1, t0, k, level);
        runs++;
        expect(r.falls).toBe(0);
        // Nie in der langen Mündung eingesperrt, weil der Register einfuhr, als sie noch darin war (das kostete Sekunden).
        worst = Math.max(worst, r.time);
        if (r.onBranch) {
          used++;
          best = Math.min(best, r.time);
          // … und nur, wenn das Tor offen war, als sie die Mündung erreichte
          expect(planActive(gate.plan, r.mouth)).toBe(false);
        }
      }
    }
    console.log(`Orgelwerk Windschacht: außen herum ${around.time.toFixed(2)} s · über den Schacht (bestes Zeitfenster) ${best.toFixed(2)} s · genommen in ${used} von ${runs} Anfahrten · langsamste Anfahrt ${worst.toFixed(2)} s`);
    expect(used).toBeGreaterThan(0);
    expect(worst).toBeLessThan(around.time + 1);
    expect(around.time - best).toBeGreaterThan(1.5);
    expect(around.time - best).toBeLessThan(4);
  });

  it('Pauken: drei Rollen (an der Bande, schmal am Rand, Kette über den Graben), alle mit der Optik „pauke“', () => {
    setTrack(ORGEL);
    const ps = t.trampolines;
    expect(ps.every((p) => p.skin === 'pauke')).toBe(true);
    const wall = ps.filter((p) => p.wall !== 0);
    const narrow = ps.filter((p) => p.wall === 0 && !p.island);
    const chain = ps.filter((p) => p.island);
    expect(wall.length).toBeGreaterThanOrEqual(1);
    expect(narrow.length).toBeGreaterThanOrEqual(1);
    expect(narrow.every((p) => p.halfWidth < 2.5 && Math.abs(p.lat) > 2)).toBe(true);
    expect(chain.length).toBeGreaterThanOrEqual(3);
    // Der Plan der KI trägt jede Stärke über die Kette (ohne Timing; mit Timing schneller).
    const first = ps.indexOf(chain[0]);
    for (const sf of [0.8, 0.86, 0.9, 0.95, 1]) {
      const p = trampPlan(t, first, sf);
      expect(p.plain, `Tempo-Faktor ${sf}`).toBeGreaterThan(0);
    }
  });

  it('Paukenkette: keine Stufe stürzt, der Profi timt, und Timing bringt messbar etwas', () => {
    setTrack(ORGEL);
    const ps = t.trampolines;
    const first = ps.find((p) => p.island)!;
    const last = ps.filter((p) => p.island).pop()!;
    const goal = (last.seg + last.count + 40) % t.n;
    const lines: string[] = [];
    let pro = { time: 0, perfect: 0, bounces: 0 };
    for (const level of [AI_VERY_EASY, AI_EASY, AI_MEDIUM, AI_HARD, AI_PRO]) {
      let falls = 0;
      let bounces = 0;
      let perfect = 0;
      let time = 0;
      for (const slot of [0, 1, 2, 3]) {
        const s = gridState(slot);
        placeAt(s, (first.seg - 110 + t.n) % t.n, 0, 20);
        const brain = newBrain(slot, level);
        brain.route = 0;
        brain.routeLock = true;
        let tick = 0;
        for (; tick < 900; tick++) {
          const c = botCmd(s, brain, [], true, { tick, time: tick, place: 1, smoke: false });
          if (stepKart(s, c, { canDrive: true, speedFactor: botSpeed(brain, brain.skill), time: tick }) & EV_FALL) falls++;
          const e = springEvent(s);
          if (e !== 0) {
            bounces++;
            if (e & SPRING_PERFECT) perfect++;
          }
          if (s.seg === goal) break;
        }
        time += tick / 60 / 4;
      }
      lines.push(`${AI_LEVEL_NAMES[level]}: ${time.toFixed(2)} s, Stürze ${falls}, Federn ${bounces}, davon perfekt ${perfect}`);
      expect(falls, AI_LEVEL_NAMES[level]).toBe(0);
      if (level === AI_PRO) pro = { time, perfect, bounces };
    }
    console.log(`Orgelwerk Paukenkette (je vier Fahrer):\n  ${lines.join('\n  ')}`);
    expect(pro.perfect).toBeGreaterThanOrEqual(pro.bounces - 1);
    // Timing bringt etwas: dieselbe Fahrt geradeaus mit vollem Gas – einmal ohne Drift-Tipp, einmal mit Tipp vor jedem Aufprall.
    const straight = (tap: boolean): number => {
      const s = gridState(0);
      placeAt(s, (first.seg - 40 + t.n) % t.n, first.lat, 22);
      let tick = 0;
      let prev = false;
      for (; tick < 600 && s.seg !== goal; tick++) {
        const c = follow(s, true);
        // Ein frischer Tipp, solange das Kart sinkt und dem Tuch nahe ist.
        const press: boolean = tap && (s.flags & FLAG_AIR) !== 0 && s.vy < 0 && s.y - t.py[s.seg] < 0.9 && !prev;
        if (press) c.buttons |= BTN_DRIFT;
        prev = press;
        stepKart(s, c, { canDrive: true, speedFactor: 1, time: tick });
      }
      return tick / 60;
    };
    const plain = straight(false);
    const timed = straight(true);
    console.log(`Orgelwerk Paukenkette geradeaus: ohne Timing ${plain.toFixed(2)} s, mit Timing ${timed.toFixed(2)} s`);
    expect(plain - timed).toBeGreaterThan(0.1);
  });

  it('Pauke am Rand des Pfeifenwalds: mit Timing gibt es Schub, ohne bleibt niemand hängen', () => {
    setTrack(ORGEL);
    const p = t.trampolines.find((q) => q.wall === 0 && !q.island)!;
    const ride = (tap: boolean): { boost: number; stuck: boolean; v: number } => {
      const s = gridState(0);
      placeAt(s, (p.seg - 12 + t.n) % t.n, p.lat, 22);
      let boost = 0;
      let low = 0;
      let prev = false;
      for (let tick = 0; tick < 120; tick++) {
        const c = follow(s, true, p.lat);
        const press: boolean = tap && s.seg >= p.seg - 8 && s.seg <= p.seg + 1 && !prev;
        if (press) c.buttons |= BTN_DRIFT;
        prev = press;
        stepKart(s, c, { canDrive: true, speedFactor: 1, time: tick });
        boost = Math.max(boost, s.boost);
        if (Math.hypot(s.vx, s.vz) < 10) low++;
      }
      return { boost, stuck: low > 10, v: Math.hypot(s.vx, s.vz) };
    };
    const plain = ride(false);
    const timed = ride(true);
    expect(plain.stuck).toBe(false);
    expect(timed.stuck).toBe(false);
    expect(timed.boost).toBeGreaterThan(TURBO_TICKS[0]);
  });

  it('Paukenkehre: wer in die Pauke an der Bande fährt, wird zurück und hoch geworfen – ohne Bandenstoß', () => {
    setTrack(ORGEL);
    const p = t.trampolines.find((q) => q.wall !== 0)!;
    const s = gridState(0);
    const seg = p.seg + (p.count >> 1);
    placeAt(s, (seg - 8 + t.n) % t.n, 0, 20);
    // Schräg zur Pauken-Seite hinüber
    s.heading -= p.wall * 0.5;
    s.vx = Math.sin(s.heading) * 20;
    s.vz = Math.cos(s.heading) * 20;
    let wall = 0;
    let up = 0;
    for (let tick = 0; tick < 60; tick++) {
      if (stepKart(s, COAST, { canDrive: true, speedFactor: 1, time: tick }) & EV_WALL) wall++;
      up = Math.max(up, s.vy);
    }
    expect(wall).toBe(0);
    expect(up).toBeGreaterThan(3);
  });

  it('Tastenbrücke: Reihen aus fünf Tasten über die ganze Brücke; auf der Ideallinie spielt der Profi das Thema', () => {
    setTrack(ORGEL);
    const f = tastenfeld(t)!;
    expect(f).not.toBeNull();
    expect(f.lanes).toBe(5);
    expect(f.rows).toBe(THEMA.length);
    expect(f.row).toBeGreaterThan(11);
    expect(f.row).toBeLessThan(15);
    // Jede Reihe: von links nach rechts aufsteigend, auf der Ideallinie der Ton des Themas.
    for (let r = 0; r < f.rows; r++) {
      for (let l = 1; l < f.lanes; l++) expect(tastenTon(f, r * f.lanes + l)).toBeGreaterThan(tastenTon(f, r * f.lanes + l - 1));
      expect(tastenTon(f, r * f.lanes + f.linie[r])).toBe(THEMA[r]);
      // Klang: eine Oktave tiefer, auf der Ideallinie genau so (das Thema bleibt erkennbar), außen in eine bequeme Lage
      // gefaltet – immer dieselbe Tonklasse und im Bereich, den SfxPlayer zulässt (¼ … 4).
      expect(tastenKlang(THEMA[r])).toBeCloseTo(2 ** ((THEMA[r] - 12 - 69) / 12), 9);
      for (let l = 0; l < f.lanes; l++) {
        const ton = tastenTon(f, r * f.lanes + l);
        const p = tastenKlang(ton);
        expect(p).toBeGreaterThan(0.3);
        expect(p).toBeLessThan(2);
        const halb = Math.round(12 * Math.log2(p)) + 69;
        expect((((halb - ton) % 12) + 12) % 12).toBe(0);
      }
    }
    // In der Mitte jeder Reihe liegt die Ideallinie auf der Taste des Themas.
    const line = racingLine(t);
    for (let r = 0; r < f.rows; r++) {
      const mid = f.first + Math.floor(((r + 0.5) * f.count) / f.rows);
      expect(tasteAt(f, t, mid, line[mid])).toBe(r * f.lanes + f.linie[r]);
    }
    // Der Profi über die Brücke: Er spielt (fast) jeden Ton des Themas, und zwar in der Reihenfolge.
    const s = gridState(0);
    placeAt(s, f.first - 60, 0, 24);
    const brain = newBrain(0, AI_PRO);
    brain.route = 0;
    brain.routeLock = true;
    const played: number[] = [];
    let key = -1;
    for (let tick = 0; tick < 30 * 60 && s.seg < f.first + f.count + 5; tick++) {
      stepKart(s, botCmd(s, brain, [], true, { tick, time: tick, place: 1, smoke: false }), { canDrive: true, speedFactor: 1, time: tick });
      projectOnTrack(t, s.x, s.z, s.seg);
      const k = tasteAt(f, t, proj.seg, proj.lat);
      if (k >= 0 && k !== key) {
        key = k;
        played.push(tastenTon(f, k));
      }
    }
    let hit = 0;
    let j = 0;
    for (const m of THEMA) {
      const at = played.indexOf(m, j);
      if (at >= 0) {
        hit++;
        j = at + 1;
      }
    }
    console.log(`Orgelwerk Tastenbrücke: der Profi spielt ${played.length} Töne, davon ${hit} von ${THEMA.length} Tönen des Themas in Folge`);
    expect(hit).toBeGreaterThanOrEqual(Math.ceil(THEMA.length * 0.8));
  });

  it('Optik: Pauken in eigener Optik, Tasten sinken unter dem Kart, die Schleife fährt im Takt in den Boden', async () => {
    const THREE = await import('three');
    const { buildTrampolines } = await import('../../src/render/mechanics/trampolines');
    const { buildOrgel } = await import('../../src/render/mechanics/orgel');
    setTrack(ORGEL);
    const f = tastenfeld(t)!;
    const fx = { spark() {}, puff() {} };
    for (const detail of [true, false]) {
      const tv = buildTrampolines(t, detail, null);
      expect(tv.group.children.length).toBe(t.trampolines.length);
      for (const c of tv.group.children) expect(c.name.startsWith('Pauke')).toBe(true);
      tv.dispose();
      const v = buildOrgel(t, detail, null as never);
      const cam = new THREE.Vector3(0, 50, 0);
      // Ein Kart mitten auf der dritten Reihe: Die Taste unter ihm sinkt.
      const seg = f.first + Math.floor((2.5 * f.count) / f.rows);
      const e = { ...gridState(0), slot: 0, bot: false, lap: 1, place: 1, finished: false, seg, x: t.px[seg], y: t.py[seg], z: t.pz[seg] };
      const keys = v.group.getObjectByName('Tastenbrücke') as InstanceType<typeof THREE.Mesh>;
      const low = (): number => {
        const pos = keys.geometry.getAttribute('position');
        let m = Infinity;
        for (let i = 0; i < pos.count; i++) if (Math.hypot(pos.getX(i) - e.x, pos.getZ(i) - e.z) < 2.5) m = Math.min(m, pos.getY(i));
        return m;
      };
      const before = low();
      v.update(600, 10, 1 / 60, cam, fx);
      v.observe!([e], 0.2, fx);
      expect(low()).toBeLessThan(before - 0.1);
      // Fährt das Kart weiter, federt sie zurück.
      v.observe!([], 1, fx);
      expect(low()).toBeCloseTo(before, 5);
      // Registerzug: zu – die Schleife steht; gezogen – sie ist im Boden.
      const gate = t.gates.find((g) => t.branchOf[g.first] === 0)!;
      const slider = v.group.getObjectByName('Schleife')!;
      v.update(10 * gate.plan.period + 300, 10, 1 / 60, cam, fx);
      expect(planActive(gate.plan, 10 * gate.plan.period + 300)).toBe(true);
      expect(slider.position.y).toBeCloseTo(0, 5);
      v.update(10 * gate.plan.period + 60, 10, 1 / 60, cam, fx);
      expect(slider.position.y).toBeLessThan(-1.2);
      v.dispose();
    }
  });

  it('Kulisse: Der Boden der Halle trägt Tafelparkett, Windkanäle und Ersatzpfeifen – alles abseits der Fahrbahn', async () => {
    const { buildOrgelLife } = await import('../../src/render/life/orgel');
    setTrack(ORGEL);
    // (Eine schlichte Welt: ebener Boden, Abstand zur Bande wie world.clearance.)
    const clearance = (x: number, z: number): number => {
      let best = Infinity;
      for (let k = 0; k < t.total; k += 2) best = Math.min(best, Math.hypot(x - t.px[k], z - t.pz[k]) - t.wh[k]);
      return best;
    };
    for (const detail of [2, 0]) {
      const life = buildOrgelLife({ track: t, detail, clearance, groundY: () => 0 } as never);
      const walls = life.group.getObjectByName('Orgelgehäuse – Wände') as unknown as { geometry: { getAttribute(n: string): { count: number; getX(i: number): number; getY(i: number): number; getZ(i: number): number } } };
      const pos = walls.geometry.getAttribute('position');
      let inlay = 0;
      let near = Infinity;
      for (let i = 0; i < pos.count; i++) {
        if (Math.abs(pos.getY(i) - 0.06) > 1e-4) continue;
        inlay++;
        if (i % 7 === 0) near = Math.min(near, clearance(pos.getX(i), pos.getZ(i)));
      }
      // Viele Felder (je Feld Fries und Raute), keines reicht bis an eine Bande.
      expect(inlay, `Detail ${detail}`).toBeGreaterThan(detail ? 2000 : 400);
      expect(near).toBeGreaterThan(1.5);
      life.dispose();
    }
  });
});
