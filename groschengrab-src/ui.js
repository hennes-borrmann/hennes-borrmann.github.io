/* =====================================================================
   GROSCHENGRAB · ui.js
   Oberfläche und Touch-Steuerung. Alles, was der Spieler tut, geht als
   Aktion an game.act(); ob die hier oder beim Host ausgeführt wird,
   weiß die Oberfläche nicht.
     ui.js       Kopf, Register, Bauen, Geräteblatt, Finger
     blaetter.js Inhalt der Register (Personal, Büro, Räume, Imperium)
     fenster.js  Fenster (Stadtregel, Spezialisierung, Menü, Koop …)
   ===================================================================== */
(function () {
'use strict';
const G = globalThis.G, T = G.T, fmt = G.fmt, min = Math.min, max = Math.max, abs = Math.abs, floor = Math.floor, hypot = Math.hypot;
const $ = id => document.getElementById(id);
const el = G.el = (t, a, ...c) => { const e = document.createElement(t); if (a) for (const k in a) { const v = a[k]; if (v === undefined || v === null || v === false) continue; if (k === 'on') for (const n in v) e.addEventListener(n, v[n]); else if (k === 'html') e.innerHTML = v; else if (k === 'cls') e.className = v; else if (k === 'style') e.style.cssText = v; else e.setAttribute(k, v === true ? '' : v); } for (const q of c.flat()) if (q !== null && q !== undefined && q !== false) e.append(q); return e; };
const S_ = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = G.ICONS = {
  katalog: S_('<path d="M6 20V9.500a6 6 0 0 1 12 0V20z"/><path d="M9 9.500h6v3.500H9zM9.500 16.500h.01M14.500 16.500h.01"/>'),
  personal: S_('<circle cx="9" cy="8" r="3.4"/><path d="M3 20c0-3.6 2.600-6 6-6s6 2.400 6 6"/><path d="M15.500 5.200a3.200 3.200 0 0 1 0 5.800M17.600 14.400c2 .9 3.400 2.900 3.400 5.600"/>'),
  buero: S_('<path d="M9 18h6M10 21h4"/><path d="M8.500 15c-1.600-1.200-2.700-3-2.700-5.200a6.200 6.200 0 0 1 12.400 0c0 2.200-1.100 4-2.700 5.200z"/>'),
  land: S_('<path d="M3.500 11 12 4l8.500 7"/><path d="M6 9.500V20h12V9.500M10 20v-5.500h4V20"/>'),
  imperium: S_('<path d="M4 8l4 4 4-7 4 7 4-4-1.600 10H5.600z"/><path d="M6 21h12"/>'),
  leute: S_('<circle cx="12" cy="7.500" r="3.800"/><path d="M4.800 20.500c0-4 3.100-6.600 7.200-6.600s7.200 2.600 7.200 6.600"/>'),
  stern: '<svg viewBox="0 0 24 24" fill="#ffc83d" stroke="#c98a08" stroke-width="1.600" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.800l2.800 5.900 6.400.8-4.700 4.400 1.200 6.400L12 17.200l-5.700 3.100 1.200-6.400L2.800 9.500l6.400-.8z"/></svg>',
  koop: S_('<circle cx="7.500" cy="8" r="3"/><circle cx="16.500" cy="8" r="3"/><path d="M2.500 19c0-3 2-5.200 5-5.200 1.900 0 3.500.9 4.500 2.400 1-1.500 2.600-2.400 4.500-2.400 3 0 5 2.200 5 5.200"/>'),
  menue: S_('<path d="M4 7h16M4 12h16M4 17h16"/>'), zu: S_('<path d="M6 6l12 12M18 6L6 18"/>'), ok: S_('<path d="M4.500 12.500l5 5L20 7"/>'), pfeil: S_('<path d="M5 12h13M13 6.500l5.500 5.500-5.500 5.500"/>'),
  weg: S_('<path d="M12 3v18M3 12h18M12 3l-2.500 2.500M12 3l2.500 2.500M12 21l-2.500-2.500M12 21l2.500-2.500M3 12l2.500-2.500M3 12l2.500 2.500M21 12l-2.500-2.500M21 12l-2.500 2.500"/>'), tausch: S_('<path d="M4 8.500h14M14 4.500l4 4-4 4M20 15.500H6M10 11.500l-4 4 4 4"/>'),
  verkauf: S_('<path d="M12.500 3.500H20V11l-8.700 8.700a1.500 1.500 0 0 1-2.100 0L3.800 14.300a1.500 1.500 0 0 1 0-2.100z"/><circle cx="16" cy="8" r="1.300"/>'), spiel: S_('<path d="M12 13.500V7"/><circle cx="12" cy="5" r="2.200"/><path d="M4 20v-4.500a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2V20z"/><path d="M16.500 17h.01"/>'),
  bus: S_('<rect x="3" y="5" width="18" height="12" rx="2.500"/><path d="M3 11h18M9 5v6M15 5v6"/><circle cx="7.500" cy="18.500" r="1.800"/><circle cx="16.500" cy="18.500" r="1.800"/>'), happy: '<svg viewBox="0 0 34 34" aria-hidden="true"><text x="17" y="24.500" text-anchor="middle" font-family="Anybody,Impact,sans-serif" font-weight="900" font-size="22" fill="currentColor">2×</text></svg>', putz: S_('<path d="M19.500 3.500l-7 8"/><path d="M8 11l6 5.500-3 4.500H4.500C5 17 5.500 13.500 8 11z"/><path d="M8 21l1.500-3M11.500 21l1-2"/>'),
  voll: S_('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'), klein: S_('<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>'), uhr: S_('<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5.300l3.300 2"/>'),
  ticket: S_('<path d="M3.500 8a1.500 1.500 0 0 1 1.500-1.500h14A1.500 1.500 0 0 1 20.500 8v2a2 2 0 0 0 0 4v2a1.500 1.500 0 0 1-1.500 1.500H5A1.500 1.500 0 0 1 3.500 16v-2a2 2 0 0 0 0-4z"/><path d="M14.500 7v2M14.500 11v2M14.500 15v2"/>'), schloss: S_('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  sonne: S_('<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.700 5.700l1.400 1.400M16.900 16.900l1.400 1.400M5.700 18.300l1.400-1.400M16.900 7.100l1.400-1.400"/>'), wolken: S_('<path d="M7 18.500a4 4 0 0 1-.4-8 5.500 5.500 0 0 1 10.600-.6 4.300 4.300 0 0 1-.4 8.600z"/>'), regen: S_('<path d="M7 14.500a3.800 3.800 0 0 1-.3-7.600 5.300 5.300 0 0 1 10.200-.5 4.100 4.100 0 0 1 .1 8.100z"/><path d="M8.500 18l-1 2.500M12.500 18l-1 2.500M16.500 18l-1 2.500"/>'),
  flocke: S_('<path d="M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9M9.500 4.500L12 7l2.500-2.500M9.500 19.500L12 17l2.500 2.500"/>'), rivale: S_('<path d="M13 2.800L5 13.500h5.500L10 21.200l9-11.700h-6z"/>'), deal: S_('<path d="M4 17.500l5-5.500 4 3.500 7-8.500"/><path d="M15 7h5v5"/>'), pokal: S_('<path d="M7.500 4h9v6a4.500 4.500 0 0 1-9 0z"/><path d="M7.500 5.500H4.500c0 3 1 4.500 3.200 5M16.500 5.500h3c0 3-1 4.500-3.200 5M12 14.500V18M8.500 20.500h7M10 18h4"/>'), lupe: S_('<circle cx="10.500" cy="10.500" r="6"/><path d="M15 15l5.500 5.500"/>'),
};
/* Vollbild. Safari auf dem iPad kennt teils nur die webkit-Namen, das iPhone kann es gar nicht: dort hilft der Home-Bildschirm. */
const D = document, FS = G.FS = {
  can: !!(D.fullscreenEnabled || D.webkitFullscreenEnabled), app: navigator.standalone === true || matchMedia('(display-mode: standalone)').matches,
  phone: (/iPhone|iPod|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)) && self === top, on: () => !!(D.fullscreenElement || D.webkitFullscreenElement), all: new Set(),
  toggle() { try { const h = D.documentElement, q = FS.on() ? (D.exitFullscreen || D.webkitExitFullscreen).call(D) : (h.requestFullscreen || h.webkitRequestFullscreen).call(h, h.requestFullscreen ? { navigationUI: 'hide' } : undefined); if (q && q.catch) q.catch(() => { }); } catch (e) { } },
  button(cls, id) { if (!FS.can || FS.app) return null; const b = el('button', { cls, id, on: { click: () => { if (G.audio) G.audio.play('tap'); FS.toggle(); } } }); FS.all.add(b); FS.draw(); return b; },
  draw() { const o = FS.on(); D.documentElement.classList.toggle('vollbild', o); for (const b of FS.all) { b.innerHTML = o ? I.klein : I.voll; b.setAttribute('aria-label', o ? 'Vollbild beenden' : 'Vollbild'); } },
};
for (const n of ['fullscreenchange', 'webkitfullscreenchange']) D.addEventListener(n, FS.draw);
G.chip = f => el('span', { cls: 'fam', style: `background:${G.FAMCOL[f]};color:${G.FAMTXT[f] || 'var(--tinte)'}` }, G.FAM[f]);
const coin = G.muenze = () => el('span', { cls: 'muenze', 'aria-hidden': 'true' });
const BG = { auto: '#ffc83d', attr: '#8fd8bf', fahr: '#f7a8c4', serv: '#9ad4f0', deko: '#cfe08a', proj: '#ffb27a' };
const REG = [{ k: 'katalog', n: 'Geräte', f: '--rot' }, { k: 'personal', n: 'Personal', f: '--blau' }, { k: 'buero', n: 'Büro', f: '--petrol' }, { k: 'land', n: 'Räume', f: '--gelb', c: 'var(--tinte)' }, { k: 'imperium', n: 'Imperium', f: '--lila' }];
const PLATZ = G.PLATZN = { d: 'Nische', s: 'Kleiner Platz', m: 'Mittlerer Platz', l: 'Großer Platz', x: 'Platz für Fahrgeschäfte', xl: 'Bauplatz fürs Großprojekt' };
const komma = v => v.toFixed(1).replace('.', ','), proz = v => Math.round(v * 100) + '\u00a0%';
G.proz = proz;
/* Text nur anfassen, wenn er sich geändert hat */
const set = G.setText = (e, v) => { if (e._v !== v) { e._v = v; e.textContent = v; } };

class UI {
  constructor(game) {
    this.g = game; this.root = $('ui'); this.open = null; this.tab = 'auto'; this.sub = {}; this.sel = 0; this.bau = null; this.mult = 1; this.bilder = {}; this.pops = []; this.ptr = new Map(); this.shown = 0; this.t = 0; this.labels = new Map(); this.who = new Map();
    this.build(); this.input(); this.live = false;
  }
  get sim() { return this.g.sim; } get s() { return this.g.sim.s; } get view() { return this.g.view; }

  /* ================= Aufbau ================= */
  build() {
    const R = this.root;
    this.kopf = el('div', { id: 'kopf' },
      el('div', { id: 'kasse', role: 'status', 'aria-label': 'Kasse' }, coin(), this.eGeld = el('div', { id: 'geld', cls: 'zahl' }, '0'), this.eRate = el('div', { id: 'rate' }, '')),
      el('div', { id: 'ruf' }, this.eLvl = el('div', { id: 'rufZ', cls: 'zahl', 'aria-label': 'Ruf-Level' }, '1'), el('div', null, this.eRufT = el('small', null, 'Ruf'), el('div', { cls: 'balken' }, this.eRuf = el('i')))),
      this.bRegel = el('button', { id: 'regel', cls: 'wert', hidden: true, on: { click: () => this.regelFenster() } }, this.eRI = el('span', { cls: 'ic' }), el('span', { cls: 'zwei' }, this.eRA = el('b'), this.eRB = el('small'))),
      el('div', { id: 'lage' },
        el('button', { cls: 'wert', id: 'w-gaeste', 'aria-label': 'Gäste und Stimmung', html: I.leute, on: { click: () => this.panel('buero', 'gaeste') } }, this.eVis = el('span', null, '0')),
        el('button', { cls: 'wert sterne', 'aria-label': 'Zufriedenheit', html: I.stern, on: { click: () => this.panel('buero', 'gaeste') } }, this.eSt = el('span', null, '3,4')),
        el('div', { cls: 'wert uhr', html: I.uhr }, this.eUhr = el('span', null, '10:30')),
        this.bKoop = el('button', { cls: 'wert', id: 'b-koop', 'aria-label': 'Zusammen spielen', html: I.koop, on: { click: () => this.koop() } }, this.eKoop = el('span', { hidden: true }, '')),
        FS.button('wert voll', 'b-voll'),
        el('button', { cls: 'wert', 'aria-label': 'Menü', id: 'b-menue', html: I.menue, on: { click: () => this.menu() } })));
    this.ziel = el('button', { id: 'ziel', on: { click: () => this.goalTap() } }, this.zT = el('b'), this.zP = el('p'), el('div', { cls: 'reihe' }, el('div', { cls: 'balken' }, this.zB = el('i')), this.zS = el('span', { cls: 'stand zahl' })), el('div', { cls: 'lohn zahl' }, coin(), this.zL = el('span')));
    this.ereig = el('div', { id: 'ereig', hidden: true, role: 'status' });
    this.links = el('div', { id: 'links' }, this.ziel, this.ereig);
    this.boosts = el('div', { id: 'boosts' }); this.bB = {}; for (const k in G.BOOSTS) { const b = this.bB[k] = el('button', { cls: 'boost', id: 'boost-' + k, 'aria-label': G.BOOSTS[k].n, html: I[k], on: { click: () => this.boost(k) } }); b.append(el('span', { cls: 'ring' })); this.boosts.append(b); }
    this.reg = el('div', { id: 'register' }); const gr = el('div', { id: 'griffe', role: 'tablist' }); this.griff = {}; for (const r of REG) gr.append(this.griff[r.k] = el('button', { cls: 'griff', role: 'tab', id: 'griff-' + r.k, style: `--f:var(${r.f});--c:${r.c || '#fff'}`, html: I[r.k], on: { click: () => this.panel(r.k) } }, el('span', null, r.n))); this.blatt = el('div', { id: 'blatt', hidden: true }); this.reg.append(gr, this.blatt);
    this.geraet = el('section', { id: 'geraet', hidden: true, 'aria-label': 'Gerät' }); this.setzen = el('div', { id: 'setzen', hidden: true }); this.meld = el('div', { id: 'meld', role: 'status', 'aria-live': 'polite' });
    this.welt = el('div', { style: 'position:absolute;inset:0;pointer-events:none' }); this.welt.style.pointerEvents = 'none'; for (let i = 0; i < 16; i++) { const e = el('div', { cls: 'pop' }); this.welt.append(e); this.pops.push({ e, l: 9 }); } this.sprech = el('div', { cls: 'sprech', hidden: true }); this.tipp = el('div', { cls: 'tipp', hidden: true }, 'Hier tippen'); this.welt.append(this.sprech, this.tipp);
    this.hud = el('div', { id: 'hud', hidden: true, style: 'position:absolute;inset:0;pointer-events:none' }, this.links, this.boosts, this.kopf, this.geraet, this.setzen, this.reg);
    R.append(this.welt, this.hud, this.meld);
  }
  show(on) { this.hud.hidden = !on; this.live = on; this.welt.hidden = !on; }

  /* ================= laufende Anzeige ================= */
  frame(dt) {
    if (!this.live) return; this.t += dt; const s = this.s, d = s.money - this.shown; this.shown = abs(d) < 1 || !isFinite(d) ? s.money : this.shown + d * min(1, dt * 9);
    if ((this.tG = (this.tG || 0) + dt) > .09) { this.tG = 0; const m = fmt(this.shown); if (m !== this.mTxt) this.eGeld.textContent = this.mTxt = m; }
    if ((this.tH = (this.tH || 0) + dt) > .24) { this.tH = 0; this.slow(); }
    this.world(dt);
  }
  slow() {
    const s = this.s, S = this.sim, bauend = !!this.bau;
    set(this.eRate, s.ips > .05 ? '+' + fmt(s.ips * 60) + (innerWidth > 720 ? ' pro Minute' : '/min') : 'Noch keine Einnahmen'); set(this.eLvl, String(s.lvl)); const nx = G.xpFor(s.lvl, s.city); set(this.eRufT, s.lvl >= G.MAXLVL ? 'Höchster Ruf' : 'Ruf ' + fmt(s.xp, 1) + ' von ' + fmt(nx, 1)); this.eRuf.style.transform = `scaleX(${min(1, s.xp / nx).toFixed(3)})`;
    set(this.eVis, fmt(S.heads())); set(this.eSt, komma(s.stars)); set(this.eUhr, String(floor(s.tod)).padStart(2, '0') + ':' + String(floor(s.tod % 1 * 6) * 10).padStart(2, '0'));
    const g = S.goal(), z = this.ziel; if (!g) z.hidden = true; else { z.hidden = bauend || (innerWidth <= 720 && !!(this.sel || this.open)); z.classList.toggle('fertig', !!g.done); set(this.zT, g.done ? 'Geschafft: ' + g.t : g.t); set(this.zP, g.tip || ''); this.zP.hidden = !g.tip; const c = g.c === 'stars', f = v => c ? komma(v) : fmt(v); set(this.zS, f(g.v) + ' / ' + f(g.n)); this.zB.style.transform = `scaleX(${min(1, g.v / g.n).toFixed(3)})`; set(this.zL, (g.reward ? fmt(g.reward) + ' und ' : '') + (g.i > 1 ? g.i + ' Ideen' : '1 Idee') + ' abholen'); }
    for (const k in this.bB) { const b = this.bB[k], q = G.BOOSTS[k], cd = s.cd[k] || 0, on = k === 'happy' && s.happy > 0; b.hidden = s.lvl < q.lvl || bauend; b.classList.toggle('warte', cd > 0 && !on); b.classList.toggle('laeuft', on); b.lastElementChild.style.setProperty('--w', (on ? 0 : cd / q.cd).toFixed(3) + 'turn'); const neu = !s.cnt[k] && !cd, em = b.querySelector('em'); if (neu && !em) b.insertBefore(el('em', null, q.n), b.firstChild); else if (!neu && em) em.remove(); }
    this.punkte(); this.regelAnzeige(); this.ereignisKarte();
    if (this.open && this.upd) this.upd(); if (this.sel) this.updGeraet(); if (this.bau) this.updSetzen(); this.plotLabels(); this.koopBadge();
    const ziel0 = s.city === 0 && s.goal === 0 && !s.goalOk && !this.open && !bauend && !this.sel; this.tippAuf = ziel0 ? S.frei('video').sort((a, b) => hypot(a.x - 21.5, a.z - 38) - hypot(b.x - 21.5, b.z - 38))[0] : null; this.tipp.hidden = !this.tippAuf;
    this.view.hint = g && !g.done && g.c === 'maxlvl' && g.n === 3 && !this.sel ? (s.items.find(i => T[i.t].pay) || {}).id : 0;
  }
  /* Punkte an den Registern: hier gibt es etwas zu tun */
  punkte() {
    const s = this.s, S = this.sim, F = s.imp.f; this.dot('katalog', G.ORDER.filter(t => T[t].lvl <= s.lvl && G.hat(t, s.city) && !s.seenT[t] && !T[t].proj && s.money >= S.itemCost(t) && S.frei(t).length).length);
    this.dot('personal', Object.keys(G.STAFF).filter(r => s.lvl >= G.STAFF[r].lvl && !S.crewN(r) && s.money >= S.hireCost(r)).length);
    const theke = S.has('theke'); this.dot('buero', G.FO.filter(f => !F[f] && (!G.vorher(f) || F[G.vorher(f)]) && s.imp.ideen >= G.FORSCH[f].c).length + (theke ? G.PREISE.filter(p => !s.imp.preis[p.k] && s.imp.tix >= p.c).length : 0));
    this.dot('land', G.PLOTS.filter((p, i) => S.plotState(i) === 'open' && s.money >= S.plotCost(i)).length); this.dot('imperium', s.imp.offen > s.city && !s.filialen[s.imp.offen] ? 1 : 0);
  }
  dot(k, n) { const b = this.griff[k]; let p = b.querySelector('.punkt'); if (n && !p) b.append(p = el('span', { cls: 'punkt' })); if (p) { if (!n) p.remove(); else set(p, String(n)); } }

  /* ---- Was in dieser Stadt anders läuft, steht oben neben dem Ruf ---- */
  regelAnzeige() {
    const s = this.s, S = this.sim, g = s.rg || {}, b = this.bRegel; let ic = '', a = '', c = '', k = ''; b.hidden = s.city === 0 || (innerWidth <= 720 && !!this.sel); if (b.hidden) return; const uhr = t => { t = max(0, Math.ceil(t || 0)); return floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
    if (s.city === 1) { const N = { sonne: 'Sonne', wolken: 'Bewölkt', regen: 'Regen' }; ic = I[g.w || 'wolken']; a = N[g.w || 'wolken']; c = 'dann ' + N[g.n || 'sonne'] + ' ' + uhr(g.t); }
    else if (s.city === 2) { const p = g.p || 0; ic = I.flocke; a = ['Ruhige Woche', 'Anreise', 'Hochsaison', 'Abreise'][p]; c = (p === 2 ? 'noch ' : p === 1 ? 'Hochsaison in ' : 'noch ') + uhr(g.t); k = p === 2 ? 'gut' : ''; }
    else if (s.city === 3) { ic = I.rivale; a = g.weg ? 'Keine Konkurrenz' : 'Blitz-Halle ' + Math.round(g.riv || 0) + ' %'; c = 'Miete in ' + uhr(g.m); k = !g.weg && g.riv > 50 ? 'schlecht' : ''; }
    else if (s.city === 4) { ic = I.deal; a = g.inv ? G.DEALS[g.inv.i].n : 'Beteiligungen'; c = g.inv ? 'Ergebnis in ' + uhr(g.inv.t) : 'Einsatz ' + fmt(S.einsatz(), 1); k = g.inv ? 'gut' : ''; }
    else { const [h, n] = S.kw, e = S.dem.eng > 1.02; ic = I.rivale; a = Math.round(n) + ' von ' + Math.round(h) + ' kW'; c = 'Luft für ' + S.luft + ' Gäste'; k = n > h || e ? 'schlecht' : ''; }
    if (this._rk !== ic) { this._rk = ic; this.eRI.innerHTML = ic; } set(this.eRA, a); set(this.eRB, c); b.className = 'wert ' + k;
  }
  /* ---- Ereignis: Turnier, Kontrolle, Influencer ---- */
  ereignisKarte() {
    const e = this.s.ereig, B = this.ereig, S = this.sim; if (!e || this.bau || (innerWidth <= 720 && (this.sel || this.open))) { B.hidden = true; if (!e) this._ek = ''; return; } B.hidden = false; const key = e.k + e.ph + (e.g || '');
    if (this._ek !== key) {
      this._ek = key; B.textContent = ''; const E = this.eE = {}; const gn = e.g ? T[e.g].n : '', ti = { turnier: e.ph ? 'Turnier: ' + gn : 'Turnieranfrage', kontrolle: 'Das Ordnungsamt ist da', blog: 'Influencer im Haus' }[e.k];
      const tx = { turnier: e.ph ? 'So viele Spiele müssen durch, bevor die Zeit um ist.' : `${gn}: Schafft dein Laden ${e.n} Spiele in 80 Sekunden? Es kommen extra Profis.`, kontrolle: 'Räum Müll weg, höchstens ein Gerät darf defekt sein.', blog: 'Es zählt das Ambiente im Schnitt aller Räume. Deko in den Nischen hilft sofort.' }[e.k];
      B.append(el('div', { cls: 'ek' }, el('b', null, ti), E.t = el('span', { cls: 'zahl' })), el('p', null, tx)); if (e.ph) B.append(el('div', { cls: 'reihe' }, el('div', { cls: 'balken' }, E.b = el('i')), E.s = el('span', { cls: 'stand zahl' }))); else B.append(el('div', { cls: 'zeile' }, el('button', { cls: 'knopf rot', id: 'ereig-ja', on: { click: () => this.act({ k: 'ereig', ja: 1 }) } }, 'Annehmen'), el('button', { cls: 'knopf', id: 'ereig-nein', on: { click: () => this.act({ k: 'ereig', ja: 0 }) } }, 'Ablehnen')));
    }
    const E = this.eE; set(E.t, Math.ceil(max(0, e.t)) + ' s'); if (e.ph) { const [v, n, ok] = S.ereigStand() || [0, 1, 0]; set(E.s, e.k === 'kontrolle' ? v + ' von ' + n + ' % sauber' : e.k === 'blog' ? komma(v) + ' von ' + n : v + ' von ' + n); E.b.style.transform = `scaleX(${min(1, v / max(1, n)).toFixed(3)})`; B.classList.toggle('ok', !!ok); } else B.classList.remove('ok');
  }

  /* ---- Schilder und Zahlen, die in der Welt hängen ---- */
  world(dt) {
    const V = this.view, o = this._o || (this._o = {}); for (const p of this.pops) { if (p.l > 1.15) continue; p.l += dt; const q = p.l / 1.15; if (q >= 1) { p.e.style.opacity = 0; p.l = 9; continue; } V.screen(p.x, p.y, p.z, o); p.e.style.transform = `translate3d(${o.x | 0}px,${(o.y - 26 - q * 46) | 0}px,0) translate(-50%,-50%)`; p.e.style.opacity = o.in ? (q < .7 ? 1 : (1 - q) / .3).toFixed(2) : 0; }
    for (const [, L] of this.labels) { V.screen(L.x, L.y, L.z, o); L.e.style.transform = `translate3d(${o.x | 0}px,${o.y | 0}px,0) translate(-50%,-50%)`; L.e.style.visibility = o.in && !this.bau && V.c.d > 15 && o.y > 92 && !(o.x < 390 && o.y < 270) && !(o.x > V.w - 150 && o.y < 330) ? 'visible' : 'hidden'; }
    if (this.tippAuf) { const p = this.tippAuf; V.screen(p.x + p.w / 2, .2, p.z + p.d / 2, o); this.tipp.style.transform = `translate3d(${o.x | 0}px,${o.y | 0}px,0) translate(-50%,-100%)`; }
    for (const [, w] of this.who) { w.rx = w.rx === undefined ? w.x : w.rx + (w.x - w.rx) * min(1, dt * 7); w.rz = w.rz === undefined ? w.z : w.rz + (w.z - w.rz) * min(1, dt * 7); V.screen(w.rx, 1.4, w.rz, o); w.e.style.transform = `translate3d(${o.x | 0}px,${o.y | 0}px,0) translate(-50%,-100%)`; w.e.style.visibility = o.in ? 'visible' : 'hidden'; }
    if (!this.sprech.hidden) { const q = this.sp; q.l -= dt; const r = q.crew ? V.recC.get(q.id) : V.rec.get(q.id); if (q.l <= 0 || !r) { this.sprech.hidden = true; V.selC = 0; } else { V.screen(r.x, r.y + 1.15, r.z, o); this.sprech.style.transform = `translate3d(${o.x | 0}px,${o.y | 0}px,0) translate(-50%,-100%)`; } }
  }
  pop(x, y, z, txt, big) { let p = this.pops[0]; for (const q of this.pops) if (q.l > p.l) p = q; if (p.l < .5 && !big) return; p.x = x; p.y = y; p.z = z; p.l = 0; p.e.textContent = txt; p.e.style.fontSize = big ? '25px' : ''; }
  plotLabels() {
    const S = this.sim, s = this.s; for (let i = 0; i < G.PLOTS.length; i++) {
      const st = S.plotState(i), want = st === 'open' || st === 'lvl' ? s.city + st + (st === 'open' && s.money >= S.plotCost(i) ? '1' : '0') : ''; let L = this.labels.get(i); if (!want) { if (L) { L.e.remove(); this.labels.delete(i); } continue; } if (L && L.k === want) continue; if (L) L.e.remove();
      const [x, z, w, d] = G.PLOTS[i].r, e = el('button', { cls: 'schild' + (want.endsWith('open1') ? ' da' : ''), on: { click: () => this.plotAsk(i) } }, G.PLOTN(s.city, i), st === 'open' ? el('span', { cls: 'zahl' }, coin(), fmt(S.plotCost(i), 1)) : el('small', null, 'ab Ruf-Level ' + G.plotLvl(s.city, i))); this.welt.append(e); this.labels.set(i, { e, k: want, x: x + w / 2, y: 2.6, z: z + d / 2 });
    }
  }

  /* ================= Meldungen ================= */
  toast(t, k, ms = 2600) { if (!t) return; if (this.lastT === t && performance.now() - this.lastTt < 1200) return; this.lastT = t; this.lastTt = performance.now(); const e = el('div', { cls: k || '' }, t); this.meld.append(e); while (this.meld.children.length > 3) this.meld.firstChild.remove(); setTimeout(() => e.remove(), ms); }
  act(a, done) { this.g.act(a, r => { if (!r.ok && r.why) { this.toast(r.why, 'schlecht'); G.audio.play('no'); } if (done) done(r); }); }
  boost(k) { this.act({ k: 'boost', b: k }, r => { if (r.ok) this.toast(G.BOOSTS[k].txt, 'gut'); }); }
  goalTap() { const g = this.sim.goal(); if (!g) return; if (g.done) this.act({ k: 'goal' }); else { this.ziel.classList.toggle('auf'); G.audio.play('tap'); } }

  event(e) {
    const S = this.sim, A = G.audio, V = this.view, it = e.i && S.byId.get(e.i), d = it && S.D.get(it.id), who = e.who && e.who !== this.g.me ? this.g.nameOf(e.who) : ''; const near = d ? hypot(d.c[0] - V.c.x, d.c[1] - V.c.z) < V.c.d : 1;
    switch (e.k) {
      case 'pay': if (near && this.pops.filter(p => p.l < 1.15).length < 9) this.pop(d ? d.c[0] : e.x, d ? min(T[it.t].h, 2.6) + .3 : 1.3, d ? d.c[1] : e.z, '+' + fmt(e.a, 1)); if (near) A.play('coin', V.c.d < 34 ? 1 : .4); break;
      case 'jackpot': A.play('big'); if (d) this.pop(d.c[0], 2.4, d.c[1], 'Jackpot +' + fmt(e.a, 1), 1); break;
      case 'build': A.play('build'); if (who) this.toast(who + ' stellt auf: ' + T[e.t].n); break;
      case 'bau': A.play('plot'); this.toast('Bauabschnitt ' + e.ph + ' von 4 steht', 'gut'); break;
      case 'projekt': A.play('level'); setTimeout(() => this.projektFertig(e), 1500); break;
      case 'moved': A.play('build'); break; case 'sold': A.play('sell'); this.pop(e.x, 1, e.z, '+' + fmt(e.a, 1), 1); if (who) this.toast(who + ' hat verkauft: ' + T[e.t].n); break;
      case 'up': A.play(e.m ? 'mile' : 'up', e.l % 7 / 3); if (e.m && it) this.toast(`${T[it.t].n}, Stufe ${e.l}: ${G.TIERN[G.tier(e.l)]}. Einnahmen ×${komma(S.f.a6 ? 1.6 : G.STEPMUL)}`, 'gut', 3200); if (it && this.sel === it.id && e.m) this.p_geraet(); break;
      case 'spec': A.play('mile'); if (it && this.sel === it.id) this.p_geraet(); break;
      case 'break': if (near) A.play('broke'); break; case 'tap': A.play('fix'); break; case 'fixed': if (near) A.play('fixed'); break;
      case 'clean': if (e.a) { A.play('clean'); this.pop(e.x, .5, e.z, '+' + fmt(e.a, 1)); } break;
      case 'level': A.play('level'); this.levelUp(e.l); break; case 'goal': A.play('goal'); break; case 'goalget': A.play('big'); this.toast((e.a ? '+' + fmt(e.a) + ' Groschen, ' : '') + (e.i > 1 ? '+' + e.i + ' Ideen' : '+1 Idee'), 'gut'); break;
      case 'erfolg': { A.play('goal'); const q = G.ERFOLGE.find(x => x.k === e.e); this.toast(`Erfolg „${q.t}“: ${G.erfText(q, q.n[e.h])}. +${e.i} ${e.i > 1 ? 'Ideen' : 'Idee'}`, 'gut', 4200); break; }
      case 'fund': A.play('big'); this.fundFeier(e.n); break;
      case 'plot': A.play('plot'); this.toast((who ? who + ' übernimmt: ' : 'Übernommen: ') + G.PLOTN(this.s.city, e.p), 'gut', 3400); { const [x, z, w, q] = G.PLOTS[e.p].r; if (!who) V.flyTo(x + w / 2, z + q / 2, max(V.c.td, max(w, q) * 2.4)); } break;
      case 'hire': A.play('up', 2); this.toast(`${e.n} fängt an: ${G.STAFF[e.r].n}. Stärke: ${G.TRAITS[e.tr].n}`, 'gut', 3400); break; case 'train': case 'forsch': case 'preis': A.play('up', 3); break; case 'room': A.play('tap'); break;
      case 'stafflvl': this.pop(e.x, 1.6, e.z, e.n + ': Erfahrung ' + e.l, 1); break;
      case 'coin': this.toast('Eine Goldmünze rollt durch die Halle. Tipp sie an!', 'gut'); A.play('goal'); break; case 'coinget': A.play('big'); this.pop(e.x, 1, e.z, '+' + fmt(e.a, 1), 1); if (who) this.toast(who + ' schnappt sich die Goldmünze'); break;
      case 'note': this.toast(e.m, '', 3400); break; case 'bus': A.play('bus'); break;
      case 'boost': if (who) this.toast(who + ': ' + G.BOOSTS[e.b].n); break;
      case 'wetter': this.toast({ sonne: 'Die Sonne kommt raus. Alle zieht es nach draußen.', wolken: 'Es zieht sich zu.', regen: 'Regen! Alles drängt in die Halle.' }[e.w], '', 3200); break;
      case 'saison': this.toast(['Die Pisten werden ruhig.', 'Die ersten Gäste reisen an. Gleich ist Hochsaison.', 'Hochsaison! Jede Minute kommt eine volle Gondel.', 'Die Saison läuft aus.'][e.p], e.p === 2 ? 'gut' : '', 3400); if (e.p === 2) A.play('goal'); break;
      case 'miete': this.pop(22.5, 2.6, 39.5, 'Miete −' + fmt(e.a, 1), 1); break;
      case 'deal': { const q = G.DEALS[e.i]; A.play(e.ok ? 'big' : 'broke'); this.toast(e.ok ? `${q.n}: aus ${fmt(e.e, 1)} werden ${fmt(e.a, 1)}` : e.a ? `${q.n}: nur ${fmt(e.a, 1)} von ${fmt(e.e, 1)} zurück` : `${q.n} ist geplatzt. ${fmt(e.e, 1)} sind weg.`, e.ok ? 'gut' : 'schlecht', 4200); break; }
      case 'ereig': A.play('goal'); break; case 'ereigGo': A.play('bus'); break;
      case 'ereigEnd': A.play(e.ok ? 'big' : 'no'); this.toast(e.ok ? { turnier: 'Turnier gewonnen', kontrolle: 'Kontrolle bestanden', blog: 'Begeisterter Beitrag, der Andrang steigt' }[e.e] + ': +' + fmt(e.a, 1) : { turnier: 'Turnier verpasst. Beim nächsten Mal mehr Geräte.', kontrolle: 'Durchgefallen. Bußgeld ' + fmt(-e.a, 1), blog: 'Der Beitrag heißt: „War okay.“' }[e.e], e.ok ? 'gut' : 'schlecht', 3800); break;
      case 'black': if (e.on) { A.play('dark'); this.toast('Stromausfall! Tipp auf den Sicherungskasten hinten links.', 'schlecht', 5000); const f = G.FUSE; if (hypot(f[0] - V.c.x, f[1] - V.c.z) > V.c.d * .5) V.flyTo(f[0] + 3, f[1] + 3, 20); } else { A.play('fixed'); if (e.a) this.toast((who ? who + ' hat die Sicherung gefunden: +' : 'Strom ist wieder da: +') + fmt(e.a), 'gut'); } break;
      case 'reise': A.play('plot'); this.angekommen(e); break;
    }
  }
  levelUp(l) {
    if (this.mod) { this.lvLater = l; return; } const c = this.s.city, zeig = G.ORDER.filter(t => T[t].lvl === l && G.hat(t, c) && !T[t].proj), extra = []; if (T[G.projekt(c)].lvl === l) extra.push('Großprojekt ' + T[G.projekt(c)].n); for (const r in G.STAFF) if (G.STAFF[r].lvl === l) extra.push(G.STAFF[r].n); for (const k in G.BOOSTS) if (G.BOOSTS[k].lvl === l) extra.push(G.BOOSTS[k].n); G.PLOTS.forEach((p, i) => { if (i && G.plotLvl(c, i) === l) extra.push(G.PLOTN(c, i)); });
    const o = $('feier'); if (o) o.remove(); const e = el('div', { id: 'feier' }, el('h2', null, 'Ruf-Level ' + l), el('p', null, '+1 Idee für die Forschung' + (extra.length ? '. Neu: ' + extra.join(', ') : '')), zeig.length ? el('div', { cls: 'neu' }, zeig.slice(0, 4).map(t => el('figure', null, this.pic(t, 104, 76), T[t].n))) : null); this.feiern(e, zeig.length ? 4400 : 2800);
  }
  feiern(e, ms) { const o = $('feier'); if (o && o !== e) o.remove(); this.root.append(e); this.root.classList.add('feiert'); setTimeout(() => { e.remove(); if (!$('feier')) this.root.classList.remove('feiert'); }, ms); }
  fundFeier(n) { const r = G.SAMMLUNG[floor(n / 6)]; this.feiern(el('div', { id: 'feier', cls: 'fund' }, el('h2', null, 'Sammlerstück gefunden'), el('div', { cls: 'neu' }, el('figure', null, this.klein('s' + n, G.SAMMM[n], 104, 76, '#d9c8ef'), r.o[n % 6])), el('p', null, 'Reihe „' + r.n + '“. Du findest es unter Imperium, Sammlung.')), 4200); }

  /* ================= Bilder ================= */
  zeichne(src, w, h) { const c = el('canvas', { cls: 'bild', width: w * 2, height: h * 2 }), x = c.getContext('2d'), k = max(w * 2 / src.width, h * 2 / src.height), W = src.width * k, H = src.height * k; x.drawImage(src, (w * 2 - W) / 2, (h * 2 - H) / 2, W, H); return c; }
  pic(t, w, h, stufe = 0) { return this.zeichne(this.thumb(t, stufe), w, h); }
  thumb(t, stufe = 0) { const k = t + '.' + stufe; return this.bilder[k] || (this.bilder[k] = this.view.thumb(t, 158, 104, BG[T[t].tab], stufe)); }
  klein(k, P, w, h, bg) { return this.zeichne(this.bilder[k] || (this.bilder[k] = this.view.klein(P, 110, 84, bg)), w, h); }
  preload() { const L = G.ORDER.filter(t => G.hat(t, this.s.city)); const f = () => { if (!L.length) return; if (!this.bau && !document.hidden) this.thumb(L.shift()); setTimeout(f, 60); }; setTimeout(f, 600); }

  /* ================= Register ================= */
  panel(k, sub, fest) {
    if (this.open === k && !sub && !fest) return this.closePanel(); if (this.bau) this.bauEnde(true); if (this.open === 'platz') this.platzAus(); this.select(0); G.audio.play(this.open ? 'tap' : 'open'); this.open = k; if (sub) this.sub[k] = sub; this.reg.classList.add('offen'); this.hud.classList.toggle('platz', k === 'platz'); this.hud.classList.add('blattauf'); for (const q in this.griff) { this.griff[q].classList.toggle('auf', q === k); this.griff[q].setAttribute('aria-selected', q === k); }
    const r = REG.find(q => q.k === k) || REG[0]; this.blatt.hidden = false; this.blatt.style.setProperty('--f', `var(${r.f})`); this.blatt.style.color = r.c || '#fff'; this.view.shift = this.view.w < this.view.h ? 70 : 96; this['p_' + k]();
  }
  closePanel(quiet) { if (!this.open) return; if (this.open === 'platz') this.platzAus(); this.open = null; this.upd = null; this.reg.classList.remove('offen'); this.hud.classList.remove('platz', 'blattauf'); for (const q in this.griff) { this.griff[q].classList.remove('auf'); this.griff[q].setAttribute('aria-selected', 'false'); } this.blatt.hidden = true; this.view.shift = 0; if (!quiet) G.audio.play('close'); }
  head(...c) { return el('div', { cls: 'kopf' }, ...c, el('button', { cls: 'zu', 'aria-label': 'Schließen', html: I.zu, on: { click: () => this.closePanel() } })); }
  wheel(r) { r.addEventListener('wheel', e => { if (abs(e.deltaY) > abs(e.deltaX)) { r.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false }); return r; }
  /* Reiter mit Merkfunktion: [[Schlüssel, Name, Zusatz?]] */
  reiter(k, L, neu) { if (!L.some(q => q[0] === this.sub[k])) this.sub[k] = L[0][0]; const d = el('div', { cls: 'reiter' }, L.map(([id, n]) => el('button', { cls: id === this.sub[k] ? 'auf' : '', id: 'reiter-' + id, on: { click: () => { this.sub[k] = id; G.audio.play('tap'); neu(); } } }, n))); requestAnimationFrame(() => { const b = d.querySelector('.auf'); if (!b) return; const r = b.getBoundingClientRect(), q = d.getBoundingClientRect(); if (r.right > q.right) d.scrollLeft += r.right - q.right; }); return d; }
  priceBtn(b, t, c, art) { const k = t + '|' + c; if (b._k !== k) { b._k = k; b.textContent = ''; b.append(c === null ? t : el('span', null, t, el('small', null, art === 'i' ? c + (c === 1 ? ' Idee' : ' Ideen') : art === 't' ? fmt(c, 1) + ' Tickets' : [coin(), ' ', fmt(c, 1)]))); } b.classList.toggle('aus', c === null || (art === 'i' ? this.s.imp.ideen : art === 't' ? this.s.imp.tix : this.s.money) < c); }

  /* Karte eines Geräts, für Katalog und Bauplatz */
  karte(t) {
    const s = this.s, d = T[t], zu = d.lvl > s.lvl, pr = el('span', { cls: 'p zahl' }), hat = el('span', { cls: 'hat zahl', hidden: true }), f = el('i'); const c = el('button', { cls: 'karte' + (zu ? ' zuhoch' : ''), 'data-t': t, id: 'karte-' + t, 'aria-label': d.n }, this.pic(t, 158, 104), G.FAMCOL[d.fam] ? G.chip(d.fam) : null, el('span', { cls: 'n' }, d.n), pr, hat, zu ? null : el('span', { cls: 'fuell' }, f)); if (!zu && !s.seenT[t]) c.classList.add('neu');
    const upd = () => { const S = this.sim, n = S.count[t] || 0; hat.hidden = !n; set(hat, n + '×'); if (zu) { set(pr, 'ab Ruf-Level ' + d.lvl); return; } if (d.max && n >= d.max) { set(pr, d.max === 1 ? 'Steht schon' : 'Genug davon'); c.classList.add('arm'); f.parentNode.hidden = true; return; } const p = S.itemCost(t), q = fmt(p); if (pr._v !== q) { pr._v = q; pr.textContent = ''; pr.append(coin(), q); } const k = min(1, (this.s.money + (this.rueck || 0)) / p); c.classList.toggle('arm', k < 1); f.style.transform = `scaleX(${k.toFixed(3)})`; f.parentNode.hidden = k >= 1; }; return [c, upd, zu];
  }
  p_katalog() {
    const s = this.s, B = this.blatt; B.textContent = ''; const da = G.TABS.filter(t => G.ORDER.some(q => T[q].tab === t.id && G.hat(q, s.city))), tabs = el('div', { cls: 'reiter' }), regal = this.wheel(el('div', { cls: 'regal' })); for (const t of da) tabs.append(el('button', { cls: t.id === this.tab ? 'auf' : '', id: 'reiter-' + t.id, on: { click: () => { this.tab = t.id; G.audio.play('tap'); this.p_katalog(); } } }, t.n)); B.append(this.head(tabs), regal);
    const L = G.ORDER.filter(t => T[t].tab === this.tab && G.hat(t, s.city)).sort((a, b) => T[a].lvl - T[b].lvl), U = []; let locked = 0;
    for (const t of L) { if (T[t].lvl > s.lvl && ++locked > 3) continue; const [c, u, zu] = this.karte(t); this.cardDrag(c, t, zu); regal.append(c); U.push(u); }
    this.upd = () => U.forEach(f => f()); this.upd(); regal.scrollLeft = this['sc' + this.tab] || 0; regal.addEventListener('scroll', () => { this['sc' + this.tab] = regal.scrollLeft; }, { passive: true });
  }
  /* Karte antippen oder nach oben auf einen Platz ziehen */
  cardDrag(c, t, zu) {
    let st = null; c.addEventListener('pointerdown', e => { st = { x: e.clientX, y: e.clientY, id: e.pointerId }; }); c.addEventListener('pointermove', e => { if (!st || st.id !== e.pointerId || zu) return; const dx = e.clientX - st.x, dy = e.clientY - st.y; if (dy < -26 && abs(dy) > abs(dx) * 1.2) { const id = st.id; st = null; c._drag = 1; setTimeout(() => { c._drag = 0; }, 400); this.startBuy(t, { px: e.clientX, py: e.clientY, pid: id, type: e.pointerType }); } });
    const end = () => { st = null; }; c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end); c.addEventListener('click', () => { if (c._drag) return; if (zu) { this.toast(T[t].n + ' gibt es ab Ruf-Level ' + T[t].lvl); G.audio.play('no'); return; } this.startBuy(t); });
  }

  /* ================= Freien Platz antippen: Was kommt hierhin? ================= */
  platz(id, tausch) { this.pl = id; this.wahl = null; this.tausch = tausch ? 1 : 0; const p = this.sim.slot.get(id), V = this.view, x = p.x + p.w / 2, z = p.z + p.d / 2; this.panel('platz', null, 1); if (hypot(x - V.c.tx, z - V.c.tz) > V.c.td * .24 || p.w > V.c.td * .5 || V.c.td > 46) V.flyTo(x, z, max(min(V.c.td, 30), p.w * 2.6), undefined, .5); }
  platzAus() { this.wahl = null; this.view.slotMode = null; this.view.setGhost(null); if (this.tausch) this.view.sel = 0; this.rueck = 0; }
  p_platz() {
    const S = this.sim, s = this.s, p = S.slot.get(this.pl), B = this.blatt, V = this.view; if (!p) return this.closePanel(true); const alt = this.tausch ? S.auf.get(p.id) : null; this.rueck = alt ? S.worth(alt) : 0; V.slotMode = { s: p.s, ziel: p.id }; V.sel = alt ? alt.id : 0; B.textContent = ''; const regal = this.wheel(el('div', { cls: 'regal' })), U = [], txt = el('p'), los = el('button', { cls: 'knopf rot', id: 'platz-ok', hidden: true, on: { click: () => this.platzBauen() } });
    B.append(this.head(el('div', { cls: 'titel' }, el('h2', null, (alt ? T[alt.t].n + ' ersetzen' : PLATZ[p.s]) + ', ' + G.PLOTN(s.city, p.plot)), txt), los), regal); this.plB = { txt, los };
    const L = G.ORDER.filter(t => T[t].s === p.s && G.hat(t, s.city) && !(alt && alt.t === t)).sort((a, b) => (T[a].lvl > s.lvl) - (T[b].lvl > s.lvl) || (T[a].lvl > s.lvl ? T[a].lvl - T[b].lvl : T[b].lvl - T[a].lvl)); let zuN = 0;
    for (const t of L) { if (T[t].lvl > s.lvl && ++zuN > 2) continue; const [c, u, zu] = this.karte(t); c.addEventListener('click', () => { if (zu) { this.toast(T[t].n + ' gibt es ab Ruf-Level ' + T[t].lvl); G.audio.play('no'); return; } if (this.wahl === t) return this.platzBauen(); this.wahl = t; G.audio.play('pick'); for (const q of regal.children) q.classList.toggle('wahl', q === c); if (!alt) V.setGhost({ t, p: p.id }); this.platzText(); }); regal.append(c); U.push(u); }
    if (!L.length) regal.append(el('p', { cls: 'leer' }, 'Für diese Größe gibt es hier noch nichts.')); this.upd = () => { U.forEach(f => f()); this.platzText(); }; this.upd();
  }
  platzText() {
    const S = this.sim, p = S.slot.get(this.pl), B = this.plB, t = this.wahl; if (!B || !p) return; if (!t) { set(B.txt, this.tausch ? 'Du bekommst ' + fmt(this.rueck) + ' Groschen zurück und rechnest sie an.' : this.raumText(p.plot)); B.los.hidden = true; return; }
    set(B.txt, this.wirkung(t, p.plot)); B.los.hidden = false; const c = S.itemCost(t) - (this.rueck || 0); this.priceBtn(B.los, c < 0 ? 'Ersetzen, du bekommst' : this.tausch ? 'Ersetzen' : 'Aufstellen', abs(c)); if (c < 0) B.los.classList.remove('aus'); B.los.classList.toggle('rot', !B.los.classList.contains('aus'));
  }
  platzBauen() { const t = this.wahl, p = this.pl, w = this.tausch; if (!t) return; this.act({ k: 'buy', t, p, ...(w ? { tausch: 1 } : {}) }, r => { if (r.ok) this.closePanel(true); }); }
  /* Was macht dieses Gerät aus dem Raum? */
  raumText(i) { const R = this.sim.raum[i]; if (!R) return ''; if (R.themen.length) return `Raumthema ${R.themen.map(f => G.FAM[f]).join(' und ')}: +${proz(R.bonus)} für passende Geräte.`; return R.top ? `Noch kein Thema: ${G.FAM[R.top]} füllt ${proz(R.share)}, ab 60 % gibt es einen Bonus.` : 'Noch leer. 60 % Geräte einer Familie geben dem Raum ein Thema.'; }
  wirkung(t, i) {
    const S = this.sim, d = T[t], R = S.raum[i]; if (!d.pay || d.need || !R) return d.txt; const g = G.SIZES[d.s].g, ges = R.ges, v = (R.fam[d.fam] || 0) + g, sh = min(1, v / max(1, ges)), hat = R.themen.includes(d.fam); if (hat) return `${d.txt} Passt zum Thema ${G.FAM[d.fam]}: +${proz(R.bonus)}.`;
    return d.txt + ' ' + (sh >= .599 ? `Damit bekommt der Raum das Thema ${G.FAM[d.fam]}.` : `${G.FAM[d.fam]} füllt dann ${proz(sh)} des Raums, ab 60 % gibt es das Thema.`);
  }

  /* ================= Gerät antippen ================= */
  select(id) { if (this.sel === id) return; this.sel = id; this.view.sel = id; this.hud.classList.toggle('auswahl', !!id); const V = this.view; if (!id) { this.geraet.hidden = true; if (!this.open) V.shift = 0; return; } this.closePanel(true); G.audio.play('tap'); this.p_geraet();
    /* Am Handy liegt das Blatt über der unteren Hälfte: Gerät nach oben holen */
    if (innerWidth <= 720 && innerHeight > 560) { V.shift = min(250, this.geraet.offsetHeight * .46); const D = this.sim.D.get(id); if (D) V.flyTo(D.c[0], D.c[1], V.c.td, undefined, .4); } }
  p_geraet() {
    const S = this.sim, it = S.byId.get(this.sel), B = this.geraet; if (!it) return this.select(0); const d = T[it.t], id = it.id, D = S.D.get(id), E = this.gE = {}, bauend = d.proj && it.ph < 4; B.textContent = ''; B.hidden = false; B.classList.toggle('kurz', !d.pay);
    B.append(el('div', { cls: 'oben' }, el('div', null, el('h3', null, d.n), el('p', null, (G.FAMCOL[d.fam] ? G.FAM[d.fam] + ', ' : '') + G.PLOTN(this.s.city, D.plot))), el('button', { cls: 'zu', 'aria-label': 'Schließen', html: I.zu, on: { click: () => { this.select(0); G.audio.play('close'); } } })));
    if (bauend) { B.append(el('p', { cls: 'satz' }, d.txt), el('div', { cls: 'phasen' }, [1, 2, 3, 4].map(i => el('i', { cls: i <= it.ph ? 'an' : '' }))), el('p', { cls: 'satz' }, `Bauabschnitt ${it.ph} von 4 steht. Nach dem vierten öffnet es, und ${this.s.city < 5 ? 'der Weg ' + G.CITIES[this.s.city + 1].hin + ' ist frei.' : 'du hast alles erreicht.'}`), E.bau = el('button', { cls: 'knopf gross rot', id: 'weiterbau', on: { click: () => this.act({ k: 'bau', id }, r => { if (r.ok && this.sel === id) this.p_geraet(); }) } })); return this.updGeraet(); }
    if (d.pay) {
      const tr = G.tier(it.l), nx = tr < G.TIERS && !d.need && !d.proj; B.append(el('div', { cls: 'aussehen' }, this.pic(it.t, 148, 97, tr), tr < G.TIERS ? el('div', { cls: 'danach' }, this.pic(it.t, 104, 68, tr + 1), el('span', null, 'Stufe ' + (tr + 1) * G.STEP), el('b', null, G.TIERN[tr + 1])) : el('div', { cls: 'danach' }, el('b', null, 'Legende'), el('span', null, 'Mehr Gold passt nicht dran.'))));
      B.append(el('div', null, el('div', { cls: 'stufe' }, E.l = el('b'), E.nx = el('span')), el('div', { cls: 'balken' }, E.b = el('i'))));
      B.append(el('dl', null, el('dt', null, 'Pro Spiel'), E.pay = el('dd'), el('dt', null, 'Auslastung'), E.use = el('dd'), E.zt = el('dt', null, 'Raumthema'), E.z = el('dd'), E.at = el('dt', null, 'Ambiente'), E.a = el('dd'), el('dt', null, 'Zustand'), E.w = el('dd')));
      if (!d.need) { E.sp = el('div', { cls: 'spez' }); G.SPEC.forEach((q, i) => { const w = it.sp && it.sp[i]; if (it.l < q.lvl && i && !(it.sp && it.sp[0])) return; E.sp.append(el('button', { cls: w ? 'hat' : it.l >= q.lvl ? 'neu' : 'spaeter', id: 'spez-' + i, on: { click: () => it.l >= q.lvl ? this.spezFenster(id, i) : this.toast('Spezialisieren geht ab Stufe ' + q.lvl) } }, w ? [el('b', null, q.o[w].n), el('small', null, q.o[w].txt)] : it.l >= q.lvl ? el('b', null, 'Spezialisierung wählen') : el('small', null, 'Spezialisierung ab Stufe ' + q.lvl))); }); B.append(E.sp); }
      B.append(el('div', { cls: 'kauf' }, el('div', { cls: 'wahl', role: 'group', 'aria-label': 'Stufen pro Tippen' }, [[1, '1'], ['u', 'Umbau'], ['m', 'Max']].map(([m, n]) => el('button', { cls: this.mult === m ? 'auf' : '', on: { click: e => { this.mult = m; [...e.currentTarget.parentNode.children].forEach(q => q.classList.toggle('auf', q === e.currentTarget)); G.audio.play('tap'); this.updGeraet(); } } }, n))), E.up = el('button', { cls: 'knopf rot', id: 'auf' }, el('span', null, 'Aufrüsten'), E.uc = el('small'))));
      let h = 0; const go = () => { const i = this.sim.byId.get(id); if (!i) return stop(); this.act({ k: 'up', id, n: this.upN(i) }, r => { if (!r.ok) stop(); }); }, stop = () => { clearInterval(h); clearTimeout(this.hT); h = 0; }; E.up.addEventListener('pointerdown', () => { stop(); this.hT = setTimeout(() => { h = setInterval(() => { if (!E.up.isConnected) return stop(); go(); }, 130); E.up._h = 1; }, 420); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) E.up.addEventListener(n, stop); E.up.addEventListener('click', () => { if (E.up._h) { E.up._h = 0; return; } go(); });
    } else { B.append(this.pic(it.t, 290, 120), el('p', { cls: 'satz' }, d.txt)); if (it.t === 'theke') B.append(el('button', { cls: 'knopf gelb', id: 'zum-regal', on: { click: () => this.panel('buero', 'preise') } }, 'Preisregal öffnen')); }
    const M = []; if (d.spiel) M.push(['spiel', 'Selbst spielen', () => this.spielen(d.spiel, id)]); if (!d.proj) M.push(['weg', 'Umstellen', () => this.startMove(id)], ['tausch', 'Ersetzen', () => { const p = this.sim.byId.get(id).p; this.select(0); this.platz(p, 1); }], ['verkauf', 'Verkaufen', () => this.sellAsk(id)]);
    if (M.length) B.append(el('div', { cls: 'mehr', style: `grid-template-columns:repeat(${M.length},1fr)` }, M.map(([k, n, f]) => el('button', { cls: 'knopf aus' + (k === 'spiel' ? ' spiel' : ''), id: 'g-' + k, html: I[k], on: { click: f } }, n)))); this.updGeraet();
  }
  upN(it) { return this.mult === 'u' ? min(G.MAXSTUFE - it.l || 1, G.STEP - it.l % G.STEP) : this.mult === 'm' ? max(1, this.sim.upMax(it)) : 1; }
  updGeraet() {
    const S = this.sim, it = S.byId.get(this.sel); if (!it) return this.select(0); const d = T[it.t], E = this.gE, D = S.D.get(it.id), R = S.R.get(it.id); if (E.bau) { if (it.ph >= 4) return this.p_geraet(); const c = S.bauCost(it); this.priceBtn(E.bau, 'Bauabschnitt ' + (it.ph + 1), c); E.bau.classList.toggle('rot', this.s.money >= c); return; } if (!d.pay || !E.l) return;
    const r = it.l % G.STEP, voll = it.l >= G.MAXSTUFE; set(E.l, 'Stufe ' + it.l); set(E.nx, voll ? 'höchste Stufe' : `Umbau bei ${it.l - r + G.STEP}`); E.b.style.transform = `scaleX(${voll ? 1 : (r / G.STEP).toFixed(3)})`;
    set(E.pay, fmt(S.payOf(it))); set(E.use, R ? proz(min(1, R.use / max(8, R.age || 1))) : '–'); const th = S.thema(it), rm = S.raum[D.plot]; set(E.z, th ? '+' + proz(th) : 'passt nicht'); E.z.hidden = E.zt.hidden = !!d.need; const ab = rm ? S.ambBonus(rm.amb) : 0; set(E.a, ab > .005 ? '+' + proz(ab) : 'keine Deko im Raum'); set(E.w, it.b ? 'Defekt, antippen!' : S.spec(it, 'zaeh') ? 'Unkaputtbar' : it.w > .75 ? 'Klappert' : it.w > .4 ? 'Gebraucht' : 'Gut');
    const n = this.upN(it), c = S.upCost(it, n), ok = this.s.money >= c && !voll; set(E.uc, voll ? 'fertig' : n + (n > 1 ? ' Stufen für ' : ' Stufe für ') + fmt(c, 1)); E.up.classList.toggle('rot', ok); E.up.classList.toggle('aus', !ok);
  }
  sellAsk(id) { const it = this.sim.byId.get(id); if (!it) return; const c = this.sim.worth(it); this.modal(el('h2', null, T[it.t].n + ' verkaufen?'), el('p', null, `Du bekommst ${fmt(c)} Groschen. Das sind ${this.sim.f.c2 ? 90 : 60} % von dem, was drinsteckt.`), el('div', { cls: 'zeile' }, el('button', { cls: 'knopf gross', on: { click: () => this.closeModal() } }, 'Behalten'), el('button', { cls: 'knopf gross rot', id: 'verkauf-ja', on: { click: () => { this.closeModal(); this.select(0); this.act({ k: 'sell', id }); } } }, 'Verkaufen'))); }
  plotAsk(i) {
    const S = this.sim, s = this.s, p = G.PLOTS[i], st = S.plotState(i), n = G.PLOTN(s.city, i), [x, z, w, d] = p.r; if (st !== 'open') { this.view.flyTo(x + w / 2, z + d / 2, max(24, max(w, d) * 2.2)); this.toast(st === 'lvl' ? n + ': ab Ruf-Level ' + G.plotLvl(s.city, i) : n + ' grenzt noch nicht an deine Halle'); return; }
    const c = S.plotCost(i); if (s.money < c) { this.toast('Für ' + n + ' fehlen ' + fmt(c - s.money) + ' Groschen'); G.audio.play('no'); return; } this.modal(el('h2', null, n + ' übernehmen?'), el('p', null, this.platzZahl(i)), el('div', { cls: 'zeile' }, el('button', { cls: 'knopf gross', on: { click: () => this.closeModal() } }, 'Abbrechen'), el('button', { cls: 'knopf gross rot', id: 'plot-ja', on: { click: () => { this.closeModal(); this.act({ k: 'plot', i }); } } }, coin(), fmt(c, 1))));
  }
  /* "3 kleine, 2 mittlere Plätze und 2 Nischen" */
  platzZahl(i) { const c = {}; for (const p of this.sim.slots) if (p.plot === i) c[p.s] = (c[p.s] || 0) + 1; const N = { xl: ['Bauplatz fürs Großprojekt', 'Bauplätze'], x: ['Platz für Fahrgeschäfte', 'Plätze für Fahrgeschäfte'], l: ['großer Platz', 'große Plätze'], m: ['mittlerer Platz', 'mittlere Plätze'], s: ['kleiner Platz', 'kleine Plätze'], d: ['Nische', 'Nischen'] }, L = Object.keys(N).filter(k => c[k]).map(k => c[k] + ' ' + N[k][c[k] > 1 ? 1 : 0]); return (L.length > 1 ? L.slice(0, -1).join(', ') + ' und ' : '') + L[L.length - 1] + '.'; }

  /* ================= Aufstellen aus dem Katalog, Umstellen =================
     this.bau = { t, id (beim Umstellen), p (gewählter Platz oder null), von }
     Achtung: Platz-Nummern beginnen bei 0 */
  startBuy(t, zug) {
    const S = this.sim, d = T[t], c = S.itemCost(t); if (d.max && (S.count[t] || 0) >= d.max) { this.toast('Davon steht schon genug'); return G.audio.play('no'); } if (this.s.money < c) { this.toast('Für ' + d.n + ' fehlen ' + fmt(c - this.s.money) + ' Groschen'); return G.audio.play('no'); }
    const frei = S.frei(t), V = this.view; if (!frei.length && !S.s.items.some(i => T[i.t].s === d.s && !T[i.t].proj)) { const i = G.PLOTS.findIndex((p, k) => !this.s.plots.includes(k) && S.slots.some(q => q.plot === k && q.s === d.s)); this.toast(PLATZ[d.s] + ' fehlt.' + (i >= 0 ? ' Den gibt es hier: ' + G.PLOTN(this.s.city, i) + ', ab Ruf-Level ' + G.plotLvl(this.s.city, i) + '.' : ''), 'schlecht', 4200); return G.audio.play('no'); }
    this.back = this.open === 'katalog' && !zug; if (zug) { this.reg.classList.add('weg'); this.upd = null; V.shift = 0; this.held = 1; try { V.canvas.setPointerCapture(zug.pid); } catch (e) { } this.ptr.set(zug.pid, { x: zug.px, y: zug.py, sx: zug.px, sy: zug.py, t: performance.now(), type: zug.type, m: 1 }); this.dragG = zug.pid; } else this.closePanel(true);
    /* bester freier Platz: passendes Thema zuerst, dann nah an der Kamera */
    let best = null, bs = 1e9; for (const p of frei) { const R = S.raum[p.plot], q = hypot(p.x + p.w / 2 - V.c.tx, p.z + p.d / 2 - V.c.tz) - (R && !d.need && (R.themen.includes(d.fam) || R.top === d.fam) ? 14 : 0); if (q < bs) { bs = q; best = p; } }
    G.audio.play('pick'); this.bauStart({ t, id: 0, p: zug || !best ? null : best.id, von: null, voll: !frei.length }); if (zug) this.zuPlatz(zug.px, zug.py, zug.type); else if (best) { const x = best.x + best.w / 2, z = best.z + best.d / 2; if (hypot(x - V.c.tx, z - V.c.tz) > V.c.td * .26 || best.w > V.c.td * .4) V.flyTo(x, z, max(V.c.td, best.w * 2.6), undefined, .5); }
  }
  startMove(id, zug) { const it = this.sim.byId.get(id); if (!it) return; if (T[it.t].proj) { this.toast('Das Großprojekt bleibt, wo es ist'); return; } this.select(0); this.closePanel(true); this.back = false; if (zug) this.dragG = zug.pid; G.audio.play('pick'); this.bauStart({ t: it.t, id, p: null, von: it.p }); }
  bauStart(b) { this.bau = b; this.select(0); this.reg.classList.add('weg'); this.setzen.hidden = false; const B = this.setzen; B.textContent = ''; B.append(this.gH = el('div', { cls: 'hinweis' }), el('div', { cls: 'reihe' }, el('button', { cls: 'knopf gross', id: 'bau-ab', on: { click: () => this.bauEnde() } }, 'Abbrechen'), this.gO = b.id ? null : el('button', { cls: 'knopf gross rot', id: 'bau-ok', on: { click: () => this.confirm() } }))); this.setZiel(b.p, 1); this.slow(); }
  setZiel(p, still) { const b = this.bau; if (!b || (b.p === p && !still)) return; b.p = p; this.view.slotMode = { s: T[b.t].s, t: b.t, ziel: p, von: b.von, tausch: b.id || b.voll ? 1 : 0 }; const da = p !== null, alt = da && this.sim.auf.get(p); this.view.setGhost(da && !(alt && alt.id !== b.id && !b.id) ? { t: b.t, p } : null); if (!still) G.audio.play('tap'); this.updSetzen(); }
  updSetzen() {
    const b = this.bau, S = this.sim, d = T[b.t]; if (!b || !this.gH) return; const p = b.p !== null && S.slot.get(b.p), alt = p && S.auf.get(p.id), c = S.itemCost(b.t) - (alt ? S.worth(alt) : 0), arm = !b.id && this.s.money < c; let t, k = '';
    if (b.id) t = alt && alt.id !== b.id ? 'Tauscht den Platz mit: ' + T[alt.t].n : d.n + ' umstellen: Tipp auf einen markierten Platz. Blaue Plätze tauschen.'; else if (!p) t = b.voll ? 'Kein freier Platz dieser Größe. Tipp auf ein Gerät, das weichen soll.' : 'Zieh auf einen markierten Platz.'; else if (arm) { t = 'Es fehlen ' + fmt(c - this.s.money) + ' Groschen'; k = ' schlecht'; } else t = alt ? `Ersetzt ${T[alt.t].n}, du bekommst ${fmt(S.worth(alt), 1)} zurück.` : this.wirkung(b.t, p.plot);
    if (this.gH._t !== t + k) { this.gH._t = t + k; this.gH.textContent = t; this.gH.className = 'hinweis' + k; } if (this.gO) { const no = !p || arm, q = fmt(max(0, c), 1); if (this.gO._k !== q) { this.gO._k = q; this.gO.textContent = ''; this.gO.append(el('span', { cls: 'zwei' }, 'Aufstellen', el('small', null, coin(), ' ', q))); } this.gO.classList.toggle('rot', !no); this.gO.classList.toggle('aus', no); }
  }
  /* Platz unter dem Finger, mit etwas Nachsicht */
  platzBei(x, z, n = 2.6) { const b = this.bau, S = this.sim; let best = null, bd = n; for (const p of S.slots) { if (p.s !== T[b.t].s || !this.s.plots.includes(p.plot)) continue; const it = S.auf.get(p.id); if (it && !(b.id || b.voll)) continue; if (it && T[it.t].proj) continue; const dx = max(p.x - x, 0, x - p.x - p.w), dz = max(p.z - z, 0, z - p.z - p.d), q = hypot(dx, dz) + hypot(p.x + p.w / 2 - x, p.z + p.d / 2 - z) * .01; if (q < bd) { bd = q; best = p; } } return best; }
  zuPlatz(px, py, type) { const q = this.view.ground(px, py - (type === 'touch' ? 46 : 0)); if (!q) return; const p = this.platzBei(q.x, q.z, 3); this.setZiel(p ? p.id : null); }
  confirm() { const b = this.bau; if (!b) return; if (b.p === null) { this.toast('Tipp auf einen markierten Platz'); return; } if (b.id) { if (b.p === b.von) return this.bauEnde(); return this.act({ k: 'move', id: b.id, p: b.p }, () => this.bauEnde(true)); } const alt = this.sim.auf.get(b.p); this.act({ k: 'buy', t: b.t, p: b.p, ...(alt ? { tausch: 1 } : {}) }, r => { if (r.ok) { const z = this.back && this.s.goal > 0; this.bauEnde(true); if (z) this.panel('katalog'); } }); }
  bauEnde(quiet) { if (!this.bau) return; const z = this.back && !quiet; this.bau = null; this.dragG = null; this.edge = null; this.view.slotMode = null; this.view.setGhost(null); this.setzen.hidden = true; if (this.held) { this.held = 0; this.closePanel(true); } this.reg.classList.remove('weg'); if (!quiet) G.audio.play('close'); if (z) this.panel('katalog'); this.back = false; this.slow(); }

  /* ================= Finger, Maus, Tastatur ================= */
  input() {
    const c = this.view.canvas, P = this.ptr, V = this.view; const zoom = (f, x, y) => { const a = V.ground(x, y), C = V.c, d0 = C.td; C.td = max(7, min(V.maxD(), C.td * f)); if (a) { const k = 1 - C.td / d0; C.tx += (a.x - C.tx) * k; C.tz += (a.z - C.tz) * k; } V.fly = null; };
    c.addEventListener('pointerdown', e => {
      G.audio.unlock(); if (!this.live) return; try { c.setPointerCapture(e.pointerId); } catch (q) { } V.fly = null; V.c.vx = V.c.vz = 0; const p = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), type: e.pointerType, b: e.button, m: 0 }; P.set(e.pointerId, p); clearTimeout(this.lp);
      if (P.size === 1) { if (!this.bau && !this.open && e.button === 0) this.lp = setTimeout(() => { if (p.m || P.size !== 1 || !P.has(e.pointerId)) return; const h = V.pick(p.x, p.y); if (h && h.item && !h.item.b) { p.m = 2; this.startMove(h.item.id, { pid: e.pointerId }); } }, 450); } else { this.dragG = null; this.pin = null; }
    });
    c.addEventListener('pointermove', e => {
      const p = P.get(e.pointerId); if (!p) return; const ox = p.x, oy = p.y; p.x = e.clientX; p.y = e.clientY; if (!p.m && hypot(p.x - p.sx, p.y - p.sy) > (p.type === 'touch' ? 9 : 5)) { p.m = 1; clearTimeout(this.lp); } if (!p.m) return; const C = V.c;
      if (P.size === 1) {
        if (this.dragG === e.pointerId && this.bau) { if (p.m === 2 && hypot(p.x - p.sx, p.y - p.sy) < 14) return; p.z = 1; this.zuPlatz(p.x, p.y, p.type); this.edge = [p.x, p.y]; return; } this.edge = null; if (p.b === 2) { C.tyaw -= (p.x - ox) * .006; return; }
        const a = V.ground(ox, oy), b = V.ground(p.x, p.y); if (a && b) { const dx = a.x - b.x, dz = a.z - b.z, k = min(1, C.d * .12 / (hypot(dx, dz) + 1e-6)); C.tx += dx * k; C.tz += dz * k; C.x = C.tx; C.z = C.tz; V.place(C.x, C.z, C.d, C.yaw); const n = performance.now(), dt = max(8, n - (this.mt || n - 16)) / 1000; this.mt = n; C.vx = C.vx * .6 + dx * k / dt * .4; C.vz = C.vz * .6 + dz * k / dt * .4; V.drag = 1; }
      } else if (P.size === 2) {
        const [a, b] = [...P.values()], d = hypot(a.x - b.x, a.y - b.y), an = Math.atan2(b.y - a.y, b.x - a.x), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        if (this.pin) { const q = this.pin; zoom(max(.8, min(1.25, q.d / max(20, d))), mx, my); let da = an - q.an; if (da > Math.PI) da -= Math.PI * 2; if (da < -Math.PI) da += Math.PI * 2; q.sum = (q.sum || 0) + da; if (abs(q.sum) > .12) C.tyaw += da; const g0 = V.ground(q.mx, q.my), g1 = V.ground(mx, my); if (g0 && g1) { C.tx += g0.x - g1.x; C.tz += g0.z - g1.z; } C.x += (C.tx - C.x) * .6; C.z += (C.tz - C.z) * .6; C.d += (C.td - C.d) * .6; C.yaw += (C.tyaw - C.yaw) * .6; V.place(C.x, C.z, C.d, C.yaw); q.d = d; q.an = an; q.mx = mx; q.my = my; } else this.pin = { d, an, mx, my };
      }
    });
    const up = e => {
      const p = P.get(e.pointerId); if (!p) return; P.delete(e.pointerId); clearTimeout(this.lp); this.pin = null; this.edge = null; if (!P.size) { V.drag = 0; if (performance.now() - (this.mt || 0) > 90) V.c.vx = V.c.vz = 0; } else for (const q of P.values()) q.m = 1;
      if (this.dragG === e.pointerId) { this.dragG = null; if (this.bau && p.z && this.bau.p !== null) return this.confirm(); if (this.held) return this.bauEnde(); if (p.m) return; }
      if (e.type === 'pointerup' && !p.m && p.b !== 2 && performance.now() - p.t < 450 && !P.size) this.tap(p.x, p.y, p.type);
    }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); c.addEventListener('contextmenu', e => e.preventDefault());
    /* Sonst klickt der Browser nach dem Antippen noch einmal auf das Blatt, das gerade unter dem Finger aufgegangen ist */
    c.addEventListener('touchend', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
    c.addEventListener('wheel', e => { e.preventDefault(); if (this.live) zoom(Math.exp(max(-60, min(60, e.deltaY)) * .0022), e.clientX, e.clientY); }, { passive: false });
    for (const n of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(n, e => e.preventDefault(), { passive: false }); document.addEventListener('dblclick', e => e.preventDefault(), { passive: false });
    this.keys = new Set(); addEventListener('keydown', e => { if (e.target.matches && e.target.matches('input,textarea,select')) return; const k = e.key.toLowerCase(); if (!this.live || (this.mod && k !== 'escape')) return; if (k === 'escape') { if (this.mod) { if (!this.hard) this.closeModal(); } else if (this.bau) this.bauEnde(); else if (this.open) this.closePanel(); else this.select(0); } else if (k === 'f' && FS.can) FS.toggle(); else if (k === 'enter' && !(e.target.matches && e.target.matches('button'))) { if (this.bau) this.confirm(); else if (this.open === 'platz') this.platzBauen(); } else if (/^[1-5]$/.test(k) && !this.bau) this.panel(REG[+k - 1].k); else this.keys.add(k); }); addEventListener('keyup', e => this.keys.delete(e.key.toLowerCase())); addEventListener('blur', () => this.keys.clear());
  }
  steer(dt) {
    const C = this.view.c, K = this.keys, sp = C.td * .75 * dt, f = (K.has('w') || K.has('arrowup') ? 1 : 0) - (K.has('s') || K.has('arrowdown') ? 1 : 0), r = (K.has('d') || K.has('arrowright') ? 1 : 0) - (K.has('a') || K.has('arrowleft') ? 1 : 0), dreh = (ex, ey, k) => { const s = Math.sin(C.tyaw), c = Math.cos(C.tyaw); C.tx += (ex * c - ey * s) * sp * k; C.tz += (-ex * s - ey * c) * sp * k; };
    if (f || r) { dreh(r, f, 1); this.view.fly = null; } if (K.has('q')) C.tyaw -= dt * 1.6; if (K.has('e')) C.tyaw += dt * 1.6;
    if (this.edge && this.dragG) { const [x, y] = this.edge, w = this.view.w, h = this.view.h, m = 54, ex = x < m ? -1 : x > w - m ? 1 : 0, ey = y < m + 60 ? 1 : y > h - m ? -1 : 0; if (ex || ey) dreh(ex, ey, .8); }
  }

  tap(x, y, type) {
    const V = this.view, h = V.pick(x, y, type === 'touch' ? 1 : 0);
    if (this.bau) { const b = this.bau, q = V.ground(x, y), p = h && h.item && T[h.item.t].s === T[b.t].s && (b.id || b.voll) ? this.sim.slot.get(h.item.p) : q && this.platzBei(q.x, q.z, 1.6); if (!p) return this.toast('Tipp auf einen markierten Platz'); if (b.p === p.id) return this.confirm(); this.setZiel(p.id); if (b.id) this.confirm(); return; }
    if (!h) return this.clear(); if (h.coin) return this.act({ k: 'coin' }); if (h.fuse) return this.act({ k: 'fuse' }); if (h.trash) return this.act({ k: 'trash', id: h.trash[0] });
    if (h.slot) { if (this.open === 'platz' && this.pl === h.slot.id) return this.closePanel(); return this.platz(h.slot.id); }
    if (h.item) { if (h.item.b) return this.act({ k: 'fix', id: h.item.id }); if (this.open) this.closePanel(true); return this.sel === h.item.id ? this.select(0) : this.select(h.item.id); }
    if (h.crew) return this.say(h.crew, 1); if (h.vis) return this.say(h.vis, 0); if (h.plot) { const st = this.sim.plotState(h.plot); if (st === 'open' || st === 'lvl') return this.plotAsk(h.plot); } this.clear();
  }
  clear() { this.sprech.hidden = true; if (this.sel) this.select(0); else if (this.open) this.closePanel(); this.ziel.classList.remove('auf'); }
  say(q, crew) {
    const s = this.s; let n, t; if (crew) {
      const m = s.staff.find(e => e.id === q.id); n = m ? `${m.n}, ${G.STAFF[m.r].n}` : ''; const w = { putz: ['Hier war gestern noch sauber.', 'Wer wirft denn hier Bananen hin?', 'Der Eimer ist in der Nische. In der Nische!'], technik: ['Der Tilt ist kein Fehler, der ist Absicht.', 'Einmal draufhauen, dann läuft es wieder.', 'Hast du es schon mal aus- und wieder angemacht?'], anim: ['Es ist sehr warm hier drin.', 'Ich winke, also bin ich.', 'Bitte nicht am Schwanz ziehen.'], kellner: ['Pommes? Cola? Pommes mit Cola?', 'Alles frisch von heute Morgen.'], chef: ['Zahlen gut, Stimmung besser.', 'Ich hab das im Griff. Fahr ruhig nach Hause.'] }, L = w[q.r] || ['Hallo.']; t = L[floor(this.t) % L.length];
    } else {
      const g = G.GAST[q.k]; n = { vip: 'VIP', party: 'Geburtstagskind', amt: 'Ordnungsamt', blog: 'Influencer', kind: 'Kind', profi: 'Profi', fam: 'Familienausflug', tour: 'Tourist', sammel: 'Sammler' }[q.k] || (g && g.n) || ''; const it = q.it && this.sim.byId.get(q.it), eigen = { amt: ['Ich notiere nur.', 'Ist das da Ketchup?'], blog: ['Leute, ihr glaubt nicht, wo ich bin.', 'Kann mal jemand das Licht schöner machen?'], sammel: ['Mir fehlt nur noch der Bär.', 'Tickets sind auch eine Währung.'], tour: ['Bei uns zu Hause gibt es das nicht.', 'Bitte ein Foto mit dem Automaten.'], vip: ['Haben Sie das auch in Gold?', 'Ich zahle bar. Immer.'] }[q.k];
      t = q.ic === 7 ? 'Ich hab Hunger.' : q.ic === 8 ? 'Gibt es hier irgendwo was zu trinken?' : q.ic === 9 ? 'Wo ist denn hier das Klo?' : q.ic === 3 ? 'Das Ding ist kaputt!' : q.ic === 4 ? 'Alles besetzt.' : q.ic === 5 ? 'So lange warte ich nicht.' : eigen && q.id % 3 ? eigen[q.id % 2] : q.st === 'play' || q.st === 'ride' ? ['Nicht ansprechen, ich bin kurz vorm Rekord.', 'Nur noch eine Runde.', 'Ich hab den Dreh raus!', 'Das zählt nicht, ich war abgelenkt.'][q.id % 4] : q.st === 'queue' ? 'Bin gleich dran.' : q.st === 'out' || q.st === 'bye' ? ['Das war gut. Ich komm wieder.', 'Mein ganzes Kleingeld ist weg.'][q.id % 2] : it ? 'Auf zum ' + T[it.t].n + '!' : ['Mal schauen, was es hier gibt.', 'Riecht nach Popcorn und Teppich.', 'So einen Teppich will ich auch.'][q.id % 3];
    }
    this.sp = { id: q.id, crew, l: 3.4 }; this.view.selC = crew ? q.id : 0; this.sprech.textContent = ''; if (n) this.sprech.append(el('b', null, n)); this.sprech.append(t); this.sprech.hidden = false; G.audio.play('tap');
  }

  /* ================= Fenster ================= */
  modal(...c) { this.closeModal(true); const f = el('div', { cls: 'feld', role: 'dialog', 'aria-modal': 'true' }, ...c); this.mod = el('div', { id: 'schleier', on: { click: e => { if (e.target === this.mod && !this.hard) this.closeModal(); } } }, f); this.root.append(this.mod); return f; }
  closeModal(q) { if (this.mod) { const zu = this.modZu; this.modZu = null; this.modUpd = null; this.mod.remove(); this.mod = null; this.hard = 0; if (zu) zu(); if (!q) { G.audio.play('close'); const l = this.lvLater; if (l) { this.lvLater = 0; this.levelUp(l); } } } }
}
G.UI = UI;
})();
