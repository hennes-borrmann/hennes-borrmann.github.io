// Die Lobby auf dem Bildschirm des Erstellers. Er ist die einzige Quelle der
// Wahrheit: Plätze, Namen, Bereit-Status und Spielphase.
//
// Jeder Spieler weist sich mit einem geheimen Token aus. Fällt seine
// Verbindung aus, bleibt sein Platz reserviert; meldet sich dasselbe Token
// wieder, bekommt er genau diesen Platz zurück.

import { BUILD_ID } from '../build';
import { AI_MEDIUM, cleanAiLevel } from '../game/ai';
import type { Link } from '../net/link';
import {
  PROTOCOL_VERSION,
  type CupState,
  type FxKind,
  type HostToScreen,
  type LobbyPlayer,
  type LobbyState,
  type Phase,
  type PlayerLook,
  type RejectReason,
  type ScreenToHost,
} from '../net/protocol';
import { MAX_PLAYERS } from '../game/sim';
import { cleanMod, pickVoteOptions, tallyVotes, VOTE_OPTIONS } from '../game/mods';
import { cleanLook, NO_LOOK, sameLook } from '../progress/cosmetics';
import { NO_CYCLE, advanceCycle, cleanCupRaces, cleanPool, cupOver, makeDraw, newCup, resetSlot, scoreRace, type TrackCycle } from './cup';
import { loadCycle, saveCycle } from './cupCycle';

/** Abstimmung der Spezialrunde: so lange (ms) darf gewählt werden; haben alle gewählt, endet sie nach VOTE_SETTLE_MS. */
export const VOTE_MS = 15_000;
export const VOTE_SETTLE_MS = 900;
/** So lange (ms) zeigen alle Bildschirme die gewählte Karte, bevor das Rennen beginnt. */
export const VOTE_REVEAL_MS = 2600;

/** In der Lobby wird ein getrennter Spieler nach dieser Zeit entfernt. */
const LOBBY_GRACE_MS = 45_000;
const HELLO_TIMEOUT_MS = 8000;
export const MAX_NAME_LENGTH = 14;
/** Wählbare Rundenzahl in der Lobby. */
export const MIN_LAPS = 2;
export const MAX_LAPS = 5;
export const DEFAULT_LAPS = 3;

/** Rundenzahl auf MIN_LAPS..MAX_LAPS begrenzen. */
export function cleanLaps(n: number): number {
  if (!Number.isFinite(n)) return DEFAULT_LAPS;
  return Math.max(MIN_LAPS, Math.min(MAX_LAPS, Math.round(n)));
}

interface Seat {
  slot: number;
  token: string;
  name: string;
  isHost: boolean;
  link: Link | null;
  ready: boolean;
  controller: boolean;
  ctrlRtt: number;
  offlineSince: number | null;
  /** Gewählte Figur (0..3). */
  character: number;
  /** Aussehen aus dem Fortschritt. */
  look: PlayerLook;
}

export interface HostLobbySave {
  code: string;
  seats: { slot: number; token: string; name: string; isHost: boolean; character?: number; look?: PlayerLook }[];
  bots?: boolean;
  /** Stärke der KI (0 sehr leicht … 4 Profi). */
  aiStufe?: number;
  /** Alte Fassung mit drei Stufen (0 leicht, 1 mittel, 2 schwer) – wird beim Laden umgerechnet. */
  aiLevel?: number;
  track?: number;
  laps?: number;
  cupRaces?: number;
  /** Eigener Lostopf des Turniers (Strecken), fehlt/null = alle Strecken. */
  pool?: number[] | null;
  /** Stand eines laufenden Turniers (ohne Auslosung – die beginnt nach dem Neuladen von vorn). */
  cup?: CupState | null;
}

/** Gültige Figur 0..3; sonst der Rückfallwert (üblich: die Standardfigur des Platzes). */
export function cleanCharacter(raw: unknown, fallback: number): number {
  const n = typeof raw === 'number' && Number.isInteger(raw) && raw >= 0 && raw < 4 ? raw : fallback;
  return ((n % 4) + 4) % 4;
}

export function cleanName(raw: unknown, fallback: string): string {
  const name = String(raw ?? '')
    .replace(/[\u0000-\u001f<>]/g, '')
    .trim()
    .slice(0, MAX_NAME_LENGTH);
  return name || fallback;
}

export class HostLobby {
  phase: Phase = 'lobby';
  /** Freie Plätze im Rennen mit KI-Gegnern auffüllen. */
  bots = true;
  /** Stärke der KI-Gegner: 0 sehr leicht, 1 leicht, 2 mittel, 3 schwer, 4 Profi. */
  aiLevel = AI_MEDIUM;
  /** Gewählte Strecke. */
  track = 0;
  /** Rundenzahl des Rennens. */
  laps = DEFAULT_LAPS;
  /** Einstellung: 0 = Einzelrennen, sonst die Zahl der Rennen eines Turniers. */
  cupRaces = 0;
  /** Das laufende (oder gerade beendete) Turnier. */
  cup: CupState | null = null;
  /**
   * Lostopf des Turniers: null = alle angebotenen Strecken, sonst nur diese (eigene Auswahl des Hosts). Ändern lässt er
   * sich nur, solange kein Turnier läuft.
   */
  pool: number[] | null = null;
  /** Strecken-Reihum aus früheren Turnieren, Stand bei Beginn des laufenden. */
  private cycleStart: TrackCycle = NO_CYCLE;
  /** So viele Strecken standen bei der letzten Auslosung zur Wahl. */
  private offered = 0;
  /** Turnier: Platzierungen des zuletzt gewerteten Rennens (nur beim Host) – daraus die gespiegelte Startaufstellung. */
  lastStandings: { slot: number; place: number }[] | null = null;
  readonly localSlot: number;

  /** Irgendetwas an der Lobby hat sich geändert (für die Anzeige). */
  onChange: (() => void) | null = null;
  /** Ein Platz wurde vergeben oder freigegeben. */
  onSeatsChanged: (() => void) | null = null;
  /** Ein Spieler hat sich (neu) verbunden. */
  onPlayerLink: ((slot: number) => void) | null = null;
  /** Die Verbindung eines Spielers ist weg (sein Platz bleibt reserviert). */
  onPlayerDown: ((slot: number) => void) | null = null;
  onFast: ((slot: number, view: DataView) => void) | null = null;

  private readonly seats: (Seat | null)[] = new Array(MAX_PLAYERS).fill(null);
  private readonly timer: number;
  private closed = false;
  private drawId = 0;
  private voteId = 0;
  /** Laufende Abstimmung: bis wann gewählt werden darf (Date.now()), und ab wann das Ergebnis steht. */
  private voteDeadline = 0;
  private voteRevealAt = 0;
  /** Im Turnier: Das laufende Rennen ist noch nicht gewertet. */
  private cupRaceOpen = false;

  constructor(
    readonly code: string,
    localToken: string,
    localName: string,
    saved?: HostLobbySave,
  ) {
    if (saved && saved.code === code) {
      if (typeof saved.bots === 'boolean') this.bots = saved.bots;
      if (typeof saved.aiStufe === 'number') this.aiLevel = cleanAiLevel(saved.aiStufe);
      else if (typeof saved.aiLevel === 'number') this.aiLevel = cleanAiLevel(Math.max(0, Math.min(2, saved.aiLevel | 0)) + 1);
      if (typeof saved.track === 'number') this.track = Math.max(0, saved.track | 0);
      if (typeof saved.laps === 'number') this.laps = cleanLaps(saved.laps);
      this.cupRaces = cleanCupRaces(saved.cupRaces);
      this.pool = cleanPool(saved.pool, 64);
      if (saved.cup && Array.isArray(saved.cup.stars) && cleanCupRaces(saved.cup.races) > 0) {
        // (Ein Turnier aus einer älteren Fassung hat eine oder keine Spezialrunde; eine Abstimmung beginnt nach dem
        // Neuladen von vorn.)
        const old = saved.cup as { special?: unknown; specials?: unknown };
        const specials = Array.isArray(old.specials)
          ? old.specials.filter((t): t is number => Number.isInteger(t))
          : typeof old.special === 'number' && old.special >= 0
            ? [old.special]
            : [];
        const { special: _drop, ...rest } = saved.cup as CupState & { special?: number };
        this.cup = { ...rest, draw: null, vote: null, mod: 0, specials };
      }
      // Nach einem Neuladen des Host-Bildschirms: Plätze wiederherstellen,
      // damit die anderen beim automatischen Wiederverbinden ihren Platz finden.
      for (const s of saved.seats) {
        if (s.slot < 0 || s.slot >= MAX_PLAYERS) continue;
        this.seats[s.slot] = {
          slot: s.slot,
          token: s.token,
          name: s.name,
          isHost: s.isHost,
          character: cleanCharacter(s.character, s.slot),
          look: cleanLook(s.look),
          link: null,
          ready: false,
          controller: false,
          ctrlRtt: -1,
          offlineSince: s.isHost ? null : Date.now(),
        };
      }
    }
    let own = this.seats.find((s) => s?.isHost) ?? null;
    if (!own) {
      own = this.newSeat(0, localToken, localName, true);
      this.seats[0] = own;
    }
    own.name = cleanName(localName, 'Host');
    this.localSlot = own.slot;
    this.timer = window.setInterval(() => this.housekeeping(), 1000);
  }

  /** Eine eingehende Bildschirm-Verbindung annehmen. Der Platz wird erst nach 'hello' vergeben. */
  accept(link: Link): void {
    if (this.closed) {
      link.close();
      return;
    }
    const timeout = window.setTimeout(() => link.close(), HELLO_TIMEOUT_MS);
    link.onMessage = (raw) => {
      const msg = raw as ScreenToHost;
      if (msg.t !== 'hello') return;
      window.clearTimeout(timeout);
      this.handleHello(link, msg);
    };
    link.onClose = () => window.clearTimeout(timeout);
  }

  state(): LobbyState {
    const players: LobbyPlayer[] = [];
    for (const s of this.seats) {
      if (!s) continue;
      players.push({
        slot: s.slot,
        name: s.name,
        isHost: s.isHost,
        online: s.isHost || s.link !== null,
        character: s.character,
        look: s.look,
        controller: s.controller,
        ctrlRtt: s.ctrlRtt,
        ready: s.ready,
        ping: s.isHost ? 0 : s.link ? Math.round(s.link.rtt) : -1,
      });
    }
    return {
      code: this.code,
      phase: this.phase,
      players,
      cupRaces: this.cupRaces,
      pool: this.pool,
      cup: this.cup && this.cup.vote ? { ...this.cup, vote: { ...this.cup.vote, left: this.voteLeft() } } : this.cup,
      bots: this.bots,
      aiLevel: this.aiLevel,
      track: this.track,
      laps: this.laps,
    };
  }

  // --- Turnier -------------------------------------------------------------

  /** Einzelrennen (0) oder Turnier über 3, 5 oder 10 Rennen – nur, solange keines läuft. */
  setCupRaces(n: number): void {
    const races = cleanCupRaces(n);
    if (this.phase !== 'lobby' || (this.cup && !cupOver(this.cup)) || this.cupRaces === races) return;
    this.cupRaces = races;
    // Ein beendetes Turnier bleibt nur stehen, solange weiter Turnier eingestellt ist.
    if (this.cup && races === 0) this.cup = null;
    this.changed();
  }

  /**
   * Lostopf des Turniers: null = alle angebotenen Strecken, sonst die eigene Auswahl (0 … offered−1; eine leere Auswahl
   * ist erlaubt, nur starten lässt sich so nicht). Nur, solange kein Turnier läuft.
   */
  setPool(pool: readonly number[] | null, offered: number): void {
    if (this.cupRunning()) return;
    const next = cleanPool(pool, offered);
    if (JSON.stringify(next) === JSON.stringify(this.pool)) return;
    this.pool = next;
    this.changed();
  }

  /** Die Strecken, aus denen im Turnier gelost wird (eigene Auswahl, sonst alle 0 … offered−1). */
  poolFor(offered: number): number[] {
    const n = Math.max(1, Math.floor(offered));
    const own = this.pool?.filter((t) => t < n) ?? [];
    return this.pool && own.length > 0 ? own : [...Array(n).keys()];
  }

  /** Lässt sich mit dieser Einstellung losfahren? (Ein Turnier mit eigenem, leerem Lostopf nicht.) */
  poolReady(): boolean {
    return this.cupRaces <= 0 || this.cupRunning() || this.pool === null || this.pool.length > 0;
  }

  /** Läuft ein Turnier, das noch Rennen vor sich hat? */
  cupRunning(): boolean {
    return this.cup !== null && !cupOver(this.cup);
  }

  /** Beginnt ein neues Turnier mit der eingestellten Länge (ein altes wird ersetzt). */
  startCup(rnd: () => number = Math.random): void {
    if (this.cupRaces <= 0) return;
    this.cup = newCup(this.cupRaces, rnd);
    this.cycleStart = loadCycle();
    this.cupRaceOpen = false;
    this.lastStandings = null;
    this.changed();
  }

  /**
   * Lost die nächste Strecke aus und zeigt die Auslosung auf allen Bildschirmen.
   * @returns die ausgeloste Strecke, oder −1, wenn kein Turnier läuft
   */
  beginDraw(offered: number, rnd: () => number): number {
    if (!this.cup || cupOver(this.cup)) return -1;
    this.offered = offered;
    const draw = makeDraw(this.cup, this.poolFor(offered), rnd, ++this.drawId, this.cycleStart);
    this.cup = { ...this.cup, draw };
    this.changed();
    return draw.strip[draw.stop];
  }

  /**
   * Die Auslosung ist durchgelaufen: ihre Strecke gilt. Ist es die Spezialrunde, beginnt jetzt die Abstimmung (und die
   * Lobby meldet sich selbst); sonst kann das Rennen beginnen.
   * @returns 'race' (Rennen starten), 'vote' (Abstimmung läuft) oder 'none' (keine Auslosung)
   */
  finishDraw(rnd: () => number = Math.random): 'race' | 'vote' | 'none' {
    const draw = this.cup?.draw;
    if (!this.cup || !draw) return 'none';
    this.track = draw.strip[draw.stop];
    this.cup = { ...this.cup, draw: null, mod: 0 };
    this.cupRaceOpen = true;
    if (draw.special) {
      this.beginVote(rnd);
      return 'vote';
    }
    // Bewusst ohne eigene Meldung: Der Aufrufer schaltet gleich danach auf "Rennen" – so erfahren die
    // Bildschirme beides zusammen und zeigen zwischen Auslosung und Rennen nicht kurz die Lobby.
    return 'race';
  }

  // --- Spezialrunde: Abstimmung --------------------------------------------------------------------------------------

  private beginVote(rnd: () => number): void {
    if (!this.cup) return;
    this.voteDeadline = Date.now() + VOTE_MS;
    this.voteRevealAt = 0;
    this.cup = {
      ...this.cup,
      vote: { id: ++this.voteId, track: this.track, options: pickVoteOptions(rnd, VOTE_OPTIONS), votes: new Array<number>(MAX_PLAYERS).fill(-1), left: VOTE_MS, pick: -1 },
    };
    this.changed();
  }

  private voteLeft(): number {
    const v = this.cup?.vote;
    if (!v) return 0;
    return v.pick >= 0 ? 0 : Math.max(0, this.voteDeadline - Date.now());
  }

  /** Läuft gerade eine Abstimmung (auch: das Ergebnis wird gerade gezeigt)? */
  voting(): boolean {
    return this.cup?.vote != null;
  }

  /** Eine Stimme: Platz slot wählt Karte index der Abstimmung id. Umentscheiden geht, solange sie läuft. */
  castVote(slot: number, id: number, index: number): void {
    const v = this.cup?.vote;
    if (!this.cup || !v || v.id !== id || v.pick >= 0 || slot < 0 || slot >= MAX_PLAYERS) return;
    if (!Number.isInteger(index) || index < 0 || index >= v.options.length || !this.seats[slot]) return;
    if (v.votes[slot] === index) return;
    const votes = v.votes.slice();
    votes[slot] = index;
    this.cup = { ...this.cup, vote: { ...v, votes } };
    // Haben alle Menschen gewählt, die gerade verbunden sind, ist gleich Schluss.
    if (this.seats.every((s) => !s || (!s.isHost && !s.link) || votes[s.slot] >= 0)) {
      this.voteDeadline = Math.min(this.voteDeadline, Date.now() + VOTE_SETTLE_MS);
    }
    this.changed();
  }

  /** Eigene Stimme (Bildschirm des Hosts). */
  castLocalVote(id: number, index: number): void {
    this.castVote(this.localSlot, id, index);
  }

  /**
   * Regelmäßig aufrufen, solange abgestimmt wird: Ist die Zeit um, steht die Karte fest; ist sie gezeigt, gilt sie.
   * @returns true, sobald das Rennen beginnen kann (die Modifikation steht dann in cup.mod)
   */
  pollVote(rnd: () => number = Math.random): boolean {
    const v = this.cup?.vote;
    if (!this.cup || !v) return false;
    const now = Date.now();
    if (v.pick < 0) {
      if (now < this.voteDeadline) return false;
      this.cup = { ...this.cup, vote: { ...v, pick: tallyVotes(v.options.length, v.votes, rnd), left: 0 } };
      this.voteRevealAt = now + VOTE_REVEAL_MS;
      this.changed();
      return false;
    }
    if (now < this.voteRevealAt) return false;
    this.cup = { ...this.cup, vote: null, mod: cleanMod(v.options[v.pick]) };
    // Ohne eigene Meldung: Der Aufrufer schaltet gleich auf "Rennen" (wie nach der Auslosung).
    return true;
  }

  /** Modifikation des nächsten bzw. laufenden Rennens (0 = keine). */
  raceMod(): number {
    return this.cup ? cleanMod(this.cup.mod) : 0;
  }

  /** Wertet das laufende Rennen des Turniers – genau einmal, egal wie oft es gemeldet wird. */
  scoreCupRace(standings: { slot: number; place: number }[]): void {
    if (!this.cup || !this.cupRaceOpen) return;
    this.cupRaceOpen = false;
    this.cup = scoreRace(this.cup, this.track, standings);
    if (this.offered > 0) saveCycle(advanceCycle(this.cycleStart, this.cup.played, this.offered));
    this.lastStandings = standings.map((s) => ({ slot: s.slot, place: s.place }));
    this.changed();
  }

  /** Ein Platz wechselt den Besitzer: Der Neue erbt keinen Startplatz aus dem Vorrennen (er startet vorn). */
  private forgetStanding(slot: number): void {
    if (this.lastStandings) this.lastStandings = this.lastStandings.filter((s) => s.slot !== slot);
  }

  /** Beendet das Turnier (auch mittendrin): Es gilt wieder, was in der Lobby eingestellt ist. */
  endCup(): void {
    if (!this.cup) return;
    this.cup = null;
    this.voteDeadline = 0;
    this.voteRevealAt = 0;
    this.cupRaceOpen = false;
    this.lastStandings = null;
    this.changed();
  }

  setBots(bots: boolean): void {
    if (this.bots === bots) return;
    this.bots = bots;
    this.changed();
  }

  setAiLevel(level: number): void {
    const l = cleanAiLevel(level);
    if (this.aiLevel === l) return;
    this.aiLevel = l;
    this.changed();
  }

  /** Rundenzahl (nur in der Lobby; der Wert gilt ab dem nächsten Start). */
  setLaps(n: number): void {
    if (this.phase !== 'lobby') return;
    const laps = cleanLaps(n);
    if (this.laps === laps) return;
    this.laps = laps;
    this.changed();
  }

  setTrack(track: number): void {
    // Im laufenden Turnier bestimmt die Auslosung die Strecke.
    if (this.track === track || this.cupRunning()) return;
    this.track = track;
    this.changed();
  }

  /** Spürbares Ereignis an das Handy eines Mitspielers weiterreichen. */
  sendFx(slot: number, kind: FxKind): void {
    const link = this.seats[slot]?.link;
    if (link) this.sendTo(link, { t: 'fx', k: kind });
  }

  slots(): number[] {
    return this.seats.filter((s): s is Seat => s !== null).map((s) => s.slot);
  }

  /** Name des Fahrers auf diesem Platz ('' = frei). */
  nameOf(slot: number): string {
    return this.seats[slot]?.name ?? '';
  }

  linkOf(slot: number): Link | null {
    return this.seats[slot]?.link ?? null;
  }

  setLocalCharacter(character: number): void {
    const own = this.seats[this.localSlot]!;
    own.character = cleanCharacter(character, own.slot);
    this.changed();
  }

  /** Figur je Platz (für das Rennen); freie Plätze fehlen. */
  characters(): number[] {
    const out: number[] = [];
    for (const s of this.seats) if (s) out[s.slot] = s.character;
    return out;
  }

  setLocalLook(look: PlayerLook): void {
    const own = this.seats[this.localSlot]!;
    const clean = cleanLook(look);
    if (sameLook(own.look, clean)) return;
    own.look = clean;
    this.changed();
  }

  setLocalName(name: string): void {
    const own = this.seats[this.localSlot]!;
    own.name = cleanName(name, 'Host');
    this.changed();
  }

  setLocalReady(ready: boolean): void {
    this.seats[this.localSlot]!.ready = ready;
    this.changed();
  }

  setLocalController(connected: boolean, rtt: number): void {
    const own = this.seats[this.localSlot]!;
    const rounded = Math.round(rtt);
    if (own.controller === connected && own.ctrlRtt === rounded) return;
    own.controller = connected;
    own.ctrlRtt = rounded;
    this.changed();
  }

  /** Alle verbundenen Mitspieler bereit? Der Host selbst zählt über den Start-Knopf. */
  canStart(): boolean {
    return this.poolReady() && this.seats.every((s) => !s || s.isHost || !s.link || s.ready);
  }

  setPhase(phase: Phase): void {
    if (this.phase === phase) return;
    this.phase = phase;
    if (phase === 'lobby') for (const s of this.seats) if (s) s.ready = false;
    this.changed();
  }

  broadcastFast(buf: ArrayBuffer): void {
    for (const s of this.seats) s?.link?.sendFast(buf);
  }

  /** Lobby bewusst schließen: alle bekommen eine eindeutige Meldung. */
  close(): void {
    if (this.closed) return;
    this.closed = true;
    window.clearInterval(this.timer);
    for (const s of this.seats) {
      const link = s?.link;
      if (!link) continue;
      link.onClose = null;
      this.sendTo(link, { t: 'closed' });
      window.setTimeout(() => link.close(), 400);
    }
  }

  /**
   * Alle Verbindungen sofort kappen, ohne die Plätze freizugeben (Seite wird
   * verlassen oder neu geladen). Die anderen merken es so nach Sekundenbruchteilen
   * statt erst nach dem Zeitlimit und beginnen gleich mit dem Wiederverbinden.
   */
  dropLinks(): void {
    for (const s of this.seats) s?.link?.close();
  }

  toSave(): HostLobbySave {
    return {
      code: this.code,
      seats: this.seats
        .filter((s): s is Seat => s !== null)
        .map((s) => ({ slot: s.slot, token: s.token, name: s.name, isHost: s.isHost, character: s.character, look: s.look })),
      bots: this.bots,
      aiStufe: this.aiLevel,
      track: this.track,
      laps: this.laps,
      cupRaces: this.cupRaces,
      pool: this.pool,
      cup: this.cup ? { ...this.cup, draw: null, vote: null, mod: 0 } : null,
    };
  }

  // ---------------------------------------------------------------------

  private newSeat(slot: number, token: string, name: string, isHost: boolean, character?: number, look?: unknown): Seat {
    return {
      slot,
      token,
      name,
      isHost,
      character: cleanCharacter(character, slot),
      look: look === undefined ? { ...NO_LOOK } : cleanLook(look),
      link: null,
      ready: false,
      controller: false,
      ctrlRtt: -1,
      offlineSince: null,
    };
  }

  private sendTo(link: Link, msg: HostToScreen): void {
    link.send(msg as unknown as Record<string, unknown>);
  }

  private reject(link: Link, reason: RejectReason): void {
    link.onClose = null;
    this.sendTo(link, { t: 'reject', reason });
    window.setTimeout(() => link.close(), 400);
  }

  private handleHello(link: Link, msg: Extract<ScreenToHost, { t: 'hello' }>): void {
    if (msg.v !== PROTOCOL_VERSION) {
      this.reject(link, 'version');
      return;
    }
    const token = String(msg.token ?? '');
    if (token.length < 8) {
      this.reject(link, 'version');
      return;
    }

    let seat = this.seats.find((s) => s !== null && s.token === token && !s.isHost) ?? null;
    let isNew = false;
    if (!seat) {
      if (this.phase !== 'lobby') {
        this.reject(link, 'running');
        return;
      }
      const free = this.seats.findIndex((s) => s === null);
      if (free < 0) {
        this.reject(link, 'full');
        return;
      }
      seat = this.newSeat(free, token, cleanName(msg.name, `Spieler ${free + 1}`), false, msg.char, msg.look);
      this.seats[free] = seat;
      // Bisher fuhr auf diesem Platz die KI (oder jemand anderes): ihre Sterne erbt der Neue nicht.
      if (this.cup) this.cup = resetSlot(this.cup, free);
      this.forgetStanding(free);
      isNew = true;
    } else {
      seat.name = cleanName(msg.name, seat.name);
      if (msg.look !== undefined) seat.look = cleanLook(msg.look);
      const old = seat.link;
      if (old && old !== link) {
        // Derselbe Spieler kommt über eine neue Verbindung; die alte ist tot oder ein zweiter Tab.
        old.onClose = null;
        old.onMessage = null;
        old.onFast = null;
        this.sendTo(old, { t: 'replaced' });
        window.setTimeout(() => old.close(), 400);
      }
    }

    const s = seat;
    s.link = link;
    s.offlineSince = null;
    link.onMessage = (raw) => this.handleSeatMessage(s, link, raw as ScreenToHost);
    link.onFast = (view) => this.onFast?.(s.slot, view);
    link.onClose = () => {
      if (s.link !== link) return;
      s.link = null;
      s.offlineSince = Date.now();
      s.controller = false;
      s.ctrlRtt = -1;
      this.onPlayerDown?.(s.slot);
      this.changed();
    };

    this.sendTo(link, { t: 'welcome', slot: s.slot, state: this.state(), build: BUILD_ID });
    if (isNew) this.onSeatsChanged?.();
    this.onPlayerLink?.(s.slot);
    this.changed();
  }

  private handleSeatMessage(seat: Seat, link: Link, msg: ScreenToHost): void {
    if (seat.link !== link) return;
    switch (msg.t) {
      case 'ready':
        seat.ready = !!msg.v;
        this.changed();
        break;
      case 'name':
        seat.name = cleanName(msg.v, seat.name);
        this.changed();
        break;
      case 'char':
        seat.character = cleanCharacter(msg.v, seat.character);
        this.changed();
        break;
      case 'look': {
        const look = cleanLook(msg.v);
        if (!sameLook(seat.look, look)) {
          seat.look = look;
          this.changed();
        }
        break;
      }
      case 'vote':
        this.castVote(seat.slot, Number(msg.id), Number(msg.v));
        break;
      case 'status': {
        const controller = !!msg.controller;
        const rtt = Number.isFinite(msg.ctrlRtt) ? Math.round(msg.ctrlRtt) : -1;
        if (seat.controller !== controller || seat.ctrlRtt !== rtt) {
          seat.controller = controller;
          seat.ctrlRtt = rtt;
          this.changed();
        }
        break;
      }
      case 'leave':
        link.onClose = null;
        this.removeSeat(seat);
        window.setTimeout(() => link.close(), 200);
        break;
      default:
        break;
    }
  }

  private removeSeat(seat: Seat): void {
    if (this.seats[seat.slot] !== seat) return;
    this.seats[seat.slot] = null;
    seat.link = null;
    if (this.cup) this.cup = resetSlot(this.cup, seat.slot);
    this.forgetStanding(seat.slot);
    this.onSeatsChanged?.();
    this.changed();
  }

  private housekeeping(): void {
    if (this.closed) return;
    if (this.phase === 'lobby') {
      const now = Date.now();
      for (const s of this.seats) {
        if (s && !s.isHost && !s.link && s.offlineSince !== null && now - s.offlineSince > LOBBY_GRACE_MS) {
          this.removeSeat(s);
        }
      }
    }
    // Regelmäßig senden, damit alle die aktuellen Ping-Werte sehen.
    this.changed();
  }

  private changed(): void {
    if (this.closed) return;
    const state = this.state();
    for (const s of this.seats) if (s?.link) this.sendTo(s.link, { t: 'lobby', state });
    this.onChange?.();
  }
}
