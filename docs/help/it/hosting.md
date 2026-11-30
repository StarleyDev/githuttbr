---
title: Hosting e pull request
category: Sincronizzazione e più repo
order: 56
summary: Crea PR ovunque; su GitHub e GitLab puoi anche recensirle e fonderle.
keywords: chiudi pull request riapri abbandona rifiuta bozza pronta per la revisione torna a bozza close pull request reopen abandon decline draft ready for review mark ready move to draft pull request PR merge request GitHub GitLab Bitbucket Azure DevOps review revisione approva merge issue
source: 1594d32b11147253f612a4748708d01ba57d465a
---

# Hosting e pull request

## Creare

Crea una pull request (o merge request) senza uscire dall'app: menu a tendina per
i branch, titolo e corpo precompilati dai commit del branch, un interruttore per
la bozza e le persone e le etichette con cui deve arrivare. Prima che tu prema
**Crea la PR**, la finestra ti dice anche cosa porterà la pull request e se si
unisce senza conflitti, così un target sbagliato o un rebase dimenticato si
vedono qui invece che sull’host.

![La creazione di una pull request: la scheda dei branch con 4 commit, 4 file e nessun conflitto, un titolo feat, un revisore, un assegnatario e due etichette](../../screenshots/create-pr.webp)

### Cosa mostra la finestra

| Parte | Cosa ti dice |
|---|---|
| **Intestazione** | Il repository e l’host a cui va la richiesta (GitHub, GitLab, Bitbucket, Azure DevOps, Forgejo) |
| **Da → Verso** | I due branch, ciascuno con un’icona: un branch per quello che hai qui, una nuvola per quello che è solo sul remoto |
| **Cosa entra** | Quanti commit e file, le righe aggiunte e rimosse, e **Nessun conflitto con main** o **Conflitti con main** (passaci sopra per vedere i file). **Mostra i commit** ne apre gli oggetti sul posto |
| **Riga dell’origine** | Come sta l’origine sul remoto — vedi la tabella sotto |
| **Titolo** | Il tipo Conventional Commits come chip colorato, con gli stessi colori dell’elenco delle pull request, e un contatore di caratteri rispetto a 72 |
| **Descrizione** | L’editor Markdown con **Bozza con l’AI** accanto alla sua etichetta. Scrivi e Anteprima si fermano entrambi a circa 280 px e scorrono all’interno, così una descrizione lunga non allunga mai la finestra |
| **Revisori, Assegnatari, Etichette** | Una riga ciascuno in un’unica scheda: le scelte come chip, poi **+ aggiungi** per scriverne e sceglierne altre |
| **Opzioni** | **Crea come bozza** e **Apri la pull request nel browser dopo averla creata**, affiancate |

I conteggi vengono dallo stesso confronto usato dalla precompilazione, e il
controllo dei conflitti è quello che esegue il [Radar dei conflitti](conflict-radar.md):
git unisce i due branch in memoria e riporta quali file andrebbero in conflitto,
senza toccare la tua working tree, il tuo indice o alcun branch.

*Limiti:* il controllo dei conflitti lavora su ciò che ha questo computer: la tua
copia dell’origine e il target com’era all’ultimo fetch. Un conflitto che l’host
vede con commit che non hai scaricato non compare qui. Con un git più vecchio
della 2.38 (senza `merge-tree --write-tree`) il controllo tace invece di
indovinare. Quando il target contiene già tutta l’origine, la riga dice **Già in
main** — la pull request non ha niente da portare. Il 72 del contatore è il
punto in cui elenchi e notifiche iniziano a tagliare i titoli; oltre diventa
ambra, ma non ti impedisce mai di creare.

### Quali branch puoi scegliere

Una pull request si apre tra branch dell’host, quindi entrambi gli elenchi
mostrano ogni branch: quelli locali e — con un’icona a nuvola — quelli che
esistono solo sul remoto su cui si apre la pull request. Sotto l’origine, una
riga dice com’è messa:

| L’origine è… | Cosa fa la finestra |
|---|---|
| **Qui e lì, allineato** | *Allineato con origin.* — niente da fare |
| **Solo sul remoto** | Niente da fare: la pull request si apre da lì, e la precompilazione legge la copia del remoto. **Portalo anche qui** ne crea un branch locale, senza passarci sopra |
| **Solo su questo computer** | **Crea la PR** aspetta: l’host non ha da dove aprirla. **Invia a origin** lo manda, e la riga sparisce |
| **Qui e lì, con commit non inviati** | Un avviso con il conteggio — la pull request mostra solo ciò che è sul remoto — e lo stesso **Invia a origin** |

I branch remoti sono quelli portati dall’ultimo fetch: un branch inviato da
un’altra macchina nel frattempo compare dopo un fetch.

Funziona su **GitHub, GitLab, Bitbucket e Azure DevOps**. Le PR/MR aperte di
tutti e quattro sono elencate nella barra laterale.

Puoi partire dal confronto fra branch, dal grafo, dal `+` nel pannello delle PR,
oppure da una issue (che compila `Closes #N`).

## Le pile nell’elenco

Le pull request appoggiate una sull’altra si richiudono in una sola riga con
un’icona di pila, il ramo su cui atterra la catena e quante sono. Espandila per
vedere la catena in ordine di lettura — dalla foglia giù fino alla base — con una
freccetta sotto ognuna che dice in cosa confluisce: la direzione è a schermo,
non da dedurre da quattro rami base.

Due cose formano quel gruppo: il numero di pila di GitHub, quando le PR
appartengono a una [pila nativa](stacks.md), altrimenti le ref stesse: una pull
request la cui base è la testa di un’altra si appoggia su di essa. La seconda
regola è ciò che lo fa funzionare anche su GitLab, Bitbucket e Azure DevOps, e
per catene aperte prima che tutto questo esistesse.

![Una pila nell’elenco delle pull request](../../screenshots/pr-stack-list.webp)

Ogni riga porta lo stato dei **check** della sua testa — passa sopra per i
conteggi — e, su GitHub, anche i livelli già chiusi o uniti, che un elenco di PR
aperte nasconderebbe. Un livello sopra uno **chiuso** viene segnato come
bloccato: i suoi check possono essere verdi, ma il ramo a cui punta non atterrerà
mai. Le azioni della riga compaiono al passaggio del mouse, così il titolo tiene
la larghezza.

Leggere i check costa una richiesta per pull request, e solo quando l’elenco
viene aggiornato.

## Le tue pull request sul repository d’origine di un fork

In un fork, le pull request che contano sono di solito quelle aperte sul
repository da cui hai fatto il fork, e vivono lì, non nel tuo fork. Perciò,
quando un repository ha un remote `upstream` che punta a un repository GitHub
diverso da `origin`, l’elenco chiede anche a `upstream` le sue pull request aperte
e tiene **solo quelle il cui branch viene dal tuo fork**. Compaiono sotto quelle
del tuo fork, sotto un’intestazione con il nome dell’origine, **Su owner/repo**.
Un clic apre la stessa vista di dettaglio, con check e revisione, sull’origine.

![La pull request del fork stesso e, sotto, le sue pull request sull’origine, sotto On example/pr-ready-branch](../../screenshots/fork-upstream-prs.webp)

*Limiti:* solo GitHub, e solo un remote chiamato `upstream`. Le altre pull request
dell’origine restano fuori di proposito: quella è la sua coda, non il tuo lavoro.
Pile e ricerche di branch agiscono sempre solo sull’elenco di `origin`.
Interrogare l’origine costa una richiesta in più per aggiornamento.

## Revisione — GitHub e GitLab

![Pagina della pull request con la conversazione e la barra laterale dei revisori](../../screenshots/pull-request-page.webp)

Un clic su una pull request la apre come **pagina a sé**. Si aggancia al suo
repository come la wiki: un’icona con il numero della PR sulla scheda del
repository, o sul suo chip dentro un gruppo. Fai di nuovo clic sull’icona, o sul
nome del repository, per tornare indietro. **Apri in una nuova scheda** nel menu
contestuale della PR le dà invece una scheda propria. Se il repository non è
aperto da nessuna parte, la PR si apre in una scheda tutta sua.

Il lavoro si fa nella colonna principale, e la barra laterale dice cosa *è* la PR,
senza dover scorrere. Con l’IA attiva, il pulsante ✨ nell’intestazione revisiona
il diff della PR come lo riporta l’host, quindi funziona anche per un branch mai
scaricato (un fork, quello di qualcun altro).

La colonna principale ha tre sezioni:

| Sezione | Cosa contiene |
|---|---|
| **Conversazione** | La descrizione, i commenti e i thread di revisione in linea (`file:riga`, con risposte). Scorre solo la conversazione: la casella dei commenti con commenta / approva / chiedi modifiche e il riquadro di merge (merge, squash o rebase) restano fissi in basso, così una pull request lunga non li spinge mai fuori portata |
| **File** | Ogni file modificato, e il diff di quello selezionato accanto all’elenco, con evidenziazione della sintassi e modifiche a livello di parola (file dall’aria segreta mascherati se l’impostazione è attiva). Una lista ✓ “visto” ricorda i tuoi progressi. Un file per cui l’host non invia il diff (binario o troppo grande) rimanda all’host |
| **Check** | Com’è andata la CI del commit di testa, e perché è fallita — vedi [la scheda Check](#la-scheda-check). Tutte le esecuzioni del repository — non solo quelle di questa pull request — sono nella pagina [Esecuzioni CI](ci-runs.md) |

La barra laterale mostra:

| Riga | Mostra |
|---|---|
| **Autore** | Chi l’ha aperta, e quando |
| **Stato** | Aperta, bozza, unita (da chi, quando) o chiusa; conflitti con la destinazione |
| **Revisori** | L’ultima decisione di ogni revisore (approvato, modifiche richieste, commentato) e chi deve ancora rivedere, team compresi |
| **Assegnatari, etichette, milestone** | Come impostati sull’host, le etichette nei loro colori |
| **Branch** | Origine → destinazione, e il fork da cui viene |
| **Modifiche** | File modificati, commit, righe aggiunte e rimosse, con una barra |
| **Check** | Superati / falliti / in corso, a un clic dalla sezione Check |
| **Partecipanti** | Chiunque abbia partecipato |
| **Attività** | Quando è stata aperta e aggiornata l’ultima volta |

GitLab non riporta i totali delle righe di una merge request; vengono sommati
dall’elenco dei file una volta caricato. Una riga che l’host non riporta viene
omessa.

Se qualcuno fa force-push a metà revisione, [cosa è cambiato da allora](range-diff.md)
ti mostra esattamente cosa si è spostato.

### La scheda Check

Un check rosso risponde male a una domanda: *cosa* si è rotto. La scheda Check
risponde senza passare dal sito della CI. L’etichetta della scheda porta un
conteggio rosso dei check falliti, così lo sai prima di aprirla.

![La scheda Check: un riepilogo dell’esecuzione, il test fallito letto dal log e il log numerato](../../screenshots/pr-check-log.webp)

- **Il riepilogo** in alto dice quanti check sono falliti (o che sono passati
  tutti, o quanti sono ancora in corso), su quale commit, quando è finito
  l’ultimo e quanto hanno impiegato in tutto. **Riesegui i falliti** riavvia i
  job falliti sull’host; **Apri le esecuzioni CI** apre la pagina
  [Esecuzioni CI](ci-runs.md) del repository.
- **Una scheda per check**, con come è finito e quanto è durato. Un check
  fallito si apre da solo; uno superato resta una riga fino a **Vedi log**.
  **Copia log** copia il log come testo semplice; **Vedi sull’host →** apre il
  check sul sito dell’host.
- **Il test fallito.** Quando il log è un’esecuzione di **vitest**, **jest** o
  **pytest**, la scheda nomina i test falliti, l’errore e dove: il chip
  `percorso:riga` e **Apri nell’editor** aprono il file a quella riga nel tuo
  [editor](editor.md), e **Vedi nel diff della PR** passa alla scheda File su quel
  file quando la pull request lo modifica.
- **Il log completo** si ripiega sotto la scheda, numerato, con i colori, e con
  evidenziate le righe che segnano un errore. I log molto lunghi mostrano le
  ultime migliaia di righe, numerate dall’inizio reale.

A che punto è ogni host:

| Host | Log nell’app | Tempi e commit | Riesegui i falliti |
|---|---|---|---|
| GitHub | Job di GitHub Actions | Sì | Sì — l’esecuzione del workflow del job |
| GitLab | Job di pipeline | Sì | Sì — riprova i job falliti della pipeline |
| Azure DevOps | Convalida della build e stati delle pipeline | No | Convalida della build — riprova i job falliti della build |
| Forgejo | Job di Forgejo Actions | Dallo stato, quindi il tempo conta l’attesa in coda | No — Forgejo non ha un’API per farlo |
| Bitbucket Data Center | No | No | No |

Limiti:

- Il test fallito viene letto dal testo del log, non da un report dei test. Un
  altro runner, un errore prima che i test partissero (un errore di build o di
  installazione) o un log tagliato prima della sezione degli errori mostra solo
  il log, come prima. Vengono elencati al massimo venti errori.
- Un percorso che il log stampa come quello della macchina di CI
  (`/home/runner/work/…`) viene ritrasformato in un percorso del repository
  quando si può; uno che non si può viene mostrato, ma non aperto.
- Un check di un’altra app (un servizio di copertura o di sicurezza) non ha log
  nell’app: **Vedi sull’host →** è l’unico modo per entrarci.

### Chiudere, riaprire e bozze

Aperta per errore, o il lavoro non serve più? Accanto al riquadro di merge,
**Chiudi PR** la chiude senza fare il merge. Chiede prima e dice cosa resta: il
branch, i suoi commit e la conversazione. Una pull request chiusa mostra
**Riapri PR** nella riga Stato della barra laterale, che annulla la chiusura.

**Torna a bozza** riporta una pull request aperta a bozza — non pronta, nessuno
chiamato a revisionarla — e **Pronta per la revisione** fa uscire di nuovo una
bozza. Ognuno annulla l’altro.

Dopo un merge, una chiusura o un cambio di bozza la pagina mostra subito il
nuovo stato, e i suoi pulsanti si adeguano. Alcuni host rispondono alla lettura
successiva con il vecchio stato per un momento — Azure DevOps completa un merge
in background —, quindi la pagina tiene il nuovo e rilegge la pull request
alcune volte, nell’arco di circa dieci secondi, finché l’host non concorda.

| Host | Chiusura | Bozza |
|---|---|---|
| GitHub, GitHub Enterprise | Chiusa | Lo stato di bozza dell’host |
| GitLab | Chiusa | Il titolo inizia con *Draft:* — il modo di GitLab |
| Azure DevOps | **Abandoned** (abbandonata), la sua parola per chiusa | Lo stato di bozza dell’host |
| Bitbucket Data Center | **Declined** (rifiutata), la sua parola per chiusa | Lo stato di bozza dell’host (8.18 o successivo) |
| Forgejo | Chiusa | Il titolo inizia con *WIP:* — il modo di Forgejo |

Limiti: chi può farlo lo decide l’host — di solito l’autore e i maintainer del
repository — e il suo rifiuto viene mostrato con le sue parole. Chiudere non
elimina il branch; lo fa la [pulizia dei branch](branch-cleanup.md).

Differenze di GitLab, dette chiaramente: GitLab non ha una sola chiamata “invia
revisione”, quindi **approva** usa il suo endpoint di approvazione e **chiedi
modifiche** ritira la tua approvazione e pubblica il tuo commento. Il
**rebase-merge** non è offerto — GitLab sceglie tra commit di merge e fast-forward
in base alle impostazioni del progetto, quindi il menu di merge mostra solo merge
e squash. I thread in linea mostrano file e riga ma non il pezzo di diff attorno,
che l’API di GitLab non restituisce. Revisione e merge funzionano su gitlab.com e
su un [GitLab self-managed](#gitlab-self-managed). Bitbucket si apre ancora nel browser
per la revisione.

Differenze di Azure DevOps: approvare esprime il tuo voto (*Approved*); **chiedi
modifiche** vota *Waiting for author*. Completare la PR accetta merge, squash o
rebase. Azure elenca i file modificati di una PR ma non invia il diff, quindi
l’app scarica le due versioni di ogni file e calcola il diff da sola — per i
primi 200 file; un file binario, o una modifica troppo grande, rimanda all’host.
Le persone appaiono con le iniziali, perché le foto profilo di Azure richiedono un
browser con accesso effettuato.

La barra laterale elenca anche i **work item collegati alla PR** — numero,
titolo, tipo e stato —, ognuno si apre nel browser. Leggerli richiede un token
che possa leggere i work item (*Work Items: Read*); senza, la riga semplicemente
non compare.

I **Check** includono la **build validation** del branch — la pipeline richiesta
dalla sua policy, che Azure registra come risultato di una policy anziché come
stato — accanto a ogni stato pubblicato da una pipeline o da una CI esterna. Un
check che è una build di Azure Pipelines di questa organizzazione mostra il suo
log sotto la riga: i task falliti, ciascuno sotto il proprio nome, oppure, se
nulla è fallito, il log completo di ogni job, partendo dalla fine. Il token va
solo alle build dell’organizzazione della PR. Il pannello legge al massimo tre
log, che si dividono un budget di 512 KB di coda. Leggere i log richiede
*Build: Read*; senza, la riga propone il browser. Un token a cui manca un
permesso viene semplicemente rifiutato: l’app non lo scambia mai per un accesso
revocato e non scarta mai la credenziale che usa git.

## GitLab self-managed

Un GitLab aziendale ha il suo indirizzo. Indicalo a un profilo in
**Impostazioni → Account collegati → GitLab → Indirizzo GitLab**, ad esempio
`git.example.org` o `https://example.net/gitlab` se è servito sotto un percorso.
Da quel momento i remote su quell’host sono GitLab: le merge request si elencano,
aprono, revisionano e uniscono, il browser di clonazione e *Crea repository*
parlano con lui, e push e fetch si autenticano con il token di quel profilo.

**Un token GitLab appartiene a una sola istanza.** Il token di un profilo viene
inviato solo all’indirizzo indicato da quel profilo. Un indirizzo vuoto significa
gitlab.com. Un token gitlab.com non raggiunge mai il server aziendale, e uno
aziendale non raggiunge mai gitlab.com. Se l’account di lavoro e quello personale
sono su istanze diverse, dai a ciascuno il suo profilo. Un repository legato a un
profilo usa l’istanza di quel profilo.

**Crea token** apre la pagina dei token della tua istanza con `api` e
`write_repository` preselezionati. Un token di sola lettura si connette senza
problemi e poi fallisce al primo push.

Limiti:

- **Solo https.** Un indirizzo `http://` viene rifiutato, perché il token
  attraverserebbe la rete in chiaro.
- **Un’istanza GitLab per profilo.** Aggiungi un secondo profilo per una seconda
  istanza.
- Via ssh si confronta l’host, non il percorso, quindi due istanze sullo stesso
  host con percorsi diversi non si distinguono per un remote ssh.
- Gli avatar dei remote si mostrano solo per gitlab.com e github.com. Un remote
  self-managed riceve l’icona semplice, così i nomi dei suoi gruppi non vengono mai
  inviati a un host pubblico.

## Forgejo

Imposta l’indirizzo dell’istanza prima di inserirne il token. Cambiare l’indirizzo cancella l’accesso precedente.

![Impostazioni dell’integrazione Forgejo](../../screenshots/forgejo-integration.webp)

Forgejo — e Gitea, che ne condivide l’API — gira sempre a un indirizzo scelto dal
suo proprietario: il tuo server, o uno pubblico come codeberg.org. Indica quell’indirizzo
a un profilo in **Impostazioni → Account collegati → Forgejo**, insieme a un token di
accesso. **Crea token** apre la pagina dei token di quel server. Dai al token permessi di lettura e scrittura su *repository*, *issue* e
*notification*, e di lettura su *user* e *organization*. I permessi di un token
non si cambiano dopo: uno creato senza *issue* o *notification* non elenca issue
né notifiche, e la soluzione è crearne uno nuovo.

Da quel momento i remote su quel server sono Forgejo:

| Funziona | Come |
|----------|------|
| Push e fetch | Autenticati con il token del profilo |
| Pull request aperte | Elencate nella barra laterale, e aperte nella [pagina della pull request](#revisione--github-e-gitlab): conversazione, diff di ogni file, check (stati del commit, Forgejo Actions inclusi), commentare, approvare, chiedere modifiche, e merge / squash / rebase |
| Creare una pull request | Dall’app; una bozza riceve il prefisso `WIP:` usato da Forgejo |
| Browser di clonazione, crea repository | Su quel server, sotto il tuo account o un’organizzazione |

Un check che è un job di **Forgejo Actions** mostra il suo log sotto la riga,
con i colori, partendo dalla fine, dove c’è l’errore. Forgejo non ha un’API per i
log dei job, quindi l’app chiede la stessa pagina che scarica il visualizzatore
web, e invia il token solo quando il link è un job di questo stesso server; uno
stato di una CI esterna non lo riceve mai. Un server che dà i log solo a un
browser con accesso risponde con la pagina di login, e la riga lo dice e propone
il browser. I log molto lunghi mostrano le ultime migliaia di righe;
[la scheda Check](#la-scheda-check) mostra cosa ne fa.

Come per GitLab, **un token Forgejo va solo al server che l’ha emesso**. Un
profilo senza indirizzo Forgejo non ha alcuna credenziale Forgejo. Non esiste un
server predefinito di ripiego.

Limiti:

- I thread di commenti di riga sono mostrati ma non si può rispondere dall’app:
  Forgejo non ha un’API per rispondere dentro un thread esistente. Rispondi sul
  server.
- Solo https, un server Forgejo per profilo.
- Gli elenchi si fermano dopo venti richieste: 1.000 pull request o repository con la dimensione di pagina predefinita del server.

## Issue, milestone, release — GitHub e Forgejo

Sfoglia le issue e apri una scheda completa per una di esse: corpo, commenti,
etichette, assegnatari, milestone, campi dei Projects v2, chiusura e riapertura,
e **crea un branch per questa issue** (con la denominazione affidata all'AI). Le
milestone mostrano l'avanzamento e le proprie issue. Le release sono sfogliabili
con una pagina di changelog.

**Pull request collegate** risponde a «qualcuno la sta già sistemando?»: le PR
che chiuderanno la issue, o che l’hanno chiusa — una parola chiave in stile
`Closes #N` o un collegamento manuale nel riquadro *Development* di GitHub —
prima le aperte, poi le unite, poi le chiuse. Una PR che si limita a *menzionare*
la issue resta fuori di proposito, e così tutto ciò che va oltre le prime 50. Una
di questo repository si apre in una scheda PR; una di un altro repository si apre
nel browser. Un token che non può leggere le pull request del repository (un
token fine-grained senza *Pull requests: read*) riceve un discreto «impossibile
caricare» invece di un falso «nessuna».

Su un server [Forgejo](#forgejo) funzionano gli stessi elenchi e le stesse
pagine, con il token Forgejo del profilo. Due cose sono solo di GitHub: i campi
di Projects v2 restano vuoti, e la sezione delle pull request collegate non
viene mostrata. Le release elencano le più recenti, non tutta la storia.

## In attesa della tua revisione

Nell’elenco delle pull request della barra laterale, un 👁 segna le PR in cui
**tu** sei revisore e non hai ancora risposto — su GitHub, GitLab e Forgejo allo
stesso modo. Chi sei «tu» viene chiesto all’host con la credenziale del profilo e
ricordato per dieci minuti. Un token che non può leggere il proprio utente (senza
`read:user` su Forgejo, ad esempio) non segna nulla.

![Pull request in attesa della tua revisione, segnate con un occhio](../../screenshots/pr-awaiting-review.webp)

Con **Impostazioni → Generali → Notifiche di sistema** attivo, una pull request di GitLab o
Forgejo che *inizia* ad attenderti ne genera una; un clic apre la pagina della PR.
Il primo sguardo a un repository prende solo nota di ciò che già attende, quindi
aprire l’app non ripropone l’arretrato. Le richieste di revisione di GitHub sono
lasciate alla sua casella delle notifiche, più sotto, che le annuncia già.

## Notifiche — GitHub e Forgejo

Tutta la tua posta in arrivo — richieste di revisione, menzioni, attività della
CI — su ogni repository, con i filtri non letti/tutte e la marcatura come letto.
La campanella nella barra degli strumenti porta un badge dei non letti, e
notifiche desktop opzionali scattano quando ti viene chiesta una revisione o la
CI finisce.

Se il profilo attivo ha un server Forgejo, le sue notifiche entrano nello stesso
elenco, dalle più recenti, e vengono segnate come lette su quel server. Forgejo
non dice *perché* sei stato notificato, quindi quelle righe non hanno un motivo e
non generano mai una notifica di sistema — la decide il motivo.

## Token

Token per profilo per più account o organizzazioni, conservati nel portachiavi
del tuo sistema operativo. GitHuttBr può anche prendere in prestito quello che il
tuo **credential helper di git** già custodisce, quindi un'organizzazione per cui
ti sei già autenticato spesso non richiede alcuna configurazione. Vedi
[Sicurezza e segreti](security.md).

Ogni profilo **collega il proprio account**. In Impostazioni → Account collegati,
**Collega al profilo** cerca un accesso già presente sulla macchina — il credential
helper di git, poi l'account attivo di **GitHub CLI**, poi la finestra di
accesso dell'helper — e collega quell'account al profilo. Nulla è condiviso
implicitamente: un nuovo profilo parte disconnesso, e un account che un altro
profilo ha già collegato viene rifiutato. Per collegare un secondo account
GitHub, aggiungilo a gh (`gh auth login`), rendilo attivo (`gh auth switch`) e
accedi dall'altro profilo — oppure incolla il token di quell'account. Git non
chiede mai nome utente e password in un terminale.

La pagina indica se la connessione è il token del profilo, il suo collegamento
all'helper di git o a GitHub CLI, e **Disconnetti** la annulla solo per questo
profilo: un token viene cancellato (resta valido sul servizio finché non lo
revochi lì), un collegamento viene rimosso (l'accesso resta in gh o nell'helper).

L'API del servizio — pull request, issue, CI — e fetch, pull e push di git via
https usano il token o l'account collegato del profilo. La credenziale arriva a
git solo per quel comando, limitata all'host del remoto, e non viene mai scritta
in `.git/config`. Un profilo senza nessuno dei due lascia git al suo credential
helper. Azure DevOps, GitLab e Bitbucket si collegano tramite il credential
helper di git — Git Credential Manager conserva più account per servizio — o
usano un token per profilo. Un collegamento indica un account per servizio,
quindi organizzazioni che richiedono account diversi vogliono un profilo
ciascuna.

**Vedi anche:** [Branch impilate](stacks.md) · [Funzioni AI](ai.md)
