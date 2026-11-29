---
title: Profile
category: Dostosuj do siebie
order: 101
summary: Osobne tożsamości i tokeny do pracy i do całej reszty.
keywords: profil profile tożsamość git użytkownik e-mail tokeny konta przełączanie identity user email accounts switch połączone konta integracje stan wygasł odnów noreply
source: cdca42bbf11c8a5668b73249f3bd0bd71acd39b2
---

# Profile

Profil wiąże **tożsamość Gita** (imię i adres e-mail) z jej **tokenami
integracji**. Przełącz profil, a zmieniają się oba naraz — commity są
podpisywane właściwym autorem, a wywołania API korzystają z właściwego konta.

Przydatne, gdy ta sama maszyna obsługuje repozytoria służbowe i prywatne albo
gdy masz dwa konta GitHub.

![Ustawienia → Profil i tożsamość: karta profilu, tożsamość git z podpowiedzią, by ją zastosować, i podsumowanie połączonych kont](../../screenshots/settings-profiles.webp)

## Edytowanie profilu, używanie profilu

Dwie strony Ustawień zmieniają się wraz z profilem — **Profil i tożsamość** i
**Połączone konta**, na górze grupy **Ty**, której nagłówek podaje edytowany
profil. Wszystkie pozostałe strony obowiązują w każdym profilu i mówią o tym na
górze.

**Profil i tożsamość** otwiera karta profilu. Jej obraz otwiera
[edytor awatara](avatars.md#obraz-twojego-profilu); jej nazwa to wybór profilu —
kliknij ją, by wybrać inny profil — a ołówek obok zmienia nazwę; dalej jest **Nowy
profil**. **Połączone konta** otwiera ten sam wybór w pasku, *Edytujesz profil*.
Wybór decyduje, który profil **edytujesz**; nie zmienia tego, którego aplikacja
**używa**. Gdy się różnią, mówi o tym bursztynowy pas — *Edytujesz profil Praca.
Aplikacja używa profilu Prywatny* — z przyciskiem **Użyj tego profilu**. To moment,
w którym najłatwiej połączyć konto z niewłaściwym profilem, więc Połączone konta
podaje profil także na każdej karcie i na samym przycisku: **Połącz z profilem
Praca**, a potwierdzenie to powtarza. Usuwanie profilu jest w tym samym miejscu i
najpierw pyta.

Pod kartą są tożsamość git i podpisywanie commitów. Gdy otwarte repozytorium
commituje jako ktoś inny — jego konfiguracja git podaje innego autora —, mówi o
tym wiersz, *my-repo commituje jako … a nie jako ten profil*, z przyciskiem
**Zastosuj tożsamość w bieżącym repozytorium**; gdy się zgadzają, nie ma czego
stosować i wiersza nie ma. Obok pola **E-mail** **Użyj noreply** proponuje adres
noreply GitHuba lub GitLaba każdego połączonego konta, żeby commity pokazywały
zdjęcie twojego konta bez publikowania prawdziwego adresu; gdy już używasz jednego
z nich, to samo menu przywraca adres, który był wcześniej. Dalej jest
podsumowanie jego **połączonych kont** — jeden wiersz na host ze stanem
*Połączono*, *Token wygasł lub błąd*, *Brak połączenia* lub *Nie połączono* oraz
**Połącz** lub **Odnów**, które otwierają Połączone konta na tym hoście — i to,
której AI używa profil.

Podsumowanie sprawdza po cichu, bez okna logowania, przy każdym otwarciu strony i
każdej zmianie tokenu; nigdy nie odpytuje cyklicznie. To, co znajdzie, wykorzystuje
też menu boczne: **Połączone konta** pokazuje małą liczbę ostrzeżeń, gdy token
został odrzucony lub zawiódł, i tylko dla sprawdzeń, które Ustawienia już wykonały.
Nieosiągalny host się nie liczy — token może być w porządku.

![Edytowanie profilu Praca, gdy aplikacja używa innego: bursztynowy pasek i przycisk łączenia, który nazywa Praca](../../screenshots/settings-profile-band.webp)

## AI jest wspólna

Profil nie potrzebuje własnej AI: jedna [ogólna
AI](ai.md#jedna-ai-dla-wszystkich-profili) obsługuje każdy profil, a profil
wybiera własną tylko wtedy, gdy musi. Ten wybór obejmuje wszystko: profil na
ogólnej AI pisze też tak, jak ustawiono ogólną AI — styl commitów, dodatkowe
zasady dla commitów, czat repozytorium. Profil, który potrzebuje innego stylu, dostaje
własną AI, kopię ogólnej, którą może potem zmienić. Wszystko to edytuje się na
stronie **AI**; strona Profil mówi tylko, której AI profil używa, i prowadzi
tam.

## Każdy profil ze swoimi kontami

Oprócz tokenu profil może **powiązać** logowanie, które już jest na komputerze — z
credential helpera gita albo z GitHub CLI — w Ustawienia → Połączone konta.
Powiązanie należy do jednego profilu: nowy profil zaczyna niepołączony, a konto,
które ma już inny profil, zostaje odrzucone, więc dwa profile mogą mieć obok siebie
dwa konta GitHub (lub Azure DevOps). Powiązany host nie potrzebuje tokenu, więc
jego pole tokenu pozostaje ukryte za **Użyj zamiast tego osobistego tokena
dostępu**. **Utwórz token**, obok etykiety pola, otwiera stronę tokenów hosta.
Zobacz [Hosting](hosting.md#tokeny).

## Powiązanie z repozytorium

Repozytorium da się **przypiąć do profilu**, dzięki czemu fetch w tle zawsze
uwierzytelnia się na właściwym koncie — nawet gdy właśnie patrzysz na
repozytorium należące do tego drugiego.

Zasada jest prosta: **akcje hostingu repozytorium zawsze działają jako profil, do
którego jest przypięte.** Fetch, pull i push; lista pull requestów i każda strona
za nią — szczegóły, pliki, checki i ich logi, komentarze i odpowiedzi,
zatwierdzanie, prośba o zmiany, merge; tworzenie pull requesta lub zmiana jego
celu i wysyłanie stosu; odznaki CI w grafie; issues, kamienie milowe i wydania;
work itemy Azure Boards. Nie ma znaczenia, który profil jest aktywny na pasku
tytułu, ani która karta jest na wierzchu. Repozytorium, które nie jest przypięte,
używa aktywnego profilu.

[Okno klonowania](cloning.md) przypina nowe repozytorium za ciebie: jego karta
dostawcy wyświetla repozytoria, klonuje, a potem przypina jako **profil wybrany w
oknie** (aktywny, chyba że go zmienisz). Zmień wybór, a lista przeładuje się jako
ten profil.

**Dodaj remote** działa tak samo dla repozytorium, które już masz. Jego wybór
zaczyna od profilu, do którego repozytorium jest przypięte (w przeciwnym razie od
aktywnego). Wybierz inny, a utworzenie repozytorium na hoście, następujący po nim
push i każde późniejsze wywołanie hostingu działają jako nowy wybór: repozytorium
zostaje do niego przypięte, gdy tylko remote zostanie dodany. Wklejenie adresu URL
nie zmienia żadnego przypięcia.

Gdy przypięty profil nie ma poświadczeń dla hosta, błąd mówi to po imieniu — *Z
profilem „Praca”, do którego przypisane jest to repozytorium, nie jest połączone
żadne konto GitHub* — zamiast wskazywać ten profil, który akurat jest aktywny.

Czego przypięcie nie potrafi:
- Wybiera, które z *twoich* zapisanych poświadczeń zostaną użyte; nie tworzy
  żadnego. Przypięty profil bez tokenu ani powiązania dla tego hosta nie dostaje
  żadnych poświadczeń — nigdy nie pożycza ich od aktywnego profilu, a credential
  helper gita też jest dla tego remote’a wyłączony, więc fetch, pull i push
  wychodzą jako nikt, a nie jako konto, które trzyma menedżer poświadczeń
  komputera. Prywatne repozytorium kończy się wtedy błędem, który podaje przypięty
  profil, dopóki ten nie będzie miał dla niego poświadczeń. Tak jak token,
  wychodzenie jako nikt obejmuje cały serwer remote’a — jego inne repozytoria,
  przekierowanie, Git LFS — i żaden inny serwer pod tym samym adresem. Remote’y na
  hoście, którego żaden profil nie obsłuży, oraz repozytoria, które nie są
  przypięte, zostają przy helperze gita jak dotąd.
- Powiadomienia to własna skrzynka konta, a nie repozytorium: zawsze pochodzą z
  aktywnego profilu.

Tokeny mieszkają w twoim [pęku kluczy systemu](security.md), nigdy w pliku
ustawień.

**Zobacz też:** [Bezpieczeństwo i sekrety](security.md) · [Hosting](hosting.md)
