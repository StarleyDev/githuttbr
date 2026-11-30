---
title: Exécutions CI
category: Synchronisation et multi-dépôts
order: 59
summary: Suivez GitHub Actions, les pipelines GitLab, Azure Pipelines et Forgejo Actions depuis l’application — les exécutions à gauche, à droite les jobs de l’exécution choisie et son log étape par étape, avec relancer, annuler et déclencher un workflow.
keywords: exécutions ci ci runs actions workflow pipeline build github actions gitlab pipelines azure pipelines forgejo actions jobs étapes steps logs journal log ci log du job log de build trace console rechercher erreurs avertissements suivi en direct live tail journal brut raw logs télécharger code de sortie exit code relancer rerun re-run annuler cancel dispatch déclencher workflow_dispatch badge statut graphe
source: 1c90467284add1a1d2fd0673fa3e0f9db4088745
---

# Exécutions CI

Vous avez poussé, et maintenant vous attendez : passer au navigateur, retrouver
le dépôt, ouvrir Actions, trouver votre exécution, ouvrir le job passé au rouge,
descendre jusqu’à la fin d’un log de dizaines de milliers de lignes.
**Exécutions CI** met cette boucle à côté du code, sur une seule page : les
exécutions du remote à gauche, la plus récente en premier ; à droite
l’exécution que vous avez choisie, ses jobs et le log de celui qui a échoué —
ouvert sur l’étape en échec, avec le test qu’il nomme à un clic de votre
éditeur. Les boutons pour la relancer ou l’arrêter sont dans l’en-tête de
l’exécution.

Elle parle à l’API de l’hébergeur lui-même, avec le jeton que vous avez déjà
donné à GitHuttBr. Rien ne tourne sur votre machine — pour cela, voir
[CI locale](local-ci.md).

![La page Exécutions CI : la barre de filtres, les cartes de workflow et les exécutions à gauche avec celle en échec sélectionnée, ses jobs en bandeau, et le log du job en échec avec la carte de l’étape en échec ouverte sur l’erreur](../../screenshots/ci-runs.webp)

## L’ouvrir

**Outils → Exécutions CI…**, ou *Exécutions CI* dans la palette de commandes
(⌘K). La page s’ouvre dans l’onglet du dépôt, comme le wiki et les insights, et
lit le remote nommé `origin` — ou le premier remote, quand il n’y a pas
d’`origin`.

Elle s’ouvre sur l’exécution en échec la plus récente, sur son job en échec,
avec l’étape en échec ouverte sur sa première erreur — savoir quel test a cassé,
c’est pour cela que vous êtes venu. Sans échec, elle s’ouvre sur l’exécution la
plus récente.

## La barre et la liste

| Partie | Ce que c’est |
|---|---|
| **Filtre** | Restreint les exécutions par titre de commit, SHA, workflow, branche, auteur ou événement ; `#147` trouve l’exécution 147. **×** ou Échap le vide |
| **Toutes · En cours · Réussie · Échoué · Annulée** | Seulement les exécutions dans cet état |
| **Branche** | Les exécutions d’une branche. Ce filtre interroge l’hébergeur, il trouve donc des exécutions de cette branche plus anciennes que les 50 dernières du remote |
| **Workflow · Événement** | Seulement les exécutions d’un workflow, ou seulement celles qu’un push, une pull request, une planification ou un lancement manuel a démarrées |
| **Déclencher un workflow** | Démarre un workflow sur une branche ou un tag — voir plus bas |
| **Workflows** | En haut de la liste, une carte par workflow : son taux de réussite sur ses 10 dernières exécutions terminées (vert à partir de 90 %, ambre à partir de 70 %, rouge en dessous), ces exécutions en carrés colorés — la plus récente à droite —, son temps moyen, et son job le plus lent ou l’issue de sa dernière exécution. Cliquez sur une carte pour poser le filtre Workflow, à nouveau pour l’enlever. La section se replie par son en-tête |
| **Réinitialiser les filtres** | Au-dessus de la liste tant qu’un filtre est actif |
| **Une carte d’exécution** | Son état, le workflow et le numéro d’exécution, sa durée (une exécution en cours compte) ; le titre du commit ; la branche, le SHA court — cliquez pour copier le SHA complet — et un point par job, coloré selon son issue (un job en cours pulse dans la couleur d’accent, un job en file est gris) ; qui l’a lancée, ce qui l’a lancée (avec le numéro de la pull request s’il y en a une) et il y a combien de temps |

↑ et ↓ parcourent la liste. Une carte dessine ses points de job une fois que la
page a lu ses jobs : les cartes à l’écran sont lues à mesure qu’elles entrent
dans la vue, une exécution terminée une seule fois.

## L’exécution sélectionnée

| Partie | Ce que c’est |
|---|---|
| **En-tête** | Le workflow, le numéro d’exécution et l’état ; le titre du commit ; la branche, le commit — 12 caractères, cliquez pour le copier —, qui l’a lancée, ce qui l’a lancée, la pull request (cliquez pour ouvrir sa page), sa durée et quand. Pendant qu’elle tourne : *En cours · étape 3 sur 5* et une barre de progression — l’étape est celle du job en cours ; sur un hébergeur sans étapes (GitLab, Forgejo), elle compte les jobs |
| **Annuler l'exécution** | Tant qu’elle est en file ou en cours. Demande d’abord : les jobs en cours sont interrompus et leur travail est perdu |
| **Relancer les jobs en échec** | Quand elle a échoué ou a été annulée : seuls les jobs qui n’ont pas réussi sont relancés |
| **Tout relancer** | Quand elle est terminée, sur les hébergeurs qui le permettent : chaque job est relancé |
| **Voir le commit** | Le commit dans le graphe du dépôt, sélectionné. Un commit que ce clone n’a pas encore récupéré le signale à la place |
| **Jobs du pipeline** | Les jobs de l’exécution dans l’ordre, en bandeau — état, nom, stage quand l’hébergeur a des stages (GitLab, Azure), durée. Cliquez sur l’un d’eux pour lire son log. La machine qui a exécuté le job sélectionné est à droite, quand l’hébergeur l’indique |

Une exécution sélectionnée s’ouvre sur son job le plus parlant : le premier en
échec, sinon celui en cours, sinon le dernier.

## Le log

Le log du job sélectionné se trouve sous le bandeau, dans les **étapes** du job
— un en-tête par étape avec son état, sa durée et, pour l’étape en échec, le
code de sortie qu’elle a renvoyé (*Code de sortie 1*). Cliquez sur un en-tête
pour ouvrir ou fermer l’étape. L’étape en échec, une étape en cours et la
dernière étape s’ouvrent d’elles-mêmes. Sur un hébergeur sans étapes (GitLab),
les en-têtes sont les sections que le log marque lui-même, s’il y en a.

Chaque étape est une carte à part, celle en échec bordée de rouge. Ses lignes
sont numérotées à partir de 1 — comme les numérote la page de l’hébergeur —, à
côté de l’heure que le runner a apposée sur chacune, à la milliseconde. Les
lignes d’erreur sont teintées de rouge avec un bord rouge, les avertissements
d’ambre, les commandes qu’une étape a exécutées en gras. **Journal brut**
affiche tout le log à plat, sans les étapes, numéroté depuis sa première ligne.

| Dans la barre d’outils | Fait |
|---|---|
| **Rechercher dans le log** | Chaque occurrence, sans tenir compte de la casse, avec *N sur M* ; ↑ ↓, Entrée et Maj+Entrée les parcourent. Une occurrence dans une étape fermée l’ouvre, et chaque en-tête d’étape compte les occurrences qu’elle contient |
| **Première erreur · ligne N** | La première ligne d’erreur de l’étape en échec — ou du log entier quand aucune étape n’a échoué. Sans erreur dans le log, ce n’est qu’une icône grisée |
| **Seulement les lignes d'erreur et d'avertissement** | Masque toutes les autres lignes — dans chaque étape ouverte, ou dans tout le log quand il est brut — en gardant leurs numéros et les en-têtes d’étape |
| **Retour à la ligne** | Les lignes longues reviennent à la ligne au lieu de défiler sur le côté |
| **Copier l'étape** | L’étape que vous lisez, en texte sans couleurs — ou le log entier (**Copier le log**), quand il est brut ou n’a pas d’étapes |
| **Télécharger le log** | Le log tel que l’hébergeur l’a envoyé, horodatages et codes de couleur compris, en `<job>.log` |
| **Suivi en direct** | Pendant que le job tourne : garde la ligne la plus récente en vue |
| **Journal brut** | Tout le log, sans étapes |

Dans une fenêtre étroite, la barre garde tous ses outils : *Première erreur* se
réduit à son icône, puis *Suivi en direct* et *Journal brut* aux leurs — les
infobulles les nomment toujours. La page du job sur le site de l’hébergeur est
à un clic, dans l’en-tête de l’exécution.

Quand le log d’un job en échec nomme des tests en échec (Vitest, Jest, pytest),
ils sont listés au-dessus des étapes : le test, la première ligne de l’erreur et
**chemin:ligne** — cliquez dessus, ou sur *Ouvrir dans l’éditeur*, pour arriver
sur cette ligne. La même lecture que l’[onglet Checks](hosting.md#onglet-checks)
d’une pull request.

Les erreurs et avertissements sont lus dans le texte : les `##[error]` et
`##[warning]` du runner lui-même, les échecs de tests, les lignes `Error:` et
`SomethingError:`, les erreurs de compilation (`error TS…`), `npm ERR!`,
`fatal:` ; et `warning:`, `WARN`, `⚠` et les avis d’obsolescence pour les
avertissements.

### Touches

Elles fonctionnent quand le log a le focus — nulle part ailleurs.

| Touche | Fait |
|---|---|
| **Ctrl+F** (⌘F) | Rechercher dans le log |
| **F3** / **Maj+F3** | Occurrence suivante / précédente |
| **E** | Ligne d’erreur suivante à partir de là où vous êtes ; repart du début |

### Un job encore en cours

![Une exécution en cours sélectionnée : ses jobs qui avancent dans le bandeau, et le log du job en cours avec le Suivi en direct activé](../../screenshots/ci-runs-live.webp)

Le log demande de nouvelles lignes toutes les cinq secondes tant que la fenêtre
est visible, et ses étapes avancent avec lui. **Suivi en direct** garde la ligne
la plus récente en vue et l’étape en cours ouverte. Remontez pour lire et il
s’arrête : un bouton **N nouvelles lignes · aller à la fin** compte ce qui est
arrivé entre-temps et vous y ramène. Atteindre la fin vous-même le réactive.

Sur Azure DevOps, seules les nouvelles lignes sont demandées. GitHub, GitLab et
Forgejo ne savent fournir que le log complet, qui est donc téléchargé de nouveau
— mais seules les nouvelles lignes sont lues et seules les lignes visibles sont
dessinées.

### Pourquoi il reste rapide

Seules les rangées à l’écran sont dessinées, et les couleurs de chaque ligne
sont calculées au moment où elle est dessinée — jamais pour le log entier. Un
en-tête d’étape est une rangée comme une ligne, donc fermer une étape de 40 000
lignes coûte une rangée et l’ouvrir coûte un écran. Un log de 50 000 lignes
s’ouvre, défile, se recherche et se ferme comme un court. Rien dans le log ne
tourne sur une horloge : les seules choses qui avancent chaque seconde sont les
durées de ce qui tourne encore.

## À quelle fréquence elle interroge

Tant que quelque chose sur la page est en file ou en cours, la liste interroge
à nouveau l’hébergeur toutes les 15 secondes, et avec elle les jobs de
l’exécution sélectionnée et des exécutions en cours visibles. Quand deux minutes
de réponses n’apportent rien de nouveau — une exécution qui attend
l’approbation d’un déploiement, par exemple —, elle ralentit à une fois par
minute, et accélère de nouveau dès que quelque chose bouge. Une liste où tout
est terminé ne demande rien jusqu’à ce que vous cliquiez sur actualiser, et rien
n’est demandé tant que la fenêtre est masquée.

Une exécution que l’hébergeur envoie sans titre — tout pipeline GitLab, un build
Azure planifié — prend le nom du sujet de son commit quand le commit est dans
le graphe, lu dans votre dépôt local sans coût ; sinon celui de son workflow.

## Déclencher un workflow

Choisissez le workflow et une branche ou un tag — la liste contient les
branches locales et distantes du dépôt et ses tags — et cliquez sur **Lancer le
workflow** ; il démarre comme si cette ref avait été poussée, et apparaît dans
la liste quelques secondes plus tard. Seul est demandé ce que l’API de chaque
hébergeur accepte — le workflow et la ref.

Ce que chaque hébergeur permet :

| Hébergeur | Liste et jobs | Étapes | Log | Tout relancer | Relancer les échecs | Annuler | Déclencher |
|---|---|---|---|---|---|---|---|
| **GitHub** (et Enterprise Server) | ✓ | ✓ | ✓ une fois le job terminé | ✓ | ✓ | ✓ | ✓ — le workflow a besoin d’un déclencheur `workflow_dispatch` |
| **GitLab** (et auto-hébergé) | ✓ — pipelines, jobs par stage | — | ✓ | — | ✓ (*Retry*) | ✓ | ✓ — exécute `.gitlab-ci.yml` sur la ref |
| **Azure DevOps** | ✓ — builds, jobs par stage | ✓ (tâches) | ✓ pendant qu’il tourne | — | ✓ | ✓ | ✓ — toute définition de build du dépôt |
| **Forgejo / Gitea** | ✓ sur les serveurs dotés de l’API des exécutions Actions | ✓ | ✓ une fois le job terminé, si le serveur le fournit à un jeton | — | — | — | — |
| **Bitbucket** | — | | | | | | |

## Badges dans le graphe

La même CI apparaît sous forme d’un petit badge à côté de chaque commit dans le
graphe : vert, rouge, ou une horloge pendant qu’elle tourne. Survolez-le pour
les jobs ; cliquez pour la page de l’hébergeur. Les badges viennent de :

| Hébergeur | Source |
|---|---|
| GitHub | Les check runs du commit — toute CI qui rapporte à GitHub, pas seulement Actions |
| GitLab | Les statuts du commit, qui incluent chaque job du pipeline. Un job manuel (un déploiement, par exemple) ne laisse pas le badge bloqué sur l’horloge |
| Azure DevOps | Les 100 builds les plus récents du dépôt, associés par commit |
| Forgejo / Gitea | Le statut combiné du commit — Forgejo Actions et toute CI externe |
| Bitbucket Data Center | Les statuts de build du commit |

Chaque réponse est mémorisée — y compris « pas de CI ici » — et un commit n’est
réinterrogé que lorsque sa réponse a pu changer : toutes les 45 secondes pendant
qu’il tourne, toutes les 10 minutes une fois terminé, et de moins en moins
souvent pour un commit qui n’a jamais eu de CI. Cela garde un graphe chargé dans
le quota horaire de l’hébergeur.

## Limites

- **Trois choix délibérés.** Les tests en échec sont listés au-dessus des
  étapes, parce que le fichier et la ligne à un clic de l’éditeur sont la raison
  pour laquelle on ouvre une exécution en échec. *Première erreur*, erreurs
  seulement, retour à la ligne, copier et *Télécharger le log* sont dans la barre
  d’outils du log, à côté de la recherche. *Déclencher un workflow* ne demande que
  le workflow et la ref : un OS de runner ou un interrupteur de cache n’est pas un
  paramètre que le dispatch de chaque hébergeur accepte — un workflow qui en
  veut un le déclare comme entrée, chez l’hébergeur.
- **Les cartes de workflow ne connaissent que les exécutions listées par la
  page** — les 50 dernières, du filtre de branche en vigueur — et nomment un job
  le plus lent une fois que la page a lu les jobs d’une exécution terminée.
- **La liste contient les 50 dernières exécutions.** Les filtres d’état, de
  workflow et d’événement restreignent celles-là ; seul le filtre de branche en
  demande davantage à l’hébergeur.
- **GitHub et Forgejo ne fournissent le log d’un job qu’une fois celui-ci
  terminé.** Tant qu’un tel job tourne, ses étapes avancent dans les en-têtes du
  log et la page indique que le log n’est pas encore disponible ; il se charge dès
  que l’hébergeur le sert.
- **Jusqu’à 64 Mo de log.** Un job qui a écrit davantage montre ses 64 derniers
  Mo et le signale au-dessus du log — c’est à la fin que se trouve un échec.
- **Les étapes sont associées au log par les marqueurs du runner.** GitHub
  écrit la commande de chaque étape, pas son nom, donc les étapes prennent ces
  ouvertures dans l’ordre ; un workflow inhabituel (une action composite avec ses
  propres groupes) peut les décaler. Azure écrit le nom de la tâche et
  correspond exactement. GitLab ne signale pas d’étapes.
- **Le code de sortie est lu dans les lignes d’erreur de l’étape** (« exit code
  1 », « exited with code '1' »). Une étape qui a échoué sans en écrire un
  affiche *Échoué* à la place.
- **Le test en échec est lu dans le texte du log.** Vitest, Jest et pytest sont
  reconnus ; tout autre runner, une erreur de build ou un log tronqué n’affiche
  que le log. Un chemin que le runner a écrit hors du checkout ne peut pas être
  ouvert.
- **Les couleurs sont calculées ligne par ligne.** Une couleur qu’un outil a
  ouverte sur une ligne et fermée sur une autre n’apparaît que sur la première ;
  presque tous les runners réinitialisent chaque ligne, donc cela se voit
  rarement.
- **Le retour à la ligne suppose un texte à chasse fixe.** Une ligne pleine de
  caractères larges (emoji, CJK) peut revenir à la ligne un peu avant le bord.
  Sans retour à la ligne, les lignes longues défilent sur le côté tandis que les
  en-têtes d’étape restent en place.
- **Les numéros de PR dépendent de ce que dit l’hébergeur.** GitHub indique la
  pull request seulement pour les exécutions du même dépôt, pas d’un fork ;
  GitLab l’indique pour les pipelines de merge request et Azure pour les builds
  de PR. Les exécutions Forgejo ne portent pas de lien.
- **Le nom du runner vient de l’hébergeur** — le runner de GitHub, la
  description du runner de GitLab, l’agent d’Azure. Les serveurs Forgejo qui ne
  le signalent pas n’en affichent aucun.
- **Le jeton doit avoir accès à la CI.** Un jeton GitHub à granularité fine a
  besoin de *Actions: read* pour lister et de *Actions: write* pour relancer,
  annuler ou déclencher ; un jeton classique a besoin de `repo`. Un jeton GitLab a
  besoin de `read_api` pour lister et de `api` pour les boutons. Un jeton Azure a
  besoin de *Build: read* (et de *Build: read & execute* pour les boutons) ; sans
  lui, la page et les badges restent vides au lieu d’échouer.
- **Les badges Azure ne remontent qu’à 100 builds.** Un commit plus ancien n’a
  pas de badge, même si la page Exécutions CI liste encore son build.
- **La relance d’Azure est « réessayer les échecs ».** Elle fonctionne sur les
  pipelines YAML avec stages ; un pipeline classique peut la refuser, et la page
  affiche la réponse de l’hébergeur.
- **Déclencher un workflow ne demande pas ses entrées.** Un workflow GitHub ou un
  pipeline GitLab avec des entrées obligatoires sans valeur par défaut est refusé
  par l’hébergeur, avec son propre message.
- **Forgejo est en lecture seule, et seulement sur les serveurs récents.** Les
  serveurs Forgejo et Gitea plus anciens n’ont pas d’API pour lister les
  exécutions ; la page dit que l’hébergeur n’est pas pris en charge, et les badges
  du graphe fonctionnent toujours grâce aux statuts de commit. Un dépôt que le
  jeton ne peut pas voir apparaît comme une erreur d’accès, pas comme « non pris
  en charge ».
- **Bitbucket n’a pas de page d’exécutions.** Sur Data Center, la CI est un
  système extérieur (Jenkins, Bamboo…) qui ne rapporte qu’un statut — ce statut
  est le badge du graphe. Les Pipelines de bitbucket.org ne sont pas pris en
  charge.
- **Un seul remote.** La page lit `origin` ; les exécutions sur l’autre remote
  d’un fork ne sont pas listées.

**Voir aussi :** [CI locale](local-ci.md) · [Hébergement et pull requests](hosting.md)
