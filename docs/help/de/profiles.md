---
title: Profile
category: Anpassen
order: 101
summary: Getrennte Identitäten und Tokens für die Arbeit und alles andere.
keywords: profil profile identität identity git user email e-mail tokens konten accounts wechseln switch verbundene konten integrationen status abgelaufen erneuern noreply
source: cdca42bbf11c8a5668b73249f3bd0bd71acd39b2
---

# Profile

Ein Profil bündelt eine **Git-Identität** (Name und E-Mail) mit ihren
**Integrations-Tokens**. Wechselst du das Profil, wechseln beide zusammen —
Commits bekommen die richtige Autorschaft, und API-Aufrufe nutzen das richtige
Konto.

Nützlich, wenn dieselbe Maschine dienstliche und private Repositorys bedient,
oder wenn du zwei GitHub-Konten hast.

![Einstellungen → Profil & Identität: die Profilkarte, die Git-Identität mit dem Hinweis zum Anwenden und die Übersicht der verbundenen Konten](../../screenshots/settings-profiles.webp)

## Ein Profil bearbeiten, ein Profil verwenden

Zwei Seiten der Einstellungen ändern sich mit dem Profil — **Profil & Identität**
und **Verbundene Konten**, oben in der Gruppe **Du**, deren Überschrift das
bearbeitete Profil nennt. Alle anderen Seiten gelten in jedem Profil und sagen das
oben.

**Profil & Identität** beginnt mit der Profilkarte. Ihr Bild öffnet den
[Avatar-Editor](avatars.md#das-bild-deines-profils); ihr Name ist die Auswahl —
klick darauf, um ein anderes Profil zu wählen —, und der Stift daneben benennt um;
danach **Neues Profil**. **Verbundene Konten** beginnt mit derselben Auswahl in
einer Leiste, *Profil bearbeiten*. Die Auswahl bestimmt, welches Profil du
**bearbeitest**; sie ändert nicht das, das die App **verwendet**. Weichen beide ab,
sagt es ein bernsteinfarbenes Band — *Du bearbeitest Arbeit. Die App verwendet
Privat* —, mit **Dieses Profil verwenden** zum Wechseln. In diesem Moment wird ein
Konto am leichtesten mit dem falschen Profil verknüpft, deshalb nennt Verbundene
Konten das Profil auch auf jeder Karte und auf der Schaltfläche selbst: **Mit dem
Profil Arbeit verknüpfen**, und die Bestätigung wiederholt es. Ein Profil löschst
du an derselben Stelle, mit Rückfrage.

Unter der Karte folgen die Git-Identität und das Signieren von Commits. Ist ein
Repository offen, das als jemand anderes committet — seine Git-Konfiguration nennt
einen anderen Autor —, sagt es eine Zeile, *my-repo committet als … nicht als
dieses Profil*, mit **Identität auf das aktuelle Repo anwenden**; stimmen beide
überein, gibt es nichts anzuwenden und die Zeile fehlt. Neben **E-Mail** bietet
**Noreply verwenden** die Noreply-Adresse von GitHub oder GitLab für jedes
verbundene Konto an, damit Commits dein Kontobild zeigen, ohne deine echte Adresse
zu veröffentlichen; nutzt du eine davon, stellt dasselbe Menü die Adresse wieder
her, die du vorher hattest. Danach eine Übersicht seiner **verbundenen Konten** —
eine Zeile pro Host mit *Verbunden*, *Token abgelaufen oder Fehler*, *Nicht
erreichbar* oder *Nicht verbunden* und **Verbinden** oder **Erneuern**, die
Verbundene Konten auf diesem Host öffnen — und welche KI das Profil nutzt.

Die Übersicht prüft leise, ohne Anmeldefenster, bei jedem Öffnen der Seite und bei
jeder Token-Änderung; sie fragt nie regelmäßig nach. Was sie findet, nutzt auch das
Seitenmenü: **Verbundene Konten** zeigt eine kleine Warnzahl, wenn ein Token
abgelehnt wurde oder fehlschlug, und nur für Prüfungen, die die Einstellungen
ohnehin gemacht haben. Ein nicht erreichbarer Host zählt nicht — das Token kann in
Ordnung sein.

![Das Profil Arbeit bearbeiten, während die App ein anderes verwendet: das bernsteinfarbene Band und der Verknüpfen-Knopf, der Arbeit nennt](../../screenshots/settings-profile-band.webp)

## Die KI wird geteilt

Ein Profil braucht keine eigene KI: Eine [allgemeine
KI](ai.md#eine-ki-für-alle-profile) bedient jedes Profil, und ein Profil
entscheidet sich nur dann für eine eigene, wenn es muss. Die Wahl gilt für
alles: Ein Profil auf der allgemeinen KI schreibt auch so, wie die allgemeine KI
eingestellt ist — Commit-Stil, zusätzliche Regeln für Commits, Repository-Chat. Ein Profil,
das einen anderen Stil braucht, bekommt eine eigene KI, eine Kopie der
allgemeinen, die es dann ändern kann. All das wird auf der Seite **KI**
bearbeitet; die Profilseite sagt nur, welche KI das Profil verwendet, und
verlinkt dorthin.

## Jedes Profil, seine eigenen Konten

Neben einem Token kann ein Profil eine Anmeldung **verknüpfen**, die schon auf dem
Rechner liegt — aus dem Credential Helper von git oder der GitHub CLI — unter
Einstellungen → Verbundene Konten. Eine Verknüpfung gehört genau einem Profil: Ein
neues Profil startet getrennt, und ein Konto, das ein anderes Profil schon hält,
wird abgelehnt. So können zwei Profile zwei GitHub- (oder Azure-DevOps-) Konten
nebeneinander haben. Ein verknüpfter Host braucht kein Token, daher bleibt sein
Token-Feld hinter **Stattdessen ein persönliches Zugriffstoken verwenden**
verborgen. **Ein Token erstellen**, neben der Beschriftung des Feldes, öffnet die
Token-Seite des Hosts. Siehe [Hosting](hosting.md#tokens).

## Bindung pro Repository

Ein Repository kann an ein Profil **gebunden** werden, sodass ein
Hintergrund-Fetch darauf sich immer mit dem richtigen Konto authentifiziert —
auch dann, wenn du gerade auf ein Repository schaust, das zum anderen gehört.

Die Regel ist einfach: **Die Hosting-Aktionen eines Repositorys laufen immer als das
Profil, an das es gebunden ist.** Fetch, Pull und Push; die Pull-Request-Liste und
jede Seite dahinter — Details, Dateien, Checks und ihre Logs, Kommentare und
Antworten, Genehmigen, Änderungen anfordern, Mergen; einen Pull Request erstellen
oder umleiten und einen Stack einreichen; CI-Badges im Graphen; Issues,
Meilensteine und Releases; Azure-Boards-Work-Items. Welches Profil in der
Titelleiste aktiv ist, spielt keine Rolle, und ebenso wenig, welcher Tab vorne
liegt. Ein Repository, das nicht gebunden ist, nutzt das aktive Profil.

Der [Klon-Dialog](cloning.md) bindet ein neues Repository für dich: Sein
Anbieter-Tab listet Repositorys auf, klont und bindet dann als das **im Dialog
gewählte Profil** (das aktive, solange du es nicht änderst). Änderst du die
Auswahl, lädt die Liste neu als dieses Profil.

**Remote hinzufügen** funktioniert genauso für ein Repository, das du schon hast.
Seine Auswahl beginnt bei dem Profil, an das das Repository gebunden ist (sonst
beim aktiven). Wählst du ein anderes, laufen das Anlegen des Repositorys beim Host,
der folgende Push und jeder spätere Hosting-Aufruf als die neue Wahl: Das
Repository wird daran gebunden, sobald das Remote hinzugefügt ist. Eine URL
einzufügen ändert keine Bindung.

Hat ein gebundenes Profil keine Zugangsdaten für einen Host, sagt der Fehler das
beim Namen — *Mit dem Profil „Arbeit“, an das dieses Repository gebunden ist, ist
kein GitHub-Konto verknüpft* —, statt auf das gerade aktive Profil zu zeigen.

Was die Bindung nicht kann:
- Sie wählt aus, welche *deiner* gespeicherten Zugangsdaten verwendet werden; sie
  legt keine an. Ein gebundenes Profil ohne Token oder Verknüpfung für diesen Host
  bekommt überhaupt keine Zugangsdaten — es leiht sich nie die des aktiven Profils,
  und auch der Credential Helper von git ist für dieses Remote abgeschaltet, sodass
  Fetch, Pull und Push als niemand rausgehen statt als das Konto, das der
  Anmeldedaten-Manager des Rechners gerade hält. Ein privates Repository schlägt
  dann mit einem Fehler fehl, der das gebundene Profil nennt, bis es Zugangsdaten
  dafür hat. Wie ein Token gilt das Rausgehen als niemand für den ganzen Server des
  Remotes — seine anderen Repositorys, eine Weiterleitung, Git LFS — und für keinen
  anderen Server unter derselben Adresse. Remotes auf einem Host, den kein Profil
  bedienen kann, und Repositorys, die nicht gebunden sind, bleiben wie bisher dem
  Helper von git überlassen.
- Benachrichtigungen sind der eigene Posteingang des Kontos, nicht der eines
  Repositorys: Sie kommen immer vom aktiven Profil.

Tokens liegen in deinem [Schlüsselbund des Betriebssystems](security.md), nie in der
Einstellungsdatei.

**Siehe auch:** [Sicherheit & Geheimnisse](security.md) · [Hosting](hosting.md)
