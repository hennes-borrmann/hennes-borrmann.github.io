// Autopilot-Planer: Beim Einschalten sucht er die Eingabefolge, mit der das Kart am Ende der Autopilot-Zeit am weitesten
// vorn ist – mit derselben Physik, mit der das Spiel rechnet (stepKart), also auch mit Drift-Turbos, Boost-Feldern,
// Steilkurven, Schienen, Abkürzungen und allem, was die Streckenmechanik zur Rennzeit gerade tut.
//
// Verfahren: Strahlsuche (beam search) in Schritten von MACRO Ticks. Von jedem der besten PLAN.beam Verläufe aus werden alle
// Steuerungen aus ACTIONS (lenken in fünf Stufen, driften eng/weit nach links/rechts, bremsen) und die Wahl des Profis
// (ai.ts) MACRO Ticks weit simuliert; behalten werden die PLAN.beam besten Fortsetzungen (gleichartige nur einmal). Bewertet
// wird der Fortschritt auf der Strecke, dazu die Geschwindigkeit am Ende (wer schnell ankommt, ist gleich noch weiter),
// abgezogen werden Stürze, Wandkontakte, Dreher, zu große Nähe zu anderen Karts (deren Weg voraus wird geschätzt) und
// Lenkungs-Gezappel.
//
// Rechenzeit: Die Suche läuft in kleinen Scheiben (budget je Aufruf, im Spiel Millisekunden je Tick) und ist um ein
// Vielfaches schneller als die Fahrt – nach ein bis zwei Sekunden steht der ganze Plan. Bis dahin fährt er den Verlauf
// des Profis (der immer in der Suche bleibt), danach den besten; mit jedem Schritt wird festgelegt, was gefahren ist (alle
// Verläufe, die davon abweichen, fallen weg). So wird er nie schlechter als der Profi und legt sich auf eine Abweichung
// erst fest, wenn er weiß, wie sie bis zum Ende ausgeht. Weicht das Kart vom Plan ab (Rempler, Treffer, Korrektur durch
// den Host), plant er vom jetzigen Stand neu.
//
// Gerechnet wird auf dem Gerät, das die Eingaben schickt (siehe autoCmd in ai.ts) – die Eingaben selbst gehen wie jede
// andere an den Host, der Plan bleibt also für alle gleich, auch wenn er auf einem schnelleren Gerät gründlicher ist.

import { botCmd, newAutoBrain, type BotBrain, type BotContext } from './ai';
import { AUTO_CALC_TICKS, AUTO_PLAN_TICKS, BTN_BRAKE, BTN_DRIFT, BTN_GAS, BTN_ITEM, CHARACTERS, EV_FALL, EV_WALL, autoCalcLeft, bankGrip, copyState, forwardSpeed, newState, stepKart, type Cmd, type KartState, type StepEnv } from './sim';
import { SURFACES } from './surface';
import { TRACK, addProgress, curvSeen, proj, projectOnTrack, rightX, rightZ, walk } from './track';

/** Länge eines Suchschritts (Ticks): so oft darf die Steuerung wechseln. */
const MACRO = 10;
/**
 * So viele Verläufe werden je Stufe behalten: anfangs beam, danach so viele, wie das Gerät bis zum Ende der Rechenphase
 * schafft (gemessen an den bisher geschafften Schritten je Tick) – zwischen min und max. Ein schneller Rechner sucht
 * breiter, ein langsames Tablet schmaler, beide sind zum Ende der drei Sekunden fertig.
 */
export const PLAN = { beam: 32, min: 8, max: 48 };
/** Kosten eines Verlaufs je Stufe in Schritten (ACTIONS je MACRO Ticks, dazu der Profi mit seiner Vorausschau). */
const NODE_COST = 150;
/** Über so viele Ticks wird die Lenkung zu Beginn eines Schritts übergeblendet (weich, nie ruckartig). */
const BLEND = 4;
/** Steuerungen: Lenkung (−1 … 1, rechts positiv) und Tasten. */
const ACTIONS: readonly (readonly [number, number])[] = [
  [-1, BTN_GAS],
  [-0.5, BTN_GAS],
  [0, BTN_GAS],
  [0.5, BTN_GAS],
  [1, BTN_GAS],
  [-1, BTN_GAS | BTN_DRIFT],
  [-0.35, BTN_GAS | BTN_DRIFT],
  [0.35, BTN_GAS | BTN_DRIFT],
  [1, BTN_GAS | BTN_DRIFT],
  [0, BTN_BRAKE],
];
/** Steuerung „wie der Profi“ (eigener Eintrag nach ACTIONS). */
const PROFI = ACTIONS.length;

// Bewertung (Meter Fortschritt gleichwertig)
const W_SPEED = 0.35;
const W_WALL = 1.5;
const W_SPIN = 30;
const W_FALL = 600;
const W_NEAR = 25;
const W_STEER = 0.15;
/**
 * Vorausschau: Wer schneller ist, als die Kurven voraus erlauben (Kurventempo plus Bremsweg dorthin, wie beim Profi
 * gerechnet), bekommt je (m/s)² zu viel W_OVER abgezogen – sonst blieben nur Verläufe übrig, die kurzfristig vorn liegen
 * und in der nächsten Kurve verlieren. Kurvengriff: A_LAT (wie sim.ts) mal CORNER (im Drift geht etwas mehr).
 */
const W_OVER = 1.2;
const A_LAT = 31;
const CORNER = 1.25;
const DECEL = 34;
/** So nah (Mitte zu Mitte, m) an einem anderen Kart kostet es W_NEAR. */
const NEAR = 2.4;
/** So viele Schritte fährt zu Beginn (und wenn die Suche zurückliegt) der Profi, während dahinter gesucht wird. */
const LEAD = 2;
/** Ab so viel Abweichung vom Plan (m) wird neu geplant. */
const DRIFT_OFF = 0.35;

interface Node {
  s: KartState;
  parent: Node | null;
  depth: number;
  /** Steuerung dieses Schritts (Stelle in ACTIONS bzw. PROFI). */
  act: number;
  /** Lenkung am Ende dieses Schritts (für die Überblendung des nächsten). */
  steer: number;
  /** Fortschritt seit dem Start des Plans (Abschnitte). */
  prog: number;
  /** Strafpunkte bis hierher (Meter). */
  cost: number;
  score: number;
  /** Profi-Schritt: seine Eingaben Tick für Tick; und sein Gehirn danach (für die nächste Profi-Fortsetzung). */
  cmds: Cmd[] | null;
  brain: BotBrain | null;
  /** Wo das Kart in der Mitte des Schritts ist (für die Bahn auf der Fahrbahn): x, y, z, Abschnitt. */
  mid: [number, number, number, number];
  /**
   * Ab dieser Stufe nur noch Profi-Schritte. Der Verlauf, der seit dem zuletzt festgelegten Schritt nur noch wie der Profi
   * fährt, bleibt immer in der Suche – so wird der Plan nie schlechter als der Profi.
   */
  profiFrom: number;
}

/** Wie viel Suche ein Aufruf machen darf: Millisekunden (im Spiel) oder Zahl der simulierten Schritte (Tests – wiederholbar). */
export interface PlanBudget {
  ms?: number;
  steps?: number;
}

export class AutoPlanner {
  private root: Node | null = null;
  /** Die schon festgelegten Knoten (Stufe → Knoten) und die Verläufe der Suche (alle auf derselben Stufe). */
  private fixed: Node[] = [];
  private frontier: Node[] = [];
  private next: Node[] = [];
  private cursor = 0;
  /** Ticks seit dem Start des Plans; Rennzeit beim Start; so viele Ticks soll er reichen; Tempo-Faktor des Karts. */
  private tick = 0;
  private time0 = 0;
  private horizon = 0;
  private speed = 1;
  /** Bis zu dieser Stufe fährt der Profi (Rechenphase): dort wird nichts anderes gesucht. */
  private calc = LEAD;
  /** Breite der Suche für die nächste Stufe und die seit dem Start geschafften Schritte. */
  private beam = PLAN.beam;
  private done = 0;
  /** Wo die anderen Karts voraussichtlich sind – je Stufe in der Mitte des Schritts. */
  private others: KartState[][] = [];
  private readonly env: StepEnv = { canDrive: true, speedFactor: 1, time: 0 };
  private readonly brainTpl: BotBrain;
  /** Für Tests und Anzeige: so oft wurde (neu) geplant, so viele Schritte simuliert, Stand der Suche. */
  readonly stats = { plans: 0, steps: 0, depth: 0, done: false, best: 0 };

  constructor(readonly slot: number) {
    this.brainTpl = newAutoBrain(slot);
  }

  /**
   * Neu planen ab diesem Stand: Rennzeit time, ticks Ticks weit, Tempo-Faktor speed, die anderen Karts; die ersten calcTicks
   * davon fährt der Profi (Rechenphase – mindestens LEAD Schritte).
   */
  start(s: KartState, time: number, ticks: number, speed: number, others: readonly KartState[], calcTicks: number): void {
    this.root = { s: copyState(newState(), s), parent: null, depth: 0, act: 2, steer: 0, prog: 0, cost: 0, score: 0, cmds: null, brain: { ...this.brainTpl }, profiFrom: 0, mid: [s.x, s.y, s.z, s.seg] };
    this.time0 = time;
    this.horizon = Math.max(MACRO, ticks);
    this.speed = speed;
    // Rechenphase: so lange fährt der Profi, die Suche setzt dahinter an (nach einem Neustart mitten im Plan: LEAD Schritte).
    this.calc = Math.max(LEAD, Math.ceil(calcTicks / MACRO));
    this.predictOthers(others);
    this.beam = PLAN.beam;
    this.done = 0;
    // Die ersten LEAD Schritte fährt sofort der Profi (seine Eingaben stehen fest) – so hat die Suche Vorsprung.
    this.fixed = [this.root];
    let n = this.root;
    for (let d = 0; d < LEAD; d++) this.fixed.push((n = this.expand(n, PROFI)));
    this.frontier = [n];
    this.next = [];
    this.cursor = 0;
    this.tick = 0;
    this.stats.plans++;
    this.stats.depth = 0;
    this.stats.done = false;
  }

  get active(): boolean {
    return this.root !== null;
  }

  /** Rennzeit, ab der dieser Plan gilt; so viele Ticks bleiben von ihm noch zu fahren. */
  get startTime(): number {
    return this.time0;
  }

  get remaining(): number {
    return this.root ? this.horizon - this.tick : 0;
  }

  /** Wo der Plan endet (fertig gerechnet: der beste Verlauf; sonst null). */
  endState(): KartState | null {
    if (!this.root || !this.stats.done) return null;
    return this.bestLeaf()?.s ?? null;
  }

  /** Steht das Kart da, wo dieser Plan beginnt? */
  startsAt(s: KartState): boolean {
    const r = this.root?.s;
    return !!r && Math.hypot(r.x - s.x, r.z - s.z, r.y - s.y) <= DRIFT_OFF && r.spin === s.spin && r.respawn === s.respawn;
  }

  /** Nur weitersuchen (für den Plan, der als nächster dran ist). */
  think(budget: PlanBudget): void {
    if (this.root) this.search(budget);
  }

  stop(): void {
    this.root = null;
    this.fixed = [];
    this.frontier = [];
    this.next = [];
  }

  /**
   * Eingabe für den nächsten Tick, oder null, wenn das Kart nicht mehr auf dem Plan ist (Rempler, Treffer, Korrektur) –
   * dann neu planen (start). Sucht im Rahmen von budget weiter und legt am Anfang jedes Schritts fest, was jetzt gefahren
   * wird: den Schritt des besten Verlaufs (die anderen Verläufe gehen ab hier nicht mehr anders weiter).
   */
  cmd(s: KartState, budget: PlanBudget): Cmd | null {
    if (!this.root) return null;
    const j = Math.floor(this.tick / MACRO);
    const k = this.tick % MACRO;
    if (k === 0 && j > 0) {
      const want = this.fixed[j].s;
      if (Math.hypot(want.x - s.x, want.z - s.z, want.y - s.y) > DRIFT_OFF || s.spin !== want.spin || s.respawn !== want.respawn) return null;
    }
    this.search(budget);
    if (k === 0 && !this.fixed[j + 1]) {
      const done = this.frontier.length > 0 && this.frontier[0].depth >= Math.ceil(this.horizon / MACRO);
      const best = done && j + 1 > this.calc ? this.bestLeaf() : this.safeLeaf(j);
      if (best && best.depth > j) {
        let n: Node = best;
        while (n.depth > j + 1) n = n.parent!;
        this.fixed[j + 1] = n;
        this.prune(n);
      } else {
        // Die Suche liegt zurück: einen Schritt wie der Profi, dahinter von vorn suchen.
        const n = this.expand(this.fixed[j], PROFI);
        this.fixed[j + 1] = n;
        this.frontier = [n];
        this.next = [];
        this.cursor = 0;
      }
    }
    const node = this.fixed[j + 1];
    this.tick++;
    return node.cmds ? node.cmds[k] : macroCmd(node.act, node.parent ? node.parent.steer : 0, k);
  }

  /** Suche fortsetzen, bis das Budget verbraucht oder der Plan vollständig ist. */
  private search(budget: PlanBudget): void {
    const t0 = budget.ms !== undefined ? performance.now() : 0;
    let steps = 0;
    const maxDepth = Math.ceil(this.horizon / MACRO);
    while (this.frontier.length > 0 && this.frontier[0].depth < maxDepth) {
      if (budget.steps !== undefined && steps >= budget.steps) break;
      if (budget.ms !== undefined && performance.now() - t0 >= budget.ms) break;
      const parent = this.frontier[this.cursor];
      // (In der Rechenphase fährt der Profi – dort nur seine Fortsetzung.)
      for (let a = parent.depth < this.calc ? PROFI : 0; a <= PROFI; a++) {
        this.next.push(this.expand(parent, a));
        steps += MACRO;
      }
      if (++this.cursor >= this.frontier.length) {
        this.frontier = select(this.next, this.fixed.length - 1, this.beam);
        this.adapt();
        this.next = [];
        this.cursor = 0;
        this.stats.depth = this.frontier[0]?.depth ?? this.stats.depth;
      }
    }
    this.stats.steps += steps;
    this.done += steps;
    this.stats.done = this.frontier.length > 0 && this.frontier[0].depth >= maxDepth;
    if (this.frontier.length > 0) this.stats.best = this.frontier[0].score;
  }

  /** Von parent aus MACRO Ticks mit Steuerung a fahren. */
  private expand(parent: Node, a: number): Node {
    const t = TRACK;
    const s = copyState(newState(), parent.s);
    const env = this.env;
    env.canDrive = true;
    env.speedFactor = this.speed;
    let prog = parent.prog;
    let cost = parent.cost;
    let cmds: Cmd[] | null = null;
    let brain: BotBrain | null = null;
    const mid: [number, number, number, number] = [s.x, s.y, s.z, s.seg];
    if (a === PROFI) {
      cmds = [];
      brain = { ...(parent.brain ?? this.brainTpl) };
    }
    const t0 = parent.depth * MACRO;
    for (let k = 0; k < MACRO; k++) {
      const tick = t0 + k;
      env.time = this.time0 + tick;
      let c: Cmd;
      if (brain && cmds) {
        const ctx: BotContext = { tick: env.time, time: env.time, place: 1, smoke: false };
        c = botCmd(s, brain, this.others[parent.depth] ?? [], true, ctx);
        c = { steer: c.steer, buttons: c.buttons & (BTN_GAS | BTN_BRAKE | BTN_DRIFT) };
        cmds.push(c);
      } else c = macroCmd(a, parent.steer, k);
      const before = s.seg;
      const ev = stepKart(s, c, env);
      prog = addProgress(t, prog, before, s.seg);
      if (ev & EV_WALL) cost += W_WALL;
      if (ev & EV_FALL) cost += W_FALL;
      if (k === MACRO >> 1) {
        cost += this.nearCost(s, parent.depth);
        mid[0] = s.x;
        mid[1] = s.y;
        mid[2] = s.z;
        mid[3] = s.seg;
      }
    }
    if (s.spin > 0 && parent.s.spin === 0) cost += W_SPIN;
    const steer = cmds ? cmds[MACRO - 1].steer / 127 : ACTIONS[a][0];
    cost += Math.abs(steer - parent.steer) * W_STEER;
    const node: Node = { s, parent, depth: parent.depth + 1, act: a, steer, prog, cost, score: 0, cmds, brain, profiFrom: a === PROFI ? parent.profiFrom : parent.depth + 1, mid };
    const v = Math.max(0, forwardSpeed(s));
    const over = Math.max(0, v - safeSpeed(s, v));
    node.score = prog * t.step - cost + v * W_SPEED - over * over * W_OVER - (s.respawn > 0 ? W_FALL : 0);
    return node;
  }

  /** Suchbreite so wählen, dass der Rest der Suche bis zum Ende der Rechenphase fertig wird (gemessen am bisherigen Tempo). */
  private adapt(): void {
    if (this.tick < 4 || this.frontier.length === 0) return;
    const rate = this.done / this.tick;
    const left = Math.ceil(this.horizon / MACRO) - this.frontier[0].depth;
    const ticks = Math.max(MACRO, this.calc * MACRO - this.tick);
    if (left <= 0) return;
    this.beam = Math.max(PLAN.min, Math.min(PLAN.max, Math.floor((rate * ticks) / (left * NODE_COST))));
  }

  /** Strafe für die Nähe zu anderen Karts in der Mitte von Stufe d. */
  private nearCost(s: KartState, d: number): number {
    let c = 0;
    for (const o of this.others[d] ?? []) if (Math.abs(o.y - s.y) < 2 && Math.hypot(o.x - s.x, o.z - s.z) < NEAR) c += W_NEAR;
    return c;
  }

  /** Die anderen Karts fahren in Gedanken mit ihrem jetzigen Tempo die Strecke entlang, jedes in seiner Spur. */
  private predictOthers(list: readonly KartState[]): void {
    const t = TRACK;
    const depths = Math.ceil(this.horizon / MACRO) + 1;
    this.others = [];
    const lanes = list.filter((o) => o.respawn === 0).map((o) => {
      projectOnTrack(t, o.x, o.z, o.seg);
      return { seg: proj.seg, lat: proj.lat, v: Math.max(0, forwardSpeed(o)), y: o.y - t.py[proj.seg] };
    });
    for (let d = 0; d < depths; d++) {
      this.others.push(
        lanes.map((l) => {
          const seg = walk(t, l.seg, Math.round((l.v * (d * MACRO + MACRO / 2)) / 60 / t.step));
          const o = newState();
          o.seg = seg;
          o.x = t.px[seg] + rightX(t, seg) * l.lat;
          o.z = t.pz[seg] + rightZ(t, seg) * l.lat;
          o.y = t.py[seg] + l.y;
          o.heading = Math.atan2(t.tx[seg], t.tz[seg]);
          o.vx = t.tx[seg] * l.v;
          o.vz = t.tz[seg] * l.v;
          return o;
        }),
      );
    }
  }

  private bestLeaf(): Node | null {
    let best: Node | null = null;
    for (const n of this.frontier) if (!best || n.score > best.score) best = n;
    // (Während eine Stufe noch gerechnet wird, liegen ihre fertigen Kinder schon bereit – die zählen nicht: erst die ganze Stufe.)
    return best;
  }

  /**
   * Die geplante Bahn ab jetzt (für die Anzeige auf dem eigenen Bildschirm): Punkte je halben Schritt, je x, y, z,
   * Abschnitt – zuerst das schon Festgelegte, dann der Verlauf, den er gerade für den besten hält (in der Rechenphase wächst
   * er mit der Suche nach vorn). Leer, wenn nichts geplant ist.
   */
  path(out: number[], whole = false): number[] {
    out.length = 0;
    if (!this.root) return out;
    // (whole: ein Plan, der noch nicht gefahren wird – von Anfang an.)
    const j = whole ? -1 : Math.floor(this.tick / MACRO);
    const done = this.stats.done;
    const leaf = done || j + 1 <= this.calc ? this.bestLeaf() : this.safeLeaf(j);
    const chain: Node[] = [];
    for (let n: Node | null = leaf; n && n.depth > j; n = n.parent) chain.push(n);
    // (Das Festgelegte ist ein Teil davon – fehlt die Suche noch dahinter, gilt es allein.)
    if (chain.length === 0) for (let d = this.fixed.length - 1; d > j; d--) chain.push(this.fixed[d]);
    const k = this.tick % MACRO;
    for (let i = chain.length - 1; i >= 0; i--) {
      const n = chain[i];
      if (!(n.depth === j + 1 && k > MACRO >> 1)) out.push(n.mid[0], n.mid[1], n.mid[2], n.mid[3]);
      out.push(n.s.x, n.s.y, n.s.z, n.s.seg);
    }
    return out;
  }

  /** Der Verlauf, der ab Stufe j nur noch wie der Profi fährt (null, wenn die Suche noch nicht so weit ist). */
  private safeLeaf(j: number): Node | null {
    for (const n of this.frontier) if (n.profiFrom <= j) return n;
    return null;
  }

  /** Nur Verläufe behalten, die durch n gehen. */
  private prune(n: Node): void {
    const keep = (x: Node): boolean => {
      let p: Node | null = x;
      while (p && p.depth > n.depth) p = p.parent;
      return p === n;
    };
    const before = this.frontier.length;
    this.frontier = this.frontier.filter(keep);
    this.next = this.next.filter(keep);
    if (this.frontier.length !== before) {
      // Die laufende Stufe von vorn: ihre Eltern haben sich geändert.
      this.next = [];
      this.cursor = 0;
    }
  }
}

/**
 * So schnell darf das Kart jetzt höchstens sein, um jede Stelle voraus noch mit ihrem Kurventempo zu erreichen
 * (Bremsweg mit DECEL). Gerechnet auf der Hauptlinie ab dem eigenen Abschnitt (auf einer Abzweigung: die Abzweigung).
 */
function safeSpeed(s: KartState, v: number): number {
  const t = TRACK;
  if (s.seg >= t.total) return 99;
  const aLat = A_LAT * CORNER * (CHARACTERS[s.char] ?? CHARACTERS[0]).grip;
  const reach = (v * v) / (2 * DECEL) + 20;
  let cap = 99;
  for (let d = 0; d <= reach; d += 3) {
    const i = walk(t, s.seg, Math.round(d / t.step));
    const c = curvSeen(t, i);
    const eff = Math.abs(c) / (bankGrip(t, i, c > 0 ? 1 : -1) * (SURFACES[t.surf[i]] ?? SURFACES[0]).grip);
    if (eff < 1e-4) continue;
    const vc = Math.sqrt(aLat / eff);
    cap = Math.min(cap, Math.sqrt(vc * vc + 2 * DECEL * Math.max(0, d - 3)));
  }
  return cap;
}

/** Eingabe von Steuerung a im k-ten Tick eines Schritts – die Lenkung blendet von der vorigen herüber. */
function macroCmd(a: number, from: number, k: number): Cmd {
  const [steer, buttons] = ACTIONS[a < PROFI ? a : 2];
  const f = Math.min(1, (k + 1) / BLEND);
  const st = from + (steer - from) * f;
  return { steer: Math.round(Math.max(-1, Math.min(1, st)) * 127), buttons };
}

/**
 * Die beam besten Verläufe einer Stufe – von gleichartigen (gleiche Stelle, Richtung, Tempo, Drift) nur der beste;
 * dazu immer der Verlauf, der seit dem zuletzt festgelegten Schritt (fixedDepth) nur noch wie der Profi fährt.
 */
function select(list: Node[], fixedDepth: number, beam: number): Node[] {
  list.sort((a, b) => b.score - a.score);
  const seen = new Set<string>();
  const out: Node[] = [];
  const key = (n: Node): string => {
    const s = n.s;
    return `${Math.round(s.x / 0.7)},${Math.round(s.z / 0.7)},${Math.round(s.heading / 0.07)},${Math.round(forwardSpeed(s) / 1.5)},${s.driftDir}`;
  };
  const pure = list.find((n) => n.profiFrom <= fixedDepth);
  if (pure) {
    out.push(pure);
    seen.add(key(pure));
  }
  for (const n of list) {
    if (out.length >= beam) break;
    const k = key(n);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(n);
  }
  return out;
}

/**
 * Autopilot eines Fahrers: plant beim Einschalten (und nach jeder Abweichung) und fährt den Plan; die Item-Taste bleibt
 * beim Fahrer (own). Ein Plan reicht höchstens AUTO_PLAN_TICKS über die Rechenphase hinaus – dauert der Autopilot länger
 * (Super-Autopilot), rechnet ein zweiter Planer während der letzten AUTO_CALC_TICKS des laufenden Plans das nächste Stück
 * voraus, ab dem Punkt, an dem der laufende endet; dann wird übergeben. Wer das auf welchem Gerät rechnet: der Bildschirm
 * des Fahrers für sich selbst (die Eingaben gehen wie sonst an den Host), der Host für seinen eigenen Fahrer und für die KI.
 */
export class AutoPilot {
  planner: AutoPlanner;
  /** Das nächste Stück (Super-Autopilot). */
  private following: AutoPlanner;

  constructor(slot: number) {
    this.planner = new AutoPlanner(slot);
    this.following = new AutoPlanner(slot);
  }

  /** Neu beginnen (frisch eingeschaltet). */
  stop(): void {
    this.planner.stop();
    this.following.stop();
  }

  /**
   * Eingabe für diesen Schritt. ctx.time = Rennzeit, mit der der Schritt gerechnet wird; speed = Tempo-Faktor des Karts
   * (Menschen 1); budget = wie viel Suche dieser Aufruf darf.
   */
  cmd(s: KartState, others: readonly KartState[], racing: boolean, ctx: BotContext, own: Cmd, speed: number, budget: PlanBudget): Cmd {
    if (!racing || s.auto <= 0) {
      this.stop();
      return { steer: 0, buttons: own.buttons & BTN_ITEM };
    }
    const fresh = (): void => {
      const calc = autoCalcLeft(s);
      this.planner.start(s, ctx.time, Math.min(s.auto, calc + AUTO_PLAN_TICKS), speed, others, calc);
      this.following.stop();
    };
    if (!this.planner.active) fresh();
    else if (this.planner.remaining <= 0) {
      // Das Stück ist gefahren: das nächste übernimmt, wenn es genau hier ansetzt – sonst neu planen.
      const f = this.following;
      if (f.active && f.startTime === ctx.time && f.startsAt(s)) {
        this.following = this.planner;
        this.planner = f;
        this.following.stop();
      } else fresh();
    }
    // Das nächste Stück vorausrechnen: in den letzten AUTO_CALC_TICKS, wenn der laufende Plan fertig ist und der Autopilot länger hält.
    const left = this.planner.remaining;
    if (!this.following.active && s.auto > left && left <= AUTO_CALC_TICKS) {
      const end = this.planner.endState();
      if (end) this.following.start(end, ctx.time + left, Math.min(s.auto - left, AUTO_PLAN_TICKS), speed, others, 0);
    }
    let c = this.planner.cmd(s, budget);
    if (!c) {
      // Vom Plan abgekommen: vom jetzigen Stand neu planen (die ersten Schritte fährt dabei gleich der Profi).
      fresh();
      c = this.planner.cmd(s, budget)!;
    }
    // (Der laufende Plan ist meist fertig – die Rechenzeit geht dann an das nächste Stück.)
    if (this.following.active) this.following.think(budget);
    return { steer: c.steer, buttons: (c.buttons & ~BTN_ITEM) | (own.buttons & BTN_ITEM) };
  }

  /** Die geplante Bahn ab jetzt: das laufende Stück und, wenn schon gerechnet, das nächste. */
  path(out: number[]): number[] {
    this.planner.path(out);
    if (this.following.active) {
      const more: number[] = [];
      this.following.path(more, true);
      for (const v of more) out.push(v);
    }
    return out;
  }
}

/** Die geplante Bahn des Autopiloten (für die Anzeige): je Punkt x, y, z, Abschnitt; leer = keine. */
export function autoPath(pilot: AutoPilot | null, s: KartState | null, out: number[]): number[] {
  out.length = 0;
  if (!pilot || !s || s.auto <= 0 || !pilot.planner.active) return out;
  return pilot.path(out);
}
