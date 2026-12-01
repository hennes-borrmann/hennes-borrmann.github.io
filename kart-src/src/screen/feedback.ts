// Streckenbewertung: Nach jedem Rennen kann jeder Mensch am eigenen Bildschirm die Strecke mit einem Daumen bewerten
// (runter, quer, hoch). Die Bewertungen gehen an ein Google-Apps-Script, das sie als Zeile in eine Tabelle schreibt
// (tools/bewertungen-apps-script.gs, Einrichtung im README). Dessen Adresse steht in net-config.json unter "feedbackUrl" –
// eintragen geht also ohne neuen Build.
//
// Was verschickt wird: Strecke, Daumen, Platz, Zahl der Fahrer (Menschen und KI), Runden, Version des Spiels und eine
// zufällige Kennung dieses Geräts (damit sich doppelte Bewertungen erkennen lassen; sie sagt nichts über die Person).
// Keine Namen. Bis zum Versand (ohne Adresse, ohne Netz) warten die Bewertungen im Speicher des Browsers, höchstens
// QUEUE_MAX Stück, und gehen beim nächsten Start mit.

const QUEUE_KEY = 'kart.feedback.queue';
const DEVICE_KEY = 'kart.device';
const QUEUE_MAX = 200;

/** −1 Daumen runter, 0 geht so, 1 Daumen hoch. */
export type Rating = -1 | 0 | 1;

export interface FeedbackEntry {
  /** Zeitpunkt (ISO, UTC). */
  at: string;
  track: string;
  trackName: string;
  rating: Rating;
  /** Eigener Platz (1 …), 0 = unbekannt. */
  place: number;
  humans: number;
  bots: number;
  laps: number;
  /** Turnierrennen? */
  cup: boolean;
  build: string;
  device: string;
}

/** Zufällige Kennung dieses Geräts (einmal erzeugt, dann aus dem Speicher). */
function deviceId(): string {
  try {
    let id = localStorage.getItem(DEVICE_KEY);
    if (!id || !/^[a-z0-9]{8,16}$/.test(id)) {
      id = Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 12);
      localStorage.setItem(DEVICE_KEY, id);
    }
    return id;
  } catch {
    return 'ohne-speicher';
  }
}

function loadQueue(): FeedbackEntry[] {
  try {
    const q = JSON.parse(localStorage.getItem(QUEUE_KEY) ?? '[]') as unknown;
    return Array.isArray(q) ? (q as FeedbackEntry[]) : [];
  } catch {
    return [];
  }
}

function saveQueue(q: FeedbackEntry[]): void {
  try {
    if (q.length === 0) localStorage.removeItem(QUEUE_KEY);
    else localStorage.setItem(QUEUE_KEY, JSON.stringify(q.slice(-QUEUE_MAX)));
  } catch {
    // (Kein Speicher: was nicht sofort rausgeht, ist verloren.)
  }
}

export class Feedback {
  private url: Promise<string> | null = null;
  private sending = false;

  constructor(
    /** Ordner der App (dort liegt net-config.json). */
    private readonly appRoot: URL,
    private readonly build: string,
  ) {}

  /** Eine Bewertung abgeben: kommt in die Warteschlange und geht sofort raus, wenn möglich. */
  rate(e: Omit<FeedbackEntry, 'at' | 'build' | 'device'>): void {
    const q = loadQueue();
    q.push({ ...e, at: new Date().toISOString(), build: this.build, device: deviceId() });
    saveQueue(q);
    void this.flush();
  }

  /** Was noch in der Warteschlange steht, verschicken (beim Start und nach jeder Bewertung). */
  async flush(): Promise<void> {
    if (this.sending) return;
    const q = loadQueue();
    if (q.length === 0) return;
    this.sending = true;
    let sent = 0;
    try {
      const url = await this.endpoint();
      if (!url) return;
      for (const e of q) {
        // text/plain und no-cors: kein Vorab-Check (Apps Script beantwortet keinen), die Antwort bleibt unlesbar – kommt
        // der Aufruf ohne Fehler zurück, ist die Bewertung beim Server angekommen.
        await fetch(url, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(e), keepalive: true });
        sent++;
      }
    } catch {
      // (Kein Netz: der Rest beim nächsten Mal.)
    } finally {
      // (Was inzwischen dazugekommen ist, steht hinten und bleibt.)
      if (sent > 0) saveQueue(loadQueue().slice(sent));
      this.sending = false;
    }
  }

  private endpoint(): Promise<string> {
    this.url ??= fetch(new URL('net-config.json', this.appRoot).href, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : {}))
      .then((c: { feedbackUrl?: unknown }) => (typeof c.feedbackUrl === 'string' && /^https:\/\//.test(c.feedbackUrl) ? c.feedbackUrl : ''))
      .catch(() => '');
    return this.url;
  }
}
