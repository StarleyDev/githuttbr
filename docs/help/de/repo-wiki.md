---
title: Repo-Wiki (KI)
category: KI
order: 81
summary: Ein generierter Leitfaden zu einer Codebasis, in dem jede Aussage eine Datei belegt.
keywords: wiki dokumentation generiert codebasis überblick abhängigkeiten dependencies architektur export docs abbrechen hintergrund ordner docs/wiki ordner wählen
---

# Repo-Wiki

Richte es auf ein Repository, und es schreibt ein kurzes Wiki, das die Codebasis
erklärt.

## Die Repo-Karte

- **Sprachverteilung** nach Bytes.
- **Der Stack** — Frameworks als Badges (Next, Angular, Electron, Tailwind,
  Django…).
- **Abhängigkeiten**, direkt aus deinen Manifesten gelesen (`package.json`,
  `Cargo.toml`, `go.mod`, `pyproject.toml`, `pubspec.yaml`, `Gemfile`…) und nach
  ihrer architektonischen Rolle gruppiert. Gerüstzeug — Typ-Stubs, Loader,
  Lint-Plugins — wird vorher herausgefiltert, und es können nur Pakete
  auftauchen, die das Projekt wirklich deklariert.
- **Ein Graph der Modulabhängigkeiten**, aus dem Quellcode geparst (JS/TS,
  Python, Go, Rust, Dart, Ruby, C/C++, PHP) und gegen die eigenen Dateien des
  Repositorys aufgelöst, damit ein Paket-Import nie zu einer falschen Kante
  wird.

## Die geschriebenen Seiten

GitHuttBr plant eine Handvoll Seiten aus den Dateien, die das Repository trackt —
zuerst Dokumentation und Manifeste, dann das, was sich am meisten ändert — und
schreibt jede Seite aus den Dateien, die sie abdeckt.

**Jede Aussage belegt die Datei, aus der sie stammt**, und eine Behauptung, die
keine Datei stützt, wird verworfen statt veröffentlicht. Die Seiten werden
parallel geschrieben und in einem Rutsch gespeichert, sodass ein
fehlgeschlagener Lauf nie ein gutes Wiki ersetzt. Es sagt dir, wenn das Wiki zu
einem älteren Commit geschrieben wurde.

## Im Hintergrund erzeugen

Ein Wiki zu schreiben dauert eine Weile — ein Modellaufruf pro Seite. Der Lauf
gehört der App, nicht der Seite: Wechsle vom Wiki in einen anderen Tab oder ein
anderes Repository, und er läuft weiter. Kommst du zurück, zeigt die Seite, wo
er steht (*Die Seiten werden geplant…*, dann jede Seite, sobald sie fertig ist),
und **Wiki erzeugen** bleibt gesperrt, damit ein zweiter Klick keinen zweiten,
konkurrierenden Lauf startet. Die Meldung *Wiki erzeugt* erreicht dich, wo
immer du gerade bist.

**Abbrechen** hält ihn an. Nichts geht verloren: Das vorherige Wiki wird erst
ersetzt, wenn jede Seite geschrieben ist, ein abgebrochener Lauf lässt es also
genau so, wie es war. Abbrechen beendet die laufende Anfrage — den HTTP-Aufruf
oder bei einem CLI-Konto den CLI-Prozess —, doch ein Anbieter kann die Tokens,
die er schon erzeugt hatte, trotzdem berechnen.

Das Schließen des Fensters bricht einen Lauf ab, den dieses Fenster gestartet
hat.

## Eine Seite bearbeiten

Das Modell trifft das meiste einer Seite und liegt anderswo daneben, oder lässt
weg, was nur das Team weiß. Der Stift über der Seite öffnet ihr Markdown an Ort
und Stelle, im selben Editor wie ein Pull-Request-Kommentar: **⌘/Strg+Enter**
speichert, **Esc** bricht ab und fragt vorher, wenn du etwas geändert hast. Eine
offene Bearbeitung übersteht den Tab-Wechsel.

Gespeichert wird dort, wo das Wiki liegt: in der Kopie dieses Rechners oder —
bei einem aus dem Repository-Ordner gelesenen Wiki — direkt in der Datei der
Seite, die dann unter deinen Änderungen zum Committen auftaucht. Die Seite wird
als *bearbeitet* markiert, und ihre **Quellen** werden aus deinem Text
zurückgelesen: eine gelöschte Aussage nimmt ihr Zitat mit.

Die Grenzen: Bearbeiten wartet, solange das Wiki erzeugt wird, und **Neu
erzeugen** schreibt jede Seite neu aus dem Code — es fragt vorher, wenn Seiten
bearbeitet wurden oder eine Bearbeitung offen ist, denn diese Änderungen werden
nicht übernommen. Exportiere vorher, um sie im Repository zu behalten.

## Export

**Exportieren** schreibt das Ganze als verlinktes Markdown nach `docs/wiki/` —
damit es committet, in einem PR reviewt und auf deinem Host gelesen werden kann.
Der Tooltip nennt den Ordner, in den es schreibt.

Das Ordnersymbol daneben wählt **einen anderen Ordner** für dieses Repository —
jeden Ordner darin außer der Wurzel (wo die `README.md` des Exports die des
Projekts ersetzen würde) und `.git`. Wer wieder `docs/wiki` wählt, kehrt zum
Standard zurück.

### Ein Wiki, das schon im Repository liegt

Hat dieser Rechner kein eigenes Wiki für das Repository — es wurde auf dem
Rechner eines Teamkollegen erzeugt oder vor einer Neuinstallation —, liest die
Seite stattdessen das im Wiki-Ordner und sagt das auch. Beurteilt wird es nach
dem Commit, der darin vermerkt ist: aktuell bei diesem Commit, im Rückstand
danach.

Was ein zurückgelesenes Wiki nicht haben kann: das Modell, das es geschrieben
hat, und alles aus einem Export, der entstand, bevor diese Version den Stack und
die Seitenarten hineinschrieb — solche Seiten erscheinen als einfache Module,
ohne Stack-Karte. Eine von Hand bearbeitete Seite wird als bearbeitet angezeigt,
aber ihre **Quellen**-Liste behält nur die Zeilen, die noch so geschrieben sind,
wie der Export sie schreibt. **Neu erzeugen** schreibt ein frisches, auf diesem
Rechner gespeichertes Wiki, das dann Vorrang hat.

**Löschen** bei einem zurückgelesenen Wiki löscht es aus dem Repository, darum
fragt es vorher. Es entfernt nur die Dateien, die der Export geschrieben hat —
sie tragen seinen Vermerk *Generated by* — und lässt alles andere im Ordner.
Committete Dateien holt git zurück; nicht committete nicht.

Dateien, die nach Geheimnissen aussehen, werden nie verschickt.

**Siehe auch:** [KI-Funktionen](ai.md)
