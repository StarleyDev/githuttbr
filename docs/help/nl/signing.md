---
title: Ondertekende commits
category: Herstel & veiligheid
order: 61
summary: Ondertekenen met GPG, SSH of X.509, met een verificatiebadge per commit.
keywords: ondertekenen sign signing gpg ssh x509 verified handtekening signature badge vertrouwen trust
source: c280d1d4c9360e783084fdbca6c4310b6ff37f77
---

# Ondertekende commits

Zet ondertekenen aan per repository (**Instellingen → Profiel & identiteit → Commits ondertekenen**, met die repository open — elke wijziging wordt meteen daarin opgeslagen): GPG, SSH
of X.509, met de sleutel die jij kiest. GitHuttBr schrijft `commit.gpgsign`,
`gpg.format` en `user.signingkey` voor die repository — dezelfde config die elk
ander gereedschap leest.
Formaat en sleutel blijven beschikbaar als ondertekenen uit staat: een
**ondertekende tag** (Tag aanmaken → **Deze tag ondertekenen**) gebruikt ze ook.

| | |
|---|---|
| ![Handtekeningkolom, licht](../../screenshots/signed-commits-light.webp) | ![Handtekeningkolom, donker](../../screenshots/signed-commits-dark.webp) |

De grafiek krijgt een eigen, verplaatsbare **handtekeningkolom**:

| Badge | Betekent |
|---|---|
| **Geverifieerd** | Goede handtekening van een sleutel die git vertrouwt |
| **Niet geverifieerd** | Ondertekend, maar de sleutel is onbekend of niet gevalideerd |
| **Verlopen** | De handtekening of zijn sleutel is verlopen |
| *(niets)* | Niet ondertekend |

Tags kunnen ook ondertekend worden — zie [Tags](tags.md).

**Zie ook:** [Beveiliging & geheimen](security.md)
