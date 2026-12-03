// Trampoline (gemeinsame Mechanik für mehrere Strecken; mechanics.ts „Trampoline“, sim.ts, track.ts: PathFeatures.trampolines).
//
// Geprüft wird auf einer eigenen Prüfstrecke (langes Oval wie in autopilot.test.ts), auf die jeder Test die Trampoline
// legt, die er braucht:
//   – elastisch: der Hüpfer wächst mit dem Tempo und mit der Fallhöhe; eine Kette klingt ohne Timing ab;
//   – Timing: ein frischer Druck auf Drift kurz vor dem Aufprall federt höher und gibt Schub; die Kette wächst bis zur
//     Obergrenze; gehaltener Drift und zu frühes Drücken geben nichts;
//   – Inseln über einer Lücke tragen, daneben stürzt man ab; an der Bande wirft das Tuch zurück;
//   – Mondscheinfahrt: dieselbe Flugweite, keine größere Höhe; Flummi: das Tuch federt, keine Explosion;
//   – KI und Autopilot: Profi und mittlere KI kommen über eine Kette, der Profi timt fast immer, die leichte selten;
//     der Autopilot nimmt die Kette ohne Sturz und mit Timing;
//   – Netz: der Snapshot trägt die neuen Felder; alles ist deterministisch;
//   – alle Strecken: An jeder Trampolin-Stelle jeder veröffentlichten Strecke kommt ein Fahrer ohne Drift hinüber (aus dem
//     Stand nach dem Wiedereinsetzen, langsam, mittel, Vollgas, Turbo, seitlich versetzt; an den Inselketten jedes Tempo
//     von 6 bis 34 m/s, auch in der Mondscheinfahrt) – und perfektes Timing spart dort weiter Zeit.

import * as THREE from 'three';
import { afterAll, describe, expect, it } from 'vitest';
import { AI_EASY, AI_HARD, AI_LEVEL_NAMES, AI_MEDIUM, AI_PRO, AI_VERY_EASY, botCmd, botSpeed, newBrain, trampPlan } from '../../src/game/ai';
import { AutoPilot } from '../../src/game/planner';
import { RELEASED_TRACKS, TRACK_DEFS } from '../../src/game/tracks';
import { WERKSHOF } from '../../src/game/tracks/werkshof';
import {
  SPRING_HOP,
  SPRING_PERFECT,
  SPRING_WALL,
  TAP_WINDOW,
  TRAMP_BOOST,
  type Trampoline,
  TRAMP_PUSH,
  TRAMP_PUSH_TO,
} from '../../src/game/mechanics';
import { MOD_BOUNCY, MOD_MOON } from '../../src/game/mods';
import {
  BTN_DRIFT,
  BTN_GAS,
  EV_FALL,
  FLAG_AIR,
  AUTO_TICKS,
  NEUTRAL,
  V_BOOST,
  V_MAX,
  copyState,
  gridState,
  newState,
  springEvent,
  stepKart,
  type Cmd,
  type KartState,
  type StepEnv,
} from '../../src/game/sim';
import {
  EDGE_GAP,
  TRACK,
  addProgress,
  buildTrack,
  groundAt,
  NO_GROUND,
  progDelta,
  proj,
  projectOnTrack,
  rightX,
  rightZ,
  routeSeg,
  setTrack,
  trackHeading,
  useTrack,
  walk,
  type PathFeatures,
  type Track,
} from '../../src/game/track';
import { withoutMechanics } from './helpers';

afterAll(() => setTrack(0));

const GAS: Cmd = { steer: 0, buttons: BTN_GAS };
const GAS_DRIFT: Cmd = { steer: 0, buttons: BTN_GAS | BTN_DRIFT };

/**
 * Prüfstrecke: langes Oval mit zwei 600 m langen, breiten Geraden (Stützpunkt-Einheiten: 1 = 200 m auf der ersten Geraden).
 * f: was auf der Hauptstrecke liegt.
 */
function pruefstrecke(f: PathFeatures = {}): Track {
  return buildTrack({
    id: 'trampolin-pruef',
    name: 'Prüfstrecke Trampolin',
    theme: 'werkshof',
    blurb: '',
    grade: 1,
    points: [
      [0, 0, 0],
      [0, 200, 0],
      [0, 400, 0],
      [0, 600, 0],
      [45, 650, 0],
      [90, 600, 0],
      [90, 300, 0],
      [90, 0, 0],
      [45, -50, 0],
    ],
    roadHalf: 6.5,
    shoulder: 3,
    startAt: 0,
    laps: 1,
    surface: 'asphalt',
    pads: [],
    boxRows: [],
    ...f,
  });
}

/** Stelle auf der ersten Geraden (Meter ab Start, gut 200 … 400 m: dort ist sie gerade und gleichmäßig) in Stützpunkt-Einheiten. */
const at = (m: number): number => 1 + (m - 202) / 200;

function env(time = 0, mod = 0): StepEnv {
  return { canDrive: true, speedFactor: 1, time, mod };
}

/** Kart auf Abschnitt seg, seitlich lat, in Fahrtrichtung, mit Tempo v, dy über der Fahrbahn. */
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

/** Höhe über der Fahrbahn an der Stelle des Karts. */
function above(s: KartState): number {
  projectOnTrack(TRACK, s.x, s.z, s.seg);
  return s.y - (TRACK.py[proj.seg] + proj.lat * TRACK.bank[proj.seg]);
}

/** Ein Sprung nach dem Federn: höchster Punkt über der Fahrbahn und Weite (m) bis zur nächsten Berührung. */
interface Hop {
  tick: number;
  kind: number;
  apex: number;
  /** Lage beim Abheben (m ab Start) und Tempo waagerecht danach. */
  from: number;
  speed: number;
  vy: number;
  /** Querbewegung (m/s, nach rechts positiv) direkt nach dem Federn. */
  vl: number;
}

/**
 * Fährt ticks Schritte mit der Eingabe cmd(tick, s) und schreibt jedes Federn mit (Höhe bis zum nächsten Federn bzw. zur
 * nächsten Berührung mit dem Boden).
 */
function drive(s: KartState, ticks: number, cmd: (tick: number, s: KartState) => Cmd, e: (tick: number) => StepEnv = () => env()): { hops: Hop[]; falls: number } {
  const hops: Hop[] = [];
  let falls = 0;
  for (let tick = 0; tick < ticks; tick++) {
    const ev = stepKart(s, cmd(tick, s), e(tick));
    if (ev & EV_FALL) falls++;
    const k = springEvent(s);
    if (k !== 0) {
      projectOnTrack(TRACK, s.x, s.z, s.seg);
      const vl = s.vx * rightX(TRACK, proj.seg) + s.vz * rightZ(TRACK, proj.seg);
      hops.push({ tick, kind: k, apex: 0, from: proj.seg * TRACK.step, speed: Math.hypot(s.vx, s.vz), vy: s.vy, vl });
    }
    const h = hops[hops.length - 1];
    if (h && s.spring > 0) h.apex = Math.max(h.apex, above(s));
  }
  return { hops, falls };
}

describe('Trampolin: Aufbau', () => {
  it('liegt auf den Abschnitten, die die Beschreibung nennt – auf der Fahrbahn wie als Insel in einer Lücke', () => {
    useTrack(
      pruefstrecke({
        trampolines: [{ at: at(220), length: 8 }, { at: at(300), length: 6, lat: 3, halfWidth: 2 }, { at: at(352), length: 8, lat: -2, halfWidth: 3 }],
        ramps: [{ at: at(340), length: 1, height: 0, gap: 40 }],
      }),
    );
    const t = TRACK;
    expect(t.trampolines.length).toBe(3);
    const [a, b, c] = t.trampolines;
    expect(a.seg).toBeLessThan(b.seg);
    expect(b.seg).toBeLessThan(c.seg);
    expect(a.count).toBe(8);
    expect(a.island).toBe(false);
    expect(c.island).toBe(true);
    expect(c.aim).toBe(true);
    expect(a.aim).toBe(false);
    // Auf der Fahrbahn ändert ein flaches Trampolin den Boden nicht, in der Lücke ist es der einzige Boden.
    const sb = b.seg + 2;
    expect(groundAt(t, sb, 0, 3)).toBeCloseTo(t.py[sb], 5);
    const sc = c.seg + 3;
    expect(t.edge[sc] & EDGE_GAP).not.toBe(0);
    expect(groundAt(t, sc, 0, -2)).toBeCloseTo(t.py[sc], 5);
    expect(groundAt(t, sc, 0, 2)).toBe(NO_GROUND);
    expect(groundAt(t, sc + 12, 0, -2)).toBe(NO_GROUND);
  });
});

/**
 * Wie viele Schritte bis zum nächsten Federn, wenn das Kart so weiterfährt (Gas, kein Drift)? 0 = nicht innerhalb von
 * limit Schritten. (Der Test schaut voraus – genau so, wie die KI es mit ihrer Vorhersage tut.)
 */
function ticksToBounce(s: KartState, e: StepEnv, limit = 90): number {
  const c = copyState(newState(), s);
  for (let n = 1; n <= limit; n++) {
    stepKart(c, GAS, { ...e, time: e.time + n - 1 });
    if (springEvent(c) !== 0) return n;
    if (c.respawn > 0) return 0;
  }
  return 0;
}

/**
 * Eingabe mit Timing: Gas; je Sprung genau ein frischer Druck auf Drift, lead Schritte vor dem Aufprall (0 = im Schritt des
 * Aufpralls). Gibt die Eingabe für diesen Schritt.
 */
function timer(lead: number, e: (tick: number) => StepEnv = () => env()): (tick: number, s: KartState) => Cmd {
  let pressed = false;
  let last = -1;
  return (tick, s) => {
    if (s.spring === 1 && s.springKind !== 0) pressed = false;
    if (pressed || tick === last + 1) return GAS;
    const n = ticksToBounce(s, e(tick));
    if (n > 0 && n - 1 <= lead) {
      pressed = true;
      last = tick;
      return GAS_DRIFT;
    }
    return GAS;
  };
}

/** Ein langes Tuch (oder mehrere) auf der ersten Geraden: ab m Metern, so lang. */
function floor(m: number, length: number, more: Partial<NonNullable<PathFeatures['trampolines']>[number]> = {}): PathFeatures {
  return { trampolines: [{ at: at(m), length, ...more }] };
}

describe('Trampolin: Physik', () => {
  it('die Sprunghöhe wächst mit dem Tempo, mit dem man drauffährt', () => {
    useTrack(pruefstrecke(floor(220, 8)));
    const apex: number[] = [];
    for (const v of [10, 16, 22, 26]) {
      const s = gridState(0);
      placeAt(s, TRACK.trampolines[0].seg - 8, 0, v);
      const { hops } = drive(s, 120, () => GAS, () => ({ ...env(), speedFactor: v / V_MAX }));
      expect(hops.length).toBeGreaterThan(0);
      expect(hops[0].kind).toBe(SPRING_HOP);
      apex.push(hops[0].apex);
    }
    console.log(`Hüpfer bei 10/16/22/26 m/s: ${apex.map((a) => a.toFixed(2)).join(' / ')} m`);
    for (let i = 1; i < apex.length; i++) expect(apex[i]).toBeGreaterThan(apex[i - 1] + 0.15);
    // Bei vollem Tempo ein deutlicher Hüpfer, aber kein Katapult.
    expect(apex[3]).toBeGreaterThan(1.2);
    expect(apex[3]).toBeLessThan(2.2);
  });

  it('wer aus der Höhe landet, federt höher – aber nie so hoch, wie er gefallen ist', () => {
    useTrack(pruefstrecke(floor(220, 40, { rise: 12 })));
    const seg = TRACK.trampolines[0].seg + 4;
    const apex: number[] = [];
    const drops = [0.5, 3, 6, 10];
    for (const dy of drops) {
      const s = gridState(0);
      placeAt(s, seg, 0, 18, dy);
      const { hops } = drive(s, 90, () => GAS, () => ({ ...env(), speedFactor: 18 / V_MAX }));
      apex.push(hops[0].apex);
    }
    console.log(`Landung aus 0,5/3/6/10 m: federt ${apex.map((a) => a.toFixed(2)).join(' / ')} m hoch`);
    for (let i = 2; i < apex.length; i++) expect(apex[i]).toBeGreaterThan(apex[i - 1] + 0.5);
    for (let i = 1; i < apex.length; i++) expect(apex[i]).toBeLessThan(drops[i]);
  });

  it('eine Kette klingt ohne Timing ab – nie höher als der Sprung davor', () => {
    useTrack(pruefstrecke(floor(220, 160)));
    const s = gridState(0);
    placeAt(s, TRACK.trampolines[0].seg + 3, 0, 14, 8);
    const { hops } = drive(s, 400, () => GAS, () => ({ ...env(), speedFactor: 14 / V_MAX }));
    const a = hops.map((h) => h.apex);
    console.log(`Kette ohne Timing (aus 8 m): ${a.map((x) => x.toFixed(2)).join(' → ')} m`);
    expect(hops.length).toBeGreaterThanOrEqual(5);
    expect(hops.every((h) => h.kind === SPRING_HOP)).toBe(true);
    for (let i = 1; i < a.length; i++) expect(a[i]).toBeLessThanOrEqual(a[i - 1] + 0.02);
    expect(a[0] - a[a.length - 1]).toBeGreaterThan(2);
  });

  it('mit Timing wächst die Kette – bis zur Obergrenze der Steighöhe', () => {
    useTrack(pruefstrecke(floor(220, 300, { rise: 3.5 })));
    const s = gridState(0);
    placeAt(s, TRACK.trampolines[0].seg - 20, 0, 16);
    const e = (): StepEnv => ({ ...env(), speedFactor: 16 / V_MAX });
    const end = (TRACK.trampolines[0].seg + TRACK.trampolines[0].count) * TRACK.step;
    const { hops } = drive(s, 600, timer(4, e), e);
    // (Nur Sprünge, die wieder auf dem Tuch landen – und nicht der letzte, der am Ende der Zeit noch steigt.)
    const a = hops
      .slice(0, -1)
      .filter((h) => h.from < end - 40)
      .map((h) => h.apex);
    console.log(`Kette mit Timing: ${hops.map((h) => `${h.apex.toFixed(2)}@${h.from.toFixed(0)}`).join(' → ')} m (Ende ${end.toFixed(0)})`);
    expect(hops.length).toBeGreaterThanOrEqual(5);
    expect(hops.every((h) => h.kind === SPRING_PERFECT)).toBe(true);
    expect(a[1]).toBeGreaterThan(a[0] + 0.3);
    expect(a[2]).toBeGreaterThan(a[1] + 0.3);
    // Obergrenze: 3,5 m über dem Tuch (gemessen ab der Fahrbahn, dazu die Handbreit beim Abheben).
    for (const x of a) expect(x).toBeLessThan(3.5 + 0.25);
    expect(a[a.length - 1]).toBeGreaterThan(3.3);
  });

  it('gehaltener Drift gibt keinen Bonus – und wer im Sprung zu früh drückt, hat den Versuch verschenkt', () => {
    useTrack(pruefstrecke(floor(220, 160)));
    const held = gridState(0);
    placeAt(held, TRACK.trampolines[0].seg - 20, 0, 20);
    const e = (): StepEnv => ({ ...env(), speedFactor: 20 / V_MAX });
    const a = drive(held, 300, () => GAS_DRIFT, e);
    expect(a.hops.length).toBeGreaterThanOrEqual(3);
    expect(a.hops.every((h) => h.kind === SPRING_HOP)).toBe(true);
    // Zu früh (20 Schritte vor dem Aufprall) und dann noch einmal rechtzeitig: zählt nicht.
    const early = gridState(0);
    placeAt(early, TRACK.trampolines[0].seg - 20, 0, 20);
    const lateOnly = timer(3, e);
    let pressedEarly = false;
    const b = drive(
      early,
      300,
      (tick, s) => {
        const n = (s.flags & FLAG_AIR) !== 0 && !pressedEarly ? ticksToBounce(s, e()) : 0;
        if (n === TAP_WINDOW + 8) {
          pressedEarly = true;
          return GAS_DRIFT;
        }
        if (s.spring === 1) pressedEarly = false;
        return lateOnly(tick, s);
      },
      e,
    );
    expect(b.hops.length).toBeGreaterThanOrEqual(3);
    expect(b.hops.slice(1).every((h) => h.kind === SPRING_HOP)).toBe(true);
    // Gegenprobe: nur rechtzeitig gedrückt – perfekt.
    const ok = gridState(0);
    placeAt(ok, TRACK.trampolines[0].seg - 20, 0, 20);
    const c = drive(ok, 300, timer(3, e), e);
    expect(c.hops.every((h) => h.kind === SPRING_PERFECT)).toBe(true);
  });

  it('das Zeitfenster: höchstens TAP_WINDOW Schritte vor dem Aufprall, auch im Schritt selbst', () => {
    useTrack(pruefstrecke(floor(220, 8)));
    const e = (): StepEnv => ({ ...env(), speedFactor: 22 / V_MAX });
    const kindFor = (lead: number): number => {
      const s = gridState(0);
      placeAt(s, TRACK.trampolines[0].seg - 30, 0, 22);
      return drive(s, 120, timer(lead, e), e).hops[0].kind;
    };
    expect(kindFor(0)).toBe(SPRING_PERFECT);
    expect(kindFor(TAP_WINDOW)).toBe(SPRING_PERFECT);
    expect(kindFor(TAP_WINDOW + 1)).toBe(SPRING_HOP);
  });

  it('perfektes Timing gibt beim Abheben Schub nach vorn (wie ein Mini-Turbo)', () => {
    useTrack(pruefstrecke(floor(220, 8)));
    const e = (): StepEnv => ({ ...env(), speedFactor: 22 / V_MAX });
    const run = (lead: number): { hop: Hop; boost: number; ahead: number } => {
      const s = gridState(0);
      placeAt(s, TRACK.trampolines[0].seg - 30, 0, 22);
      const r = drive(s, 100, lead >= 0 ? timer(lead, e) : () => GAS, e);
      const boost = s.boost;
      drive(s, 80, () => GAS, e);
      projectOnTrack(TRACK, s.x, s.z, s.seg);
      return { hop: r.hops[0], boost, ahead: proj.seg * TRACK.step };
    };
    const plain = run(-1);
    const perfect = run(4);
    console.log(
      `ohne Timing: ${plain.hop.apex.toFixed(2)} m hoch, ${plain.hop.speed.toFixed(1)} m/s · perfekt: ${perfect.hop.apex.toFixed(2)} m hoch, ${perfect.hop.speed.toFixed(1)} m/s, nach 3 s ${(perfect.ahead - plain.ahead).toFixed(1)} m voraus`,
    );
    expect(perfect.hop.kind).toBe(SPRING_PERFECT);
    expect(perfect.hop.apex).toBeGreaterThan(plain.hop.apex + 0.4);
    expect(perfect.hop.speed).toBeGreaterThan(Math.min(plain.hop.speed + TRAMP_PUSH, TRAMP_PUSH_TO * (22 / V_MAX)) - 0.1);
    expect(perfect.hop.speed).toBeGreaterThan(plain.hop.speed + 1.5);
    expect(perfect.boost).toBeGreaterThan(TRAMP_BOOST - 45);
    expect(perfect.ahead - plain.ahead).toBeGreaterThan(6);
  });

  it('ist deterministisch: dieselben Eingaben, derselbe Verlauf', () => {
    useTrack(pruefstrecke(floor(220, 200)));
    const e = (): StepEnv => ({ ...env(), speedFactor: 18 / V_MAX });
    const run = (): string => {
      const s = gridState(0);
      placeAt(s, TRACK.trampolines[0].seg - 20, 0, 18);
      const r = drive(s, 400, timer(5, e), e);
      return JSON.stringify({ s, hops: r.hops });
    };
    const a = run();
    expect(run()).toBe(a);
  });
});

describe('Trampolin: Zusammenspiel', () => {
  it('Mondscheinfahrt: dieselbe Flugweite, keine größere Höhe – auch eine Kette mit Timing bleibt unter dem Deckel', () => {
    useTrack(pruefstrecke(floor(220, 200, { rise: 3 })));
    const run = (mod: number, lead: number): { hops: Hop[]; falls: number } => {
      const s = gridState(0);
      placeAt(s, TRACK.trampolines[0].seg - 20, 0, 22);
      const e = (tick: number): StepEnv => ({ ...env(tick, mod), speedFactor: 22 / V_MAX });
      return drive(s, 420, lead >= 0 ? timer(lead, e) : () => GAS, e);
    };
    const earth = run(0, -1);
    const moon = run(MOD_MOON, -1);
    const gap = (r: { hops: Hop[] }): number => r.hops[1].from - r.hops[0].from;
    console.log(`Erde: ${earth.hops[0].apex.toFixed(2)} m hoch, ${gap(earth).toFixed(1)} m weit · Mondschein: ${moon.hops[0].apex.toFixed(2)} m hoch, ${gap(moon).toFixed(1)} m weit`);
    expect(moon.hops[0].apex).toBeLessThanOrEqual(earth.hops[0].apex);
    expect(Math.abs(gap(moon) - gap(earth))).toBeLessThan(1.5);
    const timed = run(MOD_MOON, 4);
    expect(timed.hops.length).toBeGreaterThan(4);
    expect(timed.hops.every((h) => h.kind === SPRING_PERFECT)).toBe(true);
    for (const h of timed.hops) expect(h.apex).toBeLessThan(3 + 0.25);
  });

  it('Flummi: das Tuch federt den Flummi – die Kette schaukelt sich nicht auf', () => {
    useTrack(pruefstrecke(floor(220, 200)));
    const s = gridState(0);
    placeAt(s, TRACK.trampolines[0].seg - 20, 0, 20);
    const e = (tick: number): StepEnv => ({ ...env(tick + 1, MOD_BOUNCY), speedFactor: 20 / V_MAX });
    const { hops } = drive(s, 420, () => GAS, e);
    const a = hops.slice(0, -1).map((h) => h.apex);
    expect(a.length).toBeGreaterThan(5);
    for (let i = 1; i < a.length; i++) expect(a[i]).toBeLessThanOrEqual(a[i - 1] + 0.02);
  });

  it('an der Bande: das Tuch wirft quer zurück (und geneigt auch hoch) statt zu bremsen', () => {
    // (Ohne Seitenstreifen davor: sonst bremst er das Kart, bevor es die Bande erreicht.)
    const t0 = pruefstrecke({ trampolines: [{ at: at(260), length: 30, wall: 1, tilt: 35 }], widths: [[at(210), at(390), 6.5, 0.4]] });
    useTrack(t0);
    const k = TRACK.trampolines[0];
    expect(k.wall).toBe(1);
    // Schräg nach rechts in die Bande, 20 m/s.
    const hit = (lead: number): Hop => {
      const s = gridState(0);
      placeAt(s, k.seg + 2, 4, 20);
      s.heading -= 0.5;
      s.vx = Math.sin(s.heading) * 20;
      s.vz = Math.cos(s.heading) * 20;
      const e = (): StepEnv => ({ ...env(), speedFactor: 20 / V_MAX });
      return drive(s, 40, lead >= 0 ? timer(lead, e) : () => GAS, e).hops[0];
    };
    const plain = hit(-1);
    console.log(`Bande: zurück mit ${(-plain.vl).toFixed(1)} m/s quer, ${plain.vy.toFixed(1)} m/s hoch, ${plain.speed.toFixed(1)} m/s`);
    expect(plain.kind & SPRING_WALL).not.toBe(0);
    expect(plain.kind & SPRING_HOP).not.toBe(0);
    // Zurückgeworfen: quer weg von der Bande (nach links), dazu nach oben – und kaum langsamer.
    expect(plain.vl).toBeLessThan(-4);
    expect(plain.vy).toBeGreaterThan(2);
    expect(plain.speed).toBeGreaterThan(17);
    const perfect = hit(2);
    expect(perfect.kind & SPRING_PERFECT).not.toBe(0);
    expect(perfect.vl).toBeLessThan(plain.vl - 1);
    expect(perfect.vy).toBeGreaterThan(plain.vy);
    // Gegenprobe ohne Trampolin: Die Bande bremst und wirft kaum zurück.
    useTrack(pruefstrecke({ widths: [[at(210), at(390), 6.5, 0.4]] }));
    const s = gridState(0);
    placeAt(s, k.seg + 2, 4, 20);
    s.heading -= 0.5;
    s.vx = Math.sin(s.heading) * 20;
    s.vz = Math.cos(s.heading) * 20;
    for (let i = 0; i < 20; i++) stepKart(s, GAS, { ...env(), speedFactor: 20 / V_MAX });
    expect(s.vx * rightX(TRACK, s.seg) + s.vz * rightZ(TRACK, s.seg)).toBeGreaterThan(plain.vl + 4);
  });

  it('der Snapshot trägt die neuen Felder (Federn, Art, Kette, Drift-Druck)', async () => {
    const { decodeSnapshot, encodeSnapshot, PROTOCOL_VERSION } = await import('../../src/net/protocol');
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(34);
    const s = newState();
    s.spring = 37;
    s.springKind = SPRING_PERFECT | SPRING_WALL;
    s.springChain = 4;
    s.tap = 128 | 5;
    const buf = encodeSnapshot({ tick: 1, raceId: 1, phase: 1, goTick: 0, laps: 3, boxes: 0, track: 0, karts: [{ slot: 0, bot: false, ptick: 1, ack: 0, state: s, lap: 1, place: 1, finished: false, finishTicks: 0 }], things: [] });
    const d = decodeSnapshot(new DataView(buf))!.karts[0].state;
    expect([d.spring, d.springKind, d.springChain, d.tap]).toEqual([37, SPRING_PERFECT | SPRING_WALL, 4, 133]);
  });
});

/**
 * Kette über einer Lücke: Die Fahrbahn endet bei 252 m (Schanze ohne Höhe), dann vier Inseln von je 15 m mit 3 m Luft
 * dazwischen, leicht versetzt (±1,5 m), Steighöhe bis 2 m; dahinter geht es auf fester Fahrbahn weiter.
 */
function kette(): Track {
  const islands: NonNullable<PathFeatures['trampolines']> = [];
  for (let i = 0; i < 4; i++) islands.push({ at: at(255 + i * 18), length: 15, halfWidth: 3.5, lat: i % 2 === 0 ? -1.5 : 1.5, rise: 2 });
  return pruefstrecke({ trampolines: islands, ramps: [{ at: at(251), length: 1, height: 0, gap: 75 }] });
}

/** Eine KI-Fahrt von 120 m bis hinter die Kette (oder bis zu limit Ticks): Stürze, Federn, davon perfekt. */
function botRun(level: number, slot: number, brain = newBrain(slot, level), limit = 900): { falls: number; bounces: number; perfect: number; done: boolean } {
  const t = TRACK;
  const s = gridState(slot);
  placeAt(s, Math.round(150 / t.step), 0, 18);
  let falls = 0;
  let bounces = 0;
  let perfect = 0;
  for (let tick = 0; tick < limit; tick++) {
    const c = botCmd(s, brain, [], true, { tick, time: tick, place: 1, smoke: false });
    if (stepKart(s, c, { canDrive: true, speedFactor: botSpeed(brain, brain.skill), time: tick }) & EV_FALL) falls++;
    const k = springEvent(s);
    if (k !== 0) {
      bounces++;
      if (k & SPRING_PERFECT) perfect++;
    }
    if (s.seg * t.step > 400 && s.seg < t.n / 2 && (s.flags & FLAG_AIR) === 0) return { falls, bounces, perfect, done: true };
  }
  return { falls, bounces, perfect, done: false };
}

describe('Trampolin: KI und Autopilot', () => {
  it('Kette über eine Lücke: Profi und mittlere KI kommen zuverlässig hinüber (und keine Stufe stürzt)', () => {
    useTrack(kette());
    const t = TRACK;
    // Der Plan der KI: Es gibt für jede Stärke ein sicheres Anlauftempo, mit Timing und ohne.
    for (const sf of [1, 0.95, 0.89, 0.82, 0.9]) {
      const p = trampPlan(t, 0, sf);
      expect(p.plain, `Tempo-Faktor ${sf}`).toBeGreaterThan(0);
    }
    const lines: string[] = [];
    for (const level of [AI_VERY_EASY, AI_EASY, AI_MEDIUM, AI_HARD, AI_PRO]) {
      let falls = 0;
      let bounces = 0;
      let perfect = 0;
      for (const slot of [0, 1, 2, 3]) {
        const r = botRun(level, slot);
        expect(r.done, `${AI_LEVEL_NAMES[level]}, Platz ${slot}`).toBe(true);
        falls += r.falls;
        bounces += r.bounces;
        perfect += r.perfect;
      }
      lines.push(`${AI_LEVEL_NAMES[level]}: Stürze ${falls}, Federn ${bounces}, davon perfekt ${perfect}`);
      if (level === AI_PRO || level === AI_MEDIUM) expect(falls, AI_LEVEL_NAMES[level]).toBe(0);
      expect(falls, AI_LEVEL_NAMES[level]).toBeLessThanOrEqual(1);
      if (level === AI_PRO) expect(perfect).toBeGreaterThanOrEqual(bounces - 1);
    }
    console.log(`Kette über die Lücke (je vier Fahrer):\n  ${lines.join('\n  ')}`);
  });

  it('Kette in einer S-Kurve mit Versatz (Gegengerade des Werkshofs): alle Stufen kommen ohne Sturz hinüber', () => {
    // Werkshof ohne Pressen, Laderampe und Boost-Felder dort, dafür eine Lücke mit vier versetzten Inseln.
    useTrack(
      buildTrack({
        ...WERKSHOF,
        presses: [],
        pads: [],
        ramps: [{ at: 22.0, length: 1, height: 0, gap: 74 }],
        trampolines: [
          { at: 22.06, length: 15, halfWidth: 3.5, lat: -1.5, rise: 2 },
          { at: 22.51, length: 15, halfWidth: 3.5, lat: 1.5, rise: 2 },
          { at: 22.96, length: 15, halfWidth: 3.5, lat: -1.5, rise: 2 },
          { at: 23.41, length: 15, halfWidth: 3.5, lat: 1.5, rise: 2 },
        ],
      }),
    );
    const t = TRACK;
    const first = t.trampolines[0];
    const lines: string[] = [];
    for (const level of [AI_VERY_EASY, AI_EASY, AI_MEDIUM, AI_HARD, AI_PRO]) {
      let falls = 0;
      let bounces = 0;
      for (const slot of [0, 1, 2, 3]) {
        const brain = newBrain(slot, level);
        brain.routeLock = true;
        const s = gridState(slot);
        placeAt(s, first.seg - 110, 0, 20);
        for (let tick = 0; tick < 60 * 12; tick++) {
          const c = botCmd(s, brain, [], true, { tick, time: tick, place: 1, smoke: false });
          if (stepKart(s, c, { canDrive: true, speedFactor: botSpeed(brain, brain.skill), time: tick }) & EV_FALL) falls++;
          if (springEvent(s) !== 0) bounces++;
        }
        expect(s.seg, `${AI_LEVEL_NAMES[level]}, Platz ${slot}`).toBeGreaterThan(first.seg + 80);
      }
      lines.push(`${AI_LEVEL_NAMES[level]}: Stürze ${falls}, Federn ${bounces}`);
      expect(falls, AI_LEVEL_NAMES[level]).toBe(0);
    }
    console.log(`Kette in der S-Kurve (je vier Fahrer):\n  ${lines.join('\n  ')}`);
  });

  it('Timing nach Stärke: der Profi fast immer, die mittlere KI manchmal, die leichte selten', () => {
    // Trampoline über die ganze Fahrbahn auf beiden Geraden (alle 15 m) – nicht angesteuert, also ein Geschenk für jeden.
    const list: NonNullable<PathFeatures['trampolines']> = [];
    for (let i = 0; i < 12; i++) list.push({ at: at(210 + i * 15), length: 5 });
    for (let i = 0; i < 36; i++) list.push({ at: 5.1 + i * 0.05, length: 5 });
    useTrack(pruefstrecke({ trampolines: list }));
    const rate: number[] = [];
    for (const level of [AI_VERY_EASY, AI_EASY, AI_MEDIUM, AI_HARD, AI_PRO]) {
      let bounces = 0;
      let perfect = 0;
      for (const slot of [0, 1, 2, 3]) {
        const brain = newBrain(slot, level);
        const s = gridState(slot);
        placeAt(s, Math.round(150 / TRACK.step), 0, 18);
        for (let tick = 0; tick < 60 * 45; tick++) {
          stepKart(s, botCmd(s, brain, [], true, { tick, time: tick, place: 1, smoke: false }), { canDrive: true, speedFactor: brain.skill, time: tick });
          const k = springEvent(s);
          if (k !== 0) {
            bounces++;
            if (k & SPRING_PERFECT) perfect++;
          }
        }
      }
      expect(bounces).toBeGreaterThan(80);
      rate.push(perfect / bounces);
    }
    console.log(`Anteil perfekt (sehr leicht … Profi): ${rate.map((r) => `${Math.round(r * 100)} %`).join(' / ')}`);
    expect(rate[AI_PRO]).toBeGreaterThan(0.85);
    expect(rate[AI_HARD]).toBeGreaterThan(rate[AI_MEDIUM] + 0.1);
    expect(rate[AI_MEDIUM]).toBeGreaterThan(0.25);
    expect(rate[AI_MEDIUM]).toBeLessThan(0.75);
    expect(rate[AI_MEDIUM]).toBeGreaterThan(rate[AI_EASY] + 0.15);
    expect(rate[AI_EASY]).toBeLessThan(0.35);
    expect(rate[AI_VERY_EASY]).toBeLessThanOrEqual(rate[AI_EASY]);
  });

  it('Autopilot: nimmt die Kette ohne Sturz – und mit Timing', () => {
    useTrack(kette());
    const t = TRACK;
    for (const slot of [0, 2]) {
      const s = gridState(slot);
      placeAt(s, Math.round(170 / t.step), 0, 24);
      s.auto = AUTO_TICKS;
      const pilot = new AutoPilot(slot);
      let falls = 0;
      let bounces = 0;
      let perfect = 0;
      for (let tick = 0; tick < AUTO_TICKS; tick++) {
        const ctx = { tick, time: tick, place: 1, smoke: false };
        const c = pilot.cmd(s, [], true, ctx, NEUTRAL, 1, { steps: 2500 });
        if (stepKart(s, c, { canDrive: true, speedFactor: 1, time: tick }) & EV_FALL) falls++;
        const k = springEvent(s);
        if (k !== 0) {
          bounces++;
          if (k & SPRING_PERFECT) perfect++;
          if (process.env.TRAMPOLIN_ERKUNDUNG) console.log(`  Federn ${k} bei ${(s.seg * t.step).toFixed(0)} m, Tick ${tick}, Tempo ${Math.hypot(s.vx, s.vz).toFixed(1)}`);
        }
      }
      projectOnTrack(t, s.x, s.z, s.seg);
      console.log(`Autopilot (Platz ${slot}): Stürze ${falls}, Federn ${bounces}, davon perfekt ${perfect}, Ende bei ${(proj.seg * t.step).toFixed(0)} m`);
      expect(falls).toBe(0);
      expect(bounces).toBeGreaterThanOrEqual(4);
      expect(perfect).toBe(bounces);
      expect(proj.seg * t.step).toBeGreaterThan(400);
    }
  });
});

// --- Alle Strecken: jede Trampolin-Stelle ohne Timing ------------------------------------------------------------------
// Ein Fahrer, der nur Gas gibt und der Fahrbahn auf seiner Spur folgt – nie Drift –, muss an jeder Trampolin-Stelle jeder
// veröffentlichten Strecke ankommen: aus dem Stand nach dem Wiedereinsetzen, langsam, mittel, mit Vollgas und mit Turbo,
// auch seitlich versetzt. (Ohne Streckenmechanik – Verkehr, Kugeln, Wind –: geprüft wird das Federn, nicht der Zufall.)

/** Eine Trampolin-Stelle: Trampoline auf einem Weg, höchstens 40 m auseinander. */
interface Stelle {
  name: string;
  /** Weg: Bit der Abzweigung (0 = Hauptstrecke). */
  route: number;
  list: Trampoline[];
  /** Beginn der Stelle (Kante der Lücke vor einer Insel, sonst das erste Tuch), Beginn der Anfahrt, Ziel 30 m dahinter. */
  entry: number;
  start: number;
  goal: number;
  /** Hier setzt ein Sturz in der Lücke wieder auf (−1: keine Lücke). */
  respawn: number;
  /** Seitliche Lagen, auf denen angefahren wird. */
  lanes: number[];
  /** Nur mit der Zirkuskanone erreichbar (Netze hinter der Mündung). */
  cannon: boolean;
}

function stellen(t: Track): Stelle[] {
  const byPath = t.trampolines.slice().sort((a, b) => t.branchOf[a.seg] - t.branchOf[b.seg] || a.seg - b.seg);
  // (Netze der Kanone, das Fangnetz und gewöhnliche Tücher sind je eigene Stellen.)
  const sort = (p: Trampoline): number => (p.net !== null ? 2 : p.island && !p.aim ? 1 : 0);
  const groups: Trampoline[][] = [];
  for (const p of byPath) {
    const g = groups[groups.length - 1];
    const q = g?.[g.length - 1];
    if (q && t.branchOf[q.seg] === t.branchOf[p.seg] && sort(q) === sort(p) && (p.seg - (q.seg + q.count)) * t.step <= 40) g.push(p);
    else groups.push([p]);
  }
  return groups.map((list) => {
    const first = list[0];
    const b = t.branchOf[first.seg];
    const route = b >= 0 ? 1 << b : 0;
    let entry = first.seg;
    while ((t.edge[t.prev[entry]] & EDGE_GAP) !== 0) entry = t.prev[entry];
    let start = entry;
    for (let i = 0; i < Math.round(40 / t.step); i++) {
      const q = t.prev[start];
      if ((t.edge[q] & EDGE_GAP) !== 0) break;
      start = q;
    }
    const last = Math.max(...list.map((p) => p.seg + p.count - 1));
    const goal = walk(t, last, Math.round(30 / t.step), route);
    const floor = list.find((p) => p.wall === 0);
    const cannon = list.every((p) => p.island && !p.aim && p.net === null);
    let lanes: number[];
    if (cannon) lanes = [0];
    else if (floor && floor.net !== null) {
      // Fangnetz unter einer schmalen Fahrbahn: auf ihr – und knapp daneben, also hinab ins Netz.
      const off = t.rh[floor.seg] + 1.5;
      lanes = [floor.lat, floor.lat - off, floor.lat + off];
    } else if (floor) {
      const half = t.rh[first.seg] - 1;
      const c = Math.max(-half, Math.min(half, floor.lat));
      const off = Math.max(0, Math.min(0.6 * floor.halfWidth, half - Math.abs(c)));
      lanes = off > 0.3 ? [c, c - off, c + off] : [c];
    } else lanes = [0, list[0].wall * (t.rh[first.seg] - 1.2)];
    const kind = cannon ? 'Kanonennetze' : list.some((p) => p.net !== null) ? 'Fangnetz' : list.some((p) => p.island) ? 'Inseln' : floor ? 'Tuch' : 'Bande';
    const where = b >= 0 ? `Abzweigung ${b}` : 'Hauptstrecke';
    const m = Math.round((b >= 0 ? first.seg - t.branches[b].first : first.seg) * t.step);
    return {
      name: `${where} ${m} m: ${kind} (${list.length})`,
      route,
      list,
      entry,
      start,
      goal,
      respawn: (t.edge[entry] & EDGE_GAP) !== 0 ? t.respawn[entry] : -1,
      lanes,
      cannon,
    };
  });
}

/** Lenkt auf die seitliche Lage lat voraus (10 m, schnell weiter: 0,6 s) auf dem Weg route; Gas (extra: weitere Knöpfe). */
function follow(s: KartState, lat: number, route: number, extra = 0): Cmd {
  const t = TRACK;
  projectOnTrack(t, s.x, s.z, s.seg);
  const ahead = Math.max(10, 0.6 * Math.hypot(s.vx, s.vz));
  const a = walk(t, routeSeg(t, proj.seg, route), Math.round(ahead / t.step), route);
  const tx = t.px[a] + rightX(t, a) * lat;
  const tz = t.pz[a] + rightZ(t, a) * lat;
  let err = Math.atan2(tx - s.x, tz - s.z) - s.heading;
  while (err > Math.PI) err -= 2 * Math.PI;
  while (err < -Math.PI) err += 2 * Math.PI;
  return { steer: Math.max(-127, Math.min(127, Math.round(-err * 400))), buttons: BTN_GAS | extra };
}

/** Anfahrten: aus dem Stand (nach dem Wiedereinsetzen), mit festem Höchsttempo, Vollgas, Vollgas mit Turbo. */
const ANFAHRTEN = ['Stand', '8', '12', '18', 'Voll', 'Turbo'] as const;
type Anfahrt = (typeof ANFAHRTEN)[number];

interface Lauf {
  falls: number;
  /** Schritte bis zum Ziel (Infinity: nicht angekommen). */
  ticks: number;
  bounces: number;
  perfect: number;
}

/** Anfahrt als Zahlen: Tempo am Start, Tempo-Faktor (Höchsttempo V_MAX · sf), Schub-Ticks am Start. */
interface Tempo {
  v: number;
  sf: number;
  boost: number;
}
function tempo(a: Anfahrt): Tempo {
  if (a === 'Stand') return { v: 0, sf: 1, boost: 0 };
  if (a === 'Voll') return { v: V_MAX, sf: 1, boost: 0 };
  if (a === 'Turbo') return { v: V_BOOST, sf: 1, boost: 100 };
  return { v: Number(a), sf: Number(a) / V_MAX, boost: 0 };
}

/**
 * Eine Fahrt über die Stelle: Anfahrt a, Spur lane, Rennzeit ab t0. timed: vor jedem Federn ein frischer Druck auf Drift
 * (3 Schritte vor dem Aufprall, wie in timer) – sonst nie Drift. mod: Modifikation der Spezialrunde.
 */
function fahrt(st: Stelle, a: Anfahrt | Tempo, lane: number, t0: number, timed = false, mod = 0): Lauf {
  const t = TRACK;
  const s = gridState(0);
  const { v, sf, boost } = typeof a === 'string' ? tempo(a) : a;
  const e = (tick: number): StepEnv => ({ canDrive: true, speedFactor: sf, time: t0 + tick, mod });
  if (a === 'Stand' && st.respawn >= 0) {
    // Abgestürzt in der Lücke: wieder aufgesetzt, aus dem Stand weiter.
    placeAt(s, st.entry, 0, 0, -(t.fallDepth + 5));
    s.flags = FLAG_AIR;
    expect(stepKart(s, NEUTRAL, e(-1)) & EV_FALL).not.toBe(0);
  } else placeAt(s, st.start, lane, v);
  s.boost = boost;
  const from = s.seg;
  let progress = t.prog[from];
  const need = progress + progDelta(t, from, st.goal);
  const r: Lauf = { falls: 0, ticks: Infinity, bounces: 0, perfect: 0 };
  let pressed = false;
  for (let tick = 0; tick < 60 * 40; tick++) {
    let extra = 0;
    if (timed && !pressed && s.respawn === 0) {
      // Vorausschau wie timer(): Schritte bis zum nächsten Federn, wenn er so weiterfährt.
      const c = copyState(newState(), s);
      for (let n = 1; n <= 40; n++) {
        stepKart(c, follow(c, lane, st.route), e(tick + n - 1));
        if (springEvent(c) !== 0) {
          if (n - 1 <= 3) {
            extra = BTN_DRIFT;
            pressed = true;
          }
          break;
        }
        if (c.respawn > 0) break;
      }
    }
    const before = s.seg;
    const ev = stepKart(s, follow(s, lane, st.route, extra), e(tick));
    if (ev & EV_FALL) r.falls++;
    const k = springEvent(s);
    if (k !== 0) {
      r.bounces++;
      if (k & SPRING_PERFECT) r.perfect++;
      pressed = false;
    }
    progress = addProgress(t, progress, before, s.seg);
    if (progress >= need && (s.flags & FLAG_AIR) === 0) {
      r.ticks = tick + 1;
      break;
    }
  }
  return r;
}

/** Alle Fahrten einer Stelle mit Anfahrt a: Stürze und wie viele nicht ankamen. */
function stelleFahren(st: Stelle, a: Anfahrt): { runs: number; falls: number; stuck: number } {
  const out = { runs: 0, falls: 0, stuck: 0 };
  // (Zur Kanone: zu verschiedenen Zeiten im Umlauf – sie schießt mal aufs Podest, mal in ein Netz.)
  const times = st.cannon ? [0, 37, 74, 111, 148, 185, 222, 259] : [0];
  const lanes = a === 'Stand' && st.respawn >= 0 ? [0] : st.lanes;
  for (const t0 of times) {
    for (const lane of lanes) {
      const r = fahrt(st, a, lane, 2000 + t0);
      out.runs++;
      out.falls += r.falls;
      if (r.ticks === Infinity) out.stuck++;
    }
  }
  return out;
}

describe('Trampolin: alle Strecken ohne Timing', () => {
  it('jede Trampolin-Stelle jeder veröffentlichten Strecke: mit normalem Fahren hinüber, ohne Sturz', () => {
    const lines: string[] = [`Stelle | ${ANFAHRTEN.join(' | ')}   (Stürze/Fahrten, h = nicht angekommen)`];
    let falls = 0;
    let stuck = 0;
    let places = 0;
    for (let i = 0; i < RELEASED_TRACKS; i++) {
      const t = setTrack(i);
      if (t.trampolines.length === 0) continue;
      withoutMechanics(() => {
        for (const st of stellen(t)) {
          places++;
          const cells: string[] = [];
          for (const a of ANFAHRTEN) {
            const r = stelleFahren(st, a);
            falls += r.falls;
            stuck += r.stuck;
            cells.push(`${r.falls}/${r.runs}${r.stuck > 0 ? ` h${r.stuck}` : ''}`);
          }
          lines.push(`${TRACK_DEFS[i].name} · ${st.name} | ${cells.join(' | ')}`);
        }
      });
    }
    console.log(`Trampolin-Stellen ohne Timing (${places} Stellen):\n  ${lines.join('\n  ')}\n  Summe: ${falls} Stürze, ${stuck} nicht angekommen`);
    expect(places).toBeGreaterThanOrEqual(15);
    expect(falls).toBe(0);
    expect(stuck).toBe(0);
  });

  // (Mondscheinfahrt mit Turbo nicht: Dort trägt schon die Kuppe vor der Kante manchen über alle Inseln hinweg, ohne dass
  // er ein Tuch berührt – das ist kein Federn, das ist die Anfahrt.)
  it('Inselketten: jedes Anlauftempo von 6 bis 34 m/s, jede Spur, auch in der Mondscheinfahrt (bis Vollgas) – kein Sturz', () => {
    const lines: string[] = [];
    let runs = 0;
    let falls = 0;
    let stuck = 0;
    for (let i = 0; i < RELEASED_TRACKS; i++) {
      const t = setTrack(i);
      if (t.trampolines.length === 0) continue;
      withoutMechanics(() => {
        for (const st of stellen(t)) {
          if (!st.list.some((p) => p.island && p.aim)) continue;
          const bad: string[] = [];
          for (const mod of [0, MOD_MOON]) {
            for (let v = 6; v <= (mod === MOD_MOON ? V_MAX : 34); v += 2) {
              const sp: Tempo = v <= V_MAX ? { v, sf: v / V_MAX, boost: 0 } : { v, sf: 1, boost: 100 };
              for (const lane of st.lanes) {
                const r = fahrt(st, sp, lane, 2000, false, mod);
                runs++;
                falls += r.falls;
                if (r.ticks === Infinity) stuck++;
                if (r.falls > 0 || r.ticks === Infinity) bad.push(`${mod ? 'Mond ' : ''}${v} m/s Spur ${lane.toFixed(1)}`);
              }
            }
          }
          lines.push(`${TRACK_DEFS[i].name} · ${st.name}: ${bad.length === 0 ? 'alle sicher' : bad.join(', ')}`);
        }
      });
    }
    console.log(`Inselketten, Anlauftempo 6 … 34 m/s (${runs} Fahrten):\n  ${lines.join('\n  ')}`);
    expect(falls).toBe(0);
    expect(stuck).toBe(0);
  });

  it('Timing bleibt Lohn: an jeder Inselkette spart perfektes Federn Zeit (Vollgas, Mitte der Spur)', () => {
    const lines: string[] = [];
    for (let i = 0; i < RELEASED_TRACKS; i++) {
      const t = setTrack(i);
      if (t.trampolines.length === 0) continue;
      withoutMechanics(() => {
        for (const st of stellen(t)) {
          if (!st.list.some((p) => p.island && p.aim)) continue;
          const cells: string[] = [];
          for (const a of ['Voll', '18', 'Stand'] as const) {
            const plain = fahrt(st, a, st.lanes[0], 2000);
            const timed = fahrt(st, a, st.lanes[0], 2000, true);
            const gain = (plain.ticks - timed.ticks) / 60;
            cells.push(
              `${a}: ohne ${(plain.ticks / 60).toFixed(2)} s (Stürze ${plain.falls}), perfekt ${(timed.ticks / 60).toFixed(2)} s (Stürze ${timed.falls}, ${timed.perfect}/${timed.bounces}) → ${gain.toFixed(2)} s`,
            );
            expect(plain.falls, `${st.name}, ${a}`).toBe(0);
            expect(timed.falls, `${st.name}, ${a}`).toBe(0);
            expect(timed.perfect, `${st.name}, ${a}`).toBeGreaterThan(0);
            expect(gain, `${TRACK_DEFS[i].name} · ${st.name}, ${a}`).toBeGreaterThan(0.05);
          }
          lines.push(`${TRACK_DEFS[i].name} · ${st.name}:\n    ${cells.join('\n    ')}`);
        }
      });
    }
    console.log(`Gewinn durch Timing an den Inselketten:\n  ${lines.join('\n  ')}`);
    expect(lines.length).toBeGreaterThanOrEqual(5);
  });
});

describe('Trampolin: Optik', () => {
  it('Standard-Optik und eigene Optik je Strecke (Optik-Schlüssel); das Tuch dellt beim Federn ein und schwingt aus', async () => {
    const { buildTrampolines, buildDefaultTrampoline, dentAt, registerTrampolineSkin } = await import('../../src/render/mechanics/trampolines');
    let built = 0;
    registerTrampolineSkin('pruef-pauke', (spec) => {
      built++;
      return buildDefaultTrampoline(spec, { cloth: 0xe8dcc0, side: 0x7a1f14 });
    });
    const t = pruefstrecke({ trampolines: [{ at: at(230), length: 8 }, { at: at(300), length: 8, lat: 3, halfWidth: 2, skin: 'pruef-pauke' }, { at: at(360), length: 12, wall: 1, tilt: 30 }] });
    useTrack(t);
    for (const detail of [true, false]) {
      const view = buildTrampolines(t, detail, null);
      expect(view.group.children.length).toBe(3);
      // Ein Kart federt auf dem ersten: kurz danach ist das Tuch dort eingedellt, später wieder glatt.
      const k = t.trampolines[0];
      const seg = k.seg + 4;
      const e = { ...newState(), slot: 0, bot: false, lap: 1, place: 1, finished: false, seg, x: t.px[seg], z: t.pz[seg], y: t.py[seg] + 0.3, vy: 9, spring: 2, springKind: SPRING_HOP };
      const cam = new THREE.Vector3(t.px[seg], t.py[seg] + 5, t.pz[seg] - 10);
      const lowest = (): number => {
        const cloth = (view.group.children[0] as THREE.Group).children.find((c) => c.name === 'Sprungtuch') as THREE.Mesh;
        const pos = cloth.geometry.getAttribute('position');
        let low = Infinity;
        for (let i = 0; i < pos.count; i++) low = Math.min(low, pos.getY(i));
        return low;
      };
      view.update(600, 10, 1 / 60, cam, {} as never);
      const flat = lowest();
      view.observe!([e], 1 / 60, {} as never);
      view.update(603, 10, 1 / 60, cam, {} as never);
      expect(lowest()).toBeLessThan(flat - 0.2);
      view.update(600 + 60 * 3, 10, 1 / 60, cam, {} as never);
      expect(lowest()).toBeCloseTo(flat, 5);
      view.dispose();
    }
    expect(built).toBe(2);
    // Die Delle: tief hinein, dann schwingt das Tuch heraus und klingt aus.
    expect(dentAt(0.5, 0)).toBeCloseTo(0.5, 5);
    expect(dentAt(0.5, 0.3)).toBeLessThan(0);
    expect(Math.abs(dentAt(0.5, 1.5))).toBeLessThan(0.02);
  });
});
