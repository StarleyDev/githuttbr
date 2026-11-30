---
title: Log della CI
category: Sincronizzazione e più repo
order: 59.5
summary: L’intero log di un job di CI in una pagina tutta sua — i passaggi accanto, la ricerca, il primo errore a un clic, solo errori e avvisi, e un job in corso seguito mentre scrive.
keywords: log della ci log del job log di build log di actions log della pipeline trace output della console cerca errori avvisi segui la fine scarica passaggi primo errore ci log job log build log console output search errors warnings follow tail download steps first error github gitlab azure forgejo
source: 8f95397c0201541430945b58647d031fba3ba779
---

# Log della CI

Il log di un job fallito è dove sta la risposta, e spesso è lungo decine di
migliaia di righe — il fallimento da qualche parte verso la fine, sotto il
rumore dell’installazione delle dipendenze. La pagina **Log della CI** legge
l’intero log e ti porta alla parte che conta: i passaggi del job accanto, quello
fallito segnato, un salto al primo errore, una ricerca che conta, e un
interruttore che nasconde tutto tranne errori e avvisi.

![La pagina Log della CI: i passaggi del job a sinistra con quello fallito segnato, la barra con la ricerca, il primo errore e l’interruttore per i soli errori, e il log scorso fino al fallimento](../../screenshots/ci-log.webp)

## Aprirla

Da [Esecuzioni CI](ci-runs.md): apri un’esecuzione e premi **Vedi il log** su
un job, oppure **vedi questo passaggio nel log** accanto a uno dei suoi passaggi
per arrivare su quel passaggio. Il log si apre in una pagina sua, nella scheda
del repository, accanto alla pagina delle esecuzioni — l’elenco resta leggero
mentre leggi, e ogni job che apri mantiene la sua pagina.

Si apre dove molto probabilmente vuoi essere: sul passaggio che hai chiesto,
altrimenti sul primo errore del passaggio fallito, altrimenti — per un job
ancora in corso — alla fine.

## Cosa mostra la pagina

| Parte | Cos’è |
|---|---|
| **Intestazione** | Il job, il suo stato e il suo tempo, e l’esecuzione a cui appartiene: titolo, workflow e numero, branch, commit (clic per copiarlo) e pull request (clic per aprirla). **Riesegui ciò che è fallito**, **Annulla esecuzione** mentre è in corso, **Scarica il log** e **Apri nel browser** |
| **Passaggi** | I passaggi del job con stato e tempo. Fai clic su uno per andare dove inizia nel log; quello fallito è segnato in rosso. Un passaggio saltato non ha scritto nulla e non è cliccabile. Su un host senza passaggi (GitLab), la colonna elenca le sezioni che il log stesso segna, se ce ne sono |
| **Ricerca** | Ogni occorrenza, senza distinguere maiuscole e minuscole, con *N di M*; ↑ ↓, Invio e Maiusc+Invio le scorrono |
| **Primo errore · riga N** | La prima riga di errore del passaggio fallito — o dell’intero log quando nessun passaggio è fallito |
| **Solo righe di errore e avviso** | Nasconde tutte le altre righe, mantenendo i loro numeri, così leggi i fallimenti di fila |
| **A capo automatico** | Le righe lunghe vanno a capo invece di scorrere di lato |
| **Copia il passaggio** | Il testo del passaggio che stai leggendo — senza colori — negli appunti. Senza passaggi copia l’intero log |
| **Piè di pagina** | Quante righe e quanto è grande, e i tasti |

Errori e avvisi vengono letti dal testo: i `##[error]` e `##[warning]` del
runner stesso, i test falliti (vitest, jest, pytest), le righe `Error:` e
`SomethingError:`, gli errori del compilatore (`error TS…`), `npm ERR!`,
`fatal:`; e `warning:`, `WARN`, `⚠` e gli avvisi di deprecazione come avvisi.

### Tasti

Funzionano mentre la pagina del log ha il focus — da nessun’altra parte.

| Tasto | Fa |
|---|---|
| **Ctrl+F** (⌘F) | Cerca nel log |
| **F3** / **Maiusc+F3** | Occorrenza successiva / precedente |
| **E** | Riga di errore successiva, da dove sei; riparte dall’inizio |

## Un job ancora in corso

La pagina chiede righe nuove ogni cinque secondi mentre la finestra è visibile.
**Segui la fine** tiene in vista la riga più recente. Scorri in su per leggere e
la pagina smette di saltare: un pulsante **N righe nuove · vai alla fine**
conta ciò che è arrivato nel frattempo e ti riporta lì. Raggiungere la fine da
solo riattiva il segui.

![Il log di un job in corso: il passaggio in corso nella colonna, Segui la fine spento dopo aver scorso in su, e la pillola che conta le righe nuove](../../screenshots/ci-log-running.webp)

Su Azure DevOps vengono chieste solo le righe nuove. GitHub, GitLab e Forgejo
possono fornire solo l’intero log, quindi viene scaricato di nuovo — ma vengono
lette solo le righe nuove e disegnate solo quelle visibili.

## Perché resta veloce

Vengono disegnate solo le righe sullo schermo, e i colori di ogni riga vengono
calcolati quando la si disegna — mai per l’intero log. Un log di 50.000 righe si
apre, scorre, si cerca e si chiude come uno corto. Prima il log si apriva dentro
l’elenco delle esecuzioni, ridisegnato ogni secondo mentre un’esecuzione
avanzava; un log grande lì poteva bloccare l’app.

## Limiti

- **GitHub e Forgejo forniscono il log di un job solo quando finisce.** Mentre
  un job del genere è in corso, la pagina mostra i suoi passaggi che avanzano e
  dice che il log non è ancora disponibile; lo carica appena l’host lo serve.
- **Fino a 64 MB di log.** Un job che ha stampato di più mostra i suoi ultimi
  64 MB e lo dice nel piè di pagina — la fine è dove sta un fallimento.
- **I colori sono calcolati riga per riga.** Un colore che uno strumento ha
  aperto su una riga e chiuso su un’altra compare solo sulla prima; quasi tutti
  i runner azzerano ogni riga, quindi capita di rado.
- **I passaggi sono abbinati al log tramite i marcatori del runner.** GitHub
  stampa il comando di ogni passaggio, non il suo nome, quindi i passaggi
  prendono quelle aperture in ordine; un workflow insolito (un’azione composita
  con i suoi gruppi) può spostarli. Azure stampa il nome del task e l’abbinamento
  è esatto. GitLab non riporta passaggi.
- **L’a capo presume un testo a larghezza fissa.** Una riga piena di caratteri
  larghi (emoji, CJK) può andare a capo un po’ prima del bordo.
- **Scaricare salva il log come l’host l’ha inviato** — timestamp e codici
  colore inclusi — come `<job>.log`.

**Vedi anche:** [Esecuzioni CI](ci-runs.md) · [Hosting e pull request](hosting.md)
