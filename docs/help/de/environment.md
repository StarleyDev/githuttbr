---
title: Umgebungsprüfung
category: Erste Schritte
order: 6
summary: Worauf GitHuttBr außerhalb der eigenen Installation angewiesen ist — git, LFS, das native Terminal, git's Credential Helper, die GitHub CLI und Datei-Überwachung — an einer Stelle geprüft.
keywords: git nicht gefunden spawn git ENOENT git installieren windows winget umgebung environment doktor diagnose prüfung git version lfs node-pty terminal basis-shell credential helper store gh github cli scopes workflow inotify max_user_watches
source: d45b33690e6b180682456ffe9692a40c623d7064
---

# Umgebungsprüfung

Manche Fehler haben gar nichts mit dem Repository zu tun. Sie kommen von der
Maschine: ein git, das zu alt für die Profil-Anmeldung ist, ein Terminal, das
still in den Basismodus gefallen ist, eine GitHub-CLI-Anmeldung, die keine
Workflow-Dateien pushen darf. Jeder davon zeigt sich später als vager Fehler,
mitten in etwas anderem. **Einstellungen → Umgebung** (auch *Settings:
Environment* in der Befehlspalette) prüft sie vorab.

Der [Repository-Doktor](repo-settings.md) beantwortet eine andere Frage: ob
*dieses Repository* hier bauen kann, nach dem, was seine `.githuttbr.json`
verlangt. Die Umgebungsprüfung betrifft die App selbst und ist für jedes
Repository gleich.

![Umgebungsprüfungen in den Einstellungen](../../screenshots/settings-environment.webp)

## Wenn git fehlt

GitHuttBr verwendet das auf deinem Computer installierte git und bringt kein
eigenes mit. Ohne git im `PATH` schlägt jede Aktion fehl, und der rohe Fehler,
`spawn git ENOENT`, sagt nicht, warum. Deshalb sucht die App bei jedem Start nach
git. Findet sie keins, sagt es ein rotes Band oben im Fenster. Es bietet den
Installationsbefehl an, wo die Plattform einen naheliegenden hat
(`winget install --id Git.Git -e` unter Windows, `xcode-select --install` unter
macOS), die Schaltfläche **Git herunterladen**, die die Downloadseite von git
öffnet, und **Umgebung**, die diese Seite öffnet. Ein Fehler, der trotzdem in
einer Meldung landet, wird genauso erklärt.

![Das Band oben, wenn git nicht gefunden wird, unter Windows](../../screenshots/git-missing.webp)

Ein Repository, dessen Ordner fehlt — verschoben, umbenannt, gelöscht oder auf
einem nicht angeschlossenen Laufwerk —, scheitert mit demselben rohen Fehler.
GitHuttBr prüft zuerst den Ordner und sagt stattdessen das, damit niemand wegen
eines fehlenden Ordners git neu installiert.

Unter Windows sind die häufigsten Ursachen:

- Git for Windows wurde nie installiert. GitHub Desktop zum Beispiel nutzt eine
  private Kopie von git, die andere Programme nicht sehen.
- Im Installer wurde *Use Git from Git Bash only* gewählt. GitHuttBr findet git
  trotzdem in seinem Installationsordner (siehe unten), andere Programme aber
  nicht. Um das zu beheben, führe den Installer erneut aus und wähle die Option,
  die git auch für Software von Drittanbietern auf die Kommandozeile bringt (*Git
  from the command line and also from 3rd-party software*).
- Git wurde installiert, während GitHuttBr schon offen war.

Ein Windows-Programm behält den `PATH`, mit dem es gestartet wurde. Klicke nach
der Installation von git also auf **Erneut prüfen** im Band — ohne Neustart.
GitHuttBr liest den aktuellen `PATH` aus der Registry nach und sucht zusätzlich in
den Ordnern, die die Git-Installer verwenden (`Program Files\Git\cmd`,
`AppData\Local\Programs\Git\cmd`, Scoops `shims`), was auch die Installation *Git
Bash only* abdeckt. Taucht git auf, laden die offenen Repositories neu. Scheitert
in der Zwischenzeit eine Aktion, weil git fehlt, macht die App dieselbe Suche von
selbst: Einen Lesevorgang wiederholt sie einmal, einen Schreibvorgang überlässt
sie dir zum erneuten Ausführen.

Unter macOS und Linux findet **Erneut prüfen** git nur in einem Ordner, der beim
Start schon im `PATH` war — dort legen Homebrew und der Paketmanager des Systems
es ab. Überall sonst starte die App neu. Führe `where git` (Windows) oder
`command -v git` (macOS, Linux) in einem neuen Terminal aus, um zu sehen, welches
git das System findet.

## Was geprüft wird

| Zeile | Grün heißt | Gelb oder rot heißt |
|-------|------------|---------------------|
| **Git** | git 2.31 oder neuer liegt im `PATH` | Älter als 2.31: Das Konto eines [Profils](profiles.md) kann sich für Fetch und Push nicht anmelden. Fehlt: Nichts funktioniert, bis git installiert ist |
| **Git LFS** | `git lfs` ist installiert | Nicht installiert. Nur Repositories, die Dateien in LFS halten, brauchen es |
| **Terminal** | Das native Terminal wurde geladen | Das [Terminal](terminal.md) läuft im Basismodus: keine Farben, keine Größenänderung, keine Vollbildprogramme |
| **Credential Helper** | git hat einen Helper für HTTPS-Passwörter — global oder für bestimmte Hosts (was `gh auth setup-git` einrichtet) | Kein Helper, also fragt git außerhalb von GitHuttBr jedes Mal. Oder `store`, das sie im Klartext ablegt. Siehe [Credential Helper](credentials.md) |
| **GitHub CLI** | `gh` ist mit dem Scope `workflow` angemeldet | Ohne ihn angemeldet: GitHub lehnt jeden Push ab, der `.github/workflows` ändert |
| **Datei-Überwachung** (Linux) | Das inotify-Limit ist mindestens 65.536 | Ein niedrigeres Limit ist mit ein paar großen offenen Repositories erschöpft, und neue Ordner aktualisieren den Status nicht mehr |

Eine Zeile, die nicht zutrifft, entfällt: die GitHub CLI, wenn sie nicht
installiert oder nicht angemeldet ist, die Datei-Überwachung unter macOS und
Windows.

## Beheben, was sie findet

Wo es eine Lösung gibt, zeigt die Zeile sie als Befehl mit Kopier-Knopf. Zum
Beispiel fügt `gh auth refresh -h github.com -s workflow` den fehlenden Scope
hinzu, und eine `sysctl`-Zeile hebt das inotify-Limit an. **Die Seite führt
selbst nie etwas aus.** Manche Lösungen brauchen `sudo` oder ändern globale
Konfiguration, und die solltest du lesen, bevor du sie ausführst. Danach
**Erneut prüfen** drücken.

## Grenzen

- Geprüft wird, was die App aus ihrem eigenen Prozess sieht. Ein Shell-Profil,
  das `PATH` nur in deinem Terminal ändert, kann die beiden auseinanderbringen.
- Die GitHub-CLI-Zeile spiegelt die eigene Anmeldung von `gh`, nicht die unter
  **Einstellungen → Verbundene Konten** verbundenen Konten. Das sind getrennte
  Anmeldungen. Ein fehlender `workflow`-Scope dort zeigt sich stattdessen als
  abgelehnter Push.
- Sie meldet, was installiert ist. Sie installiert oder aktualisiert nichts.
- Außerhalb des `PATH` sucht sie git nur in den Standard-Installationsordnern. Die
  private Kopie von GitHub Desktop und portable Installationen werden erst
  gefunden, wenn ihr Ordner im `PATH` liegt.
