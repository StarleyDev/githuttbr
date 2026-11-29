---
title: Profili
category: Personalizzazione
order: 101
summary: Identità e token separati per il lavoro e per tutto il resto.
keywords: profilo profili identità git user email token account cambia account collegati integrazioni stato scaduto rinnova noreply
source: cdca42bbf11c8a5668b73249f3bd0bd71acd39b2
---

# Profili

Un profilo mette insieme un'**identità Git** (nome ed email) con i suoi **token
di integrazione**. Cambi profilo e cambiano entrambi insieme — i commit sono
attribuiti correttamente e le chiamate API usano l'account giusto.

Utile quando la stessa macchina gestisce repository di lavoro e personali, o
quando hai due account GitHub.

![Impostazioni → Profilo e identità: la scheda del profilo, l’identità git con l’invito ad applicarla e il riepilogo degli account collegati](../../screenshots/settings-profiles.webp)

## Modificare un profilo, usare un profilo

Due pagine delle Impostazioni cambiano con il profilo — **Profilo e identità** e
**Account collegati**, in cima al gruppo **Tu**, la cui intestazione nomina il
profilo che modificano. Tutte le altre valgono in qualsiasi profilo e lo dicono in
alto.

**Profilo e identità** si apre con la scheda del profilo. La sua immagine apre
l’[editor dell’avatar](avatars.md#limmagine-del-tuo-profilo); il suo nome è il
selettore — fai clic per scegliere un altro profilo — e la matita accanto lo
rinomina; poi c’è **Nuovo profilo**. **Account collegati** si apre con lo stesso
selettore in una barra, *Modifica del profilo*. Il selettore sceglie quale profilo
stai **modificando**; non cambia quello che l’app sta **usando**. Quando
differiscono, una fascia ambra lo dice — *Stai modificando Lavoro. L’app sta usando
Personale* —, con **Usa questo profilo** per passare. È il momento in cui è più
facile collegare un account al profilo sbagliato, quindi Account collegati nomina
il profilo anche su ogni scheda e sul pulsante stesso: **Collega al profilo
Lavoro**, e la conferma lo ripete. L’eliminazione di un profilo è nello stesso
punto, e chiede prima.

Sotto la scheda vengono l’identità git e la firma dei commit. Quando un repository
aperto fa commit come qualcun altro — la sua configurazione git nomina un altro
autore —, una riga lo dice, *my-repo fa commit come … non come questo profilo*, con
**Applica l’identità al repository corrente**; quando coincidono non c’è nulla da
applicare e la riga non compare. Accanto a **Email**, **Usa noreply** offre
l’indirizzo noreply di GitHub o GitLab di ogni account collegato, così i commit
mostrano l’immagine del tuo account senza pubblicare il tuo indirizzo reale; quando
ne usi uno, lo stesso menu ripristina l’indirizzo che avevi prima. Poi viene un
riepilogo dei suoi **account collegati** — una riga per host con *Collegato*,
*Token scaduto o in errore*, *Non raggiungibile* o *Non collegato*, e **Collega** o
**Rinnova**, che aprono Account collegati su quell’host — e quale IA usa il
profilo.

Il riepilogo controlla in silenzio, senza finestra di accesso, ogni volta che la
pagina si apre o un token cambia; non interroga mai a intervalli. Ciò che trova è
anche ciò che usa il menu laterale: **Account collegati** mostra un piccolo
contatore di avviso quando un token è stato rifiutato o è fallito, e solo per i
controlli che le Impostazioni hanno già fatto. Un host non raggiungibile non conta
— il token potrebbe essere valido.

![Modifica del profilo Lavoro mentre l'app ne usa un altro: la fascia ambra e il pulsante di collegamento che nomina Lavoro](../../screenshots/settings-profile-band.webp)

## L'IA è condivisa

Un profilo non ha bisogno di un'IA propria: una sola [IA
generale](ai.md#una-sola-ia-per-tutti-i-profili) serve tutti i profili, e un
profilo sceglie la propria solo quando deve. La scelta vale per tutto: un
profilo sull'IA generale scrive anche come è impostata l'IA generale — stile dei
commit, regole extra per i commit, chat del repository. Un profilo che ha
bisogno di un altro stile riceve un'IA propria, una copia di quella generale che
può poi cambiare. Tutto si modifica nella pagina **AI**; la pagina Profilo dice
solo quale IA usa il profilo e porta lì.

## Ogni profilo, i suoi account

Oltre a un token, un profilo può **collegare** un accesso già presente sulla
macchina — dal credential helper di git o da GitHub CLI — in Impostazioni → Account
collegati. Un collegamento appartiene a un solo profilo: un nuovo profilo parte
disconnesso, e un account che un altro profilo ha già viene rifiutato, così due
profili possono avere due account GitHub (o Azure DevOps) affiancati. Un host
collegato non ha bisogno di token, quindi il suo campo del token resta nascosto
dietro **Usa invece un token di accesso personale**. **Crea un token**, accanto
all’etichetta del campo, apre la pagina dei token dell’host. Vedi
[Hosting](hosting.md#token).

## Legame per repository

Un repository può essere **legato a un profilo**, così un fetch in background su
di lui si autentica sempre con l'account giusto — anche mentre stai guardando un
repository che appartiene all'altro.

La regola è semplice: **le azioni di hosting di un repository girano sempre come il
profilo a cui è legato.** Fetch, pull e push; l’elenco delle pull request e ogni
pagina dietro di esso — dettaglio, file, check e i loro log, commenti e risposte,
approvare, chiedere modifiche, fare merge; creare o cambiare la destinazione di una
pull request e inviare uno stack; i badge della CI nel grafo; issue, milestone e
release; i work item di Azure Boards. Non importa quale profilo sia attivo nella
barra del titolo, né quale scheda sia in primo piano. Un repository non legato usa
il profilo attivo.

La [finestra di clonazione](cloning.md) lega per te un nuovo repository: la sua
scheda del provider elenca i repository, clona e poi lega come il **profilo scelto
nella finestra** (quello attivo, a meno che tu non lo cambi). Cambia il selettore e
l’elenco si ricarica come quel profilo.

**Aggiungi remoto** funziona allo stesso modo per un repository che hai già. Il suo
selettore parte dal profilo a cui il repository è legato (altrimenti da quello
attivo). Scegline un altro, e la creazione del repository sull’host, il push che
segue e ogni chiamata di hosting successiva girano come la nuova scelta: il
repository viene legato a essa appena il remoto è aggiunto. Incollare un URL non
cambia nessun legame.

Quando un profilo legato non ha credenziali per un host, l’errore lo dice per nome
— *Nessun account GitHub è collegato al profilo «Lavoro» a cui è associato questo
repository* — invece di indicare il profilo che è attivo in quel momento.

Cosa il legame non può fare:
- Sceglie quale delle *tue* credenziali salvate viene usata; non ne crea una. Un
  profilo legato senza token né collegamento per quell’host non riceve nessuna
  credenziale — non prende mai in prestito quella del profilo attivo, e anche il
  credential helper di git viene spento per quel remoto, così fetch, pull e push
  partono come nessuno invece che come l’account che il gestore di credenziali
  della macchina contiene. Un repository privato allora fallisce con un errore che
  nomina il profilo legato finché questo non ha una credenziale per esso. Come un
  token, partire come nessuno copre l’intero server del remoto — i suoi altri
  repository, un reindirizzamento, Git LFS — e nessun altro server allo stesso
  indirizzo. I remoti su un host che nessun profilo può servire, e i repository non
  legati, restano all’helper di git come prima.
- Le notifiche sono la casella dell’account stesso, non di un repository: arrivano
  sempre dal profilo attivo.

I token vivono nel [portachiavi del tuo sistema operativo](security.md), mai nel
file delle impostazioni.

**Vedi anche:** [Sicurezza e segreti](security.md) · [Hosting](hosting.md)
