---
title: KI-Funktionen
category: KI
order: 80
summary: Optional, anbieterunabhängig und in deinem echten Code verankert.
keywords: ki ai openai anthropic ollama lokales llm commit-nachricht erklären review wiki verankert konten konto api-schlüssel abo abonnement cli claude codex gemini modelle langsam timeout zeitüberschreitung dauert länger weiter warten abbrechen antwortet nicht ollama geschlossen konto wechseln anderes konto schreibstil commit-stil eigene anweisungen co-autor hover erklären eigene ki allgemeine ki
source: 455a69a7c540f74e441ce9131884ae2d46a55c76
---

# KI-Funktionen

Jede KI-Funktion ist **optional** und aus, bis du einen Anbieter einrichtest.
Es wird nichts irgendwohin geschickt, bevor du nicht konkret etwas anforderst.

![KI-Einstellungen](../../screenshots/settings-ai.webp)

## Eine KI für alle Profile

Die KI wird einmal eingerichtet, unter **Einstellungen → KI**, und jedes
[Profil](profiles.md) nutzt sie: Ein Profil, das du später anlegst, hat die KI
schon, ohne dass ein Konto erneut hinzugefügt werden muss. Die Seite listet jedes
Profil und ob es dieser **allgemeinen KI** folgt.

Ein Profil kann stattdessen **seine eigene KI** verwenden — ein Arbeitsprofil,
das aus Kosten- oder Datenschutzgründen über das Konto der Firma laufen muss
oder seine Commits anders schreibt. Auf der Seite **Profil** dieses Profils,
unter *KI dieses Profils*, stellst du **Allgemein** auf **Eigene** um: Sie
beginnt als Kopie der gesamten allgemeinen KI — Konten, Schlüssel und
Einstellungen —, und all das gehört von da an nur diesem Profil. Zurück auf
**Allgemein** entfernt sie nach einer Bestätigung und lässt die allgemeine KI,
wie sie war.

Ein Profil nutzt eine KI **ganz**: die allgemeine oder seine eigene, nie eine
Mischung. Konten und Modelle *und* wie die KI schreibt und was der Chat darf,
kommen von derselben Stelle — wer den Commit-Stil der allgemeinen KI ändert,
ändert ihn für jedes Profil, das ihr folgt.

Jede KI wird auf dieser einen Seite eingerichtet. Die Leiste **Bearbeitet wird**
oben wählt, welche: die allgemeine KI oder die eigene eines Profils (*Eigene KI
von Arbeit*). **Eigene KI einrichten** auf der Profilseite oder **Eigene KI
bearbeiten** in der Profilliste öffnet die Seite auf genau dieser. Die
Profilseite selbst zeigt nur, welche KI das Profil verwendet und was antwortet —
den Editor enthält sie nie, und eigene KI-Optionen hat sie keine.

![Die KI eines Profils auf seiner Profilseite: Allgemein oder Eigene, was antwortet, und der Weg, sie einzurichten](../../screenshots/settings-profile-ai.webp)

Unter den Konten enthält dieselbe Seite, wie diese KI **schreibt** und was sie
darf, in Abschnitten:

| Abschnitt | Enthält |
|---|---|
| **Commit-Nachrichten** | Der Commit-Stil — Conventional, Gitmoji und Ticket als Karten mit einer Beispielzeile, der Rest unter *Weitere Stile* — *Commit-Beschreibung erzeugen*, die Co-Autor-Zeile, **Zusätzliche Regeln für Commits** und eine Vorschau |
| **Erklären & Hover** | Stil der Erklärungen, *Code beim Überfahren erklären* und seine Zusatztaste |
| **Konflikte & Branches** | Stil der Konfliktlösung, Stil der Branch-Namen, jeweils mit einem Beispiel des Ergebnisses |
| **Repository-Chat** | Ob der Chat an ist, was er liest, welche Aktionen er vorschlagen darf — siehe [Repository-Chat](repo-chat.md#einstellungen) |

Eine Zeile über den Abschnitten sagt, wessen KI du bearbeitest und wen sie
erreicht: *allgemeine KI · gilt für Arbeit und Privat*, oder die eigene eines
Profils.

**Zusätzliche Regeln für Commits** — bis 4.60 *Eigene Anweisungen* — fließen nur in die Erzeugung von Commit-Nachrichten ein: Chat, Erklärungen, Reviews und Branch-Namen lesen sie nicht. Die Vorschau ist ein festes Beispiel, kein Modellaufruf: sie zeigt die Form des gewählten Stils, nicht das, was die KI für deine Änderung schreibt.

**Die Co-Autor-Zeile ist standardmäßig an** und lässt sich abschalten. Sie fügt
Commits, die in GitHuttBr entstehen, eine `Co-authored-by:`-Zeile hinzu, und das
Feld **Co-Autor** sagt, wer: ein beliebiges `Name <E-Mail>`. Ein Wert in anderer Form
fügt nichts hinzu, und das Feld sagt es.

![Commit-Nachrichten](../../screenshots/settings-ai-commits.webp)

Der Stilschalter im Editor und die Modell- und Freigabeauswahl des Chats
schreiben in dieselbe KI, die das Profil liest: die allgemeine oder die eigene
des Profils.

Ein Upgrade von einer Version, in der jedes Profil seine eigene KI hatte, verliert
nichts: Die KI des verwendeten Profils wird zur allgemeinen KI, und jedes andere
Profil, dessen KI anders war, behält sie als eigene.

**Upgrade von 4.59 oder älter**, wo die Schreibeinstellungen an jedem Profil
hingen: Einmalig wandern die Einstellungen des verwendeten Profils (oder, falls
dieses eine eigene KI hat, die des ersten Profils auf der allgemeinen KI) in die
allgemeine KI. Profile mit eigener KI behalten ihre. **Die Grenze:** Wenn zwei
Profile auf der allgemeinen KI unterschiedlich schrieben — ein Arbeitsprofil mit
`ticket` und ein privates mit `conventional` —, schreiben jetzt beide wie das
übernommene. Um den Unterschied zu behalten, gib einem von ihnen eine eigene KI
und stelle seinen Stil dort erneut ein.

## Anbieter

Ein **Konto** ist ein Weg zu einem Modell: ein Anbieter, wo er erreichbar ist
und wie er sich authentifiziert. Du kannst mehrere einrichten, und sie bestehen
nebeneinander — ein Arbeitsschlüssel, ein privater, ein lokales Modell, eine
CLI, in der du bereits angemeldet bist.

Voreinstellungen gibt es für **OpenAI, Anthropic, Google Gemini, OpenRouter,
Groq, Mistral** und **Ollama** (vollständig lokal), dazu jeder
OpenAI-kompatible Endpunkt.

**Ein Schlüssel verlässt diesen Rechner nie unverschlüsselt.** Ein Konto mit
Schlüssel erreicht seinen Endpunkt über `https://`, oder über einfaches
`http://` nur auf diesem Computer (`localhost`, `127.x`, `::1`). Ein Aufruf, der
den Schlüssel über `http://` an einen anderen Host schicken würde, wird
abgelehnt, bevor etwas hinausgeht, und sagt das. Ein Endpunkt ohne Schlüssel —
Ollama auf einem anderen Rechner in deinem Netz — funktioniert weiter über
`http://`.

Anthropic nutzt seine eigene `/v1/messages`-API statt eines OpenAI-förmigen
Aufrufs, deshalb funktionieren Claude-Modelle jetzt wirklich, statt es nur zu
scheinen. Gemini wird über Googles OpenAI-kompatiblen Endpunkt angesprochen.

### Die Anbieterliste

Jeder gespeicherte Anbieter ist eine Karte: ein Buchstabe für den Anbieter, sein
Name und darunter, was er tatsächlich nutzt — so lassen sich zwei Konten
desselben Anbieters unterscheiden, ohne eines zu öffnen.

| Anbietertyp | Zweite Zeile |
| --- | --- |
| Abo oder lokale CLI | `CLI claude · sonnet` — der Befehl, dann das Modell |
| Ollama oder eigener Server | `http://localhost:11434 · qwen3:8b` — die Adresse, dann das Modell |
| Gehostete API | `gpt-4o-mini · 41 Modelle` — das Modell und wie viele der Anbieter aufgelistet hat |

Die Modellanzahl erscheint erst, wenn der Anbieter seine Modelle aufgelistet
hat; die mitgelieferte Ersatzliste von GitHuttBr ist eine Schätzung, keine
Zählung. Das Status-Abzeichen sitzt rechts. Die Karte, die du bearbeitest, hat
einen Akzentrand; eine, die nicht antwortet, hat einen roten Rand und ihren
Grund unter dem Namen, der mit **Erneut testen** endet. Klicke auf eine Karte,
um sie im Editor unter der Liste zu öffnen.

### Einen Anbieter hinzufügen und bearbeiten

Ein halb ausgefüllt gespeicherter Anbieter war eine stille Falle: Ein leerer
Schlüssel konnte in Verwendung landen, und nichts antwortete. Deshalb wird auf
dieser Karte nichts beim Tippen gespeichert.

**Anbieter hinzufügen** öffnet eine Karte mit der Markierung **Entwurf · nicht gespeichert**
und gestricheltem Rand. Trage Anbieter, Schlüssel, Endpunkt und Modell ein und
wähle **Testen und speichern**. GitHuttBr listet zuerst mit diesem Schlüssel
die Modelle des Anbieters — dieselbe Anfrage wie die Aktualisieren-Schaltfläche neben **Modell** — und
speichert nur, wenn er antwortet. Du siehst **Verbunden · N Modelle**, und der
Anbieter erscheint in der Liste als **Bereit**.

Schlägt der Test fehl, zeigt die Karte **Verbindung fehlgeschlagen** mit dem
Grund des Anbieters (ein abgelehnter Schlüssel, `401`; ein Server, der nicht
läuft) und **Es wurde nichts gespeichert.** Korrigiere das Feld und teste erneut,
wähle **Trotzdem speichern**, um ihn so zu behalten — dann steht er auf
**Antwortet nicht** —, oder **Abbrechen**, das keine Spur hinterlässt.

Einen gespeicherten Anbieter zu bearbeiten funktioniert genauso. Ein Banner
zeigt **Ungespeicherte Änderungen – nichts ändert sich, bis du speicherst**, und jedes geänderte Feld ist mit
**· geändert** markiert. **Änderungen verwerfen** stellt die
gespeicherten Werte wieder her; **Testen und speichern** testet und speichert.
Wer mit offenen Änderungen einen anderen Anbieter wählt, einen hinzufügt oder
**Mein Abo verwenden** öffnet, wird gefragt: **Änderungen an „…“ speichern?** —
**Speichern**, **Änderungen verwerfen** oder **Weiter bearbeiten**. Beim
Schließen der Einstellungen bleibt der Entwurf im Speicher und ist beim
Zurückkommen noch da; auf die Festplatte wird er nie geschrieben.

Schlüssel werden genau wie bisher im Schlüsselbund gespeichert, und nur beim
Speichern. Die Fehlermeldung eines Anbieters erscheint mit maskiertem Schlüssel
und maskierten tokenartigen Zeichenfolgen.

![Einen Anbieter hinzufügen und bearbeiten](../../screenshots/ai-provider-draft.webp)

![Einen gespeicherten Anbieter bearbeiten: die Adresse geändert, noch nicht gespeichert](../../screenshots/ai-provider-editing.webp)

| Anbietertyp | Was **Testen und speichern** prüft |
| --- | --- |
| API-Schlüssel oder lokaler Server (Ollama, eigener Endpunkt) | Listet die Modelle; Erfolg heißt, der Endpunkt hat mit diesem Schlüssel geantwortet |
| Abo (Codex, Claude Code) | Sendet den unten beschriebenen kurzen Testprompt, aus dem Kontingent deines Plans |
| Lokale CLI | Sucht den Befehl in deinem `PATH`; ein eingetippter Pfad wird ohne Prüfung gespeichert |

### Statusabzeichen

Jeder Anbieter in der Liste trägt ein Abzeichen, abgeleitet aus dem, was die
Seite schon weiß — dem letzten Test oder der ohnehin geladenen Modellliste. Im
Hintergrund wird nichts abgefragt.

| Abzeichen | Bedeutung |
| --- | --- |
| **Bereit** | Der letzte Test oder die letzte Modellliste war erfolgreich |
| **Antwortet nicht** | Der letzte Versuch ist fehlgeschlagen; der Grund steht in der Zeile darunter, mit **Erneut testen** |
| **Kein Schlüssel** | Der Anbieter braucht einen API-Schlüssel und hat keinen |
| **Nicht geprüft** | Noch nichts hat ihn gefragt — ein Abo, bis es getestet ist, oder eine nicht geladene Liste |

**Die Grenze:** Ein Abzeichen ist nur so frisch wie seine letzte Prüfung. Ein
Anbieter, der seit einer Stunde nicht mehr antwortet, steht weiter auf
**Bereit**, bis ihn etwas erneut fragt — wähle
**Verbindung testen** auf seiner Karte, um sicherzugehen. Eine **lokale CLI** mit
eingetipptem Pfad bleibt **Nicht geprüft**, weil der Nachweis einen
Prompt kosten würde.

### Der verwendete Anbieter

Ein Anbieter beantwortet jede Aufgabe, die unter **Modell je Aufgabe** keinen
eigenen Anbieter hat. Seine Karte endet mit einem grünen **In Verwendung**, wo die anderen Karten
**Verwenden** haben, und bleibt an ihrem Platz in der Liste. Grün heißt nur in
Verwendung: ein Anbieter, der antwortet, aber nicht in Verwendung ist, zeigt
**Bereit** in einem ruhigen Graublau. Die allgemeine KI
und ein Profil mit eigener KI haben jeweils ihren eigenen verwendeten Anbieter;
die Liste ändert den, den du gerade bearbeitest.

Jeder andere gespeicherte Anbieter hat rechts in seiner Zeile, neben seinem
Abzeichen, eine Schaltfläche **Verwenden**. Ein Klick setzt ihn in Verwendung und
speichert sofort: Welcher Anbieter antwortet, ist eine Wahl, keine Bearbeitung,
also wartet es nicht auf **Testen und speichern**. Die Karte dieses Anbieters
öffnet sich nicht, und eine Karte mit ungespeicherten Änderungen behält sie.

**Die Grenze:** **Verwenden** testet nichts. Ein Anbieter mit **Kein Schlüssel**
oder **Antwortet nicht** lässt sich verwenden — absichtlich, bevor du den
Schlüssel reparierst — und sein Abzeichen sagt es weiterhin; die nächste
KI-Aufgabe scheitert mit dem Grund dieses Anbieters. Ein Entwurf hat kein
**Verwenden**: Er ist erst nach dem Speichern ein Anbieter.

### Die verwendete KI, aus der Statusleiste

Ein Profil mit eigener KI ignoriert den Anbieter, den die allgemeine KI
verwendet: einen anderen Anbieter in der allgemeinen KI zu verwenden ändert für
dieses Profil nichts, und außerhalb der Einstellungen sagte das nichts. Die
Statusleiste am unteren Rand eines Repositorys sagt es jetzt. Ihr Knopf **KI:** _Anbieter_ nennt den Anbieter, der für das aktive Profil antwortet, mit einem
Punkt für seinen Status — grün **Bereit**, rot **Antwortet nicht**, bernstein
**Kein Schlüssel**, grau **Nicht geprüft**. Ist der Anbieter **Bereit**, wird der
ganze Knopf grün, damit eine funktionierende KI nicht wie ausgeschaltet wirkt.

Ein Klick öffnet ein kleines Panel:

| Teil | Was er zeigt |
| --- | --- |
| Kopf | Das aktive Profil, und ob es **der allgemeinen KI folgt** oder **eine eigene KI hat** |
| Eine Zeile pro Anbieter | Jeder gespeicherte Anbieter dieser KI, mit Modell und Status; ein Anbieter, der nicht antwortet, nennt den Grund in einer zweiten Zeile |
| **In Verwendung** / **Verwenden** | Der Anbieter, der jetzt antwortet, und ein Wechsel mit einem Klick bei jedem anderen |
| **KI konfigurieren** | Öffnet **Einstellungen → KI** |
| **Nutzung und Kosten** | Öffnet den Tab *Auswertung* der Repository-Einstellungen |

**Verwenden** schreibt dorthin, wo das Profil seine KI liest. Bei einem Profil,
das der allgemeinen KI folgt, ändert es die allgemeine KI — und damit jedes
Profil, das ihr folgt; bei einem Profil mit eigener KI nur dessen eigene.
Aufgaben mit eigenem Anbieter behalten ihn. **Esc** schließt das Panel, und der
Knopf ist ausgeblendet, solange KI ausgeschaltet ist.

![Die verwendete KI aus der Statusleiste: das Profil, seine KI und jeder Anbieter mit seinem Status](../../screenshots/statusbar-ai.webp)

**Die Grenzen:** Der Punkt wird aus der Modellliste abgeleitet, die die App
ohnehin abgerufen hat (bis zu einem Tag aufbewahrt), und testet nie etwas — ein
Anbieter, der nicht mehr antwortet, kann also noch **Bereit** zeigen; sicher ist
nur ein Verbindungstest in den Einstellungen. Bis die Einstellungen geöffnet
wurden, hält das Fenster die Schlüssel selbst nicht, sodass ein Anbieter ohne
Schlüssel dort **Nicht geprüft** oder **Antwortet nicht** statt **Kein
Schlüssel** zeigen kann. Wie **Verwenden** in den Einstellungen testet der
Wechsel den Anbieter nicht, den er in Verwendung nimmt.

### Ein Abo statt eines API-Schlüssels nutzen

Wähle unter **Einstellungen → KI** **Mein Abo verwenden**. Beim [ersten
Start](first-run.md) findet die Karte **Mein Abo** im KI-Schritt Claude Code
oder Codex und testet es in einem Schritt; wird keins gefunden, fällt sie auf
genau diese Einrichtung zurück. Wähle den Plan, den du nutzt, und öffne dann
**Dokumentation** für die Installationsanleitung des Anbieters. Ist sie
installiert, wähle **ChatGPT (Codex) verbinden** oder **Claude (Claude Code)
verbinden**. Die CLI des Anbieters öffnet ihre Anmeldeseite im Browser und
speichert ihre eigene Sitzung. Eine bestehende Abo-Sitzung wird wiederverwendet.
**Abbrechen** stoppt eine laufende Verbindung. Eine Anmeldung, die länger als
drei Minuten dauert, wird beendet und kann wiederholt werden.

| Plan | Benötigte CLI | Anmeldung im Terminal |
| --- | --- | --- |
| ChatGPT mit Codex-Zugang | Codex CLI | `codex login` und ChatGPT wählen |
| Claude mit Claude-Code-Zugang | Claude Code | `claude auth login` und dein Abo-Konto wählen |

Das Verbinden testet auch die Sitzung. Hast du dich im Terminal angemeldet,
wähle **Verbindung testen**. GitHuttBr prüft die Anmeldemethode der CLI und
sendet einen kurzen Testprompt aus einem leeren temporären Verzeichnis. Die
Anfrage zählt zum Kontingent deines Anbieters. Nach **Verbunden** wähle
**Anbieter hinzufügen**. Das erste Konto der allgemeinen KI wird **In
Verwendung** gesetzt. Bei einer bestehenden Einrichtung wähle **Verwenden** in
seiner Zeile oder weise unten einzelne Funktionen zu. Um die Einrichtung beim
ersten Start zu überspringen, wähle **Überspringen, ohne KI** und komm in die
Einstellungen zurück, wenn du so weit bist.

Findet GitHuttBr die CLI nicht, installiere sie oder gib ihren vollständigen
Programmpfad ein und teste erneut. Ist die Anmeldung abgelaufen oder nutzt die
CLI einen API-Schlüssel, melde dich mit dem Abo-Konto an. Erreichst du ein
Nutzungslimit, warte, bis das Kontingent des Anbieters zurückgesetzt wird.

![Mein Abo verwenden](../../screenshots/ai-subscription.webp)

Für die manuelle Einrichtung wähle den Anbieter **Lokale CLI**, um mit einer
Agent-CLI zu antworten, die auf diesem Rechner bereits installiert und
angemeldet ist — `claude`, `gemini`, `codex` oder `devin`. GitHuttBr startet das
Programm mit deiner Eingabe und liest die Antwort; es gibt keinen API-Schlüssel
einzufügen und kein Token wird gespeichert.

GitHuttBr führt nur einen Befehl aus, den du als Konto eingerichtet hast, und
immer mit einer Argumentliste statt einer Shell — nichts aus einem Diff oder
einem Branch-Namen kann also als Befehl gelesen werden.

Jeder Aufruf startet die CLI mit dem Repository als Arbeitsverzeichnis, sodass
Agent-CLIs wie Devin die Dateien öffnen können, nach denen du fragst, statt
blind zu antworten. Funktionen ohne Repository (Theme-Erzeugung) starten sie aus
dem eigenen Verzeichnis der App.

> **Das ist nicht privater als ein API-Schlüssel.** Deine Eingaben erreichen
> weiterhin denselben Anbieter, unter deinem eigenen Konto, genau wie mit einem
> Schlüssel. Es ändern sich Abrechnung und Einrichtung, nicht der Weg des Texts.

Liegt der Befehl nicht in deinem `PATH`, trage seinen vollständigen Pfad am
Konto ein.

### Modell je Aufgabe

Unter **Modell je Aufgabe** kann jede Funktion — Commit-Nachrichten,
Chat, Erklären, PR-Review, Konfliktlösung, Wiki, Themes — auf ein eigenes Konto
und Modell zeigen. Lass eine Zeile auf **Verwendeter Anbieter**, um dem Anbieter
mit **In Verwendung** zu folgen. Ein günstiges Modell für Commit-Nachrichten und
ein starkes für den Chat ist die übliche Aufteilung.

### Upgrade-Hinweis

Beim Upgrade von einer Version vor den Konten erscheint das einmal. Anbieter und Schlüssel, die du hattest, werden zum ersten Konto; von Hand ist nichts neu einzurichten.

![Upgrade-Hinweis](../../screenshots/ai-accounts-notice.webp)

## Modelle

Modelllisten kommen vom Anbieter selbst und werden einen Tag zwischengespeichert;
die Aktualisieren-Schaltfläche neben **Modell** aktualisiert eine sofort. Unter der Liste sagt GitHuttBr, woher
sie stammt — live, aus dem Cache (mit Zeitpunkt) oder aus der eingebauten
Ersatzliste, und warum.

Die Liste ist auf Modelle gefiltert, die eine Chat-Anfrage beantworten können;
Embedding-, Sprach- und Bildmodelle bleiben also draußen. Jedes Modellfeld nimmt
außerdem freien Text an, sodass ein Vorschaumodell, ein privates Deployment oder
ein frisch geholter Ollama-Tag immer nutzbar ist, auch wenn der Anbieter ihn
nicht aufführt.

Ein Anbieter, dem du noch keinen Schlüssel gegeben hast, oder der nicht
erreichbar ist, fällt auf eine kleine eingebaute Liste zurück statt auf ein
leeres Auswahlfeld.

Kein Anbieter veröffentlicht eine sortierte oder kuratierte Liste, die Aufbereitung stammt also von GitHuttBr: datierte Snapshots klappen in das Modell zusammen, von dem sie ein Snapshot sind (`gpt-4o` deckt `gpt-4o-2024-08-06` ab), und der Rest steht nach Aktualität statt alphabetisch. **Alle Modelle zeigen** am Ende der Liste holt alles zurück, was der Anbieter geliefert hat.

## Was es kann

| Funktion | Was du bekommst |
|---|---|
| **Commit-Nachricht** | Zusammenfassung (und optional ein Body) aus deinem gestagten Diff, im gewählten Stil |
| **Diese Datei erklären** | Erklärung in Alltagssprache in einem Seitenpanel — Normal, Knapp, ELI5… sogar Pirat |
| **Hover zum Erklären** | Halte <kbd>⇧</kbd> und zeige auf einen Bezeichner für eine einzeilige Erklärung, plus die Zeilen, auf die sie sich stützt |
| **KI-Bearbeitung der Auswahl** | Wähle Zeilen in einer Datei, beschreibe die Änderung, und das Modell schreibt genau diese Zeilen in den Editor-Entwurf um |
| **Konfliktlösung** | Schlägt einen Merge in der editierbaren Ausgabe vor — wendet nie automatisch an |
| **PR-Review** | Fasst einen Diff zusammen und markiert Risiken, jedes verankert an einer echten `path:line` |
| **PR-Beschreibung** · **Branch-Namen** | Entworfen aus den Commits und dem Diff des Branches |
| **Themes** · **Graph-Paletten** | Aus einem Prompt generiert |
| **Smartes Staging** | Vorschläge, was in diesen Commit gehört |
| **[Repository-Chat](repo-chat.md)** | Verankerte Fragen plus geprüfte Dateiänderungen, gefolgt von validierten Git-Aktionen |
| **KI-Konfigurationsassistent** | Erzeugt Assistenten-Konfigurationsdateien (Anweisungen, Agenten, Hooks) für das Repository — der Zauberstab-Knopf in der Kopfzeile des Chat-Panels |

### Nur die ausgewählten Zeilen bearbeiten

Ziehe in der Dateiansicht über die Zeilen, die sich ändern sollen, und drücke
**KI-Bearbeitung…** (oder klicke mit rechts auf eine Zeile und wähle es im
Menü). Eine Leiste unten zeigt den gewählten Bereich und nimmt deine Anweisung
entgegen — „benenne diese Variable um“, „füge Null-Prüfungen hinzu“, „übersetze
diese Strings“. Das Modell sieht die gewählten Zeilen plus etwas Kontext
drumherum und liefert nur den Ersatz für diesen Bereich, der im
**Editor-Entwurf** landet statt auf der Festplatte. Du prüfst ihn dort und
speicherst oder verwirfst über den normalen Bearbeitungsablauf, also wird nichts
geschrieben, bevor du es sagst. Es funktioniert mit jedem eingerichteten
Backend, nicht nur mit Agent-CLIs, weil die Antwort Text ist und kein
Tool-Aufruf. Die Grenzen: Es schreibt jeweils einen zusammenhängenden Bereich
um, kann keine ganzen Dateien anlegen oder löschen, und eine Auswahl, die über
Diff-Hunks hinweg reicht, wird abgelehnt — wähle stattdessen in der Dateiansicht
aus.

## Verankert, nicht geraten

Das Review sieht den Diff als **beschriftete Hunks** und darf nur diese
Beschriftungen zitieren; GitHuttBr löst dann jede Beschriftung zu einer echten
Datei und Zeile auf. Ein Modell, das eine Fundstelle erfindet, wird
**abgelehnt und erneut gefragt** — Befunde zeigen also immer auf Code, den es
wirklich gibt.

Hover zum Erklären liest nur ein nummeriertes Fenster rund um das Token — in
einem Diff nur die Hunks, die auf dem Bildschirm sichtbar sind. Liegt eine
Definition anderswo, sagt es das, statt sie zu erfinden. Antworten werden pro
Dateiversion gecacht.

[Repository-Chat](repo-chat.md) arbeitet genauso: Er darf nur die Auszüge
zitieren, die er bekommen hat, und die zweistufige Anfrage wählt diese aus der
Liste der von Git verfolgten Dateien, nicht aus etwas, das das Modell schreibt.
Schlägt er eine Änderung vor, validiert GitHuttBr exakte Dateiaktionen,
berechnet ihre Diffs lokal und führt dann folgende Git-Aktionen nach der
eingestellten Freigaberegel aus.

**Maskierte Secret-Dateien werden nie gesendet.** Ebenso wenig Dateien, die
unter die Regeln zur Secret-Maskierung fallen — auch eine Datei, die du von Hand
an den Chat anheftest; sie wird mit einer Begründung abgelehnt statt gelesen.

## Wenn ein Modell langsam ist oder nicht mehr antwortet

Ein lokales Modell auf einem Laptop kann für eine Commit-Nachricht eine Minute
brauchen, und ein Modell, das vor der Antwort „nachdenkt“, noch länger — aber
ein Server, der mitten in einer Anfrage geschlossen wurde, sollte dich nicht vor
einem drehenden Kreis sitzen lassen.

| Was passiert | Was du siehst |
|---|---|
| Nach 30 Sekunden keine Antwort | *„{Konto} braucht länger als erwartet für die Antwort.“*, mit **Weiter warten**, **{anderes Konto} verwenden** und **Abbrechen**. Weiter warten fragt eine Minute später erneut, falls es noch läuft |
| Ein lokaler Server (Ollama, LM Studio, llama.cpp…) wird geschlossen, während er arbeitet | Innerhalb weniger Sekunden: *„{Konto} antwortet nicht. Läuft es noch?“*, mit einem Knopf für jedes andere einsatzbereite Konto und **Abbrechen** |
| Der Server war schon geschlossen, als du gefragt hast | Dasselbe, sofort |

**{anderes Konto} verwenden** bricht die Anfrage ab und schickt dieselbe an
dieses Konto, mit dessen Standardmodell — die Commit-Nachricht, das Review oder
die Chat-Antwort kommt an, als hättest du dort gefragt. An deinen Einstellungen
ändert das nichts: Die nächste Anfrage geht wieder an das Konto, das du für
diese Aufgabe gewählt hast.

Das gilt für jede KI-Funktion — Commit-Nachrichten, Chat, Review, Erklären,
Konflikte, Themes, das Wiki — denn sie laufen alle über denselben Aufruf.

## Grenzen

- **Nur lokale Server werden darauf überwacht, ob sie geschlossen wurden.** Ein
  Cloud-Anbieter, der ausfällt, scheitert mit seinem eigenen Fehler; ein
  Cloud-Aufruf, der bloß langsam ist, bekommt die *dauert länger*-Abfrage wie
  jeder andere. Ein lokaler Server, der beschäftigt statt geschlossen ist, gilt
  als lebendig: Nur eine abgelehnte oder abgebrochene Verbindung beendet den
  Aufruf vorzeitig.

- Die eingebauten Ersatzlisten veralten zwischen Releases. Genau dafür gibt es
  den Live-Abruf; der Ersatz deckt nur den Fall ab, dass ein Abruf nicht möglich
  ist.
- Die Filterung auf chatfähige Modelle geht über den Namen, ein ungewöhnlich
  benanntes Chat-Modell kann also herausfallen. Dann tippst du es einfach ein.
- Ein CLI-Konto kann den Tokenverbrauch nur melden, wenn die CLI das tut — die
  Nutzungs- und Kostenzahlen in den Einstellungen zählen solche Aufrufe also zu
  niedrig.
- CLI-Antworten sind langsamer als ein direkter API-Aufruf: das Programm startet
  pro Anfrage eine ganze Sitzung.
- Schlüssel werden pro Konto im Schlüsselbund deines Systems abgelegt. Ein Konto
  zu löschen löscht seinen Schlüssel — es fragt vorher, und es gibt kein
  Rückgängig.
- Auch das **einzige** Konto lässt sich löschen — ein Anbieter, der nicht mehr
  antwortet, sollte nicht verlangen, dass man erst ein zweites erfindet. Ein
  leeres Konto tritt an seine Stelle, bis du eines einrichtest, und die
  Bestätigung sagt das. Nur dieses unberührte leere Konto hat nichts zu löschen.
- Der Wechsel zurück zu einer Version vor der allgemeinen KI verliert die
  Schlüssel der allgemeinen KI: Diese Version weiß nicht, wo sie liegen, und
  verwirft sie beim Speichern. Die Konten bleiben; gib die Schlüssel neu ein. Die
  eigene KI eines Profils ist nicht betroffen.

**Siehe auch:** [Repository-Chat](repo-chat.md) · [Repo-Wiki](repo-wiki.md) · [Sicherheit & Secrets](security.md)
