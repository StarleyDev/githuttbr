---
title: Hosting e pull request
category: Sincronizzazione e più repo
order: 56
summary: Crea PR ovunque; su GitHub e GitLab puoi anche recensirle e fonderle.
keywords: chiudi pull request riapri abbandona rifiuta bozza pronta per la revisione torna a bozza revisori assegnatari etichette richiedi revisione close pull request reopen abandon decline draft ready for review mark ready move to draft pull request PR merge request reviewers assignees labels request review GitHub GitLab Bitbucket Azure DevOps review revisione approva merge issue GitHub Enterprise Server GHES self-hosted on-premises self-managed server GitLab più istanze GitLab Data Center Stash HTTP access token
source: eac4cc7ddcc7022edd096f72429e98fe52fc9b31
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
| **Descrizione** | L’editor Markdown con **Bozza con l’AI** accanto all’etichetta. La scrittura parte da una decina di righe e il bordo inferiore si trascina per allungarla; l’anteprima parte alta uguale e scorre all’interno, così una descrizione lunga non allarga mai la finestra |
| **Revisori, Assegnatari, Etichette** | Una riga ciascuno in un’unica scheda: le scelte come chip, poi **+ aggiungi** per scriverne e sceglierne altre |
| **Opzioni** | **Crea come bozza** e **Apri nel browser dopo la creazione**, affiancate |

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

### Cosa conta il precompilato

Il titolo, il corpo e **Bozza con l’AI** descrivono ciò che l’host mostrerà come
modifiche della pull request, quindi vengono misurati come li misura l’host:
rispetto alla copia **del remoto** del branch di destinazione (`origin/main`), non
al tuo `main` locale. Conta dopo un `git pull origin main` su un branch di
funzionalità: il merge porta dentro il lavoro dell’upstream mentre il tuo `main`
locale resta dov’era, e un confronto con il branch locale elencherebbe ogni
commit dell’upstream come se fosse tuo.

- All’apertura, la finestra fa il fetch di quel solo branch dal remoto — in
  silenzio, senza chiedere password e con un timeout breve — così il confronto è
  aggiornato.
- Vengono elencati solo i tuoi commit. I commit di merge restano fuori, e così
  tutto ciò che la destinazione del remoto contiene già.
- Il diff che legge l’AI sono le modifiche del branch da quando si è staccato
  dalla destinazione remota (`git diff origin/main...feature`).
- Il remoto è quello su cui la finestra crea la PR; se non corrisponde nessuno,
  il remoto upstream del branch di origine, altrimenti `origin`.

*Limiti:* offline, o quando il remoto rifiuta il fetch, il confronto usa
l’ultimo `origin/main` scaricato e una piccola nota sotto i selettori dei branch
lo dice — se nel frattempo l’upstream è andato avanti, l’elenco può includere
commit che l’host non includerebbe. Quando il remoto non ha affatto quel branch,
al suo posto c’è il branch locale, anche qui con una nota. Il fetch aggiorna
`origin/<destinazione>` e nient’altro; i tuoi branch locali non vengono mai
spostati. La pull request in sé non ne risente in nessun caso: l’host calcola i
propri commit.

### Dopo aver premuto Crea

La nuova pull request compare nell’app: la sezione **PULL REQUEST** della barra
laterale si aggiorna subito, e un messaggio — *Creata la PR #12. Seguila in PULL
REQUEST nella barra laterale.* — porta un link **Vedi nell’app** che la apre nella
sua pagina, la stessa che apre un clic nell’elenco (vedi
[Revisione](#revisione--github-e-gitlab) per cosa mostra lì ogni host).

Il browser resta chiuso, a meno che tu non lo chieda. Spunta **Apri nel browser
dopo la creazione** e si apre anche la pagina della nuova richiesta sull’host,
come prima che questa opzione esistesse. La scelta viene ricordata su questo
computer per la pull request successiva; all’inizio è disattivata.

**Apri nel browser**, in basso a sinistra, è un’altra cosa: non crea nulla qui e
apre la pagina *compare* dell’host con i due branch già inseriti.

*Limiti:* la sezione elenca le pull request di `origin`. Se la finestra è stata
aperta per un altro remoto, **Vedi nell’app** apre comunque la nuova richiesta,
ma la sezione non la elenca. Il messaggio con il link sparisce dopo qualche
secondo; la richiesta è poi a un clic nella sezione (origin) o sull’host.

### Revisori, assegnatari ed etichette

Una pull request aperta senza revisori aspetta che qualcuno se ne accorga; una
aperta senza etichette salta lo smistamento su cui il team fa affidamento. Per
questo la finestra li chiede subito, come selettori: digita parte di un login, di
un nome o di un’etichetta, apri l’elenco con ↓ (o Invio), scegli con ↑/↓ e Invio
(o con il mouse), e ogni scelta diventa un chip che × — o Backspace in un campo
vuoto — rimuove. Invio non aggiunge mai una riga che non vedi: con l’elenco
chiuso si limita ad aprirlo, e mentre un metodo di input (giapponese, cinese,
coreano) sta componendo, i tasti sono suoi. Tab passa oltre e chiude l’elenco. Le
etichette mostrano il loro colore, le persone la foto, quando l’host la fornisce.

Il testo rimasto in un campo quando premi **Crea** non viene buttato. Se indica
esattamente una riga dell’elenco (un login o un’etichetta, senza distinguere
maiuscole e minuscole) viene aggiunta quella riga; se il campo accetta voci
digitate (una nuova etichetta, o un login dove l’elenco non è stato letto) il
testo viene aggiunto così com’è. Un campo che accetta solo righe dell’elenco non
ha niente da aggiungere, quindi lì il testo senza corrispondenze viene scartato
invece di bloccare la creazione. Un login si può digitare con la sua `@`: `@ana`
viene inviato come `ana`.

Tutti e tre sono facoltativi. Lasciali vuoti e la richiesta è esattamente quella
che l’app ha sempre inviato. Le scelte vengono lette all’apertura della finestra
— nel frattempo compare una piccola riga *Caricamento…* — e tenute per qualche
minuto, così riaprire la finestra non interroga di nuovo l’host. Questa memoria è
per account: cambia profilo, o cambia un token, e gli elenchi vengono riletti. Se
succede con la finestra aperta, anche le scelte fatte fin lì vengono azzerate —
persone ed etichette scelte dagli elenchi di un account non vengono mai inviate a
nome di un altro.

Leggere le scelte non tocca mai le tue credenziali salvate. Se il token non può
leggere un elenco — un PAT di Azure DevOps con il solo ambito Code, per esempio,
che non legge i team — quel campo lo dice e il resto della finestra funziona come
prima; l’accesso git salvato che usano la pull request e i tuoi push resta
intatto.

Lo stesso vale dopo la creazione. Solo la creazione stessa può sostituire un
accesso git salvato che l’host ha rifiutato (e una sola volta); le chiamate che
seguono — etichette di Azure DevOps, revisori, assegnatari ed etichette di GitHub
— usano l’accesso con cui la creazione è riuscita e non rimuovono mai una
credenziale salvata. Un’etichetta che Azure DevOps rifiuta perché il tuo account
non può creare definizioni di tag costa le etichette, niente di più.

Un remoto su un Bitbucket Data Center il cui percorso l’app non riesce a leggere
come repository (`<server>/scm/PROJECT/repo.git`) viene rifiutato con un messaggio
che lo dice. Non ripiega mai su bitbucket.org, quindi il token del Data Center non
viene mai inviato lì.

Ogni host accetta un insieme diverso, e la finestra mostra solo i campi che l’host
del repository supporta:

| Host | Revisori | Assegnatari | Etichette | Le scelte vengono da |
|---|---|---|---|---|
| **GitHub**, GitHub Enterprise Server | ✓ | ✓ | ✓ | Gli utenti assegnabili del repository; le sue etichette, o una nuova digitata |
| **GitLab**, gitlab.com e self-managed | ✓ | ✓ | ✓ | I membri del progetto, ereditati compresi; le sue etichette, o una nuova digitata |
| **Azure DevOps** | ✓ | — | ✓ | I team del progetto e i loro membri; le etichette si digitano liberamente |
| **Bitbucket** (bitbucket.org) | ✓ | — | — | I membri del workspace, altrimenti i revisori predefiniti del repository |
| **Bitbucket Data Center** | ✓ | — | — | Gli utenti che possono leggere il repository |
| **Forgejo** | — | — | — | Non viene mostrato nessun campo |

Come li imposta ciascuno:

- **GitHub** apre prima la pull request e poi richiede i revisori, aggiunge gli
  assegnatari e applica le etichette: tre chiamate dopo la creazione.
- **GitLab**, i revisori di **Azure DevOps** ed entrambi i **Bitbucket** li
  inviano con la creazione stessa. Le etichette di Azure seguono, una chiamata
  ciascuna.
- Se **Azure DevOps** o uno dei due **Bitbucket** rifiuta la creazione per via dei
  revisori — qualcuno senza accesso, l’autore, un account nel frattempo rimosso —
  l’app crea la pull request un’altra volta senza di loro e ti avvisa che i
  revisori non sono stati impostati. Riprova solo dopo una risposta di
  validazione (400 o 409, o il 404 del Data Center per un nome utente che non
  conosce) che significa che non è stato creato nulla, quindi una pull request non
  viene mai aperta due volte; un errore di accesso, un errore del server o una
  connessione persa vengono riportati così come sono, e un rifiuto che l’host
  attribuisce a un altro campo (bitbucket.org) o a un’altra causa (una pull
  request duplicata sul Data Center) non viene ritentato.

*Limiti:*

- **Non vieni proposto come revisore di te stesso** su GitHub né su Bitbucket:
  entrambi rifiutano l’autore. GitLab e Azure DevOps lo consentono, quindi lì
  compari.
- **Gli elenchi si fermano a mille** persone o etichette, lette 100 alla volta.
  Azure DevOps legge i membri dei primi dieci team del progetto (fino a 500
  ciascuno); ogni team viene comunque proposto come revisore a sé. Un elenco di
  Bitbucket Data Center si ferma agli stessi mille. Su bitbucket.org, quando il
  token non può elencare i membri del workspace e al loro posto vengono proposti
  solo i revisori predefiniti del repository, l’elenco viene segnalato allo
  stesso modo. Un elenco troncato per uno di questi motivi — o da un team i cui
  membri non sono stati letti — dice *Questo elenco potrebbe essere incompleto*
  sotto il campo, così un nome mancante non viene scambiato per qualcuno senza
  accesso.
- **Si possono digitare nuove etichette** su GitHub, GitLab e Azure DevOps: un
  nome che non è nell’elenco viene proposto come *Aggiungi “…”*, e l’host crea
  l’etichetta. Azure DevOps non ha alcun elenco di etichette da leggere, quindi lì
  il campo è solo da digitare. Non ha assegnatari.
- **Bitbucket non ha assegnatari né etichette** sulle pull request, né in cloud
  né sul Data Center.
- **Un elenco che il token non può leggere** — un token GitLab senza l’ambito
  giusto, un token Bitbucket che non può elencare i membri del workspace su un
  repository senza revisori predefiniti — riceve una nota che lo dice, e la pull
  request si può creare comunque. Dove una persona è indicata dal login (GitHub,
  Bitbucket Data Center), il campo resta utilizzabile: digita il login e premi
  Invio. Dove l’host vuole un id interno (GitLab, bitbucket.org, revisori di
  Azure DevOps) che nessuno potrebbe digitare, il campo è disattivato. Le
  etichette si possono sempre digitare.
- **Una scelta che l’host rifiuta a cose fatte** non annulla la pull request:
  viene creata, elencata (e aperta nel browser, se l’hai spuntato) come al
  solito, e un secondo messaggio dice cosa non è stato possibile impostare
  (*revisori*, per esempio), così puoi aggiungerlo sull’host. Questo copre GitHub
  che rifiuta una richiesta di revisione, GitHub che salta in silenzio un
  assegnatario che non accetta (gli assegnatari della sua risposta vengono
  confrontati con le tue scelte), GitLab che scarta in silenzio un revisore senza
  accesso, un revisore che Azure DevOps o Bitbucket rifiuta in blocco (vedi il
  nuovo tentativo sopra), e un host che lascia fuori un revisore scelto. I
  revisori che l’host aggiunge da sé — i revisori predefiniti di Bitbucket, per
  esempio — non contano come tue scelte: ogni scelta viene cercata per nome o id.

Funziona su **GitHub, GitLab, Bitbucket e Azure DevOps**. Le PR/MR aperte di
tutti e quattro sono elencate nella barra laterale.

Puoi partire dal [confronto fra branch](merging.md#compare-any-two-refs), dal
grafo, dal `+` nel pannello delle PR, oppure da una issue (che compila
`Closes #N`).

Il confronto fra branch offre **Crea una PR…** solo quando il profilo usato dal
repository ha con cosa accedere a quell’host: un token, o un accesso collegato.
Subito dopo l’avvio, mentre i token salvati sono ancora chiusi nel portachiavi,
offre comunque il pulsante invece di interrogare il portachiavi solo per
disegnarlo: il clic sblocca l’archivio, e la finestra dice chiaramente se lì non
c’è nessun account.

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

> **Beta.** il supporto per GitLab self-managed è nuovo nella 4.38 ed è stato provato contro
> server simulati, non ancora contro un vero GitLab self-managed. Se qualcosa qui non funziona
> sul tuo — accesso, clonazione, pull request, gli elenchi dei revisori —
> [apri una issue](https://github.com/StarleyDev/githuttbr/issues) con la versione del server
> e quello che hai visto. Lascia fuori token e indirizzi privati.

Il GitLab di un’azienda vive a un indirizzo suo, e molti lavorano con più di uno:
gitlab.com per l’open source e il server aziendale per il lavoro, o due server
aziendali dopo una fusione. Un profilo li tiene tutti insieme — gitlab.com più un
elenco di server self-managed, ciascuno con il proprio token — così nessuno deve
cambiare profilo per passare dall’uno all’altro.

gitlab.com è il token in cima a **Impostazioni → Account collegati → GitLab**.
Sotto, in **GitLab self-managed**, digita l’indirizzo di un server — per esempio
`gitlab.example.corp`, o `https://example.net/gitlab` per uno servito sotto un
percorso —, premi **Aggiungi server** e incolla un token per quel server. La riga
dice con quale account accede il token.

![L’elenco dei GitLab self-managed nelle Impostazioni, con due server aggiunti e un indirizzo http semplice rifiutato](../../screenshots/gitlab-servers.webp)

Da lì in poi, un remoto su uno di quei server è GitLab: le merge request vengono
elencate, aperte, revisionate e unite, e push, fetch e clonazione accedono con il
token di quel server. Il browser di clonazione e *crea repository* ricevono un
selettore **Server** con gitlab.com e ogni server del profilo.

**Ogni token va solo al proprio GitLab.** Quale token riceve un remoto dipende da
dove si trova il remoto: i remoti di gitlab.com ricevono il token di gitlab.com,
un remoto su un server dell’elenco riceve il token di quel server, e qualunque
altro host non riceve nulla — l’app non indovina mai che un host sconosciuto «è
probabilmente GitLab». Un token di gitlab.com non arriva mai a un server
aziendale, il token di un server non arriva mai a un altro, e nessuno dei due
arriva mai a gitlab.com. Quando due server condividono un host, per i remoti
https vince quello con il percorso più lungo (`example.net/gitlab` prima di
`example.net`). I token sono conservati nel portachiavi del sistema come tutti
gli altri, archiviati sotto l’indirizzo del loro server, e restano fuori da
un’esportazione delle impostazioni a meno che tu non spunti l’opzione per
includere i segreti.

**Crea un token su …** apre la pagina dei token di quel server con `api` e
`write_repository` già selezionati. Un token di sola lettura si collega senza
problemi e poi fallisce al primo push.

**Aggiornare da un GitLab per profilo.** Prima che esistesse questo elenco, un
profilo aveva un solo *indirizzo GitLab* e il suo token apparteneva a
quell’indirizzo. Un profilo così — su disco, in una vecchia esportazione delle
impostazioni o nell’archivio cifrato dei token — viene convertito la prima volta
che viene letto: l’indirizzo diventa il primo server dell’elenco e mantiene il suo
token (e, se il profilo accedeva tramite un login di questo computer, quel
collegamento). Il campo di gitlab.com resta poi vuoto, pronto per un token
gitlab.com tutto suo. Niente viene inviato dove prima non andava: un token viene
spostato solo all’istanza che l’ha emesso, e uno di cui non si può stabilire
l’emittente viene scartato invece che indovinato — reinseriscilo se un server
mostra *Non collegato* dopo l’aggiornamento.

Limiti:

- **Solo https.** Un indirizzo `http://` semplice viene rifiutato, perché il token
  attraverserebbe la rete in chiaro. Lo stesso vale per un indirizzo con nome
  utente o password (il token ha il suo campo), o con `?` o `#`.
- **I server accedono con un token.** *Collega al profilo* trova un accesso a
  gitlab.com; per un server, incolla un personal access token. Il credential
  helper di git continua a rispondere per push e fetch dove il profilo non ha
  nulla, come sempre.
- Via ssh si confronta l’host, non il percorso, quindi due server sullo stesso
  host sotto percorsi diversi non si distinguono per un remoto ssh.
- Gli avatar dei remoti vengono disegnati solo per gitlab.com e github.com. Un
  remoto self-managed riceve l’icona semplice, così i nomi dei suoi gruppi non
  vengono mai inviati a un host pubblico.

## GitHub Enterprise Server

> **Beta.** il supporto per GitHub Enterprise Server è nuovo nella 4.38 ed è stato provato
> contro server simulati, non ancora contro un vero GitHub Enterprise Server. Se qualcosa qui
> non funziona sul tuo — accesso, clonazione, pull request, gli elenchi dei revisori —
> [apri una issue](https://github.com/StarleyDev/githuttbr/issues) con la versione del server
> e quello che hai visto. Lascia fuori token e indirizzi privati.

Un GitHub aziendale che gira su server propri — GitHub Enterprise Server, a un
indirizzo come `github.acme.corp` — parla la stessa API di github.com, solo in un
posto diverso: REST sotto `https://<host>/api/v3`, GraphQL su
`https://<host>/api/graphql`. Senza dirlo all’app, un remoto su un host così è «un
server git qualsiasi»: push e fetch funzionano, ma niente pull request, issue o
check.

Aggiungi il server in **Impostazioni → Account collegati → GitHub → GitHub
Enterprise Server**: digita il suo indirizzo, premi **Aggiungi server** e incolla
un token per quel server. La riga dice con quale account accede il token. Un
profilo può contenere più server, ciascuno con il proprio token, accanto al suo
token di github.com.

![L’elenco GitHub Enterprise Server nelle Impostazioni, con un server aggiunto e un indirizzo http semplice rifiutato](../../screenshots/github-enterprise.webp)

Da lì in poi, un remoto il cui host è quel server è GitHub:

| Funziona sul server | Note |
|---|---|
| Pull request aperte, la pagina della pull request, check, revisione, commento, merge | Come su github.com |
| Creare una pull request, con revisori, etichette e assegnatari | |
| Issue, milestone, release, creare un branch per una issue | |
| Pull request collegate e campi Projects su una issue | GraphQL; vedi i limiti |
| Stato CI nel grafo e nell’elenco delle pull request | |
| Link a commit, tag e confronto | Si aprono sul server, non su github.com |
| Push, fetch e clonazione via https | Con il token di quel server |
| Il browser di clonazione e *crea repository* | Sul server che scegli |

**Ogni token va solo al proprio server.** Il token di github.com non viene mai
inviato a un Enterprise Server, il token di un server non viene mai inviato a un
altro, e un server che non è nell’elenco non riceve nulla — l’app non indovina mai
che un host sconosciuto «è probabilmente GitHub». E un host non conta come
github.com solo perché finisce così: il token di github.com va soltanto a
`github.com`, `api.github.com`, `gist.github.com` e `ssh.github.com` (ssh sulla
porta 443) — lo stesso vale per `gitlab.com` (più `altssh.gitlab.com`) e
`bitbucket.org` (più `api.bitbucket.org` e `altssh.bitbucket.org`); qualsiasi
altro sottodominio è un host sconosciuto. La porta del server fa parte della sua
identità in https, quindi `ghe.example.corp:8443` e `ghe.example.corp` sono due
server. I token sono conservati nel portachiavi del sistema come tutti gli altri,
e restano fuori da un’esportazione delle impostazioni a meno che tu non spunti
l’opzione per includere i segreti.

**Crea un token su …** apre la pagina dei token del server con l’ambito `repo` già
selezionato, che copre pull request, issue, check e push. Aggiungi `workflow` se
fai push di modifiche a `.github/workflows`, e `read:org` se la policy del server
nasconde l’appartenenza alle organizzazioni senza di esso. Funzionano anche i
token fine-grained, se il tuo server li offre; dai loro accesso in lettura e
scrittura a *Contents*, *Pull requests* e *Issues*.

Limiti:

- **Solo https.** Un indirizzo `http://` viene rifiutato, perché il token
  attraverserebbe la rete in chiaro. Gli indirizzi interni e privati vanno bene —
  è lì che vive la maggior parte degli Enterprise Server.
- **Solo l’indirizzo.** Un percorso, una query, o nome utente e password
  nell’indirizzo vengono rifiutati. github.com stesso si configura sopra l’elenco,
  non al suo interno.
- **I server più vecchi non hanno le funzioni più nuove.** Ogni versione del
  server porta l’API del suo tempo. Ciò che un server non ha viene omesso in
  silenzio invece di far fallire la pagina: pile native, pull request collegate di
  una issue (mostrano «impossibile caricare») e campi Projects restano vuoti su un
  server precedente a loro.
- **Non su un server:** la casella delle notifiche e il caricamento di una chiave
  SSH restano di github.com, e *Collega al profilo* (GitHub CLI o l’helper di git)
  collega solo account github.com — un server usa sempre un token.
- GitHub Enterprise Cloud con residenza dei dati (`<name>.ghe.com`) non è coperto:
  la sua API vive a un indirizzo diverso, quindi l’elenco lo rifiuta. Enterprise
  Cloud su github.com stesso è semplicemente github.com.

## Bitbucket Data Center

> **Beta.** il supporto per Bitbucket Data Center è nuovo nella 4.38 ed è stato provato contro
> server simulati, non ancora contro un vero Bitbucket Data Center. Se qualcosa qui non funziona
> sul tuo — accesso, clonazione, pull request, gli elenchi dei revisori —
> [apri una issue](https://github.com/StarleyDev/githuttbr/issues) con la versione del server
> e quello che hai visto. Lascia fuori token e indirizzi privati.

Bitbucket Data Center — e Bitbucket Server, il suo predecessore, che ne condivide
l’API — è il Bitbucket che un’azienda gestisce in proprio, a un indirizzo come
`bitbucket.acme.corp`, spesso sotto un percorso come `/bitbucket`. Non è
bitbucket.org con un altro nome: ha la sua API REST
(`https://<host>[/<path>]/rest/api/…`), progetti invece di workspace, e token
propri. Senza dirlo all’app, un remoto su un server così è «un server git
qualsiasi»: push e fetch funzionano se git riesce ad accedere da solo, ma non ci
sono pull request né stato delle build.

Aggiungi il server in **Impostazioni → Account collegati → Bitbucket → Bitbucket
Data Center**: digita l’indirizzo a cui apri Bitbucket — con il suo percorso, se
ne ha uno —, premi **Aggiungi server** e incolla un HTTP access token per quel
server. La riga dice con quale utente accede il token. Un profilo può contenere
più server, ciascuno con il proprio token, accanto alla sua credenziale di
bitbucket.org.

![L’elenco Bitbucket Data Center nelle Impostazioni, con un server sotto un context path aggiunto e un indirizzo http semplice rifiutato](../../screenshots/bitbucket-data-center.webp)

Da lì in poi, un remoto su quel server è Bitbucket Data Center — l’URL di
clonazione https (`https://<host>[/<path>]/scm/<project>/<repo>.git`), quello ssh
(`ssh://git@<host>:7999/<project>/<repo>.git`) e i repository personali (`~user`)
allo stesso modo:

| Funziona sul server | Note |
|---|---|
| Pull request aperte nella barra laterale, con stato delle build e un 👁 su quelle che aspettano te | Ogni pagina dell’elenco, non solo la prima |
| La pagina della pull request: conversazione, commenti di riga, file modificati e i loro diff, check | |
| Commentare, rispondere in un thread di riga, approvare, chiedere modifiche | Il verdetto viene impostato prima e il testo della revisione pubblicato dopo, così un verdetto fallito non lascia un commento orfano |
| Merge | La pagina mostra il veto di un merge check (*Requires 2 approvals*, …) con le parole del server, separato dai conflitti veri, e tiene **Unisci** disattivato finché non si sblocca; i check vengono richiesti di nuovo prima del merge e con un veto non viene unito nulla |
| Creare una pull request | Titolo, descrizione, bozza; origine e destinazione nello stesso repository |
| Stato delle build nel grafo | Una richiesta trova i commit che hanno build, poi vengono letti solo quelli. Nell’elenco delle pull request, le 50 teste più recenti con build vengono lette per intero; le righe più vecchie non ne mostrano |
| Push, fetch e clonazione via https | Con il token di quel server — anche **Clona → URL**, per un indirizzo sotto un server dell’elenco, con il profilo scelto nella finestra di clonazione, a cui poi viene legato il nuovo repository |
| La pagina *crea pull request* nel browser | Si apre sul server, sotto il suo percorso |

**Ogni token va solo al proprio server.** La credenziale di bitbucket.org non
viene mai inviata a un Data Center, il token di un server non viene mai inviato a
un altro, e un host che non è nell’elenco non riceve nulla. In https la porta *e*
il percorso fanno parte dell’identità di un server: `bitbucket.acme.corp/bitbucket`
e `bitbucket.acme.corp` sono due server. In ssh, che non ha percorso e ha una sua
porta, si confronta il nome host. I token sono conservati nel portachiavi del
sistema come tutti gli altri, e restano fuori da un’esportazione delle
impostazioni a meno che tu non spunti l’opzione per includere i segreti.

**Un Data Center che condivide il nome host con un altro server.** Quando un
GitLab self-managed, un Forgejo o un GitHub Enterprise Server vive sullo stesso
nome host — `git.acme.corp` per GitLab, `git.acme.corp:7990` o
`git.acme.corp/bitbucket` per il Data Center —, un remoto https appartiene al
server sotto il cui indirizzo completo (porta e percorso compresi) si trova, e
vince il percorso più lungo. Un remoto ssh dice meno. Scritto
`ssh://git@git.acme.corp:7999/…`, è il Data Center. Un remoto che arriva alla porta
22 — la forma breve `git@git.acme.corp:team/app.git`, che non può nemmeno indicare
una porta, e `ssh://git@git.acme.corp/…` o `ssh://git@git.acme.corp:22/…` — arriva
al demone ssh sulla porta 22, non alla 7999 del Data Center, e conta come l’*altro*
provider di quel nome host, purché ce ne sia esattamente un altro. Un remoto
`ssh://` su qualsiasi altra porta, in un nome host condiviso da due provider,
resta non riconosciuto — niente pull request e nessun token offerto — invece di
essere indovinato, e la sezione Pull request lo dice invece di mostrare un elenco
vuoto. In quella configurazione usa il remoto https.

Il limite: un remoto sulla porta 22 viene letto in base a ciò che git stesso ne
farebbe. Se il tuo `~/.ssh/config` manda quel nome host alla porta 7999, l’app non
legge quel file e tratta il remoto come dell’altro provider. Scrivi il remoto
come `ssh://git@host:7999/…`, o usa https.

**Due provider sullo stesso indirizzo.** Se due provider nelle Impostazioni
indicano esattamente lo stesso indirizzo di server — lo stesso GitLab aggiunto di
nuovo come Forgejo, per esempio —, anche lì un remoto https non si può
distinguere, e non riceve token. La sezione Pull request dice che il server è
configurato sotto due provider; rimuovi quello sbagliato.

**Percorsi che potrebbero voler dire due cose.** Un remoto il cui percorso
contiene una barra, una barra rovesciata o un punto codificati (`%2F`, `%5C`,
`%2E`), qualsiasi altra lettera o cifra semplice codificata, una barra rovesciata
letterale, o un segmento `.` o `..` non corrisponde a nessun server, e non gli
viene offerto alcun token. Un reverse proxy davanti al server può decodificare un
percorso così e instradarlo altrove rispetto a dove sembra andare —
`https://git.acme.corp/bitbucket%2F..%2Fteam/app.git` sembra il Data Center ma può
finire sul GitLab alla radice. Gli escape normali come `%20` vanno bene.

**Il token.** Crea un HTTP access token in Bitbucket (il tuo avatar → *Manage
account* → *HTTP access tokens*; **Crea un token su …** apre quella pagina).
Dagli **Project read** e **Repository write**: coprono elencare, revisionare e
unire le pull request, e fare push. **Repository read** basta per vedere le pull
request e fare pull, ma non per approvare, unire o fare push. Funziona anche un
token di progetto o di repository, con gli stessi permessi.

**Tipo di token e nome utente.** Git invia un nome utente insieme al token, e
quale dipende da chi è il token — la pagina
[HTTP access tokens](https://confluence.atlassian.com/bitbucketserver/http-access-tokens-939515499.html)
di Atlassian fissa la regola. L’app non indovina mai il tipo: è quello che scegli,
e resta finché non lo cambi.

| Tipo di token | Nome utente che invia git |
|------------|---------------------|
| **Non impostato** (il predefinito) | Il campo **Nome utente**; se è vuoto, quello nell’URL del remoto (gli URL di clonazione di Bitbucket stesso sono `https://<tu>@<host>/scm/…`); senza nessuno dei due, `x-token-auth` |
| **Token personale** | Il campo **Nome utente**, altrimenti quello nell’URL del remoto — mai `x-token-auth`. Senza nessuno dei due non viene inviata alcuna credenziale: git riporta l’accesso fallito, e la verifica di accesso del remoto dice che il token ha bisogno di un nome utente |
| **Token di progetto o repository** | Sempre `x-token-auth`, che Bitbucket richiede per questi token — anche quando l’URL del remoto riporta chi l’ha copiato. Il campo **Nome utente** è disattivato |

*Non impostato* copre entrambi i tipi purché l’URL del remoto sia uno semplice per
un token di progetto, o riporti il tuo nome per uno personale. Scegli un tipo
quando non è così: un token di progetto clonato da un URL che riporta una persona
richiede **Token di progetto o repository**. Per un token personale, appena la
riga dice *Connesso come …*, un pulsante **Usa …** inserisce il nome che il server
ha riportato (non viene offerto per un token di progetto, il cui account è
l’utente bot del server). Approvare e chiedere modifiche trovano lo *slug* del tuo
account sul server (un nome in stile email `jdoe@corp.com` ha lo slug
`jdoe_corp.com`), quindi funzionano anche con nomi così. Quando il server non
lascia cercare utenti al token, un nome semplice viene provato come slug, e
tenuto solo se il server risponde per esso — Atlassian non documenta come uno slug
derivi da un nome, quindi non viene dato per scontato. Se non si trova nessuno
slug, **Approva** funziona comunque tramite la vecchia risorsa di approvazione, che
non ne ha bisogno; **Chiedi modifiche** dice allora che il tuo utente non è stato
trovato, e va fatto sul server.

**Unire.** La pagina della PR chiede al server se la pull request si può unire
prima di attivare **Unisci**. Un merge check che rifiuta (per esempio *Requires 2
approvals*) viene mostrato con le parole del server; un rifiuto per cui il server
non dà motivi viene mostrato come tale, e **Unisci** resta disattivato in
entrambi i casi.

![Una pull request del Data Center il cui merge check chiede un’altra approvazione, con Unisci disattivato](../../screenshots/bitbucket-merge-blocked.webp)

Le build che il server riporta come *cancelled* o *unknown* vengono contate con
quei nomi nell’elenco delle pull request, non come saltate.

Limiti:

- **Solo https, e solo l’indirizzo.** Un indirizzo `http://` viene rifiutato,
  perché il token attraverserebbe la rete in chiaro; lo stesso vale per nome
  utente e password nell’indirizzo, o per un percorso che non è quello del server
  (un indirizzo di progetto, repository o REST incollato). Gli indirizzi interni e
  privati vanno bene.
- **Scritto sulla documentazione, non su un server vero.** Le chiamate seguono il
  riferimento REST di Bitbucket Data Center di Atlassian (la documentazione 10.x e
  la sua API `latest`). Le versioni più vecchie di Bitbucket Server e i server con
  plugin che cambiano queste risorse possono comportarsi diversamente. Ciò che il
  server non offre viene omesso in silenzio — niente stato delle build, niente
  merge check — invece di far fallire la pagina.
- **ssh su un altro nome host.** L’app riconosce un remoto ssh dal nome host del
  server stesso. Un’azienda che serve ssh con un nome diverso (per esempio
  `git.acme.corp` accanto a `bitbucket.acme.corp`) ha push e fetch, ma niente pull
  request per quei remoti; clona via https, o imposta il remoto sull’URL https, per
  avere entrambi.
- **Un certificato di una CA aziendale** (o autofirmato) è una lacuna nota. Git lo
  verifica con le proprie impostazioni (`http.sslCAInfo`), quindi push e fetch
  funzionano appena git se ne fida; le chiamate API dell’app si fidano solo dei
  certificati che porta con sé, quindi pull request e stato delle build possono
  non caricarsi con un server così. L’app non propone mai di saltare la verifica.
- **Non coperto:** i revisori predefiniti non vengono aggiunti quando si crea una
  pull request da qui (aggiungili sul server, o aprila nel browser); non puoi
  ritirare un’approvazione dall’app; il browser di clonazione e *crea repository*
  restano di bitbucket.org; i link Jira, le attività e lo stato «risolto» dei
  thread di commento non vengono mostrati; le voci *Vedi su GitHub* del menu del
  commit sono solo per GitHub.
- **Bitbucket Cloud non cambia.** bitbucket.org mantiene il suo token sopra
  l’elenco, e funziona come prima.

## Forgejo

Imposta l’indirizzo dell’istanza prima di inserirne il token. Cambiare l’indirizzo cancella l’accesso precedente.
Il campo del token resta chiuso finché l’indirizzo sopra non è un indirizzo https valido, e lo dice
sotto il campo; cosa c’è di sbagliato nell’indirizzo compare in rosso sotto l’indirizzo stesso.

![Un indirizzo Forgejo che non è https, e il campo del token sotto che dice perché è chiuso](../../screenshots/forgejo-address-needed.webp)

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

### Verificare un token

Ogni token che digiti — nella scheda di un servizio o nella riga di un server
(GitHub Enterprise Server, GitLab self-managed, Bitbucket Data Center) — viene
verificato chiedendo all’host a chi appartiene. La risposta è una di tre, e
significano cose diverse:

| Cosa vedi | Cosa è successo | Cosa fare |
|--------------|---------------|------------|
| L’account, con la sua foto | L’host ha accettato il token | Niente |
| **Rosso** — *… ha rifiutato questo token* | L’host ha risposto e l’ha respinto (401 o 403): il token è errato, scaduto o gli manca un ambito necessario | Crea un nuovo token e incollalo sopra il vecchio |
| **Ambra** — *Impossibile raggiungere … per verificare questo token* | Nessun verdetto: offline, DNS, TLS o un proxy hanno fallito, la richiesta è andata in timeout, il server ha risposto 5xx, o l’host ha limitato la frequenza della verifica | **Riprova** quando la rete o il server tornano |

![La nota ambra quando non è stato possibile raggiungere il server per verificare un token](../../screenshots/token-check-unreachable.webp)

**Un token rifiutato resta salvato.** La verifica non cancella mai quello che hai
digitato: un token può essere rifiutato per un motivo passeggero (una sessione SSO
da riautorizzare, un ambito aggiunto sull’host un minuto dopo), e cancellarlo
perderebbe il token per sempre. Finché non lo sostituisci, tutto ciò che lo usa —
fetch, push, l’elenco delle pull request — fallisce allo stesso modo. Una nota
ambra non dice nulla sul token; può benissimo essere valido.

I limiti: la verifica legge solo l’account (e, dove l’host lo offre, le sue
organizzazioni). Un token che accede ma a cui manca un ambito che serve a
un’azione successiva — creare una pull request, leggere la CI — si scopre solo
con quell’azione. GitHub risponde a un limite di frequenza anche con un 403; l’app
lo distingue da un rifiuto grazie agli header di limite di GitHub, quindi un
limite senza di essi verrebbe letto come rifiuto.

L'API del servizio — pull request, issue, CI — e fetch, pull e push di git via
https usano il token o l'account collegato del profilo: il profilo a cui il
repository è [legato](profiles.md#per-repository-binding), altrimenti quello
attivo. Le azioni di hosting di un repository girano sempre con il suo profilo
legato, qualunque sia il profilo attivo. La credenziale arriva a git solo per
quel comando, limitata all'host del remoto, e non viene mai scritta
in `.git/config`. Un profilo senza nessuno dei due lascia git al suo credential
helper. Azure DevOps, GitLab e Bitbucket si collegano tramite il credential
helper di git — Git Credential Manager conserva più account per servizio — o
usano un token per profilo. Un collegamento indica un account per servizio,
quindi organizzazioni che richiedono account diversi vogliono un profilo
ciascuna.

**Vedi anche:** [Branch impilate](stacks.md) · [Funzioni AI](ai.md)
