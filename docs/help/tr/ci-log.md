---
title: CI logu
category: Eşitleme ve çoklu depo
order: 59.5
summary: Bir CI job'unun logunun tamamı kendi sayfasında — adımlar yanında, arama, tek tıkla ilk hata, yalnızca hatalar ve uyarılar, ve yazdıkça takip edilen, hâlâ çalışan bir job.
keywords: ci logu job logu build logu actions logu pipeline logu trace konsol çıktısı ara hatalar uyarılar sonu takip et indir adımlar ilk hata ci log job log build log console output search errors warnings follow tail download steps first error github gitlab azure forgejo
source: 8f95397c0201541430945b58647d031fba3ba779
---

# CI logu

Cevap, başarısız olan bir job'un logundadır ve bu log çoğu zaman on binlerce
satır uzunluğundadır — hata sona yakın bir yerde, bağımlılık kurulumunun
gürültüsünün altında. **CI logu** sayfası logun tamamını okur ve sizi önemli
olan kısma götürür: job'un adımları yanında, başarısız olanı işaretli, ilk
hataya bir atlama, sayan bir arama, ve hatalar ile uyarılar dışındaki her şeyi
gizleyen bir anahtar.

![CI logu sayfası: solda job'un adımları ve başarısız olanı işaretli, arama, ilk hata ve yalnızca hatalar anahtarıyla araç çubuğu, ve hataya kadar kaydırılmış log](../../screenshots/ci-log.webp)

## Açmak

[CI çalıştırmaları](ci-runs.md) sayfasından: bir çalıştırmayı açın ve bir job'da
**Logu gör** düğmesine basın, ya da o adıma inmek için adımlarından birinin
yanındaki **bu adımı logda gör** bağlantısına basın. Log kendi sayfasında,
deponun sekmesinde, çalıştırmalar sayfasının yanında açılır — siz okurken liste
hafif kalır ve açtığınız her job kendi sayfasını korur.

Büyük olasılıkla olmak istediğiniz yerde açılır: istediğiniz adımda, yoksa
başarısız adımın ilk hatasında, o da yoksa — hâlâ çalışan bir job için —
sonunda.

## Sayfanın gösterdikleri

| Bölüm | Nedir |
|---|---|
| **Başlık** | Job, durumu ve süresi, ve ait olduğu çalıştırma: başlık, workflow ve numara, dal, commit (kopyalamak için tıklayın) ve pull request (açmak için tıklayın). **Başarısız olanı yeniden çalıştır**, çalışırken **Çalıştırmayı iptal et**, **Logu indir** ve **Tarayıcıda aç** |
| **Adımlar** | Job'un adımları, durumları ve süreleriyle. Logda başladığı yere gitmek için birine tıklayın; başarısız olan kırmızıyla işaretlidir. Atlanan bir adım hiçbir şey yazmamıştır ve tıklanamaz. Adımı olmayan bir sunucuda (GitLab) sütun, varsa logun kendisinin işaretlediği bölümleri listeler |
| **Arama** | Büyük/küçük harf ayırt etmeden her eşleşme, *N / M* ile; ↑ ↓, Enter ve Shift+Enter aralarında gezinir |
| **İlk hata · satır N** | Başarısız adımın ilk hata satırı — ya da hiçbir adım başarısız olmadıysa tüm logun |
| **Yalnızca hata ve uyarı satırları** | Diğer tüm satırları numaralarını koruyarak gizler; böylece hataları art arda okursunuz |
| **Satırları kaydır** | Uzun satırlar yana kaymak yerine alt satıra kayar |
| **Adımı kopyala** | Okuduğunuz adımın metni — renksiz — panoya. Adım yoksa logun tamamını kopyalar |
| **Alt bilgi** | Kaç satır ve ne kadar büyük olduğu, ve tuşlar |

Hatalar ve uyarılar metinden okunur: runner'ın kendi `##[error]` ve
`##[warning]` satırları, test hataları (vitest, jest, pytest), `Error:` ve
`SomethingError:` satırları, derleyici hataları (`error TS…`), `npm ERR!`,
`fatal:`; uyarılar için de `warning:`, `WARN`, `⚠` ve kullanımdan kaldırma
bildirimleri.

### Tuşlar

Yalnızca log sayfası odaktayken çalışırlar — başka hiçbir yerde değil.

| Tuş | Yaptığı |
|---|---|
| **Ctrl+F** (⌘F) | Logda ara |
| **F3** / **Shift+F3** | Sonraki / önceki eşleşme |
| **E** | Bulunduğunuz yerden sonraki hata satırı; sona gelince başa döner |

## Hâlâ çalışan bir job

Pencere görünür olduğu sürece sayfa her beş saniyede bir yeni satırları ister.
**Sonu takip et** en yeni satırı görünür tutar. Okumak için yukarı kaydırın,
sayfa zıplamayı bırakır: **N yeni satır · sona git** düğmesi bu arada gelenleri
sayar ve sizi oraya geri götürür. Sona kendiniz ulaştığınızda takip yeniden
açılır.

![Çalışan bir job'un logu: sütunda çalışan adım, yukarı kaydırdıktan sonra kapanmış Sonu takip et, ve yeni satırları sayan rozet](../../screenshots/ci-log-running.webp)

Azure DevOps'ta yalnızca yeni satırlar istenir. GitHub, GitLab ve Forgejo yalnızca
logun tamamını verebilir, bu yüzden log yeniden indirilir — ama yalnızca yeni
satırlar okunur ve yalnızca görünenler çizilir.

## Neden hızlı kalıyor

Yalnızca ekrandaki satırlar çizilir ve her satırın renkleri o satır çizilirken
hesaplanır — asla logun tamamı için değil. 50.000 satırlık bir log, kısa bir log
gibi açılır, kayar, aranır ve kapanır. Log eskiden, bir çalıştırma ilerlerken
her saniye yeniden çizilen çalıştırmalar listesinin içinde açılıyordu; orada
büyük bir log uygulamayı dondurabiliyordu.

## Sınırlar

- **GitHub ve Forgejo bir job'un logunu ancak job bittiğinde verir.** Böyle bir
  job çalışırken sayfa adımlarının ilerleyişini gösterir ve logun henüz hazır
  olmadığını söyler; sunucu logu verir vermez yükler.
- **Bir logun en fazla 64 MB'ı.** Daha fazlasını yazan bir job son 64 MB'ını
  gösterir ve bunu alt bilgide söyler — hata da zaten sondadır.
- **Renkler satır satır hesaplanır.** Bir aracın bir satırda açıp başka bir
  satırda kapattığı renk yalnızca ilk satırda görünür; neredeyse her runner her
  satırı sıfırladığından bu nadiren fark edilir.
- **Adımlar loga runner'ın işaretleriyle eşlenir.** GitHub her adımın adını
  değil komutunu yazar, bu yüzden adımlar bu açılışları sırayla alır; alışılmadık
  bir workflow (kendi gruplarına sahip bir composite action) bunları
  kaydırabilir. Azure görevin adını yazar ve tam eşleşir. GitLab adım bildirmez.
- **Satır kaydırma sabit genişlikli metin varsayar.** Geniş karakterlerle
  (emoji, CJK) dolu bir satır kenardan biraz önce kayabilir.
- **İndirme, logu sunucunun gönderdiği haliyle kaydeder** — zaman damgaları ve
  renk kodları dahil — `<job>.log` olarak.

**Ayrıca bakın:** [CI çalıştırmaları](ci-runs.md) · [Sunucular ve pull request'ler](hosting.md)
