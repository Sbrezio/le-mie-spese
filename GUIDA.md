# Guida all'app "Le mie spese"

Questa guida spiega come usare l'app ogni giorno e come mantenerla nel tempo, anche senza Claude.

**Indirizzo dell'app:** https://sbrezio.github.io/le-mie-spese/

---

## 1. Come è fatta, in due parole

| Pezzo | Dove sta | A cosa serve |
|---|---|---|
| **L'app** | su GitHub (internet), installata su telefono e computer | inserire le spese e vedere le analisi |
| **I dati** | nel tuo Google Foglio privato **"App spese Denis"** | tutte le spese, le categorie, le impostazioni |
| **Il ponte** | dentro il Google Foglio (Estensioni → Apps Script) | collega l'app e il widget al foglio, con la chiave segreta |
| **Il widget** | app **HTTP Request Shortcuts** sul telefono | inserire una spesa in pochi secondi |

Due cose da tenere al sicuro (es. nel gestore di password), e da **non** dare a nessuno:
- l'**indirizzo del ponte** (inizia con `https://script.google.com/macros/s/` e finisce con `/exec`);
- la **chiave segreta** (64 caratteri).

---

## 2. Inserire le spese

**Dall'app** (schermata Inserisci): importo, descrizione, categoria (l'app ne propone una in base alle spese passate), data, Salva.
Toccando la categoria si apre l'elenco con la barra **Cerca** in alto.
Sotto "Altre opzioni": nota, spesa straordinaria, spesa divisa con altri.

**Spesa divisa**: scrivi l'importo totale, aggiungi le persone e quanto ti deve ognuna. "Dividi in parti uguali" fa i conti (te compreso), poi puoi correggere ogni importo. Quando uno ti paga, spunta **"Ha pagato"** (nella spesa o in Altro → Crediti): la sua quota esce dalle tue spese. Negli elenchi vedi in grande la spesa meno i rimborsi ricevuti e in piccolo il totale pagato. Finché non paga, conta in "Crediti verso altri".

**Dalla scorciatoia "Nuova spesa"**: tieni premuta l'icona € dell'app, trascina "Nuova spesa" sulla schermata. Apre subito il modulo.
**Funziona anche senza rete**: la spesa resta sul telefono e parte da sola quando torna la connessione.

**Dal widget "Spesa veloce"**: importo → descrizione → categoria. Serve la rete.
Se scegli "❓ Scegli dopo", nell'app compare l'avviso "spese da verificare": aprile, controlla la categoria e salva.

**Spese ricorrenti** (abbonamenti, assicurazione): non vanno inserite a mano. Le inserisce Google da solo, ogni mattina, con data il primo del mese. Si gestiscono in Altro → Spese ricorrenti e PAC.

**PAC (piani di accumulo)**: stessa schermata, pulsante "+ Nuovo PAC". Vengono inseriti da soli il primo del mese e contano come investiti, non come spese.

### La scritta in alto a destra
- **Salvato**: tutto è arrivato nel foglio.
- **In attesa di connessione (N)**: N modifiche sono sul dispositivo e partiranno da sole.
- **Errore: tocca per riprovare**: toccala. Se resta, guarda Altro → Impostazioni e dati: c'è scritto l'ultimo errore.

---

## 3. Le schermate

- **Inserisci**: il modulo, il mese in corso (quanto hai speso, quanto ti resta, a che punto del mese sei), gli avvisi, le ultime spese.
- **Movimenti**: tutte le spese con filtri per anno, mese, date, categoria e ricerca. Tocca una spesa per modificarla o eliminarla.
- **Mese**: quota spese del mese, conto spese e prepagata (quanto potevi spendere, prestito o avanzo, prepagata prevista), categorie con obiettivi, tabella, pagella con consigli, dove bonificare i soldi.
- **Anno**, divisa in due sezioni (la spunta "Includi le spese straordinarie" vale per tutta la pagina, anche per il budget mese per mese; il budget di Inserisci e Mese resta senza straordinarie):
  - **Sintesi anno**: entrate lorde, tasse, entrate nette, spese, profitto o perdita, investimenti, quota risparmi, medie mensili e tasso di risparmio.
  - **Analisi spese**: grafico mese per mese (tocca un mese per i dettagli, la X li chiude), dove sono finiti i soldi e obiettivi, tabella generale, investimenti e risparmi, budget mese per mese.
- **Altro**: anno da analizzare, obiettivi, smistamento, ricorrenti, imposte, patrimonio, crediti, carburante, categorie, impostazioni, **note**.
- **Altro → Note**: appunti e **modifiche da chiedere** per l'app. Quelle fatte le segni come fatte; con "Copia le modifiche da chiedere" le copi tutte insieme e le incolli a Claude. Le note stanno nel Google Foglio, quindi le vedi da telefono e computer.

Il pulsante **?** accanto ai titoli spiega cosa significano i numeri.

---

## 4. Le cose che cambi più spesso

- **Percentuali dello smistamento** (Altro → Smistamento): se le cambi valgono **dal mese successivo**; i mesi passati non cambiano.
- **Percentuali di un solo mese** (schermata Mese, riquadro "Dove bonificare i soldi" → "Modifica le percentuali di questo mese").
- **Quando si smistano le entrate**: lo stipendio subito, gli extra (tassati e non) il mese dopo, in un solo giro di bonifici. Solo gli extra di **dicembre** si smistano entro il 31: a dicembre un avviso dice quanto manca e quanto va su ogni conto, così il nuovo anno riparte da 0.
- **Entrate non tassate** (Altro → Smistamento): come dividere sugli altri conti la quota che non va accantonata per le imposte.
- **Quali entrate sono tassate** (Altro → Categorie, spunta "tassata" accanto alle entrate).
- **Obiettivi di spesa** (Altro → Obiettivi): scrivi quello **annuale** di ogni categoria, il mensile si calcola da solo; accanto vedi la spesa dell'anno prima. Oppure "Proponi dalla media" (media mensile + 10%).
- **Crediti** (Altro → Crediti e debiti): "Segna come saldato" quando ti restituiscono i soldi. La parte restituita non conta più come spesa. In alto scegli un anno o "Tutti gli anni", con il riepilogo anno per anno.
- **Lordo o netto** (Altro → Impostazioni e dati): vale per la tabella della schermata Mese. Nella schermata Anno si vedono sempre entrambe.
- **Investimenti e risparmi** (Altro → Smistamento, spunte "Invest." e "Risparmi" accanto ai conti): la **quota investimenti** è quanto lo smistamento manda ai conti "Invest.". È dedicata al **mercato finanziario**: una parte è già nei PAC, il resto è la **liquidità da investire**, che non conta come spesa. Gli **altri investimenti** (Airbnb, cripto...) si aggiungono alla quota e riducono i risparmi. La **quota risparmi** è il profitto meno gli investimenti, e contiene anche l'**oro**.

---

## 5. Passare all'anno nuovo (es. a gennaio 2027)

1. Apri **Altro**: in cima c'è **"Anno da analizzare"** con il pulsante **"+ Crea il 2027"**.
2. Toccalo e conferma. L'app:
   - copia dal 2026 le percentuali di smistamento e gli obiettivi (poi li puoi cambiare solo per il 2027);
   - crea le voci del patrimonio: l'inizio 2027 è sempre uguale alla fine 2026, e se correggi un saldo di fine 2026 il 2027 si aggiorna da solo;
   - mette a 0 il bilancio di partenza e le imposte accantonate;
   - porta il saldo previsto della prepagata di fine 2026 come saldo di inizio 2027.
3. In **Altro → Patrimonio** (anno 2026) compila la colonna **"Fine anno"** con i saldi veri al 31 dicembre. In alto vedi insieme la **stima** calcolata dall'app e il **fine anno effettivo** scritto da te, con la differenza: il nuovo anno parte da quello effettivo. I **"Soldi già destinati ad altro"** (es. conto tasse, beneficenza) sono solo un promemoria: non contano né nelle attività né nelle passività. In fondo alla tabella puoi **aggiungere voci** (anche più di una, una per riga); per rinominarne una tocca il nome, per eliminarla la **✕**.
4. In **Altro → Smistamento** controlla il **saldo della prepagata a inizio anno** e confrontalo con quello vero della carta.

Lo storico resta tutto nello stesso foglio: per rivedere un anno passato sceglilo in "Anno da analizzare" o usa le frecce in Mese e Anno.

---

## 6. Copia di sicurezza dei dati

I dati sono solo nel Google Foglio. Due modi per proteggerli:
- **Cronologia versioni** (automatica): nel foglio, menu **File → Cronologia versioni → Visualizza cronologia versioni**. Puoi tornare a com'era il foglio in un giorno qualsiasi.
- **Copia completa** (consigliata ogni tanto, es. a fine anno): nel foglio, **File → Crea una copia**, chiamala per esempio "App spese Denis - copia 31-12-2026". La copia non è collegata all'app.

Dall'app puoi anche copiare tutti i movimenti in formato tabella: Altro → Impostazioni e dati → **Copia movimenti** (poi incolli in Excel o in un foglio).

---

## 7. Cambi telefono o computer

1. Sul nuovo dispositivo apri **Chrome** e vai su **https://sbrezio.github.io/le-mie-spese/**.
2. Inserisci **indirizzo del ponte** e **chiave**, poi "Prova collegamento".
3. Installa l'app: menu **⋮ → Aggiungi a schermata Home** (sul computer: icona "Installa" nella barra degli indirizzi).
4. Sul telefono: installa **HTTP Request Shortcuts** (di Roland Meyer) e rifai il widget come in `widget/ISTRUZIONI.md`.

Sul vecchio dispositivo: Altro → Impostazioni e dati → **Scollega questo dispositivo** (cancella indirizzo, chiave e copia dei dati; il foglio non viene toccato).

---

## 8. Cambiare la chiave segreta

Da fare se pensi che qualcuno l'abbia vista.
1. Apri il Google Foglio → **Estensioni → Apps Script**.
2. Nel menu a tendina accanto a **▷ Esegui** scegli **nuovaChiave** e clicca **▷ Esegui**.
3. Nel **Registro di esecuzione** compare la nuova chiave: salvala nel gestore di password. La vecchia non funziona più.
4. Su **ogni dispositivo**: Altro → Impostazioni e dati → Scollega questo dispositivo, poi ricollega con la nuova chiave.
5. Nel **widget**: in HTTP Request Shortcuts, menu ⋮ → Variabili → **spese_ponte_chiave** → incolla la nuova chiave.

---

## 9. Chiedere modifiche a Claude in futuro

1. Apri Claude Code (app desktop) nella cartella **Desktop\Claude\app\app spese**.
2. Scrivi cosa vuoi cambiare, in italiano, con un esempio concreto. Per esempio:
   *"Nella schermata Mese vorrei vedere anche quanto ho speso in carburante questa settimana."*
3. Se serve, digli di leggere prima `README.md` e `GUIDA.md`: lì c'è come è fatta l'app.
4. Chiedi sempre che, prima di pubblicare, lanci le prove:
   - `node test/calcoli.test.js` (i calcoli)
   - `node test/schermate.test.js` (tutte le schermate si aprono)
5. Controlla il risultato sul telefono: tocca "Nuova versione disponibile" e guarda il numero in fondo ad Altro.

Nella cartella del computer ci sono anche il **prototipo** e le **istruzioni originali**: contengono dati personali e per questo **non sono su GitHub**. Non spostarli e non cancellarli: servono alle prove.

---

## 10. Pubblicare un aggiornamento (se lo fai tu o un'altra persona)

1. Modifica i file dell'app.
2. In `sw.js` aumenta il numero di `VERSIONE` (es. `spese-v22` → `spese-v23`) e metti lo stesso numero in `VERSIONE_APP` di `js/dati.js`. **Senza questo passaggio i telefoni continuano a usare la versione vecchia.**
3. Lancia le due prove (punto 9.4).
4. Invia su GitHub (commit e push). Dopo un paio di minuti l'app è aggiornata e sui dispositivi compare "Nuova versione disponibile: tocca per aggiornare".

Se cambi il **ponte** (`apps-script/Codice.gs`): incollalo nell'editor Apps Script del foglio, salva, poi **Esegui il deployment → Gestisci deployment → matita ✏️ → Versione: Nuova versione → Esegui il deployment**. L'indirizzo non cambia.

**Mai** mettere nei file dell'app l'indirizzo del ponte, la chiave, importi veri o nomi: il repository su GitHub è pubblico.

---

## 11. Problemi comuni

| Cosa vedi | Cosa fare |
|---|---|
| "In attesa di connessione" che non sparisce | Controlla la rete; tocca la scritta per riprovare. Le spese sono al sicuro sul dispositivo. |
| "Errore: tocca per riprovare" | Altro → Impostazioni e dati: leggi l'ultimo errore. Se dice "Chiave non valida", ricollega con la chiave giusta. |
| Una schermata mostra un riquadro giallo con un errore | Annota il testo e la versione (in fondo ad Altro) e chiedilo a Claude. |
| Le modifiche dell'app non arrivano sul telefono | In fondo ad **Altro** tocca **Cerca aggiornamenti**: se c'è una versione nuova la installa da sola. Non cancellare i dati dell'app: perderesti il collegamento e le modifiche non inviate. |
| Il widget dice "Spesa non salvata" | Manca la rete: usa la scorciatoia "Nuova spesa" dell'app, che salva e invia dopo. |
| Le spese ricorrenti non compaiono | Nel foglio, Estensioni → Apps Script → icona della sveglia (Attivatori): deve esserci "inserisciRicorrenti" ogni giorno. Se manca, esegui **installaAttivatore**. |
| Google dice "Google non ha verificato questa app" | È normale per uno script personale: Avanzate → Vai a Ponte App spese → Consenti. |
