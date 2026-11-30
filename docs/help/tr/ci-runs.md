---
title: CI çalıştırmaları
category: Eşitleme ve çoklu depo
order: 59
summary: GitHub Actions, GitLab pipeline'ları, Azure Pipelines ve Forgejo Actions'ı uygulamadan izle — solda çalıştırmalar, sağda seçilen çalıştırmanın işleri ve adım adım logu; yeniden çalıştırma, iptal ve iş akışını tetikleme ile.
keywords: ci çalıştırmaları ci runs actions workflow iş akışı pipeline build github actions gitlab pipelines azure pipelines forgejo actions işler jobs adımlar steps loglar ci logu iş logu build logu trace konsol ara hatalar uyarılar canlı izle live tail ham günlük raw logs indir çıkış kodu exit code yeniden çalıştır rerun re-run iptal cancel dispatch tetikle workflow_dispatch rozet badge durum grafik graph
source: 1c90467284add1a1d2fd0673fa3e0f9db4088745
---

# CI çalıştırmaları

Push ettin ve şimdi bekliyorsun: tarayıcıya geç, depoyu bul, Actions'ı aç,
çalıştırmanı bul, kırmızıya dönen işi aç, on binlerce satırlık bir logun sonuna
kaydır. **CI çalıştırmaları** bu döngüyü kodun yanına, tek bir sayfaya getirir:
solda uzak deponun çalıştırmaları, en yenisi üstte; sağda seçtiğin çalıştırma,
işleri ve başarısız olanın logu — başarısız adımda açılmış, andığı test
düzenleyicinden bir tık uzakta. Yeniden çalıştırma ya da durdurma düğmeleri
çalıştırmanın başlığındadır.

Sayfa, GitHuttBr'a zaten verdiğin token ile barındırıcının kendi API'siyle
konuşur. Senin makinende hiçbir şey çalışmaz — onun için bkz.
[Yerel CI](local-ci.md).

![CI çalıştırmaları sayfası: filtre çubuğu, workflow kartları ve solda başarısız olanı seçili çalıştırmalar, işleri bir şerit halinde ve başarısız işin logu, başarısız adımın kartı hatada açık](../../screenshots/ci-runs.webp)

## Açmak

**Araçlar → CI çalıştırmaları…** ya da komut paletinde (⌘K) *CI çalıştırmaları*.
Sayfa, wiki ve içgörüler gibi deponun sekmesine bağlıdır ve `origin` adlı uzak
depoyu okur — `origin` yoksa ilk uzak depoyu.

En yeni başarısız çalıştırmada, onun başarısız işinde, başarısız adım ilk
hatasında açık olarak açılır — hangi testin bozulduğu, zaten bunun için
geldin. Başarısızlık yoksa en yeni çalıştırmada açılır.

## Çubuk ve liste

| Parça | Nedir |
|---|---|
| **Filtre** | Çalıştırmaları commit başlığı, SHA, workflow, dal, yazar ya da olaya göre daraltır; `#147` çalıştırma 147'yi bulur. **×** ya da Esc temizler |
| **Tümü · Çalışıyor · Başarılı · Başarısız · İptal edildi** | Yalnızca o durumdaki çalıştırmalar |
| **Dal** | Tek bir dalın çalıştırmaları. Bu filtre barındırıcıya sorar, bu yüzden o dalın uzak deponun son 50'sinden daha eski çalıştırmalarını da bulur |
| **Workflow · Olay** | Yalnızca bir workflow'un çalıştırmaları ya da yalnızca bir push, pull request, zamanlama veya elle başlatmanın başlattıkları |
| **İş akışını tetikle** | Bir dalda ya da etikette bir workflow başlatır — aşağıya bak |
| **Workflow'lar** | Listenin üstünde, workflow başına bir kart: son 10 bitmiş çalıştırmasındaki başarı oranı (%90'dan itibaren yeşil, %70'ten itibaren kehribar, altı kırmızı), bu çalıştırmalar renkli kareler olarak — en yenisi sağda —, ortalama süresi ve en yavaş işi ya da son çalıştırmasının nasıl gittiği. Bir karta tıklamak Workflow filtresini koyar, tekrar tıklamak kaldırır. Bölüm başlığından katlanır |
| **Filtreleri sıfırla** | Bir filtre açıkken listenin üstünde |
| **Bir çalıştırma kartı** | Durumu, workflow ve çalıştırma numarası, ne kadar sürdüğü (çalışan biri yukarı sayar); commit'in başlığı; dal, kısa SHA — tamamını kopyalamak için tıkla — ve iş başına bir nokta, nasıl gittiğine göre renkli (çalışan bir iş vurgu renginde atar, kuyruktaki gridir); kimin başlattığı, neyin başlattığı (varsa pull request numarasıyla) ve ne kadar önce |

↑ ve ↓ listede gezinir. Bir kart, sayfa işlerini okuyunca iş noktalarını çizer:
ekrandaki kartlar kaydırılıp görünüme girdikçe okunur, bitmiş bir çalıştırma
bir kez.

## Seçili çalıştırma

| Parça | Nedir |
|---|---|
| **Başlık** | Workflow, çalıştırma numarası ve durum; commit'in başlığı; dal, commit — 12 karakter, kopyalamak için tıkla —, kimin başlattığı, neyin başlattığı, pull request (sayfasını açmak için tıkla), ne kadar sürdüğü ve ne zaman. Çalışırken: *Çalışıyor · adım 3 / 5* ve bir ilerleme çubuğu — adım, çalışan işin adımıdır; adımı olmayan bir barındırıcıda (GitLab, Forgejo) işleri sayar |
| **Çalıştırmayı iptal et** | Kuyrukta ya da çalışırken. Önce sorar: süren işler kesilir ve emekleri kaybolur |
| **Başarısız işleri yeniden çalıştır** | Başarısız olduğunda ya da iptal edildiğinde: yalnızca geçmeyen işler yeniden çalışır |
| **Tümünü yeniden çalıştır** | Bittiğinde, buna izin veren barındırıcılarda: her iş yeniden çalışır |
| **Commit'i göster** | Commit, deponun grafiğinde seçili olarak. Bu klonun henüz getirmediği bir commit bunun yerine bunu söyler |
| **Pipeline işleri** | Çalıştırmanın işleri sırayla, bir şerit olarak — durum, ad, barındırıcının aşamaları olduğu yerde aşama (GitLab, Azure), süre. Logunu okumak için birine tıkla. Seçili işi çalıştıran makine, barındırıcı söylüyorsa sağdadır |

Seçili bir çalıştırma en anlamlı işinde açılır: başarısız olan ilki, yoksa
çalışan, yoksa sonuncusu.

## Log

Seçili işin logu şeridin altında, işin **adımları** içinde durur — adım başına
durumunu, süresini ve başarısız adım için bildirdiği çıkış kodunu (*Çıkış kodu
1*) taşıyan bir başlık. Adımı açmak ya da kapatmak için başlığa tıkla. Başarısız
adım, çalışan bir adım ve son adım kendiliğinden açılır. Adımı olmayan bir
barındırıcıda (GitLab), başlıklar logun kendi işaretlediği bölümlerdir, varsa.

Her adım ayrı bir karttır, başarısız olanın kenarı kırmızıdır. Satırları 1'den
numaralanır — barındırıcının kendi sayfasının numaraladığı gibi — runner'ın her
birine bastığı zamanın yanında, milisaniyesine kadar. Hata satırları kırmızı
kenarla kırmızıya boyanır, uyarılar kehribara, bir adımın çalıştırdığı komutlar
kalındır. **Ham günlük**, logun tamamını adımlar olmadan düz gösterir, ilk
satırından numaralanmış.

| Araç çubuğunda | Ne yapar |
|---|---|
| **Logda ara** | Her geçiş, büyük/küçük harf ayırmadan, *N / M* ile; ↑ ↓, Enter ve Shift+Enter aralarında gezinir. Kapalı bir adımdaki eşleşme onu açar ve her adım başlığı içindeki eşleşmeleri sayar |
| **İlk hata · satır N** | Başarısız adımın ilk hata satırı — hiçbir adım başarısız olmadıysa logun tamamınınki. Logda hata yoksa yalnızca soluk bir simgedir |
| **Yalnızca hata ve uyarı satırları** | Diğer her satırı gizler — her açık adımın içinde ya da ham olduğunda logun tamamında — numaralarını ve adım başlıklarını koruyarak |
| **Satırları kaydır** | Uzun satırlar yana kaymak yerine alt satıra geçer |
| **Adımı kopyala** | Okuduğun adım, renksiz metin olarak — ya da ham olduğunda veya adımı olmadığında logun tamamı (**Logu kopyala**) |
| **Logu indir** | Log, barındırıcının gönderdiği gibi, zaman damgaları ve renk kodları dahil, `<job>.log` olarak |
| **Canlı izle** | İş çalışırken: en yeni satırı görünümde tutar |
| **Ham günlük** | Logun tamamı, adımsız |

Dar bir pencerede araç çubuğu her aracı korur: *İlk hata* simgesine küçülür,
ardından *Canlı izle* ve *Ham günlük* kendi simgelerine — ipuçları onları yine
adlandırır. İşin barındırıcı sitesindeki sayfası, çalıştırmanın başlığında bir
tık uzaktadır.

Başarısız bir işin logu başarısız testler andığında (Vitest, Jest, pytest),
adımların üstünde listelenirler: test, hatanın ilk satırı ve **yol:satır** —
o satıra inmek için ona ya da *Düzenleyicide aç*'a tıkla. Bir pull request'in
[Kontroller sekmesi](hosting.md#kontroller-sekmesi) ile aynı okuma.

Hatalar ve uyarılar metinden okunur: runner'ın kendi `##[error]` ve
`##[warning]`'i, test başarısızlıkları, `Error:` ve `SomethingError:` satırları,
derleyici hataları (`error TS…`), `npm ERR!`, `fatal:`; ve uyarı olarak
`warning:`, `WARN`, `⚠` ve kullanımdan kaldırma bildirimleri.

### Tuşlar

Odak logdayken çalışırlar — başka hiçbir yerde değil.

| Tuş | Ne yapar |
|---|---|
| **Ctrl+F** (⌘F) | Logda ara |
| **F3** / **Shift+F3** | Sonraki / önceki eşleşme |
| **E** | Bulunduğun yerden sonraki hata satırı; başa sarar |

### Hâlâ çalışan bir iş

![Çalışan bir çalıştırma seçili: işleri şeritte ilerliyor ve çalışan işin logu Canlı izle açık](../../screenshots/ci-runs-live.webp)

Log, pencere görünür olduğu sürece her beş saniyede yeni satır ister ve adımları
onunla birlikte ilerler. **Canlı izle** en yeni satırı görünümde ve çalışan adımı
açık tutar. Okumak için yukarı kaydırırsan durur: bir **N yeni satır · sona git**
düğmesi bu arada geleni sayar ve seni geri götürür. Sona kendin ulaşmak onu
yeniden açar.

Azure DevOps'ta yalnızca yeni satırlar istenir. GitHub, GitLab ve Forgejo
yalnızca logun tamamını verebilir, bu yüzden yeniden indirilir — ama yalnızca
yeni satırlar okunur ve yalnızca görünenler çizilir.

### Neden hızlı kalır

Yalnızca ekrandaki satırlar çizilir ve her satırın renkleri çizildiğinde
hesaplanır — asla logun tamamı için değil. Bir adım başlığı herhangi bir satır
gibi bir satırdır, bu yüzden 40.000 satırlık bir adımı kapatmak bir satıra,
açmak bir ekrana mal olur. 50.000 satırlık bir log, kısa bir log gibi açılır,
kayar, aranır ve kapanır. Logda hiçbir şey saate bağlı çalışmaz: her saniye
ilerleyen tek şey hâlâ çalışanların süreleridir.

## Ne sıklıkla sorar

Sayfada bir şey kuyrukta ya da çalışırken, liste barındırıcıya her 15 saniyede
yeniden sorar; onunla birlikte seçili çalıştırmanın ve görünümdeki çalışan
çalıştırmaların işlerini de. İki dakikalık yanıtlar yeni bir şey getirmediğinde
— örneğin bir dağıtım onayını bekleyen bir çalıştırma —, dakikada bire yavaşlar
ve bir şey kıpırdar kıpırdamaz yeniden hızlanır. Her şeyin bittiği bir liste,
yenile'ye basana kadar hiçbir şey sormaz ve pencere gizliyken hiçbir şey
sorulmaz.

Barındırıcının başlıksız gönderdiği bir çalıştırma — her GitLab pipeline'ı,
zamanlanmış bir Azure build'i — commit grafikteyse, yerel deponden bedavaya
okunan commit konusuyla adlandırılır; değilse workflow'uyla.

## İş akışını tetikle

Workflow'u ve bir dalı ya da etiketi seç — liste deponun yerel ve uzak dallarını
ve etiketlerini içerir — ve **İş akışını çalıştır**'a bas; o ref push edilmiş
gibi başlar ve birkaç saniye sonra listede görünür. Yalnızca her barındırıcının
API'sinin kabul ettiği sorulur — workflow ve ref.

Her barındırıcının izin verdikleri:

| Barındırıcı | Liste ve işler | Adımlar | Log | Tümünü yeniden | Başarısızları yeniden | İptal | Tetikle |
|---|---|---|---|---|---|---|---|
| **GitHub** (ve Enterprise Server) | ✓ | ✓ | ✓ iş bitince | ✓ | ✓ | ✓ | ✓ — workflow'un bir `workflow_dispatch` tetikleyicisi olmalı |
| **GitLab** (ve self-managed) | ✓ — pipeline'lar, aşamaya göre işler | — | ✓ | — | ✓ (*Retry*) | ✓ | ✓ — ref üzerinde `.gitlab-ci.yml`'ı çalıştırır |
| **Azure DevOps** | ✓ — build'ler, aşamaya göre işler | ✓ (görevler) | ✓ çalışırken | — | ✓ | ✓ | ✓ — deponun herhangi bir build tanımı |
| **Forgejo / Gitea** | ✓ Actions çalıştırmaları API'si olan sunucularda | ✓ | ✓ iş bitince, sunucu bir token'a veriyorsa | — | — | — | — |
| **Bitbucket** | — | | | | | | |

## Grafikteki rozetler

Aynı CI, grafikte her commit'in yanında küçük bir rozet olarak da görünür: yeşil,
kırmızı ya da çalışırken bir saat. Job'lar için üzerine gelin; sunucunun sayfası için
tıklayın. Rozetlerin kaynağı:

| Sunucu | Kaynak |
|---|---|
| GitHub | Commit'in check run'ları — yalnızca Actions değil, GitHub'a rapor veren her CI |
| GitLab | Her pipeline job'unu içeren commit durumları. Elle çalıştırılan bir job (örneğin bir dağıtım) rozeti saatte takılı bırakmaz |
| Azure DevOps | Deponun en son 100 derlemesi, commit'e göre eşleştirilmiş |
| Forgejo / Gitea | Commit'in birleşik durumu — Forgejo Actions ve her harici CI |
| Bitbucket Data Center | Commit'in derleme durumları |

Her yanıt hatırlanır — "burada CI yok" dahil — ve bir commit yalnızca yanıtı
değişmiş olabileceğinde yeniden sorulur: çalışırken her 45 saniyede, bittiğinde her 10
dakikada ve hiç CI'ı olmamış bir commit için giderek daha seyrek. Bu, kalabalık bir
grafiği sunucunun saatlik kotası içinde tutar.

## Sınırlar

- **Bilinçli üç seçim.** Başarısız testler adımların üstünde listelenir, çünkü
  başarısız bir çalıştırma, düzenleyiciden bir tık uzaktaki dosya ve satır için
  açılır. *İlk hata*, yalnızca hatalar, kaydırma, kopyalama ve *Logu indir*,
  logun araç çubuğunda aramanın yanında durur. *İş akışını tetikle* yalnızca
  workflow'u ve ref'i sorar: runner işletim sistemi ya da önbellek anahtarı her
  barındırıcının dispatch'inin kabul ettiği bir parametre değildir — bunu isteyen
  bir workflow, barındırıcıda onu bir girdi olarak tanımlar.
- **Workflow kartları yalnızca sayfanın listelediği çalıştırmaları bilir** —
  geçerli dal filtresinin son 50'sini — ve sayfa bitmiş bir çalıştırmanın
  işlerini okuyunca en yavaş işi adlandırır.
- **Liste son 50 çalıştırmayı tutar.** Durum, workflow ve olay filtreleri
  bunları daraltır; yalnızca dal filtresi barındırıcıdan daha fazlasını ister.
- **GitHub ve Forgejo bir işin logunu ancak iş bitince verir.** Böyle bir iş
  çalışırken adımları logun başlıklarında ilerler ve sayfa logun henüz hazır
  olmadığını söyler; barındırıcı onu sunar sunmaz yüklenir.
- **Bir logun 64 MB'ına kadar.** Daha fazlasını yazdıran bir iş son 64 MB'ını
  gösterir ve bunu logun üstünde söyler — hata sondadır.
- **Adımlar loga runner'ın işaretleriyle eşlenir.** GitHub her adımın adını
  değil komutunu yazar, bu yüzden adımlar bu açılışları sırayla alır; alışılmadık
  bir workflow (kendi gruplarıyla bir composite action) onları kaydırabilir.
  Azure görevin adını yazar ve tam eşleşir. GitLab adım bildirmez.
- **Çıkış kodu adımın hata satırlarından okunur** ("exit code 1", "exited with
  code '1'"). Bir tane yazdırmadan başarısız olan bir adım bunun yerine
  *Başarısız* gösterir.
- **Başarısız test logun metninden okunur.** Vitest, Jest ve pytest tanınır;
  başka bir runner, bir build hatası ya da kesilmiş bir log yalnızca logu
  gösterir. Runner'ın checkout dışında yazdığı bir yol açılamaz.
- **Renkler satır satır hesaplanır.** Bir aracın bir satırda açıp başka bir
  satırda kapattığı renk yalnızca ilkinde görünür; neredeyse her runner her
  satırı sıfırladığından bu nadiren görülür.
- **Kaydırma sabit genişlikli metin varsayar.** Geniş karakterlerle (emoji, CJK)
  dolu bir satır kenardan biraz önce alta geçebilir. Kaydırma kapalıyken uzun
  satırlar yana kayar, adım başlıkları ise yerinde kalır.
- **PR numaraları barındırıcının söylediğine bağlıdır.** GitHub pull request'i
  yalnızca aynı depodan gelen çalıştırmalar için listeler, fork'tan gelenler için
  değil; GitLab bunu merge request pipeline'ları için, Azure PR build'leri için
  söyler. Forgejo çalıştırmaları bağlantı taşımaz.
- **Runner'ın adı barındırıcıdan gelir** — GitHub'ın runner'ı, GitLab'ın runner
  açıklaması, Azure'un agent'ı. Bunu bildirmeyen Forgejo sunucuları hiçbirini
  göstermez.
- **Token'ın CI erişimi olmalı.** İnce ayarlı bir GitHub token'ı listelemek için
  *Actions: read*, yeniden çalıştırmak, iptal etmek ya da tetiklemek için *Actions:
  write* ister; klasik bir token `repo` ister. Bir GitLab token'ı listelemek için
  `read_api`, düğmeler için `api` ister. Bir Azure token'ı *Build: read* ister
  (düğmeler için *Build: read & execute*); olmadan sayfa ve rozetler hata vermek yerine
  boş kalır.
- **Azure rozetleri yalnızca 100 derleme geriye uzanır.** Daha eski bir commit'in
  rozeti yoktur, ama CI çalıştırmaları sayfası derlemesini yine listeler.
- **Azure'da yeniden çalıştırma "başarısızları yeniden dene"dir.** Aşamaları olan YAML
  pipeline'larında çalışır; klasik bir pipeline bunu reddedebilir ve sayfa sunucunun
  yanıtını gösterir.
- **Bir iş akışını tetiklemek girdilerini sormaz.** Varsayılanı olmayan zorunlu girdileri
  olan bir GitHub workflow'u ya da GitLab pipeline'ı, sunucu tarafından kendi mesajıyla
  reddedilir.
- **Forgejo salt okunurdur, ve yalnızca yeni sunucularda.** Eski Forgejo ve Gitea
  sunucularında çalıştırmaları listeleyecek bir API yoktur; sayfa sunucunun
  desteklenmediğini söyler ve grafik rozetleri commit durumları üzerinden çalışmaya
  devam eder. Token'ın göremediği bir depo "desteklenmiyor" olarak değil, erişim
  hatası olarak görünür.
- **Bitbucket'ın çalıştırmalar sayfası yoktur.** Data Center'da CI yalnızca bir durum
  bildiren harici bir sistemdir (Jenkins, Bamboo…) — o durum grafik rozetidir.
  bitbucket.org Pipelines desteklenmez.
- **Tek uzak depo.** Sayfa `origin`'i okur; bir fork'un diğer uzak deposundaki
  çalıştırmalar listelenmez.

**Ayrıca bakın:** [Yerel CI](local-ci.md) · [Sunucular ve pull request'ler](hosting.md)
