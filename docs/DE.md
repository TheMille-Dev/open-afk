# Open AFK

## Lokal starten

ZIP vollständig entpacken und den Ordner mit package.json öffnen. Node.js 24 LTS installieren. Die Demo benötigt keine weiteren Downloads.

| System  | Demo             | Echte Konten    |
| ------- | ---------------- | --------------- |
| Windows | Start.cmd        | Live.cmd        |
| macOS   | Start.command    | Live.command    |
| Linux   | sh Start.command | sh Live.command |

Der Browser öffnet sich automatisch. Das Terminal offen lassen. Vor einem Moduswechsel mit Strg+C beenden. Der erste Live-Start benötigt Internet und installiert npm-Abhängigkeiten. Die Daten bleiben getrennt im Ordner .private.

## Entwicklung und Tests

Node.js 24, npm ci, npm start. Demo unter http://localhost:3210 mit simulierten Verbindungen. npm test verwendet Chrome unter Windows oder Chromium unter `/usr/bin/chromium` (alternativ CHROMIUM setzen) und ein temporäres Datenverzeichnis auf Port 31678. Die Tests simulieren Spielverbindungen. Microsoft und der echte Serverbeitritt erfordern einen separaten Live-Test.

## Lokaler Live-Betrieb

Demo stoppen, LIVE=1 npm start ausführen und http://localhost:3210 auf demselben Rechner öffnen. Nur für einen einzelnen Benutzer auf einem vertrauenswürdigen Rechner. Keinen Port weiterleiten. Die Oberfläche hat keine eigene Zugangskontrolle. .private enthält Sitzungsschlüssel und Protokolle und muss vertraulich bleiben.

Konto hinzufügen, Gerätecode auf der Microsoft-Seite bestätigen, Minecraft-Java-Konto auswählen. Dashboard öffnen, erlaubten Server als Host oder Host:Port angeben und beitreten. Routinen nutzen den zuletzt gewählten Server und laufen täglich nach Berliner Zeit, solange der Node-Prozess läuft. Verpasste Zeiten werden nicht nachgeholt. Bei abgelaufener Sitzung kann eine neue Anmeldung nötig sein. Gleichzeitige Routinen pro Konto zeitlich versetzen, da während des Verbindungsaufbaus weitere Befehle übersprungen werden.

## Terminal

Jede Zeile zeigt die Uhrzeit und die Quelle. **Open AFK** (blau) steht für lokale Statusmeldungen, **Minecraft** (grün) für Chat und Servermeldungen und **Befehl** (orange) für gesendete Befehle einschließlich Routinen. Ältere Einträge ohne gespeicherte Quelle erscheinen als **Archiv** (grau).

## Schleichen und Live-Inventar

Öffne das Dashboard eines verbundenen Kontos. **Sneak** hält die Schleichtaste für diesen Bot gedrückt, bis du den Schalter ausschaltest oder die Verbindung trennst.

Das **Live-Inventar** zeigt alle zwei Sekunden Hauptinventar, Schnellleiste, Rüstung und Nebenhand. Die ausgewählte Position der Schnellleiste ist markiert. Tippe auf einen belegten Platz für Name und Anzahl. Verzauberungen und Haltbarkeit stehen direkt am Item. Der Server lädt Symbole bei Bedarf von [Rendermite](https://rendermite.dev/) und speichert sie unter `.private/icons/`. Dafür benötigt er beim ersten Abruf Internet. Minecraft muss nicht installiert sein. Ohne Bild erscheinen Anfangsbuchstaben. Du kannst keine Gegenstände verschieben. Im Demo-Modus siehst du Beispieldaten.

## Konto entfernen

Auf der Kontokarte den Papierkorb wählen und mit **Konto löschen** bestätigen. Open AFK trennt den Bot und löscht die lokalen Sitzungsdateien, Routinen und Protokolle des Kontos. Verbleibende Freigaben kannst du [bei Microsoft prüfen](https://account.live.com/consent/Manage). Gib Gerätecodes niemals weiter.

[Zurück zur Projektübersicht](../README.md)

