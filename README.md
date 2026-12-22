# Einkauf

Unsere Einkaufsliste fürs iPhone – gebaut nach dem Vorbild der [Rezepte-App](https://github.com/joesa1958/Rezepte) und der Reisen-App [Unterwegs](https://github.com/joesa1958/Urlaubspackliste).

- Hauptliste „Einkauf“ plus eigene Listen für weitere Läden (dm, Baumarkt …)
- **Niemand sortiert:** Jeder Artikel landet automatisch im passenden Bereich (Stichwortliste in `DEFAULT_AREAS`). Wird ein Artikel einmal umgeschoben, merkt sich die App das (`learned`).
- Bereiche stehen in der Reihenfolge des Wegs durch den Laden; umbenennen, umfärben, sortieren, anlegen, löschen
- Pro iPhone wählbar: **mit Bereichs-Überschriften** oder **schlichte Liste** (gleiche Reihenfolge)
- Eintragen mit Vorschlägen aus früheren Einkäufen; Menge freiwillig („2 Milch“, „500 g Hack“), mehrere mit Komma
- Im Laden: antippen = im Wagen; „Einkauf fertig“ räumt auf; der Bildschirm bleibt an
- **Siri und Apple Watch** über Kurzbefehle (Anleitung in der App unter Einstellungen › Siri und Watch)

## Wo liegt was?

| Was | Wo |
|---|---|
| Programm | dieses Repo – öffentlich, **enthält keine persönlichen Daten** |
| Webseite | https://joesa1958.github.io/Einkaufsliste/ (GitHub Pages, Branch `main`, Ordner `/`) |
| Liste | Dropbox: `Apps/Wohnmobil-Checkliste/einkauf.json` |
| Siri/Watch-Eingang | Dropbox: `Apps/Wohnmobil-Checkliste/einkauf-eingang/*.txt` |
| Offene Artikel für die Watch | Dropbox: `Apps/Wohnmobil-Checkliste/einkauf-offen.txt` (schreibt die App) |
| Dropbox-Zugang | App **Wohnmobil-Checkliste** (gemeinsam mit den anderen Apps); Redirect URI `https://joesa1958.github.io/Einkaufsliste/` |

Ohne Dropbox-Verbindung zeigt die Seite nur „Verbindung zur Dropbox herstellen“.

## Einrichten auf dem iPhone

1. In Safari https://joesa1958.github.io/Einkaufsliste/ öffnen, Teilen → **Zum Home-Bildschirm**.
2. Über das neue Symbol öffnen, **Verbindung zur Dropbox herstellen**, mit dem gemeinsamen Konto anmelden, Code einfügen.
3. Einstellungen: wer das iPhone benutzt (Jörg/Anne) und welche Ansicht.

## Datenformat (für Claude)

`einkauf.json`: `{ "v": 1, "lists": [{ "id", "name", "color", "main" }], "areas": [{ "id", "name", "color" }], "items": { "<id>": { "id", "list", "name", "qty", "area", "by", "added", "done", "doneAt", "doneBy" } }, "learned": { "<name klein>": "<area-id>" }, "history": { "<name klein>": { "name", "n", "last" } } }`

- `areas`: Reihenfolge = Weg durch den Laden; `sonst` (Sonstiges) gibt es immer
- `color`: grau, gruen, petrol, blau, violett, rosa, rot, orange, gelb
- `main: true`: Hauptliste, dorthin gehen Siri-Einträge
- Eingang: Datei, deren Name mit `abgehakt` beginnt = Zeilen abhaken; sonst = eintragen (Komma, Zeile, „und“ trennen)
- `seen`: `{ "<Absender>": <Nummer> }` – letzte eingearbeitete Änderung je Absender; verhindert doppeltes Einarbeiten nach Verbindungsabbruch
- Nur zurückschreiben, wenn die Datei seit dem Lesen unverändert ist.

## Abgleich (seit v16)

| | bis v15 | ab v16 |
|---|---|---|
| Senden nach einer Änderung | nach 0,9 s | nach 0,2 s |
| Empfangen bei sichtbarer App | alle 20 s ganze Datei laden, beim Tippen gar nicht | wartende Anfrage (`list_folder/longpoll`), laden nur bei echter Änderung; Ersatzweg alle 3 s |
| Öffnen, Aufwecken, wieder online | laden | hängende Anfragen verwerfen, sofort abgleichen |
| Siri-Eingang | etwa alle 20 s | etwa alle 20 s |

Testversion: Liegt derselbe Code in einem Ordner `/test/`, nutzt er `einkauf-test.json` und einen eigenen Gerätespeicher.
Tests: `node --test tests/abgleich.test.mjs`, Messung: `ALT_ORDNER=<Ordner mit v15> node tests/messung.mjs`.

Neue Version: `APP_VERSION` in `app.js`, `version.json` und die `?v=`-Angaben in `index.html` erhöhen.
