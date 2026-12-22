/* =====================================================================
   GROSCHENGRAB · models2.js
   Geräte der sechs Städte, Großprojekte, Baustellen und die sichtbaren
   Umbauten alle zehn Stufen.
   ===================================================================== */
(function () {
'use strict';
const G = globalThis.G, C = G.C, X = G.MODELS, T = G.T, PI = Math.PI, T2 = PI * 2;
const { joystick, knopf, muenz, birnen, linie, mix, cl, ss, P, L, band } = G.MK;
const sin = Math.sin, cos = Math.cos, abs = Math.abs, min = Math.min, max = Math.max, floor = Math.floor;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const PA = { ...P, ao: 0 }, A0 = { ao: 0 };
const kreis = (n, r, y, cx = 0, cz = 0, a0 = 0) => Array.from({ length: n }, (_, i) => { const a = a0 + i * T2 / n; return [cx + cos(a) * r, y, cz + sin(a) * r]; });
/* aufrecht stehende Scheibe, Achse nach vorn */
const scheibe = (m, x, y, z, r, d, col, o) => { m.push(x, y, z, 0, PI / 2); m.cyl(0, -d / 2, 0, r, r, d, col, { s: 24, ...o }); m.pop(); };
const zaun = (m, x0, z0, x1, z1, h = .55, c = C.messing, n) => { const l = Math.hypot(x1 - x0, z1 - z0); n = n || max(1, Math.round(l / 1.1)); for (let i = 0; i <= n; i++) { const q = i / n; m.rod([mix(x0, x1, q), .05, mix(z0, z1, q)], [mix(x0, x1, q), h, mix(z0, z1, q)], .025, c, { s: 5 }); } for (const y of [h, h * .55]) m.rod([x0, y, z0], [x1, y, z1], .02, c, { s: 5 }); };
const leute = (m, x, y, z, hemd, haar, o = {}) => { m.push(x, y, z, o.ry || 0); m.box(0, 0, 0, .3, .44, .2, hemd, { b: .06, ao: 0 }).ball(0, .6, 0, .15, o.haut || C.haut, { s: 10, t: 7 }); if (haar) m.ball(0, .65, -.022, .16, haar, { s: 10, t: 6, half: 1 }); for (const s of [-1, 1]) m.rod([s * .17, .38, 0], [s * .2, .14, .18], .042, hemd, { s: 6 }); m.pop(); };

/* ================= Seebad ================= */
X.muschel = {
  tints: ['#1aa6a0', '#1d56d8', '#f2679b'], pool: ['#8fe4ff', 1],
  build(m) {
    m.box(0, 0, 0, .9, .62, .86, '#ffffff', P); m.box(0, .6, .02, .82, .05, .78, '#ffe9b0', L(.35));
    for (const s of [-1, 1]) { m.box(s * .42, .6, 0, .06, .62, .86, '#ffffff', PA); }
    m.box(0, .6, -.4, .86, .66, .06, '#ffffff', PA); m.quad(0, .93, -.365, .74, .5, { col: '#bdf2ff', ...L(.6) });
    m.box(0, 1.2, 0, .94, .14, .9, '#ffffff', PA);
    // Jakobsmuschel als Krone
    m.push(0, 1.3, .3, 0, -.15); for (let i = 0; i < 7; i++) { const a = (i - 3) * .27; m.push(0, 0, 0, 0, 0, -a); m.ball(0, .2, 0, .085, i % 2 ? '#ffd9c2' : '#ff9e86', { s: 8, t: 6, sy: 2.5, sz: .5, g: .5, fx: 1 }); m.pop(); } m.box(0, -.03, 0, .3, .08, .1, '#ff9e86', { b: .03, ao: 0 }); m.pop();
    const r = G.seeded(12); for (let i = 0; i < 26; i++) m.cyl(-.32 + r() * .64, .655 + r() * .03, .02 + r() * .32, .04, .04, .014, i % 5 ? C.gold : '#ffd9c2', { s: 7, b: .003, ao: 0 });
    m.box(0, .53, .46, .7, .06, .14, C.dunkel); for (const x of [-.2, 0, .2]) m.box(x, .585, .47, .1, .02, .04, C.gold, { b: .006, ...L(.8, 5) });
    muenz(m, 0, .1, .435); birnen(m, [...linie([-.4, 1.27, .46], [.4, 1.27, .46], 7)], .034);
  },
  glass(m) { m.quad(0, .92, .425, .8, .56, { col: '#dff4ff' }); },
  parts: [{ n: 1, build(m) { m.box(0, 0, 0, .74, .07, .34, C.messing, { b: .015, ao: 0, bottom: 1 }); const r = G.seeded(4); for (let i = 0; i < 12; i++) m.cyl(-.3 + r() * .6, .07, -.1 + r() * .22, .04, .04, .014, C.gold, { s: 7, b: .003, ao: 0 }); }, upd(o, t, it) { o.set(0, .655, -.17 + sin(t * (it.on ? 2.1 : .8) + it.seed * 6) * .08); } }],
};

X.spritz = {
  tints: ['#e3342b', '#1d56d8', '#0f7f86'], pool: ['#ffe0a0', 1.1],
  build(m) {
    m.box(0, 0, 0, 2.94, .08, 1.94, C.hholz, { top: '#e8c391' });
    m.box(0, .08, -.86, 2.9, 1.7, .12, '#ffffff', PA); for (const s of [-1, 1]) m.box(s * 1.42, .08, -.1, .1, 1.72, 1.6, '#ffffff', PA);
    m.box(0, .08, .42, 2.8, .52, .22, C.weiss, A0); m.box(0, .6, .42, 2.9, .06, .32, C.hholz, A0); for (let i = 0; i < 9; i++) m.box(-1.28 + i * .32, .1, .535, .16, .48, .02, C.rot, { b: .006, ao: 0 });
    for (let i = 0; i < 4; i++) { const x = -1.05 + i * .7; m.rod([x, .64, .42], [x, .76, .4], .03, C.stahl).rod([x, .78, .5], [x, .8, .2], .04, ['#ff5a4a', '#ffd23f', '#59c9e0', '#8fd069'][i], { s: 7 }); m.box(x, .08, -.66, .4, .62, .3, C.gelb, A0); m.rod([x, 1.2, -.78], [x, 1.62, -.78], .05, '#ffffff', { s: 7, g: .4 }); }
    for (let i = 0; i < 10; i++) { m.push(-1.35 + i * .3, 1.84, .02, 0, .3); m.box(0, 0, 0, .3, .05, 1.85, i % 2 ? '#ffffff' : '#1d9fd8', { b: .012, ao: 0 }); m.cyl(0, -.12, .92, .15, .15, .13, i % 2 ? '#ffffff' : '#1d9fd8', { s: 8, b: .01, ao: 0 }); m.pop(); }
    birnen(m, linie([-1.4, 1.63, .95], [1.4, 1.63, .95], 12), .045);
  },
  parts: [
    { n: 4, build(m) { m.ball(0, .2, 0, .19, '#ffe3cf', { s: 12, t: 8 }).ball(0, .2, .18, .05, C.rot, { s: 8, t: 6, g: .3 }); for (const s of [-1, 1]) m.ball(s * .18, .3, -.02, .1, C.orange, { s: 7, t: 5 }).ball(s * .075, .27, .155, .028, C.tinte, { s: 6, t: 4 }); m.cyl(0, .06, .16, .06, .06, .03, '#7a1e26', { s: 8, ao: 0 }); m.cyl(0, .36, 0, .12, .0, .26, '#ffffff', { ...P, s: 10 }); }, tint: k => ['#1d56d8', '#e3342b', '#0f7f86', '#7a3fb3'][k], upd(o, t, it, k) { o.set(-1.05 + k * .7, .7, -.62, it.on > k ? sin(t * 5 + k * 2) * .35 : 0, 1, it.on > k ? 1 + abs(sin(t * 9 + k)) * .06 : 1, 1); } },
    { n: 16, build(m) { m.ball(0, 0, 0, .032, '#bff0ff', { s: 5, t: 4, ...L(.7) }); }, upd(o, t, it, k) { const w = k >> 2; if (it.on <= w) return o.hide(); const c = (t * 2.2 + (k & 3) * .25) % 1; o.set(-1.05 + w * .7, .8 + sin(c * PI) * .16, mix(.2, -.42, c)); } },
    { n: 4, build(m) { m.ball(0, .13, 0, .13, '#ffffff', { ...P, s: 10, t: 7, g: .3 }); }, tint: k => ['#ff5a4a', '#ffd23f', '#59c9e0', '#8fd069'][k], upd(o, t, it, k) { const c = it.on > k ? ((t * .19 + k * .13 + it.seed) % 1) : .1, s = .5 + c * .9; o.set(-1.05 + k * .7, 1.2 + c * .34, -.74, 0, s); } },
  ],
};

X.welle = {
  tints: ['#ffc83d', '#f2679b', '#e3342b'], pool: ['#7ae0ff', 1.4],
  build(m) {
    m.box(0, 0, 0, 2.94, .22, 1.94, '#ffffff', P);
    const N = 12; for (let i = 0; i < N; i++) { const q = i / (N - 1), z = mix(.86, -.86, q), y = .2 + Math.pow(q, 2.2) * 1.15; m.box(0, y - .06, z, 2.7, .1 + q * .2, .17, i % 2 ? '#2f9fe0' : '#45b4ee', { b: .02, ao: 0, g: .18 }); }
    m.tube(Array.from({ length: 11 }, (_, i) => [-1.35 + i * .27, 1.42 + sin(i * 1.7) * .05, -.86 + cos(i * 2.3) * .04]), .11, '#ffffff', { s: 7, g: .3 });
    for (const s of [-1, 1]) { m.box(s * 1.42, .2, 0, .08, .22, 1.9, '#ffffff', PA); m.box(s * 1.42, .2, -.7, .08, 1.3, .5, '#ffffff', PA); }
    m.box(0, 1.5, -.9, 1.5, .3, .1, C.tinte, A0); m.quad(0, 1.65, -.845, 1.25, .26, { uv: 'm_welle', ...L(1.3) });
    birnen(m, linie([-1.38, .45, .9], [1.38, .45, .9], 11), .035, '#bff0ff');
  },
  parts: [
    { n: 2, build(m) { m.ball(0, 0, 0, .24, '#ffffff', { ...P, s: 12, t: 6, sx: 2.0, sy: .16, sz: .8, g: .1 }); m.box(0, .03, 0, .6, .01, .03, C.weiss, { b: .003, ao: 0 }); }, tint: k => ['#ffc83d', '#ff5d8f'][k], upd(o, t, it, k) { const a = it.on > k; o.set((k ? .72 : -.72) + (a ? sin(t * 1.3 + k) * .12 : 0), .4 + (a ? sin(t * 2.7 + k) * .05 : 0), a ? sin(t * .9 + k * 2) * .14 : .25, a ? sin(t * 1.1 + k) * .3 : 0, 1, 1, 1, a ? sin(t * 2.2) * .12 : .12, a ? sin(t * 2.7) * .1 : 0); } },
    { n: 14, build(m) { m.ball(0, 0, 0, .045, '#eafaff', { s: 5, t: 4, g: .4 }); }, upd(o, t, it, k) { const c = (t * .9 + k * .37) % 1; o.set(-1.2 + (k * .61 % 1) * 2.4, 1.36 + sin(c * PI) * .16 - c * .9, mix(-.7, .5, c), 0, 1 - c * .5); } },
  ],
  seat(o, t, it, i) { o.x = (i ? .72 : -.72) + sin(t * 1.3 + i) * .12; o.y = .45 + sin(t * 2.7 + i) * .05; o.z = sin(t * .9 + i * 2) * .14; o.ry = PI / 2 + sin(t * 1.1 + i) * .3; },
};

const FISCH = ['#ff8a3d', '#ffd23f', '#7ae0ff', '#ff5d8f', '#c7a6ff', '#8fd069'];
X.aqua = {
  tints: ['#1d56d8', '#0f7f86', '#7a3fb3'], pool: ['#59c9ff', 1.7],
  build(m) {
    m.box(0, 0, 0, 5.96, .06, 6.96, '#1f3a63', { top: '#2b5287' });
    m.box(0, .06, -1.85, 5.6, .42, 3.0, '#ffffff', PA); m.box(0, .46, -1.85, 5.4, .06, 2.8, '#ecd09a', { ao: 0, g: .2 });
    m.box(0, .46, -3.26, 5.5, 1.85, .1, '#1470b8', { ao: 0, g: .55 });
    m.box(0, 2.24, -1.85, 5.6, .2, 3.0, '#ffffff', PA); for (const x of [-2.72, 2.72]) for (const z of [-3.24, -.46]) m.box(x, .46, z, .14, 1.8, .14, '#ffffff', PA);
    const r = G.seeded(21); for (let i = 0; i < 9; i++) { const x = -2.4 + i * .6, h = .5 + r() * .8, z = -2.9 + r() * .7; m.tube([[x, .5, z], [x + .08, .5 + h * .4, z], [x - .06, .5 + h * .75, z], [x + .05, .5 + h, z]], .04, i % 2 ? '#3fae5a' : '#6fd069', { s: 5, g: .2 }); }
    for (const [x, z, s, c] of [[-2, -1, .3, '#ff7a86'], [-.7, -1.2, .22, '#ffb24d'], [1.0, -.95, .28, '#c7a6ff'], [2.1, -1.4, .34, '#ff7a86'], [.2, -2.4, .4, '#8a7a90']]) { m.ball(x, .5, z, s, c, { s: 9, t: 6, half: 1, g: .25 }); m.ball(x + s * .8, .5, z + .1, s * .6, c, { s: 8, t: 5, half: 1, g: .25 }); }
    // Schatztruhe
    m.box(-1.35, .5, -1.7, .5, .26, .32, C.dholz, A0); m.push(-1.35, .76, -1.86, 0, -.7); m.box(0, 0, .16, .5, .12, .32, C.dholz, A0); m.pop(); m.box(-1.35, .74, -1.7, .42, .06, .24, C.gold, { ao: 0, g: .6 });
    zaun(m, -2.6, .25, 2.6, .25, .5, C.stahl);
    for (const x of [-2.2, 0, 2.2]) m.box(x, .06, 3.1, 1.3, .24, .4, C.hholz, A0);
    m.box(0, 2.42, -.4, 3.0, .5, .14, C.tinte, A0); m.quad(0, 2.67, -.325, 2.3, .44, { uv: 'm_aqua', ...L(1.3) });
  },
  glass(m) { m.quad(0, 1.35, -.42, 5.4, 1.75, { col: '#9fe0ff' }); for (const s of [-1, 1]) m.quad(s * 2.76, 1.35, -1.85, 2.7, 1.75, { ry: s * PI / 2, col: '#9fe0ff' }); },
  parts: [
    { n: 12, build(m) { m.ball(0, 0, 0, .12, '#ffffff', { ...P, s: 9, t: 6, sx: .55, sz: 1.5, g: .35 }); m.push(0, 0, -.2); m.box(0, -.09, -.06, .025, .18, .14, '#ffffff', { ...P, b: .01, g: .35, ao: 0 }); m.pop(); m.box(0, .06, 0, .02, .1, .12, '#ffffff', { ...P, b: .008, ao: 0 }); for (const s of [-1, 1]) m.ball(s * .055, .03, .12, .022, C.tinte, { s: 5, t: 4 }); }, tint: k => FISCH[k % 6],
      upd(o, t, it, k) { const w = .25 + (k % 5) * .06, a = t * w * (k % 2 ? 1 : -1) + k * 1.9 + it.seed * 6, R = 1.0 + (k % 4) * .42, x = cos(a) * R * 1.05, z = -1.85 + sin(a) * (.45 + (k % 3) * .18), b = a + (k % 2 ? .05 : -.05); o.set(x, .95 + (k % 6) * .2 + sin(t * .7 + k) * .06, z, Math.atan2(cos(b) * R * 1.05 - x, -1.85 + sin(b) * (.45 + (k % 3) * .18) - z), .8 + (k % 3) * .25); } },
    { n: 1, build(m) { m.ball(0, 0, 0, .26, '#7f93a8', { s: 12, t: 8, sx: .75, sy: .8, sz: 2.5 }); m.ball(0, -.07, .06, .22, '#e8eef4', { s: 10, t: 6, sx: .72, sy: .7, sz: 2.3 }); m.push(0, .16, 0, 0, -.5); m.box(0, 0, 0, .04, .3, .18, '#7f93a8', { b: .015, ao: 0 }); m.pop(); m.box(0, -.16, -.68, .04, .42, .16, '#7f93a8', { b: .015, ao: 0 }); for (const s of [-1, 1]) { m.push(s * .2, -.06, .15, 0, 0, -s * .4); m.box(s * .16, 0, 0, .34, .03, .16, '#7f93a8', { b: .01, ao: 0 }); m.pop(); m.ball(s * .15, .05, .46, .03, C.tinte, { s: 6, t: 4 }); } }, upd(o, t, it) { const a = t * .32 + it.seed * 6; o.set(cos(a) * 1.9, 1.45 + sin(t * .5) * .16, -1.85 + sin(a) * .72, Math.atan2(-sin(a) * 1.9, cos(a) * .72), 1, 1, 1, 0, sin(t * 1.6) * .08); } },
    { n: 14, build(m) { m.ball(0, 0, 0, .035, '#dff6ff', { s: 5, t: 4, g: .5 }); }, upd(o, t, it, k) { const c = (t * .33 + k * .173) % 1; o.set(-1.35 + sin(k * 5 + t * 1.5) * .1 + (k % 3 - 1) * 1.5, .8 + c * 1.35, -1.7 - (k % 2) * .8, 0, .6 + c * .7); } },
  ],
};

/* Rundkurs mit weichen Ecken; u 0..1 → x, z, Richtung */
const oval = (u, a, b, p = .62) => { const f = v => { const c = cos(v * T2), s = sin(v * T2); return [Math.sign(c) * Math.pow(abs(c), p) * a, Math.sign(s) * Math.pow(abs(s), p) * b]; }, q = f(u), r = f(u + .01); return [q[0], q[1], Math.atan2(r[0] - q[0], r[1] - q[1])]; };
const see = (o, t, it, k) => { const q = oval(((t * .028 + k * .25 + it.seed) % 1), 2.75, 1.7, .8); o.set(q[0], .16 + sin(t * 1.4 + k * 2) * .025, q[1], q[2], 1, 1, 1, sin(t * 1.1 + k) * .03, sin(t * 1.3 + k * 3) * .04); return q; };
X.tret = {
  tints: ['#ffffff'], pool: ['#8fe4ff', .9],
  build(m) {
    m.box(0, 0, 0, 7.96, .05, 5.96, '#5b9a46', { top: '#79ba55' });
    m.cyl(0, .05, 0, 1, 1, .03, '#ecd09a', { s: 4, b: 0 }); const pts = Array.from({ length: 60 }, (_, i) => { const q = oval(i / 60, 3.75, 2.7, .75); return V(q[0], 0, q[1]); });
    const fl = (y, s, c, g) => { const k = m.col(c).clone(), w = G.atlas.white, M0 = m.vert(0, y, 0, 0, 1, 0, k.r, k.g, k.b, ...w, { g }), I = pts.map(p => m.vert(p.x * s, y, p.z * s, 0, 1, 0, k.r, k.g, k.b, ...w, { g })); I.forEach((a, i) => m.tri(M0, a, I[(i + 1) % I.length])); };
    fl(.085, 1.03, '#ecd09a', 0); fl(.1, .97, '#3fa9dc', .15); fl(.105, .8, '#54bdec', .2);
    m.cyl(0, .06, 0, .85, .55, .22, '#79ba55', { s: 16, ao: 0 }); m.cyl(.1, .25, 0, .08, .06, .9, C.dholz, { s: 7, ao: 0 }); for (const [a, b, c, s] of [[.1, 1.3, 0, .5], [-.22, 1.1, .12, .34], [.42, 1.12, -.1, .36]]) m.ball(a, b, c, s, C.gruen, { s: 9, t: 7 });
    const r = G.seeded(3); for (const a of [.4, 1.1, 2.2, 2.9, 3.8, 4.9, 5.7]) { const q = oval(a / T2, 3.35, 2.35, .75); for (let i = 0; i < 4; i++) m.rod([q[0] + r() * .2, .08, q[1] + r() * .2], [q[0] + r() * .3, .5 + r() * .2, q[1] + r() * .25], .018, '#3f8a45', { s: 4 }); m.ball(q[0] + .3, .12, q[1] + .2, .12, '#6fd069', { s: 8, t: 4, sy: .2 }).ball(q[0] + .3, .16, q[1] + .2, .05, '#ff9ad0', { s: 6, t: 4 }); }
    m.box(-1.6, .1, 2.62, 1.0, .1, .7, C.hholz, A0).box(-1.6, .1, 2.0, .7, .08, .9, C.hholz, A0); for (const x of [-1.9, -1.3]) m.rod([x, .05, 1.6], [x, .5, 1.6], .05, C.dholz, { s: 6 });
    m.box(2.6, .05, 2.7, 1.1, .8, .46, C.weiss); m.box(2.6, .85, 2.7, 1.3, .1, .62, C.rot, A0); m.quad(2.6, .52, 2.935, .8, .3, { uv: 'm_tret', ...L(.8) });
  },
  parts: [{ n: 4, build(m) {
    m.ball(0, .06, 0, .4, '#fbf7f0', { s: 14, t: 8, sx: .95, sy: .5, sz: 1.45 }); m.box(0, .14, -.02, .5, .1, .62, C.dunkel, { b: .03, ao: 0 });
    m.tube([[0, .18, .48], [0, .48, .62], [0, .74, .56], [0, .84, .64], [0, .78, .76]], .065, '#fbf7f0', { s: 7 }); m.ball(0, .8, .7, .09, '#fbf7f0', { s: 8, t: 6 }).cyl(0, .74, .8, .03, .03, .05, C.orange, { s: 6, ao: 0 }); m.push(0, .76, .78, 0, PI / 2); m.cyl(0, 0, 0, .035, .005, .12, C.orange, { s: 6 }); m.pop();
    for (const s of [-1, 1]) { m.ball(s * .34, .2, -.1, .2, '#ffffff', { s: 9, t: 6, sx: .35, sy: .8, sz: 1.6 }); m.ball(s * .05, .83, .74, .016, C.tinte, { s: 5, t: 4 }); }
    m.box(0, .22, -.36, .56, .3, .07, '#ffffff', { ...P, b: .03, ao: 0 });
  }, tint: k => ['#f2679b', '#1d56d8', '#ffc83d', '#1aa6a0'][k], upd(o, t, it, k) { see(o, t, it, k); } }],
  seat(o, t, it, i) { see(o, t, it, i >> 1); const s = i & 1 ? .14 : -.14, a = o.ry; o.x += cos(a) * s; o.z -= sin(a) * s; o.x -= sin(a) * .1; o.z -= cos(a) * .1; o.y += .06; o.rx = o.rz = 0; o.sx = o.sy = o.sz = .92; },
};

/* ================= Kleinstadt ================= */
X.kicker = {
  tints: ['#0f7f86', '#a5212a', '#1d56d8'], pool: ['#fff0c0', 1],
  build(m) {
    for (const x of [-.34, .34]) for (const z of [-.72, .72]) m.box(x, 0, z, .12, .56, .12, C.dunkel);
    m.box(0, .5, 0, .84, .3, 1.74, '#ffffff', PA); m.box(0, .74, 0, .72, .03, 1.6, '#3fae5a', { b: .005, ao: 0, g: .2 }); m.box(0, .775, 0, .72, .004, .02, '#fff', { b: 0, ao: 0 });
    for (const s of [-1, 1]) { m.box(s * .4, .78, 0, .06, .08, 1.74, C.hholz, A0); m.box(0, .78, s * .85, .84, .08, .06, C.hholz, A0); m.box(0, .72, s * .79, .22, .1, .04, C.tinte, A0); }
    m.torus(0, .775, 0, .12, .006, '#fff', { s: 14, q: 4 });
  },
  parts: [{ n: 8, build(m) { m.rod([-.62, 0, 0], [.62, 0, 0], .012, C.stahl); m.rod([.5, 0, 0], [.64, 0, 0], .028, C.tinte, { s: 7 }); for (let i = 0; i < 3; i++) { const x = -.22 + i * .22; m.box(x, -.1, 0, .05, .16, .035, '#ffffff', { ...P, b: .01, ao: 0, bottom: 1 }).ball(x, .08, 0, .03, C.haut, { s: 6, t: 4 }); } }, tint: k => [0, 1, 3, 6].includes(k) ? '#e3342b' : '#1d56d8', upd(o, t, it, k) { const l = [0, 1, 3, 6].includes(k), a = it.on ? sin(t * (3 + k % 3) + k * 2 + it.seed) : 0; o.set(a * .06, .87, -.65 + k * .186, l ? PI : 0, 1, 1, 1, it.on ? a * 1.1 : 0); } },
    { n: 1, build(m) { m.ball(0, 0, 0, .03, '#fff', { s: 7, t: 5, g: .3 }); }, upd(o, t, it) { o.set(it.on ? sin(t * 2.3) * .28 : 0, .79, it.on ? sin(t * 1.37 + 1) * .7 : 0); } }],
};
X.boxer = {
  tints: ['#e3342b', '#1d56d8', '#f58024'], pool: ['#ff9a8a', 1.1],
  build(m) {
    m.box(0, 0, 0, .86, .2, .86, C.dunkel); m.box(0, .18, -.2, .72, 1.5, .42, '#ffffff', PA); m.box(0, 1.66, -.06, .78, .3, .72, '#ffffff', PA);
    m.box(0, 1.08, .02, .56, .3, .03, C.tinte, { b: .01, ao: 0 }); m.quad(0, 1.23, .04, .5, .24, { uv: 'm_boxer', g: 1.3, fx: 5 });
    m.box(0, .3, .02, .5, .5, .03, C.gelb, { b: .01, ao: 0 }); m.push(0, .55, .04); m.ball(-.02, 0, 0, .13, C.rot, { s: 10, t: 6, sz: .3 }).box(.1, -.06, 0, .1, .14, .05, C.rot, { b: .03, ao: 0 }).box(-.03, -.2, 0, .16, .1, .05, '#fff', { b: .02, ao: 0 }); m.pop();
    m.quad(0, 1.81, .305, .66, .22, { uv: 'm_wumms', ...L(1.2) }); birnen(m, [...linie([-.36, .3, .03], [-.36, 1.5, .03], 7), ...linie([.36, .3, .03], [.36, 1.5, .03], 7)], .032); muenz(m, .24, .2, .03);
  },
  parts: [{ n: 1, build(m) { m.rod([0, 0, 0], [0, -.2, 0], .02, C.stahl); m.ball(0, -.38, 0, .16, C.rot, { s: 14, t: 9, sy: 1.35 }).torus(0, -.38, 0, .158, .012, '#ffffff', { s: 16, q: 4 }); }, upd(o, t, it) { const c = ((t * .62 + it.seed) % 1), a = it.on && c > .5 ? -Math.exp(-(c - .5) * 7) * 1.35 * cos((c - .5) * 18) : 0; o.set(0, 1.66, .24, 0, 1, 1, 1, a); } }],
};

/* ================= Skiort ================= */
X.ski = {
  tints: ['#1d56d8', '#e3342b', '#1aa6a0'], pool: ['#bfe6ff', 1.2],
  build(m) {
    m.box(0, 0, 0, 2.94, .1, 1.94, C.dunkel, { top: '#e9f3fb' }); m.box(0, .1, -.84, 2.9, 1.62, .16, '#ffffff', PA); m.quad(0, .98, -.755, 2.6, 1.18, { uv: 's_ski', g: 1.05, fx: 2 });
    m.box(0, 1.62, -.8, 1.5, .3, .2, C.tinte, A0); m.quad(0, 1.77, -.695, 1.2, .26, { uv: 'm_ski', ...L(1.2) });
    for (const x of [-.7, .7]) { m.box(x, .1, .25, .9, .07, 1.1, C.stahl, A0); m.torus(x, .17, .25, .32, .02, C.stahl, { s: 16, q: 4 }); for (const s of [-1, 1]) m.rod([x + s * .44, .1, -.3], [x + s * .4, .74, .0], .022, C.stahl); m.rod([x - .4, .74, 0], [x + .4, .74, 0], .025, C.rot); }
    for (const s of [-1, 1]) { m.ball(s * 1.32, .1, .8, .2, '#ffffff', { s: 9, t: 5, half: 1 }).ball(s * 1.12, .1, .88, .13, '#ffffff', { s: 8, t: 4, half: 1 }); }
  },
  parts: [{ n: 2, build(m) { for (const s of [-1, 1]) { m.box(s * .11, 0, 0, .085, .025, 1.05, '#ffffff', { ...P, b: .01, ao: 0, bottom: 1 }); m.push(s * .11, .012, .52, 0, -.5); m.box(0, 0, .07, .085, .022, .16, '#ffffff', { ...P, b: .01, ao: 0 }); m.pop(); } }, tint: k => ['#ffc83d', '#f2679b'][k], upd(o, t, it, k) { const a = it.on > k ? sin(t * 2.1 + k) : 0; o.set((k ? .7 : -.7) + a * .12, .2, .3, PI + a * .28, 1, 1, 1, 0, a * .14); } },
    { n: 14, build(m) { m.ball(0, 0, 0, .025, '#ffffff', { s: 5, t: 4, g: .5 }); }, upd(o, t, it, k) { const c = (t * .5 + k * .31) % 1; o.set(-1.3 + (k * .37 % 1) * 2.6 + sin(t + k) * .05, 1.6 - c * 1.45, -.6 + (k % 4) * .14); } }],
  seat(o, t, it, i) { const a = sin(t * 2.1 + i); o.x = (i ? .7 : -.7) + a * .12; o.y = .22; o.z = .3; o.ry = PI + a * .28; o.rz = a * .1; },
};
const schneedach = (m, w, h, d, y, over = .16) => { m.push(0, y, 0); m.gable(0, 0, 0, w, h, d, C.dholz, { over, t: .1, wall: C.holz }); m.push(0, .09, 0); m.gable(0, 0, 0, w - .02, h, d - .02, '#ffffff', { over: over + .02, t: .12, wall: C.holz }); m.pop(); m.pop(); };
X.huette = {
  tints: ['#a5212a', '#1d56d8'], pool: ['#ffcf8a', 1.3],
  build(m) {
    m.box(0, 0, 0, 2.94, .08, 1.94, C.dholz, { top: '#a8713f' });
    for (let i = 0; i < 7; i++) { m.push(0, .16 + i * .17, -.78, 0, 0, PI / 2); m.cyl(0, -1.38, 0, .09, .09, 2.76, i % 2 ? C.holz : '#b97f49', { s: 8, ao: 0 }); m.pop(); for (const s of [-1, 1]) { m.push(s * 1.3, .16 + i * .17, -.05, 0, PI / 2); m.cyl(0, -.75, 0, .09, .09, 1.5, i % 2 ? '#b97f49' : C.holz, { s: 8, ao: 0 }); m.pop(); } }
    m.box(0, .08, .62, 2.6, .62, .4, C.holz, A0); for (let i = 0; i < 8; i++) m.box(-1.14 + i * .325, .1, .83, .28, .56, .03, i % 2 ? '#b97f49' : C.holz, { b: .01, ao: 0 }); m.box(0, .7, .62, 2.76, .07, .56, C.hholz, A0);
    for (const s of [-1, 1]) m.box(s * 1.3, .08, .78, .14, 1.4, .14, C.dholz, A0);
    schneedach(m, 2.7, .62, 1.75, 1.38);
    m.box(.85, 1.55, -.3, .24, .6, .24, '#8a8390', A0).box(.85, 2.12, -.3, .3, .1, .3, '#ffffff', A0);
    m.quad(0, .4, .85, 1.2, .3, { uv: 'm_huette', ...L(.6) });
    for (const [x, c] of [[-1.0, '#8a4a2b'], [-.84, '#a5212a']]) m.cyl(x, .77, .64, .055, .06, .13, c, { s: 8, ao: 0 }); m.cyl(.8, .77, .62, .16, .16, .03, '#fff', { s: 12, ao: 0 }).box(.8, .8, .62, .2, .06, .16, '#f0c070', A0).ball(.83, .87, .62, .04, '#fff', { s: 6, t: 4 });
    leute(m, -.1, .1, .12, '#e3342b', '#6b4226'); m.cyl(-.1, .86, .12, .2, .2, .03, C.tanne, { s: 12 }).cyl(-.1, .88, .12, .13, .09, .13, C.tanne, { s: 10 });
    birnen(m, linie([-1.3, 1.34, .98], [1.3, 1.34, .98], 11), .042);
    for (const s of [-1, 1]) m.ball(s * 1.36, .02, .9, .2, '#ffffff', { s: 9, t: 5, half: 1, sy: .7 });
  },
  parts: [{ n: 5, build(m) { m.ball(0, 0, 0, .1, '#f4f4f8', { s: 7, t: 5 }); }, upd(o, t, it, k) { const c = (t * .28 + k * .2) % 1; o.set(.85 + sin(c * 4 + k) * .08, 2.25 + c * .75, -.3, 0, .35 + c * .9 * (1 - c * .6)); } }],
};
const stockz = (t, it, k) => { const c = (t * .16 + it.seed + k * .5) % 1; return [c, c < .25 ? 2.0 : mix(2.0, -2.35 + (k ? .12 : -.15), 1 - Math.pow(1 - cl((c - .25) / .5), 2.4))]; };
X.stock = {
  tints: ['#1d56d8', '#a5212a'], pool: ['#cdeeff', 1.2],
  build(m) {
    m.box(0, 0, 0, 5.96, .08, 6.96, C.dholz, { top: '#f2f7fb' });
    for (const s of [-1, 1]) { m.box(s * 1.5, .08, -.2, 1.9, .04, 5.9, '#cfeaf8', { b: .01, ao: 0, g: .12 }); for (const e of [-1, 1]) m.box(s * 1.5 + e * 1.0, .08, -.2, .12, .2, 6.0, C.hholz, A0); m.box(s * 1.5, .08, -3.25, 2.1, .26, .14, C.hholz, A0);
      for (const [r, c] of [[.78, '#1d56d8'], [.52, '#ffffff'], [.27, '#e3342b']]) m.cyl(s * 1.5, .12, -2.35, r, r, .006 + (.8 - r) * .008, c, { s: 26, b: .001, ao: 0 }); }
    m.box(0, .08, -3.1, 2.2, 1.5, .5, C.holz, A0); schneedachKlein(m, 0, 1.55, -3.1, 2.4, .7); m.quad(0, 1.05, -2.84, 1.5, .4, { uv: 'm_stock', ...L(1) });
    for (const x of [-2.75, 2.75]) for (const z of [-3.2, 3.2]) { m.rod([x, .08, z], [x, 2.1, z], .05, C.dholz, { s: 6 }); m.ball(x, 2.16, z, .1, '#ffffff', { s: 7, t: 5 }); }
    for (const s of [-1, 1]) { const q = Array.from({ length: 13 }, (_, i) => [s * 2.75, 2.05 - sin(i / 12 * PI) * .35, mix(-3.2, 3.2, i / 12)]); m.tube(q, .012, C.tinte, { s: 4 }); birnen(m, q.filter((_, i) => i && i < 12), .055); }
    { const q = Array.from({ length: 12 }, (_, i) => [mix(-2.75, 2.75, i / 11), 2.05 - sin(i / 11 * PI) * .35, -3.2]); m.tube(q, .012, C.tinte, { s: 4 }); birnen(m, q.slice(1, 11), .055); }
    m.cyl(0, .08, 2.7, .3, .3, .5, C.dholz, { s: 10, ao: 0 }).cyl(0, .56, 2.7, .42, .42, .06, C.hholz, { s: 14, ao: 0 }); for (const a of [0, 2, 4]) m.cyl(cos(a) * .2, .62, 2.7 + sin(a) * .2, .05, .06, .12, C.rot, { s: 7, ao: 0 });
    for (const [x, z, s] of [[-2.55, 3.0, .26], [2.5, 2.8, .3], [0, 3.25, .2]]) m.ball(x, .06, z, s, '#ffffff', { s: 9, t: 5, half: 1, sy: .7 });
  },
  parts: [{ n: 2, build(m) { m.cyl(0, 0, 0, .17, .16, .07, C.dholz, { s: 14, ao: 0 }).cyl(0, .065, 0, .15, .1, .05, '#ffffff', { ...P, s: 14 }).rod([0, .1, 0], [.05, .34, 0], .022, C.hholz, { s: 6 }); }, tint: k => ['#e3342b', '#ffc83d'][k], upd(o, t, it, k) { const s = k ? 1.5 : -1.5; if (it.on <= k * 2) return o.set(s + .3, .12, 2.1); const [c, z] = stockz(t, it, k); o.set(s + (c > .25 ? sin(k * 3 + 1) * .1 * (c - .25) : .2), .12, z, z * 1.4); } },
    { n: 8, build(m) { m.cyl(0, 0, 0, .15, .14, .07, C.dholz, { s: 12, ao: 0 }).cyl(0, .065, 0, .13, .09, .05, '#ffffff', { ...P, s: 12 }).rod([0, .1, 0], [.04, .3, 0], .02, C.hholz, { s: 5 }); }, tint: k => ['#1d56d8', '#e3342b', '#ffc83d', '#1aa6a0'][k & 3], upd(o, t, it, k) { const s = k < 4 ? -1.5 : 1.5, a = k * 2.4; o.set(s + cos(a) * (.35 + (k & 3) * .12), .125, -2.35 + sin(a) * (.3 + (k & 3) * .1), a); } }],
};
function schneedachKlein(m, x, y, z, w, d) { m.push(x, 0, z); schneedach(m, w, .42, d, y, .12); m.pop(); }
const eisAt = (o, t, it, i) => { const inn = i % 3 === 2, u = ((t * (inn ? .062 : .045 + (i % 3) * .004) + i * .137 + it.seed) % 1), q = oval(u, inn ? 1.85 : 2.85 + (i % 2) * .25, inn ? 1.15 : 1.85 + (i % 2) * .22, .85); o.set(q[0], .12, q[1], q[2], 1, 1, 1, .1, sin(t * 2.6 + i * 2) * .13); return o; };
X.eis = {
  tints: ['#1d56d8', '#e3342b'], pool: ['#d6f2ff', 1.5],
  build(m) {
    m.box(0, 0, 0, 7.96, .08, 5.96, '#eef5fb', { top: '#ffffff' });
    const R = (s, y) => Array.from({ length: 48 }, (_, i) => { const q = oval(i / 48, 3.5 * s, 2.5 * s, .55); return V(q[0], y, q[1]); });
    { const k = m.col('#bfe4f6').clone(), w = G.atlas.white, M0 = m.vert(0, .1, 0, 0, 1, 0, k.r, k.g, k.b, ...w, { g: .15 }), I = R(1, 0).map(p => m.vert(p.x, .1, p.z, 0, 1, 0, k.r, k.g, k.b, ...w, { g: .15 })); I.forEach((a, i) => m.tri(M0, a, I[(i + 1) % 48])); }
    G.ribbon(m, R(.72, 0), .05, .104, '#e3342b'); m.cyl(0, .1, 0, .9, .9, .006, '#e3342b', { s: 28, b: 0, ao: 0 }).cyl(0, .1, 0, .84, .84, .008, '#d5effb', { s: 28, b: 0, ao: 0 });
    R(1.03, 0).forEach((p, i, L0) => { const q = L0[(i + 1) % 48]; if (p.z > 2.3 && abs(p.x) < .8) return; m.push((p.x + q.x) / 2, 0, (p.z + q.z) / 2, Math.atan2(q.x - p.x, q.z - p.z)); m.box(0, .08, 0, .09, .42, p.distanceTo(q) + .03, '#ffffff', A0).box(0, .5, 0, .12, .05, p.distanceTo(q) + .04, i % 4 < 2 ? C.rot : '#1d56d8', { b: .015, ao: 0 }); m.pop(); });
    // Tanne in der Mitte
    m.cyl(0, .1, 0, .5, .45, .2, '#ffffff', { ...P, s: 14, ao: 0 }).cyl(0, .3, 0, .1, .08, .3, C.dholz, { s: 7, ao: 0 }); for (let i = 0; i < 4; i++) { const y = .5 + i * .36, r = .62 - i * .14; m.cyl(0, y, 0, r, r * .35, .42, C.tanne, { s: 10, b: .02 }); m.torus(0, y + .06, 0, r * .92, .035, '#ffffff', { s: 14, q: 4 }); birnen(m, kreis(6 - i, r * .8, y + .14, 0, 0, i), .05, ['#ff5a4a', '#ffd23f', '#59f0c8', '#ff9ad0'][i]); } m.ball(0, 2.08, 0, .11, '#ffd23f', { s: 8, t: 6, ...L(1.8, 5) });
    m.box(-3.4, .08, 2.6, .9, .9, .5, C.holz, A0); schneedachKlein(m, -3.4, .98, 2.6, 1.0, .6); m.quad(-3.4, .6, 2.86, .66, .28, { uv: 'm_eis', ...L(.9) });
    for (const x of [-3.7, 3.7]) for (const z of [-2.7]) { m.rod([x, .08, z], [x, 2.0, z], .05, C.tinte, { s: 6 }); m.ball(x, 2.1, z, .15, '#fff0c0', { s: 8, t: 6, ...L(1.6) }); }
  },
  seat(o, t, it, i) { eisAt(o, t, it, i); o.pose = 'cue'; },
};

/* Bobbahn: Start oben hinten links, vier Kurven, Ziel vorn */
let bobF = null;
const bobFrames = () => {
  if (bobF) return bobF;
  const c = new THREE.CatmullRomCurve3([[-6.2, 4.6, -3.9], [-3.6, 4.45, -4.0], [0, 4.0, -4.05], [3.9, 3.55, -3.9], [6.35, 3.2, -2.9], [6.0, 2.85, -1.35], [3.2, 2.5, -1.15], [-.6, 2.2, -1.5], [-4.2, 1.9, -1.55], [-6.4, 1.65, -.4], [-5.6, 1.4, .95], [-2.6, 1.15, 1.0], [1.0, .9, .55], [4.4, .7, .7], [6.35, .55, 1.9], [5.4, .42, 3.1], [2.2, .34, 3.25], [-1.6, .3, 3.2], [-5.2, .3, 3.2]].map(p => V(...p)), false, 'catmullrom', .5);
  const N = 300, F = []; for (let i = 0; i <= N; i++) { const p = c.getPointAt(i / N), d = c.getTangentAt(i / N).normalize(); F.push({ p, d, up: V(0, 1, 0) }); }
  for (let i = 0; i <= N; i++) { const f = F[i], a = F[max(0, i - 7)].d, b = F[min(N, i + 7)].d, turn = V().crossVectors(a, b).y, y = V(0, 1, 0), s = V().crossVectors(y, f.d).normalize(); y.addScaledVector(s, cl(turn * 1.15, -.8, .8)); y.sub(f.d.clone().multiplyScalar(y.dot(f.d))).normalize(); f.up = y; }
  for (let k = 0; k < 6; k++) { const S = F.map((f, i) => { const v = V(); for (let j = -4; j <= 4; j++) v.add(F[cl(i + j, 0, N)].up); return v.normalize(); }); F.forEach((f, i) => { f.up = S[i].sub(f.d.clone().multiplyScalar(S[i].dot(f.d))).normalize(); }); }
  return bobF = F;
};
const bobU = (it, k) => { if (it.e < 0) return .02 + k * .026; const d = it.dur, x = cl((it.e - .4 - (5 - k) * .28) / (d - 4.2)); return mix(.02 + k * .026, .845 + k * .026, x * x * (1.9 - .9 * x)); };
const bobAt = (o, it, k) => { const F = bobFrames(), i = cl(bobU(it, k), 0, .999) * 300, a = F[floor(i)], b = F[floor(i) + 1]; o.basis(a, b, i % 1); o.f = a; };
X.bob = {
  tints: ['#1d56d8', '#e3342b'], pool: ['#bfe6ff', .9],
  build(m) {
    m.box(0, 0, 0, 14.96, .07, 9.96, '#dfeaf3', { top: '#f7fbff' });
    const F = bobFrames(), N = F.length, w = G.atlas.white, W = .42, H = .34;
    const quer = (f, i) => { const s = V().crossVectors(f.up, f.d), at = (a, b) => f.p.clone().addScaledVector(s, a).addScaledVector(f.up, b); return { s, at }; };
    const streif = (p0, p1, nrm, c, g) => { const k = m.col(c).clone(), A = F.map((f, i) => { const { s, at } = quer(f, i), n = nrm(f, s), a = at(...p0), b = at(...p1); return [a, b].map(q => m.vert(q.x, q.y, q.z, n.x, n.y, n.z, k.r, k.g, k.b, ...w, { g })); }); for (let i = 0; i < N - 1; i++) m.quadI(A[i][0], A[i][1], A[i + 1][1], A[i + 1][0]); };
    streif([-W * .62, -.03], [W * .62, -.03], f => f.up, '#bfe6fa', .22);
    for (const e of [-1, 1]) { streif([e * W * .62, -.03], [e * W, H], (f, s) => s.clone().multiplyScalar(-e * .8).addScaledVector(f.up, .5), '#d9f1fc', .15); streif([e * W, H], [e * (W + .06), -.12], (f, s) => s.clone().multiplyScalar(e), e > 0 ? '#1d56d8' : '#e3342b', 0); }
    streif([-W * .75, -.12], [W * .75, -.12], f => f.up.clone().negate(), '#7f93a8', 0);
    for (const e of [-1, 1]) m.tube(F.filter((_, i) => i % 3 === 0).map((f, i) => quer(f, i).at(e * W, H)), .035, '#ffffff', { s: 5 });
    for (let i = 6; i < N; i += 13) { const f = F[i]; if (f.p.y < .6) continue; const y = f.p.y - .14; if (F.some((g, j) => abs(j - i) > 16 && g.p.y < f.p.y - .3 && Math.hypot(g.p.x - f.p.x, g.p.z - f.p.z) < .6)) continue; m.rod([f.p.x, .05, f.p.z], [f.p.x, y, f.p.z], .07, C.stahl, { s: 6 }); if (f.p.y > 2.4) { const s = V(-f.d.z, 0, f.d.x).normalize(); for (const e of [-1, 1]) m.rod([f.p.x + s.x * .6 * e, .05, f.p.z + s.z * .6 * e], [f.p.x, y - .5, f.p.z], .045, C.stahl, { s: 5 }); } }
    // Starthaus
    m.box(-6.3, .07, -3.95, 1.5, 4.35, 1.5, C.holz, A0); for (let i = 0; i < 4; i++) m.box(-6.3, .9 + i * .95, -3.18, 1.5, .1, .06, C.dholz, A0); for (let i = 0; i < 3; i++) m.box(-6.3, 1.2 + i * .95, -3.18, .5, .45, .05, '#ffe6a8', { b: .01, ao: 0, g: 1, fx: 4 });
    for (const z of [-4.6, -3.3]) m.box(-6.95, 4.4, z, .1, .95, .1, C.dholz, A0).box(-5.6, 4.4, z, .1, .95, .1, C.dholz, A0); m.push(-6.28, 0, -3.95); schneedach(m, 1.5, .6, 1.6, 5.3); m.pop();
    m.box(-6.3, 3.3, -3.12, 1.4, .4, .06, C.tinte, A0); m.quad(-6.3, 3.5, -3.085, 1.2, .34, { uv: 'm_bob', ...L(1.3) });
    // Ziel und Zuschauer
    for (const z of [2.55, 3.95]) m.box(-3.4, .07, z, .12, 1.7, .12, '#ffffff', PA); m.box(-3.4, 1.7, 3.25, .16, .4, 1.6, '#ffffff', PA); m.flat(-3.4, .36, 3.2, .4, .78, { uv: 'checker' });
    m.box(1.5, .07, 4.55, 9.5, .3, .6, C.dholz, { top: '#c99566', ao: 0 }); zaun(m, -3.2, 4.2, 6.2, 4.2, .8, '#ffffff'); birnen(m, linie([-3.2, .82, 4.2], [6.2, .82, 4.2], 24), .04);
    const r = G.seeded(8); for (const [x, z] of [[-1.2, -2.7], [2.2, -2.5], [-3.6, -2.8], [5.0, -.2], [-2.3, -.2], [1.2, -.4], [3.4, 1.9], [-.8, 2.1], [-6.9, 2.1], [7.0, -4.4], [-6.9, 4.6], [7.0, 4.5]]) { const s = .75 + r() * .5; m.cyl(x, .06, z, .06, .05, .3 * s, C.dholz, { s: 6, ao: 0 }); for (let i = 0; i < 3; i++) { m.cyl(x, (.25 + i * .32) * s, z, (.42 - i * .1) * s, (.12 - i * .04) * s, .42 * s, C.tanne, { s: 8, b: .01 }); m.cyl(x, (.47 + i * .32) * s, z, (.27 - i * .07) * s, (.1 - i * .035) * s, .2 * s + .02, '#ffffff', { s: 8, b: .01 }); } }
    for (const [x, z, s] of [[4.4, -2.7, 1], [-5.0, -.7, .8], [.4, 1.9, .7], [6.6, .4, .6]]) m.ball(x, .03, z, s, '#ffffff', { s: 12, t: 5, half: 1, sy: .35 });
  },
  parts: [{ n: 6, build(m) { m.ball(0, .1, .1, .24, '#ffffff', { ...P, s: 12, t: 7, sx: .85, sy: .62, sz: 1.9 }); m.box(0, .06, -.22, .36, .2, .5, '#ffffff', { ...P, b: .05, ao: 0 }); m.box(0, .16, -.12, .26, .13, .5, C.tinte, { b: .03, ao: 0 }); for (const s of [-1, 1]) m.rod([s * .15, 0, -.45], [s * .15, 0, .42], .018, C.stahl, { s: 5 }); }, tint: k => ['#e3342b', '#ffc83d', '#1d56d8', '#1aa6a0', '#f2679b', '#f58024'][k], upd(o, t, it, k) { bobAt(o, it, k); } }],
  seat(o, t, it, i) { bobAt(o, it, i >> 1); o.off = [0, .02, i & 1 ? .02 : -.28]; if (it.e > it.dur * .3 && it.e < it.dur * .75 && i & 1) o.pose = 'scream'; },
};

/* ================= Großstadt ================= */
X.karaoke = {
  tints: ['#f2679b', '#7a3fb3', '#1d56d8'], pool: ['#ff7ad9', 1.6],
  build(m) {
    m.box(0, 0, 0, 2.94, .16, 1.94, C.tinte, { top: '#4d2a58' }); m.box(0, .16, -.88, 2.9, 1.5, .1, '#ffffff', PA); for (const s of [-1, 1]) m.box(s * 1.42, .16, -.1, .1, 1.5, 1.6, '#ffffff', PA);
    m.quad(0, 1.15, -.82, 1.6, .72, { uv: 'led', g: 1.2, fx: 2 });
    for (const s of [-1, 1]) { m.box(s * 1.08, .16, -.36, .56, .16, .8, '#7a3fb3', A0).box(s * 1.32, .16, -.36, .12, .5, .8, '#8f55c9', A0); m.box(s * .72, .16, -.74, .3, .8, .2, C.dunkel, A0); for (const y of [.36, .72]) scheibe(m, s * .72, y, -.635, .1, .02, '#6b5a78', { s: 12, b: .005 }); }
    m.tube([[-1.4, .2, .74], [-1.4, 1.55, .74], [-1.25, 1.72, .74], [1.25, 1.72, .74], [1.4, 1.55, .74], [1.4, .2, .74]], .045, '#ff7ad9', { s: 7, ...L(1.7, 5) }); m.box(0, 1.62, .7, 1.5, .32, .1, C.tinte, A0); m.quad(0, 1.78, .756, 1.25, .27, { uv: 'm_kara', ...L(1.3) });
    m.box(0, 1.6, -.5, 2.9, .06, .8, C.tinte, A0);
  },
  parts: [{ n: 1, build(m) { m.ball(0, 0, 0, .16, '#e8f0ff', { s: 10, t: 7, g: .9, fx: 5 }).rod([0, .15, 0], [0, .4, 0], .008, C.stahl, { s: 4 }); }, upd(o, t) { o.set(0, 1.34, .1, t * .8); } },
    { n: 8, build(m) { m.ball(0, 0, 0, .05, '#ffffff', { s: 6, t: 4, sy: .15, g: 1.4, fx: 5 }); }, upd(o, t, it, k) { const a = t * .8 + k * .785; o.set(cos(a) * (.55 + (k % 3) * .25), .172, .15 + sin(a) * .5); } }],
};
X.esport = {
  tints: ['#7a3fb3', '#1d56d8', '#0f7f86'], pool: ['#7a6bff', 1.8],
  build(m) {
    m.box(0, 0, 0, 5.96, .08, 6.96, '#241a36', { top: '#33264c' }); m.box(0, .08, -1.7, 5.7, .26, 3.2, C.tinte, { top: '#3b2f55', ao: 0 }); m.box(0, .2, -.085, 5.7, .05, .04, '#59f0c8', { b: .01, ao: 0, ...L(1.7, 3) });
    m.box(0, .34, -3.2, 5.6, 2.1, .16, C.dunkel, A0); m.quad(-1.38, 1.45, -3.11, 2.6, 1.5, { uv: 's_duel', g: 1.15, fx: 2 }).quad(1.38, 1.45, -3.11, 2.6, 1.5, { uv: 's_race', g: 1.15, fx: 2 }); m.box(0, .55, -3.05, .16, 1.85, .08, '#ffd23f', { ao: 0, ...L(1.2) });
    m.box(0, 2.3, -3.14, 3.4, .42, .16, C.tinte, A0); m.quad(0, 2.51, -3.05, 2.6, .36, { uv: 'm_esport', ...L(1.4) });
    for (let i = 0; i < 5; i++) { const x = -2.2 + i * 1.1; m.box(x, .34, -.42, .92, .36, .4, '#ffffff', PA); m.box(x, .7, -.42, .96, .05, .46, C.weiss, A0); m.push(x, .75, -.42, PI); m.box(0, 0, 0, .1, .1, .06, C.dunkel, A0).box(0, .08, 0, .6, .36, .04, C.tinte, A0); m.quad(0, .26, .024, .54, .3, { uv: ['s_space', 's_jump', 's_bubble', 's_duel', 's_race'][i], g: 1.1, fx: 2 }); m.pop(); m.box(x, .84, -.385, .5, .28, .01, i < 2 ? '#ff5d8f' : i > 2 ? '#59f0c8' : '#ffd23f', { b: .002, ao: 0, ...L(.9, 5) }); m.box(x, .34, -1.2, .42, .12, .4, C.tinte, A0).box(x, .4, -1.4, .42, .62, .08, '#ffffff', PA); }
    for (let i = 0; i < 2; i++) m.box(0, .08, 1.75 + i * .95, 5.2, .16 + i * .16, .5, '#4d3f6b', A0);
    for (const s of [-1, 1]) { m.box(s * 2.85, .08, .4, .12, 2.3, .12, C.stahl, A0); m.box(s * 2.85, 2.2, -1.3, .12, .12, 3.6, C.stahl, A0); for (const z of [-2.2, -1, .2]) m.cyl(s * 2.85, 2.05, z, .1, .07, .16, C.dunkel, { s: 8, ao: 0 }).ball(s * 2.85, 2.05, z, .07, s < 0 ? '#ff5d8f' : '#59f0c8', { s: 7, t: 5, ...L(2, 3) }); }
  },
  parts: [{ n: 1, build(m) { m.cyl(0, 0, 0, .12, .05, .1, C.gold, { s: 10 }).cyl(0, .1, 0, .05, .16, .2, C.gold, { s: 12, g: .3 }); for (const s of [-1, 1]) m.torus(s * .16, .2, 0, .06, .015, C.gold, { s: 10, q: 4 }); }, upd(o, t, it) { o.set(0, 1.35 + sin(t * 1.4) * .05, .7, t * .9, 1.35); } }],
};

/* ================= Casino-Stadt ================= */
X.bandit = {
  tints: ['#a5212a', '#ffc83d', '#7a3fb3', '#0f7f86'], pool: ['#ffd27a', 1.1],
  build(m) {
    m.box(0, 0, 0, .74, .62, .66, '#ffffff', P); m.box(0, .6, -.06, .74, .62, .54, '#ffffff', PA); m.push(0, 1.22, -.06, 0, PI / 2); m.cyl(0, -.27, 0, .37, .37, .54, '#ffffff', { ...P, s: 20 }); m.pop();
    m.box(0, .7, .2, .6, .34, .04, C.messing, { b: .012, ao: 0 }); m.box(0, .74, .21, .52, .26, .04, '#fffaf0', { b: .006, ao: 0, g: .5 }); m.push(0, 1.2, .215); m.torus(0, 0, 0, 0, 0, '#fff', { s: 3, q: 3 }); m.pop();
    m.push(0, 1.22, .22, 0, PI / 2); m.torus(0, 0, 0, .3, .035, '#ffd23f', { s: 20, q: 5, a0: PI, arc: PI, ...L(1.5, 3) }); m.pop(); m.quad(0, 1.3, .216, .46, .16, { uv: 'm_777', ...L(1.3) });
    m.box(0, .53, .34, .6, .05, .16, C.dunkel, A0); for (let i = 0; i < 3; i++) knopf(m, -.16 + i * .16, .575, .35, ['#ff5a4a', '#ffd23f', '#59f0c8'][i], .035);
    m.box(0, .1, .33, .5, .16, .12, C.messing, A0).box(0, .16, .36, .42, .1, .1, C.tinte, A0); for (let i = 0; i < 6; i++) m.cyl(-.14 + i * .055, .23, .36, .035, .035, .012, C.gold, { s: 7, b: .002, ao: 0 }); m.box(.4, .72, 0, .08, .14, .14, C.stahl, A0);
  },
  parts: [
    { n: 1, build(m) { m.rod([0, 0, 0], [.02, .42, 0], .022, C.stahl).ball(.02, .45, 0, .06, C.rot, { s: 9, t: 6 }); }, upd(o, t, it) { const c = (t * .2 + it.seed) % 1, a = it.on && c < .14 ? sin(c / .14 * PI) : 0; o.set(.45, .78, 0, 0, 1, 1, 1, a * 1.5); } },
    { n: 9, build(m) { m.ball(0, 0, 0, .055, '#ffffff', { ...P, s: 8, t: 6, sz: .35, g: .3 }); m.box(0, .045, 0, .012, .04, .012, '#3f8a45', { b: .003, ao: 0 }); }, tint: k => ['#e3342b', '#ffc83d', '#6fb64c', '#e3342b', '#7a3fb3', '#ffc83d', '#f58024', '#e3342b', '#6fb64c'][k], upd(o, t, it, k) { const w = k % 3, c = (t * .2 + it.seed) % 1, sp = it.on && c > .1 && c < .45 + w * .13 ? t * (3 + w) : floor((t * .2 + it.seed)) * 1.7 + w, y = ((floor(k / 3) / 3 + sp) % 1); const h = .75 + y * .24; o.set(-.165 + w * .165, h, .235, 0, y < .08 || y > .92 ? .001 : 1); } },
  ],
};
const filz = (m, w, d, col, y = .72) => { m.cyl(0, y - .1, 0, 1, .98, .1, '#ffffff', { ...P, s: 28, ao: 0 }); };
X.black = {
  tints: ['#a5212a', '#1d3f8f', '#5b2a7a'], pool: ['#ffe0a0', 1.1],
  build(m) {
    m.push(0, 0, -.35, 0, 0, 0, [1.36, 1, .95]); m.cyl(0, 0, 0, .55, .45, .1, C.dunkel, { s: 20 }).cyl(0, .1, 0, .36, .5, .5, C.dholz, { s: 16, ao: 0 }); m.cyl(0, .6, 0, 1, 1, .1, '#ffffff', { ...P, s: 32, ao: 0 }).cyl(0, .69, 0, .88, .88, .025, '#1f7a4a', { s: 32, b: .005, ao: 0 }); m.torus(0, .7, 0, .94, .045, C.dholz, { s: 32, q: 6 }); m.torus(0, .717, 0, .56, .008, '#f5d98a', { s: 28, q: 3, a0: .25, arc: PI - .5 }); m.pop();
    const karte = (x, z, r, rot) => { m.push(x, .725, z, r); m.box(0, 0, 0, .09, .006, .13, '#ffffff', { b: .001, ao: 0 }).box(0, .006, 0, .03, .002, .04, rot ? C.rot : C.tinte, { b: 0, ao: 0 }); m.pop(); };
    [[-.85, -.02], [-.32, .2], [.32, .2], [.85, -.02]].forEach(([x, z], i) => { karte(x - .05, z, -.1, i & 1); karte(x + .06, z + .02, .15, !(i & 1)); for (let j = 0; j < 3 + i % 2; j++) m.cyl(x + .2, .725 + j * .018, z + .04, .035, .035, .016, ['#e3342b', '#1d56d8', '#ffc83d', '#2b1630'][(i + j) % 4], { s: 9, b: .003, ao: 0 }); });
    karte(-.08, -.5, 0, 1); karte(.06, -.5, 0, 0); m.box(.6, .72, -.62, .18, .13, .24, C.tinte, A0);
    leute(m, 0, .28, -.82, C.weiss, '#2b1630'); m.box(0, .3, -.73, .32, .36, .06, C.tinte, { b: .03, ao: 0 }).box(0, .64, -.7, .1, .05, .04, C.rot, { b: .01, ao: 0 });
    for (const s of [-1, 1]) { m.rod([s * 1.35, 0, -.85], [s * 1.35, 1.7, -.85], .03, C.messing); m.ball(s * 1.35, 1.75, -.85, .1, '#ffe0a0', { s: 8, t: 6, ...L(1.4) }); }
  },
  parts: [{ n: 1, build(m) { m.box(0, 0, 0, .09, .006, .13, '#ffffff', { b: .001, ao: 0, bottom: 1 }).box(0, .006, 0, .06, .002, .09, C.rot, { b: 0, ao: 0 }); }, upd(o, t, it) { if (!it.on) return o.hide(); const c = (t * .6 + it.seed) % 1, k = floor(t * .6 + it.seed) % 4, q = ss(0, .6, c); o.set(mix(.55, [-.85, -.32, .32, .85][k], q), .735 + sin(q * PI) * .16, mix(-.55, [-.02, .2, .2, -.02][k] - .05, q), q * 7); } }],
};
X.glueck = {
  tints: ['#e3342b', '#7a3fb3', '#0f7f86'], pool: ['#ffe28a', 1.4],
  build(m) {
    m.box(0, 0, -.1, .9, .14, .7, C.dunkel); m.box(0, .14, -.2, .5, .5, .24, '#ffffff', PA); m.box(0, .6, -.2, .12, .8, .1, '#ffffff', PA); m.quad(0, .4, -.07, .46, .2, { uv: 'm_glueck', ...L(1.1) });
    scheibe(m, 0, 1.42, -.14, .62, .05, C.messing); birnen(m, Array.from({ length: 16 }, (_, i) => [cos(i * T2 / 16) * .6, 1.42 + sin(i * T2 / 16) * .6, -.09]), .036);
    m.push(0, 2.06, -.04, 0, 0, PI); m.cyl(0, 0, 0, .075, .005, .16, C.rot, { s: 4, ao: 0 }); m.pop();
  },
  parts: [{ n: 1, build(m) {
    const F = ['#e3342b', '#ffc83d', '#1d56d8', '#fbf7f0', '#1aa6a0', '#f58024', '#7a3fb3', '#fbf7f0', '#f2679b', '#ffc83d', '#6fb64c', '#2b1630'], w = G.atlas.white;
    F.forEach((c, i) => { const a = i * T2 / 12, b = a + T2 / 12, k = m.col(c).clone(), v = [[0, 0], [cos(a) * .54, sin(a) * .54], [cos((a + b) / 2) * .54, sin((a + b) / 2) * .54], [cos(b) * .54, sin(b) * .54]].map(p => m.vert(p[0], p[1], .02, 0, 0, 1, k.r, k.g, k.b, ...w, { g: .35 })); m.tri(v[0], v[1], v[2]); m.tri(v[0], v[2], v[3]); m.ball(cos(a) * .52, sin(a) * .52, .035, .02, C.gold, { s: 5, t: 4 }); });
    m.ball(0, 0, .03, .09, C.gold, { s: 10, t: 6, sz: .5 }); for (let i = 0; i < 12; i += 3) { const a = (i + .5) * T2 / 12; m.ball(cos(a) * .36, sin(a) * .36, .03, .05, '#ffffff', { s: 7, t: 5, sz: .3, g: .6 }); }
  }, upd(o, t, it) { const c = (t * .16 + it.seed) % 1, n = floor(t * .16 + it.seed), q = it.on ? 1 - Math.pow(1 - cl(c / .85), 3) : 1; o.set(0, 1.42, -.08, 0, 1, 1, 1, 0, (n * 5.3 + q * 19) % T2); } }],
};
X.roulette = {
  tints: ['#1d3f8f', '#a5212a', '#0f7f86'], pool: ['#ffe0a0', 1.2],
  build(m) {
    for (const x of [-1.0, 1.0]) m.box(x, 0, -.2, .24, .6, .7, C.dholz); m.box(0, .56, -.15, 2.8, .12, 1.2, '#ffffff', PA); m.box(0, .67, -.15, 2.6, .025, 1.02, '#1f7a4a', { b: .005, ao: 0 }); m.box(0, .66, .44, 2.8, .07, .08, C.dholz, A0).box(0, .66, -.74, 2.8, .07, .08, C.dholz, A0); for (const s of [-1, 1]) m.box(s * 1.36, .66, -.15, .08, .07, 1.26, C.dholz, A0);
    m.cyl(-.85, .67, -.15, .46, .5, .12, C.dholz, { s: 26, ao: 0 }); m.torus(-.85, .79, -.15, .45, .035, C.messing, { s: 26, q: 5 });
    for (let i = 0; i < 12; i++) for (let j = 0; j < 3; j++) m.box(-.18 + i * .118, .692, -.42 + j * .16, .104, .006, .145, (i + j) % 2 ? '#c9302c' : '#22192b', { b: .001, ao: 0 }); m.box(-.32, .692, -.26, .12, .006, .46, '#3fae5a', { b: .001, ao: 0 });
    const r = G.seeded(31); for (let i = 0; i < 9; i++) { const x = -.2 + r() * 1.3, z = -.45 + r() * .75; for (let j = 0; j < 1 + r() * 4; j++) m.cyl(x, .698 + j * .018, z, .034, .034, .016, ['#ffc83d', '#1d56d8', '#e3342b', '#fff'][i % 4], { s: 9, b: .003, ao: 0 }); }
    leute(m, .1, .3, -.88, C.weiss, '#8f5c38'); m.box(.1, .32, -.79, .32, .36, .06, C.dunkelrot, { b: .03, ao: 0 });
    for (const s of [-1, 1]) { m.rod([s * 1.38, 0, -.88], [s * 1.38, 1.7, -.88], .03, C.messing); m.ball(s * 1.38, 1.75, -.88, .1, '#ffe0a0', { s: 8, t: 6, ...L(1.4) }); }
  },
  parts: [{ n: 1, build(m) { m.cyl(0, 0, 0, .38, .3, .03, C.dholz, { s: 24, b: .004 }); for (let i = 0; i < 18; i++) { m.push(0, .035, 0, i * T2 / 18); m.box(0, 0, .33, .09, .012, .09, i ? (i % 2 ? '#c9302c' : '#22192b') : '#3fae5a', { b: .002, ao: 0 }); m.pop(); } m.cyl(0, .03, 0, .12, .03, .1, C.messing, { s: 12 }).ball(0, .14, 0, .03, C.gold, { s: 7, t: 5 }); }, upd(o, t, it) { o.set(-.85, .76, -.15, t * (it.on ? 1.6 : .15)); } },
    { n: 1, build(m) { m.ball(0, 0, 0, .025, '#ffffff', { s: 7, t: 5, g: .5 }); }, upd(o, t, it) { const c = (t * .13 + it.seed) % 1, q = it.on ? 1 - Math.pow(1 - cl(c / .7), 2) : 1, a = -q * 26 + t * .2, R = mix(.41, .33, ss(.7, 1, q)); o.set(-.85 + cos(a) * R, .825 - ss(.7, 1, q) * .01, -.15 + sin(a) * R); } }],
};
X.magie = {
  tints: ['#7a3fb3', '#a5212a', '#1d3f8f'], pool: ['#c79bff', 1.6],
  build(m) {
    m.box(0, 0, 0, 5.96, .06, 6.96, '#3a1f52', { top: '#4d2a6b' }); m.box(0, .06, -2.1, 5.7, .5, 2.5, C.tinte, { top: '#6b4a32', ao: 0 }); m.box(0, .5, -.83, 5.7, .07, .05, '#ffd23f', { b: .01, ao: 0, ...L(1.5, 3) });
    m.box(0, .06, -3.35, 5.8, 2.6, .12, '#2a1440', A0); const r = G.seeded(77); for (let i = 0; i < 26; i++) m.ball(-2.5 + r() * 5, 1 + r() * 1.5, -3.28, .025 + r() * .025, '#ffe9a8', { s: 5, t: 4, ...L(1.6, 5) }); m.torus(0, 0, 0, 0, 0, '#fff', { s: 3, q: 3 }); m.push(1.5, 2.1, -3.26, 0, PI / 2); m.torus(0, 0, 0, .24, .07, '#ffe9a8', { s: 16, q: 5, a0: .6, arc: 4.4, ...L(1.4) }); m.pop();
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) m.cyl(s * (1.85 + i * .19), .56, -1.05 + (i % 2) * .06, .13, .1, 2.05, '#ffffff', { ...(i % 2 ? P : {}), p: 1, s: 7, ao: 0 }); m.box(0, 2.45, -1.0, 5.8, .3, .2, '#ffffff', PA); for (let i = 0; i < 9; i++) m.ball(-2.5 + i * .625, 2.46, -.93, .3, '#ffffff', { ...P, s: 10, t: 6, sy: .7, sz: .25 }); m.quad(0, 2.62, -.885, 2.4, .36, { uv: 'm_magie', ...L(1.3) }); m.box(0, 2.42, -.92, 2.6, .4, .06, C.tinte, A0);
    // Zauberer
    leute(m, -.9, .72, -1.7, C.tinte, 0); m.box(-.9, .56, -1.7, .26, .2, .18, C.tinte, A0).cyl(-.9, 1.42, -1.7, .2, .2, .025, C.tinte, { s: 14 }).cyl(-.9, 1.44, -1.7, .13, .14, .24, C.tinte, { s: 12 }).torus(-.9, 1.47, -1.7, .135, .015, C.rot, { s: 12, q: 4 });
    for (let j = 0; j < 2; j++) for (let i = 0; i < 5; i++) { const x = -2 + i, z = 1.1 + j * 1.2, y = .06 + j * .14; if (!i && j) m.box(0, .06, z, 5.4, .14, 1.0, '#5b3480', A0); m.box(x, y, z, .56, .14, .46, C.rot, A0); m.push(x, y + .1, z + .25, 0, .12); m.box(0, 0, 0, .56, .46, .1, C.rot, A0); m.pop(); }
  },
  parts: [
    { n: 1, build(m) { m.box(0, 0, 0, 1.3, .34, .46, '#ffffff', { ...P, bottom: 1, ao: 0 }); for (const x of [-.5, 0, .5]) m.box(x, .1, .235, .12, .14, .01, '#ffd23f', { b: .003, ao: 0, g: .8 }); m.ball(-.76, .2, 0, .13, C.haut, { s: 9, t: 6 }).ball(-.79, .23, 0, .14, '#ffc83d', { s: 9, t: 5, half: 1 }); for (const s of [-1, 1]) m.box(.72, .16, s * .08, .14, .1, .1, C.rot, { b: .03, ao: 0 }); }, upd(o, t, it) { const u = it.e >= 0 ? ss(1.5, 5, it.e) * (1 - ss(it.dur - 3, it.dur - .6, it.e)) : 0; o.set(.75, .82 + u * .8 + sin(t * 1.8) * .05 * u, -1.85, u * sin(t * .7) * .5); } },
    { n: 12, build(m) { m.ball(0, 0, 0, .035, '#ffe08a', { s: 5, t: 4, ...L(1.9, 5) }); }, upd(o, t, it, k) { if (it.e < 1.5) return o.hide(); const a = t * 1.6 + k * T2 / 12; o.set(.75 + cos(a) * .95, 1.4 + sin(a * 2 + k) * .35, -1.85 + sin(a) * .5, 0, .6 + abs(sin(t * 4 + k)) * .8); } },
  ],
};

/* ================= Mondbasis ================= */
X.robo = {
  tints: ['#1d56d8', '#7a3fb3', '#0f7f86'], pool: ['#59f0c8', 1.3],
  build(m) {
    m.box(0, 0, 0, 2.94, .1, 1.94, C.dunkel, { top: '#5d5169' }); m.box(0, .1, -.3, 1.7, .36, 1.2, '#ffffff', PA); m.box(0, .45, -.3, 1.6, .03, 1.1, '#e9f0f5', { b: .005, ao: 0 });
    for (const x of [-.78, .78]) for (const z of [-.83, .23]) m.box(x, .46, z, .07, .5, .07, x * z > 0 ? C.rot : '#59c9e0', A0); for (const y of [.62, .76, .9]) { for (const z of [-.83, .23]) m.rod([-.78, y, z], [.78, y, z], .012, y === .76 ? C.rot : '#ffffff', { s: 4 }); for (const x of [-.78, .78]) m.rod([x, y, -.83], [x, y, .23], .012, y === .76 ? C.rot : '#ffffff', { s: 4 }); }
    for (const s of [-1, 1]) { m.box(s * 1.12, .1, .3, .46, .62, .36, '#ffffff', PA); m.push(s * 1.12, .74, .3, 0, .3); m.box(0, 0, 0, .44, .03, .32, C.tinte, A0); joystick(m, -.1, .03, 0, s < 0 ? C.rot : '#59c9e0'); knopf(m, .06, .03, .04, '#ffd23f', .032); knopf(m, .14, .03, -.03, '#59f0c8', .032); m.pop(); }
    for (const s of [-1, 1]) m.box(s * 1.3, .1, -.85, .08, 1.5, .08, C.stahl, A0); m.box(0, 1.34, -.85, 2.7, .36, .12, C.tinte, A0); m.quad(0, 1.52, -.785, 1.7, .32, { uv: 'm_robo', ...L(1.3) }); birnen(m, [...linie([-1.28, 1.52, -.78], [-.95, 1.52, -.78], 3), ...linie([.95, 1.52, -.78], [1.28, 1.52, -.78], 3)], .045);
  },
  parts: [
    { n: 2, build(m) { for (const s of [-1, 1]) m.box(s * .08, 0, 0, .1, .22, .14, C.stahl, { b: .02, ao: 0 }); m.box(0, .2, 0, .32, .26, .22, '#ffffff', { ...P, b: .04, ao: 0 }); m.box(0, .3, .115, .14, .08, .01, '#ffe08a', { b: .003, ao: 0, ...L(1.4, 5) }); }, tint: k => k ? '#59c9e0' : '#e3342b', upd(o, t, it, k) { const s = k ? 1 : -1, a = it.on ? sin(t * 5 + k * 2.4) : 0; o.set(s * (.27 - max(0, a) * .05), .48, -.3 + (it.on ? sin(t * 1.7) * .1 : 0), -s * PI / 2); } },
    { n: 2, build(m) { m.box(0, 0, 0, .2, .18, .18, '#ffffff', { ...P, b: .04, ao: 0, bottom: 1 }); m.box(0, .06, .092, .14, .06, .012, '#7af2ff', { b: .003, ao: 0, ...L(1.8, 5) }); m.rod([0, .17, 0], [0, .26, 0], .01, C.stahl).ball(0, .27, 0, .02, C.rot, { s: 6, t: 4 }); }, tint: k => k ? '#59c9e0' : '#e3342b', upd(o, t, it, k) { const s = k ? 1 : -1, a = it.on ? sin(t * 5 + k * 2.4) : 0, c = (t * .1 + it.seed) % 1, f = it.on > 0 && c > .82 && k === (floor(t * .1 + it.seed) & 1) ? sin((c - .82) / .18 * PI) : 0; o.set(s * (.27 - max(0, a) * .05), .95 + f * .5, -.3 + (it.on ? sin(t * 1.7) * .1 : 0), -s * PI / 2 + f * 9); } },
    { n: 4, build(m) { m.rod([0, 0, 0], [0, 0, .16], .025, C.stahl, { s: 6 }).ball(0, 0, .2, .07, '#ffffff', { ...P, s: 8, t: 6 }); }, tint: k => k > 1 ? '#59c9e0' : '#e3342b', upd(o, t, it, k) { const r = k >> 1, s = r ? 1 : -1, h = k & 1 ? 1 : -1, a = it.on ? sin(t * 5 + r * 2.4 + (k & 1) * PI) : 0, z0 = -.3 + (it.on ? sin(t * 1.7) * .1 : 0); o.set(s * (.2 - max(0, a) * .16), .86, z0 + h * .17, -s * PI / 2); } },
  ],
};
X.gravi = {
  tints: ['#7a3fb3', '#1aa6a0', '#f58024'], pool: ['#b79bff', 1.6],
  build(m) {
    m.box(0, 0, 0, 2.94, .12, 1.94, C.dunkel, { top: '#4d4460' });
    for (const x of [-.7, .7]) { m.cyl(x, .12, 0, .62, .58, .2, '#ffffff', { ...P, s: 24, ao: 0 }); m.torus(x, .33, 0, .5, .035, '#b79bff', { s: 26, q: 5, ...L(1.9, 5) }); m.cyl(x, .31, 0, .46, .46, .02, '#e4d6ff', { s: 22, b: .004, ao: 0, ...L(.9) }); m.cyl(x, 1.86, 0, .6, .5, .2, '#ffffff', { ...P, s: 24, ao: 0 }); m.torus(x, 1.85, 0, .5, .03, '#b79bff', { s: 26, q: 5, ...L(1.9, 5) }); for (const a of [.6, 2.54, 3.75, 5.67]) m.rod([x + cos(a) * .56, .3, sin(a) * .56], [x + cos(a) * .56, 1.88, sin(a) * .56], .02, C.stahl); }
    m.box(0, .12, -.8, 1.1, 1.9, .22, '#ffffff', PA); m.quad(0, 1.55, -.685, .9, .3, { uv: 'm_gravi', ...L(1.2) }); for (let i = 0; i < 4; i++) m.box(-.3 + i * .2, 1.0, -.685, .12, .18, .02, ['#59f0c8', '#ffd23f', '#ff5d8f', '#59c9e0'][i], { b: .006, ao: 0, ...L(1, 5) });
    for (const s of [-1, 1]) m.tube([[s * .5, 1.5, -.75], [s * .7, 2.12, -.5], [s * .7, 2.1, -.1]], .05, C.stahl, { s: 6 });
  },
  glass(m) { for (const x of [-.7, .7]) m.cyl(x, .32, 0, .54, .54, 1.54, '#cbb8ff', { s: 22, cap: 0, under: 0, b: 0 }); },
  parts: [{ n: 10, build(m) { m.ball(0, 0, 0, .035, '#ffffff', { ...P, s: 6, t: 5, g: .8 }); }, tint: k => FISCH[k % 6], upd(o, t, it, k) { const s = k & 1 ? .7 : -.7, a = t * .7 + k * 1.3; o.set(s + cos(a) * .36, .6 + ((t * .09 + k * .17) % 1) * 1.1, sin(a) * .36); } }],
  seat(o, t, it, i) { o.x = i ? .7 : -.7; o.y = .72 + sin(t * .9 + i * 2) * .22; o.z = 0; o.ry = t * .5 + i * 2; o.rx = sin(t * .6 + i) * .5; o.rz = cos(t * .5 + i) * .4; o.sx = o.sy = o.sz = .92; },
};
X.planet = {
  tints: ['#1d3f8f', '#5b2a7a', '#0f5f70'], pool: ['#7a9bff', 1.6],
  build(m) {
    m.box(0, 0, 0, 5.96, .08, 5.96, '#1b1438', { top: '#2a2050' }); m.torus(0, .1, 0, 2.62, .09, '#ffffff', { ...P, s: 40, q: 6 }); m.torus(0, .2, 0, 2.62, .03, '#7a9bff', { s: 40, q: 4, ...L(1.6, 3) });
    for (let i = 0; i < 10; i++) { const a = (i + .5) / 10 * T2; m.push(sin(a) * 1.75, 0, cos(a) * 1.75, a); m.box(0, .08, 0, .46, .12, .4, C.rot, A0); m.push(0, .2, .24, 0, .5); m.box(0, 0, 0, .46, .44, .08, C.rot, A0); m.pop(); m.pop(); }
    m.cyl(0, .08, 0, .36, .26, .5, C.dunkel, { s: 14, ao: 0 });
    // Kuppelrippen, vorn offen
    for (let i = 0; i < 8; i++) { const a = -PI / 2 + (i - 3.5) * .62; m.tube(Array.from({ length: 9 }, (_, j) => { const b = j / 8 * PI / 2; return [cos(a) * cos(b) * 2.6, .15 + sin(b) * 2.7, sin(a) * cos(b) * 2.6]; }), .04, '#ffffff', { ...P, s: 5 }); }
    const r = G.seeded(99); for (let i = 0; i < 60; i++) { const a = -PI / 2 + (r() - .5) * 4.6, b = .15 + r() * 1.25; m.ball(cos(a) * cos(b) * 2.5, .15 + sin(b) * 2.6, sin(a) * cos(b) * 2.5, .02 + r() * .03, r() > .3 ? '#ffffff' : '#ffe08a', { s: 5, t: 3, ...L(1.8, 5) }); }
    m.box(0, .08, 2.86, 2.2, .06, .14, C.messing, A0); for (const s of [-1, 1]) m.box(s * 1.15, .08, 2.78, .12, 1.1, .12, '#ffffff', PA); m.box(0, 1.12, 2.78, 2.5, .34, .14, C.tinte, A0); m.quad(0, 1.29, 2.856, 2.1, .29, { uv: 'm_planet', ...L(1.3) });
  },
  glass(m) { const n = 26, k = 8, id = []; for (let j = 0; j <= k; j++) for (let i = 0; i <= n; i++) { const a = -PI / 2 + (i / n - .5) * 4.7, b = j / k * PI / 2; id.push(m.vert(cos(a) * cos(b) * 2.58, .15 + sin(b) * 2.68, sin(a) * cos(b) * 2.58, cos(a) * cos(b), sin(b), sin(a) * cos(b), .2, .3, .8, ...G.atlas.white, {})); } for (let j = 0; j < k; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; m.quadI(id[a], id[a + 1], id[a + n + 2], id[a + n + 1]); } },
  parts: [
    { n: 1, build(m) { m.rod([-.34, -.2, 0], [.34, .2, 0], .13, '#7f8a9a', { s: 10 }); for (const s of [-1, 1]) { m.ball(s * .38, s * .22, 0, .2, C.tinte, { s: 12, t: 8 }); for (const p of kreis(6, .13, 0)) m.ball(s * .38 + p[0], s * .22 + s * .14, p[2], .03, '#dff0ff', { s: 5, t: 4, ...L(1.8) }); } }, upd(o, t, it) { o.set(0, .95, 0, t * (it.e >= 0 ? .5 : .08) + it.seed * 6); } },
    { n: 6, build(m) { m.ball(0, 0, 0, .16, '#ffffff', { ...P, s: 12, t: 8, g: .7 }); m.torus(0, 0, 0, .25, .018, '#ffe9a8', { s: 18, q: 4, g: .7 }); }, tint: k => ['#ff8a3d', '#7ab0ff', '#e3342b', '#ffd23f', '#59f0c8', '#c79bff'][k], upd(o, t, it, k) { const a = t * (.34 - k * .035) + k * 1.7 + it.seed, R = .7 + k * .26; o.set(cos(a) * R, 1.65 + sin(a + k) * .22, sin(a) * R, t, .55 + (k * 7 % 5) * .13, undefined, undefined, .3); } },
  ],
};
const roverAt = (o, t, it, k) => { const run = it.e >= 0 ? 1 : 0, park = [-2.9 + k * 1.16, 2.35]; if (!run) return o.set(park[0], .1, park[1], PI); const q = ss(0, 2, it.e) * (1 - ss(it.dur - 2, it.dur, it.e)), p = oval(((it.e * .058 + k * .155 + .2) % 1), 2.95, 1.75, .8), h = max(0, sin(p[0] * 2.1 + p[1])) * .2; o.set(mix(park[0], p[0], q), .1 + h * q, mix(park[1], p[1], q), mix(PI, PI + ((p[2] - PI + 9.42) % T2 - PI), q), 1, 1, 1, sin(t * 7 + k) * .05 * q, cos(t * 5 + k * 2) * .05 * q); };
X.rover = {
  tints: ['#ffffff'], pool: ['#dfe4ff', .8],
  build(m) {
    m.box(0, 0, 0, 7.96, .07, 5.96, '#9a96a6', { top: '#c3bfcc' }); const r = G.seeded(6); for (const [x, z, s] of [[-.9, -.3, .62], [1.0, .25, .5], [-3.4, -2.3, .45], [3.3, 2.1, .5], [3.3, -2.35, .36], [.1, -2.5, .3], [-3.5, .9, .3]]) { m.torus(x, .07, z, s, .11, '#b0abbb', { s: 18, q: 6, sy: .9 }); m.cyl(x, .07, z, s * .92, s * .92, .012, '#8b8698', { s: 18, b: 0, ao: 0 }); }
    for (let i = 0; i < 16; i++) m.ball(-3.7 + r() * 7.4, .07, -2.7 + r() * 5.2, .05 + r() * .09, '#a9a4b4', { s: 6, t: 4, sy: .7 });
    for (let i = 0; i < 14; i++) { const q = oval(i / 14, 3.55, 2.35, .8); if (q[1] > 1.9) continue; m.cyl(q[0], .07, q[1], .05, .05, .3, '#ffffff', { s: 6, ao: 0 }).ball(q[0], .4, q[1], .06, i % 2 ? '#ff5d8f' : '#59f0c8', { s: 7, t: 5, ...L(1.8, 5) }); }
    m.rod([0, .07, -.05], [0, 1.6, -.05], .03, C.stahl); m.box(.3, 1.2, -.05, .56, .36, .02, C.rot, { b: .005, ao: 0 }); m.quad(.3, 1.38, -.035, .5, .3, { uv: 'm_gg' });
    m.box(-2.9 + 6.4, .07, 2.55, .8, .7, .5, '#ffffff', PA);
  },
  parts: [{ n: 6, build(m) { m.box(0, .16, 0, .44, .1, .74, '#e9ebf2', { b: .03, ao: 0 }); m.box(0, .24, -.12, .36, .14, .34, '#ffffff', { ...P, b: .03, ao: 0 }); m.box(0, .34, -.28, .36, .28, .06, '#ffffff', { ...P, b: .02, ao: 0 }); for (const x of [-.27, .27]) for (const z of [-.27, 0, .27]) { m.push(x, .1, z, 0, 0, PI / 2); m.cyl(0, -.05, 0, .1, .1, .1, C.dunkel, { s: 9, b: .015 }); m.pop(); } m.rod([.16, .3, .28], [.16, .62, .28], .01, C.stahl, { s: 4 }); m.push(.16, .64, .28, 0, 1.0); m.cyl(0, 0, 0, .02, .1, .05, '#ffffff', { s: 10 }); m.pop(); m.box(0, .21, .38, .3, .04, .02, '#fff3c0', { b: .005, ao: 0, ...L(1.6) }); }, tint: k => ['#e3342b', '#1d56d8', '#ffc83d', '#1aa6a0', '#f2679b', '#f58024'][k], upd(o, t, it, k) { roverAt(o, t, it, k); } }],
  seat(o, t, it, i) { roverAt(o, t, it, i); o.y += .26; o.x -= sin(o.ry) * .1; o.z -= cos(o.ry) * .1; o.sx = o.sy = o.sz = .92; },
};
X.garten = {
  tints: ['#ffffff'], pool: ['#b8ffb0', 1.3],
  build(m) {
    m.box(0, 0, 0, 2.94, .34, 1.94, '#ffffff', P); m.box(0, .32, 0, 2.76, .05, 1.76, '#6b4a32', A0); m.box(0, .1, .975, 1.5, .18, .02, C.tinte, A0); m.quad(0, .19, .99, 1.4, .16, { uv: 'm_garten', ...L(1.1) });
    const r = G.seeded(5); for (let j = 0; j < 3; j++) for (let i = 0; i < 7; i++) { const x = -1.2 + i * .4, z = -.6 + j * .6, h = .5 + r() * .45; m.rod([x, .36, z], [x, .36 + h, z], .018, C.dgruen, { s: 4 }); for (let q = 0; q < 3; q++) m.ball(x + (r() - .5) * .16, .5 + h * q * .34, z + (r() - .5) * .16, .13 - q * .02, q & 1 ? '#5fc04f' : '#3f9f45', { s: 7, t: 5 }); if ((i + j) % 2) m.ball(x + .1, .5 + h * .4, z + .1, .055, '#ff4a3d', { s: 7, t: 5, g: .25 }).ball(x - .1, .45 + h * .6, z + .11, .05, '#ff4a3d', { s: 7, t: 5, g: .25 }); }
    for (const x of [-1.4, -.47, .47, 1.4]) { m.tube(Array.from({ length: 11 }, (_, i) => { const a = i / 10 * PI; return [x, .34 + sin(a) * 1.42, cos(a) * .9]; }), .028, '#ffffff', { s: 5 }); } m.rod([-1.4, 1.76, 0], [1.4, 1.76, 0], .028, '#ffffff'); for (const x of [-.94, 0, .94]) m.box(x, 1.58, 0, .5, .04, .1, '#e8a6ff', { ao: 0, bottom: 1, b: .01, ...L(1.6) });
    m.cyl(1.2, .34, -.72, .12, .12, .6, '#59c9e0', { s: 10, ao: 0 });
  },
  glass(m) { for (let i = 0; i < 10; i++) { const a = (i + .5) / 10 * PI; m.push(0, .34 + sin(a) * 1.4, cos(a) * .89, 0, -a + PI / 2 - PI / 2); m.pop(); } const id = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * PI; for (const x of [-1.4, 1.4]) id.push(m.vert(x, .34 + sin(a) * 1.4, cos(a) * .89, 0, sin(a), cos(a), 1, 1, 1, ...G.atlas.white, {})); } for (let i = 0; i < 14; i++) m.quadI(id[i * 2], id[i * 2 + 1], id[i * 2 + 3], id[i * 2 + 2]); },
  parts: [{ n: 8, build(m) { m.ball(0, 0, 0, .03, '#dffcff', { s: 6, t: 4, ...L(.9) }); }, upd(o, t, it, k) { const c = (t * .3 + k * .13) % 1; o.set(1.2 + sin(k * 4 + t) * .05, .95 + c * .8, -.7 + sin(k) * .05, 0, 1 - c * .5); } }],
};
X.solar = {
  tints: ['#ffffff'], pool: ['#bcd4ff', .6],
  build(m) { m.cyl(0, 0, 0, .3, .26, .12, C.dunkel, { s: 12 }).cyl(0, .12, 0, .06, .045, 1.55, '#e9ebf2', { s: 8, ao: 0 }); m.box(.0, .3, .1, .22, .3, .1, '#ffffff', PA); m.box(0, .42, .155, .12, .05, .01, '#59f0c8', { b: .003, ao: 0, ...L(1.6, 5) }); for (const s of [-1, 1]) m.rod([s * .28, .05, 0], [0, .5, 0], .02, C.stahl); },
  parts: [{ n: 1, build(m) { m.box(0, -.03, 0, 1.75, .05, .84, '#dfe4ee', { b: .01, ao: 0, bottom: 1 }); for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) m.box(-.71 + i * .284, .02, -.26 + j * .26, .26, .012, .235, (i + j) % 2 ? '#1f3f9a' : '#2a52bd', { b: .004, ao: 0, g: .15 }); }, upd(o, t, it) { o.set(0, 1.72, 0, sin(t * .05 + it.seed * 6) * .5, 1, 1, 1, .62); } }],
};

/* ================= Preistheke ================= */
X.theke = {
  tints: ['#f2679b', '#1aa6a0', '#7a3fb3'], pool: ['#ffd9f0', 1.3],
  build(m) {
    m.box(0, 0, .55, 2.9, .68, .46, '#ffffff', P); m.box(0, .68, .55, 2.98, .06, .56, C.weiss, A0); m.quad(0, .36, .786, 2.0, .36, { uv: 'm_preise', ...L(1.1) });
    m.box(0, 0, -.84, 2.9, 1.7, .14, '#ffffff', P); for (const s of [-1, 1]) m.box(s * 1.42, 0, -.5, .08, 1.7, .7, '#ffffff', P); for (const y of [.55, .95, 1.35]) m.box(0, y, -.6, 2.74, .05, .4, C.hholz, A0);
    const ted = (x, y, c, s = 1) => { m.push(x, y, -.55, 0, 0, 0, s); m.ball(0, .1, 0, .1, c, { s: 8, t: 6 }).ball(0, .24, .01, .075, c, { s: 8, t: 6 }); for (const e of [-1, 1]) m.ball(e * .055, .31, 0, .03, c, { s: 5, t: 4 }).ball(e * .08, .05, .07, .04, c, { s: 6, t: 4 }).ball(e * .026, .26, .073, .01, C.tinte, { s: 4, t: 3 }); m.ball(0, .23, .075, .025, '#fff', { s: 5, t: 4 }); m.pop(); };
    const F = [C.pink, C.himmel, C.gelb, C.mint, C.flieder, C.orange, C.weiss]; for (let i = 0; i < 6; i++) ted(-1.1 + i * .44, 1.4, F[i % 7], .95); for (let i = 0; i < 7; i++) i % 2 ? ted(-1.14 + i * .38, 1.0, F[(i + 3) % 7], .85) : m.cyl(-1.14 + i * .38, 1.0, -.55, .1, .1, .04, F[i], { s: 10, ao: 0 }).torus(-1.14 + i * .38, 1.14, -.55, .0, .0, '#fff', { s: 3, q: 3 }).ball(-1.14 + i * .38, 1.14, -.55, .1, F[(i + 1) % 7], { s: 9, t: 6, g: .2 }); for (let i = 0; i < 6; i++) m.box(-1.1 + i * .44, .6, -.55, .24, .22, .2, F[(i + 2) % 7], A0).box(-1.1 + i * .44, .6, -.448, .05, .22, .01, '#fff', { b: .002, ao: 0 });
    m.box(0, 1.72, -.5, 2.95, .34, .5, C.tinte, A0); m.quad(0, 1.89, -.245, 2.2, .3, { uv: 'm_tickets', ...L(1.3) }); birnen(m, [...linie([-1.4, 1.89, -.24], [-1.18, 1.89, -.24], 2), ...linie([1.18, 1.89, -.24], [1.4, 1.89, -.24], 2), ...linie([-1.4, 2.08, -.28], [1.4, 2.08, -.28], 14)], .042);
    leute(m, -.6, .12, 0, C.gelb, '#8f5c38'); m.cyl(.85, .74, .56, .14, .14, .2, '#dff4ff', { s: 12, ao: 0, g: .15 }); for (let i = 0; i < 7; i++) m.ball(.85 + cos(i * 2.4) * .07, .78 + i * .02, .56 + sin(i * 2.4) * .07, .035, F[i], { s: 5, t: 4 }); m.box(.2, .74, .58, .3, .03, .16, C.orange, { b: .008, ao: 0 });
  },
};

/* ================= Großprojekte ================= */
X.palast = {
  tints: ['#ffffff'], pool: ['#ffd27a', 1.6],
  build(m) {
    const W = '#fff4dc', Au = '#ffc53a'; m.box(0, 0, 0, 14.96, .1, 9.96, '#c9a26a', { top: '#f0dcb4' }); m.box(0, .1, -2.4, 13.6, .3, 4.6, W, { top: '#fff9ec', ao: 0 });
    const bogen = (x, y, z, w, h) => { m.box(x, y, z, w, h, .04, '#ffcf6a', { b: .01, ao: 0, g: 1, fx: 4 }); scheibe(m, x, y + h, z, w / 2, .04, '#ffcf6a', { s: 14, b: .005, g: 1, fx: 4 }); };
    const kup = (x, y, z, r) => { m.cyl(x, y, z, r * .86, r * .86, r * .22, W, { s: 18, ao: 0 }).torus(x, y + r * .22, z, r * .88, r * .06, Au, { s: 20, q: 5 }); m.ball(x, y + r * .72, z, r, Au, { s: 18, t: 12, sy: .92, g: .14 }); m.cyl(x, y + r * 1.42, z, r * .42, r * .04, r * .62, Au, { s: 12, g: .14 }).ball(x, y + r * 2.1, z, r * .1, Au, { s: 8, t: 6, g: .5 }); };
    m.box(0, .4, -2.8, 8.4, 2.3, 3.0, W, A0); m.box(0, 2.7, -2.8, 8.7, .18, 3.2, Au, A0); m.box(0, 2.88, -2.9, 4.0, 1.3, 2.4, W, A0); m.box(0, 4.18, -2.9, 4.3, .15, 2.6, Au, A0); kup(0, 4.33, -2.9, 1.15);
    for (const s of [-1, 1]) { kup(s * 3.1, 2.88, -2.7, .72); kup(s * 1.75, 4.33, -2.0, .32); m.cyl(s * 5.6, .4, -2.8, .78, .7, 4.2, W, { s: 18, ao: 0 }); for (const y of [1.6, 3.0]) m.torus(s * 5.6, y, -2.8, .78, .06, Au, { s: 20, q: 5 }); m.torus(s * 5.6, 4.6, -2.8, .84, .1, Au, { s: 20, q: 5 }); kup(s * 5.6, 4.62, -2.8, .72); for (let i = 0; i < 3; i++) for (const a of [PI / 2 - .5, PI / 2 + .5]) m.box(s * 5.6 + cos(a) * .72, .9 + i * 1.35, -2.8 + sin(a) * .72, .22, .46, .1, '#ffcf6a', { b: .02, ao: 0, g: 1, fx: 4 }); m.box(s * 4.55, .4, -2.6, 1.0, 1.9, 1.4, W, A0).box(s * 4.55, 2.3, -2.6, 1.1, .14, 1.5, Au, A0); }
    for (let i = 0; i < 9; i++) if (i !== 4) bogen(-3.6 + i * .9, .85, -1.29, .46, .85); bogen(0, .4, -1.27, 1.2, 1.15); for (const x of [-1.3, -.42, .42, 1.3]) bogen(x, 3.15, -1.69, .4, .5); for (let i = 0; i < 10; i++) m.cyl(-4.05 + i * .9, .4, -1.2, .09, .075, 2.2, '#fff9ec', { s: 9, ao: 0 }).cyl(-4.05 + i * .9, 2.5, -1.2, .1, .14, .14, Au, { s: 9, ao: 0 });
    m.box(0, 2.72, -1.16, 3.6, .56, .14, C.tinte, A0); m.quad(0, 3.0, -1.085, 3.1, .48, { uv: 'm_palast', ...L(1.4) }); birnen(m, [...linie([-4.2, 2.94, -1.18], [-1.95, 2.94, -1.18], 9), ...linie([1.95, 2.94, -1.18], [4.2, 2.94, -1.18], 9), ...kreis(18, 1.05, 4.6, 0, -2.9)], .065);
    // Wasserbecken und Treppe
    m.box(0, .1, 1.35, 10.4, .22, 2.2, W, A0); m.box(0, .26, 1.35, 10.0, .08, 1.8, '#3fb4e0', { b: .01, ao: 0, g: .4 }); for (let i = 0; i < 3; i++) m.box(0, .1 + i * .1, .02 - i * .22, 2.4, .1, .3, '#fff9ec', A0);
    for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) { const x = s * (6.2 + (i % 2) * .7), z = -.1 + i * 1.3; m.cyl(x, .1, z, .07, .05, 1.35, C.dholz, { s: 7, ao: 0 }); for (let j = 0; j < 7; j++) { const a = j * T2 / 7 + i; m.push(x, 1.45, z, a, -.35); m.box(0, 0, .32, .16, .03, .66, C.gruen, { b: .01, ao: 0, bottom: 1 }); m.pop(); } } }
    zaun(m, -6.4, 2.62, 6.4, 2.62, .72, Au);
  },
  parts: [{ n: 48, build(m) { m.ball(0, 0, 0, .085, '#e8faff', { s: 6, t: 4, ...L(1.0, 5) }); }, upd(o, t, it, k) { const run = it.e >= 0, j = k % 8, w = k >> 3, c = (t * .8 + w / 6) % 1, x = -4.4 + j * 1.257, h = run ? 1.1 + sin(t * 1.2 + j * .8) * .75 + (it.e > it.dur - 5 ? 1.2 : 0) : .3, dx = run ? sin(t * .9 + j) * .6 : 0; o.set(x + dx * c, .34 + 4 * h * c * (1 - c), 1.35 + (run ? cos(t * .7 + j) * .25 * c : 0), 0, .7 + c * .7); } }],
};
const rakH = it => { if (it.e < 0) return 0; const e = it.e, d = it.dur; if (e < 2.4) return 0; if (e < d * .42) { const q = (e - 2.4) / (d * .42 - 2.4); return q * q * 46; } if (e < d * .58) return 60; if (e < d - 1.6) { const q = 1 - (e - d * .58) / (d * .42 - 1.6); return q * q * 46; } return 0; };
const rakFlug = it => it.e >= 1.6 && it.e < it.dur - 1.6;
X.rakete = {
  tints: ['#ffffff'], pool: ['#ffcf9a', 1.2],
  build(m) {
    m.box(0, 0, 0, 12.96, .1, 9.96, '#8b8698', { top: '#b9b4c2' }); m.cyl(0, .1, -1.4, 2.9, 2.7, .3, '#e9ebf2', { s: 32, ao: 0 }); m.cyl(0, .4, -1.4, 1.5, 1.5, .02, C.tinte, { s: 26, b: 0, ao: 0 }); for (let i = 0; i < 12; i++) { m.push(0, .405, -1.4, i * T2 / 12); m.box(0, 0, 2.15, .34, .012, .7, i % 2 ? '#ffc83d' : C.tinte, { b: .002, ao: 0 }); m.pop(); }
    // Startturm
    for (const x of [-3.2, -2.3]) for (const z of [-1.85, -.95]) m.box(x, .1, z, .12, 7.4, .12, '#e3342b', A0); for (let i = 0; i < 8; i++) { const y = .8 + i * .92; for (const z of [-1.85, -.95]) m.rod([-3.2, y, z], [-2.3, y + .8, z], .035, '#e3342b', { s: 4 }); for (const x of [-3.2, -2.3]) m.rod([x, y, -1.85], [x, y + .8, -.95], .035, '#e3342b', { s: 4 }); m.box(-2.75, y, -1.4, 1.0, .06, 1.0, C.stahl, A0); } m.box(-2.75, 7.5, -1.4, 1.2, .16, 1.2, C.weiss, A0); m.rod([-2.75, 7.6, -1.4], [-2.75, 8.7, -1.4], .04, C.stahl); m.ball(-2.75, 8.75, -1.4, .11, '#ff5a4a', { s: 8, t: 6, ...L(2, 5) });
    for (const y of [3.0, 5.4]) m.box(-1.55, y, -1.4, 1.5, .16, .34, C.stahl, A0); birnen(m, [...linie([-2.22, .6, -.88], [-2.22, 7.3, -.88], 15), ...kreis(20, 2.78, .44, 0, -1.4)], .06);
    // Kuppeln, Tanks, Tribüne
    for (const [x, z, r] of [[4.6, -3.2, 1.25], [3.1, -4.0, .8], [-5.0, -3.4, 1.1]]) { m.cyl(x, .1, z, r, r, .3, '#ffffff', { ...P, s: 22, ao: 0 }); m.ball(x, .4, z, r * .96, '#dfe9f5', { s: 20, t: 8, half: 1, g: .12 }); m.torus(x, .42, z, r * .97, .05, '#59c9e0', { s: 24, q: 5, ...L(1.4, 3) }); }
    for (const x of [4.6, 5.5]) { m.cyl(x, .1, -.6, .36, .36, 1.5, '#ffffff', { s: 14, ao: 0 }).ball(x, 1.6, -.6, .36, '#ffffff', { s: 14, t: 6, half: 1 }); m.torus(x, .9, -.6, .37, .03, C.rot, { s: 16, q: 4 }); } m.tube([[4.6, .3, -.3], [3.4, .3, .2], [2.4, .3, -.6]], .07, C.stahl, { s: 6 });
    m.box(0, .1, 3.7, 9.4, .14, 1.9, '#5d5169', A0); zaun(m, -4.7, 2.7, 4.7, 2.7, .75, '#ffffff'); m.box(5.4, .1, 3.0, 1.5, .8, .5, '#ffffff', PA); m.quad(5.4, .55, 3.256, 1.3, .36, { uv: 'm_rakete', ...L(1.2) });
  },
  parts: [
    { n: 1, build(m) {
      m.cyl(0, 0, 0, .5, .7, .5, C.dunkel, { s: 18, ao: 0 }).cyl(0, .5, 0, .78, .86, 2.0, '#ffffff', { s: 22, ao: 0 }).cyl(0, 2.5, 0, .86, .74, 2.0, '#ffffff', { s: 22, ao: 0 }).cyl(0, 4.5, 0, .74, .05, 1.9, C.rot, { s: 22 }); m.torus(0, 2.5, 0, .87, .07, C.rot, { s: 24, q: 5 }).torus(0, 4.5, 0, .75, .06, C.gold, { s: 24, q: 5 }); m.rod([0, 6.3, 0], [0, 6.9, 0], .025, C.stahl);
      for (let i = 0; i < 4; i++) { m.push(0, 0, 0, i * PI / 2 + PI / 4); m.ext(0, [[.7, .1], [1.6, -.35], [1.6, .5], [.8, 1.9]], .12, C.rot, { ao: 0 }); m.pop(); } for (const y of [3.0, 3.8]) { scheibe(m, 0, y, .8, .24, .1, C.gold, { s: 18, b: .02 }); scheibe(m, 0, y, .84, .18, .06, '#8fe4ff', { s: 16, b: .01, g: .9 }); } m.quad(0, 1.5, .87, .95, .32, { uv: 'm_gg' });
    }, upd(o, t, it) { const h = rakH(it); if (h > 44) return o.hide(); const s = it.e > .6 && h < 3 && rakFlug(it) ? .03 : 0; o.set(sin(t * 61) * s, .75 + h, -1.4 + cos(t * 53) * s); } },
    { n: 10, build(m) { m.ball(0, 0, 0, .34, '#ffb24d', { s: 8, t: 6, ...L(1.9, 6) }); }, upd(o, t, it, k) { const h = rakH(it); if (!rakFlug(it) || h > 44) return o.hide(); const c = (t * 3.2 + k * .1) % 1, a = k * 2.4; o.set(cos(a) * .28 * c, .7 + h - c * 1.7, -1.4 + sin(a) * .28 * c, 0, 1.15 - c * .95); } },
    { n: 14, build(m) { m.ball(0, 0, 0, .5, '#f0eef4', { s: 9, t: 6 }); }, upd(o, t, it, k) { const h = rakH(it); if (!rakFlug(it) || h > 14) return o.hide(); const c = (t * .7 + k * .137) % 1, a = k * 1.9; o.set(cos(a) * (.6 + c * 2.6), .5 + c * .5, -1.4 + sin(a) * (.6 + c * 2.2), 0, (.5 + c * 1.2) * (1 - c * .7)); } },
  ],
  seat(o, t, it) { if (it.e >= .8 && it.e < it.dur - .6) o.pose = 'hide'; else if (it.e < 0) o.pose = 'stand'; },
};

/* ================= Baustelle der Großprojekte ================= */
G.BAU = [1, 2, 3].map(ph => m => {
  m.box(0, 0, 0, 14.9, .05, 9.9, '#a5825c', { top: '#b9946a' });
  for (const [x0, z0, x1, z1] of [[-7.3, 4.8, 7.3, 4.8], [-7.3, -4.8, 7.3, -4.8], [-7.3, -4.8, -7.3, 4.8], [7.3, -4.8, 7.3, 4.8]]) { const l = Math.hypot(x1 - x0, z1 - z0), n = Math.round(l / 1.45); for (let i = 0; i < n; i++) { const q = (i + .5) / n, w = l / n - .08; m.push(mix(x0, x1, q), 0, mix(z0, z1, q), x0 === x1 ? PI / 2 : 0); m.box(0, .3, 0, w, .22, .05, i % 2 ? C.rot : '#ffffff', { b: .01, ao: 0 }); for (const s of [-1, 1]) m.box(s * w * .4, .05, 0, .05, .5, .05, C.stahl, A0); m.pop(); } }
  m.box(0, .05, -.4, 11, .22, 6.6, C.beton, { top: '#d0cbd2', ao: 0 }); for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) m.rod([-5 + i * 2, .27, -3.3 + j * 2], [-5 + i * 2, .27 + .5, -3.3 + j * 2], .03, '#8a5a3a', { s: 4 });
  const H = [0, 2.2, 4.2][ph - 1]; if (H) { for (let i = 0; i < 6; i++) for (const z of [-3.3, 2.4]) m.rod([-5 + i * 2, .27, z], [-5 + i * 2, H + .9, z], .05, C.gelb, { s: 5 }); for (let y = 1.1; y <= H + .2; y += 1.05) for (const z of [-3.3, 2.4]) { m.box(0, y, z, 10.4, .07, .6, C.hholz, A0); m.rod([-5, y + .55, z], [5, y + .55, z], .03, C.gelb, { s: 4 }); } for (const x of [-5, -1, 3]) for (const z of [-3.3, 2.4]) m.rod([x, .3, z], [x + 2, H + .5, z], .03, C.gelb, { s: 4 }); }
  // Material
  for (let i = 0; i < 5; i++) m.box(-5.9, .05 + (i / 3 | 0) * .16, 3.2 + (i % 3) * .3 - (i > 2 ? -.15 : 0), 2.0, .14, .24, i % 2 ? '#c0553d' : '#d0694f', { b: .01, ao: 0 }); for (let i = 0; i < 6; i++) m.box(5.2, .05 + (i >> 1) * .3, 3.1 + (i & 1) * .75, 1.1, .28, .66, C.hholz, { b: .02, ao: 0 }); m.cyl(2.9, .05, 3.7, .9, .1, .6, '#d9bb84', { s: 12, b: 0, ao: 0 });
  m.box(-2.7, .05, 3.75, 2.3, 1.1, 1.0, '#ffc83d', A0).box(-2.7, .5, 4.26, .8, .4, .02, '#bfe6f5', { b: .005, ao: 0, g: .6, fx: 4 }).box(-1.9, .1, 4.26, .4, .85, .02, C.dunkel, { b: .005, ao: 0 });
  // Kran
  m.box(6.2, .05, -3.7, 1.3, .3, 1.3, C.beton, A0); for (const x of [5.95, 6.45]) for (const z of [-3.95, -3.45]) m.box(x, .3, z, .08, 6.6, .08, C.gelb, A0); for (let i = 0; i < 9; i++) for (const s of [-.25, .25]) m.rod([5.95, .4 + i * .7, -3.7 + s], [6.45, 1.1 + i * .7, -3.7 + s], .025, C.gelb, { s: 4 });
});
G.BAUKRAN = { build(m) { m.box(0, 0, 0, .7, .5, .7, '#ffffff', { ao: 0 }).box(0, .1, .36, .5, .3, .02, '#8fd4ee', { b: .005, ao: 0, g: .5 }); m.box(-3.3, .5, 0, 7.6, .1, .1, C.gelb, A0).box(-3.3, .8, 0, 7.6, .06, .06, C.gelb, A0); for (let i = 0; i < 10; i++) m.rod([.4 - i * .75, .55, 0], [.02 - i * .75, .82, 0], .02, C.gelb, { s: 4 }); m.box(1.7, .5, 0, 2.2, .1, .1, C.gelb, A0).box(2.4, .1, 0, .7, .5, .5, C.beton, A0); m.rod([0, .6, 0], [0, 1.6, 0], .05, C.gelb).rod([0, 1.55, 0], [-5.5, .85, 0], .015, C.tinte, { s: 3 }).rod([0, 1.55, 0], [2.4, .6, 0], .015, C.tinte, { s: 3 }); m.rod([-4.6, .5, 0], [-4.6, -1.6, 0], .012, C.tinte, { s: 3 }).box(-4.6, -1.95, 0, .9, .3, .5, C.hholz, A0); } };

/* =====================================================================
   Umbauten: alle zehn Stufen kommt ein Teil dazu und bleibt.
     1 neuer Lack   2 Leuchtsockel   3 Lichterschild   4 Podest
     5 Chrom        6 Neonbogen      7 Scheinwerfer    8 Goldrand
     9 Goldausgabe  10 Legende mit Krone, Ringen und Funken
   Gebaut wird für die Größe jedes Geräts: w, d = Grundfläche, h = Höhe
   ===================================================================== */
const LACK = ['#ff5a4a', '#2f7bff', '#ff8a1f', '#12b7a6', '#ff5fa2', '#8d4bd6'];
G.LACK = LACK;
/* Lack je Umbaustufe: ab 1 kräftige Farben, 9 ganz in Gold, 10 Mitternacht mit Goldteilen */
G.lackVon = (h, n) => n >= 10 ? '#3a1c6e' : n === 9 ? '#ffb822' : LACK[(h + n * 2 - 2 + (n > 5 ? 1 : 0)) % LACK.length];
G.umbau = function (w, d, h) {
  const gr = min(1.7, .72 + (w + d) * .1), W = w / 2 + .03, D = d / 2 + .03, H = min(h, 3.4), hoch = min(h + .06, 4.6), klein = w <= 1.05, S = klein ? 1 : min(2.1, .8 + w * .17), kn = klein ? .052 : .052 * S * .8, X4 = [[-W, -D], [W, -D], [-W, D], [W, D]];
  const rahmen = (m, y, r, c, o, a = 0) => { for (const s of [-1, 1]) m.rod([-W - a, y, s * (D + a)], [W + a, y, s * (D + a)], r, c, o).rod([s * (W + a), y, -D - a], [s * (W + a), y, D + a], r, c, o); for (const [x, z] of X4) m.ball(x + Math.sign(x) * a, y, z + Math.sign(z) * a, r, c, { s: 6, t: 4, ...o }); };
  return [
    null, null,
    /* 2 Leuchtsockel */ m => { rahmen(m, .07, .035 * S, '#ffffff', { ...P, g: 1.9, fx: 3, s: 6 }, .02); },
    /* 3 Lichterschild über dem Gerät */ m => {
      const b = min(w * .92, 3.4), y = hoch + .1 * S, z = klein ? -.1 : -D * .55, hh = .22 * S; for (const s of [-1, 1]) m.rod([s * b * .36, max(.4, y - .35 * S), z], [s * b * .36, y + .02, z], .02 * S, C.stahl);
      m.box(0, y, z, b, hh, .07 * S, C.tinte, { b: .03, ao: 0 }); for (let i = 0; i < 3; i++) stern(m, (i - 1) * b * .27, y + hh / 2, z + .042 * S, hh * .36, '#ffd23f', { g: 1.7, fx: 5 }); const n = max(4, Math.round(b / (.15 * S))); birnen(m, [...linie([-b / 2 + .04, y + hh * .95, z + .045 * S], [b / 2 - .04, y + hh * .95, z + .045 * S], n), ...linie([-b / 2 + .04, y + hh * .07, z + .045 * S], [b / 2 - .04, y + hh * .07, z + .045 * S], n)], .03 * S);
    },
    /* 4 Podest */ m => { m.box(0, -.0, 0, w + .1, .055, d + .1, '#ffffff', { ...P, b: .02 }); for (const [x, z] of X4) m.box(x * .96, .0, z * .96, .14 * S, .1 * S, .14 * S, C.gold, { b: .02, ao: 0 }); for (const s of [-1, 1]) m.box(0, .02, s * (D + .035), w * .8, .025, .012, '#fff0b0', { b: .004, ao: 0, g: 1.5, fx: 1 });
      if (w > 3) for (const [x, z] of X4) { const y = min(H, 2.2) + .7; m.rod([x, .05, z], [x, y, z], .035, C.stahl, { s: 6 }).ball(x, y + .04, z, .07, C.gold, { s: 7, t: 5 }); for (let i = 0; i < 3; i++) m.box(x + (.15 + i * .24) * -Math.sign(x), y - .44 + Math.sin(i) * .03, z, .25, .38, .025, i % 2 ? '#ffffff' : '#fefefe', i % 2 ? { b: 0, ao: 0 } : { ...P, b: 0, ao: 0 }); } },
    /* 5 Chrom: Eckstangen und Reling */ m => { const y = min(H * .62, 1.1 * S); for (const [x, z] of X4) if (klein || z > 0 || h > 1.2) m.rod([x, .03, z], [x, y, z], .028 * S, '#e4e9f2', { s: 8 }).ball(x, y + .02, z, .05 * S, '#f4f7fc', { s: 9, t: 6 }); for (const s of [-1, 1]) m.rod([s * W, y * .92, -D], [s * W, y * .92, D], .02 * S, '#e4e9f2', { s: 7 }); },
    /* 6 Neonbogen */ m => { const y0 = hoch * (klein ? .75 : .55), r = .034 * S, z = klein ? -D * .5 : -D * .86, top = hoch + (klein ? .5 : .42) * S; for (const [k, c] of [[0, 0], [.075 * S, 1]]) m.tube(Array.from({ length: 17 }, (_, i) => { const a = i / 16 * PI; return [cos(a) * (W + .04 + k), y0 + sin(a) * (top - y0 + k), z]; }), r, c ? '#ffffff' : '#59f0c8', { s: 6, ...(c ? P : {}), g: 1.9, fx: 5 }); },
    /* 7 Scheinwerfer */ m => { for (const s of [-1, 1]) { const x = s * W, y = min(H * .9, 2.6), z = -D * .7; m.rod([x, min(H * .4, 1), z], [x + s * .06, y + .12 * S, z], .022 * S, C.dunkel); m.push(x + s * .06, y + .14 * S, z, s * -.5, .75); m.cyl(0, -.1 * S, 0, .085 * S, .06 * S, .16 * S, C.dunkel, { s: 10 }); m.pop(); m.ball(x + s * .03, y + .1 * S, z + .09 * S, .07 * S, s < 0 ? '#ff5fa2' : '#5ab4ff', { s: 9, t: 6, g: 2.4, fx: 3 }); } },
    /* 8 Goldrand */ m => { rahmen(m, .115, .03 * S, C.gold, { s: 7, g: .18 }, .05); const y = hoch * (klein ? .97 : .8); if (klein) { for (const s of [-1, 1]) m.rod([s * W, .1, D * .55], [s * W, y, D * .1], .022, C.gold, { s: 6, g: .15 }); } else rahmen(m, min(1.05, H * .5), .022 * S, C.gold, { s: 6, g: .15 }, .03); for (const [x, z] of X4) m.ball(x + Math.sign(x) * .05, .14, z + Math.sign(z) * .05, .055 * S, C.gold, { s: 8, t: 6, g: .2 }); },
    /* 9 Goldausgabe: Wappen vorn */ m => { const y = klein ? .3 : .28, z = D + .05; m.push(0, y, z); m.box(0, -.09 * S, 0, .32 * S, .2 * S, .03, C.gold, { b: .02, ao: 0, g: .25 }); stern(m, 0, .01 * S, .022, .075 * S, '#fff6c8', { g: 1.4, fx: 5 }); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) m.ball(s * (.2 + i * .045) * S, (-.05 + i * .045) * S, 0, .034 * S, C.gold, { s: 6, t: 4, sy: 1.6, sz: .5, g: .2 }); m.pop(); },
    /* 10 Krone */ m => { const y = hoch + (klein ? .34 : .4) * S, z = klein ? -.1 : -D * .5, r = .17 * S; m.cyl(0, y, z, r, r * 1.08, .11 * S, C.gold, { s: 16, g: .3 }); for (let i = 0; i < 6; i++) { const a = i * T2 / 6 + PI / 6; m.cyl(cos(a) * r, y + .1 * S, z + sin(a) * r, .05 * S, .004, .15 * S, C.gold, { s: 5, g: .3 }).ball(cos(a) * r, y + .26 * S, z + sin(a) * r, .028 * S, ['#ff5a4a', '#59f0c8', '#5ab4ff'][i % 3], { s: 6, t: 4, g: 1.8, fx: 5 }); } },
  ].map(f => f || null);
};
function stern(m, x, y, z, r, c, o) { const k = m.col(c).clone(), w = G.atlas.white, M0 = m.vert(x, y, z + r * .25, 0, 0, 1, k.r, k.g, k.b, ...w, o), I = Array.from({ length: 10 }, (_, i) => { const a = PI / 2 + i * PI / 5, q = i & 1 ? r * .45 : r; return m.vert(x + cos(a) * q, y + sin(a) * q, z, 0, 0, 1, k.r, k.g, k.b, ...w, o); }); for (let i = 0; i < 10; i++) m.tri(M0, I[i], I[(i + 1) % 10]); }
G.stern = stern;
/* kreisende Funken ab Legende */
G.FUNKE = m => { m.ball(0, 0, 0, .045, '#ffe08a', { s: 6, t: 4, ...L(2.2, 6) }); };
})();
