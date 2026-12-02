// Spezialrunde im Turnier: Einmal je Turnier gilt in einem ausgelosten Rennen eine Modifikation. Fünf der fünfzehn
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
/** Wackelköpfe: riesige, wackelnde Köpfe (nur fürs Auge). */
export const MOD_BOBBLE = 14;
/** Kettenreaktion: ein Treffer springt auf alle in der Nähe über. */
export const MOD_CHAIN = 15;

export const MOD_COUNT = 15;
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
    text: 'Riesige Köpfe auf winzigen Hälsen. Ändert nichts – sieht aber unmöglich aus.',
    short: 'Riesige Wackelköpfe',
    icon: `<circle cx="32" cy="24" r="17" fill="#ffd7a8" stroke="${INK}" stroke-width="3.2"/>` + s('M32 41v6M30 47c-4 3-4 6 2 6s6-3 2-6', 'none', 2.6) + `<circle cx="25" cy="22" r="3" fill="${INK}"/><circle cx="39" cy="22" r="3" fill="${INK}"/>` + s('M26 31c4 3 8 3 12 0', 'none', 2.6) + s('M10 16l-4-3M54 16l4-3', 'none', 2.6),
  },
  {
    id: MOD_CHAIN,
    name: 'Kettenreaktion',
    text: 'Wer getroffen wird, reißt alle in der Nähe mit. Wie Dominosteine.',
    short: 'Treffer springen über',
    icon: s('M6 50l12-28 8 3-12 28z', '#ff8a3d') + s('M24 50l12-28 8 3-12 28z', '#ffd23f') + s('M44 52l8-26 8 3-8 26z', '#45d6a0') + s('M18 14l4-6M30 12l2-7', 'none', 2.6),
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
