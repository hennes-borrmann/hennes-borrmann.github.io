// Rennen aus Sicht eines Bildschirms, der nicht Host ist.
//
// Eigenes Kart: Vorhersage. Jede Eingabe wird sofort lokal ausgeführt und
// nummeriert an den Host geschickt. Kommt ein Snapshot, setzen wir auf den
// Stand des Hosts zurück und spielen alle Eingaben erneut ab, die er noch
// nicht verarbeitet hat (Reconciliation). Weicht das Ergebnis von der
// bisherigen Vorhersage ab – etwa nach einem Rempler oder Treffer, den nur der
// Host kennt –, wird der Unterschied nicht als Sprung gezeigt, sondern über
// kurze Zeit ausgeblendet.
//
// Alles andere (fremde Karts, Kisten, Reifen, Ölflecken, Kreisel, Rauch, Rennstand) kommt vom
// Host und wird nur dargestellt; fremde Karts leicht in der Vergangenheit
// interpoliert (interp.ts).

import {
  CMD_REDUNDANCY,
  RACE_COUNTDOWN,
  RACE_RUNNING,
  encodeCmds,
  type FxKind,
  type Snapshot,
  type SnapshotKart,
  type SnapshotThing,
} from '../net/protocol';
import type { BotContext } from './ai';
import { plannerHelper } from './plannerHelper';
import { SPRING_PERFECT } from './mechanics';
import { AutoPilot, autoPath, obstacles } from './planner';
import { EntityInterp, lerpState } from './interp';
import {
  DT,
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
  EV_WALL,
  TICK_RATE,
  copyState,
  newState,
  stepKart,
  type Cmd,
  type KartState,
  type StepEnv,
} from './sim';
import { TRACK } from './track';
import { MOD_NONE, MOD_ROBIN, MOD_WHEEL, WHEEL_EVERY, activeMod, cleanMod, robinFactor } from './mods';
import type { GameView, RaceView, RenderEntity, Standing } from './view';

/** Uhrenabgleich: so viele der jüngsten Stände zählen (45 = anderthalb Sekunden bei 30 Ständen je Sekunde). */
const OFFSET_WINDOW = 45;

/** Abspielverzögerung fremder Fahrzeuge (Sekunden). */
export const CLIENT_INTERP_DELAY = 0.085;
/** Über diese Zeit klingt ein Vorhersagefehler in der Darstellung ab. */
const ERROR_FADE = 0.1;
/** Größere Abweichungen werden nicht ausgeblendet, sondern sofort übernommen. */
const SNAP_DISTANCE = 6;
const MAX_PENDING = 180;

interface Pending {
  seq: number;
  cmd: Cmd;
  /** Durfte das Kart bei dieser Eingabe fahren? Muss beim erneuten Abspielen gleich bleiben. */
  canDrive: boolean;
  /** Rennzeit dieses Schritts (Ticks seit "Los") – der Host rechnet ihn mit derselben nach. */
  time: number;
}

interface Remote {
  interp: EntityInterp;
  info: SnapshotKart;
}

function wrapAngle(a: number): number {
  if (a > Math.PI) return a - 2 * Math.PI;
  if (a < -Math.PI) return a + 2 * Math.PI;
  return a;
}

/** Autopilot: so viel Rechenzeit (ms je Tick) bekommt die Suche des Planers auf diesem Gerät. */
const AUTO_BUDGET_MS = 3;

export class ClientGame implements GameView {
  /** Rechenzeit des Autopiloten je Tick (ms; die App passt sie an die Bildrate an – siehe autoBudget.ts). */
  autoBudgetMs = AUTO_BUDGET_MS;

  /** Hat der Host uns schon einen Stand geschickt? Vorher wird nichts gesendet. */
  ready = false;
  readonly stats = {
    snapshots: 0,
    /** Größe der letzten Korrektur in Metern. */
    lastCorrection: 0,
    /** Größte Korrektur seit dem letzten Abruf. */
    peakCorrection: 0,
    pending: 0,
    underruns: 0,
  };
  /** Sofort spürbare Ereignisse des eigenen Karts (aus der Vorhersage). */
  onFx: ((kind: FxKind) => void) | null = null;

  private seq = 0;
  private pending: Pending[] = [];
  private readonly predicted = newState();
  /** Autopilot (Item): Planer und Fahrer – rechnet auf diesem Gerät. */
  private autoPilot: AutoPilot | null = null;
  private readonly prev = newState();
  private readonly replay = newState();
  private readonly scratch = newState();
  private readonly env: StepEnv = { canDrive: false, speedFactor: 1, time: 0, mod: MOD_NONE };
  /** Modifikation der Spezialrunde und ihr Zustand beim Host (aus dem Snapshot). */
  private mod = MOD_NONE;
  private modA = 0;
  private modB = 0;
  /** Rennzeit (Ticks) des Snapshots, aus dem modA und modB stammen. */
  private modTime = 0;
  /** Karts im Rennen (Robin Hood rechnet das Tempo nach dem Platz unter ihnen). */
  private kartCount = 1;
  /**
   * Rennzeit des letzten eigenen Schritts. Sie zählt mit jedem Schritt um eins
   * weiter und wird nur sanft nachgeführt, wenn die Uhr des Hosts davonläuft –
   * so springt der Verkehr nicht.
   */
  private envTime = Number.NaN;
  private lastTickAt = 0;
  private readonly err = { x: 0, y: 0, z: 0, h: 0 };
  private readonly remotes = new Map<number, Remote>();
  private own: SnapshotKart | null = null;
  private lastSnapTick = -1;
  private hardSync = true;

  private raceId = -1;
  private phase = RACE_COUNTDOWN;
  private goTick = 0;
  private laps = 0;
  private boxes = 0;
  private thingList: SnapshotThing[] = [];
  private thingsAt = 0;
  /** Der Host fährt auf einer anderen Strecke als hier geladen (Index) – sonst -1. */
  wrongTrack = -1;
  /** Abbildung eigene Zeit → Host-Tick, bestimmt vom am wenigsten verspäteten Snapshot. */
  private clockOffset = Number.NaN;
  /**
   * Uhrenabgleich: Versatz (Host-Tick · DT − Ankunftszeit) der jüngsten Stände.
   * Der größte davon gehört zum am wenigsten verspäteten Stand – das ist der Bezug.
   * Ein gleitendes Fenster statt eines ewigen Bestwerts, weil die Rennuhr des Hosts
   * Zeit verlieren kann (ein Hänger über 250 ms wird dort nicht ganz nachgeholt):
   * dann müssen die alten, nun zu großen Werte nach kurzer Zeit herausfallen.
   */
  private readonly offsets = new Float64Array(OFFSET_WINDOW).fill(Number.NaN);
  private offsetAt = 0;
  private couldDrive = false;

  /**
   * @param rttMs liefert die aktuelle Umlaufzeit zum Host – nötig, um den
   *              Countdown zeitgleich mit dem Host anzuzeigen.
   */
  /** @param mod Modifikation der Spezialrunde laut Lobby – jeder Snapshot bestätigt oder ersetzt sie. */
  constructor(
    readonly localSlot: number,
    private readonly rttMs: () => number,
    mod = MOD_NONE,
  ) {
    this.setMod(mod);
  }

  private setMod(mod: number): void {
    this.mod = cleanMod(mod);
    this.env.mod = this.mod;
  }

  /**
   * Die Modifikation, die zur Rennzeit time wirkt. Beim Glücksrad sagt der Snapshot, worauf es steht und was als Nächstes
   * kommt – das eigene Kart ist dem Host voraus und dreht zur vollen Zeit schon selbst weiter.
   */
  private modAt(time: number): number {
    if (this.mod !== MOD_WHEEL) return this.mod;
    const turned = Math.floor(time / WHEEL_EVERY) > Math.floor(this.modTime / WHEEL_EVERY);
    return activeMod(this.mod, turned ? this.modB : this.modA);
  }

  /** Robin Hood: Tempo nach dem eigenen Platz (wie ihn der Host zuletzt gemeldet hat). */
  private speedFactor(): number {
    return this.env.mod === MOD_ROBIN && this.own ? robinFactor(this.own.place, this.kartCount) : 1;
  }

  /** Nach einem Verbindungsabbruch: nächsten Snapshot ohne Abgleich übernehmen. */
  resync(): void {
    this.hardSync = true;
    this.lastSnapTick = -1;
    this.pending = [];
    this.clockOffset = Number.NaN;
    this.offsets.fill(Number.NaN);
    // Bis der Host wieder einen Stand geschickt hat, gibt es keinen Zeitbezug:
    // nichts vorhersagen und nichts senden (sonst gingen Eingaben mit falscher Rennzeit hinaus).
    this.ready = false;
    this.envTime = Number.NaN;
  }

  /** Geschätzter Host-Tick zum Zeitpunkt, an dem der Snapshot von "jetzt" beim Host losging. */
  private hostTick(nowSec: number): number {
    return Number.isNaN(this.clockOffset) ? 0 : (nowSec + this.clockOffset) * TICK_RATE;
  }

  private rttTicks(): number {
    const rtt = this.rttMs();
    return rtt > 0 ? Math.min(rtt, 500) * 0.06 : 0;
  }

  /**
   * Darf das eigene Kart fahren? Maßgeblich ist, was beim Host gilt, wenn die
   * Eingabe von jetzt dort ankommt – also eine Umlaufzeit nach dem Stand, den
   * wir vom Host kennen.
   */
  localCanDrive(nowSec: number): boolean {
    if (!this.own || this.own.finished) return false;
    if (this.phase === RACE_RUNNING) return true;
    if (this.phase === RACE_COUNTDOWN) return this.hostTick(nowSec) + this.rttTicks() >= this.goTick;
    return false;
  }

  /** Ein Simulationsschritt mit der aktuellen Eingabe. Liefert das Paket für den Host. */
  tick(cmd: Cmd, nowSec: number): ArrayBuffer | null {
    if (!this.ready) return null;
    const canDrive = this.localCanDrive(nowSec);
    if (canDrive && !this.couldDrive && this.phase === RACE_COUNTDOWN) this.onFx?.('go');
    this.couldDrive = canDrive;

    // Rennzeit, zu der diese Eingabe beim Host ankommt: sein bekannter Stand plus eine Umlaufzeit.
    const target = Math.round(this.hostTick(nowSec) + this.rttTicks()) - this.goTick;
    const next = this.envTime + 1;
    const off = target - next;
    this.envTime = Number.isNaN(next) || Math.abs(off) > 6 ? target : off >= 2 ? next + 1 : off <= -2 ? next - 1 : next;
    this.lastTickAt = nowSec;

    // Autopilot: Lenkung, Gas, Bremse und Drift kommen aus der KI (auf diesem Gerät gerechnet, an den Host geht das Ergebnis
    // wie jede Eingabe); die Item-Taste bleibt beim Fahrer.
    if (this.predicted.auto > 0) {
      this.autoPilot ??= new AutoPilot(this.localSlot, plannerHelper());
      if (this.predicted.auto >= this.predicted.autoLen) this.autoPilot.stop();
      const others: KartState[] = [];
      for (const r of this.remotes.values()) if (!r.info.finished) others.push(r.info.state);
      const ctx: BotContext = { tick: Math.round(this.hostTick(nowSec)), time: this.envTime, place: this.own?.place ?? 1, smoke: false };
      cmd = this.autoPilot.cmd(this.predicted, others, canDrive, ctx, cmd, 1, { ms: this.autoBudgetMs }, obstacles(this.thingList), this.boxes);
    }
    this.seq++;
    this.pending.push({ seq: this.seq, cmd: { steer: cmd.steer, buttons: cmd.buttons }, canDrive, time: this.envTime });
    if (this.pending.length > MAX_PENDING) this.pending.shift();
    copyState(this.prev, this.predicted);
    this.env.canDrive = canDrive;
    this.env.time = this.envTime;
    this.env.mod = this.modAt(this.envTime);
    this.env.speedFactor = this.speedFactor();
    const ev = stepKart(this.predicted, cmd, this.env);
    if (ev & (EV_USE_BOOST | EV_TURBO | EV_PAD | EV_DRAFT)) this.onFx?.('boost');
    if (ev & (EV_HIT | EV_FLAT)) this.onFx?.('hit');
    if (ev & EV_BLOCK) this.onFx?.('block');
    if (ev & EV_WALL) this.onFx?.('wall');
    if (ev & EV_ITEM_READY) this.onFx?.('item');
    if (ev & EV_LAND) this.onFx?.('land');
    if (ev & EV_FALL) this.onFx?.('fall');
    // Trampolin: Federn spürt man – perfekt getimt wie einen Schub.
    const spring = springEvent(this.predicted);
    if (spring & SPRING_PERFECT) this.onFx?.('boost');
    else if (spring !== 0) this.onFx?.('land');

    this.stats.pending = this.pending.length;
    const recent = this.pending.slice(-CMD_REDUNDANCY);
    return encodeCmds(
      this.seq,
      recent.map((p) => p.cmd),
      recent.map((p) => p.time),
      this.raceId,
    );
  }

  autoPath(out: number[]): number[] {
    return autoPath(this.autoPilot, this.ready ? this.predicted : null, out);
  }

  onSnapshot(snap: Snapshot, nowSec: number): void {
    // Der Kanal ist ungeordnet: ältere Snapshots einfach ignorieren.
    if (snap.tick <= this.lastSnapTick) return;
    if (snap.track !== TRACK.index) {
      // Erst die richtige Strecke laden (macht die App), dann weiter.
      this.wrongTrack = snap.track;
      return;
    }
    this.wrongTrack = -1;
    this.lastSnapTick = snap.tick;
    this.stats.snapshots++;

    const offset = snap.tick * DT - nowSec;
    // Sprung der Host-Uhr um mehr als eine halbe Sekunde (langer Hänger): die alten Werte zählen sofort nicht mehr.
    if (!Number.isNaN(this.clockOffset) && offset < this.clockOffset - 0.5) this.offsets.fill(Number.NaN);
    this.offsets[this.offsetAt] = offset;
    this.offsetAt = (this.offsetAt + 1) % OFFSET_WINDOW;
    let best = offset;
    for (let i = 0; i < OFFSET_WINDOW; i++) if (this.offsets[i] > best) best = this.offsets[i];
    this.clockOffset = best;

    if (snap.raceId !== this.raceId) {
      // Neues Rennen: alles steht wieder am Start – nichts ausblenden, hart übernehmen.
      this.raceId = snap.raceId;
      this.hardSync = true;
      this.couldDrive = false;
      this.envTime = Number.NaN;
      for (const r of this.remotes.values()) r.interp.reset();
    }
    this.phase = snap.phase;
    this.goTick = snap.goTick;
    this.laps = snap.laps;
    this.boxes = snap.boxes;
    this.thingList = snap.things;
    this.thingsAt = nowSec;
    if (snap.mod !== undefined && snap.mod !== this.mod) this.setMod(snap.mod);
    this.modA = snap.modA ?? 0;
    this.modB = snap.modB ?? 0;
    this.modTime = snap.tick - snap.goTick;
    this.kartCount = Math.max(1, snap.karts.length);

    const seen = new Set<number>();
    for (const k of snap.karts) {
      seen.add(k.slot);
      if (k.slot === this.localSlot) {
        this.own = k;
        this.reconcile(k.state, k.ack);
        continue;
      }
      let r = this.remotes.get(k.slot);
      if (!r) this.remotes.set(k.slot, (r = { interp: new EntityInterp(CLIENT_INTERP_DELAY), info: k }));
      r.info = k;
      r.interp.push(k.ptick, k.state, nowSec);
    }
    for (const slot of [...this.remotes.keys()]) if (!seen.has(slot)) this.remotes.delete(slot);
  }

  // --- GameView ----------------------------------------------------------

  entities(alpha: number, nowSec: number, dtSec: number, out: RenderEntity[]): void {
    out.length = 0;
    if (this.ready && this.own) {
      const fade = Math.exp(-dtSec / ERROR_FADE);
      this.err.x *= fade;
      this.err.y *= fade;
      this.err.z *= fade;
      this.err.h *= fade;
      const s = lerpState(this.scratch, this.prev, this.predicted, alpha);
      out.push({
        ...s,
        x: s.x + this.err.x,
        y: s.y + this.err.y,
        z: s.z + this.err.z,
        heading: s.heading + this.err.h,
        slot: this.localSlot,
        bot: false,
        lap: this.own.lap,
        place: this.own.place,
        finished: this.own.finished,
      });
    }
    let underruns = 0;
    for (const [slot, r] of this.remotes) {
      if (!r.interp.sample(nowSec, dtSec, this.scratch)) continue;
      underruns += r.interp.underruns;
      out.push({ ...this.scratch, slot, bot: r.info.bot, lap: r.info.lap, place: r.info.place, finished: r.info.finished });
    }
    this.stats.underruns = underruns;
  }

  race(nowSec: number): RaceView {
    // Für die Anzeige: Host-Zeit von jetzt = bekannter Stand + halbe Umlaufzeit.
    const tick = this.hostTick(nowSec) + this.rttTicks() / 2;
    return {
      raceId: this.raceId,
      phase: this.phase,
      laps: this.laps,
      untilGo: Number.isNaN(this.clockOffset) ? 99 : (this.goTick - tick) / TICK_RATE,
      boxes: this.boxes,
      hostTick: tick,
      // Der Verkehr wird im Takt des eigenen (vorhergesagten) Karts gezeichnet.
      time: Number.isNaN(this.envTime) ? tick - this.goTick : this.envTime + Math.min(1, Math.max(0, (nowSec - this.lastTickAt) * TICK_RATE)),
      mod: this.mod,
      modA: this.modA,
      modB: this.modB,
    };
  }

  standings(): Standing[] {
    const list: Standing[] = [];
    const add = (k: SnapshotKart): void => {
      list.push({ slot: k.slot, bot: k.bot, place: k.place, lap: k.lap, finished: k.finished, finishTicks: k.finishTicks });
    };
    if (this.own) add(this.own);
    for (const r of this.remotes.values()) add(r.info);
    return list.sort((a, b) => a.place - b.place);
  }

  /** Bewegte Dinge zwischen zwei Snapshots mit ihrer Geschwindigkeit weiterrechnen. */
  things(nowSec: number): SnapshotThing[] {
    const age = Math.min(0.12, Math.max(0, nowSec - this.thingsAt));
    return this.thingList.map((t) => (t.vx === 0 && t.vz === 0 ? t : { ...t, x: t.x + t.vx * age, z: t.z + t.vz * age }));
  }

  /** Vorhergesagter eigener Zustand. */
  predictedState(): KartState {
    return this.predicted;
  }

  private reconcile(auth: KartState, ack: number): void {
    if (this.hardSync) {
      this.hardSync = false;
      this.ready = true;
      copyState(this.predicted, auth);
      copyState(this.prev, auth);
      this.pending = [];
      this.err.x = this.err.y = this.err.z = this.err.h = 0;
      return;
    }
    while (this.pending.length > 0 && this.pending[0].seq <= ack) this.pending.shift();

    const r = copyState(this.replay, auth);
    for (const p of this.pending) {
      this.env.canDrive = p.canDrive;
      this.env.time = p.time;
      this.env.mod = this.modAt(p.time);
      this.env.speedFactor = this.speedFactor();
      stepKart(r, p.cmd, this.env);
    }

    const dx = this.predicted.x - r.x;
    const dy = this.predicted.y - r.y;
    const dz = this.predicted.z - r.z;
    const dh = wrapAngle(this.predicted.heading - r.heading);
    const dist = Math.hypot(dx, dz);
    this.stats.lastCorrection = dist;
    if (dist > this.stats.peakCorrection) this.stats.peakCorrection = dist;

    // Die Darstellung bleibt, wo sie war (alter Stand = neuer Stand + Fehler),
    // und der Fehler klingt danach ab.
    this.err.x += dx;
    this.err.y += dy;
    this.err.z += dz;
    this.err.h += dh;
    this.prev.x -= dx;
    this.prev.y -= dy;
    this.prev.z -= dz;
    this.prev.heading -= dh;
    copyState(this.predicted, r);

    if (Math.hypot(this.err.x, this.err.z) > SNAP_DISTANCE) {
      this.err.x = this.err.y = this.err.z = this.err.h = 0;
      copyState(this.prev, this.predicted);
    }
  }
}
