---
title: CI-Läufe
category: Sync & viele Repos
order: 59
summary: Verfolge GitHub Actions, GitLab-Pipelines, Azure Pipelines und Forgejo Actions in der App — links die Läufe, rechts die Jobs des gewählten Laufs und sein Log Schritt für Schritt, mit erneut ausführen, abbrechen und Workflow auslösen.
keywords: ci-läufe ci runs actions workflow pipeline build github actions gitlab pipelines azure pipelines forgejo actions jobs schritte steps logs ci-log job-log build-log trace konsole suchen fehler warnungen live mitlesen live tail rohes log raw logs herunterladen exit-code erneut ausführen rerun re-run abbrechen cancel dispatch workflow auslösen workflow_dispatch badge status graph
source: 1c90467284add1a1d2fd0673fa3e0f9db4088745
---

# CI-Läufe

Du hast gepusht und wartest jetzt: zum Browser wechseln, das Repository finden,
Actions öffnen, deinen Lauf finden, den rot gewordenen Job öffnen, ans Ende
eines Logs mit zehntausenden Zeilen scrollen. **CI-Läufe** holt diese Schleife
neben den Code, auf eine Seite: links die Läufe des Remotes, die neuesten
zuerst; rechts der Lauf, den du gewählt hast, seine Jobs und das Log des
fehlgeschlagenen — geöffnet bei dem Schritt, der fehlgeschlagen ist, und der
Test, den er nennt, einen Klick von deinem Editor entfernt. Die Knöpfe, um ihn
erneut zu starten oder anzuhalten, sitzen im Kopf des Laufs.

Die Seite spricht mit der eigenen API des Hosts, mit dem Token, das du GitHuttBr
schon gegeben hast. Auf deinem Rechner läuft nichts — dafür siehe
[Lokale CI](local-ci.md).

![Die Seite CI-Läufe: die Filterleiste, die Workflow-Karten und links die Läufe mit dem fehlgeschlagenen ausgewählt, seine Jobs als Leiste und das Log des fehlgeschlagenen Jobs mit der Karte des fehlgeschlagenen Schritts beim Fehler geöffnet](../../screenshots/ci-runs.webp)

## Öffnen

**Werkzeuge → CI-Läufe…** oder *CI-Läufe* in der Befehlspalette (⌘K). Die Seite
hängt am Tab des Repositorys, wie das Wiki und die Insights, und liest das Remote
namens `origin` — oder das erste Remote, wenn es kein `origin` gibt.

Sie öffnet sich beim neuesten fehlgeschlagenen Lauf, bei seinem
fehlgeschlagenen Job, mit dem fehlgeschlagenen Schritt beim ersten Fehler
aufgeklappt — welcher Test gebrochen ist, ist das, weswegen du gekommen bist.
Ohne Fehlschlag öffnet sie sich beim neuesten Lauf.

## Die Leiste und die Liste

| Teil | Was es ist |
|---|---|
| **Filter** | Grenzt die Läufe nach Commit-Titel, SHA, Workflow, Branch, Autor oder Ereignis ein; `#147` findet Lauf 147. **×** oder Esc leert ihn |
| **Alle · Läuft · Erfolgreich · Fehlgeschlagen · Abgebrochen** | Nur die Läufe in diesem Zustand |
| **Branch** | Die Läufe eines Branches. Dieser Filter fragt den Host, findet also ältere Läufe dieses Branches als die letzten 50 des Remotes |
| **Workflow · Ereignis** | Nur die Läufe eines Workflows, oder nur die Läufe, die ein Push, ein Pull Request, ein Zeitplan oder ein manueller Start begonnen hat |
| **Workflow auslösen** | Startet einen Workflow auf einem Branch oder Tag — siehe unten |
| **Workflows** | Oben in der Liste eine Karte pro Workflow: seine Erfolgsquote über seine letzten 10 beendeten Läufe (grün ab 90 %, bernsteinfarben ab 70 %, rot darunter), diese Läufe als farbige Quadrate — der neueste rechts —, seine Durchschnittszeit und sein langsamster Job oder wie sein letzter Lauf ausging. Ein Klick auf eine Karte setzt den Workflow-Filter, ein zweiter leert ihn. Der Abschnitt klappt über seine Überschrift zu |
| **Filter zurücksetzen** | Über der Liste, solange ein Filter aktiv ist |
| **Eine Laufkarte** | Ihr Zustand, der Workflow und die Laufnummer, wie lange er gedauert hat (ein laufender zählt hoch); der Titel des Commits; der Branch, der kurze SHA — ein Klick kopiert den ganzen — und ein Punkt pro Job, gefärbt nach seinem Ausgang (ein laufender Job pulsiert in der Akzentfarbe, ein wartender ist grau); wer ihn gestartet hat, was ihn gestartet hat (mit der Nummer des Pull Requests, wenn es einen gibt) und wie lange das her ist |

↑ und ↓ gehen die Liste durch. Eine Karte zeichnet ihre Job-Punkte, sobald die
Seite ihre Jobs gelesen hat: die Karten auf dem Bildschirm werden gelesen,
während sie hereinscrollen, ein beendeter Lauf einmal.

## Der ausgewählte Lauf

| Teil | Was es ist |
|---|---|
| **Kopf** | Der Workflow, die Laufnummer und der Zustand; der Titel des Commits; der Branch, der Commit — 12 Zeichen, ein Klick kopiert ihn —, wer ihn gestartet hat, was ihn gestartet hat, der Pull Request (ein Klick öffnet seine Seite), wie lange er gedauert hat und wann. Während er läuft: *Läuft · Schritt 3 von 5* und ein Fortschrittsbalken — der Schritt ist der des laufenden Jobs; auf einem Host ohne Schritte (GitLab, Forgejo) zählt er Jobs |
| **Lauf abbrechen** | Solange er wartet oder läuft. Fragt zuerst: die laufenden Jobs werden unterbrochen, und ihre Arbeit geht verloren |
| **Fehlgeschlagene Jobs erneut ausführen** | Wenn er fehlgeschlagen ist oder abgebrochen wurde: nur die Jobs, die nicht bestanden haben, laufen erneut |
| **Alle erneut ausführen** | Wenn er beendet ist, auf Hosts, die es erlauben: jeder Job läuft erneut |
| **Commit anzeigen** | Der Commit im Graphen des Repositorys, ausgewählt. Ein Commit, den dieser Klon noch nicht gefetcht hat, sagt das stattdessen |
| **Pipeline-Jobs** | Die Jobs des Laufs der Reihe nach, als Leiste — Zustand, Name, Stage, wo der Host Stages hat (GitLab, Azure), Zeit. Ein Klick auf einen liest sein Log. Die Maschine, die den ausgewählten Job ausgeführt hat, steht rechts, wenn der Host es sagt |

Ein ausgewählter Lauf öffnet sich bei seinem aussagekräftigsten Job: dem
ersten, der fehlgeschlagen ist, sonst dem laufenden, sonst dem letzten.

## Das Log

Das Log des ausgewählten Jobs sitzt unter der Leiste, in den **Schritten** des
Jobs — ein Kopf pro Schritt mit seinem Zustand, seiner Zeit und, beim
fehlgeschlagenen Schritt, dem Exit-Code, den er gemeldet hat (*Exit-Code 1*).
Ein Klick auf einen Kopf klappt den Schritt auf oder zu. Der fehlgeschlagene
Schritt, ein laufender und der letzte Schritt klappen von selbst auf. Auf einem
Host ohne Schritte (GitLab) sind die Köpfe die Abschnitte, die das Log selbst
markiert, falls es welche gibt.

Jeder Schritt ist eine eigene Karte, der fehlgeschlagene rot umrandet. Seine
Zeilen sind ab 1 nummeriert — so, wie die Seite des Hosts sie nummeriert —,
neben der Zeit, die der Runner jeder aufgestempelt hat, auf die Millisekunde.
Fehlerzeilen sind rot getönt mit rotem Rand, Warnungen bernsteinfarben, die
Befehle, die ein Schritt ausgeführt hat, fett. **Rohes Log** zeigt das ganze
Log flach, ohne die Schritte, ab seiner ersten Zeile nummeriert.

| In der Werkzeugleiste | Tut |
|---|---|
| **Im Log suchen** | Jedes Vorkommen, ohne Rücksicht auf Groß- und Kleinschreibung, mit *N von M*; ↑ ↓, Enter und Shift+Enter gehen sie durch. Ein Treffer in einem zugeklappten Schritt klappt ihn auf, und jeder Schrittkopf zählt die Treffer darin |
| **Erster Fehler · Zeile N** | Die erste Fehlerzeile des fehlgeschlagenen Schritts — oder des ganzen Logs, wenn kein Schritt fehlgeschlagen ist. Ohne Fehler im Log ist es nur ein ausgegrautes Symbol |
| **Nur Fehler- und Warnzeilen** | Blendet jede andere Zeile aus — in jedem aufgeklappten Schritt, oder im ganzen Log, wenn es roh ist —, behält aber ihre Nummern und die Schrittköpfe |
| **Zeilen umbrechen** | Lange Zeilen werden umbrochen, statt seitwärts zu scrollen |
| **Schritt kopieren** | Der Schritt, den du liest, als Text ohne Farben — oder das ganze Log (**Log kopieren**), wenn es roh ist oder keine Schritte hat |
| **Log herunterladen** | Das Log, wie der Host es geschickt hat, mit Zeitstempeln und Farbcodes, als `<job>.log` |
| **Live mitlesen** | Während der Job läuft: hält die neueste Zeile im Blick |
| **Rohes Log** | Das ganze Log, ohne Schritte |

In einem schmalen Fenster behält die Werkzeugleiste jedes Werkzeug: *Erster
Fehler* schrumpft auf sein Symbol, dann *Live mitlesen* und *Rohes Log* auf
ihre — die Tooltips nennen sie weiterhin. Die Seite des Jobs auf der Website
des Hosts ist einen Klick entfernt, im Kopf des Laufs.

Wenn das Log eines fehlgeschlagenen Jobs fehlgeschlagene Tests nennt (Vitest,
Jest, pytest), stehen sie über den Schritten: der Test, die erste Zeile des
Fehlers und **Pfad:Zeile** — ein Klick darauf oder auf *Im Editor öffnen*
bringt dich zu dieser Zeile. Dieselbe Auswertung wie im
[Tab Checks](hosting.md#der-tab-checks) eines Pull Requests.

Fehler und Warnungen werden aus dem Text gelesen: das eigene `##[error]` und
`##[warning]` des Runners, Testfehler, Zeilen mit `Error:` und
`SomethingError:`, Compilerfehler (`error TS…`), `npm ERR!`, `fatal:`; und
`warning:`, `WARN`, `⚠` und Hinweise auf Veraltetes als Warnungen.

### Tasten

Sie wirken, solange das Log den Fokus hat — sonst nirgends.

| Taste | Tut |
|---|---|
| **Ctrl+F** (⌘F) | Im Log suchen |
| **F3** / **Shift+F3** | Nächster / vorheriger Treffer |
| **E** | Nächste Fehlerzeile, ab der aktuellen Stelle; springt oben wieder an |

### Ein Job, der noch läuft

![Ein laufender Lauf ausgewählt: seine Jobs bewegen sich in der Leiste, und das Log des laufenden Jobs mit eingeschaltetem Live mitlesen](../../screenshots/ci-runs-live.webp)

Das Log fragt alle fünf Sekunden nach neuen Zeilen, solange das Fenster
sichtbar ist, und seine Schritte bewegen sich mit. **Live mitlesen** hält die
neueste Zeile im Blick und den laufenden Schritt aufgeklappt. Scrollst du nach
oben, um zu lesen, hört es auf: ein Knopf **N neue Zeilen · zum Ende** zählt,
was inzwischen angekommen ist, und bringt dich zurück. Erreichst du das Ende
selbst, ist es wieder an.

Auf Azure DevOps werden nur die neuen Zeilen angefragt. GitHub, GitLab und
Forgejo können nur das ganze Log herausgeben, also wird es erneut
heruntergeladen — aber nur die neuen Zeilen werden gelesen und nur die
sichtbaren gezeichnet.

### Warum es schnell bleibt

Nur die Zeilen auf dem Bildschirm werden gezeichnet, und die Farben jeder Zeile
werden berechnet, wenn sie gezeichnet wird — nie für das ganze Log. Ein
Schrittkopf ist eine Zeile wie jede andere, also kostet das Zuklappen eines
Schritts mit 40.000 Zeilen eine Zeile und das Aufklappen einen Bildschirm. Ein
Log mit 50.000 Zeilen öffnet, scrollt, durchsucht und schließt sich wie ein
kurzes. Nichts im Log läuft nach der Uhr: das Einzige, was jede Sekunde tickt,
sind die Dauern dessen, was noch läuft.

## Wie oft sie fragt

Solange auf der Seite etwas wartet oder läuft, fragt die Liste den Host alle 15
Sekunden erneut, und mit ihr die Jobs des ausgewählten Laufs und der laufenden
Läufe im Bild. Wenn zwei Minuten Antworten nichts Neues bringen — ein Lauf, der
etwa auf die Freigabe eines Deployments wartet —, verlangsamt sie auf einmal pro
Minute und wird wieder schneller, sobald sich etwas bewegt. Eine Liste, in der
alles beendet ist, fragt nichts, bis du auf Aktualisieren drückst, und solange
das Fenster verborgen ist, wird nichts gefragt.

Ein Lauf, den der Host ohne Titel schickt — jede GitLab-Pipeline, ein geplanter
Azure-Build —, wird nach dem Betreff seines Commits benannt, wenn der Commit im
Graphen ist, kostenlos aus deinem lokalen Repository gelesen; sonst nach seinem
Workflow.

## Workflow auslösen

Wähle den Workflow und einen Branch oder Tag — die Liste enthält die lokalen
und Remote-Branches des Repositorys und seine Tags — und drücke **Workflow
ausführen**; er startet, als wäre diese Ref gepusht worden, und erscheint ein
paar Sekunden später in der Liste. Gefragt wird nur, was die API jedes Hosts
annimmt — der Workflow und die Ref.

Was jeder Host erlaubt:

| Host | Liste & Jobs | Schritte | Log | Alle erneut | Fehlgeschlagene erneut | Abbrechen | Auslösen |
|---|---|---|---|---|---|---|---|
| **GitHub** (und Enterprise Server) | ✓ | ✓ | ✓, sobald der Job endet | ✓ | ✓ | ✓ | ✓ — der Workflow braucht einen `workflow_dispatch`-Trigger |
| **GitLab** (und selbst verwaltet) | ✓ — Pipelines, Jobs nach Stage | — | ✓ | — | ✓ (*Retry*) | ✓ | ✓ — führt `.gitlab-ci.yml` auf der Ref aus |
| **Azure DevOps** | ✓ — Builds, Jobs nach Stage | ✓ (Tasks) | ✓ während er läuft | — | ✓ | ✓ | ✓ — jede Build-Definition des Repositorys |
| **Forgejo / Gitea** | ✓ auf Servern mit der Actions-Runs-API | ✓ | ✓, sobald der Job endet, wenn der Server es an ein Token ausliefert | — | — | — | — |
| **Bitbucket** | — | | | | | | |

## Badges im Graphen

Dieselbe CI erscheint als kleines Badge neben jedem Commit im Graphen: grün, rot
oder eine Uhr, solange sie läuft. Fahre darüber für die Jobs; klicke für die
Seite des Hosts. Die Badges kommen aus:

| Host | Quelle |
|---|---|
| GitHub | Den Check-Runs des Commits — jede CI, die an GitHub meldet, nicht nur Actions |
| GitLab | Den Status des Commits, die jeden Pipeline-Job enthalten. Ein manueller Job (etwa ein Deploy) lässt das Badge nicht auf der Uhr hängen |
| Azure DevOps | Den 100 neuesten Builds des Repositorys, nach Commit zugeordnet |
| Forgejo / Gitea | Dem kombinierten Status des Commits — Forgejo Actions und jede externe CI |
| Bitbucket Data Center | Den Build-Status des Commits |

Jede Antwort wird gemerkt — auch „hier gibt es keine CI“ —, und ein Commit wird
erst wieder gefragt, wenn sich seine Antwort geändert haben kann: alle 45
Sekunden, solange er läuft, alle 10 Minuten, sobald er beendet ist, und immer
seltener bei einem Commit, der nie CI hatte. So bleibt ein voller Graph im
stündlichen Kontingent des Hosts.

## Grenzen

- **Drei Entscheidungen mit Absicht.** Die fehlgeschlagenen Tests stehen über
  den Schritten, denn Datei und Zeile einen Klick vom Editor entfernt sind das,
  wofür man einen fehlgeschlagenen Lauf öffnet. *Erster Fehler*, nur Fehler,
  Umbruch, Kopieren und *Log herunterladen* sitzen in der Werkzeugleiste des Logs
  neben der Suche. *Workflow auslösen* fragt nur nach Workflow und Ref: ein
  Runner-Betriebssystem oder ein Cache-Schalter ist kein Parameter, den der
  Dispatch jedes Hosts annimmt — ein Workflow, der so etwas will, deklariert es
  als Eingabe, auf dem Host.
- **Die Workflow-Karten kennen nur die Läufe, die die Seite gelistet hat** — die
  letzten 50 des aktiven Branch-Filters — und nennen einen langsamsten Job, sobald
  die Seite die Jobs irgendeines beendeten Laufs gelesen hat.
- **Die Liste enthält die letzten 50 Läufe.** Die Filter für Status, Workflow und
  Ereignis grenzen diese ein; nur der Branch-Filter fragt den Host nach mehr.
- **GitHub und Forgejo geben das Log eines Jobs erst heraus, wenn er fertig
  ist.** Solange so ein Job läuft, bewegen sich seine Schritte in den Köpfen des
  Logs, und die Seite sagt, dass das Log noch nicht verfügbar ist; es lädt,
  sobald der Host es ausliefert.
- **Bis zu 64 MB eines Logs.** Ein Job, der mehr ausgegeben hat, zeigt seine
  letzten 64 MB und sagt das über dem Log — am Ende steht ein Fehler.
- **Schritte werden über die Marker des Runners dem Log zugeordnet.** GitHub
  schreibt den Befehl jedes Schritts, nicht seinen Namen, also übernehmen die
  Schritte diese Anfänge der Reihe nach; ein ungewöhnlicher Workflow (eine
  Composite Action mit eigenen Gruppen) kann sie verschieben. Azure schreibt den
  Namen des Tasks und wird exakt zugeordnet. GitLab meldet keine Schritte.
- **Der Exit-Code wird aus den Fehlerzeilen des Schritts gelesen** („exit code
  1“, „exited with code '1'“). Ein Schritt, der fehlschlug, ohne einen
  auszugeben, zeigt stattdessen *Fehlgeschlagen*.
- **Der fehlgeschlagene Test wird aus dem Text des Logs gelesen.** Vitest, Jest
  und pytest werden erkannt; jeder andere Runner, ein Build-Fehler oder ein
  abgeschnittenes Log zeigt nur das Log. Ein Pfad, den der Runner außerhalb des
  Checkouts geschrieben hat, lässt sich nicht öffnen.
- **Farben werden pro Zeile berechnet.** Eine Farbe, die ein Werkzeug in einer
  Zeile öffnet und in einer anderen schließt, erscheint nur in der ersten; fast
  jeder Runner setzt jede Zeile zurück, daher fällt das selten auf.
- **Der Umbruch geht von Text fester Breite aus.** Eine Zeile voller breiter
  Zeichen (Emoji, CJK) kann etwas vor dem Rand umbrechen. Ohne Umbruch scrollen
  lange Zeilen seitwärts, während die Schrittköpfe stehen bleiben.
- **PR-Nummern hängen davon ab, was der Host sagt.** GitHub nennt den Pull
  Request nur für Läufe aus demselben Repository, nicht aus einem Fork; GitLab
  nennt ihn bei Merge-Request-Pipelines und Azure bei PR-Builds. Forgejo-Läufe
  tragen keinen Link.
- **Der Name des Runners kommt vom Host** — GitHubs Runner, GitLabs
  Runner-Beschreibung, Azures Agent. Forgejo-Server, die ihn nicht melden, zeigen
  keinen.
- **Das Token braucht CI-Zugriff.** Ein fein granuliertes GitHub-Token braucht
  *Actions: read* zum Auflisten und *Actions: write* zum erneuten Ausführen,
  Abbrechen oder Auslösen; ein klassisches braucht `repo`. Ein GitLab-Token braucht
  `read_api` zum Auflisten und `api` für die Knöpfe. Ein Azure-Token braucht
  *Build: read* (und *Build: read & execute* für die Knöpfe); ohne es bleiben die
  Seite und die Badges leer, statt fehlzuschlagen.
- **Azure-Badges reichen nur 100 Builds zurück.** Ein älterer Commit hat kein
  Badge, obwohl die Seite CI-Läufe seinen Build noch listet.
- **Azures erneutes Ausführen ist „Fehlgeschlagene wiederholen“.** Es funktioniert
  bei YAML-Pipelines mit Stages; eine klassische Pipeline kann es ablehnen, und die
  Seite zeigt die Antwort des Hosts.
- **Einen Workflow auszulösen fragt nicht nach seinen Eingaben.** Einen
  GitHub-Workflow oder eine GitLab-Pipeline mit Pflichteingaben ohne Standardwert
  lehnt der Host ab, mit seiner eigenen Meldung.
- **Forgejo ist schreibgeschützt, und nur auf neueren Servern.** Ältere Forgejo-
  und Gitea-Server haben keine API zum Auflisten von Läufen; die Seite sagt, dass
  der Host nicht unterstützt wird, und die Graph-Badges funktionieren weiter über
  die Commit-Status. Ein Repository, das das Token nicht sehen kann, erscheint als
  Zugriffsfehler, nicht als „nicht unterstützt“.
- **Bitbucket hat keine Laufseite.** Auf Data Center ist CI ein externes System
  (Jenkins, Bamboo…), das nur einen Status meldet — dieser Status ist das
  Graph-Badge. bitbucket.org Pipelines wird nicht unterstützt.
- **Ein Remote.** Die Seite liest `origin`; Läufe auf dem anderen Remote eines
  Forks werden nicht gelistet.

**Siehe auch:** [Lokale CI](local-ci.md) · [Hosting & Pull Requests](hosting.md)
