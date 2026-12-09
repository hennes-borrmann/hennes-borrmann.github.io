// Das maßgebliche Rennen auf dem Bildschirm des Lobby-Erstellers.
//
// Der Host rechnet alle Karts. Eingaben fremder Spieler kommen als nummerierte
// Befehle an und werden genau in dieser Reihenfolge ausgeführt – ein
// Simulationsschritt pro Befehl. Dadurch stimmt der Stand des Hosts nach
// Befehl N mit dem überein, was der Client für Befehl N vorhergesagt hat.
//
// Zusätzlich entscheidet nur der Host über alles, was mehrere Fahrzeuge
// betrifft: Rennablauf, Platzierung, Rempler, Kisten, Rollreifen und Ölflecken.

import {
  RACE_COUNTDOWN,
  RACE_RESULTS,
  RACE_RUNNING,
  THING_DRILL,
  THING_OIL,
  THING_SMOKE,
  THING_TIRE,
  THING_TOP,
  THING_METEOR,
  encodeSnapshot,
  type FxKind,
  type SnapshotKart,
  type SnapshotThing,
} from '../net/protocol';
import { AI_MEDIUM, botCmd, botSpeed, newBrain, rubberBand, type BotBrain, type BotContext } from './ai';
import { plannerHelper } from './plannerHelper';
import { AutoPilot, autoPath, obstacles } from './planner';
import { SIZE_MASS, SIZE_TICKS, SIZE_WARN, SPRING_PERFECT, sizeClass, sizeScale } from './mechanics';
import { BLASE_GRACE, BLASE_RADIUS } from './blasen';
import {
  BOMB_FUSE,
  BOMB_PASS_LOCK,
  BOMB_REST,
  CHAIN_DELAY,
  CHAIN_LOCK,
  CHAIN_RANGE,
  GIANT_POP,
  GIANT_PUSH,
  LEAK_EVERY,
  MOD_BOMB,
  MOD_CHAIN,
  MOD_GIANTS,
  MOD_LEAK,
  MOD_NONE,
  MOD_ROBIN,
  MOD_ROCKETS,
  MOD_SURPRISE,
  MOD_SWAP,
  SURPRISE_DUD,
  SWAP_EVERY,
  BOBBLE_POP,
  BOBBLE_PUSH,
  BOBBLE_REACH,
  DAVID_HOLD,
  GIFT_EVERY,
  GIFT_FIRST,
  METEOR_AFTER,
  METEOR_EVERY,
  METEOR_FALL,
  METEOR_FIRST,
  METEOR_LEAD,
  METEOR_RADIUS,
  MOD_BOBBLE,
  MOD_CHAIRS,
  chairsMark,
  chairsToWire,
  MOD_DAVID,
  MOD_GIFT,
  MOD_METEOR,
  MOD_ROLLER,
  MOD_WHEEL,
  ROLLER_BACK,
  ROLLER_CATCHUP,
  ROLLER_DELAY,
  ROLLER_FRONT,
  ROLLER_HEIGHT,
  ROLLER_REAR,
  ROLLER_RUSH,
  WHEEL_EVERY,
  cleanMod,
  pickWheelMod,
  robinFactor,
  rollerSpeed,
  rollerToWire,
} from './mods';
import { newRollerPose, rollerLocal, rollerPose } from './roller';
import { EntityInterp, lerpState } from './interp';
import {
  BOX_RADIUS,
  EV_BLOCK,
  EV_DRAFT,
  EV_FALL,
  EV_FLAT,
  EV_HIT,
  EV_ITEM_READY,
  EV_LAND,
  springEvent,
  EV_PAD,
  EV_TURBO,
  EV_USE_BOOST,
  EV_USE_EMP,
  EV_USE_KITE,
  EV_USE_ROCKET,
  EV_USE_OIL,
  EV_USE_SMOKE,
  EV_USE_TIRE,
  EV_USE_TOP,
  EV_WALL,
  HIT_BLOCKED,
  HIT_NONE,
  ITEM_BOOST,
  ITEM_EMP,
  ITEM_GUARD,
  ITEM_NONE,
  ITEM_OIL,
  ITEM_SMOKE,
  ITEM_KITE,
  ITEM_ROCKET,
  ITEM_ROBOT,
  ITEM_WING,
  ITEM_GOLD,
  ITEM_GLUE,
  GLUE_HIT,
  GLUE_RANGE,
  glueKart,
  ITEM_HOOK,
  ITEM_AUTO,
  ITEM_SUPER,
  HAZARD_RADIUS,
  OIL_RADIUS,
  TIRE_RADIUS,
  TOP_RADIUS,
  HOOK_ANCHOR,
  HOOK_LATCH,
  HOOK_REACH,
  HOOK_SWING_TICKS,
  dropHook,
  hookTarget,
  ITEM_DRILL,
  ITEM_TIRE,
  ITEM_TOP,
  CHARACTERS,
  DRILL_ARRIVE_MAX,
  DRILL_DIG_TICKS,
  DRILL_FORE,
  DRILL_RISE_TICKS,
  DRILL_SIDE,
  GOLD_SCALE,
  GOLD_TICKS,
  goldOn,
  FLAG_AIR,
  KART_RADIUS,
  MAX_PLAYERS,
  NEUTRAL,
  V_MAX,
  copyState,
  gridState,
  flattenKart,
  hitKart,
  popBlase,
  newState,
  stallKart,
  stepKart,
  trafficBlocks,
  type Cmd,
  type KartState,
  type StepEnv,
  BTN_ITEM,
  ROCKET_TICKS,
} from './sim';
import { boardLift } from './brett';
import {
  EDGE_GAP,
  EDGE_GLIDE,
  EDGE_OPEN_L,
  EDGE_OPEN_R,
  EDGE_RAMP,
  NO_GROUND,
  TRACK,
  centerHeight,
  groundNow,
  trampLanding,
  hazardLat,
  proj,
  projectOnTrack,
  rightX,
  rightZ,
  addProgress,
  progDelta,
  routeSeg,
  segDelta,
  sideLimit,
  walk,
  wrapSeg,
} from './track';
import type { GameView, RaceView, RenderEntity, Standing } from './view';

/** Abspielverzögerung fremder Fahrzeuge auf dem Host-Bildschirm (Sekunden). */
const HOST_INTERP_DELAY = 0.05;
/** Nach so vielen Ticks ohne Eingabe rollt ein Fahrzeug ohne Befehle aus. */
const STARVE_TICKS = 12;
/** Ist ein Mitspieler so lange getrennt, fährt die KI für ihn weiter. */
const TAKEOVER_TICKS = 90;
/** Höchstens so viele Befehle eines Spielers pro Host-Tick nachholen. */
const MAX_CMDS_PER_TICK = 3;
const QUEUE_LIMIT = 30;
const QUEUE_TRIM_TO = 8;
/** So weit darf die Rennzeit, die ein Mitspieler zu seiner Eingabe meldet, von der des Hosts abweichen (Ticks). */
const TIME_SLACK = 40;

/** Vom Rennstart bis "Los": Kamerafahrt über die Startaufstellung, dann 3 – 2 – 1. */
export const COUNTDOWN_TICKS = 345;
/** So lange nach dem letzten Menschen im Ziel erscheint die Ergebnisliste. */
const RESULTS_DELAY_TICKS = 150;
/** Spätestens so lange nach dem ersten Zieleinlauf ist Schluss. */
const FINISH_TIMEOUT_TICKS = 40 * 60;

const BOX_RESPAWN_TICKS = 180;
const ROULETTE_TICKS = 70;
const TIRE_SPEED = 40;
const TIRE_LIFE_TICKS = 6 * 60;
const TIRE_BOUNCES = 4;
const OIL_LIFE_TICKS = 50 * 60;
/** Brummkreisel: schneller als jedes Kart, damit er auch 100 m Vorsprung einholt. */
const TOP_SPEED = 46;
const TOP_LIFE_TICKS = 10 * 60;
const SMOKE_RADIUS = 7.5;
const SMOKE_LIFE_TICKS = 9 * 60;
/** Erst ab diesem Rückstand (Meter auf das Kart davor) gibt es den Abschleppdrachen. */
const KITE_MIN_GAP = 45;
/** Rakete: Gewicht in der Auslosung des Letzten (bei rund 100 für alles andere: etwa jede elfte Kiste). */
const ROCKET_WEIGHT = 10;
/** Get Gold: Gewicht in der Auslosung des Letzten (vorn 3, in der Mitte 7 – bei je rund 110 insgesamt: jede zehnte Kiste). */
const GOLD_WEIGHT_LAST = 11;
/** Get Gold: ein Gold-Kart wirft andere so kräftig zur Seite (m/s, zusätzlich zum Stoß). */
const GOLD_SHOVE = 5;
/** Bohrer: Gewicht in der Auslosung des Letzten; davor weniger, je weiter vorn (siehe pickItem) – der Erste bekommt ihn nie. */
const DRILL_WEIGHT_LAST = 12;
/**
 * Autopilot: auf jedem Platz zu haben, je weiter hinten, desto häufiger – Gewicht von AUTO_WEIGHT[0] (Platz 1) linear bis
 * AUTO_WEIGHT[1] (letzter Platz); allein AUTO_WEIGHT[0]. Bei vier Fahrern etwa jede 30. Kiste vorn, jede 11. hinten.
 */
/** Autopilot: so viel Rechenzeit (ms je Tick) bekommt die Suche des Planers – für Menschen und für die KI. */
const AUTO_BUDGET_MS = 3;
const AUTO_BUDGET_BOT_MS = 1.5;
const AUTO_WEIGHT = [3.5, 9.5];
/**
 * Zum Ausprobieren: Wer genau diesen Namen trägt, bekommt aus jeder Kiste den Super-Autopiloten. Hinterlegt ist nur der
 * Prüfwert (FNV-1a, 32 Bit) des Namens, nicht der Name selbst.
 */
const TESTER_HASH = 0x63ed79b7;

/** Ist das der Test-Name? */
/** Anteil der Kisten, aus denen Heinz und Gustav ein Top-Item bekommen. */
const LUCKY_SHARE = 0.5;

/** Heinz und Gustav haben extremes Glück: aus jeder Kiste kommt eins der stärksten Items. */
export function isLucky(name: string): boolean {
  const n = name.trim().toLowerCase();
  return n === 'heinz' || n === 'gustav';
}

export function isTester(name: string): boolean {
  let h = 0x811c9dc5;
  for (const ch of name.trim()) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return name.trim().length > 0 && h === TESTER_HASH;
}

/** Super-Autopilot: so oft (Anteil) für den Letzten; der Anteil kommt von so vielen der dort häufigsten Items. */
const SUPER_SHARE = 0.01;
const SUPER_FROM = 3;
/** … und auf Platz 3 bzw. 4 bekommt er so viele Prozentpunkte vom Brummkreisel dazu (Stelle = Platz). */
const AUTO_FROM_TOP = [0, 0, 0, 1, 3];
/** … seinen Anteil nimmt er den häufigen Items (Zisch, Rollreifen, Kurzschluss, Nebelkerze, Gleiter; Stellen in der Tabelle). */
const AUTO_FROM = [0, 1, 5, 6, 10];
/**
 * Enterhaken: Gewicht in der Auslosung je Platz (Stelle = Platz; ab Platz 4 das letzte). Am häufigsten für den Zweiten
 * (bei rund 117 insgesamt: gut jede siebte Kiste), dann für den Dritten (jede zehnte) und Vierten (jede vierzehnte); der
 * Erste bekommt ihn nie – vor ihm fährt niemand, an den er sich heranziehen könnte. Seinen Anteil nimmt er den
 * gewöhnlichen Items (HOOK_FROM, anteilig): Rakete, Get Gold, Bohrer und Drache bleiben so häufig wie ohne ihn.
 */
const HOOK_WEIGHT = [0, 0, 18, 12, 8];
/** Stellen der Auslosungstabelle, die dem Enterhaken Platz machen: alles außer Drache, Rakete, Get Gold und Bohrer. */
const HOOK_FROM = [0, 1, 2, 3, 4, 5, 6, 7, 10, 13];
/**
 * Bohrer: Zeit unter der Erde bis zum Auftauchen (Sekunden) – Grundzeit plus ein Anteil, der mit der Wurzel aus dem
 * Abstand zum Ziel wächst (bezogen auf DRILL_SPAN_AT Meter). Höchstens bis DRILL_ARRIVE_MAX nach dem Einstecken.
 */
const DRILL_TRAVEL_BASE = 1.8;
const DRILL_TRAVEL_SPAN = 6;
const DRILL_SPAN_AT = 1500;
/** Bohrer: Anfangstempo unter der Erde und Obergrenze (m/s). */
const DRILL_CRAWL = 3;
const DRILL_V_CAP = 900;
/** Bohrer: so weit vor dem Ziel bricht er durch (Meter) – dazu kommt der Weg, den das Ziel während des Durchbruchs fährt. */
const DRILL_LEAD = 2.5;
/** Bohrer: Treffer, wenn das Ziel bei der Explosion so nah ist (Meter, waagerecht); ist es so nah dran, explodiert er sofort. */
const DRILL_HIT_RANGE = 9;
const DRILL_TOUCH = 3;
/** Bohrer: ohne Ziel bricht er so weit voraus durch (Meter). */
const DRILL_NO_TARGET = 120;
/** Rakete: so weit vor dem Ziel setzt sie auf (Meter) – man taucht knapp vor ihm aus dem Rauch auf. */
const ROCKET_LAND_AHEAD = 4;
/** Rakete: ohne Ziel landet sie so weit voraus (Meter). */
const ROCKET_NO_TARGET = 150;
/** Rakete: Trifft nur, wenn das Ziel bei der Landung so nah am Landepunkt ist (Meter). */
const ROCKET_HIT_RANGE = 14;
export { HAZARD_RADIUS } from './sim';
/** Höchstzahl gleichzeitiger Dinge je Art – hält die Snapshots klein. */
const MAX_PER_KIND = 6;

interface HostKart {
  slot: number;
  local: boolean;
  bot: boolean;
  /** Verbindung des Mitspielers steht (bei Host und KI immer true). */
  online: boolean;
  brain: BotBrain | null;
  /** Autopilot (Item): Planer und Fahrer (null = keiner gelaufen). */
  autoPilot: AutoPilot | null;
  state: KartState;
  prev: KartState;
  ptick: number;
  ack: number;
  lastSeq: number;
  queue: { seq: number; cmd: Cmd; time: number }[];
  starved: number;
  interp: EntityInterp;
  cmdsIn: number;
  cmdsDropped: number;
  /** Gefahrene Abschnitte seit der Startlinie (am Start leicht negativ). */
  progress: number;
  lap: number;
  place: number;
  finished: boolean;
  finishTicks: number;
  bumpCooldown: number;
  /** Spin im vorigen Tick (Kettenreaktion: neu getroffen?). */
  lastSpin: number;
  /** Kettenreaktion: so lange springt kein Treffer mehr auf dieses Kart über. */
  chainLock: number;
  /** Reise nach Jerusalem: 0 = fährt noch, sonst als wievielter es ausgeschieden ist. */
  out: number;
  /** David gegen Goliath: Rolle (−1 winzig, 0 normal, 1 riesig) und seit wann (Rennzeit) sie gilt. */
  davidRole: number;
  davidSince: number;
}

/** Bescherung: Items, die alle zugleich bekommen (keine, die nur hinter jemandem Sinn ergeben, kein Autopilot). */
const GIFT_ITEMS: readonly number[] = [ITEM_BOOST, ITEM_TIRE, ITEM_OIL, ITEM_TOP, ITEM_GUARD, ITEM_EMP, ITEM_SMOKE, ITEM_ROBOT, ITEM_ROCKET, ITEM_WING, ITEM_GOLD, ITEM_GLUE];
const ROLLER_POSE = newRollerPose();

/** Alles, was außer Karts auf der Strecke unterwegs ist. */
interface Thing extends SnapshotThing {
  seg: number;
  owner: number;
  /** Ticks, in denen das Ding seinen Besitzer noch nicht trifft. */
  safe: number;
  life: number;
  bounces: number;
  /** Ticks ohne Boden unter sich (Rollreifen). */
  floating: number;
  /** Brummkreisel und Bohrer: Meter seit dem Punkt des Abschnitts seg, seitliche Lage, Ziel-Platz (-1 = keins). */
  pos: number;
  lat: number;
  target: number;
  /** Bohrer: Rennfortschritt (Abschnitte, im Maß der Karts – in die Runde seines Ziels gebracht). */
  prog: number;
  /** Bohrer: Tempo unter der Erde längs der Strecke (m/s, negativ = rückwärts). */
  speed: number;
  /** Bohrer: zu welchem Alter (Ticks seit dem Einstecken) er vor dem Ziel auftaucht (0 = noch nicht geplant). */
  arrive: number;
  /** Bohrer ohne Ziel: Rennfortschritt, an dem er durchbricht (NaN = noch nicht festgelegt). */
  goal: number;
}

export interface HostGameOptions {
  laps?: number;
  /** Stärke der KI-Gegner (AI_EASY, AI_MEDIUM, AI_HARD). */
  aiLevel?: number;
  /** Modifikation der Spezialrunde (game/mods.ts), 0 = keine. */
  mod?: number;
}

export class HostGame implements GameView {
  tick = 0;
  raceId = 0;
  phase = RACE_COUNTDOWN;
  goTick = 0;
  readonly laps: number;
  readonly aiLevel: number;
  /** Modifikation der Spezialrunde (0 = keine). */
  readonly mod: number;
  /** Heiße Kartoffel: Träger der Bombe (−1 = keiner), Restzeit der Zündschnur, Sperre gegen Zurückgeben, Pause nach dem Knall. */
  bombHolder = -1;
  bombFuse = 0;
  private bombLock = 0;
  private bombRest = 0;
  private bombRound = 0;
  /** Bäumchen wechsel dich: die zuletzt getauschten Plätze (a | b << 4, 0xff = noch keiner) und ein Zähler je Tausch. */
  swapPair = 0xff;
  swapCount = 0;
  /** Kettenreaktion: ausstehende Treffer (Platz, Tick). */
  private chainQueue: { slot: number; at: number }[] = [];
  /** Glücksrad: die Modifikation, die gerade wirkt (sonst die gewählte), und die nächste. */
  private cur: number;
  private wheelNext = MOD_NONE;
  /** Dampfwalze: Weg ab der Startlinie (m, über Runden) und Tempo (m/s). */
  rollerDist = 0;
  rollerV = 0;
  /** Bescherung: zuletzt verteiltes Item und Zähler. */
  private giftItem = ITEM_NONE;
  private giftCount = 0;
  /** Reise nach Jerusalem: ausgeschiedene Plätze (Bitmaske), wie viele schon und wie viele insgesamt, Weg bis zum Pfiff (m). */
  outMask = 0;
  private outCount = 0;
  private outTotal = 0;
  private whistle: number | null = null;
  /** Rückmeldung an einen menschlichen Spieler (Vibration usw.). */
  onFx: ((slot: number, kind: FxKind) => void) | null = null;

  private readonly karts = new Map<number, HostKart>();
  private readonly scratch = newState();
  private readonly env: StepEnv = { canDrive: false, speedFactor: 1, time: 0, mod: MOD_NONE };
  private readonly boxTimers: Uint16Array;
  private thingList: Thing[] = [];
  /** Gewählte Figur je Platz; fehlt ein Eintrag (KI), gilt die Standardfigur des Platzes. */
  private chars: number[] = [];
  private readonly botCtx: BotContext = { tick: 0, time: 0, place: 1, smoke: false, leaderSafe: false };
  private nextId = 1;
  private firstFinishTick = -1;
  private resultsAtTick = -1;
  private lastTickAt = performance.now();
  private rand = (Date.now() % 2147483646) + 1;
  /** Startaufstellung, Plätze von vorn nach hinten (leer = nach Platznummer). */
  private grid: number[] = [];

  constructor(
    readonly localSlot: number,
    options: HostGameOptions = {},
  ) {
    this.laps = options.laps ?? TRACK.laps;
    this.aiLevel = options.aiLevel ?? AI_MEDIUM;
    this.mod = cleanMod(options.mod ?? MOD_NONE);
    this.cur = this.mod;
    this.env.mod = this.mod;
    this.boxTimers = new Uint16Array(TRACK.boxes.length);
  }

  /**
   * Gleicht die Karts mit der Spielerliste ab: Menschen auf ihren Plätzen,
   * auf den freien Plätzen KI-Gegner (falls gewünscht).
   */
  setRoster(humans: number[], bots: boolean, chars: number[] = []): void {
    this.chars = chars;
    const wanted = new Map<number, boolean>();
    for (let slot = 0; slot < MAX_PLAYERS; slot++) {
      if (humans.includes(slot)) wanted.set(slot, false);
      else if (bots) wanted.set(slot, true);
    }
    for (const [slot, isBot] of wanted) {
      const existing = this.karts.get(slot);
      if (existing && !isBot) existing.state.char = this.charOf(slot, false);
      if (existing && existing.bot === isBot) continue;
      if (existing && isBot) {
        // Ein Mensch hat das Rennen verlassen: die KI fährt sein Kart von dort weiter.
        existing.bot = true;
        existing.local = false;
        existing.online = true;
        existing.brain = newBrain(slot, this.aiLevel);
        existing.queue = [];
        continue;
      }
      this.karts.set(slot, this.createKart(slot, isBot));
    }
    for (const slot of [...this.karts.keys()]) if (!wanted.has(slot)) this.karts.delete(slot);
    this.rank();
  }

  /**
   * Startaufstellung für die folgenden newRace(): Plätze von vorn nach hinten (siehe gridOrder in lobby/cup.ts). Wer
   * fehlt, reiht sich nach Platznummer dahinter ein; ohne Angabe gilt die Platznummer (Platz 0 vorn).
   */
  setGrid(order: readonly number[]): void {
    this.grid = order.slice();
  }

  /** Startplatz (0 = vorn) eines Karts unter denen, die mitfahren. */
  private gridIndex(slot: number): number {
    const present = [...this.karts.keys()];
    const order = this.grid.filter((s) => present.includes(s));
    for (const s of present.sort((a, b) => a - b)) if (!order.includes(s)) order.push(s);
    const i = order.indexOf(slot);
    return i < 0 ? slot : i;
  }

  /** Alles auf Anfang: Startaufstellung, Ampel läuft. */
  newRace(): void {
    this.raceId = (this.raceId + 1) & 0xff;
    this.phase = RACE_COUNTDOWN;
    this.goTick = this.tick + COUNTDOWN_TICKS;
    this.firstFinishTick = -1;
    this.resultsAtTick = -1;
    this.thingList = [];
    this.boxTimers.fill(0);
    this.bombHolder = -1;
    this.bombFuse = 0;
    this.bombLock = 0;
    this.bombRest = 0;
    this.bombRound = 0;
    this.swapPair = 0xff;
    this.swapCount = 0;
    this.chainQueue = [];
    this.cur = this.mod === MOD_WHEEL ? pickWheelMod(() => this.random(), MOD_NONE) : this.mod;
    this.wheelNext = this.mod === MOD_WHEEL ? pickWheelMod(() => this.random(), this.cur) : MOD_NONE;
    this.env.mod = this.cur;
    this.giftItem = ITEM_NONE;
    this.giftCount = 0;
    this.outMask = 0;
    this.outCount = 0;
    this.outTotal = Math.max(0, this.karts.size - 2);
    this.whistle = null;
    for (const k of this.karts.values()) {
      copyState(k.state, gridState(this.gridIndex(k.slot), this.charOf(k.slot, k.bot)));
      copyState(k.prev, k.state);
      k.progress = progDelta(TRACK, 0, k.state.seg);
      k.lap = 1;
      k.finished = false;
      k.finishTicks = 0;
      k.queue = [];
      k.starved = 0;
      k.bumpCooldown = 0;
      k.lastSpin = 0;
      k.chainLock = 0;
      k.out = 0;
      k.davidRole = 0;
      k.davidSince = -DAVID_HOLD;
      k.interp.reset();
      if (k.brain) k.brain = newBrain(k.slot, this.aiLevel);
    }
    // Dampfwalze: Sie wartet ein Stück hinter dem letzten Startplatz.
    let back = 0;
    for (const k of this.karts.values()) back = Math.min(back, k.progress * TRACK.step);
    this.rollerDist = back - ROLLER_BACK;
    this.rollerV = 0;
    this.rank();
  }

  /** Ein Spieler hat sich neu verbunden: seine Befehlszählung beginnt von vorn. */
  resetInput(slot: number): void {
    const k = this.karts.get(slot);
    if (!k) return;
    k.queue = [];
    k.lastSeq = 0;
    k.ack = 0;
  }

  setOnline(slot: number, online: boolean): void {
    const k = this.karts.get(slot);
    if (k && !k.local && !k.bot) k.online = online;
  }

  /**
   * @param times  Rennzeit (Ticks seit "Los") je Eingabe, so wie der Mitspieler sie gerechnet hat;
   *               ohne Angabe gilt die Rennzeit des Hosts
   * @param raceId Nummer des Rennens, für das die Eingaben gedacht sind – Pakete aus
   *               einem anderen Rennen (verspätet nach einem Neustart) werden verworfen
   */
  receiveCmds(slot: number, newestSeq: number, cmds: Cmd[], times?: number[], raceId?: number): void {
    const k = this.karts.get(slot);
    if (!k || k.local || k.bot) return;
    if (raceId !== undefined && raceId !== this.raceId) return;
    const first = newestSeq - cmds.length + 1;
    const now = this.tick - this.goTick;
    for (let i = 0; i < cmds.length; i++) {
      const seq = first + i;
      if (seq > k.lastSeq) {
        k.queue.push({ seq, cmd: cmds[i], time: times?.[i] ?? now });
        k.lastSeq = seq;
        k.cmdsIn++;
      }
    }
  }

  /** Ein Simulationsschritt des Hosts. */
  step(localCmd: Cmd): void {
    this.tick++;
    this.lastTickAt = performance.now();
    const now = this.lastTickAt / 1000;

    if (this.phase === RACE_COUNTDOWN && this.tick >= this.goTick) {
      this.phase = RACE_RUNNING;
      for (const k of this.karts.values()) this.fx(k, 'go');
    }
    const running = this.phase === RACE_RUNNING;
    const raceTime = this.tick - this.goTick;
    // Glücksrad: Zur vollen Zeit dreht es sich weiter – ab diesem Schritt gilt die nächste Modifikation.
    if (this.mod === MOD_WHEEL && running && raceTime > 0 && raceTime % WHEEL_EVERY === 0) this.turnWheel();
    this.env.mod = this.cur;

    // Bezugspunkt für den Tempo-Ausgleich der KI: der beste Mensch, der noch fährt.
    let humanBest = Number.NEGATIVE_INFINITY;
    for (const k of this.karts.values()) if (!k.bot && !k.finished) humanBest = Math.max(humanBest, k.progress);

    const others: KartState[] = [];
    for (const k of this.karts.values()) {
      if (k.bumpCooldown > 0) k.bumpCooldown--;
      const canDrive = running && !k.finished;
      this.env.canDrive = canDrive;
      // (Robin Hood: Wer hinten liegt, fährt schneller – für Menschen und KI gleich.)
      const robin = this.cur === MOD_ROBIN ? robinFactor(k.place, this.karts.size) : 1;
      this.env.speedFactor = robin;
      this.env.time = raceTime;

      if (k.local) {
        copyState(k.prev, k.state);
        this.advance(k, k.state.auto > 0 ? this.autoInput(k, localCmd, canDrive, raceTime, this.autoBudgetMs) : localCmd);
        continue;
      }

      if (k.bot || (!k.online && k.starved > TAKEOVER_TICKS)) {
        // KI-Gegner – oder ein getrennter Mitspieler, für den die KI einspringt.
        if (!k.brain) k.brain = newBrain(k.slot, this.aiLevel);
        others.length = 0;
        for (const o of this.karts.values()) if (o !== k && !o.finished) others.push(o.state);
        const band =
          k.bot && humanBest > Number.NEGATIVE_INFINITY ? rubberBand((k.progress - humanBest) * TRACK.step, this.aiLevel) : 1;
        this.botCtx.tick = this.tick;
        this.botCtx.time = raceTime;
        this.botCtx.place = k.place;
        this.botCtx.smoke = this.inSmoke(k.state);
        this.botCtx.boxes = this.boxTimers;
        this.botCtx.mod = this.cur;
        // (Der Bohrer prallt am Führenden ab, solange der einen Stoßfänger hat oder gold ist.)
        const lead = this.drillTarget(k.slot);
        this.botCtx.leaderSafe = !!lead && (lead.state.guard > 0 || lead.state.gold > 0);
        this.env.speedFactor = k.brain.skill * band * (this.botCtx.smoke ? 0.85 : 1) * robin;
        copyState(k.prev, k.state);
        const cmd = botCmd(k.state, k.brain, others, canDrive, this.botCtx);
        this.env.canDrive = canDrive;
        this.env.speedFactor = botSpeed(k.brain, this.env.speedFactor);
        // Mit Autopilot lenkt auch die KI wie der Autopilot – ihr Tempo bleibt, wie es ist (Stärke und Gummiband gelten
        // weiter: der Autopilot macht nicht schneller). Für einen getrennten Mitspieler gilt das Tempo eines Menschen.
        if (k.state.auto > 0) {
          if (!k.bot) this.env.speedFactor = robin;
          this.advance(k, this.autoInput(k, NEUTRAL, canDrive, raceTime, AUTO_BUDGET_BOT_MS));
        } else this.advance(k, cmd);
        if (!k.bot) {
          k.starved++;
          if (k.queue.length > 0) k.queue = [];
          k.interp.push(k.ptick, k.state, now);
        }
        continue;
      }

      // Mitspieler: seine Befehle der Reihe nach ausführen.
      if (k.queue.length > QUEUE_LIMIT) {
        // Nach einem Hänger (hier oder beim Mitspieler) staut sich mehr, als sich aufholen lässt: das Älteste fällt weg.
        // Ein Item-Druck dauert oft nur einen Schritt – der darf dabei nicht verloren gehen.
        const drop = k.queue.length - QUEUE_TRIM_TO;
        let item = false;
        for (let i = 0; i < drop; i++) if ((k.queue[i].cmd.buttons & BTN_ITEM) !== 0) item = true;
        k.queue.splice(0, drop);
        k.cmdsDropped += drop;
        const head = k.queue[0];
        if (item && (head.cmd.buttons & BTN_ITEM) === 0) head.cmd = { steer: head.cmd.steer, buttons: head.cmd.buttons | BTN_ITEM };
      }
      const n = Math.min(k.queue.length, MAX_CMDS_PER_TICK);
      if (n > 0) {
        for (let i = 0; i < n; i++) {
          const entry = k.queue.shift()!;
          this.env.canDrive = canDrive && !k.finished;
          // Der Mitspieler hat diesen Schritt mit seiner Rennzeit vorhergesagt – der Host rechnet ihn mit derselben nach.
          this.env.time = Math.max(raceTime - TIME_SLACK, Math.min(raceTime + TIME_SLACK, entry.time));
          this.advance(k, entry.cmd);
          k.ack = entry.seq;
        }
        k.starved = 0;
      } else {
        k.starved++;
        this.env.time = raceTime;
        if (k.starved > STARVE_TICKS) this.advance(k, NEUTRAL);
      }
      k.interp.push(k.ptick, k.state, now);
    }

    this.stepItems();
    this.aimRockets();
    this.aimHooks();
    this.collideKarts();
    if (this.mod !== MOD_NONE && running) this.stepMod(raceTime);
    for (const k of this.karts.values()) k.lastSpin = k.state.spin;
    this.rank();
    if (this.cur === MOD_CHAIRS && running) this.stepChairs(raceTime);
    this.checkRaceEnd();
  }

  // --- Spezialrunde: was nur der Host entscheidet ------------------------------------------------------------------

  private stepMod(raceTime: number): void {
    const m = this.cur;
    if (m === MOD_LEAK) this.stepLeak(raceTime);
    else if (m === MOD_SWAP && raceTime > 0 && raceTime % SWAP_EVERY === 0) this.swapPlaces();
    else if (m === MOD_BOMB) this.stepBomb(raceTime);
    else if (m === MOD_CHAIN) this.stepChain();
    else if (m === MOD_ROLLER) this.stepRoller(raceTime);
    else if (m === MOD_METEOR) this.stepMeteors(raceTime);
    else if (m === MOD_GIFT) this.stepGift(raceTime);
    else if (m === MOD_DAVID) this.stepDavid(raceTime);
  }

  /** Die Modifikation, die gerade wirkt (beim Glücksrad die, auf der es steht). */
  activeMod(): number {
    return this.cur;
  }

  /** Glücksrad: weiterdrehen. Was die alte Modifikation hinterlassen hat und nicht mehr passt, läuft aus. */
  private turnWheel(): void {
    const was = this.cur;
    this.cur = this.wheelNext;
    this.wheelNext = pickWheelMod(() => this.random(), this.cur);
    if (was === MOD_GIANTS || was === MOD_DAVID) {
      for (const k of this.karts.values()) {
        const s = k.state;
        k.davidRole = 0;
        if (s.gold === 0 && Math.abs(s.size) > SIZE_WARN) s.size = Math.sign(s.size) * SIZE_WARN;
      }
    }
    for (const k of this.karts.values()) this.fx(k, 'item');
  }

  /**
   * Dampfwalze: rollt die Hauptstrecke entlang, immer schneller – liegt sie weit hinter dem letzten Kart, holt sie auf.
   * Wen sie erwischt (am Boden, nicht im Schutz), der ist platt.
   */
  private stepRoller(raceTime: number): void {
    if (raceTime < ROLLER_DELAY) return;
    let last = Infinity;
    for (const k of this.karts.values()) if (!k.finished) last = Math.min(last, k.progress * TRACK.step);
    let v = rollerSpeed(raceTime);
    if (last < Infinity && last - this.rollerDist > ROLLER_CATCHUP) v *= ROLLER_RUSH;
    this.rollerV = v;
    this.rollerDist += v / 60;
    const t = TRACK;
    const p = rollerPose(t, this.rollerDist, ROLLER_POSE);
    for (const k of this.karts.values()) {
      const s = k.state;
      if (k.finished || s.respawn > 0 || s.rocket > 0 || s.tow > 0 || s.flat > 0) continue;
      const dy = s.y - p.y;
      if (dy < -1.6 || dy > ROLLER_HEIGHT) continue;
      if (Math.abs(s.x - p.x) + Math.abs(s.z - p.z) > 20) continue;
      const l = rollerLocal(t, p, s.x, s.z);
      if (l.along > ROLLER_FRONT + KART_RADIUS || l.along < -ROLLER_REAR || Math.abs(l.across) > p.half + 1.2) continue;
      const r = flattenKart(s);
      if (r === HIT_BLOCKED) this.fx(k, 'block');
      else if (r !== HIT_NONE) this.fx(k, 'hit');
    }
  }

  /**
   * Meteoritenschauer: Im Takt erscheint vor einem zufälligen Kart ein Warnkreis auf der Fahrbahn – dort, wo es bei
   * gleicher Fahrt gleich sein wird. METEOR_FALL Ticks später schlägt der Meteorit ein (stepMeteor).
   */
  private stepMeteors(raceTime: number): void {
    if (raceTime < METEOR_FIRST || (raceTime - METEOR_FIRST) % METEOR_EVERY !== 0) return;
    const pool = [...this.karts.values()].filter((k) => this.plain(k));
    if (pool.length === 0) return;
    const k = pool[Math.min(pool.length - 1, Math.floor(this.random() * pool.length))];
    const t = TRACK;
    const s = k.state;
    const speed = Math.hypot(s.vx, s.vz);
    let seg = s.seg < t.total ? s.seg : 0;
    let ahead = (speed * METEOR_LEAD + 4 + this.random() * 8) / t.step;
    while (ahead-- > 0) seg = t.next[seg];
    if ((t.edge[seg] & EDGE_GAP) !== 0) return;
    projectOnTrack(t, s.x, s.z, s.seg);
    const rh = t.rh[seg];
    const lat = Math.max(-rh + 1, Math.min(rh - 1, proj.lat + (this.random() - 0.5) * 7));
    const x = t.px[seg] + rightX(t, seg) * lat;
    const z = t.pz[seg] + rightZ(t, seg) * lat;
    const y = t.py[seg] + lat * t.bank[seg];
    const th: Thing = {
      id: this.newId(),
      kind: THING_METEOR,
      ttl: (METEOR_FALL + METEOR_AFTER) / 60,
      x,
      y,
      z,
      vx: 0,
      vz: 0,
      seg,
      owner: -1,
      safe: 0,
      life: METEOR_FALL + METEOR_AFTER,
      bounces: 0,
      floating: 0,
      pos: 0,
      lat,
      target: -1,
      age: 0,
      stage: 0,
      prog: 0,
      speed: 0,
      arrive: 0,
      goal: Number.NaN,
    };
    this.thingList.push(th);
  }

  /** Meteorit: Einschlag nach METEOR_FALL Ticks – wer im Kreis steht (und nicht hoch darüber fliegt), wird umgehauen. */
  private stepMeteor(th: Thing): boolean {
    if (th.age === METEOR_FALL) {
      th.stage = 1;
      for (const k of this.karts.values()) {
        const s = k.state;
        if (k.finished || s.respawn > 0 || s.rocket > 0) continue;
        if (s.y - th.y > 3.2 || s.y - th.y < -2) continue;
        if (Math.hypot(s.x - th.x, s.z - th.z) > METEOR_RADIUS + KART_RADIUS * 0.5) continue;
        const r = hitKart(s);
        if (r === HIT_BLOCKED) this.fx(k, 'block');
        else if (r !== HIT_NONE) {
          this.fx(k, 'hit');
          this.pop(k, 9);
        }
      }
    }
    th.life--;
    th.ttl = Math.max(0, th.life) / 60;
    return th.life <= 0;
  }

  /** Bescherung: Im Takt bekommen alle zugleich dasselbe Item – was einer noch hatte, ist weg. */
  private stepGift(raceTime: number): void {
    if (raceTime < GIFT_FIRST || (raceTime - GIFT_FIRST) % GIFT_EVERY !== 0) return;
    const pool = GIFT_ITEMS.filter((i) => i !== this.giftItem);
    this.giftItem = pool[Math.min(pool.length - 1, Math.floor(this.random() * pool.length))];
    this.giftCount = (this.giftCount + 1) & 0xff;
    for (const k of this.karts.values()) {
      const s = k.state;
      if (k.finished || s.rocket > 0) continue;
      s.item = ITEM_NONE;
      s.nextItem = this.giftItem;
      s.roulette = ROULETTE_TICKS;
      this.fx(k, 'pickup');
    }
  }

  /**
   * David gegen Goliath: Wer unter den Fahrenden vorn liegt, ist winzig, wer hinten liegt, riesig (alle anderen normal).
   * Eine Größe hält mindestens DAVID_HOLD Ticks, damit zwei Karts Kopf an Kopf nicht flackern. Gold geht vor.
   */
  private stepDavid(raceTime: number): void {
    const running = [...this.karts.values()].filter((k) => !k.finished).sort((a, b) => a.place - b.place);
    for (let i = 0; i < running.length; i++) {
      const k = running[i];
      const want = running.length < 2 ? 0 : i === 0 ? -1 : i === running.length - 1 ? 1 : 0;
      if (want !== k.davidRole && raceTime - k.davidSince >= DAVID_HOLD) {
        k.davidRole = want;
        k.davidSince = raceTime;
        const s = k.state;
        // Zurück auf normal: die Größe läuft mit Vorwarnung aus (wie nach einem Ring).
        if (want === 0 && s.gold === 0 && Math.abs(s.size) > SIZE_WARN) s.size = Math.sign(s.size) * SIZE_WARN;
      }
      const s = k.state;
      if (k.davidRole !== 0 && s.gold === 0) s.size = k.davidRole * SIZE_TICKS;
    }
  }

  /**
   * Reise nach Jerusalem: Erreicht der Führende die nächste Pfeifmarke (chairsMark – gleichmäßig über das Rennen), scheidet
   * der Letzte der Fahrenden aus, solange mehr als zwei fahren. Wer raus ist, gilt als im Ziel (hinter allen anderen) und
   * fährt nicht weiter.
   */
  private stepChairs(raceTime: number): void {
    let lead: HostKart | null = null;
    for (const k of this.karts.values()) if (!k.finished && (!lead || k.progress > lead.progress)) lead = k;
    if (!lead || this.outCount >= this.outTotal) {
      this.whistle = null;
      return;
    }
    const mark = chairsMark(this.outCount + 1, this.outTotal, this.laps, TRACK.n);
    this.whistle = Math.max(0, (mark - lead.progress) * TRACK.step);
    if (lead.progress < mark) return;
    const running = [...this.karts.values()].filter((k) => !k.finished);
    if (running.length <= 2) return;
    const last = running.reduce((a, b) => (b.place > a.place ? b : a));
    last.out = ++this.outCount;
    last.finished = true;
    last.finishTicks = raceTime;
    this.outMask |= 1 << last.slot;
    this.fx(last, 'hit');
    this.rank();
  }

  /** Kart darf versetzt, getroffen oder beworfen werden (fährt, ist nicht gerade in der Luft verwandelt usw.). */
  private plain(k: HostKart): boolean {
    const s = k.state;
    return !k.finished && s.respawn === 0 && s.rocket === 0 && s.tow === 0 && s.hook === 0 && s.robot === 0 && s.blase === 0;
  }

  /** Ein Kart einen Satz nach oben machen lassen (Knall, Rempler unter Riesen). */
  private pop(k: HostKart, vy: number): void {
    const s = k.state;
    if (s.respawn > 0 || s.rocket > 0) return;
    s.vy = Math.max(s.vy, vy);
    s.y += 0.3;
  }

  /** Leck im Tank: Jedes Kart verliert im Takt (je Platz versetzt) einen Ölfleck. */
  private stepLeak(raceTime: number): void {
    for (const k of this.karts.values()) {
      if (!this.plain(k) || (raceTime + k.slot * 67) % LEAK_EVERY !== 0) continue;
      this.spawnDrop(k, THING_OIL);
    }
  }

  /** Bäumchen wechsel dich: zwei zufällige Fahrer tauschen Ort, Tempo, Richtung und Rennfortschritt. */
  private swapPlaces(): void {
    const pool = [...this.karts.values()].filter((k) => this.plain(k));
    if (pool.length < 2) return;
    const i = Math.min(pool.length - 1, Math.floor(this.random() * pool.length));
    let j = Math.min(pool.length - 2, Math.floor(this.random() * (pool.length - 1)));
    if (j >= i) j++;
    const a = pool[i];
    const b = pool[j];
    const keys = ['x', 'y', 'z', 'heading', 'vx', 'vy', 'vz', 'seg'] as const;
    for (const key of keys) {
      const v = a.state[key];
      a.state[key] = b.state[key];
      b.state[key] = v;
    }
    for (const k of [a, b]) {
      k.state.driftDir = 0;
      k.state.driftCharge = 0;
      k.state.shield = Math.max(k.state.shield, 30);
      copyState(k.prev, k.state);
      k.interp.reset();
      this.fx(k, 'bump');
    }
    [a.progress, b.progress] = [b.progress, a.progress];
    [a.lap, b.lap] = [b.lap, a.lap];
    this.swapPair = (a.slot & 15) | ((b.slot & 15) << 4);
    this.swapCount = (this.swapCount + 1) & 0xff;
  }

  /** Heiße Kartoffel: Zündschnur, Weitergeben per Berührung, Knall. */
  private stepBomb(raceTime: number): void {
    if (this.bombLock > 0) this.bombLock--;
    let holder = this.bombHolder >= 0 ? this.karts.get(this.bombHolder) : undefined;
    if (!holder) {
      this.bombHolder = -1;
      if (this.bombRest > 0) {
        this.bombRest--;
        return;
      }
      if (raceTime < 150) return;
      const pool = [...this.karts.values()].filter((k) => !k.finished);
      if (pool.length === 0) return;
      // Die erste Bombe bekommt der Führende, danach entscheidet das Los.
      holder = this.bombRound === 0 ? pool.reduce((a, b) => (b.place < a.place ? b : a)) : pool[Math.min(pool.length - 1, Math.floor(this.random() * pool.length))];
      this.bombHolder = holder.slot;
      // Jede weitere Bombe brennt etwas kürzer.
      this.bombFuse = Math.max(600, BOMB_FUSE - this.bombRound * 120);
      this.bombRound++;
      this.bombLock = BOMB_PASS_LOCK;
      this.fx(holder, 'item');
      return;
    }
    // Wer im Ziel ist, gibt sie ab: an den, der ihm am nächsten fährt.
    if (holder.finished) {
      const next = [...this.karts.values()].filter((k) => !k.finished).sort((a, b) => Math.abs(a.progress - holder!.progress) - Math.abs(b.progress - holder!.progress))[0];
      this.bombHolder = next ? next.slot : -1;
      this.bombLock = BOMB_PASS_LOCK;
      return;
    }
    if (--this.bombFuse <= 0) {
      const r = hitKart(holder.state);
      if (r === HIT_BLOCKED) this.fx(holder, 'block');
      else {
        this.fx(holder, 'hit');
        holder.state.spin = Math.max(holder.state.spin, 110);
      }
      this.pop(holder, 11);
      this.bombHolder = -1;
      this.bombRest = BOMB_REST;
      return;
    }
    if (this.bombLock > 0) return;
    const h = holder.state;
    for (const o of this.karts.values()) {
      if (o === holder || o.finished || o.state.respawn > 0 || o.state.rocket > 0) continue;
      if (Math.abs(o.state.y - h.y) > 2.2) continue;
      const reach = KART_RADIUS * (sizeScale(h.size) + sizeScale(o.state.size)) + 0.35;
      if (Math.hypot(o.state.x - h.x, o.state.z - h.z) > reach) continue;
      this.bombHolder = o.slot;
      this.bombLock = BOMB_PASS_LOCK;
      this.fx(o, 'item');
      this.fx(holder, 'bump');
      return;
    }
  }

  /** Kettenreaktion: Wer gerade neu ins Schleudern kommt, reißt alle in CHAIN_RANGE Metern mit – einen Augenblick später. */
  private stepChain(): void {
    for (const k of this.karts.values()) if (k.chainLock > 0) k.chainLock--;
    for (const k of this.karts.values()) {
      if (k.state.spin === 0 || k.lastSpin > 0) continue;
      k.chainLock = Math.max(k.chainLock, CHAIN_LOCK);
      for (const o of this.karts.values()) {
        if (o === k || !this.plain(o) || o.chainLock > 0 || o.state.spin > 0) continue;
        if (Math.abs(o.state.y - k.state.y) > 3) continue;
        if (Math.hypot(o.state.x - k.state.x, o.state.z - k.state.z) > CHAIN_RANGE) continue;
        o.chainLock = CHAIN_LOCK;
        this.chainQueue.push({ slot: o.slot, at: this.tick + CHAIN_DELAY });
      }
    }
    for (let i = this.chainQueue.length - 1; i >= 0; i--) {
      const q = this.chainQueue[i];
      if (this.tick < q.at) continue;
      this.chainQueue.splice(i, 1);
      const o = this.karts.get(q.slot);
      if (!o || !this.plain(o) || o.state.spin > 0) continue;
      this.applyHit(o);
      this.pop(o, 5);
    }
  }

  snapshot(): ArrayBuffer {
    const karts: SnapshotKart[] = [];
    for (const k of this.karts.values()) {
      karts.push({
        slot: k.slot,
        bot: k.bot,
        ptick: k.ptick,
        ack: k.ack,
        state: k.state,
        lap: k.lap,
        place: k.place,
        finished: k.finished,
        finishTicks: k.finishTicks,
      });
    }
    return encodeSnapshot({
      tick: this.tick,
      raceId: this.raceId,
      phase: this.phase,
      goTick: this.goTick,
      laps: this.laps,
      boxes: this.boxMask(),
      track: TRACK.index,
      ...this.modWire(),
      karts,
      things: this.thingList,
    });
  }

  // --- GameView ----------------------------------------------------------

  entities(alpha: number, nowSec: number, dtSec: number, out: RenderEntity[]): void {
    out.length = 0;
    for (const k of this.karts.values()) {
      let s: KartState;
      if (k.local || k.bot) {
        s = lerpState(this.scratch, k.prev, k.state, alpha);
      } else {
        if (!k.interp.sample(nowSec, dtSec, this.scratch)) continue;
        s = this.scratch;
      }
      out.push({ ...s, slot: k.slot, bot: k.bot, lap: k.lap, place: k.place, finished: k.finished });
    }
  }

  race(): RaceView {
    const frac = Math.min(1, (performance.now() - this.lastTickAt) / (1000 / 60));
    return {
      raceId: this.raceId,
      phase: this.phase,
      laps: this.laps,
      untilGo: (this.goTick - this.tick - frac) / 60,
      boxes: this.boxMask(),
      hostTick: this.tick + frac,
      time: this.tick - this.goTick + frac,
      ...this.modWire(),
    };
  }

  /** Modifikation und ihr Zustand, so wie er übers Netz geht (siehe protocol.ts, Kopf des Snapshots). */
  private modWire(): { mod: number; modA: number; modB: number } {
    if (this.mod === MOD_BOMB) return { mod: this.mod, modA: this.bombHolder < 0 ? 0xff : this.bombHolder, modB: Math.min(255, Math.ceil(this.bombFuse / 15)) };
    if (this.mod === MOD_SWAP) return { mod: this.mod, modA: this.swapPair, modB: this.swapCount };
    if (this.mod === MOD_WHEEL) return { mod: this.mod, modA: this.cur, modB: this.wheelNext };
    if (this.mod === MOD_ROLLER) {
      const w = rollerToWire(this.rollerDist);
      return { mod: this.mod, modA: w.a, modB: w.b };
    }
    if (this.mod === MOD_GIFT) return { mod: this.mod, modA: this.giftItem, modB: this.giftCount };
    if (this.mod === MOD_CHAIRS) return { mod: this.mod, modA: this.outMask, modB: chairsToWire(this.whistle) };
    return { mod: this.mod, modA: 0, modB: 0 };
  }

  standings(): Standing[] {
    const list: Standing[] = [];
    for (const k of this.karts.values()) {
      list.push({ slot: k.slot, bot: k.bot, place: k.place, lap: k.lap, finished: k.finished, finishTicks: k.finishTicks });
    }
    return list.sort((a, b) => a.place - b.place);
  }

  things(): SnapshotThing[] {
    return this.thingList;
  }

  // --- Diagnose und Tests --------------------------------------------------

  /** Empfangene Befehle je Spieler seit dem letzten Abruf. */
  drainCmdCounts(): Map<number, { received: number; dropped: number; queued: number }> {
    const out = new Map<number, { received: number; dropped: number; queued: number }>();
    for (const k of this.karts.values()) {
      if (k.local || k.bot) continue;
      out.set(k.slot, { received: k.cmdsIn, dropped: k.cmdsDropped, queued: k.queue.length });
      k.cmdsIn = 0;
      k.cmdsDropped = 0;
    }
    return out;
  }

  /** Maßgeblicher Zustand eines Karts. */
  authoritative(slot: number): KartState | null {
    return this.karts.get(slot)?.state ?? null;
  }

  /** Darf das eigene Kart gerade fahren? (für den Autopiloten im Test) */
  localCanDrive(): boolean {
    const k = this.karts.get(this.localSlot);
    return this.phase === RACE_RUNNING && !!k && !k.finished;
  }

  /** Nur für Tests: einem Kart direkt ein Item geben. */
  giveItem(slot: number, item: number): void {
    const k = this.karts.get(slot);
    if (!k) return;
    k.state.item = item;
    k.state.nextItem = ITEM_NONE;
    k.state.roulette = 0;
  }

  /** Nur für Tests: die Größe eines Karts setzen (> 0 = so viele Ticks riesig, < 0 = so viele Ticks winzig, 0 = normal). */
  debugSize(slot: number, size: number): void {
    const k = this.karts.get(slot);
    if (k) k.state.size = Math.max(-32000, Math.min(32000, Math.round(size)));
  }

  /** Nur für Tests: ein Kart so treffen, als wäre es in einen Ölfleck gefahren. */
  debugHit(slot: number): void {
    const k = this.karts.get(slot);
    if (k) this.applyHit(k);
  }

  /**
   * Nur für Tests: ein Kart an eine Stelle der Strecke setzen – Meter hinter
   * der Startlinie bzw., mit branch ≥ 0, Meter hinter der Gabelung dieser Abzweigung.
   */
  /** Nur für Tests: stellt die Rennzeit auf seconds Sekunden nach „Los“ (alles, was nach Plan geschieht, springt mit). */
  debugClock(seconds: number): void {
    if (this.phase !== RACE_RUNNING) return;
    this.goTick = this.tick - Math.max(0, Math.round(seconds * 60));
  }

  /**
   * Nur für Tests: beendet das laufende Rennen sofort. order nennt die Plätze (slots) in der
   * Reihenfolge des Zieleinlaufs; wer fehlt, folgt im aktuellen Stand des Rennens.
   */
  debugFinish(order: number[] = []): void {
    if (this.phase !== RACE_RUNNING) return;
    this.rank();
    const rest = [...this.karts.values()]
      .sort((a, b) => a.place - b.place)
      .map((k) => k.slot)
      .filter((slot) => !order.includes(slot));
    let n = 0;
    for (const slot of [...order, ...rest]) {
      const k = this.karts.get(slot);
      if (!k) continue;
      k.finished = true;
      k.finishTicks = Math.max(1, this.tick - this.goTick) + n++;
    }
    if (this.firstFinishTick < 0) this.firstFinishTick = this.tick;
    this.resultsAtTick = this.tick;
    this.rank();
  }

  debugPlace(slot: number, meters: number, lat = 0, branch = -1, up = 0): void {
    const k = this.karts.get(slot);
    if (!k) return;
    const t = TRACK;
    const br = t.branches[branch];
    const seg = br ? br.first + Math.max(0, Math.min(br.count - 1, Math.round(meters / t.step) - 1)) : wrapSeg(t, Math.round(meters / t.step));
    const before = k.state.seg;
    k.state.seg = seg;
    k.state.x = t.px[seg] + rightX(t, seg) * lat;
    k.state.z = t.pz[seg] + rightZ(t, seg) * lat;
    // up: so viele Meter über der Fahrbahn loslassen (das Kart fällt oder sinkt dann von dort)
    // (Auf einem Kippbrett oder Ponton zählt die Fahrbahn, wie sie gerade liegt.)
    const g = t.boards.length > 0 ? groundNow(t, seg, 0, lat, this.tick - this.goTick) : NO_GROUND;
    k.state.y = (g === NO_GROUND ? t.py[seg] + lat * t.bank[seg] : g) + up;
    k.state.heading = Math.atan2(t.tx[seg], t.tz[seg]);
    k.state.vx = k.state.vy = k.state.vz = 0;
    k.progress = addProgress(t, k.progress, before, seg);
    copyState(k.prev, k.state);
  }

  // -----------------------------------------------------------------------

  /** Figur eines Platzes: Menschen fahren ihre Wahl, KI-Gegner die Figur ihres Platzes. */
  private charOf(slot: number, bot: boolean): number {
    const c = bot ? undefined : this.chars[slot];
    return c === undefined || c < 0 ? slot % CHARACTERS.length : c % CHARACTERS.length;
  }

  private createKart(slot: number, bot: boolean): HostKart {
    const state = gridState(slot, this.charOf(slot, bot));
    return {
      slot,
      local: slot === this.localSlot && !bot,
      bot,
      online: true,
      brain: bot ? newBrain(slot, this.aiLevel) : null,
      autoPilot: null,
      state,
      prev: copyState(newState(), state),
      ptick: 0,
      ack: 0,
      lastSeq: 0,
      queue: [],
      starved: 0,
      interp: new EntityInterp(HOST_INTERP_DELAY),
      cmdsIn: 0,
      cmdsDropped: 0,
      progress: progDelta(TRACK, 0, state.seg),
      lap: 1,
      place: 1,
      finished: false,
      finishTicks: 0,
      bumpCooldown: 0,
      lastSpin: 0,
      chainLock: 0,
      out: 0,
      davidRole: 0,
      davidSince: -DAVID_HOLD,
    };
  }

  private fx(k: HostKart, kind: FxKind): void {
    if (!k.bot) this.onFx?.(k.slot, kind);
  }

  /** Einen Schritt für ein Kart rechnen und dessen Folgen behandeln. */
  private advance(k: HostKart, cmd: Cmd): void {
    const before = k.state.seg;
    const progressBefore = k.progress;
    const flying = k.state.rocket > 0;
    const drinking = k.state.gold > GOLD_TICKS;
    const planting = k.state.plant > 0;
    const hook = k.state.hook;
    const ev = stepKart(k.state, cmd, this.env);
    // Enterhaken: Er verlässt die Hand – jetzt steht fest, wen oder was er trifft. Sitzt er, ruckt es an der Leine.
    if (hook > 0 && hook <= HOOK_SWING_TICKS && k.state.hook > HOOK_SWING_TICKS) this.aimHook(k, true);
    if (hook > 0 && hook <= HOOK_LATCH && k.state.hook > HOOK_LATCH) this.fx(k, 'boost');
    // Eingesteckt: der Bohrer sitzt jetzt neben dem Kart im Boden.
    if (planting && k.state.plant === 0) this.spawnDrill(k);
    // Ausgetrunken: jetzt ist das Kart gold.
    if (drinking && k.state.gold === GOLD_TICKS) this.fx(k, 'boost');
    k.ptick++;
    k.progress = addProgress(TRACK, k.progress, before, k.state.seg);
    if (flying && k.state.rocket === 0) this.rocketLanded(k, progressBefore, before);

    if (ev & EV_USE_TIRE) this.spawnTire(k);
    if (ev & EV_USE_OIL) this.spawnDrop(k, THING_OIL);
    if (ev & EV_USE_SMOKE) this.spawnDrop(k, THING_SMOKE);
    if (ev & EV_USE_TOP) this.spawnTop(k);
    if (ev & EV_USE_EMP) this.shortCircuit(k);
    if (ev & EV_USE_ROCKET) this.aimRocket(k, true);
    // Kleber: Pistole draußen – Ziel wählen; der Klumpen kommt an.
    if (k.state.glueShot === 1) this.aimGlue(k);
    if (k.state.glueShot === GLUE_HIT) this.glueHit(k);
    if (ev & EV_USE_KITE) this.fx(k, 'boost');
    if (ev & (EV_USE_BOOST | EV_TURBO | EV_PAD | EV_DRAFT)) this.fx(k, 'boost');
    // Treffer durch die Strecke selbst (Verkehr, Geysir, Lavabombe) sagt der Bildschirm eines
    // Mitspielers selbst vorher und meldet sie dort – von hier aus nur für das eigene Kart.
    if (k.local && ev & (EV_HIT | EV_FLAT)) this.fx(k, 'hit');
    if (k.local && ev & EV_BLOCK) this.fx(k, 'block');
    if (ev & EV_ITEM_READY) this.fx(k, 'item');
    if (ev & EV_WALL) this.fx(k, 'wall');
    if (ev & EV_LAND) this.fx(k, 'land');
    if (ev & EV_FALL) this.fx(k, 'fall');
    // Trampolin: Federn spürt man – perfekt getimt wie einen Schub.
    const spring = springEvent(k.state);
    if (spring & SPRING_PERFECT) this.fx(k, 'boost');
    else if (spring !== 0) this.fx(k, 'land');

    if (!k.finished && this.phase === RACE_RUNNING && k.progress >= this.laps * TRACK.n) {
      k.finished = true;
      k.finishTicks = this.tick - this.goTick;
      if (this.firstFinishTick < 0) this.firstFinishTick = this.tick;
      this.fx(k, 'finish');
    }
    const lap = Math.max(1, Math.min(this.laps, Math.floor(k.progress / TRACK.n) + 1));
    if (lap > k.lap && !k.finished) this.fx(k, lap === this.laps ? 'finallap' : 'lap');
    // Die Runde zählt nie zurück, auch wenn jemand rückwärts über die Linie rollt.
    if (lap > k.lap) k.lap = lap;
  }

  private random(): number {
    this.rand = (this.rand * 16807) % 2147483647;
    return this.rand / 2147483647;
  }

  /** Glückspilz (Heinz, Gustav): in der Hälfte der Kisten ein Top-Item – vorn Get Gold und Super-Autopilot, dahinter
   * auch Rakete und Bohrer –, sonst die gewöhnliche Auslosung (so kann weiter alles kommen). */
  private luckyItem(place: number, count: number, behind = 0, rocketBox = false): number {
    if (this.random() >= LUCKY_SHARE) return rocketBox ? this.rocketBoxItem(place, count, behind) : this.pickItem(place, count, behind);
    const pool = count > 1 && place > 1 ? [ITEM_SUPER, ITEM_GOLD, ITEM_ROCKET, ITEM_DRILL] : [ITEM_SUPER, ITEM_GOLD];
    return pool[Math.floor(this.random() * pool.length)];
  }

  /** Raketenkiste: hinter dem Führenden immer eine Rakete, auf Platz 1 (und allein) das gewöhnliche Item. */
  private rocketBoxItem(place: number, count: number, behind = 0): number {
    return count > 1 && place > 1 ? ITEM_ROCKET : this.pickItem(place, count, behind);
  }

  /** Wer vorn liegt, bekommt eher Abwehr; wer hinten liegt, eher Schub und Angriff. */
  private pickItem(place: number, count: number, behind = 0): number {
    // Raketenhagel: aus jeder Kiste kommt eine Rakete.
    if (this.cur === MOD_ROCKETS) return ITEM_ROCKET;
    let table: number[];
    // Reihenfolge: Zisch, Rollreifen, Ölfleck, Brummkreisel, Stoßfänger, Kurzschluss, Nebelkerze, Kugel, Abschleppdrache, Rakete, Gleiter, Get Gold, Bohrer, Kleber, Enterhaken (+ Autopilot)
    // (Den Gleiter bekommt jeder; vorn etwas seltener. Get Gold auch – vorn selten, hinten etwa jede zehnte Kiste.
    // Den Bohrer nie auf Platz 1; dahinter mit (Platzanteil)^1,5 steigend bis DRILL_WEIGHT_LAST auf dem letzten Platz –
    // bei vier Fahrern auf Platz 2 in knapp 2 %, auf Platz 3 in gut 5 %, hinten in jeder neunten Kiste. Den Kleber
    // – Abwehr wie Öl, er trifft den Nächsten dahinter – eher vorn und in der Mitte, hinten selten, allein gar nicht.)
    const drill = count > 1 && place > 1 ? DRILL_WEIGHT_LAST * Math.pow((place - 1) / (count - 1), 1.5) : 0;
    // Den Enterhaken nie auf Platz 1 (und nie allein), am häufigsten auf Platz 2, dann 3 und 4 – nach dem Platz, nicht nach
    // der Zahl der Fahrer: Auch im Duell ist der Zweite der, der am ehesten jemanden dicht vor sich hat.
    const hook = count > 1 ? HOOK_WEIGHT[Math.min(place, HOOK_WEIGHT.length - 1)] : 0;
    if (count <= 1) table = [37, 14, 8, 0, 10, 0, 6, 20, 0, 0, 12, 5, 0, 0, 0];
    else if (place === 1) table = [14, 8, 21, 0, 21, 0, 17, 8, 0, 0, 7, 3, 0, 10, 0];
    // (Hinten machen Zisch, Rollreifen, Brummkreisel, Kurzschluss und Roboter dem Bohrer Platz.)
    else if (place === count) table = [15, 9, 0, 19, 6, 12, 0, 6, 0, ROCKET_WEIGHT, 10, GOLD_WEIGHT_LAST, drill, 2, hook];
    else table = [16, 16, 8, 15, 10, 6, 8, 9, 0, 0, 12, 7, drill, 8, hook];
    // Der Abschleppdrache ist die Aufholhilfe für Abgehängte: nur auf dem letzten Platz
    // (bei vier Fahrern auch dem vorletzten), und nur mit deutlichem Rückstand.
    if (count > 1 && behind > KITE_MIN_GAP) {
      if (place === count) table[8] = 22;
      else if (count >= 4 && place === count - 1) table[8] = 8;
    }
    // Der Enterhaken macht sich bei den gewöhnlichen Items Platz (die Summe der Tabelle bleibt, wie sie ohne ihn wäre).
    if (hook > 0) {
      let plain = 0;
      for (const i of HOOK_FROM) plain += table[i];
      const keep = Math.max(0, (plain - hook) / plain);
      for (const i of HOOK_FROM) table[i] *= keep;
    }
    // Der Autopilot: auf jedem Platz, nach hinten häufiger. Wie der Enterhaken macht er sich Platz, hier bei den häufigen
    // Items – Rakete, Drache, Bohrer, Get Gold und die seltenen bleiben so häufig, wie sie waren.
    const auto = count > 1 ? AUTO_WEIGHT[0] + ((AUTO_WEIGHT[1] - AUTO_WEIGHT[0]) * (place - 1)) / (count - 1) : AUTO_WEIGHT[0];
    let common = 0;
    for (const i of AUTO_FROM) common += table[i];
    if (common > 0) {
      const keep = Math.max(0, (common - auto) / common);
      for (const i of AUTO_FROM) table[i] *= keep;
    }
    table.push(auto);
    // Auf Platz 3 und 4 wandert ein Teil des Brummkreisels zum Autopiloten: AUTO_FROM_TOP Prozentpunkte der ganzen Auslosung.
    const shift = AUTO_FROM_TOP[place] ?? 0;
    if (shift > 0 && table[3] > 0) {
      let sum = 0;
      for (const w of table) sum += w;
      const w = Math.min(table[3], (shift / 100) * sum);
      table[3] -= w;
      table[table.length - 1] += w;
    }
    // Super-Autopilot: nur für den Letzten, in SUPER_SHARE der Fälle – der Anteil kommt zu gleichen Teilen von den
    // SUPER_FROM dort häufigsten Items.
    let superW = 0;
    if (place === count) {
      let sum = 0;
      for (const w of table) sum += w;
      const top = table.map((_, i) => i).sort((a, b) => table[b] - table[a]).slice(0, SUPER_FROM);
      for (const i of top) {
        const w = Math.min(table[i], (SUPER_SHARE * sum) / SUPER_FROM);
        table[i] -= w;
        superW += w;
      }
    }
    table.push(superW);
    // In der Spezialrunde gibt es keinen Autopiloten: Er plant mit der gewöhnlichen Physik und käme mit der veränderten nicht zurecht.
    if (this.mod !== MOD_NONE) {
      table[table.length - 1] = 0;
      table[table.length - 2] = 0;
    }
    // Die Rakete gibt es nur auf dem letzten Platz, und selten (etwa jede elfte Kiste) – unabhängig vom Drachen, der dort auch drin bleibt.
    const items = [ITEM_BOOST, ITEM_TIRE, ITEM_OIL, ITEM_TOP, ITEM_GUARD, ITEM_EMP, ITEM_SMOKE, ITEM_ROBOT, ITEM_KITE, ITEM_ROCKET, ITEM_WING, ITEM_GOLD, ITEM_DRILL, ITEM_GLUE, ITEM_HOOK, ITEM_AUTO, ITEM_SUPER];
    let total = 0;
    for (const w of table) total += w;
    let r = this.random() * total;
    for (let i = 0; i < table.length; i++) {
      r -= table[i];
      if (r < 0) return items[i];
    }
    return ITEM_BOOST;
  }

  /** Überraschungsei: Die Kiste knallt (Treffer mit Satz in die Luft) – oder gibt ein starkes Item. */
  private surprise(k: HostKart): void {
    const s = k.state;
    if (this.random() < SURPRISE_DUD) {
      this.applyHit(k);
      this.pop(k, 8);
      return;
    }
    const pool = k.place === 1 ? [ITEM_GOLD, ITEM_KITE, ITEM_WING] : [ITEM_GOLD, ITEM_ROCKET, ITEM_KITE, ITEM_HOOK, ITEM_DRILL];
    s.nextItem = pool[Math.min(pool.length - 1, Math.floor(this.random() * pool.length))];
    s.roulette = ROULETTE_TICKS;
    this.fx(k, 'pickup');
  }

  /** Rückstand auf das Kart davor in Metern (0 für den Führenden). */
  private gapAhead(k: HostKart): number {
    let gap = Infinity;
    for (const o of this.karts.values()) {
      if (o !== k && o.progress > k.progress) gap = Math.min(gap, (o.progress - k.progress) * TRACK.step);
    }
    return gap === Infinity ? 0 : gap;
  }

  private addThing(kind: number, k: HostKart, x: number, y: number, z: number, life: number): Thing {
    // Zu viele derselben Art: das älteste verschwindet.
    let same = 0;
    for (const t of this.thingList) if (t.kind === kind) same++;
    if (same >= (this.cur === MOD_LEAK && kind === THING_OIL ? MAX_PER_KIND * 2 : MAX_PER_KIND)) {
      const i = this.thingList.findIndex((t) => t.kind === kind);
      this.thingList.splice(i, 1);
    }
    const thing: Thing = {
      id: this.newId(),
      kind,
      ttl: life / 60,
      x,
      y,
      z,
      vx: 0,
      vz: 0,
      seg: k.state.seg,
      owner: k.slot,
      safe: 0,
      life,
      bounces: 0,
      floating: 0,
      pos: 0,
      lat: 0,
      target: -1,
      age: 0,
      stage: 0,
      prog: 0,
      speed: 0,
      arrive: 0,
      goal: Number.NaN,
    };
    this.thingList.push(thing);
    return thing;
  }

  private spawnTire(k: HostKart): void {
    const fx = Math.sin(k.state.heading);
    const fz = Math.cos(k.state.heading);
    const tire = this.addThing(THING_TIRE, k, k.state.x + fx * 2.4, k.state.y + TIRE_RADIUS, k.state.z + fz * 2.4, TIRE_LIFE_TICKS);
    tire.vx = fx * TIRE_SPEED;
    tire.vz = fz * TIRE_SPEED;
    tire.safe = 20;
  }

  /** Ölfleck oder Rauchwolke: bleibt hinter dem Kart liegen. */
  private spawnDrop(k: HostKart, kind: number): void {
    const t = TRACK;
    const back = kind === THING_OIL ? 2.8 : 4;
    const x = k.state.x - Math.sin(k.state.heading) * back;
    const z = k.state.z - Math.cos(k.state.heading) * back;
    projectOnTrack(t, x, z, k.state.seg);
    const g = groundNow(t, proj.seg, proj.along, proj.lat, this.tick - this.goTick);
    // Öl braucht Boden; Rauch hängt auch in der Luft.
    if (g === NO_GROUND && kind === THING_OIL) return;
    const drop = this.addThing(kind, k, x, g === NO_GROUND ? k.state.y : g, z, kind === THING_OIL ? OIL_LIFE_TICKS : SMOKE_LIFE_TICKS);
    drop.seg = proj.seg;
    drop.safe = 45;
  }

  /** Brummkreisel: saust die Strecke entlang und steuert auf das Kart vor dem Werfer zu. */
  private spawnTop(k: HostKart): void {
    const t = TRACK;
    projectOnTrack(t, k.state.x, k.state.z, k.state.seg);
    const top = this.addThing(THING_TOP, k, k.state.x, k.state.y + 0.6, k.state.z, TOP_LIFE_TICKS);
    // pos zählt die Meter seit dem Punkt des Abschnitts seg.
    top.seg = walk(t, proj.seg, 3);
    top.pos = 0;
    top.lat = proj.lat;
    top.safe = 30;
    for (const o of this.karts.values()) if (o.place === k.place - 1 && !o.finished) top.target = o.slot;
  }

  /** Bohrer: wen er sucht – den Führenden, der noch fährt, aber nie seinen Werfer (liegt der vorn, den Zweiten). */
  private drillTarget(owner: number): HostKart | null {
    let best: HostKart | null = null;
    for (const o of this.karts.values()) {
      if (o.slot === owner || o.finished) continue;
      if (!best || o.place < best.place) best = o;
    }
    return best;
  }

  /**
   * Bohrer: eingesteckt – er sitzt rechts neben dem Kart (etwas vor der Mitte) im Boden, auf der Fahrbahn bzw. dem
   * Seitenstreifen. Ist dort kein Boden (Lücke, Kante ohne Bande), steckt er ein Stück weiter vorn in der Mitte.
   */
  private spawnDrill(k: HostKart): void {
    const t = TRACK;
    const s = k.state;
    const fx = Math.sin(s.heading);
    const fz = Math.cos(s.heading);
    // Rechts von der Fahrtrichtung ist (−fz, fx).
    const x = s.x - fz * DRILL_SIDE + fx * DRILL_FORE;
    const z = s.z + fx * DRILL_SIDE + fz * DRILL_FORE;
    projectOnTrack(t, x, z, s.seg);
    let seg = proj.seg;
    let along = proj.along;
    const room = Math.max(0, t.wh[seg] - 0.6);
    let lat = Math.max(-room, Math.min(room, proj.lat));
    const time = this.tick - this.goTick;
    let g = groundNow(t, seg, along, lat, time);
    if (g === NO_GROUND) {
      for (let i = 0; i < 400 && (t.respawn[seg] !== seg || (t.edge[seg] & EDGE_GAP) !== 0); i++) seg = t.next[seg];
      along = 0;
      lat = Math.max(-t.rh[seg] + 1, Math.min(t.rh[seg] - 1, lat));
      g = centerHeight(t, seg, 0) + lat * t.bank[seg];
    }
    // Der Bohrer zählt in Abschnitten ab dem Punkt seg nach vorn.
    if (along < 0) {
      seg = t.prev[seg];
      along += t.step;
    }
    const th = this.addThing(THING_DRILL, k, 0, g, 0, DRILL_ARRIVE_MAX + DRILL_RISE_TICKS + 60);
    th.seg = seg;
    th.pos = Math.min(along, t.step * 0.999);
    th.lat = lat;
    th.x = t.px[seg] + t.tx[seg] * th.pos + rightX(t, seg) * lat;
    th.z = t.pz[seg] + t.tz[seg] * th.pos + rightZ(t, seg) * lat;
    th.prog = k.progress + progDelta(t, s.seg, seg);
    const target = this.drillTarget(k.slot);
    th.target = target ? target.slot : -1;
  }

  /** Bohrer unter der Erde: Lage aus Abschnitt, Weg im Abschnitt und seitlicher Lage (y = Höhe der Fahrbahn darüber). */
  private placeDrill(th: Thing): void {
    const t = TRACK;
    const seg = th.seg;
    th.x = t.px[seg] + t.tx[seg] * th.pos + rightX(t, seg) * th.lat;
    th.z = t.pz[seg] + t.tz[seg] * th.pos + rightZ(t, seg) * th.lat;
    th.y = centerHeight(t, seg, th.pos) + th.lat * t.bank[seg];
  }

  /**
   * Bohrer, ein Schritt. Erst dreht er sich DRILL_DIG_TICKS lang an der Stelle ein. Dann fährt er unter der Erde die
   * Strecke entlang zu einem Punkt knapp vor seinem Ziel (dem Führenden, nie dem Werfer) – auf dem kürzeren Weg im Kreis
   * der Strecke, an Gabelungen dort entlang, wo das Ziel fährt. Beim Losfahren legt er fest, wann er dort auftaucht
   * (je weiter, desto später, spätestens DRILL_ARRIVE_MAX nach dem Einstecken), und diese Zeit hält er in jedem Fall:
   * Er wird gleichmäßig schneller und plant dafür in jedem Schritt neu (das Ziel fährt im Plan mit seinem jetzigen Tempo
   * weiter – ändert es das Tempo oder wechselt die Führung, ändert sich der Plan). Ist die Zeit um, bricht er dort durch,
   * wo das Ziel gerade ist (ein Stück davor), und explodiert DRILL_RISE_TICKS später – oder schon früher, sobald das Ziel
   * ihn erreicht. Getroffen wird wie vom Brummkreisel. Gibt true zurück, wenn er explodiert ist.
   */
  private stepDrill(th: Thing): boolean {
    const t = TRACK;
    if (th.stage > 0) {
      // Durchbruch: er steht und bohrt sich hoch.
      th.stage++;
      th.life = Math.max(1, DRILL_RISE_TICKS - th.stage + 1);
      const target = th.target >= 0 ? this.karts.get(th.target) : undefined;
      const o = target && !target.finished ? target.state : null;
      const near = o ? Math.hypot(o.x - th.x, o.z - th.z) : Infinity;
      const level = o ? Math.abs(o.y - th.y) < 4 : false;
      if (th.stage > DRILL_RISE_TICKS || (th.stage > 12 && near < DRILL_TOUCH && level)) {
        if (target && o && near <= DRILL_HIT_RANGE && level) this.applyHit(target);
        return true;
      }
      return false;
    }
    const target = this.drillTarget(th.owner);
    th.target = target ? target.slot : -1;
    if (th.age <= DRILL_DIG_TICKS) {
      // Eindrehen an der Stelle.
      th.vx = 0;
      th.vz = 0;
      return false;
    }
    // Ziel: ein Punkt knapp vor dem Führenden (in Abschnitten des Rennfortschritts) und dessen Tempo längs der Strecke.
    let vt = 0;
    let aim: number;
    let route = 0;
    if (target) {
      const o = target.state;
      const os = o.seg < t.total ? o.seg : 0;
      // (Beim Zurücksetzen und als Rakete fährt es nicht.)
      if (o.respawn === 0 && o.rocket === 0) vt = Math.max(0, o.vx * t.tx[os] + o.vz * t.tz[os]);
      aim = target.progress + (DRILL_LEAD + (vt * DRILL_RISE_TICKS) / 60) / t.step;
      const kb = t.branchOf[os];
      if (kb >= 0) route = 1 << kb;
    } else {
      // Niemand mehr da: ein Stück voraus durchbrechen (einmal festgelegt).
      if (th.goal !== th.goal) th.goal = th.prog + DRILL_NO_TARGET / t.step;
      aim = th.goal;
    }
    // In die Runde des Ziels bringen: kürzester Weg im Kreis der Strecke (−n/2 … n/2).
    const n = t.n;
    let here = th.prog + th.pos / t.step;
    const laps = Math.floor((aim - here + n / 2) / n);
    if (laps !== 0) {
      th.prog += laps * n;
      here += laps * n;
      if (!target) th.goal += laps * n;
    }
    // u: Lage relativ zum Zielpunkt (Meter, negativ = dahinter).
    const u = (here - aim) * t.step;
    if (th.arrive === 0) {
      // Losfahren: Ankunftszeit festlegen.
      const travel = DRILL_TRAVEL_BASE + DRILL_TRAVEL_SPAN * Math.sqrt(Math.min(1.5, Math.abs(u) / DRILL_SPAN_AT));
      th.arrive = Math.min(DRILL_ARRIVE_MAX, th.age + Math.round(travel * 60));
      th.speed = DRILL_CRAWL;
    }
    const remain = th.arrive - th.age;
    let w = th.speed - vt;
    if (remain <= 0) {
      // Zeit um. Hat das Ziel gerade keinen Boden unter sich (Sprung, Gleitflug, Absturz, Rakete) oder springt es gleich
      // ab (Schanze, Lücke, Flugstrecke direkt voraus), fährt er unter ihm mit, bis es wieder Boden hat – längstens bis
      // DRILL_ARRIVE_MAX. Sonst: Durchbruch.
      const o = target ? target.state : null;
      const away = !!o && (o.respawn > 0 || o.rocket > 0 || (o.flags & FLAG_AIR) !== 0 || this.takeoffAhead(o, vt));
      if (!away || th.age >= DRILL_ARRIVE_MAX) {
        this.surfaceDrill(th, target ?? null, vt);
        return false;
      }
      w = -u * 4;
    } else {
      // w: Tempo gegenüber dem Zielpunkt. Plan: gleichmäßig beschleunigen, so dass er zur festgelegten Zeit dort ist –
      // aus dem jetzigen Stand neu gerechnet; in den letzten Schritten genau hin.
      const r = remain / 60;
      if (remain > 3) w += (2 * (-u - w * r)) / (r * r) / 60;
      else w = -u / r;
    }
    let v = Math.max(-DRILL_V_CAP, Math.min(DRILL_V_CAP, vt + w));
    th.speed = v;
    // Längs der Strecke weiter (rückwärts über die Vorgänger).
    th.pos += v / 60;
    while (th.pos >= t.step) {
      th.pos -= t.step;
      const from = th.seg;
      th.seg = walk(t, from, 1, route);
      th.prog += progDelta(t, from, th.seg);
    }
    while (th.pos < 0) {
      th.pos += t.step;
      const from = th.seg;
      th.seg = t.prev[from];
      th.prog += progDelta(t, from, th.seg);
    }
    // Seitlich: in der Mitte; nah am Ziel auf dessen Spur, damit er unter ihm hindurchzieht.
    let wantLat = 0;
    let rate = 3;
    if (target && Math.abs(u) < 90) {
      projectOnTrack(t, target.state.x, target.state.z, target.state.seg);
      const room = Math.max(0, t.rh[th.seg] - 1);
      wantLat = Math.max(-room, Math.min(room, proj.lat));
      rate = 10;
    }
    const dl = Math.max(-rate / 60, Math.min(rate / 60, wantLat - th.lat));
    th.lat += dl;
    const fromX = th.x;
    const fromZ = th.z;
    this.placeDrill(th);
    v = Math.hypot(th.x - fromX, th.z - fromZ) * 60;
    // Geschwindigkeit für die Darstellung (und das Weiterrechnen zwischen zwei Ständen beim Mitspieler)
    th.vx = (th.x - fromX) * 60;
    th.vz = (th.z - fromZ) * 60;
    // Ein Sprung (auf die andere Seite einer Abzweigung) ist keine Fahrt.
    if (v > DRILL_V_CAP * 1.5) {
      th.vx = 0;
      th.vz = 0;
    }
    th.life = Math.max(1, remain) + DRILL_RISE_TICKS;
    return false;
  }

  /** Bohrer: Springt dieses Kart gleich ab – liegt bis kurz hinter dem Punkt, an dem er durchbräche, eine Schanze, Lücke oder Flugstrecke? */
  private takeoffAhead(o: KartState, vt: number): boolean {
    const t = TRACK;
    projectOnTrack(t, o.x, o.z, o.seg);
    const kb = t.branchOf[proj.seg];
    const route = kb >= 0 ? 1 << kb : 0;
    const n = Math.ceil((DRILL_LEAD + (vt * DRILL_RISE_TICKS) / 60 + 8) / t.step);
    let seg = proj.seg;
    for (let i = 0; i < n; i++) {
      if (t.edge[seg] & (EDGE_RAMP | EDGE_GAP | EDGE_GLIDE)) return true;
      seg = walk(t, seg, 1, route);
    }
    return false;
  }

  /**
   * Bohrer: die Zeit ist um – Durchbruch direkt vor dem Ziel (auf dessen Spur und Weg), dort, wo gerade Boden ist (sonst
   * das nächste Stück davor, das trägt).
   */
  private surfaceDrill(th: Thing, target: HostKart | null, vt: number): void {
    const t = TRACK;
    let seg = th.seg;
    let lat = th.lat;
    let route = 0;
    if (target) {
      const o = target.state;
      projectOnTrack(t, o.x, o.z, o.seg);
      const kb = t.branchOf[proj.seg];
      lat = proj.lat;
      route = kb >= 0 ? 1 << kb : 0;
      seg = walk(t, proj.seg, Math.round((DRILL_LEAD + (vt * DRILL_RISE_TICKS) / 60) / t.step), route);
    }
    const time = this.tick - this.goTick;
    const room = (k: number): number => Math.max(0, t.rh[k] - 1);
    const latAt = (k: number): number => Math.max(-room(k), Math.min(room(k), lat));
    // (Durch ein Trampolin bricht er nicht – das Tuch ist kein Boden für ihn: dann ein Stück weiter vorn.)
    const solid = (k: number): number => {
      const g = groundNow(t, k, 0, latAt(k), time);
      return trampLanding(t, k, latAt(k), g) >= 0 ? NO_GROUND : g;
    };
    let g = solid(seg);
    for (let i = 0; i < 80 && g === NO_GROUND; i++) {
      seg = walk(t, seg, 1, route);
      g = solid(seg);
    }
    // (Nirgends Boden in der Nähe: dort, wo man nach einem Sturz wieder aufgesetzt würde.)
    if (g === NO_GROUND) for (let i = 0; i < 400 && (t.respawn[seg] !== seg || (t.edge[seg] & EDGE_GAP) !== 0); i++) seg = t.next[seg];
    th.seg = seg;
    th.pos = 0;
    th.lat = latAt(seg);
    this.placeDrill(th);
    if (g !== NO_GROUND) th.y = g;
    th.vx = 0;
    th.vz = 0;
    th.speed = 0;
    th.stage = 1;
    th.life = DRILL_RISE_TICKS;
  }

  /** Kurzschluss: trifft alle, die vor dem Auslöser liegen (als Führender: alle anderen). */
  private shortCircuit(k: HostKart): void {
    for (const o of this.karts.values()) {
      if (o === k || o.finished) continue;
      if (k.place > 1 && o.place > k.place) continue;
      const r = stallKart(o.state);
      if (r === HIT_BLOCKED) this.fx(o, 'block');
      else if (r !== HIT_NONE) this.fx(o, 'stall');
    }
  }

  /** Raketen im Flug: den Landepunkt jeden Tick dem Ziel nachführen. */
  private aimRockets(): void {
    for (const k of this.karts.values()) if (k.state.rocket > 0) this.aimRocket(k, false);
  }

  /**
   * Landepunkt einer Rakete setzen. Beim Zünden wird das Ziel gewählt: der Fahrer einen Platz weiter vorn (wer schon im Ziel
   * ist, zählt nicht; ersatzweise der nächste, der noch fährt). Gelandet wird ein paar Meter vor ihm, auf seiner Spur – aber
   * nie über einer Lücke oder an einer Stelle, an der man nicht abgesetzt werden darf (dann ein Stück weiter vorn).
   */
  private aimRocket(k: HostKart, choose: boolean): void {
    const t = TRACK;
    const s = k.state;
    if (choose) {
      let target: HostKart | null = null;
      for (const o of this.karts.values()) if (o !== k && !o.finished && o.place === k.place - 1) target = o;
      if (!target) {
        for (const o of this.karts.values()) {
          if (o === k || o.finished || o.progress <= k.progress) continue;
          if (!target || o.progress < target.progress) target = o;
        }
      }
      s.aimSlot = target ? target.slot : -1;
    }
    const target = s.aimSlot >= 0 ? this.karts.get(s.aimSlot) : undefined;
    let seg: number;
    let lat = 0;
    if (target) {
      projectOnTrack(t, target.state.x, target.state.z, target.state.seg);
      seg = walk(t, proj.seg, Math.round(ROCKET_LAND_AHEAD / t.step));
      lat = proj.lat;
    } else {
      // Ohne Ziel (alle anderen im Ziel): ein Stück voraus, gerechnet vom Startpunkt – nur einmal festlegen.
      if (!choose) return;
      seg = walk(t, s.seg, Math.round(ROCKET_NO_TARGET / t.step));
    }
    for (let i = 0; i < 400 && (t.respawn[seg] !== seg || (t.edge[seg] & EDGE_GAP) !== 0); i++) seg = t.next[seg];
    const room = Math.max(0, t.rh[seg] - 1.5);
    lat = Math.max(-room, Math.min(room, lat));
    s.aimSeg = seg;
    s.aimX = t.px[seg] + rightX(t, seg) * lat;
    s.aimZ = t.pz[seg] + rightZ(t, seg) * lat;
    s.aimY = centerHeight(t, seg, 0) + lat * t.bank[seg] + 0.6;
    // (Auf einem Kippbrett: so, wie die Platte bei der Landung liegt.)
    if (t.boards.length > 0) s.aimY += boardLift(t, seg, 0, lat, this.tick - this.goTick + Math.max(0, ROCKET_TICKS + 1 - s.rocket));
  }

  /**
   * Die Rakete ist gelandet: Rennfortschritt um die überflogene Strecke weiterschreiben (der Sprung ist zu weit für
   * addProgress) und das Ziel treffen – genau wie ein Brummkreisel, wenn es noch in der Nähe des Landepunkts ist.
   */
  private rocketLanded(k: HostKart, progressBefore: number, fromSeg: number): void {
    const t = TRACK;
    const s = k.state;
    let gain = (t.prog[s.seg] - t.prog[fromSeg]) % t.n;
    if (gain < 0) gain += t.n;
    k.progress = Math.round((progressBefore + gain - t.prog[s.seg]) / t.n) * t.n + t.prog[s.seg];
    this.fx(k, 'boost');
    const target = s.aimSlot >= 0 ? this.karts.get(s.aimSlot) : undefined;
    s.aimSlot = -1;
    if (!target || target.finished) return;
    const o = target.state;
    if (Math.hypot(o.x - s.x, o.z - s.z) <= ROCKET_HIT_RANGE && Math.abs(o.y - s.y) < 5) this.applyHit(target);
  }

  /**
   * Kleber: Ziel ist der Fahrer direkt hinter dem Schützen – der Nächste dahinter auf der Strecke, höchstens GLUE_RANGE Meter
   * zurück. Ist dort niemand (oder ist der Nächste weiter weg), fliegt der Klumpen ins Leere und klatscht auf die Fahrbahn.
   */
  private aimGlue(k: HostKart): void {
    let target: HostKart | null = null;
    let gap = Infinity;
    for (const o of this.karts.values()) {
      if (o === k || o.finished) continue;
      const d = (k.progress - o.progress) * TRACK.step;
      if (d > 0 && d < gap) {
        gap = d;
        target = o;
      }
    }
    k.state.glueAim = target && gap <= GLUE_RANGE && target.state.respawn === 0 ? target.slot : -1;
  }

  /** Kleber: Der Klumpen kommt an. (Wer inzwischen abgestürzt und woanders aufgesetzt ist, entkommt.) */
  private glueHit(k: HostKart): void {
    const target = k.state.glueAim >= 0 ? this.karts.get(k.state.glueAim) : undefined;
    if (!target || target.finished) return;
    const o = target.state;
    if (Math.hypot(o.x - k.state.x, o.z - k.state.z) > GLUE_RANGE * 2 || Math.abs(o.y - k.state.y) > 8) return;
    const r = glueKart(o);
    if (r === HIT_BLOCKED) this.fx(target, 'block');
    else if (r !== HIT_NONE) this.fx(target, 'glue');
  }

  /** Enterhaken in der Luft oder im Zug: das Ziel jeden Tick dem Gezogenen nachführen. */
  private aimHooks(): void {
    for (const k of this.karts.values()) if (k.state.hook > HOOK_SWING_TICKS && k.state.hookAim >= 0) this.aimHook(k, false);
  }

  /**
   * Enterhaken: Ziel setzen. Beim Wurf (choose) wird gewählt: der nächste Fahrer voraus, der noch fährt, bis HOOK_REACH Meter
   * – sonst krallt sich der Haken HOOK_ANCHOR Meter voraus in die Fahrbahn, auf der eigenen Spur (über einer Lücke ein
   * Stück dahinter, wo wieder Boden ist). Danach folgt das Ziel dem Gezogenen; ist der nicht mehr zu halten (im Ziel,
   * abgestürzt, als Rakete davon), ist der Haken los.
   */
  private aimHook(k: HostKart, choose: boolean): void {
    const t = TRACK;
    const s = k.state;
    if (choose) {
      const slots: number[] = [];
      const states: KartState[] = [];
      for (const o of this.karts.values()) {
        if (o === k || o.finished) continue;
        slots.push(o.slot);
        states.push(o.state);
      }
      const i = hookTarget(t, s, states, HOOK_REACH);
      s.hookAim = i >= 0 ? slots[i] : -1;
      if (i < 0) {
        projectOnTrack(t, s.x, s.z, s.seg);
        const lat = proj.lat;
        const kb = t.branchOf[proj.seg];
        const route = kb >= 0 ? 1 << kb : 0;
        let seg = walk(t, routeSeg(t, proj.seg, route), Math.round(HOOK_ANCHOR / t.step), route);
        const time = this.tick - this.goTick;
        const latAt = (g: number): number => Math.max(-Math.max(0, t.rh[g] - 1.5), Math.min(Math.max(0, t.rh[g] - 1.5), lat));
        for (let n = 0; n < 60 && groundNow(t, seg, 0, latAt(seg), time) === NO_GROUND; n++) seg = walk(t, seg, 1, route);
        const l = latAt(seg);
        const g = groundNow(t, seg, 0, l, time);
        s.aimSeg = seg;
        s.aimX = t.px[seg] + rightX(t, seg) * l;
        s.aimZ = t.pz[seg] + rightZ(t, seg) * l;
        s.aimY = g === NO_GROUND ? centerHeight(t, seg, 0) + l * t.bank[seg] : g;
        s.aimV = 0;
        return;
      }
    }
    const target = this.karts.get(s.hookAim);
    if (!target || target.finished || target.state.respawn > 0 || target.state.rocket > 0) {
      dropHook(s);
      return;
    }
    const o = target.state;
    s.aimSeg = o.seg;
    s.aimX = o.x;
    s.aimY = o.y;
    s.aimZ = o.z;
    // (Tempo längs der Strecke: damit rechnet jeder Schritt – und die Vorhersage eines Mitspielers – das Ziel weiter.)
    s.aimV = o.seg < t.total ? o.vx * t.tx[o.seg] + o.vz * t.tz[o.seg] : 0;
  }

  private applyHit(k: HostKart): void {
    const r = hitKart(k.state);
    if (r === HIT_BLOCKED) this.fx(k, 'block');
    else if (r !== HIT_NONE) this.fx(k, 'hit');
  }

  /** Rechenzeit des Autopiloten für den eigenen Fahrer (ms je Tick; für Messläufe änderbar). */
  autoBudgetMs = AUTO_BUDGET_MS;
  /** Für wiederholbare Messläufe: statt Millisekunden so viele Suchschritte je Tick, für alle Autopiloten (null = ms). */
  autoBudgetSteps: number | null = null;

  /** Name des Fahrers auf einem Platz (setzt die App aus der Lobby; ohne: keiner). */
  nameOf: (slot: number) => string = () => '';

  /** Für Tests und Konsole: Rennfortschritt eines Fahrers (Abschnitte der Hauptstrecke, über Runden gezählt). */
  progressOf(slot: number): number {
    return this.karts.get(slot)?.progress ?? 0;
  }

  /** Für Tests und Konsole: Stand des Autopiloten des eigenen Fahrers (null = keiner). */
  autoStats(): Record<string, number | boolean> | null {
    const k = this.karts.get(this.localSlot);
    return k?.autoPilot ? { ...k.autoPilot.planner.stats } : null;
  }

  autoPath(out: number[]): number[] {
    const k = this.karts.get(this.localSlot);
    return autoPath(k && k.local ? k.autoPilot : null, k ? k.state : null, out);
  }

  /**
   * Autopilot: die Eingabe für kart k (own = die eigene des Fahrers – nur seine Item-Taste zählt). Geplant wird mit dem
   * Tempo-Faktor, mit dem das Kart gleich gerechnet wird (this.env.speedFactor); budgetMs = Rechenzeit für die Suche.
   */
  private autoInput(k: HostKart, own: Cmd, canDrive: boolean, raceTime: number, budgetMs: number): Cmd {
    // (Der eigene Fahrer bekommt die Hilfssuche im Web Worker dazu – die KI rechnet ohne.)
    k.autoPilot ??= new AutoPilot(k.slot, k.local ? plannerHelper() : null);
    // (Frisch eingeschaltet steht der Zähler noch auf AUTO_TICKS: neu planen, ohne Reste vom letzten Mal.)
    if (k.state.auto >= k.state.autoLen) k.autoPilot.stop();
    const others: KartState[] = [];
    for (const o of this.karts.values()) if (o !== k && !o.finished) others.push(o.state);
    const ctx: BotContext = { tick: this.tick, time: raceTime, place: k.place, smoke: false, boxes: this.boxTimers };
    const speed = this.env.speedFactor;
    const budget = this.autoBudgetSteps !== null ? { steps: this.autoBudgetSteps } : { ms: budgetMs };
    const cmd = k.autoPilot.cmd(k.state, others, canDrive, ctx, own, speed, budget, obstacles(this.thingList), this.boxMask());
    this.env.canDrive = canDrive;
    this.env.time = raceTime;
    this.env.speedFactor = speed;
    return cmd;
  }

  private inSmoke(s: KartState): boolean {
    for (const t of this.thingList) {
      if (t.kind === THING_SMOKE && Math.abs(t.y - s.y) < 4 && Math.hypot(t.x - s.x, t.z - s.z) < SMOKE_RADIUS) return true;
    }
    return false;
  }

  private newId(): number {
    this.nextId = (this.nextId % 250) + 1;
    return this.nextId;
  }

  private boxMask(): number {
    let mask = 0;
    for (let i = 0; i < this.boxTimers.length; i++) if (this.boxTimers[i] === 0) mask |= 1 << i;
    return mask >>> 0;
  }

  private stepItems(): void {
    const t = TRACK;
    const dt = 1 / 60;
    const racing = this.phase === RACE_RUNNING;

    // Kisten: nachwachsen und einsammeln
    for (let i = 0; i < this.boxTimers.length; i++) if (this.boxTimers[i] > 0) this.boxTimers[i]--;
    if (racing) {
      const count = this.karts.size;
      for (const k of this.karts.values()) {
        const s = k.state;
        if (k.finished || s.item !== ITEM_NONE || s.roulette > 0 || s.respawn > 0 || s.rocket > 0) continue;
        for (let i = 0; i < t.boxes.length; i++) {
          if (this.boxTimers[i] > 0) continue;
          const b = t.boxes[i];
          if (Math.abs(segDelta(t, b.seg, s.seg)) > 6 || Math.abs(s.y - b.y) > 2.5) continue;
          if (Math.hypot(s.x - b.x, s.z - b.z) < BOX_RADIUS) {
            this.boxTimers[i] = BOX_RESPAWN_TICKS;
            // (Test-Name: immer der Super-Autopilot – siehe TESTER_HASH.)
            if (this.cur === MOD_SURPRISE) {
              this.surprise(k);
              break;
            }
            // (Raketenkiste – PathFeatures.rocketRows: wer nicht vorn liegt, zieht immer eine Rakete; auf Platz 1 und allein
            // gilt die gewöhnliche Auslosung.)
            s.nextItem = isTester(this.nameOf(k.slot)) && this.mod === MOD_NONE ? ITEM_SUPER : isLucky(this.nameOf(k.slot)) ? this.luckyItem(k.place, count, this.gapAhead(k), b.rocket) : b.rocket ? this.rocketBoxItem(k.place, count, this.gapAhead(k)) : this.pickItem(k.place, count, this.gapAhead(k));
            s.roulette = ROULETTE_TICKS;
            this.fx(k, 'pickup');
            break;
          }
        }
      }
      // Pendelnde Hindernisse
      for (const h of t.hazards) {
        const lat = hazardLat(h, this.tick);
        const hx = t.px[h.seg] + rightX(t, h.seg) * lat;
        const hz = t.pz[h.seg] + rightZ(t, h.seg) * lat;
        const hy = t.py[h.seg] + lat * t.bank[h.seg];
        for (const k of this.karts.values()) {
          if (k.finished || Math.abs(k.state.y - hy) > 1.6) continue;
          if (Math.hypot(k.state.x - hx, k.state.z - hz) < HAZARD_RADIUS + KART_RADIUS) this.applyHit(k);
        }
      }
    }

    for (let i = this.thingList.length - 1; i >= 0; i--) {
      const th = this.thingList[i];
      if (th.safe > 0) th.safe--;
      th.age++;
      if (th.kind === THING_METEOR) {
        if (this.stepMeteor(th)) this.thingList.splice(i, 1);
        continue;
      }
      if (th.kind === THING_DRILL) {
        // Der Bohrer führt seine Restzeit selbst (bis zur Explosion) und trifft nur sein Ziel.
        const gone = this.stepDrill(th);
        th.ttl = th.life / 60;
        if (gone) this.thingList.splice(i, 1);
        continue;
      }
      let gone = --th.life <= 0;
      th.ttl = th.life / 60;
      let radius = 0;
      let reach = 1.5;

      if (th.kind === THING_TIRE) {
        // Rollreifen: geradeaus, an der Bande abprallen
        th.x += th.vx * dt;
        th.z += th.vz * dt;
        projectOnTrack(t, th.x, th.z, th.seg);
        th.seg = proj.seg;
        const side = proj.lat > 0 ? 1 : -1;
        const limit = sideLimit(t, th.seg, side) - TIRE_RADIUS;
        if (Math.abs(proj.lat) > limit) {
          if ((t.edge[th.seg] & (side > 0 ? EDGE_OPEN_R : EDGE_OPEN_L)) === 0) {
            const nx = rightX(t, th.seg) * side;
            const nz = rightZ(t, th.seg) * side;
            const over = Math.abs(proj.lat) - limit;
            th.x -= nx * over;
            th.z -= nz * over;
            proj.lat = side * limit;
            const vn = th.vx * nx + th.vz * nz;
            if (vn > 0) {
              th.vx -= 2 * vn * nx;
              th.vz -= 2 * vn * nz;
              th.bounces++;
            }
          }
        }
        const g = groundNow(t, th.seg, proj.along, proj.lat, this.tick - this.goTick);
        if (g === NO_GROUND) {
          // Über eine Kante oder Lücke hinaus: kurz weiterfliegen, dann ist er weg.
          th.y -= 0.12;
          if (++th.floating > 14) gone = true;
        } else {
          th.floating = 0;
          th.y = g + TIRE_RADIUS;
        }
        if (th.bounces > TIRE_BOUNCES) gone = true;
        // Am Verkehr zerschellt er.
        if ((t.vehicles.length > 0 || t.crawler) && trafficBlocks(t, th.x, th.y, th.z, TIRE_RADIUS, th.seg, this.tick - this.goTick)) gone = true;
        radius = KART_RADIUS + TIRE_RADIUS;
      } else if (th.kind === THING_OIL) {
        radius = OIL_RADIUS;
        reach = 0.6;
        // (Auf einem Kippbrett hebt und senkt sich der Fleck mit der Platte.)
        if (t.boards.length > 0 && th.seg < t.total && t.boardOf[th.seg] >= 0) {
          projectOnTrack(t, th.x, th.z, th.seg);
          const g = groundNow(t, proj.seg, proj.along, proj.lat, this.tick - this.goTick);
          if (g !== NO_GROUND) th.y = g;
        }
      } else if (th.kind === THING_TOP) {
        // Brummkreisel: der Strecke folgen, seitlich auf das Ziel zuhalten
        const target = th.target >= 0 ? this.karts.get(th.target) : undefined;
        // An einer Gabelung nimmt er den Weg, auf dem sein Ziel fährt.
        const onBranch = target ? t.branchOf[target.state.seg] : -1;
        th.pos += TOP_SPEED * dt;
        while (th.pos >= t.step) {
          th.pos -= t.step;
          th.seg = walk(t, th.seg, 1, onBranch >= 0 ? 1 << onBranch : 0);
        }
        let wantLat = 0;
        let rate = 4;
        if (target && !target.finished) {
          const d = segDelta(t, th.seg, target.state.seg) * t.step;
          if (d < -8) {
            // Vorbei: noch ein Stück geradeaus, dann aus.
            th.target = -1;
            th.life = Math.min(th.life, 40);
          } else if (d < 50) {
            projectOnTrack(t, target.state.x, target.state.z, target.state.seg);
            wantLat = proj.lat;
            rate = 11;
          }
        }
        const maxLat = t.wh[th.seg] - 1;
        const dl = Math.max(-rate * dt, Math.min(rate * dt, wantLat - th.lat));
        th.lat = Math.max(-maxLat, Math.min(maxLat, th.lat + dl));
        const along = th.pos;
        th.x = t.px[th.seg] + t.tx[th.seg] * along + rightX(t, th.seg) * th.lat;
        th.z = t.pz[th.seg] + t.tz[th.seg] * along + rightZ(t, th.seg) * th.lat;
        th.y = centerHeight(t, th.seg, along) + th.lat * t.bank[th.seg] + 0.6;
        th.vx = t.tx[th.seg] * TOP_SPEED;
        th.vz = t.tz[th.seg] * TOP_SPEED;
        radius = TOP_RADIUS;
        reach = 2;
      }

      if (!gone && radius > 0) {
        for (const k of this.karts.values()) {
          if (k.finished || (k.slot === th.owner && th.safe > 0)) continue;
          // Der Brummkreisel verschont seinen Werfer ganz.
          if (th.kind === THING_TOP && k.slot === th.owner) continue;
          const dy = k.state.y - (th.kind === THING_OIL ? th.y : th.y - 0.6);
          if (dy > reach || dy < -reach) continue;
          if (Math.hypot(k.state.x - th.x, k.state.z - th.z) < radius) {
            if (k.state.respawn > 0) continue;
            this.applyHit(k);
            gone = true;
            break;
          }
        }
      }
      if (gone) this.thingList.splice(i, 1);
    }
  }

  /** Ein gezogenes Kart schiebt ein anderes quer aus seiner Bahn – ohne Dreher, aber mit Schwung. */
  private sweepAside(tow: HostKart, other: HostKart): void {
    const a = tow.state;
    const b = other.state;
    if (Math.abs(a.y - b.y) > 2.6 || Math.hypot(b.x - a.x, b.z - a.z) > KART_RADIUS * 2 + 0.5) return;
    // Seite, auf der das andere Kart relativ zur Flugrichtung liegt
    const rx = -Math.cos(a.heading);
    const rz = Math.sin(a.heading);
    const side = (b.x - a.x) * rx + (b.z - a.z) * rz >= 0 ? 1 : -1;
    b.x += rx * side * 0.5;
    b.z += rz * side * 0.5;
    b.vx += rx * side * 9;
    b.vz += rz * side * 9;
    if (other.bumpCooldown === 0) {
      other.bumpCooldown = 30;
      this.fx(other, 'bump');
    }
  }

  /**
   * Get Gold: Berührt das Gold-Kart ein anderes, wird das getroffen wie von einem Brummkreisel (ein Stoßfänger fängt es ab)
   * und zur Seite geworfen. Das Gold-Kart selbst wird weder gebremst noch verschoben.
   */
  private goldRam(gold: HostKart, other: HostKart): void {
    const g = gold.state;
    const o = other.state;
    // (Das große Kart reicht etwas höher – Brücke und Unterführung trennen trotzdem.)
    if (Math.abs(o.y - g.y) > 2) return;
    const dx = o.x - g.x;
    const dz = o.z - g.z;
    const d = Math.hypot(dx, dz);
    const min = KART_RADIUS * (GOLD_SCALE + sizeScale(o.size));
    if (d >= min) return;
    // Genau übereinander (kaum je): seitlich zur Fahrtrichtung des Gold-Karts hinaus.
    const nx = d > 1e-6 ? dx / d : -Math.cos(g.heading);
    const nz = d > 1e-6 ? dz / d : Math.sin(g.heading);
    o.x += nx * (min - d);
    o.z += nz * (min - d);
    const r = hitKart(o);
    if (r === HIT_BLOCKED) this.fx(other, 'block');
    else if (r !== HIT_NONE) this.fx(other, 'hit');
    // Weggeworfen wird vor allem zur Seite (auf der es steht), etwas nach vorn: so fährt das Gold-Kart vorbei, statt das andere
    // vor sich herzuschieben. Wer sich schon schnell genug entfernt, behält sein Tempo.
    const fx = Math.sin(g.heading);
    const fz = Math.cos(g.heading);
    const side = dx * -fz + dz * fx >= 0 ? 1 : -1;
    const ux = (-fz * side + fx * 0.4) / Math.hypot(1, 0.4);
    const uz = (fx * side + fz * 0.4) / Math.hypot(1, 0.4);
    const rel = (o.vx - g.vx) * ux + (o.vz - g.vz) * uz;
    if (rel < GOLD_SHOVE) {
      o.vx += (GOLD_SHOVE - rel) * ux;
      o.vz += (GOLD_SHOVE - rel) * uz;
    }
    if (gold.bumpCooldown === 0) {
      gold.bumpCooldown = 25;
      this.fx(gold, 'bump');
    }
  }

  /**
   * Seifenblase (Seifenwerk, blasen.ts): Berühren sich zwei Blasen, weichen sie sanft auseinander (wie echte Seifenblasen –
   * sie platzen nicht). Berührt ein Kart ohne Blase eine fertig gewachsene Blase, platzt sie: Das Kart darin fällt.
   */
  private blasenStoss(a: HostKart, b: HostKart): void {
    const sa = a.state;
    const sb = b.state;
    const ra = sa.blase > 0 ? BLASE_RADIUS : KART_RADIUS;
    const rb = sb.blase > 0 ? BLASE_RADIUS : KART_RADIUS;
    const dx = sb.x - sa.x;
    const dy = sb.y + (sb.blase > 0 ? 0.9 : 0.4) - (sa.y + (sa.blase > 0 ? 0.9 : 0.4));
    const dz = sb.z - sa.z;
    const d = Math.hypot(dx, dy, dz);
    if (d >= ra + rb || d < 1e-6) return;
    if (sa.blase > 0 && sb.blase > 0) {
      // Auseinanderschieben – quer zum Weg genügt: Längs gleiten beide ohnehin mit demselben Tempo.
      const h = Math.hypot(dx, dz);
      if (h < 1e-6) return;
      const push = (ra + rb - d) / 2;
      sa.x -= (dx / h) * push;
      sa.z -= (dz / h) * push;
      sb.x += (dx / h) * push;
      sb.z += (dz / h) * push;
      if (a.bumpCooldown === 0 && b.bumpCooldown === 0) {
        a.bumpCooldown = 25;
        b.bumpCooldown = 25;
        this.fx(a, 'bump');
        this.fx(b, 'bump');
      }
      return;
    }
    const inside = sa.blase > 0 ? a : b;
    if (inside.state.blase <= BLASE_GRACE) return;
    popBlase(inside.state);
    this.fx(a, 'bump');
    this.fx(b, 'bump');
  }

  /** Rempler: Karts schieben sich auseinander und tauschen Tempo entlang der Stoßrichtung. */
  private collideKarts(): void {
    const list = [...this.karts.values()];
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i];
        const b = list[j];
        if (a.finished || b.finished || a.state.respawn > 0 || b.state.respawn > 0) continue;
        // Eine Rakete (beim Verwandeln wie im Flug) rempelt niemanden und wird nicht angerempelt.
        if (a.state.rocket > 0 || b.state.rocket > 0) continue;
        // Seifenblase (Seifenwerk): Zwei Blasen prallen sanft voneinander ab; ein Kart ohne Blase bringt sie zum Platzen.
        if (a.state.blase > 0 || b.state.blase > 0) {
          this.blasenStoss(a, b);
          continue;
        }
        // Wer am Drachen hängt, fegt die anderen beiseite und wird selbst nicht aufgehalten (ein Gold-Kart auch nicht).
        if (a.state.tow > 0 || b.state.tow > 0) {
          const tower = a.state.tow > 0 ? a : b;
          const other = tower === a ? b : a;
          if (other.state.tow === 0 && !goldOn(other.state)) this.sweepAside(tower, other);
          continue;
        }
        // Am Enterhaken: Wer zwischen dem Ziehenden und seinem Ziel fährt, wird beiseitegeschoben wie vom Drachen – die Leine
        // zieht am vorderen vorbei. (Das Ziel selbst wird nur gewöhnlich angerempelt; ein Gold-Kart lässt sich nicht schieben.)
        const ha = a.state.hook > HOOK_LATCH && a.state.hookAim !== b.slot;
        const hb = b.state.hook > HOOK_LATCH && b.state.hookAim !== a.slot;
        if (ha !== hb) {
          const puller = ha ? a : b;
          const other = ha ? b : a;
          if (!goldOn(other.state)) this.sweepAside(puller, other);
          continue;
        }
        // Get Gold: das Gold-Kart fährt durch, das andere wird umgehauen (zwei Gold-Karts rempeln wie zwei Riesen).
        const ga = goldOn(a.state);
        if (ga !== goldOn(b.state)) {
          this.goldRam(ga ? a : b, ga ? b : a);
          continue;
        }
        // Auf der Brücke und darunter begegnet man sich nicht.
        if (Math.abs(a.state.y - b.state.y) > 1.6) continue;
        const dx = b.state.x - a.state.x;
        const dz = b.state.z - a.state.z;
        const d = Math.hypot(dx, dz);
        // Riesenkinderzimmer: Ein riesiges Kart ist breiter und viel schwerer, ein winziges schmaler und leicht.
        const sa = ga ? 1 : sizeClass(a.state.size);
        const sb = ga ? 1 : sizeClass(b.state.size);
        const min =
          (ga ? KART_RADIUS * GOLD_SCALE * 2 : sa === 0 && sb === 0 ? KART_RADIUS * 2 : KART_RADIUS * (sizeScale(a.state.size) + sizeScale(b.state.size))) +
          (this.cur === MOD_BOBBLE ? 2 * BOBBLE_REACH : 0);
        if (d >= min || d < 1e-6) continue;
        const nx = dx / d;
        const nz = dz / d;
        const wa = sa === sb ? 1 : sa > sb ? SIZE_MASS : 1 / SIZE_MASS;
        // Gleich Große weichen einander zu gleichen Teilen aus; sonst weicht vor allem das kleinere.
        const push = min - d;
        a.state.x -= nx * push * (1 / (1 + wa));
        a.state.z -= nz * push * (1 / (1 + wa));
        b.state.x += nx * push * (wa / (1 + wa));
        b.state.z += nz * push * (wa / (1 + wa));
        const rel = (b.state.vx - a.state.vx) * nx + (b.state.vz - a.state.vz) * nz;
        if (rel < 0) {
          // Schwere Figuren werden weniger weggeschoben als leichte.
          const ma = (CHARACTERS[a.state.char] ?? CHARACTERS[0]).mass * wa;
          const mb = (CHARACTERS[b.state.char] ?? CHARACTERS[0]).mass;
          // Riesig trifft winzig mit Schwung: Das winzige Kart wird geplättet (wie unter einer Presse).
          if (rel < -3 && Math.abs(sa - sb) === 2) {
            const small = sa < sb ? a : b;
            const r = flattenKart(small.state);
            if (r === HIT_BLOCKED) this.fx(small, 'block');
            else if (r !== HIT_NONE) this.fx(small, 'hit');
          }
          // Dickschiffe: Ein Rempler wirft weit – und ab etwas Schwung auch in die Luft.
          const giants = this.cur === MOD_GIANTS;
          // Wackelköpfe: Die Köpfe federn wie Gummibälle – und werfen beide ein Stück hoch.
          const bobble = this.cur === MOD_BOBBLE;
          const impulse = ((-(1 + 0.45) * rel) / (1 / ma + 1 / mb)) * (giants ? GIANT_PUSH : bobble ? BOBBLE_PUSH : 1);
          if (giants && rel < -3) {
            this.pop(a, GIANT_POP * Math.min(1, -rel / 10));
            this.pop(b, GIANT_POP * Math.min(1, -rel / 10));
          }
          if (bobble && rel < -2) {
            this.pop(a, BOBBLE_POP * Math.min(1, -rel / 8));
            this.pop(b, BOBBLE_POP * Math.min(1, -rel / 8));
          }
          a.state.vx -= (impulse / ma) * nx;
          a.state.vz -= (impulse / ma) * nz;
          b.state.vx += (impulse / mb) * nx;
          b.state.vz += (impulse / mb) * nz;
          if (rel < -2.5) {
            for (const k of [a, b]) {
              if (k.bumpCooldown === 0) {
                k.bumpCooldown = 25;
                this.fx(k, 'bump');
              }
            }
          }
        }
      }
    }
  }

  private rank(): void {
    const list = [...this.karts.values()].sort((a, b) => {
      // Reise nach Jerusalem: Wer ausgeschieden ist, liegt hinter allen – wer später raus ist, vor dem, der früher raus ist.
      if ((a.out > 0) !== (b.out > 0)) return a.out > 0 ? 1 : -1;
      if (a.out > 0) return b.out - a.out;
      if (a.finished !== b.finished) return a.finished ? -1 : 1;
      if (a.finished) return a.finishTicks - b.finishTicks;
      return b.progress - a.progress || a.slot - b.slot;
    });
    list.forEach((k, i) => (k.place = i + 1));
  }

  private checkRaceEnd(): void {
    if (this.phase !== RACE_RUNNING) return;
    if (this.resultsAtTick < 0) {
      let humans = 0;
      let humansDone = 0;
      for (const k of this.karts.values()) {
        if (k.bot) continue;
        humans++;
        if (k.finished) humansDone++;
      }
      const allDone = [...this.karts.values()].every((k) => k.finished);
      if (allDone) this.resultsAtTick = this.tick + 60;
      else if (humans > 0 && humansDone === humans) this.resultsAtTick = this.tick + RESULTS_DELAY_TICKS;
      else if (this.firstFinishTick >= 0 && this.tick - this.firstFinishTick > FINISH_TIMEOUT_TICKS) this.resultsAtTick = this.tick;
    }
    if (this.resultsAtTick >= 0 && this.tick >= this.resultsAtTick) {
      // KI-Fahrer, die noch unterwegs sind, bekommen eine hochgerechnete Zeit –
      // niemand muss warten, bis der letzte Gegner im Ziel ist.
      for (const k of this.karts.values()) {
        if (k.finished || !k.bot) continue;
        const remaining = Math.max(0, this.laps * TRACK.n - k.progress) * TRACK.step;
        k.finished = true;
        k.finishTicks = this.tick - this.goTick + Math.round((remaining / (V_MAX * 0.92)) * 60);
      }
      this.rank();
      this.phase = RACE_RESULTS;
    }
  }
}
