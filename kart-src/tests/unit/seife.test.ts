// Seifenwerk (Strecke mit Seifenblasen): Blasen tragen (game/blasen.ts, sim.ts stepBlase, hostGame.ts blasenStoss),
// Schaumberge (mechanics.ts PULSE_FOAM), Seifenbahn (Untergrund soap), Abfluss-Strudel (Bänder und offene Innenkante)
// und Schwamm-Trampoline (gemeinsame Trampolin-Mechanik, eigene Optik).
//
// Geprüft wird:
//   – Aufbau: Platz in der Liste, Länge, zwei Blasenbahnen über Lücken, Schaumberge mit immer einer freien Spur,
//     Seifenbahn als eigener Untergrund, drei verschieden genutzte Schwamm-Stellen;
//   – Blase: fängt jedes Kart auf dem Düsenfeld ein, trägt es ohne Sturz hinüber, Lenken verschiebt sie (nie über den
//     Rand), Pusteringe blasen sie schneller voran (früher und schneller gelandet), getroffen platzt sie (über dem Becken: Sturz), deterministisch, im Snapshot;
//   – Host: zwei Blasen weichen sich aus, ein Kart ohne Blase bringt eine fertige Blase zum Platzen (eine frische nicht);
//   – Schaum bremst nur, solange er steht; die Seifenbahn ist bergab schneller als Beton;
//   – Strudel: wer innen liegen bleibt, wird in den Abfluss gezogen;
//   – Schwämme: die Kette ist für jede Stärke planbar, keine KI-Stufe stürzt, Timing am Schwamm der Schaumgasse lohnt;
//   – Optik (in Node gebaut): Schwamm-Optik an allen Trampolinen, die Blase ums Kart wächst und zerplatzt, Schaumberge quellen
//     im Takt;
//   – Werksgelände: Boden je Rasterfeld (Kachelhöfe im Schachbrett, Pflaster, Lavendel vor dem Zaun, Bad in der Tiefe);
//     die Kulisse steht nirgends auf der Fahrbahn und bleibt auf jeder Detailstufe in ihrem Rahmen (Zeichenaufrufe, Dreiecke),
//     aus den Schornsteinen steigen Blasen.

import * as THREE from 'three';
import { afterAll, describe, expect, it } from 'vitest';
import { AI_LEVEL_NAMES, AI_EASY, AI_HARD, AI_MEDIUM, AI_PRO, AI_VERY_EASY, botCmd, botSpeed, newBrain, trampPlan } from '../../src/game/ai';
import { BLASE_GRACE, BLASE_MARGIN, BLASE_RING_HALF, BLASE_RING_PUSH, blaseField, blaseMeters, blaseRings } from '../../src/game/blasen';
import { HostGame } from '../../src/game/hostGame';
import { FOAM_DRAG, PULSE_FOAM, SPRING_PERFECT, pulseActive } from '../../src/game/mechanics';
import { RACE_RUNNING } from '../../src/net/protocol';
import {
  BTN_DRIFT,
  BTN_GAS,
  BTN_ITEM,
  EV_FALL,
  ITEM_BOOST,
  ITEM_NONE,
  FLAG_AIR,
  NEUTRAL,
  gridState,
  newState,
  springEvent,
  stepKart,
  type Cmd,
  type KartState,
  type StepEnv,
} from '../../src/game/sim';
import { EDGE_GAP, EDGE_OPEN_L, TRACK, buildTrack, proj, projectOnTrack, rightX, rightZ, setTrack, trackHeading, useTrack, type Track } from '../../src/game/track';
import { SURFACES } from '../../src/game/surface';
import { RELEASED_TRACKS, TRACK_DEFS } from '../../src/game/tracks';
import { SEIFE } from '../../src/game/tracks/seife';

const TI = TRACK_DEFS.findIndex((d) => d.id === 'seife');

afterAll(() => setTrack(0));

const GAS: Cmd = { steer: 0, buttons: BTN_GAS };

function env(time = 0): StepEnv {
  return { canDrive: true, speedFactor: 1, time };
}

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
  s.vy = 0;
  s.flags = 0;
}

/** Abschnitt d Meter vor (d < 0: hinter) seg auf demselben Weg. */
function back(seg: number, d: number): number {
  let g = seg;
  for (let i = 0; i < Math.abs(d) / TRACK.step; i++) g = d < 0 ? TRACK.next[g] : TRACK.prev[g];
  return g;
}

interface Flug {
  caught: boolean;
  falls: number;
  /** Durchflogene Ringe, Tempo und Tick bei der Landung; größter Abstand von der Mitte in der Blase und größte Verschiebung darin. */
  rings: number;
  vLand: number;
  tLand: number;
  maxLat: number;
  drift: number;
  /** Bei der Landung: Meter hinter dem Ziel der Blase (auf ihrem Weg); am Ende: am Boden? Tempo? */
  past: number;
  grounded: boolean;
  vEnd: number;
  state: KartState;
}

/**
 * Fährt mit Tempo 20 auf das Düsenfeld der Blase k zu (lat 0) und dann mit cmd – bis eine Sekunde nach der Landung
 * (höchstens ticks Schritte; danach käme auf der Hauptstrecke schon die Schwamm-Kette).
 */
function flug(k: number, cmd: (tick: number, s: KartState) => Cmd, ticks = 420, onTick?: (tick: number, s: KartState) => void): Flug {
  const t = TRACK;
  const b = t.blasen[k];
  const s = gridState(0);
  placeAt(s, back(b.seg, 18), 0, 20);
  const r: Flug = { caught: false, falls: 0, rings: 0, vLand: 0, tLand: -1, maxLat: 0, drift: 0, past: -Infinity, grounded: false, vEnd: 0, state: s };
  let lat0 = NaN;
  let landed = -1;
  for (let tick = 0; tick < ticks && (landed < 0 || tick < landed + 60); tick++) {
    const wasIn = s.blase > 0;
    const k0 = s.blaseK;
    // Bis zum Düsenfeld fährt das Kart in der Mitte; ab da gilt cmd.
    if (stepKart(s, r.caught ? cmd(tick, s) : steerTo(s, 0), env(tick)) & EV_FALL) r.falls++;
    onTick?.(tick, s);
    if (s.blase > 0) {
      r.caught = true;
      projectOnTrack(t, s.x, s.z, s.seg);
      if (Number.isNaN(lat0)) lat0 = proj.lat;
      r.maxLat = Math.max(r.maxLat, Math.abs(proj.lat));
      r.drift = Math.max(r.drift, Math.abs(proj.lat - lat0));
    } else if (wasIn) {
      r.rings = blaseRings(k0);
      r.vLand = Math.hypot(s.vx, s.vz);
      r.tLand = tick;
      landed = tick;
      projectOnTrack(t, s.x, s.z, s.seg);
      r.past = blaseMeters(t, b, proj.seg, proj.along) - b.meters;
    }
  }
  r.grounded = (s.flags & FLAG_AIR) === 0;
  r.vEnd = Math.hypot(s.vx, s.vz);
  return r;
}

/** Lenkt auf die Querlage want (Blase oder Boden). */
function steerTo(s: KartState, want: number): Cmd {
  projectOnTrack(TRACK, s.x, s.z, s.seg);
  return { steer: Math.round(Math.max(-1, Math.min(1, (want - proj.lat) * 0.9)) * 127), buttons: BTN_GAS };
}

describe('Seifenwerk: Aufbau', () => {
  it('steht vor der Magnetfabrik, ist freigegeben und gut anderthalb Kilometer lang', () => {
    const i = TRACK_DEFS.indexOf(SEIFE);
    expect(i).toBe(TI);
    // (Dahinter können weitere freigegebene Strecken folgen – zurzeit der Uhrturm.)
    expect(TRACK_DEFS.findIndex((d) => d.id === 'magnet')).toBeGreaterThan(i);
    expect(i).toBeLessThan(RELEASED_TRACKS);
    const t = setTrack(TI);
    expect(t.length).toBeGreaterThan(1400);
    expect(t.length).toBeLessThan(1550);
    expect(t.branches.length).toBe(2);
    // Genau eine echte Abkürzung (mit Risiko): der Blasensteg.
    expect(SEIFE.branches!.filter((b) => b.shortcut).map((b) => b.shortcut)).toEqual(['risk']);
  });

  it('zwei Blasenbahnen, jede über eine Lücke: Düsenfeld auf fester Fahrbahn, Landung hinter der Lücke', () => {
    const t = setTrack(TI);
    expect(t.blasen.length).toBe(2);
    for (const b of t.blasen) {
      // Das Düsenfeld liegt auf Fahrbahn, dahinter kommt eine Lücke, das Ziel liegt wieder auf fester Fahrbahn.
      for (let i = 0, g = b.seg; i < b.count; i++, g = t.next[g]) expect(t.edge[g] & EDGE_GAP).toBe(0);
      let gaps = 0;
      let g = b.seg;
      for (let m = 0; m < b.meters; m += t.step, g = t.next[g]) if (t.edge[g] & EDGE_GAP) gaps++;
      expect(gaps * t.step).toBeGreaterThan(15);
      expect(t.edge[g] & EDGE_GAP).toBe(0);
      // Steigt (Hauptstrecke: hinauf auf die Galerie) oder wölbt sich wenigstens über den Strudel.
      expect(b.y1 - b.y0 + b.up).toBeGreaterThan(2.5);
      expect(b.rings.length).toBeGreaterThanOrEqual(1);
    }
    // Der Blasenaufzug auf der Hauptstrecke hebt zehn Meter.
    expect(t.blasen[0].y1 - t.blasen[0].y0).toBeGreaterThan(8);
    // Das Düsenfeld deckt die ganze Breite ab – niemand fährt daran vorbei.
    const b = t.blasen[0];
    for (const lat of [-5.5, -3, 0, 3, 5.5]) expect(blaseField(t, b.seg + 2, lat)).toBe(0);
  });

  it('Schaumgasse: drei Reihen Schaumberge – in jeder ist zu jeder Zeit eine Spur frei', () => {
    const t = setTrack(TI);
    const foams = t.pulses.filter((p) => p.kind === PULSE_FOAM);
    expect(foams.length).toBe(9);
    const rows = new Map<number, typeof foams>();
    for (const p of foams) rows.set(p.seg, [...(rows.get(p.seg) ?? []), p]);
    expect(rows.size).toBe(3);
    for (const row of rows.values()) {
      expect(row.length).toBe(3);
      for (let time = 0; time < row[0].period; time++) {
        const free = row.filter((p) => !pulseActive(p, time)).length;
        expect(free, `Zeit ${time}`).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it('Seifenbahn ist ein eigener Untergrund; der Strudel hat eine offene Innenkante; drei Schwamm-Stellen, jede anders', () => {
    const t = setTrack(TI);
    const SOAP = SURFACES.findIndex((x) => x.id === 'soap');
    let soap = 0;
    for (let i = 0; i < t.n; i++) if (t.surf[i] === SOAP) soap++;
    expect(soap * t.step).toBeGreaterThan(200);
    let open = 0;
    for (let i = 0; i < t.n; i++) if (t.edge[i] & EDGE_OPEN_L) open++;
    expect(open * t.step).toBeGreaterThan(100);
    const tr = t.trampolines;
    expect(tr.every((k) => k.skin === 'schwamm')).toBe(true);
    // Auf der Fahrbahn (Hüpfer), an der Bande, als Inseln über einer Lücke.
    expect(tr.filter((k) => !k.island && k.wall === 0).length).toBeGreaterThanOrEqual(1);
    expect(tr.filter((k) => k.wall !== 0).length).toBeGreaterThanOrEqual(1);
    expect(tr.filter((k) => k.island).length).toBeGreaterThanOrEqual(3);
  });
});

describe('Seifenwerk: Blasen', () => {
  it('fängt ein Kart auf dem Düsenfeld ein und trägt es ohne Sturz hinüber – auch ohne Lenken und ohne Gas', () => {
    setTrack(TI);
    for (const k of [0, 1]) {
      for (const cmd of [GAS, NEUTRAL]) {
        const r = flug(k, () => cmd);
        expect(r.caught, `Blase ${k}`).toBe(true);
        expect(r.falls, `Blase ${k}`).toBe(0);
        expect(r.grounded).toBe(true);
        expect(r.past).toBeGreaterThanOrEqual(0);
        expect(r.past).toBeLessThan(1);
        if (cmd === GAS) expect(r.vEnd).toBeGreaterThan(15);
        // Ohne Lenken bleibt sie in ihrer Spur (hier: in der Mitte) – und verfehlt die Pusteringe.
        expect(r.drift).toBeLessThan(0.05);
        expect(r.maxLat).toBeLessThan(1.5);
        expect(r.rings).toBe(0);
        expect(r.vLand).toBeCloseTo(TRACK.blasen[k].speed, 0);
      }
    }
  });

  it('Lenken verschiebt die Blase – nie über den Rand hinaus', () => {
    const t = setTrack(TI);
    for (const dir of [-1, 1]) {
      const r = flug(0, () => ({ steer: 127 * dir, buttons: BTN_GAS }));
      expect(r.falls).toBe(0);
      expect(r.drift).toBeGreaterThan(3);
      expect(r.maxLat).toBeLessThanOrEqual(Math.max(...Array.from(t.rh)) - BLASE_MARGIN + 1e-6);
    }
  });

  it('durch die Pusteringe gelenkt: Die Blase wird schneller – früher gelandet, mit mehr Tempo', () => {
    const t = setTrack(TI);
    for (const k of [0, 1]) {
      const b = t.blasen[k];
      const r = flug(k, (_, s) => {
        if (s.blase === 0) return steerTo(s, 0);
        projectOnTrack(t, s.x, s.z, s.seg);
        const m = blaseMeters(t, b, proj.seg, proj.along);
        // (Wie die KI: nur so weit hinüber, dass die Blase sicher im Ring ist.)
        const next = b.rings.find((q) => q.m > m - 1);
        const inner = BLASE_RING_HALF - 0.6;
        return steerTo(s, next ? Math.max(next.lat - inner, Math.min(next.lat + inner, proj.lat)) : 0);
      });
      expect(r.falls).toBe(0);
      expect(r.rings, `Blase ${k}`).toBe(b.rings.length);
      const plain = flug(k, () => GAS);
      expect(r.vLand).toBeCloseTo(b.speed * (1 + BLASE_RING_PUSH * b.rings.length), 0);
      expect(r.tLand).toBeLessThan(plain.tLand);
    }
  });

  it('in der Blase gehen keine Items – wer die Taste hält, löst bei der Landung aus', () => {
    setTrack(TI);
    let inBubble = 0;
    let usedInBubble = false;
    let usedAt = -1;
    const r = flug(
      0,
      () => ({ steer: 0, buttons: BTN_GAS | BTN_ITEM }),
      420,
      (tick, s) => {
        if (tick === 0) s.item = ITEM_BOOST;
        if (s.blase > 0) {
          inBubble++;
          if (s.item !== ITEM_BOOST) usedInBubble = true;
        } else if (inBubble > 0 && usedAt < 0 && s.item === ITEM_NONE) usedAt = tick;
      },
    );
    expect(inBubble).toBeGreaterThan(100);
    expect(usedInBubble).toBe(false);
    expect(usedAt).toBe(r.tLand + 1);
  });

  it('getroffen platzt sie – über dem Becken fällt das Kart hinein und wird neu aufgesetzt', () => {
    const t = setTrack(TI);
    const b = t.blasen[0];
    let popped = false;
    const r = flug(
      0,
      () => GAS,
      420,
      (_, s) => {
        if (popped || s.blase === 0) return;
        projectOnTrack(t, s.x, s.z, s.seg);
        if (blaseMeters(t, b, proj.seg, proj.along) > b.meters * 0.5) {
          s.spin = 40;
          popped = true;
        }
      },
    );
    expect(popped).toBe(true);
    expect(r.falls).toBe(1);
  });

  it('ist deterministisch – und der Snapshot trägt Blase und Ringe', async () => {
    setTrack(TI);
    const cmd = (tick: number): Cmd => ({ steer: Math.round(Math.sin(tick / 17) * 127), buttons: BTN_GAS | (tick % 50 < 3 ? BTN_DRIFT : 0) });
    const a = flug(0, cmd);
    const b = flug(0, cmd);
    expect(JSON.stringify(a.state)).toBe(JSON.stringify(b.state));
    const { decodeSnapshot, encodeSnapshot, PROTOCOL_VERSION } = await import('../../src/net/protocol');
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(35);
    const s = newState();
    s.blase = 201;
    s.blaseK = 1 | (3 << 4);
    const buf = encodeSnapshot({ tick: 1, raceId: 1, phase: 1, goTick: 0, laps: 3, boxes: 0, track: 0, karts: [{ slot: 0, bot: false, ptick: 1, ack: 0, state: s, lap: 1, place: 1, finished: false, finishTicks: 0 }], things: [] });
    const d = decodeSnapshot(new DataView(buf))!.karts[0].state;
    expect([d.blase, d.blaseK]).toEqual([201, 1 | (3 << 4)]);
  });
});

describe('Seifenwerk: Blasen im Rennen (Host)', () => {
  /** Ein Rennen auf dem Seifenwerk mit vier Karts; Platz 0 und 1 stehen nebeneinander auf dem Düsenfeld. */
  function host(): { host: HostGame; a: KartState; b: KartState; collide: () => void } {
    setTrack(TI);
    const h = new HostGame(0);
    h.setRoster([0], true);
    h.newRace();
    while (h.phase !== RACE_RUNNING) h.step(NEUTRAL);
    const a = h.authoritative(0)!;
    const b = h.authoritative(1)!;
    const seg = TRACK.blasen[0].seg + 2;
    placeAt(a, seg, -1.2, 20);
    placeAt(b, seg, 1.2, 20);
    return { host: h, a, b, collide: () => (h as unknown as { collideKarts(): void }).collideKarts() };
  }

  it('zwei Blasen weichen sich sanft aus und platzen nicht', () => {
    const { a, b, collide } = host();
    a.blase = 60;
    b.blase = 60;
    const d0 = Math.hypot(a.x - b.x, a.z - b.z);
    collide();
    expect(a.blase).toBe(60);
    expect(b.blase).toBe(60);
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(d0 + 0.5);
  });

  it('ein Kart ohne Blase bringt eine fertige Blase zum Platzen – eine frische (gerade eingefangen) nicht', () => {
    const fresh = host();
    fresh.a.blase = BLASE_GRACE;
    fresh.collide();
    expect(fresh.a.blase).toBe(BLASE_GRACE);
    const old = host();
    old.a.blase = BLASE_GRACE + 1;
    old.a.blaseK = 0;
    old.collide();
    expect(old.a.blase).toBe(0);
    expect(old.a.flags & FLAG_AIR).not.toBe(0);
  });
});

describe('Seifenwerk: Schaum, Seifenbahn, Strudel', () => {
  it('ein Schaumberg bremst nur, solange er steht – und er ist kein Treffer', () => {
    const t = setTrack(TI);
    const p = t.pulses.find((q) => q.kind === PULSE_FOAM)!;
    const run = (time: number): { v: number; spin: number } => {
      const s = gridState(0);
      placeAt(s, back(p.seg, 3), p.lat, 20);
      for (let i = 0; i < 20; i++) stepKart(s, GAS, env(time));
      return { v: Math.hypot(s.vx, s.vz), spin: s.spin };
    };
    // Steht (Anfang des Zyklus) bzw. ist zusammengefallen (kurz vor dem nächsten Quellen).
    let on = 0;
    while (!pulseActive(p, on)) on++;
    let off = 0;
    while (pulseActive(p, off)) off++;
    const inFoam = run(on);
    const free = run(off);
    expect(inFoam.spin).toBe(0);
    expect(inFoam.v).toBeLessThan(free.v * 0.75);
    expect(FOAM_DRAG).toBeLessThan(1);
  });

  it('Seifenbahn: bergab schneller als Beton – und in der Kurve rutscht das Kart', () => {
    // Prüfrutsche: 450 m gerade mit gut 5 % Gefälle (wie die Seifenbahn), dann flach zurück.
    const rutsche = (surface: 'soap' | 'concrete'): Track =>
      buildTrack({
        id: 'seife-pruef',
        name: 'Prüfrutsche',
        theme: 'seife',
        blurb: '',
        grade: 1,
        points: [
          [0, 0, 12],
          [0, 150, 4],
          [0, 300, -4],
          [0, 450, -12],
          [45, 500, -12],
          [90, 450, -12],
          [90, 0, -12],
          [45, -50, -12],
        ],
        roadHalf: 6.5,
        shoulder: 3,
        startAt: 0,
        laps: 1,
        surface,
        pads: [],
        boxRows: [],
      });
    const run = (surface: 'soap' | 'concrete', steer: number): { v: number; turn: number } => {
      useTrack(rutsche(surface));
      const s = gridState(0);
      placeAt(s, Math.round(30 / TRACK.step), 0, 20);
      let turn = 0;
      for (let i = 0; i < 300; i++) {
        stepKart(s, { steer: i < 60 ? steer : 0, buttons: BTN_GAS }, env(i));
        // Schräglauf: Auf Seife dreht die Nase, das Kart rutscht weiter geradeaus.
        if (i === 59) turn = Math.abs(s.heading - Math.atan2(s.vx, s.vz));
      }
      return { v: Math.hypot(s.vx, s.vz), turn };
    };
    const soap = run('soap', 0);
    const concrete = run('concrete', 0);
    expect(soap.v).toBeGreaterThan(concrete.v * 1.08);
    expect(run('soap', 127).turn).toBeGreaterThan(run('concrete', 127).turn * 1.5);
  });

  it('Abfluss-Strudel: wer innen stehen bleibt, wird in den Abfluss gezogen; außen bleibt man stehen', () => {
    const t = setTrack(TI);
    let seg = 0;
    const w = { x: -263, z: 74 };
    // Der Abschnitt der Wanne, der der Mitte am nächsten liegt, aber noch auf dem Ring – hier: Westseite.
    let best = Infinity;
    for (let i = 0; i < t.n; i++) {
      if ((t.edge[i] & EDGE_OPEN_L) === 0) continue;
      const d = Math.abs(t.px[i] - (w.x - 40)) + Math.abs(t.pz[i] - w.z);
      if (d < best) {
        best = d;
        seg = i;
      }
    }
    const sit = (lat: number): number => {
      const s = gridState(0);
      placeAt(s, seg, lat, 0);
      let falls = 0;
      for (let i = 0; i < 60 * 8; i++) if (stepKart(s, NEUTRAL, env(i)) & EV_FALL) falls++;
      return falls;
    };
    expect(sit(-5)).toBeGreaterThanOrEqual(1);
    expect(sit(7)).toBe(0);
  });
});

describe('Seifenwerk: Schwämme und KI', () => {
  it('die Schwamm-Kette ist für jede Stärke planbar', () => {
    const t = setTrack(TI);
    const first = t.trampolines.findIndex((k) => k.island);
    for (const sf of [0.8, 0.86, 0.9, 0.95, 1]) expect(trampPlan(t, first, sf).plain, `Tempo-Faktor ${sf}`).toBeGreaterThan(0);
  });

  it('Blasenaufzug und Kette: keine KI-Stufe stürzt, der Profi nimmt die Ringe und timt die Schwämme', () => {
    const t = setTrack(TI);
    const b = t.blasen[0];
    const last = t.trampolines.filter((k) => k.island).pop()!;
    const lines: string[] = [];
    for (const level of [AI_VERY_EASY, AI_EASY, AI_MEDIUM, AI_HARD, AI_PRO]) {
      let falls = 0;
      let bounces = 0;
      let perfect = 0;
      let rings = 0;
      for (const slot of [0, 1, 2, 3]) {
        const brain = newBrain(slot, level);
        const s = gridState(slot);
        placeAt(s, back(b.seg, 60), 0, 20);
        let done = false;
        for (let tick = 0; tick < 60 * 14 && !done; tick++) {
          const wasIn = s.blase > 0;
          const k0 = s.blaseK;
          const c = botCmd(s, brain, [], true, { tick, time: tick, place: 1, smoke: false });
          if (stepKart(s, c, { canDrive: true, speedFactor: botSpeed(brain, brain.skill), time: tick }) & EV_FALL) falls++;
          if (wasIn && s.blase === 0) rings += blaseRings(k0);
          const k = springEvent(s);
          if (k !== 0) {
            bounces++;
            if (k & SPRING_PERFECT) perfect++;
          }
          done = s.seg > last.seg + 60 && s.seg < t.n && (s.flags & FLAG_AIR) === 0;
        }
        expect(done, `${AI_LEVEL_NAMES[level]}, Platz ${slot}`).toBe(true);
      }
      lines.push(`${AI_LEVEL_NAMES[level]}: Stürze ${falls}, Ringe ${rings}, Federn ${bounces}, davon perfekt ${perfect}`);
      expect(falls, AI_LEVEL_NAMES[level]).toBe(0);
      if (level === AI_PRO) {
        expect(rings).toBe(4 * b.rings.length);
        expect(perfect).toBeGreaterThanOrEqual(bounces - 1);
      }
    }
    console.log(`Seifenwerk, Blasenaufzug und Schwamm-Kette (je vier Fahrer):\n  ${lines.join('\n  ')}`);
  });

  it('Schwamm in der Schaumgasse: mit Timing fliegt man weiter – über den Schaumberg', () => {
    const t = setTrack(TI);
    const hop = t.trampolines.find((k) => !k.island && k.wall === 0)!;
    const run = (timed: boolean): { far: number; time: number } => {
      const s = gridState(0);
      placeAt(s, back(hop.seg, 30), hop.lat, 22);
      let landed = -1;
      let hopped = false;
      let far = 0;
      let tick = 0;
      for (; tick < 400; tick++) {
        // Kurz vor dem Aufprall frisch drücken (wie die KI: wenige Schritte vorher).
        const c: Cmd = { ...steerTo(s, hop.lat), buttons: BTN_GAS };
        if (timed && !hopped && s.seg >= hop.seg - 1) c.buttons |= BTN_DRIFT;
        stepKart(s, c, env(tick));
        if (springEvent(s) !== 0) hopped = true;
        if (hopped && landed < 0 && (s.flags & FLAG_AIR) === 0 && tick > 5) {
          landed = tick;
          far = (s.seg - hop.seg) * t.step;
        }
        if (s.seg > hop.seg + 120) break;
      }
      return { far, time: tick };
    };
    const plain = run(false);
    const timed = run(true);
    expect(timed.far).toBeGreaterThan(plain.far + 3);
  });
});


describe('Seifenwerk: Optik', () => {
  it('Schwamm-Optik für alle Trampoline; Blase ums Kart wächst und zerplatzt in Tropfen; Schaumberge quellen nur, solange sie stehen', async () => {
    const { buildSeife } = await import('../../src/render/mechanics/seife');
    const { buildTrampolines } = await import('../../src/render/mechanics/trampolines');
    const t = setTrack(TI);
    const world = { groundY: () => 0 } as never;
    for (const detail of [true, false]) {
      // Schwämme: jede Stelle mit der eigenen Optik (Name „Schwamm …“), das Tuch dellt ein wie bei der Standard-Optik
      const tv = buildTrampolines(t, detail, null);
      expect(tv.group.children.length).toBe(t.trampolines.length);
      expect(tv.group.children.every((c) => c.name.startsWith('Schwamm'))).toBe(true);
      tv.dispose();

      const view = buildSeife(t, detail, world);
      const cam = new THREE.Vector3(0, 50, 0);
      const fx = { sparks: 0, puffs: 0, spark() { this.sparks++; }, puff() { this.puffs++; } };
      // Blase: eingefangen (blase > 0) ist sie zu sehen, erst klein, dann voll; geplatzt verschwindet sie mit Tropfen
      const b = t.blasen[0];
      const e = { ...newState(), slot: 2, bot: false, lap: 1, place: 1, finished: false, seg: b.seg, x: t.px[b.seg], y: t.py[b.seg], z: t.pz[b.seg], blase: 1 };
      const kugel = (): THREE.Mesh | undefined => view.group.children.find((c) => c instanceof THREE.Mesh && c.renderOrder === 3) as THREE.Mesh | undefined;
      view.observe!([e as never], 1 / 60, fx as never);
      expect(kugel()!.visible).toBe(true);
      const klein = kugel()!.scale.x;
      view.observe!([{ ...e, blase: BLASE_GRACE + 10 } as never], 1 / 60, fx as never);
      expect(kugel()!.scale.x).toBeGreaterThan(klein);
      expect(fx.sparks).toBe(0);
      view.observe!([{ ...e, blase: 0 } as never], 1 / 60, fx as never);
      expect(kugel()!.visible).toBe(false);
      expect(fx.sparks).toBeGreaterThan(5);
      // Schaumberge: sichtbar genau dann, wenn der Takt sie stehen lässt (mitten in der Standzeit) – sonst höchstens ein
      // kleiner Hügel in der Vorwarnung
      const foams = t.pulses.filter((p) => p.kind === PULSE_FOAM);
      const meshes = view.group.children.filter((c) => c instanceof THREE.Mesh && foams.some((p) => c.position.x === p.x && c.position.z === p.z));
      expect(meshes.length).toBe(foams.length);
      const p = foams[0];
      const tAt = (c: number): number => p.period * 20 + c - (p.phase % p.period);
      const mid = tAt(Math.floor(p.on / 2));
      view.update(mid, mid / 60, 1 / 60, cam, fx as never);
      const m = meshes[0];
      expect(pulseActive(p, mid)).toBe(true);
      expect(m.visible).toBe(true);
      expect(m.scale.y).toBeGreaterThan(0.8);
      const off = tAt(p.on + 20);
      view.update(off, off / 60, 1 / 60, cam, fx as never);
      expect(pulseActive(p, off)).toBe(false);
      expect(!m.visible || m.scale.y < 0.4).toBe(true);
      view.dispose();
    }
  });
});

describe('Seifenwerk: Werksgelände', () => {
  it('Boden: Kachelhöfe im Schachbrett, sonst Pflaster; Lavendel vor dem Zaun; tief und steil gekachelt wie ein Bad', async () => {
    const { HOEFE, ZAUN, seifeBoden } = await import('../../src/render/mechanics/seife');
    const g: [number, number, number][] = [
      [0.1, 0, 0],
      [0, 0.1, 0],
      [0, 0, 0.1],
      [0.1, 0.1, 0],
    ];
    const cell = 7.5;
    const boden = seifeBoden(g, -453, -423, cell);
    const key = (c: number[]): string => c.map((v) => v.toFixed(3)).join(',');
    const mitte = (ix: number, iz: number): [number, number] => [-453 + (ix + 0.5) * cell, -423 + (iz + 0.5) * cell];
    // Beide Dreiecke eines Felds gleich (ihre Mitten liegen im selben Feld), Nachbarfelder im Hof verschieden
    for (const h of HOEFE) {
      const ix = Math.floor(((h.x0 + h.x1) / 2 + 453) / cell);
      const iz = Math.floor(((h.z0 + h.z1) / 2 + 423) / cell);
      const [x, z] = mitte(ix, iz);
      expect(key(boden(x - 2, z - 2, 2, 1))).toBe(key(boden(x + 2, z + 2, 2, 1)));
      const [x2, z2] = mitte(ix + 1, iz);
      expect(key(boden(x, z, 2, 1))).not.toBe(key(boden(x2, z2, 2, 1)));
      expect(g.map(key)).not.toContain(key(boden(x, z, 2, 1)));
    }
    // Pflaster: die beiden Pflasterfarben des Themas im Wechsel (weit weg von Höfen und Zaun)
    const [px, pz] = mitte(Math.floor((60 + 453) / cell), Math.floor((-300 + 423) / cell));
    const [qx, qz] = mitte(Math.floor((60 + 453) / cell) + 1, Math.floor((-300 + 423) / cell));
    expect([key(boden(px, pz, 2, 1)), key(boden(qx, qz, 2, 1))].sort()).toEqual([key(g[1]), key(g[3])].sort());
    // Vor dem Zaun Lavendel (in Reihen), auch am abfallenden Rand des Rasters
    for (const [x, z] of [[ZAUN.x0 - 20, 0], [ZAUN.x1 + 20, 0], [0, ZAUN.z0 - 20], [0, ZAUN.z1 + 20]]) {
      const reihen = [key(boden(x, z, -4, 0.95)), key(boden(x, z + cell, -4, 0.95))];
      expect(reihen).toContain(key(g[0]));
      expect(reihen[0]).not.toBe(reihen[1]);
    }
    // Tief (Seifenbahn, Wanne, Becken) oder steil: Kacheln des Bads, nie Pflaster
    for (const [y, up] of [[-3, 1], [2, 0.5]]) {
      const c = key(boden(px, pz, y, up));
      expect([key(g[1]), key(g[3]), key(g[0])]).not.toContain(c);
    }
  });

  it('Kulisse: nichts auf der Fahrbahn, Zeichenaufrufe und Dreiecke im Rahmen, Blasen steigen aus den Schornsteinen', async () => {
    const { buildSeifeLife } = await import('../../src/render/life/seife');
    const t = setTrack(TI);
    const clearance = (x: number, z: number): number => {
      let best = Infinity;
      for (let k = 0; k < t.total; k += 2) best = Math.min(best, Math.hypot(x - t.px[k], z - t.pz[k]) - t.wh[k]);
      return best;
    };
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (let k = 0; k < t.total; k++) {
      minX = Math.min(minX, t.px[k]);
      maxX = Math.max(maxX, t.px[k]);
      minZ = Math.min(minZ, t.pz[k]);
      maxZ = Math.max(maxZ, t.pz[k]);
    }
    const center = new THREE.Vector3((minX + maxX) / 2, 0, (minZ + maxZ) / 2);
    const fx = { puffs: 0, puff() { this.puffs++; }, spark() {} };
    // Rahmen je Stufe: Zeichenaufrufe (Netze), Dreiecke (Instanzen voll gezählt, Konturen doppelt)
    const rahmen = [
      { calls: 6, tris: 20000 },
      { calls: 8, tris: 37000 },
      { calls: 8, tris: 46000 },
    ];
    for (const detail of [0, 1, 2]) {
      const world = { track: t, detail, groundY: () => 2, clearance, center };
      const life = buildSeifeLife(world as never);
      let calls = 0;
      let tris = 0;
      let nah = Infinity;
      let blasen: THREE.InstancedMesh | null = null;
      life.group.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        const g = m.geometry;
        const n = (g.index ? g.index.count : g.getAttribute('position').count) / 3;
        const inst = (m as THREE.InstancedMesh).isInstancedMesh ? (m as THREE.InstancedMesh).count : 1;
        calls++;
        tris += n * inst;
        if ((m.material as THREE.Material).transparent && !blasen) blasen = m as THREE.InstancedMesh;
        // Feststehende Bauten (das größte Netz mit Kontur): keine Ecke näher als 1 m an einer Fahrbahn
        if (!(m as THREE.InstancedMesh).isInstancedMesh && m.children.some((c) => c.name === 'outline') && n > 1000) {
          const p = g.getAttribute('position');
          for (let i = 0; i < p.count; i += 3) nah = Math.min(nah, clearance(p.getX(i), p.getZ(i)));
        }
      });
      expect(calls).toBeLessThanOrEqual(rahmen[detail].calls);
      expect(tris).toBeLessThanOrEqual(rahmen[detail].tris);
      expect(nah).toBeGreaterThan(1);
      // Blasen: dieselbe Blase steht einen Augenblick später höher (sie steigen)
      expect(blasen).not.toBeNull();
      const b = blasen as unknown as THREE.InstancedMesh;
      const y = (time: number, i: number): number => {
        life.update(time, 1 / 60, new THREE.Vector3(), fx as never);
        const m = new THREE.Matrix4();
        b.getMatrixAt(i, m);
        return new THREE.Vector3().setFromMatrixPosition(m).y;
      };
      expect(y(10.3, 0)).toBeGreaterThan(y(10, 0));
      expect(y(10, 0)).toBeGreaterThan(20);
      expect(fx.puffs).toBeGreaterThan(0);
      life.dispose();
    }
  });
});
