#!/usr/bin/env node
// Streckenbilder – erzeugt je Strecke ein Vorschaubild (640 × 360, JPEG) für das
// Auslosen der nächsten Strecke („Glücksrad“-Streifen) und für die Strecken-Wahl.
//
// Das Skript startet das gebaute Spiel in Chromium (Playwright), eröffnet allein
// ein Rennen auf der jeweiligen Strecke, stellt die Fotokamera der Test-Hilfen
// (window.__kart.photo) auf einen festen Standort, setzt KI-Karts ins Bild
// (window.__kart.place), blendet alle Bedienelemente aus und fotografiert nur die
// Zeichenfläche: 1280 × 720 aufgenommen, sauber auf 640 × 360 verkleinert
// (glättet die Kanten), als JPEG gespeichert (höchstens etwa 60 KB).
//
// Aufruf (in kart-src/):
//   node tools/streckenbilder.cjs [Nummern …] [--base URL] [--signal HOST:PORT] [--out ORDNER] [--png] [--plan DATEI.json]
//     Nummern     Strecken (0 = erste, wie TRACK_DEFS in src/game/tracks.ts); ohne = alle
//     --base      Adresse des gebauten Spiels (Standard http://127.0.0.1:4173/)
//     --signal    PeerJS-Signalserver (Standard 127.0.0.1:9000)
//     --out       Ausgabeordner (Standard public/karten, relativ zu kart-src)
//     --png       zusätzlich das ungeschrumpfte PNG (1280 × 720) behalten
//     --plan      JSON-Datei { "<id>": Aufnahme | [Aufnahme, …] } – ersetzt die Aufnahmen
//                 unten probeweise; bei mehreren entstehen <id>-1.jpg, <id>-2.jpg … (zum Ausprobieren)
//   Beispiel:  npx vite build && (npx vite preview &) && node tools/streckenbilder.cjs 3 5
//
// Voraussetzungen:
//   - das Spiel gebaut und ausgeliefert (z. B. `npx vite build && npx vite preview` → Port 4173)
//   - ein PeerJS-Signalserver (z. B. `npx peerjs --port 9000 --path / --host 0.0.0.0`)
//   - Playwright mit Chromium (require('playwright')); läuft auch ohne Grafikkarte
//     (SwiftShader), dann aber langsam: rund 20–30 Sekunden je Strecke
//   - python3 mit PIL (Pillow) zum Verkleinern und Umwandeln nach JPEG
//
// Eine neue Strecke bekommt ihr Bild über einen weiteren Eintrag in SHOTS (Schlüssel =
// `id` der Strecke). Ohne Eintrag gibt es die Standardaufnahme: erhöht hinter der
// Startlinie mit Blick die Strecke entlang, zwei Karts vor der Kamera.

'use strict';

const path = require('path');
const fs = require('fs');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');

// ---------------------------------------------------------------------------
// Die Aufnahmen
//
// Punkte (from = Kamera-Standort, to = Blickpunkt) als [Meter, seitlich, Höhe] –
// genau die Angaben von __kart.spot(): Meter ab der Startlinie auf der
// Hauptstrecke, seitlicher Abstand von der Mitte (+ = rechts in Fahrtrichtung),
// Höhe über der Fahrbahn. Negative Meter zählen vom Ende der Runde zurück.
// Statt dessen geht auch { xyz: [x, y, z] } (Weltkoordinaten) oder
// { kart: Slot, up: Höhe } (wo ein gesetztes Kart gerade steht).
//   fov      senkrechter Bildwinkel in Grad (Standard 50)
//   karts    [Slot, Meter, seitlich, Abzweigung, Höhe] – Slot 1–3 sind die KI-Gegner,
//            0 das eigene Kart; Abzweigung −1 = Hauptstrecke, sonst Nummer der
//            Abzweigung (Meter dann ab deren Anfang); Höhe > 0 lässt das Kart
//            schweben (Sprung, Flug). Die Karts werden bis zum Foto immer
//            wieder an ihre Stelle gesetzt, stehen also still.
//   moment   { period, phase, t } – vor dem Foto warten, bis eine Mechanik mit diesem
//            Takt (period/phase in Sekunden wie in der Streckendatei) t Sekunden in
//            ihrem Zyklus steht. Zyklus 0 = Beginn der Gefahr: Presse schlägt auf,
//            Geysir/Blasenschlot bricht aus, Lawine geht nieder (mechanics.ts pulseCycle).
//   when     JS-Ausdruck (auf der Seite, mit __kart), auf den vor dem Foto gewartet wird –
//            z. B. bis der Stadtverkehr an der richtigen Stelle ist
//   settle   Millisekunden, die nach dem Ausrichten noch gewartet wird (Standard 1500)
// Ein Stützpunkt der Streckendatei sind etwa track().length / Zahl der Stützpunkte Meter;
// genauer (die Stützpunkte liegen ungleich dicht): den Punkt suchen, an dem spot() dem
// Stützpunkt (mal `scale` der Strecke) am nächsten kommt.
// ---------------------------------------------------------------------------

const SHOTS = {
  // Werkshof: die zweite Reihe Stampfpressen auf der Gegengerade (Stützpunkt 21,5 ≈ 709 m), von
  // schräg vorn links; drei Karts sind gerade durch, die mittlere Presse schlägt eben auf (Staub).
  // Dahinter Fabrikhalle, Schornstein und Kran in der Abendsonne.
  werkshof: {
    from: [735, -12, 6],
    to: [704, 1, 1.8],
    fov: 46,
    karts: [
      [1, 712, 3],
      [2, 700, -4.3],
      [3, 719, -2],
    ],
    moment: { period: 3.6, phase: 1.2, t: 0.15 },
  },
  // Möwenklippe: der Holzsteg ohne Geländer draußen auf dem Meer, vom Wasser aus gegen das Land;
  // drei Karts auf der Stegwende (Stützpunkt 5–9 ≈ 120–180 m), hinten Strand, Kiefern, Leuchtturm.
  klippe: {
    from: { xyz: [216, 6, -192] },
    to: { xyz: [192, 1, -120] },
    fov: 50,
    karts: [
      [1, 148, 0],
      [2, 125, -1],
      [3, 172, 1],
    ],
  },
  // Glutkessel: auf der Felsbrücke (Stützpunkt 27,2 ≈ 1193 m) bricht ein Geysir aus, ein Kart fährt
  // daran vorbei; ringsum der Lavasee, dahinter der Vulkan. Blick zurück gegen die Fahrtrichtung.
  glut: {
    from: [1225, -11, 7],
    to: [1185, 1, 5],
    fov: 56,
    karts: [
      [1, 1203, 2],
      [2, 1190, 3],
    ],
    moment: { period: 5, phase: 1.2, t: 0.15 },
  },
  // Nachtschicht: Hochstraße kurz nach dem Start (≈ 200 m), Neonstadt bei Nacht; eine Straßenbahn
  // fährt neben zwei Karts her (gewartet, bis sie im Bild ist). Von schräg vorn rechts.
  nacht: {
    from: [230, 14, 7],
    to: [203, -1, 2],
    fov: 42,
    karts: [
      [1, 200, 0],
      [2, 195, -2.5],
    ],
    when: '__kart.traffic().some((v) => v.kind === 3 && v.at > 206 && v.at < 214)',
  },
  // Wolkenwerft: Flugstrecke zum Ballonhafen (Stützpunkt 9,9 ≈ 511 m) – ein Kart gleitet durch den
  // Schubring, ein zweites dahinter; Aufwind, Ballons, Luftschiff und der Steg der Werft.
  wolken: {
    from: [485, 10, 7],
    to: [530, -2, 2],
    fov: 45,
    karts: [
      [1, 511, -6, -1, 4],
      [2, 530, 4, -1, 1],
    ],
  },
  // Tiefseeriff: Korallengarten unter Wasser mit Blasenschlot (Stützpunkt 10,4 ≈ 510 m) beim
  // Ausbruch, dahinter die Schubringe; ein Kart steigt in den Blasen auf, eins fährt am Grund.
  riff: {
    from: [502, 14, 5],
    to: [520, -3, 3],
    fov: 46,
    karts: [
      [1, 511, -4, -1, 2.5],
      [2, 515, 1.5, -1, 0],
    ],
    moment: { period: 5, phase: 0, t: 1 },
  },
  // Eiszapfen-Pass: die erste Lawine (Stützpunkt 11,5 ≈ 497 m) geht gerade nieder, Warnampeln
  // leuchten, zwei Karts kurz davor im Schnee; Tannen und Gipfel dahinter.
  eis: {
    from: [465, -16, 10],
    to: [503, 3, -0.5],
    fov: 56,
    karts: [
      [1, 486, -1.5],
      [2, 481, 3],
    ],
    moment: { period: 10, phase: 3, t: 1.2 },
  },
  // Mondbasis: Massenbeschleuniger (Stützpunkt 20,85 ≈ 1232 m) – ein Kart auf der Sprungplatte,
  // eins fliegt über der Schlucht durch den Schubring; dahinter die Kuppel der Basis.
  mond: {
    from: [1205, -6, 16],
    to: [1256, 0, 0.5],
    fov: 45,
    karts: [
      [1, 1267, 0, -1, 5.2],
      [2, 1236, 1],
    ],
  },
  // Sturmhafen: die Pontonbrücke über die Hafeneinfahrt (914–1070 m) in der Böe, von schräg vorn;
  // drei Karts auf den schwankenden Pontons, Windsäcke waagrecht, dahinter die Krane.
  hafen: {
    from: [1052, -15, 7.5],
    to: [1000, 0, 1.2],
    fov: 48,
    karts: [
      [1, 1012, 2.5],
      [2, 992, -2],
      [3, 1026, -1],
    ],
    when: "window.__kart.harbor().winds.some((w) => w.branch === -1 && w.at > 880 && w.at < 960 && w.strength > 0.95)",
  },
  // Vulkaninsel: der Kraterrand nach gut einer Minute – drei Platten sind schon weggebrochen, die vierte bricht
  // gerade; Blick von der Kraterseite über Lavasee und Steg hinaus aufs Meer. (Die Rennzeit wird dafür vorgestellt.)
  vulkan: {
    from: [770, -14, 12],
    to: [840, 4, 0],
    fov: 52,
    karts: [
      [1, 800, -3],
      [2, 822, 4],
      [3, 846, -2],
    ],
    when: '(window.__vk || (window.__vk = performance.now(), window.__kart.clock(67.2)), performance.now() - window.__vk > 1500)',
  },
  // Zeitriss-Ruine: die Große Halle im Einst, Sekunden vor dem Sprung der Zeit – der Tempel steht in voller Pracht,
  // aber durch die Mosaikplatten, die gleich fehlen werden, laufen schon türkise Risse. (Die Rennzeit wird dafür vorgestellt.)
  ruine: {
    from: [745, 0, 16],
    to: [800, 0, 0],
    fov: 50,
    karts: [
      [1, 760, -4],
      [2, 780, -3.5],
      [3, 801, 4.5],
    ],
    when: '(window.__rk || (window.__rk = performance.now(), window.__kart.clock(15.2)), performance.now() - window.__rk > 1500)',
  },
  // Gewitterkamm: der Gipfelgrat im Wetterleuchten – für einen Augenblick sieht man Gipfelkranz, Wolken und
  // Sendemast; vorn glüht eine Einschlagstelle, dahinter steht das Ladefeld eines Blitzableiters. (Die Rennzeit
  // wird auf den Augenblick des Wetterleuchtens gestellt und dort festgehalten: Es dauert nur 0,4 s.)
  kamm: {
    from: [772, -3, 5],
    to: [840, 1.5, 3],
    fov: 56,
    karts: [
      [1, 796, -3],
      [2, 812, 3.5],
    ],
    when: '(window.__gh || (window.__gh = setInterval(() => window.__kart.clock(17.45), 50)), (window.__gn = (window.__gn || 0) + 1) > 20)',
  },
  // Dschungel-Fluss: der Fluss von schräg oben – in der Mitte die gelbe Kette, außen die langen Flöße der schnellen
  // Strömung mit ihren Lücken. (Die Karts werden an ihrer Stelle festgehalten, die Flöße treiben unter ihnen durch:
  // fotografiert wird, wenn unter dem Kart auf der Außenbahn gerade ein Floß liegt – und noch eine Sekunde bleibt.)
  fluss: {
    from: [486, -13, 9.5],
    to: [552, 1, 0.5],
    fov: 56,
    karts: [
      [1, 504, -0.6],
      [2, 513, 5.2],
    ],
    when: 'window.__kart.river(undefined, 34).rivers[0].lanes[2].raft && window.__kart.river(undefined, 24).rivers[0].lanes[2].raft',
  },
  // Spiegelkabinett: die Zwillingsspiegel im Glaspalast – links der türkise (vorwärts), rechts der pinke (zurück),
  // davor ihre Teppiche. (Die Rennzeit wird bei 2 s festgehalten: Dann stehen beide Spiegel voll in den Rahmen.)
  spiegel: {
    from: [540, 0.4, 3.4],
    to: [584, 0, 2.6],
    fov: 58,
    karts: [
      [1, 556, -3.6],
      [2, 563, 0.2],
    ],
    when: '(window.__sp || (window.__sp = setInterval(() => window.__kart.clock(2), 50)), (window.__sn = (window.__sn || 0) + 1) > 20)',
  },
  // Wüstenexpress: hinter einem Zug am Bahnhof – der Rampenwagen mit seinen Winkeln, ein Kart schon auf dem Dach
  // des Flachwagens, eines daneben auf der Straße. (Die Rennzeit wird bei 2 s festgehalten: Dann steht der Zug still
  // im Bild, und das Kart auf dem Dach bleibt, wo es hingestellt wird.)
  wueste: {
    from: [133, 1.4, 3.1],
    to: [166, 6.1, 1.7],
    fov: 58,
    karts: [
      [1, 167, 6.7, -1, 1.95],
      [2, 146, 2.4],
    ],
    when: '(window.__we || (window.__we = setInterval(() => window.__kart.clock(2), 50)), (window.__wn = (window.__wn || 0) + 1) > 20)',
  },
  // Riesenkinderzimmer: auf dem Schreibtisch vor der Bauklotz-Burg – links die bunte Klotzmauer, durch die nur ein
  // riesiges Kart bricht, dahinter Stifte, Lampe und die Tapete des Zimmers. Die Karts sind Spielzeug.
  zimmer: {
    from: [1078, 4.2, 4.6],
    to: [1112, -3.2, 2.2],
    fov: 60,
    karts: [
      [1, 1096, -3.6],
      [2, 1103, 1.8],
    ],
  },
  // Achterbahn-Rummel: vom Fuß des Lifthügels hinauf – zwei Schienen, die Kette, die Schubmagnete mit ihren Masten,
  // oben die Kuppe und dahinter der Rummel im Abendlicht. Ein Kart auf jeder Schiene.
  rummel: {
    from: [418, 0.8, 4.4],
    to: [480, 0, 2.5],
    fov: 58,
    karts: [
      [1, 428, -2],
      [2, 440, 2],
    ],
  },
  // Magnetwerk: in der Magnettrommel, kurz bevor die Bahn an die Decke geht – vorn ein Kart an der Wand, dahinter die
  // Deckenplatten; die Halle steht im Bild auf dem Kopf.
  magnet: {
    from: [496, 0, 3.6],
    to: [560, 0, 1.5],
    fov: 60,
    karts: [
      [1, 512, -2],
      [2, 530, 2.5],
    ],
  },
  // Gipfelbahn: über den Serpentinen – unten die zweite Haarnadel mit Seilbahngondel und zwei Karts, oben der
  // Eistunnel im Gletscher, ringsum die Gipfel.
  gipfel: {
    from: [700, -13, 16],
    to: [610, 6, 2],
    fov: 58,
    karts: [
      [1, 660, -2],
      [2, 650, 3],
    ],
  },
  // Neonhochbahn: die Wandfahrt – das Schwebeband dreht sich senkrecht an die Fassade des Nachbarturms (≈ 400–470 m),
  // drei Karts schweben daran entlang, die Magnetlinien leuchten. Von gegenüber aus der Häuserschlucht gesehen: rechts
  // die Lichtsäule mit ihrer Wendel, dahinter die Stadt, tief unten die Lichtströme auf den Straßen.
  neon: {
    from: { xyz: [10, 48, -58] },
    to: { xyz: [60, 46, -86] },
    fov: 62,
    karts: [
      [1, 420, 2],
      [2, 428, -2.5],
      [3, 437, 1.5],
    ],
  },
  // Talsperre: von der Westseite der Schlucht schräg hinauf an die Luftseite der Staumauer – drei Karts liegen auf dem
  // Schwebeband, das sich dort senkrecht an die Mauer gedreht hat; dahinter Krone mit Leuchten, Turmdrehkran, die Kehren am
  // Osthang und der Stollen, aus dem das Band kommt.
  talsperre: {
    from: { xyz: [-52, 44, 52] },
    to: { xyz: [4, 50, 22] },
    fov: 50,
    karts: [
      [1, 776, -2],
      [2, 786, 2.5],
      [3, 798, -0.5],
    ],
  },
  // Kristallmine: in der Riesengeode, von der Kristallkugel her auf die Wand – drei Karts liegen auf dem Schwebeband, das
  // sich dort senkrecht an den Fels gedreht hat; ringsum leuchtende Kristalle.
  kristall: {
    from: { xyz: [-295.2, -22.9, 57.6] },
    to: { xyz: [-324.7, -23.9, 65.0] },
    fov: 58,
    karts: [
      [1, 1048, -1.5],
      [2, 1055, 1.5],
      [3, 1063, 0],
    ],
  },
  // Baumkronenpfad: die Holzrampe um den Riesenstamm von Südosten, drei Karts in der oberen Windung (Steilkurve, 40°),
  // darüber die erste Hängebrücke und die Kronen, ringsum der Herbstwald.
  baum: {
    from: { xyz: [40, 48, 38] },
    to: { xyz: [8, 35, 6] },
    fov: 55,
    karts: [
      [1, 336, -2.5],
      [2, 344, 2.5],
      [3, 352, -0.5],
    ],
  },
  // Dächerjagd: die Dachsprung-Kette von Süden – ein Kart springt über die letzte Gasse auf die Kamera zu, das nächste rollt
  // auf dem Dach davor, ein drittes fliegt über die mittlere Gasse; hinten der Kirchturm mit Uhr und Turmhelm, die
  // Schubringe des Gleitflugs, ringsum die Ziegeldächer der Altstadt und die Hügel.
  daecher: {
    from: { xyz: [-168, 31, 54] },
    to: { xyz: [-148, 28.5, -10] },
    fov: 46,
    karts: [
      [1, 86, 0.8, 0, 1.7],
      [2, 74, -1.2, 0, 0],
      [3, 62, 0.6, 0, 1.0],
    ],
  },
  // Startrampe: von Südosten über die Straße auf den Startsockel, gut zwei Sekunden nach dem Start – die Rakete steigt
  // über der Ringbrücke auf, rechts der Abgasstrahl aus dem Flammengraben vor der Wendel am Serviceturm.
  rampe: {
    from: { xyz: [150, 18, 64] },
    to: { xyz: [15, 42, -10] },
    fov: 60,
    karts: [
      [1, 328, -2],
      [2, 335, 2.5],
      [3, 342, 0],
    ],
    moment: { period: 40, phase: 20, t: 2.2 },
  },
  // Kippbrett: das Murmel-Labyrinth von Südosten über das Gestell hinweg – das Brett liegt nach Süden gekippt (die Rennzeit
  // wird bei 1 s festgehalten: Dann steht es still, und die Kugeln liegen an ihren tiefen Enden); Karts im Lochgang, auf dem
  // Randsteg und im Ostgang neben der Kugel, links der rote Drehknopf und der Neigungszeiger.
  kippbrett: {
    from: { xyz: [92, 34, 82] },
    to: { xyz: [0, 11, 8] },
    fov: 52,
    karts: [
      [1, 768, -1.5],
      [2, 18, 0, 1],
      [3, 700, 1.5],
    ],
    when: '(window.__kb || (window.__kb = setInterval(() => window.__kart.clock(1), 50)), (window.__kn = (window.__kn || 0) + 1) > 20)',
  },
  // Orgelwerk: von Südosten hoch über das Ende der Tastenbrücke – zwei Karts drücken Tasten hinunter (sie leuchten warm
  // auf); rechts die Paukenkehre mit den Pauken an der Bande, dahinter der Pfeifenwald mit seinen Gehäusetürmen und die
  // 32-Fuß-Pfeife, ringsum die Prospekte an den Wänden, Kirchenfenster, Fensterrose und Lichtbahnen.
  orgel: {
    from: { xyz: [262, 44, 140] },
    to: { xyz: [150, 2, 50] },
    fov: 52,
    karts: [
      [1, 384, -2.5],
      [2, 398, 2.5],
      [3, 466, -1],
    ],
  },
  // Seifenwerk: von Südwesten über die Packstraße und die Wanne mit dem Abfluss-Strudel aufs Werk – Siedehof mit den
  // Kupferkesseln, Siedehaus mit Turm, Schornsteine voller Seifenblasen, Tankhof und Seifenspender-Turm
  seife: {
    from: { xyz: [-305, 28, 180] },
    to: { xyz: [-195, 0, 85] },
    fov: 60,
    karts: [
      [1, 1462, 1],
      [2, 1440, -3],
      [3, 1415, 3],
    ],
  },
  // Uhrturm: von Nordosten über die Galerie auf das Zifferblatt – der Minutenzeiger liegt zur Viertelstunde waagrecht als
  // Brücke davor, drei Karts fahren darüber (die Rennzeit wird bei 4 s festgehalten: Zeiger still, Tor offen); links der
  // Pendelbalken und die Schranke, rechts oben die Glocke in der Glockenstube.
  uhrturm: {
    from: { xyz: [34, 42, -152] },
    to: { xyz: [-2, 25, -84] },
    fov: 52,
    karts: [
      [1, 38, -1, 1],
      [2, 58, 1.5, 1],
      [3, 78, -0.5, 1],
    ],
    when: '(window.__ub || (window.__ub = setInterval(() => window.__kart.clock(4), 50)), (window.__un = (window.__un || 0) + 1) > 20)',
  },
  // Flipperhalle: vom Fuß des Automaten über die Schürze das schräge Spielfeld hinauf – vorn der rechte Flipperarm und die
  // Plexiglasrampe auf Stelzen, die Abfahrt zwischen den Schleudern, in der Mitte rollt die Stahlkugel; hinten das
  // Rückgehäuse mit Sonnenscheibe und Punkteanzeige, links ein Nachbarautomat. Karts im Schlagfeld, im Flug über das
  // Kickerloch und zwischen den Schleudern.
  flipper: {
    from: { xyz: [8, 34, 270] },
    to: { xyz: [-14, 14, 128] },
    fov: 58,
    karts: [
      [1, 36, 1, 1],
      [2, 57, 0, 1, 5],
      [3, 1040, -1.5],
    ],
    moment: { period: 24, phase: -20.6, t: 4 },
  },
  // Zirkuskuppel: vom Hochsteg (520 m) neben der Kanone über die beiden Fangnetze zum Hochseil; die Zielscheibe überm
  // Podest, ein Kart fliegt, dahinter die Ostmanege mit den Paukenwagen, Ränge und die gestreifte Kuppel.
  zirkus: {
    from: [528, -17, 11],
    to: [604, 3, 3],
    fov: 52,
    karts: [
      [1, 568, -1, -1, 10],
      [2, 594, 4, -1, 5],
      [3, 645, 0],
      [0, 534, 1],
    ],
  },
  // Kraterflug: unten in der Caldera am Schlot, Blick hinauf – rings Lavasee und Lavafälle an der Innenwand, zwei Karts
  // schießen eben aus dem Krater, ein drittes rollt auf die Startplatte zu; über dem Nordrand die Dampffahne.
  krater: {
    from: { xyz: [-178, 8, -94] },
    to: { xyz: [-140, 40, -122] },
    fov: 64,
    karts: [
      [1, 166, -1, -1, 3],
      [2, 176, 2, -1, 4],
      [3, 150, 0],
    ],
  },
  // Lindner Weg: am Westufer, Blick flussabwärts nach Osten – zwei Karts gleiten durch den Flugring über den Fluss, ein
  // drittes rollt auf die Absprungkante zu; links Startrampe des Gleitflugs und Windmühlen auf dem Mühlenkamm, rechts
  // Wassermühle, Rapsfelder und Pappeln am Ufer.
  lindner: {
    from: { xyz: [22, 12, 40] },
    to: { xyz: [96, 1, -12] },
    fov: 60,
    karts: [
      [1, 220, -2, -1, 4],
      [2, 234, 2.5, -1, 3],
      [3, 190, 0],
    ],
  },  // Abfahrt der Hölle: über dem Dorf am Viadukt entlang nach Nordwesten (≈ 300 m) – drei Karts vor den Fließbändern,
  // dahinter der Felstunnel mit Steinschlag, darüber die schwarze Sonne mit ihrem Strahlenkranz.
  hoelle: {
    from: { xyz: [12, 50, 40] },
    to: { xyz: [-60, 50, 92] },
    fov: 60,
    karts: [
      [1, 300, -2],
      [2, 312, 3],
      [3, 326, 0],
    ],
  },
  // Auf und ab: vom Startberg nach Westen über die Wellen – Kuppe hinter Kuppe bis zum Horizont, links der Hof, rechts
  // das Fördergerüst am Schacht und die Windräder.
  aufab: {
    from: { xyz: [120, 36, 40] },
    to: { xyz: [20, 6, -20] },
    fov: 60,
    karts: [
      [1, 120, -2],
      [2, 132, 2.5],
      [3, 150, 0],
    ],
  },
  // Donnerschanze: hoch über dem Talboden im Nordosten, Blick nach Südwesten auf den Schanzenberg – der Aufsprunghang
  // fällt 440 m vom Schanzenkopf bis ins Stadion; links das Dorf mit erleuchteten Chalets und die Kehren am Talhang, über
  // dem Grat ein Blitz, rechts das Gebirge. Drei Karts im Auslauf.
  schanze: {
    from: { xyz: [372, -110, 235] },
    to: { xyz: [215, -60, 10] },
    fov: 60,
    karts: [
      [1, 1580, 0, -1],
      [2, 1560, -2, -1, 4],
      [3, 1525, 2, -1, 14],
    ],
  },
};

/** Standardaufnahme für Strecken ohne eigenen Eintrag. */
const DEFAULT_SHOT = {
  from: [-28, -6, 9],
  to: [40, 1, 0],
  fov: 55,
  karts: [
    [1, 12, -2.5, -1],
    [2, 20, 3, -1],
  ],
};

// ---------------------------------------------------------------------------

const HIDE_CSS =
  '#race-hud, #race-title, #countdown, #race-banner, #finish-flag, #hud-note, #fps, .hud-menu, #results, #menu, #banner, ' +
  '#smoke-veil, #debug, #gfx-note { display: none !important; }';

const KART_SRC = path.resolve(__dirname, '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function parseArgs(argv) {
  const o = { base: 'http://127.0.0.1:4173/', signal: '127.0.0.1:9000', out: path.join(KART_SRC, 'public', 'karten'), png: false, plan: null, tracks: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--base') o.base = argv[++i];
    else if (a === '--signal') o.signal = argv[++i];
    else if (a === '--out') o.out = path.resolve(KART_SRC, argv[++i]);
    else if (a === '--png') o.png = true;
    else if (a === '--plan') o.plan = JSON.parse(fs.readFileSync(argv[++i], 'utf8'));
    else if (/^\d+$/.test(a)) o.tracks.push(Number(a));
    else throw new Error('Unbekanntes Argument: ' + a);
  }
  if (!o.base.endsWith('/')) o.base += '/';
  return o;
}

/** Strecken-IDs in der Reihenfolge von TRACK_DEFS, aus den Quelltexten gelesen (ohne TypeScript zu übersetzen). */
function trackIds() {
  const list = fs.readFileSync(path.join(KART_SRC, 'src', 'game', 'tracks.ts'), 'utf8');
  const order = (list.match(/TRACK_DEFS[^=]*=\s*\[([^\]]*)\]/) || [])[1];
  if (!order) throw new Error('TRACK_DEFS nicht gefunden');
  const ids = {};
  for (const f of fs.readdirSync(path.join(KART_SRC, 'src', 'game', 'tracks'))) {
    const src = fs.readFileSync(path.join(KART_SRC, 'src', 'game', 'tracks', f), 'utf8');
    const m = src.match(/export const (\w+)\s*:\s*TrackDef\s*=\s*\{\s*id:\s*'([^']+)'/);
    if (m) ids[m[1]] = m[2];
  }
  return order.split(',').map((s) => s.trim()).filter(Boolean).map((name) => ids[name] || name.toLowerCase());
}

/** Ein Rennen allein auf Strecke `index` eröffnen und warten, bis es läuft. */
async function openRace(browser, opt, index) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  // Namensschilder über den KI-Karts sind Sprites in der 3D-Szene (raceScene.ts, labelSprite) und lassen sich
  // nicht per CSS ausblenden: ihr Text wird hier gar nicht erst gezeichnet. Erkennbar an der Schildgröße
  // 256 × 64 und der Schrift; ändert sich das im Spiel, erscheinen die Schilder wieder – im Bild prüfen.
  await page.addInitScript(() => {
    const P = CanvasRenderingContext2D.prototype;
    for (const fn of ['fillText', 'strokeText']) {
      const orig = P[fn];
      P[fn] = function (...a) {
        if (this.canvas && this.canvas.width === 256 && this.canvas.height === 64 && /^900 34px/.test(this.font)) return;
        return orig.apply(this, a);
      };
    }
  });
  page.on('pageerror', (e) => console.log('  Seitenfehler:', e.message));
  await page.goto(`${opt.base}?signal=${opt.signal}&debug=0&q=high&mute=1&laps=3&track=${index}`);
  await page.waitForSelector('#app[data-view="home"]', { timeout: 60000 });
  await page.fill('#in-name', 'Foto');
  await page.click('#btn-create');
  await page.waitForSelector('#app[data-view="lobby"]', { timeout: 60000 });
  // (Die Lobby führt in drei Schritten – „Rennen starten“ steht im letzten.)
  await page.evaluate(() => document.querySelector('#lobby-steps button[data-step="3"]')?.click());
  await page.click('#btn-start');
  await page.waitForSelector('#app[data-view="game"]', { timeout: 60000 });
  await page.waitForFunction(() => window.__kart.race() && window.__kart.race().phase === 1, null, { timeout: 120000, polling: 250 });
  await page.addStyleTag({ content: HIDE_CSS });
  // Keine Gegenstände: sonst trifft ein frei fahrender KI-Gegner die Karts im Bild (Blitz, Öl …).
  await page.evaluate(() => {
    window.__fotoNoItems = setInterval(() => {
      for (let s = 0; s < 4; s++) window.__kart.giveItem(s, 0);
    }, 50);
  });
  return page;
}

/** Eine Aufnahme ausrichten und die Zeichenfläche als PNG speichern. */
async function shoot(page, shot, pngPath) {
  await page.evaluate((s) => {
    const k = window.__kart;
    const len = k.track().length;
    const ents = () => k.entities();
    const where = (p) => {
      if (Array.isArray(p)) return k.spot(p[0] < 0 ? p[0] + len : p[0], p[1] || 0, p[2] || 0);
      if (p.xyz) return p.xyz;
      const e = ents().find((x) => x.slot === p.kart);
      if (!e) throw new Error('Kart ' + p.kart + ' nicht gefunden');
      return [e.x + (p.dx || 0), e.y + (p.up || 0), e.z + (p.dz || 0)];
    };
    const karts = s.karts || [];
    const put = () => {
      for (const [slot, m, lat, branch, up] of karts) k.place(slot, m < 0 && (branch ?? -1) < 0 ? m + len : m, lat || 0, branch ?? -1, up || 0);
    };
    clearInterval(window.__fotoHold);
    put();
    window.__fotoHold = setInterval(put, 30);
    window.__fotoAim = () => k.photo(where(s.from), where(s.to), s.fov || 50);
    window.__fotoAim();
  }, shot);
  await sleep(shot.settle ?? 1500);
  if (shot.moment) {
    // Bis kurz vor den Zeitpunkt schlafen, dann Bild für Bild auf ihn warten (bei ~10 Bildern/s
    // ist das Fenster eine Fünftelsekunde breit).
    // Rennzeit in Sekunden = race().time / 60 (Ticks); Takt wie in mechanics.ts pulseCycle: (Zeit + phase) mod period.
    const { period, phase = 0, t = 0 } = shot.moment;
    const at = t - phase;
    const now = await page.evaluate(() => window.__kart.race().time / 60);
    const ahead = (((at - now) % period) + period) % period;
    if (ahead > 0.6) await sleep((ahead - 0.4) * 1000);
    await page.waitForFunction(
      ([p, a]) => {
        const d = (((window.__kart.race().time / 60 - a) % p) + p) % p;
        return d < 0.2;
      },
      [period, at],
      { timeout: (period + 5) * 1000, polling: 'raf' },
    );
  }
  if (shot.when) {
    await page.waitForFunction(new Function('return (' + shot.when + ');'), null, { timeout: 90000, polling: 'raf' });
  }
  // Blick noch einmal setzen (für Ziele, die an einem Kart hängen) und dann ohne Umweg fotografieren.
  await page.evaluate(() => window.__fotoAim());
  await page.locator('canvas#stage').screenshot({ path: pngPath });
  await page.evaluate(() => clearInterval(window.__fotoHold));
}

/** PNG (1280 × 720) → JPEG 640 × 360, Qualität so hoch wie die Größengrenze erlaubt. */
function toJpeg(pngPath, jpgPath, maxBytes = 60000) {
  const py = `
import sys
from io import BytesIO
from PIL import Image
src, dst, limit = sys.argv[1], sys.argv[2], int(sys.argv[3])
im = Image.open(src).convert('RGB')
w, h = im.size
tw = round(h * 16 / 9)
if tw < w:
    im = im.crop(((w - tw) // 2, 0, (w - tw) // 2 + tw, h))
elif tw > w:
    th = round(w * 9 / 16)
    im = im.crop((0, (h - th) // 2, w, (h - th) // 2 + th))
im = im.resize((640, 360), Image.LANCZOS)
for q in range(88, 40, -3):
    buf = BytesIO()
    im.save(buf, 'JPEG', quality=q, optimize=True, progressive=True, subsampling=2 if q < 80 else 0)
    if buf.tell() <= limit:
        break
open(dst, 'wb').write(buf.getvalue())
print(q, buf.tell())
`;
  const out = execFileSync('python3', ['-c', py, pngPath, jpgPath, String(maxBytes)], { encoding: 'utf8' }).trim();
  const [q, bytes] = out.split(' ').map(Number);
  return { q, bytes };
}

async function main() {
  const opt = parseArgs(process.argv.slice(2));
  const ids = trackIds();
  const which = opt.tracks.length ? opt.tracks : ids.map((_, i) => i);
  fs.mkdirSync(opt.out, { recursive: true });
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] });
  try {
    for (const index of which) {
      const id = ids[index];
      if (!id) throw new Error('Keine Strecke Nummer ' + index);
      const planned = opt.plan && opt.plan[id];
      const shots = planned ? [].concat(planned) : [SHOTS[id] || DEFAULT_SHOT];
      const t0 = Date.now();
      const page = await openRace(browser, opt, index);
      const info = await page.evaluate(() => window.__kart.track());
      if (info.index !== index) throw new Error(`Strecke ${index} verlangt, ${info.index} geladen`);
      for (let n = 0; n < shots.length; n++) {
        const name = shots.length > 1 ? `${id}-${n + 1}` : id;
        const png = path.join(opt.out, name + '.png');
        await shoot(page, shots[n], png);
        const { q, bytes } = toJpeg(png, path.join(opt.out, name + '.jpg'));
        if (!opt.png) fs.unlinkSync(png);
        console.log(`${name}.jpg  ${info.name}  ${(bytes / 1024).toFixed(1)} KB (Qualität ${q})${SHOTS[id] || planned ? '' : '  [Standardaufnahme]'}`);
      }
      console.log(`  (${((Date.now() - t0) / 1000).toFixed(0)} s, Länge ${info.length.toFixed(0)} m)`);
      await page.close();
    }
  } finally {
    await browser.close();
  }
}

if (require.main === module) {
  main().catch((e) => {
    console.error('FEHLER:', e.message);
    process.exit(1);
  });
}

module.exports = { SHOTS, DEFAULT_SHOT, openRace, shoot, toJpeg, trackIds };
