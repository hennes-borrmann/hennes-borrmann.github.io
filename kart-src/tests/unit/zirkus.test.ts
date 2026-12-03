// Zirkuskuppel (Strecke 26) – ein riesiges Zirkuszelt: Hochsteg, Kanone, Hochseil über dem Fangnetz, Orchestergraben.
//
// Geprüft wird, was die Strecke verspricht:
//   – Messlatte: Länge, zwei Gabelungen, die Kanone mit Podest und zwei Netzen, Tücher und Netze in vier Rollen (Inseln im
//     Orchestergraben, Tuch in der Ostmanege, Fangnetze an der Kanone, Fangnetz unter dem Seil) mit eigenen Optiken;
//   – die Kanone: Ziel und Wechsel sind eine reine Funktion der Rennzeit (Umlauf = Summe der Haltezeiten), aus jeder Stellung
//     im Umlauf landet ein Kart sicher – auf dem Podest oder im Netz – und fährt ohne Sturz weiter; der Volltreffer ist
//     schneller, das Netz kostet etwa eine halbe Sekunde, nie mehr als eine;
//   – das Fangnetz unter dem Seil: trägt nur neben dem Seil (wer auf dem Seil fährt, federt nicht), fängt, wer vom Seil
//     fällt, auch noch knapp darunter; es wirft zur Mitte zurück und fängt dabei das Tempo nach außen ab;
//   – die Netze an der Kanone liegen als Inseln in der Lücke, die KI steuert sie aber nicht an (aim: false);
//   – die Inselkette im Orchestergraben trägt ohne Timing bei jeder Stärke der KI (trampPlan);
//   – die Optiken bauen in Node (Tuch und Netz);
//   – Profi und Autopilot passen den Volltreffer ab: Sie fliegen viel öfter aufs Podest als die mittlere KI;
//   – alles deterministisch: zweimal dasselbe Rennen, Tick für Tick derselbe Zustand.

import * as THREE from 'three';
import { afterAll, describe, expect, it } from 'vitest';
import { TRACK_DEFS } from '../../src/game/tracks';
import { AI_MEDIUM, AI_PRO, botCmd, newBrain, trampPlan } from '../../src/game/ai';
import { CANNON_WARN, NET_PULL_MAX, cannonAim, cannonLeft } from '../../src/game/mechanics';
import { BTN_GAS, EV_FALL, FLAG_AIR, copyState, gridState, newState, springEvent, stepKart, type Cmd, type KartState } from '../../src/game/sim';
import { NO_GROUND, TRACK, getTrack, groundAt, netUnder, proj, projectOnTrack, rightX, rightZ, segDelta, setTrack, trackHeading, trampLanding } from '../../src/game/track';
import { GRABEN } from '../../src/game/tracks/zirkus';

const ZIRKUS = TRACK_DEFS.findIndex((d) => d.id === 'zirkus');
const GAS: Cmd = { steer: 0, buttons: BTN_GAS };

afterAll(() => setTrack(0));

/** Kart auf Abschnitt seg, seitlich lat, in Fahrtrichtung, mit Tempo v, dy über der Fahrbahn. */
function placeAt(s: KartState, seg: number, lat: number, v: number, dy = 0): void {
  const t = TRACK;
  s.seg = seg;
  s.x = t.px[seg] + rightX(t, seg) * lat;
  s.z = t.pz[seg] + rightZ(t, seg) * lat;
  s.y = t.py[seg] + dy;
  s.heading = trackHeading(t, seg);
  s.vx = Math.sin(s.heading) * v;
  s.vz = Math.cos(s.heading) * v;
  s.vy = 0;
  s.flags = dy > 0.2 ? FLAG_AIR : 0;
}

/** Querlage (m, rechts positiv) und Quergeschwindigkeit (m/s) des Karts gegenüber der Strecke. */
function lateral(s: KartState): { seg: number; lat: number; vl: number } {
  projectOnTrack(TRACK, s.x, s.z, s.seg);
  return { seg: proj.seg, lat: proj.lat, vl: s.vx * rightX(TRACK, proj.seg) + s.vz * rightZ(TRACK, proj.seg) };
}

describe('Zirkuskuppel', () => {
  setTrack(ZIRKUS);
  const t = getTrack(ZIRKUS);
  const c = t.cannon!;
  const hit = (k: number): boolean => t.trampA[c.aims[k].seg] < 0;
  // Das Fangnetz unter dem Seil (das einzige Trampolin mit Netzhöhe) und das Seil selbst
  const fang = t.trampolines.find((p) => p.net !== null)!;

  it('Messlatte: Länge, zwei Gabelungen, Kanone mit Podest und Netzen, Tücher und Netze in vier Rollen', () => {
    expect(t.length).toBeGreaterThan(1400);
    expect(t.length).toBeLessThan(1500);
    expect(t.branches.length).toBe(2);
    expect(c).toBeTruthy();
    expect(c.aims.length).toBe(4);
    expect(c.aims.filter((_, k) => hit(k)).length).toBe(2);
    // Die beiden Netzschüsse gehen nach links und nach rechts.
    const nets = c.aims.filter((_, k) => !hit(k)).map((a) => Math.sign(a.lat));
    expect(nets.sort()).toEqual([-1, 1]);
    // Vier Rollen mit eigenen Optiken
    const inseln = t.trampolines.filter((p) => p.island && p.aim);
    const kanonennetze = t.trampolines.filter((p) => p.island && !p.aim && p.net === null);
    const tuchOstmanege = t.trampolines.filter((p) => !p.island && p.net === null && t.branchOf[p.seg] === 1);
    expect(inseln.length).toBe(3);
    expect(kanonennetze.length).toBe(2);
    expect(tuchOstmanege.length).toBeGreaterThanOrEqual(1);
    expect(fang).toBeTruthy();
    for (const p of [...inseln, ...tuchOstmanege]) expect(p.skin).toBe('zirkus-tuch');
    for (const p of [...kanonennetze, fang]) expect(p.skin).toBe('zirkus-netz');
    // Die Inseln liegen im Orchestergraben (Abzweigung 0), die Netze an der Kanone in der Lücke hinter der Mündung.
    for (const p of inseln) expect(t.branchOf[p.seg]).toBe(0);
    for (const p of kanonennetze) {
      expect(t.branchOf[p.seg]).toBe(-1);
      expect(segDelta(t, c.seg, p.seg)).toBeGreaterThan(0);
      expect(segDelta(t, p.seg, c.last)).toBeGreaterThan(0);
    }
    // Das Fangnetz hängt unter dem Seil: so lang wie das Seil, mehrere Meter tiefer
    expect(fang.count * t.step).toBeGreaterThan(80);
    const mid = fang.seg + (fang.count >> 1);
    expect(t.py[mid] - fang.net!).toBeGreaterThan(5);
    expect(t.wh[mid]).toBeLessThan(3);
    console.log(
      `Zirkuskuppel: ${t.length.toFixed(0)} m, Lücke im Orchestergraben ${GRABEN.gap} m, Fangnetz ${(fang.count * t.step).toFixed(0)} m lang, ${(t.py[mid] - fang.net!).toFixed(1)} m unter dem Seil`,
    );
  });

  it('Kanone: Ziel und Wechsel sind eine reine Funktion der Rennzeit, die Ansage kommt CANNON_WARN Ticks vorher', () => {
    expect(c.period).toBe(c.aims.reduce((n, a) => n + a.hold, 0));
    let switches = 0;
    for (let time = -600; time < 3 * c.period; time++) {
      expect(cannonAim(c, time)).toBe(cannonAim(c, time + c.period));
      expect(cannonLeft(c, time)).toBeGreaterThanOrEqual(1);
      if (cannonAim(c, time + 1) !== cannonAim(c, time)) {
        switches++;
        expect(cannonLeft(c, time)).toBe(1);
        expect(cannonAim(c, time + 1)).toBe((cannonAim(c, time) + 1) % c.aims.length);
      } else expect(cannonLeft(c, time + 1)).toBe(cannonLeft(c, time) - 1);
    }
    expect(switches).toBe(Math.round((3 * c.period + 600) / c.period) * c.aims.length);
    // Keine Haltezeit ist kürzer als die Ansage; das Podest hält deutlich länger (Zeit, die Lampe zu lesen und anzukommen).
    for (const a of c.aims) expect(a.hold).toBeGreaterThanOrEqual(CANNON_WARN);
    for (let k = 0; k < c.aims.length; k++) if (hit(k)) expect(c.aims[k].hold).toBeGreaterThan(CANNON_WARN + 30);
  });

  it('Kanone: aus jeder Stellung im Umlauf sicher gelandet, ohne Sturz weiter; der Volltreffer ist schneller', () => {
    // Die mittlere KI fährt vom Hochsteg (80 m vor der Mündung) los, zu jeder Rennzeit im Umlauf; gemessen wird bis 70 m
    // hinter dem Ende des Fangnetzes (noch vor der Gabelung am Orchestergraben).
    const start = (c.seg - Math.round(80 / t.step) + t.n) % t.n;
    const end = (fang.seg + fang.count + Math.round(70 / t.step)) % t.n;
    expect(segDelta(t, end, t.branches[0].from)).toBeGreaterThan(0);
    const byAim: number[][] = c.aims.map(() => []);
    for (let off = 0; off < c.period; off += 5) {
      const s = gridState(0);
      placeAt(s, start, 0, 18);
      const brain = newBrain(0, AI_MEDIUM);
      let shotAt = -1;
      let aim = -1;
      let falls = 0;
      for (let tick = 0; tick < 40 * 60; tick++) {
        const time = 3000 + off + tick;
        const ev = stepKart(s, botCmd(s, brain, [], true, { tick, time, place: 1, smoke: false }), { canDrive: true, speedFactor: 1, time });
        if (ev & EV_FALL) falls++;
        if (s.shot === 1) {
          shotAt = tick;
          aim = cannonAim(c, time);
        }
        if (shotAt >= 0 && t.branchOf[s.seg] < 0 && segDelta(t, end, s.seg) >= 0 && segDelta(t, end, s.seg) < 40) {
          byAim[aim].push((tick - shotAt) / 60);
          break;
        }
      }
      expect(shotAt, `Versatz ${off}: kein Schuss`).toBeGreaterThanOrEqual(0);
      expect(falls, `Versatz ${off}, Ziel ${aim}: Sturz`).toBe(0);
    }
    const mean = (a: number[]): number => a.reduce((x, y) => x + y, 0) / a.length;
    const hits = byAim.filter((_, k) => hit(k)).flat();
    const line = byAim.map((a, k) => `${hit(k) ? 'Podest' : c.aims[k].lat < 0 ? 'Netz links' : 'Netz rechts'} ${a.length}× ${mean(a).toFixed(2)} s`).join(', ');
    console.log(`Kanone (mittlere KI, Schuss bis ${(end * t.step).toFixed(0)} m): ${line}`);
    for (let k = 0; k < c.aims.length; k++) {
      expect(byAim[k].length).toBeGreaterThan(0);
      if (hit(k)) continue;
      // Das Netz kostet etwas, aber nicht viel: 0,2 … 1,2 s gegenüber dem Podest.
      expect(mean(byAim[k]) - mean(hits)).toBeGreaterThan(0.2);
      expect(mean(byAim[k]) - mean(hits)).toBeLessThan(1.2);
    }
  });

  it('Fangnetz: trägt nur neben dem Seil, fängt auch knapp darunter; auf dem Seil federt niemand', () => {
    const mid = fang.seg + (fang.count >> 1);
    const net = fang.net!;
    const side = t.wh[mid] + 3;
    // Auf dem Seil: Boden ist das Seil, kein Federn.
    expect(groundAt(t, mid, 0, 0)).toBeCloseTo(t.py[mid], 5);
    expect(trampLanding(t, mid, 0, t.py[mid])).toBe(-1);
    // Daneben: Boden ist das Netz – und dort federt man.
    expect(groundAt(t, mid, 0, side)).toBe(net);
    expect(groundAt(t, mid, 0, -side)).toBe(net);
    expect(trampLanding(t, mid, side, net)).toBeGreaterThanOrEqual(0);
    // Wer schon unter das Seil gesunken ist, fällt noch aufs Netz – aber nicht, wer weit darunter ist.
    expect(netUnder(t, mid, 0, net + 3)).toBe(net);
    expect(netUnder(t, mid, 0, net - 0.5)).toBe(net);
    expect(netUnder(t, mid, 0, net - 3)).toBe(NO_GROUND);
    // Neben dem Netz (weiter als seine halbe Breite) kein Netz
    expect(netUnder(t, mid, fang.lat + fang.halfWidth + 2, net + 3)).toBe(NO_GROUND);
  });

  it('Fangnetz: wer vom Seil fällt, wird gefangen, federt hoch und zur Mitte zurück; das Tempo nach außen ist weg', () => {
    const mid = fang.seg + 12;
    for (const sign of [-1, 1]) {
      for (const v of [8, 16]) {
        const s = gridState(0);
        // Gerade vom Seil gerutscht: 3 m neben der Mitte, auf Höhe des Seils, mit Schwung nach außen
        placeAt(s, mid, sign * (t.wh[mid] + 0.6), v, 0.3);
        const r = rightX(t, mid);
        const q = rightZ(t, mid);
        s.vx += r * sign * 4;
        s.vz += q * sign * 4;
        let falls = 0;
        let bounce = -1;
        let after = { seg: 0, lat: 0, vl: 0 };
        let vy = 0;
        for (let tick = 0; tick < 150; tick++) {
          const ev = stepKart(s, GAS, { canDrive: true, speedFactor: 1, time: 1000 + tick });
          if (ev & EV_FALL) falls++;
          if (bounce < 0 && springEvent(s) !== 0) {
            bounce = tick;
            after = lateral(s);
            vy = s.vy;
          }
        }
        expect(falls).toBe(0);
        expect(bounce).toBeGreaterThan(0);
        expect(vy).toBeGreaterThan(3);
        // Nach dem Federn geht es zur Mitte, nicht weiter nach außen – höchstens mit NET_PULL_MAX
        expect(after.vl * sign).toBeLessThan(0);
        expect(Math.abs(after.vl)).toBeLessThanOrEqual(NET_PULL_MAX + 0.01);
      }
    }
  });

  it('Netze an der Kanone: Inseln in der Lücke, die die KI nicht ansteuert; wer daneben fällt, stürzt', () => {
    for (const p of t.trampolines.filter((x) => x.island && !x.aim && x.net === null)) {
      const seg = p.seg + (p.count >> 1);
      expect(groundAt(t, seg, 0, p.lat)).not.toBe(NO_GROUND);
      expect(groundAt(t, seg, 0, p.lat + Math.sign(p.lat || 1) * (p.halfWidth + 2))).toBe(NO_GROUND);
    }
  });

  it('Inselkette im Orchestergraben: trägt ohne Timing bei jeder Stärke der KI', () => {
    const first = t.trampolines.findIndex((p) => p.island && p.aim);
    const plans: string[] = [];
    for (const sf of [0.8, 0.86, 0.9, 0.95, 1]) {
      const p = trampPlan(t, first, sf);
      plans.push(`${sf}: ${p.plain}/${p.timed}`);
      expect(p.plain).toBeGreaterThan(0);
    }
    console.log(`Orchestergraben, Anlauftempo ohne/mit Timing (m/s): ${plans.join(', ')}`);
  });

  it('Optik: Tuch und Netz bauen in Node, das Netz zeigt seine Höhe unter dem Seil', async () => {
    const { buildTrampolines } = await import('../../src/render/mechanics/trampolines');
    await import('../../src/render/mechanics/zirkus');
    for (const detail of [true, false]) {
      const view = buildTrampolines(t, detail, null);
      expect(view.group.children.length).toBe(t.trampolines.length);
      const box = new THREE.Box3();
      const k = t.trampolines.indexOf(fang);
      box.setFromObject(view.group.children[k]);
      // Das Netz liegt auf seiner Höhe (Pfosten reichen von dort zum Boden), nicht oben auf dem Seil
      expect(box.max.y).toBeLessThan(t.py[fang.seg + (fang.count >> 1)]);
      expect(box.max.y).toBeGreaterThan(fang.net!);
      view.dispose();
    }
  });

  it('Profi passt den Volltreffer ab: fliegt deutlich öfter aufs Podest als die mittlere KI', () => {
    const start = (c.seg - Math.round(105 / t.step) + t.n) % t.n;
    const rate: Record<number, number> = {};
    for (const level of [AI_MEDIUM, AI_PRO]) {
      let hits = 0;
      let runs = 0;
      let falls = 0;
      for (let off = 0; off < c.period; off += 10) {
        const s = gridState(0);
        placeAt(s, start, 0, 22);
        const brain = newBrain(0, level);
        for (let tick = 0; tick < 20 * 60; tick++) {
          const time = 3000 + off + tick;
          const ev = stepKart(s, botCmd(s, brain, [], true, { tick, time, place: 1, smoke: false }), { canDrive: true, speedFactor: brain.skill, time });
          if (ev & EV_FALL) falls++;
          if (s.shot === 1) {
            runs++;
            if (hit(cannonAim(c, time))) hits++;
            break;
          }
        }
      }
      expect(runs).toBe(Math.ceil(c.period / 10));
      expect(falls).toBe(0);
      rate[level] = hits / runs;
    }
    console.log(`Volltreffer: mittlere KI ${(rate[AI_MEDIUM] * 100).toFixed(0)} %, Profi ${(rate[AI_PRO] * 100).toFixed(0)} %`);
    expect(rate[AI_PRO]).toBeGreaterThan(0.85);
    expect(rate[AI_PRO]).toBeGreaterThan(rate[AI_MEDIUM] + 0.2);
  });

  it('deterministisch: zweimal dasselbe Stück Rennen (Hochsteg, Kanone, Seil), Tick für Tick derselbe Zustand', () => {
    const run = (): string[] => {
      const s = gridState(0);
      placeAt(s, (c.seg - 60 + t.n) % t.n, 0, 20);
      const brain = newBrain(0, AI_PRO);
      const out: string[] = [];
      for (let tick = 0; tick < 25 * 60; tick++) {
        const time = 777 + tick;
        stepKart(s, botCmd(s, brain, [], true, { tick, time, place: 1, smoke: false }), { canDrive: true, speedFactor: 1, time });
        if (tick % 30 === 0) out.push(JSON.stringify(copyState(newState(), s)));
      }
      return out;
    };
    expect(run()).toEqual(run());
  });
});
