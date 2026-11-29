---
title: İmzalı commit'ler
category: Kurtarma ve emniyet
order: 61
summary: GPG, SSH veya X.509 ile imzalama ve her commit için bir doğrulama rozeti.
keywords: imza imzalama sign signing gpg ssh x509 doğrulanmış verified rozet güven
source: c280d1d4c9360e783084fdbca6c4310b6ff37f77
---

# İmzalı commit'ler

İmzalamayı depo bazında açın (**Ayarlar → Profil ve kimlik → Commit imzalama**, o depo açıkken — her değişiklik anında depoya kaydedilir): GPG, SSH veya X.509,
seçtiğiniz anahtarla. GitHuttBr o depo için `commit.gpgsign`, `gpg.format` ve
`user.signingkey` değerlerini yazar — başka her aracın okuduğu aynı yapılandırma.
Biçim ve anahtar, imzalama kapalıyken de kullanılabilir kalır: **imzalı bir etiket**
(Etiket oluştur → **Bu etiketi imzala**) de onları kullanır.

| | |
|---|---|
| ![İmza sütunu, açık tema](../../screenshots/signed-commits-light.webp) | ![İmza sütunu, koyu tema](../../screenshots/signed-commits-dark.webp) |

Çizge, sırası değiştirilebilen özel bir **imza sütunu** kazanır:

| Rozet | Anlamı |
|---|---|
| **Doğrulanmış** | Git'in güvendiği bir anahtardan gelen geçerli imza |
| **Doğrulanmamış** | İmzalı, ama anahtar bilinmiyor ya da doğrulanmamış |
| **Süresi dolmuş** | İmzanın veya anahtarının süresi dolmuş |
| *(hiçbiri)* | İmzasız |

Etiketler de imzalanabilir — bkz. [Etiketler](tags.md).

**Ayrıca bakınız:** [Güvenlik ve gizli bilgiler](security.md)
