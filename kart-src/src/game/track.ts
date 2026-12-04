// Die Strecken: eine geschlossene Mittellinie mit Höhenprofil – und bis zu zwei
// Abzweigungen, die sie verlassen und wieder einmünden.
//
// Aus wenigen Stützpunkten wird eine glatte Kurve und daraus eine Liste gleich
// langer Abschnitte von rund einem Meter (waagerecht gemessen). Alles Weitere –
// Bande, Untergrund, Rundenzählung, KI – rechnet nur mit "welcher Abschnitt",
// "wie weit seitlich daneben" und "wie hoch ist der Boden dort".
//
// Die Abschnitte bilden ein kleines Netz: 0 … n−1 ist die Hauptstrecke
// (Abschnitt 0 beginnt an der Startlinie), dahinter folgen die Abschnitte der
// Abzweigungen. Jeder kennt Vorgänger und Nachfolger (prev/next); an einer
// Gabelung zeigt fork auf den ersten Abschnitt der Abzweigung. Wer wissen
// will, "was 30 m voraus liegt", läuft diese Verweise entlang (walk,
// pathAhead) statt Nummern zu addieren.
//
// Positionen von Rampen, Lücken, Boost-Feldern usw. stehen in den Strecken-
// Beschreibungen nicht in Metern, sondern in "Stützpunkt-Einheiten": 12.5 heißt
// "auf halbem Weg zwischen Stützpunkt 12 und 13". So verschiebt sich nichts,
// wenn eine Kurve nachträglich etwas anders gelegt wird. In einer Abzweigung
// ist 0 die Gabelung, 1 ihr erster eigener Stützpunkt, und so weiter.

import {
  PULSE_BOMB,
  PULSE_BUBBLE,
  PULSE_PRESS,
  PULSE_VENT,
  VEHICLE_SPECS,
  vehicleAt,
  type Belt,
  type Flood,
  type Pulse,
  type Ring,
  type Thermal,
  type Tide,
  type TrafficDef,
  type Vehicle,
  PULSE_AVALANCHE,
  PULSE_ICICLE,
  LAUNCH_SPEED,
  PULSE_BOLT,
  PULSE_METEOR,
  PULSE_ROD,
  PULSE_KICK,
  PULSE_BLAST,
  PULSE_FLAME,
  PULSE_FOAM,
  type CrawlerPlan,
  crawlerAt,
  crawlerSpeed,
  CRAWLER_HALF,
  CRAWLER_DECK,
  PONTOON_LINK,
  pontoonLift,
  pontoonShift,
  type Pontoon,
  type Wind,
  GATE_WARN,
  HOLE_WARN,
  planActive,
  type Era,
  type Flash,
  type Gate,
  type Hole,
  type Plan,
  type Portal,
  type RaftLane,
  type Sizer,
  type Drum,
  type Rail,
  type River,
  raftAt,
  type Band,
  type MetroPlan,
  type Trampoline,
  type Pipe,
  PIPE_ABOVE,
  PIPE_BELOW,
  type Cannon,
  type CannonAim,
  TRAMP_EDGE,
  TRAMP_LENGTH,
  TRAMP_RISE,
  TRAMP_RISE_MAX,
  TRAMP_WALL_HEIGHT,
  VEH_METRO,
  VEH_STADTBAHN,
  lineFront,
  metroArrive,
  metroFront,
  type Clock,
  type Turntable,
  TURN_CLOCK,
  TURN_STEADY,
  TURN_SWING,
  TURN_TICK,
  TURN_REACH,
  handBridges,
  GLIDE_SINK,
} from './mechanics';
import { BALL_RADIUS, FLIPPER_FLIGHT, POP_RADIUS, makeBall, type Ball, type Flipper, type Pop } from './flipper';
import { SURFACE_INDEX, type SurfaceId } from './surface';
import { boardHole, boardLift, buildBoards, type Board, type BoardBall, type BoardDef } from './brett';
import { TRACK_DEFS } from './tracks';
import { buildBlase, type Blase, type BlaseDef } from './blasen';

export type ThemeId = 'werkshof' | 'klippe' | 'glut' | 'nacht' | 'wolken' | 'riff' | 'eis' | 'mond' | 'hafen' | 'vulkan' | 'ruine' | 'gewitter' | 'dschungel' | 'spiegel' | 'wueste' | 'zimmer' | 'rummel' | 'magnet' | 'gipfel' | 'neon' | 'talsperre' | 'kristall' | 'baum' | 'daecher' | 'rampe' | 'kippbrett' | 'orgel' | 'seife' | 'uhrturm' | 'flipper' | 'zirkus' | 'krater' | 'lindner' | 'hoelle' | 'aufab' | 'schanze';

/** Was auf einem Streckenstück liegt – gilt für die Hauptstrecke wie für Abzweigungen. */
export interface PathFeatures {
  /** Boost-Felder; halfWidth 0 = über die ganze Fahrbahn. */
  pads?: { at: number; lat: number; halfWidth?: number }[];
  /** Reihen von Item-Kisten. */
  boxRows?: number[];
  /**
   * Reihen von Raketenkisten (rot, mit Rakete): Wer nicht vorn liegt, zieht aus ihnen immer eine Rakete; auf Platz 1
   * (und allein) gibt es das gewöhnliche Item der Kiste. Seitliche Lage wie bei boxRows (boxLat).
   */
  rocketRows?: number[];
  /** Seitliche Lage der Kisten einer Reihe als Anteil der halben Fahrbahn (ohne Angabe: vier Kisten über die ganze Breite). */
  boxLat?: number[];
  /**
   * Sprungschanzen: steigen über length Meter auf height an und enden abrupt.
   * gap = Länge der Lücke in der Fahrbahn direkt hinter der Kante (Meter).
   */
  ramps?: { at: number; length: number; height: number; gap?: number }[];
  /** Kuppen: runder Buckel über length Meter – bei vollem Tempo hebt das Kart kurz ab. */
  bumps?: { at: number; length: number; height: number }[];
  /** Abschnitte ohne Bande: [von, bis, seite] mit seite -1 links, 1 rechts, 0 beide. */
  open?: [number, number, number][];
  /** Brücken und Stege: [von, bis]. Hier steht die Fahrbahn frei über dem Gelände. */
  decks?: [number, number][];
  /** Tunnel und Höhlen: [von, bis]. Wände und Decke umschließen die Fahrbahn. */
  tunnels?: [number, number][];
  /** Abweichende Breiten: [von, bis, halbe Fahrbahnbreite, Seitenstreifen]. */
  widths?: [number, number, number, number][];
  /**
   * Steilkurven: [von, bis, Querneigung]. Die Zahl ist die Höhenänderung pro
   * Meter nach rechts (−0.4 = in einer Rechtskurve gut 20° nach innen geneigt)
   * und ersetzt dort die Überhöhung aus der Krümmung.
   */
  banks?: [number, number, number][];
  /** Hindernisse, die quer über die Fahrbahn pendeln: Ausschlag in Metern, Periode in Sekunden. */
  hazards?: { at: number; amp: number; period: number; phase: number }[];
  /**
   * Untergrund abschnittsweise: [von, bis, sorte] (siehe surface.ts). Wo nichts
   * steht, gilt der Grund-Untergrund des Wegs (surface).
   */
  surfaces?: [number, number, SurfaceId][];
  /** Grund-Untergrund dieses Wegs; ohne Angabe Asphalt (bei Abzweigungen: wie die Hauptstrecke). */
  surface?: SurfaceId;
  /**
   * Geysire: brechen im Takt aus und schleudern hoch, was über ihnen steht.
   * period und phase in Sekunden; lat = seitliche Lage in Metern.
   */
  vents?: { at: number; lat: number; period: number; phase: number }[];
  /** Lavabomben: schlagen im Takt an dieser Stelle ein und lassen kurz eine Glutpfütze zurück. */
  bombs?: { at: number; lat: number; period: number; phase: number }[];
  /** Steigende Lava: [von, bis] wird im Takt überflutet (period, phase in Sekunden). */
  floods?: { from: number; to: number; period: number; phase: number }[];
  /** Stampfpressen: schlagen im Takt herunter und plätten, was darunter steht. */
  presses?: { at: number; lat: number; period: number; phase: number }[];
  /**
   * Förderbänder: von … bis, seitlich lat0 … lat1 (Meter), Tempo längs und quer
   * in m/s (vorwärts bzw. nach rechts positiv).
   */
  belts?: { from: number; to: number; lat0: number; lat1: number; along?: number; across?: number }[];
  /** Stücke, auf denen Ebbe und Flut gelten: [von, bis] (siehe TrackDef.tide). */
  tidal?: [number, number][];
  /**
   * Flugstrecken: [von, bis] ist eine Lücke ohne Fahrbahn, über der das Kart
   * gleitet (siehe mechanics.ts). Die Höhen der Stützpunkte dort sind die
   * Ideallinie des Flugs.
   */
  glides?: [number, number][];
  /** Aufwinde: lat = seitliche Lage in Metern, lift = Steigen in m/s (ohne Angabe 7). */
  thermals?: { at: number; lat: number; radius?: number; lift?: number }[];
  /** Schubringe in der Luft: up = Höhe der Ringmitte über der Ideallinie (Meter). */
  rings?: { at: number; lat: number; up?: number }[];
  /** Tauchstrecken: [von, bis] liegt unter Wasser (siehe mechanics.ts und TrackDef.sea). */
  dives?: [number, number][];
  /** Strömungen unter Wasser: wie Förderbänder, wirken aber auch auf schwebende Karts. */
  currents?: { from: number; to: number; lat0: number; lat1: number; along?: number; across?: number }[];
  /** Blasenschlote: heben im Takt an, was über ihnen ist (period, phase in Sekunden). */
  bubbles?: { at: number; lat: number; period: number; phase: number }[];
  /** Lawinen: gehen im Takt quer über die Bahn nieder; lat = Bergseite (Vorzeichen: von dort kommt sie). */
  avalanches?: { at: number; lat: number; period: number; phase: number }[];
  /** Eiszapfen: fallen im Takt von der Decke. */
  icicles?: { at: number; lat: number; period: number; phase: number }[];
  /** Meteoriten: schlagen im Takt ein. */
  meteors?: { at: number; lat: number; period: number; phase: number }[];
  /** Blitze: schlagen im Takt an dieser Stelle der Fahrbahn ein (mechanics.ts, PULSE_BOLT). */
  bolts?: { at: number; lat: number; period: number; phase: number }[];
  /** Blitzableiter: Mast bei lat neben der Bahn; im Takt geladen, dann schiebt das Ladefeld quer über die Bahn an (PULSE_ROD). */
  rods?: { at: number; lat: number; period: number; phase: number }[];
  /** Sprungplatten: schleudern das Kart hoch (power = Steiggeschwindigkeit in m/s, ohne Angabe LAUNCH_SPEED). */
  launchers?: { at: number; lat?: number; halfWidth?: number; power?: number }[];
  /**
   * Trampoline (Sprungtücher; Physik: mechanics.ts „Trampoline“ und sim.ts). Anders als eine Sprungplatte, die immer
   * gleich hoch schleudert, federt ein Trampolin elastisch: Der Hüpfer wächst mit dem Tempo, mit dem man drauffährt, und
   * mit der Fallhöhe, aus der man landet; mehrere hintereinander ergeben eine Kette, die ohne Timing abklingt. Wer kurz vor
   * dem Aufprall frisch auf Drift drückt (TAP_WINDOW), federt höher und bekommt Schub nach vorn – so wächst eine Kette, bis
   * rise erreicht ist.
   * - at: Beginn (Stützpunkt-Einheiten), length: Länge in Metern (ohne Angabe 6).
   * - lat, halfWidth: seitliche Mitte und halbe Breite in Metern (ohne Angabe bzw. 0: Mitte, ganze Fahrbahn). Schmal
   *   (1,5 … 2,5 m) heißt: bewusst ansteuern oder auslassen.
   * - power: Stärke, Faktor auf den Hüpfer (ohne Angabe 1; sinnvoll 0,6 … 1,6).
   * - rise: Obergrenze der Steighöhe über dem Tuch in Metern (ohne Angabe 4, höchstens 12) – unter Decken und in Tunneln
   *   kleiner wählen; auch eine Kette mit Timing endet hier.
   * - push: zusätzlicher Schub nach vorn bei jedem Federn in m/s (ohne Angabe 0). Negativ: ein weiches Tuch, das bei
   *   jedem Federn so viel Tempo abfängt (Fangnetz der Zirkuskuppel).
   * - up: Höhe des Tuchs über der Fahrbahn in Metern (ohne Angabe 0). Über 0,9 m kommt man nicht hinauf, nur von oben.
   * - net: Fangnetz – das Tuch hängt waagerecht in dieser Höhe (Meter, wie die Stützpunkte) unter der Fahrbahn. Es trägt
   *   nur, wo darüber keine Fahrbahn ist (in einer Lücke, jenseits einer Kante ohne Bande), und jeden, der schon unter die
   *   Fahrbahn gefallen ist – so fängt es, wer von einem schmalen Steg fällt (Zirkuskuppel: unter dem Hochseil). up gilt
   *   dann nicht; die KI steuert es nie an. Es teilt seine Abschnitte mit keinem anderen Tuch.
   * - Liegt es in einer Lücke (ramps mit gap), ist es eine Insel: Dort trägt nur das Tuch – wer daneben fällt, stürzt ab.
   *   Höhe der Insel = Höhe der Stützpunkte dort (+ up). Von einer Insel endet kein Sprung in der Lücke: Das Tuch führt
   *   ihn auf tragenden Boden voraus (mechanics.ts „Trampoline“: geführter Absprung) – auch ohne Timing, bei jedem Tempo.
   *   Hinauf muss man aber erst einmal kommen: Die erste Insel einer Kette beginnt höchstens 1 m hinter der Kante (wer
   *   langsam ankommt, fällt sonst schon davor hinunter).
   * - wall: −1 / 1 = an der linken / rechten Bande statt auf der Fahrbahn: Wer hineinfährt, wird quer zurückgeworfen;
   *   tilt (Grad, 0 … 70) neigt das Tuch nach hinten, dann wirft es zugleich hoch. (lat, halfWidth und up gelten dann nicht.)
   * - aim: Die KI steuert es an (Inseln immer; auf der Fahrbahn nur mit aim – etwa vor einer Stufe, die man nur im Sprung
   *   nimmt). aim: false heißt nie – auch nicht als Insel: ein Fangnetz, in das man nur fällt oder geschossen wird
   *   (Zirkuskuppel: unter dem Hochseil, hinter der Kanone).
   * - skin: Optik-Schlüssel (render/mechanics/trampolines.ts: registerTrampolineSkin), ohne Angabe die Standard-Optik.
   * Höchstens zwei Trampoline nebeneinander auf demselben Abschnitt.
   */
  trampolines?: {
    at: number;
    length?: number;
    lat?: number;
    halfWidth?: number;
    power?: number;
    rise?: number;
    push?: number;
    up?: number;
    net?: number;
    wall?: -1 | 1;
    tilt?: number;
    aim?: boolean;
    skin?: string;
  }[];
  /**
   * Böen: fegen im Takt quer über [from, to]. push = seitlicher Schub in m/s (nach rechts positiv),
   * period und phase in Sekunden, gust = Dauer einer Böe in Sekunden (ohne Angabe 2,6).
   * lee = Windschatten: [von, bis, lat0, lat1] – dort kommt die Böe nicht an.
   */
  winds?: { from: number; to: number; push: number; period: number; phase: number; gust?: number; lee?: [number, number, number, number][] }[];
  /**
   * Pontons: [from, to] schwimmt und hebt und senkt sich mit dem Seegang – amp Meter (ohne Angabe 0,7),
   * period und phase in Sekunden (ohne Angabe 3,4 und 0). Die Enden sind gelenkige Übergänge.
   * Hängebrücke (arch, Baumkronenpfad): an beiden Enden fest, dazwischen schwingt sie wie eine Saite (in der Mitte voll,
   * zu den Enden hin wie sin(π·u)) – und pendelt quer: sway = seitlicher Ausschlag in der Mitte (Meter), swayPeriod in
   * Sekunden (ohne Angabe die doppelte period). Wer auf ihr fährt, wird mitgenommen; das Geländer pendelt mit.
   */
  pontoons?: { from: number; to: number; amp?: number; period?: number; phase?: number; arch?: boolean; sway?: number; swayPeriod?: number }[];
  /**
   * Magnettrommel (Magnetwerk): Von from bis to läuft die Fahrbahn an der Innenwand einer liegenden Trommel entlang
   * (radius = Halbmesser, ohne Angabe 26 m) und schraubt sich an ihr hoch. turns = Stützstellen [Stelle, Winkel in
   * Grad] (0 = unten, 90 = rechte Wand, 180 = Decke, 360 = wieder unten), dazwischen weich; vor der ersten und nach
   * der letzten gilt deren Winkel. Nur auf der Hauptstrecke.
   */
  drums?: { from: number; to: number; radius?: number; turns: [number, number][] }[];
  /**
   * Schienen (Achterbahn): von … bis sitzt das Kart auf einer der Schienen (lanes = seitliche Lage in Metern) und rollt
   * wie ein Achterbahnwagen (mechanics.ts, Rail). lifts = Kettenlifte, brakes = Bremsstrecken: je [von, bis, Tempo in m/s].
   */
  rails?: { from: number; to: number; lanes: number[]; lifts?: [number, number, number][]; brakes?: [number, number, number][] }[];
  /**
   * Schwebeband (Neonhochbahn, mechanics.ts: Band): Von from bis to schwebt das Kart über einem Magnetband (EDGE_BAND) –
   * Räder eingeklappt, Magnetlinien laufen darüber, wer sich berührt, stößt sich ab. twists = Verdrehung an Stützstellen
   * [Stelle, Winkel in Grad] (positiv: an die rechte Wand gedreht, 90 = senkrecht an der Fassade), dazwischen weich; vor
   * der ersten und nach der letzten 0. radius = Abstand der Drehachse über der Fahrbahn (ohne Angabe 10 m). Gerechnet wird
   * flach, gezeigt wird die gedrehte Lage (twistWarp). Nur auf der Hauptstrecke.
   */
  bands?: { from: number; to: number; radius?: number; twists?: [number, number][] }[];
  /** Prallpoller am Rand eines Schwebebands (lat in Metern): Wer sie streift, prallt ab und bekommt Schub (sim.ts). */
  bumpers?: { at: number; lat: number }[];
  /** Sprengladungen (Kristallmine): gehen im Takt hoch und werfen, wer daneben ist (mechanics.ts, PULSE_BLAST). */
  blasts?: { at: number; lat: number; period: number; phase: number }[];
  /**
   * Abgasstrahl (Startrampe): beim Start einer Rakete steht hier im Takt das Feuer (mechanics.ts, PULSE_FLAME) – radius
   * in Metern (ohne Angabe der der Sorte).
   */
  flames?: { at: number; lat: number; period: number; phase: number; radius?: number }[];
  /** Schubmagnete auf einer Schiene (lat = Lage dieser Schiene): ziehen im Takt an (mechanics.ts, PULSE_KICK). */
  kicks?: { at: number; lat: number; period: number; phase: number }[];
  /**
   * Flussstücke: von … bis ist die Fahrbahn Wasser; darauf treiben Flöße in Bahnen (mechanics.ts, RaftLane:
   * seitlich lat0 … lat1, Länge und Abstand in Metern, Tempo in m/s, Versatz in Metern).
   */
  rivers?: { from: number; to: number; lanes: { lat0: number; lat1: number; length: number; gap: number; speed: number; phase?: number }[] }[];
  /**
   * Portale: Rahmen bei at, seitlich lat0 … lat1; wer hindurchfährt, kommt bei to (Stützpunkt-Einheiten der
   * Hauptstrecke) heraus. Ohne opens immer offen; sonst offen von opens bis closes (Sekunden), mit every wiederholt.
   */
  portals?: { at: number; to: number; lat0: number; lat1: number; opens?: number; closes?: number; every?: number }[];
  /**
   * Bruchstellen: das Stück [from, to], seitlich lat0 … lat1 (Meter), bricht zur Rennzeit at (Sekunden)
   * weg und bleibt weg – oder, mit until, bis zu dieser Rennzeit. Mit every (Sekunden) wiederholt sich das.
   * Reicht ein Bruch über die Fahrbahnmitte, wird ein dort Gestürzter weiter vorn auf festem Boden aufgesetzt.
   * Auf Strecken mit Zeitaltern (TrackDef.eras) statt at: era – das Stück fehlt in diesem Zeitalter
   * (mit delay erst so viele Sekunden nach dessen Beginn).
   */
  cracks?: { from: number; to: number; lat0: number; lat1: number; at?: number; until?: number; every?: number; era?: 0 | 1; delay?: number }[];
  /**
   * Tore: sperren eine Abzweigung an ihrer Mündung (auf der Hauptstrecke: den Weg bei at) – von Rennbeginn
   * bis opens (Sekunden) und/oder ab closes (Sekunden). Mit every (Sekunden) wiederholt sich der Plan; dann
   * ist das Tor in [closes, opens) zu. Mit entryOnly sperrt es nur die Einfahrt: Wer beim Zugehen schon jenseits der
   * Bandenlinie der Hauptstrecke auf der Abzweigung ist, fährt weiter (Orgelwerk: die lange Mündung des Windschachts).
   */
  gates?: { at?: number; opens?: number; closes?: number; every?: number; noteOpen?: string; noteShut?: string; era?: 0 | 1; only?: 'small' | 'big'; entryOnly?: boolean }[];
  /**
   * Größenringe (mechanics.ts, Sizer): Ring bei at, seitlich lat0 … lat1; grow = lässt wachsen, sonst schrumpfen.
   * Ein Tor mit only ('small' | 'big') lässt an seiner Abzweigung nur Karts dieser Größe durch.
   */
  sizers?: { at: number; lat0: number; lat1: number; grow?: boolean }[];
  /** Pilzbumper (Flipperhalle, game/flipper.ts): Mitte bei at, seitlich lat (Meter); radius = Halbmesser des Schafts. */
  pops?: { at: number; lat: number; radius?: number }[];
  /**
   * Flipperarme (Flipperhalle, game/flipper.ts): Schlagfeld von from bis to auf diesem Weg, der Arm liegt an der Seite side
   * (−1 links, 1 rechts). Er schlägt alle period Sekunden (versetzt um phase); wer dann im Feld steht, fliegt in flight
   * Sekunden (ohne Angabe 1,1) zum Landepunkt land auf demselben Weg.
   */
  flippers?: { from: number; to: number; land: number; side: -1 | 1; period: number; phase: number; flight?: number }[];
  /**
   * Orgelwind (Orgelwerk; mechanics.ts „Orgelwind“): Über from … to (Stützpunkt-Einheiten), seitlich lat ± halfWidth (ohne
   * Angabe bzw. 0: ganze Breite samt Seitenstreifen) stehen Pfeifen, die im Takt blasen – die ersten on Sekunden jedes
   * Zyklus von period Sekunden (phase in Sekunden wie bei den Geysiren: Stand im Zyklus = Rennzeit + phase). Solange sie
   * blasen, hebt der Wind bis top Meter über die Fahrbahn am Anfang des Felds und hält dort (Luftpolster) – auch über einer
   * Lücke; lift = höchstes Steigen in m/s (ohne Angabe 9), carry = bis zu diesem Tempo schiebt er nach vorn (m/s, ohne
   * Angabe 0), warn = so lange holen die Pfeifen vorher hörbar Luft (Sekunden, ohne Angabe 1).
   */
  pipes?: { from: number; to: number; lat?: number; halfWidth?: number; top: number; lift?: number; carry?: number; period: number; phase?: number; on: number; warn?: number }[];
  /**
   * Zeigerbrücke (Uhrturm, mechanics.ts „Uhrturm“): Von from bis to liegt die Fahrbahn auf dem Minutenzeiger der Turmuhr
   * (TrackDef.clock) – einem Balken, der sich in der Mitte von [from, to] um seine Achse dreht. Zur Viertelstunde liegt er
   * waagrecht (Höhe der Stützpunkte), dazwischen neigt er sich mit dem Zeiger; steiler als HAND_TILT trägt er nicht.
   * Bei Viertel nach zeigt der Zeiger zum Ende to. Gerade, nur auf einer Abzweigung. Wer abstürzt, wird vor der Gabelung
   * aufgesetzt; die stehende Welt zeichnet hier keine Fahrbahn (EDGE_FLOAT).
   */
  hands?: { from: number; to: number }[];
  /**
   * Kippbrett (brett.ts): [von, bis, Brett] – dieses Stück liegt auf dem Brett Nummer Brett (TrackDef.boards) und kippt mit
   * ihm. An den Enden eines Stücks liegt je ein Übergang (BOARD_LINK); grenzt das Stück an ein anderes auf demselben Brett
   * (an Gabelung und Einmündung), gibt es dort keinen.
   */
  tilts?: [number, number, number][];
  /**
   * Seifenblasen (Seifenwerk, blasen.ts): ein Düsenfeld bei at; wer darüberfährt, schwebt in einer Blase in time Sekunden
   * die Strecke entlang bis to (dort platzt sie) – auch über eine Lücke hinweg. Lenken verschiebt die Blase quer; jeder
   * durchflogene Pustering (rings) in der Bahn bläst sie schneller voran.
   */
  blasen?: BlaseDef[];
  /**
   * Schaumberge (Seifenwerk, mechanics.ts: PULSE_FOAM): wachsen im Takt aus einem Bodengitter und fallen wieder zusammen.
   * Kein Treffer – aber wer hineinfährt, steckt im weichen Schaum und wird stark gebremst.
   */
  foams?: { at: number; lat: number; period: number; phase: number }[];
}

/** Eine Abzweigung: verlässt die Hauptstrecke bei from und mündet bei to wieder ein. */
export interface BranchDef extends PathFeatures {
  from: number;
  to: number;
  /**
   * Echte Abkürzung (ab der Gipfelbahn): Sie spart deutlich (1,5–3 s), hat aber einen Preis.
   * 'item' = lohnt sich nur mit Schub oder Gleiter (ohne: kaum schneller, eher langsamer);
   * 'risk' = wer sie verpatzt (zu langsam, getroffen), stürzt ab.
   * 'train' = Zeitfenster (Neonhochbahn): Über den Gleisgraben (trench) trägt nur das Dach eines Zugs, der im Bahnhof
   * hält – ein Tor an der Mündung ist nur offen, solange er steht.
   * 'window' = Zeitfenster nach Fahrplan (Talsperre: Schleuse): Ein Tor an der Mündung (gates mit every) ist nur zeitweise
   * offen; wer es trifft, ist deutlich schneller, wer davor steht, wartet oder nimmt den anderen Weg.
   * Ohne Angabe sind beide Wege gleichwertig.
   */
  shortcut?: 'item' | 'risk' | 'train' | 'window';
  /**
   * Gleisgraben (mit shortcut 'train'): [von, bis] hat keine Fahrbahn – nur das Dach des haltenden Zugs der U-Bahn
   * (TrackDef.metro) liegt dort auf Höhe der Fahrbahn. Muss gerade sein. Wer hineinfällt, wird vor der Gabelung aufgesetzt.
   */
  trench?: [number, number];
  /** Eigene Stützpunkte [x, z, höhe] zwischen Gabelung und Einmündung (mit scale wie die Hauptstrecke). */
  points: number[][];
  roadHalf?: number;
  shoulder?: number;
}

export interface TrackDef extends PathFeatures {
  id: string;
  name: string;
  theme: ThemeId;
  /** Ein Satz für die Streckenwahl. */
  blurb: string;
  /** Schwierigkeit 1 (leicht) bis 3 (anspruchsvoll) – nur zur Anzeige. */
  grade: number;
  /** Stützpunkte der Mittellinie [x, z, höhe] in Metern, in Fahrtrichtung. */
  points: number[][];
  /** Faktor auf x und z aller Stützpunkte. */
  scale?: number;
  /** true = gleichmäßige Catmull-Rom-Kurve (alte Strecke), sonst zentripetal (ohne Überschwinger). */
  uniform?: boolean;
  /** Halbe Breite der Fahrbahn. */
  roadHalf: number;
  /** Breite des Seitenstreifens zwischen Fahrbahn und Bande. */
  shoulder: number;
  /** Startlinie liegt an diesem Stützpunkt. */
  startAt: number;
  laps: number;
  /** Kurvenüberhöhung: Querneigung = Krümmung × bank (0 = flach). */
  bank?: number;
  /** So tief unter der Fahrbahn gilt ein Kart als abgestürzt. */
  fallDepth?: number;
  pads: { at: number; lat: number; halfWidth?: number }[];
  boxRows: number[];
  /** Höchstens zwei, nicht verschachtelt; beide Wege zählen für die Platzierung gleich. */
  branches?: BranchDef[];
  /** Wo das Wahrzeichen der Welt steht (z. B. der Leuchtturm) – Stützpunkt-Einheiten der Hauptstrecke. */
  landmarkAt?: number;
  /** Verkehr auf der Hauptstrecke (siehe mechanics.ts). */
  traffic?: TrafficDef;
  /** Ein Satz dazu, was diese Strecke von den anderen unterscheidet – für die Streckenwahl. */
  twist?: string;
  /**
   * Zwei Zeitalter im Wechsel (mechanics.ts, Era): Periode und Dauer des ersten in Sekunden, Namen und Meldungen.
   * Bruchstellen und Tore mit era hängen daran.
   */
  eras?: { period: number; split: number; names: [string, string]; notes: [string, string] };
  /** Ebbe und Flut: Wasserhöhe bei Ebbe und Flut (Meter), Periode und Versatz in Sekunden. */
  tide?: { low: number; high: number; period: number; phase: number };
  /** Höhe des Meeresspiegels für Tauchstrecken (PathFeatures.dives); ohne Angabe 0. */
  sea?: number;
  /** Anteil der Schwerkraft auf dieser Strecke (Mond: etwa 0,38); ohne Angabe 1. */
  gravity?: number;
  /**
   * Flug nach einem Abschuss (Kraterflug; mechanics.ts „Fliegen“): sink = Sinken im Gleitflug in m/s (ohne Angabe
   * GLIDE_SINK) – die Ideallinie über den Flugstrecken fällt dann entsprechend steiler. rise = wer über einer Flugstrecke
   * schneller als so viel m/s steigt (eine Sprungplatte schießt ihn hinauf), fliegt erst ballistisch bis kurz vor den
   * Scheitel; dann öffnet sich der Gleiter. Ohne Angabe bremst die Luft jedes Steigen sofort ab. land = Landeanflug: wer
   * mehr als so viele Meter über der Ideallinie gleitet (und gerade in keinem Aufwind steht), sinkt schneller – wie neben
   * dem Korridor (GLIDE_EDGE, GLIDE_DROP). So kommt auch an, wer alle Aufwinde mitgenommen hat, wo die Ideallinie zur
   * Landung steil abfällt. Ohne Angabe trägt die Luft in jeder Höhe gleich.
   */
  flight?: { sink?: number; rise?: number; land?: number };
  /**
   * Dunkle Strecke (Gewitterkamm): Die Welt ist finster, Blitze erhellen sie für Augenblicke (mechanics.ts, stormLight).
   * flashes = fernes Wetterleuchten ohne Einschlag: Takt und Versatz in Sekunden, Helligkeit 0…1.
   */
  dark?: { flashes: { period: number; phase: number; power: number }[] };
  /**
   * U-Bahn (Neonhochbahn): Die Linie folgt dem Gleisgraben der Abzweigung branch (BranchDef.trench) und läuft an beiden
   * Enden in einen Tunnel. Fahrplan wie MetroPlan (mechanics.ts): speed in m/s, accel in m/s², dwell und period in
   * Sekunden, phase in Sekunden. Gehalten wird so, dass der Zug den Graben genau überdeckt.
   */
  metro?: { branch: number; speed: number; accel: number; dwell: number; period: number; phase: number };
  /**
   * Straßenbahn (Dächerjagd): fährt nach Fahrplan auf der Spur lat (Meter, rechts positiv) der Hauptstrecke von from bis
   * to (Stützpunkt-Einheiten). Davor kommt sie über die Punkte enter ([x, z] wie die Stützpunkte, mit scale) aus der
   * Remise, danach biegt sie über die Punkte leave in eine Seitengasse ab. Gehalten wird mit der Spitze bei stop
   * (Haltestelle). Fahrplan wie MetroPlan (mechanics.ts): speed in m/s, accel in m/s², dwell, period und phase in Sekunden.
   * So viele Züge, dass alle period Sekunden einer kommt.
   */
  tram?: { from: number; to: number; lat: number; stop: number; speed: number; accel: number; dwell: number; period: number; phase: number; enter: number[][]; leave: number[][] };
  /**
   * Raupentransporter (Startrampe, mechanics.ts: CrawlerPlan): Er kriecht in seinem Graben hin und her. Am Ende 0 steht die
   * Mitte seiner Plattform über der Mitte des Grabens (trench) der Abkürzung branch – genau auf Höhe ihrer Fahrbahn –, am
   * Ende 1 bei to [x, z] (Meter, wie die Stützpunkte). floor = Höhe der Sohle des Kriechwegs. travel und dwell (Halt am
   * Ende 0 und 1) in Sekunden, phase in Sekunden. Ein Tor an der Mündung der Abkürzung ist nur offen, solange die
   * Plattform den Graben überbrückt, wenn man dort ankommt.
   */
  crawler?: { branch: number; to: [number, number]; floor: number; travel: number; dwell: [number, number]; phase: number };
  /**
   * Turmuhr (Uhrturm, mechanics.ts: Clock): Eine Sekunde Rennzeit ist eine Minute. quarter = Dauer einer Viertelstunde,
   * swing = so lange schwenkt der Minutenzeiger am Ende jeder Viertelstunde um 90°, phase = Versatz – alles in Sekunden.
   */
  clock?: { quarter: number; swing: number; phase: number };
  /**
   * Drehscheiben (Uhrturm, mechanics.ts: Turntable): liegende Zahnräder unter der Fahrbahn bei (x, z) mit Oberkante y,
   * Halbmesser r und fester Nabe hub (Meter). Sie nehmen mit, was auf ihnen steht. kind:
   * - 'gang' (Standard): gleichmäßig, spin Grad je Sekunde (positiv im Uhrzeigersinn, von oben gesehen);
   * - 'hemmung': ruckweise – alle period Sekunden ein Schritt von spin Grad, der on Sekunden dauert;
   * - 'unruh': hin und her mit dem Ausschlag spin Grad und der Schwingdauer period Sekunden;
   * - 'minute': mit dem Minutenzeiger der Turmuhr (spin = Faktor, 1 = dreht wie der Zeiger).
   * phase in Sekunden. Die Fahrbahn über einer Scheibe muss eben sein und genau auf Höhe y liegen.
   */
  turntables?: { x: number; z: number; y: number; r: number; hub?: number; kind?: 'gang' | 'hemmung' | 'unruh' | 'minute'; spin: number; period?: number; phase?: number; on?: number }[];
  /**
   * Stahlkugeln (Flipperhalle, game/flipper.ts: Ball): Weg als Punkte [x, z, Höhe der Kugelmitte, Tempo in m/s] (mit scale wie
   * die Stützpunkte), Takt und Versatz in Sekunden, radius in Metern; every/slot: nur in jedem every-ten Zyklus (Multiball).
   */
  pinballs?: { points: number[][]; period: number; phase: number; radius?: number; every?: number; slot?: number }[];
  /**
   * Zirkuskanone (Zirkuskuppel, mechanics.ts: Cannon): at = Stützpunkt-Einheiten der Hauptstrecke einer Schanze mit Lücke
   * (ramps mit gap) – an deren Kante steht die Mündung, muzzle Meter über der Fahrbahn, davor liegt der Ladetrichter (load
   * Meter). Wer am Boden hineinfährt, wird sofort geschossen: auf das Ziel, auf das das Rohr gerade zeigt. Die Ziele aims
   * der Reihe nach, jedes hold Sekunden lang, dann wieder von vorn (Versatz phase Sekunden); ein Ziel ist eine Landestelle
   * (at in Stützpunkt-Einheiten, lat in Metern – ein Netz in der Lücke oder die Fahrbahn dahinter) und die Flugzeit in
   * Sekunden. Daraus folgt der Schuss; jede Landestelle muss Boden sein.
   */
  cannon?: { at: number; muzzle: number; load: number; phase: number; aims: { at: number; lat: number; time: number; hold: number }[] };
  /** Kippbretter (Strecke Kippbrett, brett.ts): Platten, die im festen Takt um eine waagerechte Achse kippen – samt Löchern und Stahlkugeln. */
  boards?: BoardDef[];
}

export interface BoostPad {
  seg: number;
  length: number;
  lat: number;
  halfWidth: number;
}

/** Sprungplatte: wer darüberfährt, wird hochgeschleudert. */
export interface Launcher {
  seg: number;
  length: number;
  lat: number;
  halfWidth: number;
  /** Steiggeschwindigkeit in m/s. */
  power: number;
}

export interface Hazard {
  seg: number;
  amp: number;
  /** Periode in Ticks. */
  period: number;
  phase: number;
}

export const EDGE_OPEN_L = 1;
export const EDGE_OPEN_R = 2;
export const EDGE_GAP = 4;
export const EDGE_DECK = 8;
/** Auf einer Sprungschanze (nur für die Darstellung). */
export const EDGE_RAMP = 16;
/** In einem Tunnel bzw. einer Höhle (Darstellung, Kamera). */
export const EDGE_TUNNEL = 32;
/** Flugstrecke: Lücke, über der das Kart gleitet statt zu fallen. */
export const EDGE_GLIDE = 256;
/**
 * Schwimmendes Stück (Ponton samt Übergängen): die Höhe ändert sich mit der Zeit (heaveAt).
 * Die stehende Welt zeichnet hier keine Fahrbahn – das übernimmt die Darstellung der Pontons.
 * (Ebenso auf einem Kippbrett, brett.ts: boardLift – dort zeichnet die Darstellung des Bretts.)
 */
export const EDGE_FLOAT = 512;
/**
 * Bruchzone: hier bricht im Lauf des Rennens Fahrbahn weg (Track.holes). Auch diese Abschnitte
 * zeichnet nicht die stehende Welt, sondern die Darstellung der Mechanik – Platte für Platte.
 */
export const EDGE_BROKEN = 1024;
/**
 * Fluss: hier ist die Fahrbahn Wasser, Boden gibt es nur auf den Flößen, die darauf treiben (Track.rivers).
 * Wasser und Flöße zeichnet die Darstellung der Mechanik; Banden gibt es keine.
 */
export const EDGE_RIVER = 2048;
/**
 * Schiene: Hier sitzt das Kart auf einer Schiene und rollt wie ein Achterbahnwagen (Track.rails; sim.ts).
 * Banden gibt es keine, die Schienen stehen frei auf ihrem Gerüst.
 */
export const EDGE_RAIL = 4096;
/** Magnettrommel: Die Fahrbahn läuft an der Innenwand einer Trommel (Track.drums, Track.roll). */
export const EDGE_DRUM = 8192;
/** Schwebeband (Neonhochbahn): Das Kart schwebt über einem Magnetband (Track.bands). */
export const EDGE_BAND = 16384;
/**
 * Verdreht: Gerechnet wird hier flach, gezeigt wird die Fahrbahn um eine Achse über ihr gedreht (Track.roll, Track.twist,
 * twistWarp) – auf dem Schwebeband an einer Fassade. (Die Magnettrommel zeigt die Bahn aufrecht und dreht die Halle.)
 */
export const EDGE_TWIST = 32768;
/**
 * An Gabelung und Einmündung liegen zwei Fahrbahnen nebeneinander: auf der
 * Seite zur anderen hin steht keine Bande, und der Boden geht einfach weiter.
 */
export const EDGE_FREE_L = 64;
export const EDGE_FREE_R = 128;

/** "Hier ist kein Boden" – das Kart fällt. */
export const NO_GROUND = -1e6;

export interface Branch {
  /** Erster Abschnitt und Anzahl der eigenen Abschnitte. */
  first: number;
  count: number;
  /** Abschnitt der Hauptstrecke an der Gabelung bzw. Einmündung. */
  from: number;
  to: number;
  /** Auf welcher Seite der Hauptstrecke sie abgeht: -1 links, 1 rechts. */
  side: number;
}

export interface Track {
  def: TrackDef;
  index: number;
  /** Anzahl Abschnitte der Hauptstrecke; Abschnitt 0 beginnt an der Startlinie. */
  n: number;
  /** Alle Abschnitte einschließlich der Abzweigungen (Länge der Felder unten). */
  total: number;
  /** Länge eines Abschnitts in Metern (knapp 1), waagerecht gemessen. */
  step: number;
  /** Länge einer Runde über die Hauptstrecke. */
  length: number;
  px: Float64Array;
  pz: Float64Array;
  /** Höhe der Fahrbahnmitte. */
  py: Float64Array;
  /** Höhe ohne Schanzen und Kuppen – dort liegt das Gelände darunter. */
  base: Float64Array;
  /** Fahrtrichtung (Einheitsvektor, waagerecht). */
  tx: Float64Array;
  tz: Float64Array;
  /** Krümmung in 1/m, positiv = Rechtskurve. */
  curv: Float64Array;
  /** Querneigung: Höhenänderung pro Meter nach rechts. */
  bank: Float64Array;
  /** Halbe Fahrbahnbreite je Abschnitt. */
  rh: Float64Array;
  /** Abstand der Bande (bzw. der Kante) von der Mittellinie je Abschnitt. */
  wh: Float64Array;
  /**
   * Auf der Seite ohne Bande (EDGE_FREE_*): so weit reicht der Platz dort –
   * mehr als wh, solange die Nachbarfahrbahn daneben liegt; am Ende der Zone
   * läuft der Wert auf wh zu.
   */
  free: Float64Array;
  /**
   * Wo zwei Fahrbahnen ineinander liegen: der Abschnitt des anderen Wegs
   * gleich nebenan (sonst −1). Damit lässt sich "ich bin hier, will aber dort
   * entlang" auflösen, solange beide Wege noch eins sind.
   */
  twin: Int32Array;
  /** EDGE_*-Bits je Abschnitt. */
  edge: Uint16Array;
  /** Untergrund je Abschnitt: Nummer in SURFACES (surface.ts). */
  surf: Uint8Array;
  /** Abschnitt, an dem ein hier abgestürztes Kart wieder aufgesetzt wird. */
  respawn: Int32Array;
  /** Nachfolger und Vorgänger in Fahrtrichtung. */
  next: Int32Array;
  prev: Int32Array;
  /** Hauptstrecke: erster Abschnitt der Abzweigung, die hier abgeht – sonst −1. */
  fork: Int32Array;
  /** −1 = Hauptstrecke, sonst Nummer der Abzweigung. */
  branchOf: Int8Array;
  branches: Branch[];
  /**
   * Fortschritt in Abschnitten der Hauptstrecke (0 … n). In einer Abzweigung
   * läuft er gleichmäßig von der Gabelung zur Einmündung – beide Wege zählen
   * für Runden und Platzierung gleich viel.
   */
  prog: Float64Array;
  /** Abschnitte in der Nähe jedes Abschnitts (für projectOnTrack): cand[candAt[i] … candAt[i+1]). */
  cand: Int32Array;
  candAt: Int32Array;
  fallDepth: number;
  /** Abschnitt der Hauptstrecke, neben dem das Wahrzeichen der Welt steht. */
  landmark: number;
  pads: BoostPad[];
  launchers: Launcher[];
  /**
   * Trampoline (mechanics.ts) und je Abschnitt, welche (höchstens zwei) dort liegen – Nummer in trampolines, −1 = keins.
   * Liegt eins in einer Lücke, ist es dort der Boden (groundAt).
   */
  trampolines: Trampoline[];
  trampA: Int16Array;
  trampB: Int16Array;
  /** Orgelwind (Orgelwerk): Felder über Pfeifen, die im Takt blasen (mechanics.ts „Orgelwind“). */
  pipes: Pipe[];
  /** Anteil der Schwerkraft (1 = Erde). */
  gravity: number;
  /** Sinken im Gleitflug (m/s), ab welchem Steigen ein Abschuss erst ballistisch fliegt, Höhe des Landeanflugs (TrackDef.flight). */
  glideSink: number;
  glideRise: number;
  glideLand: number;
  /** Dunkle Strecke: es ist finster, Blitze erhellen sie (mechanics.ts, stormLight). */
  dark: boolean;
  /** Fernes Wetterleuchten einer dunklen Strecke. */
  flashes: Flash[];
  /** Item-Kisten; rocket = Raketenkiste (PathFeatures.rocketRows). */
  boxes: { x: number; y: number; z: number; seg: number; rocket: boolean }[];
  hazards: Hazard[];
  /** Streckenmechanik (mechanics.ts): Verkehr, Geysire und Lavabomben, steigende Lava. */
  vehicles: Vehicle[];
  pulses: Pulse[];
  floods: Flood[];
  belts: Belt[];
  /** Fliegen: Aufwinde und Schubringe über den Flugstrecken (Abschnitte mit EDGE_GLIDE). */
  thermals: Thermal[];
  rings: Ring[];
  /** Ebbe und Flut (null = keine) und je Abschnitt, ob sie dort gilt. */
  tide: Tide | null;
  tidal: Uint8Array;
  /** Tauchstrecken: 1 je Abschnitt, der unter Wasser liegt; sea = Höhe des Meeresspiegels. */
  deep: Uint8Array;
  sea: number;
  /** Böen (mechanics.ts). */
  winds: Wind[];
  /** Flussstücke mit ihren Floßbahnen (mechanics.ts). */
  rivers: River[];
  /** Schienenstücke (mechanics.ts). */
  rails: Rail[];
  /** Magnettrommeln (mechanics.ts) und die Verdrehung je Abschnitt (Radiant; außerhalb 0). */
  drums: Drum[];
  roll: Float32Array;
  /** Abstand der Drehachse über der Fahrbahn, wo das Bild verdreht ist (EDGE_TWIST; sonst 0). */
  twist: Float32Array;
  /** Schwebebänder und ihre Prallpoller (mechanics.ts). */
  bands: Band[];
  bumpers: Bumper[];
  /** U-Bahn: Linie und Züge (null = keine). Die Züge stehen mit in vehicles. */
  metro: MetroLine | null;
  /** Raupentransporter (Startrampe; sonst null). */
  crawler: Crawler | null;
  /** Zirkuskanone (Zirkuskuppel; sonst null). */
  cannon: Cannon | null;
  /** Portale (mechanics.ts). */
  portals: Portal[];
  /** Fährt hier ein Fahrzeug mit befahrbarem Dach (mechanics.ts: VehicleSpec.roofs)? */
  roofed: boolean;
  /** Größenringe (mechanics.ts). */
  sizers: Sizer[];
  /** Seifenblasen (Seifenwerk, blasen.ts): die Blasenbahnen. */
  blasen: Blase[];
  /** Je Abzweigung: 0 = für alle offen; −1 / +1 = nur für winzige bzw. riesige Karts (Größentor an der Mündung). */
  branchOnly: Int8Array;
  /**
   * Pontons und je Abschnitt, welche (höchstens zwei) seine Höhe bestimmen und mit welchem Gewicht:
   * Höhe über der Ruhelage = floatWA·Hub(floatA) + floatWB·Hub(floatB); −1 = keiner.
   */
  pontoons: Pontoon[];
  /** Pendelt eine der Hängebrücken auch seitlich (Pontoon.sway)? */
  swaying: boolean;
  floatA: Int16Array;
  floatB: Int16Array;
  floatWA: Float32Array;
  floatWB: Float32Array;
  /** Bruchstellen und Tore (mechanics.ts). */
  holes: Hole[];
  gates: Gate[];
  /** Zeitalter der Strecke (mechanics.ts) – null: sie hat keine. */
  era: Era | null;
  /** Turmuhr (Uhrturm; sonst null) und Drehscheiben (mechanics.ts „Uhrturm“). */
  clock: Clock | null;
  turntables: Turntable[];
  laps: number;
  /** Flipperhalle (game/flipper.ts): Pilzbumper, Flipperarme, Stahlkugeln. */
  pops: Pop[];
  flippers: Flipper[];
  pinballs: Ball[];
  /**
   * Kippbretter (brett.ts) und je Abschnitt: auf welchem (−1 = keinem) und mit welchem Gewicht (1 auf dem Brett, im
   * Übergang an den Enden weniger); dazu die Löcher in Reichweite je Abschnitt (boardHoleIdx[boardHoleAt[i] … boardHoleAt[i+1]))
   * und die Stahlkugeln.
   */
  boards: Board[];
  boardOf: Int8Array;
  boardW: Float32Array;
  boardHoleAt: Int32Array;
  boardHoleIdx: Int32Array;
  balls: BoardBall[];
}

/** Prallpoller am Rand eines Schwebebands. */
export interface Bumper {
  seg: number;
  lat: number;
  x: number;
  y: number;
  z: number;
}

/**
 * Linie der U-Bahn: im Meterabstand abgetastet (Lage und Höhe der Schienenoberkante, Fahrtrichtung). Sie liegt gerade im
 * Gleisgraben ihrer Abzweigung und taucht an beiden Enden unter die Fahrbahn ab.
 */
/**
 * Raupentransporter (Startrampe): Kriechweg von Ende 0 (x0, z0 – Mitte der Plattform über dem Graben der Abkürzung) in
 * Richtung (ux, uz) bis zum Ende 1, Fahrplan, Höhe der Sohle und der Plattform-Oberkante; first … last = die Abschnitte der
 * Abkürzung ohne Fahrbahn (über dem Graben).
 */
export interface Crawler {
  plan: CrawlerPlan;
  x0: number;
  z0: number;
  ux: number;
  uz: number;
  floor: number;
  top: number;
  branch: number;
  first: number;
  last: number;
  /** So weit (Meter) darf die Plattform vom Ende 0 weg sein, und sie überbrückt den Graben noch ganz. */
  cover: number;
}

/** Wo der Raupentransporter zur Rennzeit time steht: Mitte (x, z) und Tempo (m/s). */
export function crawlerPose(c: Crawler, time: number, out: { x: number; z: number; vx: number; vz: number }): { x: number; z: number; vx: number; vz: number } {
  const s = crawlerAt(c.plan, time);
  const v = crawlerSpeed(c.plan, time);
  out.x = c.x0 + c.ux * s;
  out.z = c.z0 + c.uz * s;
  out.vx = c.ux * v;
  out.vz = c.uz * v;
  return out;
}

export interface MetroLine {
  n: number;
  x: Float64Array;
  y: Float64Array;
  z: Float64Array;
  tx: number;
  tz: number;
  /** Graben: erster und letzter Abschnitt der Abzweigung, Meter ab Linienanfang. */
  first: number;
  last: number;
  s0: number;
  s1: number;
  /** Mitte und Reichweite: Wer weiter weg ist, kann keinen Zug berühren (zum schnellen Aussieben). */
  cx: number;
  cz: number;
  reach: number;
  plan: MetroPlan;
  branch: number;
}

export const PAD_LENGTH = 7;
export const PAD_HALF_WIDTH = 2;
const BOX_LATERALS = [-0.65, -0.22, 0.22, 0.65];
/** So weit vor einer Lücke wird ein abgestürztes Kart aufgesetzt – genug Anlauf für den Sprung. */
const RESPAWN_RUNUP = 26;

function catmull(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

/** Zentripetale Catmull-Rom-Kurve: bleibt auch bei ungleichen Punktabständen ohne Schlenker. */
function centripetal(p0: number[], p1: number[], p2: number[], p3: number[], t: number, out: number[]): void {
  const k01 = Math.sqrt(Math.hypot(p1[0] - p0[0], p1[1] - p0[1])) || 1e-3;
  const k12 = Math.sqrt(Math.hypot(p2[0] - p1[0], p2[1] - p1[1])) || 1e-3;
  const k23 = Math.sqrt(Math.hypot(p3[0] - p2[0], p3[1] - p2[1])) || 1e-3;
  const t0 = 0;
  const t1 = k01;
  const t2 = t1 + k12;
  const t3 = t2 + k23;
  const u = t1 + (t2 - t1) * t;
  for (let c = 0; c < 3; c++) {
    const a1 = ((t1 - u) / (t1 - t0)) * p0[c] + ((u - t0) / (t1 - t0)) * p1[c];
    const a2 = ((t2 - u) / (t2 - t1)) * p1[c] + ((u - t1) / (t2 - t1)) * p2[c];
    const a3 = ((t3 - u) / (t3 - t2)) * p2[c] + ((u - t2) / (t3 - t2)) * p3[c];
    const b1 = ((t2 - u) / (t2 - t0)) * a1 + ((u - t0) / (t2 - t0)) * a2;
    const b2 = ((t3 - u) / (t3 - t1)) * a2 + ((u - t1) / (t3 - t1)) * a3;
    out[c] = ((t2 - u) / (t2 - t1)) * b1 + ((u - t1) / (t2 - t1)) * b2;
  }
}

const SUB = 48;
/** So viele Abschnitte weit sucht projectOnTrack um den zuletzt bekannten herum. */
const SEARCH = 12;
/** So weit wird an Gabelung und Einmündung nach dem Nachbarweg geschaut (Abschnitte). */
const ZONE_SCAN = 110;
/** Abstand der Hilfspunkte, über die eine Abzweigung die Hauptstrecke verlässt und wieder erreicht (Meter). */
const GUIDE = 9;

interface Sampled {
  count: number;
  step: number;
  length: number;
  x: Float64Array;
  z: Float64Array;
  y: Float64Array;
  /** Stützpunkt-Einheiten → Meter ab Beginn. */
  meters(u: number): number;
}

/**
 * Tastet die Kurve durch ctrl in gleich langen Schritten ab.
 * Geschlossen: alle Punkte, beginnend bei startAt; Abschnitt 0 liegt auf dem Startpunkt.
 * Offen: von ctrl[1] bis ctrl[vorletzter]; der erste und letzte Punkt geben nur
 * die Richtung an den Enden vor. Die beiden Endpunkte selbst gehören nicht dazu
 * (dort liegt die Hauptstrecke).
 */
function sample(ctrl: number[][], closed: boolean, startAt: number, uniform: boolean, wantStep: number): Sampled {
  const m = ctrl.length;
  const spans = closed ? m : m - 3;
  const at = (i: number): number[] => ctrl[closed ? ((i % m) + m) % m : i];
  const fine: number[][] = [];
  const tmp = [0, 0, 0];
  for (let k = 0; k < spans; k++) {
    const i = closed ? startAt + k : k + 1;
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    for (let s = 0; s < SUB; s++) {
      const t = s / SUB;
      if (uniform) {
        fine.push([catmull(p0[0], p1[0], p2[0], p3[0], t), catmull(p0[1], p1[1], p2[1], p3[1], t), catmull(p0[2], p1[2], p2[2], p3[2], t)]);
      } else {
        centripetal(p0, p1, p2, p3, t, tmp);
        fine.push([tmp[0], tmp[1], tmp[2]]);
      }
    }
  }
  if (!closed) fine.push([ctrl[m - 2][0], ctrl[m - 2][1], ctrl[m - 2][2]]);
  const pieces = closed ? fine.length : fine.length - 1;
  const cum = new Float64Array(pieces + 1);
  for (let i = 0; i < pieces; i++) {
    const a = fine[i];
    const b = fine[(i + 1) % fine.length];
    cum[i + 1] = cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  const length = cum[pieces];
  const parts = Math.max(closed ? 8 : 2, Math.round(length / wantStep));
  const step = length / parts;
  const count = closed ? parts : parts - 1;
  const x = new Float64Array(count);
  const z = new Float64Array(count);
  const y = new Float64Array(count);
  let j = 0;
  for (let i = 0; i < count; i++) {
    const d = (closed ? i : i + 1) * step;
    while (j < pieces - 1 && cum[j + 1] < d) j++;
    const a = fine[j];
    const b = fine[(j + 1) % fine.length];
    const f = (d - cum[j]) / (cum[j + 1] - cum[j]);
    x[i] = a[0] + (b[0] - a[0]) * f;
    z[i] = a[1] + (b[1] - a[1]) * f;
    y[i] = a[2] + (b[2] - a[2]) * f;
  }
  const meters = (u: number): number => {
    const k = closed ? (((u - startAt) % m) + m) % m : Math.max(0, Math.min(spans, u));
    const f = k * SUB;
    const i0 = Math.min(pieces - 1, Math.floor(f));
    return cum[i0] + (cum[i0 + 1] - cum[i0]) * (f - i0);
  };
  return { count, step, length, x, z, y, meters };
}

/** Ein Weg im Netz (Hauptstrecke oder Abzweigung) samt dem, was auf ihm liegt. */
interface PathCtx {
  /** Nummer des ersten Abschnitts und Anzahl. */
  off: number;
  count: number;
  closed: boolean;
  step: number;
  length: number;
  meters(u: number): number;
  f: PathFeatures;
  roadHalf: number;
  shoulder: number;
}

function smoothStep(x: number): number {
  const k = Math.max(0, Math.min(1, x));
  return k * k * (3 - 2 * k);
}

export function buildTrack(def: TrackDef, index = 0): Track {
  const scale = def.scale ?? 1;
  const scaled = (p: number[]): number[] => [p[0] * scale, p[1] * scale, p[2] ?? 0];

  // 1. Hauptstrecke abtasten, beginnend an der Startlinie.
  const main = sample(def.points.map(scaled), true, def.startAt, def.uniform === true, 1);
  const n = main.count;
  const step = main.step;
  const length = main.length;
  const mainSeg = (u: number): number => Math.round(main.meters(u) / step) % n;

  // 2. Abzweigungen: von einem Punkt der Hauptstrecke zu einem späteren.
  const paths: PathCtx[] = [
    { off: 0, count: n, closed: true, step, length, meters: main.meters, f: def, roadHalf: def.roadHalf, shoulder: def.shoulder },
  ];
  const sampled: Sampled[] = [main];
  const branches: Branch[] = [];
  let total = n;
  for (const b of def.branches ?? []) {
    const from = mainSeg(b.from);
    const to = mainSeg(b.to);
    const P = (i: number): number[] => {
      const k = ((i % n) + n) % n;
      return [main.x[k], main.z[k], main.y[k]];
    };
    // Je ein Hilfspunkt auf der Hauptstrecke kurz hinter der Gabelung und kurz
    // vor der Einmündung: so löst sich die Abzweigung ohne Knick und kommt
    // ohne Knick zurück. (Die Punkte davor und dahinter geben nur die Richtung vor.)
    const own = b.points.length;
    const s = sample([P(from - GUIDE), P(from), P(from + GUIDE), ...b.points.map(scaled), P(to - GUIDE), P(to), P(to + GUIDE)], false, 0, false, step);
    // Stützpunkt-Einheiten der Beschreibung (0 = Gabelung, 1 = erster eigener
    // Punkt, own + 1 = Einmündung) → Einheiten der Kurve mit den Hilfspunkten.
    const inner = (u: number): number => (u <= 1 ? 2 * Math.max(0, u) : u <= own ? u + 1 : own + 1 + 2 * Math.min(1, u - own));
    paths.push({
      off: total,
      count: s.count,
      closed: false,
      step: s.step,
      length: s.length,
      meters: (u) => s.meters(inner(u)),
      f: b,
      roadHalf: b.roadHalf ?? def.roadHalf,
      shoulder: b.shoulder ?? def.shoulder,
    });
    sampled.push(s);
    branches.push({ first: total, count: s.count, from, to, side: 1 });
    total += s.count;
  }

  // 3. Felder für alle Abschnitte, Verweise auf Vorgänger und Nachfolger.
  const px = new Float64Array(total);
  const pz = new Float64Array(total);
  const py = new Float64Array(total);
  const next = new Int32Array(total);
  const prev = new Int32Array(total);
  const fork = new Int32Array(total).fill(-1);
  const branchOf = new Int8Array(total).fill(-1);
  const prog = new Float64Array(total);
  paths.forEach((p, k) => {
    px.set(sampled[k].x, p.off);
    pz.set(sampled[k].z, p.off);
    py.set(sampled[k].y, p.off);
  });
  for (let i = 0; i < n; i++) {
    next[i] = (i + 1) % n;
    prev[i] = (i - 1 + n) % n;
    prog[i] = i;
  }
  branches.forEach((b, k) => {
    const covered = (b.to - b.from + n) % n;
    for (let j = 0; j < b.count; j++) {
      const g = b.first + j;
      next[g] = j === b.count - 1 ? b.to : g + 1;
      prev[g] = j === 0 ? b.from : g - 1;
      branchOf[g] = k;
      prog[g] = (b.from + ((j + 1) * covered) / (b.count + 1)) % n;
    }
    fork[b.from] = b.first;
  });

  const tx = new Float64Array(total);
  const tz = new Float64Array(total);
  const curv = new Float64Array(total);
  for (let i = 0; i < total; i++) {
    const dx = px[next[i]] - px[prev[i]];
    const dz = pz[next[i]] - pz[prev[i]];
    const l = Math.hypot(dx, dz);
    tx[i] = dx / l;
    tz[i] = dz / l;
  }
  for (let i = 0; i < total; i++) {
    const a = prev[i];
    const b = next[i];
    // Drehung der Tangente pro Meter; Kreuzprodukt > 0 heißt Richtung +Winkel = links.
    const cross = tz[a] * tx[b] - tx[a] * tz[b];
    curv[i] = -Math.asin(Math.max(-1, Math.min(1, cross))) / (2 * step);
  }

  /** Abschnitt Nummer local auf einem Weg – oder −1, wenn es ihn dort nicht gibt. */
  const idx = (p: PathCtx, local: number): number =>
    p.closed ? p.off + (((local % p.count) + p.count) % p.count) : local < 0 || local >= p.count ? -1 : p.off + local;
  /** Offene Wege beginnen einen Schritt hinter der Gabelung. */
  const lead = (p: PathCtx): number => (p.closed ? 0 : 1);
  const segAt = (p: PathCtx, u: number): number => {
    const local = Math.round(p.meters(u) / p.step) - lead(p);
    return idx(p, p.closed ? local : Math.max(0, Math.min(p.count - 1, local)));
  };
  /** Ruft fn für alle Abschnitte von Meter a über len Meter auf (u = Anteil 0..1). */
  const span = (p: PathCtx, a: number, len: number, fn: (seg: number, u: number) => void): void => {
    const first = Math.ceil(a / p.step) - lead(p);
    const count = Math.max(1, Math.round(len / p.step));
    for (let k = 0; k < count; k++) {
      const g = idx(p, first + k);
      if (g >= 0) fn(g, (k + 0.5) / count);
    }
  };
  const spanU = (p: PathCtx, from: number, to: number, fn: (seg: number, u: number) => void): void => {
    const a = p.meters(from);
    let len = p.meters(to) - a;
    if (len <= 0) {
      if (!p.closed) return;
      len += p.length;
    }
    span(p, a, len, fn);
  };

  // 4. Breiten
  const rh = new Float64Array(total);
  const wh = new Float64Array(total);
  for (const p of paths) {
    for (let k = 0; k < p.count; k++) {
      rh[p.off + k] = p.roadHalf;
      wh[p.off + k] = p.roadHalf + p.shoulder;
    }
    for (const [from, to, road, shoulder] of p.f.widths ?? []) {
      const a = p.meters(from);
      let len = p.meters(to) - a;
      if (len <= 0) len += p.length;
      const blend = Math.min(10, len / 3);
      span(p, a, len, (seg, u) => {
        const d = Math.min(u, 1 - u) * len;
        const s = smoothStep(d / blend);
        rh[seg] = p.roadHalf + (road - p.roadHalf) * s;
        wh[seg] = p.roadHalf + p.shoulder + (road + shoulder - p.roadHalf - p.shoulder) * s;
      });
    }
  }

  // 5. Kurvenüberhöhung: aus der Krümmung, in Steilkurven fest vorgegeben, dann geglättet.
  const bank = new Float64Array(total);
  {
    const raw = new Float64Array(total);
    const bankK = def.bank ?? 0;
    for (let i = 0; i < total; i++) raw[i] = Math.max(-0.2, Math.min(0.2, -curv[i] * bankK));
    for (const p of paths) {
      for (const [from, to, value] of p.f.banks ?? []) {
        const a = p.meters(from);
        let len = p.meters(to) - a;
        if (len <= 0) len += p.length;
        const blend = Math.min(14, len / 3);
        span(p, a, len, (seg, u) => {
          const s = smoothStep((Math.min(u, 1 - u) * len) / blend);
          raw[seg] += (value - raw[seg]) * s;
        });
      }
    }
    const W = 7;
    for (let i = 0; i < total; i++) {
      let sum = raw[i];
      let a = i;
      let b = i;
      for (let k = 0; k < W; k++) {
        a = prev[a];
        b = next[b];
        sum += raw[a] + raw[b];
      }
      bank[i] = sum / (2 * W + 1);
    }
  }

  // 6. Gabelung und Einmündung: solange beide Fahrbahnen ineinander liegen,
  // steht zwischen ihnen keine Bande, und die Abzweigung liegt in der Ebene der
  // Hauptstrecke. Erst wo beide samt Seitenstreifen nebeneinander passen,
  // beginnen die Banden – als Keil, der von der Mitte her zusammenläuft.
  const edge = new Uint16Array(total);
  const free = Float64Array.from(wh);
  const twin = new Int32Array(total).fill(-1);
  const cross: [number, number][] = [];
  branches.forEach((b) => {
    for (const atFork of [true, false]) {
      const mainList: number[] = [];
      let i = atFork ? b.from : b.to;
      for (let k = 0; k < Math.min(ZONE_SCAN, n >> 1); k++) {
        mainList.push(i);
        i = atFork ? next[i] : prev[i];
      }
      const ownList: number[] = [];
      for (let k = 0; k < Math.min(ZONE_SCAN, b.count); k++) ownList.push(atFork ? b.first + k : b.first + b.count - 1 - k);
      /** Nächster Abschnitt aus list und der seitliche Versatz von g aus dessen Sicht. */
      const nearest = (g: number, list: number[]): { seg: number; lat: number } => {
        let best = list[0];
        let bestD = Infinity;
        for (const c of list) {
          const d = (px[g] - px[c]) ** 2 + (pz[g] - pz[c]) ** 2;
          if (d < bestD) {
            bestD = d;
            best = c;
          }
        }
        return { seg: best, lat: (px[g] - px[best]) * -tz[best] + (pz[g] - pz[best]) * tx[best] };
      };
      const own: { g: number; m: number; lat: number; limit: number }[] = [];
      for (const g of ownList) {
        const r = nearest(g, mainList);
        const limit = wh[g] + wh[r.seg] + 0.6;
        if (Math.abs(r.lat) >= limit) break;
        own.push({ g, m: r.seg, lat: r.lat, limit });
      }
      if (own.length === 0) continue;
      const side = own[own.length - 1].lat >= 0 ? 1 : -1;
      if (atFork) b.side = side;
      let offH = 0;
      let offB = 0;
      for (const o of own) {
        const sep = Math.abs(o.lat);
        edge[o.g] |= side > 0 ? EDGE_FREE_L : EDGE_FREE_R;
        const w = smoothStep((sep - 0.25 * o.limit) / (0.75 * o.limit));
        // Eine schmalere (oder breitere) Abzweigung übernimmt an der Gabelung
        // die Breite der Hauptstrecke und findet erst im Auseinanderlaufen zu ihrer eigenen.
        rh[o.g] = rh[o.m] + (rh[o.g] - rh[o.m]) * w;
        wh[o.g] = wh[o.m] + (wh[o.g] - wh[o.m]) * w;
        // Platz zur Nachbarin hin: bis zu deren äußerer Bande – und gegen Ende
        // der Zone als Keil auf die eigene Bande zulaufend.
        free[o.g] = Math.min(sep + wh[o.m], wh[o.g] + (o.limit - sep) / 2);
        // Solange beide Fahrbahnen im Grundriss übereinander liegen, liegt die
        // Abzweigung genau in der Ebene der Hauptstrecke (Höhe und Neigung):
        // sonst stünde dort eine Stufe mitten in der Fahrbahn.
        const slope = (py[next[o.m]] - py[o.m]) / step;
        const plane = py[o.m] + o.lat * bank[o.m];
        const rr = tz[o.g] * tz[o.m] + tx[o.g] * tx[o.m];
        const rt = -tz[o.g] * tx[o.m] + tx[o.g] * tz[o.m];
        const planeBank = bank[o.m] * rr + slope * rt;
        offH = plane - py[o.g];
        offB = planeBank - bank[o.g];
        py[o.g] = plane;
        bank[o.g] = planeBank;
        cross.push([o.g, o.m]);
        twin[o.g] = o.m;
      }
      // Erst hinter der Zone findet sie zu ihrer eigenen Höhe – je größer der
      // Unterschied, desto länger die Rampe.
      const ease = Math.round(Math.max(16, Math.min(56, 14 + 14 * Math.abs(offH))));
      const lastOwn = own[own.length - 1].g;
      for (let k = 1; k <= ease; k++) {
        const g = atFork ? lastOwn + k : lastOwn - k;
        if (g < b.first + (b.count >> 1) === !atFork || g < b.first || g >= b.first + b.count) break;
        const f = 1 - smoothStep(k / (ease + 1));
        py[g] += offH * f;
        bank[g] += offB * f;
      }
      const ownZone = own.map((o) => o.g);
      for (const m of mainList) {
        // Abstand zur Abzweigung, senkrecht zu ihr gemessen (also zum nächsten
        // ihrer Abschnitte). Seitlich aus Sicht der Hauptstrecke zu messen
        // führt in die Irre, sobald die Abzweigung schräg wegläuft: der nächste
        // Abschnitt liegt dann längs versetzt, und die Bande der Hauptstrecke
        // stünde quer vor der Abzweigung.
        let twinSeg = ownZone[0];
        let bestD = Infinity;
        for (const g of ownZone) {
          const d = (px[m] - px[g]) ** 2 + (pz[m] - pz[g]) ** 2;
          if (d < bestD) {
            bestD = d;
            twinSeg = g;
          }
        }
        const sep = Math.sqrt(bestD);
        const limit = wh[m] + wh[twinSeg] + 0.6;
        if (sep >= limit) continue;
        edge[m] |= side > 0 ? EDGE_FREE_R : EDGE_FREE_L;
        free[m] = Math.min(sep + wh[twinSeg], wh[m] + (limit - sep) / 2);
        cross.push([m, twinSeg]);
        twin[m] = twinSeg;
      }
    }
  });

  // 7. Kanten, Brücken, Tunnel
  for (const p of paths) {
    for (const [from, to, side] of p.f.open ?? []) {
      spanU(p, from, to, (seg) => {
        if (side <= 0) edge[seg] |= EDGE_OPEN_L;
        if (side >= 0) edge[seg] |= EDGE_OPEN_R;
      });
    }
    for (const [from, to] of p.f.decks ?? []) spanU(p, from, to, (seg) => (edge[seg] |= EDGE_DECK));
    for (const [from, to] of p.f.tunnels ?? []) spanU(p, from, to, (seg) => (edge[seg] |= EDGE_TUNNEL));
  }

  // Untergrund
  const surf = new Uint8Array(total);
  for (const p of paths) {
    const base = SURFACE_INDEX[p.f.surface ?? def.surface ?? 'asphalt'] ?? 0;
    for (let k = 0; k < p.count; k++) surf[p.off + k] = base;
    for (const [from, to, kind] of p.f.surfaces ?? []) spanU(p, from, to, (seg) => (surf[seg] = SURFACE_INDEX[kind] ?? base));
  }

  // 8. Schanzen, Lücken, Kuppen
  const base = Float64Array.from(py);
  const respawn = new Int32Array(total);
  for (let i = 0; i < total; i++) respawn[i] = i;
  for (const p of paths) {
    for (const r of p.f.ramps ?? []) {
      const a = p.meters(r.at);
      const first = Math.ceil(a / p.step) - lead(p);
      const count = Math.max(1, Math.round(r.length / p.step));
      for (let k = 0; k < count; k++) {
        const g = idx(p, first + k);
        if (g < 0) continue;
        const u = (k + 1) / count;
        py[g] += r.height * u * u;
        edge[g] |= EDGE_RAMP;
      }
      if (!r.gap) continue;
      // Lücke direkt hinter der Kante. Davor und dahinter gibt es ein Stück keine
      // Bande, und wer dort seitlich herunterfällt, bekommt denselben Anlauf.
      const gapFirst = first + count;
      const gapCount = Math.max(1, Math.round(r.gap / p.step));
      const backLocal = Math.round((a - RESPAWN_RUNUP) / p.step) - lead(p);
      const back = idx(p, p.closed ? backLocal : Math.max(0, backLocal));
      for (let k = -2; k < gapCount + 6; k++) {
        const g = idx(p, gapFirst + k);
        if (g < 0) continue;
        edge[g] |= EDGE_OPEN_L | EDGE_OPEN_R | EDGE_DECK;
        if (k >= 0 && k < gapCount) edge[g] |= EDGE_GAP;
        if (k < gapCount) respawn[g] = back;
      }
    }
    // Flugstrecken: lange Lücken, über denen geglitten wird. Wer abstürzt, startet wieder vor der Kante.
    for (const [from, to] of p.f.glides ?? []) {
      const a = p.meters(from);
      const backLocal = Math.round((a - RESPAWN_RUNUP) / p.step) - lead(p);
      const back = idx(p, p.closed ? backLocal : Math.max(0, backLocal));
      spanU(p, from, to, (seg) => {
        edge[seg] |= EDGE_GAP | EDGE_GLIDE | EDGE_OPEN_L | EDGE_OPEN_R | EDGE_DECK;
        respawn[seg] = back;
      });
      // Kurz vor der Kante und hinter der Landung keine Bande. Wer vor der Kante seitlich fällt, bekommt den
      // Anlauf; wer hinter der Landung fällt, wird an der Landung wieder aufgesetzt – den Flug hat er geschafft.
      const first = segAt(p, from);
      const last = segAt(p, to);
      for (const g of [prev[first], prev[prev[first]], next[last], next[next[last]]]) {
        edge[g] |= EDGE_OPEN_L | EDGE_OPEN_R | EDGE_DECK;
      }
      respawn[prev[first]] = back;
      respawn[prev[prev[first]]] = back;
    }
    for (const b of p.f.bumps ?? []) {
      span(p, p.meters(b.at), b.length, (seg, u) => {
        const s = Math.sin(Math.PI * u);
        py[seg] += b.height * s * s;
      });
    }
  }
  // Wo zwei Fahrbahnen ineinander liegen, kann man nicht seitlich herunterfallen.
  for (let i = 0; i < total; i++) {
    if (edge[i] & EDGE_FREE_L) edge[i] &= ~EDGE_OPEN_L;
    if (edge[i] & EDGE_FREE_R) edge[i] &= ~EDGE_OPEN_R;
  }

  // 9. Nachbarschaft für die Zuordnung von Punkten: alles, was längs der
  // Fahrt höchstens SEARCH Abschnitte entfernt ist – an Gabelungen in beide
  // Wege hinein, und wo zwei Fahrbahnen ineinander liegen, auch quer hinüber.
  const adj: number[][] = [];
  for (let i = 0; i < total; i++) adj.push([]);
  const link = (a: number, b: number): void => {
    if (!adj[a].includes(b)) adj[a].push(b);
    if (!adj[b].includes(a)) adj[b].push(a);
  };
  for (let i = 0; i < total; i++) {
    link(i, next[i]);
    link(i, prev[i]);
  }
  for (const [a, b] of cross) link(a, b);
  const candAt = new Int32Array(total + 1);
  const candList: number[] = [];
  const seen = new Int32Array(total).fill(-1);
  for (let i = 0; i < total; i++) {
    let frontier = [i];
    seen[i] = i;
    candList.push(i);
    for (let depth = 0; depth < SEARCH; depth++) {
      const nextFrontier: number[] = [];
      for (const a of frontier) {
        for (const b of adj[a]) {
          if (seen[b] === i) continue;
          seen[b] = i;
          candList.push(b);
          nextFrontier.push(b);
        }
      }
      frontier = nextFrontier;
    }
    candAt[i + 1] = candList.length;
  }

  const track: Track = {
    def,
    index,
    n,
    total,
    step,
    length,
    px,
    pz,
    py,
    base,
    tx,
    tz,
    curv,
    bank,
    rh,
    wh,
    free,
    twin,
    edge,
    surf,
    respawn,
    next,
    prev,
    fork,
    branchOf,
    branches,
    prog,
    cand: Int32Array.from(candList),
    candAt,
    fallDepth: def.fallDepth ?? 5,
    landmark: def.landmarkAt !== undefined ? mainSeg(def.landmarkAt) : Math.round(n * 0.845) % n,
    pads: [],
    launchers: [],
    trampolines: [],
    trampA: new Int16Array(total).fill(-1),
    trampB: new Int16Array(total).fill(-1),
    pipes: [],
    gravity: def.gravity ?? 1,
    glideSink: def.flight?.sink ?? GLIDE_SINK,
    glideRise: def.flight?.rise ?? Infinity,
    glideLand: def.flight?.land ?? Infinity,
    dark: def.dark !== undefined,
    flashes: (def.dark?.flashes ?? []).map((f) => ({ period: Math.round(f.period * 60), phase: Math.round(f.phase * 60), power: f.power })),
    boxes: [],
    hazards: [],
    vehicles: [],
    pulses: [],
    floods: [],
    belts: [],
    thermals: [],
    rings: [],
    tide: def.tide
      ? {
          low: def.tide.low,
          high: def.tide.high,
          period: Math.round(def.tide.period * 60),
          phase: Math.round(def.tide.phase * 60),
          wave: TIDE_WAVE,
          wavePeriod: TIDE_WAVE_PERIOD,
        }
      : null,
    tidal: new Uint8Array(total),
    deep: new Uint8Array(total),
    sea: def.sea ?? 0,
    winds: [],
    rivers: [],
    rails: [],
    drums: [],
    roll: new Float32Array(total),
    twist: new Float32Array(total),
    bands: [],
    bumpers: [],
    metro: null,
    crawler: null,
    cannon: null,
    portals: [],
    roofed: false,
    sizers: [],
    blasen: [],
    branchOnly: new Int8Array(def.branches?.length ?? 0),
    pontoons: [],
    swaying: false,
    floatA: new Int16Array(total).fill(-1),
    floatB: new Int16Array(total).fill(-1),
    floatWA: new Float32Array(total),
    floatWB: new Float32Array(total),
    holes: [],
    gates: [],
    era: def.eras ? { period: Math.round(def.eras.period * 60), split: Math.round(def.eras.split * 60), names: def.eras.names, notes: def.eras.notes } : null,
    clock: def.clock ? { quarter: Math.round(def.clock.quarter * 60), swing: Math.round(def.clock.swing * 60), phase: Math.round(def.clock.phase * 60) } : null,
    turntables: (def.turntables ?? []).map((d) => {
      const kind = d.kind === 'hemmung' ? TURN_TICK : d.kind === 'unruh' ? TURN_SWING : d.kind === 'minute' ? TURN_CLOCK : TURN_STEADY;
      const rad = (d.spin * Math.PI) / 180;
      return {
        x: d.x,
        z: d.z,
        y: d.y,
        r: d.r,
        hub: d.hub ?? 0,
        kind,
        spin: kind === TURN_STEADY ? rad / 60 : kind === TURN_CLOCK ? d.spin : rad,
        period: Math.max(1, Math.round((d.period ?? 1) * 60)),
        phase: Math.round((d.phase ?? 0) * 60),
        on: Math.max(1, Math.round((d.on ?? 0.3) * 60)),
      };
    }),
    laps: def.laps,
    pops: [],
    flippers: [],
    pinballs: (def.pinballs ?? []).map((b) => makeBall(b.points.map((q) => [q[0] * scale, q[1] * scale, q[2], q[3]]), b.period, b.phase, b.radius ?? BALL_RADIUS, b.every ?? 1, b.slot ?? 0)),
    boards: [],
    boardOf: new Int8Array(total).fill(-1),
    boardW: new Float32Array(total),
    boardHoleAt: new Int32Array(total + 1),
    boardHoleIdx: new Int32Array(0),
    balls: [],
  };
  for (const p of paths) {
    // Flipperhalle: Pilzbumper und Flipperarme (game/flipper.ts)
    for (const b of p.f.pops ?? []) {
      const seg = segAt(p, b.at);
      track.pops.push({ seg, lat: b.lat, x: px[seg] + rightX(track, seg) * b.lat, y: py[seg] + b.lat * bank[seg], z: pz[seg] + rightZ(track, seg) * b.lat, radius: b.radius ?? POP_RADIUS });
    }
    for (const f of p.f.flippers ?? []) {
      const first = segAt(p, f.from);
      const last = segAt(p, f.to);
      const seg = segAt(p, f.land);
      track.flippers.push({ first, count: Math.max(1, last - first + 1), x: px[seg], y: py[seg], z: pz[seg], seg, period: Math.round(f.period * 60), phase: Math.round(f.phase * 60), flight: f.flight ? Math.round(f.flight * 60) : FLIPPER_FLIGHT, side: f.side });
    }
    for (const pad of p.f.pads ?? []) {
      const seg = segAt(p, pad.at);
      const half = pad.halfWidth === 0 ? rh[seg] - 0.4 : (pad.halfWidth ?? PAD_HALF_WIDTH);
      track.pads.push({ seg, length: Math.round(PAD_LENGTH / step), lat: pad.lat, halfWidth: half });
    }
    for (const l of p.f.launchers ?? []) {
      const seg = segAt(p, l.at);
      const half = l.halfWidth === 0 || l.halfWidth === undefined ? rh[seg] - 0.4 : l.halfWidth;
      track.launchers.push({ seg, length: Math.round(5 / step), lat: l.lat ?? 0, halfWidth: half, power: l.power ?? LAUNCH_SPEED });
    }
    // Trampoline: Abschnitte längs des Wegs; in einer Lücke sind sie Inseln.
    for (const d of p.f.trampolines ?? []) {
      const count = Math.max(1, Math.round((d.length ?? TRAMP_LENGTH) / p.step));
      const k = track.trampolines.length;
      const wall = d.wall === -1 || d.wall === 1 ? d.wall : 0;
      let island = false;
      let seg = -1;
      span(p, p.meters(d.at), count * p.step, (g) => {
        if (seg < 0) seg = g;
        if (edge[g] & EDGE_GAP) island = true;
        if (track.trampA[g] < 0) track.trampA[g] = k;
        else if (track.trampB[g] < 0) track.trampB[g] = k;
        else throw new Error(`${def.id}: mehr als zwei Trampoline auf Abschnitt ${g}`);
      });
      if (seg < 0) continue;
      track.trampolines.push({
        seg,
        count,
        lat: wall !== 0 ? wall * wh[seg] : (d.lat ?? 0),
        halfWidth: wall !== 0 ? TRAMP_WALL_HEIGHT / 2 : d.halfWidth === undefined || d.halfWidth === 0 ? rh[seg] - 0.4 : d.halfWidth,
        up: wall !== 0 || d.net !== undefined ? 0 : (d.up ?? 0),
        net: wall === 0 && d.net !== undefined ? d.net : null,
        power: d.power ?? 1,
        rise: Math.max(0.3, Math.min(TRAMP_RISE_MAX, d.rise ?? TRAMP_RISE)),
        push: d.push ?? 0,
        island: wall === 0 && island,
        wall,
        tilt: (Math.max(0, Math.min(70, d.tilt ?? 0)) * Math.PI) / 180,
        aim: wall === 0 && d.net === undefined && d.aim !== false && (island || d.aim === true),
        skin: d.skin ?? '',
      });
    }
    const rows: [number, boolean][] = [...(p.f.boxRows ?? []).map((at): [number, boolean] => [at, false]), ...(p.f.rocketRows ?? []).map((at): [number, boolean] => [at, true])];
    for (const [at, rocket] of rows) {
      const seg = segAt(p, at);
      for (const f of p.f.boxLat ?? BOX_LATERALS) {
        const lat = f * rh[seg];
        track.boxes.push({
          x: px[seg] + rightX(track, seg) * lat,
          y: py[seg] + lat * bank[seg],
          z: pz[seg] + rightZ(track, seg) * lat,
          seg,
          rocket,
        });
      }
    }
    for (const h of p.f.hazards ?? []) {
      track.hazards.push({ seg: segAt(p, h.at), amp: h.amp, period: Math.round(h.period * 60), phase: h.phase });
    }
    const pulse = (kind: number, d: { at: number; lat: number; period: number; phase: number }): void => {
      const seg = segAt(p, d.at);
      const k = PULSE_KINDS[kind];
      track.pulses.push({
        kind,
        seg,
        lat: d.lat,
        x: px[seg] + rightX(track, seg) * d.lat,
        y: py[seg] + d.lat * bank[seg],
        z: pz[seg] + rightZ(track, seg) * d.lat,
        radius: k.radius,
        period: Math.round(d.period * 60),
        phase: Math.round(d.phase * 60),
        on: k.on,
        warn: k.warn,
      });
    };
    for (const v of p.f.vents ?? []) pulse(PULSE_VENT, v);
    for (const b of p.f.bombs ?? []) pulse(PULSE_BOMB, b);
    for (const b of p.f.presses ?? []) pulse(PULSE_PRESS, b);
    for (const b of p.f.bubbles ?? []) pulse(PULSE_BUBBLE, b);
    for (const b of p.f.avalanches ?? []) pulse(PULSE_AVALANCHE, b);
    for (const b of p.f.icicles ?? []) pulse(PULSE_ICICLE, b);
    for (const b of p.f.meteors ?? []) pulse(PULSE_METEOR, b);
    for (const b of p.f.bolts ?? []) pulse(PULSE_BOLT, b);
    for (const b of p.f.rods ?? []) pulse(PULSE_ROD, b);
    for (const b of p.f.kicks ?? []) pulse(PULSE_KICK, b);
    for (const b of p.f.blasts ?? []) pulse(PULSE_BLAST, b);
    for (const b of p.f.foams ?? []) pulse(PULSE_FOAM, b);
    for (const d of p.f.blasen ?? []) track.blasen.push(buildBlase(track, d, (u) => segAt(p, u), p.meters, p.closed));
    for (const b of p.f.flames ?? []) {
      pulse(PULSE_FLAME, b);
      if (b.radius !== undefined) track.pulses[track.pulses.length - 1].radius = b.radius;
    }
    for (const b of p.f.belts ?? []) {
      const first = segAt(p, b.from);
      const last = segAt(p, b.to);
      track.belts.push({ first, count: Math.max(1, last - first + 1), lat0: Math.min(b.lat0, b.lat1), lat1: Math.max(b.lat0, b.lat1), along: b.along ?? 0, across: b.across ?? 0, swim: false });
    }
    for (const b of p.f.currents ?? []) {
      const first = segAt(p, b.from);
      const last = segAt(p, b.to);
      track.belts.push({ first, count: Math.max(1, last - first + 1), lat0: Math.min(b.lat0, b.lat1), lat1: Math.max(b.lat0, b.lat1), along: b.along ?? 0, across: b.across ?? 0, swim: true });
    }
    for (const w of p.f.winds ?? []) {
      const first = segAt(p, w.from);
      const last = segAt(p, w.to);
      const period = Math.round(w.period * 60);
      track.winds.push({
        first,
        count: Math.max(1, last - first + 1),
        push: w.push,
        period,
        phase: Math.round(w.phase * 60),
        on: Math.min(period - 30, Math.round((w.gust ?? 2.6) * 60)),
        warn: Math.min(90, Math.max(30, period - Math.round((w.gust ?? 2.6) * 60))),
        lee: (w.lee ?? []).map(([a, b, l0, l1]) => ({ first: segAt(p, a), last: segAt(p, b), lat0: Math.min(l0, l1), lat1: Math.max(l0, l1) })),
      });
    }
    for (const po of p.f.pontoons ?? []) {
      const first = segAt(p, po.from);
      const last = segAt(p, po.to);
      const count = Math.max(1, last - first + 1);
      const id = track.pontoons.length;
      const period = Math.round((po.period ?? 3.4) * 60);
      const arch = po.arch === true;
      track.pontoons.push({
        first,
        count,
        amp: po.amp ?? 0.7,
        period,
        phase: Math.round((po.phase ?? 0) * 60),
        arch,
        sway: po.sway ?? 0,
        swayPeriod: po.swayPeriod !== undefined ? Math.round(po.swayPeriod * 60) : 2 * period,
        hand: null,
      });
      // Gewicht je Abschnitt: 1 auf dem Ponton, über den Übergang (halb auf ihm, halb davor) auf 0 fallend.
      // Liegt der nächste Ponton direkt dahinter, ergänzen sich beide Gewichte im Übergang zu 1.
      // Hängebrücke: fest an beiden Enden, dazwischen wie eine Saite (sin(π·u)) – ohne Übergang davor und dahinter.
      const half = arch ? 0 : Math.max(1, Math.round(PONTOON_LINK / 2 / step));
      let seg = first;
      for (let k = 0; k < half; k++) seg = prev[seg];
      for (let k = -half; k < count + half; k++, seg = next[seg]) {
        // Abstand der Abschnittsmitte zum nächsten Ende des Pontons, nach außen negativ
        const inside = Math.min(k + 0.5, count - k - 0.5);
        const w = arch ? Math.sin((Math.PI * (k + 0.5)) / count) : Math.max(0, Math.min(1, inside / (2 * half) + 0.5));
        if (w <= 0) continue;
        edge[seg] |= EDGE_FLOAT;
        if (track.floatA[seg] < 0) {
          track.floatA[seg] = id;
          track.floatWA[seg] = w;
        } else if (track.floatB[seg] < 0) {
          track.floatB[seg] = id;
          track.floatWB[seg] = w;
        }
      }
    }
    for (const w of p.f.pipes ?? []) {
      const first = segAt(p, w.from);
      const last = segAt(p, w.to);
      track.pipes.push({
        first,
        count: Math.max(1, last - first + 1),
        lat: w.lat ?? 0,
        half: w.halfWidth ? w.halfWidth : wh[first],
        base: py[first] + (w.lat ?? 0) * bank[first],
        top: py[first] + (w.lat ?? 0) * bank[first] + w.top,
        lift: w.lift ?? 9,
        carry: w.carry ?? 0,
        period: Math.round(w.period * 60),
        phase: Math.round((w.phase ?? 0) * 60),
        on: Math.round(w.on * 60),
        warn: Math.round((w.warn ?? 1) * 60),
      });
    }
    for (const h of p.f.hands ?? []) {
      // Zeigerbrücke: ein „Ponton“, dessen Hub die Steigung des Zeigers ist; Gewicht = Abstand zur Achse (Meter).
      if (p.closed || !track.clock) throw new Error(`${def.id}: Zeigerbrücke nur auf einer Abzweigung und mit Turmuhr`);
      const first = segAt(p, h.from);
      const last = segAt(p, h.to);
      const count = Math.max(1, last - first + 1);
      const id = track.pontoons.length;
      track.pontoons.push({ first, count, amp: 0, period: 1, phase: 0, arch: false, sway: 0, swayPeriod: 0, hand: track.clock });
      const k = branchOf[p.off];
      let back = branches[k].from;
      for (let j = 0; j < 14; j++) back = prev[back];
      for (let j = 0; j < count; j++) {
        const seg = first + j;
        edge[seg] |= EDGE_FLOAT;
        track.floatA[seg] = id;
        track.floatWA[seg] = (j + 0.5 - count / 2) * p.step;
        respawn[seg] = back;
      }
    }
    for (const z of p.f.sizers ?? []) track.sizers.push({ seg: segAt(p, z.at), lat0: Math.min(z.lat0, z.lat1), lat1: Math.max(z.lat0, z.lat1), grow: z.grow === true });
    for (const q of p.f.portals ?? []) {
      // Ein Portal führt von diesem Weg auf die Hauptstrecke (to in deren Stützpunkt-Einheiten).
      const seg = segAt(p, q.at);
      const to = mainSeg(q.to);
      const period = Math.round((q.every ?? 0) * 60);
      const plan: Plan | null = q.opens === undefined ? null : { period, spans: [Math.round(q.opens * 60), q.closes === undefined ? (period > 0 ? period : Infinity) : Math.round(q.closes * 60)] };
      // vorwärts oder zurück? (der kürzere Weg um die Runde entscheidet; auf einer Abzweigung gilt es als vorwärts)
      const ahead = p.closed ? (((to - seg) % n) + n) % n : 0;
      track.portals.push({ seg, lat0: Math.min(q.lat0, q.lat1), lat1: Math.max(q.lat0, q.lat1), to, plan, kind: ahead <= n / 2 ? 0 : 1 });
    }
    for (const d of p.f.drums ?? []) {
      const first = segAt(p, d.from);
      const last = segAt(p, d.to);
      const count = Math.max(1, last - first + 1);
      track.drums.push({ first, count, radius: d.radius ?? 26 });
      const turns = d.turns.map(([at, deg]) => [segAt(p, at), (deg * Math.PI) / 180]).sort((a, b) => a[0] - b[0]);
      for (let k = 0; k < count; k++) {
        const seg = first + k;
        edge[seg] |= EDGE_DRUM;
        let angle = turns[0][1];
        if (seg >= turns[turns.length - 1][0]) angle = turns[turns.length - 1][1];
        else {
          for (let i = 0; i + 1 < turns.length; i++) {
            if (seg < turns[i][0] || seg >= turns[i + 1][0]) continue;
            const u = (seg - turns[i][0]) / Math.max(1, turns[i + 1][0] - turns[i][0]);
            angle = turns[i][1] + (turns[i + 1][1] - turns[i][1]) * u * u * (3 - 2 * u);
          }
        }
        track.roll[seg] = angle;
      }
    }
    for (const bd of p.f.bands ?? []) {
      // Schwebeband: nur auf der Hauptstrecke (die Verdrehung gilt je Abschnitt der Hauptstrecke).
      if (!p.closed) continue;
      const first = segAt(p, bd.from);
      const last = segAt(p, bd.to);
      const count = Math.max(1, ((last - first + n) % n) + 1);
      track.bands.push({ first, count });
      const twists = (bd.twists ?? []).map(([at, deg]) => [(segAt(p, at) - first + n) % n, (deg * Math.PI) / 180]).sort((a, b) => a[0] - b[0]);
      const radius = bd.radius ?? 10;
      for (let k = 0; k < count; k++) {
        const seg = (first + k) % n;
        edge[seg] |= EDGE_BAND;
        if (twists.length === 0) continue;
        let angle = 0;
        if (k >= twists[twists.length - 1][0]) angle = twists[twists.length - 1][1];
        else if (k > twists[0][0]) {
          for (let i = 0; i + 1 < twists.length; i++) {
            if (k < twists[i][0] || k >= twists[i + 1][0]) continue;
            const u = (k - twists[i][0]) / Math.max(1, twists[i + 1][0] - twists[i][0]);
            angle = twists[i][1] + (twists[i + 1][1] - twists[i][1]) * u * u * (3 - 2 * u);
          }
        } else angle = twists[0][1];
        track.roll[seg] = angle;
      }
      // Verdreht gezeichnet wird, wo der Winkel nicht 0 ist – und je ein Abschnitt davor und dahinter (die Fahrbahn
      // wird zwischen zwei Abschnitten gemittelt).
      for (let k = 0; k < count; k++) {
        const seg = (first + k) % n;
        if (track.roll[seg] === 0 && track.roll[next[seg]] === 0 && track.roll[prev[seg]] === 0) continue;
        edge[seg] |= EDGE_TWIST;
        track.twist[seg] = radius;
      }
    }
    for (const b of p.f.bumpers ?? []) {
      const seg = segAt(p, b.at);
      track.bumpers.push({ seg, lat: b.lat, x: px[seg] + rightX(track, seg) * b.lat, y: py[seg] + b.lat * bank[seg], z: pz[seg] + rightZ(track, seg) * b.lat });
    }
    const tr = (p.f as BranchDef).trench;
    if (tr && !p.closed) {
      // Gleisgraben: keine Fahrbahn, keine Bande; wer hineinfällt, kommt vor der Gabelung wieder auf die Strecke.
      const k = branchOf[p.off];
      let back = branches[k].from;
      for (let j = 0; j < 14; j++) back = prev[back];
      const a = segAt(p, tr[0]);
      const b = segAt(p, tr[1]);
      for (let g = a; g <= b; g++) {
        edge[g] |= EDGE_GAP | EDGE_OPEN_L | EDGE_OPEN_R | EDGE_DECK;
        respawn[g] = back;
      }
      // (Auch kurz davor und dahinter steht keine Bande quer im Weg – und wer dort seitlich fällt, fällt in den Graben.)
      for (const g of [a - 1, a - 2, b + 1, b + 2]) {
        if (g < p.off || g >= p.off + p.count) continue;
        edge[g] |= EDGE_OPEN_L | EDGE_OPEN_R | EDGE_DECK;
        respawn[g] = back;
      }
    }
    for (const r of p.f.rails ?? []) {
      const first = segAt(p, r.from);
      const last = segAt(p, r.to);
      const count = Math.max(1, last - first + 1);
      const spans = (list: [number, number, number][] | undefined): [number, number, number][] => (list ?? []).map(([a, b, v]) => [segAt(p, a), segAt(p, b), v]);
      track.rails.push({ first, count, lanes: [...r.lanes].sort((a, b) => a - b), lifts: spans(r.lifts), brakes: spans(r.brakes) });
      // Schienen haben keine Bande und stehen frei auf ihrem Gerüst.
      for (let k = 0; k < count; k++) edge[first + k] |= EDGE_RAIL | EDGE_OPEN_L | EDGE_OPEN_R | EDGE_DECK;
    }
    for (const r of p.f.rivers ?? []) {
      const first = segAt(p, r.from);
      const last = segAt(p, r.to);
      const count = Math.max(1, last - first + 1);
      track.rivers.push({
        first,
        count,
        lanes: r.lanes.map((l) => ({ lat0: Math.min(l.lat0, l.lat1), lat1: Math.max(l.lat0, l.lat1), length: l.length, gap: l.gap, speed: l.speed, phase: l.phase ?? 0 })),
      });
      // Wasser hat keine Bande und steht frei über dem Flussbett; wer hineinfällt, wird vor dem Fluss aufgesetzt.
      let back = first;
      for (let k = 0; k < 6; k++) back = prev[back];
      for (let k = 0; k < count; k++) {
        edge[first + k] |= EDGE_RIVER | EDGE_OPEN_L | EDGE_OPEN_R | EDGE_DECK;
        respawn[first + k] = respawn[back];
      }
    }
    for (const c of p.f.cracks ?? []) {
      const first = segAt(p, c.from);
      const last = segAt(p, c.to);
      const count = Math.max(1, last - first + 1);
      const lat0 = Math.min(c.lat0, c.lat1);
      const lat1 = Math.max(c.lat0, c.lat1);
      let plan: Plan = { period: Math.round((c.every ?? 0) * 60), spans: [Math.round((c.at ?? 0) * 60), c.until === undefined ? Infinity : Math.round(c.until * 60)] };
      if (c.era !== undefined && track.era) {
        const e = track.era;
        const delay = Math.round((c.delay ?? 0) * 60);
        plan = { period: e.period, spans: c.era === 0 ? [delay, e.split] : [e.split + delay, e.period] };
      }
      track.holes.push({ first, count, lat0, lat1, plan, warn: HOLE_WARN });
      for (let k = 0; k < count; k++) edge[first + k] |= EDGE_BROKEN;
      // Bricht auch die Mitte weg, kann dort niemand aufgesetzt werden: zurück bis vor die Bruchstelle
      // (über den Anfang einer Abzweigung hinaus auf die Hauptstrecke vor der Gabelung).
      if (lat0 < 1.6 && lat1 > -1.6) {
        let back = first;
        for (let k = 0; k < 8; k++) back = prev[back];
        // … und nie auf ein anderes Stück, das selbst wegbrechen kann (liegen mehrere hintereinander – die Deckenplatten
        // des Magnetwerks –, stünde ein Gestürzter sonst still auf der nächsten Platte und fiele beim Abschalten gleich wieder).
        // (Auch die schmalen Fugen zwischen zwei Stücken taugen nicht: Vor dem Rücksetzpunkt müssen 8 m festen Bodens liegen.)
        const nearBroken = (seg: number): boolean => {
          for (let j = 0, g = seg; j <= 8; j++, g = next[g]) if ((edge[g] & EDGE_BROKEN) !== 0) return true;
          return false;
        };
        for (let k = 0; k < 400 && nearBroken(back); k++) back = prev[back];
        for (let k = 0; k < count; k++) respawn[first + k] = respawn[back];
      }
    }
    for (const g of p.f.gates ?? []) {
      // Auf einer Abzweigung steht das Tor an ihrer Mündung: es sperrt alles vom ersten Abschnitt bis kurz
      // hinter die Stelle, an der sie sich von der Hauptstrecke gelöst hat. Ist es zu, läuft die Bande der
      // Hauptstrecke dort einfach durch (sim.ts) – niemand fährt erst hinein und steht dann vor einer Wand.
      let first = segAt(p, g.at ?? 0);
      let count = 3;
      if (!p.closed) {
        first = p.off;
        count = 0;
        while (count < p.count - 6 && twin[first + count] >= 0) count++;
        count += 5;
      }
      let period = Math.round((g.every ?? 0) * 60);
      const spans: number[] = [];
      if (g.era !== undefined && track.era) {
        period = track.era.period;
        if (g.era === 0) spans.push(0, track.era.split);
        else spans.push(track.era.split, track.era.period);
      } else if (period > 0) spans.push(Math.round((g.closes ?? 0) * 60), Math.round((g.opens ?? 0) * 60));
      else {
        if (g.opens !== undefined) spans.push(-1e9, Math.round(g.opens * 60));
        if (g.closes !== undefined) spans.push(Math.round(g.closes * 60), Infinity);
      }
      // Ein Größentor hat keinen Zeitplan: Ob es offen ist, hängt am Kart (gateShut).
      const only = g.only === 'small' ? -1 : g.only === 'big' ? 1 : 0;
      if (only !== 0) {
        period = 0;
        spans.length = 0;
      }
      track.gates.push({ first, count, plan: { period, spans }, warn: GATE_WARN, noteOpen: g.noteOpen ?? '', noteShut: g.noteShut ?? '', only, entryOnly: g.entryOnly === true });
      if (only !== 0 && !p.closed && branchOf[first] >= 0) track.branchOnly[branchOf[first]] = only;
    }
    // Kippbrett: Diese Stücke zeichnet die Darstellung des Bretts (EDGE_FLOAT), und sie stehen frei (EDGE_DECK).
    for (const [from, to, k] of p.f.tilts ?? []) {
      spanU(p, from, to, (seg) => {
        track.boardOf[seg] = k;
        edge[seg] |= EDGE_FLOAT | EDGE_DECK;
      });
    }
    for (const [from, to] of p.f.dives ?? []) spanU(p, from, to, (seg) => (track.deep[seg] = 1));
    for (const [from, to] of p.f.tidal ?? []) spanU(p, from, to, (seg) => (track.tidal[seg] = 1));
    for (const th of p.f.thermals ?? []) {
      const seg = segAt(p, th.at);
      track.thermals.push({
        seg,
        lat: th.lat,
        x: px[seg] + rightX(track, seg) * th.lat,
        z: pz[seg] + rightZ(track, seg) * th.lat,
        y: py[seg],
        radius: th.radius ?? 6,
        lift: th.lift ?? 7,
      });
    }
    for (const r of p.f.rings ?? []) {
      const seg = segAt(p, r.at);
      track.rings.push({
        seg,
        lat: r.lat,
        x: px[seg] + rightX(track, seg) * r.lat,
        y: py[seg] + (r.up ?? 0),
        z: pz[seg] + rightZ(track, seg) * r.lat,
        radius: RING_RADIUS,
      });
    }
    for (const f of p.f.floods ?? []) {
      const first = segAt(p, f.from);
      const last = segAt(p, f.to);
      const branch = branchOf[first];
      // Fahrzeit von der Gabelung (bzw. vom Punkt 64 m davor, an dem die KI entscheidet) bis zur Flut
      const run = branch >= 0 ? first - branches[branch].first : 0;
      track.floods.push({
        first,
        count: Math.max(1, last - first + 1),
        branch,
        period: Math.round(f.period * 60),
        phase: Math.round(f.phase * 60),
        rise: FLOOD_RISE,
        hold: Math.round(f.period * 60 * FLOOD_HOLD),
        fall: FLOOD_FALL,
        lead: Math.round(((run * step) / 25) * 60),
      });
    }
  }
  // Verkehr: nur auf der Hauptstrecke
  let vid = 0;
  for (const lane of def.traffic?.lanes ?? []) {
    for (const [kind, at] of lane.cars) {
      track.vehicles.push({ ...VEHICLE_SPECS[kind], id: vid++, kind, lat: lane.lat, speed: lane.speed, offset: at });
      if (VEHICLE_SPECS[kind].roofs) track.roofed = true;
    }
  }
  if (def.metro) buildMetro(track, def.metro);
  if (def.tram) buildTram(track, def.tram, main.meters);
  if (def.crawler) buildCrawler(track, def.crawler);
  if (def.cannon) buildCannon(track, def.cannon, segAt(paths[0], def.cannon.at), (u) => segAt(paths[0], u));
  track.swaying = track.pontoons.some((p) => p.sway !== 0);
  if (def.boards) buildBoards(track, def.boards, scale);
  return track;
}

/**
 * Straßenbahn anlegen (Dächerjagd): Linie von from bis to auf der Hauptstrecke, Züge nach Fahrplan. Die Linie liegt auf
 * einer Spur der Fahrbahn – die Züge fahren mit dem Feld, nur langsamer, und halten an der Haltestelle.
 */
function buildTram(t: Track, m: NonNullable<TrackDef['tram']>, meters: (u: number) => number): void {
  const lap = t.n * t.step;
  const sc = t.def.scale ?? 1;
  const s0 = Math.round(meters(m.from) / t.step) % t.n;
  const s1 = Math.round(meters(m.to) / t.step) % t.n;
  const laneN = (s1 - s0 + t.n) % t.n;
  // Spur auf der Gasse: je Abschnitt ein Punkt
  const lane: number[][] = [];
  for (let k = 0; k <= laneN; k++) {
    const i = (s0 + k) % t.n;
    const lat = (m.lat * t.rh[i]) / t.def.roadHalf;
    lane.push([t.px[i] + rightX(t, i) * lat, t.py[i] + lat * t.bank[i], t.pz[i] + rightZ(t, i) * lat]);
  }
  /** Weicher Bogen durch die Punkte pts (x, z) bis an das Gleis heran – Catmull-Rom, alle 0,25 m abgetastet. */
  const arcTo = (pts: number[][], y: number): number[][] => {
    const out: number[][] = [];
    for (let k = 0; k + 1 < pts.length; k++) {
      const p0 = pts[Math.max(0, k - 1)];
      const p1 = pts[k];
      const p2 = pts[k + 1];
      const p3 = pts[Math.min(pts.length - 1, k + 2)];
      const len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
      const sub = Math.max(2, Math.ceil(len * 4));
      for (let q = 0; q < sub; q++) {
        const u = q / sub;
        out.push([catmull(p0[0], p1[0], p2[0], p3[0], u), y, catmull(p0[1], p1[1], p2[1], p3[1], u)]);
      }
    }
    return out;
  };
  const a0 = lane[0];
  const a1 = lane[Math.min(lane.length - 1, 6)];
  const b0 = lane[lane.length - 1];
  const b1 = lane[Math.max(0, lane.length - 7)];
  // Bogen aus der Remise: endet tangential am Anfang der Spur (zwei Punkte auf ihr geben die Richtung).
  const enter = arcTo([...m.enter.map((p) => [p[0] * sc, p[1] * sc]), [a0[0] - (a1[0] - a0[0]), a0[2] - (a1[2] - a0[2])], [a0[0], a0[2]], [a1[0], a1[2]]].slice(0, -1), a0[1]);
  const leave = arcTo([[b1[0], b1[2]], [b0[0], b0[2]], [b0[0] + (b0[0] - b1[0]), b0[2] + (b0[2] - b1[2])], ...m.leave.map((p) => [p[0] * sc, p[1] * sc])].slice(1), b0[1]);
  // Alles zusammen, gleichmäßig im Meterabstand neu abgetastet
  const raw = [...enter, ...lane, ...leave.slice(1)];
  const cum = [0];
  for (let k = 1; k < raw.length; k++) cum.push(cum[k - 1] + Math.hypot(raw[k][0] - raw[k - 1][0], raw[k][2] - raw[k - 1][2]));
  const total = cum[cum.length - 1];
  const n = Math.floor(total) + 1;
  const x = new Float64Array(n);
  const y = new Float64Array(n);
  const z = new Float64Array(n);
  const seg = new Int32Array(n);
  const latA = new Float64Array(n);
  const along = new Float64Array(n);
  let j = 0;
  for (let i = 0; i < n; i++) {
    while (j < raw.length - 2 && cum[j + 1] < i) j++;
    const f = Math.max(0, Math.min(1, (i - cum[j]) / Math.max(1e-9, cum[j + 1] - cum[j])));
    x[i] = raw[j][0] + (raw[j + 1][0] - raw[j][0]) * f;
    y[i] = raw[j][1] + (raw[j + 1][1] - raw[j][1]) * f;
    z[i] = raw[j][2] + (raw[j + 1][2] - raw[j][2]) * f;
    // nächster Abschnitt der Hauptstrecke (in der Nähe der Spur)
    let best = s0;
    let bd = Infinity;
    for (let k = -90; k <= laneN + 90; k++) {
      const q = (((s0 + k) % t.n) + t.n) % t.n;
      const d = (t.px[q] - x[i]) ** 2 + (t.pz[q] - z[i]) ** 2;
      if (d < bd) {
        bd = d;
        best = q;
      }
    }
    seg[i] = best;
    latA[i] = (x[i] - t.px[best]) * rightX(t, best) + (z[i] - t.pz[best]) * rightZ(t, best);
    along[i] = t.prog[best] * t.step;
  }
  // Haltestelle: Meter auf der Linie, an dem die Spitze hält
  let stopM = meters(m.stop) - s0 * t.step;
  if (stopM < 0) stopM += lap;
  const enterLen = cum[enter.length];
  const spec = VEHICLE_SPECS[VEH_STADTBAHN];
  const plan: MetroPlan = {
    period: Math.round(m.period * 60),
    phase: Math.round(m.phase * 60),
    stop: enterLen + stopM,
    speed: m.speed,
    accel: m.accel,
    dwell: Math.round(m.dwell * 60),
    trains: 1,
  };
  // So viele Züge, dass immer einer kommt: einer lebt vom Auftauchen, bis das Heck am Ende der Linie verschwunden ist.
  const train = 2 * spec.half + (spec.cars - 1) * spec.pitch;
  const out = n - 1 - plan.stop + train;
  const tv = m.speed / m.accel;
  const life = metroArrive(plan) + plan.dwell + (out <= 0.5 * m.speed * tv ? Math.sqrt((2 * out) / m.accel) : tv + (out - 0.5 * m.speed * tv) / m.speed) * 60;
  plan.trains = Math.max(1, Math.ceil(life / plan.period));
  const line = { n, x, y, z, seg, lat: latA, along, plan };
  let id = t.vehicles.length;
  for (let k = 0; k < plan.trains; k++) {
    t.vehicles.push({ ...spec, id: id++, kind: VEH_STADTBAHN, lat: m.lat, speed: m.speed, offset: 0, train: k, line });
  }
}

/** Wie tief die Linie hinter dem Graben je Meter abtaucht, und wie weit sie vor und hinter ihm reicht (Meter). */
const METRO_DIVE = 0.22;
const METRO_LEAD = 170;
const METRO_TAIL = 150;

/**
 * U-Bahn anlegen: Linie entlang des Gleisgrabens der Abzweigung, Züge nach Fahrplan, und das Tor an der Mündung der
 * Abzweigung, das nur offen ist, solange ein Zug im Bahnhof steht (mit Vorlauf für den Weg bis zum Graben).
 */
function buildMetro(t: Track, m: NonNullable<TrackDef['metro']>): void {
  const bd = t.def.branches?.[m.branch];
  const b = t.branches[m.branch];
  if (!bd?.trench || !b) return;
  let first = -1;
  let last = -1;
  for (let g = b.first; g < b.first + b.count; g++) {
    if ((t.edge[g] & EDGE_GAP) === 0) continue;
    if (first < 0) first = g;
    last = g;
  }
  if (first < 0) return;
  const dx = t.px[last] - t.px[first];
  const dz = t.pz[last] - t.pz[first];
  const len = Math.hypot(dx, dz);
  const tx = dx / len;
  const tz = dz / len;
  const spec = VEHICLE_SPECS[VEH_METRO];
  const roof = spec.roofs![0][0];
  // Graben von der Mitte des letzten Abschnitts davor bis zur Mitte des ersten dahinter (dort endet die Fahrbahn).
  const s0 = METRO_LEAD - t.step / 2;
  const s1 = METRO_LEAD + len + t.step / 2;
  const n = Math.ceil(METRO_LEAD + len + METRO_TAIL);
  const x = new Float64Array(n + 1);
  const y = new Float64Array(n + 1);
  const z = new Float64Array(n + 1);
  const y0 = t.py[first] - roof;
  const y1 = t.py[last] - roof;
  // Vor und hinter dem Graben taucht die Linie weich ab (erst gekrümmt, dann gerade) – unter der Fahrbahn hindurch.
  const dive = (d: number): number => (d <= 0 ? 0 : d < 6 ? (METRO_DIVE * d * d) / 12 : METRO_DIVE * (d - 3));
  for (let i = 0; i <= n; i++) {
    const u = i - METRO_LEAD;
    x[i] = t.px[first] + tx * u;
    z[i] = t.pz[first] + tz * u;
    const k = Math.max(0, Math.min(1, u / len));
    y[i] = y0 + (y1 - y0) * k - dive(s0 - i) - dive(i - s1);
  }
  // Der Zug steht mittig im Graben.
  const train = 2 * spec.half + (spec.cars - 1) * spec.pitch;
  const stop = (s0 + s1) / 2 + train / 2;
  const plan: MetroPlan = {
    period: Math.round(m.period * 60),
    phase: Math.round(m.phase * 60),
    stop,
    speed: m.speed,
    accel: m.accel,
    dwell: Math.round(m.dwell * 60),
    trains: 1,
  };
  // So viele Züge, dass immer einer kommt: einer lebt vom Auftauchen bis das Heck im Tunnel am Ende verschwunden ist.
  const leave = n - stop + train;
  const tv = m.speed / m.accel;
  const life = metroArrive(plan) + plan.dwell + (leave <= 0.5 * m.speed * tv ? Math.sqrt((2 * leave) / m.accel) : tv + (leave - 0.5 * m.speed * tv) / m.speed) * 60;
  plan.trains = Math.max(1, Math.ceil(life / plan.period));
  t.metro = {
    n,
    x,
    y,
    z,
    tx,
    tz,
    first,
    last,
    s0,
    s1,
    cx: (t.px[first] + t.px[last]) / 2,
    cz: (t.pz[first] + t.pz[last]) / 2,
    reach: len / 2 + train + 40,
    plan,
    branch: m.branch,
  };
  let id = t.vehicles.length;
  for (let k = 0; k < plan.trains; k++) {
    t.vehicles.push({ ...spec, id: id++, kind: VEH_METRO, lat: 0, speed: m.speed, offset: 0, plan, train: k });
  }
  t.roofed = true;
  // Tor an der Mündung: offen ab kurz vor dem Halt (bis man am Graben ist, steht der Zug) bis so lange vor der Abfahrt,
  // dass auch ein langsames Kart (22 m/s) von der Mündung bis hinter den Graben kommt.
  let mouth = 0;
  while (mouth < b.count - 6 && t.twin[b.first + mouth] >= 0) mouth++;
  const toTrench = (first - b.first) * t.step;
  const across = toTrench + len;
  const arrive = metroArrive(plan) + plan.phase;
  const open0 = arrive - (toTrench / 26) * 60 + 12;
  const open1 = arrive + plan.dwell - (across / 22) * 60 - 24;
  const P = plan.period;
  const a = ((open0 % P) + P) % P;
  const c = ((open1 % P) + P) % P;
  // zu: [c, a) innerhalb jeder Periode
  const spans = c <= a ? [c, a] : [0, a, c, P];
  t.gates.push({ first: b.first, count: mouth + 5, plan: { period: P, spans }, warn: GATE_WARN, noteOpen: '', noteShut: '', only: 0 });
}

/**
 * Raupentransporter anlegen: Kriechweg von der Mitte des Grabens der Abkürzung bis zum Ende 1, Fahrplan – und das Tor an
 * der Mündung der Abkürzung: offen nur, wenn die Plattform den Graben überbrückt, solange man ihn quert (auch ein schnelles
 * Kart, 30 m/s, erreicht ihn nicht zu früh, und ein langsames, 20 m/s, ist hinüber, bevor sie ihn freigibt).
 */
function buildCrawler(t: Track, c: NonNullable<TrackDef['crawler']>): void {
  const b = t.branches[c.branch];
  if (!b) return;
  let first = -1;
  let last = -1;
  let wide = 0;
  for (let g = b.first; g < b.first + b.count; g++) {
    if ((t.edge[g] & EDGE_GAP) === 0) continue;
    if (first < 0) first = g;
    last = g;
    wide = Math.max(wide, t.wh[g]);
  }
  if (first < 0) return;
  const scale = t.def.scale ?? 1;
  const x0 = (t.px[first] + t.px[last]) / 2;
  const z0 = (t.pz[first] + t.pz[last]) / 2;
  const dx = c.to[0] * scale - x0;
  const dz = c.to[1] * scale - z0;
  const length = Math.hypot(dx, dz);
  const travel = Math.round(c.travel * 60);
  const dwell0 = Math.round(c.dwell[0] * 60);
  const dwell1 = Math.round(c.dwell[1] * 60);
  const plan: CrawlerPlan = { period: 2 * travel + dwell0 + dwell1, phase: Math.round(c.phase * 60), travel, dwell0, dwell1, length };
  const cover = CRAWLER_HALF - wide - 0.5;
  t.crawler = { plan, x0, z0, ux: dx / length, uz: dz / length, floor: c.floor, top: c.floor + CRAWLER_DECK, branch: c.branch, first, last, cover };
  // Tor an der Mündung
  let mouth = 0;
  while (mouth < b.count - 6 && t.twin[b.first + mouth] >= 0) mouth++;
  const toGap = (first - b.first) * t.step;
  const across = (last - first + 1) * t.step;
  const P = plan.period;
  const covered = new Uint8Array(P);
  for (let k = 0; k < P; k++) covered[k] = crawlerAt(plan, k) <= cover ? 1 : 0;
  const ok = (a: number, z: number): boolean => {
    for (let u = Math.floor(a); u <= Math.ceil(z); u++) if (!covered[((u % P) + P) % P]) return false;
    return true;
  };
  const spans: number[] = [];
  let from = -1;
  for (let k = 0; k <= P; k++) {
    const shut = k < P && !ok(k + (toGap / 30) * 60, k + ((toGap + across) / 20) * 60 + 12);
    if (shut && from < 0) from = k;
    if (!shut && from >= 0) {
      spans.push(from, k);
      from = -1;
    }
  }
  t.gates.push({ first: b.first, count: mouth + 5, plan: { period: P, spans }, warn: GATE_WARN, noteOpen: '', noteShut: '', only: 0 });
}

/**
 * Zirkuskanone anlegen: Die Mündung steht an der Kante der Schanze bei at (über dem ersten Abschnitt der Lücke), der
 * Ladetrichter liegt davor. Je Ziel der Schuss: waagerecht in der Flugzeit von der Mündung zur Landestelle; wie hoch, rechnet
 * stepKart beim Abschuss aus der Schwerkraft (cannonLift). Jede Landestelle muss Boden sein (Netz oder Fahrbahn).
 */
function buildCannon(t: Track, c: NonNullable<TrackDef['cannon']>, at: number, segOf: (u: number) => number): void {
  let seg = at;
  for (let k = 0; k < 12 && (t.edge[seg] & EDGE_GAP) === 0; k++) seg = t.next[seg];
  if ((t.edge[seg] & EDGE_GAP) === 0) throw new Error(`${t.def.id}: die Kanone steht nicht vor einer Lücke`);
  let last = seg;
  while ((t.edge[t.next[last]] & EDGE_GAP) !== 0) last = t.next[last];
  const x = t.px[seg];
  const y = t.py[t.prev[seg]] + c.muzzle;
  const z = t.pz[seg];
  const aims: CannonAim[] = c.aims.map((a) => {
    const g = segOf(a.at);
    const ax = t.px[g] + rightX(t, g) * a.lat;
    const az = t.pz[g] + rightZ(t, g) * a.lat;
    const ay = groundAt(t, g, 0, a.lat);
    if (ay === NO_GROUND) throw new Error(`${t.def.id}: Ziel der Kanone bei ${a.at} ist kein Boden`);
    const time = Math.round(a.time * 60);
    return { x: ax, y: ay, z: az, seg: g, lat: a.lat, vx: (ax - x) / (time / 60), vz: (az - z) / (time / 60), time, dy: ay - y, hold: Math.round(a.hold * 60) };
  });
  const period = aims.reduce((s, a) => s + a.hold, 0);
  t.cannon = { seg, x, y, z, load: Math.max(1, Math.round(c.load / t.step)), last, aims, period, phase: Math.round(c.phase * 60) };
}

/**
 * Je Art (PULSE_*): Radius, Dauer der Gefahr und der Vorwarnung in Ticks.
 * Geysir: Ausbruch. Lavabombe: Einschlag samt Glutpfütze, davor wächst ihr
 * Schatten. Stampfpresse: der Stempel ist unten, davor blinkt die Warnleuchte.
 */
const PULSE_KINDS = [
  { radius: 2.1, on: 66, warn: 78 },
  { radius: 2.6, on: 150, warn: 110 },
  { radius: 2.0, on: 34, warn: 60 },
  // Blasenschlot: lange aktiv, kurze Pause
  { radius: 2.8, on: 150, warn: 40 },
  // Lawine: Streifen von 9 m vor bis 9 m hinter der Stelle, gut zwei Sekunden lang; lange Vorwarnung
  { radius: 9, on: 140, warn: 150 },
  // Eiszapfen: schlägt ein und lässt kurz Splitter liegen
  { radius: 1.7, on: 80, warn: 85 },
  // Meteorit: großer Einschlag, der Krater glüht nach; lange Vorwarnung (Schatten wächst)
  { radius: 2.8, on: 110, warn: 130 },
  // Blitz: schlägt kurz und hart ein; die Stelle knistert anderthalb Sekunden vorher
  { radius: 3.0, on: 34, warn: 90 },
  // Blitzableiter: das Ladefeld (6 m vor bis 6 m hinter dem Mast) steht knapp eine Sekunde
  { radius: 6, on: 54, warn: 90 },
  // Schubmagnet: 3 m vor bis 3 m hinter der Stelle; zieht gut eine Sekunde, eine Dreiviertelsekunde vorher läuft das Licht an
  { radius: 3, on: 75, warn: 45 },
  // Sprengladung: kurzer, harter Knall mit großem Umkreis; zweieinhalb Sekunden vorher brennt die Zündschnur, blinkt die Lampe
  { radius: 3.6, on: 24, warn: 150 },
  // Abgasstrahl: anderthalb Sekunden Feuer; zehn Sekunden vorher beginnt der Countdown
  { radius: 4.5, on: 96, warn: 600 },
  // Schaumberg: steht gut zwei Sekunden; gut eine Sekunde vorher brodelt es im Bodengitter und der Schaum quillt
  { radius: 2.7, on: 130, warn: 75 },
];
/** Innenradius eines Schubrings (Meter). */
const RING_RADIUS = 3.4;
/** Welle auf dem Wasser bei Ebbe und Flut: Ausschlag (Meter) und Periode (Ticks). */
const TIDE_WAVE = 0.1;
const TIDE_WAVE_PERIOD = 250;
/** Steigende Lava: Steigen und Fallen in Ticks, Stehen als Anteil der Periode. */
const FLOOD_RISE = 150;
const FLOOD_FALL = 150;
const FLOOD_HOLD = 0.3;

/** Wo ein Wagen eines Fahrzeugs gerade steht. */
export interface VehiclePose {
  x: number;
  y: number;
  z: number;
  /** Fahrtrichtung (Radiant, wie KartState.heading). */
  heading: number;
  /** Steigung der Fahrbahn (Höhe pro Meter voraus) und Querneigung (Höhe pro Meter nach rechts). */
  slope: number;
  bank: number;
  seg: number;
  /** Seitliche Lage der Wagenmitte (Meter, rechts positiv). */
  lat: number;
}

export function newVehiclePose(): VehiclePose {
  return { x: 0, y: 0, z: 0, heading: 0, slope: 0, bank: 0, seg: 0, lat: 0 };
}

/**
 * Lage des Wagens car (0 = vorderster) von Fahrzeug v zur Rennzeit time
 * (Ticks seit "Los", auch gebrochen oder negativ).
 */
/**
 * Zug mit befahrbaren Dächern: Lage jedes Wagens (m) zu den zuletzt gefragten Zeitpunkten (siehe vehiclePose) – vier
 * Fächer nach dem Tick, denn stepKart fragt je Schritt zwei Zeitpunkte ab (davor und jetzt).
 */
const trainChain = new WeakMap<Vehicle, { time: number; s: Float64Array; n: number }[]>();

/**
 * Gemerkte Wagen-Lagen (Fahrzeuge mit festem Tempo): je Fahrzeug 32 Fächer nach dem Tick, je Wagen x, y, z, heading,
 * slope, bank, seg, lat. Dieselbe Lage wird oft gefragt – von stepKart mehrmals je Tick, vom Autopiloten für jede Variante,
 * die er durchspielt, wieder für dieselben Ticks.
 */
const POSE_SLOTS = 32;
const poseCache = new WeakMap<Vehicle, { time: number; have: Uint8Array; data: Float64Array }[]>();

export function vehiclePose(t: Track, v: Vehicle, car: number, time: number, out: VehiclePose): VehiclePose {
  if (v.plan) return metroPose(t, v, car, time, out);
  if (v.line) return tramPose(t, v, car, time, out);
  let slots = poseCache.get(v);
  if (!slots) {
    slots = Array.from({ length: POSE_SLOTS }, () => ({ time: Number.NaN, have: new Uint8Array(v.cars), data: new Float64Array(v.cars * 8) }));
    poseCache.set(v, slots);
  }
  const slot = slots[Math.floor(time) & (POSE_SLOTS - 1)];
  if (slot.time !== time) {
    slot.time = time;
    slot.have.fill(0);
  }
  const o = car * 8;
  const d = slot.data;
  if (car >= 0 && car < v.cars && slot.have[car]) {
    out.x = d[o];
    out.y = d[o + 1];
    out.z = d[o + 2];
    out.heading = d[o + 3];
    out.slope = d[o + 4];
    out.bank = d[o + 5];
    out.seg = d[o + 6];
    out.lat = d[o + 7];
    return out;
  }
  fixedPose(t, v, car, time, out);
  if (car >= 0 && car < v.cars) {
    slot.have[car] = 1;
    d[o] = out.x;
    d[o + 1] = out.y;
    d[o + 2] = out.z;
    d[o + 3] = out.heading;
    d[o + 4] = out.slope;
    d[o + 5] = out.bank;
    d[o + 6] = out.seg;
    d[o + 7] = out.lat;
  }
  return out;
}

/** Lage eines Wagens eines Fahrzeugs mit festem Tempo (ungemerkt – siehe vehiclePose). */
function fixedPose(t: Track, v: Vehicle, car: number, time: number, out: VehiclePose): VehiclePose {
  const lap = t.n * t.step;
  let s = vehicleAt(v, time, lap);
  if (car > 0 && v.roofs) {
    // Ein langer Zug reicht durch mehrere Kurven: Jeder Wagen folgt dem vor ihm im Abstand der Kupplung, gemessen
    // auf der eigenen Spur an der Stelle, an der er gerade ist – sonst klafften die Kupplungen in einer S-Kurve
    // meterweit auf (und wer über die Dächer fährt, fiele hinein).
    // (Die Kette wird je Zeitpunkt nur einmal gerechnet und gemerkt – gefragt wird oft für jeden Wagen, mehrmals je Tick.)
    let slots = trainChain.get(v);
    if (!slots) {
      slots = [0, 1, 2, 3].map(() => ({ time: Number.NaN, s: new Float64Array(v.cars), n: 0 }));
      trainChain.set(v, slots);
    }
    const c = slots[Math.floor(time) & 3];
    if (c.time !== time) {
      c.time = time;
      c.s[0] = s;
      c.n = 1;
    }
    while (c.n <= car) {
      let x = c.s[c.n - 1];
      const at = Math.min(t.n - 1, Math.floor(x / t.step));
      const scale = Math.max(0.6, Math.min(1.6, 1 - ((v.lat * t.rh[at]) / t.def.roadHalf) * t.curv[at]));
      x -= v.pitch / scale;
      if (x < 0) x += lap;
      c.s[c.n++] = x;
    }
    s = c.s[car];
  } else if (car > 0) {
    // Hintere Wagen folgen im Abstand der Kupplung – gemessen auf der eigenen Spur, nicht auf der
    // Mittellinie: außen in der Kurve ist der Weg länger, innen kürzer (curv > 0 = Rechtskurve).
    const lead = Math.min(t.n - 1, Math.floor(s / t.step));
    const scale = Math.max(0.6, Math.min(1.6, 1 - ((v.lat * t.rh[lead]) / t.def.roadHalf) * t.curv[lead]));
    s -= (car * v.pitch) / scale;
    if (s < 0) s += lap;
  }
  const i = Math.min(t.n - 1, Math.floor(s / t.step));
  const along = s - i * t.step;
  const f = along / t.step;
  const j = (i + 1) % t.n;
  // Richtung zwischen den Abschnitten überblenden – sonst ruckt ein langer Bus in der Kurve.
  const hx = t.tx[i] + (t.tx[j] - t.tx[i]) * f;
  const hz = t.tz[i] + (t.tz[j] - t.tz[i]) * f;
  const lat = (v.lat * (t.rh[i] + (t.rh[j] - t.rh[i]) * f)) / t.def.roadHalf;
  const bank = t.bank[i] + (t.bank[j] - t.bank[i]) * f;
  const k = 1 / Math.hypot(hx, hz);
  out.x = t.px[i] + t.tx[i] * along - hz * k * lat;
  out.z = t.pz[i] + t.tz[i] * along + hx * k * lat;
  out.y = t.py[i] + (t.py[j] - t.py[i]) * f + lat * bank;
  out.heading = Math.atan2(hx, hz);
  out.slope = (t.py[j] - t.py[i]) / t.step;
  out.bank = bank;
  out.seg = i;
  out.lat = lat;
  return out;
}

/**
 * Lage eines Wagens der Straßenbahn auf ihrer Linie (Vehicle.line): Mitte des Wagens car Meter hinter der Spitze, Richtung
 * aus der Linie (über zwei Meter gemittelt). Ist der Wagen noch in der Remise oder schon in der Seitengasse verschwunden,
 * ist out.seg −1 – er ist dann für niemanden da.
 */
function tramPose(t: Track, v: Vehicle, car: number, time: number, out: VehiclePose): VehiclePose {
  const l = v.line!;
  const s = lineFront(v, time) - v.half - car * v.pitch;
  if (!(s > 0 && s < l.n - 1)) {
    out.seg = -1;
    out.x = l.x[0];
    out.y = l.y[0] - 50;
    out.z = l.z[0];
    out.heading = 0;
    out.slope = 0;
    out.bank = 0;
    out.lat = 0;
    return out;
  }
  const i = Math.floor(s);
  const f = s - i;
  out.x = l.x[i] + (l.x[i + 1] - l.x[i]) * f;
  out.y = l.y[i] + (l.y[i + 1] - l.y[i]) * f;
  out.z = l.z[i] + (l.z[i + 1] - l.z[i]) * f;
  const a = Math.max(0, i - 1);
  const b = Math.min(l.n - 1, i + 2);
  out.heading = Math.atan2(l.x[b] - l.x[a], l.z[b] - l.z[a]);
  out.slope = (l.y[b] - l.y[a]) / Math.max(1e-6, Math.hypot(l.x[b] - l.x[a], l.z[b] - l.z[a]));
  out.seg = l.seg[i];
  out.bank = t.bank[out.seg];
  out.lat = l.lat[i];
  return out;
}

/**
 * Lage eines Wagens der U-Bahn auf ihrer Linie (Track.metro). Ist der Wagen gerade nicht unterwegs (der Zug ist noch nicht
 * aufgetaucht oder schon im Tunnel verschwunden), ist out.seg −1 – er ist dann für niemanden da.
 */
function metroPose(t: Track, v: Vehicle, car: number, time: number, out: VehiclePose): VehiclePose {
  const m = t.metro!;
  const s = metroFront(v.plan!, v.train ?? 0, time) - v.half - car * v.pitch;
  out.heading = Math.atan2(m.tx, m.tz);
  out.bank = 0;
  out.lat = 0;
  if (!(s >= 0 && s < m.n)) {
    out.seg = -1;
    out.x = m.x[0];
    out.y = m.y[0] - 50;
    out.z = m.z[0];
    out.slope = 0;
    return out;
  }
  const i = Math.floor(s);
  const f = s - i;
  out.x = m.x[i] + m.tx * f;
  out.z = m.z[i] + m.tz * f;
  out.y = m.y[i] + (m.y[i + 1] - m.y[i]) * f;
  out.slope = m.y[i + 1] - m.y[i];
  out.seg = m.first;
  return out;
}

/** Vektor nach rechts (quer zur Fahrtrichtung) im Abschnitt seg. */
export function rightX(t: Track, seg: number): number {
  return -t.tz[seg];
}
export function rightZ(t: Track, seg: number): number {
  return t.tx[seg];
}

/** Blickrichtung (Radiant) entlang der Strecke im Abschnitt seg. */
export function trackHeading(t: Track, seg: number): number {
  return Math.atan2(t.tx[seg], t.tz[seg]);
}

/** Nummer auf der Hauptstrecke in den Bereich 0 … n−1 bringen. */
export function wrapSeg(t: Track, seg: number): number {
  const n = t.n;
  return ((seg % n) + n) % n;
}

/**
 * Wie viele Abschnitte liegt to in Fahrtrichtung vor from (negativ: dahinter)?
 * Gemessen am Fortschritt, im Bereich −n/2 … n/2. Innerhalb derselben
 * Abzweigung ist es einfach die Differenz der Nummern.
 */
export function segDelta(t: Track, from: number, to: number): number {
  const b = t.branchOf[from];
  if (b >= 0 && b === t.branchOf[to]) return to - from;
  let d = t.prog[to] - t.prog[from];
  const half = t.n / 2;
  if (d > half) d -= t.n;
  else if (d < -half) d += t.n;
  return d;
}

/**
 * Rennfortschritt von from nach to, überall im Maß der Hauptstrecke (−n/2 … n/2).
 *
 * segDelta zählt innerhalb einer Abzweigung deren eigene Abschnitte – richtig für
 * Abstände auf der Fahrbahn, aber falsch zum Aufsummieren: eine Abzweigung hat
 * selten genau so viele Abschnitte wie das Stück Hauptstrecke, das sie ersetzt.
 * Wer Runden zählt oder Plätze vergleicht, summiert deshalb diese Differenz.
 */
export function progDelta(t: Track, from: number, to: number): number {
  let d = t.prog[to] - t.prog[from];
  const half = t.n / 2;
  if (d > half) d -= t.n;
  else if (d < -half) d += t.n;
  return d;
}

/**
 * Aufsummierten Rennfortschritt um den Schritt von from nach to fortschreiben.
 *
 * Bis auf ganze Runden ist der Fortschritt immer der Fortschrittswert des Abschnitts.
 * Darauf wird die Summe nach jedem Schritt gezogen: Auf Abzweigungen sind die Werte
 * gebrochen, und ein aufsummierter Rundungsrest ließe die Summe an der Ziellinie um
 * ein Haar unter der vollen Runde liegen – das Ziel käme einen Abschnitt zu spät.
 */
export function addProgress(t: Track, progress: number, from: number, to: number): number {
  const p = progress + progDelta(t, from, to);
  return Math.round((p - t.prog[to]) / t.n) * t.n + t.prog[to];
}

/** Liegen beide Abschnitte auf demselben Weg (beide Hauptstrecke oder dieselbe Abzweigung)? */
export function samePath(t: Track, a: number, b: number): boolean {
  return t.branchOf[a] === t.branchOf[b];
}

/**
 * Geht von seg aus steps Abschnitte weiter (negativ: zurück). route sagt, wo
 * abgebogen wird: Bit k gesetzt = Abzweigung k nehmen.
 */
export function walk(t: Track, seg: number, steps: number, route = 0): number {
  let i = seg;
  if (steps >= 0) {
    for (let k = 0; k < steps; k++) {
      const f = t.fork[i];
      i = f >= 0 && (route >> t.branchOf[f]) & 1 ? f : t.next[i];
    }
  } else {
    for (let k = 0; k > steps; k--) i = t.prev[i];
  }
  return i;
}

/**
 * Der Abschnitt, von dem aus ein Fahrer mit dem Ziel route vorausschaut. An
 * einer Gabelung liegen beide Wege anfangs ineinander, und die Zuordnung
 * "nächste Mittellinie" kann auf dem falschen landen – dann zählt der
 * Abschnitt gleich nebenan auf dem gewollten Weg.
 */
export function routeSeg(t: Track, seg: number, route: number): number {
  const other = t.twin[seg];
  if (other < 0) return seg;
  const own = t.branchOf[seg];
  if (own >= 0) return (route >> own) & 1 ? seg : other;
  return (route >> t.branchOf[other]) & 1 ? other : seg;
}

/** Schreibt die nächsten out.length Abschnitte auf dem Weg route nach out, beginnend bei seg. */
export function pathAhead(t: Track, seg: number, route: number, out: Int32Array): void {
  let i = routeSeg(t, seg, route);
  for (let k = 0; k < out.length; k++) {
    out[k] = i;
    const f = t.fork[i];
    i = f >= 0 && (route >> t.branchOf[f]) & 1 ? f : t.next[i];
  }
}

/** Ergebnis von projectOnTrack – wird wiederverwendet, um nichts anzulegen. */
export const proj = { seg: 0, lat: 0, along: 0 };

/**
 * Ordnet einen Punkt der Strecke zu: nächster Abschnitt in der Nähe von hint
 * und seitlicher Abstand von der Mittellinie (rechts positiv). Gesucht wird
 * nur um hint herum – so springt die Zuordnung nie auf ein anderes
 * Streckenstück, das zufällig in der Nähe (oder darüber) verläuft.
 */
export function projectOnTrack(t: Track, x: number, z: number, hint: number): typeof proj {
  // Ein Hinweis außerhalb des Netzes (etwa "Abschnitt + 14" über die Startlinie hinweg) gilt für die Hauptstrecke.
  if (!(hint >= 0 && hint < t.total)) hint = hint === hint ? wrapSeg(t, Math.floor(hint)) : 0;
  let best = hint;
  let bestD = Infinity;
  const cand = t.cand;
  for (let k = t.candAt[hint], end = t.candAt[hint + 1]; k < end; k++) {
    const i = cand[k];
    const dx = x - t.px[i];
    const dz = z - t.pz[i];
    const d = dx * dx + dz * dz;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  const dx = x - t.px[best];
  const dz = z - t.pz[best];
  proj.seg = best;
  proj.lat = dx * -t.tz[best] + dz * t.tx[best];
  proj.along = dx * t.tx[best] + dz * t.tz[best];
  return proj;
}

/** Höhe der Fahrbahnmitte an einer Stelle zwischen zwei Abschnitten. */
export function centerHeight(t: Track, seg: number, along: number): number {
  const j = along >= 0 ? t.next[seg] : t.prev[seg];
  const f = Math.min(1, Math.abs(along) / t.step);
  return t.py[seg] + (t.py[j] - t.py[seg]) * f;
}

/**
 * Neigung der Fahrbahn an einer Stelle (along Meter hinter dem Abschnitt seg), zwischen zwei Abschnitten gemittelt wie
 * die Höhe – so, wie die Fahrbahn auch gezeichnet ist. (Vorher galt je Abschnitt eine feste Neigung: Am Rand einer
 * Steilkurve wurde der Boden so zur Treppe mit Stufen bis über einen halben Meter, und das Kart hüpfte darüber.)
 */
export function bankAt(t: Track, seg: number, along: number): number {
  const j = along >= 0 ? t.next[seg] : t.prev[seg];
  const f = Math.min(1, Math.abs(along) / t.step);
  return t.bank[seg] + (t.bank[j] - t.bank[seg]) * f;
}

/** So weit darf ein Körper mit Radius 0 auf der Seite side (−1 links, 1 rechts) von der Mittellinie weg. */
export function sideLimit(t: Track, seg: number, side: number): number {
  return t.edge[seg] & (side > 0 ? EDGE_FREE_R : EDGE_FREE_L) ? t.free[seg] : t.wh[seg];
}

/** Liegt diese seitliche Lage auf dem Tuch dieses Trampolins (eines auf der Fahrbahn, nicht an der Bande)? */
function onTramp(p: Trampoline, lat: number): boolean {
  return p.wall === 0 && Math.abs(lat - p.lat) <= p.halfWidth + TRAMP_EDGE;
}

/** Das Trampolin unter dieser Stelle (Nummer in t.trampolines) – −1, wenn dort keins liegt. */
export function trampAt(t: Track, seg: number, lat: number): number {
  const a = t.trampA[seg];
  if (a < 0) return -1;
  if (onTramp(t.trampolines[a], lat)) return a;
  const b = t.trampB[seg];
  return b >= 0 && onTramp(t.trampolines[b], lat) ? b : -1;
}

/**
 * Das Tuch, auf dem ein Kart an dieser Stelle aufsetzt, wenn der Boden dort die Höhe g hat (groundAt bzw. netUnder) – −1,
 * wenn es keins ist. (Ein Fangnetz nur, wenn g seine Höhe ist: Wer auf der Fahrbahn darüber landet, federt nicht.)
 */
export function trampLanding(t: Track, seg: number, lat: number, g: number): number {
  const k = trampAt(t, seg, lat);
  if (k < 0) return -1;
  const net = t.trampolines[k].net;
  return net === null || g === net ? k : -1;
}

/** Das Trampolin an der Bande dieser Seite (−1 links, 1 rechts) – −1, wenn dort keins hängt. */
export function trampWallAt(t: Track, seg: number, side: number): number {
  const a = t.trampA[seg];
  if (a < 0) return -1;
  if (t.trampolines[a].wall === side) return a;
  const b = t.trampB[seg];
  return b >= 0 && t.trampolines[b].wall === side ? b : -1;
}

/** Höhe des Tuchs von Trampolin k (in Ruhe) an einer projizierten Stelle. */
export function trampTop(t: Track, k: number, seg: number, along: number, lat: number): number {
  const p = t.trampolines[k];
  return p.net !== null ? p.net : centerHeight(t, seg, along) + lat * bankAt(t, seg, along) + p.up;
}

/**
 * Höhe des Bodens an einer projizierten Stelle – oder NO_GROUND, wenn dort
 * eine Lücke ist bzw. das Kart über eine Kante ohne Bande hinaus ist.
 * (Ein Trampolin ist Boden – auch als Insel mitten in einer Lücke.)
 */
/**
 * Orgelwind: das Feld, in dem ein Kart an dieser Stelle (Abschnitt, seitlich, Höhe) ist – oder −1. Ob die Pfeifen gerade
 * blasen, sagt pipeBlowing (mechanics.ts).
 */
export function pipeAt(t: Track, seg: number, lat: number, y: number): number {
  for (let k = 0; k < t.pipes.length; k++) {
    const p = t.pipes[k];
    if (seg < p.first || seg >= p.first + p.count || Math.abs(lat - p.lat) > p.half) continue;
    if (y > p.top + PIPE_ABOVE || y < p.base - PIPE_BELOW) continue;
    return k;
  }
  return -1;
}

export function groundAt(t: Track, seg: number, along: number, lat: number): number {
  // (Ein Fangnetz trägt nur, wo darüber keine Fahrbahn ist.)
  let below = NO_GROUND;
  if (t.trampA[seg] >= 0) {
    const k = trampAt(t, seg, lat);
    if (k >= 0) {
      const net = t.trampolines[k].net;
      if (net === null) return trampTop(t, k, seg, along, lat);
      below = net;
    }
  }
  const e = t.edge[seg];
  if (e !== 0) {
    if (e & EDGE_GAP) return below;
    if (lat < -t.wh[seg] && e & EDGE_OPEN_L) return below;
    if (lat > t.wh[seg] && e & EDGE_OPEN_R) return below;
  }
  return centerHeight(t, seg, along) + lat * bankAt(t, seg, along);
}

/** Fangnetz unter dieser Stelle (seine Höhe), auf das ein Kart in Höhe y noch fallen kann – sonst NO_GROUND. */
export function netUnder(t: Track, seg: number, lat: number, y: number): number {
  if (t.trampA[seg] < 0) return NO_GROUND;
  const k = trampAt(t, seg, lat);
  const net = k >= 0 ? t.trampolines[k].net : null;
  return net !== null && y >= net - NET_REACH ? net : NO_GROUND;
}
/** So weit (m) unter ein Fangnetz darf ein Kart gesunken sein (ein Schritt), es fängt ihn noch. */
const NET_REACH = 0.9;

/** Hub des Seegangs an einem Abschnitt (Mitte) zur Rennzeit time. */
function nodeHeave(t: Track, seg: number, time: number): number {
  const a = t.floatA[seg];
  if (a < 0) return 0;
  const b = t.floatB[seg];
  return t.floatWA[seg] * pontoonLift(t.pontoons[a], time) + (b < 0 ? 0 : t.floatWB[seg] * pontoonLift(t.pontoons[b], time));
}

/**
 * Seegang: so weit liegt die Fahrbahn an dieser Stelle zur Rennzeit time über (oder unter) ihrer
 * Ruhelage. Außerhalb der Pontons 0. Zwischen zwei Abschnitten wird wie bei der Höhe gemittelt.
 */
export function heaveAt(t: Track, seg: number, along: number, time: number): number {
  if (t.pontoons.length === 0) return 0;
  const j = along >= 0 ? t.next[seg] : t.prev[seg];
  if (t.floatA[seg] < 0 && t.floatA[j] < 0) return 0;
  const f = Math.min(1, Math.abs(along) / t.step);
  const h = nodeHeave(t, seg, time);
  return h + (nodeHeave(t, j, time) - h) * f;
}

/** Seitliches Pendeln einer Hängebrücke an einem Abschnitt (Mitte) zur Rennzeit time. */
function nodeShift(t: Track, seg: number, time: number): number {
  const a = t.floatA[seg];
  if (a < 0) return 0;
  const b = t.floatB[seg];
  return t.floatWA[seg] * pontoonShift(t.pontoons[a], time) + (b < 0 ? 0 : t.floatWB[seg] * pontoonShift(t.pontoons[b], time));
}

/**
 * Hängebrücke: so weit ist die Fahrbahn an dieser Stelle zur Rennzeit time seitlich ausgeschwungen (Meter, nach rechts
 * positiv) – samt Geländer. Außerhalb 0. Zwischen zwei Abschnitten wird wie bei der Höhe gemittelt.
 */
export function swayAt(t: Track, seg: number, along: number, time: number): number {
  if (!t.swaying || t.pontoons.length === 0) return 0;
  const j = along >= 0 ? t.next[seg] : t.prev[seg];
  if (t.floatA[seg] < 0 && t.floatA[j] < 0) return 0;
  const f = Math.min(1, Math.abs(along) / t.step);
  const h = nodeShift(t, seg, time);
  return h + (nodeShift(t, j, time) - h) * f;
}

/** Fehlt an dieser Stelle zur Rennzeit time die Fahrbahn (Bruchstelle)? */
export function holeAt(t: Track, seg: number, lat: number, time: number): boolean {
  if ((t.edge[seg] & EDGE_BROKEN) === 0) return false;
  for (const h of t.holes) {
    if (seg < h.first || seg >= h.first + h.count || lat < h.lat0 || lat > h.lat1) continue;
    if (planActive(h.plan, time)) return true;
  }
  return false;
}

/** Sperrt zur Rennzeit time ein Tor diesen Abschnitt? */
export function gateAt(t: Track, seg: number, time: number): boolean {
  for (const g of t.gates) if (seg >= g.first && seg < g.first + g.count && planActive(g.plan, time)) return true;
  return false;
}

/**
 * Ist das Tor an diesem Abschnitt für ein Kart der Größe size (KartState.size) zu? Tore mit Zeitplan wie gateAt;
 * ein Größentor ist zu für jeden, der nicht die verlangte Größe hat.
 */
export function gateShut(t: Track, seg: number, time: number, size: number): boolean {
  for (const g of t.gates) {
    if (seg < g.first || seg >= g.first + g.count) continue;
    if (g.only !== 0 ? (size > 0 ? 1 : size < 0 ? -1 : 0) !== g.only : planActive(g.plan, time)) return true;
  }
  return false;
}

/**
 * Sperrt das Tor an diesem Abschnitt nur die Einfahrt (Gate.entryOnly)? Dann schiebt es niemanden zurück, der schon
 * jenseits der Bandenlinie der Hauptstrecke auf der Abzweigung war, als es zuging (sim.ts: entryShut).
 */
export function gateEntryOnly(t: Track, seg: number): boolean {
  for (const g of t.gates) if (g.entryOnly === true && seg >= g.first && seg < g.first + g.count) return true;
  return false;
}

/** Das Flussstück, zu dem dieser Abschnitt gehört (sonst null). */
/** Die Magnettrommel, zu der der Abschnitt gehört – oder null. */
export function drumOf(t: Track, seg: number): Drum | null {
  if ((t.edge[seg] & EDGE_DRUM) === 0) return null;
  for (const d of t.drums) if (seg >= d.first && seg < d.first + d.count) return d;
  return null;
}

/**
 * Magnettrommel, für die Darstellung: Wo liegt – im Bild, das die Fahrbahn aufrecht zeigt – der Punkt der Halle, der
 * am Abschnitt seg unter dem Hallenwinkel theta (Radiant: 0 = Hallenboden unten, π/2 = rechte Wand, π = Decke) im
 * Abstand dist von der Trommelachse liegt? Die Achse verläuft radius über der Fahrbahnmitte; die Bahn selbst klebt
 * unter dem Hallenwinkel roll[seg] an der Innenwand. along verschiebt längs (Meter, in Fahrtrichtung).
 */
export function drumPoint(t: Track, seg: number, theta: number, dist: number, radius: number, out: { x: number; y: number; z: number }, along = 0): { x: number; y: number; z: number } {
  const a = theta - t.roll[seg];
  const side = Math.sin(a) * dist;
  const down = Math.cos(a) * dist;
  out.x = t.px[seg] + t.tx[seg] * along + rightX(t, seg) * side;
  out.y = t.py[seg] + radius - down;
  out.z = t.pz[seg] + t.tz[seg] * along + rightZ(t, seg) * side;
  return out;
}

/**
 * Magnettrommel, Darstellung: Gerechnet wird auf der flachen Fahrbahn; gezeigt wird die Bahn an der Innenwand der
 * geraden Trommel, unter dem Hallenwinkel roll um die Achse gedreht. Wandelt einen Punkt in Bahnkoordinaten
 * (Abschnitt seg, Anteil f zum nächsten, seitlich lat, h über der flachen Fahrbahn) in seine echte Stelle um.
 * Gibt false zurück (und lässt out unberührt), wenn an seg keine Trommel ist.
 */
export function drumWarp(t: Track, seg: number, f: number, lat: number, h: number, out: { x: number; y: number; z: number }): boolean {
  const d = drumOf(t, seg);
  if (!d) return false;
  const b = t.next[seg];
  const r = drumRollAt(t, seg, f);
  const c = Math.cos(r);
  const s = Math.sin(r);
  const y = h - d.radius;
  const l = lat * c - y * s;
  const hh = d.radius + lat * s + y * c;
  const L = (p: number, q: number): number => p + (q - p) * f;
  out.x = L(t.px[seg], t.px[b]) + L(rightX(t, seg), rightX(t, b)) * l;
  out.y = L(t.py[seg], t.py[b]) + l * L(t.bank[seg], t.bank[b]) + hh;
  out.z = L(t.pz[seg], t.pz[b]) + L(rightZ(t, seg), rightZ(t, b)) * l;
  return true;
}

/** Hallenwinkel der Trommel am Abschnitt seg, Anteil f zum nächsten (0 außerhalb). */
export function drumRollAt(t: Track, seg: number, f = 0): number {
  if ((t.edge[seg] & EDGE_DRUM) === 0) return 0;
  const b = t.next[seg];
  const rb = (t.edge[b] & EDGE_DRUM) !== 0 ? t.roll[b] : t.roll[seg];
  return t.roll[seg] + (rb - t.roll[seg]) * f;
}

/**
 * Verdrehte Fahrbahn (Schwebeband an der Fassade), für die Darstellung: Gerechnet wird auf der flachen
 * Fahrbahn; gezeigt wird sie um eine Achse gedreht, die twist[seg] Meter über der Fahrbahnmitte längs der Strecke läuft –
 * um den Winkel roll (positiv: die rechte Seite hebt sich, bei 90° steht die Fahrbahn senkrecht an einer Wand rechts).
 * Wandelt einen Punkt in Bahnkoordinaten (Abschnitt seg, Anteil f zum nächsten, seitlich lat, h über der flachen
 * Fahrbahn) in seine gezeigte Stelle um. false (out unberührt), wo nichts verdreht ist.
 */
export function twistWarp(t: Track, seg: number, f: number, lat: number, h: number, out: { x: number; y: number; z: number }): boolean {
  if ((t.edge[seg] & EDGE_TWIST) === 0) return false;
  const b = t.next[seg];
  const tb = (t.edge[b] & EDGE_TWIST) !== 0;
  const R = tb ? t.twist[seg] + (t.twist[b] - t.twist[seg]) * f : t.twist[seg];
  const r = t.roll[seg] + ((tb ? t.roll[b] : t.roll[seg]) - t.roll[seg]) * f;
  const c = Math.cos(r);
  const s = Math.sin(r);
  const y = h - R;
  const l = lat * c - y * s;
  const hh = R + lat * s + y * c;
  const L = (p: number, q: number): number => p + (q - p) * f;
  out.x = L(t.px[seg], t.px[b]) + L(rightX(t, seg), rightX(t, b)) * l;
  out.y = L(t.py[seg], t.py[b]) + l * L(t.bank[seg], t.bank[b]) + hh;
  out.z = L(t.pz[seg], t.pz[b]) + L(rightZ(t, seg), rightZ(t, b)) * l;
  return true;
}

/** Verdrehung (Radiant) und Achsabstand am Abschnitt seg, Anteil f zum nächsten – 0, wo nichts verdreht ist. */
export function twistRollAt(t: Track, seg: number, f = 0): number {
  if ((t.edge[seg] & EDGE_TWIST) === 0) return 0;
  const b = t.next[seg];
  const rb = (t.edge[b] & EDGE_TWIST) !== 0 ? t.roll[b] : t.roll[seg];
  return t.roll[seg] + (rb - t.roll[seg]) * f;
}
export function twistRadiusAt(t: Track, seg: number, f = 0): number {
  if ((t.edge[seg] & EDGE_TWIST) === 0) return 0;
  const b = t.next[seg];
  return (t.edge[b] & EDGE_TWIST) !== 0 ? t.twist[seg] + (t.twist[b] - t.twist[seg]) * f : t.twist[seg];
}

/**
 * Krümmung, wie man sie sieht (1/m, positiv = Rechtskurve): Auf einem Schwebeband an der Wand wird flach gerechnet, das
 * Bild aber verdreht (twistWarp). Von der Kurve, die die flache Bahn dort macht, ist im Bild nur der Anteil cos(Verdrehung)
 * eine Kurve zur Seite – an der senkrechten Wand biegt sich die Bahn nur noch nach oben oder unten. Den Rest fährt das Band
 * selbst (sim.ts: twistYaw); die KI plant mit dieser Krümmung.
 */
export function curvSeen(t: Track, seg: number): number {
  return (t.edge[seg] & EDGE_TWIST) !== 0 ? t.curv[seg] * Math.cos(t.roll[seg]) : t.curv[seg];
}

/** Das Schwebeband, zu dem der Abschnitt gehört – oder null. */
export function bandOf(t: Track, seg: number): Band | null {
  if ((t.edge[seg] & EDGE_BAND) === 0) return null;
  for (const b of t.bands) {
    const k = seg - b.first;
    if ((k >= 0 && k < b.count) || (k < 0 && k + t.n < b.count)) return b;
  }
  return null;
}

/** Meter vom Anfang des Schwebebands bis zu dieser Stelle (Abschnitt seg, along Meter weiter). */
export function bandMeters(t: Track, b: Band, seg: number, along: number): number {
  return (((seg - b.first) % t.n) + t.n) % t.n * t.step + along;
}

/** Das Schienenstück, zu dem der Abschnitt gehört – oder null. */
export function railOf(t: Track, seg: number): Rail | null {
  if ((t.edge[seg] & EDGE_RAIL) === 0) return null;
  for (const r of t.rails) if (seg >= r.first && seg < r.first + r.count) return r;
  return null;
}

export function riverOf(t: Track, seg: number): River | null {
  if ((t.edge[seg] & EDGE_RIVER) === 0) return null;
  for (const r of t.rivers) if (seg >= r.first && seg < r.first + r.count) return r;
  return null;
}

/**
 * Die Floßbahn, auf deren Floß diese Stelle zur Rennzeit time liegt – null, wenn dort Wasser ist
 * (oder kein Fluss). Das Floß nimmt mit: lane.speed in m/s flussab.
 */
export function raftLane(t: Track, seg: number, along: number, lat: number, time: number): RaftLane | null {
  const r = riverOf(t, seg);
  if (!r) return null;
  const a = (seg - r.first) * t.step + along;
  for (const l of r.lanes) if (lat >= l.lat0 && lat <= l.lat1 && raftAt(l, a, time)) return l;
  return null;
}

/** Höhe des Bodens zur Rennzeit time: wie groundAt, auf Pontons samt Seegang – und ohne das, was weggebrochen ist. */
export function groundNow(t: Track, seg: number, along: number, lat: number, time: number): number {
  // (Auf einer pendelnden Hängebrücke zählt die Lage gegenüber der Brücke.)
  if (t.swaying && t.floatA[seg] >= 0 && t.pontoons.length > 0) lat -= swayAt(t, seg, along, time);
  const g = groundAt(t, seg, along, lat);
  if (g === NO_GROUND) return g;
  if (t.holes.length > 0 && holeAt(t, seg, lat, time)) return NO_GROUND;
  // (Ohne Flussstücke – so messen die Tests den bloßen Verlauf – trägt die Fläche überall.)
  if ((t.edge[seg] & EDGE_RIVER) !== 0 && t.rivers.length > 0 && raftLane(t, seg, along, lat, time) === null) return NO_GROUND;
  // Kippbrett: Löcher in der Platte – und der Hub, um den das Brett gerade gekippt ist.
  if (t.boards.length > 0) {
    if (t.boardHoleAt[seg] !== t.boardHoleAt[seg + 1] && boardHole(t, seg, along, lat)) return NO_GROUND;
    return g + boardLift(t, seg, along, lat, time) + (t.pontoons.length === 0 ? 0 : heaveAt(t, seg, along, time));
  }
  if (t.pontoons.length === 0) return g;
  // Zeigerbrücke: Steht der Zeiger zu steil, ist er keine Fahrbahn.
  if ((t.edge[seg] & EDGE_FLOAT) !== 0 && t.floatA[seg] >= 0) {
    const hand = t.pontoons[t.floatA[seg]].hand;
    if (hand && !handBridges(hand, time)) return NO_GROUND;
  }
  return g + heaveAt(t, seg, along, time);
}

/** Die Drehscheibe (Nummer in t.turntables), auf der ein Kart an dieser Stelle steht – −1, wenn keine. */
export function turntableUnder(t: Track, x: number, y: number, z: number): number {
  for (let k = 0; k < t.turntables.length; k++) {
    const tt = t.turntables[k];
    if (Math.abs(y - tt.y) > TURN_REACH) continue;
    const d2 = (x - tt.x) ** 2 + (z - tt.z) ** 2;
    if (d2 <= tt.r * tt.r && d2 >= tt.hub * tt.hub) return k;
  }
  return -1;
}

/** Seitliche Lage eines pendelnden Hindernisses zum Host-Tick tick. */
export function hazardLat(h: Hazard, tick: number): number {
  return h.amp * Math.sin((tick / h.period) * 2 * Math.PI + h.phase);
}

/** Startaufstellung: zwei versetzte Reihen hinter der Linie. */
export function gridPosition(t: Track, slot: number): { x: number; y: number; z: number; heading: number; seg: number } {
  const back = 5 + slot * 4.5;
  const seg = wrapSeg(t, Math.round(-back / t.step));
  const lat = (slot % 2 === 0 ? -0.4 : 0.4) * t.rh[seg];
  return {
    x: t.px[seg] + rightX(t, seg) * lat,
    y: t.py[seg] + lat * t.bank[seg],
    z: t.pz[seg] + rightZ(t, seg) * lat,
    heading: trackHeading(t, seg),
    seg,
  };
}

// ---------------------------------------------------------------------------
// Alle Strecken; gebaut wird erst, wenn eine gebraucht wird.

const built: (Track | undefined)[] = [];

export const TRACK_COUNT = TRACK_DEFS.length;

export function getTrack(index: number): Track {
  const i = Math.max(0, Math.min(TRACK_DEFS.length - 1, index | 0));
  return (built[i] ??= buildTrack(TRACK_DEFS[i], i));
}

/** Die Strecke, auf der gerade gefahren wird. */
export let TRACK: Track = getTrack(0);

/** Wechselt die aktive Strecke (für Simulation, KI und Darstellung zugleich). */
export function setTrack(index: number): Track {
  TRACK = getTrack(index);
  return TRACK;
}

/** Nur für Tests: eine eigens gebaute Strecke aktiv schalten. */
export function useTrack(track: Track): Track {
  TRACK = track;
  return TRACK;
}
