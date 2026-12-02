// Was man sich freifahren kann: Hüte, Wimpel, Aufkleber und Titel. Alles nur fürs Auge – nichts davon ändert das Fahren.
// Die Lackfarbe bleibt am Platz der Lobby (an ihr erkennt man, wer wer ist), die Drift-Funken zeigen weiter die
// Turbo-Stufe; daran ändern die Teile nichts.
//
// Die Nummern gehen übers Netz (PlayerLook) und stehen im Speicher des Browsers: nie umnummerieren, nur anhängen.

import type { PlayerLook } from '../net/protocol';

export type SlotKind = 'hat' | 'flag' | 'decal' | 'title';

export interface Cosmetic {
  kind: SlotKind;
  /** Nummer innerhalb der Art (ab 1; 0 = keins). */
  id: number;
  name: string;
  /** Kurze Beschreibung für die Garage. */
  text: string;
  /** Seltenheit: 0 gewöhnlich, 1 selten, 2 besonders (Rahmenfarbe in der Garage). */
  tier: 0 | 1 | 2;
}

export const HATS: readonly Cosmetic[] = [
  { kind: 'hat', id: 1, name: 'Boxenmütze', text: 'Schirm nach vorn, Blick nach vorn.', tier: 0 },
  { kind: 'hat', id: 2, name: 'Pappkrone', text: 'Selbst gebastelt. Hält trotzdem.', tier: 0 },
  { kind: 'hat', id: 3, name: 'Leitkegel', text: 'Hat irgendwer auf der Strecke gefunden.', tier: 0 },
  { kind: 'hat', id: 4, name: 'Propellermütze', text: 'Dreht sich im Fahrtwind.', tier: 1 },
  { kind: 'hat', id: 5, name: 'Zylinder', text: 'Für Siege mit Stil.', tier: 1 },
  { kind: 'hat', id: 6, name: 'Kochmütze', text: 'Hier wird heiß gekocht.', tier: 0 },
  { kind: 'hat', id: 7, name: 'Bauhelm', text: 'Für Baustellen in der Kurve.', tier: 0 },
  { kind: 'hat', id: 8, name: 'Partyhut', text: 'Mit Bommel. Jede Runde ist ein Fest.', tier: 1 },
  { kind: 'hat', id: 9, name: 'Hörnerhelm', text: 'Rammt nicht besser. Sieht aber so aus.', tier: 1 },
  { kind: 'hat', id: 10, name: 'Heiligenschein', text: 'Ich war das nicht mit dem Öl.', tier: 2 },
  { kind: 'hat', id: 11, name: 'Goldkrone', text: 'Für die, die das Heft bis zur letzten Seite gefahren haben.', tier: 2 },
];

export const FLAGS: readonly Cosmetic[] = [
  { kind: 'flag', id: 1, name: 'Zielflagge', text: 'Schwarz-weiß kariert, der Klassiker.', tier: 0 },
  { kind: 'flag', id: 2, name: 'Signalgelb', text: 'Man sieht dich kommen.', tier: 0 },
  { kind: 'flag', id: 3, name: 'Zickzack', text: 'Türkis mit Zacken.', tier: 0 },
  { kind: 'flag', id: 4, name: 'Flammenwimpel', text: 'Brennt nicht. Fast.', tier: 1 },
  { kind: 'flag', id: 5, name: 'Nachtstern', text: 'Dunkelblau mit einem Stern.', tier: 1 },
  { kind: 'flag', id: 6, name: 'Regenbogen', text: 'Sieben Streifen Laune.', tier: 1 },
  { kind: 'flag', id: 7, name: 'Piratenwimpel', text: 'Schwarz, mit gekreuzten Schraubenschlüsseln.', tier: 1 },
  { kind: 'flag', id: 8, name: 'Goldwimpel', text: 'Glänzt in jeder Kurve.', tier: 2 },
];

export const DECALS: readonly Cosmetic[] = [
  { kind: 'decal', id: 1, name: 'Rennstreifen', text: 'Zwei Streifen über die Haube.', tier: 0 },
  { kind: 'decal', id: 2, name: 'Startnummer', text: 'Weißer Kreis, deine Fahrerstufe drauf.', tier: 0 },
  { kind: 'decal', id: 3, name: 'Blitz', text: 'Zackig auf beiden Seiten.', tier: 1 },
  { kind: 'decal', id: 4, name: 'Flammen', text: 'Von der Nase nach hinten.', tier: 1 },
  { kind: 'decal', id: 5, name: 'Karomuster', text: 'Ein Streifen Zielflagge.', tier: 0 },
  { kind: 'decal', id: 6, name: 'Sterne', text: 'Drei Sterne auf jeder Seite.', tier: 1 },
  { kind: 'decal', id: 7, name: 'Goldkante', text: 'Goldene Zierleisten rundherum.', tier: 2 },
];

export const TITLES: readonly Cosmetic[] = [
  { kind: 'title', id: 1, name: 'Frischling', text: 'Gerade erst den Führerschein gemacht.', tier: 0 },
  { kind: 'title', id: 2, name: 'Kurvenkratzer', text: 'Kennt jede Bande persönlich.', tier: 0 },
  { kind: 'title', id: 3, name: 'Bandenküsser', text: 'Hat sie alle schon geküsst.', tier: 0 },
  { kind: 'title', id: 4, name: 'Kistenjäger', text: 'Keine Kiste ist sicher.', tier: 0 },
  { kind: 'title', id: 5, name: 'Driftkönig', text: 'Seitwärts ist auch eine Richtung.', tier: 1 },
  { kind: 'title', id: 6, name: 'Ölprinz', text: 'Hinterlässt Eindruck. Und Flecken.', tier: 1 },
  { kind: 'title', id: 7, name: 'Raketenschreck', text: 'Von oben kommt der Ärger.', tier: 1 },
  { kind: 'title', id: 8, name: 'Turnierschreck', text: 'Sterne sammeln ist ein Hobby.', tier: 1 },
  { kind: 'title', id: 9, name: 'Spezialist', text: 'Liebt die Spezialrunden.', tier: 1 },
  { kind: 'title', id: 10, name: 'Asphaltpoet', text: 'Schreibt Gedichte mit Reifenspuren.', tier: 2 },
  { kind: 'title', id: 11, name: 'Legende', text: 'Man erzählt sich Geschichten.', tier: 2 },
  { kind: 'title', id: 12, name: 'Heftheld', text: 'Ausgabe 1 komplett.', tier: 2 },
];

export const CATALOG: Record<SlotKind, readonly Cosmetic[]> = { hat: HATS, flag: FLAGS, decal: DECALS, title: TITLES };

export const SLOT_NAMES: Record<SlotKind, string> = { hat: 'Hut', flag: 'Wimpel', decal: 'Aufkleber', title: 'Titel' };

export function cosmetic(kind: SlotKind, id: number): Cosmetic | null {
  return CATALOG[kind].find((c) => c.id === id) ?? null;
}

/** Schlüssel eines Teils, wie er im Speicher steht ("hat:3"). */
export function itemKey(kind: SlotKind, id: number): string {
  return `${kind}:${id}`;
}

export const NO_LOOK: PlayerLook = { hat: 0, flag: 0, decal: 0, title: 0, level: 1 };

/** Ein Aussehen aus dem Netz oder Speicher: unbekannte Teile werden zu „keins“. */
export function cleanLook(raw: unknown): PlayerLook {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const pick = (kind: SlotKind): number => {
    const v = o[kind];
    return typeof v === 'number' && Number.isInteger(v) && cosmetic(kind, v) ? v : 0;
  };
  const lv = o.level;
  return {
    hat: pick('hat'),
    flag: pick('flag'),
    decal: pick('decal'),
    title: pick('title'),
    level: typeof lv === 'number' && Number.isFinite(lv) ? Math.max(1, Math.min(999, Math.floor(lv))) : 1,
  };
}

export function sameLook(a: PlayerLook, b: PlayerLook): boolean {
  return a.hat === b.hat && a.flag === b.flag && a.decal === b.decal && a.title === b.title && a.level === b.level;
}

/** Titel als Text ('' = keiner). */
export function titleText(look: PlayerLook | null | undefined): string {
  return look ? (cosmetic('title', look.title)?.name ?? '') : '';
}
