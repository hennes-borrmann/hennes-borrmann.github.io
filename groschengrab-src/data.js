/* =====================================================================
   GROSCHENGRAB · data.js
   Alles, was man zum Balancieren anfassen will: Geräte, Bauplätze,
   Städte, Personal, Forschung, Ziele. Keine Logik.
   ===================================================================== */
(function () {
'use strict';
const G = globalThis.G = globalThis.G || {};
const PI = Math.PI;

/* ---------- Karte -----------------------------------------------------
   Ein Feld = 1 Einheit. x nach rechts, z zur Straße (Kamera) hin.
   z = 40 ist der Bürgersteig vor der Halle. Das Feldraster dient nur
   noch der Wegfindung, gebaut wird auf festen Bauplätzen.              */
G.GX = 52;
G.GZ = 41;

/* ---------- Bauplatz-Größen ------------------------------------------
   w,d  Grundfläche des Platzes (Breite, Tiefe), Vorderseite zeigt zum Gang
   al   wo das Gerät im Platz steht: -1 an der Rückseite, 0 mittig, 1 vorn */
G.SIZES = {
  d:  { n: 'Nische',        w: 2,  d: 1,  al: 0,  g: 1,  col: '#8fd069', kw: 0 },
  s:  { n: 'Klein',         w: 1,  d: 2,  al: -1, g: 1,  col: '#ffc83d', kw: 1 },
  m:  { n: 'Mittel',        w: 3,  d: 2,  al: 0,  g: 2,  col: '#59c9e0', kw: 2 },
  l:  { n: 'Groß',          w: 6,  d: 7,  al: 1,  g: 4,  col: '#f2679b', kw: 5 },
  x:  { n: 'Fahrgeschäft',  w: 8,  d: 6,  al: 0,  g: 4,  col: '#f58024', kw: 6 },
  xl: { n: 'Großprojekt',   w: 15, d: 10, al: 0,  g: 6,  col: '#e3342b', kw: 10 },
};

/* ---------- Preiskurve je Ruf-Level: Kosten und Einnahmen pro Sekunde -- */
const KL = [0, 50, 340, 1050, 3900, 13.5e3, 62e3, 225e3, 86e4, 34e5, 14e6, 55e6, 22e7, 9e8, 42e8, 19e9, 85e9, 38e10, 17e11, 75e11, 33e12, 14e13, 6e14];
const RL = [0, .57, 3.0, 7.2, 17, 44, 118, 300, 860, 2400, 8600, 24e3, 72e3, 23e4, 8.4e5, 3.1e6, 11.5e6, 42e6, 155e6, 57e7, 2.1e9, 7.8e9, 29e9];
G.KL = KL; G.RL = RL;

/* ---------- Geräte ----------------------------------------------------
   s      Platzgröße                       lvl  ab welchem Ruf-Level
   c      Stadt, in der es das Gerät gibt (fehlt = überall)
   w,d,h  Maße des Modells                 k    Maßstab auf dem Platz
   turn   Vierteldrehungen auf dem Platz
   seats  [x, z, Blickwinkel, Pose, y, Gangfeld] im Modellmaß, relativ zur Mitte
   batch  fährt in Runden (alle steigen zusammen ein und aus)
   fam    Familie, zählt für das Raumthema
   tix    Tickets pro Spiel                q    Feinabstimmung der Einnahmen */
const F = PI;            // Blick zum Gerät hin
const row = (n, x0, dx, z, face, pose, y, gate) =>
  Array.from({ length: n }, (_, i) => [x0 + i * dx, z, face, pose, y, typeof gate === 'function' ? gate(i) : gate]);

const T = {
  /* ---- Automaten ---- */
  video: { n: 'Videoautomat', tab: 'auto', s: 's', fam: 'klassik', lvl: 1, w: 1, d: 1, h: 1.45, dur: 7, pull: 1, xp: 1, wear: .010, tix: 1,
    txt: 'Der Klassiker. Braucht eine Steckdose und dein Kleingeld.', seats: [[0, .78, F, 'play', 0, 0]] },
  flipper: { n: 'Flipper', tab: 'auto', s: 's', fam: 'klassik', lvl: 1, w: 1, d: 2, h: 1.35, cost: 120, pay: 9, dur: 8, pull: 1.15, xp: 1.6, wear: .009, tix: 2, spiel: 'flipper',
    txt: 'Zwei Finger, drei Kugeln, ein Tilt. Du kannst selbst spielen.', seats: [[0, 1.24, F, 'play', 0, 0]] },
  greifer: { n: 'Greifautomat', tab: 'auto', s: 's', fam: 'klassik', lvl: 2, w: 1, d: 1, h: 1.6, dur: 6, pull: 1.25, xp: 2.2, wear: .011, tix: 2, spiel: 'greifer',
    txt: 'Der Bär sitzt lockerer, als er aussieht. Du kannst selbst greifen.', seats: [[0, .8, F, 'play', 0, 0]] },
  lukas: { n: 'Hau den Lukas', tab: 'auto', s: 's', fam: 'kirmes', c: 0, lvl: 3, w: 1, d: 1, h: 3.1, dur: 6, pull: 1.35, xp: 3, wear: .012, tix: 3,
    txt: 'Einmal Holzhammer, einmal angeben.', seats: [[0, .74, F, 'hammer', 0, 0]] },
  muschel: { n: 'Muschelschieber', tab: 'auto', s: 's', fam: 'klassik', c: 1, lvl: 3, w: 1, d: 1, h: 1.5, dur: 6, pull: 1.4, xp: 3, wear: .008, tix: 4,
    txt: 'Gleich fällt was. Seit vierzig Minuten gleich.', seats: [[0, .8, F, 'play', 0, 0]] },
  bandit: { n: 'Einarmiger Bandit', tab: 'auto', s: 's', fam: 'klassik', c: 4, lvl: 3, w: 1, d: 1, h: 1.5, dur: 5, pull: 1.4, xp: 3, wear: .010, tix: 3,
    txt: 'Kirsche, Kirsche, Zitrone. Wie immer.', seats: [[0, .78, F, 'play', 0, 0]] },
  korb: { n: 'Korbwurf', tab: 'auto', s: 's', fam: 'sport', lvl: 4, w: 1, d: 2, h: 1.9, dur: 8, pull: 1.45, xp: 4, wear: .012, tix: 3,
    txt: 'Dreißig Sekunden, fünf Bälle, kein Korb.', seats: [[0, 1.26, F, 'throw', 0, 0]] },
  kicker: { n: 'Tischkicker', tab: 'auto', s: 'm', fam: 'sport', c: 0, lvl: 5, w: 1, d: 2, h: .9, turn: 1, dur: 9, pull: 1.55, xp: 5, wear: .009, tix: 3,
    txt: 'Drehen verboten. Alle drehen.', seats: [[-.78, .5, PI / 2, 'play', 0, 0], [-.78, -.5, PI / 2, 'play', 0, 2], [.78, .5, -PI / 2, 'play', 0, 0], [.78, -.5, -PI / 2, 'play', 0, 2]] },
  hockey: { n: 'Airhockey', tab: 'auto', s: 'm', fam: 'sport', lvl: 5, w: 1, d: 2, h: .95, turn: 1, dur: 9, pull: 1.6, xp: 5, wear: .014, tix: 3,
    txt: 'Für zwei. Der Puck gewinnt meistens.', seats: [[0, 1.26, F, 'play', 0, 0], [0, -1.26, 0, 'play', 0, 2]] },
  vr: { n: 'VR-Station', tab: 'auto', s: 'm', fam: 'digital', c: 3, lvl: 5, w: 2, d: 2, h: 1.9, dur: 11, pull: 1.9, xp: 6, wear: .018, tix: 2,
    txt: 'Fuchteln erlaubt. Dafür ist das Geländer da.', seats: [[-.46, 0, 0, 'vr', .1, 0], [.46, 0, 0, 'vr', .1, 2]] },
  racer: { n: 'Rennsimulator', tab: 'auto', s: 'm', fam: 'digital', lvl: 6, w: 2, d: 2, h: 1.55, dur: 10, pull: 1.75, xp: 7, wear: .015, tix: 3,
    txt: 'Zwei Sitze, ein Sieger, keine Bremse.', seats: [[-.48, .42, F, 'sit', .16, 0], [.48, .42, F, 'sit', .16, 2]] },
  spritz: { n: 'Spritzduell', tab: 'auto', s: 'm', fam: 'kirmes', c: 1, lvl: 6, w: 3, d: 2, h: 1.9, dur: 8, pull: 1.8, xp: 7, wear: .012, tix: 5,
    txt: 'Vier Wasserpistolen, vier Clowns, ein nasser Aufseher.', seats: row(4, -1.05, .7, .72, F, 'laser', 0, i => i < 2 ? 0 : 2) },
  black: { n: 'Blackjack', tab: 'auto', s: 'm', fam: 'klassik', c: 4, lvl: 6, w: 3, d: 2, h: 1, dur: 9, pull: 1.8, xp: 7, wear: .004, tix: 3,
    txt: 'Siebzehn. Noch eine Karte? Natürlich.', seats: [[-1, .45, 2.5, 'cheer', 0, 0], [-.35, .72, F, 'cheer', 0, 1], [.35, .72, F, 'cheer', 0, 1], [1, .45, -2.5, 'cheer', 0, 2]] },
  robo: { n: 'Roboterboxen', tab: 'auto', s: 'm', fam: 'digital', c: 5, lvl: 6, w: 3, d: 2, h: 1.6, dur: 9, pull: 1.8, xp: 7, wear: .020, tix: 3,
    txt: 'Zwei Maschinen, ein Kopf fliegt.', seats: [[-1.1, .72, F, 'play', 0, 0], [1.1, .72, F, 'play', 0, 2]] },
  billard: { n: 'Billardtisch', tab: 'auto', s: 'm', fam: 'sport', lvl: 7, w: 2, d: 3, h: .8, turn: 1, k: .92, dur: 13, pull: 1.85, xp: 9, wear: .008, tix: 3,
    txt: 'Geht selten kaputt. Dauert dafür ewig.', seats: [[-1.36, .75, PI / 2, 'cue', 0, 0], [-1.36, -.75, PI / 2, 'cue', 0, 2]] },
  ski: { n: 'Skisimulator', tab: 'auto', s: 'm', fam: 'sport', c: 2, lvl: 7, w: 3, d: 2, h: 1.8, dur: 10, pull: 2, xp: 9, wear: .015, tix: 3,
    txt: 'Abfahrt ohne Lift, Sturz ohne Schnee.', seats: [[-.7, .3, F, 'cue', .2, 0], [.7, .3, F, 'cue', .2, 2]] },
  boxer: { n: 'Boxautomat', tab: 'auto', s: 's', fam: 'sport', lvl: 8, w: 1, d: 1, h: 2, dur: 5, pull: 1.9, xp: 10, wear: .020, tix: 5,
    txt: 'Zeigt 642. Angeblich hatte er gestern 900.', seats: [[0, .8, F, 'hammer', 0, 0]] },
  dance: { n: 'Tanzmaschine', tab: 'auto', s: 'm', fam: 'digital', lvl: 8, w: 2, d: 2, h: 1.9, dur: 9, pull: 2, xp: 12, wear: .017, tix: 4,
    txt: 'Peinlich für zehn Sekunden, unvergesslich für alle anderen.', seats: [[-.46, .36, F, 'dance', .14, 0], [.46, .36, F, 'dance', .14, 2]] },
  karaoke: { n: 'Karaokebox', tab: 'auto', s: 'm', fam: 'show', c: 3, lvl: 8, w: 3, d: 2, h: 1.9, dur: 11, pull: 2.1, xp: 12, wear: .008, tix: 2,
    txt: 'Schalldicht. Sagt der Hersteller.', seats: [[-.6, .25, 0, 'cheer', .16, 0], [.3, .3, 0, 'dance', .16, 2], [-1.1, -.3, .5, 'sit', .22, 0], [1.1, -.3, -.5, 'sit', .22, 2]] },
  welle: { n: 'Wellenreiter', tab: 'auto', s: 'm', fam: 'sport', c: 1, lvl: 9, w: 3, d: 2, h: 1.7, dur: 9, pull: 2.2, xp: 15, wear: .016, tix: 4,
    txt: 'Surfen für alle, die den Atlantik zu kalt finden.', seats: [[-.72, 0, PI / 2, 'vr', .42, 0], [.72, 0, PI / 2, 'vr', .42, 2]] },
  glueck: { n: 'Glücksrad', tab: 'auto', s: 's', fam: 'show', c: 4, lvl: 9, w: 1, d: 1, h: 2.2, dur: 6, pull: 2.1, xp: 14, wear: .006, tix: 8,
    txt: 'Bleibt immer ein Feld vor dem Auto stehen.', seats: [[0, .78, F, 'throw', 0, 0]] },
  gravi: { n: 'Schwebekammer', tab: 'auto', s: 'm', fam: 'digital', c: 5, lvl: 9, w: 3, d: 2, h: 2.2, dur: 10, pull: 2.2, xp: 15, wear: .012, tix: 3,
    txt: 'Noch weniger Schwerkraft als draußen. Vorher nichts essen.', seats: [[-.7, 0, 0, 'swing', .9, 0], [.7, 0, 0, 'swing', .9, 2]] },
  roulette: { n: 'Roulettetisch', tab: 'auto', s: 'm', fam: 'klassik', c: 4, lvl: 12, w: 3, d: 2, h: 1, dur: 10, pull: 2.6, xp: 22, wear: .004, tix: 4,
    txt: 'Rien ne va plus. Auch der Parkschein nicht.', seats: [[-1.05, .72, F, 'cheer', 0, 0], [-.35, .72, F, 'cheer', 0, 1], [.35, .72, F, 'cheer', 0, 1], [1.05, .72, F, 'cheer', 0, 2]] },

  /* ---- Attraktionen ---- */
  golf: { n: 'Schwarzlicht-Minigolf', tab: 'attr', s: 'l', fam: 'sport', c: 0, lvl: 9, w: 6, d: 5, h: 1.6, dur: 15, pull: 2.6, xp: 15, wear: .005, tix: 3,
    txt: 'Vier Löcher, eine Windmühle, leuchtende Schnürsenkel.', seats: [[-2.0, 1.15, F, 'putt', .08, 2], [-.55, -.2, F, 'putt', .08, 2], [.95, 1.1, F, 'putt', .08, 3], [2.25, -.3, F, 'putt', .08, 3]] },
  bowling: { n: 'Bowlingbahn', tab: 'attr', s: 'l', fam: 'sport', lvl: 10, w: 4, d: 8, h: 1.7, k: .875, dur: 14, pull: 2.5, xp: 16, wear: .010, tix: 4,
    txt: 'Zwei Bahnen. Die Leihschuhe riechen inklusive.', seats: [[-1.35, 3.3, F, 'bowl', .12, 1], [-.6, 3.62, F, 'cheer', .12, 2], [.6, 3.3, F, 'bowl', .12, 3], [1.35, 3.62, F, 'cheer', .12, 4]] },
  stock: { n: 'Eisstockbahn', tab: 'attr', s: 'l', fam: 'sport', c: 2, lvl: 10, w: 6, d: 7, h: 1.6, dur: 14, pull: 2.7, xp: 17, wear: .005, tix: 3,
    txt: 'Glühwein zählt als Sportgetränk.', seats: [[-1.5, 2.6, F, 'bowl', .1, 1], [-2.1, 1.6, F, 'cheer', .1, 2], [1.5, 2.6, F, 'bowl', .1, 3], [2.1, 1.6, F, 'cheer', .1, 4]] },
  scooter: { n: 'Autoscooter', tab: 'attr', s: 'l', fam: 'kirmes', lvl: 11, w: 7, d: 6, h: 2.3, k: .857, batch: 1, dur: 14, pull: 2.9, xp: 18, wear: .007, tix: 2,
    txt: 'Offiziell: ausweichen. Praktisch: Vollgas.', seats: row(6, 0, 0, 0, 0, 'sit', .2, i => 2 + i % 2) },
  laser: { n: 'Lasertag-Arena', tab: 'attr', s: 'l', fam: 'digital', c: 3, lvl: 11, w: 6, d: 6, h: 1.5, batch: 1, dur: 16, pull: 2.9, xp: 18, wear: .006, tix: 3,
    txt: 'Drei gegen drei im Nebel. Kein Rennen, sagt das Schild.', seats: row(6, 0, 0, 0, 0, 'laser', .06, i => 2 + i % 2) },
  kino: { n: 'Kinosaal', tab: 'attr', s: 'l', fam: 'show', lvl: 12, w: 6, d: 7, h: 2.5, batch: 1, dur: 20, pull: 2.8, xp: 12, wear: .003, tix: 1,
    txt: 'Zwölf Plätze. Einer raschelt immer.',
    seats: [...row(4, -1.65, 1.1, -.35, F, 'sit', .2, i => 2 + (i >> 1)), ...row(4, -1.65, 1.1, .85, F, 'sit', .38, i => 2 + (i >> 1)), ...row(4, -1.65, 1.1, 2.05, F, 'sit', .56, i => 2 + (i >> 1))] },
  planet: { n: 'Planetarium', tab: 'attr', s: 'l', fam: 'show', c: 5, lvl: 13, w: 6, d: 6, h: 3, batch: 1, dur: 20, pull: 3.1, xp: 14, wear: .003, tix: 1,
    txt: 'Zeigt den Himmel. Draußen ist er auch.', seats: Array.from({ length: 10 }, (_, i) => { const a = (i + .5) / 10 * 2 * PI; return [Math.sin(a) * 1.75, Math.cos(a) * 1.75, a + PI, 'sit', .12, 2 + i % 2]; }) },
  aqua: { n: 'Aquarium', tab: 'attr', s: 'l', fam: 'show', c: 1, lvl: 14, w: 6, d: 7, h: 2.4, dur: 14, pull: 3.2, xp: 20, wear: .003, tix: 1,
    txt: 'Der Rochen winkt. Der Hai rechnet.', seats: [...row(3, -1.6, 1.6, 1.4, F, 'cheer', .06, i => 1 + i), ...row(3, -1.2, 1.2, 2.5, F, 'cheer', .06, i => 2 + i)] },
  magie: { n: 'Magierbühne', tab: 'attr', s: 'l', fam: 'show', c: 4, lvl: 14, w: 6, d: 7, h: 2.7, batch: 1, dur: 18, pull: 3.3, xp: 16, wear: .003, tix: 1,
    txt: 'Die Assistentin verschwindet. Dein Trinkgeld auch.', seats: [...row(5, -2, 1, 1.1, F, 'sit', .16, i => 1 + (i >> 1)), ...row(5, -2, 1, 2.3, F, 'sit', .3, i => 2 + (i >> 1))] },
  esport: { n: 'E-Sport-Arena', tab: 'attr', s: 'l', fam: 'digital', c: 3, lvl: 16, w: 6, d: 7, h: 2.6, batch: 1, dur: 17, pull: 3.5, xp: 24, wear: .006, tix: 2,
    txt: 'Fünf gegen fünf. Zweihundert gucken zu, sagt der Beamer.', seats: [...row(5, -2.2, 1.1, -.9, 0, 'sit', .34, i => 1 + (i >> 1)), ...row(5, -2.2, 1.1, 2.2, F, 'cheer', .1, i => 2 + (i >> 1))] },

  /* ---- Fahrgeschäfte ---- */
  tret: { n: 'Tretbootsee', tab: 'fahr', s: 'x', fam: 'kirmes', c: 1, lvl: 11, w: 8, d: 6, h: 1.2, dur: 16, pull: 3, xp: 14, wear: .004, tix: 1,
    txt: 'Der Schwan gibt den Ton an.', seats: row(8, 0, 0, 0, 0, 'sit', .2, i => 3 + i % 2) },
  ketten: { n: 'Kettenkarussell', tab: 'fahr', s: 'x', fam: 'kirmes', lvl: 12, w: 5, d: 5, h: 4.3, batch: 1, dur: 13, pull: 3.1, xp: 14, wear: .005, tix: 1,
    txt: 'Zehn Sitze, viel Wind, Schuhe festbinden.', seats: row(10, 0, 0, 0, 0, 'swing', .6, i => 3 + i % 2) },
  eis: { n: 'Eislaufbahn', tab: 'fahr', s: 'x', fam: 'sport', c: 2, lvl: 14, w: 8, d: 6, h: 1.4, dur: 17, pull: 3.3, xp: 16, wear: .004, tix: 1,
    txt: 'Vorwärts geht. Anhalten ist Glückssache.', seats: row(10, 0, 0, 0, 0, 'swing', .1, i => 3 + i % 2) },
  kart: { n: 'Kartbahn', tab: 'fahr', s: 'x', fam: 'digital', c: 3, lvl: 14, w: 12, d: 9, h: 1.3, k: .665, batch: 1, dur: 18, pull: 3.4, xp: 22, wear: .006, tix: 2,
    txt: 'Sechs Karts, eine Schikane, null Blaulicht.', seats: row(6, 0, 0, 0, 0, 'sit', .16, i => 3 + i % 2) },
  turm: { n: 'Freifallturm', tab: 'fahr', s: 'x', fam: 'kirmes', c: 4, lvl: 16, w: 4, d: 4, h: 9.4, batch: 1, dur: 11, pull: 3.6, xp: 22, wear: .007, tix: 2,
    txt: 'Die Aussicht oben hält genau zwei Sekunden.', seats: row(8, 0, 0, 0, 0, 'sit', .4, i => 3 + i % 2) },
  rover: { n: 'Rover-Parcours', tab: 'fahr', s: 'x', fam: 'digital', c: 5, lvl: 16, w: 8, d: 6, h: 1.4, batch: 1, dur: 16, pull: 3.6, xp: 24, wear: .010, tix: 2,
    txt: 'Vier Räder, sechs Krater, kein Pannendienst.', seats: row(6, 0, 0, 0, 0, 'sit', .3, i => 3 + i % 2) },

  /* ---- Großprojekte: eins je Stadt, in vier Bauabschnitten ---- */
  rad: { n: 'Riesenrad', tab: 'proj', s: 'xl', fam: 'kirmes', c: 0, proj: 1, pk: 3, lvl: 13, w: 8, d: 4, h: 8.6, k: 1.25, dur: 22, pull: 4, xp: 20, wear: .001, tix: 2,
    txt: 'Von oben sieht man die Konkurrenz. Noch.', seats: row(20, 0, 0, 0, 0, 'sit', .3, i => 6 + i % 2 * 2) },
  bahn: { n: 'Achterbahn', tab: 'proj', s: 'xl', fam: 'kirmes', c: 1, proj: 1, pk: 1.5, lvl: 16, w: 15, d: 10, h: 7.4, batch: 1, dur: 17, pull: 4.4, xp: 30, wear: .003, tix: 2,
    txt: 'Ein Hügel, ein Looping, zwölf Schreie pro Runde.', seats: row(12, 0, 0, 0, 0, 'sit', .2, i => 6 + i % 2 * 2) },
  bob: { n: 'Bobbahn', tab: 'proj', s: 'xl', fam: 'sport', c: 2, proj: 1, pk: 1.4, lvl: 17, w: 15, d: 10, h: 5.4, batch: 1, dur: 15, pull: 4.6, xp: 32, wear: .003, tix: 2,
    txt: 'Fünf Kurven Eis. Die Helme sind warm von vorhin.', seats: row(12, 0, 0, 0, 0, 'sit', .16, i => 6 + i % 2 * 2) },
  buehne: { n: 'Showbühne', tab: 'proj', s: 'xl', fam: 'show', c: 3, proj: 1, pk: .4, lvl: 18, w: 10, d: 9, h: 4.6, batch: 1, dur: 24, pull: 4.8, xp: 34, wear: .002, tix: 2,
    txt: 'Vierundzwanzig Stehplätze und eine Band, die man kennt.', seats: Array.from({ length: 24 }, (_, i) => [-3.5 + (i % 8) + ((i >> 3) & 1) * .4, .7 + (i >> 3) * 1.15, F, 'cheer', .06, 4 + (i % 8)]) },
  palast: { n: 'Goldpalast', tab: 'proj', s: 'xl', fam: 'show', c: 4, proj: 1, pk: .2, lvl: 19, w: 15, d: 10, h: 7.5, batch: 1, dur: 22, pull: 5, xp: 36, wear: .002, tix: 3,
    txt: 'Vierzehn Türme, ein Wasserspiel, kein Handyempfang.', seats: Array.from({ length: 24 }, (_, i) => [-5.5 + (i % 12), 3 + (i / 12 | 0) * .9, F, 'cheer', .1, 2 + (i % 12)]) },
  rakete: { n: 'Mondrakete', tab: 'proj', s: 'xl', fam: 'digital', c: 5, proj: 1, pk: .07, lvl: 20, w: 13, d: 10, h: 9, batch: 1, dur: 24, pull: 5.4, xp: 40, wear: .002, tix: 3,
    txt: 'Einmal Erde und zurück. Getränke nur im Sitzen.', seats: Array.from({ length: 20 }, (_, i) => [-3.8 + (i % 10) * .85, 3.2 + (i / 10 | 0) * .8, F, 'cheer', .1, 3 + (i % 10)]) },

  /* ---- Service ---- */
  drink: { n: 'Getränkeautomat', tab: 'serv', s: 's', fam: 'serv', lvl: 2, w: 1, d: 1, h: 1.5, need: ['durst'], cost: 180, pay: 8, dur: 3, pull: 0, xp: .6, wear: .006,
    txt: 'Kalt und dreimal so teuer wie im Supermarkt.', seats: [[0, .78, F, 'play', 0, 0]] },
  imbiss: { n: 'Imbiss', tab: 'serv', s: 'm', fam: 'serv', lvl: 4, w: 3, d: 2, h: 2.1, need: ['hunger'], cost: 4800, pay: 90, dur: 5, pull: 0, xp: 2, wear: .003,
    txt: 'Pommes rot-weiß. Wer satt ist, spielt länger.', seats: [[-1, 1.22, F, 'play', 0, 0], [0, 1.22, F, 'play', 0, 1], [1, 1.22, F, 'play', 0, 2]] },
  huette: { n: 'Almhütte', tab: 'serv', s: 'm', fam: 'serv', c: 2, lvl: 4, w: 3, d: 2, h: 2.3, need: ['hunger', 'durst'], cost: 9800, pay: 130, dur: 6, pull: 0, xp: 3, wear: .003,
    txt: 'Kaiserschmarrn und Tee. Macht satt und warm.', seats: [[-1, 1.22, F, 'play', 0, 0], [0, 1.22, F, 'play', 0, 1], [1, 1.22, F, 'play', 0, 2]] },
  theke: { n: 'Preistheke', tab: 'serv', s: 'm', fam: 'serv', lvl: 4, w: 3, d: 2, h: 2, max: 1, cost: 3600, theke: 1,
    txt: 'Hier tauschen Gäste Tickets. Lockt Sammler an und öffnet das Preisregal im Büro.' },
  wc: { n: 'Toiletten', tab: 'serv', s: 'm', fam: 'serv', lvl: 6, w: 2, d: 2, h: 1.7, need: ['wc'], cost: 28e3, pay: 90, dur: 6, pull: 0, xp: 1.5, wear: .003,
    txt: 'Fünfzig Cent. Ohne sie gehen alle früher.', seats: [[-.5, .3, F, 'hide', 0, 0], [.5, .3, F, 'hide', 0, 2], [-.5, -.3, F, 'hide', 0, 0], [.5, -.3, F, 'hide', 0, 2]] },
  foto: { n: 'Fotobox', tab: 'serv', s: 'm', fam: 'show', lvl: 5, w: 2, d: 1, h: 1.7, dur: 7, pull: 1.5, xp: 6, wear: .010, mood: 6, al: -1,
    txt: 'Vier Bilder, auf keinem die Augen offen. Gute Laune fürs Weiterspielen.', seats: [[-.42, 0, PI / 2, 'sit', .12, 1]] },
  garten: { n: 'Sauerstoffgarten', tab: 'serv', s: 'm', fam: 'serv', c: 5, lvl: 1, w: 3, d: 2, h: 1.8, o2: 22, deco: 2, cost: 260, grow: 4.2, max: 10,
    txt: 'Tomaten unter Glas. Luft für 22 Gäste mehr.' },

  /* ---- Nischen: wirken auf den ganzen Raum ---- */
  muell: { n: 'Mülleimer', tab: 'deko', s: 'd', fam: 'serv', lvl: 2, w: 1, d: 1, h: .75, bin: 1, deco: .4, cost: 90, grow: 2.2,
    txt: 'Fängt drei Viertel des Mülls in diesem Raum ab.' },
  palme: { n: 'Zimmerpalme', tab: 'deko', s: 'd', fam: 'deko', lvl: 1, w: 1, d: 1, h: 1.6, deco: 1.6, cost: 75, grow: 2.4,
    txt: 'Kunststoff. Gießen schadet trotzdem nicht.' },
  solar: { n: 'Solarmast', tab: 'deko', s: 'd', fam: 'serv', c: 5, lvl: 1, w: 1, d: 1, h: 2.2, kw: 7, cost: 180, grow: 2.5,
    txt: 'Vierzehn Tage Sonne am Stück. Liefert Strom für 7 kW.' },
  bank: { n: 'Sitzbank', tab: 'deko', s: 'd', fam: 'deko', lvl: 3, w: 2, d: 1, h: .6, deco: 2.4, cost: 900, grow: 2.4,
    txt: 'Zum Pause machen, nicht zum Schlafen.' },
  neon: { n: 'Neonpfeil', tab: 'deko', s: 'd', fam: 'deko', lvl: 5, w: 1, d: 1, h: 2.3, deco: 3.6, cost: 11e3, grow: 2.4,
    txt: 'Zeigt nirgendwohin, aber sehr überzeugend.' },
  juke: { n: 'Jukebox', tab: 'deko', s: 'd', fam: 'deko', lvl: 8, w: 1, d: 1, h: 1.5, deco: 5.4, cost: 5e5, grow: 2.4,
    txt: 'Spielt seit 1987 dieselben zwölf Lieder.' },
  brunnen: { n: 'Springbrunnen', tab: 'deko', s: 'm', fam: 'deko', lvl: 10, w: 3, d: 3, h: 1.6, k: .72, deco: 9, cost: 1.2e7, grow: 2.6,
    txt: 'Münzen reinwerfen bringt Glück. Vor allem dir.' },
  kugel: { n: 'Goldene Kugel', tab: 'deko', s: 'm', fam: 'deko', lvl: 15, w: 2, d: 2, h: 3, deco: 16, cost: 1.4e10, grow: 2.8,
    txt: 'Die größte Flipperkugel der Welt. Vergoldet, weil es geht.' },
};
for (const k in T) {
  const t = T[k]; t.id = k; t.k = t.k || 1; t.turn = t.turn || 0; t.cap = t.seats ? t.seats.length : 0; if (t.al === undefined) t.al = G.SIZES[t.s].al;
  if (t.cost === undefined) t.cost = KL[t.lvl] * (t.proj ? t.pk || 5 : 1);
  if (t.pay === undefined && t.cap) { const r = RL[t.lvl] * (t.q || 1) * (t.proj ? 3.2 : 1) * t.dur / t.cap, e = Math.pow(10, Math.max(0, Math.floor(Math.log10(r)) - 1)); t.pay = Math.max(1, Math.round(r / e) * e); }
}
G.T = T;
G.ORDER = Object.keys(T);
G.GAMES = G.ORDER.filter(k => T[k].pay && !T[k].need);
/* Gibt es das Gerät in dieser Stadt? */
G.hat = (t, city) => T[t].c === undefined || T[t].c === city;

G.TABS = [
  { id: 'auto', n: 'Automaten' },
  { id: 'attr', n: 'Attraktionen' },
  { id: 'fahr', n: 'Fahrgeschäfte' },
  { id: 'serv', n: 'Service' },
  { id: 'deko', n: 'Nischen' },
  { id: 'proj', n: 'Großprojekt' },
];
G.FAM = { klassik: 'Klassiker', sport: 'Sport', digital: 'Digital', show: 'Show', kirmes: 'Kirmes', serv: 'Service', deko: 'Deko' };
G.FAMTXT = { klassik: '#fff', sport: '#fff', show: '#fff' };
G.FAMCOL = { klassik: '#e3342b', sport: '#1d56d8', digital: '#1aa6a0', show: '#7a3fb3', kirmes: '#f58024' };

/* ---------- Gerätestufen ----------------------------------------------
   Alle 10 Stufen wird umgebaut: neues Aussehen und ein Einnahmesprung.   */
G.STEP = 10; G.TIERS = 10; G.MAXSTUFE = 200;
G.tier = l => Math.min(G.TIERS, Math.floor(l / G.STEP));
G.TIERN = ['Serie', 'Neu lackiert', 'Mit Leuchtsockel', 'Mit Schild', 'Auf dem Podest', 'Chromausgabe', 'Mit Neonbogen', 'Mit Scheinwerfern', 'Goldrand', 'Goldausgabe', 'Legende'];
G.STEPMUL = 1.5;
G.upCost = (t, l) => T[t].cost * (T[t].proj ? .1 : .36) * Math.pow(1.185, l - 1);
G.lvMul = (l, step = G.STEPMUL) => (1 + .2 * (l - 1)) * Math.pow(step, Math.min(15, Math.floor(l / G.STEP)));
G.PHASES = [1, .55, .8, 1.15];      // Bauabschnitte eines Großprojekts, Anteil am Preis

/* ---------- Spezialisierung ab Stufe 25 und Stufe 100 ------------------ */
G.SPEC = [
  { lvl: 25, o: {
    kasse: { n: 'Kassenmagnet', txt: '+60 % Einnahmen' },
    ruhm:  { n: 'Publikumsliebling', txt: 'Doppelter Ruf, zieht 50 % mehr Gäste an' },
    tempo: { n: 'Schnellstart', txt: 'Spiele dauern 25 % kürzer' } } },
  { lvl: 100, o: {
    regen: { n: 'Ticketregen', txt: 'Vierfache Tickets, Gäste bleiben 1 Runde länger' },
    zaeh:  { n: 'Unkaputtbar', txt: 'Geht nie wieder kaputt, +40 % Einnahmen' },
    stern: { n: 'Raumstar', txt: '+20 % Einnahmen für alle Geräte im Raum' } } },
];

/* ---------- Grundstücke und ihre Bauplätze ------------------------------
   Plätze: [Größe, x, z, Blickrichtung] relativ zur linken hinteren Ecke.
   Blickrichtung 0 = zur Straße. Zwischen den Plätzen bleiben Gänge frei.  */
G.PLOTS = [
  { r: [18, 32, 9, 8],   k: 'h', b: [['s', 0, 0], ['s', 1, 0], ['s', 2, 0], ['m', 5, 0], ['s', 0, 4], ['s', 1, 4], ['s', 2, 4], ['s', 6, 4], ['s', 7, 4], ['s', 8, 4], ['d', 0, 7], ['d', 7, 7]] },
  { r: [27, 32, 7, 8],   k: 'h', b: [['m', 0, 0], ['m', 4, 0], ['s', 1, 4], ['s', 2, 4], ['s', 4, 4], ['s', 5, 4], ['d', 0, 7], ['d', 5, 7]] },
  { r: [11, 32, 7, 8],   k: 'h', b: [['s', 0, 0], ['s', 1, 0], ['m', 3, 0], ['m', 0, 4], ['m', 4, 4], ['d', 0, 7], ['d', 5, 7]] },
  { r: [18, 22, 16, 10], k: 'h', b: [['l', 0, 0], ['l', 10, 0], ['s', 7, 3], ['s', 8, 3], ['d', 0, 9], ['d', 14, 9]] },
  { r: [4, 22, 14, 10],  k: 'h', b: [['l', 0, 0], ['m', 8, 0], ['m', 11, 0], ['s', 8, 4], ['s', 9, 4], ['s', 10, 4], ['s', 11, 4], ['s', 12, 4], ['s', 13, 4], ['d', 1, 9], ['d', 11, 9]] },
  { r: [4, 32, 7, 8],    k: 'h', b: [['m', 0, 0], ['m', 4, 0], ['s', 0, 4], ['s', 1, 4], ['s', 2, 4], ['s', 4, 4], ['s', 5, 4], ['s', 6, 4], ['d', 0, 7], ['d', 5, 7]] },
  { r: [34, 22, 14, 18], k: 'h', b: [['l', 0, 0], ['l', 8, 0], ['l', 0, 9], ['m', 8, 9], ['m', 11, 9], ['s', 8, 13], ['s', 9, 13], ['s', 10, 13], ['s', 11, 13], ['s', 12, 13], ['s', 13, 13], ['d', 8, 17], ['d', 12, 17]] },
  { r: [4, 4, 22, 18],   k: 'p', b: [['x', 1, 1], ['x', 13, 1], ['x', 1, 9], ['x', 13, 9], ['s', 10, 2], ['s', 11, 2], ['m', 9, 10], ['d', 2, 17], ['d', 14, 17]] },
  { r: [26, 4, 22, 18],  k: 'p', b: [['xl', 3, 1], ['m', 2, 13], ['m', 5, 13], ['s', 9, 13], ['s', 10, 13], ['m', 12, 13], ['m', 17, 13], ['d', 4, 17], ['d', 10, 17]] },
];
/* Aus einem großen Platz werden zwei mittlere und sechs kleine. Welche, hängt an der Stadt. */
const TEIL = [['m', 0, 0], ['m', 3, 0], ['s', 0, 4], ['s', 1, 4], ['s', 2, 4], ['s', 3, 4], ['s', 4, 4], ['s', 5, 4]];
const SL = {};
G.slots = city => SL[city] || (SL[city] = (() => {
  const out = [], C = G.CITIES[city];
  G.PLOTS.forEach((p, i) => { let n = 0; const add = (s, x, z) => { const q = G.SIZES[s], X = p.r[0] + x, Z = p.r[1] + z, g = []; if (s !== 'd') for (let a = 0; a < q.w; a++) g.push([X + a, Z + q.d]); out.push({ id: i * 100 + n++, plot: i, s, x: X, z: Z, w: q.w, d: q.d, g }); };
    p.b.forEach(([s, x, z], j) => { if (s === 'l' && (C.teil || []).includes(i * 100 + j)) for (const [a, b, c] of TEIL) add(a, x + b, z + c); else add(s, x, z); }); });
  return out;
})());

/* ---------- Städte ------------------------------------------------------
   p     Preisniveau (Kosten und Einnahmen)   h  wie teuer Geräte dort sind
   xp    wie viel Ruf ein Level braucht       lv ab welchem Level die Grundstücke
   gast  wer kommt, Gewicht je Gästeart       teil geteilte große Plätze */
G.CITIES = [
  { n: 'Kleinstadt', der: 'die Kleinstadt', hin: 'in die Kleinstadt', wo: 'in der Kleinstadt', p: 1, h: 1, xp: 1, th: 'klein', txt: 'Fachwerk, Bäcker, Modelleisenbahn.', regel: '', lv: [1, 3, 5, 8, 10, 7, 11, 12, 13], teil: [310, 600],
    pl: ['Ladenlokal', 'Videothek', 'Bäckerei', 'Lagerhalle', 'Autowerkstatt', 'Eiscafé', 'Supermarkt', 'Festwiese', 'Güterbahnhof'], gast: { kind: 1.2, profi: .6, fam: 1.2, tour: .3 } },
  { n: 'Seebad', der: 'das Seebad', hin: 'ins Seebad', wo: 'im Seebad', p: 10, h: 1.25, xp: 1.15, th: 'see', txt: 'Strandkörbe, Möwen, zahlungskräftige Kurgäste.', regel: 'Wetter: Regen füllt die Halle und leert das Freigelände. Sonne macht es umgekehrt.', lv: [1, 3, 5, 6, 12, 9, 13, 8, 15], teil: [602],
    pl: ['Ladenlokal', 'Surfshop', 'Fischbude', 'Bootshalle', 'Bootsmotoren', 'Eiscafé', 'Kaufhaus', 'Strandwiese', 'Seebrücke'], gast: { kind: 1, profi: .4, fam: 1.5, tour: 1 } },
  { n: 'Skiort', der: 'der Skiort', hin: 'in den Skiort', wo: 'im Skiort', p: 80, h: 1.4, xp: 1.35, th: 'ski', txt: 'Schnee bis zum Fensterbrett, Hüttengaudi bis Mittag.', regel: 'Saison: Auf ruhige Wochen folgt die Hochsaison mit voller Gondel im Minutentakt.', lv: [1, 3, 5, 8, 11, 7, 12, 13, 16], teil: [300],
    pl: ['Ladenlokal', 'Skiverleih', 'Hüttenbäcker', 'Pistenhalle', 'Schneemobile', 'Eiscafé', 'Sportmarkt', 'Übungshang', 'Gipfelwiese'], gast: { kind: .9, profi: 1.1, fam: 1.2, tour: .8 } },
  { n: 'Großstadt', der: 'die Großstadt', hin: 'in die Großstadt', wo: 'in der Großstadt', p: 700, h: 1.55, xp: 1.4, th: 'gross', txt: 'Hochhäuser, Laufkundschaft, keine Parkplätze.', regel: 'Konkurrenz: Die Blitz-Halle wirbt dir Gäste ab. Und jede Minute ist Miete fällig.', lv: [1, 2, 4, 7, 10, 9, 11, 13, 17], teil: [],
    pl: ['Ladenlokal', 'Spätkauf', 'Bagelbar', 'Fabrik', 'Taxihof', 'Froyo-Bar', 'Einkaufszentrum', 'Stadtpark', 'Güterbahnhof'], gast: { kind: .6, profi: 1.6, fam: .7, tour: 1.1 } },
  { n: 'Casino-Stadt', der: 'die Casino-Stadt', hin: 'in die Casino-Stadt', wo: 'in der Casino-Stadt', p: 6000, h: 1.7, xp: 1.3, th: 'casino', txt: 'Neon bis zum Horizont. Uhren hängen hier keine.', regel: 'Risiko: Viele VIPs, dazu Beteiligungen, die sich vervielfachen oder platzen.', lv: [1, 3, 4, 8, 10, 6, 13, 15, 18], teil: [408],
    pl: ['Ladenlokal', 'Pfandleihe', 'Donutladen', 'Filmlager', 'Limousinen', 'Eisbar', 'Outlet', 'Poolgarten', 'Alter Flugplatz'], gast: { kind: .3, profi: .9, fam: .5, tour: 1.8 } },
  { n: 'Mondbasis', der: 'die Mondbasis', hin: 'zur Mondbasis', wo: 'auf der Mondbasis', p: 50000, h: 1.85, xp: 1.15, th: 'mond', txt: 'Wenig Luft, wenig Konkurrenz.', regel: 'Versorgung: Jedes Gerät braucht Strom, jeder Gast Sauerstoff. Solarmasten und Gärten liefern beides.', lv: [1, 3, 6, 9, 12, 8, 14, 15, 18], teil: [300, 602],
    pl: ['Ladenlokal', 'Funkstation', 'Kombüse', 'Frachthalle', 'Roverwerk', 'Kühlkuppel', 'Mondmarkt', 'Kraterfeld', 'Startrampe'], gast: { kind: .7, profi: 1.2, fam: .8, tour: 1.3 } },
];
G.PLOTN = (city, i) => G.CITIES[city].pl[i];
G.plotLvl = (city, i) => G.CITIES[city].lv[i];
G.plotCost = (city, i) => i ? KL[G.plotLvl(city, i)] * 1.25 * G.CITIES[city].p * G.CITIES[city].h : 0;
G.projekt = city => G.ORDER.find(k => T[k].proj && T[k].c === city);

/* ---------- Gäste ------------------------------------------------------- */
G.GAST = {
  kind:  { n: 'Kinder',    fam: ['klassik', 'kirmes'], pay: .75, pl: 1, dreck: 1.8, wunsch: 'Klassiker und Kirmes. Lassen viel fallen.' },
  vip:   { n: 'VIP',       fam: ['show'], pay: 8, pl: 3, dreck: 0, wunsch: 'Umgebaute Geräte ab Stufe 20. Zahlt das Achtfache.' },
  party: { n: 'Geburtstagskinder', fam: ['kirmes', 'klassik'], pay: 1, pl: 0, dreck: 2, wunsch: 'Alles, sofort, gleichzeitig.' },
  profi: { n: 'Profis',    fam: ['sport', 'digital'], pay: 1.35, pl: 1, dreck: .6, wunsch: 'Sport und Digital ab Stufe 10. Wiederholen gern.' },
  fam:   { n: 'Familien',  fam: ['kirmes', 'show'], pay: 1, pl: 0, dreck: 1, wunsch: 'Kirmes und Show, dazu Essen und Toiletten.' },
  tour:  { n: 'Touristen', fam: ['show'], pay: 1.6, pl: 0, dreck: .8, wunsch: 'Show und alles, was es nur in dieser Stadt gibt.' },
  sammel: { n: 'Sammler',  fam: ['klassik'], pay: 1, pl: 2, dreck: .5, wunsch: 'Tickets. Kommen nur, wenn du eine Preistheke hast.' },
  blog:  { n: 'Influencer', fam: ['show', 'digital'], pay: 0, pl: 2, dreck: 0, wunsch: 'Schöne Räume.' },
  amt:   { n: 'Ordnungsamt', fam: [], pay: 0, pl: 9, dreck: 0, wunsch: 'Saubere Böden, heile Geräte.' },
};
G.GK = Object.keys(G.GAST);

/* ---------- Personal -------------------------------------------------- */
G.STAFF = {
  putz: { n: 'Reinigung', cost: 140, grow: 3.4, lvl: 2, max: 6, color: '#2f9fd8', txt: 'Räumt Müll weg, zuerst im schmutzigsten Raum.', up: 'Schneller unterwegs, fegt zügiger' },
  technik: { n: 'Technik', cost: 340, grow: 3.8, lvl: 3, max: 6, color: '#f0572e', txt: 'Repariert defekte Geräte und wartet, bevor etwas ausfällt.', up: 'Repariert schneller' },
  anim: { n: 'Maskottchen', cost: 15e3, grow: 4.6, lvl: 5, max: 4, color: '#ffc83d', txt: 'Tanzt im Gang. Geräte in der Nähe nehmen mehr ein.', up: 'Größerer Umkreis, mehr Bonus' },
  kellner: { n: 'Bauchladen', cost: 28e4, grow: 4.6, lvl: 7, max: 5, color: '#e3342b', txt: 'Bringt Snacks direkt zu hungrigen und durstigen Besuchern.', up: 'Verkauft mehr pro Runde' },
  chef: { n: 'Filialleitung', cost: 3200, grow: 1, lvl: 4, max: 1, color: '#2b1630', txt: 'Hält den Laden am Laufen, wenn du weg oder in einer anderen Stadt bist.', up: 'Längere Offline-Zeit, mehr Offline-Einnahmen' },
};
G.trainCost = (r, l) => G.STAFF[r].cost * 3.2 * Math.pow(4.2, l);
G.NAMES = ['Uwe', 'Gitte', 'Cem', 'Jolanta', 'Rolf', 'Aylin', 'Heinz', 'Mandy', 'Pavel', 'Birte', 'Detlef', 'Samira',
  'Kalle', 'Ilona', 'Tarek', 'Swantje', 'Horst', 'Leyla', 'Günni', 'Marta', 'Enno', 'Dilek', 'Wolle', 'Petra',
  'Milan', 'Frauke', 'Ömer', 'Silke'];
/* Stärken: jede Kraft bringt eine mit */
G.TRAITS = {
  flink:   { n: 'Flink', txt: 'Läuft 35 % schneller' },
  gruend:  { n: 'Gründlich', txt: 'Arbeitet 45 % schneller am Einsatzort' },
  lern:    { n: 'Lernt schnell', txt: 'Sammelt doppelt so viel Erfahrung' },
  kumpel:  { n: 'Kumpeltyp', txt: 'Hebt die Laune der Gäste, denen er begegnet' },
  stamm:   { n: 'Revierkenner', txt: 'Im festen Raum doppelt so schnell' },
  sparsam: { n: 'Spürnase', txt: 'Findet beim Arbeiten öfter Kleingeld und Tickets' },
};
G.staffXp = l => 14 * Math.pow(1.62, l - 1);     // Einsätze bis zur nächsten Erfahrungsstufe
G.STAFFMAX = 10;

/* ---------- Aktionen (aktive Boosts mit Abklingzeit) ------------------- */
G.BOOSTS = {
  bus:   { n: 'Reisebus',    lvl: 3, cd: 300, dur: 0,  txt: 'Ein Bus voller Besucher hält vor der Tür.' },
  happy: { n: 'Happy Hour',  lvl: 5, cd: 420, dur: 60, txt: 'Eine Minute lang doppelte Einnahmen.' },
  putz:  { n: 'Großputz',    lvl: 7, cd: 480, dur: 0,  txt: 'Alles sauber, alles repariert. Sofort.' },
};

/* ---------- Forschung: gilt in allen Städten, für immer ------------------
   Bezahlt wird mit Ideen: eine je Ruf-Level, dazu Ziele und Erfolge.      */
G.ZWEIGE = { kasse: 'Kasse', werbung: 'Werbung', technik: 'Technik', haus: 'Haus', team: 'Team', spiel: 'Spieltrieb' };
G.FORSCH = {
  a1: { z: 'kasse', c: 2,  n: 'Preisschilder',    txt: '+15 % Einnahmen' },
  a2: { z: 'kasse', c: 5,  n: 'Zehnerkarte',      txt: 'Jeder Gast spielt eine Runde mehr' },
  a3: { z: 'kasse', c: 9,  n: 'Happy Hour plus',  txt: 'Happy Hour dauert 100 Sekunden' },
  a4: { z: 'kasse', c: 15,  n: 'Dauerkarte',       txt: '+35 % Einnahmen' },
  a5: { z: 'kasse', c: 20, n: 'Großabnehmer',     txt: 'Geräte und Stufen kosten 12 % weniger' },
  a6: { z: 'kasse', c: 32, n: 'Sammlerwert',      txt: 'Jeder Umbau bringt ×1,6 statt ×1,5' },
  b1: { z: 'werbung', c: 2,  n: 'Plakate',         txt: '+15 % Gäste' },
  b2: { z: 'werbung', c: 5,  n: 'Busreisen',       txt: 'Der Reisebus ist doppelt so schnell wieder da' },
  b3: { z: 'werbung', c: 9,  n: 'Zielgruppe',      txt: 'Du wählst, welche Gäste bevorzugt kommen' },
  b4: { z: 'werbung', c: 15,  n: 'Promi-Kartei',    txt: 'VIPs kommen doppelt so oft' },
  b5: { z: 'werbung', c: 20, n: 'Kultstatus',      txt: '+30 % Gäste' },
  b6: { z: 'werbung', c: 28, n: 'Fernsehteam',     txt: 'Turniere, Kontrollen und Influencer zahlen doppelt' },
  c1: { z: 'technik', c: 2,  n: 'Ersatzteillager', txt: '30 % weniger Verschleiß' },
  c2: { z: 'technik', c: 5,  n: 'Umzugskisten',    txt: 'Verkaufen bringt 90 % statt 60 % zurück' },
  c3: { z: 'technik', c: 9,  n: 'Notstrom',        txt: 'Bei Stromausfall laufen die Geräte weiter' },
  c4: { z: 'technik', c: 13,  n: 'Schnelllader',    txt: 'Alle Spiele laufen 10 % kürzer' },
  c5: { z: 'technik', c: 20, n: 'Selbstdiagnose',  txt: 'Defekte Geräte starten nach 40 Sekunden von allein neu' },
  c6: { z: 'technik', c: 26, n: 'Serienfertigung', txt: 'Neue Geräte starten auf Stufe 10' },
  d1: { z: 'haus', c: 2,  n: 'Duftspender',      txt: 'Gäste stören sich später an Müll' },
  d2: { z: 'haus', c: 5,  n: 'Klimaanlage',      txt: 'Bessere Laune beim Reinkommen' },
  d3: { z: 'haus', c: 9,  n: 'Saugroboter',      txt: 'Räumt in jedem Raum nach und nach Müll weg' },
  d4: { z: 'haus', c: 13,  n: 'Innenarchitektur', txt: 'Deko wirkt 40 % stärker' },
  d5: { z: 'haus', c: 20, n: 'Themenwelten',     txt: 'Raumthemen bringen anderthalbmal so viel' },
  d6: { z: 'haus', c: 26, n: 'Zwillingsthema',   txt: 'Ein Raum darf zwei Themen haben' },
  e1: { z: 'team', c: 2,  n: 'Schulungsraum',    txt: 'Personal sammelt doppelt Erfahrung' },
  e2: { z: 'team', c: 5,  n: 'Nachtschicht',     txt: '+4 Stunden Offline-Zeit, +15 % Offline-Einnahmen' },
  e3: { z: 'team', c: 9,  n: 'Pausenraum',       txt: 'Zwei Stellen mehr in jeder Rolle' },
  e4: { z: 'team', c: 13,  n: 'Betriebsrente',    txt: 'Einstellen und Schulen kosten die Hälfte' },
  e5: { z: 'team', c: 18, n: 'Filialnetz',       txt: 'Jede weitere Stadt bringt 15 % statt 7 % auf alle Einnahmen' },
  e6: { z: 'team', c: 24, n: 'Starthilfe',       txt: 'Neue Städte beginnen mit dem Hundertfachen in der Kasse' },
  f1: { z: 'spiel', c: 2,  n: 'Ticketdrucker',   txt: '+60 % Tickets' },
  f2: { z: 'spiel', c: 5,  n: 'Freispiel',       txt: 'Zwei Versuche mehr beim Selberspielen' },
  f3: { z: 'spiel', c: 9,  n: 'Münzmagnet',      txt: 'Goldmünzen rollen doppelt so oft und bringen das Doppelte' },
  f4: { z: 'spiel', c: 13,  n: 'Sammlerauge',     txt: 'Doppelte Chance auf Sammlerstücke' },
  f5: { z: 'spiel', c: 18, n: 'Jackpot',         txt: 'Jedes hundertste Spiel zahlt das Fünfzigfache' },
  f6: { z: 'spiel', c: 24, n: 'Museum',          txt: 'Jedes Sammlerstück bringt +2 % statt +1 %' },
};
G.FO = Object.keys(G.FORSCH);
G.vorher = k => k[1] === '1' ? null : k[0] + (k[1] - 1);

/* ---------- Preisregal: wird mit Tickets gefüllt, gilt überall ----------- */
G.PREISE = [
  { k: 'gummi',  n: 'Flummi',            c: 100,     txt: '+4 % Kinder', e: ['kind', .25] },
  { k: 'kaugummi', n: 'Kaugummiring',    c: 300,    txt: 'Sammler kommen häufiger', e: ['sammel', .4] },
  { k: 'yoyo',   n: 'Leucht-Jo-Jo',      c: 800,    txt: '+5 % Einnahmen', e: ['pay', .05] },
  { k: 'kapsel', n: 'Überraschungs\u00adkapsel', c: 2000,  txt: '+5 % Gäste', e: ['want', .05] },
  { k: 'karten', n: 'Quartett',          c: 4500,   txt: 'Mehr Familien', e: ['fam', .25] },
  { k: 'baer',   n: 'Plüschbär',         c: 9000,   txt: '+8 % Einnahmen', e: ['pay', .08] },
  { k: 'brille', n: 'Party-Brille',      c: 17e3,   txt: 'Mehr Touristen', e: ['tour', .3] },
  { k: 'pokal',  n: 'Plastikpokal',      c: 30e3,   txt: 'Mehr Profis', e: ['profi', .3] },
  { k: 'lampe',  n: 'Lavalampe',         c: 50e3,   txt: '+8 % Gäste', e: ['want', .08] },
  { k: 'radio',  n: 'Kofferradio',       c: 80e3,   txt: '+12 % Einnahmen', e: ['pay', .12] },
  { k: 'brett',  n: 'Skateboard',        c: 120e3,   txt: '+15 % Ruf', e: ['ruf', .15] },
  { k: 'konsole', n: 'Spielkonsole',     c: 180e3,   txt: 'Sammler bleiben länger', e: ['sammel', .6] },
  { k: 'riese',  n: 'Riesenplüsch',      c: 260e3,   txt: '+15 % Einnahmen', e: ['pay', .15] },
  { k: 'roller', n: 'Motorroller',       c: 370e3,   txt: '+12 % Gäste', e: ['want', .12] },
  { k: 'reise',  n: 'Fernreise',         c: 500e3,    txt: '+20 % Einnahmen', e: ['pay', .2] },
];

/* ---------- Sammlung: vier Reihen zu sechs Stücken ------------------------ */
G.SAMMLUNG = [
  { n: 'Gründerzeit', b: '+10 % Einnahmen', e: ['pay', .1], o: ['Wahrsagerin 1904', 'Kaugummispender 1911', 'Grammofonkasten 1919', 'Liebestester 1926', 'Pferderennbahn 1931', 'Schießbude 1938'] },
  { n: 'Chrom und Röhren', b: '+10 % Gäste', e: ['want', .1], o: ['Kugelspiel 1947', 'Musiktruhe 1951', 'Muskelprobe 1955', 'Raketenritt 1958', 'Astro-Flipper 1962', 'Filmkasten 1966'] },
  { n: 'Goldenes Zeitalter', b: '+25 % Tickets', e: ['tix', .25], o: ['Tennis-Tisch 1972', 'Invasoren 1978', 'Punktefresser 1980', 'Klempner 1981', 'Panzerkommando 1983', 'Tastentanz 1987'] },
  { n: 'Prototypen', b: '+15 % Ruf', e: ['ruf', .15], o: ['Hologramm-Duell', 'Duftautomat', 'Wetterautomat', 'Zeitlupen-Flipper', 'Greifer mit Daumen', 'Automat ohne Schlitz'] },
];

/* ---------- Ruf-Level -------------------------------------------------- */
G.xpFor = (l, city = 0) => Math.round(24 * Math.pow(l, 1.6) * Math.pow(1.335, l - 1) * (l === 1 ? .8 : .52 + .48 * Math.min(1, (l - 1) / 7)) * (l < 4 ? 1 : G.CITIES[city].xp));
G.MAXLVL = 40;
G.MAXVIS = 132;          // so viele Figuren laufen höchstens herum; mehr Andrang erhöht die Einnahmen je Figur

/* ---------- Ziele je Stadt ------------------------------------------------
   c: Bedingung   n: Zielwert   m: Groschen   min: Minuten laufender Einnahmen
   i: Ideen (sonst 1)                                                        */
const own = (k, t, tip, o) => ({ c: 'own:' + k, n: 1, t, tip, min: 2, ...o });
G.GOALS = [
  /* Kleinstadt: lernt das Spiel an */ [
    { c: 'own:video', n: 2, t: 'Stell einen zweiten Videoautomaten auf', tip: 'Tipp auf einen freien Platz am Boden und such ein Gerät aus.', m: 60 },
    { c: 'served', n: 6, t: 'Lass 6 Gäste spielen', tip: 'Jedes Spiel bringt Groschen. Gäste kommen von allein.', m: 60 },
    own('flipper', 'Kauf einen Flipper', 'Er passt auf jeden kleinen Platz.', { m: 80, min: 0 }),
    { c: 'maxlvl', n: 3, t: 'Rüste ein Gerät auf Stufe 3 auf', tip: 'Gerät antippen, dann Aufrüsten.', m: 100 },
    { c: 'level', n: 2, t: 'Erreiche Ruf-Level 2', tip: 'Zufriedene Gäste bringen Ruf. Ruf schaltet Geräte frei.', m: 120 },
    { c: 'forsch', n: 1, t: 'Erforsche etwas', tip: 'Für jedes Ruf-Level gibt es eine Idee. Einlösen kannst du sie im Büro.', m: 150 },
    { c: 'tapfix', n: 1, t: 'Repariere ein Gerät von Hand', tip: 'Defekte Geräte zeigen einen Schraubenschlüssel. Mehrmals antippen.', m: 150 },
    { c: 'staff:putz', n: 1, t: 'Stell eine Reinigungskraft ein', tip: 'Unter Personal.', m: 150 },
    own('greifer', 'Hol dir einen Greifautomaten', 'Tipp ihn danach an: Du kannst selbst greifen.', { m: 220, min: 0 }),
    { c: 'staff:technik', n: 1, t: 'Stell jemanden für die Technik ein', m: 500 },
    { c: 'maxlvl', n: 10, t: 'Bring ein Gerät auf Stufe 10', tip: 'Alle 10 Stufen wird umgebaut: neues Aussehen, anderthalbfache Einnahmen.', m: 700, min: 1 },
    { c: 'room:1', n: 1, t: 'Übernimm die Videothek nebenan', tip: 'Unter Räume. Oder direkt das Gebäude antippen.', m: 900 },
    { c: 'thema', n: 1, t: 'Gib einem Raum ein Thema', tip: 'Füll mindestens 60 % der Plätze eines Raums mit Geräten einer Familie.', m: 1200, min: 1 },
    { c: 'boost:bus', n: 1, t: 'Bestell einen Reisebus', tip: 'Die runden Knöpfe am rechten Rand.', m: 1200 },
    own('theke', 'Bau eine Preistheke', 'Gäste bekommen dann Tickets. Damit füllst du im Büro das Preisregal.', { m: 2500, min: 1 }),
    { c: 'staff:chef', n: 1, t: 'Stell eine Filialleitung ein', tip: 'Dann verdienst du auch, wenn das Spiel zu ist.', m: 4000, min: 1 },
    own('imbiss', 'Eröffne einen Imbiss', 'Hungrige Gäste gehen sonst früher.', { m: 4000, min: 1 }),
    { c: 'preis', n: 1, t: 'Leg den ersten Preis ins Regal', tip: 'Büro, Preisregal.' },
    own('kicker', 'Stell einen Tischkicker auf', 'Den gibt es nur in der Kleinstadt.'),
    { c: 'sauber', n: 90, t: 'Halte alle Räume zu 90 % sauber', tip: 'Mülleimer in die Nischen, Reinigung in die schmutzigsten Räume. Die Werte stehen unter Räume.' },
    own('wc', 'Bau Toiletten'),
    { c: 'spec', n: 1, t: 'Spezialisiere ein Gerät', tip: 'Ab Stufe 25 wählst du eine Richtung.' },
    { c: 'ev', n: 1, t: 'Besteh ein Ereignis', tip: 'Turnier, Kontrolle oder Influencer. Oben erscheint, was zu tun ist.' },
    own('golf', 'Eröffne den Schwarzlicht-Minigolf', 'Große Plätze gibt es in der Lagerhalle.', { min: 3 }),
    { c: 'visitors', n: 60, t: 'Hab 60 Gäste gleichzeitig da', min: 3 },
    own('scooter', 'Bau einen Autoscooter', '', { min: 3 }),
    { c: 'room:8', n: 1, t: 'Kauf den Güterbahnhof', tip: 'Dort ist der Bauplatz für dein Großprojekt.', min: 4 },
    { c: 'proj', n: 4, t: 'Bau das Riesenrad fertig', tip: 'Vier Bauabschnitte. Danach steht dir das Seebad offen.', min: 5, i: 5 },
  ],
  /* Seebad */ [
    { c: 'level', n: 3, t: 'Mach dir im Seebad einen Namen', tip: 'Oben rechts siehst du das Wetter und was als Nächstes kommt.', min: 2 },
    own('muschel', 'Stell einen Muschelschieber auf', 'Den gibt es nur hier. Er wirft viele Tickets aus.'),
    { c: 'regen', n: 1, t: 'Übersteh einen Regenschauer', tip: 'Bei Regen drängen alle in die Halle. Halte Plätze frei.' },
    { c: 'staffAll', n: 4, t: 'Beschäftige 4 Leute' },
    own('spritz', 'Eröffne das Spritzduell', '', {}),
    { c: 'park', n: 1, t: 'Kauf die Strandwiese', tip: 'Bei Sonne wollen alle nach draußen.', min: 3 },
    { c: 'deko', n: 5, t: 'Bring einen Raum auf Ambiente 5', tip: 'Deko in den Nischen wirkt auf den ganzen Raum.', min: 2 },
    { c: 'tix', n: 2500, t: 'Lass insgesamt 2.500 Tickets drucken', min: 2 },
    own('welle', 'Stell einen Wellenreiter auf', '', { min: 3 }),
    { c: 'gast:tour', n: 120, t: 'Bediene 120 Touristen', tip: 'Sie wollen Show und Geräte, die es nur hier gibt.', min: 3 },
    own('tret', 'Leg den Tretbootsee an', 'Braucht einen Platz für Fahrgeschäfte auf der Strandwiese.', { min: 3 }),
    { c: 'umbau2', n: 8, t: 'Bring 8 Geräte auf Stufe 20', min: 3 },
    { c: 'stars', n: 4, t: 'Halte 4 Sterne', tip: 'Was stört, steht im Büro unter Gäste.', min: 3 },
    { c: 'fertigthema', n: 2, t: 'Gib zwei Räumen ein volles Thema', tip: 'Alle Plätze des Raums mit einer Familie. Service zählt nicht mit.', min: 4 },
    own('aqua', 'Eröffne das Aquarium', '', { min: 4 }),
    { c: 'visitors', n: 120, t: 'Hab 120 Gäste gleichzeitig da', min: 4 },
    { c: 'room:8', n: 1, t: 'Kauf die Seebrücke', min: 4 },
    { c: 'proj', n: 4, t: 'Bau die Achterbahn fertig', tip: 'Danach geht es in den Skiort.', min: 5, i: 6 },
  ],
  /* Skiort */ [
    { c: 'level', n: 3, t: 'Lern den Skiort kennen', tip: 'Die Anzeige oben zeigt, wann die Hochsaison beginnt.', min: 2 },
    own('huette', 'Bau eine Almhütte', 'In der Kälte haben alle schneller Hunger und Durst. Die Hütte stillt beides.'),
    { c: 'saison', n: 1, t: 'Übersteh eine Hochsaison', tip: 'Jede Minute kommt eine volle Gondel. Vorher aufrüsten.', min: 3 },
    { c: 'raum', n: 2, t: 'Gib zwei Leuten einen festen Raum', tip: 'Personal, Team: In festen Räumen arbeiten sie schneller.' },
    own('ski', 'Stell einen Skisimulator auf', '', { min: 3 }),
    { c: 'kantine', n: 3, t: 'Hab 3 Plätze zum Essen und Trinken', tip: 'Getränkeautomat, Imbiss und Almhütte zählen.', min: 2 },
    own('stock', 'Eröffne die Eisstockbahn', '', { min: 3 }),
    { c: 'gast:profi', n: 200, t: 'Bediene 200 Profis', tip: 'Sie mögen Sport und Digital ab Stufe 10.', min: 3 },
    { c: 'mini', n: 5, t: 'Spiel fünfmal selbst', tip: 'Greifautomat oder Flipper antippen, dann Selbst spielen.', min: 2 },
    { c: 'erfahren', n: 5, t: 'Bring jemanden vom Team auf Erfahrung 5', min: 3 },
    { c: 'umbau3', n: 8, t: 'Bring 8 Geräte auf Stufe 30', min: 3 },
    { c: 'saison', n: 4, t: 'Übersteh vier Hochsaisons', min: 4 },
    { c: 'room:7', n: 1, t: 'Kauf den Übungshang', min: 4 },
    own('eis', 'Eröffne die Eislaufbahn', '', { min: 4 }),
    { c: 'ev', n: 6, t: 'Besteh hier 6 Ereignisse', min: 4 },
    { c: 'stars', n: 4.2, t: 'Halte 4,2 Sterne', min: 4 },
    { c: 'proj', n: 4, t: 'Bau die Bobbahn fertig', tip: 'Danach ruft die Großstadt.', min: 5, i: 7 },
  ],
  /* Großstadt */ [
    { c: 'level', n: 4, t: 'Fass Fuß in der Großstadt', tip: 'Die Miete geht jede Minute ab. Der Balken zeigt, wie viele Gäste die Blitz-Halle abwirbt.', min: 2 },
    { c: 'flyer', n: 1, t: 'Verteil Flyer gegen die Blitz-Halle', tip: 'Tipp oben auf die Anzeige der Konkurrenz.' },
    own('vr', 'Stell eine VR-Station auf'),
    { c: 'spec', n: 4, t: 'Spezialisiere 4 Geräte', min: 3 },
    own('karaoke', 'Eröffne eine Karaokebox', '', { min: 3 }),
    { c: 'rivale', n: 1, t: 'Drück die Blitz-Halle unter 20 %', tip: 'Gute Sterne und Flyer helfen.', min: 3 },
    { c: 'types', n: 14, t: 'Biete 14 verschiedene Spiele an', min: 3 },
    own('laser', 'Eröffne die Lasertag-Arena', '', { min: 3 }),
    { c: 'umbau4', n: 8, t: 'Bring 8 Geräte auf Stufe 40', min: 4 },
    { c: 'gast:profi', n: 500, t: 'Bediene 500 Profis', min: 3 },
    { c: 'sammlung', n: 6, t: 'Finde 6 Sammlerstücke', tip: 'Beim Selberspielen, bei Ereignissen und manchmal in Goldmünzen.', min: 4 },
    { c: 'fertigthema', n: 4, t: 'Gib vier Räumen ein volles Thema', min: 4 },
    own('kart', 'Bau die Kartbahn', '', { min: 4 }),
    { c: 'visitors', n: 220, t: 'Hab 220 Gäste gleichzeitig da', min: 4 },
    own('esport', 'Eröffne die E-Sport-Arena', '', { min: 4 }),
    { c: 'kauf', n: 1, t: 'Kauf die Blitz-Halle auf', tip: 'Ab Ruf-Level 15, über die Anzeige oben.', min: 5, i: 3 },
    { c: 'proj', n: 4, t: 'Bau die Showbühne fertig', tip: 'Danach öffnet die Casino-Stadt.', min: 5, i: 8 },
  ],
  /* Casino-Stadt */ [
    { c: 'level', n: 4, t: 'Komm in der Casino-Stadt an', tip: 'Oben findest du Beteiligungen. Hohes Risiko, hoher Gewinn.', min: 2 },
    own('bandit', 'Stell einen Einarmigen Banditen auf'),
    { c: 'invest', n: 1, t: 'Steig in eine Beteiligung ein', min: 2 },
    { c: 'gast:vip', n: 10, t: 'Bediene 10 VIPs', tip: 'Sie wollen Geräte ab Stufe 20.', min: 3 },
    own('black', 'Eröffne einen Blackjacktisch', '', { min: 3 }),
    own('glueck', 'Stell ein Glücksrad auf', '', { min: 3 }),
    { c: 'deko', n: 12, t: 'Bring einen Raum auf Ambiente 12', tip: 'Brunnen und Goldkugel brauchen einen mittleren Platz.', min: 3 },
    { c: 'gewinn', n: 3, t: 'Gewinn drei Beteiligungen', min: 4 },
    { c: 'umbau5', n: 8, t: 'Bring 8 Geräte auf Stufe 50', min: 4 },
    own('roulette', 'Eröffne einen Roulettetisch', '', { min: 4 }),
    { c: 'gast:vip', n: 60, t: 'Bediene 60 VIPs', min: 4 },
    own('magie', 'Eröffne die Magierbühne', '', { min: 4 }),
    { c: 'preis', n: 10, t: 'Hab 10 Preise im Regal', min: 4 },
    { c: 'stars', n: 4.4, t: 'Halte 4,4 Sterne', min: 4 },
    own('turm', 'Bau den Freifallturm', '', { min: 4 }),
    { c: 'maxlvl', n: 100, t: 'Bring ein Gerät auf Stufe 100', tip: 'Dann ist es eine Legende und bekommt eine zweite Spezialisierung.', min: 5, i: 3 },
    { c: 'proj', n: 4, t: 'Bau den Goldpalast fertig', tip: 'Danach geht es auf den Mond.', min: 5, i: 9 },
  ],
  /* Mondbasis */ [
    own('solar', 'Stell einen Solarmast auf', 'Jedes Gerät zieht Strom. Reicht er nicht, nehmen alle Geräte weniger ein.'),
    own('garten', 'Leg einen Sauerstoffgarten an', 'Ohne Luft kommen keine weiteren Gäste.'),
    { c: 'level', n: 5, t: 'Mach die Basis bekannt', min: 2 },
    own('robo', 'Eröffne das Roboterboxen', '', { min: 3 }),
    { c: 'kw', n: 40, t: 'Erzeuge 40 kW Strom', tip: 'Solarmasten passen in jede Nische.', min: 3 },
    own('gravi', 'Bau die Schwebekammer', '', { min: 3 }),
    { c: 'luft', n: 90, t: 'Hab Sauerstoff für 90 Gäste', min: 3 },
    { c: 'gast:tour', n: 600, t: 'Bediene 600 Touristen', min: 4 },
    { c: 'umbau6', n: 8, t: 'Bring 8 Geräte auf Stufe 60', min: 4 },
    own('planet', 'Eröffne das Planetarium', '', { min: 4 }),
    { c: 'fertigthema', n: 5, t: 'Gib fünf Räumen ein volles Thema', min: 4 },
    { c: 'sammlung', n: 14, t: 'Finde 14 Sammlerstücke', min: 5 },
    { c: 'forsch', n: 24, t: 'Erforsche 24 Projekte', min: 5 },
    own('rover', 'Bau den Rover-Parcours', '', { min: 5 }),
    { c: 'umbau10', n: 5, t: 'Hab 5 Legenden', tip: 'Geräte ab Stufe 100.', min: 5, i: 3 },
    { c: 'visitors', n: 350, t: 'Hab 350 Gäste gleichzeitig da', min: 5 },
    { c: 'proj', n: 4, t: 'Bring die Mondrakete zum Start', tip: 'Dein letztes Großprojekt.', min: 10, i: 12 },
  ],
];

/* ---------- Erfolge: einmal im ganzen Imperium --------------------------- */
G.ERFOLGE = [
  { k: 'spiele', n: [100, 2500, 25e3, 25e4], t: 'Dauerbetrieb', txt: '# Spiele verkauft' },
  { k: 'stufe', n: [10, 50, 100, 150], t: 'Tuningwerkstatt', txt: 'Ein Gerät auf Stufe #' },
  { k: 'fix', n: [5, 40, 150], t: 'Schraubenschlüssel', txt: '# Geräte selbst repariert' },
  { k: 'muell', n: [25, 200, 1000], t: 'Aufgehoben', txt: '# Stück Müll selbst weggeräumt' },
  { k: 'muenze', n: [3, 25, 100], t: 'Flinke Finger', txt: '# Goldmünzen gefangen' },
  { k: 'greifer', n: [1, 10, 40], t: 'Greifprofi', txt: '# Preise selbst gegriffen', eins: 'Einen Preis selbst gegriffen' },
  { k: 'flipper', n: [5e3, 25e3, 1e5], t: 'Kein Tilt', txt: '# Punkte in einem Flipperspiel' },
  { k: 'turnier', n: [1, 8, 25], t: 'Turnierleitung', txt: '# Turniere gewonnen', eins: 'Ein Turnier gewonnen' },
  { k: 'kontrolle', n: [1, 6, 18], t: 'Blitzblank', txt: '# Kontrollen bestanden', eins: 'Eine Kontrolle bestanden' },
  { k: 'vip', n: [5, 60, 300], t: 'Roter Teppich', txt: '# VIPs bedient' },
  { k: 'tix', n: [2000, 1e5, 1e6], t: 'Papierstau', txt: '# Tickets gedruckt' },
  { k: 'sammel', n: [3, 12, 24], t: 'Museumsreif', txt: '# Sammlerstücke gefunden' },
  { k: 'stadt', n: [1, 3, 6], t: 'Bauherr', txt: '# Großprojekte vollendet', eins: 'Ein Großprojekt vollendet' },
  { k: 'themen', n: [1, 4, 8], t: 'Durchgestylt', txt: '# Räume mit vollem Thema zugleich', eins: 'Ein Raum mit vollem Thema' },
];
G.erfText = (e, n) => n === 1 && e.eins || e.txt.replace('#', G.fmt(n, 1));

/* ---------- Beschwerden: was die Laune drückt --------------------------- */
G.GRIPES = {
  voll:   { n: 'Kein Platz am Gerät',    tip: 'Mehr Geräte aufstellen oder ein Schnellstart-Gerät wählen.' },
  warte:  { n: 'Zu lange gewartet',      tip: 'Beliebte Geräte doppelt aufstellen.' },
  dreck:  { n: 'Dreckige Räume',         tip: 'Mülleimer in die Nische, Reinigung einem Raum zuteilen.' },
  kaputt: { n: 'Defekte Geräte',         tip: 'Technik einstellen oder selbst reparieren.' },
  hunger: { n: 'Nichts zu essen',        tip: 'Imbiss bauen.' },
  durst:  { n: 'Nichts zu trinken',      tip: 'Getränkeautomat aufstellen.' },
  wc:     { n: 'Keine freie Toilette',   tip: 'Toiletten bauen.' },
  fad:    { n: 'Zu wenig Abwechslung',   tip: 'Neue Gerätetypen aufstellen.' },
  wunsch: { n: 'Nicht das Richtige dabei', tip: 'Schau unter Wer kommt, was die Gäste mögen.' },
  luft:   { n: 'Dicke Luft',             tip: 'Sauerstoffgarten bauen.' },
};

/* ---------- Ereignisse ---------------------------------------------------- */
G.EREIGNIS = {
  turnier:   { n: 'Turnier', lvl: 5, dur: 80 },
  kontrolle: { n: 'Kontrolle', lvl: 4, dur: 55 },
  blog:      { n: 'Influencer', lvl: 6, dur: 60 },
};

/* ---------- Zahlen auf Deutsch ------------------------------------------ */
const SUF = ['', 'Tsd.', 'Mio.', 'Mrd.', 'Bio.', 'Brd.', 'Trio.', 'Trd.', 'Quad.', 'Qrd.', 'Quint.', 'Qtd.'];
G.fmt = (v, short) => {
  if (!isFinite(v)) return '∞';
  const neg = v < 0; v = Math.abs(v);
  let s;
  if (v < 1e4) s = Math.floor(v).toLocaleString('de-DE');
  else {
    let e = Math.min(SUF.length - 1, Math.floor(Math.log10(v) / 3));
    let m = v / Math.pow(1000, e);
    if (m >= 999.5 && e < SUF.length - 1) { m /= 1000; e++; }
    const dec = m < 10 ? 2 : m < 100 ? 1 : 0;
    s = (Math.floor(m * 10 ** dec) / 10 ** dec).toLocaleString('de-DE', { maximumFractionDigits: dec, minimumFractionDigits: short ? 0 : dec }) + '\u00a0' + SUF[e];
  }
  return (neg ? '−' : '') + s;
};
G.fmtTime = s => {
  s = Math.max(0, Math.round(s));
  if (s < 60) return s + ' s';
  if (s < 3600) return Math.floor(s / 60) + ' min' + (s % 60 && s < 600 ? ' ' + (s % 60) + ' s' : '');
  return Math.floor(s / 3600) + ' h' + (Math.floor(s % 3600 / 60) ? ' ' + Math.floor(s % 3600 / 60) + ' min' : '');
};
})();
