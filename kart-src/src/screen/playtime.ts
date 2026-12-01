// Spielzeit auf diesem Gerät: wie lange hier schon Rennen gefahren wurden (nur laufende Rennen samt Countdown) und
// wie viele bis ins Ergebnis. Steht im Speicher des Browsers (localStorage) und übersteht damit ein Neuladen der Seite;
// im privaten Modus oder bei gelöschten Website-Daten fängt sie neu an. Nichts davon verlässt das Gerät.

const KEY = 'kart.playtime';
/** So oft (Sekunden Spielzeit) wird zwischengespeichert – dazu beim Verlassen der Seite. */
const SAVE_EVERY = 10;

interface Stored {
  /** Gespielte Sekunden. */
  sec: number;
  /** Rennen bis ins Ergebnis. */
  races: number;
}

/** Gespeicherter Stand (fehlt er oder ist er kaputt: null). */
function load(): Stored | null {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Stored> | null;
    if (raw && Number.isFinite(raw.sec) && Number.isFinite(raw.races)) return { sec: Math.max(0, raw.sec!), races: Math.max(0, Math.floor(raw.races!)) };
  } catch {
    // (Kein Speicher.)
  }
  return null;
}

/**
 * Gezählt wird, was seit dem letzten Speichern dazukam; beim Speichern kommt das auf den gespeicherten Stand obendrauf.
 * So zählen auch zwei offene Tabs richtig zusammen, und ein Tab, der nichts gespielt hat, überschreibt nichts.
 */
export class PlayTime {
  private sec = 0;
  private races = 0;
  /** Ohne Speicher: der Stand dieser Sitzung. */
  private local: Stored = { sec: 0, races: 0 };

  constructor() {
    const flush = (): void => this.save();
    addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flush();
    });
  }

  /** dt Sekunden gespielt (nur aufrufen, solange ein Rennen läuft und die Seite sichtbar ist). */
  add(dt: number): void {
    if (!(dt > 0)) return;
    this.sec += dt;
    if (this.sec >= SAVE_EVERY) this.save();
  }

  /** Ein Rennen ist zu Ende gefahren (Ergebnisliste). */
  raceDone(): void {
    this.races++;
    this.save();
  }

  /** Text für die Startseite, z. B. „3 Std. 12 Min. · 41 Rennen“ (leer, solange noch nichts gespielt wurde). */
  text(): string {
    const st = load() ?? this.local;
    const total = st.sec + this.sec;
    const races = st.races + this.races;
    if (total < 1 && races === 0) return '';
    const min = Math.floor(total / 60);
    const h = Math.floor(min / 60);
    const time = h > 0 ? `${h} Std. ${min % 60} Min.` : min > 0 ? `${min} Min.` : `${Math.floor(total)} Sek.`;
    return `${time} · ${races === 1 ? '1 Rennen' : `${races} Rennen`}`;
  }

  private save(): void {
    if (this.sec <= 0 && this.races === 0) return;
    const st = load() ?? this.local;
    const next: Stored = { sec: Math.round((st.sec + this.sec) * 10) / 10, races: st.races + this.races };
    this.local = next;
    this.sec = 0;
    this.races = 0;
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // (Speicher voll oder gesperrt: weiterzählen, nur nicht festhalten.)
    }
  }
}
