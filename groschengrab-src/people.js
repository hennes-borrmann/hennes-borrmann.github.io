/* =====================================================================
   GROSCHENGRAB · people.js
   Eine Figur mit Gelenken im Shader, dazu Frisuren, Hüte und Werkzeuge
   als eigene kleine Geometrien. Alle Besucher teilen sich den Körper,
   deshalb kosten 150 Leute nur eine Handvoll Zeichenaufrufe.
   ===================================================================== */
(function () {
'use strict';
const G = globalThis.G, C = G.C, PI = Math.PI, sin = Math.sin, cos = Math.cos, abs = Math.abs;

/* aP = (Körperteil, Farbquelle, frei)
   Körperteil: 0 Rumpf, 1/2 Beine, 3/4 Arme, 5 Kopf
   Farbquelle: 0 fest, 1 Shirt, 2 Hose, 3 Haut, 4 Haare                    */
class PMold extends G.Mold {
  constructor() { super(); this.ap = []; this.cur = [0, 0, 0]; this.def = { ao: 0 }; }
  vert(...a) { this.ap.push(...this.cur); return super.vert(...a); }
  geoP() { const g = this.geo(); g.setAttribute('aP', new THREE.Float32BufferAttribute(this.ap, 3)); g.deleteAttribute('uv'); return g; }
}
/* verteilt die Aufrufe auf je eine Geometrie pro Zubehör */
class Kit {
  constructor() { this.g = {}; }
  as(part, pal, acc = 0) { const m = this.g[acc] || (this.g[acc] = new PMold()); m.cur = [part, pal, 0]; m.as = (...a) => this.as(...a); this.m = m; return m; }
  ball(...a) { return this.m.ball(...a); } cyl(...a) { return this.m.cyl(...a); }
}

G.ACC = {
  kurz: 1, lang: 2, dutt: 3, kappe: 4, muetze: 5, locken: 6,
  party: 10, krone: 11, helm: 12, tuch: 13, baer: 14, haube: 15, glocke: 16,
  hammer: 20, queue: 21, golf: 22, vr: 23, blaster: 24, besen: 25, schluessel: 26, laden: 27, ballon: 28, becher: 29,
};

G.personGeo = function () {
  const m = new Kit(), W = '#ffffff', A = G.ACC;
  // Beine
  m.as(1, 2).box(-.072, .05, 0, .115, .2, .13, W, { b: .025 }).as(1, 0).box(-.072, 0, .02, .12, .06, .18, C.tinte, { b: .025, bottom: 1 });
  m.as(2, 2).box(.072, .05, 0, .115, .2, .13, W, { b: .025 }).as(2, 0).box(.072, 0, .02, .12, .06, .18, C.tinte, { b: .025, bottom: 1 });
  // Rumpf
  m.as(0, 1).cyl(0, .2, 0, .155, .125, .3, W, { s: 10, b: .05 });
  m.as(0, 2).cyl(0, .19, 0, .152, .156, .05, W, { s: 10, b: 0, cap: 0, under: 1 });
  // Arme
  m.as(3, 1).rod([-.155, .45, 0], [-.2, .33, 0], .05, W, { s: 6, r1: .045 }).ball(-.155, .45, 0, .052, W, { s: 6, t: 4 }).as(3, 3).rod([-.2, .33, 0], [-.21, .25, .02], .038, W, { s: 6 }).ball(-.21, .24, .02, .045, W, { s: 6, t: 4 });
  m.as(4, 1).rod([.155, .45, 0], [.2, .33, 0], .05, W, { s: 6, r1: .045 }).ball(.155, .45, 0, .052, W, { s: 6, t: 4 }).as(4, 3).rod([.2, .33, 0], [.21, .25, .02], .038, W, { s: 6 }).ball(.21, .24, .02, .045, W, { s: 6, t: 4 });
  // Kopf
  m.as(5, 3).ball(0, .64, 0, .15, W, { s: 12, t: 9, sy: 1.04 });
  m.as(5, 0); for (const s of [-1, 1]) m.ball(s * .055, .65, .136, .019, C.tinte, { s: 5, t: 4 });
  // Frisuren
  m.as(5, 4, A.kurz).ball(0, .675, -.022, .162, W, { s: 12, t: 5, half: 1 }).box(0, .6, -.115, .24, .12, .07, W, { b: .03 });
  m.as(5, 4, A.lang).ball(0, .672, -.02, .165, W, { s: 12, t: 5, half: 1 }).box(0, .44, -.1, .3, .28, .11, W, { b: .05 });
  m.as(5, 4, A.dutt).ball(0, .672, -.02, .163, W, { s: 12, t: 5, half: 1 }).ball(0, .83, -.07, .075, W, { s: 8, t: 6 }).box(0, .6, -.11, .24, .12, .08, W, { b: .03 });
  m.as(5, 4, A.kappe).ball(0, .68, -.01, .162, W, { s: 12, t: 5, half: 1 }).box(0, .675, .16, .2, .025, .15, W, { b: .01, bottom: 1 });
  m.as(5, 4, A.muetze).cyl(0, .68, -.01, .166, .12, .14, W, { s: 12, b: .05 }).ball(0, .84, -.01, .05, W, { s: 7, t: 5 });
  m.as(5, 4, A.locken).ball(0, .72, -.03, .17, W, { s: 9, t: 6 }).ball(-.12, .66, -.04, .09, W, { s: 7, t: 5 }).ball(.12, .66, -.04, .09, W, { s: 7, t: 5 });
  // Hüte
  m.as(5, 0, A.party).cyl(0, .77, 0, .1, .005, .24, C.pink, { s: 8, stripe: [C.pink, C.gelb], b: 0 }).ball(0, 1.01, 0, .035, C.weiss, { s: 6, t: 4 });
  m.as(5, 0, A.krone).cyl(0, .76, 0, .13, .14, .08, C.gold, { s: 10, b: .01, g: .35 }); for (let i = 0; i < 5; i++) { const a = i * PI * .4; m.cyl(cos(a) * .125, .83, sin(a) * .125, .035, .004, .1, C.gold, { s: 5, b: 0, g: .35 }); }
  m.as(5, 0, A.helm).ball(0, .7, 0, .178, C.gelb, { s: 12, t: 5, half: 1 }).cyl(0, .695, .02, .21, .2, .02, C.gelb, { s: 14, b: .006 }).box(0, .72, 0, .05, .165, .34, C.orange, { b: .02 });
  m.as(5, 0, A.tuch).ball(0, .675, -.01, .168, '#eaf6ff', { s: 12, t: 5, half: 1 }).box(0, .66, -.16, .1, .07, .08, '#eaf6ff', { b: .02 });
  m.as(5, 0, A.haube).cyl(0, .74, 0, .15, .15, .07, C.weiss, { s: 10 }).box(0, .75, .13, .2, .025, .12, C.rot, { b: .01 }).cyl(0, .8, 0, .152, .13, .05, C.rot, { s: 10 });
  m.as(5, 0, A.baer).ball(0, .7, 0, .27, '#e8a23a', { s: 14, t: 10, sy: .95 }).ball(-.2, .9, 0, .09, '#e8a23a', { s: 8, t: 6 }).ball(.2, .9, 0, .09, '#e8a23a', { s: 8, t: 6 }).ball(-.2, .905, .045, .055, '#ffe0a8', { s: 7, t: 5 }).ball(.2, .905, .045, .055, '#ffe0a8', { s: 7, t: 5 }).ball(0, .63, .22, .1, '#ffe0a8', { s: 9, t: 6, sy: .8 }).ball(0, .67, .31, .036, C.tinte, { s: 6, t: 4 }).ball(-.1, .75, .235, .03, C.tinte, { s: 6, t: 4 }).ball(.1, .75, .235, .03, C.tinte, { s: 6, t: 4 });
  m.as(0, 0, A.baer).ball(0, .33, .02, .2, '#e8a23a', { s: 12, t: 8, sy: .95 }).ball(0, .32, .1, .14, '#ffe0a8', { s: 10, t: 7 });
  m.as(5, 0, A.glocke).torus(0, .52, 0, .2, .03, C.weiss, { s: 14, q: 5 }).ball(0, .68, -.02, .235, '#fdfdff', { s: 14, t: 6, half: 1 });
  // Werkzeug in der rechten Hand
  m.as(4, 0, A.hammer).rod([.21, .24, .02], [.21, .24, .52], .02, C.holz, { s: 6 }).box(.21, .13, .52, .15, .22, .15, C.dholz, { b: .03, bottom: 1 });
  m.as(4, 0, A.queue).rod([.21, .3, -.35], [.1, .2, .75], .016, C.hholz, { s: 5, r1: .009 });
  m.as(4, 0, A.golf).rod([.21, .28, .02], [.12, -.1, .3], .012, C.stahl, { s: 5 }).box(.11, -.13, .32, .06, .04, .11, C.dunkel, { b: .01, bottom: 1 });
  m.as(5, 0, A.vr).box(0, .6, .13, .25, .11, .1, C.weiss, { b: .035, bottom: 1 }).box(0, .625, .185, .18, .05, .01, '#59f0c8', { b: .003, g: 1.2 }).cyl(0, .64, 0, .162, .162, .04, C.dunkel, { s: 12, b: 0, cap: 0, under: 0 });
  m.as(4, 0, A.blaster).box(.21, .2, .1, .05, .07, .22, C.dunkel, { b: .015, bottom: 1 }).box(.21, .215, .22, .03, .03, .06, '#ff5d8f', { b: .006, g: 1.4, bottom: 1 });
  m.as(4, 0, A.besen).rod([.21, .3, .02], [.16, -.12, .2], .014, C.holz, { s: 5 }).rod([.21, .3, .02], [.235, .5, -.07], .014, C.holz, { s: 5 }).box(.155, -.2, .21, .24, .1, .06, C.gelb, { b: .015, bottom: 1 });
  m.as(4, 0, A.schluessel).rod([.21, .24, .03], [.21, .2, .24], .02, C.stahl, { s: 6 }).torus(.21, .19, .28, .04, .016, C.stahl, { s: 10, q: 5, a0: -PI * .3, arc: PI * 1.6 });
  m.as(0, 0, A.laden).box(0, .26, .27, .42, .07, .26, C.rot, { b: .015, bottom: 1 }).box(-.12, .33, .27, .1, .1, .1, C.gelb, { b: .015 }).box(.0, .33, .3, .09, .12, .09, C.weiss, { b: .015 }).cyl(.12, .33, .25, .045, .04, .13, C.himmel, { s: 7, b: .01 }).rod([-.18, .3, .16], [-.1, .49, 0], .014, C.weiss, { s: 4 }).rod([.18, .3, .16], [.1, .49, 0], .014, C.weiss, { s: 4 });
  m.as(3, 0, A.ballon).rod([-.21, .24, .02], [-.26, .98, -.05], .006, C.weiss, { s: 3 }).ball(-.265, 1.13, -.05, .14, C.rot, { s: 10, t: 8, sy: 1.18, g: .1 });
  m.as(4, 0, A.becher).cyl(.21, .22, .07, .035, .045, .1, C.rot, { s: 7, b: .006, bottom: 1 }).rod([.215, .3, .07], [.225, .38, .08], .007, C.weiss, { s: 4 });
  const out = {}; for (const k in m.g) out[k] = m.g[k].geoP();
  // einfacher Umriss nur für den Schattenwurf
  const sh = new G.Mold(); sh.cyl(0, 0, 0, .13, .15, .5, W, { s: 6, b: 0, ao: 0, under: 0 }).ball(0, .66, 0, .17, W, { s: 6, t: 4 }); out.shadow = sh.geo();
  return out;
};

/* ---- Shader: Gelenke, Zubehör, Farben ---- */
const DECL = `
attribute vec3 aP; attribute vec4 iJ1; attribute vec4 iJ2; attribute vec4 iC1; attribute vec4 iC2; attribute vec4 iC3; attribute vec4 iC4;
mat3 rX(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0., 0.,c,s, 0.,-s,c);}
mat3 rZ(float a){float c=cos(a),s=sin(a);return mat3(c,s,0., -s,c,0., 0.,0.,1.);}
void gelenk(out mat3 R, out vec3 pv){
  R=mat3(1.); pv=vec3(0.); float k=aP.x;
  if(k<.5){} else if(k<1.5){pv=vec3(-.072,.22,0.);R=rX(-iJ1.x);} else if(k<2.5){pv=vec3(.072,.22,0.);R=rX(-iJ1.y);}
  else if(k<3.5){pv=vec3(-.155,.45,0.);R=rZ(-iJ2.x)*rX(-iJ1.z);} else if(k<4.5){pv=vec3(.155,.45,0.);R=rZ(iJ2.y)*rX(-iJ1.w);}
  else {pv=vec3(0.,.52,0.);R=rX(iJ2.w);}
}
`;
const POS = `
{ mat3 R; vec3 pv; gelenk(R,pv); transformed=R*(transformed-pv)+pv;
  if(aP.x<.5||aP.x>2.5){ mat3 B=rX(iJ2.z); transformed=B*(transformed-vec3(0.,.2,0.))+vec3(0.,.2,0.); } }
`;
const NRM = `
{ mat3 R; vec3 pv; gelenk(R,pv); objectNormal=R*objectNormal; if(aP.x<.5||aP.x>2.5) objectNormal=rX(iJ2.z)*objectNormal; }
`;
const COL = `
{ float q=aP.y; if(q>3.5) vColor.rgb*=iC4.rgb; else if(q>2.5) vColor.rgb*=iC3.rgb; else if(q>1.5) vColor.rgb*=iC2.rgb; else if(q>.5) vColor.rgb*=iC1.rgb; }
`;
G.personShader = { DECL, POS, NRM, COL };

/* ---- Haltungen: setzt J = [beinL, beinR, armL, armR, abspreizL, abspreizR, beuge, kopf] ---- */
G.pose = function (J, pose, ph) {
  J.fill(0); let y = 0;
  switch (pose) {
    case 'walk': { const s = sin(ph * 9.5); J[0] = s * .8; J[1] = -s * .8; J[2] = -s * .7; J[3] = s * .7; y = abs(cos(ph * 9.5)) * .025; break; }
    case 'play': J[2] = 1.15 + sin(ph * 11) * .1; J[3] = 1.15 + sin(ph * 13 + 1) * .1; J[6] = .1; J[7] = .22; break;
    case 'sit': J[0] = 1.5; J[1] = 1.5; J[2] = .95 + sin(ph * 2.3) * .06; J[3] = .95 - sin(ph * 2.3) * .06; break;
    case 'swing': J[0] = 1.3 + sin(ph * 2) * .15; J[1] = 1.3 - sin(ph * 2) * .15; J[2] = J[3] = 2.5; J[4] = J[5] = .1; break;
    case 'scream': J[0] = J[1] = 1.5; J[2] = 2.9 + sin(ph * 15) * .12; J[3] = 2.9 - sin(ph * 14) * .12; J[4] = J[5] = .3; break;
    case 'dance': { const s = sin(ph * 7.4); J[0] = Math.max(0, s) * .6; J[1] = Math.max(0, -s) * .6; J[2] = 1.5 + s * 1.0; J[3] = 1.5 - s * 1.0; J[4] = J[5] = .5 + .3 * cos(ph * 7.4); y = abs(sin(ph * 7.4)) * .06; break; }
    case 'cheer': { const s = abs(sin(ph * 5.2)); J[2] = 2.6 + s * .4; J[3] = 2.6 + sin(ph * 6) * .3; J[4] = J[5] = .25; y = s * .06; break; }
    case 'hammer': { const c = (ph * .62) % 1, q = c < .16 ? 2.9 - c / .16 * 2.3 : c < .5 ? .6 : .6 + (c - .5) / .5 * 2.3; J[2] = J[3] = q; J[4] = J[5] = -.28; J[6] = q < 1 ? .35 : -.05; break; }
    case 'throw': { const c = (ph * .7) % 1, q = c < .12 ? 2.4 : c < .5 ? 1.7 : 1.0; J[2] = J[3] = q; J[4] = J[5] = -.15; y = c < .14 ? sin(c / .14 * PI) * .07 : 0; break; }
    case 'cue': J[2] = 1.35; J[3] = .7 + sin(ph * 2.4) * .25; J[4] = -.1; J[6] = .55; J[7] = -.35; break;
    case 'vr': J[2] = 1.5 + sin(ph * 2.1) * .7; J[3] = 1.4 + cos(ph * 1.7) * .8; J[4] = .3 + sin(ph * 1.3) * .3; J[5] = .3 - sin(ph * 1.9) * .3; J[7] = sin(ph * 1.1) * .2; break;
    case 'bowl': { const c = (ph * .28) % 1; J[3] = c < .12 ? -1.0 + c / .12 * 2.6 : c < .3 ? 1.6 : 0; J[6] = c < .3 ? .4 : 0; J[0] = c < .2 ? .5 : 0; J[1] = c < .2 ? -.5 : 0; break; }
    case 'putt': { const c = (ph * .22) % 1; J[2] = J[3] = .65 + (c < .3 ? -sin(c / .3 * PI) * .25 : 0); J[4] = J[5] = -.3; J[6] = .32; J[7] = .3; break; }
    case 'laser': { const s = sin(ph * 10); J[0] = s * .85; J[1] = -s * .85; J[3] = 1.5; J[2] = 1.2; J[4] = -.3; J[6] = .12; y = abs(cos(ph * 10)) * .025; break; }
    case 'sweep': J[2] = .75 + sin(ph * 5) * .3; J[3] = .75 + sin(ph * 5) * .3; J[4] = -.2; J[5] = -.05; J[6] = .22; J[7] = .2; break;
    case 'repair': J[2] = 1.3; J[3] = 1.25 + sin(ph * 12) * .28; J[6] = .3; J[0] = .25; J[1] = -.25; break;
    case 'tray': { const s = sin(ph * 9.5); J[0] = s * .7; J[1] = -s * .7; J[2] = J[3] = .85; J[4] = J[5] = .05; y = abs(cos(ph * 9.5)) * .02; break; }
    case 'mad': J[2] = J[3] = 2.2 + sin(ph * 14) * .25; J[4] = J[5] = .5; J[7] = -.1; break;
    default: J[2] = sin(ph * 1.6) * .06; J[3] = -sin(ph * 1.6) * .06; J[7] = sin(ph * .7) * .08;
  }
  return y;
};

/* ---- Aussehen aus einer Zahl ableiten: überall gleich, spart Netzverkehr ---- */
const SKIN = ['#f6d2b4', '#eebb93', '#d99a6c', '#b87546', '#8b5433', '#6a3e26'], HAIR = ['#2a1a14', '#4a2c1a', '#7a4a25', '#b98241', '#e2bd6b', '#8c8c94', '#c2452d', '#1b1b22'];
const SHIRT = ['#e3342b', '#1d56d8', '#ffc83d', '#1aa6a0', '#f2679b', '#7a3fb3', '#f58024', '#fbf7f0', '#57b6ea', '#8fd8bf', '#3b2f45', '#93a84b'], PANTS = ['#2f4a7a', '#3b2f45', '#6b5a48', '#8f8996', '#24505a', '#7a2f3c', '#c9b48a'];
const cache = {}; const lin = h => cache[h] || (cache[h] = (() => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; })());
G.lin = lin;
const hash = n => { n = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); n ^= n >>> 13; n = Math.imul(n, 0xc2b2ae35); return (n ^ n >>> 16) >>> 0; };
G.hash = hash;
G.lookOf = function (id, kind) {
  const h = hash(id * 7 + 3), a = G.ACC, L = {
    skin: lin(SKIN[h % 6]), hair: lin(HAIR[(h >>> 4) % 8]), shirt: lin(SHIRT[(h >>> 8) % 12]), pants: lin(PANTS[(h >>> 12) % 7]),
    style: [a.kurz, a.lang, a.dutt, a.kappe, a.muetze, a.locken, a.kurz, a.lang][(h >>> 16) % 8], hat: 0, scale: .94 + ((h >>> 20) % 16) / 110,
  };
  if (L.style === a.kappe || L.style === a.muetze) L.hair = lin(SHIRT[(h >>> 22) % 12]);
  if ((h >>> 24) % 7 === 0) L.scale *= .8;
  switch (kind) {
    case 'kind': L.scale = .72 + (h >>> 20 & 7) / 80; break;
    case 'vip': L.hat = a.krone; L.shirt = lin('#ffc53a'); L.pants = lin('#7a2f3c'); break;
    case 'party': L.hat = a.party; L.scale = .74 + (h >>> 20 & 7) / 90; break;
    case 'profi': L.style = a.kappe; L.hair = L.shirt = lin(['#1d56d8', '#e3342b', '#2b1630'][h % 3]); L.pants = lin('#ffffff'); L.scale = 1.02; break;
    case 'fam': L.shirt = lin(['#8fd069', '#ffb27a', '#7ad3e0'][id % 3]); break;
    case 'tour': L.style = a.tuch; L.hair = lin('#f3dfae'); L.shirt = lin(['#ff8f6b', '#36c5b5', '#ffd23f'][h % 3]); L.pants = lin('#e9d6ad'); break;
    case 'sammel': L.style = a.locken; L.shirt = lin('#6b4fa8'); L.pants = lin('#5a4632'); break;
    case 'blog': L.style = a.lang; L.hair = lin('#ff7ad9'); L.shirt = lin('#2b1630'); L.pants = lin('#ff7ad9'); break;
    case 'amt': L.style = a.kurz; L.hair = lin('#5b5563'); L.shirt = L.pants = lin('#4c5a75'); L.scale = 1.05; break;
  }
  return L;
};
G.staffLook = function (role, id) {
  const L = G.lookOf(id * 31 + 11, ''), a = G.ACC, c = lin(G.STAFF[role].color); L.shirt = c; L.scale = 1.02;
  if (role === 'technik') { L.hat = a.helm; L.pants = lin('#33496b'); L.style = a.kurz; }
  if (role === 'putz') { L.hat = a.tuch; L.pants = c; L.style = 0; }
  if (role === 'kellner') { L.hat = a.haube; L.pants = lin('#2b1630'); }
  if (role === 'anim') { L.hat = a.baer; L.style = 0; L.shirt = L.pants = L.skin = lin('#e8a23a'); L.scale = 1.22; }
  if (role === 'chef') { L.shirt = lin('#2b1630'); L.pants = lin('#2b1630'); }
  return L;
};
})();
