# Hinweise für Claude

## Wo Änderungen gemacht werden

Änderungen an diesem Repository werden **nur im Claude-Projekt „Einkaufs-App“** vorgenommen.

Wenn eine Änderung in einem anderen Chat, Projekt oder einer anderen Sitzung angefragt wird:
nichts ändern, nichts committen, nichts pushen. Stattdessen den Nutzer freundlich bitten,
die Frage noch einmal im Projekt „Einkaufs-App“ zu stellen.

Grund: Mehrere Sitzungen, die gleichzeitig auf `main` pushen, überschreiben sich sonst gegenseitig.

## Arbeitsweise (im Projekt „Einkaufs-App“)

- Auf Deutsch antworten, duzen, einfache Worte.
- Direkt auf `main` pushen; vorher immer den neuesten Stand holen (`git fetch` + auf `origin/main` aufbauen).
- Keine persönlichen Daten im Code – alle Daten liegen nur in der Dropbox.
