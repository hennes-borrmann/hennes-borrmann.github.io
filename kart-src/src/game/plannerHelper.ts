// Anbindung der Hilfssuche im Web Worker (plannerWorker.ts) für den Autopiloten des eigenen Fahrers. Ein Worker für die
// ganze Seite; Nachrichten gehen gebündelt einmal je Tick hinüber, zurück zählt nur der neueste Vorschlag.

import type { HelpMsg, HelpSuggestion, PlanHelper } from './planner';

class WorkerHelper implements PlanHelper {
  private readonly worker: Worker;
  private batch: HelpMsg[] = [];
  private latest: HelpSuggestion | null = null;

  constructor() {
    this.worker = new Worker(new URL('./plannerWorker.ts', import.meta.url), { type: 'module' });
    this.worker.onmessage = (e: MessageEvent<HelpSuggestion>): void => {
      this.latest = e.data;
    };
    this.worker.onerror = (): void => {
      broken = true;
    };
  }

  post(m: HelpMsg): void {
    if (this.batch.length === 0) queueMicrotask(() => this.send());
    this.batch.push(m);
  }

  poll(): HelpSuggestion | null {
    const s = this.latest;
    this.latest = null;
    return s;
  }

  private send(): void {
    const b = this.batch;
    this.batch = [];
    if (b.length > 0) this.worker.postMessage(b);
  }
}

let shared: WorkerHelper | null = null;
let broken = false;

/** Die Hilfssuche für den eigenen Fahrer – oder null, wo es keine Web Worker gibt (Tests, sehr alte Browser). */
export function plannerHelper(): PlanHelper | null {
  if (broken || typeof Worker === 'undefined' || typeof window === 'undefined') return null;
  // Vorerst nur mit ?help=1: Im Messlauf machten die Vorschläge einer sehr starken Hilfssuche den Plan schlechter (die
  // Ursache wird noch gesucht) – ohne sie bessert der Autopilot selbst nach, und das bringt mehr.
  if (!new URLSearchParams(location.search).has('help')) return null;
  try {
    shared ??= new WorkerHelper();
    return shared;
  } catch {
    broken = true;
    return null;
  }
}
