// Spezialrunde im Turnier: In ausgelosten Rennen eines Turniers gilt eine Modifikation. Fünf der fünfundzwanzig
// stehen vor dem Rennen zur Wahl, jeder Mensch stimmt an seinem Bildschirm ab.
//
// Hier stehen die Modifikationen selbst (Nummer, Name, Beschreibung, Bild) und die Regeln der Abstimmung – ohne Netz
// und ohne Anzeige, damit sie sich für sich prüfen lassen. Was eine Modifikation im Rennen bewirkt, steht dort, wo es
// wirkt: Physik in sim.ts (über StepEnv.mod), alles, was nur der Host entscheidet, in hostGame.ts, Bild in raceScene.ts
// und kartModel.ts, die Eingabe in app.ts.

/** Keine Modifikation (gewöhnliches Rennen). */
export const MOD_NONE = 0;
/** Dickschiffe: alle riesig, Rempler werfen die anderen weit weg. */
export const MOD_GIANTS = 1;
/** Mondscheinfahrt: ein Drittel der Schwerkraft. */
export const MOD_MOON = 2;
/** Schmierseife: jeder Untergrund fährt sich wie blankes Eis. */
export const MOD_SOAP = 3;
/** Kopfsalat: Lenkung vertauscht (nur bei Menschen – die KI kennt den Trick). */
export const MOD_MIXUP = 4;
/** Bleifuß: Gas klemmt, keine Bremse. */
export const MOD_LEADFOOT = 5;
/** Raketenhagel: jede Kiste gibt eine Rakete. */
export const MOD_ROCKETS = 6;
/** Bäumchen wechsel dich: alle 15 s tauschen zwei Fahrer die Plätze. */
export const MOD_SWAP = 7;
/** Heiße Kartoffel: eine tickende Bombe, die man per Rempler weitergibt. */
export const MOD_BOMB = 8;
/** Flummi: die Karts hüpfen von selbst, Landungen federn zurück. */
export const MOD_BOUNCY = 9;
/** Flipperkasten: die Bande schleudert zurück. */
export const MOD_PINBALL = 10;
/** Leck im Tank: jedes Kart verliert alle paar Sekunden einen Ölfleck. */
export const MOD_LEAK = 11;
/** Überraschungsei: jede Kiste ist ein starkes Item – oder ein Knallfrosch. */
export const MOD_SURPRISE = 12;
/** Robin Hood: wer hinten liegt, fährt schneller; wer führt, langsamer. */
export const MOD_ROBIN = 13;
/** Wackelköpfe: riesige, wackelnde Köpfe, die beim Rempeln zuerst anstoßen und kräftig abfedern. */
export const MOD_BOBBLE = 14;
/** Kettenreaktion: ein Treffer springt auf alle in der Nähe über. */
export const MOD_CHAIN = 15;
/** Dampfwalze: hinter dem Feld rollt eine Walze, die immer schneller wird – wen sie einholt, der ist platt. */
export const MOD_ROLLER = 16;
/** Meteoritenschauer: angekündigte Einschläge auf der Strecke. */
export const MOD_METEOR = 17;
/** Orkan: angekündigte Böen schieben alle quer über die Strecke. */
export const MOD_STORM = 18;
/** Bescherung: alle zehn Sekunden bekommen alle gleichzeitig dasselbe Item. */
export const MOD_GIFT = 19;
/** Der Boden ist Lava: wer neben die Strecke kommt, verbrennt sich und wird zurückgesetzt. */
export const MOD_LAVA = 20;
/** Reise nach Jerusalem: in gleichen Abständen über das Rennen scheidet der Letzte aus, bis zwei übrig sind. */
export const MOD_CHAIRS = 21;
/** Blinde Kuh: die anderen Karts sind unsichtbar und blitzen nur kurz auf. */
export const MOD_BLIND = 22;
/** Glücksrad: alle zwanzig Sekunden gilt eine andere Modifikation. */
export const MOD_WHEEL = 23;
/** David gegen Goliath: der Führende ist winzig, der Letzte riesig. */
export const MOD_DAVID = 24;
/** Überschall: alle sind deutlich schneller. */
export const MOD_SONIC = 25;

export const MOD_COUNT = 25;
/** So viele Modifikationen stehen bei einer Abstimmung zur Wahl. */
export const VOTE_OPTIONS = 5;

// --- Werte, die Physik und Host teilen --------------------------------------------------------------------------------

/** Mondscheinfahrt: Faktor auf die Schwerkraft. */
export const MOON_GRAVITY = 0.34;
/** Dickschiffe: Faktor auf den Stoß beim Rempeln, dazu ein Satz in die Luft (m/s). */
export const GIANT_PUSH = 3.2;
export const GIANT_POP = 6.5;
/** Flummi: ein Hüpfer alle so viele Ticks (je Figur versetzt), so schnell nach oben (m/s), Landungen federn mit diesem Anteil zurück. */
export const BOUNCE_EVERY = 54;
export const BOUNCE_UP = 6.4;
export const BOUNCE_BACK = 0.55;
/** Flipperkasten: so schnell (m/s) schleudert die Bande mindestens zurück, und so viel des Aufpralls kommt dazu. */
export const PINBALL_KICK = 11;
export const PINBALL_GAIN = 1.25;
/** Bäumchen wechsel dich: Abstand zwischen zwei Tauschen und Vorwarnzeit (Ticks). */
export const SWAP_EVERY = 900;
export const SWAP_WARN = 180;
/** Heiße Kartoffel: Zündschnur (Ticks), Pause nach dem Knall, Sperre gegen sofortiges Zurückgeben. */
export const BOMB_FUSE = 1080;
export const BOMB_REST = 150;
export const BOMB_PASS_LOCK = 50;
/** Leck im Tank: alle so viele Ticks ein Ölfleck je Kart. */
export const LEAK_EVERY = 270;
/** Überraschungsei: Anteil der Kisten, die knallen statt etwas zu geben. */
export const SURPRISE_DUD = 0.4;
/** Kettenreaktion: so weit (m) springt ein Treffer über, nach so vielen Ticks, und so lange ist ein Kart danach sicher. */
export const CHAIN_RANGE = 11;
export const CHAIN_DELAY = 14;
export const CHAIN_LOCK = 100;

/** Wackelköpfe: Die Köpfe stoßen schon aneinander, bevor sich die Karts berühren (Meter), und federn kräftig ab. */
export const BOBBLE_REACH = 0.55;
export const BOBBLE_PUSH = 1.9;
export const BOBBLE_POP = 3.2;

/** Dampfwalze: so lange nach „Los“ (Ticks) setzt sie sich in Bewegung, so weit hinter dem letzten Kart (m) steht sie. */
export const ROLLER_DELAY = 180;
export const ROLLER_BACK = 34;
/** Dampfwalze: Anfangstempo (m/s), Zunahme (m/s²), Höchsttempo; liegt sie weiter als ROLLER_CATCHUP hinter dem letzten
 * Kart, holt sie mit ROLLER_RUSH-fachem Tempo auf (sie soll immer im Nacken sitzen). */
export const ROLLER_V0 = 12.5;
export const ROLLER_ACCEL = 0.13;
export const ROLLER_VMAX = 27.5;
export const ROLLER_CATCHUP = 130;
export const ROLLER_RUSH = 1.7;
/** Dampfwalze: Walze vorn – so weit (m) vor und hinter ihrer Mitte wird geplättet, so hoch reicht sie. */
export const ROLLER_FRONT = 2.2;
export const ROLLER_REAR = 3.4;
export const ROLLER_HEIGHT = 3.2;
/** Dampfwalze, übers Netz: Weg in Viertelmetern, um ROLLER_WIRE_OFFSET verschoben (passt in 16 Bit). */
const ROLLER_WIRE_OFFSET = 512;

export function rollerToWire(dist: number): { a: number; b: number } {
  const v = Math.max(0, Math.min(0xffff, Math.round((dist + ROLLER_WIRE_OFFSET) * 4)));
  return { a: v & 0xff, b: (v >> 8) & 0xff };
}

export function rollerFromWire(a: number, b: number): number {
  return ((a & 0xff) | ((b & 0xff) << 8)) / 4 - ROLLER_WIRE_OFFSET;
}

/** Dampfwalze: Grundtempo zur Rennzeit time (Ticks). */
export function rollerSpeed(time: number): number {
  const sec = Math.max(0, time - ROLLER_DELAY) / 60;
  return Math.min(ROLLER_VMAX, ROLLER_V0 + ROLLER_ACCEL * sec);
}

/** Meteoritenschauer: so oft (Ticks) fällt einer, so lange warnt der Kreis vorher, so weit (m) reicht der Einschlag. */
export const METEOR_FIRST = 150;
export const METEOR_EVERY = 38;
export const METEOR_FALL = 84;
export const METEOR_RADIUS = 3.4;
/** So lange (Ticks) nach dem Einschlag bleibt der Krater als Ding bestehen (für Rauch und Glut). */
export const METEOR_AFTER = 50;
/** So weit voraus (Sekunden bei der aktuellen Fahrt) zielt der Meteorit auf ein Kart. */
export const METEOR_LEAD = 1.35;

/** Orkan: erste Böe, Abstand, Vorwarnung, Dauer, An- und Abschwellen (alles Ticks) und Schub quer (m/s). */
export const STORM_FIRST = 300;
export const STORM_PERIOD = 600;
export const STORM_WARN = 150;
export const STORM_ON = 210;
export const STORM_RISE = 30;
export const STORM_PUSH = 7.2;
/** In der Luft schiebt der Sturm stärker. */
export const STORM_AIR = 1.4;

/** Orkan: Nummer der Böe, die zur Rennzeit time weht oder als nächste kommt (−1 = noch keine). */
function gustIndex(time: number): number {
  if (time < STORM_FIRST - STORM_WARN) return -1;
  return Math.max(0, Math.floor((time - STORM_FIRST + STORM_WARN) / STORM_PERIOD));
}

/** Orkan: Richtungen der bisher gefragten Böen (wächst bei Bedarf). */
const GUST_DIRS: number[] = [];

/** Orkan: Richtung der Böe i (+1 = nach rechts, −1 = nach links) – mal so, mal so, nie dreimal gleich. */
export function gustDir(i: number): number {
  if (i < 0) return 1;
  while (GUST_DIRS.length <= i) {
    const n = GUST_DIRS.length;
    const h = (Math.imul(n + 7, 2654435761) >>> 0) % 997;
    let d = h % 2 === 0 ? 1 : -1;
    if (n >= 2 && GUST_DIRS[n - 1] === GUST_DIRS[n - 2]) d = -GUST_DIRS[n - 1];
    GUST_DIRS.push(d);
  }
  return GUST_DIRS[i];
}

/**
 * Orkan zur Rennzeit time: Richtung, Stärke (0 … 1, weht gerade) und Vorwarnung (0 … 1, kommt gleich). Dieselbe Rechnung
 * für Physik, KI, Bild und Anzeige.
 */
export function stormAt(time: number): { dir: number; k: number; warn: number } {
  const i = gustIndex(time);
  if (i < 0) return { dir: 1, k: 0, warn: 0 };
  const start = STORM_FIRST + i * STORM_PERIOD;
  const dir = gustDir(i);
  if (time < start) return { dir, k: 0, warn: 1 - (start - time) / STORM_WARN };
  const u = time - start;
  if (u >= STORM_ON) return { dir, k: 0, warn: 0 };
  const k = Math.min(1, u / STORM_RISE, (STORM_ON - u) / STORM_RISE);
  return { dir, k, warn: 0 };
}

/** Orkan: Schub quer zur Fahrbahn (m/s, nach rechts positiv). */
export function stormPush(time: number): number {
  const st = stormAt(time);
  return st.k > 0 ? STORM_PUSH * st.k * st.dir : 0;
}

/** Bescherung: erste Gabe und Abstand (Ticks). */
export const GIFT_FIRST = 300;
export const GIFT_EVERY = 600;

/** Bescherung: Rennzeit (Ticks) der nächsten Gabe. */
export function nextGiftAt(time: number): number {
  if (time < GIFT_FIRST) return GIFT_FIRST;
  return GIFT_FIRST + (Math.floor((time - GIFT_FIRST) / GIFT_EVERY) + 1) * GIFT_EVERY;
}

/** Der Boden ist Lava: so weit (m) über den Rand der Fahrbahn hinaus darf ein Kart, bevor es verbrennt. */
export const LAVA_EDGE = 0.9;

/** Blinde Kuh: alle BLIND_EVERY Ticks blitzen die anderen für BLIND_SHOW Ticks auf. */
export const BLIND_EVERY = 180;
export const BLIND_SHOW = 34;

/** Blinde Kuh: wie sichtbar die anderen Karts zur Rennzeit time sind (0 … 1, mit kurzem Ein- und Ausblenden). */
export function blindSeen(time: number): number {
  if (time <= 0) return 1;
  const u = time % BLIND_EVERY;
  if (u >= BLIND_SHOW) return 0;
  return Math.min(1, u / 5, (BLIND_SHOW - u) / 8);
}

/** Glücksrad: so lange (Ticks) gilt eine Modifikation, so lange vorher wird die nächste angesagt. */
export const WHEEL_EVERY = 1200;
export const WHEEL_WARN = 180;

/**
 * Glücksrad: die Modifikationen, die es drehen kann. Nicht dabei sind die, die ein eigenes Gedächtnis über längere Zeit
 * brauchen (Bombe, Platztausch, Walze, Ausscheiden) – und das Rad selbst.
 */
export const WHEEL_MODS: readonly number[] = [
  MOD_GIANTS,
  MOD_MOON,
  MOD_SOAP,
  MOD_MIXUP,
  MOD_LEADFOOT,
  MOD_ROCKETS,
  MOD_BOUNCY,
  MOD_PINBALL,
  MOD_LEAK,
  MOD_SURPRISE,
  MOD_ROBIN,
  MOD_BOBBLE,
  MOD_CHAIN,
  MOD_METEOR,
  MOD_STORM,
  MOD_GIFT,
  MOD_LAVA,
  MOD_BLIND,
  MOD_DAVID,
  MOD_SONIC,
];

/** Glücksrad: Rennzeit (Ticks) des nächsten Wechsels. */
export function nextWheelAt(time: number): number {
  return (Math.floor(Math.max(0, time) / WHEEL_EVERY) + 1) * WHEEL_EVERY;
}

/**
 * Die Modifikation, die gerade wirkt: beim Glücksrad die, auf der es steht (modA im Snapshot), sonst die gewählte.
 */
export function activeMod(mod: number, modA: number): number {
  if (mod !== MOD_WHEEL) return mod;
  return WHEEL_MODS.includes(modA) ? modA : MOD_NONE;
}

/**
 * Reise nach Jerusalem: Weg des Führenden (Abschnitte über Runden), bei dem der i-te Pfiff ertönt (i ab 1) – bei `outs`
 * Ausscheidenden über das ganze Rennen gleichmäßig verteilt, der letzte Pfiff also vor der Ziellinie.
 */
export function chairsMark(i: number, outs: number, laps: number, n: number): number {
  return (i / (outs + 1)) * laps * n;
}

/** Reise nach Jerusalem: Weg bis zum nächsten Pfiff in der Leitung (1/4 m, 1..255; 0 = es pfeift nicht mehr). */
export function chairsToWire(metres: number | null): number {
  return metres === null ? 0 : Math.max(1, Math.min(255, Math.ceil(metres / 4)));
}

/** David gegen Goliath: so lange (Ticks) bleibt eine Größe mindestens, bevor ein Platzwechsel sie ändert. */
export const DAVID_HOLD = 120;

/** Überschall: Faktor auf Höchsttempo und Schub, und auf die Beschleunigung. */
export const SONIC_SPEED = 1.3;
export const SONIC_ACCEL = 1.45;

/** Wann (Rennzeit in Ticks) der nächste Platztausch fällig ist – für die Vorwarnung auf allen Bildschirmen. */
export function nextSwapAt(time: number): number {
  return (Math.floor(Math.max(0, time) / SWAP_EVERY) + 1) * SWAP_EVERY;
}

/** Flummi: hüpft ein Kart dieser Figur in diesem Tick? (Rennzeit in Ticks; die Figuren hüpfen versetzt.) */
export function bounceNow(time: number, char: number): boolean {
  return time > 0 && (time + char * 13) % BOUNCE_EVERY === 0;
}

/** Robin Hood: Faktor aufs Höchsttempo nach dem Platz (1 = vorn … count = hinten). */
export function robinFactor(place: number, count: number): number {
  if (count <= 1 || place < 1) return 1;
  const k = (Math.min(place, count) - 1) / (count - 1);
  return 0.86 + k * 0.3;
}

// --- Beschreibungen ---------------------------------------------------------------------------------------------------

export interface ModDef {
  id: number;
  name: string;
  /** Ein Satz, was passiert. */
  text: string;
  /** Kurz für die Anzeige im Rennen. */
  short: string;
  /** Bild der Karte (SVG-Inhalt, viewBox 0 0 64 64). */
  icon: string;
}

const INK = '#16131c';
const s = (d: string, fill = 'none', w = 3.2): string =>
  `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;

export const MODS: readonly ModDef[] = [
  { id: MOD_NONE, name: 'Normal', text: 'Ein gewöhnliches Rennen.', short: 'Normal', icon: '' },
  {
    id: MOD_GIANTS,
    name: 'Dickschiffe',
    text: 'Alle Karts sind riesig. Ein Rempler schickt die anderen auf Reisen.',
    short: 'Alle riesig, Rempler werfen weit',
    icon:
      s('M8 44h48l-4-12H14z', '#ff8a3d') +
      s('M18 32l4-9h18l5 9', '#ffd23f') +
      `<circle cx="18" cy="47" r="7" fill="${INK}"/><circle cx="46" cy="47" r="7" fill="${INK}"/>` +
      s('M52 16l6-6M56 22h6M46 12l2-7', 'none', 3),
  },
  {
    id: MOD_MOON,
    name: 'Mondscheinfahrt',
    text: 'Ein Drittel der Schwerkraft. Jede Kuppe wird zur Schanze.',
    short: 'Kaum Schwerkraft',
    icon: s('M40 8a22 22 0 1 0 16 30A18 18 0 0 1 40 8z', '#f3e9b8') + s('M14 56c8-4 18-4 26 0', 'none', 3) + `<circle cx="30" cy="30" r="3" fill="${INK}"/>`,
  },
  {
    id: MOD_SOAP,
    name: 'Schmierseife',
    text: 'Die ganze Strecke ist spiegelglatt. Bremsen ist eher eine Bitte.',
    short: 'Alles spiegelglatt',
    icon: s('M12 40c0-10 8-18 20-18s20 8 20 18-8 14-20 14-20-4-20-14z', '#9fe6ff') + s('M20 14a5 5 0 1 0 0.1 0M44 10a3 3 0 1 0 0.1 0M52 22a4 4 0 1 0 0.1 0', '#ffffff', 2.4) + s('M22 40h20', 'none', 3),
  },
  {
    id: MOD_MIXUP,
    name: 'Kopfsalat',
    text: 'Links ist rechts und rechts ist links. Die KI kennt den Trick.',
    short: 'Lenkung vertauscht',
    icon: s('M10 22h36l-8-8M54 42H18l8 8', 'none', 4) + s('M46 22l-8 8M18 42l8-8', 'none', 4),
  },
  {
    id: MOD_LEADFOOT,
    name: 'Bleifuß',
    text: 'Das Gas klemmt, die Bremse fehlt. Kurven sind Verhandlungssache.',
    short: 'Gas klemmt, keine Bremse',
    icon: s('M18 10h20v26l14 8v10H14V40l4-4z', '#9aa3ad') + s('M14 48h38', 'none', 3) + s('M24 18h8M24 26h8', 'none', 3),
  },
  {
    id: MOD_ROCKETS,
    name: 'Raketenhagel',
    text: 'Jede Kiste enthält eine Rakete. Wirklich jede.',
    short: 'Nur Raketen',
    icon: s('M32 6c9 8 12 20 8 34H24c-4-14-1-26 8-34z', '#ff5a4e') + s('M24 34l-8 10h8M40 34l8 10h-8', '#ffd23f') + `<circle cx="32" cy="22" r="4" fill="#9fe6ff" stroke="${INK}" stroke-width="2.6"/>` + s('M28 48l4 10 4-10', '#ffb347'),
  },
  {
    id: MOD_SWAP,
    name: 'Bäumchen wechsel dich',
    text: 'Alle 15 Sekunden tauschen zwei Fahrer ihre Plätze – mitten in der Fahrt.',
    short: 'Platztausch alle 15 s',
    icon: s('M14 24a18 18 0 0 1 32-8l4-6v14H36l6-5a12 12 0 0 0-22 5z', '#45d6a0') + s('M50 40a18 18 0 0 1-32 8l-4 6V40h14l-6 5a12 12 0 0 0 22-5z', '#ffd23f'),
  },
  {
    id: MOD_BOMB,
    name: 'Heiße Kartoffel',
    text: 'Eine Bombe tickt. Wer sie hat, rempelt sie weiter – bevor es knallt.',
    short: 'Bombe per Rempler weitergeben',
    icon: `<circle cx="28" cy="38" r="17" fill="#2b2f36" stroke="${INK}" stroke-width="3.2"/>` + s('M38 22l6-6', 'none', 4) + s('M44 16c4-6 10-4 12-8', 'none', 2.6) + s('M54 4l2 4 4 1-3 3 1 4-4-2-3 2v-4l-3-3 4-1z', '#ffd23f', 2) + `<circle cx="22" cy="32" r="4" fill="#ffffff" opacity="0.6"/>`,
  },
  {
    id: MOD_BOUNCY,
    name: 'Flummi',
    text: 'Die Karts hüpfen von selbst. Ununterbrochen.',
    short: 'Alle hüpfen',
    icon: `<circle cx="32" cy="22" r="12" fill="#ff7ad9" stroke="${INK}" stroke-width="3.2"/>` + s('M14 56h36', 'none', 3) + s('M20 46c4-4 8-4 12 0M32 46c4-4 8-4 12 0', 'none', 2.4) + `<circle cx="28" cy="18" r="3" fill="#ffffff"/>`,
  },
  {
    id: MOD_PINBALL,
    name: 'Flipperkasten',
    text: 'Die Bande federt. Wer sie berührt, fliegt mit Schwung zurück.',
    short: 'Die Bande schleudert zurück',
    icon: s('M10 10v44M54 10v44', 'none', 5) + `<circle cx="32" cy="26" r="8" fill="#c9d2dc" stroke="${INK}" stroke-width="3.2"/>` + s('M14 50l14-6M50 50l-14-6', '#ffd23f', 4) + s('M40 18l8-6M24 18l-8-6', 'none', 2.4),
  },
  {
    id: MOD_LEAK,
    name: 'Leck im Tank',
    text: 'Jedes Kart verliert alle paar Sekunden einen Ölfleck. Für alle.',
    short: 'Alle verlieren Öl',
    icon: s('M14 22h30v20H14z', '#c0473f') + s('M44 28h6v8h-6', '#c0473f') + s('M22 22v-6h12v6', 'none', 3) + s('M28 46c-3 5-4 7-4 9a4 4 0 0 0 8 0c0-2-1-4-4-9z', '#2b2f36', 2.6) + s('M12 58c8 2 26 2 40-1', 'none', 3),
  },
  {
    id: MOD_SURPRISE,
    name: 'Überraschungsei',
    text: 'Jede Kiste ist ein Super-Item – oder ein Knallfrosch, der dich umhaut.',
    short: 'Super-Item oder Knallfrosch',
    icon: s('M32 6c12 0 20 18 20 30s-8 22-20 22-20-10-20-22S20 6 32 6z', '#fff2c6') + s('M13 34l7-5 6 6 6-6 6 6 6-6 7 5', '#ffd23f', 2.8) + `<circle cx="32" cy="46" r="3" fill="${INK}"/>`,
  },
  {
    id: MOD_ROBIN,
    name: 'Robin Hood',
    text: 'Wer hinten liegt, fährt schneller. Wer führt, schleppt sich.',
    short: 'Hinten schneller, vorn langsamer',
    icon: s('M8 50L50 12', 'none', 3.4) + s('M50 12l-4 12M50 12l-12 4', 'none', 3.4) + s('M8 50l4-10M8 50l10-4', 'none', 3) + s('M18 20c6 6 6 18 0 26', 'none', 3) + s('M36 14l22 0-11 14z', '#45d6a0', 2.8),
  },
  {
    id: MOD_BOBBLE,
    name: 'Wackelköpfe',
    text: 'Riesige Köpfe auf winzigen Hälsen. Sie stoßen beim Rempeln zuerst an – und federn alle kräftig auseinander.',
    short: 'Riesenköpfe – Rempler federn',
    icon: `<circle cx="32" cy="24" r="17" fill="#ffd7a8" stroke="${INK}" stroke-width="3.2"/>` + s('M32 41v6M30 47c-4 3-4 6 2 6s6-3 2-6', 'none', 2.6) + `<circle cx="25" cy="22" r="3" fill="${INK}"/><circle cx="39" cy="22" r="3" fill="${INK}"/>` + s('M26 31c4 3 8 3 12 0', 'none', 2.6) + s('M10 16l-4-3M54 16l4-3', 'none', 2.6),
  },
  {
    id: MOD_CHAIN,
    name: 'Kettenreaktion',
    text: 'Wer getroffen wird, reißt alle in der Nähe mit. Wie Dominosteine.',
    short: 'Treffer springen über',
    icon: s('M6 50l12-28 8 3-12 28z', '#ff8a3d') + s('M24 50l12-28 8 3-12 28z', '#ffd23f') + s('M44 52l8-26 8 3-8 26z', '#45d6a0') + s('M18 14l4-6M30 12l2-7', 'none', 2.6),
  },
  {
    id: MOD_ROLLER,
    name: 'Dampfwalze',
    text: 'Hinter dem Feld rollt eine Dampfwalze, die immer schneller wird. Wen sie einholt, der ist platt.',
    short: 'Die Walze kommt',
    icon:
      s('M30 18h20v18H30z', '#ff8a3d') +
      s('M34 10h4v8h-4z', '#9aa3ad', 2.6) +
      s('M8 30h22v14H8z', '#ffd23f') +
      `<circle cx="16" cy="48" r="10" fill="#9aa3ad" stroke="${INK}" stroke-width="3.2"/>` +
      `<circle cx="46" cy="46" r="8" fill="${INK}"/>` +
      s('M36 4c4-2 8 0 10-2M40 8c4-1 6 1 9 0', 'none', 2.2),
  },
  {
    id: MOD_METEOR,
    name: 'Meteoritenschauer',
    text: 'Vom Himmel fallen Meteoriten. Rote Kreise zeigen, wo – wer drinsteht, fliegt.',
    short: 'Meteoriten – raus aus den Kreisen',
    icon:
      s('M10 54c0-4 10-7 22-7s22 3 22 7-10 6-22 6-22-2-22-6z', '#ff5a4e', 2.8) +
      s('M14 10l18 18M22 6l14 16M8 18l16 14', 'none', 2.4) +
      `<circle cx="38" cy="34" r="10" fill="#a06a4a" stroke="${INK}" stroke-width="3.2"/>` +
      s('M34 30l4 2M40 37l3-1', 'none', 2.2),
  },
  {
    id: MOD_STORM,
    name: 'Orkan',
    text: 'Immer wieder fegt eine Böe quer über die Strecke und schiebt alle zur Seite. In der Luft erst recht.',
    short: 'Böen von der Seite',
    icon:
      s('M6 20h30a7 7 0 1 0-7-7', 'none', 3.6) +
      s('M6 32h44a8 8 0 1 1-8 8', 'none', 3.6) +
      s('M6 44h22a6 6 0 1 1-6 6', 'none', 3.6) +
      s('M50 10l8 4-8 4', '#9fe6ff', 2.4),
  },
  {
    id: MOD_GIFT,
    name: 'Bescherung',
    text: 'Alle zehn Sekunden bekommen alle gleichzeitig dasselbe Item. Wer seins nicht vorher benutzt, verliert es.',
    short: 'Alle 10 s dasselbe Item für alle',
    icon:
      s('M10 28h44v26H10z', '#ff5a4e') +
      s('M8 20h48v10H8z', '#ff8a3d') +
      s('M32 20v34', 'none', 4) +
      s('M32 20c-6-12-18-10-14-2 2 3 8 2 14 2M32 20c6-12 18-10 14-2-2 3-8 2-14 2', '#ffd23f', 2.8),
  },
  {
    id: MOD_LAVA,
    name: 'Der Boden ist Lava',
    text: 'Neben der Strecke brodelt Lava. Wer hineingerät, verbrennt sich und wird zurückgesetzt. Abkürzungen? Lieber nicht.',
    short: 'Neben der Strecke: Lava',
    icon:
      s('M4 46c6-4 10 4 16 0s10 4 16 0 10 4 16 0 8 2 8 2v12H4z', '#ff6a1a') +
      s('M20 46l6-30h12l6 30', '#3a3f49') +
      s('M32 20v6M32 32v6', 'none', 2.6) +
      s('M12 38c-2-4 2-6 0-10M52 38c2-4-2-6 0-10', 'none', 2.4),
  },
  {
    id: MOD_CHAIRS,
    name: 'Reise nach Jerusalem',
    text: 'Es pfeift in gleichen Abständen – wer dann Letzter ist, fliegt raus. Am Ende fahren nur noch zwei.',
    short: 'Der Letzte fliegt raus',
    icon:
      s('M10 30h16v6H10zM12 36v14M24 36v14M10 16v14', '#45d6a0') +
      s('M38 30h16v6H38zM40 36v14M52 36v14M38 16v14', '#45d6a0') +
      s('M30 8l6 6M36 8l-6 6', 'none', 3.2) +
      s('M28 56h10', 'none', 3),
  },
  {
    id: MOD_BLIND,
    name: 'Blinde Kuh',
    text: 'Die anderen Karts sind unsichtbar – auch auf der Karte. Nur alle drei Sekunden blitzen sie kurz auf.',
    short: 'Gegner unsichtbar',
    icon:
      s('M6 32c8-12 18-18 26-18s18 6 26 18c-8 12-18 18-26 18S14 44 6 32z', '#fff8e7') +
      `<circle cx="32" cy="32" r="8" fill="${INK}"/>` +
      s('M8 8l48 48', 'none', 4.4) +
      s('M8 8l48 48', 'none', 1.4).replace(INK, '#ff5a4e'),
  },
  {
    id: MOD_WHEEL,
    name: 'Glücksrad',
    text: 'Alle zwanzig Sekunden dreht sich das Rad: Dann gilt eine andere Modifikation. Was kommt, wird kurz vorher angesagt.',
    short: 'Alle 20 s eine andere Modifikation',
    icon:
      `<circle cx="32" cy="34" r="22" fill="#fff8e7" stroke="${INK}" stroke-width="3.2"/>` +
      s('M32 34V12A22 22 0 0 1 51 23z', '#ff5a4e', 2.6) +
      s('M32 34l19-11a22 22 0 0 1 0 22z', '#ffd23f', 2.6) +
      s('M32 34l19 11A22 22 0 0 1 32 56z', '#45d6a0', 2.6) +
      s('M32 34V56A22 22 0 0 1 13 45z', '#6aa8ff', 2.6) +
      `<circle cx="32" cy="34" r="4" fill="${INK}"/>` +
      s('M26 4h12l-6 9z', '#ff8a3d', 2.6),
  },
  {
    id: MOD_DAVID,
    name: 'David gegen Goliath',
    text: 'Wer führt, schrumpft – wer hinten liegt, wird riesig. Und Riesen plätten Winzlinge.',
    short: 'Vorn winzig, hinten riesig',
    icon:
      s('M6 52h52', 'none', 3) +
      s('M20 52V26a10 10 0 0 1 20 0v26', '#ff8a3d') +
      `<circle cx="30" cy="16" r="9" fill="#ffd7a8" stroke="${INK}" stroke-width="3.2"/>` +
      s('M48 52v-8a4 4 0 0 1 8 0v8', '#45d6a0', 2.6) +
      `<circle cx="52" cy="38" r="4" fill="#ffd7a8" stroke="${INK}" stroke-width="2.6"/>`,
  },
  {
    id: MOD_SONIC,
    name: 'Überschall',
    text: 'Alle fahren 30 % schneller und beschleunigen kräftiger. Die Kurven bleiben, wo sie sind.',
    short: 'Alle viel schneller',
    icon:
      s('M18 32l30-14-8 14 8 14z', '#6aa8ff') +
      s('M4 24h12M2 32h14M4 40h12', 'none', 3) +
      s('M48 18c6 4 10 9 12 14-2 5-6 10-12 14', 'none', 2.6) +
      `<circle cx="34" cy="32" r="3" fill="#ffffff" stroke="${INK}" stroke-width="2"/>`,
  },
];

export function modDef(id: number): ModDef {
  return MODS[id] ?? MODS[0];
}

/** Gültige Modifikation (1 … MOD_COUNT) oder MOD_NONE. */
export function cleanMod(n: unknown): number {
  return typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= MOD_COUNT ? n : MOD_NONE;
}

// --- Abstimmung -------------------------------------------------------------------------------------------------------

/** Glücksrad: die nächste Modifikation – zufällig, nie dieselbe wie gerade. */
export function pickWheelMod(rnd: () => number, now: number): number {
  const pool = WHEEL_MODS.filter((m) => m !== now);
  return pool[Math.min(pool.length - 1, Math.floor(rnd() * pool.length))];
}

/** Fünf verschiedene Modifikationen in zufälliger Reihenfolge (Fisher-Yates über alle, die ersten fünf). */
export function pickVoteOptions(rnd: () => number, n = VOTE_OPTIONS): number[] {
  const all = Array.from({ length: MOD_COUNT }, (_, i) => i + 1);
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rnd() * (i + 1)));
    [all[i], all[j]] = [all[j], all[i]];
  }
  return all.slice(0, Math.max(1, Math.min(MOD_COUNT, n)));
}

/** Stimmen je Wahlmöglichkeit (votes: je Platz die Nummer der Karte, −1 = keine Stimme). */
export function countVotes(options: number, votes: readonly number[]): number[] {
  const out = new Array<number>(options).fill(0);
  for (const v of votes) if (Number.isInteger(v) && v >= 0 && v < options) out[v]++;
  return out;
}

/**
 * Welche Karte gewinnt (Index in options): die mit den meisten Stimmen; bei Gleichstand – und ganz ohne Stimmen
 * unter allen – entscheidet das Los.
 */
export function tallyVotes(options: number, votes: readonly number[], rnd: () => number): number {
  const counts = countVotes(options, votes);
  const best = Math.max(...counts);
  const top: number[] = [];
  counts.forEach((c, i) => {
    if (c === best) top.push(i);
  });
  return top[Math.min(top.length - 1, Math.floor(rnd() * top.length))];
}
