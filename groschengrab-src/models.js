/* =====================================================================
   GROSCHENGRAB · models.js
   Alle Geräte. Jedes Modell steht mittig auf seiner Grundfläche,
   Vorderseite nach +z.
     build(m)   feste Teile
     glass(m)   durchsichtige Teile
     parts      bewegte Teile: n Stück pro Gerät, upd(o, t, it, k) setzt o
     seat       bewegte Sitzplätze: seat(o, t, it, i)
     tints      Lackfarben (Flächen mit p:1 nehmen sie an)
     pool       Farbe des Lichtscheins am Boden, [Farbe, Stärke]
   it: { on: belegte Plätze, e: Sekunden seit Fahrtbeginn oder -1, seed, ok }
   ===================================================================== */
(function () {
'use strict';
const G = globalThis.G, C = G.C, PI = Math.PI, T2 = PI * 2;
const sin = Math.sin, cos = Math.cos, abs = Math.abs, min = Math.min, max = Math.max;
const mix = (a, b, t) => a + (b - a) * t, cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const P = { p: 1 };                                   // Lackfläche
const L = (g = 1, fx = 1) => ({ g, fx });             // leuchtend
const X = G.MODELS = {};

/* wiederkehrende Kleinteile */
const joystick = (m, x, y, z, c = C.rot) => m.cyl(x, y, z, .012, .012, .07, C.stahl, { s: 6 }).ball(x, y + .085, z, .034, c, { s: 8, t: 5 });
const knopf = (m, x, y, z, c, r = .026) => m.cyl(x, y, z, r, r, .02, c, { s: 8, b: .006, g: .5 });
const muenz = (m, x, y, z) => { m.box(x, y, z, .24, .24, .025, C.grau, { b: .01 }); for (const s of [-1, 1]) m.box(x + s * .055, y + .13, z + .014, .05, .055, .012, '#ff5a4a', { b: .004, ...L(1.2) }); };
const birnen = (m, pts, r = .045, c = '#ffe6a8') => pts.forEach((p, i) => m.ball(p[0], p[1], p[2], r, c, { s: 6, t: 4, g: 1.3 + (i % 3) * .001, fx: 3 }));
const linie = (a, b, n) => Array.from({ length: n }, (_, i) => a.map((v, j) => mix(v, b[j], n > 1 ? i / (n - 1) : 0)));

/* ------------------------------------------------------------------ */
X.video = {
  tints: ['#e3342b', '#1d56d8', '#ffc83d', '#1aa6a0', '#f2679b', '#7a3fb3', '#f58024'], pool: ['#9a7bff', .9], screens: 5,
  build(m) {
    m.ext(0, [[.32, 0], [.32, .6], [.44, .67], [.44, .74], [.2, .85], [.08, 1.2], [.28, 1.27], [.28, 1.42], [-.34, 1.42], [-.38, 1.2], [-.38, 0]], .64, C.dunkel);
    for (const s of [-1, 1]) m.ext(s * .35, [[.37, 0], [.37, .62], [.49, .68], [.49, .79], [.25, .9], [.15, 1.2], [.36, 1.28], [.36, 1.5], [-.38, 1.5], [-.42, 1.2], [-.42, 0]], .07, '#ffffff', P);
    m.box(0, 1.44, -.02, .64, .05, .68, '#ffffff', { ...P, b: .02 });
    m.quad(0, 1.035, .158, .52, .37, { rx: -.32, uv: 's_space', g: 1.1, fx: 7 });
    m.box(0, 1.28, .285, .62, .15, .03, '#fff3d0', { b: .01, ...L(1.1) });
    for (let i = 0; i < 5; i++) m.box(-.2 + i * .1, 1.315, .302, .055, .08, .01, ['#e3342b', '#2b1630', '#1d56d8', '#2b1630', '#e3342b'][i], { b: .003 });
    m.push(0, .795, .325, 0, .39);
    m.box(0, -.005, 0, .62, .02, .25, C.tinte, { b: .008 });
    joystick(m, -.17, .01, .0); knopf(m, .04, .01, .03, '#ffc83d'); knopf(m, .12, .01, -.01, '#59d0ff'); knopf(m, .2, .01, .03, '#ff5a4a');
    m.pop();
    muenz(m, 0, .16, .33);
  },
};

X.flipper = {
  tints: ['#7a3fb3', '#e3342b', '#0f7f86', '#f58024', '#1d56d8'], pool: ['#ff7ab8', 1],
  build(m) {
    for (const [x, z, h] of [[-.27, -.68, .55], [.27, -.68, .55], [-.27, .76, .48], [.27, .76, .48]]) m.rod([x * 1.1, 0, z * 1.04], [x, h, z], .03, C.stahl, { s: 6, r1: .035 });
    m.push(0, .5, .05, 0, .055);
    m.box(0, -.02, 0, .68, .32, 1.62, '#ffffff', P);
    m.flat(0, .306, .02, .56, 1.42, { uv: 'pf_flipper', g: .75 });
    for (const s of [-1, 1]) m.box(s * .315, .28, .02, .05, .07, 1.56, C.stahl, { b: .015 });
    m.box(0, .27, .8, .7, .08, .1, C.stahl, { b: .025 });
    for (const [x, z, c] of [[-.11, -.3, '#ff5d8f'], [.055, -.3, '#ffd23f'], [-.028, -.1, '#59f0c8']]) m.cyl(x, .305, z, .06, .05, .07, c, { s: 10, ...L(1.2, 5) }).cyl(x, .37, z, .068, .06, .02, '#ffffff', { s: 10, b: .006, g: .5 });
    m.cyl(.0, .305, -.52, .09, .09, .04, C.gelb, { s: 12, g: .6 });
    m.rod([.24, .12, .8], [.24, .12, .92], .016, C.stahl).ball(.24, .12, .93, .03, C.tinte, { s: 7, t: 5 });
    m.pop();
    m.box(0, .8, -.75, .3, .22, .16, C.dunkel);
    m.box(0, .98, -.78, .76, .62, .2, '#ffffff', P);
    m.box(0, 1.02, -.69, .68, .54, .04, C.tinte, { b: .012 });
    m.quad(0, 1.4, -.662, .62, .152, { uv: 'm_flipper', ...L(1.1) });
    m.quad(0, 1.19, -.662, .62, .22, { uv: 'mural', ...L(.9) });
    m.box(0, 1.05, -.665, .5, .035, .012, '#ff8a3d', { b: .003, ...L(1.2, 5) });
    m.cyl(0, 1.6, -.78, .06, .05, .07, '#ff5a4a', { s: 8, ...L(1.4, 5) });
  },
};

X.greifer = {
  tints: ['#e3342b', '#f2679b', '#1aa6a0', '#ffc83d'], pool: ['#fff0c0', 1],
  build(m) {
    m.box(0, 0, 0, .86, .6, .86, '#ffffff', P);
    m.box(0, .58, 0, .78, .04, .78, '#fff6dc', L(.35));
    const r = G.seeded(33), q = [C.pink, C.gelb, C.himmel, C.mint, C.orange, C.flieder, C.weiss];
    for (let i = 0; i < 17; i++) { const x = -.27 + r() * .54, z = -.27 + r() * .5, y = .66 + r() * .07, c = q[i % 7]; m.ball(x, y, z, .085, c, { s: 7, t: 5 }); if (i % 3 === 0) { m.ball(x - .05, y + .08, z, .03, c, { s: 5, t: 4 }).ball(x + .05, y + .08, z, .03, c, { s: 5, t: 4 }); } }
    for (const x of [-.4, .4]) for (const z of [-.4, .4]) m.box(x, .6, z, .055, .74, .055, '#ffffff', { ...P, ao: 0 });
    m.quad(0, .97, -.385, .74, .72, { col: '#fff0c8', ...L(.6) });
    m.box(0, 1.32, 0, .92, .24, .92, '#ffffff', P);
    m.quad(0, 1.44, .463, .78, .19, { uv: 'm_greifer', ...L(1.15) });
    m.quad(.463, 1.44, 0, .78, .19, { uv: 'm_greifer', ry: PI / 2, ...L(1.15) }).quad(-.463, 1.44, 0, .78, .19, { uv: 'm_greifer', ry: -PI / 2, ...L(1.15) });
    birnen(m, [[-.38, 1.57, .38], [-.13, 1.57, .38], [.13, 1.57, .38], [.38, 1.57, .38], [.38, 1.57, .0], [-.38, 1.57, 0], [.38, 1.57, -.38], [-.38, 1.57, -.38]], .038);
    m.box(0, .56, .47, .46, .07, .13, C.dunkel); joystick(m, -.12, .63, .48); knopf(m, .1, .63, .48, '#ff5a4a', .035);
    m.box(-.2, .1, .432, .26, .26, .02, C.tinte, { b: .008 });
  },
  glass(m) { for (const [x, z, r] of [[0, .4, 0], [.4, 0, PI / 2], [-.4, 0, -PI / 2]]) m.quad(x, .97, z, .75, .72, { ry: r, col: '#dff4ff' }); },
  parts: [{
    n: 1, build(m) {
      m.rod([0, 0, 0], [0, .6, 0], .012, C.stahl); m.cyl(0, -.04, 0, .06, .05, .07, C.stahl, { s: 8 });
      for (let i = 0; i < 3; i++) { const a = i * T2 / 3, x = cos(a), z = sin(a); m.rod([x * .05, -.02, z * .05], [x * .1, -.1, z * .1], .012, '#d8dde5').rod([x * .1, -.1, z * .1], [x * .045, -.17, z * .045], .011, '#d8dde5'); }
    },
    upd(o, t, it) { const q = it.on ? t * .9 + it.seed * 9 : 0, d = it.on ? Math.pow(max(0, sin(q * .8)), 6) : 0; o.set(sin(q * .7) * .2, 1.24 - d * .32, cos(q * .53) * .18, 0, 1, max(.35, .75 + d * .4), 1); },
  }],
};

X.lukas = {
  tints: ['#e3342b', '#1d56d8'], pool: ['#ffd27a', .9],
  build(m) {
    m.box(0, 0, -.06, .92, .13, .84, '#ffffff', P);
    m.box(0, .13, -.3, .5, 2.42, .13, C.weiss);
    m.quad(0, 1.34, -.232, .28, 2.2, { uv: 'scale' });
    birnen(m, [...linie([-.21, .3, -.22], [-.21, 2.45, -.22], 11), ...linie([.21, .3, -.22], [.21, 2.45, -.22], 11)], .034);
    m.box(0, 2.5, -.3, .74, .32, .17, '#ffffff', P); m.quad(0, 2.66, -.212, .62, .22, { uv: 'm_lukas', ...L(1.1) });
    m.cyl(0, 2.82, -.3, .17, .1, .15, C.gold, { s: 14, b: .05, g: .15 }).ball(0, 3.0, -.3, .045, C.gold, { s: 7, t: 5 });
    m.cyl(0, .13, .16, .17, .14, .09, C.dunkel, { s: 12 }).cyl(0, .22, .16, .1, .1, .03, C.rot, { s: 12 });
    m.rod([0, .2, .06], [0, .2, -.22], .03, C.stahl);
  },
  parts: [{
    n: 1, build(m) { m.box(0, 0, 0, .2, .1, .06, '#ff5a4a', { b: .02, g: .8 }); },
    upd(o, t, it) { const c = (t * .62 + it.seed) % 1, h = it.on ? (c < .22 ? ss(0, .22, c) : 1 - ss(.22, .9, c)) * (.7 + .3 * abs(sin(Math.floor(t * .62 + it.seed) * 2.7))) : 0; o.set(0, .3 + h * 2.12, -.215); },
  }],
};

X.korb = {
  tints: ['#1d56d8', '#f58024', '#e3342b', '#1aa6a0'], pool: ['#ffb27a', .8],
  build(m) {
    m.box(0, 0, 0, .94, .5, 1.86, '#ffffff', P);
    m.push(0, .5, .05, 0, .16); m.box(0, -.06, 0, .8, .08, 1.7, C.dunkel); m.pop();
    m.box(0, .38, .88, .94, .2, .1, C.dunkel);
    for (const s of [-1, 1]) { m.box(s * .44, .5, -.12, .05, .42, 1.56, '#ffffff', { ...P, ao: 0 }); m.rod([s * .44, .9, .64], [s * .44, 1.75, -.8], .018, C.stahl); m.rod([s * .44, .5, -.84], [s * .44, 1.8, -.84], .022, C.stahl); }
    m.box(0, 1.02, -.86, .84, .66, .05, C.weiss, { ao: 0 }); m.quad(0, 1.36, -.832, .78, .58, { uv: 'board' });
    m.torus(0, 1.16, -.62, .17, .018, C.orange, { s: 16, q: 5 }); m.cyl(0, .96, -.62, .1, .165, .2, '#ffffff', { s: 8, b: 0, cap: 0, under: 0 });
    m.box(0, 1.72, -.8, .92, .26, .16, C.tinte); m.quad(0, 1.85, -.715, .5, .19, { uv: 'm_korb', ...L(1.3, 5) });
    for (const [x, z] of [[-.22, .62], [.02, .68], [.24, .6]]) m.ball(x, .56, z, .1, C.orange, { s: 9, t: 6 });
  },
  parts: [{
    n: 1, build(m) { m.ball(0, 0, 0, .1, C.orange, { s: 9, t: 6 }); },
    upd(o, t, it) {
      if (!it.on) return o.hide(); const c = (t * .7 + it.seed) % 1;
      if (c < .55) { const q = c / .55; o.set(sin(it.seed * 40 + Math.floor(t * .7)) * .05 * (1 - q), mix(.95, 1.2, q) + sin(q * PI) * .95, mix(1.05, -.62, q)); }
      else { const q = (c - .55) / .45; o.set(0, mix(1.1, .52, q * q), mix(-.62, .5, q)); }
    },
  }],
};

X.hockey = {
  tints: ['#1d56d8', '#e3342b', '#7a3fb3', '#0f7f86'], pool: ['#7ae0ff', 1.1],
  build(m) {
    for (const z of [-.55, .55]) m.box(0, 0, z, .62, .42, .34, C.dunkel);
    m.box(0, .4, 0, .98, .24, 1.88, '#ffffff', P);
    m.box(0, .37, 0, .9, .04, 1.78, '#7af2ff', { b: .01, ao: 0, ...L(1.5) });
    m.flat(0, .652, 0, .84, 1.72, { uv: 'pf_hockey', g: .4 });
    for (const s of [-1, 1]) { m.box(s * .45, .62, 0, .07, .08, 1.88, C.weiss, { ao: 0 }); for (const q of [-1, 1]) m.box(q * .33, .62, s * .9, .24, .08, .07, C.weiss, { ao: 0 }); }
  },
  parts: [
    { n: 1, build(m) { m.cyl(0, 0, 0, .055, .055, .025, C.rot, { s: 12, g: .4 }); }, upd(o, t, it) { const q = t * 1.7 + it.seed * 5; it.on ? o.set((abs((q * 1.3) % 2 - 1) * 2 - 1) * .32, .66, sin(q) * .7) : o.set(0, .66, 0); } },
    { n: 2, build(m) { m.cyl(0, 0, 0, .085, .08, .035, C.gelb, { s: 12 }).cyl(0, .03, 0, .035, .03, .07, C.gelb, { s: 8 }); }, upd(o, t, it, k) { const s = k ? -1 : 1, q = t * 1.7 + it.seed * 5; o.set(it.on > k ? sin(q * 1.9 + k) * .24 : 0, .66, s * (.66 + (it.on > k ? sin(q * 2.1 + k * 2) * .1 : 0))); } },
  ],
};

X.racer = {
  tints: ['#e3342b', '#1d56d8', '#ffc83d', '#1aa6a0'], pool: ['#ff9a5a', 1],
  build(m) {
    m.box(0, 0, 0, 1.92, .1, 1.92, C.dunkel, { top: '#55495f' });
    for (const x of [-.48, .48]) {
      m.box(x, .1, .42, .5, .14, .5, '#ffffff', P); m.box(x, .24, .4, .36, .06, .4, C.tinte);
      m.push(x, .24, .68, 0, .2); m.box(0, 0, 0, .46, .56, .11, '#ffffff', { ...P, ao: 0 }).box(0, .06, -.045, .32, .4, .05, C.tinte, { ao: 0 }).box(0, .54, 0, .26, .14, .11, '#ffffff', { ...P, ao: 0 }); m.pop();
      m.box(x, .1, -.42, .64, .52, .42, '#ffffff', P); m.box(x, .56, -.3, .56, .08, .2, C.dunkel, { ao: 0 });
      m.push(x, .66, -.08, 0, 1.1); m.torus(0, 0, 0, .13, .024, C.tinte, { s: 14, q: 5 }).box(0, -.02, 0, .24, .03, .04, C.stahl, { b: .01 }); m.pop();
      m.box(x, .66, -.62, .78, .56, .1, C.tinte, { ao: 0 }); m.quad(x, .94, -.566, .7, .47, { uv: 's_race', g: 1.15, fx: 2 });
    }
    m.box(0, 1.26, -.62, 1.84, .28, .16, '#ffffff', { ...P, ao: 0 }); m.quad(0, 1.4, -.536, 1.0, .24, { uv: 'm_racer', ...L(1.1) });
    birnen(m, [...linie([-.86, 1.4, -.53], [-.6, 1.4, -.53], 3), ...linie([.6, 1.4, -.53], [.86, 1.4, -.53], 3)], .04);
    m.box(-.9, .1, -.62, .08, 1.2, .12, C.dunkel).box(.9, .1, -.62, .08, 1.2, .12, C.dunkel);
  },
};

X.billard = {
  tints: ['#8f5c38', '#a5212a', '#5b3a63'], pool: ['#a8f0c0', .7],
  build(m) {
    for (const x of [-.6, .6]) for (const z of [-1.0, 1.0]) m.cyl(x, 0, z, .09, .13, .5, C.dholz, { s: 8 });
    m.box(0, .46, 0, 1.72, .26, 2.68, '#ffffff', P);
    m.box(0, .7, 0, 1.42, .03, 2.38, '#2aa06f', { b: .005, ao: 0, g: .08 });
    for (const s of [-1, 1]) { for (const q of [-1, 1]) m.box(s * .74, .7, q * .6, .07, .055, 1.04, '#1e7f57', { b: .015, ao: 0 }); m.box(0, .7, s * 1.22, 1.24, .055, .07, '#1e7f57', { b: .015, ao: 0 }); }
    for (const x of [-.74, .74]) for (const z of [-1.21, 0, 1.21]) m.cyl(x, .705, z, .085, .085, .025, '#1a0f1f', { s: 10, b: .004 });
    const q = [C.gelb, C.blau, C.rot, C.lila, C.orange, C.dgruen, C.dunkelrot, C.tinte, C.gelb, C.blau]; let n = 0;
    for (let r = 0; r < 4; r++) for (let i = 0; i <= r; i++) m.ball((i - r / 2) * .088, .77, -.42 - r * .077, .042, q[n++], { s: 8, t: 6 });
    m.ball(.4, .77, .2, .042, C.rot, { s: 8, t: 6 }).ball(-.5, .77, -.1, .042, C.gelb, { s: 8, t: 6 });
  },
  parts: [{ n: 1, build(m) { m.ball(0, 0, 0, .043, '#ffffff', { s: 8, t: 6 }); }, upd(o, t, it) { if (!it.on) return o.set(0, .77, .72); const q = t * .5 + it.seed * 7, e = Math.floor(q), f = 1 - Math.pow(1 - (q - e), 3), a = i => [sin(i * 12.9) * .55, sin(i * 7.7) * .95], A = a(e), B = a(e + 1); o.set(mix(A[0], B[0], f), .77, mix(A[1], B[1], f)); } }],
};

X.dance = {
  tints: ['#f2679b', '#7a3fb3', '#1aa6a0', '#f58024'], pool: ['#ff6ad0', 1.4],
  build(m) {
    m.box(0, 0, .28, 1.94, .14, 1.34, C.dunkel, { top: '#6a5a78' });
    m.box(0, .02, .955, 1.9, .06, .03, '#ff7ad9', { b: .006, ao: 0, ...L(1.5, 3) });
    for (const x of [-.47, .47]) { m.flat(x, .146, .34, .86, .86, { uv: 'pf_arrows', g: .85, fx: 5 }); m.tube([[x - .3, .1, .86], [x - .3, .62, .86], [x - .24, .7, .86], [x + .24, .7, .86], [x + .3, .62, .86], [x + .3, .1, .86]], .028, C.stahl); }
    m.box(0, 0, -.66, 1.94, .7, .56, '#ffffff', P); m.box(0, .7, -.74, 1.7, .86, .36, '#ffffff', { ...P, ao: 0 });
    m.box(0, .8, -.55, 1.24, .66, .03, C.tinte, { b: .01, ao: 0 }); m.quad(0, 1.13, -.53, 1.12, .56, { uv: 's_beat', g: 1.2, fx: 2 });
    for (const x of [-.68, .68]) { m.push(x, .36, -.375, 0, PI / 2); m.cyl(0, 0, 0, .23, .23, .03, C.tinte, { s: 16, b: .01, under: 0 }).cyl(0, .02, 0, .12, .16, .025, C.stahl, { s: 14, b: .01 }).torus(0, .025, 0, .23, .018, '#59f0c8', { s: 18, q: 5, ...L(1.4, 5) }); m.pop(); }
    m.box(0, 1.56, -.7, 1.5, .28, .26, C.tinte, { ao: 0 }); m.quad(0, 1.7, -.565, .62, .238, { uv: 'm_tanz', ...L(1.2) });
    for (const x of [-.91, .91]) m.cyl(x, .7, -.6, .055, .055, 1.05, '#7af2ff', { s: 8, ...L(1.5, 3) });
  },
};

X.vr = {
  tints: ['#1aa6a0', '#7a3fb3', '#1d56d8'], pool: ['#59f0c8', 1.3],
  build(m) {
    for (const x of [-.47, .47]) {
      m.cyl(x, 0, 0, .46, .46, .1, C.dunkel, { s: 20, top: '#5d5169' }); m.torus(x, .1, 0, .43, .02, '#59f0c8', { s: 24, q: 5, ...L(1.6, 5) });
      m.torus(x, .62, 0, .4, .035, '#ffffff', { ...P, s: 20, a0: PI * .72, arc: PI * 1.56 });
      for (const a of [PI * .75, PI * 1.5, PI * 2.25]) m.rod([x + cos(a) * .4, .1, sin(a) * .4], [x + cos(a) * .4, .62, sin(a) * .4], .022, C.stahl);
    }
    m.box(0, 0, -.78, .7, 1.7, .22, '#ffffff', P); m.box(0, .98, -.665, .6, .44, .02, C.tinte, { b: .006, ao: 0 }); m.quad(0, 1.2, -.652, .52, .37, { uv: 's_space', g: 1.2, fx: 2 });
    m.box(0, 1.68, -.78, .76, .3, .26, C.tinte, { ao: 0 }); m.quad(0, 1.83, -.645, .47, .24, { uv: 'm_vr', ...L(1.2) });
    m.tube([[-.47, 1.75, 0], [-.4, 1.9, -.5], [0, 1.9, -.75], [.4, 1.9, -.5], [.47, 1.75, 0]], .025, C.stahl);
  },
};

X.bowling = {
  tints: ['#0f7f86', '#7a3fb3', '#e3342b'], pool: ['#8ff0ff', .9],
  build(m) {
    m.box(0, 0, 0, 3.96, .1, 7.96, C.dholz, { top: '#b67a48' });
    m.box(0, .1, 3.02, 3.9, .02, 1.86, '#dba870', { b: .004, ao: 0 });
    for (const x of [-1, 1]) {
      m.box(x, .1, -.72, 1.42, .03, 5.6, C.tinte, { b: .004, ao: 0 });
      m.box(x, .1, -.72, 1.04, .06, 5.6, '#f0cb92', { b: .008, ao: 0 });
      for (let i = -3; i <= 3; i++) m.box(x + i * .14, .158, 1.1 - (3 - abs(i)) * .13, .035, .008, .12, '#8f3b2a', { b: .002, ao: 0 });
      for (let i = -2; i <= 2; i++) m.box(x + i * .2, .158, 1.9, .03, .008, .03, '#8f3b2a', { b: .002, ao: 0 });
      m.quad(x, 1.26, -3.42, 1.86, .62, { uv: 'mural', ...L(.8) });
      m.box(x, .16, 2.02, 1.04, .006, .035, C.rot, { b: .001, ao: 0 });
    }
    m.box(0, .1, -3.74, 3.92, .82, .34, C.tinte, { ao: 0 });
    m.box(0, .92, -3.6, 3.96, .74, .3, '#ffffff', { ...P, ao: 0 });
    for (const x of [-1.93, 0, 1.93]) m.box(x, .1, -.86, .12, .16, 5.5, '#ffffff', { ...P, ao: 0 });
    m.box(0, 1.62, -3.52, 1.7, .36, .16, C.tinte, { ao: 0 }); m.quad(0, 1.8, -3.43, 1.3, .3, { uv: 'm_bowl', ...L(1.2) });
    birnen(m, [...linie([-1.86, 1.7, -3.5], [-1.0, 1.7, -3.5], 5), ...linie([1.0, 1.7, -3.5], [1.86, 1.7, -3.5], 5)], .05);
    m.box(0, .12, 2.72, .36, .3, 1.0, C.dunkel); m.box(0, .42, 2.72, .22, .03, .9, C.stahl, { b: .01, ao: 0 });
    [C.rot, C.blau, C.lila, C.gelb].forEach((c, i) => m.ball(0, .52, 2.42 + i * .2, .095, c, { s: 9, t: 6 }));
    m.rod([0, .4, 2.12], [0, 1.24, 2.12], .03, C.stahl); for (const s of [-1, 1]) { m.box(s * .3, 1.06, 2.12, .5, .34, .06, C.tinte, { ao: 0 }); m.quad(s * .3, 1.23, 2.155, .44, .28, { uv: 's_bubble', g: 1, fx: 2 }); }
  },
  parts: [
    { n: 2, build(m) { let n = 0; for (let r = 0; r < 4; r++) for (let i = 0; i <= r; i++) { const x = (i - r / 2) * .21, z = -r * .19; m.cyl(x, 0, z, .05, .032, .19, C.weiss, { s: 8, b: .01, ao: 0 }).ball(x, .235, z, .04, C.weiss, { s: 7, t: 5 }).cyl(x, .15, z, .037, .036, .025, C.rot, { s: 8, b: 0, cap: 0 }); n++; } },
      upd(o, t, it, k) { const c = (t * .28 + it.seed + k * .43) % 1, on = it.on > k * 2; const f = on && c > .5 && c < .8 ? 1 : 0; o.set(k ? 1 : -1, .16 + (on && c >= .8 ? (1 - ss(.8, .95, c)) * 1 : 0), -2.55, 0, f ? .001 : 1); } },
    { n: 2, build(m) { m.ball(0, 0, 0, .115, C.lila, { s: 10, t: 7 }); m.ball(.03, .1, .02, .02, C.tinte, { s: 5, t: 3 }); },
      upd(o, t, it, k) { const c = (t * .28 + it.seed + k * .43) % 1; if (!(it.on > k * 2) || c < .12 || c > .62) return o.hide(); const q = (c - .12) / .5; o.set((k ? 1 : -1) + sin(q * PI) * .16 * sin(k * 5 + Math.floor(t * .28 + it.seed)), .275, mix(2.0, -3.5, q), 0, 1, 1, 1, -q * 26); } },
  ],
};

X.golf = {
  tints: ['#ffffff'], pool: ['#d06aff', 1.5],
  build(m) {
    m.box(0, 0, 0, 5.96, .08, 4.96, '#2b1544', { top: '#38205a' });
    const bahn = (x, z, w, d, c, r) => { m.box(x, .08, z, w, .05, d, c, { b: .01, ao: 0, g: .55 }); for (const s of [-1, 1]) { m.box(x + s * (w / 2 + .04), .08, z, .08, .13, d + .16, r, { b: .02, ao: 0, g: .9 }); m.box(x, .08, z + s * (d / 2 + .04), w + .16, .13, .08, r, { b: .02, ao: 0, g: .9 }); } };
    const loch = (x, z, c) => { m.cyl(x, .13, z, .07, .07, .004, '#12081c', { s: 10, b: 0, ao: 0 }); m.rod([x, .13, z], [x, .72, z], .012, '#fff'); m.quad(x + .12, .63, z, .24, .16, { col: c, g: .9 }).quad(x + .12, .63, z, .24, .16, { col: c, g: .9, ry: PI }); };
    bahn(-2.15, .2, 1.05, 3.5, '#1fbf8f', '#59f0c8'); loch(-2.15, -1.2, '#59f0c8');
    bahn(-.6, -.6, 1.05, 2.9, '#3f6bff', '#7ab0ff'); loch(-.6, -1.75, '#7ab0ff');
    bahn(.95, .2, 1.05, 3.4, '#e23f9f', '#ff8ad0'); loch(.95, -1.2, '#ff8ad0');
    bahn(2.35, -.5, .85, 3.0, '#f08a24', '#ffd23f'); loch(2.35, -1.7, '#ffd23f');
    m.cyl(-.6, .1, -.7, .36, .24, .95, '#fff2d8', { s: 10, ao: 0, g: .25 }).cyl(-.6, 1.05, -.7, .33, .02, .4, C.rot, { s: 10, g: .4 }); m.box(-.6, .13, -.36, .2, .22, .1, C.tinte, { ao: 0 });
    m.push(-2.15, .5, .35, 0, 0, PI / 2); m.torus(0, 0, 0, .4, .05, '#59f0c8', { s: 20, q: 6, ...L(1.2) }); m.pop();
    m.box(.95, .13, -.1, 1.0, .1, .5, '#8d2f73', { ao: 0, g: .3 }); m.box(.72, .22, -.1, .12, .3, .5, C.flieder, { ao: 0, g: .4 }).box(1.18, .22, -.1, .12, .3, .5, C.flieder, { ao: 0, g: .4 });
    for (const [x, z, s, c] of [[-1.38, 1.6, 1, '#ff5d8f'], [-1.3, -2.1, .8, '#ffd23f'], [.2, 1.45, 1.15, '#59f0c8'], [1.72, 1.5, .8, '#ff5d8f'], [2.6, 1.7, 1, '#7ab0ff']]) m.cyl(x, .08, z, .07 * s, .05 * s, .22 * s, '#f6ecff', { s: 8, ao: 0, g: .4 }).ball(x, .28 * s + .02, z, .2 * s, c, { half: 1, s: 10, t: 4, ...L(.9) });
    for (const s of [-1, 1]) m.box(s * 1.05, 0, 2.38, .1, 1.2, .1, '#7a3fb3'); m.box(0, 1.14, 2.38, 2.4, .42, .12, '#1b0f3b', { ao: 0 }); m.quad(0, 1.35, 2.446, 1.6, .39, { uv: 'm_golf', ...L(1.4) });
  },
  parts: [
    { n: 1, build(m) { for (let i = 0; i < 4; i++) { m.push(0, 0, 0, 0, 0, i * PI / 2); m.box(0, .06, 0, .13, .52, .02, '#ffffff', { b: .008, ao: 0, g: .8 }); m.pop(); } m.ball(0, 0, .02, .05, C.gelb, { s: 7, t: 5 }); }, upd(o, t, it) { o.set(-.6, .98, -.38, 0, 1, 1, 1, 0, t * .9 + it.seed * 6); } },
    { n: 4, build(m) { m.ball(0, 0, 0, .05, '#ffffff', { s: 7, t: 5, ...L(1) }); }, upd(o, t, it, k) { const X0 = [-2.0, -.55, .95, 2.25][k], z0 = [.75, -.55, .7, -.65][k], z1 = [-1.15, -1.7, -1.15, -1.65][k]; if (it.on <= k) return o.set(X0 - .12, .18, z0); const c = (t * .22 + it.seed + k * .27) % 1, q = c < .3 ? 0 : 1 - Math.pow(1 - cl((c - .3) / .45), 2); o.set(X0 - .12 + sin(q * 3 + k) * .1 * q, c > .9 ? .05 : .18, mix(z0, z1, q)); } },
  ],
};

X.kino = {
  tints: ['#a5212a', '#1d3f8f', '#5b2a7a'], pool: ['#ffb98a', .9],
  build(m) {
    m.box(0, 0, 0, 5.96, .06, 6.96, '#4a1c2c', { top: '#6b2536' });
    m.box(0, .06, .85, 5.6, .18, 1.2, '#7a2c3e', { ao: 0 }); m.box(0, .06, 2.3, 5.6, .36, 1.7, '#8a3346', { ao: 0 });
    for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) {
      const x = -1.65 + i * 1.1, z = [-.35, .85, 2.05][r], y = [.06, .24, .42][r];
      m.box(x, y, z, .62, .16, .5, '#ffffff', { ...P, ao: 0 }); m.push(x, y + .1, z + .27, 0, .14); m.box(0, 0, 0, .62, .52, .12, '#ffffff', { ...P, ao: 0 }); m.pop();
      for (const s of [-1, 1]) m.box(x + s * .35, y, z, .08, .28, .46, C.dunkel, { ao: 0 });
    }
    m.box(0, .06, -3.3, 5.7, 2.4, .16, C.tinte, { ao: 0 }); m.quad(0, 1.42, -3.21, 4.1, 1.95, { uv: 'film', g: 1.25, fx: 2 });
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) m.cyl(s * (2.2 + i * .19), .06, -3.12 + (i % 2) * .05, .12, .11, 2.4, i % 2 ? '#d8424a' : '#b52f3a', { s: 7, ao: 0 });
    m.box(0, 2.4, -3.12, 5.9, .22, .24, C.messing, { ao: 0 });
    for (const s of [-1, 1]) { m.box(s * 2.92, 0, -.1, .1, 1.05, 6.3, '#ffffff', P); m.box(s * 2.92, 1.05, -.1, .15, .06, 6.34, C.messing, { ao: 0, b: .015 }); for (const z of [-1.6, .2, 2]) m.cyl(s * 2.82, .72, z, .05, .1, .16, '#ffd9a0', { s: 7, ...L(1.2) }); }
    m.box(-2.05, 0, 3.15, 1.72, 1.35, .6, '#ffffff', P); m.box(-2.05, .95, 2.82, .3, .2, .1, C.tinte, { ao: 0 });
    m.box(2.05, 0, 3.32, 1.72, .9, .2, '#ffffff', P);
    for (const s of [-1, 1]) m.box(s * 1.13, 0, 3.32, .14, 1.9, .2, C.messing); m.box(0, 1.78, 3.32, 2.7, .52, .22, C.tinte, { ao: 0 }); m.quad(0, 2.04, 3.436, 1.8, .44, { uv: 'm_kino', ...L(1.3) });
    birnen(m, [...linie([-1.28, 2.36, 3.36], [1.28, 2.36, 3.36], 11)], .055);
  },
};

X.laser = {
  tints: ['#2b1b4a'], pool: ['#59f0c8', 1.4],
  build(m) {
    m.box(0, 0, 0, 5.96, .06, 5.96, '#170d2b', { top: '#2a1b46' });
    const wall = (x, z, w, d, c) => { m.box(x, .06, z, w, .78, d, '#33225a', { ao: 0 }); m.box(x, .84, z, w + .02, .05, d + .02, c, { b: .012, ao: 0, ...L(1.6) }); };
    wall(0, -2.9, 5.9, .14, '#59f0c8'); wall(-2.9, 0, .14, 5.7, '#ff5d8f'); wall(2.9, 0, .14, 5.7, '#57a8ff'); wall(-2.0, 2.9, 1.9, .14, '#59f0c8'); wall(2.0, 2.9, 1.9, .14, '#59f0c8');
    wall(-1.5, -1.2, 1.3, .22, '#ffd23f'); wall(1.4, 1.1, 1.3, .22, '#ff5d8f'); wall(-1.7, 1.2, .22, 1.1, '#57a8ff'); wall(1.7, -1.4, .22, 1.2, '#59f0c8'); wall(0, 0, .9, .9, '#ff7ad9');
    for (const [x, z, c] of [[-2.35, -2.35, '#ff5d8f'], [2.35, -2.35, '#57a8ff']]) m.cyl(x, .06, z, .26, .22, .5, '#33225a', { s: 10, ao: 0 }).cyl(x, .56, z, .17, .17, .28, c, { s: 10, ...L(1.5, 5) });
    for (const s of [-1, 1]) m.box(s * 1.0, 0, 2.92, .12, 1.15, .16, '#33225a'); m.box(0, 1.1, 2.92, 2.3, .44, .16, '#1b0f3b', { ao: 0 }); m.quad(0, 1.32, 3.006, 1.55, .38, { uv: 'm_laser', ...L(1.5) });
  },
  parts: [{
    n: 5, build(m) { m.box(0, -.012, .5, .024, .024, 1, '#ffffff', { b: 0, g: 3, fx: 6, p: 1 }); }, tint: k => ['#ff3b6b', '#3fffd0', '#ff3b6b', '#4d9bff', '#ffd23f'][k],
    upd(o, t, it, k) { const f = Math.floor(t * 2.6 + k * .37 + it.seed * 9), q = (t * 2.6 + k * .37 + it.seed * 9) % 1; if (it.e < 0 || q > .32) return o.hide(); const a = sin(f * 12.7 + k * 3) * 2.3, b = sin(f * 5.1 + k) * 2.3; o.set(a, .45, b, f * 2.4 + k, 1, 1, 1.4 + abs(sin(f + k)) * 1.6); },
  }],
  seat(o, t, it, i) { const s = i * 1.7 + it.seed * 8, q = t * (.42 + i * .03); o.x = sin(q * 1.3 + s) * 2.2 * (.75 + .25 * sin(q * .7 + i)); o.z = cos(q + s * 1.7) * 2.2; const q2 = q + .05; o.ry = Math.atan2(sin(q2 * 1.3 + s) * 2.2 * (.75 + .25 * sin(q2 * .7 + i)) - o.x, cos(q2 + s * 1.7) * 2.2 - o.z); o.y = .06; if (it.e < 0) o.pose = 'stand'; },
};

X.scooter = {
  tints: ['#e3342b', '#1d56d8'], pool: ['#ffd27a', 1.2],
  build(m) {
    m.box(0, 0, 0, 6.96, .14, 5.96, C.dunkel, { top: '#8b84a0' });
    for (const s of [-1, 1]) { m.box(0, .1, s * 2.82, 6.9, .2, .22, C.gelb, { ao: 0 }); m.box(s * 3.32, .1, 0, .22, .2, 5.5, C.gelb, { ao: 0 }); m.box(0, .15, s * 2.7, 6.6, .08, .04, C.tinte, { ao: 0 }); }
    for (const x of [-3.3, 0, 3.3]) for (const z of [-2.8, 2.8]) if (x || z < 0) m.cyl(x, .14, z, .06, .06, 2.0, '#ffffff', { ...P, s: 8, ao: 0 });
    for (const s of [-1, 1]) { m.box(0, 2.05, s * 2.8, 6.9, .24, .14, '#ffffff', { ...P, ao: 0 }); m.box(s * 3.3, 2.05, 0, .14, .24, 5.6, '#ffffff', { ...P, ao: 0 }); }
    birnen(m, [...linie([-3.3, 2.17, 2.9], [3.3, 2.17, 2.9], 17), ...linie([-3.3, 2.17, -2.71], [3.3, 2.17, -2.71], 17), ...linie([-3.21, 2.17, -2.4], [-3.21, 2.17, 2.4], 12), ...linie([3.21, 2.17, -2.4], [3.21, 2.17, 2.4], 12)], .055);
    m.box(0, 2.26, 2.8, 2.6, .52, .16, C.tinte, { ao: 0 }); m.quad(0, 2.52, 2.886, 1.9, .46, { uv: 'm_scoot', ...L(1.25) });
  },
  parts: [{
    n: 6, build(m) {
      m.box(0, .05, 0, .66, .17, .92, C.tinte, { b: .07, ao: 0 }); m.box(0, .15, .02, .54, .2, .8, '#ffffff', { ...P, b: .07, ao: 0 }); m.box(0, .16, -.02, .36, .2, .34, C.tinte, { b: .03, ao: 0 });
      m.push(0, .2, -.28, 0, -.15); m.box(0, 0, 0, .4, .3, .08, '#ffffff', { ...P, ao: 0 }); m.pop();
      for (const s of [-1, 1]) m.ball(s * .17, .24, .42, .05, '#fff3c0', { s: 7, t: 5, ...L(1.3) });
      m.rod([.0, .3, -.34], [0, 1.95, -.4], .012, C.stahl); m.box(0, 1.93, -.4, .05, .04, .05, '#bfe9ff', { b: .01, ...L(2, 5) });
    }, tint: k => ['#e3342b', '#1d56d8', '#ffc83d', '#1aa6a0', '#f2679b', '#f58024'][k],
    upd(o, t, it, k) { scoot(o, t, it, k); },
  }],
  seat(o, t, it, i) { scoot(o, t, it, i); o.y += .2; const s = sin(o.ry), c = cos(o.ry); o.x -= s * .02; o.z -= c * .02; },
};
const scootAt = (t, it, k) => { const q = t * .62 + k * 2.1 + it.seed * 5; return [sin(q * 1.07 + k) * 2.45 * (.8 + .2 * sin(q * 2.3)), sin(q * .83 + k * 1.9) * 2.0 * (.85 + .15 * cos(q * 1.9 + k))]; };
function scoot(o, t, it, k) {
  const run = it.e >= 0 ? 1 : 0, park = [-2.6 + (k % 3) * 2.6, k < 3 ? -1.7 : 1.5];
  if (!run) return o.set(park[0], .14, park[1], k < 3 ? 0 : PI);
  const q = ss(0, 1.6, it.e) * (1 - ss(it.dur - 1.6, it.dur, it.e)), a = scootAt(t, it, k), b = scootAt(t + .06, it, k);
  o.set(mix(park[0], a[0], q), .14, mix(park[1], a[1], q), Math.atan2(b[0] - a[0], b[1] - a[1]) * q + (k < 3 ? 0 : PI) * (1 - q));
}

X.ketten = {
  tints: ['#e3342b', '#1d56d8', '#0f7f86'], pool: ['#ffe0a0', 1.2],
  build(m) {
    m.cyl(0, 0, 0, 2.42, 2.36, .16, C.dholz, { s: 28, top: '#c99566' }); m.torus(0, .16, 0, 2.3, .04, C.messing, { s: 32, q: 5 });
    m.cyl(0, .16, 0, .85, .8, .3, '#ffffff', { ...P, s: 16, ao: 0 });
    m.cyl(0, .46, 0, .5, .42, 2.8, '#ffffff', { s: 12, stripe: ['#fff2d8', '#fff2d8', '#ffc83d'], ao: 0 });
    for (let i = 0; i < 6; i++) { const a = i * PI / 3 + .26; m.box(cos(a) * .47, 1.3, sin(a) * .47, .05, .8, .05, C.messing, { ao: 0 }); }
    birnen(m, Array.from({ length: 20 }, (_, i) => [cos(i * T2 / 20) * 2.3, .22, sin(i * T2 / 20) * 2.3]), .05);
  },
  parts: [
    { n: 1, build(m) {
      m.cyl(0, -.32, 0, 2.02, 2.02, .34, '#ffffff', { ...P, s: 20, b: .03 }); m.cyl(0, .02, 0, 1.98, .14, .78, '#ffffff', { s: 20, stripe: ['#ffffff', '#e3342b'], b: 0 });
      m.ball(0, .92, 0, .16, C.gold, { s: 10, t: 7 }).cyl(0, 1.02, 0, .05, .0, .3, C.gold, { s: 7 });
      birnen(m, Array.from({ length: 20 }, (_, i) => [cos(i * T2 / 20) * 2.05, -.15, sin(i * T2 / 20) * 2.05]), .06);
    }, upd(o, t, it) { o.set(0, 3.25 + kettenF(it) * .32, 0, kettenA(t, it)); } },
    { n: 10, build(m) { for (const s of [-1, 1]) { m.rod([s * .12, 0, 0], [s * .15, -1.62, 0], .01, C.stahl, { s: 4 }); m.box(s * .16, -1.66, .0, .03, .16, .24, C.stahl, { b: .01 }); } m.box(0, -1.68, 0, .34, .05, .28, '#ffffff', { ...P, b: .015 }); m.box(0, -1.66, -.14, .34, .3, .03, '#ffffff', { ...P, b: .012 }); }, tint: k => ['#ffc83d', '#1aa6a0', '#f2679b', '#f58024', '#8fd8bf'][k % 5],
      upd(o, t, it, k) { const a = kettenA(t, it) + k * T2 / 10, f = kettenF(it), y = 2.95 + f * .32; o.set(sin(a) * 1.78, y, cos(a) * 1.78, a + PI / 2, 1, 1, 1, 0, -f * .95); } },
  ],
  seat(o, t, it, i) { const a = kettenA(t, it) + i * T2 / 10, f = kettenF(it) * .95, y = 2.95 + kettenF(it) * .32, l = 1.62; o.x = sin(a) * (1.78 + sin(f) * l); o.z = cos(a) * (1.78 + sin(f) * l); o.y = y - cos(f) * l; o.ry = a + PI / 2; o.rz = -f; },
};
const kettenF = it => it.e < 0 ? 0 : ss(0, 4, it.e) * (1 - ss(it.dur - 3.6, it.dur, it.e));
const kettenA = (t, it) => { if (it.e < 0) return it.seed * 6; const e = it.e, d = it.dur, w = 1.9; const F = x => x < 4 ? x * x / 8 : x - 2; const x = min(e, d - 3.6), r = max(0, e - (d - 3.6)); return it.seed * 6 + w * (F(x) + r - r * r / 7.2); };

/* ---- Rennstrecke ---- */
const kartPts = [[-1.2, 3.35], [2.6, 3.35], [4.7, 3.0], [5.05, 1.4], [3.7, .4], [2.2, .8], [.95, .1], [1.5, -1.35], [3.6, -1.5], [4.95, -2.5], [4.1, -3.55], [1.2, -3.5], [-1.0, -3.3], [-1.85, -2.0], [-.95, -.5], [-1.5, 1.05], [-3.1, .8], [-3.5, -1.1], [-3.65, -2.8], [-4.55, -3.6], [-5.35, -2.7], [-5.35, -.6], [-5.25, 1.8], [-4.4, 3.15]];
const curve = pts => { const c = new THREE.CatmullRomCurve3(pts.map(p => p.length === 2 ? new THREE.Vector3(p[0], 0, p[1]) : new THREE.Vector3(...p)), true, 'centripetal'); c.arcLengthDivisions = 600; return c; };
let kartC = null; const kartCurve = () => kartC || (kartC = curve(kartPts));
G.ribbon = (m, pts, w, y, col, o = {}) => {
  const n = pts.length, k = m.col(col).clone(), [u, v] = G.atlas.white, A = [];
  for (let i = 0; i < n; i++) { const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, off = o.off || 0; A.push([-1, 1].map(s => m.vert(pts[i].x - dz / l * (s * w / 2 + off), y, pts[i].z + dx / l * (s * w / 2 + off), 0, 1, 0, k.r, k.g, k.b, u, v, o))); }
  for (let i = 0; i < n; i++) { if (o.dash && Math.floor(i / o.dash) % 2) continue; const a = A[i], b = A[(i + 1) % n]; m.quadI(a[0], b[0], b[1], a[1]); }
};
X.kart = {
  tints: ['#e3342b'], pool: ['#fff0c0', .5],
  build(m) {
    m.box(0, 0, 0, 11.96, .06, 8.96, '#5b9a46', { top: '#6eae4c' });
    const pts = kartCurve().getSpacedPoints(150); pts.pop();
    G.ribbon(m, pts, 1.34, .066, '#ffffff'); G.ribbon(m, pts, 1.34, .07, C.rot, { dash: 3 }); G.ribbon(m, pts, 1.12, .075, '#5d5869'); G.ribbon(m, pts, .05, .08, '#ffffff', { dash: 4 });
    m.flat(.6, .084, 3.35, .5, 1.12, { uv: 'checker' });
    for (const z of [2.62, 4.1]) m.box(.6, .06, z, .12, 1.5, .12, C.tinte, { ao: 0 }); m.box(.6, 1.5, 3.36, .16, .36, 1.7, C.tinte, { ao: 0 }); m.quad(.515, 1.68, 3.36, 1.0, .3, { uv: 'm_kart', ry: -PI / 2, ...L(1.2) }).quad(.685, 1.68, 3.36, 1.0, .3, { uv: 'm_kart', ry: PI / 2, ...L(1.2) });
    const r = G.seeded(5); for (const [x, z] of [[5.6, 3.6], [5.7, .2], [2.9, -.5], [-.3, .8], [-.4, -1.6], [-3.1, -3.9], [-5.6, 3.8], [-3.2, 2.1], [3.2, 1.9]]) for (let i = 0; i < 3; i++) { const X0 = x + (i - 1) * .24, Z0 = z + (r() - .5) * .1; m.cyl(X0, .06, Z0, .12, .12, .13, C.tinte, { s: 9, b: .03, ao: 0 }).cyl(X0, .19, Z0, .12, .12, .13, i % 2 ? '#ffffff' : C.rot, { s: 9, b: .03, ao: 0 }); }
    for (const [x, z] of [[-3.0, 2.0], [3.3, 2.1], [-.2, -2.0]]) { m.cyl(x, .06, z, .05, .04, 2.2, C.stahl, { s: 7, ao: 0 }); m.box(x, 2.2, z, .5, .14, .16, C.dunkel, { ao: 0 }); m.box(x, 2.17, z, .42, .04, .1, '#fff6d0', { b: .01, ao: 0, bottom: 1, ...L(1.6) }); }
    m.box(-1.8, .06, 2.15, 1.7, .5, .7, '#ffffff', { ...P, ao: 0 }).box(-1.8, .56, 2.15, 1.9, .08, .9, C.weiss, { ao: 0 });
  },
  parts: [{
    n: 6, build(m) {
      m.box(0, .05, 0, .34, .08, .7, '#ffffff', { ...P, b: .03, ao: 0 }); m.box(0, .07, .3, .5, .07, .14, '#ffffff', { ...P, b: .03, ao: 0 }); m.box(0, .08, -.3, .42, .16, .14, C.dunkel, { b: .02, ao: 0 }); m.box(0, .12, -.18, .26, .22, .05, C.tinte, { ao: 0 });
      for (const x of [-.25, .25]) for (const z of [-.25, .23]) { m.push(x, .08, z, 0, 0, PI / 2); m.cyl(0, -.05, 0, .085, .085, .1, C.tinte, { s: 9, b: .015 }); m.pop(); }
      m.push(0, .27, .1, 0, 1.0); m.torus(0, 0, 0, .07, .012, C.tinte, { s: 10, q: 4 }); m.pop();
    }, tint: k => ['#e3342b', '#1d56d8', '#ffc83d', '#1aa6a0', '#f58024', '#f2679b'][k],
    upd(o, t, it, k) { kartAt(o, it, k); },
  }],
  seat(o, t, it, i) { kartAt(o, it, i); o.y += .14; o.x -= sin(o.ry) * .04; o.z -= cos(o.ry) * .04; },
};
const _v = typeof THREE !== 'undefined' ? new THREE.Vector3() : null, _w = _v && new THREE.Vector3();
function kartAt(o, it, k) {
  const c = kartCurve(), s0 = .985 - k * .021; let u = s0;
  if (it.e >= 0) { const e = it.e, d = it.dur, q = ss(0, d, e) * .35 + cl(e / d) * .65, sp = 1 + (k === 0 ? .012 : 0); u = s0 + q * 2 * sp + sin(e * .5 + k * 2) * .008 * min(1, e / 3) * (1 - ss(d - 3, d, e)); if (e > d - .3) u = s0; }
  c.getPointAt(((u % 1) + 1) % 1, _v); c.getPointAt((((u + .004) % 1) + 1) % 1, _w);
  const ry = Math.atan2(_w.x - _v.x, _w.z - _v.z), off = (k % 2 ? .24 : -.24);
  o.set(_v.x + cos(ry) * off, .08, _v.z - sin(ry) * off, ry);
}

X.turm = {
  tints: ['#e3342b', '#7a3fb3', '#1d56d8'], pool: ['#ff9aa8', 1.2],
  build(m) {
    m.box(0, 0, 0, 3.9, .16, 3.9, C.beton, { top: '#d8d2cf' }); m.cyl(0, .16, 0, 1.45, 1.4, .12, '#ffffff', { ...P, s: 20, ao: 0 });
    for (const x of [-.3, .3]) for (const z of [-.3, .3]) m.box(x, .28, z, .1, 8.3, .1, '#ffffff', { ...P, ao: 0 });
    for (let i = 0; i < 11; i++) { const y = .5 + i * .74; for (const s of [-1, 1]) { m.rod([-.3, y, s * .3], [.3, y + .74, s * .3], .024, C.weiss, { s: 4 }).rod([s * .3, y, .3], [s * .3, y + .74, -.3], .024, C.weiss, { s: 4 }); } }
    m.box(0, 8.55, 0, .95, .3, .95, '#ffffff', { ...P, ao: 0 }); m.cyl(0, 8.85, 0, .4, .02, .7, C.gelb, { s: 8 }); m.ball(0, 9.6, 0, .1, '#ff5a4a', { s: 7, t: 5, ...L(1.8, 5) });
    birnen(m, [...linie([.36, .6, .36], [.36, 8.4, .36], 22), ...linie([-.36, .6, .36], [-.36, 8.4, .36], 22), ...linie([.36, .6, -.36], [.36, 8.4, -.36], 22), ...linie([-.36, .6, -.36], [-.36, 8.4, -.36], 22)], .045);
    for (const s of [-1, 1]) m.rod([s * 1.75, .16, 1.75], [s * 1.75, .75, 1.75], .03, C.stahl).rod([s * 1.75, .72, 1.75], [s * 1.75, .72, -1.75], .025, C.stahl).rod([s * 1.75, .16, -1.75], [s * 1.75, .75, -1.75], .03, C.stahl); m.rod([-1.75, .72, -1.75], [1.75, .72, -1.75], .025, C.stahl);
  },
  parts: [{
    n: 1, build(m) {
      m.box(0, .3, 0, 1.0, .5, 1.0, C.gelb, { b: .05 }); m.box(0, .78, 0, 1.1, .08, 1.1, C.weiss, { b: .03 });
      for (let i = 0; i < 4; i++) { m.push(0, 0, 0, i * PI / 2); for (const s of [-1, 1]) { m.box(s * .26, .1, .68, .4, .08, .34, C.tinte, { b: .02 }).box(s * .26, .16, .54, .4, .56, .08, C.tinte, { b: .02 }); m.tube([[s * .26 - .13, .72, .56], [s * .26 - .13, .7, .78], [s * .26 - .13, .4, .84], [s * .26 + .13, .4, .84], [s * .26 + .13, .7, .78], [s * .26 + .13, .72, .56]], .025, C.rot); } m.pop(); }
    }, upd(o, t, it) { o.set(0, turmY(it), 0); },
  }],
  seat(o, t, it, i) { const a = (i >> 1) * PI / 2, s = i & 1 ? .26 : -.26; o.x = cos(a) * s + sin(a) * .7; o.z = -sin(a) * s + cos(a) * .7; o.y = turmY(it) + .1; o.ry = a; if (it.e > it.dur * .62 && it.e < it.dur * .72) o.pose = 'scream'; },
};
function turmY(it) { if (it.e < 0) return .3; const q = it.e / it.dur; if (q < .5) return mix(.3, 7.4, ss(0, .5, q)); if (q < .62) return 7.4; if (q < .72) { const f = (q - .62) / .1; return mix(7.4, 1.5, f * f); } if (q < .8) return mix(1.5, 2.3, sin((q - .72) / .08 * PI) * .8) * (1) ; return mix(1.5, .3, ss(.8, .95, q)); }

const RADY = 4.75, RADR = 3.55;
X.rad = {
  tints: ['#1d56d8', '#e3342b', '#7a3fb3'], pool: ['#ffd9ff', 1.2],
  build(m) {
    m.box(0, 0, 0, 7.6, .16, 3.6, C.dholz, { top: '#c99566' });
    for (const z of [-.95, .95]) { for (const s of [-1, 1]) m.rod([s * 2.2, .1, z * 1.25], [0, RADY, z], .11, '#ffffff', { ...P, s: 8, r1: .09 }); m.rod([-1.15, 2.4, z * 1.13], [1.15, 2.4, z * 1.13], .05, '#ffffff', { ...P, s: 6 }); }
    m.rod([0, RADY, -1.05], [0, RADY, 1.05], .13, C.stahl, { s: 10 });
    for (const s of [-1, 1]) { m.rod([s * 1.0, .16, 1.55], [s * 1.0, .7, 1.55], .03, C.messing).rod([s * 1.0, .7, 1.55], [s * 3.5, .7, 1.55], .025, C.messing).rod([s * 3.5, .16, 1.55], [s * 3.5, .7, 1.55], .03, C.messing); }
    m.box(3.0, .16, .95, .8, .9, .6, '#ffffff', { ...P, ao: 0 }).box(3.0, 1.06, .95, .95, .1, .75, C.weiss, { ao: 0 });
  },
  parts: [
    { n: 1, build(m) {
      for (const z of [-.62, .62]) {
        m.push(0, 0, z, 0, PI / 2); m.torus(0, 0, 0, RADR, .065, '#ffffff', { ...P, s: 40, q: 6 }).torus(0, 0, 0, RADR * .72, .04, '#ffffff', { ...P, s: 32, q: 5 }); m.pop();
        for (let i = 0; i < 10; i++) { const a = i * T2 / 10, b = a + T2 / 20; m.rod([0, 0, z], [cos(a) * RADR, sin(a) * RADR, z], .035, C.weiss, { s: 5 }); m.rod([cos(a) * RADR * .72, sin(a) * RADR * .72, z], [cos(b) * RADR, sin(b) * RADR, z], .022, C.weiss, { s: 4 }).rod([cos(b) * RADR, sin(b) * RADR, z], [cos(a + T2 / 10) * RADR * .72, sin(a + T2 / 10) * RADR * .72, z], .022, C.weiss, { s: 4 }); }
        birnen(m, Array.from({ length: 40 }, (_, i) => [cos(i * T2 / 40) * (RADR + .02), sin(i * T2 / 40) * (RADR + .02), z * 1.13]), .065, '#fff0c0');
        birnen(m, Array.from({ length: 20 }, (_, i) => [cos(i * T2 / 20) * RADR * .72, sin(i * T2 / 20) * RADR * .72, z * 1.1]), .05, '#ff9ad0');
        m.push(0, 0, z * 1.55, 0, PI / 2); m.cyl(0, -.03, 0, .42, .42, .06, C.gold, { s: 10 }); m.pop(); m.ball(0, 0, z * 1.62, .22, '#ffd23f', { s: 9, t: 6, ...L(1.2, 5) });
      }
      for (let i = 0; i < 10; i++) { const a = i * T2 / 10; m.rod([cos(a) * RADR, sin(a) * RADR, -.62], [cos(a) * RADR, sin(a) * RADR, .62], .035, C.stahl, { s: 5 }); }
    }, upd(o, t, it) { o.set(0, RADY, 0, 0, 1, 1, 1, 0, radA(t, it)); } },
    { n: 10, build(m) {
      m.rod([0, 0, 0], [0, -.2, 0], .03, C.stahl); m.cyl(0, -.3, 0, .52, .06, .22, '#ffffff', { ...P, s: 10, under: 1 });
      for (const [x, z] of [[-.36, -.24], [.36, -.24], [-.36, .24], [.36, .24]]) m.rod([x, -.3, z], [x, -.82, z], .018, C.weiss, { s: 4 });
      m.box(0, -1.1, 0, .86, .3, .62, '#ffffff', { ...P, b: .06, bottom: 1 }); m.box(0, -.95, 0, .7, .16, .46, C.tinte, { b: .02 }); m.box(0, -.84, .3, .84, .05, .05, C.weiss, { b: .015 }).box(0, -.84, -.3, .84, .05, .05, C.weiss, { b: .015 });
    }, tint: k => ['#e3342b', '#ffc83d', '#1aa6a0', '#f2679b', '#1d56d8'][k % 5],
      upd(o, t, it, k) { const a = radA(t, it) + k * T2 / 10; o.set(cos(a) * RADR, RADY + sin(a) * RADR, 0, 0, 1, 1, 1, 0, sin(t * 1.1 + k) * .03); } },
  ],
  seat(o, t, it, i) { const a = radA(t, it) + (i >> 1) * T2 / 10; o.x = cos(a) * RADR + (i & 1 ? .2 : -.2); o.y = RADY + sin(a) * RADR - 1.27; o.z = -.04; o.ry = i & 1 ? -.35 : .35; o.sx = o.sy = o.sz = .92; },
};
const radA = (t, it) => -t * .16 + it.seed * 6;

/* ---- Achterbahn ---- */
const bahnPts = [
  [-2.6, .75, 3.85], [0, .75, 3.85], [2.8, .75, 3.85], [5.2, .85, 3.5], [6.5, 1.1, 2.0], [6.6, 1.25, -.2], [6.2, 1.3, -2.6], [4.7, 1.7, -4.0],
  [2.6, 3.0, -4.25], [0, 4.75, -4.25], [-2.6, 6.4, -4.25], [-4.4, 7.0, -4.1], [-5.9, 6.75, -3.2], [-6.6, 5.2, -1.5], [-6.55, 2.2, .35], [-5.6, .75, 1.75],
  [-3.4, .55, 2.1], [-1.2, .55, 2.0], [.75, 1.0, 1.75], [1.85, 2.5, 1.45], [1.1, 4.0, 1.1], [-.2, 4.35, .8], [-1.4, 3.6, .45], [-1.7, 2.1, .15], [-.9, .85, -.2], [1.0, .6, -.45],
  [2.8, 1.0, -.5], [4.1, 2.0, -.75], [4.9, 1.9, -1.7], [4.0, 1.2, -2.7], [2.0, 1.35, -2.75], [.0, 2.1, -2.6], [-2.0, 1.25, -2.4], [-3.7, 1.35, -1.9], [-4.6, 2.2, -.6], [-4.75, 2.55, 1.2], [-5.0, 2.1, 2.7], [-4.7, 1.2, 3.65],
];
let bahnC = null, bahnT = null;
const bahnCurve = () => {
  if (bahnC) return bahnC;
  bahnC = curve(bahnPts);
  // Fahrzeit aus Energieerhaltung: Lift langsam, danach zählt nur die Höhe
  const N = 600, y = [], v = new THREE.Vector3(); for (let i = 0; i <= N; i++) { bahnC.getPointAt(i / N % 1, v); y.push(v.y); }
  let top = 0; y.forEach((h, i) => { if (h > y[top]) top = i; });
  const tm = [0]; for (let i = 0; i < N; i++) { let sp; if (i < top) sp = i < N * .13 ? 1.5 : 1.25; else sp = Math.sqrt(1.1 + 1.9 * max(0, y[top] - y[i] + .15)); if (i > N * .93) sp *= .7; tm.push(tm[i] + 1 / sp); }
  const T = tm[N]; bahnT = tm.map(q => q / T); return bahnC;
};
const bahnS = q => { bahnCurve(); q = cl(q, 0, .99999); let a = 0, b = bahnT.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (bahnT[m] <= q) a = m; else b = m; } return (a + (q - bahnT[a]) / (bahnT[b] - bahnT[a])) / (bahnT.length - 1); };
/* Schienenrahmen: im Looping zeigt "oben" zur Loopingmitte */
let bahnF = null;
const bahnFrames = () => {
  if (bahnF) return bahnF;
  const c = bahnCurve(), N = 360, F = []; let up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < N; i++) {
    const p = c.getPointAt(i / N), d = c.getTangentAt(i / N).normalize();
    up = up.clone().sub(d.clone().multiplyScalar(up.dot(d))).normalize();
    F.push({ p, d, up });
  }
  // Außerhalb des Loopings sanft zurück zur Senkrechten, in Kurven leicht geneigt
  let inLoop = i => { const u = i / N; return u > .485 && u < .665; };
  for (let i = 0; i < N; i++) if (!inLoop(i)) { const f = F[i], a = F[(i + N - 6) % N].d, b = F[(i + 6) % N].d, y = new THREE.Vector3(0, 1, 0), turn = new THREE.Vector3().crossVectors(a, b).y; const s = new THREE.Vector3().crossVectors(y, f.d).normalize(); y.addScaledVector(s, cl(turn * 1.1, -.65, .65)); y.sub(f.d.clone().multiplyScalar(y.dot(f.d))).normalize(); f.up = y; }
  for (let k = 0; k < 5; k++) { const S = F.map((f, i) => { const v = new THREE.Vector3(); for (let j = -3; j <= 3; j++) v.add(F[(i + j + N) % N].up); return v.normalize(); }); F.forEach((f, i) => { f.up = S[i].sub(f.d.clone().multiplyScalar(S[i].dot(f.d))).normalize(); }); }
  return bahnF = F;
};
G.bahnDebug = { bahnCurve, bahnFrames, bahnS };
X.bahn = {
  tints: ['#e3342b', '#1d56d8', '#f58024'], pool: ['#ffd27a', .8],
  build(m) {
    m.box(0, 0, 0, 14.96, .06, 9.96, '#5b9a46', { top: '#73b350' });
    const F = bahnFrames(), N = F.length, rail = s => F.map(f => { const q = new THREE.Vector3().crossVectors(f.up, f.d); return f.p.clone().addScaledVector(q, s * .19).addScaledVector(f.up, -.05); });
    m.tube(rail(1), .036, '#ffffff', { ...P, s: 5, closed: 1 }); m.tube(rail(-1), .036, '#ffffff', { ...P, s: 5, closed: 1 });
    m.tube(F.filter((_, i) => i % 2 === 0).map(f => f.p.clone().addScaledVector(f.up, -.2)), .055, C.weiss, { s: 5, closed: 1 });
    for (let i = 0; i < N; i += 3) { const f = F[i], q = new THREE.Vector3().crossVectors(f.up, f.d), a = f.p.clone().addScaledVector(q, .2).addScaledVector(f.up, -.07), b = f.p.clone().addScaledVector(q, -.2).addScaledVector(f.up, -.07), c = f.p.clone().addScaledVector(f.up, -.2); m.rod(a.toArray(), c.toArray(), .02, C.weiss, { s: 3 }).rod(b.toArray(), c.toArray(), .02, C.weiss, { s: 3 }); }
    for (let i = 0; i < N; i += 9) {
      const f = F[i]; if (f.p.y < .95 || f.up.y < .45) continue; const base = f.p.clone().addScaledVector(f.up, -.22);
      if (F.some((g, j) => { const dd = Math.min(abs(j - i), N - abs(j - i)); return dd > 14 && g.p.y < f.p.y - .3 && Math.hypot(g.p.x - base.x, g.p.z - base.z) < .42; })) continue;
      if (f.p.y > 3.2) { const q = new THREE.Vector3(-f.d.z, 0, f.d.x).normalize(), w = .35 + f.p.y * .09; for (const s of [-1, 1]) m.rod([base.x + q.x * w * s, .05, base.z + q.z * w * s], [base.x, base.y, base.z], .055, C.weiss, { s: 6 }); for (let h = 1.4; h < f.p.y - .8; h += 1.5) { const e = w * (1 - h / base.y); m.rod([base.x + q.x * e, h, base.z + q.z * e], [base.x - q.x * e, h, base.z - q.z * e], .03, C.weiss, { s: 4 }); } }
      else m.rod([base.x, .05, base.z], [base.x, base.y, base.z], .055, C.weiss, { s: 6 });
    }
    m.box(-.2, .06, 4.62, 6.6, .5, .62, C.dholz, { top: '#d6a572', ao: 0 }); m.box(-.2, .06, 3.1, 6.6, .5, .5, C.dholz, { top: '#d6a572', ao: 0 });
    for (const x of [-3.2, -.2, 2.8]) for (const z of [3.0, 4.75]) m.box(x, .5, z, .1, 1.55, .1, '#ffffff', { ...P, ao: 0 });
    m.push(-.2, 2.05, 3.88); m.gable(0, 0, 0, 6.7, .5, 1.9, C.gelb, { over: .1, wall: C.weiss, t: .08 }); m.pop();
    birnen(m, linie([-3.5, 2.02, 4.88], [3.1, 2.02, 4.88], 15), .055); birnen(m, F.filter((_, i) => i % 6 === 0 && i > 60 && i < 125).map(f => [f.p.x, f.p.y - .32, f.p.z + .2]), .06);
    const r = G.seeded(17); for (const [x, z] of [[-6.9, 4.3], [6.9, 4.4], [3.4, 1.5], [2.7, 2.6], [-3.4, .6], [5.6, -.1], [-7, -4.4], [-2.9, -3.3]]) { const s = .7 + r() * .5; m.cyl(x, .06, z, .06, .05, .3 * s, C.dholz, { s: 6, ao: 0 }).cyl(x, .3 * s, z, .36 * s, .04, .85 * s, C.tanne, { s: 8, b: .01 }); }
  },
  parts: [{
    n: 6, build(m) {
      m.box(0, -.02, 0, .52, .16, .56, '#ffffff', { ...P, b: .05 }); m.box(0, .1, 0, .42, .1, .4, C.tinte, { b: .02 }); m.box(0, .12, -.24, .5, .34, .08, '#ffffff', { ...P, b: .03 }); m.box(0, .3, .12, .46, .035, .035, C.gelb, { b: .01 });
      m.box(0, -.06, .3, .1, .05, .12, C.stahl, { b: .01 });
    }, tint: k => k ? '#ffc83d' : '#e3342b', upd(o, t, it, k) { bahnAt(o, it, k); },
  }],
  seat(o, t, it, i) { bahnAt(o, it, i >> 1); const s = i & 1 ? .12 : -.12; o.off = [s, .06, -.02]; const f = o.f; if (f && (f.d.y < -.35)) o.pose = 'scream'; },
};
const _m = typeof THREE !== 'undefined' ? new THREE.Matrix4() : null, _q = _m && new THREE.Vector3();
function bahnAt(o, it, k) {
  const F = bahnFrames(), N = F.length; let u = 0;
  if (it.e >= 0) u = bahnS(it.e / it.dur);
  u = (((.055 + u - k * .0118) % 1) + 1) % 1; const i = u * N, a = F[Math.floor(i) % N], b = F[(Math.floor(i) + 1) % N], q = i % 1;
  o.basis(a, b, q); o.f = a;
}

X.buehne = {
  tints: ['#7a3fb3'], pool: ['#ff7ad9', 1.6],
  build(m) {
    m.box(0, 0, 0, 9.96, .06, 8.96, '#58506a', { top: '#77708a' });
    m.box(0, .06, -2.7, 9.0, .75, 3.2, C.tinte, { top: '#4d3f5c', ao: 0 }); m.box(0, .7, -1.08, 9.0, .06, .05, '#ff7ad9', { b: .01, ao: 0, ...L(1.6, 3) });
    m.box(0, .8, -4.12, 6.6, 3.2, .14, C.dunkel, { ao: 0 }); m.quad(0, 2.4, -4.04, 6.2, 2.95, { uv: 'led', g: 1.3, fx: 2 });
    for (const x of [-4.5, 4.5]) for (const z of [-4.1, -1.2]) { m.box(x, .06, z, .26, 4.2, .26, C.stahl, { ao: 0 }); }
    for (const z of [-4.1, -1.2]) m.box(0, 4.2, z, 9.3, .26, .26, C.stahl, { ao: 0 }); for (const x of [-4.5, 4.5]) m.box(x, 4.2, -2.65, .26, .26, 3.0, C.stahl, { ao: 0 });
    m.push(0, 4.42, -2.65); m.gable(0, 0, 0, 9.4, .55, 3.3, '#7a3fb3', { over: .1, t: .08, wall: '#5b2a8a' }); m.pop();
    for (let i = 0; i < 8; i++) m.cyl(-3.85 + i * 1.1, 3.98, -1.16, .13, .1, .2, C.dunkel, { s: 8, ao: 0 }).ball(-3.85 + i * 1.1, 3.98, -1.1, .1, ['#ff5d8f', '#59f0c8', '#ffd23f', '#57a8ff'][i % 4], { s: 7, t: 5, ...L(1.8, 3) });
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { m.box(s * 3.75, .81 + i * .72, -1.6, .9, .7, .6, '#241a2e', { ao: 0 }); for (const y of [.24, .5]) { m.push(s * 3.75, .81 + i * .72 + y, -1.29, 0, PI / 2); m.cyl(0, 0, 0, .13, .13, .02, '#5d5169', { s: 12, b: .008 }); m.pop(); } }
    // Schlagzeug, Mikro
    m.cyl(0, .81, -3.1, .3, .3, .42, C.rot, { s: 14, ao: 0 }).cyl(-.5, .81, -2.9, .2, .2, .3, C.rot, { s: 12, ao: 0 }).cyl(.5, .81, -2.9, .2, .2, .3, C.rot, { s: 12, ao: 0 }).cyl(-.75, 1.4, -3.1, .26, .26, .02, C.gold, { s: 14, b: .005 }).cyl(.75, 1.4, -3.1, .26, .26, .02, C.gold, { s: 14, b: .005 }).rod([-.75, .81, -3.1], [-.75, 1.4, -3.1], .015, C.stahl).rod([.75, .81, -3.1], [.75, 1.4, -3.1], .015, C.stahl);
    m.rod([0, .81, -1.5], [0, 1.42, -1.5], .015, C.stahl).ball(0, 1.45, -1.5, .04, C.tinte, { s: 6, t: 4 });
    m.rod([-4.4, .06, -.35], [-4.4, .55, -.35], .03, C.stahl).rod([4.4, .06, -.35], [4.4, .55, -.35], .03, C.stahl).rod([-4.4, .52, -.35], [4.4, .52, -.35], .028, C.stahl).rod([-4.4, .3, -.35], [4.4, .3, -.35], .018, C.stahl);
  },
  parts: [{ n: 3, build(m) { band(m); }, tint: k => ['#e3342b', '#ffc83d', '#59d0ff'][k], upd(o, t, it, k) { const j = it.e >= 0 ? abs(sin(t * 5.2 + k * 1.3)) * .09 : 0; o.set([0, -1.9, 1.9][k], .81 + j, [-1.8, -2.1, -2.1][k], it.e >= 0 ? sin(t * 1.3 + k * 2) * .5 : 0); } }],
};
function band(m) {
  for (const s of [-1, 1]) m.box(s * .08, 0, 0, .11, .26, .13, C.tinte, { ao: 0 });
  m.box(0, .24, 0, .3, .32, .19, '#ffffff', { ...P, b: .06 }); m.ball(0, .72, 0, .16, C.haut, { s: 10, t: 7 }); m.ball(0, .77, -.025, .172, '#3b2418', { s: 10, t: 6, half: 1 });
  m.push(.02, .4, .14, 0, 0, .5); m.box(0, -.06, 0, .3, .2, .05, C.orange, { b: .05 }).box(.3, -.02, 0, .42, .05, .03, C.dholz, { b: .01 }); m.pop();
  for (const s of [-1, 1]) m.rod([s * .18, .52, 0], [s * .12, .36, .17], .042, C.haut, { s: 6 });
}

/* ---------------- Service ---------------- */
X.drink = {
  tints: ['#e3342b', '#1d56d8', '#1aa6a0'], pool: ['#fff0c0', .9],
  build(m) { m.box(0, 0, -.06, .86, 1.5, .74, '#ffffff', P); m.quad(-.1, .92, .315, .56, .84, { uv: 'vend', ...L(.95) }); m.box(.3, .62, .31, .16, .6, .02, C.tinte, { b: .008 }); for (let i = 0; i < 3; i++) m.box(.3, .78 + i * .13, .325, .09, .06, .012, ['#ffd23f', '#59f0c8', '#ff5d8f'][i], { b: .003, ...L(.9) }); m.box(-.1, .16, .31, .56, .2, .02, C.tinte, { b: .008 }); m.box(0, 1.38, .3, .84, .1, .04, '#fff3d0', { b: .01, ...L(1) }); },
};
X.imbiss = {
  tints: ['#e3342b', '#0f7f86'], pool: ['#ffe0a0', 1.1],
  build(m) {
    m.box(0, 0, .55, 2.9, .72, .5, '#ffffff', P); m.box(0, .72, .58, 2.98, .07, .66, C.hholz, { ao: 0 }); m.box(0, 0, -.82, 2.9, 1.1, .3, C.weiss);
    for (const s of [-1, 1]) { m.box(s * 1.38, 0, -.15, .12, 1.72, 1.6, C.weiss); }
    m.box(-.7, 1.1, -.72, .5, .3, .4, C.stahl, { ao: 0 }).box(.55, 1.1, -.72, .9, .16, .36, C.dunkel, { ao: 0 });
    for (let i = 0; i < 10; i++) { m.push(-1.3 + i * .29, 1.78, .42, 0, .42); m.box(0, 0, 0, .29, .045, 1.05, i % 2 ? '#ffffff' : C.rot, { b: .012, ao: 0 }); m.cyl(0, -.12, .51, .145, .145, .13, i % 2 ? '#ffffff' : C.rot, { s: 8, b: .01, ao: 0 }); m.pop(); }
    m.box(0, 1.72, -.5, 2.95, .1, .95, C.weiss, { ao: 0 });
    m.quad(.75, 1.42, -.655, .86, .43, { uv: 'menu', ...L(.7) });
    m.box(0, 1.84, -.1, 1.7, .4, .1, C.weiss, { ao: 0 }); m.quad(0, 2.04, -.045, 1.45, .355, { uv: 'm_imbiss', ...L(1) });
    // Riesenpommes auf dem Dach
    m.push(-1.05, 1.86, -.45, .3); m.cyl(0, 0, 0, .17, .27, .42, C.rot, { s: 4, rot: PI / 4, ao: 0, b: 0 }); for (let i = 0; i < 9; i++) m.box(-.13 + (i % 3) * .13, .3, -.12 + (i / 3 | 0) * .12, .075, .36 + (i * 7 % 4) * .06, .075, C.gelb, { ao: 0, b: .012 }); m.pop();
    m.cyl(-1.0, .79, .62, .05, .05, .2, C.rot, { s: 7, ao: 0 }).cyl(-.86, .79, .62, .05, .05, .2, C.gelb, { s: 7, ao: 0 }); m.box(.8, .79, .6, .3, .05, .22, C.rot, { ao: 0 });
    // Verkäufer
    m.push(-.1, 0, -.05); m.box(0, 0, 0, .28, .5, .2, C.weiss, { b: .05 }).ball(0, .66, 0, .15, C.haut, { s: 10, t: 7 }).cyl(0, .74, 0, .12, .15, .16, C.weiss, { s: 10 }); m.pop();
  },
};
X.wc = {
  tints: ['#57b6ea', '#8fd8bf'], pool: ['#dff4ff', .7],
  build(m) {
    m.box(0, 0, -.05, 1.94, 1.45, 1.8, '#ffffff', P); m.box(0, 1.45, -.05, 2.02, .1, 1.9, C.weiss, { ao: 0 });
    m.quad(-.5, .62, .857, .6, 1.2, { uv: 'door_m' }).quad(.5, .62, .857, .6, 1.2, { uv: 'door_f' });
    for (const x of [-.5, .5]) m.box(x + .22, .56, .87, .04, .1, .03, C.messing, { b: .01, ao: 0 });
    m.box(0, 1.55, .3, .62, .42, .1, C.tinte, { ao: 0 }); m.quad(0, 1.76, .356, .54, .345, { uv: 'm_wc', ...L(1) }); m.cyl(.65, 1.55, -.5, .1, .1, .22, C.stahl, { s: 8, ao: 0 });
  },
};
X.foto = {
  tints: ['#ffc83d', '#f2679b', '#1aa6a0'], pool: ['#fff6e0', .9],
  build(m) {
    m.box(.52, 0, 0, .86, 1.66, .92, '#ffffff', P); m.box(-.93, 0, 0, .08, 1.66, .92, '#ffffff', P); m.box(-.42, 0, -.42, 1.05, 1.66, .08, '#ffffff', P); m.box(-.42, 1.58, 0, 1.08, .1, .92, '#ffffff', { ...P, ao: 0 });
    m.cyl(-.42, 0, 0, .16, .18, .12, C.tinte, { s: 10 }); for (let i = 0; i < 6; i++) m.cyl(-.86 + i * .17, .62, .4, .085, .08, .96, i % 2 ? '#d8424a' : '#b52f3a', { s: 6, ao: 0, cap: 0 });
    m.quad(.52, 1.36, .467, .72, .276, { uv: 'm_foto', ...L(1.1) }); m.quad(.38, .72, .467, .36, .5, { uv: 'poster' }).quad(.78, .72, .467, .3, .42, { uv: 'poster2' });
    m.quad(.085, .86, 0, .5, .5, { uv: 's_duel', ry: -PI / 2, g: 1, fx: 2 });
  },
};
X.muell = { tints: ['#1aa6a0'], build(m) { m.cyl(0, 0, 0, .22, .27, .6, '#ffffff', { ...P, s: 12 }).cyl(0, .6, 0, .29, .27, .07, C.dunkel, { s: 12, ao: 0 }).cyl(0, .665, 0, .16, .16, .006, '#120a16', { s: 10, b: 0, ao: 0 }); m.box(0, .22, .245, .2, .2, .02, C.weiss, { b: .006 }); } };
X.palme = {
  tints: ['#e3342b', '#1d56d8', '#ffc83d', '#1aa6a0'],
  build(m) {
    m.cyl(0, 0, 0, .19, .26, .34, '#ffffff', { ...P, s: 10 }).cyl(0, .33, 0, .22, .22, .02, C.erde, { s: 10, b: 0, ao: 0 }); m.rod([0, .33, 0], [.03, .82, .02], .035, C.dholz, { s: 6 });
    for (let i = 0; i < 9; i++) { const a = i * 2.4, l = .42 + (i % 3) * .07, y = .84 + (i % 3) * .1, c = i % 2 ? C.gruen : C.dgruen; m.push(.03, y, .02, a); for (let k = 0; k < 3; k++) { m.push(0, sin(k * .9) * .1 + .02 - k * k * .035, .06 + k * l * .36, 0, .1 + k * .42 - .35); m.box(0, 0, l * .18, .16 - k * .035, .022, l * .44, c, { b: .01, ao: 0 }); m.pop(); } m.pop(); }
  },
};
X.bank = { tints: ['#c98f54', '#e3342b', '#1d56d8'], build(m) { for (const x of [-.7, .7]) m.box(x, 0, 0, .1, .3, .44, C.dunkel); for (let i = 0; i < 3; i++) m.box(0, .3, -.15 + i * .15, 1.74, .05, .12, '#ffffff', { ...P, ao: 0 }); for (let i = 0; i < 2; i++) { m.push(0, .42 + i * .15, -.25, 0, -.18); m.box(0, 0, 0, 1.74, .11, .04, '#ffffff', { ...P, ao: 0 }); m.pop(); } } };
X.neon = {
  tints: ['#ff5d8f', '#59f0c8', '#ffd23f', '#57a8ff'], pool: ['#ff8ad0', 1.1],
  build(m) {
    m.cyl(0, 0, 0, .3, .26, .1, C.dunkel, { s: 14 }).rod([0, .1, 0], [0, 1.5, 0], .035, C.stahl, { s: 7 });
    const Z = .06, pts = [[-.34, 2.2], [.02, 2.2], [.02, 2.38], [.42, 1.98], [.02, 1.58], [.02, 1.76], [-.34, 1.76]];
    m.push(0, 0, 0); pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; m.rod([p[0], p[1], Z], [q[0], q[1], Z], .038, '#ffffff', { ...P, g: 1.7, fx: 5, s: 6 }); m.ball(p[0], p[1], Z, .038, '#ffffff', { ...P, g: 1.7, fx: 5, s: 6, t: 4 }); }); m.pop();
    m.box(-.08, 1.72, 0, .62, .52, .05, C.tinte, { b: .015 }); m.push(.12, 1.98, 0, 0, 0, PI / 4); m.box(0, -.27, 0, .54, .54, .045, C.tinte, { b: .015 }); m.pop();
  },
};
X.juke = {
  tints: ['#a5212a', '#7a3fb3'], pool: ['#ffb24d', 1.3],
  build(m) {
    m.box(0, 0, 0, .84, .86, .6, '#ffffff', P); m.push(0, .86, 0, 0, PI / 2); m.cyl(0, -.3, 0, .42, .42, .6, '#ffffff', { ...P, s: 20 }); m.pop();
    m.push(0, .86, .3, 0, PI / 2); m.torus(0, 0, 0, .35, .04, '#ffb24d', { s: 20, q: 6, a0: PI, arc: PI, ...L(1.5, 3) }).torus(0, 0, 0, .25, .03, '#ff5d8f', { s: 18, q: 6, a0: PI, arc: PI, ...L(1.5, 3) }); m.pop();
    for (const s of [-1, 1]) m.cyl(s * .35, .08, .3, .04, .04, .78, '#ffb24d', { s: 7, ao: 0, ...L(1.5, 3) });
    m.box(0, .16, .3, .5, .5, .03, C.messing, { ao: 0 }); for (let i = 0; i < 4; i++) m.box(0, .22 + i * .1, .32, .42, .04, .02, C.dunkel, { b: .005, ao: 0 }); m.quad(0, .86, .322, .38, .16, { uv: 'mural', ...L(.8) });
  },
};
X.brunnen = {
  tints: ['#d8d2cf'], pool: ['#8fe4ff', 1.1],
  build(m) {
    m.cyl(0, 0, 0, 1.42, 1.38, .36, '#ffffff', { ...P, s: 26 }); m.cyl(0, .345, 0, 1.24, 1.24, .03, '#57c4e8', { s: 26, b: .004, ao: 0, ...L(.35) }); m.cyl(0, .3, 0, .22, .18, .5, '#ffffff', { ...P, s: 12, ao: 0 }); m.cyl(0, .78, 0, .2, .62, .14, '#ffffff', { ...P, s: 18, ao: 0 }); m.cyl(0, .9, 0, .55, .55, .03, '#7ad6f2', { s: 18, b: .004, ao: 0, ...L(.4) }); m.cyl(0, .9, 0, .08, .06, .36, '#ffffff', { ...P, s: 8, ao: 0 });
    const r = G.seeded(9); for (let i = 0; i < 14; i++) { const a = r() * 6.28, d = .7 + r() * .45; m.cyl(cos(a) * d, .372, sin(a) * d, .045, .045, .012, C.gold, { s: 7, b: .003, ao: 0 }); }
  },
  parts: [{ n: 10, build(m) { m.ball(0, 0, 0, .055, '#dff8ff', { s: 6, t: 4, ...L(.5) }); }, upd(o, t, it, k) { const c = (t * .8 + k * .1) % 1, a = k * 2.4; o.set(cos(a) * c * .95, 1.3 + sin(c * PI) * .42 - c * c * .92, sin(a) * c * .95, 0, 1 - c * .45); } }],
};
X.kugel = {
  tints: ['#ffffff'], pool: ['#ffd27a', 1.5],
  build(m) { m.box(0, 0, 0, 1.9, .2, 1.9, C.tinte).box(0, .2, 0, 1.6, .22, 1.6, '#4d2a58', { ao: 0 }).cyl(0, .42, 0, .6, .45, .3, C.messing, { s: 18, ao: 0 }).ball(0, 1.7, 0, 1.05, C.gold, { s: 26, t: 18, g: .12 }); m.torus(0, 1.7, 0, 1.06, .035, C.messing, { s: 30, q: 5 }); birnen(m, [...linie([-.88, .24, .96], [.88, .24, .96], 9), ...linie([-.88, .24, -.96], [.88, .24, -.96], 9), ...linie([-.96, .24, -.66], [-.96, .24, .66], 7), ...linie([.96, .24, -.66], [.96, .24, .66], 7)], .05); },
};
G.MK = { joystick, knopf, muenz, birnen, linie, mix, cl, ss, P, L, band };
})();
