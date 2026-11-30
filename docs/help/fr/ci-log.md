---
title: Log CI
category: Synchronisation et multi-dépôts
order: 59.5
summary: Le log complet d’un job CI sur sa propre page — les étapes à côté, la recherche, la première erreur à un clic, uniquement les erreurs et avertissements, et un job en cours suivi pendant qu’il écrit.
keywords: log ci log du job log de build log actions log du pipeline trace sortie console rechercher erreurs avertissements suivre la fin télécharger étapes première erreur ci log job log build log console output search errors warnings follow tail download steps first error github gitlab azure forgejo
source: 8f95397c0201541430945b58647d031fba3ba779
---

# Log CI

Le log d’un job en échec est là où se trouve la réponse, et il fait souvent des
dizaines de milliers de lignes — l’échec quelque part vers la fin, sous le bruit
de l’installation des dépendances. La page **Log CI** lit le log complet et vous
mène à la partie qui compte : les étapes du job à côté, celle en échec marquée,
un saut vers la première erreur, une recherche qui compte, et un interrupteur
qui masque tout sauf les erreurs et les avertissements.

![La page Log CI : les étapes du job à gauche avec celle en échec marquée, la barre avec la recherche, la première erreur et l’interrupteur des erreurs seules, et le log défilé jusqu’à l’échec](../../screenshots/ci-log.webp)

## L’ouvrir

Depuis [Exécutions CI](ci-runs.md) : ouvrez une exécution et cliquez sur **Voir
le log** sur un job, ou sur **voir cette étape dans le log** à côté d’une de ses
étapes pour arriver sur cette étape. Le log s’ouvre sur sa propre page, dans
l’onglet du dépôt, à côté de la page des exécutions — la liste reste légère
pendant que vous lisez, et chaque job que vous ouvrez garde sa propre page.

Il s’ouvre là où vous voulez le plus probablement être : sur l’étape demandée,
sinon sur la première erreur de l’étape en échec, sinon — pour un job encore en
cours — à la fin.

## Ce que montre la page

| Partie | Ce que c’est |
|---|---|
| **En-tête** | Le job, son état et sa durée, et l’exécution à laquelle il appartient : titre, workflow et numéro, branche, commit (cliquer pour le copier) et pull request (cliquer pour l’ouvrir). **Relancer ce qui a échoué**, **Annuler l'exécution** tant qu’elle tourne, **Télécharger le log** et **Ouvrir dans le navigateur** |
| **Étapes** | Les étapes du job avec leur état et leur durée. Cliquez sur l’une d’elles pour aller là où elle commence dans le log ; celle en échec est marquée en rouge. Une étape ignorée n’a rien écrit et n’est pas cliquable. Sur un hébergeur sans étapes (GitLab), la colonne liste les sections que le log marque lui-même, s’il y en a |
| **Recherche** | Chaque occurrence, sans tenir compte de la casse, avec *N sur M* ; ↑ ↓, Entrée et Maj+Entrée les parcourent |
| **Première erreur · ligne N** | La première ligne d’erreur de l’étape en échec — ou du log entier quand aucune étape n’a échoué |
| **Seulement les lignes d'erreur et d'avertissement** | Masque toutes les autres lignes, en gardant leurs numéros, pour lire les échecs à la suite |
| **Retour à la ligne** | Les lignes longues reviennent à la ligne au lieu de défiler sur le côté |
| **Copier l'étape** | Le texte de l’étape que vous lisez — sans couleurs — dans le presse-papiers. Sans étapes, il copie le log entier |
| **Pied de page** | Combien de lignes et quelle taille, et les touches |

Les erreurs et avertissements sont lus dans le texte : les `##[error]` et
`##[warning]` du runner lui-même, les échecs de tests (vitest, jest, pytest), les
lignes `Error:` et `SomethingError:`, les erreurs de compilation (`error TS…`),
`npm ERR!`, `fatal:` ; et `warning:`, `WARN`, `⚠` et les avis d’obsolescence
pour les avertissements.

### Touches

Elles fonctionnent quand la page du log a le focus — nulle part ailleurs.

| Touche | Fait |
|---|---|
| **Ctrl+F** (⌘F) | Rechercher dans le log |
| **F3** / **Maj+F3** | Occurrence suivante / précédente |
| **E** | Ligne d’erreur suivante à partir de là où vous êtes ; repart du début |

## Un job encore en cours

La page demande de nouvelles lignes toutes les cinq secondes tant que la fenêtre
est visible. **Suivre la fin** garde la ligne la plus récente en vue. Remontez
pour lire et la page arrête de sauter : un bouton **N nouvelles lignes · aller à
la fin** compte ce qui est arrivé entre-temps et vous y ramène. Atteindre la fin
vous-même réactive le suivi.

![Le log d’un job en cours : l’étape en cours dans la colonne, Suivre la fin désactivé après être remonté, et la pastille qui compte les nouvelles lignes](../../screenshots/ci-log-running.webp)

Sur Azure DevOps, seules les nouvelles lignes sont demandées. GitHub, GitLab et
Forgejo ne savent fournir que le log complet, qui est donc téléchargé de nouveau
— mais seules les nouvelles lignes sont lues et seules les lignes visibles sont
dessinées.

## Pourquoi elle reste rapide

Seules les lignes à l’écran sont dessinées, et les couleurs de chaque ligne
sont calculées au moment où elle est dessinée — jamais pour le log entier. Un
log de 50 000 lignes s’ouvre, défile, se recherche et se ferme comme un court.
Le log s’ouvrait auparavant dans la liste des exécutions, redessinée chaque
seconde tant qu’une exécution avançait ; un gros log à cet endroit pouvait
figer l’application.

## Limites

- **GitHub et Forgejo ne fournissent le log d’un job qu’une fois celui-ci
  terminé.** Tant qu’un tel job tourne, la page montre ses étapes qui avancent et
  indique que le log n’est pas encore disponible ; elle le charge dès que
  l’hébergeur le sert.
- **Jusqu’à 64 Mo de log.** Un job qui a écrit davantage montre ses 64 derniers
  Mo et le signale dans le pied de page — c’est à la fin que se trouve un échec.
- **Les couleurs sont calculées ligne par ligne.** Une couleur qu’un outil a
  ouverte sur une ligne et fermée sur une autre n’apparaît que sur la première ;
  presque tous les runners réinitialisent chaque ligne, donc cela se voit
  rarement.
- **Les étapes sont associées au log par les marqueurs du runner.** GitHub
  écrit la commande de chaque étape, pas son nom, donc les étapes prennent ces
  ouvertures dans l’ordre ; un workflow inhabituel (une action composite avec ses
  propres groupes) peut les décaler. Azure écrit le nom de la tâche et
  l’association est exacte. GitLab ne signale aucune étape.
- **Le retour à la ligne suppose un texte à chasse fixe.** Une ligne pleine de
  caractères larges (emoji, CJK) peut revenir à la ligne un peu avant le bord.
- **Le téléchargement enregistre le log tel que l’hébergeur l’a envoyé** —
  horodatages et codes de couleur compris — sous le nom `<job>.log`.

**Voir aussi :** [Exécutions CI](ci-runs.md) · [Hébergement et pull requests](hosting.md)
