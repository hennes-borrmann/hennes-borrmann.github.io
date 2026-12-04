// Die stehende Welt einer Strecke: Fahrbahn, Banden, Brücken, Gelände, Wasser
// oder Lava, Himmel und Licht. Alles wird einmal beim Laden aus der
// Streckenbeschreibung erzeugt und zu wenigen großen Netzen zusammengefasst.

import * as THREE from 'three';
import { SURFACES, SURFACE_INDEX } from '../game/surface';
import {
  EDGE_BROKEN,
  EDGE_DECK,
  EDGE_FLOAT,
  EDGE_FREE_L,
  EDGE_FREE_R,
  EDGE_GAP,
  EDGE_OPEN_L,
  EDGE_OPEN_R,
  EDGE_RAMP,
  EDGE_RIVER,
  EDGE_TUNNEL,
  EDGE_BAND,
  EDGE_TWIST,
  twistWarp,
  heaveAt,
  rightX,
  rightZ,
  segDelta,
  type Track,
} from '../game/track';
import { MeshBuilder, mixRgb, noise, seeded, shade, smooth, textTexture, type RGB, type V3 } from './build';
import type { FxSink } from './fxApi';
import { SCHACHT, WETTERSCHACHT } from '../game/tracks/kristall';
import { buildLife, type Life } from './life';
import { APRON, rampeLand, type RampeLand } from './life/rampeLand';
import { PLATZ } from '../game/tracks/rampe';
import { inLake, landCut, landHeight } from './life/talsperreLand';
import { pondTest } from './life/baumLand';
import { landCut as daecherCut, landHeight as daecherLand } from './life/daecherLand';
import { landHeight as kraterLand } from './life/kraterLand';
import { landHeight as lindnerLand } from './life/lindnerLand';
import { landHeight as hoelleLand } from './life/hoelleLand';
import { aufabLand } from './life/aufabLand';
import { landHeight as schanzeLand } from './life/schanzeLand';
import { seifeBoden, seifeCut } from './mechanics/seife';
import { flipperLand } from './life/flipperLand';
import { buildScenery } from './scenery';
import { THEMES, type Theme } from './themes';
import { INK, addSmoothNormals, outlineMaterial, rgb, toonMaterial } from './toon';

const _tw = { x: 0, y: 0, z: 0 };

const WALL_H = 0.95;
const WALL_T = 0.5;
/** Dicke einer Brücke bzw. eines Stegs unter der Fahrbahn (auch mechanics/canopy.ts). */
export const DECK_D = 1.1;
/** So breit bleibt unter der Bande ein Sims stehen, wenn daneben die Fahrbahn wegbricht (auch mechanics/volcano.ts). */
export const HOLE_RIM = 0.5;
/** So tief liegt das Flussbett unter der Höhe der Flöße (auch mechanics/river.ts); der Wasserspiegel liegt RIVER_WATER darunter. */
export const RIVER_D = 3.2;
export const RIVER_WATER = 0.45;
/** So tief liegt das Gelände unter einem Steg, dessen Platten wegbrechen können: der Glutgraben (auch life/vulkan.ts). */
export const PIT_D = 6;

/** Krater der Vulkaninsel: Mitte, Halbmesser bis zur Mitte der Fahrbahn am Kraterrand, deren Höhe und halbe Breite; der Lavasee. */
export interface Crater {
  x: number;
  z: number;
  /** Abstand der Fahrbahnmitte am Kraterrand von der Kratermitte */
  road: number;
  /** Höhe der Fahrbahn am Kraterrand */
  y: number;
  /** halbe Breite der Fahrbahn dort (bis zur Bande) */
  wh: number;
  /** Halbmesser des Bodens, auf dem der Lavasee liegt, und die Höhe dieses Bodens */
  floor: number;
  floorY: number;
}
/** So wird ein Untergrund gezeichnet. */
interface SurfaceLook {
  /** Zwei Töne der Fahrbahn im Wechsel alle band Abschnitte, c = Farbe der Einzelheiten. */
  a: RGB;
  b: RGB;
  c: RGB;
  band: number;
  /** Glatte Straße: Mittelstrich, auf Brücken mit der Brückenfarbe gemischt. */
  plain: boolean;
  lines: boolean;
  line?: RGB;
  center?: RGB;
  kerbs: boolean;
  kerbA?: RGB;
  kerbB?: RGB;
  /** Seitenstreifen; null = wie das Thema der Welt. */
  shoulder: RGB | null;
  detail: 'none' | 'planks' | 'ruts' | 'plates' | 'cracks' | 'cobble' | 'tiles';
  /** Begrenzung: gestreifte Bande, Mauer, Felswall, Holzzaun, Seil an Pfosten, Leitplanke. */
  barrier: 'block' | 'stone' | 'rock' | 'fence' | 'rope' | 'rail';
  wallA?: RGB;
  wallB?: RGB;
  glow?: RGB;
  glowB?: RGB;
}

/** Kristallmine: Fahrbahn tiefer als das liegt unter Tage. */
const UNTER_TAGE = -3;

/**
 * Kristallmine: die beiden Schächte – senkrechte Röhren durch das Gelände. Über ihnen hat das Gelände ein Loch (die
 * Schachtwand und die Sohle zeichnet die Kulisse); dessen gezackten Rand deckt der Schachtkranz der Kulisse zu.
 * Mitte, Halbmesser der Schachtwand, Breite des Kranzes (so weit reichen die weggelassenen Dreiecke höchstens) und
 * Höhe der Sohle.
 */
export interface Schacht {
  x: number;
  z: number;
  r: number;
  funnel: number;
  floor: number;
}
export function kristallSchaechte(cell: number): Schacht[] {
  const f = Math.ceil(cell * 1.5) + 2;
  return [
    { x: SCHACHT.x, z: SCHACHT.z, r: SCHACHT.wall, funnel: f, floor: SCHACHT.floor },
    { x: WETTERSCHACHT.x, z: WETTERSCHACHT.z, r: WETTERSCHACHT.wall, funnel: f, floor: WETTERSCHACHT.floor },
  ];
}

/** Tunnel und Höhlen: lichte Höhe über der Fahrbahn und Dicke des Felsmantels. */
/** Scheitelhöhe der Tunnel und Höhlen über der Fahrbahn (auch für das, was an der Decke hängt: Eiszapfen). */
export const TUNNEL_H = 7.4;
const TUNNEL_ROCK = 5;

const FOG_VERT = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
varying vec3 vWorld;
varying vec2 vUv;
void main() {
  vUv = uv;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vec4 mvPosition = viewMatrix * world;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

/** Wasser und Lava: drei flache Farbstufen, die langsam wandern. */
const LIQUID_FRAG = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
uniform float time;
uniform vec3 c0;
uniform vec3 c1;
uniform vec3 c2;
uniform float alpha;
varying vec3 vWorld;
void main() {
  float a = sin(vWorld.x * 0.085 + time * 0.7 + sin(vWorld.z * 0.06 + time * 0.4) * 1.8);
  float b = sin(vWorld.z * 0.12 - time * 0.55 + sin(vWorld.x * 0.045 - time * 0.2) * 2.2);
  float v = a * 0.3 + b * 0.2 + 0.5;
  vec3 col = v < 0.52 ? c0 : (v < 0.83 ? c1 : c2);
  // Durchsichtiges Wasser (theme.clear): die hellen Lichtflecken bleiben fast deckend, damit die Fläche als Wasser lesbar bleibt.
  gl_FragColor = vec4(col, v < 0.83 ? alpha : min(1.0, alpha + 0.4));
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

/** Boost-Feld: Pfeile, die in Fahrtrichtung laufen. */
const PAD_FRAG = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
uniform float time;
uniform vec3 c0;
uniform vec3 c1;
varying vec2 vUv;
void main() {
  float k = fract(vUv.y * 1.6 - abs(vUv.x - 0.5) * 1.5 - time * 2.4);
  float edge = step(0.06, vUv.x) * step(vUv.x, 0.94);
  vec3 col = mix(c0, k < 0.5 ? c1 : c0, edge);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

/** So tief unter einem durchsichtigen Meeresspiegel liegt der dunkle Grund (Meter, höchstens – tiefer, wo die Fahrbahn tiefer liegt). */
const SEA_FLOOR = 14;

/**
 * Wasserfläche durchsichtig machen (theme.clear). Sie wird als erstes der durchsichtigen Dinge gezeichnet und schreibt
 * die Tiefe: Was danach kommt (Rauch, Funken, Schatten über dem Wasser), liegt sauber darüber, was unter dem Spiegel
 * liegt und durchsichtig ist, bleibt verdeckt – wie bisher beim deckenden Wasser.
 */
export function clearWater(m: THREE.ShaderMaterial, clear: number | undefined): void {
  if (clear === undefined || clear >= 1) return;
  m.uniforms.alpha.value = clear;
  m.transparent = true;
  m.depthWrite = true;
}

function fogShader(frag: string, uniforms: Record<string, THREE.IUniform>): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, uniforms]),
    vertexShader: FOG_VERT,
    fragmentShader: frag,
    fog: true,
  });
}

export class World {
  readonly group = new THREE.Group();
  readonly theme: Theme;
  readonly sun: THREE.DirectionalLight;
  readonly hemi: THREE.HemisphereLight;
  readonly fog: THREE.Fog;
  /** Mitte und Ausdehnung der Strecke (für Übersichtskamera und Kulissen). */
  readonly center = new THREE.Vector3();
  radius = 100;
  /**
   * Was auf dem Meer schwimmt (Boote der Kulisse). Steht der Meeresspiegel
   * nicht fest (Gezeiten, mechanics/tide.ts), wird die Gruppe mit ihm gehoben:
   * ihre Höhe ist dann der Abstand des Pegels zu theme.liquidY.
   */
  readonly floating = new THREE.Group();
  /** Die große Wasser- bzw. Lavafläche bis zum Horizont (null, wo es keine gibt). */
  water: THREE.Mesh | null = null;
  /** Hintergrundfarbe der Szene (unter Wasser wechselt sie mit dem Dunst). */
  readonly background: THREE.Color;
  /** Unterwasserwelt: wie weit die Kamera gerade abgetaucht ist (0 über, 1 unter Wasser; geglättet). */
  depth = 0;
  private readonly depthFrom = { fog: new THREE.Color(), sun: new THREE.Color(), hemiSky: new THREE.Color(), hemiGround: new THREE.Color(), bg: new THREE.Color() };
  private readonly depthTo = { fog: new THREE.Color(), sun: new THREE.Color(), hemiSky: new THREE.Color(), hemiGround: new THREE.Color() };
  private readonly caveTo = { fog: new THREE.Color(), sun: new THREE.Color(), hemiSky: new THREE.Color(), hemiGround: new THREE.Color() };

  private readonly skyGroup = new THREE.Group();
  private readonly clouds = new THREE.Group();
  private readonly timed: THREE.ShaderMaterial[] = [];
  private boxMesh: THREE.InstancedMesh | null = null;
  private boxOutline: THREE.InstancedMesh | null = null;
  /** Raketenkisten (PathFeatures.rocketRows): rot mit Rakete – eigene Instanzen, dieselbe Form. */
  private rocketMesh: THREE.InstancedMesh | null = null;
  private readonly m4 = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly v = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly euler = new THREE.Euler();
  private readonly disposables: { dispose(): void }[] = [];
  /** Sichtbare Größe jeder Kiste (0..1) – wächst nach dem Einsammeln wieder an. */
  private boxScale: Float32Array;
  private nonDeck: number[] = [];
  /** Tunnelabschnitte, über denen das Gelände der Gebirgslandschaft liegen muss. */
  private tunnelSegs: number[] = [];
  private deckSegs: number[] = [];
  private idwSegs: number[] = [];
  /** Vulkaninsel: der Krater, um dessen halben Rand die Strecke läuft (sonst null). */
  crater: Crater | null = null;
  /**
   * Gebirgslandschaft (Talsperre): Höhe des Geländes abseits der Fahrbahn statt einer ebenen Fläche (null = keine), dazu
   * Stellen, an denen es tiefer liegen muss (Rinnen, Kammern), und der Stausee: Wo die Kamera unter dessen Spiegel
   * taucht, wechseln Dunst und Licht wie in einer Unterwasserwelt (theme.under).
   */
  readonly land: ((x: number, z: number) => number) | null;
  readonly landCut: ((x: number, z: number) => number) | null;
  readonly lake: ((x: number, z: number) => boolean) | null;
  /** Startrampe: die Form des Startplatzes (Einschnitte, Küste, Dünenhügel; life/rampeLand.ts) – sonst null. */
  readonly rampe: RampeLand | null;
  /** Kristallmine: die Schächte (sonst leer). */
  readonly schaechte: Schacht[] = [];
  /** Kristallmine: wie weit die Kamera unter Tage ist (0 über, 1 unter Tage; geglättet). */
  cave = 0;
  private life: Life | null = null;
  buildTimes: number[] = [];

  constructor(
    readonly track: Track,
    /** 0 niedrig, 1 mittel, 2 hoch */
    readonly detail: number,
  ) {
    this.theme = THEMES[track.def.theme];
    const th = this.theme;
    const t = track;
    this.boxScale = new Float32Array(t.boxes.length).fill(1);
    const dam = t.def.theme === 'talsperre';
    this.rampe = t.def.theme === 'rampe' ? rampeLand(t) : null;
    // (Dächerjagd: der Hang der Altstadt, Kanal und Hafenbecken – life/daecherLand.ts.)
    const daecher = t.def.theme === 'daecher';
    // (Seifenwerk: Strudelbecken in der Wanne und Laugenbecken unter dem Blasenaufzug – mechanics/seife.ts.)
    // (Flipperhalle: das schräge Spielfeld im Gehäuse, draußen der Hallenboden – life/flipperLand.ts.)
    const kasten = t.def.theme === 'flipper';
    // (Kraterflug: Vulkankegel mit Caldera, Kratersee, Schlucht und Hügel – life/kraterLand.ts.)
    const krater = t.def.theme === 'krater';
    // (Lindner Weg: Flusstal mit Steinbruch, Mühlenkamm und Kapellenberg – life/lindnerLand.ts.)
    const lindner = t.def.theme === 'lindner';
    // (Abfahrt der Hölle: Bergsee, Höllenschlund, Bachtobel, Westkante und Teufelsfels – life/hoelleLand.ts.)
    const hoelle = t.def.theme === 'hoelle';
    // (Auf und ab: Hügelwellen, die den Buckeln der Straße folgen, und der Schacht mit der Kanone – life/aufabLand.ts.)
    const aufab = t.def.theme === 'aufab';
    // (Donnerschanze: Hochtal mit Stadion, Berg mit Schanze, dahinter das Gebirge – life/schanzeLand.ts.)
    const schanze = t.def.theme === 'schanze';
    this.land = dam ? (x, z) => landHeight(x, z, t.sea) : daecher ? daecherLand(t) : kasten ? flipperLand : krater ? kraterLand : lindner ? lindnerLand : hoelle ? hoelleLand : aufab ? aufabLand(t) : schanze ? schanzeLand(t) : null;
    this.landCut = dam ? (x, z) => landCut(x, z) : daecher ? daecherCut(t, this.terrainCell) : t.def.theme === 'seife' ? seifeCut(t) : null;
    // (Baumkronenpfad: der Waldteich, durch den die Strecke taucht – life/baumLand.ts.)
    this.lake = dam ? (x, z) => inLake(x, z, 6) : t.def.theme === 'baum' ? pondTest(t) : null;

    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (let i = 0; i < t.total; i++) {
      minX = Math.min(minX, t.px[i]);
      maxX = Math.max(maxX, t.px[i]);
      minZ = Math.min(minZ, t.pz[i]);
      maxZ = Math.max(maxZ, t.pz[i]);
      // Kristallmine: Was unter Tage liegt, formt das Gelände nicht – es liegt darüber (Stollen und Höhlen zeichnet die Kulisse).
      if (t.def.theme === 'kristall' && t.py[i] < UNTER_TAGE) continue;
      // (Dächerjagd: Die Tauchstrecke liegt im Kanal und im Hafenbecken – deren Grund schneidet landCut ins Gelände, die
      // Kaimauern zeichnet mechanics/altstadt.ts. Sie zöge das Gelände sonst weit um sich herum zu sich hinunter.)
      if (daecher && t.deep[i]) continue;
      if ((t.edge[i] & EDGE_DECK) === 0) {
        // (In der Gebirgslandschaft liegen Tunnel im Berg: Sie ziehen das Gelände nicht zu sich herunter.)
        // (Ebenso der Unterbau des Flipperautomaten: Er liegt unter der Schürze.)
        if (!((dam || kasten || krater || lindner || hoelle) && (t.edge[i] & EDGE_TUNNEL) !== 0)) this.nonDeck.push(i);
        else this.tunnelSegs.push(i);
        if (i % 8 === 0) this.idwSegs.push(i);
      } else {
        if (i % 2 === 0) this.deckSegs.push(i);
        // Ein Steg, dessen Platten wegbrechen, liegt nicht frei in der Luft, sondern über einem Graben im Berg:
        // die Form der Insel folgt ihm wie einer Fahrbahn am Boden.
        if (i % 8 === 0 && this.pitAt(i)) this.idwSegs.push(i);
      }
    }
    if (t.def.theme === 'vulkan') this.crater = this.findCrater();
    if (t.def.theme === 'kristall') this.schaechte.push(...kristallSchaechte(this.terrainCell));
    this.center.set((minX + maxX) / 2, 0, (minZ + maxZ) / 2);
    this.radius = Math.hypot(maxX - minX, maxZ - minZ) / 2;

    this.fog = new THREE.Fog(th.fog, th.fogNear, th.fogFar);
    this.background = new THREE.Color(th.sky[2]);
    this.depthFrom.fog.set(th.fog);
    this.depthFrom.sun.set(th.sunColor);
    this.depthFrom.hemiSky.set(th.hemiSky);
    this.depthFrom.hemiGround.set(th.hemiGround);
    this.depthFrom.bg.set(th.sky[2]);
    if (th.cave) {
      this.caveTo.fog.set(th.cave.fog);
      this.caveTo.sun.set(th.cave.sunColor);
      this.caveTo.hemiSky.set(th.cave.hemiSky);
      this.caveTo.hemiGround.set(th.cave.hemiGround);
    }
    if (th.under) {
      this.depthTo.fog.set(th.under.fog);
      this.depthTo.sun.set(th.under.sunColor);
      this.depthTo.hemiSky.set(th.under.hemiSky);
      this.depthTo.hemiGround.set(th.under.hemiGround);
    }
    this.sun = new THREE.DirectionalLight(th.sunColor, th.sunIntensity);
    this.sun.position.set(th.sunDir[0], th.sunDir[1], th.sunDir[2]).multiplyScalar(100);
    this.hemi = new THREE.HemisphereLight(th.hemiSky, th.hemiGround, th.hemiIntensity);
    this.group.add(this.sun, this.hemi, this.floating);

    const t0 = performance.now();
    this.buildRoad();
    const t1 = performance.now();
    this.buildTerrain(minX, maxX, minZ, maxZ);
    this.buildSky();
    this.buildBoxes();
    const t2 = performance.now();
    const scenery = buildScenery(this);
    this.group.add(scenery.group);
    this.disposables.push(scenery);
    const t3 = performance.now();
    this.life = buildLife(this);
    /** Aufbauzeiten in ms: Fahrbahn, Gelände und Himmel, Kulisse, Leben. */
    this.buildTimes = [t1 - t0, t2 - t1, t3 - t2, performance.now() - t3].map(Math.round);
    if (this.life) {
      this.life.group.name = 'Leben';
      this.group.add(this.life.group);
      this.disposables.push(this.life);
    }
  }

  /** Das Raster des gezeichneten Geländes (null auf ebenen Welten). */
  private grid: { x0: number; z0: number; nx: number; nz: number; cell: number; h: Float32Array } | null = null;

  /**
   * Höhe des gezeichneten Geländes an (x, z): so, wie die Dreiecke des Rasters dort liegen – an steilen Hängen kann
   * das deutlich unter heightAt liegen (die Dreiecke spannen gerade über die Kante). Was auf dem Boden stehen soll,
   * steht hierauf, sonst schwebt es. Außerhalb des Rasters heightAt.
   */
  groundY(x: number, z: number): number {
    const g = this.grid;
    if (!g) return this.heightAt(x, z);
    const fx = (x - g.x0) / g.cell;
    const fz = (z - g.z0) / g.cell;
    const ix = Math.floor(fx);
    const iz = Math.floor(fz);
    if (ix < 0 || iz < 0 || ix >= g.nx || iz >= g.nz) return this.heightAt(x, z);
    const u = fx - ix;
    const w = fz - iz;
    const H = (a: number, b: number): number => g.h[b * (g.nx + 1) + a];
    const ha = H(ix, iz);
    const hb = H(ix + 1, iz);
    const hc = H(ix + 1, iz + 1);
    const hd = H(ix, iz + 1);
    // Diagonale wie in buildTerrain: abwechselnd a–c und b–d
    if ((ix + iz) % 2 === 0) return u >= w ? ha + (hb - ha) * u + (hc - hb) * w : ha + (hc - hd) * u + (hd - ha) * w;
    return u + w <= 1 ? ha + (hb - ha) * u + (hd - ha) * w : hc - (hc - hd) * (1 - u) - (hc - hb) * (1 - w);
  }

  /**
   * Abstand eines Punkts zur nächsten Bande in Metern (negativ = auf der
   * Strecke). Kulissen halten damit Abstand zur Fahrbahn.
   */
  clearance(x: number, z: number): number {
    const t = this.track;
    let best = Infinity;
    for (let k = 0; k < t.total; k += 2) {
      // Um einen Tunnel liegt Fels: dort beginnt der freie Platz erst weiter draußen.
      const d = Math.hypot(x - t.px[k], z - t.pz[k]) - t.wh[k] - (t.edge[k] & EDGE_TUNNEL ? TUNNEL_ROCK + 2 : 0);
      if (d < best) best = d;
    }
    return best;
  }

  // --- Fahrbahn --------------------------------------------------------------

  /** Punkt auf der Fahrbahn: Abschnitt i, Anteil f zum nächsten, seitlich lat, um dy angehoben. */
  private P(i: number, f: number, lat: number, dy = 0): V3 {
    const t = this.track;
    const a = i;
    // Schwebeband an der Fassade: die Fahrbahn ist je Abschnitt um eine Achse über ihr gedreht (track.ts: twistWarp).
    if ((t.edge[a] & EDGE_TWIST) !== 0 && twistWarp(t, a, f, lat, dy, _tw)) return [_tw.x, _tw.y, _tw.z];
    const x = t.px[a] + rightX(t, a) * lat;
    const y = t.py[a] + lat * t.bank[a] + dy;
    const z = t.pz[a] + rightZ(t, a) * lat;
    if (f === 0) return [x, y, z];
    const b = t.next[a];
    const x2 = t.px[b] + rightX(t, b) * lat;
    const y2 = t.py[b] + lat * t.bank[b] + dy;
    const z2 = t.pz[b] + rightZ(t, b) * lat;
    return [x + (x2 - x) * f, y + (y2 - y) * f, z + (z2 - z) * f];
  }

  private buildRoad(): void {
    const t = this.track;
    const th = this.theme;
    const solid = new MeshBuilder();
    const paint = new MeshBuilder();
    const cRoad = rgb(th.road);
    const cRoadAlt = rgb(th.roadAlt);
    const cShoulder = rgb(th.shoulder);
    const cLine = rgb(th.line);
    const cWallA = rgb(th.wallA);
    const cWallB = rgb(th.wallB);
    const cCap = rgb(th.wallCap);
    const cDeck = rgb(th.deck);
    const cDeckDark = rgb(th.deckDark);
    const cPillar = rgb(th.pillar);
    const cKerbA = rgb(th.kerbA);
    const cKerbB = rgb(th.kerbB);
    const cWarn = rgb(0xffd23f);
    const cInk = rgb(INK);

    /** Fläche mit Normale nach oben zwischen zwei seitlichen Lagen. */
    const top = (b: MeshBuilder, i: number, f0: number, f1: number, l0: number, l1: number, dy: number, c: RGB): void => {
      b.quad(this.P(i, f0, l0, dy), this.P(i, f0, l1, dy), this.P(i, f1, l1, dy), this.P(i, f1, l0, dy), c);
    };
    /** Senkrechte Fläche längs der Strecke; right = Normale zeigt nach rechts. */
    const side = (i: number, f0: number, f1: number, lat: number, y0: number, y1: number, right: boolean, c: RGB): void => {
      const a = this.P(i, f0, lat, y0);
      const b = this.P(i, f1, lat, y0);
      const cc = this.P(i, f1, lat, y1);
      const d = this.P(i, f0, lat, y1);
      if (right) solid.quad(a, b, cc, d, c);
      else solid.quad(b, a, d, cc, c);
    };
    /** Senkrechte Fläche quer zur Strecke; forward = Normale zeigt in Fahrtrichtung. */
    const cross = (i: number, f: number, l0: number, l1: number, y0: number, y1: number, forward: boolean, c: RGB): void => {
      const a = this.P(i, f, l0, y0);
      const b = this.P(i, f, l1, y0);
      const cc = this.P(i, f, l1, y1);
      const d = this.P(i, f, l0, y1);
      if (forward) solid.quad(b, a, d, cc, c);
      else solid.quad(a, b, cc, d, c);
    };

    // Aussehen der Untergründe (Reihenfolge wie SURFACES in game/surface.ts).
    const dark = th.stars ? 0.72 : 1;
    const col = (hex: number): RGB => shade(rgb(hex), dark);
    const crack = t.def.theme === 'glut' || t.def.theme === 'vulkan' ? rgb(0xff8a2a) : t.def.theme === 'nacht' ? rgb(0x4ef0ff) : rgb(0x9a8fa3);
    const wood: [RGB, RGB] = [col(0xa8794a), col(0x7a5a3c)];
    const looks: SurfaceLook[] = SURFACES.map((sf): SurfaceLook => {
      switch (sf.id) {
        case 'wood':
          // (Orgelwerk: dunkles, gewachstes Eichenparkett der Orgelempore, Brüstung aus Nussholz mit goldener Leiste.)
          if (t.def.theme === 'orgel') return { a: col(0x7a4a2a), b: col(0x6c4024), c: col(0x3c2414), band: 1, plain: false, lines: false, kerbs: false, shoulder: col(0x4a2c1a), detail: 'planks', barrier: 'fence', wallA: col(0x5a3420), wallB: col(0xd9a842) };
          // (Flipperhalle: der Boden im Unterbau des Automaten – helles Sperrholz, Bande aus Chrom statt Seil.)
          if (t.def.theme === 'flipper') return { a: rgb(0xc89a62), b: rgb(0xbb8c55), c: rgb(0x7a5634), band: 1, plain: false, lines: true, line: rgb(0x4ff0ff), kerbs: false, shoulder: rgb(0x5a3e28), detail: 'planks', barrier: 'rail', wallA: rgb(0x3a2a5e), wallB: rgb(0x4ff0ff) };
          // (Kippbrett: Bahnen aus hellem Ahorn mit Seitenbrettern aus Buche – wie eine Murmelbahn.)
          if (t.def.theme === 'kippbrett') return { a: col(0xe2b878), b: col(0xd8ac6a), c: col(0xa87a46), band: 1, plain: false, lines: false, kerbs: false, shoulder: col(0xc8945a), detail: 'planks', barrier: 'block', wallA: col(0xc88a50), wallB: col(0xa86a38) };
          return { a: col(0xb98150), b: col(0xa56f3f), c: col(0x5e4226), band: 1, plain: false, lines: false, kerbs: false, shoulder: col(0x8f6a40), detail: 'planks', barrier: 'rope', wallA: wood[1], wallB: col(0xf2e6c8) };
        case 'sand':
          return { a: col(0xecd9a0), b: col(0xe4cd8c), c: col(0xd3ba78), band: 3, plain: false, lines: false, kerbs: false, shoulder: col(0xdcc486), detail: 'ruts', barrier: 'fence', wallA: wood[0], wallB: wood[1] };
        case 'dirt':
          return { a: col(0x9c7650), b: col(0x916b47), c: col(0x775638), band: 5, plain: false, lines: false, kerbs: false, shoulder: null, detail: 'ruts', barrier: 'fence', wallA: wood[0], wallB: wood[1] };
        case 'gravel':
          return { a: col(0xaaa49b), b: col(0x9b948a), c: col(0x857e75), band: 2, plain: false, lines: false, kerbs: false, shoulder: null, detail: 'ruts', barrier: 'fence', wallA: wood[0], wallB: wood[1] };
        case 'grass':
          return { a: col(0x86c45c), b: col(0x77b650), c: col(0x6aa646), band: 4, plain: false, lines: true, line: col(0xf7f4e8), kerbs: false, shoulder: null, detail: 'none', barrier: 'fence', wallA: wood[0], wallB: wood[1] };
        case 'rock':
          // (Kristallmine: Unter Tage zeigen gelbe Randlinien – wie die Sicherheitsfarbe im Bergwerk –, wo die Fahrbahn endet;
          // der Fels der Fahrbahn ist etwas heller als der der Wände.)
          if (t.def.theme === 'kristall') return { a: rgb(0x5a4c60), b: rgb(0x524558), c: rgb(0xa898b8), band: 3, plain: false, lines: true, line: rgb(0xffc23a), kerbs: false, shoulder: rgb(0x6a5868), detail: 'cracks', barrier: 'rock', wallA: rgb(0x86707e), wallB: rgb(0x6c5a6c) };
          return { a: col(0x57495a), b: col(0x4b3f50), c: crack, band: 3, plain: false, lines: false, kerbs: false, shoulder: col(0x3c3242), detail: 'cracks', barrier: 'rock', wallA: col(0x6b5565), wallB: col(0x54445a) };
        case 'metal':
          // (Flipperhalle: die Drahtrampe – Chrom mit leuchtend rosa Rand.)
          if (t.def.theme === 'flipper') return { a: rgb(0xb8c4d6), b: rgb(0xa6b3c8), c: rgb(0x5d6a80), band: 2, plain: false, lines: true, line: rgb(0xff4fd8), kerbs: false, shoulder: rgb(0x7d899e), detail: 'plates', barrier: 'rail', wallA: rgb(0xdfe6f2), wallB: rgb(0xff4fd8) };
          return { a: col(0x8792a0), b: col(0x77828f), c: col(0x4d5560), band: 3, plain: false, lines: true, line: col(0xffd23f), kerbs: false, shoulder: col(0x5c6570), detail: 'plates', barrier: 'rail', wallA: col(0x3a4049), wallB: col(0xc9d2dc) };
        case 'cobble':
          // (Dächerjagd: warmes, helles Kopfsteinpflaster der Altstadt mit Rinnstein, Mauern aus Sandstein.)
          if (t.def.theme === 'daecher') return { a: col(0xb0a28e), b: col(0xa29482), c: col(0x7e7262), band: 1, plain: false, lines: false, kerbs: false, shoulder: col(0x8e8272), detail: 'cobble', barrier: 'stone', wallA: col(0xd2c2a2), wallB: col(0xb8a688) };
          return { a: col(0x9a9186), b: col(0x857d73), c: col(0x6f685f), band: 1, plain: false, lines: false, kerbs: false, shoulder: col(0x7a7268), detail: 'cobble', barrier: 'stone', wallA: col(0xa59c90), wallB: col(0x8d857a) };
        case 'neon':
          return { a: rgb(0x23263f), b: rgb(0x1c1f36), c: rgb(0x4ef0ff), band: 4, plain: true, lines: true, line: rgb(0x4ef0ff), center: rgb(0xff5ad1), kerbs: true, kerbA: rgb(0xff5ad1), kerbB: rgb(0x23263f), shoulder: rgb(0x15172b), detail: 'none', barrier: 'rail', wallA: rgb(0x2d3050), wallB: rgb(0x8f97b8), glow: rgb(0xff5ad1), glowB: rgb(0x4ef0ff) };
        case 'regolith':
          return { a: col(0xb9b6c2), b: col(0xaaa7b4), c: col(0x8a8796), band: 3, plain: false, lines: false, kerbs: false, shoulder: col(0x9d9aa8), detail: 'ruts', barrier: 'rock', wallA: col(0x8f8c9c), wallB: col(0x6f6c7c) };
        case 'panel':
          // (Neonhochbahn: Steg durch das Atrium und Bahnsteig – dunkles Glas mit leuchtenden Kanten statt heller Platten;
          // so hebt sich auch das helle Dach der U-Bahn davon ab.)
          // (Flipperhalle: Plexiglasrampe – bläulich durchscheinend, Kanten und Mittellinie leuchten.)
          if (t.def.theme === 'flipper') return { a: rgb(0x6fb6e6), b: rgb(0x80c4ef), c: rgb(0xe8f8ff), band: 3, plain: false, lines: true, line: rgb(0xfff27a), kerbs: false, shoulder: rgb(0x4f8fc4), detail: 'plates', barrier: 'rail', wallA: rgb(0xbfe8ff), wallB: rgb(0xff4fd8) };
          if (t.def.theme === 'neon') return { a: rgb(0x1d2347), b: rgb(0x232a55), c: rgb(0x5ff3ff), band: 3, plain: false, lines: true, line: rgb(0x5ff3ff), kerbs: false, shoulder: rgb(0x14172e), detail: 'plates', barrier: 'rail', wallA: rgb(0x1f2240), wallB: rgb(0xff3fae) };
          return { a: col(0xe6e9f2), b: col(0xd6dae6), c: col(0x8f96ab), band: 3, plain: false, lines: true, line: col(0xff8a2a), kerbs: false, shoulder: col(0xb9bfd0), detail: 'plates', barrier: 'rail', wallA: col(0x4b5268), wallB: col(0xff8a2a) };
        case 'snow':
          return { a: col(0xf3f7fc), b: col(0xe6eef7), c: col(0xc9d8e8), band: 3, plain: false, lines: false, kerbs: false, shoulder: col(0xdde8f3), detail: 'ruts', barrier: 'fence', wallA: wood[0], wallB: wood[1] };
        case 'ice':
          return { a: col(0xbfe6f5), b: col(0xa9dbef), c: col(0xf2fdff), band: 2, plain: false, lines: false, kerbs: false, shoulder: col(0xd7edf8), detail: 'cracks', barrier: 'rock', wallA: col(0xd9eef8), wallB: col(0xa7cde4) };
        case 'meadow':
          // Hohes Gras: sattes, unruhiges Grün mit hellen Halmbüscheln, ohne Markierung, Holzzaun
          return { a: col(0x6fae3e), b: col(0x5f9e34), c: col(0xb7d86a), band: 2, plain: false, lines: false, kerbs: false, shoulder: col(0x7fb84a), detail: 'ruts', barrier: 'fence', wallA: wood[0], wallB: wood[1] };
        case 'band':
          // Schwebeband: dunkles, glattes Magnetband mit leuchtenden Rändern (die Magnetlinien zeichnet mechanics/band.ts)
          // (Talsperre: graphitgrau mit cyanfarbenen Kanten, Leitplanke mit bernsteinfarbenem Band.)
          if (t.def.theme === 'talsperre') return { a: rgb(0x2f3542), b: rgb(0x363d4b), c: rgb(0x58e0ff), band: 2, plain: false, lines: true, line: rgb(0x58e0ff), kerbs: false, shoulder: rgb(0x4b5567), detail: 'none', barrier: 'rail', wallA: rgb(0x3a404c), wallB: rgb(0xffb347) };
          // (Startrampe: graphitgrau mit cyanfarbenen Kanten und orangem Rand – die Farben des Startplatzes.)
          if (t.def.theme === 'rampe') return { a: rgb(0x343a46), b: rgb(0x3b4250), c: rgb(0x5ff3ff), band: 2, plain: false, lines: true, line: rgb(0x5ff3ff), kerbs: false, shoulder: rgb(0xd8591f), detail: 'none', barrier: 'rail', wallA: rgb(0x3a404c), wallB: rgb(0xff8a2a) };
          return { a: rgb(0x1b2150), b: rgb(0x20275c), c: rgb(0x5ff3ff), band: 2, plain: false, lines: true, line: rgb(0x5ff3ff), kerbs: false, shoulder: rgb(0x2a7fd6), detail: 'none', barrier: 'rail', wallA: rgb(0x1f2240), wallB: rgb(0x5ff3ff) };
        case 'concrete':
          // (Seifenwerk: blasser, lila getönter Werksboden, weiße Randlinien, Mauer weiß mit rosa Feldern.)
          if (t.def.theme === 'seife') return { a: col(0xcfc8d8), b: col(0xc7c0d1), c: col(0x9a92a8), band: 3, plain: false, lines: true, line: col(0xffffff), kerbs: false, shoulder: col(0xb8b0c6), detail: 'plates', barrier: 'stone', wallA: col(0xf6f2f8), wallB: col(0xf27fb0) };
          // Beton (Talsperre): heller, warmgrauer Beton mit Fugen, Brüstung aus Betonquadern, weiße Randlinien
          return { a: col(0xc4bfb4), b: col(0xbab5aa), c: col(0x8e897f), band: 3, plain: false, lines: true, line: col(0xf4f0e6), kerbs: false, shoulder: col(0xa8a397), detail: 'plates', barrier: 'stone', wallA: col(0xd2cdc1), wallB: col(0xa9a397) };
        case 'bark':
          // Rinde (Baumkronenpfad: der Ast ohne Geländer): dunkle, längs gefurchte Borke mit helleren Graten, keine Markierung
          return { a: col(0x6e4a30), b: col(0x664429), c: col(0x8f6a48), band: 2, plain: false, lines: false, kerbs: false, shoulder: col(0x5a3a24), detail: 'ruts', barrier: 'rope', wallA: wood[1], wallB: col(0xf2e6c8) };
        case 'tiles':
          // (Seifenwerk: die Wanne – nasse Kacheln, hellblau und weiß im Schachbrett, Fliesenmauer.)
          if (t.def.theme === 'seife') return { a: col(0xd4ecf8), b: col(0xffffff), c: col(0x9cc8e0), band: 1, plain: false, lines: false, kerbs: false, shoulder: col(0xa8d0e4), detail: 'cobble', barrier: 'stone', wallA: col(0xdff0f8), wallB: col(0x7cc8ec) };
          // Dachziegel (Dächerjagd): rote Biberschwänze in Reihen, ohne Markierung; als Brüstung ein niedriges Schneefanggitter
          return { a: col(0xcc5e3c), b: col(0xbe5236), c: col(0x7e3020), band: 1, plain: false, lines: false, kerbs: false, shoulder: col(0xa8462e), detail: 'tiles', barrier: 'rail', wallA: col(0x3e3436), wallB: col(0x6a5a58) };
        case 'straw':
          // Stroh und Sägespäne (Dächerjagd: die Markthalle): goldgelb, unruhig, Stände aus Brettern als Begrenzung
          return { a: col(0xe2c070), b: col(0xd6b060), c: col(0xb08a40), band: 2, plain: false, lines: false, kerbs: false, shoulder: col(0xc8a458), detail: 'ruts', barrier: 'fence', wallA: wood[0], wallB: wood[1] };
        case 'soap':
          // Seifenbahn: glatte, lila-weiße Seife mit hellen Schlieren und rosa Randlinien, weiße Mauer mit Fliederfeldern
          return { a: col(0xeadcf6), b: col(0xe2d2f0), c: col(0xffffff), band: 3, plain: false, lines: true, line: col(0xff8fc4), kerbs: false, shoulder: col(0xd6c6ea), detail: 'cracks', barrier: 'stone', wallA: col(0xfaf4fc), wallB: col(0xc8a8ff) };
        case 'marble':
          // (Orgelwerk: die Tastenbrücke – die Tasten selbst zeichnet mechanics/orgel.ts darüber; ringsum Ebenholz, eine
          // Messingschiene als Brüstung.)
          if (t.def.theme === 'orgel') return { a: col(0xf2e8d0), b: col(0xe8dcc0), c: col(0x2a2018), band: 2, plain: false, lines: false, kerbs: false, shoulder: col(0x231a16), detail: 'none', barrier: 'rail', wallA: col(0x2a1e18), wallB: col(0xe0b04a) };
          // Tempelplatten: heller Sandstein mit Fugen, Brüstung aus Quadern
          return { a: col(0xe6d6ac), b: col(0xd9c798), c: col(0xa9966a), band: 2, plain: false, lines: false, kerbs: false, shoulder: col(0xbcaa80), detail: 'plates', barrier: 'stone', wallA: col(0xdccb9e), wallB: col(0xc4b286) };
        default:
          return { a: cRoad, b: cRoadAlt, c: cInk, band: 4, plain: true, lines: true, kerbs: true, shoulder: null, detail: 'none', barrier: 'block' };
      }
    });

    // Gabelung und Einmündung: dort liegen zwei Fahrbahnen im Grundriss
    // ineinander. Gezeichnet wird jede Stelle nur einmal – die Hauptstrecke
    // hat Vorrang, die Abzweigung beginnt an deren Fahrbahnrand, und der
    // Seitenstreifen dazwischen wächst als Keil, sobald beide auseinanderlaufen.
    // Werte in Metern von der Mittellinie zur freien Seite hin.
    const cutRoad = new Float64Array(t.total).fill(Infinity);
    const cutSh = new Float64Array(t.total).fill(Infinity);
    for (let i = 0; i < t.total; i++) {
      const k = t.twin[i];
      if (k < 0) continue;
      const sep = Math.abs((t.px[i] - t.px[k]) * rightX(t, k) + (t.pz[i] - t.pz[k]) * rightZ(t, k));
      const cos = Math.max(0.6, t.tx[i] * t.tx[k] + t.tz[i] * t.tz[k]);
      if (t.branchOf[i] < 0) cutSh[i] = (sep - t.rh[k]) / cos;
      else {
        cutRoad[i] = (sep - t.rh[k]) / cos + 0.3;
        cutSh[i] = (sep - t.wh[k]) / cos + 0.1;
      }
    }
    /**
     * Wie top, aber zur freien Seite fs hin beschnitten: am Anfang des
     * Abschnitts bei cutI, am Ende bei cutJ.
     */
    const topCut = (b: MeshBuilder, i: number, l0: number, l1: number, dy: number, c: RGB, fs: number, cutI: number, cutJ: number): void => {
      const u0 = Math.min(fs * l0, fs * l1);
      const u1 = Math.max(fs * l0, fs * l1);
      if (cutI <= u0 && cutJ <= u0) return;
      const ui = Math.max(u0, Math.min(u1, cutI));
      const uj = Math.max(u0, Math.min(u1, cutJ));
      const j = t.next[i];
      if (fs > 0) b.quad(this.P(i, 0, u0, dy), this.P(i, 0, ui, dy), this.P(j, 0, uj, dy), this.P(j, 0, u0, dy), c);
      else b.quad(this.P(i, 0, -ui, dy), this.P(i, 0, -u0, dy), this.P(j, 0, -u0, dy), this.P(j, 0, -uj, dy), c);
    };

    // Bruchstellen (Vulkaninsel): Was wegbrechen kann, zeichnet die Darstellung der Mechanik
    // (mechanics/volcano.ts) – es bewegt sich. Hier bleibt in der Fahrbahn ein Loch genau dieser Form;
    // nur ein schmaler Sims unter der Bande bleibt stehen (dorthin kommt kein Kart: sein Radius ist größer).
    // Wo die Bruchstellen die ganze Breite nehmen (die Hängebrücke), gibt es gar keine feste Fahrbahn –
    // das zählt wie eine Lücke.
    const cuts: ([number, number][] | null)[] = new Array(t.total).fill(null);
    const noRoad = new Uint8Array(t.total);
    for (const h of t.holes) {
      for (let seg = h.first; seg < h.first + h.count; seg++) {
        const open = (t.edge[seg] & (EDGE_OPEN_L | EDGE_OPEN_R)) !== 0;
        const rim = open ? 0 : HOLE_RIM;
        const lo = Math.max(h.lat0, -t.wh[seg] + rim);
        const hi = Math.min(h.lat1, t.wh[seg] - rim);
        if (h.lat0 <= -t.wh[seg] && h.lat1 >= t.wh[seg]) noRoad[seg] = 1;
        if (hi > lo) (cuts[seg] ??= []).push([lo, hi]);
      }
    }
    /** Wie top, lässt aber die Bruchstellen aus: die erste Hälfte des Stücks gehört zum Abschnitt i, die zweite zum nächsten. */
    const topH = (b: MeshBuilder, i: number, f0: number, f1: number, l0: number, l1: number, dy: number, c: RGB): void => {
      const ci = cuts[i];
      const cj = cuts[t.next[i]];
      if (!ci && !cj) {
        top(b, i, f0, f1, l0, l1, dy, c);
        return;
      }
      for (let half = 0; half < 2; half++) {
        const fa = half === 0 ? f0 : Math.max(f0, 0.5);
        const fb = half === 0 ? Math.min(f1, 0.5) : f1;
        if (fb <= fa) continue;
        const cc = half === 0 ? ci : cj;
        if (!cc) {
          top(b, i, fa, fb, l0, l1, dy, c);
          continue;
        }
        // seitlich: [l0, l1] ohne die Löcher
        let rest: [number, number][] = [[l0, l1]];
        for (const [lo, hi] of cc) {
          const next: [number, number][] = [];
          for (const [a, z] of rest) {
            if (hi <= a || lo >= z) next.push([a, z]);
            else {
              if (lo > a) next.push([a, lo]);
              if (hi < z) next.push([hi, z]);
            }
          }
          rest = next;
        }
        for (const [a, z] of rest) if (z - a > 0.01) top(b, i, fa, fb, a, z, dy, c);
      }
    };

    /** Startrampe: Abschnitte der Hauptstraße auf der Sohle des Kriechwegs (dort keine Bande). */
    const kriechFrei = new Uint8Array(t.total);
    if (this.rampe) {
      const k = this.rampe.kriech;
      for (let i = 0; i < t.n; i++) if (t.px[i] < k.x0 && t.px[i] > k.x1 && Math.abs(t.pz[i] - k.z) < k.half + 0.6 && t.py[i] < k.floor + 0.6) kriechFrei[i] = 1;
    }
    /** Abschnitte, deren Zaun bzw. Leitplanke schon von einem längeren Stück abgedeckt ist (links, rechts). */
    const railL = new Uint8Array(t.total);
    const railR = new Uint8Array(t.total);

    for (let i = 0; i < t.total; i++) {
      const j = t.next[i];
      // (Auch ein Fluss ist für die stehende Welt eine Lücke: Wasser und Flöße zeichnet mechanics/river.ts.)
      // Wie eine Lücke gezeichnet wird auch, was schwimmt (EDGE_FLOAT) oder über die ganze Breite wegbrechen
      // kann (noRoad): das zeichnet die Darstellung der Mechanik (es bewegt sich), hier endet die feste Fahrbahn.
      const gapI = (t.edge[i] & (EDGE_GAP | EDGE_FLOAT | EDGE_RIVER)) !== 0 || noRoad[i] === 1;
      const gapJ = (t.edge[j] & (EDGE_GAP | EDGE_FLOAT | EDGE_RIVER)) !== 0 || noRoad[j] === 1;
      const holed = cuts[i] !== null || cuts[j] !== null;
      if (gapI && gapJ) continue;
      // Die Fahrbahn endet genau dort, wo für die Physik der Boden endet: auf halbem Weg zum Lückenabschnitt.
      const f0 = gapI ? 0.5 : 0;
      const f1 = gapJ ? 0.5 : 1;
      const q = gapI ? j : i;
      const e = t.edge[q];
      const rh = t.rh[q];
      const wh = t.wh[q];
      const openL = (e & EDGE_OPEN_L) !== 0;
      const openR = (e & EDGE_OPEN_R) !== 0;
      const deck = (e & EDGE_DECK) !== 0;
      const ramp = (e & EDGE_RAMP) !== 0;
      // An Gabelung und Einmündung liegen zwei Fahrbahnen ineinander: zur
      // Nachbarin hin gibt es weder Bande noch Randlinie, und die Flächen
      // liegen hauchdünn gestaffelt, damit sie nicht flimmern.
      const freeL = ((e | t.edge[j]) & EDGE_FREE_L) !== 0;
      const freeR = ((e | t.edge[j]) & EDGE_FREE_R) !== 0;
      const lower = (freeL || freeR) && t.branchOf[i] >= 0 ? -0.012 : 0;

      const look = looks[t.surf[q]] ?? looks[0];

      // Fahrbahn in zwei leicht verschiedenen Tönen – das Wechselmuster macht Tempo sichtbar.
      const tone = Math.floor(i / look.band) % 2 === 0;
      // (Dächerjagd: Dachrampen sind Holzbohlen, die Kante der Treppengasse eine Stufe – Warnstreifen nur am letzten Stück.)
      const lip = ramp && (t.def.theme !== 'daecher' || (t.edge[j] & EDGE_RAMP) === 0);
      const road = lip ? (i % 2 === 0 ? cWarn : cInk) : tone ? look.a : look.b;
      const surface = deck && !ramp && look.plain ? mixRgb(road, cDeck, 0.35) : road;
      // Zur freien Seite hin beschnitten (siehe cutRoad, cutSh)
      const fs = freeL ? -1 : freeR ? 1 : 0;
      const cut = fs !== 0 && !gapI && !gapJ;
      const roadI = cut ? (cutRoad[i] === Infinity ? cutRoad[j] : cutRoad[i]) : Infinity;
      const roadJ = cut ? (cutRoad[j] === Infinity ? cutRoad[i] : cutRoad[j]) : Infinity;
      const clipped = roadI !== Infinity || roadJ !== Infinity;
      const lane = (l0: number, l1: number, c: RGB): void => {
        if (clipped) topCut(solid, i, l0, l1, lower, c, fs, roadI, roadJ);
        else topH(solid, i, f0, f1, l0, l1, lower, c);
      };
      if (look.detail === 'tiles' && !ramp) {
        // Dachziegel: zwei Reihen je Abschnitt, die untere Kante jeder Reihe dunkel (der Schatten der Ziegel darüber)
        topH(solid, i, f0, Math.min(f1, 0.5), -rh, rh, lower, look.a);
        if (f1 > 0.5) topH(solid, i, Math.max(f0, 0.5), f1, -rh, rh, lower, look.b);
      } else if (look.detail === 'cobble' && !ramp) {
        // Pflaster: vier Bahnen im Schachbrett
        for (let c = 0; c < 4; c++) lane(-rh + (c * rh) / 2, -rh + ((c + 1) * rh) / 2, (i + c) % 2 === 0 ? look.a : look.b);
      } else lane(-rh, rh, surface);
      const sh = look.shoulder ?? (deck ? cDeckDark : cShoulder);
      for (const sgn of [-1, 1]) {
        const l0 = sgn < 0 ? -wh : rh;
        const l1 = sgn < 0 ? -rh : wh;
        if (sgn !== fs) topH(solid, i, f0, f1, l0, l1, 0, sh);
        else if (!cut) topH(solid, i, f0, f1, l0, l1, -0.025, sh);
        else {
          const a = cutSh[i] === Infinity ? cutSh[j] : cutSh[i];
          const b = cutSh[j] === Infinity ? cutSh[i] : cutSh[j];
          topCut(solid, i, l0, l1, -0.025, sh, fs, a, b);
        }
      }

      // Was den Untergrund ausmacht: Fugen, Fahrrinnen, Nähte, Risse
      if (!ramp && lower === 0 && f0 === 0 && f1 === 1 && !holed) {
        const d = look.detail;
        if (d === 'planks') top(solid, i, 0, 0.14, -rh, rh, 0.012, look.c);
        else if (d === 'tiles') {
          top(solid, i, 0, 0.07, -rh, rh, 0.012, look.c);
          top(solid, i, 0.5, 0.57, -rh, rh, 0.012, look.c);
        }
        else if (d === 'ruts') {
          top(solid, i, 0, 1, -2.3, -1.3, 0.012, look.c);
          top(solid, i, 0, 1, 1.3, 2.3, 0.012, look.c);
        } else if (d === 'plates') {
          top(solid, i, 0, 1, -0.09, 0.09, 0.012, look.c);
          if (i % 3 === 0) top(solid, i, 0, 0.08, -rh, rh, 0.012, look.c);
        } else if (d === 'cracks' && i % 2 === 0) {
          // Risse: kurze, schräg versetzte Striche, die glühen bzw. hell schimmern
          const l0 = (noise(i * 0.37, t.index * 5.1) - 0.5) * 1.5 * rh;
          const l1 = l0 + (noise(i * 0.61, 9.3) - 0.5) * 2.4;
          paint.quad(this.P(i, 0, l0 - 0.1, 0.03), this.P(i, 0, l0 + 0.1, 0.03), this.P(i, 1, l1 + 0.1, 0.03), this.P(i, 1, l1 - 0.1, 0.03), look.c);
        }
      }

      // Markierungen
      if (!ramp && look.lines) {
        const cl = look.line ?? cLine;
        for (const sgn of [-1, 1]) {
          // An der freien Seite: durchgezogen, wo schon ein Keil zwischen den
          // Fahrbahnen liegt; davor zieht die Hauptstrecke ihre Randlinie
          // gestrichelt über die Öffnung – so liest man die Abzweigung.
          if (sgn === fs) {
            const wedge = Math.min(cutSh[i], cutSh[j]) > rh + 0.3;
            if (!wedge && (t.branchOf[i] >= 0 || i % 4 >= 2)) continue;
          }
          if (sgn < 0) topH(paint, i, f0, f1, -rh + 0.25, -rh + 0.5, 0.03, cl);
          else topH(paint, i, f0, f1, rh - 0.5, rh - 0.25, 0.03, cl);
        }
        if (i % 8 < 3 && lower === 0 && look.plain) topH(paint, i, f0, f1, -0.14, 0.14, 0.03, look.center ?? cl);
      }
      if (!ramp && look.kerbs && Math.abs(t.curv[q]) > 1 / 46) {
        const kerb = Math.floor(i / 2) % 2 === 0 ? (look.kerbA ?? cKerbA) : (look.kerbB ?? cKerbB);
        if (!freeL) topH(paint, i, f0, f1, -rh - 0.75, -rh + 0.1, 0.05, kerb);
        if (!freeR) topH(paint, i, f0, f1, rh - 0.1, rh + 0.75, 0.05, kerb);
      }

      // Begrenzung bzw. offene Kante
      const panel = Math.floor(i / 3) % 2 === 0;
      const whole = f0 === 0 && f1 === 1;
      for (const sgn of [-1, 1]) {
        if (sgn < 0 ? freeL : freeR) continue;
        // Startrampe: Auf der Sohle des Kriechwegs steht keine Bande – die Raupenböcke fahren dort quer hindurch. Ein
        // gelb-schwarzer Streifen zeigt den Rand der Straße.
        if (kriechFrei[q]) {
          const l0 = sgn < 0 ? -wh : wh - 0.55;
          top(paint, i, f0, f1, l0, l0 + 0.55, 0.04, Math.floor(i / 2) % 2 === 0 ? cWarn : cInk);
          continue;
        }
        // Auf dem Schwebeband steht keine Bande: Die Grenze zeigen die leuchtenden Magnetkanten (mechanics/band.ts). Hier
        // nur die Stirnseite des Bands.
        if ((e & EDGE_BAND) !== 0) {
          side(i, f0, f1, sgn * wh, -DECK_D, 0, sgn > 0, cDeckDark);
          continue;
        }
        const open = sgn < 0 ? openL : openR;
        const inner = sgn * wh;
        const outer = sgn * (wh + WALL_T);
        if (open) {
          // Warnstreifen an der Kante, darunter die Stirnseite des Stegs.
          const l0 = sgn < 0 ? inner : inner - 0.45;
          top(paint, i, f0, f1, l0, l0 + 0.45, 0.04, i % 2 === 0 ? cWarn : cInk);
          side(i, f0, f1, inner, -DECK_D, 0, sgn > 0, cDeckDark);
          continue;
        }
        let skirt = deck ? -DECK_D : -0.7 - (t.py[q] - t.base[q]);
        // Gebirgslandschaft: Fällt neben der Fahrbahn das Gelände steil ab (Straße am Hang, an der Schluchtwand), trägt
        // sie eine Stützmauer bis hinunter zum Gelände – sonst sähe man unter dem Rand hindurch (die Dreiecke des Rasters
        // hängen zwischen der Kante und der nächsten, tieferen Ecke durch).
        if (this.land && !deck) {
          let low = Infinity;
          for (const k of [1, 6, 11]) {
            const lat = sgn * (wh + WALL_T + k);
            low = Math.min(low, this.heightAt(t.px[q] + rightX(t, q) * lat, t.pz[q] + rightZ(t, q) * lat));
          }
          const y = t.py[q] + sgn * wh * t.bank[q];
          if (low < y - 0.7) skirt = Math.max(-18, Math.min(skirt, low - y - 1.5));
        }
        const style = look.barrier;
        if (style === 'block' || style === 'stone') {
          const cA = style === 'stone' ? look.wallA! : cWallA;
          const cB = style === 'stone' ? look.wallB! : cWallB;
          const c = panel ? cA : cB;
          side(i, f0, f1, inner, 0, WALL_H, sgn < 0, c);
          // Außen reicht die Bande bis ins Gelände hinunter – auch dort, wo eine Schanze oder Kuppe die Fahrbahn anhebt.
          side(i, f0, f1, outer, skirt, WALL_H, sgn > 0, shade(c, 0.8));
          const cap = style === 'stone' ? shade(cA, 1.12) : cCap;
          if (sgn < 0) top(solid, i, f0, f1, outer, inner, WALL_H, cap);
          else top(solid, i, f0, f1, inner, outer, WALL_H, cap);
        } else if (style === 'rock') {
          // Wall aus Felsbrocken: jede Kante anders hoch
          const h0 = 0.55 + 0.9 * noise(i * 0.83 + sgn * 11, t.index * 3.7);
          const h1 = 0.55 + 0.9 * noise(j * 0.83 + sgn * 11, t.index * 3.7);
          const c = (i + (sgn > 0 ? 1 : 0)) % 2 === 0 ? look.wallA! : look.wallB!;
          const out2 = sgn * (wh + WALL_T * 2);
          const a0 = this.P(i, f0, inner, 0);
          const a1 = this.P(i, f1, inner, 0);
          const b0 = this.P(i, f0, sgn * (wh + WALL_T * 0.8), f0 === 0 ? h0 : (h0 + h1) / 2);
          const b1 = this.P(i, f1, sgn * (wh + WALL_T * 0.8), f1 === 1 ? h1 : (h0 + h1) / 2);
          const c0 = this.P(i, f0, out2, skirt);
          const c1 = this.P(i, f1, out2, skirt);
          if (sgn < 0) {
            solid.quad(a1, a0, b0, b1, c);
            solid.quad(b1, b0, c0, c1, shade(c, 0.8));
          } else {
            solid.quad(a0, a1, b1, b0, c);
            solid.quad(b0, b1, c1, c0, shade(c, 0.8));
          }
        } else {
          // Zaun, Seil oder Leitplanke: Pfosten in festem Abstand, dazwischen
          // Holme, die gerade von Pfosten zu Pfosten laufen (das spart zwei
          // Drittel der Flächen gegenüber einem Stück je Abschnitt).
          const mid = sgn * (wh + WALL_T * 0.5);
          const POST = style === 'rail' ? 4 : 3;
          const done = sgn < 0 ? railL : railR;
          if (!done[i]) {
            // So weit reicht der Zaun ab hier ungestört (höchstens bis zum nächsten Pfosten).
            let end = i;
            let count = 0;
            const reach = whole && i % POST === 0 ? POST : 1;
            while (count < reach) {
              const nx = t.next[end];
              const fine =
                count === 0 ||
                ((looks[t.surf[end]] ?? looks[0]).barrier === style &&
                  t.wh[end] === wh &&
                  (t.edge[end] & (EDGE_GAP | (sgn < 0 ? EDGE_OPEN_L | EDGE_FREE_L : EDGE_OPEN_R | EDGE_FREE_R))) === 0 &&
                  (t.edge[nx] & (EDGE_GAP | (sgn < 0 ? EDGE_FREE_L : EDGE_FREE_R))) === 0 &&
                  nx > end);
              if (!fine) break;
              done[end] = 1;
              end = nx;
              count++;
            }
            const fa = count === 1 ? f0 : 0;
            const fb = count === 1 ? f1 : 0;
            const from = i;
            const to = count === 1 ? i : end;
            const rails: [number, number, RGB][] =
              style === 'fence'
                ? [
                    [0.36, 0.52, look.wallA!],
                    [0.78, 0.94, look.wallA!],
                  ]
                : style === 'rope'
                  ? [[0.74, 0.86, look.wallB!]]
                  : [[0.4, 0.8, panel ? look.wallB! : shade(look.wallB!, 0.9)]];
            const li = mid - sgn * 0.06;
            const lo = mid + sgn * 0.06;
            for (const [y0, y1, c] of rails) {
              const a0 = this.P(from, fa, li, y0);
              const a1 = this.P(to, fb, li, y0);
              const a2 = this.P(to, fb, li, y1);
              const a3 = this.P(from, fa, li, y1);
              const b0 = this.P(from, fa, lo, y0);
              const b1 = this.P(to, fb, lo, y0);
              const b2 = this.P(to, fb, lo, y1);
              const b3 = this.P(from, fa, lo, y1);
              // innen (zur Fahrbahn), außen, oben
              if (sgn < 0) {
                solid.quad(a0, a1, a2, a3, c);
                solid.quad(b1, b0, b3, b2, shade(c, 0.8));
                solid.quad(b3, a3, a2, b2, shade(c, 1.1));
              } else {
                solid.quad(a1, a0, a3, a2, c);
                solid.quad(b0, b1, b2, b3, shade(c, 0.8));
                solid.quad(a3, b3, b2, a2, shade(c, 1.1));
              }
            }
            // Leuchtband auf der Leitplanke
            if (style === 'rail' && look.glow) {
              const g = Math.floor(i / 8) % 2 === 0 ? look.glow : (look.glowB ?? look.glow);
              const g0 = this.P(from, fa, Math.min(li, lo) - 0.01, 0.83);
              const g1 = this.P(from, fa, Math.max(li, lo) + 0.01, 0.83);
              const g2 = this.P(to, fb, Math.max(li, lo) + 0.01, 0.83);
              const g3 = this.P(to, fb, Math.min(li, lo) - 0.01, 0.83);
              paint.quad(g0, g1, g2, g3, g);
            }
            if (whole && i % POST === 0) {
              const p = this.P(i, 0, mid);
              const ph = style === 'rail' ? 0.86 : 1.12;
              solid.box(p[0], p[1] + ph / 2 - 0.05, p[2], 0.26, ph + 0.1, 0.26, look.wallA!, Math.atan2(t.tx[i], t.tz[i]));
            }
          }
          // Wo die Fahrbahn frei steht oder angehoben ist, braucht sie darunter eine Kante.
          side(i, f0, f1, outer, skirt, 0, sgn > 0, deck ? cDeckDark : shade(sh, 0.75));
        }
      }
      if (deck) {
        // Unterseite
        const l = openL ? -wh : -wh - WALL_T;
        const r = openR ? wh : wh + WALL_T;
        solid.quad(this.P(i, f0, r, -DECK_D), this.P(i, f0, l, -DECK_D), this.P(i, f1, l, -DECK_D), this.P(i, f1, r, -DECK_D), cDeckDark);
      }
      // Stirnflächen an den Enden einer Lücke
      if (gapJ) cross(i, 0.5, -wh, wh, -DECK_D - 0.6, 0, true, cDeckDark);
      if (gapI) cross(i, 0.5, -wh, wh, -DECK_D - 0.6, 0, false, cDeckDark);

      // Stützen: links und rechts außerhalb der Bande, mit Querträger
      // (Unter dem Band an der Fassade trägt die Fassade – die Halter zeichnet mechanics/band.ts.)
      // (Talsperre: Mauerkrone, Wehrkrone und Schwebeband tragen sich selbst – die Mauer und ihre Halter zeichnet mechanics/dam.ts.)
      // (Baumkronenpfad: Stege, Rampe und Kronenpfad tragen Stämme, Äste und Holzböcke – die zeichnet mechanics/canopy.ts.)
      // (Startrampe: Die Wendel hängt am Turm, Brücke und Ring tragen Pylone – das zeichnet mechanics/rampe.ts.)
      // (Dächerjagd: Dächer, Kirchendach und Brücken tragen Häuser, Kirche und Bögen – die zeichnet mechanics/altstadt.ts.)
      // (Zirkuskuppel: Über einem Fangnetz hängt das Hochseil an Masten – Stützen stünden mitten im Netz.)
      const selfBorne = (t.def.theme === 'talsperre' && (t.surf[i] === SURFACE_INDEX.concrete || t.surf[i] === SURFACE_INDEX.band)) || t.def.theme === 'baum' || t.def.theme === 'daecher' || t.def.theme === 'rampe' || (t.trampA[i] >= 0 && t.trampolines[t.trampA[i]].net !== null);
      if (deck && !gapI && !gapJ && i % 14 === 7 && (e & (EDGE_RAMP | EDGE_TWIST)) === 0 && !selfBorne) {
        const lat = wh + WALL_T + 0.5;
        let free = true;
        const posts: V3[] = [];
        for (const sgn of [-1, 1]) {
          const p = this.P(i, 0, sgn * lat);
          posts.push(p);
          for (let k = 0; k < t.total; k += 2) {
            if (Math.abs(segDelta(t, i, k)) < 24 && t.branchOf[i] === t.branchOf[k]) continue;
            if (t.py[k] < p[1] - 2 && Math.hypot(t.px[k] - p[0], t.pz[k] - p[2]) < t.wh[k] + 1) free = false;
          }
          // Neonhochbahn: keine Stütze in der Trasse der U-Bahn (der Zug fuhr sonst durch sie hindurch).
          const m = t.metro;
          if (m) {
            const dx = p[0] - m.x[0];
            const dz = p[2] - m.z[0];
            const u = dx * m.tx + dz * m.tz;
            if (u > -6 && u < m.n + 6 && Math.abs(-dx * m.tz + dz * m.tx) < 3.4) free = false;
          }
        }
        if (free) {
          const rot = Math.atan2(t.tx[i], t.tz[i]);
          // Querträger: liegt unter dem Deck an und folgt dessen Querneigung – ein waagerechter Balken
          // stünde in einer Steilkurve auf der tiefen Seite durch die Fahrbahn.
          const L = lat + 0.55;
          const y0 = -DECK_D - 0.7;
          const y1 = -DECK_D;
          const f0 = -0.55 / t.step;
          const f1 = 0.55 / t.step;
          cross(i, f1, -L, L, y0, y1, true, cPillar);
          cross(i, f0, -L, L, y0, y1, false, cPillar);
          side(i, f0, f1, L, y0, y1, true, cPillar);
          side(i, f0, f1, -L, y0, y1, false, cPillar);
          solid.quad(this.P(i, f0, L, y0), this.P(i, f0, -L, y0), this.P(i, f1, -L, y0), this.P(i, f1, L, y0), cPillar);
          for (const p of posts) {
            const foot = Math.min(this.heightAt(p[0], p[2]), th.liquidY ?? Infinity) - 1.5;
            const topY = p[1] - DECK_D - 0.7;
            if (topY > foot) solid.box(p[0], (topY + foot) / 2, p[2], 1.1, topY - foot, 1.1, cPillar, rot);
          }
        }
      }
    }

    this.buildTunnels(solid, paint);

    // Start- und Ziellinie: Schachbrett
    const cols = 10;
    const rh0 = t.rh[0];
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < cols; c++) {
        const l0 = -rh0 + ((2 * rh0) / cols) * c;
        top(paint, r, 0, 1, l0, l0 + (2 * rh0) / cols, 0.035, (r + c) % 2 === 0 ? rgb(0xffffff) : cInk);
      }
    }

    const solidMesh = new THREE.Mesh(solid.build(), toonMaterial({ vertexColors: true }));
    const paintMat = new THREE.MeshBasicMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    if (th.stars) paintMat.color.setScalar(0.82);
    const paintMesh = new THREE.Mesh(paint.build(), paintMat);
    this.group.add(solidMesh, paintMesh);
    this.disposables.push(solidMesh.geometry, solidMesh.material as THREE.Material, paintMesh.geometry, paintMat);

    this.buildPads();
    this.buildGantry();
  }

  /**
   * Tunnel und Höhlen: ein Felsmantel um die Fahrbahn – außen zerklüftet, innen
   * dunkel, mit leuchtenden Kristallen an den Wänden. Der Fels steht als eigener
   * Rücken auf dem Gelände; eine zweite Fahrbahn kann darüber hinwegführen.
   */
  private buildTunnels(solid: MeshBuilder, glow: MeshBuilder): void {
    const t = this.track;
    const th = this.theme;
    const id = t.def.theme;
    // Werkshof und Stadt bekommen eine Halle bzw. Unterführung mit geraden
    // Wänden, die Naturstrecken eine Höhle im Fels.
    const hall = id === 'werkshof' || id === 'nacht' || id === 'wolken' || id === 'hafen' || id === 'neon' || id === 'talsperre' || id === 'rampe' || id === 'flipper' || id === 'zirkus' || id === 'orgel';
    const H = TUNNEL_H;
    const R = hall ? 0.9 : TUNNEL_ROCK;
    const cRock = rgb(th.ground[2]);
    // (Gipfelbahn: Tunnel im Gletschereis – hellblaues Eis, dunkleres Blau im Scheitel.)
    // (Talsperre: Stollen mit Betonschale, gelb-schwarzer Warnstreifen, dunkle Firste.)
    // (Orgelwerk: die Windlade – ein Kasten aus Eichenholz mit goldener Leiste, darüber die Pfeifenstöcke.)
    const cWall = id === 'neon' ? rgb(0x262a4e) : id === 'nacht' ? rgb(0x2d3050) : id === 'wolken' ? rgb(0xe9eef6) : id === 'gipfel' ? rgb(0xbfe4f4) : id === 'talsperre' ? rgb(0xb9b2a5) : id === 'rampe' ? rgb(0xc4c0b6) : id === 'flipper' ? rgb(0x3a2a5e) : id === 'zirkus' ? rgb(0xf4ead2) : id === 'orgel' ? rgb(0x8a5a34) : rgb(0xd9c7a8);
    const cBand = id === 'neon' ? rgb(0xff3fae) : id === 'nacht' ? rgb(0xff5ad1) : id === 'wolken' ? rgb(0xe8483f) : id === 'gipfel' ? rgb(0x4fb6dc) : id === 'talsperre' ? rgb(0xf2b630) : id === 'rampe' ? rgb(0xff6a1f) : id === 'flipper' ? rgb(0x4ff0ff) : id === 'zirkus' ? rgb(0xf2b632) : id === 'orgel' ? rgb(0xe0b04a) : rgb(0x6fd0e6);
    const cRoof = id === 'neon' ? rgb(0x1b1e3a) : id === 'nacht' ? rgb(0x23263f) : id === 'wolken' ? rgb(0x8fa3bd) : id === 'gipfel' ? rgb(0x7fb8d8) : id === 'talsperre' ? rgb(0x8c867b) : id === 'rampe' ? rgb(0x4a4a4f) : id === 'flipper' ? rgb(0x241a40) : id === 'zirkus' ? rgb(0xd8282f) : id === 'orgel' ? rgb(0x4a2c1a) : rgb(0xb5543c);
    const cGlow = rgb({ werkshof: 0xfff3b0, klippe: 0x7ef0ff, glut: 0xff8a2a, nacht: 0xff5ad1, wolken: 0xfff3b0, riff: 0x7effd8, eis: 0x9fe8ff, mond: 0xff8a2a, hafen: 0xffd23f, vulkan: 0xff8a2a, ruine: 0x58f0d8, gewitter: 0xbfe9ff, dschungel: 0xfff3b0 , spiegel: 0x9fe8ff, wueste: 0xffd23f, zimmer: 0xfff3b0, rummel: 0xffd23a, magnet: 0x7fd0ff, gipfel: 0x9fe8ff, neon: 0x5ff3ff, kristall: 0xc77dff, talsperre: 0xffe2a0, baum: 0xffd27a, daecher: 0xffd890, rampe: 0xffd27a, kippbrett: 0xffd890, orgel: 0xffd890, seife: 0xffe6f4, uhrturm: 0xffd89a, flipper: 0xff4fd8, zirkus: 0xffd36b, krater: 0xffb35a, lindner: 0xffe2a8, hoelle: 0xffb070, aufab: 0xfff0b0, schanze: 0xffe2a8 }[id] ?? 0x7ef0ff);
    // Querschnitt von links unten über den Scheitel nach rechts unten:
    // innen [Anteil der halben Breite, Höhe], außen [Anteil der halben Breite, Anteil des Mantels, Höhe].
    const IN: [number, number][] = hall
      ? [
          [-1, 0],
          [-1, 0.52 * H],
          [-1, 0.84 * H],
          [-0.5, 0.97 * H],
          [0, 1.04 * H],
          [0.5, 0.97 * H],
          [1, 0.84 * H],
          [1, 0.52 * H],
          [1, 0],
        ]
      : [
          [-1, 0],
          [-1, 0.45 * H],
          [-0.74, 0.78 * H],
          [-0.38, 0.95 * H],
          [0, H],
          [0.38, 0.95 * H],
          [0.74, 0.78 * H],
          [1, 0.45 * H],
          [1, 0],
        ];
    const OUT: [number, number, number][] = hall
      ? [
          [-1, 1, -1.4],
          [-1, 1, 0.52 * H],
          [-1, 1.5, 0.84 * H + 0.45],
          [-0.5, 0.6, 0.97 * H + 0.85],
          [0, 0, 1.04 * H + 0.95],
          [0.5, 0.6, 0.97 * H + 0.85],
          [1, 1.5, 0.84 * H + 0.45],
          [1, 1, 0.52 * H],
          [1, 1, -1.4],
        ]
      : [
          [-1, 1, -1.4],
          [-1, 0.86, 0.5 * H],
          [-0.74, 0.74, 0.86 * H + 0.4 * R],
          [-0.38, 0.4, H + 0.6 * R],
          [0, 0, H + 0.72 * R],
          [0.38, 0.4, H + 0.6 * R],
          [0.74, 0.74, 0.86 * H + 0.4 * R],
          [1, 0.86, 0.5 * H],
          [1, 1, -1.4],
        ];
    const K = IN.length;
    /** Farbe des Mantels außen bzw. der Wand innen für den Streifen k am Abschnitt i. */
    const outer = (i: number, k: number): RGB => {
      if (!hall) {
        const c = k >= 2 && k <= 5 ? rgb(th.ground[3]) : cRock;
        return (i + k) % 3 === 0 ? shade(c, 0.9) : c;
      }
      if (k === 0 || k === K - 2) return i % 6 < 3 ? cWall : shade(cWall, 0.93);
      if (k === 1 || k === K - 3) return Math.floor(i / 3) % 2 === 0 ? cBand : cWall;
      return i % 2 === 0 ? cRoof : shade(cRoof, 0.9);
    };
    const inner = (i: number, k: number): RGB => {
      const c = hall ? (k === 0 || k === K - 2 ? shade(cWall, 0.62) : shade(k === 1 || k === K - 3 ? cWall : cRoof, 0.45)) : shade(cRock, 0.42);
      return (i + k) % 2 === 0 ? c : shade(c, 0.82);
    };
    const cFace = hall ? shade(cWall, 0.85) : shade(cRock, 0.72);
    const rings = new Map<number, { inner: V3[]; outer: V3[] }>();
    /** Talsperre: Wie weit der Abschnitt im Stollen liegt (Abschnitte bis zum nächsten Portal, höchstens 24). */
    const depth = (i: number): number => {
      let k = 0;
      for (let a = i, b = i; k < 24 && (t.edge[a] & EDGE_TUNNEL) !== 0 && (t.edge[b] & EDGE_TUNNEL) !== 0; a = t.prev[a], b = t.next[b]) k++;
      return k;
    };
    const ring = (i: number): { inner: V3[]; outer: V3[] } => {
      let r = rings.get(i);
      if (r) return r;
      const W = t.wh[i] + WALL_T + 0.25;
      // Talsperre: Nahe den Portalen ist die Betonschale dick (3 m Wand, gut 2 m Decke). Dort geht das Gelände vom
      // Portal (unter der Fahrbahn) auf den Berg über der Röhre über; was davon durch die Röhre liefe, lässt
      // buildTerrain weg – die Ränder dieser Lücken liegen in der Schale. Tiefer drinnen liegt der Berg über ihr.
      const thick = id === 'talsperre' ? 1 - smooth((depth(i) - 16) / 8) : 0;
      const Ri = R + (3 - R) * thick;
      const pin: V3[] = [];
      const pout: V3[] = [];
      for (let k = 0; k < K; k++) {
        pin.push(this.P(i, 0, IN[k][0] * W, IN[k][1]));
        // Fels: jeder Punkt des Mantels sitzt etwas anders – entlang der Röhre zusammenhängend.
        const n = hall ? 0.5 : noise(t.px[i] * 0.16 + k * 7.3, t.pz[i] * 0.16 - k * 3.1);
        const bulge = 1 + 0.5 * (n - 0.5);
        const side = OUT[k][0] < 0 ? -1 : OUT[k][0] > 0 ? 1 : 0;
        const lift = k === 0 || k === K - 1 ? 0 : thick * 1.0 * (1 - Math.abs(OUT[k][0]) * 0.3);
        pout.push(this.P(i, 0, OUT[k][0] * W + side * OUT[k][1] * Ri * bulge, (k === 0 || k === K - 1 ? OUT[k][2] : OUT[k][2] * (0.9 + 0.2 * n)) + lift));
      }
      r = { inner: pin, outer: pout };
      rings.set(i, r);
      return r;
    };
    let lamp = 0;
    for (let i = 0; i < t.total; i++) {
      if ((t.edge[i] & EDGE_TUNNEL) === 0) continue;
      const a = ring(i);
      const j = t.next[i];
      const first = (t.edge[t.prev[i]] & EDGE_TUNNEL) === 0;
      const last = (t.edge[j] & EDGE_TUNNEL) === 0;
      // Stirnflächen am Ein- und Ausgang
      for (let k = 0; k < K - 1; k++) {
        if (first) solid.quad(a.inner[k], a.inner[k + 1], a.outer[k + 1], a.outer[k], cFace);
        if (last) solid.quad(a.inner[k + 1], a.inner[k], a.outer[k], a.outer[k + 1], cFace);
      }
      if (last) continue;
      const b = ring(j);
      for (let k = 0; k < K - 1; k++) {
        solid.quad(a.outer[k], a.outer[k + 1], b.outer[k + 1], b.outer[k], outer(i, k));
        solid.quad(a.inner[k + 1], a.inner[k], b.inner[k], b.inner[k + 1], inner(i, k));
      }
      if (i % 7 !== 3) continue;
      lamp++;
      if (hall) {
        // Leuchtband unter dem First
        const p = this.P(i, 0, 0, 1.04 * H - 0.35);
        glow.box(p[0], p[1], p[2], 2.6, 0.22, 0.9, cGlow, Math.atan2(t.tx[i], t.tz[i]));
      } else {
        // Kristalle: abwechselnd links und rechts an der Wand
        const sgn = lamp % 2 === 0 ? -1 : 1;
        const W = t.wh[i] + WALL_T;
        for (let c = 0; c < 3; c++) {
          const p = this.P(i, 0.2 * c, sgn * (W - 0.25 * c), 1.3 + 0.9 * c + (lamp % 3) * 0.5);
          const geo = new THREE.OctahedronGeometry(0.34 + 0.16 * ((lamp + c) % 3), 0);
          this.euler.set(0.5 * c, lamp, 0.4 * sgn);
          this.q.setFromEuler(this.euler);
          this.m4.compose(this.v.set(p[0], p[1], p[2]), this.q, this.s.set(0.7, 1.6, 0.7));
          glow.add(geo, c === 1 ? shade(cGlow, 1.25) : cGlow, this.m4);
          geo.dispose();
        }
      }
    }
  }

  private buildPads(): void {
    const t = this.track;
    if (t.pads.length === 0) return;
    const b = new MeshBuilder();
    const white: RGB = [1, 1, 1];
    for (const pad of t.pads) {
      let i = pad.seg;
      for (let k = 0; k < pad.length; k++, i = t.next[i]) {
        b.quadUv(
          this.P(i, 0, pad.lat - pad.halfWidth, 0.05),
          this.P(i, 0, pad.lat + pad.halfWidth, 0.05),
          this.P(i, 1, pad.lat + pad.halfWidth, 0.05),
          this.P(i, 1, pad.lat - pad.halfWidth, 0.05),
          white,
          0,
          k / 2,
          1,
          (k + 1) / 2,
        );
      }
    }
    const mat = fogShader(PAD_FRAG, {
      time: { value: 0 },
      c0: { value: new THREE.Color(0x10b8c8) },
      c1: { value: new THREE.Color(0xfff06a) },
    });
    mat.polygonOffset = true;
    mat.polygonOffsetFactor = -3;
    mat.polygonOffsetUnits = -6;
    this.timed.push(mat);
    const mesh = new THREE.Mesh(b.build(), mat);
    this.group.add(mesh);
    this.disposables.push(mesh.geometry, mat);
  }

  /** Startbogen mit dem Namen der Strecke. */
  private buildGantry(): void {
    const t = this.track;
    const b = new MeshBuilder();
    const wh = t.wh[0] + WALL_T + 1.6;
    const rot = Math.atan2(t.tx[0], t.tz[0]);
    const cPost = rgb(this.theme.wallCap);
    const H = 7.4;
    for (const sgn of [-1, 1]) {
      const p = this.P(0, 0, sgn * wh);
      b.box(p[0], p[1] + H / 2, p[2], 0.7, H, 0.7, cPost, rot);
    }
    const c = this.P(0, 0, 0);
    b.box(c[0], c[1] + H + 0.25, c[2], wh * 2 + 0.7, 0.5, 0.9, cPost, rot);
    const frame = new THREE.Mesh(b.build(), toonMaterial({ vertexColors: true }));
    this.group.add(frame);
    this.disposables.push(frame.geometry, frame.material as THREE.Material);

    const tex = textTexture(t.def.name.toUpperCase(), { w: 1024, h: 128, bg: '#16131c', fg: '#ffd23f' });
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(wh * 2, 1.7), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
    banner.position.set(c[0], c[1] + H - 0.9, c[2]);
    // Lesbar für alle, die auf die Linie zufahren.
    banner.rotation.y = Math.atan2(-t.tx[0], -t.tz[0]);
    this.group.add(banner);
    this.disposables.push(banner.geometry, banner.material as THREE.Material, tex);
  }

  // --- Gelände ---------------------------------------------------------------

  private insideLoop(x: number, z: number): boolean {
    const t = this.track;
    let inside = false;
    const stepN = 3;
    for (let i = 0, j = t.n - stepN; i < t.n; j = i, i += stepN) {
      const zi = t.pz[i];
      const zj = t.pz[j];
      if (zi > z !== zj > z && x < ((t.px[j] - t.px[i]) * (z - zi)) / (zj - zi) + t.px[i]) inside = !inside;
    }
    return inside;
  }

  /** Liegt unter diesem Abschnitt ein Glutgraben? (Steg mit Bande, auf dem – oder dicht bei dem – Platten wegbrechen können.) */
  private pitAt(i: number): boolean {
    const t = this.track;
    if (t.holes.length === 0 || (t.edge[i] & EDGE_DECK) === 0 || (t.edge[i] & (EDGE_OPEN_L | EDGE_OPEN_R)) !== 0) return false;
    for (const h of t.holes) if (t.branchOf[h.first] === t.branchOf[i] && i >= h.first - 14 && i < h.first + h.count + 14) return true;
    return false;
  }

  /** Vulkaninsel: der Kreis, auf dem die breite, brüchige Fahrbahn am Kraterrand liegt. */
  private findCrater(): Crater | null {
    const t = this.track;
    let first = -1;
    let last = -1;
    for (let i = 0; i < t.n; i++) {
      if ((t.edge[i] & EDGE_BROKEN) === 0 || t.wh[i] < 9.5) continue;
      if (first < 0) first = i;
      last = i;
    }
    if (first < 0 || last - first < 40) return null;
    const mid = (first + last) >> 1;
    // Kreis durch Anfang, Mitte und Ende
    const ax = t.px[first];
    const az = t.pz[first];
    const bx = t.px[mid];
    const bz = t.pz[mid];
    const cx = t.px[last];
    const cz = t.pz[last];
    const d = 2 * (ax * (bz - cz) + bx * (cz - az) + cx * (az - bz));
    if (Math.abs(d) < 1e-6) return null;
    const x = ((ax * ax + az * az) * (bz - cz) + (bx * bx + bz * bz) * (cz - az) + (cx * cx + cz * cz) * (az - bz)) / d;
    const z = ((ax * ax + az * az) * (cx - bx) + (bx * bx + bz * bz) * (ax - cx) + (cx * cx + cz * cz) * (bx - ax)) / d;
    // Die Fahrbahn folgt dem Kreis nur ungefähr: innen zählt ihr kleinster Abstand.
    let road = Infinity;
    for (let i = first; i <= last; i++) road = Math.min(road, Math.hypot(t.px[i] - x, t.pz[i] - z));
    const wh = t.wh[mid];
    return { x, z, road, y: t.py[mid], wh, floor: road - wh - 15, floorY: t.py[mid] - 9.5 };
  }

  /** Höhe des Geländes an einer beliebigen Stelle. */
  /** Kantenlänge des Geländerasters in Metern. */
  get terrainCell(): number {
    return this.detail === 0 ? 11 : 7.5;
  }

  /**
   * Wie tief das Gelände unter einer geneigten Fahrbahn liegen muss, damit die geraden Dreiecke des Rasters nicht
   * durch die gewölbte Fahrbahn einer Steilkurve stechen; inside = Meter innerhalb der Fahrbahnkante.
   * An der Kante 0 (dort schließt das Gelände an), ab 2,5 m innen voll.
   */
  roadSink(bank: number, inside: number): number {
    if (bank === 0 || inside <= 0) return 0;
    return Math.abs(bank) * this.terrainCell * 0.55 * smooth(inside / 2.5);
  }

  heightAt(x: number, z: number): number {
    const t = this.track;
    const th = this.theme;
    // Stadt: ebener Boden (in der Neonhochbahn weit unter der Bahn, die ganz auf Stützen steht).
    if (th.rough === 0 && th.liquidY === null && (t.def.theme === 'nacht' || t.def.theme === 'neon')) return th.farY;
    // Über den Wolken gibt es kein Gelände: alles steht auf Pfeilern, die im Wolkenmeer verschwinden.
    if (t.def.theme === 'wolken') return th.farY;

    // Nächstes Stück Fahrbahn, das auf dem Boden liegt
    let best = -1;
    let bestD = Infinity;
    // Gebirgslandschaft: Neben jeder Fahrbahn (nicht nur der nächsten) bleibt das Gelände anderthalb Rasterfelder weit
    // flach (ein Bankett). Steigt der Hang gleich daneben steil an oder liegt eine zweite Fahrbahn darüber, spannte sonst
    // ein Dreieck von einer hohen Ecke über den Rand der Fahrbahn. (Kein Dreieck reicht weiter als eine Felddiagonale.)
    for (const i of this.nonDeck) {
      const dx = x - t.px[i];
      const dz = z - t.pz[i];
      const d = dx * dx + dz * dz;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    const d = Math.sqrt(bestD);
    const lat = best < 0 ? 0 : (x - t.px[best]) * rightX(t, best) + (z - t.pz[best]) * rightZ(t, best);
    const whb = best < 0 ? 0 : t.wh[best];
    // In Tunneln und Höhlen liegt das Gelände tiefer: an Steigungen schaute es sonst am Rand heraus.
    const roadY = best < 0 ? th.farY : t.base[best] + Math.max(-whb, Math.min(whb, lat)) * t.bank[best] - (t.edge[best] & EDGE_TUNNEL ? 1.6 : 0.3);

    // Grundform abseits der Strecke
    let base: number;
    if (this.land) {
      base = this.land(x, z);
    } else if (this.rampe) {
      // Startrampe: ebener Platz, Dünen und Strand, der Hügel der Landung (life/rampeLand.ts)
      base = this.rampe.base(x, z);
    } else if (th.liquidY === null) {
      base = th.farY;
    } else {
      // Insel: Höhen der Strecke weich in die Fläche verteilt, außen fällt sie ins Meer bzw. in die Lava.
      let sum = 0;
      let wsum = 0;
      for (const i of this.idwSegs) {
        const dx = x - t.px[i];
        const dz = z - t.pz[i];
        const w = 1 / (dx * dx + dz * dz + 60) ** 1.5;
        sum += w * t.py[i];
        wsum += w;
      }
      const idw = wsum > 0 ? sum / wsum : th.farY;
      if (this.insideLoop(x, z)) {
        base = idw - 0.6;
        // Vulkan: hoch gelegenes Inneres sackt zum Krater ab.
        if (t.def.theme === 'glut' && idw > 7) base -= Math.min(idw - th.liquidY! + 3, Math.max(0, d - 16) * 0.9);
      } else {
        base = idw + (th.farY - idw) * smooth((d - 22) / 46);
      }
      // Wo die Fahrbahn frei steht und keine Bande hat (Steg, Grat, Sprung), fällt das
      // Gelände daneben ab – man sieht, dass es dort hinuntergeht.
      let drop = base;
      let dropK = 0;
      for (let i = 0; i < t.total; i += 2) {
        if ((t.edge[i] & EDGE_DECK) === 0 || (t.edge[i] & (EDGE_OPEN_L | EDGE_OPEN_R)) === 0) continue;
        const dd = Math.hypot(x - t.px[i], z - t.pz[i]);
        if (dd > 36) continue;
        // Ein Fluss liegt in einem flachen Bett mit nahen Ufern – keine Schlucht.
        const river = (t.edge[i] & EDGE_RIVER) !== 0;
        const kk = river ? 1 - smooth((dd - t.wh[i] - 7) / 9) : 1 - smooth((dd - 11) / 25);
        if (kk > dropK) {
          dropK = kk;
          drop = river ? t.py[i] - RIVER_D : Math.max(th.farY, t.py[i] - 10);
        }
      }
      if (dropK > 0 && drop < base) base += (drop - base) * dropK;
    }
    const k = smooth((d - whb - 1.2) / 24);
    const bumps = (noise(x * 0.045, z * 0.045) - 0.5) * 2 * th.rough + (noise(x * 0.13 + 9, z * 0.13) - 0.5) * th.rough * 0.5;
    let h = roadY + (base + bumps - roadY) * k;
    // Unter einer geneigten Fahrbahn (Steilkurve) tiefer: Die Fahrbahn ist dort gewölbt, die Dreiecke des groben
    // Geländerasters spannen gerade darüber und stachen in engen Kurven durch die Fahrbahn.
    if (best >= 0 && d < whb) h -= this.roadSink(t.bank[best], whb - d);
    // Startrampe: In den Einschnitten (Flammengraben, Kriechweg, Startsockel) liegt kein Gelände – dort zählt die Sohle;
    // rings um sie liegt das Betonvorfeld eben auf Höhe des Platzes (es deckt den Rand des Rasters ab).
    if (this.rampe) {
      const cut = this.rampe.cut(x, z);
      if (cut === cut) return cut - 0.5;
      const nd = this.rampe.near(x, z);
      // (Nur absenken: Wo eine Fahrbahn neben dem Vorfeld tiefer liegt – die Rampen hinab –, folgt das Gelände ihr.)
      if (nd < APRON + 12) h = Math.min(h, PLATZ.y - 0.36 + (h - (PLATZ.y - 0.36)) * smooth((nd - APRON) / 12));
    }
    // Gebirgslandschaft: Steigt der Hang gleich neben der Fahrbahn steil an, spannten die Dreiecke des Rasters von
    // einer Ecke im Hang zu einer auf der Fahrbahn quer über deren Rand. Deshalb bleibt das Gelände anderthalb
    // Rasterfelder neben der Bande noch flach (ein Bankett), erst dahinter steigt der Hang.
    // Weiter draußen (bis zweieinhalb Rasterfelder) steigt er höchstens mäßig an – sonst spannte ein Dreieck von einer
    // hohen Ecke in der Felswand über die geneigte Fahrbahn einer Kehre hinweg.

    const cr = this.crater;
    if (cr) {
      // Vulkaninsel: rings um den Krater steigt das Gelände zum Rand an, innen fällt es zum Lavasee ab.
      const dc = Math.hypot(x - cr.x, z - cr.z);
      const inner = cr.road - cr.wh - 1;
      if (dc >= inner) h = Math.max(h, cr.y - 1 - (dc - inner) * 0.5);
      else h = Math.min(Math.max(h, cr.y - 1), cr.y - 2 - (cr.y - 2 - cr.floorY) * (1 - smooth((dc - cr.floor) / (inner - cr.floor))));
    }
    // Unter Brücken und Stegen bleibt das Gelände unter der Fahrbahn – auch wenn
    // gleich daneben eine höhere Fahrbahn am Boden verläuft. Unter Stegen, deren Platten
    // wegbrechen können, liegt ein tiefer Graben: dort glüht die Lava.
    // Sturmhafen: die Lücke hinter der Schanze ist eine Ladeluke – das Gelände darunter liegt tief (über dem Meeresspiegel).
    // Gipfelbahn: unter der Skisprungschanze liegt die Klamm.
    // Flipperhalle: Senkloch und Kickerloch sind Löcher im Spielfeld.
    // Zirkuskuppel: unter den Sprungtüchern liegt der Orchestergraben (die Kapelle darin zeichnet life/zirkus.ts).
    // Orgelwerk: Orchestergraben und Windschacht sind tief.
    // Donnerschanze: Unter den Sprüngen klaffen Gletscherspalten.
    const gapPit = t.def.theme === 'hafen' ? 3.4 : t.def.theme === 'gipfel' ? 16 : t.def.theme === 'flipper' ? 9 : t.def.theme === 'zirkus' ? 3.2 : t.def.theme === 'orgel' ? 9 : t.def.theme === 'schanze' ? 14 : 0;
    for (const i of this.deckSegs) {
      const cap = t.py[i] - (this.pitAt(i) ? PIT_D : (t.edge[i] & EDGE_RIVER) !== 0 ? RIVER_D : gapPit > 0 && (t.edge[i] & EDGE_GAP) !== 0 ? gapPit : DECK_D + 0.8);
      if (h <= cap) continue;
      const dd = Math.hypot(x - t.px[i], z - t.pz[i]) - t.wh[i] - 2.5;
      if (dd < 5) h = cap + (h - cap) * smooth(dd / 5);
    }
    // Kristallmine: Schächte sind Löcher im Gelände – innen liegt die Sohle, ringsum das Gelände eben (unter dem Schachtkranz
    // der Kulisse). Die Dreiecke über dem Loch zeichnet buildTerrain nicht: Ein Trichter im groben Raster reichte sonst
    // in die Stollen, die unten aus dem Schacht führen.
    if (t.def.theme === 'kristall') {
      for (const sch of this.schaechte) {
        const r = Math.hypot(x - sch.x, z - sch.z);
        if (r >= sch.r + sch.funnel + 24) continue;
        if (r >= sch.r) h += (Math.min(h, th.farY + 0.4) - h) * (1 - smooth((r - sch.r - sch.funnel) / 24));
        else h = sch.floor;
      }
    }
    // Fluss: Wo das Land neben dem Flussbett tiefer liegt als der Wasserspiegel (am Hang zum Tiefland hin), bekommt
    // der Fluss einen Uferdamm – sonst stünde das Wasser als Kante frei über dem Land. Der Damm liegt seitlich
    // neben dem Fluss (nicht vor der Kante des Wasserfalls): gezählt wird nur, was quer zu einem Flussabschnitt liegt.
    if (t.rivers.length > 0) {
      let side = Infinity;
      let top = 0;
      for (const i of this.deckSegs) {
        if ((t.edge[i] & EDGE_RIVER) === 0) continue;
        const dx = x - t.px[i];
        const dz = z - t.pz[i];
        if (Math.abs(dx * t.tx[i] + dz * t.tz[i]) > 1.6) continue;
        const dd = Math.abs(dx * rightX(t, i) + dz * rightZ(t, i)) - t.wh[i];
        if (dd < side) {
          side = dd;
          top = t.py[i] + 0.35;
        }
      }
      if (side < 34) {
        // Bett bis 4 m neben der Kante, dann die Böschung hinauf, Dammkrone bis 21 m (so weit reicht das Wasser nicht), dahinter fällt er ab.
        const bed = top - 0.35 - RIVER_D;
        const want = side < 21 ? bed + (top - bed) * smooth((side - 4) / 4.5) : h + (top - h) * (1 - smooth((side - 21) / 13));
        if (want > h) h = want;
      }
    }
    if (this.land) {
      // Gebirgslandschaft: Neben Stegen (Schwebeband, Krone, Wehr) steigt das Gelände ebenso nur mäßig an.
      const zone = 2.5 * this.terrainCell;
      for (const i of this.deckSegs) {
        if ((t.edge[i] & EDGE_GAP) !== 0) continue;
        const dd = Math.hypot(x - t.px[i], z - t.pz[i]) - t.wh[i] - 1;
        if (dd < zone) h = Math.min(h, t.py[i] - DECK_D - 0.8 + Math.max(0, dd) * 0.8);
      }
      // Über einem Tunnel liegt der Berg (gut hinter dem Portal); Rinnen und Kammern liegen tiefer.
      // (Es zählt der nächste Tunnelabschnitt: Liegt der nahe am Portal, gilt nichts – vor dem Portal ist Zufahrt.)
      let ti = -1;
      let tBest = Infinity;
      for (let k = 0; k < this.tunnelSegs.length; k++) {
        const i = this.tunnelSegs[k];
        const dd = (x - t.px[i]) ** 2 + (z - t.pz[i]) ** 2;
        if (dd < tBest) {
          tBest = dd;
          ti = i;
        }
      }
      if (ti >= 0) {
        const dd = Math.sqrt(tBest) - t.wh[ti] - 3;
        let inner = 0;
        for (let a = ti, b = ti; inner < 8 && (t.edge[a] & EDGE_TUNNEL) !== 0 && (t.edge[b] & EDGE_TUNNEL) !== 0; a = t.prev[a], b = t.next[b]) inner++;
        if (dd <= 6 && inner >= 8) {
          const cover = t.py[ti] + TUNNEL_H + 2.6 - Math.max(0, dd) * 0.6;
          if (h < cover) h = cover;
        } else if (inner < 8) {
          // Am Portal (die ersten Meter der Röhre) bleibt das Gelände unter der Fahrbahn, gut ein Rasterfeld über die
          // Außenwand hinaus – sonst spannte der Hang ein Dreieck durch die Röhre. (Die Röhre steht dort frei als
          // Betonbau vor dem Hang, die Fassade aus mechanics/dam.ts deckt die Stirn.)
          const out = Math.sqrt(tBest) - t.wh[ti] - WALL_T - 1.2;
          const floor = t.base[ti] - 1.6;
          const cell = this.terrainCell;
          if (h > floor && out < 1.8 * cell) h = floor + (h - floor) * smooth((out - cell) / (0.8 * cell));
        }
      }
      if (this.landCut) h = Math.min(h, this.landCut(x, z));
      // Zuletzt: Neben jeder Fahrbahn und jedem Steg (nicht nur dem nächsten; nur nicht neben dem Stück derselben
      // Fahrbahn gleich vor und hinter dem nächsten – das liegt am Hang ohnehin tiefer oder höher) bleibt das Gelände
      // anderthalb Rasterfelder weit flach bzw. unter dem Steg. Steigt der Hang daneben steil an oder liegt eine
      // zweite Fahrbahn darüber, spannte sonst ein Dreieck von einer hohen Ecke über ihren Rand – kein Dreieck reicht
      // weiter als eine Felddiagonale.
      const shelf = 1.5 * this.terrainCell;
      const kanal = t.def.theme === 'daecher';
      for (let i = 0; i < t.total; i++) {
        if ((t.edge[i] & (EDGE_GAP | EDGE_TUNNEL)) !== 0) continue;
        // (Dächerjagd: im Kanal stehen senkrechte Kaimauern – siehe oben.)
        if (kanal && t.deep[i]) continue;
        const dx = x - t.px[i];
        const dz = z - t.pz[i];
        const w = t.wh[i];
        const dd = dx * dx + dz * dz;
        if (dd > (w + shelf) ** 2) continue;
        if (best >= 0 && t.branchOf[i] === t.branchOf[best]) {
          const k = Math.abs(segDelta(t, best, i));
          if (k > 3 && k < 30) continue;
        }
        const r = Math.sqrt(dd) - w;
        const l = dx * rightX(t, i) + dz * rightZ(t, i);
        const deckI = (t.edge[i] & EDGE_DECK) !== 0;
        const y = t.base[i] + Math.max(-w, Math.min(w, l)) * t.bank[i] - (deckI ? DECK_D + 0.8 : 0.3);
        const lim = y + Math.max(0, r - 1) * 0.12;
        if (lim < h) h = lim;
      }
    } else if (this.landCut) {
      // (Seifenwerk: ohne eigene Landform – nur Becken, die tiefer liegen als ihre Umgebung.)
      h = Math.min(h, this.landCut(x, z));
    }
    return h;
  }

  /**
   * Gebirgslandschaft mit Stollen: Das Gelände liegt über der Röhre (heightAt), an den Portalen unter der Fahrbahn.
   * Dazwischen liefe ein Rasterdreieck quer durch die Röhre. Solche Dreiecke werden fein geteilt (Teile von knapp
   * einem Meter), und was davon in die Röhre ragt, fällt weg; die Ränder der Lücke liegen in der dicken Schale
   * (buildTunnels). Dreiecke, die die Röhre nicht berühren, bleiben, wie sie sind.
   */
  private tubeCutter(b: MeshBuilder, cell: number): { near(a: V3, bb: V3, c: V3): boolean; emit(a: V3, bb: V3, c: V3, col: RGB): void } {
    const t = this.track;
    const H = TUNNEL_H;
    // Abschnitte der Röhre und je vier davor und dahinter (vor dem Portal ist Zufahrt, nicht Röhre).
    const near: number[] = [];
    // (Entlang der Verkettung gezählt: Auch eine Röhre in einer Abzweigung findet so ihre Nachbarn.)
    for (const i of this.tunnelSegs) {
      let a = i;
      let b = i;
      for (let k = 0; k < 4; k++) {
        a = t.prev[a];
        b = t.next[b];
      }
      for (let j = a; ; j = t.next[j]) {
        if (!near.includes(j)) near.push(j);
        if (j === b) break;
      }
    }
    let x0 = Infinity;
    let x1 = -Infinity;
    let z0 = Infinity;
    let z1 = -Infinity;
    for (const i of this.tunnelSegs) {
      x0 = Math.min(x0, t.px[i] - t.wh[i]);
      x1 = Math.max(x1, t.px[i] + t.wh[i]);
      z0 = Math.min(z0, t.pz[i] - t.wh[i]);
      z1 = Math.max(z1, t.pz[i] + t.wh[i]);
    }
    const pad = cell * 1.5 + 2;
    /** Liegt der Punkt im Hohlraum der Röhre (zwischen den Innenwänden, über der Fahrbahn, unter dem First)? */
    const inside = (x: number, y: number, z: number): boolean => {
      if (x < x0 - 2 || x > x1 + 2 || z < z0 - 2 || z > z1 + 2) return false;
      let best = -1;
      let bd = Infinity;
      for (const i of near) {
        const d = (x - t.px[i]) ** 2 + (z - t.pz[i]) ** 2;
        if (d < bd) {
          bd = d;
          best = i;
        }
      }
      if (best < 0 || (t.edge[best] & EDGE_TUNNEL) === 0) return false;
      const W = t.wh[best] + WALL_T + 0.25;
      const lat = (x - t.px[best]) * rightX(t, best) + (z - t.pz[best]) * rightZ(t, best);
      const f = Math.abs(lat) / W;
      if (f > 1) return false;
      const dy = y - (t.py[best] + lat * t.bank[best]);
      const roof = f < 0.5 ? 1.04 * H - 0.14 * H * f : 0.97 * H - 0.26 * H * (f - 0.5);
      return dy > 0.05 && dy < roof;
    };
    const N = Math.max(2, Math.round(cell / 0.94));
    return {
      near: (a, bb, c) => {
        const xl = Math.min(a[0], bb[0], c[0]);
        const xh = Math.max(a[0], bb[0], c[0]);
        const zl = Math.min(a[2], bb[2], c[2]);
        const zh = Math.max(a[2], bb[2], c[2]);
        return xh > x0 - pad && xl < x1 + pad && zh > z0 - pad && zl < z1 + pad;
      },
      emit: (a, bb, c, col) => {
        const P = (i: number, j: number): V3 => [
          a[0] + ((bb[0] - a[0]) * i + (c[0] - a[0]) * j) / N,
          a[1] + ((bb[1] - a[1]) * i + (c[1] - a[1]) * j) / N,
          a[2] + ((bb[2] - a[2]) * i + (c[2] - a[2]) * j) / N,
        ];
        const pts: V3[][] = [];
        const ins: boolean[][] = [];
        let any = false;
        for (let i = 0; i <= N; i++) {
          pts.push([]);
          ins.push([]);
          for (let j = 0; i + j <= N; j++) {
            const p = P(i, j);
            pts[i].push(p);
            const k = inside(p[0], p[1], p[2]);
            ins[i].push(k);
            if (k) any = true;
          }
        }
        if (!any) {
          b.tri(a, bb, c, col);
          return;
        }
        for (let i = 0; i < N; i++) {
          for (let j = 0; i + j < N; j++) {
            if (!ins[i][j] && !ins[i + 1][j] && !ins[i][j + 1]) b.tri(pts[i][j], pts[i + 1][j], pts[i][j + 1], col);
            if (i + j + 2 <= N && !ins[i + 1][j] && !ins[i + 1][j + 1] && !ins[i][j + 1]) b.tri(pts[i + 1][j], pts[i + 1][j + 1], pts[i][j + 1], col);
          }
        }
      },
    };
  }

  private buildTerrain(minX: number, maxX: number, minZ: number, maxZ: number): void {
    const th = this.theme;
    const t = this.track;
    const flat = t.def.theme === 'nacht' || t.def.theme === 'wolken' || t.def.theme === 'neon';
    const margin = flat ? 0 : 150;
    const cell = this.terrainCell;
    const x0 = minX - margin;
    const z0 = minZ - margin;
    const nx = Math.max(1, Math.ceil((maxX - minX + 2 * margin) / cell));
    const nz = Math.max(1, Math.ceil((maxZ - minZ + 2 * margin) / cell));

    // Baumkronenpfad: Der Waldteich liegt tiefer als der Waldboden – die große Grundfläche liegt deshalb unter seinem
    // Grund (sonst deckte sie ihn zu), und das Gelände fällt am Rand des Rasters sanft zu ihr ab (im Dunst).
    // (Seifenwerk ebenso: Wanne, Strudelbecken und Laugenbecken liegen unter dem Werksboden.)
    // Zirkuskuppel: ebenso unter dem Orchestergraben.
    const rim = t.def.theme === 'baum' ? th.farY - 9 : t.def.theme === 'seife' ? th.farY - 11 : t.def.theme === 'zirkus' ? th.farY - 4 : th.farY;
    if (!flat) {
      const h = new Float32Array((nx + 1) * (nz + 1));
      for (let iz = 0; iz <= nz; iz++) {
        for (let ix = 0; ix <= nx; ix++) {
          // Zum Rand hin läuft das Gelände flach aus, damit es an die große Grundfläche anschließt.
          const edge = Math.min(ix, nx - ix, iz, nz - iz) / 5;
          const y = this.heightAt(x0 + ix * cell, z0 + iz * cell);
          h[iz * (nx + 1) + ix] = rim + (y - rim) * smooth(edge);
        }
      }
      this.grid = { x0, z0, nx, nz, cell, h };
      const b = new MeshBuilder();
      const g = th.ground.map((c) => rgb(c));
      const rnd = seeded(77 + t.index);
      const P = (ix: number, iz: number): V3 => [x0 + ix * cell, h[iz * (nx + 1) + ix], z0 + iz * cell];
      const liquid = th.liquidY ?? -Infinity;
      const snowLine = th.snowLine ?? 12;
      const tube = this.land && this.tunnelSegs.length > 0 ? this.tubeCutter(b, cell) : null;
      // Dächerjagd: In der Stadt (nah an den Gassen) ist der Boden Pflaster und gestampfte Erde, draußen vor der Stadt
      // Wiesen und Weinberge – je Ecke des Rasters der Abstand zur nächsten Fahrbahn (grob, jeder vierte Abschnitt).
      const stadt = t.def.theme === 'daecher' ? new Float32Array((nx + 1) * (nz + 1)) : null;
      if (stadt) {
        for (let iz = 0; iz <= nz; iz++) {
          for (let ix = 0; ix <= nx; ix++) {
            const x = x0 + ix * cell;
            const z = z0 + iz * cell;
            let best = Infinity;
            for (let k = 0; k < t.total; k += 4) {
              const dd = (x - t.px[k]) ** 2 + (z - t.pz[k]) ** 2;
              if (dd < best) best = dd;
            }
            stadt[iz * (nx + 1) + ix] = Math.sqrt(best);
          }
        }
      }
      const wiese = (p: V3): number => {
        if (!stadt) return 0;
        const ix = Math.max(0, Math.min(nx, Math.round((p[0] - x0) / cell)));
        const iz = Math.max(0, Math.min(nz, Math.round((p[2] - z0) / cell)));
        return stadt[iz * (nx + 1) + ix];
      };
      // Seifenwerk: Pflaster, Kachelhöfe, Werksstraße am Zaun und Lavendel davor (mechanics/seife.ts).
      const werk = t.def.theme === 'seife' ? seifeBoden(g, x0, z0, cell) : null;
      const hole = (p: V3): boolean => this.schaechte.some((sch) => Math.hypot(p[0] - sch.x, p[2] - sch.z) < sch.r + 0.5);
      // (Startrampe: Ecken in einem Einschnitt – dort liegt kein Gelände.)
      const ramp = this.rampe;
      const cutMask = new Uint8Array((nx + 1) * (nz + 1));
      if (ramp) for (let iz = 0; iz <= nz; iz++) for (let ix = 0; ix <= nx; ix++) cutMask[iz * (nx + 1) + ix] = ramp.near(x0 + ix * cell, z0 + iz * cell) <= 0.3 ? 1 : 0;
      const inCut = (p: V3): boolean => cutMask[Math.round((p[2] - z0) / cell) * (nx + 1) + Math.round((p[0] - x0) / cell)] === 1;
      const tri = (a: V3, bb: V3, c: V3): void => {
        // (Kristallmine: das Loch über einem Schacht)
        if (this.schaechte.length > 0 && (hole(a) || hole(bb) || hole(c))) return;
        if (ramp && (inCut(a) || inCut(bb) || inCut(c))) return;
        const top = Math.max(a[1], bb[1], c[1]);
        // Was tief unter Wasser liegt, sieht man nicht – außer in einer Unterwasserwelt: dort ist es der Meeresboden.
        // (Durchsichtiges Wasser: bis hinab zum dunklen Grund, so sieht man die Küste unter dem Spiegel abfallen.)
        if (!th.under && top < liquid - (th.clear !== undefined && th.clear < 1 ? SEA_FLOOR : 2.5)) return;
        const ux = bb[0] - a[0];
        const uy = bb[1] - a[1];
        const uz = bb[2] - a[2];
        const vx = c[0] - a[0];
        const vy = c[1] - a[1];
        const vz = c[2] - a[2];
        const nxn = uy * vz - uz * vy;
        const nyn = uz * vx - ux * vz;
        const nzn = ux * vy - uy * vx;
        const up = nyn / Math.hypot(nxn, nyn, nzn);
        const mid = (a[1] + bb[1] + c[1]) / 3;
        let col: RGB;
        // Stausee: der Grund unter dem Spiegel ist schlammig, je tiefer, desto dunkler.
        if (this.lake && mid < t.sea - 0.4 && this.lake((a[0] + bb[0] + c[0]) / 3, (a[2] + bb[2] + c[2]) / 3)) col = mixRgb(rgb(0x7d7a5c), rgb(0x46564a), smooth((t.sea - mid) / 14));
        else if (stadt) {
          const far = smooth((Math.min(wiese(a), wiese(bb), wiese(c)) - 42) / 26);
          col = up < 0.8 ? mixRgb(g[2], shade(g[3], 0.85), far) : mixRgb(g[1], mixRgb(g[3], g[0], noise(a[0] * 0.02, a[2] * 0.02) * 0.25), far);
        } else if (werk) col = werk((a[0] + bb[0] + c[0]) / 3, (a[2] + bb[2] + c[2]) / 3, mid, up);
        else if (up < 0.8) col = g[2];
        else if (th.liquidY !== null && mid < liquid + 1.6) col = g[0];
        else if (mid > snowLine) col = mixRgb(g[1], g[3], smooth((mid - snowLine) / 6));
        else col = th.liquidY !== null ? g[1] : mixRgb(g[0], g[1], noise(a[0] * 0.03, a[2] * 0.03));
        const cc = shade(col, 0.94 + rnd() * 0.12);
        if (tube && tube.near(a, bb, c)) tube.emit(a, bb, c, cc);
        else b.tri(a, bb, c, cc);
      };
      for (let iz = 0; iz < nz; iz++) {
        for (let ix = 0; ix < nx; ix++) {
          const a = P(ix, iz);
          const bq = P(ix + 1, iz);
          const c = P(ix + 1, iz + 1);
          const d = P(ix, iz + 1);
          // Diagonale abwechselnd legen, damit kein Streifenmuster entsteht.
          if ((ix + iz) % 2 === 0) {
            tri(a, d, c);
            tri(a, c, bq);
          } else {
            tri(a, d, bq);
            tri(bq, d, c);
          }
        }
      }
      const mesh = new THREE.Mesh(b.build(), toonMaterial({ vertexColors: true }));
      this.group.add(mesh);
      this.disposables.push(mesh.geometry, mesh.material as THREE.Material);
    }

    // Große Grundfläche bis zum Horizont: Boden, Wasser oder Lava.
    // Nicht als ein einziges Riesenviereck: über Kilometer gespannte Dreiecke
    // verlieren beim Zeichnen so viel Tiefengenauigkeit, dass die Fläche bei
    // weitem Blickwinkel bildweise durch die Fahrbahn schlägt. Deshalb ein
    // Raster – rund um die Strecke fein, zum Horizont hin grob.
    const hollow = t.def.theme === 'aufab';
    const cuts = [-4500, -2200, -1200, -800, -600, -480, -400, -320, -240, -160, -80, 0, 80, 160, 240, 320, 400, 480, 600, 800, 1200, 2200, 4500];
    const plane = new THREE.BufferGeometry();
    const pv: number[] = [];
    const pu: number[] = [];
    const pi: number[] = [];
    const cn = cuts.length;
    for (let iz = 0; iz < cn; iz++) {
      for (let ix = 0; ix < cn; ix++) {
        pv.push(cuts[ix], 0, cuts[iz]);
        pu.push(cuts[ix] / 9000 + 0.5, 0.5 - cuts[iz] / 9000);
      }
    }
    for (let iz = 0; iz < cn - 1; iz++) {
      for (let ix = 0; ix < cn - 1; ix++) {
        // Kristallmine: Über den Schächten fehlt die Grundfläche (sie läge sonst als Deckel auf dem Loch im Gelände).
        if (this.schaechte.some((sch) => this.overCell(sch, cuts[ix], cuts[ix + 1], cuts[iz], cuts[iz + 1]))) continue;
        // Startrampe: ebenso über den Einschnitten (Flammengraben und Kriechweg liegen unter dem Meeresspiegel).
        if (this.rampe && this.overCut(cuts[ix], cuts[ix + 1], cuts[iz], cuts[iz + 1])) continue;
        // Auf und ab: Täler und Schacht liegen tiefer als die Grundfläche – wo das Geländeraster liegt (ohne seinen Rand, der
        // zu ihr ausläuft), fehlt sie, sonst deckte sie sie zu.
        if (hollow && this.underGrid(cuts[ix], cuts[ix + 1], cuts[iz], cuts[iz + 1])) continue;
        const a = iz * cn + ix;
        pi.push(a, a + cn, a + 1, a + 1, a + cn, a + cn + 1);
      }
    }
    plane.setAttribute('position', new THREE.Float32BufferAttribute(pv, 3));
    plane.setAttribute('uv', new THREE.Float32BufferAttribute(pu, 2));
    plane.setIndex(pi);
    plane.computeVertexNormals();
    let mat: THREE.Material;
    if (th.liquidY !== null) {
      const m = fogShader(LIQUID_FRAG, {
        time: { value: 0 },
        c0: { value: new THREE.Color(th.liquid[0]) },
        c1: { value: new THREE.Color(th.liquid[1]) },
        c2: { value: new THREE.Color(th.liquid[2]) },
        alpha: { value: 1 },
      });
      clearWater(m, th.clear);
      this.timed.push(m);
      mat = m;
    } else {
      mat = new THREE.MeshBasicMaterial({ color: th.ground[0] });
      (mat as THREE.MeshBasicMaterial).color.multiplyScalar(flat ? 1 : 0.86);
    }
    const base = new THREE.Mesh(plane, mat);
    base.position.set(this.center.x, th.liquidY ?? rim - 0.2, this.center.z);
    this.group.add(base);
    if (th.liquidY !== null) this.water = base;
    if (th.clear !== undefined && th.clear < 1) base.renderOrder = -1;
    this.disposables.push(plane, mat);
    if (th.liquidY !== null && th.clear !== undefined && th.clear < 1) {
      // Durchsichtiges Meer: darunter ein dunkler Grund (bis zum Horizont), tiefer als jede Fahrbahn und als das Gelände,
      // das unter dem Spiegel noch gezeichnet wird – sonst sähe man durch das Wasser in den Himmel.
      let low = th.liquidY - SEA_FLOOR;
      for (let i = 0; i < t.total; i++) low = Math.min(low, t.py[i] - 8);
      const floorMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(th.liquid[0]).multiplyScalar(0.55) });
      const floor = new THREE.Mesh(plane, floorMat);
      floor.position.set(this.center.x, low, this.center.z);
      this.group.add(floor);
      this.disposables.push(floorMat);
    }
    if (th.under && th.liquidY !== null) {
      // Dieselbe Fläche von unten: helle, wandernde Lichtflecken auf der Wasseroberfläche.
      const below = fogShader(LIQUID_FRAG, {
        time: { value: 0 },
        c0: { value: new THREE.Color(th.under.surface[0]) },
        c1: { value: new THREE.Color(th.under.surface[1]) },
        c2: { value: new THREE.Color(th.under.surface[2]) },
        alpha: { value: 1 },
      });
      below.side = THREE.BackSide;
      this.timed.push(below);
      const under = new THREE.Mesh(plane, below);
      under.position.set(this.center.x, th.liquidY - 0.04, this.center.z);
      this.group.add(under);
      this.disposables.push(below);
    }
  }

  /**
   * Wasser einer Kulisse (Talsperre: Stausee und Fluss) mit dem Wasserbild der Welt: drei flache Farbstufen, die langsam
   * wandern – derselbe Shader wie das Meer bis zum Horizont, kein neuer. back = von unten gesehen (Unterwasserwelt).
   */
  liquid(colors: [number, number, number], back = false): THREE.Material {
    const m = fogShader(LIQUID_FRAG, {
      time: { value: 0 },
      c0: { value: new THREE.Color(colors[0]) },
      c1: { value: new THREE.Color(colors[1]) },
      c2: { value: new THREE.Color(colors[2]) },
      alpha: { value: 1 },
    });
    if (back) m.side = THREE.BackSide;
    else clearWater(m, this.theme.clear);
    this.timed.push(m);
    this.disposables.push(m);
    return m;
  }

  /** Berührt der Schacht (samt Trichter) das Feld der Grundfläche [x0, x1] × [z0, z1] (um die Mitte der Strecke)? */
  /** Startrampe: Berührt das Feld (relativ zur Mitte) einen Einschnitt? (grob über die Ecken und die Mitte, im Raster von 8 m) */
  private overCut(x0: number, x1: number, z0: number, z1: number): boolean {
    const r = this.rampe!;
    for (let x = x0; x <= x1; x += Math.max(4, (x1 - x0) / 20)) {
      for (let z = z0; z <= z1; z += Math.max(4, (z1 - z0) / 20)) if (r.near(this.center.x + x, this.center.z + z) < 2) return true;
    }
    return false;
  }

  /** Liegt die Zelle (relativ zur Mitte) ganz über dem Geländeraster, ohne dessen Rand (fünf Felder, die zur Grundfläche auslaufen)? */
  private underGrid(x0: number, x1: number, z0: number, z1: number): boolean {
    const g = this.grid;
    if (!g) return false;
    const pad = 6 * g.cell;
    return (
      this.center.x + x0 >= g.x0 + pad &&
      this.center.x + x1 <= g.x0 + g.nx * g.cell - pad &&
      this.center.z + z0 >= g.z0 + pad &&
      this.center.z + z1 <= g.z0 + g.nz * g.cell - pad
    );
  }

  private overCell(sch: Schacht, x0: number, x1: number, z0: number, z1: number): boolean {
    const cx = Math.max(this.center.x + x0, Math.min(this.center.x + x1, sch.x));
    const cz = Math.max(this.center.z + z0, Math.min(this.center.z + z1, sch.z));
    return Math.hypot(cx - sch.x, cz - sch.z) < sch.r + 1;
  }

  // --- Himmel ----------------------------------------------------------------

  private buildSky(): void {
    const th = this.theme;
    const R = 2600;
    const geo = new THREE.SphereGeometry(R, 24, 14);
    const pos = geo.getAttribute('position');
    const col = new Float32Array(pos.count * 3);
    const top = rgb(th.sky[0]);
    const mid = rgb(th.sky[1]);
    const low = rgb(th.sky[2]);
    for (let i = 0; i < pos.count; i++) {
      const h = pos.getY(i) / R;
      const c = h > 0.12 ? mixRgb(mid, top, smooth((h - 0.12) / 0.55)) : mixRgb(low, mid, smooth((h + 0.04) / 0.16));
      col.set(c, i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const skyMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false });
    const sky = new THREE.Mesh(geo, skyMat);
    sky.renderOrder = -10;
    this.skyGroup.add(sky);
    this.disposables.push(geo, skyMat);

    // Sonne oder Mond, mit gezeichnetem Strahlenkranz
    const dir = new THREE.Vector3(th.sunDir[0], th.sunDir[1], th.sunDir[2]).normalize();
    const discMat = new THREE.MeshBasicMaterial({ color: th.disc, fog: false, depthWrite: false });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(th.discSize * 3.2, 28), discMat);
    disc.position.copy(dir).multiplyScalar(R * 0.92);
    disc.lookAt(0, 0, 0);
    disc.renderOrder = -9;
    this.skyGroup.add(disc);
    this.disposables.push(disc.geometry, discMat);
    if (!th.stars) {
      const rays = new MeshBuilder();
      const n = 14;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const r0 = th.discSize * 3.9;
        const r1 = th.discSize * (i % 2 === 0 ? 6.4 : 5.2);
        const w = 0.09;
        rays.tri([Math.cos(a - w) * r0, Math.sin(a - w) * r0, 0], [Math.cos(a + w) * r0, Math.sin(a + w) * r0, 0], [Math.cos(a) * r1, Math.sin(a) * r1, 0], [1, 1, 1]);
      }
      const rayMat = new THREE.MeshBasicMaterial({ color: th.disc, fog: false, depthWrite: false, side: THREE.DoubleSide, transparent: true, opacity: 0.7 });
      const rayMesh = new THREE.Mesh(rays.build(), rayMat);
      rayMesh.position.copy(disc.position);
      rayMesh.quaternion.copy(disc.quaternion);
      rayMesh.renderOrder = -9;
      rayMesh.name = 'rays';
      this.skyGroup.add(rayMesh);
      this.disposables.push(rayMesh.geometry, rayMat);
    } else {
      const rnd = seeded(5);
      const pts = new Float32Array(360 * 3);
      for (let i = 0; i < 360; i++) {
        const a = rnd() * Math.PI * 2;
        const h = 0.08 + rnd() * 0.9;
        const r = Math.sqrt(1 - h * h);
        pts.set([Math.cos(a) * r * R * 0.95, h * R * 0.95, Math.sin(a) * r * R * 0.95], i * 3);
      }
      const sg = new THREE.BufferGeometry();
      sg.setAttribute('position', new THREE.BufferAttribute(pts, 3));
      const sm = new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, fog: false, depthWrite: false, transparent: true, opacity: 0.85 });
      const stars = new THREE.Points(sg, sm);
      stars.renderOrder = -9;
      this.skyGroup.add(stars);
      this.disposables.push(sg, sm);
    }

    // Comic-Wolken: ein paar zusammengeschobene Kugeln mit Tuschekontur
    const rnd = seeded(31 + this.track.index);
    const count = th.noClouds ? 0 : this.detail === 0 ? 7 : 12;
    const puff = new THREE.IcosahedronGeometry(1, 1);
    const cb = new MeshBuilder();
    const cTop = rgb(th.clouds);
    const cLow = rgb(th.cloudShade);
    const m = new THREE.Matrix4();
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + rnd() * 0.4;
      const dist = 900 + rnd() * 700;
      const y = 190 + rnd() * 300;
      const size = 55 + rnd() * 60;
      const parts = 3 + Math.floor(rnd() * 3);
      for (let k = 0; k < parts; k++) {
        const s = size * (0.6 + rnd() * 0.5);
        const off = (k - (parts - 1) / 2) * size * 0.8;
        m.compose(
          new THREE.Vector3(Math.cos(a) * dist - Math.sin(a) * off, y + (rnd() - 0.5) * size * 0.25, Math.sin(a) * dist + Math.cos(a) * off),
          new THREE.Quaternion(),
          new THREE.Vector3(s, s * 0.55, s),
        );
        cb.add(puff, k % 2 === 0 ? cTop : mixRgb(cTop, cLow, 0.35), m);
      }
    }
    puff.dispose();
    if (count > 0) {
      const cg = addSmoothNormals(cb.build());
      const cloudMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
      const cloudMesh = new THREE.Mesh(cg, cloudMat);
      this.clouds.add(cloudMesh);
      if (this.detail > 0) {
        const ol = new THREE.Mesh(cg, outlineMaterial(1.1));
        (ol.material as THREE.ShaderMaterial).fog = false;
        ol.name = 'outline';
        this.clouds.add(ol);
      }
      this.disposables.push(cg, cloudMat);
    }
    this.skyGroup.add(this.clouds);
    this.group.add(this.skyGroup);
  }

  // --- Item-Kisten -----------------------------------------------------------

  private buildBoxes(): void {
    const n = this.track.boxes.length;
    if (n === 0) return;
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    g.fillStyle = '#ffd23f';
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = '#16131c';
    g.lineWidth = 12;
    g.strokeRect(6, 6, 116, 116);
    // Emblem: ein Blitz – "hier steckt etwas drin".
    g.fillStyle = '#16131c';
    g.beginPath();
    g.moveTo(74, 18);
    g.lineTo(34, 70);
    g.lineTo(58, 70);
    g.lineTo(48, 110);
    g.lineTo(94, 54);
    g.lineTo(68, 54);
    g.closePath();
    g.fill();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const geo = addSmoothNormals(new THREE.BoxGeometry(1.25, 1.25, 1.25));
    const mat = new THREE.MeshBasicMaterial({ map: tex });
    this.boxMesh = new THREE.InstancedMesh(geo, mat, n);
    this.boxMesh.frustumCulled = false;
    this.group.add(this.boxMesh);
    if (this.track.boxes.some((b) => b.rocket)) {
      // Raketenkiste: rot, darauf eine Rakete mit Flammenschweif – „hier kommt (fast) sicher eine Rakete heraus“.
      const rc = document.createElement('canvas');
      rc.width = rc.height = 128;
      const r = rc.getContext('2d')!;
      r.fillStyle = '#e8322a';
      r.fillRect(0, 0, 128, 128);
      r.strokeStyle = '#16131c';
      r.lineWidth = 12;
      r.strokeRect(6, 6, 116, 116);
      // schräg nach rechts oben fliegend
      r.translate(64, 64);
      r.rotate(-Math.PI / 4);
      // Flamme
      r.fillStyle = '#ffd23f';
      r.beginPath();
      r.moveTo(-24, -9);
      r.lineTo(-50, 0);
      r.lineTo(-24, 9);
      r.closePath();
      r.fill();
      // Rumpf mit Spitze
      r.fillStyle = '#fff4e0';
      r.beginPath();
      r.moveTo(-26, -10);
      r.lineTo(18, -10);
      r.lineTo(40, 0);
      r.lineTo(18, 10);
      r.lineTo(-26, 10);
      r.closePath();
      r.fill();
      r.lineWidth = 5;
      r.stroke();
      // Leitwerk
      r.fillStyle = '#16131c';
      r.beginPath();
      r.moveTo(-26, -10);
      r.lineTo(-34, -24);
      r.lineTo(-14, -10);
      r.moveTo(-26, 10);
      r.lineTo(-34, 24);
      r.lineTo(-14, 10);
      r.fill();
      const rtex = new THREE.CanvasTexture(rc);
      rtex.colorSpace = THREE.SRGBColorSpace;
      const rmat = new THREE.MeshBasicMaterial({ map: rtex });
      this.rocketMesh = new THREE.InstancedMesh(geo, rmat, n);
      this.rocketMesh.frustumCulled = false;
      this.rocketMesh.name = 'Raketenkisten';
      this.group.add(this.rocketMesh);
      this.disposables.push(rmat, rtex);
    }
    if (this.detail > 0) {
      this.boxOutline = new THREE.InstancedMesh(geo, outlineMaterial(0.07), n);
      this.boxOutline.frustumCulled = false;
      this.boxOutline.name = 'outline';
      this.group.add(this.boxOutline);
    }
    this.disposables.push(geo, mat, tex);
  }

  // --- Pro Bild --------------------------------------------------------------

  /** raceTime: Rennzeit in Ticks – für das Wenige, was hier mit der Strecke mitgeht (Kisten auf schwankenden Pontons). */
  update(time: number, dt: number, camera: THREE.Vector3, boxMask: number, fx: FxSink, raceTime = 0): void {
    for (const m of this.timed) m.uniforms.time.value = time;
    this.life?.update(time, dt, camera, fx, raceTime);
    // Unterwasserwelt: taucht die Kamera ab, wechseln Dunst, Licht und Hintergrund. Unter Tage (Kristallmine) ebenso – erst
    // auf die Werte der Stollen, im Grubensee (unter dem Meeresspiegel der Strecke) weiter auf die unter Wasser.
    const un = this.theme.under;
    const cv = this.theme.cave;
    // (Ohne Meer bis zum Horizont gilt der Stausee: unter dessen Spiegel und über seinem Grund – track.sea, this.lake. Unter Tage
    // – Kristallmine – zählt der Meeresspiegel der Strecke: der Grubensee.)
    const level = this.theme.liquidY ?? (this.lake || cv ? this.track.sea : null);
    if ((un && level !== null) || cv) {
      const want = un && level !== null && camera.y < level - 0.15 && (this.lake === null || this.lake(camera.x, camera.z)) ? 1 : 0;
      const wantCave = cv && camera.y < cv.y ? 1 : 0;
      const k = this.depth + (want - this.depth) * Math.min(1, dt * 9);
      const kc = this.cave + (wantCave - this.cave) * Math.min(1, dt * 3);
      if (k !== this.depth || kc !== this.cave) {
        this.depth = Math.abs(k - want) < 0.002 ? want : k;
        this.cave = Math.abs(kc - wantCave) < 0.002 ? wantCave : kc;
        const d = this.depth;
        const c = this.cave;
        const th = this.theme;
        const near = cv ? th.fogNear + (cv.fogNear - th.fogNear) * c : th.fogNear;
        const far = cv ? th.fogFar + (cv.fogFar - th.fogFar) * c : th.fogFar;
        const sunI = cv ? th.sunIntensity + (cv.sunIntensity - th.sunIntensity) * c : th.sunIntensity;
        this.hemi.intensity = cv ? th.hemiIntensity + ((cv.hemiIntensity ?? th.hemiIntensity) - th.hemiIntensity) * c : th.hemiIntensity;
        this.fog.color.copy(this.depthFrom.fog);
        this.sun.color.copy(this.depthFrom.sun);
        this.hemi.color.copy(this.depthFrom.hemiSky);
        this.hemi.groundColor.copy(this.depthFrom.hemiGround);
        this.background.copy(this.depthFrom.bg);
        if (cv && c > 0) {
          this.fog.color.lerp(this.caveTo.fog, c);
          this.sun.color.lerp(this.caveTo.sun, c);
          this.hemi.color.lerp(this.caveTo.hemiSky, c);
          this.hemi.groundColor.lerp(this.caveTo.hemiGround, c);
          this.background.lerp(this.caveTo.fog, c);
        }
        this.fog.near = near;
        this.fog.far = far;
        this.sun.intensity = sunI;
        if (un && d > 0) {
          this.fog.color.lerp(this.depthTo.fog, d);
          this.fog.near = near + (un.fogNear - near) * d;
          this.fog.far = far + (un.fogFar - far) * d;
          this.sun.color.lerp(this.depthTo.sun, d);
          this.sun.intensity = sunI + (un.sunIntensity - sunI) * d;
          this.hemi.color.lerp(this.depthTo.hemiSky, d);
          this.hemi.groundColor.lerp(this.depthTo.hemiGround, d);
          this.background.lerp(this.depthTo.fog, d);
        }
        // Von unten ist der Himmel nicht zu sehen (die Wasseroberfläche liegt davor).
        this.skyGroup.visible = d < 0.5;
      }
    }
    this.skyGroup.position.set(camera.x, 0, camera.z);
    this.clouds.rotation.y = time * 0.004;
    const rays = this.skyGroup.getObjectByName('rays');
    if (rays) rays.rotateZ(dt * 0.05);

    if (this.boxMesh) {
      const boxes = this.track.boxes;
      for (let i = 0; i < boxes.length; i++) {
        const want = (boxMask >>> i) & 1 ? 1 : 0;
        const cur = this.boxScale[i];
        // Einsammeln: sofort weg. Nachwachsen: mit einem kleinen Überschwinger.
        this.boxScale[i] = want === 0 ? 0 : Math.min(1, cur + dt * 3.2);
        const k = this.boxScale[i];
        const pop = k < 1 ? k * (1 + 0.35 * Math.sin(k * Math.PI)) : 1;
        const b = boxes[i];
        const heave = this.track.edge[b.seg] & EDGE_FLOAT ? heaveAt(this.track, b.seg, 0, raceTime) : 0;
        this.v.set(b.x, b.y + heave + 1.15 + Math.sin(time * 2.2 + i * 1.7) * 0.14, b.z);
        this.euler.set(0.5, time * 1.4 + i, 0.35);
        this.q.setFromEuler(this.euler);
        this.s.setScalar(pop);
        this.m4.compose(this.v, this.q, this.s);
        this.boxOutline?.setMatrixAt(i, this.m4);
        // (Jede Kiste steht in beiden Instanzlisten – in der fremden auf Größe null.)
        if (this.rocketMesh) {
          (b.rocket ? this.rocketMesh : this.boxMesh).setMatrixAt(i, this.m4);
          this.s.setScalar(0);
          this.m4.compose(this.v, this.q, this.s);
          (b.rocket ? this.boxMesh : this.rocketMesh).setMatrixAt(i, this.m4);
        } else this.boxMesh.setMatrixAt(i, this.m4);
      }
      this.boxMesh.instanceMatrix.needsUpdate = true;
      if (this.rocketMesh) this.rocketMesh.instanceMatrix.needsUpdate = true;
      if (this.boxOutline) this.boxOutline.instanceMatrix.needsUpdate = true;
    }
  }

  dispose(): void {
    for (const d of this.disposables) d.dispose();
    this.boxMesh?.dispose();
    this.boxOutline?.dispose();
    this.rocketMesh?.dispose();
  }
}
