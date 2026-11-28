---
title: Wiki repozytorium (AI)
category: AI
order: 81
summary: Wygenerowany przewodnik po bazie kodu, w którym każde twierdzenie cytuje plik.
keywords: wiki dokumentacja generowana baza kodu przegląd zależności architektura eksport docs documentation codebase overview dependencies anuluj w tle folder docs/wiki wybierz folder cancel background choose folder
---

# Wiki repozytorium

Wskaż mu repozytorium, a napisze krótkie wiki wyjaśniające bazę kodu.

## Karta repozytorium

- **Rozbicie na języki** według bajtów.
- **Stos technologiczny** — frameworki pokazane jako plakietki (Next, Angular,
  Electron, Tailwind, Django…).
- **Zależności** czytane prosto z twoich manifestów (`package.json`,
  `Cargo.toml`, `go.mod`, `pyproject.toml`, `pubspec.yaml`, `Gemfile`…)
  i pogrupowane według roli architektonicznej. Rusztowanie — stuby typów,
  loadery, wtyczki lintera — jest najpierw odfiltrowywane, a pojawić się mogą
  wyłącznie pakiety, które projekt naprawdę deklaruje.
- **Graf zależności modułów**, sparsowany ze źródeł (JS/TS, Python, Go, Rust,
  Dart, Ruby, C/C++, PHP) i rozwiązany względem plików samego repozytorium, więc
  import pakietu nigdy nie staje się fałszywą krawędzią.

## Pisane strony

GitHuttBr planuje kilka stron na podstawie plików, które repozytorium śledzi —
najpierw dokumentacja i manifesty, potem to, co najbardziej się kręci — i pisze
każdą stronę z plików, które ona obejmuje.

**Każde stwierdzenie cytuje plik, z którego wyszło**, a twierdzenie, którego
żaden plik nie potwierdza, zostaje odrzucone, a nie opublikowane. Strony są
pisane równolegle i zapisywane za jednym zamachem, więc nieudany przebieg nigdy
nie zastępuje dobrego wiki. Aplikacja mówi ci, gdy wiki zostało napisane na
starszym commicie.

## Generowanie w tle

Pisanie wiki chwilę trwa — jedno wywołanie modelu na stronę. Przebieg należy do
aplikacji, nie do strony: przejdź z wiki do innej karty lub repozytorium, a on
trwa dalej. Wróć, a strona pokaże, na jakim jest etapie (*Planowanie stron…*, a
potem każda strona, gdy jest gotowa), z wyłączonym **Wygeneruj**, więc drugie
kliknięcie nie uruchomi drugiego, konkurencyjnego przebiegu. Powiadomienie *Wiki
wygenerowane* dotrze, gdziekolwiek jesteś.

**Anuluj** go zatrzymuje. Nic nie przepada: poprzednie wiki jest zastępowane
dopiero, gdy wszystkie strony są napisane, więc anulowany przebieg zostawia je
dokładnie takim, jakie było. Anulowanie kończy trwające żądanie — wywołanie HTTP
albo proces CLI w przypadku konta CLI — ale dostawca nadal może naliczyć opłatę
za tokeny, które już wyprodukował.

Zamknięcie okna anuluje przebieg, który to okno uruchomiło.

## Edycja strony

Model trafia z większością strony, a myli się gdzie indziej, albo pomija to, co
wie tylko zespół. Ołówek nad stroną otwiera jej Markdown na miejscu, w tym samym
edytorze co komentarz do pull requesta: **⌘/Ctrl+Enter** zapisuje, **Esc**
anuluje i najpierw pyta, jeśli coś zmieniłeś. Otwarta edycja przetrwa
przełączenie karty.

Edycja zapisuje się tam, gdzie żyje wiki: w kopii na tym komputerze albo — dla
wiki odczytanej z folderu repozytorium — wprost w pliku tej strony, który
pojawia się wtedy wśród zmian do commitu. Strona dostaje oznaczenie
*edytowana*, a lista **Źródeł** jest odczytywana z tego, co napisałeś: usunięte
twierdzenie zabiera ze sobą swój cytat.

Ograniczenia: edycja czeka, gdy wiki jest generowana, a **Wygeneruj ponownie**
pisze każdą stronę od nowa na podstawie kodu — najpierw pyta, gdy są strony
edytowane lub otwarta edycja, bo te zmiany nie zostają zachowane. Wyeksportuj
wcześniej, jeśli chcesz je zachować w repozytorium.

## Eksport

**Eksportuj** zapisuje całość do `docs/wiki/` jako powiązany Markdown — więc da
się to zacommitować, zrecenzować w PR-ze i przeczytać na twoim hostingu.
Podpowiedź podaje folder, do którego trafia zapis.

Ikona folderu obok wybiera **inny folder** dla tego repozytorium — dowolny
folder w jego wnętrzu poza katalogiem głównym (gdzie `README.md` z eksportu
zastąpiłby własny plik projektu) i `.git`. Ponowne wybranie `docs/wiki`
przywraca domyślny.

### Wiki, które już jest w repozytorium

Gdy ta maszyna nie ma własnego wiki dla repozytorium — zostało wygenerowane na
maszynie kogoś z zespołu albo przed ponowną instalacją — strona czyta zamiast
tego to z folderu wiki i o tym mówi. Jest oceniane według zapisanego w nim
commita: aktualne na tym commicie, w tyle po nim.

Czego wiki odczytane z folderu mieć nie może: modelu, który je napisał, ani
niczego z eksportu zrobionego, zanim ta wersja zaczęła zapisywać w nim stos
technologiczny i rodzaje stron — takie strony wyglądają jak zwykłe moduły, bez
karty stosu. Strona edytowana ręcznie pokazuje się jako edytowana, ale jej lista
**Źródła** zachowuje tylko linie wciąż zapisane tak, jak zapisuje je eksport.
**Wygeneruj ponownie** pisze świeże wiki, przechowywane na tej maszynie, które
od tej pory ma pierwszeństwo.

**Usuń** na wiki odczytanym z folderu usuwa je z repozytorium, więc najpierw
pyta. Usuwa tylko pliki, które zapisał eksport — noszą jego notkę *Generated by*
— a resztę folderu zostawia. Zacommitowane pliki wrócą z gitem; niezacommitowane
nie.

Pliki wyglądające na sekrety nigdy nie są wysyłane.

**Zobacz też:** [Funkcje AI](ai.md)
