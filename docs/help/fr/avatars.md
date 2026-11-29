---
title: Avatars d’auteur
category: Personnalisation
order: 103
summary: Les photos Gravatar, puis les photos de profil GitHub, puis un avatar blob généré — et un visage dans la barre de titre qui réagit au dépôt.
keywords: avatar avatars gravatar github noreply photo de profil enterprise ghes blobatar auteur photo image identicon visage hors ligne offline confidentialité vie privée e-mail hachage hash humeur expression animation mouvement triste fâché content pensif effrayé incertain malade endormi détaché stash dormant
source: ec587929d824af09cf5aab163bcec541e1fb94d8
---

# Avatars d’auteur

Une liste de commits est un mur de noms, et les noms se lisent lentement. Une
image à côté de chacun transforme « qui a écrit ça » en une question à laquelle on
répond d’un coup d’œil. GitHuttBr en met une sur chaque auteur qu’il affiche : dans
la colonne auteur du graphe, dans les détails du commit à côté de l’auteur et de
chaque co-auteur, dans le sélecteur de co-auteurs pendant la rédaction, dans le
sélecteur de profils, et à côté de chaque profil dans les Paramètres.

## D’où vient l’image

Trois sources, essayées dans cet ordre. La première qui a une image l’emporte :

| Source | Quand elle est utilisée |
|---|---|
| **Gravatar** | L’e-mail du commit a un compte Gravatar. Récupéré en HTTPS, à partir d’un hachage SHA-256 de l’e-mail en minuscules. Ignoré pour les adresses noreply de GitHub, que personne n’y enregistre. |
| **GitHub** | L’e-mail est une adresse noreply de GitHub, ou le dépôt est sur GitHub ou sur un GitHub Enterprise Server pour lequel votre profil a un jeton, et l’e-mail appartient à un compte de ce serveur. |
| **Avatar généré** | Tout le reste — aucune photo nulle part, pas de réseau, ou recherches désactivées. Dessiné localement depuis l’e-mail, jamais téléchargé. |

Gravatar passe en premier parce qu’il ne coûte qu’une requête d’image, et une
adresse que quelqu’un y a enregistrée porte une image choisie exactement pour cela.
GitHub vient en second parce que, pour la plupart des adresses, il faut un appel
d’API.

### Comment GitHub trouve l’image

Un commit contient un nom et un e-mail, jamais un compte : l’image doit donc être
retrouvée à partir de l’e-mail. Il y a deux chemins, selon l’adresse :

- **Une adresse noreply** — `12345+login@users.noreply.github.com`, ou l’ancienne
  forme `login@users.noreply.github.com` — nomme son compte directement. GitHuttBr
  la transforme aussitôt en adresse de l’image
  (`avatars.githubusercontent.com/u/12345`, ou `github.com/login.png` pour
  l’ancienne forme) et ne charge que l’image. Pas de jeton, pas d’appel d’API, et
  cela marche dans n’importe quel dépôt, où qu’il soit hébergé.
- **Toute autre adresse** est recherchée sur le serveur du dépôt lui-même, avec le
  jeton de votre profil pour ce serveur : GitHuttBr demande un commit de cet auteur
  (`GET /repos/{owner}/{repo}/commits/{sha}`, ou, quand ce commit n’a pas été
  poussé, le commit le plus récent avec cet e-mail), et le serveur répond avec le
  compte auquel il appartient — ce qu’il fait aussi pour afficher le commit sur son
  propre site. Cela ne trouve un compte que si l’e-mail est **ajouté et vérifié sur
  ce compte**. Une adresse personnelle avec laquelle vous committez mais que vous
  n’avez jamais ajoutée à GitHub ne vous y est pas liée, et aucun client ne peut la
  retrouver.

Le graphe demande par lots — une requête par dépôt pour tous les auteurs à l’écran,
chaque auteur une seule fois — et au plus quatre requêtes à la fois. Si le serveur
indique que la limite de requêtes est épuisée, GitHuttBr cesse d’interroger ce
serveur jusqu’à l’heure qu’il donne, puis réessaie.

**Les images GitHub apparaissent une fois vos jetons déverrouillés.** Les jetons
enregistrés dans le trousseau restent chiffrés jusqu’à ce que vous fassiez quelque
chose qui en demande un — ouvrir les Paramètres, pousser, lister les pull requests.
Dessiner une image n’en fait pas partie : cela n’ouvre jamais de lui-même la demande
du trousseau, donc juste après le lancement les auteurs reçoivent leur Gravatar ou
le visage généré, et votre avatar de la barre de titre le sien, généré. Dès que les
jetons sont déverrouillés, les images qui les attendaient redemandent — dans le
graphe comme dans la barre de titre.

D’ici là, GitHuttBr ne peut pas savoir quels serveurs ont un jeton enregistré sans
déchiffrer le stockage, et un jeton enregistré l’emporte sur une connexion de la
machine (l’assistant d’identifiants de git ou la CLI GitHub) — donc, tant qu’il
existe un stockage chiffré qui pourrait en contenir un, il attend le déverrouillage
plutôt que d’interroger GitHub sous ce qui pourrait être un autre compte. **Cela
inclut un profil connecté uniquement par une connexion de la machine**, quand le
même ordinateur a enregistré d’autres secrets dans le trousseau (une clé d’IA, le
jeton d’un autre profil) : ses images GitHub arrivent après le premier
déverrouillage, pas au lancement. Les adresses noreply n’ont besoin d’aucun jeton et
s’affichent tout de suite.

Quand il n’y a aucun stockage chiffré à attendre — rien d’enregistré dans le
trousseau, ou le trousseau refusé (dans l’explication ou dans **Paramètres →
Sécurité et confirmations**) —, la connexion de la machine et tout jeton saisi
pendant cette session sont tout ce qui existe, et ils servent dès le départ. Un
trousseau activé mais indisponible sur ce système (un bureau Linux sans Secret
Service) n’est découvert qu’à la première vraie tentative de déverrouillage —
dessiner une image ne demande jamais rien au trousseau, car sur macOS cette question
est elle-même la demande —, donc là les images attendent le premier push, la
première liste de pull requests ou la première visite des Paramètres, puis utilisent
la connexion de la machine. Un jeton saisi pendant que le trousseau était
indisponible ne vit qu’en mémoire pour la session, et sert immédiatement.

Ce qui revient est mémorisé : en mémoire pour la session, et sur disque dans
`github-avatars.json` dans le dossier de données de GitHuttBr — une image trouvée
pendant 7 jours, « aucun compte » pendant un jour. « Aucun compte » n’est enregistré
que lorsque le serveur a montré un commit avec cet e-mail dont l’auteur n’est aucun
compte. **Aucun commit avec cet e-mail dans ce dépôt** — un auteur qui n’a poussé
qu’ailleurs — ne prouve rien sur le compte — et change au prochain push de l’auteur
—, donc cela ne retient la recherche dans ce dépôt que dix minutes et n’est jamais
enregistré comme « aucun compte » ; le même auteur reçoit encore son image dans le
dépôt suivant. Un **404** ne dit rien non plus de l’auteur — GitHub donne la même
réponse pour un dépôt privé que votre jeton ne voit pas, ou pour un dépôt dont le
SSO ne l’a pas autorisé —, donc GitHuttBr n’enregistre rien et laisse ce dépôt
tranquille dix minutes, tandis que les mêmes auteurs dans les dépôts que vous voyez
reçoivent toujours leurs images. Un **dépôt vide** (409) est laissé tranquille dix
minutes de la même façon. Le fichier est indexé par un hachage SHA-256 du serveur et
de l’e-mail, salé par installation, et ne contient donc aucune adresse sous forme
lisible. **Il nomme pourtant les comptes** : une image trouvée est stockée sous son
adresse, et l’adresse d’une image GitHub porte l’identifiant numérique du compte
(`avatars.githubusercontent.com/u/12345`), que n’importe qui peut retransformer en
login. Le fichier dit donc quels comptes GitHub cet ordinateur a dessinés — pas par
quel e-mail. Seul votre compte utilisateur peut le lire, et le supprimer est
toujours sans risque : les images sont redemandées.

L’avatar généré est une petite créature, pas un carré coloré : le même e-mail
produit toujours la même forme et les mêmes couleurs, si bien qu’un auteur reste
reconnaissable d’un dépôt à l’autre et d’un redémarrage à l’autre. Deux e-mails
différents ne collisionnent pratiquement jamais. Il est dessiné par
[blobatar](https://github.com/Alain00/blobatar) (MIT) et n’a besoin d’aucun
réseau : un dépôt rempli d’auteurs sans Gravatar obtient quand même un jeu complet
de visages distinguables, hors ligne, au premier rendu.

Comme la graine est l’**e-mail du commit**, un auteur qui commite sous deux
adresses obtient deux avatars. C’est volontaire — c’est le même signal que donne
la colonne auteur du graphe, et c’est généralement ainsi qu’on repère un compte
machine ou un `user.email` mal configuré. Corrigez-le avec les
[attributs d’auteur](attributes.md) si les deux adresses sont vraiment la même
personne.

## Le visage de la barre de titre

L’avatar à côté du nom de votre profil est le seul avatar de GitHuttBr qui représente
**vous, dans ce dépôt, maintenant** — c’est donc le seul qui réagit à l’état du
dépôt. Il fait une tête quand il se passe quelque chose, et reste neutre le reste
du temps.

![L’avatar de la barre de titre avec son visage fâché](../../screenshots/avatar-mood.webp)

Ce à quoi il réagit, le pire d’abord : des fichiers restés en conflit ; une
fusion, un rebasage, un cherry-pick ou un revert que git n’a jamais su comment
terminer ; un HEAD détaché — alarmé s’il y a du travail non validé dessous, juste
hésitant sinon ; des commits qui s’accumulent sans push, ou sans pull depuis le
distant ; des modifications qui s’accumulent sans validation ; un tiroir de
remisages que personne n’ouvre ; et un dépôt où rien n’est arrivé depuis un mois.

Le pire l’emporte : un dépôt avec des conflits *et* quarante commits non poussés
porte les conflits. Survolez l’avatar et l’infobulle indique exactement ce qui a
causé le visage — une image qui change sans raison énoncée est une énigme, pas un
signal. C’est l’infobulle qu’on lit ; le visage ne fait que vous faire regarder.

Les seuils sont volontairement élevés. Un visage qui s’inquiète au premier commit
non poussé est inquiet en permanence, et un signal permanent est un signal qu’on
apprend à ne plus lire. Une branche sans upstream reste neutre plutôt que
contente : « synchronisée » n’est pas une affirmation possible pour une branche que
personne n’a poussée.

**C’est de la décoration, pas de l’instrumentation.** La barre d’état porte les
vrais décomptes, et c’est elle qu’il faut croire. Le visage dit seulement *il se
passe quelque chose*, d’un coup d’œil.

### Mouvement

L’avatar de la barre de titre respire et clignote tout seul. Désactivez-le dans
**Paramètres → Disposition et terminal → Animer l’avatar du profil** — l’expression continue
de suivre le dépôt, elle cesse simplement de bouger. Le mouvement est aussi ignoré
automatiquement si votre système demande un mouvement réduit.

Seul cet avatar est animé. Un avatar animé doit être dessiné en SVG vivant plutôt
qu’en image mise en cache, ce qui va pour un seul et devient du gâchis pour les
plusieurs centaines qu’un graphe dessine au défilement.

## L’image de votre profil

L’avatar de la barre de titre et de la liste des profils est le vôtre : vous pouvez
donc le choisir. Cliquez sur l’image de la carte du profil dans **Paramètres →
Profil et identité** — le badge crayon la signale — et l’éditeur d’avatar s’ouvre
en dessous, avec cinq sources :

| Source | Ce qu’elle montre |
|---|---|
| **Automatique** | Par défaut : votre Gravatar pour l’e-mail git du profil, sinon l’image du compte GitHub auquel le profil est connecté (github.com d’abord, puis tout Enterprise Server pour lequel il a un jeton), sinon le visage généré — celui qui réagit au dépôt. |
| **De l’intégration** | L’image du compte GitHub ou GitLab auquel ce profil est connecté dans Comptes connectés. Désactivé tant qu’il n’y en a pas. |
| **Icône** | Un de 24 symboles sur une couleur de votre choix. |
| **Image** | Un fichier que vous choisissez — PNG ou JPEG. Il est recadré sur son carré central, réduit à 256 px et conservé sur cet ordinateur, dans le dossier de données de GitHuttBr, pas dans le fichier de paramètres. Jusqu’à 1 Mo et 4096 px de côté : une photo tout droit sortie d’un appareil photo de téléphone est souvent plus grande, réduisez-la d’abord. |
| **Depuis un dépôt** | Une icône ou un logo trouvé dans l’un des dépôts du profil — celui de l’app ou celui de l’entreprise —, copié dans le profil comme une image. |

Une image voyage avec **Paramètres → Données et sauvegarde → Exporter les
paramètres** et revient à l’import ; supprimer le profil la supprime.

![Paramètres → Profil et identité → Avatar sur Icône : une fusée sur fond bleu, avec la
grille d’icônes et les couleurs](../../screenshots/profile-avatar.webp)

### Une icône depuis un dépôt

Un profil professionnel a souvent une image toute prête : l’icône de l’app ou de
l’entreprise, rangée dans son dépôt. **Depuis un dépôt** liste les plus probables
parmi les dépôts **liés au profil** (ou, s’il n’y en a aucun, celui qui est
ouvert) :

- d’abord l’icône de l’app elle-même (`icon.png`, `Resources/icon.png`) ;
- un `AppIcon.appiconset` iOS dans sa **plus grande** taille, une icône de
  lanceur Android (`mipmap-*/ic_launcher.png`) dans sa densité **la plus haute** ;
- puis les logos et les autres images dont le nom évoque une icône.

Sous la liste, ce qui a été écarté est compté et expliqué : les images des
dossiers de dépendances et de build (`node_modules`, `Pods`, `build`…), les
tailles plus petites des icônes déjà listées, et les icônes de lanceur en XML
vectoriel. En choisir une la copie dans le profil, réduite à 256 px — déplacer,
renommer ou supprimer le dépôt ne touche pas l’avatar.

Tant qu’un profil est sur **Automatique** et que l’éditeur d’avatar est ouvert, il
propose une fois l’icône la plus probable : *Utiliser l’icône de my-app ?* —
**Utiliser**, **En choisir une autre** ou **Pas maintenant**, qui cesse de demander
pour ce profil. Rien ne change tant que vous n’avez pas choisi.

![Choisir une image de profil parmi les icônes d’app d’un dépôt mobile](../../screenshots/profile-avatar-repo.webp)

Ce qu’elle ne sait pas faire : elle ne propose que des images que le dépôt
contient sous forme de fichiers (PNG, JPEG, WebP, SVG et autres), pas des icônes
générées au build ; et elle ne suit pas le dépôt — une nouvelle icône s’y choisit
à nouveau à la main.

**Un commit ne porte jamais d’image.** Il contient un nom et un e-mail, rien de plus.
GitHub et GitLab affichent la photo de votre compte sur un commit dont l’e-mail
appartient à votre compte. Si vous préférez ne pas publier votre vraie adresse,
l’identité git du profil propose **Utiliser mon e-mail noreply GitHub** une fois le
compte connecté — une adresse que le service garde privée et qui relie quand même
vos commits à vous.

Cela ne concerne que vos profils. Les autres auteurs gardent l’image de leur e-mail
de commit, comme décrit plus haut. Une image choisie, comme une photo Gravatar, n’a
pas d’expression : le visage qui réagit au dépôt est l’automatique.

## Désactiver les recherches

Deux interrupteurs, tous deux dans **Paramètres → Graphe → Contenu des lignes** :

- **Afficher les avatars** est l’interrupteur général. Désactivé, cela veut dire
  aucune requête à `gravatar.com` ni à GitHub pour une image, jamais — ni différée,
  ni mise en cache puis réessayée —, et les avatars apparaissent toujours, tous
  générés localement.
- **Utiliser les photos de profil GitHub** (activé par défaut) ne coupe que la
  source GitHub : les adresses noreply repassent par Gravatar, et l’API n’est jamais
  interrogée sur les auteurs. Gravatar continue de fonctionner.

Ce sont donc des interrupteurs de confidentialité, pas des « masquer les images ».
Aucun paramètre ne supprime complètement les avatars.

### Ce qui est envoyé, et où

| Envoyé | À | Quand |
|---|---|---|
| Le SHA-256 de l’e-mail | `gravatar.com` | Chaque auteur ayant un e-mail, sauf si Afficher les avatars est désactivé. |
| L’identifiant du compte ou le login contenu dans une adresse noreply | `avatars.githubusercontent.com` / `github.com` | Un auteur noreply, sauf si l’un des interrupteurs est désactivé. Sans jeton. |
| Le propriétaire/nom du dépôt, le sha d’un commit et l’e-mail de l’auteur | Le serveur GitHub du dépôt lui-même — `api.github.com` pour un dépôt github.com, l’Enterprise Server lui-même pour un dépôt hébergé dessus | Un auteur sans Gravatar, dans un dépôt sur un GitHub pour lequel votre profil a un jeton. Avec le jeton de ce serveur et aucun autre. |
| Le jeton de votre profil | Son propre serveur (`GET /user`) | Une fois par session et par compte, pour votre propre image dans la barre de titre — à nouveau après avoir connecté un autre compte. |

Un jeton n’est envoyé qu’au serveur pour lequel il a été enregistré : un jeton
github.com ne va jamais à un Enterprise Server, le jeton d’un Enterprise Server ne
va jamais à github.com, et un dépôt sur tout autre hôte n’envoie rien. Sans jeton,
aucun appel d’API — les clients anonymes ont droit à 60 requêtes par heure, qu’un
seul graphe épuiserait en un défilement. Rien ne part vers aucun autre tiers.

## Les limites

- **Une recherche Gravatar dit à gravatar.com que cet e-mail a été consulté.** Le
  hachage n’est pas un secret : quiconque détient un e-mail candidat peut le hacher
  et comparer. Si la liste des auteurs d’un dépôt est quelque chose que vous
  préférez ne pas confier à un tiers, désactivez la recherche avant de l’ouvrir.
- **GitHub seulement, parmi les hôtes.** Les images téléversées sur GitLab,
  Bitbucket, Azure DevOps ou Forgejo ne sont pas lues pour les auteurs de commits.
- **GitHub a besoin de l’e-mail sur le compte.** L’API ne trouve un auteur que par
  un e-mail ajouté et vérifié sur son compte GitHub. Un commit fait avec une adresse
  qui ne l’est pas — une adresse professionnelle, une faute de frappe, celle par
  défaut d’une machine — reçoit Gravatar ou le visage généré, comme tout auteur d’un
  dépôt sans distant GitHub, à moins que son adresse soit une adresse noreply.
- **Des jetons verrouillés retiennent les images GitHub.** Tant que le stockage du
  trousseau est encore chiffré, les auteurs non noreply et votre image de la barre
  de titre attendent le premier déverrouillage — même avec une connexion de la
  machine, si quoi que ce soit est enregistré dans le trousseau. Voir plus haut
  pourquoi.
- **Une image GitHub peut être celle par défaut de GitHub.** Un compte qui n’a
  jamais téléversé de photo a le motif généré par GitHub, et c’est ce que vous
  voyez.
- **Les adresses noreply d’Enterprise Server ne sont pas décodées.** GitHub ne leur
  documente aucun format, elles passent donc par l’API comme n’importe quelle autre
  adresse.
- **L’API lit l’`origin` du dépôt** (ou son premier distant). Un fork dont
  l’`origin` est votre copie trouve les auteurs qu’a votre copie.
- **Pas de remplacement.** Vous ne pouvez pas épingler une image choisie à un
  auteur, ni changer le style généré. L’avatar est une fonction de l’e-mail et de
  rien d’autre.
- **Une photo n’a pas d’expression.** Si l’e-mail de votre profil a un Gravatar, ou
  si votre profil est connecté à un compte GitHub, la barre de titre montre la photo
  et aucun visage — une photographie ne peut pas vous faire de grimace. Désactivez
  les recherches si vous préférez le blob expressif.
- **Le visage ne suit que le dépôt actif.** Sur un onglet qui n’est pas un dépôt, il
  n’y a rien à quoi réagir, donc il reste neutre.
- **Une lecture à la fois.** Le visage montre la seule pire chose qu’il a trouvée,
  donc un dépôt peut être en désordre de plusieurs façons et ne porter qu’une
  expression. Ce n’est pas une liste d’états — c’est le travail de la barre d’état
  et de l’infobulle.
- **Petit, c’est petit.** Dans la colonne auteur du graphe, l’avatar fait 16px, ce
  qui porte la couleur et la silhouette mais pas le détail. Les détails du commit
  dessinent l’auteur à 38px, et c’est là qu’on voit vraiment le visage.

**Voir aussi :** [Thèmes et apparence](themes.md) · [Le graphe de commits](graph.md) ·
[Attributs d’auteur](attributes.md) · [Profils](profiles.md)
