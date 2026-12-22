# Protokoll

Protokoll-Editor für Besprechungen – läuft komplett im Browser (GitHub Pages), auf PC und Handy.

**App:** https://henningd1.github.io/Protokoll/

## Funktionen
- Kopfdaten, Teilnehmende, Tagesordnungspunkte mit Info / Beschluss / Aufgabe
- Diktat über die Spracherkennung des Browsers (Safari, Chrome, Edge)
- Audiodateien (MP3, M4A, WAV) abschreiben mit Whisper – läuft lokal im Browser (transformers.js, Modell wird beim ersten Mal geladen)
- Folgeprotokoll mit offenen Aufgaben
- Übersicht „Protokolle“ mit Suche und Ordnern (z. B. je Regeltermin ein Ordner)
- Stimmproben und Redebeiträge einzeln einer anderen Person zuweisen
- Export als PDF, Word (.doc), HTML, Markdown; formatiert kopieren
- Fester Speicherordner am PC/Mac (Chrome, Edge): schreibt jedes Protokoll als JSON, PDF und HTML samt Aufnahmen mit, wieder einlesbar
- Stimmprofile lernen aus Korrekturen von Hand (geprüfte Abschnitte, unsaubere Proben fallen heraus)
- Speicherung im Browser, Sicherung/Wiederherstellung als JSON
- Aufnahme und Text verknüpft: Wort antippen = Stelle anhören, beim Abspielen läuft der Text mit (Audio wird lokal im Browser gespeichert)
- Zusammenfassung von Vorträgen und Vorlesungen (KI, mit API-Schlüssel)
- Wiederholungsfilter für Whisper-Schleifen
- Offline-Modus: App, Spracherkennung und Modell funktionieren nach einmaliger Vorbereitung ohne Internet (Service Worker)
- Eigenes Modell im Repo möglich: Action „Sprachmodell ins Repo laden“ legt Whisper-Dateien unter models/ ab
- Status-Reiter: App-Version, Zustand des Sprachmodells, Ablaufprotokoll (Fehler und Ereignisse, exportierbar)
- Optional: KI-Funktionen mit eigenem Claude-API-Schlüssel (nur lokal gespeichert)

Enthält pdf-lib 1.17.1 (MIT-Lizenz).
