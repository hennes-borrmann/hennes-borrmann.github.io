/* =====================================================================
   GROSCHENGRAB · sim.js
   Reine Spiellogik ohne Grafik (läuft auch in Node zum Testen).
     Model  – Spielstand + alles, was sich daraus ableiten lässt
     Sim    – läuft beim Host: Gäste, Personal, Geld, Ereignisse
     Remote – läuft bei Mitspielern: bekommt Schnappschüsse vom Host
   ===================================================================== */
(function () {
'use strict';
const G = globalThis.G, GX = G.GX, GZ = G.GZ, NT = GX * GZ, INF = 65535, T = G.T;
const DOOR = G.DOOR || (G.DOOR = { x: 22, z: 40 });
const rnd = Math.random, abs = Math.abs, min = Math.min, max = Math.max, floor = Math.floor, hypot = Math.hypot, cl = (v, a = 0, b = 1) => max(a, min(b, v));
const pick = a => a[rnd() * a.length | 0];
const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]];

/* ---- Spielstand ------------------------------------------------------
   Jede Stadt hat ihren eigenen Laden. Der aktive liegt flach im Stand,
   die anderen ruhen in s.filialen. Was überall gilt, steht in s.imp.     */
G.newCity = function (city, imp) {
  const C = G.CITIES[city], s = {
    city, since: Date.now(), t: 0, tod: 10.5, money: 130 * C.p * C.h * (imp && imp.f.e6 && city ? 100 : 1), run: 0, xp: 0, lvl: 1,
    plots: [0], doors: [], items: [], nid: 1, tid: 1, staff: [], train: {}, cd: {}, happy: 0, hype: 0, goal: 0, goalOk: 0,
    cnt: { served: 0, tapfix: 0 }, best: { vis: 0 }, trash: [], stars: 3.4, ips: 0, xps: 0, gripe: {}, laune: {}, seenT: { video: 1 }, black: 0, rg: {}, ereig: null, fertig: 0,
  };
  s.items.push({ id: s.nid++, t: 'video', p: 5, l: 1, w: .2, b: 0, e: 0 }, { id: s.nid++, t: 'palme', p: 11, l: 1, w: 0, b: 0, e: 0 });
  return s;
};
G.newImp = () => ({ ideen: 0, f: {}, tix: 0, tixAll: 0, preis: {}, samm: {}, erf: {}, cnt: {}, offen: 0, fertig: {}, ziel: '', mini: 3, miniT: 0 });
G.newState = function (o = {}) { const imp = o.imp || G.newImp(); return { v: 2, name: o.name || 'Groschengrab', total: o.total || 0, imp, filialen: {}, ...G.newCity(o.city || 0, imp) }; };
G.CITYKEYS = Object.keys(G.newCity(0));

/* Drehung eines Punkts relativ zur Mitte: r Vierteldrehungen */
const rot = (x, z, r) => r === 0 ? [x, z] : r === 1 ? [z, -x] : r === 2 ? [-x, -z] : [-z, x];
G.rot = rot;
/* Wo steht ein Gerät auf seinem Platz? */
G.lage = (t, p) => { const D = T[t], q = D.turn & 1, w = (q ? D.d : D.w) * D.k, d = (q ? D.w : D.d) * D.k; return { c: [p.x + p.w / 2, p.z + p.d / 2 + (p.d - d) / 2 * D.al], w, d }; };

/* Alte Stände (Version 1, Raster) auf Bauplätze umziehen. Was keinen Platz findet, wird voll erstattet. */
G.migrate = function (o) {
  const alt = o.city | 0, city = [0, 1, 3, 5][alt % 4], imp = G.newImp(), s = G.newState({ name: o.name, imp, city }), C = G.CITIES[city], pr = C.p * C.h;
  imp.offen = city; imp.ideen = min(60, (o.lvl | 0) - 1 + floor((o.goldAll || 0) * .6)); s.total = +o.total || 0; for (let i = 0; i < city; i++) imp.fertig[i] = 0;
  s.lvl = cl(o.lvl | 0, 1, G.MAXLVL); s.t = +o.t || 0; s.tod = +o.tod || 10; s.stars = cl(+o.stars || 3.4, 1, 5); s.seenT = { video: 1 }; s.items.length = 0; s.nid = 1;
  s.plots = [...new Set([0, ...(o.plots || []).filter(i => G.PLOTS[i])])]; s.money = max(0, +o.money || 0) * pr; s.cnt.served = imp.cnt.spiele = (o.cnt && o.cnt.served) | 0; s.cnt.tapfix = (o.cnt && o.cnt.tapfix) | 0; s.run = (+o.run || 0) * pr; s.train = o.train || {};
  for (const m of o.staff || []) if (G.STAFF[m.r]) s.staff.push({ id: s.nid++, r: m.r, n: m.n, tr: pick(Object.keys(G.TRAITS)), xp: 0, lv: 1, room: -1 });
  const frei = G.slots(city).filter(p => s.plots.includes(p.plot)), wert = (t, l, k) => { let c = T[t].cost * pr * Math.pow(1.16, k); for (let i = 1; i < l; i++) c += G.upCost(t, i) * pr; return c; };
  const alle = (o.items || []).filter(i => T[i.t]).map(i => ({ t: i.t, l: cl(i.l | 0, 1, G.MAXSTUFE) })).sort((a, b) => T[b.t].cost - T[a.t].cost || b.l - a.l), cnt = {}; let zurueck = 0, weg = 0;
  for (const i of alle) { const k = cnt[i.t] = (cnt[i.t] || 0) + 1, j = G.hat(i.t, city) && !(T[i.t].max && k > T[i.t].max) ? frei.findIndex(p => p.s === T[i.t].s) : -1; if (j < 0) { zurueck += T[i.t].pay ? wert(i.t, i.l, k - 1) : T[i.t].cost * pr; weg++; continue; } const p = frei.splice(j, 1)[0]; s.items.push({ id: s.nid++, t: i.t, p: p.id, l: T[i.t].pay ? i.l : 1, w: 0, b: 0, e: 0, ...(T[i.t].proj ? { ph: 1 } : {}) }); s.seenT[i.t] = 1; }
  s.money += zurueck; s.umzug = { weg, zurueck };
  /* Durchgänge neu setzen: Grundstücke in kaufbarer Reihenfolge noch einmal anfügen */
  const M = new Model(s), L = s.plots.slice(1); s.plots = [0]; s.doors = []; let g = 0; while (L.length && g++ < 40) { const i = L.shift(); if (s.plots.some(j => touch(G.PLOTS[i].r, G.PLOTS[j].r))) M.anfuegen(i); else L.push(i); } return s;
};

/* ------------------------------------------------------------------ */
class Model {
  constructor(s) { this.s = s; this.ver = 0; this.byId = new Map(); this.D = new Map(); this.rebuild(); }
  get C() { return G.CITIES[this.s.city]; } get f() { return this.s.imp.f; }
  get th() { return this.C.th; }

  /* ---- abgeleitete Daten: Laufwege, Räume ---- */
  rebuild() {
    const s = this.s, key = s.city + ':' + s.plots.join() + ':' + s.doors.length; this.slots = G.slots(s.city); this.slot = new Map(this.slots.map(p => [p.id, p]));
    if (key !== this.wegKey) { // Wege hängen nur an Grundstücken und Plätzen, nicht an Geräten
      this.wegKey = key; const g = this.grid = { zone: new Uint8Array(NT), occ: new Uint8Array(NT), plot: new Int8Array(NT).fill(-1) };
      for (const i of s.plots) { const [x, z, w, d] = G.PLOTS[i].r, k = G.PLOTS[i].k === 'h' ? 1 : 2; for (let a = 0; a < w; a++) for (let b = 0; b < d; b++) { g.zone[(z + b) * GX + x + a] = k; g.plot[(z + b) * GX + x + a] = i; } }
      for (let x = DOOR.x - 2; x < DOOR.x + 4; x++) g.zone[DOOR.z * GX + x] = 3;
      for (const p of this.slots) if (s.plots.includes(p.plot)) for (let a = 0; a < p.w; a++) for (let b = 0; b < p.d; b++) g.occ[(p.z + b) * GX + p.x + a] = 1;
      this.fields = new Map(); this.fDoor = this.field(DOOR.x, DOOR.z - 1);
    }
    this.byId.clear(); this.auf = new Map(); for (const it of s.items) { this.byId.set(it.id, it); this.auf.set(it.p, it); }
    this.ver++; this.derive();
  }
  derive() {
    const s = this.s, D = new Map(), cnt = this.count = {}, RM = this.raum = {}; let kw = 12, need = 0, luft = 26;
    for (const i of s.plots) RM[i] = { i, ges: 0, fam: {}, themen: [], share: 0, deko: 0, amb: 0, bins: 0, stern: 0, n: 0, frei: 0 };
    for (const p of this.slots) { const R = RM[p.plot]; if (!R) continue; const it = this.auf.get(p.id), t = it && T[it.t]; if (!it) R.frei++; if (p.s !== 'd' && !(t && (t.fam === 'serv' || t.fam === 'deko'))) R.ges += G.SIZES[p.s].g; }
    const dn = {};
    for (const it of s.items) {
      cnt[it.t] = (cnt[it.t] || 0) + 1; const t = T[it.t], p = this.slot.get(it.p); if (!p) continue; const L = G.lage(it.t, p), R = RM[p.plot], offen = !t.proj || it.ph >= 4;
      const ok = p.g.map(([x, z]) => offen && this.walk(x, z) && this.fDoor[z * GX + x] < INF); D.set(it.id, { gates: p.g, ok, reach: !t.cap || ok.some(Boolean), offen, c: L.c, w: L.w, d: L.d, plot: p.plot, p, aus: G.PLOTS[p.plot].k === 'p' });
      if (!R) continue; if (t.pay && !t.need) { R.n++; R.fam[t.fam] = (R.fam[t.fam] || 0) + G.SIZES[t.s].g; if (it.sp && it.sp[1] === 'stern') R.stern++; }
      if (t.deco) { const k = p.plot + t.id, q = dn[k] = (dn[k] || 0) + 1; R.deko += t.deco * (q === 1 ? 1 : q === 2 ? .6 : .35); } if (t.bin) R.bins++;
      if (t.kw) kw += t.kw; if (t.o2) luft += t.o2; if (t.pay) need += G.SIZES[t.s].kw * (t.need ? .5 : 1);
    }
    for (const i in RM) { const R = RM[i], L = Object.entries(R.fam).sort((a, b) => b[1] - a[1]); R.amb = R.deko * (this.f.d4 ? 1.4 : 1); if (!L.length || R.n < 2) continue; let sh = L[0][1] / R.ges, fs = [L[0][0]]; if (this.f.d6 && L[1] && L[1][1] / R.ges >= .2) { sh += L[1][1] / R.ges; fs.push(L[1][0]); } R.top = L[0][0]; R.share = min(1, sh); if (sh >= .599) { R.themen = fs; R.bonus = (.2 + (R.share - .6) * .75) * (this.f.d5 ? 1.5 : 1); } }
    this.D = D; this.kw = [kw, need]; this.luft = luft; this.pf = s.city === 5 ? min(1, kw / max(1, need)) : 1; this.schmutz();
  }
  /* Sauberkeit je Raum: 1 = blitzblank */
  schmutz() { const n = this.dreckN = {}; for (const q of this.s.trash) { const i = this.plotAt(q[1], q[2]); if (i >= 0) n[i] = (n[i] || 0) + 1; } }
  dreckMax(i) { const r = G.PLOTS[i].r; return cl(Math.round(r[2] * r[3] / 9), 7, 18); }
  sauber(i) { return 1 - min(1, (this.dreckN[i] || 0) / this.dreckMax(i)); }
  sauberAlle() { let m = 1; for (const i of this.s.plots) m = min(m, this.sauber(i)); return m; }
  plotAt(x, z) { x = floor(x); z = floor(z); return x < 0 || z < 0 || x >= GX || z >= GZ ? -1 : this.grid.plot[z * GX + x]; }
  walk(x, z) { if (x < 0 || z < 0 || x >= GX || z >= GZ) return false; const i = z * GX + x; return this.grid.zone[i] > 0 && this.grid.occ[i] === 0; }
  isDoor(vert, a, b) { if (!vert && a === DOOR.z && (b === DOOR.x || b === DOOR.x + 1)) return true; for (const d of this.s.doors) if (!!d.vert === !!vert && d.a === a && b >= d.b0 && b < d.b1) return true; return false; }
  doors() { return [{ vert: 0, a: DOOR.z, b0: DOOR.x, b1: DOOR.x + 2, main: 1 }, ...this.s.doors]; }
  /* Schritt von (x,z) nach (x+dx,z+dz) erlaubt? Nur gerade Schritte. */
  pass(x, z, dx, dz) {
    const X = x + dx, Z = z + dz; if (!this.walk(X, Z)) return false;
    const a = this.grid.zone[z * GX + x], b = this.grid.zone[Z * GX + X]; if (a === b || !a) return true;
    return dx ? this.isDoor(1, max(x, X), z) : this.isDoor(0, max(z, Z), x);
  }
  /* Abstandsfeld zum Feld (tx,tz), wird je Grundriss gemerkt */
  field(tx, tz) {
    const k = tz * GX + tx; let f = this.fields.get(k); if (f) return f;
    if (this.fields.size > 420) this.fields.clear();
    f = new Uint16Array(NT).fill(INF); const q = new Int32Array(NT); let h = 0, n = 0;
    if (this.walk(tx, tz)) { f[k] = 0; q[n++] = k; }
    while (h < n) { const c = q[h++], x = c % GX, z = c / GX | 0, v = f[c] + 1; for (const [dx, dz] of DIRS) { const X = x + dx, Z = z + dz; if (X < 0 || Z < 0 || X >= GX || Z >= GZ) continue; const i = Z * GX + X; if (f[i] === INF && this.pass(x, z, dx, dz)) { f[i] = v; q[n++] = i; } } }
    this.fields.set(k, f); return f;
  }

  /* ---- Preise und Faktoren ---- */
  hoch() { return this.C.p * this.C.h; }
  disc() { return (this.f.a5 ? .88 : 1); }
  itemCost(t, ohne = 0) { const d = T[t]; return Math.ceil(d.cost * Math.pow(d.grow || 1.16, max(0, (this.count[t] || 0) - ohne)) * this.disc() * this.hoch()); }
  bauCost(it) { return Math.ceil(T[it.t].cost * G.PHASES[it.ph] * this.disc() * this.hoch()); }
  upCost(it, n = 1) { let c = 0; for (let i = 0; i < n; i++) c += G.upCost(it.t, it.l + i); return Math.ceil(c * this.disc() * this.hoch()); }
  upMax(it) { let n = 0, c = 0, m = this.s.money / this.disc() / this.hoch(); while (n < 200 && it.l + n < G.MAXSTUFE) { const q = G.upCost(it.t, it.l + n); if (c + q > m) break; c += q; n++; } return n; }
  worth(it) { const d = T[it.t]; let c = d.cost * Math.pow(d.grow || 1.16, max(0, (this.count[it.t] || 1) - 1)); if (d.pay) for (let l = this.f.c6 && !d.need && !d.proj ? 10 : 1; l < it.l; l++) c += G.upCost(it.t, l); return floor(c * this.disc() * this.hoch() * (this.f.c2 ? .9 : .6)); }
  hireCost(r) { return Math.ceil(G.STAFF[r].cost * Math.pow(G.STAFF[r].grow, this.crewN(r)) * this.hoch() * (this.f.e4 ? .5 : 1)); }
  hireMax(r) { return G.STAFF[r].max + (this.f.e3 && r !== 'chef' ? 2 : 0); }
  trainCost(r) { return Math.ceil(G.trainCost(r, this.s.train[r] || 0) * this.hoch() * (this.f.e4 ? .5 : 1)); }
  plotCost(i) { return Math.ceil(G.plotCost(this.s.city, i) * this.disc()); }
  crewN(r) { let n = 0; for (const c of this.s.staff) if (c.r === r) n++; return n; }
  has(t) { return (this.count[t] || 0) > 0; }
  preisE(k) { let a = 0; for (const p of G.PREISE) if (this.s.imp.preis[p.k] && p.e[0] === k) a += p.e[1]; return a; }
  sammE(k) { const S = this.s.imp.samm; let a = 0, n = 0; G.SAMMLUNG.forEach((r, i) => { let v = 0; r.o.forEach((_, j) => { if (S[i * 6 + j]) v++; }); n += v; if (v === 6 && r.e[0] === k) a += r.e[1]; }); return k === 'pay' ? a + n * (this.f.f6 ? .02 : .01) : a; }
  konzern() { return (this.f.e5 ? .15 : .07) * Object.keys(this.s.filialen).length; }
  ambBonus(a) { return min(.8, a * .03); }
  priceMul() { const f = this.f; return this.C.p * (1 + (f.a1 ? .15 : 0) + (f.a4 ? .35 : 0) + this.preisE('pay') + this.sammE('pay')) * (1 + this.konzern()) * (this.s.happy > 0 ? 2 : 1) * this.crowd() * Math.pow(this.pf, 1.4); }
  /* Andrang: ab dem Figurenlimit steht jede Figur für mehrere Besucher */
  crowd() { const d = this.dem; return d ? Math.pow(max(1, min(d.want, d.cap * 2.2) / G.MAXVIS), .8) : 1; }
  heads() { return Math.round(this.vis.length * this.crowd()); }
  lvMul(l) { return G.lvMul(l, this.f.a6 ? 1.6 : G.STEPMUL); }
  spec(it, k) { return !!it.sp && (it.sp[0] === k || it.sp[1] === k); }
  thema(it) { const d = this.D.get(it.id), R = d && this.raum[d.plot]; return R && R.themen.includes(T[it.t].fam) ? R.bonus : 0; }
  payOf(it, near) { const d = this.D.get(it.id), t = T[it.t], R = d && this.raum[d.plot]; return t.pay * this.lvMul(it.l) * (1 + this.thema(it)) * (1 + (R ? this.ambBonus(R.amb) : 0)) * (1 + .2 * min(3, R ? R.stern : 0)) * (this.spec(it, 'kasse') ? 1.6 : 1) * (this.spec(it, 'zaeh') ? 1.4 : 1) * this.priceMul() * (near ? 1.25 + .08 * (this.s.train.anim || 0) : 1); }
  durOf(it) { return T[it.t].dur * (this.spec(it, 'tempo') ? .75 : 1) * (this.f.c4 ? .9 : 1); }
  offCap() { const s = this.s, c = this.crewN('chef'); return ((c ? 4 + 1.5 * (s.train.chef || 0) : 1) + (this.f.e2 ? 4 : 0)) * 3600; }
  offEff() { const s = this.s, c = this.crewN('chef'); return min(1, (c ? .5 + .04 * (s.train.chef || 0) : .25) + (this.f.e2 ? .15 : 0)); }

  /* ---- Regeln der Städte ---- */
  /* wie gern jemand dieses Gerät gerade nutzt, je nach Wetter und Lage */
  ort(d) { const g = this.s.rg; if (this.s.city === 1) return d.aus ? (g.w === 'regen' ? .06 : g.w === 'sonne' ? 1.6 : 1) : g.w === 'sonne' ? .8 : 1; return 1; }
  regelMul() { const g = this.s.rg; switch (this.s.city) { case 1: return g.w === 'regen' ? 1.45 : g.w === 'sonne' ? 1.1 : .95; case 2: return [.65, 1, 1.75, 1][g.p || 0]; case 3: return 1 - .45 * (g.weg ? 0 : (g.riv || 0) / 100) + (g.weg ? .15 : 0); } return 1; }
  miete() { return this.s.city === 3 ? floor(this.s.ips * 60 * (.05 + .012 * this.s.plots.length)) : 0; }
  flyerCost() { return Math.ceil(max(300 * this.hoch(), this.s.ips * 40)); }
  kaufCost() { return Math.ceil(max(G.KL[14] * this.hoch(), this.s.ips * 60 * 20)); }
  einsatz() { return floor(min(this.s.money * .25, max(500 * this.hoch(), this.s.ips * 60 * 4))); }

  /* ---- Nachfrage: wie viele Leute kommen wollen ---- */
  demand() {
    const s = this.s; let ap = 0, cap = 0; const n = {}, fam = {};
    for (const it of s.items) { const t = T[it.t]; if (!t.pay || t.need) continue; const d = this.D.get(it.id); if (!d || !d.reach) continue; const k = n[it.t] = (n[it.t] || 0) + 1, a = t.pull * (this.spec(it, 'ruhm') ? 1.5 : 1) * (1 + .04 * G.tier(it.l)) * this.ort(d) / (1 + .3 * (k - 1)); ap += a; fam[t.fam] = (fam[t.fam] || 0) + a; cap += t.cap * min(1, this.ort(d)); }
    const h = s.tod, tm = h < 6 ? .72 : h < 11 ? .9 : h < 16 ? 1 : h < 22 ? 1.18 : .95, f = this.f;
    let want = (2.5 + .7 * s.lvl + ap * 1.25) * (1 + (f.b1 ? .15 : 0) + (f.b5 ? .3 : 0) + this.preisE('want') + this.sammE('want')) * (.45 + .16 * s.stars) * tm * (s.hype > 0 ? 1.4 : 1) * this.regelMul(), eng = 0; if (s.city === 5 && want > this.luft) { eng = want / this.luft; want = this.luft; }
    /* wer kommt */
    const mix = {}; let sum = 0; for (const k of ['kind', 'profi', 'fam', 'tour', 'sammel']) { const q = G.GAST[k]; let w = k === 'sammel' ? (this.has('theke') ? .35 + this.preisE('sammel') : 0) : (this.C.gast[k] || 0) * (1 + this.preisE(k)); const sh = ap ? q.fam.reduce((a, b) => a + (fam[b] || 0), 0) / ap : .5; w *= (.35 + 1.3 * sh) * (.6 + (s.laune[k] === undefined ? 60 : s.laune[k]) / 125) * (s.imp.ziel === k ? 2 : 1); mix[k] = w; sum += w; } for (const k in mix) mix[k] /= sum || 1;
    return { want, cap: Math.round(cap), types: Object.keys(n).length, ap, mix, eng, target: min(G.MAXVIS, want, cap * 1.25 + 1.6) };
  }

  /* ---- Bauen ---- */
  frei(t) { const s = this.s; return this.slots.filter(p => p.s === T[t].s && s.plots.includes(p.plot) && !this.auf.has(p.id)); }
  canPlace(t, p) { const d = T[t], P = this.slot.get(p); if (!d || !P) return { ok: false, why: 'Diesen Platz gibt es nicht' }; if (!this.s.plots.includes(P.plot)) return { ok: false, why: 'Das Grundstück gehört dir noch nicht' }; if (P.s !== d.s) return { ok: false, why: d.n + ' braucht einen Platz der Größe ' + G.SIZES[d.s].n }; if (!G.hat(t, this.s.city)) return { ok: false, why: 'Das gibt es nur in ' + G.CITIES[d.c].n }; return { ok: true }; }
  plotState(i) { const s = this.s, p = G.PLOTS[i]; if (s.plots.includes(i)) return 'mine'; if (!s.plots.some(j => touch(p.r, G.PLOTS[j].r))) return 'far'; return s.lvl < G.plotLvl(s.city, i) ? 'lvl' : 'open'; }
  /* Grundstück anfügen und einen Durchgang setzen, wo auf beiden Seiten Gang ist */
  anfuegen(i) {
    const s = this.s, p = G.PLOTS[i]; s.plots.push(i); this.rebuild();
    for (const j of s.plots) { if (j === i) continue; const q = G.PLOTS[j]; if (q.k === p.k || !touch(p.r, q.r)) continue;
      const A = p.r, B = q.r, vert = A[0] + A[2] === B[0] || B[0] + B[2] === A[0], a = vert ? (A[0] + A[2] === B[0] ? B[0] : A[0]) : (A[1] + A[3] === B[1] ? B[1] : A[1]), k = vert ? 1 : 0, lo = max(A[k], B[k]), hi = min(A[k] + A[k + 2], B[k] + B[k + 2]); let best = null, bs = 90;
      for (let b = lo; b + 2 <= hi; b++) { let bad = 0; for (const e of [b, b + 1]) for (const o of [a - 1, a]) if (this.grid.occ[vert ? e * GX + o : o * GX + e]) bad += 100; const sc = bad + abs(b + 1 - (lo + hi) / 2); if (sc < bs) { bs = sc; best = b; } }
      if (best !== null) s.doors.push({ vert: vert ? 1 : 0, a, b0: best, b1: best + 2 }); }
    this.rebuild();
  }

  /* ---- Ziele ---- */
  goalVal(g) {
    const s = this.s, [k, a] = g.c.split(':'), c = s.cnt, tief = n => s.items.reduce((m, i) => m + (T[i.t].pay && i.l >= n ? 1 : 0), 0);
    if (k.startsWith('umbau')) return tief(+k.slice(5) * 10);
    switch (k) {
      case 'own': return this.count[a] || 0; case 'level': return s.lvl; case 'tapfix': return max(c.tapfix, this.crewN('technik') ? 1 : 0);
      case 'maxlvl': return s.items.reduce((m, i) => max(m, T[i.t].pay ? i.l : 0), 0); case 'staff': return this.crewN(a); case 'staffAll': return s.staff.length; case 'raum': return s.staff.filter(m => m.room >= 0).length; case 'erfahren': return s.staff.reduce((m, q) => max(m, q.lv), 0);
      case 'room': return s.plots.includes(+a) ? 1 : 0; case 'visitors': return s.best.vis; case 'boost': return c[a] || 0; case 'gast': return c['g_' + a] || 0;
      case 'types': return G.GAMES.filter(t => this.count[t]).length; case 'stars': return floor(s.stars * 10 + .001) / 10; case 'park': return s.plots.some(i => G.PLOTS[i].k === 'p') ? 1 : 0;
      case 'thema': return Object.values(this.raum).filter(r => r.themen.length).length; case 'fertigthema': return Object.values(this.raum).filter(r => r.themen.length && r.share > .99).length; case 'deko': return floor(Object.values(this.raum).reduce((m, r) => max(m, r.amb), 0));
      case 'sauber': return Math.round(this.sauberAlle() * 100); case 'forsch': return Object.keys(s.imp.f).length; case 'preis': return Object.keys(s.imp.preis).length; case 'sammlung': return Object.keys(s.imp.samm).length; case 'tix': return floor(s.imp.tixAll);
      case 'spec': return s.items.filter(i => i.sp && i.sp[0]).length; case 'proj': { const i = s.items.find(q => T[q.t].proj); return i ? i.ph : 0; } case 'kantine': return s.items.filter(i => T[i.t].need && T[i.t].need.some(n => n !== 'wc')).length; case 'kw': return this.kw[0]; case 'luft': return this.luft;
    } return c[k] || 0;
  }
  goal() { const g = G.GOALS[this.s.city][this.s.goal]; if (!g) return null; const v = this.goalVal(g); return { ...g, v: min(v, g.n), done: this.s.goalOk || v >= g.n, reward: this.goalReward(g), i: g.i || 1 }; }
  goalReward(g) { return floor((g.m || 0) * this.hoch() + (g.min || 0) * 60 * this.s.ips); }
  erfolgVal(k) { const i = this.s.imp; switch (k) { case 'stufe': return this.goalVal({ c: 'maxlvl' }); case 'tix': return i.tixAll; case 'sammel': return Object.keys(i.samm).length; case 'stadt': return i.cnt.stadt || 0; case 'themen': return this.goalVal({ c: 'fertigthema' }); } return i.cnt[k] || 0; }
  miniMax() { return 3 + (this.f.f2 ? 2 : 0); }
}
const touch = (a, b) => { const ox = min(a[0] + a[2], b[0] + b[2]) - max(a[0], b[0]), oz = min(a[1] + a[3], b[1] + b[3]) - max(a[1], b[1]); return (ox === 0 && oz > 1) || (oz === 0 && ox > 1); };
G.Model = Model;

/* ====================================================================
   Host-Simulation
   ==================================================================== */
const SPAWN = [[2.0, 41.1], [50.0, 41.1]];
const STADTREGEL = ['', 'see', 'ski', 'gross', 'casino', 'mond'];
G.DEALS = [{ n: 'Eiswürfelfabrik', p: .82, x: 1.4, y: .7, txt: 'Solide. Schmilzt nur im Sommer.' }, { n: 'Boxkampf', p: .5, x: 2.5, y: 0, txt: 'Fünfzig zu fünfzig. Rot sieht fitter aus.' }, { n: 'Filmstudio', p: .17, x: 9, y: 0, txt: 'Wird Kult oder nie gedreht.' }];
class Sim extends Model {
  constructor(s) {
    super(s); this.vis = []; this.crew = []; this.R = new Map(); this.ev = []; this.vid = 1; this.slow = 0; this.spawnA = 0; this.coin = null; this.reset();
    this.syncR(); this.syncCrew(); this.dem = this.demand(); this.dirty = {};
  }
  reset() { this.next = { coin: 70 + rnd() * 60, vip: 150 + rnd() * 90, party: 260 + rnd() * 120, black: 600 + rnd() * 300, ev: 170 + rnd() * 90, erf: 1 }; this.earn = []; this.earnNow = 0; this.earnT = 0; this.xpNow = 0; }
  emit(k, o) { this.ev.push({ k, ...o }); }
  touchS(k) { this.dirty[k] = 1; }
  syncR() { for (const it of this.s.items) if (!this.R.has(it.id)) this.R.set(it.id, { seats: new Array(T[it.t].cap).fill(0), q: [], on: 0, e: -1, lt: 0, use: 0 }); for (const id of [...this.R.keys()]) if (!this.byId.has(id)) this.R.delete(id); }
  syncCrew() {
    const have = new Map(this.crew.map(c => [c.id, c])); this.crew = this.s.staff.map(m => { const c = have.get(m.id) || { id: m.id, r: m.r, x: DOOR.x + .5 + rnd(), z: 40.4, px: DOOR.x + 1, pz: 40.4, f: Math.PI, pose: 'walk', st: 'idle', t: rnd() * 2, tx: 0, tz: 0, wp: null }; c.m = m; return c; });
  }

  tick(dt) {
    const s = this.s; s.t += dt; s.tod += dt * 24 / 330; if (s.tod >= 24) s.tod -= 24;
    if (s.happy > 0) { s.happy = max(0, s.happy - dt); if (!s.happy) this.touchS('m'); } if (s.hype > 0) s.hype = max(0, s.hype - dt);
    for (const k in s.cd) if (s.cd[k] > 0) s.cd[k] = max(0, s.cd[k] - dt);
    this.slow += dt; if (this.slow >= .5) { this.slowTick(this.slow); this.slow = 0; }
    this.spawn(dt);
    for (const it of s.items) this.ride(it, dt);
    for (let i = this.vis.length - 1; i >= 0; i--) { const v = this.vis[i]; v.px = v.x; v.pz = v.z; if (this.visitor(v, dt)) { this.vis.splice(i, 1); } }
    for (const c of this.crew) { c.px = c.x; c.pz = c.z; this.worker(c, dt); }
    if (this.coin) this.coinTick(dt);
  }
  slowTick(dt) {
    const s = this.s, I = s.imp; this.dem = this.demand(); s.best.vis = max(s.best.vis, this.heads());
    this.earnT += dt; if (this.earnT >= 5) { this.earn.push(this.earnNow / this.earnT); if (this.earn.length > 14) this.earn.shift(); this.earnNow = 0; this.earnT = 0; const avg = this.earn.reduce((a, b) => a + b, 0) / this.earn.length; s.ips = this.earn.length < 6 ? s.ips * .7 + avg * .3 : avg; s.xps = (s.xps || 0) * .92 + this.xpNow / 5 * .08; this.xpNow = 0; }
    const g = G.GOALS[s.city][s.goal]; if (g && !s.goalOk && this.goalVal(g) >= g.n) { s.goalOk = 1; this.emit('goal', {}); this.touchS('m'); }
    // Einweisung: fürs Ziel "selbst reparieren" fällt gleich ein Gerät aus, statt minutenlang zu warten
    if (g && g.c === 'tapfix' && !s.goalOk && !this.crewN('technik') && !s.items.some(i => i.b)) { this.fixT = (this.fixT || 0) + dt; if (this.fixT > 5) { this.fixT = 0; const L = s.items.filter(i => T[i.t].wear && !T[i.t].need && this.D.get(i.id).reach); if (L.length) { const it = L.sort((a, b) => b.e - a.e)[0]; it.b = 1; it.w = 1; this.touchS('i'); this.emit('break', { i: it.id }); } } }
    const n = this.next; n.coin -= dt; n.vip -= dt * (s.city === 4 ? 3 : 1) * (this.f.b4 ? 2 : 1); n.party -= dt; n.black -= dt; if (!s.ereig) n.ev -= dt;
    if (n.coin <= 0 && !this.coin && s.cnt.served > 12) { n.coin = (110 + rnd() * 90) * (this.f.f3 ? .5 : 1); this.dropCoin(); }
    if (n.vip <= 0 && s.lvl >= 2) { n.vip = 200 + rnd() * 140; this.addVis('vip'); if (s.city !== 4 || !(I.cnt.vip > 10)) this.emit('note', { m: 'Ein VIP ist da. Er zahlt das Achtfache.' }); }
    if (n.party <= 0 && s.lvl >= 4) { n.party = 330 + rnd() * 200; const c = 5 + (rnd() * 4 | 0); for (let i = 0; i < c; i++) this.addVis('party', i * .55); this.emit('note', { m: 'Kindergeburtstag! ' + c + ' Kinder stürmen den Laden.' }); }
    if (n.black <= 0 && s.lvl >= 6 && !s.black) { n.black = 800 + rnd() * 500; if (this.f.c3) this.emit('note', { m: 'Stromausfall in der Stadt. Dein Notstrom läuft.' }); else { s.black = 40; this.touchS('m'); this.emit('black', { on: 1 }); } }
    if (s.black > 0) { s.black -= dt; if (s.black <= 0) { s.black = 0; this.touchS('m'); this.emit('black', { on: 0 }); } }
    if (n.ev <= 0) { n.ev = 230 + rnd() * 130; this.ereignis(); } if (s.ereig) this.ereigTick(dt); this.regel(dt);
    if (s.lvl >= 2) for (const k in s.gripe) s.gripe[k] *= Math.pow(.5, dt / 90);
    if (I.mini < this.miniMax()) { I.miniT = (I.miniT || 0) + dt; if (I.miniT >= 240) { I.miniT = 0; I.mini++; this.touchS('m'); } } else I.miniT = 0;
    if (this.f.d3) { this.saug = (this.saug || 0) + dt; if (this.saug > 7) { this.saug = 0; const weg = new Set(); s.trash = s.trash.filter(q => { const i = this.plotAt(q[1], q[2]); if (weg.has(i)) return true; weg.add(i); return false; }); if (weg.size) { this.schmutz(); this.touchS('t'); } } }
    if (this.f.c5) for (const it of s.items) if (it.b) { const r = this.R.get(it.id); r.bt = (r.bt || 0) + dt; if (r.bt > 40) { r.bt = 0; it.b = 0; it.w = .3; this.touchS('i'); this.emit('fixed', { i: it.id }); this.pull(it); } }
    if ((n.erf -= dt) <= 0) { n.erf = 2; this.erfolge(); }
  }
  erfolge() { const I = this.s.imp; for (const e of G.ERFOLGE) { const h = I.erf[e.k] || 0; if (h < e.n.length && this.erfolgVal(e.k) >= e.n[h]) { I.erf[e.k] = h + 1; I.ideen += h + 1; this.touchS('m'); this.emit('erfolg', { e: e.k, h, i: h + 1 }); } } }

  /* ---- Regeln der Städte, zweimal je Sekunde ---- */
  regel(dt) {
    const s = this.s, g = s.rg, c = s.cnt, W = { sonne: 'Sonne', wolken: 'Wolken', regen: 'Regen' };
    switch (s.city) {
      case 1: if (!g.w) Object.assign(g, { w: 'wolken', t: 60, n: 'sonne' }); g.t -= dt; if (g.t <= 0) { if (g.w === 'regen') c.regen = (c.regen || 0) + 1; g.w = g.n; g.t = { sonne: 130, wolken: 55, regen: 100 }[g.w] * (.8 + rnd() * .4); g.n = g.w === 'wolken' ? (rnd() < .5 ? 'regen' : 'sonne') : rnd() < .6 ? 'wolken' : g.w === 'regen' ? 'sonne' : 'regen'; this.touchS('m'); this.emit('wetter', { w: g.w }); if (g.w === 'regen') { for (const v of this.vis) if ((v.st === 'walk' || v.st === 'queue') && v.it) { const d = this.D.get(v.it); if (d && d.aus) { this.leaveIt(v); v.st = 'idle'; v.t = rnd(); } } } } break;
      case 2: if (g.p === undefined) Object.assign(g, { p: 0, t: 150, k: 0 }); g.t -= dt; if (g.t <= 0) { if (g.p === 2) c.saison = (c.saison || 0) + 1; g.p = (g.p + 1) % 4; g.t = [150, 40, 170, 60][g.p]; g.k = 0; this.touchS('m'); this.emit('saison', { p: g.p }); } if (g.p === 2) { g.k -= dt; if (g.k <= 0) { g.k = 50; const n = min(22, 8 + s.lvl); this.emit('bus', { n }); for (let i = 0; i < n; i++) this.addVis('', 3.4 + i * .28, [24.6, 41.35]); } } break;
      case 3: if (g.riv === undefined) Object.assign(g, { riv: 30, m: 60 }); g.m -= dt; if (g.m <= 0) { g.m = 60; const a = min(s.money, this.miete()); s.money -= a; if (a > 0) this.emit('miete', { a }); } if (!g.weg) { g.riv = cl(g.riv + dt * (.2 - (s.stars - 3.6) * .24), 0, 100); if (g.riv < 20) c.rivale = 1; } break;
      case 4: if (g.inv) { g.inv.t -= dt; if (g.inv.t <= 0) { const d = G.DEALS[g.inv.i], ok = rnd() < d.p, a = floor(g.inv.a * (ok ? d.x : d.y)); if (a) this.gift(a); if (ok) c.gewinn = (c.gewinn || 0) + 1; this.emit('deal', { i: g.inv.i, ok, a, e: g.inv.a }); g.inv = null; this.touchS('m'); } } break;
      case 5: if (this.dem.eng > 1.05) { this.luftT = (this.luftT || 0) + dt; if (this.luftT > 4) { this.luftT = 0; const v = this.vis.length && pick(this.vis); if (v && v.st !== 'come') this.gripe(v, 'luft', 5); } } break;
    }
  }

  /* ---- Ereignisse ---- */
  ereignis(k) {
    const s = this.s, L = Object.keys(G.EREIGNIS).filter(q => s.lvl >= G.EREIGNIS[q].lvl && q !== this.letztes); if (!k) { if (!L.length || s.black > 0) return; k = pick(L); } this.letztes = k;
    if (k === 'turnier') { const C = {}; for (const it of s.items) { const t = T[it.t], d = this.D.get(it.id); if (!t.pay || t.need || t.batch || !d.reach || this.ort(d) < .5) continue; C[it.t] = (C[it.t] || 0) + t.cap; } const K = Object.keys(C); if (!K.length) return; K.sort((a, b) => T[b].pay * C[b] - T[a].pay * C[a]); const t = K[rnd() * min(4, K.length) | 0], n = cl(Math.round(C[t] * 80 / (T[t].dur + 3) * .62), 5, 90); s.ereig = { k, ph: 0, t: 45, g: t, n, v: 0 }; }
    else if (k === 'kontrolle') { s.ereig = { k, ph: 1, t: 55, n: 75 }; this.addVis('amt', 1.5); }
    else { s.ereig = { k, ph: 1, t: 60, n: min(20, Math.round(1 + s.lvl * .5)) }; this.addVis('blog', 1.5); }
    this.touchS('m'); this.emit('ereig', { e: k });
  }
  /* aktueller Stand für die Anzeige: [Wert, Ziel, geschafft?] */
  ereigStand() { const e = this.s.ereig; if (!e) return null; if (e.k === 'turnier') return [e.v, e.n, e.v >= e.n]; if (e.k === 'kontrolle') { const P = this.s.plots.filter(i => this.raum[i].n), a = P.length ? P.reduce((m, i) => m + this.sauber(i), 0) / P.length * 100 : 100, b = this.s.items.filter(i => i.b).length; return [floor(a), e.n, a >= e.n && b <= 1, b]; } const P = Object.values(this.raum).filter(r => r.n), a = P.length ? P.reduce((m, r) => m + r.amb, 0) / P.length : 0; return [Math.round(a * 10) / 10, e.n, a >= e.n]; }
  ereigTick(dt) {
    const s = this.s, e = s.ereig, I = s.imp; e.t -= dt; if (e.t > 0) return; if (!e.ph) { s.ereig = null; this.touchS('m'); return; }
    const ok = this.ereigStand()[2], x = this.f.b6 ? 2 : 1; let a = 0; s.ereig = null;
    if (ok) { s.cnt.ev = (s.cnt.ev || 0) + 1; a = floor(max(200 * this.hoch(), s.ips * { turnier: 200, kontrolle: 140, blog: 90 }[e.k]) * x); this.gift(a); const tx = Math.round((20 + s.lvl * 8) * x); I.tix += tx; I.tixAll += tx; if (e.k !== 'blog') I.cnt[e.k] = (I.cnt[e.k] || 0) + 1; if (e.k === 'blog') s.hype = 150; if (e.k === 'kontrolle') s.stars = min(5, s.stars + .15); if (rnd() < (this.f.f4 ? .12 : .06)) this.fund(); }
    else if (e.k === 'kontrolle') { a = -floor(min(s.money * .1, s.ips * 80)); s.money += a; s.stars = max(1, s.stars - .25); } else if (e.k === 'blog') s.stars = max(1, s.stars - .1);
    this.touchS('m'); this.emit('ereigEnd', { e: e.k, ok, a, g: e.g });
  }
  /* ein Sammlerstück, das noch fehlt */
  fund() { const S = this.s.imp.samm, L = []; for (let i = 0; i < 24; i++) if (!S[i]) L.push(i); if (!L.length) return -1; const m = L[min(L.length - 1, floor(rnd() * rnd() * L.length * 1.2))]; S[m] = 1; this.touchS('m'); this.emit('fund', { n: m }); return m; }

  /* ---- Geld, Ruf ---- */
  gain(a) { const s = this.s; s.money += a; s.run += a; s.total += a; this.earnNow += a; }
  /* Belohnungen zählen nicht in die laufenden Einnahmen, sonst schaukeln sie sich hoch */
  gift(a) { const s = this.s; s.money += a; s.run += a; s.total += a; }
  addXp(x) { const s = this.s; if (!(x > 0)) return; this.xpNow += x; s.xp += x * (1 + this.preisE('ruf') + this.sammE('ruf')) * (.55 + s.stars * .13); while (s.lvl < G.MAXLVL && s.xp >= G.xpFor(s.lvl, s.city)) { s.xp -= G.xpFor(s.lvl, s.city); s.lvl++; s.imp.ideen++; this.touchS('m'); this.emit('level', { l: s.lvl }); } }
  gripe(v, k, d) { if (v.gr & (1 << GK.indexOf(k))) return; v.gr |= 1 << GK.indexOf(k); v.mood = max(0, v.mood - d); this.s.gripe[k] = (this.s.gripe[k] || 0) + 1; }

  /* ---- Gäste ---- */
  spawn(dt) {
    const n = this.vis.length, t = this.dem.target; if (n >= G.MAXVIS + 25) return;
    this.spawnA += dt * (t / 58 + max(0, t - n) * .11) * (n > t * 1.1 ? .15 : 1);
    if (this.spawnA >= 1) { const v = this.addVis(''); let c = 1; if (v.k === 'fam') { for (let i = 0; i < 2; i++) this.addVis('fam', .4 + i * .4, [v.x, v.z]); c = 3; } this.spawnA -= c; }
  }
  addVis(kind, delay = 0, from) {
    if (!kind) { let r = rnd(); for (const k in this.dem.mix) { kind = k; if ((r -= this.dem.mix[k]) <= 0) break; } }
    const side = rnd() < .5 ? 0 : 1, [x, z] = from || SPAWN[side], q = G.GAST[kind], f = this.f, kalt = this.s.city === 2 ? 14 : 0;
    const v = {
      id: this.vid++, k: kind, x: x + (rnd() - .5) * .7, z: z + (rnd() - .5) * .8, f: side ? -Math.PI / 2 : Math.PI / 2, pose: 'walk', ic: 0, it: 0, seat: -1, st: 'come', t: -delay, wt: 0,
      mood: 60 + rnd() * 9 + (f.d2 ? 8 : 0), pl: 3 + q.pl + (rnd() * 2.4 | 0) + (f.a2 ? 1 : 0), th: rnd() * 45 + kalt, hu: rnd() * 40 + kalt, wc: rnd() * 40, gr: 0, last: 0, seen: {}, sp: (1.6 + rnd() * .5) * (kind === 'party' || kind === 'kind' ? 1.12 : 1), ox: (rnd() - .5) * .46, oz: (rnd() - .5) * .46, wp: null, tx: 0, tz: 0, icT: 0,
    };
    v.px = v.x; v.pz = v.z; v.wp = [DOOR.x + .55 + rnd() * .9, 40.55]; this.vis.push(v); return v;
  }
  go(v, st, tx, tz) { v.st = st; v.tx = tx; v.tz = tz; v.wp = null; v.pose = 'walk'; }
  /* einen Schritt weitergehen; true = am Zielfeld */
  move(v, dt) {
    let left = v.sp * dt, guard = 0;
    while (left > 0 && guard++ < 6) {
      if (!v.wp && v.weg) { v.wp = v.weg; v.weg = null; }
      if (!v.wp) {
        const x = min(GX - 1, max(0, floor(v.x))), z = min(GZ - 1, max(0, floor(v.z))), f = this.field(v.tx, v.tz), c = f[z * GX + x];
        if (c === 0) return true;
        if (c === INF) { if (!this.walk(x, z)) { let b = null, bd = 9e9; for (let r = 1; r < 6 && !b; r++) for (let a = -r; a <= r; a++) for (let q = -r; q <= r; q++) { const X = x + a, Z = z + q; if (this.walk(X, Z) && f[Z * GX + X] < INF && a * a + q * q < bd) { bd = a * a + q * q; b = [X, Z]; } } if (b) { v.wp = [b[0] + .5, b[1] + .5]; continue; } } return null; }
        let bx = 0, bz = 0, bv = c;
        for (const [dx, dz] of DIRS) if (this.pass(x, z, dx, dz)) { const q = f[(z + dz) * GX + x + dx]; if (q < bv) { bv = q; bx = dx; bz = dz; } }
        for (const dx of [-1, 1]) for (const dz of [-1, 1]) { const X = x + dx, Z = z + dz; if (X < 0 || Z < 0 || X >= GX || Z >= GZ) continue; const q = f[Z * GX + X]; if (q < bv - .5 && this.pass(x, z, dx, 0) && this.pass(x, z, 0, dz) && this.pass(x + dx, z, 0, dz) && this.pass(x, z + dz, dx, 0)) { bv = q; bx = dx; bz = dz; } }
        if (!bx && !bz) return null;
        const last = bv === 0; v.wp = [x + bx + .5 + (last ? 0 : v.ox), z + bz + .5 + (last ? 0 : v.oz)];
      }
      const dx = v.wp[0] - v.x, dz = v.wp[1] - v.z, l = hypot(dx, dz);
      if (l <= left + 1e-4) { v.x = v.wp[0]; v.z = v.wp[1]; left -= l; v.wp = null; if (v.st === 'come' || v.st === 'bye') return true; } else { v.x += dx / l * left; v.z += dz / l * left; v.f = Math.atan2(dx, dz); left = 0; }
    }
    return false;
  }
  icon(v, i, t = 3) { v.ic = i; v.icT = t; }

  visitor(v, dt) {
    if (v.t < 0) { v.t += dt; return false; }
    if (v.icT > 0 && (v.icT -= dt) <= 0) v.ic = 0;
    switch (v.st) {
      case 'come': if (this.move(v, dt)) { this.choose(v); } break;
      case 'idle': v.t -= dt; v.pose = 'stand'; if (v.t <= 0) { v.t = 0; this.choose(v); } break;
      case 'stroll': { const a = this.move(v, dt); this.dirt(v, dt); if (a || a === null) { v.st = 'idle'; v.t = .8 + rnd() * 1.6; } break; }
      case 'walk': {
        const it = this.byId.get(v.it); if (!it) { this.leaveIt(v); this.choose(v); break; }
        if (it.b && v.seat >= 0 || this.s.black > 0 && !T[it.t].need) { const br = it.b; this.leaveIt(v); if (br) { this.gripe(v, 'kaputt', 7); this.icon(v, 3); } v.st = 'idle'; v.t = 1 + rnd(); break; }
        const a = this.move(v, dt); if (a === null) { this.leaveIt(v); v.st = 'idle'; v.t = 1; break; }
        this.dirt(v, dt); if (a) this.arrive(v, it); break;
      }
      case 'step': { // die letzten Schritte bis zum Platz, notfalls um das Gerät herum
        const it = this.byId.get(v.it); if (!it) { this.leaveIt(v); this.choose(v); break; }
        const P = v.path && v.path[0] || [v.sx, v.sz], dx = P[0] - v.x, dz = P[1] - v.z, l = hypot(dx, dz), q = v.sp * dt; if (l > q) { v.x += dx / l * q; v.z += dz / l * q; v.f = Math.atan2(dx, dz); break; }
        v.x = P[0]; v.z = P[1]; if (v.path && v.path.length) { v.path.shift(); break; } if (v.seat >= 0) this.board(v, it); else { v.st = 'queue'; v.pose = 'stand'; const [cx, cz] = this.D.get(it.id).c; v.f = Math.atan2(cx - v.x, cz - v.z); } break;
      }
      case 'queue': {
        v.wt += dt; const it = this.byId.get(v.it), lim = (it && T[it.t].batch ? 34 : 17) * (v.k === 'sammel' && this.s.imp.preis.konsole ? 1.6 : 1); if (!it) { this.leaveIt(v); this.choose(v); break; }
        if (it.b) { this.leaveIt(v); this.gripe(v, 'kaputt', 8); this.icon(v, 3); this.choose(v); break; }
        if (v.wt > lim) { this.leaveIt(v); this.gripe(v, 'warte', 12); this.icon(v, 5); v.tries = (v.tries || 0) + 1; this.choose(v); } break;
      }
      case 'ride': break;   // Runde läuft, ride() entscheidet
      case 'play': v.t -= dt; if (v.t <= 0) this.finish(v); break;
      case 'out': { const a = this.move(v, dt); this.dirt(v, dt); if (a || a === null) { v.st = 'bye'; const [x, z] = pick(SPAWN); v.wp = [x + (rnd() - .5), z + (rnd() - .5) * .8]; const s = this.s, q = min(5, max(.5, v.mood / 19.8)); if (v.k !== 'amt' && v.k !== 'blog') { s.stars += (q - s.stars) * .022; s.laune[v.k] = (s.laune[v.k] === undefined ? 60 : s.laune[v.k]) * .96 + v.mood * .04; } } break; }
      case 'bye': if (this.move(v, dt)) return true; break;
    }
    return false;
  }
  tile(v) { return [min(GX - 1, max(0, floor(v.x))), min(GZ - 1, max(0, floor(v.z)))]; }
  bummel(v, x, z, r = 9) { for (let i = 0; i < 12; i++) { const X = x + (rnd() * r - r / 2 | 0), Z = z + (rnd() * r - r / 2 | 0); if (this.walk(X, Z) && this.grid.zone[Z * GX + X] !== 3 && this.fDoor[Z * GX + X] < INF) { this.go(v, 'stroll', X, Z); return true; } } return false; }
  choose(v) {
    v.wt = 0; v.it = 0; v.seat = -1; const s = this.s, [x, z] = this.tile(v);
    if (v.k === 'amt') { if (s.ereig && s.ereig.k === 'kontrolle') { if (!this.bummel(v, x, z, 20)) { v.st = 'idle'; v.t = 1; } return; } v.pl = 0; }
    if (v.pl <= 0 || v.mood < 22 || (v.tries || 0) > 3) { if (v.mood < 30) this.icon(v, 5, 5); else if (v.mood > 82) this.icon(v, 6, 4); this.go(v, 'out', DOOR.x + (rnd() < .5 ? 0 : 1), DOOR.z); return; }
    if (s.black > 0) { v.st = 'idle'; v.t = 1.5 + rnd() * 2; return; }
    // Bedürfnisse zuerst
    for (const [k, val, lv, ic, nm] of [['wc', v.wc, 6, 9, 'wc'], ['durst', v.th, 2, 8, 'durst'], ['hunger', v.hu, 4, 7, 'hunger']]) {
      if (val < 72 || s.lvl <= lv) continue; const g = this.find(v, x, z, t => t.need && t.need.includes(k)); if (g) { this.aim(v, g); return; }
      this.icon(v, ic, 4); this.gripe(v, nm, 13); if (k === 'wc') v.wc = 0; else if (k === 'durst') v.th = 30; else v.hu = 30; v.pl--;
    }
    const g = this.find(v, x, z, t => t.pay && !t.need);
    if (g) return this.aim(v, g);
    v.tries = (v.tries || 0) + 1; if (this.dem.cap) this.gripe(v, 'voll', 9); this.icon(v, 4, 2.5);
    if (!this.bummel(v, x, z)) { v.st = 'idle'; v.t = 2; }
  }
  find(v, x, z, want) {
    let sum = 0, best = null; const o = z * GX + x, Q = G.GAST[v.k], city = this.s.city, E = this.s.ereig, tu = E && E.k === 'turnier' && E.ph ? E.g : 0;
    for (const it of this.s.items) {
      const t = T[it.t]; if (!want(t) || it.b) continue; const d = this.D.get(it.id), r = this.R.get(it.id); if (!d || !d.reach || !r) continue;
      let free = 0; if (!(t.batch && r.e >= 0)) for (let i = 0; i < r.seats.length; i++) if (!r.seats[i] && d.ok[t.seats[i][5]]) free++;
      const qm = t.batch ? t.cap : t.cap > 2 ? 3 : 1; if (!free && r.q.length >= qm) continue;
      let ds = INF; d.gates.forEach(([a, b], i) => { if (d.ok[i]) ds = min(ds, this.field(a, b)[o]); }); if (ds === INF) continue;
      let w = (t.need ? 1 : t.pull) / (1 + ds / 13) * (free ? 1 : .4); if (!t.need) { w *= this.ort(d); if (this.spec(it, 'ruhm')) w *= 1.5; if (v.k !== 'profi') { if (v.last === it.t) w *= .22; else if (v.seen[it.t]) w *= .6; } if (Q.fam.includes(t.fam)) w *= 2; if (v.k === 'tour' && t.c !== undefined) w *= 2; if (v.k === 'sammel') w *= 1 + (t.tix || 0) * .4; if ((v.k === 'profi' && it.l < 10) || (v.k === 'vip' && it.l < 20)) w *= .4; if (t.batch && r.on > 0 && free) w *= 1.5; if (tu && v.k === 'profi') w *= it.t === tu ? 30 : 1; if (w < .02) continue; }
      sum += w; if (rnd() * sum < w) best = it;
    }
    return best;
  }
  aim(v, it) {
    const t = T[it.t], r = this.R.get(it.id), d = this.D.get(it.id), [x, z] = this.tile(v); v.it = it.id; v.seat = -1; let gi = -1;
    if (!(t.batch && r.e >= 0)) { let bd = 9e9; for (let i = 0; i < r.seats.length; i++) { const g = t.seats[i][5]; if (r.seats[i] || !d.ok[g]) continue; const ds = this.field(...d.gates[g])[z * GX + x] + rnd() * .5; if (ds < bd) { bd = ds; v.seat = i; gi = g; } } if (v.seat >= 0) r.seats[v.seat] = v.id; }
    if (v.seat < 0) { r.q.push(v.id); const op = [...new Set(t.seats.map(s => s[5]))].filter(i => d.ok[i]); gi = op[r.q.length % op.length]; }
    this.go(v, 'walk', d.gates[gi][0], d.gates[gi][1]); v.g = gi;
  }
  seatPos(it, i) { const t = T[it.t], s = t.seats[i], [cx, cz] = this.D.get(it.id).c, [x, z] = rot(s[0] * t.k, s[1] * t.k, t.turn); return [cx + x, cz + z, s[2] + t.turn * Math.PI / 2]; }
  arrive(v, it) {
    const t = T[it.t], d = this.D.get(it.id), [gx, gz] = d.gates[v.g]; v.path = null;
    if (v.seat >= 0) {
      if (!this.outside(t, t.seats[v.seat])) return this.board(v, it); const [x, z] = this.seatPos(it, v.seat); v.sx = x; v.sz = z; v.st = 'step';
      if (z < d.c[1] - d.d / 2) { const X = d.c[0] + (x < d.c[0] ? -1 : 1) * (d.w / 2 + .26); v.path = [[X, d.c[1] + d.d / 2 + .2], [X, z]]; }
    } else { const i = this.R.get(it.id).q.indexOf(v.id), k = t.batch ? (i % 7) - 3 : 0; v.sx = gx + .5 + (t.batch ? k * .36 : .26); v.sz = gz + .5 + (t.batch ? .05 + (i / 7 | 0) * .4 : .3); v.st = 'step'; }
  }
  outside(t, s) { return abs(s[1]) > t.d / 2 || abs(s[0]) > t.w / 2; }
  board(v, it) {
    const t = T[it.t], r = this.R.get(it.id), s = t.seats[v.seat], p = this.seatPos(it, v.seat), I = this.s.imp, Q = G.GAST[v.k], c = this.s.cnt; v.f = p[2]; v.pose = s[3]; v.bt = this.s.t;
    let amt = this.payOf(it, this.nearAnim(it)) * (v.k === 'vip' && it.l < 20 ? 4 : Q.pay); if (this.f.f5 && rnd() < .01) { amt *= 50; this.emit('jackpot', { i: it.id, a: amt }); }
    this.gain(amt); it.e += amt; c.served++; I.cnt.spiele = (I.cnt.spiele || 0) + 1; if (!v.gz) { v.gz = 1; c['g_' + v.k] = (c['g_' + v.k] || 0) + 1; if (v.k === 'vip') I.cnt.vip = (I.cnt.vip || 0) + 1; } if (amt) this.emit('pay', { i: it.id, a: amt });
    if (t.tix && this.has('theke')) { const x = t.tix * (this.spec(it, 'regen') ? 4 : 1) * (v.k === 'sammel' ? 3 : 1) * (this.f.f1 ? 1.6 : 1) * (1 + this.sammE('tix')); I.tix += x; I.tixAll += x; } if (this.spec(it, 'regen') && rnd() < .3) v.pl++;
    const E = this.s.ereig; if (E && E.k === 'turnier' && E.ph && E.g === it.t) E.v++;
    if (!t.need) { if (v.k === 'profi' && it.l < 10 && this.s.lvl >= 4) this.gripe(v, 'wunsch', 7); if (v.k === 'vip' && it.l < 20 && this.s.lvl >= 7) this.gripe(v, 'wunsch', 7); }
    if (t.batch) { v.st = 'ride'; } else { v.st = 'play'; v.t = this.durOf(it) * (.88 + rnd() * .24); }
    this.count2(it, r);
  }
  count2(it, r) { let n = 0; for (const id of r.seats) if (id) { const v = this.vget(id); if (v && (v.st === 'play' || v.st === 'ride')) n++; } r.on = n; }
  vget(id) { let a = 0, b = this.vis.length - 1; while (a <= b) { const m = a + b >> 1, q = this.vis[m].id; if (q === id) return this.vis[m]; if (q < id) a = m + 1; else b = m - 1; } return null; }
  /* Rundenbetrieb: einsteigen lassen, losfahren, alle aussteigen */
  ride(it, dt) {
    const t = T[it.t]; if (!t.cap) return; const r = this.R.get(it.id); if (!r) return;
    if (r.on) r.use += dt * r.on / t.cap; r.age = (r.age || 0) + dt; if (r.age > 60) { r.age *= .5; r.use *= .5; }
    if (!t.batch) return; const dur = this.durOf(it); r.dur = dur;
    if (r.e >= 0) { r.e += dt; if (r.e >= dur) { r.e = -1; r.lt = 0; for (const id of r.seats.slice()) { const v = id && this.vget(id); if (v && v.st === 'ride') this.finish(v); } this.pull(it); } }
    else if (r.on > 0) { r.lt += dt; const full = r.on >= t.cap, coming = r.seats.some(id => { const v = id && this.vget(id); return v && v.st !== 'ride'; }); if (full || (r.lt > 6 && !coming) || r.lt > 13) { for (let i = 0; i < r.seats.length; i++) { const v = r.seats[i] && this.vget(r.seats[i]); if (v && v.st !== 'ride') { r.seats[i] = 0; v.seat = -1; r.q.push(v.id); } } r.e = 0; } }
  }
  /* Schlange nachrücken lassen */
  pull(it) {
    const t = T[it.t], r = this.R.get(it.id), d = this.D.get(it.id); if (!r || it.b || !t.cap || (t.batch && r.e >= 0)) return;
    for (let i = 0; i < r.seats.length && r.q.length; i++) { if (r.seats[i] || !d.ok[t.seats[i][5]]) continue; const v = this.vget(r.q.shift()); if (!v) { i--; continue; } r.seats[i] = v.id; v.seat = i; const da = v.st === 'queue' || v.st === 'step'; v.g = t.seats[i][5]; if (da && !this.outside(t, t.seats[i])) this.board(v, it); else this.go(v, 'walk', ...d.gates[v.g]); }
  }
  leaveIt(v) { const r = this.R.get(v.it); if (r) { const q = r.q.indexOf(v.id); if (q >= 0) r.q.splice(q, 1); if (v.seat >= 0 && r.seats[v.seat] === v.id) r.seats[v.seat] = 0; const it = this.byId.get(v.it); if (it) this.count2(it, r); } v.it = 0; v.seat = -1; }
  finish(v) {
    const it = this.byId.get(v.it); v.pose = 'stand'; if (!it) { this.choose(v); return; } const t = T[it.t], d = this.D.get(it.id), g = d.gates[v.g] || d.gates[0], inside = !this.outside(t, t.seats[max(0, v.seat)]), R = this.raum[d.plot];
    this.leaveIt(v); if (inside) { v.x = v.px = g[0] + .5 + v.ox * .7; v.z = v.pz = g[1] + .5 + v.oz * .7; }
    else if (v.z < d.c[1] - d.d / 2) v.weg = [d.c[0] + (v.x < d.c[0] ? -1 : 1) * (d.w / 2 + .26), v.z];
    this.addXp(t.xp * (v.k === 'vip' ? 3 : 1) * (this.spec(it, 'ruhm') ? 2 : 1));
    if (t.need) { v.mood = min(100, v.mood + 5); if (t.need.includes('wc')) v.wc = 0; else { if (t.need.includes('durst')) { v.th = 0; v.wc += 22; } if (t.need.includes('hunger')) { v.hu = 0; if (t.need.length < 2) v.th += 18; } v.pl++; if (rnd() < .3) this.dropTrash(v.x, v.z); } }
    else {
      v.pl--; const fresh = !v.seen[it.t]; { const mag = G.GAST[v.k].fam.includes(t.fam) || v.k === 'tour' && t.c !== undefined, up = (fresh ? 3.6 + t.pull * .4 : v.k === 'profi' ? 2 : .4) + (mag ? 2.2 : 0) + G.tier(it.l) * .25 + (t.mood || 0) + this.ambBonus(R ? R.amb : 0) * 7; v.mood = min(100, v.mood + up * max(0, 1.02 - v.mood / 100) - (fresh ? 0 : .8)); } if (!fresh && v.k !== 'profi' && v.seen[it.t] >= 2) this.gripe(v, 'fad', 6); v.seen[it.t] = (v.seen[it.t] || 0) + 1; v.last = it.t; v.tries = 0;
      const fa = v.k === 'fam' || this.s.city === 2 ? 1.35 : 1; v.th += (13 + rnd() * 15) * fa; v.hu += (10 + rnd() * 13) * fa; v.wc += 7 + rnd() * 10; if (v.k === 'party') { v.th += 6; }
      if (rnd() < .3 && fresh) this.icon(v, rnd() < .5 ? 1 : 2, 2);
      if (!this.spec(it, 'zaeh')) { const wear = t.wear * (this.f.c1 ? .7 : 1) * (.6 + rnd() * .8) / Math.sqrt(t.cap); it.w += wear * 1.8; }
      if (it.w >= 1 && !it.b) { it.b = 1; it.w = 1; this.emit('break', { i: it.id }); this.touchS('i'); }
    }
    this.pull(it); v.st = 'idle'; v.t = .15 + rnd() * .5;
  }
  /* ---- Müll: zählt je Raum. Mülleimer fangen ihn ab, egal woher er kommt ---- */
  dirt(v, dt) {
    if (rnd() < dt * .011 * G.GAST[v.k].dreck) this.dropTrash(v.x, v.z);
    if (rnd() < dt * .3) { const i = this.plotAt(v.x, v.z); if (i >= 0 && this.sauber(i) < (this.f.d1 ? .45 : .66)) this.gripe(v, 'dreck', 8); }
  }
  dropTrash(x, z) { const s = this.s, X = floor(x), Z = floor(z), i = this.plotAt(x, z); if (i < 0 || s.t < 45) return; const R = this.raum[i]; if (R && rnd() > Math.pow(.25, R.bins)) return; if ((this.dreckN[i] || 0) >= this.dreckMax(i) || !this.walk(X, Z)) return; s.trash.push([s.tid++, +cl(x + (rnd() - .5) * .4, X + .1, X + .9).toFixed(2), +cl(z + (rnd() - .5) * .4, Z + .1, Z + .9).toFixed(2), rnd() * 4 | 0]); this.dreckN[i] = (this.dreckN[i] || 0) + 1; this.touchS('t'); }
  aufheben(id) { const s = this.s, i = s.trash.findIndex(q => q[0] === id); if (i < 0) return null; const q = s.trash.splice(i, 1)[0]; this.schmutz(); this.touchS('t'); return q; }

  /* ---- Personal ---- */
  nearAnim(it) { const R = 3.2 + .5 * (this.s.train.anim || 0), D = this.D.get(it.id), c = D.c; for (const a of this.crew) if (a.r === 'anim' && a.st === 'show' && hypot(a.x - c[0], a.z - c[1]) < R + (D.w + D.d) / 4) return true; return false; }
  lernt(c) { const m = c.m, s = this.s; if (!m || m.lv >= G.STAFFMAX) return; m.xp = (m.xp || 0) + (m.tr === 'lern' ? 2 : 1) * (this.f.e1 ? 2 : 1); if (m.tr === 'sparsam' && rnd() < .25) { const a = max(2, s.ips * 2); this.gift(a); s.imp.tix += 3; s.imp.tixAll += 3; this.emit('pay', { x: c.x, z: c.z, a }); } if (m.tr === 'kumpel') for (const v of this.vis) if (hypot(v.x - c.x, v.z - c.z) < 2.6) v.mood = min(100, v.mood + 5); if (m.xp >= G.staffXp(m.lv)) { m.xp = 0; m.lv++; this.touchS('c'); this.emit('stafflvl', { n: m.n, r: m.r, l: m.lv, x: c.x, z: c.z }); } }
  /* gilt das für den festen Raum dieser Kraft? */
  zust(c, plot) { return !c.m || !(c.m.room >= 0) || c.m.room === plot; }
  worker(c, dt) {
    const s = this.s, tr = s.train[c.r] || 0, m = c.m || {}, fest = m.room >= 0 ? (m.tr === 'stamm' ? 2 : 1.25) : 1, fix = (1 + .07 * ((m.lv || 1) - 1)) * fest * (m.tr === 'gruend' ? 1.45 : 1); c.sp = (c.r === 'chef' ? 1.1 : 1.75) * (1 + .13 * tr) * (1 + .05 * ((m.lv || 1) - 1)) * (m.tr === 'flink' ? 1.35 : 1) * (m.room >= 0 ? 1.15 : 1); c.t -= dt; c.ox = c.ox === undefined ? (rnd() - .5) * .3 : c.ox; c.oz = c.oz === undefined ? (rnd() - .5) * .3 : c.oz;
    const [x, z] = this.tile(c), o = z * GX + x;
    if (c.st === 'go') { const a = this.move(c, dt); c.pose = c.r === 'kellner' ? 'tray' : 'walk'; if (a) { c.st = 'do'; c.t = c.dur; c.wp = null; } else if (a === null) { c.st = 'idle'; c.t = .5; c.job = 0; } if (c.r === 'kellner' && c.st === 'go') { const v = this.vget(c.job); if (!v || v.st === 'out' || v.st === 'bye') { c.st = 'idle'; c.t = .3; } else if (hypot(v.x - c.x, v.z - c.z) < 1.15) { c.st = 'do'; c.t = c.dur; } else if (rnd() < dt * 1.2) { const [a, b] = this.tile(v); if (this.walk(a, b)) { c.tx = a; c.tz = b; c.wp = null; } } } return; }
    const start = (tx, tz, dur, job) => { c.tx = tx; c.tz = tz; c.dur = dur; c.job = job; c.st = 'go'; c.wp = null; };
    const roam = () => { const P = m.room >= 0 && s.plots.includes(m.room) && G.PLOTS[m.room].r; for (let i = 0; i < 14; i++) { const X = P ? P[0] + (rnd() * P[2] | 0) : x + (rnd() * 13 - 6.5 | 0), Z = P ? P[1] + (rnd() * P[3] | 0) : z + (rnd() * 13 - 6.5 | 0); if (this.walk(X, Z) && this.grid.zone[Z * GX + X] !== 3 && this.fDoor[Z * GX + X] < INF) { start(X, Z, 1 + rnd() * 2, 0); return; } } c.st = 'idle'; c.t = 1; };
    if (c.st === 'do') {
      if (c.r === 'putz') { c.pose = c.job ? 'sweep' : 'stand'; if (c.t <= 0) { if (c.job && this.aufheben(c.job)) { this.emit('clean', { x: c.x, z: c.z }); this.lernt(c); } c.st = 'idle'; c.t = 0; c.job = 0; } }
      else if (c.r === 'technik') { const it = this.byId.get(c.job); c.pose = it ? 'repair' : 'stand'; if (it) { const q = this.D.get(it.id).c; c.f = Math.atan2(q[0] - c.x, q[1] - c.z); } if (c.t <= 0) { if (it) { const was = it.b; it.b = 0; it.w = 0; this.touchS('i'); if (was) this.emit('fixed', { i: it.id }); this.pull(it); this.lernt(c); } c.st = 'idle'; c.t = 0; c.job = 0; } }
      else if (c.r === 'anim') { c.st = 'show'; c.t = 9 + rnd() * 7; }
      else if (c.r === 'kellner') { c.pose = 'tray'; if (c.t <= 0) { const v = this.vget(c.job); if (v) { v.th = v.hu = 0; v.wc += 10; v.mood = min(100, v.mood + 7); v.pl++; const a = 30 * Math.pow(2.7, max(0, s.lvl - 6)) * this.priceMul() * (1 + .3 * tr) * fix; this.gain(a); this.emit('pay', { x: v.x, z: v.z, a }); this.icon(v, 6, 2); this.lernt(c); } c.st = 'idle'; c.t = 1.4 / (1 + .15 * tr) / fix; c.job = 0; } }
      else { c.pose = 'stand'; if (c.t <= 0) { c.st = 'idle'; c.t = 0; } }
      return;
    }
    if (c.st === 'show') { c.pose = 'dance'; c.f += dt * .9; if (c.t <= 0) { c.st = 'idle'; this.lernt(c); } return; }
    c.pose = 'stand'; if (c.t > 0) return;
    if (c.r === 'putz') { const f = this.field(x, z); let b = null, bd = INF; for (const q of s.trash) { const i = this.plotAt(q[1], q[2]); if (!this.zust(c, i) || this.crew.some(e => e !== c && e.r === 'putz' && e.job === q[0])) continue; const d = f[floor(q[2]) * GX + floor(q[1])]; if (d === INF) continue; const w = d + this.sauber(i) * 14; if (w < bd) { bd = w; b = q; } } if (b) start(floor(b[1]), floor(b[2]), 1.4 / (1 + .2 * tr) / fix, b[0]); else roam(); }
    else if (c.r === 'technik') { let b = null, bd = 9e9, bg = null; for (const it of s.items) { const t = T[it.t]; if (!t.wear || (!it.b && it.w < .62)) continue; const d = this.D.get(it.id); if (!this.zust(c, d.plot) || this.crew.some(e => e !== c && e.r === 'technik' && e.job === it.id)) continue; d.gates.forEach((g, i) => { if (!d.ok[i]) return; const l = this.field(...g)[o] + (it.b ? 0 : 60); if (l < bd) { bd = l; b = it; bg = g; } }); } if (b) start(bg[0], bg[1], (b.b ? 6 : 3.5) / (1 + .3 * tr) / fix, b.id); else roam(); }
    else if (c.r === 'anim') { let b = null, bs = -1; for (const it of s.items) { const r = this.R.get(it.id), t = T[it.t], d = this.D.get(it.id); if (!t.pay || t.need || !r || !d.reach || !this.zust(c, d.plot)) continue; const q = rnd() * (1 + r.on * 2) * Math.pow(t.pay * this.lvMul(it.l), .3); if (q > bs) { bs = q; b = it; } } if (b) { const d = this.D.get(b.id); for (let i = 0; i < 16; i++) { const [gx, gz] = pick(d.gates), X = gx + (rnd() * 5 - 2.5 | 0), Z = gz + (rnd() * 3 - 1 | 0); if (this.walk(X, Z) && this.fDoor[Z * GX + X] < INF && this.grid.zone[Z * GX + X] !== 3) { start(X, Z, .1, 0); return; } } } roam(); }
    else if (c.r === 'kellner') { let b = null, bd = 9e9; for (const v of this.vis) { if (v.st === 'come' || v.st === 'out' || v.st === 'bye' || v.st === 'ride' || max(v.th, v.hu) < 48 || !this.zust(c, this.plotAt(v.x, v.z))) continue; if (this.crew.some(e => e !== c && e.job === v.id)) continue; const l = hypot(v.x - c.x, v.z - c.z) - max(v.th, v.hu) * .05; if (l < bd) { bd = l; b = v; } } if (b) { let [a, q] = this.tile(b); if (!this.walk(a, q)) { const d = b.it && this.D.get(b.it); if (d && d.gates[0]) [a, q] = d.gates[min(d.gates.length - 1, max(0, b.g | 0))]; } if (this.walk(a, q)) { start(a, q, .9, b.id); return; } } roam(); }
    else roam();
  }

  /* ---- rollende Goldmünze ---- */
  dropCoin() { const L = []; for (let i = 0; i < NT; i++) if (this.grid.zone[i] === 1 && !this.grid.occ[i] && this.fDoor[i] < INF && this.fDoor[i] > 5) L.push(i); if (!L.length) return; const a = pick(L); this.coin = { id: this.s.tid++, x: a % GX + .5, z: (a / GX | 0) + .5, px: 0, pz: 0, f: 0, sp: 1.1, ox: 0, oz: 0, t: 22, wp: null, tx: a % GX, tz: a / GX | 0, L }; this.coin.px = this.coin.x; this.coin.pz = this.coin.z; this.emit('coin', {}); }
  coinTick(dt) { const c = this.coin; c.px = c.x; c.pz = c.z; c.t -= dt; if (c.t <= 0) { this.coin = null; return; } const a = this.move(c, dt); if (a || a === null) { const q = pick(c.L); c.tx = q % GX; c.tz = q / GX | 0; c.wp = null; } }

  /* ====================================================================
     Aktionen der Spieler. Rückgabe { ok, why }
     ==================================================================== */
  act(a, who) {
    const s = this.s, I = s.imp, no = why => ({ ok: false, why }), poor = c => no('Es fehlen ' + G.fmt(c - s.money) + ' Groschen'); let c, it;
    switch (a.k) {
      case 'buy': {
        const t = T[a.t]; if (!t) return no('?'); if (s.lvl < t.lvl) return no('Ab Ruf-Level ' + t.lvl); const p = this.canPlace(a.t, a.p); if (!p.ok) return p; const alt = this.auf.get(a.p); if (alt && !a.tausch) return no('Hier steht schon etwas'); if (alt && (alt.t === a.t || T[alt.t].proj)) return no('Das steht hier schon');
        if (t.max && (this.count[a.t] || 0) >= t.max) return no(t.max === 1 ? 'Davon reicht eine' : 'Mehr als ' + t.max + ' davon brauchst du nicht'); c = this.itemCost(a.t); const rueck = alt ? this.worth(alt) : 0; if (s.money + rueck < c) return poor(c - rueck);
        if (alt) { this.kick(alt); s.items.splice(s.items.indexOf(alt), 1); } s.money += rueck - c; it = { id: s.nid++, t: a.t, p: a.p, l: this.f.c6 && t.pay && !t.need && !t.proj ? 10 : 1, w: 0, b: 0, e: 0 }; if (t.proj) it.ph = 1; s.items.push(it); this.layout(); this.emit('build', { i: it.id, who, t: a.t }); const nu = !s.seenT[a.t]; s.seenT[a.t] = 1; if (nu && s.lvl > 1 && t.xp) this.addXp(t.xp * 6); return { ok: true, id: it.id, c };
      }
      case 'bau': { it = this.byId.get(a.id); if (!it || !T[it.t].proj || it.ph >= 4) return no('Hier ist alles fertig'); c = this.bauCost(it); if (s.money < c) return poor(c); s.money -= c; it.ph++; this.layout(); if (it.ph >= 4) { if (!s.fertig) { s.fertig = Math.round(s.t); I.cnt.stadt = (I.cnt.stadt || 0) + 1; } if (!I.fertig[s.city]) I.fertig[s.city] = s.fertig; I.offen = max(I.offen, min(G.CITIES.length - 1, s.city + 1)); this.addXp(G.xpFor(s.lvl, s.city) * .5); this.touchS('m'); this.emit('projekt', { i: it.id, city: s.city, t: s.fertig }); } else this.emit('bau', { i: it.id, ph: it.ph, who }); return { ok: true }; }
      case 'move': { it = this.byId.get(a.id); if (!it) return no('Gibt es nicht mehr'); const p = this.canPlace(it.t, a.p); if (!p.ok) return p; if (T[it.t].proj) return no('Das Großprojekt bleibt, wo es ist'); if (it.p === a.p) return no('Da steht es schon'); const b = this.auf.get(a.p); this.kick(it); if (b) { this.kick(b); b.p = it.p; } it.p = a.p; this.layout(); this.emit('moved', { i: it.id }); if (b) this.emit('moved', { i: b.id }); return { ok: true }; }
      case 'sell': { it = this.byId.get(a.id); if (!it) return no('Gibt es nicht mehr'); if (T[it.t].proj) return no('Das Großprojekt gehört zur Stadt'); c = this.worth(it); this.kick(it); const q = this.D.get(it.id).c; s.items.splice(s.items.indexOf(it), 1); s.money += c; this.layout(); this.emit('sold', { x: q[0], z: q[1], who, t: it.t, a: c }); return { ok: true, c }; }
      case 'up': { it = this.byId.get(a.id); if (!it || !T[it.t].pay) return no('Lässt sich nicht aufrüsten'); if (T[it.t].proj && it.ph < 4) return no('Erst fertig bauen'); if (it.l >= G.MAXSTUFE) return no('Höchste Stufe erreicht'); const n = cl(a.n | 0, 1, G.MAXSTUFE - it.l); c = this.upCost(it, n); if (s.money < c) return poor(c); s.money -= c; const m0 = floor(it.l / G.STEP); it.l += n; this.touchS('i'); const m1 = floor(it.l / G.STEP); if (m1 > m0) this.derive(); this.emit('up', { i: it.id, m: m1 > m0 ? 1 : 0, l: it.l }); return { ok: true }; }
      case 'spec': { it = this.byId.get(a.id); const S = G.SPEC[a.i]; if (!it || !S || !S.o[a.w] || T[it.t].need || !T[it.t].pay) return no('?'); if (it.l < S.lvl) return no('Ab Stufe ' + S.lvl); it.sp = it.sp || [0, 0]; if (it.sp[a.i] === a.w) return no('Hat es schon'); if (it.sp[a.i]) { c = this.upCost(it, 1) * 4; if (s.money < c) return poor(c); s.money -= c; } it.sp[a.i] = a.w; this.derive(); this.touchS('i'); this.emit('spec', { i: it.id, w: a.w }); return { ok: true }; }
      case 'plot': { const p = G.PLOTS[a.i], st = p && this.plotState(a.i); if (!p || st === 'mine') return no('Gehört dir schon'); if (st === 'far') return no('Grenzt noch nicht an deine Halle'); if (st === 'lvl') return no('Ab Ruf-Level ' + G.plotLvl(s.city, a.i)); c = this.plotCost(a.i); if (s.money < c) return poor(c); s.money -= c; this.anfuegen(a.i); this.layout(); this.touchS('p'); this.emit('plot', { p: a.i, who }); return { ok: true }; }
      case 'hire': { const r = G.STAFF[a.r]; if (!r) return no('?'); if (s.lvl < r.lvl) return no('Ab Ruf-Level ' + r.lvl); if (this.crewN(a.r) >= this.hireMax(a.r)) return no('Mehr Leute passen nicht in den Pausenraum'); c = this.hireCost(a.r); if (s.money < c) return poor(c); s.money -= c; const used = new Set(s.staff.map(q => q.n)), n = pick(G.NAMES.filter(q => !used.has(q))) || 'Alex', tr = pick(Object.keys(G.TRAITS)); s.staff.push({ id: s.nid++, r: a.r, n, tr, xp: 0, lv: 1, room: -1 }); this.syncCrew(); this.touchS('c'); this.emit('hire', { r: a.r, n, tr, who }); return { ok: true }; }
      case 'fire': { const i = s.staff.findIndex(m => m.id === a.id); if (i < 0) return no('Ist schon weg'); const m = s.staff.splice(i, 1)[0]; this.syncCrew(); this.touchS('c'); this.emit('note', { m: m.n + ' hat gekündigt bekommen und nimmt die Zimmerpflanze mit.' }); return { ok: true }; }
      case 'room': { const m = s.staff.find(q => q.id === a.id); if (!m) return no('?'); m.room = s.plots.includes(a.i) ? a.i : -1; const q = this.crew.find(e => e.id === m.id); if (q) { q.st = 'idle'; q.t = 0; q.job = 0; q.wp = null; } this.touchS('c'); this.emit('room', {}); return { ok: true }; }
      case 'train': { const r = G.STAFF[a.r]; if (!r || !this.crewN(a.r)) return no('Erst jemanden einstellen'); if ((s.train[a.r] || 0) >= 10) return no('Besser wird es nicht'); c = this.trainCost(a.r); if (s.money < c) return poor(c); s.money -= c; s.train[a.r] = (s.train[a.r] || 0) + 1; this.touchS('m'); this.emit('train', { r: a.r }); return { ok: true }; }
      case 'forsch': { const f = G.FORSCH[a.f], v = f && G.vorher(a.f); if (!f) return no('?'); if (I.f[a.f]) return no('Schon erforscht'); if (v && !I.f[v]) return no('Erst ' + G.FORSCH[v].n + ' erforschen'); if (I.ideen < f.c) return no('Es fehlen ' + (f.c - I.ideen) + ' Ideen'); I.ideen -= f.c; I.f[a.f] = 1; this.derive(); this.touchS('m'); this.emit('forsch', { f: a.f, who }); return { ok: true }; }
      case 'ziel': { if (!this.f.b3) return no('Erst Zielgruppe erforschen'); I.ziel = I.ziel === a.g ? '' : ['kind', 'profi', 'fam', 'tour', 'sammel'].includes(a.g) ? a.g : ''; this.touchS('m'); return { ok: true }; }
      case 'preis': { const p = G.PREISE.find(q => q.k === a.p); if (!p || I.preis[a.p]) return no('Liegt schon im Regal'); if (!this.has('theke')) return no('Dafür brauchst du eine Preistheke'); if (I.tix < p.c) return no('Es fehlen ' + G.fmt(Math.ceil(p.c - I.tix)) + ' Tickets'); I.tix -= p.c; I.preis[a.p] = 1; this.touchS('m'); this.emit('preis', { p: a.p, who }); return { ok: true }; }
      case 'boost': { const b = G.BOOSTS[a.b]; if (!b) return no('?'); if (s.lvl < b.lvl) return no('Ab Ruf-Level ' + b.lvl); if (s.cd[a.b] > 0) return no('Wieder bereit in ' + G.fmtTime(s.cd[a.b])); s.cd[a.b] = b.cd * (a.b === 'bus' && this.f.b2 ? .5 : 1); s.cnt[a.b] = (s.cnt[a.b] || 0) + 1; if (a.b === 'happy') s.happy = this.f.a3 ? 100 : b.dur; if (a.b === 'bus') { const n = min(26, 8 + s.lvl); this.emit('bus', { n }); for (let i = 0; i < n; i++) this.addVis('', 3.4 + i * .28, [24.6, 41.35]); } if (a.b === 'putz') { s.trash.length = 0; this.schmutz(); for (const q of s.items) { if (q.b) { q.b = 0; this.emit('fixed', { i: q.id }); } q.w = 0; this.pull(q); } this.touchS('t'); this.touchS('i'); } this.touchS('m'); this.emit('boost', { b: a.b, who }); return { ok: true }; }
      case 'fix': { it = this.byId.get(a.id); if (!it || !it.b) return no(''); it.b = max(0, it.b - .25); if (it.b <= .001) { it.b = 0; it.w = 0; s.cnt.tapfix++; I.cnt.fix = (I.cnt.fix || 0) + 1; this.emit('fixed', { i: it.id, who }); this.pull(it); } else this.emit('tap', { i: it.id }); this.touchS('i'); return { ok: true }; }
      case 'trash': { const q = this.aufheben(a.id); if (!q) return no(''); c = max(2 * this.hoch(), s.ips * 1.5); this.gift(c); I.cnt.muell = (I.cnt.muell || 0) + 1; this.emit('clean', { x: q[1], z: q[2], a: c }); return { ok: true }; }
      case 'coin': { if (!this.coin) return no(''); c = max(60 * this.hoch(), s.ips * 40) * (this.f.f3 ? 2 : 1); this.gift(c); I.cnt.muenze = (I.cnt.muenze || 0) + 1; this.emit('coinget', { x: this.coin.x, z: this.coin.z, a: c, who }); this.coin = null; if (rnd() < (this.f.f4 ? .03 : .015)) this.fund(); this.touchS('m'); return { ok: true }; }
      case 'fuse': { if (!s.black) return no(''); s.black = 0; c = max(100 * this.hoch(), s.ips * 25); this.gift(c); this.touchS('m'); this.emit('black', { on: 0, who, a: c }); return { ok: true }; }
      case 'ereig': { const e = s.ereig; if (!e || e.ph) return no(''); if (!a.ja) { s.ereig = null; this.touchS('m'); return { ok: true }; } e.ph = 1; e.t = 80; const n = min(26, 8 + Math.round(e.n * .3)); for (let i = 0; i < n; i++) this.addVis('profi', i * .4); this.touchS('m'); this.emit('ereigGo', { g: e.g }); return { ok: true }; }
      case 'flyer': { if (s.city !== 3 || s.rg.weg) return no(''); if (s.cd.flyer > 0) return no('Der Drucker braucht noch ' + G.fmtTime(s.cd.flyer)); c = this.flyerCost(); if (s.money < c) return poor(c); s.money -= c; s.cd.flyer = 70; s.rg.riv = max(0, s.rg.riv - 22); s.cnt.flyer = (s.cnt.flyer || 0) + 1; this.touchS('m'); return { ok: true }; }
      case 'kauf': { if (s.city !== 3 || s.rg.weg) return no(''); if (s.lvl < 15) return no('Ab Ruf-Level 15'); c = this.kaufCost(); if (s.money < c) return poor(c); s.money -= c; s.rg.weg = 1; s.rg.riv = 0; s.cnt.kauf = 1; s.cnt.rivale = 1; this.touchS('m'); this.emit('note', { m: 'Die Blitz-Halle gehört dir. Du machst einen Parkplatz daraus.' }); return { ok: true }; }
      case 'invest': { const d = G.DEALS[a.i]; if (s.city !== 4 || !d) return no(''); if (s.rg.inv) return no('Eine Beteiligung läuft schon'); c = this.einsatz(); if (c < 1) return no('Dafür ist die Kasse zu leer'); s.money -= c; s.rg.inv = { i: a.i, a: c, t: 75 }; s.cnt.invest = (s.cnt.invest || 0) + 1; this.touchS('m'); return { ok: true }; }
      case 'spielen': { if (!this.has(a.g)) return no('Dafür brauchst du das Gerät'); if (I.mini < 1) return no('Neuer Versuch in ' + G.fmtTime(240 - (I.miniT || 0))); I.mini--; s.cnt.mini = (s.cnt.mini || 0) + 1; this.miniOk = (this.miniOk || 0) + 1; this.touchS('m'); return { ok: true }; }
      case 'mini': { if (!this.miniOk) return no(''); this.miniOk--; const p = cl(+a.n || 0, 0, 5e5); let x = 0, f = -1; if (a.g === 'greifer') { if (!p) return { ok: true, a: 0, x: 0, f }; I.cnt.greifer = (I.cnt.greifer || 0) + 1; c = max(150 * this.hoch(), s.ips * 60); x = 30 + s.lvl * 6; } else { I.cnt.flipper = max(I.cnt.flipper || 0, p); c = max(p / 40 * this.hoch(), s.ips * min(90, p / 250)); x = Math.round(min(400, p / 60)); } this.gift(c); I.tix += x; I.tixAll += x; if (rnd() < (a.g === 'greifer' ? .07 : min(.08, p / 2e5)) * (this.f.f4 ? 2 : 1)) f = this.fund(); this.touchS('m'); return { ok: true, a: c, x, f }; }
      case 'goal': { const g = this.goal(); if (!g || !g.done) return no('Noch nicht geschafft'); this.gift(g.reward); I.ideen += g.i; this.addXp(G.xpFor(s.lvl, s.city) * (s.lvl < 8 ? .1 : .025)); s.goal++; s.goalOk = 0; this.touchS('m'); this.emit('goalget', { a: g.reward, i: g.i, t: g.t, who }); return { ok: true }; }
      case 'name': { s.name = String(a.n || '').replace(/[<>&]/g, '').trim().slice(0, 18) || 'Groschengrab'; this.touchS('m'); this.emit('name', {}); return { ok: true }; }
      case 'reise': { const n = a.city | 0; if (!G.CITIES[n] || n === s.city) return no('Da bist du schon'); if (n > I.offen) return no('Vollende erst das Großprojekt ' + G.CITIES[n - 1].wo); const alt = {}; for (const k of G.CITYKEYS) alt[k] = s[k]; alt.ab = Date.now(); alt.trash = []; alt.ereig = null; const da = s.filialen[n]; s.filialen[alt.city] = alt; delete s.filialen[n]; const neu = da || G.newCity(n, I), sec = da ? (Date.now() - (da.ab || Date.now())) / 1000 : 0; for (const k of G.CITYKEYS) s[k] = neu[k]; for (const k of G.CITYKEYS) if (s[k] === undefined) s[k] = G.newCity(n)[k]; this.vis = []; this.crew = []; this.R.clear(); this.coin = null; this.wegKey = ''; this.rebuild(); this.reset(); this.syncR(); this.syncCrew(); this.dem = this.demand(); this.touchS('all'); let o = null; if (sec > 5) { o = this.offline(sec); if (o.a > 0) { this.gift(o.a); this.addXp(o.x); } } this.emit('reise', { city: n, neu: !da, o }); return { ok: true }; }
    }
    return no('?');
  }
  /* nach jeder Änderung an den Geräten */
  layout() { this.rebuild(); this.syncR(); this.touchS('i'); for (const it of this.s.items) this.pull(it); this.dem = this.demand(); }
  kick(it) { const r = this.R.get(it.id); if (!r) return; const D = this.D.get(it.id); for (const v of this.vis) if (v.it === it.id) { const p = v.st === 'play' || v.st === 'ride'; this.leaveIt(v); if (p) { const g = D.gates[v.g] || D.gates[0]; if (g) { v.x = v.px = g[0] + .5; v.z = v.pz = g[1] + .5; } } v.st = 'idle'; v.t = .4 + rnd(); v.pose = 'stand'; } r.seats.fill(0); r.q.length = 0; r.e = -1; r.on = 0; r.lt = 0; }

  /* ---- Offline-Einnahmen ---- */
  offline(sec) { const c = min(sec, this.offCap()), e = this.offEff(), a = floor(this.s.ips * c * e); return { sec, c, a, x: (this.s.xps || 0) * c * e * .5, eff: e, capped: sec > c }; }

  /* ---- Schnappschuss für Mitspieler: 15 Byte je Figur ---- */
  snap() {
    const V = this.vis.filter(v => v.t >= 0 || v.st !== 'come'), n = V.length, m = this.crew.length, buf = new ArrayBuffer(8 + n * 15 + m * 10), d = new DataView(buf); d.setUint16(0, n); d.setUint16(2, m); d.setFloat32(4, this.s.t % 100000); let o = 8;
    for (const v of V) { d.setUint32(o, v.id); d.setUint16(o + 4, v.x * 1000 & 65535); d.setUint16(o + 6, v.z * 1000 & 65535); d.setUint8(o + 8, POSES.indexOf(v.pose) + 1); d.setUint8(o + 9, ((v.f / 6.28319 % 1 + 1) % 1) * 256 & 255); d.setUint16(o + 10, v.st === 'play' || v.st === 'ride' ? v.it : 0); d.setUint8(o + 12, max(0, v.seat)); d.setUint8(o + 13, v.ic); d.setUint8(o + 14, G.GK.indexOf(v.k)); o += 15; }
    for (const c of this.crew) { d.setUint16(o, c.id); d.setUint16(o + 2, c.x * 1000 & 65535); d.setUint16(o + 4, c.z * 1000 & 65535); d.setUint8(o + 6, POSES.indexOf(c.pose) + 1); d.setUint8(o + 7, ((c.f / 6.28319 % 1 + 1) % 1) * 256 & 255); d.setUint8(o + 8, c.st === 'show' ? 1 : 0); o += 10; }
    return buf;
  }
  /* kleine Werte, die sich ständig ändern */
  meta() {
    const s = this.s, I = s.imp, on = {}; for (const [id, r] of this.R) if (r.on || r.e >= 0 || r.q.length) on[id] = r.e >= 0 ? [r.on, r.q.length, +r.e.toFixed(2)] : [r.on, r.q.length]; const D = this.dem;
    return { t: +s.t.toFixed(2), d: +s.tod.toFixed(3), m: s.money, r: s.run, x: s.xp, l: s.lvl, i: s.ips, st: +s.stars.toFixed(3), h: +s.happy.toFixed(1), hy: +s.hype.toFixed(1), cd: s.cd, bk: +s.black.toFixed(1), c: s.cnt, bv: s.best.vis, on, dm: { ...D, want: +D.want.toFixed(1), target: +D.target.toFixed(1) }, co: this.coin ? [this.coin.id, +this.coin.x.toFixed(2), +this.coin.z.toFixed(2)] : 0, gr: s.gripe, la: s.laune, rg: s.rg, er: s.ereig, im: [I.ideen, I.tix, I.tixAll, I.mini, I.miniT], w: s.items.reduce((a, i) => { if (i.w > .01) a[i.id] = +i.w.toFixed(2); return a; }, {}) };
  }
}
const GK = Object.keys(G.GRIPES);
const POSES = G.POSES = ['stand', 'walk', 'play', 'sit', 'dance', 'cheer', 'hammer', 'throw', 'cue', 'vr', 'bowl', 'putt', 'laser', 'swing', 'scream', 'hide', 'sweep', 'repair', 'tray', 'mad'];
G.Sim = Sim;

/* ====================================================================
   Mitspieler-Seite
   ==================================================================== */
class Remote extends Model {
  constructor(s) { super(s); this.vis = []; this.crew = []; this.R = new Map(); this.ev = []; this.dem = { want: 0, cap: 0, types: 0, target: 0, mix: {}, ap: 0, eng: 0 }; this.coin = null; this.snapT = 0; this.snapD = .16; this.vm = new Map(); this.cm = new Map(); this.syncR(); }
  syncR() { for (const it of this.s.items) if (!this.R.has(it.id)) this.R.set(it.id, { on: 0, q: { length: 0 }, e: -1, use: 0, age: 0, seats: [] }); for (const id of [...this.R.keys()]) if (!this.byId.has(id)) this.R.delete(id); }
  vget(id) { return this.vm.get(id) || null; }
  onState(s) { this.s = s; this.wegKey = ''; this.rebuild(); this.syncR(); }
  ereigStand() { return Sim.prototype.ereigStand.call(this); }
  onMeta(q) {
    const s = this.s, I = s.imp; s.t = q.t; s.tod = q.d; s.money = q.m; s.run = q.r; s.xp = q.x; s.lvl = q.l; s.ips = q.i; s.stars = q.st; s.happy = q.h; s.hype = q.hy; s.cd = q.cd; s.black = q.bk; s.cnt = q.c; s.best.vis = q.bv; s.gripe = q.gr; s.laune = q.la; s.rg = q.rg; s.ereig = q.er; [I.ideen, I.tix, I.tixAll, I.mini, I.miniT] = q.im; this.dem = q.dm;
    for (const [id, r] of this.R) { const o = q.on[id]; r.on = o ? o[0] : 0; r.q.length = o ? o[1] : 0; r.e = o && o.length > 2 ? o[2] : -1; } for (const it of s.items) it.w = q.w[it.id] || 0;
    if (q.co) { if (!this.coin || this.coin.id !== q.co[0]) this.coin = { id: q.co[0], x: q.co[1], z: q.co[2], px: q.co[1], pz: q.co[2] }; else { this.coin.px = this.coin.x; this.coin.pz = this.coin.z; this.coin.x = q.co[1]; this.coin.z = q.co[2]; } } else this.coin = null;
  }
  onSnap(buf, now) {
    const d = new DataView(buf), n = d.getUint16(0), m = d.getUint16(2); let o = 8; const ks = new Set(), kc = new Set(); if (this.snapT) this.snapD = this.snapD * .8 + min(.5, now - this.snapT) * .2; this.snapT = now; const V = [];
    for (let i = 0; i < n; i++, o += 15) { const id = d.getUint32(o), x = d.getUint16(o + 4) / 1000, z = d.getUint16(o + 6) / 1000, f = d.getUint8(o + 9) / 256 * 6.28319; let v = this.vm.get(id); if (!v) { v = { id, k: G.GK[d.getUint8(o + 14)] || 'kind', x, z, ox: 0, oz: 0 }; this.vm.set(id, v); } v.px = v.x; v.pz = v.z; v.x = x; v.z = z; if (hypot(v.x - v.px, v.z - v.pz) > 1.6) { v.px = x; v.pz = z; } v.f = f; v.pose = POSES[d.getUint8(o + 8) - 1] || 'stand'; const it = d.getUint16(o + 10); v.st = it ? 'play' : 'walk'; if (it !== v.it) v.bt = this.s.t; v.it = it; v.seat = it ? d.getUint8(o + 12) : -1; v.ic = d.getUint8(o + 13); ks.add(id); V.push(v); }
    for (const id of [...this.vm.keys()]) if (!ks.has(id)) this.vm.delete(id); this.vis = V; const Cw = [];
    for (let i = 0; i < m; i++, o += 10) { const id = d.getUint16(o), x = d.getUint16(o + 2) / 1000, z = d.getUint16(o + 4) / 1000; let c = this.cm.get(id); if (!c) { const q = this.s.staff.find(e => e.id === id); if (!q) continue; c = { id, r: q.r, x, z }; this.cm.set(id, c); } c.px = c.x; c.pz = c.z; c.x = x; c.z = z; c.pose = POSES[d.getUint8(o + 6) - 1] || 'stand'; c.f = d.getUint8(o + 7) / 256 * 6.28319; c.st = d.getUint8(o + 8) ? 'show' : ''; kc.add(id); Cw.push(c); }
    for (const id of [...this.cm.keys()]) if (!kc.has(id)) this.cm.delete(id); this.crew = Cw;
  }
}
G.Remote = Remote;
})();
