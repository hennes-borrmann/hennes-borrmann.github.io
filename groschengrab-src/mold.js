/* =====================================================================
   GROSCHENGRAB · mold.js
   Baukasten für alle 3D-Modelle: abgerundete Klötze, Zylinder, Kugeln,
   Rohre, dazu ein Textur-Atlas für Bildschirme und Schilder.
   Alles wird zu einer Geometrie pro Modell verschmolzen.
   ===================================================================== */
(function () {
'use strict';
const G = globalThis.G;
const V3 = THREE.Vector3, M4 = THREE.Matrix4, M3 = THREE.Matrix3;

/* Spielzeugfarben: kräftig, leicht warm */
const C = G.C = {
  weiss: '#fbf7f0', creme: '#f3e6cf', tinte: '#2b1630', dunkel: '#3b2f45', grau: '#8f8996', hell: '#d6d1d9',
  rot: '#e3342b', dunkelrot: '#a5212a', orange: '#f58024', gelb: '#ffc83d', blau: '#1d56d8', himmel: '#57b6ea',
  petrol: '#0f7f86', mint: '#8fd8bf', pink: '#f2679b', lila: '#7a3fb3', flieder: '#b79be0',
  holz: '#d09a60', dholz: '#8f5c38', hholz: '#e8c391', messing: '#e3ac3c', gold: '#ffc53a', stahl: '#a9b1bd',
  gruen: '#6fb64c', dgruen: '#3f8a45', tanne: '#2f6e4a', oliv: '#93a84b', erde: '#8a6246', asphalt: '#6b6676',
  gehweg: '#cfc6c4', glas: '#c4ecf2', haut: '#f2c19b', backstein: '#c4553d', beton: '#b9b3bb', sand: '#ecd09a',
};

/* Leucht-Modi (fx): 0 aus · 1 Dauerlicht · 2 Bildschirm · 3 Lauflicht · 4 Fenster (abends) · 5 Blinken · 6 immer volle Farbe */
class Mold {
  constructor() {
    this.p = []; this.nn = []; this.c = []; this.u = []; this.f = []; this.ix = []; this.n = 0;
    this.M = new M4(); this.N = new M3(); this.S = [];
    this._v = new V3(); this._w = new V3(); this._k = new THREE.Color();
    this.def = {};
  }
  push(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1) {
    this.S.push(this.M.clone());
    const m = new M4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ'));
    if (Array.isArray(s)) m.scale(new V3(...s)); else if (s !== 1) m.scale(new V3(s, s, s));
    m.setPosition(x, y, z);
    this.M.multiply(m); this.N.getNormalMatrix(this.M);
    return this;
  }
  pop() { this.M = this.S.pop(); this.N.getNormalMatrix(this.M); return this; }
  col(hex) { return this._k.set(hex); }
  vert(x, y, z, nx, ny, nz, r, g, b, u, v, o) {
    const p = this._v.set(x, y, z).applyMatrix4(this.M), n = this._w.set(nx, ny, nz).applyMatrix3(this.N).normalize();
    this.p.push(p.x, p.y, p.z); this.nn.push(n.x, n.y, n.z); this.c.push(r, g, b);
    this.u.push(u, v); this.f.push(o.g || 0, o.fx === undefined ? (o.g ? 1 : 0) : o.fx, o.p ? 1 : 0);
    return this.n++;
  }
  /* Dreieck, Umlaufsinn richtet sich nach den Normalen */
  tri(a, b, c) {
    const p = this.p, n = this.nn, A = a * 3, B = b * 3, D = c * 3;
    const ux = p[B] - p[A], uy = p[B + 1] - p[A + 1], uz = p[B + 2] - p[A + 2];
    const vx = p[D] - p[A], vy = p[D + 1] - p[A + 1], vz = p[D + 2] - p[A + 2];
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
    const d = cx * (n[A] + n[B] + n[D]) + cy * (n[A + 1] + n[B + 1] + n[D + 1]) + cz * (n[A + 2] + n[B + 2] + n[D + 2]);
    if (cx * cx + cy * cy + cz * cz < 1e-14) return;
    if (d >= 0) this.ix.push(a, b, c); else this.ix.push(a, c, b);
  }
  quadI(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }

  /* Klotz mit gebrochenen Kanten. x,z = Mitte, y = Unterkante */
  box(x, y, z, w, h, d, col, o = {}) {
    o = { ...this.def, ...o };
    const b = Math.min(o.b === undefined ? .025 : o.b, w * .49, h * .49, d * .49);
    const H = [w / 2, h / 2, d / 2], ctr = [x, y + h / 2, z];
    const k = this.col(col).clone(), t = o.top ? this.col(o.top).clone() : k;
    const [u, v] = G.atlas.white;
    const id = [];
    for (let i = 0; i < 8; i++) {
      const s = [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1];
      for (let a = 0; a < 3; a++) {
        const q = [0, 1, 2].map(j => ctr[j] + s[j] * (j === a ? H[j] : H[j] - b));
        const nn = [0, 0, 0]; nn[a] = s[a];
        const c = a === 1 && s[1] > 0 ? t : k;
        const ao = (o.ao !== 0 && s[1] < 0 && y < .06) ? .72 : 1;
        id.push(this.vert(q[0], q[1], q[2], nn[0], nn[1], nn[2], c.r * ao, c.g * ao, c.b * ao, u, v, o));
      }
    }
    const I = (c, a) => id[c * 3 + a];
    for (let a = 0; a < 3; a++) for (const s of [0, 1]) {
      const m = 1 << a, e = 1 << ((a + 1) % 3), f = 1 << ((a + 2) % 3), base = s ? m : 0;
      if (a === 1 && !s && y < .02 && o.bottom !== 1) continue;       // Unterseite am Boden sieht niemand
      this.quadI(I(base, a), I(base | e, a), I(base | e | f, a), I(base | f, a));
    }
    if (b > .001) {
      for (let a = 0; a < 3; a++) {
        const m = 1 << a, e = (a + 1) % 3, f = (a + 2) % 3;
        for (let q = 0; q < 4; q++) {
          const c0 = (q & 1 ? 1 << e : 0) | (q & 2 ? 1 << f : 0), c1 = c0 | m;
          this.quadI(I(c0, e), I(c1, e), I(c1, f), I(c0, f));
        }
      }
      for (let i = 0; i < 8; i++) this.tri(I(i, 0), I(i, 1), I(i, 2));
    }
    return this;
  }

  /* Zylinder/Kegel, steht auf y */
  cyl(x, y, z, r0, r1, h, col, o = {}) {
    o = { s: 12, ...this.def, ...o };
    const s = o.s, b = Math.min(o.b === undefined ? .02 : o.b, h * .45, Math.max(r1, .001) * .9);
    const k = this.col(col).clone(), t = o.top ? this.col(o.top).clone() : k;
    const [u, v] = G.atlas.white;
    const slope = (r0 - r1) / h, nl = Math.hypot(1, slope);
    const lo = [], hi = [], cp = [], ao = (o.ao !== 0 && y < .06) ? .72 : 1;
    for (let i = 0; i <= s; i++) {
      const a = i / s * Math.PI * 2 + (o.rot || 0), c = Math.cos(a), q = Math.sin(a);
      let kk = k;
      if (o.stripe) kk = this.col(o.stripe[Math.floor((i + .01) / s * (o.sn || s)) % o.stripe.length]).clone();
      lo.push(this.vert(x + c * r0, y, z + q * r0, c / nl, slope / nl, q / nl, kk.r * ao, kk.g * ao, kk.b * ao, u, v, o));
      hi.push(this.vert(x + c * r1, y + h - (r1 > .001 ? b : 0), z + q * r1, c / nl, slope / nl, q / nl, kk.r, kk.g, kk.b, u, v, o));
      if (r1 > .001 && o.cap !== 0) cp.push(this.vert(x + c * (r1 - b), y + h, z + q * (r1 - b), 0, 1, 0, t.r, t.g, t.b, u, v, o));
    }
    for (let i = 0; i < s; i++) {
      this.quadI(lo[i], lo[i + 1], hi[i + 1], hi[i]);
      if (cp.length) this.quadI(hi[i], hi[i + 1], cp[i + 1], cp[i]);
    }
    if (cp.length) {
      const m = this.vert(x, y + h, z, 0, 1, 0, t.r, t.g, t.b, u, v, o);
      for (let i = 0; i < s; i++) this.tri(m, cp[i], cp[i + 1]);
    }
    if (y > .02 && o.under !== 0 && r0 > .02) {
      const m = this.vert(x, y, z, 0, -1, 0, k.r, k.g, k.b, u, v, o), rr = [];
      for (let i = 0; i <= s; i++) {
        const a = i / s * Math.PI * 2 + (o.rot || 0);
        rr.push(this.vert(x + Math.cos(a) * r0, y, z + Math.sin(a) * r0, 0, -1, 0, k.r, k.g, k.b, u, v, o));
      }
      for (let i = 0; i < s; i++) this.tri(m, rr[i], rr[i + 1]);
    }
    return this;
  }

  /* Kugel/Ellipsoid; half=1 nur obere Hälfte */
  ball(x, y, z, r, col, o = {}) {
    o = { s: 10, t: 7, sx: 1, sy: 1, sz: 1, ...this.def, ...o };
    const k = this.col(col).clone(), k2 = o.top ? this.col(o.top).clone() : k, [u, v] = G.atlas.white, id = [];
    const T = o.t, S = o.s, max = o.half ? Math.PI / 2 : Math.PI;
    for (let j = 0; j <= T; j++) for (let i = 0; i <= S; i++) {
      const a = i / S * Math.PI * 2, b = j / T * max, sb = Math.sin(b), cb = Math.cos(b);
      const nx = Math.cos(a) * sb, ny = cb, nz = Math.sin(a) * sb, c = k2 === k ? k : (cb > .15 ? k2 : k);
      id.push(this.vert(x + nx * r * o.sx, y + ny * r * o.sy, z + nz * r * o.sz, nx / o.sx, ny / o.sy, nz / o.sz, c.r, c.g, c.b, u, v, o));
    }
    for (let j = 0; j < T; j++) for (let i = 0; i < S; i++) {
      const a = j * (S + 1) + i;
      this.quadI(id[a], id[a + 1], id[a + S + 2], id[a + S + 1]);
    }
    return this;
  }

  /* Profil in der z/y-Ebene, entlang x auf Breite w gezogen (Automatengehäuse) */
  ext(x, prof, w, col, o = {}) {
    o = { ...this.def, ...o };
    const k = this.col(col).clone(), sd = o.side ? this.col(o.side).clone() : k, [u, v] = G.atlas.white;
    const n = prof.length; let area = 0;
    for (let i = 0; i < n; i++) { const a = prof[i], b = prof[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
    const pts = area < 0 ? prof.slice().reverse() : prof;
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      if (a[1] < .001 && b[1] < .001) continue;
      const dz = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dz, dy), nz = dy / l, ny = -dz / l;
      const ka = a[1] < .05 ? .72 : 1, kb = b[1] < .05 ? .72 : 1;
      const q = [[-1, a, ka], [1, a, ka], [1, b, kb], [-1, b, kb]].map(([s, e, m]) => this.vert(x + s * w / 2, e[1], e[0], 0, ny, nz, k.r * m, k.g * m, k.b * m, u, v, o));
      this.quadI(...q);
    }
    const tr = THREE.ShapeUtils.triangulateShape(pts.map(e => new THREE.Vector2(e[0], e[1])), []);
    const so = { ...o, p: o.sideP === undefined ? o.p : o.sideP };
    for (const s of [-1, 1]) {
      const id = pts.map(e => { const m = e[1] < .05 ? .72 : 1; return this.vert(x + s * w / 2, e[1], e[0], s, 0, 0, sd.r * m, sd.g * m, sd.b * m, u, v, so); });
      for (const t of tr) this.tri(id[t[0]], id[t[1]], id[t[2]]);
    }
    return this;
  }

  /* Fläche mit Atlas-Bild, schaut nach +z (vor der Drehung) */
  quad(x, y, z, w, h, o = {}) {
    o = { ...this.def, ...o };
    this.push(x, y, z, o.ry || 0, o.rx || 0, o.rz || 0);
    const r = o.uv ? G.atlas.reg(o.uv) : [...G.atlas.white, ...G.atlas.white], k = this.col(o.col || '#ffffff').clone();
    const id = [[-1, -1, r[0], r[1]], [1, -1, r[2], r[1]], [1, 1, r[2], r[3]], [-1, 1, r[0], r[3]]]
      .map(e => this.vert(e[0] * w / 2, e[1] * h / 2, 0, 0, 0, 1, k.r, k.g, k.b, e[2], e[3], o));
    this.quadI(...id);
    return this.pop();
  }
  /* liegende Fläche */
  flat(x, y, z, w, d, o = {}) { return this.quad(x, y, z, w, d, { ...o, rx: -Math.PI / 2 }); }

  /* Ring um die y-Achse */
  torus(x, y, z, R, r, col, o = {}) {
    o = { s: 20, q: 6, arc: Math.PI * 2, a0: 0, sy: 1, ...this.def, ...o };
    const k = this.col(col).clone(), [u, v] = G.atlas.white, id = [];
    for (let i = 0; i <= o.s; i++) for (let j = 0; j <= o.q; j++) {
      const a = o.a0 + i / o.s * o.arc, b = j / o.q * Math.PI * 2, cb = Math.cos(b), sb = Math.sin(b);
      id.push(this.vert(x + Math.cos(a) * (R + cb * r), y + sb * r * o.sy, z + Math.sin(a) * (R + cb * r), Math.cos(a) * cb, sb, Math.sin(a) * cb, k.r, k.g, k.b, u, v, o));
    }
    for (let i = 0; i < o.s; i++) for (let j = 0; j < o.q; j++) {
      const a = i * (o.q + 1) + j; this.quadI(id[a], id[a + 1], id[a + o.q + 2], id[a + o.q + 1]);
    }
    return this;
  }

  /* gerades Rohr zwischen zwei Punkten */
  rod(a, b, r, col, o = {}) {
    o = { s: 6, ...this.def, ...o };
    const A = new V3(...a), B = new V3(...b), d = B.clone().sub(A), L = d.length();
    if (L < 1e-5) return this;
    d.divideScalar(L);
    const up = Math.abs(d.y) > .95 ? new V3(1, 0, 0) : new V3(0, 1, 0), s = new V3().crossVectors(up, d).normalize(), t = new V3().crossVectors(d, s);
    const k = this.col(col).clone(), [u, v] = G.atlas.white, lo = [], hi = [];
    for (let i = 0; i <= o.s; i++) {
      const q = i / o.s * Math.PI * 2, c = Math.cos(q), e = Math.sin(q), nx = s.x * c + t.x * e, ny = s.y * c + t.y * e, nz = s.z * c + t.z * e;
      lo.push(this.vert(A.x + nx * r, A.y + ny * r, A.z + nz * r, nx, ny, nz, k.r, k.g, k.b, u, v, o));
      const R = o.r1 === undefined ? r : o.r1;
      hi.push(this.vert(B.x + nx * R, B.y + ny * R, B.z + nz * R, nx, ny, nz, k.r, k.g, k.b, u, v, o));
    }
    for (let i = 0; i < o.s; i++) this.quadI(lo[i], lo[i + 1], hi[i + 1], hi[i]);
    return this;
  }
  /* Rohr entlang vieler Punkte */
  tube(pts, r, col, o = {}) {
    o = { s: 6, ...this.def, ...o };
    const P = pts.map(e => e.isVector3 ? e : new V3(...e)), n = P.length, k = this.col(col).clone(), [u, v] = G.atlas.white;
    let s = null; const rings = [];
    for (let i = 0; i < n; i++) {
      const a = P[o.closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = P[o.closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
      const d = b.clone().sub(a).normalize();
      if (!s) s = new V3().crossVectors(Math.abs(d.y) > .9 ? new V3(1, 0, 0) : new V3(0, 1, 0), d).normalize();
      s = s.clone().sub(d.clone().multiplyScalar(s.dot(d))).normalize();
      const t = new V3().crossVectors(d, s), ring = [];
      for (let j = 0; j <= o.s; j++) {
        const q = j / o.s * Math.PI * 2, c = Math.cos(q), e = Math.sin(q), nx = s.x * c + t.x * e, ny = s.y * c + t.y * e, nz = s.z * c + t.z * e;
        ring.push(this.vert(P[i].x + nx * r, P[i].y + ny * r, P[i].z + nz * r, nx, ny, nz, k.r, k.g, k.b, u, v, o));
      }
      rings.push(ring);
    }
    const m = o.closed ? n : n - 1;
    for (let i = 0; i < m; i++) for (let j = 0; j < o.s; j++) {
      const A = rings[i], B = rings[(i + 1) % n]; this.quadI(A[j], A[j + 1], B[j + 1], B[j]);
    }
    return this;
  }

  /* Satteldach, First entlang x */
  gable(x, y, z, w, h, d, col, o = {}) {
    const e = o.over === undefined ? .12 : o.over, D = d / 2 + e, t = o.t || .1;
    const wall = o.wall || C.weiss, H = h * (D / (d / 2)), y0 = y + h - H;
    // Giebeldreiecke
    this.push(x, 0, z);
    this.ext(0, [[-d / 2, y], [d / 2, y], [0, y + h]], w, wall, { ...o, ao: 0, fx: 0, g: 0 });
    // zwei Dachplatten
    const L = Math.hypot(D, H), a = Math.atan2(H, D);
    for (const s of [-1, 1]) {
      this.push(0, (y0 + y + h) / 2, s * D / 2, 0, s * a, 0);
      this.box(0, 0, 0, w + e * 2, t, L + t * .5, col, { b: .03, ao: 0, ...o });
      this.pop();
    }
    return this.pop();
  }

  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nn, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('aFx', new THREE.Float32BufferAttribute(this.f, 3));
    g.setIndex(this.n > 65535 ? new THREE.Uint32BufferAttribute(this.ix, 1) : new THREE.Uint16BufferAttribute(this.ix, 1));
    g.computeBoundingSphere();
    return g;
  }
}
G.Mold = Mold;

/* =====================================================================
   Textur-Atlas
   ===================================================================== */
const S = 1024, SY = 2048;
const A = G.atlas = {
  map: {}, white: [2 / S, 1 - 2 / SY],
  x: 12, y: 2, rh: 0,
  reg(n) { const r = this.map[n]; if (!r) throw new Error('Atlas: ' + n); return r; },
  add(n, w, h, fn) {
    if (this.x + w + 4 > S) { this.x = 2; this.y += this.rh + 6; this.rh = 0; }
    if (this.y + h > SY) throw new Error('Atlas voll bei ' + n);
    const c = this.ctx, x = this.x, y = this.y;
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(x, y); fn(c, w, h); c.restore();
    this.map[n] = [(x + .75) / S, 1 - (y + h - .75) / SY, (x + w - .75) / S, 1 - (y + .75) / SY];
    this.x += w + 6; this.rh = Math.max(this.rh, h);
  },
};

/* kleines Pixelbild (32er-Raster) hochskaliert */
function pix(c, w, h, gw, gh, fn) {
  const cv = document.createElement('canvas'); cv.width = gw; cv.height = gh;
  const x = cv.getContext('2d');
  fn((col, px, py, pw = 1, ph = 1) => { x.fillStyle = col; x.fillRect(px, py, pw, ph); }, x);
  c.imageSmoothingEnabled = false; c.drawImage(cv, 0, 0, w, h);
}
function seeded(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }
G.seeded = seeded;

const DISPLAY = '"Anybody", "Archivo Black", Impact, sans-serif';
function sign(c, w, h, txt, bg, fg, o = {}) {
  c.fillStyle = bg; c.fillRect(0, 0, w, h);
  if (o.band) { c.fillStyle = o.band; c.fillRect(0, h * .82, w, h * .18); c.fillRect(0, 0, w, h * .1); }
  let fs = h * (o.fs || .74);
  c.font = `900 expanded ${fs}px ${DISPLAY}`;
  const m = c.measureText(txt).width; if (m > w * .9) { fs *= w * .9 / m; c.font = `900 expanded ${fs}px ${DISPLAY}`; }
  c.textAlign = 'center'; c.textBaseline = 'middle';
  if (o.shadow) { c.fillStyle = o.shadow; c.fillText(txt, w / 2 + h * .05, h * .54 + h * .05); }
  c.fillStyle = fg; c.fillText(txt, w / 2, h * .54);
}

A.build = function () {
  const cv = document.createElement('canvas'); cv.width = S; cv.height = SY;
  const c = this.ctx = cv.getContext('2d');
  c.fillStyle = '#fff'; c.fillRect(0, 0, S, SY);
  this.x = 12; this.y = 2; this.rh = 0;

  /* ---- Bildschirme ---- */
  A.add('s_space', 96, 96, (c, w, h) => pix(c, w, h, 32, 32, p => {
    p('#120b3a', 0, 0, 32, 32); const r = seeded(7);
    for (let i = 0; i < 26; i++) p(r() > .5 ? '#8f7bff' : '#fff', r() * 32 | 0, r() * 26 | 0);
    for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) { const x = 3 + i * 7, y = 5 + j * 6, q = j ? '#ff5d8f' : '#59f0c8'; p(q, x + 1, y, 3, 1); p(q, x, y + 1, 5, 1); p('#fff', x + 1, y + 2); p('#fff', x + 3, y + 2); }
    p('#ffd23f', 14, 26, 4, 3); p('#ffd23f', 15, 24, 2, 2); p('#ff6b35', 15, 29, 2, 1); p('#fff', 15, 19, 1, 3);
  }));
  A.add('s_race', 96, 96, (c, w, h) => pix(c, w, h, 32, 32, p => {
    p('#ff7a59', 0, 0, 32, 6); p('#ffb347', 0, 6, 32, 5); p('#ffe08a', 11, 5, 9, 6); p('#5a2a6e', 0, 9, 9, 3); p('#5a2a6e', 22, 8, 10, 4);
    p('#2f8f5b', 0, 12, 32, 20);
    for (let y = 12; y < 32; y++) { const q = (y - 12) / 20, a = 2 + q * 13; p((y >> 1) % 2 ? '#fff' : '#e3342b', 16 - a - 1 | 0, y, a * 2 + 3 | 0, 1); p('#57506b', 16 - a | 0, y, a * 2 + 1 | 0, 1); if ((y % 5) < 3) p('#fff', 16, y, 1, 1); }
    p('#e3342b', 11, 25, 9, 4); p('#2b1630', 11, 28, 2, 2); p('#2b1630', 18, 28, 2, 2); p('#ffd23f', 13, 24, 5, 1);
  }));
  A.add('s_jump', 96, 96, (c, w, h) => pix(c, w, h, 32, 32, p => {
    p('#6fd3ff', 0, 0, 32, 32); p('#fff', 4, 5, 6, 2); p('#fff', 21, 8, 7, 2); p('#3cb371', 0, 27, 32, 5); p('#8b5a3c', 0, 29, 32, 3);
    p('#e07b39', 8, 18, 9, 3); p('#e07b39', 20, 13, 8, 3); p('#ffd23f', 11, 13, 2, 3); p('#ffd23f', 23, 8, 2, 3);
    p('#7a3fb3', 12, 22, 4, 5); p('#fff', 14, 23, 1, 1); p('#7a3fb3', 11, 26, 2, 1); p('#7a3fb3', 15, 26, 2, 1);
  }));
  A.add('s_bubble', 96, 96, (c, w, h) => pix(c, w, h, 32, 32, p => {
    p('#25104d', 0, 0, 32, 32); const r = seeded(21), q = ['#ff5d8f', '#ffd23f', '#59f0c8', '#57a8ff'];
    for (let y = 0; y < 4; y++) for (let x = 0; x < 6; x++) { const X = 2 + x * 5 + (y % 2) * 2, Y = 2 + y * 4, k = q[r() * 4 | 0]; p(k, X, Y, 3, 3); p('#fff', X, Y); }
    p('#fff', 15, 27, 3, 4); p('#ffd23f', 15, 24, 3, 3);
  }));
  A.add('s_duel', 96, 96, (c, w, h) => pix(c, w, h, 32, 32, p => {
    p('#f58024', 0, 0, 32, 20); p('#ffc83d', 10, 6, 12, 10); p('#8d3b2a', 0, 20, 32, 12);
    p('#2b1630', 2, 2, 12, 2); p('#59f0c8', 3, 2, 9, 1); p('#2b1630', 18, 2, 12, 2); p('#ff5d8f', 21, 2, 8, 1);
    p('#1d56d8', 7, 14, 4, 7); p('#f2c19b', 8, 11, 3, 3); p('#1d56d8', 11, 15, 4, 1); p('#fff', 7, 21, 1, 4); p('#fff', 10, 21, 1, 4);
    p('#fff', 20, 14, 4, 7); p('#8a5a3c', 20, 11, 3, 3); p('#fff', 17, 16, 3, 1); p('#2b1630', 20, 21, 1, 4); p('#2b1630', 23, 21, 1, 4);
  }));
  A.add('s_beat', 96, 96, (c, w, h) => pix(c, w, h, 32, 32, p => {
    p('#1b0f3b', 0, 0, 32, 32); const q = ['#ff5d8f', '#59f0c8', '#ffd23f', '#57a8ff'];
    for (let i = 0; i < 4; i++) { p('#3a2470', 3 + i * 7, 0, 5, 32); p('#fff', 3 + i * 7, 3, 5, 1); }
    [[0, 8], [2, 13], [1, 18], [3, 23], [0, 27]].forEach(([i, y]) => { p(q[i], 4 + i * 7, y, 3, 3); p('#fff', 5 + i * 7, y, 1, 1); });
  }));

  /* ---- Leuchtschilder ---- */
  const M = (n, t, bg, fg, w = 188, o) => A.add(n, w, 46, (c, w, h) => sign(c, w, h, t, bg, fg, o));
  M('m_flipper', 'FLIPPER', '#7a3fb3', '#ffd23f');
  M('m_greifer', 'GREIF ZU', '#e3342b', '#fff');
  M('m_racer', 'VOLLGAS', '#1d56d8', '#ffd23f');
  M('m_tanz', 'TANZ!', '#f2679b', '#fff', 120);
  M('m_foto', 'FOTO', '#ffc83d', '#2b1630', 120);
  M('m_kino', 'KINO', '#a5212a', '#ffe9b0', 188);
  M('m_laser', 'LASER', '#1b0f3b', '#59f0c8', 188);
  M('m_bowl', 'BOWLING', '#0f7f86', '#fff', 188);
  M('m_scoot', 'SCOOTER', '#ffc83d', '#e3342b', 188);
  M('m_imbiss', 'IMBISS', '#fff', '#e3342b', 188);
  M('m_kart', 'START', '#2b1630', '#fff', 120);
  M('m_vr', 'VR', '#1aa6a0', '#fff', 90);
  M('m_golf', 'MINIGOLF', '#1b0f3b', '#ff7ad9', 188);
  M('m_wc', 'WC', '#1d56d8', '#fff', 72);
  M('m_lukas', 'LUKAS', '#e3342b', '#ffd23f', 120);
  M('m_korb', '24:18', '#1b0f3b', '#ff8a3d', 120);
  M('m_hbf', 'BHF', '#fff', '#2b1630', 72);
  M('m_h', 'H', '#ffc83d', '#1e7a3c', 46);

  /* Hausschilder */
  M('m_welle', 'WELLE', '#1b0f3b', '#7ae0ff');
  M('m_aqua', 'AQUARIUM', '#0f2f6b', '#8fe4ff', 230);
  M('m_tret', 'TRETBOOT', '#fff', '#1d56d8');
  M('m_boxer', '642', '#1b0f3b', '#ff5a4a', 120);
  M('m_wumms', 'WUMMS', '#ffc83d', '#e3342b');
  M('m_ski', 'ABFAHRT', '#1b0f3b', '#fff');
  M('m_huette', 'ALMHÜTTE', '#8f5c38', '#ffe9b0', 230);
  M('m_stock', 'EISSTOCK', '#a5212a', '#fff', 230);
  M('m_eis', 'EISBAHN', '#1d56d8', '#fff');
  M('m_bob', 'BOBBAHN', '#1b0f3b', '#8fe4ff');
  M('m_kara', 'KARAOKE', '#1b0f3b', '#ff7ad9', 230);
  M('m_esport', 'E-SPORT', '#1b0f3b', '#59f0c8', 230);
  M('m_777', '7 7 7', '#a5212a', '#ffd23f', 120);
  M('m_glueck', 'GLÜCK', '#ffc83d', '#a5212a', 120);
  M('m_magie', 'DER GROSSE GROSCHINI', '#1b0f3b', '#ffd23f', 330);
  M('m_robo', 'ROBOTERBOXEN', '#1b0f3b', '#ff5a4a', 260);
  M('m_gravi', 'SCHWEBEN', '#1b0f3b', '#b79bff');
  M('m_planet', 'PLANETARIUM', '#1b0f3b', '#8fb4ff', 300);
  M('m_gg', 'GG', '#e3342b', '#ffd23f', 90);
  M('m_garten', 'FRISCHE LUFT', '#1e7a3c', '#dfffd8', 260);
  M('m_preise', 'PREISE', '#fff', '#f2679b', 230);
  M('m_tickets', 'TICKETS EINLÖSEN', '#2b1630', '#ffd23f', 330);
  M('m_palast', 'GOLDPALAST', '#5b1420', '#ffd23f', 300);
  M('m_rakete', 'ZUR RAKETE', '#1d56d8', '#fff', 230);
  M('h_verkauf', 'ZU VERKAUFEN', '#fff', '#e3342b', 230);
  { const F = [['#1d56d8', '#ffc83d'], ['#f3e6cf', '#8f5c38'], ['#f58024', '#ffffff'], ['#ffc83d', '#2b1630'], ['#8fd8bf', '#e3342b'], ['#e3342b', '#ffffff']]; G.CITIES.forEach((C, c) => F.forEach(([bg, fg], i) => M('h' + (i + 1) + '_' + c, C.pl[i + 1].toUpperCase(), bg, fg, i === 4 ? 188 : i === 2 ? 150 : 230))); }
  M('h_apo', 'APOTHEKE', '#fff', '#e3342b', 188);
  M('h_kiosk', 'KIOSK', '#e3342b', '#fff', 120);
  M('h_fisch', 'FISCHBRÖTCHEN', '#1d56d8', '#fff', 230);
  M('h_hotel', 'HOTEL', '#7a3fb3', '#fff', 120);

  /* ---- Flächen ---- */
  A.add('s_ski', 184, 84, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5fb8f0'); g.addColorStop(1, '#d8f0fc'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = '#8fa9c8'; for (const [x, y, s] of [[30, 14, 40], [86, 6, 54], [150, 16, 44]]) { c.beginPath(); c.moveTo(x - s, h * .62); c.lineTo(x, y); c.lineTo(x + s, h * .62); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x - s * .3, y + (h * .62 - y) * .3); c.lineTo(x, y); c.lineTo(x + s * .3, y + (h * .62 - y) * .3); c.lineTo(x + 4, y + (h * .62 - y) * .22); c.fill(); c.fillStyle = '#8fa9c8'; } c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, h * .55); c.quadraticCurveTo(w * .5, h * .42, w, h * .58); c.lineTo(w, h); c.lineTo(0, h); c.fill(); c.strokeStyle = '#bcd6ea'; c.lineWidth = 2; c.beginPath(); c.moveTo(w * .5, h * .48); c.quadraticCurveTo(w * .2, h * .7, w * .42, h); c.moveTo(w * .53, h * .48); c.quadraticCurveTo(w * .86, h * .7, w * .62, h); c.stroke(); for (const [x, y, s, q] of [[w * .33, h * .8, 9, '#e3342b'], [w * .68, h * .72, 7, '#1d56d8'], [w * .45, h * .6, 5, '#e3342b']]) { c.fillStyle = q; c.fillRect(x, y - s, 2, s * 1.5); c.fillRect(x, y - s, s, s * .6); } c.fillStyle = '#2f6e4a'; for (const [x, y, s] of [[14, 74, 16], [170, 78, 18], [152, 60, 10], [28, 58, 9]]) { c.beginPath(); c.moveTo(x - s * .5, y); c.lineTo(x, y - s * 1.4); c.lineTo(x + s * .5, y); c.fill(); } });
  A.add('pf_flipper', 92, 184, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5a2aa0'); g.addColorStop(.55, '#d63f8c'); g.addColorStop(1, '#ff9a3d');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.arc(w * .45, h * .3, w * .36, Math.PI, 0); c.lineTo(w * .81, h * .9); c.stroke();
    c.fillStyle = '#ffd23f'; for (const [x, y, r] of [[.3, .28, 9], [.6, .28, 9], [.45, .42, 9]]) { c.beginPath(); c.arc(w * x, h * y, r + 3, 0, 7); c.fillStyle = '#fff'; c.fill(); c.beginPath(); c.arc(w * x, h * y, r, 0, 7); c.fillStyle = '#59f0c8'; c.fill(); }
    c.fillStyle = '#ffe9b0'; c.beginPath(); c.moveTo(w * .1, h * .62); c.lineTo(w * .3, h * .8); c.lineTo(w * .1, h * .8); c.fill(); c.beginPath(); c.moveTo(w * .8, h * .62); c.lineTo(w * .6, h * .8); c.lineTo(w * .8, h * .8); c.fill();
    c.lineCap = 'round'; c.lineWidth = 7; c.strokeStyle = '#fff'; c.beginPath(); c.moveTo(w * .24, h * .87); c.lineTo(w * .41, h * .92); c.moveTo(w * .68, h * .87); c.lineTo(w * .51, h * .92); c.stroke();
    c.fillStyle = '#ffd23f'; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(w * (.16 + i * .115), h * .54 + (i % 2) * 6, 3, 0, 7); c.fill(); }
  });
  A.add('pf_hockey', 92, 184, (c, w, h) => {
    c.fillStyle = '#eefbff'; c.fillRect(0, 0, w, h); c.strokeStyle = '#1d56d8'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(0, h / 2); c.lineTo(w, h / 2); c.stroke(); c.beginPath(); c.arc(w / 2, h / 2, 18, 0, 7); c.stroke();
    c.strokeStyle = '#e3342b'; c.beginPath(); c.arc(w / 2, 0, 28, 0, 7); c.stroke(); c.beginPath(); c.arc(w / 2, h, 28, 0, 7); c.stroke();
    c.fillStyle = 'rgba(29,86,216,.35)'; for (let y = 8; y < h; y += 14) for (let x = 8; x < w; x += 14) c.fillRect(x, y, 2, 2);
  });
  A.add('pf_arrows', 96, 96, (c, w, h) => {
    const q = ['#1d56d8', '#e3342b', '#e3342b', '#1d56d8'], cell = w / 3;
    c.fillStyle = '#3b2f45'; c.fillRect(0, 0, w, h);
    const arr = (gx, gy, rot, col) => {
      c.save(); c.translate((gx + .5) * cell, (gy + .5) * cell); c.fillStyle = col; c.fillRect(-14, -14, 28, 28); c.rotate(rot); c.fillStyle = '#fff';
      c.beginPath(); c.moveTo(0, -11); c.lineTo(10, 0); c.lineTo(4, 0); c.lineTo(4, 10); c.lineTo(-4, 10); c.lineTo(-4, 0); c.lineTo(-10, 0); c.fill(); c.restore();
    };
    arr(1, 0, 0, q[1]); arr(0, 1, -Math.PI / 2, q[0]); arr(2, 1, Math.PI / 2, q[3]); arr(1, 2, Math.PI, q[2]);
    c.fillStyle = '#8f8996'; c.fillRect(cell + 2, cell + 2, 28, 28);
  });
  A.add('vend', 92, 138, (c, w, h) => {
    c.fillStyle = '#fff7e0'; c.fillRect(0, 0, w, h); const q = ['#e3342b', '#ffc83d', '#1aa6a0', '#f58024', '#7a3fb3', '#1d56d8'];
    for (let r = 0; r < 4; r++) for (let i = 0; i < 5; i++) { c.fillStyle = q[(r + i * 2) % 6]; c.fillRect(6 + i * 17, 8 + r * 33, 12, 24); c.fillStyle = 'rgba(255,255,255,.7)'; c.fillRect(8 + i * 17, 12 + r * 33, 3, 15); }
  });
  A.add('menu', 120, 60, (c, w, h) => {
    c.fillStyle = '#2b1630'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffc83d'; for (let i = 0; i < 4; i++) { c.fillRect(8, 9 + i * 12, 44 - (i % 2) * 10, 5); c.fillRect(92, 9 + i * 12, 18, 5); }
    c.fillStyle = '#e3342b'; c.beginPath(); c.arc(74, 30, 11, 0, 7); c.fill(); c.fillStyle = '#ffe08a'; for (let i = 0; i < 4; i++) c.fillRect(67 + i * 4, 14, 3, 14);
  });
  A.add('film', 184, 92, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#26306e'); g.addColorStop(.5, '#e2567a'); g.addColorStop(.75, '#ffb35c'); g.addColorStop(1, '#ffe7a8');
    c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = '#fff3c4'; c.beginPath(); c.arc(w * .68, h * .66, 17, 0, 7); c.fill();
    c.fillStyle = '#4a1f52'; c.beginPath(); c.moveTo(0, h * .72); c.lineTo(w * .16, h * .5); c.lineTo(w * .3, h * .7); c.lineTo(w * .5, h * .58); c.lineTo(w, h * .8); c.lineTo(w, h); c.lineTo(0, h); c.fill();
    c.fillStyle = '#2b1630'; c.fillRect(0, h * .84, w, h); c.beginPath(); c.arc(w * .3, h * .5, 5, 0, 7); c.fill(); c.fillRect(w * .3 - 5, h * .54, 10, 20); c.fillRect(w * .3 - 5, h * .72, 4, 12); c.fillRect(w * .3 + 2, h * .72, 4, 12); c.fillRect(w * .3 + 4, h * .58, 16, 3);
  });
  A.add('led', 184, 92, (c, w, h) => {
    c.fillStyle = '#1b0f3b'; c.fillRect(0, 0, w, h); const q = ['#ff5d8f', '#ffd23f', '#59f0c8', '#57a8ff'];
    for (let i = 0; i < 9; i++) { c.strokeStyle = q[i % 4]; c.lineWidth = 5; c.beginPath(); c.arc(w / 2, h * .95, 14 + i * 12, Math.PI, 0); c.stroke(); }
    c.fillStyle = '#fff'; c.beginPath(); const R = 17; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? R * .45 : R; c.lineTo(w / 2 + Math.cos(a) * r, h * .62 + Math.sin(a) * r); } c.fill();
  });
  A.add('mural', 184, 60, (c, w, h) => {
    c.fillStyle = '#0f7f86'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffc83d'; for (let i = 0; i < 12; i++) { c.beginPath(); c.moveTo(w / 2, h * 1.2); const a = Math.PI + i * Math.PI / 12; c.lineTo(w / 2 + Math.cos(a) * 160, h * 1.2 + Math.sin(a) * 160); c.lineTo(w / 2 + Math.cos(a + .13) * 160, h * 1.2 + Math.sin(a + .13) * 160); c.fill(); }
    c.fillStyle = '#e3342b'; c.beginPath(); c.arc(w / 2, h * .95, 24, 0, 7); c.fill(); c.fillStyle = '#2b1630'; for (const [x, y] of [[-6, -8], [4, -11], [1, -1]]) { c.beginPath(); c.arc(w / 2 + x, h * .8 + y, 3, 0, 7); c.fill(); }
  });
  A.add('board', 92, 66, (c, w, h) => {
    c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.strokeStyle = '#e3342b'; c.lineWidth = 5; c.strokeRect(3, 3, w - 6, h - 6); c.strokeRect(w / 2 - 14, h - 34, 28, 22);
  });
  A.add('scale', 46, 184, (c, w, h) => {
    const q = ['#e3342b', '#f58024', '#ffc83d', '#8fd8bf', '#57b6ea', '#1d56d8']; q.forEach((k, i) => { c.fillStyle = k; c.fillRect(0, h * i / 6, w, h / 6 + 1); });
    c.fillStyle = 'rgba(255,255,255,.9)'; for (let i = 0; i < 24; i++) c.fillRect(0, i * h / 24, i % 4 ? 8 : 16, 2); c.fillStyle = 'rgba(43,22,48,.35)'; c.fillRect(w * .42, 0, w * .2, h);
  });
  A.add('door_m', 46, 92, (c, w, h) => { c.fillStyle = '#e9f4ff'; c.fillRect(0, 0, w, h); c.fillStyle = '#1d56d8'; c.beginPath(); c.arc(w / 2, 24, 7, 0, 7); c.fill(); c.fillRect(w / 2 - 8, 33, 16, 22); c.fillRect(w / 2 - 7, 54, 6, 18); c.fillRect(w / 2 + 1, 54, 6, 18); });
  A.add('door_f', 46, 92, (c, w, h) => { c.fillStyle = '#ffeaf2'; c.fillRect(0, 0, w, h); c.fillStyle = '#e3342b'; c.beginPath(); c.arc(w / 2, 24, 7, 0, 7); c.fill(); c.beginPath(); c.moveTo(w / 2, 30); c.lineTo(w / 2 + 14, 58); c.lineTo(w / 2 - 14, 58); c.fill(); c.fillRect(w / 2 - 6, 56, 5, 16); c.fillRect(w / 2 + 1, 56, 5, 16); });
  A.add('checker', 46, 46, (c, w, h) => { for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { c.fillStyle = (x + y) % 2 ? '#2b1630' : '#fff'; c.fillRect(x * w / 4, y * h / 4, w / 4 + 1, h / 4 + 1); } });
  A.add('zebra', 92, 46, (c, w, h) => { for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#e3342b' : '#fff'; c.fillRect(i * w / 6, 0, w / 6 + 1, h); } });
  A.add('poster', 60, 84, (c, w, h) => { c.fillStyle = '#ffc83d'; c.fillRect(0, 0, w, h); c.fillStyle = '#e3342b'; c.beginPath(); c.arc(w / 2, 34, 19, 0, 7); c.fill(); c.fillStyle = '#fff'; c.fillRect(8, 62, w - 16, 5); c.fillRect(14, 71, w - 28, 4); });
  A.add('poster2', 60, 84, (c, w, h) => { c.fillStyle = '#1d56d8'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(10, 56); c.lineTo(w / 2, 12); c.lineTo(w - 10, 56); c.fill(); c.fillStyle = '#ffc83d'; c.fillRect(8, 64, w - 16, 9); });

  A.canvas = cv;
  const t = A.tex = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
};

/* =====================================================================
   Böden: ruhige Grundfarbe, Muster nur Ton in Ton. Kachel = 2 Felder.
   Die Kante und den Schatten zur Wand zeichnet der Shader.
   ===================================================================== */
G.teppich = function (mu, [bg, fg], hof) {
  const N = 512, cv = document.createElement('canvas'); cv.width = cv.height = N; const c = cv.getContext('2d'), r = seeded(77), TT = Math.PI * 2; c.fillStyle = bg; c.fillRect(0, 0, N, N); c.strokeStyle = c.fillStyle = fg; c.lineCap = c.lineJoin = 'round';
  const punkt = (x, y, R) => { c.beginPath(); c.arc(x, y, R, 0, 7); c.fill(); }, kachel = (n, fn) => { const S = N / n; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { c.save(); c.translate(x * S, y * S); fn(S, x, y); c.restore(); } };
  if (hof) { // Plattenbelag im halben Versatz
    const S = N / 4; for (let y = 0; y < 4; y++) for (let x = -1; x < 4; x++) { const X = x * S * 1 + (y % 2) * S / 2; c.globalAlpha = .05 + ((x * 7 + y * 5 + 14) % 5) * .035; c.fillStyle = fg; c.fillRect(X, y * S, S, S); if (x < 0) c.fillRect(X + N, y * S, S, S); } c.globalAlpha = .75; c.lineWidth = 5; for (let y = 0; y < 4; y++) { c.beginPath(); c.moveTo(0, y * S); c.lineTo(N, y * S); c.stroke(); for (let x = 0; x < 5; x++) { const X = x * S + (y % 2) * S / 2; c.beginPath(); c.moveTo(X, y * S); c.lineTo(X, y * S + S); c.stroke(); } }
  } else if (mu === 'raute') kachel(4, S => { c.lineWidth = 5; c.beginPath(); c.moveTo(S / 2, 0); c.lineTo(S, S / 2); c.lineTo(S / 2, S); c.lineTo(0, S / 2); c.closePath(); c.stroke(); punkt(S / 2, S / 2, 9); });
  else if (mu === 'welle') { c.lineWidth = 5; for (let y = 0; y <= 8; y++) for (let x = -1; x <= 4; x++) for (const R of [60, 40, 20]) { c.beginPath(); c.arc(x * 128 + (y % 2) * 64, y * 64 + 32, R, Math.PI, TT); c.stroke(); } }
  else if (mu === 'diele') { const B = N / 8; for (let y = 0; y < 8; y++) { const o = (y * 197) % N; c.globalAlpha = .25 + (y * 3 % 5) * .12; c.fillRect(0, y * B, N, B); c.globalAlpha = .28; c.lineWidth = 2; for (let k = 0; k < 4; k++) { const Y = y * B + 10 + k * 14; c.beginPath(); for (let x = 0; x <= N; x += 32) c.lineTo(x, Y + Math.sin(x / N * TT * (1 + k % 2) + y * 2 + k) * 3); c.stroke(); } c.globalAlpha = 1; c.strokeStyle = 'rgba(30,16,20,.38)'; c.lineWidth = 3.5; c.beginPath(); c.moveTo(0, y * B); c.lineTo(N, y * B); c.moveTo(o, y * B); c.lineTo(o, y * B + B); c.stroke(); c.strokeStyle = fg; } }
  else if (mu === 'gitter') kachel(4, S => { c.lineWidth = 5; c.beginPath(); c.rect(14, 14, S - 28, S - 28); c.stroke(); c.fillRect(S / 2 - 14, S / 2 - 14, 28, 28); });
  else if (mu === 'faecher') { c.lineWidth = 4.5; for (let y = 0; y <= 5; y++) for (let x = -1; x <= 4; x++) { const X = x * 128 + (y % 2) * 64, Y = y * 128 - 0; for (const R of [62, 42]) { c.beginPath(); c.arc(X, Y, R, Math.PI * 1.0, TT); c.stroke(); } for (let k = 1; k < 6; k++) { const a = Math.PI + k * Math.PI / 6; c.beginPath(); c.moveTo(X + Math.cos(a) * 12, Y + Math.sin(a) * 12); c.lineTo(X + Math.cos(a) * 42, Y + Math.sin(a) * 42); c.stroke(); } } }
  else kachel(2, (S, x, y) => { c.globalAlpha = (x + y) % 2 ? .45 : .1; c.fillRect(0, 0, S, S); c.globalAlpha = 1; c.lineWidth = 5; c.strokeRect(0, 0, S, S); for (const a of [26, S - 26]) for (const b of [26, S - 26]) punkt(a, b, 6); });
  c.globalAlpha = 1; const im = c.getImageData(0, 0, N, N); for (let i = 0; i < im.data.length; i += 4) { const q = (r() - .5) * 7; im.data[i] += q; im.data[i + 1] += q; im.data[i + 2] += q; } c.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
};
})();
