---
title: Esecuzioni CI
category: Sincronizzazione e più repo
order: 59
summary: Segui GitHub Actions, le pipeline di GitLab, Azure Pipelines e Forgejo Actions dall’app — le esecuzioni a sinistra, a destra i job dell’esecuzione scelta e il suo log passo per passo, con riesegui, annulla e avvia workflow.
keywords: esecuzioni ci ci runs actions workflow pipeline build github actions gitlab pipelines azure pipelines forgejo actions job passi steps log log della ci log del job log di build trace console cerca errori avvisi segui in diretta live tail log grezzo raw logs scarica codice di uscita exit code riesegui rerun re-run annulla cancel dispatch avvia workflow workflow_dispatch badge stato status grafo graph
source: 1c90467284add1a1d2fd0673fa3e0f9db4088745
---

# Esecuzioni CI

Hai fatto push e adesso aspetti: passi al browser, trovi il repository, apri
Actions, trovi la tua esecuzione, apri il job diventato rosso, scorri fino alla
fine di un log lungo decine di migliaia di righe. **Esecuzioni CI** porta quel
giro accanto al codice, in una sola pagina: a sinistra le esecuzioni del remote,
dalla più recente; a destra l’esecuzione che hai scelto, i suoi job e il log di
quello fallito — aperto sul passo fallito, con il test che nomina a un clic dal
tuo editor. I pulsanti per rilanciarla o fermarla sono nell’intestazione
dell’esecuzione.

Parla con l’API dell’host stesso, con il token che hai già dato a GitHuttBr.
Sulla tua macchina non gira niente — per quello, vedi [CI locale](local-ci.md).

![La pagina Esecuzioni CI: la barra dei filtri, le schede dei workflow e le esecuzioni a sinistra con quella fallita selezionata, i suoi job in una striscia e il log del job fallito con la scheda del passo fallito aperta sull’errore](../../screenshots/ci-runs.webp)

## Aprirla

**Strumenti → Esecuzioni CI…**, oppure *Esecuzioni CI* nella palette dei comandi
(⌘K). La pagina sta nella scheda del repository, come la wiki e gli insights, e
legge il remote chiamato `origin` — o il primo remote, quando non c’è `origin`.

Si apre sull’esecuzione fallita più recente, sul suo job fallito, con il passo
fallito aperto sul primo errore — quale test si è rotto è il motivo per cui sei
venuto. Senza fallimenti si apre sull’esecuzione più recente.

## La barra e l’elenco

| Parte | Cos’è |
|---|---|
| **Filtro** | Restringe le esecuzioni per titolo del commit, SHA, workflow, branch, autore o evento; `#147` trova l’esecuzione 147. **×** o Esc lo svuota |
| **Tutte · In corso · Riuscita · Fallita · Annullata** | Solo le esecuzioni in quello stato |
| **Branch** | Le esecuzioni di un branch. Questo filtro interroga l’host, quindi trova esecuzioni di quel branch più vecchie delle ultime 50 del remote |
| **Workflow · Evento** | Solo le esecuzioni di un workflow, o solo quelle avviate da un push, una pull request, una pianificazione o un avvio manuale |
| **Avvia workflow** | Avvia un workflow su un branch o un tag — vedi sotto |
| **Workflow** | In cima all’elenco, una scheda per workflow: la sua percentuale di successo sulle ultime 10 esecuzioni concluse (verde dal 90 %, ambra dal 70 %, rossa sotto), quelle esecuzioni come quadratini colorati — la più recente a destra —, il tempo medio e il job più lento o com’è andata l’ultima esecuzione. Un clic su una scheda imposta il filtro Workflow, un altro lo toglie. La sezione si richiude dalla sua intestazione |
| **Azzera i filtri** | Sopra l’elenco mentre c’è un filtro attivo |
| **Una scheda di esecuzione** | Il suo stato, il workflow e il numero dell’esecuzione, quanto è durata (una in corso conta in avanti); il titolo del commit; il branch, lo SHA breve — un clic copia quello intero — e un pallino per job, colorato secondo com’è andato (un job in corso pulsa nel colore d’accento, uno in coda è grigio); chi l’ha avviata, cosa l’ha avviata (con il numero della pull request quando c’è) e quanto tempo fa |

↑ e ↓ percorrono l’elenco. Una scheda disegna i pallini dei job quando la
pagina ha letto i suoi job: le schede sullo schermo vengono lette man mano che
entrano scorrendo, un’esecuzione conclusa una volta sola.

## L’esecuzione selezionata

| Parte | Cos’è |
|---|---|
| **Intestazione** | Il workflow, il numero dell’esecuzione e lo stato; il titolo del commit; il branch, il commit — 12 caratteri, clic per copiarlo —, chi l’ha avviata, cosa l’ha avviata, la pull request (clic per aprirne la pagina), quanto è durata e quando. Mentre gira: *In corso · passo 3 di 5* e una barra di avanzamento — il passo è quello del job in corso; su un host senza passi (GitLab, Forgejo) conta i job |
| **Annulla esecuzione** | Mentre è in coda o in corso. Chiede prima: i job in corso vengono interrotti e il loro lavoro va perso |
| **Riesegui i job falliti** | Quando è fallita o è stata annullata: vengono rieseguiti solo i job che non sono passati |
| **Riesegui tutto** | Quando è conclusa, sugli host che lo permettono: ogni job viene rieseguito |
| **Vedi commit** | Il commit nel grafo del repository, selezionato. Un commit che questo clone non ha ancora scaricato lo dice invece |
| **Job della pipeline** | I job dell’esecuzione in ordine, come una striscia — stato, nome, stage dove l’host ha degli stage (GitLab, Azure), tempo. Clicca su uno per leggerne il log. La macchina che ha eseguito il job selezionato è a destra, quando l’host lo dice |

Un’esecuzione selezionata si apre sul suo job più eloquente: il primo fallito,
altrimenti quello in corso, altrimenti l’ultimo.

## Il log

Il log del job selezionato sta sotto la striscia, nei **passi** del job —
un’intestazione per passo con il suo stato, il suo tempo e, per il passo
fallito, il codice di uscita che ha riportato (*Codice di uscita 1*). Clicca
un’intestazione per aprire o chiudere il passo. Il passo fallito, uno in corso e
l’ultimo passo si aprono da soli. Su un host senza passi (GitLab), le
intestazioni sono le sezioni che il log stesso segna, se ce ne sono.

Ogni passo è una scheda a sé, quello fallito bordato di rosso. Le sue righe sono
numerate da 1 — come le numera la pagina dell’host — accanto all’ora che il
runner ha stampato su ciascuna, al millisecondo. Le righe di errore sono tinte
di rosso con un bordo rosso, gli avvisi d’ambra, i comandi eseguiti da un passo
in grassetto. **Log grezzo** mostra l’intero log piatto, senza i passi, numerato
dalla sua prima riga.

| Nella barra degli strumenti | Fa |
|---|---|
| **Cerca nel log** | Ogni occorrenza, senza distinguere maiuscole e minuscole, con *N di M*; ↑ ↓, Invio e Maiusc+Invio le percorrono. Un’occorrenza in un passo chiuso lo apre, e ogni intestazione di passo conta le occorrenze al suo interno |
| **Primo errore · riga N** | La prima riga di errore del passo fallito — o dell’intero log quando nessun passo è fallito. Senza errori nel log è solo un’icona in grigio |
| **Solo righe di errore e avviso** | Nasconde tutte le altre righe — dentro ogni passo aperto, o in tutto il log quando è grezzo — mantenendo i loro numeri e le intestazioni dei passi |
| **A capo automatico** | Le righe lunghe vanno a capo invece di scorrere di lato |
| **Copia il passo** | Il passo che stai leggendo, come testo senza colori — o l’intero log (**Copia il log**), quando è grezzo o non ha passi |
| **Scarica il log** | Il log così come l’host l’ha inviato, con orari e codici colore, come `<job>.log` |
| **Segui in diretta** | Mentre il job gira: tiene in vista la riga più recente |
| **Log grezzo** | L’intero log, senza passi |

In una finestra stretta la barra tiene ogni strumento: *Primo errore* si riduce
alla sua icona, poi *Segui in diretta* e *Log grezzo* alle loro — i tooltip li
nominano comunque. La pagina del job sul sito dell’host è a un clic,
nell’intestazione dell’esecuzione.

Quando il log di un job fallito nomina test falliti (Vitest, Jest, pytest),
vengono elencati sopra i passi: il test, la prima riga dell’errore e
**percorso:riga** — un clic lì, o su *Apri nell’editor*, ti porta su quella
riga. La stessa lettura della [scheda Check](hosting.md#la-scheda-check) di una
pull request.

Errori e avvisi vengono letti dal testo: gli `##[error]` e `##[warning]` del
runner stesso, i test falliti, le righe `Error:` e `SomethingError:`, gli errori
del compilatore (`error TS…`), `npm ERR!`, `fatal:`; e `warning:`, `WARN`, `⚠`
e gli avvisi di deprecazione come avvisi.

### Tasti

Funzionano mentre il log ha il focus — da nessun’altra parte.

| Tasto | Fa |
|---|---|
| **Ctrl+F** (⌘F) | Cerca nel log |
| **F3** / **Maiusc+F3** | Occorrenza successiva / precedente |
| **E** | Riga di errore successiva, da dove sei; riparte dall’inizio |

### Un job ancora in corso

![Un’esecuzione in corso selezionata: i suoi job che avanzano nella striscia, e il log del job in corso con Segui in diretta acceso](../../screenshots/ci-runs-live.webp)

Il log chiede righe nuove ogni cinque secondi mentre la finestra è visibile, e i
suoi passi avanzano con lui. **Segui in diretta** tiene in vista la riga più
recente e aperto il passo in corso. Scorri in su per leggere e si ferma: un
pulsante **N righe nuove · vai alla fine** conta ciò che è arrivato nel
frattempo e ti riporta lì. Raggiungere la fine da solo lo riaccende.

Su Azure DevOps vengono chieste solo le righe nuove. GitHub, GitLab e Forgejo
possono fornire solo l’intero log, quindi viene scaricato di nuovo — ma vengono
lette solo le righe nuove e disegnate solo quelle visibili.

### Perché resta veloce

Vengono disegnate solo le righe sullo schermo, e i colori di ogni riga vengono
calcolati quando viene disegnata — mai per l’intero log. Un’intestazione di
passo è una riga come le altre, quindi chiudere un passo di 40.000 righe costa
una riga e aprirlo costa una schermata. Un log di 50.000 righe si apre, scorre,
si cerca e si chiude come uno corto. Niente nel log va a orologio: le uniche
cose che avanzano ogni secondo sono le durate di ciò che è ancora in corso.

## Quanto spesso chiede

Finché qualcosa sulla pagina è in coda o in corso, l’elenco richiede all’host
ogni 15 secondi, e con lui i job dell’esecuzione selezionata e delle esecuzioni
in corso in vista. Quando due minuti di risposte non portano niente di nuovo —
un’esecuzione che aspetta l’approvazione di un deploy, per esempio —, rallenta a
una volta al minuto, e riaccelera appena qualcosa si muove. Un elenco in cui
tutto è concluso non chiede niente finché non premi aggiorna, e mentre la
finestra è nascosta non si chiede niente.

Un’esecuzione che l’host manda senza titolo — ogni pipeline di GitLab, una build
pianificata di Azure — prende il nome dall’oggetto del suo commit quando il
commit è nel grafo, letto dal tuo repository locale senza costi; altrimenti dal
suo workflow.

## Avvia workflow

Scegli il workflow e un branch o un tag — l’elenco contiene i branch locali e
remoti del repository e i suoi tag — e premi **Esegui workflow**; parte come se
quella ref fosse stata pushata, e compare nell’elenco qualche secondo dopo. Si
chiede solo ciò che accetta l’API di ogni host — il workflow e la ref.

Cosa permette ogni host:

| Host | Elenco e job | Passi | Log | Riesegui tutto | Riesegui falliti | Annulla | Avvia |
|---|---|---|---|---|---|---|---|
| **GitHub** (ed Enterprise Server) | ✓ | ✓ | ✓ quando il job finisce | ✓ | ✓ | ✓ | ✓ — il workflow ha bisogno di un trigger `workflow_dispatch` |
| **GitLab** (e self-managed) | ✓ — pipeline, job per stage | — | ✓ | — | ✓ (*Retry*) | ✓ | ✓ — esegue `.gitlab-ci.yml` sulla ref |
| **Azure DevOps** | ✓ — build, job per stage | ✓ (task) | ✓ mentre gira | — | ✓ | ✓ | ✓ — qualsiasi definizione di build del repository |
| **Forgejo / Gitea** | ✓ sui server con l’API delle esecuzioni Actions | ✓ | ✓ quando il job finisce, se il server lo fornisce a un token | — | — | — | — |
| **Bitbucket** | — | | | | | | |

## Badge nel grafo

La stessa CI compare come un piccolo badge accanto a ogni commit nel grafo: verde,
rosso o un orologio mentre gira. Passaci sopra per i job; clicca per la pagina
dell’host. I badge vengono da:

| Host | Fonte |
|---|---|
| GitHub | I check run del commit — qualsiasi CI che riferisce a GitHub, non solo Actions |
| GitLab | Gli stati del commit, che includono ogni job della pipeline. Un job manuale (un deploy, per esempio) non lascia il badge bloccato sull’orologio |
| Azure DevOps | Le 100 build più recenti del repository, abbinate per commit |
| Forgejo / Gitea | Lo stato combinato del commit — Forgejo Actions e qualsiasi CI esterna |
| Bitbucket Data Center | Gli stati di build del commit |

Ogni risposta viene ricordata — compreso «qui non c’è CI» — e un commit viene
interrogato di nuovo solo quando la sua risposta può essere cambiata: ogni 45
secondi mentre gira, ogni 10 minuti una volta concluso, e sempre più di rado per
un commit che non ha mai avuto CI. Così un grafo affollato resta dentro la quota
oraria dell’host.

## Limiti

- **Tre scelte volute.** I test falliti sono elencati sopra i passi, perché il
  file e la riga a un clic dall’editor sono il motivo per cui si apre
  un’esecuzione fallita. *Primo errore*, solo errori, a capo, copia e *Scarica il
  log* stanno nella barra degli strumenti del log accanto alla ricerca. *Avvia
  workflow* chiede solo il workflow e la ref: un sistema operativo del runner o un
  interruttore della cache non è un parametro che il dispatch di ogni host
  accetta — un workflow che ne vuole uno lo dichiara come input, sull’host.
- **Le schede dei workflow conoscono solo le esecuzioni che la pagina ha
  elencato** — le ultime 50, del filtro di branch in vigore — e nominano un job
  più lento quando la pagina ha letto i job di qualche esecuzione conclusa.
- **L’elenco contiene le ultime 50 esecuzioni.** I filtri di stato, workflow ed
  evento restringono quelle; solo il filtro di branch chiede di più all’host.
- **GitHub e Forgejo forniscono il log di un job solo quando finisce.** Mentre
  un job del genere gira, i suoi passi avanzano nelle intestazioni del log e la
  pagina dice che il log non è ancora disponibile; si carica appena l’host lo
  serve.
- **Fino a 64 MB di log.** Un job che ha stampato di più mostra i suoi ultimi
  64 MB e lo dice sopra il log — la fine è dove sta un fallimento.
- **I passi vengono abbinati al log tramite i marcatori del runner.** GitHub
  stampa il comando di ogni passo, non il suo nome, quindi i passi prendono
  quelle aperture in ordine; un workflow insolito (una composite action con i
  suoi gruppi) può spostarli. Azure stampa il nome del task e l’abbinamento è
  esatto. GitLab non riporta passi.
- **Il codice di uscita viene letto dalle righe di errore del passo** («exit
  code 1», «exited with code '1'»). Un passo fallito senza stamparne uno mostra
  invece *Fallita*.
- **Il test fallito viene letto dal testo del log.** Vitest, Jest e pytest sono
  riconosciuti; qualsiasi altro runner, un errore di build o un log troncato
  mostrano solo il log. Un percorso che il runner ha scritto fuori dal checkout
  non si può aprire.
- **I colori vengono calcolati riga per riga.** Un colore che uno strumento ha
  aperto su una riga e chiuso su un’altra si vede solo sulla prima; quasi ogni
  runner reimposta ogni riga, quindi capita di rado.
- **L’a capo presume testo a larghezza fissa.** Una riga piena di caratteri
  larghi (emoji, CJK) può andare a capo un po’ prima del bordo. Senza a capo, le
  righe lunghe scorrono di lato mentre le intestazioni dei passi restano ferme.
- **I numeri di PR dipendono da ciò che dice l’host.** GitHub indica la pull
  request solo per le esecuzioni dello stesso repository, non da un fork; GitLab
  la indica per le pipeline di merge request e Azure per le build di PR. Le
  esecuzioni di Forgejo non hanno link.
- **Il nome del runner viene dall’host** — il runner di GitHub, la descrizione
  del runner di GitLab, l’agent di Azure. I server Forgejo che non lo riportano
  non ne mostrano nessuno.
- **Il token ha bisogno di accesso alla CI.** Un token GitHub a grana fine ha
  bisogno di *Actions: read* per elencare e di *Actions: write* per rieseguire,
  annullare o avviare; uno classico ha bisogno di `repo`. Un token GitLab ha
  bisogno di `read_api` per elencare e di `api` per i pulsanti. Un token Azure ha
  bisogno di *Build: read* (e di *Build: read & execute* per i pulsanti); senza, la
  pagina e i badge restano vuoti invece di fallire.
- **I badge di Azure arrivano indietro solo di 100 build.** Un commit più vecchio
  non ha badge, anche se la pagina Esecuzioni CI elenca ancora la sua build.
- **La riesecuzione di Azure è «riprova i falliti».** Funziona sulle pipeline YAML
  con stage; una pipeline classica può rifiutarla, e la pagina mostra la risposta
  dell’host.
- **Avviare un workflow non chiede i suoi input.** Un workflow di GitHub o una
  pipeline di GitLab con input obbligatori senza valore predefinito viene
  rifiutato dall’host, con il suo messaggio.
- **Forgejo è in sola lettura, e solo sui server recenti.** I server Forgejo e
  Gitea più vecchi non hanno un’API per elencare le esecuzioni; la pagina dice che
  l’host non è supportato, e i badge del grafo funzionano comunque attraverso gli
  stati dei commit. Un repository che il token non può vedere appare come errore
  di accesso, non come «non supportato».
- **Bitbucket non ha una pagina delle esecuzioni.** Su Data Center la CI è un
  sistema esterno (Jenkins, Bamboo…) che riferisce solo uno stato — quello stato è
  il badge del grafo. Le Pipelines di bitbucket.org non sono supportate.
- **Un solo remote.** La pagina legge `origin`; le esecuzioni sull’altro remote di
  un fork non vengono elencate.

**Vedi anche:** [CI locale](local-ci.md) · [Hosting e pull request](hosting.md)
