# Streckenplaner für Schräglage

Map-Editor im Browser: Verlauf (Stützpunkte mit Höhe), Abzweigungen, Elemente,
Bereiche, Kulisse und Kommentare zeichnen und als JSON exportieren
(`format: "schraeglage-streckenplan"`). Claude baut daraus eine `TrackDef`
in `kart-src/src/game/tracks/`.

- `index.html` – der Editor (eine Datei, ohne Build).
- `vorlagen.js` – die veröffentlichten Strecken als Vorlagen (Mittellinie,
  Abzweigungen, Grundelemente), erzeugt mit `vorlagen-erzeugen.ts`.

Koordinaten wie im Spiel: `[x, z, höhe]` in Metern, `at/from/to` in
Stützpunkt-Einheiten des jeweiligen Wegs, `lat` rechts positiv.
