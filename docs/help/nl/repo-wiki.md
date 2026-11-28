---
title: Repo-wiki (AI)
category: AI
order: 81
summary: Een gegenereerde gids voor een codebase waarin elke bewering een bestand aanhaalt.
keywords: wiki documentatie gegenereerd codebase overzicht dependencies architectuur export docs annuleren achtergrond map docs/wiki map kiezen cancel background folder
---

# Repo-wiki

Wijs hem naar een repository en hij schrijft een korte wiki die de codebase
uitlegt.

## De repokaart

- **Taalverdeling** naar bytes.
- **De stack** — frameworks getoond als badges (Next, Angular, Electron,
  Tailwind, Django…).
- **Dependencies** rechtstreeks gelezen uit je manifesten (`package.json`,
  `Cargo.toml`, `go.mod`, `pyproject.toml`, `pubspec.yaml`, `Gemfile`…) en
  gegroepeerd naar architecturale rol. Steigerwerk — typestubs, loaders,
  lint-plug-ins — wordt er eerst uitgefilterd, en alleen packages die het project
  werkelijk declareert kunnen opduiken.
- **Een moduleafhankelijkheidsgrafiek**, geparseerd uit de broncode (JS/TS,
  Python, Go, Rust, Dart, Ruby, C/C++, PHP) en opgelost tegen de eigen bestanden
  van de repo, zodat een package-import nooit een nepverbinding wordt.

## De geschreven pagina's

GitHuttBr plant een handvol pagina's op basis van de bestanden die de repository
trackt — documentatie en manifesten eerst, daarna wat het meest verandert — en
schrijft elke pagina uit de bestanden die ze beslaat.

**Elke uitspraak haalt het bestand aan waar hij vandaan komt**, en een bewering
die geen enkel bestand ondersteunt wordt afgewezen in plaats van gepubliceerd.
Pagina's worden parallel geschreven en in één keer opgeslagen, zodat een
mislukte run nooit een goede wiki vervangt. Het vertelt je wanneer de wiki bij
een oudere commit geschreven is.

## Genereren op de achtergrond

Een wiki schrijven duurt even — één modelaanroep per pagina. De run hoort bij de
app, niet bij de pagina: verlaat de wiki voor een ander tabblad of een andere
repository en hij loopt door. Kom terug en de pagina laat zien waar hij is (*De
pagina’s worden gepland…*, daarna elke pagina zodra die klaar is) met
**Genereren** uitgeschakeld, zodat een tweede klik geen tweede, concurrerende
run kan starten. De melding *Wiki gegenereerd* komt aan waar je ook bent.

**Annuleren** stopt hem. Er gaat niets verloren: de vorige wiki wordt pas
vervangen als elke pagina geschreven is, dus een geannuleerde run laat hem
precies zoals hij was. Annuleren beëindigt het lopende verzoek — de
HTTP-aanroep, of het CLI-proces bij een CLI-account — maar een provider kan de
tokens die hij al had geproduceerd nog steeds in rekening brengen.

Het venster sluiten annuleert een run die dat venster gestart heeft.

## Een pagina bewerken

Het model heeft het meeste van een pagina goed en een deel fout, of laat weg wat
alleen het team weet. Het potlood boven de pagina opent de Markdown ter plekke,
in dezelfde editor als een pull-request-opmerking: **⌘/Ctrl+Enter** slaat op,
**Esc** annuleert en vraagt eerst als je iets hebt veranderd. Een open bewerking
overleeft het wisselen van tabblad.

De bewerking wordt opgeslagen waar de wiki staat: in de kopie op deze machine of
— bij een wiki gelezen uit de map van de repository — direct in het bestand van
die pagina, dat dan bij je wijzigingen om te committen verschijnt. De pagina
krijgt het label *bewerkt*, en de lijst **Bronnen** wordt teruggelezen uit wat
je schreef: een verwijderde bewering neemt haar bron mee.

De grenzen: bewerken wacht zolang de wiki wordt gegenereerd, en **Opnieuw
genereren** schrijft elke pagina opnieuw vanuit de code — het vraagt eerst als
er pagina's bewerkt zijn of een bewerking open staat, want die wijzigingen
worden niet meegenomen. Exporteer eerst om ze in de repository te bewaren.

## Exporteren

**Exporteren** schrijft het geheel weg in `docs/wiki/` als gelinkte Markdown —
zodat het gecommit kan worden, in een PR gereviewd, en op je host gelezen. De
tooltip noemt de map waarnaar hij schrijft.

Het mappictogram ernaast kiest **een andere map** voor deze repository — elke
map erbinnen behalve de root (waar de `README.md` van de export die van het
project zelf zou vervangen) en `.git`. Opnieuw `docs/wiki` kiezen zet hem terug
op de standaard.

### Een wiki die al in de repository staat

Als deze machine geen eigen wiki voor de repository heeft — hij is gegenereerd
op de machine van een teamgenoot, of vóór een herinstallatie — leest de pagina
in plaats daarvan die in de wikimap, en zegt dat ook. Hij wordt beoordeeld op de
commit die erin gestempeld staat: actueel bij die commit, achter daarna.

Wat een teruggelezen wiki niet kan hebben: het model dat hem schreef, en alles
uit een export die gemaakt is voordat deze versie de stack en de paginasoorten
erin stempelde — die pagina's lezen als gewone modules, zonder stackkaart. Een
met de hand bewerkte pagina toont als bewerkt, maar de lijst **Bronnen** houdt
alleen de regels die nog geschreven zijn zoals de export ze schrijft. **Opnieuw
genereren** schrijft een nieuwe, opgeslagen op deze machine, die dan voorrang
krijgt.

**Verwijderen** bij een teruggelezen wiki verwijdert hem uit de repository, dus
het vraagt eerst. Het haalt alleen de bestanden weg die de export schreef — ze
dragen zijn *Generated by*-notitie — en laat al het andere in de map staan.
Gecommitte bestanden komen terug met git; niet-gecommitte niet.

Bestanden die naar geheimen ruiken worden nooit verstuurd.

**Zie ook:** [AI-functies](ai.md)
