---
title: Commit firmati
category: Recupero e protezione
order: 61
summary: Firma GPG, SSH o X.509, con un badge di verifica per commit.
keywords: firma firmare signing gpg ssh x509 verificato signature badge fiducia
source: c280d1d4c9360e783084fdbca6c4310b6ff37f77
---

# Commit firmati

Attiva la firma per singolo repository (**Impostazioni → Profilo e identità → Firma dei commit**, con quel repository aperto — ogni modifica vi viene salvata subito):
GPG, SSH o X.509, con la chiave che scegli. GitHuttBr scrive `commit.gpgsign`,
`gpg.format` e `user.signingkey` per quel repository — la stessa configurazione
che legge qualsiasi altro strumento.
Il formato e la chiave restano disponibili con la firma spenta: anche un **tag
firmato** (Crea un tag → **Firma questo tag**) li usa.

| | |
|---|---|
| ![Colonna delle firme, tema chiaro](../../screenshots/signed-commits-light.webp) | ![Colonna delle firme, tema scuro](../../screenshots/signed-commits-dark.webp) |

Il grafo guadagna una **colonna delle firme** dedicata e riordinabile:

| Badge | Significa |
|---|---|
| **Verificata** | Firma valida da una chiave di cui git si fida |
| **Non verificata** | Firmato, ma la chiave è sconosciuta o non convalidata |
| **Scaduta** | La firma o la sua chiave sono scadute |
| *(niente)* | Non firmato |

Anche i tag possono essere firmati — vedi [Tag](tags.md).

**Vedi anche:** [Sicurezza e segreti](security.md)
