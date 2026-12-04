// 32 · Lindner Weg – entworfen im Streckenplaner (kart-editor/) und hier für das Spiel nachgebaut.
//
// Ein Feldweg durchs Flusstal an einem Frühlingsmorgen: Er quert zweimal den Fluss (oben im Gleitflug, unten über die
// Holzbrücke), führt am Kalksteinbruch entlang, über den Hof der Lindners und auf einem Damm als Viadukt über den eigenen
// Hohlweg. Der Grundriss folgt dem Plan auf vier Fünftel verkleinert (sonst wäre die Runde für drei Runden zu lang),
// alle Ecken sind gerundet, die Höhen geglättet.
//
// Abzweigungen, beide gleichwertig:
//   a) Steinbruch: durch die Grube und den alten Stollen mit Tropfsteinen und Grubenband – länger, aber ohne Kehre.
//   b) Mühlenkamm: über den Kamm mit den Windmühlen und auf einer Brücke über die Nordstraße – kürzer, aber steiler.

import type { TrackDef } from '../track';

export const LINDNER: TrackDef = {
  id: 'lindner',
  name: 'Lindner Weg',
  theme: 'lindner',
  blurb: 'Feldweg durchs Flusstal: im Gleitflug über den Fluss, am Steinbruch entlang und auf dem Viadukt über den eigenen Hohlweg.',
  twist: 'Hinter dem Start federn drei Planen über den Wiesenbach; Aufwinde tragen über den Fluss; im Stollen fallen Tropfsteine.',
  grade: 2,
  surface: 'dirt',
  points: [
    [-140, -64, -2.5],
    [-100.1, -58.7, -2.5],
    [-60.1, -53.4, -2.5],
    [-20.2, -48.2, -2.5],
    [19.8, -42.9, 0.1],
    [27.6, -41, 1.1],
    [34.9, -37.7, 1.5],
    [41.4, -32.9, 2.2],
    [46.8, -27, 3.2],
    [50.8, -20, 3.5],
    [65.4, 11.5, 0.3],
    [80, 43, -1.9],
    [94.6, 74.4, 0.1],
    [96.3, 82.6, 0.7],
    [94.1, 90.6, 1],
    [88.6, 96.7, 1],
    [80.9, 99.8, 1.1],
    [72.7, 99.1, 1.1],
    [30.9, 85.4, 1.8],
    [-10.8, 71.8, 2.4],
    [-52.5, 58.1, 2.5],
    [-61.6, 56.8, 2.5],
    [-70.5, 58.8, 2.5],
    [-78.2, 63.6, 2.5],
    [-83.7, 70.9, 2.4],
    [-90.6, 84.1, 2.1],
    [-96, 90.9, 2],
    [-103.6, 95.1, 2],
    [-112.2, 96, 2],
    [-120.5, 93.5, 1.9],
    [-157, 73.9, 1.6],
    [-164.7, 68.8, 1.6],
    [-171.3, 62.3, 1.5],
    [-176.5, 54.7, 1.5],
    [-192.5, 25.6, 1.5],
    [-195.9, 17.2, 1.5],
    [-197.4, 8.3, 1.5],
    [-196.8, -0.8, 1.4],
    [-194.1, -9.5, 1.3],
    [-189.6, -17.4, 1.1],
    [-180.1, -27.3, 1],
    [-171.6, -30.5, 1.1],
    [-162.4, -30.3, 1.3],
    [-124.7, -22.2, 3.3],
    [-87.1, -14, 5.9],
    [-49.4, -5.8, 7.8],
    [-11.7, 2.3, 8],
    [-3.1, 2, 8],
    [4.3, -2.6, 8],
    [8.4, -10.1, 8],
    [8.3, -18.7, 8],
    [4.1, -26.2, 8],
    [-18.5, -49.2, 8],
    [-41.1, -72.1, 8],
    [-63.7, -95.1, 8.3],
    [-68.2, -102.9, 8.8],
    [-68.4, -111.9, 9],
    [-64.1, -119.9, 8.9],
    [-56.6, -124.8, 8.8],
    [-47.6, -125.4, 8.6],
    [-23.1, -120.8, 7.7],
    [1.4, -116.2, 6.6],
    [10.1, -114.6, 6.3],
    [18.9, -113.4, 6],
    [27.7, -112.3, 5.7],
    [36.6, -111.5, 5.6],
    [45.4, -111, 5.5],
    [54.3, -110.7, 5.4],
    [63.2, -110.7, 5.2],
    [104.2, -111, 2.7],
    [145.3, -111.3, 1],
    [186.3, -111.7, 1.7],
    [195, -109.7, 2.4],
    [202, -104.2, 3.1],
    [205.9, -96.2, 3.9],
    [206, -87.3, 4.7],
    [202.2, -79.3, 5.4],
    [193.2, -67.9, 6.4],
    [186.3, -61.1, 6.8],
    [177.9, -56.3, 7],
    [168.6, -53.8, 7],
    [158.9, -53.7, 7],
    [115.5, -58.8, 6.4],
    [72.2, -64, 2.8],
    [28.8, -69.1, -1.2],
    [-14.6, -74.2, -2.5],
    [-57.9, -79.3, -2.5],
    [-104, -84.9, -2.5],
    [-134.8, -92.1, -2.5],
    [-163, -98.7, -2.5],
    [-170.9, -98.7, -2.5],
    [-178, -95.1, -2.5],
    [-182.6, -88.7, -2.5],
    [-183.9, -80.9, -2.5],
    [-181.8, -73.9, -2.5],
    [-176.7, -67.4, -2.5],
    [-169.6, -63.4, -2.5],
    [-161.4, -62.4, -2.5],
  ],
  roadHalf: 6.4,
  shoulder: 2.4,
  startAt: 0,
  laps: 3,
  bank: 1.4,
  fallDepth: 6,
  // die Windmühlen auf dem Mühlenkamm
  landmarkAt: 68.78,
  surfaces: [
    // Hofeinfahrt bei den Lindners: Kopfsteinpflaster
    [19.98, 24.27, 'cobble'],
    // Holzbrücke über den Fluss
    [33.88, 41.40, 'wood'],
    // Viadukt: Bohlen auf dem Damm
    [49.89, 55.56, 'wood'],
  ],
  decks: [
    // Holzbrücke über den Fluss in der Biegung am Westufer
    [33.94, 41.20],
    // Viadukt: der Damm vom Ufer zur Kehre am Mühlenkamm geht auf Bögen über den Hohlweg und über die Zufahrt zum Start
    [50.12, 55.33],
  ],
  // unter dem Kapellenberg hindurch – der Tunnel endet vor dem Viadukt, damit über der Zufahrt frei ist
  tunnels: [[82.81, 84.91]],
  // Gleitflug über den Fluss: vom Ufer ab, die Aufwinde stehen über dem Wasser
  glides: [[8.62, 10.86]],
  widths: [[8.62, 10.86, 9, 2.4]],
  // die Rechtskurve hinter dem Hof als Steilkurve (rund 20°)
  banks: [[24.27, 29.54, -0.36]],
  thermals: [
    { at: 9.37, lat: -5.6, radius: 7 },
    { at: 9.83, lat: 5.6, radius: 7 },
    { at: 10.40, lat: -5.6, radius: 7 },
  ],
  rings: [{ at: 9.83, lat: -3, up: 4 }],
  // Wiesenbach hinter dem Start: drei Planen im Holzrahmen federn über den Bach
  ramps: [
    { at: 0.90, length: 1, height: 0, gap: 52 },
    // Absprungkante am Ufer vor dem Gleitflug
    { at: 7.62, length: 8, height: 1 },
  ],
  trampolines: [
    { at: 0.93, length: 15, halfWidth: 3.6, lat: -1.2, rise: 2.2, skin: 'plane' },
    { at: 1.35, length: 15, halfWidth: 3.6, lat: 1.2, rise: 2.2, skin: 'plane' },
    { at: 1.78, length: 15, halfWidth: 3.6, lat: -1.2, rise: 2.2, skin: 'plane' },
  ],
  bumps: [
    // Feldwegkuppe hinter der Kehre am Mühlenkamm
    { at: 57.44, length: 15, height: 1.3 },
    // über die Kuppe am Kapellenberg
    { at: 80.90, length: 15, height: 1.3 },
  ],
  // Heuwagen queren den Weg
  hazards: [
    { at: 3.77, amp: 3.6, period: 4.6, phase: 0 },
    { at: 69.56, amp: 3.6, period: 4.6, phase: 2.3 },
  ],
  // Steinschlag an der Nordwand des Steinbruchs (Bergseite links)
  avalanches: [
    { at: 18.02, lat: -6, period: 9, phase: 0 },
    { at: 19.61, lat: -6, period: 9, phase: 4.5 },
  ],
  launchers: [
    // Bretter über Feldsteine: drei Hüpfer
    { at: 19.07, lat: -2, power: 12 },
    { at: 42.42, lat: 0.5, power: 12 },
    { at: 66.22, lat: 2.5, power: 12 },
  ],
  pads: [
    { at: 6.88, lat: 0 },
    { at: 11.09, lat: 0 },
    { at: 42.89, lat: -1.5 },
    { at: 68.41, lat: 0 },
    { at: 81.98, lat: 0 },
  ],
  boxRows: [0.35, 17.20, 43.72, 56.40, 87.58],
  branches: [
    // a) Steinbruch: durch die Grube und den alten Stollen
    {
      from: 11.27,
      to: 34.02,
      points: [
        [96, 77.6, 1.5],
        [104.8, 101.6, 1],
        [94.4, 121.6, 0.5],
        [68.8, 128.8, 0],
        [32, 128, -0.5],
        [-32, 126.4, -0.5],
        [-80, 126.4, -0.5],
        [-120, 121.6, 0],
        [-148.8, 107.2, 1],
        [-164.8, 84.8, 1.5],
      ],
      tunnels: [[5.95, 9.75]],
      // Sohle der Grube: Kalkschotter; im Stollen blanker Fels
      surfaces: [
        [3.93, 5.95, 'gravel'],
        [5.95, 9.75, 'rock'],
        [9.75, 10.38, 'gravel'],
      ],
      // Grubenband: läuft im Stollen mit
      belts: [{ from: 6.29, to: 9.11, lat0: -6.4, lat1: 6.4, along: 5 }],
      // Tropfsteine an der Stollendecke
      icicles: [
        { at: 6.62, lat: 4.2, period: 5, phase: 0 },
        { at: 7.30, lat: 2.4, period: 5, phase: 1.25 },
        { at: 7.97, lat: -3.4, period: 5, phase: 2.5 },
        { at: 8.73, lat: 0.8, period: 5, phase: 3.75 },
      ],
      pads: [
        { at: 2.91, lat: 2 },
        { at: 10.51, lat: -2 },
      ],
      boxRows: [5.25],
    },
    // b) Mühlenkamm: an den Windmühlen vorbei und auf der Brücke über die Nordstraße
    {
      from: 59.83,
      to: 82.63,
      points: [
        [6.4, -120, 5.2],
        [33.6, -142.4, 7.8],
        [68.8, -163.2, 10.5],
        [120, -168, 11.5],
        [160, -160, 11.5],
        [171.2, -132.8, 11.5],
        [169.6, -104, 11],
        [155.2, -80, 9.5],
        [132.8, -67.2, 8],
      ],
      decks: [[5.83, 7.48]],
      // (ohne Boostfeld: der kürzere Weg ohne Kehre ist so schon gleich schnell)
      boxRows: [4.32],
    },
  ],
};
