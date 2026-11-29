---
title: Controllo dell’ambiente
category: Per iniziare
order: 6
summary: Da cosa dipende GitHuttBr fuori dalla propria installazione — git, LFS, il terminale nativo, il credential helper di git, la CLI di GitHub e il monitoraggio dei file — controllato in un unico posto.
keywords: git non trovato spawn git ENOENT installare git windows winget ambiente environment dottore diagnosi controllo git versione lfs node-pty terminale shell base credential helper store gh github cli scope workflow inotify max_user_watches
source: d45b33690e6b180682456ffe9692a40c623d7064
---

# Controllo dell’ambiente

Alcuni errori non riguardano affatto il repository. Vengono dalla macchina: un
git troppo vecchio per l’accesso tramite profilo, un terminale ricaduto in
silenzio in modalità base, un accesso della CLI di GitHub che non può fare push
dei file di workflow. Ognuno si presenta più tardi come un errore vago, nel mezzo
di altro. **Impostazioni → Ambiente** (anche *Settings: Environment* nella palette
dei comandi) li controlla in anticipo.

Il [dottore del repository](repo-settings.md) risponde a un’altra domanda: se
*questo repository* può essere compilato qui, in base a ciò che chiede il suo
`.githuttbr.json`. Il controllo dell’ambiente riguarda l’app stessa ed è uguale per
ogni repository.

![Controlli dell’ambiente nelle Impostazioni](../../screenshots/settings-environment.webp)

## Quando manca git

GitHuttBr usa il git installato sul tuo computer e non ne porta uno suo. Senza git
nel `PATH` ogni azione fallisce, e l’errore grezzo, `spawn git ENOENT`, non dice
perché. Per questo l’app cerca git a ogni avvio. Se non lo trova, una banda rossa
in cima alla finestra lo segnala. Offre il comando di installazione dove la
piattaforma ne ha uno ovvio (`winget install --id Git.Git -e` su Windows,
`xcode-select --install` su macOS), il pulsante **Scarica Git**, che apre la
pagina di download di git, e **Ambiente**, che apre questa pagina. Un errore che
arriva comunque in una notifica viene spiegato allo stesso modo.

![La banda in cima quando git non viene trovato, su Windows](../../screenshots/git-missing.webp)

Un repository la cui cartella non c’è più — spostata, rinominata, eliminata o su
un’unità non collegata — fallisce con lo stesso errore grezzo. GitHuttBr controlla
prima la cartella e dice questo, così nessuno reinstalla git per una cartella
mancante.

Su Windows le cause più comuni sono:

- Git for Windows non è mai stato installato. GitHub Desktop, per esempio, usa una
  copia privata di git che gli altri programmi non vedono.
- Nel programma di installazione è stato scelto *Use Git from Git Bash only*.
  GitHuttBr lo trova comunque nella sua cartella di installazione (vedi sotto), ma
  gli altri programmi no. Per sistemarlo, esegui di nuovo l’installazione e scegli
  l’opzione che mette git sulla riga di comando anche per i programmi di terze
  parti (*Git from the command line and also from 3rd-party software*).
- Git è stato installato mentre GitHuttBr era già aperto.

Un programma Windows conserva il `PATH` con cui è partito. Quindi, dopo aver
installato git, premi **Verifica di nuovo** sulla banda: non serve riavviare.
GitHuttBr rilegge il `PATH` attuale dal registro e cerca anche nelle cartelle
usate dai programmi di installazione di Git (`Program Files\Git\cmd`,
`AppData\Local\Programs\Git\cmd`, gli `shims` di Scoop), il che copre anche
l’installazione *Git Bash only*. Quando git compare, i repository aperti si
ricaricano. Se nel frattempo un’azione fallisce perché manca git, l’app fa la
stessa ricerca da sola: ripete una lettura una volta e lascia a te rieseguire una
scrittura.

Su macOS e Linux, **Verifica di nuovo** trova git solo in una cartella che era già
nel `PATH` all’avvio, che è dove lo mettono Homebrew e il gestore di pacchetti del
sistema. Altrove, riavvia l’app. Esegui `where git` (Windows) o `command -v git`
(macOS, Linux) in un nuovo terminale per vedere quale git trova il sistema.

## Cosa controlla

| Riga | Verde significa | Giallo o rosso significa |
|------|-----------------|--------------------------|
| **Git** | git 2.31 o successivo è nel `PATH` | Più vecchio di 2.31: l’account di un [profilo](profiles.md) non può autenticarsi per fetch e push. Assente: nulla funziona finché git non è installato |
| **Git LFS** | `git lfs` è installato | Non installato. Serve solo ai repository che tengono file in LFS |
| **Terminale** | Il terminale nativo si è caricato | Il [terminale](terminal.md) funziona in modalità base: niente colori, niente ridimensionamento, niente programmi a schermo intero |
| **Credential helper** | git ha un helper per le password HTTPS — globale o per host specifici (ciò che imposta `gh auth setup-git`) | Nessun helper, quindi git fuori da GitHuttBr chiede ogni volta. Oppure `store`, che le salva in chiaro. Vedi [Credential helper](credentials.md) |
| **CLI di GitHub** | `gh` ha effettuato l’accesso con lo scope `workflow` | Accesso senza di esso: GitHub rifiuta ogni push che modifica `.github/workflows` |
| **Monitoraggio file** (Linux) | Il limite inotify è almeno 65.536 | Un limite più basso si esaurisce con pochi repository grandi aperti, e le nuove cartelle smettono di aggiornare lo stato |

Una riga che non si applica viene omessa: la CLI di GitHub se non è installata o
senza accesso, il monitoraggio dei file su macOS e Windows.

## Correggere ciò che trova

Dove c’è una correzione, la riga la mostra come comando con un pulsante di copia.
Ad esempio, `gh auth refresh -h github.com -s workflow` aggiunge lo scope
mancante, e una riga `sysctl` alza il limite inotify. **La pagina non esegue mai
nulla da sola.** Alcune correzioni richiedono `sudo` o cambiano la configurazione
globale, e sta a te leggerle prima di eseguirle. Dopo, premi **Verifica di
nuovo**.

## Limiti

- Controlla ciò che l’app vede dal proprio processo. Un profilo di shell che
  cambia il `PATH` solo nel tuo terminale può far divergere i due.
- La riga della CLI di GitHub riflette l’accesso di `gh` stesso, non gli account
  collegati in **Impostazioni → Account collegati**. Sono credenziali separate. Uno
  scope `workflow` mancante lì si manifesta invece come un push rifiutato.
- Riporta ciò che è installato. Non installa né aggiorna nulla.
- Oltre al `PATH`, cerca git solo nelle cartelle di installazione standard. La
  copia privata di GitHub Desktop e le installazioni portable non vengono trovate
  finché la loro cartella non è nel `PATH`.
