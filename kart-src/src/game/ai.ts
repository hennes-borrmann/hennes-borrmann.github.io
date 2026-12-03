// KI-Fahrer. Sie bekommen dieselbe Physik wie Menschen und steuern über
// dieselben Eingaben (Lenkung, vier Tasten) – sie haben also keine Sonderrechte
// außer einem milden Tempo-Ausgleich ("Gummiband"), den der Host berechnet.
//
// An Gabelungen entscheidet jeder Fahrer rechtzeitig vorher per Zufall, welchen
// Weg er nimmt; alles Vorausschauen folgt dann diesem Weg.
//
// Fahrweise: ein Zielpunkt ein Stück voraus auf der Strecke, in Kurven zur
// Innenseite versetzt. Vor engen Kurven wird gebremst, in engen Kurven
// gedriftet und danach der Mini-Turbo mitgenommen. Vor Sprüngen, auf Stegen
// ohne Geländer und vor pendelnden Hindernissen fahren sie vorsichtiger.
//
// Fünf Stärken. „Sehr leicht“ fährt gemütlich (gut 80 % Tempo, vorsichtig in
// Kurven, kein Drift, wartet lange mit Items). „Profi“ fährt wie ein guter
// Mensch: volles Tempo, eine Ideallinie (außen anfahren, innen am Scheitel),
// Bremspunkt so spät wie möglich, Boost-Felder und Kisten gezielt, längere
// Drifts bis zur nächsten Turbo-Stufe, den schnelleren Weg an Gabelungen und
// Abwehr-Items in Führung als Schutz nach hinten. In Führung bremst ihn kein
// Gummiband, von hinten holt er nur sanft auf.

import {
  BTN_BRAKE,
  BTN_DRIFT,
  BTN_GAS,
  BTN_ITEM,
  CHARACTERS,
  FLAG_AIR,
  FLAG_GLIDE,
  ITEM_BOOST,
  ITEM_DRILL,
  ITEM_EMP,
  ITEM_GOLD,
  ITEM_GUARD,
  ITEM_KITE,
  ITEM_NONE,
  ITEM_OIL,
  ITEM_ROCKET,
  ITEM_SMOKE,
  ITEM_ROBOT,
  ITEM_AUTO,
  ITEM_SUPER,
  ITEM_GLUE,
  GLUE_RANGE,
  ITEM_HOOK,
  HOOK_LATCH,
  HOOK_MIN,
  HOOK_RANGE,
  TURBO_AT,
  turboStage,
  ITEM_TIRE,
  ITEM_TOP,
  ITEM_WING,
  DT,
  GRAVITY,
  TRAMP_LIFT_OFF,
  V_BOOST,
  V_MAX,
  bankGrip,
  forwardSpeed,
  twistYaw,
  goldOn,
  type Cmd,
  type KartState,
  windPush,
} from './sim';
import { CRAWLER_LEG_HALF, CRAWLER_LEG_HALF_WIDTH, CRAWLER_LEG_U, CRAWLER_LEG_W, CRAWLER_SLAB, planUntil, PULSE_AVALANCHE, PULSE_BUBBLE, PULSE_KICK, PULSE_ROD, FLOOD_FROM, floodPeak, gustStrength, gustWarning, planActive, portalOpen, pulseCycle, SIZE_WARN, sizeClass, raftAt, tideLevel, tidePhase, vehicleAt, vehicleSpeed, bandLineLat } from './mechanics';
import { TAP_HELD, TRAMP_PUSH, TRAMP_PUSH_TO, TRAMP_TURN, trampCap, trampOut, trampOwn } from './mechanics';
import { cannonAim, cannonLeft } from './mechanics';
import { MOD_MOON, MOD_STORM, MOON_GRAVITY, STORM_AIR, stormPush } from './mods';
import { BLASE_INDEX, BLASE_RING_BIT, BLASE_RING_HALF, BLASE_STEER, blaseMeters } from './blasen';
import { ballAt, flipperUntil, type Flipper } from './flipper';
import { SURFACES } from './surface';
import { ballPose, boardPull, branchLean, holeAcross, newBallPose } from './brett';
import {
  EDGE_BAND,
  NO_GROUND,
  groundAt,
  trampLanding,
  netUnder,
  EDGE_TWIST,
  curvSeen,
  bandMeters,
  bandOf,
  EDGE_GAP,
  EDGE_GLIDE,
  EDGE_RAIL,
  railOf,
  EDGE_OPEN_L,
  EDGE_OPEN_R,
  EDGE_DRUM,
  EDGE_RIVER,
  EDGE_FLOAT,
  EDGE_BROKEN,
  TRACK,
  type Track,
  hazardLat,
  pathAhead,
  proj,
  projectOnTrack,
  rightX,
  rightZ,
  segDelta,
  walk,
  routeSeg,
  raftLane,
  crawlerPose,
} from './track';

export const BOT_NAMES = ['Kolben-Kalle', 'Vera Vergaser', 'Bremsen-Bert', 'Zünd-Zoe'];

/** Stärke der KI-Gegner (aufsteigend). */
export const AI_VERY_EASY = 0;
export const AI_EASY = 1;
export const AI_MEDIUM = 2;
export const AI_HARD = 3;
export const AI_PRO = 4;
export const AI_LEVEL_NAMES = ['Sehr leicht', 'Leicht', 'Mittel', 'Schwer', 'Profi'];
export const AI_LEVEL_COUNT = AI_LEVEL_NAMES.length;

/** Gültige Stärke aus einer beliebigen Zahl. */
export function cleanAiLevel(level: number): number {
  return Math.max(0, Math.min(AI_LEVEL_COUNT - 1, Math.round(Number(level)) || 0));
}

export interface BotBrain {
  level: number;
  /** Grundtempo als Anteil der Höchstgeschwindigkeit – nicht jeder Gegner ist gleich schnell. */
  skill: number;
  /**
   * Ab welcher Krümmung (1/m) dieser Fahrer driftet. Kleine Werte = driftet in
   * fast jeder Kurve, große = nur in der Kehre oder gar nicht.
   */
  driftFrom: number;
  /** Bevorzugte Spur: seitlicher Versatz zur Mittellinie in Metern. */
  line: number;
  /** Gewählter Weg: Bit k gesetzt = Abzweigung k nehmen. */
  route: number;
  /** true = route bleibt, wie sie ist (für Tests); sonst wird vor jeder Gabelung neu gewürfelt. */
  routeLock: boolean;
  /** Portal voraus, über das schon entschieden ist (Abschnitt; −1 = keines) – und ob die KI es ansteuert. */
  portalSeg: number;
  portalTake: boolean;
  /** Schubmagnete voraus (Achterbahn-Rummel): Für diese Stelle ist entschieden, ob die Schiene nach dem Takt gewählt wird. */
  kickSeg: number;
  kickTake: boolean;
  /** Zug voraus, über den schon entschieden ist (Kennung; −1 = keiner) – und ob die KI aufs Dach will. */
  trainId: number;
  trainTake: boolean;
  /** Größenring voraus, über den schon entschieden ist (Abschnitt; −1 = keiner) – und ob die KI hindurchwill. */
  sizerSeg: number;
  sizerTake: boolean;
  /** Get Gold: auf welche Seite die KI einem Gold-Kart ausweicht (−1 links, 1 rechts, 0 = keins in der Nähe). */
  goldSide: number;
  /** Ticks, die das Kart praktisch steht. */
  stuck: number;
  /** Verbleibende Ticks Rückwärtsfahrt zum Freikommen. */
  reverse: number;
  /** Ticks, die das aktuelle Item schon gehalten wird. */
  holding: number;
  /** Nach so vielen Ticks wird ein Item spätestens benutzt. */
  patience: number;
  drifting: number;
  itemPressed: boolean;
  /** Vor einem Sprung: braucht Anlauf (siehe botSpeed). */
  runUp: boolean;
  /** Einfacher Zufallsgenerator, damit jeder Bot sich anders, aber wiederholbar verhält. */
  rand: number;
  /**
   * Autopilot (Item): fährt wie der Profi – Ideallinie, spät bremsen, Drift-Turbos, Boost-Felder, schnellster Weg –, setzt
   * keine Items ein, überholt mit Abstand statt aufzufahren und driftet auch auf breiten Geraden für einen Mini-Turbo.
   */
  auto: boolean;
  /** Autopilot, Drift auf der Geraden: Stand (0 aus, 1 gegenlenken, 2 driften), Ticks im Stand, Driftrichtung (±1). */
  sd: number;
  sdK: number;
  sdDir: number;
  /**
   * Trampoline (siehe trampPlan): die Kette voraus, für die geplant ist (Abschnitt ihres ersten angesteuerten Trampolins;
   * −1 = keine), das Anlauftempo dafür (m/s; 0 = frei) und ob Timing dort sicher ist.
   */
  trampSeg: number;
  trampV: number;
  /** … mit welchem Tempo-Faktor geplant ist (botSpeed hält ihn bis hinter die Kette – der Schub hängt an ihm) … */
  trampSf: number;
  /** … und bei welchem Federn der Kette sie timt (Bit i = beim i-ten; vorab ausgewürfelt und mit der Vorschau geprüft). */
  trampMask: number;
  /** Das nächste Federn: 0 = noch nicht entschieden, 1 = mit Timing, −1 = ohne, 2 = gedrückt. */
  trampTry: number;
  /** Zirkuskanone (Profi, Autopilot): zu dieser Rennzeit (Tick) will ich im Ladetrichter sein – 0 = frei fahren. */
  cannonAt: number;
}

/** Was die KI außer den Kart-Zuständen über das Rennen wissen muss. */
export interface BotContext {
  /** Host-Tick (für pendelnde Hindernisse). */
  tick: number;
  /** Rennzeit in Ticks seit "Los" (für Verkehr, Geysire, Lava – siehe mechanics.ts). */
  time: number;
  /** Aktueller Platz dieses Fahrers. */
  place: number;
  /** Fährt gerade durch eine Rauchwolke. */
  smoke: boolean;
  /** Bohrer: Der Führende (ohne dieses Kart) ist gerade geschützt – Stoßfänger oder Get Gold. */
  leaderSafe?: boolean;
  /** Item-Kisten: Wartezeit je Kiste, bis sie wieder steht (0 = steht da – das sieht jeder Mensch auch); ohne Angabe gelten alle als da. */
  boxes?: Uint16Array;
  /** Modifikation der Spezialrunde (mods.ts) – die Schwerkraft der Mondscheinfahrt zählt für die Vorhersage am Trampolin. */
  mod?: number;
}

const SKILL = [0.95, 0.91, 0.93, 0.89];
// Die Tabellen hier und weiter unten haben je einen Wert pro Stärke: sehr leicht, leicht, mittel, schwer, Profi.
// (Der Profi fährt wie ein Mensch mit vollem Tempo – Grundtempo 1, siehe newBrain.)
const SKILL_SHIFT = [-0.17, -0.09, 0, 0.055, 0];
const DRIFT_FROM = [
  [1, 1, 1, 1],
  [1, 1, 1, 1],
  [1 / 30, 1 / 19, 1 / 22, 1],
  [1 / 36, 1 / 26, 1 / 30, 1 / 22],
  [1 / 45, 1 / 45, 1 / 45, 1 / 45],
];
/** Vor Kurven: welcher Anteil des möglichen Kurventempos angesteuert wird (die sehr leichte KI geht es gemütlich an). */
const CORNER_SAFE = [0.8, 0.92, 0.92, 0.92, 0.92];
const PATIENCE_FACTOR = [2.5, 1.6, 1, 0.7, 0.7];
/** So oft steuert die KI ein Portal an, das vorwärts führt. */
const PORTAL_DARE = [0.05, 0.2, 0.55, 0.9, 0.95];
/** Wie oft die KI auf der Schiene die Seite nach dem Takt der Schubmagnete wählt. */
const KICK_DARE = [0.05, 0.15, 0.55, 0.95, 1];
/** So oft fährt die KI von hinten auf einen Zug auf, um über die Dächer zu fahren. */
const TRAIN_DARE = [0.05, 0.1, 0.5, 0.9, 0.95];
/** So oft fährt die KI durch einen Größenring, um die Abkürzung dahinter zu nehmen. */
const SIZE_DARE = [0.05, 0.15, 0.55, 0.9, 0.95];
/** So oft versucht die KI auf einem Trampolin das Timing (der Autopilot immer). */
export const TRAMP_DARE = [0.05, 0.15, 0.5, 0.8, 0.97];
/** … so viele Ticks vor dem Aufprall drückt sie dann (mitten im Zeitfenster TAP_WINDOW). */
const TRAMP_LEAD = 3;
/**
 * Flipperarm (Flipperhalle): So oft nimmt die KI die Abzweigung mit dem Schlagfeld, wenn sie es rechtzeitig erreicht – und so
 * lange (Sekunden) würde sie dort höchstens auf den Schlag warten.
 */
const FLIPPER_DARE = [0.05, 0.15, 0.5, 0.85, 1];
const FLIPPER_WAIT = [0.4, 0.6, 0.9, 1.3, 1.8];

export function newBrain(slot: number, level = AI_MEDIUM): BotBrain {
  const l = cleanAiLevel(level);
  return {
    level: l,
    skill: l === AI_PRO ? 1 : SKILL[slot % 4] + SKILL_SHIFT[l],
    driftFrom: DRIFT_FROM[l][slot % 4],
    line: [-1.6, 1.4, 0.2, -0.6][slot % 4],
    route: 0,
    routeLock: false,
    portalSeg: -1,
    portalTake: false,
    kickSeg: -1,
    kickTake: false,
    trainId: -1,
    trainTake: false,
    sizerSeg: -1,
    sizerTake: false,
    goldSide: 0,
    stuck: 0,
    reverse: 0,
    holding: 0,
    patience: 240,
    drifting: 0,
    itemPressed: false,
    runUp: false,
    rand: 12345 + slot * 7919,
    auto: false,
    sd: 0,
    sdK: 0,
    sdDir: 0,
    trampSeg: -1,
    trampV: 0,
    trampSf: 1,
    trampMask: 0,
    trampTry: 0,
    cannonAt: 0,
  };
}

/**
 * Gehirn für den Autopiloten eines Fahrers: der Profi auf der Ideallinie, mit den Autopilot-Regeln (Überholen, Drift auf
 * der Geraden). Der Planer (planner.ts) nimmt es als eine der Fortsetzungen, die er durchspielt.
 */
export function newAutoBrain(slot: number): BotBrain {
  return { ...newBrain(slot, AI_PRO), auto: true };
}

/**
 * Autopilot, Drift auf der Geraden: so lange wird vorher gegengelenkt (pre, Ticks) – dann weit driften bis Turbo-Stufe 1;
 * nur auf so viel gerader Strecke voraus (ahead, m), mindestens so breit (half, halbe Fahrbahn, m), ab diesem Tempo
 * (speed, m/s). on = false schaltet ihn ab (für Vergleiche in den Tests).
 */
export const AUTO_DRIFT = { on: true, pre: 14, ahead: 60, half: 6, speed: 22, bend: 1 / 200 };
/** Autopilot, Überholen: so weit seitlich neben einem Kart vorbei (Mitte zu Mitte, m); so weit voraus wird geschaut (m). */
const PASS_LAT = 2.9;
const PASS_LOOK = 32;

function random(b: BotBrain): number {
  b.rand = (b.rand * 16807) % 2147483647;
  return b.rand / 2147483647;
}

function wrapAngle(a: number): number {
  if (a > Math.PI) return a - 2 * Math.PI;
  if (a < -Math.PI) return a + 2 * Math.PI;
  return a;
}

// Dieselben Grenzwerte wie in sim.ts (dort nicht exportiert, weil nur die KI sie zum Planen braucht).
const KART_HALF = 1.0;
const R_MIN = 4.5;
const BASE_A_LAT = 31;
const DRIFT_WIDE = 0.55;
const DRIFT_TIGHT = 1.55;

/** Die nächsten Abschnitte auf dem gewählten Weg (ab dem eigenen); botCmd füllt sie zu Beginn. */
const PATH = new Int32Array(84);
/** Lage des Raupentransporters (wiederverwendet). */
const CRAWL = { x: 0, z: 0, vx: 0, vz: 0 };
/** So weit vor einer Gabelung fällt die Entscheidung (Abschnitte). */
const DECIDE_AT = 64;

/** Abschnitt d Meter voraus auf dem gewählten Weg. */
function aheadSeg(d: number): number {
  return PATH[Math.min(PATH.length - 1, Math.round(d / TRACK.step))];
}

/** Mittlere Krümmung über die nächsten Meter (positiv = Rechtskurve). */
function curvatureAhead(fromM: number, toM: number): number {
  const t = TRACK;
  let sum = 0;
  let count = 0;
  for (let d = fromM; d <= toM; d += 2) {
    sum += curvSeen(t, aheadSeg(d));
    count++;
  }
  return sum / count;
}

/** Engste Stelle voraus. Steilkurven zählen so viel weiter, wie ihre Neigung an Halt bringt. */
function maxCurvatureAhead(toM: number): number {
  const t = TRACK;
  let max = 0;
  for (let d = 0; d <= toM; d += 2) {
    const i = aheadSeg(d);
    const c = curvSeen(t, i);
    // … und loser Untergrund entsprechend enger.
    max = Math.max(max, Math.abs(c) / (bankGrip(t, i, c > 0 ? 1 : -1) * (SURFACES[t.surf[i]] ?? SURFACES[0]).grip));
  }
  return max;
}

/**
 * Stellschrauben des Profis – abgestimmt mit Messläufen über alle Strecken (siehe tests/unit/kistufen.test.ts).
 * Bremsen: decel (m/s², mit Reserve unter der echten Bremse), react (m Reaktionsweg), ahead (m, so weit über den
 * Bremsweg hinaus wird geschaut), corner/drift/open (Anteil des möglichen Kurventempos ohne Drift, im Drift, ohne
 * Bande), brakeOver (so weit über dem Soll wird erst gebremst, m/s). Drift: turn (Mindest-Kurvenwinkel der nächsten
 * 30 m, rad), stretch/stretchR (so knapp vor der nächsten Turbo-Stufe wird der Drift bis zu dieser Kurvenweite
 * gehalten). Linie: margin/openMargin (Abstand zum Fahrbahnrand bzw. zusätzlich zu einer Kante ohne Bande), own
 * (Anteil der eigenen Spur), lineK/lineIt (Glätten). Boost-Felder und Kisten: padReach (m voraus), padIn/boxIn (so
 * weit innerhalb des Feldes bzw. so nah an der Kiste).
 */
const PRO = {
  decel: 34,
  react: 4,
  ahead: 20,
  corner: 0.97,
  drift: 0.9,
  open: 0.85,
  brakeOver: 1.5,
  turn: 0.45,
  stretch: 20,
  stretchR: 250,
  margin: 1.6,
  openMargin: 1.2,
  own: 0.15,
  lineK: [30, 20, 12, 6],
  lineIt: 60,
  padReach: 40,
  padIn: 0.7,
  boxIn: 0.8,
};

/**
 * Profi: das Tempo, das jetzt höchstens sein darf, damit jede Stelle voraus noch rechtzeitig erreicht wird –
 * Kurventempo an der Stelle plus der Weg, auf dem bis dahin gebremst werden kann. So bremst die KI so spät wie
 * ein guter Fahrer, statt schon langsam zu werden, sobald eine enge Kurve in Sichtweite ist.
 */
function brakingLimit(v: number, driftFrom: number, mayDrift: boolean, openAhead: boolean, aLat: number): number {
  const t = TRACK;
  const reach = (v * v) / (2 * PRO.decel) + PRO.ahead;
  let cap = 99;
  for (let d = 0; d <= reach; d += 2) {
    const i = aheadSeg(d);
    const c = curvSeen(t, i);
    const eff = Math.abs(c) / (bankGrip(t, i, c > 0 ? 1 : -1) * (SURFACES[t.surf[i]] ?? SURFACES[0]).grip);
    if (eff < 1e-4) continue;
    const cornering = eff > driftFrom && mayDrift ? aLat * DRIFT_TIGHT * PRO.drift : aLat * (openAhead ? PRO.open : PRO.corner);
    const vc = Math.sqrt(cornering / eff);
    const room = Math.max(0, d - PRO.react);
    cap = Math.min(cap, Math.sqrt(vc * vc + 2 * PRO.decel * room));
  }
  return cap;
}

/**
 * Profi: bevorzugter Weg je Strecke (Bit k = Abzweigung k nehmen) – der schnellste feste Weg des Profis ohne
 * Streckenmechanik, gemessen in tests/unit/kistufen.test.ts (der Test meldet, wenn ein Eintrag nicht mehr stimmt).
 * Strecken ohne Abzweigung fehlen.
 */
export const PRO_ROUTE: Record<string, number> = {
  werkshof: 2,
  klippe: 1,
  glut: 3,
  nacht: 3,
  wolken: 1,
  riff: 3,
  eis: 0,
  mond: 1,
  hafen: 1,
  vulkan: 3,
  ruine: 3,
  kamm: 0,
  zimmer: 3,
  gipfel: 2,
  neon: 1,
  talsperre: 3,
  kristall: 3,
  baum: 3,
  daecher: 3,
  rampe: 1,
  orgel: 0,
  uhrturm: 3,
  flipper: 3,
  kippbrett: 1,
  seife: 2,
  zirkus: 2,
  krater: 1,
  lindner: 0,
  hoelle: 3,
};

// --- Ideallinie (Profi) ---------------------------------------------------------
// Einmal je Strecke berechnet: Die Linie wird wie ein Gummiband innerhalb der Fahrbahn glattgezogen – jeder Punkt
// rückt zur Mitte zwischen seinen Nachbarn ein Stück voraus und zurück, erst mit weitem, dann mit engem Abstand.
// Heraus kommt eine Linie, die Kurven schneidet wie ein guter Fahrer: außen anfahren, innen am Scheitel, außen
// hinaus. (botCmd begrenzt sie danach wie jede Wunschlage auf maxLat.) Wo die Spur nicht frei ist (Sprung, Flug,
// Schiene, Trommel, Wand, Fluss, Ponton, Bruchzone), bleibt sie in der Mitte – dort entscheiden die Regeln weiter unten.

const LINES = new WeakMap<Track, Float64Array>();
const LINE_FIXED = EDGE_GAP | EDGE_GLIDE | EDGE_RAIL | EDGE_DRUM | EDGE_TWIST | EDGE_RIVER | EDGE_FLOAT | EDGE_BROKEN;

export function racingLine(t: Track): Float64Array {
  const have = LINES.get(t);
  if (have) return have;
  const n = t.total;
  const lat = new Float64Array(n);
  const lo = new Float64Array(n);
  const hi = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const e = t.edge[i];
    if ((e & LINE_FIXED) !== 0) continue;
    const room = t.rh[i] - PRO.margin;
    lo[i] = -Math.max(0, room - ((e & EDGE_OPEN_L) !== 0 ? PRO.openMargin : 0));
    hi[i] = Math.max(0, room - ((e & EDGE_OPEN_R) !== 0 ? PRO.openMargin : 0));
  }
  // Was knapp vor und hinter einer festen Stelle liegt, läuft sanft auf die Mitte zu.
  const ease = 14;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < n; i++) {
      if ((t.edge[i] & LINE_FIXED) === 0) continue;
      let a = i;
      let z = i;
      for (let k = 1; k <= ease; k++) {
        a = pass === 0 ? t.prev[a] : t.next[a];
        z = pass === 0 ? t.next[z] : t.prev[z];
        const f = k / ease;
        for (const j of [a, z]) {
          lo[j] = Math.max(lo[j], lo[j] * f);
          hi[j] = Math.min(hi[j], hi[j] * f);
        }
      }
    }
  }
  const back = new Int32Array(n);
  const ahead = new Int32Array(n);
  for (const k of PRO.lineK) {
    for (let i = 0; i < n; i++) {
      let a = i;
      let z = i;
      for (let j = 0; j < k; j++) {
        a = t.prev[a];
        z = t.next[z];
      }
      back[i] = a;
      ahead[i] = z;
    }
    for (let it = 0; it < PRO.lineIt; it++) {
      for (let i = 0; i < n; i++) {
        const a = back[i];
        const z = ahead[i];
        const qx = (t.px[a] + rightX(t, a) * lat[a] + t.px[z] + rightX(t, z) * lat[z]) / 2;
        const qz = (t.pz[a] + rightZ(t, a) * lat[a] + t.pz[z] + rightZ(t, z) * lat[z]) / 2;
        const want = (qx - t.px[i]) * rightX(t, i) + (qz - t.pz[i]) * rightZ(t, i);
        lat[i] = Math.max(lo[i], Math.min(hi[i], lat[i] + 0.5 * (want - lat[i])));
      }
    }
  }
  LINES.set(t, lat);
  return lat;
}

/**
 * Profi: Boost-Feld oder (ohne Item) Item-Kiste auf dem eigenen Weg voraus? Dann die gewünschte Lage so weit
 * dorthin verschieben, dass es sicher getroffen wird – mehr nicht, die Linie bleibt sonst, wie sie ist.
 * look: Abstand des Zielpunkts; was weiter weg liegt, zieht schwächer.
 */
/**
 * Je Strecke vorberechnet (aimForPickups fragt das für jeden Abschnitt voraus, jeden Tick): das erste Boost-Feld (in der
 * Reihenfolge von t.pads), das einen Abschnitt bedeckt (−1 = keins), und die Kisten je Abschnitt (CSR: boxAt[seg] …
 * boxAt[seg + 1] in boxIdx, aufsteigend).
 */
interface PickupIndex {
  padAt: Int16Array;
  boxAt: Int32Array;
  boxIdx: Int16Array;
}
const pickupCache = new WeakMap<Track, PickupIndex>();
function pickupIndex(t: Track): PickupIndex {
  let ix = pickupCache.get(t);
  if (ix) return ix;
  const padAt = new Int16Array(t.total).fill(-1);
  for (let seg = 0; seg < t.total; seg++) {
    for (let p = 0; p < t.pads.length; p++) {
      const d = segDelta(t, t.pads[p].seg, seg);
      if (d >= 0 && d <= t.pads[p].length) {
        padAt[seg] = p;
        break;
      }
    }
  }
  const boxAt = new Int32Array(t.total + 1);
  for (const b of t.boxes) if (b.seg >= 0 && b.seg < t.total) boxAt[b.seg + 1]++;
  for (let i = 0; i < t.total; i++) boxAt[i + 1] += boxAt[i];
  const fill = boxAt.slice(0, t.total);
  const boxIdx = new Int16Array(t.boxes.length);
  for (let i = 0; i < t.boxes.length; i++) {
    const seg = t.boxes[i].seg;
    if (seg >= 0 && seg < t.total) boxIdx[fill[seg]++] = i;
  }
  ix = { padAt, boxAt, boxIdx };
  pickupCache.set(t, ix);
  return ix;
}

function aimForPickups(s: KartState, lat: number, ctx: BotContext, look: number): number {
  const t = TRACK;
  const ix = pickupIndex(t);
  const reach = Math.min(PATH.length - 1, Math.round(PRO.padReach / t.step));
  for (let k = 1; k < reach; k++) {
    const p = ix.padAt[PATH[k]];
    if (p < 0) continue;
    const pad = t.pads[p];
    const half = Math.max(0.2, pad.halfWidth - PRO.padIn);
    return Math.max(pad.lat - half, Math.min(pad.lat + half, lat));
  }
  if (s.item !== ITEM_NONE || s.roulette > 0) return lat;
  let best = Number.NaN;
  for (let k = 3; k < reach; k++) {
    const seg = PATH[k];
    for (let q = ix.boxAt[seg], end = ix.boxAt[seg + 1]; q < end; q++) {
      const i = ix.boxIdx[q];
      const box = t.boxes[i];
      if ((ctx.boxes && ctx.boxes[i] > 0) || Math.abs(box.y - s.y) > 3) continue;
      const bl = (box.x - t.px[seg]) * rightX(t, seg) + (box.z - t.pz[seg]) * rightZ(t, seg);
      if (!(Math.abs(bl - lat) >= Math.abs(best - lat))) best = bl;
    }
    if (best === best) {
      // Weit voraus nur ein Stück hinüber, nah heran genau drauf.
      const pull = Math.min(1, look / Math.max(look, k * t.step));
      const half = PRO.boxIn;
      return lat + (Math.max(best - half, Math.min(best + half, lat)) - lat) * pull;
    }
  }
  return lat;
}

// --- Flipperhalle ---------------------------------------------------------------------------------------------------

/** Lage einer Stahlkugel (wiederverwendet). */
const BALLP = { x: 0, y: 0, z: 0, vx: 0, vz: 0 };

/**
 * Wie lange (Ticks) müsste ein Kart, das jetzt bei seg ist und mit dem Tempo v fährt, im Schlagfeld des Flipperarms f auf
 * den Schlag warten? 0 = ein Schlag kommt, während es hindurchfährt.
 */
function flipperWait(t: Track, f: Flipper, seg: number, v: number, time: number): number {
  // Meter bis zum Feld und durch das Feld hindurch (über die Gabelung auf die Abzweigung)
  const k = t.branchOf[f.first];
  const b = t.branches[k];
  const d = t.branchOf[seg] === k ? f.first - seg : segDelta(t, seg, b.from) + f.first - b.first + 1;
  const reach = ((Math.max(0, d + 3) * t.step) / v) * 60;
  const leave = reach + ((Math.max(0, f.count - 7) * t.step) / v) * 60;
  const u = flipperUntil(f, time + reach);
  return u <= leave - reach ? 0 : u - (leave - reach);
}

// --- Ausweichen: gesperrte Streifen quer zur Fahrbahn ---------------------------
// Verkehr, Geysire und Lavabomben sperren je einen Streifen [von, bis] (seitliche
// Lage in Metern). Die KI sucht den freien Streifen, der ihrer Wunschlinie und
// ihrer jetzigen Lage am nächsten liegt.

const BLOCK_LO = new Float64Array(24);
/** Kippbrett: schon gesperrte Löcher und der Querschnitt eines Lochs (botCmd). */
const HOLE_SEEN: number[] = [];
const HOLE_SPAN = { lo: 0, hi: 0 };
const BALL = newBallPose();
const BLOCK_HI = new Float64Array(24);
/** 1 = gleich da (unbedingt meiden), kleiner = noch ein Stück weg (nur ungern). */
const BLOCK_W = new Float64Array(24);
let blocks = 0;

function block(lo: number, hi: number, weight: number): void {
  if (blocks >= BLOCK_LO.length) return;
  BLOCK_LO[blocks] = lo;
  BLOCK_HI[blocks] = hi;
  BLOCK_W[blocks] = weight;
  blocks++;
}

/**
 * Beste Lage innerhalb ±max: nie in einem Streifen, der gleich da ist; möglichst
 * nicht in einem, der noch kommt; sonst nah an der Wunschlinie want und an der
 * jetzigen Lage here. NaN = alles dicht.
 */
function freeLat(want: number, here: number, max: number): number {
  let best = Number.NaN;
  let bestCost = Infinity;
  // Kandidaten: die Wunschlage, die jetzige Lage und die Ränder aller Streifen.
  for (let c = -2; c < blocks * 2; c++) {
    let cand = c === -2 ? want : c === -1 ? here : c % 2 === 0 ? BLOCK_LO[c >> 1] - 0.05 : BLOCK_HI[c >> 1] + 0.05;
    cand = Math.max(-max, Math.min(max, cand));
    let cost = Math.abs(cand - want) * 0.5 + Math.abs(cand - here);
    for (let k = 0; k < blocks; k++) {
      if (cand > BLOCK_LO[k] && cand < BLOCK_HI[k]) cost += BLOCK_W[k] >= 1 ? Infinity : 9 * BLOCK_W[k];
    }
    if (cost < bestCost) {
      bestCost = cost;
      best = cand;
    }
  }
  return best;
}

/**
 * Seitliche Lage der Hauptstrecke aus Sicht des Abschnitts seg: 0 auf der
 * Hauptstrecke selbst; an Gabelung und Einmündung der Versatz zur Nachbarin;
 * NaN, wo die Abzweigung ihre eigenen Wege geht.
 */
function mainOffset(seg: number): number {
  const t = TRACK;
  if (t.branchOf[seg] < 0) return 0;
  const m = t.twin[seg];
  if (m < 0) return Number.NaN;
  return (t.px[m] - t.px[seg]) * rightX(t, seg) + (t.pz[m] - t.pz[seg]) * rightZ(t, seg);
}

/**
 * Autopilot: Ist hier Platz für einen Drift auf der Geraden? Schnell genug, kein Schub, die nächsten AUTO_DRIFT.ahead m (fast) gerade,
 * breit, mit Bande und ohne Besonderheiten (Lücke, Schiene, Band, Flug, Fluss …), kein Boost-Feld, keine Streckenmechanik,
 * kein Verkehr, kein Kart in der Nähe und das eigene Kart nicht zu weit draußen.
 */
function straightForDrift(s: KartState, vf: number, here: number, others: KartState[]): boolean {
  const t = TRACK;
  // (Aus der Außenlage geht es zur Mitte hin: dorthin bleibt genug Platz; vorher lenkt es kurz noch gut 1 m nach außen.)
  if (!AUTO_DRIFT.on || vf < AUTO_DRIFT.speed || s.boost > 4 || Math.abs(here) > t.rh[s.seg] - 3) return false;
  // (Bei geringer Schwerkraft rutscht und springt das Kart anders – dort nicht.)
  if (t.gravity < 1) return false;
  if (maxCurvatureAhead(AUTO_DRIFT.ahead) > AUTO_DRIFT.bend) return false;
  const odd = EDGE_GAP | EDGE_OPEN_L | EDGE_OPEN_R | EDGE_RAIL | EDGE_BAND | EDGE_TWIST | EDGE_GLIDE | EDGE_RIVER | EDGE_FLOAT | EDGE_DRUM | EDGE_BROKEN;
  if ((edgesAhead(AUTO_DRIFT.ahead) & odd) !== 0) return false;
  for (let d = 0; d <= AUTO_DRIFT.ahead; d += 3) {
    const i = aheadSeg(d);
    if (t.rh[i] < AUTO_DRIFT.half || (SURFACES[t.surf[i]] ?? SURFACES[0]).grip < 0.95) return false;
  }
  for (const pad of t.pads) {
    const d = segDelta(t, s.seg, pad.seg) * t.step;
    if (d > -pad.length && d < AUTO_DRIFT.ahead) return false;
  }
  // Streckenmechanik voraus (Blitze und Ladefelder, Geysire, Lawinen, Pressen …, pendelnde Hindernisse, Böen): Dort zählt
  // die Linie, die die KI dafür wählt, mehr als ein Mini-Turbo. Verkehr kann jederzeit in die Driftbahn kommen – mit
  // Fahrzeugen auf der Strecke gar nicht.
  if (t.vehicles.length > (t.metro ? t.metro.plan.trains : 0) || t.crawler !== null) return false;
  const reach = AUTO_DRIFT.ahead + 25;
  for (const p of t.pulses) {
    const d = segDelta(t, s.seg, p.seg) * t.step;
    if (d > -5 && d < reach) return false;
  }
  for (const list of [t.hazards, t.launchers, t.thermals, t.rings, t.portals, t.sizers] as { seg: number }[][]) {
    for (const h of list) {
      const d = segDelta(t, s.seg, h.seg) * t.step;
      if (d > -5 && d < reach) return false;
    }
  }
  for (const w of t.winds) {
    const d = segDelta(t, s.seg, w.first) * t.step;
    if (d > -w.count * t.step && d < reach) return false;
  }
  for (const o of others) {
    const d = segDelta(t, s.seg, o.seg) * t.step;
    if (d > -12 && d < 45 && Math.abs(o.y - s.y) < 3) return false;
  }
  return true;
}

// --- Trampoline ---------------------------------------------------------------------------------------------------------
// Eine Kette (die angesteuerten Trampoline, aim – Inseln immer) rechnet die KI vorher durch (previewFrom: dieselben Formeln
// wie sim.ts, in der Ebene) und wählt das Anlauftempo, mit dem jede Landung auf einem Tuch oder auf festem Boden endet.
// Bei welchem Federn sie timt, würfelt sie vorab nach Stärke aus (TRAMP_DARE; der Autopilot immer); kostet das zu viel
// Anlauf oder passt es gar nicht, fährt sie ohne Timing. Im Flug rechnet sie vor jedem Federn vom jetzigen Stand aus nach
// und korrigiert. Am Boden fährt sie eine Anfahrtslinie (trampApproach), in der Luft stellt sie die Nase auf das nächste
// Trampolin – beim Federn dreht die Flugrichtung dorthin (TRAMP_TURN).

/** Plan je Kette (siehe trampPlan). */
export interface TrampPlan {
  plain: number;
  timed: number;
}
const trampPlans = new WeakMap<Track, Map<string, number>>();
/** So weit vor dem ersten angesteuerten Trampolin beginnt die Vorschau (m): Ab da steht das Anlauftempo. */
const TRAMP_RUNUP = 40;
/** Zirkuskanone: so weit vor dem Ladetrichter (m) rechnen Profi und Autopilot ihre Ankunft aus – und warten höchstens so
 * viele Ticks auf den Volltreffer (der Umweg übers Netz kostet den Profi knapp 20–30). */
const CANNON_LOOK = 110;
const CANNON_WAIT = 20;
/** Geprüfte Anlauftempi (m/s): von V_MAX abwärts in diesen Schritten bis TRAMP_V_MIN. */
const TRAMP_V_STEP = 0.5;
const TRAMP_V_MIN = 12;
/** Vorschau: so weit voraus (Abschnitte) höchstens; eine Kette endet, wo so weit (m) kein angesteuertes Trampolin mehr folgt. */
const TRAMP_PATH = 420;
const TRAMP_CHAIN_GAP = 40;
/**
 * Höher als eine Stufe: dort prallt man ab (sim.ts: STEP_MAX = 0,9 m). Die Vorschau rechnet mit weniger – sie soll nicht
 * auf Messers Schneide planen, und die KI trifft weder Tempo noch Spur aufs Zehntel.
 */
const STEP_HIGH = 0.6;
const PREVIEW_SEG = new Int32Array(TRAMP_PATH);
const PREVIEW_LAT = new Float64Array(TRAMP_PATH);

/** Wird das Trampolin k angesteuert? (Inseln immer, auf der Fahrbahn nur mit aim.) */
function aimed(t: Track, seg: number): number {
  const a = t.trampA[seg];
  if (a < 0) return -1;
  if (t.trampolines[a].aim) return a;
  const b = t.trampB[seg];
  return b >= 0 && t.trampolines[b].aim ? b : -1;
}

/**
 * Wohin die KI nach dem Federn auf dem Trampolin am Wegpunkt i (PREVIEW_SEG) zielt: auf die Mitte des nächsten angesteuerten
 * Trampolins dahinter – hinter dem letzten ein Stück geradeaus auf dessen Spur. Ergebnis in AIM_AT (x, z).
 */
const AIM_AT = { x: 0, z: 0 };
/** Letzter Wegpunkt der Kette, die previewFrom gerade rechnet. */
let PREVIEW_LAST = 0;
function aimAfter(t: Track, i: number, k: number): void {
  for (let j = i; j <= PREVIEW_LAST; j++) {
    const a = aimed(t, PREVIEW_SEG[j]);
    if (a >= 0 && a !== k) {
      const g = PREVIEW_SEG[Math.min(TRAMP_PATH - 1, j + (t.trampolines[a].count >> 1))];
      AIM_AT.x = t.px[g] + rightX(t, g) * t.trampolines[a].lat;
      AIM_AT.z = t.pz[g] + rightZ(t, g) * t.trampolines[a].lat;
      return;
    }
  }
  const g = PREVIEW_SEG[Math.min(TRAMP_PATH - 1, i + Math.round(20 / t.step))];
  AIM_AT.x = t.px[g] + rightX(t, g) * PREVIEW_LAT[Math.min(TRAMP_PATH - 1, i)];
  AIM_AT.z = t.pz[g] + rightZ(t, g) * PREVIEW_LAT[Math.min(TRAMP_PATH - 1, i)];
}

/**
 * Anfahrt einer Kette (Wegpunkte path, erstes angesteuertes Trampolin ab Wegpunkt first) für ein Kart bei (x, z): Beim
 * Federn behält das Kart seine Richtung (bis auf TRAMP_TURN) – und vor dem ersten Trampolin bleibt in der Luft kaum Zeit,
 * die Nase zu drehen. Also kommt die KI auf der Linie an, die vom Aufsetzpunkt auf dem ersten (TRAMP_LAND m hinter seinem
 * Anfang, auf seiner Mitte) zur Mitte des zweiten führt (ohne zweites: geradeaus über das erste): weiter weg als
 * TRAMP_LINE m zielt sie auf einen Punkt dieser Linie davor, näher auf die Mitte des zweiten. Ergebnis in APPROACH (x, z).
 */
const APPROACH = { x: 0, z: 0 };
const TRAMP_LAND = 2;
const TRAMP_LINE = 14;
function trampApproach(t: Track, path: Int32Array, n: number, first: number, x: number, z: number): void {
  const k1 = aimed(t, path[first]);
  const p1 = t.trampolines[k1];
  const g1 = path[Math.min(n - 1, first + Math.round(TRAMP_LAND / t.step))];
  const lx = t.px[g1] + rightX(t, g1) * p1.lat;
  const lz = t.pz[g1] + rightZ(t, g1) * p1.lat;
  let cx: number;
  let cz: number;
  if (trampSecond(t, path, n, first) >= 0) {
    cx = VIA.x;
    cz = VIA.z;
  } else {
    const g = path[Math.min(n - 1, first + p1.count)];
    cx = t.px[g] + rightX(t, g) * p1.lat;
    cz = t.pz[g] + rightZ(t, g) * p1.lat;
  }
  if (Math.hypot(lx - x, lz - z) <= TRAMP_LINE) {
    APPROACH.x = cx;
    APPROACH.z = cz;
    return;
  }
  const d = Math.hypot(cx - lx, cz - lz) || 1;
  APPROACH.x = lx - ((cx - lx) / d) * (TRAMP_LINE * 0.6);
  APPROACH.z = lz - ((cz - lz) / d) * (TRAMP_LINE * 0.6);
}

/** Mitte des zweiten angesteuerten Trampolins ab Wegpunkt first (in VIA) und ihr Wegpunkt – −1, wenn es keins gibt. */
const VIA = { x: 0, z: 0, lat: 0 };
function trampSecond(t: Track, path: Int32Array, n: number, first: number): number {
  const k1 = aimed(t, path[first]);
  if (k1 < 0) return -1;
  const end = Math.min(n, first + t.trampolines[k1].count + Math.round(TRAMP_CHAIN_GAP / t.step));
  for (let i = first + t.trampolines[k1].count; i < end; i++) {
    const a = aimed(t, path[i]);
    if (a < 0 || a === k1) continue;
    const p2 = t.trampolines[a];
    const i2 = Math.min(n - 1, i + (p2.count >> 1));
    VIA.x = t.px[path[i2]] + rightX(t, path[i2]) * p2.lat;
    VIA.z = t.pz[path[i2]] + rightZ(t, path[i2]) * p2.lat;
    VIA.lat = p2.lat;
    return i2;
  }
  return -1;
}

/**
 * Vorschau einer Kette ab (x, z) bei Abschnitt seg auf dem Weg route: Höhe y, Steigen vy, Bewegung (vx, vz) m/s, am Boden oder
 * in der Luft – das i-te Federn mit Timing, wenn Bit i von mask gesetzt ist –, bis hinter dem letzten angesteuerten Trampolin
 * wieder fester Boden kommt. Gerechnet wird wie in sim.ts in der Ebene: in der Luft geradeaus (auch wo die Strecke biegt);
 * am Boden fährt die KI die Anfahrtslinie (trampApproach); beim Federn dreht die Flugrichtung (bis TRAMP_TURN) zum
 * nächsten Trampolin – so, wie die KI in der Luft die Nase dorthin stellt (botCmd). sf = Tempo-Faktor (für den Schub), ga =
 * Fallbeschleunigung. true = ohne Sturz und ohne an einer Stufe hängen zu bleiben.
 */
function previewFrom(t: Track, x: number, z: number, seg: number, route: number, y: number, vy: number, vx: number, vz: number, air: boolean, mask: number, sf: number, ga: number): boolean {
  let last = -1;
  let first = -1;
  const apart = Math.round(TRAMP_CHAIN_GAP / t.step);
  for (let i = 0, g = seg; i < TRAMP_PATH; i++) {
    PREVIEW_SEG[i] = g;
    // (Nur die erste Kette: Was später kommt, plant die KI, wenn sie dort ist.)
    if (aimed(t, g) >= 0 && (last < 0 || i - last <= apart)) {
      last = i;
      if (first < 0) first = i;
    }
    g = walk(t, g, 1, route);
  }
  if (last < 0) return true;
  PREVIEW_LAST = last;
  let want = Number.NaN;
  for (let i = TRAMP_PATH - 1; i >= 0; i--) {
    const a = aimed(t, PREVIEW_SEG[i]);
    if (a >= 0) want = t.trampolines[a].lat;
    PREVIEW_LAT[i] = want;
  }
  for (let i = last + 1; i < TRAMP_PATH; i++) PREVIEW_LAT[i] = PREVIEW_LAT[last];
  // Am Boden: auf der Anfahrtslinie (trampApproach), wie botCmd.
  let h = Math.hypot(vx, vz);
  let i = 0;
  let bounce = 0;
  for (let tick = 0; tick < 900; tick++) {
    if (!air && i < first) {
      trampApproach(t, PREVIEW_SEG, TRAMP_PATH, first, x, z);
      const dx = APPROACH.x - x;
      const dz = APPROACH.z - z;
      const d = Math.hypot(dx, dz);
      if (d > 1) {
        vx = (dx / d) * h;
        vz = (dz / d) * h;
      }
    }
    x += vx * DT;
    z += vz * DT;
    projectOnTrack(t, x, z, seg);
    seg = proj.seg;
    // Wegpunkt nachführen (die Abschnitte kommen der Reihe nach; wo an einer Gabelung beide Wege ineinander liegen, zählt
    // der Abschnitt auf dem gewollten Weg).
    const ws = routeSeg(t, seg, route);
    for (let j = 0; j < 6 && i < TRAMP_PATH - 1 && PREVIEW_SEG[i] !== ws; j++) i++;
    if (PREVIEW_SEG[i] !== ws) for (let j = 0; j < 6 && i > 0 && PREVIEW_SEG[i] !== ws; j++) i--;
    if (i >= TRAMP_PATH - 2) return true;
    const lat = proj.lat;
    const y0 = y;
    if (air) {
      vy -= ga * DT;
      y += vy * DT;
    }
    const g = groundAt(t, seg, proj.along, lat);
    if (g === NO_GROUND) {
      if (!air) {
        air = true;
        vy = 0;
      }
      if (y < t.py[seg] - t.fallDepth) return false;
      continue;
    }
    if (g > y0 + STEP_HIGH) {
      // Eine Kante höher als eine Stufe: Wer schon darunter ist, fällt weiter (bis er abgestürzt ist); sonst prallt er ab.
      if (air && y0 < t.py[seg] - STEP_HIGH && y >= t.py[seg] - t.fallDepth) continue;
      return false;
    }
    if (!air || y <= g) {
      const k = trampLanding(t, seg, lat, g);
      if (k >= 0) {
        const p = t.trampolines[k];
        const own = trampOwn(h, p.power, ga / GRAVITY);
        const timed = ((mask >>> Math.min(31, bounce++)) & 1) === 1;
        vy = trampOut(air ? Math.max(0, -vy) : 0.5, own, timed, trampCap(p.rise, ga));
        let want2 = h + p.push;
        if (timed) want2 = Math.max(want2, Math.min(h + p.push + TRAMP_PUSH, TRAMP_PUSH_TO * sf + p.push));
        h = Math.min(want2, Math.max(h, V_BOOST * 1.2));
        // Abstoßen in Blickrichtung: Die KI hat die Nase schon auf das nächste Trampolin gestellt.
        aimAfter(t, i, k);
        const cur = Math.atan2(vx, vz);
        const turn = Math.max(-TRAMP_TURN, Math.min(TRAMP_TURN, wrapAngle(Math.atan2(AIM_AT.x - x, AIM_AT.z - z) - cur)));
        vx = Math.sin(cur + turn) * h;
        vz = Math.cos(cur + turn) * h;
        y = g + TRAMP_LIFT_OFF;
        vy = Math.sqrt(Math.max(0, vy * vy - 2 * ga * TRAMP_LIFT_OFF));
        air = true;
        continue;
      }
      // Fester Boden: hinter der Kette angekommen?
      if (i > last) return true;
      air = false;
      y = g;
      vy = 0;
    }
  }
  return true;
}

/** Vorschau ab TRAMP_RUNUP m vor Trampolin first, am Boden mit Tempo v (m/s) – siehe previewFrom. */
function trampPreview(t: Track, first: number, v: number, mask: number, sf: number): boolean {
  const k0 = t.trampolines[first];
  const route = t.branchOf[k0.seg] >= 0 ? 1 << t.branchOf[k0.seg] : 0;
  let seg = k0.seg;
  for (let i = 0; i < Math.round(TRAMP_RUNUP / t.step); i++) seg = t.prev[seg];
  const y = groundAt(t, seg, 0, k0.lat);
  const x = t.px[seg] + rightX(t, seg) * k0.lat;
  const z = t.pz[seg] + rightZ(t, seg) * k0.lat;
  return y !== NO_GROUND && previewFrom(t, x, z, seg, route, y, 0, t.tx[seg] * v, t.tz[seg] * v, false, mask, sf, GRAVITY * t.gravity);
}

/**
 * Höchstes sicheres Anlauftempo (m/s; 0 = keins) für die Kette ab Trampolin first, einen Fahrer mit dem Tempo-Faktor sf
 * (Höchsttempo V_MAX · sf) und das Timing mask (Bit i = beim i-ten Federn): das schnellste, bei dem auch die Nachbarn je
 * einen Schritt darüber und darunter sicher sind – die KI trifft es nie aufs Zehntel. Je Strecke einmal gerechnet.
 */
function trampBest(t: Track, first: number, sf: number, mask: number): number {
  let map = trampPlans.get(t);
  if (!map) trampPlans.set(t, (map = new Map()));
  const key = `${first}:${Math.round(sf * 500)}:${mask >>> 0}`;
  const have = map.get(key);
  if (have !== undefined) return have;
  const top = Math.floor((V_MAX * sf) / TRAMP_V_STEP) * TRAMP_V_STEP;
  const n = Math.max(0, Math.floor((top - TRAMP_V_MIN) / TRAMP_V_STEP) + 1);
  // Von oben nach unten, jede Vorschau erst, wenn sie gebraucht wird (meist trägt schon das Höchsttempo).
  const ok: (boolean | undefined)[] = [];
  const safe = (i: number): boolean => (ok[i] ??= trampPreview(t, first, top - i * TRAMP_V_STEP, mask, sf));
  let best = 0;
  for (let i = 0; i < n && best === 0; i++) if (safe(i) && (i === 0 || safe(i - 1)) && (i === n - 1 || safe(i + 1))) best = top - i * TRAMP_V_STEP;
  map.set(key, best);
  return best;
}

/**
 * Plan der KI für die Kette ab Trampolin first (Nummer in t.trampolines) bei Tempo-Faktor sf: das höchste sichere
 * Anlauftempo ohne Timing (plain), mit Timing bei jedem Federn (timed) – je m/s, 0 = keins. Zum Prüfen einer Strecke: Eine
 * Kette, die die Route verlangt, braucht plain > 0 für jede Stärke (sf etwa 0,78 … 1).
 */
export function trampPlan(t: Track, first: number, sf: number): TrampPlan {
  return { plain: trampBest(t, first, sf, 0), timed: trampBest(t, first, sf, -1) };
}

/** Vorhersage des nächsten Aufpralls (trampImpact): auf welchem Trampolin (−1 = keins, fester Boden). */
const IMPACT = { k: -1, seg: 0 };

/**
 * In wie vielen Schritten setzt das Kart auf (in der Luft) bzw. rollt es auf ein Trampolin (am Boden)? 0 = nicht in limit
 * Schritten. Wohin, steht in IMPACT. ga = Fallbeschleunigung (m/s²).
 */
function trampImpact(t: Track, s: KartState, ga: number, limit: number): number {
  let x = s.x;
  let z = s.z;
  let y = s.y;
  let vy = s.vy;
  let seg = s.seg;
  let air = (s.flags & FLAG_AIR) !== 0;
  if (!air) vy = 0;
  for (let n = 1; n <= limit; n++) {
    x += s.vx * DT;
    z += s.vz * DT;
    projectOnTrack(t, x, z, seg);
    seg = proj.seg;
    let g = groundAt(t, seg, proj.along, proj.lat);
    // (Unter die Fahrbahn gefallen: Dort fängt nur noch ein Fangnetz – sim.ts.)
    if (air && y < g - 0.9 && netUnder(t, seg, proj.lat, y) !== NO_GROUND) g = netUnder(t, seg, proj.lat, y);
    // (Am Boden über eine Kante hinaus: von dort an fällt es.)
    if (!air && (g === NO_GROUND || g < y - 0.3)) air = true;
    if (air) {
      vy -= ga * DT;
      y += vy * DT;
      if (g === NO_GROUND || y > g) continue;
    } else y = g;
    const k = trampLanding(t, seg, proj.lat, g);
    if (air || k >= 0) {
      IMPACT.k = k;
      IMPACT.seg = seg;
      return n;
    }
  }
  return 0;
}

/** Bits aller Kanten-Eigenschaften der nächsten Meter (Lücke, fehlende Bande). */
function edgesAhead(toM: number): number {
  const t = TRACK;
  let bits = 0;
  for (let d = 0; d <= toM; d += 3) bits |= t.edge[aheadSeg(d)];
  return bits;
}

/**
 * Eingabe eines KI-Fahrers für diesen Schritt.
 * @param others Zustände der anderen Karts (für den Einsatz von Items)
 * @param racing false während Countdown und nach dem Ziel
 */
/** Nur zur Fehlersuche in Tests: was die KI im letzten Schritt über den Verkehr dachte. */
/** So nah am Innenrand (Meter) löst die KI einen Drift, der sie weiter hineinzöge. */
const DRIFT_INNER_MARGIN = 1.6;

export const AI_TRACE = { here: 0, lat: 0, want: 0, jam: false, blocks: '' };

export function botCmd(s: KartState, b: BotBrain, others: KartState[], racing: boolean, ctx: BotContext): Cmd {
  const t = TRACK;
  b.runUp = false;
  if (!racing || s.respawn > 0) {
    b.stuck = 0;
    b.reverse = 0;
    b.drifting = 0;
    return { steer: 0, buttons: 0 };
  }
  // Am Abschleppdrachen: nichts tun – vor allem nicht bremsen, das würde die Schnur kappen.
  if (s.tow > 0) {
    b.stuck = 0;
    b.drifting = 0;
    b.itemPressed = false;
    return { steer: 0, buttons: 0 };
  }
  // Am Enterhaken (im Zug): ebenso – die Leine lenkt.
  if (s.hook > HOOK_LATCH) {
    b.stuck = 0;
    b.drifting = 0;
    b.itemPressed = false;
    return { steer: 0, buttons: BTN_GAS };
  }
  // In der Seifenblase: Gas und Bremse wirken nicht, lenken verschiebt die Blase (blasen.ts).
  if (s.blase > 0) {
    b.stuck = 0;
    b.drifting = 0;
    b.itemPressed = false;
    return { steer: blaseSteer(s, b, others), buttons: BTN_GAS };
  }
  const vf = forwardSpeed(s);
  const v = Math.abs(vf);
  const air = (s.flags & FLAG_AIR) !== 0;
  const pro = b.level >= AI_PRO;

  // --- Welcher Weg? Rechtzeitig vor jeder Gabelung wird gewürfelt. ---
  const on = t.branchOf[s.seg];
  for (let k = 0; k < t.branches.length; k++) {
    if (b.routeLock) break;
    // Wer schon mitten auf einer Abzweigung fährt (etwa nach einem Rempler), bleibt dabei.
    if (on === k && t.twin[s.seg] < 0) b.route |= 1 << k;
    else if (on < 0) {
      const d = segDelta(t, s.seg, t.branches[k].from);
      if (d > DECIDE_AT && d <= DECIDE_AT + 2) {
        // Der Profi kennt die Strecke: Er nimmt meistens den Weg, der ohne Streckenmechanik schneller ist
        // (PRO_ROUTE); was Flut, Tore und Lava gerade verlangen, entscheiden die Regeln darunter.
        const known = pro ? PRO_ROUTE[t.def.id] : undefined;
        let take = known === undefined ? random(b) < 0.5 : random(b) < (((known >> k) & 1) === 1 ? 0.9 : 0.1);
        // Abkürzung über ein Zugdach (Neonhochbahn): nur, wenn das Tor bei der Ankunft offen ist (dann hält ein Zug) –
        // ohne Zug wäre dort ein Graben. Ob sie es wagt, hängt an der Stärke (wie beim Aufspringen auf den Wüstenexpress).
        // Ebenso ein Zeitfenster nach Fahrplan (Talsperre: die Schleuse): Die KI rechnet aus, ob das Tor bei ihrer
        // Ankunft offen ist.
        const cut = t.def.branches?.[k]?.shortcut;
        const timed = cut === 'train' || cut === 'window';
        if (timed) take = false;
        // Liegt auf der Abzweigung ein Stück, durch das im Takt Lava läuft? Wer aufpasst,
        // nimmt sie genau dann, wenn sie bei der Durchfahrt frei ist (die Ampel zeigt es an).
        if (b.level >= AI_MEDIUM) {
          for (const f of t.floods) {
            if (f.branch !== k) continue;
            const arrive = ctx.time + f.lead + (DECIDE_AT * t.step * 60) / 25;
            take = floodPeak(f, arrive - 30, arrive + (f.count * t.step * 60) / 22) <= FLOOD_FROM;
          }
          // Steht die Hauptstrecke hinter der Gabelung bei Flut unter Wasser, lohnt die Abzweigung – bei Ebbe nicht.
          if (t.tide && t.tidal[walk(t, t.branches[k].from, 40)]) {
            const arrive = ctx.time + ((DECIDE_AT + 70) * t.step * 60) / 25;
            const wet = tidePhase(t.tide, arrive);
            if (wet > 0.6) take = true;
            else if (wet < 0.15) take = false;
          }
          // Kippbrett: Ein Steg, der zu einer Seite offen ist (Randsteg), ist sicher, wenn das Brett bei der Ankunft von dieser
          // Seite weg kippt – dann ist er der bessere Weg (auf dem anderen zieht es zu den Löchern); sonst der andere.
          if (t.boards.length > 0 && cut === undefined) {
            const lean = branchLean(t, k, ctx.time + ((DECIDE_AT + 40) * t.step * 60) / Math.max(v, 18));
            if (lean !== 0) take = lean < 0;
          }
        }
        // Ein Tor auf einem der beiden Wege: Ist es bei der Ankunft zu, bleibt nur der andere.
        // (Das sieht jeder – auch die leichte KI fährt nicht vor eine Wand.)
        for (const g of t.gates) {
          // (Ein Tor sperrt nur die Mündung, und was dahinter einstürzt, tut es mit Verzögerung: wer knapp vor dem
          // Schließen einfährt, kommt durch. Die halbe Sekunde Abstand gilt der Unsicherheit der eigenen Schätzung.)
          const arrive = ctx.time + ((DECIDE_AT + 12) * t.step * 60) / Math.max(v, 12);
          // Größentor (Riesenkinderzimmer): offen nur für den, der bei der Ankunft noch die verlangte Größe hat –
          // wer sie hat, nimmt den Weg (dafür ist er ja durch den Ring gefahren).
          if (g.only !== 0) {
            if (t.branchOf[g.first] !== k) continue;
            // (Wer Get Gold trinkt oder gold ist, kommt durch kein Größentor.)
            take = s.gold === 0 && sizeClass(s.size) === g.only && Math.abs(s.size) > arrive - ctx.time + 45;
            continue;
          }
          // (Zeitfenster: Die Mündung ist lang – auch an ihrem Ende muss das Tor noch offen sein, sonst läuft dort die
          // Bande der Hauptstrecke durch.)
          const through = cut === 'window' && t.branchOf[g.first] === k ? arrive + (g.count * t.step * 60) / Math.max(v, 12) : arrive;
          if (!planActive(g.plan, arrive) && !planActive(g.plan, arrive + 30) && !planActive(g.plan, through)) {
            // Offen – und das ist es nicht immer: Wer aufpasst, nimmt den Weg meistens, solange es ihn gibt.
            if (timed && t.branchOf[g.first] === k) take = random(b) < TRAIN_DARE[b.level];
            else if (t.branchOf[g.first] === k && b.level >= AI_MEDIUM && !take && known === undefined) take = random(b) < 0.6;
            continue;
          }
          if (t.branchOf[g.first] === k) take = false;
          else if (t.branchOf[g.first] < 0 && segDelta(t, t.branches[k].from, g.first) >= 0 && segDelta(t, g.first, t.branches[k].to) > 0) take = true;
        }
        // Flipperarm auf der Abzweigung (Flipperhalle): Sie lohnt nur, wenn man beim Schlag im Feld steht. Wer aufpasst,
        // rechnet aus, wie lange er dort warten müsste – und nimmt sie, wenn es nicht zu lange ist.
        for (const f of t.flippers) {
          if (t.branchOf[f.first] !== k) continue;
          const wait = flipperWait(t, f, s.seg, Math.max(v, 14), ctx.time);
          take = wait <= FLIPPER_WAIT[b.level] * 60 && random(b) < FLIPPER_DARE[b.level];
        }
        b.route = take ? b.route | (1 << k) : b.route & ~(1 << k);
      }
    }
  }
  // Tor zu und so bald nicht offen (etwa: die Brücke ist inzwischen eingestürzt): umplanen, solange die
  // Hauptstrecke noch daneben liegt – wer nach einem Treffer später ankommt als gedacht, bliebe sonst davor stehen.
  if (!b.routeLock) {
    for (const g of t.gates) {
      const k = t.branchOf[g.first];
      if (k < 0 || ((b.route >> k) & 1) === 0) continue;
      let d = 0;
      if (on === k) {
        if (t.twin[s.seg] < 0) continue;
      } else if (on < 0) {
        d = segDelta(t, s.seg, t.branches[k].from);
        if (d > DECIDE_AT || d < -g.count) continue;
        d = Math.max(0, d);
      } else continue;
      const arrive = ctx.time + (d * t.step * 60) / Math.max(v, 12);
      if (g.only !== 0) {
        // Die Größe reicht nicht (mehr) bis zur Mündung: zurück auf die Hauptstrecke.
        if (s.gold > 0 || sizeClass(s.size) !== g.only || Math.abs(s.size) < arrive - ctx.time + 20) b.route &= ~(1 << k);
      } else if (planActive(g.plan, arrive) && planActive(g.plan, arrive + 90)) b.route &= ~(1 << k);
      else if (t.def.branches?.[k]?.shortcut === 'window') {
        // Zeitfenster: Schließt das Tor, bevor man durch die Mündung ist, liefe dort die Bande der Hauptstrecke durch –
        // dann lieber gleich auf ihr bleiben (sie liegt ja noch daneben).
        const rest = on === k ? Math.max(0, g.first + g.count - s.seg) : d + g.count;
        if (planActive(g.plan, ctx.time + (rest * t.step * 60) / Math.max(v, 12))) b.route &= ~(1 << k);
      }
    }
  }
  pathAhead(t, s.seg, b.route, PATH);
  // Jede Figur hält in Kurven etwas anders – die KI plant mit den Werten ihrer eigenen.
  const A_LAT = BASE_A_LAT * (CHARACTERS[s.char] ?? CHARACTERS[0]).grip;

  // --- Was liegt voraus? ---
  const near = curvatureAhead(0, 14);
  const edges = edgesAhead(46);
  const gapAhead = (edges & EDGE_GAP) !== 0;
  b.runUp = gapAhead && !air;
  const openAhead = (edgesAhead(24) & (EDGE_OPEN_L | EDGE_OPEN_R)) !== 0;

  // --- Zirkuskanone: Profi und Autopilot passen den Volltreffer ab ---
  // Das Rohr schwenkt im Takt (mechanics.ts: cannonAim). Zeigte es bei meiner Ankunft ins Netz und schwenkt es kurz danach
  // auf eine Landestelle auf der Fahrbahn, komme ich so viel später an. Die Kanone schießt jeden gleich schnell – das
  // Warten kostet also genau die Wartezeit, der Umweg übers Netz mehr. Einmal entschieden, wird die Ankunft gehalten.
  let cannonV = 0;
  const cn = t.cannon;
  if (cn && (pro || b.auto) && t.branchOf[s.seg] < 0) {
    const d = (segDelta(t, s.seg, cn.seg) - cn.load) * t.step;
    if (d > 4 && d < CANNON_LOOK && !air) {
      if (b.cannonAt <= ctx.time) {
        b.cannonAt = 0;
        const eta = ctx.time + (d / Math.max(v, 12)) * 60;
        const k = cannonAim(cn, eta);
        const w = cannonLeft(cn, eta);
        if (t.trampA[cn.aims[k].seg] >= 0 && t.trampA[cn.aims[(k + 1) % cn.aims.length].seg] < 0 && w <= CANNON_WAIT) b.cannonAt = eta + w + 6;
      }
      if (b.cannonAt > ctx.time) cannonV = Math.max(10, (d * 60) / (b.cannonAt - ctx.time));
    } else if (d <= 0 || d >= CANNON_LOOK) b.cannonAt = 0;
  }

  // --- Trampoline: eine Kette planen (Anlauftempo), die Tücher ansteuern, das Timing ---
  /** Spur und Abschnitt, auf den gelenkt wird (NaN / −1 = wie sonst), Anlauftempo (0 = frei), jetzt auf Drift drücken. */
  let trampLat = Number.NaN;
  let trampSteer = -1;
  let trampV = 0;
  let trampPress = false;
  /** In der Luft über einer Kette: von hier aus (dem vorhergesagten Aufprall) wird gezielt – die Nase zählt erst dort. */
  let trampFromX = Number.NaN;
  let trampFromZ = 0;
  if (t.trampolines.length > 0) {
    // Das nächste angesteuerte Trampolin voraus (in der Luft erst ein Stück voraus: das unter mir liegt schon hinter mir).
    let ka = -1;
    let ia = 0;
    for (let i = air ? 3 : 0; i < PATH.length; i++) {
      ka = aimed(t, PATH[i]);
      if (ka >= 0) {
        ia = i;
        break;
      }
    }
    const da = ia * t.step;
    if (!air && s.springChain === 0) {
      if (ka >= 0 && da <= TRAMP_RUNUP + 10) {
        if (b.trampSeg !== t.trampolines[ka].seg) {
          // Bei welchem Federn will sie timen (nach Stärke ausgewürfelt; der Autopilot immer)? Das passende Anlauftempo
          // rechnet die Vorschau aus – kostet das Timing zu viel Anlauf oder passt es gar nicht, fährt sie ohne.
          b.trampSeg = t.trampolines[ka].seg;
          // (Die sehr leichte KI bekommt vor einer Lücke Anlauf – siehe botSpeed.)
          b.trampSf = b.level === AI_VERY_EASY && gapAhead ? Math.max(b.skill, RUN_UP) : b.skill;
          let mask = 0;
          for (let i = 0; i < 16; i++) if (b.auto || random(b) < TRAMP_DARE[b.level]) mask |= 1 << i;
          const plain = trampBest(t, ka, b.trampSf, 0);
          const timed = mask === 0 ? 0 : trampBest(t, ka, b.trampSf, mask);
          const ok = timed > 0 && timed >= plain - (pro || b.auto ? 2 : 3);
          b.trampMask = ok ? mask : 0;
          b.trampV = ok ? timed : plain;
        }
        trampV = b.trampV;
      } else if (ka < 0 || b.trampSeg !== t.trampolines[ka].seg) {
        b.trampSeg = -1;
        b.trampV = 0;
        b.trampMask = 0;
      }
    }
    if (ka >= 0 && (air || da < TRAMP_RUNUP)) {
      const k = t.trampolines[ka];
      trampLat = k.lat;
      trampSteer = PATH[Math.min(PATH.length - 1, ia + (k.count >> 1))];
      // Am Boden: die Anfahrtslinie (trampApproach) – so liegt der Kurs nach dem ersten Federn schon richtig.
      if (!air) {
        trampApproach(t, PATH, PATH.length, ia, s.x, s.z);
        projectOnTrack(t, APPROACH.x, APPROACH.z, PATH[Math.min(PATH.length - 1, ia)]);
        trampLat = proj.lat;
        trampSteer = proj.seg;
      }
    }
    // Timing: Wann setzt das Kart auf einem Tuch auf? Je Federn einmal entscheiden, ob es versucht wird.
    if (s.spring === 1) b.trampTry = 0;
    let near = false;
    const lookN = Math.min(PATH.length, Math.round((air ? 45 : Math.max(8, v * 0.45)) / t.step));
    for (let i = 0; i < lookN && !near; i++) if (t.trampA[PATH[i]] >= 0) near = true;
    if (near && s.spin === 0) {
      const ga = GRAVITY * t.gravity * (ctx.mod === MOD_MOON ? MOON_GRAVITY : 1);
      // (In der Luft weit voraus – ein Sprung dauert bis zu einer Sekunde, und die Nase braucht Zeit, sich zu drehen.)
      const n = trampImpact(t, s, ga, air ? 70 : 30);
      if (n > 0 && IMPACT.k >= 0) {
        const k = t.trampolines[IMPACT.k];
        // In der Luft: Beim Federn dreht die Flugrichtung zur Nase (TRAMP_TURN) – also schon jetzt auf das Trampolin danach
        // zielen (bzw. hinter der Kette auf die Spur dort).
        if (air && k.aim) {
          let i0 = 0;
          while (i0 < PATH.length - 1 && PATH[i0] !== IMPACT.seg) i0++;
          trampLat = Number.NaN;
          trampSteer = -1;
          for (let i = i0; i < PATH.length; i++) {
            const a = aimed(t, PATH[i]);
            if (a >= 0 && a !== IMPACT.k) {
              trampLat = t.trampolines[a].lat;
              trampSteer = PATH[Math.min(PATH.length - 1, i + (t.trampolines[a].count >> 1))];
              break;
            }
          }
          // Hinter dem letzten: geradeaus auf die Spur ein Stück dahinter.
          if (trampSteer < 0) trampSteer = PATH[Math.min(PATH.length - 1, i0 + Math.round(20 / t.step))];
          trampFromX = s.x + s.vx * n * DT;
          trampFromZ = s.z + s.vz * n * DT;
        }
        if (b.trampTry === 0) {
          // In einer geplanten Kette wie geplant; ein Trampolin, das sie nicht ansteuert, ist ein Geschenk – nach Laune.
          const planned = k.aim && b.trampSeg >= 0;
          let want = planned ? ((b.trampMask >>> Math.min(31, s.springChain)) & 1) === 1 : b.auto || random(b) < TRAMP_DARE[b.level];
          // Über einer Kette rechnet sie vom jetzigen Stand aus nach (wer daneben liegt, korrigiert): Passt der Rest der Kette
          // so nicht, dann anders – sonst eben so, wie es kommt.
          if (k.aim) {
            projectOnTrack(t, s.x, s.z, s.seg);
            const rest = b.trampMask >>> Math.min(31, s.springChain + 1);
            const route = b.route;
            const go = (w: boolean): boolean => previewFrom(t, s.x, s.z, s.seg, route, s.y, air ? s.vy : 0, s.vx, s.vz, air, (rest << 1) | (w ? 1 : 0), b.trampSf, ga);
            if (!go(want) && go(!want)) want = !want;
          }
          b.trampTry = want ? 1 : -1;
        }
        // Ein frischer Druck: Der Knopf war im vorigen Schritt nicht gedrückt.
        if (b.trampTry === 1 && n - 1 <= TRAMP_LEAD && (s.tap & TAP_HELD) === 0) {
          trampPress = true;
          b.trampTry = 2;
        }
      }
    }
  }

  // --- Flipperarm (Flipperhalle): Liegt das Schlagfeld auf meinem Weg, so ankommen, dass ich beim Schlag darin stehe –
  // notfalls darin anhalten und warten. Vor der Kante dahinter (dem Kickerloch) nie ohne Schlag weiterfahren. ---
  /** Wunschtempo vor dem Schlagfeld (m/s; −1 = frei) und ob jetzt gebremst werden muss, um vor der Kante zu stehen. */
  let flipV = -1;
  let flipStop = false;
  /** Steht im Feld und wartet auf den Schlag (dann ist Stillstand kein Festfahren). */
  let flipWait = false;
  if (t.flippers.length > 0 && !air) {
    for (const f of t.flippers) {
      let i0 = -1;
      for (let i = 0; i < PATH.length; i++) {
        if (PATH[i] >= f.first && PATH[i] < f.first + f.count) {
          i0 = i;
          break;
        }
      }
      if (i0 < 0) continue;
      // Meter bis 3 m ins Feld hinein und bis 4 m vor sein Ende (dahinter kommt die Kante)
      const enter = Math.max(0, (i0 + 3) * t.step);
      const end = (i0 + (f.first + f.count - 1 - PATH[i0]) - 4) * t.step;
      // Welcher Schlag ist zu schaffen? Erreichbar ist das Feld mit gut 24 m/s im Schnitt.
      let u = flipperUntil(f, ctx.time);
      while ((u / 60) * 24 < enter) u += f.period;
      const mid = (enter + Math.max(enter, end)) / 2;
      flipV = u > 0 ? Math.max(0, mid / (u / 60)) : 99;
      // Bremsweg bis zum Stand (gut 30 m/s² auf dem Lack) – reicht der Platz bis zum Ende des Felds nicht mehr, wird
      // gebremst, auch wenn der Schlag gleich kommt (er kommt dann, während man steht).
      if (end - (v * v) / 52 < 1.5 && u > 4) flipStop = true;
      if (i0 === 0 && u > 4 && v < 1.5) flipWait = true;
    }
  }

  // --- Zielpunkt voraus, in Kurven zur Innenseite versetzt ---
  const look = Math.max(8, Math.min(24, 6 + v * 0.6));
  const target = aheadSeg(look);
  const bend = curvatureAhead(0, 34);
  // Ohne Bande hält die KI Abstand zur Kante; vor einer Lücke fährt sie gerade auf die Mitte zu.
  // Mit Get Gold bremst der Rand nicht: dann darf sie mit Bande daneben über den Seitenstreifen abkürzen.
  const golden = goldOn(s);
  const maxLat = golden && !openAhead && !gapAhead ? Math.max(0.5, t.wh[target] - 1.7) : Math.max(0.5, t.rh[target] - (openAhead ? 3.2 : 2.2));
  let lat = gapAhead ? 0 : (b.line * 0.6 * t.rh[target]) / 6.5 + bend * 110;
  // Profi: auf der Ideallinie – außen anfahren, innen am Scheitel, außen hinaus (mit einem Hauch eigener Spur).
  if (pro && !gapAhead) {
    lat = racingLine(t)[target] + b.line * PRO.own;
    // Ein Boost-Feld voraus nimmt er mit – so knapp, wie es die Linie erlaubt. Ohne Item fährt er eine Kiste an.
    lat = aimForPickups(s, lat, ctx, look);
  }
  // Flugstrecke voraus oder schon in der Luft: wer aufpasst, hält auf den nächsten Aufwind oder Ring zu.
  const flying = (s.flags & FLAG_GLIDE) !== 0;
  if (b.level >= AI_MEDIUM && (flying || (edges & EDGE_GLIDE) !== 0)) {
    let best = PATH.length;
    for (const list of [t.thermals, t.rings]) {
      for (const th of list) {
        for (let k = 3; k < best; k++) {
          if (PATH[k] === th.seg) {
            best = k;
            lat = th.lat;
            break;
          }
        }
      }
    }
  }
  // Schwebeband: Wer aufpasst, fährt auf einer Magnetlinie – auf der, die bei der Ankunft am Zielpunkt näher liegt.
  // (Nicht in engen Kurven: dort zählt die Innenseite mehr als der Zug der Linie.)
  if (b.level >= AI_MEDIUM && !air && (t.edge[target] & EDGE_BAND) !== 0 && Math.abs(bend) < 1 / 70) {
    const band = bandOf(t, target);
    if (band) {
      const m = bandMeters(t, band, target, 0);
      const when = ctx.time + (look / Math.max(v, 8)) * 60;
      const a = bandLineLat(t.rh[target], m, when, 0);
      const c = bandLineLat(t.rh[target], m, when, 1);
      projectOnTrack(t, s.x, s.z, s.seg);
      lat = Math.abs(a - proj.lat) <= Math.abs(c - proj.lat) ? a : c;
    }
  }
  for (const h of t.hazards) {
    // Nur Hindernisse auf dem eigenen Weg zählen.
    let d = -1;
    for (let k = 2; k < 44; k++) {
      if (PATH[k] === h.seg) {
        d = k * t.step;
        break;
      }
    }
    if (d < 0) continue;
    // Wo ist das Hindernis, wenn ich dort ankomme? Auf der anderen Seite vorbei.
    const hl = hazardLat(h, ctx.tick + (d / Math.max(v, 8)) * 60);
    lat = hl > 0 ? Math.min(lat, hl - 4.6) : Math.max(lat, hl + 4.6);
  }
  // Böen: wer aufpasst, zieht schon zur Windseite, während sie sich ankündigt (im Windschatten ist das nicht nötig).
  if (b.level >= AI_MEDIUM) {
    for (const w of t.winds) {
      if (target < w.first || target >= w.first + w.count) continue;
      const k = Math.max(gustStrength(w, ctx.time + 12), gustWarning(w, ctx.time) * 0.7);
      if (k <= 0) continue;
      let sheltered = false;
      for (const l of w.lee) if (target >= l.first && target <= l.last && lat > l.lat0 && lat < l.lat1) sheltered = true;
      if (!sheltered) lat -= Math.sign(w.push) * Math.min(2.5, Math.abs(w.push) * 0.4) * k;
    }
  }
  lat = Math.max(-maxLat, Math.min(maxLat, lat));

  // --- Get Gold: einem Gold-Kart aus dem Weg gehen – oder, selbst gold, den nächsten Gegner voraus umfahren ---
  if (others.length > 0 && !air) {
    projectOnTrack(t, s.x, s.z, s.seg);
    const myLat = proj.lat;
    let ramLat = Number.NaN;
    let ramD = 30;
    let threat = false;
    for (const o of others) {
      if (o.respawn > 0 || o.rocket > 0 || Math.abs(o.y - s.y) > 2.5) continue;
      const d = segDelta(t, s.seg, o.seg) * t.step;
      if (golden) {
        if (!goldOn(o) && o.spin === 0 && d > 3 && d < ramD) {
          projectOnTrack(t, o.x, o.z, o.seg);
          ramLat = proj.lat;
          ramD = d;
        }
      } else if (goldOn(o) && d > -28 && d < 16) {
        // Von hinten kommt es schneller heran, vorn fährt man ihm hinein: auf die Seite, auf der man schon ist (sonst die andere).
        projectOnTrack(t, o.x, o.z, o.seg);
        const gl = proj.lat;
        if (Math.abs(gl - lat) < 4.4 || b.goldSide !== 0) {
          threat = true;
          // Die Seite wird einmal gewählt und gehalten, bis die Gefahr vorbei ist (sonst kippte sie von Schritt zu Schritt):
          // die, auf der man schon ist – gleichauf die eigene Linie; ist dort kein Platz, die andere.
          if (b.goldSide === 0) {
            b.goldSide = myLat > gl + 0.3 ? 1 : myLat < gl - 0.3 ? -1 : b.line >= 0 ? 1 : -1;
            if (Math.abs(gl + b.goldSide * 4.6) > maxLat + 1) b.goldSide = -b.goldSide;
          }
          lat = Math.max(-maxLat, Math.min(maxLat, gl + b.goldSide * 4.6));
        }
      }
    }
    if (ramLat === ramLat) lat = Math.max(-maxLat, Math.min(maxLat, ramLat));
    if (!threat) b.goldSide = 0;
  }

  // --- Autopilot: vorbei statt hinein ---
  // Holt er ein Kart voraus ein, das auf seiner Linie fährt, zieht er rechtzeitig auf die Seite, auf der weniger Umweg ist
  // (mit PASS_LAT Abstand); ist dort kein Platz, hängt er sich mit dessen Tempo dahinter. Wer gleichauf neben ihm fährt,
  // bekommt Abstand.
  let follow = Infinity;
  if (b.auto && others.length > 0 && !air && !golden) {
    projectOnTrack(t, s.x, s.z, s.seg);
    const myLat = proj.lat;
    const room = Math.max(0.5, t.rh[target] - 1.3);
    let passD = PASS_LOOK;
    for (const o of others) {
      if (o.respawn > 0 || o.rocket > 0 || Math.abs(o.y - s.y) > 2.5) continue;
      const d = segDelta(t, s.seg, o.seg) * t.step;
      if (d < -2.5 || d > PASS_LOOK) continue;
      projectOnTrack(t, o.x, o.z, o.seg);
      const ol = proj.lat;
      if (d <= 2.5) {
        // Gleichauf: nicht anlehnen.
        if (Math.abs(ol - myLat) < PASS_LAT - 0.3) lat = Math.max(-room, Math.min(room, ol + (myLat >= ol ? 1 : -1) * PASS_LAT));
        continue;
      }
      const closing = v - forwardSpeed(o);
      const soon = d < 9 || (closing > 0.3 && (d - 3) / closing < 2.4);
      if (!soon || d >= passD || Math.abs(ol - lat) >= PASS_LAT) continue;
      passD = d;
      const left = ol - PASS_LAT;
      const right = ol + PASS_LAT;
      const okL = left >= -room;
      const okR = right <= room;
      if (okL || okR) lat = okL && (!okR || Math.abs(left - lat) <= Math.abs(right - lat)) ? left : right;
      else follow = Math.min(follow, Math.max(0, forwardSpeed(o) + (d - 6) * 0.6));
    }
  }

  // --- Verkehr, Geysire, Lavabomben: gesperrte Streifen voraus ---
  let jam = false;
  /** Wartet vor einem geschlossenen Tor (dann ist Stillstand kein Festfahren) – oder im Schlagfeld auf den Flipperarm. */
  let gateWait = flipWait;
  /** Bis zu diesem Tempo wird im Stau gebremst. Vor einer Lawine sinkt es bis zum Stillstand – auf Eis rollte das Kart sonst hinein. */
  let haltSpeed = 13;
  /** Ein Fahrzeug ist gleich neben mir: jetzt nicht driften. */
  let close = false;
  /** Die Stahlkugel (Flipperhalle) kreuzt gleich meinen Weg: Ist alles dicht, wird gewartet. */
  let ballNear = false;
  if ((t.vehicles.length > 0 || t.crawler !== null || t.pulses.length > 0 || t.belts.length > 0 || t.tide || t.holes.length > 0 || t.gates.length > 0 || t.rivers.length > 0 || t.portals.length > 0 || t.sizers.length > 0 || t.pops.length > 0 || t.pinballs.length > 0 || t.flippers.length > 0 || t.balls.length > 0 || t.boardHoleIdx.length > 0) && !air) {
    blocks = 0;
    projectOnTrack(t, s.x, s.z, s.seg);
    const here = proj.lat;
    // Der Verkehr fährt auf der Hauptstrecke. Wo meine Abzweigung noch (oder schon wieder) in ihr
    // liegt, rechne ich seine Spuren in meine Sicht um: so weit liegt die Hauptstrecke seitlich neben mir.
    const offHere = mainOffset(s.seg);
    const offTarget = mainOffset(target);
    const range = Math.min((PATH.length - 2) * t.step, 16 + v * 1.7);
    /** Bei Flut: die höhere, flachere Seite der Fahrbahn (−1 links, 1 rechts, 0 = keine Flut hier). */
    let shallow = 0;
    // Im Verkehr nutzt die KI die Fahrbahn bis an den Rand. (Die U-Bahn fährt nicht auf der Fahrbahn: kein Verkehr.)
    const traffic = t.vehicles.length > (t.metro ? t.metro.plan.trains : 0) || t.crawler !== null;
    const room = traffic && !openAhead ? Math.max(maxLat, t.rh[target] - 0.9) : maxLat;
    // Zug: die Spur, auf die ich will, um aufs Dach zu kommen oder oben zu bleiben (NaN = keine Vorliebe)
    let trainWant = Number.NaN;
    let trainNear = false;
    if (t.vehicles.length > 0) {
      const lap = t.n * t.step;
      const mine = t.prog[s.seg] * t.step + proj.along;
      for (const veh of t.vehicles) {
        // (Die U-Bahn hält im Graben: Sie ist kein Hindernis, sondern die Brücke – siehe die Tore.)
        if (veh.plan) continue;
        // Abstand zur Fahrzeugmitte des vordersten Wagens, entlang der Hauptstrecke
        let d = vehicleAt(veh, ctx.time, lap) - mine;
        if (d > lap / 2) d -= lap;
        else if (d < -lap / 2) d += lap;
        const rear = d - (veh.cars - 1) * veh.pitch - veh.half;
        const front = d + veh.half;
        if (front < -1.5 || rear > range) continue;
        // Nur, wenn mein Weg dort auf der Hauptstrecke liegt (nicht auf den Dächern oder in der Röhre).
        const there = aheadSeg(Math.max(0, rear));
        if (t.branchOf[there] >= 0 && t.twin[there] < 0) continue;
        if (Number.isNaN(offTarget) || Number.isNaN(offHere)) continue;
        // Tempo des Fahrzeugs gerade jetzt (die Straßenbahn der Dächerjagd hält an der Haltestelle).
        const vs = vehicleSpeed(veh, ctx.time);
        // Wer langsamer ist als das Fahrzeug und dahinter, holt es nicht ein.
        if (rear > 6 && vf < vs + 1) continue;
        const vl = (veh.lat * t.rh[target]) / t.def.roadHalf;
        // Wie bald bin ich dort? Was in zwei Sekunden neben mir ist, zählt voll.
        const eta = rear <= 0 ? 0 : rear / Math.max(2, vf - vs);
        // Zug mit befahrbarem Dach: Wer oben ist, bleibt in der Mitte der Wagen. Wer von hinten kommt und es
        // wagt (je Zug einmal entschieden), hält auf das Gleis zu und fährt über die Rampe auf – der Zug ist
        // dann kein Hindernis. Wer zu spät dran ist, um noch sauber einzufädeln, bleibt daneben.
        if (veh.roofs) {
          trainNear = true;
          if (rear <= 0 && s.y > t.py[s.seg] + 0.8) {
            trainWant = vl - offTarget;
            close = true;
            continue;
          }
          if (rear > 0) {
            if (b.trainId !== veh.id) {
              b.trainId = veh.id;
              b.trainTake = random(b) < TRAIN_DARE[b.level];
            }
            const off = Math.abs(here - (vl - offHere));
            if (b.trainTake && (off < 1.2 || eta > 0.4 + off * 0.35)) {
              trainWant = vl - offTarget;
              if (eta < 1.2) close = true;
              continue;
            }
          }
        }
        // In der Kurve schwenkt das Heck eines langen Fahrzeugs aus; im Drift fährt man selbst ungenauer.
        const margin = KART_HALF + 0.6 + veh.half * veh.half * Math.abs(t.curv[there]) * 0.5 + (s.driftDir !== 0 ? 0.4 : 0);
        if (eta < 1.2) close = true;
        block(vl - offTarget - veh.halfWidth - margin, vl - offTarget + veh.halfWidth + margin, eta < 2 ? 1 : Math.max(0.15, 1 - (eta - 2) / 3));
        // Direkt davor und zu schnell: vom Gas.
        if (rear > 0 && rear < 5 + (vf - vs) * 0.7 && Math.abs(here - (vl - offHere)) < veh.halfWidth + margin - 0.3) jam = true;
      }
    }
    // Raupentransporter (Startrampe): Wo stehen seine vier Böcke, wenn ich an der Stelle ankomme? Dort vorbei.
    // (Auf der Plattform – der Abkürzung über den Graben – gibt es keine Böcke.)
    const cr = t.crawler;
    if (cr) {
      for (let k = 2; k < PATH.length && k * t.step <= range; k += 2) {
        const g = PATH[k];
        if (t.py[g] > cr.top - CRAWLER_SLAB) continue;
        const across = -(t.px[g] - cr.x0) * cr.uz + (t.pz[g] - cr.z0) * cr.ux;
        if (Math.abs(across) > CRAWLER_LEG_W + CRAWLER_LEG_HALF_WIDTH + 4) continue;
        const eta = ((k * t.step) / Math.max(v, 8)) * 60;
        crawlerPose(cr, ctx.time + eta, CRAWL);
        for (let q = 0; q < 4; q++) {
          const lx = CRAWL.x + cr.ux * (q & 1 ? CRAWLER_LEG_U : -CRAWLER_LEG_U) - cr.uz * (q & 2 ? CRAWLER_LEG_W : -CRAWLER_LEG_W);
          const lz = CRAWL.z + cr.uz * (q & 1 ? CRAWLER_LEG_U : -CRAWLER_LEG_U) + cr.ux * (q & 2 ? CRAWLER_LEG_W : -CRAWLER_LEG_W);
          const along = (lx - t.px[g]) * t.tx[g] + (lz - t.pz[g]) * t.tz[g];
          if (Math.abs(along) > CRAWLER_LEG_HALF_WIDTH + KART_HALF + 1.6) continue;
          const ll = (lx - t.px[g]) * rightX(t, g) + (lz - t.pz[g]) * rightZ(t, g);
          const spread = CRAWLER_LEG_HALF + KART_HALF + 0.9 + Math.abs(CRAWL.vx * cr.ux + CRAWL.vz * cr.uz) * 0.25;
          if (eta < 70) close = true;
          block(ll - spread, ll + spread, eta < 110 ? 1 : 0.6);
        }
      }
    }
    // Flipperhalle: Pilzbumper sind feste Hindernisse – vorbei, nicht dagegen (sie stoßen hart ab).
    for (const p of t.pops) {
      for (let k = 0; k < PATH.length && k * t.step <= range + 8; k++) {
        if (PATH[k] !== p.seg) continue;
        const reach = p.radius + KART_HALF + 0.9;
        block(p.lat - reach, p.lat + reach, k * t.step < 34 ? 1 : 0.6);
        break;
      }
    }
    // Flipperhalle: die Stahlkugel – wo rollt sie, wenn ich an der Stelle ankomme? Dort vorbei (oder warten).
    for (const ball of t.pinballs) {
      for (let k = 2; k < PATH.length && k * t.step <= range + 10; k += 2) {
        const g = PATH[k];
        const eta = ((k * t.step) / Math.max(v, 8)) * 60;
        for (let dt = -14; dt <= 14; dt += 14) {
          if (!ballAt(ball, ctx.time + eta + dt, BALLP)) continue;
          if (Math.abs(BALLP.y - ball.radius - t.py[g]) > 2.5) continue;
          const dx = BALLP.x - t.px[g];
          const dz = BALLP.z - t.pz[g];
          if (Math.abs(dx * t.tx[g] + dz * t.tz[g]) > ball.radius + KART_HALF + 2) continue;
          const ll = dx * rightX(t, g) + dz * rightZ(t, g);
          const spread = ball.radius + KART_HALF + 1.4;
          block(ll - spread, ll + spread, eta < 80 ? 1 : 0.6);
          ballNear = true;
        }
      }
    }
    // Flipperhalle: Wer nicht die Rampe hinauf will, bleibt aus dem Schlagfeld (an der Gabelung liegt es neben der
    // Hauptstrecke – dort zählt, wessen Mitte näher ist).
    for (const f of t.flippers) {
      const kf = t.branchOf[f.first];
      if (kf < 0 || (b.route >> kf) & 1) continue;
      for (let k = 0; k < PATH.length && k * t.step <= range + 8; k++) {
        const g = PATH[k];
        const tw = t.twin[g];
        if (tw < f.first || tw >= f.first + f.count) continue;
        const off = (t.px[tw] - t.px[g]) * rightX(t, g) + (t.pz[tw] - t.pz[g]) * rightZ(t, g);
        if (off < 0) block(-99, off / 2 + KART_HALF + 1.2, 1);
        else block(off / 2 - KART_HALF - 1.2, 99, 1);
        break;
      }
    }
    let bubbleAt = 60;
    // Fluss: die Bahn, auf die ich will (NaN = keine Vorliebe)
    let riverWant = Number.NaN;
    for (const p of t.pulses) {
      let d = -1;
      for (let k = 1; k < PATH.length && k * t.step <= range; k++) {
        if (PATH[k] === p.seg) {
          d = k * t.step;
          break;
        }
      }
      if (d < 0) continue;
      // Ist die Stelle gefährlich, wenn ich dort ankomme (mit etwas Spielraum davor und danach)?
      const eta = (d / Math.max(v, 8)) * 60;
      const c0 = pulseCycle(p, ctx.time + eta - 14);
      const c1 = pulseCycle(p, ctx.time + eta + 14);
      if (p.kind === PULSE_AVALANCHE) {
        // Eine Lawine sperrt die ganze Bahn: wer bei der Ankunft hineingeriete, nimmt vorher Tempo heraus
        // (wer schon drinsteckt, fährt weiter).
        const inSnow = d < p.radius;
        const c = pulseCycle(p, ctx.time + ((d - p.radius) / Math.max(v, 8)) * 60);
        const out = pulseCycle(p, ctx.time + ((d + p.radius) / Math.max(v, 8)) * 60);
        if (!inSnow && (c < p.on + 6 || out < p.on || out < c)) {
          jam = true;
          // So schnell, dass es vor dem Schnee noch zum Stehen reicht (gerechnet mit dem schwachen Bremsen auf Eis).
          haltSpeed = Math.min(haltSpeed, Math.sqrt(Math.max(0, 4.4 * (d - p.radius - 2.5))));
        }
        continue;
      }
      if (p.kind === PULSE_BUBBLE) {
        // Ein Blasenschlot ist kein Hindernis, sondern ein Sprungbrett: wer aufpasst, hält auf den nächsten zu,
        // der bei der Ankunft sicher bläst (darüber hängt ein Schubring).
        if (b.level >= AI_MEDIUM && d < bubbleAt && c0 < p.on && c1 < p.on && c1 > c0) {
          bubbleAt = d;
          lat = p.lat;
        }
        continue;
      }
      // Ein Blitzableiter ist keine Gefahr (sein Ladefeld schiebt an) – und der Mast steht neben der Bahn.
      if (p.kind === PULSE_ROD) continue;
      if (c0 < p.on || c1 < p.on || c1 < c0) block(p.lat - p.radius - KART_HALF - 0.5, p.lat + p.radius + KART_HALF + 0.5, 1);
    }
    // Fluss: Wasser ist gesperrt – je Bahn dort, wo in der nächsten guten Sekunde kein Floß unter mir läge.
    // (Mein Floß nimmt mich mit; die Flöße der anderen Bahnen treiben mit ihrem eigenen Tempo.)
    for (const r of t.rivers) {
      // Meter ab Flussanfang (negativ: so weit ist es noch bis dorthin)
      let a0 = Number.NaN;
      if (s.seg >= r.first && s.seg < r.first + r.count) a0 = (s.seg - r.first) * t.step;
      else {
        for (let k = 1; k < PATH.length && k * t.step <= 40; k++) {
          if (PATH[k] === r.first) {
            a0 = -k * t.step;
            break;
          }
        }
      }
      if (a0 !== a0) continue;
      const mine = a0 >= 0 ? raftLane(t, s.seg, 0, here, ctx.time) : null;
      const carry = mine ? mine.speed : 0;
      // Wer aufpasst, nimmt die schnellste Strömung, die in der nächsten guten Sekunde ein Floß unter sich hat
      // (bei gleichem Tempo die nähere Bahn).
      let fast: (typeof r.lanes)[number] | null = null;
      for (const l of r.lanes) {
        if (l.gap <= 0) {
          if (b.level >= AI_MEDIUM && a0 >= -12 && (!fast || l.speed > fast.speed)) fast = l;
          continue;
        }
        let soon = Infinity;
        for (let e = 6; e <= 84; e += 6) {
          // Solange ich noch nicht auf dem Fluss bin, komme ich nur mit meinem eigenen Tempo voran.
          const a = a0 + ((Math.max(v, 8) + (a0 >= 0 ? carry : 0)) * e) / 60;
          if (a < 0 || a > r.count * t.step) continue;
          if (!raftAt(l, a, ctx.time + e)) {
            soon = e;
            break;
          }
        }
        // Gesperrt ist eine Bahn erst, wenn die Lücke nahe ist (0,7 s: so lange dauert der Wechsel zur Mitte);
        // wer aufpasst, fährt auf eine schnelle Bahn, die noch eine gute Sekunde trägt.
        if (soon <= 42) block(l.lat0 - 0.3, l.lat1 + 0.3, 1);
        else if (b.level >= AI_MEDIUM && a0 >= -12 && (soon > 66 || l === mine)) {
          // (Wer schon auf einem schnellen Floß fährt, bleibt, bis die Sperre kommt.)
          const mid = (l.lat0 + l.lat1) / 2;
          if (!fast || l.speed > fast.speed || (l.speed === fast.speed && Math.abs(mid - here) < Math.abs((fast.lat0 + fast.lat1) / 2 - here))) fast = l;
        }
      }
      if (fast) riverWant = (fast.lat0 + fast.lat1) / 2;
    }
    // Bruchstellen: was bei meiner Ankunft weggebrochen ist (oder gerade bricht), ist gesperrt.
    // (Liegen mehrere hintereinander – die Deckenplatten der Magnettrommel –, sperrt nur die nächste offene hart; die
    // weiteren sind nur zu meiden. Sonst wären links und rechts zugleich gesperrt, und die KI bliebe in der Mitte, die zu
    // beiden Platten gehört.)
    let holeNear = Infinity;
    for (let pass = 0; pass < 2; pass++) {
      for (const h of t.holes) {
        let d = -1;
        for (let k = 0; k < PATH.length && k * t.step <= range + 12; k++) {
          if (PATH[k] >= h.first && PATH[k] < h.first + h.count) {
            d = k * t.step;
            break;
          }
        }
        if (d < 0) continue;
        const eta = (d / Math.max(v, 8)) * 60;
        if (!planActive(h.plan, ctx.time + eta + 45) && !planActive(h.plan, ctx.time + eta)) continue;
        if (pass === 0) holeNear = Math.min(holeNear, d);
        else block(h.lat0 - KART_HALF - 0.7, h.lat1 + KART_HALF + 0.7, d <= holeNear + 6 ? 1 : 0.6);
      }
    }
    // Kippbrett: Löcher in der Platte sind gesperrt – das nächste hart, die weiteren nur ungern (Lochslalom).
    if (t.boards.length > 0 && t.boardHoleIdx.length > 0) {
      let first = Infinity;
      let seen = 0;
      for (let k = 0; k < PATH.length && k * t.step <= range + 12 && seen < 6; k++) {
        const g = PATH[k];
        for (let i = t.boardHoleAt[g]; i < t.boardHoleAt[g + 1]; i++) {
          const id = t.boardHoleIdx[i];
          let dup = false;
          for (let q = 0; q < seen; q++) if (HOLE_SEEN[q] === id) dup = true;
          if (dup) continue;
          if (!holeAcross(t, g, id, HOLE_SPAN)) continue;
          HOLE_SEEN[seen++] = id;
          const d = k * t.step;
          first = Math.min(first, d);
          block(HOLE_SPAN.lo - KART_HALF - 0.6, HOLE_SPAN.hi + KART_HALF + 0.6, d <= first + 7 ? 1 : 0.5);
          if (seen >= 6) break;
        }
      }
    }
    // Kippbrett: Stahlkugeln – wo sind sie, wenn ich dort ankomme (etwas davor und danach)? Daran vorbei.
    for (const ball of t.balls) {
      const reach = range + ball.r + 30;
      if (Math.abs(s.x - (ball.ax + ball.bx) / 2) > reach + ball.len / 2 || Math.abs(s.z - (ball.az + ball.bz) / 2) > reach + ball.len / 2) continue;
      for (let k = 1; k < PATH.length && k * t.step <= range; k += 2) {
        const g = PATH[k];
        if (t.boardOf[g] !== ball.board) continue;
        const eta = ((k * t.step) / Math.max(v, 8)) * 60;
        let lo = Infinity;
        let hi = -Infinity;
        for (let dt = -18; dt <= 18; dt += 18) {
          ballPose(t, ball, ctx.time + eta + dt, BALL);
          if (Math.abs(BALL.y - ball.r - s.y) > 3) continue;
          const dx = BALL.x - t.px[g];
          const dz = BALL.z - t.pz[g];
          if (Math.abs(dx * t.tx[g] + dz * t.tz[g]) > ball.r + KART_HALF + 1.4) continue;
          const bl = dx * rightX(t, g) + dz * rightZ(t, g);
          lo = Math.min(lo, bl);
          hi = Math.max(hi, bl);
        }
        if (lo > hi) continue;
        if (eta < 70) close = true;
        block(lo - ball.r - KART_HALF - 0.8, hi + ball.r + KART_HALF + 0.8, eta < 110 ? 1 : 0.6);
        break;
      }
    }
    // Portale: Was mich bei der Ankunft zurückwürfe, ist gesperrt. Was vorwärts führt, ist ein Ziel – für den,
    // der es wagt (je Anfahrt einmal entschieden). Kurz vor und nach einem Wechsel gilt ein Rahmen als unsicher.
    let portalWant = Number.NaN;
    let portalNear = false;
    for (const p of t.portals) {
      let d = -1;
      for (let k = 0; k < PATH.length && k * t.step <= range + 12; k++) {
        if (PATH[k] === p.seg) {
          d = k * t.step;
          break;
        }
      }
      if (d < 0) continue;
      portalNear = true;
      const eta = (d / Math.max(v, 8)) * 60;
      const early = portalOpen(p, ctx.time + eta - 25);
      const now = portalOpen(p, ctx.time + eta);
      const late = portalOpen(p, ctx.time + eta + 25);
      if (p.kind === 1) {
        if (early || now || late) block(p.lat0 - KART_HALF - 0.6, p.lat1 + KART_HALF + 0.6, 1);
      } else if (early && now && late) {
        if (b.portalSeg !== p.seg) {
          b.portalSeg = p.seg;
          b.portalTake = random(b) < PORTAL_DARE[b.level];
        }
        if (b.portalTake) portalWant = (p.lat0 + p.lat1) / 2;
      }
    }
    if (!portalNear) b.portalSeg = -1;
    // Größenringe: je Anfahrt einmal entschieden – hindurch (der Ring ist das Ziel) oder daran vorbei (gesperrt).
    // Wer schon eine Größe trägt, die er für die nächste Abkürzung braucht, meidet jeden weiteren Ring.
    let sizerWant = Number.NaN;
    let sizerNear = false;
    for (const z of t.sizers) {
      let d = -1;
      for (let k = 0; k < PATH.length && k * t.step <= range + 12; k++) {
        if (PATH[k] === z.seg) {
          d = k * t.step;
          break;
        }
      }
      if (d < 0) continue;
      sizerNear = true;
      if (b.sizerSeg !== z.seg) {
        b.sizerSeg = z.seg;
        // (Ein Rest der alten Größe, der bis zum Ring abläuft oder gerade ausklingt, zählt nicht – und wer noch in
        // der Größen-Abkürzung steckt, behält seine Größe nach dem Ausgang nur noch die Ankündigungszeit.)
        let have = Math.abs(s.size);
        const kb = t.branchOf[s.seg];
        if (kb >= 0 && t.branchOnly[kb] !== 0) have = Math.min(have, SIZE_WARN);
        const left = have - (d / Math.max(v, 8)) * 60;
        b.sizerTake = (left <= 0 || have <= SIZE_WARN) && random(b) < SIZE_DARE[b.level];
      }
      if (b.sizerTake) sizerWant = (z.lat0 + z.lat1) / 2;
      else block(z.lat0 - KART_HALF - 0.4, z.lat1 + KART_HALF + 0.4, 1);
    }
    if (!sizerNear) b.sizerSeg = -1;
    // Tor voraus und noch zu: vom Gas, bis es offen ist.
    for (const g of t.gates) {
      // (Ein Größentor geht nicht von selbst auf: Davor wird umgeplant, nicht gewartet.)
      if (g.only !== 0) continue;
      // (Wer schon auf dem gesperrten Stück ist, kommt hinaus. Wer noch auf der Hauptstrecke daneben fährt – an der
      // Mündung liegen beide ineinander –, für den beginnt das Tor schon dort, wo sein Weg das gesperrte Stück erreicht.)
      // (Liegt es aber noch in der Mündung neben der Hauptstrecke, steht man davor: Dort hält das Tor jeden zurück.)
      // (Nur wer diesen Weg nehmen will und weiß, dass das Tor bald wieder aufgeht – sonst plant er um, siehe oben.)
      if (s.seg >= g.first && s.seg < g.first + g.count) {
        const k = t.branchOf[g.first];
        if (t.twin[s.seg] >= 0 && k >= 0 && (b.route >> k) & 1 && planActive(g.plan, ctx.time) && planUntil(g.plan, ctx.time) < 20 * 60) {
          jam = true;
          gateWait = true;
          haltSpeed = 0;
        }
        continue;
      }
      for (let k = 0; k < PATH.length && k * t.step <= range; k++) {
        if (PATH[k] < g.first || PATH[k] >= g.first + g.count) continue;
        if (PATH[k] !== g.first && k > 0 && t.twin[PATH[k]] < 0) break;
        if (planActive(g.plan, ctx.time + ((k * t.step) / Math.max(v, 8)) * 60)) {
          jam = true;
          haltSpeed = Math.min(haltSpeed, Math.sqrt(Math.max(0, 20 * (k * t.step - 6))));
          if (k * t.step < 14) gateWait = true;
        }
        break;
      }
    }
    AI_TRACE.here = here;
    AI_TRACE.want = lat;
    AI_TRACE.blocks = '';
    for (let k = 0; k < blocks; k++) AI_TRACE.blocks += `[${BLOCK_LO[k].toFixed(1)},${BLOCK_HI[k].toFixed(1)} w${BLOCK_W[k].toFixed(1)}]`;
    // Förderbänder: auf das schnellste Band zuhalten, rückwärts laufende meiden.
    for (const belt of t.belts) {
      if (target < belt.first || target >= belt.first + belt.count) continue;
      if (belt.along > 1) lat = Math.max(belt.lat0 + 0.9, Math.min(belt.lat1 - 0.9, lat));
      else if (belt.along < -1) block(belt.lat0 - 0.4, belt.lat1 + 0.4, 0.5);
    }
    // Flut: wo das Wasser bei meiner Ankunft tiefer als eine Handbreit steht, lieber nicht fahren.
    if (t.tide && t.tidal[target]) {
      const level = tideLevel(t.tide, ctx.time + (look / Math.max(v, 8)) * 60) + 0.05;
      const tilt = t.bank[target];
      const dry = t.py[target] + 0.12;
      if (Math.abs(tilt) > 0.012) {
        // Die Wasserlinie quer zur Fahrbahn: auf der tiefen Seite steht es, auf der hohen ist es trocken.
        // Steht es auf der Wunschlinie mehr als knöcheltief, wird ausgewichen – sonst nur, wenn es wenig kostet.
        const line = (level - dry) / tilt;
        const weight = level - (t.py[target] + lat * tilt) > 0.15 ? 1 : 0.5;
        if (tilt > 0) block(-99, line + 0.9, weight);
        else block(line - 0.9, 99, weight);
        shallow = tilt > 0 ? 1 : -1;
      }
    }
    if (blocks > 0) {
      const free = freeLat(lat, here, room);
      // Alles dicht? Im Verkehr heißt das bremsen; steht nur überall Wasser, dann dort durch, wo es am flachsten ist.
      if (!Number.isNaN(free)) lat = free;
      else if (traffic || ballNear) jam = true;
      else if (shallow !== 0) lat = shallow * room;
    }
    // Fluss: Ausweichen hält sonst möglichst die Spur – die schnelle Bahn aber ist ein Ziel, kein Hindernis.
    // (Der Weg dorthin führt über die Kette in der Mitte, die immer trägt.)
    if (riverWant === riverWant) {
      let open = true;
      for (let k = 0; k < blocks; k++) if (BLOCK_W[k] >= 1 && riverWant > BLOCK_LO[k] && riverWant < BLOCK_HI[k]) open = false;
      // (Auf dem Fluss gibt es keine Bande, vor der man Abstand hielte: die Bahnmitte liegt gut zwei Meter vom Wasser.)
      if (open) lat = riverWant;
    }
    // Größenring: mitten hindurch.
    if (sizerWant === sizerWant) lat = sizerWant;
    // Zug: aufs Gleis hinter den Rampenwagen bzw. oben in der Wagenmitte bleiben.
    if (!trainNear) b.trainId = -1;
    if (trainWant === trainWant) lat = trainWant;
    // Portal: ebenfalls ein Ziel – außer, ein gesperrter Streifen liegt darauf.
    if (portalWant === portalWant) {
      let open = true;
      for (let k = 0; k < blocks; k++) if (BLOCK_W[k] >= 1 && portalWant > BLOCK_LO[k] && portalWant < BLOCK_HI[k]) open = false;
      if (open) lat = portalWant;
    }
  }
  // Trampolin voraus, das die Route verlangt: genau auf seine Mitte zu.
  const aimAt = trampSteer >= 0 ? trampSteer : target;
  if (trampLat === trampLat) lat = trampLat;
  AI_TRACE.lat = lat;
  AI_TRACE.jam = jam;
  const txp = t.px[aimAt] + rightX(t, aimAt) * lat;
  const tzp = t.pz[aimAt] + rightZ(t, aimAt) * lat;
  let err = trampFromX === trampFromX ? wrapAngle(Math.atan2(txp - trampFromX, tzp - trampFromZ) - s.heading) : wrapAngle(Math.atan2(txp - s.x, tzp - s.z) - s.heading);
  // In der Böe schräg gegen den Wind stellen, so dass die Fahrt unterm Strich geradeaus geht.
  if (t.winds.length > 0) {
    projectOnTrack(t, s.x, s.z, s.seg);
    const blow = windPush(t, proj.seg, proj.along, proj.lat, ctx.time);
    if (blow !== 0) err += Math.atan2(blow * (air ? 1.4 : 1), Math.max(v, 10)) * (b.level >= AI_MEDIUM ? 1 : 0.7);
  }
  // Orkan (Spezialrunde): ebenso gegen die Böe – sie weht überall.
  if (ctx.mod === MOD_STORM) {
    const blow = stormPush(ctx.time);
    if (blow !== 0) err += Math.atan2(blow * (air ? STORM_AIR : 1), Math.max(v, 10)) * (b.level >= AI_MEDIUM ? 1 : 0.7);
  }
  // Kippbrett: ebenso gegen den Hangabtrieb.
  if (t.boards.length > 0 && !air && t.boardOf[s.seg] >= 0) {
    const pull = boardPull(t, s.seg, ctx.time);
    if (pull !== 0) err += Math.atan2(pull, Math.max(v, 10)) * (b.level >= AI_MEDIUM ? 1 : 0.85);
  }
  // Rechts lenken verkleinert die Blickrichtung → Vorzeichen umdrehen. (Auf dem Schwebeband an der Wand dreht das Band
  // selbst mit – den Teil muss die Lenkung nicht mehr leisten.)
  let wantYaw = -err * 4.2;
  if ((t.edge[s.seg] & EDGE_TWIST) !== 0) {
    projectOnTrack(t, s.x, s.z, s.seg);
    wantYaw -= twistYaw(t, proj.seg, proj.along, proj.lat, s.vx, s.vz);
  }

  // --- Festgefahren? Kurz zurücksetzen. ---
  if (b.reverse > 0) {
    b.reverse--;
    return { steer: Math.round(Math.max(-1, Math.min(1, err * 2)) * 127), buttons: BTN_BRAKE };
  }
  if (v < 1.5 && s.spin === 0 && s.rocket === 0 && !air && !gateWait) {
    if (++b.stuck > 80) {
      b.stuck = 0;
      b.reverse = 45;
    }
  } else b.stuck = 0;

  // --- Tempo: so schnell, wie die engste Stelle voraus es zulässt ---
  const brakeDist = (v * v) / 70 + 8;
  const tight = maxCurvatureAhead(brakeDist);
  // (Im hohen Gras der Almwiese wird nicht gedriftet: der Untergrund bremst das Kart dabei bis zum Stehen.)
  const slowGround = (SURFACES[t.surf[s.seg < t.total ? s.seg : 0]]?.speed ?? 1) < 0.8;
  // (Der Profi auch nicht auf der Seifenbahn des Seifenwerks: Mit seinem Tempo schöbe ihn der Mini-Turbo am Ende in der
  // nächsten Gegenkurve an die Bande – bremsen kann er dort kaum.)
  const soap = pro && (SURFACES[t.surf[aheadSeg(0)]]?.id === 'soap' || SURFACES[t.surf[aheadSeg(30)]]?.id === 'soap');
  const mayDrift = !openAhead && !gapAhead && !close && !slowGround && !soap;
  // Wer driftet, kommt enger herum als mit normaler Lenkung und darf schneller hinein.
  const cornering = tight > b.driftFrom && mayDrift ? A_LAT * DRIFT_TIGHT * 0.86 : A_LAT * (openAhead ? 0.8 : CORNER_SAFE[b.level]);
  const limit = pro
    ? brakingLimit(v, b.driftFrom, mayDrift, openAhead, A_LAT)
    : tight > 1e-4
      ? Math.sqrt(cornering / tight)
      : 99;
  let buttons = 0;
  // Vor einem Sprung zählt nur Anlauf.
  if (gapAhead || v < limit + 0.5) buttons |= BTN_GAS;
  else if (v > limit + (pro ? PRO.brakeOver : 5)) buttons |= BTN_BRAKE;
  // Vor einer Trampolin-Kette: das geplante Anlauftempo (nie schneller, als die Kurven erlauben).
  if (trampV > 0) {
    const want = Math.min(trampV, limit + 0.5);
    buttons &= ~(BTN_GAS | BTN_BRAKE);
    if (v < want - 0.1) buttons |= BTN_GAS;
    else if (v > want + 1.2) buttons |= BTN_BRAKE;
  }
  // Vor der Zirkuskanone: auf den Volltreffer warten (siehe oben).
  if (cannonV > 0 && v > cannonV + 0.3) buttons = (buttons & ~BTN_GAS) | (v > cannonV + 3 ? BTN_BRAKE : 0);
  // Kein Durchkommen im Verkehr: bremsen, bis sich eine Lücke auftut. (Vor einer Lücke nicht – dort braucht es Anlauf –,
  // außer ein Tor direkt voraus ist zu: Dann hilft kein Anlauf, sondern nur Warten. Sonst fuhr die KI etwa in die
  // Mündung zum Windschacht des Orgelwerks, während das Registertor schloss, und prallte an den Keil.)
  if (jam && !gapAhead) buttons = (buttons & ~BTN_GAS) | (v > haltSpeed ? BTN_BRAKE : 0);
  else if (jam && gateWait) buttons = (buttons & ~BTN_GAS) | (vf > haltSpeed ? BTN_BRAKE : 0);
  // Autopilot hinter einem Kart, an dem kein Platz zum Vorbeifahren ist: dessen Tempo halten.
  if (v > follow + 0.5 && !gapAhead) buttons = (buttons & ~BTN_GAS) | (v > follow + 3 ? BTN_BRAKE : 0);
  // Flipperarm voraus (Flipperhalle): mit dem Wunschtempo ins Schlagfeld, vor der Kante dahinter anhalten. Das geht vor
  // dem Anlauf vor der Lücke – über die trägt nur der Schlag.
  if (flipV >= 0) {
    if (flipStop) buttons = (buttons & ~BTN_GAS) | (v > 0.4 ? BTN_BRAKE : 0);
    else if (v > flipV + 1.5) buttons = (buttons & ~BTN_GAS) | BTN_BRAKE;
    else if (v > flipV - 0.3) buttons &= ~BTN_GAS;
  }

  // --- Lenken und Driften ---
  const here0 = SURFACES[t.surf[s.seg]] ?? SURFACES[0];
  const yawMax = v < 0.3 ? 0 : Math.min(v / R_MIN, (A_LAT * (here0.turn ?? here0.grip)) / v);
  let steer: number;
  if (flying) {
    // Im Gleitflug lenkt es sich weich, aber wirksam.
    steer = Math.max(-1, Math.min(1, -err * 2.6));
  } else if (air) {
    // In der Luft nur sanft ausrichten (über einer Trampolin-Kette entschlossen: beim Federn zählt die Nase).
    const most = trampSteer >= 0 ? 1 : 0.5;
    steer = Math.max(-most, Math.min(most, -err * (trampFromX === trampFromX ? 8 : 2)));
  } else if (s.driftDir !== 0) {
    b.drifting++;
    const stillTurning = near * s.driftDir > 1 / 55;
    // Mindestens bis Stufe 1 halten, sofern die Kurve nicht schon vorbei ist.
    if (mayDrift && (stillTurning || (b.drifting < 40 && near * s.driftDir > 1 / 120))) buttons |= BTN_DRIFT;
    // Profi: Steht die nächste Stufe kurz bevor und biegt die Bahn noch etwas, wird sie noch mitgenommen.
    if (pro && mayDrift && !stillTurning) {
      const stage = turboStage(s.driftCharge, s.char);
      const next = stage < 3 ? TURBO_AT[stage] * (CHARACTERS[s.char] ?? CHARACTERS[0]).charge : Infinity;
      if (next - s.driftCharge <= PRO.stretch && near * s.driftDir > 1 / PRO.stretchR) buttons |= BTN_DRIFT;
    }
    const k = yawMax > 0 ? (wantYaw * s.driftDir) / yawMax : 0;
    // Ein Drift dreht immer weiter nach innen. Will die Ziellinie weiter hinaus, als selbst der weiteste Driftbogen
    // erlaubt, und ist der Innenrand schon nah, hilft nur loslassen – sonst zieht es das Kart in den Seitenstreifen
    // (so geschehen in der Steilkurve hinter der Werkshof-Brücke; Ursache gefunden in Codex' Bericht C-006).
    const inner = ((s.x - t.px[s.seg]) * rightX(t, s.seg) + (s.z - t.pz[s.seg]) * rightZ(t, s.seg)) * s.driftDir;
    // (Auf schmaler Bahn – Bobbahn, Steg – ist der Spielraum kleiner: dort erst dichter am Rand.)
    if (k < DRIFT_WIDE && inner > t.rh[s.seg] - DRIFT_INNER_MARGIN * Math.min(1, (t.rh[s.seg] - 3) / 3.5)) buttons &= ~BTN_DRIFT;
    // Und rutscht der Drift nach außen bis kurz vor die Bande, ebenfalls loslassen: Mit Griff kommt man noch herum.
    if (-inner > t.rh[s.seg] - 1.4) buttons &= ~BTN_DRIFT;
    // Hinter einem Fahrzeug eingeklemmt: Drift halten – loslassen würde den Mini-Turbo zünden.
    if (jam) buttons |= BTN_DRIFT;
    const into = ((k - DRIFT_WIDE) / (DRIFT_TIGHT - DRIFT_WIDE)) * 2 - 1;
    steer = Math.max(-1, Math.min(1, into)) * s.driftDir;
  } else {
    b.drifting = 0;
    steer = yawMax > 0 ? Math.max(-1, Math.min(1, wantYaw / yawMax)) : 0;
    const dir = near > 0 ? 1 : -1;
    const turnAhead = Math.abs(curvatureAhead(0, 30)) * 30;
    if (
      mayDrift &&
      Math.abs(near) > b.driftFrom &&
      turnAhead > (pro ? PRO.turn : 0.55) &&
      vf > 14 &&
      Math.sign(steer) === dir &&
      Math.abs(err) < 0.6
    ) {
      buttons |= BTN_DRIFT;
      steer = dir * Math.max(0.3, Math.abs(steer));
    }
  }
  // --- Autopilot: Drift auf breiter Gerade für einen Mini-Turbo ---
  // Kurz gegenlenken, dann weit driften, bis Stufe 1 geladen ist, loslassen – danach führt die Linie zurück. Bringt auf
  // gerader, breiter Bahn rund 6 m (siehe tests/unit/autopilot.test.ts); nur wo nichts im Weg ist.
  if (b.auto && !air && !flying) {
    projectOnTrack(t, s.x, s.z, s.seg);
    const here = proj.lat;
    if (b.sd === 0 && s.driftDir === 0 && straightForDrift(s, vf, here, others) && mayDrift && !jam) {
      b.sd = 1;
      b.sdK = 0;
      b.sdDir = here > 0 ? -1 : 1;
    }
    if (b.sd > 0) {
      const lost = !mayDrift || jam || s.spin > 0 || Math.abs(here) > t.rh[s.seg] - 1.4 || (b.sd === 2 && b.sdK > 1 && s.driftDir !== b.sdDir);
      if (lost) b.sd = 0;
      else if (b.sd === 1) {
        steer = -b.sdDir;
        buttons &= ~BTN_DRIFT;
        if (++b.sdK >= AUTO_DRIFT.pre) {
          b.sd = 2;
          b.sdK = 0;
          steer = b.sdDir;
          buttons |= BTN_DRIFT;
        }
      } else if (turboStage(s.driftCharge, s.char) >= 1) {
        b.sd = 0;
        buttons &= ~BTN_DRIFT;
        steer = 0;
      } else {
        b.sdK++;
        buttons |= BTN_DRIFT;
        // (Im ersten Schritt einlenken, damit der Drift beginnt; dann weit: gegen die Driftrichtung lenken.)
        steer = s.driftDir === 0 ? b.sdDir : -b.sdDir;
      }
    }
  }
  // In einer Rauchwolke sieht auch die KI schlecht: sie eiert.
  if (ctx.smoke && !air) steer = Math.max(-1, Math.min(1, steer + Math.sin(ctx.tick * 0.23 + b.line) * 0.45));
  // Kleber auf der Scheibe: Sie sieht nur durch Lücken und fährt unsicherer – sie schlingert etwas (langsamer wird sie davon nicht).
  else if (s.glue > 0 && !air) steer = Math.max(-1, Math.min(1, steer + (Math.sin(ctx.tick * 0.17 + b.line * 2) + 0.6 * Math.sin(ctx.tick * 0.41 + 1)) * 0.22));

  // --- Items ---
  let press = false;
  if (s.item === ITEM_NONE) {
    b.holding = 0;
  } else {
    if (b.holding++ === 0) b.patience = Math.round((150 + Math.floor(random(b) * 330)) * PATIENCE_FACTOR[b.level]);
    const aligned = Math.abs(err) < 0.2;
    const straight = maxCurvatureAhead(45) < 1 / 70;
    // Der Profi hält in Führung ein Abwehr-Item als Schutz nach hinten, statt es aus Ungeduld loszuwerden.
    const shield = pro && ctx.place === 1;
    const late = b.holding > b.patience;
    projectOnTrack(t, s.x, s.z, s.seg);
    const myLat = proj.lat;
    let ahead = Infinity;
    let behind = Infinity;
    let inLine = false;
    for (const o of others) {
      const d = segDelta(t, s.seg, o.seg) * t.step;
      if (d > 0) ahead = Math.min(ahead, d);
      else behind = Math.min(behind, -d);
      if (d > 4 && d < 34 && Math.abs(o.y - s.y) < 2) {
        projectOnTrack(t, o.x, o.z, o.seg);
        if (Math.abs(proj.lat - myLat) < 3.5) inLine = true;
      }
    }
    switch (s.item) {
      case ITEM_BOOST:
        // Auf geraden Stücken zünden, nicht vor einer Kurve.
        press = s.boost === 0 && v > 12 && straight && b.holding > 30 && !openAhead;
        break;
      case ITEM_TIRE:
        // (Der Profi wirft ihn nur mit Ziel – oder nach doppelter Wartezeit.)
        press = (aligned && inLine) || (late && aligned && (!pro || b.holding > 2 * b.patience));
        break;
      case ITEM_OIL:
      case ITEM_SMOKE:
        press = (behind > 2 && behind < 16) || (late && !shield);
        break;
      case ITEM_TOP:
        press = b.holding > 40 && ((ahead > 6 && ahead < 110) || late);
        break;
      case ITEM_GUARD:
        // Der Profi in Führung schaltet ihn erst ein, wenn jemand nah dahinter ist (der könnte schießen).
        press = b.holding > 50 && (!shield || behind < 35);
        break;
      case ITEM_EMP:
        press = b.holding > 50 && (ctx.place > 1 || late);
        break;
      case ITEM_WING:
        // Am liebsten vor einer Lücke; sonst auf gerader Strecke mit Bande (dort trägt er ohne Risiko).
        press = !air && b.holding > 40 && (((edgesAhead(60) & EDGE_GAP) !== 0 && v > 15) || (straight && (edgesAhead(70) & (EDGE_OPEN_L | EDGE_OPEN_R)) === 0));
        break;
      case ITEM_ROCKET:
        // Trifft alle anderen, egal wo – kein Grund zu warten.
        press = b.holding > 40;
        break;
      case ITEM_DRILL:
        // Nie als Führender (dann träfe er nur den Zweiten – lieber aufheben, bis man überholt wird). Sonst bald – außer der
        // Führende ist gerade geschützt (Stoßfänger, Get Gold): dann warten, bis es vorbei ist oder die Geduld reißt.
        press = ctx.place > 1 && s.plant === 0 && b.holding > 45 && (!ctx.leaderSafe || late);
        break;
      case ITEM_GOLD: {
        // Hinten sofort; sonst, wenn ein Gegner nah ist (umfahren), vor einer Kurve mit Bande (über den Rand abkürzen) oder
        // wenn das Warten zu lang wird. Nicht mit einer Größe aus dem Ring (die bräuchte sie für die Abkürzung) und nicht
        // in einer Größen-Abkürzung (dort ginge es ohnehin nicht).
        const kb = s.seg < t.total ? t.branchOf[s.seg] : -1;
        const back = ctx.place > 1 && ctx.place * 2 > others.length + 1;
        const bend = maxCurvatureAhead(70) > 1 / 45 && (edgesAhead(70) & (EDGE_OPEN_L | EDGE_OPEN_R | EDGE_GAP)) === 0;
        press =
          s.gold === 0 &&
          s.size === 0 &&
          !(kb >= 0 && t.branchOnly[kb] !== 0) &&
          b.holding > 30 &&
          (back || inLine || (ahead > 2 && ahead < 22) || bend || late);
        break;
      }
      case ITEM_KITE:
        // Der Drache lenkt selbst – sofort nutzen.
        press = b.holding > 25 && !air;
        break;
      case ITEM_ROBOT: {
        // Ein kleiner Schub: wo der Satz sicher landet (rollen und springen dauern zusammen gut 45 m) – der Satz zielt selbst
        // auf die Strecke, mäßige Kurven sind also kein Hindernis, enge Kehren schon; nicht vor einer Lücke, einer offenen
        // Kante oder auf den Schienen. Wer gerade schleudert, wartet.
        const rail = s.seg < t.total && (t.edge[s.seg] & EDGE_RAIL) !== 0;
        press =
          !air &&
          !rail &&
          s.robot === 0 &&
          b.holding > 40 &&
          v > 12 &&
          maxCurvatureAhead(50) < 1 / 35 &&
          (edgesAhead(80) & (EDGE_GAP | EDGE_OPEN_L | EDGE_OPEN_R | EDGE_RAIL)) === 0;
        break;
      }
      case ITEM_AUTO:
      case ITEM_SUPER:
        // Autopilot (und Super-Autopilot): gleich einschalten – er fährt besser als jede Stärke darunter (und der Profi verliert nichts).
        press = s.auto === 0 && b.holding > 20;
        break;
      case ITEM_GLUE:
        // Abwehr: abfeuern, sobald jemand dicht dahinter fährt (in Reichweite); wer zu lange wartet, schießt auf gut Glück.
        press = s.glueShot === 0 && b.holding > 30 && ((behind > 2 && behind < GLUE_RANGE - 5) || (late && !shield));
        break;
      case ITEM_HOOK:
        // Ausholen, sobald jemand in Reichweite vor einem fährt – mit etwas Luft nach beiden Seiten: Bis zum Wurf vergehen
        // zwei Sekunden, in denen der Abstand sich noch ändert. Wer zu lange niemanden vor sich hat, zieht sich eben an
        // der Fahrbahn ein Stück nach vorn.
        press = s.hook === 0 && b.holding > 30 && ((ahead > HOOK_MIN + 6 && ahead < HOOK_RANGE - 4) || late);
        break;
    }
  }
  // Auf der Schiene (Achterbahn-Rummel): Gas halten, nie bremsen oder driften – und, wer es kann, die Schiene wählen,
  // deren Schubmagnet bei der Ankunft gerade zieht.
  if (t.rails.length > 0 && (t.edge[s.seg] & EDGE_RAIL) !== 0 && !air) {
    const rail = railOf(t, s.seg);
    if (rail) {
      projectOnTrack(t, s.x, s.z, s.seg);
      const here = proj.lat;
      let want = rail.lanes[0];
      for (const l of rail.lanes) if (Math.abs(l - here) < Math.abs(want - here)) want = l;
      // Die nächste Magnetgruppe voraus (alle Magnete am selben Abschnitt), bis 80 m.
      let near = -1;
      let nearD = 80;
      for (const p of t.pulses) {
        if (p.kind !== PULSE_KICK) continue;
        const d = segDelta(t, s.seg, p.seg) * t.step;
        if (d > 3 && d < nearD) {
          nearD = d;
          near = p.seg;
        }
      }
      // Weiche voraus (oder schon zwischen den Zungen): Das Gleis auf der Seite der Abzweigung führt hinein, das andere
      // geradeaus – je nachdem, welchen Weg die KI gewählt hat. (Ist die Weiche auf geradeaus gestellt, bleibt man ohnehin.)
      for (let k = 0; k < t.branches.length && near < 0; k++) {
        const br = t.branches[k];
        if ((t.edge[br.from] & EDGE_RAIL) === 0) continue;
        const own = t.branchOf[s.seg];
        let ahead = false;
        if (own < 0) {
          const d = segDelta(t, s.seg, br.from);
          ahead = (d >= -2 && d <= 90) || (t.twin[s.seg] >= 0 && t.branchOf[t.twin[s.seg]] === k);
        } else if (own === k && t.twin[s.seg] >= 0 && s.seg < br.first + (br.count >> 1)) ahead = true;
        if (!ahead) continue;
        const into = ((b.route >> k) & 1) === 1;
        const lanes = rail.lanes;
        want = into === br.side > 0 ? lanes[lanes.length - 1] : lanes[0];
      }
      if (near >= 0) {
        if (b.kickSeg !== near) {
          b.kickSeg = near;
          b.kickTake = random(b) < KICK_DARE[b.level];
        }
        if (b.kickTake) {
          // Ankunft schätzen und an drei Zeitpunkten der Überfahrt prüfen, welcher Magnet zieht: Es gewinnt die Schiene
          // mit den meisten Treffern (bei Gleichstand die eigene – ein Wechsel kostet eine halbe Sekunde).
          const eta = (nearD / Math.max(9, v)) * 60;
          let bestHits = 0;
          for (const p of t.pulses) {
            if (p.kind !== PULSE_KICK || p.seg !== near) continue;
            let hits = 0;
            for (let k = -1; k <= 1; k++) if (pulseCycle(p, ctx.time + eta + k * 9) < p.on - 4) hits++;
            if (hits > bestHits || (hits === bestHits && hits > 0 && Math.abs(p.lat - here) < Math.abs(want - here))) {
              bestHits = hits;
              want = p.lat;
            }
          }
        }
      } else b.kickSeg = -1;
      steer = want - here > 0.7 ? 1 : want - here < -0.7 ? -1 : 0;
      buttons = (buttons & BTN_ITEM) | BTN_GAS;
      b.drifting = 0;
      b.stuck = 0;
    }
  }
  // Trampolin, Timing: ein kurzer, frischer Druck auf Drift (am Boden kaum gelenkt – sonst begänne ein Drift).
  if (trampPress) {
    buttons |= BTN_DRIFT;
    if (!air) steer = Math.max(-0.19, Math.min(0.19, steer));
  } else if (b.trampTry === 2) buttons &= ~BTN_DRIFT;
  // Die Taste braucht eine Flanke: nie zwei Schritte hintereinander drücken.
  if (press && !b.itemPressed) buttons |= BTN_ITEM;
  b.itemPressed = (buttons & BTN_ITEM) !== 0;

  return { steer: Math.round(steer * 127), buttons };
}

// Der Profi wird in Führung nicht langsamer (ein Mensch tut das auch nicht) und holt von hinten nur sanft auf.
/** Tempo-Faktor, den die sehr leichte KI vor einem Sprung mindestens bekommt. */
/**
 * Seifenblase (Seifenwerk): Wohin lenkt die KI ihre Blase? Wer aufpasst, hält auf den nächsten Pustering zu (der Profi und
 * der Autopilot auf jeden, die mittlere KI auf jeden zweiten, die leichte nicht); einer anderen Blase gleich daneben weicht
 * sie aus. Sonst bleibt sie in ihrer Spur.
 */
function blaseSteer(s: KartState, b: BotBrain, others: KartState[]): number {
  const t = TRACK;
  const bl = t.blasen[s.blaseK & BLASE_INDEX];
  if (!bl) return 0;
  projectOnTrack(t, s.x, s.z, s.seg);
  const lat = proj.lat;
  const m = blaseMeters(t, bl, proj.seg, proj.along);
  let want = lat;
  for (let i = 0; i < bl.rings.length; i++) {
    const r = bl.rings[i];
    if (r.m < m || (s.blaseK & (BLASE_RING_BIT << i)) !== 0) continue;
    const dare = b.auto || b.level >= AI_HARD || (b.level === AI_MEDIUM && i % 2 === 0);
    // Nur so weit hinüber, dass sie sicher im Ring ist (dann bleibt Zeit für den nächsten) – und nur, wenn er noch
    // erreichbar ist.
    const inner = BLASE_RING_HALF - 0.6;
    const aim = Math.max(r.lat - inner, Math.min(r.lat + inner, lat));
    if (dare && Math.abs(aim - lat) <= ((r.m - m) / bl.speed) * BLASE_STEER + 0.5) want = aim;
    break;
  }
  for (const o of others) {
    if (o.blase === 0 || (o.blaseK & BLASE_INDEX) !== (s.blaseK & BLASE_INDEX)) continue;
    const dx = o.x - s.x;
    const dz = o.z - s.z;
    if (dx * dx + dz * dz > 36) continue;
    const ol = dx * rightX(t, proj.seg) + dz * rightZ(t, proj.seg);
    if (Math.abs(ol) < 4.2) want = lat - Math.sign(ol || 1) * 2;
  }
  return Math.round(Math.max(-1, Math.min(1, (want - lat) * 0.9)) * 127);
}

export const RUN_UP = 0.9;

/**
 * Tempo-Faktor eines KI-Fahrers für diesen Schritt (nach botCmd). Die sehr leichte KI ist so gemütlich, dass sie
 * ohne Anlauf in die Lücke fiele (gemessen: Ladeluke im Sturmhafen, Schlucht am Eiszapfen-Pass) – vor einem
 * Sprung bekommt sie deshalb mindestens RUN_UP. Die anderen Stufen bleiben, wie sie sind.
 */
export function botSpeed(b: BotBrain, factor: number): number {
  // Vor und in einer Trampolin-Kette gilt der Tempo-Faktor, mit dem sie geplant ist (Anlauf und Schub hängen an ihm) – das
  // Gummiband darf die Vorschau nicht verderben.
  if (b.trampV > 0) return b.trampSf;
  return b.runUp && b.level === AI_VERY_EASY ? Math.max(factor, RUN_UP) : factor;
}

const BAND_AHEAD = [0.25, 0.2, 0.14, 0.07, 0];
const BAND_BEHIND = [0.02, 0.03, 0.06, 0.1, 0.05];

/**
 * Milder Tempo-Ausgleich: liegt ein KI-Fahrer weit vor den Menschen, wird er
 * etwas langsamer, liegt er weit zurück, etwas schneller. Der Faktor wirkt nur
 * auf die Höchstgeschwindigkeit und bleibt in engen Grenzen.
 * @param aheadMeters Vorsprung auf den besten Menschen (negativ = Rückstand)
 */
export function rubberBand(aheadMeters: number, level = AI_MEDIUM): number {
  const l = cleanAiLevel(level);
  const k = Math.max(-1, Math.min(1, aheadMeters / 80));
  return k > 0 ? 1 - k * BAND_AHEAD[l] : 1 - k * BAND_BEHIND[l];
}
