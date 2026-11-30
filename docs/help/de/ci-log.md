---
title: CI-Log
category: Sync & viele Repos
order: 59.5
summary: Das ganze Log eines CI-Jobs auf einer eigenen Seite — die Schritte daneben, Suche, der erste Fehler einen Klick entfernt, nur Fehler und Warnungen, und ein laufender Job, dem man beim Schreiben folgt.
keywords: ci-log job-log build-log actions-log pipeline-log trace konsolenausgabe suchen fehler warnungen dem ende folgen herunterladen schritte erster fehler ci log job log build log console output search errors warnings follow tail download steps first error github gitlab azure forgejo
source: 8f95397c0201541430945b58647d031fba3ba779
---

# CI-Log

Im Log eines fehlgeschlagenen Jobs steht die Antwort, und es ist oft
zehntausende Zeilen lang — der Fehler irgendwo kurz vor dem Ende, unter dem
Rauschen der Installation von Abhängigkeiten. Die Seite **CI-Log** liest das
ganze Log und bringt dich zu dem Teil, der zählt: die Schritte des Jobs daneben,
der fehlgeschlagene markiert, ein Sprung zum ersten Fehler, eine Suche, die
mitzählt, und ein Schalter, der alles außer Fehlern und Warnungen ausblendet.

![Die Seite CI-Log: links die Schritte des Jobs mit dem fehlgeschlagenen markiert, die Leiste mit Suche, erstem Fehler und dem Schalter für nur Fehler, und das Log bis zum Fehler gescrollt](../../screenshots/ci-log.webp)

## Öffnen

Aus [CI-Läufe](ci-runs.md): Öffne einen Lauf und drücke **Log ansehen** an
einem Job, oder **diesen Schritt im Log ansehen** neben einem seiner Schritte,
um bei diesem Schritt zu landen. Das Log öffnet sich auf einer eigenen Seite, im
Tab des Repositorys, neben der Seite mit den Läufen — die Liste bleibt leicht,
während du liest, und jeder Job, den du öffnest, behält seine eigene Seite.

Sie öffnet sich dort, wo du am wahrscheinlichsten sein willst: bei dem Schritt,
den du angefragt hast, sonst beim ersten Fehler des fehlgeschlagenen Schritts,
sonst — bei einem Job, der noch läuft — am Ende.

## Was die Seite zeigt

| Teil | Was es ist |
|---|---|
| **Kopf** | Der Job, sein Zustand und seine Zeit, und der Lauf, zu dem er gehört: Titel, Workflow und Nummer, Branch, Commit (Klick kopiert ihn) und Pull Request (Klick öffnet ihn). **Fehlgeschlagenes erneut ausführen**, **Lauf abbrechen**, solange er läuft, **Log herunterladen** und **Im Browser öffnen** |
| **Schritte** | Die Schritte des Jobs mit Zustand und Zeit. Ein Klick auf einen springt dorthin, wo er im Log beginnt; der fehlgeschlagene ist rot markiert. Ein übersprungener Schritt hat nichts geschrieben und ist nicht anklickbar. Auf einem Host ohne Schritte (GitLab) listet die Leiste die Abschnitte, die das Log selbst markiert, falls es welche gibt |
| **Suche** | Jedes Vorkommen, ohne Rücksicht auf Groß- und Kleinschreibung, mit *N von M*; ↑ ↓, Enter und Shift+Enter gehen sie durch |
| **Erster Fehler · Zeile N** | Die erste Fehlerzeile des fehlgeschlagenen Schritts — oder des ganzen Logs, wenn kein Schritt fehlgeschlagen ist |
| **Nur Fehler- und Warnzeilen** | Blendet jede andere Zeile aus, behält aber ihre Nummern, damit du die Fehler am Stück liest |
| **Zeilen umbrechen** | Lange Zeilen werden umbrochen, statt seitwärts zu scrollen |
| **Schritt kopieren** | Der Text des Schritts, den du gerade liest — ohne Farben — in der Zwischenablage. Ohne Schritte kopiert es das ganze Log |
| **Fußzeile** | Wie viele Zeilen und wie groß, und die Tasten |

Fehler und Warnungen werden aus dem Text gelesen: das eigene `##[error]` und
`##[warning]` des Runners, Testfehler (vitest, jest, pytest), Zeilen mit
`Error:` und `SomethingError:`, Compilerfehler (`error TS…`), `npm ERR!`,
`fatal:`; und `warning:`, `WARN`, `⚠` und Hinweise auf Veraltetes als
Warnungen.

### Tasten

Sie wirken, solange die Log-Seite den Fokus hat — sonst nirgends.

| Taste | Tut |
|---|---|
| **Ctrl+F** (⌘F) | Im Log suchen |
| **F3** / **Shift+F3** | Nächster / vorheriger Treffer |
| **E** | Nächste Fehlerzeile, ab der aktuellen Stelle; springt oben wieder an |

## Ein Job, der noch läuft

Die Seite fragt alle fünf Sekunden nach neuen Zeilen, solange das Fenster
sichtbar ist. **Dem Ende folgen** hält die neueste Zeile im Blick. Scrollst du
nach oben, um zu lesen, hört die Seite auf zu springen: ein Knopf **N neue
Zeilen · zum Ende** zählt, was inzwischen angekommen ist, und bringt dich
zurück. Erreichst du das Ende selbst, ist das Folgen wieder an.

![Das Log eines laufenden Jobs: der laufende Schritt in der Leiste, Dem Ende folgen nach dem Hochscrollen ausgeschaltet, und die Pille, die die neuen Zeilen zählt](../../screenshots/ci-log-running.webp)

Auf Azure DevOps werden nur die neuen Zeilen angefragt. GitHub, GitLab und
Forgejo können nur das ganze Log herausgeben, also wird es erneut
heruntergeladen — aber nur die neuen Zeilen werden gelesen und nur die
sichtbaren gezeichnet.

## Warum sie schnell bleibt

Nur die Zeilen auf dem Bildschirm werden gezeichnet, und die Farben jeder Zeile
werden berechnet, wenn sie gezeichnet wird — nie für das ganze Log. Ein Log mit
50.000 Zeilen öffnet, scrollt, durchsucht und schließt sich wie ein kurzes.
Früher öffnete sich das Log innerhalb der Liste der Läufe, die sich jede Sekunde
neu zeichnete, solange sich ein Lauf bewegte; ein großes Log dort konnte die App
einfrieren.

## Grenzen

- **GitHub und Forgejo geben das Log eines Jobs erst heraus, wenn er fertig
  ist.** Solange so ein Job läuft, zeigt die Seite seine Schritte in Bewegung
  und sagt, dass das Log noch nicht verfügbar ist; sie lädt es, sobald der Host
  es ausliefert.
- **Bis zu 64 MB eines Logs.** Ein Job, der mehr ausgegeben hat, zeigt seine
  letzten 64 MB und sagt das in der Fußzeile — am Ende steht ein Fehler.
- **Farben werden pro Zeile berechnet.** Eine Farbe, die ein Werkzeug in einer
  Zeile öffnet und in einer anderen schließt, erscheint nur in der ersten; fast
  jeder Runner setzt jede Zeile zurück, daher fällt das selten auf.
- **Schritte werden über die Marker des Runners dem Log zugeordnet.** GitHub
  schreibt den Befehl jedes Schritts, nicht seinen Namen, also übernehmen die
  Schritte diese Anfänge der Reihe nach; ein ungewöhnlicher Workflow (eine
  Composite Action mit eigenen Gruppen) kann sie verschieben. Azure schreibt den
  Namen des Tasks und wird exakt zugeordnet. GitLab meldet keine Schritte.
- **Der Umbruch geht von Text fester Breite aus.** Eine Zeile voller breiter
  Zeichen (Emoji, CJK) kann etwas vor dem Rand umbrechen.
- **Herunterladen speichert das Log so, wie der Host es geschickt hat** —
  mit Zeitstempeln und Farbcodes — als `<job>.log`.

**Siehe auch:** [CI-Läufe](ci-runs.md) · [Hosting & Pull Requests](hosting.md)
