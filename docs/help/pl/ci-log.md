---
title: Log CI
category: Synchronizacja i wiele repozytoriów
order: 59.5
summary: Cały log jednego joba CI na osobnej stronie — kroki obok, wyszukiwanie, pierwszy błąd o jedno kliknięcie, tylko błędy i ostrzeżenia, i trwający job śledzony na bieżąco.
keywords: log ci log joba log builda log actions log pipeline'u trace wyjście konsoli szukaj błędy ostrzeżenia śledź koniec pobierz kroki pierwszy błąd ci log job log build log console output search errors warnings follow tail download steps first error github gitlab azure forgejo
source: 8f95397c0201541430945b58647d031fba3ba779
---

# Log CI

Log joba, który się nie powiódł, to miejsce, gdzie jest odpowiedź, a często ma
dziesiątki tysięcy wierszy — błąd gdzieś pod koniec, pod szumem instalowania
zależności. Strona **Log CI** czyta cały log i prowadzi cię do części, która
się liczy: kroki joba obok, ten nieudany oznaczony, skok do pierwszego błędu,
wyszukiwanie, które liczy trafienia, i przełącznik, który ukrywa wszystko poza
błędami i ostrzeżeniami.

![Strona Log CI: kroki joba po lewej z oznaczonym nieudanym, pasek z wyszukiwaniem, pierwszym błędem i przełącznikiem samych błędów, oraz log przewinięty do błędu](../../screenshots/ci-log.webp)

## Otwieranie

Z [Uruchomień CI](ci-runs.md): otwórz uruchomienie i naciśnij **Zobacz log** przy
jobie albo **zobacz ten krok w logu** obok jednego z jego kroków, żeby trafić
na ten krok. Log otwiera się na własnej stronie, na karcie repozytorium, obok
strony z uruchomieniami — lista pozostaje lekka, gdy czytasz, a każdy job, który
otworzysz, ma swoją stronę.

Otwiera się tam, gdzie najpewniej chcesz być: na kroku, o który prosiłeś, w
przeciwnym razie na pierwszym błędzie nieudanego kroku, a jeśli job wciąż
trwa — na końcu.

## Co pokazuje strona

| Część | Co to jest |
|---|---|
| **Nagłówek** | Job, jego stan i czas, oraz uruchomienie, do którego należy: tytuł, workflow i numer, gałąź, commit (kliknij, by skopiować) i pull request (kliknij, by otworzyć). **Uruchom ponownie to, co się nie powiodło**, **Anuluj uruchomienie**, gdy trwa, **Pobierz log** i **Otwórz w przeglądarce** |
| **Kroki** | Kroki joba z ich stanem i czasem. Kliknij krok, by przejść tam, gdzie zaczyna się w logu; nieudany jest oznaczony na czerwono. Pominięty krok nic nie zapisał i nie da się go kliknąć. Na hoście bez kroków (GitLab) kolumna wymienia sekcje, które oznacza sam log, jeśli są |
| **Wyszukiwanie** | Każde wystąpienie, bez względu na wielkość liter, z *N z M*; ↑ ↓, Enter i Shift+Enter przechodzą po nich |
| **Pierwszy błąd · wiersz N** | Pierwszy wiersz z błędem nieudanego kroku — albo całego logu, gdy żaden krok nie zakończył się niepowodzeniem |
| **Tylko wiersze z błędami i ostrzeżeniami** | Ukrywa wszystkie inne wiersze, zachowując ich numery, żebyś czytał błędy jeden po drugim |
| **Zawijaj wiersze** | Długie wiersze się zawijają zamiast przewijać na boki |
| **Kopiuj krok** | Tekst kroku, który czytasz — bez kolorów — do schowka. Bez kroków kopiuje cały log |
| **Stopka** | Ile wierszy i jaki rozmiar, oraz klawisze |

Błędy i ostrzeżenia są odczytywane z tekstu: własne `##[error]` i `##[warning]`
runnera, nieudane testy (vitest, jest, pytest), wiersze `Error:` i
`SomethingError:`, błędy kompilatora (`error TS…`), `npm ERR!`, `fatal:`; a jako
ostrzeżenia `warning:`, `WARN`, `⚠` i komunikaty o przestarzałych elementach.

### Klawisze

Działają, gdy strona logu ma fokus — nigdzie indziej.

| Klawisz | Robi |
|---|---|
| **Ctrl+F** (⌘F) | Szukaj w logu |
| **F3** / **Shift+F3** | Następne / poprzednie trafienie |
| **E** | Następny wiersz z błędem od miejsca, w którym jesteś; wraca na początek |

## Job, który wciąż trwa

Strona prosi o nowe wiersze co pięć sekund, dopóki okno jest widoczne. **Śledź
koniec** trzyma najnowszy wiersz w widoku. Przewiń w górę, żeby czytać, a strona
przestaje skakać: przycisk **Nowe wiersze: N · przejdź na koniec** liczy, co
przyszło w międzyczasie, i zabiera cię z powrotem. Gdy sam dojdziesz do końca,
śledzenie włącza się znowu.

![Log trwającego joba: trwający krok w kolumnie, Śledź koniec wyłączone po przewinięciu w górę i plakietka licząca nowe wiersze](../../screenshots/ci-log-running.webp)

Na Azure DevOps pobierane są tylko nowe wiersze. GitHub, GitLab i Forgejo
potrafią oddać tylko cały log, więc jest pobierany ponownie — ale czytane są
tylko nowe wiersze, a rysowane tylko widoczne.

## Dlaczego pozostaje szybka

Rysowane są tylko wiersze na ekranie, a kolory każdego wiersza są wyliczane
przy jego rysowaniu — nigdy dla całego logu. Log z 50 000 wierszy otwiera się,
przewija, przeszukuje i zamyka jak krótki. Wcześniej log otwierał się w liście
uruchomień, przerysowywanej co sekundę, gdy uruchomienie postępowało; duży log
w tym miejscu mógł zamrozić aplikację.

## Ograniczenia

- **GitHub i Forgejo udostępniają log joba dopiero po jego zakończeniu.** Gdy
  taki job trwa, strona pokazuje postęp jego kroków i mówi, że log nie jest
  jeszcze dostępny; wczytuje go, gdy tylko host go poda.
- **Do 64 MB logu.** Job, który wypisał więcej, pokazuje ostatnie 64 MB i mówi
  o tym w stopce — błąd jest na końcu.
- **Kolory są wyliczane dla każdego wiersza osobno.** Kolor, który narzędzie
  otworzyło w jednym wierszu, a zamknęło w innym, widać tylko w pierwszym;
  prawie każdy runner resetuje każdy wiersz, więc rzadko to widać.
- **Kroki są dopasowywane do logu po znacznikach runnera.** GitHub wypisuje
  polecenie każdego kroku, a nie jego nazwę, więc kroki biorą te otwarcia po
  kolei; nietypowy workflow (akcja złożona z własnymi grupami) może je przesunąć.
  Azure wypisuje nazwę zadania i dopasowuje dokładnie. GitLab nie zgłasza
  kroków.
- **Zawijanie zakłada tekst o stałej szerokości.** Wiersz pełen szerokich
  znaków (emoji, CJK) może zawinąć się nieco przed krawędzią.
- **Pobieranie zapisuje log tak, jak przysłał go host** — ze znacznikami czasu
  i kodami kolorów — jako `<job>.log`.

**Zobacz też:** [Uruchomienia CI](ci-runs.md) · [Hosting i pull requesty](hosting.md)
