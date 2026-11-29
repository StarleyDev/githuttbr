---
title: Sprawdzenie środowiska
category: Zacznij tutaj
order: 6
summary: Na czym GitHuttBr polega poza własną instalacją — git, LFS, natywny terminal, credential helper gita, GitHub CLI i obserwowanie plików — sprawdzone w jednym miejscu.
keywords: nie znaleziono gita spawn git ENOENT instalacja gita windows winget środowisko environment doktor diagnostyka sprawdzenie git wersja lfs node-pty terminal podstawowa powłoka credential helper store gh github cli scopes workflow inotify max_user_watches
source: d45b33690e6b180682456ffe9692a40c623d7064
---

# Sprawdzenie środowiska

Niektóre awarie w ogóle nie dotyczą repozytorium. Pochodzą z maszyny: git zbyt
stary na logowanie przez profil, terminal, który po cichu przeszedł w tryb
podstawowy, logowanie GitHub CLI, które nie może pushować plików workflow. Każda
z nich wychodzi później jako niejasny błąd, w środku czegoś innego.
**Ustawienia → Środowisko** (także *Settings: Environment* w palecie poleceń)
sprawdza je zawczasu.

[Doktor repozytorium](repo-settings.md) odpowiada na inne pytanie: czy *to
repozytorium* da się tu zbudować, według tego, czego wymaga jego `.githuttbr.json`.
Sprawdzenie środowiska dotyczy samej aplikacji i jest takie samo dla każdego
repozytorium.

![Sprawdzenia środowiska w Ustawieniach](../../screenshots/settings-environment.webp)

## Gdy brakuje gita

GitHuttBr korzysta z gita zainstalowanego na twoim komputerze i nie ma własnego.
Bez gita w `PATH` każda akcja kończy się błędem, a surowy komunikat,
`spawn git ENOENT`, nie mówi dlaczego. Dlatego aplikacja sprawdza gita przy każdym
uruchomieniu. Gdy go nie znajdzie, mówi o tym czerwony pasek u góry okna. Podaje
polecenie instalacji tam, gdzie platforma ma oczywiste
(`winget install --id Git.Git -e` w Windows, `xcode-select --install` w macOS),
przycisk **Pobierz Git**, który otwiera stronę pobierania gita, i **Środowisko**,
który otwiera tę stronę. Błąd, który mimo to trafi do powiadomienia, jest
wyjaśniany tak samo.

![Pasek u góry, gdy nie znaleziono gita, w Windows](../../screenshots/git-missing.webp)

Repozytorium, którego folder zniknął — przeniesiony, przemianowany, usunięty albo
na niepodłączonym dysku — kończy się tym samym surowym błędem. GitHuttBr najpierw
sprawdza folder i mówi właśnie to, żeby nikt nie instalował gita od nowa z powodu
brakującego folderu.

W Windows najczęstsze przyczyny to:

- Git for Windows nigdy nie został zainstalowany. GitHub Desktop na przykład używa
  prywatnej kopii gita, której inne programy nie widzą.
- W instalatorze wybrano *Use Git from Git Bash only*. GitHuttBr i tak znajdzie
  gita w jego folderze instalacji (niżej), ale inne programy nie. Aby to naprawić,
  uruchom instalator ponownie i wybierz opcję, która udostępnia gita w wierszu
  poleceń także programom innych firm (*Git from the command line and also from
  3rd-party software*).
- Git został zainstalowany, gdy GitHuttBr był już otwarty.

Program w Windows zachowuje `PATH`, z którym wystartował. Dlatego po instalacji
gita kliknij **Sprawdź ponownie** na pasku — bez restartu. GitHuttBr odczytuje
bieżący `PATH` z rejestru i zagląda też do folderów, których używają instalatory
Gita (`Program Files\Git\cmd`, `AppData\Local\Programs\Git\cmd`, `shims` Scoopa),
co obejmuje też instalację *Git Bash only*. Gdy git się znajdzie, otwarte
repozytoria wczytują się ponownie. Jeśli w międzyczasie jakaś akcja nie powiedzie
się z powodu braku gita, aplikacja sama wykonuje to samo wyszukiwanie: odczyt
powtarza raz, a zapis zostawia tobie do ponownego uruchomienia.

W macOS i Linuksie **Sprawdź ponownie** znajduje gita tylko w folderze, który był
w `PATH` już przy starcie — tam umieszczają go Homebrew i systemowy menedżer
pakietów. W każdym innym przypadku uruchom aplikację ponownie. Wpisz `where git`
(Windows) lub `command -v git` (macOS, Linux) w nowym terminalu, żeby zobaczyć,
którego gita znajduje system.

## Co sprawdza

| Wiersz | Zielony oznacza | Żółty lub czerwony oznacza |
|--------|-----------------|----------------------------|
| **Git** | git 2.31 lub nowszy jest w `PATH` | Starszy niż 2.31: konto [profilu](profiles.md) nie może się zalogować do fetch i push. Brak: nic nie działa, dopóki git nie zostanie zainstalowany |
| **Git LFS** | `git lfs` jest zainstalowany | Nie jest zainstalowany. Potrzebują go tylko repozytoria trzymające pliki w LFS |
| **Terminal** | Natywny terminal się wczytał | [Terminal](terminal.md) działa w trybie podstawowym: bez kolorów, bez zmiany rozmiaru, bez programów pełnoekranowych |
| **Credential helper** | git ma helper dla haseł HTTPS — globalnie lub dla wybranych hostów (to, co ustawia `gh auth setup-git`) | Brak helpera, więc git poza GitHuttBr pyta za każdym razem. Albo `store`, który trzyma je jawnym tekstem. Zobacz [Credential helper](credentials.md) |
| **GitHub CLI** | `gh` jest zalogowany ze scope `workflow` | Zalogowany bez niego: GitHub odrzuca każdy push zmieniający `.github/workflows` |
| **Obserwowanie plików** (Linux) | Limit inotify to co najmniej 65 536 | Niższy limit wyczerpuje się przy kilku dużych otwartych repozytoriach, a nowe foldery przestają odświeżać status |

Wiersz, który nie dotyczy, jest pomijany: GitHub CLI, gdy nie jest zainstalowany
lub zalogowany, oraz obserwowanie plików w macOS i Windows.

## Naprawianie tego, co znajdzie

Gdzie jest poprawka, wiersz pokazuje ją jako polecenie z przyciskiem kopiowania.
Na przykład `gh auth refresh -h github.com -s workflow` dodaje brakujący scope, a
linia `sysctl` podnosi limit inotify. **Strona nigdy niczego sama nie
uruchamia.** Niektóre poprawki wymagają `sudo` lub zmieniają globalną
konfigurację i to Ty powinieneś je przeczytać przed uruchomieniem. Potem naciśnij
**Sprawdź ponownie**.

## Ograniczenia

- Sprawdza to, co aplikacja widzi z własnego procesu. Profil powłoki, który
  zmienia `PATH` tylko w Twoim terminalu, może sprawić, że obie strony się
  rozjadą.
- Wiersz GitHub CLI odzwierciedla własne logowanie `gh`, a nie konta połączone w
  **Ustawienia → Połączone konta**. To osobne dane logowania. Brak scope `workflow`
  tam objawia się raczej odrzuconym pushem.
- Raportuje, co jest zainstalowane. Niczego nie instaluje ani nie aktualizuje.
- Poza `PATH` szuka gita tylko w standardowych folderach instalacji. Prywatna
  kopia GitHub Desktop i instalacje przenośne nie zostaną znalezione, dopóki ich
  folder nie trafi do `PATH`.
