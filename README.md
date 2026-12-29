# Gartenbewässerung

Sagt dir jeden Tag, ob und wie viel dein Garten Wasser braucht: weder zu viel noch zu wenig. Teil der App-Familie DAYEZO.

- **App öffnen:** https://paci1-fun.github.io/gartenbewaesserung/
- Wetterdaten: [Open-Meteo.com](https://open-meteo.com/) (Lizenz CC BY 4.0, kostenlos für nicht-kommerzielle Nutzung)

Die Empfehlungen sind Richtwerte, keine Messungen. Prototyp.

## Funktionen

- **Einstieg:** drei Schritte mit je einer Frage (Ort, Zonen, Bewässerung). Den Plan zu zeichnen ist freiwillig, eine geschätzte Fläche je Zone genügt.
- **Heute:** Tagescheck (Regen vom Wetterdienst, Fingerprobe, letzte Bewässerung), danach Aufgaben zum Abhaken mit Laufzeit oder Menge
- **Zonen:** Bereiche, Gartenplan, Bewässerungen (Eimertest, Wochenplan), Pflanzen
- **Wetter:** Prognose und die Werte, mit denen die App rechnet; alle lassen sich übersteuern
- **Mehr:** Angaben sichern und einlesen, Beispielgarten mit vier Tagen, Anleitung, hell/dunkel

## Aufbau

- `index.html`: Styles, Berechnung (`compute`) und Oberfläche, ohne Build-Schritt
- `fonts/`: Fredoka und Nunito (SIL Open Font License), `assets/`: App-Icon, `erklaervideo.mp4`: Rundgang (noch im alten Design)
- Design: `.claude/skills/dayezo-ui-app/`, App-Farbe Grün #2E8B57
- `store-app/`: Verpackung für Google Play und App Store, `ki-server/`: KI-Erkennung für die Store-App, `datenschutz.html`: Datenschutzerklärung der Store-App (Entwurf)

## Gespeicherte Daten

Alles bleibt im Browser: `gartenwasser` (Garten, unverändert seit Version 17, nur ergänzt) und `gartenwasser.ui` (Name, Darstellung). `gartenwasser.bak` ist der letzte gute Stand; er wird geladen, wenn `gartenwasser` beschädigt ist.

## Veröffentlichen

Die Online-Version wird aus dem Branch `gh-pages` gebaut, nicht aus `main`. Ein Merge in `main` ändert online nichts; dafür muss `main` nach `gh-pages` übernommen werden.
