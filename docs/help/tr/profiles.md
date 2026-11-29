---
title: Profiller
category: Kendinize göre uyarlayın
order: 101
summary: İş ve diğer her şey için ayrı kimlikler ve token'lar.
keywords: profil profiller kimlik git kullanıcı e-posta token hesap geçiş identity bağlı hesaplar entegrasyonlar durum süresi doldu yenile noreply
source: cdca42bbf11c8a5668b73249f3bd0bd71acd39b2
---

# Profiller

Bir profil, bir **Git kimliğini** (ad ve e-posta) kendi **entegrasyon
token'larıyla** bir araya getirir. Profil değiştirdiğinizde ikisi birlikte
değişir — commit'ler doğru kişiye atfedilir ve API çağrıları doğru hesabı
kullanır.

Aynı makinede hem iş hem kişisel depolarla çalışırken ya da iki GitHub hesabınız
olduğunda işe yarar.

![Ayarlar → Profil ve kimlik: profil kartı, uygulama ipucuyla git kimliği ve bağlı hesapların özeti](../../screenshots/settings-profiles.webp)

## Profili düzenlemek, profili kullanmak

Ayarların iki sayfası profille birlikte değişir — **Profil ve kimlik** ve **Bağlı
hesaplar**; bunlar, başlığı düzenlenen profilin adını taşıyan **Sen** grubunun en
üstündedir. Diğer tüm sayfalar her profilde geçerlidir ve bunu üstte söyler.

**Profil ve kimlik** profil kartıyla açılır. Kartın resmi
[avatar düzenleyiciyi](avatars.md#profilinizin-resmi) açar; adı seçicidir — başka
bir profil seçmek için tıklayın — ve yanındaki kalem yeniden adlandırır; ardından
**Yeni profil** gelir. **Bağlı hesaplar** aynı seçiciyle bir çubukta açılır:
*Düzenlenen profil*. Seçici hangi profili **düzenlediğinizi** belirler; uygulamanın
**kullandığını** değiştirmez. İkisi farklı olduğunda kehribar renkli bir şerit bunu
söyler — *Work profilini düzenliyorsunuz. Uygulama Personal profilini kullanıyor* —
ve geçmek için **Bu profili kullan** sunar. Bir hesabın yanlış profile bağlanması en
kolay bu anda olur; bu yüzden Bağlı hesaplar profili her kartta ve düğmenin
kendisinde de adlandırır — **Work profiline bağla** — ve onay da bunu tekrarlar.
Profil silmek de aynı yerdedir ve önce sorar.

Kartın altında git kimliği ve commit imzalama gelir. Açık bir depo başkası olarak
commit atıyorsa — git yapılandırması başka bir yazar gösteriyorsa — bir satır bunu
söyler, *my-repo, bu profille değil … olarak commit atıyor*, ve **Kimliği geçerli
depoya uygula** sunar; ikisi aynıysa uygulanacak bir şey yoktur ve satır görünmez.
**E-posta** alanının yanında **Noreply kullan**, her bağlı hesabın GitHub ya da
GitLab noreply adresini sunar; böylece commit'ler gerçek adresinizi yayımlamadan
hesap resminizi gösterir. Bunlardan birini kullanırken aynı menü önceki adresinizi
geri getirir. Ardından **bağlı hesaplarının** özeti — her sunucu için *Bağlı*,
*Token’ın süresi doldu veya hata*, *Ulaşılamadı* ya da *Bağlı değil* ve o sunucuda
Bağlı hesaplar sayfasını açan **Bağlan** ya da **Yenile** — ve profilin hangi yapay
zekâyı kullandığı gelir.

Özet sessizce, oturum açma penceresi olmadan, sayfa her açıldığında ya da bir token
değiştiğinde denetler; asla düzenli aralıklarla sormaz. Bulduğunu kenar menüsü de
kullanır: bir token reddedildiğinde ya da denetim başarısız olduğunda **Bağlı
hesaplar** küçük bir uyarı sayısı gösterir — yalnızca Ayarların zaten yaptığı
denetimler için. Ulaşılamayan bir sunucu sayılmaz; token sağlam olabilir.

![Uygulama başka bir profili kullanırken Work profilini düzenlemek: kehribar şerit ve Work adını taşıyan bağlama düğmesi](../../screenshots/settings-profile-band.webp)

## Yapay zekâ ortaktır

Bir profilin kendi yapay zekâsına ihtiyacı yoktur: tek bir [genel yapay
zekâ](ai.md#her-profil-için-tek-yapay-zekâ) her profile hizmet eder ve bir
profil yalnızca gerektiğinde kendi yapay zekâsına geçer. Bu seçim her şeyi
kapsar: genel yapay zekâdaki bir profil, genel yapay zekâ nasıl ayarlandıysa
öyle yazar — commit stili, commit’ler için ek kurallar, depo sohbeti. Başka bir stile
ihtiyaç duyan profil kendi yapay zekâsını alır: genel olanın, sonradan
değiştirebileceği bir kopyası. Hepsi **Yapay zekâ** sayfasında düzenlenir;
Profil sayfası yalnızca profilin hangi yapay zekâyı kullandığını söyler ve oraya
bağlantı verir.

## Her profilin kendi hesapları

Bir profil, token'ın yanı sıra makinede zaten bulunan bir oturumu — git'in
credential helper'ından ya da GitHub CLI'dan — Ayarlar → Bağlı hesaplar'da
**bağlayabilir**. Bir bağlantı tek bir profile aittir: yeni bir profil bağlantısız
başlar ve başka bir profilin zaten tuttuğu hesap reddedilir. Böylece iki profil iki
GitHub (ya da Azure DevOps) hesabını yan yana tutabilir. Bağlanmış bir sunucunun
token'a ihtiyacı yoktur, bu yüzden token alanı **Bunun yerine kişisel erişim
token’ı kullan** arkasında gizli kalır. Alanın etiketinin yanındaki **Belirteç
oluştur**, sunucunun token sayfasını açar. Bkz. [Barındırma](hosting.md#tokenlar).

## Depo bazında bağlama

Bir depo bir **profile bağlanabilir**; böylece o depodaki arka plan fetch'i her
zaman doğru hesapla kimlik doğrular — siz diğer hesaba ait bir depoya bakarken
bile.

Kural basittir: **bir deponun barındırma işlemleri her zaman bağlı olduğu profil
olarak çalışır.** Fetch, pull ve push; pull request listesi ve arkasındaki her
sayfa — ayrıntı, dosyalar, check'ler ve günlükleri, yorumlar ve yanıtlar, onaylama,
değişiklik isteme, birleştirme; pull request oluşturma ya da hedefini değiştirme ve
bir yığın gönderme; graftaki CI rozetleri; issue'lar, kilometre taşları ve sürümler;
Azure Boards iş öğeleri. Başlık çubuğunda hangi profilin etkin olduğu önemli
değildir, hangi sekmenin önde olduğu da. Bağlanmamış bir depo etkin profili
kullanır.

[Klonlama penceresi](cloning.md) yeni bir depoyu sizin için bağlar: sağlayıcı
sekmesi depoları listeler, klonlar ve ardından **pencerede seçilen profil** olarak
bağlar (siz değiştirmedikçe etkin olan). Seçiciyi değiştirin, liste o profil olarak
yeniden yüklenir.

**Uzak sunucu ekle**, zaten sahip olduğunuz bir depo için aynı şekilde çalışır.
Seçicisi deponun bağlı olduğu profilden başlar (yoksa etkin olandan). Başka birini
seçin; depoyu sunucuda oluşturma, ardından gelen push ve sonraki her barındırma
çağrısı yeni seçim olarak çalışır: uzak sunucu eklenir eklenmez depo ona bağlanır.
Bir URL yapıştırmak hiçbir bağlamayı değiştirmez.

Bağlı bir profilin bir sunucu için kimlik bilgisi yoksa hata bunu adıyla söyler —
*Bu deponun bağlı olduğu “Work” profiline bir GitHub hesabı bağlı değil* — o an
hangi profil etkinse onu göstermek yerine.

Bağlamanın yapamadıkları:
- *Sizin* kayıtlı kimlik bilgilerinizden hangisinin kullanılacağını seçer; yenisini
  oluşturmaz. O sunucu için token'ı ya da bağlantısı olmayan bağlı bir profil hiç
  kimlik bilgisi almaz — etkin profilinkini asla ödünç almaz ve git'in credential
  helper'ı da o uzak sunucu için kapatılır; böylece fetch, pull ve push, makinenin
  kimlik bilgisi yöneticisinin tuttuğu hesap olarak değil, kimse olarak çıkar. Özel
  bir depo o zaman, bağlı profil onun için bir kimlik bilgisine sahip olana kadar
  bağlı profili adlandıran bir hatayla başarısız olur. Bir token gibi, kimse olarak
  çıkmak da uzak sunucunun tamamını kapsar — diğer depolarını, bir yönlendirmeyi,
  Git LFS'i — ve aynı adresteki başka hiçbir sunucuyu kapsamaz. Hiçbir profilin
  hizmet veremeyeceği bir sunucudaki uzak sunucular ve bağlanmamış depolar eskisi
  gibi git'in helper'ına bırakılır.
- Bildirimler bir deponun değil, hesabın kendi gelen kutusudur: her zaman etkin
  profilden gelir.

Token'lar [işletim sistemi anahtar zincirinizde](security.md) yaşar, hiçbir
zaman ayarlar dosyasında değil.

**Ayrıca bakınız:** [Güvenlik ve gizli bilgiler](security.md) · [Barındırma](hosting.md)
