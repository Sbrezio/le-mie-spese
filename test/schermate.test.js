/* Prova di tutte le schermate: carica l'app intera con una pagina finta e i dati di esempio del prototipo,
   apre ogni schermata (anno in corso, anno passato e anno nuovo) e controlla che nessuna si blocchi.
   Si lancia con:  node test/schermate.test.js   (serve il file prototipo-app-spese.html nella cartella principale) */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.join(__dirname, "..");
if (!fs.existsSync(path.join(ROOT, "prototipo-app-spese.html"))) { console.log("Manca prototipo-app-spese.html: prova saltata."); process.exit(0); }

/* Pagina finta: ogni elemento ricorda il suo innerHTML; tutto il resto non fa nulla */
function elemento(id) {
  return { id, innerHTML: "", textContent: "", hidden: false, value: "", dataset: {}, style: {}, className: "",
    classList: { toggle() { }, add() { }, remove() { } }, addEventListener() { }, querySelector: () => elemento(), querySelectorAll: () => [],
    appendChild() { }, remove() { }, focus() { }, setAttribute() { }, scrollIntoView() { }, closest: () => null, contains: () => false };
}
const els = {};
const document = { getElementById: id => els[id] || (els[id] = elemento(id)), querySelector: () => null, querySelectorAll: () => [], createElement: () => elemento(), addEventListener() { }, body: elemento("body"), activeElement: null, visibilityState: "visible" };
const memoria = { "spese-collegamento": JSON.stringify({ url: "http://localhost:1/finto/exec", key: "x".repeat(40) }) };
const ctx = vm.createContext({
  console, Intl, Date, Math, JSON, Object, Array, String, Number, Set, Map, Promise, setTimeout: () => 0, clearTimeout() { }, setInterval: () => 0,
  document, window: { scrollTo() { }, scrollY: 0, addEventListener() { } }, navigator: {}, location: { hash: "", pathname: "/", protocol: "http:" }, history: { replaceState() { } },
  localStorage: { getItem: k => memoria[k] || null, setItem: (k, v) => { memoria[k] = v; }, removeItem: k => { delete memoria[k]; } },
  getComputedStyle: () => ({ getPropertyValue: () => "" }), fetch: () => Promise.reject(new Error("niente rete nella prova")), crypto: require("crypto").webcrypto
});
ctx.window.addEventListener = () => { }; ctx.addEventListener = () => { };
for (const f of ["js/calcoli.js", "js/dati.js", "js/app.js"]) vm.runInContext(fs.readFileSync(path.join(ROOT, f), "utf8"), ctx, { filename: f });

/* Dati di esempio: righe del foglio costruite dal prototipo */
const html = fs.readFileSync(path.join(ROOT, "prototipo-app-spese.html"), "utf8");
vm.runInContext([...html.matchAll(/<script>([\s\S]*?)<\/script>/g)][0][1].replace("const SEED", "globalThis.SEED"), ctx);
vm.runInContext(`(() => {
  const cats = SEED.cats.map(c => ({ id: c[0], nome: c[1], gruppo: c[0] === "tasse" ? "tax" : c[0] === "prof" || c[0] === "cred" ? (c[0] === "prof" ? "nec" : "ext") : c[2], emoji: "x", colore: "#888888", obiettivo_mensile: SEED.obj[c[0]] || "", attiva: "SI" }))
    .concat([{ id: "offerto", nome: "Cose offerte", gruppo: "ext" }, { id: "noconta", nome: "Non conteggiato", gruppo: "esc" }]);
  applicaDalFoglio({ categorie: cats,
    conti: [{ id: "a", nome: "Spese", percentuale: 29, correzione_fissa: 0, conto_spese: "SI" }, { id: "b", nome: "Tasse", percentuale: 30, conto_imposte: "SI" }, { id: "c", nome: "Risparmi", percentuale: 41 }],
    ricorrenti: [{ id: "r", descrizione: "Abbonamento", categoria: "abbon", importo: 5, ogni_mesi: 1, dal_mese: "2026-01" }],
    crediti: [{ id: "k", tipo: "credito", persona: "Prova", importo: 5, motivo: "x", data: "2026-01-01", saldato: "NO" }],
    patrimonio: [{ anno: 2026, id: "p", voce: "Conto", tipo: "liq", inizio_anno: 1000, fine_anno: "" }],
    km: [{ data: "2026-01-01", km: 1000 }], impostazioni: { anno_predefinito: "2026" },
    movimenti: SEED.movs.map(m => movInRiga(Object.assign({}, m, { c: m.c || null }))) });
})()`, ctx);

let falliti = 0, riusciti = 0;
const prova = (nome, codice, dove) => {
  try { vm.runInContext(codice, ctx); const h = els[dove || "view"].innerHTML; if (!h || h.length < 50) throw new Error("schermata vuota"); riusciti++; }
  catch (e) { falliti++; console.log("  NO  " + nome + ": " + e.message); }
};
console.log("Apro tutte le schermate");
const anni = [2026, 2025, 2027];
for (const y of anni) {
  for (const t of ["ins", "mov", "mese", "anno"]) prova(`${t} ${y}`, `UI.y = ${y}; UI.mo = 3; go("${t}")`);
  for (const s of ["", "obj", "smist", "ric", "tax", "pat", "cred", "carb", "cat", "dati", "note"]) prova(`altro ${s || "menu"} ${y}`, `UI.y = ${y}; go("altro", "${s}" || null)`);
  for (let mo = 1; mo <= 12; mo++) prova(`mese ${mo}/${y}`, `UI.y = ${y}; UI.mo = ${mo}; go("mese")`);
}
// Lordo e netto, straordinarie e investimenti
for (const l of ["SI", "NO"]) for (const tS of [true, false]) for (const a of [true, false]) prova(`mese lordo=${l} straord=${tS} aperti=${a}`, `S.imp.mostra_lordo = "${l}"; UI.tS = ${tS}; ["spese", "net", "inv", "mercf", "risp"].forEach(g => UI.open[g] = ${a}); UI.y = 2026; invalidate(); go("mese")`);
// Anno: le due sezioni, con e senza straordinarie, con i gruppi delle tabelle aperti e chiusi
const vista = `document.getElementById("view").innerHTML`;
for (const sez of ["sin", "ana"]) for (const s of [true, false]) for (const a of [true, false]) prova(`anno sezione=${sez} straord=${s} aperti=${a}`, `UI.annoSez = "${sez}"; UI.inclS = ${s}; ["spese", "net", "mercf", "risp", "mercfd", "nec", "ext", "inv", "tax", "ent", "str", "invd", "rispd"].forEach(g => UI.open[g] = ${a}); invalidate(); for (const y of [2025, 2026, 2027]) { UI.y = y; go("anno"); if (/NaN|undefined/.test(${vista})) throw new Error("valore non valido nel " + y); }`);
prova("grafico: dettaglio del mese", `UI.y = 2026; dettaglioMese(2)`, "chDet");
// Finestre: modifica di un movimento, dettaglio di categoria, percentuali del mese
prova("finestra modifica movimento", `go("ins"); openEdit(S.movs[10].id)`, "modal");
prova("finestra dettaglio categoria", `openCatDetail("risto", 2026, 3)`, "modal");
prova("finestra percentuali del mese", `openSmistMese(2026, 3)`, "modal");
prova("anno con investimenti e risparmi", `S.imp.conti_risparmio = "c"; S.imp.conti_investimento = "c"; UI.annoSez = "ana"; UI.open.invd = UI.open.mercfd = UI.open.rispd = true; UI.y = 2026; invalidate(); go("anno"); if (!${vista}.includes("Tot Risparmi (Risparmi)") || !${vista}.includes("Liquidità da investire") || !${vista}.includes("Risparmi sul conto")) throw new Error("righe mancanti")`);
prova("smistamento con conti di investimento", `go("altro", "smist"); if (!${vista}.includes("Quota investimenti")) throw new Error("spiegazione mancante")`);
prova("PAC e vecchi investimenti automatici", `S.ric.push({ id: "pac", t: "PAC", c: "merc", a: 50, freq: 1, from: "2026-01", to: "" }); S.movs.push({ id: "inv-c-2026-12", d: "2026-12-05", t: "x", c: "merc", a: 10, o: "investimento" }); sortMovs(); invalidate(); go("altro", "ric"); if (!${vista}.includes("Elimina i movimenti automatici")) throw new Error("avviso mancante")`);
prova("finestra nuovo PAC", `openRic("", "merc"); if (!document.getElementById("modal").innerHTML.includes("Nuovo PAC")) throw new Error("titolo")`, "modal");
prova("modifica di una spesa divisa con più persone", `S.movs.push({ id: "dv1", d: "2026-03-10", t: "cena", c: "risto", a: 90, sh: { mia: 30, tipo: "cred", chi: "", ok: false, pp: [{ n: "Anna", a: 35, ok: true }, { n: "Luca", a: 25, ok: false }] } }); sortMovs(); invalidate(); openEdit("dv1"); if (!document.getElementById("modal").innerHTML.includes("Dividi in parti uguali")) throw new Error("persone mancanti")`, "modal");
prova("crediti con più persone", `go("altro", "cred"); if (!${vista}.includes("mv_dv1#1")) throw new Error("riga mancante")`);
prova("patrimonio con soldi già destinati", `S.patRows.push({ anno: 2026, id: "d1", n: "Conto tasse", t: "dest", ini: 40, fin: 50 }); UI.y = 2026; go("altro", "pat"); if (!document.getElementById("view").innerHTML.includes("Totale già destinati")) throw new Error("gruppo mancante")`);
prova("patrimonio: stima ed effettivo insieme", `S.patRows.find(v => +v.anno === 2026 && v.t === "liq").fin = 1234; UI.y = 2026; go("altro", "pat"); { const p = patStima(2026), h = document.getElementById("view").innerHTML; for (const x of [eur0(p.stima), eur0(p.F.net), eur0(p.F.net - p.stima), "Fine anno effettivo", "(automatica)"]) if (!h.includes(x)) throw new Error("manca " + x); }`);
prova("avviso extra di dicembre", `S.movs.push({ id: "xd", d: "2025-12-20", t: "mancia", c: "mance", a: 77 }); UI.y = 2025; UI.mo = 12; invalidate(); go("mese"); { const v = () => document.getElementById("view").innerHTML; if (!v().includes("entro il 31 dicembre") || !v().includes("77,00€")) throw new Error("avviso mancante"); for (const [y, m] of [[2025, 11], [2026, 1], [2026, 2]]) { UI.y = y; UI.mo = m; go("mese"); if (v().includes("Da smistare entro")) throw new Error("avviso fuori da dicembre"); } }`);
prova("crediti anno per anno", `S.cred = [{ id: "k1", tipo: "credito", chi: "Anna", a: 10, mot: "x", d: "2025-05-01", ok: false }, { id: "k2", tipo: "credito", chi: "Luca", a: 20, mot: "x", d: "2026-05-01", ok: false }, { id: "k3", tipo: "debito", chi: "Sara", a: 7, mot: "x", d: "2026-06-01", ok: false }, { id: "k4", tipo: "credito", chi: "Ugo", a: 99, mot: "x", d: "2026-06-01", ok: true }]; { const m = S.movs; S.movs = []; invalidate(); const v = () => document.getElementById("view").innerHTML; const deve = (si, no) => { for (const x of si) if (!v().includes(x)) throw new Error("manca " + x); for (const x of no) if (v().includes(x)) throw new Error("di troppo " + x); };
  UI.credY = ""; go("altro", "cred"); deve(["30,00€", "7,00€", "Anno per anno", "Anna", "Luca", "Ugo"], ["ancora 1 voce"]);
  UI.credY = "2025"; render(); deve(["10,00€", "Anna", "ci sono ancora 2 voci aperte"], ["Luca", "Ugo", "Anno per anno"]);
  UI.credY = "2026"; render(); deve(["20,00€", "Luca", "Ugo", "ancora 1 voce aperta"], ["Anna"]);
  UI.credY = ""; S.movs = m; invalidate(); render(); }`);
prova("note con elementi", `S.imp.note_app = JSON.stringify([{ id: "a", tipo: "mod", testo: "prova <b>", data: "2026-11-20", fatta: false }, { id: "b", tipo: "app", testo: "x", data: "2026-11-21", fatta: true, fattaIl: "2026-11-22" }]); go("altro", "note")`);
prova("finestra modifica nota", `openNota("a")`, "modal");
prova("primo avvio (collega)", `localStorage.removeItem("spese-collegamento"); render()`);

console.log(falliti ? `FALLITE ${falliti} schermate su ${falliti + riusciti}` : `TUTTE LE ${riusciti} SCHERMATE SI APRONO`);
process.exit(falliti ? 1 : 0);
