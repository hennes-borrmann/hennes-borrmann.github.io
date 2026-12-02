// Kippbrett (Strecke 25) – das haushohe Murmel-Labyrinth, dessen Brett im Takt kippt.
//
// Geprüft wird, was die Strecke verspricht:
//   – Messlatte: Länge, Fahrarten (Straße, Brett, Steilkurven, Sprung und Sturz durchs Zielloch), zwei Gabelungen auf dem
//     Brett (davon eine echte Abkürzung mit Risiko), Kreuzungen (die Rutsche unter dem Ostgang, der Trichterauslauf unter der
//     Rinne);
//   – der Takt des Bretts: 6° nach Süden, 6° nach Norden, je 6,5 s gehalten, 3,5 s Drehung (weich, ohne Sprung im Hub),
//     zwei Sekunden vorher die Ansage; alles eine reine Funktion der Rennzeit;
//   – Bild = Physik: Die Matrix, mit der die Darstellung das Brett zeigt, hebt jeden Punkt genau so weit wie groundNow, und
//     die Übergänge an Einwurf und Rutsche gehen weich von 0 auf 1 (gezeichnet mit derselben Formel);
//   – Hangabtrieb: quer zur Achse rutscht ein stehendes Kart zur tiefen Seite, längs der Achse nicht; Gegenlenken hilft;
//   – Löcher: dort ist kein Boden; wer hineinfällt, wird gleich daneben wieder aufgesetzt – auf der Platte, wie sie liegt;
//   – Kugeln: rollen zur tiefen Seite und liegen dort still (ein Hindernis wie ein Poller), rollend werfen sie aus der Bahn;
//   – niemand hebt ab, nur weil das Brett sich dreht, und der Abgang durchs Zielloch landet immer in der Rutsche;
//   – die KI: stürzt nicht, nimmt den Randsteg genau dann, wenn das Brett von seiner Kante weg kippt, und der Lochsteg spart
//     ohne Streckenmechanik 1,5–4 s.

import { afterAll, describe, expect, it } from 'vitest';
import { TRACK_DEFS } from '../../src/game/tracks';
import { BOARD_LINK, BOARD_WARN, ballPose, boardDegrees, boardLift, boardLiftXZ, boardPull, boardTurning, boardWarning, branchLean, newBallPose } from '../../src/game/brett';
import { NO_GROUND, TRACK, addProgress, getTrack, groundNow, progDelta, proj, projectOnTrack, rightX, rightZ, setTrack, trackHeading } from '../../src/game/track';
import { AI_EASY, AI_HARD, AI_MEDIUM, AI_PRO, AI_VERY_EASY, botCmd, newBrain } from '../../src/game/ai';
import { BTN_GAS, BTN_ITEM, EV_FALL, EV_HIT, EV_RESPAWNED, FLAG_AIR, ITEM_KITE, KART_RADIUS, gridState, stepKart, type Cmd, type KartState } from '../../src/game/sim';
import { shownBoardHeight, shownLinkHeight } from '../../src/render/mechanics/kippbrett';
import { ZIELLOCH } from '../../src/game/tracks/kippbrett';
import { withoutMechanics } from './helpers';

const KIPP = TRACK_DEFS.findIndex((d) => d.id === 'kippbrett');
const STILL: Cmd = { steer: 0, buttons: 0 };

afterAll(() => setTrack(0));

/** Kart auf Abschnitt seg, seitlich lat, in Fahrtrichtung, mit Tempo v – auf der Fahrbahn, wie sie zur Rennzeit time liegt. */
function placeAt(s: KartState, seg: number, lat: number, v: number, time: number): void {
  const t = TRACK;
  s.seg = seg;
  s.x = t.px[seg] + rightX(t, seg) * lat;
  s.z = t.pz[seg] + rightZ(t, seg) * lat;
  const g = groundNow(t, seg, 0, lat, time);
  s.y = g === NO_GROUND ? t.py[seg] : g;
  s.heading = trackHeading(t, seg);
  s.vx = Math.sin(s.heading) * v;
  s.vz = Math.cos(s.heading) * v;
  s.vy = 0;
  s.flags = 0;
}

/** Der Abschnitt der Hauptstrecke, der (x, z) am nächsten liegt. */
function nearest(x: number, z: number, from = 0, to = TRACK.n): number {
  const t = TRACK;
  let best = from;
  for (let i = from; i < to; i++) if (Math.hypot(t.px[i] - x, t.pz[i] - z) < Math.hypot(t.px[best] - x, t.pz[best] - z)) best = i;
  return best;
}

describe('Kippbrett', () => {
  const t = getTrack(KIPP);
  const b = t.boards[0];

  it('Messlatte: Länge, Fahrarten, Gabelungen, Kreuzungen', () => {
    expect(t.length).toBeGreaterThan(1400);
    expect(t.length).toBeLessThan(1500);
    let onBoard = 0;
    let bank = 0;
    for (let i = 0; i < t.n; i++) {
      if (t.boardOf[i] >= 0) onBoard += t.step;
      bank = Math.max(bank, Math.abs(t.bank[i]));
    }
    console.log(`Kippbrett: ${t.length.toFixed(0)} m, davon ${onBoard.toFixed(0)} m auf dem Brett, Steilkurve ${((Math.atan(bank) * 180) / Math.PI).toFixed(1)}°`);
    expect(onBoard).toBeGreaterThan(450);
    expect((Math.atan(bank) * 180) / Math.PI).toBeGreaterThan(25);
    expect(t.def.branches!.map((x) => x.shortcut ?? '')).toEqual(['risk', '']);
    // beide Abzweigungen liegen ganz auf dem Brett
    for (const br of t.branches) for (let k = 0; k < br.count; k++) expect(t.boardOf[br.first + k]).toBe(0);
    expect(b.holes.length).toBeGreaterThanOrEqual(6);
    expect(t.balls.length).toBe(3);
    // Kreuzungen: die Rutsche unter dem Ostgang, der Trichterauslauf unter der Rinne
    let crossings = 0;
    for (let a = 0; a < t.n; a += 2) {
      for (let c = a + 60; c < t.n; c += 2) {
        if (Math.abs(progDelta(t, a, c)) < 80) continue;
        if (Math.hypot(t.px[a] - t.px[c], t.pz[a] - t.pz[c]) < 2 && Math.abs(t.py[a] - t.py[c]) > 5) crossings++;
      }
    }
    expect(crossings).toBeGreaterThanOrEqual(2);
  });

  it('der Takt: 6° Süden, 6° Norden, weiche Drehung, Ansage zwei Sekunden vorher – nur aus der Rennzeit', () => {
    expect(b.period).toBe(20 * 60);
    expect(boardDegrees(b, 60)).toBeCloseTo(6, 6);
    expect(boardDegrees(b, 9 * 60)).toBeCloseTo(-6, 6);
    // vor dem Start steht es wie zu Beginn
    expect(boardDegrees(b, -300)).toBeCloseTo(6, 6);
    // die erste Drehung 2,5 s nach dem Start
    expect(boardTurning(b, 149)).toBe(0);
    expect(boardTurning(b, 151)).toBeGreaterThan(0);
    // weich: der Hub am äußersten Nordrand ändert sich von Tick zu Tick um höchstens 9 cm (gut 5 m/s), die Beschleunigung bleibt klein
    let maxStep = 0;
    let maxAcc = 0;
    let warn = 0;
    let turn = 0;
    for (let k = 0; k < b.period * 2; k++) {
      const h0 = boardLiftXZ(b, 0, -58, k - 1);
      const h1 = boardLiftXZ(b, 0, -58, k);
      const h2 = boardLiftXZ(b, 0, -58, k + 1);
      maxStep = Math.max(maxStep, Math.abs(h1 - h0));
      maxAcc = Math.max(maxAcc, Math.abs(h2 - 2 * h1 + h0) * 3600);
      if (boardWarning(b, k) > 0) warn++;
      if (boardTurning(b, k) > 0) turn++;
    }
    expect(maxStep).toBeLessThan(0.09);
    // (die Schwerkraft ist 30 m/s²: ein Kart, das auf dem Brett steht, bleibt am Boden)
    expect(maxAcc).toBeLessThan(10);
    expect(warn).toBeCloseTo(4 * BOARD_WARN, -1);
    expect(turn).toBeGreaterThan(4 * 3.4 * 60);
    // die Ansage endet genau dort, wo die Drehung beginnt
    for (let k = 1; k < b.period; k++) if (boardTurning(b, k) > 0 && boardTurning(b, k - 1) === 0) expect(boardWarning(b, k - 1)).toBeGreaterThan(0.95);
  });

  it('Bild = Physik: Die Matrix der Darstellung hebt jeden Punkt des Bretts genau wie groundNow; die Übergänge ebenso', () => {
    let worst = 0;
    let links = 0;
    let worstLink = 0;
    for (const time of [0, 400, 640, 700, 760, 1000, 1290]) {
      for (let i = 0; i < t.total; i += 3) {
        if (t.boardOf[i] < 0) continue;
        for (const lat of [-t.rh[i] + 0.5, 0, t.rh[i] - 0.5]) {
          const g = groundNow(t, i, 0, lat, time);
          if (g === NO_GROUND) continue;
          const x = t.px[i] + rightX(t, i) * lat;
          const z = t.pz[i] + rightZ(t, i) * lat;
          const rest = t.py[i] + lat * t.bank[i];
          if (t.boardW[i] > 0.999) {
            // die Darstellung zeigt den Punkt (x, rest, z) der ruhenden Platte über die Matrix des Bretts
            const shown = shownBoardHeight(t, x, z, time) - b.y + rest;
            worst = Math.max(worst, Math.abs(shown - g));
          } else {
            links++;
            worstLink = Math.max(worstLink, Math.abs(shownLinkHeight(t, i, lat, time) - g));
          }
        }
      }
    }
    expect(worst).toBeLessThan(0.02);
    expect(links).toBeGreaterThan(20);
    expect(worstLink).toBeLessThan(0.02);
    // Übergänge: von 0 auf 1 über BOARD_LINK Meter, ohne Sprung
    for (let i = 0; i < t.total; i++) {
      if (t.boardOf[i] < 0) continue;
      const j = t.next[i];
      expect(Math.abs(t.boardW[j] - t.boardW[i])).toBeLessThan((2.2 * t.step) / BOARD_LINK);
    }
  });

  it('Bild = Physik: Hinter jeder offenen Kante auf dem Brett fehlt auch im Bild die Platte (Grube oder Rand des Bretts)', () => {
    const [X0, Z0, X1, Z1] = b.extent;
    const shownSolid = (x: number, z: number): boolean => x > X0 && x < X1 && z > Z0 && z < Z1 && !b.voids.some(([a, c, d, e]) => x > a && x < d && z > c && z < e);
    let open = 0;
    for (let i = 0; i < t.total; i++) {
      if (t.boardOf[i] < 0) continue;
      for (const side of [-1, 1]) {
        if ((t.edge[i] & (side < 0 ? 1 : 2)) === 0) continue;
        open++;
        for (const d of [0.6, 1.5, 2.5]) {
          const lat = side * (t.wh[i] + d);
          expect(groundNow(t, i, 0, lat, 100)).toBe(NO_GROUND);
          expect(shownSolid(t.px[i] + rightX(t, i) * lat, t.pz[i] + rightZ(t, i) * lat), `Abschnitt ${i}, ${d} m hinter der Kante`).toBe(false);
        }
      }
    }
    expect(open).toBeGreaterThan(100);
  });

  it('Hangabtrieb: quer zur Achse rutscht ein stehendes Kart zur tiefen Seite, längs der Achse nicht', () => {
    setTrack(KIPP);
    // Nordgang (läuft nach Osten, quer zur Neigung): rechts ist Süden
    const nord = nearest(0, -50, 400, 700);
    const slide = (seg: number, time: number): number => {
      const s = gridState(0);
      placeAt(s, seg, 0, 0, time);
      for (let k = 0; k < 60; k++) stepKart(s, STILL, { canDrive: true, speedFactor: 1, time: time + k });
      projectOnTrack(t, s.x, s.z, seg);
      return proj.lat;
    };
    const south = slide(nord, 60);
    const north = slide(nord, 9 * 60);
    console.log(`Hangabtrieb im Nordgang: ${south.toFixed(2)} m (Süden tief), ${north.toFixed(2)} m (Norden tief)`);
    expect(south).toBeGreaterThan(1.5);
    expect(north).toBeLessThan(-1.5);
    expect(boardPull(t, nord, 60)).toBeGreaterThan(2);
    // Westgang (läuft nach Norden, längs der Neigung): kein Zug zur Seite
    const west = nearest(-66, -25, 400, 700);
    expect(Math.abs(boardPull(t, west, 60))).toBeLessThan(0.05);
    // abseits des Bretts nie
    expect(Math.abs(boardPull(t, 10, 60))).toBe(0);
  });

  it('Löcher: kein Boden; wer hineinfährt, fällt und wird gleich daneben auf der Platte wieder aufgesetzt', () => {
    setTrack(KIPP);
    let tested = 0;
    for (const h of b.holes) {
      const seg = nearest(h.x, h.z);
      projectOnTrack(t, h.x, h.z, seg);
      expect(groundNow(t, proj.seg, proj.along, proj.lat, 100)).toBe(NO_GROUND);
      // Mitte des Abschnitts daneben: fester Boden (das Loch reicht nicht über die Mitte)
      expect(groundNow(t, proj.seg, 0, 0, 100)).not.toBe(NO_GROUND);
      // ins Loch rollen lassen (bei beiden Neigungen)
      for (const time of [100, 9 * 60]) {
        const s = gridState(0);
        placeAt(s, proj.seg, proj.lat, 0, time);
        s.x = h.x;
        s.z = h.z;
        let fell = false;
        let back = -1;
        for (let k = 0; k < 240 && back < 0; k++) {
          const ev = stepKart(s, STILL, { canDrive: true, speedFactor: 1, time: time + k });
          if (ev & EV_FALL) fell = true;
          if (ev & EV_RESPAWNED) back = time + k;
        }
        expect(fell).toBe(true);
        expect(back).toBeGreaterThan(0);
        expect(Math.abs(progDelta(t, seg, s.seg))).toBeLessThan(12);
        const g = groundNow(t, s.seg, 0, 0, back);
        expect(g).not.toBe(NO_GROUND);
        // gelandet auf der Platte, nicht darunter
        expect(Math.abs(s.y - g)).toBeLessThan(0.3);
        tested++;
      }
    }
    expect(tested).toBe(b.holes.length * 2);
  });

  it('Kugeln: rollen zur tiefen Seite, liegen dort still – liegend ein Poller, rollend ein Treffer', () => {
    setTrack(KIPP);
    const pose = newBallPose();
    for (const ball of t.balls) {
      // Bei jeder Neigung liegt die Kugel zuletzt am tieferen Ende ihrer Rinne.
      for (const time of [60, 9 * 60]) {
        ballPose(t, ball, time, pose);
        expect(pose.u === 0 || pose.u === 1).toBe(true);
        const other = pose.u === 0 ? [ball.bx, ball.bz] : [ball.ax, ball.az];
        expect(boardLiftXZ(b, pose.x, pose.z, time)).toBeLessThan(boardLiftXZ(b, other[0], other[1], time));
      }
    }
    // Die Kugel im Ostgang: liegend prallt man ab (kein Dreher), rollend wirft sie aus der Bahn.
    const ball = t.balls[2];
    const at = (time: number): void => void ballPose(t, ball, time, pose);
    let still = 60;
    at(still);
    expect(pose.vx === 0 && pose.vz === 0).toBe(true);
    const seg = nearest(pose.x, pose.z, 600, 800);
    projectOnTrack(t, pose.x, pose.z, seg);
    const lat = proj.lat;
    const s = gridState(0);
    placeAt(s, t.prev[t.prev[t.prev[t.prev[t.prev[t.prev[proj.seg]]]]]], lat, 12, still);
    let hit = false;
    let minD = Infinity;
    for (let k = 0; k < 90; k++, still++) {
      if (stepKart(s, { steer: 0, buttons: 1 }, { canDrive: true, speedFactor: 1, time: still }) & EV_HIT) hit = true;
      at(still);
      minD = Math.min(minD, Math.hypot(s.x - pose.x, s.z - pose.z));
    }
    expect(hit).toBe(false);
    expect(minD).toBeGreaterThan(ball.r + KART_RADIUS - 0.3);
    // rollend: Ein Kart steht mitten in ihrer Bahn, als sie kommt.
    let rolling = 0;
    for (let k = 0; k < b.period; k++) {
      at(k);
      if (Math.hypot(pose.vx, pose.vz) > 6) {
        rolling = k;
        break;
      }
    }
    expect(rolling).toBeGreaterThan(0);
    at(rolling + 20);
    const s2 = gridState(0);
    const seg2 = nearest(pose.x, pose.z, 600, 800);
    projectOnTrack(t, pose.x, pose.z, seg2);
    placeAt(s2, proj.seg, proj.lat, 0, rolling);
    let hit2 = false;
    for (let k = 0; k < 120 && !hit2; k++) if (stepKart(s2, STILL, { canDrive: true, speedFactor: 1, time: rolling + k }) & EV_HIT) hit2 = true;
    expect(hit2).toBe(true);
  });

  it('niemand hebt ab, nur weil das Brett sich dreht; der Sturz durchs Zielloch landet immer in der Rutsche', () => {
    setTrack(KIPP);
    // Stillstehende Karts an den Rändern des Nord- und Südgangs, eine ganze Periode lang
    for (const [x, z] of [
      [0, -50],
      [0, 40],
      [60, -38],
    ]) {
      const seg = nearest(x, z, 400, 1000);
      for (const lat of [-3, 0, 3]) {
        const s = gridState(0);
        placeAt(s, seg, lat, 0, 0);
        let air = 0;
        for (let k = 0; k < b.period; k++) {
          stepKart(s, STILL, { canDrive: true, speedFactor: 1, time: k });
          if (s.flags & FLAG_AIR) air++;
        }
        expect(air).toBe(0);
      }
    }
    // Durchs Zielloch: langsam oder schnell, zu jeder Neigung – unten in der Rutsche, ohne Sturz.
    const lip = nearest(ZIELLOCH.x0 - 6, 0, 800, 1100);
    for (const v of [4, 14, 26]) {
      for (const time of [0, 500, 700, 900]) {
        const s = gridState(0);
        placeAt(s, lip, 0, v, time);
        let falls = 0;
        for (let k = 0; k < 150; k++) if (stepKart(s, { steer: 0, buttons: 1 }, { canDrive: true, speedFactor: 1, time: time + k }) & EV_FALL) falls++;
        expect(falls).toBe(0);
        expect(t.py[s.seg]).toBeLessThan(b.y - 6);
        expect(s.x).toBeGreaterThan(ZIELLOCH.x0 + 6);
      }
    }
  });

  it('KI: drei Runden auf allen Stufen ohne Sturz; den Randsteg nimmt sie, wenn das Brett von seiner Kante weg kippt', () => {
    setTrack(KIPP);
    for (const level of [AI_VERY_EASY, AI_EASY, AI_MEDIUM, AI_HARD, AI_PRO]) {
      for (const slot of [0, 3]) {
        const s = gridState(slot);
        const brain = newBrain(slot, level);
        let progress = progDelta(t, 0, s.seg);
        let falls = 0;
        let tick = 1;
        for (; tick < 3 * 100 * 60 && progress < 3 * t.n; tick++) {
          const before = s.seg;
          if (stepKart(s, botCmd(s, brain, [], true, { tick, time: tick, place: 1, smoke: false }), { canDrive: true, speedFactor: brain.skill, time: tick }) & EV_FALL) falls++;
          progress = addProgress(t, progress, before, s.seg);
        }
        expect(progress, `Stufe ${level}`).toBeGreaterThanOrEqual(3 * t.n);
        expect(falls, `Stufe ${level}`).toBe(0);
      }
    }
    // Der Randsteg (Abzweigung 1) ist nach Süden offen: Kippt das Brett nach Süden, zieht es zur Kante (meiden), sonst weg.
    expect(branchLean(t, 1, 60)).toBe(1);
    expect(branchLean(t, 1, 9 * 60)).toBe(-1);
    expect(branchLean(t, 0, 60)).toBe(0);
  });

  it('Lochsteg: spart ohne Streckenmechanik 1,5–4 s gegenüber dem Nordgang; mit Mechanik stürzt die KI dort nicht', () => {
    setTrack(KIPP);
    const lap = (route: number, mech: boolean): { time: number; falls: number } => {
      const go = (): { time: number; falls: number } => {
        const s = gridState(0);
        const brain = newBrain(0, AI_HARD);
        brain.route = route;
        brain.routeLock = true;
        let progress = progDelta(t, 0, s.seg);
        let falls = 0;
        let start = 0;
        for (let tick = 1; tick < 3 * 100 * 60; tick++) {
          const before = s.seg;
          if (stepKart(s, botCmd(s, brain, [], true, { tick, time: tick, place: 1, smoke: false }), { canDrive: true, speedFactor: brain.skill, time: tick }) & EV_FALL) falls++;
          progress = addProgress(t, progress, before, s.seg);
          if (start === 0 && progress >= t.n) start = tick;
          if (progress >= 2 * t.n) return { time: (tick - start) / 60, falls };
        }
        return { time: Infinity, falls };
      };
      return mech ? go() : withoutMechanics(go);
    };
    const plain = lap(0, false);
    const steg = lap(1, false);
    console.log(`Lochsteg ohne Mechanik: ${plain.time.toFixed(2)} s außen herum, ${steg.time.toFixed(2)} s über den Steg`);
    expect(plain.time - steg.time).toBeGreaterThan(1.5);
    expect(plain.time - steg.time).toBeLessThan(4);
    for (const route of [1, 3]) expect(lap(route, true).falls).toBe(0);
  });

  it('Abschleppdrache: lässt auf dem Brett los (nicht erst dahinter) – nie über dem Lochsteg, ohne Sturz', () => {
    setTrack(KIPP);
    const entry = nearest(-120, -20, 300, 500);
    for (const time of [60, 9 * 60]) {
      const s = gridState(0);
      placeAt(s, entry, 0, 20, time);
      s.item = ITEM_KITE;
      let falls = 0;
      let release = -1;
      for (let k = 0; k < 900 && release < 0; k++) {
        const ev = stepKart(s, { steer: 0, buttons: k === 0 ? BTN_GAS | BTN_ITEM : BTN_GAS }, { canDrive: true, speedFactor: 1, time: time + k });
        if (ev & EV_FALL) falls++;
        if (k > 0 && s.tow === 0) release = s.seg;
      }
      expect(release).toBeGreaterThanOrEqual(0);
      expect(t.boardOf[release]).toBe(0);
      expect(t.edge[release] & 3).toBe(0);
      expect(falls).toBe(0);
    }
  });

  it('auf dem Brett zählt die Platte, wie sie liegt – auch für die Höhe beim Aufsetzen nach einem Sturz', () => {
    setTrack(KIPP);
    for (let i = 0; i < t.total; i += 5) {
      if (t.boardOf[i] < 0) continue;
      const r = t.respawn[i];
      for (const time of [60, 9 * 60]) {
        const g = groundNow(t, r, 0, 0, time);
        expect(g).not.toBe(NO_GROUND);
        expect(Math.abs(g - (t.py[r] + boardLift(t, r, 0, 0, time)))).toBeLessThan(1e-9);
      }
    }
  });
});
