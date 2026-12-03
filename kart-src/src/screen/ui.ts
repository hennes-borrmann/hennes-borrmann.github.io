// Oberfläche des Bildschirms: Startseite, Lobby, Bedienelemente über der
// Rennen sowie Meldungen. Reine Anzeige – die Logik sitzt in app.ts.

import { BOT_NAMES } from '../game/ai';
import type { CupDraw, LobbyPlayer, PlayerLook, SnapshotThing } from '../net/protocol';
import { AUTO_CALC_TICKS, AUTO_TICKS, CHARACTERS, ITEM_NONE, MAX_PLAYERS, TICK_RATE } from '../game/sim';

/** Autopilot: so lange rechnet er (Sekunden) – der volle Balken der Rechenphase. */
const AUTO_CALC_SECONDS = AUTO_CALC_TICKS / TICK_RATE;
import { CODE_ALPHABET, ROOM_CODE_LENGTH, isValidCode, normalizeCode } from '../net/codes';
import { $, h, ms } from '../util/dom';
import { getTrack, type Track } from '../game/track';
import { OFFERED_TRACKS } from './offered';
import { lookKey, portraitUrl } from '../render/portraits';
import { SLOT_NAMES, titleText } from '../progress/cosmetics';
import type { Award, LevelInfo, PageInfo } from '../progress/progress';
import { ITEMS, ROLLING_ICON, itemSvg } from '../util/items';
import { Minimap, trackPath, type MapKart } from './minimap';
import { PLAYER_COLOR_NAMES, playerColor } from '../util/players';
import { qrSvg } from '../util/qr';
import { modDef } from '../game/mods';

export type ViewName = 'boot' | 'home' | 'lobby' | 'game';

/** Die drei Schritte der Lobby: Figur, Strecke (im Turnier: Lostopf), Start. */
export type LobbyStep = 1 | 2 | 3;

/** So lange läuft der Streifen der Auslosung, und so lange bleibt die ausgeloste Strecke danach stehen (ms). */
export const DRAW_SPIN_MS = 6500;
export const DRAW_HOLD_MS = 2400;
/** Diese Karte des Streifens steht beim Start unter der Markierung. */
const DRAW_START = 1;

/** Abstimmung der Spezialrunde, wie sie dieser Bildschirm zeigt. */
export interface VoteModel {
  id: number;
  raceNo: number;
  races: number;
  trackName: string;
  /** Modifikationen zur Wahl (game/mods.ts). */
  options: number[];
  /** Menschen in der Lobby mit ihrer Stimme (Index in options, −1 = noch keine). */
  voters: { slot: number; name: string; index: number }[];
  /** Eigene Stimme (−1 = keine). */
  mine: number;
  /** Restzeit (ms) beim Eintreffen dieses Stands und die volle Zeit. */
  leftMs: number;
  totalMs: number;
  /** Gewählte Karte (−1 = Abstimmung läuft). */
  pick: number;
  /** Ein Handy ist gekoppelt (dann steht im Hinweis, wie man damit wählt). */
  controller: boolean;
}

/** Eine Zeile des Turnierstands. */
export interface CupRow {
  rank: number;
  slot: number;
  name: string;
  bot: boolean;
  me: boolean;
  character: number;
  stars: number;
  /** Sterne aus dem letzten gewerteten Rennen. */
  gain: number;
}

/** Stand des Turniers für die Anzeige. */
export interface CupModel {
  races: number;
  done: number;
  over: boolean;
  /** Nach Rang geordnet. */
  rows: CupRow[];
}

export interface LobbyModel {
  code: string;
  inviteUrl: string;
  pairUrl: string;
  players: LobbyPlayer[];
  localSlot: number;
  isHost: boolean;
  canStart: boolean;
  /** Freie Plätze werden mit KI-Gegnern aufgefüllt. */
  bots: boolean;
  /** Stärke der KI: 0 leicht, 1 mittel, 2 schwer. */
  aiLevel: number;
  /** Gewählte Strecke. */
  track: number;
  /** Rundenzahl des Rennens. */
  laps: number;
  /** 0 = Einzelrennen, sonst die Zahl der Rennen eines Turniers. */
  cupRaces: number;
  /** Lostopf des Turniers: null = alle Strecken, sonst die eigene Auswahl. */
  pool: number[] | null;
  /** Laufendes oder gerade beendetes Turnier. */
  cup: CupModel | null;
  /** Eigene Figur. */
  character: number;
  quality: 'auto' | 'low' | 'medium' | 'high';
  waitingFor: string[];
  localReady: boolean;
  controllerConnected: boolean;
  /**
   * 'waiting': verbunden, aber dort wurde noch nicht „Tippen zum Starten“ gedrückt,
   * 'active': sendet Eingaben, 'silent': hat gesendet, jetzt kommt nichts mehr.
   */
  controllerState: 'waiting' | 'active' | 'silent';
  /** Handy und Bildschirm laufen mit unterschiedlichen Fassungen der Seite. */
  controllerMismatch: boolean;
  controllerRtt: number;
}

/** Spezialrunde im Rennen: Plakette oben in der Mitte. */
export interface ModHud {
  id: number;
  name: string;
  /** Hinweis (kurze Beschreibung oder Lage: Bombe, Platztausch). */
  note: string;
  tone: 'info' | 'warn' | 'bad';
}

export interface RaceHudModel {
  visible: boolean;
  /** Modifikation der Spezialrunde (fehlt/null = gewöhnliches Rennen). */
  mod?: ModHud | null;
  place: number;
  of: number;
  lap: number;
  laps: number;
  timeSec: number;
  /** Die Uhr bleibt stehen, sobald das eigene Kart im Ziel ist. */
  frozenTime: boolean;
  item: number;
  rolling: boolean;
  speedKmh: number;
  finished: boolean;
  /** Reise nach Jerusalem: ausgeschieden (statt „Ziel!“). */
  out?: boolean;
  /** Alle Fahrer in der aktuellen Reihenfolge. */
  order: { slot: number; name: string; me: boolean; done: boolean }[];
  /** Hinweis in der Bildmitte ("Letzte Runde!") oder null. */
  banner: string | null;
  bannerTone: 'info' | 'bad';
  /** Bildrate, falls sie angezeigt werden soll. */
  fps: number | null;
  /** 0..1: wie dicht der Rauch vor der Kamera ist. */
  smoke: number;
  /** Kleber: so viele Sekunden klebt noch Kleber auf dem Bildschirm (0 = keiner). */
  glue: number;
  /** Kleber: zählt die Treffer – ein neuer Treffer bringt neue Kleckse. */
  glueHits: number;
  /** Autopilot: so viele Sekunden lenkt er noch (0 = aus) – die ersten AUTO_CALC_TICKS davon berechnet er den Weg. */
  auto: number;
  /** Autopilot: so lange lief er beim Einschalten (Sekunden; länger als der normale = Super-Autopilot). */
  autoLen: number;
}

export interface SettingsModel {
  quality: 'auto' | 'low' | 'medium' | 'high';
  /** Ansicht im Rennen: von hinten oder aus dem Cockpit. */
  view: 'third' | 'first';
  music: number;
  sfx: number;
  muted: boolean;
  showFps: boolean;
}

export interface ResultRow {
  place: number;
  slot: number;
  name: string;
  bot: boolean;
  me: boolean;
  character: number;
  /** Fahrzeit in Sekunden, -1 = nicht im Ziel. */
  timeSec: number;
  /** Reise nach Jerusalem: ausgeschieden. */
  out?: boolean;
  /** Im Turnier: Sterne für dieses Rennen (fehlt, solange die Wertung noch nicht da ist). */
  gain?: number;
  /** Aussehen (Menschen; die KI hat keins). */
  look?: PlayerLook | null;
}

/** Kleber auf dem Bildschirm: Farben (Grundton mit Schatten, Rahmweiß obenauf, Glanz) und Tusche. */
const GLUE_BASE = '#f5dd99';
const GLUE_FILL = '#fff2c6';
const GLUE_GLINT = '#fffdf5';
const GLUE_INK = '#16131c';

/** Geschlossener, weicher Pfad durch Punkte (Catmull-Rom als kubische Bézierkurven). */
function smoothPath(pts: [number, number][]): string {
  const n = pts.length;
  const f = (v: number): string => v.toFixed(1);
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d + 'Z';
}

/**
 * Kleckse für einen Treffer (SVG, 1600 × 1000, füllt den Bildschirm): sieben bis acht Batzen rund um die Mitte – zusammen etwa
 * 40 % der Fläche, die Mitte bleibt größtenteils frei –, jeder mit Spritzern, Laufnasen, Glanz und Tuscherand.
 */
function glueSvg(seed: number): string {
  let r = (seed * 7919 + 13) % 2147483647 || 1;
  const rnd = (): number => {
    r = (r * 16807) % 2147483647;
    return r / 2147483647;
  };
  const count = 7 + Math.floor(rnd() * 2);
  const ink: string[] = [];
  const fill: string[] = [];
  const shine: string[] = [];
  const drips: string[] = [];
  const dripsLit: string[] = [];
  const turn = rnd() * Math.PI * 2;
  for (let i = 0; i < count; i++) {
    // Ringsum verteilt; ein Batzen ragt näher an die Mitte heran.
    const a = turn + (i / count) * Math.PI * 2 + (rnd() - 0.5) * 0.5;
    const near = i === 0;
    const dist = near ? 230 + rnd() * 50 : 350 + rnd() * 190;
    const cx = 800 + Math.cos(a) * dist * 1.35;
    const cy = 500 + Math.sin(a) * dist * 0.85;
    const R = near ? 95 + rnd() * 25 : 122 + rnd() * 78;
    const pts: [number, number][] = [];
    const N = 20;
    const p1 = rnd() * 6;
    const p2 = rnd() * 6;
    for (let k = 0; k < N; k++) {
      const t = (k / N) * Math.PI * 2;
      const rr = R * (1 + 0.14 * Math.sin(3 * t + p1) + 0.09 * Math.sin(5 * t + p2) + 0.05 * Math.sin(8 * t + p1 + p2));
      pts.push([cx + Math.cos(t) * rr, cy + Math.sin(t) * rr * 0.9]);
    }
    const blob = smoothPath(pts);
    const delay = (i * 0.035).toFixed(3);
    ink.push(`<path d="${blob}"/>`);
    fill.push(`<path d="${blob}"/>`);
    // Spritzer rundherum
    for (let k = 0; k < 3; k++) {
      const t = rnd() * Math.PI * 2;
      const d = R * (1.15 + rnd() * 0.35);
      const s = R * (0.07 + rnd() * 0.09);
      const c = `<circle cx="${(cx + Math.cos(t) * d).toFixed(1)}" cy="${(cy + Math.sin(t) * d).toFixed(1)}" r="${s.toFixed(1)}"/>`;
      ink.push(c);
      fill.push(c);
    }
    // Laufnasen: vom unteren Rand nach unten, sie wachsen langsam (CSS)
    const nd = 1 + Math.floor(rnd() * 3);
    for (let k = 0; k < nd; k++) {
      const x = cx + (rnd() - 0.5) * R * 1.1;
      const w = R * (0.13 + rnd() * 0.1);
      const len = R * (0.6 + rnd() * 0.9);
      const top = cy + R * 0.45;
      const shape = `<rect x="${(x - w / 2).toFixed(1)}" y="${top.toFixed(1)}" width="${w.toFixed(1)}" height="${len.toFixed(1)}" rx="${(w / 2).toFixed(1)}"/><circle cx="${x.toFixed(1)}" cy="${(top + len).toFixed(1)}" r="${(w * 0.72).toFixed(1)}"/>`;
      // Heller Streifen auf der Laufnase und ein Licht im Tropfen
      const lit = `<rect x="${(x - w * 0.32).toFixed(1)}" y="${top.toFixed(1)}" width="${(w * 0.3).toFixed(1)}" height="${(len * 0.9).toFixed(1)}" rx="${(w * 0.15).toFixed(1)}" fill="${GLUE_FILL}"/><circle cx="${(x - w * 0.22).toFixed(1)}" cy="${(top + len - w * 0.2).toFixed(1)}" r="${(w * 0.2).toFixed(1)}" fill="${GLUE_GLINT}"/>`;
      const dur = (3.2 + rnd() * 1.2).toFixed(2);
      drips.push(`<g class="gv-drip" style="animation-duration:${dur}s">${shape}</g>`);
      dripsLit.push(`<g class="gv-drip" style="animation-duration:${dur}s">${shape}${lit}</g>`);
    }
    // Obenauf heller (derselbe Umriss, kleiner und nach oben links versetzt – unten rechts bleibt ein Schattenrand), dazu
    // Glanzlichter: ein schräger Streifen und ein Punkt.
    const gx = cx - R * 0.34;
    const gy = cy - R * 0.4;
    shine.push(
      `<g class="gv-pop" style="animation-delay:${delay}s">` +
        `<path d="${blob}" fill="${GLUE_FILL}" transform="translate(${(cx - R * 0.07).toFixed(1)} ${(cy - R * 0.1).toFixed(1)}) scale(0.83) translate(${(-cx).toFixed(1)} ${(-cy).toFixed(1)})"/>` +
        `<ellipse cx="${gx.toFixed(1)}" cy="${gy.toFixed(1)}" rx="${(R * 0.26).toFixed(1)}" ry="${(R * 0.075).toFixed(1)}" fill="${GLUE_GLINT}" transform="rotate(-32 ${gx.toFixed(1)} ${gy.toFixed(1)})"/>` +
        `<circle cx="${(cx - R * 0.02).toFixed(1)}" cy="${(cy - R * 0.55).toFixed(1)}" r="${(R * 0.05).toFixed(1)}" fill="${GLUE_GLINT}"/>` +
        `<ellipse cx="${(cx + R * 0.3).toFixed(1)}" cy="${(cy + R * 0.18).toFixed(1)}" rx="${(R * 0.08).toFixed(1)}" ry="${(R * 0.04).toFixed(1)}" fill="${GLUE_GLINT}" opacity="0.8"/></g>`,
    );
  }
  // Zuerst alles in Tusche mit dickem Rand, darüber die Füllung: so umläuft die Linie die Kleckse als Ganzes.
  return (
    `<svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true">` +
    `<g class="gv-slide">` +
    `<g fill="${GLUE_INK}" stroke="${GLUE_INK}" stroke-width="16" stroke-linejoin="round">${drips.join('')}${ink.map((x) => `<g class="gv-pop">${x}</g>`).join('')}</g>` +
    `<g fill="${GLUE_BASE}">${dripsLit.join('')}${fill.map((x) => `<g class="gv-pop">${x}</g>`).join('')}</g>` +
    shine.join('') +
    `</g></svg>`
  );
}

/** Adresse des Vorschaubilds einer Strecke (liegt neben der Seite unter karten/). */
function trackImage(t: Track): string {
  return `karten/${t.def.id}.jpg`;
}

export function formatTime(sec: number): string {
  // Erst auf Zehntel runden, dann zerlegen – sonst wird aus 69,96 s „1:010.0“ und aus 59,96 s „0:60.0“.
  const tenths = Math.round(Math.max(0, sec) * 10);
  const m = Math.floor(tenths / 600);
  const rest = (tenths - m * 600) / 10;
  return `${m}:${rest < 10 ? '0' : ''}${rest.toFixed(1)}`;
}

export interface ModalAction {
  label: string;
  primary?: boolean;
  run: () => void;
}

export interface UiHandlers {
  create(name: string): void;
  join(code: string, name: string): void;
  ready(ready: boolean): void;
  start(): void;
  /** Host: dasselbe Rennen noch einmal. */
  again(): void;
  /** Host: Einzelrennen (0) oder Turnier über so viele Rennen. */
  setCupRaces(races: number): void;
  /** Host, Turnier: aus allen Strecken losen (false) oder aus der eigenen Auswahl (true). */
  setPoolMode(own: boolean): void;
  /** Host, eigener Lostopf: eine Strecke hinein- oder herausnehmen. */
  togglePool(track: number): void;
  /** Host, eigener Lostopf: alle Strecken hinein (true) oder alle heraus (false). */
  fillPool(all: boolean): void;
  /** Host, im Turnier: nächste Strecke auslosen und weiterfahren. */
  nextRace(): void;
  /** Host: das Turnier beenden. */
  endCup(): void;
  /** Die Auslosung: eine Karte zieht unter der Markierung durch / der Streifen steht. */
  drawTick(): void;
  drawStop(): void;
  /** Spezialrunde: Stimme für Karte index der Abstimmung id. */
  vote(id: number, index: number): void;
  setBots(bots: boolean): void;
  setAiLevel(level: number): void;
  setLaps(laps: number): void;
  setTrack(track: number): void;
  setCharacter(character: number): void;
  setQuality(q: 'auto' | 'low' | 'medium' | 'high'): void;
  setVolumes(music: number, sfx: number): void;
  setMuted(muted: boolean): void;
  setShowFps(show: boolean): void;
  /** Ansicht im Rennen wählen bzw. umschalten (Verfolger ↔ Cockpit). */
  setView(view: 'third' | 'first'): void;
  toggleView(): void;
  /** Aktueller Stand der Einstellungen (für den Dialog). */
  settings(): SettingsModel;
  /** Ein Knopf wurde gedrückt (für den Klick-Ton). */
  click(kind: 'click' | 'back'): void;
  leave(): void;
  backToLobby(): void;
  toggleCamera(): void;
  toggleDebug(): void;
  showPairing(): void;
  nameChanged(name: string): void;
  /** Erste Nutzeraktion – Gelegenheit, den Bildschirm wach zu halten. */
  gesture(): void;
}

export class ScreenUi {
  private readonly app = $('app');
  private readonly inName = $<HTMLInputElement>('in-name');
  private readonly inCode = $<HTMLInputElement>('in-code');
  private readonly homeMsg = $('home-msg');
  private readonly btnCreate = $<HTMLButtonElement>('btn-create');
  private readonly btnJoin = $<HTMLButtonElement>('btn-join');
  private readonly btnReady = $<HTMLButtonElement>('btn-ready');
  private readonly btnStart = $<HTMLButtonElement>('btn-start');
  private readonly btnLeave = $<HTMLButtonElement>('btn-leave');
  private readonly btnBack = $<HTMLButtonElement>('btn-back');
  private readonly banner = $('banner');
  private readonly modal = $('modal');
  private lastPlayersJson = '';
  private localReady = false;
  private readonly hudCache: Record<string, string> = {};
  private lastCountdown: string | null = null;
  private shownTime = 0;
  private lastSetupJson = '';
  private lastCharJson = '';
  /** Lobby: aktueller Schritt (1 Figur, 2 Strecke, 3 Start). */
  private step: LobbyStep = 1;
  /** Beim nächsten Stand der Lobby den passenden Schritt wählen: frisch hinein oder zurück aus dem Rennen. */
  private stepInit: 'enter' | 'race' | null = null;
  private lastLobby: LobbyModel | null = null;
  /** Zustand der Kopplung (auch für den offenen Kopplungsdialog). */
  private pairText = 'Kein Handy verbunden';
  private pairOk = false;
  /** Platz, für dessen Farbe die Figurenkarten gebaut sind. */
  private charSlot = -2;
  private tracksBuilt = false;
  private readonly portraits = new Map<string, string>();
  private portraitJobs: { key: string; character: number; slot: number; px: number; look: PlayerLook | null; full: boolean; targets: HTMLImageElement[] }[] = [];
  private portraitTimer = 0;
  private lastOrderJson = '';
  private lastCupJson = '';
  private lastResultsJson = '';
  /** Zuletzt gewählte Turnierlänge – gilt, wenn der Host von Einzelrennen auf Turnier schaltet. */
  private cupSize = 5;
  /** Turnier mit eigenem Lostopf: Ein Tipp auf eine Strecke legt sie in den Topf oder nimmt sie heraus. */
  private poolOwn = false;
  private drawRaf = 0;
  /** Abstimmung: gezeigte Nummer, Karte mit dem Fokus (Tastatur, Handy), Zeitbalken. */
  private voteShown = -1;
  private voteFocus = 0;
  private voteRaf = 0;
  private voteModel: VoteModel | null = null;
  private voteEndsAt = 0;
  private votePicked = false;
  private imagesWarm = false;
  private readonly minimap = new Minimap($<HTMLCanvasElement>('minimap'));
  private readonly on: UiHandlers;

  constructor(on: UiHandlers) {
    this.on = on;
    this.btnCreate.addEventListener('click', () => {
      on.gesture();
      on.create(this.name());
    });
    const join = (): void => {
      on.gesture();
      const code = normalizeCode(this.inCode.value);
      if (!isValidCode(code, ROOM_CODE_LENGTH)) {
        this.setHomeMessage(
          code.length !== ROOM_CODE_LENGTH
            ? `Der Raumcode hat ${ROOM_CODE_LENGTH} Zeichen.`
            : `Dieser Code enthält ein Zeichen, das in Raumcodes nicht vorkommt. Erlaubt sind: ${CODE_ALPHABET.split('').join(' ')}`,
          'bad',
        );
        this.inCode.focus();
        return;
      }
      on.join(code, this.name());
    };
    this.btnJoin.addEventListener('click', join);
    this.inCode.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') join();
    });
    this.inCode.addEventListener('input', () => {
      this.inCode.value = normalizeCode(this.inCode.value).slice(0, ROOM_CODE_LENGTH);
    });
    this.inName.addEventListener('change', () => on.nameChanged(this.name()));

    this.btnReady.addEventListener('click', () => {
      on.gesture();
      on.ready(!this.localReady);
    });
    this.btnStart.addEventListener('click', () => {
      on.gesture();
      on.start();
    });
    this.btnLeave.addEventListener('click', () => on.leave());
    $('btn-again').addEventListener('click', () => on.again());
    $('btn-lobby').addEventListener('click', () => on.backToLobby());
    $('btn-next').addEventListener('click', () => {
      on.click('click');
      on.nextRace();
    });
    $('btn-cup-end').addEventListener('click', () => {
      on.click('back');
      on.endCup();
    });
    for (const btn of document.querySelectorAll<HTMLButtonElement>('#mode button')) {
      btn.addEventListener('click', () => {
        on.click('click');
        on.setCupRaces(btn.dataset.mode === 'cup' ? this.cupSize : 0);
      });
    }
    for (const btn of document.querySelectorAll<HTMLButtonElement>('#cup-size button')) {
      btn.addEventListener('click', () => {
        on.click('click');
        this.cupSize = Number(btn.dataset.races);
        on.setCupRaces(this.cupSize);
      });
    }
    for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-poolmode]')) {
      btn.addEventListener('click', () => {
        on.click('click');
        const own = btn.dataset.poolmode === 'own';
        on.setPoolMode(own);
        // Eigene Auswahl aus der Lobby heraus: gleich zu den Strecken, dort wird gewählt.
        if (own && btn.closest('#pool-box')) this.goStep(2);
      });
    }
    $('pool-fill').addEventListener('click', () => {
      on.click('click');
      on.fillPool(true);
    });
    $('pool-empty').addEventListener('click', () => {
      on.click('back');
      on.fillPool(false);
    });
    const chkBots = $<HTMLInputElement>('chk-bots');
    chkBots.addEventListener('change', () => {
      on.click('click');
      on.setBots(chkBots.checked);
    });
    $('btn-debug-lobby').addEventListener('click', () => on.toggleDebug());
    $('btn-copy').addEventListener('click', () => void this.copyInvite());

    // Lobby: Schritte, Kopplung, Zahnrad
    for (const btn of document.querySelectorAll<HTMLButtonElement>('#lobby-steps button')) {
      btn.addEventListener('click', () => this.goStep(Number(btn.dataset.step) as LobbyStep));
    }
    // (Figur und Strecke führen mit „Zur Lobby“ zurück auf die Bühne.)
    $('btn-step-back').addEventListener('click', () => this.goStep(3));
    $('btn-step-next').addEventListener('click', () => this.goStep(3));
    $('sum-track').addEventListener('click', () => this.goStep(2));
    $('sum-char').addEventListener('click', () => this.goStep(1));
    const pair = (): void => {
      on.click('click');
      on.showPairing();
    };
    $('btn-pair-lobby').addEventListener('click', pair);
    $('btn-pair-hint').addEventListener('click', pair);
    $('btn-tools').addEventListener('click', () => {
      on.click('click');
      this.openTools();
    });
    $('btn-tools-close').addEventListener('click', () => this.closeTools());
    $('lobby-tools').addEventListener('click', (e) => {
      if ((e.target as HTMLElement).dataset.close === 'true') this.closeTools();
    });
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && !$('lobby-tools').hidden) this.closeTools();
    });
    // Abstimmung: Pfeile (oder A/D) wählen die Karte, Enter oder Leertaste stimmt ab, 1–5 direkt.
    window.addEventListener('keydown', (e) => {
      if (!this.voteVisible || e.repeat) return;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.voteNudge(-1);
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') this.voteNudge(1);
      else if (e.code === 'Enter' || e.code === 'Space') this.voteConfirm();
      else if (/^Digit[1-9]$/.test(e.code)) {
        const i = Number(e.code.slice(5)) - 1;
        if (this.voteModel && i < this.voteModel.options.length) {
          this.voteFocus = i;
          this.voteConfirm();
        }
      } else return;
      e.preventDefault();
    });

    // Menü im Rennen: jede Auswahl schließt es wieder.
    const menu = $('menu');
    const closeMenu = (): void => {
      menu.hidden = true;
    };
    const btnMenu = $<HTMLButtonElement>('btn-menu');
    btnMenu.addEventListener('click', () => {
      on.click('click');
      menu.hidden = !menu.hidden;
      // Den Fokus sofort abgeben – sonst würde die Leertaste (Item) den Knopf erneut auslösen.
      btnMenu.blur();
    });
    menu.addEventListener('click', (e) => {
      if (e.target === menu) closeMenu();
    });
    const menuAction = (id: string, run: () => void): void => {
      $(id).addEventListener('click', () => {
        on.click(id === 'btn-back' ? 'back' : 'click');
        closeMenu();
        (document.activeElement as HTMLElement | null)?.blur?.();
        run();
      });
    };
    menuAction('btn-menu-close', () => undefined);
    menuAction('btn-settings-game', () => this.showSettings());
    menuAction('btn-pair', () => on.showPairing());
    menuAction('btn-view', () => on.toggleView());
    menuAction('btn-camera', () => on.toggleCamera());
    menuAction('btn-debug', () => on.toggleDebug());
    menuAction('btn-back', () => on.backToLobby());
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && this.view === 'game') menu.hidden = !menu.hidden;
      // V: Ansicht umschalten (Verfolger ↔ Cockpit) – nicht, solange ein Eingabefeld den Fokus hat.
      if (e.code === 'KeyV' && this.view === 'game' && !(document.activeElement instanceof HTMLInputElement)) on.toggleView();
    });

    for (const btn of document.querySelectorAll<HTMLButtonElement>('#ai-level button')) {
      btn.addEventListener('click', () => {
        on.click('click');
        on.setAiLevel(Number(btn.dataset.level));
      });
    }
    for (const btn of document.querySelectorAll<HTMLButtonElement>('#lap-count button')) {
      btn.addEventListener('click', () => {
        on.click('click');
        on.setLaps(Number(btn.dataset.laps));
      });
    }
  }

  /** Wird aufgerufen, sobald die Startseite erscheint (dort steht die Spielzeit dieses Geräts). */
  onHome: (() => void) | null = null;
  /** Die Startseite wird verlassen (offene Leiste schließen). */
  onLeaveHome: (() => void) | null = null;

  show(view: ViewName): void {
    const prev = this.app.dataset.view;
    if (prev === 'home' && view !== 'home') this.onLeaveHome?.();
    this.app.dataset.view = view;
    if (view !== 'game') $('menu').hidden = true;
    if (view !== 'lobby') $('lobby-tools').hidden = true;
    if (view === 'home') {
      this.lastLobby = null;
      this.onHome?.();
    }
    // Neu in der Lobby: vorn anfangen; zurück aus dem Rennen: dort, wo es weitergeht.
    if (view === 'lobby' && prev !== 'lobby') {
      this.stepInit = prev === 'game' ? 'race' : 'enter';
      if (this.lastLobby) this.applyStepInit(this.lastLobby);
    }
    // Die Diagnose hängt in der Lobby fest im Layout (verdeckt nichts) und
    // schwebt nur über dem Rennen.
    const debug = $('debug');
    if (view === 'lobby') $('debug-slot').append(debug);
    else this.app.append(debug);
  }

  get view(): ViewName {
    return this.app.dataset.view as ViewName;
  }

  name(): string {
    return this.inName.value.trim();
  }

  setHome(name: string, code: string): void {
    this.inName.value = name;
    this.inCode.value = code;
  }

  /** Spielzeit auf diesem Gerät (Startseite; leer = ausblenden). */
  setPlayed(text: string): void {
    const el = $('home-played');
    el.hidden = text === '';
    el.replaceChildren('Auf diesem Gerät gespielt: ');
    const b = document.createElement('b');
    b.textContent = text;
    el.append(b);
  }

  setVersion(build: string): void {
    $('home-version').textContent = `Version ${build}`;
  }

  setHomeBusy(busy: boolean): void {
    this.btnCreate.disabled = busy;
    this.btnJoin.disabled = busy;
  }

  setHomeMessage(text: string, tone: 'info' | 'bad' = 'info'): void {
    this.homeMsg.textContent = text;
    this.homeMsg.dataset.tone = tone;
  }

  renderLobby(m: LobbyModel): void {
    $('lobby-code').textContent = m.code;
    $('hud-code').textContent = m.code;
    const link = $<HTMLInputElement>('lobby-link');
    if (link.value !== m.inviteUrl) link.value = m.inviteUrl;

    this.lastLobby = m;
    let text = 'Kein Handy verbunden';
    if (m.controllerConnected) {
      if (m.controllerState === 'active') text = `Handy verbunden · Ping ${ms(m.controllerRtt)}`;
      else if (m.controllerState === 'waiting') text = 'Handy verbunden – dort noch „Tippen zum Starten“';
      else text = 'Handy verbunden, sendet aber gerade nichts';
      if (m.controllerMismatch) text = 'Handy hat eine ältere Fassung der Seite – dort bitte neu laden';
    }
    const ok = m.controllerConnected && m.controllerState === 'active' && !m.controllerMismatch;
    this.pairText = text;
    this.pairOk = ok;
    // Punkt am Knopf „Handy koppeln“: grün = verbunden und aktiv, gelb = (noch) nicht.
    const dot = $('pair-dot');
    if (dot.dataset.on !== String(ok)) dot.dataset.on = String(ok);
    const pairBtn = $('btn-pair-lobby');
    if (pairBtn.title !== text) {
      pairBtn.title = text;
      pairBtn.setAttribute('aria-label', `Handy koppeln – ${text}`);
    }
    $('pair-hint').hidden = m.controllerConnected;
    // Ist der Kopplungsdialog offen, zeigt er den Stand mit.
    const status = document.getElementById('pair-status');
    if (status && status.textContent !== text) {
      status.textContent = text;
      status.dataset.on = String(ok);
    }

    // Liste nur neu aufbauen, wenn sich etwas Sichtbares geändert hat.
    const json = JSON.stringify([m.players, m.localSlot, m.bots, m.code]);
    if (json !== this.lastPlayersJson) {
      this.lastPlayersJson = json;
      this.renderPlayers(m);
    }

    this.localReady = m.localReady;
    this.btnReady.textContent = m.localReady ? 'Doch nicht bereit' : 'Ich bin bereit';
    this.btnReady.classList.toggle('btn-on', m.localReady);
    this.btnReady.classList.toggle('btn-primary', !m.localReady);
    this.btnStart.disabled = !m.canStart;
    const cupRunning = m.cup !== null && !m.cup.over;
    this.btnStart.textContent = cupRunning ? (m.cup!.done > 0 ? 'Nächstes Rennen auslosen' : 'Strecke auslosen') : m.cupRaces > 0 ? 'Turnier starten' : 'Rennen starten';
    this.btnLeave.textContent = m.isHost ? 'Lobby schließen' : 'Lobby verlassen';
    this.btnBack.textContent = m.isHost ? 'Zur Lobby' : 'Verlassen';

    const chkBots = $<HTMLInputElement>('chk-bots');
    chkBots.checked = m.bots;
    chkBots.disabled = !m.isHost;
    $('bots-note').textContent = m.isHost
      ? 'Stell das Rennen ein und starte, sobald alle bereit sind.'
      : 'Modus, Strecke, Runden und Gegner legt der Host fest.';
    const charJson = JSON.stringify([m.character, m.localSlot, m.players.map((p) => [p.slot, p.name, p.character])]);
    if (charJson !== this.lastCharJson) {
      this.lastCharJson = charJson;
      this.renderCharacters(m);
    }
    const setupJson = JSON.stringify([m.track, m.aiLevel, m.laps, m.bots, m.isHost, m.cupRaces, m.pool, cupRunning, m.cup !== null]);
    if (setupJson !== this.lastSetupJson) {
      this.lastSetupJson = setupJson;
      this.renderSetup(m);
    }
    const cupJson = JSON.stringify([m.cup, m.cupRaces, m.pool, m.isHost]);
    if (cupJson !== this.lastCupJson) {
      this.lastCupJson = cupJson;
      this.renderCup(m);
    }

    let hint = '';
    if (m.isHost) {
      if (m.cupRaces > 0 && !cupRunning && m.pool !== null && m.pool.length === 0) hint = 'Leg mindestens eine Strecke in den Lostopf.';
      else if (m.waitingFor.length > 0) hint = `Noch nicht bereit: ${m.waitingFor.join(', ')}`;
      else if (m.players.length === 1) hint = m.bots ? 'Du kannst gegen die KI starten oder auf Mitspieler warten.' : 'Du kannst allein starten oder auf Mitspieler warten.';
      else hint = 'Alle bereit.';
    } else {
      hint = m.localReady ? (m.cupRaces > 0 ? 'Der Host startet das Turnier.' : 'Der Host startet das Rennen.') : 'Melde dich bereit, wenn dein Controller verbunden ist.';
    }
    $('lobby-hint').textContent = hint;

    if (this.stepInit) this.applyStepInit(m);
    else this.syncStep();

    $('hud-note').textContent = m.controllerConnected
      ? ''
      : 'Kein Handy verbunden – den QR-Code gibt es im Menü unter „Controller koppeln“. Am Rechner: Pfeiltasten/WASD, Shift = Drift, Leertaste = Item.';
  }

  // --- Lobby: Schritte ------------------------------------------------------

  /** Wechselt in einen Schritt der Lobby (Schrittleiste, Weiter/Zurück, Zusammenfassung). */
  goStep(step: LobbyStep): void {
    const next = Math.max(1, Math.min(3, step)) as LobbyStep;
    if (next === this.step) return;
    this.on.click(next < this.step ? 'back' : 'click');
    this.step = next;
    this.syncStep();
    // Im Strecken-Raster die gewählte Strecke ins Bild holen.
    if (next === 2) {
      const on = document.querySelector<HTMLElement>('#track-list .track-card[data-on="true"]');
      const list = $('track-list');
      if (on && list.scrollHeight > list.clientHeight) list.scrollTop = Math.max(0, on.offsetTop - list.offsetTop - 8);
    }
    const stage = document.querySelector<HTMLElement>('.view-lobby');
    if (stage) stage.scrollTop = 0;
  }

  /** Erster Schritt nach dem Betreten der Lobby. */
  private applyStepInit(m: LobbyModel): void {
    const from = this.stepInit;
    this.stepInit = null;
    // Zurück aus dem Rennen: Der Host eines Einzelrennens sucht meist die nächste Strecke aus, alle anderen
    // (Mitspieler melden sich neu bereit, Turnier mit Stand) stehen gleich am Start.
    // Wie an der Konsole: Wer die Lobby betritt oder aus dem Rennen zurückkommt, steht auf der Bühne; Figur und Strecke
    // liegen in den Reitern daneben.
    void from;
    void m;
    this.step = 3;
    this.syncStep();
  }

  /** Schrittleiste und Knöpfe unten an den aktuellen Schritt anpassen. */
  private syncStep(): void {
    const view = document.querySelector<HTMLElement>('.view-lobby');
    if (!view) return;
    const step = String(this.step);
    if (view.dataset.step !== step) view.dataset.step = step;
    for (const btn of document.querySelectorAll<HTMLButtonElement>('#lobby-steps button')) {
      const n = Number(btn.dataset.step);
      if (n === this.step) btn.setAttribute('aria-current', 'step');
      else btn.removeAttribute('aria-current');
      btn.dataset.done = String(n < this.step);
    }
    const m = this.lastLobby;
    const isHost = m?.isHost ?? true;
    const last = this.step === 3;
    $('btn-step-back').hidden = true;
    const next = $('btn-step-next');
    next.hidden = last;
    next.textContent = 'Zur Lobby';
    this.btnReady.hidden = !last || isHost;
    this.btnStart.hidden = !last || !isHost;
    $('lobby-hint').hidden = !last;
  }

  /** Zahnrad: Grafik, Ton und Diagnose in einer Leiste am Rand. */
  openTools(): void {
    $('tools-settings').replaceChildren(this.settingsBody());
    $('lobby-tools').hidden = false;
    $('btn-tools-close').focus();
  }

  private closeTools(): void {
    if ($('lobby-tools').hidden) return;
    this.on.click('back');
    $('lobby-tools').hidden = true;
  }

  setBanner(text: string | null, tone: 'warn' | 'bad' = 'warn'): void {
    this.banner.hidden = !text;
    this.banner.textContent = text ?? '';
    this.banner.dataset.tone = tone;
  }

  showModal(title: string, body: (string | Node)[], actions: ModalAction[], variant = ''): void {
    $('modal-title').textContent = title;
    const card = this.modal.querySelector<HTMLElement>('.modal-card');
    if (card) card.dataset.variant = variant;
    $('modal-body').replaceChildren(...body.map((b) => (typeof b === 'string' ? h('p', { text: b }) : b)));
    const row = $('modal-actions');
    row.replaceChildren();
    for (const a of actions) {
      const btn = h('button', { class: a.primary ? 'btn btn-primary' : 'btn', type: 'button', text: a.label });
      btn.addEventListener('click', () => {
        this.hideModal();
        a.run();
      });
      row.append(btn);
    }
    this.modal.hidden = false;
  }

  hideModal(): void {
    this.modal.hidden = true;
  }

  /**
   * Meldung über dem Rennen, wenn der Browser die 3D-Grafik nicht (mehr) zeichnet: was gemessen wurde, und ein
   * Knopf zum Neuaufbau. null blendet sie aus. Das Element entsteht erst, wenn es gebraucht wird.
   */
  setGfxNote(lines: string[] | null, onRebuild?: () => void, onHide?: () => void, heading = 'Grafikproblem erkannt'): void {
    let box = document.getElementById('gfx-note');
    if (!lines) {
      if (box) box.hidden = true;
      return;
    }
    if (!box) {
      box = h('div', { id: 'gfx-note' });
      box.style.cssText =
        'position:fixed;left:50%;top:92px;transform:translateX(-50%);z-index:60;width:min(680px,86vw);padding:14px 18px 16px;' +
        'background:#1b1e25;color:#f4f1e8;border-top:5px solid #ffd23f;box-shadow:6px 6px 0 #000;font:14px/1.45 system-ui,sans-serif;';
      document.body.append(box);
    }
    const title = h('strong', { text: heading });
    title.style.cssText = 'display:block;font-size:17px;margin-bottom:6px;';
    const btn = h('button', { class: 'btn', type: 'button', text: 'Grafik neu aufbauen' });
    btn.style.cssText = 'margin-top:10px;';
    btn.addEventListener('click', () => onRebuild?.());
    const hide = h('button', { class: 'btn', type: 'button', text: 'Ausblenden' });
    hide.style.cssText = 'margin:10px 0 0 10px;';
    hide.addEventListener('click', () => onHide?.());
    // Ohne Rückruf (reine Auskunft, etwa „wird vorbereitet“) keine Knöpfe.
    box.replaceChildren(title, ...lines.map((l) => h('p', { text: l })), ...(onRebuild ? [btn, hide] : []));
    for (const el of Array.from(box.querySelectorAll('p'))) (el as HTMLElement).style.cssText = 'margin:4px 0;overflow-wrap:anywhere;';
    box.hidden = false;
  }

  // --- Rennen ---------------------------------------------------------------

  /** Schreibt nur ins Dokument, wenn sich der Text wirklich geändert hat (läuft jedes Bild). */
  private setText(id: string, text: string): void {
    if (this.hudCache[id] === text) return;
    this.hudCache[id] = text;
    $(id).textContent = text;
  }

  renderRaceHud(m: RaceHudModel): void {
    const hud = $('race-hud');
    if (hud.hidden === m.visible) hud.hidden = !m.visible;
    if (!m.visible) {
      // Nichts aus dem Rennen darf stehen bleiben: Rauchschleier, Hinweise, Zielbanner.
      if (this.hudCache.smoke !== '0') {
        this.hudCache.smoke = '0';
        $('smoke-veil').style.opacity = '0';
      }
      this.renderGlue(0, 0);
      this.renderModHud(null);
      for (const [key, id] of [
        ['banner', 'race-banner'],
        ['flag', 'finish-flag'],
        ['fps', 'fps'],
      ]) {
        if (this.hudCache[key]) {
          this.hudCache[key] = '';
          $(id).hidden = true;
        }
      }
      return;
    }
    this.renderModHud(m.mod ?? null);
    this.setText('rh-place', String(m.place));
    this.setText('rh-of', `von ${m.of}`);
    this.setText('rh-lap', `${m.lap}/${m.laps}`);
    if (!m.frozenTime) this.shownTime = m.timeSec;
    this.setText('rh-time', formatTime(this.shownTime));
    this.setText('rh-speed', String(m.speedKmh));
    // Autopilot: erst „Weg wird berechnet“ (Restzeit der Rechenphase, der Balken füllt sich), dann „Autopilot“ (Restzeit,
    // der Balken leert sich); in den letzten zwei Sekunden blinkt die Anzeige.
    const autoBox = $('rh-auto');
    if (m.auto > 0) {
      autoBox.hidden = false;
      const plan = Math.max(1, m.autoLen - AUTO_CALC_SECONDS);
      const sup = m.autoLen > AUTO_TICKS / TICK_RATE;
      const calc = m.auto - plan;
      const calcing = calc > 0;
      this.setText('rh-auto-label', calcing ? 'Weg wird berechnet' : sup ? 'Super-Autopilot' : 'Autopilot');
      const left = calcing ? calc : m.auto;
      this.setText('rh-auto-time', left.toFixed(1).replace('.', ','));
      $('rh-auto-fill').style.transform = `scaleX(${calcing ? 1 - Math.min(1, calc / AUTO_CALC_SECONDS) : Math.min(1, m.auto / plan)})`;
      autoBox.dataset.phase = calcing ? 'calc' : 'plan';
      autoBox.dataset.super = String(sup);
      autoBox.dataset.ending = String(!calcing && m.auto < 2);
    } else autoBox.hidden = true;
    if (this.hudCache.placeAttr !== String(m.place)) {
      this.hudCache.placeAttr = String(m.place);
      $('rh-place-box').dataset.place = String(m.place);
    }

    const orderJson = JSON.stringify(m.order);
    if (orderJson !== this.lastOrderJson) {
      this.lastOrderJson = orderJson;
      const list = $('rh-order');
      list.replaceChildren();
      m.order.forEach((o, i) => {
        const who = h('span', { class: 'who', text: o.name });
        who.style.setProperty('--c', playerColor(o.slot));
        const li = h('li', {}, h('span', { class: 'n', text: String(i + 1) }), who);
        li.dataset.me = String(o.me);
        li.dataset.done = String(o.done);
        list.append(li);
      });
    }

    const banner = m.banner ?? '';
    if (this.hudCache.banner !== banner) {
      this.hudCache.banner = banner;
      const el = $('race-banner');
      el.hidden = !banner;
      el.textContent = banner;
      el.dataset.tone = m.bannerTone;
    }
    const fps = m.fps === null ? '' : `${Math.round(m.fps)} Bilder/s`;
    if (this.hudCache.fps !== fps) {
      this.hudCache.fps = fps;
      const el = $('fps');
      el.hidden = !fps;
      el.textContent = fps;
    }
    const smoke = m.smoke < 0.02 ? '0' : m.smoke.toFixed(2);
    if (this.hudCache.smoke !== smoke) {
      this.hudCache.smoke = smoke;
      $('smoke-veil').style.opacity = smoke;
    }
    this.renderGlue(m.glue, m.glueHits);

    const state = m.rolling ? 'rolling' : m.item === ITEM_NONE ? 'none' : `item${m.item}`;
    if (this.hudCache.item !== state) {
      this.hudCache.item = state;
      const box = $('rh-item');
      box.dataset.state = m.rolling ? 'rolling' : m.item === ITEM_NONE ? 'none' : 'ready';
      const info = ITEMS[m.item];
      $('rh-item-icon').innerHTML = m.rolling ? itemSvg(ROLLING_ICON) : info ? itemSvg(info.icon) : '';
      $('rh-item-name').textContent = m.rolling ? '' : info ? info.name : '';
      $('rh-item-hint').textContent = m.rolling ? '' : info ? info.hint : '';
    }

    const flag = $('finish-flag');
    const text = m.finished ? (m.out ? `Raus! Platz ${m.place}` : `Ziel! Platz ${m.place}`) : '';
    if (m.finished) $('menu').hidden = true;
    if (this.hudCache.flag !== text) {
      this.hudCache.flag = text;
      flag.textContent = text;
      flag.hidden = !text;
    }
  }

  /**
   * Kleber auf dem Bildschirm: Bei jedem Treffer landen neue Kleckse (Lage aus der Trefferzahl – kein Zufall pro Bild), sie
   * ploppen auf, ihre Laufnasen tropfen langsam nach unten, in der letzten Sekunde verblassen sie.
   */
  private renderGlue(left: number, hits: number): void {
    const veil = $('glue-veil');
    const on = left > 0.02;
    if (!on) {
      if (!veil.hidden) {
        veil.hidden = true;
        veil.replaceChildren();
        this.hudCache.glueHits = '';
      }
      return;
    }
    const key = String(hits);
    if (this.hudCache.glueHits !== key || veil.hidden) {
      this.hudCache.glueHits = key;
      veil.innerHTML = glueSvg(hits);
      veil.hidden = false;
    }
    const op = Math.min(1, left / 0.9).toFixed(2);
    if (this.hudCache.glueOp !== op) {
      this.hudCache.glueOp = op;
      veil.style.opacity = op;
    }
  }

  /** Der Hinweis zur Tastatur stört beim Fahren – nur vor dem Start zeigen. */
  setHudNoteVisible(visible: boolean): void {
    const note = $('hud-note');
    if (note.hidden === visible) note.hidden = !visible;
  }

  /** Name der Strecke zur Kamerafahrt vor dem Start; null blendet ihn aus. */
  /** @param twist Ein Satz zur Eigenheit der Strecke (Verkehr, Lava …) – leer, wenn sie keine hat. */
  /** Spezialrunde: Plakette mit Bild, Name und Hinweis (null = ausblenden). */
  private renderModHud(m: ModHud | null): void {
    const key = m ? `${m.id}|${m.name}|${m.note}|${m.tone}` : '';
    if (this.hudCache.mod === key) return;
    this.hudCache.mod = key;
    const el = $('rh-mod');
    el.hidden = m === null;
    if (!m) return;
    if (el.dataset.mod !== String(m.id)) {
      el.dataset.mod = String(m.id);
      $('rh-mod-icon').innerHTML = `<svg viewBox="0 0 64 64" aria-hidden="true">${modDef(m.id).icon}</svg>`;
    }
    $('rh-mod-name').textContent = m.name;
    $('rh-mod-note').textContent = m.note;
    el.dataset.tone = m.tone;
  }

  setRaceTitle(name: string | null, sub = '', twist = '', special = false): void {
    const key = name === null ? '' : `${name}|${special}`;
    if (this.hudCache.title === key) return;
    this.hudCache.title = key;
    const el = $('race-title');
    el.hidden = name === null;
    el.classList.toggle('is-special', special);
    if (name === null) return;
    $('race-title-name').textContent = name;
    $('race-title-sub').textContent = sub;
    const line = $('race-title-twist');
    line.textContent = twist;
    line.hidden = twist === '';
  }

  /** Minikarte neu zeichnen (läuft nicht jedes Bild – die App drosselt). */
  drawMinimap(track: Track, karts: MapKart[], localSlot: number, things: SnapshotThing[] = [], roller: { x: number; z: number; fx: number; fz: number } | null = null): void {
    this.minimap.setTrack(track);
    this.minimap.draw(karts, localSlot, things, roller);
  }

  setCameraLabel(top: boolean): void {
    $('btn-camera').textContent = top ? 'Kamera: Verfolger' : 'Kamera: Übersicht';
  }

  /** Der Menüknopf nennt die andere Ansicht – die, zu der er umschaltet. */
  setViewLabel(first: boolean): void {
    $('btn-view').textContent = first ? 'Ansicht: Verfolger' : 'Ansicht: Cockpit';
  }

  setCountdown(text: string | null): void {
    if (text === this.lastCountdown) return;
    this.lastCountdown = text;
    const el = $('countdown');
    el.hidden = text === null;
    if (text === null) return;
    el.textContent = text;
    el.dataset.go = String(text === 'Los!');
    // Animation neu starten
    el.classList.remove('pop');
    void el.offsetWidth;
    el.classList.add('pop');
  }

  /**
   * Zieleinlauf; im Turnier darunter der Gesamtstand. Darf mehrfach gerufen werden (die Wertung
   * des Turniers trifft bei Mitspielern etwas später ein als das Rennende) – neu aufgebaut wird
   * nur, wenn sich etwas geändert hat.
   */
  showResults(rows: ResultRow[], isHost: boolean, trackName = '', cup: CupModel | null = null): void {
    const json = JSON.stringify([rows, isHost, trackName, cup]);
    if (json === this.lastResultsJson && !$('results').hidden) return;
    this.lastResultsJson = json;
    $('results-track').textContent = cup ? `Turnier · Rennen ${Math.max(1, cup.done)} von ${cup.races} · ${trackName}` : trackName;
    $('menu').hidden = true;
    const list = $('results-list');
    list.dataset.cup = String(cup !== null);
    list.replaceChildren();
    for (const r of rows) {
      const face = this.face(r.character, r.slot, 'result-face', false, 192, r.look ?? null);
      list.append(
        h(
          'li',
          { class: `result${r.me ? ' result-me' : ''}` },
          h('span', { class: 'result-place', text: `${r.place}.` }),
          face,
          h('span', { class: 'result-name' }, r.name, r.bot ? h('span', { class: 'tag', text: 'KI' }) : null, r.me ? h('span', { class: 'you', text: 'du' }) : null),
          h('span', { class: 'result-time', text: r.out ? 'ausgeschieden' : r.timeSec >= 0 ? formatTime(r.timeSec) : 'nicht im Ziel' }),
          cup ? h('span', { class: 'result-gain', text: r.gain === undefined ? '' : `+${r.gain} ★` }) : null,
        ),
      );
    }
    const box = $('results-cup');
    box.hidden = cup === null;
    if (cup) {
      const leaders = cup.rows.filter((r) => r.rank === 1).map((r) => r.name);
      box.dataset.over = String(cup.over);
      $('results-cup-title').textContent = cup.over ? `Turniersieg: ${leaders.join(' & ')}` : 'Gesamtstand';
      $('results-cup-progress').textContent = cup.over ? `Endstand nach ${cup.races} Rennen` : `noch ${cup.races - cup.done} Rennen`;
      $('results-cup-list').replaceChildren(...cup.rows.map((r) => this.cupLine(r, 'result-face', false)));
    }
    const next = cup !== null && !cup.over;
    $('btn-again').hidden = !isHost || cup !== null;
    $('btn-next').hidden = !isHost || !next;
    const lobby = $('btn-lobby');
    lobby.hidden = !isHost;
    lobby.classList.toggle('btn-primary', cup !== null && cup.over);
    $('results-note').textContent = isHost ? '' : 'Der Host entscheidet, wie es weitergeht.';
    $('results').hidden = false;
  }

  /** Eine Zeile des Turnierstands: Rang, Gesicht, Name, Sterne. */
  private cupLine(r: CupRow, faceClass: string, render: boolean): HTMLElement {
    const li = h(
      'li',
      { class: `cup-line${r.me ? ' cup-line-me' : ''}` },
      h('span', { class: 'cup-rank', text: `${r.rank}.` }),
      this.face(r.character, r.slot, faceClass, render),
      h('span', { class: 'cup-name' }, h('span', { class: 'cup-n', text: r.name }), r.bot ? h('span', { class: 'tag', text: 'KI' }) : null, r.me ? h('span', { class: 'you', text: 'du' }) : null),
      h('span', { class: 'cup-gain', text: r.gain > 0 ? `+${r.gain}` : '' }),
      h('span', { class: 'cup-stars' }, h('span', { class: 'cup-star', text: '★' }), String(r.stars)),
    );
    li.dataset.rank = String(r.rank);
    return li;
  }

  // --- Turnier: Auslosung -----------------------------------------------------------------

  get drawVisible(): boolean {
    return !$('draw').hidden;
  }

  /**
   * Zeigt die Auslosung: Der Streifen der Streckenkarten zieht von rechts nach links unter der
   * Markierung durch, wird langsamer und bleibt auf der ausgelosten Karte stehen.
   */
  showDraw(draw: CupDraw, raceNo: number, races: number): void {
    this.hideDraw();
    const root = $('draw');
    const strip = $('draw-strip');
    $('draw-eyebrow').textContent = draw.special ? `Spezialrunde · Rennen ${raceNo} von ${races}` : `Turnier · Rennen ${raceNo} von ${races}`;
    const title = $('draw-title');
    title.textContent = 'Wohin geht’s?';
    $('draw-twist').textContent = '';
    root.dataset.state = 'spinning';
    // Spezialrunde: alle Karten mit goldenem, leuchtendem Rand (nur hier in der Auslosung).
    root.dataset.special = String(!!draw.special);
    strip.replaceChildren(...draw.strip.map((t) => this.drawCard(t)));
    strip.style.transform = '';
    root.hidden = false;
    const cards = strip.children;
    const started = performance.now();
    let lastIndex = -1;
    let lastTick = 0;
    const frame = (now: number): void => {
      const first = cards[0] as HTMLElement | undefined;
      const second = cards[1] as HTMLElement | undefined;
      if (!first) return;
      // Maße je Bild neu lesen: dreht jemand das iPad mitten in der Auslosung, stimmt die Lage trotzdem.
      const w = first.offsetWidth;
      const pitch = second ? second.offsetLeft - first.offsetLeft : w;
      const k = Math.min(1, (now - started) / DRAW_SPIN_MS);
      // Schnell los, lange ausrollen
      const eased = 1 - Math.pow(1 - k, 3);
      // Der Streifen beginnt in der Bildmitte (CSS); die Mitte der Karte i liegt bei i·pitch + w/2.
      const from = DRAW_START * pitch + w / 2;
      const to = draw.stop * pitch + w / 2 + draw.nudge * w;
      const x = from + (to - from) * eased;
      strip.style.transform = `translate3d(${(-x).toFixed(1)}px,0,0)`;
      const index = Math.floor(x / pitch);
      if (index !== lastIndex) {
        lastIndex = index;
        if (k < 1 && now - lastTick > 60) {
          lastTick = now;
          this.on.drawTick();
        }
      }
      if (k < 1) {
        this.drawRaf = requestAnimationFrame(frame);
        return;
      }
      this.drawRaf = 0;
      const picked = getTrack(draw.strip[draw.stop]);
      (cards[draw.stop] as HTMLElement | undefined)?.classList.add('is-picked');
      root.dataset.state = 'stopped';
      title.textContent = picked.def.name;
      $('draw-twist').textContent = draw.special ? 'Spezialrunde! Gleich stimmt ihr ab, was diesmal gilt.' : (picked.def.twist ?? picked.def.blurb);
      this.on.drawStop();
    };
    this.drawRaf = requestAnimationFrame(frame);
  }

  hideDraw(): void {
    if (this.drawRaf !== 0) cancelAnimationFrame(this.drawRaf);
    this.drawRaf = 0;
    const root = $('draw');
    if (root.hidden) return;
    root.hidden = true;
    $('draw-strip').replaceChildren();
  }

  // --- Spezialrunde: Abstimmung -----------------------------------------------------------

  get voteVisible(): boolean {
    return !$('vote').hidden;
  }

  /** Zeigt bzw. aktualisiert die Abstimmung (jeder neue Stand der Lobby). */
  showVote(m: VoteModel): void {
    const root = $('vote');
    const cards = $('vote-cards');
    this.voteModel = m;
    if (m.id !== this.voteShown) {
      this.hideDraw();
      this.voteShown = m.id;
      this.votePicked = false;
      this.voteFocus = Math.floor(m.options.length / 2);
      root.dataset.state = 'open';
      $('vote-eyebrow').textContent = `Spezialrunde · Rennen ${m.raceNo} von ${m.races} · ${m.trackName}`;
      $('vote-title').textContent = 'Was gilt diese Runde?';
      cards.replaceChildren(
        ...m.options.map((id, i) => {
          const d = modDef(id);
          const btn = h(
            'button',
            { class: 'vote-card', type: 'button', role: 'radio', 'aria-checked': 'false', 'data-index': i, style: `--i:${i}` },
            h('span', { class: 'vote-frame' }),
            h(
              'span',
              { class: 'vote-face' },
              h('span', { class: 'vote-key', text: String(i + 1) }),
              h('span', { class: 'vote-icon' }),
              h('strong', { class: 'vote-name', text: d.name }),
              h('span', { class: 'vote-text', text: d.text }),
              h('span', { class: 'vote-chips' }),
            ),
          );
          const icon = btn.querySelector('.vote-icon')!;
          icon.innerHTML = `<svg viewBox="0 0 64 64" aria-hidden="true">${d.icon}</svg>`;
          btn.addEventListener('click', () => {
            this.voteFocus = i;
            this.voteConfirm();
          });
          return btn;
        }),
      );
      root.hidden = false;
      if (this.voteRaf === 0) this.voteRaf = requestAnimationFrame(this.voteFrame);
    }
    this.voteEndsAt = performance.now() + m.leftMs;
    // Wer hat wofür gestimmt: farbige Plaketten mit dem Anfangsbuchstaben.
    const list = cards.children;
    for (let i = 0; i < list.length; i++) {
      const card = list[i] as HTMLElement;
      const chips = card.querySelector('.vote-chips')!;
      const who = m.voters.filter((v) => v.index === i);
      const key = who.map((v) => v.slot).join(',');
      if (chips.getAttribute('data-who') !== key) {
        chips.setAttribute('data-who', key);
        chips.replaceChildren(
          ...who.map((v) => h('i', { class: 'vote-chip', style: `--c:${playerColor(v.slot)}`, title: v.name, text: (v.name.trim()[0] ?? '?').toUpperCase() })),
        );
      }
      card.setAttribute('aria-checked', String(m.mine === i));
      card.classList.toggle('is-mine', m.mine === i);
      card.classList.toggle('is-focus', this.voteFocus === i && m.pick < 0);
      card.classList.toggle('is-picked', m.pick === i);
      (card as HTMLButtonElement).disabled = m.pick >= 0;
    }
    const waiting = m.voters.filter((v) => v.index < 0).length;
    $('vote-hint').textContent =
      m.pick >= 0
        ? modDef(m.options[m.pick]).text
        : `${m.controller ? 'Handy neigen und Gas geben' : 'Tippen, Pfeiltasten oder 1–5'} · ${waiting === 0 ? 'alle haben gewählt' : waiting === 1 ? 'eine Stimme fehlt noch' : `${waiting} Stimmen fehlen noch`}`;
    if (m.pick >= 0 && !this.votePicked) {
      this.votePicked = true;
      root.dataset.state = 'picked';
      $('vote-title').textContent = modDef(m.options[m.pick]).name;
      this.on.drawStop();
    }
  }

  hideVote(): void {
    if (this.voteRaf !== 0) cancelAnimationFrame(this.voteRaf);
    this.voteRaf = 0;
    this.voteShown = -1;
    this.voteModel = null;
    const root = $('vote');
    if (root.hidden) return;
    root.hidden = true;
    $('vote-cards').replaceChildren();
  }

  /** Fokus eine Karte weiter (Tastatur, Handy). */
  voteNudge(dir: number): void {
    const m = this.voteModel;
    if (!m || m.pick >= 0) return;
    this.voteFocus = (this.voteFocus + dir + m.options.length) % m.options.length;
    this.on.click('click');
    this.showVote(m);
  }

  /** Für die Karte mit dem Fokus stimmen. */
  voteConfirm(): void {
    const m = this.voteModel;
    if (!m || m.pick >= 0) return;
    this.on.click('click');
    this.on.vote(m.id, this.voteFocus);
    // Sofort zeigen (der Host bestätigt mit dem nächsten Stand).
    m.mine = this.voteFocus;
    const localSlot = this.lastLobby?.localSlot ?? -1;
    const me = m.voters.find((v) => v.slot === localSlot);
    if (me) me.index = this.voteFocus;
    this.showVote(m);
  }

  private readonly voteFrame = (now: number): void => {
    const m = this.voteModel;
    if (!m) {
      this.voteRaf = 0;
      return;
    }
    const left = Math.max(0, this.voteEndsAt - now);
    const k = m.pick >= 0 ? 0 : Math.min(1, left / Math.max(1, m.totalMs));
    const fill = $('vote-fill');
    fill.style.transform = `scaleX(${k.toFixed(4)})`;
    fill.dataset.low = String(left < 4000 && m.pick < 0);
    this.voteRaf = requestAnimationFrame(this.voteFrame);
  };

  /** Eine Karte des Streifens: Bild der Strecke, darunter ihr Name. Fehlt das Bild, bleibt der Streckenverlauf. */
  private drawCard(track: number): HTMLElement {
    const t = getTrack(track);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 120 74');
    svg.setAttribute('class', 'draw-map');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', trackPath(t, 120, 74, 10));
    svg.append(path);
    const img = h('img', { class: 'draw-img', alt: '', src: trackImage(t), decoding: 'async', draggable: 'false' });
    img.addEventListener('error', () => img.remove());
    return h(
      'div',
      { class: 'draw-card' },
      h(
        'div',
        { class: 'draw-face' },
        svg,
        img,
        h('div', { class: 'draw-label' }, h('strong', { text: t.def.name }), h('span', { text: `${Math.round(t.length / 10) * 10} m · ${'●'.repeat(t.def.grade)}${'○'.repeat(3 - t.def.grade)}` })),
      ),
    );
  }

  /** Lädt die Streckenbilder vor, damit der Streifen nicht mit leeren Karten losläuft. */
  private warmTrackImages(): void {
    if (this.imagesWarm) return;
    this.imagesWarm = true;
    for (let i = 0; i < OFFERED_TRACKS; i++) new Image().src = trackImage(getTrack(i));
  }

  /** Lobby: Stand des Turniers und die Wahl zwischen Einzelrennen und Turnier. */
  private renderCup(m: LobbyModel): void {
    const running = m.cup !== null && !m.cup.over;
    const isCup = m.cupRaces > 0;
    if (isCup) {
      this.cupSize = m.cupRaces;
      this.warmTrackImages();
    }
    for (const btn of document.querySelectorAll<HTMLButtonElement>('#mode button')) {
      btn.setAttribute('aria-pressed', String((btn.dataset.mode === 'cup') === isCup));
      btn.disabled = !m.isHost || running;
    }
    $('cup-size-box').hidden = !isCup;
    $('pool-box').hidden = !isCup;
    for (const btn of document.querySelectorAll<HTMLButtonElement>('#pool-box [data-poolmode]')) {
      btn.setAttribute('aria-pressed', String((btn.dataset.poolmode === 'own') === (m.pool !== null)));
      btn.disabled = !m.isHost || running;
    }
    for (const btn of document.querySelectorAll<HTMLButtonElement>('#cup-size button')) {
      btn.setAttribute('aria-pressed', String(Number(btn.dataset.races) === m.cupRaces));
      btn.disabled = !m.isHost || running;
    }
    $('mode-note').textContent = !isCup
      ? ''
      : running
        ? ''
        : `${m.cupRaces} Rennen auf ausgelosten Strecken${m.pool !== null ? ` (nur aus ${m.pool.length === 1 ? 'einer ausgewählten Strecke' : `${m.pool.length} ausgewählten Strecken`})` : ''}. Je Rennen gibt es einen Stern für jeden, den du hinter dir lässt – wer am Ende die meisten hat, gewinnt.`;
    const panel = $('cup-panel');
    panel.hidden = m.cup === null;
    if (m.cup) {
      const c = m.cup;
      const leaders = c.rows.filter((r) => r.rank === 1).map((r) => r.name);
      $('cup-title').textContent = c.over ? `Turniersieg: ${leaders.join(' & ')}` : 'Turnier läuft';
      $('cup-progress').textContent = c.over ? `Endstand nach ${c.races} Rennen` : c.done === 0 ? `${c.races} Rennen` : `${c.done} von ${c.races} Rennen gefahren`;
      $('cup-table').replaceChildren(...c.rows.map((r) => this.cupLine(r, 'player-face', true)));
      const end = $('btn-cup-end');
      end.hidden = !m.isHost;
      end.textContent = c.over ? 'Stand ausblenden' : 'Turnier beenden';
    }
  }

  /**
   * Zieleinlauf: was dieses Rennen an Erfahrung gebracht hat, die Balken von Fahrerstufe und Heft und was neu
   * freigeschaltet ist (null = ausblenden).
   */
  showXp(a: Award | null, level: LevelInfo | null = null, page: PageInfo | null = null, pages = 30): void {
    const box = $('results-xp');
    if (!a || !level || !page) {
      box.hidden = true;
      box.replaceChildren();
      return;
    }
    const bar = (label: string, value: string, k: number, up: boolean): HTMLElement => {
      const fill = h('b');
      fill.style.transform = 'scaleX(0)';
      requestAnimationFrame(() => requestAnimationFrame(() => (fill.style.transform = `scaleX(${Math.max(0.02, Math.min(1, k)).toFixed(3)})`)));
      return h('div', { class: `xp-bar${up ? ' is-up' : ''}` }, h('span', { class: 'xp-bar-label' }, h('strong', { text: label }), h('em', { text: value })), h('i', {}, fill));
    };
    const levelUp = a.levelAfter > a.levelBefore;
    const pageUp = a.pageAfter > a.pageBefore;
    box.replaceChildren(
      h('div', { class: 'xp-head' }, h('strong', { class: 'xp-total', text: `+${a.gained} XP` }), h('span', { class: 'xp-lines', text: a.lines.map((l) => `${l.label} +${l.xp}`).join(' · ') })),
      h(
        'div',
        { class: 'xp-bars' },
        bar(levelUp ? `Stufe ${level.level}!` : `Stufe ${level.level}`, `${level.into} / ${level.need}`, level.into / level.need, levelUp),
        bar(page.done ? 'Heft komplett' : pageUp ? `Heft: Seite ${page.page}!` : `Heft: Seite ${page.page} von ${pages}`, page.done ? '' : `${page.into} / ${page.need}`, page.done ? 1 : page.into / page.need, pageUp),
      ),
    );
    if (a.unlocked.length > 0) {
      box.append(h('p', { class: 'xp-new' }, h('span', { text: 'Neu in der Garage:' }), ...a.unlocked.map((c) => h('b', { text: `${c.name} (${SLOT_NAMES[c.kind]})` }))));
    }
    box.hidden = false;
  }

  hideResults(): void {
    this.lastResultsJson = '';
    $('results').hidden = true;
    $('results-rate').hidden = true;
  }

  /**
   * Streckenbewertung in der Ergebniskarte: einmal je Rennen, ein Tipp genügt – danach „Danke!“, die Leiste bleibt blass
   * stehen und hält nichts auf. picked bekommt −1, 0 oder 1.
   */
  askRating(trackName: string, picked: (rating: -1 | 0 | 1) => void): void {
    const box = $('results-rate');
    const q = $('rate-q');
    q.textContent = `Wie fandest du ${trackName}?`;
    box.dataset.done = 'false';
    box.hidden = false;
    const buttons = [...box.querySelectorAll<HTMLButtonElement>('.rate-btn')];
    for (const b of buttons) {
      b.disabled = false;
      b.dataset.picked = 'false';
      b.onclick = () => {
        for (const o of buttons) {
          o.disabled = true;
          o.onclick = null;
        }
        b.dataset.picked = 'true';
        box.dataset.done = 'true';
        q.textContent = 'Danke – notiert!';
        const r = Number(b.dataset.rate);
        picked(r < 0 ? -1 : r > 0 ? 1 : 0);
      };
    }
  }

  /** Handy koppeln (Lobby und Menü im Rennen): QR-Code, Stand der Verbindung, drei Schritte, Adresse. */
  showPairingModal(pairUrl: string, connected: boolean): void {
    const qr = h('div', { class: 'qr qr-large' });
    qr.append(qrSvg(pairUrl));
    const status = h('p', { id: 'pair-status', class: 'pair-status', text: this.pairText });
    status.dataset.on = String(this.pairOk);
    const steps = h(
      'ol',
      { class: 'steps' },
      h('li', { text: 'QR-Code mit der Handy-Kamera scannen.' }),
      h('li', { text: 'Auf dem Handy „Tippen zum Starten“ und Bewegungssensor erlauben.' }),
      h('li', { text: 'Handy quer halten und kalibrieren.' }),
    );
    const body = h(
      'div',
      { class: 'pairing' },
      qr,
      h(
        'div',
        { class: 'pairing-text' },
        status,
        steps,
        connected ? h('p', { class: 'pairing-note', text: 'Scannt ein anderes Handy den Code, übernimmt es die Steuerung.' }) : null,
        h('p', { class: 'pairing-url', text: pairUrl.replace(/^https?:\/\//, '') }),
      ),
    );
    this.showModal('Handy koppeln', [body], [{ label: 'Fertig', primary: true, run: () => undefined }], 'pairing');
  }

  /** Fahrerfeld im Start-Schritt: vier Plätze mit Figur, Bereitschaft und Handy. */
  /**
   * Die Bühne: alle vier Plätze nebeneinander, jeder Fahrer groß mit Kart auf seinem Podest, darüber Name, Stufe und Titel,
   * darunter Figur, Bereit und Handy. Freie Plätze laden ein; mit KI fährt dort ein KI-Gegner.
   */
  private renderPlayers(m: LobbyModel): void {
    const list = $('lobby-players');
    list.replaceChildren();
    const bySlot = new Map(m.players.map((p) => [p.slot, p]));
    for (let slot = 0; slot < MAX_PLAYERS; slot++) {
      const p = bySlot.get(slot);
      const color = playerColor(slot);
      if (!p) {
        const invite = h('button', { class: 'btn btn-small stage-invite', type: 'button', text: 'Einladen' });
        invite.addEventListener('click', () => {
          this.on.click('click');
          void this.copyInvite();
        });
        const li = h(
          'li',
          { class: `player player-empty${m.bots ? ' player-bot' : ''}`, style: `--c:${color}`, 'data-slot': slot },
          h(
            'div',
            { class: 'player-head' },
            h('span', { class: 'player-id-name' }, h('span', { class: 'player-n', text: m.bots ? BOT_NAMES[slot] : 'Platz frei' })),
            h('span', { class: 'player-title', text: m.bots ? 'KI-Gegner' : `Raumcode ${m.code}` }),
          ),
          h('div', { class: 'player-pic' }, m.bots ? this.face(slot, slot, 'player-face', true, 360, null, true) : h('span', { class: 'player-plus', text: '+' })),
          h('div', { class: 'podium', 'aria-hidden': 'true' }),
          h(
            'div',
            { class: 'player-foot' },
            m.bots ? h('span', { class: 'player-fig', text: `fährt ${CHARACTERS[slot]?.name ?? ''}` }) : null,
            m.bots ? h('span', { class: 'player-state' }, h('span', { class: 'pill pill-bot', text: 'KI' })) : invite,
          ),
        );
        list.append(li);
        continue;
      }
      const me = slot === m.localSlot;
      const readyOk = p.isHost || p.ready;
      const ready = h('span', { class: `pill stat-ready ${readyOk ? 'stat-ok' : 'stat-off'}`, text: p.isHost ? 'Host' : p.ready ? 'Bereit' : 'Nicht bereit' });
      const net = p.isHost ? '' : ` · ${p.online ? ms(p.ping) : '–'}`;
      const controller = h(
        'span',
        { class: `stat-controller ${p.controller ? 'stat-ok' : 'stat-off'}` },
        h('i', { class: 'pair-dot' }),
        p.controller ? `Handy${net}` : `kein Handy${net}`,
      );
      (controller.firstChild as HTMLElement).dataset.on = String(p.controller);
      const title = titleText(p.look);
      const change = me ? h('button', { class: 'stage-change', type: 'button', text: 'Figur wechseln' }) : null;
      change?.addEventListener('click', () => this.goStep(1));
      const pic = h('div', { class: 'player-pic' }, this.face(p.character, slot, 'player-face', true, 360, p.look ?? null, true));
      if (me) {
        pic.setAttribute('role', 'button');
        pic.tabIndex = 0;
        pic.title = 'Figur wechseln';
        pic.addEventListener('click', () => this.goStep(1));
      }
      const li = h(
        'li',
        { class: `player${me ? ' player-me' : ''}${p.online ? '' : ' player-off'}${readyOk ? ' player-ready' : ''}`, style: `--c:${color}`, 'data-slot': slot },
        h(
          'div',
          { class: 'player-head' },
          h(
            'span',
            { class: 'player-id-name' },
            h('span', { class: 'player-n', text: p.name }),
            me ? h('span', { class: 'you', text: 'du' }) : null,
            p.online ? null : h('span', { class: 'tag tag-bad', text: 'getrennt' }),
          ),
          h('span', { class: 'player-title' }, h('b', { text: `Stufe ${p.look?.level ?? 1}` }), title ? ` · ${title}` : ''),
        ),
        pic,
        h('div', { class: 'podium', 'aria-hidden': 'true' }),
        h('div', { class: 'player-foot' }, h('span', { class: 'player-fig', text: `fährt ${CHARACTERS[p.character]?.name ?? ''}` }), h('span', { class: 'player-state' }, ready, controller), change),
      );
      li.title = `Platz ${slot + 1} · ${PLAYER_COLOR_NAMES[slot]}`;
      list.append(li);
    }
  }

  /** Stufe oben rechts (Hauptmenü und Lobby): Zahl, Titel als Tooltip, Balken bis zur nächsten. */
  setBadge(level: number, into: number, need: number): void {
    for (const el of document.querySelectorAll<HTMLElement>('.lvl-badge')) {
      const num = el.querySelector('.lvl-num');
      if (num && num.textContent !== String(level)) num.textContent = String(level);
      const bar = el.querySelector<HTMLElement>('.lvl-bar b');
      if (bar) bar.style.transform = `scaleX(${Math.max(0, Math.min(1, into / Math.max(1, need))).toFixed(3)})`;
      el.title = `Fahrerstufe ${level} · ${into} / ${need} XP bis zur nächsten`;
    }
  }

  /**
   * Bild einer Figur in der Farbe eines Platzes. Die Bilder entstehen aus den
   * 3D-Modellen – eins nach dem anderen im Hintergrund, damit die Lobby dabei
   * bedienbar bleibt. Bis ein Bild fertig ist, steht dort ein farbiger Kreis.
   * @param render false = nur bereits fertige Bilder verwenden (im Rennen wird nichts nachgerendert)
   * @param px Kantenlänge des gerenderten Bildes
   */
  face(character: number, slot: number, cls: string, render = true, px = 192, look: PlayerLook | null = null, full = false): HTMLImageElement {
    const img = h('img', { class: cls, alt: '' });
    img.style.setProperty('--c', playerColor(slot));
    const key = `${character}:${slot}:${px}:${lookKey(look)}:${full ? 'f' : 'k'}`;
    const ready = this.portraits.get(key);
    if (ready) img.src = ready;
    else {
      img.dataset.empty = 'true';
      if (render) {
        let job = this.portraitJobs.find((j) => j.key === key);
        if (!job) this.portraitJobs.push((job = { key, character, slot, px, look, full, targets: [] }));
        job.targets.push(img);
        this.pumpPortraits();
      }
    }
    return img;
  }

  private pumpPortraits(): void {
    if (this.portraitTimer !== 0 || this.portraitJobs.length === 0) return;
    this.portraitTimer = window.setTimeout(() => {
      this.portraitTimer = 0;
      const job = this.portraitJobs.shift();
      if (!job) return;
      const url = portraitUrl(job.character, job.slot, job.px, job.look, job.full);
      if (url) {
        this.portraits.set(job.key, url);
        for (const img of job.targets) {
          img.src = url;
          delete img.dataset.empty;
        }
      }
      this.pumpPortraits();
    }, 30);
  }

  /** Vor dem Rennen: noch ausstehende Bilder verwerfen – der Grafikkontext gehört jetzt dem Rennen. */
  cancelPortraits(): void {
    window.clearTimeout(this.portraitTimer);
    this.portraitTimer = 0;
    this.portraitJobs = [];
  }

  /**
   * Schritt 1, Figurenwahl: vier große Karten mit Bild, Eigenschaft und Fahrwerten. Auf jeder Karte
   * steht, welche Mitspieler sie gerade fahren (dieselbe Figur darf mehrfach vorkommen).
   */
  private renderCharacters(m: LobbyModel): void {
    const list = $('char-list');
    const slot = Math.max(0, m.localSlot);
    if (slot !== this.charSlot || list.childElementCount !== CHARACTERS.length) {
      this.charSlot = slot;
      list.replaceChildren();
      const labels = ['Tempo', 'Antritt', 'Kurven'];
      CHARACTERS.forEach((c, i) => {
        const bars = h('span', { class: 'char-bars' });
        c.bars.forEach((value, k) => {
          const pips = h('span', { class: 'pips', title: `${value} von 5` });
          for (let n = 1; n <= 5; n++) pips.append(h('i', { class: n <= value ? 'on' : '' }));
          bars.append(h('span', { class: 'char-bar' }, h('span', { class: 'char-bar-label', text: labels[k] }), pips));
        });
        const pic = h('span', { class: 'char-pic' }, this.face(i, slot, 'char-face', true, 320), h('span', { class: 'char-mine', text: 'Deine Wahl' }));
        pic.style.setProperty('--c', playerColor(slot));
        const card = h(
          'button',
          { class: 'char-card', type: 'button' },
          pic,
          h(
            'span',
            { class: 'char-body' },
            h('span', { class: 'char-name', text: c.name }),
            h('span', { class: 'char-trait', text: c.trait }),
            bars,
            h('span', { class: 'char-who' }),
          ),
        ) as HTMLButtonElement;
        card.addEventListener('click', () => {
          this.on.click('click');
          this.on.setCharacter(i);
        });
        list.append(card);
      });
    }
    const cards = list.querySelectorAll<HTMLButtonElement>('.char-card');
    cards.forEach((card, i) => {
      card.dataset.on = String(i === m.character);
      card.setAttribute('aria-pressed', String(i === m.character));
      // Wer (außer dir) fährt diese Figur?
      const who = card.querySelector('.char-who')!;
      who.replaceChildren(
        ...m.players
          .filter((p) => p.slot !== m.localSlot && p.character === i)
          .map((p) => {
            const tag = h('span', { class: 'who-chip', text: p.name });
            tag.style.setProperty('--c', playerColor(p.slot));
            return tag;
          }),
      );
    });
    // Zusammenfassung im Start-Schritt
    const c = CHARACTERS[m.character];
    $('sum-char').replaceChildren(
      this.face(m.character, slot, 'sum-face', true, 192, m.players.find((p) => p.slot === m.localSlot)?.look ?? null),
      h('span', { class: 'sum-text' }, h('strong', { text: c?.name ?? '' }), h('span', { text: c?.trait ?? '' })),
    );
  }

  /** Kleine Karte des Streckenverlaufs (steht unter dem Bild, falls es fehlt). */
  private trackMap(t: Track, cls: string): SVGSVGElement {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 120 74');
    svg.setAttribute('class', cls);
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', trackPath(t, 120, 74, 10));
    svg.append(path);
    return svg;
  }

  /** Schritt 2: das Raster der Streckenbilder entsteht einmal; danach ändern sich nur Markierung und Sperre. */
  private buildTracks(): void {
    if (this.tracksBuilt) return;
    this.tracksBuilt = true;
    const list = $('track-list');
    list.replaceChildren();
    for (let i = 0; i < OFFERED_TRACKS; i++) {
      const t = getTrack(i);
      const img = h('img', { class: 'track-img', alt: '', src: trackImage(t), decoding: 'async', draggable: 'false' });
      img.addEventListener('error', () => img.remove());
      const card = h(
        'button',
        { class: 'track-card', type: 'button' },
        h('span', { class: 'track-pic' }, this.trackMap(t, 'track-map'), img, h('span', { class: 'track-num', text: String(i + 1) })),
        h('span', { class: 'track-name', text: t.def.name, style: `--n:${t.def.name.length}` }),
      ) as HTMLButtonElement;
      card.addEventListener('click', () => {
        this.on.click('click');
        if (this.poolOwn) this.on.togglePool(i);
        else this.on.setTrack(i);
      });
      list.append(card);
    }
  }

  /** Drei Punkte für die Schwierigkeit einer Strecke. */
  private grade(t: Track): HTMLElement {
    const g = h('span', { class: 'grade', title: `Schwierigkeit ${t.def.grade} von 3` });
    for (let n = 1; n <= 3; n++) g.append(h('i', { class: n <= t.def.grade ? 'on' : '' }));
    return g;
  }

  /** Streckenwahl (Schritt 2), Zusammenfassung und Rennoptionen (Schritt 3). */
  private renderSetup(m: LobbyModel): void {
    this.buildTracks();
    const list = $('track-list');
    // Im Turnier wird nicht gewählt, sondern gelost: alle Strecken liegen im Topf – oder die eigene Auswahl des Hosts.
    const pool = m.cupRaces > 0;
    const own = pool && m.pool !== null;
    const cupRunning = m.cup !== null && !m.cup.over;
    const inPool = (i: number): boolean => !own || m.pool!.includes(i);
    const poolSize = own ? m.pool!.filter((t) => t < OFFERED_TRACKS).length : OFFERED_TRACKS;
    this.poolOwn = own && m.isHost && !cupRunning;
    list.dataset.pool = String(pool);
    list.dataset.own = String(own);
    $('step2-label').textContent = pool ? 'Lostopf' : 'Strecke';
    $('track-head').textContent = pool ? (own ? 'Dein Lostopf' : 'Lostopf') : m.isHost ? 'Wähle die Strecke' : 'Die Strecke';
    $('track-sub').textContent = !pool
      ? m.isHost
        ? `${OFFERED_TRACKS} Strecken – tippe eine an.`
        : 'Die Strecke wählt der Host.'
      : !own
        ? `Im Turnier wird nicht gewählt: Vor jedem Rennen lost der Streifen eine dieser ${OFFERED_TRACKS} Strecken aus.`
        : this.poolOwn
          ? 'Tippe Strecken an, um sie in den Topf zu legen oder herauszunehmen. Gelost wird nur aus dem Topf.'
          : m.isHost
            ? 'Während das Turnier läuft, bleibt der Topf, wie er ist.'
            : 'Den Lostopf stellt der Host zusammen. Gelost wird nur aus diesen Strecken.';
    list.querySelectorAll<HTMLButtonElement>('.track-card').forEach((card, i) => {
      const on = !pool && i === m.track;
      card.dataset.on = String(on);
      card.dataset.in = String(inPool(i));
      card.disabled = !m.isHost || (pool && !this.poolOwn);
      card.setAttribute('aria-pressed', String(own ? inPool(i) : on));
    });
    const tools = $('pool-tools');
    tools.hidden = !pool;
    for (const btn of tools.querySelectorAll<HTMLButtonElement>('[data-poolmode]')) {
      btn.setAttribute('aria-pressed', String((btn.dataset.poolmode === 'own') === own));
      btn.disabled = !m.isHost || cupRunning;
    }
    const count = $('pool-count');
    count.textContent = own ? `${poolSize} von ${OFFERED_TRACKS}` : `Alle ${OFFERED_TRACKS}`;
    count.dataset.empty = String(own && poolSize === 0);
    $('pool-fill').hidden = !this.poolOwn;
    $('pool-empty').hidden = !this.poolOwn;

    // Detail der gewählten Strecke – oder der Lostopf
    const t = getTrack(Math.max(0, Math.min(OFFERED_TRACKS - 1, m.track)));
    const detail = $('track-detail');
    detail.dataset.pool = String(pool);
    const img = $<HTMLImageElement>('td-img');
    const sumImg = $<HTMLImageElement>('sum-track-img');
    const meters = `${Math.round(t.length / 10) * 10} m`;
    if (pool) {
      img.removeAttribute('src');
      sumImg.removeAttribute('src');
      const strecken = poolSize === 1 ? '1 Strecke' : `${poolSize} Strecken`;
      $('td-meta').replaceChildren(h('span', { text: `Turnier · ${m.cupRaces} Rennen` }), h('span', { text: own ? `Lostopf: ${strecken}` : 'Alle Strecken' }));
      $('td-name').textContent = 'Wird ausgelost';
      $('td-blurb').textContent = own
        ? poolSize === 0
          ? 'Der Topf ist leer. Leg mindestens eine Strecke hinein, sonst lässt sich das Turnier nicht starten.'
          : `Vor jedem Rennen läuft ein Streifen mit den Strecken aus deinem Topf durch und bleibt auf einer stehen. Keine kommt zweimal dran, bevor nicht alle ${strecken} gefahren sind${poolSize < m.cupRaces ? ' – danach geht es von vorn los' : ''}.`
        : 'Vor jedem Rennen läuft ein Streifen mit allen Strecken durch und bleibt auf einer stehen. Keine kommt zweimal dran, bevor nicht alle anderen gefahren sind.';
      $('td-twist').textContent = '';
      $('sum-track-name').textContent = own ? 'Eigener Lostopf' : 'Lostopf';
      $('sum-track-meta').textContent = `${m.laps} Runden · ${own ? `aus ${strecken} gelost` : 'Strecke wird ausgelost'}`;
    } else {
      const src = trackImage(t);
      if (img.getAttribute('src') !== src) img.src = src;
      if (sumImg.getAttribute('src') !== src) sumImg.src = src;
      $('td-meta').replaceChildren(h('span', { text: `Strecke ${t.index + 1}` }), h('span', { text: meters }), this.grade(t));
      $('td-name').textContent = t.def.name;
      $('td-blurb').textContent = t.def.blurb;
      // Was diese Strecke anders macht als die anderen
      $('td-twist').textContent = t.def.twist ?? '';
      $('sum-track-name').textContent = t.def.name;
      $('sum-track-meta').textContent = `${m.laps} ${m.laps === 1 ? 'Runde' : 'Runden'} · ${meters}`;
    }
    $('sum-track').dataset.pool = String(pool);
    // Steht ein Turnier, zeigt die linke Spalte seinen Stand statt der Strecke.
    $('sum-track').hidden = m.cup !== null;
    $('sum-track-head').textContent = m.cup !== null ? 'Turnier' : pool ? 'Turnier' : 'Strecke';
    $('start-grid').dataset.cup = String(m.cup !== null);

    const seg = $('ai-level');
    seg.dataset.off = String(!m.bots);
    for (const btn of seg.querySelectorAll<HTMLButtonElement>('button')) {
      btn.setAttribute('aria-pressed', String(Number(btn.dataset.level) === m.aiLevel));
      btn.disabled = !m.isHost || !m.bots;
    }
    for (const btn of document.querySelectorAll<HTMLButtonElement>('#lap-count button')) {
      btn.setAttribute('aria-pressed', String(Number(btn.dataset.laps) === m.laps));
      btn.disabled = !m.isHost;
    }
  }

  /** Einstellungen dieses Bildschirms: Grafik und Ton (im Rennen als Dialog, in der Lobby hinter dem Zahnrad). */
  showSettings(): void {
    this.showModal('Einstellungen', [this.settingsBody()], [{ label: 'Fertig', primary: true, run: () => undefined }]);
  }

  private settingsBody(): HTMLElement {
    const on = this.on;
    const cur = on.settings();
    const seg = h('div', { class: 'seg', role: 'group' });
    const labels: [SettingsModel['quality'], string][] = [
      ['auto', 'Automatisch'],
      ['low', 'Niedrig'],
      ['medium', 'Mittel'],
      ['high', 'Hoch'],
    ];
    for (const [value, label] of labels) {
      const b = h('button', { type: 'button', text: label });
      b.setAttribute('aria-pressed', String(value === cur.quality));
      b.addEventListener('click', () => {
        on.click('click');
        on.setQuality(value);
        for (const o of seg.querySelectorAll('button')) o.setAttribute('aria-pressed', String(o === b));
      });
      seg.append(b);
    }
    const range = (value: number): HTMLInputElement => {
      const r = h('input', { type: 'range', min: '0', max: '100', step: '5' }) as HTMLInputElement;
      r.value = String(Math.round(value * 100));
      return r;
    };
    const music = range(cur.music);
    const sfx = range(cur.sfx);
    const volumes = (): void => on.setVolumes(Number(music.value) / 100, Number(sfx.value) / 100);
    music.addEventListener('input', volumes);
    sfx.addEventListener('input', volumes);
    sfx.addEventListener('change', () => on.click('click'));
    const check = (text: string, value: boolean, set: (v: boolean) => void): HTMLElement => {
      const box = h('input', { type: 'checkbox' }) as HTMLInputElement;
      box.checked = value;
      box.addEventListener('change', () => set(box.checked));
      return h('label', { class: 'settings-check' }, box, h('span', { text }));
    };
    const viewSeg = h('div', { class: 'seg', role: 'group' });
    const views: [SettingsModel['view'], string][] = [
      ['third', 'Verfolger'],
      ['first', 'Cockpit'],
    ];
    for (const [value, label] of views) {
      const b = h('button', { type: 'button', text: label });
      b.setAttribute('aria-pressed', String(value === cur.view));
      b.addEventListener('click', () => {
        on.click('click');
        on.setView(value);
        for (const o of viewSeg.querySelectorAll('button')) o.setAttribute('aria-pressed', String(o === b));
      });
      viewSeg.append(b);
    }
    return h(
      'div',
      { class: 'settings' },
      h('div', { class: 'settings-row' }, h('span', { text: 'Ansicht' }), viewSeg),
      h('p', {
        class: 'settings-note',
        text: '„Verfolger“ zeigt dein Kart von hinten, „Cockpit“ den Blick aus dem Fahrersitz mit Rückspiegel. Im Rennen auch über das Menü oder die Taste V.',
      }),
      h('div', { class: 'settings-row' }, h('span', { text: 'Grafik' }), seg),
      h('p', {
        class: 'settings-note',
        text: '„Automatisch“ senkt die Auflösung, sobald das Bild ruckelt. Gilt für diesen Bildschirm; die Detailstufe der Kulissen wechselt mit dem nächsten Rennen.',
      }),
      check('Bildrate im Rennen anzeigen', cur.showFps, (v) => on.setShowFps(v)),
      h('div', { class: 'settings-row' }, h('span', { text: 'Musik' }), music),
      h('div', { class: 'settings-row' }, h('span', { text: 'Geräusche' }), sfx),
      check('Ton aus', cur.muted, (v) => on.setMuted(v)),
    );
  }

  private async copyInvite(): Promise<void> {
    const input = $<HTMLInputElement>('lobby-link');
    const btn = $('btn-copy');
    let ok = false;
    try {
      await navigator.clipboard.writeText(input.value);
      ok = true;
    } catch {
      // Ohne Clipboard-API: Text markieren, dann kann man ihn von Hand kopieren.
      input.focus();
      input.select();
    }
    btn.textContent = ok ? 'Link kopiert' : 'Markiert';
    window.setTimeout(() => (btn.textContent = 'Einladen'), 1600);
  }
}
