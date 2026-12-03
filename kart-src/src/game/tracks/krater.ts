// 31 · Kraterflug – entworfen im Streckenplaner (kart-editor/) und hier für das Spiel nachgebaut.
//
// Ein Dorf am Fuß eines großen Vulkans. Vom Start über die Felsbrücke zur Flanke, durch den Lavastollen hinein in den
// Krater – dort schießt der Schlot das Kart hoch über den Rand hinaus. Oben öffnet sich der Gleiter: weiter Flug über
// den Kratersee (Aufwinde, Ringe) zur Landewiese am Ostufer. Danach die Wendel hinauf auf den Aussichtshang, über den
// Viadukt hinunter, am Hang ein Abzweig: oben über den Hügel (schmal) oder unten durch die Senke, die zweimal unter
// der Straße hindurchführt. Durch das Dorf zurück zum Start.

import type { TrackDef } from '../track';

export const KRATER: TrackDef = {
  id: 'krater',
  name: 'Kraterflug',
  theme: 'krater',
  blurb: 'Durch den Stollen in den Krater, hinauf geschossen und im Gleitflug über den Kratersee, Wendel und Viadukt, Hügel oder Senke.',
  twist: 'Der Schlot schießt jeden hoch über den Kraterrand – oben öffnet sich der Gleiter. Aufwinde tragen länger, die Ringe geben Schub.',
  grade: 2,
  surface: 'asphalt',
  flight: { sink: 5, rise: 8, land: 8 },
  points: [
    // 0–2: Start am Westrand des Dorfs, nach Norden über die Felsbrücke
    [-250, 0, 1],
    [-245, -42, 2],
    [-222, -80, 3],
    // 3–4: Stollen in die Flanke, Kraterboden mit dem Schlot
    [-196, -99, 3.5],
    [-160, -110, 4],
    // 5–10: Flug – erst hinauf, dann im Gleiter über den Kratersee
    [-130, -120.5, 50],
    [-95, -133, 70],
    [-40, -152.5, 58.8],
    [15, -172, 47.8],
    [70, -191.6, 36.6],
    [110, -206, 27],
    // 11–12: Landewiese am Ostufer, Rechtskurve nach Süden
    [145, -217, 10],
    [190, -198, 8.5],
    // 13–22: am Hang entlang und die Wendel hinauf auf den Aussichtshang
    [180, -152, 7],
    [113, -137, 5],
    [106, -120, 9],
    [113, -103, 14],
    [130, -96, 19],
    [147, -103, 24.5],
    [154, -120, 30.5],
    [130, -163, 43.2],
    [92, -160, 46],
    [90, -108, 46.7],
    // 23–24: Viadukt hinunter zum Osthang, Kehre
    [250, 0, 10],
    [232, 62, 6],
    // 25–28: über den Hügel
    [262, 92, 6.5],
    [298, 124, 10.8],
    [286, 166, 8.5],
    [240, 184, 6.2],
    // 29–31: durch das Dorf zurück
    [0, 140, 0],
    [-125, 121.2, 0],
    [-216.5, 70, 0.5],
  ],
  roadHalf: 6.4,
  shoulder: 2.4,
  startAt: 0,
  laps: 3,
  bank: 1.4,
  fallDepth: 6,
  landmarkAt: 11.6,
  surfaces: [
    [3.0, 4.1, 'sand'],
    [29.6, 31.0, 'cobble'],
  ],
  // Felsbrücke über die Schlucht am Dorfrand
  decks: [
    [0.3, 2.0],
    // Hochstraße oben an der Wendel (über die untere Kehre hinweg) und der Viadukt
    [19.1, 23.3],
    // zwei Brücken über die Senke
    [27.95, 28.2],
    [28.33, 28.52],
  ],
  // Stollen in die Flanke – er endet vor dem Kraterboden, damit über dem Schlot frei ist
  tunnels: [[2.05, 3.22]],
  glides: [[4.12, 10.9]],
  widths: [
    // breiter Flugkorridor: die Aufwinde liegen am Rand, wer sie mitnimmt, kommt höher an
    [4.2, 10.85, 9, 2.4],
    // Hügelstraße: schmal
    [25.3, 28.0, 4.5, 1],
  ],
  // die Wendel als Steilkurve (rund 20°)
  banks: [[14.1, 19.6, -0.36]],
  launchers: [
    // der Schlot: schießt das Kart über den Kraterrand
    { at: 4, power: 64 },
    // am Viadukt hinunter: drei Hüpfer
    { at: 22.2, power: 12 },
    { at: 22.4, power: 12 },
    { at: 22.6, power: 12 },
  ],
  thermals: [
    { at: 7.6, lat: -6.4, radius: 8 },
    { at: 8.6, lat: 6.4, radius: 8 },
    { at: 9.5, lat: -6.4, radius: 8 },
  ],
  rings: [
    { at: 7.0, lat: -4.4, up: 6 },
    { at: 9.0, lat: -4.1, up: 6 },
  ],
  // Erdstöße: alle 40 Sekunden sackt die rechte Hälfte des Viadukts für 10 Sekunden weg (nicht für immer – das bleibt
  // der Vulkaninsel vorbehalten)
  cracks: [{ from: 22.85, to: 23.0, lat0: 3, lat1: 8, at: 30, until: 40, every: 40 }],
  // heiße Quellen auf der Landewiese
  vents: [
    { at: 12.3, lat: 3, period: 5, phase: 0 },
    { at: 13.3, lat: -3, period: 5, phase: 2.5 },
  ],
  // Gesteinsbrocken vom Vulkan an der Wendel
  meteors: [
    { at: 19.2, lat: 3, period: 6, phase: 0 },
    { at: 19.35, lat: -3, period: 6, phase: 3 },
  ],
  // Lavabomben im Dorf
  bombs: [
    { at: 30.2, lat: -3, period: 5, phase: 0 },
    { at: 30.35, lat: 3, period: 5, phase: 1.7 },
    { at: 30.5, lat: 0, period: 5, phase: 3.3 },
  ],
  hazards: [{ at: 31.45, amp: 3.6, period: 4.6, phase: 0 }],
  ramps: [{ at: 29.45, length: 9, height: 1.3 }],
  bumps: [{ at: 21.6, length: 15, height: 1.3 }],
  pads: [
    { at: 11.6, lat: 0 },
    { at: 22.05, lat: 0 },
    { at: 29.15, lat: 0 },
    { at: 31.15, lat: 0 },
  ],
  boxRows: [2.3, 11.9, 19.7, 20.6, 25.8, 30.8],
  branches: [
    // die Senke: zweimal unter der Hügelstraße hindurch, breiter, aber länger durch den Talgrund
    {
      from: 23.6,
      to: 29,
      points: [
        [216, 82, 1.5],
        [214, 118, -2],
        [226, 158, -6],
        [196, 212, -8],
        [156, 222, -8],
        [138, 190, -8],
        [118, 140, -4],
        [50, 126, 0],
      ],
      boxRows: [1.5],
      pads: [{ at: 5.5, lat: 0 }],
      bombs: [{ at: 2.5, lat: -4, period: 5, phase: 1 }],
    },
  ],
};
