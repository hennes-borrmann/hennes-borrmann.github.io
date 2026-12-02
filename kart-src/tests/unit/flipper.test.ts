// Flipperhalle (Strecke 26) – auf dem Spielfeld eines haushohen Flipperautomaten.
//
// Geprüft wird, was die Strecke verspricht:
//   – Messlatte: Länge, Höhen, Kurven, Steilkurven; zwei Gabelungen (Senkloch-Gasse, Flipperrampe), die Strecke kreuzt
//     sich (die Drahtrampe schwingt über die Abschussrinne);
//   – Flipperarm: schlägt im Takt, rein aus der Rennzeit; wer im Schlagfeld steht, fliegt die Plexiglasrampe hinauf und
//     landet dort ohne Sturz – von jeder Stelle im Feld, auch mit Mondschwerkraft; wer in der Luft ist oder zwischen zwei
//     Schlägen im Feld steht, bleibt unberührt;
//   – Flipperrampe ('window'): Die KI nimmt sie nur, wenn sie zum Schlag ankommt, und spart dann 1,5–3,5 s; wer schlecht
//     ankommt und doch auf den Schlag wartet, ist langsamer als außen herum;
//   – Pilzbumper: frontal stoßen sie kräftig zurück, gestreift geben sie Schub;
//   – Stahlkugel: rollt nach Fahrplan (Multiball jeden dritten Lauf); wer auf ihrem Weg steht, wird getroffen – die KI
//     weicht ihr aus;
//   – Sprungtücher: drei Stellen mit verschiedenem Zweck (Skill-Shot in der Abschussrinne, Kette über das Senkloch,
//     Schleudern an den Banden über dem Flipper); keine KI-Stufe stürzt an der Kette, Timing bringt messbar etwas, der
//     Autopilot timt perfekt;
//   – Optik: die Sprungtücher im Flipper-Stil und die Darstellung der Mechanik bauen sich auf (ohne Grafikkarte).

import * as THREE from 'three';
import { afterAll, describe, expect, it } from 'vitest';
import { TRACK_DEFS } from '../../src/game/tracks';
import { FLIPPER_REACH, FLIPPER_STRIKE, POP_KICK, ballAt, flipperCycle, flipperStrikes } from '../../src/game/flipper';
import { FLIPPERTAKT, KUGELTAKT } from '../../src/game/tracks/flipper';
import { EDGE_GAP, TRACK, addProgress, getTrack, progDelta, proj, projectOnTrack, rightX, rightZ, setTrack, trackHeading } from '../../src/game/track';
import { AI_EASY, AI_HARD, AI_LEVEL_NAMES, AI_MEDIUM, AI_PRO, AI_VERY_EASY, botCmd, botSpeed, newBrain, trampPlan } from '../../src/game/ai';
import { AutoPilot } from '../../src/game/planner';
import { SPRING_PERFECT } from '../../src/game/mechanics';
import { MOD_MOON } from '../../src/game/mods';
import {
  AUTO_TICKS,
  BTN_DRIFT,
  BTN_GAS,
  EV_FALL,
  EV_HIT,
  EV_LAND,
  EV_LAUNCH,
  EV_PAD,
  FLAG_AIR,
  KART_RADIUS,
  NEUTRAL,
  copyState,
  gridState,
  newState,
  springEvent,
  stepKart,
  type Cmd,
  type KartState,
  type StepEnv,
} from '../../src/game/sim';
import { withoutMechanics } from './helpers';

const FLIPPERHALLE = TRACK_DEFS.findIndex((d) => d.id === 'flipper');
const STILL: Cmd = { steer: 0, buttons: 0 };

afterAll(() => setTrack(0));

/** Kart auf Abschnitt seg, seitlich lat, in Fahrtrichtung, mit Tempo v (dy über der Fahrbahn). */
function placeAt(s: KartState, seg: number, lat = 0, v = 0, dy = 0): void {
  const t = TRACK;
  s.seg = seg;
  s.x = t.px[seg] + rightX(t, seg) * lat;
  s.z = t.pz[seg] + rightZ(t, seg) * lat;
  s.y = t.py[seg] + lat * t.bank[seg] + dy;
  s.heading = trackHeading(t, seg);
  s.vx = Math.sin(s.heading) * v;
  s.vz = Math.cos(s.heading) * v;
  s.vy = 0;
  s.flags = dy > 0.2 ? FLAG_AIR : 0;
}

/** Lenkt auf die seitliche Lage lat (Meter) der Fahrbahn 10 m voraus; Gas (extra: weitere Knöpfe). */
function follow(s: KartState, lat: number, extra = 0): Cmd {
  const t = TRACK;
  projectOnTrack(t, s.x, s.z, s.seg);
  let a = proj.seg;
  for (let k = 0; k < 10; k++) a = t.next[a];
  const tx = t.px[a] + rightX(t, a) * lat;
  const tz = t.pz[a] + rightZ(t, a) * lat;
  let err = Math.atan2(tx - s.x, tz - s.z) - s.heading;
  while (err > Math.PI) err -= 2 * Math.PI;
  while (err < -Math.PI) err += 2 * Math.PI;
  return { steer: Math.max(-127, Math.min(127, Math.round(-err * 400))), buttons: BTN_GAS | extra };
}

/** Die erste Rennzeit ab from, zu der der Arm f zu schlagen beginnt. */
function strikeAfter(from: number): number {
  const f = TRACK.flippers[0];
  let time = from;
  while (flipperCycle(f, time) !== 0) time++;
  return time;
}

/**
 * KI-Fahrer der Stufe level von start bis goal (Hauptstrecke) ab Rennzeit t0, Weg fest (route ≥ 0) oder frei (−1): Fahrzeit
 * (s), Stürze, Treffer, ob er auf der Abzweigung k war, Flipperschläge und der kleinste Abstand zu einer rollenden Kugel.
 */
function run(start: number, goal: number, route: number, t0: number, k: number, level = AI_HARD, slot = 0): { time: number; falls: number; hits: number; onBranch: boolean; launches: number; perfect: number; near: number } {
  const t = TRACK;
  const s = gridState(slot);
  placeAt(s, start, 0, 22);
  const brain = newBrain(slot, level);
  if (route >= 0) {
    brain.route = route;
    brain.routeLock = true;
  }
  let progress = t.prog[start];
  const need = progress + progDelta(t, start, goal);
  const r = { time: Infinity, falls: 0, hits: 0, onBranch: false, launches: 0, perfect: 0, near: Infinity };
  const ball = { x: 0, y: 0, z: 0, vx: 0, vz: 0 };
  for (let tick = t0; tick < t0 + 60 * 60; tick++) {
    const cmd = botCmd(s, brain, [], true, { tick, time: tick, place: 1, smoke: false });
    const before = s.seg;
    const ev = stepKart(s, cmd, { canDrive: true, speedFactor: botSpeed(brain, brain.skill), time: tick });
    if (ev & EV_FALL) r.falls++;
    if (ev & EV_HIT) r.hits++;
    if (ev & EV_LAUNCH) r.launches++;
    if (springEvent(s) & SPRING_PERFECT) r.perfect++;
    if (k >= 0 && t.branchOf[s.seg] === k && t.twin[s.seg] < 0) r.onBranch = true;
    for (const b of t.pinballs) if (ballAt(b, tick, ball)) r.near = Math.min(r.near, Math.hypot(s.x - ball.x, s.z - ball.z));
    progress = addProgress(t, progress, before, s.seg);
    if (progress >= need) {
      r.time = (tick - t0) / 60;
      return r;
    }
  }
  return r;
}

describe('Flipperhalle', () => {
  const t = getTrack(FLIPPERHALLE);

  it('erfüllt die Messlatte: Länge, Höhe, Kurven, Steilkurven, Gabelungen, Kreuzung', () => {
    expect(t.length).toBeGreaterThan(1350);
    expect(t.length).toBeLessThan(1500);
    let lo = Infinity;
    let hi = -Infinity;
    let bank = 0;
    let turn = 0;
    for (let s = 0; s < t.n; s++) {
      lo = Math.min(lo, t.py[s]);
      hi = Math.max(hi, t.py[s]);
      bank = Math.max(bank, Math.abs(t.bank[s]));
      const n = (s + 1) % t.n;
      turn += Math.abs(Math.atan2(t.tx[s] * t.tz[n] - t.tz[s] * t.tx[n], t.tx[s] * t.tx[n] + t.tz[s] * t.tz[n]));
    }
    const steil = [...Array(t.n).keys()].filter((s) => Math.abs(t.bank[s]) > 0.35).length * t.step;
    console.log(`Flipperhalle: ${t.length.toFixed(0)} m, Höhe ${lo.toFixed(1)} … ${hi.toFixed(1)} m, Steilkurve ${((Math.atan(bank) * 180) / Math.PI).toFixed(1)}° (${steil.toFixed(0)} m), ${(turn / (2 * Math.PI)).toFixed(2)} Umdrehungen`);
    expect(hi - lo).toBeGreaterThan(40);
    expect((Math.atan(bank) * 180) / Math.PI).toBeGreaterThan(25);
    expect(steil).toBeGreaterThan(200);
    expect(turn / (2 * Math.PI)).toBeGreaterThan(2.5);
    // Zwei Gabelungen: die Senkloch-Gasse (echte Wahl) und die Flipperrampe (Abkürzung mit Zeitfenster)
    expect(t.def.branches!.map((b) => b.shortcut)).toEqual([undefined, 'window']);
    // Mechanik: ein Flipperarm, vier Pilzbumper, drei Kugeln (zwei davon nur beim Multiball)
    expect(t.flippers.length).toBe(1);
    expect(t.pops.length).toBe(4);
    expect(t.pinballs.map((b) => b.every)).toEqual([1, 3, 3]);
    // Das Schlagfeld liegt auf der Flipperrampe, der Landepunkt hinter dem Kickerloch auf derselben Rampe.
    const f = t.flippers[0];
    expect(t.branchOf[f.first]).toBe(1);
    expect(t.branchOf[f.seg]).toBe(1);
    let gap = -1;
    for (let i = f.first + f.count; i < f.seg; i++) if (t.edge[i] & EDGE_GAP) gap = i;
    expect(gap).toBeGreaterThan(0);
    // Die Strecke kreuzt sich: Die Schleife der Drahtrampe liegt gut eine Etage über der Abschussrinne.
    let crossings = 0;
    for (let i = 0; i < t.total; i++) {
      for (let j = 0; j < t.total; j++) {
        if (Math.abs(i - j) < 60 || t.py[i] - t.py[j] < 6) continue;
        if (Math.hypot(t.px[i] - t.px[j], t.pz[i] - t.pz[j]) < 3) {
          crossings++;
          i += 40;
          break;
        }
      }
    }
    expect(crossings).toBeGreaterThanOrEqual(1);
  });

  it('Flipperarm: schlägt im Takt, nur aus der Rennzeit – vor dem Start nie', () => {
    const f = t.flippers[0];
    expect(f.period).toBe(FLIPPERTAKT.period * 60);
    let strikes = 0;
    for (let time = -200; time < 2000; time++) {
      const on = flipperStrikes(f, time);
      if (time <= 0) expect(on).toBe(false);
      else expect(on).toBe(flipperStrikes(f, time + f.period));
      if (on && !flipperStrikes(f, time - 1)) strikes++;
    }
    expect(strikes).toBe(Math.floor(2000 / f.period));
    expect([...Array(f.period).keys()].filter((c) => flipperStrikes(f, 6000 + c)).length).toBe(FLIPPER_STRIKE);
  });

  it('Flipperarm: wer im Schlagfeld steht, fliegt die Rampe hinauf und landet sicher – überall im Feld, auch auf dem Mond', () => {
    setTrack(FLIPPERHALLE);
    const f = t.flippers[0];
    const lines: string[] = [];
    for (const mod of [0, MOD_MOON]) {
      for (const k of [0, Math.floor(f.count / 2), f.count - 2]) {
        for (const lat of [-2.5, 0, 2.5]) {
          const s = gridState(0);
          const T = strikeAfter(1200);
          placeAt(s, f.first + k, lat, 0);
          let launched = -1;
          let falls = 0;
          let landed = -1;
          for (let tick = T - 30; tick < T + 400; tick++) {
            const ev = stepKart(s, launched >= 0 ? follow(s, 0) : STILL, { canDrive: true, speedFactor: 1, time: tick, mod });
            if (ev & EV_LAUNCH) launched = tick;
            if (ev & EV_FALL) falls++;
            if (launched >= 0 && tick > launched && (s.flags & FLAG_AIR) === 0) {
              landed = s.seg;
              break;
            }
          }
          lines.push(`${mod ? 'Mond' : 'normal'} ${k}/${lat}: ${launched - T} → ${landed}`);
          expect(launched, `Feld ${k}, seitlich ${lat}`).toBeGreaterThanOrEqual(T);
          expect(launched).toBeLessThan(T + FLIPPER_STRIKE);
          expect(falls).toBe(0);
          // gelandet auf der Rampe, nicht weit vom Landepunkt
          expect(t.branchOf[landed]).toBe(1);
          expect(Math.abs(landed - f.seg)).toBeLessThan(25);
        }
      }
    }
    console.log(`Flipperarm (Schlag nach … Ticks → Landeabschnitt, Ziel ${f.seg}): ${lines.join(' · ')}`);
  });

  it('Flipperarm: wer zwischen zwei Schlägen im Feld steht oder darüber fliegt, bleibt unberührt', () => {
    setTrack(FLIPPERHALLE);
    const f = t.flippers[0];
    const seg = f.first + Math.floor(f.count / 2);
    // zwischen zwei Schlägen
    const a = gridState(0);
    placeAt(a, seg, 0, 0);
    const T = strikeAfter(1200);
    for (let tick = T + FLIPPER_STRIKE; tick < T + f.period - 1; tick++) expect(stepKart(a, STILL, { canDrive: true, speedFactor: 1, time: tick }) & EV_LAUNCH).toBe(0);
    // im Schlag, aber höher als FLIPPER_REACH über dem Feld
    const b = gridState(0);
    placeAt(b, seg, 0, 0, FLIPPER_REACH + 1.5);
    expect(stepKart(b, STILL, { canDrive: true, speedFactor: 1, time: T }) & EV_LAUNCH).toBe(0);
    // Gegenprobe: am Boden im selben Augenblick – geschlagen
    const c = gridState(0);
    placeAt(c, seg, 0, 0);
    expect(stepKart(c, STILL, { canDrive: true, speedFactor: 1, time: T }) & EV_LAUNCH).not.toBe(0);
    // deterministisch: dieselbe Lage, derselbe Schlag
    const d = gridState(0);
    placeAt(d, seg, 0, 0);
    stepKart(d, STILL, { canDrive: true, speedFactor: 1, time: T });
    expect([d.x, d.y, d.z, d.vx, d.vy, d.vz]).toEqual([c.x, c.y, c.z, c.vx, c.vy, c.vz]);
  });

  it('Flipperrampe: die KI nimmt sie nur zum Schlag – dann spart sie 1,5–3,5 s; schlecht angekommen ist sie langsamer', () => {
    setTrack(FLIPPERHALLE);
    const k = 1;
    const b = t.branches[k];
    const start = (b.from - 80 + t.n) % t.n;
    const goal = (b.to + 20) % t.n;
    const around = withoutMechanics(() => run(start, goal, 0, 600, k));
    let best = Infinity;
    let worst = 0;
    let used = 0;
    let runs = 0;
    for (let t0 = 600; t0 < 600 + FLIPPERTAKT.period * 60; t0 += 15) {
      // frei gewählt: genommen nur mit Schlag – und nie viel langsamer als außen herum
      const r = withoutMechanics(() => run(start, goal, -1, t0, k));
      runs++;
      expect(r.falls).toBe(0);
      if (r.onBranch) {
        used++;
        expect(r.launches).toBe(1);
        best = Math.min(best, r.time);
      }
      expect(r.time).toBeLessThan(around.time + 0.6);
      // fest auf der Rampe: wer schlecht ankommt, wartet auf den Schlag
      const forced = withoutMechanics(() => run(start, goal, 1 << k, t0, k));
      expect(forced.falls).toBe(0);
      expect(forced.launches).toBe(1);
      worst = Math.max(worst, forced.time);
    }
    console.log(`Flipperrampe: außen herum ${around.time.toFixed(2)} s · über die Rampe bestes Zeitfenster ${best.toFixed(2)} s, schlechtestes ${worst.toFixed(2)} s · frei genommen in ${used} von ${runs} Anfahrten`);
    expect(used).toBeGreaterThan(0);
    expect(used).toBeLessThan(runs);
    expect(around.time - best).toBeGreaterThan(1.5);
    expect(around.time - best).toBeLessThan(3.5);
    expect(worst).toBeGreaterThan(around.time);
  });

  it('Pilzbumper: frontal stoßen sie kräftig zurück, gestreift geben sie Schub', () => {
    setTrack(FLIPPERHALLE);
    const p = t.pops[0];
    const reach = p.radius + KART_RADIUS;
    const h = trackHeading(t, p.seg);
    /** Geradeaus in Fahrtrichtung auf den Pilz zu, die Bahn um off Meter (nach rechts) neben seiner Mitte. */
    const hit = (off: number, v: number): { ev: number; out: number; fwd: number; boost: number; speed: number } => {
      const s = gridState(0);
      placeAt(s, p.seg, 0, v);
      s.x = p.x - Math.sin(h) * 14 + rightX(t, p.seg) * off;
      s.z = p.z - Math.cos(h) * 14 + rightZ(t, p.seg) * off;
      projectOnTrack(t, s.x, s.z, p.seg);
      s.seg = proj.seg;
      for (let tick = 900; tick < 1100; tick++) {
        const ev = stepKart(s, { steer: 0, buttons: BTN_GAS }, { canDrive: true, speedFactor: 1, time: tick });
        const d = Math.hypot(s.x - p.x, s.z - p.z);
        if (d < reach + 0.01) {
          const out = (s.vx * (s.x - p.x) + s.vz * (s.z - p.z)) / d;
          return { ev, out, fwd: s.vx * Math.sin(h) + s.vz * Math.cos(h), boost: s.boost, speed: Math.hypot(s.vx, s.vz) };
        }
      }
      throw new Error('Pilz nicht erreicht');
    };
    const front = hit(0, 18);
    expect(front.out).toBeGreaterThanOrEqual(POP_KICK - 0.01);
    expect(front.fwd).toBeLessThan(-5);
    expect(front.ev & EV_LAND).not.toBe(0);
    expect(front.ev & EV_PAD).toBe(0);
    const graze = hit(reach - 0.1, 22);
    expect(graze.ev & EV_PAD).not.toBe(0);
    expect(graze.boost).toBeGreaterThan(0);
    expect(graze.speed).toBeGreaterThan(18);
    console.log(`Pilzbumper: frontal mit 18 m/s → ${front.out.toFixed(1)} m/s zurück · gestreift mit 22 m/s → ${graze.speed.toFixed(1)} m/s und Schub`);
  });

  it('Stahlkugel: rollt nach Fahrplan, Multiball jeden dritten Lauf; wer auf ihrem Weg steht, wird getroffen', async () => {
    setTrack(FLIPPERHALLE);
    const [one, multi] = t.pinballs;
    const q = { x: 0, y: 0, z: 0, vx: 0, vz: 0 };
    const q2 = { x: 0, y: 0, z: 0, vx: 0, vz: 0 };
    expect(one.period).toBe(KUGELTAKT.period * 60);
    let runsOne = 0;
    let runsMulti = 0;
    for (let time = one.period; time < 10 * one.period; time++) {
      const a = ballAt(one, time, q);
      if (a && !ballAt(one, time - 1, q2)) runsOne++;
      if (ballAt(multi, time, q) && !ballAt(multi, time - 1, q2)) runsMulti++;
      // rein aus der Rennzeit
      expect(ballAt(one, time + 3 * one.period, q2)).toBe(a);
    }
    expect(runsOne).toBe(9);
    expect(runsMulti).toBe(3);
    expect(ballAt(one, 0, q)).toBe(false);
    // Wer an einer Querstelle auf der Hauptstrecke steht, wenn sie kommt, wird getroffen.
    const { ballCrossings } = await import('../../src/render/mechanics/flipper');
    const cross = ballCrossings(t).filter((c) => c.ball === 0 && c.seg < t.n);
    expect(cross.length).toBeGreaterThanOrEqual(2);
    for (const c of cross) {
      let T0 = 1200;
      while ((T0 + one.phase) % one.period !== 0) T0++;
      const arrive = T0 + Math.round(c.at * 60);
      const s = gridState(0);
      placeAt(s, c.seg, 0, 0);
      let hits = 0;
      for (let tick = arrive - 90; tick < arrive + 90; tick++) if (stepKart(s, STILL, { canDrive: true, speedFactor: 1, time: tick }) & EV_HIT) hits++;
      expect(hits, `Querstelle ${c.seg}`).toBeGreaterThan(0);
    }
  });

  it('Stahlkugel: die KI weicht ihr aus – auch wenn sie genau dann an der Querstelle ankommt', async () => {
    setTrack(FLIPPERHALLE);
    const { ballCrossings } = await import('../../src/render/mechanics/flipper');
    const c = ballCrossings(t).filter((x) => x.ball === 0 && x.seg < t.n)[0];
    const one = t.pinballs[0];
    const start = (c.seg - 160 + t.n) % t.n;
    const goal = (c.seg + 60) % t.n;
    // Fahrzeit bis zur Querstelle (ohne Kugel), dann so starten, dass Kugel und Kart dort ungefähr zugleich ankommen.
    const lead = withoutMechanics(() => run(start, c.seg, 0, 600, -1, AI_HARD)).time;
    let T0 = 3000;
    while ((T0 + one.phase) % one.period !== 0) T0++;
    const meet = T0 + Math.round(c.at * 60) - Math.round(lead * 60);
    const lines: string[] = [];
    for (const level of [AI_MEDIUM, AI_HARD, AI_PRO]) {
      let hits = 0;
      let close = 0;
      for (let dt = -60; dt <= 60; dt += 20) {
        const r = run(start, goal, 0, meet + dt, -1, level, 1);
        expect(r.falls).toBe(0);
        hits += r.hits;
        if (r.near < 12) close++;
      }
      lines.push(`${AI_LEVEL_NAMES[level]}: ${hits} Treffer, ${close}× näher als 12 m`);
      expect(hits, AI_LEVEL_NAMES[level]).toBe(0);
      expect(close).toBeGreaterThan(0);
    }
    console.log(`Stahlkugel an der Querstelle ${c.seg} (je sieben Ankünfte um den Augenblick der Kugel): ${lines.join(' · ')}`);
  });

  it('Sprungtücher: drei Stellen mit eigenem Zweck, alle im Flipper-Stil', () => {
    const def = t.def;
    const all = [...(def.trampolines ?? []), ...(def.branches ?? []).flatMap((b) => b.trampolines ?? [])];
    expect(all.every((x) => x.skin === 'flipper')).toBe(true);
    // Skill-Shot (am Rand der Abschussrinne), zwei Schleudern (an der Bande), Kette (Inseln in der Lücke des Senklochs)
    const kinds = new Set(t.trampolines.map((p) => (p.island ? 'insel' : p.wall !== 0 ? 'bande' : 'boden')));
    expect([...kinds].sort()).toEqual(['bande', 'boden', 'insel']);
    expect(t.trampolines.filter((p) => p.island).length).toBe(3);
  });

  it('Kette über das Senkloch: die KI hat für jedes Tempo einen sicheren Plan, keine Stufe stürzt, der Profi timt', () => {
    setTrack(FLIPPERHALLE);
    const k = 0;
    const first = t.trampolines.findIndex((p) => p.island);
    for (const sf of [0.8, 0.86, 0.9, 0.95, 1]) expect(trampPlan(t, first, sf).plain, `Tempo-Faktor ${sf}`).toBeGreaterThan(0);
    const b = t.branches[k];
    const start = (b.from - 60 + t.n) % t.n;
    const goal = (b.to + 20) % t.n;
    const lines: string[] = [];
    for (const level of [AI_VERY_EASY, AI_EASY, AI_MEDIUM, AI_HARD, AI_PRO]) {
      let falls = 0;
      let perfect = 0;
      for (const slot of [0, 1, 2, 3]) {
        const r = run(start, goal, 1 << k, 600 + slot * 37, k, level, slot);
        expect(r.time, `${AI_LEVEL_NAMES[level]}, Platz ${slot}`).toBeLessThan(Infinity);
        expect(r.onBranch).toBe(true);
        falls += r.falls;
        perfect += r.perfect;
      }
      lines.push(`${AI_LEVEL_NAMES[level]}: Stürze ${falls}, perfekt ${perfect}`);
      expect(falls, AI_LEVEL_NAMES[level]).toBe(0);
      if (level === AI_PRO) expect(perfect).toBeGreaterThanOrEqual(8);
    }
    console.log(`Kette über das Senkloch (je vier Fahrer): ${lines.join(' · ')}`);
  });

  it('Skill-Shot: perfektes Timing bringt messbar Vorsprung in die Umlaufbahn', () => {
    setTrack(FLIPPERHALLE);
    const p = t.trampolines.find((x) => !x.island && x.wall === 0)!;
    const e = (time: number): StepEnv => ({ canDrive: true, speedFactor: 1, time });
    /** Schritte bis zum nächsten Federn mit Gas auf der Spur lat (0 = keins in limit Schritten). */
    const ticksToBounce = (s: KartState, time: number, lat: number): number => {
      const c = copyState(newState(), s);
      for (let n = 1; n <= 90; n++) {
        stepKart(c, follow(c, lat), e(time + n - 1));
        if (springEvent(c) !== 0) return n;
      }
      return 0;
    };
    const go = (timed: boolean): { ahead: number; kinds: number[]; falls: number } => {
      const s = gridState(0);
      placeAt(s, p.seg - 40, p.lat, 20);
      const kinds: number[] = [];
      let pressed = false;
      let falls = 0;
      for (let tick = 1000; tick < 1000 + 4 * 60; tick++) {
        let extra = 0;
        if (timed && !pressed) {
          const n = ticksToBounce(s, tick, p.lat);
          if (n > 0 && n - 1 <= 3) {
            extra = BTN_DRIFT;
            pressed = true;
          }
        }
        if (s.spring === 1) pressed = false;
        if (stepKart(s, follow(s, p.lat, extra), e(tick)) & EV_FALL) falls++;
        const k = springEvent(s);
        if (k !== 0) kinds.push(k);
      }
      projectOnTrack(t, s.x, s.z, s.seg);
      return { ahead: progDelta(t, p.seg, proj.seg) * t.step, kinds, falls };
    };
    const plain = go(false);
    const timed = go(true);
    console.log(`Skill-Shot: nach 4 s ohne Timing ${plain.ahead.toFixed(1)} m, mit Timing ${timed.ahead.toFixed(1)} m hinter dem Sprungtuch`);
    expect(plain.kinds.length).toBeGreaterThan(0);
    expect(plain.kinds.every((k) => (k & SPRING_PERFECT) === 0)).toBe(true);
    expect(timed.kinds[0] & SPRING_PERFECT).not.toBe(0);
    expect(plain.falls + timed.falls).toBe(0);
    expect(timed.ahead - plain.ahead).toBeGreaterThan(4);
  });

  it('Autopilot: nimmt die Kette über das Senkloch ohne Sturz – und mit Timing', () => {
    setTrack(FLIPPERHALLE);
    const b = t.branches[0];
    for (const slot of [0, 2]) {
      const s = gridState(slot);
      // (auf der Gasse, gut 40 m vor der Kante des Senklochs – dort führt kein Weg mehr zurück in die Umlaufbahn)
      let edge = b.first;
      while ((t.edge[edge] & EDGE_GAP) === 0) edge++;
      placeAt(s, edge - Math.round(40 / t.step), 0, 22);
      s.auto = AUTO_TICKS;
      const pilot = new AutoPilot(slot);
      let falls = 0;
      let bounces = 0;
      let perfect = 0;
      for (let tick = 900; tick < 900 + 8 * 60; tick++) {
        const c = pilot.cmd(s, [], true, { tick, time: tick, place: 1, smoke: false }, NEUTRAL, 1, { steps: 2500 });
        if (stepKart(s, c, { canDrive: true, speedFactor: 1, time: tick }) & EV_FALL) falls++;
        const k = springEvent(s);
        if (k !== 0) {
          bounces++;
          if (k & SPRING_PERFECT) perfect++;
        }
      }
      console.log(`Autopilot über das Senkloch (Platz ${slot}): Stürze ${falls}, Federn ${bounces}, davon perfekt ${perfect}`);
      expect(falls).toBe(0);
      expect(bounces).toBeGreaterThanOrEqual(3);
      expect(perfect).toBe(bounces);
    }
  });

  it('Optik: Sprungtücher im Flipper-Stil und die Mechanik bauen sich auf (beide Detailstufen)', async () => {
    setTrack(FLIPPERHALLE);
    const { buildTrampolines } = await import('../../src/render/mechanics/trampolines');
    const { buildFlipper } = await import('../../src/render/mechanics/flipper');
    const cam = new THREE.Vector3(t.px[0], t.py[0] + 6, t.pz[0] - 12);
    let sparks = 0;
    const fx = { spark: () => sparks++, puff: () => {} };
    // Ersatz für die Welt: Gelände wie world.ts (flipperLand), überall reichlich Platz neben der Fahrbahn.
    const { flipperLand } = await import('../../src/render/life/flipperLand');
    const world = { land: flipperLand, groundY: flipperLand, clearance: () => 20 };
    for (const detail of [true, false]) {
      const tramps = buildTrampolines(TRACK, detail, null);
      expect(tramps.group.children.length).toBe(t.trampolines.length);
      tramps.update(600, 10, 1 / 60, cam, fx);
      tramps.dispose();
      const view = buildFlipper(TRACK, detail, world as never);
      expect(view.group.children.length).toBeGreaterThan(0);
      const e = { ...newState(), slot: 0, bot: false, lap: 1, place: 1, finished: false, seg: t.pops[0].seg, x: t.pops[0].x, z: t.pops[0].z, y: t.pops[0].y, vy: 0 };
      for (const time of [0, 600, 1300, 4000]) {
        view.observe?.([e], 1 / 60, fx);
        view.update(time, time / 60, 1 / 60, cam, fx);
      }
      view.dispose();
    }
    // Ein Kart am Pilzbumper lässt ihn aufblitzen – mit Funken.
    expect(sparks).toBeGreaterThan(0);
  });
});
