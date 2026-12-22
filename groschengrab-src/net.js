/* =====================================================================
   GROSCHENGRAB · net.js
   Koop über Raumcode (PeerJS/WebRTC). Der Host rechnet, Mitspieler
   schicken Aktionen und bekommen Schnappschüsse. Sternförmig, max. 6.
   ===================================================================== */
(function () {
'use strict';
const G = globalThis.G, ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ', PRE = 'groschengrab-2-', MAX = 6;
const FARB = ['#e3342b', '#1d56d8', '#0f7f86', '#c45a08', '#6a35a3', '#b52f73'];
const LIB = ['https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js', 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js'];
const clean = n => String(n || '').replace(/\s+/g, ' ').trim().slice(0, 14);
/* Aktionen von Gästen: nur bekannte Felder, nur einfache Werte, keine Namen von eingebauten Objektfeldern */
const wort = v => { v = String(v).slice(0, 12); return /^[a-z0-9]+$/i.test(v) && !(v in {}) ? v : ''; };
const sauber = q => { const a = { k: wort(q.k) }; for (const k in q) { if (['id', 'i', 'n', 'p', 'ja', 'tausch', 'city'].includes(k) && !(a.k === 'name' && k === 'n') && !(a.k === 'preis' && k === 'p')) a[k] = Math.floor(Number(q[k])) || 0; else if (['t', 'w', 'f', 'g', 'b', 'r', 'p'].includes(k)) a[k] = wort(q[k]); else if (k === 'n') a.n = String(q.n).slice(0, 40); } return a; };
const PARTS = { i: ['items', 'nid'], t: ['trash'], c: ['staff'] };

class Net {
  constructor(game) { this.g = game; this.role = null; this.code = ''; this.conns = new Map(); this.list = []; this.wait = new Map(); this.seq = 1; this.status = ''; this.tA = this.tB = this.tC = 0; this.evq = []; this.cur = new Map(); this.can = !G.inClaude && 'RTCPeerConnection' in globalThis; }
  async lib() { if (globalThis.Peer) return true; for (const u of LIB) { const ok = await new Promise(r => { const s = document.createElement('script'); s.src = u; s.onload = () => r(true); s.onerror = () => r(false); document.head.append(s); }); if (ok && globalThis.Peer) return true; } return false; }
  opts() { return Object.assign({ debug: 0 }, G.peerOpts || {}); }
  name() { return clean(this.g.opt.name) || (this.role === 'guest' ? 'Gast' : 'Chef'); }
  link() { return location.href.split('#')[0].split('?')[0] + '#' + this.code; }
  people() { return this.list.map(p => ({ ...p, me: p.id === this.g.me, ...(this.cur.get(p.id) || {}) })); }
  hostName() { const h = this.list.find(p => p.host); return h ? h.n : 'einem Freund'; }

  /* ---- Host ---- */
  async host() {
    if (!await this.lib()) return { ok: false, why: 'Die Verbindungs-Bibliothek lädt nicht. Prüf dein Internet.' };
    for (let k = 0; k < 4; k++) {
      const code = Array.from({ length: 5 }, () => ABC[Math.random() * ABC.length | 0]).join(''); const r = await new Promise(res => { const p = new Peer(PRE + code, this.opts()); const to = setTimeout(() => { p.destroy(); res('Zeit'); }, 12000); p.on('open', () => { clearTimeout(to); res(p); }); p.on('error', e => { clearTimeout(to); if (!p.open) { p.destroy(); res(e.type || 'Fehler'); } }); });
      if (typeof r !== 'string') { this.peer = r; this.role = 'host'; this.code = code; this.g.me = 'host'; this.list = [{ id: 'host', n: this.name(), c: FARB[0], host: 1 }]; this.cur.clear(); r.on('connection', c => this.accept(c)); r.on('disconnected', () => { setTimeout(() => { if (this.peer === r && !r.destroyed) try { r.reconnect(); } catch (e) { } }, 1500); }); return { ok: true, code }; }
      if (r !== 'unavailable-id') return { ok: false, why: r === 'network' || r === 'server-error' || r === 'Zeit' ? 'Der Vermittlungsserver antwortet nicht. Versuch es gleich noch mal.' : 'Der Raum ließ sich nicht öffnen (' + r + ').' };
    } return { ok: false, why: 'Kein freier Raumcode gefunden. Versuch es noch mal.' };
  }
  accept(c) {
    c.on('open', () => { if (this.list.length >= MAX) { c.send(JSON.stringify({ t: 'voll' })); setTimeout(() => c.close(), 400); return; } });
    c.on('data', d => { if (typeof d !== 'string') return; let q; try { q = JSON.parse(d); } catch (e) { return; } this.fromGuest(c, q); }); const bye = () => { const e = this.conns.get(c.peer); if (!e || e.c !== c) return; this.conns.delete(c.peer); this.list = this.list.filter(p => p.id !== c.peer); this.cur.delete(c.peer); this.g.ui.toast(e.n + ' ist gegangen'); this.sendPeople(); }; c.on('close', bye); c.on('error', bye); c.on('iceStateChanged', s => { if (s === 'failed' || s === 'closed') bye(); });
  }
  fromGuest(c, q) {
    const e = this.conns.get(c.peer);
    if (q.t === 'hi') { if (e || this.list.length >= MAX) return; const used = new Set(this.list.map(p => p.c)), n = clean(q.n) || 'Gast ' + this.list.length, col = FARB.find(f => !used.has(f)) || FARB[1]; this.conns.set(c.peer, { c, n }); this.list.push({ id: c.peer, n, c: col }); c.send(JSON.stringify({ t: 'init', s: this.g.sim.s, me: c.peer, l: this.list })); this.sendPeople(); this.g.ui.toast(n + ' ist dabei', 'gut'); G.audio.play('goal'); return; }
    if (!e) return;
    if (q.t === 'act' && q.a && typeof q.a === 'object') { const a = sauber(q.a); let r = { ok: false, why: 'Das ging schief' }; if (a.k === 'reise') r = { ok: false, why: 'In eine andere Stadt zieht nur der Gastgeber' }; else if (a.k) { try { r = this.g.sim.act(a, c.peer); } catch (x) { } } c.send(JSON.stringify({ t: 'ack', n: q.n, r: { ok: !!r.ok, why: r.why, id: r.id, a: r.a, x: r.x, f: r.f } })); this.flush(); }
    else if (q.t === 'cur') { this.cur.set(c.peer, { x: +q.x || 0, z: +q.z || 0 }); }
  }
  all(m) { const s = typeof m === 'string' || m instanceof ArrayBuffer ? m : JSON.stringify(m); for (const { c } of this.conns.values()) if (c.open) { const dc = c.dataChannel; if (m instanceof ArrayBuffer && dc && dc.bufferedAmount > 90000) continue; try { c.send(s); } catch (e) { } } }
  sendPeople() { this.all({ t: 'ppl', l: this.list }); if (this.g.ui.drawKoop) this.g.ui.drawKoop(); }
  /* geänderte Teile des Spielstands verschicken */
  flush() {
    const S = this.g.sim, d = S.dirty, k = Object.keys(d); if (!k.length) return; S.dirty = {}; if (!this.conns.size) return; if (d.p || d.all) { this.all({ t: 'st', full: 1, o: S.s }); return; } const o = {}; for (const q of k) if (PARTS[q]) for (const f of PARTS[q]) o[f] = S.s[f]; if (d.m) for (const f in S.s) if (!['items', 'trash', 'staff', 'nid', 'filialen'].includes(f)) o[f] = S.s[f]; this.all({ t: 'st', o });
  }
  tick(dt, events) {
    if (this.role === 'host') {
      if (events.length) this.evq.push(...events); if (!this.conns.size) { this.evq.length = 0; this.g.sim.dirty = {}; return; } this.tA += dt; this.tB += dt; this.tC += dt;
      if (this.tA > .15) { this.tA = 0; this.flush(); this.all(this.g.sim.snap()); if (this.evq.length) { const pay = this.evq.filter(e => e.k === 'pay').slice(0, 14), rest = this.evq.filter(e => e.k !== 'pay'); this.all({ t: 'ev', e: [...rest, ...pay] }); this.evq.length = 0; } }
      if (this.tB > .25) { this.tB = 0; this.all({ t: 'me', q: this.g.sim.meta() }); } if (this.tC > .3) { this.tC = 0; const v = this.g.view.c; this.cur.set('host', { x: v.x, z: v.z }); this.all({ t: 'cur', l: [...this.cur].map(([i, p]) => [i, +p.x.toFixed(1), +p.z.toFixed(1)]) }); }
    } else if (this.role === 'guest') { this.tC += dt; if (this.tC > .3 && this.con && this.con.open) { this.tC = 0; const v = this.g.view.c; this.con.send(JSON.stringify({ t: 'cur', x: +v.x.toFixed(1), z: +v.z.toFixed(1) })); } }
  }
  ping() { }

  /* ---- Mitspieler ---- */
  async join(raw, again) {
    const code = String(raw || '').toUpperCase().replace(/[^A-Z]/g, ''); if (code.length !== 5) return { ok: false, why: 'Ein Raumcode hat 5 Buchstaben.' }; if (!await this.lib()) return { ok: false, why: 'Die Verbindungs-Bibliothek lädt nicht. Prüf dein Internet.' };
    return new Promise(res => {
      let done = 0; const fin = r => { if (done) return; done = 1; clearTimeout(to); if (!r.ok) { try { p.destroy(); } catch (e) { } } res(r); }; const p = new Peer(this.opts()); const to = setTimeout(() => fin({ ok: false, why: 'Keine Antwort. Stimmt der Code, und ist die Seite beim Gastgeber offen?' }), 15000);
      p.on('error', e => fin({ ok: false, why: e.type === 'peer-unavailable' ? 'Diesen Raum gibt es nicht (mehr).' : 'Verbindung klappt nicht (' + (e.type || '?') + '). Manche Schul- und Firmennetze sperren das.' }));
      p.on('open', () => { const c = p.connect(PRE + code, { serialization: 'raw', reliable: true }); c.on('open', () => c.send(JSON.stringify({ t: 'hi', n: clean(this.g.opt.name) })));
        c.on('data', d => { if (typeof d !== 'string') { const S = this.g.sim; if (S instanceof G.Remote && this.role === 'guest') S.onSnap(d instanceof ArrayBuffer ? d : d.buffer, performance.now() / 1000); return; } let q; try { q = JSON.parse(d); } catch (e) { return; } if (q.t === 'voll') return fin({ ok: false, why: 'Der Raum ist voll.' }); if (q.t === 'init') { this.peer = p; this.con = c; this.role = 'guest'; this.code = code; this.g.me = q.me; this.list = q.l; this.g.enterRemote(q.s); fin({ ok: true }); return; } if (this.role === 'guest' && this.con === c) this.fromHost(q); });
        const lost = () => { if (this.con === c && this.role === 'guest') this.lost(); else fin({ ok: false, why: 'Die Verbindung wurde geschlossen.' }); }; c.on('close', lost); c.on('error', lost); c.on('iceStateChanged', s => { if (s === 'failed') lost(); }); });
    });
  }
  fromHost(q) {
    const S = this.g.sim; switch (q.t) {
      case 'st': { if (q.full) S.onState(q.o); else { Object.assign(S.s, q.o); if (q.o.items || q.o.plots) { S.rebuild(); S.syncR(); } else if (q.o.imp) S.derive(); else if (q.o.trash) S.schmutz(); } break; }
      case 'me': S.onMeta(q.q); break; case 'ev': for (const e of q.e) this.g.onEvent(e); break; case 'ack': { const f = this.wait.get(q.n); this.wait.delete(q.n); if (f) f(q.r); break; }
      case 'ppl': this.list = q.l; if (this.g.ui.drawKoop) this.g.ui.drawKoop(); break; case 'cur': for (const [i, x, z] of q.l) this.cur.set(i, { x, z }); break; case 'zu': this.lost(1); break;
    }
  }
  act(a, cb) { if (!this.con || !this.con.open) return cb && cb({ ok: false, why: 'Keine Verbindung' }); const n = this.seq++; if (cb) { this.wait.set(n, cb); setTimeout(() => { if (this.wait.has(n)) { this.wait.delete(n); cb({ ok: false, why: 'Der Gastgeber antwortet nicht' }); } }, 6000); } this.con.send(JSON.stringify({ t: 'act', n, a })); }
  async lost(closed) {
    const code = this.code, h = this.hostName(); this.role = 'weg'; try { this.peer.destroy(); } catch (e) { } if (closed) { this.leave(1); this.g.ui.toast(h + ' hat den Raum geschlossen', 'schlecht', 4000); return; }
    for (let i = 0; i < 4; i++) { this.g.ui.toast('Verbindung weg. Verbinde neu …', 'schlecht', 3000); await new Promise(r => setTimeout(r, 1200 + i * 1500)); if (this.role !== 'weg') return; const r = await this.join(code, 1); if (r.ok) { this.g.ui.toast('Wieder verbunden', 'gut'); return; } } this.leave(1); this.g.ui.toast('Verbindung zu ' + h + ' verloren. Du bist wieder in deinem Laden.', 'schlecht', 5000);
  }
  leave(quiet) { const r = this.role; if (r === 'host') this.all({ t: 'zu' }); const p = this.peer; this.role = null; this.con = null; this.peer = null; this.list = []; this.cur.clear(); this.conns.clear(); this.g.me = 'host'; this.code = ''; setTimeout(() => { try { p && p.destroy(); } catch (e) { } }, r === 'host' ? 400 : 0); if (r === 'guest' || r === 'weg') this.g.leaveRemote(); if (!quiet) this.g.ui.toast(r === 'host' ? 'Raum geschlossen' : 'Du bist wieder in deinem Laden'); }
}
G.Net = Net;
})();
