// Rechenzeit des Autopiloten je Tick, angepasst an die Bildrate dieses Geräts: Mehr Rechenzeit heißt eine breitere Suche
// und damit ein besserer Plan (im Messlauf: doppelte Rechenzeit gut 10 % mehr Vorsprung). Läuft das Bild flüssig, darf
// der Autopilot langsam mehr rechnen (bis MAX_MS); wird es zäh, nimmt er sofort zurück – aber nie unter die übliche
// Rechenzeit (MIN_MS): Ruckelt ein Gerät auch ohne ihn, hülfe weniger Rechnen dem Bild nicht, nur dem Plan schadete es.

const BASE_MS = 3;
const MIN_MS = BASE_MS;
const MAX_MS = 8;
/** So viel mehr je flüssigem Bild (ms) – von 3 auf 8 ms in gut vier Sekunden. */
const UP = 0.02;
/** Um diesen Faktor weniger je zähem Bild. */
const DOWN = 0.85;

export class AutoBudget {
  ms = BASE_MS;
  /** Kürzester Bildabstand der letzten Zeit (die Bildwiederholrate des Bildschirms) und der geglättete jetzige. */
  private best = Infinity;
  private avg = 0;

  /** Ein Bild ist fertig, interval ms nach dem vorigen; active = der Autopilot rechnet gerade (nur dann wird angepasst). */
  frame(interval: number, active: boolean): number {
    if (!(interval > 0) || interval > 250) return this.ms;
    // (Der kürzeste Abstand vergisst sich langsam – falls der Bildschirm gewechselt wird.)
    this.best = Math.min(this.best * 1.001, interval);
    this.avg = this.avg > 0 ? this.avg * 0.9 + interval * 0.1 : interval;
    if (!active) return this.ms;
    const smooth = interval <= this.best * 1.25 + 1 && this.avg <= this.best * 1.12 + 0.5;
    this.ms = smooth ? Math.min(MAX_MS, this.ms + UP) : Math.max(MIN_MS, this.ms * DOWN);
    return this.ms;
  }
}
