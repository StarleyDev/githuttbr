---
title: Yazar avatarları
category: Kendinize göre uyarlayın
order: 103
summary: Önce Gravatar fotoğrafları, sonra GitHub profil fotoğrafları, sonra üretilmiş bir blob avatar — ve depoya tepki veren bir başlık çubuğu yüzü.
keywords: avatar avatarlar gravatar github noreply profil fotoğrafı enterprise ghes blobatar yazar fotoğraf resim identicon yüz çevrimdışı offline gizlilik e-posta hash ruh hali ifade animasyon hareket üzgün kızgın mutlu düşünceli korkmuş kararsız hasta uykulu detached stash uykuda
source: ec587929d824af09cf5aab163bcec541e1fb94d8
---

# Yazar avatarları

Commit listesi bir isim duvarıdır ve isimler yavaş okunur. Her birinin yanındaki resim,
"bunu kim yazdı" sorusunu bir bakışta cevaplanan bir şeye dönüştürür. GitHuttBr
gösterdiği her yazara bir tane koyar: graftaki yazar sütununda, commit ayrıntılarında
yazarın ve her ortak yazarın yanında, yazarken açılan ortak yazar seçicisinde, profil
değiştiricide ve Ayarlar'daki her profilin yanında.

## Resim nereden gelir

Bu sırayla denenen üç kaynak. Resmi olan ilk kaynak kazanır:

| Kaynak | Ne zaman kullanılır |
|---|---|
| **Gravatar** | Commit e-postasının bir Gravatar hesabı var. HTTPS üzerinden, küçük harfe çevrilmiş e-postanın SHA-256 hash'ine göre alınır. Kimsenin oraya kaydetmediği GitHub noreply adresleri için atlanır. |
| **GitHub** | E-posta bir GitHub noreply adresidir ya da depo GitHub'da veya profilinizin token'ı olduğu bir GitHub Enterprise Server'dadır ve e-posta oradaki bir hesaba aittir. |
| **Üretilmiş avatar** | Geri kalan her şey — hiçbir yerde fotoğraf yok, ağ yok ya da sorgular kapalı. E-postadan yerel olarak çizilir, asla indirilmez. |

Gravatar ilk sıradadır, çünkü tek bir resim isteğinden başka bir maliyeti yoktur ve
birinin oraya kaydettiği adres tam da bunun için seçilmiş bir resim taşır. GitHub
ikinci sıradadır, çünkü çoğu adres için bir API çağrısı gerekir.

### GitHub resmi nasıl bulur

Bir commit bir ad ve bir e-posta tutar, asla bir hesap tutmaz; bu yüzden resim
e-postadan bulunmalıdır. Adrese göre iki yol vardır:

- **Bir noreply adresi** — `12345+login@users.noreply.github.com` ya da daha eski
  `login@users.noreply.github.com` — hesabını doğrudan söyler. GitHuttBr onu hemen
  resmin adresine çevirir (`avatars.githubusercontent.com/u/12345`, eski biçim için
  `github.com/login.png`) ve yalnızca resmi yükler. Token yok, API çağrısı yok ve
  nerede barındırılırsa barındırılsın her depoda çalışır.
- **Diğer her adres**, profilinizin o sunucu için token'ıyla deponun kendi
  sunucusunda aranır: GitHuttBr o yazarın bir commit'ini ister
  (`GET /repos/{owner}/{repo}/commits/{sha}` ya da o commit push edilmemişse o
  e-postayla yapılmış en yeni commit) ve sunucu commit'in ait olduğu hesapla yanıt
  verir — commit'i kendi web sitesinde gösterirken yaptığının aynısı. Bu, yalnızca
  e-posta **o hesaba eklenmiş ve orada doğrulanmışsa** bir hesap bulur. Commit
  attığınız ama GitHub'a hiç eklemediğiniz kişisel bir adres orada size bağlı
  değildir ve hiçbir istemci onu bulamaz.

Graf toplu sorar — ekrandaki tüm yazarlar için depo başına bir istek, her yazar bir
kez — ve aynı anda en fazla dört istek. Sunucu istek sınırının dolduğunu söylerse
GitHuttBr verdiği saate kadar o sunucuya sormayı bırakır ve sonra yeniden dener.

**GitHub resimleri token'larınızın kilidi açıldığında görünür.** Anahtar zincirine
kaydedilen token'lar, birine ihtiyaç duyan bir şey yapana kadar — Ayarları açmak,
push etmek, pull request'leri listelemek — şifreli kalır. Resim çizmek bunlardan
biri değildir: anahtar zinciri istemini asla kendiliğinden açmaz; bu yüzden
başlatmanın hemen ardından yazarlar Gravatar'larını ya da üretilmiş yüzü, başlık
çubuğundaki avatarınız da kendi üretilmiş yüzünü alır. Token'ların kilidi açıldığı
anda onları bekleyen resimler yeniden sorar — grafta da başlık çubuğunda da.

O zamana kadar GitHuttBr, depolamanın şifresini çözmeden hangi sunucuların kayıtlı
bir token'ı olduğunu bilemez ve kayıtlı bir token, makinedeki bir oturumdan (git'in
credential helper'ı ya da GitHub CLI) önce gelir — bu yüzden token tutabilecek
şifreli bir depolama var oldukça, başka bir hesap olabilecek bir kimlikle GitHub'a
sormak yerine kilidin açılmasını bekler. **Buna yalnızca makinedeki bir oturumla
bağlanmış bir profil de dahildir**; aynı bilgisayar anahtar zincirine başka sırlar
kaydetmişse (bir yapay zekâ anahtarı, başka bir profilin token'ı): o profilin
GitHub resimleri başlatmada değil, ilk kilit açmadan sonra gelir. Noreply
adreslerinin token'a ihtiyacı yoktur ve hemen görünür.

Beklenecek şifreli bir depolama yoksa — anahtar zincirinde hiçbir şey kayıtlı
değilse ya da anahtar zinciri reddedilmişse (açıklamada ya da **Ayarlar → Güvenlik
ve onaylar**'da) — makinedeki oturum ve bu oturumda yazdığınız her token var olan
her şeydir ve baştan itibaren kullanılır. Açık ama bu sistemde kullanılamayan bir
anahtar zinciri (Secret Service olmayan bir Linux masaüstü) ancak ilk gerçek kilit
açma denemesinde fark edilir — resim çizmek keyring'e asla bir şey sormaz, çünkü
macOS'ta bu sorunun kendisi istemdir — bu yüzden orada resimler ilk push'u, ilk
pull request listesini ya da Ayarlara ilk ziyareti bekler, sonra makinedeki oturumu
kullanır. Anahtar zinciri kullanılamazken yazdığınız bir token oturum boyunca
yalnızca bellekte yaşar ve hemen kullanılır.

Dönen sonuç hatırlanır: oturum boyunca bellekte, diskte ise GitHuttBr'ın veri
klasöründeki `github-avatars.json` içinde — bulunan bir resim 7 gün, "hesap yok"
bir gün. "Hesap yok" yalnızca sunucu, yazarı hiçbir hesap olmayan o e-postalı bir
commit gösterdiğinde kaydedilir. **Bu depoda o e-postayla hiç commit olmaması** —
yalnızca başka yerlere push etmiş bir yazar — hesap hakkında hiçbir şey kanıtlamaz
— ve yazarın bir sonraki push'uyla değişir — bu yüzden bu depodaki sorguyu yalnızca
on dakika bekletir ve asla "hesap yok" olarak kaydedilmez; aynı yazar bir sonraki
depoda yine resmini alır. Bir **404** de yazar hakkında hiçbir şey söylemez —
GitHub, token'ınızın göremediği özel bir depo ya da SSO'su için yetkilendirilmediği
bir depo için de aynı yanıtı verir — bu yüzden GitHuttBr hiçbir şey kaydetmez ve o
depoyu on dakika rahat bırakır; görebildiğiniz depolardaki aynı yazarlar ise
resimlerini almaya devam eder. **Boş bir depo** (409) da aynı şekilde on dakika
rahat bırakılır. Dosya, sunucunun ve e-postanın, kurulum başına tuzlanmış SHA-256
hash'iyle anahtarlanır; bu yüzden hiçbir adresi okunabilir biçimde tutmaz. **Yine
de hesapları adlandırır**: bulunan bir resim adresi olarak saklanır ve bir GitHub
resminin adresi hesabın sayısal kimliğini taşır
(`avatars.githubusercontent.com/u/12345`); bunu herkes yeniden bir kullanıcı adına
çevirebilir. Yani dosya bu bilgisayarın hangi GitHub hesaplarını çizdiğini söyler —
hangi e-postayla olduğunu değil. Yalnızca sizin kullanıcı hesabınız okuyabilir ve
silmek her zaman güvenlidir: resimler yeniden istenir.

Üretilmiş avatar renkli bir kare değil, küçük bir yaratıktır: aynı e-posta her zaman
aynı biçimi ve aynı renkleri üretir, böylece bir yazar depolar ve yeniden başlatmalar
arasında tanınabilir kalır. İki farklı e-posta pratikte hiç çakışmaz. Onu
[blobatar](https://github.com/Alain00/blobatar) (MIT) çizer ve hiç ağ gerektirmez —
Gravatar'ı olmayan yazarlarla dolu bir depo bile ilk çizimde, çevrimdışı olarak, tam bir
ayırt edilebilir yüz takımı alır.

Tohum **commit e-postası** olduğu için, iki adresle commit'leyen bir yazar iki avatar
alır. Bu bilinçli — graftaki yazar sütununun verdiği sinyalin aynısıdır ve genellikle bir
makine hesabını ya da yanlış ayarlanmış bir `user.email`'i böyle fark edersiniz. İki
adres gerçekten aynı kişiyse [yazar öznitelikleri](attributes.md) ile düzeltin.

## Başlık çubuğundaki yüz

Profil adınızın yanındaki avatar, GitHuttBr'da **sizi, bu depoda, şu anda** temsil eden tek
avatardır — dolayısıyla deponun durumuna tepki veren tek avatar. Bir şey olduğunda yüzünü
değiştirir, geri kalan zamanda nötr kalır.

![Başlık çubuğundaki avatar, kızgın yüzüyle](../../screenshots/avatar-mood.webp)

Neye tepki verir, en kötüden başlayarak: çakışmalı bırakılmış dosyalar; git'e nasıl
biteceği hiç söylenmemiş bir birleştirme, yeniden temellendirme, cherry-pick ya da
geri alma; ayrık bir HEAD — altında işlenmemiş çalışma varsa telaşlı, yoksa yalnızca
kararsız; gönderilmeden ya da uzaktan alınmadan biriken commit'ler; işlenmeden
biriken değişiklikler; kimsenin açmadığı bir stash çekmecesi; ve bir aydır hiçbir
şeyin inmediği bir depo.

En kötüsü kazanır: çakışmaları *ve* kırk gönderilmemiş commit'i olan bir depo
çakışmaları takar. Avatarın üzerine gelin; ipucu yüze tam olarak neyin yol açtığını
söyler — belirtilmemiş bir nedenle değişen bir resim bilmecedir, sinyal değil.
Okunacak olan ipucudur; yüz yalnızca bakmanızı sağlar.

Eşikler bilinçli olarak yüksek. Tek bir gönderilmemiş commit'te endişelenen bir yüz
kalıcı olarak endişelidir ve kalıcı bir sinyal, okumamayı öğrendiğiniz bir
sinyaldir. Upstream'i olmayan bir dal hoşnut değil nötr kalır: "senkron", kimsenin
göndermediği bir dal hakkında yapılabilecek bir iddia değildir.

**Bu süslemedir, ölçüm değil.** Gerçek sayıları durum çubuğu taşır ve güvenilecek olan
odur. Yüz yalnızca *bir şey var* der, bir bakışta.

### Hareket

Başlık çubuğundaki avatar kendiliğinden nefes alır ve göz kırpar. Şuradan kapatın:
**Ayarlar → Yerleşim ve terminal → Profil ve kimlik avatarını canlandır** — ifade yine depoyu izler,
yalnızca hareket etmeyi bırakır. Sisteminiz azaltılmış hareket istediğinde hareket
otomatik olarak da atlanır.

Yalnızca bu avatar canlanır. Canlandırılmış bir avatarın önbelleğe alınmış görüntü yerine
canlı SVG olarak çizilmesi gerekir; bu bir tane için uygun, kaydırılan bir grafın çizdiği
birkaç yüz tane için ise savurganlıktır.

## Profilinizin resmi

Başlık çubuğundaki ve profil listesindeki avatar sizindir, bu yüzden onu
seçebilirsiniz. **Ayarlar → Profil ve kimlik** içindeki profil kartında resme
tıklayın — kalem rozeti onu işaret eder — ve altta avatar düzenleyici beş kaynakla
açılır:

| Kaynak | Ne gösterir |
|---|---|
| **Otomatik** | Varsayılan: profilin git e-postası için Gravatar'ınız; yoksa profilin bağlı olduğu GitHub hesabının resmi (önce github.com, sonra token'ı olan herhangi bir Enterprise Server); o da yoksa üretilmiş yüz — depoya tepki veren. |
| **Entegrasyondan** | Bu profilin Bağlı hesaplar'da bağlı olduğu GitHub veya GitLab hesabının resmi. Bir hesap bağlanana kadar devre dışıdır. |
| **Simge** | Seçtiğiniz bir renk üzerinde 24 sembolden biri. |
| **Görsel** | Seçtiğiniz bir dosya — PNG veya JPEG. Ortalanmış karesine kırpılır, 256 px'e ölçeklenir ve bu bilgisayarda, ayarlar dosyasında değil GitHuttBr'ın veri klasöründe tutulur. Kenar başına en fazla 1 MB ve 4096 px: doğrudan telefon kamerasından gelen bir fotoğraf genellikle daha büyüktür, önce küçültün. |
| **Bir depodan** | Profilin depolarından birinde bulunan bir simge ya da logo — uygulamanınki ya da şirketinki — bir görsel gibi profile kopyalanır. |

Bir görsel **Ayarlar → Veri ve yedek → Ayarları dışa aktar** ile birlikte gider ve
içe aktarmada geri gelir; profili silmek onu da siler.

![Ayarlar → Profil ve kimlik → Avatar, Simge seçiliyken: mavi zemin üzerinde bir roket, simge
ızgarası ve renklerle](../../screenshots/profile-avatar.webp)

### Bir depodan simge

Bir iş profilinin çoğu zaman hazır bir resmi vardır: deposunda duran uygulama ya
da şirket simgesi. **Bir depodan**, **profile bağlı** depolardan (hiçbiri bağlı
değilse şu an açık olandan) en olası olanları listeler:

- önce uygulama simgesinin kendisi (`icon.png`, `Resources/icon.png`);
- iOS `AppIcon.appiconset` **en büyük** boyutuyla, Android başlatıcı simgesi
  (`mipmap-*/ic_launcher.png`) **en yüksek** yoğunluğuyla;
- ardından logolar ve adında icon geçen diğer görseller.

Listenin altında dışarıda kalanlar sayılır ve açıklanır: bağımlılık ve derleme
klasörlerindeki görseller (`node_modules`, `Pods`, `build`…), zaten listelenmiş
simgelerin daha küçük boyutları ve vektör XML olan başlatıcı simgeleri. Birini
seçmek onu 256 px'e küçülterek profile kopyalar — depoyu taşımak, yeniden
adlandırmak ya da silmek avatara dokunmaz.

Bir profil **Otomatik** üzerindeyken ve avatar düzenleyici açıkken, en olası
simgeyi bir kez önerir: *my-app simgesi kullanılsın mı?* — **Kullan**, **Başkasını
seç** ya da o profil için sormayı bırakan **Şimdi değil**. Siz seçene kadar hiçbir
şey değişmez.

![Bir mobil deponun uygulama simgelerinden profil resmi seçmek](../../screenshots/profile-avatar-repo.webp)

Yapamadıkları: yalnızca deponun dosya olarak tuttuğu görselleri (PNG, JPEG, WebP,
SVG ve benzeri) önerir, derleme sırasında üretilen simgeleri değil; ve depoyu
takip etmez — oradaki yeni bir simge yeniden elle seçilir.

**Bir commit asla görsel taşımaz.** Yalnızca bir ad ve bir e-posta içerir. GitHub ve
GitLab, e-postası hesabınıza ait olan bir commit’te hesap resminizi gösterir. Gerçek
adresinizi yayımlamak istemiyorsanız, hesap bağlandıktan sonra profilin git kimliği
**GitHub noreply e-postamı kullan** seçeneğini sunar — hizmetin gizli tuttuğu ama
commit’lerinizi yine size bağlayan bir adres.

Bu yalnızca sizin profilleriniz için geçerlidir. Diğer tüm yazarlar, yukarıda
anlatıldığı gibi commit e-postalarının resmini almaya devam eder. Seçilen bir görsel,
Gravatar fotoğrafı gibi ifade taşımaz: depoya tepki veren yüz otomatik olandır.

## Sorguları kapatmak

İki anahtar, ikisi de **Ayarlar → Grafik → Satır içeriği** içinde:

- **Avatarları göster** ana anahtardır. Kapalı, resim için `gravatar.com`'a ya da
  GitHub'a hiçbir zaman istek yok demektir — ertelenmiş de, önbelleğe alınıp yeniden
  denenen de değil — ve avatarlar yine görünür, hepsi yerel olarak üretilmiş.
- **GitHub profil fotoğraflarını kullan** (varsayılan olarak açık) yalnızca GitHub
  kaynağını kapatır: noreply adresleri Gravatar'a geri döner ve API'ye yazarlar
  hakkında asla sorulmaz. Gravatar çalışmaya devam eder.

Yani bunlar "resimleri gizle" anahtarları değil, gizlilik anahtarlarıdır.
Avatarları tamamen kaldıran bir ayar yoktur.

### Ne nereye gönderilir

| Gönderilen | Nereye | Ne zaman |
|---|---|---|
| E-postanın SHA-256'sı | `gravatar.com` | E-postası olan her yazar; Avatarları göster kapalı değilse. |
| Noreply adresindeki hesap kimliği ya da kullanıcı adı | `avatars.githubusercontent.com` / `github.com` | Noreply adresli bir yazar; anahtarlardan biri kapalı değilse. Token yok. |
| Deponun sahibi/adı, bir commit sha'sı ve yazarın e-postası | Deponun kendi GitHub sunucusu — github.com deposu için `api.github.com`, orada barındırılan bir depo için Enterprise Server'ın kendisi | Profilinizin token'ı olduğu bir GitHub'daki depoda, Gravatar'ı olmayan bir yazar. O sunucunun token'ıyla, başkasıyla değil. |
| Profilinizin token'ı | Kendi sunucusu (`GET /user`) | Oturum ve hesap başına bir kez, başlık çubuğundaki kendi resminiz için — farklı bir hesap bağladıktan sonra yeniden. |

Bir token yalnızca kaydedildiği sunucuya gönderilir: bir github.com token'ı asla
bir Enterprise Server'a gitmez, bir Enterprise Server'ın token'ı asla github.com'a
gitmez ve başka bir sunucudaki depo hiçbir şey göndermez. Token yoksa hiç API
çağrısı yoktur — anonim istemciler saatte 60 istek alır; tek bir graf bunu bir
kaydırmada harcar. Başka hiçbir üçüncü tarafa hiçbir şey gitmez.

## Sınırlar

- **Bir Gravatar sorgusu, gravatar.com'a bu e-postanın sorgulandığını söyler.**
  Hash bir sır değildir: aday bir e-postası olan herkes onu hash'leyip
  karşılaştırabilir. Bir deponun yazar listesini üçüncü bir tarafa vermek
  istemiyorsanız, depoyu açmadan önce sorguyu kapatın.
- **Sunucular arasında yalnızca GitHub.** GitLab, Bitbucket, Azure DevOps ya da
  Forgejo'ya yüklenen resimler commit yazarları için okunmaz.
- **GitHub, e-postanın hesapta olmasını ister.** API bir yazarı yalnızca GitHub
  hesabına eklenmiş ve doğrulanmış bir e-postayla bulur. Böyle olmayan bir adresle —
  bir iş adresi, bir yazım hatası, bir makinenin varsayılanı — yapılan commit
  Gravatar'ı ya da üretilmiş yüzü alır; GitHub uzak sunucusu olmayan bir depodaki
  her yazar da öyle, adresi noreply değilse.
- **Kilitli token'lar GitHub resimlerini bekletir.** Anahtar zinciri depolaması hâlâ
  şifreliyken noreply olmayan yazarlar ve başlık çubuğundaki resminiz ilk kilit
  açmayı bekler — anahtar zincirinde herhangi bir şey kayıtlıysa makinede bir oturum
  olsa bile. Nedeni yukarıda.
- **Bir GitHub resmi GitHub'ın varsayılanı olabilir.** Hiç fotoğraf yüklememiş bir
  hesabın GitHub tarafından üretilmiş deseni vardır ve gördüğünüz odur.
- **Enterprise Server noreply adresleri çözümlenmez.** GitHub bunlar için bir biçim
  belgelemez; bu yüzden diğer her adres gibi API'den geçerler.
- **API deponun `origin`'ini okur** (ya da ilk uzak sunucusunu). `origin`'i sizin
  kopyanız olan bir fork, kopyanızdaki yazarları bulur.
- **Geçersiz kılma yok.** Seçilmiş bir resmi bir yazara sabitleyemez, üretilmiş
  stili de değiştiremezsiniz. Avatar e-postanın bir fonksiyonudur, başka hiçbir şeyin
  değil.
- **Bir fotoğrafın ifadesi yoktur.** Profil e-postanızın bir Gravatar'ı varsa ya da
  profiliniz bir GitHub hesabına bağlıysa, başlık çubuğu fotoğrafı gösterir, yüzü
  değil — bir fotoğraf size surat yapamaz. İfadeli blobu tercih ediyorsanız sorguları
  kapatın.
- **Yüz yalnızca etkin depoyu izler.** Depo olmayan bir sekmede tepki verecek bir
  şey yoktur, bu yüzden nötr kalır.
- **Bir seferde tek okuma.** Yüz bulduğu en kötü tek şeyi gösterir; bu yüzden bir
  depo birkaç açıdan dağınık olup yine de tek bir ifade taşıyabilir. Bir durum
  listesi değildir — o, durum çubuğunun ve araç ipucunun işidir.
- **Küçük, küçüktür.** Grafın yazar sütununda avatar 16px'tir; renk ve silüet taşır
  ama ayrıntı taşımaz. Commit ayrıntıları yazarı 38px çizer ve yüzü gerçekten orada
  görürsünüz.

**Ayrıca bkz.:** [Temalar ve görünüm](themes.md) · [Commit grafı](graph.md) ·
[Yazar öznitelikleri](attributes.md) · [Profiller](profiles.md)
