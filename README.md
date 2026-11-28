# LV-Starter

Web-App, die aus Herstellerdatenblättern (PDF) ein Leistungsverzeichnis für die Kältetechnik erzeugt.
Das LV bleibt danach vollständig bearbeitbar. Die App läuft im Browser und lässt sich dort als App installieren
(Chrome/Edge: Symbol „App installieren“ in der Adressleiste). Sie funktioniert danach auch offline,
nur das Auslesen per KI braucht Internet.

## Funktionen

- **Datenblätter importieren:** PDFs auswählen, ins Fenster ziehen oder über „Aus Google Drive“ direkt aus Google Drive holen. Die App erkennt den Komponententyp
  (Verflüssiger, Luftkühler, Verdichter, Pumpe, Wärmetauscher, Rückkühler, Behälter, Armatur), liest Hersteller,
  Typ und Kennwerte aus und zeigt alles zur Kontrolle an, bevor es ins LV übernommen wird.
  - **Mit KI** (empfohlen): eigener Claude API-Schlüssel unter *Einstellungen*. Das PDF wird direkt an die Claude-API geschickt,
    auch Tabellen und gescannte Datenblätter werden gelesen.
  - **Ohne KI:** Text-Erkennung im PDF-Text, ganz ohne Internet. Ungenauer, deshalb jeden Wert prüfen.
- **Interaktiver Editor:** Titel, Untertitel und Positionen anlegen, per Drag & Drop oder Pfeiltasten verschieben,
  duplizieren, löschen. Ordnungszahlen (z. B. 1.01.02.010) und Summen rechnen sich automatisch neu.
  Rückgängig/Wiederholen mit Strg+Z / Strg+Y.
- **Positionen:** Kurztext, Langtext, Menge, Einheit, Positionsart (Normal, Pauschal, Bedarf, Wahl),
  optionaler EP für die Kostenschätzung, technische Daten mit Sollwert und Bieterfeld.
  Herstellerneutral oder Leitfabrikat „oder gleichwertig“.
- **Vorlagen:** eingebaute Positionsvorlagen je Komponententyp; eigene Positionen lassen sich als Vorlage speichern.
- **Projektdaten und Vorbemerkungen** mit Deckblatt.
- **Export:** PDF über den Druckdialog („Als PDF speichern“), Excel mit Formeln, GAEB DA XML X83 (Beta).
- **Speichern:** automatisch im Browser, zusätzlich als Projektdatei `.lvp.json` (Strg+S) zum Weitergeben und Archivieren.

## Google Drive einrichten (einmalig)

Damit der Button „Aus Google Drive“ funktioniert, braucht die App eine eigene Google-Kennung. Das ist kostenlos:

1. In der [Google Cloud Console](https://console.cloud.google.com/) ein Projekt anlegen (z. B. „LV-Starter“).
2. Unter *APIs & Dienste → Bibliothek* die **Google Drive API** und die **Google Picker API** aktivieren.
3. Unter *APIs & Dienste → OAuth-Zustimmungsbildschirm* den Typ „Extern“ wählen, App-Name und eigene E-Mail eintragen
   und sich selbst unter *Testnutzer* hinzufügen. Als Bereich reicht `drive.file`, der keine Prüfung durch Google braucht.
4. Unter *APIs & Dienste → Anmeldedaten*:
   - **OAuth-Client-ID** anlegen, Typ „Webanwendung“. Bei *Autorisierte JavaScript-Quellen* eintragen:
     `https://nh3engineer.github.io` (und für die Entwicklung `http://localhost:5173`).
   - **API-Schlüssel** anlegen und unter *Schlüssel einschränken* auf HTTP-Referrer
     `https://nh3engineer.github.io/*` sowie auf die Google Picker API begrenzen.
5. Client-ID und API-Schlüssel eintragen, entweder
   - in der App unter *Einstellungen → Google Drive* (gilt nur für diesen Browser), oder
   - im Repository unter *Settings → Secrets and variables → Actions → Variables* als `GOOGLE_CLIENT_ID` und `GOOGLE_API_KEY`.
     Dann sind sie in der veröffentlichten App für alle Geräte vorbelegt.

Die App fordert nur das Recht `drive.file` an: Sie sieht ausschließlich die Dateien, die du in der Google-Dateiauswahl
selbst auswählst, nicht den Rest deines Drive.

## Grenzen dieser ersten Version

- GAEB X83 ist ungetestet gegen AVA-Programme. Vorbemerkungen werden noch nicht übertragen, und alle Positionen
  sollten auf derselben Gliederungstiefe liegen.
- Projekte liegen im Browser des jeweiligen Rechners. Zum Wechseln des Rechners die Projektdatei speichern und dort öffnen.
- Der API-Schlüssel wird nur im Browser gespeichert. Die App nur auf eigenen Geräten verwenden.

## Entwicklung

```bash
npm install
npm run dev       # Entwicklungsserver auf http://localhost:5173
npm test          # Unit-Tests
npm run build     # Produktionsbuild nach dist/
```

Aufbau:

- `src/core/` Datenmodell, Nummerierung, Vorlagen, Auslesen (KI und Text), Exporte. Ohne UI, getestet in `tests/`.
- `src/ui/` React-Oberfläche.

## Veröffentlichen

Der Workflow `.github/workflows/pages.yml` baut die App bei jedem Push auf `main` und veröffentlicht sie über GitHub Pages.
Einmalig nötig: im Repository unter *Settings → Pages* als Quelle „GitHub Actions“ wählen.
