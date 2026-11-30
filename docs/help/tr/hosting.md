---
title: Sunucular ve pull request'ler
category: Eşitleme ve çoklu depo
order: 56
summary: PR'ları her yerde oluşturun; GitHub ve GitLab'da inceleyip birleştirin.
keywords: pr’ı kapat yeniden aç terk et reddet taslak incelemeye hazır taslağa taşı inceleyenler atananlar etiketler inceleme iste close pull request reopen abandon decline draft ready for review mark ready move to draft pull request PR merge request reviewers assignees labels request review birleştirme isteği inceleme onay issue konu GitHub GitLab Bitbucket Azure DevOps review approve merge issues GitHub Enterprise Server GHES self-hosted on-premises kendi sunucunuz self-managed GitLab sunucuları birden çok GitLab örneği Data Center Stash HTTP access token
source: eac4cc7ddcc7022edd096f72429e98fe52fc9b31
---

# Sunucular ve pull request'ler

## Oluşturma

Uygulamadan çıkmadan bir pull (ya da merge) request oluşturun: dal açılır
listeleri, dalın commit'lerinden önceden doldurulmuş başlık ve gövde, taslak
düğmesi ve request'in birlikte varması gereken kişiler ve etiketler. **PR
oluştur** düğmesine basmadan önce iletişim kutusu, pull request'in ne
getireceğini ve temiz birleşip birleşmeyeceğini de söyler; böylece yanlış bir
hedef ya da unutulmuş bir rebase sunucuda değil burada ortaya çıkar.

![Bir pull request oluşturma: 4 commit, 4 dosya ve çakışma yok gösteren dal kartı, bir feat başlığı, bir inceleyen, bir atanan ve iki etiket](../../screenshots/create-pr.webp)

### İletişim kutusunun gösterdikleri

| Bölüm | Size söyledikleri |
|---|---|
| **Başlık** | Deponun adı ve request'in gideceği sunucu (GitHub, GitLab, Bitbucket, Azure DevOps, Forgejo) |
| **Kaynak → Hedef** | İki dal, her biri bir simgeyle: burada sahip olduğunuz bir dal için dal simgesi, yalnızca uzak depoda olan için bulut |
| **Neler giriyor** | Kaç commit ve dosya, eklenen ve silinen satırlar, ve **main ile çakışma yok** ya da **main ile çakışmalar var** (dosyalar için üzerine gelin). **Commit’leri göster** konu satırlarını yerinde açar |
| **Kaynak satırı** | Kaynağın uzak depodaki durumu — aşağıdaki tabloya bakın |
| **Başlık** | Conventional Commits türü renkli bir çip olarak, pull request listesindekiyle aynı renklerde, ve 72'ye karşı bir karakter sayacı |
| **Açıklama** | Etiketinin yanında **Yapay zekâ taslağı** bulunan Markdown düzenleyici. Yazma alanı yaklaşık on satırla başlar ve alt kenarından sürüklenerek uzatılır; Önizleme aynı yükseklikte başlar ve içeride kayar, böylece uzun bir açıklama iletişim kutusunu asla uzatmaz |
| **İnceleyenler, Atananlar, Etiketler** | Tek bir kartta her biri bir satır: seçilenler çip olarak, ardından daha fazlasını yazıp seçmek için **+ ekle** |
| **Seçenekler** | **Taslak olarak oluştur** ve **Oluşturduktan sonra tarayıcıda aç**, yan yana |

Sayılar ön doldurmanın kullandığı aynı karşılaştırmadan gelir ve çakışma
denetimi [Çakışma radarı](conflict-radar.md)'nın çalıştırdığı denetimin
aynısıdır: git iki dalı bellekte birleştirir ve hangi dosyaların çakışacağını
bildirir; çalışma ağacınıza, indeksinize ya da herhangi bir dala dokunmaz.

*Sınırlar:* çakışma denetimi bu bilgisayarda olanla çalışır: kaynağın sizdeki
kopyası ve hedefin son fetch'teki hali. Sunucunun, sizin fetch etmediğiniz
commit'lerle gördüğü bir çakışma burada görünmez. 2.38'den eski bir git ile
(`merge-tree --write-tree` yok) denetim tahmin yürütmek yerine sessiz kalır.
Hedef kaynağın tamamını zaten içeriyorsa satır **Zaten main içinde** der —
pull request'in getireceği bir şey yoktur. Sayaçtaki 72, listelerin ve
bildirimlerin başlıkları kesmeye başladığı yerdir; bunu aşınca sayaç kehribar
rengine döner ama oluşturmanızı asla engellemez.

### Hangi dalları seçebilirsiniz

Bir pull request sunucudaki dallar arasında açılır, bu yüzden iki liste de her
dalı gösterir: yereldekileri ve — bulut simgesiyle — yalnızca pull request’in
açıldığı uzak depoda bulunanları. Kaynağın altında bir satır onun durumunu
söyler:

| Kaynak… | İletişim kutusunun yaptığı |
|---|---|
| **Hem burada hem orada, eşit** | *origin ile güncel.* — yapılacak bir şey yok |
| **Yalnızca uzak depoda** | Yapılacak bir şey yok: pull request oradan açılır ve ön doldurma uzak deponun kopyasını okur. **Buraya da al** ondan yerel bir dal oluşturur, ona geçmeden |
| **Yalnızca bu bilgisayarda** | **PR oluştur** bekler: sunucunun onu açacağı bir şey yok. **origin hedefine gönder** dalı gönderir ve satır kaybolur |
| **Hem burada hem orada, gönderilmemiş commit’lerle** | Sayıyı veren bir uyarı — pull request yalnızca uzak depoda olanı gösterir — ve aynı **origin hedefine gönder** |

Uzak dallar son fetch’in getirdikleridir: o zamandan beri başka bir makineden
gönderilen bir dal, bir fetch’ten sonra görünür.

### Ön doldurmanın saydıkları

Başlık, gövde ve **Yapay zekâ taslağı**, sunucunun pull request’in değişiklikleri
olarak göstereceği şeyi anlatır — bu yüzden sunucunun ölçtüğü gibi ölçülürler:
hedef dalın **uzak depodaki** kopyasına (`origin/main`) göre, yerel `main`
dalınıza göre değil. Bu, bir özellik dalında `git pull origin main` sonrasında
önemlidir: merge upstream çalışmasını içeri alırken yerel `main` olduğu yerde
kalır ve yerel dalla yapılan bir karşılaştırma upstream’den gelen her commit’i
sizinmiş gibi listelerdi.

- İletişim kutusu açılırken uzak depodan yalnızca o dalı çeker — sessizce,
  parola sormadan ve kısa bir zaman aşımıyla — böylece karşılaştırma günceldir.
- Yalnızca kendi commit’leriniz listelenir. Merge commit’leri dışarıda kalır,
  uzak depodaki hedefin zaten içerdiği her şey de.
- Yapay zekânın okuduğu diff, dalın uzak hedeften ayrıldığından beri olan
  değişiklikleridir (`git diff origin/main...feature`).
- Uzak depo, iletişim kutusunun PR’ı oluşturduğu depodur; eşleşme yoksa kaynak
  dalın upstream uzak deposu, o da yoksa `origin`.

*Sınırlar:* çevrimdışıyken ya da uzak depo fetch’i reddettiğinde karşılaştırma
en son çekilen `origin/main`’i kullanır ve dal seçicilerinin altındaki küçük bir
not bunu söyler — upstream o zamandan beri ilerlediyse liste, sunucunun
göstermeyeceği commit’leri içerebilir. Uzak depoda böyle bir dal hiç yoksa
yerine yerel dal geçer, yine bir notla. Fetch `origin/<hedef>`’i günceller,
başka hiçbir şeyi değil; yerel dallarınız asla taşınmaz. Pull request’in kendisi
her durumda etkilenmez — sunucu kendi commit’lerini kendisi hesaplar.

### Oluştur’a bastıktan sonra

Yeni pull request uygulamada listelenir: kenar çubuğundaki **PULL REQUEST’LER**
bölümü hemen yenilenir ve bir ileti — *PR #12 oluşturuldu. Kenar çubuğundaki PULL
REQUEST’LER bölümünden takip edin.* — onu kendi sayfasında açan bir **Uygulamada
görüntüle** bağlantısı taşır; listede tıklamanın açtığı sayfanın aynısı (her
sunucunun orada ne gösterdiği için [İnceleme](#i̇nceleme--github-ve-gitlab)
bölümüne bakın).

Siz istemedikçe tarayıcı kapalı kalır. **Oluşturduktan sonra tarayıcıda aç**
seçeneğini işaretlerseniz yeni isteğin sunucudaki sayfası da açılır, bu seçenek
yokken olduğu gibi. Seçim bir sonraki pull request için bu bilgisayarda
hatırlanır; başlangıçta kapalıdır.

Sol alttaki **Tarayıcıda aç** başka bir şeydir: burada hiçbir şey oluşturmaz ve
sunucunun kendi *compare* sayfasını iki dal doldurulmuş olarak açar.

*Sınırlar:* bölüm `origin`’in pull request’lerini listeler. İletişim kutusu başka
bir uzak depo için açıldıysa **Uygulamada görüntüle** yeni isteği yine açar,
ancak bölüm onu listelemez. Bağlantılı ileti birkaç saniye sonra kaybolur; istek
o zaman bölümde (origin) ya da sunucuda bir tık uzaktadır.

### İnceleyenler, atananlar ve etiketler

İnceleyensiz açılan bir pull request biri fark edene kadar bekler; etiketsiz
açılan bir pull request ekibin dayandığı ön sınıflandırmayı atlar. Bu yüzden
iletişim kutusu bunları en baştan, seçici alanlar olarak ister: bir oturum
adının, bir adın ya da bir etiketin bir kısmını yazın, listeyi ↓ (ya da Enter)
ile açın, ↑/↓ ve Enter (ya da fare) ile seçin; her seçim, × — ya da boş bir
alanda Backspace — ile kaldırılan bir çipe dönüşür. Enter göremediğiniz bir
satırı asla eklemez: liste kapalıyken yalnızca listeyi açar, bir giriş yöntemi
(Japonca, Çince, Korece) karakter oluştururken de tuşlar onundur. Tab sonraki
alana geçer ve listeyi kapatır. Etiketler renklerini, kişiler — sunucu
veriyorsa — fotoğraflarını gösterir.

**Oluştur**’a bastığınızda bir alanda kalan metin atılmaz. Listedeki bir satırı
tam olarak adlandırıyorsa (büyük/küçük harf ayırmadan bir oturum adı ya da
etiket) o satır eklenir; alan yazılan girdileri kabul ediyorsa (yeni bir etiket
ya da listenin okunamadığı yerde bir oturum adı) metin olduğu gibi eklenir.
Yalnızca liste satırlarını kabul eden bir alanın ekleyebileceği bir şey yoktur;
bu yüzden orada eşleşmeyen metin, oluşturmayı engellemek yerine bırakılır. Bir
oturum adı `@` ile yazılabilir — `@ana`, `ana` olarak gönderilir.

Üçü de isteğe bağlıdır. Boş bırakın, istek uygulamanın her zaman gönderdiği
isteğin tıpkısı olur. Seçenekler iletişim kutusu açılırken okunur — bu sırada
küçük bir *Yükleniyor…* satırı görünür — ve birkaç dakika saklanır, böylece
iletişim kutusunu yeniden açmak sunucuya tekrar sormaz. Bu bellek hesap
başınadır: profil değiştirin ya da token değiştirin, listeler yeniden okunur. Bu,
iletişim kutusu açıkken olursa o ana kadarki seçimler de temizlenir — bir hesabın
listelerinden seçilen kişiler ve etiketler asla başka bir hesap adına
gönderilmez.

Seçenekleri okumak kayıtlı kimlik bilgilerinize asla dokunmaz. Token bir listeyi
okuyamıyorsa — örneğin yalnızca Code kapsamına sahip, ekipleri okuyamayan bir
Azure DevOps PAT’i — o alan bunu söyler ve iletişim kutusunun geri kalanı eskisi
gibi çalışır; pull request’in ve push’larınızın kullandığı kayıtlı git oturumu
olduğu gibi kalır.

Aynısı oluşturmadan sonra da geçerlidir. Yalnızca oluşturma işleminin kendisi,
sunucunun reddettiği kayıtlı bir git oturumunu değiştirebilir (ve yalnızca bir
kez); ardından gelen çağrılar — Azure DevOps etiketleri, GitHub’ın inceleyenleri,
atananları ve etiketleri — oluşturmanın başarılı olduğu oturumu kullanır ve
kayıtlı bir kimlik bilgisini asla kaldırmaz. Hesabınız etiket tanımı
oluşturamadığı için Azure DevOps’un reddettiği bir etiket yalnızca etiketlere mal
olur, fazlasına değil.

Uygulamanın yolunu depo olarak okuyamadığı (`<server>/scm/PROJECT/repo.git`) bir
Bitbucket Data Center uzak deposu, bunu söyleyen bir iletiyle reddedilir. Asla
bitbucket.org’a geri düşmez; bu yüzden Data Center’ın token’ı oraya asla
gönderilmez.

Her sunucu farklı bir küme kabul eder ve iletişim kutusu yalnızca deponun
sunucusunun desteklediği alanları gösterir:

| Sunucu | İnceleyenler | Atananlar | Etiketler | Seçenekler nereden gelir |
|---|---|---|---|---|
| **GitHub**, GitHub Enterprise Server | ✓ | ✓ | ✓ | Deponun atanabilir kullanıcıları; etiketleri ya da yazılan yeni bir etiket |
| **GitLab**, gitlab.com ve kendi sunucunuz | ✓ | ✓ | ✓ | Projenin üyeleri, devralınanlar dahil; etiketleri ya da yazılan yeni bir etiket |
| **Azure DevOps** | ✓ | — | ✓ | Projenin ekipleri ve üyeleri; etiketler serbestçe yazılır |
| **Bitbucket** (bitbucket.org) | ✓ | — | — | Workspace’in üyeleri, yoksa deponun varsayılan inceleyenleri |
| **Bitbucket Data Center** | ✓ | — | — | Depoyu okuyabilen kullanıcılar |
| **Forgejo** | — | — | — | Hiçbir alan gösterilmez |

Her biri bunları nasıl ayarlar:

- **GitHub** önce pull request’i açar, sonra incelemeleri ister, atananları
  ekler ve etiketleri uygular — oluşturmadan sonra üç çağrı.
- **GitLab**, **Azure DevOps**’un inceleyenleri ve iki **Bitbucket** da bunları
  oluşturmanın kendisiyle birlikte gönderir. Azure etiketleri ardından gelir, her
  biri için bir çağrı.
- **Azure DevOps** ya da **Bitbucket**’lardan biri oluşturmayı inceleyenler
  yüzünden reddederse — erişimi olmayan biri, yazarın kendisi, o zamandan beri
  silinmiş bir hesap — uygulama pull request’i onlar olmadan bir kez daha
  oluşturur ve inceleyenlerin ayarlanmadığını söyler. Yalnızca hiçbir şeyin
  oluşturulmadığı anlamına gelen bir doğrulama yanıtından (400 ya da 409, veya
  Data Center’ın tanımadığı bir kullanıcı adı için verdiği 404) sonra yeniden
  dener; böylece bir pull request asla iki kez açılmaz. Oturum açma hatası,
  sunucu hatası ya da kopan bağlantı geldiği gibi bildirilir; sunucunun başka bir
  alana (bitbucket.org) ya da başka bir nedene (Data Center’da yinelenen pull
  request) bağladığı ret yeniden denenmez.

*Sınırlar:*

- **Kendi inceleyeniniz olarak önerilmezsiniz** GitHub’da ve Bitbucket’ta: ikisi
  de yazarı reddeder. GitLab ve Azure DevOps buna izin verir, bu yüzden orada
  listedesiniz.
- **Listeler binde durur** — kişi ya da etiket, 100’er 100’er okunur. Azure
  DevOps projenin ilk on ekibinin üyelerini okur (her birinde 500’e kadar); her
  ekip yine kendi başına inceleyen olarak önerilir. Bir Bitbucket Data Center
  listesi de aynı binde durur. bitbucket.org’da token workspace üyelerini
  listeleyemediğinde ve bunun yerine yalnızca deponun varsayılan inceleyenleri
  önerildiğinde liste aynı şekilde işaretlenir. Bu nedenlerden herhangi biriyle
  — ya da üyeleri okunamayan bir ekip yüzünden — kısalan bir liste alanın altında
  *Bu liste eksik olabilir* der; böylece eksik bir ad, erişimi olmayan biri
  sanılmaz.
- **Yeni etiketler yazılabilir** GitHub’da, GitLab’da ve Azure DevOps’ta: listede
  olmayan bir ad *“…” ekle* olarak önerilir ve sunucu etiketi oluşturur. Azure
  DevOps’un okunacak bir etiket listesi hiç yoktur, bu yüzden orada alan yalnızca
  yazılarak doldurulur. Atananları yoktur.
- **Bitbucket’ta atanan ve etiket yoktur** pull request’lerde; ne bulutta ne Data
  Center’da.
- **Token’ın okuyamadığı bir liste** — doğru kapsamı olmayan bir GitLab token’ı,
  varsayılan inceleyeni olmayan bir depoda workspace üyelerini listeleyemeyen bir
  Bitbucket token’ı — bunu söyleyen bir not alır ve pull request yine
  oluşturulabilir. Kişinin oturum adıyla belirtildiği yerde (GitHub, Bitbucket
  Data Center) alan kullanılabilir kalır: oturum adını yazıp Enter’a basın.
  Sunucunun kimsenin yazamayacağı bir iç kimlik istediği yerde (GitLab,
  bitbucket.org, Azure DevOps inceleyenleri) alan devre dışıdır. Etiketler her
  zaman yazılabilir.
- **Sunucunun sonradan reddettiği bir seçim** pull request’i geri almaz: pull
  request her zamanki gibi oluşturulur, listelenir (ve işaretlediyseniz
  tarayıcıda açılır), ikinci bir ileti de neyin ayarlanamadığını (örneğin
  *inceleyenler*) söyler; böylece onu sunucuda ekleyebilirsiniz. Bu şunları
  kapsar: GitHub’ın bir inceleme isteğini reddetmesi, GitHub’ın kabul etmediği bir
  atananı sessizce atlaması (yanıtındaki atananlar seçimlerinizle karşılaştırılır),
  GitLab’ın erişimi olmayan bir inceleyeni sessizce düşürmesi, Azure DevOps’un ya
  da Bitbucket’ın bir inceleyeni doğrudan reddetmesi (yukarıdaki yeniden denemeye
  bakın) ve seçilen bir inceleyeni dışarıda bırakan bir sunucu. Sunucunun kendi
  eklediği inceleyenler — örneğin Bitbucket’ın varsayılan inceleyenleri —
  seçimleriniz sayılmaz: her seçim ada ya da kimliğe göre aranır.

**GitHub, GitLab, Bitbucket ve Azure DevOps** üzerinde çalışır. Dördünün de açık
PR/MR'ları kenar çubuğunda listelenir.

[Dal karşılaştırmasından](merging.md#compare-any-two-refs), grafikten, PR
panelindeki `+` düğmesinden ya da bir issue'dan başlatın (issue `Closes #N`
satırını sizin için doldurur).

Dal karşılaştırması **PR oluştur…** seçeneğini yalnızca deponun kullandığı
profilin o sunucuda oturum açacak bir şeyi — bir token ya da bağlı bir oturum —
olduğunda sunar. Başlangıçtan hemen sonra, kayıtlı token’lar henüz anahtarlıkta
kilitliyken, düğmeyi yalnızca çizmek için anahtarlığa sormak yerine yine de
sunar: tıklama depoyu açar ve orada hiç hesap olmadığı anlaşılırsa iletişim
kutusu bunu açıkça söyler.

## Listedeki yığınlar

Birbirinin üstünde duran pull request'ler tek bir satıra katlanır: yığın
simgesi, zincirin indiği dal ve kaç tane olduğu. Açtığında zinciri okuma
sırasıyla görürsün — yapraktan tabana — ve her satırın altında neye merge
olduğunu söyleyen küçük bir ok olur; yön ekranda durur, dört temele bakıp
çıkarılmaz.

O grubu iki şey oluşturur: pull request'ler bir [yerel yığına](stacks.md) aitse
GitHub'ın kendi yığın numarası; değilse ref'lerin kendisi — temeli bir başkasının
ucu olan pull request onun üstünde durur. İkinci kural, bunun GitLab, Bitbucket
ve Azure DevOps'ta da, bunların hiçbiri yokken açılmış zincirlerde de
çalışmasının sebebidir.

![Pull request listesindeki bir yığın](../../screenshots/pr-stack-list.webp)

Her satır kendi ucundaki **kontrollerin** durumunu taşır — sayılar için üzerine
gel — ve GitHub'da ayrıca çoktan kapanmış ya da merge edilmiş katmanları da; açık
PR listesi bunları gizlerdi. **Kapalı** bir katmanın üstündeki katman engellenmiş
olarak işaretlenir: kendi kontrolleri yeşil olabilir, ama hedeflediği dal asla
inmeyecektir. Satırın eylemleri üzerine gelince çıkar, başlık genişliğini korusun
diye.

Kontrolleri okumak pull request başına bir istek eder, o da yalnızca liste
yenilenince.

## Bir fork’un üst deposundaki pull request’leriniz

Bir fork’ta önemli olan pull request’ler genellikle fork aldığınız depoda
açtıklarınızdır ve onlar sizin fork’unuzda değil, orada durur. Bu yüzden bir
deponun `origin`’den farklı bir GitHub deposunu gösteren bir `upstream` uzak
deposu varsa, liste `upstream`’den de açık pull request’leri ister ve **yalnızca
dalı sizin fork’unuzdan gelenleri** tutar. Bunlar fork’unuzunkilerin altında, üst
deponun adını taşıyan bir başlık altında görünür: **owner/repo üzerinde**. Bir
tıklama, aynı ayrıntı görünümünü kontrolleri ve incelemesiyle üst depoda açar.

![Fork’un kendi pull request’i, altında üst depodaki pull request’leri, On example/pr-ready-branch altında](../../screenshots/fork-upstream-prs.webp)

*Sınırlar:* yalnızca GitHub ve yalnızca `upstream` adlı bir uzak depo. Üst
deponun diğer pull request’leri bilerek dışarıda bırakılır: o, onun kuyruğudur,
sizin işiniz değil. Yığınlar ve dal aramaları hâlâ yalnızca `origin` listesiyle
çalışır. Üst depoyu listelemek her yenilemede bir istek daha demektir.

## İnceleme — GitHub ve GitLab

![Konuşma ve inceleyici kenar çubuğuyla pull request sayfası](../../screenshots/pull-request-page.webp)

Bir pull request’e tıklamak onu **kendi sayfasında** açar. Sayfa, wiki gibi
deposuna bağlıdır: deponun sekmesinde ya da bir gruptaki çipinde PR numarasını
taşıyan bir simge. Geri dönmek için simgeye ya da deponun adına yeniden tıklayın.
PR’ın sağ tık menüsündeki **Yeni sekmede aç**, ona bunun yerine kendi sekmesini
verir. Depo hiçbir yerde açık değilse PR kendi sekmesinde açılır.

İş ana sütunda yapılır; kenar çubuğu, kaydırmanıza gerek kalmadan PR’ın *ne*
olduğunu söyler. Yapay zekâ açıkken başlıktaki ✨ düğmesi, PR’ın diff’ini sunucunun
bildirdiği haliyle inceler; böylece hiç çekmediğiniz bir dal için bile çalışır
(bir fork, başkasının dalı).

Ana sütunun üç bölümü vardır:

| Bölüm | İçeriği |
|---|---|
| **Konuşma** | Açıklama, yorumlar ve satır içi inceleme dizileri (`dosya:satır`, yanıtlarıyla). Yalnızca konuşma kayar: yorum / onay / değişiklik iste seçenekli yorum kutusu ve birleştirme kutusu (merge, squash veya rebase) altta sabit kalır, böylece uzun bir pull request onları asla erişilemez hâle getirmez |
| **Dosyalar** | Değişen her dosya ve seçilenin diff’i listenin yanında; sözdizimi vurgulama ve kelime düzeyinde değişikliklerle (o ayar açıkken gizli görünen dosyalar maskelenir). ✓ “görüldü” listesi ilerlemenizi hatırlar. Sunucunun diff göndermediği bir dosya (ikili ya da çok büyük) sunucuya bağlantı verir |
| **Kontroller** | Head commit'in CI'ının nasıl geçtiği ve neden başarısız olduğu — bkz. [Kontroller sekmesi](#kontroller-sekmesi). Deponun tüm çalıştırmaları — yalnızca bu pull request’inkiler değil — [CI çalıştırmaları](ci-runs.md) sayfasındadır |

Kenar çubuğu şunları gösterir:

| Satır | Gösterir |
|---|---|
| **Yazar** | Kimin ve ne zaman açtığı |
| **Durum** | Açık, taslak, birleştirildi (kim, ne zaman) ya da kapalı; hedefle çakışmalar |
| **İnceleyiciler** | Her inceleyicinin son kararı (onaylandı, değişiklik istendi, yorumlandı) ve kimin hâlâ incelemesi gerektiği, ekipler dahil |
| **Atananlar, etiketler, kilometre taşı** | Sunucuda ayarlandığı gibi; etiketler kendi renklerinde |
| **Dallar** | Kaynak → hedef ve geldiği fork |
| **Değişiklikler** | Değişen dosyalar, commit’ler, eklenen ve silinen satırlar, bir çubukla |
| **Kontroller** | Geçti / başarısız / sürüyor; Kontroller bölümüne bir tık uzaklıkta |
| **Katılımcılar** | Katılan herkes |
| **Etkinlik** | Ne zaman açıldığı ve son güncellendiği |

GitLab bir merge request için satır toplamlarını bildirmez; dosya listesi
yüklendiğinde oradan toplanır. Sunucunun bildirmediği satır gösterilmez.

Biri inceleme ortasında force-push yaparsa, [o zamandan beri ne değişti](range-diff.md)
neyin kaydığını tam olarak gösterir.

### Kontroller sekmesi

Kırmızı bir kontrol tek bir soruyu kötü yanıtlar: *ne* bozuldu. Kontroller sekmesi
bu soruyu CI'ın web sitesine gitmeden yanıtlar. Sekmenin etiketi başarısız
kontrollerin sayısını kırmızıyla taşır, böylece açmadan önce bilirsiniz.

![Kontroller sekmesi: çalıştırmanın özeti, günlükten okunan başarısız test ve numaralı günlük](../../screenshots/pr-check-log.webp)

- En üstteki **özet**, kaç kontrolün başarısız olduğunu (ya da hepsinin geçtiğini
  veya kaçının hâlâ çalıştığını), hangi commit'te, sonuncusunun ne zaman bittiğini
  ve toplamda ne kadar sürdüklerini söyler. **Başarısızları yeniden çalıştır**
  başarısız işleri sunucuda yeniden başlatır; **CI çalıştırmalarını aç** deponun
  [CI çalıştırmaları](ci-runs.md) sayfasını açar.
- **Her kontrol için bir kart**; nasıl bittiği ve ne kadar sürdüğüyle. Başarısız
  bir kontrol kendiliğinden açılır; geçen bir kontrol **Logu gör**'e basılana dek
  tek satır kalır. **Logu kopyala** günlüğü düz metin olarak kopyalar; **Sunucuda
  gör →** kontrolü sunucunun sitesinde açar.
- **Başarısız test.** Günlük bir **vitest**, **jest** ya da **pytest** çalıştırması
  olduğunda kart başarısız testleri, hatayı ve yerini adlandırır: `path:line`
  çipi ve **Düzenleyicide aç** dosyayı o satırda [düzenleyicinizde](editor.md)
  açar; **PR diff’inde gör**, pull request o dosyayı değiştiriyorsa Dosyalar
  sekmesinde o dosyaya geçer.
- **Tam günlük** kartın altında katlanır; numaralı, renkleri korunmuş ve bir
  hatayı işaretleyen satırlar vurgulanmış olarak. Çok uzun günlükler son birkaç
  bin satırlarını gösterir, numaralar gerçek başlangıçtan sayılır.

Her sunucunun durumu:

| Sunucu | Uygulamada günlük | Süreler ve commit | Başarısızları yeniden çalıştır |
|---|---|---|---|
| GitHub | GitHub Actions işleri | Evet | Evet — işin workflow çalıştırması |
| GitLab | Pipeline işleri | Evet | Evet — pipeline'ın başarısız işlerini yeniden dener |
| Azure DevOps | Derleme doğrulaması ve pipeline durumları | Hayır | Derleme doğrulaması — derlemenin başarısız işlerini yeniden dener |
| Forgejo | Forgejo Actions işleri | Durumdan, bu yüzden süre kuyrukta beklemeyi de sayar | Hayır — Forgejo'nun bunun için API'si yok |
| Bitbucket Data Center | Hayır | Hayır | Hayır |

Sınırlar:

- Başarısız test bir test raporundan değil, günlüğün metninden okunur. Başka bir
  çalıştırıcı, testler çalışmadan önceki bir hata (derleme ya da kurulum hatası)
  veya hata bölümünden önce kesilmiş bir günlük, eskisi gibi yalnızca günlüğü
  gösterir. En fazla yirmi hata listelenir.
- Günlüğün CI makinesinin kendi yolu olarak yazdığı bir yol (`/home/runner/work/…`)
  mümkün olduğunda depodaki bir yola geri çevrilir; çevrilemeyen gösterilir ama
  açılmaz.
- Başka bir uygulamadan gelen bir kontrolün (kapsam ya da güvenlik hizmeti)
  uygulamada günlüğü yoktur: **Sunucuda gör →** tek giriş yoludur.

### Kapatma, yeniden açma ve taslaklar

Yanlışlıkla mı açtınız, yoksa iş artık istenmiyor mu? Birleştirme kutusunun
yanındaki **PR’ı kapat** onu birleştirmeden kapatır. Önce sorar ve neyin
kaldığını söyler: dal, commit’leri ve konuşma. Kapatılmış bir pull request,
kenar çubuğunun Durum satırında **PR’ı yeniden aç** gösterir; bu kapatmayı geri
alır.

**Taslağa taşı** açık bir pull request’i taslağa geri götürür — hazır değil,
kimseden inceleme istenmemiş — ve **İncelemeye hazır** bir taslağı yeniden
çıkarır. Her biri diğerini geri alır.

Bir birleştirme, kapatma ya da taslak değişikliğinden sonra sayfa yeni durumu
hemen gösterir ve düğmeleri de ona uyar. Bazı sunucular bir sonraki okumaya bir
an için eski durumla yanıt verir — Azure DevOps birleştirmeyi arka planda
tamamlar —, bu yüzden sayfa yeni durumu korur ve sunucu aynı şeyi söyleyene
kadar pull request’i yaklaşık on saniye boyunca birkaç kez yeniden okur.

| Sunucu | Kapatma | Taslak |
|---|---|---|
| GitHub, GitHub Enterprise | Kapatıldı | Sunucunun taslak durumu |
| GitLab | Kapatıldı | Başlık *Draft:* ile başlar — GitLab’ın kendi yolu |
| Azure DevOps | **Abandoned** (terk edildi), onun kapatma için kullandığı sözcük | Sunucunun taslak durumu |
| Bitbucket Data Center | **Declined** (reddedildi), onun kapatma için kullandığı sözcük | Sunucunun taslak durumu (8.18 veya daha yeni) |
| Forgejo | Kapatıldı | Başlık *WIP:* ile başlar — Forgejo’nun kendi yolu |

Sınırlar: bunu kimin yapabileceğine sunucu karar verir — genellikle yazar ve
deponun bakımcıları — ve reddi, sunucunun kendi ifadesiyle gösterilir. Kapatmak
dalı silmez; bunu [Dal temizliği](branch-cleanup.md) yapar.

GitLab farkları, açıkça: GitLab’ın tek bir “incelemeyi gönder” çağrısı yoktur; bu
yüzden **onay** onay uç noktasını kullanır, **değişiklik iste** onayınızı geri alıp
yorumunuzu gönderir. **Rebase-merge** sunulmaz — GitLab merge commit ile
fast-forward arasında proje ayarlarına göre karar verir, bu yüzden birleştirme
menüsü yalnızca merge ve squash gösterir. Satır içi diziler dosyayı ve satırı
gösterir, ama GitLab API’sinin döndürmediği çevredeki diff parçasını göstermez.
İnceleme ve birleştirme gitlab.com’da ve [kendi sunucunuzdaki GitLab’da](#kendi-sunucunuzdaki-gitlab)
çalışır. Bitbucket inceleme için hâlâ tarayıcıda açılır.

Azure DevOps farkları: onay vermek oyunuzu kullanır (*Approved*); **değişiklik
iste** *Waiting for author* oyu verir. PR’ı tamamlamak merge, squash veya rebase
kabul eder. Azure bir PR’ın değişen dosyalarını listeler ama diff göndermez; bu
yüzden uygulama her dosyanın iki sürümünü indirip diff’i kendisi hesaplar — ilk
200 dosya için; ikili bir dosya ya da çok büyük bir değişiklik sunucuya bağlantı
verir. Kişiler baş harfleriyle görünür, çünkü Azure’un profil resimleri oturum
açmış bir tarayıcı ister.

Kenar çubuğu ayrıca **PR’a bağlı iş öğelerini** listeler — numara, başlık, tür ve
durum; her biri tarayıcıda açılır. Onları okumak, iş öğelerini okuyabilen bir
token gerektirir (*Work Items: Read*); o olmadan satır basitçe gösterilmez.

**Kontroller**, bir pipeline’ın ya da harici bir CI’ın gönderdiği her durumun
yanında dalın **derleme doğrulamasını** da içerir — dalın ilkesinin gerektirdiği,
Azure’un bir durum olarak değil ilke sonucu olarak kaydettiği pipeline. Bu
organizasyonun Azure Pipelines derlemelerinden biri olan bir kontrol, günlüğünü
satırın altında gösterir: başarısız olan görevler, her biri kendi adı altında,
ya da hiçbir şey başarısız olmadıysa her işin tüm günlüğü, sondan başlayarak.
Token yalnızca PR’ın kendi organizasyonundaki derlemelere gider. Panel en fazla
üç günlük okur ve bunlar 512 KB’lık ortak bir son kısım bütçesini paylaşır.
Günlükleri okumak *Build: Read* gerektirir; o olmadan satır bunun yerine
tarayıcıyı önerir. Bir kapsamı eksik olan token yalnızca reddedilir — uygulama
bunu asla iptal edilmiş bir oturum sanmaz ve git’in kullandığı kimlik bilgisini
asla düşürmez.

## Kendi sunucunuzdaki GitLab

> **Beta.** kendi barındırdığınız GitLab desteği 4.38’de yeni ve simüle edilmiş sunuculara
> karşı test edildi, henüz gerçek bir kendi barındırdığınız GitLab’a karşı değil. Buradaki bir
> şey sizinkinde çalışmıyorsa — oturum açma, klonlama, pull request’ler, inceleyen listeleri —
> lütfen sunucu sürümüyle ve gördüklerinizle bir
> [issue açın](https://github.com/StarleyDev/githuttbr/issues). Token’ları ve özel adresleri
> eklemeyin.

Bir şirketin GitLab’ı kendi adresinde yaşar ve birçok kişi birden fazlasıyla
çalışır: açık kaynak için gitlab.com ve iş için şirket sunucusu, ya da bir
birleşmeden sonra iki şirket sunucusu. Bir profil hepsini aynı anda tutar —
gitlab.com artı her birinin kendi token’ı olan bir kendi barındırdığınız sunucu
listesi — böylece kimse aralarında geçiş yapmak için profil değiştirmek zorunda
kalmaz.

gitlab.com, **Ayarlar → Bağlı hesaplar → GitLab**’ın en üstündeki token’dır.
Altında, **Kendi barındırdığınız GitLab** bölümünde bir sunucunun adresini yazın
— örneğin `gitlab.example.corp` ya da bir yolun altında sunulan biri için
`https://example.net/gitlab` —, **Sunucu ekle**’ye basın, ardından onun için bir
token yapıştırın. Satır, token’ın hangi hesapla oturum açtığını söyler.

![Ayarlardaki kendi barındırdığınız GitLab listesi: iki eklenmiş sunucu ve reddedilen düz bir http adresi](../../screenshots/gitlab-servers.webp)

O andan itibaren bu sunuculardan birindeki uzak depo GitLab’dır: merge
request’ler listelenir, açılır, incelenir ve birleştirilir; push, fetch ve klon o
sunucunun token’ıyla oturum açar. Klon tarayıcısı ve *depo oluştur*,
gitlab.com’u ve profilin her sunucusunu içeren bir **Sunucu** seçicisi kazanır.

**Her token yalnızca kendi GitLab’ına gider.** Bir uzak deponun hangi token’ı
alacağına, uzak deponun nerede olduğu karar verir: gitlab.com uzak depoları
gitlab.com token’ını, listedeki bir sunucudaki uzak depo o sunucunun token’ını
alır, başka her sunucu hiçbir şey almaz — uygulama bilinmeyen bir sunucunun
“muhtemelen GitLab” olduğunu asla tahmin etmez. Bir gitlab.com token’ı asla bir
şirket sunucusuna, bir sunucunun token’ı asla başka birine ulaşmaz, hiçbiri de
asla gitlab.com’a ulaşmaz. İki sunucu aynı ana bilgisayarı paylaştığında, https
uzak depoları için yolu daha uzun olan kazanır (`example.net`’ten önce
`example.net/gitlab`). Token’lar diğer tüm token’lar gibi işletim sisteminizin
anahtarlığında, sunucularının adresi altında saklanır ve gizli bilgileri dahil
etme seçeneğini işaretlemedikçe ayar dışa aktarımına girmez.

**… üzerinde token oluştur**, o sunucunun token sayfasını `api` ve
`write_repository` önceden seçili olarak açar. Salt okunur bir token sorunsuz
bağlanır, ardından ilk push’ta başarısız olur.

**Profil başına tek GitLab’dan yükseltme.** Bu liste var olmadan önce bir profilin
tek bir *GitLab adresi* vardı ve token’ı o adrese aitti. Böyle bir profil —
diskte, eski bir ayar dışa aktarımında ya da şifreli token deposunda — ilk
okunduğunda dönüştürülür: adres listedeki ilk sunucu olur ve token’ını korur (ve
profil bu bilgisayardaki bir oturum üzerinden oturum açıyorsa o bağlantıyı da).
gitlab.com alanı bundan sonra boştur, kendi gitlab.com token’ına hazırdır. Hiçbir
şey daha önce gönderilmediği bir yere gönderilmez: bir token yalnızca onu veren
örneğe taşınır, vereni belirlenemeyen bir token tahmin edilmek yerine atılır —
yükseltmeden sonra bir sunucu *Bağlı değil* gösterirse token’ı yeniden girin.

Sınırlar:

- **Yalnızca https.** Düz bir `http://` adresi reddedilir, çünkü token ağdan açık
  metin olarak geçerdi. İçinde kullanıcı adı ya da parola (token’ın kendi alanı
  var) veya `?` ya da `#` olan bir adres de öyle.
- **Sunucular token’la oturum açar.** *Profiline bağla* bir gitlab.com oturumu
  bulur; bir sunucu için kişisel erişim token’ı (personal access token)
  yapıştırın. git’in kendi credential helper’ı, profilin hiçbir şeyi olmadığı
  yerde push ve fetch için her zamanki gibi yanıt vermeye devam eder.
- ssh üzerinden yol değil ana bilgisayar karşılaştırılır; bu yüzden aynı ana
  bilgisayarda farklı yollar altındaki iki sunucu bir ssh uzak deposu için ayırt
  edilemez.
- Uzak depo avatarları yalnızca gitlab.com ve github.com için çizilir. Kendi
  barındırdığınız bir uzak depo düz simgeyi alır; böylece grup adları asla genel
  bir sunucuya gönderilmez.

## GitHub Enterprise Server

> **Beta.** GitHub Enterprise Server desteği 4.38’de yeni ve simüle edilmiş sunuculara karşı
> test edildi, henüz gerçek bir GitHub Enterprise Server’a karşı değil. Buradaki bir şey
> sizinkinde çalışmıyorsa — oturum açma, klonlama, pull request’ler, inceleyen listeleri —
> lütfen sunucu sürümüyle ve gördüklerinizle bir
> [issue açın](https://github.com/StarleyDev/githuttbr/issues). Token’ları ve özel adresleri
> eklemeyin.

Kendi sunucularında çalışan bir şirket GitHub’ı — `github.acme.corp` gibi bir
adreste GitHub Enterprise Server — github.com ile aynı API’yi konuşur, yalnızca
başka bir yerde: REST `https://<host>/api/v3` altında, GraphQL
`https://<host>/api/graphql` adresinde. Uygulamaya bildirmeden, böyle bir
sunucudaki uzak depo “herhangi bir git sunucusu”dur: push ve fetch çalışır ama
pull request, issue ya da kontrol yoktur.

Sunucuyu **Ayarlar → Bağlı hesaplar → GitHub → GitHub Enterprise Server**’da
ekleyin: adresini yazın, **Sunucu ekle**’ye basın, ardından onun için bir token
yapıştırın. Satır, token’ın hangi hesapla oturum açtığını söyler. Bir profil,
github.com token’ının yanında her biri kendi token’ına sahip birkaç sunucu
tutabilir.

![Ayarlardaki GitHub Enterprise Server listesi: eklenmiş bir sunucu ve reddedilen düz bir http adresi](../../screenshots/github-enterprise.webp)

O andan itibaren sunucusu bu sunucu olan bir uzak depo GitHub’dır:

| Sunucuda çalışan | Notlar |
|---|---|
| Açık pull request’ler, pull request sayfası, kontroller, inceleme, yorum, birleştirme | github.com’daki gibi |
| İnceleyenler, etiketler ve atananlarla pull request oluşturma | |
| Issue’lar, kilometre taşları, sürümler, bir issue için dal oluşturma | |
| Bir issue’daki bağlı pull request’ler ve Projects alanları | GraphQL; sınırlara bakın |
| Grafikte ve pull request listesinde CI durumu | |
| Commit, etiket ve karşılaştırma bağlantıları | github.com’da değil, sunucuda açılır |
| https üzerinden push, fetch ve klon | O sunucunun token’ıyla oturum açılmış |
| Klon tarayıcısı ve *depo oluştur* | Seçtiğiniz sunucuya karşı |

**Her token yalnızca kendi sunucusuna gider.** github.com token’ı asla bir
Enterprise Server’a, bir sunucunun token’ı asla başka birine gönderilmez;
listede olmayan bir sunucu hiçbir şey almaz — uygulama bilinmeyen bir sunucunun
“muhtemelen GitHub” olduğunu asla tahmin etmez. Bir ana bilgisayar yalnızca
github.com ile bittiği için github.com sayılmaz da: github.com token’ı yalnızca
`github.com`, `api.github.com`, `gist.github.com` ve `ssh.github.com`’a (443
numaralı port üzerinden ssh) gider — aynısı `gitlab.com` (artı
`altssh.gitlab.com`) ve `bitbucket.org` (artı `api.bitbucket.org` ve
`altssh.bitbucket.org`) için de geçerlidir; başka her alt alan adı bilinmeyen bir
sunucudur. Sunucunun portu https üzerinden kimliğinin parçasıdır, bu yüzden
`ghe.example.corp:8443` ve `ghe.example.corp` iki ayrı sunucudur. Token’lar diğer
tüm token’lar gibi işletim sisteminizin anahtarlığında saklanır ve gizli
bilgileri dahil etme seçeneğini işaretlemedikçe ayar dışa aktarımına girmez.

**… üzerinde token oluştur**, sunucunun token sayfasını `repo` kapsamı önceden
seçili olarak açar; bu kapsam pull request’leri, issue’ları, kontrolleri ve
push’u kapsar. `.github/workflows` içine değişiklik push ediyorsanız `workflow`,
sunucunun politikası organizasyon üyeliğini onsuz gizliyorsa `read:org` ekleyin.
Sunucunuz sunuyorsa fine-grained token’lar da çalışır; onlara *Contents*, *Pull
requests* ve *Issues* üzerinde okuma ve yazma erişimi verin.

Sınırlar:

- **Yalnızca https.** Bir `http://` adresi reddedilir, çünkü token ağdan açık
  metin olarak geçerdi. Dahili ve özel adresler sorun değildir — Enterprise
  Server’ların çoğu oralarda yaşar.
- **Yalnızca adres.** Adreste bir yol, bir sorgu ya da kullanıcı adı ve parola
  reddedilir. github.com’un kendisi listenin içinde değil, üstünde ayarlanır.
- **Eski sunucularda yeni özellikler yoktur.** Her sunucu sürümü kendi döneminin
  API’sini getirir. Bir sunucuda olmayan şey, sayfayı başarısız kılmak yerine
  sessizce dışarıda bırakılır: yerel yığınlar, bir issue’nun bağlı pull
  request’leri (“yüklenemedi” gösterirler) ve Projects alanları, onlardan eski bir
  sunucuda boş kalır.
- **Bir sunucuda olmayanlar:** bildirim gelen kutusu ve SSH anahtarı yükleme
  github.com’a ait kalır; *Profiline bağla* (GitHub CLI ya da git’in helper’ı)
  yalnızca github.com hesaplarını bağlar — bir sunucu her zaman token alır.
- Veri yerleşimli GitHub Enterprise Cloud (`<name>.ghe.com`) kapsanmaz: API’si
  farklı bir adreste yaşar, bu yüzden liste onu reddeder. github.com’un kendisindeki
  Enterprise Cloud yalnızca github.com’dur.

## Bitbucket Data Center

> **Beta.** Bitbucket Data Center desteği 4.38’de yeni ve simüle edilmiş sunuculara karşı test
> edildi, henüz gerçek bir Bitbucket Data Center’a karşı değil. Buradaki bir şey sizinkinde
> çalışmıyorsa — oturum açma, klonlama, pull request’ler, inceleyen listeleri — lütfen sunucu
> sürümüyle ve gördüklerinizle bir
> [issue açın](https://github.com/StarleyDev/githuttbr/issues). Token’ları ve özel adresleri
> eklemeyin.

Bitbucket Data Center — ve aynı API’yi paylaşan selefi Bitbucket Server — bir
şirketin kendisinin çalıştırdığı Bitbucket’tır; `bitbucket.acme.corp` gibi bir
adreste, çoğu zaman `/bitbucket` gibi bir yolun altında. Başka adlı bir
bitbucket.org değildir: kendi REST API’si
(`https://<host>[/<path>]/rest/api/…`), workspace yerine projeleri ve kendi
token’ları vardır. Uygulamaya bildirmeden, böyle bir sunucudaki uzak depo
“herhangi bir git sunucusu”dur: git kendi başına oturum açabiliyorsa push ve
fetch çalışır, ama pull request ve derleme durumu yoktur.

Sunucuyu **Ayarlar → Bağlı hesaplar → Bitbucket → Bitbucket Data Center**’da
ekleyin: Bitbucket’ı açtığınız adresi — varsa yoluyla birlikte — yazın, **Sunucu
ekle**’ye basın, ardından onun için bir HTTP erişim token’ı yapıştırın. Satır,
token’ın hangi kullanıcıyla oturum açtığını söyler. Bir profil, bitbucket.org
kimlik bilgisinin yanında her biri kendi token’ına sahip birkaç sunucu
tutabilir.

![Ayarlardaki Bitbucket Data Center listesi: bağlam yolu altında eklenmiş bir sunucu ve reddedilen düz bir http adresi](../../screenshots/bitbucket-data-center.webp)

O andan itibaren o sunucudaki bir uzak depo Bitbucket Data Center’dır — https
klon URL’si (`https://<host>[/<path>]/scm/<project>/<repo>.git`), ssh URL’si
(`ssh://git@<host>:7999/<project>/<repo>.git`) ve kişisel depolar (`~user`)
aynı şekilde:

| Sunucuda çalışan | Notlar |
|---|---|
| Kenar çubuğunda açık pull request’ler, derleme durumu ve sizi bekleyenlerde bir 👁 ile | Yalnızca ilki değil, listenin her sayfası |
| Pull request sayfası: konuşma, satır yorumları, değişen dosyalar ve diff’leri, kontroller | |
| Yorum yapmak, bir satır dizisinde yanıtlamak, onaylamak, değişiklik istemek | Önce karar ayarlanır, incelemenin metni ondan sonra gönderilir; böylece başarısız bir karar sahipsiz bir yorum bırakmaz |
| Birleştirme | Sayfa bir merge check vetosunu (*Requires 2 approvals*, …) sunucunun kendi sözleriyle, gerçek çakışmalardan ayrı gösterir ve veto kalkana kadar **Birleştir**’i kapalı tutar; birleştirmeden önce kontroller yeniden sorulur ve veto varken hiçbir şey birleştirilmez |
| Pull request oluşturma | Başlık, açıklama, taslak; kaynak ve hedef aynı depoda |
| Grafikte derleme durumu | Tek bir istek derlemesi olan commit’leri bulur, sonra yalnızca onlar okunur. Pull request listesinde derlemesi olan en yeni 50 head tam okunur; daha eski satırlar hiçbir şey göstermez |
| https üzerinden push, fetch ve klon | O sunucunun token’ıyla oturum açılmış — listedeki bir sunucunun altındaki bir adres için **Klonla → URL** de, klon iletişim kutusunda seçilen profille; yeni depo daha sonra bu profile bağlanır |
| Tarayıcıdaki *pull request oluştur* sayfası | Sunucuda, onun yolu altında açılır |

**Her token yalnızca kendi sunucusuna gider.** bitbucket.org kimlik bilgisi asla
bir Data Center’a, bir sunucunun token’ı asla başka birine gönderilmez; listede
olmayan bir sunucu hiçbir şey almaz. https üzerinden port *ve* yol bir sunucunun
kimliğinin parçasıdır: `bitbucket.acme.corp/bitbucket` ve `bitbucket.acme.corp`
iki ayrı sunucudur. Yolu olmayan ve kendi portu olan ssh üzerinden ana bilgisayar
adı karşılaştırılır. Token’lar diğer tüm token’lar gibi işletim sisteminizin
anahtarlığında saklanır ve gizli bilgileri dahil etme seçeneğini işaretlemedikçe
ayar dışa aktarımına girmez.

**Ana bilgisayar adını başka bir sunucuyla paylaşan bir Data Center.** Kendi
barındırdığınız bir GitLab, bir Forgejo ya da bir GitHub Enterprise Server aynı
ana bilgisayar adında yaşadığında — GitLab için `git.acme.corp`, Data Center için
`git.acme.corp:7990` ya da `git.acme.corp/bitbucket` —, bir https uzak deposu,
tam adresinin (port ve yol dahil) altında bulunduğu sunucuya aittir; en uzun yol
kazanır. Bir ssh uzak deposu daha az şey söyler. `ssh://git@git.acme.corp:7999/…`
diye yazılmışsa Data Center’dır. 22 numaralı porta ulaşan bir uzak depo — hiç
port belirtemeyen kısa biçim `git@git.acme.corp:team/app.git` ile
`ssh://git@git.acme.corp/…` ya da `ssh://git@git.acme.corp:22/…` — Data Center’ın
7999’una değil, 22 numaralı porttaki ssh hizmetine ulaşır ve tam olarak bir
diğeri olduğu sürece o ana bilgisayar adındaki *diğer* sağlayıcı sayılır. İki
sağlayıcının paylaştığı bir ana bilgisayar adında başka herhangi bir porttaki
`ssh://` uzak deposu tahmin edilmek yerine tanınmadan kalır — pull request yok ve
onun için token önerilmez — ve Pull request’ler bölümü boş bir liste göstermek
yerine bunu söyler. Bu kurulumda https uzak deposunu kullanın.

Sınır: 22 numaralı porttaki bir uzak depo, git’in kendisinin onunla ne yapacağına
göre okunur. `~/.ssh/config` dosyanız o ana bilgisayar adını 7999 numaralı porta
yönlendiriyorsa uygulama o dosyayı okumaz ve uzak depoyu diğer sağlayıcınınki
sayar. Uzak depoyu `ssh://git@host:7999/…` olarak yazın ya da https kullanın.

**Tek adreste iki sağlayıcı.** Ayarlardaki iki sağlayıcı tamamen aynı sunucu
adresini gösteriyorsa — örneğin aynı GitLab bir kez de Forgejo olarak
eklendiyse —, oradaki bir https uzak deposu da ayırt edilemez ve token almaz.
Pull request’ler bölümü sunucunun iki sağlayıcı altında ayarlandığını söyler;
yanlış olanı kaldırın.

**İki anlama gelebilecek yollar.** Yolunda kodlanmış bir eğik çizgi, ters eğik
çizgi ya da nokta (`%2F`, `%5C`, `%2E`), kodlanmış başka bir düz harf ya da
rakam, gerçek bir ters eğik çizgi ya da bir `.` veya `..` parçası bulunan uzak
depo hiçbir sunucuyla eşleşmez ve onun için token önerilmez. Sunucunun önündeki
bir ters vekil sunucu (reverse proxy) böyle bir yolu çözüp göründüğünden başka
bir yere yönlendirebilir — `https://git.acme.corp/bitbucket%2F..%2Fteam/app.git`
Data Center gibi okunur ama kökteki GitLab’a düşebilir. `%20` gibi sıradan kaçış
dizileri sorun değildir.

**Token.** Bitbucket’ta bir HTTP erişim token’ı oluşturun (avatarınız → *Manage
account* → *HTTP access tokens*; **… üzerinde token oluştur** o sayfayı açar).
Ona **Project read** ve **Repository write** verin: bu, pull request’leri
listelemeyi, incelemeyi ve birleştirmeyi ve push etmeyi kapsar. **Repository
read** pull request’leri görmek ve pull etmek için yeter, ama onaylamak,
birleştirmek ya da push etmek için yetmez. Aynı izinlerle bir proje ya da depo
token’ı da çalışır.

**Token türü ve kullanıcı adı.** Git token’la birlikte bir kullanıcı adı
gönderir; hangisi olduğu, token’ın kime ait olduğuna bağlıdır — kuralı
Atlassian’ın [HTTP access tokens](https://confluence.atlassian.com/bitbucketserver/http-access-tokens-939515499.html)
sayfası koyar. Uygulama türü asla tahmin etmez: seçtiğiniz neyse odur ve siz
değiştirene kadar kalır.

| Token türü | Git’in gönderdiği kullanıcı adı |
|------------|---------------------|
| **Ayarlanmadı** (varsayılan) | **Kullanıcı adı** alanı; boşsa uzak depo URL’sindeki ad (Bitbucket’ın kendi klon URL’leri `https://<siz>@<host>/scm/…` biçimindedir); ikisi de yoksa `x-token-auth` |
| **Kişisel token** | **Kullanıcı adı** alanı, yoksa uzak depo URL’sindeki ad — asla `x-token-auth` değil. İkisi de yoksa hiçbir kimlik bilgisi gönderilmez: git başarısız oturum açmayı bildirir ve uzak deponun oturum kontrolü token’ın bir kullanıcı adına ihtiyacı olduğunu söyler |
| **Proje veya depo token’ı** | Her zaman `x-token-auth` — Bitbucket bu token’lar için bunu şart koşar —, uzak depo URL’si onu kopyalayan kişiyi adlandırsa bile. **Kullanıcı adı** alanı devre dışıdır |

*Ayarlanmadı*, uzak depo URL’si proje token’ı için düz bir URL olduğu ya da
kişisel token için sizi adlandırdığı sürece her iki türü de kapsar. Öyle değilse
bir tür seçin: bir kişiyi adlandıran URL’den klonlanmış bir proje token’ı
**Proje veya depo token’ı** ister. Kişisel bir token için satır *… olarak bağlı*
dediği anda bir **… kullan** düğmesi sunucunun bildirdiği adı doldurur (proje
token’ı için önerilmez; onun hesabı sunucunun bot kullanıcısıdır). Onaylama ve
değişiklik isteme, hesabınızın sunucudaki *slug*’ını bulur (e-posta biçimli
`jdoe@corp.com` adının slug’ı `jdoe_corp.com`’dur), bu yüzden böyle adlarla da
çalışırlar. Sunucu token’ın kullanıcı aramasına izin vermediğinde düz bir ad slug
olarak denenir ve yalnızca sunucu onun için yanıt verirse tutulur — Atlassian bir
slug’ın addan nasıl türetildiğini belgelemez, bu yüzden varsayılmaz. Hiç slug
bulunamazsa **Onayla** buna ihtiyaç duymayan eski onay kaynağı üzerinden yine
çalışır; **Değişiklik iste** ise kullanıcınızın bulunamadığını söyler ve sunucuda
yapılması gerekir.

**Birleştirme.** PR sayfası **Birleştir**’i etkinleştirmeden önce sunucuya pull
request’in birleştirilip birleştirilemeyeceğini sorar. Reddeden bir merge check
(örneğin *Requires 2 approvals*) sunucunun kendi sözleriyle gösterilir; sunucunun
neden belirtmediği bir ret olduğu gibi gösterilir ve **Birleştir** her iki
durumda da devre dışı kalır.

![Merge check’i bir onay daha isteyen, Birleştir devre dışı bir Data Center pull request’i](../../screenshots/bitbucket-merge-blocked.webp)

Sunucunun *cancelled* ya da *unknown* olarak bildirdiği derlemeler pull request
listesinde atlanmış olarak değil, bu adlarla sayılır.

Sınırlar:

- **Yalnızca https ve yalnızca adres.** Bir `http://` adresi reddedilir, çünkü
  token ağdan açık metin olarak geçerdi; adresteki kullanıcı adı ve parola ya da
  sunucunun kendisine ait olmayan bir yol (yapıştırılmış bir proje, depo ya da
  REST adresi) da öyle. Dahili ve özel adresler sorun değildir.
- **Canlı bir sunucuya karşı değil, belgelere göre yazıldı.** Çağrılar
  Atlassian’ın Bitbucket Data Center REST başvurusunu (10.x belgeleri ve `latest`
  API’si) izler. Eski Bitbucket Server sürümleri ve bu kaynakları değiştiren
  eklentili sunucular farklı davranabilir. Sunucunun sunmadığı şey sayfayı
  başarısız kılmak yerine sessizce dışarıda bırakılır — derleme durumu yok, merge
  check yok.
- **Başka bir ana bilgisayar adında ssh.** Uygulama bir ssh uzak deposunu
  sunucunun kendi ana bilgisayar adından tanır. ssh’yi farklı bir adla sunan bir
  şirket (örneğin `bitbucket.acme.corp`’un yanında `git.acme.corp`) push ve fetch
  alır, ama o uzak depolar için pull request almaz; ikisine birden sahip olmak
  için https ile klonlayın ya da uzak depoyu https URL’sine çevirin.
- **Şirket CA’sından bir sertifika** (ya da kendinden imzalı bir sertifika)
  bilinen bir eksikliktir. Git onu kendi ayarlarıyla (`http.sslCAInfo`) denetler,
  bu yüzden git ona güvendiğinde push ve fetch çalışır; uygulamanın kendi API
  çağrıları yalnızca onunla gelen sertifikalara güvenir, bu yüzden böyle bir
  sunucuda pull request’ler ve derleme durumu yüklenmeyebilir. Uygulama
  denetimi atlamayı asla önermez.
- **Kapsanmayanlar:** burada bir pull request oluşturulurken varsayılan
  inceleyenler eklenmez (onları sunucuda ekleyin ya da pull request’i tarayıcıda
  açın); uygulamadan bir onayı geri çekemezsiniz; klon tarayıcısı ve *depo
  oluştur* bitbucket.org’a ait kalır; Jira bağlantıları, görevler ve yorum
  dizilerinin “çözüldü” durumu gösterilmez; commit menüsündeki *GitHub’da gör*
  öğeleri yalnızca GitHub içindir.
- **Bitbucket Cloud değişmez.** bitbucket.org kendi token’ını listenin üstünde
  tutar ve eskisi gibi çalışır.

## Forgejo

Token’ı girmeden önce örneğin adresini ayarlayın. Adresi değiştirmek önceki oturumu siler.
Token alanı, üstündeki adres geçerli bir https adresi olana kadar kapalı kalır ve bunu alanın
altında söyler; adreste neyin yanlış olduğu adresin kendisinin altında kırmızıyla gösterilir.

![https olmayan bir Forgejo adresi ve altında neden kapalı olduğunu söyleyen token alanı](../../screenshots/forgejo-address-needed.webp)

![Forgejo entegrasyon ayarları](../../screenshots/forgejo-integration.webp)

Forgejo — ve aynı API’yi paylaşan Gitea — her zaman sahibinin seçtiği bir adreste
çalışır: kendi sunucunuz ya da codeberg.org gibi herkese açık bir sunucu. Bu
adresi bir profile **Ayarlar → Bağlı hesaplar → Forgejo** altında, bir erişim
token’ıyla birlikte verin. Token’a *repository*, *issue* ve *notification* üzerinde okuma ve yazma,
*user* ve *organization* üzerinde okuma izni verin. Bir token’ın izinleri sonradan
değişmez: *issue* ya da *notification* olmadan oluşturulan token issue veya
bildirim listelemez; çözüm yeni bir token oluşturmaktır.

Bundan sonra o sunucudaki uzak depolar Forgejo’dur:

| Çalışır | Nasıl |
|---------|-------|
| Push ve fetch | Profilin token’ıyla oturum açılarak |
| Açık pull request’ler | Kenar çubuğunda listelenir ve [pull request sayfasında](#i̇nceleme--github-ve-gitlab) açılır: konuşma, her dosyanın diff’i, kontroller (Forgejo Actions dahil commit durumları), yorum, onay, değişiklik isteme ve merge / squash / rebase |
| Pull request oluşturma | Uygulamadan; taslak, Forgejo’nun kullandığı `WIP:` önekini alır |
| Klon tarayıcısı, depo oluşturma | O sunucuda, hesabınız ya da bir organizasyon altında |

**Forgejo Actions** işi olan bir kontrol, günlüğünü satırın altında renkleriyle,
hatanın bulunduğu sondan başlayarak gösterir. Forgejo’nun iş günlükleri için API’si
yoktur; bu yüzden uygulama web günlük görüntüleyicisinin indirdiği aynı sayfayı
ister ve token’ı yalnızca bağlantı bu sunucudaki bir iş olduğunda gönderir; harici
bir CI’dan gelen durum onu asla almaz. Günlükleri yalnızca oturum açmış bir
tarayıcıya veren sunucu giriş sayfasıyla yanıt verir — satır bunu söyler ve
tarayıcıyı önerir. Çok uzun günlükler son birkaç bin satırını gösterir;
[Kontroller sekmesi](#kontroller-sekmesi) onlarla ne yaptığını gösterir.

GitLab’da olduğu gibi, **bir Forgejo token’ı yalnızca onu veren sunucuya gider**.
Forgejo adresi olmayan bir profilin hiçbir Forgejo kimlik bilgisi yoktur. Geri
düşülecek varsayılan bir sunucu yoktur.

Sınırlar:

- Satır yorumu dizileri gösterilir ama uygulamadan yanıtlanamaz: Forgejo’nun var
  olan bir dizinin içine yanıt için API’si yoktur. Sunucuda yanıtlayın.
- Yalnızca https, profil başına bir Forgejo sunucusu.
- Listeler yirmi istekten sonra durur: sunucunun varsayılan sayfa boyutunda 1.000 pull request veya depo.

## Issue’lar, kilometre taşları, sürümler — GitHub ve Forgejo

Issue'lara göz atın ve tam bir issue sekmesi açın: gövde, yorumlar, etiketler,
atananlar, kilometre taşı, Projects v2 alanları, kapatma/yeniden açma ve **bu
issue için bir dal oluşturma** (yapay zekâ adlandırmasıyla). Kilometre taşları
ilerlemelerini ve issue'larını gösterir. Sürümlere bir changelog sayfasıyla
göz atılabilir.

**Bağlı pull request’ler** “biri bunu zaten düzeltiyor mu?” sorusunu yanıtlar:
issue’yu kapatacak ya da kapatmış PR’lar — `Closes #N` tarzı bir anahtar sözcük
veya GitHub’ın *Development* kutusundaki elle eklenmiş bir bağlantı — önce
açıklar, sonra birleştirilenler, sonra kapatılanlar. Issue’dan yalnızca
*bahseden* bir PR bilerek dışarıda bırakılır, ilk 50’nin ötesindeki her şey de.
Bu depodaki bir PR bir PR sekmesinde, başka bir depodaki tarayıcıda açılır.
Deponun pull request’lerini okuyamayan bir token (*Pull requests: read* izni
olmayan ince ayarlı bir token) yanlış bir “yok” yerine sessiz bir “yüklenemedi”
alır.

Bir [Forgejo](#forgejo) sunucusunda aynı listeler ve sayfalar, profilin Forgejo
token’ıyla çalışır. İki şey yalnızca GitHub’dadır: Projects v2 alanları boş kalır
ve bağlı pull request’ler bölümü gösterilmez. Sürümler, tüm geçmişi değil en
yenilerini listeler.

## İncelemenizi bekleyenler

Kenar çubuğundaki pull request listesinde 👁, **sizin** inceleyici olduğunuz ve
henüz yanıt vermediğiniz PR’ları işaretler — GitHub, GitLab ve Forgejo’da aynı
şekilde. “Siz”in kim olduğu, profilin kimlik bilgisiyle sunucuya sorulur ve on
dakika hatırlanır. Kendi kullanıcısını okuyamayan bir token (örneğin Forgejo’da
`read:user` olmadan) hiçbir şeyi işaretlemez.

![İncelemenizi bekleyen, bir gözle işaretlenmiş pull request’ler](../../screenshots/pr-awaiting-review.webp)

**Ayarlar → Genel → Masaüstü bildirimleri** açıkken, sizi *beklemeye başlayan* bir GitLab
veya Forgejo pull request’i bir bildirim çıkarır; tıklamak PR sayfasını açar. Bir
depoya ilk bakış yalnızca zaten bekleyenleri not eder, bu yüzden uygulamayı açmak
birikmiş olanları yeniden oynatmaz. GitHub’ın inceleme istekleri, onları zaten
duyuran bildirim kutusuna, aşağıda, bırakılır.

## Bildirimler — GitHub ve Forgejo

Bütün gelen kutunuz — inceleme istekleri, bahsedilmeler, CI etkinliği — her
depoyu kapsayacak şekilde, okunmamış/tümü filtreleri ve okundu olarak işaretleme
ile birlikte. Araç çubuğundaki zil okunmamış rozetini taşır ve bir inceleme
istendiğinde ya da CI bittiğinde isteğe bağlı masaüstü bildirimleri düşer.

Etkin profilin bir Forgejo sunucusu varsa, onun bildirimleri aynı listeye en
yeniden başlayarak girer ve o sunucuda okundu olarak işaretlenir. Forgejo size
*neden* bildirim gittiğini söylemez; bu yüzden bu satırların nedeni yoktur ve asla
masaüstü bildirimi çıkarmaz — buna neden karar verir.

## Token'lar

Birden çok hesap veya kuruluş için profil başına token'lar, işletim sisteminizin
anahtar zincirinde saklanır. GitHuttBr ayrıca **git credential helper**'ınızın
zaten tuttuğu bilgileri ödünç alabilir; böylece hâlihazırda kimlik
doğruladığınız bir kuruluş çoğu zaman hiçbir kuruluma ihtiyaç duymaz.
[Güvenlik ve sırlar](security.md) sayfasına bakın.

Her profil **kendi hesabını bağlar**. Ayarlar → Bağlı hesaplar'da **Profile
bağla**, makinede zaten bulunan bir oturumu arar — git'in credential
helper'ı, ardından **GitHub CLI**'ın etkin hesabı, ardından helper'ın kendi
oturum açma penceresi — ve o hesabı profile bağlar. Hiçbir şey örtük olarak
paylaşılmaz: yeni bir profil bağlantısız başlar ve başka bir profilin zaten
bağladığı hesap reddedilir. İkinci bir GitHub hesabı bağlamak için onu gh'ye
ekleyin (`gh auth login`), etkin yapın (`gh auth switch`) ve diğer profilden
oturum açın — ya da o hesabın belirtecini yapıştırın. git hiçbir zaman bir
terminalde kullanıcı adı ve parola sormaz.

Sayfa, bağlantının profilin belirteci mi, git helper'ına mı yoksa GitHub CLI'a mı
bağlı olduğunu gösterir; **Bağlantıyı kes** bunu yalnızca bu profil için geri
alır: belirteç silinir (siz orada iptal edene kadar sağlayıcıda geçerli kalır),
bağlantı kaldırılır (oturum gh'de ya da helper'da kalır).

### Bir token’ı kontrol etme

Yazdığınız her token — bir sağlayıcının sekmesinde ya da bir sunucu satırında
(GitHub Enterprise Server, kendi barındırdığınız GitLab, Bitbucket Data Center) —
sunucuya kime ait olduğu sorularak kontrol edilir. Yanıt üç olasılıktan biridir
ve her biri farklı bir şey anlatır:

| Gördüğünüz | Ne oldu | Ne yapmalı |
|--------------|---------------|------------|
| Fotoğrafıyla birlikte hesap | Sunucu token’ı kabul etti | Hiçbir şey |
| **Kırmızı** — *… bu token'ı reddetti* | Sunucu yanıt verdi ve reddetti (401 ya da 403): token yanlış, süresi dolmuş ya da ihtiyaç duyduğu bir kapsam eksik | Yeni bir token oluşturun ve eskisinin üzerine yapıştırın |
| **Kehribar** — *Bu token'ı kontrol etmek için şu anda … sunucusuna ulaşılamadı* | Karar yok: çevrimdışı, DNS, TLS ya da bir vekil sunucu başarısız oldu, istek zaman aşımına uğradı, sunucu 5xx yanıtı verdi ya da sunucu kontrolü hız sınırına takıldı | Ağ ya da sunucu geri geldiğinde **Yeniden dene** |

![Bir token’ı kontrol etmek için sunucuya ulaşılamadığında çıkan kehribar not](../../screenshots/token-check-unreachable.webp)

**Reddedilen bir token kayıtlı kalır.** Kontrol, yazdığınızı asla silmez: bir
token geçici bir nedenle reddedilebilir (yeniden yetkilendirilmesi gereken bir
SSO oturumu, bir dakika sonra sunucuda eklenen bir kapsam) ve silmek token’ı
temelli kaybettirirdi. Siz değiştirene kadar onu kullanan her şey — fetch, push,
pull request listesi — aynı şekilde başarısız olur. Kehribar bir not token
hakkında hiçbir şey söylemez; token pekâlâ sorunsuz olabilir.

Sınırlar: kontrol yalnızca hesabı (ve sunucu sunuyorsa organizasyonlarını) okur.
Oturum açan ama sonraki bir eylemin — pull request oluşturmak, CI okumak —
ihtiyaç duyduğu bir kapsamdan yoksun olan bir token ancak o eylemde ortaya çıkar.
GitHub bir hız sınırına da 403 ile yanıt verir; uygulama bunu reddetmeden
GitHub’ın hız sınırı başlıklarıyla ayırır, bu yüzden bu başlıklar olmadan gelen
bir sınır ret olarak okunurdu.

Sağlayıcının API'si — pull request'ler, issue'lar, CI — ve git'in https üzerinden
kendi fetch, pull ve push işlemleri, profilin belirtecini ya da bağlı hesabını
kullanır: deponun [bağlı olduğu](profiles.md#per-repository-binding) profilin,
yoksa etkin profilin. Bir deponun barındırma işlemleri, hangi profil etkin olursa
olsun her zaman bağlı olduğu profille çalışır. Kimlik bilgisi git'e yalnızca o komut için, uzak deponun ana
makinesiyle sınırlı olarak ulaşır ve asla `.git/config` dosyasına yazılmaz. İkisi
de olmayan bir profil, git'i kendi credential helper'ına bırakır. Azure DevOps,
GitLab ve Bitbucket git'in credential helper'ı üzerinden bağlanır — Git
Credential Manager sağlayıcı başına birden fazla hesap tutar — ya da profil
başına bir belirteç kullanır. Bir bağlantı sağlayıcı başına tek bir hesabı
adlandırır; farklı hesaplar gerektiren kuruluşlar her biri için ayrı bir profil
ister.

**Ayrıca bakınız:** [Yığılmış dallar](stacks.md) · [Yapay zekâ özellikleri](ai.md)
