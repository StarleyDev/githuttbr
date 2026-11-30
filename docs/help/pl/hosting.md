---
title: Hosting i pull requesty
category: Synchronizacja i wiele repozytoriów
order: 56
summary: Twórz PR-y wszędzie; recenzuj je i merguj na GitHubie i GitLabie.
keywords: zamknij pr otwórz ponownie porzuć odrzuć szkic gotowy do przeglądu przenieś do szkicu close pull request reopen abandon decline draft ready for review mark ready move to draft pull request PR merge request GitHub GitLab Bitbucket Azure DevOps recenzja zatwierdź merge zgłoszenia review approve issues
source: 1594d32b11147253f612a4748708d01ba57d465a
---

# Hosting i pull requesty

## Tworzenie

Twórz pull (albo merge) requesty bez opuszczania aplikacji: listy gałęzi, tytuł
i treść wypełnione wstępnie z commitów gałęzi, przełącznik szkicu oraz osoby i
etykiety, z którymi ma trafić na hosta. Zanim naciśniesz **Utwórz PR**, okno
mówi też, co pull request wniesie i czy scali się bez konfliktów — dzięki temu
zły cel albo zapomniany rebase wychodzi tutaj, a nie na hoście.

![Tworzenie pull requesta: karta gałęzi z 4 commitami, 4 plikami i bez konfliktów, tytuł feat, recenzent, osoba przypisana i dwie etykiety](../../screenshots/create-pr.webp)

### Co pokazuje okno

| Część | Co ci mówi |
|---|---|
| **Nagłówek** | Repozytorium i host, do którego trafi request (GitHub, GitLab, Bitbucket, Azure DevOps, Forgejo) |
| **Z → Do** | Dwie gałęzie, każda z ikoną: gałąź dla tej, którą masz tutaj, chmura dla tej, która jest tylko na remote’cie |
| **Co wchodzi** | Ile commitów i plików, dodane i usunięte wiersze, oraz **Brak konfliktów z main** albo **Konflikty z main** (najedź, by zobaczyć pliki). **Pokaż commity** rozwija ich tematy na miejscu |
| **Wiersz źródła** | Jak źródło wygląda na remote’cie — zob. tabelę niżej |
| **Tytuł** | Typ Conventional Commits jako kolorowy chip, w tych samych kolorach co lista pull requestów, i licznik znaków względem 72 |
| **Opis** | Edytor Markdown z **Szkic AI** obok etykiety. Pisz i Podgląd zatrzymują się na około 280 px i przewijają się w środku, więc długi opis nigdy nie rozciąga okna |
| **Recenzenci, Przypisani, Etykiety** | Po jednym wierszu w jednej karcie: wybrane jako chipy, a potem **+ dodaj**, by wpisać i wybrać więcej |
| **Opcje** | **Utwórz jako szkic** i **Otwórz pull request w przeglądarce po jego utworzeniu**, obok siebie |

Liczby pochodzą z tego samego porównania, którego używa wstępne wypełnienie, a
sprawdzanie konfliktów to to samo, które wykonuje [Radar konfliktów](conflict-radar.md):
git scala obie gałęzie w pamięci i podaje, które pliki by się zderzyły, nie
dotykając twojego drzewa roboczego, indeksu ani żadnej gałęzi.

*Ograniczenia:* sprawdzanie konfliktów działa na tym, co ma ten komputer: twojej
kopii źródła i celu z ostatniego fetcha. Konflikt, który host widzi z commitami,
których nie pobrałeś, tu się nie pokaże. Z gitem starszym niż 2.38 (bez
`merge-tree --write-tree`) sprawdzanie milczy, zamiast zgadywać. Gdy cel zawiera
już całe źródło, wiersz mówi **Już jest w main** — pull request nie ma czego
wnieść. 72 w liczniku to miejsce, w którym listy i powiadomienia zaczynają ucinać
tytuły; powyżej licznik robi się bursztynowy, ale nigdy nie blokuje tworzenia.

### Które gałęzie można wybrać

Pull request otwiera się między gałęziami hosta, więc obie listy pokazują każdą
gałąź: lokalne i — z ikoną chmury — te, które istnieją tylko na remote’cie, na
którym otwierany jest pull request. Pod źródłem wiersz mówi, jak z nim jest:

| Źródło jest… | Co robi okno |
|---|---|
| **Tu i tam, zgodnie** | *Zgodna z origin.* — nic do zrobienia |
| **Tylko na remote’cie** | Nic do zrobienia: pull request otwiera się stamtąd, a wstępne wypełnienie czyta kopię z remote’a. **Pobierz też tutaj** tworzy z niej lokalną gałąź, bez przełączania się na nią |
| **Tylko na tym komputerze** | **Utwórz PR** czeka: host nie ma skąd go otworzyć. **Wypchnij do origin** wysyła gałąź, a wiersz znika |
| **Tu i tam, z niewypchniętymi commitami** | Ostrzeżenie z ich liczbą — pull request pokazuje tylko to, co jest na remote’cie — i to samo **Wypchnij do origin** |

Gałęzie zdalne to te, które przyniósł ostatni fetch: gałąź wypchnięta od tego
czasu z innej maszyny pojawi się po fetchu.

Działa na **GitHubie, GitLabie, Bitbuckecie i Azure DevOps**. Otwarte PR-y/MR-y
dla wszystkich czterech są wypisane w panelu bocznym.

Zacznij od porównania gałęzi, z grafu, z `+` w panelu PR-ów albo ze zgłoszenia
(które wypełni `Closes #N`).

## Stosy na liście

Pull requesty stojące jeden na drugim zwijają się do jednego wiersza z ikoną
stosu, gałęzią, na której ląduje łańcuch, i liczbą elementów. Rozwiń go, aby
zobaczyć łańcuch w kolejności czytania — od liścia w dół do bazy — ze strzałką
pod każdym wierszem mówiącą, w co się scala; kierunek jest na ekranie, a nie do
wywnioskowania z czterech baz.

Grupę tworzą dwie rzeczy: własny numer stosu GitHuba, gdy PR-y należą do
[stosu natywnego](stacks.md), a poza tym same refy — pull request, którego bazą
jest głowa innego, stoi na nim. Ta druga reguła sprawia, że działa to również na
GitLabie, Bitbuckecie i Azure DevOps, a także dla łańcuchów otwartych, zanim
cokolwiek z tego powstało.

![Stos na liście pull requestów](../../screenshots/pr-stack-list.webp)

Każdy wiersz niesie stan **checków** swojej głowy — najedź, aby zobaczyć liczby —
a na GitHubie także poziomy już zamknięte lub scalone, które lista otwartych PR-ów
by ukryła. Poziom nad **zamkniętym** jest oznaczony jako zablokowany: jego checki
mogą być zielone, ale gałąź, w którą celuje, nigdy nie wyląduje. Akcje wiersza
pojawiają się po najechaniu, żeby tytuł zachował szerokość.

Odczyt checków kosztuje jedno zapytanie na pull request i tylko przy odświeżaniu
listy.

## Twoje pull requesty w repozytorium nadrzędnym forka

W forku liczą się zwykle pull requesty otwarte w repozytorium, z którego
zrobiono fork, a one są tam, nie w Twoim forku. Dlatego gdy repozytorium ma
zdalne `upstream` wskazujące inne repozytorium GitHub niż `origin`, lista pyta
też `upstream` o otwarte pull requesty i zostawia **tylko te, których gałąź
pochodzi z Twojego forka**. Pojawiają się pod pull requestami forka, pod
nagłówkiem z nazwą repozytorium nadrzędnego, **W owner/repo**. Kliknięcie otwiera
ten sam widok szczegółów, z checkami i recenzją, w repozytorium nadrzędnym.

![Własny pull request forka, a pod nim jego pull requesty w repozytorium nadrzędnym, pod On example/pr-ready-branch](../../screenshots/fork-upstream-prs.webp)

*Ograniczenia:* tylko GitHub i tylko zdalne o nazwie `upstream`. Pozostałe pull
requesty repozytorium nadrzędnego są celowo pominięte: to jego kolejka, nie Twoja
praca. Stosy i wyszukiwanie gałęzi nadal działają tylko na liście `origin`.
Odpytanie repozytorium nadrzędnego to jedno żądanie więcej przy każdym
odświeżeniu.

## Recenzowanie — GitHub i GitLab

![Strona pull requesta z rozmową i panelem recenzentów](../../screenshots/pull-request-page.webp)

Kliknięcie pull requesta otwiera go jako **osobną stronę**. Jest przypięta do
swojego repozytorium jak wiki: ikona z numerem PR na karcie repozytorium albo na
jego chipie w grupie. Kliknij ikonę ponownie lub nazwę repozytorium, aby wrócić.
**Otwórz w nowej karcie** w menu kontekstowym PR daje mu zamiast tego własną
kartę. Jeśli repozytorium nie jest nigdzie otwarte, PR otwiera się we własnej
karcie.

Praca toczy się w kolumnie głównej, a panel boczny mówi, czym PR *jest*, bez
przewijania. Z włączoną AI przycisk ✨ w nagłówku recenzuje diff PR tak, jak
podaje go host, więc działa nawet dla gałęzi, której nigdy nie pobrałeś (fork,
cudza gałąź).

Kolumna główna ma trzy sekcje:

| Sekcja | Co zawiera |
|---|---|
| **Rozmowa** | Opis, komentarze i wątki recenzji w kodzie (`plik:wiersz`, z odpowiedziami). Przewija się tylko rozmowa: pole komentarza z komentuj / zatwierdź / poproś o zmiany oraz pole scalania (merge, squash lub rebase) zostają przypięte na dole, więc długi pull request nigdy nie wypycha ich poza zasięg |
| **Pliki** | Każdy zmieniony plik i diff wybranego obok listy, z podświetlaniem składni i zmianami na poziomie słów (pliki wyglądające na sekrety zamaskowane, gdy to ustawienie jest włączone). Lista ✓ „obejrzane” pamięta postęp. Plik, dla którego host nie wysyła diffu (binarny lub za duży), linkuje do hosta |
| **Checki** | Jak poszło CI commita head i dlaczego się nie powiodło — zobacz [zakładkę Checki](#zakładka-checki). Wszystkie uruchomienia repozytorium — nie tylko tego pull requesta — są na stronie [Uruchomienia CI](ci-runs.md) |

Panel boczny pokazuje:

| Wiersz | Pokazuje |
|---|---|
| **Autor** | Kto go otworzył i kiedy |
| **Status** | Otwarty, szkic, scalony (przez kogo, kiedy) lub zamknięty; konflikty z celem |
| **Recenzenci** | Ostatnią decyzję każdego recenzenta (zatwierdzone, prośba o zmiany, skomentowane) i kto jeszcze ma recenzować, z zespołami |
| **Przypisani, etykiety, kamień milowy** | Jak ustawiono na hoście, etykiety w swoich kolorach |
| **Gałęzie** | Źródło → cel i fork, z którego pochodzi |
| **Zmiany** | Zmienione pliki, commity, dodane i usunięte wiersze, z paskiem |
| **Checki** | Zaliczone / nieudane / w toku, jedno kliknięcie od sekcji Checki |
| **Uczestnicy** | Wszyscy, którzy brali udział |
| **Aktywność** | Kiedy go otwarto i kiedy ostatnio zaktualizowano |

GitLab nie podaje sum wierszy dla merge requesta; są sumowane z listy plików po
jej wczytaniu. Wiersz, którego host nie podaje, jest pomijany.

Jeśli ktoś zrobi force-push w trakcie recenzji, [co się od tego czasu zmieniło](range-diff.md)
pokaże dokładnie, co się przesunęło.

### Zakładka Checki

Czerwony check źle odpowiada na jedno pytanie: *co* się zepsuło. Zakładka Checki
odpowiada na nie bez wycieczki na stronę CI. Etykieta zakładki niesie czerwoną
liczbę nieudanych checków, więc wiesz, zanim ją otworzysz.

![Zakładka Checki: podsumowanie uruchomienia, nieudany test odczytany z logu i numerowany log](../../screenshots/pr-check-log.webp)

- **Podsumowanie** na górze mówi, ile checków się nie powiodło (albo że wszystkie
  przeszły, albo ile jeszcze trwa), na którym commicie, kiedy skończył się
  ostatni i ile trwały łącznie. **Uruchom ponownie nieudane** uruchamia nieudane
  joby ponownie na hoście; **Otwórz uruchomienia CI** otwiera stronę
  [Uruchomienia CI](ci-runs.md) repozytorium.
- **Jedna karta na check**, z tym, jak się zakończył i ile trwał. Nieudany check
  otwiera się sam; udany zostaje jednym wierszem do czasu **Zobacz log**.
  **Kopiuj log** kopiuje log jako zwykły tekst; **Zobacz na hoście →** otwiera
  check na stronie hosta.
- **Nieudany test.** Gdy log jest uruchomieniem **vitest**, **jest** lub
  **pytest**, karta podaje testy, które się nie powiodły, błąd i miejsce: chip
  `path:line` i **Otwórz w edytorze** otwierają plik w tym wierszu w twoim
  [edytorze](editor.md), a **Zobacz w diffie PR** przełącza na zakładkę Pliki na
  tym pliku, gdy pull request go zmienia.
- **Pełny log** zwija się pod kartą, numerowany, z zachowanymi kolorami i
  podświetlonymi wierszami oznaczającymi błąd. Bardzo długie logi pokazują
  ostatnie kilka tysięcy wierszy, numerowanych od prawdziwego początku.

Jak to wygląda na poszczególnych hostach:

| Host | Log w aplikacji | Czasy i commit | Uruchom ponownie nieudane |
|---|---|---|---|
| GitHub | Joby GitHub Actions | Tak | Tak — uruchomienie workflow joba |
| GitLab | Joby pipeline’u | Tak | Tak — ponawia nieudane joby pipeline’u |
| Azure DevOps | Walidacja buildu i statusy pipeline’ów | Nie | Walidacja buildu — ponawia nieudane joby buildu |
| Forgejo | Joby Forgejo Actions | Ze statusu, więc czas obejmuje czekanie w kolejce | Nie — Forgejo nie ma do tego API |
| Bitbucket Data Center | Nie | Nie | Nie |

Ograniczenia:

- Nieudany test jest odczytywany z tekstu logu, nie z raportu testów. Inny
  runner, błąd przed uruchomieniem testów (błąd buildu lub instalacji) albo log
  ucięty przed sekcją błędów pokazują sam log, jak dotąd. Wymienianych jest
  najwyżej dwadzieścia błędów.
- Ścieżka, którą log wypisuje jako ścieżkę maszyny CI (`/home/runner/work/…`),
  jest w miarę możliwości zamieniana z powrotem na ścieżkę w repozytorium; taka,
  której nie da się zamienić, jest pokazywana, ale nie otwierana.
- Check z innej aplikacji (usługi pokrycia lub bezpieczeństwa) nie ma logu w
  aplikacji: **Zobacz na hoście →** to jedyna droga.

### Zamykanie, ponowne otwieranie i szkice

Otwarty przez pomyłkę albo praca nie jest już potrzebna? Obok pola merge
**Zamknij PR** zamyka go bez scalania. Najpierw pyta i mówi, co zostaje: gałąź,
jej commity i rozmowa. Zamknięty pull request pokazuje **Otwórz PR ponownie** w
wierszu Status paska bocznego, co cofa zamknięcie.

**Przenieś do szkicu** cofa otwarty pull request do szkicu — niegotowy, nikt nie
został poproszony o przegląd — a **Gotowy do przeglądu** wyprowadza szkic z
powrotem. Jedno cofa drugie.

Po scaleniu, zamknięciu lub zmianie szkicu strona od razu pokazuje nowy stan, a
jej przyciski za nim nadążają. Niektóre hosty przez chwilę odpowiadają na
kolejny odczyt starym stanem — Azure DevOps kończy scalanie w tle — więc strona
trzyma nowy stan i czyta pull request jeszcze kilka razy, przez mniej więcej
dziesięć sekund, aż host się zgodzi.

| Host | Zamknięcie | Szkic |
|---|---|---|
| GitHub, GitHub Enterprise | Zamknięty | Stan szkicu u hosta |
| GitLab | Zamknięty | Tytuł zaczyna się od *Draft:* — własny sposób GitLaba |
| Azure DevOps | **Abandoned** (porzucony), jego słowo na zamknięty | Stan szkicu u hosta |
| Bitbucket Data Center | **Declined** (odrzucony), jego słowo na zamknięty | Stan szkicu u hosta (8.18 lub nowszy) |
| Forgejo | Zamknięty | Tytuł zaczyna się od *WIP:* — własny sposób Forgejo |

Ograniczenia: kto może to zrobić, decyduje host — zwykle autor i opiekunowie
repozytorium — a jego odmowa jest pokazywana jego słowami. Zamknięcie nie usuwa
gałęzi; robi to [sprzątanie gałęzi](branch-cleanup.md).

Różnice GitLaba, wprost: GitLab nie ma jednego wywołania „wyślij recenzję”, więc
**zatwierdź** używa jego endpointu zatwierdzeń, a **poproś o zmiany** cofa twoje
zatwierdzenie i publikuje komentarz. **Rebase-merge** nie jest oferowany — GitLab
wybiera między commitem scalającym a fast-forward według ustawień projektu, więc
menu scalania pokazuje tylko merge i squash. Wątki w kodzie pokazują plik i
wiersz, ale nie otaczający fragment diffu, którego API GitLaba nie zwraca.
Recenzja i scalanie działają na gitlab.com i na [GitLabie na własnym serwerze](#gitlab-na-własnym-serwerze).
Bitbucket do recenzji nadal otwiera się w przeglądarce.

Różnice Azure DevOps: zatwierdzenie oddaje twój głos (*Approved*); **poproś o
zmiany** głosuje *Waiting for author*. Ukończenie PR przyjmuje merge, squash lub
rebase. Azure podaje zmienione pliki PR, ale nie wysyła diffu, więc aplikacja
pobiera obie wersje każdego pliku i sama liczy diff — dla pierwszych 200 plików;
plik binarny albo zbyt duża zmiana linkuje do hosta. Osoby pokazywane są
inicjałami, bo zdjęcia profilowe Azure wymagają zalogowanej przeglądarki.

Panel boczny pokazuje też **work itemy powiązane z PR** — numer, tytuł, typ i
stan — każdy otwiera się w przeglądarce. Ich odczyt wymaga tokenu, który może
czytać work itemy (*Work Items: Read*); bez niego wiersz po prostu się nie
pojawia.

**Checki** obejmują **walidację buildu** gałęzi — pipeline wymagany przez jej
politykę, który Azure zapisuje jako wynik polityki, a nie jako status — obok
każdego statusu, który publikuje pipeline albo zewnętrzne CI. Check będący
buildem Azure Pipelines tej organizacji pokazuje swój log pod wierszem: zadania,
które się nie powiodły, każde pod swoją nazwą, albo — gdy nic nie zawiodło —
cały log każdego joba, od końca. Token trafia tylko do buildów w organizacji
samego PR. Panel czyta najwyżej trzy logi, dzieląc budżet 512 KB końcówek.
Odczyt logów wymaga *Build: Read*; bez tego wiersz proponuje przeglądarkę. Token
bez jakiegoś zakresu jest po prostu odrzucany — aplikacja nigdy nie bierze tego
za cofnięte logowanie i nigdy nie porzuca danych logowania, których używa git.

## GitLab na własnym serwerze

Firmowy GitLab ma własny adres. Podaj go w profilu w **Ustawienia → Połączone konta →
GitLab → Adres GitLab**, na przykład `git.example.org` albo
`https://example.net/gitlab` dla instancji pod ścieżką. Od tej chwili zdalne na
tym hoście to GitLab: merge requesty są wyświetlane, otwierane, recenzowane i
scalane, przeglądarka klonowania i *Utwórz repozytorium* rozmawiają z nim, a push
i fetch logują się tokenem tego profilu.

**Token GitLab należy do jednej instancji.** Token profilu jest wysyłany tylko na
adres podany w tym profilu. Pusty adres oznacza gitlab.com. Token z gitlab.com
nigdy nie trafia na firmowy serwer, a token firmowy nigdy na gitlab.com. Jeśli
konto służbowe i prywatne są na różnych instancjach, każde dostaje własny profil.
Repozytorium powiązane z profilem używa instancji tego profilu.

**Utwórz token** otwiera stronę tokenów Twojej instancji z zaznaczonymi `api` i
`write_repository`. Token tylko do odczytu łączy się bez problemu, a potem
zawodzi przy pierwszym pushu.

Ograniczenia:

- **Tylko https.** Adres `http://` jest odrzucany, bo token przechodziłby przez
  sieć jawnym tekstem.
- **Jedna instancja GitLab na profil.** Dla drugiej instancji dodaj drugi profil.
- Przez ssh porównywany jest host, nie ścieżka, więc dwóch instancji na jednym
  hoście pod różnymi ścieżkami nie da się rozróżnić dla zdalnego ssh.
- Awatary zdalnych są rysowane tylko dla gitlab.com i github.com. Zdalne na
  własnym serwerze dostaje zwykłą ikonę, żeby nazwy jego grup nigdy nie trafiły
  do publicznego hosta.

## Forgejo

Ustaw adres instancji, zanim wpiszesz jej token. Zmiana adresu usuwa poprzednie logowanie.

![Ustawienia integracji z Forgejo](../../screenshots/forgejo-integration.webp)

Forgejo — i Gitea, która dzieli z nim API — zawsze działa pod adresem wybranym
przez właściciela: Twoim własnym serwerem albo publicznym, jak codeberg.org.
Podaj ten adres w profilu w **Ustawienia → Połączone konta → Forgejo**, razem z
tokenem dostępu. **Utwórz token** otwiera stronę tokenów tego serwera. Nadaj tokenowi odczyt i zapis dla *repository*, *issue* i *notification* oraz
odczyt dla *user* i *organization*. Uprawnień tokenu nie da się później zmienić:
token bez *issue* lub *notification* nie pokaże issues ani powiadomień, a
rozwiązaniem jest nowy token.

Od tej chwili zdalne na tym serwerze to Forgejo:

| Działa | Jak |
|--------|-----|
| Push i fetch | Logowanie tokenem profilu |
| Otwarte pull requesty | Na liście w panelu bocznym, otwierane na [stronie pull requesta](#recenzowanie--github-i-gitlab): rozmowa, diff każdego pliku, checki (statusy commita, w tym Forgejo Actions), komentarz, akceptacja, prośba o zmiany oraz merge / squash / rebase |
| Utworzenie pull requesta | Z aplikacji; szkic dostaje prefiks `WIP:`, którego używa Forgejo |
| Przeglądarka klonowania, tworzenie repozytorium | Na tym serwerze, na Twoim koncie lub w organizacji |

Check będący jobem **Forgejo Actions** pokazuje swój log pod wierszem, z kolorami,
od końca, gdzie jest błąd. Forgejo nie ma API do logów jobów, więc aplikacja
pobiera tę samą stronę, którą ściąga webowa przeglądarka logów, i wysyła token
tylko wtedy, gdy link jest jobem na tym samym serwerze; status z zewnętrznego CI
nigdy go nie dostaje. Serwer, który daje logi tylko zalogowanej przeglądarce,
odpowiada stroną logowania — wiersz o tym mówi i proponuje przeglądarkę. Bardzo
długie logi pokazują ostatnie kilka tysięcy wierszy; [zakładka Checki](#zakładka-checki)
pokazuje, co z nimi robi.

Tak jak przy GitLab, **token Forgejo trafia tylko na serwer, który go wydał**.
Profil bez adresu Forgejo nie ma żadnych danych logowania do Forgejo. Nie ma
domyślnego serwera zapasowego.

Ograniczenia:

- Wątki komentarzy do linii są widoczne, ale nie da się na nie odpowiedzieć z
  aplikacji: Forgejo nie ma API do odpowiedzi w istniejącym wątku. Odpowiedz na
  serwerze.
- Tylko https, jeden serwer Forgejo na profil.
- Listy kończą się po dwudziestu żądaniach: 1000 pull requestów lub repozytoriów przy domyślnym rozmiarze strony serwera.

## Issues, kamienie milowe, wydania — GitHub i Forgejo

Przeglądaj zgłoszenia i otwieraj pełną kartę zgłoszenia: treść, komentarze,
etykiety, przypisania, kamień milowy, pola Projects v2, zamknięcie/otwarcie
ponowne oraz **utwórz gałąź dla tego zgłoszenia** (z nazwą od AI). Kamienie
milowe pokazują postęp i swoje zgłoszenia. Wydania da się przeglądać razem ze
stroną changelogu.

**Powiązane pull requesty** odpowiadają na pytanie „czy ktoś już to naprawia?”:
PR-y, które zamkną zgłoszenie albo już je zamknęły — słowem kluczowym w stylu
`Closes #N` lub ręcznym powiązaniem w polu *Development* GitHuba — najpierw
otwarte, potem scalone, potem zamknięte. PR, który tylko *wspomina* zgłoszenie,
jest celowo pomijany, podobnie jak wszystko poza pierwszymi 50. PR z tego
repozytorium otwiera się w karcie PR; z innego repozytorium — w przeglądarce.
Token, który nie może czytać pull requestów repozytorium (token fine-grained bez
*Pull requests: read*), dostaje spokojne „nie udało się wczytać” zamiast błędnego
„brak”.

Na serwerze [Forgejo](#forgejo) działają te same listy i strony, z tokenem
Forgejo profilu. Dwie rzeczy są tylko w GitHubie: pola Projects v2 zostają
puste, a sekcja powiązanych pull requestów się nie pojawia. Wydania pokazują
najnowsze, nie całą historię.

## Czeka na Twoją recenzję

Na liście pull requestów w panelu bocznym 👁 oznacza PR-y, w których **Ty**
jesteś recenzentem i jeszcze nie odpowiedziałeś — na GitHub, GitLab i Forgejo.
Kim jesteś „Ty”, aplikacja pyta host danymi logowania profilu i pamięta przez
dziesięć minut. Token, który nie może odczytać własnego użytkownika (np. bez
`read:user` w Forgejo), niczego nie oznacza.

![Pull requesty czekające na Twoją recenzję, oznaczone okiem](../../screenshots/pr-awaiting-review.webp)

Z włączonym **Ustawienia → Ogólne → Powiadomienia systemowe** pull request w GitLabie lub
Forgejo, który *zaczyna* na ciebie czekać, wywołuje jedno; kliknięcie otwiera
stronę PR. Pierwsze spojrzenie na repozytorium tylko odnotowuje, co już czeka,
więc otwarcie aplikacji nie odtwarza zaległości. Prośby o recenzję z GitHuba
zostają przy jego skrzynce powiadomień, niżej, która już je ogłasza.

## Powiadomienia — GitHub i Forgejo

Cała twoja skrzynka — prośby o recenzję, wzmianki, aktywność CI — ze wszystkich
repozytoriów, z filtrami nieprzeczytane/wszystkie i oznaczaniem jako
przeczytane. Dzwonek na pasku nosi plakietkę nieprzeczytanych, a opcjonalne
powiadomienia systemowe odpalają, gdy ktoś poprosi o recenzję albo gdy CI
skończy.

Jeśli aktywny profil ma serwer Forgejo, jego powiadomienia trafiają na tę samą
listę, od najnowszych, i są oznaczane jako przeczytane na tamtym serwerze. Forgejo
nie mówi, *dlaczego* dostałeś powiadomienie, więc te wiersze nie mają powodu i
nigdy nie wywołują powiadomienia systemowego — decyduje o tym powód.

## Tokeny

Tokeny per profil dla wielu kont albo organizacji, przechowywane w pęku kluczy
twojego systemu. GitHuttBr potrafi też pożyczyć to, co już trzyma twój
**credential helper gita**, więc organizacja, do której już się
uwierzytelniłeś, często nie wymaga w ogóle żadnej konfiguracji. Zobacz
[Bezpieczeństwo i sekrety](security.md).

Każdy profil **wiąże własne konto**. W Ustawienia → Połączone konta przycisk
**Połącz z profilem** szuka logowania, które już jest na komputerze — w
credential helperze gita, potem aktywne konto **GitHub CLI**, potem okno
logowania samego helpera — i wiąże to konto z profilem. Nic nie jest dzielone
niejawnie: nowy profil zaczyna niepołączony, a konto powiązane już z innym
profilem zostaje odrzucone. Aby powiązać drugie konto GitHub, dodaj je do gh
(`gh auth login`), ustaw jako aktywne (`gh auth switch`) i zaloguj się z drugiego
profilu — albo wklej token tego konta. Git nigdy nie pyta w terminalu o nazwę
użytkownika i hasło.

Strona pokazuje, czy połączenie to token profilu, jego powiązanie z helperem gita
czy z GitHub CLI, a **Rozłącz** cofa je tylko dla tego profilu: token zostaje
usunięty (u dostawcy pozostaje ważny, dopóki go tam nie unieważnisz), powiązanie
zostaje zdjęte (logowanie zostaje w gh lub w helperze).

API dostawcy — pull requesty, issues, CI — oraz fetch, pull i push samego gita
przez https używają tokenu lub powiązanego konta profilu. Dane logowania
docierają do gita tylko dla tego jednego polecenia, ograniczone do hosta
zdalnego repozytorium, i nigdy nie trafiają do `.git/config`. Profil bez
żadnego z nich zostawia gita z jego własnym credential helperem. Azure DevOps,
GitLab i Bitbucket wiążą się przez credential helper gita — Git Credential
Manager przechowuje kilka kont na dostawcę — albo używają tokenu na profil.
Powiązanie wskazuje jedno konto na dostawcę, więc organizacje wymagające
różnych kont potrzebują osobnych profili.

**Zobacz też:** [Gałęzie w stosie](stacks.md) · [Funkcje AI](ai.md)
