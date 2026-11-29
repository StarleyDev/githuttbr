---
title: Commits signés
category: Récupération et sûreté
order: 61
summary: Signature GPG, SSH ou X.509, avec un badge de vérification par commit.
keywords: signer sign signature signing gpg ssh x509 vérifié verified badge confiance trust
source: c280d1d4c9360e783084fdbca6c4310b6ff37f77
---

# Commits signés

Activez la signature par dépôt (**Paramètres → Profil et identité → Signature des commits**, ce dépôt ouvert — chaque changement y est enregistré aussitôt) : GPG, SSH
ou X.509, avec la clé de votre choix. GitHuttBr écrit `commit.gpgsign`,
`gpg.format` et `user.signingkey` pour ce dépôt — la même configuration que lit
n'importe quel autre outil.
Le format et la clé restent disponibles quand la signature est désactivée : une
**étiquette signée** (Créer une étiquette → **Signer cette étiquette**) s’en sert
aussi.

| | |
|---|---|
| ![Colonne de signature, thème clair](../../screenshots/signed-commits-light.webp) | ![Colonne de signature, thème sombre](../../screenshots/signed-commits-dark.webp) |

Le graphe gagne une **colonne de signature** dédiée et réordonnable :

| Badge | Signifie |
|---|---|
| **Vérifiée** | Bonne signature, avec une clé à laquelle git fait confiance |
| **Non vérifiée** | Signée, mais la clé est inconnue ou non validée |
| **Expirée** | La signature ou sa clé a expiré |
| *(rien)* | Non signé |

Les étiquettes peuvent aussi être signées — voir [Étiquettes](tags.md).

**Voir aussi :** [Sécurité et secrets](security.md)
