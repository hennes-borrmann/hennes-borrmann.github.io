// 32 · Abfahrt der Hölle – entworfen im Streckenplaner (kart-editor/) und hier für das Spiel nachgebaut.
//
// Ein Bergdorf unter einer Sonnenfinsternis. Vom Start am Dorfrand in die Talstation, auf Schienen am Kettenaufzug
// 30 m hinauf zur Bergstation und über den Viadukt (hoch über der Talstraße) nach Westen: Fließbänder – schnelle und
// langsame Spur –, Steinschlag, Felstunnel. Am Steilhang zweigt die Sandpiste ab; die Hauptstraße nimmt die Raketenkisten
// mit. Am Bergsee lockt der Bohlendamm, wenn die Schranke offen ist; sonst um die Westkante herum. Dann die Abfahrt
// am Schlund entlang gut 40 m hinab, über die Sprungplatte in den Talboden: Steilkurve mit Pendel, Schlangen durch den
// Felsgarten unter dem Teufelsfels, unter dem Viadukt hindurch und im Gleitflug über den Bach zurück zum Start.
//
// Abgestimmt (tests/unit/hoelle.test.ts): Sandpiste, Bohlendamm und Hauptstraße sind für die starke KI gleich schnell
// (unter 2 s); die Kisten der Raketenreihe geben nie dem Ersten eine Rakete (hostGame.ts: rocketBoxItem).

import type { TrackDef } from '../track';

const L = -2;
const R = 2;

export const HOELLE: TrackDef = {
  id: 'hoelle',
  name: 'Abfahrt der Hölle',
  theme: 'hoelle',
  blurb: 'Am Kettenaufzug hinauf, über den Viadukt und 70 m hinab unter der schwarzen Sonne – Sandpiste, Bohlendamm oder Hauptstraße.',
  twist: 'Rote Kisten geben jedem außer dem Ersten eine Rakete. Die Schranke am Bohlendamm schließt im Takt, die Fließbänder schieben oder bremsen.',
  grade: 3,
  surface: 'asphalt',
  scale: 0.8,
  points: [
    // 0–3: Start am Dorfrand, Kurve nach Westen
    [232, 38, 6], // 0
    [223.4, 55.8, 4.9], // 1
    [214.7, 68.3, 4], // 2
    [202.7, 77.7, 3.7], // 3
    // 4–7: Talstation, auf Schienen am Kettenaufzug hinauf
    [144.2, 110.3, 2.4], // 4
    [132.2, 114, 2.1], // 5
    [119.7, 112.4, 3.5], // 6
    [109, 105.9, 6.5], // 7
    // 8–12: Bergstation und Viadukt, hoch über der Talstraße
    [20, 22, 36], // 8
    [15.2, 17.9, 36], // 9
    [6.6, 13.7, 36], // 10
    [-2.9, 13.9, 35.9], // 11
    [-11.3, 18.5, 35.6], // 12
    // 13–18: Fließbänder, Steinschlag, Felstunnel
    [-93.8, 94.6, 32.1], // 13
    [-119, 108.5, 31.2], // 14
    [-147.8, 109, 29.9], // 15
    [-200.2, 97.2, 27.3], // 16
    [-208.8, 94.1, 26.9], // 17
    [-216.6, 89.2, 26.9], // 18
    // 19–28: Steilhang (hier zweigt die Sandpiste ab), Raketenkisten, hinunter zum See
    [-231, 77.4, 26.9], // 19
    [-238.4, 67.2, 26.9], // 20
    [-239.5, 54.7, 26.8], // 21
    [-234.2, 43.3, 26.7], // 22
    [-231.6, 40.2, 26.7], // 23
    [-215.8, 21.4, 22.7], // 24
    [-211.9, 13.3, 21.3], // 25
    [-212.4, 4.4, 19.8], // 26
    [-217.1, -3.2, 18.2], // 27
    [-224.9, -7.6, 16.6], // 28
    // 29–37: am Bergsee (hier geht der Bohlendamm ab) und um die Westkante
    [-241.7, -12.1, 13.4], // 29
    [-337.3, -37.6, 12.7], // 30
    [-351.3, -45.1, 12.6], // 31
    [-360.3, -58.1, 12.5], // 32
    [-363.4, -66, 12.4], // 33
    [-365.8, -85.7, 12.2], // 34
    [-358.5, -104.1, 12], // 35
    [-343.3, -116.7, 11.6], // 36
    [-323.9, -120.5, 11.1], // 37
    // 38–43: die Abfahrt am Schlund entlang, Sprungplatte
    [-318, -120.2, 11], // 38
    [-280, -120.5, 9.5], // 39
    [-230, -121, -4], // 40
    [-180, -121.5, -19], // 41
    [-140, -122.2, -28], // 42
    [-100, -123, -34], // 43
    // 44–70: Talboden – Steilkurve mit Pendel, Schlangen durch den Felsgarten
    [-9.4, -138.4, -32.2], // 44
    [-0.1, -138.8, -32], // 45
    [9, -136.7, -31.5], // 46
    [46.2, -123.1, -29.6], // 47
    [56.4, -115.4, -29], // 48
    [60.6, -103.3, -27.9], // 49
    [60.7, -100.2, -27.7], // 50
    [58.8, -90.2, -26.8], // 51
    [52.4, -82.1, -26], // 52
    [43.1, -77.8, -25.5], // 53
    [32.9, -78.1, -25.1], // 54
    [-40.8, -98.6, -21.6], // 55
    [-50.2, -98.4, -21.2], // 56
    [-57.8, -92.9, -20.5], // 57
    [-61, -84.1, -19.6], // 58
    [-61.3, -80.1, -19.2], // 59
    [-59.8, -72.6, -18.4], // 60
    [-55, -66.6, -17.7], // 61
    [-48, -63.5, -17.1], // 62
    [-14.1, -57.6, -14.5], // 63
    [-8.1, -56, -14], // 64
    [-2.3, -53.6, -13.3], // 65
    [4.7, -49.8, -12.3], // 66
    [12.3, -43.2, -11.2], // 67
    [16.2, -34, -10], // 68
    [15.5, -23.9, -9.2], // 69
    [10.4, -15.2, -8.3], // 70
    // 71–78: unter dem Viadukt hindurch, Kehre am Dorf
    [3.1, -7.5, -7.4], // 71
    [-5.7, 7.2, -6], // 72
    [-7.6, 24.3, -8.4], // 73
    [-7.1, 28.5, -9], // 74
    [-3.3, 38.7, -10.5], // 75
    [5, 45.8, -12], // 76
    [15.6, 48, -11.7], // 77
    [26.1, 44.9, -11.4], // 78
    // 79–80: Gleitflug über den Bach
    [69.2, 18.9, -10], // 79
    [117.5, -10.3, -14], // 80
    // 81–87: zurück zum Start
    [178.8, -47.3, -5.8], // 81
    [200, -53, -3.3], // 82
    [221, -46.7, -1], // 83
    [235.5, -30.3, 1], // 84
    [240.8, -19.3, 2.2], // 85
    [245.2, 0, 4], // 86
    [240.8, 19.4, 5], // 87
  ],
  roadHalf: 7.5,
  shoulder: 2.4,
  startAt: 0,
  laps: 3,
  bank: 1.3,
  fallDepth: 8,
  // der Teufelsfels mit der Sternwarte über dem Talboden
  landmarkAt: 45,
  // Standseilbahn: zwei Schienenspuren, schmaler, Stahl; der Kettenaufzug zieht die Steigung hinauf
  widths: [[1.5, 8.3, 3.6, 0.8]],
  rails: [{ from: 1.5, to: 8.3, lanes: [L, R], lifts: [[6.3, 8.0, 16]] }],
  surfaces: [[1.5, 8.3, 'metal']],
  // Bergstation und Viadukt über die Talstraße (Stützpunkte 71–73) hinweg
  decks: [[7.3, 13.4]],
  // Felstunnel unter dem Steilhang
  tunnels: [[14.6, 18.2]],
  banks: [
    // flach, wo die Sandpiste abzweigt und der Bohlendamm abgeht (dort liegen beide Fahrbahnen in einer Ebene)
    [18.2, 21.5, 0],
    [28.6, 34.2, 0],
    // die Kehre im Talboden als Steilkurve (rund 20°)
    [43.4, 46.8, -0.36],
  ],
  // Gleitflug über den Bach
  glides: [[79, 80]],
  // am Ende des Viadukts: links die schnelle Spur (schiebt mit 6 m/s), rechts die langsame (bremst mit 5 m/s)
  belts: [
    { from: 12.7, to: 12.95, lat0: -7.5, lat1: -0.3, along: 6 },
    { from: 12.7, to: 12.95, lat0: 0.3, lat1: 7.5, along: -5 },
  ],
  pads: [
    // Schubfeld vor der langsamen Spur: wer es mitnimmt, kommt auch rechts gut durch
    { at: 12.66, lat: 3.9, halfWidth: 3.2 },
    // Anlauf zum Gleitflug
    { at: 78.5, lat: 0 },
  ],
  // Steinschlag vor dem Felstunnel
  meteors: [
    { at: 14.2, lat: 3, period: 5, phase: 1.2 },
    { at: 14.3, lat: -3, period: 5, phase: 3.7 },
  ],
  // Sprungplatte auf der steilen Abfahrt
  launchers: [{ at: 39.5, power: 12 }],
  // Pendel am Eingang der Steilkurve
  hazards: [{ at: 43.6, amp: 3.6, period: 4.6, phase: 0 }],
  boxRows: [3.4, 46.5, 68],
  // rote Kisten: Rakete für jeden außer dem Ersten (zwei Reihen zu je vier)
  rocketRows: [23.15, 23.55],
  branches: [
    {
      // Sandpiste am Steilhang hinunter: kürzer, aber im Sand langsamer
      from: 18.2,
      to: 29.58,
      points: [
        [-256, 70, 26.3],
        [-270, 45, 23.2],
        [-268, 23, 20],
        [-266, 4, 17],
        [-272, -17, 14.6],
      ],
      surface: 'sand',
      banks: [[0, 1.6, 0]],
      boxRows: [3],
    },
    {
      // Bohlendamm über den Bergsee: kürzer als der Weg um die Westkante, dafür mit Schranke (8 s offen, 6 s zu)
      from: 29.72,
      to: 38.9,
      points: [
        [-334, -39, 12.8],
        [-341, -52, 13],
        [-337, -67, 12.7],
        [-323, -78, 12.2],
        [-318, -92, 12],
        [-316, -104, 11.7],
        [-310, -115, 11.3],
      ],
      surface: 'wood',
      banks: [
        [0, 1.5, 0],
        [5.6, 8, 0],
      ],
      boxRows: [3],
      gates: [{ closes: 8, opens: 14, every: 14 }],
    },
  ],
};
