# FiveM-Fraktionswebseite

Eine anpassbare, deutschsprachige Fraktionswebseite mit Admin-Login, Content-Management und Bewerbungsformular.

## Voraussetzungen
- Node.js 20 oder neuer
- Webhosting/VPS, auf dem Node.js-Prozesse laufen dürfen
- Für den Livebetrieb eine HTTPS-Domain bzw. HTTPS-Reverse-Proxy

## Lokal starten
1. ZIP entpacken.
2. Im Projektordner ein Terminal öffnen.
3. `npm install` ausführen.
4. `.env.example` in `.env` kopieren.
5. In `.env` einen langen, zufälligen `SESSION_SECRET` eintragen (mindestens 32 Zeichen).
6. `npm run create-admin` ausführen und einen Admin-Benutzernamen sowie ein starkes Passwort festlegen (mindestens 12 Zeichen).
7. `npm start` ausführen.
8. Im Browser `http://localhost:3000` öffnen. Adminbereich: `http://localhost:3000/admin`.

## Inhalte bearbeiten
- Öffentliche Webseite: `http://localhost:3000`
- Adminbereich: `http://localhost:3000/admin`
- Im Dashboard kannst du Fraktionsname, Texte, Regeln, Ränge, Mitglieder und News ändern.
- Listen wie Ränge/Mitglieder/News werden im JSON-Format bearbeitet. Die Beispielstruktur steht direkt unter den jeweiligen Feldern.
- Bilder kannst du im Adminbereich hochladen. Die angezeigte URL kannst du bei einem Mitglied im Feld `image` eintragen.
- Bewerbungen erscheinen im Reiter „Bewerbungen“.

## Wichtig für den Livebetrieb
- Setze `NODE_ENV=production` und betreibe die Seite ausschließlich hinter HTTPS. Das Session-Cookie wird im Produktionsmodus als `Secure` markiert.
- Verwende einen langen, einzigartigen `SESSION_SECRET`; teile ihn niemals.
- Sichere regelmäßig den Ordner `data/` (Datenbank) und `uploads/` (Bilder).
- Halte Node.js und Abhängigkeiten aktuell und nutze ein Hosting mit Prozessverwaltung/Neustart (z. B. systemd oder den Prozessmanager deines Hosters).
- Stelle sicher, dass Uploads nicht als ausführbare Dateien ausgeliefert werden (der Upload akzeptiert nur Bild-MIME-Typen und begrenzte Dateigrößen).
- Die Anwendung ist ein Startprojekt. Vor einer öffentlichen, stark frequentierten Nutzung sollte ein Entwickler Hosting, Backups, CSRF-Schutz und Upload-Prüfung zusätzlich auditieren.
- Admin-Konten werden absichtlich nicht öffentlich registriert. Weitere Admins können nach Prüfung direkt in der Datenbank angelegt werden.
