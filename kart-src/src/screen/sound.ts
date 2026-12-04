// Bindeglied zwischen Spiel und Ton: entscheidet, wann welche Musik läuft und
// welches Ereignis welches Geräusch auslöst. Der Klang selbst entsteht in
// audio/ – hier steht nur das "Wann".

import type { FxKind } from '../net/protocol';
import type { KartAudio, SceneEvent } from '../render/raceScene';

export type MusicName = 'menu' | 'werkshof' | 'klippe' | 'glut' | 'nacht' | 'wolken' | 'riff' | 'eis' | 'mond' | 'hafen' | 'vulkan' | 'ruine' | 'gewitter' | 'dschungel' | 'spiegel' | 'wueste' | 'zimmer' | 'rummel' | 'magnet' | 'gipfel' | 'neon' | 'talsperre' | 'kristall' | 'baum' | 'daecher' | 'rampe' | 'kippbrett' | 'orgel' | 'seife' | 'uhrturm' | 'flipper' | 'zirkus' | 'krater' | 'lindner' | 'hoelle' | 'aufab' | 'results' | 'schanze';

/** Was diese Datei vom Ton-Modul braucht (deckungsgleich mit audio/GameAudio). */
export interface AudioEngine {
  unlock(): void;
  readonly running: boolean;
  setVolumes(music: number, sfx: number): void;
  getVolumes(): { music: number; sfx: number };
  setMuted(muted: boolean): void;
  isMuted(): boolean;
  playMusic(id: MusicName): void;
  stopMusic(fadeSec?: number): void;
  setFinalLap(on: boolean): void;
  /** Takt-Stücke laufen im Takt der Rennzeit (Sekunden seit „Los“; null = kein Rennen). */
  syncMusic?(raceSeconds: number | null): void;
  duck(amount: number, seconds: number): void;
  sfx(name: string, opts?: { pan?: number; gain?: number; pitch?: number }): void;
  /** Unter Wasser klingt alles dumpf (Motor, Geräusche, Musik); k = 0 an der Luft … 1 abgetaucht. */
  setUnderwater?(k: number): void;
  update(dtSec: number, karts: KartAudio[]): void;
  suspend(): void;
  resume(): void;
  readonly debug?: { started: number; ended: number; state: string } | null;
}

/** Geräusche fremder Karts, die man hören soll – der Rest wäre nur Lärm. */
const HEARD_FROM_OTHERS = new Set<SceneEvent['kind']>([
  'hit',
  'bump',
  'boost',
  'turbo2',
  'turbo3',
  'fall',
  'land',
  'guard-block',
  'stall',
  'use-tire',
  'use-oil',
  'use-top',
  'use-emp',
  'use-smoke',
  'use-kite',
  'use-rocket',
  'use-wing',
  // Autopilot: man hört andere ihn einschalten
  'use-auto',
  // Kugel und Kleber: man hört andere sich einrollen, springen und landen, die Pistole ausklappen, schießen und treffen
  'use-robot',
  'robot-step',
  'robot-jump',
  'use-glue',
  'glue-shot',
  'glue-hit',
  // Enterhaken: man hört andere das Lasso schwingen, werfen und einhaken – und wie die Leine wieder losgeht
  'use-hook',
  'hook-swing',
  'hook-throw',
  'hook-latch',
  'hook-off',
  // Get Gold: man hört andere trinken, golden werden, umhauen und Items abprallen lassen
  'use-gold',
  'gold',
  'gold-ram',
  'gold-ping',
  'rocket-launch',
  'rocket-hit',
  // Bohrer: man hört andere ihn einstecken, ihn bohren (ortsfest, mit seiner Tonhöhe), durchbrechen und explodieren
  'use-drill',
  'drill',
  'drill-burst',
  'drill-blast',
  // Was die Strecke selbst von sich gibt
  'geyser',
  'bomb',
  'honk',
  'pass',
  'press',
  'ring',
  'bubbles',
  'avalanche',
  'icicle',
  'launch',
  'meteor',
  'gust',
  'crumble',
  'crack',
  'collapse',
  'drain',
  'riftwarn',
  'rift',
  'thunder',
  'rod',
  'rumble',
  'falls',
  // Spiegelkabinett: das Schimmern am Rahmen ist ortsfest (kommt nie als „eigenes“ Ereignis); fremde Karts hört man durch die Spiegel gehen
  'shimmer',
  'portal',
  'mirror',
  // Wüstenexpress: Pfeife und Vorbeifahrt des Zugs sind ortsfest; fremde Karts hört man aufs Dach springen
  'whistle',
  'trainpass',
  'board',
  // Riesenkinderzimmer: ein riesiges Kart bricht durch die Bauklotz-Mauer
  'smash',
  // … und fremde Karts schrumpfen, wachsen und springen hörbar zurück (leiser, wie beim Schubring)
  'shrink',
  'grow',
  'sizeend',
  // Achterbahn-Rummel: fremde Karts hört man auf die Schienen rollen und von den Schubmagneten angeschoben werden
  'latch',
  'kick',
  // Magnetwerk: die Deckenplatten schalten ortsfest ab und an; das Brummen in der Trommel kommt nur vom eigenen Kart, wird aber
  // ortsfest gemeldet, weil sein Pegel die Verdrehung trägt (raceScene: 'hum', sfx.ts: HUM_TOP = dieser Faktor 0,55)
  'magnetoff',
  'magneton',
  'hum',
  // Kristallmine: Sprengungen, das Sprenghorn und der Nachbruch im Sprengort sind ortsfest
  'blast',
  'siren',
  'rubble',
  // Baumkronenpfad: Hängebrücken knarzen, Tannenzapfen schlagen auf (beides ortsfest)
  'creak',
  'cone',
  // Dächerjagd: die Straßenbahn klingelt, die Kirchenglocken läuten (beides ortsfest)
  'trambell',
  'bells',
  'beep',
  'liftoff',
  'crawler',
  // Trampolin: man hört andere federn – und perfekt getimt federn
  'boing',
  'boing-perfect',
  // Flipperhalle: Flipperarme, Pilzbumper, die rollende Kugel, ihre Warnglocke und Multiball (alles ortsfest oder überall)
  'flipper',
  'bumper',
  'ball',
  'ballwarn',
  'multiball',
  // Kippbrett: Ansage, Kippen und rollende Kugeln (alle ortsfest)
  'ratchet',
  'tilt',
  'marble',
  // Orgelwerk: fremde Karts hört man Tasten spielen und auf Pauken federn; Luftholen und Blasen der Pfeifen und der
  // Registerzug sind ortsfest
  'organkey',
  'timpani',
  'timpani-perfect',
  'inhale',
  'pipes',
  'drawstop',
  // Seifenwerk: man hört andere Karts in ihre Blase steigen und sie platzen; die Schaumberge quellen (ortsfest)
  'blase',
  'blase-platzt',
  'schaum',
  // Uhrturm: Ticken, Geläute, Einrasten des Zeigers, Glockenschlag, Schranke (alle ortsfest)
  'escapement',
  'chime',
  'hourchime',
  'handclunk',
  'hourbell',
  'gatebell',
  // Zirkuskuppel: Kanonenschuss und Trommelwirbel (ortsfest an der Kanone), der Tusch für den Volltreffer anderer
  'kanone',
  'trommel',
  'tusch',
]);

export class Sound {
  private readonly none: KartAudio[] = [];
  private lastCount: string | null = null;
  private rouletteAt = 0;
  private warnAt = 0;
  private wantMusic: MusicName | null = null;

  constructor(
    private readonly engine: AudioEngine | null,
    startMuted: boolean,
  ) {
    if (startMuted) engine?.setMuted(true);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) engine?.suspend();
      else engine?.resume();
    });
  }

  /** In einer Nutzergeste aufrufen – vorher darf der Browser keinen Ton abspielen. */
  unlock(): void {
    this.engine?.unlock();
  }

  music(id: MusicName | null): void {
    if (id === this.wantMusic) return;
    this.wantMusic = id;
    if (id) this.engine?.playMusic(id);
    else this.engine?.stopMusic(0.6);
    this.engine?.setFinalLap(false);
  }

  ui(kind: 'click' | 'back' | 'join' | 'ready'): void {
    this.engine?.sfx(kind === 'click' ? 'ui-click' : kind === 'back' ? 'ui-back' : kind);
  }

  /** Was die 3D-Szene meldet (Treffer, Schub, Landung …). */
  sceneEvent(e: SceneEvent): void {
    if (!this.engine) return;
    // Abgetaucht klingt die Welt dumpf – bis das eigene Kart wieder auftaucht.
    if (e.local && e.kind === 'dive') this.engine.setUnderwater?.(1);
    else if (e.local && (e.kind === 'surface' || e.kind === 'respawn' || e.kind === 'finish')) this.engine.setUnderwater?.(0);
    if (e.local) this.engine.sfx(e.kind, { pitch: e.pitch });
    else if (HEARD_FROM_OTHERS.has(e.kind)) this.engine.sfx(e.kind, { pan: e.pan, gain: e.gain * 0.55, pitch: e.pitch });
  }

  /** Was nur der Host weiß und per Nachricht kommt: Rundenwechsel. */
  fx(kind: FxKind): void {
    if (!this.engine) return;
    if (kind === 'lap') this.engine.sfx('lap');
    else if (kind === 'finallap') {
      this.engine.duck(0.6, 1.4);
      this.engine.sfx('final-lap');
      this.engine.setFinalLap(true);
    }
  }

  /** Pro Bild: die Rennzeit (Sekunden seit „Los“, null = kein Rennen) – ein Takt-Stück (Orgelwerk) läuft danach. */
  raceTime(seconds: number | null): void {
    this.engine?.syncMusic?.(seconds);
  }

  /** Ampel: bei jedem Wechsel der Anzeige ein Ton. */
  countdown(text: string | null): void {
    if (text === this.lastCount) return;
    this.lastCount = text;
    if (!text || !this.engine) return;
    this.engine.duck(0.5, 0.5);
    this.engine.sfx(text === 'Los!' ? 'go' : 'count');
  }

  /** Solange die Auslosung läuft, tickt es. */
  roulette(rolling: boolean, nowMs: number): void {
    if (!rolling || nowMs - this.rouletteAt < 85) return;
    this.rouletteAt = nowMs;
    this.engine?.sfx('roulette-tick');
  }

  /** Ein Brummkreisel sucht das eigene Kart: Warnton, je näher desto schneller. */
  warn(threat: number, nowMs: number): void {
    if (threat <= 0 || nowMs - this.warnAt < 620 - threat * 380) return;
    this.warnAt = nowMs;
    this.engine?.sfx('warn');
  }

  results(place: number, of: number): void {
    this.engine?.setFinalLap(false);
    this.engine?.sfx(place === 1 || (of >= 4 && place === 2) ? 'win' : 'lose');
  }

  /** Pro Bild: Motoren und Fahrgeräusche. */
  update(dt: number, karts: KartAudio[] | null): void {
    this.engine?.update(dt, karts ?? this.none);
  }

  volumes(): { music: number; sfx: number } {
    return this.engine?.getVolumes() ?? { music: 0.5, sfx: 0.8 };
  }

  setVolumes(music: number, sfx: number): void {
    this.engine?.setVolumes(music, sfx);
  }

  get muted(): boolean {
    return this.engine?.isMuted() ?? false;
  }

  setMuted(muted: boolean): void {
    this.engine?.setMuted(muted);
  }

  /** Für Tests: läuft der Ton, und wie viele Klangquellen wurden gestartet? */
  debug(): { started: number; ended: number; state: string; music: string | null } | null {
    const d = this.engine?.debug;
    return d ? { ...d, music: this.wantMusic } : null;
  }

  get available(): boolean {
    return this.engine !== null;
  }

  get running(): boolean {
    return this.engine?.running ?? false;
  }
}
