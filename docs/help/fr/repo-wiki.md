---
title: Wiki du dépôt (IA)
category: IA
order: 81
summary: Un guide généré d'une base de code où chaque affirmation cite un fichier.
keywords: wiki documentation généré generated base de code codebase vue d'ensemble overview dépendances dependencies architecture export docs annuler arrière-plan dossier docs/wiki choisir un dossier
---

# Wiki du dépôt

Pointez-le vers un dépôt et il écrit un court wiki expliquant la base de code.

## La fiche du dépôt

- **Répartition des langages** par octets.
- **La pile** — les frameworks affichés en badges (Next, Angular, Electron,
  Tailwind, Django…).
- **Les dépendances** lues directement dans vos manifestes (`package.json`,
  `Cargo.toml`, `go.mod`, `pyproject.toml`, `pubspec.yaml`, `Gemfile`…) et
  groupées par rôle architectural. L'échafaudage — définitions de types,
  chargeurs, greffons de lint — est filtré d'abord, et seuls les paquets que le
  projet déclare réellement peuvent apparaître.
- **Un graphe de dépendances entre modules**, analysé depuis les sources (JS/TS,
  Python, Go, Rust, Dart, Ruby, C/C++, PHP) et résolu contre les propres fichiers
  du dépôt, pour qu'un import de paquet ne devienne jamais une arête fictive.

## Les pages rédigées

GitHuttBr planifie une poignée de pages à partir des fichiers que le dépôt suit —
la documentation et les manifestes d'abord, puis ce qui bouge le plus — et écrit
chaque page à partir des fichiers qu'elle couvre.

**Chaque affirmation cite le fichier dont elle provient**, et une affirmation
qu'aucun fichier n'étaye est rejetée plutôt que publiée. Les pages sont écrites
en parallèle et stockées d'un seul coup : une exécution ratée ne remplace donc
jamais un bon wiki. Il vous dit quand le wiki a été rédigé à un commit plus
ancien.

## Générer en arrière-plan

Rédiger un wiki prend un moment — un appel au modèle par page. L'exécution
appartient à l'application, pas à la page : quittez le wiki pour un autre onglet
ou un autre dépôt, elle continue. Revenez, et la page montre où elle en est
(*Planification des pages…*, puis chaque page à mesure qu'elle arrive) avec
**Générer le wiki** désactivé, pour qu'un second clic ne lance pas une seconde
exécution concurrente. La notification *Wiki généré* vous parvient où que vous
soyez.

**Annuler** l'arrête. Rien n'est perdu : le wiki précédent n'est remplacé
qu'une fois toutes les pages écrites, donc une exécution annulée le laisse
exactement tel qu'il était. Annuler met fin à la requête en cours — l'appel
HTTP, ou le processus de la CLI pour un compte CLI — mais un fournisseur peut
quand même facturer les jetons qu'il avait déjà produits.

Fermer la fenêtre annule une exécution lancée par cette fenêtre.

## Modifier une page

Le modèle réussit l'essentiel d'une page et se trompe ailleurs, ou omet ce que
seule l'équipe sait. Le crayon au-dessus de la page ouvre son Markdown sur place,
dans le même éditeur qu'un commentaire de pull request : **⌘/Ctrl+Entrée**
enregistre, **Échap** annule et demande d'abord si vous avez changé quelque
chose. Une modification laissée ouverte survit au changement d'onglet.

La modification est enregistrée là où vit le wiki : dans la copie de cette
machine ou — pour un wiki lu depuis le dossier du dépôt — directement dans le
fichier de la page, qui apparaît alors dans vos changements à committer. La page
est marquée *modifiée*, et sa liste de **Sources** est relue depuis ce que vous
avez écrit : une affirmation supprimée emporte sa citation.

Les limites : la modification attend pendant la génération du wiki, et
**Régénérer** réécrit chaque page à partir du code — il demande d'abord quand
des pages ont été modifiées ou qu'une modification est ouverte, car ces
changements ne sont pas conservés. Exportez d'abord pour les garder dans le
dépôt.

## Export

**Exporter** écrit l'ensemble dans `docs/wiki/` sous forme de Markdown lié — de
sorte qu'il puisse être validé, relu dans une pull request, et lu chez votre
hébergeur. L'infobulle indique le dossier dans lequel il écrit.

L'icône de dossier à côté choisit **un autre dossier** pour ce dépôt —
n'importe quel dossier à l'intérieur, sauf la racine (où le `README.md` de
l'export remplacerait celui du projet) et `.git`. Choisir de nouveau
`docs/wiki` revient à la valeur par défaut.

### Un wiki déjà présent dans le dépôt

Quand cette machine n'a pas de wiki à elle pour le dépôt — il a été généré sur
la machine d'un collègue, ou avant une réinstallation —, la page lit celui du
dossier du wiki à la place, et le signale. Il est jugé d'après le commit qui y
est inscrit : à jour à ce commit, en retard après.

Ce qu'un wiki relu ne peut pas avoir : le modèle qui l'a rédigé, et quoi que ce
soit d'un export fait avant que cette version y inscrive la pile et le type de
chaque page — ces pages s'affichent comme de simples modules, sans carte de la
pile. Une page modifiée à la main apparaît comme modifiée, mais sa liste
**Sources** ne garde que les lignes encore écrites comme l'export les écrit.
**Regénérer** en écrit un nouveau, stocké sur cette machine, qui prend alors le
pas.

**Supprimer** sur un wiki relu le supprime du dépôt, donc il demande d'abord. Il
ne retire que les fichiers que l'export a écrits — ils portent sa note
*Generated by* — et laisse tout le reste du dossier. Les fichiers validés
reviennent avec git ; ceux qui ne le sont pas, non.

Les fichiers qui ressemblent à des secrets ne sont jamais envoyés.

**Voir aussi :** [Fonctions IA](ai.md)
