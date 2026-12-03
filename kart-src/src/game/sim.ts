// Fahrphysik eines Karts.
//
// stepKart ist eine reine Funktion aus (Zustand, Eingabe, Umgebung) → neuer
// Zustand mit festem Zeitschritt. Der Host und die Vorhersage auf den
// Mitspieler-Bildschirmen rufen exakt denselben Code auf – deshalb steckt
// alles, was das Kart allein betrifft, hier drin: Beschleunigen, Lenken,
// Drift mit Mini-Turbo, Untergrund, Bande, Höhen, Sprünge, Abstürze,
// Boost-Felder und das Auslösen von Items. Was mehrere Fahrzeuge betrifft
// (Rempler, Treffer, Kisten), entscheidet nur der Host (hostGame.ts).
//
// Die Strecke ist für die Physik eine Fläche mit Höhe: gelenkt und beschleunigt
// wird in der Ebene, die Höhe folgt dem Boden – außer das Kart hebt ab.
//
// Alle Zeiten im Zustand sind ganze Simulationsschritte ("Ticks", 60 pro
// Sekunde): das rechnet auf jedem Gerät identisch.

import {
  BELT_EDGE,
  BELT_RAMP,
  CRASH_SPEED,
  DRAFT_FULL,
  DRAFT_PULL_FROM,
  DRAFT_PULL_TICKS,
  FLAT_FACTOR,
  FLAT_TICKS,
  FLOOD_FROM,
  GLIDE_ACCEL,
  GLIDE_CEILING,
  GLIDE_DROP,
  GLIDE_EDGE,
  GLIDE_FALL,
  GLIDE_GRIP,
  GLIDE_RESPONSE,
  GLIDE_SPEED,
  GLIDE_YAW,
  PULSE_PRESS,
  PULSE_VENT,
  WATER_FROM,
  WAKE_HALF,
  WAKE_LENGTH,
  floodLevel,
  pulseCycle,
  tideLevel,
  vehicleAt,
  vehicleSpeed,
  waterFactor,
  BUBBLE_LIFT,
  DIVE_ACCEL,
  DIVE_COAST,
  DIVE_GRAVITY,
  DIVE_GRIP,
  DIVE_SINK,
  DIVE_SPEED,
  DIVE_STEER,
  PULSE_BUBBLE,
  AVALANCHE_DRAG,
  AVALANCHE_PUSH,
  PULSE_AVALANCHE,
  PULSE_ROD,
  LOWG_STEER,
  portalOpen,
  WIND_AIR,
  WIND_EDGE,
  WIND_ENDS,
  gustStrength,
  ROOF_EDGE,
  ROOF_OVERHANG,
  ROOF_STEP,
  roofTop,
  type Vehicle,
  BIG_ACCEL,
  BIG_GRIP,
  BIG_VMAX,
  SIZE_TICKS,
  SIZE_WARN,
  SMALL_ACCEL,
  SMALL_GRIP,
  SMALL_VMAX,
  KICK_HALF,
  KICK_SPEED,
  LIFT_BOOST,
  KICK_TICKS,
  PULSE_KICK,
  PULSE_BLAST,
  PULSE_FLAME,
  CRAWLER_HALF,
  CRAWLER_HALF_WIDTH,
  CRAWLER_SLAB,
  CRAWLER_LEG_U,
  CRAWLER_LEG_W,
  CRAWLER_LEG_HALF,
  CRAWLER_LEG_HALF_WIDTH,
  RAIL_BOOST,
  RAIL_BRAKE,
  RAIL_CATCH,
  RAIL_CHAIN,
  RAIL_DRAG,
  RAIL_G,
  RAIL_GAS,
  RAIL_ROLL,
  RAIL_SHIFT,
  RAIL_STEER,
  RAIL_TRIM,
  RAIL_VGAS,
  RAIL_VMAX,
  RAIL_VMIN,
  BAND_LINE_HALF,
  BAND_LINE_PULL,
  bandLineLat,
  metroFront,
  SPRING_HOP,
  SPRING_MEMORY,
  SHOT_MEMORY,
  NET_PULL,
  NET_PULL_MAX,
  cannonAim,
  cannonLift,
  SPRING_PERFECT,
  SPRING_WALL,
  TAP_HELD,
  TAP_SPENT,
  TAP_STATE,
  TAP_WINDOW,
  TRAMP_AIM_HOP,
  TRAMP_AIM_IN,
  TRAMP_AIM_LOOK,
  TRAMP_AIM_ROAD,
  TRAMP_AIM_ROAD_END,
  TRAMP_AIM_SIDE,
  TRAMP_AIM_STEP,
  TRAMP_BOOST,
  TRAMP_CREEP,
  TRAMP_PUSH,
  TRAMP_PUSH_TO,
  TRAMP_TURN,
  TRAMP_WALL_KICK,
  trampCap,
  trampOut,
  trampOwn,
  type Trampoline,
  PIPE_CENTER,
  PIPE_GRIP,
  PIPE_PUSH,
  PIPE_STEADY,
  PIPE_RISE,
  PIPE_SINK,
  pipeBlowing,
  FOAM_DRAG,
  PULSE_FOAM,
  turnAngle,
} from './mechanics';
import { BLASE_INDEX, BLASE_MARGIN, BLASE_RING_BIT, BLASE_RING_HALF, BLASE_RING_PUSH, BLASE_RISE, BLASE_STEER, blaseField, blaseHeight, blaseMeters, blaseRings } from './blasen';
import {
  BOUNCE_BACK,
  BOUNCE_UP,
  LAVA_EDGE,
  MOD_BOUNCY,
  MOD_GIANTS,
  MOD_LAVA,
  MOD_LEADFOOT,
  MOD_MOON,
  MOD_NONE,
  MOD_PINBALL,
  MOD_SOAP,
  MOD_SONIC,
  MOD_STORM,
  MOON_GRAVITY,
  PINBALL_GAIN,
  PINBALL_KICK,
  SONIC_ACCEL,
  SONIC_SPEED,
  STORM_AIR,
  bounceNow,
  stormPush,
} from './mods';
import {
  EDGE_BAND,
  bandMeters,
  bandOf,
  EDGE_DRUM,
  EDGE_FLOAT,
  EDGE_TWIST,
  EDGE_RAIL,
  EDGE_RIVER,
  EDGE_GAP,
  EDGE_GLIDE,
  EDGE_FREE_L,
  EDGE_FREE_R,
  EDGE_OPEN_L,
  EDGE_OPEN_R,
  NO_GROUND,
  TRACK,
  bankAt,
  centerHeight,
  gridPosition,
  gateEntryOnly,
  gateShut,
  groundAt,
  groundNow,
  heaveAt,
  swayAt,
  newVehiclePose,
  proj,
  projectOnTrack,
  raftLane,
  railOf,
  rightX,
  rightZ,
  routeSeg,
  samePath,
  segDelta,
  sideLimit,
  trackHeading,
  twistRollAt,
  vehiclePose,
  walk,
  type Track,
  crawlerPose,
  trampLanding,
  netUnder,
  trampWallAt,
  pipeAt,
  turntableUnder,
} from './track';
import { FLIPPER_REACH, POP_BACK, POP_GRAZE, POP_GRAZE_SPEED, POP_HEIGHT, POP_KICK, ballAt, flipperShot, flipperStrikes } from './flipper';
import { SURFACES } from './surface';
import { BALL_HIT_SPEED, ballPose, boardLift, boardPull, newBallPose } from './brett';

export const TICK_RATE = 60;
export const DT = 1 / TICK_RATE;
export const MAX_PLAYERS = 4;

export const BTN_GAS = 1;
export const BTN_BRAKE = 2;
export const BTN_DRIFT = 4;
export const BTN_ITEM = 8;

export const ITEM_NONE = 0;
/** "Zisch": kurzer, kräftiger Schub. */
export const ITEM_BOOST = 1;
/** "Rollreifen": rollt geradeaus, prallt an der Bande ab, wirft Getroffene aus der Bahn. */
export const ITEM_TIRE = 2;
/** "Ölfleck": bleibt hinter dem Kart liegen. */
export const ITEM_OIL = 3;
/** "Brummkreisel": folgt der Strecke und sucht das Kart vor dir. */
export const ITEM_TOP = 4;
/** "Stoßfänger": fängt den nächsten Treffer ab. */
export const ITEM_GUARD = 5;
/** "Kurzschluss": bremst alle, die vor dir liegen, kurz aus. */
export const ITEM_EMP = 6;
/** "Nebelkerze": Rauchwolke hinter dem Kart, die die Sicht nimmt. */
export const ITEM_SMOKE = 7;
/**
 * "Roboter": Das Kart verwandelt sich während der Fahrt in einen laufenden Roboter, der ein paar Schritte rennt, einen Satz
 * nach vorn macht und sich im Sprung zurückverwandelt – ein kleiner Schub, und der Satz trägt über Öl und Hindernisse.
 */
export const ITEM_ROBOT = 8;
/** "Abschleppdrache": zieht das Kart ein paar Sekunden von selbst die Strecke entlang – nur für die Hinteren. */
export const ITEM_KITE = 9;
/** "Rakete": das Kart verwandelt sich in eine Rakete und schlägt beim Fahrer vor ihm ein – selten, und nur für den Letzten. */
export const ITEM_ROCKET = 10;
/** "Gleiter": ein Satz in die Luft, dann Flügel auf und ein paar Sekunden schneller gleiten – über Lücken, nicht über die Bande. */
export const ITEM_WING = 11;
/**
 * "Get Gold": eine goldene Flasche austrinken – danach ist das Kart sieben Sekunden lang gold, größer und etwas
 * schneller, unverwundbar, ohne Bremse neben der Fahrbahn, und wen es berührt, den haut es um. Hinten häufiger.
 */
export const ITEM_GOLD = 12;
/**
 * "Bohrer": die Figur steckt ihn neben dem Kart in den Boden; er dreht sich ein, wühlt sich unter der Fahrbahn immer
 * schneller zum Führenden, bricht direkt vor ihm aus dem Boden und explodiert (Treffer wie vom Brummkreisel). Nie für
 * den Ersten, je weiter hinten desto häufiger.
 */
export const ITEM_DRILL = 13;
/**
 * "Kleber": Hinten klappt eine Klebepistole aus und schießt einen Kleberklumpen auf den Fahrer direkt hinter dir
 * (bis GLUE_RANGE Meter) – ihm klebt vier Sekunden lang Kleber auf dem Bildschirm. Kein Tempoverlust; der Stoßfänger fängt ihn ab.
 */
export const ITEM_GLUE = 14;
/**
 * "Enterhaken": Die Figur schwingt den Haken zwei Sekunden lang wie ein Lasso über dem Kopf, wirft ihn dann in hohem Bogen
 * auf den Fahrer vor ihr und zieht sich Zug um Zug an ihn heran – der andere fährt dabei unverändert weiter. Direkt hinter
 * ihm lässt sie von selbst los: aufgeholt, aber nicht überholt. Ist niemand in Reichweite, krallt sich der Haken ein Stück
 * voraus in die Fahrbahn, und das Kart zieht sich dorthin (ein kleiner Zeitgewinn). Am häufigsten auf Platz 2, dann 3 und 4;
 * nie für den Ersten.
 */
export const ITEM_HOOK = 15;
/**
 * "Autopilot": Der Computer übernimmt – drei Sekunden lang berechnet er den Weg (dabei fährt schon der Profi), dann fährt
 * er zehn Sekunden lang den Plan: auf der Ideallinie, mit Drift-Turbos (auch auf breiten Geraden), über die Boost-Felder,
 * auf den schnellsten Weg, und er überholt mit Abstand. Schneller als das Kart
 * fahren kann, wird es dabei nicht; Items setzt er keine ein (das bleibt beim Fahrer). Das Kart zeigt ein kleines Lenkrad
 * über der Figur. Auf jedem Platz, je weiter hinten, desto häufiger. Die Eingaben rechnet der Bildschirm des Fahrers
 * (bzw. der Host für KI und den eigenen Fahrer) mit ai.ts aus – siehe autoCmd.
 */
export const ITEM_AUTO = 16;
/**
 * "Super-Autopilot": derselbe Autopilot, nur hält er 30 Sekunden (nach den drei Sekunden „Weg wird berechnet“). Selten –
 * in einem von hundert Fällen – und nur für den Letzten. Der Planer rechnet die 30 s in Stücken von AUTO_PLAN_TICKS:
 * das nächste jeweils während der letzten AUTO_CALC_TICKS des laufenden voraus (planner.ts).
 */
export const ITEM_SUPER = 17;
export const ITEM_COUNT = 18;
/**
 * Autopilot: so lange übernimmt er (Ticks) – zuerst AUTO_CALC_TICKS lang „Weg wird berechnet“ (es fährt schon der Profi,
 * dessen Fahrt der Planer genau vorhersagen kann), danach AUTO_PLAN_TICKS lang der berechnete Plan.
 */
export const AUTO_CALC_TICKS = 180;
export const AUTO_PLAN_TICKS = 600;
export const AUTO_TICKS = AUTO_CALC_TICKS + AUTO_PLAN_TICKS;
/** Super-Autopilot: so lange fährt er den Plan (Ticks) und so lange übernimmt er insgesamt. */
export const SUPER_PLAN_TICKS = 1800;
export const SUPER_TICKS = AUTO_CALC_TICKS + SUPER_PLAN_TICKS;

/** Autopilot: so viele Ticks dauert die Rechenphase noch (0 = vorbei oder aus). */
export function autoCalcLeft(s: KartState): number {
  if (s.auto <= 0) return 0;
  // (Ohne Angabe der Länge: die übliche, die zur Restzeit passt.)
  const len = s.autoLen >= s.auto ? s.autoLen : s.auto > AUTO_TICKS ? SUPER_TICKS : AUTO_TICKS;
  return Math.max(0, AUTO_CALC_TICKS - (len - s.auto));
}

/** Eine Eingabe für genau einen Simulationsschritt. */
export interface Cmd {
  /** Lenkung als Ganzzahl -127..127 (rechts positiv), damit Host und Client denselben Wert rechnen. */
  steer: number;
  /** Bitmaske aus BTN_* */
  buttons: number;
}

/** Was von außen auf das Kart wirkt, aber nicht zu seinem Zustand gehört. */
export interface StepEnv {
  /** false während des Countdowns und nach der Zieldurchfahrt. */
  canDrive: boolean;
  /** Faktor auf die Höchstgeschwindigkeit (nur für KI-Gegner ungleich 1). */
  speedFactor: number;
  /**
   * Rennzeit dieses Schritts in Ticks seit "Los" (im Countdown negativ) – der
   * Takt für Verkehr, Geysire und alles andere aus mechanics.ts. Sie gehört zur
   * Eingabe: der Bildschirm eines Mitspielers schickt sie mit, und der Host
   * rechnet dessen Schritt mit genau dieser Zeit nach.
   */
  time: number;
  /**
   * Modifikation der Spezialrunde (game/mods.ts; fehlt = keine). Host und Vorhersage rechnen mit derselben – sie steht im
   * Turnierstand der Lobby und in jedem Snapshot.
   */
  mod?: number;
}

export const FLAG_ITEM_HELD = 1;
export const FLAG_OFFROAD = 2;
export const FLAG_WALL = 4;
/** Das Kart ist in der Luft (Sprung, Absturz oder gerade am Kran). */
export const FLAG_AIR = 8;
/** Das Kart gleitet über einer Flugstrecke (Flügel ausgeklappt). */
export const FLAG_GLIDE = 16;
/** Das Kart ist unter Wasser (Tauchstrecke). */
export const FLAG_DIVE = 32;

export interface KartState {
  x: number;
  /** Höhe. */
  y: number;
  z: number;
  /** Blickrichtung in Radiant; 0 = +Z, vorwärts = (sin, cos). Rechts lenken verkleinert den Wert. */
  heading: number;
  vx: number;
  /** Steig- bzw. Fallgeschwindigkeit. */
  vy: number;
  vz: number;
  /** Streckenabschnitt, in dem sich das Kart befindet. */
  seg: number;
  /** Verbleibende Ticks Schub. */
  boost: number;
  /** Driftrichtung: -1 links, 0 kein Drift, 1 rechts. */
  driftDir: number;
  /** Aufgeladener Mini-Turbo, 0..255. */
  driftCharge: number;
  /** Verbleibende Ticks Schleudern nach einem Treffer. */
  spin: number;
  /** Verbleibende Ticks, in denen kein weiterer Treffer wirkt. */
  shield: number;
  /** Verbleibende Ticks Stoßfänger. */
  guard: number;
  /** Verbleibende Ticks Kurzschluss (gedrosselter Motor). */
  stall: number;
  /** Verbleibende Ticks, bis das Kart nach einem Absturz wieder aufgesetzt ist. */
  respawn: number;
  /** Verbleibende Ticks am Abschleppdrachen. */
  tow: number;
  /** Windschatten: Ladung 0..255; ab DRAFT_FULL gibt das Ausscheren Schub. */
  draft: number;
  /** Verbleibende Ticks geplättet (Stampfpresse): das Kart ist flach und langsam. */
  flat: number;
  /** Größe (Riesenkinderzimmer): > 0 = so viele Ticks noch riesig, < 0 = so viele Ticks noch winzig, 0 = normal. */
  size: number;
  item: number;
  /** Das Item, das nach der Auslosung erscheint. */
  nextItem: number;
  /** Verbleibende Ticks der Auslosung. */
  roulette: number;
  flags: number;
  /** Gewählte Figur (Index in CHARACTERS) – bestimmt die Fahrwerte. */
  char: number;
  /**
   * Rakete: Ticks seit dem Zünden (0 = keine). Bis ROCKET_MORPH_TICKS verwandelt sich das Kart auf der Stelle,
   * danach fliegt es ROCKET_FLY_TICKS lang in hohem Bogen zum Landepunkt (aim*) und taucht dort wieder als Kart auf.
   */
  rocket: number;
  /** Rakete: Landepunkt und dessen Abschnitt. Der Host führt ihn jeden Tick dem Ziel nach. */
  aimX: number;
  aimY: number;
  aimZ: number;
  aimSeg: number;
  /** Rakete: Platz des Karts, auf das sie zufliegt (−1 = keins, sie landet einfach voraus). */
  aimSlot: number;
  /** Gleiter: verbleibende Ticks mit ausgebreiteten Flügeln (0 = keine). Endet früher, sobald das Kart wieder aufsetzt. */
  wing: number;
  /**
   * Get Gold: verbleibende Ticks (0 = keins). Über GOLD_TICKS wird noch getrunken (die ersten GOLD_DRINK_TICKS),
   * von GOLD_TICKS bis 1 ist das Kart gold. Unverwundbar ist es vom ersten Schluck an.
   */
  gold: number;
  /**
   * Roboter: Ticks seit dem Auslösen (0 = Kart). Bis ROBOT_MORPH_TICKS verwandelt sich das Kart, bis ROBOT_LEAP_AT läuft der
   * Roboter, dann springt er und verwandelt sich im Sprung zurück; mit der Landung (spätestens ROBOT_TICKS) ist er wieder ein Kart.
   */
  robot: number;
  /** Kleber: verbleibende Ticks, die dem Fahrer Kleber auf dem Bildschirm klebt (0 = keiner). Bremst nicht. */
  glue: number;
  /**
   * Kleber, Schütze: Ticks seit dem Auslösen (0 = keine Pistole draußen). Bei GLUE_FIRE verlässt der Klumpen die Pistole,
   * bei GLUE_HIT kommt er an, bis GLUE_SHOT_TICKS klappt sie wieder ein.
   */
  glueShot: number;
  /** Kleber, Schütze: Platz des Karts, auf das der Klumpen zufliegt (−1 = keins, er klatscht hinter dir auf die Fahrbahn). Setzt der Host. */
  glueAim: number;
  /**
   * Bohrer: verbleibende Ticks des Einsteckens (0 = keins, sonst bis DRILL_PLANT_TICKS). Springt der Zähler von 1 auf 0,
   * steckt der Bohrer neben dem Kart im Boden – der Host setzt ihn dort ab.
   */
  plant: number;
  /**
   * Enterhaken: Ticks seit dem Auslösen (0 = keiner). Bis HOOK_SWING_TICKS schwingt die Figur ihn (das Kart fährt normal
   * weiter), bis HOOK_LATCH fliegt er, danach zieht sich das Kart an ihm entlang der Strecke zum Ziel (aimX/aimY/aimZ,
   * aimSeg) – bis es dort ist, längstens HOOK_PULL_MAX Ticks.
   */
  hook: number;
  /** Autopilot: verbleibende Ticks (0 = aus). Solange er läuft, kommen die Eingaben aus dem Planer (planner.ts). */
  auto: number;
  /** Autopilot: so lange lief er beim Einschalten (AUTO_TICKS oder SUPER_TICKS) – daraus folgt die Rechenphase. */
  autoLen: number;
  /**
   * Enterhaken: Platz des Karts, an dem er hängt (−1 = keins: er krallt sich bei aim* in die Fahrbahn). Setzt der Host beim
   * Wurf; solange der Haken an einem Kart hängt, führt er aim* jeden Tick dessen Lage nach.
   */
  hookAim: number;
  /**
   * Enterhaken: Tempo des Gezogenen längs der Strecke (m/s; 0 = der Haken steckt in der Fahrbahn). Damit rechnet jeder
   * Schritt das Ziel selbst weiter, bis der Host es wieder setzt – beim Mitspieler liegt dessen letzter Stand eine
   * Umlaufzeit zurück, und ohne das käme seine Vorhersage zu früh „an“.
   */
  aimV: number;
  /**
   * Trampolin: Ticks seit dem letzten Federn (1 = in diesem Schritt; zählt bis SPRING_MEMORY, dann 0 = keins in letzter
   * Zeit). Zusammen mit springKind ist das das Ereignis „gefedert“ bzw. „perfekt gefedert“ (springEvent) – Bild und Ton
   * erkennen es am Zustand, auch wenn sie einen Schritt verpasst haben (dann ist spring kleiner als zuvor).
   */
  spring: number;
  /** Trampolin: wie das letzte Federn war – SPRING_HOP oder SPRING_PERFECT, dazu SPRING_WALL an der Bande (mechanics.ts). */
  springKind: number;
  /** Trampolin: so viele Trampoline in Folge ohne Bodenberührung dazwischen (0 = keine Kette). */
  springChain: number;
  /** Trampolin, Timing: der Drift-Druck – TAP_HELD, darunter der Zustand des Versuchs (mechanics.ts: TAP_WINDOW, TAP_SPENT). */
  tap: number;
  /** Seifenblase (Seifenwerk, blasen.ts): Ticks in der Blase (bis 255; 0 = keine). Springt sie auf 0, ist sie geplatzt. */
  blase: number;
  /** Seifenblase: welche Blasenbahn (BLASE_INDEX), darüber je ein Bit pro durchflogenem Pustering (BLASE_RING_BIT). */
  blaseK: number;
  /**
   * Zirkuskanone: Ticks seit dem Schuss (1 = in diesem Schritt; zählt bis SHOT_MEMORY, dann 0 = keiner in letzter Zeit) – so
   * erkennen Bild und Ton den Knall am Zustand, auch wenn sie einen Schritt verpasst haben.
   */
  shot: number;
}

// --- Ereignisse eines Schritts (Rückgabewert von stepKart) -------------------

export const EV_USE_BOOST = 1 << 0;
export const EV_USE_TIRE = 1 << 1;
export const EV_USE_OIL = 1 << 2;
export const EV_TURBO = 1 << 3;
export const EV_WALL = 1 << 4;
export const EV_PAD = 1 << 5;
export const EV_DRIFT_START = 1 << 6;
export const EV_ITEM_READY = 1 << 7;
export const EV_USE_TOP = 1 << 8;
export const EV_USE_GUARD = 1 << 9;
export const EV_USE_EMP = 1 << 10;
export const EV_USE_SMOKE = 1 << 11;
/** Roboter: die Verwandlung beginnt. */
export const EV_USE_ROBOT = 1 << 12;
/** Nach einem Sprung hart gelandet. */
export const EV_LAND = 1 << 13;
/** Abgestürzt – das Kart wird zurückgesetzt. */
export const EV_FALL = 1 << 14;
/** Wieder auf der Strecke. */
export const EV_RESPAWNED = 1 << 15;
/** Vom Boden abgehoben. */
export const EV_TAKEOFF = 1 << 16;
export const EV_USE_KITE = 1 << 17;
/** Der Abschleppdrache hat losgelassen. */
export const EV_TOW_END = 1 << 18;
/** Aus dem Windschatten ausgeschert: Schub. */
export const EV_DRAFT = 1 << 19;
/** Von der Strecke selbst getroffen (Verkehr, Geysir, Lavabombe): das Kart schleudert. */
export const EV_HIT = 1 << 20;
/** … aber der Stoßfänger hat es abgefangen. */
export const EV_BLOCK = 1 << 21;
/** Fährt durch Lava. */
export const EV_BURN = 1 << 22;
/** Von einer Stampfpresse geplättet. */
export const EV_FLAT = 1 << 23;
/** Fährt durch Wasser (Flut). */
export const EV_SPLASH = 1 << 24;
/** Von einem Blasenschlot angehoben. */
export const EV_BUBBLE = 1 << 25;
/** In einer Lawine (wird alle paar Ticks gemeldet, solange das Kart darin steckt). */
export const EV_SNOW = 1 << 26;
/** Von einer Sprungplatte hochgeschleudert. */
export const EV_LAUNCH = 1 << 27;
/** In einer Böe (wird alle paar Ticks gemeldet, solange sie das Kart schiebt). */
export const EV_WIND = 1 << 28;
/** Im Ladefeld eines Blitzableiters aufgeladen (Schub). */
export const EV_CHARGE = 1 << 29;
/** Durch ein Portal gefahren: das Kart steht jetzt an dessen Ausgang. */
export const EV_PORTAL = 1 << 30;
/** Rakete gezündet: die Verwandlung beginnt. (Das letzte Bit: der Wert ist negativ – nur mit & abfragen, nie mit > 0.) */
export const EV_USE_ROCKET = 1 << 31;
export const EV_USE_ANY =
  EV_USE_BOOST |
  EV_USE_TIRE |
  EV_USE_OIL |
  EV_USE_TOP |
  EV_USE_GUARD |
  EV_USE_EMP |
  EV_USE_SMOKE |
  EV_USE_ROBOT |
  EV_USE_KITE |
  EV_USE_ROCKET;

// --- Abstimmung --------------------------------------------------------------
// Diese Werte bestimmen das Fahrgefühl. Geschwindigkeiten in m/s.

export const V_MAX = 26;
export const V_BOOST = 34;
const V_REVERSE = 8;
/** Beschleunigung aus dem Stand; nimmt zur Höchstgeschwindigkeit hin ab. */
const ACCEL = 30;
const BOOST_ACCEL = 60;
const BRAKE = 46;
const COAST = 7;
const OFFROAD_FACTOR = 0.55;
/** Kleinster Wendekreis bei langsamer Fahrt (Meter). */
const R_MIN = 4.5;
/** Querbeschleunigung, die die Reifen bei schneller Fahrt halten (m/s²). */
const A_LAT = 31;
/** Wie schnell die Fahrtrichtung der Blickrichtung folgt (1/s). Hoch = griffig. */
const GRIP = 14;
const GRIP_DRIFT = 3.6;
const DRIFT_MIN_SPEED = 11;
/** Lenkbereich im Drift als Vielfaches der normalen Höchst-Drehrate: weit … eng. */
const DRIFT_WIDE = 0.55;
const DRIFT_TIGHT = 1.55;
/** Ladung, ab der Stufe 1, 2 und 3 des Mini-Turbos erreicht ist. */
export const TURBO_AT = [50, 115, 190];
export const TURBO_TICKS = [30, 57, 90];
export const PAD_TICKS = 60;
const ITEM_BOOST_TICKS = 100;
export const SPIN_TICKS = 75;
/** Rakete: Verwandlung auf der Stelle (gut 1 s), Flug (2,5 s), Scheitelhöhe des Bogens über der Verbindungslinie. */
export const ROCKET_MORPH_TICKS = 66;
export const ROCKET_FLY_TICKS = 150;
export const ROCKET_TICKS = ROCKET_MORPH_TICKS + ROCKET_FLY_TICKS;
export const ROCKET_HEIGHT = 55;
/**
 * Gleiter: Steiggeschwindigkeit beim Absprung (≈ 6 m hoch), Dauer der Flügel, Sinkrate im Gleiten (so verbraucht der
 * Gleitflug die Höhe gerade in der Flügelzeit), Reisetempo (rund 15 % über dem Höchsttempo, unter dem Schub).
 */
export const WING_LAUNCH = 19;
export const WING_TICKS = 250;
const WING_SINK = 1.7;
export const WING_SPEED = 30;
/** Rakete: Tempo, mit dem das Kart aus dem Einschlag herausrollt, und wie lange es danach unverwundbar ist. */
const ROCKET_LAND_SPEED = 20;
const ROCKET_LAND_SHIELD = 60;
/**
 * Get Gold: so lange wird getrunken (0,8 s – das Kart fährt dabei weiter), danach so lange ist das Kart gold (7 s);
 * so lange vor dem Ende blinkt es (Darstellung). Gold: Faktor auf Höchsttempo und Antritt, Maßstab (Darstellung und
 * Rempeln), Kurvenhalt.
 */
export const GOLD_DRINK_TICKS = 48;
export const GOLD_TICKS = 420;
export const GOLD_ALL = GOLD_DRINK_TICKS + GOLD_TICKS;
export const GOLD_WARN = 60;
export const GOLD_VMAX = 1.22;
const GOLD_ACCEL = 1.15;
export const GOLD_SCALE = 1.4;
const GOLD_GRIP = 1;
/**
 * Kugel (Item „Roboter“ im Code: robot): Das Kart rollt sich zu einer Kugel zusammen (0,3 s, es fährt dabei weiter), rollt
 * kurz, dann der Satz: gut 1,8 m hoch, gut 0,7 s in der Luft (über Öl, Reifen und Hindernisse hinweg) und mindestens
 * ROBOT_LEAP schnell. Der Satz geht nicht stur geradeaus, sondern auf den Punkt der Strecke, über dem die Kugel landet
 * (leapAim) – auch aus einer Kurve heraus also dahin, wo es danach weitergeht; im Flug dreht sich das Kart in die
 * Fahrtrichtung der Strecke dort. Mit der Landung (spätestens ROBOT_TICKS nach dem Auslösen) ist es wieder ein Kart.
 */
export const ROBOT_MORPH_TICKS = 18;
export const ROBOT_LEAP_AT = 30;
export const ROBOT_TICKS = 84;
export const ROBOT_JUMP = 10.5;
export const ROBOT_LEAP = 34;
/** Kugel im Flug: so schnell dreht das Kart in die Richtung der Strecke unter dem Landepunkt (Anteil je Sekunde). */
const ROBOT_ALIGN = 7;
/**
 * Kleber: Pistole ausklappen und zielen (0,45 s), Flug des Klumpens (0,3 s), Einklappen; so lange klebt er (4 s); so weit
 * hinter dir (Meter auf der Strecke) trifft er den Nächsten.
 */
export const GLUE_FIRE = 27;
export const GLUE_HIT = 45;
export const GLUE_SHOT_TICKS = 72;
export const GLUE_TICKS = 240;
export const GLUE_RANGE = 25;
/**
 * Bohrer: so lange steckt die Figur ihn in den Boden (0,6 s – das Kart fährt dabei weiter). Danach dreht er sich an der
 * Stelle ein (erst langsam, dann immer schneller, DRILL_DIG_TICKS), fährt unter der Erde immer schneller los und taucht
 * spätestens DRILL_ARRIVE_MAX Ticks nach dem Einstecken vor dem Führenden auf (9,2 s). Dann bricht er DRILL_RISE_TICKS
 * lang aus dem Boden und explodiert – spätestens 9,65 s nach dem Einstecken. So lange vor dem Durchbruch warnt der
 * Bildschirm des Ziels (Grollen, Risse vor ihm, Hinweis): DRILL_WARN_TICKS.
 */
export const DRILL_PLANT_TICKS = 36;
export const DRILL_DIG_TICKS = 60;
export const DRILL_ARRIVE_MAX = 552;
export const DRILL_RISE_TICKS = 27;
export const DRILL_WARN_TICKS = 66;
/** Bohrer: so weit rechts neben und vor der Mitte des Karts steckt die Figur ihn in den Boden (Meter). */
export const DRILL_SIDE = 1.1;
export const DRILL_FORE = 0.35;
/**
 * Enterhaken: so lange schwingt die Figur ihn (2 s), so lange fliegt er (0,5 s); HOOK_LATCH = er sitzt, der Zug beginnt.
 * Der Zug dauert höchstens HOOK_PULL_MAX. HOOK_RANGE: so weit voraus (Meter auf der Strecke) wird ein Fahrer angezielt;
 * beim Wurf selbst darf er noch bis HOOK_REACH weg sein (wer beim Auslösen im Visier war, entkommt nicht um Haaresbreite).
 * Näher als HOOK_MIN ist niemand ein Ziel – da ist man schon dran. HOOK_STOP: mit diesem Abstand hinter dem Gezogenen lässt
 * die Figur los (Mitte zu Mitte; zwei Karts berühren sich bei 2 m). Reißt der Abstand über HOOK_SNAP auf, reißt die Leine.
 */
export const HOOK_SWING_TICKS = 120;
export const HOOK_FLY_TICKS = 30;
export const HOOK_LATCH = HOOK_SWING_TICKS + HOOK_FLY_TICKS;
export const HOOK_PULL_MAX = 270;
export const HOOK_RANGE = 45;
export const HOOK_REACH = 58;
export const HOOK_MIN = 6;
export const HOOK_STOP = 3.4;
export const HOOK_SNAP = 95;
/** Enterhaken ohne Ziel: so weit voraus krallt er sich in die Fahrbahn; so weit davor lässt die Figur los. */
export const HOOK_ANCHOR = 46;
export const HOOK_ANCHOR_STOP = 5;
/**
 * Enterhaken, Zug: Tempo direkt am Ziel, Zuschlag je Meter Leine, Höchsttempo; Beschleunigung. Dazu ruckt es im Takt der
 * Hände (HOOK_TUG_TICKS je Griff, ± HOOK_TUG m/s) – man kommt Stück für Stück heran. HOOK_LOOK: so weit voraus zielt die
 * Nase; HOOK_NUDGE: so weit verschiebt die eigene Lenkung die Spur (Meter).
 */
const HOOK_V_NEAR = 34;
const HOOK_V_PER_M = 0.4;
const HOOK_V_MAX = 48;
const HOOK_ACCEL = 55;
export const HOOK_TUG_TICKS = 24;
const HOOK_TUG = 6;
const HOOK_LOOK = 8;
const HOOK_NUDGE = 1.7;
/**
 * Enterhaken und das, was voraus liegt: Näher als HOOK_GAP_AHEAD vor einer Lücke lässt die Leine nicht mehr los (ohne
 * Anlauf fiele das Kart hinein) – sie trägt es hinüber. Vor einer Flugstrecke dagegen lässt sie rechtzeitig los, sobald
 * eine in HOOK_GLIDE_AHEAD Metern beginnt: Dort trägt nur der eigene Gleitflug, und der braucht den Absprung.
 */
const HOOK_GAP_AHEAD = 26;
const HOOK_GLIDE_AHEAD = 60;
/** Enterhaken: Nimmt der Verkehr dem Kart im Zug so viel Tempo (m/s unter dem, was die Leine will), lässt die Figur los. */
const HOOK_STALLED = 12;
const SHIELD_TICKS = 130;
export const KART_RADIUS = 1.0;

/**
 * Der Boden ist Lava (Spezialrunde): Abschnitte ohne Lava neben der Fahrbahn – Lücken und Flugstrecken (dort ist man in der
 * Luft), Fluss, Schiene, Trommel, Schwebeband, Fassade und schwimmende Stücke (eigene Regeln für den Rand).
 */
export const LAVA_SKIP = EDGE_GAP | EDGE_GLIDE | EDGE_RIVER | EDGE_RAIL | EDGE_DRUM | EDGE_BAND | EDGE_TWIST | EDGE_FLOAT;
/** Item-Kiste: so nah (Mitte des Karts zur Kiste, waagrecht) wird sie eingesammelt. */
export const BOX_RADIUS = 2.0;
/** Rollreifen, Ölfleck, Brummkreisel: so groß sind sie für den Treffer (hostGame.ts; der Autopilot plant damit). */
export const TIRE_RADIUS = 0.8;
export const OIL_RADIUS = 1.6;
export const TOP_RADIUS = 1.7;
/** Pendelnde Hindernisse (Krabben, Kehrroboter …): so groß sind sie für den Treffer (dazu KART_RADIUS). */
export const HAZARD_RADIUS = 1.5;

/** Fallbeschleunigung – kräftiger als in echt, damit Sprünge knackig bleiben. */
export const GRAVITY = 30;
/** Höchste Stufe, die ein Kart ohne Weiteres hinaufkommt; alles darüber ist eine Wand. */
const STEP_MAX = 0.9;
/** Ab dieser Höhe über dem Boden gilt das Kart als "in der Luft". */
const AIR_EPS = 0.15;
/** Lenkwirkung in der Luft. */
const AIR_STEER = 0.35;
/** Bergab schneller, bergauf langsamer: Anteil der Steigung, der auf die Höchstgeschwindigkeit wirkt. */
const SLOPE_EFFECT = 0.6;
export const RESPAWN_TICKS = 55;
const RESPAWN_HEIGHT = 2.4;
export const GUARD_TICKS = 12 * 60;
export const STALL_TICKS = 150;
/** Abschleppdrache: Dauer, Tempo, Flughöhe über der Fahrbahn. */
export const TOW_TICKS = 240;
export const V_TOW = 40;
const TOW_LIFT = 1.0;
const TOW_ACCEL = 70;
const TOW_LOOK = 9;
/** Steilkurven: Querneigung über das gewöhnliche Maß hinaus gibt Halt – bis zu diesem Zuschlag. */
const BANK_FROM = 0.2;
const BANK_GRIP = 2;
const BANK_GRIP_MAX = 0.5;

/**
 * Faktor auf den Kurvenhalt in einer Steilkurve. dir = Richtung der Kurve
 * (1 rechts, −1 links); die Neigung hilft nur, wenn sie zur Kurve passt.
 */
export function bankGrip(t: Track, seg: number, dir: number): number {
  const help = -t.bank[seg] * dir - BANK_FROM;
  return help > 0 ? 1 + Math.min(BANK_GRIP_MAX, help * BANK_GRIP) : 1;
}
const STALL_FACTOR = 0.55;

export const NEUTRAL: Cmd = { steer: 0, buttons: 0 };

/** Schmierseife: der Untergrund überall (blankes Eis, nur ohne die Turbo-Ladung des Eises). */
const SOAP_GROUND = { ...(SURFACES.find((x) => x.id === 'ice') ?? SURFACES[0]), charge: 0.3 };

// --- Figuren -------------------------------------------------------------------
// Die vier Figuren fahren fast gleich – jede hat eine kleine Stärke und zahlt
// dafür an anderer Stelle. Die Faktoren sind so abgestimmt, dass die
// Rundenzeiten auf allen Strecken dicht beieinander liegen (siehe
// tests/unit/characters.test.ts).

export interface Character {
  name: string;
  /** Ein Satz für die Figurenwahl. */
  trait: string;
  /** Anzeige 1..5: Tempo, Beschleunigung, Kurvenlage. */
  bars: [number, number, number];
  /** Faktor auf die Höchstgeschwindigkeit (ohne Schub). */
  vmax: number;
  /** Faktor auf die Beschleunigung. */
  accel: number;
  /** Faktor auf den Halt in schnellen Kurven. */
  grip: number;
  /** Anteil der Höchstgeschwindigkeit neben der Fahrbahn. */
  offroad: number;
  /** Faktor auf die Ladung, die ein Mini-Turbo braucht (kleiner = lädt schneller). */
  charge: number;
  /** Gewicht bei Remplern: Schwere werden weniger weggeschoben. */
  mass: number;
}

export const CHARACTERS: Character[] = [
  {
    name: 'Kolben-Kalle',
    trait: 'Schnell auf der Geraden, braucht etwas länger auf Touren.',
    bars: [5, 2, 3],
    vmax: 1.003,
    accel: 0.88,
    grip: 0.985,
    offroad: OFFROAD_FACTOR,
    charge: 1,
    mass: 1.15,
  },
  {
    name: 'Vera Vergaser',
    trait: 'Kommt am schnellsten wieder in Fahrt – nach Kurven, Treffern und Stürzen.',
    bars: [3, 5, 3],
    vmax: 0.998,
    accel: 1.14,
    grip: 1,
    offroad: OFFROAD_FACTOR,
    charge: 1,
    mass: 0.9,
  },
  {
    name: 'Bremsen-Bert',
    trait: 'Ausgeglichen und unerschütterlich: verliert wenig im Grünen und bei Remplern.',
    bars: [3, 3, 3],
    vmax: 0.999,
    accel: 1,
    grip: 1,
    offroad: 0.7,
    charge: 1,
    mass: 1.4,
  },
  {
    name: 'Zünd-Zoe',
    trait: 'Klebt in Kurven, und der Drift lädt schneller.',
    bars: [2, 3, 5],
    vmax: 0.996,
    accel: 1,
    grip: 1.05,
    offroad: OFFROAD_FACTOR,
    charge: 0.92,
    mass: 0.95,
  },
];

export function newState(): KartState {
  return {
    x: 0,
    y: 0,
    z: 0,
    heading: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    seg: 0,
    boost: 0,
    driftDir: 0,
    driftCharge: 0,
    spin: 0,
    shield: 0,
    guard: 0,
    stall: 0,
    respawn: 0,
    tow: 0,
    draft: 0,
    flat: 0,
    size: 0,
    item: ITEM_NONE,
    nextItem: ITEM_NONE,
    roulette: 0,
    flags: 0,
    char: 0,
    rocket: 0,
    aimX: 0,
    aimY: 0,
    aimZ: 0,
    aimSeg: 0,
    aimSlot: -1,
    wing: 0,
    gold: 0,
    robot: 0,
    glue: 0,
    glueShot: 0,
    glueAim: -1,
    plant: 0,
    hook: 0,
    auto: 0,
    autoLen: 0,
    hookAim: -1,
    aimV: 0,
    spring: 0,
    springKind: 0,
    springChain: 0,
    tap: 0,
    blase: 0,
    blaseK: 0,
    shot: 0,
  };
}

export function copyState(dst: KartState, src: KartState): KartState {
  dst.x = src.x;
  dst.y = src.y;
  dst.z = src.z;
  dst.heading = src.heading;
  dst.vx = src.vx;
  dst.vy = src.vy;
  dst.vz = src.vz;
  dst.seg = src.seg;
  dst.boost = src.boost;
  dst.driftDir = src.driftDir;
  dst.driftCharge = src.driftCharge;
  dst.spin = src.spin;
  dst.shield = src.shield;
  dst.guard = src.guard;
  dst.stall = src.stall;
  dst.respawn = src.respawn;
  dst.tow = src.tow;
  dst.draft = src.draft;
  dst.flat = src.flat;
  dst.size = src.size;
  dst.item = src.item;
  dst.nextItem = src.nextItem;
  dst.roulette = src.roulette;
  dst.flags = src.flags;
  dst.char = src.char;
  dst.rocket = src.rocket;
  dst.aimX = src.aimX;
  dst.aimY = src.aimY;
  dst.aimZ = src.aimZ;
  dst.aimSeg = src.aimSeg;
  dst.aimSlot = src.aimSlot;
  dst.wing = src.wing;
  dst.gold = src.gold;
  dst.robot = src.robot;
  dst.glue = src.glue;
  dst.glueShot = src.glueShot;
  dst.glueAim = src.glueAim;
  dst.plant = src.plant;
  dst.hook = src.hook;
  dst.auto = src.auto;
  dst.autoLen = src.autoLen;
  dst.hookAim = src.hookAim;
  dst.aimV = src.aimV;
  dst.spring = src.spring;
  dst.springKind = src.springKind;
  dst.springChain = src.springChain;
  dst.tap = src.tap;
  dst.blase = src.blase;
  dst.blaseK = src.blaseK;
  dst.shot = src.shot;
  return dst;
}

/** Zustand am Startplatz pos (0 = ganz vorn). */
export function gridState(pos: number, char = pos): KartState {
  const g = gridPosition(TRACK, pos);
  const s = newState();
  s.char = ((char % CHARACTERS.length) + CHARACTERS.length) % CHARACTERS.length;
  s.x = g.x;
  s.y = g.y;
  s.z = g.z;
  s.heading = g.heading;
  s.seg = g.seg;
  return s;
}

/** Stufe des Mini-Turbos für eine Ladung: 0 (noch nichts) bis 3. */
export function turboStage(charge: number, char = 0): number {
  const k = (CHARACTERS[char] ?? CHARACTERS[0]).charge;
  if (charge >= TURBO_AT[2] * k) return 3;
  if (charge >= TURBO_AT[1] * k) return 2;
  if (charge >= TURBO_AT[0] * k) return 1;
  return 0;
}

/** Wirkt Get Gold gerade (ausgetrunken und noch nicht abgelaufen)? */
export function goldOn(s: KartState): boolean {
  return s.gold > 0 && s.gold <= GOLD_TICKS;
}

/** Vorwärtsgeschwindigkeit (negativ = rückwärts). */
export function forwardSpeed(s: KartState): number {
  return s.vx * Math.sin(s.heading) + s.vz * Math.cos(s.heading);
}

export const HIT_NONE = 0;
export const HIT_SPIN = 1;
export const HIT_BLOCKED = 2;

/**
 * Treffer durch Rollreifen, Ölfleck, Brummkreisel oder Hindernis.
 * HIT_NONE = gerade unverwundbar, HIT_BLOCKED = der Stoßfänger hat ihn abgefangen.
 */
export function hitKart(s: KartState): number {
  // Am Drachen hängend fliegt das Kart über alles hinweg; als Rakete ist es außer Reichweite; mit Get Gold prallt alles ab.
  if (s.shield > 0 || s.spin > 0 || s.respawn > 0 || s.tow > 0 || s.rocket > 0 || s.gold > 0) return HIT_NONE;
  if (s.guard > 0) {
    s.guard = 0;
    s.shield = 50;
    return HIT_BLOCKED;
  }
  s.spin = SPIN_TICKS;
  s.shield = SPIN_TICKS + SHIELD_TICKS;
  // Getroffen klappen die Flügel zu, und ein Roboter fällt in sich zusammen (er ist wieder ein Kart).
  s.wing = 0;
  s.robot = 0;
  // … und der Enterhaken ist weg (im Schwung fällt er aus der Hand, im Zug reißt die Leine).
  dropHook(s);
  s.driftDir = 0;
  s.driftCharge = 0;
  s.boost = 0;
  s.vx *= 0.45;
  s.vz *= 0.45;
  return HIT_SPIN;
}

/** Stampfpresse: das Kart wird geplättet und fährt eine Weile flach und langsam. Rückgabe wie hitKart. */
export function flattenKart(s: KartState): number {
  if (s.shield > 0 || s.flat > 0 || s.respawn > 0 || s.tow > 0 || s.rocket > 0 || s.gold > 0) return HIT_NONE;
  if (s.guard > 0) {
    s.guard = 0;
    s.shield = 50;
    return HIT_BLOCKED;
  }
  s.flat = FLAT_TICKS;
  s.shield = FLAT_TICKS + 40;
  s.robot = 0;
  dropHook(s);
  s.driftDir = 0;
  s.driftCharge = 0;
  s.boost = 0;
  s.vx *= 0.4;
  s.vz *= 0.4;
  return HIT_SPIN;
}

/** Kurzschluss: der Motor läuft kurz nur gedrosselt. Rückgabe wie hitKart. */
export function stallKart(s: KartState): number {
  if (s.respawn > 0 || s.stall > 0 || s.tow > 0 || s.rocket > 0 || s.gold > 0) return HIT_NONE;
  if (s.guard > 0) {
    s.guard = 0;
    s.shield = 50;
    return HIT_BLOCKED;
  }
  s.stall = STALL_TICKS;
  s.boost = 0;
  s.driftDir = 0;
  s.driftCharge = 0;
  return HIT_SPIN;
}

/**
 * Kleber: Der Klumpen trifft – dem Fahrer klebt GLUE_TICKS lang Kleber auf dem Bildschirm (ein neuer Treffer frischt ihn auf).
 * Gebremst wird nicht. Rückgabe wie hitKart: HIT_NONE, wenn er nicht zu treffen ist (Get Gold, am Drachen, als Rakete, beim
 * Wiederaufsetzen), HIT_BLOCKED, wenn der Stoßfänger ihn abfängt.
 */
export function glueKart(s: KartState): number {
  if (s.respawn > 0 || s.tow > 0 || s.rocket > 0 || s.gold > 0) return HIT_NONE;
  if (s.guard > 0) {
    s.guard = 0;
    s.shield = 50;
    return HIT_BLOCKED;
  }
  s.glue = GLUE_TICKS;
  return HIT_SPIN;
}

/** Enterhaken: Er ist weg – fallen gelassen, gerissen oder eingeholt. */
export function dropHook(s: KartState): void {
  s.hook = 0;
  s.hookAim = -1;
  s.aimV = 0;
}

/**
 * Enterhaken: Wen trifft er? Von allen Fahrern voraus, die mindestens HOOK_MIN und höchstens range Meter weg sind (gemessen
 * am Abschnitt), den vordersten – wer dazwischen fährt, wird beim Heranziehen überholt. Nicht, wer, wer gerade neu aufgesetzt wird oder als Rakete fliegt. others darf s selbst enthalten;
 * wer im Ziel ist, lässt der Aufrufer weg. Rückgabe: Stelle in others oder −1. (Dieselbe Regel rechnet der Host beim Wurf
 * und jeder Bildschirm für sein Fadenkreuz.)
 */
export function hookTarget(t: Track, s: KartState, others: readonly KartState[], range: number): number {
  let best = -1;
  let bestGap = -Infinity;
  if (!(s.seg >= 0 && s.seg < t.total)) return -1;
  for (let i = 0; i < others.length; i++) {
    const o = others[i];
    if (o === s || o.respawn > 0 || o.rocket > 0 || !(o.seg >= 0 && o.seg < t.total)) continue;
    const gap = segDelta(t, s.seg, o.seg) * t.step;
    if (gap < HOOK_MIN || gap > range || gap <= bestGap) continue;
    best = i;
    bestGap = gap;
  }
  return best;
}

function wrapAngle(a: number): number {
  if (a > Math.PI) return a - 2 * Math.PI;
  if (a < -Math.PI) return a + 2 * Math.PI;
  return a;
}

/** Anteil, um den volle Lava die Höchstgeschwindigkeit drückt. */
const LAVA_DRAG = 0.5;
/** Tempozuschlag nach dem Ausscheren aus dem Windschatten. */
const DRAFT_PULL = 1.2;
/** Nur wer das Heck mit der Kartmitte innerhalb der Fahrzeugbreite (plus so viel) trifft, fährt wirklich auf. */
const CRASH_INSET = 0.3;
const VENT_LAUNCH = 10.5;
/** So hoch wirft eine Sprengladung (Kristallmine) ein Kart (m/s). */
const BLAST_LAUNCH = 7.5;
/** So hoch wirft der Abgasstrahl (Startrampe) ein Kart (m/s). */
const FLAME_LAUNCH = 6.5;
/** Flipperhalle: Flugbahn eines geschlagenen Karts, Lage der Stahlkugel (wiederverwendet). */
const SHOT = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };
const ROLL = { x: 0, y: 0, z: 0, vx: 0, vz: 0 };
/** Die Stahlkugel schiebt ein Kart so viel schneller weg, als sie selbst auf es zurollt (m/s), und wirft es so hoch. */
const BALL_SHOVE = 5;
const BALL_LAUNCH = 5.5;
/** Internes Bit aus stepTraffic: das Kart wurde verschoben. */
const TRAFFIC_MOVED = 1 << 30;

/** Lavapegel (0..1) auf dem Abschnitt seg zur Rennzeit time. */
export function lavaAt(t: Track, seg: number, time: number): number {
  let level = 0;
  for (const f of t.floods) {
    if (seg < f.first || seg >= f.first + f.count) continue;
    // An den Enden des Stücks läuft die Lava flach aus.
    const edge = Math.min(seg - f.first, f.first + f.count - 1 - seg);
    level = Math.max(level, floodLevel(f, time) * Math.min(1, (edge + 1) / 6));
  }
  return level;
}

const VPOSE = newVehiclePose();
const RPOSE = newVehiclePose();
const RPOSE2 = newVehiclePose();
/**
 * Ergebnis von roofUnder: das Fahrzeug, auf dessen Dach das Kart steht, und wie sich die Stelle des Dachs unter
 * dem Kart bewegt (m/s, Drehung in rad/s) – in der Kurve dreht sich der Wagen unter dem Kart mit.
 */
let roofVehicle: Vehicle | null = null;
let roofVx = 0;
let roofVz = 0;
let roofTurn = 0;

/**
 * Wagendächer (mechanics.ts: VehicleSpec.roofs): Höhe des Dachs unter (x, z), auf dem ein Kart in Höhe y steht
 * oder landen kann – sonst NO_GROUND. Ein Dach trägt nur, wer höchstens ROOF_STEP unter seiner Kante ist.
 */
function roofUnder(t: Track, x: number, y: number, z: number, seg: number, time: number): number {
  roofVehicle = null;
  let best = NO_GROUND;
  let bestCar = 0;
  const lap = t.n * t.step;
  const mine = t.prog[seg] * t.step;
  for (const v of t.vehicles) {
    if (!v.roofs) continue;
    if (v.plan) {
      if (!metroNear(t, v, x, z, time)) continue;
    } else {
      let d = mine - vehicleAt(v, time, lap);
      if (d > lap / 2) d -= lap;
      else if (d < -lap / 2) d += lap;
      if (d > v.half + 8 || d < -((v.cars - 1) * v.pitch + v.half + 8)) continue;
    }
    for (let car = 0; car < v.cars; car++) {
      const p = vehiclePose(t, v, car, time, RPOSE);
      if (p.seg < 0) continue;
      const hx = Math.sin(p.heading);
      const hz = Math.cos(p.heading);
      const dx = x - p.x;
      const dz = z - p.z;
      const du = dx * hx + dz * hz;
      if (Math.abs(du) > v.half + ROOF_OVERHANG) continue;
      const dw = -dx * hz + dz * hx;
      if (Math.abs(dw) > v.halfWidth + ROOF_EDGE) continue;
      const top = p.y + roofTop(v, car, du) + p.slope * du;
      if (y < top - ROOF_STEP || top <= best) continue;
      best = top;
      roofVehicle = v;
      bestCar = car;
    }
  }
  if (roofVehicle !== null) {
    // Bewegung der Stelle unter dem Kart: Fahrt der Wagenmitte plus Drehung des Wagens um sie.
    const a = vehiclePose(t, roofVehicle, bestCar, time, RPOSE);
    const b = vehiclePose(t, roofVehicle, bestCar, time + 1, RPOSE2);
    let turn = b.heading - a.heading;
    if (turn > Math.PI) turn -= 2 * Math.PI;
    else if (turn < -Math.PI) turn += 2 * Math.PI;
    roofTurn = turn / DT;
    roofVx = (b.x - a.x) / DT + roofTurn * (z - a.z);
    roofVz = (b.z - a.z) / DT - roofTurn * (x - a.x);
  }
  return best;
}

/**
 * U-Bahn: Kann dieser Zug an der Stelle (x, z) überhaupt jemanden berühren? Nur in der Nähe des Bahnhofs, und nur
 * während er unterwegs ist (sonst steht er im Tunnel).
 */
function metroNear(t: Track, v: Vehicle, x: number, z: number, time: number): boolean {
  const m = t.metro;
  if (!m) return false;
  const dx = x - m.cx;
  const dz = z - m.cz;
  if (dx * dx + dz * dz > m.reach * m.reach) return false;
  const f = metroFront(v.plan!, v.train ?? 0, time);
  return f > 0 && f - (v.cars - 1) * v.pitch - 2 * v.half < m.n;
}

const CPOSE = { x: 0, z: 0, vx: 0, vz: 0 };
/** Ergebnis von crawlerDeck: Tempo der Plattform unter dem Kart (m/s). */
let crawlerVx = 0;
let crawlerVz = 0;

/**
 * Raupentransporter (Startrampe): Höhe der Plattform unter (x, z), auf der ein Kart in Höhe y steht oder landen kann – sonst
 * NO_GROUND. Wie ein Wagendach trägt sie nur, wer höchstens ROOF_STEP unter ihrer Oberkante ist; was auf ihr steht, nimmt
 * sie mit (crawlerVx, crawlerVz).
 */
export function crawlerDeck(t: Track, x: number, y: number, z: number, time: number): number {
  const c = t.crawler;
  if (!c || y < c.top - ROOF_STEP) return NO_GROUND;
  crawlerPose(c, time, CPOSE);
  const dx = x - CPOSE.x;
  const dz = z - CPOSE.z;
  if (Math.abs(dx * c.ux + dz * c.uz) > CRAWLER_HALF + ROOF_EDGE || Math.abs(-dx * c.uz + dz * c.ux) > CRAWLER_HALF_WIDTH + ROOF_EDGE) return NO_GROUND;
  crawlerVx = CPOSE.vx;
  crawlerVz = CPOSE.vz;
  return c.top;
}

/**
 * Raupentransporter: die vier Raupenböcke sind fahrende Wände (von der Sohle bis unter die Plattform). Wer gegen einen fährt,
 * prallt ab wie an einer Bande; wen ein Bock vor sich herschiebt, der wird mitgenommen. Drückt er ein Kart gegen die Bande,
 * wird es erfasst: ein Dreher, und es landet längs der Straße neben dem Bock (sonst steckte es zwischen beiden fest).
 */
function stepCrawler(t: Track, s: KartState, time: number): number {
  const c = t.crawler!;
  if (s.y > c.top - CRAWLER_SLAB || s.y < c.floor - 1.5) return 0;
  crawlerPose(c, time, CPOSE);
  const ux = c.ux;
  const uz = c.uz;
  const wx = -uz;
  const wz = ux;
  let ev = 0;
  for (let k = 0; k < 4; k++) {
    const lx = CPOSE.x + ux * (k & 1 ? CRAWLER_LEG_U : -CRAWLER_LEG_U) + wx * (k & 2 ? CRAWLER_LEG_W : -CRAWLER_LEG_W);
    const lz = CPOSE.z + uz * (k & 1 ? CRAWLER_LEG_U : -CRAWLER_LEG_U) + wz * (k & 2 ? CRAWLER_LEG_W : -CRAWLER_LEG_W);
    const du = (s.x - lx) * ux + (s.z - lz) * uz;
    const dw = (s.x - lx) * wx + (s.z - lz) * wz;
    const pu = CRAWLER_LEG_HALF + KART_RADIUS - Math.abs(du);
    const pw = CRAWLER_LEG_HALF_WIDTH + KART_RADIUS - Math.abs(dw);
    if (pu <= 0 || pw <= 0) continue;
    // Tempo des Karts aus Sicht des Bocks (längs des Kriechwegs u, quer w)
    const legU = CPOSE.vx * ux + CPOSE.vz * uz;
    let ku = s.vx * ux + s.vz * uz;
    let kw = s.vx * wx + s.vz * wz;
    // An den Ecken ist das Kart ein Kreis gegen eine Ecke.
    const cu = Math.abs(du) - CRAWLER_LEG_HALF;
    const cw = Math.abs(dw) - CRAWLER_LEG_HALF_WIDTH;
    let nu = 0;
    let nw = 0;
    let push = 0;
    if (cu > 0 && cw > 0) {
      const d2 = cu * cu + cw * cw;
      if (d2 >= KART_RADIUS * KART_RADIUS) continue;
      const dist = Math.sqrt(d2) || 1e-6;
      nu = ((du > 0 ? 1 : -1) * cu) / dist;
      nw = ((dw > 0 ? 1 : -1) * cw) / dist;
      push = KART_RADIUS - dist;
    } else if (pu < pw) {
      nu = du > 0 ? 1 : -1;
      push = pu;
    } else {
      nw = dw > 0 ? 1 : -1;
      push = pw;
    }
    let nx = ux * nu + wx * nw;
    let nz = uz * nu + wz * nw;
    // Schiebt der Bock das Kart gegen die Bande der Straße? Dann ist es erfasst.
    projectOnTrack(t, s.x + nx * push, s.z + nz * push, s.seg);
    const side = proj.lat > 0 ? 1 : -1;
    if (Math.abs(proj.lat) > sideLimit(t, proj.seg, side) - KART_RADIUS && (t.edge[proj.seg] & (side > 0 ? EDGE_OPEN_R : EDGE_OPEN_L)) === 0 && nu !== 0) {
      nu = 0;
      nw = dw > 0 ? 1 : -1;
      push = pw;
      nx = wx * nw;
      nz = wz * nw;
      const r = hitKart(s);
      if (r === HIT_BLOCKED) ev |= EV_BLOCK;
      else if (r === HIT_SPIN) ev |= EV_HIT;
      ku = s.vx * ux + s.vz * uz;
      kw = s.vx * wx + s.vz * wz;
    }
    s.x += nx * push;
    s.z += nz * push;
    ev |= TRAFFIC_MOVED;
    // Was auf den Bock zuläuft, prallt ab (gerechnet gegen dessen eigenes Tempo).
    const vn = (ku - legU) * nu + kw * nw;
    if (vn < 0) {
      ku -= nu * vn * 1.3;
      kw -= nw * vn * 1.3;
      const loss = Math.min(0.5, 0.01 + -vn * 0.025);
      kw *= 1 - loss * Math.abs(nw);
      if (vn < -5) {
        ev |= EV_WALL;
        s.driftDir = 0;
        s.driftCharge = 0;
      }
    }
    s.vx = ux * ku + wx * kw;
    s.vz = uz * ku + wz * kw;
  }
  return ev;
}

/** Steht an dieser Stelle gerade ein Raupenbock? (für Rollreifen und Co.) */
function crawlerBlocks(t: Track, x: number, y: number, z: number, radius: number, time: number): boolean {
  const c = t.crawler;
  if (!c || y > c.top - CRAWLER_SLAB + radius || y < c.floor - 1.5) return false;
  crawlerPose(c, time, CPOSE);
  for (let k = 0; k < 4; k++) {
    const lx = CPOSE.x + c.ux * (k & 1 ? CRAWLER_LEG_U : -CRAWLER_LEG_U) - c.uz * (k & 2 ? CRAWLER_LEG_W : -CRAWLER_LEG_W);
    const lz = CPOSE.z + c.uz * (k & 1 ? CRAWLER_LEG_U : -CRAWLER_LEG_U) + c.ux * (k & 2 ? CRAWLER_LEG_W : -CRAWLER_LEG_W);
    const cu = Math.max(0, Math.abs((x - lx) * c.ux + (z - lz) * c.uz) - CRAWLER_LEG_HALF);
    const cw = Math.max(0, Math.abs(-(x - lx) * c.uz + (z - lz) * c.ux) - CRAWLER_LEG_HALF_WIDTH);
    if (cu * cu + cw * cw < radius * radius) return true;
  }
  return false;
}

/**
 * Verkehr: Zusammenstöße und Windschatten. Fahrzeuge sind fahrende Wände –
 * seitlich streift man an ihnen entlang wie an einer Bande; wer mit viel
 * Überschuss auffährt (oder überrollt wird), schleudert.
 */
/**
 * Verkehr, vorsortiert (je Strecke einmal): Fahrzeuge mit festem Tempo je Tempo-Gruppe nach ihrer Lage zur Zeit 0, dazu
 * die übrigen (U-Bahn, Straßenbahn). So prüft stepTraffic nur die, die überhaupt in der Nähe sein können – in derselben
 * Reihenfolge wie t.vehicles, mit genau denselben Prüfungen.
 */
interface TrafficIndex {
  groups: { speed: number; offs: Float64Array; ids: Int32Array; m1: number; m2: number }[];
  rest: Int32Array;
}
const trafficCache = new WeakMap<Track, TrafficIndex>();
const NEAR_IDS = new Int32Array(512);
function trafficIndex(t: Track): TrafficIndex {
  let ix = trafficCache.get(t);
  if (ix) return ix;
  const lap = t.n * t.step;
  const bySpeed = new Map<number, number[]>();
  const rest: number[] = [];
  t.vehicles.forEach((v, i) => {
    if (v.plan || v.line) rest.push(i);
    else {
      const g = bySpeed.get(v.speed) ?? [];
      g.push(i);
      bySpeed.set(v.speed, g);
    }
  });
  const groups: TrafficIndex['groups'] = [];
  for (const [speed, list] of bySpeed) {
    const norm = (i: number): number => {
      const o = t.vehicles[i].offset % lap;
      return o < 0 ? o + lap : o;
    };
    list.sort((a, b) => norm(a) - norm(b));
    let m1 = 0;
    let m2 = 0;
    for (const i of list) {
      const v = t.vehicles[i];
      m1 = Math.max(m1, v.half + 8);
      m2 = Math.max(m2, (v.cars - 1) * v.pitch + v.half + WAKE_LENGTH + 8);
    }
    groups.push({ speed, offs: Float64Array.from(list, norm), ids: Int32Array.from(list), m1: m1 + 1, m2: m2 + 1 });
  }
  ix = { groups, rest: Int32Array.from(rest) };
  trafficCache.set(t, ix);
  return ix;
}

/** Erste Stelle in offs (aufsteigend) mit Wert ≥ x. */
function lowerBound(offs: Float64Array, x: number): number {
  let lo = 0;
  let hi = offs.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (offs[mid] < x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** Die Fahrzeuge, die zur Zeit time beim Fortschritt mine (m) überhaupt in Reichweite sein können – nach Nummer sortiert. */
function nearVehicles(t: Track, mine: number, time: number): number {
  const ix = trafficIndex(t);
  const lap = t.n * t.step;
  let n = 0;
  const add = (i: number): void => {
    if (n >= NEAR_IDS.length) return;
    // (einsortieren: nach Nummer aufsteigend)
    let k = n++;
    while (k > 0 && NEAR_IDS[k - 1] > i) {
      NEAR_IDS[k] = NEAR_IDS[k - 1];
      k--;
    }
    NEAR_IDS[k] = i;
  };
  for (let r = 0; r < ix.rest.length; r++) add(ix.rest[r]);
  for (const g of ix.groups) {
    const len = g.m1 + g.m2;
    if (len >= lap) {
      for (let q = 0; q < g.ids.length; q++) add(g.ids[q]);
      continue;
    }
    let a = (mine - g.m1 - (g.speed * time) / 60) % lap;
    if (a < 0) a += lap;
    const b = a + len;
    for (let q = lowerBound(g.offs, a); q < g.offs.length && g.offs[q] <= b; q++) add(g.ids[q]);
    if (b > lap) for (let q = 0; q < g.offs.length && g.offs[q] <= b - lap; q++) add(g.ids[q]);
  }
  return n;
}

function stepTraffic(t: Track, s: KartState, time: number): number {
  let ev = 0;
  const lap = t.n * t.step;
  const mine = t.prog[s.seg] * t.step;
  let inWake = false;
  const near = t.vehicles.length > 8 ? nearVehicles(t, mine, time) : -1;
  const count = near >= 0 ? near : t.vehicles.length;
  for (let vi = 0; vi < count; vi++) {
    const v = t.vehicles[near >= 0 ? NEAR_IDS[vi] : vi];
    // Grob: nur Fahrzeuge in der Nähe (gemessen am Fortschritt auf der Hauptstrecke; die U-Bahn nach der Entfernung).
    if (v.plan) {
      if (!metroNear(t, v, s.x, s.z, time)) continue;
    } else {
      let d = mine - vehicleAt(v, time, lap);
      if (d > lap / 2) d -= lap;
      else if (d < -lap / 2) d += lap;
      const train = (v.cars - 1) * v.pitch;
      if (d > v.half + 8 || d < -(train + v.half + WAKE_LENGTH + 8)) continue;
    }
    // Tempo des Fahrzeugs gerade jetzt (die Straßenbahn der Dächerjagd hält an der Haltestelle).
    const vs = vehicleSpeed(v, time);
    for (let car = 0; car < v.cars; car++) {
      const p = vehiclePose(t, v, car, time, VPOSE);
      if (p.seg < 0) continue;
      const hx = Math.sin(p.heading);
      const hz = Math.cos(p.heading);
      const dx = s.x - p.x;
      const dz = s.z - p.z;
      const du = dx * hx + dz * hz;
      const dw = -dx * hz + dz * hx;
      const dy = s.y - p.y;
      // Windschatten hinter dem letzten Wagen
      if (
        car === v.cars - 1 &&
        du < -v.half - 0.8 &&
        du > -v.half - WAKE_LENGTH &&
        Math.abs(dw) < WAKE_HALF &&
        dy > -1.2 &&
        dy < 1.2
      ) {
        inWake = true;
      }
      // Darüber hinweg (Satz des Roboters, Schanze) oder auf einer anderen Ebene: kein Kontakt.
      // Bei Wagen mit befahrbarem Dach zählt die Höhe des Dachs an dieser Stelle: Wer (fast) auf Dachhöhe ist,
      // fährt darauf – nur darunter ist der Wagen eine Wand.
      if (dy > (v.roofs ? roofTop(v, car, du) + p.slope * du - ROOF_STEP : v.height) || dy < -1.5) continue;
      const pu = v.half + KART_RADIUS - Math.abs(du);
      const pw = v.halfWidth + KART_RADIUS - Math.abs(dw);
      if (pu <= 0 || pw <= 0) continue;
      // Geschwindigkeit des Karts aus Sicht des Fahrzeugs
      let ku = s.vx * hx + s.vz * hz;
      let kw = -s.vx * hz + s.vz * hx;
      // An den vier Ecken ist das Kart ein Kreis gegen eine Ecke – nicht gegen ein vergrößertes Rechteck.
      const cu = Math.abs(du) - v.half;
      const cw = Math.abs(dw) - v.halfWidth;
      if (cu > 0 && cw > 0) {
        const d2 = cu * cu + cw * cw;
        if (d2 >= KART_RADIUS * KART_RADIUS) continue;
        ev |= TRAFFIC_MOVED;
        // Von der Ecke weg hinausschieben; was auf die Ecke zuläuft, prallt ab. Kein Dreher.
        const dist = Math.sqrt(d2) || 1e-6;
        const nu = ((du > 0 ? 1 : -1) * cu) / dist;
        const nw = ((dw > 0 ? 1 : -1) * cw) / dist;
        const push = KART_RADIUS - dist;
        s.x += (hx * nu - hz * nw) * push;
        s.z += (hz * nu + hx * nw) * push;
        const vn = (ku - vs) * nu + kw * nw;
        if (vn < 0) {
          ku -= nu * vn * 1.3;
          kw -= nw * vn * 1.3;
          if (vn < -5) {
            ev |= EV_WALL;
            s.driftDir = 0;
            s.driftCharge = 0;
          }
        }
        s.vx = hx * ku - hz * kw;
        s.vz = hz * ku + hx * kw;
        continue;
      }
      ev |= TRAFFIC_MOVED;
      if (pw < pu || Math.abs(dw) > v.halfWidth + CRASH_INSET) {
        // Seitlich – oder nur die Ecke erwischt: hinausschieben und
        // entlangstreifen wie an einer Bande. Das kostet Tempo, aber keinen Dreher.
        const side = dw > 0 ? 1 : -1;
        s.x += -hz * side * pw;
        s.z += hx * side * pw;
        const vn = -kw * side;
        if (vn > 0) kw += side * vn * 1.3;
        // Wer die Ecke von hinten erwischt, verliert einen Teil seines Überschusses.
        const corner = pw >= pu ? 0.35 : 0;
        const loss = Math.max(corner, vn > 0 ? Math.min(0.3, 0.008 + vn * 0.02) : 0);
        if (loss > 0 && ku > vs) ku -= (ku - vs) * loss;
        if (vn > 5 || (corner > 0 && Math.abs(ku - vs) > 4)) {
          ev |= EV_WALL;
          s.driftDir = 0;
          s.driftCharge = 0;
        }
      } else {
        // Von hinten aufgefahren – oder das Fahrzeug schiebt das Kart vor sich her.
        const end = du > 0 ? 1 : -1;
        s.x += hx * end * pu;
        s.z += hz * end * pu;
        const closing = -(ku - vs) * end;
        if (closing > 0) {
          if (closing > CRASH_SPEED) {
            const r = hitKart(s);
            if (r === HIT_BLOCKED) ev |= EV_BLOCK;
            else if (r === HIT_SPIN) ev |= EV_HIT;
            kw = (-s.vx * hz + s.vz * hx) * 0.5;
          }
          ku = vs + end * 2;
        }
      }
      s.vx = hx * ku - hz * kw;
      s.vz = hz * ku + hx * kw;
    }
  }
  // Windschatten lädt, solange man dicht hinter einem Fahrzeug bleibt; wer danach ausschert, bekommt Zug.
  if (s.draft >= DRAFT_PULL_FROM) {
    s.draft = s.spin > 0 || s.draft - 1 < DRAFT_PULL_FROM ? 0 : s.draft - 1;
  } else if (inWake && s.spin === 0 && (s.flags & FLAG_AIR) === 0 && s.vx * s.vx + s.vz * s.vz > 10 * 10) {
    s.draft = Math.min(DRAFT_FULL, s.draft + 2);
  } else if (s.draft >= DRAFT_FULL && s.spin === 0) {
    s.draft = DRAFT_PULL_FROM + DRAFT_PULL_TICKS;
    ev |= EV_DRAFT;
  } else if (s.draft > 0) s.draft = Math.max(0, s.draft - 4);
  return ev;
}

/** Steht an dieser Stelle gerade ein Fahrzeug? (für Rollreifen und Co.) */
export function trafficBlocks(t: Track, x: number, y: number, z: number, radius: number, seg: number, time: number): boolean {
  if (t.crawler && crawlerBlocks(t, x, y, z, radius, time)) return true;
  const lap = t.n * t.step;
  const mine = t.prog[seg] * t.step;
  for (const v of t.vehicles) {
    if (v.plan) {
      if (!metroNear(t, v, x, z, time)) continue;
    } else {
      let d = mine - vehicleAt(v, time, lap);
      if (d > lap / 2) d -= lap;
      else if (d < -lap / 2) d += lap;
      if (d > v.half + 8 || d < -((v.cars - 1) * v.pitch + v.half + 8)) continue;
    }
    for (let car = 0; car < v.cars; car++) {
      const p = vehiclePose(t, v, car, time, VPOSE);
      if (p.seg < 0) continue;
      const hx = Math.sin(p.heading);
      const hz = Math.cos(p.heading);
      const du = (x - p.x) * hx + (z - p.z) * hz;
      const dw = -(x - p.x) * hz + (z - p.z) * hx;
      if (y - p.y >= v.height + radius || y - p.y <= -1.5) continue;
      // Kreis gegen Quader: Abstand zum nächsten Punkt des Rechtecks
      const cu = Math.max(0, Math.abs(du) - v.half);
      const cw = Math.max(0, Math.abs(dw) - v.halfWidth);
      if (cu * cu + cw * cw < radius * radius) return true;
    }
  }
  return false;
}


/**
 * Liegt die Stelle (Kartmitte in Höhe y + 0.6) in einem Schubring? slack weitet die Kugel –
 * für die Anzeige, die ein Kart erst einen Augenblick nach dem Durchflug zu sehen bekommt.
 */
export function ringAt(t: Track, x: number, y: number, z: number, slack = 0): boolean {
  for (const r of t.rings) {
    const dx = x - r.x;
    const dy = y + 0.6 - r.y;
    const dz = z - r.z;
    const reach = r.radius + slack;
    if (dx * dx + dy * dy + dz * dz < reach * reach) return true;
  }
  return false;
}

/** Fliegt oder schwebt das Kart durch einen Schubring? Dann Schub (wie ein Boost-Feld). */
function ringBoost(t: Track, s: KartState): number {
  if (!ringAt(t, s.x, s.y, s.z)) return 0;
  s.boost = PAD_TICKS;
  return EV_PAD;
}

/**
 * Wirksamer Aufwind für ein gleitendes Kart: Steiggeschwindigkeit der Säule, sonst 0.
 * Über der Flugdecke und neben dem Korridor trägt keine Säule mehr. Rechnung und Anzeige
 * fragen dieselbe Funktion – sonst meldete der Bildschirm "Aufwind", während das Kart sinkt.
 */
export function thermalLift(t: Track, seg: number, lat: number, x: number, y: number, z: number): number {
  if (y > t.py[seg] + GLIDE_CEILING || Math.abs(lat) > t.wh[seg]) return 0;
  let lift = 0;
  for (const th of t.thermals) {
    const dx = x - th.x;
    const dz = z - th.z;
    if (dx * dx + dz * dz < th.radius * th.radius && Math.abs(y - th.y) < GLIDE_FALL + GLIDE_CEILING) lift = th.lift;
  }
  return lift;
}

/**
 * Seitlicher Schub des Winds an dieser Stelle zur Rennzeit time, in m/s (nach rechts positiv).
 * Dieselbe Rechnung für die Physik, die KI und die Anzeige.
 */
export function windPush(t: Track, seg: number, along: number, lat: number, time: number): number {
  let blow = 0;
  for (const w of t.winds) {
    if (seg < w.first || seg >= w.first + w.count) continue;
    const k = gustStrength(w, time);
    if (k <= 0) continue;
    const u = (seg - w.first) * t.step + along;
    const ends = Math.min(u + t.step * 0.5, w.count * t.step - u - t.step * 0.5) / WIND_ENDS;
    if (ends <= 0) continue;
    let open = 1;
    for (const l of w.lee) {
      if (seg < l.first || seg > l.last) continue;
      const across = Math.min(lat - l.lat0, l.lat1 - lat) / WIND_EDGE;
      const lengthwise = Math.min((seg - l.first) * t.step + along + t.step * 0.5, (l.last - seg) * t.step - along + t.step * 0.5) / WIND_ENDS;
      if (across > 0 && lengthwise > 0) open = Math.min(open, 1 - Math.min(1, across) * Math.min(1, lengthwise));
    }
    blow += w.push * k * Math.min(1, ends) * open;
  }
  return blow;
}

/**
 * Schwebeband: Fährt ein Kart an dieser Stelle (Abschnitt seg, along, seitlich lat) zur Rennzeit time auf einer der
 * beiden Magnetlinien? Dieselbe Frage stellen Rechnung, KI und Anzeige.
 */
export function onBandLine(t: Track, seg: number, along: number, lat: number, time: number): boolean {
  const b = bandOf(t, seg);
  if (!b) return false;
  const m = bandMeters(t, b, seg, along);
  const rh = t.rh[seg];
  return Math.abs(lat - bandLineLat(rh, m, time, 0)) < BAND_LINE_HALF || Math.abs(lat - bandLineLat(rh, m, time, 1)) < BAND_LINE_HALF;
}

/** Schwebt das Kart gerade über einem Schwebeband (am Boden, nicht in der Luft, nicht beim Neuaufsetzen)? */
export function hovering(t: Track, s: KartState): boolean {
  return s.respawn === 0 && s.rocket === 0 && (s.flags & FLAG_AIR) === 0 && s.seg < t.total && (t.edge[s.seg] & EDGE_BAND) !== 0;
}

/**
 * Weiche (Kristallmine): An der Mündung einer Abzweigung auf Schienen liegen beide Gleise ineinander, und wer auf dem Gleis
 * zur Abzweigung hin rollt, gerät von selbst auf sie (das nächste Gleis zählt). Ist ihr Tor zu, ist die Weiche auf geradeaus
 * gestellt: Dann zählt dort die Hauptstrecke, und das Kart bleibt auf ihr. Ordnet sonst wie projectOnTrack zu (Ergebnis in proj).
 */
function railProject(t: Track, x: number, z: number, hint: number, time: number, size: number): void {
  projectOnTrack(t, x, z, hint);
  if (t.gates.length === 0) return;
  const m = t.twin[proj.seg];
  if (m < 0 || t.branchOf[proj.seg] < 0 || (t.edge[m] & EDGE_RAIL) === 0 || !gateShut(t, proj.seg, time, size)) return;
  const dx = x - t.px[m];
  const dz = z - t.pz[m];
  proj.seg = m;
  proj.lat = dx * -t.tz[m] + dz * t.tx[m];
  proj.along = dx * t.tx[m] + dz * t.tz[m];
}

/**
 * Mündung hinter einem Tor, das nur die Einfahrt sperrt (Gate.entryOnly; Orgelwerk: der Windschacht). Ist es zu, zählt
 * dort für jedes Kart, das nicht schon drin war, die Hauptstrecke (wie an einer Weiche, railProject), und auf der Seite
 * der Abzweigung gilt die Bande der Hauptstrecke – sie läuft an der Mündung durch. Drin ist, wer im vorigen Schritt schon
 * auf dieser Abzweigung war (before) und jenseits dieser Bandenlinie steht: Er fährt weiter, und nichts schiebt ihn
 * zurück. (Ein Tor, das zurückschiebt, drückt ein Kart, das beim Zugehen tief in einer langen Mündung steckt, gegen den
 * Keil der Abzweigung: Es säße fest, bis das Tor wieder aufgeht.) Ordnet proj – frisch von projectOnTrack – wenn nötig
 * der Hauptstrecke zu; Ergebnis: die Seite der Abzweigung (−1 / 1), auf der die Bande der Hauptstrecke gilt, sonst 0.
 */
function entryShut(t: Track, x: number, z: number, before: number, time: number, size: number): number {
  const q = proj.seg;
  const tw = t.twin[q];
  if (tw < 0) return 0;
  const onBranch = t.branchOf[q] >= 0;
  const b = onBranch ? q : tw;
  const m = onBranch ? tw : q;
  if (!gateEntryOnly(t, b) || !gateShut(t, b, time, size)) return 0;
  const k = t.branchOf[b];
  const side = t.branches[k].side;
  const dx = x - t.px[m];
  const dz = z - t.pz[m];
  const lat = dx * -t.tz[m] + dz * t.tx[m];
  if (t.branchOf[before] === k && lat * side > t.wh[m] - KART_RADIUS) return 0;
  proj.seg = m;
  proj.lat = lat;
  proj.along = dx * t.tx[m] + dz * t.tz[m];
  return side;
}

/**
 * Schwebeband an der Wand (EDGE_TWIST): So schnell (rad/s, Vorzeichen wie die Lenkung: positiv = nach rechts) dreht das
 * Band ein Kart mit, das an der Stelle (seg, along, lat) mit der Geschwindigkeit (vx, vz) fährt. Gerechnet wird die Bahn
 * flach; im Bild ist sie verdreht (track.ts: twistWarp), und von ihrer Kurve sieht man dort nur den Anteil cos(Verdrehung)
 * (track.ts: curvSeen). Den Rest dreht das Band – sonst müsste man an der Wand gegen eine Kurve lenken, die man nicht
 * sieht, und würde ohne Lenken an den Rand gedrückt. (Außen ist der Bogen weiter als innen: daher 1 − Krümmung · lat.)
 */
export function twistYaw(t: Track, seg: number, along: number, lat: number, vx: number, vz: number): number {
  if ((t.edge[seg] & EDGE_TWIST) === 0) return 0;
  const k = t.curv[seg];
  const hide = 1 - Math.cos(twistRollAt(t, seg, Math.max(0, Math.min(1, along / t.step))));
  const u = vx * t.tx[seg] + vz * t.tz[seg];
  return (u * k * hide) / Math.max(0.3, 1 - k * lat);
}

const BPOSE = newBallPose();

/**
 * Kippbrett: die Stahlkugeln (brett.ts). Wer eine berührt, wird aus ihr hinausgeschoben. Liegt sie still (oder rollt sie
 * langsam), prallt das Kart ab wie an einem Poller; rollt sie auf das Kart zu, wirft sie es aus der Bahn (Treffer wie ein
 * Hindernis) und stößt es ein Stück mit. Nur, wer unten auf der Platte ist – nicht in der Rutsche unter dem Brett.
 */
function stepBalls(t: Track, s: KartState, time: number): number {
  let ev = 0;
  for (const ball of t.balls) {
    const reach = ball.r + KART_RADIUS;
    const lo = Math.min(ball.ax, ball.bx) - reach;
    const hi = Math.max(ball.ax, ball.bx) + reach;
    if (s.x < lo || s.x > hi) continue;
    if (s.z < Math.min(ball.az, ball.bz) - reach || s.z > Math.max(ball.az, ball.bz) + reach) continue;
    ballPose(t, ball, time, BPOSE);
    const dx = s.x - BPOSE.x;
    const dz = s.z - BPOSE.z;
    const d2 = dx * dx + dz * dz;
    if (d2 >= reach * reach || s.y > BPOSE.y + 0.5 || s.y < BPOSE.y - ball.r - 2.5) continue;
    const d = Math.sqrt(d2) || 1e-3;
    const nx = dx / d;
    const nz = dz / d;
    s.x = BPOSE.x + nx * reach;
    s.z = BPOSE.z + nz * reach;
    const push = BPOSE.vx * nx + BPOSE.vz * nz;
    const rel = (s.vx - BPOSE.vx) * nx + (s.vz - BPOSE.vz) * nz;
    if (rel < 0) {
      s.vx -= nx * rel * 1.3;
      s.vz -= nz * rel * 1.3;
      const loss = Math.min(0.55, 0.008 - rel * 0.03);
      s.vx *= 1 - loss;
      s.vz *= 1 - loss;
      if (rel < -5) ev |= EV_WALL;
    }
    if (push > BALL_HIT_SPEED) {
      const r = hitKart(s);
      if (r === HIT_BLOCKED) ev |= EV_BLOCK;
      else if (r === HIT_SPIN) {
        ev |= EV_HIT;
        s.vx += nx * push * 0.5;
        s.vz += nz * push * 0.5;
      }
    }
  }
  return ev;
}

/** Nach einem Absturz (oder in der Lava) an der Rücksetzstelle des Abschnitts neu aufsetzen. */
function respawnKart(s: KartState, time: number, itemBtn: boolean): void {
  const t = TRACK;
  const r = t.respawn[s.seg];
  s.seg = r;
  s.x = t.px[r];
  s.z = t.pz[r];
  s.y = t.py[r] + RESPAWN_HEIGHT + boardLift(t, r, 0, 0, time);
  s.heading = trackHeading(t, r);
  s.vx = 0;
  s.vy = 0;
  s.vz = 0;
  s.respawn = RESPAWN_TICKS;
  s.boost = 0;
  s.driftDir = 0;
  s.driftCharge = 0;
  s.spin = 0;
  s.stall = 0;
  s.wing = 0;
  s.robot = 0;
  s.springChain = 0;
  s.tap &= TAP_HELD;
  s.blase = 0;
  dropHook(s);
  s.shield = RESPAWN_TICKS + 70;
  s.flags = FLAG_AIR | (itemBtn ? FLAG_ITEM_HELD : 0);
}

/** Fluss (EDGE_RIVER) hier oder in den nächsten SONIC_RIVER_AHEAD Metern – dort gilt Überschall nicht. */
const SONIC_RIVER_AHEAD = 40;
function riverSoon(t: Track, seg: number): boolean {
  if (t.rivers.length === 0 || seg < 0 || seg >= t.total) return false;
  let i = seg;
  for (let m = 0; m <= SONIC_RIVER_AHEAD; m += t.step) {
    if ((t.edge[i] & EDGE_RIVER) !== 0) return true;
    i = t.next[i];
    if (i < 0) return false;
  }
  return false;
}

export function stepKart(s: KartState, cmd: Cmd, env: StepEnv): number {
  const t = TRACK;
  let ev = 0;
  const mod = env.mod ?? MOD_NONE;
  // Mondscheinfahrt: dieselbe Physik wie auf der Mondbasis, nur überall (und dort noch leichter).
  const grav = t.gravity * (mod === MOD_MOON ? MOON_GRAVITY : 1);
  // Überschall: mehr Höchsttempo, Schub und Beschleunigung (Trampoline und Sprünge des Roboters bleiben, wie sie sind).
  // Auf dem Fluss und kurz davor nicht: Die Flöße sind auf das gewöhnliche Tempo bemessen, schneller schießt man darüber hinaus.
  const sonic = mod === MOD_SONIC && !riverSoon(t, s.seg);
  const speedF = env.speedFactor * (sonic ? SONIC_SPEED : 1);

  // --- Trampolin: Zeit seit dem letzten Federn und der Drift-Druck fürs Timing ---
  // (Vor allen Sonderfällen – auch am Drachen oder im Neuaufsetzen gilt ein gehaltener Knopf nie als frisch.)
  if (s.spring > 0 && ++s.spring > SPRING_MEMORY) {
    s.spring = 0;
    s.springKind = 0;
  }
  // Zirkuskanone: Zeit seit dem Schuss.
  if (s.shot > 0 && ++s.shot > SHOT_MEMORY) s.shot = 0;
  stepTap(s, (cmd.buttons & BTN_DRIFT) !== 0);

  // --- Zeitgeber ---
  if (s.boost > 0) s.boost--;
  if (s.shield > 0) s.shield--;
  if (s.guard > 0) s.guard--;
  if (s.stall > 0) s.stall--;
  if (s.flat > 0) s.flat--;
  // Bohrer: wird gerade eingesteckt (der Host setzt ihn ab, sobald der Zähler auf 0 springt).
  if (s.plant > 0) s.plant--;
  // Enterhaken: Die Zeit läuft (Schwingen, Flug, Zug). Wer nicht mehr fahren darf (im Ziel), lässt ihn fallen.
  if (s.hook > 0) {
    if (env.canDrive) s.hook++;
    else dropHook(s);
    // Hängt er an einem Kart, läuft das Ziel mit dessen Tempo die Strecke entlang weiter (der Host setzt es jeden Tick neu).
    if (s.hook > HOOK_SWING_TICKS && s.hookAim >= 0 && s.aimV !== 0 && s.aimSeg < t.total) {
      s.aimX += t.tx[s.aimSeg] * s.aimV * DT;
      s.aimZ += t.tz[s.aimSeg] * s.aimV * DT;
      s.aimSeg = projectOnTrack(t, s.aimX, s.aimZ, s.aimSeg).seg;
    }
  }
  // Get Gold: ausgetrunken – eine Größe aus dem Ring endet hier (Gold hat Vorrang; solange es läuft, wirkt kein Ring).
  if (s.gold > 0) {
    s.gold--;
    if (s.gold === GOLD_TICKS) s.size = 0;
  }
  // Dickschiffe: Alle bleiben riesig (wie nach dem orangen Ring im Riesenkinderzimmer) – außer im Gold, das hat Vorrang.
  if (mod === MOD_GIANTS && s.gold === 0) s.size = SIZE_TICKS;
  // Roboter: Verwandeln, Laufen, Satz – spätestens jetzt ist er wieder ein Kart.
  if (s.robot > 0 && ++s.robot > ROBOT_TICKS) s.robot = 0;
  // Autopilot: läuft ab (auch im Schleudern, in der Luft, am Drachen – die Zeit ist die Zeit).
  if (s.auto > 0) s.auto--;
  // Kleber: läuft ab; beim Schützen klappt die Pistole nach dem Schuss wieder ein.
  if (s.glue > 0) s.glue--;
  if (s.glueShot > 0 && ++s.glueShot > GLUE_SHOT_TICKS) {
    s.glueShot = 0;
    s.glueAim = -1;
  }
  // Größe läuft ab – außer in der Abkürzung, die nur diese Größe einlässt (im Mauseloch bleibt man winzig).
  if (s.size !== 0) {
    const k = s.seg < t.total ? t.branchOf[s.seg] : -1;
    if (k < 0 || t.branchOnly[k] !== (s.size > 0 ? 1 : -1)) s.size += s.size > 0 ? -1 : 1;
  }
  const spinning = s.spin > 0;
  if (spinning) s.spin--;
  if (s.roulette > 0) {
    s.roulette--;
    if (s.roulette === 0) {
      s.item = s.nextItem;
      s.nextItem = ITEM_NONE;
      ev |= EV_ITEM_READY;
    }
  }
  const itemBtn = (cmd.buttons & BTN_ITEM) !== 0;

  // --- Nach einem Absturz: das Kart wird über der Strecke abgesetzt ---
  if (s.respawn > 0) {
    s.respawn--;
    dropHook(s);
    s.vx = 0;
    s.vy = 0;
    s.vz = 0;
    s.y = t.py[s.seg] + (s.respawn / RESPAWN_TICKS) * RESPAWN_HEIGHT + (t.boards.length > 0 ? boardLift(t, s.seg, 0, 0, env.time) : 0);
    s.flags = (itemBtn ? FLAG_ITEM_HELD : 0) | (s.respawn > 0 ? FLAG_AIR : 0);
    if (s.respawn === 0) ev |= EV_RESPAWNED;
    return ev;
  }

  // --- Rakete: verwandeln, fliegen, landen ---
  if (s.rocket > 0) return ev | stepRocket(s, itemBtn);

  // --- Abschleppdrache: das Kart hängt am Drachen und wird die Strecke entlanggezogen ---
  if (s.tow > 0 && !env.canDrive) s.tow = 0;
  if (s.tow > 0) {
    s.tow--;
    dropHook(s);
    s.driftDir = 0;
    s.driftCharge = 0;
    s.spin = 0;
    // Gelenkt wird von selbst; die eigene Lenkung verschiebt nur die Spur.
    const nudge = Math.max(-1, Math.min(1, cmd.steer / 127));
    projectOnTrack(t, s.x, s.z, s.seg);
    const ahead = walk(t, proj.seg, Math.round(TOW_LOOK / t.step));
    const room = Math.max(0.5, t.rh[ahead] - 1.5);
    const lane = Math.max(-room, Math.min(room, proj.lat * 0.9 + nudge * 3.5));
    const want = Math.atan2(t.px[ahead] + rightX(t, ahead) * lane - s.x, t.pz[ahead] + rightZ(t, ahead) * lane - s.z);
    s.heading = wrapAngle(s.heading + wrapAngle(want - s.heading) * Math.min(1, 9 * DT));
    const hx = Math.sin(s.heading);
    const hz = Math.cos(s.heading);
    const v = Math.min(V_TOW, Math.max(8, s.vx * hx + s.vz * hz) + TOW_ACCEL * DT);
    s.vx = hx * v;
    s.vz = hz * v;
    s.x += s.vx * DT;
    s.z += s.vz * DT;
    projectOnTrack(t, s.x, s.z, s.seg);
    s.seg = proj.seg;
    let tlat = proj.lat;
    const tside = tlat > 0 ? 1 : -1;
    const tlimit = sideLimit(t, s.seg, tside) - KART_RADIUS;
    if (Math.abs(tlat) > tlimit) {
      const side = tside;
      s.x -= rightX(t, s.seg) * side * (Math.abs(tlat) - tlimit);
      s.z -= rightZ(t, s.seg) * side * (Math.abs(tlat) - tlimit);
      tlat = side * tlimit;
    }
    // Schwebt eine Armlänge über der Fahrbahn – auch über Lücken hinweg.
    const hover = centerHeight(t, s.seg, proj.along) + tlat * bankAt(t, s.seg, proj.along) + heaveAt(t, s.seg, proj.along, env.time) + boardLift(t, s.seg, proj.along, tlat, env.time) + TOW_LIFT;
    s.y += (hover - s.y) * Math.min(1, 7 * DT);
    // Gedämpft folgt das Kart der Fahrbahn; an steilen Anstiegen (Kettenlift, 46 %) blieb es dabei bis zu 1,6 m unter
    // ihr zurück und flog durch Schienen und Boden. Tiefer als knapp über der Fahrbahn darf es nicht hängen.
    if (s.y < hover - TOW_LIFT * 0.3) s.y = hover - TOW_LIFT * 0.3;
    s.vy = 0;
    // Ende: abgelaufen oder mit der Bremse gekappt – aber nie über einem Abgrund.
    const cut = (cmd.buttons & BTN_BRAKE) !== 0 && s.tow < TOW_TICKS - 30;
    if (s.tow === 0 || cut) {
      // Auch kurz vor einer Lücke lässt der Drache nicht los: ohne Anlauf (und ohne Sprungplatte) fiele das Kart hinein.
      let gapSoon = false;
      for (let k = 1, g = s.seg; k <= 26 && !gapSoon; k++) {
        g = t.next[g];
        if (t.edge[g] & EDGE_GAP) gapSoon = true;
      }
      // … und nicht auf schwankenden Pontons: dort käme das Kart mit vollem Zug auf schmalem, nassem Stahl an.
      // … und nicht in der Magnettrommel: Dort könnte er es über einer Deckenplatte absetzen, die gerade abgeschaltet ist.
      // (Auf einem Kippbrett darf er loslassen – nur nicht über einem Steg ohne Bande oder bei einem Loch.)
      const onBoard = t.boards.length > 0 && t.boardOf[s.seg] >= 0 && (t.edge[s.seg] & (EDGE_OPEN_L | EDGE_OPEN_R)) === 0 && t.boardHoleAt[s.seg] === t.boardHoleAt[s.seg + 1];
      if (gapSoon || ((t.edge[s.seg] & (EDGE_FLOAT | EDGE_DRUM)) !== 0 && !onBoard) || groundAt(t, s.seg, proj.along, tlat) === NO_GROUND) s.tow = Math.max(s.tow, 4);
      else {
        s.tow = 0;
        s.boost = Math.max(s.boost, 45);
        ev |= EV_TOW_END;
        // Auf Schienen setzt er es gleich aufs Gleis: In der steilen Wendel der Kristallmine flöge es sonst mit vollem Zug
        // geradeaus davon, ehe die Schiene es fassen kann.
        if ((t.edge[s.seg] & EDGE_RAIL) !== 0) s.y = hover - TOW_LIFT;
      }
    }
    s.flags = FLAG_AIR | (itemBtn ? FLAG_ITEM_HELD : 0);
    return ev;
  }

  // --- Enterhaken: Der Haken sitzt – das Kart zieht sich an der Leine die Strecke entlang zum Ziel ---
  // (In und vor einer Flugstrecke fasst er gar nicht erst: Die Leine ist los, das Kart fährt bzw. gleitet einfach weiter.)
  if (s.hook === HOOK_LATCH + 1 && hookAhead(t, s.seg, 0) >= 2) dropHook(s);
  if (s.hook > HOOK_LATCH) return ev | stepHook(s, cmd, env, itemBtn);

  // --- Seifenblase (Seifenwerk): eingeschlossen schwebt das Kart seinen festen Weg entlang ---
  if (s.blase > 0) return ev | stepBlase(s, cmd, env, spinning);

  // --- Schiene (Achterbahn-Rummel): das Kart sitzt auf einer Schiene und rollt wie ein Achterbahnwagen ---
  // Bergab schießt es los, bergauf verliert es Schwung, den Lifthügel zieht die Kette hinauf. Lenken wechselt die
  // Schiene; herunterfallen kann man nicht. Wer (nach einem Satz) hoch über der Schiene fliegt, landet erst.
  if (t.rails.length > 0 && (t.edge[s.seg] & EDGE_RAIL) !== 0) {
    const size = s.gold > 0 ? 0 : s.size;
    railProject(t, s.x, s.z, s.seg, env.time, size);
    const seg = proj.seg;
    const rail = railOf(t, seg);
    if (rail && s.y <= centerHeight(t, seg, proj.along) + proj.lat * bankAt(t, seg, proj.along) + RAIL_CATCH && Math.abs(proj.lat) <= t.wh[seg] + 1) {
      // Auf der Schiene ist man ein Kart (ein Roboter, der darauf landet, ist es wieder).
      s.robot = 0;
      const canSteer = env.canDrive && !spinning;
      const steer = canSteer ? Math.max(-1, Math.min(1, cmd.steer / 127)) : 0;
      // Welche Schiene: die nächste – mit Lenkeinschlag die Nachbarschiene in Lenkrichtung.
      let lane = 0;
      for (let i = 1; i < rail.lanes.length; i++) if (Math.abs(rail.lanes[i] - proj.lat) < Math.abs(rail.lanes[lane] - proj.lat)) lane = i;
      if (steer > RAIL_STEER) lane = Math.min(rail.lanes.length - 1, lane + 1);
      else if (steer < -RAIL_STEER) lane = Math.max(0, lane - 1);
      const shift = Math.max(-RAIL_SHIFT * DT, Math.min(RAIL_SHIFT * DT, rail.lanes[lane] - proj.lat));
      const lat = proj.lat + shift;
      // Tempo entlang der Schiene.
      let v = s.vx * t.tx[seg] + s.vz * t.tz[seg];
      const slope = (t.py[t.next[seg]] - t.py[seg]) / t.step;
      let a = -RAIL_G * slope - RAIL_ROLL - RAIL_DRAG * v * v;
      if (canSteer && (cmd.buttons & BTN_GAS) !== 0 && s.stall === 0 && v < RAIL_VGAS) a += RAIL_GAS;
      if (canSteer && (cmd.buttons & BTN_BRAKE) !== 0) a -= RAIL_BRAKE;
      if (s.boost > 0) a += RAIL_BOOST;
      if (spinning) a -= 5;
      v += a * DT;
      for (const l of rail.lifts) {
        // Mit Schub läuft die Kette schneller: Auf dem Lifthügel zahlt sich der Takt der Schubmagnete aus.
        const pull = s.boost > 0 ? l[2] * LIFT_BOOST : l[2];
        if (seg >= l[0] && seg <= l[1] && v < pull) v = Math.min(pull, Math.max(v, 0) + RAIL_CHAIN * DT);
      }
      for (const b of rail.brakes) if (seg >= b[0] && seg <= b[1] && v > b[2]) v = Math.max(b[2], v - RAIL_TRIM * DT);
      // Schubmagnet: zieht er gerade und liegt er auf dieser Schiene, schiebt er an.
      if (env.canDrive) {
        for (const p of t.pulses) {
          if (p.kind !== PULSE_KICK || Math.abs(lat - p.lat) > KICK_HALF || pulseCycle(p, env.time) >= p.on) continue;
          if (Math.abs((s.x - p.x) * t.tx[p.seg] + (s.z - p.z) * t.tz[p.seg]) > p.radius || Math.abs(segDelta(t, p.seg, seg)) > p.radius + 2) continue;
          if (s.boost < KICK_TICKS - 8) {
            // Der Ruck kommt einmal – beim Auffahren auf den Magneten; solange man über ihm ist, hält er den Schub.
            if (s.boost < 6) {
              v += KICK_SPEED;
              ev |= EV_PAD;
            }
            s.boost = KICK_TICKS;
          }
        }
      }
      v = Math.max(env.canDrive ? RAIL_VMIN : 0, Math.min(RAIL_VMAX, v));
      if (!env.canDrive) v = 0;
      s.x += t.tx[seg] * v * DT;
      s.z += t.tz[seg] * v * DT;
      railProject(t, s.x, s.z, seg, env.time, size);
      const seg1 = proj.seg;
      // Seitlich genau auf die Spur (in Kurven wandert sie sonst).
      s.x += rightX(t, seg1) * (lat - proj.lat);
      s.z += rightZ(t, seg1) * (lat - proj.lat);
      s.seg = seg1;
      s.y = centerHeight(t, seg1, proj.along) + lat * bankAt(t, seg1, proj.along);
      s.vy = 0;
      s.vx = t.tx[seg1] * v;
      s.vz = t.tz[seg1] * v;
      // Die Nase folgt der Schiene – beim Wechsel schwenkt sie ein wenig mit.
      s.heading = wrapAngle(trackHeading(t, seg1) - Math.atan2(shift / DT, Math.max(9, v)) * 0.8);
      s.driftDir = 0;
      s.driftCharge = 0;
      s.draft = 0;
      // Items gehen auch auf der Schiene (der Schub wirkt über s.boost, der Drache zieht im nächsten Schritt).
      if (itemBtn && (s.flags & FLAG_ITEM_HELD) === 0 && canSteer && s.item !== ITEM_NONE) ev |= useItem(s, false, true);
      s.flags = itemBtn ? FLAG_ITEM_HELD : 0;
      return ev;
    }
  }

  const wasAir = (s.flags & FLAG_AIR) !== 0;
  const drive = env.canDrive && !spinning;
  const steer = drive ? Math.max(-1, Math.min(1, cmd.steer / 127)) : 0;
  // Bleifuß: Das Gas klemmt, die Bremse greift nicht – nur aus dem Stand geht es noch rückwärts (sonst bliebe man an der
  // Bande hängen).
  const leadfoot = mod === MOD_LEADFOOT;
  const gas = drive && (leadfoot || (cmd.buttons & BTN_GAS) !== 0);
  const brake = drive && (cmd.buttons & BTN_BRAKE) !== 0 && (!leadfoot || s.vx * Math.sin(s.heading) + s.vz * Math.cos(s.heading) < 1.5);
  const driftBtn = drive && (cmd.buttons & BTN_DRIFT) !== 0;
  const wasOffroad = (s.flags & FLAG_OFFROAD) !== 0;
  const ch = CHARACTERS[s.char] ?? CHARACTERS[0];
  // Get Gold: etwas schneller, kein Bremsen neben der Fahrbahn und auf langsamem Grund (Sand, Schnee, hohes Gras).
  const golden = goldOn(s);
  const big = !golden && s.size > 0;
  const small = !golden && s.size < 0;

  // Boden an der alten Stelle: Bezug für Steigung und für Stufen.
  const x0 = s.x;
  const z0 = s.z;
  const y0 = s.y;
  projectOnTrack(t, x0, z0, s.seg);
  if (t.gates.length > 0) entryShut(t, x0, z0, s.seg, env.time, s.gold > 0 ? 0 : s.size);
  const seg0 = proj.seg;
  const lat0 = proj.lat;
  const along0 = proj.along;
  // (Auf Pontons zählt der Seegang mit – und zwar der vom vorigen Tick: so steckt in der Höhenänderung
  // auch die Bewegung des Pontons selbst, und das Kart hebt ab, wenn er unter ihm wegsackt.)
  let g0 = groundNow(t, seg0, along0, lat0, env.time - 1);
  // Wagendach unter dem Kart (Wüstenexpress): Es ist der Boden – und nimmt mit, was auf ihm steht.
  let carryX = 0;
  let carryZ = 0;
  let carryTurn = 0;
  if (t.roofed) {
    const r0 = roofUnder(t, x0, y0, z0, seg0, env.time - 1);
    if (r0 !== NO_GROUND && roofVehicle !== null && (r0 > g0 || g0 === NO_GROUND)) {
      g0 = r0;
      carryX = roofVx;
      carryZ = roofVz;
      carryTurn = roofTurn;
    }
  }
  // Plattform des Raupentransporters (Startrampe): ebenso Boden, der mitnimmt.
  if (t.crawler) {
    const d0 = crawlerDeck(t, x0, y0, z0, env.time - 1);
    if (d0 !== NO_GROUND && (d0 > g0 || g0 === NO_GROUND)) {
      g0 = d0;
      carryX = crawlerVx;
      carryZ = crawlerVz;
    }
  }

  let fx = Math.sin(s.heading);
  let fz = Math.cos(s.heading);
  let vf = s.vx * fx + s.vz * fz;

  // --- Drift beginnen oder beenden ---
  if (s.driftDir !== 0) {
    if (!driftBtn || vf < DRIFT_MIN_SPEED * 0.6) {
      // Nur wer die Taste loslässt, bekommt den Mini-Turbo. Wer zu langsam wird, verliert ihn.
      const stage = turboStage(s.driftCharge, s.char);
      if (drive && !driftBtn && stage > 0) {
        s.boost = Math.max(s.boost, TURBO_TICKS[stage - 1]);
        ev |= EV_TURBO;
      }
      s.driftDir = 0;
      s.driftCharge = 0;
    }
  } else if (driftBtn && !wasAir && s.robot === 0 && vf > DRIFT_MIN_SPEED && Math.abs(steer) > 0.2) {
    s.driftDir = steer > 0 ? 1 : -1;
    s.driftCharge = 0;
    ev |= EV_DRIFT_START;
  }

  // --- Lenken ---
  // Langsam: fester kleinster Wendekreis. Schnell: begrenzt durch die Haftung.
  const v = Math.abs(vf);
  // Untergrund: Sand, Schotter und Co. halten weniger, Fels und Stadtasphalt mehr.
  // (Schmierseife: Jeder Untergrund fährt sich wie blankes Eis.)
  const ground = mod === MOD_SOAP ? SOAP_GROUND : (SURFACES[t.surf[seg0]] ?? SURFACES[0]);
  const turnDir = s.driftDir !== 0 ? s.driftDir : steer > 0 ? 1 : steer < 0 ? -1 : 0;
  // Tauchen: unter dem Meeresspiegel einer Tauchstrecke trägt das Wasser (siehe mechanics.ts).
  const diving = t.deep[seg0] !== 0 && y0 < t.sea;
  // Die Steilkurve gibt nur beim normalen Lenken mehr Halt (man kommt schneller herum). Im Drift dreht das Kart immer
  // im Verhältnis zum Halt – mit dem Zuschlag drehte es dort fast doppelt so eng und fuhr in die Innenbande.
  // (Und nur so viel, wie man einlenkt: Ein Tipp aufs Lenkrad lenkt in der Steilkurve so fein wie auf der Geraden, erst
  // voller Einschlag holt den ganzen Zuschlag – vorher drehte schon leichtes Lenken dort fast doppelt so stark.)
  const banked = wasAir || turnDir === 0 || s.driftDir !== 0 ? 1 : 1 + (bankGrip(t, seg0, turnDir) - 1) * Math.abs(steer);
  const hold = A_LAT * ch.grip * (golden ? GOLD_GRIP : big ? BIG_GRIP : small ? SMALL_GRIP : 1) * (ground.turn ?? ground.grip) * (diving ? DIVE_GRIP : 1) * banked;
  // Gleitflug: über einer Flugstrecke trägt die Luft (siehe mechanics.ts) – und überall, solange der Gleiter die Flügel ausbreitet
  // (nicht unter Wasser: dort trägt das Wasser).
  const winged = wasAir && s.wing > 0 && !diving;
  const gliding = wasAir && ((t.edge[seg0] & EDGE_GLIDE) !== 0 || winged);
  const yawMax = gliding ? GLIDE_YAW : (v < 0.3 ? 0 : Math.min(v / R_MIN, hold / v)) * (wasAir ? (diving ? DIVE_STEER : grav < 1 ? LOWG_STEER : AIR_STEER) : 1);
  let yaw: number;
  if (s.driftDir !== 0) {
    // Im Drift dreht das Kart immer in Driftrichtung; die Lenkung wählt nur
    // zwischen weitem und engem Bogen. Eng hineinlenken lädt schneller.
    const into = steer * s.driftDir;
    yaw = s.driftDir * yawMax * (DRIFT_WIDE + ((DRIFT_TIGHT - DRIFT_WIDE) * (into + 1)) / 2);
    if (!wasAir) {
      // Auf losem Grund lädt der Mini-Turbo schneller: in einem Teil der Ticks zählt er doppelt.
      // (Welche Ticks, hängt nur vom Stand der Ladung ab – so rechnet jedes Gerät gleich.)
      const extra = ground.charge > 0 && (s.driftCharge * 7) % 20 < ground.charge * 20 ? 1 : 0;
      s.driftCharge = Math.min(255, s.driftCharge + (into > 0.35 ? 2 : 1) + extra);
    }
  } else {
    yaw = steer * yawMax * (vf < 0 ? -1 : 1);
  }
  s.heading = wrapAngle(s.heading - yaw * DT);
  // Kugel im Satz: in die Fahrtrichtung der Strecke unter dem Landepunkt drehen – so fährt man nach der Landung geradeaus weiter.
  if (wasAir && s.robot > ROBOT_LEAP_AT) {
    const fly = Math.max(0, (s.vy + Math.sqrt(Math.max(0, s.vy * s.vy + 2 * GRAVITY * grav * 0.5))) / (GRAVITY * grav));
    const land = walk(t, seg0, Math.round((Math.hypot(s.vx, s.vz) * fly) / t.step));
    const want = trackHeading(t, land);
    s.heading = wrapAngle(s.heading + wrapAngle(want - s.heading) * Math.min(1, ROBOT_ALIGN * DT));
  }
  fx = Math.sin(s.heading);
  fz = Math.cos(s.heading);
  const rx = -fz;
  const rz = fx;

  vf = s.vx * fx + s.vz * fz;
  let vl = s.vx * rx + s.vz * rz;
  if (!wasAir) {
    // --- Haftung: die Fahrtrichtung folgt der Blickrichtung ---
    // Der seitliche Anteil wird nicht weggebremst, sondern in Fahrtrichtung
    // umgelenkt. So kostet Kurvenfahren kein Tempo ("griffig"), und im Drift
    // (geringe Haftung) rutscht das Heck sichtbar nach außen.
    const speed = Math.hypot(vf, vl);
    // Auf losem Grund rutscht das Kart länger quer, bevor es wieder spurt.
    const grip = (s.driftDir !== 0 ? GRIP_DRIFT : spinning ? 2.5 : GRIP) * ground.grip * ground.grip * (diving ? DIVE_GRIP : 1);
    vl *= Math.exp(-grip * DT);
    vf = (vf < 0 ? -1 : 1) * Math.sqrt(Math.max(0, speed * speed - vl * vl));

    // --- Beschleunigen und Bremsen ---
    const boosting = s.boost > 0;
    let vmax = V_MAX * speedF * ch.vmax * (golden ? Math.max(1, ground.speed) : ground.speed) * (golden ? GOLD_VMAX : big ? BIG_VMAX : small ? SMALL_VMAX : 1);
    // Neben der Fahrbahn bremst es – außer mit Get Gold.
    const rough = wasOffroad && !golden;
    if (boosting) vmax = V_BOOST * speedF;
    else if (rough) vmax *= ch.offroad;
    if (s.stall > 0) vmax *= STALL_FACTOR;
    if (s.flat > 0) vmax *= FLAT_FACTOR;
    if (diving) vmax *= DIVE_SPEED;
    // Flut: wo die Fahrbahn unter Wasser steht, bremst es – je tiefer, desto mehr.
    if (t.tide && t.tidal[seg0]) {
      const depth = tideLevel(t.tide, env.time) - y0;
      if (depth > WATER_FROM) {
        vmax *= waterFactor(depth);
        if (vf > vmax + 2) vf -= 24 * DT;
        if (((env.time % 10) + 10) % 10 === 0 && v > 4) ev |= EV_SPLASH;
      }
    }
    // Aus dem Windschatten ausgeschert: kurz mehr Tempo – aber nur auf dem Gas, die Bremse bleibt die Bremse.
    if (s.draft >= DRAFT_PULL_FROM && !boosting) vmax *= DRAFT_PULL;
    // Schwebeband: Wer auf einer Magnetlinie fährt, wird mitgezogen.
    if (!boosting && t.bands.length > 0 && (t.edge[seg0] & EDGE_BAND) !== 0 && onBandLine(t, seg0, along0, lat0, env.time)) vmax *= BAND_LINE_PULL;
    // Lava auf der Fahrbahn: zäh wie Teer.
    if (t.floods.length > 0) {
      const lava = lavaAt(t, seg0, env.time);
      if (lava > FLOOD_FROM) {
        vmax *= 1 - LAVA_DRAG * lava;
        if (vf > vmax + 2) vf -= 30 * DT;
        if (((env.time % 24) + 24) % 24 === 0) ev |= EV_BURN;
      }
    }
    // Steigung in Fahrtrichtung: s.vy ist am Boden die Geschwindigkeit, mit der das Kart dem Hang folgt.
    const slope = Math.max(-0.3, Math.min(0.3, s.vy / Math.max(6, v)));
    vmax *= 1 - slope * SLOPE_EFFECT * (ground.slope ?? 1) * (vf < 0 ? -1 : 1);

    if (!env.canDrive) {
      // Countdown oder Ziel: zügig zum Stehen kommen.
      const d = BRAKE * 0.5 * DT;
      vf = vf > d ? vf - d : vf < -d ? vf + d : 0;
      vl *= 0.9;
    } else if (spinning) {
      const d = 16 * DT;
      vf = vf > d ? vf - d : vf < -d ? vf + d : 0;
    } else if (boosting && !brake) {
      // Schub wirkt auch ohne Gas – aber die Bremse geht vor (sonst schiebt ein Mini-Turbo ins Heck des Busses).
      if (vf < vmax) vf = Math.min(vmax, vf + BOOST_ACCEL * DT);
      else vf = Math.max(vmax, vf - 10 * DT);
    } else if (gas && !brake) {
      if (vf < vmax) vf = Math.min(vmax, vf + ACCEL * (sonic ? SONIC_ACCEL : 1) * ch.accel * (golden ? GOLD_ACCEL : big ? BIG_ACCEL : small ? SMALL_ACCEL : 1) * (golden ? Math.max(1, ground.accel) : ground.accel) * (diving ? DIVE_ACCEL : 1) * (1 - (0.75 * Math.max(0, vf)) / vmax) * DT);
      else vf = Math.max(vmax, vf - (rough ? 34 : 10) * DT);
    } else if (brake) {
      if (vf > 0.4) vf = Math.max(0, vf - BRAKE * ground.brake * DT);
      else vf = Math.max(-V_REVERSE, vf - 16 * DT);
    } else {
      // Auf glattem Grund (Eis) rollt das Kart länger aus.
      const d = ((rough ? COAST + 12 : COAST) * Math.min(1, ground.brake * 2) + (diving ? DIVE_COAST : 0)) * DT;
      vf = vf > d ? vf - d : vf < -d ? vf + d : 0;
    }
  }

  if (gliding) {
    // Die Flugrichtung folgt der Nase weich; das Tempo pendelt sich auf Reisetempo ein (mit Schub darüber).
    const speed = Math.hypot(vf, vl);
    vl *= Math.exp(-GLIDE_GRIP * DT);
    vf = (vf < 0 ? -1 : 1) * Math.sqrt(Math.max(0, speed * speed - vl * vl));
    const cruise = (s.boost > 0 ? V_BOOST : (winged ? WING_SPEED : GLIDE_SPEED) * ch.vmax) * speedF * (s.stall > 0 ? STALL_FACTOR : 1);
    if (env.canDrive && !spinning) vf += Math.max(-GLIDE_ACCEL * DT, Math.min(GLIDE_ACCEL * DT, cruise - vf));
  }
  s.vx = fx * vf + rx * vl;
  s.vz = fz * vf + rz * vl;
  s.x += s.vx * DT;
  s.z += s.vz * DT;
  // Förderband: der Boden nimmt das Kart mit. Zu den Rändern hin läuft die Wirkung aus (siehe BELT_EDGE).
  if ((!wasAir || diving) && t.belts.length > 0) {
    let carry = 0;
    let push = 0;
    for (const b of t.belts) {
      if (seg0 < b.first || seg0 >= b.first + b.count) continue;
      // Ein Band wirkt nur am Boden, eine Strömung auch im Schweben – aber nur unter Wasser.
      if (b.swim ? !diving : wasAir) continue;
      const side = Math.min(lat0 - b.lat0, b.lat1 - lat0) / BELT_EDGE;
      if (side <= 0) continue;
      // Lage längs des Bands in Metern ab seinem Anfang
      const u = (seg0 - b.first) * t.step + along0;
      const ends = Math.min(u + t.step * 0.5, b.count * t.step - u - t.step * 0.5) / BELT_RAMP;
      if (ends <= 0) continue;
      const k = Math.min(1, side) * Math.min(1, ends);
      carry += b.along * k;
      push += b.across * k;
    }
    if (carry !== 0 || push !== 0) {
      s.x += (t.tx[seg0] * carry + rightX(t, seg0) * push) * DT;
      s.z += (t.tz[seg0] * carry + rightZ(t, seg0) * push) * DT;
    }
  }

  // Wagendach: der Zug nimmt mit, was auf ihm steht – wie ein Laufband, nur dass es selbst über die Strecke fährt.
  if (!wasAir && (carryX !== 0 || carryZ !== 0)) {
    s.x += carryX * DT;
    s.z += carryZ * DT;
    // In der Kurve dreht sich der Wagen – und mit ihm, was auf ihm steht (Nase und Fahrt).
    if (carryTurn !== 0) {
      const a = carryTurn * DT;
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      const vx = s.vx;
      s.vx = vx * cos + s.vz * sin;
      s.vz = -vx * sin + s.vz * cos;
      s.heading = wrapAngle(s.heading + a);
    }
  }

  // Drehscheibe (Uhrturm): Das Zahnrad dreht sich unter dem Kart und nimmt es mit – Lage, Fahrt und Blickrichtung drehen
  // um seine Achse (wie auf dem Wagendach im Bogen, nur um einen festen Punkt). Wer springt, bleibt in der Luft, wo er ist.
  if (!wasAir && t.turntables.length > 0) {
    const k = turntableUnder(t, x0, y0, z0);
    if (k >= 0) {
      const tt = t.turntables[k];
      const a = turnAngle(tt, env.time, t.clock) - turnAngle(tt, env.time - 1, t.clock);
      if (a !== 0) {
        const cos = Math.cos(a);
        const sin = Math.sin(a);
        const dx = s.x - tt.x;
        const dz = s.z - tt.z;
        s.x = tt.x + dx * cos - dz * sin;
        s.z = tt.z + dx * sin + dz * cos;
        const vx = s.vx;
        s.vx = vx * cos - s.vz * sin;
        s.vz = vx * sin + s.vz * cos;
        s.heading = wrapAngle(s.heading - a);
      }
    }
  }

  // Schwebeband an der Wand: Die Kurve, die man im Bild nicht sieht, fährt das Band selbst – es dreht Nase und Fahrt mit
  // (wie das Wagendach im Bogen). Geradeaus im Bild heißt dann: Lenkrad gerade, man bleibt in seiner Spur. Auch bei einem
  // Hüpfer über eine Kuppe: Die Luft über dem Band ist im Bild mitgedreht – sonst landete man schief und triebe nach außen.
  if ((t.edge[seg0] & EDGE_TWIST) !== 0) {
    const a = -twistYaw(t, seg0, along0, lat0, s.vx, s.vz) * DT;
    if (a !== 0) {
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      const vx = s.vx;
      s.vx = vx * cos + s.vz * sin;
      s.vz = -vx * sin + s.vz * cos;
      s.heading = wrapAngle(s.heading + a);
    }
  }

  // Fluss: das Floß nimmt mit, was auf ihm steht – flussab, mit dem Tempo seiner Bahn.
  if (!wasAir && (t.edge[seg0] & EDGE_RIVER) !== 0) {
    const lane = raftLane(t, seg0, along0, lat0, env.time);
    if (lane) {
      s.x += t.tx[seg0] * lane.speed * DT;
      s.z += t.tz[seg0] * lane.speed * DT;
    }
  }

  // Hängebrücke (Baumkronenpfad): Sie pendelt quer – wer auf ihr steht, pendelt mit (wie auf einem Förderband, das hin
  // und her läuft). Wer springt, bleibt in der Luft, wo er ist.
  if (t.swaying && !wasAir && t.floatA[seg0] >= 0) {
    const d = swayAt(t, seg0, along0, env.time) - swayAt(t, seg0, along0, env.time - 1);
    s.x += rightX(t, seg0) * d;
    s.z += rightZ(t, seg0) * d;
  }

  // Böe: schiebt quer, am Boden wie in der Luft. Im Windschatten und an den Enden ihres Bereichs läuft sie aus.
  if (t.winds.length > 0 && env.canDrive) {
    const blow = windPush(t, seg0, along0, lat0, env.time);
    if (blow !== 0) {
      const f = wasAir ? WIND_AIR : 1;
      s.x += rightX(t, seg0) * blow * f * DT;
      s.z += rightZ(t, seg0) * blow * f * DT;
      if (Math.abs(blow) > 1.5 && ((env.time % 20) + 20) % 20 === 0) ev |= EV_WIND;
    }
  }

  // Orkan (Spezialrunde): Die Böe schiebt quer über die Fahrbahn, überall – in der Luft stärker.
  if (mod === MOD_STORM && env.canDrive) {
    const blow = stormPush(env.time);
    if (blow !== 0) {
      const f = wasAir ? STORM_AIR : 1;
      s.x += rightX(t, seg0) * blow * f * DT;
      s.z += rightZ(t, seg0) * blow * f * DT;
      if (Math.abs(blow) > 1.5 && ((env.time % 20) + 20) % 20 === 0) ev |= EV_WIND;
    }
  }

  // Kippbrett: Hangabtrieb – wer auf dem gekippten Brett steht, rutscht zur tiefen Seite (quer zur Fahrbahn, wie in einer
  // Böe; Gegenlenken hilft). Wer springt, bleibt in der Luft, wo er ist.
  if (t.boards.length > 0 && !wasAir && t.boardOf[seg0] >= 0) {
    const pull = boardPull(t, seg0, env.time);
    if (pull !== 0) {
      s.x += rightX(t, seg0) * pull * DT;
      s.z += rightZ(t, seg0) * pull * DT;
    }
  }
  // … und Stahlkugeln: liegend ein Hindernis, rollend ein Treffer.
  if (t.balls.length > 0) ev |= stepBalls(t, s, env.time);

  // --- Strecke: Abschnitt, Bande ---
  projectOnTrack(t, s.x, s.z, s.seg);
  // (Gesperrte Mündung hinter einem Tor, das nur die Einfahrt sperrt: Wer nicht schon drin war, fährt auf der
  // Hauptstrecke, und auf der Seite der Abzweigung – shutSide – hält ihn deren durchlaufende Bande.)
  const shutSide = t.gates.length > 0 ? entryShut(t, s.x, s.z, s.seg, env.time, s.gold > 0 ? 0 : s.size) : 0;
  s.seg = proj.seg;
  let lat = proj.lat;
  let along = proj.along;
  let flags = itemBtn ? FLAG_ITEM_HELD : 0;
  // Wer schon unter die Fahrbahn gefallen ist, stößt nirgends mehr an.
  const sunk = y0 < centerHeight(t, s.seg, along) + lat * bankAt(t, s.seg, along) + heaveAt(t, s.seg, along, env.time) + boardLift(t, s.seg, along, lat, env.time) - STEP_MAX;
  // (Auf einer pendelnden Hängebrücke pendelt das Geländer mit: gemessen wird gegenüber der Brücke.)
  const shift = t.swaying && t.floatA[s.seg] >= 0 ? swayAt(t, s.seg, along, env.time) : 0;
  const side = lat - shift > 0 ? 1 : -1;
  const limit = (side === shutSide ? t.wh[s.seg] : sideLimit(t, s.seg, side)) - KART_RADIUS;
  if (!sunk && Math.abs(lat - shift) > limit) {
    const open = side !== shutSide && (t.edge[s.seg] & (side > 0 ? EDGE_OPEN_R : EDGE_OPEN_L)) !== 0;
    // Trampolin an der Bande: Es ist dort die Bande – und wirft zurück (mechanics.ts „Trampoline“).
    const wk = t.trampolines.length > 0 && side !== shutSide ? trampWallAt(t, s.seg, side) : -1;
    if (wk >= 0) {
      const nx = rightX(t, s.seg) * side;
      const nz = rightZ(t, s.seg) * side;
      const over = Math.abs(lat - shift) - limit;
      s.x -= nx * over;
      s.z -= nz * over;
      lat = shift + side * limit;
      if (trampWall(s, t.trampolines[wk], nx, nz, grav, drive, env.speedFactor) && s.y < y0 + TRAMP_LIFT_OFF) liftOff(s, y0, GRAVITY * grav);
    } else if (!open) {
      const nx = rightX(t, s.seg) * side;
      const nz = rightZ(t, s.seg) * side;
      const over = Math.abs(lat - shift) - limit;
      s.x -= nx * over;
      s.z -= nz * over;
      lat = shift + side * limit;
      flags |= FLAG_WALL;
      const vn = s.vx * nx + s.vz * nz;
      if (vn > 0 && mod === MOD_PINBALL) {
        // Flipperkasten: Die Bande federt – sie wirft mindestens mit PINBALL_KICK zurück, ein harter Aufprall mehr, und es
        // kostet kein Tempo entlang der Bande.
        const out = Math.min(18, Math.max(PINBALL_KICK, vn * PINBALL_GAIN));
        s.vx -= nx * (vn + out);
        s.vz -= nz * (vn + out);
        ev |= EV_WALL;
        s.driftDir = 0;
        s.driftCharge = 0;
      } else if (vn > 0) {
        // Den Anteil in die Bande hinein umkehren (leichtes Abprallen), den Rest
        // entlangrutschen lassen. Streifen kostet wenig, ein Frontalaufprall viel.
        s.vx -= nx * vn * 1.3;
        s.vz -= nz * vn * 1.3;
        const loss = Math.min(0.55, 0.008 + vn * 0.03);
        s.vx *= 1 - loss;
        s.vz *= 1 - loss;
        if (vn > 5) {
          ev |= EV_WALL;
          s.driftDir = 0;
          s.driftCharge = 0;
        }
        // Hilfe: das Kart dreht sich an der Bande von selbst ein Stück in
        // Fahrtrichtung der Strecke, damit man nicht frontal hängen bleibt.
        const turn = wrapAngle(trackHeading(t, s.seg) - s.heading);
        if (Math.abs(turn) < Math.PI / 2) s.heading = wrapAngle(s.heading + turn * 0.08);
      }
    }
  }

  // --- Tor: eine gesperrte Abzweigung ---
  // An der Mündung liegen Abzweigung und Hauptstrecke noch ineinander: dort läuft, solange das Tor zu ist, die
  // Bande der Hauptstrecke einfach durch. (Wer tiefer drin ist, wenn es schließt, kommt noch hinaus.)
  // (Wer Get Gold trinkt oder gold ist, zählt für die Größentore als normal groß – er kommt in keine Größen-Abkürzung.)
  // (Ein Tor, das nur die Einfahrt sperrt, hat oben schon gewirkt: entryShut.)
  const gateSize = s.gold > 0 ? 0 : s.size;
  if (t.gates.length > 0 && gateShut(t, s.seg, env.time, gateSize) && !gateEntryOnly(t, s.seg)) {
    const tw = t.twin[s.seg];
    if (tw >= 0) {
      const nx = rightX(t, tw);
      const nz = rightZ(t, tw);
      const l = (s.x - t.px[tw]) * nx + (s.z - t.pz[tw]) * nz;
      const over = Math.abs(l) - (t.wh[tw] - KART_RADIUS);
      if (over > 0) {
        const sgn = l > 0 ? 1 : -1;
        s.x -= nx * sgn * over;
        s.z -= nz * sgn * over;
        const vn = (s.vx * nx + s.vz * nz) * sgn;
        if (vn > 0) {
          s.vx -= nx * sgn * vn * 1.3;
          s.vz -= nz * sgn * vn * 1.3;
          const loss = Math.min(0.55, 0.008 + vn * 0.03);
          s.vx *= 1 - loss;
          s.vz *= 1 - loss;
          if (vn > 5) {
            ev |= EV_WALL;
            s.driftDir = 0;
            s.driftCharge = 0;
          }
        }
        flags |= FLAG_WALL;
        projectOnTrack(t, s.x, s.z, tw);
        s.seg = proj.seg;
        lat = proj.lat;
        along = proj.along;
      }
    } else if (!gateShut(t, seg0, env.time, gateSize)) {
      s.x = x0;
      s.z = z0;
      s.seg = seg0;
      lat = lat0;
      along = along0;
      if (Math.hypot(s.vx, s.vz) > 5) ev |= EV_WALL;
      s.vx *= -0.3;
      s.vz *= -0.3;
    }
  }

  // --- Aus der Größen-Abkürzung heraus: die Größe hält nur noch kurz (sie kündigt ihr Ende gleich an) ---
  if (s.size !== 0 && seg0 !== s.seg && seg0 < t.total) {
    const k0 = t.branchOf[seg0];
    if (k0 >= 0 && t.branchOnly[k0] !== 0 && t.branchOf[s.seg] !== k0 && Math.abs(s.size) > SIZE_WARN) s.size = s.size > 0 ? SIZE_WARN : -SIZE_WARN;
  }

  // --- Größenring: wer hindurchfährt, schrumpft bzw. wächst (mit Get Gold nicht) ---
  if (t.sizers.length > 0 && s.respawn === 0 && s.gold === 0 && seg0 !== s.seg) {
    for (const z of t.sizers) {
      if (!samePath(t, z.seg, seg0) || !samePath(t, z.seg, s.seg)) continue;
      const before = segDelta(t, seg0, z.seg);
      const after = segDelta(t, s.seg, z.seg);
      if (before < 0 || before > 6 || after >= 0 || after < -6) continue;
      if (lat < z.lat0 || lat > z.lat1) continue;
      s.size = z.grow ? SIZE_TICKS : -SIZE_TICKS;
      break;
    }
  }

  // --- Portal: wer durch einen offenen Rahmen fährt, kommt an dessen Ausgang heraus ---
  // (Gleiche seitliche Lage, gleiches Tempo, Richtung und Höhe über dem Boden wie vorher – nur an anderer Stelle.)
  if (t.portals.length > 0 && s.respawn === 0) {
    for (const p of t.portals) {
      // Durchfahrt: eben noch vor dem Ende des Portal-Abschnitts, jetzt dahinter – auf demselben Weg, in Fahrtrichtung.
      if (seg0 === s.seg || !samePath(t, p.seg, seg0) || !samePath(t, p.seg, s.seg)) continue;
      const before = segDelta(t, seg0, p.seg);
      const after = segDelta(t, s.seg, p.seg);
      if (before < 0 || before > 6 || after >= 0 || after < -6) continue;
      if (lat < p.lat0 || lat > p.lat1 || !portalOpen(p, env.time)) continue;
      const dest = walk(t, p.to, -after - 1);
      const g0 = groundAt(t, s.seg, along, lat);
      const turn = trackHeading(t, dest) - trackHeading(t, s.seg);
      const cos = Math.cos(turn);
      const sin = Math.sin(turn);
      const vx = s.vx;
      // Am Ausgang darf die Fahrbahn schmaler sein: innerhalb der Bande bleiben.
      const room = Math.max(0, t.wh[dest] - KART_RADIUS - 0.2);
      const l = Math.max(-room, Math.min(room, lat));
      s.x = t.px[dest] + t.tx[dest] * along + rightX(t, dest) * l;
      s.z = t.pz[dest] + t.tz[dest] * along + rightZ(t, dest) * l;
      const g1 = groundAt(t, dest, along, l);
      s.y = g1 === NO_GROUND ? t.py[dest] : g1 + (g0 === NO_GROUND ? 0 : Math.max(0, s.y - g0));
      s.vx = vx * cos + s.vz * sin;
      s.vz = -vx * sin + s.vz * cos;
      s.heading = wrapAngle(s.heading + turn);
      s.seg = dest;
      lat = l;
      ev |= EV_PORTAL;
      break;
    }
  }

  // --- Verkehr: fahrende Wände, in die man besser nicht hineinrauscht ---
  // (Wer im Ziel ausgerollt ist oder noch an der Ampel steht, wird in Ruhe gelassen.)
  if (t.crawler && env.canDrive) {
    const cev = stepCrawler(t, s, env.time);
    if (cev !== 0) {
      ev |= cev & ~TRAFFIC_MOVED;
      projectOnTrack(t, s.x, s.z, s.seg);
      s.seg = proj.seg;
      lat = proj.lat;
      along = proj.along;
    }
  }
  if (t.vehicles.length > 0 && env.canDrive) {
    const tev = stepTraffic(t, s, env.time);
    if (tev !== 0) {
      ev |= tev & ~TRAFFIC_MOVED;
      if (tev & TRAFFIC_MOVED) {
        // Das Kart wurde verschoben: Lage auf der Strecke neu bestimmen.
        projectOnTrack(t, s.x, s.z, s.seg);
        s.seg = proj.seg;
        lat = proj.lat;
        along = proj.along;
      }
    }
  } else s.draft = 0;

  // --- Pilzbumper (Flipperhalle, game/flipper.ts): stoßen kräftig ab – wer nur streift, bekommt dazu Schub ---
  if (t.pops.length > 0 && env.canDrive && !sunk) {
    for (const p of t.pops) {
      const dx = s.x - p.x;
      const dz = s.z - p.z;
      const reach = p.radius + KART_RADIUS;
      if (dx * dx + dz * dz >= reach * reach || s.y > p.y + POP_HEIGHT || s.y < p.y - 2) continue;
      const d = Math.sqrt(dx * dx + dz * dz);
      const nx = d > 1e-6 ? dx / d : -t.tz[p.seg];
      const nz = d > 1e-6 ? dz / d : t.tx[p.seg];
      s.x = p.x + nx * reach;
      s.z = p.z + nz * reach;
      const speed = Math.hypot(s.vx, s.vz);
      const vn = s.vx * nx + s.vz * nz;
      const out = Math.max(POP_KICK, -vn * POP_BACK);
      if (vn < out) {
        s.vx += nx * (out - vn);
        s.vz += nz * (out - vn);
      }
      if (-vn < POP_GRAZE * speed && speed > POP_GRAZE_SPEED) {
        // Gestreift: Schub wie von einem Boost-Feld.
        if (s.boost < PAD_TICKS - 8) {
          s.boost = PAD_TICKS;
          ev |= EV_PAD;
        }
      } else {
        // Hart getroffen: Der Drift reißt ab.
        s.driftDir = 0;
        s.driftCharge = 0;
        ev |= EV_LAND;
      }
      projectOnTrack(t, s.x, s.z, s.seg);
      s.seg = proj.seg;
      lat = proj.lat;
      along = proj.along;
    }
  }

  // --- Boden: Stufen, Schwerkraft, Abheben und Landen ---
  // (Wer unter die Fahrbahn gefallen ist, fällt weiter – nur ein Fangnetz darunter fängt ihn.)
  let g = sunk ? (t.trampolines.length > 0 ? netUnder(t, s.seg, lat, y0) : NO_GROUND) : groundNow(t, s.seg, along, lat, env.time);
  if (t.roofed && !sunk) {
    const r = roofUnder(t, s.x, y0, s.z, s.seg, env.time);
    if (r !== NO_GROUND && (r > g || g === NO_GROUND)) g = r;
  }
  if (t.crawler && !sunk) {
    const r = crawlerDeck(t, s.x, y0, s.z, env.time);
    if (r !== NO_GROUND && (r > g || g === NO_GROUND)) g = r;
  }
  if (g > y0 + STEP_MAX) {
    if (g0 > y0 + STEP_MAX) {
      // Schon an der alten Stelle unter der Fahrbahn: weiter fallen.
      g = NO_GROUND;
    } else {
      // Eine Kante höher als eine Stufe (Rückseite einer Schanze, Wand einer
      // Lücke): zurück an die alte Stelle und abprallen.
      s.x = x0;
      s.z = z0;
      s.seg = seg0;
      lat = lat0;
      along = 0;
      if (Math.hypot(s.vx, s.vz) > 5) ev |= EV_WALL;
      s.vx *= -0.25;
      s.vz *= -0.25;
      g = g0;
    }
  }
  if (winged) {
    // Gleiter: Die Zeit läuft; über einer Lücke halten die Flügel, bis wieder Boden darunter ist.
    s.wing--;
    if (s.wing === 0 && g === NO_GROUND) s.wing = 1;
  }
  if (winged && s.vy <= 0 && !(g === NO_GROUND && (t.edge[seg0] & EDGE_GLIDE) !== 0)) {
    // Nach dem Scheitel des Absprungs: Flügel auf, das Kart sinkt nur noch langsam.
    s.vy += (-WING_SINK - s.vy) * Math.min(1, GLIDE_RESPONSE * DT);
    flags |= FLAG_GLIDE;
  } else if (gliding && g === NO_GROUND && s.vy > t.glideRise) {
    // Kraterflug: Wer hinaufgeschossen wurde, fliegt erst ballistisch – der Gleiter öffnet sich kurz vor dem Scheitel.
    s.vy -= GRAVITY * grav * DT;
  } else if (gliding && g === NO_GROUND) {
    // Statt zu fallen, sinkt das Kart langsam – und steigt in einem Aufwind.
    // (Über der Decke und neben dem Korridor trägt kein Aufwind: thermalLift gibt dort 0.)
    const up = thermalLift(t, s.seg, lat, s.x, s.y, s.z);
    let want = up > 0 ? up : -t.glideSink;
    // Neben dem Korridor trägt die Luft nicht mehr.
    const out = Math.abs(lat) - t.wh[s.seg];
    if (out > 0) want = -t.glideSink - Math.min(1, out / GLIDE_EDGE) * GLIDE_DROP;
    // Landeanflug (TrackDef.flight.land): Hoch über der Ideallinie trägt die Luft nicht mehr.
    const high = s.y - t.py[s.seg] - t.glideLand;
    if (high > 0 && up <= 0) want = Math.min(want, -t.glideSink - Math.min(1, high / GLIDE_EDGE) * GLIDE_DROP);
    s.vy += (want - s.vy) * Math.min(1, GLIDE_RESPONSE * DT);
    flags |= FLAG_GLIDE;
    // Schubringe
    if (s.boost < PAD_TICKS - 8) ev |= ringBoost(t, s);
  } else if (diving) {
    // Unter Wasser sinkt das Kart nur langsam: jeder Buckel wird zum weiten Schwebesprung.
    s.vy = Math.max(-DIVE_SINK, s.vy - GRAVITY * DIVE_GRAVITY * DT);
    flags |= FLAG_DIVE;
    // Schubringe hängen auch unter Wasser – erreichbar im Sprung oder über einem Blasenschlot.
    if (wasAir && s.boost < PAD_TICKS - 8) ev |= ringBoost(t, s);
  } else {
    // Geringe Schwerkraft (Mond): langsamer Fall, hohe Sprünge; in der Luft hängen dort Schubringe.
    s.vy -= GRAVITY * grav * DT;
    if (wasAir && t.gravity < 1 && s.boost < PAD_TICKS - 8) ev |= ringBoost(t, s);
  }
  s.y += s.vy * DT;
  if (s.y <= g) {
    if (wasAir && s.vy < -5) ev |= EV_LAND;
    // Wieder Boden unter den Rädern: Flügel zu – und wer als Roboter abgesprungen ist, landet als Kart.
    if (wasAir) {
      s.wing = 0;
      if (s.robot > ROBOT_LEAP_AT) s.robot = 0;
    }
    s.y = g;
    // Am Boden ist die Steiggeschwindigkeit die des Hangs. Endet der Hang
    // (Kuppe, Schanze), nimmt das Kart sie mit und hebt ab.
    // In der Steilkurve steigt der Boden auch, wenn man quer zum Hang hinauffährt oder die Neigung zunimmt – diese
    // Steiggeschwindigkeit nimmt das Kart nicht mit in die Luft (sonst hüpfte es, sobald man aufhört hinaufzulenken oder
    // die Kurve flacher wird). Abheben lassen nur Kuppen und Schanzen der Fahrbahn selbst; bergab folgt es dem Boden.
    const tilt = Math.max(0, Math.min(14, (lat * bankAt(t, s.seg, along) - lat0 * bankAt(t, seg0, along0)) / DT));
    const fall = s.vy;
    s.vy = g0 > NO_GROUND / 2 ? Math.max(-14, Math.min(14, (g - g0) / DT - tilt)) : 0;
    // Flummi: Landungen federn zurück, und in festem Takt hüpft jedes Kart von selbst (die Figuren versetzt).
    if (mod === MOD_BOUNCY && drive && s.rocket === 0 && s.tow === 0) {
      if (wasAir && fall < -3) s.vy = Math.max(s.vy, -fall * BOUNCE_BACK);
      else if (bounceNow(env.time, s.char)) s.vy = Math.max(s.vy, BOUNCE_UP);
      if (s.vy > 2) s.y = g + AIR_EPS * 1.5;
    }
    // Trampolin: Das Tuch federt – auch den Flummi (mechanics.ts „Trampoline“). Sonst ist das hier Boden: Die Kette
    // ist vorbei, und wer in der Luft zu früh gedrückt hat, hat wieder einen Versuch.
    const tk = t.trampolines.length > 0 ? trampLanding(t, s.seg, lat, g) : -1;
    if (tk >= 0) {
      const p = t.trampolines[tk];
      trampBounce(s, p, -fall, grav, drive, env.speedFactor);
      if (p.net !== null) netSwing(t, s, lat - p.lat);
      liftOff(s, g, GRAVITY * grav);
      if (p.island || p.net !== null) trampGuide(t, s, p, grav);
      ev &= ~EV_LAND;
    } else {
      s.springChain = 0;
      if ((s.tap & TAP_STATE) === TAP_SPENT) s.tap &= TAP_HELD;
    }
  }
  // Abheben erst ab einer Handbreit über dem Boden; wer einmal fliegt, fliegt bis zur Berührung.
  const air = s.y > g + AIR_EPS || (wasAir && s.y > g);
  if (air) {
    flags |= FLAG_AIR;
    if (!wasAir) ev |= EV_TAKEOFF;
  }

  // --- Absturz ---
  // (Auf einem Kippbrett gemessen an der Platte, wie sie gerade liegt.)
  if (s.y < t.py[s.seg] + boardLift(t, s.seg, along, lat, env.time) - (t.edge[s.seg] & EDGE_GLIDE ? GLIDE_FALL : t.fallDepth)) {
    respawnKart(s, env.time, itemBtn);
    return ev | EV_FALL;
  }

  const sideOff = Math.abs(lat - (t.swaying && t.floatA[s.seg] >= 0 ? swayAt(t, s.seg, along, env.time) : 0)) - t.rh[s.seg];
  if (!air && sideOff > 0.3) flags |= FLAG_OFFROAD;
  // Der Boden ist Lava (Spezialrunde): Wer deutlich neben die Fahrbahn gerät, verbrennt sich und wird zurückgesetzt wie nach
  // einem Absturz. Im Gold ist man feuerfest. (An Gabelung und Einmündung geht der Boden zur anderen Fahrbahn hin weiter –
  // dort ist keine Lava; ebenso wenig auf Sonderstrecken, LAVA_SKIP.)
  if (
    mod === MOD_LAVA &&
    !air &&
    env.canDrive &&
    sideOff > LAVA_EDGE &&
    (t.edge[s.seg] & (LAVA_SKIP | (lat < 0 ? EDGE_FREE_L : EDGE_FREE_R))) === 0 &&
    !goldOn(s) &&
    s.respawn === 0
  ) {
    respawnKart(s, env.time, itemBtn);
    return ev | EV_FALL | EV_BURN;
  }

  // --- Geysire, Lavabomben, Stampfpressen ---
  for (const p of t.pulses) {
    if (!env.canDrive) break;
    const dy = s.y - p.y;
    if (dy < -1.5 || dy > (p.kind === PULSE_BUBBLE ? 5 : 2.5)) continue;
    const dx = s.x - p.x;
    const dz = s.z - p.z;
    if (p.kind === PULSE_ROD) {
      // Blitzableiter: Solange er geladen ist, steht quer über die Fahrbahn ein Ladefeld – wer hindurchfährt, bekommt Schub.
      // (Der Mast steht bei p.lat neben der Bahn; das Feld reicht über deren ganze Breite.)
      if (Math.abs(dx * t.tx[p.seg] + dz * t.tz[p.seg]) > p.radius || pulseCycle(p, env.time) >= p.on) continue;
      if (Math.abs(dx * rightX(t, p.seg) + dz * rightZ(t, p.seg) + p.lat) > t.wh[p.seg] + 0.5) continue;
      if (s.boost < PAD_TICKS - 8 && s.respawn === 0) {
        s.boost = PAD_TICKS;
        ev |= EV_CHARGE;
      }
      continue;
    }
    if (p.kind === PULSE_AVALANCHE) {
      // Die Lawine läuft als Streifen quer über die ganze Bahn: sie schiebt talwärts und bremst.
      if (Math.abs(dx * t.tx[p.seg] + dz * t.tz[p.seg]) > p.radius || pulseCycle(p, env.time) >= p.on) continue;
      const down = p.lat > 0 ? -1 : 1;
      s.x += rightX(t, p.seg) * down * AVALANCHE_PUSH * DT;
      s.z += rightZ(t, p.seg) * down * AVALANCHE_PUSH * DT;
      s.vx *= AVALANCHE_DRAG;
      s.vz *= AVALANCHE_DRAG;
      s.driftDir = 0;
      s.driftCharge = 0;
      if (((env.time % 12) + 12) % 12 === 0) ev |= EV_SNOW;
      continue;
    }
    if (p.kind === PULSE_PRESS) {
      // Die Platte ist quadratisch, wie gezeichnet – auch unter ihren Ecken wird man geplättet.
      const half = p.radius + KART_RADIUS * 0.5;
      if (Math.abs(dx * t.tx[p.seg] + dz * t.tz[p.seg]) > half || Math.abs(dx * rightX(t, p.seg) + dz * rightZ(t, p.seg)) > half) continue;
    } else {
      const reach = p.radius + KART_RADIUS * 0.6;
      if (dx * dx + dz * dz > reach * reach) continue;
    }
    if (pulseCycle(p, env.time) >= p.on) continue;
    if (p.kind === PULSE_FOAM) {
      // Schaumberg (Seifenwerk): weich – kein Treffer, aber man steckt im Schaum, und das Tempo ist schnell weg.
      s.vx *= FOAM_DRAG;
      s.vz *= FOAM_DRAG;
      s.driftDir = 0;
      s.driftCharge = 0;
      continue;
    }
    if (p.kind === PULSE_BUBBLE) {
      // Der Blasenschlot hebt an: kein Treffer, sondern ein Sprungbrett (solange man in der Säule ist).
      if (s.vy < BUBBLE_LIFT) {
        if ((flags & FLAG_AIR) === 0) {
          // vom Boden lösen (nur einmal – in der Säule hebt dann allein die Geschwindigkeit)
          ev |= EV_BUBBLE;
          s.y += AIR_EPS + 0.05;
          flags |= FLAG_AIR;
        }
        s.vy = BUBBLE_LIFT;
      }
      continue;
    }
    if (p.kind === PULSE_PRESS) {
      // Die Presse plättet: kein Dreher, aber das Kart ist eine Weile flach und langsam.
      const r = flattenKart(s);
      if (r === HIT_BLOCKED) ev |= EV_BLOCK;
      else if (r === HIT_SPIN) ev |= EV_FLAT;
      continue;
    }
    const r = hitKart(s);
    if (r === HIT_BLOCKED) ev |= EV_BLOCK;
    else if (r === HIT_SPIN) {
      ev |= EV_HIT;
      // Der Geysir wirft das Kart hoch, die Sprengladung ein gutes Stück, Bombe und Eiszapfen nur ein wenig.
      s.vy = p.kind === PULSE_VENT ? VENT_LAUNCH : p.kind === PULSE_BLAST ? BLAST_LAUNCH : p.kind === PULSE_FLAME ? FLAME_LAUNCH : 4.5;
      s.y += AIR_EPS + 0.05;
      flags |= FLAG_AIR;
    }
  }

  // --- Orgelwind: Blasen die Pfeifen, trägt ihr Wind (mechanics.ts „Orgelwind“) ---
  // Er hebt bis zum Luftpolster und hält dort (die Schwerkraft ist aufgehoben); wer zu langsam ist, wird nach vorn geschoben.
  if (t.pipes.length > 0 && env.canDrive && s.respawn === 0 && s.rocket === 0 && s.tow === 0) {
    const w = pipeAt(t, s.seg, lat, s.y);
    if (w >= 0 && pipeBlowing(t.pipes[w], env.time)) {
      const p = t.pipes[w];
      const want = Math.max(-PIPE_SINK, Math.min(p.lift, (p.top - s.y) * PIPE_RISE));
      if ((flags & FLAG_AIR) === 0 && want > 1) {
        // vom Boden lösen – dann hebt allein der Wind
        s.y += AIR_EPS + 0.05;
        flags |= FLAG_AIR;
        ev |= EV_TAKEOFF;
      }
      if ((flags & FLAG_AIR) !== 0) {
        s.vy += (GRAVITY * grav + (want - s.vy) * PIPE_GRIP) * DT;
        // In der Säule führt der Wind zur Mitte des Felds – wer schräg hineinkommt, treibt nicht über den Rand hinaus.
        const rx = rightX(t, s.seg);
        const rz = rightZ(t, s.seg);
        const side = s.vx * rx + s.vz * rz;
        const d = (-(lat - p.lat) * PIPE_CENTER - side) * Math.min(1, PIPE_STEADY * DT);
        s.vx += rx * d;
        s.vz += rz * d;
      }
      const ahead = s.vx * t.tx[s.seg] + s.vz * t.tz[s.seg];
      if (ahead < p.carry) {
        const add = Math.min(p.carry - ahead, PIPE_PUSH * DT);
        s.vx += t.tx[s.seg] * add;
        s.vz += t.tz[s.seg] * add;
      }
    }
  }

  // --- Boost-Felder ---
  if (!air && vf > 6 && s.boost < PAD_TICKS - 8) {
    for (const pad of t.pads) {
      if (!samePath(t, pad.seg, s.seg)) continue;
      const d = segDelta(t, pad.seg, s.seg);
      if (d >= 0 && d <= pad.length && Math.abs(lat - pad.lat) < pad.halfWidth + 0.5) {
        s.boost = PAD_TICKS;
        ev |= EV_PAD;
      }
    }
  }

  // --- Zirkuskanone: wer am Boden in den Ladetrichter fährt, fliegt sofort aus der Mündung ---
  // (Auf das Ziel, auf das das Rohr in diesem Tick zeigt – mechanics.ts „Zirkuskanone“.)
  if (t.cannon && env.canDrive && vf > 2 && (!air || (g > NO_GROUND / 2 && s.y - g < 0.6))) {
    const c = t.cannon;
    const d = segDelta(t, s.seg, c.seg);
    if (d > 0 && d <= c.load && t.branchOf[s.seg] < 0 && Math.abs(lat) <= t.wh[s.seg] + 0.5) {
      const a = c.aims[cannonAim(c, env.time)];
      s.x = c.x;
      s.y = c.y;
      s.z = c.z;
      s.seg = c.seg;
      s.vx = a.vx;
      s.vz = a.vz;
      s.vy = cannonLift(a, GRAVITY * grav);
      // (Die Nase zeigt längs der Strecke: Wer seitlich ins Netz geschossen wird, federt von dort geradeaus weiter.)
      s.heading = trackHeading(t, c.seg);
      s.driftDir = 0;
      s.driftCharge = 0;
      s.robot = 0;
      s.springChain = 0;
      s.shot = 1;
      flags |= FLAG_AIR;
      ev |= EV_TAKEOFF;
    }
  }

  // --- Sprungplatten ---
  // Auch wer knapp über der Platte schwebt (nach einem Hüpfer, bei geringer Schwerkraft dauert das), wird erfasst –
  // sonst flöge er ohne Schwung in die Lücke dahinter.
  if ((!air || (g > NO_GROUND / 2 && s.y - g < 1.6 && s.vy < 4)) && vf > 4 && t.launchers.length > 0) {
    for (const l of t.launchers) {
      if (!samePath(t, l.seg, s.seg)) continue;
      const d = segDelta(t, l.seg, s.seg);
      if (d >= 0 && d <= l.length && Math.abs(lat - l.lat) < l.halfWidth + 0.5) {
        s.vy = l.power;
        s.y += AIR_EPS + 0.05;
        flags |= FLAG_AIR;
        ev |= EV_LAUNCH | EV_TAKEOFF;
        break;
      }
    }
  }

  // --- Seifenblase: Wer über das Düsenfeld fährt (oder knapp darüber springt), wird eingeschlossen ---
  // (Die Blase fängt auch ein schleuderndes Kart auf: Das Schleudern ist vorbei, ein Roboter wird wieder ein Kart.)
  if (t.blasen.length > 0 && (!air || (g > NO_GROUND / 2 && s.y - g < 1.5))) {
    const bk = blaseField(t, s.seg, lat);
    if (bk >= 0) {
      s.blase = 1;
      s.blaseK = bk;
      s.spin = 0;
      s.robot = 0;
      s.driftDir = 0;
      s.driftCharge = 0;
      s.springChain = 0;
      flags |= FLAG_AIR;
    }
  }

  // --- Flipperarm (Flipperhalle, game/flipper.ts): Wer im Schlagfeld steht, wenn der Arm im Takt schlägt, fliegt die Rampe
  // hinauf – auf fester Bahn genau zum Landepunkt (bei jeder Schwerkraft gleich weit). Die Nase dreht in die Flugrichtung. ---
  if (t.flippers.length > 0 && drive && g > NO_GROUND / 2 && s.y - g < FLIPPER_REACH && s.vy < 3) {
    for (const f of t.flippers) {
      if (s.seg < f.first || s.seg >= f.first + f.count || !flipperStrikes(f, env.time)) continue;
      flipperShot(t, f, s.x, s.y, s.z, lat, GRAVITY * grav, SHOT);
      s.vx = SHOT.vx;
      s.vy = SHOT.vy;
      s.vz = SHOT.vz;
      s.heading = Math.atan2(SHOT.vx, SHOT.vz);
      s.y += AIR_EPS + 0.05;
      s.driftDir = 0;
      s.driftCharge = 0;
      s.springChain = 0;
      flags |= FLAG_AIR;
      ev |= EV_LAUNCH | EV_TAKEOFF;
      break;
    }
  }

  // --- Stahlkugel (Flipperhalle, game/flipper.ts): rollt nach Fahrplan über das Spielfeld; wer ihr in den Weg gerät, wird
  // mitgerissen und schleudert ---
  if (t.pinballs.length > 0 && env.canDrive) {
    for (const b of t.pinballs) {
      if (!ballAt(b, env.time, ROLL)) continue;
      const dx = s.x - ROLL.x;
      const dz = s.z - ROLL.z;
      const reach = b.radius + KART_RADIUS * 0.8;
      if (dx * dx + dz * dz >= reach * reach || s.y > ROLL.y + b.radius - 0.3 || s.y + 1.2 < ROLL.y - b.radius) continue;
      const d = Math.sqrt(dx * dx + dz * dz);
      const nx = d > 1e-6 ? dx / d : 1;
      const nz = d > 1e-6 ? dz / d : 0;
      s.x = ROLL.x + nx * reach;
      s.z = ROLL.z + nz * reach;
      const push = Math.max(0, ROLL.vx * nx + ROLL.vz * nz) + BALL_SHOVE;
      const vn = s.vx * nx + s.vz * nz;
      if (vn < push) {
        s.vx += nx * (push - vn);
        s.vz += nz * (push - vn);
      }
      const r = hitKart(s);
      if (r === HIT_BLOCKED) ev |= EV_BLOCK;
      else if (r === HIT_SPIN) {
        ev |= EV_HIT;
        s.vy = Math.max(s.vy, BALL_LAUNCH);
        s.y += AIR_EPS + 0.05;
        flags |= FLAG_AIR;
      }
    }
  }

  // --- Kugel: nach kurzem Rollen ein Satz – auf den Landepunkt auf der Strecke zu ---
  // (Mindestens ROBOT_LEAP schnell; vom Boden aus auch nach oben. Wer gerade in der Luft ist, wird nur schneller.)
  if (s.robot === ROBOT_LEAP_AT && drive) {
    const lv = ROBOT_LEAP * env.speedFactor;
    const fwd = Math.max(lv, s.vx * Math.sin(s.heading) + s.vz * Math.cos(s.heading));
    const fly = air ? 0.4 : (2 * ROBOT_JUMP) / (GRAVITY * grav);
    const aim = leapAim(t, s.x, s.z, s.seg, fwd * fly);
    const dx = aim[0] - s.x;
    const dz = aim[1] - s.z;
    const dl = Math.hypot(dx, dz);
    // (Liegt der Punkt nicht grob voraus – rückwärts, quer –, geht der Satz wie früher in Blickrichtung.)
    const ok = dl > 2 && (dx * Math.sin(s.heading) + dz * Math.cos(s.heading)) / dl > 0.5;
    const hx = ok ? dx / dl : Math.sin(s.heading);
    const hz = ok ? dz / dl : Math.cos(s.heading);
    s.vx = hx * fwd;
    s.vz = hz * fwd;
    if (!air) {
      s.vy = Math.max(s.vy, ROBOT_JUMP);
      s.y += AIR_EPS + 0.05;
      flags |= FLAG_AIR;
      ev |= EV_TAKEOFF;
    }
  }

  // --- Item auslösen (bei Tastendruck, nicht beim Halten) ---
  if (itemBtn && (s.flags & FLAG_ITEM_HELD) === 0 && drive && s.item !== ITEM_NONE) {
    const used = useItem(s, air);
    ev |= used;
    if (used & EV_TAKEOFF) flags |= FLAG_AIR;
  }

  s.flags = flags;
  return ev;
}

// --- Seifenblase (Seifenwerk, blasen.ts) -----------------------------------------------------------------------------

/** Die Blase platzt: Das Kart ist frei und fällt (ein kleiner Hüpfer vom Platzen) – die Ringe verfallen. */
export function popBlase(s: KartState): void {
  s.blase = 0;
  s.blaseK &= BLASE_INDEX;
  s.vy = Math.max(s.vy, 1.5);
  s.flags |= FLAG_AIR;
}

/**
 * Ein Schritt in der Blase: Sie gleitet mit festem Tempo die Mittellinie ihres Wegs entlang, die Höhe folgt dem Bogen
 * (blaseHeight), Lenken verschiebt sie quer. Durchflogene Pusteringe merkt sie sich; an der Landung platzt sie, und es
 * gibt den Schub der Ringe. Getroffen (oder an einer Stelle, die nicht auf ihrem Weg liegt – etwa nach einem Platztausch)
 * platzt sie sofort.
 */
function stepBlase(s: KartState, cmd: Cmd, env: StepEnv, spinning: boolean): number {
  const t = TRACK;
  const b = t.blasen[s.blaseK & BLASE_INDEX];
  if (spinning || !b) {
    popBlase(s);
    return 0;
  }
  if (s.blase < 255) s.blase++;
  projectOnTrack(t, s.x, s.z, s.seg);
  const seg0 = proj.seg;
  const m0 = blaseMeters(t, b, seg0, proj.along);
  if (!(m0 > -2 && m0 < b.meters + 2)) {
    popBlase(s);
    return 0;
  }
  const steer = env.canDrive ? Math.max(-1, Math.min(1, cmd.steer / 127)) : 0;
  const room = Math.max(0, t.rh[seg0] - BLASE_MARGIN);
  const lat = Math.max(-room, Math.min(room, proj.lat + steer * BLASE_STEER * DT));
  const x0 = s.x;
  const z0 = s.z;
  const y0 = s.y;
  const speed = b.speed * (1 + BLASE_RING_PUSH * blaseRings(s.blaseK));
  s.x += t.tx[seg0] * speed * DT;
  s.z += t.tz[seg0] * speed * DT;
  projectOnTrack(t, s.x, s.z, seg0);
  const seg = proj.seg;
  s.x += rightX(t, seg) * (lat - proj.lat);
  s.z += rightZ(t, seg) * (lat - proj.lat);
  s.seg = seg;
  const m = blaseMeters(t, b, seg, proj.along);
  const want = blaseHeight(b, m);
  s.y = want > y0 ? Math.min(want, y0 + BLASE_RISE * DT) : want;
  s.vx = (s.x - x0) / DT;
  s.vy = (s.y - y0) / DT;
  s.vz = (s.z - z0) / DT;
  // Die Nase folgt dem Weg; wer lenkt, dreht sie ein wenig mit.
  const head = wrapAngle(trackHeading(t, seg) - steer * 0.22);
  s.heading = wrapAngle(s.heading + wrapAngle(head - s.heading) * Math.min(1, 6 * DT));
  // Pusteringe: Wer beim Durchgang nah genug an der Mitte ist, hat ihn.
  for (let i = 0; i < b.rings.length; i++) {
    const r = b.rings[i];
    if (m < r.m || m - speed * DT >= r.m) continue;
    if (Math.abs(lat - r.lat) <= BLASE_RING_HALF && Math.abs(s.y + 0.6 - r.y) <= BLASE_RING_HALF + 0.6) s.blaseK |= BLASE_RING_BIT << i;
  }
  s.driftDir = 0;
  s.driftCharge = 0;
  s.draft = 0;
  s.springChain = 0;
  // In der Blase gehen keine Items. Wer die Taste hält, löst bei der Landung aus (erst dort zählt der Druck als neu) –
  // so geht auch ein Druck kurz vor der Landung nicht verloren.
  s.flags = FLAG_AIR;
  // Landung: Die Blase platzt, das Kart setzt mit ihrem Tempo auf (mit den Ringen schneller).
  if (m >= b.meters) {
    s.blase = 0;
    s.blaseK &= BLASE_INDEX;
    s.vy = 0;
  }
  return 0;
}

// --- Trampolin ------------------------------------------------------------------------------------------------------

/**
 * Timing (KartState.tap), jeden Schritt: Ein frischer Druck auf Drift (im vorigen Schritt nicht gedrückt) beginnt einen
 * Versuch, sofern keiner offen und keiner verschenkt ist; ein offener Versuch altert und verfällt nach TAP_WINDOW Ticks –
 * in der Luft ist er dann verschenkt (bis zur nächsten Berührung), am Boden einfach vorbei.
 */
function stepTap(s: KartState, held: boolean): void {
  let st = s.tap & TAP_STATE;
  if (st > 0 && st < TAP_SPENT && ++st > TAP_WINDOW + 1) st = (s.flags & FLAG_AIR) !== 0 ? TAP_SPENT : 0;
  if (held && (s.tap & TAP_HELD) === 0 && st === 0) st = 1;
  s.tap = st | (held ? TAP_HELD : 0);
}

/** So weit (m) über dem Tuch hebt das Kart beim Federn ab (über AIR_EPS: es ist in der Luft). */
export const TRAMP_LIFT_OFF = AIR_EPS + 0.01;

/**
 * Abheben vom Tuch (Höhe g): eine Handbreit darüber – und genau so viel langsamer steigend, dass der Sprung so hoch geht
 * und so lange dauert, als höbe es auf dem Tuch ab. (Sonst brächte jede Landung die Handbreit als Fallhöhe mit, und eine
 * Kette schaukelte sich auf.) ga = Fallbeschleunigung (m/s²).
 */
function liftOff(s: KartState, g: number, ga: number): void {
  s.y = g + TRAMP_LIFT_OFF;
  s.vy = Math.sqrt(Math.max(0, s.vy * s.vy - 2 * ga * TRAMP_LIFT_OFF));
}

/** Zählt der Drift-Druck gerade als perfektes Timing? */
export function tapReady(s: KartState): boolean {
  const st = s.tap & TAP_STATE;
  return st > 0 && st <= TAP_WINDOW + 1;
}

/**
 * Was nach dem Federn für beide Arten (Tuch auf der Fahrbahn, an der Bande) gleich ist: Schub nach vorn (push des
 * Trampolins, mit perfektem Timing dazu TRAMP_PUSH bis TRAMP_PUSH_TO und TRAMP_BOOST Ticks Schub), Buchführung.
 */
function springDone(s: KartState, push: number, perfect: boolean, wall: boolean, speedFactor: number): void {
  const h = Math.hypot(s.vx, s.vz);
  let want = h + push;
  if (perfect) want = Math.max(want, Math.min(h + push + TRAMP_PUSH, TRAMP_PUSH_TO * speedFactor + push));
  want = Math.min(want, Math.max(h, V_BOOST * 1.2));
  if (want > h + 1e-6) {
    // In Fahrtrichtung – wer (fast) steht, in Blickrichtung.
    const dx = h > 1 ? s.vx / h : Math.sin(s.heading);
    const dz = h > 1 ? s.vz / h : Math.cos(s.heading);
    s.vx += dx * (want - h);
    s.vz += dz * (want - h);
  } else if (want < h - 1e-6 && h > 1e-6) {
    // Ein weiches Tuch (push < 0, Fangnetz): Es fängt einen Teil des Schwungs ab.
    const f = Math.max(0, want) / h;
    s.vx *= f;
    s.vz *= f;
  }
  if (perfect) s.boost = Math.max(s.boost, TRAMP_BOOST);
  s.spring = 1;
  s.springKind = (perfect ? SPRING_PERFECT : SPRING_HOP) | (wall ? SPRING_WALL : 0);
  s.springChain = Math.min(255, s.springChain + 1);
  // Der Versuch ist genutzt (oder es gab keinen): Für den nächsten Sprung gibt es einen neuen.
  s.tap &= TAP_HELD;
}

/**
 * Trampolin auf der Fahrbahn: Das Kart setzt mit der Fallgeschwindigkeit fall (m/s, positiv nach unten) auf dem Tuch p
 * auf und federt (mechanics.ts: trampOwn, trampOut). grav = Anteil der Schwerkraft; drive = darf fahren (sonst kein Timing).
 */
function trampBounce(s: KartState, p: Trampoline, fall: number, grav: number, drive: boolean, speedFactor: number): void {
  const perfect = drive && tapReady(s);
  const h = Math.hypot(s.vx, s.vz);
  // Abstoßen in Blickrichtung (nicht im Schleudern): Die Flugrichtung dreht bis TRAMP_TURN zur Nase.
  if (s.spin === 0 && h > 1) {
    const turn = Math.max(-TRAMP_TURN, Math.min(TRAMP_TURN, wrapAngle(s.heading - Math.atan2(s.vx, s.vz))));
    const dir = Math.atan2(s.vx, s.vz) + turn;
    s.vx = Math.sin(dir) * h;
    s.vz = Math.cos(dir) * h;
  }
  const own = trampOwn(h, p.power, grav);
  s.vy = trampOut(Math.max(0, fall), own, perfect, trampCap(p.rise, GRAVITY * grav));
  springDone(s, p.push, perfect, false, speedFactor);
}

/** Fangnetz: Beim Federn wirft es quer zu seiner Mitte zurück (off = Abstand von der Mitte, mechanics.ts NET_PULL). */
function netSwing(t: Track, s: KartState, off: number): void {
  const rx = rightX(t, s.seg);
  const rz = rightZ(t, s.seg);
  const across = s.vx * rx + s.vz * rz;
  const want = Math.max(-NET_PULL_MAX, Math.min(NET_PULL_MAX, -off * NET_PULL));
  s.vx += rx * (want - across);
  s.vz += rz * (want - across);
}

/**
 * Trampolin an der Bande (nach außen zeigt (nx, nz)): Das Tuch ist um p.tilt nach hinten geneigt, seine Normale zeigt also
 * zur Fahrbahn und um tilt nach oben. Was in das Tuch hineinläuft (quer zur Bande und, bei geneigtem Tuch, von oben),
 * federt wie auf der Fahrbahn zurück – entlang der Bande bleibt das Tempo. true = es hebt ab.
 */
function trampWall(s: KartState, p: Trampoline, nx: number, nz: number, grav: number, drive: boolean, speedFactor: number): boolean {
  const c = Math.cos(p.tilt);
  const sn = Math.sin(p.tilt);
  const vin = (s.vx * nx + s.vz * nz) * c - s.vy * sn;
  if (vin <= 0.5) return false;
  const perfect = drive && tapReady(s);
  const out = trampOut(vin, p.power * TRAMP_WALL_KICK, perfect, Infinity);
  const d = vin + out;
  s.vx -= nx * d * c;
  s.vz -= nz * d * c;
  s.vy = Math.min(s.vy + d * sn, trampCap(p.rise, GRAVITY * grav));
  // Die Nase dreht halb mit in die neue Richtung – geworfen wird man dorthin, gelenkt bleibt beim Fahrer.
  const h = Math.hypot(s.vx, s.vz);
  if (h > 3) s.heading = wrapAngle(s.heading + wrapAngle(Math.atan2(s.vx, s.vz) - s.heading) * 0.5);
  s.driftDir = 0;
  s.driftCharge = 0;
  springDone(s, p.push, perfect, true, speedFactor);
  return s.vy > 1;
}

/** So viele Schritte rechnet der geführte Absprung einen Flug höchstens voraus (gut drei Sekunden). */
const TRAMP_FLIGHT = 200;

/**
 * Flug ab dem Abheben vom Tuch: Lage (x, y, z) bei Abschnitt seg, Steigen vy, waagerecht (vx, vz) – das bleibt in der Luft,
 * wie man auch lenkt. Schritt für Schritt wie stepKart (ohne Streckenmechanik), bis zur ersten Berührung. true = er endet
 * auf tragendem Boden (Fahrbahn, Tuch, Netz); false = in einer Lücke, mehr als TRAMP_AIM_STEP unter einer Kante oder an
 * der Bande. ga = Fallbeschleunigung (m/s²).
 */
function flightLands(t: Track, x: number, y: number, z: number, seg: number, vx: number, vy: number, vz: number, ga: number): boolean {
  for (let n = 0; n < TRAMP_FLIGHT; n++) {
    const y0 = y;
    x += vx * DT;
    z += vz * DT;
    projectOnTrack(t, x, z, seg);
    seg = proj.seg;
    const side = proj.lat > 0 ? 1 : -1;
    if (Math.abs(proj.lat) > sideLimit(t, seg, side) - KART_RADIUS && (t.edge[seg] & (side > 0 ? EDGE_OPEN_R : EDGE_OPEN_L)) === 0) return false;
    const g = groundAt(t, seg, proj.along, proj.lat);
    if (g !== NO_GROUND && g > y0 + TRAMP_AIM_STEP) return false;
    vy -= ga * DT;
    y += vy * DT;
    if (g !== NO_GROUND && y <= g) return true;
    if (y < t.py[seg] - t.fallDepth) return false;
  }
  return false;
}

/**
 * Flugzeit (s) bis zur Höhe drop unter dem Abheben (negativ: darüber) bei Steigen vy – so, wie stepKart Schritt für Schritt
 * rechnet (erst die Geschwindigkeit, dann die Lage). NaN, wenn der Sprung so hoch nicht kommt.
 */
function flightTime(vy: number, drop: number, ga: number): number {
  const b = vy - (ga * DT) / 2;
  const d = b * b + 2 * ga * drop;
  return d < 0 ? Number.NaN : (b + Math.sqrt(d)) / ga;
}

/** Steigen (m/s), mit dem ein Sprung nach time Sekunden drop Meter unter dem Abheben endet (Umkehrung von flightTime). */
function riseFor(time: number, drop: number, ga: number): number {
  return -drop / time + (ga * (time + DT)) / 2;
}

/** Was an einem Abschnitt trägt: Nummer eines Tuchs, TRAMP_ROAD (Fahrbahn) oder TRAMP_NONE (Lücke). lat: wo man ist. */
const TRAMP_ROAD = -1;
const TRAMP_NONE = -2;
function carrier(t: Track, seg: number, lat: number): number {
  const a = t.trampA[seg] >= 0 && floorCloth(t.trampolines[t.trampA[seg]]) ? t.trampA[seg] : -1;
  const b = t.trampB[seg] >= 0 && floorCloth(t.trampolines[t.trampB[seg]]) ? t.trampB[seg] : -1;
  if (a >= 0 && b >= 0) return Math.abs(lat - t.trampolines[a].lat) <= Math.abs(lat - t.trampolines[b].lat) ? a : b;
  if (a >= 0 || b >= 0) return Math.max(a, b);
  return (t.edge[seg] & EDGE_GAP) !== 0 ? TRAMP_NONE : TRAMP_ROAD;
}
/** Ein Tuch, auf dem man landen soll: auf der Fahrbahn bzw. als Insel – nicht an der Bande, kein Fangnetz. */
function floorCloth(p: Trampoline): boolean {
  return p.wall === 0 && p.net === null;
}

/** Ziele des geführten Absprungs (trampGuide): Wegpunkt-Bereich in Abschnitten ab dem Kart, Träger, Fenster in Metern. */
const AIM_FROM = new Int32Array(16);
const AIM_TO = new Int32Array(16);
const AIM_KIND = new Int32Array(16);
const AIM_COST = new Float64Array(16);
const AIM_D = new Float64Array(16);
const AIM_H = new Float64Array(16);
const AIM_ORDER: number[] = [];
const AIM_SEGS = new Int32Array(1024);

/**
 * Geführter Absprung (mechanics.ts „Trampoline“): nach dem Federn auf einem Tuch über einer Lücke (Insel oder Fangnetz),
 * schon in der Luft. Erst das Mindesttempo längs der Strecke; dann, auf einer Insel, der Flug: Endet er ohnehin auf
 * tragendem Boden, bleibt alles, wie es ist. Sonst wählt das Tuch unter den Zielen voraus (diese Insel weiter vorn, die
 * nächsten, die Fahrbahn hinter der Lücke) das, für das sich das Steigen am wenigsten ändert, und stellt Steigen und
 * Richtung darauf ein – höchstens bis zur Obergrenze der Steighöhe; reicht das nicht, schiebt es so weit nach vorn wie
 * nötig. Jedes Ziel wird vorausgeflogen (flightLands); trägt keins, bleibt der Sprung, wie er war.
 */
function trampGuide(t: Track, s: KartState, p: Trampoline, grav: number): void {
  const ga = GRAVITY * grav;
  const keepSeg = proj.seg;
  const keepLat = proj.lat;
  const keepAlong = proj.along;
  projectOnTrack(t, s.x, s.z, s.seg);
  const seg = proj.seg;
  const lat = proj.lat;
  const along = proj.along;
  // Mindesttempo längs der Strecke: Niemand hüpft über einer Lücke auf der Stelle.
  const tx = t.tx[seg];
  const tz = t.tz[seg];
  const f = s.vx * tx + s.vz * tz;
  if (f < TRAMP_CREEP) {
    s.vx += tx * (TRAMP_CREEP - f);
    s.vz += tz * (TRAMP_CREEP - f);
  }
  if (p.island && s.wing === 0 && !flightLands(t, s.x, s.y, s.z, seg, s.vx, s.vy, s.vz, ga)) guideJump(t, s, p, seg, lat, along, ga);
  proj.seg = keepSeg;
  proj.lat = keepLat;
  proj.along = keepAlong;
}

/**
 * Der Flug von einer Insel endete in der Lücke: auf ein Ziel voraus führen (siehe trampGuide). seg, lat, along: Lage des
 * Karts (along: längs, gegenüber der Mitte des Abschnitts).
 */
function guideJump(t: Track, s: KartState, p: Trampoline, seg: number, lat: number, along: number, ga: number): void {
  const h = Math.hypot(s.vx, s.vz);
  const fwd = s.vx * t.tx[seg] + s.vz * t.tz[seg];
  if (fwd < 1) return;
  // Steigen (wie nach dem Abheben, siehe liftOff): bis zur Obergrenze, und ein Sprung von mindestens TRAMP_AIM_HOP s –
  // außer der gewöhnliche ist kürzer.
  const cap = Math.sqrt(Math.max(0, trampCap(p.rise, ga) ** 2 - 2 * ga * TRAMP_LIFT_OFF));
  const low = Math.min(cap, s.vy, riseFor(TRAMP_AIM_HOP, 0, ga));
  // Bereiche voraus: je Träger (Tuch, Fahrbahn) von wo bis wo (Abschnitte ab dem Kart).
  const look = Math.min(AIM_SEGS.length, Math.round(TRAMP_AIM_LOOK / t.step));
  let n = 0;
  let kind = TRAMP_NONE - 1;
  for (let i = 0, g = seg; i < look; i++, g = t.next[g]) {
    AIM_SEGS[i] = g;
    const k = carrier(t, g, lat);
    if (k !== kind) {
      if (k !== TRAMP_NONE) {
        if (n === AIM_FROM.length) break;
        AIM_FROM[n] = i;
        AIM_KIND[n] = k;
        n++;
      }
      kind = k;
    }
    if (k !== TRAMP_NONE) AIM_TO[n - 1] = i;
    // Die Fahrbahn hinter der Lücke: weit genug gesucht.
    if (k === TRAMP_ROAD && (i - AIM_FROM[n - 1]) * t.step >= TRAMP_AIM_ROAD_END) break;
  }
  const step = t.step;
  const vyNat = s.vy;
  AIM_ORDER.length = 0;
  for (let z = 0; z < n; z++) {
    const from = AIM_FROM[z];
    const to = AIM_TO[z];
    // Ein Fenster, in dem der Sprung enden soll (Meter ab dem Kart; ein Abschnitt reicht eine halbe Länge vor und hinter
    // seine Mitte).
    const head = (from - 0.5) * step - along;
    const tail = (to + 0.5) * step - along;
    let w0: number;
    let w1: number;
    if (AIM_KIND[z] === TRAMP_ROAD) {
      // Fahrbahn: nur die hinter einer Lücke (vor ihr ist man schon vorbei).
      if (from === 0) continue;
      w0 = head + TRAMP_AIM_ROAD;
      w1 = Math.min(tail, head + TRAMP_AIM_ROAD_END);
    } else {
      w0 = from === 0 ? 0.5 : head + TRAMP_AIM_IN;
      w1 = tail - TRAMP_AIM_IN;
    }
    if (w1 < w0) continue;
    const mid = AIM_SEGS[Math.min(look - 1, Math.round(((w0 + w1) / 2 + along) / step))];
    const drop = s.y - t.py[mid];
    // Flugzeiten, die das Steigen erlaubt: vom niedrigsten Sprung (der dort oben überhaupt ankommt) bis zur Obergrenze.
    const hi = flightTime(cap, drop, ga);
    if (Number.isNaN(hi)) continue;
    let lo = flightTime(low, drop, ga);
    if (Number.isNaN(lo)) lo = flightTime(Math.sqrt(Math.max(0, -2 * ga * drop)) + 0.5, drop, ga);
    if (Number.isNaN(lo) || lo > hi) continue;
    // … und die, mit denen er bei diesem Tempo im Fenster endet. Gewählt: die dem gewöhnlichen Sprung am nächsten.
    const a = Math.max(w0 / fwd, lo);
    const b = Math.min(w1 / fwd, hi);
    if (a <= b) {
      const tn = flightTime(vyNat, drop, ga);
      const time = Math.max(a, Math.min(b, Number.isNaN(tn) ? a : tn));
      AIM_COST[z] = Math.abs(riseFor(time, drop, ga) - vyNat);
      AIM_D[z] = fwd * time;
      AIM_H[z] = h;
    } else if (w0 / fwd > hi) {
      // Zu langsam: so viel Schub, dass es mit der Obergrenze gerade bis an den Anfang des Fensters reicht.
      AIM_COST[z] = 1000 + w0 / hi - fwd;
      AIM_D[z] = w0;
      AIM_H[z] = h + (w0 / hi - fwd);
    } else continue;
    AIM_ORDER.push(z);
  }
  AIM_ORDER.sort((a, b) => AIM_COST[a] - AIM_COST[b] || a - b);
  const x = s.x;
  const z0 = s.z;
  const ux = s.vx / h;
  const uz = s.vz / h;
  for (let o = 0; o < Math.min(4, AIM_ORDER.length); o++) {
    const z = AIM_ORDER[o];
    const g = AIM_SEGS[Math.min(look - 1, Math.max(0, Math.round((AIM_D[z] + along) / step)))];
    // Seitlich: wo die Flugbahn diesen Abschnitt kreuzt – auf das Tuch (bzw. die Fahrbahn) gezogen, nicht zu nah am Rand.
    const cx = t.px[g];
    const cz = t.pz[g];
    const rx = rightX(t, g);
    const rz = rightZ(t, g);
    const ahead = ux * t.tx[g] + uz * t.tz[g];
    let want = lat;
    if (ahead > 0.2) {
      const l = ((cx - x) * t.tx[g] + (cz - z0) * t.tz[g]) / ahead;
      want = (x + ux * l - cx) * rx + (z0 + uz * l - cz) * rz;
    }
    const k = AIM_KIND[z];
    const c = k >= 0 ? t.trampolines[k].lat : 0;
    const half = Math.max(0, (k >= 0 ? t.trampolines[k].halfWidth : t.rh[g]) - TRAMP_AIM_SIDE);
    want = Math.max(c - half, Math.min(c + half, want));
    const px = cx + rx * want;
    const pz = cz + rz * want;
    const drop = s.y - groundAt(t, g, 0, want);
    const dw = Math.hypot(px - x, pz - z0);
    if (dw < 0.5) continue;
    // Gebremst wird nie: Braucht der Sprung mehr als die Obergrenze, geht es nur schneller (oder gar nicht).
    let hv = AIM_H[z];
    let vy = riseFor(dw / hv, drop, ga);
    if (vy > cap) {
      const tc = flightTime(cap, drop, ga);
      if (Number.isNaN(tc) || dw / tc < hv) continue;
      vy = cap;
      hv = dw / tc;
    }
    if (vy < low) continue;
    const vx = ((px - x) / dw) * hv;
    const vz = ((pz - z0) / dw) * hv;
    if (!flightLands(t, x, s.y, z0, seg, vx, vy, vz, ga)) continue;
    s.vx = vx;
    s.vz = vz;
    s.vy = vy;
    return;
  }
}

/** Ereignis des letzten Schritts: SPRING_HOP (gefedert), SPRING_PERFECT (perfekt gefedert) oder 0 – dazu SPRING_WALL. */
export function springEvent(s: KartState): number {
  return s.spring === 1 ? s.springKind : 0;
}

/**
 * Kugel: der Punkt (x, z), über dem ein Satz von dist Metern landet – so weit die Strecke entlang (ab seg, auf dem Weg, den
 * man gerade fährt), seitlich so weit von der Mitte wie jetzt, aber mindestens 1,5 m innerhalb der Fahrbahn.
 */
const LEAP_AIM = [0, 0];
function leapAim(t: Track, x: number, z: number, seg: number, dist: number): number[] {
  const lat = (x - t.px[seg]) * rightX(t, seg) + (z - t.pz[seg]) * rightZ(t, seg);
  const i = walk(t, seg, Math.max(1, Math.round(dist / t.step)));
  const room = Math.max(0, t.rh[i] - 1.5);
  const l = Math.max(-room, Math.min(room, lat));
  LEAP_AIM[0] = t.px[i] + rightX(t, i) * l;
  LEAP_AIM[1] = t.pz[i] + rightZ(t, i) * l;
  return LEAP_AIM;
}

/** Enterhaken: Ruck der Leine im Takt der Hände – ein kräftiger Zug in der ersten Hälfte jedes Griffs, im Mittel 0. */
function hookTug(k: number): number {
  const p = (((k - 1) % HOOK_TUG_TICKS) + HOOK_TUG_TICKS) % HOOK_TUG_TICKS / HOOK_TUG_TICKS;
  return HOOK_TUG * ((p < 0.5 ? Math.sin(p * 2 * Math.PI) : 0) - 1 / Math.PI);
}

/**
 * Enterhaken: Darf das Kart dem Ziel in dessen Abzweigung folgen? Nicht, wenn dort ein Tor für es zu ist (Zeitplan oder
 * Größe – ins Mauseloch kommt nur, wer winzig ist): Dann bleibt es auf seinem Weg, und die Leine läuft quer hinüber.
 */
function hookMayEnter(t: Track, branch: number, time: number, size: number): boolean {
  for (const g of t.gates) if (t.branchOf[g.first] === branch && gateShut(t, g.first, time, size)) return false;
  return true;
}

/**
 * Enterhaken: Was liegt auf dem Weg route voraus? Bit 0: eine Lücke in den nächsten HOOK_GAP_AHEAD Metern; Bit 1: eine
 * Flugstrecke – hier oder in den nächsten HOOK_GLIDE_AHEAD Metern.
 */
function hookAhead(t: Track, seg: number, route: number): number {
  let out = seg < t.total && (t.edge[seg] & EDGE_GLIDE) !== 0 ? 2 : 0;
  const near = Math.round(HOOK_GAP_AHEAD / t.step);
  const far = Math.round(HOOK_GLIDE_AHEAD / t.step);
  for (let i = 1, g = seg; i <= far && g < t.total; i++) {
    const f = t.fork[g];
    g = f >= 0 && (route >> t.branchOf[f]) & 1 ? f : t.next[g];
    const e = t.edge[g];
    if (i <= near && (e & EDGE_GAP) !== 0) out |= 1;
    if ((e & EDGE_GLIDE) !== 0) out |= 2;
  }
  return out;
}

/**
 * Enterhaken, ein Schritt des Zugs. Wie am Drachen fährt das Kart von selbst die Strecke entlang (die eigene Lenkung
 * verschiebt nur die Spur) – aber am Boden, auf das Ziel zu (aim*: der Gezogene, dessen Lage der Host nachführt, oder die
 * Stelle, an der der Haken in der Fahrbahn steckt) und nur so schnell, wie die Leine hergibt: weit weg schneller, direkt
 * dahinter kaum schneller als der andere, dazu der Ruck jedes Griffs. Über Lücken trägt die Leine auf Höhe der Fahrbahn.
 * Ende: am Ziel angekommen (HOOK_STOP dahinter – dann fällt das Tempo auf das gewöhnliche Höchsttempo: aufgeholt, nicht
 * überholt), Leine gerissen, Zeit um oder eine Flugstrecke voraus (hookAhead) – aber wie beim Drachen nie über einem
 * Abgrund oder kurz vor einer Lücke. (Anders als der Drache setzt die Leine das Kart mit gewöhnlichem Tempo ab und fragt
 * nach dem Boden von jetzt – auf Pontons und in der Magnettrommel darf sie deshalb loslassen, nur nicht über einer Platte,
 * die gerade fehlt.) Geysire, Bomben und Pressen, Schubfelder, Sprungplatten und Portale wirken im Zug nicht; Verkehr,
 * Items und Pendel-Hindernisse schon – ein Treffer nimmt den Haken (hitKart).
 */
function stepHook(s: KartState, cmd: Cmd, env: StepEnv, itemBtn: boolean): number {
  const t = TRACK;
  s.driftDir = 0;
  s.driftCharge = 0;
  s.draft = 0;
  s.robot = 0;
  s.wing = 0;
  const k = s.hook - HOOK_LATCH;
  const anchored = s.hookAim < 0;
  const stop = anchored ? HOOK_ANCHOR_STOP : HOOK_STOP;
  const nudge = Math.max(-1, Math.min(1, cmd.steer / 127));

  // Wo das Kart und das Ziel auf der Strecke sind – und wie viel Leine dazwischen liegt.
  projectOnTrack(t, s.aimX, s.aimZ, s.aimSeg < t.total ? s.aimSeg : s.seg);
  const aimSeg = proj.seg;
  const aimLat = proj.lat;
  const aimAlong = proj.along;
  projectOnTrack(t, s.x, s.z, s.seg);
  let gap = segDelta(t, proj.seg, aimSeg) * t.step + aimAlong - proj.along;
  const dist = Math.hypot(s.aimX - s.x, s.aimZ - s.z);
  // Fährt das Ziel auf einem anderen Weg (Abzweigung), stimmt das Streckenmaß nur ungefähr: Dann zählt die Entfernung mit,
  // höchstens aber ein paar Meter – auf getrennten Wegen käme man sonst nie „an“ und zöge sich am anderen vorbei.
  if (t.branchOf[proj.seg] !== t.branchOf[aimSeg]) gap = Math.max(gap, Math.min(dist, gap + 6));
  // Angekommen: der Abstand auf der Strecke ist aufgebraucht (den Weg dieses Schritts eingerechnet – losgelassen wird
  // erst nach ihm) – oder man hängt dem anderen schon an der Stoßstange.
  const arrived = gap <= stop + HOOK_V_NEAR * DT || (!anchored && dist < KART_RADIUS * 2 + 0.6 && Math.abs(s.aimY - s.y) < 2);
  const over = k > HOOK_PULL_MAX || gap > HOOK_SNAP;

  // Voraus zielen: auf dem Weg des Ziels (an einer Gabelung dessen Abzweigung, wenn sie offen ist), seitlich auf seine Spur zu.
  const kb = t.branchOf[aimSeg];
  const route = kb >= 0 && hookMayEnter(t, kb, env.time, s.gold > 0 ? 0 : s.size) ? 1 << kb : 0;
  const ahead = walk(t, routeSeg(t, proj.seg, route), Math.round(HOOK_LOOK / t.step), route);
  const room = Math.max(0.5, t.rh[ahead] - 1.5);
  const wantLat = aimLat + nudge * HOOK_NUDGE;
  const lane = Math.max(-room, Math.min(room, proj.lat + (wantLat - proj.lat) * Math.min(1, HOOK_LOOK / Math.max(gap, HOOK_LOOK))));
  const want = Math.atan2(t.px[ahead] + rightX(t, ahead) * lane - s.x, t.pz[ahead] + rightZ(t, ahead) * lane - s.z);
  s.heading = wrapAngle(s.heading + wrapAngle(want - s.heading) * Math.min(1, 9 * DT));
  const hx = Math.sin(s.heading);
  const hz = Math.cos(s.heading);

  // Tempo: Das ruhige Tempo folgt der Leinenlänge, der Ruck der Hände kommt obendrauf (und wird hier erst wieder abgezogen).
  // Wer angekommen ist, aber noch nicht loslassen darf, oder dessen Leine weg ist, rollt verhalten weiter.
  const calm = Math.max(8, s.vx * hx + s.vz * hz - (k > 1 && !over ? hookTug(k - 1) : 0));
  const wantV = over ? V_MAX : arrived ? V_MAX - 4 : Math.min(HOOK_V_MAX, HOOK_V_NEAR + HOOK_V_PER_M * (gap - stop));
  const base = calm < wantV ? Math.min(wantV, calm + HOOK_ACCEL * DT) : Math.max(wantV, calm - HOOK_ACCEL * 0.7 * DT);
  const v = base + (over ? 0 : hookTug(k));
  s.vx = hx * v;
  s.vz = hz * v;
  s.x += s.vx * DT;
  s.z += s.vz * DT;
  projectOnTrack(t, s.x, s.z, s.seg);
  s.seg = proj.seg;
  let lat = proj.lat;
  const side = lat > 0 ? 1 : -1;
  const limit = sideLimit(t, s.seg, side) - KART_RADIUS;
  if (Math.abs(lat) > limit) {
    s.x -= rightX(t, s.seg) * side * (Math.abs(lat) - limit);
    s.z -= rightZ(t, s.seg) * side * (Math.abs(lat) - limit);
    lat = side * limit;
  }
  // Verkehr bleibt, was er ist: An Bus und Raupe streift man entlang – wer mit Schwung auffährt, schleudert (die Leine ist
  // dann los, siehe hitKart), und wer hinter einem Fahrzeug hängen bleibt (es nimmt ihm das Tempo), lässt los und fährt
  // selbst weiter: Die Leine lenkt um kein Hindernis herum.
  let ev = 0;
  if (t.crawler) ev |= stepCrawler(t, s, env.time);
  if (t.vehicles.length > 0) ev |= stepTraffic(t, s, env.time);
  if (ev & TRAFFIC_MOVED) {
    projectOnTrack(t, s.x, s.z, s.seg);
    s.seg = proj.seg;
    lat = proj.lat;
    const left = s.vx * hx + s.vz * hz;
    if (left < v - 0.5 && left < wantV - HOOK_STALLED) dropHook(s);
  }
  ev &= ~TRAFFIC_MOVED;
  if (s.hook === 0) {
    s.flags = itemBtn ? FLAG_ITEM_HELD : 0;
    return ev;
  }
  // Höhe: auf der Fahrbahn (wer im Sprung eingehakt hat, sinkt zügig hinunter) – auch dort, wo gerade keine ist.
  const road = centerHeight(t, s.seg, proj.along) + lat * bankAt(t, s.seg, proj.along) + heaveAt(t, s.seg, proj.along, env.time) + boardLift(t, s.seg, proj.along, lat, env.time);
  s.y = s.y > road ? Math.max(road, s.y - Math.max(5 * DT, (s.y - road) * 9 * DT)) : road;
  s.vy = 0;
  const ground = groundNow(t, s.seg, proj.along, lat, env.time);
  let flags = itemBtn ? FLAG_ITEM_HELD : 0;
  if (ground === NO_GROUND || s.y > road + AIR_EPS) flags |= FLAG_AIR;
  if (t.deep[s.seg] !== 0 && s.y < t.sea) flags |= FLAG_DIVE;

  const coming = hookAhead(t, s.seg, route);
  if (arrived || over || (coming & 2) !== 0) {
    if ((coming & 1) !== 0 || ground === NO_GROUND) {
      // Noch nicht: weiter an der Leine (der Zähler bleibt stehen, sobald die Zeit um ist).
      if (k > HOOK_PULL_MAX) s.hook = HOOK_LATCH + HOOK_PULL_MAX + 1;
    } else {
      if (!anchored) {
        // Direkt hinter dem anderen: nicht schneller als ohne Leine – sonst rauschte man an ihm vorbei.
        const cap = V_MAX * (CHARACTERS[s.char] ?? CHARACTERS[0]).vmax * env.speedFactor;
        if (v > cap) {
          s.vx *= cap / v;
          s.vz *= cap / v;
        }
      }
      dropHook(s);
    }
  }
  s.flags = flags;
  return ev;
}

/** Bogenhöhe über der Verbindungslinie beim Flug-Anteil u (0..1). */
function rocketArc(u: number): number {
  return ROCKET_HEIGHT * 4 * u * (1 - u);
}

/** Anteil des Wegs über Grund beim Flug-Anteil u: erst fast senkrecht hinauf, am Ende fast senkrecht hinab. */
function rocketTravel(u: number): number {
  return u * u * (3 - 2 * u);
}

/**
 * Rakete, ein Schritt. Während der Verwandlung bleibt das Kart, wo es ist (es bremst hart ab, auch in der Luft schwebt
 * es). Im Flug läuft ein Punkt über Grund mit sanftem Anfahren und Abbremsen auf den Landepunkt zu; die Rakete steht
 * um den Bogen darüber. Der Landepunkt darf sich unterwegs bewegen (der Host führt ihn dem Ziel nach) – der Punkt
 * über Grund holt in jedem Schritt so viel auf, dass er zur Landezeit genau dort ist. Der Abschnitt bleibt bis zur
 * Landung der des Starts, damit Rennfortschritt und Mechanik nichts von dem Flug quer über die Karte mitbekommen.
 */
function stepRocket(s: KartState, itemBtn: boolean): number {
  const t = TRACK;
  s.rocket++;
  s.driftDir = 0;
  s.driftCharge = 0;
  s.spin = 0;
  s.stall = 0;
  s.boost = 0;
  s.tow = 0;
  s.draft = 0;
  s.flat = 0;
  s.wing = 0;
  dropHook(s);
  const held = itemBtn ? FLAG_ITEM_HELD : 0;
  const k = s.rocket - 1;
  if (k <= ROCKET_MORPH_TICKS) {
    s.vx *= 0.8;
    s.vz *= 0.8;
    s.vy = 0;
    s.x += s.vx * DT;
    s.z += s.vz * DT;
    s.flags = (s.flags & FLAG_AIR) | held;
    return 0;
  }
  const f = k - ROCKET_MORPH_TICKS;
  if (f >= ROCKET_FLY_TICKS) {
    // Landung: im Rauch des Einschlags steht das Kart wieder auf der Strecke und rollt weiter.
    const seg = s.aimSeg < t.total ? s.aimSeg : 0;
    s.x = s.aimX;
    s.y = s.aimY;
    s.z = s.aimZ;
    s.seg = seg;
    s.heading = trackHeading(t, seg);
    s.vx = Math.sin(s.heading) * ROCKET_LAND_SPEED;
    s.vz = Math.cos(s.heading) * ROCKET_LAND_SPEED;
    s.vy = 0;
    s.rocket = 0;
    s.shield = Math.max(s.shield, ROCKET_LAND_SHIELD);
    s.flags = FLAG_AIR | held;
    return 0;
  }
  const u0 = (f - 1) / ROCKET_FLY_TICKS;
  const u1 = f / ROCKET_FLY_TICKS;
  const e0 = rocketTravel(u0);
  const k1 = (rocketTravel(u1) - e0) / (1 - e0);
  const gy = s.y - rocketArc(u0);
  const nx = s.x + (s.aimX - s.x) * k1;
  const nz = s.z + (s.aimZ - s.z) * k1;
  const ny = gy + (s.aimY - gy) * k1 + rocketArc(u1);
  s.vx = (nx - s.x) / DT;
  s.vy = (ny - s.y) / DT;
  s.vz = (nz - s.z) / DT;
  s.x = nx;
  s.y = ny;
  s.z = nz;
  if (s.vx * s.vx + s.vz * s.vz > 1) s.heading = Math.atan2(s.vx, s.vz);
  s.flags = FLAG_AIR | held;
  return 0;
}

/**
 * Löst das gehaltene Item aus (Aufrufer prüft Tastenflanke und ob gefahren werden darf). Gibt die Ereignisse zurück;
 * der Gleiter setzt dabei das Kart in die Luft (EV_TAKEOFF – der Aufrufer setzt FLAG_AIR).
 * onRail: Auf den Schienen der Achterbahn bleiben Roboter und Gleiter aufgehoben (sie würden das Kart vom Deck ohne Bande werfen).
 */
function useItem(s: KartState, air: boolean, onRail = false): number {
  let ev = 0;
  let used = true;
  switch (s.item) {
    case ITEM_BOOST:
      s.boost = Math.max(s.boost, ITEM_BOOST_TICKS);
      ev |= EV_USE_BOOST;
      break;
    case ITEM_TIRE:
      ev |= EV_USE_TIRE;
      break;
    case ITEM_OIL:
      ev |= EV_USE_OIL;
      break;
    case ITEM_TOP:
      ev |= EV_USE_TOP;
      break;
    case ITEM_GUARD:
      s.guard = GUARD_TICKS;
      ev |= EV_USE_GUARD;
      break;
    case ITEM_EMP:
      ev |= EV_USE_EMP;
      break;
    case ITEM_ROCKET:
      // Verwandlung beginnt. Bis der Host ein Ziel einträgt, gilt die eigene Stelle als Landepunkt.
      s.rocket = 1;
      s.aimX = s.x;
      s.aimY = s.y;
      s.aimZ = s.z;
      s.aimSeg = s.seg;
      s.aimSlot = -1;
      s.tow = 0;
      s.boost = 0;
      s.stall = 0;
      // Als Rakete ist das Kart kein Gold mehr (und kein Roboter) – und ein Enterhaken im Schwung ist weg (er teilt sich aim*).
      s.gold = 0;
      s.robot = 0;
      dropHook(s);
      ev |= EV_USE_ROCKET;
      break;
    case ITEM_SMOKE:
      ev |= EV_USE_SMOKE;
      break;
    case ITEM_ROBOT:
      // Verwandeln geht nur am Boden (in der Luft hätte der Roboter nichts unter den Füßen) und nicht, solange schon einer läuft.
      // Ein Drift endet dabei ohne Mini-Turbo.
      if (air || onRail || s.robot > 0) used = false;
      else {
        s.robot = 1;
        s.driftDir = 0;
        s.driftCharge = 0;
        ev |= EV_USE_ROBOT;
      }
      break;
    case ITEM_GLUE:
      // Die Pistole klappt aus; das Ziel trägt der Host ein (glueAim). Eine zweite, solange sie draußen ist, bleibt aufgehoben.
      if (s.glueShot > 0) used = false;
      else {
        s.glueShot = 1;
        s.glueAim = -1;
      }
      break;
    case ITEM_WING:
      // Wie der Roboter: auf den Schienen bleibt er aufgehoben. Aus der Luft heraus geht er – er fängt einen auf.
      if (onRail) used = false;
      else {
        s.vy = Math.max(s.vy, WING_LAUNCH);
        s.y += AIR_EPS + 0.05;
        s.wing = WING_TICKS;
        s.driftDir = 0;
        s.driftCharge = 0;
        ev |= EV_TAKEOFF;
      }
      break;
    case ITEM_GOLD: {
      // Austrinken beginnt. Ein zweites Gold, solange eines läuft, bleibt aufgehoben – ebenso in einer Abkürzung, die nur eine
      // Größe einlässt (im Mauseloch wäre ein großes Gold-Kart zu groß).
      const k = s.seg < TRACK.total ? TRACK.branchOf[s.seg] : -1;
      if (s.gold > 0 || (k >= 0 && TRACK.branchOnly[k] !== 0)) used = false;
      else {
        s.gold = GOLD_ALL;
        s.stall = 0;
      }
      break;
    }
    case ITEM_KITE:
      s.tow = TOW_TICKS;
      s.boost = 0;
      s.stall = 0;
      s.robot = 0;
      dropHook(s);
      ev |= EV_USE_KITE;
      break;
    case ITEM_HOOK:
      // Ausholen beginnt (das Kart fährt weiter). Wen oder was der Haken trifft, trägt der Host beim Wurf ein – bis dahin
      // gilt die eigene Stelle. Ein zweiter Haken bleibt aufgehoben, solange einer unterwegs ist.
      if (s.hook > 0) used = false;
      else {
        s.hook = 1;
        s.hookAim = -1;
        s.aimV = 0;
        s.aimX = s.x;
        s.aimY = s.y;
        s.aimZ = s.z;
        s.aimSeg = s.seg;
      }
      break;
    case ITEM_AUTO:
      // Der Autopilot übernimmt (ab dem nächsten Schritt kommen die Eingaben aus ai.ts). Läuft schon einer, bleibt er aufgehoben.
      if (s.auto > 0) used = false;
      else s.auto = s.autoLen = AUTO_TICKS;
      break;
    case ITEM_SUPER:
      if (s.auto > 0) used = false;
      else s.auto = s.autoLen = SUPER_TICKS;
      break;
    case ITEM_DRILL:
      // Einstecken beginnt (das Kart fährt weiter). Ein zweiter Bohrer bleibt aufgehoben, bis der erste im Boden steckt.
      if (s.plant > 0) used = false;
      else s.plant = DRILL_PLANT_TICKS;
      break;
    default:
      used = false;
  }
  if (used) s.item = ITEM_NONE;
  return ev;
}
