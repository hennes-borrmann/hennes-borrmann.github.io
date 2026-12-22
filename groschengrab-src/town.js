/* =====================================================================
   GROSCHENGRAB · town.js
   Farbwelten der Städte, Haustypen, die noch nicht gekauften
   Nachbargebäude, dazu Wände und Böden der Halle.
   Gelände, Straßen und Wahrzeichen baut land.js.
   ===================================================================== */
(function () {
'use strict';
const G = globalThis.G, C = G.C, PI = Math.PI, T2 = PI * 2, sin = Math.sin, cos = Math.cos, abs = Math.abs;
const Mold = G.Mold, L = (g = 1, fx = 1) => ({ g, fx, ao: 0 }), N = { ao: 0 }, FL = { b: 0, ao: 0 };

G.STREET = { z0: 42, z1: 47 };

/* sky: Dunst am Rand der Welt zu Tag, Abend, Dämmerung, Nacht
   tep: drei Teppiche [Grund, Muster, Kante], mu: Muster   hof: Pflaster [Grund, Fuge, Kante] */
G.THEMES = [
  { id: 'klein', sky: ['#cfe6e4', '#f6b98a', '#5d4a7c', '#201c40'], boden: '#93bd68', boden2: '#7fab57', strasse: '#6d6974', weg: '#c4b8ad', wand: '#d9473a', wandIn: '#fff3df', kante: '#fbf7f0', hof: ['#c9b898', '#b3a180', '#a8987a'], mu: 'raute', tep: [['#43315c', '#4d3a68', '#e0a94a'], ['#23505c', '#2b5c69', '#e6c27a'], ['#6d2f42', '#7a394d', '#e6b86a']] },
  { id: 'see', sky: ['#c4e8ee', '#ffc09a', '#54508c', '#1a1d48'], boden: '#bccd86', boden2: '#a9bd74', strasse: '#7d7a86', weg: '#d9ccb4', wand: '#2f6fb0', wandIn: '#f2fbff', kante: '#ffffff', hof: ['#dcc89e', '#c9b283', '#c4ab78'], mu: 'welle', tep: [['#1f4468', '#275076', '#f0e2c0'], ['#1f5f66', '#286d75', '#f0e2c0'], ['#8a4a4a', '#985656', '#f6e6c8']] },
  { id: 'ski', sky: ['#dfebf6', '#f6c3bd', '#525d9c', '#182148'], boden: '#f3f7fb', boden2: '#dfe9f3', strasse: '#79808e', weg: '#c4cfdb', wand: '#a5312f', wandIn: '#fff6ea', kante: '#ffffff', hof: ['#ccd8e4', '#b1c1d1', '#a9bacb'], mu: 'diele', tep: [['#8a5f3e', '#7a5234', '#e9d3b0'], ['#6d4a34', '#5f3f2b', '#e0b878'], ['#4a4f63', '#424657', '#d8c3a0']] },
  { id: 'gross', sky: ['#dcd9e8', '#f5ad9a', '#5c4886', '#1c1738'], boden: '#c9c2cc', boden2: '#bbb3c0', strasse: '#5a5663', weg: '#b5adba', wand: '#5d4a86', wandIn: '#f7f2fb', kante: '#ffffff', hof: ['#b9b1c0', '#a199ab', '#958da0'], mu: 'gitter', tep: [['#33304a', '#3c3955', '#8f7fe0'], ['#273f52', '#304a5f', '#57c4c0'], ['#4a2f4c', '#563859', '#f08a6a']] },
  { id: 'casino', sky: ['#ffe0ba', '#f58e74', '#552a72', '#1a0d34'], boden: '#e3bf90', boden2: '#d6ab78', strasse: '#5a5060', weg: '#cdb699', wand: '#7a2352', wandIn: '#fff0d8', kante: '#ffd27a', hof: ['#d3b485', '#bc9966', '#b58e5c'], mu: 'faecher', tep: [['#6a1f38', '#782843', '#e8b84e'], ['#2f2450', '#392d5e', '#e8b84e'], ['#1f4a44', '#28574f', '#e8b84e']] },
  { id: 'mond', sky: ['#4a4078', '#463c74', '#2f2760', '#171038'], boden: '#b9b3c9', boden2: '#a49db6', strasse: '#8b8599', weg: '#bdb7ca', wand: '#2f8f98', wandIn: '#f4ffff', kante: '#ffffff', hof: ['#aaa3bc', '#918aa6', '#857d9c'], mu: 'platte', tep: [['#3b4766', '#445273', '#59f0c8'], ['#4a3f6e', '#55497c', '#7ae0ff'], ['#2f5560', '#38626e', '#ffd23f']] },
];

/* ---------- Kleinteile der Stadt ---------- */
function baum(m, x, z, s, art, r) {
  const k = r();
  if (art === 'laub') {
    const c = ['#5fae46', '#79bd4f', '#4a9a4a', '#a3bf4c'][k * 4 | 0], c2 = ['#86cc63', '#9ad66c', '#6fbf63', '#c6da6c'][k * 4 | 0];
    m.cyl(x, 0, z, .09 * s, .07 * s, .6 * s, C.dholz, { s: 6, b: 0 }); m.ball(x, 1.0 * s, z, .52 * s, c, { s: 8, t: 6, top: c2, sy: .92 }).ball(x + .26 * s, .82 * s, z + .16 * s, .32 * s, c, { s: 7, t: 5, top: c2 }).ball(x - .24 * s, .88 * s, z - .12 * s, .34 * s, c, { s: 7, t: 5, top: c2 });
  } else if (art === 'tanne') { m.cyl(x, 0, z, .08 * s, .07 * s, .3 * s, C.dholz, { s: 6, b: 0 }); for (let i = 0; i < 3; i++) m.cyl(x, (.24 + i * .4) * s, z, (.54 - i * .13) * s, .03, .62 * s, i % 2 ? '#3a7f55' : C.tanne, { s: 8, b: 0, ao: 0 }); }
  else if (art === 'schneetanne') { m.cyl(x, 0, z, .08 * s, .07 * s, .3 * s, C.dholz, { s: 6, b: 0 }); for (let i = 0; i < 3; i++) { m.cyl(x, (.22 + i * .4) * s, z, (.56 - i * .14) * s, .05, .6 * s, i % 2 ? '#3a7f55' : C.tanne, { s: 8, b: 0, ao: 0 }); m.cyl(x, (.44 + i * .4) * s, z, (.36 - i * .09) * s, .03, .4 * s, '#ffffff', { s: 8, b: 0, ao: 0 }); } }
  else if (art === 'palme') { const n = 1.7 * s, dx = (k - .5) * .5; m.tube([[x, 0, z], [x + dx * .3, n * .5, z], [x + dx, n, z]], .07 * s, '#9a6a44', { s: 6 }); for (let i = 0; i < 7; i++) { const a = i * T2 / 7 + k * 3; m.push(x + dx, n, z, a, -.25); m.box(0, 0, .3 * s, .17 * s, .03, .5 * s, '#4fa553', { b: .01, ao: 0 }); m.push(0, 0, .55 * s, 0, .75); m.box(0, 0, .2 * s, .14 * s, .03, .42 * s, '#6fbf63', { b: .01, ao: 0 }); m.pop(); m.pop(); } for (const q of [0, 2, 4]) m.ball(x + dx + sin(q) * .09, n - .07, z + cos(q) * .09, .06 * s, '#8f5c38', { s: 6, t: 4 }); }
  else if (art === 'kiefer') { m.rod([x, 0, z], [x + .1 * s, .95 * s, z], .06 * s, C.dholz); m.ball(x + .1 * s, 1.12 * s, z, .5 * s, '#5f9f5a', { s: 8, t: 5, sy: .5, top: '#86bf6c' }).ball(x + .32 * s, .95 * s, z + .1, .32 * s, '#5f9f5a', { s: 7, t: 5, sy: .5, top: '#86bf6c' }); }
  else if (art === 'stadt') { m.box(x, 0, z, .7 * s, .22, .7 * s, C.beton); m.cyl(x, .2, z, .06, .05, .6 * s, C.dholz, { s: 6, b: 0, ao: 0 }); m.ball(x, 1.05 * s, z, .42 * s, '#4a9a4a', { s: 8, t: 6, top: '#7ac25f' }); }
  else { m.cyl(x, 0, z, .2, .16, .1, C.grau, { s: 8 }).rod([x, .1, z], [x, 1.4 * s, z], .03, C.weiss).ball(x, 1.45 * s, z, .06, '#ff5a4a', { s: 6, t: 4, ...L(1.6, 5) }); m.push(x, 1.0 * s, z, k * 6, .7); m.cyl(0, 0, 0, .05, .28, .12, C.weiss, { s: 10, b: .01 }); m.pop(); }
}
function strauch(m, x, z, s, r) { const c = ['#5fae46', '#4a9a4a', '#7bbf52'][r() * 3 | 0]; m.ball(x, .1 * s, z, .26 * s, c, { s: 7, t: 5, top: '#8fd069', sy: .85 }).ball(x + .2 * s, .08 * s, z + .05, .19 * s, c, { s: 6, t: 4, top: '#8fd069' }); }
function fenster(m, x, y, z, w, h, ry = 0, o = {}) {
  m.push(x, y, z, ry); m.box(0, 0, 0, w + .08, h + .08, .035, o.rahmen || C.weiss, FL); m.box(0, .04, .012, w, h, .035, '#a9d4e2', { ...FL, g: 1.1, fx: 4 });
  if (!o.glatt) { m.box(0, .04, .028, .025, h, .012, o.rahmen || C.weiss, FL).box(0, h * .55 + .04, .028, w, .025, .012, o.rahmen || C.weiss, FL); }
  if (o.kasten) { m.box(0, -.06, .06, w + .04, .07, .1, C.dholz, FL); for (let i = 0; i < 3; i++) m.ball((i - 1) * w * .32, .03, .07, .05, [C.rot, C.pink, C.gelb][i], { s: 5, t: 3 }); }
  m.pop();
}
function laterne(m, x, z, out, ry = 0) { m.push(x, 0, z, ry); m.cyl(0, 0, 0, .08, .05, .12, C.tinte, { s: 7 }).rod([0, .1, 0], [0, 1.75, 0], .028, C.tinte, { s: 6 }); m.tube([[0, 1.7, 0], [0, 1.88, .05], [0, 1.93, .18], [0, 1.88, .3]], .022, C.tinte, { s: 5 }); m.cyl(0, 1.76, .32, .1, .05, .12, C.tinte, { s: 8, ...N }).ball(0, 1.76, .32, .075, '#fff0c0', { s: 7, t: 4, ...L(2, 4) }); m.pop(); out.push([x + sin(ry) * .32, z + cos(ry) * .32, 1.7, '#ffd890', .85]); }

const DACH = ['#b5553d', '#a04a36', '#c46f4c', '#84443a', '#96604a'], PUTZ = ['#fff6e4', '#fbe7c0', '#f7d9c9', '#e8f0e0', '#fff1d0'];
/* Fachwerkhaus: Front zeigt nach +z */
function fachwerk(m, w, d, h, r) {
  const putz = PUTZ[r() * 5 | 0], dach = DACH[r() * 5 | 0], B = '#6b3f28', t = .075, sockel = .28;
  m.box(0, 0, 0, w + .06, sockel, d + .06, '#b3a7a0', { b: .02 }); m.box(0, sockel, 0, w, h - sockel, d, putz, { b: 0, ao: 0 });
  const H = h - sockel, balken = (W, ry, off) => {
    m.push(0, 0, 0, ry); const Z = off + .012;
    for (const y of [sockel, sockel + H * .5, h - t]) m.box(0, y, Z, W, t, .03, B, FL);
    const n = Math.max(3, Math.round(W / .55)); for (let i = 0; i <= n; i++) m.box(-W / 2 + t / 2 + i * (W - t) / n, sockel, Z, t, H, .03, B, FL);
    for (const s of [-1, 1]) for (const y of [sockel, sockel + H * .5]) { const X = s * (W / 2 - (W - t) / n / 2 - t / 2), a = Math.atan2(H * .5 - t, (W - t) / n - t) * s; m.push(X, y + H * .25 + t / 2, Z, 0, 0, -a + PI / 2 * 0); m.box(0, -t / 2, 0, Math.hypot(H * .5 - t, (W - t) / n - t) * .98, t * .85, .026, B, FL); m.pop(); }
    m.pop();
  };
  balken(w, 0, d / 2); balken(w, PI, d / 2); balken(d, PI / 2, w / 2); balken(d, -PI / 2, w / 2);
  const wy = sockel + H * .5 + H * .14, wh = H * .26; const nW = Math.max(3, Math.round(w / .55)), cw = (w - t) / nW;
  for (let i = 1; i < nW - 1; i++) { fenster(m, -w / 2 + t / 2 + (i + .5) * cw, wy, d / 2 + .02, cw * .52, wh, 0, { kasten: 1 }); if (i !== (nW >> 1)) fenster(m, -w / 2 + t / 2 + (i + .5) * cw, sockel + H * .13, d / 2 + .02, cw * .52, wh, 0); fenster(m, -w / 2 + t / 2 + (i + .5) * cw, wy, -d / 2 - .02, cw * .52, wh, PI); }
  const nD = Math.max(3, Math.round(d / .55)), cd = (d - t) / nD; for (const s of [-1, 1]) for (let i = 1; i < nD - 1; i++) fenster(m, s * (w / 2 + .02), wy, -d / 2 + t / 2 + (i + .5) * cd, cd * .52, wh, s * PI / 2);
  m.box(-w / 2 + t / 2 + ((nW >> 1) + .5) * cw, .02, d / 2 + .03, .3, .62, .05, ['#2f6e4a', '#8f3b34', '#24505a'][r() * 3 | 0], { b: .01, ao: 0 });
  m.gable(0, h, 0, w, d * .62, d, dach, { wall: putz, over: .17, t: .09 });
  m.box(w * .26, h + d * .3, -d * .14, .24, .62, .24, '#a5533f', { b: .015, ao: 0 }).box(w * .26, h + d * .3 + .6, -d * .14, .3, .06, .3, '#8f8996', { b: .01, ao: 0 });
}
function strandhaus(m, w, d, h, r) {
  const f = ['#ffffff', '#bfe9f0', '#ffe3a8', '#ffd0c4', '#d5f0da'][r() * 5 | 0], dach = ['#4a7fa8', '#c0614a', '#4a8a88', '#8b98a6', '#d08a5c'][r() * 5 | 0];
  m.box(0, 0, 0, w + .3, .2, d + .3, C.hholz); m.box(0, .2, 0, w, h - .2, d, f, { b: .02, ao: 0 }); for (let i = 1; i < 6; i++) { m.box(0, .2 + i * (h - .2) / 6, 0, w + .015, .015, d + .015, '#d8d1cc', FL); }
  for (const s of [-1, 1]) fenster(m, s * w * .27, h * .42, d / 2 + .02, .36, .42); m.box(0, .2, d / 2 + .02, .34, .68, .05, dach, { b: .01, ao: 0 }); for (const s of [-1, 1]) fenster(m, s * (w / 2 + .02), h * .42, 0, .4, .42, s * PI / 2); fenster(m, 0, h * .42, -d / 2 - .02, .4, .42, PI);
  m.gable(0, h, 0, w, d * .44, d, dach, { wall: f, over: .2, t: .08 });
}
function hochhaus(m, w, d, h, r) {
  const f = ['#b9b3c4', '#e0c7b8', '#8f9db8', '#d8b0a0', '#a6a0b4'][r() * 5 | 0], n = Math.round(h / .55), k = r();
  m.box(0, 0, 0, w, h, d, f, { b: .03 }); m.box(0, 0, 0, w + .05, .5, d + .05, '#4d4658', { b: .02 });
  for (let i = 1; i < n; i++) { const y = i * .55 + .08; for (const [W, ry, o] of [[w, 0, d / 2], [w, PI, d / 2], [d, PI / 2, w / 2], [d, -PI / 2, w / 2]]) { m.push(0, y, 0, ry); const c = Math.max(2, Math.round(W / .55)); for (let q = 0; q < c; q++) m.box(-W / 2 + (q + .5) * W / c, 0, o + .004, W / c * .62, .3, .02, '#9cc3d6', { ...FL, g: 1.1, fx: 4 }); m.pop(); } }
  m.box(0, h, 0, w * .92, .08, d * .92, '#7d7688', { b: .02, ao: 0 }); m.box(w * .18, h + .06, -d * .1, w * .3, .3, d * .3, '#a59eae', { b: .02, ao: 0 });
  if (k > .5) { m.cyl(-w * .22, h + .06, d * .12, .26, .26, .5, '#8f5c38', { s: 10, ao: 0 }).cyl(-w * .22, h + .56, d * .12, .3, .02, .24, '#6b3f28', { s: 10, b: 0 }); } else m.rod([-w * .2, h, 0], [-w * .2, h + 1.1, 0], .025, C.stahl).ball(-w * .2, h + 1.12, 0, .05, '#ff5a4a', { s: 6, t: 4, ...L(2, 5) });
}
function kuppel(m, w, d, h, r) {
  const R = Math.min(w, d) * .5, c = ['#ff9a4d', '#59c9e0', '#ffd23f', '#ff7ab0'][r() * 4 | 0]; m.cyl(0, 0, 0, R * 1.05, R, .3, C.weiss, { s: 18 }).torus(0, .3, 0, R, .05, c, { s: 22, q: 5, ...L(.9) }); m.ball(0, .3, 0, R * .97, '#dbe9f5', { s: 18, t: 6, half: 1, top: '#f7fcff' });
  for (let i = 0; i < 5; i++) { const a = i * T2 / 5 + .3; m.push(sin(a) * R * .86, .42, cos(a) * R * .86, a, -.42); m.box(0, 0, 0, .34, .26, .04, '#a9d4e2', { ...FL, g: 1.2, fx: 4 }); m.pop(); }
  m.push(0, 0, R * .9); m.box(0, 0, 0, .56, .66, .6, C.weiss, { b: .08 }).box(0, .06, .3, .34, .5, .03, c, { b: .02, ao: 0, g: .5 }); m.pop();
}
function chalet(m, w, d, h, r) {
  const f = ['#b97f49', '#a8713f', '#c98f54', '#8f5c38'][r() * 4 | 0], l = ['#e3342b', '#1d56d8', '#2f6e4a'][r() * 3 | 0], H = h * .5; m.box(0, 0, 0, w + .1, H, d + .1, '#f4ede2', { b: .02 }); m.box(0, H, 0, w, h - H, d, f, { b: .01, ao: 0 }); for (let i = 1; i < 5; i++) m.box(0, H + i * (h - H) / 5, 0, w + .02, .015, d + .02, '#7a5030', FL);
  for (const s of [-1, 1]) { fenster(m, s * w * .28, H * .28, d / 2 + .07, .36, .36, 0); fenster(m, s * w * .24, H + .2, d / 2 + .02, .34, .34, 0, { rahmen: l, kasten: 1 }); fenster(m, s * (w / 2 + .02), H + .2, 0, .36, .34, s * PI / 2, { rahmen: l }); } fenster(m, 0, H + .2, -d / 2 - .02, .36, .34, PI, { rahmen: l }); m.box(0, .02, d / 2 + .06, .34, .62, .05, l, { b: .01, ao: 0 });
  m.box(0, H - .02, d / 2 + .16, w * .9, .05, .3, '#7a5030', FL).box(0, H + .16, d / 2 + .3, w * .9, .05, .04, '#7a5030', FL); m.gable(0, h, 0, w, d * .4, d, '#7a5030', { wall: f, over: .28, t: .08 }); m.gable(0, h + .1, 0, w - .06, d * .4, d - .04, '#ffffff', { wall: f, over: .3, t: .13 }); m.box(-w * .26, h + d * .15, -d * .16, .26, .62, .26, '#8a8390', { b: .015, ao: 0 }).box(-w * .26, h + d * .15 + .6, -d * .16, .32, .09, .32, '#ffffff', { b: .03, ao: 0 });
}
function neonhaus(m, w, d, h, r) {
  const f = ['#7a2f6e', '#c2475f', '#2f5fa8', '#d98a3a', '#3b2a6b'][r() * 5 | 0], q = ['#ff7ad9', '#ffd23f', '#59f0c8', '#7ae0ff', '#ff5a4a'], a = q[r() * 5 | 0], b = q[r() * 5 | 0], k = r(), n = Math.round(h / .5); m.box(0, 0, 0, w + .1, .6, d + .1, '#2b1630', { b: .03 }); m.box(0, .6, 0, w, h - .6, d, f, { b: .04, ao: 0 });
  for (let i = 1; i < n - 1; i++) { const y = .35 + i * .5; for (const [W, ry, o] of [[w, 0, d / 2], [w, PI, d / 2], [d, PI / 2, w / 2], [d, -PI / 2, w / 2]]) { m.push(0, y, 0, ry); const c = Math.max(2, Math.round(W / .5)); for (let e = 0; e < c; e++) m.box(-W / 2 + (e + .5) * W / c, 0, o + .004, W / c * .56, .26, .02, '#9cc3d6', { ...FL, g: 1.1, fx: 4 }); m.pop(); } }
  for (const s of [-1, 1]) m.box(s * (w / 2 + .02), .6, d / 2 + .02, .07, h - .55, .07, a, { b: .01, ...L(1.7, 3) }); m.box(0, h, 0, w + .14, .1, d + .14, '#ffd27a', { b: .02, ao: 0 }).box(0, h + .06, 0, w - .16, .06, d - .16, '#5b2f55', { b: .02, ao: 0 }); m.box(0, .62, d / 2 + .12, w * .9, .07, .3, b, { b: .01, ...L(1.6, 3) }); m.box(0, .05, d / 2 + .06, .6, .52, .03, '#ffe6a8', { ...FL, g: 1.2, fx: 4 });
  if (k > .66) { m.rod([0, h, 0], [0, h + .5, 0], .05, C.stahl); G.stern(m, 0, h + .95, 0, .5, b, { g: 1.9, fx: 5 }); m.push(0, 0, 0, PI); G.stern(m, 0, h + .95, 0, .5, b, { g: 1.9, fx: 5 }); m.pop(); } else if (k > .33) for (let i = 0; i < 4; i++) m.push(-.45 + i * .3, h + .1, 0).box(0, 0, 0, .22, .4 + i * .16, .12, q[i], { b: .02, ...L(1.6, 5) }).pop(); else m.ball(0, h + .55, 0, .45, a, { s: 14, t: 8, ...L(1.1, 5) });
}
const HAUS = { klein: fachwerk, see: strandhaus, ski: chalet, gross: hochhaus, casino: neonhaus, mond: kuppel };
/* Bergkette mit Schneekuppen */
function berg(m, x, z, w, h, r) { const n = 9, P = Array.from({ length: n }, (_, i) => [cos(i * T2 / n) * (.85 + r() * .3), sin(i * T2 / n) * (.7 + r() * .25)]), k = (c, g) => { const q = m.col(c).clone().multiplyScalar(g); return [q.r, q.g, q.b]; }, W0 = G.atlas.white; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n], nx = (a[0] + b[0]) / 2, nz = (a[1] + b[1]) / 2, g = .88 + r() * .2, st = .5 + r() * .16, v = (p, q, c) => m.vert(x + p[0] * w * (1 - q), h * q, z + p[1] * w * .62 * (1 - q), nx, .6, nz, ...c, ...W0, {}); const u = k('#8d93ad', g), s = k('#ffffff', .94 + r() * .06), A = v(a, 0, u), B = v(b, 0, u), D = v(b, st, u), E = v(a, st, u); m.quadI(A, B, D, E); m.tri(v(a, st, s), v(b, st, s), v([0, 0], 1, s)); } }

/* ---------- Gebäude auf Grundstücken, die noch zu haben sind ---------- */
let ST = 0;                        // Stadt, für deren Schilder gerade gebaut wird
const gebaeude = {
  1(m, W, D) { // Videothek
    m.box(0, 0, 0, W, 2.3, D, '#3f78e0'); m.box(0, 2.3, 0, W + .16, .2, D + .16, C.weiss, N); m.box(0, 2.5, 0, W - .3, .04, D - .3, '#8f8996', N);
    m.box(0, .25, D / 2 + .02, W - 1.0, 1.25, .06, '#cfeaf2', { b: 0, ao: 0, g: 1, fx: 4 }); for (let i = 0; i < 6; i++) m.quad(-W / 2 + .95 + i * .98, .85, D / 2 + .065, .62, .87, { uv: i % 2 ? 'poster' : 'poster2' }); m.box(0, 1.62, D / 2 + .06, W * .8, .56, .14, C.tinte, N); m.quad(0, 1.9, D / 2 + .137, 3.4, .48, { uv: 'h1_' + ST, ...L(1.1) });
    m.box(-1.4, 2.5, -1.2, .9, .5, .8, C.hell, N).box(1.5, 2.5, .6, .7, .4, .7, C.hell, N); m.push(1.6, 2.5, -2.0, .6, -.5); m.cyl(0, .3, 0, .08, .55, .2, C.weiss, { s: 14, b: .02 }); m.pop();
  },
  2(m, W, D, r) { // Bäckerei
    m.push(0, 0, -.35); fachwerk(m, W * .86, D * .62, 2.5, r); m.pop(); const Z = D * .31 - .35;
    for (let i = 0; i < 8; i++) { m.push(-W * .3 + i * W * .6 / 7, 1.24, Z + .34, 0, .45); m.box(0, 0, 0, W * .6 / 7 + .01, .04, .8, i % 2 ? C.weiss : C.gelb, { b: 0, ao: 0 }); m.pop(); }
    m.box(0, 1.52, Z + .08, 2.6, .52, .1, C.creme, N); m.quad(0, 1.78, Z + .137, 2.4, .48, { uv: 'h2_' + ST, ...L(.8) });
    m.push(W * .36, 1.9, Z + .4, 0, PI / 2); m.torus(-.14, 0, 0, .15, .05, '#b8702f', { s: 14, q: 6 }).torus(.14, 0, 0, .15, .05, '#b8702f', { s: 14, q: 6 }).torus(0, 0, .13, .16, .05, '#b8702f', { s: 14, q: 6 }); m.pop();
    for (const x of [-2, 2]) { m.cyl(x, 0, Z + 1.35, .05, .05, .5, C.stahl, { s: 6 }).cyl(x, .5, Z + 1.35, .34, .34, .05, C.weiss, { s: 12 }); m.cyl(x, 0, Z + 1.35, .03, .03, 1.3, C.holz, { s: 6 }).cyl(x, 1.25, Z + 1.35, .7, .04, .3, C.rot, { s: 8, b: 0, stripe: [C.rot, C.weiss] }); }
  },
  3(m, W, D) { // Lagerhalle
    m.box(0, 0, 0, W, 2.6, D, '#e58a3c'); for (let i = 0; i < 22; i++) { m.box(-W / 2 + .4 + i * (W - .8) / 21, .1, D / 2 + .01, .06, 2.4, .05, '#c96f28', FL); m.box(-W / 2 + .4 + i * (W - .8) / 21, .1, -D / 2 - .01, .06, 2.4, .05, '#c96f28', FL); }
    for (let i = 0; i < 4; i++) { m.push(-W / 2 + W / 8 + i * W / 4, 2.6, 0, PI / 2); m.ext(0, [[-W / 8, 0], [W / 8, 0], [W / 8 - .02, .95]], D, '#b9b3bb', N); m.pop(); m.box(-W / 2 + (i + 0) * W / 4 + .03, 2.68, 0, .05, .75, D - .6, '#a9d4e2', { ...FL, g: 1, fx: 4 }); }
    for (const x of [-5, -1.5]) { m.box(x, 0, D / 2 + .04, 2.4, 1.8, .06, '#d8d2cf', { b: .02 }); for (let i = 1; i < 6; i++) m.box(x, i * .3, D / 2 + .075, 2.36, .03, .02, '#a59eae', FL); }
    m.quad(4.2, 1.8, D / 2 + .07, 3.4, 1.04, { uv: 'h3_' + ST }); for (let i = 0; i < 3; i++) m.box(2.8 + i * .9, 0, D / 2 + .32, .7, .55 + (i % 2) * .35, .5, C.hholz, { b: .015 });
  },
  4(m, W, D, r) { // Autowerkstatt
    m.box(0, 0, -D * .2, W, 2.2, D * .58, '#efe6da'); m.box(0, 2.2, -D * .2, W + .2, .24, D * .58 + .2, C.gelb, N); const Z = D * .09;
    for (let i = 0; i < 3; i++) { const x = -W / 2 + 2 + i * 3.1; m.box(x, 0, Z + .02, 2.4, 1.65, .08, C.tinte, { b: .02 }); if (i !== 1) for (let q = 0; q < 5; q++) m.box(x, q * .33 + .02, Z + .07, 2.3, .29, .03, '#c5bec8', FL); }
    m.box(4.8, .8, Z + .04, 2.6, .8, .05, '#a9d4e2', { ...FL, g: 1, fx: 4 }); m.quad(3.9, 2.0, Z + .115, 3.4, .5, { uv: 'h4_' + ST, ...L(.9) }); wagen(m, -W / 2 + 5.1, Z + .7, PI, '#57b6ea'); wagen(m, 1.6, D / 2 - 1.2, .4, '#e3342b'); wagen(m, 4.6, D / 2 - 1.4, -.3, '#ffc83d');
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3 - (i % 2); j++) m.cyl(-W / 2 + .8 + i * .55, j * .16, D / 2 - .8, .25, .25, .15, C.tinte, { s: 10, b: .04 });
  },
  5(m, W, D) { // Eiscafé
    m.cyl(0, 0, -.8, 2.5, 2.4, 1.9, '#fff7ea', { s: 16 }); m.cyl(0, 1.9, -.8, 2.9, 2.6, .24, C.mint, { s: 16, stripe: [C.mint, C.weiss] }); for (let i = -2; i <= 2; i++) { const a = i * .42; m.push(sin(a) * 2.44, .5, -.8 + cos(a) * 2.44, a); m.box(0, 0, 0, .8, 1.0, .05, '#cfeaf2', { ...FL, g: 1, fx: 4 }); m.pop(); }
    m.cyl(0, 2.1, -.8, .05, .72, 1.5, '#dba058', { s: 12, b: 0, cap: 0 }).ball(0, 3.75, -.8, .72, C.pink, { s: 12, t: 8 }).ball(-.4, 4.3, -.7, .6, C.creme, { s: 12, t: 8 }).ball(.35, 4.4, -.95, .58, C.mint, { s: 12, t: 8 }).ball(0, 4.95, -.8, .16, C.rot, { s: 8, t: 6 });
    m.quad(0, 1.62, 1.72, 2.0, .49, { uv: 'h5_' + ST, ...L(1) }); for (const [x, z, c] of [[-2.4, 2.5, C.pink], [0, 3.1, C.gelb], [2.4, 2.5, C.himmel]]) { m.cyl(x, 0, z, .3, .03, .04, C.stahl, { s: 8 }).rod([x, 0, z], [x, 1.5, z], .03, C.weiss).cyl(x, .5, z, .38, .38, .05, C.weiss, { s: 12, ao: 0 }).cyl(x, 1.4, z, .85, .04, .34, c, { s: 8, b: 0, stripe: [c, C.weiss] }); }
  },
  6(m, W, D) { // Supermarkt mit Parkplatz
    m.box(0, 0, 0, W, .03, D, '#7d7786', { b: 0 }); const B = D * .5; m.box(0, 0, -D / 2 + B / 2, W, 2.7, B, '#fbf3e6'); m.box(0, 2.7, -D / 2 + B / 2, W + .2, .3, B + .2, C.rot, N); m.box(0, 0, -D / 2 + B + .5, 5, 2.0, 1.0, '#d6f0f5', { b: .03, g: .8, fx: 4 }).box(0, 2.0, -D / 2 + B + .6, 5.6, .2, 1.5, C.rot, N);
    m.quad(0, 2.32, -D / 2 + B + .115 + .0, 5.0, .62, { uv: 'h6_' + ST, ...L(1.1) }); for (let i = 0; i < 5; i++) m.box(-4.4 + i * 2.2, 3.0, -D / 2 + 2 + (i % 2) * 2.4, 1.1, .55, .9, C.hell, N);
    for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) { const x = -W / 2 + 1.6 + i * 2.15, z = 2.4 + r * 4.4; for (const s of [-1, 1]) m.box(x + s * 1.07, .03, z, .05, .008, 2.1, C.weiss, FL); if ((i * 5 + r * 3) % 4) wagen(m, x, z, r ? PI : 0, ['#e3342b', '#fbf7f0', '#1d56d8', '#8f8996', '#1aa6a0', '#ffc83d'][(i + r * 2) % 6]); }
  },
  7(m, W, D, r, th) { // Festwiese (auf dem Mond: Kraterfeld)
    const mond = th.id === 'mond', art = { klein: 'laub', see: 'kiefer', ski: 'schneetanne', gross: 'laub', casino: 'palme', mond: 'antenne' }[th.id]; m.box(0, 0, 0, W, .05, D, th.id === 'gross' ? '#a6c57c' : th.boden, { b: 0 }); for (let i = 0; i < (mond ? 9 : 26); i++) { const x = (r() - .5) * (W - 1.6), z = (r() - .5) * (D - 1.6); if (abs(x) < 4 && abs(z) < 3) continue; baum(m, x, z, .8 + r() * .6, art === 'laub' && r() < .45 ? 'tanne' : art, r); }
    if (th.id === 'ski' || th.id === 'casino') { } else if (mond) for (let i = 0; i < 16; i++) krater(m, (r() - .5) * (W - 3), (r() - .5) * (D - 3), .4 + r() * .9); else for (let i = 0; i < 26; i++) { const a = r() * W - W / 2, b = r() * D - D / 2; m.ball(a, .07, b, .05, [C.weiss, C.gelb, C.pink][i % 3], { s: 5, t: 3 }); }
    m.cyl(1, .02, .5, 3.4, 3.4, .05, mond ? '#8df0e0' : '#5cc0dd', { s: 22, b: .01, g: mond ? .8 : .05 }); m.torus(1, .05, .5, 3.45, .12, '#b7ab98', { s: 30, q: 5, sy: .6 }); for (let i = 0; i < 9; i++) schaf(m, (r() - .5) * (W - 4), (r() - .5) * (D - 4), r() * 6);
  },
  8(m, W, D, r) { // Güterbahnhof
    m.box(0, 0, 0, W, .05, D, '#b0a49c', { b: 0 }); for (const z of [-6, -2.6, .8]) { gleis(m, [[-W / 2, z], [W / 2, z]]); }
    const cont = [C.rot, C.blau, C.orange, C.petrol, C.gelb, C.lila]; for (let i = 0; i < 4; i++) { m.box(-7 + i * 3.6, .28, -6, 3.0, 1.2, 1.05, cont[i], { ...N, b: .02 }); for (let k = 0; k < 9; k++) m.box(-8.35 + i * 3.6 + k * .34, .34, -5.46, .05, 1.08, .03, cont[i], FL); }
    for (let i = 0; i < 3; i++) { m.box(-5 + i * 4.2, .28, -2.6, 3.4, .9, 1.0, ['#8f5c38', '#6b6676', '#8f5c38'][i], { ...N, b: .02 }); m.push(-5 + i * 4.2, 1.18, -2.6); m.gable(0, 0, 0, 3.4, .2, 1.0, '#4d4658', { over: .05, t: .05, wall: '#6b3f28' }); m.pop(); }
    for (let i = 0; i < 9; i++) { const y = i > 5 ? 1.22 : .05; m.box(-6 + (i % 3) * 3.3 + (i > 5 ? .4 : 0), y, 4.2 + (i / 3 | 0) % 2 * 1.4, 3.0, 1.15, 1.15, cont[(i * 5) % 6], { b: .02, ao: i > 5 ? 0 : 1 }); }
    m.box(8, 0, 4.6, 3, 2.2, 4, '#c4553d'); m.push(8, 2.2, 4.6, PI / 2); m.gable(0, 0, 0, 4, .9, 3, '#5b4a52', { wall: '#c4553d' }); m.pop();
  },
};
function schaf(m, x, z, a) { m.push(x, 0, z, a); for (const p of [-.09, .09]) for (const q of [-.12, .12]) m.box(p, 0, q, .045, .16, .045, C.tinte, FL); m.ball(0, .26, 0, .19, '#fbf7f0', { s: 8, t: 6, sz: 1.3 }).ball(0, .32, .25, .09, C.tinte, { s: 6, t: 5 }); m.pop(); }
function wagen(m, x, z, ry, c) {
  m.push(x, .03, z, ry); m.box(0, .1, 0, .84, .3, 1.8, c, { b: .08, ao: 0 }).box(0, .38, -.08, .74, .3, 1.0, '#bfe0ea', { b: .09, ao: 0 }).box(0, .64, -.08, .64, .05, .78, c, { b: .025, ao: 0 }).box(0, .08, 0, .8, .06, 1.7, C.tinte, FL);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { m.push(sx * .38, .13, sz * .56, 0, 0, PI / 2); m.cyl(0, -.06, 0, .14, .14, .12, C.tinte, { s: 9, b: .02, ao: 0 }); m.pop(); }
  for (const s of [-1, 1]) { m.box(s * .28, .22, .9, .18, .08, .02, '#fff3c8', { b: 0, ...L(1.4, 4) }).box(s * .3, .24, -.9, .16, .07, .02, '#ff4a3d', { b: 0, ...L(1, 4) }); } m.pop();
}
function gleis(m, pts, o = {}) {
  const V = (pts || []).map(p => new THREE.Vector3(p[0], 0, p[1])); let P;
  if (o.kurve) P = o.kurve; else { const len = V[0].distanceTo(V[1]), n = Math.round(len / .42); P = Array.from({ length: n + 1 }, (_, i) => V[0].clone().lerp(V[1], i / n)); }
  const n = P.length; if (o.kurve) G.ribbon(m, P, 1.05, .035, '#a59a94'); else { const c = V[0].clone().add(V[1]).multiplyScalar(.5), len = V[0].distanceTo(V[1]); m.box(c.x, 0, c.z, len, .06, 1.05, '#a59a94', { b: 0 }); }
  for (let i = 0; i < n; i++) { const a = P[o.kurve ? (i - 1 + n) % n : Math.max(0, i - 1)], b = P[o.kurve ? (i + 1) % n : Math.min(n - 1, i + 1)], ry = Math.atan2(b.x - a.x, b.z - a.z); m.push(P[i].x, .05, P[i].z, ry); m.box(0, 0, 0, .82, .05, .16, '#7a5238', FL); m.pop(); }
  for (const s of [-1, 1]) m.tube(P.map((p, i) => { const a = P[o.kurve ? (i - 1 + n) % n : Math.max(0, i - 1)], b = P[o.kurve ? (i + 1) % n : Math.min(n - 1, i + 1)], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz); return [p.x + dz / l * s * .27, .125, p.z - dx / l * s * .27]; }), .032, '#c9d0da', { s: 4, closed: !!o.kurve });
}
G.carGeo = () => { const m = new Mold(), W = '#ffffff', P = { p: 1, ao: 0 };
  m.box(0, .1, 0, .84, .3, 1.8, W, { ...P, b: .08 }).box(0, .38, -.08, .74, .3, 1.0, '#bfe0ea', { b: .09, ao: 0 }).box(0, .64, -.08, .64, .05, .78, W, { ...P, b: .025 }).box(0, .08, 0, .8, .06, 1.7, C.tinte, FL);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { m.push(sx * .38, .13, sz * .56, 0, 0, PI / 2); m.cyl(0, -.06, 0, .14, .14, .12, C.tinte, { s: 9, b: .02, ao: 0 }).cyl(0, sx * -.065, 0, .06, .06, .01, C.hell, { s: 7, b: 0, ao: 0 }); m.pop(); }
  for (const s of [-1, 1]) { m.box(s * .28, .22, .9, .18, .09, .02, '#fff3c8', { b: 0, ...L(1.6, 1) }).box(s * .3, .24, -.9, .16, .08, .02, '#ff4a3d', { b: 0, ...L(1.2, 1) }); } return m.geo(); };
G.busGeo = () => { const m = new Mold(), W = '#ffffff', P = { p: 1, ao: 0 };
  m.box(0, .16, 0, 1.06, .52, 4.2, W, { ...P, b: .08 }).box(0, .66, 0, 1.02, .46, 4.1, '#bfe0ea', { b: .05, ao: 0, g: .8, fx: 4 }).box(0, 1.1, 0, 1.06, .16, 4.2, C.weiss, { b: .06, ao: 0 });
  for (let i = 0; i < 8; i++) for (const s of [-1, 1]) m.box(s * .515, .66, -1.9 + i * .54, .02, .46, .07, W, { ...P, b: 0 }); for (const s of [-1, 1]) for (const z of [-1.35, 1.35]) { m.push(s * .47, .19, z, 0, 0, PI / 2); m.cyl(0, -.08, 0, .2, .2, .16, C.tinte, { s: 11, b: .03, ao: 0 }).cyl(0, s * -.085, 0, .09, .09, .01, C.hell, { s: 8, b: 0, ao: 0 }); m.pop(); }
  for (const s of [-1, 1]) m.box(s * .36, .3, 2.1, .2, .12, .03, '#fff3c8', { b: .01, ...L(1.6) }).box(s * .4, .34, -2.1, .12, .16, .03, '#ff4a3d', { b: .01, ...L(1.2) }); m.box(0, .98, 2.09, .7, .13, .03, '#ffc83d', { b: .01, ...L(1.4) }); m.box(.1, 1.26, -.6, .6, .12, 1.0, C.hell, { b: .03, ao: 0 }); return m.geo(); };
G.trainGeo = k => { const m = new Mold(), W = '#ffffff', P = { p: 1, ao: 0 };
  m.box(0, .12, 0, .62, .1, 1.72, C.tinte, { b: .02, ao: 0 }); for (const s of [-1, 1]) for (const z of (k ? [-.55, -.3, .3, .55] : [-.5, 0, .5])) { m.push(s * .29, .09, z, 0, 0, PI / 2); m.cyl(0, -.03, 0, .11, .11, .06, C.dunkel, { s: 9, b: .01, ao: 0 }); m.pop(); }
  if (k) { m.box(0, .22, 0, .72, .3, 1.8, W, { ...P, b: .04 }).box(0, .5, 0, .69, .26, 1.76, '#bfe0ea', { b: .02, ao: 0, g: 1, fx: 4 }).box(0, .75, 0, .74, .1, 1.84, C.weiss, { b: .045, ao: 0 }); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) m.box(s * .35, .5, -.8 + i * .32, .02, .26, .06, W, { ...P, b: 0 }); }
  else { m.push(0, .46, .3, 0, PI / 2); m.cyl(0, -.62, 0, .27, .27, 1.22, W, { ...P, s: 14, b: .03, under: 1 }); m.pop(); for (const z of [-.05, .3, .62]) { m.push(0, .46, z, 0, PI / 2); m.torus(0, 0, 0, .275, .014, C.messing, { s: 16, q: 4 }); m.pop(); } m.box(0, .2, -.52, .72, .74, .72, W, { ...P, b: .04 }).box(0, .94, -.52, .82, .08, .86, C.tinte, { b: .03, ao: 0 }); for (const s of [-1, 1]) m.box(s * .365, .58, -.52, .02, .24, .36, '#bfe0ea', { b: 0, ao: 0, g: 1, fx: 4 }); m.box(0, .62, -.155, .5, .2, .02, '#bfe0ea', { b: 0, ao: 0, g: 1, fx: 4 }); m.cyl(0, .7, .66, .07, .1, .26, C.tinte, { s: 10, ao: 0 }).cyl(0, .7, .22, .09, .07, .12, C.messing, { s: 10, ao: 0 }).ball(0, .5, .94, .07, '#fff3c0', { s: 8, t: 5, ...L(2) }); m.box(0, .1, .96, .66, .12, .08, C.rot, { b: .02, ao: 0 }); }
  return m.geo(); };

/* =====================================================================
   Was sich beim Zukauf ändert: Nachbargebäude und Haltestellen.
   owned: Set der gekauften Grundstücke
   ===================================================================== */
G.buildTown = function (city, owned) {
  ST = city; const th = G.THEMES[city], m = new Mold(), r = G.seeded(90210 + city * 77);
  /* Haltestellen: hier tauchen Besucher auf */
  for (const [x, s] of [[1.2, 1], [50.8, -1]]) { m.box(x, .07, 40.35, 1.9, .06, .5, C.beton, N); for (const q of [-.85, .85]) m.box(x + q, .1, 40.2, .06, 1.35, .06, C.tinte, N); m.box(x, .1, 40.14, 1.7, 1.2, .03, '#c4ecf2', N); m.box(x, 1.42, 40.45, 2.1, .08, 1.0, th.wand, N); m.box(x, .38, 40.38, 1.3, .06, .28, C.holz, N); m.rod([x + s * 1.35, .07, 41.6], [x + s * 1.35, 1.7, 41.6], .03, C.stahl); m.push(x + s * 1.35, 1.75, 41.6, 0, PI / 2); m.cyl(0, -.025, 0, .24, .24, .05, C.gelb, { s: 16, b: .01 }); m.pop(); m.quad(x + s * 1.35, 1.75, 41.628, .3, .3, { uv: 'm_h' }); }
  /* noch nicht gekaufte Grundstücke */
  G.PLOTS.forEach((p, i) => {
    if (owned.has(i)) return; const [x, z, w, d] = p.r; m.push(x + w / 2, .02, z + d / 2);
    if (i > 0 && i < 7) m.box(0, 0, 0, w - .1, .03, d - .1, i === 2 || i === 5 || th.id === 'ski' ? th.boden : th.hof[0], { b: 0 });
    if (gebaeude[i]) gebaeude[i](m, i === 6 || i > 6 ? w - .3 : w - 1.1, i === 6 || i > 6 ? d - .3 : d - 1.3, r, th); if (th.id === 'ski') { const W2 = w - 1.1, D2 = d - 1.3; if (i === 1) m.box(0, 2.48, 0, W2 - .1, .14, D2 - .1, '#ffffff', { b: .06, ao: 0 }); if (i === 4) m.box(0, 2.42, -D2 * .2, W2, .14, D2 * .58, '#ffffff', { b: .06, ao: 0 }); if (i === 6) m.box(0, 2.98, -(d - .3) / 4, w - .5, .16, (d - .3) / 2 - .2, '#ffffff', { b: .06, ao: 0 }); } m.pop();
  });
  return { geo: m.geo() };
};
function stein(m, x, z, s, r) { m.ball(x, .05, z, s, '#aaa4b8', { s: 6, t: 4, sy: .7, sx: .9 + r() * .4, top: '#d6d1e0' }); }
function krater(m, x, z, s) { m.torus(x, .01, z, s, s * .28, '#d6d1e0', { s: 14, q: 5, sy: .55 }); m.cyl(x, 0, z, s * .8, s * .8, .02, '#8f889e', { s: 12, b: 0 }); }
function strandkorb(m, c) { m.box(0, 0, 0, .8, .32, .6, C.hholz, { b: .03 }); m.box(0, .32, -.2, .8, .7, .14, C.hholz, { b: .04, ao: 0 }).box(0, .95, .02, .84, .1, .56, C.hholz, { b: .04, ao: 0 }); for (const s of [-1, 1]) m.box(s * .38, .32, .0, .08, .64, .5, C.hholz, { b: .02, ao: 0 }); for (let i = 0; i < 4; i++) m.box(-.255 + i * .17, .32, .05, .17, .08, .42, i % 2 ? C.weiss : c, FL).box(-.255 + i * .17, .4, -.12, .17, .5, .04, i % 2 ? C.weiss : c, FL); }
function litfass(m, x, z) { m.cyl(x, 0, z, .52, .5, .16, C.beton, { s: 16 }).cyl(x, .16, z, .44, .44, 1.35, '#fff3d8', { s: 16, ao: 0 }).cyl(x, 1.5, z, .54, .5, .1, C.dgruen, { s: 16, ao: 0 }).ball(x, 1.58, z, .46, C.dgruen, { s: 14, t: 4, half: 1, sy: .5 }); for (let i = 0; i < 5; i++) { const a = i * T2 / 5; m.quad(x + sin(a) * .452, .86, z + cos(a) * .452, .46, .64, { uv: i % 2 ? 'poster' : 'poster2', ry: a }); } }
function kiosk(m, x, z) { m.push(x, 0, z, PI); m.box(0, 0, 0, 2.0, 1.4, 1.1, C.rot); m.box(0, .62, .56, 1.5, .62, .03, '#fff0c8', { b: 0, ...L(1, 4) }); m.box(0, .56, .66, 1.6, .06, .24, C.weiss, N); m.box(0, 1.4, .1, 2.3, .12, 1.5, C.weiss, N); m.box(0, 1.52, .5, 1.3, .36, .08, C.tinte, N); m.quad(0, 1.7, .545, .86, .33, { uv: 'h_kiosk', ...L(1) }); for (let i = 0; i < 6; i++) m.box(-.6 + i * .24, .62, .6, .16, .2, .05, [C.gelb, C.blau, C.pink, C.weiss, C.orange, C.mint][i], FL); m.pop(); }
function bankchen(m) { for (const x of [-.5, .5]) m.box(x, 0, 0, .08, .28, .36, C.dunkel); for (let i = 0; i < 3; i++) m.box(0, .28, -.12 + i * .12, 1.3, .04, .1, C.holz, N); m.box(0, .44, .2, 1.3, .2, .04, C.holz, N); }

/* =====================================================================
   Halle: Böden, Wände, Eingang. grid kommt aus der Simulation.
   ===================================================================== */
G.buildHall = function (sim, city, name) {
  const th = G.THEMES[city], m = new Mold(), g = sim.grid, X = G.GX, Z = G.GZ, floors = [], WH = 1.12, TH = .16;
  const zone = (x, z) => x < 0 || z < 0 || x >= X || z >= Z ? 0 : g.zone[z * X + x];
  sim.s.plots.forEach(i => { const p = G.PLOTS[i], [x, z, w, d] = p.r; floors.push({ x, z, w, d, i, hof: p.k === 'p' }); });
  /* Wandstücke zusammenfassen: gleiche Richtung, gleiche Art */
  const runs = [];
  const scan = (vert) => {
    const A = vert ? X + 1 : Z + 1, B = vert ? Z : X;
    for (let a = 0; a < A; a++) { let st = -1, kind = 0; for (let b = 0; b <= B; b++) {
      let k = 0; if (b < B) { const p = vert ? zone(a - 1, b) : zone(b, a - 1), q = vert ? zone(a, b) : zone(b, a), P = p === 3 ? 0 : p, Q = q === 3 ? 0 : q; if (P !== Q && !sim.isDoor(vert, a, b)) k = P === 1 || Q === 1 ? 1 : 2; }
      if (k !== kind) { if (kind) runs.push({ vert, a, s: st, e: b, kind }); st = b; kind = k; } } }
  };
  scan(true); scan(false);
  for (const w of runs) {
    const len = w.e - w.s, mid = (w.s + w.e) / 2, x = w.vert ? w.a : mid, z = w.vert ? mid : w.a;
    if (w.kind === 1) {
      const ww = w.vert ? TH : len + TH, dd = w.vert ? len + TH : TH;
      m.box(x, 0, z, ww, .24, dd, '#6a4a6e', { b: .015 }); m.box(x, .24, z, ww, WH - .24, dd, th.wand, { b: 0, ao: 0 }); m.box(x, WH, z, ww + .05, .075, dd + .05, th.kante, { b: .025, ao: 0 });
      /* helle Innenseite */
      const inn = w.vert ? (zone(w.a - 1, w.s) === 1 ? -1 : 1) : (zone(w.s, w.a - 1) === 1 ? -1 : 1);
      m.box(x + (w.vert ? inn * (TH / 2 + .005) : 0), .24, z + (w.vert ? 0 : inn * (TH / 2 + .005)), w.vert ? .012 : len - .02, WH - .24, w.vert ? len - .02 : .012, th.wandIn, FL);
      /* Fenster zur Straße */
      if (!w.vert && inn < 0 && w.a === 40) for (let b = w.s + 1; b < w.e - .5; b += 2) { m.box(b + .5, .4, z + TH / 2 + .02, 1.5, .56, .04, C.weiss, FL).box(b + .5, .44, z + TH / 2 + .03, 1.4, .48, .04, '#a9d4e2', { ...FL, g: 1.2, fx: 4 }); }
      else for (let b = w.s + 1.2; b < w.e - 1; b += 3.4) { const px = w.vert ? x + inn * (TH / 2 + .02) : b + .5, pz = w.vert ? b + .5 : z + inn * (TH / 2 + .02); m.quad(px, .7, pz, .48, .66, { uv: Math.round(b * 7) % 2 ? 'poster' : 'poster2', ry: w.vert ? inn * PI / 2 : inn > 0 ? 0 : PI }); }
      /* Lichtleiste */
      m.box(x + (w.vert ? inn * (TH / 2 + .02) : 0), WH - .1, z + (w.vert ? 0 : inn * (TH / 2 + .02)), w.vert ? .03 : len - .06, .035, w.vert ? len - .06 : .03, '#ff8ad0', { b: 0, ...L(1.2, 5) });
    } else { const n = Math.max(1, Math.round(len)); for (let i = 0; i <= n; i++) { const q = w.s + len * i / n; m.box(w.vert ? x : q, 0, w.vert ? q : z, .1, .56, .1, C.weiss, { b: .02 }); } for (const y of [.2, .42]) m.box(x, y, z, w.vert ? .05 : len, .06, w.vert ? len : .05, C.weiss, { b: .01, ao: 0 }); }
  }
  /* Sicherungskasten an der Rückwand des ersten Ladens */
  { const [fx, fz] = [G.FUSE[0], 32.09]; m.box(fx, .3, fz + .06, .5, .66, .14, '#c9ccd6', { b: .025, ao: 0 }).box(fx, .36, fz + .135, .42, .54, .02, C.gelb, { b: .008, ao: 0 }); m.push(fx, .63, fz + .15, 0, 0, -.35); m.box(.03, 0, 0, .07, .17, .012, C.tinte, FL).box(-.03, -.15, 0, .07, .17, .012, C.tinte, FL); m.pop(); }
  /* Durchgänge und Eingang */
  for (const d of sim.doors()) { const x = d.vert ? d.a : (d.b0 + d.b1) / 2, z = d.vert ? (d.b0 + d.b1) / 2 : d.a, l = d.b1 - d.b0; if (d.main) continue; m.box(x, .0, z, d.vert ? .5 : l, .066, d.vert ? l : .5, C.gelb, { b: .01, ao: 0 }); for (const q of [d.b0, d.b1]) m.box(d.vert ? x : q, 0, d.vert ? q : z, .24, 1.7, .24, C.tinte, { b: .03 }); m.box(x, 1.7, z, d.vert ? .24 : l + .24, .2, d.vert ? l + .24 : .24, C.tinte, { b: .03, ao: 0 }); m.box(x, 1.74, z, d.vert ? .27 : l, .1, d.vert ? l : .27, '#ffd23f', { b: .01, ...L(1.4, 3) }); }
  const e = G.DOOR; m.box(e.x + 1, .0, 40.5, 2.0, .085, 1.0, C.rot, { b: .01, ao: 0 });
  for (const s of [0, 2]) { m.box(e.x + s, 0, 40, .28, 1.62, .3, C.tinte, { b: .03 }); m.box(e.x + s, .3, 40.155, .1, 1.1, .02, '#ffd23f', { b: .005, ...L(1.4, 3) }); }
  /* Schild: nach hinten geneigt, damit man es von oben lesen kann */
  m.push(e.x + 1, 1.5, 40.14, 0, -.42); m.box(0, 0, 0, 4.2, .86, .16, C.tinte, { b: .04, ao: 0, bottom: 1 }); m.box(0, -.06, .02, 4.36, .1, .26, C.weiss, { b: .03, ao: 0, bottom: 1 }).box(0, .84, .02, 4.36, .1, .26, C.weiss, { b: .03, ao: 0 }); for (const s of [-1, 1]) m.box(s * 2.13, -.06, .02, .1, 1.0, .26, C.weiss, { b: .03, ao: 0 });
  for (let i = 0; i < 16; i++) for (const y of [-.01, .89]) m.ball(-2.1 + i * .28, y, .15, .05, '#ffe6a8', { s: 6, t: 4, g: 1.6, fx: 3 }); m.pop();
  return { geo: m.geo(), floors };
};
G.TB = { baum, strauch, fenster, laterne, HAUS, berg, stein, krater, strandkorb, litfass, kiosk, bankchen, schaf, gleis, wagen };
G.FUSE = [19.2, 32.4];
G.DOOR = { x: 22, z: 40 };   // Eingang: Felder x=22 und 23 in der Südwand
})();
