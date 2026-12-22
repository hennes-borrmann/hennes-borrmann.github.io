/* =====================================================================
   GROSCHENGRAB · main.js  –  Start, Schleife, Speichern
   ===================================================================== */
(function () {
'use strict';
const G = globalThis.G, KEY = 'groschengrab.stand', OPT = 'groschengrab.opt', $ = id => document.getElementById(id);
G.inClaude = !!globalThis.claude || /claude/i.test(location.hostname);
const LS = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }, del(k) { try { localStorage.removeItem(k); } catch (e) { } } };
const parse = t => { try { const o = JSON.parse(t); return o && o.s && Array.isArray(o.s.items) ? o : null; } catch (e) { return null; } };
/* alte oder fremde Stände auf das aktuelle Format bringen. Was nicht mehr passt, wird erstattet, nie einfach gelöscht. */
const zahl = (v, d) => typeof v === 'number' && isFinite(v) ? v : d, obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
const stadt = (s, city) => {
  const n = G.newCity(city), C = G.CITIES[city]; s.city = city; for (const k in n) if (s[k] === undefined || (s[k] === null && k !== 'ereig')) s[k] = n[k]; for (const k of ['since', 't', 'tod', 'money', 'run', 'xp', 'lvl', 'happy', 'hype', 'goal', 'stars', 'ips', 'xps', 'nid', 'tid', 'black', 'fertig']) s[k] = zahl(s[k], n[k]);
  for (const k of ['train', 'cd', 'cnt', 'best', 'gripe', 'laune', 'seenT', 'rg']) s[k] = obj(s[k]); for (const k of ['plots', 'doors', 'items', 'staff', 'trash']) if (!Array.isArray(s[k])) s[k] = n[k];
  s.lvl = Math.max(1, Math.min(G.MAXLVL, s.lvl | 0)); s.money = Math.max(0, s.money); s.plots = [...new Set([0, ...s.plots.filter(i => G.PLOTS[i])])]; s.black = 0; s.best.vis = zahl(s.best.vis, 0); s.cnt.served = zahl(s.cnt.served, 0); s.cnt.tapfix = zahl(s.cnt.tapfix, 0);
  const P = new Map(G.slots(city).filter(p => s.plots.includes(p.plot)).map(p => [p.id, p])), ids = new Set(); let m = 0;
  s.items = s.items.filter(i => { const t = i && Object.hasOwn(G.T, i.t) && G.T[i.t]; if (!t) return false; const p = P.get(i.p), ok = p && p.s === t.s && G.hat(i.t, city); if (!ok) { s.money += t.cost * C.p * C.h; return false; } P.delete(i.p); i.l = Math.max(1, Math.min(G.MAXSTUFE, i.l | 0)); i.w = zahl(i.w, 0); i.b = zahl(i.b, 0); i.e = zahl(i.e, 0); if (t.proj) i.ph = Math.max(1, Math.min(4, i.ph | 0)); if (!(i.id > 0) || ids.has(i.id)) i.id = 0; else ids.add(i.id); m = Math.max(m, i.id); return true; });
  s.staff = s.staff.filter(q => q && Object.hasOwn(G.STAFF, q.r)); for (const q of s.staff) { m = Math.max(m, q.id | 0); if (!Object.hasOwn(G.TRAITS, q.tr)) q.tr = 'flink'; q.lv = Math.max(1, Math.min(G.STAFFMAX, q.lv | 0)); q.xp = zahl(q.xp, 0); q.room = s.plots.includes(q.room) ? q.room : -1; } s.nid = Math.max(s.nid, m + 1); for (const q of [...s.items, ...s.staff]) if (!(q.id > 0)) q.id = s.nid++; s.trash = s.trash.filter(q => Array.isArray(q) && q.every(v => isFinite(v))); return s;
};
const fix = s => {
  if (s.v !== 2) s = G.migrate(s); const n = G.newState(), c = s.city | 0; stadt(s, G.CITIES[c] ? c : 0); s.v = 2; s.name = String(s.name || n.name).slice(0, 18); s.total = Math.max(0, zahl(s.total, 0));
  const I = s.imp = Object.assign(G.newImp(), obj(s.imp)); for (const k of ['f', 'preis', 'samm', 'erf', 'cnt', 'fertig']) I[k] = obj(I[k]); for (const k of ['ideen', 'tix', 'tixAll', 'mini', 'miniT', 'offen']) I[k] = Math.max(0, zahl(I[k], 0)); I.offen = Math.max(s.city, Math.min(G.CITIES.length - 1, I.offen | 0));
  s.filialen = obj(s.filialen); for (const k in s.filialen) { if (!G.CITIES[k] || +k === s.city) delete s.filialen[k]; else stadt(obj(s.filialen[k]), +k); } return s;
};

const game = G.game = {
  me: 'host', opt: Object.assign({ sfx: true, music: true, q: null, tilt: true, name: '', rang: null }, (() => { try { return JSON.parse(LS.get(OPT)) || {}; } catch (e) { return {}; } })()), sim: null, view: null, ui: null, net: null, run: false,
  act(a, cb) { if (this.net && this.net.role === 'guest') return this.net.act(a, cb); const r = this.sim.act(a, this.me); this.dirty = 1; if (cb) cb(r); },
  nameOf(id) { const p = this.net && this.net.list.find(q => q.id === id); return p ? p.n : 'Jemand'; },
  applyOpt(k) { const o = this.opt; LS.set(OPT, JSON.stringify(o)); if (k === 'sfx' || k === 'music') G.audio.set(o.sfx, o.music); if (k === 'q' && this.view) this.view.setQuality(o.q); if (k === 'tilt' && this.view) this.view.noTilt = !o.tilt; },
  onEvent(e) { this.view.event(e); this.ui.event(e); },
  /* ---- Speichern ---- */
  pack() { return { v: 2, at: Date.now(), s: this.own || this.sim.s }; },
  save(cloud) { if (!this.sim || !this.started) return; const p = this.pack(); LS.set(KEY, JSON.stringify(p)); this.dirty = 0; this.saved = performance.now(); if (cloud || performance.now() - (this.cl || -1e9) > 45000) this.saveCloud(p); },
  async saveCloud(p) {
    if (!this.doc) return; if (this.cBusy) { this.cNext = p; return; } this.cBusy = 1; this.cl = performance.now();
    try { await this.doc.set(JSON.parse(JSON.stringify(p))); } catch (e) { if (e && (e.code === 'revoked' || e.code === 'not_granted' || e.code === 'invalid_argument')) this.doc = null; }
    this.cBusy = 0; if (this.cNext) { const q = this.cNext; this.cNext = null; this.saveCloud(q); }
  },
  async cloud() {
    const C = globalThis.claude; if (!C || !C.use) return; try { const [db, user] = await Promise.all([C.use('db'), C.use('user')]); if (!db || !user) return; const id = await user.id(); if (!id) return; const doc = db.doc('data/users/' + id + '/stand'), sn = await doc.get(); const q = sn.exists ? JSON.parse(JSON.stringify(sn.data())) : null, loc = parse(LS.get(KEY));
      if (q && q.s && (!loc || q.at > loc.at + 5000)) { if (!this.started) { LS.set(KEY, JSON.stringify(q)); this.load(q.s, q.at); this.startUI(); } else if (this.sim.s.t < 240 && q.s.total > this.sim.s.total) { this.ui.modal(G.el('h2', null, 'Neuerer Spielstand gefunden'), G.el('p', null, 'In deinem Claude-Konto liegt ein Stand mit Ruf-Level ' + q.s.lvl + '. Willst du damit weiterspielen?'), G.el('div', { cls: 'zeile' }, G.el('button', { cls: 'knopf gross', on: { click: () => { this.ui.closeModal(); this.doc = doc; } } }, 'Diesen behalten'), G.el('button', { cls: 'knopf gross rot', on: { click: () => { this.ui.closeModal(); this.load(q.s, q.at); this.doc = doc; this.save(); } } }, 'Laden'))); return; } }
      this.doc = doc; if (this.started) this.saveCloud(this.pack()); } catch (e) { } },
  load(s, at) { if (s.v !== 2) LS.set(KEY + '.alt', JSON.stringify({ at, s })); s = fix(s); this.off = at ? (Date.now() - at) / 1000 : 0; this.setSim(new G.Sim(s)); },
  setSim(S) { this.sim = S; if (this.view) { this.view.setSim(S); this.view.setGhost(null); } if (this.ui) { this.ui.bauEnde(true); this.ui.closePanel(true); this.ui.select(0); this.ui.shown = S.s.money; for (const L of this.ui.labels.values()) L.e.remove(); this.ui.labels.clear(); } },
  enterRemote(s) { if (!this.own) { this.save(1); this.own = this.sim.s; this.ownAt = Date.now(); } this.setSim(new G.Remote(s)); this.start(1); this.view.flyTo(22.5, 34, 30, 0); },
  leaveRemote() { if (!this.own) return; const s = this.own; this.own = null; this.setSim(new G.Sim(fix(s))); const o = this.sim.offline((Date.now() - (this.ownAt || Date.now())) / 1000); if (o.a > 0) { this.sim.gift(o.a); this.sim.addXp(o.x); } this.view.flyTo(22.5, 34, 26, 0); },
  async exportSave() { const t = JSON.stringify(this.pack()); try { if (typeof CompressionStream !== 'undefined') { const b = await new Response(new Blob([t]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer(); let s = ''; new Uint8Array(b).forEach(c => { s += String.fromCharCode(c); }); return 'GG1.' + btoa(s); } } catch (e) { } return 'GG0.' + btoa(unescape(encodeURIComponent(t))); },
  async importSave(c) { try { c = String(c).replace(/\s+/g, ''); let t; if (c.startsWith('GG1.')) { const b = Uint8Array.from(atob(c.slice(4)), q => q.charCodeAt(0)); t = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text(); } else if (c.startsWith('GG0.')) t = decodeURIComponent(escape(atob(c.slice(4)))); else return false; const o = parse(t); if (!o) return false; this.load(o.s, 0); this.dirty = 1; this.save(1); return true; } catch (e) { return false; } },
  reset() { if (this.net && this.net.role) this.net.leave(1); const name = this.sim.s.name; this.setSim(new G.Sim(G.newState({ name }))); this.save(1); this.view.flyTo(22.5, 36.3, 22, 0); },

  /* ---- Startbild ---- */
  startUI() {
    const s = this.sim.s, has = s.t > 5, el = G.el, st = $('start'), code = (location.hash.match(/^#([A-Za-z]{5})$/) || [])[1]; st.textContent = ''; const V = this.view; { const d = V.w < V.h ? 19 : 14.5; Object.assign(V.c, { x: 23, z: 38.3, d, tx: 23, tz: 38.3, td: d, yaw: .16, tyaw: .16 }); } V.todShow = 20.3; V.shift = 0; this.title = 1;
    const vb = G.FS.button('wert voll', 'start-voll'); if (vb) st.append(vb);
    st.append(el('p', null, has ? `${s.name}, ${G.CITIES[s.city].n}: Ruf-Level\u00a0${s.lvl}, ${G.fmt(s.money)} Groschen in der Kasse` : 'Ein Ladenlokal, ein Automat, 130 Groschen. Der Rest ist deine Sache.'), el('div', { cls: 'reihe' }, el('button', { cls: 'knopf gross rot', id: 'los', on: { click: () => this.start() } }, has ? 'Weiterspielen' : 'Laden aufmachen'), el('button', { cls: 'knopf gross gelb', id: 'los-koop', on: { click: () => { this.start(); this.ui.koopCode = code ? code.toUpperCase() : ''; this.ui.koop(); } } }, code ? 'Raum ' + code.toUpperCase() + ' beitreten' : 'Zusammen spielen')));
  },
  start(quiet) {
    G.audio.unlock(); G.audio.set(this.opt.sfx, this.opt.music); if (this.started) return; this.started = 1; this.title = 0; const st = $('start'); st.hidden = true; const V = this.view, s = this.sim.s; V.todShow = null; this.ui.shown = s.money; this.ui.show(true); if (!quiet) V.flyTo(22.5, 36.4, V.w < V.h ? 27 : 22, 0, 1.5); this.ui.preload(); if (this.doc) this.saveCloud(this.pack());
    if (!quiet && !this.ui.umzugPruefen() && this.off > 45 && s.t > 60) this.away(this.off); this.off = 0; this.save();
  },
  away(sec) { const o = this.sim.offline(sec); this.sim.s.tod = (this.sim.s.tod + sec / 330 * 24) % 24; for (const k in this.sim.s.cd) this.sim.s.cd[k] = Math.max(0, this.sim.s.cd[k] - sec); if (o.a <= 0) return; this.sim.gift(o.a); const l0 = this.sim.s.lvl; this.sim.addXp(o.x); o.l = this.sim.s.lvl > l0 ? this.sim.s.lvl : 0; if (sec > 100 && (!this.net || !this.net.role)) this.ui.welcome(o); else this.ui.toast('+' + G.fmt(o.a) + ' Groschen, während du weg warst', 'gut'); },

  /* ---- Schleife ---- */
  loop(now) {
    const dt = Math.min(.25, (now - (this.last || now)) / 1000); this.last = now; const S = this.sim, V = this.view; let k = 1;
    if (S instanceof G.Sim) { this.acc = (this.acc || 0) + dt; let n = 0; while (this.acc >= .1 && n++ < 4) { this.acc -= .1; S.tick(.1); } if (this.acc > .4) this.acc = 0; k = this.acc / .1; const ev = S.ev; if (ev.length) { S.ev = []; for (const e of ev) if (this.started) this.onEvent(e); else V.event(e); } if (this.net) this.net.tick(dt, ev); else S.dirty = {}; if (this.started && now - (this.saved || 0) > 15000) this.save(); }
    else { k = Math.min(1.15, (now / 1000 - S.snapT) / S.snapD); for (const r of S.R.values()) if (r.e >= 0) r.e += dt; if (this.net) this.net.tick(dt, []); }
    if (this.started) G.Rang.tick(); if (this.title && !V.calm) V.c.tyaw = .12 + Math.sin(now / 4200) * .16; this.ui.steer(dt); if (this.mini) { this.ui.frame(dt); return; } V.frame(dt, k); this.ui.frame(dt); this.perf(dt, now);
  },
  /* Auflösung an die Leistung anpassen */
  perf(dt, now) {
    if (this.pin || dt <= 0 || dt >= .25 || this.view.quality === 0) return; const p = this.pf || (this.pf = { n: 0, s: 0, t: now }); p.n++; p.s += dt; if (now - p.t < 2500) return; const ms = p.s / p.n * 1000, V = this.view, d = V.dyn || 1; p.n = p.s = 0; p.t = now; if (p.stop && ms < 40) return;
    if (ms > 23 && d > .56) {
      // Bringt weniger Auflösung nichts, bremst nicht die Grafik, sondern z. B. der Stromsparmodus (30 Bilder/s)
      p.vain = p.ref && ms > p.ref * .94 ? (p.vain || 0) + 1 : 0; p.ref = ms; if (p.vain >= 2) { V.dyn = 1; V.resize(); p.stop = 1; return; } V.dyn = Math.max(.55, d * .86); V.resize(); p.bad = (p.bad || 0) + 1;
    } else if (ms > 27 && this.opt.q === null) V.setQuality(V.quality - 1); else if (ms < 17.6 && d < 1 && (p.bad || 0) < 5) { V.dyn = Math.min(1, d * 1.07); V.resize(); }
  },
};

/* ---- Hochfahren, Schritt für Schritt mit sichtbarem Fortschritt ---- */
const bar = (p, t) => { const b = $('ladebalken'), l = $('ladetext'); if (b) b.style.width = p + '%'; if (l && t) l.textContent = t; return new Promise(r => setTimeout(r, 16)); };
const fail = t => { const s = $('start'); if (s) { s.textContent = ''; const p = document.createElement('p'); p.textContent = t; s.append(p); } };
async function boot(hot) {
  if (!globalThis.THREE) return fail('Die 3D-Bibliothek lädt nicht. Prüf deine Verbindung und lade die Seite neu.');
  const cv = $('welt'); try { const t = document.createElement('canvas').getContext('webgl2'); if (!t) throw 0; const x = t.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } catch (e) { return fail('Dieser Browser kann kein WebGL 2. Auf dem iPad reicht iPadOS 15 oder neuer.'); }
  await bar(45, 'Lädt Schriften'); try { await Promise.race([Promise.all([document.fonts.load('900 40px Anybody'), document.fonts.load('600 16px Archivo')]), new Promise(r => setTimeout(r, 2500))]); } catch (e) { }
  await bar(58, 'Gießt Modelle'); if (game.opt.q === null || game.opt.q === undefined) { game.opt.q = null; } const auto = Math.max(screen.width, screen.height) < 940 ? 1 : 2; try { game.view = new G.View(cv, game.opt.q === null ? auto : game.opt.q); } catch (e) { console.error(e); return fail('Die 3D-Ansicht startet nicht: ' + e.message); }
  const V = game.view; V.noTilt = !game.opt.tilt; V.calm = matchMedia('(prefers-reduced-motion:reduce)').matches; await bar(76, 'Baut die Stadt auf'); const loc = hot && hot.s ? hot : parse(LS.get(KEY)); if (loc) game.load(loc.s, loc.at); else game.setSim(new G.Sim(G.newState()));
  await bar(92, 'Schaltet das Licht an'); game.net = new G.Net(game); game.Rang = G.Rang; G.Rang.g = game; G.Rang.start(); game.ui = new G.UI(game); if (hot && hot.on) { game.off = 0; }
  addEventListener('resize', () => { clearTimeout(game.rz); game.rz = setTimeout(() => V.resize(), 60); }); if (globalThis.ResizeObserver) new ResizeObserver(() => { if (cv.clientWidth !== V.w || cv.clientHeight !== V.h) V.resize(); }).observe(cv);
  const gone = () => { if (game.gone) return; game.gone = Date.now(); game.save(1); G.audio.pause(true); }; const back = () => { const t = game.gone; game.gone = 0; if (!t) return; G.audio.pause(false); game.last = 0; if (game.pf) game.pf = null; const s = (Date.now() - t) / 1000; if (s > 20 && game.started && game.sim instanceof G.Sim) game.away(s); if (game.net && game.net.peer && game.net.peer.disconnected && !game.net.peer.destroyed) try { game.net.peer.reconnect(); } catch (e) { } };
  document.addEventListener('visibilitychange', () => document.hidden ? gone() : back()); addEventListener('pagehide', gone); addEventListener('pageshow', back);
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); game.save(1); game.lost = 1; }); cv.addEventListener('webglcontextrestored', () => location.reload());
  await bar(100); game.startUI(); if (hot && hot.on) game.start(1); game.cloud(); const step = t => { if (!game.halt) requestAnimationFrame(step); if (game.lost || document.hidden) return; if (V.quality === 0 && t - (game.last || 0) < 30) return; game.loop(t); }; game.step = step; if (!G.manual) requestAnimationFrame(step); G.ready = true;
}
const hot = globalThis.claude && globalThis.claude.hot; try { if (hot && hot.snapshot) hot.snapshot(() => ({ ...game.pack(), on: game.started ? 1 : 0 })); } catch (e) { }
if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data);
})();
