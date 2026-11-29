---
title: Fonctions IA
category: IA
order: 80
summary: Optionnelles, indépendantes du fournisseur, et ancrées dans votre code réel.
keywords: ia ai openai anthropic ollama llm local message de commit expliquer explain revue review wiki ancré grounded comptes compte clé api abonnement cli claude codex gemini modèles lent timeout délai prend plus de temps continuer à attendre annuler ne répond pas ollama fermé changer de compte autre compte préférences d’écriture style de commit instructions personnalisées co-auteur survol expliquer ia propre ia générale
source: 455a69a7c540f74e441ce9131884ae2d46a55c76
---

# Fonctions IA

Chaque fonction d'IA est **optionnelle** et désactivée tant que vous n'avez pas
configuré de fournisseur. Rien n'est envoyé nulle part tant que vous ne demandez
pas quelque chose de précis.

![Les paramètres d'IA](../../screenshots/settings-ai.webp)

## Une IA pour tous les profils

L'IA se configure une fois, dans **Paramètres → IA**, et tous les [profils](profiles.md)
l'utilisent : un profil créé plus tard a déjà l'IA, sans compte à rajouter. La
page liste chaque profil et indique s'il suit cette **IA générale**.

Un profil peut utiliser **sa propre IA** à la place — un profil professionnel
qui doit passer par le compte de l'entreprise, pour des raisons de coût ou de
politique de données, ou qui écrit ses commits autrement. Sur la page **Profil**
de ce profil, sous *IA de ce profil*, passez de **Générale** à **Propre** : elle
part d'une copie de toute l'IA générale — comptes, clés et préférences — et tout
cela n'appartient ensuite qu'à ce profil. Revenir à **Générale** la supprime,
après confirmation, et laisse l'IA générale telle qu'elle était.

Un profil utilise une IA **entière** : la générale, ou la sienne, jamais un
mélange. Les comptes et les modèles *et* la façon dont l'IA écrit et ce que la
discussion peut faire viennent du même endroit, si bien que changer le style de
commit de l'IA générale le change pour tous les profils qui la suivent.

Toutes les IA se configurent sur cette seule page. La barre **Modification de**
en haut choisit laquelle : l'IA générale, ou celle d'un profil (*IA propre de
Travail*). **Configurer l'IA propre** sur la page Profil, ou **Modifier son IA
propre** dans la liste des profils, ouvre la page sur celle-là. La page Profil
montre seulement quelle IA le profil utilise et ce qui répond — elle n'héberge
jamais l'éditeur, ni aucune option d'IA à elle.

![L'IA d'un profil sur sa page Profil : Générale ou Propre, ce qui répond, et le moyen de la configurer](../../screenshots/settings-profile-ai.webp)

Sous les comptes, la même page contient la façon dont cette IA **écrit** et ce
qu'elle peut faire, en sections :

| Section | Contient |
|---|---|
| **Messages de commit** | Le style de commit — Conventional, Gitmoji et Ticket en cartes avec une ligne d’exemple, les autres sous *Autres styles* — *Générer la description du commit*, la ligne de co-auteur, **Règles supplémentaires pour les commits** et un aperçu |
| **Expliquer et survol** | Style des explications, *Expliquer le code au survol* et sa touche de modification |
| **Conflits et branches** | Style de résolution des conflits, style de nommage des branches, chacun avec un exemple du résultat |
| **Discussion du dépôt** | Si la discussion est activée, ce qu'elle lit, les actions qu'elle peut proposer — voir [Discussion du dépôt](repo-chat.md#paramètres) |

Une ligne au-dessus des sections indique quelle IA vous modifiez et qui elle
atteint : *IA générale · s’applique à Travail et Perso*, ou celle propre à un
profil.

Les **Règles supplémentaires pour les commits** — *Instructions personnalisées* jusqu’à la 4.60 — ne s’ajoutent qu’à la génération des messages de commit : le chat, les explications, les revues et les noms de branche ne les lisent pas. L’aperçu est un exemple fixe, pas un appel au modèle : il montre la forme du style choisi, pas ce que l’IA écrira pour votre modification.

**La ligne de coauteur est activée par défaut** et peut être désactivée. Elle
ajoute une ligne `Co-authored-by:` aux commits faits dans GitHuttBr, et le champ
**Coauteur** dit qui : n’importe quel `Nom <email>`. Une valeur sous une autre forme
n’ajoute rien, et le champ le signale.

![Messages de commit](../../screenshots/settings-ai-commits.webp)

Le sélecteur de style du compositeur et les sélecteurs de modèle et
d'approbation de la discussion écrivent dans la même IA que celle que lit le
profil : la générale, ou celle du profil.

La mise à jour depuis une version où chaque profil avait sa propre IA ne fait
rien perdre : l'IA du profil en cours d'utilisation devient l'IA générale, et
tout autre profil dont l'IA était différente la garde comme IA propre.

**Mise à jour depuis la 4.59 ou antérieure**, où les préférences d'écriture
étaient propres à chaque profil : une seule fois, les préférences du profil en
cours d'utilisation (ou, s'il a sa propre IA, celles du premier profil sur l'IA
générale) passent sur l'IA générale. Les profils qui ont leur propre IA gardent
les leurs. **La limite :** si deux profils sur l'IA générale écrivaient
différemment — un profil professionnel en `ticket` et un personnel en
`conventional` —, les deux écrivent désormais comme celui qui a été repris. Pour
garder la différence, donnez à l'un d'eux sa propre IA et redéfinissez-y son
style.

## Fournisseurs

Un **compte** est une façon d'atteindre un modèle : un fournisseur, où le
joindre, et comment il s'authentifie. Vous pouvez en configurer plusieurs et ils
coexistent — une clé professionnelle, une personnelle, un modèle local, une CLI
à laquelle vous êtes déjà connecté.

Les préréglages couvrent **OpenAI, Anthropic, Google Gemini, OpenRouter, Groq,
Mistral** et **Ollama** (entièrement local), ainsi que tout point de terminaison
compatible OpenAI.

**Une clé ne quitte jamais cette machine en clair.** Un compte avec clé joint
son endpoint en `https://`, ou en `http://` simple uniquement sur cet ordinateur
(`localhost`, `127.x`, `::1`). Un appel qui enverrait la clé en `http://` vers
un autre hôte est refusé avant que quoi que ce soit ne parte, et le dit. Un
endpoint sans clé — Ollama sur une autre machine de votre réseau — continue de
fonctionner en `http://`.

Anthropic utilise sa propre API `/v1/messages` plutôt qu'un appel de forme
OpenAI : les modèles Claude fonctionnent vraiment au lieu d'en donner
l'apparence. Gemini est joint via le point de terminaison compatible OpenAI de
Google.

### La liste des fournisseurs

Chaque fournisseur enregistré est une carte : une lettre pour son fournisseur,
son nom et, dessous, ce qu’il utilise réellement — deux comptes du même
fournisseur se distinguent ainsi sans en ouvrir aucun.

| Type de fournisseur | Deuxième ligne |
| --- | --- |
| Abonnement ou CLI locale | `CLI claude · sonnet` — la commande, puis le modèle |
| Ollama ou serveur personnalisé | `http://localhost:11434 · qwen3:8b` — l’adresse, puis le modèle |
| API hébergée | `gpt-4o-mini · 41 modèles` — le modèle, et combien le fournisseur en a listé |

Le nombre de modèles n’apparaît qu’une fois que le fournisseur a listé ses
modèles ; la liste intégrée sur laquelle GitHuttBr se replie est une estimation,
pas un décompte. Le badge d’état est à droite. La carte que vous modifiez a un
bord d’accent ; une carte qui ne répond pas a un bord rouge et sa raison sous le
nom, terminée par **Tester à nouveau**. Cliquez sur une carte pour l’ouvrir dans
l’éditeur sous la liste.

### Ajouter et modifier un fournisseur

Un fournisseur enregistré à moitié rempli était un piège discret : une clé vide
pouvait finir par être utilisée, et rien ne répondait. Rien sur cette carte
n'est donc enregistré pendant la saisie.

**Ajouter un fournisseur** ouvre une carte marquée **Brouillon · non enregistré**, au bord en
pointillés. Renseignez le fournisseur, la clé, le point d'accès et le modèle,
puis choisissez **Tester et enregistrer**. GitHuttBr liste d'abord les modèles
du fournisseur avec cette clé — la même requête que le bouton d’actualisation à côté de **Modèle** — et
n'enregistre que s'il répond. Vous voyez **Connecté · N modèles**, et le
fournisseur rejoint la liste comme **Prêt**.

Quand le test échoue, la carte affiche **Connexion impossible** avec la
raison donnée par le fournisseur (une clé refusée, `401` ; un serveur arrêté) et
**Rien n'a été enregistré.** Corrigez le champ et testez à nouveau, choisissez
**Enregistrer quand même** pour le garder tel quel — il apparaît alors comme
**Ne répond pas** — ou **Annuler**, qui ne laisse aucune trace.

Modifier un fournisseur enregistré fonctionne de la même façon. Un bandeau
indique **Modifications non enregistrées — rien ne change tant que vous n'enregistrez pas**, et chaque champ touché est marqué
**· modifié**. **Annuler les modifications** rétablit les valeurs
enregistrées ; **Tester et enregistrer** teste et enregistre. Choisir un autre
fournisseur, en ajouter un ou ouvrir **Utiliser mon abonnement** avec des modifications en
attente demande **Enregistrer les modifications de « … » ?** — **Enregistrer**, **Annuler les modifications**
ou **Continuer à modifier**. Fermer les Paramètres garde le brouillon en
mémoire : il est encore là à votre retour, et n'est jamais écrit sur le disque.

Les clés sont enregistrées exactement comme avant, dans votre trousseau, et
seulement à l'enregistrement. L'erreur d'un fournisseur s'affiche avec la clé et
tout ce qui ressemble à un jeton masqués.

![Ajouter et modifier un fournisseur](../../screenshots/ai-provider-draft.webp)

![Modifier un fournisseur enregistré : l’adresse a changé et n’est pas encore enregistrée](../../screenshots/ai-provider-editing.webp)

| Type de fournisseur | Ce que vérifie **Tester et enregistrer** |
| --- | --- |
| Clé d'API ou serveur local (Ollama, point d'accès personnalisé) | Liste les modèles ; un succès signifie que le point d'accès a répondu avec cette clé |
| Abonnement (Codex, Claude Code) | Envoie le court prompt de test décrit plus bas, sur le quota de votre forfait |
| CLI locale | Cherche la commande dans votre `PATH` ; un chemin saisi est enregistré sans vérification |

### Badges d'état

Chaque fournisseur de la liste porte un badge, déduit de ce que la page sait
déjà — le dernier test, ou la liste de modèles récupérée de toute façon. Rien
n'est interrogé en arrière-plan.

| Badge | Signification |
| --- | --- |
| **Prêt** | Le dernier test ou la dernière liste de modèles a réussi |
| **Ne répond pas** | La dernière tentative a échoué ; la raison figure sur la ligne en dessous, avec **Tester à nouveau** |
| **Pas de clé** | Le fournisseur exige une clé d'API et n'en a pas |
| **Non vérifié** | Rien ne l'a encore interrogé — un abonnement tant qu'il n'est pas testé, ou une liste non récupérée |

**La limite :** un badge n'est pas plus récent que sa dernière vérification. Un
fournisseur qui ne répond plus depuis une heure reste **Prêt**
jusqu'à ce que quelque chose l'interroge à nouveau — choisissez
**Tester la connexion** sur sa carte pour en être sûr. Une **CLI locale** avec un
chemin saisi reste **Non vérifié**, car prouver qu'elle marche
coûterait un prompt.

### Le fournisseur utilisé

Un fournisseur répond à toute tâche qui n’a pas son propre fournisseur dans
**Modèle par tâche**. Sa carte se termine par un **Utilisé** vert, là où les autres cartes ont
**Utiliser**, et reste à sa place dans la liste. Le vert ne signifie qu’utilisé :
un fournisseur qui répond mais n’est pas utilisé affiche **Prêt** dans un
gris-bleu discret. L’IA générale et un
profil doté de sa propre IA ont chacun leur fournisseur utilisé ; la liste change
celui que vous modifiez.

Chaque autre fournisseur enregistré a un bouton **Utiliser** à droite de sa
ligne, à côté de son badge. Un clic le rend utilisé et enregistre aussitôt : le
fournisseur qui répond est un choix, pas une modification, il n’attend donc pas
**Tester et enregistrer**. La fiche de ce fournisseur ne s’ouvre pas, et une
fiche avec des modifications non enregistrées les garde.

**La limite :** **Utiliser** ne teste rien. Un fournisseur marqué **Pas de clé**
ou **Ne répond pas** peut être utilisé — exprès, avant de corriger sa clé — et
son badge continue de le dire ; la tâche IA suivante échoue avec la raison de ce
fournisseur. Un brouillon n’a pas de bouton **Utiliser** : ce n’est un
fournisseur qu’une fois enregistré.

### L'IA utilisée, depuis la barre d'état

Un profil qui a sa propre IA ignore le fournisseur utilisé par l'IA générale :
en utiliser un autre sur l'IA générale ne change rien pour ce profil, et hors
des paramètres rien ne le disait. La barre d'état, en bas d'un dépôt, le dit
désormais. Son bouton **IA :** _fournisseur_ nomme le fournisseur qui répond
pour le profil actif, avec un point pour son état — vert **Prêt**, rouge **Ne
répond pas**, ambre **Pas de clé**, gris **Non vérifié**. Quand le fournisseur est **Prêt**,
tout le bouton passe au vert, pour qu’une IA qui fonctionne ne semble pas éteinte.

Un clic ouvre un petit panneau :

| Partie | Ce qu'elle montre |
| --- | --- |
| En-tête | Le profil actif, et s'il **suit l'IA générale** ou **a sa propre IA** |
| Une ligne par fournisseur | Chaque fournisseur enregistré de cette IA, avec son modèle et son état ; celui qui ne répond pas affiche la raison sur une deuxième ligne |
| **Utilisé** / **Utiliser** | Le fournisseur qui répond maintenant, et un changement en un clic sur chacun des autres |
| **Configurer l'IA** | Ouvre **Paramètres → IA** |
| **Utilisation et coût** | Ouvre l'onglet *Statistiques* des paramètres du dépôt |

**Utiliser** écrit là où le profil lit son IA. Sur un profil qui suit l'IA
générale, il modifie l'IA générale — donc chaque profil qui la suit ; sur un
profil qui a sa propre IA, il ne modifie que la sienne. Les tâches qui ont leur
propre fournisseur le gardent. **Échap** ferme le panneau, et le bouton est
masqué tant que l'IA est désactivée.

![L'IA utilisée depuis la barre d'état : le profil, son IA et chaque fournisseur avec son état](../../screenshots/statusbar-ai.webp)

**Les limites :** le point est déduit de la liste de modèles que l'app a
récupérée de toute façon (conservée jusqu'à un jour) et ne teste jamais rien ;
un fournisseur qui ne répond plus peut donc encore afficher **Prêt** — tester la
connexion dans les paramètres est le moyen d'en être sûr. Tant que les
paramètres n'ont pas été ouverts, la fenêtre ne détient pas les clés
elles-mêmes, si bien qu'un fournisseur sans clé peut y afficher **Non vérifié**
ou **Ne répond pas** au lieu de **Pas de clé**. Comme **Utiliser** dans les
paramètres, ce changement ne teste pas le fournisseur qu'il met en service.

### Utiliser un abonnement plutôt qu'une clé d'API

Dans **Paramètres → IA**, choisissez **Utiliser mon abonnement**. Au [premier
lancement](first-run.md), la carte **Mon abonnement** de l’étape IA trouve
Claude Code ou Codex et le teste en une seule étape, et revient à cette même
configuration quand aucun n’est trouvé. Sélectionnez le forfait que vous
utilisez, puis ouvrez **Documentation** pour les instructions d’installation du
fournisseur. Une fois installé, choisissez **Connecter ChatGPT (Codex)** ou
**Connecter Claude (Claude Code)**. Le CLI du fournisseur ouvre sa page de
connexion dans votre navigateur et enregistre sa propre session. Une session
d’abonnement existante est réutilisée. **Annuler** arrête une connexion en
attente. Une connexion qui prend plus de trois minutes s’arrête et peut être
relancée.

| Forfait | CLI requis | Connexion depuis un terminal |
| --- | --- | --- |
| ChatGPT avec accès à Codex | Codex CLI | `codex login` puis choisir ChatGPT |
| Claude avec accès à Claude Code | Claude Code | `claude auth login` puis choisir votre compte d’abonnement |

La connexion teste aussi la session. Si vous vous êtes connecté depuis un
terminal, choisissez **Tester la connexion**. GitHuttBr vérifie la méthode de
connexion du CLI et envoie un court prompt de test depuis un répertoire
temporaire vide. La requête est décomptée de l’allocation de votre fournisseur.
Après **Connecté**, choisissez **Ajouter un fournisseur**. Le premier compte de
l’IA générale est mis **Utilisé**. Pour une configuration existante, choisissez
**Utiliser** sur sa ligne ou attribuez des fonctions une à une plus bas. Pour
passer la configuration au premier lancement, choisissez **Passer, sans IA** et
revenez dans les Paramètres quand vous serez prêt.

Si GitHuttBr ne trouve pas le CLI, installez-le ou saisissez le chemin complet
de son exécutable et testez à nouveau. Si la connexion a expiré ou si le CLI
utilise une clé d’API, connectez-vous avec le compte d’abonnement. Si vous
atteignez une limite d’utilisation, attendez que le quota du fournisseur se
renouvelle.

![Utiliser mon abonnement](../../screenshots/ai-subscription.webp)

Pour une configuration manuelle, choisissez le fournisseur **CLI locale** pour
répondre avec une CLI d’agent déjà installée et connectée sur cette machine —
`claude`, `gemini`, `codex` ou `devin`. GitHuttBr lance le binaire avec votre
requête et lit sa réponse ; aucune clé d’API à coller, aucun jeton stocké.

GitHuttBr n'exécute qu'une commande que vous avez configurée comme compte, et
toujours avec une liste d'arguments plutôt qu'un shell : rien dans un diff ou un
nom de branche ne peut être interprété comme une commande.

Chaque appel lance la CLI avec le dépôt comme répertoire de travail, pour que
des CLI d’agent comme Devin puissent ouvrir les fichiers dont vous parlez au
lieu de répondre à l’aveugle. Les fonctions sans dépôt (génération de thèmes) la
lancent depuis le répertoire propre de l’application.

> **Ce n'est pas plus privé qu'une clé d'API.** Vos requêtes atteignent toujours
> le même fournisseur, sous votre propre compte, exactement comme avec une clé.
> Ce qui change, c'est la facturation et la configuration, pas la destination du
> texte.

Si la commande n'est pas dans votre `PATH`, saisissez son chemin complet sur le
compte.

### Modèle par tâche

Sous **Modèle par tâche**, chaque fonction — messages de commit, chat,
expliquer, revue de PR, résolution de conflits, wiki, thèmes — peut viser son
propre compte et son propre modèle. Laissez une ligne sur **Fournisseur utilisé**
pour suivre le fournisseur marqué **Utilisé**. Un modèle économique pour les
messages de commit et un modèle puissant pour le chat est le partage habituel.

### Avis de mise à jour

En venant d'une version antérieure aux comptes, ceci s'affiche une fois. Le fournisseur et la clé que vous aviez deviennent le premier compte ; rien n'est à reconfigurer à la main.

![Avis de mise à jour](../../screenshots/ai-accounts-notice.webp)

## Modèles

Les listes de modèles viennent du fournisseur lui-même et sont mises en cache un
jour ; le bouton d’actualisation à côté de **Modèle** en actualise une immédiatement. Sous la liste,
GitHuttBr indique d'où elle vient : en direct, depuis le cache (avec la date), ou
la liste intégrée de repli et pourquoi.

La liste est filtrée aux modèles capables de répondre à une requête de chat : les
modèles d'embeddings, de parole et d'image en sont exclus. Chaque champ de modèle
accepte aussi du texte libre, si bien qu'un modèle en préversion, un déploiement
privé ou une étiquette Ollama fraîchement téléchargée reste utilisable même si le
fournisseur ne l'annonce pas.

Un fournisseur auquel vous n'avez pas encore donné de clé, ou injoignable, se
rabat sur une petite liste intégrée plutôt que sur une liste déroulante vide.

Aucun fournisseur ne publie de liste classée ou triée sur le volet ; la mise en forme est donc celle de GitHuttBr : les instantanés datés sont repliés sur le modèle dont ils sont un instantané (`gpt-4o` couvre `gpt-4o-2024-08-06`), et le reste est trié du plus récent au plus ancien plutôt qu'alphabétiquement. **Afficher tous les modèles**, en bas de la liste, ramène tout ce que le fournisseur a renvoyé.

## Ce que cela sait faire

| Fonction | Ce que vous obtenez |
|---|---|
| **Message de commit** | Un résumé (et un corps optionnel) à partir de votre diff indexé, dans le style que vous avez choisi |
| **Expliquer ce fichier** | Une explication en langage clair dans un panneau latéral — Normal, Concis, ELI5… et même Pirate |
| **Survoler pour comprendre** | Maintenez <kbd>⇧</kbd> et pointez un identifiant pour une explication d'une ligne, plus les lignes dont elle s'inspire |
| **Modification IA de la sélection** | Sélectionnez des lignes dans un fichier, décrivez le changement, et le modèle réécrit uniquement ces lignes dans le brouillon de l’éditeur |
| **Résolution de conflit** | Propose une fusion dans la sortie éditable — n'applique jamais automatiquement |
| **Revue de PR** | Résume un diff et signale les risques, chacun ancré à un vrai `path:line` |
| **Description de PR** · **noms de branche** | Rédigés à partir des commits et du diff de la branche |
| **Thèmes** · **palettes de graphe** | Générés à partir d'une consigne |
| **Indexation intelligente** | Des suggestions sur ce qui a sa place dans ce commit |
| **[Discussion du dépôt](repo-chat.md)** | Questions ancrées et modifications de fichiers relues, suivies d’actions Git validées |
| **Assistant de configuration IA** | Génère des fichiers de configuration d'assistant (instructions, agents, hooks) pour le dépôt — le bouton baguette dans l'en-tête du panneau de discussion |

### Modifier uniquement les lignes sélectionnées

Dans la vue du fichier, faites glisser sur les lignes à changer et appuyez sur
**Modification IA…** (ou faites un clic droit sur une ligne et choisissez-la
dans le menu). Une barre en bas affiche la plage sélectionnée et reçoit votre
instruction — « renomme cette variable », « ajoute des vérifications de null »,
« traduis ces chaînes ». Le modèle voit les lignes sélectionnées plus un peu de
contexte autour et ne renvoie que le remplacement de cette plage, qui arrive
dans le **brouillon de l’éditeur** et non sur le disque. Vous le relisez là et
l’enregistrez ou l’abandonnez par le flux d’édition normal : rien n’est écrit
tant que vous ne le décidez pas. Cela fonctionne avec tous les backends
configurés, pas seulement les CLI d’agent, car la réponse est du texte, pas un
appel d’outil. Les limites : une seule plage contiguë à la fois, pas de création
ni de suppression de fichiers entiers, et une sélection qui chevauche plusieurs
hunks d’un diff est refusée — sélectionnez plutôt dans la vue du fichier.

## Ancré, pas devinant

La revue voit le diff comme des **sections étiquetées** et ne peut citer que ces
étiquettes ; GitHuttBr résout ensuite chaque étiquette vers un fichier et une ligne
réels. Un modèle qui invente un emplacement est **rejeté et réinterrogé** : les
observations pointent donc toujours vers du code qui existe.

Le survol pour comprendre ne lit qu'une fenêtre numérotée autour du jeton — dans
un diff, uniquement les sections visibles à l'écran — si bien que, lorsqu'une
définition vit ailleurs, il le dit au lieu de l'inventer. Les réponses sont mises
en cache par version de fichier.

[Discussion du dépôt](repo-chat.md) fonctionne de la même manière : il ne peut
citer que les extraits qu’on lui a fournis, et la requête en deux passes les
choisit dans la liste des fichiers suivis par Git, pas dans quoi que ce soit
écrit par le modèle. Quand il propose un changement, GitHuttBr valide des
actions exactes sur les fichiers, calcule leurs diffs en local, puis exécute les
actions Git qui suivent selon la politique d’approbation configurée.

**Les fichiers secrets masqués ne sont jamais envoyés.** Pas plus que les
fichiers couverts par les règles de masquage des secrets — y compris un fichier
que vous épinglez au chat à la main, refusé avec une raison au lieu d’être lu.

## Quand un modèle est lent, ou ne répond plus

Un modèle local sur un portable peut mettre une minute pour un message de
commit, et un modèle qui « réfléchit » avant de répondre met plus longtemps
encore — mais un serveur fermé en pleine requête ne devrait pas vous laisser
fixer une roue qui tourne.

| Ce qui se passe | Ce que vous voyez |
|---|---|
| Aucune réponse après 30 secondes | *« {compte} met plus de temps que prévu à répondre. »*, avec **Continuer à attendre**, **Utiliser {autre compte}** et **Annuler**. Continuer à attendre redemande une minute plus tard si la requête tourne encore |
| Un serveur local (Ollama, LM Studio, llama.cpp…) est fermé pendant qu'il travaille | En quelques secondes : *« {compte} ne répond pas. Est-il toujours en cours d’exécution ? »*, avec un bouton pour chaque autre compte prêt à l'emploi, et **Annuler** |
| Le serveur était déjà fermé au moment de la demande | La même chose, tout de suite |

**Utiliser {autre compte}** annule la requête et envoie la même à ce compte,
avec son modèle par défaut — le message de commit, la revue ou la réponse de la
discussion arrive comme si vous l'aviez demandée là. Vos réglages ne changent
pas : la requête suivante repart vers le compte choisi pour cette tâche.

Cela couvre toutes les fonctions d'IA — messages de commit, discussion, revue,
explication, conflits, thèmes, le wiki — parce qu'elles passent toutes par le
même appel.

## Limites

- **Seuls les serveurs locaux sont surveillés pour savoir s'ils ont été
  fermés.** Un fournisseur cloud en panne échoue avec sa propre erreur ; un
  appel cloud simplement lent reçoit l'invite *plus de temps que prévu* comme
  n'importe quel autre. Un serveur local occupé, mais pas fermé, compte comme
  vivant : seule une connexion refusée ou coupée met fin à l'appel plus tôt.

- Les listes de modèles de repli vieillissent entre deux versions. C'est à cela
  que sert la récupération en direct ; le repli ne couvre que le cas où elle est
  impossible.
- Le filtrage de la liste d'un fournisseur vers les modèles de chat se fait par
  nom : un modèle de chat au nom inhabituel peut être écarté. Saisissez-le
  vous-même.
- Un compte CLI ne peut pas rapporter la consommation de jetons si la CLI ne le
  fait pas ; les chiffres d'usage et de coût dans les paramètres sous-estimeront
  donc ces appels.
- Les réponses via CLI sont plus lentes qu'un appel direct à l'API : le binaire
  démarre une session entière à chaque requête.
- Les clés sont stockées par compte dans le trousseau de votre système.
  Supprimer un compte supprime sa clé — il demande d’abord, et c’est
  irréversible.
- Le **seul** compte peut aussi être supprimé — un fournisseur qui ne répond
  plus ne devrait pas obliger à en inventer d'abord un second. Un compte vierge
  prend sa place jusqu'à ce que vous en configuriez un, et la confirmation le
  dit. Seul ce compte vierge, intact, n'a rien à supprimer.
- Revenir à une version antérieure à l'IA générale perd les clés de l'IA
  générale : cette version ne sait pas où elles sont conservées et les abandonne
  en enregistrant. Les comptes restent ; saisissez à nouveau les clés. L'IA
  propre d'un profil n'est pas touchée.

**Voir aussi :** [Discussion du dépôt](repo-chat.md) · [Wiki du dépôt](repo-wiki.md) · [Sécurité et secrets](security.md)
