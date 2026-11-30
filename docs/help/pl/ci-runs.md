---
title: Uruchomienia CI
category: Synchronizacja i wiele repozytoriów
order: 59
summary: Śledź GitHub Actions, potoki GitLaba, Azure Pipelines i Forgejo Actions w aplikacji — uruchomienia po lewej, po prawej joby wybranego uruchomienia i jego log krok po kroku, z ponownym uruchomieniem, anulowaniem i uruchamianiem workflowu.
keywords: uruchomienia ci ci runs actions workflow pipeline potok build github actions gitlab pipelines azure pipelines forgejo actions joby kroki steps logi log ci log joba log builda trace konsola szukaj błędy ostrzeżenia śledzenie na żywo live tail surowy log raw logs pobierz kod wyjścia exit code uruchom ponownie rerun re-run anuluj cancel dispatch uruchom workflow workflow_dispatch plakietka badge status graf
source: 1c90467284add1a1d2fd0673fa3e0f9db4088745
---

# Uruchomienia CI

Zrobiłeś push i teraz czekasz: przełączasz się do przeglądarki, szukasz
repozytorium, otwierasz Actions, szukasz swojego uruchomienia, otwierasz job,
który zrobił się czerwony, przewijasz na koniec logu długiego na dziesiątki
tysięcy wierszy. **Uruchomienia CI** stawiają tę pętlę obok kodu, na jednej
stronie: po lewej uruchomienia z remote, najnowsze na górze; po prawej
uruchomienie, które wybrałeś, jego joby i log tego, który się nie powiódł —
otwarty na kroku, który zawiódł, z testem, który wymienia, o jedno kliknięcie od
edytora. Przyciski do ponownego uruchomienia lub zatrzymania są w nagłówku
uruchomienia.

Strona rozmawia z własnym API hosta, tokenem, który już dałeś GitHuttBr. Nic nie
działa na twoim komputerze — do tego zobacz [Lokalne CI](local-ci.md).

![Strona Uruchomienia CI: pasek filtrów, karty workflowów i uruchomienia po lewej z zaznaczonym nieudanym, jego joby jako pasek i log nieudanego joba z kartą nieudanego kroku otwartą na błędzie](../../screenshots/ci-runs.webp)

## Otwieranie

**Narzędzia → Uruchomienia CI…** albo *Uruchomienia CI* w palecie poleceń (⌘K).
Strona jedzie na karcie repozytorium, jak wiki i statystyki, i czyta remote o
nazwie `origin` — albo pierwszy remote, gdy nie ma `origin`.

Otwiera się na najnowszym nieudanym uruchomieniu, na jego nieudanym jobie, z
nieudanym krokiem otwartym na pierwszym błędzie — to, który test się zepsuł, jest
tym, po co przyszedłeś. Bez porażek otwiera się na najnowszym uruchomieniu.

## Pasek i lista

| Część | Co to jest |
|---|---|
| **Filtr** | Zawęża uruchomienia po tytule commita, SHA, workflowie, gałęzi, autorze lub zdarzeniu; `#147` znajduje uruchomienie 147. **×** lub Esc go czyści |
| **Wszystkie · W toku · Sukces · Błąd · Anulowane** | Tylko uruchomienia w tym stanie |
| **Gałąź** | Uruchomienia jednej gałęzi. Ten filtr pyta hosta, więc znajduje uruchomienia tej gałęzi starsze niż ostatnie 50 z remote |
| **Workflow · Zdarzenie** | Tylko uruchomienia jednego workflowu albo tylko te, które zaczął push, pull request, harmonogram lub ręczne uruchomienie |
| **Uruchom workflow** | Uruchamia workflow na gałęzi lub tagu — zobacz niżej |
| **Workflowy** | Na górze listy jedna karta na workflow: jego odsetek sukcesów z ostatnich 10 zakończonych uruchomień (zielony od 90 %, bursztynowy od 70 %, czerwony poniżej), te uruchomienia jako kolorowe kwadraty — najnowsze po prawej —, średni czas i najwolniejszy job albo to, jak poszło ostatnie uruchomienie. Kliknij kartę, by ustawić filtr Workflow, jeszcze raz, by go zdjąć. Sekcja zwija się przez swój nagłówek |
| **Wyczyść filtry** | Nad listą, dopóki jakiś filtr jest włączony |
| **Karta uruchomienia** | Jego stan, workflow i numer uruchomienia, ile trwało (trwające liczy w górę); tytuł commita; gałąź, krótki SHA — kliknij, by skopiować cały — i jedna kropka na job, w kolorze jego wyniku (trwający job pulsuje kolorem akcentu, oczekujący jest szary); kto je uruchomił, co je uruchomiło (z numerem pull requesta, gdy jest) i jak dawno |

↑ i ↓ przechodzą po liście. Karta rysuje kropki jobów, gdy strona przeczyta jej
joby: karty na ekranie są czytane, gdy wjeżdżają w widok, zakończone
uruchomienie raz.

## Wybrane uruchomienie

| Część | Co to jest |
|---|---|
| **Nagłówek** | Workflow, numer uruchomienia i stan; tytuł commita; gałąź, commit — 12 znaków, kliknij, by skopiować —, kto je uruchomił, co je uruchomiło, pull request (kliknij, by otworzyć jego stronę), ile trwało i kiedy. W trakcie: *W toku · krok 3 z 5* i pasek postępu — krok to krok trwającego joba; na hoście bez kroków (GitLab, Forgejo) liczy joby |
| **Anuluj uruchomienie** | Gdy czeka w kolejce lub trwa. Najpierw pyta: trwające joby zostają przerwane, a ich praca przepada |
| **Uruchom ponownie nieudane joby** | Gdy się nie powiodło lub zostało anulowane: ponownie biegną tylko joby, które nie przeszły |
| **Uruchom wszystko ponownie** | Gdy się zakończyło, na hostach, które na to pozwalają: każdy job biegnie ponownie |
| **Pokaż commit** | Commit w grafie repozytorium, zaznaczony. Commit, którego ten klon jeszcze nie pobrał, mówi to zamiast tego |
| **Joby potoku** | Joby uruchomienia po kolei, jako pasek — stan, nazwa, etap tam, gdzie host ma etapy (GitLab, Azure), czas. Kliknij jeden, by czytać jego log. Maszyna, która wykonała wybrany job, jest po prawej, gdy host to podaje |

Wybrane uruchomienie otwiera się na najbardziej wymownym jobie: pierwszym
nieudanym, inaczej trwającym, inaczej ostatnim.

## Log

Log wybranego joba leży pod paskiem, w **krokach** joba — jeden nagłówek na
krok z jego stanem, czasem i, dla kroku, który zawiódł, kodem wyjścia, który
zgłosił (*Kod wyjścia 1*). Kliknij nagłówek, by otworzyć lub zamknąć krok.
Nieudany krok, trwający i ostatni otwierają się same. Na hoście bez kroków
(GitLab) nagłówkami są sekcje, które oznacza sam log, jeśli są.

Każdy krok to osobna karta, nieudany z czerwoną krawędzią. Jego wiersze są
numerowane od 1 — tak jak numeruje je strona hosta — obok czasu, który runner
przybił każdemu, z dokładnością do milisekundy. Wiersze błędów mają czerwony
odcień i czerwoną krawędź, ostrzeżenia bursztynowy, polecenia wykonane przez
krok są pogrubione. **Surowy log** pokazuje cały log płasko, bez kroków,
numerowany od pierwszego wiersza.

| Na pasku narzędzi | Robi |
|---|---|
| **Szukaj w logu** | Każde wystąpienie, bez względu na wielkość liter, z *N z M*; ↑ ↓, Enter i Shift+Enter po nich przechodzą. Trafienie w zamkniętym kroku go otwiera, a każdy nagłówek kroku liczy trafienia w środku |
| **Pierwszy błąd · wiersz N** | Pierwszy wiersz błędu nieudanego kroku — albo całego logu, gdy żaden krok nie zawiódł. Bez błędów w logu to tylko wyszarzona ikona |
| **Tylko wiersze z błędami i ostrzeżeniami** | Ukrywa każdy inny wiersz — w każdym otwartym kroku albo w całym logu, gdy jest surowy — zachowując ich numery i nagłówki kroków |
| **Zawijaj wiersze** | Długie wiersze się zawijają, zamiast przewijać w bok |
| **Kopiuj krok** | Krok, który czytasz, jako tekst bez kolorów — albo cały log (**Kopiuj log**), gdy jest surowy lub nie ma kroków |
| **Pobierz log** | Log tak, jak przysłał go host, ze znacznikami czasu i kodami kolorów, jako `<job>.log` |
| **Śledzenie na żywo** | Gdy job trwa: trzyma najnowszy wiersz w widoku |
| **Surowy log** | Cały log, bez kroków |

W wąskim oknie pasek narzędzi zachowuje każde narzędzie: *Pierwszy błąd* kurczy
się do ikony, potem *Śledzenie na żywo* i *Surowy log* do swoich — podpowiedzi
nadal je nazywają. Strona joba na witrynie hosta jest o jedno kliknięcie, w
nagłówku uruchomienia.

Gdy log nieudanego joba wymienia nieudane testy (Vitest, Jest, pytest), są
wypisane nad krokami: test, pierwszy wiersz błędu i **ścieżka:wiersz** — kliknij
tam albo *Otwórz w edytorze*, by wylądować w tym wierszu. To samo odczytanie co
w [zakładce Checki](hosting.md#zakładka-checki) pull requesta.

Błędy i ostrzeżenia są odczytywane z tekstu: własne `##[error]` i `##[warning]`
runnera, nieudane testy, wiersze `Error:` i `SomethingError:`, błędy kompilatora
(`error TS…`), `npm ERR!`, `fatal:`; oraz `warning:`, `WARN`, `⚠` i komunikaty
o przestarzałości jako ostrzeżenia.

### Klawisze

Działają, gdy log ma fokus — nigdzie indziej.

| Klawisz | Robi |
|---|---|
| **Ctrl+F** (⌘F) | Szukaj w logu |
| **F3** / **Shift+F3** | Następne / poprzednie trafienie |
| **E** | Następny wiersz błędu od miejsca, w którym jesteś; wraca na górę |

### Job, który wciąż trwa

![Wybrane trwające uruchomienie: jego joby przesuwające się na pasku i log trwającego joba z włączonym Śledzeniem na żywo](../../screenshots/ci-runs-live.webp)

Log prosi o nowe wiersze co pięć sekund, dopóki okno jest widoczne, a jego kroki
przesuwają się razem z nim. **Śledzenie na żywo** trzyma najnowszy wiersz w
widoku i trwający krok otwarty. Przewiń w górę, by czytać, a się zatrzyma:
przycisk **Nowe wiersze: N · przejdź na koniec** liczy, co w międzyczasie
przyszło, i zabiera cię z powrotem. Dojście do końca samemu włącza je znowu.

W Azure DevOps prosimy tylko o nowe wiersze. GitHub, GitLab i Forgejo umieją
wydać tylko cały log, więc jest pobierany ponownie — ale czytane są tylko nowe
wiersze i rysowane tylko widoczne.

### Dlaczego to pozostaje szybkie

Rysowane są tylko wiersze na ekranie, a kolory każdego wiersza są wyliczane w
chwili rysowania — nigdy dla całego logu. Nagłówek kroku to wiersz jak każdy
inny, więc zamknięcie kroku z 40 000 wierszy kosztuje jeden wiersz, a otwarcie
jeden ekran. Log z 50 000 wierszy otwiera się, przewija, przeszukuje i zamyka jak
krótki. Nic w logu nie chodzi według zegara: jedyne, co tyka co sekundę, to
czasy trwania tego, co wciąż trwa.

## Jak często pyta

Dopóki coś na stronie czeka lub trwa, lista pyta hosta ponownie co 15 sekund, a
z nią joby wybranego uruchomienia i trwających uruchomień w widoku. Gdy dwie
minuty odpowiedzi nie przynoszą nic nowego — uruchomienie czekające na przykład
na zatwierdzenie wdrożenia —, zwalnia do raz na minutę i przyspiesza znowu, gdy
tylko coś się ruszy. Lista, w której wszystko się zakończyło, nie pyta o nic,
dopóki nie naciśniesz odśwież, a gdy okno jest ukryte, nic nie jest pytane.

Uruchomienie, które host przysyła bez tytułu — każdy potok GitLaba, zaplanowany
build Azure — dostaje nazwę od tematu swojego commita, gdy commit jest w grafie,
odczytaną z twojego lokalnego repozytorium bez kosztu; inaczej od swojego
workflowu.

## Uruchom workflow

Wybierz workflow i gałąź lub tag — lista zawiera lokalne i zdalne gałęzie
repozytorium oraz jego tagi — i naciśnij **Uruchom workflow**; startuje, jakby
ten ref został wypchnięty, i pojawia się na liście kilka sekund później. Pyta
tylko o to, co przyjmuje API każdego hosta — workflow i ref.

Co pozwala każdy host:

| Host | Lista i joby | Kroki | Log | Wszystko ponownie | Nieudane ponownie | Anuluj | Uruchom |
|---|---|---|---|---|---|---|---|
| **GitHub** (i Enterprise Server) | ✓ | ✓ | ✓ gdy job się skończy | ✓ | ✓ | ✓ | ✓ — workflow potrzebuje wyzwalacza `workflow_dispatch` |
| **GitLab** (i self-managed) | ✓ — potoki, joby według etapów | — | ✓ | — | ✓ (*Retry*) | ✓ | ✓ — uruchamia `.gitlab-ci.yml` na refie |
| **Azure DevOps** | ✓ — buildy, joby według etapów | ✓ (zadania) | ✓ w trakcie | — | ✓ | ✓ | ✓ — dowolna definicja builda repozytorium |
| **Forgejo / Gitea** | ✓ na serwerach z API uruchomień Actions | ✓ | ✓ gdy job się skończy, jeśli serwer wydaje go tokenowi | — | — | — | — |
| **Bitbucket** | — | | | | | | |

## Plakietki w grafie

To samo CI pojawia się jako mała plakietka obok każdego commita w grafie: zielona,
czerwona albo zegar, gdy trwa. Najedź na nią, by zobaczyć joby; kliknij, by otworzyć
stronę hostingu. Plakietki pochodzą z:

| Hosting | Źródło |
|---|---|
| GitHub | Check runs commita — każde CI, które raportuje do GitHuba, nie tylko Actions |
| GitLab | Statusy commita, które obejmują każdy job potoku. Ręczny job (na przykład wdrożenie) nie zostawia plakietki zawieszonej na zegarze |
| Azure DevOps | 100 najnowszych buildów repozytorium, dopasowanych po commicie |
| Forgejo / Gitea | Łączny status commita — Forgejo Actions i każde zewnętrzne CI |
| Bitbucket Data Center | Statusy buildów commita |

Każda odpowiedź jest zapamiętywana — także „tu nie ma CI” — a o commit pyta się
ponownie tylko wtedy, gdy jego odpowiedź mogła się zmienić: co 45 sekund, dopóki
trwa, co 10 minut, gdy się skończył, i coraz rzadziej w przypadku commita, który
nigdy nie miał CI. Dzięki temu ruchliwy graf mieści się w godzinowym limicie
hostingu.

## Ograniczenia

- **Trzy świadome wybory.** Nieudane testy są wypisane nad krokami, bo plik i
  wiersz o jedno kliknięcie od edytora to powód, dla którego otwiera się nieudane
  uruchomienie. *Pierwszy błąd*, tylko błędy, zawijanie, kopiowanie i *Pobierz
  log* siedzą na pasku narzędzi logu obok wyszukiwania. *Uruchom workflow* pyta
  tylko o workflow i ref: system runnera czy przełącznik cache nie jest
  parametrem, który przyjmuje dispatch każdego hosta — workflow, który go chce,
  deklaruje go jako wejście, u hosta.
- **Karty workflowów znają tylko uruchomienia, które strona wypisała** — ostatnie
  50, z bieżącego filtra gałęzi — i podają najwolniejszy job, gdy strona przeczyta
  joby jakiegoś zakończonego uruchomienia.
- **Lista zawiera ostatnie 50 uruchomień.** Filtry stanu, workflowu i zdarzenia
  je zawężają; tylko filtr gałęzi prosi hosta o więcej.
- **GitHub i Forgejo wydają log joba dopiero po jego zakończeniu.** Gdy taki job
  trwa, jego kroki przesuwają się w nagłówkach logu, a strona mówi, że log nie
  jest jeszcze dostępny; wczytuje się, gdy tylko host go poda.
- **Do 64 MB logu.** Job, który wypisał więcej, pokazuje ostatnie 64 MB i mówi o
  tym nad logiem — błąd jest na końcu.
- **Kroki są dopasowywane do logu po znacznikach runnera.** GitHub wypisuje
  polecenie każdego kroku, nie jego nazwę, więc kroki biorą te otwarcia po
  kolei; nietypowy workflow (akcja złożona z własnymi grupami) może je przesunąć.
  Azure wypisuje nazwę zadania i dopasowuje dokładnie. GitLab nie zgłasza kroków.
- **Kod wyjścia jest odczytywany z wierszy błędów kroku** („exit code 1”,
  „exited with code '1'”). Krok, który zawiódł, nie wypisując go, pokazuje
  zamiast tego *Błąd*.
- **Nieudany test jest odczytywany z tekstu logu.** Rozpoznawane są Vitest, Jest
  i pytest; każdy inny runner, błąd builda albo ucięty log pokazuje sam log.
  Ścieżki, którą runner zapisał poza checkoutem, nie da się otworzyć.
- **Kolory są wyliczane dla każdego wiersza osobno.** Kolor, który narzędzie
  otworzyło w jednym wierszu, a zamknęło w innym, widać tylko w pierwszym; prawie
  każdy runner resetuje każdy wiersz, więc rzadko to widać.
- **Zawijanie zakłada tekst o stałej szerokości.** Wiersz pełen szerokich znaków
  (emoji, CJK) może się zawinąć trochę przed krawędzią. Bez zawijania długie
  wiersze przewijają się w bok, a nagłówki kroków zostają na miejscu.
- **Numery PR zależą od tego, co mówi host.** GitHub podaje pull request tylko
  dla uruchomień z tego samego repozytorium, nie z forka; GitLab podaje go dla
  potoków merge requestów, a Azure dla buildów PR. Uruchomienia Forgejo nie mają
  linku.
- **Nazwa runnera pochodzi od hosta** — runner GitHuba, opis runnera GitLaba,
  agent Azure. Serwery Forgejo, które jej nie zgłaszają, nie pokazują żadnej.
- **Token potrzebuje dostępu do CI.** Szczegółowy token GitHuba potrzebuje *Actions:
  read*, by wymieniać, i *Actions: write*, by ponawiać, anulować lub uruchamiać;
  klasyczny potrzebuje `repo`. Token GitLaba potrzebuje `read_api`, by wymieniać, i
  `api` dla przycisków. Token Azure potrzebuje *Build: read* (oraz *Build: read &
  execute* dla przycisków); bez tego strona i plakietki pozostają puste zamiast
  zgłaszać błąd.
- **Plakietki Azure sięgają tylko 100 buildów wstecz.** Starszy commit nie ma
  plakietki, choć strona uruchomień CI nadal wymienia jego build.
- **Ponowienie w Azure to „ponów nieudane”.** Działa na potokach YAML z etapami;
  klasyczny potok może odmówić, a strona pokazuje odpowiedź hostingu.
- **Uruchomienie workflowu nie pyta o jego dane wejściowe.** Workflow GitHuba lub
  potok GitLaba z wymaganymi danymi wejściowymi bez wartości domyślnej zostanie
  odrzucony przez hosting, z jego własnym komunikatem.
- **Forgejo jest tylko do odczytu i tylko na nowych serwerach.** Starsze serwery
  Forgejo i Gitea nie mają API do wymieniania uruchomień; strona mówi, że hosting nie
  jest obsługiwany, a plakietki w grafie nadal działają dzięki statusom commitów.
  Repozytorium, którego token nie widzi, pojawia się jako błąd dostępu, nie jako
  „nieobsługiwane”.
- **Bitbucket nie ma strony uruchomień.** W Data Center CI to zewnętrzny system
  (Jenkins, Bamboo…), który zgłasza tylko status — ten status to plakietka w grafie.
  Pipelines na bitbucket.org nie są obsługiwane.
- **Jeden remote.** Strona czyta `origin`; uruchomienia na innym remote forka nie są
  wymieniane.

**Zobacz też:** [Lokalne CI](local-ci.md) · [Hosting i pull requesty](hosting.md)
