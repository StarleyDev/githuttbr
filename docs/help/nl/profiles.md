---
title: Profielen
category: Naar eigen smaak
order: 101
summary: Gescheiden identiteiten en tokens voor werk en al het andere.
keywords: profiel profielen identiteit identity git user email tokens accounts wisselen switch gekoppelde accounts integraties status verlopen vernieuwen noreply
source: cdca42bbf11c8a5668b73249f3bd0bd71acd39b2
---

# Profielen

Een profiel bundelt een **Git-identiteit** (naam en e-mailadres) met de
bijbehorende **integratietokens**. Wissel van profiel en beide veranderen mee —
commits krijgen de juiste auteur en API-aanroepen gebruiken het juiste account.

Handig wanneer dezelfde machine werk- en privérepository's bedient, of wanneer je
twee GitHub-accounts hebt.

![Instellingen → Profiel & identiteit: de profielkaart, de git-identiteit met de hint om toe te passen en het overzicht van gekoppelde accounts](../../screenshots/settings-profiles.webp)

## Een profiel bewerken, een profiel gebruiken

Twee pagina’s van Instellingen veranderen met het profiel — **Profiel & identiteit**
en **Gekoppelde accounts**, bovenaan de groep **Jij**, waarvan de kop het bewerkte
profiel noemt. Alle andere pagina’s gelden in elk profiel en zeggen dat bovenaan.

**Profiel & identiteit** opent met de profielkaart. De afbeelding opent de
[avatar-editor](avatars.md#de-afbeelding-van-je-profiel); de naam is de kiezer —
klik erop om een ander profiel te kiezen — en het potlood ernaast hernoemt; daarna
komt **Nieuw profiel**. **Gekoppelde accounts** opent met dezelfde kiezer in een
balk, *Profiel bewerken*. De kiezer bepaalt welk profiel je **bewerkt**; hij
verandert niet welk profiel de app **gebruikt**. Verschillen ze, dan zegt een
amberkleurige band dat — *Je bewerkt Werk. De app gebruikt Privé* —, met **Dit
profiel gebruiken** om te wisselen. Juist dan wordt een account het makkelijkst aan
het verkeerde profiel gekoppeld, dus noemt Gekoppelde accounts het profiel ook op
elke kaart en op de knop zelf: **Koppelen aan het profiel Werk**, en de bevestiging
herhaalt het. Een profiel verwijderen gebeurt op dezelfde plek, en vraagt eerst.

Onder de kaart volgen de git-identiteit en het ondertekenen van commits. Is er een
repository open dat als iemand anders commit — de git-config noemt een andere
auteur —, dan zegt een regel dat, *my-repo commit als … niet als dit profiel*, met
**Identiteit toepassen op de huidige repo**; komen ze overeen, dan valt er niets
toe te passen en verschijnt de regel niet. Naast **E-mail** biedt **Noreply
gebruiken** het noreply-adres van GitHub of GitLab van elk gekoppeld account aan,
zodat commits je accountfoto tonen zonder je echte adres te publiceren; gebruik je
er een, dan zet hetzelfde menu het adres terug dat je daarvoor had. Daarna volgt
een overzicht van de **gekoppelde accounts** — één regel per host met *Verbonden*,
*Token verlopen of fout*, *Niet bereikbaar* of *Niet verbonden*, en **Koppelen** of
**Vernieuwen**, die Gekoppelde accounts op die host openen — en welke AI het
profiel gebruikt.

Het overzicht controleert stil, zonder aanmeldvenster, telkens als de pagina opent
of een token verandert; het vraagt nooit periodiek. Wat het vindt, gebruikt ook het
zijmenu: **Gekoppelde accounts** toont een klein waarschuwingsgetal als een token
geweigerd werd of mislukte, en alleen voor controles die Instellingen al deed. Een
onbereikbare host telt niet mee — het token kan prima zijn.

![Het profiel Werk bewerken terwijl de app een ander gebruikt: de amberkleurige band en de koppelknop die Werk noemt](../../screenshots/settings-profile-band.webp)

## De AI wordt gedeeld

Een profiel heeft geen eigen AI nodig: één [algemene
AI](ai.md#eén-ai-voor-elk-profiel) bedient elk profiel, en een profiel kiest
alleen voor een eigen AI als het moet. Die keuze geldt voor alles: een profiel
op de algemene AI schrijft ook zoals de algemene AI is ingesteld — commitstijl,
extra regels voor commits, repository-chat. Een profiel dat een andere stijl nodig
heeft, krijgt een eigen AI, een kopie van de algemene die het daarna kan
aanpassen. Alles wordt bewerkt op de pagina **AI**; de pagina Profiel zegt
alleen welke AI het profiel gebruikt en linkt ernaartoe.

## Elk profiel zijn eigen accounts

Naast een token kan een profiel een login **koppelen** die al op de machine staat
— uit de credential helper van git of de GitHub CLI — in Instellingen → Gekoppelde
accounts. Een koppeling hoort bij één profiel: een nieuw profiel begint ontkoppeld,
en een account dat een ander profiel al heeft, wordt geweigerd. Zo kunnen twee
profielen twee GitHub- (of Azure DevOps-)accounts naast elkaar hebben. Een
gekoppelde host heeft geen token nodig, dus blijft het tokenveld ervan verborgen
achter **Gebruik in plaats daarvan een persoonlijk toegangstoken**. **Een token
aanmaken**, naast het label van het veld, opent de tokenpagina van de host. Zie
[Hosting](hosting.md#tokens).

## Binding per repository

Een repository kan **aan een profiel gebonden** worden, zodat een fetch op de
achtergrond altijd als het juiste account authenticeert — zelfs terwijl jij naar
een repository kijkt die bij het andere hoort.

De regel is eenvoudig: **de hostingacties van een repository draaien altijd als het
profiel waaraan die gebonden is.** Fetch, pull en push; de lijst met pull requests
en elke pagina erachter — details, bestanden, checks en hun logs, opmerkingen en
antwoorden, goedkeuren, wijzigingen vragen, mergen; een pull request aanmaken of
het doel ervan wijzigen en een stack indienen; CI-badges in de graaf; issues,
mijlpalen en releases; Azure Boards-werkitems. Welk profiel in de titelbalk actief
is, doet er niet toe, en evenmin welk tabblad vooraan staat. Een repository die
niet gebonden is, gebruikt het actieve profiel.

Het [kloonvenster](cloning.md) bindt een nieuwe repository voor je: het
providertabblad toont repository's, kloont en bindt daarna als het **in het venster
gekozen profiel** (het actieve, tenzij je het verandert). Verander de kiezer en de
lijst laadt opnieuw als dat profiel.

**Remote toevoegen** werkt net zo voor een repository die je al hebt. De kiezer
begint bij het profiel waaraan de repository gebonden is (anders het actieve). Kies
een ander, en het aanmaken van de repository bij de host, de push die volgt en elke
latere hostingaanroep draaien als de nieuwe keuze: de repository wordt eraan
gebonden zodra de remote is toegevoegd. Een URL plakken verandert geen binding.

Heeft een gebonden profiel geen inloggegevens voor een host, dan noemt de fout dat
bij naam — *Aan het profiel ‘Werk’ waaraan deze repository gekoppeld is, is geen
GitHub-account gekoppeld* — in plaats van naar het profiel te wijzen dat toevallig
actief is.

Wat binding niet kan:
- Het kiest welke van *jouw* opgeslagen inloggegevens gebruikt worden; het maakt er
  geen aan. Een gebonden profiel zonder token of koppeling voor die host krijgt
  helemaal geen inloggegevens — het leent nooit die van het actieve profiel, en ook
  de credential helper van git staat voor die remote uit, zodat fetch, pull en push
  als niemand naar buiten gaan in plaats van als het account dat de
  credentialmanager van de machine heeft. Een privérepository faalt dan met een
  fout die het gebonden profiel noemt, totdat het daarvoor inloggegevens heeft. Net
  als een token geldt als niemand naar buiten gaan voor de hele server van de remote
  — de andere repository's ervan, een omleiding, Git LFS — en voor geen andere
  server op hetzelfde adres. Remotes op een host die geen enkel profiel kan
  bedienen, en repository's die niet gebonden zijn, blijven zoals voorheen aan de
  helper van git over.
- Meldingen zijn de eigen inbox van het account, niet die van een repository: ze
  komen altijd van het actieve profiel.

Tokens wonen in je [OS-sleutelhanger](security.md), nooit in het
instellingenbestand.

**Zie ook:** [Beveiliging & geheimen](security.md) · [Hosting](hosting.md)
