---
title: Hébergement et pull requests
category: Synchronisation et multi-dépôts
order: 56
summary: Créer des pull requests partout ; les relire et les fusionner sur GitHub et GitLab.
keywords: fermer la pull request rouvrir abandonner refuser brouillon prête pour la relecture repasser en brouillon close pull request reopen abandon decline draft ready for review mark ready move to draft pull request PR merge request GitHub GitLab Bitbucket Azure DevOps revue review approuver approve fusionner merge tickets issues
source: 1594d32b11147253f612a4748708d01ba57d465a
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
| **Description** | L’éditeur Markdown avec **Brouillon IA** à côté de son libellé. Écrire et Aperçu s’arrêtent tous deux vers 280 px et défilent à l’intérieur, pour qu’une longue description n’étire jamais la boîte de dialogue |
| **Relecteurs, Assignés, Labels** | Une ligne chacun dans une seule carte : les choix en pastilles, puis **+ ajouter** pour en taper et en choisir d’autres |
| **Options** | **Créer en brouillon** et **Ouvrir la pull request dans le navigateur après sa création**, côte à côte |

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

Fonctionne sur **GitHub, GitLab, Bitbucket et Azure DevOps**. Les PR/MR ouvertes
des quatre sont listées dans la barre latérale.

Démarrez-en une depuis la comparaison de branches, depuis le graphe, depuis le
`+` du panneau PR, ou depuis un ticket (ce qui remplit `Closes #N`).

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

Un GitLab d’entreprise a sa propre adresse. Indiquez-la à un profil dans
**Paramètres → Comptes connectés → GitLab → Adresse du serveur**, par exemple
`git.example.org`, ou `https://example.net/gitlab` s’il est servi sous un chemin.
Dès lors, les remotes de cet hôte sont GitLab : les merge requests se listent,
s’ouvrent, se relisent et se fusionnent, le navigateur de clonage et *Créer un
dépôt* s’adressent à lui, et push et fetch s’authentifient avec le jeton de ce
profil.

**Un jeton GitLab appartient à une seule instance.** Le jeton d’un profil n’est
envoyé qu’à l’adresse que ce profil indique. Une adresse vide signifie
gitlab.com. Un jeton gitlab.com n’atteint jamais le serveur de l’entreprise, et un
jeton d’entreprise n’atteint jamais gitlab.com. Si les comptes professionnel et
personnel sont sur des instances différentes, donnez à chacun son profil. Un
dépôt lié à un profil utilise l’instance de ce profil.

**Créer un jeton** ouvre la page des jetons de votre instance avec `api` et
`write_repository` présélectionnés. Un jeton en lecture seule se connecte sans
souci, puis échoue au premier push.

Limites :

- **https uniquement.** Une adresse `http://` est refusée, car le jeton
  traverserait le réseau en clair.
- **Une instance GitLab par profil.** Ajoutez un second profil pour une seconde
  instance.
- En ssh, c’est l’hôte qui est comparé, pas le chemin : deux instances sur un
  même hôte sous des chemins différents ne se distinguent pas pour un remote ssh.
- Les avatars de remotes ne s’affichent que pour gitlab.com et github.com. Un
  remote auto-hébergé reçoit l’icône simple, pour que les noms de ses groupes ne
  partent jamais vers un hôte public.

## Forgejo

Définissez l’adresse de l’instance avant de saisir son jeton. Changer l’adresse efface la connexion précédente.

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

L'API de l'hébergeur — pull requests, issues, CI — et les fetch, pull et push
de git en https utilisent tous le jeton ou le compte lié du profil.
L'identifiant n'arrive à git que pour cette commande, limité à l'hôte du dépôt
distant, et n'est jamais écrit dans `.git/config`. Un profil sans l'un ni
l'autre laisse git à son propre credential helper. Azure DevOps, GitLab et
Bitbucket se lient via le credential helper de git — Git Credential Manager
garde plusieurs comptes par hébergeur — ou prennent un jeton par profil. Un lien
désigne un compte par hébergeur : des organisations qui demandent des comptes
différents prennent chacune un profil.

**Voir aussi :** [Branches empilées](stacks.md) · [Fonctions IA](ai.md)
