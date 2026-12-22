/* =====================================================================
   GROSCHENGRAB · rang.js
   Weltweite Rangliste über ein eigenes Supabase-Projekt. Adresse und
   öffentlicher Schlüssel stehen in groschengrab/rangliste.json. Fehlt die
   Datei oder das Netz, läuft das Spiel ganz normal ohne Rangliste.
   Geschrieben und gelesen wird nur über zwei Funktionen in der Datenbank
   (siehe rangliste.sql), die Tabelle selbst ist von außen nicht erreichbar.
   ===================================================================== */
(function () {
'use strict';
const G = globalThis.G, NAME = /^[A-Za-z0-9À-ÖØ-öø-ɏ][A-Za-z0-9À-ÖØ-öø-ɏ ._-]{1,13}$/; // gleiche Regel wie in rangliste.sql
const weg = 'Die Rangliste antwortet gerade nicht.';
const R = G.Rang = {
  an: false, laedt: true, g: null, puffer: new Map(), letzte: 0,
  /* Einstellungen holen, höchstens einmal */
  start() {
    return this.p || (this.p = (async () => {
      try { if (!G.inClaude && /^https?:/.test(location.protocol)) { const r = await fetch('rangliste.json', { cache: 'no-cache' }); if (r.ok) { const c = await r.json(); if (c && /^https:\/\/[^\s/]+/.test(c.url || '') && c.key) { this.c = { url: c.url.replace(/\/+$/, ''), key: String(c.key) }; this.an = true; } } } } catch (e) { }
      this.laedt = false; return this.an;
    })());
  },
  async ruf(fn, args) {
    if (!this.an) return { ok: false, why: 'Die Rangliste ist nicht eingerichtet.' }; const k = this.c.key, h = { apikey: k, 'Content-Type': 'application/json' }; if (k.startsWith('eyJ')) h.Authorization = 'Bearer ' + k; const st = new AbortController(), to = setTimeout(() => st.abort(), 9000);
    try { const r = await fetch(this.c.url + '/rest/v1/rpc/' + fn, { method: 'POST', headers: h, body: JSON.stringify(args), signal: st.signal }); if (!r.ok) return { ok: false, why: weg }; const q = await r.json(); return q && typeof q === 'object' ? q : { ok: false, why: weg }; } catch (e) { return { ok: false, why: weg }; } finally { clearTimeout(to); }
  },
  sauber(n) { n = String(n || '').replace(/\s+/g, ' ').trim(); return NAME.test(n) ? n : ''; },
  geheim() { const o = this.g.opt; if (!o.rang) o.rang = {}; if (!/^[0-9a-f]{48}$/.test(o.rang.k || '')) o.rang.k = [...crypto.getRandomValues(new Uint8Array(24))].map(b => b.toString(16).padStart(2, '0')).join(''); return o.rang.k; },
  /* Der eigene Stand, auch wenn man gerade bei jemand anderem mitspielt */
  stand() { const g = this.g; return g.own || (g.sim instanceof G.Sim ? g.sim.s : null); },
  async anmelden(n) { const k = this.geheim(); this.g.opt.rang.name = n; const r = await this.senden(); if (r.ok) { this.g.opt.rang.mit = 1; } this.g.applyOpt('rang'); return { ok: r.ok, why: r.why, k: !!k }; },
  async abmelden() { const o = this.g.opt.rang; if (!o) return; await this.ruf('gg_loeschen', { p_geheim: o.k }); o.mit = 0; this.puffer.clear(); this.g.applyOpt('rang'); },
  async senden() {
    const s = this.stand(), o = this.g.opt.rang; if (!s || !o || !o.name) return { ok: false, why: weg }; const z = {}; for (const c in s.imp.fertig) if (s.imp.fertig[c] > 0) z[c] = Math.round(s.imp.fertig[c]); this.letzte = Date.now();
    const r = await this.ruf('gg_melden', { p_geheim: o.k, p_name: o.name, p_wert: Math.min(1e60, Math.max(0, +s.total || 0)), p_runden: Math.max(0, Math.floor(s.imp.cnt.spiele || 0)), p_zeiten: z, p_stadt: s.city, p_lvl: s.lvl }); if (r.ok) this.puffer.clear(); return r;
  },
  /* aus der Spielschleife: alle vier Minuten, dazu nach einem Großprojekt */
  tick() { const o = this.g.opt.rang; if (this.an && o && o.mit && Date.now() - this.letzte > 24e4) this.senden(); },
  bald() { this.letzte = Math.min(this.letzte, Date.now() - 21e4); },
  async liste(art, stadt = 0, n = 50) {
    const k = art + (art === 'zeit' ? stadt : ''), p = this.puffer.get(k); let q = p && Date.now() - p.t < 45e3 ? p.q : null;
    if (!q) { const o = this.g.opt.rang; q = await this.ruf('gg_liste', { p_art: art, p_stadt: stadt, p_geheim: o && o.mit ? o.k : null }); if (!q.ok) return { ok: false, why: q.why || weg }; q.l = (q.l || []).map(e => ({ p: +e.p, n: String(e.n), v: +e.v, ich: !!e.ich })); this.puffer.set(k, { t: Date.now(), q }); }
    return { ok: true, l: q.l.slice(0, n), ich: q.ich || null };
  },
};
})();
