---
title: Hosting i pull requesty
category: Synchronizacja i wiele repozytoriów
order: 56
summary: Twórz PR-y wszędzie; recenzuj je i merguj na GitHubie i GitLabie.
keywords: zamknij pr otwórz ponownie porzuć odrzuć szkic gotowy do przeglądu przenieś do szkicu recenzenci przypisani etykiety poproś o recenzję close pull request reopen abandon decline draft ready for review mark ready move to draft pull request PR merge request reviewers assignees labels request review GitHub GitLab Bitbucket Azure DevOps recenzja zatwierdź merge zgłoszenia review approve issues GitHub Enterprise Server GHES self-hosted on-premises samodzielnie zarządzany self-managed serwery GitLab wiele instancji GitLab Data Center Stash HTTP access token
source: eac4cc7ddcc7022edd096f72429e98fe52fc9b31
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
| **Opis** | Edytor Markdown z **Szkic AI** obok etykiety. Pisanie zaczyna się od około dziesięciu wierszy, a dolną krawędź można przeciągnąć, by je powiększyć; podgląd zaczyna od tej samej wysokości i przewija się w środku, więc długi opis nigdy nie rozciąga okna |
| **Recenzenci, Przypisani, Etykiety** | Po jednym wierszu w jednej karcie: wybrane jako chipy, a potem **+ dodaj**, by wpisać i wybrać więcej |
| **Opcje** | **Utwórz jako szkic** i **Otwórz w przeglądarce po utworzeniu**, obok siebie |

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

### Co liczy wstępne wypełnienie

Tytuł, treść i **Szkic AI** opisują to, co host pokaże jako zmiany pull requesta
— więc są mierzone tak, jak mierzy je host: względem kopii gałęzi docelowej **na
zdalnym** (`origin/main`), a nie Twojego lokalnego `main`. Ma to znaczenie po
`git pull origin main` na gałęzi funkcji: merge wciąga pracę z upstreamu, a Twój
lokalny `main` zostaje tam, gdzie był, więc porównanie z gałęzią lokalną
wymieniłoby każdy commit z upstreamu tak, jakby był Twój.

- Po otwarciu okno pobiera z zdalnego tylko tę jedną gałąź — po cichu, bez
  pytania o hasło i z krótkim limitem czasu — żeby porównanie było aktualne.
- Wymienione są tylko Twoje commity. Commity scalające są pomijane, podobnie jak
  wszystko, co cel na zdalnym już zawiera.
- Diff, który czyta AI, to zmiany gałęzi od chwili, gdy oddzieliła się od
  zdalnego celu (`git diff origin/main...feature`).
- Zdalne to to, na którym okno tworzy PR; bez dopasowania — zdalne upstream
  gałęzi źródłowej, a w ostateczności `origin`.

*Ograniczenia:* offline albo gdy zdalne odmawia fetcha, porównanie używa
ostatnio pobranego `origin/main`, a mała notka pod wyborem gałęzi o tym mówi —
jeśli upstream się od tego czasu przesunął, lista może zawierać commity, których
host by nie pokazał. Gdy zdalne w ogóle nie ma takiej gałęzi, zastępuje ją gałąź
lokalna, również z notką. Fetch aktualizuje `origin/<cel>` i nic więcej; Twoje
lokalne gałęzie nigdy nie są przesuwane. Sam pull request w żadnym razie na tym
nie cierpi — host liczy własne commity.

### Po naciśnięciu Utwórz

Nowy pull request pojawia się w aplikacji: sekcja **PULL REQUESTY** na pasku
bocznym odświeża się od razu, a komunikat — *Utworzono PR #12. Śledź go w sekcji
PULL REQUESTY na pasku bocznym.* — ma link **Pokaż w aplikacji**, który otwiera go
na jego własnej stronie, tej samej, którą otwiera kliknięcie na liście (zobacz
[Recenzowanie](#recenzowanie--github-i-gitlab), co pokazuje tam każdy host).

Przeglądarka zostaje zamknięta, chyba że o nią poprosisz. Zaznacz **Otwórz w
przeglądarce po utworzeniu**, a otworzy się też strona nowego requesta na hoście,
tak jak zanim ta opcja istniała. Wybór jest zapamiętywany na tym komputerze dla
następnego pull requesta; na początku jest wyłączony.

**Otwórz w przeglądarce**, w lewym dolnym rogu, to coś innego: niczego tu nie
tworzy i otwiera stronę *compare* hosta z wpisanymi obiema gałęziami.

*Ograniczenia:* sekcja wymienia pull requesty z `origin`. Gdy okno otwarto dla
innego zdalnego, **Pokaż w aplikacji** nadal otwiera nowy request, ale sekcja go
nie wymienia. Komunikat z linkiem znika po kilku sekundach; request jest wtedy o
jedno kliknięcie w sekcji (origin) albo na hoście.

### Recenzenci, przypisani i etykiety

Pull request otwarty bez recenzentów czeka, aż ktoś go zauważy; otwarty bez
etykiet omija triaż, na którym polega zespół. Dlatego okno pyta o nie od razu, w
postaci pól wyboru: wpisz część loginu, nazwy albo etykiety, otwórz listę ↓ (lub
Enterem), wybierz ↑/↓ i Enterem (albo myszą), a każdy wybór staje się chipem,
który × — albo Backspace w pustym polu — usuwa. Enter nigdy nie dodaje wiersza,
którego nie widzisz: przy zamkniętej liście tylko ją otwiera, a gdy metoda
wprowadzania (japońska, chińska, koreańska) składa znaki, klawisze należą do
niej. Tab przechodzi dalej i zamyka listę. Etykiety pokazują swój kolor, osoby
swoje zdjęcie, jeśli host je udostępnia.

Tekst pozostawiony w polu w chwili naciśnięcia **Utwórz** nie jest wyrzucany.
Jeśli dokładnie wskazuje wiersz z listy (login albo etykietę, bez względu na
wielkość liter), ten wiersz zostaje dodany; jeśli pole przyjmuje wpisane wartości
(nową etykietę albo login tam, gdzie listy nie udało się odczytać), tekst zostaje
dodany tak, jak jest. Pole, które przyjmuje tylko wiersze z listy, nie ma czego
dodać, więc niedopasowany tekst zostaje tam pominięty, zamiast blokować
tworzenie. Login można wpisać z `@` — `@ana` jest wysyłane jako `ana`.

Wszystkie trzy są opcjonalne. Zostaw je puste, a request jest dokładnie taki, jaki
aplikacja wysyłała zawsze. Opcje są odczytywane przy otwarciu okna — w tym czasie
widać małą linijkę *Wczytywanie…* — i trzymane przez kilka minut, więc ponowne
otwarcie okna nie pyta hosta jeszcze raz. Ta pamięć jest osobna dla każdego
konta: zmień profil albo token, a listy zostaną odczytane od nowa. Jeśli stanie
się to przy otwartym oknie, dotychczasowe wybory też zostaną wyczyszczone — osoby
i etykiety wybrane z list jednego konta nigdy nie są wysyłane w imieniu innego.

Odczytywanie opcji nigdy nie dotyka zapisanych danych logowania. Jeśli token nie
może odczytać listy — na przykład PAT Azure DevOps tylko z zakresem Code, który
nie czyta zespołów — to pole o tym mówi, a reszta okna działa jak wcześniej;
zapisane logowanie gita, którego używają pull request i Twoje pushe, zostaje
nietknięte.

To samo dotyczy czasu po utworzeniu. Tylko samo tworzenie może zastąpić zapisane
logowanie gita, które host odrzucił (i tylko raz); kolejne wywołania — etykiety
Azure DevOps, recenzenci, przypisani i etykiety GitHuba — używają logowania, z
którym tworzenie się udało, i nigdy nie usuwają zapisanych danych logowania.
Etykieta, którą Azure DevOps odrzuca, bo Twoje konto nie może tworzyć definicji
tagów, kosztuje etykiety, nic więcej.

Zdalne na Bitbucket Data Center, którego ścieżki aplikacja nie potrafi odczytać
jako repozytorium (`<server>/scm/PROJECT/repo.git`), zostaje odrzucone z
komunikatem, który o tym mówi. Nigdy nie przechodzi na bitbucket.org, więc token
Data Center nigdy tam nie trafia.

Każdy host przyjmuje inny zestaw, a okno pokazuje tylko pola, które obsługuje
host repozytorium:

| Host | Recenzenci | Przypisani | Etykiety | Opcje pochodzą z |
|---|---|---|---|---|
| **GitHub**, GitHub Enterprise Server | ✓ | ✓ | ✓ | Użytkownicy repozytorium, których można przypisać; jego etykiety albo nowa wpisana |
| **GitLab**, gitlab.com i samodzielnie zarządzany | ✓ | ✓ | ✓ | Członkowie projektu, łącznie z dziedziczonymi; jego etykiety albo nowa wpisana |
| **Azure DevOps** | ✓ | — | ✓ | Zespoły projektu i ich członkowie; etykiety wpisuje się dowolnie |
| **Bitbucket** (bitbucket.org) | ✓ | — | — | Członkowie workspace’u, a w przeciwnym razie domyślni recenzenci repozytorium |
| **Bitbucket Data Center** | ✓ | — | — | Użytkownicy, którzy mogą czytać repozytorium |
| **Forgejo** | — | — | — | Nie są pokazywane żadne pola |

Jak każdy je ustawia:

- **GitHub** najpierw otwiera pull request, a potem prosi recenzentów, dodaje
  przypisanych i nakłada etykiety — trzy wywołania po utworzeniu.
- **GitLab**, recenzenci **Azure DevOps** i oba **Bitbuckety** wysyłają je razem z
  samym tworzeniem. Etykiety Azure idą potem, po jednym wywołaniu na etykietę.
- Jeśli **Azure DevOps** albo któryś z **Bitbucketów** odrzuci tworzenie z powodu
  recenzentów — ktoś bez dostępu, autor, konto od tamtej pory usunięte —
  aplikacja tworzy pull request jeszcze raz bez nich i mówi Ci, że recenzentów nie
  ustawiono. Ponawia tylko po odpowiedzi walidacyjnej (400 lub 409, albo 404 Data
  Center dla nieznanej nazwy użytkownika), która oznacza, że nic nie zostało
  utworzone, więc pull request nigdy nie jest otwierany dwa razy; błąd logowania,
  błąd serwera albo zerwane połączenie są zgłaszane tak, jak przyszły, a
  odmowa, którą host przypisuje innemu polu (bitbucket.org) lub innej przyczynie
  (zduplikowany pull request w Data Center), nie jest ponawiana.

*Ograniczenia:*

- **Nie jesteś proponowany jako własny recenzent** na GitHubie ani w
  Bitbuckecie: oba odrzucają autora. GitLab i Azure DevOps na to pozwalają, więc
  tam jesteś na liście.
- **Listy kończą się na tysiącu** osób lub etykiet, czytanych po 100. Azure
  DevOps czyta członków pierwszych dziesięciu zespołów projektu (do 500 w
  każdym); każdy zespół nadal jest proponowany jako recenzent sam w sobie. Lista
  Bitbucket Data Center kończy się na tym samym tysiącu. Na bitbucket.org, gdy
  token nie może wypisać członków workspace’u i zamiast nich proponowani są tylko
  domyślni recenzenci repozytorium, lista jest oznaczana tak samo. Lista
  skrócona z któregokolwiek z tych powodów — albo przez zespół, którego członków
  nie udało się odczytać — mówi pod polem *Ta lista może być niepełna*, żeby
  brakującego nazwiska nie wziąć za kogoś bez dostępu.
- **Nowe etykiety można wpisywać** na GitHubie, GitLabie i w Azure DevOps: nazwa,
  której nie ma na liście, jest proponowana jako *Dodaj „…”*, a host tworzy
  etykietę. Azure DevOps w ogóle nie ma listy etykiet do odczytania, więc tam pole
  jest tylko do wpisywania. Przypisanych nie ma.
- **Bitbucket nie ma przypisanych ani etykiet** w pull requestach, ani w chmurze,
  ani w Data Center.
- **Lista, której token nie może odczytać** — token GitLab bez właściwego
  zakresu, token Bitbucket, który nie może wypisać członków workspace’u, przy
  repozytorium bez domyślnych recenzentów — dostaje notkę, która o tym mówi, a
  pull request nadal można utworzyć. Tam, gdzie osobę wskazuje się loginem
  (GitHub, Bitbucket Data Center), pole pozostaje użyteczne: wpisz login i
  naciśnij Enter. Tam, gdzie host chce wewnętrznego id (GitLab, bitbucket.org,
  recenzenci Azure DevOps), którego nikt nie mógłby wpisać, pole jest wyłączone.
  Etykiety zawsze można wpisać.
- **Wybór, który host odrzuci po fakcie,** nie cofa pull requesta: zostaje on
  utworzony, wymieniony (i otwarty w przeglądarce, jeśli to zaznaczyłeś) jak
  zwykle, a drugi komunikat mówi, czego nie dało się ustawić (na przykład
  *recenzentów*), żebyś dodał to na hoście. Obejmuje to GitHuba odrzucającego
  prośbę o recenzję, GitHuba po cichu pomijającego przypisanego, którego nie
  przyjmie (przypisani z jego odpowiedzi są porównywani z Twoimi wyborami),
  GitLaba po cichu pomijającego recenzenta bez dostępu, recenzenta, którego Azure
  DevOps albo Bitbucket odrzuca wprost (zobacz ponowienie powyżej), oraz hosta,
  który pomija wybranego recenzenta. Recenzenci dodani przez hosta z własnej
  inicjatywy — na przykład domyślni recenzenci Bitbucketa — nie liczą się jako
  Twoje wybory: każdy wybór jest szukany po nazwie lub id.

Działa z **GitHub, GitLab, Bitbucket i Azure DevOps**. Otwarte PR-y/MR-y ze
wszystkich czterech są wyświetlane w panelu bocznym.

Utwórz go z [porównania gałęzi](merging.md#compare-any-two-refs), z grafu, przez
`+` w panelu PR albo z issue (co wypełnia `Closes #N`).

Porównanie gałęzi proponuje **Utwórz PR…** tylko wtedy, gdy profil używany przez
repozytorium ma czym zalogować się na tym hoście — token albo powiązane
logowanie. Zaraz po starcie, gdy zapisane tokeny są jeszcze zamknięte w pęku
kluczy, i tak pokazuje przycisk, zamiast pytać pęk kluczy tylko po to, żeby go
narysować: kliknięcie odblokowuje magazyn, a okno mówi wprost, jeśli okaże się, że
nie ma tam żadnego konta.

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

> **Beta.** obsługa samodzielnie zarządzanego GitLaba jest nowa w 4.38 i została przetestowana
> na symulowanych serwerach, jeszcze nie na prawdziwym samodzielnie zarządzanym GitLabie. Jeśli
> coś tutaj nie działa na Twoim — logowanie, klonowanie, pull requesty, listy recenzentów —
> [zgłoś issue](https://github.com/StarleyDev/githuttbr/issues) z wersją serwera i tym, co
> widziałeś. Nie dołączaj tokenów ani prywatnych adresów.

Firmowy GitLab ma własny adres, a wiele osób pracuje z więcej niż jednym:
gitlab.com do open source i serwer firmy do pracy, albo dwa firmowe serwery po
fuzji. Profil trzyma je wszystkie naraz — gitlab.com plus listę samodzielnie
zarządzanych serwerów, każdy z własnym tokenem — więc nikt nie musi zmieniać
profilu, żeby przechodzić między nimi.

gitlab.com to token na górze **Ustawienia → Połączone konta → GitLab**. Poniżej, w
**Samodzielnie zarządzany GitLab**, wpisz adres serwera — na przykład
`gitlab.example.corp` albo `https://example.net/gitlab` dla serwera pod
ścieżką — naciśnij **Dodaj serwer**, a potem wklej dla niego token. Wiersz mówi,
na jakie konto loguje się token.

![Lista samodzielnie zarządzanych GitLabów w Ustawieniach, z dwoma dodanymi serwerami i odrzuconym zwykłym adresem http](../../screenshots/gitlab-servers.webp)

Od tej chwili zdalne na jednym z tych serwerów to GitLab: merge requesty są
wyświetlane, otwierane, recenzowane i scalane, a push, fetch i klonowanie
logują się tokenem tego serwera. Przeglądarka klonowania i *Utwórz
repozytorium* dostają wybór **Serwer** z gitlab.com i każdym serwerem profilu.

**Każdy token trafia tylko do własnego GitLaba.** O tym, jaki token dostaje
zdalne, decyduje to, gdzie ono jest: zdalne na gitlab.com dostają token
gitlab.com, zdalne na serwerze z listy dostaje token tego serwera, a każdy inny
host nie dostaje nic — aplikacja nigdy nie zgaduje, że nieznany host „to pewnie
GitLab”. Token gitlab.com nigdy nie trafia na serwer firmy, token jednego serwera
nigdy na inny, a żaden z nich nigdy na gitlab.com. Gdy dwa serwery dzielą host,
dla zdalnych https wygrywa ten z dłuższą ścieżką (`example.net/gitlab` przed
`example.net`). Tokeny są przechowywane w pęku kluczy systemu jak wszystkie inne,
pod adresem swojego serwera, i nie trafiają do eksportu ustawień, chyba że
zaznaczysz opcję dołączania sekretów.

**Utwórz token na …** otwiera stronę tokenów tego serwera z zaznaczonymi `api` i
`write_repository`. Token tylko do odczytu łączy się bez problemu, a potem
zawodzi przy pierwszym pushu.

**Aktualizacja z jednego GitLaba na profil.** Zanim pojawiła się ta lista,
profil miał jeden *adres GitLab*, a jego token należał do tego adresu. Taki
profil — na dysku, w starym eksporcie ustawień albo w zaszyfrowanym magazynie
tokenów — jest konwertowany przy pierwszym odczycie: adres staje się pierwszym
serwerem na liście i zachowuje swój token (a jeśli profil logował się przez
logowanie na tym komputerze, także to powiązanie). Pole gitlab.com jest wtedy
puste, gotowe na własny token gitlab.com. Nic nie jest wysyłane tam, dokąd nie
trafiało wcześniej: token jest przenoszony tylko do instancji, która go wydała, a
token, którego wydawcy nie da się ustalić, jest odrzucany zamiast zgadywany — wpisz
go ponownie, jeśli po aktualizacji serwer pokazuje *Nie połączono*.

Ograniczenia:

- **Tylko https.** Zwykły adres `http://` jest odrzucany, bo token szedłby przez
  sieć otwartym tekstem. Podobnie adres z nazwą użytkownika lub hasłem (token ma
  własne pole) albo z `?` lub `#`.
- **Serwery logują się tokenem.** *Połącz z profilem* znajduje logowanie
  gitlab.com; dla serwera wklej personal access token. Własny credential helper
  gita nadal odpowiada za push i fetch tam, gdzie profil nic nie ma, jak zawsze.
- Przez ssh porównywany jest host, nie ścieżka, więc dwóch serwerów na jednym
  hoście pod różnymi ścieżkami nie da się odróżnić dla zdalnego ssh.
- Awatary zdalnych są rysowane tylko dla gitlab.com i github.com. Samodzielnie
  zarządzane zdalne dostaje zwykłą ikonę, żeby nazwy jego grup nigdy nie trafiły
  do publicznego hosta.

## GitHub Enterprise Server

> **Beta.** obsługa GitHub Enterprise Server jest nowa w 4.38 i została przetestowana na
> symulowanych serwerach, jeszcze nie na prawdziwym GitHub Enterprise Server. Jeśli coś tutaj
> nie działa na Twoim — logowanie, klonowanie, pull requesty, listy recenzentów —
> [zgłoś issue](https://github.com/StarleyDev/githuttbr/issues) z wersją serwera i tym, co
> widziałeś. Nie dołączaj tokenów ani prywatnych adresów.

Firmowy GitHub działający na własnych serwerach — GitHub Enterprise Server, pod
adresem takim jak `github.acme.corp` — mówi tym samym API co github.com, tylko w
innym miejscu: REST pod `https://<host>/api/v3`, GraphQL pod
`https://<host>/api/graphql`. Bez poinformowania aplikacji zdalne na takim hoście
to „jakiś serwer git”: push i fetch działają, ale bez pull requestów, issues i
checków.

Dodaj serwer w **Ustawienia → Połączone konta → GitHub → GitHub Enterprise
Server**: wpisz jego adres, naciśnij **Dodaj serwer**, a potem wklej dla niego
token. Wiersz mówi, na jakie konto loguje się token. Profil może mieć kilka
serwerów, każdy z własnym tokenem, obok swojego tokenu github.com.

![Lista GitHub Enterprise Server w Ustawieniach, z dodanym serwerem i odrzuconym zwykłym adresem http](../../screenshots/github-enterprise.webp)

Od tej chwili zdalne, którego hostem jest ten serwer, to GitHub:

| Działa na serwerze | Uwagi |
|---|---|
| Otwarte pull requesty, strona pull requesta, checki, recenzja, komentarz, scalanie | Tak jak na github.com |
| Tworzenie pull requesta, z recenzentami, etykietami i przypisanymi | |
| Issues, kamienie milowe, wydania, tworzenie gałęzi dla issue | |
| Powiązane pull requesty i pola Projects w issue | GraphQL; zobacz ograniczenia |
| Status CI w grafie i na liście pull requestów | |
| Linki do commita, taga i porównania | Otwierają się na serwerze, nie na github.com |
| Push, fetch i klonowanie przez https | Zalogowane tokenem tego serwera |
| Przeglądarka klonowania i *Utwórz repozytorium* | Na serwerze, który wybierzesz |

**Każdy token trafia tylko do własnego serwera.** Token github.com nigdy nie jest
wysyłany do Enterprise Server, token jednego serwera nigdy do innego, a serwer
spoza listy nie dostaje nic — aplikacja nigdy nie zgaduje, że nieznany host „to
pewnie GitHub”. Host nie liczy się też jako github.com tylko dlatego, że się na
nim kończy: token github.com trafia wyłącznie do `github.com`, `api.github.com`,
`gist.github.com` i `ssh.github.com` (ssh przez port 443) — tak samo jest z
`gitlab.com` (plus `altssh.gitlab.com`) i `bitbucket.org` (plus
`api.bitbucket.org` i `altssh.bitbucket.org`); każda inna subdomena to nieznany
host. Port serwera jest przez https częścią jego tożsamości, więc
`ghe.example.corp:8443` i `ghe.example.corp` to dwa serwery. Tokeny są
przechowywane w pęku kluczy systemu jak wszystkie inne i nie trafiają do eksportu
ustawień, chyba że zaznaczysz opcję dołączania sekretów.

**Utwórz token na …** otwiera stronę tokenów serwera z zaznaczonym zakresem
`repo`, który obejmuje pull requesty, issues, checki i pushowanie. Dodaj
`workflow`, jeśli pushujesz zmiany w `.github/workflows`, oraz `read:org`, jeśli
polityka serwera bez niego ukrywa członkostwo w organizacjach. Tokeny
fine-grained też działają, jeśli serwer je oferuje; daj im dostęp do odczytu i
zapisu do *Contents*, *Pull requests* i *Issues*.

Ograniczenia:

- **Tylko https.** Adres `http://` jest odrzucany, bo token szedłby przez sieć
  otwartym tekstem. Adresy wewnętrzne i prywatne są w porządku — tam żyje
  większość Enterprise Serverów.
- **Tylko adres.** Ścieżka, query albo nazwa użytkownika i hasło w adresie są
  odrzucane. Sam github.com ustawia się nad listą, nie w niej.
- **Starszym serwerom brakuje nowszych funkcji.** Każda wersja serwera ma API
  swoich czasów. Czego serwer nie ma, jest po cichu pomijane, zamiast psuć
  stronę: natywne stosy, powiązane pull requesty issue (pokazują „nie udało się
  wczytać”) i pola Projects zostają puste na serwerze starszym od nich.
- **Nie na serwerze:** skrzynka powiadomień i wysyłanie klucza SSH pozostają przy
  github.com, a *Połącz z profilem* (GitHub CLI albo helper gita) wiąże tylko
  konta github.com — serwer zawsze wymaga tokenu.
- GitHub Enterprise Cloud z rezydencją danych (`<name>.ghe.com`) nie jest
  obsługiwany: jego API jest pod innym adresem, więc lista go odrzuca. Enterprise
  Cloud na samym github.com to po prostu github.com.

## Bitbucket Data Center

> **Beta.** obsługa Bitbucket Data Center jest nowa w 4.38 i została przetestowana na
> symulowanych serwerach, jeszcze nie na prawdziwym Bitbucket Data Center. Jeśli coś tutaj nie
> działa na Twoim — logowanie, klonowanie, pull requesty, listy recenzentów —
> [zgłoś issue](https://github.com/StarleyDev/githuttbr/issues) z wersją serwera i tym, co
> widziałeś. Nie dołączaj tokenów ani prywatnych adresów.

Bitbucket Data Center — i Bitbucket Server, jego poprzednik, który ma to samo
API — to Bitbucket, który firma uruchamia sama, pod adresem takim jak
`bitbucket.acme.corp`, często pod ścieżką taką jak `/bitbucket`. To nie jest
bitbucket.org pod inną nazwą: ma własne REST API
(`https://<host>[/<path>]/rest/api/…`), projekty zamiast workspace’ów i własne
tokeny. Bez poinformowania aplikacji zdalne na takim serwerze to „jakiś serwer
git”: push i fetch działają, jeśli git sam potrafi się zalogować, ale nie ma pull
requestów ani statusu buildów.

Dodaj serwer w **Ustawienia → Połączone konta → Bitbucket → Bitbucket Data
Center**: wpisz adres, pod którym otwierasz Bitbucket — ze ścieżką, jeśli ją ma —
naciśnij **Dodaj serwer**, a potem wklej dla niego HTTP access token. Wiersz mówi,
na jakiego użytkownika loguje się token. Profil może mieć kilka serwerów, każdy z
własnym tokenem, obok swoich danych logowania do bitbucket.org.

![Lista Bitbucket Data Center w Ustawieniach, z dodanym serwerem pod ścieżką kontekstu i odrzuconym zwykłym adresem http](../../screenshots/bitbucket-data-center.webp)

Od tej chwili zdalne na tym serwerze to Bitbucket Data Center — zarówno URL
klonowania https (`https://<host>[/<path>]/scm/<project>/<repo>.git`), URL ssh
(`ssh://git@<host>:7999/<project>/<repo>.git`), jak i repozytoria osobiste
(`~user`):

| Działa na serwerze | Uwagi |
|---|---|
| Otwarte pull requesty w panelu bocznym, ze statusem buildów i 👁 przy tych, które czekają na Ciebie | Każda strona listy, nie tylko pierwsza |
| Strona pull requesta: rozmowa, komentarze do wierszy, zmienione pliki i ich diffy, checki | |
| Komentowanie, odpowiadanie w wątku wiersza, zatwierdzanie, prośba o zmiany | Werdykt jest ustawiany najpierw, a tekst recenzji publikowany po nim, więc nieudany werdykt nie zostawia osieroconego komentarza |
| Scalanie | Strona pokazuje weto merge checka (*Requires 2 approvals*, …) słowami serwera, oddzielnie od prawdziwych konfliktów, i trzyma **Scal** wyłączone, dopóki weto nie zniknie; checki są odpytywane ponownie przed scaleniem i przy wecie nic nie jest scalane |
| Tworzenie pull requesta | Tytuł, opis, szkic; źródło i cel w tym samym repozytorium |
| Status buildów w grafie | Jedno zapytanie znajduje commity, które mają buildy, potem czytane są tylko one. Na liście pull requestów 50 najnowszych headów z buildami jest czytanych w całości; starsze wiersze nie pokazują żadnego |
| Push, fetch i klonowanie przez https | Zalogowane tokenem tego serwera — także **Klonuj → URL**, dla adresu pod serwerem z listy, zalogowane jako profil wybrany w oknie klonowania, z którym nowe repozytorium jest potem związane |
| Strona *utwórz pull request* w przeglądarce | Otwiera się na serwerze, pod jego ścieżką |

**Każdy token trafia tylko do własnego serwera.** Dane logowania bitbucket.org
nigdy nie są wysyłane do Data Center, token jednego serwera nigdy do innego, a
host spoza listy nie dostaje nic. Przez https port *i* ścieżka są częścią
tożsamości serwera: `bitbucket.acme.corp/bitbucket` i `bitbucket.acme.corp` to
dwa serwery. Przez ssh, które nie ma ścieżki i ma własny port, porównywana jest
nazwa hosta. Tokeny są przechowywane w pęku kluczy systemu jak wszystkie inne i
nie trafiają do eksportu ustawień, chyba że zaznaczysz opcję dołączania
sekretów.

**Data Center dzielące nazwę hosta z innym serwerem.** Gdy samodzielnie
zarządzany GitLab, Forgejo albo GitHub Enterprise Server żyje pod tą samą nazwą
hosta — `git.acme.corp` dla GitLaba, `git.acme.corp:7990` albo
`git.acme.corp/bitbucket` dla Data Center — zdalne https należy do serwera, pod
którego pełnym adresem (łącznie z portem i ścieżką) się znajduje; wygrywa
najdłuższa ścieżka. Zdalne ssh mówi mniej. Zapisane jako
`ssh://git@git.acme.corp:7999/…` to Data Center. Zdalne, które trafia na port 22
— krótka forma `git@git.acme.corp:team/app.git`, która w ogóle nie może podać
portu, oraz `ssh://git@git.acme.corp/…` lub `ssh://git@git.acme.corp:22/…` —
trafia do demona ssh na porcie 22, a nie na 7999 Data Center, i liczy się jako
*drugi* dostawca na tej nazwie hosta, o ile jest dokładnie jeden inny. Zdalne
`ssh://` na jakimkolwiek innym porcie, na nazwie hosta dzielonej przez dwóch
dostawców, zostaje nierozpoznane — bez pull requestów i bez proponowanego
tokenu — zamiast zgadywane, a sekcja Pull requesty mówi o tym, zamiast pokazywać
pustą listę. W takim układzie używaj zdalnego https.

Ograniczenie: zdalne na porcie 22 jest odczytywane według tego, co zrobiłby z nim
sam git. Jeśli Twój `~/.ssh/config` kieruje tę nazwę hosta na port 7999,
aplikacja nie czyta tego pliku i traktuje zdalne jako należące do drugiego
dostawcy. Zapisz zdalne jako `ssh://git@host:7999/…` albo użyj https.

**Dwóch dostawców pod jednym adresem.** Jeśli dwóch dostawców w Ustawieniach
wskazuje dokładnie ten sam adres serwera — na przykład ten sam GitLab dodany
jeszcze raz jako Forgejo — zdalnego https też nie da się tam rozstrzygnąć i nie
dostaje ono tokenu. Sekcja Pull requesty mówi, że serwer jest skonfigurowany u
dwóch dostawców; usuń błędnego.

**Ścieżki, które mogą znaczyć dwie rzeczy.** Zdalne, którego ścieżka zawiera
zakodowany ukośnik, ukośnik wsteczny lub kropkę (`%2F`, `%5C`, `%2E`), dowolną inną
zakodowaną zwykłą literę lub cyfrę, dosłowny ukośnik wsteczny albo segment `.` lub
`..`, nie pasuje do żadnego serwera i nie jest dla niego proponowany żaden token.
Reverse proxy przed serwerem może zdekodować taką ścieżkę i skierować ją gdzie
indziej, niż się wydaje —
`https://git.acme.corp/bitbucket%2F..%2Fteam/app.git` wygląda jak Data Center, ale
może trafić do GitLaba w katalogu głównym. Zwykłe sekwencje jak `%20` są w
porządku.

**Token.** Utwórz HTTP access token w Bitbuckecie (Twój awatar → *Manage
account* → *HTTP access tokens*; **Utwórz token na …** otwiera tę stronę). Daj mu
**Project read** i **Repository write**: to obejmuje wyświetlanie, recenzowanie i
scalanie pull requestów oraz pushowanie. **Repository read** wystarcza, by widzieć
pull requesty i pullować, ale nie by zatwierdzać, scalać ani pushować. Token
projektu lub repozytorium też działa, z tymi samymi uprawnieniami.

**Rodzaj tokenu i nazwa użytkownika.** Git wysyła z tokenem nazwę użytkownika, a
to, jaką, zależy od tego, czyj to token — reguły ustala strona Atlassiana
[HTTP access tokens](https://confluence.atlassian.com/bitbucketserver/http-access-tokens-939515499.html).
Aplikacja nigdy nie zgaduje rodzaju: jest taki, jaki wybierzesz, i zostaje, dopóki
go nie zmienisz.

| Rodzaj tokenu | Nazwa użytkownika wysyłana przez git |
|------------|---------------------|
| **Nie ustawiono** (domyślnie) | Pole **Nazwa użytkownika**; gdy jest puste, ta z URL zdalnego (własne URL klonowania Bitbucketa mają postać `https://<ty>@<host>/scm/…`); bez żadnej z nich `x-token-auth` |
| **Token osobisty** | Pole **Nazwa użytkownika**, a w przeciwnym razie ta z URL zdalnego — nigdy `x-token-auth`. Bez żadnej z nich nie są wysyłane żadne dane logowania: git zgłasza nieudane logowanie, a sprawdzenie logowania zdalnego mówi, że token potrzebuje nazwy użytkownika |
| **Token projektu lub repozytorium** | Zawsze `x-token-auth`, którego Bitbucket wymaga dla tych tokenów — nawet gdy URL zdalnego wskazuje osobę, która go skopiowała. Pole **Nazwa użytkownika** jest wyłączone |

*Nie ustawiono* obejmuje oba rodzaje, o ile URL zdalnego jest zwykły dla tokenu
projektu albo wskazuje Ciebie dla tokenu osobistego. Wybierz rodzaj, gdy tak nie
jest: token projektu sklonowany z URL wskazującego osobę wymaga **Token projektu
lub repozytorium**. Dla tokenu osobistego, gdy tylko wiersz pokaże *Połączono jako
…*, przycisk **Użyj …** wpisuje nazwę zgłoszoną przez serwer (nie jest
proponowany dla tokenu projektu, którego kontem jest bot serwera). Zatwierdzanie
i prośba o zmiany znajdują *slug* Twojego konta na serwerze (nazwa w stylu e-maila
`jdoe@corp.com` ma slug `jdoe_corp.com`), więc działają też z takimi nazwami. Gdy
serwer nie pozwala tokenowi szukać użytkowników, zwykła nazwa jest próbowana jako
slug i zachowywana tylko wtedy, gdy serwer na nią odpowie — Atlassian nie
dokumentuje, jak slug powstaje z nazwy, więc nie jest to zakładane. Gdy nie
znaleziono żadnego sluga, **Zatwierdź** nadal działa przez starszy zasób
zatwierdzania, który go nie potrzebuje; **Poproś o zmiany** mówi wtedy, że nie
znaleziono Twojego użytkownika, i trzeba to zrobić na serwerze.

**Scalanie.** Strona PR pyta serwer, czy pull request może zostać scalony, zanim
włączy **Scal**. Merge check, który odmawia (na przykład *Requires 2 approvals*),
jest pokazywany słowami serwera; odmowa, dla której serwer nie podaje powodu, jest
pokazywana jako taka, a **Scal** zostaje wyłączone w obu przypadkach.

![Pull request w Data Center, którego merge check wymaga jeszcze jednego zatwierdzenia, z wyłączonym Scal](../../screenshots/bitbucket-merge-blocked.webp)

Buildy, które serwer zgłasza jako *cancelled* lub *unknown*, są liczone pod tymi
nazwami na liście pull requestów, a nie jako pominięte.

Ograniczenia:

- **Tylko https i tylko adres.** Adres `http://` jest odrzucany, bo token szedłby
  przez sieć otwartym tekstem; podobnie nazwa użytkownika i hasło w adresie albo
  ścieżka, która nie jest ścieżką samego serwera (wklejony adres projektu,
  repozytorium lub REST). Adresy wewnętrzne i prywatne są w porządku.
- **Napisane według dokumentacji, nie na żywym serwerze.** Wywołania są zgodne z
  dokumentacją REST Bitbucket Data Center Atlassiana (dokumentacja 10.x i jej API
  `latest`). Starsze wydania Bitbucket Server i serwery z wtyczkami zmieniającymi
  te zasoby mogą zachowywać się inaczej. Czego serwer nie oferuje, jest po cichu
  pomijane — bez statusu buildów, bez merge checka — zamiast psuć stronę.
- **ssh pod inną nazwą hosta.** Aplikacja rozpoznaje zdalne ssh po własnej nazwie
  hosta serwera. Firma, która serwuje ssh pod inną nazwą (na przykład
  `git.acme.corp` obok `bitbucket.acme.corp`), ma push i fetch, ale nie pull
  requesty dla tych zdalnych; klonuj przez https albo ustaw zdalne na URL https,
  żeby mieć jedno i drugie.
- **Certyfikat firmowego CA** (lub samopodpisany) to znana luka. Git sprawdza go
  własnymi ustawieniami (`http.sslCAInfo`), więc push i fetch działają, gdy git mu
  ufa; własne wywołania API aplikacji ufają tylko certyfikatom dostarczonym z
  nią, więc pull requesty i status buildów mogą się nie wczytać z takim serwerem.
  Aplikacja nigdy nie proponuje pominięcia weryfikacji.
- **Nieobsługiwane:** domyślni recenzenci nie są dodawani, gdy pull request jest
  tworzony tutaj (dodaj ich na serwerze albo otwórz go w przeglądarce); nie można
  wycofać zatwierdzenia z aplikacji; przeglądarka klonowania i *Utwórz
  repozytorium* zostają przy bitbucket.org; linki do Jiry, zadania i stan
  „rozwiązany” wątków komentarzy nie są pokazywane; pozycje *Zobacz na GitHubie*
  w menu commita są tylko dla GitHuba.
- **Bitbucket Cloud się nie zmienia.** bitbucket.org zachowuje własny token nad
  listą i działa jak wcześniej.

## Forgejo

Ustaw adres instancji, zanim wpiszesz jej token. Zmiana adresu usuwa poprzednie logowanie.
Pole tokenu pozostaje zamknięte, dopóki adres nad nim nie jest prawidłowym adresem https, i mówi o tym
pod polem; co jest nie tak z adresem, widać na czerwono pod samym adresem.

![Adres Forgejo, który nie jest https, i pole tokenu pod nim mówiące, dlaczego jest zamknięte](../../screenshots/forgejo-address-needed.webp)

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

### Sprawdzanie tokenu

Każdy wpisany token — w karcie dostawcy albo w wierszu serwera (GitHub Enterprise
Server, samodzielnie zarządzany GitLab, Bitbucket Data Center) — jest sprawdzany
przez zapytanie hosta, do kogo należy. Odpowiedź jest jedną z trzech i każda
znaczy co innego:

| Co widzisz | Co się stało | Co zrobić |
|--------------|---------------|------------|
| Konto, z jego zdjęciem | Host przyjął token | Nic |
| **Czerwone** — *… odrzucił ten token* | Host odpowiedział i go odrzucił (401 lub 403): token jest błędny, wygasł albo brakuje mu potrzebnego zakresu | Utwórz nowy token i wklej go w miejsce starego |
| **Bursztynowe** — *Nie udało się teraz połączyć z …, aby sprawdzić ten token* | Brak werdyktu: offline, zawiódł DNS, TLS albo proxy, zapytanie przekroczyło czas, serwer odpowiedział 5xx albo host ograniczył częstotliwość sprawdzeń | **Ponów**, gdy sieć lub serwer wrócą |

![Bursztynowa notka, gdy nie udało się połączyć z serwerem, aby sprawdzić token](../../screenshots/token-check-unreachable.webp)

**Odrzucony token zostaje zapisany.** Sprawdzenie nigdy nie usuwa tego, co
wpisałeś: token może zostać odrzucony z przemijającego powodu (sesja SSO do
ponownej autoryzacji, zakres dodany na hoście minutę później), a jego usunięcie
straciłoby token na dobre. Dopóki go nie zastąpisz, wszystko, co go używa —
fetch, push, lista pull requestów — zawodzi tak samo. Bursztynowa notka nie mówi
nic o tokenie; może on być całkiem w porządku.

Ograniczenia: sprawdzenie czyta tylko konto (a tam, gdzie host to oferuje, jego
organizacje). Token, który się loguje, ale brakuje mu zakresu potrzebnego
późniejszej akcji — utworzeniu pull requesta, odczytowi CI — wychodzi na jaw
dopiero przy tej akcji. GitHub odpowiada na limit zapytań także kodem 403;
aplikacja odróżnia go od odmowy po nagłówkach limitu GitHuba, więc limit bez nich
zostałby odczytany jako odmowa.

API dostawcy — pull requesty, issues, CI — oraz fetch, pull i push samego gita
przez https używają tokenu lub powiązanego konta profilu: profilu, z którym
repozytorium jest [związane](profiles.md#per-repository-binding), a w przeciwnym
razie aktywnego. Akcje hostingu repozytorium zawsze działają jako jego związany
profil, niezależnie od tego, który profil jest aktywny. Dane logowania
docierają do gita tylko dla tego jednego polecenia, ograniczone do hosta
zdalnego repozytorium, i nigdy nie trafiają do `.git/config`. Profil bez
żadnego z nich zostawia gita z jego własnym credential helperem. Azure DevOps,
GitLab i Bitbucket wiążą się przez credential helper gita — Git Credential
Manager przechowuje kilka kont na dostawcę — albo używają tokenu na profil.
Powiązanie wskazuje jedno konto na dostawcę, więc organizacje wymagające
różnych kont potrzebują osobnych profili.

**Zobacz też:** [Gałęzie w stosie](stacks.md) · [Funkcje AI](ai.md)
