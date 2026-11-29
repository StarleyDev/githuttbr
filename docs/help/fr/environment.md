---
title: Vérification de l’environnement
category: Pour commencer
order: 6
summary: Ce dont GitHuttBr dépend hors de sa propre installation — git, LFS, le terminal natif, le credential helper de git, la CLI GitHub et la surveillance des fichiers — vérifié en un seul endroit.
keywords: git introuvable spawn git ENOENT installer git windows winget environnement environment docteur diagnostic vérification git version lfs node-pty terminal shell basique credential helper store gh github cli scopes workflow inotify max_user_watches
source: d45b33690e6b180682456ffe9692a40c623d7064
---

# Vérification de l’environnement

Certaines pannes ne viennent pas du dépôt du tout, mais de la machine : un git
trop ancien pour la connexion par profil, un terminal retombé en silence en mode
basique, une connexion de la CLI GitHub incapable de pousser des fichiers de
workflow. Chacune réapparaît plus tard sous forme d’erreur vague, au milieu d’autre
chose. **Paramètres → Environnement** (aussi *Settings: Environment* dans la palette
de commandes) les vérifie d’avance.

Le [docteur du dépôt](repo-settings.md) répond à une autre question : si *ce dépôt*
peut être construit ici, d’après ce que demande son `.githuttbr.json`. La
vérification de l’environnement concerne l’app elle-même et est la même pour tous
les dépôts.

![Vérifications de l’environnement dans les Paramètres](../../screenshots/settings-environment.webp)

## Quand git est absent

GitHuttBr utilise le git installé sur votre ordinateur et n’embarque pas le sien.
Sans git dans le `PATH`, chaque action échoue, et l’erreur brute,
`spawn git ENOENT`, ne dit pas pourquoi. L’application cherche donc git à chaque
démarrage. Si elle n’en trouve pas, un bandeau rouge en haut de la fenêtre le
signale. Il propose la commande d’installation quand la plateforme en a une
évidente (`winget install --id Git.Git -e` sous Windows, `xcode-select --install`
sous macOS), le bouton **Télécharger Git**, qui ouvre la page de téléchargement de
git, et **Environnement**, qui ouvre cette page. Une erreur qui arrive malgré tout
dans une notification est expliquée de la même façon.

![Le bandeau en haut quand git est introuvable, sous Windows](../../screenshots/git-missing.webp)

Un dépôt dont le dossier a disparu — déplacé, renommé, supprimé ou sur un disque
non connecté — échoue avec la même erreur brute. GitHuttBr vérifie d’abord le
dossier et le dit, pour que personne ne réinstalle git à cause d’un dossier
manquant.

Sous Windows, les causes les plus fréquentes sont :

- Git for Windows n’a jamais été installé. GitHub Desktop, par exemple, utilise
  une copie privée de git que les autres programmes ne voient pas.
- L’installateur a été réglé sur *Use Git from Git Bash only*. GitHuttBr le trouve
  quand même dans son dossier d’installation (voir plus bas), mais pas les autres
  programmes. Pour corriger cela, relancez l’installateur et choisissez l’option
  qui met git en ligne de commande pour les logiciels tiers aussi (*Git from the
  command line and also from 3rd-party software*).
- Git a été installé alors que GitHuttBr était déjà ouvert.

Un programme Windows garde le `PATH` avec lequel il a démarré. Après avoir
installé git, cliquez donc sur **Vérifier à nouveau** dans le bandeau, sans
redémarrer. GitHuttBr relit le `PATH` actuel dans le registre et cherche aussi
dans les dossiers qu’utilisent les installateurs de Git (`Program Files\Git\cmd`,
`AppData\Local\Programs\Git\cmd`, les `shims` de Scoop), ce qui couvre aussi
l’installation *Git Bash only*. Dès que git est trouvé, les dépôts ouverts se
rechargent. Si une action échoue entre-temps faute de git, l’application fait la
même recherche d’elle-même : elle relance une lecture une fois, et vous laisse
relancer une écriture.

Sous macOS et Linux, **Vérifier à nouveau** ne trouve git que dans un dossier déjà
présent dans le `PATH` au lancement, là où Homebrew et le gestionnaire de paquets
du système l’installent. Ailleurs, redémarrez l’application. Lancez `where git`
(Windows) ou `command -v git` (macOS, Linux) dans un nouveau terminal pour voir
quel git le système trouve.

## Ce qui est vérifié

| Ligne | Vert signifie | Jaune ou rouge signifie |
|-------|---------------|-------------------------|
| **Git** | git 2.31 ou plus récent est dans le `PATH` | Antérieur à 2.31 : le compte d’un [profil](profiles.md) ne peut pas s’authentifier pour fetch et push. Absent : rien ne fonctionne tant que git n’est pas installé |
| **Git LFS** | `git lfs` est installé | Non installé. Seuls les dépôts qui stockent des fichiers dans LFS en ont besoin |
| **Terminal** | Le terminal natif s’est chargé | Le [terminal](terminal.md) tourne en mode basique : pas de couleurs, pas de redimensionnement, pas de programmes plein écran |
| **Credential helper** | git a un helper pour les mots de passe HTTPS — global, ou pour certains hôtes (ce que configure `gh auth setup-git`) | Pas de helper, donc git hors de GitHuttBr redemande à chaque fois. Ou `store`, qui les garde en clair. Voir [Credential helper](credentials.md) |
| **CLI GitHub** | `gh` est connecté avec le scope `workflow` | Connecté sans lui : GitHub refuse tout push qui modifie `.github/workflows` |
| **Surveillance des fichiers** (Linux) | La limite inotify vaut au moins 65 536 | Une limite plus basse s’épuise avec quelques gros dépôts ouverts, et les nouveaux dossiers ne rafraîchissent plus le statut |

Une ligne sans objet est omise : la CLI GitHub quand elle n’est pas installée ou
pas connectée, la surveillance des fichiers sous macOS et Windows.

## Corriger ce qu’elle trouve

Quand il existe une correction, la ligne l’affiche sous forme de commande avec un
bouton de copie. Par exemple, `gh auth refresh -h github.com -s workflow` ajoute
le scope manquant, et une ligne `sysctl` relève la limite inotify. **La page
n’exécute jamais rien elle-même.** Certaines corrections exigent `sudo` ou
modifient la configuration globale : à vous de les lire avant de les lancer.
Ensuite, cliquez sur **Vérifier à nouveau**.

## Limites

- Elle vérifie ce que l’app voit depuis son propre processus. Un profil de shell
  qui modifie le `PATH` seulement dans votre terminal peut faire diverger les deux.
- La ligne de la CLI GitHub reflète la connexion propre à `gh`, pas les comptes
  connectés dans **Paramètres → Comptes connectés**. Ce sont des identités distinctes. Un
  scope `workflow` manquant là-bas se manifeste plutôt par un push refusé.
- Elle signale ce qui est installé. Elle n’installe ni ne met à jour quoi que ce
  soit.
- Hors du `PATH`, elle ne cherche git que dans les dossiers d’installation
  standard. La copie privée de GitHub Desktop et les installations portables ne
  sont trouvées qu’une fois leur dossier dans le `PATH`.
