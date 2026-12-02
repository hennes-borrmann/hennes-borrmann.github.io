// End-to-End-Test in echtem Chromium (ohne Bildschirm): Lobby, Kopplung, Rennen.
//
// Was hier läuft, ist echtes WebRTC – aber alles auf einem Rechner über die
// lokale Schleife. Der Test beweist Abläufe und Logik (Lobby, Kopplung,
// Synchronisation, Wiederverbindung). Er sagt NICHTS über echte Netze, Safari,
// iOS-Berechtigungen oder echte Neigungssensoren.
//
// Voraussetzungen (drei Terminals im Ordner kart-src/):
//   npm run signal                         lokaler PeerJS-Server auf Port 9000
//   npm run build && npm run preview -- --port 4173
//   node tests/e2e/run.cjs                 braucht ein installiertes Playwright
//
// Umgebungsvariablen: BASE, SIGNAL, SHOT_DIR (Ordner für Screenshots), ONLY (Teilmenge, z. B. "sync,reconnect,phase3,mechanics,special"),
// DIAG=1 (nach einem Abbruch: wo steht das JavaScript jeder Seite, in welchem Zustand ist sie; mit DIAG_SHOTS=<Ordner> auch Bilder)

const { chromium, devices } = require('playwright');

const BASE = process.env.BASE || 'http://127.0.0.1:4173/';
const SIGNAL = process.env.SIGNAL || '127.0.0.1:9000';
const SHOTS = process.env.SHOT_DIR || null;
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;

// Strecken laut src/game/tracks.ts (ohne TypeScript zu übersetzen): ihre Reihenfolge und wie viele in der Lobby stehen.
const TRACKS_SRC = require('fs').readFileSync(require('path').join(__dirname, '..', '..', 'src', 'game', 'tracks.ts'), 'utf8');
const TRACK_ORDER = ((TRACKS_SRC.match(/TRACK_DEFS[^=]*=\s*\[([^\]]*)\]/) || [])[1] || '').split(',').map((x) => x.trim()).filter(Boolean);
const RELEASED = Number((TRACKS_SRC.match(/RELEASED_TRACKS\s*=\s*(\d+)/) || [])[1]);
const trackIndex = (name) => TRACK_ORDER.indexOf(name);

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok });
  console.log(`${ok ? '  ok  ' : ' FAIL '} ${name}${detail ? ' — ' + detail : ''}`);
}
function section(title) {
  console.log(`\n== ${title}`);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const wants = (key) => !ONLY || ONLY.includes(key);

/** beta/gamma für "quer gehalten, Display um `back` Grad nach hinten gekippt, wie ein Lenkrad um `wheel` Grad gedreht". */
function hold(side, back, wheel) {
  const rad = Math.PI / 180;
  const up = {
    x: side * Math.cos(wheel * rad) * Math.cos(back * rad),
    y: side * Math.sin(wheel * rad) * Math.cos(back * rad),
    z: Math.sin(back * rad),
  };
  return { beta: Math.asin(up.y) / rad, gamma: Math.atan2(-up.x, up.z) / rad };
}

let browser;

async function openScreen(name, query = '') {
  const ctx = await browser.newContext({ viewport: { width: 1180, height: 820 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log(`   [${name}] SEITENFEHLER ${e.message}`));
  if (process.env.VERBOSE) {
    page.on('console', (m) => {
      if (/\[link\]|\[endpoint\]/.test(m.text())) console.log(`        ${new Date().toISOString().slice(17, 23)} [${name}] ${m.text()}`);
    });
  }
  // Ohne Ton und mit einfacher Grafik: ohne Grafikkarte rendert Chromium sonst zu langsam. Startaufstellung nach
  // Platznummer (Anna vorn), damit die Prüfungen nicht vom Los abhängen – außer ein Abschnitt verlangt es anders.
  const grid = /[?&]grid=/.test(query) ? '' : '&grid=fest';
  await page.goto(`${BASE}?signal=${SIGNAL}&mute=1&q=low${grid}${query}`);
  return { ctx, page, name };
}

const kart = (page, expr) => page.evaluate(`window.__kart.${expr}`);
// Riesenkinderzimmer: von hier fährt ein Kart geradeaus auf das Mauseloch zu (Streckenmeter, seitliche Lage).
const HOLE_FROM = 612;
const HOLE_LAT = 6.4;
/**
 * Rennstand samt Uhrzeit der Abfrage. "goAt" ist der Zeitpunkt (Sekunden, gemeinsame Uhr des
 * Rechners), zu dem diese Seite "Los" erwartet – vergleichbar auch dann, wenn eine Seite die
 * Frage später beantwortet als die andere.
 */
const raceNow = (page) => page.evaluate(() => {
  const r = window.__kart.race();
  return { ...r, goAt: (performance.timeOrigin + performance.now()) / 1000 + r.untilGo };
});
/** „Zur Lobby“ steckt im Menü; bei winzigem Testfenster direkt auslösen statt mit der Maus zu zielen. */
const toLobby = async (page) => {
  await page.evaluate(() => document.getElementById('btn-menu').click());
  await page.waitForSelector('#menu:not([hidden])', { timeout: 3000 });
  await page.evaluate(() => document.getElementById('btn-back').click());
};
const ctl = (page, expr) => page.evaluate(`window.__ctl.${expr}`);

/**
 * Die Lobby hat drei Schritte: 1 Figur, 2 Strecke, 3 Start. Wechselt über die Schrittleiste – direkt ausgelöst,
 * damit es auch im winzigen Testfenster klappt, in dem die Leiste nicht zu sehen ist.
 */
const lobbyStep = async (page, n) => {
  await page.evaluate((s) => document.querySelector(`#lobby-steps button[data-step="${s}"]`).click(), n);
  await page.waitForSelector(`.view-lobby[data-step="${n}"]`, { timeout: 3000 });
};
/** Host: Strecke i im Schritt „Strecke“ antippen und warten, bis die Wahl gilt. */
const pickTrack = async (page, i) => {
  await lobbyStep(page, 2);
  await page.locator('.track-card').nth(i).click();
  await page.waitForFunction((k) => window.__kart.lobby().track === k, i, { timeout: 5000 });
};
/** „Ich bin bereit“ bzw. „Rennen starten“ stehen im Schritt „Start“. */
const clickReady = async (page) => {
  await lobbyStep(page, 3);
  await page.click('#btn-ready');
};
const clickStart = async (page, options) => {
  await lobbyStep(page, 3);
  await page.click('#btn-start', options);
};

/**
 * Simuliertes Handy: lädt die Controller-Seite und speist Neigungswerte ein.
 * Die Werte kommen als künstliche deviceorientation-Ereignisse mit 60 Hz aus
 * der Seite selbst (die Sensor-Simulation von Chromium liefert ohne Bildschirm
 * keine Werte). Geprüft wird damit unser Code ab dem Ereignis, nicht der Sensor.
 */
async function openPhone(name, pairUrl, device = devices['iPhone 13'], side = 1, sensor = true) {
  const ctx = await browser.newContext({ ...device });
  if (sensor) await ctx.addInitScript(() => {
    window.__hold = { beta: 0, gamma: -70 };
    let i = 0;
    setInterval(() => {
      const n = Math.sin(i++ * 1.7) * 0.05;
      window.dispatchEvent(
        new DeviceOrientationEvent('deviceorientation', { alpha: 0, beta: window.__hold.beta + n, gamma: window.__hold.gamma }),
      );
    }, 1000 / 60);
  });
  // Jede Rückmeldung (Randblitz) mit Zeitpunkt mitschreiben: Das Handy zeigt immer nur die jüngste – ein einzelner
  // Blick nach fester Wartezeit übersieht sie, sobald eine weitere (Bande, Landung) folgt oder die Seite kurz hängt.
  await ctx.addInitScript(() => {
    window.__tones = [];
    const watch = () => {
      const el = document.getElementById('flash');
      if (!el) return void setTimeout(watch, 30);
      new MutationObserver(() => window.__tones.push({ tone: el.dataset.tone, at: performance.now() })).observe(el, { attributes: true, attributeFilter: ['data-tone'] });
    };
    watch();
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log(`   [${name}] SEITENFEHLER ${e.message}`));
  const cdp = await ctx.newCDPSession(page);
  const phone = { ctx, page, cdp, name, back: 20, side, touches: new Map(), _wheel: 0 };
  const apply = () => {
    const h = hold(phone.side, phone.back, phone._wheel);
    return page.evaluate((v) => (window.__hold = v), h).catch(() => undefined);
  };
  // phone.wheel = Grad setzt die Lenkrad-Drehung des Handys.
  Object.defineProperty(phone, 'wheel', {
    get: () => phone._wheel,
    set: (v) => {
      phone._wheel = v;
      void apply();
    },
  });
  phone.apply = apply;
  await page.goto(pairUrl);
  await apply();
  return phone;
}

/** Uhr des Handys (für sawTone). */
const phoneNow = (phone) => phone.page.evaluate(() => performance.now());

/** Hat das Handy seit since (seine Uhr) eine Rückmeldung dieser Sorte gezeigt? Wartet bis zu timeout ms darauf. */
async function sawTone(phone, tone, since, timeout = 2000) {
  const seen = () => phone.page.evaluate(([t, a]) => window.__tones.some((x) => x.tone === t && x.at >= a), [tone, since]);
  for (const until = Date.now() + timeout; Date.now() < until; ) {
    if (await seen()) return true;
    await sleep(60);
  }
  return seen();
}

/** Die Rückmeldungen des Handys seit since, als Text für die Ausgabe. */
const tonesSince = (phone, since) => phone.page.evaluate((a) => window.__tones.filter((x) => x.at >= a).map((x) => `${x.tone}@${Math.round(x.at - a)}`).join(' ') || 'keine', since);

async function startPhone(phone) {
  await phone.page.waitForSelector('#ctl[data-screen="start"]');
  await phone.page.waitForFunction(() => window.__ctl && window.__ctl.connected(), null, { timeout: 20000 });
  await phone.page.click('#btn-start');
  await phone.page.waitForSelector('#ctl[data-screen="calibrate"]', { timeout: 5000 });
  await sleep(300);
  await phone.page.click('#btn-calibrate');
  await phone.page.waitForSelector('#ctl[data-screen="pad"]');
}

async function touchSet(phone) {
  const points = [...phone.touches.entries()].map(([id, p]) => ({ x: p.x, y: p.y, id }));
  await phone.cdp.send('Input.dispatchTouchEvent', { type: points.length ? 'touchMove' : 'touchEnd', touchPoints: points });
}

async function press(phone, btn) {
  const r = await phone.page.evaluate((b) => {
    const el = document.querySelector(`[data-btn="${b}"]`);
    const q = el.getBoundingClientRect();
    return { x: q.left + q.width / 2, y: q.top + q.height / 2 };
  }, btn);
  const id = { gas: 1, brake: 2, drift: 3, item: 4 }[btn];
  phone.touches.set(id, r);
  const points = [...phone.touches.entries()].map(([pid, p]) => ({ x: p.x, y: p.y, id: pid }));
  await phone.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points });
}

async function release(phone, btn) {
  const id = { gas: 1, brake: 2, drift: 3, item: 4 }[btn];
  phone.touches.delete(id);
  const points = [...phone.touches.entries()].map(([pid, p]) => ({ x: p.x, y: p.y, id: pid }));
  await phone.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: points });
}

async function closePhone(phone) {
  await phone.ctx.close();
}

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

async function createLobby(screen, name) {
  await screen.page.waitForSelector('#app[data-view="home"]');
  await screen.page.fill('#in-name', name);
  await screen.page.click('#btn-create');
  await screen.page.waitForSelector('#app[data-view="lobby"]', { timeout: 15000 });
  return (await screen.page.textContent('#lobby-code')).trim();
}

async function joinLobby(screen, name, code) {
  await screen.page.waitForSelector('#app[data-view="home"]');
  await screen.page.fill('#in-name', name);
  if (code) await screen.page.fill('#in-code', code);
  await screen.page.click('#btn-join');
}

async function shot(page, file) {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${file}` });
}

// ---------------------------------------------------------------------------

async function main() {
  browser = await chromium.launch({
    args: ['--disable-features=WebRtcHideLocalIpsWithMdns', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
  });

  // === Lobby und Kopplung ===================================================
  section('Lobby erstellen, beitreten, Controller koppeln');
  const host = await openScreen('host');
  const code = await createLobby(host, 'Anna');
  check('Host bekommt einen 5-stelligen Raumcode', /^[CDFGHJKMNPQRTVWX34679]{5}$/.test(code), code);

  const inviteUrl = await kart(host.page, 'inviteUrl()');
  const client = await openScreen('client');
  // (Dieser Mitspieler wartet länger als die üblichen 30 s auf einen verlorenen Host: Ohne Grafikkarte hängt der Host im
  // Abschnitt „Volle Lobby" beim ersten Bild des Rennens unter Last länger – das Fenster selbst prüft „Host verschwindet".)
  await client.page.goto(`${inviteUrl}&warten=180`);
  await client.page.waitForSelector('#app[data-view="home"]');
  check('Einladungslink füllt den Raumcode vor', (await client.page.inputValue('#in-code')) === code);
  await joinLobby(client, 'Ben', null);
  await client.page.waitForSelector('#app[data-view="lobby"]', { timeout: 20000 });
  check('Mitspieler landet in der Lobby', true);
  check('Mitspieler hat Platz 2', (await kart(client.page, 'slot()')) === 1);

  await host.page.waitForFunction(() => window.__kart.lobby().players.length === 2);
  let lobby = await kart(host.page, 'lobby()');
  check('Host sieht beide Spieler', lobby.players.map((p) => p.name).join(',') === 'Anna,Ben', lobby.players.map((p) => p.name).join(', '));

  const phoneA = await openPhone('handy-A', await kart(host.page, 'pairUrl()'));
  const phoneB = await openPhone('handy-B', await kart(client.page, 'pairUrl()'), devices['Pixel 5 landscape'], -1);
  await startPhone(phoneA);
  await startPhone(phoneB);
  check('Beide Handys durchlaufen Start → Kalibrieren → Tasten', true);
  check('Handy A (hochkant gesperrt) dreht die Oberfläche selbst', (await phoneA.page.evaluate(() => document.documentElement.dataset.rot)) === 'cw');
  check('Handy B (Querformat) braucht keine Drehung', (await phoneB.page.evaluate(() => document.documentElement.dataset.rot)) === 'none');
  await shot(phoneA.page, 'phone-pad-rotated.png');
  await shot(phoneB.page, 'phone-pad-landscape.png');

  await host.page.waitForFunction(() => {
    const p = window.__kart.lobby().players;
    return p.length === 2 && p.every((x) => x.controller);
  }, null, { timeout: 10000 });
  check('Lobby zeigt bei beiden „Controller verbunden“', true);

  await sleep(2600);
  const ctrlA = await kart(host.page, 'controller()');
  check('Handy→Bildschirm: unreliable Kanal aktiv', ctrlA.unreliable === true);
  check('Handy→Bildschirm: Weg erkannt', ctrlA.path && ctrlA.path.kind === 'direct', JSON.stringify(ctrlA.path));
  const hostLink = await kart(client.page, 'hostLink()');
  check('Bildschirm→Host: unreliable Kanal aktiv', hostLink.unreliable === true);
  check('Bildschirm→Host: Weg erkannt', hostLink.path && hostLink.path.kind === 'direct', JSON.stringify(hostLink.path));
  const ratesA = await kart(host.page, 'rates()');
  check('Eingaberate Handy A ≥ 50/s', ratesA.ctrl >= 50, `${ratesA.ctrl}/s, Handy meldet ${JSON.stringify(ctrlA.info)}`);
  lobby = await kart(host.page, 'lobby()');
  check('Ping pro Spieler wird gemessen', lobby.players[1].ping >= 0, `Ben ${lobby.players[1].ping} ms`);
  await shot(host.page, 'lobby-host.png');
  await shot(client.page, 'lobby-client.png');

  // === Lenkung ===============================================================
  section('Lenkwert und Tasten kommen am Bildschirm an');
  phoneA.wheel = 25;
  await sleep(500);
  let steer = await ctl(phoneA.page, 'steer()');
  check('Handy A nach rechts geneigt → positiver Lenkwert', steer > 0.4, steer.toFixed(2));
  phoneB.wheel = 25;
  await sleep(500);
  steer = await ctl(phoneB.page, 'steer()');
  check('Handy B (andere Querlage) nach rechts → ebenfalls positiv', steer > 0.4, steer.toFixed(2));
  phoneA.wheel = 0;
  phoneB.wheel = 0;

  // === Start =================================================================
  section('Bereit melden und starten');
  check('Start gesperrt, solange Ben nicht bereit ist', await host.page.isDisabled('#btn-start'));
  await clickReady(client.page);
  await host.page.waitForFunction(() => !document.getElementById('btn-start').disabled, null, { timeout: 5000 });
  check('Start frei, sobald alle bereit sind', true);
  check('Mitspieler hat keinen Start-Knopf', await client.page.isHidden('#btn-start'));
  // Ohne Grafikkarte rendert Chromium sehr langsam; kleines Fenster hält die Bildrate brauchbar.
  await host.page.setViewportSize({ width: Number(process.env.VW || 240), height: Number(process.env.VH || 150) });
  await client.page.setViewportSize({ width: Number(process.env.VW || 240), height: Number(process.env.VH || 150) });
  await clickStart(host.page);
  await host.page.waitForSelector('#app[data-view="game"]');
  await client.page.waitForSelector('#app[data-view="game"]', { timeout: 25000 });
  check('Beide Bildschirme wechseln ins Rennen', true);
  await client.page.waitForFunction(() => window.__kart.entities().length === 4, null, { timeout: 8000 });
  check('Vier Karts am Start: zwei Menschen, zwei KI-Gegner', (await kart(host.page, 'standings()')).filter((s) => s.bot).length === 2);

  if (wants('sync')) {
    // === Countdown ==========================================================
    section('Countdown: gleichzeitig auf beiden Bildschirmen, niemand fährt zu früh');
    await press(phoneA, 'gas');
    await press(phoneB, 'gas');
    await sleep(700);
    let [raceH, raceC] = await Promise.all([raceNow(host.page), raceNow(client.page)]);
    check('Beide zeigen den Countdown', raceH.phase === 0 && raceC.phase === 0, `Host ${raceH.untilGo.toFixed(2)} s, Ben ${raceC.untilGo.toFixed(2)} s`);
    // Hängt der Host beim Aufbau der Szene (hier: die Testmaschine ohne Grafikkarte), geht seine Rennuhr kurz nach;
    // der Mitspieler führt seine binnen anderthalb Sekunden nach. Gemessen wird der eingeschwungene Wert.
    const cdFirst = Math.abs(raceH.goAt - raceC.goAt);
    let cdDiff = cdFirst;
    for (let i = 0; i < 5 && cdDiff >= 0.15; i++) {
      await sleep(250);
      [raceH, raceC] = await Promise.all([raceNow(host.page), raceNow(client.page)]);
      if (raceH.phase !== 0 || raceC.phase !== 0) break;
      cdDiff = Math.abs(raceH.goAt - raceC.goAt);
    }
    check('Countdown läuft auf beiden gleich (Abweichung < 0,15 s)', cdDiff < 0.15, `${cdDiff.toFixed(3)} s${cdFirst >= 0.15 ? ` (zuerst ${cdFirst.toFixed(3)} s – Uhr nachgeführt)` : ''}`);
    const before = await kart(host.page, 'authoritative(1)');
    check('Trotz Gas steht Bens Kart bis zum Start', Math.hypot(before.vx, before.vz) === 0);

    // Aufzeichnung in den Seiten: der Host die tatsächliche Fahrspur, beide
    // Bildschirme das, was sie in jedem Bild anzeigen.
    await host.page.evaluate(() => {
      window.__trail = { 0: [], 1: [] };
      window.__rec = setInterval(() => {
        for (const s of [0, 1]) {
          const a = window.__kart.authoritative(s);
          if (a) window.__trail[s].push([a.x, a.z]);
        }
      }, 4);
    });
    for (const s of [host, client]) {
      await s.page.evaluate(() => {
        window.__shown = [];
        window.__recording = true;
        window.__stall = 0;
        let lastBeat = performance.now();
        window.__stallTimer = setInterval(() => {
          const n = performance.now();
          window.__stall = Math.max(window.__stall, n - lastBeat);
          lastBeat = n;
        }, 5);
        const loop = () => {
          if (!window.__recording) return;
          for (const e of window.__kart.entities()) if (e.slot < 2) window.__shown.push({ slot: e.slot, x: e.x, z: e.z });
          requestAnimationFrame(loop);
        };
        requestAnimationFrame(loop);
      });
    }

    // === Fahren ==============================================================
    section('Fahren: Start, Synchronität, Vorhersage');
    await host.page.waitForFunction(() => window.__kart.race().phase === 1, null, { timeout: 10000 });
    await sleep(900);
    const cmdHost = await kart(host.page, 'cmd()');
    check('Gas von Handy A kommt in der Simulation an', (cmdHost.buttons & 1) === 1, JSON.stringify(cmdHost));
    const moving = await kart(host.page, 'authoritative(1)');
    check('Nach „Los“ fährt Bens Kart beim Host', Math.hypot(moving.vx, moving.vz) > 8, `${Math.hypot(moving.vx, moving.vz).toFixed(1)} m/s`);
    check('Handy B zeigt Platz und Runde', (await ctl(phoneB.page, 'hud()'))?.racing === true, JSON.stringify(await ctl(phoneB.page, 'hud()')));
    let peak = 0;
    for (let i = 0; i < 5; i++) {
      await sleep(250);
      peak = Math.max(peak, (await kart(client.page, 'clientStats()')).peak);
    }

    // Item: Schub für Ben – auf seinem Handy sichtbar, per Tipp ausgelöst
    await kart(host.page, 'giveItem(1, 1)');
    await phoneB.page.waitForFunction(() => window.__ctl.hud() && window.__ctl.hud().item === 1, null, { timeout: 3000 });
    check('Bens Handy zeigt das Item an', (await phoneB.page.textContent('#pad-item-name')) === 'Zisch');
    const tipAt = await phoneNow(phoneB);
    await press(phoneB, 'item');
    await sleep(80);
    await release(phoneB, 'item');
    // Der Tipp läuft vom Handy über Bens Bildschirm zum Host; ohne Grafikkarte hängen die Seiten dabei gelegentlich
    // einige Zehntelsekunden. Gemessen wird, dass er ankommt und wirkt – nicht, dass er nach genau 430 ms gewirkt hat.
    let boosted = await kart(host.page, 'authoritative(1)');
    const tipSent = Date.now();
    while (Date.now() - tipSent < 2500 && !(boosted.boost > 0 && (boosted.item === 0 || boosted.roulette > 0))) {
      await sleep(50);
      boosted = await kart(host.page, 'authoritative(1)');
    }
    // (Das Item ist verbraucht, wenn der Schub läuft – fährt Ben inzwischen durch eine Kiste, läuft schon das nächste Roulette.)
    check('Tipp auf Item: Schub wirkt beim Host', boosted.boost > 0 && (boosted.item === 0 || boosted.roulette > 0), `noch ${boosted.boost} Ticks, Item ${boosted.item}, nach ${Date.now() - tipSent + 80} ms`);
    check('… und Bens Handy bekommt die Rückmeldung', await sawTone(phoneB, 'boost', tipAt), await tonesSince(phoneB, tipAt));

    // Rollreifen von Anna: erscheint auf beiden Bildschirmen
    await kart(host.page, 'giveItem(0, 2)');
    await sleep(120);
    await press(phoneA, 'item');
    await sleep(80);
    await release(phoneA, 'item');
    let tiresHost = 0;
    let tiresClient = 0;
    // (bis zu 4 s: Hängt eine Seite ohne Grafikkarte gerade, kommt der Tipp verspätet an – er geht aber nicht verloren;
    // der Reifen selbst lebt lange genug, um auf beiden Bildschirmen gesehen zu werden)
    for (const until = Date.now() + 4000; Date.now() < until && !(tiresHost >= 1 && tiresClient >= 1); ) {
      await sleep(60);
      tiresHost = Math.max(tiresHost, (await kart(host.page, 'things()')).filter((t) => t.kind === 1).length);
      tiresClient = Math.max(tiresClient, (await kart(client.page, 'things()')).filter((t) => t.kind === 1).length);
    }
    check('Annas Rollreifen rollt auf beiden Bildschirmen', tiresHost >= 1 && tiresClient >= 1, `${tiresHost} / ${tiresClient}`);

    // Fahrspur auswerten, bevor die Karts die erste Kurve erreichen
    const shown = {};
    for (const s of [host, client]) {
      shown[s.name] = await s.page.evaluate(() => {
        window.__recording = false;
        clearInterval(window.__stallTimer);
        return { list: window.__shown, stall: window.__stall };
      });
    }
    await sleep(400);
    const trail = await host.page.evaluate(() => {
      clearInterval(window.__rec);
      return window.__trail;
    });
    // Alles, was ein Bildschirm angezeigt hat, muss auf der echten Fahrspur
    // liegen – unabhängig davon, wie viel früher oder später er es zeigt.
    const offTrack = (list, slot) => {
      let worst = 0;
      for (const e of list) {
        if (e.slot !== slot) continue;
        const pts = trail[e.slot];
        let best = Infinity;
        for (let k = 1; k < pts.length; k++) {
          const [ax, az] = pts[k - 1];
          const [bx, bz] = pts[k];
          const dx = bx - ax;
          const dz = bz - az;
          const len2 = dx * dx + dz * dz;
          const t = len2 > 0 ? Math.max(0, Math.min(1, ((e.x - ax) * dx + (e.z - az) * dz) / len2)) : 0;
          best = Math.min(best, Math.hypot(e.x - (ax + dx * t), e.z - (az + dz * t)));
          if (best < 1e-4) break;
        }
        worst = Math.max(worst, best);
      }
      return worst;
    };
    const annaAtBen = offTrack(shown.client.list, 0);
    const benAtAnna = offTrack(shown.host.list, 1);
    const benOwn = offTrack(shown.client.list, 1);
    // Am Start rempeln die Karts leicht; ein Rempler versetzt ein Kart schlagartig um einige Zentimeter.
    const stall = Math.max(shown.host.stall, shown.client.stall);
    // Die echte Fahrspur zeichnet der Host in kurzen Abständen auf. Hing eine der Seiten lange (ohne Grafikkarte unter
    // Last bis zu Sekunden), hat die Aufzeichnung dort eine Lücke: Die Gerade über die Lücke weicht von der gefahrenen
    // Kurve ab, und ein Abstand dazu sagt nichts mehr. Dann wird nur gemeldet, nicht gewertet.
    if (stall > 300 && (annaAtBen >= 0.4 || benAtAnna >= 0.4)) {
      console.log(`  ----  Fahrspur nicht auswertbar: Testmaschine hing ${stall.toFixed(0)} ms (Anna bei Ben max. ${(annaAtBen * 100).toFixed(1)} cm, Ben bei Anna max. ${(benAtAnna * 100).toFixed(1)} cm)`);
    } else {
      check('Annas Kart bei Ben liegt auf der echten Fahrspur (< 40 cm, auch bei Remplern)', annaAtBen < 0.4, `max. ${(annaAtBen * 100).toFixed(1)} cm`);
      check('Bens Kart bei Anna liegt auf der echten Fahrspur (< 40 cm, auch bei Remplern)', benAtAnna < 0.4, `max. ${(benAtAnna * 100).toFixed(1)} cm`);
    }
    if (stall > 120) {
      console.log(`  ----  Vorhersage nicht auswertbar: Testmaschine hing ${stall.toFixed(0)} ms (Korrektur max. ${(peak * 100).toFixed(1)} cm, eigene Spur ${(benOwn * 100).toFixed(1)} cm)`);
    } else {
      // Rempler kennt nur der Host; das eigene Kart weicht dann kurz ab und wird sanft nachgeführt.
      check('Bens eigenes Kart: Vorhersage bleibt nah am Host (< 60 cm, auch bei Remplern)', benOwn < 0.6, `max. ${(benOwn * 100).toFixed(1)} cm, Korrektur max. ${(peak * 100).toFixed(2)} cm`);
    }
    let driven = 0;
    for (let k = 1; k < trail[1].length; k++) driven += Math.hypot(trail[1][k][0] - trail[1][k - 1][0], trail[1][k][1] - trail[1][k - 1][1]);
    check('Bens Kart ist wirklich gefahren', driven > 30, `${driven.toFixed(0)} m Strecke`);

    // Treffer: nur der Host weiß davon – Ben dreht sich auf beiden Bildschirmen, sein Handy meldet es
    await release(phoneA, 'gas');
    await release(phoneB, 'gas');
    // Wer gerade getroffen wurde (Annas Rollreifen, eine Presse, ein Item der KI), ist kurz unverwundbar – dann bliebe
    // der Treffer hier ohne Wirkung und ohne Rückmeldung. Erst abwarten, bis Ben wieder verwundbar ist.
    let benBefore = await kart(host.page, 'authoritative(1)');
    const wasShielded = benBefore.shield > 0 || benBefore.spin > 0;
    for (const until = Date.now() + 6000; Date.now() < until && (benBefore.shield > 0 || benBefore.spin > 0 || benBefore.respawn > 0 || benBefore.tow > 0 || benBefore.guard > 0); ) {
      await sleep(100);
      benBefore = await kart(host.page, 'authoritative(1)');
    }
    const hitAt = await phoneNow(phoneB);
    await kart(host.page, 'debugHit(1)');
    // Die Anzeige folgt mit dem nächsten gezeichneten Bild; mehrmals nachsehen.
    const spinSeen = [0, 0];
    for (let i = 0; i < 10 && !(spinSeen[0] > 0 && spinSeen[1] > 0); i++) {
      await sleep(100);
      const [eh, ec] = await Promise.all([kart(host.page, 'entities()'), kart(client.page, 'entities()')]);
      spinSeen[0] = Math.max(spinSeen[0], eh.find((e) => e.slot === 1).spin);
      spinSeen[1] = Math.max(spinSeen[1], ec.find((e) => e.slot === 1).spin);
    }
    check('Treffer: Ben schleudert beim Host und auf seinem eigenen Bildschirm', spinSeen[0] > 0 && spinSeen[1] > 0, `${spinSeen[0]} / ${spinSeen[1]} Ticks`);
    check('… und sein Handy meldet den Treffer', await sawTone(phoneB, 'bad', hitAt), `${await tonesSince(phoneB, hitAt)}${wasShielded ? ' (Ben war kurz zuvor getroffen worden: abgewartet)' : ''}`);

    // Anhalten: danach müssen beide Bildschirme exakt dasselbe zeigen.
    await sleep(3500);
    const [hs, cs] = await Promise.all([kart(host.page, 'entities()'), kart(client.page, 'entities()')]);
    let rest = 0;
    for (const slot of [0, 1]) rest = Math.max(rest, dist(hs.find((e) => e.slot === slot), cs.find((e) => e.slot === slot)));
    check('Im Stand zeigen beide Bildschirme dieselben Positionen (< 2 cm)', rest < 0.02, `${(rest * 1000).toFixed(2)} mm`);
    const [stH, stC] = await Promise.all([kart(host.page, 'standings()'), kart(client.page, 'standings()')]);
    check('Beide Bildschirme kennen dieselbe Platzierung', JSON.stringify(stH.map((s) => s.slot)) === JSON.stringify(stC.map((s) => s.slot)), stH.map((s) => `${s.place}:${s.slot + 1}`).join(' '));
    const fps = [(await kart(host.page, 'rates()')).fps, (await kart(client.page, 'rates()')).fps];
    console.log(`        (Bildrate in dieser Testumgebung: ${fps.join(' / ')} FPS mit Software-Rendering – sagt nichts über echte Geräte)`);
    const rc = await kart(client.page, 'rates()');
    const rh = await kart(host.page, 'rates()');
    check('Snapshots beim Mitspieler ≈ 30/s', rc.snap >= 26 && rc.snap <= 34, `${rc.snap}/s`);
    check('Simulation läuft mit 60 Schritten/s (Host und Mitspieler)', Math.abs(rh.tick - 60) <= 3 && Math.abs(rc.tick - 60) <= 3, `${rh.tick} / ${rc.tick}`);
    await shot(host.page, 'race-host-small.png');
  }

  if (wants('reconnect')) {
    // === Wiederverbindung ===================================================
    section('Wiederverbindung');
    // Kleines Fenster: sonst blockiert das Software-Rendering die Seiten sekundenlang.
    await host.page.setViewportSize({ width: 240, height: 150 });
    await client.page.setViewportSize({ width: 240, height: 150 });

    // 1. Handy verliert kurz die Verbindung
    await ctl(phoneA.page, 'dropLink()');
    await host.page.waitForFunction(() => !window.__kart.controller().connected, null, { timeout: 5000 });
    let t0 = Date.now();
    await host.page.waitForFunction(() => window.__kart.controller().connected, null, { timeout: 10000 });
    check('Handy verbindet sich nach Abbruch von selbst neu', true, `${((Date.now() - t0) / 1000).toFixed(1)} s`);
    check('Handy bleibt dabei auf der Tastenfläche', (await ctl(phoneA.page, 'screen()')) === 'pad');

    // 2. Mitspieler-Bildschirm verliert die Verbindung zum Host
    await kart(client.page, 'dropHostLink()');
    t0 = Date.now();
    await client.page.waitForFunction(() => window.__kart.clientStatus() === 'joined', null, { timeout: 12000 });
    check('Bildschirm verbindet sich nach Abbruch neu mit dem Host', true, `${((Date.now() - t0) / 1000).toFixed(1)} s`);
    check('… und hat denselben Platz', (await kart(client.page, 'slot()')) === 1);
    await sleep(600);
    check('… und ist im selben Rennen', (await kart(client.page, 'view()')) === 'game' && (await kart(client.page, 'entities()')).length === 4);

    // 3. Mitspieler lädt die Seite neu
    if (process.env.VERBOSE) console.log('        ', new Date().toISOString().slice(17, 23), 'Neuladen Mitspieler');
    await client.page.reload();
    await client.page.waitForFunction(() => window.__kart && window.__kart.clientStatus() === 'joined', null, { timeout: 20000 });
    check('Nach Neuladen: Mitspieler ist automatisch zurück', true);
    check('… auf demselben Platz', (await kart(client.page, 'slot()')) === 1);
    lobby = await kart(host.page, 'lobby()');
    if (process.env.VERBOSE) {
      console.log('        ', new Date().toISOString().slice(17, 23), 'Beginn Beobachtung');
      for (let i = 0; i < 12; i++) {
        const h = await kart(host.page, 'lobby()');
        console.log('        ', i * 250, 'ms host:', JSON.stringify(h.players.map((p) => [p.name, p.online])), 'client:', await kart(client.page, 'clientStatus()'), await kart(client.page, 'view()'));
        await sleep(250);
      }
    }
    // Direkt nach dem Neuladen baut der Mitspieler seine Welt auf; ohne Grafikkarte steht seine Seite dabei
    // sekundenlang, und der Host kann ihn für einen Moment als getrennt führen. Entscheidend ist, dass es
    // bei zwei Spielern bleibt und er von selbst wieder als verbunden erscheint.
    const backSince = Date.now();
    let backAfter = -1;
    while (Date.now() - backSince < 12000) {
      lobby = await kart(host.page, 'lobby()');
      if (lobby.players.length === 2 && lobby.players[1].online) {
        backAfter = Date.now() - backSince;
        break;
      }
      await sleep(200);
    }
    check('… und der Host führt weiterhin genau 2 Spieler, Ben ist verbunden', backAfter >= 0, `${JSON.stringify(lobby.players.map((p) => [p.slot, p.name, p.online]))}${backAfter > 300 ? `, kurz getrennt – wieder da nach ${(backAfter / 1000).toFixed(1)} s` : ''}`);
    await client.page.waitForFunction(() => window.__kart.controller().connected, null, { timeout: 15000 });
    check('Handy B findet den neu geladenen Bildschirm von selbst wieder', true);

    // 4. Handy lädt die Seite neu
    await phoneA.page.reload();
    await phoneA.apply();
    await phoneA.page.waitForFunction(() => window.__ctl && window.__ctl.connected(), null, { timeout: 20000 });
    check('Handy A ist nach Neuladen wieder gekoppelt', true);
    await phoneA.page.click('#btn-start');
    await phoneA.page.waitForSelector('#ctl[data-screen="calibrate"]');
    await phoneA.page.click('#btn-calibrate');

    // 5. Host lädt die Seite neu
    await host.page.reload();
    await host.page.waitForSelector('#app[data-view="lobby"]', { timeout: 20000 });
    const codeAfter = (await host.page.textContent('#lobby-code')).trim();
    check('Host hat nach Neuladen denselben Raumcode', codeAfter === code, codeAfter);
    await host.page.waitForFunction(() => {
      const l = window.__kart.lobby();
      return l.players.length === 2 && l.players.every((p) => p.online);
    }, null, { timeout: 25000 });
    check('Mitspieler findet den neu geladenen Host und behält Platz 2', (await kart(client.page, 'slot()')) === 1);
    await client.page.waitForSelector('#app[data-view="lobby"]', { timeout: 5000 });
    check('Alle sind nach dem Host-Neustart zurück in der Lobby', true);
    await host.page.waitForFunction(() => window.__kart.controller().connected, null, { timeout: 15000 });
    check('Handy A findet den neu geladenen Host-Bildschirm', true);
    await host.page.setViewportSize({ width: 1180, height: 820 });
    await client.page.setViewportSize({ width: 1180, height: 820 });
  }

  if (wants('pairing')) {
    // === Zweites Handy übernimmt ============================================
    section('Zweites Handy scannt denselben QR-Code');
    const phoneC = await openPhone('handy-C', await kart(host.page, 'pairUrl()'));
    await phoneC.page.waitForFunction(() => window.__ctl && window.__ctl.connected(), null, { timeout: 20000 });
    await phoneA.page.waitForFunction(() => window.__ctl.status() === 'replaced', null, { timeout: 5000 });
    check('Erstes Handy erfährt, dass es abgelöst wurde', true);
    await sleep(3000);
    check('… und drängt sich nicht von selbst zurück', (await ctl(phoneC.page, 'connected()')) === true && (await ctl(phoneA.page, 'status()')) === 'replaced');
    // Der Testkontext wird hart beendet (kein Abmelden) – der Bildschirm merkt es über das Zeitlimit.
    const tGone = Date.now();
    await closePhone(phoneC);
    await host.page.waitForFunction(() => !window.__kart.controller().connected, null, { timeout: 16000 });
    check('Host bemerkt ein kommentarlos verschwundenes Handy', true, `nach ${((Date.now() - tGone) / 1000).toFixed(1)} s`);
  }

  if (wants('fallback')) {
    // === Handy ohne Neigungssensor ==========================================
    section('Handy ohne Neigungssensor: Touch-Lenkung als Ersatz');
    const phoneT = await openPhone('handy-T', await kart(client.page, 'pairUrl()'), devices['Pixel 5 landscape'], 1, false);
    await phoneT.page.waitForFunction(() => window.__ctl && window.__ctl.connected(), null, { timeout: 20000 });
    await phoneT.page.click('#btn-start');
    await phoneT.page.waitForSelector('#veil:not([hidden])', { timeout: 6000 });
    check('Ohne Sensorwerte erscheint eine verständliche Meldung', (await phoneT.page.textContent('#veil-title')).includes('Keine Neigungslenkung'));
    await shot(phoneT.page, 'phone-no-sensor.png');
    await phoneT.page.click('#veil-btn');
    check('Tastenfläche schaltet auf Touch-Lenkung', await phoneT.page.evaluate(() => document.getElementById('pad').classList.contains('touch')));
    const zone = await phoneT.page.evaluate(() => {
      const r = document.querySelector('[data-steer]').getBoundingClientRect();
      return { x: r.left, y: r.top + r.height / 2, w: r.width };
    });
    await phoneT.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: zone.x + zone.w * 0.85, y: zone.y, id: 9 }] });
    await sleep(200);
    const right = await ctl(phoneT.page, 'steer()');
    await phoneT.cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: zone.x + zone.w * 0.15, y: zone.y, id: 9 }] });
    await sleep(200);
    const left = await ctl(phoneT.page, 'steer()');
    await phoneT.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await sleep(100);
    const centre = await ctl(phoneT.page, 'steer()');
    check('Daumen rechts/links auf der Lenkfläche lenkt rechts/links', right > 0.6 && left < -0.6 && centre === 0, `${right.toFixed(2)} / ${left.toFixed(2)} / ${centre}`);
    await shot(phoneT.page, 'phone-touch.png');
    await closePhone(phoneT);
  }

  if (wants('limits')) {
    // === Grenzen =============================================================
    section('Volle Lobby, falscher Code, laufendes Rennen');
    const extra = [];
    for (const n of ['Cem', 'Dana']) {
      const s = await openScreen(n);
      await joinLobby(s, n, code);
      await s.page.waitForSelector('#app[data-view="lobby"]', { timeout: 20000 });
      extra.push(s);
    }
    lobby = await kart(host.page, 'lobby()');
    check('Vier Spieler in der Lobby', lobby.players.length === 4, lobby.players.map((p) => `${p.slot + 1}:${p.name}`).join(' '));
    const fifth = await openScreen('fuenfter');
    await joinLobby(fifth, 'Emil', code);
    await fifth.page.waitForSelector('#modal:not([hidden])', { timeout: 20000 });
    check('Fünfter Spieler: „Lobby ist voll“', (await fifth.page.textContent('#modal-title')).includes('voll'));
    await fifth.ctx.close();

    // Bewusst verlassen gibt den Platz sofort frei
    await extra[1].page.click('#btn-leave');
    await host.page.waitForFunction(() => window.__kart.lobby().players.length === 3, null, { timeout: 5000 });
    check('„Lobby verlassen“ gibt den Platz sofort frei', true);
    await extra[0].page.click('#btn-leave');
    await host.page.waitForFunction(() => window.__kart.lobby().players.length === 2, null, { timeout: 5000 });
    for (const s of extra) await s.ctx.close();

    const wrong = await openScreen('falsch');
    await joinLobby(wrong, 'Falk', 'CCCCC');
    await wrong.page.waitForSelector('#modal:not([hidden])', { timeout: 25000 });
    check('Falscher Code: „Lobby nicht gefunden“', (await wrong.page.textContent('#modal-title')).includes('nicht gefunden'));
    await wrong.ctx.close();

    // Während des Rennens kommt kein Neuer rein
    await client.page.waitForFunction(() => window.__kart.clientStatus() === 'joined');
    if (await client.page.evaluate(() => document.getElementById('btn-ready').textContent.includes('Ich bin'))) {
      await clickReady(client.page);
    }
    await host.page.waitForFunction(() => !document.getElementById('btn-start').disabled, null, { timeout: 5000 });
    // Großzügige Frist: Der Host wurde oben neu geladen und übersetzt hier alle Grafikprogramme zum ersten
    // Mal, während der Mitspieler (schon warm) sofort rendert. Ohne Grafikkarte teilen sich beide Seiten
    // einen Grafikprozess, und jede Rückfrage des Hosts wartet hinter einem Bild des Mitspielers – gemessen
    // rund 30 s für das erste Bild (mit DIAG=1 und CPU-Profil: alles in onFirstUse von three.js). Auf
    // getrennten Geräten gibt es diese Konkurrenz nicht.
    await clickStart(host.page, { timeout: 120000 });
    await host.page.waitForSelector('#app[data-view="game"]');
    const late = await openScreen('spaet');
    await joinLobby(late, 'Gero', code);
    await late.page.waitForSelector('#modal:not([hidden])', { timeout: 20000 });
    check('Beitritt während des Rennens: klare Absage', (await late.page.textContent('#modal-title')).includes('läuft'));
    await late.ctx.close();
    if (process.env.VERBOSE) console.log('        vor „Zur Lobby“: Host', await kart(host.page, 'role()'), await kart(host.page, 'view()'), '· Mitspieler', await kart(client.page, 'role()'), await kart(client.page, 'clientStatus()'), await kart(client.page, 'view()'));
    await toLobby(host.page);
    if (process.env.VERBOSE) {
      for (let i = 0; i < 16; i++) {
        console.log('        ', i * 500, 'ms · Host', await kart(host.page, 'role()'), await kart(host.page, 'view()'), JSON.stringify((await kart(host.page, 'lobby()'))?.players?.map((p) => [p.name, p.online])), '· Mitspieler', await kart(client.page, 'role()'), await kart(client.page, 'clientStatus()'), await kart(client.page, 'view()'));
        await sleep(500);
      }
    }
    // Vier Bildschirme teilen sich hier einen Rechner ohne Grafikkarte: Der Mitspieler braucht unter Last länger als 5 s.
    await client.page.waitForSelector('#app[data-view="lobby"]', { timeout: 20000 });
    check('Host holt alle zurück in die Lobby', true);
  }

  if (wants('hostleave')) {
    // === Host verlässt die Lobby ============================================
    section('Host verlässt die Lobby');
    if ((await kart(host.page, 'view()')) === 'game') {
      await toLobby(host.page);
      await host.page.waitForSelector('#app[data-view="lobby"]');
    }
    await host.page.click('#btn-leave');
    await client.page.waitForSelector('#modal:not([hidden])', { timeout: 8000 });
    const title = await client.page.textContent('#modal-title');
    check('Mitspieler bekommt sofort eine klare Meldung', title.includes('geschlossen'), title);
    await shot(client.page, 'host-left.png');
    check('Host ist zurück auf der Startseite', (await kart(host.page, 'view()')) === 'home');
  }

  await closePhone(phoneA);
  await closePhone(phoneB);
  await host.ctx.close();
  await client.ctx.close();

  if (wants('hostgone')) {
    // === Host verschwindet ohne Abschied ====================================
    section('Host verschwindet ohne Abschied (Tab geschlossen)');
    const h2 = await openScreen('host2');
    const code2 = await createLobby(h2, 'Anna');
    const c2 = await openScreen('client2');
    await joinLobby(c2, 'Ben', code2);
    await c2.page.waitForSelector('#app[data-view="lobby"]', { timeout: 20000 });
    // Tab schließen bzw. wegnavigieren löst beim Host 'pagehide' aus.
    await h2.page.goto('about:blank');
    const t0 = Date.now();
    await c2.page.waitForSelector('#banner:not([hidden])', { timeout: 12000 });
    const bannerAfter = ((Date.now() - t0) / 1000).toFixed(1);
    check('Mitspieler sieht zuerst „verbinde neu …“', (await c2.page.textContent('#banner')).includes('verbinde neu'), `nach ${bannerAfter} s`);
    await c2.page.waitForSelector('#modal:not([hidden])', { timeout: 50000 });
    const title = await c2.page.textContent('#modal-title');
    check('… und nach Ablauf der Frist die endgültige Meldung', title.includes('nicht mehr erreichbar'), `${title} nach ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    await c2.ctx.close();
    await h2.ctx.close();

    // Härtester Fall: der Host-Prozess ist einfach weg (kein 'pagehide').
    const h4 = await openScreen('host4');
    const code4 = await createLobby(h4, 'Anna');
    const c4 = await openScreen('client4');
    await joinLobby(c4, 'Ben', code4);
    await c4.page.waitForSelector('#app[data-view="lobby"]', { timeout: 20000 });
    const cdp4 = await h4.ctx.newCDPSession(h4.page);
    const t1 = Date.now();
    // Nicht auf die Antwort warten: eine abgestürzte Seite antwortet nie.
    cdp4.send('Page.crash').catch(() => undefined);
    await c4.page.waitForSelector('#banner:not([hidden])', { timeout: 20000 });
    check('Host stürzt ab: Mitspieler bemerkt es über das Zeitlimit', true, `nach ${((Date.now() - t1) / 1000).toFixed(1)} s`);
    await c4.ctx.close();
    await Promise.race([h4.ctx.close().catch(() => undefined), sleep(3000)]);
  }

  if (wants('race')) {
    // === Ganzes Rennen =======================================================
    section('Ganzes Rennen mit Autopilot auf zwei Bildschirmen (1 Runde)');
    const q = '&auto=1&laps=1';
    const h5 = await openScreen('host5', q);
    const code5 = await createLobby(h5, 'Anna');
    const c5 = await openScreen('client5', q);
    await joinLobby(c5, 'Ben', code5);
    await c5.page.waitForSelector('#app[data-view="lobby"]', { timeout: 20000 });
    await clickReady(c5.page);
    await h5.page.waitForFunction(() => !document.getElementById('btn-start').disabled, null, { timeout: 8000 });
    for (const s of [h5, c5]) await s.page.setViewportSize({ width: 240, height: 150 });
    await clickStart(h5.page);
    await c5.page.waitForSelector('#app[data-view="game"]', { timeout: 25000 });
    const t0 = Date.now();
    // Cockpit-Ansicht beim Mitspieler: umschalten – es wird weiter gezeichnet (das eigene Kart im zweiten Durchgang),
    // das Menü bietet den Rückweg an, die Wahl bleibt gespeichert.
    await c5.page.waitForFunction(() => window.__kart.race().phase === 1, null, { timeout: 60000 });
    const tpStats = await kart(c5.page, 'scene()');
    await c5.page.evaluate(() => window.__kart.setView('first'));
    await sleep(1500);
    const fpStats = await kart(c5.page, 'scene()');
    const fpLabel = await c5.page.textContent('#btn-view');
    const fpSaved = await c5.page.evaluate(() => localStorage.getItem('kart.view'));
    check(
      'Cockpit-Ansicht: umgeschaltet, gezeichnet, Menü bietet „Verfolger“ an, Wahl gespeichert',
      fpLabel === 'Ansicht: Verfolger' && fpSaved === 'first' && fpStats.calls > 0 && fpStats.fps > 0,
      `${tpStats.calls} → ${fpStats.calls} Zeichenaufrufe`,
    );
    await c5.page.evaluate(() => window.__kart.setView('third'));
    await h5.page.waitForFunction(() => window.__kart.race().phase === 2, null, { timeout: 120000 });
    await c5.page.waitForFunction(() => window.__kart.race().phase === 2, null, { timeout: 5000 });
    const [stH, stC] = await Promise.all([kart(h5.page, 'standings()'), kart(c5.page, 'standings()')]);
    // Die Liste erscheint mit dem nächsten gezeichneten Bild.
    const listed = await Promise.all([h5, c5].map((s) => s.page.waitForSelector('#results', { state: 'visible', timeout: 5000 }).then(() => true, () => false)));
    check('Rennen endet auf beiden Bildschirmen mit der Ergebnisliste', listed[0] && listed[1], `nach ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    check('Beide Menschen sind im Ziel', stH.filter((s) => !s.bot).every((s) => s.finished));
    check('Gleiche Ergebnisliste bei Host und Mitspieler', JSON.stringify(stH) === JSON.stringify(stC), stH.map((s) => `${s.place}. ${s.bot ? 'KI' : 'Mensch'} ${s.slot + 1} ${(s.finishTicks / 60).toFixed(1)} s`).join(', '));
    check('Nur der Host kann „Nochmal“ wählen', (await h5.page.isVisible('#btn-again')) && !(await c5.page.isVisible('#btn-again')));
    await h5.page.setViewportSize({ width: 1180, height: 820 });
    await sleep(400);
    await shot(h5.page, 'results.png');
    await h5.page.setViewportSize({ width: 240, height: 150 });
    await h5.page.click('#btn-again');
    await c5.page.waitForFunction(() => window.__kart.race().phase === 0, null, { timeout: 5000 });
    // Die Anzeige folgt mit dem nächsten gezeichneten Bild.
    const gone = await Promise.all([
      c5.page.waitForSelector('#results', { state: 'hidden', timeout: 3000 }).then(() => true, () => false),
      h5.page.waitForSelector('#results', { state: 'hidden', timeout: 3000 }).then(() => true, () => false),
    ]);
    check('„Nochmal“: neues Rennen mit Countdown auf beiden, Ergebnisliste weg', gone[0] && gone[1]);
    const grid = await kart(c5.page, 'entities()');
    check('Alle stehen wieder in der Startaufstellung', grid.length === 4 && grid.every((e) => Math.hypot(e.vx, e.vz) < 0.01));
    await toLobby(h5.page);
    await c5.page.waitForSelector('#app[data-view="lobby"]', { timeout: 5000 });
    check('„Zur Lobby“ holt alle zurück', true);
    await h5.ctx.close();
    await c5.ctx.close();
  }

  if (wants('phase3')) {
    // === Phase 3 =============================================================
    section('Phase 3: Streckenwahl, KI-Stärke, Rundenzahl, Sprung, Absturz und neue Items über zwei Bildschirme');
    // Ohne ?laps=: die Rundenzahl kommt hier aus der Lobby-Auswahl.
    const h6 = await openScreen('host6');
    const code6 = await createLobby(h6, 'Anna');
    const c6 = await openScreen('client6');
    await joinLobby(c6, 'Ben', code6);
    await c6.page.waitForSelector('#app[data-view="lobby"]', { timeout: 20000 });
    // Die Lobby ist eine Bühne mit allen Fahrern (Reiter „Lobby“); Figur und Strecke sind Reiter daneben.
    const steps6 = await Promise.all([h6, c6].map((s) => s.page.getAttribute('.view-lobby', 'data-step')));
    check('Die Lobby beginnt auf beiden Bildschirmen auf der Bühne', steps6.every((x) => x === '3'), steps6.join(', '));
    check('Auf der Bühne stehen alle vier Plätze, der Start- bzw. Bereit-Knopf unten rechts', (await h6.page.locator('#lobby-players .player').count()) === 4 && (await h6.page.isVisible('#btn-start')) && (await c6.page.isVisible('#btn-ready')) && (await h6.page.isHidden('#btn-step-next')));
    await lobbyStep(h6.page, 2);
    check('Reiter „Strecke“: kein Start-Knopf, dafür „Zur Lobby“', (await h6.page.isHidden('#btn-start')) && (await h6.page.isVisible('#btn-step-next')) && (await h6.page.isVisible('.track-card >> nth=0')));
    await h6.page.click('#btn-step-next');
    check('„Zur Lobby“ führt zurück auf die Bühne', (await h6.page.getAttribute('.view-lobby', 'data-step')) === '3');
    await lobbyStep(h6.page, 2);
    check(`${RELEASED} Strecken stehen zur Wahl`, (await h6.page.locator('.track-card').count()) === RELEASED);
    check('Jede Strecke als Kachel mit Bild', (await h6.page.locator('.track-card img.track-img').count()) === RELEASED);
    check('Mitspieler kann Strecke und KI-Stärke nicht ändern', (await c6.page.locator('.track-card').first().isDisabled()) && (await c6.page.locator('#ai-level button').first().isDisabled()));
    await pickTrack(h6.page, 1);
    await lobbyStep(h6.page, 3);
    await h6.page.locator('#ai-level button[data-level="3"]').click();
    await c6.page.waitForFunction(() => window.__kart.lobby().track === 1 && window.__kart.lobby().aiLevel === 3, null, { timeout: 5000 });
    check('Wahl des Hosts kommt beim Mitspieler an', (await c6.page.locator('.track-card[data-on="true"] .track-name').textContent()) === 'Möwenklippe' && (await c6.page.locator('#ai-level button[aria-pressed="true"]').textContent()) === 'Schwer');
    check('Mitspieler sieht die gewählte Strecke im Detail', (await c6.page.textContent('#td-name')) === 'Möwenklippe' && (await c6.page.textContent('#sum-track-name')) === 'Möwenklippe');
    // Rundenzahl: Vorgabe 3, nur der Host stellt um
    check('Rundenzahl steht anfangs auf 3', (await kart(c6.page, 'lobby()')).laps === 3 && (await c6.page.locator('#lap-count button[aria-pressed="true"]').textContent()) === '3');
    check('Mitspieler kann die Rundenzahl nicht ändern', (await c6.page.locator('#lap-count button').count()) === 4 && (await c6.page.locator('#lap-count button[data-laps="5"]').isDisabled()));
    await h6.page.locator('#lap-count button[data-laps="4"]').click();
    const lapsSynced = await c6.page.waitForFunction(() => window.__kart.lobby().laps === 4, null, { timeout: 5000 }).then(() => true, () => false);
    check('Host stellt 4 Runden ein – der Mitspieler sieht 4', lapsSynced && (await c6.page.locator('#lap-count button[aria-pressed="true"]').textContent()) === '4');
    await lobbyStep(c6.page, 3);
    await c6.page.locator('#lap-count button[data-laps="2"]').click({ force: true });
    await sleep(300);
    check('Klick des Mitspielers ändert nichts', (await kart(h6.page, 'lobby()')).laps === 4 && (await kart(c6.page, 'lobby()')).laps === 4);
    // Figurenwahl: jeder wählt selbst, dieselbe Figur darf doppelt vorkommen
    // Die Bilder der Figuren entstehen nacheinander im Hintergrund.
    const drawn = await h6.page.waitForFunction(() => [...document.querySelectorAll('.char-card img.char-face')].filter((i) => i.src.startsWith('data:image/png')).length === 4, null, { timeout: 15000 }).then(() => true, () => false);
    check('Vier Figuren stehen zur Wahl, mit Bild und Fahrwerten', (await h6.page.locator('.char-card').count()) === 4 && drawn && (await h6.page.locator('.char-card .pips i.on').count()) > 8);
    const before6 = await kart(h6.page, 'lobby()');
    check('Ohne Wahl fährt jeder die Figur seines Platzes', before6.players.every((p) => p.character === p.slot), before6.players.map((p) => p.character).join(', '));
    await lobbyStep(h6.page, 1);
    await lobbyStep(c6.page, 1);
    await h6.page.locator('.char-card').nth(3).click();
    await c6.page.locator('.char-card').nth(3).click();
    await c6.page.waitForFunction(() => window.__kart.lobby().players.every((p) => p.character === 3), null, { timeout: 5000 });
    await h6.page.waitForFunction(() => window.__kart.lobby().players.every((p) => p.character === 3), null, { timeout: 5000 });
    check('Beide wählen dieselbe Figur – auf beiden Bildschirmen sichtbar', (await h6.page.locator('.char-card[data-on="true"] .char-name').textContent()) === 'Zünd-Zoe' && (await c6.page.locator('.player .player-fig').first().textContent()).includes('Zünd-Zoe'));
    await h6.page.waitForFunction(() => /Ben/.test(document.querySelectorAll('.char-card')[3].querySelector('.char-who').textContent), null, { timeout: 5000 }).catch(() => undefined);
    check('Auf der Figurenkarte steht, welcher Mitspieler sie fährt', /Ben/.test(await h6.page.locator('.char-card').nth(3).locator('.char-who').textContent()) && !/Anna/.test(await h6.page.locator('.char-card').nth(3).locator('.char-who').textContent()));
    await c6.page.locator('.char-card').nth(1).click();
    await h6.page.waitForFunction(() => window.__kart.lobby().players.find((p) => !p.isHost).character === 1, null, { timeout: 5000 });
    check('Ben wechselt zur Füchsin – der Host sieht es', true);
    // Jeder Schritt passt auf den Bildschirm (iPad quer, 1180 × 820) – nichts scrollt als Ganzes.
    const scrolls = [];
    for (const s of [h6, c6]) {
      for (const n of [1, 2, 3]) {
        await lobbyStep(s.page, n);
        const over = await s.page.evaluate(() => { const v = document.querySelector('.view-lobby'); return v.scrollHeight - v.clientHeight; });
        if (over > 0) scrolls.push(`${s.name} Schritt ${n}: ${over} px`);
      }
    }
    check('Kein Schritt der Lobby scrollt (1180 × 820)', scrolls.length === 0, scrolls.join(', '));
    // Handy koppeln und Zahnrad: QR-Code im Fenster, Einstellungen und Diagnose in der Leiste.
    await h6.page.click('#btn-pair-lobby');
    await h6.page.waitForSelector('#modal:not([hidden])', { timeout: 3000 });
    check('„Handy koppeln“ zeigt QR-Code, Stand und Anleitung', (await h6.page.textContent('#modal-title')) === 'Handy koppeln' && (await h6.page.locator('#modal .qr svg').count()) === 1 && /Kein Handy verbunden/.test(await h6.page.textContent('#pair-status')) && (await h6.page.locator('#modal .steps li').count()) === 3);
    await h6.page.click('#modal-actions button');
    await h6.page.click('#btn-tools');
    // (Zwei Gruppen: Ansicht – Verfolger, Cockpit – und Grafik mit vier Stufen.)
    check(
      'Zahnrad öffnet Einstellungen und Diagnose',
      (await h6.page.isVisible('#lobby-tools')) &&
        (await h6.page.locator('#tools-settings .seg').count()) === 2 &&
        (await h6.page.locator('#tools-settings .seg button').count()) === 6 &&
        (await h6.page.locator('#tools-settings .seg button', { hasText: 'Cockpit' }).count()) === 1 &&
        (await h6.page.locator('#debug-slot #debug').count()) === 1,
    );
    await h6.page.click('#btn-tools-close');
    check('… und schließt wieder', await h6.page.isHidden('#lobby-tools'));
    await shot(h6.page, 'lobby-phase3.png');
    await shot(c6.page, 'lobby-phase3-client.png');
    await clickReady(c6.page);
    await h6.page.waitForFunction(() => !document.getElementById('btn-start').disabled, null, { timeout: 8000 });
    for (const s of [h6, c6]) await s.page.setViewportSize({ width: 240, height: 150 });
    await clickStart(h6.page);
    await c6.page.waitForSelector('#app[data-view="game"]', { timeout: 25000 });
    await c6.page.waitForFunction(() => window.__kart.race() && window.__kart.race().phase === 1, null, { timeout: 20000 });
    const [trH, trC] = await Promise.all([kart(h6.page, 'track()'), kart(c6.page, 'track()')]);
    check('Beide fahren auf der gewählten Strecke', trH.index === 1 && trC.index === 1, `${trH.name} / ${trC.name}, ${trH.length.toFixed(0)} m`);
    const [charsH, charsC] = await Promise.all([h6, c6].map(async (s) => (await kart(s.page, 'entities()')).sort((a, b) => a.slot - b.slot).map((e) => e.char)));
    const lapShown = await Promise.all([h6, c6].map((s) => s.page.waitForFunction(() => document.getElementById('rh-lap').textContent === '1/4', null, { timeout: 5000 }).then(() => true, () => false)));
    const [lapsH, lapsC] = await Promise.all([kart(h6.page, 'race().laps'), kart(c6.page, 'race().laps')]);
    check('Im Rennen gilt die gewählte Rundenzahl: Anzeige „1/4“ auf beiden', lapShown[0] && lapShown[1] && lapsH === 4 && lapsC === 4, `Host ${lapsH}, Ben ${lapsC}`);
    check('Im Rennen fahren alle ihre gewählte Figur, die KI die ihres Platzes', JSON.stringify(charsH) === '[3,1,2,3]' && JSON.stringify(charsC) === '[3,1,2,3]', `Host ${charsH.join('')} / Ben ${charsC.join('')}`);

    // Sprung: Anna (Host, Tastatur) nimmt Anlauf auf die Schanze
    await kart(h6.page, `place(0, ${trH.gapAt - 45}, 0)`);
    await h6.page.keyboard.down('ArrowUp');
    let airHost = 0;
    let airClient = 0;
    let fell = false;
    let highest = 0;
    for (let i = 0; i < 40; i++) {
      await sleep(70);
      const [a, list] = await Promise.all([kart(h6.page, 'authoritative(0)'), kart(c6.page, 'entities()')]);
      const shown = list.find((e) => e.slot === 0);
      if (a.flags & 8) airHost++;
      if (shown && shown.flags & 8) {
        airClient++;
        highest = Math.max(highest, shown.y);
      }
      if (a.respawn > 0) fell = true;
    }
    await h6.page.keyboard.up('ArrowUp');
    const landed = await kart(h6.page, 'authoritative(0)');
    check('Sprung über die Lücke: Anna fliegt und landet dahinter', airHost >= 2 && !fell && landed.seg * 1 > trH.gapAt + 5, `${airHost} Messungen in der Luft, danach bei ${landed.seg} m`);
    check('Ben sieht den Sprung (Kart in der Luft)', airClient >= 1, `${airClient} Messungen, höchster Punkt ${highest.toFixed(1)} m`);

    // Absturz: Bens Kart wird mitten in die Lücke gesetzt – seine Vorhersage muss Sturz und Zurücksetzen mitmachen
    await kart(h6.page, `place(1, ${trH.gapAt + 3}, 0)`);
    let sawFall = false;
    for (let i = 0; i < 30 && !sawFall; i++) {
      await sleep(60);
      const p = await kart(c6.page, 'predicted()');
      sawFall = p.respawn > 0;
    }
    check('Absturz: Bens eigener Bildschirm zeigt das Zurücksetzen', sawFall);
    await sleep(1600);
    const [authB, predB] = await Promise.all([kart(h6.page, 'authoritative(1)'), kart(c6.page, 'predicted()')]);
    check('Danach steht Ben vor der Lücke – bei Host und Mitspieler an derselben Stelle', authB.respawn === 0 && authB.seg < trH.gapAt - 15 && Math.hypot(authB.x - predB.x, authB.z - predB.z) < 0.5, `Abschnitt ${authB.seg}, Abweichung ${Math.hypot(authB.x - predB.x, authB.z - predB.z).toFixed(2)} m`);

    // Neue Items vom Host aus: Nebelkerze und Brummkreisel erscheinen auf beiden Bildschirmen
    const useItem = async (item) => {
      await kart(h6.page, `giveItem(0, ${item})`);
      await sleep(120);
      await h6.page.keyboard.down('Space');
      await sleep(150);
      await h6.page.keyboard.up('Space');
    };
    await kart(h6.page, 'place(0, 60, 0)');
    await kart(h6.page, 'place(1, 110, 2)');
    await sleep(200);
    await useItem(7);
    await sleep(300);
    const smoke = await Promise.all([kart(h6.page, 'things()'), kart(c6.page, 'things()')]);
    check('Nebelkerze: Rauchwolke auf beiden Bildschirmen', smoke.every((l) => l.some((t) => t.kind === 4)));
    // Der Kreisel sucht den Fahrer einen Platz vor Anna. Damit das sicher Ben ist, stehen die
    // KI-Gegner hinter beiden (sonst hängt es davon ab, wo sie nach einer Minute Rennen gerade sind).
    await kart(h6.page, 'place(2, 12, -2)');
    await kart(h6.page, 'place(3, 24, 2)');
    await sleep(150);
    await useItem(4);
    let topSeen = [0, 0];
    let benHit = false;
    let warned = false;
    for (let i = 0; i < 40 && !benHit; i++) {
      await sleep(60);
      const [lh, lc, b] = await Promise.all([kart(h6.page, 'things()'), kart(c6.page, 'things()'), kart(h6.page, 'authoritative(1)')]);
      if (lh.some((t) => t.kind === 3)) topSeen[0]++;
      if (lc.some((t) => t.kind === 3)) topSeen[1]++;
      // Auf Bens Bildschirm steht, dass der Kreisel ihn sucht (Ziel = sein Platz) – daraus entsteht die Warnung.
      if (lc.some((t) => t.kind === 3 && t.target === 1)) warned = true;
      benHit = b.spin > 0;
    }
    check('Brummkreisel: auf beiden Bildschirmen zu sehen und trifft Ben vor Anna', topSeen[0] > 0 && topSeen[1] > 0 && benHit, `${topSeen.join(' / ')} Messungen`);
    check('Ben wird gewarnt: der Kreisel hat seinen Platz als Ziel', warned);

    // Kurzschluss: trifft nur, wer vorn liegt; Bens Vorhersage übernimmt die Drosselung
    await sleep(2500);
    await useItem(6);
    await sleep(250);
    const [stallAuth, stallPred, self] = await Promise.all([kart(h6.page, 'authoritative(1)'), kart(c6.page, 'predicted()'), kart(h6.page, 'authoritative(0)')]);
    check('Kurzschluss drosselt Ben (vorn), nicht Anna – auch in Bens Vorhersage', stallAuth.stall > 0 && stallPred.stall > 0 && self.stall === 0, `Host ${stallAuth.stall}, Vorhersage ${stallPred.stall} Ticks`);

    // Stoßfänger fängt den nächsten Treffer ab
    await useItem(5);
    await sleep(200);
    const guarded = await kart(h6.page, 'authoritative(0)');
    await kart(h6.page, 'debugHit(0)');
    await sleep(100);
    const after = await kart(h6.page, 'authoritative(0)');
    check('Stoßfänger: aktiv nach dem Einsatz, fängt einen Treffer ab', guarded.guard > 0 && after.guard === 0 && after.spin === 0, `${guarded.guard} Ticks Schutz`);

    // Abschleppdrache: zieht Anna von selbst über die Strecke; Ben sieht es; die Bremse kappt
    await kart(h6.page, 'place(0, 300, 0)');
    await sleep(200);
    const kiteFrom = await kart(h6.page, 'authoritative(0)');
    await useItem(9);
    let towHost = 0;
    let towClient = 0;
    let fastest = 0;
    for (let i = 0; i < 14; i++) {
      await sleep(90);
      const [a, list] = await Promise.all([kart(h6.page, 'authoritative(0)'), kart(c6.page, 'entities()')]);
      if (a.tow > 0) towHost++;
      fastest = Math.max(fastest, Math.hypot(a.vx, a.vz));
      const shown = list.find((e) => e.slot === 0);
      if (shown && shown.tow > 0) towClient++;
    }
    const kiteMid = await kart(h6.page, 'authoritative(0)');
    check('Abschleppdrache zieht Anna ohne Gas und ohne Lenken mit rund 40 m/s', towHost >= 6 && fastest > 38 && kiteMid.seg - kiteFrom.seg > 35, `${towHost} Messungen am Drachen, Spitze ${fastest.toFixed(0)} m/s, ${kiteMid.seg - kiteFrom.seg} m weiter`);
    check('Ben sieht Anna am Drachen', towClient >= 3, `${towClient} Messungen`);
    await h6.page.keyboard.down('ArrowDown');
    await sleep(200);
    await h6.page.keyboard.up('ArrowDown');
    const kiteCut = await kart(h6.page, 'authoritative(0)');
    check('Die Bremse kappt den Drachen', kiteCut.tow === 0 && kiteCut.respawn === 0, `noch ${kiteCut.tow} Ticks`);

    // Kugel: Anna rollt sich zusammen (am Boden), macht einen Satz und landet wieder als Kart – Ben sieht die Kugel.
    // Jede Seite schreibt selbst mit (ohne Grafikkarte dauert jede Abfrage von außen lange).
    const recordRobot = () => {
      window.__robot = { ticks: 0, legs: 0, air: false, done: false, fell: false };
      window.__robotTimer = setInterval(() => {
        const e = window.__kart.entities().find((x) => x.slot === 0);
        const look = window.__kart.look(0);
        const r = window.__robot;
        if (!e || !look) return;
        r.ticks = Math.max(r.ticks, e.robot);
        r.legs = Math.max(r.legs, look.robot);
        if (e.robot > 30 && e.flags & 8) r.air = true;
        // Gestürzt, bevor die Kugel gelandet ist? (Danach rollt Anna ungelenkt aus – das zählt nicht zur Kugel.)
        if (r.ticks > 0 && !r.done && e.respawn > 0) r.fell = true;
        if (r.ticks > 0 && e.robot === 0) r.done = true;
      }, 16);
    };
    await kart(h6.page, 'place(0, 20, 0)');
    await kart(h6.page, 'place(1, 200, -2)');
    await sleep(300);
    await Promise.all([h6, c6].map((s) => s.page.evaluate(recordRobot)));
    const robotAt = await kart(h6.page, 'race().time');
    await useItem(8);
    const robotStart = await kart(h6.page, 'authoritative(0)');
    await h6.page.waitForFunction((t) => window.__kart.race().time > t + 150, robotAt, { timeout: 60000 }).catch(() => {});
    await c6.page.waitForFunction((t) => window.__kart.race().time > t + 150, robotAt, { timeout: 60000 }).catch(() => {});
    const [robotH, robotC] = await Promise.all([h6, c6].map((s) => s.page.evaluate(() => {
      clearInterval(window.__robotTimer);
      return window.__robot;
    })));
    const robotEnd = await kart(h6.page, 'authoritative(0)');
    check('Kugel: Anna rollt sich zusammen und springt – auf beiden Bildschirmen zu sehen', robotStart.item === 0 && [robotH, robotC].every((r) => r.ticks > 30 && r.legs > 0.9 && r.air), `Host ${robotH.ticks} Ticks / Kugel ${robotH.legs.toFixed(2)}, Ben ${robotC.ticks} Ticks / Kugel ${robotC.legs.toFixed(2)}`);
    check('Kugel: landet wieder als Kart, ohne Absturz', robotH.done && !robotH.fell && robotEnd.robot === 0, `Kugel ${robotEnd.robot}, gelandet ${robotH.done}, gestürzt ${robotH.fell}, Abschnitt ${robotEnd.seg}`);

    // Kleber: Anna (vorn) schießt auf Ben direkt hinter ihr. Ben bekommt Kleber auf den Bildschirm (vier Sekunden), Anna nicht;
    // Ben sieht Annas Pistole ausklappen.
    const recordGlue = () => {
      window.__glue = { gun: 0, me: 0, veil: false, svg: false, shown: 0, other: 0 };
      window.__glueTimer = setInterval(() => {
        const k = window.__kart;
        const g = window.__glue;
        const look = k.look(0);
        if (look) g.gun = Math.max(g.gun, look.gun);
        const sc = k.scene();
        if (sc) g.shown = Math.max(g.shown, sc.glue);
        const veil = document.getElementById('glue-veil');
        if (veil && !veil.hidden) {
          g.veil = true;
          if (veil.querySelector('svg path')) g.svg = true;
        }
        const own = k.predicted ? k.predicted() : null;
        if (own) g.me = Math.max(g.me, own.glue);
        const anna = k.entities().find((x) => x.slot === 0);
        if (anna) g.other = Math.max(g.other, anna.glue);
      }, 16);
    };
    // (Die beiden KI-Karts weit zurück – sonst fährt womöglich eine zwischen Anna und Ben, und der Kleber trifft zu Recht sie.)
    await kart(h6.page, 'place(2, 40, -2)');
    await kart(h6.page, 'place(3, 60, 2)');
    await kart(h6.page, 'place(0, 330, 0)');
    await kart(h6.page, 'place(1, 318, 0)');
    await sleep(400);
    await Promise.all([h6, c6].map((s) => s.page.evaluate(recordGlue)));
    const glueAt = await kart(h6.page, 'race().time');
    await useItem(14);
    const aimedGlue = await kart(h6.page, 'authoritative(0)');
    await h6.page.waitForFunction((t) => window.__kart.race().time > t + 90, glueAt, { timeout: 60000 }).catch(() => {});
    const glueB = await kart(h6.page, 'authoritative(1)');
    await c6.page.waitForFunction((t) => window.__kart.race().time > t + 90, glueAt, { timeout: 60000 }).catch(() => {});
    const [glueH, glueC] = await Promise.all([h6, c6].map((s) => s.page.evaluate(() => {
      clearInterval(window.__glueTimer);
      return window.__glue;
    })));
    check('Kleber: Annas Pistole zielt auf Ben (direkt dahinter) und klappt auf beiden Bildschirmen aus', aimedGlue.glueShot > 0 && aimedGlue.glueAim === 1 && glueH.gun > 0.9 && glueC.gun > 0.9, `Ziel ${aimedGlue.glueAim}, Pistole Host ${glueH.gun.toFixed(2)} / Ben ${glueC.gun.toFixed(2)}`);
    check('Kleber: Ben ist getroffen – Kleckse auf seinem Bildschirm, nicht auf Annas', glueB.glue > 150 && glueC.me > 200 && glueC.veil && glueC.svg && glueC.shown > 3 && !glueH.veil && glueH.shown === 0, `Host ${glueB.glue} Ticks, Bens Vorhersage ${glueC.me}, Bens Bildschirm ${glueC.shown.toFixed(2)} s`);
    await sleep(4500);
    const glueGone = await c6.page.evaluate(() => ({ hidden: document.getElementById('glue-veil').hidden, glue: window.__kart.scene().glue }));
    check('Kleber: nach gut vier Sekunden ist Bens Sicht wieder frei', glueGone.hidden && glueGone.glue === 0, `Schleier ${glueGone.hidden ? 'weg' : 'noch da'}`);

    // Enterhaken: Ben steht 30 m vor Anna. Solange Anna den Haken hält, sitzt auf ihrem Bildschirm das Fadenkreuz auf Ben.
    // Sie holt aus (zwei Sekunden Lasso), wirft, und die Leine zieht sie bis direkt hinter ihn – nicht an ihm vorbei.
    // Beide Bildschirme sehen ihre Hände am Haken und an der Leine. Jede Seite schreibt selbst mit.
    const recordHook = () => {
      window.__hook = { ticks: 0, aim: -9, handR: 0, handL: 0, lock: -1, endGap: null, minGap: 1e9, was: 0 };
      window.__hookTimer = setInterval(() => {
        const k = window.__kart;
        const h = window.__hook;
        const list = k.entities();
        const anna = list.find((x) => x.slot === 0);
        const ben = list.find((x) => x.slot === 1);
        const look = k.look(0);
        if (look) {
          h.handR = Math.max(h.handR, look.hook[0]);
          h.handL = Math.max(h.handL, look.hook[1]);
        }
        const sc = k.scene();
        if (sc && sc.hookLock >= 0) h.lock = sc.hookLock;
        if (!anna || !ben) return;
        h.ticks = Math.max(h.ticks, anna.hook);
        if (anna.hook > 120) h.aim = anna.hookAim;
        const gap = Math.hypot(ben.x - anna.x, ben.z - anna.z);
        if (anna.hook > 150) h.minGap = Math.min(h.minGap, gap);
        if (h.was > 150 && anna.hook === 0 && h.endGap === null) h.endGap = gap;
        h.was = anna.hook;
      }, 16);
    };
    await kart(h6.page, 'place(2, 40, -2)');
    await kart(h6.page, 'place(3, 60, 2)');
    await kart(h6.page, 'place(0, 318, 0)');
    await kart(h6.page, 'place(1, 348, 0)');
    await sleep(400);
    await Promise.all([h6, c6].map((s) => s.page.evaluate(recordHook)));
    await kart(h6.page, 'giveItem(0, 15)');
    const lockSeen = await h6.page.waitForFunction(() => window.__hook.lock === 1, null, { timeout: 15000 }).then(() => true, () => false);
    const hookHud = await h6.page.textContent('#rh-item-name');
    check('Enterhaken: Anna hält ihn – Name im Bild, das Fadenkreuz sitzt auf Ben (30 m voraus)', lockSeen && /enterhaken/i.test(hookHud || ''), `Fadenkreuz ${lockSeen ? 'auf Ben' : 'fehlt'}, Anzeige „${hookHud}“`);
    const hookAt = await kart(h6.page, 'race().time');
    await useItem(15);
    await h6.page.waitForFunction((t) => window.__kart.race().time > t + 135, hookAt, { timeout: 60000 }).catch(() => {});
    const thrown = await kart(h6.page, 'authoritative(0)');
    check('Enterhaken: nach zwei Sekunden Lasso fliegt er – auf Ben', thrown.hook > 120 && thrown.hookAim === 1, `Ticks ${thrown.hook}, Ziel ${thrown.hookAim}`);
    await h6.page.waitForFunction(() => window.__hook.endGap !== null, null, { timeout: 60000 }).catch(() => {});
    await sleep(700);
    const hookEnd = await kart(h6.page, 'authoritative(0)');
    const hookBen = await kart(h6.page, 'authoritative(1)');
    const [hookH, hookC] = await Promise.all([h6, c6].map((s) => s.page.evaluate(() => {
      clearInterval(window.__hookTimer);
      return window.__hook;
    })));
    check('Enterhaken: Anna zieht sich an Ben heran – beide Bildschirme sehen den Zug und ihre Hände an der Leine', [hookH, hookC].every((h) => h.ticks > 150 && h.aim === 1 && h.handR > 0.9 && h.handL > 0.9), `Host ${hookH.ticks} Ticks / Hände ${hookH.handR.toFixed(2)} ${hookH.handL.toFixed(2)}, Ben ${hookC.ticks} Ticks / Hände ${hookC.handR.toFixed(2)} ${hookC.handL.toFixed(2)}`);
    check('Enterhaken: direkt hinter Ben lässt sie los – herangezogen, nicht vorbei, ohne Absturz', hookH.endGap !== null && hookH.endGap < 6 && hookH.minGap > 1.8 && hookEnd.hook === 0 && hookEnd.respawn === 0 && hookBen.spin === 0, `losgelassen bei ${hookH.endGap === null ? '–' : hookH.endGap.toFixed(1)} m, kleinster Abstand ${hookH.minGap.toFixed(1)} m`);

    // Rakete: Anna (Letzte) verwandelt sich, fliegt in hohem Bogen über die Karte und schlägt bei Ben (einen Platz weiter
    // vorn) ein. Ben schleudert so lange wie nach einem Kreisel, Anna taucht vor ihm auf; Ben wird vorher gewarnt.
    // Ohne Grafikkarte dauert jede Abfrage von außen lange; deshalb schreibt jede Seite selbst mit.
    const recordRocket = () => {
      window.__rocket = { banner: false, spin: {}, rocket: 0, y0: null, top: 0 };
      const el = document.getElementById('race-banner');
      window.__rocketTimer = setInterval(() => {
        if (!el.hidden && el.textContent.includes('Rakete')) window.__rocket.banner = true;
        for (const e of window.__kart.entities()) {
          window.__rocket.spin[e.slot] = Math.max(window.__rocket.spin[e.slot] || 0, e.spin);
          if (e.slot !== 0) continue;
          if (window.__rocket.y0 === null) window.__rocket.y0 = e.y;
          window.__rocket.rocket = Math.max(window.__rocket.rocket, e.rocket);
          window.__rocket.top = Math.max(window.__rocket.top, e.y - window.__rocket.y0);
        }
      }, 16);
    };
    await kart(h6.page, 'place(0, 40, 0)');
    await kart(h6.page, 'place(1, 140, 0)');
    await kart(h6.page, 'place(2, 260, -2)');
    await kart(h6.page, 'place(3, 290, 2)');
    await sleep(300);
    await Promise.all([h6, c6].map((s) => s.page.evaluate(recordRocket)));
    const rocketAt = await kart(h6.page, 'race().time');
    await useItem(10);
    const aimed = await kart(h6.page, 'authoritative(0)');
    await h6.page.waitForFunction((t) => window.__kart.race().time > t + 250, rocketAt, { timeout: 60000 }).catch(() => {});
    await c6.page.waitForFunction((t) => window.__kart.race().time > t + 250, rocketAt, { timeout: 60000 }).catch(() => {});
    const [rocketH, rocketC] = await Promise.all([h6, c6].map((s) => s.page.evaluate(() => {
      clearInterval(window.__rocketTimer);
      return window.__rocket;
    })));
    const [landedA, landedB] = await Promise.all([kart(h6.page, 'authoritative(0)'), kart(h6.page, 'authoritative(1)')]);
    check('Rakete: zielt auf Ben (einen Platz vor Anna)', aimed.rocket > 0 && aimed.aimSlot === 1, `Ziel ${aimed.aimSlot}`);
    check('Rakete: Anna verwandelt sich und fliegt hoch über die Karte – auf beiden Bildschirmen', [rocketH, rocketC].every((r) => r.rocket > 150 && r.top > 30), `Host ${rocketH.rocket} Ticks / ${rocketH.top.toFixed(0)} m, Ben ${rocketC.rocket} Ticks / ${rocketC.top.toFixed(0)} m`);
    check('Rakete: Ben schleudert wie nach einem Kreisel, Anna nicht – auf beiden Bildschirmen', [rocketH, rocketC].every((r) => r.spin[0] === 0 && r.spin[1] > 40 && r.spin[1] <= 75), `Host ${JSON.stringify(rocketH.spin)}, Ben ${JSON.stringify(rocketC.spin)}`);
    check('Rakete: Anna ist gelandet und liegt danach vor Ben', landedA.rocket === 0 && landedA.respawn === 0 && (await kart(h6.page, 'standings()')).findIndex((x) => x.slot === 0) < (await kart(h6.page, 'standings()')).findIndex((x) => x.slot === 1), `Anna Abschnitt ${landedA.seg}, Ben ${landedB.seg}`);
    check('Rakete: Ben wird gewarnt, Anna nicht', rocketC.banner && !rocketH.banner);

    // Gleiter: Anna springt hoch, breitet die Flügel aus und gleitet schneller als ihr Höchsttempo – Ben sieht es.
    const recordWing = () => {
      window.__wing = { glide: 0, from: null, to: null, top: 0, y0: null };
      window.__wingTimer = setInterval(() => {
        const e = window.__kart.entities().find((x) => x.slot === 0);
        if (!e) return;
        if (window.__wing.y0 === null) window.__wing.y0 = e.y;
        if (e.flags & 16) {
          // Wie lange (Rennzeit in Ticks) die Flügel offen sind – unabhängig davon, wie oft die Seite unter Last nachsieht.
          const now = window.__kart.race().time;
          if (window.__wing.from === null) window.__wing.from = now;
          window.__wing.to = now;
          window.__wing.glide = window.__wing.to - window.__wing.from;
        }
        window.__wing.top = Math.max(window.__wing.top, e.y - window.__wing.y0);
      }, 16);
    };
    await sleep(1500);
    await kart(h6.page, 'place(0, 300, 0)');
    await sleep(300);
    await Promise.all([h6, c6].map((s) => s.page.evaluate(recordWing)));
    const wingAt = await kart(h6.page, 'race().time');
    await useItem(11);
    const winged = await kart(h6.page, 'authoritative(0)');
    await h6.page.waitForFunction((t) => window.__kart.race().time > t + 300, wingAt, { timeout: 60000 }).catch(() => {});
    await c6.page.waitForFunction((t) => window.__kart.race().time > t + 300, wingAt, { timeout: 60000 }).catch(() => {});
    const [wingH, wingC] = await Promise.all([h6, c6].map((s) => s.page.evaluate(() => {
      clearInterval(window.__wingTimer);
      return window.__wing;
    })));
    check('Gleiter: Anna springt hoch und gleitet mit Flügeln – auf beiden Bildschirmen', winged.wing > 0 && [wingH, wingC].every((w) => w.glide > 120 && w.top > 4), `Host ${wingH.glide.toFixed(0)} Ticks / ${wingH.top.toFixed(1)} m, Ben ${wingC.glide.toFixed(0)} Ticks / ${wingC.top.toFixed(1)} m`);

    // Get Gold: Anna trinkt die Flasche aus, wird gold und groß, haut Ben um und ist selbst unverwundbar – Ben sieht alles.
    // Jede Seite schreibt selbst mit (Rennzeit in Ticks), auch wie das Kart gezeigt wird (Maßstab, Goldanteil).
    const recordGold = () => {
      window.__gold = { drink: false, gold: null, goldTo: null, scale: 0, look: 0, spin0: 0, spin1: 0, ramDist: -1 };
      window.__goldTimer = setInterval(() => {
        const k = window.__kart;
        const now = k.race().time;
        const list = k.entities();
        const a = list.find((x) => x.slot === 0);
        const b = list.find((x) => x.slot === 1);
        const g = window.__gold;
        if (a) {
          if (a.gold > 420) g.drink = true;
          if (a.gold > 0 && a.gold <= 420) {
            if (g.gold === null) g.gold = now;
            g.goldTo = now;
          }
          g.spin0 = Math.max(g.spin0, a.spin);
        }
        const look = k.look(0);
        if (look) {
          g.scale = Math.max(g.scale, look.scale);
          g.look = Math.max(g.look, look.gold);
        }
        // Ben: beim Host die Rechnung, bei Ben die eigene Vorhersage (der Treffer kommt mit dem Stand des Hosts)
        const bb = k.authoritative(1) || k.predicted() || b;
        if (bb) {
          if (bb.spin > 0 && g.spin1 === 0 && a) g.ramDist = Math.hypot(bb.x - a.x, bb.z - a.z);
          g.spin1 = Math.max(g.spin1, bb.spin);
        }
      }, 16);
    };
    await sleep(1500);
    // Die KI-Gegner bekommen solange keine Items (ein Treffer von ihnen sähe aus wie das Umfahren).
    await h6.page.evaluate(() => {
      window.__noItemsGold = setInterval(() => {
        for (const slot of [2, 3]) window.__kart.giveItem(slot, 0);
      }, 50);
    });
    await kart(h6.page, 'place(2, 60, -2)');
    await kart(h6.page, 'place(3, 80, 2)');
    await kart(h6.page, 'place(0, 440, 0)');
    await kart(h6.page, 'place(1, 470, 0.4)');
    await sleep(500);
    await Promise.all([h6, c6].map((s) => s.page.evaluate(recordGold)));
    const goldAt = await kart(h6.page, 'race().time');
    await useItem(12);
    const drinking = await kart(h6.page, 'authoritative(0)');
    await h6.page.keyboard.down('ArrowUp');
    await h6.page.waitForFunction((t) => window.__kart.race().time > t + 75, goldAt, { timeout: 60000 }).catch(() => {});
    const beforeHit = await kart(h6.page, 'authoritative(0)');
    await kart(h6.page, 'debugHit(0)');
    const afterHit = await kart(h6.page, 'authoritative(0)');
    await h6.page.waitForFunction((t) => window.__kart.race().time > t + 230, goldAt, { timeout: 60000 }).catch(() => {});
    await h6.page.keyboard.up('ArrowUp');
    await h6.page.waitForFunction((t) => window.__kart.race().time > t + 560, goldAt, { timeout: 90000 }).catch(() => {});
    await c6.page.waitForFunction((t) => window.__kart.race().time > t + 560, goldAt, { timeout: 90000 }).catch(() => {});
    const [goldH, goldC] = await Promise.all([h6, c6].map((s) => s.page.evaluate(() => {
      clearInterval(window.__goldTimer);
      return window.__gold;
    })));
    await h6.page.evaluate(() => clearInterval(window.__noItemsGold));
    const goldEnd = await kart(h6.page, 'authoritative(0)');
    const lookEnd = await Promise.all([h6, c6].map((s) => kart(s.page, 'look(0)')));
    const span = (g) => (g.gold === null ? 0 : g.goldTo - g.gold);
    // (Ohne Grafikkarte sieht eine Seite unter Last nur alle paar Zehntelsekunden nach – Anfang und Ende des Golds können
    // ihr dabei entgehen. Dass es genau 420 Ticks sind, prüfen die Unit-Tests.)
    check('Get Gold: Anna trinkt erst (Item weg, noch nicht gold), dann 7 s gold – auf beiden Bildschirmen', drinking.item === 0 && drinking.gold > 420 && [goldH, goldC].every((g) => g.drink && span(g) > 330 && span(g) < 440), `Host ${span(goldH).toFixed(0)} Ticks, Ben ${span(goldC).toFixed(0)} Ticks gold gesehen`);
    check('Get Gold: Annas Kart ist groß und gold zu sehen – auch bei Ben', [goldH, goldC].every((g) => g.scale > 1.3 && g.look > 0.99), `Maßstab ${goldH.scale.toFixed(2)} / ${goldC.scale.toFixed(2)}, gold ${goldH.look.toFixed(2)} / ${goldC.look.toFixed(2)}`);
    // (Bens Vorhersage zieht von der Schleuderzeit die Eingaben ab, die der Host noch nicht kennt – unter Last viele.
    // Der Abstand wird beim ersten Nachsehen nach dem Treffer gemessen; bis dahin sind beide schon ein Stück weiter.)
    check('Get Gold: Anna haut Ben um (Treffer beim Host und in Bens Vorhersage), sie selbst schleudert nicht', goldH.spin1 > 40 && goldC.spin1 > 0 && goldH.ramDist > 0 && goldH.ramDist < 9 && goldH.spin0 === 0 && goldC.spin0 === 0, `Ben ${goldH.spin1} / ${goldC.spin1} Ticks, Abstand beim Nachsehen ${goldH.ramDist.toFixed(1)} m`);
    check('Get Gold: Anna ist unverwundbar (ein Treffer prallt ab)', beforeHit.gold > 0 && beforeHit.gold <= 420 && afterHit.spin === 0 && afterHit.shield === beforeHit.shield, `Gold noch ${beforeHit.gold} Ticks`);
    check('Get Gold: danach ist Anna wieder normal – auf beiden Bildschirmen', goldEnd.gold === 0 && lookEnd.every((l) => l && l.scale < 1.05 && l.gold === 0), JSON.stringify(lookEnd));

    // Bohrer: Anna steckt ihn ein, er wühlt sich unter der Fahrbahn zu Ben (dem Führenden), bricht direkt vor ihm durch und
    // explodiert – Ben schleudert, Anna nicht. Beide Bildschirme zeigen das Einstecken, den Bohrer (Alter, Durchbruch) und
    // die Explosion; nur Ben wird gewarnt. Jede Seite schreibt selbst mit (Rennzeit in Ticks).
    const recordDrill = () => {
      window.__drill = { plant: 0, seen: 0, firstAt: null, maxAge: 0, stage: 0, surfacedAt: null, goneAt: null, targets: [], banner: false, spin0: 0, spin1: 0, boomDist: -1 };
      const el = document.getElementById('race-banner');
      window.__drillTimer = setInterval(() => {
        const k = window.__kart;
        const g = window.__drill;
        const now = k.race().time;
        if (!el.hidden && el.textContent.includes('Bohrer')) g.banner = true;
        const list = k.entities();
        const a = list.find((x) => x.slot === 0);
        if (a) {
          g.plant = Math.max(g.plant, a.plant);
          g.spin0 = Math.max(g.spin0, a.spin);
        }
        // Ben: beim Host die Rechnung, bei Ben die eigene Vorhersage (der Treffer kommt mit dem Stand des Hosts)
        const b = k.authoritative(1) || k.predicted() || list.find((x) => x.slot === 1);
        if (b) g.spin1 = Math.max(g.spin1, b.spin);
        const d = k.things().find((t) => t.kind === 5);
        if (d) {
          g.seen++;
          if (g.firstAt === null) g.firstAt = now - d.age;
          g.maxAge = Math.max(g.maxAge, d.age);
          if (d.stage > 0 && g.surfacedAt === null) g.surfacedAt = now - d.stage;
          g.stage = Math.max(g.stage, d.stage);
          if (!g.targets.includes(d.target)) g.targets.push(d.target);
          g.last = { x: d.x, z: d.z };
        } else if (g.seen > 0 && g.goneAt === null) {
          g.goneAt = now;
          if (b && g.last) g.boomDist = Math.hypot(b.x - g.last.x, b.z - g.last.z);
        }
      }, 16);
    };
    await sleep(1500);
    await h6.page.evaluate(() => {
      window.__noItemsDrill = setInterval(() => {
        for (const slot of [2, 3]) window.__kart.giveItem(slot, 0);
      }, 50);
    });
    await kart(h6.page, 'place(2, 40, -2)');
    await kart(h6.page, 'place(3, 60, 2)');
    await kart(h6.page, 'place(0, 120, 0)');
    await kart(h6.page, 'place(1, 260, 0)');
    await sleep(500);
    await Promise.all([h6, c6].map((s) => s.page.evaluate(recordDrill)));
    const drillAt = await kart(h6.page, 'race().time');
    await useItem(13);
    // (Unter Last kommt der Tastendruck erst ein paar Schritte später an.)
    await h6.page.waitForFunction(() => window.__kart.authoritative(0).plant > 0, null, { timeout: 5000 }).catch(() => {});
    const planting = await kart(h6.page, 'authoritative(0)');
    await h6.page.waitForFunction((t) => window.__kart.race().time > t + 720, drillAt, { timeout: 120000 }).catch(() => {});
    await c6.page.waitForFunction((t) => window.__kart.race().time > t + 720, drillAt, { timeout: 120000 }).catch(() => {});
    const [drillH, drillC] = await Promise.all([h6, c6].map((s) => s.page.evaluate(() => {
      clearInterval(window.__drillTimer);
      return window.__drill;
    })));
    await h6.page.evaluate(() => clearInterval(window.__noItemsDrill));
    const benAfter = await kart(h6.page, 'authoritative(1)');
    const fmt = (g) => `Einstecken ${g.plant}, Bohrer ${g.seen}× gesehen (bis Alter ${g.maxAge}), durch nach ${g.surfacedAt === null ? '–' : ((g.surfacedAt - g.firstAt) / 60).toFixed(2)} s, Explosion nach ${g.goneAt === null ? '–' : ((g.goneAt - g.firstAt) / 60).toFixed(2)} s`;
    check('Bohrer: Anna steckt ihn ein (Item weg, Einstecken läuft) – auf beiden Bildschirmen zu sehen', planting.item === 0 && planting.plant > 0 && [drillH, drillC].every((g) => g.plant > 20), `Host ${drillH.plant}, Ben ${drillC.plant} Ticks`);
    // (Der Durchbruch dauert nur 0,45 s – eine Seite, die unter Last selten nachsieht, kann ihn verpassen; dann zählt, dass
    // der Bohrer danach weg ist. Mindestens eine Seite muss ihn gesehen haben.)
    check('Bohrer: er steckt, dreht sich ein, wühlt sich zu Ben und bricht durch – auf beiden Bildschirmen', [drillH, drillC].every((g) => g.seen > 5 && g.maxAge > 120 && g.goneAt !== null) && (drillH.stage > 0 || drillC.stage > 0), `Host: ${fmt(drillH)}, Stufe ${drillH.stage}; Ben: ${fmt(drillC)}, Stufe ${drillC.stage}`);
    check('Bohrer: höchstens 10 s vom Einstecken bis zur Explosion, gleich auf beiden Bildschirmen', [drillH, drillC].every((g) => g.goneAt - g.firstAt <= 600) && Math.abs(drillH.goneAt - drillC.goneAt) < 40, `Host ${((drillH.goneAt - drillH.firstAt) / 60).toFixed(2)} s, Ben ${((drillC.goneAt - drillC.firstAt) / 60).toFixed(2)} s`);
    check('Bohrer: sucht Ben (den Führenden), nie Anna', [drillH, drillC].every((g) => g.targets.length === 1 && g.targets[0] === 1), `Host ${JSON.stringify(drillH.targets)}, Ben ${JSON.stringify(drillC.targets)}`);
    check('Bohrer: Ben schleudert (beim Host und in seiner Vorhersage), Anna nicht', drillH.spin1 > 40 && drillC.spin1 > 0 && drillH.spin0 === 0 && drillC.spin0 === 0 && benAfter.respawn === 0, `Ben ${drillH.spin1} / ${drillC.spin1} Ticks, Abstand bei der Explosion ${drillH.boomDist.toFixed(1)} m`);
    check('Bohrer: Ben wird gewarnt, Anna nicht', drillC.banner && !drillH.banner);

    for (const s of [h6, c6]) await s.page.setViewportSize({ width: 1180, height: 820 });
    await sleep(800);
    await shot(h6.page, 'race-phase3-host.png');
    await shot(c6.page, 'race-phase3-client.png');
    const scene = await kart(h6.page, 'scene()');
    check('Szene läuft ohne Fehler', scene && scene.calls > 10 && scene.triangles > 5000, scene ? `${scene.calls} Zeichenaufrufe, ${scene.triangles} Dreiecke` : '');
    await toLobby(h6.page);
    await c6.page.waitForSelector('#app[data-view="lobby"]', { timeout: 5000 });
    await h6.ctx.close();
    await c6.ctx.close();
  }

  if (wants('mechanics')) {
    // === Streckenmechanik ====================================================
    section('Streckenmechanik: Verkehr auf zwei Bildschirmen, Auffahrunfall, Geysir, Stampfpresse, Gezeiten, Fliegen, Tauchen, Lawine, Sprungplatte, Böe und Ponton, Bruchstelle und Tor');
    // (&alle=1: auch die Strecken, die die Lobby noch nicht anbietet – ihre Mechanik wird trotzdem geprüft.)
    const h7 = await openScreen('host7', '&laps=2&alle=1');
    const code7 = await createLobby(h7, 'Anna');
    const c7 = await openScreen('client7', '&laps=2&alle=1');
    await joinLobby(c7, 'Ben', code7);
    // Die KI-Gegner (Plätze 2 und 3) bekommen in diesem Abschnitt keine Gegenstände: Sonst trifft ein Störsender oder ein
    // Rollreifen ein Kart, das für eine Prüfung still an einer Stelle steht – und die Prüfung misst den Treffer statt der Strecke.
    await h7.page.evaluate(() => {
      window.__noItems = setInterval(() => {
        const k = window.__kart;
        if (k && k.race && k.race()) for (const slot of [2, 3]) k.giveItem(slot, 0);
      }, 50);
    });
    await c7.page.waitForSelector('#app[data-view="lobby"]', { timeout: 20000 });
    await pickTrack(h7.page, 3);
    const twist = await h7.page.textContent('#td-twist');
    check('Streckenwahl nennt die Eigenheit der Nachtschicht', /Stadtverkehr/.test(twist || ''), twist || '');
    await c7.page.waitForFunction(() => window.__kart.lobby().track === 3, null, { timeout: 5000 });
    await clickReady(c7.page);
    await h7.page.waitForFunction(() => !document.getElementById('btn-start').disabled, null, { timeout: 8000 });
    for (const s of [h7, c7]) await s.page.setViewportSize({ width: 240, height: 150 });
    await clickStart(h7.page);
    await c7.page.waitForSelector('#app[data-view="game"]', { timeout: 25000 });
    await c7.page.waitForFunction(() => window.__kart.race() && window.__kart.race().phase === 1, null, { timeout: 25000 });
    await h7.page.waitForFunction(() => window.__kart.race().phase === 1, null, { timeout: 5000 });
    // Derselbe Verkehr auf beiden Bildschirmen: gleiche Rennzeit, gleiche Orte.
    // "at" rechnet die Abfragezeit heraus: wo stünde das Fahrzeug zur Rennzeit 0?
    const sample = (s) => s.page.evaluate(() => window.__kart.traffic().map((v) => ({ ...v, at0: v.at - (v.speed * v.time) / 60, wall: performance.timeOrigin + performance.now() })));
    // Ohne Grafikkarte baut der Mitspieler seine Welt erst auf, während das Rennen schon läuft: sein Bildschirm steht
    // bis kurz nach „Los“ und holt die Uhr dann erst ein. Gemessen wird der eingeschwungene Zustand – deshalb erst
    // warten, dann dreimal messen und die beste Messung nehmen (ein einzelner Hänger darf eine Messung treffen).
    await sleep(2500);
    let tH = [];
    let tC = [];
    let skew = Infinity;
    for (let n = 0; n < 3; n++) {
      const [a, b] = await Promise.all([sample(h7), sample(c7)]);
      // Rennzeit beider Bildschirme auf denselben Augenblick umgerechnet (der Mitspieler eilt um die Laufzeit seiner Eingaben voraus)
      const d = a.length > 0 && b.length > 0 ? Math.abs(a[0].time + ((b[0].wall - a[0].wall) / 1000) * 60 - b[0].time) : Infinity;
      if (d < skew || n === 0) {
        skew = d;
        tH = a;
        tC = b;
      }
      if (skew < 12) break;
      await sleep(700);
    }
    check('Beide Bildschirme haben denselben Verkehr', tH.length > 30 && tH.length === tC.length, `${tH.length} / ${tC.length} Fahrzeuge`);
    check('Rennzeit des Mitspielers läuft mit der des Hosts (Abweichung < 0,2 s)', skew < 12, `${(skew / 60).toFixed(3)} s`);
    const lapLen = (await kart(h7.page, 'track()')).length;
    const drift = Math.max(...tH.map((v, i) => { const d = Math.abs(v.at0 - tC[i].at0) % lapLen; return Math.min(d, lapLen - d); }));
    check('Jedes Fahrzeug hat auf beiden Bildschirmen denselben Fahrplan', drift < 0.01, `größte Abweichung ${drift.toFixed(4)} m`);

    // Auffahrunfall: Ben (Mitspieler, Tastatur) wird hinter einen Bus gesetzt und gibt Gas.
    const sc0 = await kart(h7.page, 'scene()');
    let crash = [0, 0];
    let peak = 0;
    for (let attempt = 0; attempt < 3 && (crash[0] === 0 || crash[1] === 0); attempt++) {
      const buses = (await kart(h7.page, 'traffic()')).filter((v) => v.kind === 2);
      // Ben gibt nur Gas und lenkt nicht: Der Bus muss auf einem Stück fahren, das die nächsten 60 m gerade bleibt –
      // sonst fährt Ben in der Kurve an ihm vorbei in die Bande. Also die Busse nach der Krümmung vor ihnen ordnen.
      const bend = async (v) => {
        const [p0, p1, p2] = await Promise.all([kart(h7.page, `spot(${v.at - 20}, 0)`), kart(h7.page, `spot(${v.at + 10}, 0)`), kart(h7.page, `spot(${v.at + 45}, 0)`)]);
        const a1 = Math.atan2(p1[0] - p0[0], p1[2] - p0[2]);
        const a2 = Math.atan2(p2[0] - p1[0], p2[2] - p1[2]);
        return Math.abs(Math.atan2(Math.sin(a2 - a1), Math.cos(a2 - a1)));
      };
      const bends = await Promise.all(buses.map(bend));
      const order = buses.map((v, i) => i).sort((x, y) => bends[x] - bends[y]);
      const bus = buses[order[attempt % order.length]];
      await kart(h7.page, `place(1, ${bus.at - bus.half - 18}, ${bus.lat})`);
      await sleep(250);
      await c7.page.keyboard.down('ArrowUp');
      const until = Date.now() + 5000;
      while (Date.now() < until && (crash[0] === 0 || crash[1] === 0)) {
        const [eh, ec] = await Promise.all([kart(h7.page, 'entities()'), kart(c7.page, 'entities()')]);
        crash[0] = Math.max(crash[0], eh.find((e) => e.slot === 1).spin);
        crash[1] = Math.max(crash[1], ec.find((e) => e.slot === 1).spin);
        await sleep(40);
      }
      await c7.page.keyboard.up('ArrowUp');
      peak = Math.max(peak, (await kart(c7.page, 'clientStats()')).peak);
    }
    check('Auffahrunfall: Ben schleudert beim Host und auf seinem eigenen Bildschirm', crash[0] > 0 && crash[1] > 0, `${crash[0]} / ${crash[1]} Ticks`);
    check('Verkehr wird gezeichnet', sc0 && sc0.triangles > 5000, sc0 ? `${sc0.calls} Zeichenaufrufe, ${sc0.triangles} Dreiecke` : '');
    await toLobby(h7.page);
    await c7.page.waitForSelector('#app[data-view="lobby"]', { timeout: 5000 });

    // Glutkessel: Anna steht auf einem Geysir, bis er ausbricht.
    await pickTrack(h7.page, 2);
    await c7.page.waitForFunction(() => window.__kart.lobby().track === 2, null, { timeout: 5000 });
    await clickReady(c7.page);
    await h7.page.waitForFunction(() => !document.getElementById('btn-start').disabled, null, { timeout: 8000 });
    await clickStart(h7.page);
    await c7.page.waitForFunction(() => window.__kart.race() && window.__kart.race().phase === 1 && window.__kart.track().index === 2, null, { timeout: 30000 });
    const vent = (await kart(h7.page, 'pulses()')).find((p) => p.kind === 0);
    await kart(h7.page, `place(0, ${vent.at}, ${vent.lat})`);
    let blown = [0, 0];
    let air = false;
    const untilV = Date.now() + (vent.period + 2) * 1000;
    while (Date.now() < untilV && (blown[0] === 0 || blown[1] === 0)) {
      const [eh, ec] = await Promise.all([kart(h7.page, 'entities()'), kart(c7.page, 'entities()')]);
      const a = eh.find((e) => e.slot === 0);
      blown[0] = Math.max(blown[0], a.spin);
      blown[1] = Math.max(blown[1], ec.find((e) => e.slot === 0).spin);
      if (a.flags & 8) air = true;
      await sleep(40);
    }
    check('Geysir: Anna wird hochgeworfen und schleudert – auf beiden Bildschirmen', blown[0] > 0 && blown[1] > 0 && air, `${blown[0]} / ${blown[1]} Ticks, in der Luft: ${air}`);
    await toLobby(h7.page);
    await c7.page.waitForSelector('#app[data-view="lobby"]', { timeout: 5000 });

    // Werkshof: Ben (Mitspieler) steht unter einer Stampfpresse, bis sie zuschlägt.
    await pickTrack(h7.page, 0);
    const twist0 = await h7.page.textContent('#td-twist');
    check('Streckenwahl nennt die Eigenheit des Werkshofs', /Förderbänder/.test(twist0 || '') && /Stampfpressen/.test(twist0 || ''), twist0 || '');
    await c7.page.waitForFunction(() => window.__kart.lobby().track === 0, null, { timeout: 5000 });
    await clickReady(c7.page);
    await h7.page.waitForFunction(() => !document.getElementById('btn-start').disabled, null, { timeout: 8000 });
    await clickStart(h7.page);
    await c7.page.waitForFunction(() => window.__kart.race() && window.__kart.race().phase === 1 && window.__kart.track().index === 0, null, { timeout: 30000 });
    const pressRow = (await kart(h7.page, 'pulses()')).filter((p) => p.kind === 2);
    check('Werkshof hat zwei Reihen Stampfpressen', pressRow.length === 6, `${pressRow.length} Pressen`);
    const stamp = pressRow[0];
    await kart(h7.page, `place(1, ${stamp.at}, ${stamp.lat})`);
    let flat = [0, 0];
    let spun = 0;
    const untilP = Date.now() + (stamp.period + 2) * 1000;
    while (Date.now() < untilP && (flat[0] === 0 || flat[1] === 0)) {
      const [eh, ec] = await Promise.all([kart(h7.page, 'entities()'), kart(c7.page, 'entities()')]);
      const b = eh.find((e) => e.slot === 1);
      flat[0] = Math.max(flat[0], b.flat || 0);
      flat[1] = Math.max(flat[1], ec.find((e) => e.slot === 1).flat || 0);
      spun = Math.max(spun, b.spin);
      await sleep(40);
    }
    check('Stampfpresse: Ben ist geplättet – beim Host und auf seinem eigenen Bildschirm, ohne Dreher', flat[0] > 0 && flat[1] > 0 && spun === 0, `${flat[0]} / ${flat[1]} Ticks platt, Dreher ${spun}`);
    // Platt fährt er nur gut halb so schnell.
    await c7.page.keyboard.down('ArrowUp');
    await sleep(900);
    const slow = (await kart(h7.page, 'entities()')).find((e) => e.slot === 1);
    await c7.page.keyboard.up('ArrowUp');
    check('Geplättet ist Ben langsam', slow.flat > 0 ? Math.hypot(slow.vx, slow.vz) < 19 : true, `${Math.hypot(slow.vx, slow.vz).toFixed(1)} m/s, noch ${slow.flat} Ticks platt`);
    const sc1 = await kart(h7.page, 'scene()');
    check('Pressen und Bänder werden gezeichnet', sc1 && sc1.triangles > 5000, sc1 ? `${sc1.calls} Zeichenaufrufe, ${sc1.triangles} Dreiecke` : '');
    await toLobby(h7.page);
    await c7.page.waitForSelector('#app[data-view="lobby"]', { timeout: 5000 });

    // Möwenklippe: dieselbe Gezeit auf beiden Bildschirmen; bei Flut bremst das Wasser in der Senke der Uferstraße.
    await pickTrack(h7.page, 1);
    const twist1 = await h7.page.textContent('#td-twist');
    check('Streckenwahl nennt die Eigenheit der Möwenklippe', /Ebbe und Flut/.test(twist1 || ''), twist1 || '');
    await c7.page.waitForFunction(() => window.__kart.lobby().track === 1, null, { timeout: 5000 });
    await clickReady(c7.page);
    await h7.page.waitForFunction(() => !document.getElementById('btn-start').disabled, null, { timeout: 8000 });
    await clickStart(h7.page);
    await c7.page.waitForFunction(() => window.__kart.race() && window.__kart.race().phase === 1 && window.__kart.track().index === 1, null, { timeout: 30000 });
    // Ebbe: Anna fährt durch die Senke, so schnell sie kann (aus dem Stand, 2 s Gas).
    // Gemessen wird das Tempo nach 20 m Weg, nicht nach einer festen Zeit – ein Hänger der Testmaschine verfälscht das nicht.
    // Gelesen wird der Stand des Hosts selbst (nicht das gezeichnete Kart, das einen Augenblick nachhinkt). Gültig ist eine
    // Messung nur, wenn die Probe gleich hinter der 20-m-Marke kam: Hing die Seite länger, ist das Kart längst weiter (und
    // womöglich an der Bande) – dann wird die Fahrt wiederholt.
    const dipNote = [];
    const dip = async (prepare) => {
      let speed = 0;
      let dist = 0;
      for (let n = 0; n < 4; n++) {
        await prepare();
        await kart(h7.page, 'place(0, 1290, 0)');
        await sleep(200);
        const from = await kart(h7.page, 'authoritative(0)');
        await h7.page.keyboard.down('ArrowUp');
        for (const until = Date.now() + 8000; Date.now() < until; ) {
          const e = await kart(h7.page, 'authoritative(0)');
          speed = Math.hypot(e.vx, e.vz);
          dist = Math.hypot(e.x - from.x, e.z - from.z);
          if (dist >= 20) break;
          await sleep(30);
        }
        await h7.page.keyboard.up('ArrowUp');
        if (dist >= 20 && dist < 27) break;
      }
      dipNote.push(`${speed.toFixed(1)} m/s nach ${dist.toFixed(1)} m`);
      return speed;
    };
    const [tideH0, tideC0] = await Promise.all([kart(h7.page, 'tide()'), kart(c7.page, 'tide()')]);
    check('Das Rennen beginnt bei Ebbe', tideH0 && tideH0.phase === 0, tideH0 ? `Stand ${tideH0.phase}, Wasser ${tideH0.level.toFixed(2)} m` : 'keine Gezeit');
    // Die Fahrt bei Ebbe zuerst: Sie muss stattfinden, solange die Senke noch trocken ist (das Wasser steigt von Beginn an).
    // Ohne Grafikkarte und unter Last vergehen bis hierher manchmal viele Sekunden Rennzeit – deshalb die Rennzeit
    // ausdrücklich an den Anfang stellen, statt sich auf die Wanduhr zu verlassen.
    const dry = await dip(async () => {
      await kart(h7.page, 'clock(0.5)');
      await sleep(300);
    });
    // Wie beim Verkehr: Der Mitspieler baut seine Welt ohne Grafikkarte erst auf, während das Rennen schon läuft, und holt
    // die Uhr dann ein. Gemessen wird der eingeschwungene Zustand – bis zu viermal, die beste Messung zählt (die erste
    // stammt vom Rennbeginn, die weiteren folgen nach der Fahrt durch die Senke).
    let skewT = tideH0 && tideC0 ? Math.abs(tideH0.time + ((tideC0.wall - tideH0.wall) / 1000) * 60 - tideC0.time) : 999;
    for (let n = 0; n < 3 && skewT >= 12 && tideH0 && tideC0; n++) {
      if (n > 0) await sleep(700);
      const [a, b] = await Promise.all([kart(h7.page, 'tide()'), kart(c7.page, 'tide()')]);
      skewT = Math.min(skewT, Math.abs(a.time + ((b.wall - a.wall) / 1000) * 60 - b.time));
    }
    check('Gezeit des Mitspielers läuft mit der des Hosts (Abweichung < 0,2 s)', skewT < 12, `${(skewT / 60).toFixed(3)} s`);
    await h7.page.waitForFunction(() => window.__kart.tide().phase === 1, null, { timeout: 40000 });
    const [tideH1, tideC1] = await Promise.all([kart(h7.page, 'tide()'), kart(c7.page, 'tide()')]);
    check('Flut steht auf beiden Bildschirmen', tideH1.phase === 1 && tideC1.phase === 1 && Math.abs(tideH1.level - tideC1.level) < 0.08, `Wasser ${tideH1.level.toFixed(2)} m / ${tideC1.level.toFixed(2)} m`);
    const wet = await dip(() => h7.page.waitForFunction(() => window.__kart.tide().phase === 1, null, { timeout: 60000 }));
    check('Bei Flut bremst das Wasser in der Senke', dry > 14 && wet < dry * 0.75, `Ebbe ${dipNote[0]}, Flut ${dipNote[1]}`);
    await toLobby(h7.page);
    await c7.page.waitForSelector('#app[data-view="lobby"]', { timeout: 5000 });

    // Wolkenwerft: Ben (Mitspieler) fährt über die Absprungkante und gleitet – auf beiden Bildschirmen.
    await pickTrack(h7.page, 4);
    const twist4 = await h7.page.textContent('#td-twist');
    check('Streckenwahl nennt die Eigenheit der Wolkenwerft', /Fliegen/.test(twist4 || ''), twist4 || '');
    await c7.page.waitForFunction(() => window.__kart.lobby().track === 4, null, { timeout: 5000 });
    await clickReady(c7.page);
    await h7.page.waitForFunction(() => !document.getElementById('btn-start').disabled, null, { timeout: 8000 });
    await clickStart(h7.page);
    await c7.page.waitForFunction(() => window.__kart.race() && window.__kart.race().phase === 1 && window.__kart.track().index === 4, null, { timeout: 30000 });
    const flight = await kart(h7.page, 'flight()');
    // (flight() nennt nur die Flugstrecken der Hauptstrecke; die dritte liegt auf der Abzweigung.)
    check('Wolkenwerft hat Flugstrecken, Aufwinde und Schubringe', flight && flight.glides.length >= 2 && flight.thermals >= 3 && flight.rings >= 3, JSON.stringify(flight));
    // 45 m Anlauf bis zur ersten Kante der Hauptstrecke
    await kart(h7.page, `place(1, ${flight.glides[0].from - 45}, 0)`);
    await sleep(250);
    await c7.page.keyboard.down('ArrowUp');
    let glideTicks = [0, 0];
    let minVy = 0;
    let sunk = 0;
    let y0 = null;
    let landed = false;
    let fell = false;
    const untilF = Date.now() + 14000;
    while (Date.now() < untilF && !landed && !fell) {
      const [eh, ec] = await Promise.all([kart(h7.page, 'entities()'), kart(c7.page, 'entities()')]);
      const bh = eh.find((e) => e.slot === 1);
      const bc = ec.find((e) => e.slot === 1);
      if (bh.flags & 16) {
        glideTicks[0]++;
        if (y0 === null) y0 = bh.y;
        // Sinkrate nur am Anfang des Flugs messen: Ben lenkt nicht, treibt später aus dem Korridor und sackt dort
        // absichtlich durch (neben dem Korridor trägt die Luft nicht).
        if (glideTicks[0] <= 20) {
          sunk = y0 - bh.y;
          minVy = Math.min(minVy, bh.vy);
        }
      } else if (glideTicks[0] > 5 && (bh.flags & 8) === 0 && bh.respawn === 0) landed = true;
      if (bc.flags & 16) glideTicks[1]++;
      if (bh.respawn > 0) fell = true;
      await sleep(50);
    }
    await c7.page.keyboard.up('ArrowUp');
    check('Ben gleitet über die Lücke – beim Host und auf seinem eigenen Bildschirm', glideTicks[0] > 10 && glideTicks[1] > 10, `${glideTicks[0]} / ${glideTicks[1]} Abfragen im Gleitflug`);
    check('Im Gleitflug sinkt das Kart langsam statt zu fallen', minVy > -6, `größte Sinkrate ${(-minVy).toFixed(1)} m/s, ${sunk.toFixed(1)} m gesunken (erste 20 Abfragen im Korridor)`);
    check('Der Flug endet auf der Landebahn oder mit einem Absturz samt Rücksetzen (ohne zu lenken)', landed || fell, landed ? 'gelandet' : fell ? 'abgestürzt und zurückgesetzt' : 'weder noch');
    const sc4 = await kart(h7.page, 'scene()');
    check('Wolkenwerft wird gezeichnet', sc4 && sc4.triangles > 20000, sc4 ? `${sc4.calls} Zeichenaufrufe, ${sc4.triangles} Dreiecke` : '');
    await toLobby(h7.page);
    await c7.page.waitForSelector('#app[data-view="lobby"]', { timeout: 5000 });

    // Tiefseeriff: Ben (Mitspieler) springt vom Steg ins Wasser und taucht – auf beiden Bildschirmen.
    await pickTrack(h7.page, 5);
    const twist5 = await h7.page.textContent('#td-twist');
    check('Streckenwahl nennt die Eigenheit des Tiefseeriffs', /Tauchen/.test(twist5 || ''), twist5 || '');
    await c7.page.waitForFunction(() => window.__kart.lobby().track === 5, null, { timeout: 5000 });
    await clickReady(c7.page);
    await h7.page.waitForFunction(() => !document.getElementById('btn-start').disabled, null, { timeout: 8000 });
    await clickStart(h7.page);
    await c7.page.waitForFunction(() => window.__kart.race() && window.__kart.race().phase === 1 && window.__kart.track().index === 5, null, { timeout: 30000 });
    const reef = await kart(h7.page, 'dive()');
    check('Tiefseeriff hat Tauchstrecke, Strömungen und Blasenschlote', reef && reef.from > 50 && reef.currents >= 4 && reef.vents >= 3, JSON.stringify(reef));
    // 70 m Anlauf auf dem Steg bis ins Wasser
    await kart(h7.page, `place(1, ${reef.from - 70}, 0)`);
    await sleep(250);
    await c7.page.keyboard.down('ArrowUp');
    let diveTicks = [0, 0];
    let deepest = 0;
    let fastSink = 0;
    const untilD = Date.now() + 12000;
    while (Date.now() < untilD && (diveTicks[0] < 25 || diveTicks[1] < 25)) {
      const [eh, ec] = await Promise.all([kart(h7.page, 'entities()'), kart(c7.page, 'entities()')]);
      const bh = eh.find((e) => e.slot === 1);
      const bc = ec.find((e) => e.slot === 1);
      if (bh.flags & 32) {
        diveTicks[0]++;
        deepest = Math.min(deepest, bh.y - reef.sea);
        // Sinkrate im Schweben unter Wasser (in der Luft davor fällt das Kart normal)
        if (bh.flags & 8) fastSink = Math.min(fastSink, bh.vy);
      }
      if (bc.flags & 32) diveTicks[1]++;
      await sleep(50);
    }
    await c7.page.keyboard.up('ArrowUp');
    check('Ben taucht – beim Host und auf seinem eigenen Bildschirm', diveTicks[0] >= 25 && diveTicks[1] >= 25, `${diveTicks[0]} / ${diveTicks[1]} Abfragen unter Wasser, bis ${(-deepest).toFixed(1)} m tief`);
    // Sinken unter Wasser, eindeutig gemessen: Ben wird fünf Meter über dem Meeresgrund losgelassen (dort gut sechs
    // Meter tief). Im freien Fall wäre er nach 35 Ticks unten und dabei 17 m/s schnell; unter Wasser dauert es
    // 67 Ticks bei höchstens 6,5 m/s. (Der Sprung vom Steg taugt dafür nicht: er endet fast genau an der Wasserlinie.)
    await kart(h7.page, `place(1, ${reef.from + 110}, 0, -1, 5)`);
    let sinkFrom = -1;
    let sinkTo = -1;
    let sinkSamples = 0;
    fastSink = 0;
    const untilS = Date.now() + 6000;
    while (Date.now() < untilS) {
      const [eh, rh] = await Promise.all([kart(h7.page, 'entities()'), kart(h7.page, 'race()')]);
      const bh = eh.find((e) => e.slot === 1);
      if ((bh.flags & 40) === 40) {
        if (sinkFrom < 0) sinkFrom = rh.time;
        sinkTo = rh.time;
        sinkSamples++;
        fastSink = Math.min(fastSink, bh.vy);
        deepest = Math.min(deepest, bh.y - reef.sea);
      } else if (sinkFrom >= 0) break;
      await sleep(30);
    }
    check(
      'Unter Wasser sinkt das Kart langsam',
      sinkSamples >= 3 && sinkTo - sinkFrom > 45 && fastSink > -7 && fastSink < -3,
      `mindestens ${Math.round(sinkTo - sinkFrom)} Ticks für fünf Meter (freier Fall: 35), größte Sinkrate ${(-fastSink).toFixed(1)} m/s, ${sinkSamples} Abfragen`,
    );
    const sc5 = await kart(h7.page, 'scene()');
    check('Tiefseeriff wird gezeichnet', sc5 && sc5.triangles > 20000, sc5 ? `${sc5.calls} Zeichenaufrufe, ${sc5.triangles} Dreiecke` : '');
    await toLobby(h7.page);
    await c7.page.waitForSelector('#app[data-view="lobby"]', { timeout: 5000 });

    // Eiszapfen-Pass: Anna steht in einem Lawinenstrich, bis die Lawine kommt – sie wird auf beiden Bildschirmen talwärts geschoben.
    const cards = await h7.page.locator('.track-card').count();
    check(`Mit dem Test-Schalter stehen alle ${TRACK_ORDER.length} Strecken zur Wahl`, cards === TRACK_ORDER.length, `${cards} Karten`);
    await pickTrack(h7.page, 6);
    await c7.page.waitForFunction(() => window.__kart.lobby().track === 6, null, { timeout: 5000 });
    await clickReady(c7.page);
    await h7.page.waitForFunction(() => !document.getElementById('btn-start').disabled, null, { timeout: 8000 });
    await clickStart(h7.page);
    await c7.page.waitForFunction(() => window.__kart.race() && window.__kart.race().phase === 1 && window.__kart.track().index === 6, null, { timeout: 30000 });
    const chute = (await kart(h7.page, 'pulses()')).find((p) => p.kind === 4);
    check('Eiszapfen-Pass hat Lawinen und Eiszapfen', !!chute && (await kart(h7.page, 'pulses()')).some((p) => p.kind === 5), chute ? `Lawine bei ${chute.at.toFixed(0)} m, alle ${chute.period} s` : 'keine');
    await kart(h7.page, `place(0, ${chute.at}, 0)`);
    await sleep(300);
    const start6 = (await kart(h7.page, 'entities()')).find((e) => e.slot === 0);
    let pushed = [0, 0];
    const untilA = Date.now() + (chute.period + 3) * 1000;
    while (Date.now() < untilA && (pushed[0] < 2 || pushed[1] < 2)) {
      const [eh, ec] = await Promise.all([kart(h7.page, 'entities()'), kart(c7.page, 'entities()')]);
      const a = eh.find((e) => e.slot === 0);
      const b = ec.find((e) => e.slot === 0);
      pushed[0] = Math.max(pushed[0], Math.hypot(a.x - start6.x, a.z - start6.z));
      pushed[1] = Math.max(pushed[1], Math.hypot(b.x - start6.x, b.z - start6.z));
      await sleep(60);
    }
    check('Lawine: Anna wird weggeschoben – beim Host und auf Bens Bildschirm', pushed[0] >= 2 && pushed[1] >= 2, `${pushed[0].toFixed(1)} m / ${pushed[1].toFixed(1)} m`);
    await toLobby(h7.page);
    await c7.page.waitForSelector('#app[data-view="lobby"]', { timeout: 5000 });

    // Mondbasis: Ben (Mitspieler) fährt über die Sprungplatte des Massenbeschleunigers – weiter, hoher Sprung auf beiden Bildschirmen.
    await pickTrack(h7.page, 7);
    await c7.page.waitForFunction(() => window.__kart.lobby().track === 7, null, { timeout: 5000 });
    await clickReady(c7.page);
    await h7.page.waitForFunction(() => !document.getElementById('btn-start').disabled, null, { timeout: 8000 });
    await clickStart(h7.page);
    await c7.page.waitForFunction(() => window.__kart.race() && window.__kart.race().phase === 1 && window.__kart.track().index === 7, null, { timeout: 30000 });
    const moon = await kart(h7.page, 'launchers()');
    const padM = moon.pads.find((p) => p.branch === -1);
    check('Mondbasis hat geringe Schwerkraft und Sprungplatten', moon.gravity < 0.5 && moon.pads.length === 2 && !!padM, JSON.stringify(moon));
    await kart(h7.page, `place(1, ${padM.at - 60}, 0)`);
    await sleep(250);
    await c7.page.keyboard.down('ArrowUp');
    let airM = [0, 0];
    let topM = 0;
    let baseY = null;
    let landedM = false;
    let fellM = false;
    let launched = false;
    let groundM = null;
    const untilM = Date.now() + 14000;
    while (Date.now() < untilM && !landedM && !fellM) {
      const [eh, ec] = await Promise.all([kart(h7.page, 'entities()'), kart(c7.page, 'entities()')]);
      const bh = eh.find((e) => e.slot === 1);
      const bc = ec.find((e) => e.slot === 1);
      if (bh.flags & 8) {
        if (bh.vy > 6) launched = true;
        if (launched) {
          airM[0]++;
          // Absprunghöhe = die letzte Höhe am Boden (nicht die erste Abfrage in der Luft: Hängt die Testmaschine,
          // kommt die erst kurz vor dem Scheitel – dann erschiene der Sprung zu flach).
          if (baseY === null) baseY = groundM === null ? bh.y : groundM;
          topM = Math.max(topM, bh.y - baseY);
        }
      } else {
        if (!launched) groundM = bh.y;
        else if (airM[0] > 8 && bh.respawn === 0) landedM = true;
      }
      if (launched && bc.flags & 8) airM[1]++;
      if (bh.respawn > 0) fellM = true;
      await sleep(50);
    }
    await c7.page.keyboard.up('ArrowUp');
    check('Sprungplatte: Ben fliegt weit und hoch – beim Host und auf seinem eigenen Bildschirm', airM[0] > 12 && airM[1] > 12 && topM > 2.5, `${airM[0]} / ${airM[1]} Abfragen in der Luft, ${topM.toFixed(1)} m über der Absprunghöhe`);
    check('Ben landet jenseits der Schlucht', landedM && !fellM, landedM ? 'gelandet' : fellM ? 'abgestürzt' : 'weder noch');
    await toLobby(h7.page);
    await c7.page.waitForSelector('#app[data-view="lobby"]', { timeout: 5000 });

    // Sturmhafen: Eine Böe schiebt Ben (Mitspieler) quer über die Bahn, Anna steht im Windschatten ruhig; ein Ponton hebt und senkt Ben.
    await pickTrack(h7.page, 8);
    await c7.page.waitForFunction(() => window.__kart.lobby().track === 8, null, { timeout: 5000 });
    await clickReady(c7.page);
    await h7.page.waitForFunction(() => !document.getElementById('btn-start').disabled, null, { timeout: 8000 });
    await clickStart(h7.page);
    await c7.page.waitForFunction(() => window.__kart.race() && window.__kart.race().phase === 1 && window.__kart.track().index === 8, null, { timeout: 30000 });
    const harborH = await kart(h7.page, 'harbor()');
    const alleyIdx = harborH.winds.findIndex((w) => w.branch === -1 && w.lee.length > 0);
    const alleyH = harborH.winds[alleyIdx];
    check(
      'Sturmhafen hat Böen mit Windschatten und Pontons auf beiden Wegen',
      !!alleyH && harborH.winds.length >= 4 && harborH.pontoons.some((p) => p.branch === -1) && harborH.pontoons.some((p) => p.branch >= 0),
      `${harborH.winds.length} Böen, ${harborH.pontoons.length} Pontons`,
    );
    // Ben mitten in die Lücke zwischen zwei Containerstapeln, Anna hinter den ersten Stapel.
    const openAtH = (alleyH.lee[0].to + alleyH.lee[1].from) / 2;
    const leeAtH = (alleyH.lee[0].from + alleyH.lee[0].to) / 2;
    const leeLatH = (alleyH.lee[0].lat0 + alleyH.lee[0].lat1) / 2;
    const latFrame = async (m) => {
      const [p0, p1] = await Promise.all([kart(h7.page, `spot(${m}, 0)`), kart(h7.page, `spot(${m}, 1)`)]);
      return (e) => (e.x - p0[0]) * (p1[0] - p0[0]) + (e.z - p0[2]) * (p1[2] - p0[2]);
    };
    const latOpenH = await latFrame(openAtH);
    const latLeeH = await latFrame(leeAtH);
    // Flaute abwarten, dann beide hinstellen und die nächste Böe ganz mitnehmen.
    const untilCalmH = Date.now() + 12000;
    while (Date.now() < untilCalmH) {
      const w = (await kart(h7.page, 'harbor()')).winds[alleyIdx];
      if (w.strength === 0 && w.warning === 0) break;
      await sleep(60);
    }
    await kart(h7.page, `place(1, ${openAtH}, 0)`);
    await kart(h7.page, `place(0, ${leeAtH}, ${leeLatH})`);
    await sleep(400);
    let gusted = [0, 0];
    let leeShift = 0;
    let gustSeen = 0;
    const untilGustH = Date.now() + (alleyH.period + 3) * 1000;
    while (Date.now() < untilGustH) {
      const [eh, ec, now] = await Promise.all([kart(h7.page, 'entities()'), kart(c7.page, 'entities()'), kart(h7.page, 'harbor()')]);
      const k = now.winds[alleyIdx].strength;
      gustSeen = Math.max(gustSeen, k);
      // (Hängt der Bildschirm des Mitspielers noch beim Aufbau der Welt, kennt er die Karts noch nicht – diese Abfrage auslassen.)
      const benH = eh.find((e) => e.slot === 1);
      const benC = ec.find((e) => e.slot === 1);
      const annaH = eh.find((e) => e.slot === 0);
      if (!benH || !benC || !annaH) {
        await sleep(50);
        continue;
      }
      gusted[0] = Math.max(gusted[0], Math.sign(alleyH.push) * latOpenH(benH));
      gusted[1] = Math.max(gusted[1], Math.sign(alleyH.push) * latOpenH(benC));
      leeShift = Math.max(leeShift, Math.abs(latLeeH(annaH) - leeLatH));
      if (gustSeen > 0.9 && k === 0) break;
      await sleep(50);
    }
    check('Böe: Ben wird quer über die Bahn geschoben – beim Host und auf seinem eigenen Bildschirm', gustSeen > 0.9 && gusted[0] > 2 && gusted[1] > 2, `${gusted[0].toFixed(1)} / ${gusted[1].toFixed(1)} m, Stärke ${gustSeen.toFixed(2)}`);
    check('Windschatten: Anna steht hinter den Containern ruhig', gustSeen > 0.9 && leeShift < 0.4, `${leeShift.toFixed(2)} m`);
    // Ponton der Hafeneinfahrt: eine ganze Periode lang mitschwanken.
    const ponH = harborH.pontoons.find((p) => p.branch === -1);
    await kart(h7.page, `place(1, ${ponH.at + ponH.length / 2}, 0)`);
    await sleep(500);
    const ponSwing = [[Infinity, -Infinity], [Infinity, -Infinity]];
    let ponSank = false;
    const untilPon = Date.now() + (ponH.period + 0.8) * 1000;
    while (Date.now() < untilPon) {
      const [eh, ec] = await Promise.all([kart(h7.page, 'entities()'), kart(c7.page, 'entities()')]);
      [eh, ec].forEach((list, n) => {
        const b = list.find((e) => e.slot === 1);
        ponSwing[n][0] = Math.min(ponSwing[n][0], b.y);
        ponSwing[n][1] = Math.max(ponSwing[n][1], b.y);
        if (b.respawn > 0) ponSank = true;
      });
      await sleep(50);
    }
    const ponHubH = ponSwing[0][1] - ponSwing[0][0];
    const ponHubC = ponSwing[1][1] - ponSwing[1][0];
    check('Ponton: Ben hebt und senkt sich mit dem Seegang – beim Host und auf seinem eigenen Bildschirm', !ponSank && ponHubH > ponH.amp * 1.5 && ponHubC > ponH.amp * 1.5 && ponHubH < ponH.amp * 2.6, `Hub ${ponHubH.toFixed(2)} / ${ponHubC.toFixed(2)} m bei Ausschlag ±${ponH.amp} m`);
    await toLobby(h7.page);
    await c7.page.waitForSelector('#app[data-view="lobby"]', { timeout: 5000 });

    // Vulkaninsel: Die Strecke verändert sich nach Plan – auf beiden Bildschirmen gleich. Ben (Mitspieler) steht auf
    // einer Platte, als sie wegbricht.
    await pickTrack(h7.page, 9);
    await c7.page.waitForFunction(() => window.__kart.lobby().track === 9, null, { timeout: 5000 });
    await clickReady(c7.page);
    await h7.page.waitForFunction(() => !document.getElementById('btn-start').disabled, null, { timeout: 8000 });
    await clickStart(h7.page);
    await c7.page.waitForFunction(() => window.__kart.race() && window.__kart.race().phase === 1 && window.__kart.track().index === 9, null, { timeout: 30000 });
    // Stand beider Bildschirme zur selben Rennzeit: die Uhr des Mitspielers folgt dem Host nach einem Zeitsprung erst nach einem Moment.
    const changesAt = async (sec) => {
      await kart(h7.page, `clock(${sec})`);
      const until = Date.now() + 8000;
      let pair = null;
      while (Date.now() < until) {
        const [a, b] = await Promise.all([kart(h7.page, 'changes()'), kart(c7.page, 'changes()')]);
        pair = [a, b];
        if (Math.abs(a.time - b.time) < 30 && a.time >= sec * 60) break;
        await sleep(150);
      }
      return pair;
    };
    const state = (x) => `${x.holes.map((h) => (h.open ? 1 : 0)).join('')}/${x.gates.map((g) => (g.shut ? 1 : 0)).join('')}`;
    // Kurze Zustände (das Rücksetzen dauert keine Sekunde, ein Dreher kaum länger) schreibt die Seite selbst mit – Bild für
    // Bild –, statt dass der Test sie von außen abfragt: Unter Last braucht eine Abfrage manchmal länger, als der Zustand dauert.
    const watch = (slot) =>
      Promise.all(
        [h7.page, c7.page].map((p) =>
          p.evaluate((slot) => {
            clearInterval(window.__watch);
            // seen: Rennzeit, zu der der Zustand zum ersten Mal auftrat; last: zu der er zuletzt bestand.
            const seen = (window.__seen = { respawn: null, spin: null, boost: null });
            const last = (window.__last = { respawn: null, spin: null, boost: null });
            window.__watch = setInterval(() => {
              const e = window.__kart.entities().find((x) => x.slot === slot);
              const r = window.__kart.race();
              if (!e || !r) return;
              for (const k of ['respawn', 'spin', 'boost']) {
                if (!(e[k] > 0)) continue;
                if (seen[k] === null) seen[k] = r.time / 60;
                last[k] = r.time / 60;
              }
            }, 16);
          }, slot),
        ),
      );
    // Wartet, bis beide Bildschirme den Zustand gesehen haben (oder die Frist um ist): Rennzeit [beim Host, beim Mitspieler], sonst null.
    const seenOnBoth = async (field, ms) => {
      let pair = [null, null];
      for (const until = Date.now() + ms; Date.now() < until; ) {
        pair = await Promise.all([h7.page, c7.page].map((p) => p.evaluate((f) => (window.__seen ? window.__seen[f] : null), field)));
        if (pair[0] !== null && pair[1] !== null) break;
        await sleep(100);
      }
      return pair;
    };
    const at = (v) => (v === null ? 'nie' : `${v.toFixed(1)} s`);
    const tubeV = (x) => x.gates.find((g) => g.branch === 0);
    const bridgeV = (x) => x.gates.find((g) => g.branch === 1);
    const [v0h, v0c] = await changesAt(5);
    check('Vulkaninsel hat Bruchstellen und zwei Tore; zu Beginn trägt alles, die Lavaröhre ist zu, die Hängebrücke offen', v0h.holes.length >= 12 && v0h.holes.every((h) => !h.open) && tubeV(v0h).shut && !bridgeV(v0h).shut && state(v0h) === state(v0c), `${v0h.holes.length} Bruchstellen · ${state(v0h)} / ${state(v0c)}`);
    // Ben auf die erste Platte des Kraterrands, kurz bevor sie bricht.
    const slab = v0h.holes.filter((h) => h.branch === -1).sort((a, b) => a.breaksAt - b.breaksAt)[0];
    const slabLat = (Math.max(slab.lat0, -9) + Math.min(slab.lat1, 9)) / 2;
    // Sechs Sekunden vorher – und erst weiter, wenn die Uhr des Mitspielers dem Zeitsprung gefolgt ist (ohne
    // Grafikkarte hängt sein Bildschirm unter Last manchmal sekundenlang; sein Kart fällt nach seiner Rennzeit).
    await changesAt(slab.breaksAt - 6);
    await kart(h7.page, `place(1, ${slab.at + slab.length / 2}, ${slabLat})`);
    await sleep(700);
    const standing = (await kart(h7.page, 'entities()')).find((e) => e.slot === 1);
    await watch(1);
    const fellV = await seenOnBoth('respawn', 18000);
    check('Die Platte trägt, bis ihre Zeit gekommen ist', standing.respawn === 0 && !(standing.flags & 8), `Ben steht ab ${(slab.breaksAt - 6).toFixed(1)} s`);
    check('Platte bricht: Ben stürzt – beim Host und auf seinem eigenen Bildschirm', fellV[0] !== null && fellV[1] !== null && fellV[0] >= slab.breaksAt, `Sturz bei ${at(fellV[0])} / ${at(fellV[1])} (Bruch ${slab.breaksAt} s)`);
    const [v1h, v1c] = await changesAt(60);
    check('Nach 50 Sekunden ist die Lavaröhre frei – auf beiden Bildschirmen', !tubeV(v1h).shut && !tubeV(v1c).shut && !bridgeV(v1h).shut && state(v1h) === state(v1c), `${state(v1h)} / ${state(v1c)}`);
    const [v2h, v2c] = await changesAt(95);
    check('Nach 84 Sekunden ist die Hängebrücke gesperrt und eingestürzt – auf beiden Bildschirmen', bridgeV(v2h).shut && bridgeV(v2c).shut && v2h.holes.filter((h) => h.branch === 1).every((h) => h.open) && state(v2h) === state(v2c), `${state(v2h)} / ${state(v2c)}`);
    await toLobby(h7.page);
    await c7.page.waitForSelector('#app[data-view="lobby"]', { timeout: 15000 });

    // Zeitriss-Ruine: zwei Zeitalter im Wechsel – auf beiden Bildschirmen gleich. Ben steht auf einer Hallenplatte,
    // als die Zeit ins Jetzt springt.
    await pickTrack(h7.page, 10);
    await c7.page.waitForFunction(() => window.__kart.lobby().track === 10, null, { timeout: 5000 });
    await clickReady(c7.page);
    await h7.page.waitForFunction(() => !document.getElementById('btn-start').disabled, null, { timeout: 8000 });
    await clickStart(h7.page);
    await c7.page.waitForFunction(() => window.__kart.race() && window.__kart.race().phase === 1 && window.__kart.track().index === 10, null, { timeout: 30000 });
    const eraState = (x) => `${x.era ? x.era.name : '–'} ${state(x)}`;
    const gateOf = (x, b) => x.gates.find((g) => g.branch === b);
    const [r0h, r0c] = await changesAt(5);
    check(
      'Zeitriss-Ruine beginnt im Einst: Halle und Aquädukt tragen, die Schatzkammer ist zu, das Aquädukt offen',
      !!r0h.era && r0h.era.now === 0 && r0h.holes.length >= 8 && r0h.holes.every((h) => !h.open) && gateOf(r0h, 0).shut && !gateOf(r0h, 1).shut && eraState(r0h) === eraState(r0c),
      `${r0h.holes.length} Bruchstellen · ${eraState(r0h)} / ${eraState(r0c)}`,
    );
    // Ben auf eine Platte der Großen Halle, zweieinhalb Sekunden vor dem Sprung.
    const hallSlab = r0h.holes.filter((h) => h.branch === -1).sort((a, b) => a.breaksAt - b.breaksAt)[0];
    const hallLat = (Math.max(hallSlab.lat0, -9) + Math.min(hallSlab.lat1, 9)) / 2;
    await changesAt(hallSlab.breaksAt - 6);
    await kart(h7.page, `place(1, ${hallSlab.at + hallSlab.length / 2}, ${hallLat})`);
    await sleep(700);
    const standingR = (await kart(h7.page, 'entities()')).find((e) => e.slot === 1);
    await watch(1);
    const fellR = await seenOnBoth('respawn', 18000);
    check('Im Einst trägt die Hallenplatte', standingR.respawn === 0 && !(standingR.flags & 8), `Ben steht ab ${(hallSlab.breaksAt - 6).toFixed(1)} s`);
    check('Die Zeit springt ins Jetzt: Die Platte ist fort, Ben stürzt – beim Host und auf seinem eigenen Bildschirm', fellR[0] !== null && fellR[1] !== null && fellR[0] >= hallSlab.breaksAt, `Sturz bei ${at(fellR[0])} / ${at(fellR[1])} (Sprung ${hallSlab.breaksAt} s)`);
    const [r1h, r1c] = await changesAt(r0h.era.split + 9);
    check(
      'Im Jetzt – auf beiden Bildschirmen: Löcher in der Halle, das Aquädukt eingestürzt und gesperrt, die Bresche der Schatzkammer offen',
      r1h.era.now === 1 && r1h.holes.every((h) => h.open) && !gateOf(r1h, 0).shut && gateOf(r1h, 1).shut && eraState(r1h) === eraState(r1c),
      `${eraState(r1h)} / ${eraState(r1c)}`,
    );
    const [r2h, r2c] = await changesAt(r0h.era.period + 5);
    check(
      'Eine Periode später gilt wieder das Einst: alles trägt wieder, die Schatzkammer ist wieder zu',
      r2h.era.now === 0 && r2h.holes.every((h) => !h.open) && gateOf(r2h, 0).shut && !gateOf(r2h, 1).shut && eraState(r2h) === eraState(r2c),
      `${eraState(r2h)} / ${eraState(r2c)}`,
    );
    await toLobby(h7.page);
    await c7.page.waitForSelector('#app[data-view="lobby"]', { timeout: 15000 });

    // Gewitterkamm: Dunkelheit, Blitze nach Fahrplan, Blitzableiter mit Ladefeld – auf beiden Bildschirmen gleich.
    await pickTrack(h7.page, 11);
    await c7.page.waitForFunction(() => window.__kart.lobby().track === 11, null, { timeout: 5000 });
    await clickReady(c7.page);
    await h7.page.waitForFunction(() => !document.getElementById('btn-start').disabled, null, { timeout: 8000 });
    await clickStart(h7.page);
    await c7.page.waitForFunction(() => window.__kart.race() && window.__kart.race().phase === 1 && window.__kart.track().index === 11, null, { timeout: 30000 });
    const stormPulses = await kart(h7.page, 'pulses()');
    const bolts = stormPulses.filter((p) => p.kind === 7);
    const rods = stormPulses.filter((p) => p.kind === 8);
    const [stH, stC] = await Promise.all([kart(h7.page, 'storm(17.4)'), kart(c7.page, 'storm(17.4)')]);
    const [stH0, stC0] = await Promise.all([kart(h7.page, 'storm(14.9)'), kart(c7.page, 'storm(14.9)')]);
    check(
      'Gewitterkamm ist dunkel, hat Blitze und Blitzableiter – und beide Bildschirme rechnen dasselbe Wetterleuchten',
      stH.dark === true && stC.dark === true && bolts.length >= 6 && rods.length >= 4 && stH.light > 0.5 && Math.abs(stH.light - stC.light) < 1e-6 && stH0.light < 0.05 && Math.abs(stH0.light - stC0.light) < 1e-6,
      `${bolts.length} Blitze, ${rods.length} Ableiter · Licht bei 17,4 s ${stH.light.toFixed(2)} / ${stC.light.toFixed(2)}, bei 14,9 s ${stH0.light.toFixed(2)} / ${stC0.light.toFixed(2)}`,
    );
    // Ben steht auf einer Einschlagstelle: Sechs Sekunden vorher hingestellt, beim Einschlag schleudert er.
    const bolt = bolts[0];
    const strikeAt = bolt.strike + bolt.period;
    await changesAt(strikeAt - 6);
    await kart(h7.page, `place(1, ${bolt.at}, ${bolt.lat})`);
    await sleep(700);
    const waitingB = (await kart(h7.page, 'entities()')).find((e) => e.slot === 1);
    await watch(1);
    const spunB = await seenOnBoth('spin', 18000);
    check('Vor dem Einschlag steht Ben unbehelligt auf der Stelle', waitingB.spin === 0 && waitingB.respawn === 0, `ab ${(strikeAt - 6).toFixed(1)} s`);
    check('Blitz schlägt ein: Ben schleudert – beim Host und auf seinem eigenen Bildschirm', spunB[0] !== null && spunB[1] !== null && spunB[0] >= strikeAt - 0.1, `Treffer bei ${at(spunB[0])} / ${at(spunB[1])} (Einschlag ${strikeAt.toFixed(1)} s)`);
    // Ben steht im Feld eines Blitzableiters, als der Blitz hineinfährt: Schub statt Treffer.
    const rod = rods[0];
    const chargeAt = rod.strike + rod.period * 3;
    await changesAt(chargeAt - 6);
    await kart(h7.page, `place(1, ${rod.at}, 0)`);
    // (erst beobachten, wenn der Dreher vom Einschlag vorbei ist – bis zum Ladefeld sind es sechs Sekunden)
    for (const until = Date.now() + 4000; Date.now() < until; ) {
      const b = await kart(h7.page, 'authoritative(1)');
      if (b.spin === 0) break;
      await sleep(100);
    }
    await watch(1);
    const boostB = await seenOnBoth('boost', 18000);
    // (Ein Dreher zählt nur, wenn er im Ladefeld bestand – das gezeichnete Kart zeigt den vom Einschlag davor noch einen Augenblick.)
    await sleep(400);
    const spunLast = await h7.page.evaluate(() => window.__last.spin);
    const spinInField = spunLast !== null && spunLast >= chargeAt - 0.2;
    check('Blitzableiter: Im Ladefeld bekommt Ben Schub statt eines Treffers – beim Host und auf seinem eigenen Bildschirm', boostB[0] !== null && boostB[1] !== null && !spinInField && boostB[0] >= chargeAt - 0.2, `Schub bei ${at(boostB[0])} / ${at(boostB[1])}, Ladefeld bei ${chargeAt.toFixed(1)} s, letzter Dreher ${at(spunLast)}`);
    await toLobby(h7.page);
    await c7.page.waitForSelector('#app[data-view="lobby"]', { timeout: 15000 });

    // Dschungel-Fluss: Flöße treiben nach Fahrplan – auf beiden Bildschirmen gleich –, tragen und nehmen mit; dazwischen ist Wasser.
    await pickTrack(h7.page, 12);
    await c7.page.waitForFunction(() => window.__kart.lobby().track === 12, null, { timeout: 5000 });
    await clickReady(c7.page);
    await h7.page.waitForFunction(() => !document.getElementById('btn-start').disabled, null, { timeout: 8000 });
    await clickStart(h7.page);
    await c7.page.waitForFunction(() => window.__kart.race() && window.__kart.race().phase === 1 && window.__kart.track().index === 12, null, { timeout: 30000 });
    const [rvH, rvC] = await Promise.all([kart(h7.page, 'river(20, 40)'), kart(c7.page, 'river(20, 40)')]);
    const lanesH = rvH.rivers.length === 1 ? rvH.rivers[0].lanes : [];
    const lanesC = rvC.rivers.length === 1 ? rvC.rivers[0].lanes : [];
    check(
      'Dschungel-Fluss hat einen Fluss mit drei Bahnen (Kette in der Mitte, Lücken außen) – und beide Bildschirme rechnen dieselben Flöße',
      lanesH.length === 3 &&
        lanesC.length === 3 &&
        lanesH[0].gap === 0 &&
        lanesH[1].gap > 0 &&
        lanesH[2].gap > 0 &&
        lanesH[1].speed > lanesH[0].speed &&
        Math.abs(lanesH[2].drift - lanesH[2].speed * 20) < 1e-6 &&
        lanesH.every((l, i) => Math.abs(l.drift - lanesC[i].drift) < 1e-6 && l.raft === lanesC[i].raft),
      lanesH.map((l) => `${l.speed} m/s, nach 20 s ${l.drift.toFixed(0)} m${l.raft ? ', Floß' : ', Lücke'}`).join(' · '),
    );
    // Anna (das Kart des Hosts) steht mitten auf einem Floß der schnellen Bahn rechts – berechnet und hingestellt im selben
    // Augenblick, damit eine Denkpause der Seite nichts verschiebt. Sie gibt kein Gas: Das Floß trägt sie und nimmt sie mit.
    // (Gemessen wird am Kart des Hosts: Es rechnet genau einen Schritt je Tick. Das Kart eines Mitspielers holt nach
    // einem Hänger seiner Seite mehrere Schritte je Tick nach – dann wäre es in derselben Rennzeit weiter getrieben.)
    const spot = (gapToo) => `(() => {
      const r = window.__kart.river().rivers[0];
      const l = r.lanes[2];
      const pitch = l.length + l.gap;
      let a = l.phase + l.drift + (${gapToo} ? l.length + l.gap / 2 : l.length / 2);
      a -= Math.floor((a - 40) / pitch) * pitch;
      window.__kart.place(0, r.at + a, (l.lat0 + l.lat1) / 2);
      const s = window.__kart.authoritative(0);
      return { a, x: s.x, z: s.z, time: window.__kart.race().time, speed: l.speed };
    })()`;
    const read = `(() => { const s = window.__kart.authoritative(0); return { x: s.x, z: s.z, time: window.__kart.race().time }; })()`;
    await watch(0);
    const raft0 = await h7.page.evaluate(spot(false));
    let raft1 = raft0;
    const untilRaft = Date.now() + 12000;
    while (Date.now() < untilRaft && raft1.time - raft0.time < 150) {
      await sleep(100);
      raft1 = await h7.page.evaluate(read);
    }
    const rode = Math.hypot(raft1.x - raft0.x, raft1.z - raft0.z);
    const rodeFor = (raft1.time - raft0.time) / 60;
    await sleep(400);
    const annaC = (await kart(c7.page, 'entities()')).find((e) => e.slot === 0);
    const seenC = Math.hypot(annaC.x - raft0.x, annaC.z - raft0.z);
    const sankOnRaft = await h7.page.evaluate(() => window.__seen.respawn);
    check(
      'Floß trägt und nimmt mit: Anna treibt ohne Gas mit dem Tempo der schnellen Bahn flussab – auch auf dem Bildschirm des Mitspielers',
      sankOnRaft === null && rodeFor >= 2.4 && rode > raft0.speed * rodeFor * 0.85 && rode < raft0.speed * rodeFor * 1.15 && seenC > raft0.speed * rodeFor * 0.7,
      `${rode.toFixed(1)} m in ${rodeFor.toFixed(1)} s (Bahn ${raft0.speed} m/s), beim Mitspieler ${seenC.toFixed(1)} m${sankOnRaft === null ? '' : `, untergegangen bei ${at(sankOnRaft)}`}`,
    );
    // … und in der Lücke zwischen zwei Flößen ist Wasser: Anna geht unter und wird neu aufgesetzt.
    await watch(0);
    await h7.page.evaluate(spot(true));
    const drowned = await seenOnBoth('respawn', 12000);
    check('In der Lücke zwischen zwei Flößen ist Wasser: Anna geht unter und wird neu aufgesetzt – beim Host und auf dem Bildschirm des Mitspielers', drowned[0] !== null && drowned[1] !== null, `Rücksetzen bei ${at(drowned[0])} / ${at(drowned[1])}`);
    await toLobby(h7.page);
    await c7.page.waitForSelector('#app[data-view="lobby"]', { timeout: 15000 });

    // Spiegelkabinett: Spiegel stehen nach Fahrplan in den Rahmen – auf beiden Bildschirmen gleich. Wer durch einen fährt,
    // kommt im selben Augenblick woanders heraus (vorwärts oder zurück); ein leerer Rahmen ist nur ein Tor.
    await pickTrack(h7.page, 13);
    await c7.page.waitForFunction(() => window.__kart.lobby().track === 13, null, { timeout: 5000 });
    await clickReady(c7.page);
    await h7.page.waitForFunction(() => !document.getElementById('btn-start').disabled, null, { timeout: 8000 });
    await clickStart(h7.page);
    await c7.page.waitForFunction(() => window.__kart.race() && window.__kart.race().phase === 1 && window.__kart.track().index === 13, null, { timeout: 30000 });
    const openAt = async (sec) => {
      const [a, b] = await Promise.all([kart(h7.page, `portals(${sec})`), kart(c7.page, `portals(${sec})`)]);
      return [a.map((p) => (p.open ? 1 : 0)).join(''), b.map((p) => (p.open ? 1 : 0)).join(''), a];
    };
    // (Reihenfolge: Zeitspiegel · Zwilling links vorwärts, links zurück, rechts vorwärts, rechts zurück · Randspiegel)
    const [m2h, m2c, mirrors] = await openAt(2);
    const [m5h, m5c] = await openAt(5);
    const [m8h, m8c] = await openAt(8);
    check(
      'Spiegelkabinett hat sechs Spiegel in vier Rahmen – und beide Bildschirme rechnen denselben Fahrplan',
      mirrors.length === 6 && m2h === '110011' && m5h === '010011' && m8h === '001101' && m2h === m2c && m5h === m5c && m8h === m8c,
      `bei 2 s ${m2h} / ${m2c}, bei 5 s ${m5h} / ${m5c}, bei 8 s ${m8h} / ${m8c}`,
    );
    // Anna (das Kart des Hosts) fährt aus dem Stand mit Gas auf einen Rahmen zu. Wo sie danach ist, bleibt bestehen –
    // die Abfrage darf also ruhig einen Augenblick zu spät kommen. (Abschnitte sind einen Meter lang: seg ≈ Streckenmeter.)
    const through = async (clockSec, mirror, back) => {
      const from = Math.round(mirror.at) - back;
      await kart(h7.page, `clock(${clockSec})`);
      await sleep(250);
      await kart(h7.page, `place(0, ${from}, ${(mirror.lat0 + mirror.lat1) / 2})`);
      await sleep(150);
      await h7.page.keyboard.down('ArrowUp');
      let seg = from;
      for (const until = Date.now() + 9000; Date.now() < until; ) {
        seg = (await kart(h7.page, 'authoritative(0)')).seg;
        if (seg < from - 4 || seg > mirror.at + 1) break;
        await sleep(40);
      }
      await h7.page.keyboard.up('ArrowUp');
      return seg;
    };
    if (mirrors.length === 6) {
      // Randspiegel (immer offen, vorwärts): Anna kommt hinter dem Bogen wieder heraus.
      const rim = mirrors[5];
      const segRim = await through(20, rim, 9);
      await sleep(600);
      const annaRim = (await kart(c7.page, 'entities()')).find((e) => e.slot === 0);
      check(
        'Spiegel vorwärts: Anna fährt in den Randspiegel und kommt im selben Augenblick weiter vorn heraus – auch auf dem Bildschirm des Mitspielers',
        segRim >= rim.to - 1.5 && segRim < rim.to + 40 && annaRim.seg >= rim.to - 1.5 && annaRim.seg < rim.to + 60,
        `Rahmen bei ${rim.at.toFixed(0)} m, Ausgang bei ${rim.to.toFixed(0)} m – Anna danach bei ${segRim} m, beim Mitspieler bei ${annaRim.seg} m`,
      );
      // Zeitspiegel, während kein Spiegel darin steht (4–10 s): Der Rahmen ist nur ein Tor.
      const timed = mirrors[0];
      const segTimed = await through(5, timed, 8);
      check('Leerer Rahmen: Anna fährt einfach hindurch und bleibt auf der Strecke davor', segTimed > timed.at && segTimed < timed.at + 45 && segTimed < timed.to - 5, `Rahmen bei ${timed.at.toFixed(0)} m, Ausgang wäre bei ${timed.to.toFixed(0)} m – Anna danach bei ${segTimed} m`);
      // Zwillingsspiegel rechts, in den ersten 5,5 s: ein Spiegel, der zurückwirft.
      const trap = mirrors[4];
      const segTrap = await through(1, trap, 9);
      check('Spiegel zurück: Anna fährt in den pinken Zwillingsspiegel und steht 45 m weiter hinten', trap.kind === 1 && segTrap >= trap.to - 1.5 && segTrap < trap.at - 12, `Rahmen bei ${trap.at.toFixed(0)} m, Ausgang bei ${trap.to.toFixed(0)} m – Anna danach bei ${segTrap} m`);
    }
    await toLobby(h7.page);
    await c7.page.waitForSelector('#app[data-view="lobby"]', { timeout: 15000 });

    // Wüstenexpress: Vier Züge fahren nach Fahrplan – auf beiden Bildschirmen gleich; wer auf einem Dach steht, fährt mit.
    await pickTrack(h7.page, 14);
    await c7.page.waitForFunction(() => window.__kart.lobby().track === 14, null, { timeout: 5000 });
    await clickReady(c7.page);
    await h7.page.waitForFunction(() => !document.getElementById('btn-start').disabled, null, { timeout: 8000 });
    await clickStart(h7.page);
    await c7.page.waitForFunction(() => window.__kart.race() && window.__kart.race().phase === 1 && window.__kart.track().index === 14, null, { timeout: 30000 });
    const [trH, trC] = await Promise.all([kart(h7.page, 'trains(30)'), kart(c7.page, 'trains(30)')]);
    let trainSkew = 0;
    for (let n = 0; n < trH.length && n < trC.length; n++)
      for (let c = 0; c < trH[n].cars.length; c++) trainSkew = Math.max(trainSkew, Math.hypot(trH[n].cars[c].x - trC[n].cars[c].x, trH[n].cars[c].z - trC[n].cars[c].z));
    check(
      'Wüstenexpress hat vier Züge mit je sieben Wagen (Rampe hinten, Lok vorn) – und beide Bildschirme rechnen sie an dieselbe Stelle',
      trH.length === 4 && trC.length === 4 && trH.every((t) => t.cars.length === 7) && trH[0].cars[6].roof[0] < 0.5 && trH[0].cars[0].roof[1] > 2.5 && trainSkew < 1e-6,
      trH.length > 0 ? `${trH.length} Züge, Lok des ersten nach 30 s bei ${trH[0].cars[0].at.toFixed(0)} m, Dach ${trH[0].cars[6].roof[0]} … ${trH[0].cars[0].roof[1]} m, Abweichung ${trainSkew.toExponential(1)} m` : 'keine Züge',
    );
    if (trH.length === 4) {
      // Anna (das Kart des Hosts) wird auf das Dach eines Flachwagens gesetzt – berechnet und hingestellt im selben
      // Augenblick. Sie gibt kein Gas: Der Zug nimmt sie mit, nach gut zweieinhalb Sekunden steht sie noch auf demselben Wagen.
      const onRoof = `(() => {
        const c = window.__kart.trains()[0].cars[3];
        window.__kart.place(0, c.at, c.lat, -1, (c.roof[0] + c.roof[1]) / 2 + 0.4);
        const s = window.__kart.authoritative(0);
        return { x: s.x, z: s.z, time: window.__kart.race().time };
      })()`;
      // (Lage auf dem Wagen: längs (du) und quer (dw) zur Fahrtrichtung des Wagens – die zeigt von Wagen 4 zu Wagen 2.)
      const stillOn = `(() => {
        const cars = window.__kart.trains()[0].cars;
        const c = cars[3];
        const s = window.__kart.authoritative(0);
        const fx = cars[2].x - cars[4].x;
        const fz = cars[2].z - cars[4].z;
        const n = Math.hypot(fx, fz) || 1;
        const du = ((s.x - c.x) * fx + (s.z - c.z) * fz) / n;
        const dw = ((s.x - c.x) * fz - (s.z - c.z) * fx) / n;
        return { x: s.x, y: s.y, z: s.z, du, dw, above: s.y - c.y, time: window.__kart.race().time };
      })()`;
      await watch(0);
      const roof0 = await h7.page.evaluate(onRoof);
      let roof1 = { ...roof0, du: 0, dw: 0, above: 0 };
      for (const until = Date.now() + 12000; Date.now() < until && roof1.time - roof0.time < 160; ) {
        await sleep(100);
        roof1 = await h7.page.evaluate(stillOn);
      }
      const carried = Math.hypot(roof1.x - roof0.x, roof1.z - roof0.z);
      const carriedFor = (roof1.time - roof0.time) / 60;
      await sleep(400);
      const [annaT, carC] = await Promise.all([kart(c7.page, 'entities()').then((es) => es.find((e) => e.slot === 0)), kart(c7.page, 'trains()').then((ts) => ts[0].cars[3])]);
      const offC = annaT ? Math.hypot(annaT.x - carC.x, annaT.z - carC.z) : 999;
      const fellOff = await h7.page.evaluate(() => window.__seen.respawn);
      check(
        'Der Zug nimmt mit: Anna steht ohne Gas auf dem Dach eines Flachwagens und fährt mit ihm – auch auf dem Bildschirm des Mitspielers',
        fellOff === null && carriedFor >= 2.5 && carried > 14 * carriedFor * 0.8 && carried < 14 * carriedFor * 1.2 && Math.abs(roof1.du) < 6 && Math.abs(roof1.dw) < 1.9 && roof1.above > 1.2 && offC < 8,
        `${carried.toFixed(1)} m in ${carriedFor.toFixed(1)} s (Zug 14 m/s), auf dem Wagen ${roof1.du.toFixed(1)} m längs und ${roof1.dw.toFixed(2)} m quer zur Mitte (Wagen 12 × 3,8 m), ${roof1.above.toFixed(2)} m über dem Gleis; beim Mitspieler ${offC.toFixed(1)} m neben der Wagenmitte`,
      );
    }
    await toLobby(h7.page);
    await c7.page.waitForSelector('#app[data-view="lobby"]', { timeout: 15000 });

    // Riesenkinderzimmer: Ringe lassen schrumpfen und wachsen – die Größe kommt auf beiden Bildschirmen an –, und ins
    // Mauseloch kommt nur, wer winzig ist.
    await pickTrack(h7.page, 15);
    await c7.page.waitForFunction(() => window.__kart.lobby().track === 15, null, { timeout: 5000 });
    await clickReady(c7.page);
    await h7.page.waitForFunction(() => !document.getElementById('btn-start').disabled, null, { timeout: 8000 });
    await clickStart(h7.page);
    await c7.page.waitForFunction(() => window.__kart.race() && window.__kart.race().phase === 1 && window.__kart.track().index === 15, null, { timeout: 30000 });
    const [szH, szC] = await Promise.all([kart(h7.page, 'sizers()'), kart(c7.page, 'sizers()')]);
    const shrinkRing = szH.rings.find((z) => !z.grow);
    const growRing = szH.rings.find((z) => z.grow);
    check(
      'Riesenkinderzimmer hat einen Schrumpf- und einen Wachsring und je eine Abkürzung nur für Winzige und nur für Riesen – auf beiden Bildschirmen gleich',
      szH.rings.length === 2 && !!shrinkRing && !!growRing && szH.only.includes(-1) && szH.only.includes(1) && JSON.stringify(szH) === JSON.stringify(szC),
      `Ringe bei ${szH.rings.map((z) => `${z.at.toFixed(0)} m (${z.grow ? 'wachsen' : 'schrumpfen'})`).join(' und ')}, Abkürzungen ${JSON.stringify(szH.only)}`,
    );
    if (shrinkRing && growRing) {
      // Anna (das Kart des Hosts) fährt aus dem Stand mit Gas durch einen Ring. Die Größe hält zehn Sekunden – die Abfrage
      // darf also ruhig einen Augenblick zu spät kommen.
      const ring = async (z) => {
        await kart(h7.page, 'size(0, 0)');
        await kart(h7.page, `place(0, ${Math.round(z.at) - 9}, ${(z.lat0 + z.lat1) / 2})`);
        await sleep(150);
        await h7.page.keyboard.down('ArrowUp');
        let size = 0;
        for (const until = Date.now() + 8000; Date.now() < until; ) {
          size = (await kart(h7.page, 'whereIs(0)')).size;
          if (size !== 0) break;
          await sleep(40);
        }
        await h7.page.keyboard.up('ArrowUp');
        await sleep(600);
        const seen = (await kart(c7.page, 'entities()')).find((e) => e.slot === 0);
        return [size, seen ? seen.size : 0];
      };
      const small = await ring(shrinkRing);
      check('Schrumpfring: Anna ist winzig – beim Host und auf dem Bildschirm des Mitspielers', small[0] < 0 && small[1] < 0, `Größe ${small[0]} / ${small[1]} Ticks`);
      const big = await ring(growRing);
      check('Wachsring: Anna ist riesig – beim Host und auf dem Bildschirm des Mitspielers', big[0] > 0 && big[1] > 0, `Größe ${big[0]} / ${big[1]} Ticks`);
      // Größentor am Mauseloch (geht rechts ab, schnurgerade – die Hauptstrecke biegt nach links weg): Anna fährt ohne zu
      // lenken geradeaus. Winzig landet sie in der Abkürzung; normal groß läuft für sie die Bande durch.
      const hole = async (ticks) => {
        await kart(h7.page, `size(0, ${ticks})`);
        await kart(h7.page, `place(0, ${HOLE_FROM}, ${HOLE_LAT})`);
        await sleep(150);
        await h7.page.keyboard.down('ArrowUp');
        // (Die ersten knapp 50 m der Abzweigung liegen noch neben der Hauptstrecke – entschieden ist es erst dahinter.)
        let w = { branch: -1, seg: 0, at: 0, size: 0 };
        for (const until = Date.now() + 9000; Date.now() < until; ) {
          w = await kart(h7.page, 'whereIs(0)');
          if ((w.branch === 0 && w.at > 70) || (w.branch < 0 && w.at > 665)) break;
          await sleep(60);
        }
        await h7.page.keyboard.up('ArrowUp');
        return w;
      };
      const tiny = await hole(-30000);
      const normal = await hole(0);
      check('Mauseloch: Winzig kommt Anna hinein – normal groß lenkt die Fußleiste sie zurück auf die Hauptstrecke', tiny.branch === 0 && tiny.at > 70 && normal.branch === -1 && normal.at > 665, `winzig: ${tiny.branch === 0 ? `${tiny.at.toFixed(0)} m tief in der Abkürzung` : `Hauptstrecke bei ${tiny.at.toFixed(0)} m`}; normal: ${normal.branch === -1 ? `Hauptstrecke bei ${normal.at.toFixed(0)} m` : `in der Abkürzung (${normal.at.toFixed(0)} m)`}`);
      await kart(h7.page, 'size(0, 0)');
    }
    await toLobby(h7.page);
    await c7.page.waitForSelector('#app[data-view="lobby"]', { timeout: 15000 });

    // Achterbahn-Rummel: Auf den Schienen rollt das Kart wie ein Achterbahnwagen – die Kette zieht den Lifthügel hinauf,
    // Lenken wechselt die Schiene; die Schubmagnete ziehen nach Fahrplan, auf beiden Bildschirmen gleich.
    await pickTrack(h7.page, 16);
    await c7.page.waitForFunction(() => window.__kart.lobby().track === 16, null, { timeout: 5000 });
    await clickReady(c7.page);
    await h7.page.waitForFunction(() => !document.getElementById('btn-start').disabled, null, { timeout: 8000 });
    await clickStart(h7.page);
    await c7.page.waitForFunction(() => window.__kart.race() && window.__kart.race().phase === 1 && window.__kart.track().index === 16, null, { timeout: 30000 });
    const kickState = (r) => r.kicks.map((k) => (k.on ? 1 : 0)).join('');
    const [rH0, rC0] = await Promise.all([kart(h7.page, 'rails(1)'), kart(c7.page, 'rails(1)')]);
    const [rH1, rC1] = await Promise.all([kart(h7.page, 'rails(2.6)'), kart(c7.page, 'rails(2.6)')]);
    const rail = rH0.rails[0];
    check(
      'Achterbahn-Rummel hat ein Schienenstück mit zwei Schienen, Kettenlift und Bremse und zwölf Schubmagnete – beide Bildschirme rechnen denselben Takt',
      rH0.rails.length === 1 && rail.lanes.length === 2 && rail.lifts.length === 1 && rail.brakes.length === 1 && rH0.kicks.length === 12 && kickState(rH0) === kickState(rC0) && kickState(rH1) === kickState(rC1) && kickState(rH0) !== kickState(rH1),
      rail ? `Schienen ${rail.at.toFixed(0)}–${(rail.at + rail.length).toFixed(0)} m, Lift ${rail.lifts[0][0].toFixed(0)}–${rail.lifts[0][1].toFixed(0)} m · Magnete bei 1 s ${kickState(rH0)} / ${kickState(rC0)}, bei 2,6 s ${kickState(rH1)} / ${kickState(rC1)}` : 'keine Schienen',
    );
    if (rail) {
      // Anna (Kart des Hosts) auf die linke Schiene am Fuß des Lifts, ohne Gas: Die Kette zieht sie hinauf.
      const liftAt = Math.round(rail.lifts[0][0]) + 15;
      await kart(h7.page, `place(0, ${liftAt}, -2)`);
      const l0 = await kart(h7.page, 'authoritative(0)');
      await sleep(2500);
      const l1 = await kart(h7.page, 'authoritative(0)');
      const climbed = l1.y - l0.y;
      const rolled = l1.seg - l0.seg;
      check('Kettenlift: Anna rollt ohne Gas den Lifthügel hinauf', climbed > 3 && rolled > 15 && l1.respawn === 0, `${rolled} m weiter, ${climbed.toFixed(1)} m höher`);
      // Lenken nach rechts: auf die rechte Schiene. (Die Lage quer zur Bahn aus spot(): links −2, rechts +2.)
      await h7.page.keyboard.down('ArrowRight');
      await sleep(900);
      await h7.page.keyboard.up('ArrowRight');
      await sleep(300);
      const sw = await h7.page.evaluate(() => {
        const s = window.__kart.authoritative(0);
        const a = window.__kart.spot(s.seg, -2, 0);
        const b = window.__kart.spot(s.seg, 2, 0);
        return { left: Math.hypot(s.x - a[0], s.z - a[2]), right: Math.hypot(s.x - b[0], s.z - b[2]) };
      });
      check('Lenken wechselt die Schiene: nach einem Druck nach rechts sitzt Anna auf der rechten Schiene', sw.right < 0.6 && sw.left > 3.4, `${sw.right.toFixed(2)} m von der rechten, ${sw.left.toFixed(2)} m von der linken Schiene`);
    }
    await toLobby(h7.page);
    await c7.page.waitForSelector('#app[data-view="lobby"]', { timeout: 15000 });

    // Magnetwerk (aus dem Spiel genommen, nur mit &alle=1 – am Ende der Liste): In der Magnettrommel schraubt sich die Bahn über Wand und Decke; die Deckenplatten schalten nach Fahrplan
    // ab – auf beiden Bildschirmen gleich, links und rechts nie zugleich; an der Wand halten die Magnete ein Kart fest.
    const MAGNET = trackIndex('MAGNET');
    await pickTrack(h7.page, MAGNET);
    await c7.page.waitForFunction((k) => window.__kart.lobby().track === k, MAGNET, { timeout: 5000 });
    await clickReady(c7.page);
    await h7.page.waitForFunction(() => !document.getElementById('btn-start').disabled, null, { timeout: 8000 });
    await clickStart(h7.page);
    await c7.page.waitForFunction((k) => window.__kart.race() && window.__kart.race().phase === 1 && window.__kart.track().index === k, MAGNET, { timeout: 30000 });
    const plateState = (d) => d.plates.map((p) => (p.off ? 1 : 0)).join('');
    const [dH0, dC0] = await Promise.all([kart(h7.page, 'drum(1, 580)'), kart(c7.page, 'drum(1, 580)')]);
    const [dH1, dC1] = await Promise.all([kart(h7.page, 'drum(4, 480)'), kart(c7.page, 'drum(4, 480)')]);
    let both = false;
    for (let t = 0; t < 6; t += 0.25) {
      const d = await kart(h7.page, `drum(${t})`);
      for (let k = 0; k + 1 < d.plates.length; k += 2) if (d.plates[k].off && d.plates[k + 1].off) both = true;
    }
    check(
      'Magnetwerk hat eine Trommel (Decke bei 580 m, rechte Wand bei 480 m) und sechs Deckenplatten im Takt – auf beiden Bildschirmen gleich, nie beide eines Paars zugleich aus',
      dH0.drums.length === 1 && Math.abs(dH0.roll - 180) < 1 && Math.abs(dH1.roll - 90) < 8 && dH0.plates.length === 6 && plateState(dH0) === plateState(dC0) && plateState(dH1) === plateState(dC1) && plateState(dH0) !== plateState(dH1) && !both,
      `Verdrehung ${dH0.roll.toFixed(0)}° / ${dH1.roll.toFixed(0)}° · Platten bei 1 s ${plateState(dH0)} / ${plateState(dC0)}, bei 4 s ${plateState(dH1)} / ${plateState(dC1)}`,
    );
    if (dH0.drums.length === 1) {
      // An der rechten Wand (480 m): Anna steht ohne Gas und Lenkung – die Magnete halten sie, sie bleibt in ihrer Spur.
      await kart(h7.page, 'place(0, 480, 0)');
      await sleep(200);
      const sag0 = await h7.page.evaluate(() => { const s = window.__kart.authoritative(0); return { x: s.x, z: s.z, seg: s.seg, time: window.__kart.race().time }; });
      await sleep(1500);
      const sag1 = await h7.page.evaluate(([seg]) => {
        const s = window.__kart.authoritative(0);
        const a = window.__kart.spot(seg, 0, 0);
        const r = window.__kart.spot(seg, 1, 0);
        return { side: (s.x - a[0]) * (r[0] - a[0]) + (s.z - a[2]) * (r[2] - a[2]), time: window.__kart.race().time };
      }, [sag0.seg]);
      check('An der rechten Wand bleibt Anna ohne Lenken in ihrer Spur (nichts sackt ab)', Math.abs(sag1.side) < 0.5, `${sag1.side.toFixed(1)} m quer nach ${((sag1.time - sag0.time) / 60).toFixed(1)} s`);
    }
    await toLobby(h7.page);
    await c7.page.waitForSelector('#app[data-view="lobby"]', { timeout: 15000 });

    // Neonhochbahn: Auf dem Schwebeband schweben die Karts; es dreht sich senkrecht an eine Fassade, zwei Magnetlinien wandern
    // darüber – nach der Rennzeit, auf beiden Bildschirmen gleich. Die U-Bahn hält nach Fahrplan im Bahnhof; das Tor zur
    // Abkürzung über ihr Dach folgt ihm.
    await pickTrack(h7.page, 18);
    await c7.page.waitForFunction(() => window.__kart.lobby().track === 18, null, { timeout: 5000 });
    await clickReady(c7.page);
    await h7.page.waitForFunction(() => !document.getElementById('btn-start').disabled, null, { timeout: 8000 });
    await clickStart(h7.page);
    await c7.page.waitForFunction(() => window.__kart.race() && window.__kart.race().phase === 1 && window.__kart.track().index === 18, null, { timeout: 30000 });
    const lineState = (b) => b.lines.map((x) => x.toFixed(3)).join('/');
    const [nH0, nC0] = await Promise.all([kart(h7.page, 'band(2, 200)'), kart(c7.page, 'band(2, 200)')]);
    const [nH1, nC1] = await Promise.all([kart(h7.page, 'band(3.5, 200)'), kart(c7.page, 'band(3.5, 200)')]);
    const [nH2, nC2] = await Promise.all([kart(h7.page, 'band(5, 440)'), kart(c7.page, 'band(5, 440)')]);
    check(
      'Neonhochbahn hat ein Schwebeband, das sich senkrecht an die Fassade dreht, und zwei wandernde Magnetlinien – auf beiden Bildschirmen gleich',
      nH0.bands.length === 1 && nH0.hover && Math.abs(nH0.roll) < 1 && nH2.roll > 85 && nH0.lines.length === 2 && lineState(nH0) === lineState(nC0) && lineState(nH1) === lineState(nC1) && lineState(nH0) !== lineState(nH1) && nH2.roll === nC2.roll && nH0.bumpers === 0,
      `Band ${nH0.bands.map((b) => `${b.at.toFixed(0)}–${(b.at + b.length).toFixed(0)} m`).join(', ')} · Verdrehung bei 440 m ${nH2.roll.toFixed(0)}° · Linien bei 2 s ${lineState(nH0)} / ${lineState(nC0)}, bei 3,5 s ${lineState(nH1)} / ${lineState(nC1)}`,
    );
    // U-Bahn: Solange das Tor offen ist, steht ein Zug im Bahnhof oder rollt gerade die letzten Meter heran (das Tor geht
    // so viel früher auf, wie man von der Einfahrt bis zum Graben braucht) – auf beiden Bildschirmen gleich.
    let gateOk = true;
    let same = true;
    let opened = 0;
    for (let sec = 1; sec < 40; sec += 0.5) {
      const [a, b] = await Promise.all([kart(h7.page, `band(${sec})`), kart(c7.page, `band(${sec})`)]);
      if (a.gate !== b.gate || a.trains.map((f) => f.toFixed(3)).join() !== b.trains.map((f) => f.toFixed(3)).join()) same = false;
      if (!a.gate) {
        opened++;
        if (!a.trains.some((f) => f > a.stop - 10 && f < a.stop + 0.5)) gateOk = false;
      }
    }
    check('U-Bahn und Tor zum Zugdach: nach Fahrplan, auf beiden Bildschirmen gleich – offen nur, solange ein Zug hält', same && gateOk && opened > 4, `${opened} von 78 Stichproben offen${same ? '' : ', Bildschirme verschieden'}${gateOk ? '' : ', offen ohne haltenden Zug'}`);
    await toLobby(h7.page);
    await c7.page.waitForSelector('#app[data-view="lobby"]', { timeout: 15000 });

    // Talsperre: Das Schleusentor folgt seinem Fahrplan – auf beiden Bildschirmen gleich, mal offen, mal zu. Auf der
    // Überlaufrinne drückt das Wasser zur Kante: Wer nicht gegenlenkt, wird zur Seite geschoben (oder fällt in die Rinne).
    // Im Stausee wird getaucht.
    await pickTrack(h7.page, 19);
    await c7.page.waitForFunction(() => window.__kart.lobby().track === 19, null, { timeout: 5000 });
    await clickReady(c7.page);
    await h7.page.waitForFunction(() => !document.getElementById('btn-start').disabled, null, { timeout: 8000 });
    await clickStart(h7.page);
    await c7.page.waitForFunction(() => window.__kart.race() && window.__kart.race().phase === 1 && window.__kart.track().index === 19, null, { timeout: 30000 });
    let lockSame = true;
    let lockOpen = 0;
    let lockShut = 0;
    for (let sec = 1; sec < 33; sec += 0.5) {
      const [a, b] = await Promise.all([kart(h7.page, `dam(${sec})`), kart(c7.page, `dam(${sec})`)]);
      if (a.gate !== b.gate) lockSame = false;
      if (a.gate) lockShut++;
      else lockOpen++;
    }
    const damInfo = await kart(h7.page, 'dam()');
    check(
      'Talsperre: Schleusentor nach Fahrplan, auf beiden Bildschirmen gleich; Turbinen, Überlaufrinne und Stausee sind da',
      lockSame && lockOpen > 8 && lockShut > 8 && damInfo.turbines >= 2 && damInfo.weir && damInfo.weir.push < -1 && damInfo.under > 0,
      `${lockOpen} offen / ${lockShut} zu (Takt ${damInfo.period} s)${lockSame ? '' : ', Bildschirme verschieden'} · ${damInfo.turbines} Turbinen · Rinne ${damInfo.weir ? damInfo.weir.length.toFixed(0) + ' m, Schub ' + damInfo.weir.push : 'fehlt'} · unter Wasser ab ${damInfo.under.toFixed(0)} m`,
    );
    // Anna mitten auf die Rinne, Vollgas geradeaus: das Wasser schiebt sie nach links (zur Rinne hin) – oder hinein.
    {
      const w0 = await h7.page.evaluate(() => {
        const k = window.__kart;
        k.place(0, 50, 0, 0);
        const s = k.authoritative(0);
        return { x: s.x, z: s.z, seg: s.seg, time: k.race().time };
      });
      await h7.page.keyboard.down('ArrowUp');
      await sleep(900);
      const w1 = await h7.page.evaluate(([x0, z0, seg]) => {
        const k = window.__kart;
        const s = k.authoritative(0);
        const d = k.track();
        // seitliche Lage gegenüber dem Startpunkt, quer zur Fahrtrichtung dort (rechts positiv)
        const e = k.entities().find((q) => q.slot === 0);
        return { lat: (s.x - x0) * -Math.cos(e ? e.heading : 0) + (s.z - z0) * Math.sin(e ? e.heading : 0), respawn: s.respawn, seg: s.seg, len: d.length, start: seg };
      }, [w0.x, w0.z, w0.seg]);
      await h7.page.keyboard.up('ArrowUp');
      check('Überlaufrinne: das Wasser schiebt Anna ohne Gegenlenken zur Kante (oder in die Rinne)', w1.respawn > 0 || w1.lat < -0.8, `quer ${w1.lat.toFixed(2)} m, neu aufgesetzt ${w1.respawn > 0 ? 'ja' : 'nein'}`);
    }
    await toLobby(h7.page);
    await c7.page.waitForSelector('#app[data-view="lobby"]', { timeout: 15000 });

    // Kristallmine: Die Weiche zum Sprengort folgt ihrem Fahrplan, die Sprengladungen gehen im Takt hoch – auf beiden
    // Bildschirmen gleich. Wer an einer Ladung steht, wenn sie hochgeht, wird geworfen (auch auf dem Bildschirm des anderen).
    const KRISTALL = 20;
    await pickTrack(h7.page, KRISTALL);
    await c7.page.waitForFunction((k) => window.__kart.lobby().track === k, KRISTALL, { timeout: 5000 });
    await clickReady(c7.page);
    await h7.page.waitForFunction(() => !document.getElementById('btn-start').disabled, null, { timeout: 8000 });
    await clickStart(h7.page);
    await c7.page.waitForFunction((k) => window.__kart.race() && window.__kart.race().phase === 1 && window.__kart.track().index === k, KRISTALL, { timeout: 30000 });
    {
      let mineSame = true;
      let open = 0;
      let shut = 0;
      for (let sec = 1; sec < 29; sec += 0.5) {
        const [a, b] = await Promise.all([kart(h7.page, `mine(${sec})`), kart(c7.page, `mine(${sec})`)]);
        if (a.gate !== b.gate || a.blasts.map((x) => x.cycle.toFixed(3)).join() !== b.blasts.map((x) => x.cycle.toFixed(3)).join()) mineSame = false;
        if (a.gate) shut++;
        else open++;
      }
      const info = await kart(h7.page, 'mine()');
      check(
        'Kristallmine: Weiche zum Sprengort nach Fahrplan, Sprengladungen im Takt – auf beiden Bildschirmen gleich; Lorenbahn und Wandfahrt sind da',
        mineSame && open > 8 && shut > 8 && info.blasts.length >= 3 && info.rails > 400 && info.roll > 85,
        `${open} offen / ${shut} zu (Takt ${info.period} s)${mineSame ? '' : ', Bildschirme verschieden'} · ${info.blasts.length} Ladungen · ${info.rails.toFixed(0)} m Lorenbahn · Band bis ${info.roll.toFixed(0)}°`,
      );
      // Anna stellt sich an die erste Ladung, kurz bevor sie hochgeht.
      const b0 = info.blasts[0];
      const wait = ((b0.period - b0.cycle) % b0.period) + (b0.period - b0.cycle < 1.2 ? b0.period : 0);
      await sleep(Math.max(0, (wait - 0.8) * 1000));
      const thrown = await h7.page.evaluate(async ([at, lat]) => {
        const k = window.__kart;
        let spin = 0;
        let vy = 0;
        for (let n = 0; n < 120 && spin === 0; n++) {
          k.place(0, at, lat);
          await new Promise((r) => setTimeout(r, 16));
          const s = k.authoritative(0);
          spin = s.spin;
          vy = Math.max(vy, s.vy);
        }
        return { spin, vy };
      }, [b0.at, b0.lat]);
      let seen = false;
      for (const until = Date.now() + 1500; Date.now() < until && !seen; ) {
        const e = (await kart(c7.page, 'entities()')).find((q) => q.slot === 0);
        if (e && e.spin > 0) seen = true;
        else await sleep(30);
      }
      check('Sprengladung: Anna steht daneben, als sie hochgeht – sie wird geworfen, auch auf Bens Bildschirm', thrown.spin > 0 && seen, `Dreher ${thrown.spin} Ticks, bei Ben ${seen ? 'gesehen' : 'nicht gesehen'}`);
      // Geode: An der senkrechten Wand fährt Anna mit Gas und ohne Lenken geradeaus in ihrer Spur – die Kurve, die man an
      // der Wand nicht sieht, fährt das Band selbst (vorher wurde man dort nach außen an den Rand gedrückt).
      const wallAt = await h7.page.evaluate(() => {
        const k = window.__kart;
        const band = k.band(0, 0).bands[0];
        for (let m = band.at; m < band.at + band.length; m += 1) if (k.band(0, m).roll > 89.5) return m + 3;
        return -1;
      });
      if (wallAt > 0) {
        await kart(h7.page, `place(0, ${wallAt}, 0)`);
        await sleep(250);
        await h7.page.keyboard.down('ArrowUp');
        await sleep(1300);
        const w = await h7.page.evaluate(() => {
          const k = window.__kart;
          const s = k.authoritative(0);
          const m = s.seg * k.track().step;
          const a = k.spot(m, 0, 0);
          const r = k.spot(m, 1, 0);
          return { side: (s.x - a[0]) * (r[0] - a[0]) + (s.z - a[2]) * (r[2] - a[2]), v: Math.hypot(s.vx, s.vz), roll: k.band(0, m).roll, respawn: s.respawn };
        });
        await h7.page.keyboard.up('ArrowUp');
        check('Geode: An der Wand fährt Anna ohne Lenken geradeaus in ihrer Spur', Math.abs(w.side) < 0.8 && w.respawn === 0 && w.v > 8, `${w.side.toFixed(2)} m quer bei ${w.v.toFixed(1)} m/s (Verdrehung ${w.roll.toFixed(0)}°)`);
      } else check('Geode: An der Wand fährt Anna ohne Lenken geradeaus in ihrer Spur', false, 'keine senkrechte Wand gefunden');
    }
    await toLobby(h7.page);
    await c7.page.waitForSelector('#app[data-view="lobby"]', { timeout: 15000 });

    // Baumkronenpfad: Die Hängebrücken heben sich und pendeln quer nach der Rennzeit, die Tannenzapfen fallen im Takt – auf
    // beiden Bildschirmen gleich. Wer mitten auf einer Brücke steht, pendelt mit ihr. Zwei Abkürzungen mit Risiko: der Ast
    // ohne Geländer und der hohle Baumriese mit der Öffnung im Boden; im Teich wird getaucht.
    await pickTrack(h7.page, 21);
    await c7.page.waitForFunction(() => window.__kart.lobby().track === 21, null, { timeout: 5000 });
    await clickReady(c7.page);
    await h7.page.waitForFunction(() => !document.getElementById('btn-start').disabled, null, { timeout: 8000 });
    await clickStart(h7.page);
    await c7.page.waitForFunction(() => window.__kart.race() && window.__kart.race().phase === 1 && window.__kart.track().index === 21, null, { timeout: 30000 });
    let canopySame = true;
    let swings = 0;
    let coneDrops = 0;
    let lastSway = null;
    for (let sec = 1; sec < 13; sec += 0.5) {
      const [a, b] = await Promise.all([kart(h7.page, `canopy(${sec})`), kart(c7.page, `canopy(${sec})`)]);
      const key = (c) => c.bridges.map((x) => `${x.lift.toFixed(3)}/${x.sway.toFixed(3)}`).join() + '|' + c.cones.map((x) => (x.falling ? 1 : 0)).join('');
      if (key(a) !== key(b)) canopySame = false;
      const sw = a.bridges[0] ? a.bridges[0].sway : 0;
      if (lastSway !== null && Math.sign(sw) !== Math.sign(lastSway)) swings++;
      lastSway = sw;
      coneDrops += a.cones.filter((x) => x.falling).length;
    }
    const canopyInfo = await kart(h7.page, 'canopy()');
    check(
      'Baumkronenpfad: Hängebrücken pendeln und Tannenzapfen fallen nach der Rennzeit, auf beiden Bildschirmen gleich; zwei Abkürzungen mit Risiko, Teich',
      canopySame && swings >= 2 && coneDrops > 3 && canopyInfo.bridges.length >= 3 && canopyInfo.bridges.every((x) => x.arch) && canopyInfo.shortcuts.map((x) => x.kind).join() === 'risk,risk' && canopyInfo.shortcuts[1].gap > 6 && canopyInfo.under > 0,
      `${canopyInfo.bridges.length} Brücken (${canopyInfo.bridges.map((x) => x.length.toFixed(0) + ' m').join(', ')}), ${swings} Pendelwechsel der ersten in 12 s${canopySame ? '' : ', Bildschirme verschieden'} · ${canopyInfo.cones.length} Zapfen, ${coneDrops} Stichproben gefährlich · Öffnung im Stamm ${canopyInfo.shortcuts[1] ? canopyInfo.shortcuts[1].gap.toFixed(0) : '?'} m · unter Wasser ab ${canopyInfo.under.toFixed(0)} m`,
    );
    // Anna mitten auf die erste Brücke, ohne Gas und Lenkung: Sie pendelt mit der Brücke quer (und fällt nicht herunter).
    {
      const br = canopyInfo.bridges[0];
      const mid = br.at + br.length / 2;
      const r0 = await h7.page.evaluate((m) => {
        const k = window.__kart;
        k.place(0, m, 0, -1);
        const s = k.authoritative(0);
        return { x: s.x, z: s.z };
      }, mid);
      const lat = [];
      for (let n = 0; n < 14; n++) {
        await sleep(250);
        lat.push(
          await h7.page.evaluate(([x0, z0]) => {
            const k = window.__kart;
            const s = k.authoritative(0);
            return { d: Math.hypot(s.x - x0, s.z - z0), respawn: s.respawn };
          }, [r0.x, r0.z]),
        );
      }
      const moved = Math.max(...lat.map((q) => q.d));
      check('Hängebrücke: Anna steht mitten darauf und pendelt mit, ohne herunterzufallen', moved > 0.3 && lat.every((q) => q.respawn === 0), `größte Auslenkung ${moved.toFixed(2)} m`);
    }
    await toLobby(h7.page);
    await c7.page.waitForSelector('#app[data-view="lobby"]', { timeout: 15000 });

    // Dächerjagd: Die Straßenbahn fährt nach der Rennzeit (auf beiden Bildschirmen gleich), hält an der Haltestelle und ist
    // zwischendurch in der Remise. Zwei Abkürzungen: die Dachsprung-Kette ('risk', drei Lücken) und die Markthalle ('item');
    // Gleitflug vom Kirchturm, Tauchen im Kanal. Wer auf die Lücke der Dachsprung-Kette gesetzt wird, fällt in die Gasse.
    await pickTrack(h7.page, 22);
    await c7.page.waitForFunction(() => window.__kart.lobby().track === 22, null, { timeout: 5000 });
    await clickReady(c7.page);
    await h7.page.waitForFunction(() => !document.getElementById('btn-start').disabled, null, { timeout: 8000 });
    await clickStart(h7.page);
    await c7.page.waitForFunction(() => window.__kart.race() && window.__kart.race().phase === 1 && window.__kart.track().index === 22, null, { timeout: 30000 });
    {
      let same = true;
      let halted = 0;
      let away = 0;
      let moving = 0;
      for (let sec = 1; sec < 40; sec += 0.75) {
        const [a, b] = await Promise.all([kart(h7.page, `altstadt(${sec})`), kart(c7.page, `altstadt(${sec})`)]);
        const key = (c) => c.trams.map((x) => `${x.present ? 1 : 0}/${x.at.toFixed(2)}/${x.speed.toFixed(2)}`).join();
        if (key(a) !== key(b)) same = false;
        for (const x of a.trams) {
          if (!x.present) away++;
          else if (x.speed < 0.05) halted++;
          else moving++;
        }
      }
      const info = await kart(h7.page, 'altstadt()');
      check(
        'Dächerjagd: Straßenbahn nach Fahrplan, auf beiden Bildschirmen gleich; Dachsprung-Kette und Markthalle, Gleitflug, Kanal',
        same && halted > 0 && moving > halted && away > 0 && info.shortcuts.map((x) => x.kind).join() === 'risk,item' && info.shortcuts[0].gaps === 3 && info.glide > 100 && info.under > 0,
        `${info.trams.length} Züge: Stichproben unterwegs ${moving}, hält ${halted}, in der Remise ${away}${same ? '' : ', Bildschirme verschieden'} · Lücken der Dachsprung-Kette ${info.shortcuts[0] ? info.shortcuts[0].gaps : '?'} · Gleitflug ${info.glide.toFixed(0)} m · unter Wasser ab ${info.under.toFixed(0)} m`,
      );
      // Anna mitten auf die erste Lücke der Dachsprung-Kette, ohne Tempo: Sie fällt in die Gasse und wird vor dem Sprung neu aufgesetzt.
      const fell = await h7.page.evaluate(async () => {
        const k = window.__kart;
        const b = k.altstadt().shortcuts[0];
        k.place(0, b.gapAt, 0, 0, 0);
        let worst = 0;
        for (let n = 0; n < 40; n++) {
          await new Promise((r) => setTimeout(r, 100));
          const s = k.authoritative(0);
          worst = Math.max(worst, s.respawn);
        }
        return worst;
      });
      check('Dachsprung-Kette: Wer ohne Tempo in eine Lücke rollt, fällt in die Gasse und wird neu aufgesetzt', fell > 0, `Neuaufsetzen ${fell} Ticks`);
    }
    await toLobby(h7.page);
    await c7.page.waitForSelector('#app[data-view="lobby"]', { timeout: 15000 });

    // Startrampe: Alle 40 s ein Start – der Starttakt, das Tor des Flammengrabens und der Raupentransporter mit der Schranke
    // am Transporterdach folgen der Rennzeit, auf beiden Bildschirmen gleich. Beim Start schiebt der Abgasstoß, wer neben der
    // Flammenzone steht, zur Seite – und wer in ihr steht, wird geworfen; beides sieht auch Ben.
    const RAMPE = 23;
    await pickTrack(h7.page, RAMPE);
    await c7.page.waitForFunction((k) => window.__kart.lobby().track === k, RAMPE, { timeout: 5000 });
    await clickReady(c7.page);
    await h7.page.waitForFunction(() => !document.getElementById('btn-start').disabled, null, { timeout: 8000 });
    await clickStart(h7.page);
    await c7.page.waitForFunction((k) => window.__kart.race() && window.__kart.race().phase === 1 && window.__kart.track().index === k, RAMPE, { timeout: 30000 });
    {
      let rampeSame = true;
      const counts = { trenchOpen: 0, trenchShut: 0, crawlerOpen: 0, crawlerShut: 0, flame: 0 };
      let crawlerMin = Infinity;
      let crawlerMax = -Infinity;
      for (let sec = 1; sec < 61; sec += 0.5) {
        const [a, b] = await Promise.all([kart(h7.page, `rampe(${sec})`), kart(c7.page, `rampe(${sec})`)]);
        const key = (r) => `${r.cycle.toFixed(3)}|${r.flame}|${r.gust.toFixed(3)}|${r.trenchShut}|${r.crawler.toFixed(3)}|${r.crawlerShut}`;
        if (key(a) !== key(b)) rampeSame = false;
        if (a.trenchShut) counts.trenchShut++;
        else counts.trenchOpen++;
        if (a.crawlerShut) counts.crawlerShut++;
        else counts.crawlerOpen++;
        if (a.flame) counts.flame++;
        crawlerMin = Math.min(crawlerMin, a.crawler);
        crawlerMax = Math.max(crawlerMax, a.crawler);
      }
      const info = await kart(h7.page, 'rampe()');
      check(
        'Startrampe: Starttakt (alle 40 s), Tor des Flammengrabens und Raupentransporter mit Schranke nach der Rennzeit – auf beiden Bildschirmen gleich',
        rampeSame && info.period === 40 && counts.flame >= 2 && counts.trenchOpen > 20 && counts.trenchShut > 20 && counts.crawlerOpen > 20 && counts.crawlerShut > 20 && crawlerMin < 0.5 && crawlerMax > info.crawlerLength - 0.5 && info.shortcuts.join() === 'window,train',
        `Takt ${info.period} s · Graben ${counts.trenchOpen} offen / ${counts.trenchShut} zu · Schranke ${counts.crawlerOpen} offen / ${counts.crawlerShut} zu · Transporter ${crawlerMin.toFixed(1)}–${crawlerMax.toFixed(1)} m · ${counts.flame} Stichproben mit Feuer${rampeSame ? '' : ', Bildschirme verschieden'}`,
      );
      // Abgasstoß: Die Rennzeit springt kurz vor einen Start; Anna steht rechts neben der Flammenzone, bis es losgeht – dann
      // schiebt der Stoß sie nach rechts (zum Strand hin), auf beiden Bildschirmen.
      const pushM = info.push.at + info.push.length * 0.8;
      await kart(h7.page, `clock(${20 + info.period - 1.6})`);
      const pushed = await h7.page.evaluate(async ([m, period]) => {
        const k = window.__kart;
        const a = k.spot(m, 0, 0);
        const r = k.spot(m, 1, 0);
        const rx = r[0] - a[0];
        const rz = r[2] - a[2];
        let launched = false;
        for (let n = 0; n < 400 && !launched; n++) {
          k.place(0, m, 2, -1);
          await new Promise((res) => setTimeout(res, 16));
          const c = k.rampe();
          launched = c.cycle < 1 && c.gust > 0;
        }
        const s0 = k.authoritative(0);
        await new Promise((res) => setTimeout(res, 1300));
        const s1 = k.authoritative(0);
        return { launched, side: (s1.x - s0.x) * rx + (s1.z - s0.z) * rz, x0: s0.x, z0: s0.z, rx, rz, period };
      }, [pushM, info.period]);
      let benSide = 0;
      for (const until = Date.now() + 1500; Date.now() < until; ) {
        const e = (await kart(c7.page, 'entities()')).find((q) => q.slot === 0);
        if (e) benSide = Math.max(benSide, (e.x - pushed.x0) * pushed.rx + (e.z - pushed.z0) * pushed.rz);
        await sleep(60);
      }
      check('Abgasstoß: beim Start schiebt er Anna neben der Flammenzone zur Seite – auch auf Bens Bildschirm', pushed.launched && pushed.side > 1 && benSide > 0.6, `${pushed.side.toFixed(2)} m bei Anna, ${benSide.toFixed(2)} m bei Ben${pushed.launched ? '' : ', kein Start erlebt'}`);
      // Abgasstrahl: Anna steht in der Flammenzone, als die nächste Rakete abhebt – sie wird geworfen, auch auf Bens Bildschirm.
      await kart(h7.page, `clock(${20 + 2 * info.period - 1.6})`);
      const burnt = await h7.page.evaluate(async ([at, lat]) => {
        const k = window.__kart;
        let spin = 0;
        for (let n = 0; n < 300 && spin === 0; n++) {
          k.place(0, at, lat);
          await new Promise((r) => setTimeout(r, 16));
          spin = k.authoritative(0).spin;
        }
        return { spin };
      }, [info.zone.at, info.zone.lat]);
      let seenBurn = false;
      for (const until = Date.now() + 1500; Date.now() < until && !seenBurn; ) {
        const e = (await kart(c7.page, 'entities()')).find((q) => q.slot === 0);
        if (e && e.spin > 0) seenBurn = true;
        else await sleep(30);
      }
      check('Abgasstrahl: Anna steht in der Flammenzone, als die Rakete abhebt – sie wird geworfen, auch auf Bens Bildschirm', burnt.spin > 0 && seenBurn, `Dreher ${burnt.spin} Ticks, bei Ben ${seenBurn ? 'gesehen' : 'nicht gesehen'}`);
    }
    await toLobby(h7.page);
    await c7.page.waitForSelector('#app[data-view="lobby"]', { timeout: 15000 });

    // Kippbrett: Das Brett kippt im festen Takt (6° nach Süden, 6° nach Norden) – Neigung, Ansage und die Kugeln folgen der
    // Rennzeit, auf beiden Bildschirmen gleich. Wer quer zur Achse auf dem gekippten Brett steht, rutscht zur tiefen Seite.
    const KIPP = trackIndex('KIPPBRETT');
    await pickTrack(h7.page, KIPP);
    await c7.page.waitForFunction((k) => window.__kart.lobby().track === k, KIPP, { timeout: 5000 });
    await clickReady(c7.page);
    await h7.page.waitForFunction(() => !document.getElementById('btn-start').disabled, null, { timeout: 8000 });
    await clickStart(h7.page);
    await c7.page.waitForFunction((k) => window.__kart.race() && window.__kart.race().phase === 1 && window.__kart.track().index === k, KIPP, { timeout: 30000 });
    {
      let same = true;
      let south = 0;
      let north = 0;
      let turning = 0;
      let warned = 0;
      const ballSpan = [Infinity, -Infinity];
      for (let sec = 0.5; sec < 41; sec += 0.5) {
        const [a, b] = await Promise.all([kart(h7.page, `kippbrett(${sec})`), kart(c7.page, `kippbrett(${sec})`)]);
        if (JSON.stringify(a) !== JSON.stringify(b)) same = false;
        if (a.degrees > 5.9) south++;
        if (a.degrees < -5.9) north++;
        if (a.turning > 0) turning++;
        if (a.warning > 0) warned++;
        ballSpan[0] = Math.min(ballSpan[0], a.balls[2].u);
        ballSpan[1] = Math.max(ballSpan[1], a.balls[2].u);
      }
      const info = await kart(h7.page, 'kippbrett()');
      check(
        'Kippbrett: Neigung, Ansage und Kugeln folgen der Rennzeit – auf beiden Bildschirmen gleich',
        same && south > 20 && north > 20 && turning > 10 && warned > 6 && ballSpan[0] === 0 && ballSpan[1] === 1 && info.period === 20 && info.shortcuts.join() === 'risk,',
        `Takt ${info.period} s · Süden tief ${south}, Norden tief ${north}, dreht ${turning}, Ansage ${warned} Stichproben · Kugel im Ostgang ${ballSpan[0]}–${ballSpan[1]}${same ? '' : ', Bildschirme verschieden'}`,
      );
      // Hangabtrieb: Die Rennzeit springt mitten in eine Ruhelage – „Süden tief“ liegt von 16 bis 22,5 s, „Norden tief“ von 6
      // bis 12,5 s –, Anna steht still im Nordgang (der quer zur Achse liegt): Sie rutscht nach rechts (Süden) bzw. nach
      // links (Norden), auf beiden Bildschirmen. Uhr stellen, Aufsetzen und Messen geschehen in einem Zug im Browser, und
      // die Ruhelage lässt über 5 s Luft: Ohne Grafikkarte und unter Last vergehen zwischen zwei Aufrufen leicht Sekunden
      // Rennzeit – sonst misst die Prüfung womöglich ein Brett, das schon kippt. Mitgemessen: Rennzeit und Neigung.
      const slide = (sec) =>
        h7.page.evaluate(async (sec) => {
          const k = window.__kart;
          // (mitten im Nordgang, zwischen den beiden Querkugeln)
          const m = 575;
          const a = k.spot(m, 0, 0);
          const r = k.spot(m, 1, 0);
          const rx = r[0] - a[0];
          const rz = r[2] - a[2];
          k.clock(sec);
          for (let n = 0; n < 4; n++) {
            k.place(0, m, 0, -1);
            await new Promise((res) => setTimeout(res, 16));
          }
          const s0 = k.authoritative(0);
          const b0 = k.kippbrett();
          await new Promise((res) => setTimeout(res, 900));
          const s1 = k.authoritative(0);
          const b1 = k.kippbrett();
          return {
            side: (s1.x - s0.x) * rx + (s1.z - s0.z) * rz,
            x0: s0.x,
            z0: s0.z,
            rx,
            rz,
            from: b0.time / 60,
            to: b1.time / 60,
            // (die schwächere Neigung des Messfensters – 0, wenn das Brett dazwischen die Seite gewechselt hat)
            degrees: Math.sign(b0.degrees) === Math.sign(b1.degrees) ? Math.sign(b0.degrees) * Math.min(Math.abs(b0.degrees), Math.abs(b1.degrees)) : 0,
          };
        }, sec);
      // (Die Rennzeit lässt sich erst stellen, wenn das Rennen läuft – nicht im Countdown.)
      await h7.page.waitForFunction(() => window.__kart.race().time > 30, null, { timeout: 30000 });
      const toSouth = await slide(17);
      let benSouth = 0;
      for (const until = Date.now() + 1200; Date.now() < until; ) {
        const e = (await kart(c7.page, 'entities()')).find((q) => q.slot === 0);
        if (e) benSouth = Math.max(benSouth, (e.x - toSouth.x0) * toSouth.rx + (e.z - toSouth.z0) * toSouth.rz);
        await sleep(60);
      }
      const toNorth = await slide(7);
      const span = (q) => `${q.from.toFixed(1)}–${q.to.toFixed(1)} s, ${q.degrees.toFixed(1)}°`;
      check(
        'Hangabtrieb: Auf dem gekippten Brett rutscht Anna zur tiefen Seite (Süden bzw. Norden) – auch auf Bens Bildschirm',
        toSouth.degrees > 5.9 && toNorth.degrees < -5.9 && toSouth.side > 0.8 && toNorth.side < -0.8 && benSouth > 0.5,
        `${toSouth.side.toFixed(2)} m nach Süden (${span(toSouth)}), ${(-toNorth.side).toFixed(2)} m nach Norden (${span(toNorth)}), bei Ben ${benSouth.toFixed(2)} m`,
      );
    }
    await toLobby(h7.page);
    await h7.ctx.close();
    await c7.ctx.close();
    // Der Browser räumt die fünfundzwanzig großen Welten noch auf; das soll nicht in die Zeitmessung des nächsten Abschnitts laufen.
    await sleep(10000);
  }

  if (wants('cup')) {
    // === Turnier =============================================================
    section('Turnier: Auslosung auf zwei Bildschirmen, Sterne je Platz, Gesamtsieg');
    // (Mit Los und Spiegeln wie im echten Spiel.)
    const hc = await openScreen('hostT', '&laps=1&grid=los');
    const codeT = await createLobby(hc, 'Anna');
    const cc = await openScreen('clientT', '&laps=1');
    await joinLobby(cc, 'Ben', codeT);
    await cc.page.waitForSelector('#app[data-view="lobby"]', { timeout: 20000 });
    await lobbyStep(hc.page, 3);
    await hc.page.click('#mode button[data-mode="cup"]');
    await hc.page.click('#cup-size button[data-races="3"]');
    await cc.page.waitForFunction(() => window.__kart.lobby().cupRaces === 3, null, { timeout: 5000 });
    check('Turnier über 3 Rennen kommt beim Mitspieler an', true);
    check('Im Turnier wird die Strecke nicht gewählt, sondern gelost', /Lostopf/.test(await cc.page.textContent('#track-head')) && (await hc.page.locator('.track-card').first().isDisabled()));
    check('Start-Knopf heißt „Turnier starten“', /Turnier starten/i.test(await hc.page.textContent('#btn-start')), await hc.page.textContent('#btn-start'));
    await clickReady(cc.page);
    await hc.page.waitForFunction(() => !document.getElementById('btn-start').disabled, null, { timeout: 8000 });
    for (const s of [hc, cc]) await s.page.setViewportSize({ width: 480, height: 300 });

    const tracks = [];
    const drawInfo = (s) => s.page.evaluate(() => { const c = window.__kart.lobby().cup; return c && c.draw ? { id: c.draw.id, pick: c.draw.strip[c.draw.stop], strip: c.draw.strip.join(','), done: c.done } : null; });
    // Drei Rennen: je Auslosung auf beiden Bildschirmen, dann Rennen, das der Test sofort beendet.
    const orders = [[1, 0], [0, 1], [1, 0]];
    for (let race = 0; race < 3; race++) {
      if (race === 0) await clickStart(hc.page);
      else await hc.page.click('#btn-next');
      await hc.page.waitForSelector('#draw:not([hidden])', { timeout: 8000 });
      await cc.page.waitForSelector('#draw:not([hidden])', { timeout: 8000 });
      const [dh, dc] = await Promise.all([drawInfo(hc), drawInfo(cc)]);
      if (race === 0) {
        check('Auslosung erscheint auf beiden Bildschirmen mit demselben Streifen', !!dh && !!dc && dh.strip === dc.strip && dh.pick === dc.pick, dh ? `Strecke ${dh.pick}` : 'keine Auslosung');
        check('Überschrift nennt das Rennen', /Rennen 1 von 3/.test(await cc.page.textContent('#draw-eyebrow')), await cc.page.textContent('#draw-eyebrow'));
      }
      await cc.page.waitForSelector('#draw[data-state="stopped"]', { timeout: 15000 });
      const name = await cc.page.textContent('#draw-title');
      await cc.page.waitForSelector('#app[data-view="game"]', { timeout: 30000 });
      await hc.page.waitForSelector('#app[data-view="game"]', { timeout: 30000 });
      const [th, tc] = await Promise.all([kart(hc.page, 'track()'), kart(cc.page, 'track()')]);
      tracks.push(th.index);
      if (race > 0) {
        // Gespiegelte Startaufstellung: Wer im Vorrennen Letzter war, startet vorn, der Sieger ganz hinten.
        const prevStars = (await kart(hc.page, 'lobby()')).cup.last;
        const want = [0, 1, 2, 3].sort((a, b) => prevStars[a] - prevStars[b]);
        const grid = (await kart(hc.page, 'standings()')).map((st) => st.slot);
        check(`Rennen ${race + 1}: Startaufstellung gespiegelt (Letzter vorn, Sieger hinten)`, grid.join() === want.join(), `vorn→hinten ${grid.join(', ')}, Sterne im Vorrennen ${prevStars.join(', ')}`);
      }
      if (race === 0) {
        check('Der Streifen bleibt auf der ausgelosten Strecke stehen, und genau die wird gefahren', !!dh && th.index === dh.pick && tc.index === dh.pick && name === th.name, `${name} / ${th.name}`);
        check('Die Auslosung ist weg, sobald das Rennen beginnt', !(await hc.page.isVisible('#draw')) && !(await cc.page.isVisible('#draw')));
      }
      await hc.page.waitForFunction(() => window.__kart.race().phase === 1, null, { timeout: 40000 });
      await kart(hc.page, `finish(${JSON.stringify(orders[race])})`);
      await hc.page.waitForSelector('#results:not([hidden])', { timeout: 15000 });
      await cc.page.waitForSelector('#results-cup:not([hidden])', { timeout: 15000 });
      if (race === 0) {
        // Ben (Platz 1 im Rennen) lässt drei hinter sich, Anna zwei.
        const cup = (await kart(hc.page, 'lobby()')).cup;
        check('Sterne nach dem ersten Rennen: 3 für den Sieger, 2 für den Zweiten', cup.done === 1 && cup.stars[1] === 3 && cup.stars[0] === 2 && cup.stars[2] + cup.stars[3] === 1, JSON.stringify(cup.stars));
        await cc.page.waitForFunction(() => /\+3/.test(document.querySelector('#results-list .result .result-gain')?.textContent || ''), null, { timeout: 8000 });
        check('Der Mitspieler sieht seine Sterne im Zieleinlauf und den Gesamtstand', /Ben/.test(await cc.page.locator('#results-cup-list .cup-line').first().textContent()), await cc.page.locator('#results-cup-list .cup-line').first().textContent());
        check('Nur der Host hat „Nächstes Rennen“', (await hc.page.isVisible('#btn-next')) && !(await cc.page.isVisible('#btn-next')) && !(await hc.page.isVisible('#btn-again')));
      }
    }
    check('Drei Rennen, keine Strecke zweimal', new Set(tracks).size === 3, tracks.join(', '));
    const end = (await kart(hc.page, 'lobby()')).cup;
    // Ben: 3 + 2 + 3 = 8, Anna: 2 + 3 + 2 = 7; zusammen mit der KI sind es je Rennen 6 Sterne.
    check('Endstand: Ben 8, Anna 7, insgesamt 18 Sterne', end.done === 3 && end.stars[1] === 8 && end.stars[0] === 7 && end.stars.reduce((a, b) => a + b, 0) === 18, JSON.stringify(end.stars));
    await cc.page.waitForFunction(() => /Turniersieg: Ben/.test(document.getElementById('results-cup-title').textContent || ''), null, { timeout: 8000 });
    check('Beide Bildschirme nennen den Turniersieger', /Turniersieg: Ben/.test(await hc.page.textContent('#results-cup-title')), await hc.page.textContent('#results-cup-title'));
    check('Nach dem letzten Rennen gibt es kein „Nächstes Rennen“ mehr', !(await hc.page.isVisible('#btn-next')));
    await hc.page.click('#btn-lobby');
    await cc.page.waitForSelector('#app[data-view="lobby"]', { timeout: 8000 });
    check('Zurück in der Lobby steht der Endstand', (await cc.page.isVisible('#cup-panel')) && /Turniersieg: Ben/.test(await cc.page.textContent('#cup-title')), await cc.page.textContent('#cup-title'));
    // Neuladen des Hosts: der Stand bleibt erhalten.
    await hc.page.reload();
    await hc.page.waitForSelector('#app[data-view="lobby"]', { timeout: 20000 });
    const kept = (await kart(hc.page, 'lobby()')).cup;
    check('Der Turnierstand übersteht ein Neuladen des Hosts', !!kept && kept.done === 3 && kept.stars[1] === 8, JSON.stringify(kept && kept.stars));
    check('Nach dem Neuladen steht der Host mit dem Turnierstand gleich im Schritt „Start“', (await hc.page.getAttribute('.view-lobby', 'data-step')) === '3');
    await lobbyStep(hc.page, 3);
    await hc.page.click('#btn-cup-end');
    await hc.page.waitForFunction(() => window.__kart.lobby().cup === null, null, { timeout: 5000 });
    check('„Stand ausblenden“ räumt das beendete Turnier weg', !(await hc.page.isVisible('#cup-panel')));
    await hc.ctx.close();
    await cc.ctx.close();
  }

  if (wants('special')) {
    // === Spezialrunde ========================================================
    section('Spezialrunde: goldene Auslosung, Abstimmung auf zwei Bildschirmen, Modifikation im Rennen');
    // (?spezial=1: schon das erste Turnierrennen ist die Spezialrunde.)
    const hs = await openScreen('hostS', '&laps=1&spezial=1');
    const codeS = await createLobby(hs, 'Anna');
    const cs = await openScreen('clientS', '&laps=1');
    await joinLobby(cs, 'Ben', codeS);
    await cs.page.waitForSelector('#app[data-view="lobby"]', { timeout: 20000 });
    await lobbyStep(hs.page, 3);
    await hs.page.click('#mode button[data-mode="cup"]');
    await hs.page.click('#cup-size button[data-races="3"]');
    await clickReady(cs.page);
    await hs.page.waitForFunction(() => !document.getElementById('btn-start').disabled, null, { timeout: 8000 });
    await clickStart(hs.page);
    await cs.page.waitForSelector('#draw:not([hidden])', { timeout: 8000 });
    check('Die Auslosung der Spezialrunde ist golden – auch beim Mitspieler', (await cs.page.getAttribute('#draw', 'data-special')) === 'true' && /Spezialrunde/.test(await cs.page.textContent('#draw-eyebrow')), await cs.page.textContent('#draw-eyebrow'));
    await Promise.all([hs.page.waitForSelector('#vote:not([hidden])', { timeout: 20000 }), cs.page.waitForSelector('#vote:not([hidden])', { timeout: 20000 })]);
    const optsH = await hs.page.$$eval('.vote-card .vote-name', (els) => els.map((e) => e.textContent));
    const optsC = await cs.page.$$eval('.vote-card .vote-name', (els) => els.map((e) => e.textContent));
    check('Beide Bildschirme zeigen dieselben fünf Modifikationen', optsH.length === 5 && optsH.join() === optsC.join(), optsH.join(', '));
    // Ben tippt Karte 2, Anna wählt mit der Tastatur Karte 2 (Taste 2): einstimmig.
    await cs.page.click('.vote-card[data-index="1"]');
    await hs.page.keyboard.press('Digit2');
    await hs.page.waitForFunction(() => window.__kart.lobby().cup.vote && window.__kart.lobby().cup.vote.pick >= 0, null, { timeout: 5000 });
    const voteS = (await kart(hs.page, 'lobby()')).cup.vote;
    check('Haben alle gewählt, steht das Ergebnis sofort fest', voteS.pick === 1 && voteS.votes[0] === 1 && voteS.votes[1] === 1, JSON.stringify(voteS.votes));
    await cs.page.waitForSelector('#vote[data-state="picked"]', { timeout: 5000 });
    check('Der Mitspieler sieht die gewählte Karte', (await cs.page.textContent('#vote-title')) === optsH[1], await cs.page.textContent('#vote-title'));
    await Promise.all([hs.page.waitForSelector('#app[data-view="game"]', { timeout: 15000 }), cs.page.waitForSelector('#app[data-view="game"]', { timeout: 15000 })]);
    await hs.page.waitForFunction(() => window.__kart.race().phase === 1, null, { timeout: 40000 });
    await cs.page.waitForFunction(() => window.__kart.race() && window.__kart.race().mod > 0, null, { timeout: 10000 });
    const [mh, mc] = await Promise.all([kart(hs.page, 'race().mod'), kart(cs.page, 'race().mod')]);
    check('Im Rennen gilt die gewählte Modifikation auf beiden Bildschirmen', mh === voteS.options[1] && mc === mh, `Nummer ${mh} / ${mc}`);
    check('Die Plakette oben nennt sie', (await cs.page.isVisible('#rh-mod')) && (await cs.page.textContent('#rh-mod-name')) === optsH[1], await cs.page.textContent('#rh-mod-name'));
    await kart(hs.page, 'finish([1, 0])');
    await hs.page.waitForSelector('#results:not([hidden])', { timeout: 15000 });
    const after = (await kart(hs.page, 'lobby()')).cup;
    check('Nach der Wertung ist die Modifikation weg (nur dieses Rennen)', after.done === 1 && after.mod === 0 && after.vote === null);
    await hs.ctx.close();
    await cs.ctx.close();
  }

  if (wants('netsim')) {
    // === Schlechte Leitung ===================================================
    section('Simulierte schlechte Leitung: 80 ms + 25 ms Jitter + 5 % Verlust je Richtung');
    const q = '&lag=80&jitter=25&loss=5&auto=1&laps=1';
    const h3 = await openScreen('host3', q);
    const code3 = await createLobby(h3, 'Anna');
    const c3 = await openScreen('client3', q);
    await joinLobby(c3, 'Ben', code3);
    await c3.page.waitForSelector('#app[data-view="lobby"]', { timeout: 20000 });
    await clickReady(c3.page);
    await h3.page.waitForFunction(() => !document.getElementById('btn-start').disabled, null, { timeout: 8000 });
    for (const s of [h3, c3]) await s.page.setViewportSize({ width: 240, height: 150 });
    await clickStart(h3.page);
    await c3.page.waitForSelector('#app[data-view="game"]', { timeout: 25000 });
    await c3.page.waitForFunction(() => window.__kart.entities().length === 4, null, { timeout: 8000 });
    await sleep(1500);
    // Die Umlaufzeit ist ein geglätteter Messwert: hing die Testmaschine beim Aufbau der Welt, braucht er ein paar Sekunden, bis er stimmt.
    let link = await kart(c3.page, 'hostLink()');
    const rttFirst = link.rtt;
    for (const rttUntil = Date.now() + 6000; !(link.rtt > 150 && link.rtt < 280) && Date.now() < rttUntil; ) {
      await sleep(500);
      link = await kart(c3.page, 'hostLink()');
    }
    check('Gemessene Umlaufzeit passt zur Simulation (≈ 160–260 ms)', link.rtt > 150 && link.rtt < 280, `${link.rtt.toFixed(0)} ms${rttFirst > 280 ? ` (zuerst ${rttFirst.toFixed(0)} ms – Testmaschine hing)` : ''}`);
    // Hängt der Host kurz (hier: die Testmaschine), geht seine Rennuhr nach; der Mitspieler übernimmt sie binnen anderthalb Sekunden.
    let goDiff = 9;
    let goFirst = -1;
    const goUntil = Date.now() + 3000;
    do {
      const [raceH, raceC] = await Promise.all([raceNow(h3.page), raceNow(c3.page)]);
      goDiff = Math.abs(raceH.goAt - raceC.goAt);
      if (goFirst < 0) goFirst = goDiff;
      if (goDiff >= 0.2) await sleep(250);
    } while (goDiff >= 0.2 && Date.now() < goUntil);
    check('Countdown trotz Verzögerung nahezu gleichzeitig (< 0,2 s)', goDiff < 0.2, `${goDiff.toFixed(3)} s${goFirst >= 0.2 ? ` (zuerst ${goFirst.toFixed(3)} s – Host hing, Uhr nachgeführt)` : ''}`);
    await h3.page.waitForFunction(() => window.__kart.race().phase === 1, null, { timeout: 10000 });
    const peaks = [];
    let pendingMax = 0;
    for (let i = 0; i < 40; i++) {
      await sleep(500);
      const s = await kart(c3.page, 'clientStats()');
      if (!s) break;
      peaks.push(s.peak);
      pendingMax = Math.max(pendingMax, s.pending);
      if ((await kart(h3.page, 'race()')).phase === 2) break;
    }
    peaks.sort((a, b) => a - b);
    const median = peaks[Math.floor(peaks.length / 2)];
    check('Eigenes Kart reagiert trotz Latenz sofort (Vorhersage aktiv)', pendingMax >= 8, `bis zu ${pendingMax} unbestätigte Eingaben`);
    check('Korrekturen im Normalfall klein (Median der Sekunden-Spitzen < 30 cm)', median < 0.3, `Median ${(median * 100).toFixed(1)} cm, größte ${(peaks[peaks.length - 1] * 100).toFixed(0)} cm`);
    await h3.page.waitForFunction(() => window.__kart.race().phase === 2, null, { timeout: 90000 });
    const st = await kart(h3.page, 'standings()');
    check('Ben kommt auch über die schlechte Leitung ins Ziel', st.find((s) => s.slot === 1).finished);
    await h3.ctx.close();
    await c3.ctx.close();
  }

  await browser.close();
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length} von ${results.length} Prüfungen bestanden.`);
  if (failed.length) {
    console.log('Fehlgeschlagen:\n' + failed.map((f) => '  - ' + f.name).join('\n'));
    process.exit(1);
  }
}

/**
 * Nur mit DIAG=1: hält nach einem Abbruch jede offene Seite im Debugger an und nennt, wo ihr
 * JavaScript gerade steht – so zeigt sich, ob eine Seite in einer Schleife festhängt.
 */
async function whereAreThePages() {
  for (const ctx of browser?.contexts() ?? []) {
    for (const page of ctx.pages()) {
      try {
        const cdp = await ctx.newCDPSession(page);
        const paused = new Promise((resolve) => cdp.once('Debugger.paused', resolve));
        await cdp.send('Debugger.enable');
        await cdp.send('Debugger.pause');
        const hit = await Promise.race([paused, sleep(4000).then(() => null)]);
        const where = hit ? hit.callFrames.slice(0, 14).map((f) => `${f.functionName || '(anonym)'} @${f.url.split('/').pop()}:${f.location.lineNumber + 1}:${f.location.columnNumber + 1}`) : ['hält nicht an (kein JavaScript unterwegs oder Seite blockiert)'];
        console.log(`   [diag] ${page.url().slice(0, 90)}\n      ` + where.join('\n      '));
        if (hit) await cdp.send('Debugger.resume').catch(() => {});
        await cdp.send('Debugger.disable').catch(() => {});
        // Zustand der Seite, falls sie noch antwortet
        const state = await Promise.race([
          page.evaluate(() => {
            const k = window.__kart;
            const el = document.getElementById('app');
            return JSON.stringify({ role: k && k.role ? k.role() : null, clientStatus: k && k.clientStatus ? k.clientStatus() : null, lobby: k && k.lobby ? (() => { try { const l = k.lobby(); return l ? { phase: l.phase, players: l.players.map((p) => [p.slot, p.name, p.online]) } : null; } catch (e) { return String(e); } })() : null, view: el && el.dataset.view, race: k && k.race ? k.race() : null, scene: k && k.scene ? k.scene() : null, start: !!document.getElementById('btn-start'), modal: document.getElementById('modal') ? !document.getElementById('modal').hidden : null, modalTitle: document.getElementById('modal-title') ? document.getElementById('modal-title').textContent : null, modalText: document.getElementById('modal-body') ? document.getElementById('modal-body').textContent.slice(0, 200) : null });
          }),
          sleep(5000).then(() => 'antwortet nicht binnen 5 s'),
        ]).catch((err) => 'Fehler: ' + err.message);
        console.log('      Zustand: ' + state);
        if (process.env.DIAG_SHOTS) await Promise.race([page.screenshot({ path: `${process.env.DIAG_SHOTS}/diag-${Date.now()}.png` }), sleep(6000)]).catch(() => {});
      } catch (err) {
        console.log(`   [diag] ${page.url().slice(0, 90)}: ${err.message}`);
      }
    }
  }
}

main().catch(async (e) => {
  console.error('\nABBRUCH:', e.message);
  const failed = results.filter((r) => !r.ok);
  console.log(`${results.length - failed.length} von ${results.length} Prüfungen bis zum Abbruch bestanden.`);
  if (process.env.DIAG) await whereAreThePages();
  try {
    await browser?.close();
  } catch {
    /* egal */
  }
  process.exit(1);
});
