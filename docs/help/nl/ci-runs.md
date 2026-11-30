---
title: CI-runs
category: Synchroniseren & meerdere repo's
order: 59
summary: Volg GitHub Actions, GitLab-pipelines, Azure Pipelines en Forgejo Actions vanuit de app — de runs links, rechts de jobs van de gekozen run en zijn log stap voor stap, met opnieuw uitvoeren, annuleren en workflow starten.
keywords: ci-runs ci runs actions workflow pipeline build github actions gitlab pipelines azure pipelines forgejo actions jobs stappen steps logs ci-log joblog buildlog trace console zoeken fouten waarschuwingen live volgen live tail ruw log raw logs downloaden exitcode exit code opnieuw uitvoeren rerun re-run annuleren cancel dispatch workflow starten workflow_dispatch badge status graaf graph
source: 1c90467284add1a1d2fd0673fa3e0f9db4088745
---

# CI-runs

Je hebt gepusht en nu wacht je: naar de browser, de repository zoeken, Actions
openen, je run vinden, de job openen die rood werd, naar het eind scrollen van
een log van tienduizenden regels. **CI-runs** zet die rondgang naast de code, op
één pagina: links de runs van de remote, de nieuwste bovenaan; rechts de run die
je koos, zijn jobs en de log van de job die mislukte — geopend op de stap die
mislukte, met de test die hij noemt één klik van je editor. De knoppen om hem
opnieuw te draaien of te stoppen staan in de kop van de run.

Hij praat met de eigen API van de host, met het token dat je GitHuttBr al gaf. Er
draait niets op je eigen machine — daarvoor is er [Lokale CI](local-ci.md).

![De CI-runspagina: de filterbalk, de workflowkaarten en links de runs met de mislukte geselecteerd, zijn jobs als strook, en de log van de mislukte job met de kaart van de mislukte stap geopend op de fout](../../screenshots/ci-runs.webp)

## Openen

**Gereedschap → CI-runs…**, of *CI-runs* in het opdrachtenpalet (⌘K). De pagina
hoort bij het tabblad van de repository, net als de wiki en de inzichten, en leest
de remote die `origin` heet — of de eerste remote, als er geen `origin` is.

Hij opent op de nieuwste mislukte run, op zijn mislukte job, met de mislukte stap
open op zijn eerste fout — welke test brak is waarvoor je kwam. Zonder mislukking
opent hij op de nieuwste run.

## De balk en de lijst

| Onderdeel | Wat het is |
|---|---|
| **Filter** | Beperkt de runs op committitel, SHA, workflow, branch, auteur of gebeurtenis; `#147` vindt run 147. **×** of Esc maakt het leeg |
| **Alle · Bezig · Geslaagd · Mislukt · Geannuleerd** | Alleen de runs in die status |
| **Branch** | De runs van één branch. Dit filter vraagt het de host, dus het vindt oudere runs van die branch dan de laatste 50 van de remote |
| **Workflow · Gebeurtenis** | Alleen de runs van één workflow, of alleen de runs die een push, een pull request, een schema of een handmatige start begon |
| **Workflow starten** | Start een workflow op een branch of tag — zie hieronder |
| **Workflows** | Boven in de lijst één kaart per workflow: zijn slagingspercentage over zijn laatste 10 afgeronde runs (groen vanaf 90 %, oranje vanaf 70 %, rood daaronder), die runs als gekleurde vierkantjes — de nieuwste rechts —, zijn gemiddelde duur, en zijn traagste job of hoe zijn laatste run afliep. Klik op een kaart om het Workflow-filter te zetten, nog eens om het te wissen. De sectie klapt in via haar kop |
| **Filters wissen** | Boven de lijst zolang er een filter aan staat |
| **Een runkaart** | Zijn status, de workflow en het runnummer, hoe lang hij duurde (een lopende telt op); de titel van de commit; de branch, de korte SHA — klik om de hele te kopiëren — en één stip per job, gekleurd naar hoe die afliep (een lopende job pulseert in de accentkleur, een wachtende is grijs); wie hem startte, wat hem startte (met het pull-requestnummer als dat er is) en hoe lang geleden |

↑ en ↓ lopen door de lijst. Een kaart tekent zijn jobstippen zodra de pagina
zijn jobs heeft gelezen: de kaarten op het scherm worden gelezen terwijl ze in
beeld scrollen, een afgeronde run één keer.

## De geselecteerde run

| Onderdeel | Wat het is |
|---|---|
| **Kop** | De workflow, het runnummer en de status; de titel van de commit; de branch, de commit — 12 tekens, klik om te kopiëren —, wie hem startte, wat hem startte, de pull request (klik om zijn pagina te openen), hoe lang hij duurde en wanneer. Terwijl hij loopt: *Bezig · stap 3 van 5* en een voortgangsbalk — de stap is die van de lopende job; op een host zonder stappen (GitLab, Forgejo) telt hij jobs |
| **Run annuleren** | Zolang hij wacht of loopt. Vraagt eerst: de lopende jobs worden onderbroken en hun werk gaat verloren |
| **Mislukte jobs opnieuw uitvoeren** | Als hij mislukte of geannuleerd werd: alleen de jobs die niet slaagden draaien opnieuw |
| **Alles opnieuw uitvoeren** | Als hij klaar is, op hosts die het toestaan: elke job draait opnieuw |
| **Commit bekijken** | De commit in de graaf van de repository, geselecteerd. Een commit die deze kloon nog niet heeft opgehaald zegt dat in plaats daarvan |
| **Pipelinejobs** | De jobs van de run op volgorde, als strook — status, naam, stage waar de host stages heeft (GitLab, Azure), tijd. Klik op een job om zijn log te lezen. De machine die de geselecteerde job draaide staat rechts, als de host het zegt |

Een geselecteerde run opent op zijn veelzeggendste job: de eerste die mislukte,
anders de lopende, anders de laatste.

## De log

De log van de geselecteerde job staat onder de strook, in de **stappen** van de
job — één kop per stap met zijn status, zijn tijd en, bij de mislukte stap, de
exitcode die hij meldde (*Exitcode 1*). Klik op een kop om de stap te openen of
te sluiten. De mislukte stap, een lopende en de laatste stap gaan vanzelf open.
Op een host zonder stappen (GitLab) zijn de koppen de secties die de log zelf
markeert, als die er zijn.

Elke stap is een eigen kaart, de mislukte met een rode rand. Zijn regels zijn
genummerd vanaf 1 — zoals de pagina van de host ze nummert — naast de tijd die de
runner op elke regel stempelde, tot op de milliseconde. Foutregels zijn rood
getint met een rode rand, waarschuwingen oranje, de commando's die een stap
uitvoerde vet. **Ruw log** toont de hele log plat, zonder de stappen, genummerd
vanaf zijn eerste regel.

| In de werkbalk | Doet |
|---|---|
| **Zoeken in de log** | Elke treffer, hoofdletters genegeerd, met *N van M*; ↑ ↓, Enter en Shift+Enter lopen ze door. Een treffer in een gesloten stap opent die, en elke stapkop telt de treffers erin |
| **Eerste fout · regel N** | De eerste foutregel van de mislukte stap — of van de hele log als geen stap mislukte. Zonder fout in de log is het alleen een grijs pictogram |
| **Alleen fout- en waarschuwingsregels** | Verbergt elke andere regel — binnen elke open stap, of in de hele log als die ruw is — met behoud van hun nummers en de stapkoppen |
| **Regels afbreken** | Lange regels lopen door naar de volgende regel in plaats van opzij te scrollen |
| **Stap kopiëren** | De stap die je leest, als tekst zonder kleuren — of de hele log (**Log kopiëren**), als die ruw is of geen stappen heeft |
| **Log downloaden** | De log zoals de host hem stuurde, met tijdstempels en kleurcodes, als `<job>.log` |
| **Live volgen** | Terwijl de job loopt: houdt de nieuwste regel in beeld |
| **Ruw log** | De hele log, zonder stappen |

In een smal venster houdt de werkbalk elk hulpmiddel: *Eerste fout* krimpt tot
zijn pictogram, daarna *Live volgen* en *Ruw log* tot de hunne — de tooltips
noemen ze nog steeds. De pagina van de job op de site van de host is één klik
weg, in de kop van de run.

Als de log van een mislukte job mislukte tests noemt (Vitest, Jest, pytest),
staan ze boven de stappen: de test, de eerste regel van de fout en
**pad:regel** — klik erop, of op *Openen in editor*, om op die regel te landen.
Dezelfde lezing als het [tabblad Checks](hosting.md#het-tabblad-checks) van een
pull request.

Fouten en waarschuwingen worden uit de tekst gelezen: de eigen `##[error]` en
`##[warning]` van de runner, mislukte tests, regels met `Error:` en
`SomethingError:`, compilerfouten (`error TS…`), `npm ERR!`, `fatal:`; en
`warning:`, `WARN`, `⚠` en meldingen over verouderd gebruik als waarschuwingen.

### Toetsen

Ze werken zolang de log de focus heeft — nergens anders.

| Toets | Doet |
|---|---|
| **Ctrl+F** (⌘F) | Zoeken in de log |
| **F3** / **Shift+F3** | Volgende / vorige treffer |
| **E** | Volgende foutregel vanaf waar je bent; begint weer bovenaan |

### Een job die nog loopt

![Een lopende run geselecteerd: zijn jobs die bewegen in de strook, en de log van de lopende job met Live volgen aan](../../screenshots/ci-runs-live.webp)

De log vraagt elke vijf seconden om nieuwe regels zolang het venster zichtbaar
is, en zijn stappen bewegen mee. **Live volgen** houdt de nieuwste regel in beeld
en de lopende stap open. Scrol omhoog om te lezen en het stopt: een knop **N
nieuwe regels · naar het einde** telt wat er intussen binnenkwam en brengt je
terug. Zelf het einde bereiken zet het weer aan.

Op Azure DevOps worden alleen de nieuwe regels opgevraagd. GitHub, GitLab en
Forgejo kunnen alleen de hele log leveren, dus die wordt opnieuw gedownload —
maar alleen de nieuwe regels worden gelezen en alleen de zichtbare getekend.

### Waarom hij snel blijft

Alleen de rijen op het scherm worden getekend, en de kleuren van elke regel
worden berekend als hij getekend wordt — nooit voor de hele log. Een stapkop is
een rij zoals elke regel, dus een stap van 40.000 regels sluiten kost één rij en
openen kost één scherm. Een log van 50.000 regels opent, scrolt, doorzoekt en
sluit als een korte. Niets in de log loopt op een klok: het enige dat elke
seconde tikt, zijn de duren van wat nog loopt.

## Hoe vaak hij vraagt

Zolang er op de pagina iets wacht of loopt, vraagt de lijst de host elke 15
seconden opnieuw, en daarmee de jobs van de geselecteerde run en van de lopende
runs in beeld. Als twee minuten aan antwoorden niets nieuws brengen — een run
die bijvoorbeeld op goedkeuring voor een deployment wacht —, vertraagt hij naar
eens per minuut, en versnelt weer zodra er iets beweegt. Een lijst waarin alles
klaar is vraagt niets tot je op vernieuwen drukt, en er wordt niets gevraagd
zolang het venster verborgen is.

Een run die de host zonder titel stuurt — elke GitLab-pipeline, een geplande
Azure-build — krijgt de onderwerpregel van zijn commit als naam wanneer de commit
in de graaf staat, kosteloos gelezen uit je lokale repository; anders die van
zijn workflow.

## Workflow starten

Kies de workflow en een branch of tag — de lijst bevat de lokale en remote
branches van de repository en zijn tags — en druk op **Workflow uitvoeren**; hij
start alsof die ref gepusht was, en verschijnt een paar seconden later in de
lijst. Er wordt alleen gevraagd wat de API van elke host aanneemt — de workflow
en de ref.

Wat elke host toestaat:

| Host | Lijst & jobs | Stappen | Log | Alles opnieuw | Mislukte opnieuw | Annuleren | Starten |
|---|---|---|---|---|---|---|---|
| **GitHub** (en Enterprise Server) | ✓ | ✓ | ✓ zodra de job klaar is | ✓ | ✓ | ✓ | ✓ — de workflow heeft een `workflow_dispatch`-trigger nodig |
| **GitLab** (en self-managed) | ✓ — pipelines, jobs per stage | — | ✓ | — | ✓ (*Retry*) | ✓ | ✓ — draait `.gitlab-ci.yml` op de ref |
| **Azure DevOps** | ✓ — builds, jobs per stage | ✓ (taken) | ✓ terwijl hij loopt | — | ✓ | ✓ | ✓ — elke builddefinitie van de repository |
| **Forgejo / Gitea** | ✓ op servers met de Actions-runs-API | ✓ | ✓ zodra de job klaar is, als de server hem aan een token levert | — | — | — | — |
| **Bitbucket** | — | | | | | | |

## Badges in de graaf

Dezelfde CI verschijnt als een kleine badge naast elke commit in de graaf: groen,
rood, of een klok zolang hij loopt. Hover erover voor de jobs; klik voor de pagina
van de host. De badges komen van:

| Host | Bron |
|---|---|
| GitHub | De check runs van de commit — elke CI die aan GitHub rapporteert, niet alleen Actions |
| GitLab | De statussen van de commit, waarin elke pipelinejob zit. Een handmatige job (een deploy, bijvoorbeeld) laat de badge niet op de klok hangen |
| Azure DevOps | De 100 recentste builds van de repository, gekoppeld via de commit |
| Forgejo / Gitea | De gecombineerde status van de commit — Forgejo Actions en elke externe CI |
| Bitbucket Data Center | De buildstatussen van de commit |

Elk antwoord wordt onthouden — ook "hier is geen CI" — en een commit wordt pas
opnieuw bevraagd als zijn antwoord veranderd kan zijn: elke 45 seconden zolang hij
loopt, elke 10 minuten als hij klaar is, en steeds minder vaak voor een commit die
nooit CI had. Zo blijft een drukke graaf binnen het uurlimiet van de host.

## Beperkingen

- **Drie keuzes met opzet.** De mislukte tests staan boven de stappen, want
  bestand en regel één klik van de editor is waarvoor je een mislukte run opent.
  *Eerste fout*, alleen fouten, afbreken, kopiëren en *Log downloaden* staan in de
  werkbalk van de log naast het zoeken. *Workflow starten* vraagt alleen om de
  workflow en de ref: een besturingssysteem voor de runner of een cacheschakelaar
  is geen parameter die de dispatch van elke host aanneemt — een workflow die er
  een wil, declareert hem als invoer, op de host.
- **De workflowkaarten kennen alleen de runs die de pagina toonde** — de laatste
  50, van het actieve branchfilter — en noemen een traagste job zodra de pagina
  de jobs van een afgeronde run heeft gelezen.
- **De lijst bevat de laatste 50 runs.** De filters op status, workflow en
  gebeurtenis beperken die; alleen het branchfilter vraagt de host om meer.
- **GitHub en Forgejo leveren de log van een job pas als hij klaar is.** Zolang
  zo'n job loopt, bewegen zijn stappen in de koppen van de log en zegt de pagina
  dat de log nog niet beschikbaar is; hij laadt zodra de host hem levert.
- **Tot 64 MB van een log.** Een job die meer schreef toont zijn laatste 64 MB en
  zegt dat boven de log — aan het einde staat een fout.
- **Stappen worden aan de log gekoppeld via de markeringen van de runner.**
  GitHub schrijft het commando van elke stap, niet zijn naam, dus de stappen
  nemen die openingen op volgorde; een ongebruikelijke workflow (een composite
  action met eigen groepen) kan ze verschuiven. Azure schrijft de naam van de
  taak en koppelt precies. GitLab meldt geen stappen.
- **De exitcode wordt gelezen uit de foutregels van de stap** ("exit code 1",
  "exited with code '1'"). Een stap die mislukte zonder er een te schrijven,
  toont in plaats daarvan *Mislukt*.
- **De mislukte test wordt uit de tekst van de log gelezen.** Vitest, Jest en
  pytest worden herkend; elke andere runner, een buildfout of een afgekapte log
  toont alleen de log. Een pad dat de runner buiten de checkout schreef, kan niet
  worden geopend.
- **Kleuren worden per regel berekend.** Een kleur die een tool op de ene regel
  opende en op een andere sloot, verschijnt alleen op de eerste; bijna elke
  runner zet elke regel terug, dus dit valt zelden op.
- **Afbreken gaat uit van tekst met vaste breedte.** Een regel vol brede tekens
  (emoji, CJK) kan iets voor de rand afbreken. Zonder afbreken scrollen lange
  regels opzij terwijl de stapkoppen blijven staan.
- **PR-nummers hangen af van wat de host zegt.** GitHub noemt de pull request
  alleen voor runs uit dezelfde repository, niet uit een fork; GitLab noemt hem
  voor merge-requestpipelines en Azure voor PR-builds. Forgejo-runs hebben geen
  link.
- **De naam van de runner komt van de host** — de runner van GitHub, de
  runnerbeschrijving van GitLab, de agent van Azure. Forgejo-servers die hem niet
  melden, tonen er geen.
- **Het token heeft CI-toegang nodig.** Een fine-grained GitHub-token heeft *Actions:
  read* nodig om te tonen en *Actions: write* om opnieuw te draaien, te annuleren of
  te starten; een klassiek token heeft `repo` nodig. Een GitLab-token heeft
  `read_api` nodig om te tonen en `api` voor de knoppen. Een Azure-token heeft
  *Build: read* nodig (en *Build: read & execute* voor de knoppen); zonder blijven de
  pagina en de badges leeg in plaats van te falen.
- **Azure-badges reiken maar 100 builds terug.** Een oudere commit heeft geen badge,
  al toont de CI-runspagina zijn build nog wel.
- **Opnieuw uitvoeren is bij Azure "mislukte opnieuw proberen".** Het werkt op
  YAML-pipelines met stages; een klassieke pipeline kan het weigeren, en de pagina
  toont het antwoord van de host.
- **Een workflow starten vraagt niet om zijn inputs.** Een GitHub-workflow of een
  GitLab-pipeline met verplichte inputs zonder standaardwaarde wordt door de host
  geweigerd, met zijn eigen melding.
- **Forgejo is alleen-lezen, en alleen op recente servers.** Oudere Forgejo- en
  Gitea-servers hebben geen API om runs te tonen; de pagina zegt dat de host niet
  wordt ondersteund, en de badges in de graaf werken nog via commitstatussen. Een
  repository die het token niet kan zien, verschijnt als toegangsfout, niet als
  "niet ondersteund".
- **Bitbucket heeft geen runspagina.** Op Data Center is CI een extern systeem
  (Jenkins, Bamboo…) dat alleen een status meldt — die status is de badge in de
  graaf. bitbucket.org Pipelines wordt niet ondersteund.
- **Eén remote.** De pagina leest `origin`; runs op een andere remote van een fork
  worden niet getoond.

**Zie ook:** [Lokale CI](local-ci.md) · [Hosting & pull requests](hosting.md)
