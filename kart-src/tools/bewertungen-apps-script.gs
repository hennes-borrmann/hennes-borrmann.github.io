// Schräglage – Streckenbewertungen in einer Google-Tabelle sammeln.
//
// Einrichtung (einmalig, ca. 3 Minuten; ausführlich im README unter „Streckenbewertungen“):
//   1. Neue Google-Tabelle anlegen, z. B. „Schräglage Bewertungen“.
//   2. Erweiterungen → Apps Script. Den Inhalt dieser Datei hineinkopieren (alles ersetzen), speichern.
//   3. Oben „Bereitstellen“ → „Neue Bereitstellung“ → Typ „Web-App“:
//        Ausführen als: Ich      Zugriff: Jeder
//      → Bereitstellen, Zugriff erlauben, die Web-App-URL (endet auf /exec) kopieren.
//   4. Die URL in kart/net-config.json bei "feedbackUrl" eintragen (direkt auf GitHub bearbeiten genügt, kein Build nötig).
//
// Das Spiel schickt je Bewertung ein JSON (siehe src/screen/feedback.ts). Das Script schreibt es als Zeile in das Blatt
// „Bewertungen“ und hält das Blatt „Übersicht“ aktuell: je Strecke Zahl der Daumen hoch / quer / runter, Anteil „hoch“
// und ein Wert von −100 (alle runter) bis +100 (alle hoch). Nach dem Wert sortiert sieht man sofort, welche Strecken
// gut ankommen und welche überarbeitet oder ersetzt werden sollten.
//
// Neue Fassung des Scripts? Nach dem Speichern: Bereitstellen → Bereitstellungen verwalten → Bearbeiten (Stift) →
// Version „Neue Version“ → Bereitstellen. Die URL bleibt dieselbe.

const SHEET = 'Bewertungen';
const SUMMARY = 'Übersicht';
const HEAD = ['Zeit', 'Strecke', 'Streckenname', 'Daumen', 'Wert', 'Platz', 'Menschen', 'KI', 'Runden', 'Turnier', 'Version', 'Gerät'];
const THUMBS = { '-1': 'runter', '0': 'geht so', '1': 'hoch' };

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const d = JSON.parse(e.postData.contents);
    const rating = Number(d.rating);
    if (![-1, 0, 1].includes(rating)) throw new Error('rating');
    if (!/^[a-z0-9_-]{1,32}$/.test(String(d.track))) throw new Error('track');
    const text = (v, n) => String(v == null ? '' : v).slice(0, n);
    const num = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(Number(v) || 0)));
    const sheet = sheetWithHead();
    sheet.appendRow([
      new Date(),
      text(d.track, 32),
      text(d.trackName, 40),
      THUMBS[String(rating)],
      rating,
      num(d.place, 0, 8),
      num(d.humans, 0, 8),
      num(d.bots, 0, 8),
      num(d.laps, 0, 9),
      d.cup === true ? 'ja' : 'nein',
      text(d.build, 20),
      text(d.device, 16),
    ]);
    summary();
    return ContentService.createTextOutput('ok');
  } catch (err) {
    return ContentService.createTextOutput('fehler: ' + err.message);
  } finally {
    lock.releaseLock();
  }
}

/** Zum Ausprobieren im Browser (die /exec-URL öffnen): zeigt, ob das Script erreichbar ist. */
function doGet() {
  return ContentService.createTextOutput('Schräglage-Bewertungen: bereit.');
}

function sheetWithHead() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET);
  if (!sheet) sheet = ss.insertSheet(SHEET);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEAD);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, HEAD.length).setFontWeight('bold');
  }
  return sheet;
}

/** Blatt „Übersicht“ neu schreiben: je Strecke die Daumen und der Wert, beste zuerst. */
function summary() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const data = sheetWithHead().getDataRange().getValues().slice(1);
  const by = {};
  for (const row of data) {
    const id = row[1];
    const t = (by[id] = by[id] || { name: row[2], up: 0, mid: 0, down: 0, last: row[0] });
    const r = Number(row[4]);
    if (r > 0) t.up++;
    else if (r < 0) t.down++;
    else t.mid++;
    t.name = row[2] || t.name;
    if (row[0] > t.last) t.last = row[0];
  }
  const rows = Object.keys(by).map((id) => {
    const t = by[id];
    const n = t.up + t.mid + t.down;
    return [t.name, id, n, t.up, t.mid, t.down, n ? t.up / n : 0, n ? Math.round(((t.up - t.down) / n) * 100) : 0, t.last];
  });
  rows.sort((a, b) => b[7] - a[7] || b[2] - a[2]);
  let sheet = ss.getSheetByName(SUMMARY);
  if (!sheet) sheet = ss.insertSheet(SUMMARY, 0);
  sheet.clearContents();
  const head = ['Strecke', 'Kennung', 'Bewertungen', 'Hoch', 'Geht so', 'Runter', 'Anteil hoch', 'Wert (−100 … +100)', 'Zuletzt'];
  sheet.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold');
  sheet.setFrozenRows(1);
  if (rows.length > 0) {
    sheet.getRange(2, 1, rows.length, head.length).setValues(rows);
    sheet.getRange(2, 7, rows.length, 1).setNumberFormat('0%');
  }
}
