---
title: CI-log
category: Synchroniseren & meerdere repo's
order: 59.5
summary: De hele log van één CI-job op een eigen pagina — de stappen ernaast, zoeken, de eerste fout op één klik, alleen fouten en waarschuwingen, en een lopende job die je volgt terwijl hij schrijft.
keywords: ci-log job-log build-log actions-log pipeline-log trace console-uitvoer zoeken fouten waarschuwingen het einde volgen downloaden stappen eerste fout ci log job log build log console output search errors warnings follow tail download steps first error github gitlab azure forgejo
source: 8f95397c0201541430945b58647d031fba3ba779
---

# CI-log

De log van een mislukte job is waar het antwoord staat, en hij is vaak
tienduizenden regels lang — de fout ergens tegen het einde, onder de ruis van
het installeren van afhankelijkheden. De pagina **CI-log** leest de hele log en
brengt je naar het deel dat ertoe doet: de stappen van de job ernaast, de
mislukte gemarkeerd, een sprong naar de eerste fout, een zoekfunctie die telt,
en een schakelaar die alles behalve fouten en waarschuwingen verbergt.

![De pagina CI-log: links de stappen van de job met de mislukte gemarkeerd, de balk met zoeken, de eerste fout en de schakelaar voor alleen fouten, en de log gescrold tot de fout](../../screenshots/ci-log.webp)

## Openen

Vanuit [CI-runs](ci-runs.md): open een run en druk op **Log bekijken** bij een
job, of op **deze stap in de log bekijken** naast een van zijn stappen om op die
stap uit te komen. De log opent op een eigen pagina, op het tabblad van de
repository, naast de pagina met runs — de lijst blijft licht terwijl je leest,
en elke job die je opent houdt zijn eigen pagina.

Hij opent waar je hoogstwaarschijnlijk wilt zijn: op de stap die je vroeg,
anders op de eerste fout van de mislukte stap, anders — bij een job die nog
loopt — aan het einde.

## Wat de pagina toont

| Onderdeel | Wat het is |
|---|---|
| **Kop** | De job, zijn status en tijd, en de run waar hij bij hoort: titel, workflow en nummer, branch, commit (klik om te kopiëren) en pull request (klik om te openen). **Mislukte opnieuw uitvoeren**, **Run annuleren** zolang hij loopt, **Log downloaden** en **In de browser openen** |
| **Stappen** | De stappen van de job met hun status en tijd. Klik op een stap om naar zijn begin in de log te gaan; de mislukte is rood gemarkeerd. Een overgeslagen stap schreef niets en is niet aan te klikken. Op een host zonder stappen (GitLab) toont de kolom de secties die de log zelf markeert, als die er zijn |
| **Zoeken** | Elke treffer, hoofdletters genegeerd, met *N van M*; ↑ ↓, Enter en Shift+Enter lopen ze langs |
| **Eerste fout · regel N** | De eerste foutregel van de mislukte stap — of van de hele log als er geen stap mislukte |
| **Alleen fout- en waarschuwingsregels** | Verbergt elke andere regel, met behoud van hun nummers, zodat je de fouten achter elkaar leest |
| **Regels afbreken** | Lange regels lopen door naar de volgende regel in plaats van zijwaarts te scrollen |
| **Stap kopiëren** | De tekst van de stap die je leest — zonder kleuren — op het klembord. Zonder stappen kopieert het de hele log |
| **Voettekst** | Hoeveel regels en hoe groot, en de toetsen |

Fouten en waarschuwingen worden uit de tekst gelezen: de eigen `##[error]` en
`##[warning]` van de runner, mislukte tests (vitest, jest, pytest), regels met
`Error:` en `SomethingError:`, compilerfouten (`error TS…`), `npm ERR!`,
`fatal:`; en `warning:`, `WARN`, `⚠` en meldingen over verouderd gebruik als
waarschuwingen.

### Toetsen

Ze werken zolang de logpagina de focus heeft — nergens anders.

| Toets | Doet |
|---|---|
| **Ctrl+F** (⌘F) | Zoeken in de log |
| **F3** / **Shift+F3** | Volgende / vorige treffer |
| **E** | Volgende foutregel vanaf waar je bent; begint weer bovenaan |

## Een job die nog loopt

De pagina vraagt elke vijf seconden om nieuwe regels zolang het venster
zichtbaar is. **Het einde volgen** houdt de nieuwste regel in beeld. Scrol omhoog
om te lezen en de pagina stopt met springen: een knop **N nieuwe regels · naar
het einde** telt wat er intussen binnenkwam en brengt je terug. Kom je zelf bij
het einde, dan staat volgen weer aan.

![De log van een lopende job: de lopende stap in de kolom, Het einde volgen uitgezet na omhoog scrollen, en het label dat de nieuwe regels telt](../../screenshots/ci-log-running.webp)

Op Azure DevOps worden alleen de nieuwe regels opgevraagd. GitHub, GitLab en
Forgejo kunnen alleen de hele log leveren, dus die wordt opnieuw gedownload —
maar alleen de nieuwe regels worden gelezen en alleen de zichtbare getekend.

## Waarom hij snel blijft

Alleen de regels op het scherm worden getekend, en de kleuren van elke regel
worden bepaald als hij getekend wordt — nooit voor de hele log. Een log van
50.000 regels opent, scrolt, doorzoekt en sluit als een korte. Vroeger opende de
log binnen de lijst met runs, die elke seconde opnieuw werd getekend zolang een
run bewoog; een grote log daar kon de app laten vastlopen.

## Beperkingen

- **GitHub en Forgejo leveren de log van een job pas als die klaar is.** Zolang
  zo'n job loopt, toont de pagina zijn stappen in beweging en zegt dat de log nog
  niet beschikbaar is; hij laadt hem zodra de host hem levert.
- **Tot 64 MB van een log.** Een job die meer schreef, toont zijn laatste 64 MB
  en zegt dat in de voettekst — aan het einde staat een fout.
- **Kleuren worden per regel bepaald.** Een kleur die een tool op de ene regel
  opende en op een andere sloot, is alleen op de eerste te zien; bijna elke
  runner reset elke regel, dus dit valt zelden op.
- **Stappen worden aan de log gekoppeld via de markeringen van de runner.**
  GitHub schrijft het commando van elke stap, niet zijn naam, dus de stappen
  nemen die openingen op volgorde; een ongebruikelijke workflow (een composite
  action met eigen groepen) kan ze verschuiven. Azure schrijft de naam van de
  taak en koppelt exact. GitLab meldt geen stappen.
- **Afbreken gaat uit van tekst met vaste breedte.** Een regel vol brede tekens
  (emoji, CJK) kan iets voor de rand afbreken.
- **Downloaden slaat de log op zoals de host hem stuurde** — met tijdstempels
  en kleurcodes — als `<job>.log`.

**Zie ook:** [CI-runs](ci-runs.md) · [Hosting & pull requests](hosting.md)
