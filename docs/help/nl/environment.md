---
title: Omgevingscontrole
category: Begin hier
order: 6
summary: Waar GitHuttBr buiten de eigen installatie op leunt — git, LFS, de native terminal, de credential helper van git, de GitHub CLI en bestandsbewaking — op één plek gecontroleerd.
keywords: git niet gevonden spawn git ENOENT git installeren windows winget omgeving environment dokter diagnose controle git versie lfs node-pty terminal basis-shell credential helper store gh github cli scopes workflow inotify max_user_watches
source: d45b33690e6b180682456ffe9692a40c623d7064
---

# Omgevingscontrole

Sommige fouten hebben helemaal niets met de repository te maken. Ze komen van de
machine: een git die te oud is voor aanmelden via profielen, een terminal die
stilletjes terugviel naar de basismodus, een aanmelding van de GitHub CLI die
geen workflowbestanden mag pushen. Elk daarvan duikt later op als een vage fout,
midden in iets anders. **Instellingen → Omgeving** (ook *Settings: Environment*
in het opdrachtenpalet) controleert ze vooraf.

De [repository-dokter](repo-settings.md) beantwoordt een andere vraag: of *deze
repository* hier kan bouwen, volgens wat zijn `.githuttbr.json` vraagt. De
omgevingscontrole gaat over de app zelf en is voor elke repository hetzelfde.

![Omgevingscontroles in Instellingen](../../screenshots/settings-environment.webp)

## Als git ontbreekt

GitHuttBr gebruikt de git die op je computer is geïnstalleerd en brengt er zelf
geen mee. Zonder git in `PATH` mislukt elke actie, en de ruwe fout,
`spawn git ENOENT`, zegt niet waarom. Daarom zoekt de app bij elke start naar git.
Vindt ze er geen, dan meldt een rode balk bovenaan het venster dat. Die biedt het
installatiecommando aan waar het platform een voor de hand liggend heeft
(`winget install --id Git.Git -e` op Windows, `xcode-select --install` op macOS),
de knop **Git downloaden**, die de downloadpagina van git opent, en **Omgeving**,
die deze pagina opent. Een fout die toch in een melding terechtkomt, wordt op
dezelfde manier uitgelegd.

![De balk bovenaan als git niet wordt gevonden, op Windows](../../screenshots/git-missing.webp)

Een repository waarvan de map weg is — verplaatst, hernoemd, verwijderd of op een
schijf die niet is aangesloten — mislukt met dezelfde ruwe fout. GitHuttBr
controleert eerst de map en zegt dat dan, zodat niemand git opnieuw installeert
voor een ontbrekende map.

Op Windows zijn de meest voorkomende oorzaken:

- Git for Windows is nooit geïnstalleerd. GitHub Desktop gebruikt bijvoorbeeld een
  eigen kopie van git die andere programma’s niet zien.
- In het installatieprogramma is *Use Git from Git Bash only* gekozen. GitHuttBr
  vindt git dan nog steeds in de installatiemap (zie hieronder), maar andere
  programma’s niet. Voer het installatieprogramma opnieuw uit en kies de optie die
  git op de opdrachtregel zet, ook voor software van derden (*Git from the command
  line and also from 3rd-party software*), om dat op te lossen.
- Git is geïnstalleerd terwijl GitHuttBr al open was.

Een Windows-programma houdt het `PATH` waarmee het is gestart. Druk na het
installeren van git dus op **Opnieuw controleren** in de balk — opnieuw starten is
niet nodig. GitHuttBr leest het huidige `PATH` opnieuw uit het register en kijkt
ook in de mappen die de Git-installatieprogramma’s gebruiken
(`Program Files\Git\cmd`, `AppData\Local\Programs\Git\cmd`, de `shims` van Scoop),
wat ook de installatie *Git Bash only* dekt. Zodra git opduikt, laden de open
repository’s opnieuw. Mislukt er in de tussentijd een actie omdat git ontbreekt,
dan doet de app dezelfde zoektocht zelf: een leesactie herhaalt ze één keer, een
schrijfactie laat ze aan jou over om opnieuw uit te voeren.

Op macOS en Linux vindt **Opnieuw controleren** git alleen in een map die bij het
starten al in `PATH` stond, en daar zetten Homebrew en de pakketbeheerder van het
systeem het neer. Staat het ergens anders, start de app dan opnieuw. Voer
`where git` (Windows) of `command -v git` (macOS, Linux) uit in een nieuwe
terminal om te zien welke git het systeem vindt.

## Wat er gecontroleerd wordt

| Rij | Groen betekent | Geel of rood betekent |
|-----|----------------|-----------------------|
| **Git** | git 2.31 of nieuwer staat in het `PATH` | Ouder dan 2.31: het account van een [profiel](profiles.md) kan zich niet aanmelden voor fetch en push. Ontbreekt: niets werkt tot git geïnstalleerd is |
| **Git LFS** | `git lfs` is geïnstalleerd | Niet geïnstalleerd. Alleen repositories die bestanden in LFS bewaren hebben het nodig |
| **Terminal** | De native terminal is geladen | De [terminal](terminal.md) draait in basismodus: geen kleuren, geen formaat wijzigen, geen schermvullende programma's |
| **Credential helper** | git heeft een helper voor HTTPS-wachtwoorden — globaal of voor bepaalde hosts (wat `gh auth setup-git` instelt) | Geen helper, dus git buiten GitHuttBr vraagt elke keer. Of `store`, dat ze als platte tekst bewaart. Zie [Credential helper](credentials.md) |
| **GitHub CLI** | `gh` is aangemeld met de scope `workflow` | Aangemeld zonder: GitHub weigert elke push die `.github/workflows` wijzigt |
| **Bestandsbewaking** (Linux) | De inotify-limiet is minstens 65.536 | Een lagere limiet raakt op met een paar grote open repositories, en nieuwe mappen verversen de status niet meer |

Een rij die niet van toepassing is, valt weg: de GitHub CLI als die niet
geïnstalleerd of niet aangemeld is, en bestandsbewaking op macOS en Windows.

## Oplossen wat ze vindt

Waar een oplossing bestaat, toont de rij die als commando met een kopieerknop.
Zo voegt `gh auth refresh -h github.com -s workflow` de ontbrekende scope toe, en
verhoogt een `sysctl`-regel de inotify-limiet. **De pagina voert zelf nooit iets
uit.** Sommige oplossingen hebben `sudo` nodig of wijzigen globale configuratie,
en die lees je zelf voordat je ze uitvoert. Druk daarna op **Opnieuw
controleren**.

## Grenzen

- Ze controleert wat de app vanuit haar eigen proces ziet. Een shellprofiel dat
  het `PATH` alleen in je terminal wijzigt, kan de twee laten verschillen.
- De rij van de GitHub CLI toont de eigen aanmelding van `gh`, niet de accounts
  die onder **Instellingen → Gekoppelde accounts** gekoppeld zijn. Dat zijn aparte
  aanmeldingen. Een ontbrekende `workflow`-scope daar merk je in plaats daarvan als
  een geweigerde push.
- Ze meldt wat geïnstalleerd is. Ze installeert of werkt niets bij.
- Buiten `PATH` zoekt ze git alleen in de standaard installatiemappen. De eigen
  kopie van GitHub Desktop en draagbare installaties worden pas gevonden als hun
  map in `PATH` staat.
