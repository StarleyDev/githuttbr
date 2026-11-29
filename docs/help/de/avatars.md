---
title: Autor-Avatare
category: Anpassen
order: 103
summary: Gravatar-Fotos, dann GitHub-Profilbilder, dann ein generierter Blob-Avatar — und ein Gesicht in der Titelleiste, das auf das Repository reagiert.
keywords: avatar avatare gravatar github noreply profilbild enterprise ghes blobatar autor foto bild identicon gesicht offline datenschutz privatsphäre e-mail hash stimmung ausdruck animation bewegung traurig wütend fröhlich nachdenklich ängstlich unsicher krank müde detached stash ruhend
source: ec587929d824af09cf5aab163bcec541e1fb94d8
---

# Autor-Avatare

Eine Commit-Liste ist eine Wand aus Namen, und Namen liest man langsam. Ein Bild
neben jedem macht aus „wer hat das geschrieben“ eine Frage, die man mit einem Blick
beantwortet. GitHuttBr gibt jedem angezeigten Autor eines: in der Autorenspalte des
Graphen, in den Commit-Details neben Autor und jedem Co-Autor, in der Co-Autoren-
Auswahl beim Schreiben, im Profilwechsler und neben jedem Profil in den
Einstellungen.

## Woher das Bild kommt

Drei Quellen, in dieser Reihenfolge probiert. Die erste, die ein Bild hat, gewinnt:

| Quelle | Wann sie genutzt wird |
|---|---|
| **Gravatar** | Die Commit-E-Mail hat ein Gravatar-Konto. Per HTTPS geladen, anhand eines SHA-256-Hashs der kleingeschriebenen E-Mail. Übersprungen für GitHub-Noreply-Adressen, die dort niemand registriert. |
| **GitHub** | Die E-Mail ist eine GitHub-Noreply-Adresse, oder das Repository liegt auf GitHub oder einem GitHub Enterprise Server, für den dein Profil ein Token hat, und die E-Mail gehört dort zu einem Konto. |
| **Generierter Avatar** | Alles andere — nirgends ein Foto, kein Netz, oder die Abfragen abgeschaltet. Lokal aus der E-Mail gezeichnet, nie geladen. |

Gravatar kommt zuerst, weil es nichts kostet außer einer Bildanfrage, und eine
dort registrierte Adresse trägt ein Bild, das jemand genau dafür gewählt hat.
GitHub kommt als Zweites, weil es für die meisten Adressen einen API-Aufruf
braucht.

### Wie GitHub das Bild findet

Ein Commit enthält einen Namen und eine E-Mail, nie ein Konto — das Bild muss
also über die E-Mail gefunden werden. Je nach Adresse gibt es zwei Wege:

- **Eine Noreply-Adresse** — `12345+login@users.noreply.github.com` oder die
  ältere `login@users.noreply.github.com` — nennt ihr Konto direkt. GitHuttBr macht
  daraus sofort die Adresse des Bildes (`avatars.githubusercontent.com/u/12345`,
  oder `github.com/login.png` bei der alten Form) und lädt nur das Bild. Kein
  Token, kein API-Aufruf, und es funktioniert in jedem Repository, wo auch immer
  es gehostet ist.
- **Jede andere Adresse** wird auf dem eigenen Server des Repositorys
  nachgeschlagen, mit dem Token deines Profils für diesen Server: GitHuttBr fragt
  nach einem Commit dieses Autors (`GET /repos/{owner}/{repo}/commits/{sha}`, oder,
  wenn dieser Commit noch nicht gepusht ist, nach dem neuesten Commit mit dieser
  E-Mail), und der Server antwortet mit dem Konto, zu dem er gehört — dasselbe,
  was er tut, um den Commit auf seiner eigenen Website darzustellen. Das findet
  ein Konto nur, wenn die E-Mail **zu diesem Konto hinzugefügt und dort
  verifiziert** ist. Eine private Adresse, mit der du committest, die du aber nie
  bei GitHub hinzugefügt hast, ist dort nicht mit dir verknüpft, und kein Client
  kann sie finden.

Der Graph fragt gebündelt — eine Anfrage pro Repository für alle Autoren auf dem
Bildschirm, jeden Autor einmal — und höchstens vier Anfragen gleichzeitig. Meldet
der Server, dass das Rate-Limit aufgebraucht ist, fragt GitHuttBr diesen Server bis
zu der genannten Zeit nicht mehr und versucht es danach erneut.

**GitHub-Bilder erscheinen, sobald deine Tokens entsperrt sind.** Im Schlüsselbund
gespeicherte Tokens bleiben verschlüsselt, bis du etwas tust, das eines braucht —
die Einstellungen öffnen, pushen, Pull Requests auflisten. Ein Bild zu zeichnen
gehört nicht dazu: Es ruft nie von sich aus die Schlüsselbund-Abfrage auf, daher
bekommen Autoren direkt nach dem Start ihr Gravatar oder das generierte Gesicht,
und dein Avatar in der Titelleiste sein generiertes. Sobald die Tokens entsperrt
sind, fragen die Bilder, die darauf gewartet haben, erneut — im Graphen wie in der
Titelleiste.

Bis dahin kann GitHuttBr nicht erkennen, welche Server ein gespeichertes Token
haben, ohne den Speicher zu entschlüsseln, und ein gespeichertes Token hat Vorrang
vor einer Anmeldung auf dem Rechner (dem Credential Helper von git oder der GitHub
CLI) — solange es also einen verschlüsselten Speicher gibt, der eines enthalten
könnte, wartet es auf die Entsperrung, statt GitHub als ein womöglich anderes Konto
zu fragen. **Das gilt auch für ein Profil, das nur über eine Anmeldung auf dem
Rechner verbunden ist**, wenn derselbe Computer andere Geheimnisse im Schlüsselbund
gespeichert hat (einen KI-Schlüssel, das Token eines anderen Profils): Seine
GitHub-Bilder kommen nach der ersten Entsperrung, nicht beim Start. Noreply-Adressen
brauchen kein Token und erscheinen sofort.

Gibt es keinen verschlüsselten Speicher, auf den zu warten wäre — gar nichts im
Schlüsselbund gespeichert, oder der Schlüsselbund abgelehnt (im Erklärdialog oder
unter **Einstellungen → Sicherheit & Bestätigungen**) —, sind die Anmeldung auf dem
Rechner und jedes Token, das du in dieser Sitzung eingegeben hast, alles, was es
gibt, und sie werden von Anfang an genutzt. Ein Schlüsselbund, der eingeschaltet,
aber auf diesem System nicht verfügbar ist (ein Linux-Desktop ohne Secret Service),
wird erst beim ersten echten Entsperrversuch entdeckt — ein Bild zu zeichnen fragt
den Schlüsselring nie etwas, weil diese Frage unter macOS selbst schon die Abfrage
ist —, dort warten die Bilder also auf den ersten Push, die erste Pull-Request-Liste
oder den ersten Besuch der Einstellungen und nutzen dann die Anmeldung auf dem
Rechner. Ein Token, das du eingegeben hast, während der Schlüsselbund nicht
verfügbar war, lebt nur für die Sitzung im Speicher und wird sofort genutzt.

Was zurückkam, wird gemerkt: für die Sitzung im Speicher und auf der Platte in
`github-avatars.json` im Datenordner von GitHuttBr — ein gefundenes Bild für 7 Tage,
„kein Konto“ für einen Tag. „Kein Konto“ wird nur festgehalten, wenn der Server
einen Commit mit dieser E-Mail gezeigt hat, dessen Autor kein Konto ist. **Kein
Commit mit dieser E-Mail in diesem Repository** — ein Autor, der nur anderswo
gepusht hat — beweist nichts über das Konto — und ändert sich mit dem nächsten Push
des Autors —, deshalb hält es die Abfrage in diesem Repository nur zehn Minuten
zurück und wird nie als „kein Konto“ festgehalten; derselbe Autor bekommt sein Bild
im nächsten Repository trotzdem. Auch ein **404** sagt nichts über den Autor —
GitHub gibt dieselbe Antwort für ein privates Repository, das dein Token nicht
sehen kann, oder eines, für dessen SSO es nicht autorisiert ist —, also hält
GitHuttBr nichts fest und lässt dieses Repository zehn Minuten in Ruhe, während
dieselben Autoren in Repositorys, die du sehen kannst, ihre Bilder weiter bekommen.
Ein **leeres Repository** (409) wird auf dieselbe Weise zehn Minuten in Ruhe
gelassen. Die Datei ist nach einem SHA-256-Hash von Server und E-Mail geschlüsselt,
pro Installation gesalzen, und enthält daher keine Adresse in lesbarer Form. **Sie
nennt aber die Konten**: Ein gefundenes Bild wird als seine Adresse gespeichert, und
die Adresse eines GitHub-Bildes enthält die numerische ID des Kontos
(`avatars.githubusercontent.com/u/12345`), die jeder zurück in einen Login
verwandeln kann. Die Datei sagt also, welche GitHub-Konten dieser Computer
gezeichnet hat — nicht über welche E-Mail. Nur dein Benutzerkonto kann sie lesen,
und sie zu löschen ist immer gefahrlos: Die Bilder werden erneut angefragt.

Der generierte Avatar ist ein kleines Wesen, kein farbiges Quadrat: dieselbe
E-Mail ergibt immer dieselbe Form und dieselben Farben, also bleibt ein Autor über
Repositorys und Neustarts hinweg erkennbar. Zwei verschiedene E-Mails kollidieren
praktisch nie. Gezeichnet wird er von
[blobatar](https://github.com/Alain00/blobatar) (MIT), und er braucht überhaupt
kein Netz — ein Repository voller Autoren ohne Gravatar bekommt trotzdem einen
vollständigen Satz unterscheidbarer Gesichter, offline, beim ersten Zeichnen.

Weil der Startwert die **Commit-E-Mail** ist, bekommt ein Autor, der unter zwei
Adressen committet, zwei Avatare. Das ist Absicht — es ist dasselbe Signal, das die
Autorenspalte des Graphen gibt, und so fällt einem meist ein Maschinenkonto oder
eine falsch gesetzte `user.email` auf. Korrigiere es mit
[Autor-Attributen](attributes.md), wenn die zwei Adressen wirklich eine Person sind.

## Das Gesicht in der Titelleiste

Der Avatar neben deinem Profilnamen ist der einzige Avatar in GitHuttBr, der für
**dich, in diesem Repository, jetzt** steht — also der einzige, der auf den Zustand
des Repositorys reagiert. Er zieht ein Gesicht, wenn etwas los ist, und bleibt sonst
neutral.

![Der Avatar der Titelleiste mit seinem wütenden Gesicht](../../screenshots/avatar-mood.webp)

Worauf er reagiert, Schlimmstes zuerst: Dateien, die in Konflikt geblieben sind;
ein Merge, Rebase, Cherry-Pick oder Revert, dem git nie gesagt wurde, wie es zu
enden hat; ein losgelöster HEAD — alarmiert, wenn nicht committete Arbeit darunter
liegt, sonst nur unsicher; Commits, die sich ungepusht oder ungeholt stapeln;
Änderungen, die sich uncommittet stapeln; eine Stash-Schublade, die niemand
öffnet; und ein Repository, in dem seit einem Monat nichts gelandet ist.

Das Schlimmste gewinnt: ein Repository mit Konflikten *und* vierzig ungepushten
Commits trägt die Konflikte. Beim Überfahren des Avatars nennt der Tooltip genau,
was das Gesicht verursacht hat — ein Bild, das sich ohne genannten Grund ändert,
ist ein Rätsel und kein Signal. Zu lesen ist der Tooltip; das Gesicht bringt einen
nur dazu hinzusehen.

Die Schwellen sind absichtlich hoch. Ein Gesicht, das beim ersten ungepushten
Commit besorgt wird, ist dauerhaft besorgt, und ein dauerhaftes Signal ist eines,
das man zu übersehen lernt. Ein Branch ohne Upstream bleibt neutral statt zufrieden:
„synchron“ ist keine Aussage, die man über einen Branch treffen kann, den niemand
gepusht hat.

**Das ist Dekoration, keine Messtechnik.** Die Statusleiste trägt die echten
Zahlen, und ihr ist zu glauben. Das Gesicht sagt nur *da ist etwas*, auf einen
Blick.

### Bewegung

Der Avatar in der Titelleiste atmet und blinkt von sich aus. Abschalten unter
**Einstellungen → Layout & Terminal → Profil & Identität-Avatar animieren** — der Ausdruck folgt
weiter dem Repository, er bewegt sich nur nicht mehr. Bewegung wird außerdem
automatisch übersprungen, wenn dein System reduzierte Bewegung verlangt.

Nur dieser eine Avatar animiert. Ein animierter Avatar muss als lebendes SVG
gezeichnet werden statt als zwischengespeichertes Bild — in Ordnung für einen,
Verschwendung für die mehreren Hundert, die ein scrollender Graph zeichnet.

## Das Bild deines Profils

Der Avatar in der Titelleiste und in der Profilliste ist deiner, also kannst du ihn
wählen. Klick auf das Bild der Profilkarte unter **Einstellungen → Profil &
Identität** — das Stift-Abzeichen markiert es —, und darunter öffnet sich der
Avatar-Editor mit fünf Quellen:

| Quelle | Was sie zeigt |
|---|---|
| **Automatisch** | Der Standard: dein Gravatar für die Git-E-Mail des Profils, sonst das Bild des GitHub-Kontos, mit dem das Profil verbunden ist (zuerst github.com, dann jeder Enterprise Server, für den es ein Token hat), sonst das generierte Gesicht — das, das auf das Repository reagiert. |
| **Aus der Integration** | Das Bild des GitHub- oder GitLab-Kontos, mit dem dieses Profil unter Verbundene Konten verbunden ist. Deaktiviert, bis es eines gibt. |
| **Symbol** | Eines von 24 Zeichen auf einer Farbe deiner Wahl. |
| **Bild** | Eine Datei deiner Wahl — PNG oder JPEG. Sie wird auf ihr mittiges Quadrat zugeschnitten, auf 256 px skaliert und auf diesem Computer im Datenordner von GitHuttBr abgelegt, nicht in der Einstellungsdatei. Bis zu 1 MB und 4096 px pro Seite: Ein Foto direkt aus einer Handykamera ist meist größer, also verkleinere es vorher. |
| **Aus einem Repository** | Ein Symbol oder Logo aus einem der Repositorys des Profils — das der App oder das der Firma —, wie ein Bild ins Profil kopiert. |

Ein Bild reist mit **Einstellungen → Daten & Sicherung → Einstellungen exportieren**
und kommt beim Import zurück; das Profil zu löschen löscht es.

![Einstellungen → Profil & Identität → Avatar auf Symbol: eine Rakete auf blauem Grund, mit dem
Symbolraster und den Farben](../../screenshots/profile-avatar.webp)

### Ein Symbol aus einem Repository

Ein Arbeitsprofil hat oft schon ein fertiges Bild: das App- oder Firmensymbol in
seinem Repository. **Aus einem Repository** listet die wahrscheinlichsten aus den
Repositorys, die **an das Profil gebunden** sind (oder, wenn keins gebunden ist,
aus dem gerade geöffneten):

- zuerst das App-Symbol selbst (`icon.png`, `Resources/icon.png`);
- ein iOS-`AppIcon.appiconset` in seiner **größten** Größe, ein Android-Launcher-Symbol
  (`mipmap-*/ic_launcher.png`) in seiner **höchsten** Dichte;
- dann Logos und andere Bilder mit Symbol-Namen.

Unter der Liste wird gezählt und erklärt, was weggelassen wurde: Bilder in
Abhängigkeits- und Build-Ordnern (`node_modules`, `Pods`, `build`…), die
kleineren Größen bereits gelisteter Symbole und Launcher-Symbole, die Vektor-XML
sind. Eins auszuwählen kopiert es ins Profil, auf 256 px verkleinert — das
Repository zu verschieben, umzubenennen oder zu löschen, berührt den Avatar nicht.

Solange ein Profil auf **Automatisch** steht und der Avatar-Editor offen ist,
bietet er einmal das wahrscheinlichste Symbol an: *Das Symbol von my-app
verwenden?* — **Verwenden**, **Anderes wählen** oder **Nicht jetzt**, womit er bei
diesem Profil nicht mehr fragt. Nichts ändert sich, bis du wählst.

![Ein Profilbild aus den App-Symbolen eines Mobil-Repositorys wählen](../../screenshots/profile-avatar-repo.webp)

Was es nicht kann: Es bietet nur Bilder an, die das Repository als Dateien
enthält (PNG, JPEG, WebP, SVG und ähnliche), keine beim Build erzeugten Symbole;
und es hält nicht mit dem Repository Schritt — ein neues Symbol dort wird wieder
von Hand gewählt.

**Ein Commit trägt nie ein Bild.** Er enthält einen Namen und eine E-Mail, sonst
nichts. GitHub und GitLab zeigen dein Kontobild bei einem Commit, dessen E-Mail zu
deinem Konto gehört. Willst du deine echte Adresse nicht veröffentlichen, bietet die
Git-Identität des Profils nach dem Verbinden **Meine GitHub-Noreply-E-Mail
verwenden** an – eine Adresse, die der Dienst privat hält und die deine Commits
trotzdem dir zuordnet.

Das gilt nur für deine Profile. Alle anderen Autoren bekommen weiter das Bild ihrer
Commit-E-Mail, wie oben beschrieben. Ein gewähltes Bild hat, wie ein Gravatar-Foto,
keinen Gesichtsausdruck: Das Gesicht, das auf das Repository reagiert, ist das automatische.

## Die Abfragen abschalten

Zwei Schalter, beide unter **Einstellungen → Graph → Zeileninhalt**:

- **Avatare anzeigen** ist der Hauptschalter. Aus bedeutet keine Anfrage an
  `gravatar.com` oder an GitHub nach einem Bild, niemals — nicht verzögert, nicht
  zwischengespeichert-und-wiederholt —, und Avatare erscheinen weiter, alle lokal
  generiert.
- **GitHub-Profilbilder verwenden** (standardmäßig an) schaltet nur die
  GitHub-Quelle ab: Noreply-Adressen gehen zurück zu Gravatar, und die API wird nie
  nach Autoren gefragt. Gravatar funktioniert weiter.

Das sind also Datenschutzschalter, keine „Bilder verstecken“-Schalter. Es gibt keine
Einstellung, die Avatare ganz entfernt.

### Was wohin gesendet wird

| Gesendet | An | Wann |
|---|---|---|
| SHA-256 der E-Mail | `gravatar.com` | Jeder Autor mit E-Mail, außer Avatare anzeigen ist aus. |
| Die Konto-ID oder der Login in einer Noreply-Adresse | `avatars.githubusercontent.com` / `github.com` | Ein Noreply-Autor, außer einer der beiden Schalter ist aus. Kein Token. |
| Besitzer/Name des Repositorys, ein Commit-SHA und die E-Mail des Autors | Der eigene GitHub-Server des Repositorys — `api.github.com` für ein Repository auf github.com, der Enterprise Server selbst für eines, das dort gehostet ist | Ein Autor ohne Gravatar, in einem Repository auf einem GitHub, für das dein Profil ein Token hat. Mit dem Token dieses Servers und keinem anderen. |
| Das Token deines Profils | Sein eigener Server (`GET /user`) | Einmal pro Sitzung und Konto, für dein eigenes Bild in der Titelleiste — erneut, nachdem du ein anderes Konto verbindest. |

Ein Token wird nur an den Server gesendet, für den es gespeichert wurde: Ein
github.com-Token geht nie an einen Enterprise Server, das Token eines Enterprise
Servers geht nie an github.com, und ein Repository auf einem anderen Host sendet
nichts. Ohne Token gibt es überhaupt keinen API-Aufruf — anonyme Clients bekommen
60 Anfragen pro Stunde, die ein einziger Graph mit einem Scrollen verbrauchen würde.
An keinen weiteren Dritten geht irgendetwas.

## Die Grenzen

- **Eine Gravatar-Abfrage verrät gravatar.com, dass diese E-Mail angesehen wurde.**
  Der Hash ist kein Geheimnis: wer eine Kandidaten-E-Mail hat, kann sie hashen und
  vergleichen. Wenn die Autorenliste eines Repositorys nichts ist, das du einem
  Dritten geben willst, schalte die Abfrage ab, bevor du es öffnest.
- **Unter den Hosts nur GitHub.** Bilder, die auf GitLab, Bitbucket, Azure DevOps
  oder Forgejo hochgeladen wurden, werden für Commit-Autoren nicht gelesen.
- **GitHub braucht die E-Mail am Konto.** Die API findet einen Autor nur über eine
  E-Mail, die zu seinem GitHub-Konto hinzugefügt und verifiziert ist. Ein Commit mit
  einer Adresse, bei der das nicht so ist — eine Arbeitsadresse, ein Tippfehler, der
  Standard einer Maschine —, bekommt Gravatar oder das generierte Gesicht, und
  ebenso jeder Autor in einem Repository ohne GitHub-Remote, es sei denn, seine
  Adresse ist eine Noreply-Adresse.
- **Gesperrte Tokens halten GitHub-Bilder zurück.** Solange der Schlüsselbund-Speicher
  noch verschlüsselt ist, warten Autoren ohne Noreply-Adresse und dein Bild in der
  Titelleiste auf die erste Entsperrung — selbst mit einer Anmeldung auf dem
  Rechner, wenn überhaupt etwas im Schlüsselbund gespeichert ist. Warum, steht oben.
- **Ein GitHub-Bild kann GitHubs Standard sein.** Ein Konto, das nie ein Foto
  hochgeladen hat, hat GitHubs generiertes Muster, und das siehst du.
- **Noreply-Adressen von Enterprise Servern werden nicht entschlüsselt.** GitHub
  dokumentiert kein Format dafür, also laufen sie wie jede andere Adresse über die
  API.
- **Die API liest das `origin` des Repositorys** (oder sein erstes Remote). Ein
  Fork, dessen `origin` deine Kopie ist, findet die Autoren, die deine Kopie hat.
- **Keine Überschreibungen.** Du kannst kein gewähltes Bild an einen Autor heften
  und den generierten Stil nicht tauschen. Der Avatar ist eine Funktion der E-Mail
  und sonst nichts.
- **Ein Foto hat keinen Ausdruck.** Hat die E-Mail deines Profils ein Gravatar, oder
  ist dein Profil mit einem GitHub-Konto verbunden, zeigt die Titelleiste das Foto
  und kein Gesicht — ein Foto kann keine Miene ziehen. Schalte die Abfragen ab, wenn
  du lieber den ausdrucksstarken Blob willst.
- **Das Gesicht folgt nur dem aktiven Repository.** In einem Tab, das kein
  Repository ist, gibt es nichts, worauf zu reagieren wäre — es bleibt neutral.
- **Eine Lesung auf einmal.** Das Gesicht zeigt das eine Schlimmste, was es
  gefunden hat; ein Repository kann also auf mehrere Arten unordentlich sein und
  trotzdem einen einzigen Ausdruck tragen. Eine Statusliste ist es nicht — das ist
  Sache der Statusleiste und des Tooltips.
- **Klein ist klein.** In der Autorenspalte des Graphen ist der Avatar 16px groß,
  was Farbe und Silhouette trägt, aber kein Detail. Die Commit-Details zeichnen den
  Autor mit 38px, und dort sieht man das Gesicht wirklich.

**Siehe auch:** [Themes & Erscheinungsbild](themes.md) · [Der Commit-Graph](graph.md) ·
[Autor-Attribute](attributes.md) · [Profile](profiles.md)
