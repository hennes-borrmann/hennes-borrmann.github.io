# Groschengrab, Quellen

`groschengrab/index.html` wird aus diesen Dateien gebaut und nicht von Hand geändert:

```
node groschengrab-src/bauen.mjs            # bauen
node groschengrab-src/bauen.mjs --pruefen  # nur vergleichen, ob das Spiel zu den Quellen passt
```

| Datei | Inhalt |
| --- | --- |
| `data.js` | Geräte, Städte, Bauplätze, Aufgaben, Forschung, Preise |
| `sim.js` | Spielregeln und Gäste, ohne Darstellung |
| `render.js`, `mold.js`, `models*.js`, `people.js`, `land.js`, `town.js` | 3D-Darstellung und Umgebung |
| `ui.js`, `blaetter.js`, `fenster.js`, `spiele.js`, `stil.css`, `kopf.html` | Oberfläche und Minispiele |
| `net.js`, `rang.js` | Zusammen spielen und Rangliste |
| `main.js`, `audio.js` | Start, Spielstand, Ton |
