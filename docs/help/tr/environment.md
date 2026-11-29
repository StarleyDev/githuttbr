---
title: Ortam denetimi
category: Buradan başlayın
order: 6
summary: GitHuttBr’nun kendi kurulumu dışında dayandığı şeyler — git, LFS, yerel terminal, git’in credential helper’ı, GitHub CLI ve dosya izleme — tek yerde denetlenir.
keywords: git bulunamadı spawn git ENOENT git kurulumu windows winget ortam environment doktor tanılama denetim git sürüm lfs node-pty terminal temel kabuk credential helper store gh github cli scopes workflow inotify max_user_watches
source: d45b33690e6b180682456ffe9692a40c623d7064
---

# Ortam denetimi

Bazı hatalar depoyla hiç ilgili değildir. Makineden gelirler: profil girişi için
fazla eski bir git, sessizce temel moda düşmüş bir terminal, workflow dosyalarını
push edemeyen bir GitHub CLI oturumu. Her biri daha sonra başka bir işin ortasında
belirsiz bir hata olarak ortaya çıkar. **Ayarlar → Ortam** (komut paletinde
*Settings: Environment*) bunları önceden denetler.

[Depo doktoru](repo-settings.md) başka bir soruyu yanıtlar: *bu depo*, kendi
`.githuttbr.json` dosyasının istediklerine göre burada derlenebilir mi. Ortam
denetimi uygulamanın kendisiyle ilgilidir ve her depo için aynıdır.

![Ayarlar’daki ortam denetimleri](../../screenshots/settings-environment.webp)

## Git yoksa

GitHuttBr bilgisayarınızda kurulu git’i kullanır, kendi git’ini getirmez. `PATH`
üzerinde git yoksa her işlem başarısız olur ve ham hata, `spawn git ENOENT`,
nedenini söylemez. Bu yüzden uygulama her açılışta git’i arar. Bulamazsa
pencerenin üstündeki kırmızı bir şerit bunu söyler. Şerit, platformun bariz bir
kurulum komutu varsa o komutu (Windows’ta `winget install --id Git.Git -e`,
macOS’ta `xcode-select --install`), git’in indirme sayfasını açan **Git’i indir**
düğmesini ve bu sayfayı açan **Ortam** düğmesini sunar. Yine de bir bildirime
ulaşan bir hata da aynı şekilde açıklanır.

![Git bulunamadığında üstteki şerit, Windows’ta](../../screenshots/git-missing.webp)

Klasörü ortadan kalkmış bir depo — taşınmış, yeniden adlandırılmış, silinmiş ya da
bağlı olmayan bir sürücüde — aynı ham hatayla başarısız olur. GitHuttBr önce
klasörü kontrol eder ve bunun yerine bunu söyler; böylece kimse eksik bir klasör
yüzünden git’i yeniden kurmaz.

Windows’ta en yaygın nedenler şunlardır:

- Git for Windows hiç kurulmamıştır. Örneğin GitHub Desktop, diğer programların
  göremediği özel bir git kopyası kullanır.
- Kurulumda *Use Git from Git Bash only* seçilmiştir. GitHuttBr git’i yine de
  kurulum klasöründe bulur (aşağıya bakın), ama diğer programlar bulamaz.
  Düzeltmek için kurulumu yeniden çalıştırın ve git’i üçüncü taraf yazılımlar için
  de komut satırına koyan seçeneği (*Git from the command line and also from
  3rd-party software*) seçin.
- Git, GitHuttBr zaten açıkken kurulmuştur.

Bir Windows programı başlarken aldığı `PATH`’i korur. Bu yüzden git’i kurduktan
sonra şeritteki **Yeniden kontrol et** düğmesine basın; yeniden başlatmaya gerek
yok. GitHuttBr güncel `PATH`’i kayıt defterinden yeniden okur ve Git kurulum
programlarının kullandığı klasörlere de bakar (`Program Files\Git\cmd`,
`AppData\Local\Programs\Git\cmd`, Scoop’un `shims` klasörü); bu, *Git Bash only*
kurulumunu da kapsar. Git bulununca açık depolar yeniden yüklenir. Bu arada git
eksik olduğu için bir işlem başarısız olursa, uygulama aynı aramayı kendisi yapar:
bir okumayı bir kez yineler, bir yazmayı ise yeniden çalıştırmanız için size
bırakır.

macOS ve Linux’ta **Yeniden kontrol et**, git’i yalnızca açılışta zaten `PATH`
üzerinde olan bir klasörde bulur; Homebrew ve sistemin paket yöneticisi onu oraya
koyar. Başka bir yerdeyse uygulamayı yeniden başlatın. Sistemin hangi git’i
bulduğunu görmek için yeni bir terminalde `where git` (Windows) ya da
`command -v git` (macOS, Linux) çalıştırın.

## Neleri denetler

| Satır | Yeşil demek | Sarı ya da kırmızı demek |
|-------|-------------|--------------------------|
| **Git** | git 2.31 veya daha yenisi `PATH`’te | 2.31’den eski: bir [profilin](profiles.md) hesabı fetch ve push için oturum açamaz. Yok: git kurulana kadar hiçbir şey çalışmaz |
| **Git LFS** | `git lfs` kurulu | Kurulu değil. Yalnızca dosyaları LFS’te tutan depolar buna ihtiyaç duyar |
| **Terminal** | Yerel terminal yüklendi | [Terminal](terminal.md) temel modda çalışır: renk yok, yeniden boyutlandırma yok, tam ekran programlar yok |
| **Credential helper** | git’in HTTPS parolaları için bir helper’ı var — genel olarak ya da belirli sunucular için (`gh auth setup-git`’in kurduğu) | Helper yok, bu yüzden GitHuttBr dışındaki git her seferinde sorar. Ya da onları düz metin olarak tutan `store`. Bkz. [Credential helper](credentials.md) |
| **GitHub CLI** | `gh`, `workflow` kapsamıyla oturum açmış | Onsuz oturum açmış: GitHub, `.github/workflows` değiştiren her push’u reddeder |
| **Dosya izleme** (Linux) | inotify sınırı en az 65.536 | Daha düşük bir sınır birkaç büyük açık depoda tükenir ve yeni klasörler durumu yenilemeyi bırakır |

Geçerli olmayan bir satır gösterilmez: kurulu olmadığında ya da oturum açılmadığında
GitHub CLI, macOS ve Windows’ta dosya izleme.

## Bulduklarını düzeltmek

Bir düzeltme varsa, satır onu kopyala düğmeli bir komut olarak gösterir. Örneğin
`gh auth refresh -h github.com -s workflow` eksik kapsamı ekler, bir `sysctl`
satırı da inotify sınırını yükseltir. **Sayfa hiçbir zaman kendisi bir şey
çalıştırmaz.** Bazı düzeltmeler `sudo` gerektirir ya da genel yapılandırmayı
değiştirir; bunları çalıştırmadan önce okumak size kalır. Sonra **Yeniden
kontrol et**’e basın.

## Sınırlar

- Uygulamanın kendi sürecinden gördüğünü denetler. `PATH`’i yalnızca
  terminalinizde değiştiren bir kabuk profili ikisinin farklı sonuç vermesine
  yol açabilir.
- GitHub CLI satırı, **Ayarlar → Bağlı hesaplar**’da bağlı hesapları değil,
  `gh`’ın kendi oturumunu yansıtır. Bunlar ayrı kimlik bilgileridir. Orada eksik
  bir `workflow` kapsamı bunun yerine reddedilen bir push olarak görünür.
- Neyin kurulu olduğunu bildirir. Hiçbir şey kurmaz ya da güncellemez.
- `PATH` dışında git’i yalnızca standart kurulum klasörlerinde arar. GitHub
  Desktop’ın özel kopyası ve taşınabilir kurulumlar, klasörleri `PATH` üzerine
  girene kadar bulunmaz.
