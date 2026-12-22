/* =====================================================================
   GROSCHENGRAB · blaetter.js
   Was in den Registern unten steht: Personal, Büro, Räume, Imperium.
   Jedes Blatt baut seine Karten einmal und frischt danach nur Werte auf.
   ===================================================================== */
(function () {
'use strict';
const G = globalThis.G, T = G.T, el = G.el, I = G.ICONS, fmt = G.fmt, set = G.setText, proz = G.proz, coin = G.muenze, min = Math.min, max = Math.max;
const komma = v => v.toFixed(1).replace('.', ',');
const punkt = c => el('i', { cls: 'farbe', style: 'background:' + c });
const balken = (c = '') => { const i = el('i'), b = el('div', { cls: 'balken ' + c }, i); b.auf = v => { i.style.transform = `scaleX(${max(0, min(1, v)).toFixed(3)})`; }; return b; };
const dl = () => { const e = el('dl', { cls: 'werte' }); e.zeigen = L => { const k = L.join('|'); if (e._k === k) return; e._k = k; e.textContent = ''; for (const [a, b] of L) e.append(el('dt', null, a), el('dd', null, String(b))); }; return e; };

Object.assign(G.UI.prototype, {
  regal(...kopf) { const B = this.blatt, r = this.wheel(el('div', { cls: 'regal' })); B.textContent = ''; B.append(this.head(...kopf), r); return r; },
  frisch(U) { this.upd = () => U.forEach(f => f()); this.upd(); },

  /* ================= Personal ================= */
  p_personal() {
    const U = [], tabs = this.reiter('personal', [['einstellen', 'Einstellen'], ['team', 'Team']], () => this.p_personal()), regal = this.regal(tabs);
    if (this.sub.personal === 'einstellen') for (const r in G.STAFF) {
      const d = G.STAFF[r], hz = el('span', { cls: 'hz zahl' }), st = el('div', { cls: 'stufen' }), a = el('button', { cls: 'knopf rot', id: 'ein-' + r, on: { click: () => this.act({ k: 'hire', r }) } }), b = el('button', { cls: 'knopf', id: 'schul-' + r, on: { click: () => this.act({ k: 'train', r }) } }), p = el('p', null, d.txt); regal.append(el('div', { cls: 'karte breit' }, el('h3', null, punkt(d.color), d.n, hz), p, st, el('div', { cls: 'knoepfe' }, a, b)));
      for (let i = 0; i < 10; i++) st.append(el('i')); U.push(() => { const S = this.sim, s = this.s, n = S.crewN(r), l = s.train[r] || 0, mx = S.hireMax(r); a.hidden = b.hidden = st.hidden = s.lvl < d.lvl; if (s.lvl < d.lvl) { set(hz, 'ab Ruf-Level ' + d.lvl); return; } set(hz, n + ' von ' + mx); [...st.children].forEach((e, i) => e.classList.toggle('an', i < l)); const hc = S.hireCost(r), tc = S.trainCost(r); this.priceBtn(a, n >= mx ? 'Voll besetzt' : 'Einstellen', n >= mx ? null : hc); a.classList.toggle('rot', n < mx && s.money >= hc); this.priceBtn(b, l >= 10 ? 'Ausgelernt' : 'Schulen', l >= 10 || !n ? null : tc); set(p, n && l < 10 ? d.txt + ' Nächste Schulung: ' + d.up + '.' : d.txt); });
    } else {
      let key = null; U.push(() => {
        const s = this.s, k = s.staff.map(m => m.id + ':' + m.room + ':' + m.lv).join() + s.plots.length; if (k === key) return; key = k; const sc = regal.scrollLeft; regal.textContent = ''; if (!s.staff.length) { regal.append(el('p', { cls: 'leer' }, 'Noch arbeitest du allein. Unter Einstellen findest du Leute.')); return; }
        for (const m of [...s.staff].sort((a, b) => Object.keys(G.STAFF).indexOf(a.r) - Object.keys(G.STAFF).indexOf(b.r) || b.lv - a.lv)) {
          const d = G.STAFF[m.r], tr = G.TRAITS[m.tr] || G.TRAITS.flink, bk = balken('duenn'); bk.auf(m.lv >= G.STAFFMAX ? 1 : (m.xp || 0) / G.staffXp(m.lv));
          regal.append(el('div', { cls: 'karte breit', style: 'width:264px' }, el('h3', null, punkt(d.color), m.n, el('span', { cls: 'hz zahl' }, 'Erfahrung ' + m.lv)), el('p', null, el('b', null, d.n + '. '), `${tr.n}: ${tr.txt}.`), bk, el('div', { cls: 'knoepfe' }, m.r === 'chef' ? null : el('button', { cls: 'knopf', id: 'raum-' + m.id, on: { click: () => this.raumWahl(m.id) } }, m.room >= 0 ? G.PLOTN(s.city, m.room) : 'Überall'), el('button', { cls: 'knopf schmal', 'aria-label': m.n + ' entlassen', on: { click: () => this.entlassen(m.id) } }, 'Entlassen'))));
        } regal.scrollLeft = sc;
      });
    } this.frisch(U);
  },
  raumWahl(id) {
    const s = this.s, S = this.sim, m = s.staff.find(q => q.id === id); if (!m) return; const go = i => { this.closeModal(); this.act({ k: 'room', id, i }); };
    this.modal(el('h2', null, `Wo arbeitet ${m.n}?`), el('p', { cls: 'leise' }, 'In einem festen Raum arbeitet jeder schneller, kümmert sich aber nur um diesen.'), el('div', { cls: 'liste' }, el('button', { cls: m.room < 0 ? 'auf' : '', on: { click: () => go(-1) } }, el('b', null, 'Überall'), el('small', null, 'geht dorthin, wo es brennt')), [...s.plots].sort((a, b) => a - b).map(i => el('button', { cls: m.room === i ? 'auf' : '', on: { click: () => go(i) } }, el('b', null, G.PLOTN(s.city, i)), el('small', null, proz(S.sauber(i)) + ' sauber, ' + s.items.filter(q => Math.floor(q.p / 100) === i && q.b).length + ' defekt')))));
  },
  entlassen(id) { const m = this.s.staff.find(q => q.id === id); if (!m) return; this.modal(el('h2', null, m.n + ' entlassen?'), el('p', null, 'Die gesammelte Erfahrung ist dann weg. Eine neue Kraft bringt eine andere, zufällige Stärke mit.'), el('div', { cls: 'zeile' }, el('button', { cls: 'knopf gross', on: { click: () => this.closeModal() } }, 'Behalten'), el('button', { cls: 'knopf gross rot', id: 'weg-ja', on: { click: () => { this.closeModal(); this.act({ k: 'fire', id }); } } }, 'Entlassen'))); },

  /* ================= Büro: Forschung, Preisregal, Gäste ================= */
  p_buero() {
    const U = [], tabs = this.reiter('buero', [['forschung', 'Forschung'], ['preise', 'Preisregal'], ['gaeste', 'Gäste']], () => this.p_buero()), kz = el('span'), kt = el('div', { cls: 'konto zahl', html: I[this.sub.buero === 'preise' ? 'ticket' : 'buero'] }, kz), regal = this.regal(tabs, kt), art = this.sub.buero; kt.hidden = art === 'gaeste';
    if (art === 'forschung') {
      U.push(() => { const n = this.s.imp.ideen; set(kz, n + (n === 1 ? ' Idee' : ' Ideen')); });
      for (const z in G.ZWEIGE) {
        const L = G.FO.filter(f => G.FORSCH[f].z === z), hz = el('span', { cls: 'hz zahl' }), n = el('b'), t = el('p'), dn = el('p', { cls: 'danach' }), st = el('div', { cls: 'stufen gruen' }, L.map(() => el('i'))), b = el('button', { cls: 'knopf rot', id: 'forsch-' + z, on: { click: () => { const f = L.find(q => !this.s.imp.f[q]); if (f) this.act({ k: 'forsch', f }, r => { if (r.ok) this.toast(G.FORSCH[f].n + ': ' + G.FORSCH[f].txt, 'gut', 3400); }); } } });
        regal.append(el('div', { cls: 'karte breit', style: 'width:252px' }, el('h3', null, G.ZWEIGE[z], hz), st, el('div', { cls: 'naechst' }, n, t), dn, el('div', { cls: 'knoepfe' }, b)));
        U.push(() => { const F = this.s.imp.f, k = L.filter(q => F[q]).length, f = L[k], e = L[k + 1]; set(hz, k + ' von ' + L.length); [...st.children].forEach((q, i) => q.classList.toggle('an', i < k)); b.hidden = !f; set(n, f ? G.FORSCH[f].n : 'Fertig erforscht'); set(t, f ? G.FORSCH[f].txt : L.map(q => G.FORSCH[q].n).join(', ')); set(dn, e ? 'Danach: ' + G.FORSCH[e].n : ''); dn.hidden = !e; if (f) { this.priceBtn(b, 'Erforschen', G.FORSCH[f].c, 'i'); b.classList.toggle('rot', this.s.imp.ideen >= G.FORSCH[f].c); } });
      }
    } else if (art === 'preise') {
      U.push(() => set(kz, fmt(this.s.imp.tix) + (innerWidth > 720 ? ' Tickets' : ''))); const S = this.sim;
      if (!S.has('theke')) regal.append(el('div', { cls: 'karte breit', style: 'width:286px' }, el('h3', null, 'Erst die Preistheke'), el('p', null, T.theke.lvl > this.s.lvl ? `Ab Ruf-Level ${T.theke.lvl} kannst du eine aufstellen. Gäste sammeln dann Tickets, und du füllst damit dieses Regal.` : 'Gäste sammeln Tickets an den Geräten. Getauscht wird an der Theke, eine reicht.'), el('div', { cls: 'knoepfe' }, el('button', { cls: 'knopf ' + (T.theke.lvl > this.s.lvl ? 'aus' : 'rot'), on: { click: () => this.startBuy('theke') } }, 'Preistheke aufstellen'))));
      for (const p of G.PREISE) { const b = el('button', { cls: 'knopf', id: 'preis-' + p.k, on: { click: () => this.act({ k: 'preis', p: p.k }, r => { if (r.ok) this.toast(p.n + ' liegt im Regal: ' + p.txt, 'gut', 3200); }) } }), c = el('div', { cls: 'karte preis' }, this.klein('p' + p.k, G.PREISM[p.k], 158, 84, '#9ad4f0'), el('span', { cls: 'n' }, p.n), el('small', null, p.txt), b); regal.append(c); U.push(() => { const hat = !!this.s.imp.preis[p.k]; c.classList.toggle('hat', hat); if (hat) { if (b._k !== 'hat') { b._k = 'hat'; b.textContent = 'Im Regal'; b.className = 'knopf aus'; } } else { this.priceBtn(b, '', p.c, 't'); b.classList.toggle('rot', this.s.imp.tix >= p.c && this.sim.has('theke')); } }); }
    } else this.gaesteBlatt(regal, U);
    this.frisch(U);
  },
  gaesteBlatt(regal, U) {
    const c1 = el('p'), w1 = dl(), k2 = el('div', { cls: 'mix roll' }), k3 = el('div', { cls: 'roll' }), hz = el('span', { cls: 'hz', hidden: true }, 'Antippen, um zu werben'); let a = '', b = '';
    regal.append(el('div', { cls: 'karte breit', style: 'width:276px' }, el('h3', null, 'Nachfrage'), c1, w1), el('div', { cls: 'karte breit', style: 'width:680px' }, el('h3', null, 'Wer kommt', hz), k2), el('div', { cls: 'karte breit', style: 'width:400px' }, el('h3', null, 'Was Gäste stört'), k3));
    U.push(() => {
      const S = this.sim, s = this.s, d = S.dem, cr = S.crowd(); set(c1, d.want > d.cap * 1.35 ? 'Mehr Leute wollen spielen, als Plätze da sind. Stell Geräte auf.' : d.cap > d.want * 1.25 ? 'Geräte stehen leer. Werbung, Abwechslung und Sterne bringen Gäste.' : 'Nachfrage und Plätze passen gut zusammen.');
      w1.zeigen([['Wollen kommen', Math.round(d.want)], ['Plätze an Geräten', d.cap], ...(cr > 1.02 ? [['Andrang-Bonus', '+' + proz(cr - 1)]] : []), ['Verschiedene Spiele', d.types], ['Sterne', komma(s.stars)]]);
      const z = !!s.imp.f.b3, mix = Object.entries(d.mix || {}).filter(q => q[1] > .005).sort((x, y) => y[1] - x[1]), ka = z + s.imp.ziel + mix.map(q => q[0] + Math.round(q[1] * 50) + Math.round((s.laune[q[0]] === undefined ? 60 : s.laune[q[0]]) / 5)).join(); if (ka !== a) { a = ka; k2.textContent = ''; for (const [k, v] of mix) { const g = G.GAST[k], la = s.laune[k] === undefined ? 60 : s.laune[k]; k2.append(el(z ? 'button' : 'div', { cls: 'art' + (s.imp.ziel === k ? ' ziel' : ''), id: 'art-' + k, on: z ? { click: () => this.act({ k: 'ziel', g: k }) } : null }, el('b', { cls: 'zahl' }, proz(v)), el('span', null, el('b', null, g.n, el('span', { cls: 'laune l' + (la > 74 ? 3 : la > 52 ? 2 : 1) }, la > 74 ? 'froh' : la > 52 ? 'okay' : 'genervt')), el('small', null, g.wunsch)))); } hz.hidden = !z; }
      const L = Object.entries(s.gripe).filter(q => q[1] > .6 && G.GRIPES[q[0]]).sort((x, y) => y[1] - x[1]).slice(0, 3), m = max(4, ...L.map(q => q[1])), kb = L.map(q => q[0] + Math.round(q[1])).join(); if (kb !== b || !k3.firstChild) { b = kb; k3.textContent = ''; if (!L.length) k3.append(el('p', null, 'Gerade nichts. Das hält bestimmt nicht lange.')); else k3.append(el('div', { cls: 'stoer' }, L.flatMap(([n, v]) => { const q = balken(); q.auf(v / m); return [q, el('div', null, el('b', null, G.GRIPES[n].n), el('small', null, G.GRIPES[n].tip))]; }))); }
    });
  },

  /* ================= Räume und Grundstücke ================= */
  p_land() {
    const U = [], s = this.s, S = this.sim, regal = this.regal(el('div', { cls: 'titel' }, el('h2', null, 'Räume'), el('p', null, 'Thema, Ambiente und Sauberkeit gelten je Raum. 60 % einer Familie geben ihm ein Thema.')));
    const ord = { open: 0, mine: 1, lvl: 2, far: 3 }, flieg = i => { const [x, z, w, d] = G.PLOTS[i].r; this.view.flyTo(x + w / 2, z + d / 2, max(20, max(w, d) * 2.1)); }; const L = G.PLOTS.map((p, i) => [i, ord[S.plotState(i)]]).sort((a, b) => a[1] - b[1] || G.plotLvl(s.city, a[0]) - G.plotLvl(s.city, b[0]));
    for (const [i, st] of L) {
      const n = G.PLOTN(s.city, i); if (st !== 1) { const a = el('button', { cls: 'knopf rot', id: 'land-' + i, on: { click: () => this.act({ k: 'plot', i }, r => { if (r.ok) this.p_land(); }) } }), q = el('p'), hz = el('span', { cls: 'hz zahl' }), c = el('div', { cls: 'karte breit kaufbar', style: 'width:246px' }, el('h3', null, n, hz), q, el('div', { cls: 'knoepfe' }, a)); c.addEventListener('click', e => { if (!e.target.closest('.knopf')) flieg(i); }); regal.append(c); U.push(() => { const S = this.sim, t = S.plotState(i), k = S.plotCost(i); set(hz, t === 'open' ? 'frei' : 'ab Ruf-Level ' + G.plotLvl(s.city, i)); set(q, (G.PLOTS[i].k === 'h' ? 'Innenraum: ' : 'Freigelände: ') + this.platzZahl(i) + (t === 'far' ? ' Grenzt noch nicht an deine Halle.' : '')); this.priceBtn(a, t === 'open' ? 'Übernehmen' : 'Noch nicht', t === 'open' ? k : null); a.classList.toggle('rot', t === 'open' && this.s.money >= k); }); continue; }
      const hz = el('span', { cls: 'hz zahl' }), th = el('div', { cls: 'thema' }), tb = balken('thb'), sb = balken('duenn'), st2 = el('b'), am = el('b'), cr = el('p'), c = el('div', { cls: 'karte breit raum', id: 'raum-k-' + i, style: 'width:246px' }, el('h3', null, n, hz), th, tb, el('div', { cls: 'zwo' }, el('span', null, 'Sauber ', st2), el('span', null, 'Ambiente ', am)), sb, cr); c.addEventListener('click', () => flieg(i)); regal.append(c);
      U.push(() => { const S = this.sim, R = S.raum[i], s = this.s; if (!R) return; set(hz, R.frei ? R.frei + ' frei' : 'voll'); const t = R.themen, k = t.join() + Math.round(R.bonus * 100) + R.top + Math.round(R.share * 100); if (th._k !== k) { th._k = k; th.textContent = ''; if (t.length) th.append(...t.map(G.chip), el('b', null, '+' + proz(R.bonus))); else th.append(R.top ? `${G.FAM[R.top]} ${proz(R.share)}, ab 60 % ein Thema` : 'Noch kein Thema'); } tb.auf(R.share); tb.firstChild.style.background = R.top ? G.FAMCOL[R.top] : ''; const q = S.sauber(i); set(st2, proz(q)); sb.auf(q); sb.classList.toggle('rotb', q < .6); set(am, R.amb ? '+' + proz(S.ambBonus(R.amb)) : 'keins'); const P = s.staff.filter(m => m.room === i).map(m => m.n); set(cr, P.length ? 'Fest hier: ' + P.join(', ') : R.bins ? (R.bins > 1 ? R.bins + ' Mülleimer' : '1 Mülleimer') : 'Kein Mülleimer'); });
    } this.frisch(U);
  },

  /* ================= Imperium: Städte, Sammlung, Erfolge, Rangliste ================= */
  p_imperium() {
    const U = [], tabs = this.reiter('imperium', [['staedte', 'Städte'], ['sammlung', 'Sammlung'], ['erfolge', 'Erfolge'], ['rang', 'Rangliste']], () => this.p_imperium()), regal = this.regal(tabs), s = this.s, art = this.sub.imperium;
    if (art === 'staedte') G.CITIES.forEach((C, i) => {
      const da = i === s.city, fi = s.filialen[i], offen = i <= s.imp.offen, P = T[G.projekt(i)], hz = el('span', { cls: 'hz zahl' }, da ? 'Hier bist du' : fi ? 'Ruf-Level ' + fi.lvl : offen ? 'Neu' : 'Gesperrt'), q = el('p', null, C.txt), r = el('p', { cls: 'regel' }, C.regel), z = el('p', { cls: 'danach' }), b = da ? null : el('button', { cls: 'knopf ' + (offen ? 'rot' : 'aus'), id: 'stadt-' + i, on: { click: () => this.reiseFrage(i) } }, offen ? 'Hinreisen' : 'Nach dem Großprojekt ' + G.CITIES[i - 1].wo); if (b && !offen) b.style.fontSize = '12.5px';
      regal.append(el('div', { cls: 'karte breit stadt' + (da ? ' da' : ''), style: 'width:304px' }, el('h3', null, C.n, hz), da || fi ? null : q, C.regel ? r : null, z, b ? el('div', { cls: 'knoepfe' }, b) : null));
      U.push(() => { const s = this.s, f = s.imp.fertig[i], it = da && s.items.find(m => T[m.t].proj); set(z, da ? `${P.n}: ${it ? (it.ph >= 4 ? 'fertig' : it.ph + ' von 4 Abschnitten') : 'noch nicht begonnen'}.` : fi ? `Läuft weiter: ${fmt((fi.ips || 0) * 3600 * this.filialEff(fi), 1)} pro Stunde, höchstens ${G.fmtTime(this.filialCap(fi))}.` + (f ? ` ${P.n} stand nach ${G.fmtTime(f)}.` : '') : offen ? 'Großprojekt: ' + P.n + '.' : ''); });
    });
    else if (art === 'sammlung') { G.SAMMLUNG.forEach((r, i) => { const hz = el('span', { cls: 'hz zahl' }), F = r.o.map((n, j) => el('button', { cls: 'stueck', 'aria-label': n, on: { click: () => this.toast(this.s.imp.samm[i * 6 + j] ? n : 'Fehlt noch. Selbst spielen, Ereignisse und Goldmünzen bringen Fundstücke.', '', 3200) } }, this.klein('s' + (i * 6 + j), G.SAMMM[i * 6 + j], 88, 62, '#e4d8f2'))); regal.append(el('div', { cls: 'karte breit', style: 'width:292px' }, el('h3', null, r.n, hz), el('div', { cls: 'vitrine' }, F), el('p', null, 'Komplett: ' + r.b))); U.push(() => { let n = 0; F.forEach((e, j) => { const h = !!this.s.imp.samm[i * 6 + j]; n += h; e.classList.toggle('fehlt', !h); }); set(hz, n + ' von 6'); }); }); }
    else if (art === 'erfolge') { const L = G.ERFOLGE.map(e => { const v = this.sim.erfolgVal(e.k), h = s.imp.erf[e.k] || 0; return [e, v, h, h >= e.n.length ? -1 : min(1, v / e.n[h])]; }).sort((a, b) => b[3] - a[3]); for (const [e] of L) { const p = el('p'), b = balken(), st = el('div', { cls: 'stufen gold' }, e.n.map(() => el('i'))), z = el('p', { cls: 'danach' }); regal.append(el('div', { cls: 'karte breit', style: 'width:226px' }, el('h3', null, e.t), st, p, b, z)); U.push(() => { const h = this.s.imp.erf[e.k] || 0, v = this.sim.erfolgVal(e.k), n = e.n[min(h, e.n.length - 1)], voll = h >= e.n.length; [...st.children].forEach((q, i) => q.classList.toggle('an', i < h)); set(p, e.txt.replace('#', fmt(n, 1))); b.auf(voll ? 1 : v / n); set(z, voll ? 'Geschafft' : `${fmt(min(v, n), 1)} von ${fmt(n, 1)}, bringt ${h + 1} ${h ? 'Ideen' : 'Idee'}`); }); } }
    else this.rangBlatt(regal, U);
    this.frisch(U);
  },
  filialEff(f) { const c = f.staff.some(m => m.r === 'chef'), F = this.s.imp.f; return min(1, (c ? .5 + .04 * (f.train.chef || 0) : .25) + (F.e2 ? .15 : 0)); },
  filialCap(f) { const c = f.staff.some(m => m.r === 'chef'), F = this.s.imp.f; return ((c ? 4 + 1.5 * (f.train.chef || 0) : 1) + (F.e2 ? 4 : 0)) * 3600; },

  /* ---- Rangliste ---- */
  rangBlatt(regal, U) {
    const R = G.Rang, o = this.g.opt; if (!R.an) { regal.append(el('div', { cls: 'karte breit', style: 'width:420px' }, el('h3', null, 'Rangliste'), el('p', null, R.laedt ? 'Verbinde mit der Rangliste …' : 'Die Rangliste ist hier noch nicht eingerichtet. Wie das geht, steht in LEADERBOARD.md auf GitHub, es dauert etwa fünf Minuten.'), el('p', { cls: 'danach' }, 'Bis dahin zählt nur dein eigener Rekord: ' + fmt(this.s.total, 1) + ' Groschen Umsatz insgesamt.'))); if (R.laedt) R.start().then(() => { if (this.open === 'imperium' && this.sub.imperium === 'rang') this.p_imperium(); }); return; }
    const nm = el('input', { type: 'text', id: 'rang-name', maxlength: 14, value: (o.rang && o.rang.name) || o.name || '', placeholder: 'Spitzname', autocomplete: 'off', 'aria-label': 'Spitzname für die Rangliste' }), st = el('p', { cls: 'danach' }, o.rang && o.rang.mit ? 'Du bist dabei. Dein Stand geht alle paar Minuten raus.' : 'Öffentlich sind nur Spitzname, Umsatz, verkaufte Spiele und Bauzeiten.');
    const mit = async () => { const n = R.sauber(nm.value); if (!n) { set(st, 'Der Spitzname braucht 2 bis 14 Zeichen, nur Buchstaben und Zahlen.'); return; } set(st, 'Melde deinen Stand …'); const r = await R.anmelden(n); set(st, r.ok ? 'Du bist dabei.' : r.why); if (r.ok) { G.audio.play('goal'); laden(); } };
    regal.append(el('div', { cls: 'karte breit', style: 'width:250px' }, el('h3', null, 'Dein Eintrag'), nm, st, el('div', { cls: 'knoepfe' }, el('button', { cls: 'knopf rot', id: 'rang-mit', on: { click: mit } }, o.rang && o.rang.mit ? 'Jetzt melden' : 'Mitmachen'), o.rang && o.rang.mit ? el('button', { cls: 'knopf', id: 'rang-aus', on: { click: async () => { await R.abmelden(); this.p_imperium(); } } }, 'Löschen') : null)));
    const F = [['wert', 'Größtes Imperium', v => fmt(v, 1)], ['woche', 'Diese Woche', v => fmt(v) + (v === 1 ? ' Spiel' : ' Spiele')], ['zeit', 'Schnellster Bau', v => G.fmtTime(v)]], K = F.map(([a, n]) => { const l = el('ol', { cls: 'rang', id: 'rang-' + a }, el('li', { cls: 'leer' }, 'Lädt …')), c = el('div', { cls: 'karte breit', style: 'width:286px' }, el('h3', null, n, a === 'zeit' ? this.stadtWahl(() => laden(1)) : el('button', { cls: 'hz', on: { click: () => this.rangFenster(a, n) } }, 'Alle')), l); regal.append(c); return l; });
    const laden = nurZeit => F.forEach(async ([a, , f], i) => { if (nurZeit && a !== 'zeit') return; const q = await R.liste(a, this.rStadt === undefined ? this.s.city : this.rStadt, 5); K[i].textContent = ''; this.rangZeilen(K[i], q, f); }); laden();
  },
  stadtWahl(neu) { if (this.rStadt === undefined) this.rStadt = this.s.city; return el('select', { cls: 'hz', 'aria-label': 'Stadt', on: { change: e => { this.rStadt = +e.target.value; neu(); } } }, G.CITIES.map((c, i) => el('option', { value: i, selected: i === this.rStadt }, c.n))); },
  rangZeilen(ol, q, f) { if (!q.ok) { ol.append(el('li', { cls: 'leer' }, q.why)); return; } if (!q.l.length) { ol.append(el('li', { cls: 'leer' }, 'Noch niemand. Sei die Nummer eins.')); return; } for (const z of q.l) ol.append(el('li', { cls: z.ich ? 'ich' : '' }, el('b', { cls: 'zahl' }, z.p + '.'), el('span', null, z.n), el('small', null, f(z.v)))); if (q.ich && !q.l.some(z => z.ich)) ol.append(el('li', { cls: 'ich' }, el('b', { cls: 'zahl' }, q.ich.p + '.'), el('span', null, q.ich.n), el('small', null, f(q.ich.v)))); },
  async rangFenster(a, n) { const ol = el('ol', { cls: 'rang gross' }, el('li', { cls: 'leer' }, 'Lädt …')); this.modal(el('h2', null, n), ol, el('div', { cls: 'zeile' }, el('button', { cls: 'knopf rot gross', on: { click: () => this.closeModal() } }, 'Schließen'))); const q = await G.Rang.liste(a, this.rStadt || 0, 50); ol.textContent = ''; this.rangZeilen(ol, q, a === 'woche' ? v => fmt(v) + ' Spiele' : a === 'zeit' ? G.fmtTime : v => fmt(v, 1)); },
});
})();
