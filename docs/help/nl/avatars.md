---
title: Auteursavatars
category: Naar eigen smaak
order: 103
summary: Gravatar-foto’s, dan GitHub-profielfoto’s, dan een gegenereerde blob-avatar — en een gezicht in de titelbalk dat op de repository reageert.
keywords: avatar avatars gravatar github noreply profielfoto enterprise ghes blobatar auteur foto afbeelding identicon gezicht offline privacy e-mail hash stemming uitdrukking animatie beweging verdrietig boos blij nadenkend bang onzeker ziek slaperig detached stash slapend
source: ec587929d824af09cf5aab163bcec541e1fb94d8
---

# Auteursavatars

Een commitlijst is een muur van namen, en namen lees je langzaam. Een plaatje
ernaast maakt van "wie heeft dit geschreven" iets wat je met één blik antwoordt.
GitHuttBr geeft elke auteur die het toont er een: in de auteurskolom van de graaf, in
de commitdetails naast de auteur en elke co-auteur, in de co-auteurkiezer terwijl je
schrijft, in de profielwisselaar en naast elk profiel in Instellingen.

## Waar het plaatje vandaan komt

Drie bronnen, in die volgorde geprobeerd. De eerste die een plaatje heeft, wint:

| Bron | Wanneer die wordt gebruikt |
|---|---|
| **Gravatar** | Het commit-e-mailadres heeft een Gravatar-account. Opgehaald via HTTPS, op basis van een SHA-256-hash van het e-mailadres in kleine letters. Overgeslagen voor GitHub-noreply-adressen, die niemand daar registreert. |
| **GitHub** | Het e-mailadres is een GitHub-noreply-adres, of de repository staat op GitHub of op een GitHub Enterprise Server waarvoor je profiel een token heeft, en het e-mailadres hoort daar bij een account. |
| **Gegenereerde avatar** | Al het andere — nergens een foto, geen netwerk, of de opzoekingen uitgezet. Lokaal getekend uit het e-mailadres, nooit opgehaald. |

Gravatar gaat eerst omdat het niets kost behalve één afbeeldingsverzoek, en een
adres dat iemand daar registreerde, draagt een plaatje dat precies hiervoor gekozen
is. GitHub komt als tweede omdat het voor de meeste adressen een API-aanroep nodig
heeft.

### Hoe GitHub het plaatje vindt

Een commit bevat een naam en een e-mailadres, nooit een account, dus het plaatje
moet via het e-mailadres gevonden worden. Er zijn twee wegen, afhankelijk van het
adres:

- **Een noreply-adres** — `12345+login@users.noreply.github.com`, of het oudere
  `login@users.noreply.github.com` — noemt zijn account rechtstreeks. GitHuttBr
  maakt er meteen het adres van het plaatje van
  (`avatars.githubusercontent.com/u/12345`, of `github.com/login.png` voor de oude
  vorm) en laadt alleen de afbeelding. Geen token, geen API-aanroep, en het werkt
  in elke repository, waar die ook gehost wordt.
- **Elk ander adres** wordt opgezocht op de eigen server van de repository, met het
  token van je profiel voor die server: GitHuttBr vraagt om één commit van die
  auteur (`GET /repos/{owner}/{repo}/commits/{sha}`, of, als die commit nog niet
  gepusht is, de nieuwste commit met dat e-mailadres), en de server antwoordt met
  het account waar die bij hoort — hetzelfde wat hij doet om de commit op zijn
  eigen website te tonen. Dit vindt alleen een account als het e-mailadres **aan
  dat account is toegevoegd en daar geverifieerd is**. Een persoonlijk adres
  waarmee je commit maar dat je nooit aan GitHub hebt toegevoegd, is daar niet aan
  jou gekoppeld, en geen enkele client kan het vinden.

De graaf vraagt in batches — één verzoek per repository voor alle auteurs op het
scherm, elke auteur één keer — en hoogstens vier verzoeken tegelijk. Meldt de
server dat de rate limit op is, dan stopt GitHuttBr met vragen aan die server tot
het tijdstip dat hij noemt, en probeert het daarna opnieuw.

**GitHub-plaatjes verschijnen zodra je tokens ontgrendeld zijn.** Tokens die in de
sleutelhanger zijn opgeslagen, blijven versleuteld tot je iets doet waar er een
voor nodig is — Instellingen openen, pushen, pull requests opvragen. Een plaatje
tekenen hoort daar niet bij: het roept nooit uit zichzelf de vraag van de
sleutelhanger op, dus vlak na het starten krijgen auteurs hun Gravatar of het
gegenereerde gezicht, en je avatar in de titelbalk zijn gegenereerde. Zodra de
tokens ontgrendeld zijn, vragen de plaatjes die erop wachtten opnieuw — in de graaf
én in de titelbalk.

Tot dan kan GitHuttBr niet zien welke servers een opgeslagen token hebben zonder de
opslag te ontsleutelen, en een opgeslagen token gaat voor op een login op de
machine (de credential helper van git of de GitHub CLI) — dus zolang er een
versleutelde opslag is die er een zou kunnen bevatten, wacht het op de
ontgrendeling in plaats van GitHub te vragen als wat een ander account zou kunnen
zijn. **Dat geldt ook voor een profiel dat alleen via een login op de machine is
gekoppeld**, als dezelfde computer andere geheimen in de sleutelhanger heeft
opgeslagen (een AI-sleutel, het token van een ander profiel): de GitHub-plaatjes
ervan komen na de eerste ontgrendeling, niet bij het starten. Noreply-adressen
hebben geen token nodig en verschijnen meteen.

Is er geen versleutelde opslag om op te wachten — niets opgeslagen in de
sleutelhanger, of de sleutelhanger afgewezen (in de uitleg of in **Instellingen →
Beveiliging & bevestigingen**) —, dan zijn de login op de machine en elk token dat
je in deze sessie hebt getypt alles wat er is, en die worden vanaf het begin
gebruikt. Een sleutelhanger die aan staat maar op dit systeem niet beschikbaar is
(een Linux-desktop zonder Secret Service), wordt pas bij de eerste echte
ontgrendelpoging ontdekt — een plaatje tekenen vraagt de keyring nooit iets, omdat
die vraag op macOS zelf al de prompt is —, dus daar wachten de plaatjes op de
eerste push, de eerste lijst met pull requests of het eerste bezoek aan
Instellingen, en gebruiken ze daarna de login op de machine. Een token dat je
typte terwijl de sleutelhanger niet beschikbaar was, leeft alleen voor de sessie in
het geheugen en wordt meteen gebruikt.

Wat terugkwam, wordt onthouden: voor de sessie in het geheugen, en op schijf in
`github-avatars.json` in de gegevensmap van GitHuttBr — een gevonden plaatje 7
dagen, ‘geen account’ één dag. ‘Geen account’ wordt alleen vastgelegd als de server
een commit met dat e-mailadres liet zien waarvan de auteur geen account is. **Geen
commit met dat e-mailadres in deze repository** — een auteur die alleen elders
pushte — bewijst niets over het account — en verandert bij de volgende push van de
auteur —, dus houdt het de opzoeking in deze repository maar tien minuten tegen en
wordt het nooit als ‘geen account’ vastgelegd; dezelfde auteur krijgt in de
volgende repository gewoon zijn plaatje. Ook een **404** zegt niets over de auteur —
GitHub geeft hetzelfde antwoord voor een privérepository die je token niet kan zien,
of een waarvoor het niet voor de SSO is geautoriseerd —, dus legt GitHuttBr niets
vast en laat het die repository tien minuten met rust, terwijl dezelfde auteurs in
repository's die je wel kunt zien hun plaatjes blijven krijgen. Een **lege
repository** (409) wordt op dezelfde manier tien minuten met rust gelaten. Het
bestand is geïndexeerd op een SHA-256-hash van de server en het e-mailadres, per
installatie gezouten, dus het bevat geen enkel adres in leesbare vorm. **Het noemt
wel de accounts**: een gevonden plaatje wordt opgeslagen als zijn adres, en het
adres van een GitHub-plaatje bevat de numerieke id van het account
(`avatars.githubusercontent.com/u/12345`), die iedereen weer in een login kan
omzetten. Het bestand zegt dus welke GitHub-accounts deze computer heeft getekend —
niet via welk e-mailadres. Alleen jouw gebruikersaccount kan het lezen, en het
verwijderen is altijd veilig: de plaatjes worden opnieuw opgevraagd.

De gegenereerde avatar is een klein wezen, geen gekleurd vierkant: hetzelfde
e-mailadres levert altijd dezelfde vorm en dezelfde kleuren op, dus een auteur
blijft herkenbaar tussen repository's en tussen herstarts. Twee verschillende
adressen botsen praktisch nooit. Hij wordt getekend door
[blobatar](https://github.com/Alain00/blobatar) (MIT) en heeft helemaal geen netwerk
nodig — een repository vol auteurs zonder Gravatar krijgt alsnog een volledige set
te onderscheiden gezichten, offline, bij de eerste weergave.

Omdat de seed het **commit-e-mailadres** is, krijgt een auteur die onder twee
adressen commit twee avatars. Dat is opzet — het is hetzelfde signaal dat de
auteurskolom van de graaf geeft, en zo valt je meestal een machine-account of een
verkeerd ingestelde `user.email` op. Herstel het met
[auteursattributen](attributes.md) als de twee adressen echt één persoon zijn.

## Het gezicht in de titelbalk

De avatar naast je profielnaam is de enige avatar in GitHuttBr die staat voor **jou, in
deze repository, nu** — dus de enige die reageert op de staat van de repository. Hij
trekt een gezicht als er iets is, en blijft de rest van de tijd neutraal.

![De avatar in de titelbalk met zijn kwade gezicht](../../screenshots/avatar-mood.webp)

Waar hij op reageert, het ergste eerst: bestanden die in conflict bleven staan;
een merge, rebase, cherry-pick of revert waarvan git nooit is verteld hoe hij moet
aflopen; een losgekoppelde HEAD — geschrokken als er niet-vastgelegd werk onder
ligt, anders alleen twijfelend; commits die zich opstapelen zonder push, of zonder
pull van de remote; wijzigingen die zich opstapelen zonder commit; een stashlade
die niemand opent; en een repository waar in een maand niets is geland.

Het ergste wint: een repository met conflicten *én* veertig ongepushte commits
draagt de conflicten. Beweeg over de avatar en de tooltip zegt precies wat het
gezicht veroorzaakte — een plaatje dat zonder genoemde reden verandert is een
raadsel, geen signaal. De tooltip is wat je leest; het gezicht laat je alleen
kijken.

De drempels zijn opzettelijk hoog. Een gezicht dat bij één ongepushte commit
bezorgd wordt, is voorgoed bezorgd, en een permanent signaal is een signaal dat je
leert te negeren. Een branch zonder upstream blijft neutraal in plaats van
tevreden: "in sync" is geen bewering die je kunt doen over een branch die niemand
heeft gepusht.

**Dit is decoratie, geen instrumentatie.** De statusbalk draagt de echte aantallen,
en die moet je vertrouwen. Het gezicht zegt alleen *er is iets*, met één blik.

### Beweging

De avatar in de titelbalk ademt en knippert van zichzelf. Zet het uit bij
**Instellingen → Thema's → Graaf → Profielavatar animeren** — de uitdrukking volgt
nog steeds de repository, hij beweegt alleen niet meer. Beweging wordt ook
automatisch overgeslagen als je systeem om verminderde beweging vraagt.

Alleen deze ene avatar animeert. Een geanimeerde avatar moet als levende SVG worden
getekend in plaats van als gecachte afbeelding, wat prima is voor één en verspilling
voor de honderden die een scrollende graaf tekent.

## De afbeelding van je profiel

De avatar in de titelbalk en in de profiellijst is van jou, dus je kunt hem kiezen.
Klik op de afbeelding op de profielkaart in **Instellingen → Profiel & identiteit**
— de potloodbadge markeert hem — en de avatar-editor opent eronder, met vijf
bronnen:

| Bron | Wat die toont |
|---|---|
| **Automatisch** | De standaard: je Gravatar voor het git-e-mailadres van het profiel, anders de afbeelding van het GitHub-account waaraan het profiel gekoppeld is (eerst github.com, dan elke Enterprise Server waarvoor het een token heeft), anders het gegenereerde gezicht — dat op de repository reageert. |
| **Uit de integratie** | De afbeelding van het GitHub- of GitLab-account waaraan dit profiel in Gekoppelde accounts gekoppeld is. Uitgeschakeld tot er een is. |
| **Pictogram** | Een van 24 symbolen op een kleur die je kiest. |
| **Afbeelding** | Een bestand dat je kiest — PNG of JPEG. Het wordt bijgesneden tot het vierkant in het midden, geschaald naar 256 px en op deze computer bewaard, in de gegevensmap van GitHuttBr, niet in het instellingenbestand. Tot 1 MB en 4096 px per zijde: een foto rechtstreeks uit een telefooncamera is meestal groter, dus verklein hem eerst. |
| **Uit een repository** | Een pictogram of logo uit een van de repository's van het profiel — dat van de app of van het bedrijf —, als afbeelding naar het profiel gekopieerd. |

Een afbeelding reist mee met **Instellingen → Gegevens & back-up → Instellingen
exporteren** en komt terug bij importeren; het profiel verwijderen verwijdert hem.

![Instellingen → Profiel & identiteit → Avatar op Pictogram: een raket op een blauwe achtergrond, met het
raster van pictogrammen en de kleuren](../../screenshots/profile-avatar.webp)

### Een pictogram uit een repository

Een werkprofiel heeft vaak al een kant-en-klare afbeelding: het app- of
bedrijfspictogram in zijn repository. **Uit een repository** toont de
waarschijnlijkste uit de repository's die **aan het profiel gebonden** zijn (of,
als er geen gebonden is, uit de repository die nu open is):

- eerst het app-pictogram zelf (`icon.png`, `Resources/icon.png`);
- een iOS-`AppIcon.appiconset` in zijn **grootste** formaat, een
  Android-launcherpictogram (`mipmap-*/ic_launcher.png`) in zijn **hoogste**
  dichtheid;
- daarna logo's en andere afbeeldingen met een pictogramnaam.

Onder de lijst wordt geteld en uitgelegd wat is weggelaten: afbeeldingen in
afhankelijkheids- en buildmappen (`node_modules`, `Pods`, `build`…), de kleinere
formaten van pictogrammen die al in de lijst staan, en launcherpictogrammen die
vector-XML zijn. Er een kiezen kopieert hem in het profiel, verkleind tot 256 px —
de repository verplaatsen, hernoemen of verwijderen raakt de avatar niet.

Zolang een profiel op **Automatisch** staat en de avatar-editor open is, biedt die
één keer het waarschijnlijkste pictogram aan: *Het pictogram van my-app gebruiken?*
— **Gebruiken**, **Een ander kiezen** of **Niet nu**, waarna het voor dat profiel
niet meer vraagt. Er verandert niets tot je kiest.

![Een profielafbeelding kiezen uit de app-pictogrammen van een mobiele repository](../../screenshots/profile-avatar-repo.webp)

Wat het niet kan: het biedt alleen afbeeldingen aan die de repository als
bestanden bevat (PNG, JPEG, WebP, SVG en dergelijke), geen pictogrammen die bij
het bouwen ontstaan; en het houdt de repository niet bij — een nieuw pictogram
daar kies je opnieuw met de hand.

**Een commit bevat nooit een afbeelding.** Alleen een naam en een e-mailadres. GitHub
en GitLab tonen je accountfoto bij een commit waarvan het e-mailadres bij je account
hoort. Wil je je echte adres niet publiceren, dan biedt de git-identiteit van het
profiel na het koppelen **Mijn GitHub-noreply-adres gebruiken** — een adres dat de
dienst privé houdt en dat je commits toch aan jou koppelt.

Dit geldt alleen voor je eigen profielen. Alle andere auteurs houden de afbeelding van
hun commit-e-mailadres, zoals hierboven beschreven. Een gekozen afbeelding heeft, net
als een Gravatar-foto, geen uitdrukking: het gezicht dat op de repository reageert is het automatische.

## De opzoekingen uitzetten

Twee schakelaars, allebei in **Instellingen → Graaf → Inhoud van rijen**:

- **Avatars tonen** is de hoofdschakelaar. Uit betekent geen verzoek aan
  `gravatar.com` of aan GitHub om een plaatje, nooit — niet uitgesteld, niet
  gecachet-en-opnieuw-geprobeerd —, en avatars verschijnen nog steeds, allemaal
  lokaal gegenereerd.
- **GitHub-profielfoto’s gebruiken** (standaard aan) zet alleen de GitHub-bron uit:
  noreply-adressen gaan terug naar Gravatar, en de API wordt nooit naar auteurs
  gevraagd. Gravatar blijft werken.

Het zijn dus privacyschakelaars, geen ‘plaatjes verbergen’-schakelaars. Er is geen
instelling die avatars helemaal weghaalt.

### Wat waarheen gaat

| Verzonden | Naar | Wanneer |
|---|---|---|
| SHA-256 van het e-mailadres | `gravatar.com` | Elke auteur met een e-mailadres, tenzij Avatars tonen uit staat. |
| De account-id of login in een noreply-adres | `avatars.githubusercontent.com` / `github.com` | Een noreply-auteur, tenzij een van beide schakelaars uit staat. Geen token. |
| Eigenaar/naam van de repository, een commit-sha en het e-mailadres van de auteur | De eigen GitHub-server van de repository — `api.github.com` voor een repository op github.com, de Enterprise Server zelf voor een die daar gehost wordt | Een auteur zonder Gravatar, in een repository op een GitHub waarvoor je profiel een token heeft. Met het token van die server en geen ander. |
| Het token van je profiel | De eigen server ervan (`GET /user`) | Eén keer per sessie en account, voor je eigen plaatje in de titelbalk — opnieuw nadat je een ander account koppelt. |

Een token wordt alleen verstuurd naar de server waarvoor het is opgeslagen: een
github.com-token gaat nooit naar een Enterprise Server, het token van een
Enterprise Server gaat nooit naar github.com, en een repository op een andere host
verstuurt niets. Zonder token is er helemaal geen API-aanroep — anonieme clients
krijgen 60 verzoeken per uur, die één graaf in één keer scrollen zou opmaken. Er
gaat niets naar welke andere derde partij dan ook.

## De grenzen

- **Een Gravatar-opzoeking vertelt gravatar.com dat dit e-mailadres bekeken is.** De
  hash is geen geheim: wie een kandidaat-adres heeft, kan het hashen en vergelijken.
  Is de auteurslijst van een repository iets wat je liever niet aan een derde
  geeft, zet de opzoeking dan uit voordat je hem opent.
- **Alleen GitHub, van de hosts.** Afbeeldingen die naar GitLab, Bitbucket, Azure
  DevOps of Forgejo zijn geüpload, worden voor commit-auteurs niet gelezen.
- **GitHub heeft het e-mailadres op het account nodig.** De API vindt een auteur
  alleen via een e-mailadres dat aan zijn GitHub-account is toegevoegd en
  geverifieerd. Een commit met een adres waarvoor dat niet geldt — een werkadres,
  een typfout, de standaard van een machine — krijgt Gravatar of het gegenereerde
  gezicht, en dat geldt ook voor elke auteur in een repository zonder
  GitHub-remote, tenzij het adres een noreply-adres is.
- **Vergrendelde tokens houden GitHub-plaatjes tegen.** Zolang de opslag van de
  sleutelhanger nog versleuteld is, wachten auteurs zonder noreply-adres en je
  plaatje in de titelbalk op de eerste ontgrendeling — zelfs met een login op de
  machine, als er ook maar iets in de sleutelhanger is opgeslagen. Hierboven staat
  waarom.
- **Een GitHub-plaatje kan de standaard van GitHub zijn.** Een account dat nooit een
  foto uploadde, heeft het gegenereerde patroon van GitHub, en dat zie je.
- **Noreply-adressen van Enterprise Servers worden niet ontleed.** GitHub
  documenteert er geen formaat voor, dus gaan ze via de API zoals elk ander adres.
- **De API leest de `origin` van de repository** (of de eerste remote). Een fork
  waarvan de `origin` jouw kopie is, vindt de auteurs die jouw kopie heeft.
- **Geen overschrijvingen.** Je kunt geen gekozen afbeelding aan een auteur
  vastpinnen, en de gegenereerde stijl niet verwisselen. De avatar is een functie
  van het e-mailadres en van niets anders.
- **Een foto heeft geen uitdrukking.** Heeft het e-mailadres van je profiel een
  Gravatar, of is je profiel gekoppeld aan een GitHub-account, dan toont de
  titelbalk de foto en geen gezicht — een foto kan geen gezicht naar je trekken.
  Zet de opzoekingen uit als je liever de expressieve blob hebt.
- **Het gezicht volgt alleen de actieve repository.** Op een tab die geen
  repository is, valt er niets om op te reageren, dus blijft het neutraal.
- **Eén lezing tegelijk.** Het gezicht toont het ene ergste dat het vond, dus een
  repository kan op meerdere manieren rommelig zijn en toch één uitdrukking dragen.
  Het is geen statuslijst — dat is het werk van de statusbalk en de tooltip.
- **Klein is klein.** In de auteurskolom van de graaf is de avatar 16px, wat kleur
  en silhouet draagt maar geen detail. Commitdetails tekent de auteur op 38px, en
  daar zie je het gezicht echt.

**Zie ook:** [Thema's & vormgeving](themes.md) · [De commitgraaf](graph.md) ·
[Auteursattributen](attributes.md) · [Profielen](profiles.md)
