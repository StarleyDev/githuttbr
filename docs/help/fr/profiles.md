---
title: Profils
category: Personnalisation
order: 101
summary: Des identités et des jetons distincts pour le travail et pour tout le reste.
keywords: profil profils profile profiles identité identity git user email jetons tokens comptes accounts changer switch comptes connectés intégrations état expiré renouveler noreply
source: cdca42bbf11c8a5668b73249f3bd0bd71acd39b2
---

# Profils

Un profil regroupe une **identité Git** (nom et e-mail) avec ses **jetons
d'intégration**. Changez de profil et les deux changent ensemble — les commits
sont attribués correctement et les appels d'API utilisent le bon compte.

Utile quand la même machine sert aux dépôts professionnels et personnels, ou
quand vous avez deux comptes GitHub.

![Paramètres → Profil et identité : la carte du profil, l’identité git avec l’invite à l’appliquer, et le résumé des comptes connectés](../../screenshots/settings-profiles.webp)

## Modifier un profil, utiliser un profil

Deux pages des Paramètres changent avec le profil — **Profil et identité** et
**Comptes connectés**, en haut du groupe **Vous**, dont l’en-tête nomme le profil
qu’elles modifient. Toutes les autres pages valent pour n’importe quel profil et
l’indiquent en haut.

**Profil et identité** s’ouvre sur la carte du profil. Son image ouvre
l’[éditeur d’avatar](avatars.md#limage-de-votre-profil) ; son nom est le
sélecteur — cliquez dessus pour choisir un autre profil — et le crayon à côté le
renomme ; vient ensuite **Nouveau profil**. **Comptes connectés** s’ouvre sur le
même sélecteur dans une barre, *Modification du profil*. Le sélecteur choisit le
profil que vous **modifiez** ; il ne change pas celui que l’app **utilise**. Quand
ils diffèrent, une bande ambre le dit — *Vous modifiez Travail. L’application
utilise Personnel* —, avec **Utiliser ce profil** pour basculer. C’est le moment où
l’on lie le plus facilement un compte au mauvais profil : Comptes connectés nomme
donc aussi le profil sur chaque carte et sur le bouton lui-même — **Lier au profil
Travail** —, et la confirmation le répète. La suppression d’un profil est au même
endroit, et demande d’abord.

Sous la carte viennent l’identité git et la signature des commits. Quand un dépôt
ouvert committe sous une autre identité — sa configuration git nomme un autre
auteur —, une ligne le signale, *my-repo committe en tant que … pas avec ce
profil*, avec **Appliquer l’identité au dépôt courant** ; quand les deux
concordent, il n’y a rien à appliquer et la ligne n’apparaît pas. À côté de
**E-mail**, **Utiliser noreply** propose l’adresse noreply GitHub ou GitLab de
chaque compte connecté, pour que les commits montrent l’image de votre compte sans
publier votre vraie adresse ; une fois que vous en utilisez une, le même menu
rétablit l’adresse que vous aviez avant. Vient ensuite un résumé de ses **comptes
connectés** — une ligne par hôte avec *Connecté*, *Jeton expiré ou en erreur*,
*Injoignable* ou *Non connecté*, et **Connecter** ou **Renouveler**, qui ouvrent
Comptes connectés sur cet hôte — et l’IA qu’utilise le profil.

Le résumé vérifie discrètement, sans fenêtre de connexion, à chaque ouverture de la
page ou changement de jeton ; il ne sonde jamais en continu. Ce qu’il trouve sert
aussi au menu latéral : **Comptes connectés** affiche un petit compteur d’alerte
quand un jeton a été refusé ou a échoué, et seulement pour les vérifications déjà
faites par les Paramètres. Un hôte injoignable ne compte pas — le jeton peut être
bon.

![Modification du profil Travail pendant que l'application en utilise un autre : le bandeau ambre, et le bouton de liaison qui nomme Travail](../../screenshots/settings-profile-band.webp)

## L'IA est partagée

Un profil n'a pas besoin de sa propre IA : une [IA
générale](ai.md#une-ia-pour-tous-les-profils) sert tous les profils, et un
profil n'opte pour la sienne que lorsqu'il le faut. Ce choix couvre tout : un
profil sur l'IA générale écrit aussi comme l'IA générale est réglée — style de
commit, règles supplémentaires pour les commits, discussion du dépôt. Un profil qui a besoin
d'un autre style reçoit sa propre IA, une copie de la générale qu'il peut
ensuite modifier. Tout cela se modifie sur la page **IA** ; la page Profil
indique seulement quelle IA le profil utilise et y renvoie.

## Chaque profil, ses propres comptes

En plus d’un jeton, un profil peut **lier** une connexion déjà présente sur la
machine — depuis l’assistant d’identifiants de git ou la CLI GitHub — dans
Paramètres → Comptes connectés. Un lien appartient à un seul profil : un nouveau
profil démarre déconnecté, et un compte qu’un autre profil détient déjà est refusé,
si bien que deux profils peuvent détenir deux comptes GitHub (ou Azure DevOps) côte
à côte. Un hôte lié n’a pas besoin de jeton, donc son champ de jeton reste caché
derrière **Utiliser plutôt un jeton d’accès personnel**. **Créer un jeton**, à côté
du libellé du champ, ouvre la page des jetons de l’hôte. Voir
[Hébergement](hosting.md#jetons).

## Rattachement par dépôt

Un dépôt peut être **rattaché à un profil**, pour qu'une récupération en
arrière-plan s'authentifie toujours avec le bon compte — même pendant que vous
regardez un dépôt qui appartient à l'autre.

La règle est simple : **les actions d’hébergement d’un dépôt s’exécutent toujours
sous le profil auquel il est rattaché.** Fetch, pull et push ; la liste des pull
requests et chaque page derrière elle — détail, fichiers, checks et leurs journaux,
commentaires et réponses, approuver, demander des modifications, fusionner ; créer
ou recibler une pull request et soumettre une pile ; les badges de CI dans le
graphe ; issues, jalons et releases ; les work items Azure Boards. Le profil actif
dans la barre de titre n’a aucune importance, pas plus que l’onglet au premier plan.
Un dépôt qui n’est pas rattaché utilise le profil actif.

La [fenêtre de clonage](cloning.md) rattache un nouveau dépôt pour vous : son onglet
de fournisseur liste les dépôts, clone puis rattache sous le **profil choisi dans
la fenêtre** (l’actif, sauf si vous le changez). Changez le sélecteur et la liste se
recharge sous ce profil.

**Ajouter un distant** fonctionne de la même façon pour un dépôt que vous avez déjà.
Son sélecteur part du profil auquel le dépôt est rattaché (sinon de l’actif).
Choisissez-en un autre, et la création du dépôt sur l’hôte, le push qui suit et tout
appel d’hébergement ultérieur s’exécutent sous ce nouveau choix : le dépôt y est
rattaché dès que le distant est ajouté. Coller une URL ne change aucun rattachement.

Quand un profil rattaché n’a pas d’identifiant pour un hôte, l’erreur le dit
nommément — *Aucun compte GitHub n’est lié au profil « Travail » auquel ce dépôt est
rattaché* — au lieu de désigner le profil actif, quel qu’il soit.

Ce que le rattachement ne peut pas faire :
- Il choisit lequel de *vos* identifiants enregistrés est utilisé ; il n’en crée
  pas. Un profil rattaché sans jeton ni lien pour cet hôte ne reçoit aucun
  identifiant — il n’emprunte jamais celui du profil actif, et l’assistant
  d’identifiants de git est lui aussi coupé pour ce distant, si bien que fetch, pull
  et push partent sous personne plutôt que sous le compte que détient le
  gestionnaire d’identifiants de la machine. Un dépôt privé échoue alors avec une
  erreur qui nomme le profil rattaché, jusqu’à ce qu’il ait un identifiant pour
  lui. Comme un jeton, partir sous personne couvre tout le serveur du distant — ses
  autres dépôts, une redirection, Git LFS — et aucun autre serveur à la même
  adresse. Les distants sur un hôte qu’aucun profil ne peut servir, et les dépôts
  non rattachés, sont laissés à l’assistant de git comme avant.
- Les notifications sont la boîte de réception du compte lui-même, pas d’un dépôt :
  elles viennent toujours du profil actif.

Les jetons vivent dans le [trousseau de votre système](security.md), jamais dans
le fichier de paramètres.

**Voir aussi :** [Sécurité et secrets](security.md) · [Hébergement](hosting.md)
