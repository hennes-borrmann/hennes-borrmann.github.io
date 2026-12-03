// Uhrturm (Strecke 28) – durch das Innere einer gewaltigen Turmuhr hinauf, hinter das Zifferblatt und außen daran entlang.
//
// Geprüft wird, was die Strecke verspricht:
//   – Messlatte: Länge, Höhen, zwei Abzweigungen (Federhaus; Zeigerbrücke als Abkürzung mit Zeitfenster), vier Zahnräder
//     als Drehscheiben, Turmuhr, Pendel, Glocke, Uhrfedern an drei verschieden genutzten Stellen;
//   – die Turmuhr: Eine Sekunde Rennzeit ist eine Minute. Der Minutenzeiger steht, schwenkt in den letzten fünf Sekunden
//     jeder Viertelstunde um 90° und liegt zur Viertelstunde waagrecht; zur vollen Stunde schlägt die Glocke (der Stoß),
//     vorher holt der Hammer aus;
//   – Drehscheiben: Wer auf einem Zahnrad steht, dreht genau mit – gleichmäßig, ruckweise, hin und her bzw. nur, wenn der
//     Zeiger schwenkt;
//   – Zeigerbrücke: trägt nur, solange der Zeiger flach liegt; wer zu spät ist, wird abgeworfen und vor der Gabelung
//     wieder aufgesetzt; das Tor ist nur offen, solange man hinüberkommt, und sperrt nur die Einfahrt (wer beim Zugehen
//     schon in der langen Mündung steckt, fährt weiter – niemand sitzt fest); ohne Streckenmechanik spart sie 1,5–4 s;
//   – Uhrfedern: Die Kette über dem Gewichtsschacht ist für jede Stärke planbar, alle Stufen federn ohne Sturz, im Federhaus
//     lohnt das Timing, die Federwand wirft von der Bande zurück; eigene Optik.

import { afterAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { TRACK_DEFS } from '../../src/game/tracks';
import { GLOCKE, PENDEL, ZIFFERBLATT } from '../../src/game/tracks/uhrturm';
import { NO_GROUND, TRACK, addProgress, gateShut, getTrack, groundNow, progDelta, rightX, rightZ, setTrack, trackHeading, turntableUnder } from '../../src/game/track';
import {
  HAND_TILT,
  SPRING_PERFECT,
  SPRING_WALL,
  TURN_CLOCK,
  TURN_STEADY,
  TURN_SWING,
  TURN_TICK,
  clockMinute,
  clockQuarterOf,
  clockSince,
  gustStrength,
  gustWarning,
  handBridges,
  handTilt,
  planActive,
  turnAngle,
} from '../../src/game/mechanics';
import { AI_EASY, AI_HARD, AI_LEVEL_NAMES, AI_MEDIUM, AI_PRO, AI_VERY_EASY, botCmd, newBrain, trampPlan } from '../../src/game/ai';
import { BTN_DRIFT, BTN_GAS, EV_FALL, EV_RESPAWNED, EV_WALL, FLAG_AIR, gridState, springEvent, stepKart, type Cmd, type KartState } from '../../src/game/sim';
import { withoutMechanics } from './helpers';

const UHR = TRACK_DEFS.findIndex((d) => d.id === 'uhrturm');
const STILL: Cmd = { steer: 0, buttons: 0 };
/** Eine Viertelstunde der Turmuhr in Ticks. */
const QUARTER = 15 * 60;

afterAll(() => setTrack(0));

/** Kart auf Abschnitt seg, seitlich lat, in Fahrtrichtung (plus yaw), mit Tempo v – auf der Fahrbahn, wie sie zur Rennzeit time liegt. */
function placeAt(s: KartState, seg: number, lat: number, v: number, time: number, yaw = 0): void {
  const t = TRACK;
  s.seg = seg;
  s.x = t.px[seg] + rightX(t, seg) * lat;
  s.z = t.pz[seg] + rightZ(t, seg) * lat;
  const g = groundNow(t, seg, 0, lat, time);
  s.y = g === NO_GROUND ? t.py[seg] : g;
  s.heading = trackHeading(t, seg) + yaw;
  s.vx = Math.sin(s.heading) * v;
  s.vz = Math.cos(s.heading) * v;
  s.vy = 0;
  s.flags = 0;
}

/** Eine Runde ab der Startaufstellung mit fester Route; Rundenzeit der zweiten Runde, Stürze, Federn. */
function lap(level: number, slot: number, route: number, laps = 2, filter?: (s: KartState, cmd: Cmd) => Cmd): { time: number; falls: number; hops: number; perfect: number } {
  const t = TRACK;
  const s = gridState(slot);
  const brain = newBrain(slot, level);
  brain.route = route;
  brain.routeLock = true;
  let progress = progDelta(t, 0, s.seg);
  let falls = 0;
  let hops = 0;
  let perfect = 0;
  let start = 0;
  for (let tick = 1; tick < (laps + 1) * 100 * 60; tick++) {
    const before = s.seg;
    let cmd = botCmd(s, brain, [], true, { tick, time: tick, place: 1, smoke: false });
    if (filter) cmd = filter(s, cmd);
    if (stepKart(s, cmd, { canDrive: true, speedFactor: brain.skill, time: tick }) & EV_FALL) falls++;
    const sp = springEvent(s);
    if (sp !== 0 && (sp & SPRING_WALL) === 0) {
      hops++;
      if (sp & SPRING_PERFECT) perfect++;
    }
    progress = addProgress(t, progress, before, s.seg);
    if (start === 0 && progress >= (laps - 1) * t.n) start = tick;
    if (progress >= laps * t.n) return { time: (tick - start) / 60, falls, hops, perfect };
  }
  return { time: Infinity, falls, hops, perfect };
}

describe('Uhrturm', () => {
  const t = getTrack(UHR);
  const clock = t.clock!;
  const hand = t.pontoons.find((p) => p.hand !== null)!;
  const bell = t.winds[0];

  it('Messlatte: Länge, Höhen, Abzweigungen, Zahnräder, Turmuhr, Pendel, Glocke, Uhrfedern', () => {
    expect(t.def.name).toBe('Uhrturm');
    expect(t.length).toBeGreaterThan(1400);
    expect(t.length).toBeLessThan(1500);
    let lo = Infinity;
    let hi = -Infinity;
    for (let i = 0; i < t.total; i++) {
      lo = Math.min(lo, t.py[i]);
      hi = Math.max(hi, t.py[i]);
    }
    console.log(`Uhrturm: ${t.length.toFixed(0)} m, Höhe ${lo.toFixed(1)} … ${hi.toFixed(1)} m`);
    expect(hi - lo).toBeGreaterThan(25);
    expect(t.def.branches!.map((b) => b.shortcut ?? '')).toEqual(['', 'window']);
    // vier Zahnräder, je eine Art
    expect(t.turntables.map((tt) => tt.kind).sort()).toEqual([TURN_STEADY, TURN_TICK, TURN_SWING, TURN_CLOCK].sort());
    expect(clock).not.toBeNull();
    // Der Minutenzeiger liegt als Brücke auf der zweiten Abzweigung.
    expect(t.branchOf[hand.first]).toBe(1);
    expect(t.hazards.length).toBe(1);
    expect(t.hazards[0].amp).toBe(PENDEL.amp);
    expect(t.winds.length).toBe(1);
    // Die Glocke hängt über dem Innenrand der Glockenstube, neben dem Stoß.
    const mid = bell.first + (bell.count >> 1);
    expect(Math.hypot(t.px[mid] - GLOCKE.x, t.pz[mid] - GLOCKE.z)).toBeLessThan(40);
    // Uhrfedern an drei Stellen: Inselkette über dem Gewichtsschacht, auf der Fahrbahn im Federhaus, an der Bande.
    expect(t.trampolines.every((p) => p.skin === 'uhrfeder')).toBe(true);
    expect(t.trampolines.filter((p) => p.island).length).toBe(3);
    expect(t.trampolines.filter((p) => !p.island && p.wall === 0 && t.branchOf[p.seg] === 0).length).toBe(3);
    expect(t.trampolines.filter((p) => p.wall !== 0).length).toBe(1);
    // Das Zifferblatt steht hinter der Zeigerbrücke, die Zeigerachse in der Mitte ihres Balkens.
    const hm = hand.first + (hand.count >> 1);
    expect(Math.abs(t.px[hm] - ZIFFERBLATT.x)).toBeLessThan(3);
    expect(t.pz[hm]).toBeLessThan(ZIFFERBLATT.z);
  });

  it('Turmuhr: der Zeiger steht, schwenkt zum Ende jeder Viertelstunde um 90° und liegt zur Viertelstunde waagrecht', () => {
    // Das Rennen beginnt um Viertel nach zwölf: Der Zeiger liegt waagrecht – eine Brücke.
    expect(handTilt(clock, 0)).toBeCloseTo(0, 6);
    for (let q = 0; q < 8; q++) {
      const t0 = q * QUARTER;
      const m0 = 90 * (q + 1);
      // zehn Sekunden still (bis auf das kurze Nachfedern nach dem Einrasten), dann fünf Sekunden Schwenk
      for (let k = 0; k < 600; k += 10) expect(Math.abs(clockMinute(clock, t0 + k) - m0)).toBeLessThanOrEqual(1.01);
      expect(clockMinute(clock, t0 + 750)).toBeCloseTo(m0 + 45, 3);
      expect(clockMinute(clock, t0 + QUARTER)).toBeCloseTo(m0 + 90, 3);
      // Brücke ist er zu Viertel nach und Viertel vor, nicht zur halben und vollen Stunde.
      expect(handBridges(clock, t0 + 300)).toBe(q % 2 === 0);
    }
    // Zur vollen Stunde schlägt die Glocke: Der Stoß setzt genau ein, wenn der Zeiger auf zwölf einrastet – vorher holt
    // der Hammer aus (Ankündigung), dazwischen ist Ruhe.
    for (let h = 0; h < 3; h++) {
      const T = (45 + 60 * h) * 60;
      expect(gustStrength(bell, T)).toBe(0);
      expect(gustStrength(bell, T + 1)).toBeGreaterThan(0);
      expect(clockQuarterOf(clock, T)).toBe(0);
      expect(clockSince(clock, T)).toBe(0);
      expect(gustWarning(bell, T - 60)).toBeGreaterThan(0);
      expect(gustWarning(bell, T - bell.warn - 1)).toBe(0);
      expect(gustStrength(bell, T - 20 * 60)).toBe(0);
    }
  });

  it('Drehscheiben: wer auf einem Zahnrad steht, dreht mit (gleichmäßig, ruckweise, hin und her, mit dem Zeiger)', () => {
    setTrack(UHR);
    for (let k = 0; k < t.turntables.length; k++) {
      const tt = t.turntables[k];
      // ein Abschnitt der Hauptstrecke über dem Fahrbahnring der Scheibe – aus der Mitte des Bogens, damit das Kart beim
      // Mitdrehen auf der Fahrbahn bleibt
      const over: number[] = [];
      for (let i = 0; i < t.n; i++) {
        const d = Math.hypot(t.px[i] - tt.x, t.pz[i] - tt.z);
        if (d > tt.hub + 2 && d < tt.r - 2 && Math.abs(t.py[i] - tt.y) < 0.05) over.push(i);
      }
      expect(over.length, `Scheibe ${k}`).toBeGreaterThanOrEqual(3);
      const seg = over[over.length >> 1];
      const step = (time: number): number => turnAngle(tt, time, clock) - turnAngle(tt, time - 1, clock);
      // Minutenrad: ab kurz vor einem Schwenk; Unruh: kurz vor einer Umkehr; sonst irgendwann
      let T0 = tt.kind === TURN_CLOCK ? 10 * QUARTER + 540 : 600;
      if (tt.kind === TURN_SWING) while (Math.sign(step(T0 + 30)) === Math.sign(step(T0 + 1))) T0++;
      const s = gridState(0);
      placeAt(s, seg, 0, 0, T0);
      const polar = (): number => Math.atan2(s.z - tt.z, s.x - tt.x);
      let turned = 0;
      let want = 0;
      let steps = 0;
      let moving = 0;
      let reversals = 0;
      let dirWas = 0;
      let still = 0;
      // (Höchstens 40° weit: Die Fahrbahn liegt nur auf einem Bogen der Scheibe – weiter gedreht, stünde das Kart neben ihr.)
      for (let n = 1; n <= 480 && Math.abs(want) < 0.7; n++) {
        if (turntableUnder(t, s.x, s.y, s.z) !== k) break;
        const a0 = polar();
        stepKart(s, STILL, { canDrive: true, speedFactor: 1, time: T0 + n });
        let d = polar() - a0;
        if (d > Math.PI) d -= 2 * Math.PI;
        if (d < -Math.PI) d += 2 * Math.PI;
        turned += d;
        want += step(T0 + n);
        steps++;
        if (Math.abs(d) <= 1e-6 && moving === 0) still++;
        if (Math.abs(d) > 1e-6) {
          moving++;
          const dir = Math.sign(d);
          if (dirWas !== 0 && dir !== dirWas) reversals++;
          dirWas = dir;
        }
      }
      console.log(`Scheibe ${k} (Art ${tt.kind}): ${((turned * 180) / Math.PI).toFixed(1)}° mitgedreht, Scheibe ${((want * 180) / Math.PI).toFixed(1)}°, ${steps} Schritte darauf, davon ${moving} in Bewegung`);
      expect(steps).toBeGreaterThanOrEqual(45);
      // (bis auf die ersten Schritte, in denen sich das Kart setzt)
      expect(Math.abs(turned - want)).toBeLessThan(0.03 * Math.abs(want) + 0.01);
      if (tt.kind !== TURN_SWING) expect(Math.abs(want)).toBeGreaterThan(0.6);
      // ruckweise: nur in der Hälfte der Schritte in Bewegung
      if (tt.kind === TURN_TICK) expect(Math.abs(moving / steps - 0.5)).toBeLessThan(0.1);
      if (tt.kind === TURN_SWING) expect(reversals).toBeGreaterThanOrEqual(1);
      // Das Minutenrad steht, bis der Zeiger losschwenkt (60 Schritte), dann dreht es mit ihm.
      if (tt.kind === TURN_CLOCK) expect(still).toBe(60);
    }
  });

  it('Zeigerbrücke: trägt nur, solange der Zeiger flach liegt; wer zu spät ist, wird abgeworfen und vor der Gabelung aufgesetzt', () => {
    setTrack(UHR);
    const br = t.branches[1];
    // Viertel nach: überall Fahrbahn auf Höhe der Stützpunkte; halb: nirgends.
    for (let i = hand.first; i < hand.first + hand.count; i++) {
      const g = groundNow(t, i, 0, 0, 200);
      expect(g).not.toBe(NO_GROUND);
      expect(Math.abs(g - t.py[i])).toBeLessThan(0.3);
      expect(groundNow(t, i, 0, 0, QUARTER + 200)).toBe(NO_GROUND);
    }
    // Ein Kart steht am Ende des Zeigers, als er losschwenkt: Es rutscht ab und wird vor der Gabelung aufgesetzt.
    const s = gridState(0);
    const seg = hand.first + hand.count - 6;
    placeAt(s, seg, 0, 0, 600);
    let fellAt = -1;
    let back = -1;
    for (let n = 1; n < 600 && back < 0; n++) {
      const ev = stepKart(s, STILL, { canDrive: true, speedFactor: 1, time: 600 + n });
      if (ev & EV_FALL && fellAt < 0) fellAt = 600 + n;
      if (ev & EV_RESPAWNED) back = n;
    }
    expect(fellAt).toBeGreaterThan(600);
    // Abgeworfen, bevor der Zeiger steiler steht, als er trägt (mit etwas Spiel für den Fall).
    expect(Math.abs(handTilt(clock, fellAt))).toBeLessThan(HAND_TILT + 25);
    expect(back).toBeGreaterThan(0);
    expect(t.branchOf[s.seg]).toBeLessThan(0);
    const ahead = progDelta(t, s.seg, br.from);
    expect(ahead).toBeGreaterThan(0);
    expect(ahead).toBeLessThan(120);
  });

  it('Zeigerbrücke: Das Tor ist nur offen, solange man vor dem nächsten Schwenk hinüberkommt', () => {
    const gate = t.gates.find((g) => g.only === 0)!;
    expect(gate).toBeDefined();
    // Weg vom Tor bis hinter das Ende des Zeigers (Meter, mit einer Kartlänge), langsamstes sinnvolles Tempo 16 m/s.
    const end = hand.first + hand.count;
    const dist = (end - Math.max(gate.first, t.branches[1].first)) * t.step + 3;
    let open = 0;
    for (let T = 0; T < 4 * QUARTER; T += 5) {
      if (planActive(gate.plan, T)) continue;
      open++;
      for (let d = 0; d <= dist; d += 4) expect(handBridges(clock, T + (d / 16) * 60), `Tor offen bei ${T}, ${d} m`).toBe(true);
    }
    // offen ist es in jeder halben Stunde einige Sekunden lang
    console.log(`Tor der Zeigerbrücke: offen ${((open * 5) / 60 / 4).toFixed(1)} s je Viertelstunde (im Mittel), Weg bis zum Zeigerende ${dist.toFixed(0)} m`);
    expect(open * 5).toBeGreaterThan(2 * 4 * 60);
  });

  it('Zeigerbrücke: Das Tor sperrt nur die Einfahrt – wer in der Mündung steckt, fährt weiter, und niemand sitzt fest', () => {
    // Ein Mensch steuert vor der Gabelung auf die Zeigerbrücke; ist das Tor zu, bevor er drin ist, bleibt er auf der
    // Hauptstrecke. Gemessen: wie lange er höchstens auf der Stelle steht (in 1,5 m Umkreis) und wohin er kommt – über den
    // ganzen Zeiger („drüber“), abgeworfen („Sturz“: zu langsam, der Zeiger schwenkt schon) oder auf der Hauptstrecke weiter.
    // Angefahren wird die Gabelung vom Öffnen des Tors bis kurz nach dem Schließen, voll und mit wenig Tempo. (Die Mündung
    // ist lang: Schöbe das Tor beim Zugehen zurück, drückte die durchlaufende Bande der Hauptstrecke ein Kart, das tief in
    // ihr steckt, gegen den Keil der Abzweigung – es säße fest, bis das Tor wieder aufgeht.)
    const tr = setTrack(UHR);
    const gate = tr.gates.find((g) => g.only === 0)!;
    expect(gate.entryOnly).toBe(true);
    const k = tr.branchOf[gate.first];
    const b = tr.branches[k];
    const P = gate.plan.period;
    const close = gate.plan.spans[0];
    // offen ist es vom Ende des Sperrens (spans[1]) bis zum nächsten Schließen
    const openFor = P + close - gate.plan.spans[1];
    const fork = tr.twin[gate.first];
    // „drüber“: hinter dem Ende des Zeigers
    const far = hand.first + hand.count + 4;
    const near = (s: KartState, from: number): number => {
      let best = from;
      let bd = Infinity;
      for (let q = Math.max(0, from - 5); q < Math.min(b.count, from + 30); q++) {
        const d = Math.hypot(tr.px[b.first + q] - s.x, tr.pz[b.first + q] - s.z);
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
      for (let q = 0; q < 12; q++) m0 = tr.prev[m0];
      const v0 = v > 0 ? v : 26;
      const t0 = P * 10 + close - lead - Math.round(((12 * tr.step) / v0) * 60);
      placeAt(s, m0, 0, v0, t0);
      let j = 0;
      let ax = s.x;
      let az = s.z;
      let still = t0;
      let stuck = 0;
      let main = false;
      let at = NaN;
      let gone = 0;
      for (let tick = t0; tick < t0 + 20 * 60; tick++) {
        if (Number.isNaN(at) && (s.seg === fork || tr.branchOf[s.seg] === k)) at = tick - P * 10 - close;
        // Ist das Tor zu und er auf der Hauptstrecke, gibt er auf und fährt dort weiter.
        if (!main && !Number.isNaN(at) && tr.branchOf[s.seg] < 0 && gateShut(tr, gate.first, tick, 0)) main = true;
        let to: number;
        if (!main) {
          j = near(s, j);
          to = b.first + Math.min(b.count - 1, j + 8);
        } else {
          to = tr.branchOf[s.seg] >= 0 && tr.twin[s.seg] >= 0 ? tr.twin[s.seg] : s.seg;
          for (let q = 0; q < 10; q++) to = tr.next[to];
          gone++;
        }
        let err = Math.atan2(tr.px[to] - s.x, tr.pz[to] - s.z) - s.heading;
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
        if (!main && s.seg >= far && tr.branchOf[s.seg] === k) return { at, out: 'drüber', stuck };
        if (main && gone > 240) return { at, out: 'Haupt', stuck };
      }
      return { at, out: main ? 'Haupt' : 'Sturz', stuck };
    };
    const lines: string[] = [];
    let worst = 0;
    let over = 0;
    for (const v of [0, 12, 6]) {
      const row: string[] = [];
      // vom Öffnen des Tors (openFor Ticks vor dem Schließen) bis kurz danach
      for (let lead = openFor; lead >= -15; lead -= 5) {
        const r = drive(v, lead);
        row.push(`${r.at}:${r.out}${r.stuck > 15 ? ` ${(r.stuck / 60).toFixed(2)} s` : ''}`);
        worst = Math.max(worst, r.stuck);
        if (r.out === 'drüber') over++;
        expect(r.stuck, `${v || 'Vollgas'} m/s, an der Gabelung ${r.at} Ticks vor dem Schließen`).toBeLessThan(30);
        // Wer erst bei geschlossenem Tor an der Gabelung ist, kommt nicht hinein.
        if (r.at >= 0) expect(r.out, `${v || 'Vollgas'} m/s, an der Gabelung ${r.at} Ticks nach dem Schließen`).toBe('Haupt');
        // Voll: Wer bei offenem Tor bis eine Sekunde vor dem Schließen an der Gabelung ist, kommt über den ganzen Zeiger,
        // bevor er schwenkt.
        if (v === 0 && r.at >= -openFor && r.at < -60) expect(r.out, `voll, an der Gabelung ${r.at} Ticks vor dem Schließen`).toBe('drüber');
      }
      lines.push(`${v || 'Vollgas'}${v ? ' m/s' : ''}: ${row.join(' ')}`);
    }
    expect(over).toBeGreaterThan(0);
    console.log(`Zeigerbrücke, Mündung (an der Gabelung, Ticks relativ zum Schließen : Ausgang): längstes Stehen ${(worst / 60).toFixed(2)} s\n  ${lines.join('\n  ')}`);
  });

  it('Zeigerbrücke: spart ohne Streckenmechanik 1,5–4 s gegenüber der Galerie', () => {
    setTrack(UHR);
    const plain = withoutMechanics(() => lap(AI_HARD, 0, 0));
    const cut = withoutMechanics(() => lap(AI_HARD, 0, 2));
    console.log(`Zeigerbrücke ohne Mechanik: ${plain.time.toFixed(2)} s über die Galerie, ${cut.time.toFixed(2)} s über den Zeiger`);
    expect(plain.time - cut.time).toBeGreaterThan(1.5);
    expect(plain.time - cut.time).toBeLessThan(4);
  });

  it('Uhrfedern: die Inselkette ist für jede Stärke planbar; alle Stufen federn ohne Sturz (Kette und Federhaus)', () => {
    setTrack(UHR);
    const first = t.trampolines.findIndex((p) => p.island);
    for (const sf of [0.8, 0.86, 0.9, 0.95, 1]) {
      const p = trampPlan(t, first, sf);
      expect(p.plain, `Tempo-Faktor ${sf}`).toBeGreaterThan(0);
    }
    const lines: string[] = [];
    for (const level of [AI_VERY_EASY, AI_EASY, AI_MEDIUM, AI_HARD, AI_PRO]) {
      let falls = 0;
      let hops = 0;
      let perfect = 0;
      for (const slot of [0, 1, 2, 3]) {
        // Platz 0 und 1 durchs Federhaus, 2 und 3 über die Unruh
        const r = lap(level, slot, slot < 2 ? 1 : 0, 1);
        expect(r.time, `${AI_LEVEL_NAMES[level]}, Platz ${slot}`).toBeLessThan(Infinity);
        falls += r.falls;
        hops += r.hops;
        perfect += r.perfect;
      }
      lines.push(`${AI_LEVEL_NAMES[level]}: Stürze ${falls}, Federn ${hops}, davon perfekt ${perfect}`);
      expect(falls, AI_LEVEL_NAMES[level]).toBe(0);
      // drei Inseln je Fahrer, im Federhaus noch einmal bis zu drei
      expect(hops, AI_LEVEL_NAMES[level]).toBeGreaterThanOrEqual(4 * 3 + 2);
    }
    console.log(`Uhrfedern (je vier Fahrer, eine Runde):\n  ${lines.join('\n  ')}`);
  });

  it('Uhrfedern im Federhaus: Timing lohnt sich', () => {
    setTrack(UHR);
    const br = t.branches[0];
    /** Zeit von der Gabelung bis zur Einmündung des Federhauses. */
    const through = (timing: boolean): { time: number; perfect: number } => {
      let enter = -1;
      let perfect = 0;
      let time = Infinity;
      const s = gridState(0);
      const brain = newBrain(0, AI_PRO);
      brain.route = 1;
      brain.routeLock = true;
      for (let tick = 1; tick < 100 * 60; tick++) {
        let cmd = botCmd(s, brain, [], true, { tick, time: tick, place: 1, smoke: false });
        if (!timing && t.branchOf[s.seg] === 0) cmd = { ...cmd, buttons: cmd.buttons & ~BTN_DRIFT };
        stepKart(s, cmd, { canDrive: true, speedFactor: brain.skill, time: tick });
        if (springEvent(s) & SPRING_PERFECT && t.branchOf[s.seg] === 0) perfect++;
        if (enter < 0 && t.branchOf[s.seg] === 0) enter = tick;
        if (enter > 0 && t.branchOf[s.seg] < 0 && progDelta(t, br.to, s.seg) >= 0 && progDelta(t, br.to, s.seg) < 40) {
          time = (tick - enter) / 60;
          break;
        }
      }
      return { time, perfect };
    };
    const timed = through(true);
    const plain = through(false);
    console.log(`Federhaus: mit Timing ${timed.time.toFixed(2)} s (${timed.perfect}× perfekt), ohne ${plain.time.toFixed(2)} s`);
    expect(timed.perfect).toBeGreaterThanOrEqual(2);
    expect(plain.perfect).toBe(0);
    expect(plain.time - timed.time).toBeGreaterThan(0.2);
  });

  it('Federwand in der Glockenstube: wirft von der Bande zurück und hoch statt zu bremsen', () => {
    setTrack(UHR);
    const w = t.trampolines.find((p) => p.wall !== 0)!;
    const seg = w.seg + (w.count >> 1);
    const side = w.wall;
    const s = gridState(0);
    // 18 m/s, schräg (30°) zur Bande hin, kurz vor ihr
    placeAt(s, seg, side * (t.wh[seg] - 2.5), 18, 1000, -side * 0.52);
    let wall = 0;
    let sprung = -1;
    let lateral = 0;
    let rise = 0;
    for (let n = 1; n <= 60 && sprung < 0; n++) {
      const ev = stepKart(s, { steer: 0, buttons: 1 }, { canDrive: true, speedFactor: 1, time: 1000 + n });
      if (ev & EV_WALL) wall++;
      if (springEvent(s) & SPRING_WALL) {
        sprung = n;
        // quer zur Strecke: jetzt von der Bande weg – und nach oben
        lateral = s.vx * rightX(t, s.seg) + s.vz * rightZ(t, s.seg);
        rise = s.vy;
      }
    }
    console.log(`Federwand: gefedert nach ${sprung} Schritten (vorher ${wall}× Bande), quer ${lateral.toFixed(1)} m/s, hoch ${rise.toFixed(1)} m/s, Tempo ${Math.hypot(s.vx, s.vz).toFixed(1)} m/s`);
    expect(sprung).toBeGreaterThan(0);
    expect(wall).toBe(0);
    expect(lateral * side).toBeLessThan(-3);
    expect(rise).toBeGreaterThan(2);
    expect(Math.hypot(s.vx, s.vz)).toBeGreaterThan(14);
  });

  it('Optik: Uhrfedern mit eigener Spirale unter den Inseln, Turmuhr und Kulisse bauen sich auf jeder Detailstufe', async () => {
    setTrack(UHR);
    const { buildTrampolines } = await import('../../src/render/mechanics/trampolines');
    const { buildUhrturm } = await import('../../src/render/mechanics/uhrturm');
    const { buildUhrturmLife } = await import('../../src/render/life/uhrturm');
    const fx = { puff: () => {}, spark: () => {} } as never;
    for (const detail of [true, false]) {
      const view = buildTrampolines(TRACK, detail, null);
      expect(view.group.children.length).toBe(t.trampolines.length);
      let spirals = 0;
      view.group.traverse((o) => {
        if (o.name === 'Uhrfeder') spirals++;
      });
      expect(spirals).toBe(3);
      view.dispose();
      const world = { track: TRACK, detail: detail ? 2 : 0, groundY: () => 0, clearance: () => 50 } as never;
      const mech = buildUhrturm(TRACK, detail, world);
      // Viertel nach zwölf: der Minutenzeiger liegt waagrecht
      mech.update(0, 0, 1 / 60, new THREE.Vector3(0, 40, -150), fx);
      mech.update(QUARTER * 3 + 30, 46, 1 / 60, new THREE.Vector3(GLOCKE.x, 50, GLOCKE.z), fx);
      mech.dispose();
      const life = buildUhrturmLife(world);
      life.update(1, 1 / 60, new THREE.Vector3(), fx);
      expect(life.group.children.length).toBeGreaterThanOrEqual(3);
      life.dispose();
    }
  });
});
