---
title: Avatar degli autori
category: Personalizzazione
order: 103
summary: Foto di Gravatar, poi le foto profilo di GitHub, poi un avatar blob generato — e una faccia nella barra del titolo che reagisce al repository.
keywords: avatar gravatar github noreply foto profilo enterprise ghes blobatar autore foto immagine identicon faccia offline privacy email hash umore espressione animazione movimento triste arrabbiato felice pensieroso spaventato incerto malato assonnato detached stash dormiente
source: ec587929d824af09cf5aab163bcec541e1fb94d8
---

# Avatar degli autori

Un elenco di commit è un muro di nomi, e i nomi si leggono lentamente.
Un’immagine accanto a ciascuno trasforma «chi ha scritto questo» in qualcosa a cui
rispondi con un’occhiata. GitHuttBr ne mette una su ogni autore che mostra: nella
colonna autore del grafo, nei dettagli del commit accanto all’autore e a ogni
coautore, nel selettore di coautori mentre scrivi, nel commutatore di profili e
accanto a ogni profilo nelle Impostazioni.

## Da dove viene l’immagine

Tre fonti, provate in quest’ordine. Vince la prima che ha un’immagine:

| Fonte | Quando si usa |
|---|---|
| **Gravatar** | L’email del commit ha un account Gravatar. Scaricata via HTTPS, a partire da un hash SHA-256 dell’email in minuscolo. Saltata per gli indirizzi noreply di GitHub, che nessuno registra lì. |
| **GitHub** | L’email è un indirizzo noreply di GitHub, oppure il repository sta su GitHub o su un GitHub Enterprise Server per cui il tuo profilo ha un token, e l’email appartiene a un account di quel server. |
| **Avatar generato** | Tutto il resto — nessuna foto da nessuna parte, niente rete, o ricerche disattivate. Disegnato in locale dall’email, mai scaricato. |

Gravatar viene prima perché costa solo una richiesta d’immagine, e un indirizzo
che qualcuno ha registrato lì porta un’immagine scelta proprio per questo. GitHub
viene seconda perché, per la maggior parte degli indirizzi, serve una chiamata
all’API.

### Come GitHub trova l’immagine

Un commit contiene un nome e un’email, mai un account, quindi l’immagine va
trovata a partire dall’email. Ci sono due strade, a seconda dell’indirizzo:

- **Un indirizzo noreply** — `12345+login@users.noreply.github.com`, o il più
  vecchio `login@users.noreply.github.com` — nomina direttamente il suo account.
  GitHuttBr lo trasforma subito nell’indirizzo dell’immagine
  (`avatars.githubusercontent.com/u/12345`, o `github.com/login.png` per la forma
  vecchia) e carica solo l’immagine. Niente token, niente chiamata all’API, e
  funziona in qualsiasi repository, ovunque sia ospitato.
- **Qualsiasi altro indirizzo** viene cercato sul server del repository stesso,
  con il token del tuo profilo per quel server: GitHuttBr chiede un commit di
  quell’autore (`GET /repos/{owner}/{repo}/commits/{sha}`, oppure, se quel commit
  non è stato inviato, il commit più recente con quell’email), e il server risponde
  con l’account a cui appartiene — la stessa cosa che fa per mostrare il commit sul
  proprio sito. Trova un account solo quando l’email è **aggiunta e verificata su
  quell’account**. Un indirizzo personale con cui fai commit ma che non hai mai
  aggiunto a GitHub lì non è collegato a te, e nessun client può trovarlo.

Il grafo chiede a lotti — una richiesta per repository per tutti gli autori sullo
schermo, ogni autore una volta — e al massimo quattro richieste alla volta. Se il
server dice che il limite di richieste è esaurito, GitHuttBr smette di chiedere a
quel server fino all’ora che indica, e poi riprova.

**Le immagini di GitHub compaiono quando i tuoi token vengono sbloccati.** I token
salvati nel portachiavi restano cifrati finché non fai qualcosa che ne richiede uno
— aprire le Impostazioni, fare push, elencare le pull request. Disegnare
un’immagine non è una di queste cose: non apre mai da solo la richiesta del
portachiavi, quindi subito dopo l’avvio gli autori ricevono il loro Gravatar o la
faccia generata, e il tuo avatar della barra del titolo il suo generato. Appena i
token vengono sbloccati, le immagini che li aspettavano chiedono di nuovo — nel
grafo come nella barra del titolo.

Fino ad allora GitHuttBr non può sapere quali server hanno un token salvato senza
decifrare l’archivio, e un token salvato ha la precedenza su un accesso della
macchina (il credential helper di git o GitHub CLI) — quindi, finché esiste un
archivio cifrato che potrebbe contenerne uno, aspetta lo sblocco invece di chiedere
a GitHub come quello che potrebbe essere un altro account. **Questo include un
profilo collegato solo tramite un accesso della macchina**, quando lo stesso
computer ha salvato altri segreti nel portachiavi (una chiave di IA, il token di un
altro profilo): le sue immagini di GitHub arrivano dopo il primo sblocco, non
all’avvio. Gli indirizzi noreply non hanno bisogno di token e compaiono subito.

Quando non c’è nessun archivio cifrato da aspettare — niente salvato nel
portachiavi, o il portachiavi rifiutato (nella spiegazione iniziale o in
**Impostazioni → Sicurezza e conferme**) —, l’accesso della macchina e qualsiasi
token digitato in questa sessione sono tutto ciò che c’è, e si usano fin
dall’inizio. Un portachiavi attivo ma non disponibile su questo sistema (un desktop
Linux senza Secret Service) si scopre solo al primo vero tentativo di sblocco —
disegnare un’immagine non chiede mai nulla al portachiavi, perché su macOS quella
domanda è già la richiesta stessa —, quindi lì le immagini aspettano il primo push,
il primo elenco di pull request o la prima visita alle Impostazioni, e poi usano
l’accesso della macchina. Un token digitato mentre il portachiavi non era
disponibile vive solo in memoria per la sessione, e si usa subito.

Ciò che torna viene ricordato: in memoria per la sessione, e su disco in
`github-avatars.json` nella cartella dei dati di GitHuttBr — un’immagine trovata per
7 giorni, «nessun account» per un giorno. «Nessun account» viene registrato solo
quando il server ha mostrato un commit con quell’email il cui autore non è nessun
account. **Nessun commit con quell’email in questo repository** — un autore che ha
fatto push solo altrove — non prova nulla sull’account — e cambia con il prossimo
push dell’autore —, quindi trattiene la ricerca in questo repository solo per dieci
minuti e non viene mai registrato come «nessun account»; lo stesso autore riceve
comunque la sua immagine nel repository successivo. Neanche un **404** dice nulla
dell’autore — GitHub dà la stessa risposta per un repository privato che il tuo
token non vede, o per uno il cui SSO non lo ha autorizzato —, quindi GitHuttBr non
registra nulla e lascia stare quel repository per dieci minuti, mentre gli stessi
autori nei repository che vedi continuano a ricevere le loro immagini. Un
**repository vuoto** (409) viene lasciato stare per dieci minuti allo stesso modo.
Il file è indicizzato da un hash SHA-256 del server e dell’email, con un sale per
installazione, quindi non contiene nessun indirizzo in forma leggibile. **Però
nomina gli account**: un’immagine trovata viene salvata come il suo indirizzo, e
l’indirizzo di un’immagine di GitHub porta l’id numerico dell’account
(`avatars.githubusercontent.com/u/12345`), che chiunque può ritrasformare in un
login. Quindi il file dice quali account GitHub questo computer ha disegnato — non
con quale email. Solo il tuo account utente può leggerlo, e cancellarlo è sempre
sicuro: le immagini vengono richieste di nuovo.

L’avatar generato è una piccola creatura, non un quadrato colorato: la stessa email
produce sempre la stessa forma e gli stessi colori, così un autore resta
riconoscibile fra repository e fra riavvii. Due email diverse praticamente non
collidono mai. È disegnato da [blobatar](https://github.com/Alain00/blobatar) (MIT)
e non richiede rete alcuna: un repository pieno di autori senza Gravatar ottiene
comunque un set completo di facce distinguibili, offline, al primo disegno.

Poiché il seme è l’**email del commit**, un autore che committa con due indirizzi
ottiene due avatar. È voluto — è lo stesso segnale che dà la colonna autore del
grafo, ed è di solito così che noti un account macchina o un `user.email`
configurato male. Correggilo con gli [attributi dell’autore](attributes.md) se i
due indirizzi sono davvero la stessa persona.

## La faccia nella barra del titolo

L’avatar accanto al nome del tuo profilo è l’unico avatar in GitHuttBr che
rappresenta **te, in questo repository, adesso** — quindi è l’unico che reagisce
allo stato del repository. Fa una faccia quando c’è qualcosa, e resta neutra il
resto del tempo.

![L’avatar della barra del titolo con la sua faccia arrabbiata](../../screenshots/avatar-mood.webp)

A che cosa reagisce, dal peggio in giù: file rimasti in conflitto; un merge, un
rebase, un cherry-pick o un revert a cui git non è mai stato detto come finire; un
HEAD scollegato — allarmato se sotto c’è lavoro non committato, solo incerto se
non c’è; commit che si accumulano senza push, o senza pull dal remoto; modifiche
che si accumulano senza commit; un cassetto di stash che nessuno apre; e un
repository dove non arriva niente da un mese.

Vince il peggio: un repository con conflitti *e* quaranta commit non inviati porta
i conflitti. Passa il puntatore sull’avatar e il tooltip dice esattamente che cosa
ha causato la faccia — un’immagine che cambia senza motivo dichiarato è un enigma,
non un segnale. Si legge il tooltip; la faccia serve solo a farti guardare.

Le soglie sono alte di proposito. Una faccia che si preoccupa al primo commit non
inviato è preoccupata per sempre, e un segnale permanente è un segnale che si
impara a non leggere. Un branch senza upstream resta neutro invece che contento:
«sincronizzato» non è un’affermazione possibile per un branch che nessuno ha
inviato.

**Questa è decorazione, non strumentazione.** La barra di stato porta i conteggi
veri, ed è a lei che credere. La faccia dice soltanto *c’è qualcosa*, a
un’occhiata.

### Movimento

L’avatar della barra del titolo respira e sbatte le palpebre da sé. Disattivalo in
**Impostazioni → Layout e terminale → Anima l’avatar del profilo** — l’espressione
continua a seguire il repository, smette soltanto di muoversi. Il movimento viene
inoltre saltato automaticamente se il sistema chiede movimento ridotto.

Si anima solo questo avatar. Un avatar animato va disegnato come SVG vivo invece
che come immagine in cache: bene per uno, uno spreco per le diverse centinaia che
un grafo disegna mentre scorre.

## L’immagine del tuo profilo

L’avatar della barra del titolo e dell’elenco dei profili è tuo, quindi puoi
sceglierlo. Fai clic sull’immagine della scheda del profilo in **Impostazioni →
Profilo e identità** — la segna il badge della matita — e l’editor dell’avatar si
apre sotto, con cinque fonti:

| Fonte | Cosa mostra |
|---|---|
| **Automatico** | Il predefinito: il tuo Gravatar per l’email git del profilo, altrimenti l’immagine dell’account GitHub a cui il profilo è collegato (prima github.com, poi qualsiasi Enterprise Server per cui ha un token), altrimenti la faccia generata — quella che reagisce al repository. |
| **Dall’integrazione** | L’immagine dell’account GitHub o GitLab a cui questo profilo è collegato in Account collegati. Disattivato finché non ce n’è uno. |
| **Icona** | Uno di 24 simboli su un colore a tua scelta. |
| **Immagine** | Un file che scegli tu — PNG o JPEG. Viene ritagliato al suo quadrato centrale, ridotto a 256 px e conservato su questo computer, nella cartella dei dati di GitHuttBr, non nel file delle impostazioni. Fino a 1 MB e 4096 px per lato: una foto presa direttamente dalla fotocamera del telefono di solito è più grande, quindi riducila prima. |
| **Da un repository** | Un’icona o un logo trovato in uno dei repository del profilo — quello dell’app o quello dell’azienda —, copiato nel profilo come un’immagine. |

Un’immagine viaggia con **Impostazioni → Dati e backup → Esporta le impostazioni** e
torna con l’importazione; eliminare il profilo la elimina.

![Impostazioni → Profilo e identità → Avatar su Icona: un razzo su sfondo blu, con la
griglia delle icone e i colori](../../screenshots/profile-avatar.webp)

### Un’icona da un repository

Un profilo di lavoro ha spesso un’immagine già pronta: l’icona dell’app o
dell’azienda, nel suo repository. **Da un repository** elenca le più probabili
dai repository **associati al profilo** (o, se non ce n’è nessuno, da quello
aperto ora):

- prima l’icona dell’app vera e propria (`icon.png`, `Resources/icon.png`);
- un `AppIcon.appiconset` iOS nella sua dimensione **più grande**, un’icona di
  avvio Android (`mipmap-*/ic_launcher.png`) nella sua densità **più alta**;
- poi i loghi e le altre immagini con un nome da icona.

Sotto l’elenco, ciò che è stato escluso viene contato e spiegato: le immagini
nelle cartelle di dipendenze e di build (`node_modules`, `Pods`, `build`…), le
dimensioni più piccole delle icone già elencate e le icone di avvio in XML
vettoriale. Sceglierne una la copia nel profilo, ridotta a 256 px — spostare,
rinominare o eliminare il repository non tocca l’avatar.

Finché un profilo è su **Automatico** e l’editor dell’avatar è aperto, propone una
volta l’icona più probabile: *Usare l’icona di my-app?* — **Usa**, **Scegline
un’altra** o **Non ora**, che smette di chiedere per quel profilo. Nulla cambia
finché non scegli.

![Scegliere l’immagine del profilo tra le icone dell’app di un repository mobile](../../screenshots/profile-avatar-repo.webp)

Cosa non sa fare: propone solo immagini che il repository contiene come file
(PNG, JPEG, WebP, SVG e simili), non icone generate durante la build; e non segue
il repository — una nuova icona lì si sceglie di nuovo a mano.

**Un commit non contiene mai un’immagine.** Contiene un nome e un’email, nient’altro.
GitHub e GitLab mostrano la foto del tuo account su un commit la cui email appartiene
al tuo account. Se preferisci non pubblicare il tuo indirizzo reale, l’identità git
del profilo offre **Usa la mia email noreply di GitHub** una volta collegato
l’account: un indirizzo che il servizio tiene privato e che collega comunque i tuoi
commit a te.

Vale solo per i tuoi profili. Tutti gli altri autori mantengono l’immagine della loro
email di commit, come descritto sopra. Un’immagine scelta, come una foto Gravatar,
non ha espressione: il volto che reagisce al repository è quello automatico.

## Disattivare le ricerche

Due interruttori, entrambi in **Impostazioni → Grafo → Contenuto delle righe**:

- **Mostra gli avatar** è l’interruttore generale. Spento significa nessuna
  richiesta a `gravatar.com` o a GitHub per un’immagine, mai — né rimandata, né in
  cache con nuovo tentativo —, e gli avatar compaiono comunque, tutti generati in
  locale.
- **Usa le foto profilo di GitHub** (attivo per impostazione predefinita) spegne
  solo la fonte GitHub: gli indirizzi noreply tornano a Gravatar, e all’API non
  viene mai chiesto nulla sugli autori. Gravatar continua a funzionare.

Sono quindi interruttori di privacy, non di «nascondi le immagini». Non esiste
un’impostazione che tolga del tutto gli avatar.

### Cosa viene inviato e dove

| Inviato | A | Quando |
|---|---|---|
| SHA-256 dell’email | `gravatar.com` | Ogni autore con un’email, a meno che Mostra gli avatar sia spento. |
| L’id dell’account o il login dentro un indirizzo noreply | `avatars.githubusercontent.com` / `github.com` | Un autore noreply, a meno che uno dei due interruttori sia spento. Nessun token. |
| Proprietario/nome del repository, lo sha di un commit e l’email dell’autore | Il server GitHub del repository stesso — `api.github.com` per un repository su github.com, l’Enterprise Server stesso per uno ospitato lì | Un autore senza Gravatar, in un repository su un GitHub per cui il tuo profilo ha un token. Con il token di quel server e nessun altro. |
| Il token del tuo profilo | Il suo server (`GET /user`) | Una volta per sessione e per account, per la tua immagine nella barra del titolo — di nuovo dopo che colleghi un account diverso. |

Un token viene inviato solo al server per cui è stato salvato: un token di
github.com non va mai a un Enterprise Server, il token di un Enterprise Server non
va mai a github.com, e un repository su qualsiasi altro host non invia nulla. Senza
token non c’è nessuna chiamata all’API — i client anonimi hanno 60 richieste
all’ora, che un solo grafo consumerebbe in uno scorrimento. Nulla va a nessun altro
terzo.

## I limiti

- **Una ricerca su Gravatar dice a gravatar.com che quell’email è stata cercata.**
  L’hash non è un segreto: chi ha un’email candidata può calcolarne l’hash e
  confrontarlo. Se l’elenco degli autori di un repository è qualcosa che preferisci
  non consegnare a terzi, disattiva la ricerca prima di aprirlo.
- **Solo GitHub, tra gli host.** Le immagini caricate su GitLab, Bitbucket, Azure
  DevOps o Forgejo non vengono lette per gli autori dei commit.
- **GitHub ha bisogno dell’email sull’account.** L’API trova un autore solo tramite
  un’email aggiunta e verificata sul suo account GitHub. Un commit fatto con un
  indirizzo che non lo è — un indirizzo di lavoro, un refuso, quello predefinito di
  una macchina — riceve Gravatar o la faccia generata, e così ogni autore in un
  repository senza un remoto GitHub, a meno che il suo indirizzo sia noreply.
- **I token bloccati trattengono le immagini di GitHub.** Finché l’archivio del
  portachiavi è ancora cifrato, gli autori non noreply e la tua immagine della barra
  del titolo aspettano il primo sblocco — anche con un accesso della macchina, se
  nel portachiavi c’è salvato qualcosa. Sopra si spiega perché.
- **Un’immagine di GitHub può essere quella predefinita di GitHub.** Un account che
  non ha mai caricato una foto ha il motivo generato da GitHub, ed è quello che vedi.
- **Gli indirizzi noreply degli Enterprise Server non vengono decodificati.** GitHub
  non ne documenta il formato, quindi passano dall’API come qualsiasi altro
  indirizzo.
- **L’API legge l’`origin` del repository** (o il suo primo remoto). Un fork il cui
  `origin` è la tua copia trova gli autori che ha la tua copia.
- **Niente sostituzioni.** Non puoi fissare un’immagine scelta a un autore, né
  cambiare lo stile generato. L’avatar è una funzione dell’email e di nient’altro.
- **Una foto non ha espressione.** Se l’email del tuo profilo ha un Gravatar, o se
  il tuo profilo è collegato a un account GitHub, la barra del titolo mostra la foto
  e nessuna faccia — una fotografia non può farti smorfie. Disattiva le ricerche se
  preferisci il blob espressivo.
- **La faccia segue solo il repository attivo.** In una scheda che non è un
  repository non c’è nulla a cui reagire, quindi resta neutra.
- **Una lettura alla volta.** La faccia mostra la singola cosa peggiore che ha
  trovato, quindi un repository può essere in disordine in più modi e avere comunque
  una sola espressione. Non è un elenco di stati — quello è compito della barra di
  stato e del tooltip.
- **Piccolo è piccolo.** Nella colonna autore del grafo l’avatar è di 16px, che
  porta colore e sagoma ma non dettagli. I dettagli del commit disegnano l’autore a
  38px, ed è lì che la faccia si vede davvero.

**Vedi anche:** [Temi e aspetto](themes.md) · [Il grafo dei commit](graph.md) ·
[Attributi dell’autore](attributes.md) · [Profili](profiles.md)
