---
title: Awatary autorów
category: Dostosuj do siebie
order: 103
summary: Zdjęcia z Gravatara, potem zdjęcia profilowe z GitHuba, potem wygenerowany awatar-blob — i twarz na pasku tytułu, która reaguje na repozytorium.
keywords: awatar awatary avatar gravatar github noreply zdjęcie profilowe enterprise ghes blobatar autor zdjęcie obrazek identicon twarz offline prywatność e-mail hash nastrój mina animacja ruch smutny zły zadowolony zamyślony przestraszony niepewny chory śpiący detached stash uśpione
source: ec587929d824af09cf5aab163bcec541e1fb94d8
---

# Awatary autorów

Lista commitów to ściana nazwisk, a nazwiska czyta się wolno. Obrazek obok każdego
zamienia „kto to napisał” w coś, na co odpowiadasz jednym spojrzeniem. GitHuttBr daje
go każdemu pokazywanemu autorowi: w kolumnie autora w grafie, w szczegółach commita
obok autora i każdego współautora, w wyborze współautorów przy pisaniu, w
przełączniku profili i obok każdego profilu w Ustawieniach.

## Skąd bierze się obrazek

Trzy źródła, próbowane w tej kolejności. Wygrywa pierwsze, które ma obrazek:

| Źródło | Kiedy jest używane |
|---|---|
| **Gravatar** | Adres e-mail commita ma konto w Gravatarze. Pobierany przez HTTPS, na podstawie skrótu SHA-256 adresu zapisanego małymi literami. Pomijany dla adresów noreply GitHuba, których nikt tam nie rejestruje. |
| **GitHub** | Adres jest adresem noreply GitHuba albo repozytorium leży na GitHubie lub na GitHub Enterprise Server, do którego twój profil ma token, a adres należy tam do jakiegoś konta. |
| **Wygenerowany awatar** | Cała reszta — nigdzie nie ma zdjęcia, brak sieci albo zapytania są wyłączone. Rysowany lokalnie z adresu e-mail, nigdy nie pobierany. |

Gravatar idzie pierwszy, bo kosztuje tylko jedno żądanie obrazka, a adres, który
ktoś tam zarejestrował, niesie obrazek wybrany właśnie w tym celu. GitHub idzie
drugi, bo dla większości adresów potrzebuje wywołania API.

### Jak GitHub znajduje obrazek

Commit zawiera imię i adres e-mail, nigdy konto, więc obrazek trzeba znaleźć po
adresie. Są dwie drogi, zależnie od adresu:

- **Adres noreply** — `12345+login@users.noreply.github.com` albo starszy
  `login@users.noreply.github.com` — wprost podaje swoje konto. GitHuttBr od razu
  zamienia go na adres obrazka (`avatars.githubusercontent.com/u/12345` albo
  `github.com/login.png` dla starej formy) i ładuje tylko obrazek. Bez tokenu, bez
  wywołania API, i działa w każdym repozytorium, gdziekolwiek jest hostowane.
- **Każdy inny adres** jest sprawdzany na własnym serwerze repozytorium, tokenem
  twojego profilu dla tego serwera: GitHuttBr prosi o jeden commit tego autora
  (`GET /repos/{owner}/{repo}/commits/{sha}` albo, gdy ten commit nie został
  wypchnięty, o najnowszy commit z tym adresem), a serwer odpowiada kontem, do
  którego należy — tak samo, jak robi to, by pokazać commit na własnej stronie.
  Konto znajduje się tylko wtedy, gdy adres jest **dodany i zweryfikowany na tym
  koncie**. Prywatny adres, którym commitujesz, ale którego nigdy nie dodałeś do
  GitHuba, nie jest tam z tobą powiązany i żaden klient go nie znajdzie.

Graf pyta partiami — jedno żądanie na repozytorium dla wszystkich autorów na
ekranie, każdy autor raz — i najwyżej cztery żądania naraz. Gdy serwer powie, że
limit żądań się wyczerpał, GitHuttBr przestaje pytać ten serwer do podanej przez
niego godziny i potem próbuje ponownie.

**Obrazki z GitHuba pojawiają się, gdy twoje tokeny zostaną odblokowane.** Tokeny
zapisane w pęku kluczy pozostają zaszyfrowane, dopóki nie zrobisz czegoś, co
wymaga jednego z nich — otwarcia Ustawień, pusha, listy pull requestów. Rysowanie
obrazka do tego nie należy: nigdy samo nie wywołuje pytania pęku kluczy, więc tuż
po uruchomieniu autorzy dostają swój Gravatar albo wygenerowaną twarz, a twój
awatar na pasku tytułu swój wygenerowany. Gdy tylko tokeny zostaną odblokowane,
obrazki, które na nie czekały, pytają ponownie — w grafie i na pasku tytułu tak
samo.

Do tego czasu GitHuttBr nie może ustalić, które serwery mają zapisany token, bez
odszyfrowania magazynu, a zapisany token ma pierwszeństwo przed logowaniem na
komputerze (credential helperem gita albo GitHub CLI) — więc dopóki istnieje
zaszyfrowany magazyn, który mógłby go zawierać, czeka na odblokowanie, zamiast
pytać GitHuba jako coś, co może być innym kontem. **Dotyczy to też profilu
połączonego tylko przez logowanie na komputerze**, gdy ten sam komputer zapisał w
pęku kluczy inne sekrety (klucz AI, token innego profilu): jego obrazki z GitHuba
przychodzą po pierwszym odblokowaniu, a nie przy starcie. Adresy noreply nie
potrzebują tokenu i pojawiają się od razu.

Gdy nie ma zaszyfrowanego magazynu, na który trzeba czekać — nic nie zapisano w
pęku kluczy albo pęk kluczy odrzucono (w objaśnieniu albo w **Ustawienia →
Bezpieczeństwo i potwierdzenia**) — logowanie na komputerze i każdy token wpisany
w tej sesji to wszystko, co jest, i są używane od początku. Pęk kluczy włączony,
ale niedostępny w tym systemie (pulpit Linuksa bez Secret Service), wychodzi na jaw
dopiero przy pierwszej prawdziwej próbie odblokowania — rysowanie obrazka nigdy nie
pyta keyringu o nic, bo w macOS to pytanie samo jest już monitem — więc tam obrazki
czekają na pierwszego pusha, pierwszą listę pull requestów albo pierwszą wizytę w
Ustawieniach, a potem używają logowania na komputerze. Token wpisany, gdy pęk
kluczy był niedostępny, żyje tylko w pamięci przez sesję i jest używany od razu.

To, co wróciło, jest zapamiętywane: na czas sesji w pamięci, a na dysku w
`github-avatars.json` w folderze danych GitHuttBr — znaleziony obrazek na 7 dni,
„brak konta” na jeden dzień. „Brak konta” jest zapisywany tylko wtedy, gdy serwer
pokazał commit z tym adresem, którego autor nie jest żadnym kontem. **Brak commita
z tym adresem w tym repozytorium** — autor, który pushował tylko gdzie indziej —
niczego nie dowodzi o koncie — i zmienia się przy następnym pushu autora — więc
wstrzymuje zapytanie w tym repozytorium tylko na dziesięć minut i nigdy nie jest
zapisywany jako „brak konta”; ten sam autor nadal dostaje obrazek w następnym
repozytorium. **404** też nic nie mówi o autorze — GitHub daje tę samą odpowiedź
dla prywatnego repozytorium, którego twój token nie widzi, albo takiego, do którego
SSO nie jest autoryzowany — więc GitHuttBr niczego nie zapisuje i zostawia to
repozytorium w spokoju na dziesięć minut, a ci sami autorzy w repozytoriach, które
widzisz, nadal dostają swoje obrazki. **Puste repozytorium** (409) zostaje w
spokoju na dziesięć minut w ten sam sposób. Plik jest indeksowany skrótem SHA-256
serwera i adresu, solonym dla każdej instalacji, więc nie zawiera żadnego adresu w
czytelnej postaci. **Nazywa jednak konta**: znaleziony obrazek jest zapisywany jako
jego adres, a adres obrazka z GitHuba zawiera numeryczny identyfikator konta
(`avatars.githubusercontent.com/u/12345`), który każdy może zamienić z powrotem na
login. Plik mówi więc, które konta GitHub ten komputer narysował — ale nie przez
który adres. Może go czytać tylko twoje konto użytkownika, a usunięcie go jest
zawsze bezpieczne: obrazki zostaną pobrane ponownie.

Wygenerowany awatar to małe stworzenie, nie kolorowy kwadrat: ten sam adres zawsze
daje ten sam kształt i te same barwy, więc autor pozostaje rozpoznawalny między
repozytoriami i po ponownym uruchomieniu. Dwa różne adresy praktycznie nigdy się nie
zderzają. Rysuje go [blobatar](https://github.com/Alain00/blobatar) (MIT) i nie
potrzebuje żadnej sieci — repozytorium pełne autorów bez Gravatara i tak dostaje
pełny zestaw rozróżnialnych twarzy, offline, przy pierwszym rysowaniu.

Ponieważ ziarnem jest **e-mail commita**, autor commitujący z dwóch adresów dostaje
dwa awatary. To zamierzone — to ten sam sygnał, jaki daje kolumna autora w grafie, i
zwykle tak zauważasz konto maszynowe albo źle ustawiony `user.email`. Napraw to
[atrybutami autora](attributes.md), jeśli oba adresy to naprawdę jedna osoba.

## Twarz na pasku tytułu

Awatar obok nazwy Twojego profilu to jedyny awatar w GitHuttBr, który przedstawia
**Ciebie, w tym repozytorium, teraz** — więc jedyny, który reaguje na stan repozytorium.
Robi minę, gdy coś się dzieje, a przez resztę czasu pozostaje neutralny.

![Awatar na pasku tytułu ze złą miną](../../screenshots/avatar-mood.webp)

Na co reaguje, od najgorszego: pliki pozostawione w konflikcie; scalanie, rebase,
cherry-pick albo revert, któremu nikt nie powiedział, jak się skończyć; odłączony
HEAD — przestraszony, gdy pod spodem są niezatwierdzone zmiany, a tylko niepewny,
gdy ich nie ma; commity piętrzące się bez wypchnięcia albo bez pobrania ze
zdalnego; zmiany piętrzące się bez zatwierdzenia; szuflada stashy, której nikt nie
otwiera; i repozytorium, do którego od miesiąca nic nie trafiło.

Wygrywa najgorsze: repozytorium z konfliktami *i* czterdziestoma niewypchniętymi
commitami nosi konflikty. Najedź na awatar, a podpowiedź powie dokładnie, co
spowodowało tę twarz — obrazek, który zmienia się bez podanego powodu, jest
zagadką, nie sygnałem. Czyta się podpowiedź; twarz tylko każe spojrzeć.

Progi są celowo wysokie. Twarz, która martwi się przy jednym niewypchniętym
commicie, martwi się na zawsze, a stały sygnał to sygnał, którego uczysz się nie
czytać. Gałąź bez gałęzi nadrzędnej pozostaje neutralna, a nie zadowolona:
„zsynchronizowana” to nie stwierdzenie, które można wypowiedzieć o gałęzi, której
nikt nie wypchnął.

**To dekoracja, nie pomiar.** Pasek statusu nosi prawdziwe liczby i to jemu należy
wierzyć. Twarz mówi tylko *coś się dzieje*, jednym spojrzeniem.

### Ruch

Awatar na pasku tytułu sam oddycha i mruga. Wyłącz to w
**Ustawienia → Układ i terminal → Animuj awatar profilu** — wyraz twarzy nadal
odzwierciedla repozytorium, tylko przestaje się ruszać. Ruch jest też automatycznie
pomijany, gdy system prosi o ograniczony ruch.

Animuje się tylko ten jeden awatar. Animowany awatar musi być rysowany jako żywy SVG,
a nie obrazek z pamięci podręcznej — w porządku dla jednego, marnotrawstwo dla kilkuset,
które graf rysuje podczas przewijania.

## Obraz Twojego profilu

Awatar na pasku tytułu i na liście profili jest twój, więc możesz go wybrać.
Kliknij obraz na karcie profilu w **Ustawienia → Profil i tożsamość** — oznacza go
znaczek ołówka — a poniżej otworzy się edytor awatara z pięcioma źródłami:

| Źródło | Co pokazuje |
|---|---|
| **Automatyczny** | Domyślny: twój Gravatar dla adresu e-mail gita w profilu, a jeśli go nie ma — obraz konta GitHub, z którym profil jest połączony (najpierw github.com, potem każdy Enterprise Server, do którego ma token), a jeśli i tego nie ma — wygenerowana twarz, ta, która reaguje na repozytorium. |
| **Z integracji** | Obraz konta GitHub lub GitLab, z którym ten profil jest połączony w Połączonych kontach. Wyłączone, dopóki takiego nie ma. |
| **Ikona** | Jeden z 24 symboli na wybranym przez ciebie kolorze. |
| **Obraz** | Wybrany przez ciebie plik — PNG lub JPEG. Zostaje przycięty do środkowego kwadratu, przeskalowany do 256 px i trzymany na tym komputerze, w folderze danych GitHuttBr, a nie w pliku ustawień. Do 1 MB i 4096 px na bok: zdjęcie prosto z aparatu telefonu jest zwykle większe, więc najpierw je zmniejsz. |
| **Z repozytorium** | Ikona lub logo znalezione w jednym z repozytoriów profilu — aplikacji albo firmy — skopiowane do profilu jak obraz. |

Obraz jedzie razem z **Ustawienia → Dane i kopia zapasowa → Eksportuj ustawienia** i
wraca przy imporcie; usunięcie profilu go usuwa.

![Ustawienia → Profil i tożsamość → Awatar na Ikonie: rakieta na niebieskim tle, z
siatką ikon i kolorami](../../screenshots/profile-avatar.webp)

### Ikona z repozytorium

Profil służbowy często ma gotowy obrazek: ikonę aplikacji albo firmy leżącą w jego
repozytorium. **Z repozytorium** wymienia najbardziej prawdopodobne z repozytoriów
**powiązanych z profilem** (a gdy żadne nie jest powiązane, z tego, które jest
teraz otwarte):

- najpierw samą ikonę aplikacji (`icon.png`, `Resources/icon.png`);
- `AppIcon.appiconset` z iOS w **największym** rozmiarze, ikonę launchera Androida
  (`mipmap-*/ic_launcher.png`) w **najwyższej** gęstości;
- potem loga i inne obrazy z nazwą wskazującą na ikonę.

Pod listą jest policzone i wyjaśnione, co pominięto: obrazy w folderach zależności
i buildu (`node_modules`, `Pods`, `build`…), mniejsze rozmiary ikon już
wymienionych i ikony launchera zapisane jako wektorowy XML. Wybranie jednej
kopiuje ją do profilu, zmniejszoną do 256 px — przeniesienie, zmiana nazwy albo
usunięcie repozytorium nie rusza awatara.

Dopóki profil jest ustawiony na **Automatyczny**, a edytor awatara jest otwarty,
raz proponuje najbardziej prawdopodobną ikonę: *Użyć ikony z my-app?* — **Użyj**,
**Wybierz inną** albo **Nie teraz**, po którym przestaje pytać w tym profilu. Nic
się nie zmienia, dopóki nie wybierzesz.

![Wybór obrazka profilu spośród ikon aplikacji z repozytorium mobilnego](../../screenshots/profile-avatar-repo.webp)

Czego nie potrafi: proponuje tylko obrazy, które repozytorium przechowuje jako
pliki (PNG, JPEG, WebP, SVG i podobne), a nie ikony generowane podczas buildu;
i nie śledzi repozytorium — nową ikonę trzeba tam znowu wybrać ręcznie.

**Commit nigdy nie zawiera obrazu.** Ma tylko imię i e-mail. GitHub i GitLab pokazują
zdjęcie Twojego konta przy commicie, którego e-mail należy do Twojego konta. Jeśli
wolisz nie publikować prawdziwego adresu, tożsamość git profilu po połączeniu konta
oferuje **Użyj mojego adresu noreply z GitHub** — adres, który serwis trzyma w
tajemnicy, a który nadal łączy Twoje commity z Tobą.

Dotyczy to tylko Twoich profili. Pozostali autorzy nadal mają obraz swojego e-maila z
commita, jak opisano wyżej. Wybrany obraz, tak jak zdjęcie z Gravatara, nie ma
wyrazu: twarz reagująca na repozytorium to ta automatyczna.

## Wyłączanie zapytań

Dwa przełączniki, oba w **Ustawienia → Graf → Zawartość wierszy**:

- **Pokaż awatary** to główny przełącznik. Wyłączony oznacza żadnego żądania do
  `gravatar.com` ani do GitHuba o obrazek, nigdy — ani odłożonego, ani z pamięci
  podręcznej z ponowieniem — a awatary dalej się pojawiają, wszystkie generowane
  lokalnie.
- **Używaj zdjęć profilowych z GitHuba** (domyślnie włączony) wyłącza tylko źródło
  GitHub: adresy noreply wracają do Gravatara, a API nigdy nie jest pytane o
  autorów. Gravatar działa dalej.

To więc przełączniki prywatności, a nie „ukryj obrazki”. Nie ma ustawienia, które
całkiem usuwa awatary.

### Co jest wysyłane i dokąd

| Wysyłane | Dokąd | Kiedy |
|---|---|---|
| SHA-256 adresu e-mail | `gravatar.com` | Każdy autor z adresem, chyba że Pokaż awatary jest wyłączone. |
| Identyfikator konta lub login z adresu noreply | `avatars.githubusercontent.com` / `github.com` | Autor z adresem noreply, chyba że któryś z przełączników jest wyłączony. Bez tokenu. |
| Właściciel/nazwa repozytorium, sha commita i adres e-mail autora | Własny serwer GitHub repozytorium — `api.github.com` dla repozytorium na github.com, sam Enterprise Server dla hostowanego na nim | Autor bez Gravatara, w repozytorium na GitHubie, do którego twój profil ma token. Z tokenem tego serwera i żadnym innym. |
| Token twojego profilu | Jego własny serwer (`GET /user`) | Raz na sesję i konto, dla twojego własnego obrazka na pasku tytułu — ponownie po połączeniu innego konta. |

Token jest wysyłany tylko do serwera, dla którego go zapisano: token github.com
nigdy nie trafia do Enterprise Servera, token Enterprise Servera nigdy nie trafia
do github.com, a repozytorium na każdym innym hoście nie wysyła nic. Bez tokenu nie
ma żadnego wywołania API — anonimowi klienci dostają 60 żądań na godzinę, które
jeden graf zużyłby przy jednym przewinięciu. Nic nie trafia do żadnej innej strony
trzeciej.

## Ograniczenia

- **Zapytanie do Gravatara mówi gravatar.com, że ten adres był sprawdzany.** Skrót
  nie jest tajemnicą: każdy, kto ma kandydujący adres, może go zahashować i
  porównać. Jeśli listy autorów repozytorium wolisz nie przekazywać stronie
  trzeciej, wyłącz zapytanie przed jego otwarciem.
- **Spośród hostów tylko GitHub.** Obrazki wgrane na GitLab, Bitbucket, Azure
  DevOps czy Forgejo nie są odczytywane dla autorów commitów.
- **GitHub potrzebuje adresu na koncie.** API znajduje autora tylko po adresie
  dodanym i zweryfikowanym na jego koncie GitHub. Commit zrobiony adresem, który
  taki nie jest — służbowym, z literówką, domyślnym adresem maszyny — dostaje
  Gravatar albo wygenerowaną twarz, tak samo jak każdy autor w repozytorium bez
  remote’a na GitHubie, chyba że jego adres jest adresem noreply.
- **Zablokowane tokeny wstrzymują obrazki z GitHuba.** Dopóki magazyn pęku kluczy
  jest jeszcze zaszyfrowany, autorzy bez adresu noreply i twój obrazek na pasku
  tytułu czekają na pierwsze odblokowanie — nawet przy logowaniu na komputerze,
  jeśli w pęku kluczy zapisano cokolwiek. Dlaczego — wyjaśniono wyżej.
- **Obrazek z GitHuba może być domyślnym obrazkiem GitHuba.** Konto, które nigdy
  nie wgrało zdjęcia, ma wygenerowany przez GitHuba wzór, i to właśnie widzisz.
- **Adresy noreply Enterprise Servera nie są dekodowane.** GitHub nie dokumentuje
  dla nich formatu, więc idą przez API jak każdy inny adres.
- **API czyta `origin` repozytorium** (albo jego pierwszy remote). Fork, którego
  `origin` to twoja kopia, znajduje autorów, których ma twoja kopia.
- **Bez nadpisań.** Nie możesz przypiąć wybranego obrazka do autora ani zmienić
  generowanego stylu. Awatar jest funkcją adresu e-mail i niczego więcej.
- **Zdjęcie nie ma miny.** Jeśli adres e-mail twojego profilu ma Gravatar albo twój
  profil jest połączony z kontem GitHub, pasek tytułu pokazuje zdjęcie, a nie
  twarz — fotografia nie zrobi do ciebie miny. Wyłącz zapytania, jeśli wolisz
  wyrazistego bloba.
- **Twarz śledzi tylko aktywne repozytorium.** W karcie, która nie jest
  repozytorium, nie ma na co reagować, więc zostaje neutralna.
- **Jeden odczyt naraz.** Twarz pokazuje jedną najgorszą rzecz, jaką znalazła, więc
  repozytorium może być nieuporządkowane na kilka sposobów, a i tak mieć jedną
  minę. To nie lista stanów — to zadanie paska stanu i podpowiedzi.
- **Małe jest małe.** W kolumnie autora w grafie awatar ma 16px, co niesie kolor i
  sylwetkę, ale nie szczegóły. Szczegóły commita rysują autora w 38px i tam
  naprawdę widać twarz.

**Zobacz też:** [Motywy i wygląd](themes.md) · [Graf commitów](graph.md) ·
[Atrybuty autora](attributes.md) · [Profile](profiles.md)
