---
title: Hosting & pull requests
category: Synchroniseren & meerdere repo's
order: 56
summary: Maak overal PR's aan; review en merge ze op GitHub en GitLab.
keywords: pr sluiten heropenen opgeven afwijzen concept klaar voor review terug naar concept reviewers toegewezen labels review vragen close pull request reopen abandon decline draft ready for review mark ready move to draft pull request PR merge request reviewers assignees labels request review GitHub GitLab Bitbucket Azure DevOps review goedkeuren approve mergen issues GitHub Enterprise Server GHES self-hosted on-premises zelfbeheerd self-managed GitLab-servers meerdere GitLab-instanties Data Center Stash HTTP access token
source: eac4cc7ddcc7022edd096f72429e98fe52fc9b31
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
| **Omschrijving** | De Markdown-editor met **AI-concept** naast het label. Schrijven begint met zo’n tien regels en de onderrand sleep je omlaag om hem groter te maken; Voorbeeld begint even hoog en scrolt binnenin, zodat een lange omschrijving het venster nooit oprekt |
| **Reviewers, Toegewezen aan, Labels** | Elk één rij in één kaart: de keuzes als chips, dan **+ toevoegen** om er meer te typen en te kiezen |
| **Opties** | **Als concept aanmaken** en **Openen in de browser na het aanmaken**, naast elkaar |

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

### Wat het vooraf invullen telt

De titel, de omschrijving en **AI-concept** beschrijven wat de host als de
wijzigingen van de pull request zal tonen — dus ze worden gemeten zoals de host
ze meet: tegen de kopie **van de remote** van de doelbranch (`origin/main`), niet
tegen je lokale `main`. Dat telt na `git pull origin main` op een featurebranch:
de merge haalt upstream-werk binnen terwijl je lokale `main` blijft waar hij was,
en een vergelijking met de lokale branch zou elke upstream-commit tonen alsof
hij van jou was.

- Als het venster opent, haalt het precies die ene branch op van de remote —
  stil, zonder wachtwoordvraag en met een korte time-out — zodat de vergelijking
  actueel is.
- Alleen je eigen commits worden getoond. Mergecommits blijven weg, en ook alles
  wat het doel op de remote al bevat.
- De diff die de AI leest, zijn de wijzigingen van de branch sinds hij afsplitste
  van het remote doel (`git diff origin/main...feature`).
- De remote is die waarop het venster de PR aanmaakt; zonder match de
  upstream-remote van de bronbranch, anders `origin`.

*Grenzen:* offline, of als de remote de fetch weigert, gebruikt de vergelijking
de laatst opgehaalde `origin/main` en zegt een klein briefje onder de
branchkeuzes dat — als upstream sindsdien bewoog, kan de lijst commits bevatten
die de host niet zou tonen. Heeft de remote zo’n branch helemaal niet, dan valt
de lokale branch in, ook met een briefje. De fetch werkt `origin/<doel>` bij en
verder niets; je lokale branches worden nooit verplaatst. De pull request zelf
merkt er in geen geval iets van — de host berekent zijn eigen commits.

### Nadat je op Aanmaken drukt

De nieuwe pull request staat in de app: de sectie **PULL REQUESTS** in de zijbalk
ververst meteen, en een melding — *PR #12 aangemaakt. Volg hem onder PULL
REQUESTS in de zijbalk.* — draagt een link **Bekijken in de app** die hem op zijn
eigen pagina opent, dezelfde die een klik in de lijst opent (zie
[Reviewen](#reviewen--github-en-gitlab) voor wat elke host daar toont).

De browser blijft dicht, tenzij je erom vraagt. Vink **Openen in de browser na
het aanmaken** aan en de pagina van de nieuwe request op de host opent ook, zoals
voordat deze optie bestond. De keuze wordt op deze computer onthouden voor de
volgende pull request; hij staat eerst uit.

**In de browser openen**, linksonder, is iets anders: het maakt hier niets aan en
opent de eigen *compare*-pagina van de host met de twee branches ingevuld.

*Grenzen:* de sectie toont de pull requests van `origin`. Is het venster voor
een andere remote geopend, dan opent **Bekijken in de app** de nieuwe request
nog steeds, maar de sectie toont hem niet. De melding met de link vervaagt na
een paar seconden; de request is dan één klik verderop in de sectie (origin) of
op de host.

### Reviewers, toegewezenen en labels

Een pull request zonder reviewers wacht tot iemand hem opmerkt; een zonder labels
slaat de triage over waar het team op leunt. Daarom vraagt het venster er meteen
om, als keuzevelden: typ een deel van een login, een naam of een label, open de
lijst met ↓ (of Enter), kies met ↑/↓ en Enter (of de muis), en elke keuze wordt
een chip die × — of Backspace in een leeg veld — weer weghaalt. Enter voegt nooit
een rij toe die je niet ziet: met de lijst dicht opent hij hem alleen, en zolang
een invoermethode (Japans, Chinees, Koreaans) aan het samenstellen is, zijn de
toetsen van haar. Tab gaat verder en sluit de lijst. Labels tonen hun kleur,
mensen hun foto, waar de host er een geeft.

Tekst die nog in een veld staat als je op **Aanmaken** drukt, wordt niet
weggegooid. Noemt hij precies een rij uit de lijst (een login of een label,
hoofdletterongevoelig), dan wordt die rij toegevoegd; neemt het veld getypte
invoer aan (een nieuw label, of een login waar de lijst niet gelezen kon worden),
dan wordt de tekst toegevoegd zoals hij is. Een veld dat alleen lijstrijen
aanneemt, heeft niets toe te voegen, dus daar wordt tekst zonder match
weggelaten in plaats van het aanmaken te blokkeren. Een login mag met zijn `@`
getypt worden — `@ana` wordt verstuurd als `ana`.

Alle drie zijn optioneel. Laat ze leeg en de request is precies de request die
de app altijd stuurde. De keuzes worden gelezen als het venster opent — een
kleine regel *Laden…* staat er zolang — en een paar minuten bewaard, zodat het
venster opnieuw openen de host niet weer vraagt. Dat geheugen geldt per account:
wissel van profiel, of verander een token, en de lijsten worden opnieuw gelezen.
Gebeurt dat met het venster open, dan worden de keuzes tot dan toe ook gewist —
mensen en labels gekozen uit de lijsten van het ene account worden nooit onder
een ander verstuurd.

Het lezen van de keuzes raakt je opgeslagen inloggegevens nooit aan. Kan het
token een lijst niet lezen — een Azure DevOps-PAT met alleen de scope Code,
bijvoorbeeld, die geen teams kan lezen — dan zegt dat veld het en werkt de rest
van het venster als voorheen; de opgeslagen git-aanmelding die de pull request en
je pushes gebruiken, blijft ongemoeid.

Hetzelfde geldt na het aanmaken. Alleen het aanmaken zelf mag een opgeslagen
git-aanmelding vervangen die de host weigerde (en maar één keer); de aanroepen
die erna komen — Azure DevOps-labels, GitHubs reviewers, toegewezenen en labels —
gebruiken de aanmelding waarmee het aanmaken lukte en verwijderen nooit
opgeslagen inloggegevens. Een label dat Azure DevOps weigert omdat je account
geen tagdefinities mag aanmaken, kost de labels, meer niet.

Een remote op een Bitbucket Data Center waarvan de app het pad niet als
repository kan lezen (`<server>/scm/PROJECT/repo.git`), wordt geweigerd met een
melding die dat zegt. Hij valt nooit terug op bitbucket.org, dus het token van
het Data Center wordt daar nooit heen gestuurd.

Elke host neemt iets anders aan, en het venster toont alleen de velden die de
host van de repository ondersteunt:

| Host | Reviewers | Toegewezen | Labels | Keuzes komen van |
|---|---|---|---|---|
| **GitHub**, GitHub Enterprise Server | ✓ | ✓ | ✓ | De toewijsbare gebruikers van de repository; zijn labels, of een nieuw getypt label |
| **GitLab**, gitlab.com en zelfbeheerd | ✓ | ✓ | ✓ | De leden van het project, overgeërfde inbegrepen; zijn labels, of een nieuw getypt label |
| **Azure DevOps** | ✓ | — | ✓ | De teams van het project en hun leden; labels worden vrij getypt |
| **Bitbucket** (bitbucket.org) | ✓ | — | — | De leden van de workspace, anders de standaardreviewers van de repository |
| **Bitbucket Data Center** | ✓ | — | — | De gebruikers die de repository mogen lezen |
| **Forgejo** | — | — | — | Er worden geen velden getoond |

Hoe elk ze zet:

- **GitHub** opent eerst de pull request en vraagt daarna de reviews aan, voegt
  de toegewezenen toe en zet de labels — drie aanroepen na het aanmaken.
- **GitLab**, de reviewers van **Azure DevOps** en beide **Bitbucket**s sturen ze
  mee met het aanmaken zelf. Azure-labels volgen, één aanroep per label.
- Weigert **Azure DevOps** of een van de **Bitbucket**s het aanmaken vanwege de
  reviewers — iemand zonder toegang, de auteur, een inmiddels verwijderd account —
  dan maakt de app de pull request nog een keer aan zonder hen en vertelt je dat
  de reviewers niet gezet zijn. Hij probeert het alleen opnieuw na een
  validatieantwoord (400 of 409, of de 404 van Data Center voor een gebruikersnaam
  die het niet kent) dat betekent dat er niets is aangemaakt, zodat een pull
  request nooit twee keer wordt geopend; een mislukte aanmelding, een serverfout
  of een verbroken verbinding wordt gemeld zoals hij kwam, en een weigering die de
  host aan een ander veld (bitbucket.org) of een andere oorzaak (een dubbele pull
  request op Data Center) toeschrijft, wordt niet opnieuw geprobeerd.

*Grenzen:*

- **Je wordt niet aangeboden als je eigen reviewer** op GitHub of Bitbucket:
  beide weigeren de auteur. GitLab en Azure DevOps staan het toe, daar sta je dus
  in de lijst.
- **De lijsten stoppen bij duizend** mensen of labels, per 100 gelezen. Azure
  DevOps leest de leden van de eerste tien teams van het project (tot 500 per
  team); elk team wordt zelf nog steeds als reviewer aangeboden. Een lijst van
  Bitbucket Data Center stopt bij dezelfde duizend. Op bitbucket.org wordt de
  lijst net zo gemarkeerd als het token de leden van de workspace niet mag
  opvragen en in plaats daarvan alleen de standaardreviewers van de repository
  worden aangeboden. Een lijst die door een van deze redenen is ingekort — of door
  een team waarvan de leden niet gelezen konden worden — zegt *Deze lijst is
  mogelijk onvolledig* onder het veld, zodat een ontbrekende naam niet wordt
  aangezien voor iemand zonder toegang.
- **Nieuwe labels kun je typen** op GitHub, GitLab en Azure DevOps: een naam die
  niet in de lijst staat, wordt aangeboden als *„…” toevoegen*, en de host maakt
  het label aan. Azure DevOps heeft helemaal geen labellijst om te lezen, dus daar
  wordt het veld alleen getypt. Toegewezenen heeft het niet.
- **Bitbucket heeft geen toegewezenen en geen labels** op pull requests, in de
  cloud noch op Data Center.
- **Een lijst die het token niet mag lezen** — een GitLab-token zonder de juiste
  scope, een Bitbucket-token dat geen workspaceleden kan opvragen bij een
  repository zonder standaardreviewers — krijgt een briefje dat dat zegt, en de
  pull request kan toch worden aangemaakt. Waar iemand bij login wordt genoemd
  (GitHub, Bitbucket Data Center), blijft het veld bruikbaar: typ de login en druk
  op Enter. Waar de host een interne id wil (GitLab, bitbucket.org, reviewers in
  Azure DevOps) die niemand kan typen, is het veld uitgeschakeld. Labels kun je
  altijd typen.
- **Een keuze die de host achteraf weigert,** draait de pull request niet terug:
  hij wordt zoals gewoonlijk aangemaakt, getoond (en in de browser geopend, als je
  dat had aangevinkt), en een tweede melding noemt wat niet gezet kon worden
  (*reviewers*, bijvoorbeeld), zodat je het op de host toevoegt. Dat dekt: GitHub
  weigert een reviewverzoek, GitHub slaat stil een toegewezene over die het niet
  aanneemt (de toegewezenen in zijn antwoord worden met je keuzes vergeleken),
  GitLab laat stil een reviewer zonder toegang vallen, Azure DevOps of Bitbucket
  wijst een reviewer botweg af (zie de nieuwe poging hierboven), en een host laat
  een gekozen reviewer weg. Reviewers die de host zelf toevoegt — de
  standaardreviewers van Bitbucket, bijvoorbeeld — tellen niet mee als jouw
  keuzes: elke keuze wordt op naam of id gezocht.

Werkt op **GitHub, GitLab, Bitbucket en Azure DevOps**. Openstaande PR's/MR's
voor alle vier staan in de zijbalk.

Begin er een vanuit [branchvergelijking](merging.md#compare-any-two-refs), de
grafiek, de `+` in het PR-paneel, of vanuit een issue (wat `Closes #N` invult).

Branchvergelijking biedt **PR aanmaken…** alleen aan als het profiel dat de
repository gebruikt iets heeft om mee aan te melden bij die host — een token, of
een gekoppelde aanmelding. Vlak na het opstarten, zolang opgeslagen tokens nog in
de sleutelhanger vergrendeld zitten, biedt het de knop toch aan in plaats van de
sleutelhanger te vragen alleen om hem te tekenen: de klik ontgrendelt de opslag,
en het venster zegt duidelijk als er geen account blijkt te zijn.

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

> **Bèta.** ondersteuning voor zelfbeheerde GitLab is nieuw in 4.38 en is getest tegen
> gesimuleerde servers, nog niet tegen een echte zelfbeheerde GitLab. Als hier iets niet werkt
> op die van jou — aanmelden, klonen, pull requests, de reviewerlijsten —,
> [open dan een issue](https://github.com/StarleyDev/githuttbr/issues) met de serverversie en
> wat je zag. Laat tokens en privé-adressen erbuiten.

Een bedrijfs-GitLab woont op zijn eigen adres, en veel mensen werken met meer dan
één: gitlab.com voor open source en de bedrijfsserver voor werk, of twee
bedrijfsservers na een fusie. Een profiel houdt ze allemaal tegelijk vast —
gitlab.com plus een lijst zelfbeheerde servers, elk met een eigen token — zodat
niemand van profiel hoeft te wisselen om tussen ze te schakelen.

gitlab.com is het token bovenaan **Instellingen → Gekoppelde accounts → GitLab**.
Daaronder, onder **Zelfbeheerde GitLab**, typ je het adres van een server —
bijvoorbeeld `gitlab.example.corp`, of `https://example.net/gitlab` voor een die
onder een pad draait — druk je op **Server toevoegen** en plak je er een token
voor. De rij zegt als welk account het token zich aanmeldt.

![De lijst met zelfbeheerde GitLab-servers in Instellingen, met twee toegevoegde servers en een geweigerd kaal http-adres](../../screenshots/gitlab-servers.webp)

Vanaf dan is een remote op een van die servers GitLab: merge requests worden
getoond, geopend, gereviewd en gemerged, en push, fetch en klonen melden zich aan
met het token van die server. De kloonbrowser en *repository aanmaken* krijgen
een keuze **Server** met gitlab.com en elke server van het profiel.

**Elk token gaat alleen naar zijn eigen GitLab.** Welk token een remote krijgt,
hangt af van waar de remote staat: gitlab.com-remotes krijgen het
gitlab.com-token, een remote op een server uit de lijst krijgt het token van die
server, en elke andere host krijgt niets — de app gokt nooit dat een onbekende
host „waarschijnlijk GitLab” is. Een gitlab.com-token bereikt nooit een
bedrijfsserver, het token van de ene server nooit een andere, en geen van beide
ooit gitlab.com. Delen twee servers een host, dan wint voor https-remotes die met
het langste pad (`example.net/gitlab` vóór `example.net`). Tokens worden zoals
alle andere in de sleutelhanger van je besturingssysteem bewaard, opgeslagen
onder het adres van hun server, en blijven buiten een export van de instellingen
tenzij je de optie aanvinkt om geheimen mee te nemen.

**Token aanmaken op …** opent de tokenpagina van die server met `api` en
`write_repository` voorgeselecteerd. Een alleen-lezen-token verbindt prima en
faalt dan bij de eerste push.

**Upgraden vanaf één GitLab per profiel.** Voordat deze lijst bestond, had een
profiel één *GitLab-adres* en hoorde zijn token bij dat adres. Zo’n profiel — op
schijf, in een oude export van de instellingen of in de versleutelde tokenopslag
— wordt omgezet de eerste keer dat het gelezen wordt: het adres wordt de eerste
server in de lijst en houdt zijn token (en, als het profiel aangemeld was via een
aanmelding op deze computer, die koppeling). Het veld voor gitlab.com is daarna
leeg, klaar voor een eigen gitlab.com-token. Niets wordt ergens heen gestuurd
waar het eerder niet heen ging: een token wordt alleen verplaatst naar de
instantie die het uitgaf, en een token waarvan de uitgever niet te bepalen is,
wordt weggegooid in plaats van gegokt — voer het opnieuw in als een server na de
upgrade *Niet verbonden* toont.

Grenzen:

- **Alleen https.** Een kaal `http://`-adres wordt geweigerd, omdat het token dan
  onversleuteld over het netwerk zou gaan. Net zo een adres met een
  gebruikersnaam of wachtwoord erin (het token heeft een eigen veld), of met `?`
  of `#`.
- **Servers melden zich aan met een token.** *Koppelen aan het profiel* vindt een
  gitlab.com-aanmelding; plak voor een server een personal access token. De eigen
  credential helper van git antwoordt nog steeds voor push en fetch waar het
  profiel niets heeft, zoals altijd.
- Over ssh wordt de host vergeleken, niet het pad, dus twee servers op één host
  onder verschillende paden zijn voor een ssh-remote niet uit elkaar te houden.
- Remote-avatars worden alleen voor gitlab.com en github.com getekend. Een
  zelfbeheerde remote krijgt het gewone pictogram, zodat zijn groepsnamen nooit
  naar een publieke host gaan.

## GitHub Enterprise Server

> **Bèta.** ondersteuning voor GitHub Enterprise Server is nieuw in 4.38 en is getest tegen
> gesimuleerde servers, nog niet tegen een echte GitHub Enterprise Server. Als hier iets niet
> werkt op die van jou — aanmelden, klonen, pull requests, de reviewerlijsten —,
> [open dan een issue](https://github.com/StarleyDev/githuttbr/issues) met de serverversie en
> wat je zag. Laat tokens en privé-adressen erbuiten.

Een bedrijfs-GitHub op eigen servers — GitHub Enterprise Server, op een adres als
`github.acme.corp` — spreekt dezelfde API als github.com, alleen op een andere
plek: REST onder `https://<host>/api/v3`, GraphQL op
`https://<host>/api/graphql`. Zonder dat de app het weet, is een remote op zo’n
host „een of andere git-server”: push en fetch werken, maar geen pull requests,
issues of checks.

Voeg de server toe in **Instellingen → Gekoppelde accounts → GitHub → GitHub
Enterprise Server**: typ het adres, druk op **Server toevoegen** en plak er een
token voor. De rij zegt als welk account het token zich aanmeldt. Een profiel kan
meerdere servers bevatten, elk met een eigen token, naast zijn github.com-token.

![De lijst met GitHub Enterprise Servers in Instellingen, met een toegevoegde server en een geweigerd kaal http-adres](../../screenshots/github-enterprise.webp)

Vanaf dan is een remote waarvan de host die server is GitHub:

| Werkt op de server | Opmerkingen |
|---|---|
| Open pull requests, de pull-requestpagina, checks, review, reactie, merge | Zoals op github.com |
| Een pull request aanmaken, met reviewers, labels en toegewezenen | |
| Issues, mijlpalen, releases, een branch voor een issue aanmaken | |
| Gekoppelde pull requests en Projects-velden op een issue | GraphQL; zie de grenzen |
| CI-status in de grafiek en de pull-requestlijst | |
| Links naar commit, tag en vergelijking | Openen op de server, niet op github.com |
| Push, fetch en klonen over https | Aangemeld met het token van die server |
| De kloonbrowser en *repository aanmaken* | Tegen de server die je kiest |

**Elk token gaat alleen naar zijn eigen server.** Het github.com-token wordt nooit
naar een Enterprise Server gestuurd, het token van de ene server nooit naar een
andere, en een server die niet in de lijst staat, krijgt helemaal niets — de app
gokt nooit dat een onbekende host „waarschijnlijk GitHub” is. Een host telt ook
niet als github.com alleen omdat hij daarop eindigt: het github.com-token gaat
alleen naar `github.com`, `api.github.com`, `gist.github.com` en `ssh.github.com`
(ssh over poort 443) — hetzelfde geldt voor `gitlab.com` (plus
`altssh.gitlab.com`) en `bitbucket.org` (plus `api.bitbucket.org` en
`altssh.bitbucket.org`); elk ander subdomein is een onbekende host. De poort van
de server hoort over https bij zijn identiteit, dus `ghe.example.corp:8443` en
`ghe.example.corp` zijn twee servers. Tokens worden zoals alle andere in de
sleutelhanger van je besturingssysteem bewaard, en blijven buiten een export van
de instellingen tenzij je de optie aanvinkt om geheimen mee te nemen.

**Token aanmaken op …** opent de tokenpagina van de server met de scope `repo`
voorgeselecteerd, die pull requests, issues, checks en pushen dekt. Voeg
`workflow` toe als je wijzigingen in `.github/workflows` pusht, en `read:org` als
het beleid van de server het lidmaatschap van organisaties zonder die scope
verbergt. Fine-grained tokens werken ook, als je server ze aanbiedt; geef ze lees-
en schrijftoegang tot *Contents*, *Pull requests* en *Issues*.

Grenzen:

- **Alleen https.** Een `http://`-adres wordt geweigerd, omdat het token dan
  onversleuteld over het netwerk zou gaan. Interne en privé-adressen zijn prima —
  daar wonen de meeste Enterprise Servers.
- **Alleen het adres.** Een pad, een query, of een gebruikersnaam en wachtwoord in
  het adres worden geweigerd. github.com zelf stel je boven de lijst in, niet
  erin.
- **Oudere servers missen nieuwere functies.** Elke serverversie levert de API van
  zijn tijd. Wat een server niet heeft, blijft stil weg in plaats van de pagina te
  laten mislukken: native stapels, de gekoppelde pull requests van een issue (die
  tonen „kon niet laden”) en Projects-velden blijven leeg op een server die
  ouder is dan zij.
- **Niet op een server:** de meldingeninbox en het uploaden van een SSH-sleutel
  blijven van github.com, en *Koppelen aan het profiel* (de GitHub CLI of de
  helper van git) koppelt alleen github.com-accounts — een server neemt altijd een
  token.
- GitHub Enterprise Cloud met dataresidentie (`<name>.ghe.com`) valt erbuiten: de
  API ervan woont op een ander adres, dus de lijst weigert het. Enterprise Cloud
  op github.com zelf is gewoon github.com.

## Bitbucket Data Center

> **Bèta.** ondersteuning voor Bitbucket Data Center is nieuw in 4.38 en is getest tegen
> gesimuleerde servers, nog niet tegen een echt Bitbucket Data Center. Als hier iets niet werkt
> op dat van jou — aanmelden, klonen, pull requests, de reviewerlijsten —,
> [open dan een issue](https://github.com/StarleyDev/githuttbr/issues) met de serverversie en
> wat je zag. Laat tokens en privé-adressen erbuiten.

Bitbucket Data Center — en Bitbucket Server, zijn voorganger, die dezelfde API
deelt — is de Bitbucket die een bedrijf zelf draait, op een adres als
`bitbucket.acme.corp`, vaak onder een pad als `/bitbucket`. Het is niet
bitbucket.org onder een andere naam: het heeft een eigen REST-API
(`https://<host>[/<path>]/rest/api/…`), projecten in plaats van workspaces, en
eigen tokens. Zonder dat de app het weet, is een remote op zo’n server „een of
andere git-server”: push en fetch werken als git zelf kan aanmelden, maar er zijn
geen pull requests en geen buildstatus.

Voeg de server toe in **Instellingen → Gekoppelde accounts → Bitbucket →
Bitbucket Data Center**: typ het adres waarop je Bitbucket opent — met het pad,
als het er een heeft —, druk op **Server toevoegen** en plak er een HTTP access
token voor. De rij zegt als welke gebruiker het token zich aanmeldt. Een profiel
kan meerdere servers bevatten, elk met een eigen token, naast zijn
bitbucket.org-aanmelding.

![De lijst met Bitbucket Data Centers in Instellingen, met een toegevoegde server onder een contextpad en een geweigerd kaal http-adres](../../screenshots/bitbucket-data-center.webp)

Vanaf dan is een remote op die server Bitbucket Data Center — de https-kloon-URL
(`https://<host>[/<path>]/scm/<project>/<repo>.git`), de ssh-URL
(`ssh://git@<host>:7999/<project>/<repo>.git`) en persoonlijke repositories
(`~user`) evengoed:

| Werkt op de server | Opmerkingen |
|---|---|
| Open pull requests in de zijbalk, met buildstatus en een 👁 bij de pull requests die op jou wachten | Elke pagina van de lijst, niet alleen de eerste |
| De pull-requestpagina: gesprek, regelopmerkingen, gewijzigde bestanden en hun diffs, checks | |
| Reageren, antwoorden in een regeldraad, goedkeuren, wijzigingen vragen | Het oordeel wordt eerst gezet en de tekst van een review daarna geplaatst, zodat een mislukt oordeel geen losse reactie achterlaat |
| Merge | De pagina toont het veto van een merge check (*Requires 2 approvals*, …) in de eigen woorden van de server, los van echte conflicten, en houdt **Samenvoegen** uit tot het weg is; de checks worden vóór het mergen opnieuw opgevraagd en bij een veto wordt niets gemerged |
| Een pull request aanmaken | Titel, omschrijving, concept; bron en doel in dezelfde repository |
| Buildstatus in de grafiek | Eén verzoek vindt de commits die builds hebben, daarna worden alleen die gelezen. In de pull-requestlijst worden de 50 nieuwste heads met builds volledig gelezen; oudere rijen tonen er geen |
| Push, fetch en klonen over https | Aangemeld met het token van die server — **Klonen → URL** ook, voor een adres onder een server uit de lijst, aangemeld als het profiel dat in het kloonvenster is gekozen, waaraan de nieuwe repository daarna gebonden wordt |
| De pagina *pull request aanmaken* in de browser | Opent op de server, onder zijn pad |

**Elk token gaat alleen naar zijn eigen server.** De bitbucket.org-aanmelding
wordt nooit naar een Data Center gestuurd, het token van de ene server nooit naar
een andere, en een host die niet in de lijst staat, krijgt niets. Over https
horen de poort *en* het pad bij de identiteit van een server:
`bitbucket.acme.corp/bitbucket` en `bitbucket.acme.corp` zijn twee servers. Over
ssh, dat geen pad en een eigen poort heeft, wordt de hostnaam vergeleken. Tokens
worden zoals alle andere in de sleutelhanger van je besturingssysteem bewaard, en
blijven buiten een export van de instellingen tenzij je de optie aanvinkt om
geheimen mee te nemen.

**Een Data Center dat een hostnaam deelt met een andere server.** Woont een
zelfbeheerde GitLab, een Forgejo of een GitHub Enterprise Server op dezelfde
hostnaam — `git.acme.corp` voor GitLab, `git.acme.corp:7990` of
`git.acme.corp/bitbucket` voor het Data Center —, dan hoort een https-remote bij
de server onder wiens volledige adres (poort en pad inbegrepen) hij staat; het
langste pad wint. Een ssh-remote zegt minder. Geschreven als
`ssh://git@git.acme.corp:7999/…` is het het Data Center. Een remote die poort 22
bereikt — de korte vorm `git@git.acme.corp:team/app.git`, die helemaal geen poort
kan noemen, en `ssh://git@git.acme.corp/…` of `ssh://git@git.acme.corp:22/…` —
bereikt de ssh-daemon op poort 22, niet de 7999 van het Data Center, en telt als
de *andere* provider op die hostnaam, zolang er precies één andere is. Een
`ssh://`-remote op een andere poort, op een hostnaam die twee providers delen,
blijft onherkend — geen pull requests en geen token aangeboden — in plaats van
gegokt, en de sectie Pull requests zegt dat in plaats van een lege lijst te
tonen. Gebruik in die opzet de https-remote.

De grens: een remote op poort 22 wordt gelezen naar wat git er zelf mee zou doen.
Stuurt je `~/.ssh/config` die hostnaam naar poort 7999, dan leest de app dat
bestand niet en behandelt de remote als die van de andere provider. Schrijf de
remote als `ssh://git@host:7999/…`, of gebruik https.

**Twee providers op één adres.** Noemen twee providers in Instellingen precies
hetzelfde serveradres — dezelfde GitLab nog eens toegevoegd als Forgejo,
bijvoorbeeld —, dan is een https-remote daar evenmin uit elkaar te houden, en
krijgt hij geen token. De sectie Pull requests zegt dat de server onder twee
providers is ingesteld; verwijder de verkeerde.

**Paden die twee dingen kunnen betekenen.** Een remote waarvan het pad een
gecodeerde schuine streep, backslash of punt bevat (`%2F`, `%5C`, `%2E`), een
andere gecodeerde gewone letter of cijfer, een letterlijke backslash, of een
segment `.` of `..`, past bij geen enkele server, en er wordt geen token voor
aangeboden. Een reverse proxy vóór de server kan zo’n pad decoderen en het ergens
anders heen sturen dan het lijkt —
`https://git.acme.corp/bitbucket%2F..%2Fteam/app.git` leest als het Data Center,
maar kan op de GitLab in de root belanden. Gewone escapes zoals `%20` zijn prima.

**Het token.** Maak een HTTP access token aan in Bitbucket (je avatar → *Manage
account* → *HTTP access tokens*; **Token aanmaken op …** opent die pagina). Geef
het **Project read** en **Repository write**: dat dekt pull requests tonen,
reviewen en mergen, en pushen. **Repository read** is genoeg om pull requests te
zien en te pullen, maar niet om goed te keuren, te mergen of te pushen. Een
project- of repositorytoken werkt ook, met dezelfde rechten.

**Soort token en gebruikersnaam.** Git stuurt een gebruikersnaam mee met het
token, en welke hangt af van wiens token het is — de pagina
[HTTP access tokens](https://confluence.atlassian.com/bitbucketserver/http-access-tokens-939515499.html)
van Atlassian legt de regel vast. De app gokt de soort nooit: het is wat jij
kiest, en het blijft tot je het verandert.

| Soort token | Gebruikersnaam die git stuurt |
|------------|---------------------|
| **Niet ingesteld** (de standaard) | Het veld **Gebruikersnaam**; leeg gelaten die uit de remote-URL (Bitbuckets eigen kloon-URL’s luiden `https://<jij>@<host>/scm/…`); zonder beide `x-token-auth` |
| **Persoonlijk token** | Het veld **Gebruikersnaam**, anders die uit de remote-URL — nooit `x-token-auth`. Zonder beide worden geen inloggegevens gestuurd: git meldt de mislukte aanmelding, en de aanmeldcontrole van de remote zegt dat het token een gebruikersnaam nodig heeft |
| **Project- of repositorytoken** | Altijd `x-token-auth`, wat Bitbucket voor deze tokens vereist — ook als de remote-URL noemt wie hem heeft gekopieerd. Het veld **Gebruikersnaam** is uitgeschakeld |

*Niet ingesteld* dekt beide soorten zolang de remote-URL een kale URL is voor een
projecttoken, of jou noemt voor een persoonlijk token. Kies een soort als dat niet
zo is: een projecttoken gekloond vanaf een URL die een persoon noemt, heeft
**Project- of repositorytoken** nodig. Voor een persoonlijk token vult, zodra de
rij *Verbonden als …* zegt, een knop **… gebruiken** de naam in die de server
meldde (bij een projecttoken wordt hij niet aangeboden; het account daarvan is de
botgebruiker van de server). Goedkeuren en wijzigingen vragen vinden de *slug*
van je account op de server (een e-mailachtige naam `jdoe@corp.com` heeft de slug
`jdoe_corp.com`), dus die werken ook met zulke namen. Laat de server het token
geen gebruikers zoeken, dan wordt een kale naam als slug geprobeerd en alleen
behouden als de server ervoor antwoordt — Atlassian documenteert niet hoe een slug
uit een naam ontstaat, dus dat wordt niet aangenomen. Wordt helemaal geen slug
gevonden, dan werkt **Goedkeuren** nog via de oudere approve-resource, die er geen
nodig heeft; **Wijzigingen vragen** zegt dan dat je gebruiker niet gevonden is,
en moet op de server gebeuren.

**Mergen.** De PR-pagina vraagt de server of de pull request kan mergen voordat
**Samenvoegen** wordt ingeschakeld. Een merge check die weigert (bijvoorbeeld
*Requires 2 approvals*) wordt getoond in de eigen woorden van de server; een
weigering waarvoor de server geen reden geeft, wordt als zodanig getoond, en
**Samenvoegen** blijft in beide gevallen uitgeschakeld.

![Een Data Center-pull request waarvan de merge check nog een goedkeuring vraagt, met Samenvoegen uitgeschakeld](../../screenshots/bitbucket-merge-blocked.webp)

Builds die de server als *cancelled* of *unknown* meldt, worden in de
pull-requestlijst onder die namen geteld, niet als overgeslagen.

Grenzen:

- **Alleen https, en alleen het adres.** Een `http://`-adres wordt geweigerd,
  omdat het token dan onversleuteld over het netwerk zou gaan; net zo een
  gebruikersnaam en wachtwoord in het adres, of een pad dat niet dat van de
  server zelf is (een geplakt project-, repository- of REST-adres). Interne en
  privé-adressen zijn prima.
- **Geschreven naar de documentatie, niet tegen een echte server.** De aanroepen
  volgen de REST-referentie van Bitbucket Data Center van Atlassian (de
  10.x-documentatie en de `latest`-API). Oudere Bitbucket Server-versies en
  servers met plug-ins die deze resources veranderen, kunnen zich anders
  gedragen. Wat de server niet aanbiedt, blijft stil weg — geen buildstatus, geen
  merge check — in plaats van de pagina te laten mislukken.
- **ssh op een andere hostnaam.** De app herkent een ssh-remote aan de eigen
  hostnaam van de server. Een bedrijf dat ssh onder een andere naam aanbiedt
  (bijvoorbeeld `git.acme.corp` naast `bitbucket.acme.corp`) krijgt push en fetch,
  maar geen pull requests voor die remotes; kloon over https, of zet de remote op
  de https-URL, om beide te hebben.
- **Een certificaat van een bedrijfs-CA** (of een zelfondertekend certificaat) is
  een bekend gat. Git controleert het met zijn eigen instellingen
  (`http.sslCAInfo`), dus push en fetch werken zodra git het vertrouwt; de eigen
  API-aanroepen van de app vertrouwen alleen de certificaten die ermee
  meegeleverd worden, dus pull requests en buildstatus laden mogelijk niet tegen
  zo’n server. De app biedt nooit aan de controle over te slaan.
- **Niet gedekt:** standaardreviewers worden niet toegevoegd als hier een pull
  request wordt aangemaakt (voeg ze toe op de server, of open hem in de browser);
  je kunt een goedkeuring niet vanuit de app intrekken; de kloonbrowser en
  *repository aanmaken* blijven van bitbucket.org; Jira-links, taken en de status
  „opgelost” van reactiedraden worden niet getoond; de items *Bekijken op GitHub*
  in het commitmenu zijn alleen voor GitHub.
- **Bitbucket Cloud blijft hetzelfde.** bitbucket.org houdt zijn eigen token boven
  de lijst, en werkt als voorheen.

## Forgejo

Stel het adres van de instantie in voordat je het token invoert. Het adres wijzigen wist de vorige aanmelding.
Het tokenveld blijft dicht tot het adres erboven een geldig https-adres is, en zegt dat onder het
veld; wat er mis is met het adres staat in rood onder het adres zelf.

![Een Forgejo-adres dat geen https is, en het tokenveld eronder dat zegt waarom het dicht is](../../screenshots/forgejo-address-needed.webp)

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

Met **Instellingen → Algemeen → Bureaubladmeldingen** aan geeft een pull request op GitLab of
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

### Een token controleren

Elk token dat je invoert — op het tabblad van een provider of in de rij van een
server (GitHub Enterprise Server, zelfbeheerde GitLab, Bitbucket Data Center) —
wordt gecontroleerd door de host te vragen van wie het is. Het antwoord is een
van drie, en die betekenen elk iets anders:

| Wat je ziet | Wat er gebeurde | Wat te doen |
|--------------|---------------|------------|
| Het account, met zijn foto | De host heeft het token geaccepteerd | Niets |
| **Rood** — *… heeft dit token geweigerd* | De host antwoordde en wees het af (401 of 403): het token is onjuist, verlopen of mist een scope die het nodig heeft | Maak een nieuw token aan en plak het over het oude heen |
| **Oranje** — *Kon … niet bereiken om dit token te controleren* | Geen oordeel: offline, DNS, TLS of een proxy faalde, het verzoek liep in een time-out, de server antwoordde 5xx, of de host remde de controle af met een rate limit | **Opnieuw proberen** als het netwerk of de server terug is |

![Het oranje briefje als de server niet bereikt kon worden om een token te controleren](../../screenshots/token-check-unreachable.webp)

**Een geweigerd token blijft opgeslagen.** De controle wist nooit wat je hebt
ingevoerd: een token kan om een voorbijgaande reden geweigerd worden (een
SSO-sessie die opnieuw geautoriseerd moet worden, een scope die een minuut later
op de host is toegevoegd), en het wissen zou het token voorgoed kwijtraken. Tot
je het vervangt, faalt alles wat het gebruikt — fetch, push, de pull-requestlijst
— op dezelfde manier. Een oranje briefje zegt helemaal niets over het token; het
kan prima in orde zijn.

De grenzen: de controle leest alleen het account (en, waar de host het aanbiedt,
zijn organisaties). Een token dat zich aanmeldt maar een scope mist die een latere
actie nodig heeft — een pull request aanmaken, CI lezen — komt pas bij die actie
aan het licht. GitHub beantwoordt een rate limit ook met een 403; de app
onderscheidt het van een weigering aan de rate-limit-headers van GitHub, dus een
limiet zonder die headers zou als weigering gelezen worden.

De API van de host — pull requests, issues, CI — en fetch, pull en push van git
zelf over https gebruiken allebei het token of het gekoppelde account van het
profiel: het profiel waaraan de repository
[gebonden](profiles.md#per-repository-binding) is, anders het actieve. De
hostingacties van een repository draaien altijd als het gebonden profiel, welk
profiel er ook actief is. De inloggegevens bereiken git alleen voor dat ene commando, beperkt tot
de host van de remote, en worden nooit in `.git/config` geschreven. Een profiel
zonder beide laat git aan zijn eigen credential helper over. Azure DevOps,
GitLab en Bitbucket koppelen via de credential helper van git — Git Credential
Manager bewaart meerdere accounts per host — of gebruiken een token per
profiel. Een koppeling noemt één account per host, dus organisaties die
verschillende accounts nodig hebben, krijgen elk een profiel.

**Zie ook:** [Gestapelde branches](stacks.md) · [AI-functies](ai.md)
