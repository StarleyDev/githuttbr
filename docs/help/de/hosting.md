---
title: Hosting & Pull Requests
category: Sync & viele Repos
order: 56
summary: PRs überall erstellen; auf GitHub und GitLab reviewen und mergen.
keywords: pull request schließen wieder öffnen aufgeben ablehnen entwurf bereit für review zurück zum entwurf reviewer zuständige labels review anfordern close pull request reopen abandon decline draft ready for review mark ready move to draft pull request PR merge request reviewers assignees labels request review GitHub GitLab Bitbucket Azure DevOps review prüfen freigeben approve mergen issues benachrichtigungen token GitHub Enterprise Server GHES self-hosted on-premises selbst verwaltet self-managed GitLab-Server mehrere GitLab-Instanzen Data Center Stash HTTP access token
source: eac4cc7ddcc7022edd096f72429e98fe52fc9b31
---

# Hosting & Pull Requests

## Erstellen

Erstelle einen Pull (oder Merge) Request, ohne die App zu verlassen:
Branch-Auswahllisten, Titel und Beschreibung vorausgefüllt aus den Commits des
Branches, ein Draft-Schalter und die Personen und Labels, mit denen er ankommen
soll. Bevor du auf **PR erstellen** drückst, sagt dir der Dialog auch, was der
Pull Request mitbringt und ob er sich sauber mergen lässt — so zeigt sich ein
falsches Ziel oder ein vergessenes Rebase hier und nicht erst auf dem Host.

![Einen Pull Request erstellen: die Branch-Karte mit 4 Commits, 4 Dateien und ohne Konflikte, ein feat-Titel, ein Reviewer, eine zuständige Person und zwei Labels](../../screenshots/create-pr.webp)

### Was der Dialog zeigt

| Teil | Was er dir sagt |
|---|---|
| **Kopf** | Das Repository und der Host, an den der Request geht (GitHub, GitLab, Bitbucket, Azure DevOps, Forgejo) |
| **Von → Nach** | Die beiden Branches, jeder mit einem Symbol: ein Branch für einen, den du hier hast, eine Wolke für einen, der nur auf dem Remote liegt |
| **Was hineinkommt** | Wie viele Commits und Dateien, die hinzugefügten und entfernten Zeilen, und **Keine Konflikte mit main** oder **Konflikte mit main** (darüberfahren zeigt die Dateien). **Commits anzeigen** klappt ihre Betreffzeilen an Ort und Stelle auf |
| **Quellzeile** | Wie die Quelle auf dem Remote steht — siehe die Tabelle unten |
| **Titel** | Der Conventional-Commits-Typ als farbiger Chip, in denselben Farben wie in der Pull-Request-Liste, und ein Zeichenzähler gegen 72 |
| **Beschreibung** | Der Markdown-Editor mit **KI-Entwurf** neben seiner Beschriftung. Schreiben beginnt mit etwa zehn Zeilen, und an seiner Unterkante lässt er sich größer ziehen; die Vorschau beginnt genauso hoch und scrollt innen, damit eine lange Beschreibung den Dialog nie streckt |
| **Reviewer:innen, Zuständige, Labels** | Je eine Zeile in einer gemeinsamen Karte: die Auswahl als Chips, dann **+ hinzufügen**, um weitere zu tippen und zu wählen |
| **Optionen** | **Als Entwurf erstellen** und **Nach dem Erstellen im Browser öffnen**, nebeneinander |

Die Zahlen stammen aus demselben Vergleich, den die Vorbelegung nutzt, und die
Konfliktprüfung ist die, die [Konflikt-Radar](conflict-radar.md) ausführt: Git
mergt die beiden Branches im Speicher und meldet, welche Dateien kollidieren
würden, ohne dein Arbeitsverzeichnis, deinen Index oder irgendeinen Branch
anzufassen.

*Grenzen:* Die Konfliktprüfung arbeitet mit dem, was dieser Rechner hat: deiner
Kopie der Quelle und dem Ziel, wie es zuletzt gefetcht wurde. Ein Konflikt, den
der Host mit Commits sieht, die du nicht gefetcht hast, erscheint hier nicht.
Mit einem Git älter als 2.38 (kein `merge-tree --write-tree`) bleibt die Prüfung
stumm, statt zu raten. Enthält das Ziel schon die ganze Quelle, sagt die Zeile
**Bereits in main** — der Pull Request hätte nichts mitzubringen. Die 72 des
Zählers ist die Stelle, an der Listen und Benachrichtigungen Titel abschneiden;
darüber wird er bernsteinfarben, hindert dich aber nie am Erstellen.

### Welche Branches du wählen kannst

Ein Pull Request wird zwischen Branches des Hosts geöffnet, deshalb listen beide
Auswahlen jeden Branch: die lokalen und — mit einem Wolkensymbol — die, die nur
auf dem Remote existieren, auf dem der Pull Request geöffnet wird. Unter der
Quelle sagt eine Zeile, wie es um sie steht:

| Die Quelle ist… | Was der Dialog tut |
|---|---|
| **Hier und dort, auf demselben Stand** | *Auf dem Stand von origin.* — nichts zu tun |
| **Nur auf dem Remote** | Nichts zu tun: Der Pull Request wird von dort geöffnet, und die Vorbelegung liest die Kopie des Remotes. **Auch hierher holen** legt einen lokalen Branch davon an, ohne zu ihm zu wechseln |
| **Nur auf diesem Rechner** | **PR erstellen** wartet: Der Host hat nichts, wovon er ihn öffnen könnte. **Nach origin pushen** schickt ihn hin, und die Zeile verschwindet |
| **Hier und dort, mit ungepushten Commits** | Eine Warnung mit der Anzahl — der Pull Request zeigt nur, was auf dem Remote ist — und dasselbe **Nach origin pushen** |

Remote-Branches sind die, die der letzte Fetch geholt hat: Ein Branch, der
seitdem von einem anderen Rechner gepusht wurde, erscheint nach einem Fetch.

### Was die Vorbelegung zählt

Titel, Beschreibung und **KI-Entwurf** beschreiben, was der Host als Änderungen
des Pull Requests zeigen wird — also werden sie so gemessen, wie der Host misst:
gegen die Kopie des **Remotes** vom Ziel-Branch (`origin/main`), nicht gegen
dein lokales `main`. Das zählt nach `git pull origin main` auf einem
Feature-Branch: Der Merge holt Upstream-Arbeit herein, während dein lokales
`main` bleibt, wo es war, und ein Vergleich mit dem lokalen Branch würde jeden
Upstream-Commit auflisten, als wäre er deiner.

- Beim Öffnen holt der Dialog genau diesen einen Branch vom Remote — leise, ohne
  Passwortabfrage und mit kurzem Timeout —, damit der Vergleich aktuell ist.
- Nur deine eigenen Commits werden aufgelistet. Merge-Commits bleiben weg, und
  ebenso alles, was das Ziel auf dem Remote schon enthält.
- Der Diff, den die KI liest, sind die Änderungen des Branches seit seiner
  Abzweigung vom Remote-Ziel (`git diff origin/main...feature`).
- Das Remote ist das, auf dem der Dialog den PR erstellt; ohne Treffer das
  Upstream-Remote des Quell-Branches, sonst `origin`.

*Grenzen:* Offline, oder wenn das Remote den Fetch verweigert, nutzt der
Vergleich das zuletzt gefetchte `origin/main`, und ein kleiner Hinweis unter den
Branch-Auswahlen sagt das — hat sich Upstream seitdem bewegt, kann die Liste
Commits enthalten, die der Host nicht zeigen würde. Hat das Remote gar keinen
solchen Branch, springt der lokale Branch ein, ebenfalls mit Hinweis. Der Fetch
aktualisiert `origin/<ziel>` und sonst nichts; deine lokalen Branches werden nie
bewegt. Der Pull Request selbst ist in keinem Fall betroffen — der Host berechnet
seine Commits selbst.

### Nachdem du auf Erstellen drückst

Der neue Pull Request steht in der App: Der Bereich **PULL REQUESTS** der
Seitenleiste wird sofort aktualisiert, und eine Meldung — *PR #12 erstellt.
Verfolge ihn unter PULL REQUESTS in der Seitenleiste.* — trägt einen Link
**In der App ansehen**, der ihn auf seiner eigenen Seite öffnet, derselben, die
ein Klick in der Liste öffnet (siehe [Reviewen](#reviewen--github-und-gitlab)
dafür, was jeder Host dort zeigt).

Der Browser bleibt zu, solange du ihn nicht verlangst. Hake **Nach dem Erstellen
im Browser öffnen** an, und die Seite des neuen Requests auf dem Host öffnet sich
zusätzlich, wie vor dieser Option. Die Wahl wird auf diesem Rechner für den
nächsten Pull Request gemerkt; anfangs ist sie aus.

**Im Browser öffnen** unten links ist etwas anderes: Es erstellt hier nichts und
öffnet die eigene *Compare*-Seite des Hosts mit den beiden Branches eingetragen.

*Grenzen:* Der Bereich listet die Pull Requests von `origin`. Wurde der Dialog
für ein anderes Remote geöffnet, öffnet **In der App ansehen** den neuen Request
trotzdem, aber der Bereich listet ihn nicht. Die Meldung mit dem Link verblasst
nach ein paar Sekunden; der Request ist dann einen Klick entfernt im Bereich
(origin) oder auf dem Host.

### Reviewer:innen, Zuständige und Labels

Ein Pull Request ohne Reviewer:innen wartet, bis ihn jemand bemerkt; einer ohne
Labels überspringt die Triage, auf die sich das Team verlässt. Deshalb fragt der
Dialog gleich danach, als Auswahlfelder: Tippe einen Teil eines Logins, Namens
oder Labels, öffne die Liste mit ↓ (oder Enter), wähle mit ↑/↓ und Enter (oder
der Maus), und jede Wahl wird zu einem Chip, den × — oder Rücktaste in einem
leeren Feld — entfernt. Enter fügt nie eine Zeile hinzu, die du nicht siehst: Bei
geschlossener Liste öffnet es sie nur, und solange eine Eingabemethode
(Japanisch, Chinesisch, Koreanisch) zusammensetzt, gehören die Tasten ihr. Tab
geht weiter und schließt die Liste. Labels zeigen ihre Farbe, Personen ihr Bild,
wo der Host eines liefert.

Text, der beim Drücken von **Erstellen** in einem Feld steht, wird nicht
weggeworfen. Nennt er genau eine Zeile der Liste (einen Login oder ein Label,
ohne Groß-/Kleinschreibung), wird diese Zeile hinzugefügt; nimmt das Feld
getippte Einträge an (ein neues Label oder einen Login, wo die Liste nicht
gelesen werden konnte), wird der Text so übernommen, wie er ist. Ein Feld, das
nur Listenzeilen annimmt, hätte nichts hinzuzufügen, also wird dort
unpassender Text verworfen, statt das Erstellen zu blockieren. Ein Login darf
mit `@` getippt werden — `@ana` wird als `ana` gesendet.

Alle drei sind optional. Lässt du sie leer, ist der Request genau der, den die
App schon immer geschickt hat. Die Auswahl wird beim Öffnen des Dialogs gelesen
— eine kleine Zeile *Wird geladen…* erscheint solange — und ein paar Minuten
behalten, damit erneutes Öffnen den Host nicht wieder fragt. Dieses Gedächtnis
gilt pro Konto: Wechselst du das Profil oder änderst ein Token, werden die
Listen neu gelesen. Passiert das bei offenem Dialog, wird auch die bisherige
Auswahl geleert — Personen und Labels aus den Listen eines Kontos werden nie
unter einem anderen gesendet.

Das Lesen der Auswahl rührt deine gespeicherten Zugangsdaten nie an. Kann das
Token eine Liste nicht lesen — etwa ein Azure-DevOps-PAT nur mit dem Scope Code,
das keine Teams lesen kann —, sagt das betroffene Feld das, und der Rest des
Dialogs funktioniert wie zuvor; die gespeicherte Git-Anmeldung, die der Pull
Request und deine Pushes nutzen, bleibt unberührt.

Dasselbe gilt nach dem Erstellen. Nur das Erstellen selbst darf eine
gespeicherte Git-Anmeldung ersetzen, die der Host abgelehnt hat (und nur
einmal); die folgenden Aufrufe — Azure-DevOps-Labels, GitHubs Reviewer:innen,
Zuständige und Labels — nutzen die Anmeldung, mit der das Erstellen geklappt
hat, und entfernen nie gespeicherte Zugangsdaten. Ein Label, das Azure DevOps
ablehnt, weil dein Konto keine Tag-Definitionen anlegen darf, kostet die Labels,
mehr nicht.

Ein Remote auf einem Bitbucket Data Center, dessen Pfad die App nicht als
Repository lesen kann (`<server>/scm/PROJECT/repo.git`), wird mit einer Meldung
abgelehnt, die das sagt. Es fällt nie auf bitbucket.org zurück, also wird das
Token des Data Center nie dorthin geschickt.

Jeder Host nimmt etwas anderes an, und der Dialog zeigt nur die Felder, die der
Host des Repositorys unterstützt:

| Host | Reviewer:innen | Zuständige | Labels | Auswahl kommt von |
|---|---|---|---|---|
| **GitHub**, GitHub Enterprise Server | ✓ | ✓ | ✓ | Den zuweisbaren Benutzern des Repositorys; seinen Labels, oder ein neues getipptes |
| **GitLab**, gitlab.com und selbst verwaltet | ✓ | ✓ | ✓ | Den Mitgliedern des Projekts, geerbte eingeschlossen; seinen Labels, oder ein neues getipptes |
| **Azure DevOps** | ✓ | — | ✓ | Den Teams des Projekts und ihren Mitgliedern; Labels werden frei getippt |
| **Bitbucket** (bitbucket.org) | ✓ | — | — | Den Mitgliedern des Workspace, sonst den Standard-Reviewern des Repositorys |
| **Bitbucket Data Center** | ✓ | — | — | Den Benutzern, die das Repository lesen dürfen |
| **Forgejo** | — | — | — | Es werden keine Felder gezeigt |

Wie jeder sie setzt:

- **GitHub** öffnet den Pull Request zuerst und fordert dann die Reviews an,
  fügt die Zuständigen hinzu und setzt die Labels — drei Aufrufe nach dem
  Erstellen.
- **GitLab**, die Reviewer:innen von **Azure DevOps** und beide **Bitbucket**s
  schicken sie mit dem Erstellen selbst. Azure-Labels folgen, ein Aufruf pro
  Label.
- Lehnt **Azure DevOps** oder eines der **Bitbucket**s das Erstellen wegen der
  Reviewer:innen ab — jemand ohne Zugriff, der Autor, ein inzwischen entferntes
  Konto —, erstellt die App den Pull Request noch einmal ohne sie und sagt dir,
  dass die Reviewer:innen nicht gesetzt wurden. Sie wiederholt nur nach einer
  Validierungsantwort (400 oder 409, oder dem 404 des Data Center für einen
  unbekannten Benutzernamen), die bedeutet, dass nichts erstellt wurde, also wird
  ein Pull Request nie doppelt geöffnet; ein Anmeldefehler, ein Serverfehler oder
  eine abgebrochene Verbindung wird gemeldet, wie er kam, und eine Ablehnung, die
  der Host einem anderen Feld (bitbucket.org) oder einer anderen Ursache (ein
  doppelter Pull Request im Data Center) zuschreibt, wird nicht wiederholt.

*Grenzen:*

- **Du wirst nicht als dein eigener Reviewer angeboten** auf GitHub oder
  Bitbucket: Beide lehnen den Autor ab. GitLab und Azure DevOps erlauben es,
  dort stehst du also in der Liste.
- **Die Listen enden bei tausend** Personen oder Labels, gelesen in Hunderter-
  Schritten. Azure DevOps liest die Mitglieder der ersten zehn Teams des Projekts
  (bis zu 500 je Team); jedes Team wird trotzdem selbst als Reviewer angeboten.
  Eine Liste von Bitbucket Data Center endet bei denselben tausend. Auf
  bitbucket.org wird die Liste ebenso markiert, wenn das Token die Mitglieder
  des Workspace nicht auflisten darf und stattdessen nur die Standard-Reviewer
  des Repositorys angeboten werden. Eine Liste, die durch einen dieser Gründe
  gekürzt wurde — oder durch ein Team, dessen Mitglieder nicht gelesen werden
  konnten —, sagt unter dem Feld *Diese Liste ist möglicherweise unvollständig*,
  damit ein fehlender Name nicht für jemanden ohne Zugriff gehalten wird.
- **Neue Labels lassen sich tippen** auf GitHub, GitLab und Azure DevOps: Ein
  Name, der nicht in der Liste steht, wird als *„…“ hinzufügen* angeboten, und
  der Host legt das Label an. Azure DevOps hat gar keine Label-Liste zum Lesen,
  dort wird das Feld also nur getippt. Zuständige gibt es dort nicht.
- **Bitbucket hat keine Zuständigen und keine Labels** an Pull Requests, weder
  in der Cloud noch im Data Center.
- **Eine Liste, die das Token nicht lesen darf** — ein GitLab-Token ohne den
  richtigen Scope, ein Bitbucket-Token, das keine Workspace-Mitglieder auflisten
  kann, bei einem Repository ohne Standard-Reviewer — bekommt einen Hinweis
  dazu, und der Pull Request lässt sich trotzdem erstellen. Wo eine Person per
  Login benannt wird (GitHub, Bitbucket Data Center), bleibt das Feld nutzbar:
  Login tippen und Enter drücken. Wo der Host eine interne ID will (GitLab,
  bitbucket.org, Reviewer:innen in Azure DevOps), die niemand tippen könnte, ist
  das Feld deaktiviert. Labels lassen sich immer tippen.
- **Eine Wahl, die der Host nachträglich ablehnt,** macht den Pull Request nicht
  rückgängig: Er wird wie üblich erstellt, gelistet (und im Browser geöffnet,
  falls du das angehakt hast), und eine zweite Meldung nennt, was nicht gesetzt
  werden konnte (etwa *Reviewer:innen*), damit du es auf dem Host nachträgst. Das
  deckt ab: GitHub lehnt eine Review-Anfrage ab, GitHub überspringt still eine
  zuständige Person, die es nicht annimmt (die Zuständigen in seiner Antwort
  werden mit deiner Auswahl abgeglichen), GitLab lässt still eine Person ohne
  Zugriff fallen, Azure DevOps oder Bitbucket weist eine Person rundweg ab (siehe
  die Wiederholung oben), und ein Host lässt eine gewählte Person weg.
  Reviewer:innen, die der Host von sich aus hinzufügt — etwa die
  Standard-Reviewer von Bitbucket —, zählen nicht zu deiner Auswahl: Jede Wahl
  wird per Name oder ID gesucht.

Funktioniert mit **GitHub, GitLab, Bitbucket und Azure DevOps**. Offene PRs/MRs
für alle vier werden in der Seitenleiste aufgelistet.

Starte einen aus dem [Branch-Vergleich](merging.md#compare-any-two-refs), aus
dem Graph, über das `+` im PR-Panel oder aus einem Issue heraus (was `Closes #N`
einträgt).

Der Branch-Vergleich bietet **PR erstellen…** nur an, wenn das Profil, das das
Repository nutzt, auf diesem Host etwas zum Anmelden hat — ein Token oder eine
verknüpfte Anmeldung. Direkt nach dem Start, solange gespeicherte Tokens noch im
Schlüsselbund verschlossen sind, bietet er den Knopf trotzdem an, statt den
Schlüsselbund nur fürs Zeichnen zu fragen: Ein Klick entsperrt den Speicher, und
der Dialog sagt klar, wenn sich dort kein Konto findet.

## Stapel in der Liste

Pull Requests, die aufeinander sitzen, klappen zu einer Zeile zusammen: mit
Stapelsymbol, dem Branch, auf dem die Kette landet, und wie viele es sind.
Aufklappen zeigt die Kette in Leserichtung — Blatt zuerst, hinunter zur Basis —
mit einem kleinen Pfeil unter jeder Zeile, der nennt, wohin sie gemergt wird. Die
Richtung steht damit auf dem Bildschirm, statt aus vier Basen erschlossen zu
werden.

Zwei Dinge bilden so eine Gruppe: GitHubs eigene Stapelnummer, wenn die Pull
Requests zu einem [nativen Stapel](stacks.md) gehören, und sonst die Refs selbst
— ein Pull Request, dessen Basis der Head eines anderen ist, sitzt auf ihm. Die
zweite Regel ist der Grund, warum das auch auf GitLab, Bitbucket und Azure
DevOps funktioniert, und für Ketten von früher.

![Ein Stapel in der Pull-Request-Liste](../../screenshots/pr-stack-list.webp)

Jede Zeile trägt den Zustand der **Checks** ihres Heads — für die Zahlen darüber
fahren — und auf GitHub auch die bereits geschlossenen oder gemergten Ebenen, die
eine Liste offener Pull Requests verstecken würde. Eine Ebene über einer
**geschlossenen** gilt als blockiert: ihre eigenen Checks mögen grün sein, aber
der Branch, auf den sie zielt, wird nie landen. Die Aktionen der Zeile erscheinen
beim Überfahren, damit der Titel die Breite behält.

Die Checks zu lesen kostet eine Anfrage pro Pull Request, und nur beim
Aktualisieren der Liste.

## Deine Pull Requests im Ursprungs-Repository eines Forks

In einem Fork zählen meist die Pull Requests, die du im Repository geöffnet hast,
von dem du geforkt hast — und die liegen dort, nicht in deinem Fork. Hat ein
Repository einen Remote `upstream`, der auf ein anderes GitHub-Repository als
`origin` zeigt, fragt die Liste deshalb auch `upstream` nach offenen Pull
Requests und behält **nur die, deren Branch aus deinem Fork kommt**. Sie
erscheinen unter denen deines Forks, unter einer Überschrift mit dem Namen des
Ursprungs, **Auf owner/repo**. Ein Klick öffnet dieselbe Detailansicht, mit
Checks und Review, im Ursprungs-Repository.

![Der eigene Pull Request des Forks, darunter seine Pull Requests im Ursprung unter On example/pr-ready-branch](../../screenshots/fork-upstream-prs.webp)

*Grenzen:* nur GitHub, und nur ein Remote namens `upstream`. Die übrigen Pull
Requests des Ursprungs bleiben absichtlich draußen: Das ist dessen Warteschlange,
nicht deine Arbeit. Stapel und Branch-Abfragen arbeiten weiter nur mit der Liste
von `origin`. Den Ursprung abzufragen kostet eine Anfrage mehr pro Aktualisierung.

## Reviewen — GitHub und GitLab

![Pull-Request-Seite mit Unterhaltung und Reviewer-Seitenleiste](../../screenshots/pull-request-page.webp)

Ein Klick auf einen Pull Request öffnet ihn als **eigene Seite**. Sie hängt an
ihrem Repository wie das Wiki: ein Symbol mit der PR-Nummer am Tab des
Repositorys oder an seinem Chip in einer Gruppe. Ein erneuter Klick auf das
Symbol oder auf den Namen des Repositorys führt zurück. **In neuem Tab öffnen**
im Rechtsklickmenü des PRs gibt ihm stattdessen einen eigenen Tab. Ist das
Repository nirgends geöffnet, öffnet sich der PR in einem eigenen Tab.

Die Arbeit passiert in der Hauptspalte, und die Seitenleiste sagt, was der PR
*ist*, ohne dass du scrollen musst. Mit eingeschalteter KI reviewt der ✨-Knopf
in der Kopfzeile den Diff des PRs so, wie der Host ihn meldet — das klappt
auch für einen Branch, den du nie geholt hast (ein Fork, der eines anderen).

Die Hauptspalte hat drei Bereiche:

| Bereich | Was er enthält |
|---|---|
| **Unterhaltung** | Beschreibung, Kommentare und Inline-Review-Threads (`datei:zeile`, mit Antworten). Nur die Unterhaltung scrollt: Das Kommentarfeld mit kommentieren / freigeben / Änderungen anfordern und die Merge-Box (Merge, Squash oder Rebase) bleiben unten fest, sodass ein langer Pull Request sie nie außer Reichweite schiebt |
| **Dateien** | Jede geänderte Datei und der Diff der gewählten neben der Liste, mit Syntax-Hervorhebung und Änderungen auf Wortebene (geheim aussehende Dateien maskiert, wenn diese Einstellung an ist). Eine ✓-„Gesehen“-Liste merkt sich deinen Fortschritt. Eine Datei, für die der Host keinen Diff schickt (binär oder zu groß), verlinkt auf den Host |
| **Checks** | Wie die CI des Head-Commits gelaufen ist und warum sie fehlschlug — siehe [den Tab Checks](#der-tab-checks). Jeder Lauf des Repositorys — nicht nur die dieses Pull Requests — steht auf der Seite [CI-Läufe](ci-runs.md) |

Die Seitenleiste zeigt:

| Zeile | Zeigt |
|---|---|
| **Autor** | Wer ihn geöffnet hat, und wann |
| **Status** | Offen, Entwurf, gemergt (von wem, wann) oder geschlossen; Konflikte mit dem Ziel |
| **Reviewer** | Die letzte Entscheidung jedes Reviewers (freigegeben, Änderungen angefordert, kommentiert) und wer noch aussteht, Teams eingeschlossen |
| **Zuständige, Labels, Meilenstein** | Wie auf dem Host gesetzt, Labels in ihren eigenen Farben |
| **Branches** | Quelle → Ziel, und der Fork, aus dem er kommt |
| **Änderungen** | Geänderte Dateien, Commits, hinzugefügte und entfernte Zeilen, mit Balken |
| **Checks** | Bestanden / fehlgeschlagen / läuft, einen Klick vom Bereich Checks entfernt |
| **Beteiligte** | Alle, die mitgewirkt haben |
| **Aktivität** | Wann er geöffnet und zuletzt aktualisiert wurde |

GitLab meldet für einen Merge Request keine Zeilensummen; sie werden aus der
Dateiliste summiert, sobald sie geladen ist. Eine Zeile, die der Host nicht
meldet, fällt weg.

Wenn jemand mitten im Review force-pusht, zeigt dir [was sich seitdem geändert hat](range-diff.md)
genau, was sich bewegt hat.

### Der Tab Checks

Ein roter Check beantwortet eine Frage schlecht: *was* kaputtgegangen ist. Der
Tab Checks beantwortet sie ohne Umweg über die Website der CI. Die Beschriftung
des Tabs trägt eine rote Zahl der fehlgeschlagenen Checks, du weißt es also,
bevor du ihn öffnest.

![Der Tab Checks: eine Zusammenfassung des Laufs, der aus dem Log gelesene fehlgeschlagene Test und das nummerierte Log](../../screenshots/pr-check-log.webp)

- **Die Zusammenfassung** oben sagt, wie viele Checks fehlgeschlagen sind (oder
  dass alle bestanden haben, oder wie viele noch laufen), auf welchem Commit,
  wann der letzte fertig wurde und wie lange sie zusammen gebraucht haben.
  **Fehlgeschlagene erneut ausführen** startet die fehlgeschlagenen Jobs auf dem
  Host neu; **CI-Läufe öffnen** öffnet die Seite [CI-Läufe](ci-runs.md) des
  Repositorys.
- **Eine Karte pro Check**, mit Ergebnis und Dauer. Ein fehlgeschlagener Check
  öffnet sich von selbst; ein bestandener bleibt eine Zeile bis **Log ansehen**.
  **Log kopieren** kopiert das Log als reinen Text; **Auf dem Host ansehen →**
  öffnet den Check auf der Website des Hosts.
- **Der fehlgeschlagene Test.** Ist das Log ein Lauf von **vitest**, **jest**
  oder **pytest**, nennt die Karte die fehlgeschlagenen Tests, den Fehler und
  die Stelle: Der `pfad:zeile`-Chip und **Im Editor öffnen** öffnen die Datei an
  dieser Zeile in deinem [Editor](editor.md), und **Im PR-Diff ansehen** wechselt
  zum Tab Dateien auf diese Datei, wenn der Pull Request sie ändert.
- **Das vollständige Log** klappt unter der Karte auf, nummeriert, mit Farben,
  und die Zeilen, die einen Fehler markieren, sind hervorgehoben. Sehr lange
  Logs zeigen ihre letzten paar tausend Zeilen, nummeriert ab dem echten Anfang.

Wo jeder Host steht:

| Host | Log in der App | Zeiten und Commit | Fehlgeschlagene erneut ausführen |
|---|---|---|---|
| GitHub | Jobs von GitHub Actions | Ja | Ja — der Workflow-Lauf des Jobs |
| GitLab | Pipeline-Jobs | Ja | Ja — wiederholt die fehlgeschlagenen Jobs der Pipeline |
| Azure DevOps | Build-Validierung und Pipeline-Status | Nein | Build-Validierung — wiederholt die fehlgeschlagenen Jobs des Builds |
| Forgejo | Jobs von Forgejo Actions | Aus dem Status, die Zeit zählt also das Warten in der Warteschlange mit | Nein — Forgejo hat keine API dafür |
| Bitbucket Data Center | Nein | Nein | Nein |

Grenzen:

- Der fehlgeschlagene Test wird aus dem Text des Logs gelesen, nicht aus einem
  Testbericht. Ein anderer Runner, ein Fehler, bevor die Tests liefen (ein
  Build- oder Installationsfehler), oder ein Log, das vor dem Fehlerabschnitt
  abgeschnitten ist, zeigt wie bisher nur das Log. Höchstens zwanzig Fehler
  werden aufgelistet.
- Ein Pfad, den das Log als Pfad der CI-Maschine ausgibt
  (`/home/runner/work/…`), wird nach Möglichkeit in einen Pfad im Repository
  zurückverwandelt; einer, bei dem das nicht geht, wird angezeigt, aber nicht
  geöffnet.
- Ein Check einer anderen App (ein Coverage- oder Sicherheitsdienst) hat kein
  Log in der App: **Auf dem Host ansehen →** ist der einzige Weg hinein.

### Schließen, wieder öffnen und Entwürfe

Versehentlich geöffnet, oder die Arbeit wird nicht mehr gebraucht? Neben dem
Merge-Bereich schließt **PR schließen** den Pull Request, ohne zu mergen. Es
fragt vorher und sagt, was bleibt: der Branch, seine Commits und die
Unterhaltung. Ein geschlossener Pull Request zeigt in der Zeile Status der
Seitenleiste **PR wieder öffnen**, das das Schließen rückgängig macht.

**Zurück zum Entwurf** macht einen offenen Pull Request wieder zum Entwurf —
nicht bereit, niemand um ein Review gebeten —, und **Bereit für Review** holt
einen Entwurf wieder heraus. Jedes macht das andere rückgängig.

Nach einem Merge, einem Schließen oder einem Entwurfswechsel zeigt die Seite den
neuen Zustand sofort, und ihre Schaltflächen ziehen nach. Manche Hosts
beantworten die nächste Abfrage noch einen Moment lang mit dem alten Zustand —
Azure DevOps schließt einen Merge im Hintergrund ab —, also behält die Seite den
neuen und liest den Pull Request ein paar Mal neu, über etwa zehn Sekunden, bis
der Host zustimmt.

| Host | Schließen | Entwurf |
|---|---|---|
| GitHub, GitHub Enterprise | Geschlossen | Der Entwurfsstatus des Hosts |
| GitLab | Geschlossen | Der Titel beginnt mit *Draft:* — GitLabs eigener Weg |
| Azure DevOps | **Abandoned** (aufgegeben), sein Wort für geschlossen | Der Entwurfsstatus des Hosts |
| Bitbucket Data Center | **Declined** (abgelehnt), sein Wort für geschlossen | Der Entwurfsstatus des Hosts (8.18 oder neuer) |
| Forgejo | Geschlossen | Der Titel beginnt mit *WIP:* — Forgejos eigener Weg |

Grenzen: Wer das darf, entscheidet der Host — meist der Autor und die Maintainer
des Repositorys —, und seine Ablehnung wird so angezeigt, wie er sie formuliert.
Schließen löscht den Branch nicht; das erledigt [Branches
aufräumen](branch-cleanup.md).

GitLab-Unterschiede, offen gesagt: GitLab hat keinen einzelnen „Review
abschicken“-Aufruf, daher nutzt **Freigeben** den Freigabe-Endpunkt, und
**Änderungen anfordern** nimmt deine Freigabe zurück und postet deinen
Kommentar. **Rebase-Merge** wird nicht angeboten — GitLab entscheidet Merge-Commit
oder Fast-Forward nach den Projekteinstellungen, also zeigt das Merge-Menü nur
Merge und Squash. Inline-Threads zeigen Datei und Zeile, aber nicht den
umgebenden Diff-Abschnitt, den GitLabs API nicht liefert. Review und Merge
funktionieren auf gitlab.com und auf einem [selbst betriebenen GitLab](#selbst-betriebenes-gitlab).
Bitbucket öffnet sich fürs Review weiterhin im Browser.

Azure-DevOps-Unterschiede: Freigeben gibt deine Stimme ab (*Approved*);
**Änderungen anfordern** stimmt *Waiting for author*. Den PR abschließen geht
mit Merge, Squash oder Rebase. Azure listet die geänderten Dateien eines PRs,
schickt aber keinen Diff, also holt die App beide Versionen jeder Datei und
berechnet den Diff selbst — für die ersten 200 Dateien; eine Binärdatei oder
eine zu große Änderung verlinkt auf den Host. Personen erscheinen als
Initialen, weil Azures Profilbilder einen angemeldeten Browser brauchen.

Die Seitenleiste listet außerdem die **mit dem PR verknüpften Work Items** —
Nummer, Titel, Typ und Status —, jedes öffnet sich im Browser. Sie zu lesen
braucht ein Token, das Work Items lesen darf (*Work Items: Read*); ohne das
fällt die Zeile einfach weg.

Zu den **Checks** gehört die **Build-Validierung** des Branches — die Pipeline,
die seine Richtlinie verlangt und die Azure als Richtlinienergebnis statt als
Status verbucht — neben jedem Status, den eine Pipeline oder eine externe CI
meldet. Ein Check, der ein Azure-Pipelines-Build dieser Organisation ist, zeigt
sein Log unter der Zeile: die fehlgeschlagenen Tasks, jeder unter seinem Namen,
oder das ganze Log jedes Jobs, wenn nichts fehlschlug, beginnend am Ende. Das
Token geht nur an Builds in der eigenen Organisation des PRs. Das Panel liest
höchstens drei Logs, die sich ein Budget von 512 KB vom Ende teilen. Logs zu
lesen braucht *Build: Read*; ohne das bietet die Zeile stattdessen den Browser
an. Ein Token, dem ein Recht fehlt, wird schlicht abgewiesen — die App hält das
nie für eine widerrufene Anmeldung und verwirft nie die Zugangsdaten, die git
nutzt.

## Selbst betriebenes GitLab

> **Beta.** Die Unterstützung für selbst verwaltetes GitLab ist neu in 4.38 und wurde gegen
> simulierte Server getestet, noch nicht gegen ein echtes selbst verwaltetes GitLab. Wenn hier
> auf deinem etwas nicht funktioniert — Anmeldung, Klonen, Pull Requests, die Reviewer-Listen —,
> [eröffne bitte ein Issue](https://github.com/StarleyDev/githuttbr/issues) mit der
> Serverversion und dem, was du gesehen hast. Lass Tokens und private Adressen weg.

Ein Firmen-GitLab hat seine eigene Adresse, und viele arbeiten mit mehr als
einem: gitlab.com für Open Source und der Firmenserver für die Arbeit, oder zwei
Firmenserver nach einer Fusion. Ein Profil hält sie alle gleichzeitig —
gitlab.com plus eine Liste selbst verwalteter Server, jeder mit eigenem Token —,
damit niemand das Profil wechseln muss, um zwischen ihnen zu wechseln.

gitlab.com ist das Token oben unter **Einstellungen → Verbundene Konten →
GitLab**. Darunter, unter **Selbst verwaltetes GitLab**, tippst du die Adresse
eines Servers — etwa `gitlab.example.corp` oder `https://example.net/gitlab` für
einen unter einem Pfad —, drückst **Server hinzufügen** und fügst dann ein Token
dafür ein. Die Zeile sagt, als welches Konto sich das Token anmeldet.

![Die Liste selbst verwalteter GitLab-Server in den Einstellungen, mit zwei hinzugefügten Servern und einer abgelehnten reinen http-Adresse](../../screenshots/gitlab-servers.webp)

Ab dann ist ein Remote auf einem dieser Server GitLab: Merge Requests werden
gelistet, geöffnet, reviewt und gemergt, und Push, Fetch und Klonen melden sich
mit dem Token dieses Servers an. Der Klon-Browser und *Repository erstellen*
bekommen eine Auswahl **Server** mit gitlab.com und jedem Server des Profils.

**Jedes Token geht nur an sein eigenes GitLab.** Welches Token ein Remote
bekommt, entscheidet sich danach, wo das Remote liegt: gitlab.com-Remotes
bekommen das gitlab.com-Token, ein Remote auf einem Server der Liste bekommt
dessen Token, und jeder andere Host bekommt nichts — die App rät nie, dass ein
unbekannter Host „wahrscheinlich GitLab“ ist. Ein gitlab.com-Token erreicht nie
einen Firmenserver, das Token eines Servers nie einen anderen, und keines von
beiden je gitlab.com. Teilen sich zwei Server einen Host, gewinnt bei
https-Remotes der mit dem längeren Pfad (`example.net/gitlab` vor
`example.net`). Tokens liegen wie alle anderen im Schlüsselbund deines
Betriebssystems, abgelegt unter der Adresse ihres Servers, und bleiben aus einem
Einstellungsexport heraus, außer du hakst die Option an, Secrets einzuschließen.

**Token auf … erstellen** öffnet die Token-Seite dieses Servers mit `api` und
`write_repository` vorausgewählt. Ein Nur-Lese-Token verbindet sich problemlos
und scheitert dann beim ersten Push.

**Upgrade von einem GitLab pro Profil.** Bevor es diese Liste gab, hatte ein
Profil eine einzige *GitLab-Adresse*, und sein Token gehörte zu dieser Adresse.
Ein solches Profil — auf der Platte, in einem alten Einstellungsexport oder im
verschlüsselten Token-Speicher — wird beim ersten Lesen umgewandelt: Die Adresse
wird der erste Server der Liste und behält ihr Token (und, falls das Profil über
eine Anmeldung auf diesem Rechner angemeldet war, diese Verknüpfung). Das Feld
für gitlab.com ist danach leer, bereit für ein eigenes gitlab.com-Token. Nichts
wird irgendwohin geschickt, wohin es vorher nicht ging: Ein Token wird nur zu der
Instanz verschoben, die es ausgestellt hat, und eines, dessen Aussteller sich
nicht bestimmen lässt, wird verworfen statt geraten — gib es erneut ein, wenn ein
Server nach dem Upgrade *Nicht verbunden* zeigt.

Grenzen:

- **Nur https.** Eine reine `http://`-Adresse wird abgelehnt, weil das Token im
  Klartext durchs Netz ginge. Ebenso eine Adresse mit Benutzername oder Passwort
  darin (das Token hat sein eigenes Feld) oder mit `?` oder `#`.
- **Server melden sich mit einem Token an.** *Mit dem Profil verknüpfen* findet
  eine gitlab.com-Anmeldung; für einen Server fügst du ein Personal Access Token
  ein. Der eigene Credential Helper von git antwortet weiterhin für Push und
  Fetch, wo das Profil nichts hat, wie bisher.
- Über ssh wird der Host verglichen, nicht der Pfad, daher lassen sich zwei
  Server auf einem Host unter verschiedenen Pfaden bei einem ssh-Remote nicht
  unterscheiden.
- Remote-Avatare werden nur für gitlab.com und github.com gezeichnet. Ein selbst
  verwaltetes Remote bekommt das schlichte Symbol, damit seine Gruppennamen nie an
  einen öffentlichen Host gehen.

## GitHub Enterprise Server

> **Beta.** Die Unterstützung für GitHub Enterprise Server ist neu in 4.38 und wurde gegen
> simulierte Server getestet, noch nicht gegen einen echten GitHub Enterprise Server. Wenn hier
> auf deinem etwas nicht funktioniert — Anmeldung, Klonen, Pull Requests, die Reviewer-Listen —,
> [eröffne bitte ein Issue](https://github.com/StarleyDev/githuttbr/issues) mit der
> Serverversion und dem, was du gesehen hast. Lass Tokens und private Adressen weg.

Ein Firmen-GitHub auf eigenen Servern — GitHub Enterprise Server, unter einer
Adresse wie `github.acme.corp` — spricht dieselbe API wie github.com, nur an einem
anderen Ort: REST unter `https://<host>/api/v3`, GraphQL unter
`https://<host>/api/graphql`. Ohne dass die App davon weiß, ist ein Remote auf
einem solchen Host „irgendein Git-Server“: Push und Fetch funktionieren, aber
keine Pull Requests, Issues oder Checks.

Füge den Server unter **Einstellungen → Verbundene Konten → GitHub → GitHub
Enterprise Server** hinzu: Adresse tippen, **Server hinzufügen** drücken, dann
ein Token dafür einfügen. Die Zeile sagt, als welches Konto sich das Token
anmeldet. Ein Profil kann mehrere Server halten, jeden mit eigenem Token, neben
seinem github.com-Token.

![Die Liste der GitHub Enterprise Server in den Einstellungen, mit einem hinzugefügten Server und einer abgelehnten reinen http-Adresse](../../screenshots/github-enterprise.webp)

Ab dann ist ein Remote, dessen Host dieser Server ist, GitHub:

| Funktioniert auf dem Server | Hinweise |
|---|---|
| Offene Pull Requests, die Pull-Request-Seite, Checks, Review, Kommentar, Merge | Wie auf github.com |
| Einen Pull Request erstellen, mit Reviewer:innen, Labels und Zuständigen | |
| Issues, Meilensteine, Releases, einen Branch für ein Issue erstellen | |
| Verknüpfte Pull Requests und Projects-Felder an einem Issue | GraphQL; siehe die Grenzen |
| CI-Status im Graph und in der Pull-Request-Liste | |
| Links zu Commit, Tag und Compare | Öffnen auf dem Server, nicht auf github.com |
| Push, Fetch und Klonen über https | Angemeldet mit dem Token dieses Servers |
| Der Klon-Browser und *Repository erstellen* | Gegen den Server, den du auswählst |

**Jedes Token geht nur an seinen eigenen Server.** Das github.com-Token wird nie
an einen Enterprise Server geschickt, das Token eines Servers nie an einen
anderen, und ein Server, der nicht in der Liste steht, bekommt gar nichts — die
App rät nie, dass ein unbekannter Host „wahrscheinlich GitHub“ ist. Ein Host zählt
auch nicht als github.com, nur weil er darauf endet: Das github.com-Token geht nur
an `github.com`, `api.github.com`, `gist.github.com` und `ssh.github.com` (ssh über
Port 443) — dasselbe gilt für `gitlab.com` (plus `altssh.gitlab.com`) und
`bitbucket.org` (plus `api.bitbucket.org` und `altssh.bitbucket.org`); jede andere
Subdomain ist ein unbekannter Host. Der Port des Servers gehört über https zu
seiner Identität, also sind `ghe.example.corp:8443` und `ghe.example.corp` zwei
Server. Tokens liegen wie alle anderen im Schlüsselbund deines Betriebssystems
und bleiben aus einem Einstellungsexport heraus, außer du hakst die Option an,
Secrets einzuschließen.

**Token auf … erstellen** öffnet die Token-Seite des Servers mit dem Scope `repo`
vorausgewählt, der Pull Requests, Issues, Checks und Pushen abdeckt. Füge
`workflow` hinzu, wenn du Änderungen an `.github/workflows` pushst, und
`read:org`, wenn die Richtlinie des Servers die Organisationsmitgliedschaft ohne
ihn verbirgt. Fine-grained Tokens funktionieren auch, wenn dein Server sie
anbietet; gib ihnen Lese- und Schreibzugriff auf *Contents*, *Pull requests* und
*Issues*.

Grenzen:

- **Nur https.** Eine `http://`-Adresse wird abgelehnt, weil das Token im
  Klartext durchs Netz ginge. Interne und private Adressen sind in Ordnung — dort
  leben die meisten Enterprise Server.
- **Nur die Adresse.** Ein Pfad, eine Query oder Benutzername und Passwort in der
  Adresse werden abgelehnt. github.com selbst wird oberhalb der Liste
  eingerichtet, nicht darin.
- **Ältere Server haben neuere Funktionen nicht.** Jede Serverversion bringt die
  API ihrer Zeit mit. Was ein Server nicht hat, bleibt still weg, statt die Seite
  scheitern zu lassen: Native Stapel, die verknüpften Pull Requests eines Issues
  (sie zeigen „konnte nicht geladen werden“) und Projects-Felder bleiben auf einem
  Server leer, der älter ist als sie.
- **Nicht auf einem Server:** Der Benachrichtigungs-Posteingang und das Hochladen
  eines SSH-Schlüssels bleiben bei github.com, und *Mit dem Profil verknüpfen* (die
  GitHub CLI oder der Helper von git) verknüpft nur github.com-Konten — ein Server
  nimmt immer ein Token.
- GitHub Enterprise Cloud mit Datenresidenz (`<name>.ghe.com`) ist nicht
  abgedeckt: Seine API liegt unter einer anderen Adresse, deshalb lehnt die Liste
  es ab. Enterprise Cloud auf github.com selbst ist einfach github.com.

## Bitbucket Data Center

> **Beta.** Die Unterstützung für Bitbucket Data Center ist neu in 4.38 und wurde gegen
> simulierte Server getestet, noch nicht gegen ein echtes Bitbucket Data Center. Wenn hier
> auf deinem etwas nicht funktioniert — Anmeldung, Klonen, Pull Requests, die Reviewer-Listen —,
> [eröffne bitte ein Issue](https://github.com/StarleyDev/githuttbr/issues) mit der
> Serverversion und dem, was du gesehen hast. Lass Tokens und private Adressen weg.

Bitbucket Data Center — und Bitbucket Server, sein Vorgänger, der dieselbe API
teilt — ist das Bitbucket, das eine Firma selbst betreibt, unter einer Adresse wie
`bitbucket.acme.corp`, oft unter einem Pfad wie `/bitbucket`. Es ist nicht
bitbucket.org unter anderem Namen: Es hat seine eigene REST-API
(`https://<host>[/<path>]/rest/api/…`), Projekte statt Workspaces und eigene
Tokens. Ohne dass die App davon weiß, ist ein Remote auf einem solchen Server
„irgendein Git-Server“: Push und Fetch funktionieren, wenn sich git selbst
anmelden kann, aber es gibt keine Pull Requests und keinen Build-Status.

Füge den Server unter **Einstellungen → Verbundene Konten → Bitbucket → Bitbucket
Data Center** hinzu: Tippe die Adresse, unter der du Bitbucket öffnest — mit
ihrem Pfad, falls sie einen hat —, drücke **Server hinzufügen** und füge dann ein
HTTP-Access-Token dafür ein. Die Zeile sagt, als welcher Benutzer sich das Token
anmeldet. Ein Profil kann mehrere Server halten, jeden mit eigenem Token, neben
seiner bitbucket.org-Anmeldung.

![Die Liste der Bitbucket Data Center in den Einstellungen, mit einem hinzugefügten Server unter einem Kontextpfad und einer abgelehnten reinen http-Adresse](../../screenshots/bitbucket-data-center.webp)

Ab dann ist ein Remote auf diesem Server Bitbucket Data Center — die https-Klon-URL
(`https://<host>[/<path>]/scm/<project>/<repo>.git`), die ssh-URL
(`ssh://git@<host>:7999/<project>/<repo>.git`) und persönliche Repositorys
(`~user`) gleichermaßen:

| Funktioniert auf dem Server | Hinweise |
|---|---|
| Offene Pull Requests in der Seitenleiste, mit Build-Status und einem 👁 bei denen, die auf dich warten | Jede Seite der Liste, nicht nur die erste |
| Die Pull-Request-Seite: Unterhaltung, Zeilenkommentare, geänderte Dateien und ihre Diffs, Checks | |
| Kommentieren, in einem Zeilen-Thread antworten, zustimmen, Änderungen anfordern | Das Urteil wird zuerst gesetzt und der Text eines Reviews danach gepostet, sodass ein fehlgeschlagenes Urteil keinen verwaisten Kommentar hinterlässt |
| Merge | Die Seite zeigt ein Veto eines Merge-Checks (*Requires 2 approvals*, …) in den eigenen Worten des Servers, getrennt von echten Konflikten, und hält **Zusammenführen** aus, bis es weg ist; die Checks werden vor dem Merge erneut abgefragt, und bei einem Veto wird nichts gemergt |
| Einen Pull Request erstellen | Titel, Beschreibung, Entwurf; Quelle und Ziel im selben Repository |
| Build-Status im Graph | Eine Anfrage findet die Commits mit Builds, dann werden nur diese gelesen. In der Pull-Request-Liste werden die 50 neuesten Heads mit Builds vollständig gelesen; ältere Zeilen zeigen keinen |
| Push, Fetch und Klonen über https | Angemeldet mit dem Token dieses Servers — auch **Klonen → URL**, für eine Adresse unter einem Server der Liste, angemeldet als das im Klon-Dialog gewählte Profil, an das das neue Repository dann gebunden wird |
| Die Seite *Pull Request erstellen* im Browser | Öffnet auf dem Server, unter seinem Pfad |

**Jedes Token geht nur an seinen eigenen Server.** Die bitbucket.org-Anmeldung
wird nie an ein Data Center geschickt, das Token eines Servers nie an einen
anderen, und ein Host, der nicht in der Liste steht, bekommt nichts. Über https
gehören Port *und* Pfad zur Identität eines Servers:
`bitbucket.acme.corp/bitbucket` und `bitbucket.acme.corp` sind zwei Server. Über
ssh, das keinen Pfad und einen eigenen Port hat, wird der Hostname verglichen.
Tokens liegen wie alle anderen im Schlüsselbund deines Betriebssystems und
bleiben aus einem Einstellungsexport heraus, außer du hakst die Option an,
Secrets einzuschließen.

**Ein Data Center, das sich einen Hostnamen mit einem anderen Server teilt.**
Wenn ein selbst verwaltetes GitLab, ein Forgejo oder ein GitHub Enterprise Server
unter demselben Hostnamen lebt — `git.acme.corp` für GitLab, `git.acme.corp:7990`
oder `git.acme.corp/bitbucket` für das Data Center —, gehört ein https-Remote zu
dem Server, unter dessen ganzer Adresse (Port und Pfad eingeschlossen) es liegt;
der längste Pfad gewinnt. Ein ssh-Remote sagt weniger. Geschrieben als
`ssh://git@git.acme.corp:7999/…` ist es das Data Center. Ein Remote, das Port 22
erreicht — die Kurzform `git@git.acme.corp:team/app.git`, die gar keinen Port
nennen kann, sowie `ssh://git@git.acme.corp/…` oder
`ssh://git@git.acme.corp:22/…` —, erreicht den ssh-Daemon auf Port 22, nicht den
7999 des Data Center, und zählt als der *andere* Anbieter auf diesem Hostnamen,
solange es genau einen anderen gibt. Ein `ssh://`-Remote auf irgendeinem anderen
Port, auf einem Hostnamen, den sich zwei Anbieter teilen, bleibt unerkannt —
keine Pull Requests und kein Token dafür —, statt geraten zu werden, und der
Bereich Pull Requests sagt das, statt eine leere Liste zu zeigen. Nutze in diesem
Aufbau das https-Remote.

Die Grenze: Ein Port-22-Remote wird danach gelesen, was git selbst damit tun
würde. Schickt deine `~/.ssh/config` diesen Hostnamen auf Port 7999, liest die
App diese Datei nicht und behandelt das Remote als das des anderen Anbieters.
Schreibe das Remote als `ssh://git@host:7999/…` oder nutze https.

**Zwei Anbieter auf einer Adresse.** Nennen zwei Anbieter in den Einstellungen
genau dieselbe Serveradresse — etwa dasselbe GitLab noch einmal als Forgejo
hinzugefügt —, lässt sich ein https-Remote dort ebenfalls nicht zuordnen und
bekommt kein Token. Der Bereich Pull Requests sagt, dass der Server unter zwei
Anbietern eingerichtet ist; entferne den falschen.

**Pfade, die zweierlei bedeuten könnten.** Ein Remote, dessen Pfad einen
kodierten Schrägstrich, Backslash oder Punkt enthält (`%2F`, `%5C`, `%2E`), einen
anderen kodierten einfachen Buchstaben oder eine Ziffer, einen wörtlichen
Backslash oder ein Segment `.` oder `..`, passt zu keinem Server, und es wird kein
Token dafür angeboten. Ein Reverse-Proxy vor dem Server kann einen solchen Pfad
dekodieren und woandershin leiten, als es scheint —
`https://git.acme.corp/bitbucket%2F..%2Fteam/app.git` liest sich wie das Data
Center, kann aber beim GitLab an der Wurzel landen. Gewöhnliche Escapes wie `%20`
sind in Ordnung.

**Das Token.** Erstelle ein HTTP-Access-Token in Bitbucket (dein Avatar →
*Manage account* → *HTTP access tokens*; **Token auf … erstellen** öffnet diese
Seite). Gib ihm **Project read** und **Repository write**: Das deckt Auflisten,
Reviewen und Mergen von Pull Requests sowie Pushen ab. **Repository read** reicht,
um Pull Requests zu sehen und zu pullen, aber nicht zum Zustimmen, Mergen oder
Pushen. Ein Projekt- oder Repository-Token funktioniert auch, mit denselben
Rechten.

**Token-Art und Benutzername.** Git schickt mit dem Token einen Benutzernamen,
und welchen, hängt davon ab, wessen Token es ist — Atlassians Seite
[HTTP access tokens](https://confluence.atlassian.com/bitbucketserver/http-access-tokens-939515499.html)
legt die Regel fest. Die App rät die Art nie: Sie ist, was du wählst, und bleibt,
bis du sie änderst.

| Token-Art | Benutzername, den git schickt |
|------------|---------------------|
| **Nicht festgelegt** (Standard) | Das Feld **Benutzername**; leer gelassen der aus der Remote-URL (Bitbuckets eigene Klon-URLs lauten `https://<du>@<host>/scm/…`); ohne beides `x-token-auth` |
| **Persönliches Token** | Das Feld **Benutzername**, sonst der aus der Remote-URL — nie `x-token-auth`. Ohne beides werden keine Zugangsdaten geschickt: git meldet die fehlgeschlagene Anmeldung, und die Anmeldeprüfung des Remotes sagt, dass das Token einen Benutzernamen braucht |
| **Projekt- oder Repository-Token** | Immer `x-token-auth`, das Bitbucket für diese Tokens verlangt — auch wenn die Remote-URL nennt, wer sie kopiert hat. Das Feld **Benutzername** ist deaktiviert |

*Nicht festgelegt* deckt beide Arten ab, solange die Remote-URL bei einem
Projekt-Token eine schlichte ist oder bei einem persönlichen dich nennt. Wähle
eine Art, wenn das nicht so ist: Ein Projekt-Token, geklont von einer URL, die
eine Person nennt, braucht **Projekt- oder Repository-Token**. Für ein
persönliches Token füllt, sobald die Zeile *Verbunden als …* sagt, ein Knopf
**… verwenden** den Namen ein, den der Server gemeldet hat (bei einem
Projekt-Token wird er nicht angeboten, dessen Konto ist der Bot-Benutzer des
Servers). Zustimmen und Änderungen anfordern finden den *Slug* deines Kontos auf
dem Server (ein E-Mail-artiger Name `jdoe@corp.com` hat den Slug
`jdoe_corp.com`), also funktionieren sie auch mit solchen Namen. Lässt der
Server das Token keine Benutzer suchen, wird ein schlichter Name als Slug
versucht und nur behalten, wenn der Server dafür antwortet — Atlassian
dokumentiert nicht, wie ein Slug aus einem Namen entsteht, also wird es nicht
angenommen. Wird gar kein Slug gefunden, funktioniert **Zustimmen** weiterhin
über die ältere Approve-Ressource, die keinen braucht; **Änderungen anfordern**
sagt dann, dass dein Benutzer nicht gefunden wurde, und muss auf dem Server
erledigt werden.

**Mergen.** Die PR-Seite fragt den Server, ob sich der Pull Request mergen lässt,
bevor sie **Zusammenführen** aktiviert. Ein Merge-Check, der ablehnt (etwa
*Requires 2 approvals*), wird in den eigenen Worten des Servers gezeigt; eine
Ablehnung, für die der Server keinen Grund nennt, wird als solche gezeigt, und
**Zusammenführen** bleibt in beiden Fällen deaktiviert.

![Ein Data-Center-Pull-Request, dessen Merge-Check noch eine Zustimmung verlangt, mit deaktiviertem Zusammenführen](../../screenshots/bitbucket-merge-blocked.webp)

Builds, die der Server als *cancelled* oder *unknown* meldet, werden in der
Pull-Request-Liste unter diesen Namen gezählt, nicht als übersprungen.

Grenzen:

- **Nur https, und nur die Adresse.** Eine `http://`-Adresse wird abgelehnt, weil
  das Token im Klartext durchs Netz ginge; ebenso Benutzername und Passwort in der
  Adresse oder ein Pfad, der nicht der des Servers selbst ist (eine eingefügte
  Projekt-, Repository- oder REST-Adresse). Interne und private Adressen sind in
  Ordnung.
- **Nach der Dokumentation geschrieben, nicht gegen einen echten Server.** Die
  Aufrufe folgen Atlassians REST-Referenz für Bitbucket Data Center (der
  10.x-Dokumentation und ihrer `latest`-API). Ältere Bitbucket-Server-Versionen
  und Server mit Plugins, die diese Ressourcen ändern, können sich anders
  verhalten. Was der Server nicht anbietet, bleibt still weg — kein Build-Status,
  kein Merge-Check —, statt die Seite scheitern zu lassen.
- **ssh auf einem anderen Hostnamen.** Die App erkennt ein ssh-Remote am eigenen
  Hostnamen des Servers. Eine Firma, die ssh unter einem anderen Namen anbietet
  (etwa `git.acme.corp` neben `bitbucket.acme.corp`), bekommt Push und Fetch, aber
  keine Pull Requests für diese Remotes; klone über https oder stelle das Remote
  auf die https-URL um, um beides zu haben.
- **Ein Zertifikat einer Firmen-CA** (oder ein selbst signiertes) ist eine
  bekannte Lücke. Git prüft es mit seinen eigenen Einstellungen
  (`http.sslCAInfo`), also funktionieren Push und Fetch, sobald git ihm vertraut;
  die eigenen API-Aufrufe der App vertrauen nur den mitgelieferten Zertifikaten,
  daher können Pull Requests und Build-Status gegen einen solchen Server nicht
  laden. Die App bietet nie an, die Prüfung zu überspringen.
- **Nicht abgedeckt:** Standard-Reviewer werden beim Erstellen eines Pull
  Requests hier nicht hinzugefügt (füge sie auf dem Server hinzu oder öffne ihn im
  Browser); eine Zustimmung lässt sich in der App nicht zurückziehen; der
  Klon-Browser und *Repository erstellen* bleiben bei bitbucket.org;
  Jira-Links, Aufgaben und der Status „erledigt“ von Kommentar-Threads werden
  nicht gezeigt; die Einträge *Auf GitHub ansehen* im Commit-Menü gibt es nur für
  GitHub.
- **Bitbucket Cloud bleibt unverändert.** bitbucket.org behält sein eigenes Token
  oberhalb der Liste und funktioniert wie bisher.

## Forgejo

Lege die Adresse der Instanz fest, bevor du ihr Token einträgst. Eine Änderung der Adresse löscht die vorherige Anmeldung.
Das Token-Feld bleibt gesperrt, bis die Adresse darüber eine gültige https-Adresse ist, und sagt das
unter dem Feld; was an der Adresse falsch ist, steht rot unter der Adresse selbst.

![Eine Forgejo-Adresse, die nicht https ist, und das Token-Feld darunter, das sagt, warum es gesperrt ist](../../screenshots/forgejo-address-needed.webp)

![Forgejo-Integrationseinstellungen](../../screenshots/forgejo-integration.webp)

Forgejo — und Gitea, das dieselbe API teilt — läuft immer unter einer Adresse,
die sein Betreiber gewählt hat: dein eigener Server oder ein öffentlicher wie
codeberg.org. Trage diese Adresse für ein Profil unter **Einstellungen → Verbundene Konten → Forgejo** ein, zusammen mit einem Zugriffstoken. **Token
erstellen** öffnet die Token-Seite dieses Servers. Gib dem Token Lese- und Schreibrechte auf *repository*, *issue* und
*notification* sowie Leserechte auf *user* und *organization*. Die Rechte eines
Tokens lassen sich später nicht ändern: Eines ohne *issue* oder *notification*
listet keine Issues oder Benachrichtigungen, und die Lösung ist ein neues Token.

Ab dann sind Remotes auf diesem Server Forgejo:

| Funktioniert | Wie |
|--------------|-----|
| Push und Fetch | Angemeldet mit dem Token des Profils |
| Offene Pull Requests | In der Seitenleiste gelistet und in der [Pull-Request-Seite](#reviewen--github-und-gitlab) geöffnet: Unterhaltung, Diff jeder Datei, Checks (Commit-Status, auch Forgejo Actions), kommentieren, freigeben, Änderungen anfordern sowie Merge / Squash / Rebase |
| Pull Request erstellen | Aus der App; ein Entwurf bekommt das Präfix `WIP:`, das Forgejo verwendet |
| Klon-Browser, Repository erstellen | Auf diesem Server, unter deinem Konto oder einer Organisation |

Ein Check, der ein **Forgejo-Actions**-Job ist, zeigt sein Log unter der Zeile,
mit Farben, beginnend am Ende, wo ein Fehler steht. Forgejo hat keine API für
Job-Logs, also fragt die App dieselbe Seite ab, die Forgejos Web-Log-Ansicht
lädt, und schickt das Token nur, wenn der Link ein Job auf genau diesem Server
ist; ein Status einer externen CI bekommt es nie. Ein Server, der Logs nur einem
angemeldeten Browser gibt, antwortet mit seiner Anmeldeseite — die Zeile sagt
das und bietet den Browser an. Sehr lange Logs zeigen ihre letzten paar tausend
Zeilen; [der Tab Checks](#der-tab-checks) zeigt, was er mit ihnen macht.

Wie bei GitLab gilt: **Ein Forgejo-Token geht nur an den Server, der es
ausgestellt hat.** Ein Profil ohne Forgejo-Adresse hat überhaupt keine
Forgejo-Anmeldung. Es gibt keinen Standardserver als Rückfall.

Grenzen:

- Zeilenkommentar-Threads werden angezeigt, lassen sich aus der App aber nicht
  beantworten: Forgejo hat keine API für eine Antwort in einem bestehenden
  Thread. Antworte auf dem Server.
- Nur https, ein Forgejo-Server pro Profil.
- Listen enden nach zwanzig Anfragen: 1.000 Pull Requests oder Repositories bei der Standard-Seitengröße des Servers.

## Issues, Meilensteine, Releases — GitHub und Forgejo

Durchsuche Issues und öffne einen vollständigen Issue-Tab: Beschreibung,
Kommentare, Labels, Verantwortliche, Meilenstein, Projects-v2-Felder,
Schließen/Wiederöffnen und **einen Branch für dieses Issue anlegen** (mit
KI-Namensvorschlag). Meilensteine zeigen ihren Fortschritt und ihre Issues.
Releases lassen sich mit einer Changelog-Seite durchblättern.

**Verknüpfte Pull Requests** beantwortet „Behebt das schon jemand?“: die PRs,
die das Issue schließen werden oder geschlossen haben — über ein Schlüsselwort
im Stil von `Closes #N` oder eine manuelle Verknüpfung in GitHubs Feld
*Development* —, offene zuerst, dann gemergte, dann geschlossene. Ein PR, der
das Issue nur *erwähnt*, bleibt absichtlich draußen, ebenso alles nach den
ersten 50. Einer aus diesem Repository öffnet sich in einem PR-Tab, einer aus
einem anderen Repository im Browser. Ein Token, das die Pull Requests des
Repositorys nicht lesen darf (ein Fine-grained Token ohne *Pull requests:
read*), bekommt ein dezentes „konnte nicht geladen werden“ statt eines falschen
„keine“.

Auf einem [Forgejo](#forgejo)-Server funktionieren dieselben Listen und Seiten,
mit dem Forgejo-Token des Profils. Zwei Dinge gibt es nur bei GitHub: Felder aus
Projects v2 bleiben leer, und der Bereich mit verknüpften Pull Requests wird
nicht angezeigt. Releases listen die neuesten, nicht die ganze Geschichte.

## Wartet auf dein Review

In der Pull-Request-Liste der Seitenleiste markiert ein 👁 die PRs, bei denen
**du** als Reviewer angefragt bist und noch nicht geantwortet hast — auf GitHub,
GitLab und Forgejo gleichermaßen. Wer „du“ bist, wird beim Host mit der Anmeldung
des Profils erfragt und zehn Minuten gemerkt. Ein Token, das den eigenen Benutzer
nicht lesen darf (bei Forgejo etwa ohne `read:user`), markiert nichts.

![Pull Requests, die auf dein Review warten, mit einem Auge markiert](../../screenshots/pr-awaiting-review.webp)

Mit **Einstellungen → Allgemein → Desktop-Benachrichtigungen** löst ein Pull Request auf
GitLab oder Forgejo, der *beginnt*, auf dich zu warten, eine aus; ein Klick
öffnet die PR-Seite. Der erste Blick auf ein Repository merkt sich nur, was schon
wartet, also spielt der App-Start keinen Rückstau ab. GitHubs Review-Anfragen
bleiben seinem Benachrichtigungs-Posteingang weiter unten überlassen, der sie
schon meldet.

## Benachrichtigungen — GitHub und Forgejo

Dein gesamter Posteingang — Review-Anfragen, Erwähnungen, CI-Aktivität — über
alle Repositorys hinweg, mit Filtern für ungelesen/alle und Als-gelesen-Markieren.
Die Glocke in der Werkzeugleiste trägt ein Ungelesen-Abzeichen, und optionale
Desktop-Benachrichtigungen erscheinen, wenn ein Review angefragt wird oder CI
fertig ist.

Hat das aktive Profil einen Forgejo-Server, kommen dessen Benachrichtigungen in
dieselbe Liste, die neuesten zuerst, und werden auf jenem Server als gelesen
markiert. Forgejo sagt nicht, *warum* du benachrichtigt wurdest, daher haben
diese Zeilen keinen Grund und lösen nie eine Desktop-Benachrichtigung aus — die
hängt am Grund.

## Tokens

Tokens pro Profil für mehrere Accounts oder Organisationen, gespeichert im
Schlüsselbund deines Betriebssystems. GitHuttBr kann sich außerdem ausleihen, was
dein **git credential helper** ohnehin schon hält — eine Organisation, für die du
dich bereits authentifiziert hast, braucht deshalb oft gar keine Einrichtung.
Siehe [Sicherheit & Secrets](security.md).

Jedes Profil **verknüpft sein eigenes Konto**. Unter Einstellungen → Verbundene
Konten sucht **Mit dem Profil verknüpfen** nach einer Anmeldung, die schon auf dem
Rechner liegt — im Credential Helper von git, dann im aktiven Konto der **GitHub
CLI**, dann im Anmeldefenster des Helpers — und verknüpft dieses Konto mit dem
Profil. Nichts wird stillschweigend geteilt: Ein neues Profil startet getrennt,
und ein Konto, das ein anderes Profil schon verknüpft hat, wird abgelehnt. Für
ein zweites GitHub-Konto fügst du es zu gh hinzu (`gh auth login`), machst es
aktiv (`gh auth switch`) und meldest dich im anderen Profil an — oder fügst das
Token dieses Kontos ein. Git fragt nie in einem Terminal nach Benutzername und
Passwort.

Die Seite zeigt, ob die Verbindung das Token des Profils, seine Verknüpfung mit
dem Helper von git oder mit der GitHub CLI ist, und **Trennen** hebt sie nur für
dieses Profil auf: Ein Token wird gelöscht (beim Anbieter bleibt es gültig, bis
du es dort widerrufst), eine Verknüpfung entfernt (die Anmeldung bleibt in gh
oder im Helper).

### Ein Token prüfen

Jedes Token, das du eingibst — im Tab eines Anbieters oder in der Zeile eines
Servers (GitHub Enterprise Server, selbst verwaltetes GitLab, Bitbucket Data
Center) —, wird geprüft, indem der Host gefragt wird, wem es gehört. Die Antwort
ist eine von dreien, und sie bedeuten Verschiedenes:

| Was du siehst | Was passiert ist | Was zu tun ist |
|--------------|---------------|------------|
| Das Konto, mit seinem Bild | Der Host hat das Token angenommen | Nichts |
| **Rot** — *… hat dieses Token abgelehnt* | Der Host hat geantwortet und es abgewiesen (401 oder 403): Das Token ist falsch, abgelaufen oder es fehlt ihm ein nötiger Scope | Ein neues Token erstellen und über das alte einfügen |
| **Bernstein** — *… war gerade nicht erreichbar, um dieses Token zu prüfen* | Kein Urteil: offline, DNS, TLS oder ein Proxy ist gescheitert, die Anfrage lief in ein Timeout, der Server antwortete mit 5xx, oder der Host hat die Prüfung durch ein Rate-Limit gebremst | **Erneut versuchen**, wenn das Netz oder der Server wieder da ist |

![Der bernsteinfarbene Hinweis, wenn der Server zum Prüfen eines Tokens nicht erreichbar war](../../screenshots/token-check-unreachable.webp)

**Ein abgelehntes Token bleibt gespeichert.** Die Prüfung löscht nie, was du
eingegeben hast: Ein Token kann aus einem vorübergehenden Grund abgelehnt werden
(eine SSO-Sitzung, die neu autorisiert werden muss, ein Scope, der eine Minute
später auf dem Host ergänzt wird), und es zu löschen, würde das Token endgültig
verlieren. Bis du es ersetzt, scheitert alles, was es nutzt — Fetch, Push, die
Pull-Request-Liste — auf dieselbe Weise. Ein bernsteinfarbener Hinweis sagt
überhaupt nichts über das Token; es kann durchaus in Ordnung sein.

Die Grenzen: Die Prüfung liest nur das Konto (und, wo der Host es anbietet, seine
Organisationen). Ein Token, das sich anmeldet, aber einen Scope nicht hat, den
eine spätere Aktion braucht — einen Pull Request erstellen, CI lesen —, fällt
erst bei dieser Aktion auf. GitHub beantwortet ein Rate-Limit ebenfalls mit 403;
die App unterscheidet es von einer Ablehnung an GitHubs Rate-Limit-Headern, also
würde ein Limit ohne sie als Ablehnung erscheinen.

Die API des Anbieters — Pull Requests, Issues, CI — und Fetch, Pull und Push von
git selbst über https nutzen beide das Token oder das verknüpfte Konto des
Profils: des Profils, an das das Repository
[gebunden](profiles.md#per-repository-binding) ist, sonst des aktiven. Die
Hosting-Aktionen eines Repositorys laufen immer als sein gebundenes Profil,
egal welches Profil aktiv ist. Die Zugangsdaten erreichen git nur für diesen
einen Befehl, beschränkt auf den Host des Remotes, und werden nie in
`.git/config` geschrieben. Ein Profil ohne beides überlässt git seinem eigenen
Credential Helper. Azure DevOps, GitLab und Bitbucket verknüpfen über den
Credential Helper von git — der Git Credential Manager hält mehrere Konten pro
Anbieter — oder nutzen ein Token pro Profil. Eine Verknüpfung nennt ein Konto pro
Anbieter; Organisationen, die verschiedene Konten brauchen, bekommen je ein
Profil.

**Siehe auch:** [Gestapelte Branches](stacks.md) · [KI-Funktionen](ai.md)
