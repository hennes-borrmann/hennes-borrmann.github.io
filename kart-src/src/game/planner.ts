// Autopilot-Planer: Er sucht laufend die Eingabefolge, mit der das Kart in zehn Sekunden am weitesten vorn ist – mit
// derselben Physik, mit der das Spiel rechnet (stepKart), also auch mit Drift-Turbos, Boost-Feldern, Steilkurven, Schienen,
// Abkürzungen und allem, was die Streckenmechanik zur Rennzeit gerade tut. Dazu rechnet er nach, was sonst nur der Host
// entscheidet: pendelnde Hindernisse (Krabben, Kehrroboter …), Ölflecken, Rollreifen und Brummkreisel auf der Strecke
// (wer hineinfährt, dreht sich – wie im Spiel), und die anderen Karts (deren Weg wird vorausgeschätzt; zu nah kostet).
//
// Verfahren: Strahlsuche (beam search) in Schritten von MACRO Ticks. Von jedem der besten Verläufe aus werden alle
// Steuerungen aus ACTIONS (lenken in fünf Stufen; driften eng/weit nach links/rechts; den Drift kurz lösen – Mini-Turbo –
// und sofort neu ansetzen; bremsen) und die Wahl des Profis (ai.ts) MACRO Ticks weit simuliert; behalten werden die besten
// Fortsetzungen (gleichartige nur einmal). Bewertet wird der Fortschritt auf der Strecke, dazu die Geschwindigkeit am Ende,
// abgezogen werden Stürze, Wandkontakte (teuer), Dreher, zu große Nähe zu anderen Karts, ein Tempo, das zu den Kurven voraus
// nicht passt, und Lenkungs-Gezappel.
//
// Rollend: Die Suche schaut immer WINDOW Schritte (zehn Sekunden) voraus und rechnet während der Fahrt weiter – jeder
// Schritt, der gefahren wird, ist mit voller Vorausschau entschieden. In der Rechenphase fährt der Profi (dessen Fahrt sich
// genau vorhersagen lässt), danach der beste Verlauf; auf eine Abweichung vom Profi-Verlauf legt er sich erst fest, wenn
// die Suche mindestens LOOK Schritte weiter ist. Der Profi-Verlauf bleibt immer in der Suche – so wird der Plan nie
// schlechter als er. Jeden Tick vergleicht er das Kart mit dem, was der Plan erwartet; weicht es ab (Rempler, Treffer,
// Korrektur durch den Host), plant er vom jetzigen Stand neu. Stürzte der Profi in der Rechenphase, würde er getroffen oder
// prallte er an die Bande, endet sie früher (Notausgang). Über das Ende des Autopiloten hinaus rechnet die Suche noch
// kurz mit dem Profi weiter (Nachlauf), damit sie das Kart nicht in einem Stand übergibt, aus dem es gleich stürzt.
//
// Rechenzeit: in kleinen Scheiben (budget je Aufruf, im Spiel Millisekunden je Tick); die Breite der Suche passt sich der
// gemessenen Rechenleistung an. Gerechnet wird auf dem Gerät, das die Eingaben schickt – sie gehen wie jede andere an den
// Host, der Plan bleibt also für alle gleich, auch wenn er auf einem schnelleren Gerät gründlicher ist.

import { botCmd, newAutoBrain, type BotBrain, type BotContext } from './ai';
import {
  BTN_BRAKE,
  BTN_DRIFT,
  BOX_RADIUS,
  BTN_GAS,
  BTN_ITEM,
  CHARACTERS,
  EV_FALL,
  EV_FLAT,
  EV_HIT,
  EV_WALL,
  FLAG_AIR,
  HAZARD_RADIUS,
  KART_RADIUS,
  OIL_RADIUS,
  TIRE_RADIUS,
  TOP_RADIUS,
  TURBO_AT,
  TURBO_TICKS,
  V_BOOST,
  V_MAX,
  autoCalcLeft,
  bankGrip,
  copyState,
  forwardSpeed,
  hitKart,
  newState,
  turboStage,
  stepKart,
  springEvent,
  type Cmd,
  type KartState,
  type StepEnv,
} from './sim';
import { GLIDE_SINK, SPRING_PERFECT, TAP_WINDOW } from './mechanics';
import { SURFACES } from './surface';
import { EDGE_GLIDE, TRACK, addProgress, curvSeen, hazardLat, proj, projectOnTrack, rightX, rightZ, segDelta, walk, type Track } from './track';
import { THING_OIL, THING_TIRE, THING_TOP } from '../net/protocol';

/** Länge eines Suchschritts (Ticks): so oft darf die Steuerung wechseln. */
const MACRO = 10;
/** So weit schaut die Suche voraus (Schritte: zehn Sekunden). */
const WINDOW = 60;
/** Auf eine Abweichung vom Profi legt er sich erst fest, wenn die Suche so viele Schritte weiter ist (fünf Sekunden). */
const LOOK = 30;
/**
 * Rechenphase: Der Profi fährt nur diesen Anteil davon fest; danach darf der Planer schon abweichen, sobald seine Suche
 * weit genug voraus ist (zum Ende der angezeigten Rechenphase steht dann der ganze Plan). So driftet er früher los.
 */
const CALC_SHARE = 0.66;
/** Nachbessern: neu gesucht wird ab diesem Anteil der restlichen Plan-Schritte voraus (siehe refine). */
const REFINE = 0.35;
/** Fehlen der Suche so viele Schritte Vorausschau (nach einem Neustart), rechnet sie doppelt so schnell nach vorn. */
const CATCH_UP = 20;
/** So viele Schritte fährt beim (Neu-)Start sofort der Profi, während dahinter gesucht wird. */
const LEAD = 2;
/**
 * Nachlauf: So viele Schritte über das Ende des Autopiloten hinaus rechnet die Suche noch mit dem Profi weiter (er steht
 * für den, der danach fährt) – Stürze, Treffer und Bande dort zählen in der Bewertung mit. Sonst holte der Plan in seinen
 * letzten Schritten noch Meter heraus, auch wenn das Kart dabei so schnell auf eine Kante zufährt, dass es gleich danach
 * hinunterfällt.
 */
const TAIL = 12;
/** Nachlauf: So tief unter der Fahrbahn (m) gilt ein Kart in der Luft als abgestürzt (siehe sinking). */
const SINK = 2;
/**
 * Breite der Suche: anfangs beam; danach so viel, wie das Gerät schafft (gemessen an den Schritten je Tick, wenn die Suche
 * an die Grenze ihrer Rechenzeit kommt) – zwischen min und max. rate: geschätzte Schritte je Tick, solange nichts gemessen ist.
 */
export const PLAN = { beam: 32, min: 6, max: 128, rate: 1200 };
/**
 * Die Fortsetzung des Profis wird nur für die vorderen PROFI_SHARE der Verläufe gerechnet: Sie kostet so viel wie fünf bis
 * acht einfache Steuerungen, und weiter hinten bringt sie kaum etwas (die geschützten Verläufe stehen vorn).
 */
const PROFI_SHARE = 0.1;
/** Kosten eines Verlaufs je Stufe in Schritten (ACTIONS je MACRO Ticks, dazu anteilig der Profi mit seiner Vorausschau). */
const NODE_COST = 9 * MACRO + 80 * PROFI_SHARE;
/** Über so viele Ticks wird die Lenkung zu Beginn eines Schritts übergeblendet (weich, nie ruckartig). */
const BLEND = 4;
/**
 * Steuerungen: Lenkung (−1 … 1, rechts positiv), Tasten – und ob der Drift im ersten Tick kurz gelöst wird (true) bzw. ob es
 * eine Turbo-Kette ist (2, siehe macroCmd: im Drift effizient laden, genau bei Stufe 1 lösen, gleich zur Seite der Lenkung
 * neu ansetzen – so reiht er Turbo an Turbo, in langen Kurven zur selben Seite, auf breiter Strecke im Zickzack). Im Drift
 * lädt Lenken in die Driftrichtung ab 0,35 doppelt so schnell; 0,45 dreht dabei deutlich weniger als voller Einschlag.
 * (Lenken ohne Drift in halben Stufen wählte er fast nie – die Rechenzeit steckt besser in den Drift-Varianten.)
 */
const ACTIONS: readonly (readonly [number, number, boolean | 2])[] = [
  [-1, BTN_GAS, false],
  [1, BTN_GAS, false],
  [0, BTN_GAS, false],
  [-1, BTN_GAS | BTN_DRIFT, false],
  [-0.45, BTN_GAS | BTN_DRIFT, false],
  [0.45, BTN_GAS | BTN_DRIFT, false],
  [1, BTN_GAS | BTN_DRIFT, false],
  [-0.45, BTN_GAS | BTN_DRIFT, 2],
  [0.45, BTN_GAS | BTN_DRIFT, 2],
  [0, BTN_BRAKE, false],
];
/** Turbo-Kette: so stark in die Driftrichtung lenken, solange sie lädt (ab 0,35 lädt es doppelt so schnell). */
const HOLD = 0.45;
/** Steuerung „wie der Profi“ (eigener Eintrag nach ACTIONS). */
const PROFI = ACTIONS.length;
/**
 * Trampolin: wie der Profi, aber mit einem frischen Drift-Tipp im zweiten Tick des Schritts (im ersten losgelassen, danach
 * wieder los) – das Timing beim Aufprall (mechanics.ts: TAP_WINDOW, 13 Ticks, länger als ein Schritt: Einer der Tipps
 * trifft immer). Nur gesucht, wo ein Trampolin nah ist (trampSoon).
 */
const TAP = PROFI + 1;
/** So weit voraus (m, dazu der Weg eines Schritts) sucht trampSoon nach einem Trampolin. */
const TAP_LOOK = 8;

// Bewertung (Meter Fortschritt gleichwertig)
const W_SPEED = 0.35;
/** So viel (Meter) ist eine Item-Kiste wert, die er unterwegs einsammelt (nur ohne Item in der Hand). */
const W_BOX = 15;
/** Gewicht des Werts von Drift-Ladung und Schub (siehe turboValue). */
const W_TURBO = 0.7;
const W_WALL = 40;
/**
 * Bande im Flug (Sprung, Schweben unter Wasser, geringe Schwerkraft): Dort lässt sich nicht mehr gegensteuern – der Stoß
 * ist schon beim Absprung entschieden, und die Suche sähe ihn sonst gern als Lenkhilfe (die Bande dreht das Kart in
 * Fahrtrichtung). Er kostet deshalb mehr.
 */
const W_WALL_AIR = 60;
/**
 * Trampolin: je perfekt getimtem Federn so viel (m) gutgeschrieben. Meist zahlt es sich ohnehin aus (Schub); wo nicht – in
 * einer Kette erneuert erst das letzte Federn den Schub –, entscheidet es den Gleichstand: Der Autopilot timt dann trotzdem.
 */
const W_SPRING = 1;
const W_SPIN = 40;
const W_FALL = 600;
const W_NEAR = 15;
const W_STEER = 0.15;
/**
 * Vorausschau: Wer schneller ist, als die Kurven voraus erlauben (Kurventempo plus Bremsweg dorthin, wie beim Profi
 * gerechnet), bekommt je (m/s)² zu viel W_OVER abgezogen. Kurvengriff: A_LAT (wie sim.ts) mal CORNER (im Drift etwas mehr).
 */
const W_OVER = 1.2;
const A_LAT = 31;
const CORNER = 1.25;
const DECEL = 34;
/**
 * Gleitflug: Je Meter, der beim Sinken ohne Aufwind bis zur Landung fehlen würde, W_GLIDE abziehen – und je Meter zu nah
 * am Rand des Flugkorridors (ab GLIDE_MARGIN innerhalb). Sonst sähe die Suche die Höhe nicht: Wer den Aufwind auslässt,
 * ist eine Weile schneller und merkt erst an der Landekante, dass er nicht mehr hinaufkommt.
 */
const W_GLIDE = 30;
const GLIDE_MARGIN = 1.5;
/**
 * Andere Karts (zweimal je Schritt geprüft, Mitte zu Mitte): näher als NEAR (fast Berührung) kostet W_NEAR, näher als
 * CLOSE ein wenig (W_CLOSE) – so überholt er mit etwas Luft, wo Platz ist, und eng nur, wo es sich lohnt.
 */
const NEAR = 2.3;
const CLOSE = 2.9;
const W_CLOSE = 2;
/** Wie lange (s) die Querbewegung eines anderen Karts in die Vorausschätzung eingeht (danach bleibt es in seiner Spur). */
const LAT_AHEAD = 0.5;
/**
 * Warmstart: War die Abweichung klein (ein Rempler – weniger als WARM_POS m bzw. WARM_V m/s, kein Dreher), fährt er nach dem
 * Neustart seinen bisherigen Plan weiter (neu nachgerechnet), bis die neue Suche weit genug voraus ist – statt den Profi
 * fahren zu lassen, der dem Gegner nicht ausweicht (sonst: Rempler, Neustart, Profi, Rempler …).
 */
const WARM_POS = 2;
/** So viele Ticks am Stück darf er im Gedränge Rempler übernehmen, statt neu zu planen (siehe cmd). */
const TOLERATE = 60;
/** Gedränge: ein anderes Kart so nah (Mitte zu Mitte, m). */
const CONTACT = 2.3;
const WARM_V = 6;
/** Ab so viel Abweichung vom Erwarteten (m bzw. m/s) wird neu geplant. */
const OFF_POS = 0.25;
const OFF_V = 1;
/** Alle so viele Ticks wird nachgesehen, wo die anderen Karts und die Dinge auf der Strecke gerade sind. */
const OBSERVE = 5;

/** Ein Ding auf der Strecke, in das man nicht hineinfahren will (Ölfleck, Rollreifen, Brummkreisel). */
export interface Obstacle {
  x: number;
  y: number;
  z: number;
  /** Tempo (m/s; Ölflecken liegen still). */
  vx: number;
  vz: number;
  /** Treffer, wenn so nah (m, waagrecht) und höchstens reach (m) darüber oder darunter. */
  r: number;
  reach: number;
}

/** Die Dinge auf der Strecke (Host-Liste oder Spielstand) als Hindernisse für den Planer – wie hostGame sie prüft. */
export function obstacles(list: readonly { kind: number; x: number; y: number; z: number; vx: number; vz: number }[]): Obstacle[] {
  const out: Obstacle[] = [];
  for (const th of list) {
    if (th.kind === THING_OIL) out.push({ x: th.x, y: th.y, z: th.z, vx: 0, vz: 0, r: OIL_RADIUS, reach: 0.6 });
    else if (th.kind === THING_TIRE) out.push({ x: th.x, y: th.y - 0.6, z: th.z, vx: th.vx, vz: th.vz, r: KART_RADIUS + TIRE_RADIUS, reach: 1.5 });
    else if (th.kind === THING_TOP) out.push({ x: th.x, y: th.y - 0.6, z: th.z, vx: th.vx, vz: th.vz, r: TOP_RADIUS, reach: 2 });
  }
  return out;
}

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
  /** Stürze bis hierher. */
  falls: number;
  /** Treffer (Dreher, Plätten) und Bandenstöße bis hierher. */
  hits: number;
  walls: number;
  /** Folgt (bis hierher) dem Plan von vor dem letzten Neustart (Warmstart, siehe carry). */
  warm: boolean;
  /** Hat (bis hierher) ein Item bzw. eine Kiste eingesammelt – weitere Kisten zählen nicht mehr. */
  got: boolean;
  /** Vorschlag der Hilfssuche (siehe acceptSuggestion), hier nachgerechnet. */
  ext?: boolean;
}

/** Wie viel Suche ein Aufruf machen darf: Millisekunden (im Spiel) oder Zahl der simulierten Schritte (Tests – wiederholbar). */
export interface PlanBudget {
  ms?: number;
  steps?: number;
}

/** So lange (Ticks) darf das Kart stehen, bevor es sich wie der Profi befreit – und so lange höchstens (siehe AutoPilot). */
const STUCK_TICKS = 90;
const RESCUE_TICKS = 240;

/** Notausgang (siehe escape): so viele Schritte je Steuerung, davon so viele mit ihr (danach der Profi). */
const ESCAPE_STEPS = 15;
const ESCAPE_HOLD = 3;
/** Rechenphase: Treffer und Bande des Profis bis so viele Schritte nach ihrem Ende führen zum Notausgang (siehe harmSoon). */
const HARM_AHEAD = 3;

/** Laufende Nummer der Pläne (über alle Planer hinweg – so passt ein alter Vorschlag nie zu einem neuen Plan). */
let epochs = 0;

/** Vorausgeschätzte Spur eines anderen Karts (siehe observe). */
interface Lane {
  seg: number;
  lat: number;
  vl: number;
  v: number;
  y: number;
}

/**
 * Hilfssuche (Web Worker, plannerWorker.ts): Sie spiegelt den Planer – bekommt jeden Neustart, jede Beobachtung und jeden
 * festgelegten Schritt mitgeteilt –, sucht mit der vollen Rechenzeit eines eigenen Prozessorkerns weiter und schlägt ihren
 * besten Verlauf vor. Der Planer rechnet den Vorschlag selbst nach (dieselbe Physik, dieselben Eingaben, also genau
 * dasselbe Ergebnis) und nimmt ihn in seine Suche auf; ist er besser, wird er gefahren. Fehlt die Hilfe, ändert sich nichts.
 */
export type HelpMsg =
  | {
      type: 'start';
      epoch: number;
      track: number;
      slot: number;
      s: KartState;
      time: number;
      hostTick: number;
      ticks: number;
      speed: number;
      calcTicks: number;
      carry: number[] | null;
    }
  | { type: 'observe'; lanes: Lane[]; lanesAt: number; obs: Obstacle[]; obsAt: number; boxAvail: number }
  | { type: 'commit'; depth: number; act: number }
  | { type: 'stop' };

/** Vorschlag der Hilfssuche: ab der festgelegten Stufe from die Steuerungen je Stufe; epoch = zu welchem Plan. */
export interface HelpSuggestion {
  epoch: number;
  from: number;
  acts: number[];
  score: number;
}

export class AutoPlanner {
  private root: Node | null = null;
  /** Die schon festgelegten Knoten (Stufe → Knoten) und die Verläufe der Suche (alle auf derselben Stufe). */
  private fixed: Node[] = [];
  private frontier: Node[] = [];
  private next: Node[] = [];
  private cursor = 0;
  /** Ticks seit dem Start des Plans; Rennzeit und Host-Tick beim Start; so viele Ticks hält der Autopilot; Tempo-Faktor. */
  private tick = 0;
  private time0 = 0;
  private hostTick0 = 0;
  private end = 0;
  private speed = 1;
  /** Bis zu dieser Stufe fährt der Profi (Rechenphase): dort wird nichts anderes gesucht. */
  private calc = LEAD;
  /** Bis zu dieser Stufe soll die Suche zum ersten Mal bis zum Ende reichen (Ende der angezeigten Rechenphase). */
  private calcEnd = LEAD;
  /** Breite der Suche für die nächste Stufe; geschätzte Rechenleistung (Schritte je Tick, über Neustarts hinweg). */
  private beam = PLAN.beam;
  private rate = PLAN.rate;
  /** Was der Plan für jetzt erwartet (jeden Tick mitgerechnet, mit genau den Eingaben, die gefahren werden). */
  private readonly expect = newState();
  /** Die anderen Karts zuletzt (Spur, Tempo, wann gesehen) und ihre vorausgeschätzten Orte je Planticks. */
  private lanes: Lane[] = [];
  private lanesAt = 0;
  private readonly othersCache = new Map<number, KartState[]>();
  /** Ölflecken, Rollreifen, Brummkreisel (wann gesehen). */
  private obs: Obstacle[] = [];
  /** Welche Item-Kisten gerade stehen (Bit je Kiste). */
  private boxAvail = -1;
  private obsAt = 0;
  /** Warmstart: die Steuerungen des alten Plans je Stufe des neuen (carry: beim Abweichen gemerkt, für den nächsten start). */
  private warmActs: number[] | null = null;
  private carry: number[] | null = null;
  /**
   * Nachbessern (siehe refine): der fertige Plan, solange dahinter neu gesucht wird (null = es wird nicht nachgebessert),
   * und bis zu welchem Tick die neue Suche fertig sein soll.
   */
  private refining: Node | null = null;
  private refineBy = 0;
  /**
   * Hilfssuche: Nachrichten an sie (null = keine Hilfe angebunden); Nummer des laufenden Plans; als Hilfssuche selbst: so
   * viele Suchaufrufe zählen wie ein Tick (für die Suchbreite), und bis zu welcher Stufe zuletzt vorgeschlagen wurde.
   */
  out: HelpMsg[] | null = null;
  private epoch = 0;
  callsPerTick = 1;
  private suggestedAt = -1;
  /** Im Gedränge übernommene Abweichungen am Stück; ob seit dem letzten Neuplanen welche übernommen wurden (siehe cmd). */
  private tolerated = 0;
  private shifted = false;
  private suggestedScore = -Infinity;
  private readonly env: StepEnv = { canDrive: true, speedFactor: 1, time: 0 };
  private readonly brainTpl: BotBrain;
  /** Für Tests und Anzeige: so oft wurde (neu) geplant, so viele Schritte simuliert, Stand der Suche. */
  readonly stats = { plans: 0, restarts: 0, steps: 0, depth: 0, done: false, best: 0, helped: 0, helpedBest: 0 };

  constructor(readonly slot: number) {
    this.brainTpl = newAutoBrain(slot);
  }

  /**
   * Neu planen ab diesem Stand: Rennzeit time, Host-Tick hostTick, so viele Ticks hält der Autopilot noch (ticks),
   * Tempo-Faktor speed; die ersten calcTicks fährt der Profi (Rechenphase – mindestens LEAD Schritte).
   */
  start(s: KartState, time: number, hostTick: number, ticks: number, speed: number, calcTicks: number): void {
    this.epoch = ++epochs;
    this.out?.push({ type: 'start', epoch: this.epoch, track: TRACK.index, slot: this.slot, s: copyState(newState(), s), time, hostTick, ticks, speed, calcTicks, carry: this.carry });
    this.suggestedAt = -1;
    this.suggestedScore = -Infinity;
    this.root = { s: copyState(newState(), s), parent: null, depth: 0, act: 2, steer: 0, prog: 0, cost: 0, score: 0, cmds: null, brain: { ...this.brainTpl }, profiFrom: 0, falls: 0, hits: 0, walls: 0, warm: this.carry !== null, got: s.item !== 0 || s.roulette > 0, mid: [s.x, s.y, s.z, s.seg] };
    this.warmActs = this.carry;
    this.carry = null;
    this.refining = null;
    this.shifted = false;
    this.tolerated = 0;
    this.time0 = time;
    this.hostTick0 = hostTick;
    this.end = Math.max(MACRO, ticks);
    this.speed = speed;
    this.calcEnd = Math.max(LEAD, Math.ceil(calcTicks / MACRO));
    this.calc = Math.max(LEAD, Math.ceil((calcTicks * CALC_SHARE) / MACRO));
    this.beam = PLAN.beam;
    this.tick = 0;
    this.lanes = [];
    this.othersCache.clear();
    this.obs = [];
    copyState(this.expect, s);
    // Die ersten LEAD Schritte stehen sofort fest (der Profi – oder beim Warmstart der alte Plan): So hat die Suche Vorsprung.
    this.fixed = [this.root];
    let n = this.root;
    for (let d = 0; d < LEAD; d++) this.fixed.push((n = this.expand(n, this.warmAct(n))));
    this.frontier = [n];
    this.next = [];
    this.cursor = 0;
    this.stats.plans++;
    this.stats.depth = n.depth;
    this.stats.done = false;
  }

  get active(): boolean {
    return this.root !== null;
  }

  /** Ist die Zeit des Plans abgelaufen (der Autopilot hält länger, als beim Start bekannt war)? */
  get ended(): boolean {
    return this.root !== null && this.tick >= this.end;
  }

  stop(): void {
    if (this.root) this.out?.push({ type: 'stop' });
    this.root = null;
    this.carry = null;
    this.refining = null;
    this.fixed = [];
    this.frontier = [];
    this.next = [];
  }

  /** Wo die anderen Karts und die Dinge auf der Strecke gerade sind (alle OBSERVE Ticks aufgerufen). */
  observe(others: readonly KartState[], things: readonly Obstacle[], boxes = -1): void {
    this.boxAvail = boxes;
    const t = TRACK;
    this.lanes = others
      .filter((o) => o.respawn === 0)
      .map((o) => {
        projectOnTrack(t, o.x, o.z, o.seg);
        const vl = o.vx * rightX(t, proj.seg) + o.vz * rightZ(t, proj.seg);
        return { seg: proj.seg, lat: proj.lat, vl, v: Math.max(0, forwardSpeed(o)), y: o.y - t.py[proj.seg] };
      });
    this.lanesAt = this.tick;
    this.othersCache.clear();
    this.obs = things.slice();
    this.obsAt = this.tick;
    this.out?.push({ type: 'observe', lanes: this.lanes.map((l) => ({ ...l })), lanesAt: this.lanesAt, obs: this.obs.map((o) => ({ ...o })), obsAt: this.obsAt, boxAvail: this.boxAvail });
  }

  // --- Hilfssuche ---------------------------------------------------------------------------------------------------

  /** Als Hilfssuche: eine Nachricht des Planers nachvollziehen. */
  help(m: HelpMsg): void {
    if (m.type === 'start') {
      this.carry = m.carry;
      this.start(m.s, m.time, m.hostTick, m.ticks, m.speed, m.calcTicks);
      this.epoch = m.epoch;
    } else if (m.type === 'observe') {
      this.lanes = m.lanes;
      this.lanesAt = m.lanesAt;
      this.obs = m.obs;
      this.obsAt = m.obsAt;
      this.boxAvail = m.boxAvail;
      this.othersCache.clear();
    } else if (m.type === 'commit') this.commitExternal(m.depth, m.act);
    else this.stop();
  }

  /** Als Hilfssuche: Der Planer hat für Stufe depth die Steuerung act festgelegt – dem folgen, die Suche dahinter behalten. */
  private commitExternal(depth: number, act: number): void {
    if (!this.root || this.fixed[depth] || !this.fixed[depth - 1]) return;
    const parent = this.fixed[depth - 1];
    this.tick = (depth - 1) * MACRO;
    let n: Node | null = null;
    for (const list of [this.frontier, this.next]) {
      for (const x of list) {
        let p: Node | null = x;
        while (p && p.depth > depth) p = p.parent;
        if (p && p.parent === parent && p.act === act) {
          n = p;
          break;
        }
      }
      if (n) break;
    }
    if (n) {
      this.fixed[depth] = n;
      this.prune(n);
    } else {
      n = this.expand(parent, act);
      this.fixed[depth] = n;
      this.frontier = [n];
      this.next = [];
      this.cursor = 0;
    }
  }

  /** Als Hilfssuche: weitersuchen (budget) und, wenn sich etwas getan hat, den besten Verlauf vorschlagen. */
  think(budget: PlanBudget): HelpSuggestion | null {
    if (!this.root) return null;
    this.search(budget);
    const best = this.bestLeaf();
    if (!best) return null;
    if (best.depth <= this.suggestedAt && best.score <= this.suggestedScore) return null;
    this.suggestedAt = best.depth;
    this.suggestedScore = best.score;
    const from = this.fixed.length - 1;
    const acts: number[] = [];
    for (let n: Node | null = best; n && n.depth > from; n = n.parent) acts.push(n.act);
    acts.reverse();
    return { epoch: this.epoch, from, acts, score: best.score };
  }

  /**
   * Vorschlag der Hilfssuche aufnehmen: vom festgelegten Teil aus nachrechnen und – reicht er bis zur Tiefe der eigenen
   * Suche – als Verlauf in sie einreihen (geschützt). Passt er nicht mehr (anderer Plan, anders festgelegt), verfällt er.
   */
  acceptSuggestion(sug: HelpSuggestion): void {
    if (!this.root || sug.epoch !== this.epoch || this.frontier.length === 0 || !this.fixed[sug.from]) return;
    const fd = this.frontier[0].depth;
    const m = this.fixed.length - 1;
    let n: Node = this.fixed[sug.from];
    for (let i = 0; i < sug.acts.length && n.depth < fd; i++) {
      const d = sug.from + 1 + i;
      if (d <= m) {
        if (this.fixed[d].act !== sug.acts[i]) return;
        n = this.fixed[d];
      } else {
        n = this.expand(n, sug.acts[i]);
        n.ext = true;
      }
    }
    // (Reicht er nicht ganz so weit, mit dem Profi auffüllen.)
    while (n.depth < fd && fd - n.depth <= 3) {
      n = this.expand(n, PROFI);
      n.ext = true;
    }
    if (n.depth === fd && n.ext) {
      this.frontier.push(n);
      this.stats.helped++;
      const best = this.bestLeaf();
      if (best === n) this.stats.helpedBest++;
    }
  }

  /**
   * Eingabe für den nächsten Tick, oder null, wenn das Kart nicht mehr da ist, wo der Plan es erwartet (Rempler, Treffer,
   * Korrektur) – dann neu planen (start). Sucht im Rahmen von budget weiter und legt am Anfang jedes Schritts fest, was
   * jetzt gefahren wird.
   */
  cmd(s: KartState, budget: PlanBudget, contact = false): Cmd | null {
    if (!this.root || this.tick >= this.end) return null;
    const e = this.expect;
    if (this.tick > 0) {
      const dv = Math.hypot(e.vx - s.vx, e.vz - s.vz, e.vy - s.vy);
      const dp = Math.hypot(e.x - s.x, e.z - s.z, e.y - s.y);
      // (Im Gedränge – ein anderes Kart berührt dieses gerade – schiebt jeder Rempler das Kart ein wenig vom Plan. Statt
      // jedes Mal neu zu planen (dann führe zu Beginn wieder der Profi, der dem Gegner nicht ausweicht), wird ein kleiner
      // Versatz übernommen und der Plan weitergefahren – höchstens TOLERATE Ticks am Stück.)
      // (Ist das Gedränge vorbei, wird einmal neu geplant – mit dem alten Plan als Warmstart –, damit die Suche wieder vom
      // wirklichen Stand ausgeht.)
      const off = dp > OFF_POS || dv > OFF_V || s.spin !== e.spin || s.respawn !== e.respawn;
      const same = s.spin === e.spin && s.respawn === e.respawn && dp < WARM_POS && dv < WARM_V;
      if (off && contact && same && this.tolerated < TOLERATE) {
        this.tolerated++;
        this.shifted = true;
        copyState(e, s);
      } else if (off || (this.shifted && !contact)) {
        this.shifted = false;
        this.tolerated = 0;
        this.carry = same ? this.planAhead() : null;
        return null;
      } else this.tolerated = 0;
    }
    const j = Math.floor(this.tick / MACRO);
    const k = this.tick % MACRO;
    this.search(budget);
    if (k === 0 && !this.fixed[j + 1]) {
      let leaf = this.choose(j);
      // (Stürzt jeder Verlauf der fertigen Suche, hat sie sich verrannt – meist hat sie den Weg ohne Sturz früh verworfen,
      // weil er eine Weile langsamer aussah. Dann wie unten: der Profi fährt, dahinter beginnt die Suche von hier aus neu.)
      const lost = leaf !== null && leaf.falls > this.fixed[j].falls && this.deep(j);
      // (Notfall: Stürzte der Profi bzw. der alte Plan, bevor die Suche weit genug ist, um abzuweichen – in der
      // Rechenphase endet sie sofort, und von hier aus wird mit allen Steuerungen gesucht; sonst gilt der beste Verlauf
      // ohne Sturz, auch wenn er noch nicht weit reicht.)
      let calcOff = false;
      let escape: Node | null = null;
      if (leaf && !lost && leaf.falls > this.fixed[j].falls) {
        if (this.calc > j + 1) {
          this.calc = j + 1;
          calcOff = true;
          escape = this.escape(j);
        } else {
          const safe = this.safest(j);
          if (safe) leaf = safe;
          else {
            escape = this.escape(j);
            calcOff = true;
          }
        }
      } else if (leaf && !lost && this.calc > j + 1 && this.harmSoon(leaf, j)) {
        // (Ebenso, wenn der Profi in der Rechenphase gleich getroffen wird oder an die Bande prallt – bevor die Suche von
        // ihm abweichen darf: Rechenphase beenden, Notausgang.)
        this.calc = j + 1;
        calcOff = true;
        escape = this.escape(j);
      }
      if (leaf && leaf.depth > j && !lost && !calcOff) {
        let n: Node = leaf;
        while (n.depth > j + 1) n = n.parent!;
        this.fixed[j + 1] = n;
        this.prune(n);
        this.out?.push({ type: 'commit', depth: j + 1, act: n.act });
      } else {
        // Die Suche liegt zurück (oder hat sich verrannt): einen Schritt wie der Profi (bzw. der alte Plan), dahinter von
        // vorn suchen. Hat sie sich verrannt, den nächsten Schritt des Verlaufs, in dem der Sturz am spätesten käme – das
        // lässt der neuen Suche die meiste Zeit für einen Ausweg.
        if (lost) this.stats.restarts++;
        const late = lost ? this.latestFall(j) : escape;
        const n = late ?? this.expand(this.fixed[j], lost ? PROFI : this.warmAct(this.fixed[j]));
        this.fixed[j + 1] = n;
        this.out?.push({ type: 'commit', depth: j + 1, act: n.act });
        this.frontier = [n];
        this.next = [];
        this.cursor = 0;
      }
    }
    const node = this.fixed[j + 1];
    const c = node.cmds ? node.cmds[k] : macroCmd(node.act, node.parent ? node.parent.steer : 0, k, s);
    // Mitrechnen, was diese Eingabe bewirkt – genau wie in der Suche.
    this.simStep(e, c, this.tick);
    this.tick++;
    return c;
  }

  /**
   * Welcher Verlauf wird ab Stufe j gefahren: der beste, wenn die Suche weit genug voraus ist – sonst der alte Plan (nach
   * einem Rempler, solange er nicht stürzt) oder der des Profis.
   */
  private choose(j: number): Node | null {
    if (this.refining) {
      // Beim Nachbessern fährt er den fertigen Plan weiter (in der neuen Suche nachgerechnet). Ist die neue Suche noch
      // nicht bis hierher gekommen, gilt der fertige Plan wieder allein.
      const fd = this.frontier.length > 0 ? this.frontier[0].depth : 0;
      // (Nur, solange der nachgerechnete Plan nicht stürzt – nachgerechnet kann er anders ausgehen, wenn sich die
      // Vorhersage der anderen Karts inzwischen geändert hat; dann gilt der fertige Plan, wie er gerechnet war.)
      if (fd > j + 1) for (const n of this.frontier) if (n.warm && n.falls <= this.fixed[j].falls) return n;
      this.frontier = [this.refining];
      this.next = [];
      this.cursor = 0;
      this.refining = null;
    }
    if (this.deep(j)) return this.bestLeaf();
    for (const n of this.frontier) if (n.warm && n.falls <= this.fixed[j].falls) return n;
    return this.safeLeaf(j);
  }

  /** Warmstart: die Steuerung des alten Plans für den Schritt nach n (sonst die des Profis). */
  private warmAct(n: Node): number {
    const w = this.warmActs;
    return n.warm && w && n.depth < w.length ? w[n.depth] : PROFI;
  }

  /**
   * Der Plan ab jetzt als Steuerungen je MACRO Ticks ab diesem Tick (für den Warmstart): das Festgelegte und der Verlauf,
   * der gefahren würde – je neuer Stufe die alte, in der ihre Mitte liegt.
   */
  private planAhead(): number[] | null {
    const j = Math.floor(this.tick / MACRO);
    const leaf = this.choose(j) ?? this.fixed[j + 1] ?? null;
    if (!leaf || leaf.depth <= j) return null;
    const acts: number[] = [];
    for (let n: Node | null = leaf; n && n.depth > j; n = n.parent) acts.push(n.act);
    acts.reverse();
    const out: number[] = [];
    for (let d = 1; ; d++) {
      const i = Math.floor((this.tick + (d - 0.5) * MACRO) / MACRO) - j;
      if (i >= acts.length) break;
      out.push(acts[i]);
    }
    return out.length > 0 ? out : null;
  }

  /** Ist die Suche weit genug voraus, um ab Stufe j vom Profi abzuweichen (und nicht mehr in der Rechenphase)? */
  private deep(j: number): boolean {
    const fd = this.frontier.length > 0 ? this.frontier[0].depth : 0;
    return j + 1 > this.calc && fd >= Math.min(this.horizon(), j + 1 + LOOK);
  }

  /** Bis zu dieser Stufe soll die Suche jetzt reichen. */
  private maxDepth(): number {
    const j = Math.floor(this.tick / MACRO);
    // (Reicht die Vorausschau bis zum Ende, kommt der Nachlauf ganz dazu – er soll das Nachbessern nicht aufhalten.)
    const endD = Math.ceil(this.end / MACRO);
    const d = Math.min(endD, Math.max(this.calc, j + 1) + WINDOW);
    return d >= endD ? endD + TAIL : d;
  }

  /** Stufe, bis zu der die Suche höchstens rechnet: Ende des Autopiloten und Nachlauf (TAIL). */
  private horizon(): number {
    return Math.ceil(this.end / MACRO) + TAIL;
  }

  /** Suche fortsetzen, bis das Budget verbraucht oder die Vorausschau voll ist. */
  private search(budget: PlanBudget): void {
    const t0 = budget.ms !== undefined ? performance.now() : 0;
    let steps = 0;
    let cut = false;
    const maxDepth = this.maxDepth();
    const endD = Math.ceil(this.end / MACRO);
    // (Zweite Runde: steht der Plan, wird nachgebessert – siehe refine.)
    for (let round = 0; round < 2; round++) {
      if (round === 1 && (cut || !this.refine(maxDepth))) break;
      while (this.frontier.length > 0 && this.frontier[0].depth < maxDepth) {
        if ((budget.steps !== undefined && steps >= budget.steps) || (budget.ms !== undefined && performance.now() - t0 >= budget.ms)) {
          cut = true;
          break;
        }
        const parent = this.frontier[this.cursor];
        // (In der Rechenphase fährt der Profi – dort nur seine Fortsetzung. Sonst die des Profis nur für die vorderen
        // PROFI_SHARE der Verläufe: Sie ist teuer.)
        // (Im Nachlauf nach dem Ende des Autopiloten ebenso nur der Profi. Und immer für den Warmstart: Fährt er an dieser
        // Stelle wie der Profi, risse er sonst ab, sobald er nicht mehr vorn steht.)
        const only = parent.depth < this.calc || parent.depth >= endD;
        const withProfi = this.cursor < Math.ceil(this.frontier.length * PROFI_SHARE) || only || parent.warm;
        for (let a = only ? PROFI : 0; a <= (withProfi ? PROFI : PROFI - 1); a++) {
          this.next.push(this.expand(parent, a));
          steps += a === PROFI ? MACRO * 8 : MACRO;
        }
        // Trampolin in der Nähe: dazu der Profi mit einem Drift-Tipp (das Timing beim Aufprall).
        if (!only && trampSoon(parent.s)) {
          this.next.push(this.expand(parent, TAP));
          steps += MACRO * 8;
        }
        if (++this.cursor >= this.frontier.length) {
          this.frontier = select(this.next, this.fixed.length - 1, this.beam);
          this.next = [];
          this.cursor = 0;
          this.stats.depth = this.frontier[0]?.depth ?? this.stats.depth;
          if (this.frontier.length > 0 && this.frontier[0].depth >= maxDepth) this.refining = null;
          this.adapt();
        }
      }
    }
    // Rechenleistung nur messen, wenn die Suche an ihre Grenze kam.
    if (cut && steps > 0) this.rate = this.rate * 0.8 + steps * 0.2;
    this.stats.steps += steps;
    this.stats.done = this.refining !== null || (this.frontier.length > 0 && this.frontier[0].depth >= maxDepth);
    if (this.frontier.length > 0) this.stats.best = this.frontier[0].score;
  }

  /**
   * Suchbreite für die nächste Stufe: in der Rechenphase so, dass die Vorausschau zu ihrem Ende steht; nach einem Neustart
   * schmal, bis die Suche LOOK Schritte voraus ist; danach so breit, dass je MACRO Ticks eine Stufe fertig wird – fehlt
   * noch Vorausschau, bis zu doppelt so schnell (schmaler), bis sie wieder WINDOW Schritte reicht.
   */
  private adapt(): void {
    if (this.frontier.length === 0) return;
    const j = Math.floor(this.tick / MACRO);
    const fd = this.frontier[0].depth;
    const missing = Math.max(1, this.maxDepth() - fd);
    const rate = this.rate * this.callsPerTick;
    let beam: number;
    if (j + 1 <= this.calcEnd && fd < this.maxDepth()) beam = (rate * Math.max(MACRO, this.calcEnd * MACRO - this.tick)) / (missing * NODE_COST);
    else if (this.refining) beam = (rate * Math.max(MACRO, this.refineBy - this.tick)) / (missing * NODE_COST);
    else if (fd < j + 1 + LOOK) beam = PLAN.min * Math.max(1, Math.min(4, this.callsPerTick));
    else beam = (rate * MACRO * 0.85) / (NODE_COST * (1 + Math.min(1, (missing - 1) / CATCH_UP)));
    this.beam = Math.max(PLAN.min, Math.min(PLAN.max * Math.max(1, this.callsPerTick), Math.floor(beam)));
  }

  /**
   * Nachbessern: Steht der Plan bis zum Ende des Autopiloten (mehr Vorausschau geht nicht), wird die Rechenzeit nicht
   * verschenkt – ab einem Punkt ein gutes Drittel (REFINE) der restlichen Schritte weiter vorn auf dem Plan sucht er noch
   * einmal neu, so breit, dass er fertig ist, bevor das Kart dort ankommt. Der fertige Plan läuft in der neuen Suche als
   * Warmstart mit (geschützt); am Ende gilt, was besser ist. Bis dahin fährt er den fertigen Plan. true: es wird nachgebessert.
   */
  private refine(maxDepth: number): boolean {
    const j = Math.floor(this.tick / MACRO);
    const leaf = this.bestLeaf();
    const endD = Math.ceil(this.end / MACRO);
    if (this.out || this.refining || !leaf || leaf.depth < maxDepth || maxDepth < endD + TAIL || j + 1 <= this.calc || !this.fixed[j + 1]) return false;
    const ahead = Math.ceil((endD - j - 1) * REFINE);
    if (ahead < 3 || endD - (j + 1 + ahead) < 4) return false;
    let root: Node = leaf;
    while (root.depth > j + 1 + ahead) root = root.parent!;
    const w: number[] = [];
    for (let n: Node | null = leaf; n && n.depth > root.depth; n = n.parent) w[n.depth - 1] = n.act;
    this.warmActs = w;
    root.warm = true;
    this.refining = leaf;
    this.refineBy = (root.depth - 1) * MACRO;
    this.frontier = [root];
    this.next = [];
    this.cursor = 0;
    this.adapt();
    return true;
  }

  /** Ein Tick der Simulation: stepKart, dazu die Hindernisse und Dinge, die sonst der Host prüft. */
  private simStep(s: KartState, c: Cmd, tick: number): number {
    const env = this.env;
    env.canDrive = true;
    env.speedFactor = this.speed;
    env.time = this.time0 + tick;
    let ev = stepKart(s, c, env);
    const t = TRACK;
    if (s.respawn > 0) return ev;
    // Pendelnde Hindernisse – wie hostGame (stepItems): Host-Tick dieses Schritts.
    for (const h of t.hazards) {
      if (Math.abs(h.seg - s.seg) > 30 && Math.abs(h.seg - s.seg) < t.total - 30) continue;
      const lat = hazardLat(h, this.hostTick0 + tick);
      const hy = t.py[h.seg] + lat * t.bank[h.seg];
      if (Math.abs(s.y - hy) > 1.6) continue;
      const hx = t.px[h.seg] + rightX(t, h.seg) * lat;
      const hz = t.pz[h.seg] + rightZ(t, h.seg) * lat;
      if (Math.hypot(s.x - hx, s.z - hz) < HAZARD_RADIUS + KART_RADIUS && hitKart(s) !== 0) ev |= HIT_EV;
    }
    // Dinge auf der Strecke (Rollreifen und Brummkreisel fahren mit ihrem Tempo weiter, höchstens zwei Sekunden lang geschätzt).
    for (const o of this.obs) {
      const dt = Math.min(120, tick - this.obsAt) / 60;
      const ox = o.x + o.vx * dt;
      const oz = o.z + o.vz * dt;
      const dy = s.y - o.y;
      if (dy > o.reach || dy < -o.reach) continue;
      if (Math.hypot(s.x - ox, s.z - oz) < o.r && hitKart(s) !== 0) ev |= HIT_EV;
    }
    return ev;
  }

  /** Von parent aus MACRO Ticks mit Steuerung a fahren. */
  private expand(parent: Node, a: number): Node {
    const t = TRACK;
    const s = copyState(newState(), parent.s);
    let prog = parent.prog;
    let cost = parent.cost;
    let falls = parent.falls;
    let hits = parent.hits;
    let walls = parent.walls;
    let got = parent.got;
    let cmds: Cmd[] | null = null;
    let brain: BotBrain | null = null;
    const mid: [number, number, number, number] = [s.x, s.y, s.z, s.seg];
    if (a === PROFI || a === TAP) {
      cmds = [];
      brain = { ...(parent.brain ?? this.brainTpl) };
    }
    const t0 = parent.depth * MACRO;
    const tail = t0 >= this.end;
    let doom = 0;
    for (let k = 0; k < MACRO; k++) {
      const tick = t0 + k;
      let c: Cmd;
      if (brain && cmds) {
        const time = this.time0 + tick;
        const ctx: BotContext = { tick: this.hostTick0 + tick, time, place: 1, smoke: false };
        c = botCmd(s, brain, this.othersAt(tick), true, ctx);
        c = { steer: c.steer, buttons: c.buttons & (BTN_GAS | BTN_BRAKE | BTN_DRIFT) };
        // Drift-Tipp: im ersten Tick los, im zweiten gedrückt (frisch), danach wieder los.
        if (a === TAP) c.buttons = k === 1 ? c.buttons | BTN_DRIFT : c.buttons & ~BTN_DRIFT;
        cmds.push(c);
      } else c = macroCmd(a, parent.steer, k, s);
      const before = s.seg;
      const falling = s.respawn > 0;
      const ev = this.simStep(s, c, tick);
      prog = addProgress(t, prog, before, s.seg);
      if (ev & EV_WALL) {
        const w = (s.flags & FLAG_AIR) !== 0 ? W_WALL_AIR : W_WALL;
        cost += w;
        walls++;
        doom += w;
      }
      // (Ein Sturz: jedes Neuaufsetzen zählt – nicht jeder meldet EV_FALL, und das Kart steht danach oft weiter vorn.)
      if (((ev & EV_FALL) !== 0 || s.respawn > 0) && !falling) {
        cost += W_FALL;
        falls++;
        doom += W_FALL;
      }
      if (ev & (HIT_EV | EV_HIT | EV_FLAT)) {
        cost += W_SPIN;
        hits++;
        doom += W_SPIN;
      }
      if (springEvent(s) & SPRING_PERFECT) cost -= W_SPRING;
      if (!got && this.boxHere(s)) {
        got = true;
        cost -= W_BOX;
      }
      if (k === 3 || k === 7) cost += this.nearCost(s, tick);
      if (k === MACRO >> 1) {
        mid[0] = s.x;
        mid[1] = s.y;
        mid[2] = s.z;
        mid[3] = s.seg;
      }
    }
    const steer = cmds ? cmds[MACRO - 1].steer / 127 : ACTIONS[a][0];
    cost += Math.abs(steer - parent.steer) * W_STEER;
    const node: Node = { s, parent, depth: parent.depth + 1, act: a, steer, prog, cost, score: 0, cmds, brain, profiFrom: a === PROFI ? parent.profiFrom : parent.depth + 1, falls, hits, walls, warm: a === this.warmAct(parent) && parent.warm, got, mid };
    const v = Math.max(0, forwardSpeed(s));
    const over = Math.max(0, v - safeSpeed(s, v));
    node.score = prog * t.step - cost + v * W_SPEED - over * over * W_OVER - glideShort(s, v) * W_GLIDE + turboValue(s);
    if (tail) {
      // Nachlauf: Es zählt der Stand am Ende des Autopiloten – und ob das Kart danach stürzt, getroffen wird oder an die
      // Bande prallt (gezählt wird das nicht: Der Plan selbst tut es ja nicht; die Meter danach gehören dem, der dann fährt).
      // (Ein Sturz wird erst gemeldet, wenn das Kart tief genug gefallen ist – fliegt es schon unter der Fahrbahn, zählt er
      // gleich. Und im Gleitflug, wie viel mehr Höhe bis zur Landung fehlt als am Ende des Plans.)
      if (s.respawn === 0 && sinking(s) && ((parent.depth - 1) * MACRO < this.end || !sinking(parent.s))) doom += W_FALL;
      doom += Math.max(0, glideShort(s, v) - glideShort(parent.s, Math.max(0, forwardSpeed(parent.s)))) * W_GLIDE;
      node.prog = parent.prog;
      node.cost = parent.cost + doom;
      node.falls = parent.falls;
      node.hits = parent.hits;
      node.walls = parent.walls;
      node.got = parent.got;
      node.score = parent.score - doom;
    }
    return node;
  }

  /** Fährt das Kart hier durch eine Item-Kiste, die gerade steht (wie hostGame: stepItems)? */
  private boxHere(s: KartState): boolean {
    if (s.respawn > 0 || s.rocket > 0 || this.boxAvail === 0) return false;
    const t = TRACK;
    const ix = boxesNear(t);
    if (s.seg >= t.total) return false;
    for (let q = ix.at[s.seg], end = ix.at[s.seg + 1]; q < end; q++) {
      const i = ix.idx[q];
      if (i < 32 && ((this.boxAvail >>> i) & 1) === 0) continue;
      const b = t.boxes[i];
      if (Math.abs(s.y - b.y) <= 2.5 && Math.hypot(s.x - b.x, s.z - b.z) < BOX_RADIUS) return true;
    }
    return false;
  }

  /** Strafe für die Nähe zu anderen Karts im Plantick tick. */
  private nearCost(s: KartState, tick: number): number {
    let c = 0;
    for (const o of this.othersAt(tick)) {
      if (Math.abs(o.y - s.y) > 2) continue;
      const d = Math.hypot(o.x - s.x, o.z - s.z);
      if (d < NEAR) c += W_NEAR;
      else if (d < CLOSE) c += W_CLOSE;
    }
    return c;
  }

  /**
   * Die anderen Karts im Plantick tick: mit ihrem zuletzt gesehenen Tempo die Strecke entlang, jedes in seiner Spur (die
   * es eine halbe Sekunde lang noch mit seiner Querbewegung wechselt).
   */
  private othersAt(tick: number): KartState[] {
    const t = TRACK;
    const key = tick >> 2;
    const hit = this.othersCache.get(key);
    if (hit) return hit;
    const dt = Math.max(0, key * 4 - this.lanesAt) / 60;
    const list = this.lanes.map((l) => {
      const seg = walk(t, l.seg, Math.round((l.v * dt) / t.step));
      const lat = Math.max(-t.wh[seg], Math.min(t.wh[seg], l.lat + l.vl * Math.min(dt, LAT_AHEAD)));
      const o = newState();
      o.seg = seg;
      o.x = t.px[seg] + rightX(t, seg) * lat;
      o.z = t.pz[seg] + rightZ(t, seg) * lat;
      o.y = t.py[seg] + l.y;
      o.heading = Math.atan2(t.tx[seg], t.tz[seg]);
      o.vx = t.tx[seg] * l.v;
      o.vz = t.tz[seg] * l.v;
      return o;
    });
    this.othersCache.set(key, list);
    return list;
  }

  private bestLeaf(): Node | null {
    let best: Node | null = null;
    for (const n of this.frontier) if (!best || n.score > best.score) best = n;
    return best;
  }

  /**
   * Die geplante Bahn ab jetzt (für die Anzeige auf dem eigenen Bildschirm): Punkte je halben Schritt, je x, y, z,
   * Abschnitt – zuerst das schon Festgelegte, dann der Verlauf, der gefahren wird (in der Rechenphase der, den er gerade
   * für den besten hält: die Bahn wächst mit der Suche nach vorn). Leer, wenn nichts geplant ist.
   */
  path(out: number[]): number[] {
    out.length = 0;
    if (!this.root) return out;
    const j = Math.floor(this.tick / MACRO);
    const leaf = j + 1 <= this.calc ? this.bestLeaf() : (this.refining ?? this.choose(j));
    const chain: Node[] = [];
    // (Ohne den Nachlauf: Danach fährt nicht mehr der Autopilot.)
    const endD = Math.ceil(this.end / MACRO);
    for (let n: Node | null = leaf; n && n.depth > j; n = n.parent) if (n.depth <= endD) chain.push(n);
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

  /** Unter lauter stürzenden Verläufen der, in dem der erste Sturz nach Stufe j am spätesten kommt: sein Schritt j + 1. */
  private latestFall(j: number): Node | null {
    let best: Node | null = null;
    let at = -1;
    for (const n of this.frontier) {
      if (n.depth <= j + 1) continue;
      // (erster neuer Sturz: die früheste Stufe nach j, in der die Zahl der Stürze steigt)
      let f = Infinity;
      for (let x: Node | null = n; x && x.parent && x.depth > j; x = x.parent) if (x.falls > x.parent.falls) f = x.depth;
      if (f > at || (f === at && best && n.score > best.score)) {
        at = f;
        best = n;
      }
    }
    if (!best) return null;
    let n: Node = best;
    while (n.depth > j + 1) n = n.parent!;
    return n;
  }

  /**
   * Notausgang (der Profi bzw. jeder Verlauf der Suche stürzt, und die Suche ist zu kurz, um abzuweichen): jede Steuerung
   * ESCAPE_HOLD Schritte lang probieren, danach fährt der Profi weiter – der erste Schritt der Steuerung, mit der es nicht
   * oder am spätesten stürzt (bei Gleichstand die mit dem besten Stand am Ende).
   */
  private escape(j: number): Node {
    const base = this.fixed[j];
    let best: Node | null = null;
    let bestAt = -2;
    let bestScore = -Infinity;
    let bestAct = PROFI;
    for (let a = 0; a <= PROFI; a++) {
      const first = this.expand(base, a);
      let n = first;
      let at = first.falls > base.falls ? -1 : Infinity;
      for (let d = 1; d < ESCAPE_STEPS && at === Infinity; d++) {
        n = this.expand(n, d < ESCAPE_HOLD ? a : PROFI);
        if (n.falls > base.falls) at = d;
      }
      if (at > bestAt || (at === bestAt && n.score > bestScore)) {
        best = first;
        bestAt = at;
        bestScore = n.score;
        bestAct = a;
      }
    }
    // Bis die neue Suche weit genug ist, fährt er genau das Probierte weiter (als Warmstart: die Steuerung noch
    // ESCAPE_HOLD − 1 Schritte, danach der Profi) – nicht gleich wieder den Profi, dem der Notausgang ja ausweichen sollte.
    const w: number[] = new Array<number>(j + ESCAPE_HOLD).fill(PROFI);
    for (let d = j + 1; d < j + ESCAPE_HOLD; d++) w[d] = bestAct;
    this.warmActs = w;
    best!.warm = true;
    return best!;
  }

  /**
   * Wird der Verlauf leaf nach Stufe j getroffen (Dreher, Plätten) oder prallt er an die Bande, bevor die Suche nach der
   * Rechenphase noch ausweichen kann – bis HARM_AHEAD Schritte nach ihrem Ende, oder später, aber noch in Reichweite des
   * Notausgangs, wenn auch kein anderer Verlauf der Suche davonkommt (etwa weil der Profi schon zu einem Sprung angesetzt
   * hat, in dessen Flug sich nichts mehr ändern lässt)?
   */
  private harmSoon(leaf: Node, j: number): boolean {
    let at = Infinity;
    for (let n: Node | null = leaf; n && n.parent && n.depth > j; n = n.parent) if (n.hits > n.parent.hits || n.walls > n.parent.walls) at = n.depth;
    if (at <= this.calc + HARM_AHEAD) return true;
    if (at > j + ESCAPE_STEPS) return false;
    const base = this.fixed[j];
    for (const n of this.frontier) if (n.hits + n.walls <= base.hits + base.walls) return false;
    return true;
  }

  /** Der beste Verlauf ohne weiteren Sturz ab Stufe j (null, wenn jeder stürzt). */
  private safest(j: number): Node | null {
    let best: Node | null = null;
    for (const n of this.frontier) if (n.depth > j && n.falls <= this.fixed[j].falls && (!best || n.score > best.score)) best = n;
    return best;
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

/** Liegt ein Trampolin so nah voraus (TAP_LOOK m plus der Weg eines Schritts), dass in diesem Schritt ein Tipp zählen kann? */
function trampSoon(s: KartState): boolean {
  const t = TRACK;
  if (t.trampolines.length === 0 || s.seg >= t.total || s.respawn > 0) return false;
  const reach = Math.round((TAP_LOOK + (Math.hypot(s.vx, s.vz) * (MACRO + TAP_WINDOW)) / 60) / t.step);
  // (An Gabelungen in beide Wege – welchen er nimmt, entscheidet die Suche.)
  for (let i = 0, g = s.seg, f = -1; i <= reach; i++) {
    if (t.trampA[g] >= 0 || (f >= 0 && t.trampA[f] >= 0)) return true;
    if (f >= 0) f = t.next[f];
    if (t.fork[g] >= 0 && f < 0) f = t.fork[g];
    g = t.next[g];
  }
  return false;
}

/** Zusätzliches Ereignis der Planer-Simulation: ein Hindernis oder Ding hat das Kart erwischt. */
const HIT_EV = 1 << 30;

/**
 * So schnell darf das Kart jetzt höchstens sein, um jede Stelle voraus noch mit ihrem Kurventempo zu erreichen
 * (Bremsweg mit DECEL). Gerechnet auf der Hauptlinie ab dem eigenen Abschnitt (auf einer Abzweigung: die Abzweigung).
 */
function safeSpeed(s: KartState, v: number): number {
  const t = TRACK;
  if (s.seg >= t.total) return 99;
  const aLat = A_LAT * CORNER * (CHARACTERS[s.char] ?? CHARACTERS[0]).grip;
  const effs = curveEff(t);
  const reach = (v * v) / (2 * DECEL) + 20;
  let cap = 99;
  // (Schrittweise die Strecke entlang – walk(walk(i, a), b) = walk(i, a + b).)
  let i = s.seg;
  let at = 0;
  for (let d = 0; d <= reach; d += 3) {
    const n = Math.round(d / t.step);
    i = walk(t, i, n - at);
    at = n;
    const eff = effs[i];
    if (eff < 1e-4) continue;
    const vc = Math.sqrt(aLat / eff);
    cap = Math.min(cap, Math.sqrt(vc * vc + 2 * DECEL * Math.max(0, d - 3)));
  }
  return cap;
}

/** Je Strecke und Abschnitt: die Item-Kisten, die von dort aus erreichbar sind (höchstens 6 Abschnitte weg – wie hostGame). */
const boxCache = new WeakMap<Track, { at: Int32Array; idx: Int16Array }>();
function boxesNear(t: Track): { at: Int32Array; idx: Int16Array } {
  let ix = boxCache.get(t);
  if (ix) return ix;
  const lists: number[][] = [];
  let n = 0;
  for (let seg = 0; seg < t.total; seg++) {
    const l: number[] = [];
    for (let i = 0; i < t.boxes.length; i++) if (Math.abs(segDelta(t, t.boxes[i].seg, seg)) <= 6) l.push(i);
    lists.push(l);
    n += l.length;
  }
  const at = new Int32Array(t.total + 1);
  const idx = new Int16Array(n);
  let q = 0;
  for (let seg = 0; seg < t.total; seg++) {
    at[seg] = q;
    for (const i of lists[seg]) idx[q++] = i;
  }
  at[t.total] = q;
  ix = { at, idx };
  boxCache.set(t, ix);
  return ix;
}

/** Je Strecke: wie sehr jeder Abschnitt das Kurventempo begrenzt (Krümmung durch Griff aus Neigung und Belag). */
const effCache = new WeakMap<Track, Float64Array>();
function curveEff(t: Track): Float64Array {
  let a = effCache.get(t);
  if (a) return a;
  a = new Float64Array(t.total);
  for (let i = 0; i < t.total; i++) {
    const c = curvSeen(t, i);
    a[i] = Math.abs(c) / (bankGrip(t, i, c > 0 ? 1 : -1) * (SURFACES[t.surf[i]] ?? SURFACES[0]).grip);
  }
  effCache.set(t, a);
  return a;
}

/** Fliegt das Kart schon mehr als SINK Meter unter der Fahrbahn (es fällt, gemeldet wird der Sturz erst tiefer)? */
function sinking(s: KartState): boolean {
  if ((s.flags & FLAG_AIR) === 0 || s.respawn > 0) return false;
  const t = TRACK;
  projectOnTrack(t, s.x, s.z, s.seg);
  return s.y < t.py[proj.seg] + proj.lat * t.bank[proj.seg] - SINK;
}

/** Je Strecke: wie viele Abschnitte es von hier bis zum Ende der Flugstrecke sind (0 = keine Flugstrecke). */
const glideCache = new WeakMap<Track, Int16Array>();
function glideLeft(t: Track): Int16Array {
  let a = glideCache.get(t);
  if (a) return a;
  a = new Int16Array(t.edge.length);
  for (let i = 0; i < t.edge.length; i++) {
    if ((t.edge[i] & EDGE_GLIDE) === 0) continue;
    let j = i;
    let n = 0;
    while (n < 4000 && (t.edge[j] & EDGE_GLIDE) !== 0) {
      j = t.next[j];
      n++;
    }
    a[i] = n;
  }
  glideCache.set(t, a);
  return a;
}

/**
 * Über einer Flugstrecke: wie viele Meter Höhe bis zur Landung fehlen würden (ohne Aufwind, mit der Sinkrate des
 * Gleitflugs), dazu wie weit das Kart über den sicheren Teil des Korridors hinaus ist. 0 = alles gut bzw. keine Flugstrecke.
 */
function glideShort(s: KartState, v: number): number {
  const t = TRACK;
  if (s.seg >= t.edge.length || (t.edge[s.seg] & EDGE_GLIDE) === 0) return 0;
  const left = glideLeft(t)[s.seg];
  const land = walk(t, s.seg, left);
  const arrive = s.y - (GLIDE_SINK * left * t.step) / Math.max(10, v);
  projectOnTrack(t, s.x, s.z, s.seg);
  return Math.max(0, t.py[land] + 0.5 - arrive) + Math.max(0, Math.abs(proj.lat) - (t.wh[proj.seg] - GLIDE_MARGIN));
}

/**
 * Eingabe von Steuerung a im k-ten Tick eines Schritts – die Lenkung blendet von der vorigen herüber. driftDir: Drift des
 * Karts vor diesem Tick. Ein neuer Drift setzt erst an, wenn die Lenkung schon zur gewünschten Seite zeigt (sonst begänne
 * er beim Seitenwechsel noch zur alten Seite – die Richtung legt die Lenkung beim Ansetzen fest).
 */
function macroCmd(a: number, from: number, k: number, s: KartState): Cmd {
  // (Profi und Drift-Tipp tragen ihre Eingaben selbst – Node.cmds; hier nur der Notbehelf „geradeaus“.)
  const [steer, buttons, release] = ACTIONS[a < PROFI ? a : 2];
  const driftDir = s.driftDir;
  // Turbo-Kette: im Drift effizient laden (in die Driftrichtung lenken) und genau dann lösen, wenn Stufe 1 erreicht ist –
  // dann zur Seite der Lenkung neu ansetzen.
  if (release === 2 && driftDir !== 0) {
    const ready = turboStage(s.driftCharge, s.char) >= 1;
    return { steer: Math.round((ready ? steer : driftDir * HOLD) * 127), buttons: ready ? buttons & ~BTN_DRIFT : buttons };
  }
  const f = Math.min(1, (k + 1) / BLEND);
  const st = Math.max(-1, Math.min(1, from + (steer - from) * f));
  let b = buttons;
  if (b & BTN_DRIFT) {
    if (release === true && k === 0) b &= ~BTN_DRIFT;
    else if (driftDir === 0 && (st * steer <= 0 || Math.abs(st) <= 0.25)) b &= ~BTN_DRIFT;
  }
  return { steer: Math.round(st * 127), buttons: b };
}

/**
 * Was die Ladung im Drift und der laufende Schub noch wert sind (Meter): Stufe des Mini-Turbos, als zündete er jetzt (vor
 * Stufe 1 anteilig zur Hälfte), dazu die restlichen Schub-Ticks – je Sekunde Schub rund (V_BOOST − V_MAX) · 0,8 Meter. Ohne
 * das verwürfe die Suche einen Drift, bevor sein Turbo zündet: Solange er lädt, sieht er nur schräger und langsamer aus.
 */
function turboValue(s: KartState): number {
  const perTick = ((V_BOOST - V_MAX) * 0.8) / 60;
  let ticks = s.boost;
  if (s.driftDir !== 0) {
    const stage = turboStage(s.driftCharge, s.char);
    ticks += stage > 0 ? TURBO_TICKS[stage - 1] : (0.5 * TURBO_TICKS[0] * s.driftCharge) / TURBO_AT[0];
  }
  return ticks * perTick * W_TURBO;
}

/**
 * Die beam besten Verläufe einer Stufe – von gleichartigen (gleiche Stelle, Höhe, Richtung, Tempo, Drift) nur der beste;
 * dazu immer der Verlauf, der seit dem zuletzt festgelegten Schritt (fixedDepth) nur noch wie der Profi fährt, der, der am
 * frühesten in die Fahrweise des Profis übergeht (ein Ausweg, wenn die anderen sich verrennen), der des Warmstarts, der
 * beste mit den wenigsten Stürzen, Treffern und Bandenstößen und der beste auf jeder Abzweigung.
 */
function select(list: Node[], fixedDepth: number, beam: number): Node[] {
  list.sort((a, b) => b.score - a.score);
  const seen = new Set<string>();
  const out: Node[] = [];
  const key = (n: Node): string => {
    const s = n.s;
    return `${Math.round(s.x / 0.7)},${Math.round(s.z / 0.7)},${Math.round(s.y / 1.2)},${Math.round(s.heading / 0.07)},${Math.round(forwardSpeed(s) / 1.5)},${s.driftDir},${s.boost > 0 ? 1 : 0}`;
  };
  let pure: Node | null = null;
  let early: Node | null = null;
  let warm: Node | null = null;
  let ext: Node | null = null;
  // (Der beste Verlauf mit den wenigsten Stürzen, Treffern und Bandenstößen: Fährt die Suche weit voraus in einen Stoß,
  // der sich lohnt, solange er fern ist, fiele der Weg daran vorbei sonst heraus, bevor die Kosten zählen.)
  let clean: Node | null = null;
  const harm = (n: Node): number => n.falls * 100 + n.hits + n.walls;
  // (Je Abzweigung der beste Verlauf darauf: Eine Abkürzung zahlt sich oft erst nach ein paar Sekunden aus – bei schmaler
  // Suche fiele sie sonst heraus, bevor sich das zeigt.)
  const branches: Node[] = [];
  const t = TRACK;
  for (const n of list) {
    if (!pure && n.profiFrom <= fixedDepth) pure = n;
    if (!early || n.profiFrom < early.profiFrom) early = n;
    if (!warm && n.warm) warm = n;
    if (!ext && n.ext) ext = n;
    if (!clean || harm(n) < harm(clean)) clean = n;
    const b = n.s.seg < t.total ? t.branchOf[n.s.seg] : -1;
    if (b >= 0 && n.falls <= list[0].falls && !branches.some((x) => t.branchOf[x.s.seg] === b)) branches.push(n);
  }
  for (const n of [pure, early, warm, ext, clean, ...branches]) {
    if (!n || out.includes(n)) continue;
    out.push(n);
    seen.add(key(n));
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
 * Autopilot eines Fahrers: plant rollend (siehe oben) und fährt den Plan; die Item-Taste bleibt beim Fahrer (own). Wer das
 * auf welchem Gerät rechnet: der Bildschirm des Fahrers für sich selbst (die Eingaben gehen wie sonst an den Host), der
 * Host für seinen eigenen Fahrer und für die KI.
 */
/** Anbindung einer Hilfssuche (siehe HelpMsg): Nachrichten hin, Vorschläge zurück (null = gerade keiner). */
export interface PlanHelper {
  post(m: HelpMsg): void;
  poll(): HelpSuggestion | null;
}

/** Hilfssuche im selben Programm, Schritt für Schritt (für Tests und Messläufe – im Spiel läuft sie im Web Worker). */
export class SyncHelper implements PlanHelper {
  readonly planner: AutoPlanner;

  constructor(
    slot: number,
    private readonly budget: PlanBudget,
  ) {
    this.planner = new AutoPlanner(slot);
  }

  post(m: HelpMsg): void {
    this.planner.help(m);
  }

  poll(): HelpSuggestion | null {
    return this.planner.think(this.budget);
  }
}

export class AutoPilot {
  readonly planner: AutoPlanner;

  constructor(
    slot: number,
    private readonly helper: PlanHelper | null = null,
  ) {
    this.planner = new AutoPlanner(slot);
    if (helper) this.planner.out = [];
  }

  /** Neu beginnen (frisch eingeschaltet). */
  stop(): void {
    this.planner.stop();
    this.flush();
  }

  /** Nachrichten an die Hilfssuche abschicken. */
  private flush(): void {
    const out = this.planner.out;
    if (!out || !this.helper || out.length === 0) return;
    for (const m of out) this.helper.post(m);
    out.length = 0;
  }

  /**
   * Eingabe für diesen Schritt. ctx.time = Rennzeit, ctx.tick = Host-Tick, mit denen der Schritt gerechnet wird; speed =
   * Tempo-Faktor des Karts (Menschen 1); budget = wie viel Suche dieser Aufruf darf; things = Dinge auf der Strecke.
   */
  cmd(
    s: KartState,
    others: readonly KartState[],
    racing: boolean,
    ctx: BotContext,
    own: Cmd,
    speed: number,
    budget: PlanBudget,
    things: readonly Obstacle[] = [],
    boxes = -1,
  ): Cmd {
    const p = this.planner;
    if (!racing || s.auto <= 0) {
      this.stop();
      return { steer: 0, buttons: own.buttons & BTN_ITEM };
    }
    // Festgefahren (steht seit STUCK_TICKS, ohne Dreher, nicht in der Luft)? Dann befreit sich das Kart wie der Profi
    // (zurücksetzen, neu anfahren) – erst danach wird wieder geplant. (Die Suche fände das Zurücksetzen kaum: Es kostet erst
    // eine Weile, bevor es sich lohnt. Und weil der Plan das Stehen genau vorhersagt, gäbe es auch keinen Neustart.)
    const still = Math.hypot(s.vx, s.vz) < 1.5 && s.spin === 0 && s.respawn === 0 && (s.flags & FLAG_AIR) === 0;
    this.still = still ? this.still + 1 : 0;
    if (this.rescue === 0 && this.still >= STUCK_TICKS) {
      this.rescue = RESCUE_TICKS;
      this.rescueBrain = newAutoBrain(p.slot);
      this.stop();
    }
    if (this.rescue > 0) {
      this.rescue--;
      const c = botCmd(s, this.rescueBrain!, others as KartState[], true, ctx);
      // (Fährt es wieder, gleich zurück zum Plan.)
      if (this.rescue < RESCUE_TICKS - 60 && forwardSpeed(s) > 8) this.rescue = 0;
      return { steer: c.steer, buttons: (c.buttons & (BTN_GAS | BTN_BRAKE | BTN_DRIFT)) | (own.buttons & BTN_ITEM) };
    }
    // Vorschläge der Hilfssuche aufnehmen – vor dem Festlegen, damit sie schon zählen.
    if (this.helper) for (let sug = this.helper.poll(), k = 0; sug && k < 4; sug = this.helper.poll(), k++) p.acceptSuggestion(sug);
    const fresh = (calc: number): void => {
      p.start(s, ctx.time, ctx.tick, s.auto, speed, calc);
      p.observe(others, things, boxes);
      this.seen = 0;
    };
    if (!p.active || p.ended) fresh(autoCalcLeft(s));
    else if (++this.seen >= OBSERVE) {
      p.observe(others, things, boxes);
      this.seen = 0;
    }
    let contact = false;
    for (const o of others) if (o.respawn === 0 && Math.abs(o.y - s.y) < 1.6 && Math.hypot(o.x - s.x, o.z - s.z) < CONTACT) contact = true;
    let c = p.cmd(s, budget, contact);
    if (!c) {
      // Nicht mehr auf dem Plan: vom jetzigen Stand neu planen (die ersten Schritte fährt dabei gleich der Profi).
      fresh(autoCalcLeft(s));
      c = p.cmd(s, budget)!;
    }
    this.flush();
    return { steer: c.steer, buttons: (c.buttons & ~BTN_ITEM) | (own.buttons & BTN_ITEM) };
  }

  private seen = 0;
  /** Festgefahren: so viele Ticks steht das Kart schon; so lange befreit es sich noch wie der Profi (mit diesem Gehirn). */
  private still = 0;
  private rescue = 0;
  private rescueBrain: BotBrain | null = null;

  /** Die geplante Bahn ab jetzt. */
  path(out: number[]): number[] {
    return this.planner.path(out);
  }
}

/** Die geplante Bahn des Autopiloten (für die Anzeige): je Punkt x, y, z, Abschnitt; leer = keine. */
export function autoPath(pilot: AutoPilot | null, s: KartState | null, out: number[]): number[] {
  out.length = 0;
  if (!pilot || !s || s.auto <= 0 || !pilot.planner.active) return out;
  return pilot.path(out);
}
