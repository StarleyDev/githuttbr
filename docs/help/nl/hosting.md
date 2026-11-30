---
title: Hosting & pull requests
category: Synchroniseren & meerdere repo's
order: 56
summary: Maak overal PR's aan; review en merge ze op GitHub en GitLab.
keywords: pr sluiten heropenen opgeven afwijzen concept klaar voor review terug naar concept close pull request reopen abandon decline draft ready for review mark ready move to draft pull request PR merge request GitHub GitLab Bitbucket Azure DevOps review goedkeuren approve mergen issues
source: 1594d32b11147253f612a4748708d01ba57d465a
---

# Hosting & pull requests

## Aanmaken

Maak een pull request (of merge request) aan zonder de app te verlaten:
branchkeuzelijsten, titel en body voorgevuld vanuit de commits van de branch, een
conceptschakelaar, en de mensen en labels waarmee hij moet aankomen. Voordat je
op **PR aanmaken** drukt, vertelt het venster je ook wat de pull request
meebrengt en of hij zonder conflicten merget, zodat een verkeerd doel of een
vergeten rebase hier opvalt in plaats van op de host.

![Een pull request aanmaken: de branchkaart met 4 commits, 4 bestanden en geen conflicten, een feat-titel, een reviewer, een toegewezen persoon en twee labels](../../screenshots/create-pr.webp)

### Wat het venster toont

| Onderdeel | Wat het je vertelt |
|---|---|
| **Kop** | De repository en de host waar het verzoek heen gaat (GitHub, GitLab, Bitbucket, Azure DevOps, Forgejo) |
| **Van → In** | De twee branches, elk met een pictogram: een branch voor een die je hier hebt, een wolkje voor een die alleen op de remote staat |
| **Wat erin gaat** | Hoeveel commits en bestanden, de toegevoegde en verwijderde regels, en **Geen conflicten met main** of **Conflicten met main** (wijs ernaar voor de bestanden). **Commits bekijken** klapt hun onderwerpen ter plekke open |
| **Bronregel** | Hoe de bron ervoor staat op de remote — zie de tabel hieronder |
| **Titel** | Het Conventional Commits-type als gekleurde chip, in dezelfde kleuren als de lijst met pull requests, en een tekenteller tegen 72 |
| **Omschrijving** | De Markdown-editor met **AI-concept** naast zijn label. Schrijven en Voorbeeld stoppen allebei bij ongeveer 280 px en scrollen van binnen, zodat een lange omschrijving het venster nooit oprekt |
| **Reviewers, Toegewezen aan, Labels** | Elk één rij in één kaart: de keuzes als chips, dan **+ toevoegen** om er meer te typen en te kiezen |
| **Opties** | **Als concept aanmaken** en **Open de pull request in de browser nadat hij is aangemaakt**, naast elkaar |

De aantallen komen uit dezelfde vergelijking die het vooraf invullen gebruikt, en
de conflictcontrole is die van [Conflictradar](conflict-radar.md): git merget de
twee branches in het geheugen en meldt welke bestanden zouden botsen, zonder je
werkmap, je index of een branch aan te raken.

*Beperkingen:* de conflictcontrole werkt met wat deze computer heeft: jouw kopie
van de bron, en het doel zoals het laatst is gefetcht. Een conflict dat de host
ziet met commits die je niet hebt gefetcht, verschijnt hier niet. Met een git
ouder dan 2.38 (geen `merge-tree --write-tree`) zwijgt de controle in plaats van
te gokken. Bevat het doel de hele bron al, dan zegt de regel **Al in main** — er
is niets wat de pull request kan brengen. De 72 van de teller is waar lijsten en
meldingen titels beginnen af te kappen; daarboven wordt hij oranjegeel, maar hij
houdt je nooit tegen bij het aanmaken.

### Welke branches je kunt kiezen

Een pull request wordt geopend tussen branches van de host, dus beide lijsten
tonen elke branch: de lokale en — met een wolkje — de branches die alleen
bestaan op de remote waarop de pull request wordt geopend. Onder de bron zegt
een regel hoe die ervoor staat:

| De bron staat… | Wat het venster doet |
|---|---|
| **Hier en daar, gelijk** | *Bij met origin.* — niets te doen |
| **Alleen op de remote** | Niets te doen: de pull request wordt van daaruit geopend, en het vooraf invullen leest de kopie van de remote. **Ook hierheen halen** maakt er een lokale branch van, zonder ernaar over te schakelen |
| **Alleen op deze computer** | **PR aanmaken** wacht: de host heeft niets om hem van te openen. **Pushen naar origin** stuurt hem op, en de regel verdwijnt |
| **Hier en daar, met niet-gepushte commits** | Een waarschuwing met het aantal — de pull request toont alleen wat op de remote staat — en dezelfde **Pushen naar origin** |

Remote branches zijn de branches die de laatste fetch binnenhaalde: een branch
die sindsdien vanaf een andere machine is gepusht, verschijnt na een fetch.

Werkt op **GitHub, GitLab, Bitbucket en Azure DevOps**. Openstaande PR's/MR's
voor alle vier staan in de zijbalk.

Begin er een vanuit branchvergelijking, de grafiek, de `+` in het PR-paneel, of
vanuit een issue (wat `Closes #N` invult).

## Stapels in de lijst

Pull requests die op elkaar staan vouwen samen tot één regel met een
stapelpictogram, de branch waarop de ketting landt en hoeveel het er zijn. Klap
hem uit om de ketting in leesvolgorde te zien — blad eerst, tot aan de basis —
met een pijltje onder elke regel dat noemt waarin hij samengaat, zodat de
richting op het scherm staat in plaats van uit vier bases te volgen.

Twee dingen maken zo'n groep: GitHubs eigen stapelnummer, als de pull requests
bij een [native stapel](stacks.md) horen, en anders de refs zelf — een pull
request wiens basis de head van een andere is, staat erop. Die tweede regel is
waarom dit ook op GitLab, Bitbucket en Azure DevOps werkt, en voor kettingen die
geopend zijn voordat iets hiervan bestond.

![Een stapel in de pull-requestlijst](../../screenshots/pr-stack-list.webp)

Elke regel draagt de staat van de **checks** van zijn head — hover voor de
aantallen — en op GitHub ook de niveaus die al gesloten of gemerged zijn, die een
lijst met open PR's zou verbergen. Een niveau boven een **gesloten** niveau wordt
als geblokkeerd gemarkeerd: zijn eigen checks mogen groen zijn, maar de branch
waarop hij mikt gaat nooit landen. De acties van de regel verschijnen bij hover,
zodat de titel de breedte houdt.

De checks lezen kost één verzoek per pull request, en alleen bij het verversen
van de lijst.

## Je pull requests op de bovenliggende repository van een fork

In een fork zijn de pull requests die ertoe doen meestal die je opende op de
repository waarvan je forkte, en die staan daar, niet op je fork. Heeft een
repository dus een remote `upstream` die naar een andere GitHub-repository wijst
dan `origin`, dan vraagt de lijst ook `upstream` om zijn open pull requests en
houdt **alleen die waarvan de branch uit je fork komt**. Ze verschijnen onder die
van je fork, onder een kop met de naam van de bovenliggende repository, **Op
owner/repo**. Een klik opent dezelfde detailweergave, met checks en review, op de
bovenliggende repository.

![De eigen pull request van de fork, daaronder zijn pull requests op de bovenliggende repository onder On example/pr-ready-branch](../../screenshots/fork-upstream-prs.webp)

*Grenzen:* alleen GitHub, en alleen een remote met de naam `upstream`. De andere
pull requests van de bovenliggende repository blijven bewust weg: dat is diens
wachtrij, niet jouw werk. Stapels en branch-zoekacties werken nog steeds alleen
met de lijst van `origin`. De bovenliggende repository opvragen kost één verzoek
meer per verversing.

## Reviewen — GitHub en GitLab

![Pull-requestpagina met het gesprek en de zijbalk met reviewers](../../screenshots/pull-request-page.webp)

Een klik op een pull request opent hem als **eigen pagina**. Die hangt aan zijn
repository zoals de wiki: een pictogram met het PR-nummer op het tabblad van de
repository, of op zijn chip in een groep. Klik nogmaals op het pictogram, of op de
naam van de repository, om terug te gaan. **Openen in nieuw tabblad** in het
rechtsklikmenu van de PR geeft hem in plaats daarvan een eigen tabblad. Is de
repository nergens open, dan opent de PR in een eigen tabblad.

Het werk gebeurt in de hoofdkolom, en de zijbalk zegt wat de PR *is*, zonder dat
je hoeft te scrollen. Met AI aan reviewt de ✨-knop in de kop de diff van de PR
zoals de host die meldt, dus het werkt ook voor een branch die je nooit hebt
opgehaald (een fork, die van een ander).

De hoofdkolom heeft drie onderdelen:

| Onderdeel | Wat erin staat |
|---|---|
| **Gesprek** | De beschrijving, opmerkingen en inline reviewdraden (`bestand:regel`, met antwoorden). Alleen het gesprek scrolt: het opmerkingenveld met reageren / goedkeuren / wijzigingen vragen en het mergevak (merge, squash of rebase) blijven vast onderaan staan, zodat een lange pull request ze nooit buiten bereik duwt |
| **Bestanden** | Elk gewijzigd bestand, en de diff van het gekozen bestand naast de lijst, met syntaxkleuring en wijzigingen op woordniveau (geheim ogende bestanden gemaskeerd als die instelling aan staat). Een ✓-„bekeken”-lijst onthoudt je voortgang. Een bestand waarvoor de host geen diff stuurt (binair of te groot) linkt naar de host |
| **Checks** | Hoe de CI van de headcommit verliep, en waarom die mislukte — zie [het tabblad Checks](#het-tabblad-checks). Elke run van de repository — niet alleen die van deze pull request — staat op de pagina [CI-runs](ci-runs.md) |

De zijbalk toont:

| Rij | Toont |
|---|---|
| **Auteur** | Wie hem opende, en wanneer |
| **Status** | Open, concept, gemerged (door wie, wanneer) of gesloten; conflicten met het doel |
| **Reviewers** | De laatste beslissing van elke reviewer (goedgekeurd, wijzigingen gevraagd, gereageerd) en wie nog moet reviewen, teams inbegrepen |
| **Toegewezenen, labels, mijlpaal** | Zoals ingesteld op de host, labels in hun eigen kleuren |
| **Branches** | Bron → doel, en de fork waar hij vandaan komt |
| **Wijzigingen** | Gewijzigde bestanden, commits, toegevoegde en verwijderde regels, met een balk |
| **Checks** | Geslaagd / mislukt / bezig, één klik van het onderdeel Checks |
| **Deelnemers** | Iedereen die meedeed |
| **Activiteit** | Wanneer hij geopend en voor het laatst bijgewerkt werd |

GitLab meldt geen regeltotalen voor een merge request; die worden uit de
bestandslijst opgeteld zodra die geladen is. Een rij die de host niet meldt, valt
weg.

Als iemand halverwege de review force-pusht, laat [wat er sindsdien veranderde](range-diff.md)
precies zien wat er verschoof.

### Het tabblad Checks

Een rode check beantwoordt één vraag slecht: *wat* er brak. Het tabblad Checks
beantwoordt hem zonder een uitstapje naar de website van de CI. Het label van het
tabblad draagt een rood aantal mislukte checks, zodat je het weet voordat je het
opent.

![Het tabblad Checks: een samenvatting van de run, de mislukte test uit het log en het genummerde log](../../screenshots/pr-check-log.webp)

- **De samenvatting** bovenaan zegt hoeveel checks mislukten (of dat ze allemaal
  slaagden, of hoeveel er nog lopen), op welke commit, wanneer de laatste klaar
  was en hoe lang ze samen duurden. **Mislukte opnieuw uitvoeren** start de
  mislukte jobs opnieuw op de host; **CI-runs openen** opent de pagina
  [CI-runs](ci-runs.md) van de repository.
- **Eén kaart per check**, met hoe hij eindigde en hoe lang hij duurde. Een
  mislukte check klapt vanzelf open; een geslaagde blijft één regel tot **Log
  bekijken**. **Log kopiëren** kopieert het log als platte tekst; **Bekijken op de
  host →** opent de check op de site van de host.
- **De mislukte test.** Als het log een run van **vitest**, **jest** of **pytest**
  is, noemt de kaart de tests die mislukten, de fout en waar: de chip `path:line`
  en **Openen in editor** openen het bestand op die regel in je
  [editor](editor.md), en **Bekijken in de PR-diff** schakelt naar het tabblad
  Bestanden op dat bestand als de pull request het wijzigt.
- **Het volledige log** klapt in onder de kaart, genummerd, met behoud van
  kleuren, en de regels die een fout markeren gemarkeerd. Heel lange logs tonen
  hun laatste paar duizend regels, genummerd vanaf het echte begin.

Hoe elke host ervoor staat:

| Host | Log in de app | Tijden en commit | Mislukte opnieuw uitvoeren |
|---|---|---|---|
| GitHub | GitHub Actions-jobs | Ja | Ja — de workflowrun van de job |
| GitLab | Pipelinejobs | Ja | Ja — probeert de mislukte jobs van de pipeline opnieuw |
| Azure DevOps | Buildvalidatie en pipelinestatussen | Nee | Buildvalidatie — probeert de mislukte jobs van de build opnieuw |
| Forgejo | Forgejo Actions-jobs | Uit de status, dus de tijd telt het wachten in de wachtrij mee | Nee — Forgejo heeft er geen API voor |
| Bitbucket Data Center | Nee | Nee | Nee |

Beperkingen:

- De mislukte test wordt uit de tekst van het log gelezen, niet uit een
  testrapport. Een andere runner, een fout voordat de tests draaiden (een build-
  of installatiefout), of een log dat vóór het foutgedeelte is afgekapt, toont
  alleen het log, zoals voorheen. Er worden hoogstens twintig fouten getoond.
- Een pad dat het log afdrukt als dat van de CI-machine zelf
  (`/home/runner/work/…`) wordt waar mogelijk teruggezet naar een pad in de
  repository; een pad waarbij dat niet lukt, wordt getoond maar niet geopend.
- Een check van een andere app (een coverage- of beveiligingsdienst) heeft geen
  log in de app: **Bekijken op de host →** is de enige ingang.

### Sluiten, heropenen en concepten

Per ongeluk geopend, of is het werk niet meer nodig? Naast het merge-vak sluit
**PR sluiten** hem zonder te mergen. Het vraagt eerst en zegt wat blijft: de
branch, zijn commits en het gesprek. Een gesloten pull request toont **PR
heropenen** in de rij Status van de zijbalk, wat het sluiten ongedaan maakt.

**Terug naar concept** zet een open pull request terug naar concept — niet
klaar, niemand gevraagd om te reviewen — en **Klaar voor review** haalt een
concept er weer uit. Elk maakt het andere ongedaan.

Na een merge, een sluiting of een conceptwissel toont de pagina meteen de nieuwe
staat, en de knoppen volgen. Sommige hosts beantwoorden de volgende opvraging
nog even met de oude staat — Azure DevOps rondt een merge op de achtergrond af —,
dus houdt de pagina de nieuwe vast en leest de pull request een paar keer
opnieuw, over zo'n tien seconden, tot de host het ermee eens is.

| Host | Sluiten | Concept |
|---|---|---|
| GitHub, GitHub Enterprise | Gesloten | De conceptstatus van de host |
| GitLab | Gesloten | De titel begint met *Draft:* — GitLabs eigen manier |
| Azure DevOps | **Abandoned** (opgegeven), zijn woord voor gesloten | De conceptstatus van de host |
| Bitbucket Data Center | **Declined** (afgewezen), zijn woord voor gesloten | De conceptstatus van de host (8.18 of nieuwer) |
| Forgejo | Gesloten | De titel begint met *WIP:* — Forgejo’s eigen manier |

Beperkingen: de host bepaalt wie het mag — meestal de auteur en de maintainers
van de repository — en zijn weigering wordt getoond zoals hij die verwoordt.
Sluiten verwijdert de branch niet; dat doet [Branches
opruimen](branch-cleanup.md).

GitLab-verschillen, eerlijk gezegd: GitLab heeft geen enkele „review
indienen”-aanroep, dus **goedkeuren** gebruikt het goedkeuringsendpoint en
**wijzigingen vragen** trekt je goedkeuring in en plaatst je opmerking.
**Rebase-merge** wordt niet aangeboden — GitLab kiest tussen mergecommit en
fast-forward op basis van de projectinstellingen, dus het mergemenu toont alleen
merge en squash. Inline draden tonen bestand en regel, maar niet het
omringende stuk diff, dat de API van GitLab niet teruggeeft. Reviewen en mergen
werkt op gitlab.com en op een [zelf beheerde GitLab](#zelf-beheerde-gitlab). Bitbucket
opent voor reviews nog steeds in de browser.

Azure DevOps-verschillen: goedkeuren brengt je stem uit (*Approved*);
**wijzigingen vragen** stemt *Waiting for author*. De PR afronden kan met merge,
squash of rebase. Azure geeft de gewijzigde bestanden van een PR maar stuurt geen
diff, dus de app haalt beide versies van elk bestand op en berekent de diff zelf
— voor de eerste 200 bestanden; een binair bestand, of een te grote wijziging,
linkt naar de host. Personen verschijnen als initialen, omdat de profielfoto’s
van Azure een aangemelde browser nodig hebben.

De zijbalk toont ook de **aan de PR gekoppelde work items** — nummer, titel, type
en status —, elk opent in de browser. Ze lezen vraagt een token dat work items
mag lezen (*Work Items: Read*); zonder dat valt de rij gewoon weg.

**Checks** bevatten de **buildvalidatie** van de branch — de pipeline die zijn
policy vereist, die Azure vastlegt als policyresultaat in plaats van als status —
naast elke status die een pipeline of een externe CI plaatst. Een check die een
Azure Pipelines-build van deze organisatie is, toont zijn log onder de rij: de
taken die mislukten, elk onder zijn naam, of het volledige log van elke job als
er niets mislukte, beginnend aan het eind. Het token gaat alleen naar builds in
de eigen organisatie van de PR. Het paneel leest hoogstens drie logs, die samen
een budget van 512 KB aan staart delen. Logs lezen vraagt *Build: Read*; zonder
dat biedt de rij de browser aan. Een token dat een scope mist, wordt gewoon
geweigerd — de app houdt dat nooit voor een ingetrokken aanmelding en laat nooit
de inloggegevens vallen die git gebruikt.

## Zelf beheerde GitLab

Een bedrijfs-GitLab heeft een eigen adres. Geef een profiel dat adres in
**Instellingen → Gekoppelde accounts → GitLab → GitLab-adres**, bijvoorbeeld
`git.example.org` of `https://example.net/gitlab` voor een instantie onder een
pad. Vanaf dan zijn remotes op die host GitLab: merge requests worden getoond,
geopend, gereviewd en gemerged, de kloonbrowser en *Repository aanmaken* praten
ermee, en push en fetch melden zich aan met het token van dat profiel.

**Een GitLab-token hoort bij één instantie.** Het token van een profiel wordt
alleen naar het adres gestuurd dat dat profiel noemt. Een leeg adres betekent
gitlab.com. Een gitlab.com-token bereikt nooit de bedrijfsserver, en een
bedrijfstoken nooit gitlab.com. Staan je werk- en privéaccount op verschillende
instanties, geef elk dan een eigen profiel. Een repository die aan een profiel
gekoppeld is, gebruikt de instantie van dat profiel.

**Token aanmaken** opent de tokenpagina van je instantie met `api` en
`write_repository` vooraf geselecteerd. Een alleen-lezen-token verbindt zonder
problemen en faalt dan bij de eerste push.

Grenzen:

- **Alleen https.** Een `http://`-adres wordt geweigerd, omdat het token anders
  onversleuteld over het netwerk zou gaan.
- **Eén GitLab-instantie per profiel.** Voeg een tweede profiel toe voor een
  tweede instantie.
- Via ssh wordt de host vergeleken, niet het pad, dus twee instanties op één host
  onder verschillende paden zijn bij een ssh-remote niet uit elkaar te houden.
- Remote-avatars worden alleen getekend voor gitlab.com en github.com. Een zelf
  beheerde remote krijgt het eenvoudige pictogram, zodat zijn groepsnamen nooit
  naar een publieke host gaan.

## Forgejo

Stel het adres van de instantie in voordat je het token invoert. Het adres wijzigen wist de vorige aanmelding.

![Instellingen voor de Forgejo-integratie](../../screenshots/forgejo-integration.webp)

Forgejo — en Gitea, dat dezelfde API deelt — draait altijd op een adres dat de
eigenaar koos: je eigen server, of een publieke zoals codeberg.org. Geef een
profiel dat adres in **Instellingen → Gekoppelde accounts → Forgejo**, samen met een
toegangstoken. **Token aanmaken** opent de tokenpagina van die server. Geef het token lees- en schrijfrechten op *repository*, *issue* en
*notification*, en leesrechten op *user* en *organization*. De rechten van een
token zijn achteraf niet te wijzigen: een token zonder *issue* of *notification*
toont geen issues of meldingen, en een nieuw token is de oplossing.

Vanaf dan zijn remotes op die server Forgejo:

| Werkt | Hoe |
|-------|-----|
| Push en fetch | Aangemeld met het token van het profiel |
| Open pull requests | Getoond in de zijbalk en geopend in de [pull-requestpagina](#reviewen--github-en-gitlab): gesprek, diff van elk bestand, checks (commitstatussen, inclusief Forgejo Actions), reageren, goedkeuren, wijzigingen vragen, en merge / squash / rebase |
| Een pull request aanmaken | Vanuit de app; een concept krijgt het voorvoegsel `WIP:` dat Forgejo gebruikt |
| Kloonbrowser, repository aanmaken | Op die server, onder je account of een organisatie |

Een check die een **Forgejo Actions**-job is, toont zijn log onder de rij, met
kleuren, beginnend aan het eind, waar de fout staat. Forgejo heeft geen API voor
joblogs, dus de app vraagt dezelfde pagina op die de logweergave op het web
downloadt, en stuurt het token alleen mee als de link een job op precies deze
server is; een status van een externe CI krijgt het nooit. Een server die logs
alleen aan een aangemelde browser geeft, antwoordt met zijn aanmeldpagina — de rij
zegt dat en biedt de browser aan. Heel lange logs tonen hun laatste paar duizend
regels; [het tabblad Checks](#het-tabblad-checks) laat zien wat het ermee doet.

Net als bij GitLab gaat **een Forgejo-token alleen naar de server die het
uitgaf**. Een profiel zonder Forgejo-adres heeft helemaal geen
Forgejo-aanmelding. Er is geen standaardserver om op terug te vallen.

Grenzen:

- Draden met regelopmerkingen worden getoond, maar je kunt er vanuit de app niet
  op antwoorden: Forgejo heeft geen API voor een antwoord binnen een bestaande
  draad. Antwoord op de server.
- Alleen https, één Forgejo-server per profiel.
- Lijsten stoppen na twintig verzoeken: 1.000 pull requests of repositories bij de standaard paginagrootte van de server.

## Issues, mijlpalen, releases — GitHub en Forgejo

Blader door issues en open een volledig issue-tabblad: body, opmerkingen, labels,
toegewezen personen, milestone, Projects v2-velden, sluiten/heropenen, en **maak
een branch voor dit issue** (met AI-naamgeving). Milestones tonen voortgang en
hun issues. Releases zijn doorbladerbaar met een changelogpagina.

**Gekoppelde pull requests** beantwoordt „is iemand dit al aan het oplossen?”: de
PR's die het issue gaan sluiten, of het sloten — een trefwoord in de stijl van
`Closes #N` of een handmatige koppeling in het vak *Development* van GitHub —
eerst de open, dan de gemergde, dan de gesloten. Een PR die het issue alleen
*noemt*, blijft bewust weg, net als alles na de eerste 50. Eén uit deze
repository opent in een PR-tabblad; één uit een andere repository opent in de
browser. Een token dat de pull requests van de repository niet mag lezen (een
fine-grained token zonder *Pull requests: read*) krijgt een rustig „kon niet
laden” in plaats van een onjuist „geen”.

Op een [Forgejo](#forgejo)-server werken dezelfde lijsten en pagina’s, met het
Forgejo-token van het profiel. Twee dingen zijn alleen van GitHub: velden uit
Projects v2 blijven leeg, en het onderdeel met gekoppelde pull requests wordt niet
getoond. Releases tonen de nieuwste, niet de hele geschiedenis.

## Wacht op jouw review

In de pull-requestlijst van de zijbalk markeert een 👁 de PR's waarbij **jij**
reviewer bent en nog niet hebt gereageerd — op GitHub, GitLab en Forgejo. Wie
„jij” bent, wordt met de aanmelding van het profiel aan de host gevraagd en tien
minuten onthouden. Een token dat zijn eigen gebruiker niet mag lezen (zonder
`read:user` op Forgejo, bijvoorbeeld) markeert niets.

![Pull requests die op jouw review wachten, gemarkeerd met een oog](../../screenshots/pr-awaiting-review.webp)

Met **Instellingen → Algemeen → Systeemmeldingen** aan geeft een pull request op GitLab of
Forgejo die op jou *begint* te wachten er een; een klik opent de PR-pagina. De
eerste blik op een repository onthoudt alleen wat al wacht, dus de app openen
speelt geen achterstand af. Reviewverzoeken van GitHub blijven bij zijn
meldingeninbox, verderop, die ze al meldt.

## Meldingen — GitHub en Forgejo

Je hele inbox — reviewverzoeken, vermeldingen, CI-activiteit — over elke
repository heen, met filters voor ongelezen/alles en markeren als gelezen. De bel
in de werkbalk draagt een badge voor ongelezen items, en optionele
bureaubladmeldingen gaan af wanneer er om een review gevraagd wordt of CI klaar
is.

Heeft het actieve profiel een Forgejo-server, dan komen diens meldingen in
dezelfde lijst, de nieuwste eerst, en worden ze op die server als gelezen
gemarkeerd. Forgejo zegt niet *waarom* je een melding kreeg, dus die rijen hebben
geen reden en geven nooit een systeemmelding — die hangt van de reden af.

## Tokens

Tokens per profiel voor meerdere accounts of organisaties, bewaard in de
sleutelhanger van je besturingssysteem. GitHuttBr kan ook lenen wat je **git
credential helper** al bevat, dus een organisatie waarvoor je al geauthenticeerd
bent vergt vaak helemaal geen instelwerk. Zie
[Beveiliging & geheimen](security.md).

Elk profiel **koppelt zijn eigen account**. In Instellingen → Gekoppelde accounts zoekt
**Koppelen aan het profiel** een login die al op de machine staat — in de credential
helper van git, dan het actieve account van de **GitHub CLI**, dan het
aanmeldvenster van de helper — en koppelt dat account aan het profiel. Niets
wordt stilzwijgend gedeeld: een nieuw profiel begint ontkoppeld, en een account
dat een ander profiel al koppelde, wordt geweigerd. Voor een tweede
GitHub-account voeg je het toe aan gh (`gh auth login`), maak je het actief
(`gh auth switch`) en meld je aan vanuit het andere profiel — of plak je het
token van dat account. Git vraagt nooit in een terminal om gebruikersnaam en
wachtwoord.

De pagina toont of de verbinding het token van het profiel is, de koppeling met
de helper van git of met de GitHub CLI, en **Ontkoppelen** maakt dat alleen voor
dit profiel ongedaan: een token wordt gewist (bij de host blijft het geldig tot
je het daar intrekt), een koppeling verwijderd (de login blijft in gh of de helper).

De API van de host — pull requests, issues, CI — en fetch, pull en push van git
zelf over https gebruiken allebei het token of het gekoppelde account van het
profiel. De inloggegevens bereiken git alleen voor dat ene commando, beperkt tot
de host van de remote, en worden nooit in `.git/config` geschreven. Een profiel
zonder beide laat git aan zijn eigen credential helper over. Azure DevOps,
GitLab en Bitbucket koppelen via de credential helper van git — Git Credential
Manager bewaart meerdere accounts per host — of gebruiken een token per
profiel. Een koppeling noemt één account per host, dus organisaties die
verschillende accounts nodig hebben, krijgen elk een profiel.

**Zie ook:** [Gestapelde branches](stacks.md) · [AI-functies](ai.md)
