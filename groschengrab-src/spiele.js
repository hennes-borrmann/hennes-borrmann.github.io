/* =====================================================================
   GROSCHENGRAB · spiele.js
   Selbst spielen: Greifautomat und Flipper als kleine Spiele auf einer
   2D-Fläche. Wie viele Versuche es gibt und was sie bringen, rechnet
   sim.js; hier entsteht nur das Ergebnis.
   ===================================================================== */
(function () {
'use strict';
const G = globalThis.G, T = G.T, el = G.el, I = G.ICONS, fmt = G.fmt, set = G.setText, coin = G.muenze;
const { min, max, abs, PI, sin, cos, hypot, sqrt, atan2, random, floor } = Math, cl = (v, a, b) => v < a ? a : v > b ? b : v;
const C = { tinte: '#2b1630', tinte2: '#170a1b', rot: '#e3342b', rot2: '#9f1d18', gelb: '#ffc83d', gelb2: '#c98a08', blau: '#1d56d8', blau2: '#103690', petrol: '#0f7f86', petrol2: '#08525a', lila: '#6a35a3', lila2: '#42206a', weiss: '#ffffff', chrom: '#dfe3ee', chrom2: '#8d90a6' };
const zahl = (g, px, st = 900) => { g.font = `${st} ${px}px Anybody, Impact, sans-serif`; };
const kreis = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, PI * 2); g.fill(); };
const vieleck = (g, P, c) => { g.fillStyle = c; g.beginPath(); P.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); };
const linie = (g, x, y, u, v, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(u, v); g.stroke(); };
const stern = (g, x, y, r, c, a = 0) => { const P = []; for (let i = 0; i < 10; i++) { const q = a - PI / 2 + i * PI / 5, s = i % 2 ? r * .45 : r; P.push([x + cos(q) * s, y + sin(q) * s]); } vieleck(g, P, c); };

/* Bild eines Bauteils mit durchsichtigem Rand: einmal vor Schwarz, einmal vor Weiß, die Differenz ist die Deckkraft */
const frei = (V, P, w, h) => { const a = V.klein(P, w, h, '#000000'), b = V.klein(P, w, h, '#ffffff'), x = a.getContext('2d'), A = x.getImageData(0, 0, a.width, a.height), B = b.getContext('2d').getImageData(0, 0, a.width, a.height), p = A.data, q = B.data; for (let i = 0; i < p.length; i += 4) { const d = (q[i] - p[i] + q[i + 1] - p[i + 1] + q[i + 2] - p[i + 2]) / 3, al = cl(255 - d, 0, 255); if (al > 4) for (let k = 0; k < 3; k++) p[i + k] = min(255, p[i + k] * 255 / al); p[i + 3] = al < 5 ? 0 : al; } x.putImageData(A, 0, 0); return a; };

/* ================= Greifautomat ================= */
class Greifer {
  constructor(V) {
    this.w = 520; this.h = 392; this.V = V; const K = ['baer', 'gummi', 'riese', 'kapsel', 'radio', 'yoyo', 'karten', 'konsole']; if (!V.gBild) V.gBild = {}; this.L = []; let n = 0;
    for (let i = 0; i < 400 && this.L.length < 13; i++) { const x = .9 + random() * 8.4, z = .25 + random() * 3.4; if (x < 3 && z < 2.3) continue; if (this.L.some(p => hypot(p.x - x, (p.z - z) * 1.25) < 1.12)) continue; const k = K[n++ % K.length]; this.L.push({ x, z, k, r: random() * .5 - .25, y: 0, g: G.PREISM[k] }); }
    this.x = 1.2; this.z = .8; this.y = 0; this.vx = 0; this.sw = 0; this.sv = 0; this.auf = 1; this.ph = 'x'; this.t = 0; this.halt = 0; this.zeit = 25;
  }
  bild(k) { const B = this.V.gBild; return B[k] || (B[k] = frei(this.V, G.PREISM[k], 90, 90)); }
  text() { return { x: 'Nach rechts', z: 'Nach hinten' }[this.ph] || 'Greift …'; }
  hinweis() { return { x: 'Halten zum Fahren, loslassen über deinem Preis.', z: 'Jetzt nach hinten. Der Schatten zeigt, wo die Greifarme landen.', warte: 'Greifarme fahren runter.', ab: 'Greifarme fahren runter.', zu: 'Festhalten!', hoch: this.hat ? 'Er hängt dran!' : 'Daneben.', heim: this.hat ? 'Nicht wackeln …' : 'Daneben.', los: this.hat ? 'Er gehört dir.' : 'Daneben.', ende: '' }[this.ph]; }
  druck(on) { if (this.ph !== 'x' && this.ph !== 'z') return; if (on) { this.halt = 1; this.lief = 0; } else if (this.halt) { this.halt = 0; if (this.lief > .06) { this.ph = this.ph === 'x' ? 'z' : 'warte'; this.t = 0; G.audio.play('tap'); } } }
  tick(dt) {
    const p = this.ph; this.t += dt; if (p === 'x' || p === 'z') { this.zeit -= dt; if (this.zeit <= 0) { this.halt = 0; this.ph = 'warte'; this.t = 0; } }
    if (this.halt) { this.lief += dt; if (p === 'x') { const x = min(9.4, this.x + dt * 2.7); this.vx = (x - this.x) / dt; this.x = x; } else this.z = min(3.7, this.z + dt * 1.9); if ((this.sm = (this.sm || 0) + dt) > .11) { this.sm = 0; G.audio.play('motor'); } } else this.vx *= max(0, 1 - dt * 14);
    this.sv += (-this.sw * 46 - this.sv * 2.6 - (this.vx - (this.vv || 0)) / max(dt, .004) * .012) * dt; this.vv = this.vx; this.sw = cl(this.sw + this.sv * dt, -.5, .5);
    if (p === 'warte' && this.t > .55) { this.ph = 'ab'; this.t = 0; G.audio.play('motor'); }
    else if (p === 'ab') { this.y = min(1, this.y + dt * 1.15); if (this.y >= 1) { this.ph = 'zu'; this.t = 0; this.greif(); } }
    else if (p === 'zu') { this.auf = max(this.hat ? .34 : 0, 1 - this.t * 3); if (this.t > .5) { this.ph = 'hoch'; this.t = 0; } }
    else if (p === 'hoch') { this.y = max(0, this.y - dt * .8); if (this.hat) { this.hat.y = (1 - this.y) * 3.3; if (this.rutsch && this.y < this.rutsch) this.fallen(); } if (!this.y) { this.ph = 'heim'; this.t = 0; } }
    else if (p === 'heim') { const dx = 1.2 - this.x, dz = .8 - this.z, d = hypot(dx, dz), s = dt * 3; if (d <= s) { this.x = 1.2; this.z = .8; this.ph = 'los'; this.t = 0; if (this.hat) this.gewonnen = this.hat; } else { this.x += dx / d * s; this.z += dz / d * s; } if (this.hat) { this.hat.x = this.x; this.hat.z = this.z; } }
    else if (p === 'los') { this.auf = min(1, this.t * 4); const g = this.gewonnen; if (g) { g.y = 3.3 - this.t * this.t * 9; if (g.y < -1.6) { this.L = this.L.filter(q => q !== g); this.hat = null; this.fertig(1); } } else if (this.t > .7) this.fertig(0); }
    for (const q of this.L) if (q.f) { q.v = (q.v || 0) + dt * 14; q.y -= q.v * dt; if (q.y <= 0) { q.y = 0; q.f = 0; q.v = 0; G.audio.play('no'); } }
  }
  greif() { let b = null, bd = 9; for (const q of this.L) { const d = hypot(q.x - this.x - this.sw * .6, (q.z - this.z) * 1.15); if (d < bd) { bd = d; b = q; } } if (!b || bd > .74) { G.audio.play('close'); return; } this.hat = b; b.x += (this.x - b.x) * .4; b.z += (this.z - b.z) * .4; const s = cl(1.32 - bd * 1.55, 0, 1); this.rutsch = random() < s ? 0 : .12 + random() * .6; G.audio.play('greif'); }
  fallen() { this.hat.f = 1; this.hat = null; this.rutsch = 0; this.auf = .1; }
  fertig(n) { if (this.ph === 'ende') return; this.ph = 'ende'; this.ende(n); }
  /* Weltpunkt auf die Fläche */
  pr(x, y, z) { const k = 47 - z * 4.6; return [this.w / 2 + (x - 5) * k, 352 - z * 33 - y * k, k]; }
  mal(g) {
    const w = this.w, h = this.h; g.fillStyle = C.lila2; g.fillRect(0, 0, w, h); const [lx, ly] = this.pr(-.2, 0, 4.1), [rx] = this.pr(10.2, 0, 4.1), [vx, vy] = this.pr(-.2, 0, -.3), [ux] = this.pr(10.2, 0, -.3);
    g.fillStyle = '#7d45bb'; g.fillRect(lx, 18, rx - lx, ly - 18); for (let i = 0; i < 26; i++) stern(g, lx + 14 + (i * 97 % (rx - lx - 24)), 40 + (i * 53 % (ly - 66)), 5 + i % 3 * 2, i % 4 ? '#8f59cb' : C.gelb, i);
    vieleck(g, [[0, 18], [lx, 18], [lx, ly], [vx, vy], [0, h]], '#5a2b8f'); vieleck(g, [[w, 18], [rx, 18], [rx, ly], [ux, vy], [w, h]], '#5a2b8f'); vieleck(g, [[lx, ly], [rx, ly], [ux, vy], [vx, vy]], '#ff9ec4'); for (let i = 0; i < 9; i++) { const [a, b] = this.pr(i * 1.25, 0, 4.1), [c, d] = this.pr(i * 1.25, 0, -.3); linie(g, a, b, c, d, 1.5, '#f584b2'); }
    /* Ausgabeschacht */
    const S = [[.1, 0, 1.75], [2.35, 0, 1.75], [2.35, 0, -.2], [.1, 0, -.2]].map(q => this.pr(...q)); vieleck(g, S, C.tinte2); const O = [[.1, .62, 1.75], [2.35, .62, 1.75], [2.35, .62, -.2], [.1, .62, -.2]].map(q => this.pr(...q)); vieleck(g, [S[0], S[1], O[1], O[0]], '#3a2050');
    /* Schatten der Greifarme */
    if (this.ph !== 'ende') { const [sx, sy, k] = this.pr(this.x + this.sw * .6, 0, this.z); g.fillStyle = 'rgba(43,22,48,.42)'; g.beginPath(); g.ellipse(sx, sy, k * .6, k * .3, 0, 0, PI * 2); g.fill(); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 2; g.setLineDash([5, 5]); g.beginPath(); g.ellipse(sx, sy, k * .34, k * .17, 0, 0, PI * 2); g.stroke(); g.setLineDash([]); }
    const L = [...this.L].sort((a, b) => b.z - a.z); let kl = 0; for (const q of L) { if (!kl && q.z <= this.z && q !== this.hat) { this.kralle(g); kl = 1; } if (q !== this.hat || kl) this.preis(g, q); if (q === this.hat && !kl) { this.preis(g, q); this.kralle(g); kl = 1; } } if (!kl) this.kralle(g);
    vieleck(g, [O[0], O[3], S[3], S[0]], 'rgba(255,255,255,.28)'); vieleck(g, [O[1], O[2], S[2], S[1]], 'rgba(255,255,255,.34)'); vieleck(g, [O[3], O[2], S[2], S[3]], 'rgba(255,255,255,.22)'); linie(g, O[3][0], O[3][1], O[2][0], O[2][1], 3, '#fff'); linie(g, O[2][0], O[2][1], O[1][0], O[1][1], 3, '#fff'); linie(g, O[3][0], O[3][1], O[0][0], O[0][1], 3, '#fff');
    /* Scheibe und Rahmen */
    vieleck(g, [[w * .66, 18], [w * .76, 18], [w * .52, h], [w * .42, h]], 'rgba(255,255,255,.07)'); vieleck(g, [[w * .79, 18], [w * .82, 18], [w * .58, h], [w * .55, h]], 'rgba(255,255,255,.07)'); g.fillStyle = C.rot; g.fillRect(0, 0, w, 20); g.fillRect(0, h - 14, w, 14); g.fillRect(0, 0, 10, h); g.fillRect(w - 10, 0, 10, h); for (let i = 0; i < 17; i++) kreis(g, 18 + i * 30.3, 10, 4.5, (floor(this.uhr * 4) + i) % 3 ? '#ffe9a8' : '#fff'); if (this.ph === 'x' || this.ph === 'z') { zahl(g, 15); g.fillStyle = this.zeit < 6 ? C.gelb : '#e9d9f6'; g.textAlign = 'right'; g.fillText(Math.ceil(this.zeit) + ' s', w - 20, 40); }
  }
  preis(g, q) { const [x, y, k] = this.pr(q.x, q.y, q.z), s = k * (q.k === 'riese' ? 1.95 : 1.6); if (q.y < 1.2) { g.fillStyle = `rgba(43,22,48,${(.25 * (1 - max(0, q.y) / 1.4)).toFixed(3)})`; const [a, b] = this.pr(q.x, 0, q.z); g.beginPath(); g.ellipse(a, b, k * .55, k * .22, 0, 0, PI * 2); g.fill(); } g.save(); g.translate(x, y); g.rotate(q.r + (q === this.hat ? this.sw * .8 : 0)); g.drawImage(this.bild(q.k), -s / 2, -s * .93, s, s); g.restore(); }
  kralle(g) {
    const H = 6.1, y = 4.35 - this.y * 3.3, [tx, ty, k] = this.pr(this.x, H, this.z), [bx, by] = this.pr(this.x, y, this.z), ox = this.sw * k * 1.4 * (1.2 - this.y * .5); g.fillStyle = C.chrom2; g.fillRect(10, ty - 5, this.w - 20, 5); g.fillStyle = C.tinte; g.fillRect(tx - 19, ty - 11, 38, 16); linie(g, tx, ty, bx + ox, by, 3, C.tinte); g.save(); g.translate(bx + ox, by); g.rotate(-this.sw * .7); const a = this.auf, s = k / 40;
    const arm = (r, vorn) => { const d = r * (13 + a * 15) * s, m = r * (17 + a * 12) * s; g.lineJoin = 'round'; for (const [bw, c] of [[8 * s, C.tinte], [5 * s, vorn ? C.chrom : C.chrom2]]) { g.strokeStyle = c; g.lineWidth = bw; g.beginPath(); g.moveTo(r * 5 * s, 6 * s); g.lineTo(m, 20 * s); g.lineTo(d * .62 - r * (1 - a) * 6 * s, 42 * s); g.stroke(); } }; arm(.12, 0); arm(-1, 1); arm(1, 1); g.fillStyle = C.tinte; g.fillRect(-12 * s, -9 * s, 24 * s, 19 * s); g.fillStyle = C.gelb; g.fillRect(-9.500 * s, -6.500 * s, 19 * s, 14 * s); kreis(g, 0, .5 * s, 4 * s, C.rot); g.restore();
  }
}

/* ================= Flipper ================= */
const TW = 360, TH = 556, MX = 332;                                          // Spiegelachse: x -> MX - x
class Flipper {
  constructor() {
    this.w = TW; this.h = TH; this.punkte = 0; this.mal_ = 1; this.kugel = 1; this.max = 3; this.R = 8; this.T = 0; this.zug = 0; this.lauf = []; this.info = ''; this.infoT = 0; this.schutz = 0; this.halt = [0, 0];
    const W = this.W = [], arc = []; for (let i = 0; i <= 26; i++) { const a = PI - i * PI / 26; arc.push([180 + cos(a) * 166, 180 - sin(a) * 166]); } const zug = (P, o = {}) => { for (let i = 1; i < P.length; i++) W.push({ a: P[i - 1], b: P[i], e: .35, ...o }); };
    zug([[14, 600], [14, 180]]); zug(arc); zug([[346, 180], [346, 600]]); zug([[318, 600], [318, 192]]); const beide = (P, o) => { zug(P, o); zug(P.map(([x, y]) => [MX - x, y]), o); };
    beide([[36, 394], [36, 450], [104, 489]]); beide([[62, 432], [98, 456], [98, 458]]); beide([[62, 432], [62, 374]]); beide([[62, 374], [98, 457]], { kick: 1, e: .3 }); for (const x of [86, 136, 186, 236]) zug([[x, 82], [x, 104]], { r: 3 });
    this.tor = { a: [318, 192], b: [330.4, 109.8], e: .3 }; this.B = [[112, 196, 21, C.rot, C.rot2], [206, 176, 21, C.blau, C.blau2], [160, 272, 21, C.gelb, C.gelb2]].map(([x, y, r, c, d]) => ({ x, y, r, c, d, t: 0 })); this.P = [[166, 344, 5], [44, 226, 5], [288, 226, 5]];
    this.Z = []; [...'GROSCHEN'].forEach((q, i) => { const l = i < 4; this.Z.push({ q, l, y: 238 + (i % 4) * 29, x: l ? 14 : 318, an: 0, t: 0 }); }); this.rol = [111, 161, 211].map(x => ({ x, y: 94, an: 0 }));
    this.F = [{ x: 108, y: 494, s: 1 }, { x: MX - 108, y: 494, s: -1 }].map(f => ({ ...f, a: .46, w: 0, l: 45 })); this.neu();
  }
  neu() { this.b = { x: 332, y: 520, vx: 0, vy: 0 }; this.bahn = 1; this.zu = 0; this.zug = 0; this.zieht = 0; this.lauf.length = 0; this.rol.forEach(r => { r.an = 0; }); }
  text() { return this.bahn ? 'Halten und loslassen: Abschuss' : ''; }
  druck(on, seite) { if (this.bahn === 1) { if (on) this.zieht = 1; else if (this.zieht) { this.zieht = 0; this.b.vy = -(690 + 420 * this.zug); this.bahn = 2; this.zug = 0; G.audio.play('sell'); } return; } this.halt[seite] = on; if (on) G.audio.play('flip'); }
  sag(t) { this.info = t; this.infoT = 1.7; }
  plus(n) { this.punkte += n * this.mal_; }
  tick(dt) {
    this.T += dt; if (this.infoT > 0) this.infoT -= dt; if (this.schutz > 0 && !this.bahn) this.schutz -= dt; if (this.zieht) this.zug = min(1, this.zug + dt * 1.3); for (const b of this.B) b.t = max(0, b.t - dt * 5); for (const z of this.Z) z.t = max(0, z.t - dt * 4); this.sk = max(0, (this.sk || 0) - dt * 6); this.pp = max(0, (this.pp || 0) - dt * .9);
    const n = 9, h = dt / n; for (let i = 0; i < n && !this.aus; i++) this.schritt(h); const b = this.b; this.lauf.push([b.x, b.y]); if (this.lauf.length > 9) this.lauf.shift();
  }
  stoss(nx, ny, tief, e, kick) { const b = this.b; b.x += nx * tief; b.y += ny * tief; const v = b.vx * nx + b.vy * ny; if (v < 0) { b.vx -= nx * v * (1 + e); b.vy -= ny * v * (1 + e); } if (kick) { const q = b.vx * nx + b.vy * ny; if (q < kick) { b.vx += nx * (kick - q); b.vy += ny * (kick - q); } } }
  strecke(s) { const b = this.b, [ax, ay] = s.a, dx = s.b[0] - ax, dy = s.b[1] - ay, t = cl(((b.x - ax) * dx + (b.y - ay) * dy) / (dx * dx + dy * dy), 0, 1), px = b.x - ax - dx * t, py = b.y - ay - dy * t, d = hypot(px, py), r = this.R + (s.r || 0); if (d >= r || d < 1e-6) return 0; const v = -(b.vx * px + b.vy * py) / d; if (s.kick && v > 40) { /* Pingpong zwischen den beiden Schleudern ebbt ab */ this.pp = (this.pp || 0) + 1; const w = atan2(py, px) + (random() - .5) * .5; this.stoss(px / d, py / d, r - d, .3); this.stoss(cos(w), sin(w), 0, 0, 430 / (1 + max(0, this.pp - 2) * .45)); this.sk = 1; this.skS = b.x < 166 ? 0 : 1; this.plus(25); G.audio.play('bump', .5); } else this.stoss(px / d, py / d, r - d, s.e); return 1; }
  schritt(h) {
    const b = this.b, f = this.F; if (this.bahn === 1) { b.y = 520 + this.zug * 16; return; } b.vy += 690 * h; const v = hypot(b.vx, b.vy); if (v > 1250) { b.vx *= 1250 / v; b.vy *= 1250 / v; } b.vx *= 1 - h * .12; b.vy *= 1 - h * .12; b.x += b.vx * h; b.y += b.vy * h;
    if (this.bahn === 2 && b.x < 296) { this.bahn = 0; this.zu = 1; if (!this.schutz) this.schutz = 7; } if (this.bahn === 2 && b.y > 520 && b.vy > 0) { this.bahn = 1; b.x = 332; b.vx = b.vy = 0; return; }
    for (const s of this.W) this.strecke(s); if (this.zu) this.strecke(this.tor); for (const [x, y, r] of this.P) { const dx = b.x - x, dy = b.y - y, d = hypot(dx, dy); if (d < r + this.R) this.stoss(dx / d, dy / d, r + this.R - d, .6); }
    for (const q of this.B) { const dx = b.x - q.x, dy = b.y - q.y, d = hypot(dx, dy); if (d < q.r + this.R) { this.stoss(dx / d, dy / d, q.r + this.R - d, .5, 400); q.t = 1; this.plus(100); G.audio.play('bump'); } }
    if (!this.bahn) for (const z of this.Z) { if (abs(b.y - z.y) < 13 + this.R * .5 && (z.l ? b.x - z.x < this.R + 9 : z.x - b.x < this.R + 9)) { const nx = z.l ? 1 : -1; if (b.vx * nx < -20 || !z.an) { b.x = z.x + nx * (this.R + 9); if (b.vx * nx < 0) b.vx *= -.55; if (!z.an) { z.an = 1; z.t = 1; this.plus(300); G.audio.play('ziel'); this.reihe(z.l); } else if (z.t <= 0) { z.t = .6; this.plus(30); } } } }
    for (const r of this.rol) if (!r.an && !this.bahn && abs(b.x - r.x) < 18 && abs(b.y - r.y) < 9) { r.an = 1; this.plus(500); G.audio.play('ziel'); if (this.rol.every(q => q.an)) { this.rol.forEach(q => { q.an = 0; }); this.plus(2500); this.schutz = max(this.schutz, 9); this.sag('Kugelschutz'); G.audio.play('goal'); } }
    f.forEach((q, i) => { const z = this.halt[i] ? -.52 : .46, a0 = q.a, sp = (this.halt[i] ? 21 : 13) * h; q.a = q.a < z ? min(z, q.a + sp) : max(z, q.a - sp); q.w = (q.a - a0) / h * q.s; const ang = q.s > 0 ? q.a : PI - q.a, ex = cos(ang), ey = sin(ang), t = cl((b.x - q.x) * ex + (b.y - q.y) * ey, 0, q.l), px = q.x + ex * t, py = q.y + ey * t, dx = b.x - px, dy = b.y - py, d = hypot(dx, dy), r = this.R + 8 - t / q.l * 3.5; if (d < r && d > 1e-6) { const nx = dx / d, ny = dy / d, rx = px - q.x, ry = py - q.y, sx = -q.w * ry, sy = q.w * rx; b.x += nx * (r - d); b.y += ny * (r - d); const v = (b.vx - sx) * nx + (b.vy - sy) * ny; if (v < 0) { b.vx -= nx * v * 1.32; b.vy -= ny * v * 1.32; } } });
    if (b.y > TH + 14) { if (this.schutz > 0) { this.schutz = 0; this.sag('Kugel zurück'); G.audio.play('fixed'); this.neu(); return; } G.audio.play('drain'); if (this.kugel >= this.max) { this.aus = 1; this.ende(this.punkte); } else { this.kugel++; this.schutz = 0; this.neu(); this.sag('Kugel ' + this.kugel); } }
    /* Hängt die Kugel fest, stupst der Tisch sie an */
    if (hypot(b.vx, b.vy) < 9 && !this.bahn) { if ((this.steht = (this.steht || 0) + h) > 1.6) { b.vx = random() * 240 - 120; b.vy = -190; this.steht = 0; } } else this.steht = 0;
  }
  reihe(l) { const L = this.Z.filter(z => z.l === l); if (this.Z.every(z => z.an)) { this.plus(10000); this.sag('Groschenregen! 10 000 × ' + this.mal_); G.audio.play('big'); this.Z.forEach(z => { z.an = 0; }); this.mal_ = min(5, this.mal_ + 1); } else if (L.every(z => z.an)) { this.mal_ = min(5, this.mal_ + 1); this.sag('Alles zählt ×' + this.mal_); G.audio.play('goal'); } }
  grund() {
    const c = document.createElement('canvas'); c.width = TW * 2; c.height = TH * 2; const g = c.getContext('2d'); g.scale(2, 2); g.fillStyle = C.lila2; g.fillRect(0, 0, TW, TH); const dom = () => { g.beginPath(); g.moveTo(14, TH); g.lineTo(14, 180); g.arc(180, 180, 166, PI, 0); g.lineTo(346, TH); g.closePath(); }; g.save(); dom(); g.fillStyle = C.petrol; g.fill(); g.clip();
    for (let i = 0; i < 22; i++) { const a = i / 22 * PI * 2; if (i % 2) vieleck(g, [[166, 272], [166 + cos(a) * 620, 272 + sin(a) * 620], [166 + cos(a + PI / 11) * 620, 272 + sin(a + PI / 11) * 620]], '#0c6f76'); } kreis(g, 160, 272, 68, C.petrol2); kreis(g, 160, 272, 60, '#f7e6c4'); for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; stern(g, 160 + cos(a) * 45, 272 + sin(a) * 45, 7, i % 2 ? C.rot : C.gelb2, a); }
    vieleck(g, [[14, 470], [104, 500], [104, TH], [14, TH]], C.petrol2); vieleck(g, [[318, 470], [228, 500], [228, TH], [318, TH]], C.petrol2); g.save(); g.translate(166, 420); zahl(g, 25); g.textAlign = 'center'; g.fillStyle = C.petrol2; g.fillText('Groschen', 0, 3); g.fillText('grab', 0, 29); g.fillStyle = C.gelb; g.fillText('Groschen', 0, 0); g.fillText('grab', 0, 26); g.restore(); g.fillStyle = C.lila; g.fillRect(318, 192, 28, TH); for (let i = 0; i < 6; i++) vieleck(g, [[332, 250 + i * 34], [342, 264 + i * 34], [332, 259 + i * 34], [322, 264 + i * 34]], i % 2 ? '#8a55c4' : C.gelb); g.restore();
    const z = (P, w, a) => { g.lineJoin = g.lineCap = 'round'; for (const [q, c, o] of [[w + 3, 'rgba(23,10,27,.4)', 4], [w, C.tinte, 0], [w * .45, a, -1]]) { g.strokeStyle = c; g.lineWidth = q; g.beginPath(); P.forEach(([x, y], i) => i ? g.lineTo(x, y + o) : g.moveTo(x, y + o)); g.stroke(); } }, sp = P => [P, P.map(([x, y]) => [MX - x, y])];
    g.strokeStyle = C.tinte; g.lineWidth = 12; dom(); g.stroke(); g.strokeStyle = C.rot; g.lineWidth = 5; dom(); g.stroke(); z([[318, TH + 9], [318, 192]], 7, C.chrom); for (const P of sp([[36, 394], [36, 450], [104, 489]])) z(P, 7, C.chrom); for (const P of sp([[62, 374], [62, 432], [98, 457]])) { vieleck(g, P, C.tinte); const m = [(P[0][0] + P[1][0] + P[2][0]) / 3, (P[0][1] + P[1][1] + P[2][1]) / 3]; vieleck(g, P.map(([x, y]) => [m[0] + (x - m[0]) * .62, m[1] + (y - m[1]) * .62]), C.rot); } for (const x of [86, 136, 186, 236]) z([[x, 82], [x, 104]], 6, C.gelb); for (const [x, y, r] of this.P) { kreis(g, x, y + 3, r + 2, 'rgba(23,10,27,.4)'); kreis(g, x, y, r + 1.5, C.tinte); kreis(g, x - 1, y - 1, r - 1.5, C.chrom); } return c;
  }
  mal(g) {
    if (!this.bg) this.bg = this.grund(); g.drawImage(this.bg, 0, 0, TW, TH); const b = this.b; for (const r of this.rol) { kreis(g, r.x, r.y, 9, C.petrol2); kreis(g, r.x, r.y, 6.5, r.an ? C.gelb : '#0c6f76'); }
    zahl(g, 13); g.textAlign = 'center'; g.textBaseline = 'middle'; for (const z of this.Z) { const x = z.l ? z.x : z.x - 9 + z.t * 3, q = z.l ? -z.t * 3 : 0; g.fillStyle = C.tinte; g.fillRect(x - 1 + q, z.y - 14, 11, 28); g.fillStyle = z.an ? C.gelb : C.weiss; g.fillRect(x + q + (z.l ? 1 : 0), z.y - 12, 8, 24); const lx = z.l ? 38 : 294; kreis(g, lx, z.y, 9.5, z.an ? C.gelb : C.petrol2); g.fillStyle = z.an ? C.tinte : '#7fc3c6'; g.fillText(z.q, lx, z.y + 1); }
    if (this.sk > 0) { const l = this.skS ? [[270, 374], [234, 457]] : [[62, 374], [98, 457]]; linie(g, l[0][0], l[0][1], l[1][0], l[1][1], 5, C.gelb); } if (this.zu) linie(g, 318, 192, 330.4, 109.8, 4, C.chrom);
    for (const q of this.B) { const r = q.r + q.t * 3; kreis(g, q.x + 1, q.y + 6, r + 1, 'rgba(23,10,27,.4)'); kreis(g, q.x, q.y, r, C.tinte); kreis(g, q.x, q.y, r - 3, q.t > .3 ? '#fff' : q.c); kreis(g, q.x, q.y, r - 9, q.d); zahl(g, 11); g.fillStyle = '#fff'; g.fillText('100', q.x, q.y + 1); }
    if (this.schutz > 0) { g.globalAlpha = this.schutz < 2 ? .5 + .5 * sin(this.T * 16) : 1; zahl(g, 12); g.fillStyle = C.gelb; g.fillText('Schutz', 166, 541); g.globalAlpha = 1; }
    for (const q of this.F) { const a = q.s > 0 ? q.a : PI - q.a, ex = q.x + cos(a) * q.l, ey = q.y + sin(a) * q.l; for (const [o, k, c] of [[5, 1.5, 'rgba(23,10,27,.4)'], [0, 1.5, C.tinte], [-1, -1.5, C.rot]]) { const r0 = 8 + k, r1 = 4.8 + k, nx = -sin(a), ny = cos(a); g.fillStyle = c; g.beginPath(); g.arc(q.x, q.y + o, r0, 0, PI * 2); g.fill(); g.beginPath(); g.arc(ex, ey + o, r1, 0, PI * 2); g.fill(); vieleck(g, [[q.x + nx * r0, q.y + ny * r0 + o], [ex + nx * r1, ey + ny * r1 + o], [ex - nx * r1, ey - ny * r1 + o], [q.x - nx * r0, q.y - ny * r0 + o]], c); } kreis(g, q.x, q.y - 1, 3.5, C.gelb); }
    g.fillStyle = C.tinte; const fy = b.y > 505 && this.bahn ? b.y + 9 : 529; g.fillRect(324, fy, 16, 6); for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? C.chrom2 : C.chrom; g.fillRect(328, fy + 6 + i * (TH - fy - 6) / 4, 8, (TH - fy - 6) / 4); }
    this.lauf.forEach(([x, y], i) => kreis(g, x, y, 2 + i * .55, `rgba(255,255,255,${(i * .022).toFixed(3)})`)); kreis(g, b.x + 2, b.y + 5, 8, 'rgba(23,10,27,.4)'); kreis(g, b.x, b.y, 8, C.tinte); kreis(g, b.x, b.y, 6.800, C.chrom); kreis(g, b.x - 2, b.y - 2.2, 2.4, '#fff');
    if (this.infoT > 0) { g.globalAlpha = min(1, this.infoT * 3); zahl(g, this.info.length > 16 ? 17 : 23); const w = g.measureText(this.info).width + 28; g.fillStyle = C.tinte; g.fillRect(166 - w / 2, 318, w, 38); g.fillStyle = C.gelb; g.fillText(this.info, 166, 338); g.globalAlpha = 1; } g.textBaseline = 'alphabetic';
  }
}
G.MINI = { Greifer, Flipper };

/* ================= Rahmen: Fenster, Eingabe, Ergebnis ================= */
Object.assign(G.UI.prototype, {
  spielen(k) { this.act({ k: 'spielen', g: k }, r => { if (r.ok) this.miniStart(k); }); },
  miniStart(k) {
    const M = k === 'greifer' ? new Greifer(this.view) : new Flipper(), dpr = min(2, devicePixelRatio || 1), cv = el('canvas', { cls: 'tisch', id: 'mini-tisch', width: M.w * dpr, height: M.h * dpr, style: `aspect-ratio:${M.w}/${M.h}`, tabindex: 0, 'aria-label': k === 'greifer' ? 'Greifautomat' : 'Flippertisch' }), g = cv.getContext('2d'); const pt = el('div', { cls: 'zahl punkte' }), i1 = el('p'), kn = el('button', { cls: 'knopf rot gross halt', id: 'mini-knopf' }), best0 = this.s.imp.cnt.flipper || 0, seite = el('div', { cls: 'seite' }, k === 'flipper' ? pt : null, i1, k === 'greifer' ? kn : el('p', { cls: 'nurbreit' }, (best0 ? 'Dein Rekord: ' + fmt(best0) + '. ' : '') + 'Links und rechts tippen oder die Pfeiltasten. Eine Seite Buchstaben erhöht den Faktor, das ganze Wort bringt 10.000.'));
    const f = this.modal(el('div', { cls: 'oben' }, el('h2', null, T[k].n), el('button', { cls: 'zu', 'aria-label': 'Aufhören', html: I.zu, on: { click: () => M.ende(M.punkte || 0) } })), el('div', { cls: 'buehne ' + k }, cv, seite)); f.classList.add('spiel'); this.hard = 1; this.g.mini = 1; let lauf = 1, letzt = 0; const T0 = new Map();
    const drueck = (on, s) => { G.audio.unlock(); M.druck(on, s); }, tab = { arrowleft: 0, a: 0, y: 0, arrowright: 1, d: 1, m: 1, ' ': 1, enter: 1, arrowup: 1, w: 1 };
    const kd = e => { const s = tab[e.key.toLowerCase()]; if (s === undefined || e.repeat) { if (s !== undefined) e.preventDefault(); return; } if (e.target.closest && e.target.closest('.zu')) return; e.preventDefault(); drueck(1, s); }, ku = e => { const s = tab[e.key.toLowerCase()]; if (s !== undefined) drueck(0, s); }; addEventListener('keydown', kd); addEventListener('keyup', ku);
    const fl = k === 'greifer' ? [cv, kn] : [f]; const pd = e => { if (e.target.closest('.zu')) return; e.preventDefault(); const r = cv.getBoundingClientRect(), s = e.clientX < r.left + r.width / 2 ? 0 : 1; T0.set(e.pointerId, s); try { e.currentTarget.setPointerCapture(e.pointerId); } catch (q) { } drueck(1, s); }, pu = e => { const s = T0.get(e.pointerId); if (s === undefined) return; T0.delete(e.pointerId); if (k === 'greifer' || ![...T0.values()].includes(s)) drueck(0, s); }; for (const e of fl) { e.addEventListener('pointerdown', pd); e.addEventListener('pointerup', pu); e.addEventListener('pointercancel', pu); e.addEventListener('contextmenu', q => q.preventDefault()); }
    this.modZu = () => { lauf = 0; this.g.mini = 0; removeEventListener('keydown', kd); removeEventListener('keyup', ku); }; this.M = M;
    M.ende = n => { if (!lauf) return; lauf = 0; const best = this.s.imp.cnt.flipper || 0; this.act({ k: 'mini', g: k, n: floor(n) }, r => { this.closeModal(true); this.miniErgebnis(k, floor(n), r, best); }); };
    const los = t => { if (!lauf) return; requestAnimationFrame(los); const dt = min(.034, (t - (letzt || t)) / 1000); letzt = t; if (document.hidden) return; M.uhr = t / 1000; if (dt > 0) M.tick(dt); if (!lauf) return; g.setTransform(dpr, 0, 0, dpr, 0, 0); M.mal(g); if (k === 'greifer') { set(i1, M.hinweis()); set(kn, M.text()); kn.classList.toggle('aus', M.ph !== 'x' && M.ph !== 'z'); kn.classList.toggle('rot', M.ph === 'x' || M.ph === 'z'); } else { set(pt, fmt(M.punkte)); set(i1, M.bahn === 1 ? 'Irgendwo halten und loslassen: Abschuss' : `Kugel ${M.kugel} von ${M.max}` + (M.mal_ > 1 ? ', alles zählt ×' + M.mal_ : '')); } }; requestAnimationFrame(los); cv.focus({ preventScroll: true });
  },
  miniErgebnis(k, n, r, best) {
    if (!r || !r.ok) return; const I2 = this.s.imp, gut = k === 'greifer' ? n > 0 : r.a > 0, st = r.f >= 0 ? G.SAMMLUNG[floor(r.f / 6)] : null; G.audio.play(gut ? 'big' : 'no'); const uhr = el('p', { cls: 'leise' }), nochmal = el('button', { cls: 'knopf gross rot', id: 'mini-noch', on: { click: () => { this.closeModal(true); this.spielen(k); } } });
    this.modal(el('h2', null, k === 'greifer' ? (n ? 'Gegriffen!' : 'Leer ausgegangen') : fmt(n) + ' Punkte'), k === 'flipper' && n > best && best ? el('p', null, 'Neuer Rekord. Vorher waren es ' + fmt(best) + '.') : null, gut ? el('div', { cls: 'gross-zahl zahl' }, coin(), fmt(r.a, 1)) : el('p', null, k === 'greifer' ? 'Je genauer der Schatten auf dem Preis liegt, desto fester greifen die Arme.' : 'Triff die Buchstaben an den Seiten, dann zählt alles mehrfach.'), r.x ? el('p', null, '+' + fmt(r.x) + ' Tickets') : null, st ? el('p', null, `Sammlerstück: ${st.o[r.f % 6]} (${st.n})`) : null, uhr, el('div', { cls: 'zeile' }, el('button', { cls: 'knopf gross', id: 'mini-fertig', on: { click: () => this.closeModal() } }, 'Fertig'), nochmal));
    this.modUpd = () => { const m = I2.mini; set(uhr, m >= this.sim.miniMax() ? 'Alle Versuche sind wieder da.' : `Ein neuer Versuch kommt in ${G.fmtTime(max(0, 240 - (I2.miniT || 0)))}.`); set(nochmal, m > 0 ? `Noch mal (${m} übrig)` : 'Keine Versuche mehr'); nochmal.classList.toggle('aus', m < 1); nochmal.classList.toggle('rot', m > 0); }; this.modUpd();
  },
});
})();
