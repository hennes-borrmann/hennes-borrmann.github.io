# Rangliste einrichten

Dauert etwa fünf Minuten und kostet nichts. Ohne diese Schritte läuft das Spiel normal, nur der Reiter „Rangliste“ bleibt leer.

## Schritte

1. **Konto und Projekt.** Auf [supabase.com](https://supabase.com) anmelden, „New project“ wählen, Region Frankfurt nehmen, ein Datenbank-Passwort vergeben und sicher ablegen. Das Spiel braucht dieses Passwort nie. Die „Data API“ muss eingeschaltet bleiben.
2. **Datenbank füllen.** Im Projekt links „SQL Editor“ öffnen, den ganzen Inhalt von [`rangliste.sql`](rangliste.sql) hineinkopieren und mit „Run“ ausführen. Das Skript darf mehrfach laufen, Einträge bleiben erhalten.
3. **Adresse und Schlüssel holen.** Oben „Connect“ öffnen. Dort stehen die Projekt-URL (`https://….supabase.co`) und der **Publishable key** (`sb_publishable_…`). Den Schlüssel findest du auch unter „Settings“ → „API Keys“.
4. **Eintragen.** Beides in [`rangliste.json`](rangliste.json) schreiben und auf GitHub speichern:

   ```json
   {
     "url": "https://DEINPROJEKT.supabase.co",
     "key": "sb_publishable_DEINSCHLUESSEL"
   }
   ```

5. **Prüfen.** Nach ein bis zwei Minuten das Spiel neu laden, „Imperium“ → „Rangliste“ öffnen, Spitznamen eintragen, „Mitmachen“ tippen.

Der Publishable key darf öffentlich sein, dafür ist er gedacht. Der **Secret key** (`sb_secret_…`) und das Datenbank-Passwort gehören niemals in diese Datei.

## Gut zu wissen

- **Pause bei Leerlauf.** Im kostenlosen Tarif hält Supabase ein Projekt an, wenn eine Woche lang kaum etwas passiert. Im Dashboard lässt es sich bis zu 90 Tage später wieder starten. Bis dahin zeigt das Spiel „Die Rangliste antwortet gerade nicht“ und läuft sonst weiter.
- **Schummeln.** Das Spiel rechnet im Browser. Wer sich auskennt, kann falsche Werte schicken. Die Datenbank lehnt nur Unmögliches ab: Umsatz, der nicht zu den gespielten Runden passt, zu kurze Bauzeiten, zu viele Spiele je Sekunde. Ganz dicht wird eine Rangliste ohne eigenen Spielserver nie.
- **Was gespeichert wird.** Spitzname, Umsatz, Zahl der Spiele, Bauzeiten, aktuelle Stadt, Ruf-Level und Zeitpunkt der Meldung. Dazu ein Zufallsschlüssel des Geräts, aber nur als Prüfsumme. Mitmachen ist freiwillig, „Löschen“ im Spiel entfernt den Eintrag vollständig.

## Aufräumen

Im SQL Editor:

```sql
-- einen Eintrag entfernen
delete from public.gg_rang where lower(name) = lower('Spitzname');

-- ein Wort in Spitznamen sperren (klein schreiben)
insert into public.gg_sperre values ('wort') on conflict do nothing;
```
