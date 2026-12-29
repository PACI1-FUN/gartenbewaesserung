# Store-App «DAYEZO Garten»

Verpackt die App aus `../index.html` mit [Capacitor](https://capacitorjs.com/) für Google Play und den App Store. Die Browser-Version bleibt eigenständig und wird hier nicht verändert.

## Was gegenüber dem Browser anders ist

- **Daten:** im dauerhaften App-Speicher statt im Browser, mit letztem guten Stand und einer Kopie vor jedem Update
- **KI-Erkennung** über den eigenen Server (`../ki-server`), mit Zustimmung vor dem ersten Senden, Limit und Meldefunktion. Ohne Server: Nachzeichnen auf dem Foto
- Tägliche Erinnerung, Kamera, Teilen-Fenster beim Sichern, Zurück-Taste
- PDF-Leseprogramm ist eingebaut, Erklärvideo fehlt (altes Design)

## Schritt für Schritt bis in die Stores

1. **Konten:** [Google Play Console](https://play.google.com/console/signup) (USD 25 einmalig) und [Apple Developer Program](https://developer.apple.com/programs/enroll/) (jährlich).
2. **KI-Server** einrichten: `../ki-server/README.md`. Adresse in `app.config.json` bei `kiUrl` eintragen.
3. **Texte ergänzen:** alle Stellen mit `[[…]]` in `../datenschutz.html` und `store/eintrag.md`. Die Datenschutzseite muss online sein (Branch `gh-pages`).
4. **App-Kennung** `ch.dayezo.garten` bestätigen. Nach der ersten Veröffentlichung lässt sie sich nie mehr ändern.
5. **Programme am Mac:** Node ab 24, [Xcode](https://developer.apple.com/xcode/) ab 27, [Android Studio](https://developer.android.com/studio) ab 2026.1.4.
6. **Bauen:**
   ```sh
   cd store-app
   npm ci
   npm run sync
   npm run release-check
   npx cap open android   # Build → Generate Signed App Bundle
   npx cap open ios       # Signing: eigenes Team wählen, dann Product → Archive
   ```
7. **Android-Schlüssel sicher aufbewahren.** Ohne ihn sind Updates nur noch über den Google-Support möglich. Nie ins Repository legen.
8. **Testen:** Google verlangt bei neuen Privatkonten einen geschlossenen Test mit mindestens 12 Personen über 14 Tage. Apple: TestFlight.
9. **Einreichen** mit den Texten aus `store/eintrag.md`.

## Auf echten Geräten prüfen, bevor es losgeht

- [ ] Garten einrichten, App beenden, Gerät neu starten: alles da
- [ ] **Update-Test:** Version 1.0.0 installieren, Garten einrichten, `version` und `build` erhöhen, darüber installieren: alles da
- [ ] Foto mit der Kamera, aus der Galerie und PDF
- [ ] KI-Auswertung mit echtem Server
- [ ] Sichern über das Teilen-Fenster und wieder einlesen
- [ ] Erinnerung kommt an, auch nach Neustart
- [ ] Kopfzeile nicht unter der Statusleiste, hell und dunkel, grosse Schrift

## Neue Version veröffentlichen

In `app.config.json` `version` und `build` erhöhen, `npm run sync`, `npm test`, `npm run release-check`, neu bauen und hochladen. Die Kennung und der Android-Schlüssel müssen gleich bleiben, dann bleiben die Daten der Nutzer erhalten.

**Datenformat:** Der Schlüssel `gartenwasser` darf nur ergänzt, nie umbenannt werden. Alte Felder weiterhin lesen können (`normalizeState` in `index.html`).

## Dateien

`src/native.js` Verbindung zum Gerät · `tools/build.mjs` baut `www/` · `test/` automatische Prüfung im Browser · `android/`, `ios/` Projekte · `store/` Texte und Bilder
