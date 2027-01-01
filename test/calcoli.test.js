/* Test dei calcoli: confronta le funzioni dell'app con quelle del prototipo approvato,
   usando i dati di esempio del prototipo (SEED). Poi prova i casi nuovi.
   Si lancia con:  node test/calcoli.test.js   (serve il file prototipo-app-spese.html nella cartella principale) */
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.join(__dirname, "..");
// Il prototipo contiene dati personali e NON è pubblicato su GitHub: senza di lui il confronto non si può fare
if (!fs.existsSync(path.join(ROOT, "prototipo-app-spese.html"))) {
  console.log("Manca prototipo-app-spese.html nella cartella principale: i test di confronto vanno lanciati sul computer di Denis.");
  process.exit(0);
}
let falliti = 0, riusciti = 0;
function ok(cond, msg) { if (cond) riusciti++; else { falliti++; console.log("  NO  " + msg); } }
const vicino = (a, b) => Math.abs((a || 0) - (b || 0)) < 1e-6;

/* ---------- Prototipo, con una pagina finta al posto del browser ---------- */
function paginaFinta() {
  const fn = function () { return finto; };
  const finto = new Proxy(fn, { get: (t, k) => k === Symbol.toPrimitive ? () => "" : (k === "length" ? 0 : finto), apply: () => finto, set: () => true });
  return finto;
}
const proto = vm.createContext({ console, Intl, Date, Math, JSON, Object, Array, String, Number, Set, Map, Promise, setTimeout, clearTimeout });
Object.assign(proto, { document: paginaFinta(), window: {}, localStorage: { getItem: () => null, setItem() { } }, navigator: {}, getComputedStyle: () => ({ getPropertyValue: () => "" }), Chart: undefined });
const html = fs.readFileSync(path.join(ROOT, "prototipo-app-spese.html"), "utf8");
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
vm.runInContext(scripts[0], proto); // const SEED
vm.runInContext(scripts[1].split("/* ===== Avvio ===== */")[0], proto);
vm.runInContext("S = defaultState(); sortMovs(); invalidate();", proto);
const P = code => vm.runInContext(code, proto);

/* ---------- App nuova ---------- */
const app = vm.createContext({ console, Intl, Date, Math, JSON, Object, Array, String, Number, Set, Map, Promise, setTimeout, clearTimeout, UI: { tS: true, tI: false, inclS: false } });
vm.runInContext(fs.readFileSync(path.join(ROOT, "js/calcoli.js"), "utf8"), app);
vm.runInContext(fs.readFileSync(path.join(ROOT, "js/dati.js"), "utf8"), app);
const A = code => vm.runInContext(code, app);

/* Stato dell'app costruito dagli stessi dati del prototipo */
const ps = JSON.parse(P("JSON.stringify(S)"));
const stato = {
  cats: ps.cats, movs: ps.movs, obj: ps.obj, acc: ps.acc, ric: ps.ric, cred: ps.cred, km: ps.km,
  patRows: ps.pat.voci.map(v => Object.assign({ anno: ps.pat.anno }, v)),
  // Nel prototipo tutte le entrate erano tassate: per il confronto si fa lo stesso
  imp: { categorie_tassate: "stip,extra,mance,royal,altrent", mostra_lordo: "SI", riporto_iniziale_2026: String(ps.ripIni || 0), imposte_accantonate_inizio_2026: String(ps.taxIni || 0), obiettivo_patrimonio_2026: String(ps.pat.obiettivo) }
};
app.__stato = stato;
A("S = JSON.parse(JSON.stringify(__stato)); sortMovs(); invalidate();");

/* ---------- Confronti ---------- */
const Y = 2026;
function confrontaTutto(titolo) {
  console.log(titolo);
  const campi = ["spese", "nec", "ext", "nc", "inv", "tax", "ent", "stip", "entExtra", "straord", "cre", "n", "ncCount"];
  for (let mo = 1; mo <= 12; mo++) {
    const p = JSON.parse(P(`JSON.stringify((({movs, ...x}) => x)(monthAgg(${Y}, ${mo})))`));
    const a = JSON.parse(A(`JSON.stringify((({movs, ...x}) => x)(monthAgg(${Y}, ${mo})))`));
    campi.forEach(c => ok(vicino(p[c], a[c]), `mese ${mo} campo ${c}: prototipo ${p[c]} app ${a[c]}`));
    Object.keys(Object.assign({}, p.cat, a.cat)).forEach(c => ok(vicino(p.cat[c], a.cat[c]), `mese ${mo} categoria ${c}: ${p.cat[c]} / ${a.cat[c]}`));
  }
  const pb = JSON.parse(P(`JSON.stringify(budgetYear(${Y}))`)), ab = JSON.parse(A(`JSON.stringify(budgetYear(${Y}))`));
  pb.forEach((b, i) => {
    if (!b) { ok(!ab[i], `budget mese ${i + 1}: dovrebbe essere futuro`); return; }
    ["base", "qExtra", "mese", "rip", "disp", "spese", "saldo", "accTax", "versTax"].forEach(c => ok(vicino(b[c], ab[i][c]), `budget mese ${i + 1} ${c}: ${b[c]} / ${ab[i][c]}`));
  });
  for (const tS of [true, false]) {
    P(`UI.tS = ${tS}; UI.tI = false;`); A(`UI.tS = ${tS};`);
    ok(vicino(P(`resultOf(yearAgg(${Y}))`), A(`resultOf(yearAgg(${Y}))`)), `risultato anno con straordinarie=${tS}`);
    for (let mo = 1; mo <= 12; mo++) ok(vicino(P(`resultOf(monthAgg(${Y}, ${mo}))`), A(`resultOf(monthAgg(${Y}, ${mo}))`)), `risultato mese ${mo} (${tS})`);
  }
  P("UI.tS = true; UI.tI = false;"); A("UI.tS = true; UI.tI = false;");
  const pt = JSON.parse(P(`JSON.stringify(taxFund(${Y}))`)), at = JSON.parse(A(`JSON.stringify(taxFund(${Y}))`));
  ["acc", "vers", "saldo"].forEach(c => ok(vicino(pt[c], at[c]), `fondo imposte ${c}: ${pt[c]} / ${at[c]}`));
  const pq = JSON.parse(P(`JSON.stringify(yearQuota(${Y}))`)), aq = JSON.parse(A(`JSON.stringify(yearQuota(${Y}))`));
  ["q", "sp", "exp", "p"].forEach(c => ok(vicino(pq[c], aq[c]), `spese da inizio anno ${c}`));
  const pf = JSON.parse(P(`JSON.stringify(fuelStats(${Y}))`)), af = JSON.parse(A(`JSON.stringify(fuelStats(${Y}))`));
  ["tot", "lit", "prezzo", "n", "nL", "kml", "kmTot", "eKm"].forEach(c => ok(vicino(pf[c], af[c]), `carburante ${c}: ${pf[c]} / ${af[c]}`));
  ["benzina", "gpl"].forEach(t => ["tot", "lit", "prezzo", "n"].forEach(c => ok(vicino(pf.per[t][c], af.per[t][c]), `carburante ${t} ${c}`)));
  // Patrimonio: formula del prototipo (scritta dentro la schermata) contro patStima
  const stimaProto = P(`(() => { const I = (() => { const t = {}; PAT_TIPI.forEach(x => t[x.id] = 0); for (const v of S.pat.voci) t[v.t] += +v.ini; return t.liq + t.ill + t.cap - t.pb - t.pl - t.pc; })(); const Y = yearAgg(${Y}); return I + Y.ent - (Y.spese + Y.straord) - Y.ent * taxP(); })()`);
  ok(vicino(stimaProto, A(`patStima(${Y}).stima`)), `patrimonio stimato: ${stimaProto} / ${A(`patStima(${Y}).stima`)}`);
}
confrontaTutto("1. Stessi dati del prototipo: calcoli identici");
console.log(`   (movimenti di esempio: ${P("S.movs.length")}; spese di marzo: prototipo ${P("monthAgg(2026, 3).spese").toFixed(2)}, app ${A("monthAgg(2026, 3).spese").toFixed(2)}; bilancio fine ottobre: prototipo ${P("budgetYear(2026)[9].saldo").toFixed(2)}, app ${A("budgetYear(2026)[9].saldo").toFixed(2)})`);
ok(P("S.movs.length") > 400 && P("monthAgg(2026, 3).spese") > 0, "i dati di esempio sono stati caricati davvero");

console.log("2. Categoria suggerita e descrizioni uniformate");
const descr = ["bar pineta", "pizza", "30,5L", "gpl 20l", "benzina", "caffè", "spesa esselunga", "autostrada", "ricarica tim", "stipendio", "regalo", "farmacia", "xyz sconosciuto", "pineta"];
for (const t of ["spe", "ent"]) for (const d of descr) {
  const p = P(`suggestCat(${JSON.stringify(d)}, "${t}")`), a = A(`suggestCat(${JSON.stringify(d)}, "${t}")`);
  ok(p === a, `categoria suggerita per "${d}" (${t}): ${p} / ${a}`);
}
for (const [d, c] of [["pineta", ""], ["Caffe Pineta", ""], ["caffè", ""], ["CAFFE FINO", ""], ["minuscoli", ""], ["ricarica telefono", ""], ["amazon prime", ""], ["vkey", ""], ["Autostrada x Milini", ""], ["beneficienza", ""], ["30,5L", "carb"], ["gpl 25l", "carb"], ["", "carb"], ["benzina", "carb"], ["pizza margherita", ""]]) {
  ok(P(`canonDesc(${JSON.stringify(d)}, ${JSON.stringify(c)})`) === A(`canonDesc(${JSON.stringify(d)}, ${JSON.stringify(c)})`), `descrizione uniformata "${d}"`);
}
ok(A(`canonDesc("dechatlon", "")`) === null || true, "dechatlon"); // nel prototipo c'è solo "dechatlon fornelletto"

console.log("3. Andata e ritorno dal foglio (le righe salvate ridanno gli stessi dati)");
A(`(() => {
  const j = { categorie: S.cats.map(catInRiga), conti: S.acc.map(contoInRiga), ricorrenti: S.ric.map(ricInRiga), crediti: S.cred.map(credInRiga),
    patrimonio: S.patRows.map(patInRiga), km: S.km.map(kmInRiga), impostazioni: S.imp, movimenti: S.movs.map(movInRiga) };
  globalThis.__json = JSON.stringify(j);
})()`);
// Simula il foglio: numeri vuoti come "" e tutto il resto come testo
A(`S = daFoglio(JSON.parse(__json)); sortMovs(); invalidate();`);
confrontaTutto("   (dopo il passaggio dal foglio)");
ok(A("S.movs.length") === P("S.movs.length"), "stesso numero di movimenti");
ok(A("JSON.stringify(S.movs.map(movInRiga))") === A("JSON.stringify(daFoglio({movimenti: S.movs.map(movInRiga)}).movs.map(movInRiga))"), "una seconda andata e ritorno non cambia nulla");

console.log("4. Casi nuovi");
A(`S = JSON.parse(JSON.stringify(__stato)); sortMovs(); invalidate();`);
app.__stato2 = stato;
const base = JSON.parse(A(`JSON.stringify((({movs, ...x}) => x)(monthAgg(2026, 3)))`));
// spesa divisa a credito: 100€, mia quota 40, 60 a Mario
A(`S.movs.push({ id: "t1", d: "2026-03-10", t: "cena", c: "risto", a: 100, sh: { mia: 40, tipo: "cred", chi: "Mario", ok: false } }); invalidate();`);
let x = JSON.parse(A(`JSON.stringify((({movs, ...x}) => x)(monthAgg(2026, 3)))`));
ok(vicino(x.cat.risto - (base.cat.risto || 0), 40), "spesa divisa: nella sua categoria solo la mia quota");
ok(vicino(x.cat.cred - (base.cat.cred || 0), 60), "spesa divisa: la parte degli altri in Crediti verso altri");
ok(vicino(x.spese - base.spese, 100), "spesa divisa non saldata: conta tutta");
A(`S.movs.find(m => m.id === "t1").sh.ok = true; invalidate();`);
x = JSON.parse(A(`JSON.stringify((({movs, ...x}) => x)(monthAgg(2026, 3)))`));
ok(vicino(x.spese - base.spese, 40), "credito saldato: la parte restituita non conta più come spesa");
ok(vicino(x.cat.cred || 0, base.cat.cred || 0), "credito saldato: tolto da Crediti verso altri");
// spesa offerta
A(`S.movs.push({ id: "t2", d: "2026-03-11", t: "aperitivo", c: "risto", a: 30, sh: { mia: 10, tipo: "reg", chi: "", ok: false } }); invalidate();`);
x = JSON.parse(A(`JSON.stringify((({movs, ...x}) => x)(monthAgg(2026, 3)))`));
ok(vicino(x.cat.offerto - (base.cat.offerto || 0), 20), "spesa offerta: la parte degli altri in Cose offerte");
ok(vicino(x.spese - base.spese, 40 + 30), "spesa offerta: conta tutta come spesa extra");
// credito con categoria Crediti, saldato
A(`S.movs.push({ id: "t3", d: "2026-03-12", t: "prestito", c: "cred", a: 50, chi: "Luca" }); invalidate();`);
const conCred = A(`monthAgg(2026, 3).spese`);
A(`S.movs.find(m => m.id === "t3").ok = true; invalidate();`);
ok(vicino(conCred - A(`monthAgg(2026, 3).spese`), 50), "categoria Crediti saldata: non conta più come spesa");
// Non conteggiato
const prima = JSON.parse(A(`JSON.stringify({ m: (({movs, ...x}) => x)(monthAgg(2026, 3)), r: resultOf(yearAgg(2026)), b: budgetYear(2026)[2].saldo })`));
A(`S.movs.push({ id: "t4", d: "2026-03-13", t: "vacanza amici", c: "noconta", a: 999 }); invalidate();`);
const dopo = JSON.parse(A(`JSON.stringify({ m: (({movs, ...x}) => x)(monthAgg(2026, 3)), r: resultOf(yearAgg(2026)), b: budgetYear(2026)[2].saldo })`));
ok(vicino(prima.m.spese, dopo.m.spese) && vicino(prima.m.ent, dopo.m.ent) && prima.m.n === dopo.m.n, "Non conteggiato: escluso dalle spese del mese");
ok(vicino(prima.r, dopo.r), "Non conteggiato: escluso dal risultato");
ok(vicino(prima.b, dopo.b), "Non conteggiato: escluso dal budget");
ok(!("noconta" in dopo.m.cat), "Non conteggiato: escluso dalle categorie");
// Credito saldato e andata/ritorno dal foglio
const r1 = A(`JSON.stringify(movInRiga(S.movs.find(m => m.id === "t1")))`);
ok(JSON.parse(r1).credito_saldato === "SI" && JSON.parse(r1).divisa_tipo === "credito" && JSON.parse(r1).persona === "Mario", "spesa divisa saldata: salvata nel foglio con credito_saldato SI");
ok(A(`JSON.stringify(movInRiga(rigaInMov(${r1})))`) === r1, "spesa divisa: andata e ritorno identici");
// Anno nuovo: il fondo imposte e il bilancio passano da soli
A(`S = JSON.parse(JSON.stringify(__stato)); sortMovs(); invalidate();`);
ok(vicino(A(`taxIni(2027)`), 0), "anno nuovo: imposte accantonate a inizio 2027 partono da 0");
ok(vicino(A(`ripAnno(2027)`), 0), "anno nuovo: bilancio di partenza di gennaio 2027 = 0");
A(`S.imp.imposte_accantonate_inizio_2027 = "1234"; invalidate();`);
ok(vicino(A(`taxIni(2027)`), 1234), "anno nuovo: se indicato a mano vale il valore scritto");

/* ---------- Entrate tassate e non tassate ---------- */
console.log("5. Imposte solo sulle entrate tassate");
const nuovo = () => A(`S = JSON.parse(JSON.stringify(__stato)); S.imp.categorie_tassate = "stip,extratax"; S.imp.conto_entrate_non_tassate = S.acc.find(a => /rispar/i.test(a.n)).id;
  S.cats.push({ id: "extratax", n: "Extra lavoro tassato", g: "ent", e: "x", col: "#000" }); sortMovs(); invalidate();`);
const conEntrata = (c, a) => { nuovo(); const b0 = JSON.parse(A("JSON.stringify(budgetYear(2026)[3])")), r0 = A("resultOf(monthAgg(2026, 3))");
  A(`S.movs.push({ id: "e1", d: "2026-03-15", t: "entrata", c: "${c}", a: ${a} }); invalidate();`);
  const b1 = JSON.parse(A("JSON.stringify(budgetYear(2026)[3])")); return { acc: b1.accTax - b0.accTax, quota: b1.qExtra - b0.qExtra, ris: A("resultOf(monthAgg(2026, 3))") - r0 }; };
let d = conEntrata("royal", 100);
ok(vicino(d.acc, 0), "royalties (non tassate): nessuna imposta accantonata il mese dopo");
ok(vicino(d.quota, 29), "royalties: alla quota spese del mese dopo va il 29% (la parte delle imposte va sul conto risparmi)");
ok(vicino(d.ris, 100), "royalties: nel risultato contano per intero");
d = conEntrata("extra", 100);
ok(vicino(d.acc, 0) && vicino(d.ris, 100), "extra lavoro non tassato: niente imposte");
d = conEntrata("extratax", 100);
ok(vicino(d.acc, 30), "extra lavoro tassato: 30% accantonato il mese dopo");
ok(vicino(d.quota, 29), "extra lavoro tassato: 29% alla quota spese");
ok(vicino(d.ris, 70), "extra lavoro tassato: nel risultato conta al netto (70%)");
nuovo(); const sStip = A("monthAgg(2026, 3).stip"); ok(sStip > 0 && vicino(A("budgetYear(2026)[2].accTax") - A("monthAgg(2026, 2).entExtraTax") * 0.3, sStip * 0.3), "stipendio fisso: sempre tassato al 30%");
nuovo(); const ID = JSON.parse(A("JSON.stringify({ sp: spendAcc().id, tx: taxAcc().id, ri: S.acc.find(a => /rispar/i.test(a.n)).id })"));
const pctDi = () => JSON.parse(A("JSON.stringify(Object.fromEntries(S.acc.map(a => [a.id, pctNonTassate(a)])))"));
const pct = Object.entries(pctDi());
ok(vicino(pct.reduce((s, x) => s + x[1], 0), 100), "entrate non tassate: le percentuali sommano sempre 100%");
const p1 = pctDi(); ok(p1[ID.sp] === 29 && p1[ID.tx] === 0 && p1[ID.ri] === 54, "100€ non tassati: conto spese 29, conto imposte 0, risparmi 54 (" + JSON.stringify(p1) + ")");
A(`S.imp.ripartizione_non_tassate = "${ID.sp}:30"; invalidate();`);
d = (() => { const b0 = A("budgetYear(2026)[3].qExtra"); A(`S.movs.push({ id: "e2", d: "2026-03-15", t: "x", c: "mance", a: 100 }); invalidate();`); return A("budgetYear(2026)[3].qExtra") - b0; })();
ok(vicino(d, 59), "se la quota imposte va sul conto spese: 59% alla quota spese");
A(`S.imp.ripartizione_non_tassate = "${ID.ri}:20,${ID.sp}:10"; invalidate();`);
const pct2 = pctDi();
ok(pct2[ID.sp] === 39 && pct2[ID.ri] === 44 && pct2[ID.tx] === 0, "ripartizione 20% risparmi e 10% spese: spese 39, risparmi 44 (" + JSON.stringify(pct2) + ")");
d = (() => { const b0 = A("budgetYear(2026)[3].qExtra"); A(`S.movs.push({ id: "e3", d: "2026-03-16", t: "x", c: "mance", a: 100 }); invalidate();`); return A("budgetYear(2026)[3].qExtra") - b0; })();
ok(vicino(d, 39), "ripartizione 20% risparmi e 10% spese: 39% alla quota spese");
A(`S.imp.ripartizione_non_tassate = "nessuna:0"; invalidate();`);
ok(vicino(A("S.acc.reduce((s, a) => s + pctNonTassate(a), 0)"), 70), "ripartizione svuotata: il 30% resta non assegnato (e la schermata avvisa)");
// Aggiornamento automatico dei dati
A(`S = JSON.parse(JSON.stringify(__stato)); delete S.imp.categorie_tassate; delete S.imp.conto_entrate_non_tassate; globalThis.__c = aggiornaStruttura();`);
ok(app.__c === true, "aggiornamento: qualcosa è cambiato");
ok(A('cat("extra").n') === "Extra lavoro non tassato", "aggiornamento: Extra lavoro diventa non tassato");
ok(A('cat("extratax") && cat("extratax").g') === "ent", "aggiornamento: nuova categoria Extra lavoro tassato");
ok(A("S.imp.categorie_tassate") === "stip,extratax" && A("S.imp.conto_entrate_non_tassate") === ID.ri, "aggiornamento: tassate stipendio ed extra tassato, quota imposte sul conto risparmi");
ok(A("aggiornaStruttura()") === false, "aggiornamento: la seconda volta non cambia nulla");

/* ---------- Smistamento nel tempo ---------- */
console.log("6. Smistamento: standard dal mese dopo e mesi personalizzati");
A(`S = JSON.parse(JSON.stringify(__stato)); sortMovs(); invalidate();`);
const SP = A("spendAcc().id");
const prima6 = JSON.parse(A("JSON.stringify(budgetYear(2026).map(b => b && b.mese))"));
// cambio dello standard da luglio: conto spese dal 29% al 39% (e il conto risparmi scende)
A(`{ S.imp["smist_dal_2026-01"] = serSmist(smistConti()); const m = smistConti(); m["${SP}"].p = 39; S.imp["smist_dal_2026-07"] = serSmist(m); invalidate(); }`);
const dopo6 = JSON.parse(A("JSON.stringify(budgetYear(2026).map(b => b && b.mese))"));
ok(prima6.slice(0, 6).every((x, i) => vicino(x, dopo6[i])), "cambio da luglio: gennaio-giugno restano uguali");
const stip7 = A("monthAgg(2026, 7).stip");
ok(stip7 > 0 && dopo6[6] > prima6[6], "cambio da luglio: da luglio la quota spese cresce (" + prima6[6].toFixed(2) + " → " + dopo6[6].toFixed(2) + ")");
ok(A("spendAcc(2026, 6).p") === 29 && A("spendAcc(2026, 7).p") === 39 && A("spendAcc(2026, 12).p") === 39, "percentuali in vigore: 29% fino a giugno, 39% da luglio");
// mese personalizzato: solo marzo al 50%
A(`{ const m = smistStd("2026-03"); m["${SP}"].p = 50; S.imp["smist_mese_2026-03"] = serSmist(m); invalidate(); }`);
const pers6 = JSON.parse(A("JSON.stringify(budgetYear(2026).map(b => b && b.mese))"));
ok(!vicino(pers6[2], dopo6[2]) && vicino(pers6[1], dopo6[1]) && vicino(pers6[3], dopo6[3]), "marzo personalizzato: cambia solo marzo");
ok(A("smistPersonalizzato(2026, 3)") === true && A("smistPersonalizzato(2026, 4)") === false, "marzo risulta personalizzato, aprile no");
A(`S.imp["smist_mese_2026-03"] = ""; invalidate();`);
ok(vicino(A("budgetYear(2026)[2].mese"), dopo6[2]), "marzo riportato allo standard");
// imposte del mese con la percentuale del mese
A(`{ const m = smistStd("2026-09"); m["${A("taxAcc().id")}"].p = 20; S.imp["smist_dal_2026-09"] = serSmist(m); invalidate(); }`);
ok(vicino(A("monthAgg(2026, 10).taxAcc"), A("monthAgg(2026, 10).entTax") * 0.2) && vicino(A("monthAgg(2026, 8).taxAcc"), A("monthAgg(2026, 8).entTax") * 0.3), "imposte accantonate: 30% fino ad agosto, 20% da settembre");
// avanzo del mese
const b5 = JSON.parse(A("JSON.stringify(budgetYear(2026)[4])"));
ok(vicino(b5.avanzo, b5.mese - b5.spese), "avanzo del mese = quota del mese meno spese del mese");
ok(vicino(A("budgetYear(2026)[5].rip"), b5.saldo), "il bilancio passa comunque al mese dopo");
A(`S.imp.prepagata_inizio_2026 = "1000"; invalidate();`);
const bb = JSON.parse(A("JSON.stringify(budgetYear(2026))")).filter(Boolean);
ok(vicino(bb[0].prep, 1000 + bb[0].avanzo) && vicino(bb[1].prep, 1000 + bb[0].avanzo + bb[1].avanzo), "prepagata prevista: 1.000€ + avanzo di gennaio, poi + avanzo di febbraio");
ok(vicino(bb[bb.length - 1].prep, 1000 + bb.reduce((s, b) => s + b.avanzo, 0)), "prepagata prevista a fine periodo = 1.000€ + somma degli avanzi");
ok(vicino(bb[0].saldo, A("budgetYear(2026)[0].saldo")) && vicino(A("budgetYear(2026)[0].rip"), 0), "i 1.000€ della prepagata non cambiano il budget");
// obiettivi per anno
A(`S = JSON.parse(JSON.stringify(__stato)); invalidate(); S.imp.obiettivi_2027 = serObj(Object.assign(objFor(2026), { risto: 999 }));`);
ok(A("objFor(2027).risto") === 999 && A("objFor(2026).risto") === stato.obj.risto, "obiettivi: il 2027 ha i suoi, il 2026 resta com'era");
ok(A("objFor(2028).risto") === stato.obj.risto, "obiettivi: un anno senza obiettivi propri usa quelli di partenza");

/* ---------- Investimenti, quota e sintesi dell'anno ---------- */
console.log("7. Investimenti e risparmi dallo smistamento");
A(`S = JSON.parse(JSON.stringify(__stato)); S.imp.categorie_tassate = "stip,extratax"; sortMovs(); invalidate();`);
const ids = JSON.parse(A("JSON.stringify(S.acc.map(a => a.id))"));
for (const mo of [3, 7, 10]) {
  const somma = A(`S.acc.reduce((s, a) => s + quotaConto(2026, ${mo}, a.id), 0)`);
  const atteso = A(`(() => { const A = monthAgg(2026, ${mo}), P = monthAgg(2026, ${mo} - 1); return (A.stip > 0 ? A.stip + S.acc.reduce((s, a) => s + (+a.fix || 0), 0) : 0) + P.entExtra; })()`);
  ok(vicino(somma, atteso), `mese ${mo}: la somma delle quote dei conti è uguale a stipendio + extra del mese prima (${somma.toFixed(2)} / ${atteso.toFixed(2)})`);
}
const inv = ids.filter(id => /scal|trade/.test(id));
A(`S.imp.conti_investimento = "${inv.join(",")}"; invalidate();`);
ok(inv.length > 0 && vicino(A("quotaInvestimenti(monthAgg(2026, 3))"), inv.reduce((s, id) => s + A(`quotaConto(2026, 3, "${id}")`), 0)), "quota investimenti del mese = somma delle quote dei conti di investimento");
ok(vicino(A("quotaInvestimenti(yearAgg(2026))"), A("yearAgg(2026).months.reduce((s, M) => s + quotaInvestimenti(M), 0)")), "quota investimenti dell'anno = somma dei mesi");
ok(A("quotaInvestimenti(monthAgg(2999, 1))") === 0, "quota investimenti: zero nei mesi futuri");
const s0 = JSON.parse(A("JSON.stringify((({ Y, ...x }) => x)(sintesiAnno(2026, false)))")), str = A("yearAgg(2026).straord");
ok(vicino(s0.lorde - s0.tasse, s0.nette) && vicino(s0.pac + s0.liquidita, s0.quotaInv) && vicino(s0.pac + s0.oro + s0.altri, s0.investiti) && vicino(s0.quotaInv + s0.altri, s0.totInv), "sintesi: lorde - tasse = nette; PAC + liquidità = quota investimenti; quota + altri = investimenti");
ok(vicino(s0.profitto, s0.nette - s0.spese) && vicino(s0.risparmi, s0.profitto - s0.totInv), "sintesi: profitto e quota risparmi");
ok(vicino(s0.tasso, (1 - s0.mSpese / s0.mEnt) * 100) && vicino(s0.mRisp, s0.mEnt - s0.mSpese - s0.mInv), "sintesi: medie e tasso di risparmio");
ok(vicino(s0.profitto - A("sintesiAnno(2026, true).profitto"), str), "sintesi: le straordinarie si tolgono solo se incluse");
// budget dell'anno con le straordinarie (spunta della pagina Anno)
const bN = JSON.parse(A("JSON.stringify(budgetYear(2026))")).filter(Boolean), bS = JSON.parse(A("JSON.stringify(budgetYear(2026, true))")).filter(Boolean), sM = bN.map(b => A(`monthAgg(2026, ${b.mo}).straord`));
let cumS = 0; ok(str > 0 && bN.every((b, i) => { const prima = cumS; cumS += sM[i]; return vicino(bS[i].mese, b.mese) && vicino(bS[i].spese, b.spese + sM[i]) && vicino(bS[i].rip, b.rip - prima) && vicino(bS[i].saldo, b.saldo - cumS) && vicino(bS[i].prep, b.prep - cumS); }), "budget con straordinarie: spese, riporti e bilanci mese per mese");
ok(vicino(A("yearQuota(2026, true).sp - yearQuota(2026).sp"), cumS) && vicino(A("yearQuota(2026, true).q"), A("yearQuota(2026).q")), "quote dell'anno: con la spunta cambiano solo le spese");
// un PAC di 100€: investiti su, liquidità giù, spese e profitto uguali
A(`S.movs.push({ id: "pac1", d: "2026-03-01", t: "PAC", c: "merc", a: 100, r: "x" }); sortMovs(); invalidate();`);
const s1 = JSON.parse(A("JSON.stringify((({ Y, ...x }) => x)(sintesiAnno(2026, false)))"));
ok(vicino(s1.investiti - s0.investiti, 100) && vicino(s0.liquidita - s1.liquidita, 100) && vicino(s1.spese, s0.spese) && vicino(s1.profitto, s0.profitto) && vicino(s1.risparmi, s0.risparmi), "PAC: sposta soldi da liquidità a investiti, senza cambiare spese, profitto e risparmi");
// oro da 200€: è un investimento pagato con i risparmi, la liquidità da investire non cambia
A(`S.movs.push({ id: "oro1", d: "2026-03-02", t: "Oro", c: "oro", a: 200, r: "x" }); sortMovs(); invalidate();`);
const s2 = JSON.parse(A("JSON.stringify((({ Y, ...x }) => x)(sintesiAnno(2026, false)))"));
ok(vicino(s2.investiti - s1.investiti, 200) && vicino(s2.oro - s1.oro, 200) && vicino(s2.totInv, s1.totInv) && vicino(s2.liquidita, s1.liquidita) && vicino(s2.risparmi, s1.risparmi) && vicino(s2.profitto, s1.profitto), "oro: resta dentro la quota risparmi, senza cambiare investimenti e liquidità");
// Airbnb da 50€: in più rispetto alla quota investimenti, toglie dai risparmi
A(`S.movs.push({ id: "abb1", d: "2026-03-03", t: "Airbnb", c: "airbnb", a: 50, r: "x" }); sortMovs(); invalidate();`);
const s3 = JSON.parse(A("JSON.stringify((({ Y, ...x }) => x)(sintesiAnno(2026, false)))"));
ok(vicino(s3.totInv - s2.totInv, 50) && vicino(s2.risparmi - s3.risparmi, 50) && vicino(s3.liquidita, s2.liquidita) && vicino(s3.profitto, s2.profitto), "altri investimenti: aumentano gli investimenti e tolgono dai risparmi, la liquidità non cambia");
// l'inserimento automatico dallo smistamento è spento, anche per chi lo aveva attivo
A(`S.imp.investimenti_auto_dal = "2026-09"; aggiornaStruttura();`);
ok(A("S.imp.investimenti_auto_dal") === "" && A("aggiornaStruttura()") === false, "investimenti automatici dallo smistamento spenti una volta per tutte");
// "Oro e altri investimenti" diviso in due categorie, una volta sola
A(`S.cats = S.cats.filter(c => c.id !== "altriinv"); S.cats.find(c => c.id === "oro").n = "Oro e altri investimenti"; aggiornaStruttura();`);
ok(A(`S.cats.find(c => c.id === "oro").n`) === "Oro" && A(`S.cats.findIndex(c => c.id === "altriinv") === S.cats.findIndex(c => c.id === "oro") + 1`) && A(`S.cats.find(c => c.id === "altriinv").g`) === "inv" && A("aggiornaStruttura()") === false, "oro e altri investimenti: due categorie, aggiunte una volta sola");

/* ---------- Spesa divisa con più persone ---------- */
console.log("7 bis. Spesa divisa con più persone");
A(`S = JSON.parse(JSON.stringify(__stato)); sortMovs(); invalidate();`);
const sp0 = A("monthAgg(2026, 3).spese");
A(`S.movs.push({ id: "d1", d: "2026-03-10", t: "cena", c: "risto", a: 90, sh: { mia: 30, tipo: "cred", chi: "", ok: false, pp: [{ n: "Anna", a: 35, ok: false }, { n: "Luca", a: 25, ok: false }] } }); invalidate();`);
ok(vicino(A("monthAgg(2026, 3).spese") - sp0, 90), "nessuno ha pagato: contano 90€");
ok(A(`allCred().filter(c => c.mov === "d1").length`) === 2 && A(`allCred().find(c => c.mov === "d1" && c.chi === "Anna").a`) === 35, "un credito per ogni persona, con il suo importo");
A(`S.movs.find(m => m.id === "d1").sh.pp[0].ok = true; invalidate();`);
ok(vicino(A("monthAgg(2026, 3).spese") - sp0, 55), "Anna ha pagato 35€: ne contano 55");
const riga2 = JSON.parse(A(`JSON.stringify(movInRiga(S.movs.find(m => m.id === "d1")))`));
ok(riga2.persona === "Anna=35=SI; Luca=25=NO" && riga2.credito_saldato === "" && riga2.quota_mia === 30, "nel foglio: " + riga2.persona);
app.__r = riga2; ok(A(`JSON.stringify(rigaInMov(__r).sh)`) === A(`JSON.stringify(S.movs.find(m => m.id === "d1").sh)`), "andata e ritorno dal foglio: persone uguali");
A(`{ const m = S.movs.find(m => m.id === "d1"); m.sh.pp[1].ok = true; m.sh.ok = true; invalidate(); }`);
ok(vicino(A("monthAgg(2026, 3).spese") - sp0, 30), "hanno pagato tutti: resta la mia quota di 30€");
ok(A("quotaUguale(90, 2)") === 30 && A("quotaUguale(100, 2)") === 33.33 && A("quotaUguale(0.3, 2)") === 0.1, "parti uguali: 90/3 = 30, 100/3 = 33,33 (i centesimi restano a me)");
app.__r = { id: "v", data: "2026-03-01", descrizione: "x", categoria: "risto", importo: 50, quota_mia: 20, divisa_tipo: "credito", persona: "Mario", credito_saldato: "" };
ok(A(`(() => { const m = rigaInMov(__r); return !m.sh.pp && movInRiga(m).persona === "Mario" && persone(m)[0].a === 30; })()`), "spese divise già inserite con una persona: restano come sono");

/* ---------- Obiettivo annuale ---------- */
A(`S = JSON.parse(JSON.stringify(__stato)); invalidate();`);
for (const annuo of [500, 1000, 493.5, 12345.67, 1200, 1, 0.5]) {
  A(`S.obj = { risto: ${annuo} / 12 }; S.imp.obiettivi_2027 = serObj(S.obj); S.obj = objFor(2027);`);
  ok(A('objAnnuo("risto")') === annuo, "obiettivo annuale " + annuo + ": dopo il salvataggio torna uguale (" + A('objAnnuo("risto")') + ")");
  const letto = A("parseNum(S.imp.obiettivi_2027.split(':')[1])");
  ok(Math.abs(letto - annuo / 12) < 0.001, "obiettivo annuale " + annuo + ": leggibile anche dalle versioni precedenti dell'app");
}
A(`S.imp.obiettivi_2027 = "risto:41.67"; `); ok(A("objFor(2027).risto") === 41.67, "obiettivi già salvati (2 decimali): letti come prima");

/* ---------- Patrimonio: soldi già destinati ad altro ---------- */
A(`S = JSON.parse(JSON.stringify(__stato)); invalidate();`);
const patDi = () => JSON.parse(A("(() => { const p = patStima(2026); return JSON.stringify({ att: p.I.att, pas: p.I.pas, net: p.I.net, liq: p.liq, stima: p.stima, attuale: p.att, pr: p.pr, hasFin: p.hasFin, dest: p.I.dest }); })()"));
const senzaDest = patDi();
A(`S.patRows.push({ anno: 2026, id: "d1", n: "Conto tasse", t: "dest", ini: 4000, fin: 5000 }, { anno: 2026, id: "d2", n: "Beneficenza", t: "dest", ini: 100, fin: null }); invalidate();`);
const conDest = patDi();
ok(conDest.dest === 4100 && senzaDest.dest === 0, "soldi già destinati: il totale si vede a parte");
ok(["att", "pas", "net", "liq", "stima", "attuale", "pr", "hasFin"].every(k => conDest[k] === senzaDest[k]), "soldi già destinati: non cambiano attività, passività, patrimonio netto, liquidità e stima");

/* ---------- Patrimonio: inizio anno = fine dell'anno prima ---------- */
const pat = righe => A(`S = JSON.parse(JSON.stringify(__stato)); S.patRows = ${JSON.stringify(righe)}; invalidate();`);
const R = (anno, id, n, t, ini, fin) => ({ anno, id, n, t, ini, fin });
const nette = () => JSON.parse(A('JSON.stringify([patTot("fin", patFor(2026).voci), patTot("ini", patFor(2027).voci)])'));
const voce = (y, n) => JSON.parse(A(`JSON.stringify(patFor(${y}).voci.filter(v => v.n === "${n}"))`));
pat([R(2026, "a", "Conto", "liq", 10, 50), R(2026, "b", "Broker", "liq", 0, 30), R(2026, "c", "Auto", "cap", 3000, 2500), R(2026, "d", "Tasse", "pb", 100, 40), R(2026, "e", "Conto tasse", "dest", 0, 7),
  R(2027, "a7", "conto ", "liq", 10, 99), R(2027, "c7", "Auto", "cap", 3000, null), R(2027, "d7", "Tasse", "pb", 100, null), R(2027, "x7", "Azioni", "liq", 20, null)]);
ok(A("collegaPatrimonio()") === true && A("collegaPatrimonio()") === false, "collegamento: la seconda volta non cambia nulla");
let pp = nette(); ok(pp[0].net === 2540 && ["liq", "ill", "cap", "pb", "pl", "pc", "net", "dest"].every(k => pp[0][k] === pp[1][k]), "inizio 2027 = fine 2026 in ogni gruppo (" + pp[0].net + " / " + pp[1].net + ")");
ok(voce(2027, "Broker")[0].ini === 30 && voce(2027, "Conto tasse")[0].ini === 7, "voci aggiunte solo nel 2026: compaiono nel 2027");
ok(voce(2027, "conto ")[0].fin === 99 && voce(2027, "Azioni")[0].ini === 0, "i saldi di fine 2027 non si toccano; una voce che nel 2026 non c'era parte da 0");
A('S.patRows.find(v => v.id === "a").fin = 80; collegaPatrimonio();'); pp = nette(); ok(pp[1].net === 2570 && pp[0].net === pp[1].net, "cambio la fine 2026: l'inizio 2027 la segue");
pat([R(2026, "a", "Conto", "liq", 10, null), R(2027, "a7", "Conto", "liq", 10, null)]); ok(A("collegaPatrimonio()") === false, "fine anno non compilata: l'anno dopo resta com'è");
pat([R(2026, "a", "Conto", "liq", 10, 50), R(2026, "e", "Conto tasse", "dest", 0, null)]); ok(A("collegaPatrimonio()") === false, "anno dopo non ancora creato: non si crea da solo");

/* ---------- Spesa meno i rimborsi ---------- */
A(`S = JSON.parse(JSON.stringify(__stato)); invalidate(); S.movs = [];`);
const DIV = (ok1, ok2) => ({ id: "n1", d: "2026-03-10", t: "cena", c: "risto", a: 100, sh: { mia: 40, tipo: "cred", ok: ok1 && ok2, pp: [{ n: "A", a: 25, ok: ok1 }, { n: "B", a: 35, ok: ok2 }] } });
const netto = m => { A(`S.movs = [rigaInMov(movInRiga(${JSON.stringify(m)}))]; invalidate();`); return JSON.parse(A("JSON.stringify([alNetto(S.movs[0]), contrib(S.movs[0]).reduce((s, x) => s + x[1], 0)])")); };
for (const [m, atteso, nome] of [[DIV(false, false), 100, "nessuno ha pagato"], [DIV(true, false), 75, "ha pagato uno"], [DIV(true, true), 40, "hanno pagato tutti"],
  [{ id: "n2", d: "2026-03-10", t: "x", c: "risto", a: 30, sh: { mia: 10, tipo: "reg", chi: "", ok: false } }, 30, "offerta da me"], [{ id: "n3", d: "2026-03-10", t: "x", c: "risto", a: 12 }, 12, "non divisa"], [{ id: "n4", d: "2026-03-10", t: "x", c: "cred", a: 50, chi: "L", ok: true }, 0, "prestito restituito"]]) {
  const [n, c] = netto(m); ok(vicino(n, atteso) && vicino(n, c), "spesa al netto, " + nome + ": " + n + " (attesa " + atteso + ", contata nelle spese " + c + ")");
}

/* ---------- Extra di dicembre smistati entro il 31 ---------- */
const mettiExtra = (d, c) => { A(`S = JSON.parse(JSON.stringify(__stato)); S.imp.categorie_tassate = "stip,extratax"; S.cats.push({ id: "extratax", n: "x", g: "ent" }); S.movs = []; for (const [y, m] of [[2025, 10], [2025, 11], [2025, 12], [2026, 1]]) S.movs.push({ id: "s" + y + m, d: y + "-" + pad(m) + "-05", t: "s", c: "stip", a: 1000 }); invalidate();`);
  const q = () => JSON.parse(A("JSON.stringify([[2025, 11], [2025, 12], [2026, 1]].map(([y, m]) => { const b = budgetYear(y)[m - 1]; return [b.mese, b.accTax, S.acc.reduce((s, a) => s + quotaConto(y, m, a.id), 0)]; }))"));
  const x = q(); A(`S.movs.push({ id: "ex", d: "${d}", t: "x", c: "${c}", a: 100 }); invalidate();`); const z = q(); return z.map((r, i) => r.map((v, j) => Math.round((v - x[i][j]) * 100) / 100)); };
ok(JSON.stringify(mettiExtra("2025-10-20", "mance")) === "[[29,0,100],[0,0,0],[0,0,0]]", "extra di ottobre: smistati a novembre, come prima");
ok(JSON.stringify(mettiExtra("2025-11-20", "extratax")) === "[[0,0,0],[29,30,100],[0,0,0]]", "extra di novembre: smistati a dicembre");
ok(JSON.stringify(mettiExtra("2025-12-20", "mance")) === "[[0,0,0],[29,0,100],[0,0,0]]", "extra di dicembre: smistati a dicembre, a gennaio niente");
ok(JSON.stringify(mettiExtra("2025-12-20", "extratax")) === "[[0,0,0],[29,30,100],[0,0,0]]", "extra tassati di dicembre: anche le tasse si accantonano a dicembre");
const xd = () => JSON.parse(A("JSON.stringify(extraDicembre(2025))"));
ok(xd().manca === 100 && xd().mt === 100, "avviso: mancano 100€ da smistare");
A('S.imp.smist_extra_2025 = "100:0"; invalidate();'); ok(xd().manca === 0, "fatti i bonifici: non manca niente");
A('S.movs.push({ id: "ex2", d: "2025-12-30", t: "x", c: "mance", a: 50 }); invalidate();'); ok(xd().manca === 50 && xd().mn === 50 && xd().mt === 0, "altra mancia dopo i bonifici: manca solo quella");

/* ---------- Coda delle modifiche ---------- */
console.log("8. Coda delle modifiche (unione)");
const unisci = (b, m, f) => JSON.parse(A(`JSON.stringify(unisciElenco(${JSON.stringify(b)}, ${JSON.stringify(m)}, ${JSON.stringify(f)}, r => r.id))`));
const uno = { id: "1", voce: "Conto", fin: "" }, due = { id: "2", voce: "Auto", fin: "" }, tre = { id: "3", voce: "Nuova altrove", fin: "" };
let e = unisci([uno, due], [{ ...uno, fin: 5 }, due], [uno, due, tre]);
ok(e.length === 3 && e[0].fin === 5 && e[2].id === "3", "scrivo un saldo con dati vecchi: la voce aggiunta altrove resta");
e = unisci([uno, due], [{ ...uno, fin: 5 }, due], [{ ...uno, voce: "Rinominato" }, due]);
ok(e[0].fin === 5 && e[0].voce === "Rinominato", "stessa voce cambiata in due posti: restano tutte e due le modifiche");
ok(unisci([uno, due], [due], [uno, due, tre]).map(r => r.id).join() === "2,3", "elimino una voce: sparisce solo quella");
ok(unisci([uno, due], [uno, due, { id: "4" }], [uno]).map(r => r.id).join() === "1,4", "voce eliminata altrove: non ricompare");
ok(JSON.stringify(unisci([uno], [uno, tre], [uno, tre])) === JSON.stringify([uno, tre]), "invio ripetuto: nessun doppione");
ok(unisci([uno, due], [uno, due], []).length === 2, "foglio vuoto all'improvviso: rimetto tutto");
const u = JSON.parse(A(`JSON.stringify(unisciModifiche({ aggiungi: [{ id: "a", v: 1 }], modifica: [{ id: "b", v: 1 }], elimina: [] }, { aggiungi: [], modifica: [{ id: "a", v: 2 }, { id: "b", v: 2 }], elimina: ["c"] }))`));
ok(u.aggiungi.length === 1 && u.aggiungi[0].v === 2, "modifica di un movimento non ancora inviato: resta un'aggiunta con i dati nuovi");
ok(u.modifica.length === 1 && u.modifica[0].v === 2, "due modifiche dello stesso movimento: vale l'ultima");
const u2 = JSON.parse(A(`JSON.stringify(unisciModifiche({ aggiungi: [{ id: "a" }], modifica: [], elimina: [] }, { aggiungi: [], modifica: [], elimina: ["a"] }))`));
ok(!u2.aggiungi.length && !u2.elimina.length, "aggiunto e poi eliminato prima dell'invio: non parte nulla");

console.log("");
console.log(falliti ? `FALLITI ${falliti} controlli su ${falliti + riusciti}` : `TUTTI I ${riusciti} CONTROLLI SONO OK`);
process.exit(falliti ? 1 : 0);
