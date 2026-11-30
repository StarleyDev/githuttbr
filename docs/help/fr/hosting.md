---
title: Hébergement et pull requests
category: Synchronisation et multi-dépôts
order: 56
summary: Créer des pull requests partout ; les relire et les fusionner sur GitHub et GitLab.
keywords: fermer la pull request rouvrir abandonner refuser brouillon prête pour la relecture repasser en brouillon relecteurs assignés labels demander une relecture close pull request reopen abandon decline draft ready for review mark ready move to draft pull request PR merge request reviewers assignees labels request review GitHub GitLab Bitbucket Azure DevOps revue review approuver approve fusionner merge tickets issues GitHub Enterprise Server GHES self-hosted on-premises autogéré auto-hébergé self-managed serveurs GitLab plusieurs instances GitLab Data Center Stash HTTP access token
source: eac4cc7ddcc7022edd096f72429e98fe52fc9b31
---

# Hébergement et pull requests

## Créer

Créez une pull request (ou merge request) sans quitter l'application : listes
déroulantes de branches, titre et corps préremplis depuis les commits de la
branche, une bascule brouillon, et les personnes et étiquettes avec lesquelles
elle doit arriver. Avant que vous cliquiez sur **Créer la PR**, la boîte de
dialogue vous dit aussi ce que la pull request va apporter et si elle fusionne
proprement, pour qu’une mauvaise cible ou un rebase oublié se voie ici plutôt
que sur l’hébergeur.

![Création d’une pull request : la carte des branches avec 4 commits, 4 fichiers et aucun conflit, un titre feat, un relecteur, un assigné et deux étiquettes](../../screenshots/create-pr.webp)

### Ce que montre la boîte de dialogue

| Partie | Ce qu’elle vous dit |
|---|---|
| **En-tête** | Le dépôt et l’hébergeur où part la demande (GitHub, GitLab, Bitbucket, Azure DevOps, Forgejo) |
| **De → Vers** | Les deux branches, chacune avec une icône : une branche pour celle que vous avez ici, un nuage pour celle qui n’est que sur le distant |
| **Ce qui entre** | Combien de commits et de fichiers, les lignes ajoutées et retirées, et **Aucun conflit avec main** ou **Conflits avec main** (survolez pour voir les fichiers). **Voir les commits** déplie leurs sujets sur place |
| **Ligne de la source** | Où en est la source sur le distant — voir le tableau ci-dessous |
| **Titre** | Le type Conventional Commits en pastille colorée, aux mêmes couleurs que la liste des pull requests, et un compteur de caractères rapporté à 72 |
| **Description** | L’éditeur Markdown, avec **Brouillon IA** à côté de son libellé. L’écriture démarre sur une dizaine de lignes et son bord inférieur se tire pour l’agrandir ; l’aperçu démarre à la même hauteur et défile à l’intérieur, si bien qu’une longue description n’étire jamais la boîte de dialogue |
| **Relecteurs, Assignés, Labels** | Une ligne chacun dans une seule carte : les choix en pastilles, puis **+ ajouter** pour en taper et en choisir d’autres |
| **Options** | **Créer en brouillon** et **Ouvrir dans le navigateur après la création**, côte à côte |

Les comptes viennent de la même comparaison que celle du préremplissage, et la
vérification des conflits est celle qu’exécute le [Radar de conflits](conflict-radar.md) :
git fusionne les deux branches en mémoire et indique quels fichiers
entreraient en conflit, sans toucher à votre copie de travail, à votre index ni
à aucune branche.

*Limites :* la vérification des conflits travaille avec ce que cet ordinateur
possède : votre copie de la source, et la cible telle que récupérée au dernier
fetch. Un conflit que l’hébergeur voit avec des commits que vous n’avez pas
récupérés n’apparaît pas ici. Avec un git antérieur à 2.38 (sans
`merge-tree --write-tree`), la vérification se tait plutôt que de deviner. Quand
la cible contient déjà toute la source, la ligne indique **Déjà dans main** — la
pull request n’a rien à apporter. Le 72 du compteur est l’endroit où les listes
et les notifications commencent à couper les titres ; au-delà il passe à
l’ambre, mais ne vous empêche jamais de créer.

### Quelles branches choisir

Une pull request s’ouvre entre branches de l’hébergeur, donc les deux listes
montrent toutes les branches : les locales et — avec une icône de nuage — celles
qui n’existent que sur le distant où la pull request est ouverte. Sous la
source, une ligne dit où elle en est :

| La source est… | Ce que fait la boîte de dialogue |
|---|---|
| **Ici et là-bas, à jour** | *À jour avec origin.* — rien à faire |
| **Seulement sur le distant** | Rien à faire : la pull request s’ouvre depuis là-bas, et le préremplissage lit la copie du distant. **La récupérer ici aussi** en crée une branche locale, sans basculer dessus |
| **Seulement sur cet ordinateur** | **Créer la PR** attend : l’hébergeur n’a rien d’où l’ouvrir. **Pousser vers origin** l’envoie, et la ligne disparaît |
| **Ici et là-bas, avec des commits non poussés** | Un avertissement avec le nombre — la pull request ne montre que ce qui est sur le distant — et le même **Pousser vers origin** |

Les branches distantes sont celles qu’a apportées le dernier fetch : une branche
poussée depuis une autre machine entre-temps apparaît après un fetch.

### Ce que compte le préremplissage

Le titre, le corps et **Brouillon IA** décrivent ce que l’hébergeur affichera
comme modifications de la pull request — ils sont donc mesurés comme
l’hébergeur les mesure : par rapport à la copie **du distant** de la branche
cible (`origin/main`), pas à votre `main` locale. Cela compte après un
`git pull origin main` sur une branche de fonctionnalité : le merge fait entrer le
travail amont tandis que votre `main` locale reste où elle était, et une
comparaison avec la branche locale listerait chaque commit amont comme s’il
était le vôtre.

- À l’ouverture, la boîte de dialogue récupère cette seule branche depuis le
  distant — discrètement, sans demande de mot de passe et avec un délai court —
  pour que la comparaison soit à jour.
- Seuls vos propres commits sont listés. Les commits de merge sont écartés, de
  même que tout ce que la cible du distant contient déjà.
- Le diff que lit l’IA, ce sont les changements de la branche depuis qu’elle
  s’est séparée de la cible distante (`git diff origin/main...feature`).
- Le distant est celui sur lequel la boîte de dialogue crée la PR ; à défaut, le
  distant amont de la branche source, sinon `origin`.

*Limites :* hors ligne, ou quand le distant refuse le fetch, la comparaison
utilise le dernier `origin/main` récupéré et une petite note sous les sélecteurs
de branche le signale — si l’amont a bougé depuis, la liste peut contenir des
commits que l’hébergeur n’afficherait pas. Quand le distant n’a pas du tout
cette branche, la branche locale la remplace, avec une note aussi. Le fetch met
à jour `origin/<cible>` et rien d’autre ; vos branches locales ne bougent jamais.
La pull request elle-même n’est touchée dans aucun cas — l’hébergeur calcule ses
propres commits.

### Après avoir cliqué sur Créer

La nouvelle pull request apparaît dans l’app : la section **PULL REQUESTS** de la
barre latérale se rafraîchit aussitôt, et un message — *PR #12 créée. Suivez-la
dans PULL REQUESTS, dans la barre latérale.* — porte un lien **Voir dans l’app**
qui l’ouvre sur sa propre page, celle qu’ouvre un clic dans la liste (voir
[Relire](#relire--github-et-gitlab) pour ce que chaque hébergeur y montre).

Le navigateur reste fermé, sauf si vous le demandez. Cochez **Ouvrir dans le
navigateur après la création** et la page de la nouvelle demande sur
l’hébergeur s’ouvre aussi, comme avant l’existence de cette option. Le choix est
retenu sur cet ordinateur pour la pull request suivante ; il est décoché au
départ.

**Ouvrir dans le navigateur**, en bas à gauche, c’est autre chose : rien n’est
créé ici, et la page *compare* de l’hébergeur s’ouvre avec les deux branches
renseignées.

*Limites :* la section liste les pull requests d’`origin`. Si la boîte de
dialogue a été ouverte pour un autre distant, **Voir dans l’app** ouvre quand même
la nouvelle demande, mais la section ne la liste pas. Le message avec le lien
s’efface au bout de quelques secondes ; la demande est alors à un clic, dans la
section (origin) ou sur l’hébergeur.

### Relecteurs, assignés et labels

Une pull request ouverte sans relecteurs attend que quelqu’un la remarque ; une
pull request sans labels échappe au tri dont l’équipe dépend. La boîte de
dialogue les demande donc d’emblée, sous forme de sélecteurs : tapez une partie
d’un identifiant, d’un nom ou d’un label, ouvrez la liste avec ↓ (ou Entrée),
choisissez avec ↑/↓ et Entrée (ou la souris), et chaque choix devient une puce
que × — ou Retour arrière dans un champ vide — retire. Entrée n’ajoute jamais une
ligne que vous ne voyez pas : liste fermée, elle ne fait que l’ouvrir, et tant
qu’une méthode de saisie (japonais, chinois, coréen) compose, les touches sont à
elle. Tab passe au champ suivant et ferme la liste. Les labels montrent leur
couleur, les personnes leur photo quand l’hébergeur en fournit une.

Le texte resté dans un champ quand vous cliquez sur **Créer** n’est pas jeté. S’il
nomme exactement une ligne de la liste (un identifiant ou un label, sans tenir
compte de la casse), cette ligne est ajoutée ; si le champ accepte la saisie
libre (un nouveau label, ou un identifiant quand la liste n’a pas pu être lue),
le texte est ajouté tel quel. Un champ qui n’accepte que les lignes de la liste
n’a rien à ajouter : le texte sans correspondance y est abandonné plutôt que de
bloquer la création. Un identifiant peut être tapé avec son `@` — `@ana` est
envoyé comme `ana`.

Les trois sont facultatifs. Laissez-les vides et la demande est exactement celle
que l’app a toujours envoyée. Les choix sont lus à l’ouverture de la boîte de
dialogue — une petite ligne *Chargement…* s’affiche entre-temps — et gardés
quelques minutes, pour qu’une réouverture ne réinterroge pas l’hébergeur. Cette
mémoire est par compte : changez de profil, ou de jeton, et les listes sont
relues. Si cela arrive pendant que la boîte de dialogue est ouverte, les choix
déjà faits sont effacés aussi — des personnes et labels pris dans les listes
d’un compte ne sont jamais envoyés sous un autre.

Lire les choix ne touche jamais à vos identifiants enregistrés. Si le jeton ne
peut pas lire une liste — un PAT Azure DevOps avec la seule portée Code, par
exemple, qui ne peut pas lire les équipes —, ce champ le dit et le reste de la
boîte de dialogue fonctionne comme avant ; l’identifiant git enregistré
qu’utilisent la pull request et vos push reste intact.

Il en va de même après la création. Seule la création elle-même peut remplacer un
identifiant git enregistré que l’hébergeur a refusé (et une seule fois) ; les
appels qui suivent — labels Azure DevOps, relecteurs, assignés et labels GitHub —
utilisent l’identifiant avec lequel la création a réussi et ne retirent jamais un
identifiant enregistré. Un label qu’Azure DevOps refuse parce que votre compte ne
peut pas créer de définitions de tag coûte les labels, rien de plus.

Un distant sur un Bitbucket Data Center dont l’app ne peut pas lire le chemin
comme un dépôt (`<server>/scm/PROJECT/repo.git`) est refusé avec un message qui le
dit. Il ne se rabat jamais sur bitbucket.org, si bien que le jeton du Data Center
n’y est jamais envoyé.

Chaque hébergeur accepte un ensemble différent, et la boîte de dialogue ne montre
que les champs que l’hébergeur du dépôt prend en charge :

| Hébergeur | Relecteurs | Assignés | Labels | Les choix viennent de |
|---|---|---|---|---|
| **GitHub**, GitHub Enterprise Server | ✓ | ✓ | ✓ | Les utilisateurs assignables du dépôt ; ses labels, ou un nouveau tapé |
| **GitLab**, gitlab.com et autogéré | ✓ | ✓ | ✓ | Les membres du projet, membres hérités compris ; ses labels, ou un nouveau tapé |
| **Azure DevOps** | ✓ | — | ✓ | Les équipes du projet et leurs membres ; les labels se tapent librement |
| **Bitbucket** (bitbucket.org) | ✓ | — | — | Les membres du workspace, sinon les relecteurs par défaut du dépôt |
| **Bitbucket Data Center** | ✓ | — | — | Les utilisateurs qui peuvent lire le dépôt |
| **Forgejo** | — | — | — | Aucun champ n’est affiché |

Comment chacun les applique :

- **GitHub** ouvre d’abord la pull request, puis demande les relectures, ajoute
  les assignés et applique les labels — trois appels après la création.
- **GitLab**, les relecteurs d’**Azure DevOps** et les deux **Bitbucket** les
  envoient avec la création elle-même. Les labels Azure suivent, un appel chacun.
- Si **Azure DevOps** ou l’un des **Bitbucket** refuse la création à cause de ses
  relecteurs — quelqu’un sans accès, l’auteur, un compte supprimé depuis —, l’app
  crée la pull request une fois de plus sans eux et vous dit que les relecteurs
  n’ont pas été définis. Elle ne réessaie qu’après une réponse de validation (400
  ou 409, ou le 404 du Data Center pour un nom d’utilisateur qu’il ne connaît
  pas) qui signifie que rien n’a été créé, si bien qu’une pull request n’est
  jamais ouverte deux fois ; un échec de connexion, une erreur serveur ou une
  connexion perdue sont signalés tels quels, et un refus que l’hébergeur impute à
  un autre champ (bitbucket.org) ou à une autre cause (une pull request en double
  sur le Data Center) n’est pas réessayé.

*Limites :*

- **Vous n’êtes pas proposé comme votre propre relecteur** sur GitHub ni sur
  Bitbucket : tous deux refusent l’auteur. GitLab et Azure DevOps l’autorisent,
  vous y êtes donc listé.
- **Les listes s’arrêtent à mille** personnes ou labels, lus par 100. Azure
  DevOps lit les membres des dix premières équipes du projet (jusqu’à 500
  chacune) ; chaque équipe reste proposée comme relecteur à part entière. Une
  liste Bitbucket Data Center s’arrête aux mêmes mille. Sur bitbucket.org, quand
  le jeton ne peut pas lister les membres du workspace et que seuls les
  relecteurs par défaut du dépôt sont proposés à la place, la liste est marquée
  de la même façon. Une liste tronquée par l’une de ces raisons — ou par une
  équipe dont les membres n’ont pas pu être lus — affiche *Cette liste est
  peut-être incomplète* sous le champ, pour qu’un nom absent ne soit pas pris pour
  quelqu’un sans accès.
- **De nouveaux labels peuvent être tapés** sur GitHub, GitLab et Azure DevOps :
  un nom absent de la liste est proposé comme *Ajouter « … »*, et l’hébergeur crée
  le label. Azure DevOps n’a aucune liste de labels à lire, le champ y est donc en
  saisie libre uniquement. Il n’a pas d’assignés.
- **Bitbucket n’a ni assignés ni labels** sur les pull requests, cloud comme Data
  Center.
- **Une liste que le jeton ne peut pas lire** — un jeton GitLab sans la bonne
  portée, un jeton Bitbucket qui ne peut pas lister les membres du workspace sur
  un dépôt sans relecteurs par défaut — reçoit une note qui le dit, et la pull
  request peut quand même être créée. Là où une personne est désignée par son
  identifiant (GitHub, Bitbucket Data Center), le champ reste utilisable : tapez
  l’identifiant et appuyez sur Entrée. Là où l’hébergeur veut un id interne
  (GitLab, bitbucket.org, relecteurs Azure DevOps) que personne ne pourrait taper,
  le champ est désactivé. Les labels peuvent toujours être tapés.
- **Un choix que l’hébergeur refuse après coup** n’annule pas la pull request :
  elle est créée, listée (et ouverte dans le navigateur, si vous l’avez coché)
  comme d’habitude, et un second message nomme ce qui n’a pas pu être défini
  (*relecteurs*, par exemple), pour que vous l’ajoutiez sur l’hébergeur. Cela
  couvre GitHub qui refuse une demande de relecture, GitHub qui ignore sans rien
  dire un assigné qu’il n’accepte pas (les assignés de sa réponse sont comparés à
  vos choix), GitLab qui écarte sans rien dire un relecteur sans accès, un
  relecteur qu’Azure DevOps ou Bitbucket rejette d’emblée (voir la nouvelle
  tentative ci-dessus), et un hébergeur qui omet un relecteur choisi. Les
  relecteurs que l’hébergeur ajoute de lui-même — les relecteurs par défaut de
  Bitbucket, par exemple — ne comptent pas parmi vos choix : chaque choix est
  cherché par nom ou par id.

Fonctionne sur **GitHub, GitLab, Bitbucket et Azure DevOps**. Les PR/MR ouvertes
des quatre sont listées dans la barre latérale.

Démarrez-en une depuis [la comparaison de branches](merging.md#compare-any-two-refs),
depuis le graphe, depuis le `+` du panneau PR, ou depuis un ticket (ce qui remplit
`Closes #N`).

La comparaison de branches ne propose **Créer une PR…** que si le profil
qu’utilise le dépôt a de quoi se connecter sur cet hébergeur — un jeton, ou une
connexion liée. Juste après le démarrage, tant que les jetons enregistrés sont
encore verrouillés dans le trousseau, elle propose le bouton quand même plutôt
que d’interroger le trousseau juste pour l’afficher : le clic déverrouille le
coffre, et la boîte de dialogue dit clairement si aucun compte ne s’y trouve.

## Les piles dans la liste

Les pull requests posées les unes sur les autres se replient en une seule ligne
avec une icône de pile, la branche sur laquelle la chaîne atterrit et leur
nombre. Dépliez-la pour voir la chaîne dans l’ordre de lecture — de la feuille
vers la base — avec une petite flèche sous chacune nommant ce dans quoi elle
fusionne : le sens est à l’écran, pas à déduire de quatre branches de base.

Deux choses forment ce groupe : le numéro de pile de GitHub, quand les PR
appartiennent à une [pile native](stacks.md), et sinon les refs elles-mêmes —
une pull request dont la base est la tête d’une autre repose sur elle. Cette
seconde règle est ce qui fait que cela marche aussi sur GitLab, Bitbucket et
Azure DevOps, et pour des chaînes ouvertes avant tout cela.

![Une pile dans la liste des pull requests](../../screenshots/pr-stack-list.webp)

Chaque ligne porte l’état des **vérifications** de sa tête — survolez pour les
comptes — et, sur GitHub, les niveaux déjà fermés ou fusionnés, qu’une liste de
PR ouvertes masquerait. Un niveau au-dessus d’un niveau **fermé** est marqué
bloqué : ses vérifications peuvent être vertes, mais la branche qu’il vise
n’atterrira jamais. Les actions de la ligne apparaissent au survol, pour que le
titre garde la largeur.

Lire les vérifications coûte une requête par pull request, et seulement au
rafraîchissement de la liste.

## Vos pull requests sur le dépôt parent d’un fork

Dans un fork, les pull requests qui comptent sont souvent celles que vous avez
ouvertes sur le dépôt d’origine, et elles vivent là-bas, pas sur votre fork.
Ainsi, quand un dépôt a un remote `upstream` pointant vers un autre dépôt GitHub
qu’`origin`, la liste demande aussi à `upstream` ses pull requests ouvertes et ne
garde **que celles dont la branche vient de votre fork**. Elles apparaissent sous
celles de votre fork, sous un intitulé nommant le parent, **Sur owner/repo**. Un
clic ouvre la même vue détaillée, avec ses checks et sa revue, sur le parent.

![La pull request propre au fork, puis ses pull requests sur le parent sous On example/pr-ready-branch](../../screenshots/fork-upstream-prs.webp)

*Limites :* GitHub seulement, et seulement un remote nommé `upstream`. Les autres
pull requests du parent sont volontairement exclues : c’est sa file d’attente,
pas votre travail. Les piles et les recherches de branches n’agissent toujours
que sur la liste d’`origin`. Interroger le parent coûte une requête de plus par
actualisation.

## Relire — GitHub et GitLab

![Page de la pull request avec la conversation et la barre latérale des relecteurs](../../screenshots/pull-request-page.webp)

Un clic sur une pull request l’ouvre comme **une page à part entière**. Elle
s’attache à son dépôt comme le wiki : une icône avec le numéro de la PR sur
l’onglet du dépôt, ou sur sa puce dans un groupe. Cliquez de nouveau sur l’icône,
ou sur le nom du dépôt, pour revenir. **Ouvrir dans un nouvel onglet**, dans le
menu contextuel de la PR, lui donne plutôt son propre onglet. Si le dépôt n’est
ouvert nulle part, la PR s’ouvre dans un onglet à elle.

Le travail se fait dans la colonne principale, et la barre latérale dit ce
qu’*est* la PR, sans avoir à défiler. Avec l’IA activée, le bouton ✨ de l’en-tête
relit le diff de la PR tel que l’hôte le rapporte : cela marche même pour une
branche jamais récupérée (un fork, celle de quelqu’un d’autre).

La colonne principale a trois sections :

| Section | Contenu |
|---|---|
| **Conversation** | La description, les commentaires et les fils de relecture en ligne (`fichier:ligne`, avec réponses). Seule la conversation défile : la zone de commentaire avec commenter / approuver / demander des changements, et la zone de merge (merge, squash ou rebase), restent fixées en bas, si bien qu’une longue pull request ne les met jamais hors de portée |
| **Fichiers** | Chaque fichier modifié, et le diff du fichier choisi à côté de la liste, avec coloration syntaxique et changements au niveau du mot (fichiers d’allure secrète masqués si ce réglage est actif). Une liste ✓ « vu » retient votre avancée. Un fichier dont l’hôte n’envoie pas de diff (binaire, ou trop gros) renvoie vers l’hôte |
| **Checks** | Comment s’est passée la CI du commit de tête, et pourquoi elle a échoué — voir [l’onglet Checks](#onglet-checks). Toutes les exécutions du dépôt — pas seulement celles de cette pull request — sont sur la page [Exécutions CI](ci-runs.md) |

La barre latérale montre :

| Ligne | Montre |
|---|---|
| **Auteur** | Qui l’a ouverte, et quand |
| **Statut** | Ouverte, brouillon, fusionnée (par qui, quand) ou fermée ; conflits avec la cible |
| **Relecteurs** | La dernière décision de chaque relecteur (approuvé, changements demandés, commenté) et qui doit encore relire, équipes comprises |
| **Assignés, étiquettes, jalon** | Tels que définis sur l’hôte, les étiquettes dans leurs couleurs |
| **Branches** | Source → cible, et le fork d’où elle vient |
| **Changements** | Fichiers modifiés, commits, lignes ajoutées et supprimées, avec une barre |
| **Checks** | Réussis / en échec / en cours, à un clic de la section Checks |
| **Participants** | Tous ceux qui y ont pris part |
| **Activité** | Quand elle a été ouverte et mise à jour pour la dernière fois |

GitLab ne donne pas les totaux de lignes d’une merge request ; ils sont
additionnés depuis la liste des fichiers une fois chargée. Une ligne que l’hôte ne
donne pas est omise.

Si quelqu’un force-push en pleine relecture, [ce qui a changé depuis](range-diff.md)
vous montre exactement ce qui a bougé.

### Onglet Checks

Un check rouge répond mal à une question : *qu’est-ce qui* a cassé. L’onglet
Checks y répond sans passer par le site de la CI. Le libellé de l’onglet porte un
compteur rouge des checks en échec, vous le savez donc avant de l’ouvrir.

![L’onglet Checks : un résumé de l’exécution, le test en échec lu dans le journal, et le journal numéroté](../../screenshots/pr-check-log.webp)

- **Le résumé** en haut dit combien de checks ont échoué (ou qu’ils ont tous
  réussi, ou combien sont encore en cours), sur quel commit, quand le dernier
  s’est terminé et combien de temps ils ont pris en tout. **Relancer les
  échecs** relance les jobs en échec sur l’hébergeur ; **Ouvrir les exécutions
  CI** ouvre la page [Exécutions CI](ci-runs.md) du dépôt.
- **Une carte par check**, avec son issue et sa durée. Un check en échec s’ouvre
  tout seul ; un check réussi reste sur une ligne jusqu’à **Voir le log**.
  **Copier le log** copie le journal en texte brut ; **Voir sur l’hébergeur →**
  ouvre le check sur le site de l’hébergeur.
- **Le test en échec.** Quand le journal est une exécution **vitest**, **jest**
  ou **pytest**, la carte nomme les tests en échec, l’erreur, et l’endroit : la
  pastille `chemin:ligne` et **Ouvrir dans l’éditeur** ouvrent le fichier à
  cette ligne dans votre [éditeur](editor.md), et **Voir dans le diff de la PR**
  bascule sur l’onglet Fichiers sur ce fichier quand la pull request le modifie.
- **Le journal complet** se replie sous la carte, numéroté, couleurs conservées,
  avec les lignes qui signalent un échec surlignées. Les très longs journaux
  montrent leurs quelques milliers de dernières lignes, numérotées depuis le vrai
  début.

Où en est chaque hébergeur :

| Hébergeur | Journal dans l’app | Durées et commit | Relancer les échecs |
|---|---|---|---|
| GitHub | Jobs GitHub Actions | Oui | Oui — l’exécution de workflow du job |
| GitLab | Jobs de pipeline | Oui | Oui — relance les jobs en échec de la pipeline |
| Azure DevOps | Validation de build et statuts de pipeline | Non | Validation de build — relance les jobs en échec du build |
| Forgejo | Jobs Forgejo Actions | D’après le statut, donc la durée compte l’attente dans la file | Non — Forgejo n’a pas d’API pour cela |
| Bitbucket Data Center | Non | Non | Non |

Limites :

- Le test en échec est lu dans le texte du journal, pas dans un rapport de
  tests. Un autre runner, un échec avant que les tests ne tournent (une erreur de
  build ou d’installation), ou un journal coupé avant la section des échecs
  montre le journal seul, comme avant. Vingt échecs au plus sont listés.
- Un chemin que le journal affiche comme celui de la machine de CI
  (`/home/runner/work/…`) est retransformé en chemin du dépôt quand c’est
  possible ; un chemin qui ne peut pas l’être est affiché, mais pas ouvert.
- Un check venant d’une autre app (un service de couverture ou de sécurité) n’a
  pas de journal dans l’app : **Voir sur l’hébergeur →** est son seul accès.

### Fermer, rouvrir et brouillons

Ouverte par erreur, ou le travail n’est plus voulu ? À côté de la zone de
fusion, **Fermer la PR** la ferme sans fusionner. Elle demande d’abord et dit ce
qui reste : la branche, ses commits et la conversation. Une pull request fermée
affiche **Rouvrir la PR** dans la ligne Statut de sa barre latérale, ce qui
annule la fermeture.

**Repasser en brouillon** ramène une pull request ouverte à l’état de brouillon
— pas prête, personne n’est sollicité pour la relire — et **Prête pour la
relecture** sort à nouveau un brouillon. Chacun annule l’autre.

Après un merge, une fermeture ou un changement de brouillon, la page affiche le
nouvel état tout de suite, et ses boutons suivent. Certains hébergeurs répondent à la
lecture suivante avec l’ancien état pendant un instant — Azure DevOps termine un
merge en arrière-plan —, alors la page garde le nouveau et relit la pull request
quelques fois, sur une dizaine de secondes, jusqu’à ce que l’hébergeur soit d’accord.

| Hébergeur | Fermer | Brouillon |
|---|---|---|
| GitHub, GitHub Enterprise | Fermée | L’état brouillon de l’hébergeur |
| GitLab | Fermée | Le titre commence par *Draft:* — la manière de GitLab |
| Azure DevOps | **Abandoned** (abandonnée), son mot pour fermée | L’état brouillon de l’hébergeur |
| Bitbucket Data Center | **Declined** (refusée), son mot pour fermée | L’état brouillon de l’hébergeur (8.18 ou plus récent) |
| Forgejo | Fermée | Le titre commence par *WIP:* — la manière de Forgejo |

Limites : c’est l’hébergeur qui décide qui peut le faire — en général l’auteur
et les mainteneurs du dépôt — et son refus s’affiche tel qu’il le formule.
Fermer ne supprime pas la branche ; c’est le rôle du [nettoyage des
branches](branch-cleanup.md).

Différences GitLab, dites franchement : GitLab n’a pas d’appel unique « soumettre
la relecture », donc **approuver** utilise son endpoint d’approbation et
**demander des changements** retire votre approbation et publie votre
commentaire. Le **rebase-merge** n’est pas proposé — GitLab choisit entre commit
de merge et fast-forward selon les réglages du projet, donc le menu de merge ne
montre que merge et squash. Les fils en ligne montrent le fichier et la ligne,
mais pas le morceau de diff autour, que l’API de GitLab ne renvoie pas. Relecture
et merge marchent sur gitlab.com et sur un [GitLab auto-hébergé](#gitlab-auto-hébergé).
Bitbucket s’ouvre toujours dans le navigateur pour la relecture.

Différences Azure DevOps : approuver donne votre vote (*Approved*) ; **demander
des changements** vote *Waiting for author*. Terminer la PR accepte merge, squash
ou rebase. Azure liste les fichiers modifiés d’une PR mais n’envoie pas de diff,
donc l’app récupère les deux versions de chaque fichier et calcule le diff
elle-même — pour les 200 premiers fichiers ; un fichier binaire, ou un changement
trop gros, renvoie vers l’hôte. Les personnes apparaissent en initiales, car les
photos de profil d’Azure exigent un navigateur connecté.

La barre latérale liste aussi les **work items liés à la PR** — numéro, titre,
type et état —, chacun s’ouvrant dans le navigateur. Les lire demande un jeton
capable de lire les work items (*Work Items: Read*) ; sans lui, la ligne est
simplement omise.

Les **checks** incluent la **validation de build** de la branche — le pipeline
qu’exige sa stratégie, qu’Azure enregistre comme résultat de stratégie et non
comme statut — à côté de tout statut publié par un pipeline ou une CI externe.
Un check qui est un build Azure Pipelines de cette organisation affiche son
journal sous la ligne : les tâches en échec, chacune sous son nom, ou le journal
complet de chaque job quand rien n’a échoué, en partant de la fin. Le jeton ne
va qu’aux builds de l’organisation de la PR. Le panneau lit au plus trois
journaux, qui se partagent un budget de 512 Ko de fin. Lire les journaux demande
*Build: Read* ; sans lui, la ligne propose plutôt le navigateur. Un jeton à qui
il manque une portée est simplement refusé — l’app ne le prend jamais pour une
connexion révoquée et n’abandonne jamais l’identifiant qu’utilise git.

## GitLab auto-hébergé

> **Bêta.** la prise en charge de GitLab autogéré est nouvelle en 4.38 et a été testée contre
> des serveurs simulés, pas encore contre un vrai GitLab autogéré. Si quelque chose ici ne
> fonctionne pas sur le vôtre — connexion, clonage, pull requests, listes de relecteurs —,
> [ouvrez un ticket](https://github.com/StarleyDev/githuttbr/issues) avec la version du
> serveur et ce que vous avez vu. Laissez les jetons et les adresses privées de côté.

Un GitLab d’entreprise vit à sa propre adresse, et beaucoup de gens travaillent
avec plus d’un : gitlab.com pour l’open source et le serveur de l’entreprise pour
le travail, ou deux serveurs d’entreprise après une fusion. Un profil les garde
tous à la fois — gitlab.com plus une liste de serveurs autogérés, chacun avec son
propre jeton —, pour que personne n’ait à changer de profil pour passer de l’un à
l’autre.

gitlab.com, c’est le jeton en haut de **Paramètres → Comptes connectés →
GitLab**. En dessous, sous **GitLab autogéré**, tapez l’adresse d’un serveur — par
exemple `gitlab.example.corp`, ou `https://example.net/gitlab` pour un serveur
servi sous un chemin —, cliquez sur **Ajouter un serveur**, puis collez un jeton
pour lui. La ligne dit sous quel compte le jeton se connecte.

![La liste des GitLab autogérés dans les Paramètres, avec deux serveurs ajoutés et une adresse http simple refusée](../../screenshots/gitlab-servers.webp)

Dès lors, un distant sur l’un de ces serveurs est GitLab : les merge requests sont
listées, ouvertes, relues et fusionnées, et push, fetch et clonage se connectent
avec le jeton de ce serveur. Le navigateur de clonage et *créer un dépôt*
reçoivent un sélecteur **Serveur** avec gitlab.com et chaque serveur du profil.

**Chaque jeton ne va qu’à son propre GitLab.** Le jeton que reçoit un distant
dépend de l’endroit où il se trouve : les distants gitlab.com reçoivent le jeton
gitlab.com, un distant sur un serveur de la liste reçoit le jeton de ce serveur,
et tout autre hôte ne reçoit rien — l’app ne devine jamais qu’un hôte inconnu
« est sans doute GitLab ». Un jeton gitlab.com n’atteint jamais un serveur
d’entreprise, le jeton d’un serveur n’en atteint jamais un autre, et aucun
n’atteint jamais gitlab.com. Quand deux serveurs partagent un hôte, celui au
chemin le plus long l’emporte pour les distants https (`example.net/gitlab` avant
`example.net`). Les jetons sont rangés dans le trousseau du système comme tous les
autres, classés sous l’adresse de leur serveur, et restent hors d’un export des
paramètres sauf si vous cochez l’option d’inclure les secrets.

**Créer un jeton sur …** ouvre la page des jetons de ce serveur avec `api` et
`write_repository` présélectionnés. Un jeton en lecture seule se connecte sans
souci, puis échoue au premier push.

**Mise à niveau depuis un GitLab par profil.** Avant cette liste, un profil avait
une seule *adresse GitLab* et son jeton appartenait à cette adresse. Un tel profil
— sur le disque, dans un ancien export des paramètres ou dans le coffre chiffré
des jetons — est converti la première fois qu’il est lu : l’adresse devient le
premier serveur de la liste et garde son jeton (et, si le profil se connectait
via un identifiant de cet ordinateur, ce lien). Le champ gitlab.com est alors
vide, prêt pour un jeton gitlab.com à lui. Rien n’est envoyé là où cela ne l’était
pas avant : un jeton n’est jamais déplacé que vers l’instance qui l’a émis, et un
jeton dont l’émetteur ne peut pas être déterminé est abandonné plutôt que deviné
— saisissez-le à nouveau si un serveur affiche *Non connecté* après la mise à
niveau.

Limites :

- **https uniquement.** Une adresse `http://` simple est refusée, parce que le
  jeton traverserait le réseau en clair. De même pour une adresse contenant un nom
  d’utilisateur ou un mot de passe (le jeton a son propre champ), ou `?` ou `#`.
- **Les serveurs se connectent avec un jeton.** *Lier au profil* trouve un
  identifiant gitlab.com ; pour un serveur, collez un personal access token. Le
  credential helper de git continue de répondre pour push et fetch là où le
  profil n’a rien, comme toujours.
- En ssh, c’est l’hôte qui est comparé, pas le chemin : deux serveurs sur un même
  hôte sous des chemins différents ne peuvent pas être distingués pour un distant
  ssh.
- Les avatars de distant ne sont dessinés que pour gitlab.com et github.com. Un
  distant autogéré reçoit l’icône simple, pour que ses noms de groupes ne soient
  jamais envoyés à un hôte public.

## GitHub Enterprise Server

> **Bêta.** la prise en charge de GitHub Enterprise Server est nouvelle en 4.38 et a été testée
> contre des serveurs simulés, pas encore contre un vrai GitHub Enterprise Server. Si quelque
> chose ici ne fonctionne pas sur le vôtre — connexion, clonage, pull requests, listes de
> relecteurs —, [ouvrez un ticket](https://github.com/StarleyDev/githuttbr/issues) avec la
> version du serveur et ce que vous avez vu. Laissez les jetons et les adresses privées de côté.

Un GitHub d’entreprise qui tourne sur ses propres serveurs — GitHub Enterprise
Server, à une adresse comme `github.acme.corp` — parle la même API que
github.com, simplement ailleurs : REST sous `https://<host>/api/v3`, GraphQL à
`https://<host>/api/graphql`. Sans le dire à l’app, un distant sur un tel hôte est
« un serveur git quelconque » : push et fetch fonctionnent, mais pas de pull
requests, de tickets ni de checks.

Ajoutez le serveur dans **Paramètres → Comptes connectés → GitHub → GitHub
Enterprise Server** : tapez son adresse, cliquez sur **Ajouter un serveur**, puis
collez un jeton pour lui. La ligne dit sous quel compte le jeton se connecte. Un
profil peut contenir plusieurs serveurs, chacun avec son propre jeton, à côté de
son jeton github.com.

![La liste GitHub Enterprise Server dans les Paramètres, avec un serveur ajouté et une adresse http simple refusée](../../screenshots/github-enterprise.webp)

Dès lors, un distant dont l’hôte est ce serveur est GitHub :

| Fonctionne sur le serveur | Remarques |
|---|---|
| Pull requests ouvertes, la page de la pull request, checks, relecture, commentaire, merge | Comme sur github.com |
| Créer une pull request, avec relecteurs, labels et assignés | |
| Tickets, jalons, releases, créer une branche pour un ticket | |
| Pull requests liées et champs Projects sur un ticket | GraphQL ; voir les limites |
| Statut CI dans le graphe et la liste des pull requests | |
| Liens de commit, de tag et de comparaison | S’ouvrent sur le serveur, pas sur github.com |
| Push, fetch et clonage en https | Connectés avec le jeton de ce serveur |
| Le navigateur de clonage et *créer un dépôt* | Sur le serveur que vous choisissez |

**Chaque jeton ne va qu’à son propre serveur.** Le jeton github.com n’est jamais
envoyé à un Enterprise Server, le jeton d’un serveur n’est jamais envoyé à un
autre, et un serveur absent de la liste ne reçoit rien du tout — l’app ne devine
jamais qu’un hôte inconnu « est sans doute GitHub ». Un hôte ne compte pas non
plus comme github.com simplement parce qu’il se termine ainsi : le jeton
github.com va à `github.com`, `api.github.com`, `gist.github.com` et
`ssh.github.com` (ssh sur le port 443) seulement — il en va de même pour
`gitlab.com` (plus `altssh.gitlab.com`) et `bitbucket.org` (plus
`api.bitbucket.org` et `altssh.bitbucket.org`) ; tout autre sous-domaine est un
hôte inconnu. Le port du serveur fait partie de son identité en https, donc
`ghe.example.corp:8443` et `ghe.example.corp` sont deux serveurs. Les jetons sont
rangés dans le trousseau du système comme tous les autres, et restent hors d’un
export des paramètres sauf si vous cochez l’option d’inclure les secrets.

**Créer un jeton sur …** ouvre la page des jetons du serveur avec la portée `repo`
présélectionnée, qui couvre pull requests, tickets, checks et push. Ajoutez
`workflow` si vous poussez des modifications de `.github/workflows`, et
`read:org` si la politique du serveur masque l’appartenance aux organisations sans
elle. Les jetons fine-grained marchent aussi, si votre serveur en propose ;
donnez-leur l’accès en lecture et écriture à *Contents*, *Pull requests* et
*Issues*.

Limites :

- **https uniquement.** Une adresse `http://` est refusée, parce que le jeton
  traverserait le réseau en clair. Les adresses internes et privées conviennent
  — c’est là que vivent la plupart des Enterprise Servers.
- **Seulement l’adresse.** Un chemin, une query, ou un nom d’utilisateur et un mot
  de passe dans l’adresse sont refusés. github.com lui-même se configure
  au-dessus de la liste, pas dedans.
- **Les serveurs anciens n’ont pas les fonctions récentes.** Chaque version du
  serveur embarque l’API de son époque. Ce qu’un serveur n’a pas est omis sans
  bruit au lieu de faire échouer la page : piles natives, pull requests liées d’un
  ticket (elles affichent « chargement impossible ») et champs Projects restent
  vides sur un serveur qui leur est antérieur.
- **Pas sur un serveur :** la boîte de notifications et l’envoi d’une clé SSH
  restent à github.com, et *Lier au profil* (la GitHub CLI ou le helper de git) ne
  lie que des comptes github.com — un serveur prend toujours un jeton.
- GitHub Enterprise Cloud avec résidence des données (`<name>.ghe.com`) n’est pas
  couvert : son API vit à une autre adresse, donc la liste le refuse. Enterprise
  Cloud sur github.com même, c’est simplement github.com.

## Bitbucket Data Center

> **Bêta.** la prise en charge de Bitbucket Data Center est nouvelle en 4.38 et a été testée
> contre des serveurs simulés, pas encore contre un vrai Bitbucket Data Center. Si quelque chose
> ici ne fonctionne pas sur le vôtre — connexion, clonage, pull requests, listes de
> relecteurs —, [ouvrez un ticket](https://github.com/StarleyDev/githuttbr/issues) avec la
> version du serveur et ce que vous avez vu. Laissez les jetons et les adresses privées de côté.

Bitbucket Data Center — et Bitbucket Server, son prédécesseur, qui partage son
API — est le Bitbucket qu’une entreprise fait tourner elle-même, à une adresse
comme `bitbucket.acme.corp`, souvent sous un chemin comme `/bitbucket`. Ce n’est
pas bitbucket.org sous un autre nom : il a sa propre API REST
(`https://<host>[/<path>]/rest/api/…`), des projets au lieu de workspaces, et ses
propres jetons. Sans le dire à l’app, un distant sur un tel serveur est « un
serveur git quelconque » : push et fetch fonctionnent si git sait se connecter
seul, mais il n’y a ni pull requests ni statut de build.

Ajoutez le serveur dans **Paramètres → Comptes connectés → Bitbucket → Bitbucket
Data Center** : tapez l’adresse à laquelle vous ouvrez Bitbucket — avec son
chemin, s’il en a un —, cliquez sur **Ajouter un serveur**, puis collez un jeton
d’accès HTTP pour lui. La ligne dit sous quel utilisateur le jeton se connecte.
Un profil peut contenir plusieurs serveurs, chacun avec son propre jeton, à côté
de son identifiant bitbucket.org.

![La liste Bitbucket Data Center dans les Paramètres, avec un serveur sous un chemin de contexte ajouté et une adresse http simple refusée](../../screenshots/bitbucket-data-center.webp)

Dès lors, un distant sur ce serveur est Bitbucket Data Center — l’URL de clonage
https (`https://<host>[/<path>]/scm/<project>/<repo>.git`), l’URL ssh
(`ssh://git@<host>:7999/<project>/<repo>.git`) et les dépôts personnels (`~user`)
de la même façon :

| Fonctionne sur le serveur | Remarques |
|---|---|
| Pull requests ouvertes dans la barre latérale, avec statut de build et un 👁 sur celles qui vous attendent | Toutes les pages de la liste, pas seulement la première |
| La page de la pull request : conversation, commentaires de ligne, fichiers modifiés et leurs diffs, checks | |
| Commenter, répondre dans un fil de ligne, approuver, demander des modifications | Le verdict est posé d’abord et le texte d’une relecture publié ensuite, si bien qu’un verdict en échec ne laisse pas de commentaire orphelin |
| Merge | La page affiche le veto d’un merge check (*Requires 2 approvals*, …) dans les mots du serveur, distinct des vrais conflits, et garde **Fusionner** désactivé tant qu’il n’est pas levé ; les checks sont redemandés avant le merge et rien n’est fusionné en cas de veto |
| Créer une pull request | Titre, description, brouillon ; source et cible dans le même dépôt |
| Statut de build dans le graphe | Une requête trouve les commits qui ont des builds, puis seuls ceux-là sont lus. Dans la liste des pull requests, les 50 têtes les plus récentes ayant des builds sont lues en entier ; les lignes plus anciennes n’en montrent aucun |
| Push, fetch et clonage en https | Connectés avec le jeton de ce serveur — **Cloner → URL** aussi, pour une adresse sous un serveur de la liste, connecté sous le profil choisi dans la boîte de clonage, auquel le nouveau dépôt est ensuite lié |
| La page *créer une pull request* dans le navigateur | S’ouvre sur le serveur, sous son chemin |

**Chaque jeton ne va qu’à son propre serveur.** L’identifiant bitbucket.org n’est
jamais envoyé à un Data Center, le jeton d’un serveur n’est jamais envoyé à un
autre, et un hôte absent de la liste ne reçoit rien. En https, le port *et* le
chemin font partie de l’identité d’un serveur : `bitbucket.acme.corp/bitbucket`
et `bitbucket.acme.corp` sont deux serveurs. En ssh, qui n’a pas de chemin et a
son propre port, c’est le nom d’hôte qui est comparé. Les jetons sont rangés dans
le trousseau du système comme tous les autres, et restent hors d’un export des
paramètres sauf si vous cochez l’option d’inclure les secrets.

**Un Data Center qui partage un nom d’hôte avec un autre serveur.** Quand un
GitLab autogéré, un Forgejo ou un GitHub Enterprise Server vit sur le même nom
d’hôte — `git.acme.corp` pour GitLab, `git.acme.corp:7990` ou
`git.acme.corp/bitbucket` pour le Data Center —, un distant https appartient au
serveur sous l’adresse complète duquel (port et chemin compris) il se trouve, le
chemin le plus long l’emportant. Un distant ssh en dit moins. Écrit
`ssh://git@git.acme.corp:7999/…`, c’est le Data Center. Un distant qui atteint le
port 22 — la forme courte `git@git.acme.corp:team/app.git`, qui ne peut même pas
indiquer de port, et `ssh://git@git.acme.corp/…` ou `ssh://git@git.acme.corp:22/…`
— atteint le démon ssh du port 22, pas le 7999 du Data Center, et compte comme
l’*autre* fournisseur de ce nom d’hôte, pourvu qu’il y en ait exactement un autre.
Un distant `ssh://` sur n’importe quel autre port, sur un nom d’hôte que deux
fournisseurs partagent, reste non reconnu — pas de pull requests, et aucun jeton
proposé — plutôt que deviné, et la section Pull requests le dit au lieu
d’afficher une liste vide. Utilisez le distant https dans cette configuration.

La limite : un distant sur le port 22 est lu d’après ce que git lui-même en
ferait. Si votre `~/.ssh/config` envoie ce nom d’hôte vers le port 7999, l’app ne
lit pas ce fichier et traite le distant comme celui de l’autre fournisseur.
Écrivez le distant `ssh://git@host:7999/…`, ou utilisez https.

**Deux fournisseurs sur une même adresse.** Si deux fournisseurs dans les
Paramètres désignent exactement la même adresse de serveur — le même GitLab
ajouté à nouveau comme Forgejo, par exemple —, un distant https là-bas ne peut
pas non plus être départagé, et ne reçoit aucun jeton. La section Pull requests
dit que le serveur est configuré sous deux fournisseurs ; retirez celui qui est
faux.

**Des chemins qui pourraient dire deux choses.** Un distant dont le chemin
contient une barre oblique, une barre oblique inverse ou un point encodés
(`%2F`, `%5C`, `%2E`), toute autre lettre ou chiffre simple encodé, une barre
oblique inverse littérale, ou un segment `.` ou `..` ne correspond à aucun
serveur, et aucun jeton ne lui est proposé. Un proxy inverse placé devant le
serveur peut décoder un tel chemin et l’acheminer ailleurs qu’il n’y paraît —
`https://git.acme.corp/bitbucket%2F..%2Fteam/app.git` se lit comme le Data Center
mais peut atterrir sur le GitLab à la racine. Les échappements ordinaires comme
`%20` ne posent pas de problème.

**Le jeton.** Créez un jeton d’accès HTTP dans Bitbucket (votre avatar →
*Manage account* → *HTTP access tokens* ; **Créer un jeton sur …** ouvre cette
page). Donnez-lui **Project read** et **Repository write** : cela couvre lister,
relire et fusionner les pull requests, et pousser. **Repository read** suffit
pour voir les pull requests et faire un pull, mais pas pour approuver, fusionner
ou pousser. Un jeton de projet ou de dépôt fonctionne aussi, avec les mêmes
permissions.

**Type de jeton et nom d’utilisateur.** Git envoie un nom d’utilisateur avec le
jeton, et lequel dépend de à qui appartient le jeton — la page
[HTTP access tokens](https://confluence.atlassian.com/bitbucketserver/http-access-tokens-939515499.html)
d’Atlassian fixe la règle. L’app ne devine jamais le type : c’est celui que vous
choisissez, et il reste jusqu’à ce que vous le changiez.

| Type de jeton | Nom d’utilisateur envoyé par git |
|------------|---------------------|
| **Non défini** (par défaut) | Le champ **Nom d’utilisateur** ; vide, celui de l’URL du distant (les URL de clonage de Bitbucket lui-même s’écrivent `https://<vous>@<host>/scm/…`) ; sans l’un ni l’autre, `x-token-auth` |
| **Jeton personnel** | Le champ **Nom d’utilisateur**, sinon celui de l’URL du distant — jamais `x-token-auth`. Sans l’un ni l’autre, aucun identifiant n’est envoyé : git signale l’échec de connexion, et la vérification de connexion du distant dit que le jeton a besoin d’un nom d’utilisateur |
| **Jeton de projet ou de dépôt** | Toujours `x-token-auth`, que Bitbucket exige pour ces jetons — même quand l’URL du distant nomme la personne qui l’a copiée. Le champ **Nom d’utilisateur** est désactivé |

*Non défini* couvre les deux types tant que l’URL du distant est une URL simple
pour un jeton de projet, ou vous nomme pour un jeton personnel. Choisissez un type
sinon : un jeton de projet cloné depuis une URL qui nomme une personne a besoin de
**Jeton de projet ou de dépôt**. Pour un jeton personnel, dès que la ligne dit
*Connecté en tant que …*, un bouton **Utiliser …** remplit le nom que le serveur a
indiqué (il n’est pas proposé pour un jeton de projet, dont le compte est
l’utilisateur bot du serveur). Approuver et demander des modifications trouvent le
*slug* de votre compte sur le serveur (un nom de type e-mail `jdoe@corp.com` a le
slug `jdoe_corp.com`), si bien qu’ils fonctionnent aussi avec de tels noms. Quand
le serveur ne laisse pas le jeton chercher des utilisateurs, un nom simple est
essayé comme slug, et conservé seulement si le serveur y répond — Atlassian ne
documente pas comment un slug est dérivé d’un nom, donc rien n’est supposé. Si
aucun slug n’est trouvé, **Approuver** fonctionne encore via l’ancienne ressource
d’approbation, qui n’en a pas besoin ; **Demander des modifications** dit alors
que votre utilisateur est introuvable, et doit se faire sur le serveur.

**Fusionner.** La page de la PR demande au serveur si la pull request peut être
fusionnée avant d’activer **Fusionner**. Un merge check qui refuse (par exemple
*Requires 2 approvals*) s’affiche dans les mots du serveur ; un refus dont le
serveur ne donne pas la raison s’affiche comme tel, et **Fusionner** reste
désactivé dans les deux cas.

![Une pull request Data Center dont le merge check demande une approbation de plus, avec Fusionner désactivé](../../screenshots/bitbucket-merge-blocked.webp)

Les builds que le serveur signale comme *cancelled* ou *unknown* sont comptés
sous ces noms dans la liste des pull requests, pas comme ignorés.

Limites :

- **https uniquement, et seulement l’adresse.** Une adresse `http://` est
  refusée, parce que le jeton traverserait le réseau en clair ; de même un nom
  d’utilisateur et un mot de passe dans l’adresse, ou un chemin qui n’est pas
  celui du serveur (une adresse de projet, de dépôt ou de REST collée). Les
  adresses internes et privées conviennent.
- **Écrit d’après la documentation, pas contre un vrai serveur.** Les appels
  suivent la référence REST de Bitbucket Data Center d’Atlassian (la
  documentation 10.x et son API `latest`). Les anciennes versions de Bitbucket
  Server et les serveurs avec des plugins qui modifient ces ressources peuvent se
  comporter autrement. Ce que le serveur ne propose pas est omis sans bruit — pas
  de statut de build, pas de merge check — au lieu de faire échouer la page.
- **ssh sur un autre nom d’hôte.** L’app reconnaît un distant ssh au nom d’hôte du
  serveur lui-même. Une entreprise qui sert ssh sous un autre nom (par exemple
  `git.acme.corp` à côté de `bitbucket.acme.corp`) a push et fetch, mais pas de
  pull requests pour ces distants ; clonez en https, ou passez le distant sur
  l’URL https, pour avoir les deux.
- **Un certificat d’une AC d’entreprise** (ou autosigné) est une lacune connue.
  Git le vérifie avec ses propres réglages (`http.sslCAInfo`), donc push et fetch
  fonctionnent dès que git lui fait confiance ; les appels d’API de l’app ne font
  confiance qu’aux certificats livrés avec elle, si bien que les pull requests et
  le statut de build peuvent ne pas se charger face à un tel serveur. L’app ne
  propose jamais de sauter la vérification.
- **Non couvert :** les relecteurs par défaut ne sont pas ajoutés quand une pull
  request est créée ici (ajoutez-les sur le serveur, ou ouvrez-la dans le
  navigateur) ; vous ne pouvez pas retirer une approbation depuis l’app ; le
  navigateur de clonage et *créer un dépôt* restent ceux de bitbucket.org ; les
  liens Jira, les tâches et l’état « résolu » des fils de commentaires ne sont
  pas affichés ; les entrées *Voir sur GitHub* du menu de commit sont réservées
  à GitHub.
- **Bitbucket Cloud ne change pas.** bitbucket.org garde son propre jeton
  au-dessus de la liste, et fonctionne comme avant.

## Forgejo

Définissez l’adresse de l’instance avant de saisir son jeton. Changer l’adresse efface la connexion précédente.
Le champ du jeton reste fermé tant que l’adresse au-dessus n’est pas une adresse https valide, et le
dit sous le champ ; ce qui ne va pas dans l’adresse s’affiche en rouge sous l’adresse elle-même.

![Une adresse Forgejo qui n’est pas en https, et le champ du jeton en dessous qui dit pourquoi il est fermé](../../screenshots/forgejo-address-needed.webp)

![Paramètres de l’intégration Forgejo](../../screenshots/forgejo-integration.webp)

Forgejo — et Gitea, qui partage son API — tourne toujours à une adresse choisie
par son propriétaire : votre propre serveur, ou un serveur public comme
codeberg.org. Indiquez cette adresse à un profil dans **Paramètres → Comptes connectés →
Forgejo**, avec un jeton d’accès. **Créer un jeton** ouvre la page des jetons de ce
serveur. Donnez au jeton les droits de lecture et d’écriture sur *repository*, *issue* et
*notification*, et de lecture sur *user* et *organization*. Les droits d’un jeton
ne se modifient pas ensuite : un jeton créé sans *issue* ou *notification* ne
liste ni issues ni notifications, et la solution est d’en créer un nouveau.

Dès lors, les remotes de ce serveur sont Forgejo :

| Fonctionne | Comment |
|------------|---------|
| Push et fetch | Authentifiés avec le jeton du profil |
| Pull requests ouvertes | Listées dans la barre latérale, et ouvertes dans la [page de la pull request](#relire--github-et-gitlab) : conversation, diff de chaque fichier, checks (statuts de commit, Forgejo Actions compris), commenter, approuver, demander des changements, et merge / squash / rebase |
| Créer une pull request | Depuis l’app ; un brouillon reçoit le préfixe `WIP:` qu’utilise Forgejo |
| Navigateur de clonage, créer un dépôt | Sur ce serveur, sous votre compte ou une organisation |

Un check qui est un job **Forgejo Actions** affiche son journal sous la ligne,
couleurs comprises, en partant de la fin, là où se trouve l’échec. Forgejo n’a pas
d’API pour les journaux de job : l’app demande la même page que télécharge la
visionneuse web, et n’envoie le jeton que si le lien est un job de ce serveur
même ; un statut venant d’une CI externe ne le reçoit jamais. Un serveur qui ne
sert les journaux qu’à un navigateur connecté répond par sa page de connexion, et
la ligne le dit et propose le navigateur. Les très longs journaux montrent leurs
quelques milliers de dernières lignes ; [l’onglet Checks](#onglet-checks) montre
ce qu’il en fait.

Comme pour GitLab, **un jeton Forgejo ne va qu’au serveur qui l’a émis**. Un
profil sans adresse Forgejo n’a aucune identité Forgejo. Il n’y a pas de serveur
par défaut de repli.

Limites :

- Les fils de commentaires de ligne sont affichés, mais on ne peut pas y répondre
  depuis l’app : Forgejo n’a pas d’API pour répondre dans un fil existant.
  Répondez sur le serveur.
- https uniquement, un serveur Forgejo par profil.
- Les listes s’arrêtent après vingt requêtes : 1 000 pull requests ou dépôts avec la taille de page par défaut du serveur.

## Issues, jalons, releases — GitHub et Forgejo

Parcourez les tickets et ouvrez un onglet de ticket complet : corps,
commentaires, étiquettes, assignés, jalon, champs Projects v2, fermeture et
réouverture, et **créer une branche pour ce ticket** (avec nommage par l'IA). Les
jalons affichent leur progression et leurs tickets. Les releases se parcourent
avec une page de changelog.

**Pull requests liées** répond à « quelqu’un est-il déjà en train de corriger
ça ? » : les PR qui fermeront le ticket, ou qui l’ont fermé — un mot-clé du type
`Closes #N` ou un lien manuel dans la zone *Development* de GitHub —, ouvertes
d’abord, puis fusionnées, puis fermées. Une PR qui se contente de *mentionner* le
ticket est volontairement exclue, tout comme ce qui dépasse les 50 premières.
Une PR de ce dépôt s’ouvre dans un onglet de PR ; une d’un autre dépôt, dans le
navigateur. Un jeton qui ne peut pas lire les pull requests du dépôt (un jeton à
granularité fine sans *Pull requests: read*) obtient un discret « chargement
impossible » plutôt qu’un « aucune » erroné.

Sur un serveur [Forgejo](#forgejo), les mêmes listes et pages fonctionnent, avec
le jeton Forgejo du profil. Deux choses n’existent que sur GitHub : les champs de
Projects v2 restent vides, et la section des pull requests liées n’est pas
affichée. Les
releases listent les plus récentes, pas tout l’historique.

## En attente de votre revue

Dans la liste des pull requests de la barre latérale, un 👁 marque celles où
**vous** êtes relecteur sans avoir encore répondu — sur GitHub, GitLab et Forgejo.
Qui est « vous » est demandé à l’hôte avec l’identité du profil et mémorisé dix
minutes. Un jeton qui ne peut pas lire son propre utilisateur (sans `read:user`
sur Forgejo, par exemple) ne marque rien.

![Pull requests en attente de votre revue, marquées d’un œil](../../screenshots/pr-awaiting-review.webp)

Avec **Paramètres → Général → Notifications du bureau** activé, une pull request GitLab ou
Forgejo qui *commence* à vous attendre en déclenche une ; un clic ouvre la page de
la PR. Le premier regard sur un dépôt note seulement ce qui attend déjà : ouvrir
l’app ne rejoue donc pas l’arriéré. Les demandes de relecture GitHub sont
laissées à sa boîte de notifications, plus bas, qui les annonce déjà.

## Notifications — GitHub et Forgejo

Toute votre boîte de réception — demandes de revue, mentions, activité de CI —
tous dépôts confondus, avec des filtres non lues/toutes et le marquage comme lu.
La cloche de la barre d'outils porte un badge de non-lues, et des notifications
système optionnelles se déclenchent quand une revue est demandée ou quand la CI
se termine.

Si le profil actif a un serveur Forgejo, ses notifications rejoignent la même
liste, des plus récentes aux plus anciennes, et sont marquées comme lues sur ce
serveur. Forgejo ne dit pas *pourquoi* vous avez été notifié : ces lignes n’ont
donc pas de motif et ne déclenchent jamais de notification système — c’est le
motif qui en décide.

## Jetons

Des jetons par profil pour plusieurs comptes ou organisations, stockés dans le
trousseau de votre système. GitHuttBr peut aussi emprunter ce que votre
**assistant d'identifiants git** détient déjà : une organisation pour laquelle
vous vous êtes déjà authentifié ne demande souvent aucune configuration. Voir
[Sécurité et secrets](security.md).

Chaque profil **lie son propre compte**. Dans Paramètres → Comptes connectés, **Lier au
profil** cherche une connexion déjà présente sur la machine — le
credential helper de git, puis le compte actif de **GitHub CLI**, puis la fenêtre
de connexion du helper — et lie ce compte au profil. Rien n'est partagé
implicitement : un nouveau profil commence déconnecté, et un compte déjà lié à
un autre profil est refusé. Pour lier un second compte GitHub, ajoutez-le à gh
(`gh auth login`), rendez-le actif (`gh auth switch`) et connectez-vous depuis
l'autre profil — ou collez le jeton de ce compte. Git ne demande jamais
d'identifiant ni de mot de passe dans un terminal.

La page indique si la connexion est le jeton du profil, son lien avec le helper
de git ou son lien avec GitHub CLI, et **Déconnecter** l'annule pour ce profil
seulement : un jeton est effacé (il reste valide chez l'hébergeur jusqu'à ce que
vous le révoquiez), un lien est retiré (la connexion reste dans gh ou le helper).

### Vérifier un jeton

Chaque jeton que vous saisissez — dans l’onglet d’un fournisseur ou sur la ligne
d’un serveur (GitHub Enterprise Server, GitLab autogéré, Bitbucket Data Center) —
est vérifié en demandant à l’hébergeur à qui il appartient. La réponse est l’une
de trois, et elles ne veulent pas dire la même chose :

| Ce que vous voyez | Ce qui s’est passé | Que faire |
|--------------|---------------|------------|
| Le compte, avec sa photo | L’hébergeur a accepté le jeton | Rien |
| **Rouge** — *… a refusé ce jeton* | L’hébergeur a répondu et l’a refusé (401 ou 403) : le jeton est incorrect, expiré, ou il lui manque une portée nécessaire | Créez un nouveau jeton et collez-le par-dessus l’ancien |
| **Ambre** — *Impossible de joindre … pour vérifier ce jeton* | Pas de verdict : hors ligne, échec du DNS, du TLS ou d’un proxy, délai dépassé, réponse 5xx du serveur, ou limitation de débit de l’hébergeur sur la vérification | **Réessayer** quand le réseau ou le serveur est revenu |

![La note ambre quand le serveur n’a pas pu être joint pour vérifier un jeton](../../screenshots/token-check-unreachable.webp)

**Un jeton refusé reste enregistré.** La vérification n’efface jamais ce que vous
avez saisi : un jeton peut être refusé pour une raison passagère (une session SSO
à réautoriser, une portée ajoutée sur l’hébergeur une minute plus tard), et
l’effacer ferait perdre le jeton pour de bon. Tant que vous ne le remplacez pas,
tout ce qui l’utilise — fetch, push, la liste des pull requests — échoue de la
même façon. Une note ambre ne dit rien du jeton ; il peut très bien être valide.

Les limites : la vérification ne lit que le compte (et, là où l’hébergeur le
propose, ses organisations). Un jeton qui se connecte mais à qui manque une
portée nécessaire à une action ultérieure — créer une pull request, lire la CI —
ne se découvre qu’à cette action. GitHub répond aussi à une limitation de débit
par un 403 ; l’app la distingue d’un refus grâce aux en-têtes de limite de
GitHub, si bien qu’une limite sans eux serait lue comme un refus.

L'API de l'hébergeur — pull requests, issues, CI — et les fetch, pull et push
de git en https utilisent tous le jeton ou le compte lié du profil : le profil
auquel le dépôt est [lié](profiles.md#per-repository-binding), sinon le profil
actif. Les actions d’hébergement d’un dépôt s’exécutent toujours sous son profil
lié, quel que soit le profil actif.
L'identifiant n'arrive à git que pour cette commande, limité à l'hôte du dépôt
distant, et n'est jamais écrit dans `.git/config`. Un profil sans l'un ni
l'autre laisse git à son propre credential helper. Azure DevOps, GitLab et
Bitbucket se lient via le credential helper de git — Git Credential Manager
garde plusieurs comptes par hébergeur — ou prennent un jeton par profil. Un lien
désigne un compte par hébergeur : des organisations qui demandent des comptes
différents prennent chacune un profil.

**Voir aussi :** [Branches empilées](stacks.md) · [Fonctions IA](ai.md)
