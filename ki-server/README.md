# KI-Server der Gartenbewässerung

Kleiner Server auf Cloudflare Workers. Er nimmt Bild, PDF-Seiten oder Text aus der Store-App entgegen, lässt sie von Claude auswerten und gibt den Gartenplan zurück. Er ist nötig, weil der Schlüssel für Claude nie in einer App stehen darf: Dort könnte ihn jeder auslesen und auf deine Kosten verwenden.

**Noch nicht in Betrieb.** Solange er nicht eingerichtet ist, bietet die App das Nachzeichnen auf dem Foto an.

## Limits

In `wrangler.jsonc`. Fehlt ein Wert, ist die Auswertung gesperrt.

| Wert | Vorgabe | Bedeutung |
|---|---|---|
| `MAX_GERAET_MONAT` | 3 | pro Gerät und Monat |
| `MAX_IP_TAG` | 10 | pro Internetanschluss und Tag |
| `MAX_TAG` | 40 | alle zusammen pro Tag |
| `MAX_MONAT` | 200 | alle zusammen pro Monat, der eigentliche Kostendeckel |

Die Gerätenummer liesse sich fälschen. Darum zählen vor allem Tages- und Monatslimit. Zusätzlich in der Claude Console ein Ausgabenlimit setzen.

Modell: `MODELL` (Vorgabe `claude-opus-5-6`; es setzt voraus, dass Anthropic die Daten 30 Tage aufbewahren darf). Geschätzte Kosten je Auswertung: rund USD 0.12, mit `claude-sonnet-5-6` rund USD 0.06. Bei 200 Auswertungen sind das höchstens etwa USD 24 oder 12, etwas mehr, wenn oft ein zweiter Durchgang für die Zeichnung nötig ist. Gemessen ist das noch nicht.

## Einrichten (einmalig, am Mac)

1. Konto bei [Cloudflare](https://dash.cloudflare.com/sign-up) anlegen. Der Gratisplan genügt für den Anfang. Brechen Auswertungen mit «exceeded CPU» ab, ist der Plan für USD 5 im Monat nötig.
2. In der [Claude Console](https://platform.claude.com/) ein Konto anlegen, Guthaben laden, unter «Limits» ein Monatslimit setzen und einen API-Schlüssel erstellen.
3. Im Terminal:

   ```sh
   cd ki-server
   npm ci
   npx wrangler login
   npm run deploy
   npx wrangler secret put ANTHROPIC_API_KEY
   npx wrangler secret put ADMIN_TOKEN
   ```

   Die Schlüssel nur dort eingeben, nie in eine Datei oder einen Chat.
4. Die angezeigte Adresse (`https://dayezo-garten-ki.….workers.dev`) in `store-app/app.config.json` bei `kiUrl` eintragen.

## Betrieb

Anzahl Auswertungen und Meldungen der Nutzer ansehen:

```sh
curl -H "Authorization: Bearer DEIN_ADMIN_TOKEN" https://…workers.dev/v1/admin
```

Sofort ausschalten: `npx wrangler secret delete ANTHROPIC_API_KEY`. Die App fällt dann auf das Nachzeichnen zurück.

## Was gespeichert wird

- Bilder und Texte: nichts.
- Zähler: zufällige Gerätenummer bis Ende Monat, verschlüsselter Kurzwert der IP-Adresse bis zum nächsten Tag.
- Meldungen: Text 90 Tage, Gerätenummer einen Tag.

## Entwickeln

`npm test` prüft den Server lokal mit einem nachgebauten Claude, ohne Kosten. Nach Änderungen an den KI-Anweisungen in `../index.html`: `npm run prompts`.
