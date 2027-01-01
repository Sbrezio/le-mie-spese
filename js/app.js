/* Interfaccia dell'app "Le mie spese": schermate, moduli, finestre, grafici. */
"use strict";
/* ===== Navigazione ===== */
const UI = { tab: "ins", y: new Date().getFullYear(), mo: new Date().getMonth() + 1, inclS: false, showInv: false, lineL: true, lineN: true, lineQ: true, tS: true, altro: null, open: {}, f: { mo: String(new Date().getMonth() + 1), c: "", q: "" }, form: null, annoSez: "sin" };
let charts = [];
function killCharts() { charts.forEach(c => { try { c.destroy(); } catch (e) { } }); charts = []; }
function go(tab, sub) { UI.tab = tab; if (tab === "altro") UI.altro = sub || null; render(); window.scrollTo(0, 0); }
document.getElementById("nav").addEventListener("click", e => { const b = e.target.closest("button[data-tab]"); if (b) go(b.dataset.tab); });

let LEGS = [];
function legBtn(t) { LEGS.push(t); return `<button type="button" class="legbtn" data-act="leg" data-k="${LEGS.length - 1}" aria-label="Legenda" title="Legenda">?</button>`; }
function render() {
  killCharts(); LEGS = [];
  const v = document.getElementById("view");
  // Primo avvio: niente collegamento al foglio. Oppure collegato ma dati non ancora arrivati.
  const nav = document.getElementById("nav");
  if (!leggiCfg()) { nav.hidden = true; document.getElementById("ttl").textContent = "Le mie spese"; v.innerHTML = viewCollega(); return; }
  if (!S) { nav.hidden = true; v.innerHTML = `<section class="card"><h2>Caricamento dei dati...</h2><div class="small muted">Sto leggendo il tuo Google Foglio. La prima volta può volerci qualche secondo.</div><div id="loadErr" class="small neg"></div></section>`; return; }
  nav.hidden = false;
  if (S.objAnno !== UI.y) { S.obj = objFor(UI.y); S.objAnno = UI.y; } // obiettivi dell'anno che si sta guardando
  document.querySelectorAll("#nav button").forEach(b => b.classList.toggle("on", b.dataset.tab === UI.tab));
  const ttl = { ins: "Le mie spese", mov: "Movimenti", mese: "Analisi del mese", anno: "Analisi dell'anno", altro: "Altro" }[UI.tab];
  document.getElementById("ttl").textContent = ttl;
  // Se una schermata si blocca, invece di non fare niente mostra l'errore (da comunicare a chi mantiene l'app)
  try {
    if (UI.tab === "ins") v.innerHTML = viewIns();
    else if (UI.tab === "mov") v.innerHTML = viewMov();
    else if (UI.tab === "mese") v.innerHTML = viewMese();
    else if (UI.tab === "anno") v.innerHTML = viewAnno();
    else v.innerHTML = viewAltro();
    afterRender();
  } catch (e) {
    v.innerHTML = `<section class="banner warn"><b>Questa schermata non si è aperta per un errore.</b><div class="small">Versione ${VERSIONE_APP}. Errore: ${esc(e && e.message ? e.message : String(e))}</div><div class="tiny" style="overflow-wrap:anywhere">${esc(String(e && e.stack || "").split("\n").slice(0, 3).join(" · "))}</div><div class="small">Le altre schermate funzionano: puoi tornare indietro con la barra in basso.</div></section>`;
  }
}

/* ===== Modulo di inserimento (usato anche per modificare) ===== */
function newForm(m) {
  if (m) {
    const g = grpOf(m.c);
    return { id: m.id, tipo: g === "ent" ? "ent" : "spe", a: String(m.a).replace(".", ","), t: m.t, c: m.c || "", d: m.d, n: m.n || "", s: !!m.s, l: m.l ? String(m.l).replace(".", ",") : "", sh: !!m.sh, mia: m.sh ? String(m.sh.mia).replace(".", ",") : "", shT: m.sh ? m.sh.tipo : "cred", pp: persone(m).map(p => ({ n: p.n, a: String(p.a).replace(".", ","), ok: !!p.ok })), chi: m.sh ? "" : (m.chi || ""), ft: m.ft || "", manual: true, r: m.r };
  }
  return { id: null, tipo: "spe", a: "", t: "", c: "", d: todayISO(), n: "", s: false, l: "", sh: false, mia: "", shT: "cred", pp: [], chi: "", manual: false };
}
/* Quante volte è stata usata ogni categoria: serve a mettere in cima le più scelte */
function catUse() { if (!CACHE.use) { CACHE.use = {}; S.movs.forEach(m => { if (m.c) CACHE.use[m.c] = (CACHE.use[m.c] || 0) + 1; }); } return CACHE.use; }
const CAT_VUOTA = `<span class="muted">Scegli la categoria</span>`;
/* Elenco delle categorie con la barra "Cerca". cb riceve l'id scelto. */
function openCatPicker(tipo, sel, noNew, cb) {
  const U = catUse(); const holder = document.createElement("div");
  const voci = q => {
    const n = norm(q);
    return OKG(tipo).map(g => {
      const cs = catsOf(g).filter(c => (!c.off || c.id === sel) && norm(c.n).includes(n)).sort((a, b) => (U[b.id] || 0) - (U[a.id] || 0));
      return cs.length ? `<div class="dayh">${esc(gname(g))}</div>` + cs.map(c => `<button type="button" class="catvoce${c.id === sel ? " on" : ""}" data-cid="${esc(c.id)}"><span class="emo">${esc(c.e)}</span> ${esc(c.n)}</button>`).join("") : "";
    }).join("") || `<div class="muted small">Nessuna categoria con questo nome.</div>`;
  };
  holder.innerHTML = `<div class="modal"><div class="sheet catsheet" role="dialog" aria-modal="true" aria-label="Scegli la categoria">
    <div class="row between"><h2>Categoria</h2><button type="button" class="ghost" data-no="1">Chiudi</button></div>
    <input id="catq" type="search" placeholder="Cerca" aria-label="Cerca categoria" autocomplete="off">
    <div class="catlist">${voci("")}</div>
    ${noNew ? "" : `<button type="button" data-cid="__new">+ Nuova categoria...</button>`}</div></div>`;
  document.body.appendChild(holder);
  const q = holder.querySelector("#catq"), lista = holder.querySelector(".catlist");
  const scegli = id => { holder.remove(); if (id === "__new") openNewCat(tipo === "ent" ? "ent" : "ext", cb); else cb(id); };
  q.addEventListener("input", () => { lista.innerHTML = voci(q.value); lista.scrollTop = 0; });
  q.addEventListener("keydown", e => {
    if (e.key === "Escape") holder.remove();
    else if (e.key === "Enter" && q.value.trim()) { e.preventDefault(); const b = lista.querySelector("[data-cid]"); if (b) scegli(b.dataset.cid); }
  });
  holder.addEventListener("click", e => {
    if (e.target.dataset.no || e.target.classList.contains("modal")) { holder.remove(); return; }
    const b = e.target.closest("[data-cid]"); if (b) scegli(b.dataset.cid);
  });
  // Sul computer si può scrivere subito; sul telefono la tastiera si apre solo toccando la barra, così l'elenco resta visibile
  if (window.matchMedia && window.matchMedia("(pointer: fine)").matches) q.focus();
}
/* Spesa divisa: una riga per ogni persona che mi deve i soldi, con importo e spunta "ha pagato" */
function personeHTML(F, pfx, people) {
  return `<button type="button" data-act="ppdiv">Dividi in parti uguali (me compreso)</button>
    ${F.pp.map((p, i) => `<div class="prow">
      <input id="${pfx}pn${i}" list="${pfx}ppl" value="${esc(p.n)}" data-pp="${i}" data-k="n" placeholder="nome" aria-label="Nome persona ${i + 1}" autocomplete="off">
      <button type="button" class="ghost danger" data-act="ppdel" data-i="${i}" aria-label="Togli persona ${i + 1}">✕</button>
      <input id="${pfx}pa${i}" class="num" inputmode="decimal" value="${esc(p.a)}" data-pp="${i}" data-k="a" placeholder="quanto mi deve" aria-label="Importo persona ${i + 1}" autocomplete="off">
      <label class="chk"><input type="checkbox" id="${pfx}po${i}" data-pp="${i}" data-k="ok" ${p.ok ? "checked" : ""}>Ha pagato</label>
    </div>`).join("")}
    <datalist id="${pfx}ppl">${people.map(p => `<option value="${esc(p)}">`).join("")}</datalist>
    <button type="button" class="ghost" data-act="ppadd" style="align-self:flex-start">+ Aggiungi persona</button>
    <div id="${pfx}ppsum">${personeSum(F)}</div>`;
}
function personeSum(F) {
  const tot = parseNum(F.a) || 0, val = p => parseNum(p.a) || 0;
  const mia = r2(tot - F.pp.reduce((s, p) => s + val(p), 0)), aperti = r2(F.pp.filter(p => !p.ok).reduce((s, p) => s + val(p), 0));
  if (mia < 0) return `<div class="small neg">Le quote degli altri superano il totale della spesa di ${eur(-mia)}.</div>`;
  return `<div class="kv small"><span>La mia quota</span><b>${eur(mia)}</b><span>Ancora da ricevere</span><b>${eur(aperti)}</b><span>Conta nelle mie spese</span><b>${eur(r2(mia + aperti))}</b></div>`;
}
function formHTML(F, pfx) {
  const people = [...new Set(allCred().map(c => c.chi))];
  const isCarb = F.c === "carb";
  return `
  <div class="seg" role="group" aria-label="Tipo di movimento">
    <button type="button" data-act="ftipo" data-v="spe" class="${F.tipo === "spe" ? "on" : ""}">Spesa</button>
    <button type="button" data-act="ftipo" data-v="ent" class="${F.tipo === "ent" ? "on" : ""}">Entrata</button>
  </div>
  <label for="${pfx}a">Importo
    <input id="${pfx}a" class="amount num" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${esc(F.a)}" data-f="a"></label>
  <label for="${pfx}t">Descrizione
    <input id="${pfx}t" autocomplete="off" placeholder="${F.tipo === "ent" ? "es. stipendio, provvigione" : "es. bar pineta, pizza, 30L"}" value="${esc(F.t)}" data-f="t"></label>
  <div id="${pfx}sug"></div>
  <label for="${pfx}c">Categoria
    <button type="button" id="${pfx}c" class="catbtn" data-act="fcat">${F.c ? esc(catLab(F.c)) : CAT_VUOTA}</button></label>
  <div id="${pfx}hint" class="hint" aria-live="polite">${F.hint || ""}</div>
  ${isCarb ? `<div class="seg" role="group" aria-label="Tipo di carburante"><button type="button" data-act="fft" data-v="benzina" class="${(F.ft || "benzina") === "benzina" ? "on" : ""}">⛽ Benzina</button><button type="button" data-act="fft" data-v="gpl" class="${F.ft === "gpl" ? "on" : ""}">🔵 GPL</button></div>` : ""}
  <div class="grid2">
    <label for="${pfx}d">Data<input id="${pfx}d" type="date" value="${esc(F.d)}" data-f="d"></label>
    ${isCarb ? `<label for="${pfx}l">Litri<input id="${pfx}l" inputmode="decimal" placeholder="es. 30,5" value="${esc(F.l)}" data-f="l"></label>` : F.c === "cred" ? `<label for="${pfx}chi2">Chi me li deve<input id="${pfx}chi2" list="${pfx}ppl2" value="${esc(F.chi)}" data-f="chi" placeholder="nome"></label><datalist id="${pfx}ppl2">${people.map(p => `<option value="${esc(p)}">`).join("")}</datalist>` : "<div></div>"}
  </div>
  <details ${F.s || F.sh || F.n ? "open" : ""}><summary>Altre opzioni</summary>
    <div class="stack" style="padding-top:8px">
      <label for="${pfx}n">Nota<input id="${pfx}n" value="${esc(F.n)}" data-f="n" placeholder="facoltativa"></label>
      ${F.tipo === "spe" ? `
      <label class="chk" for="${pfx}s"><input type="checkbox" id="${pfx}s" data-f="s" ${F.s ? "checked" : ""}>Spesa straordinaria (es. auto, corso): esclusa dal budget del mese</label>
      <label class="chk" for="${pfx}sh"><input type="checkbox" id="${pfx}sh" data-f="sh" ${F.sh ? "checked" : ""}>Spesa divisa con altri</label>
      ${F.sh ? `<div class="stack">
        <div class="tiny muted">La parte degli altri:</div>
        <label class="chk"><input type="radio" name="${pfx}shT" data-f="shT" value="cred" ${F.shT === "cred" ? "checked" : ""}>Me la devono restituire (credito)</label>
        <label class="chk"><input type="radio" name="${pfx}shT" data-f="shT" value="reg" ${F.shT === "reg" ? "checked" : ""}>L'ho offerta io (va in Cose offerte)</label>
        ${F.shT === "cred" ? personeHTML(F, pfx, people) : `<label for="${pfx}mia">La mia quota<input id="${pfx}mia" inputmode="decimal" placeholder="0,00" value="${esc(F.mia)}" data-f="mia"></label>`}
      </div>` : ""}` : ""}
    </div>
  </details>
  <div id="${pfx}err" class="small neg" aria-live="polite"></div>
  <button type="button" class="pri wide" data-act="fsave">${F.id ? "Salva modifiche" : (F.tipo === "ent" ? "Salva entrata" : "Salva spesa")}</button>
  ${F.id ? `<button type="button" class="danger wide" data-act="fdel">Elimina movimento</button>` : ""}`;
}
let FCTX = null;
function bindForm(root, F, pfx, onSaved) {
  FCTX = { F, pfx, root, onSaved };
  if (root._bound) return; root._bound = true;
  root.addEventListener("input", formInput);
  root.addEventListener("change", formInput);
  root.addEventListener("click", formClick);
}
function rerenderForm() {
  const { F, pfx, root } = FCTX; const box = root.querySelector("[data-formbox]");
  const act = document.activeElement && document.activeElement.id;
  box.innerHTML = formHTML(F, pfx);
  if (act) { const el = document.getElementById(act); if (el) { el.focus(); if (el.setSelectionRange && el.type !== "date" && el.value) try { el.setSelectionRange(el.value.length, el.value.length); } catch (e) { } } }
}
function formInput(e) {
  if (!FCTX) return; const el = e.target; const F = FCTX.F;
  const somma = () => { const b = document.getElementById(FCTX.pfx + "ppsum"); if (b) b.innerHTML = personeSum(F); };
  if (el.dataset && el.dataset.pp) { const p = F.pp[+el.dataset.pp]; if (p) { p[el.dataset.k] = el.type === "checkbox" ? el.checked : el.value; somma(); } return; }
  const f = el.dataset && el.dataset.f; if (!f) return;
  if (el.type === "checkbox") { F[f] = el.checked; if (f === "sh" && F.sh && !F.pp.length) F.pp = [{ n: "", a: "", ok: false }]; if (e.type === "change") rerenderForm(); return; }
  if (el.type === "radio") { F[f] = el.value; if (e.type === "change") rerenderForm(); return; }
  F[f] = el.value;
  if (f === "a") somma();
  if (f === "t" && e.type === "input") {
    const sug = descSuggestions(F.t, F.tipo);
    const box = document.getElementById(FCTX.pfx + "sug");
    box.innerHTML = sug.length ? `<div class="sug">${sug.map(s => `<button type="button" data-act="fpick" data-t="${esc(s.t)}" data-c="${esc(s.c)}"><span>${esc(s.t)}</span><span class="tiny muted">${esc(catLab(s.c))}</span></button>`).join("")}</div>` : "";
    if (!F.manual) {
      const c = suggestCat(F.t, F.tipo);
      if (c && c !== F.c) {
        const wasCarb = F.c === "carb"; F.c = c;
        F.hint = "Categoria suggerita dalle tue spese precedenti: controlla e salva";
        document.getElementById(FCTX.pfx + "c").textContent = catLab(c); document.getElementById(FCTX.pfx + "hint").textContent = F.hint;
        if (wasCarb !== (c === "carb") || c === "cred") rerenderForm();
      }
      if (c === "carb") { const g = /\bgpl\b/i.test(F.t) ? "gpl" : /benz/i.test(F.t) ? "benzina" : null; if (g && g !== F.ft) { F.ft = g; rerenderForm(); } }
      if (c && LIT.test(F.t) && !F.l) { F.l = F.t.match(LIT)[1]; const li = document.getElementById(FCTX.pfx + "l"); if (li) li.value = F.l; }
    }
  }
}
function formClick(e) {
  if (!FCTX) return; const b = e.target.closest("[data-act]"); if (!b) return; const F = FCTX.F;
  const act = b.dataset.act;
  if (act === "ftipo") { if (F.tipo !== b.dataset.v) { F.tipo = b.dataset.v; F.c = ""; F.manual = false; F.hint = ""; F.s = false; F.sh = false; rerenderForm(); } }
  else if (act === "fcat") openCatPicker(F.tipo, F.c, false, id => { F.c = id; F.manual = true; F.hint = ""; rerenderForm(); });
  else if (act === "ppadd") { F.pp.push({ n: "", a: "", ok: false }); rerenderForm(); const el = document.getElementById(FCTX.pfx + "pn" + (F.pp.length - 1)); if (el) el.focus(); }
  else if (act === "ppdel") { F.pp.splice(+b.dataset.i, 1); rerenderForm(); }
  else if (act === "ppdiv") {
    const a = parseNum(F.a); if (!(a > 0)) { toast("Scrivi prima l'importo della spesa"); return; }
    if (!F.pp.length) { toast("Aggiungi prima le persone"); return; }
    const q = quotaUguale(a, F.pp.length); F.pp.forEach(p => p.a = q.toFixed(2).replace(".", ",")); rerenderForm();
  }
  else if (act === "fpick") { F.t = b.dataset.t; F.c = b.dataset.c; F.manual = true; F.hint = ""; if (LIT.test(F.t)) F.l = F.t.match(LIT)[1]; rerenderForm(); const a = document.getElementById(FCTX.pfx + "a"); if (a && !F.a) a.focus(); }
  else if (act === "fft") { const was = F.ft || "benzina"; F.ft = b.dataset.v; const nm = { benzina: "Benzina", gpl: "GPL" }; if (!F.t.trim() || F.t.trim() === nm[was]) F.t = nm[F.ft]; rerenderForm(); }
  else if (act === "fsave") saveForm();
  else if (act === "fdel") askDelete(F.id);
}
function saveForm() {
  const { F, pfx } = FCTX; const err = document.getElementById(pfx + "err");
  const a = parseNum(F.a);
  if (!(a > 0)) { err.textContent = "Scrivi un importo maggiore di zero."; document.getElementById(pfx + "a").focus(); return; }
  if (!F.t.trim()) { err.textContent = "Scrivi una breve descrizione."; document.getElementById(pfx + "t").focus(); return; }
  if (!F.c) { err.textContent = "Scegli una categoria."; document.getElementById(pfx + "c").focus(); return; }
  if (!F.d) { err.textContent = "Scegli la data."; return; }
  // Spesa divisa: controlli prima di toccare il movimento
  let sh = null;
  if (F.tipo === "spe" && F.sh) {
    if (F.shT === "cred") {
      const pp = F.pp.filter(p => p.n.trim() || String(p.a).trim()).map(p => ({ n: p.n.replace(/[=;]/g, " ").trim(), a: r2(parseNum(p.a)), ok: !!p.ok }));
      if (!pp.length) { err.textContent = "Aggiungi almeno una persona che ti deve i soldi."; return; }
      if (pp.some(p => !p.n)) { err.textContent = "Scrivi il nome di chi ti deve i soldi."; return; }
      const senza = pp.find(p => !(p.a > 0)); if (senza) { err.textContent = "Scrivi quanto ti deve " + senza.n + "."; return; }
      const mia = r2(r2(a) - pp.reduce((s, p) => s + p.a, 0)); if (mia < 0) { err.textContent = "Le quote degli altri superano il totale della spesa."; return; }
      sh = { mia, tipo: "cred", chi: pp.length === 1 ? pp[0].n : "", ok: pp.every(p => p.ok) }; if (pp.length > 1) sh.pp = pp;
    } else {
      const mia = parseNum(F.mia); if (!(mia >= 0) || mia > a) { err.textContent = "La tua quota deve essere tra 0 e l'importo totale."; return; }
      sh = { mia: r2(mia), tipo: "reg", chi: "", ok: false };
    }
  }
  if (F.c === "cred" && !sh && !F.chi.trim()) { err.textContent = "Scrivi il nome di chi ti deve i soldi."; return; }
  const m = F.id ? S.movs.find(x => x.id === F.id) : { id: uid() };
  m.a = r2(a); m.t = canonDesc(F.t.trim(), F.c) || F.t.trim(); m.c = F.c; m.d = F.d;
  delete m.dv; // salvato dall'app = verificato
  if (m.o === "investimento") m.o = "app"; // vecchio investimento automatico corretto a mano: diventa un movimento normale
  if (F.n.trim()) m.n = F.n.trim(); else delete m.n;
  if (F.tipo === "spe" && F.s) m.s = 1; else delete m.s;
  const l = parseNum(F.l); if (F.c === "carb" && l > 0) m.l = r2(l); else delete m.l;
  if (F.c === "carb") m.ft = F.ft || (/gpl/i.test(F.t) ? "gpl" : "benzina"); else delete m.ft;
  if (sh) m.sh = sh; else delete m.sh;
  if (F.c === "cred" && !sh) m.chi = F.chi.trim(); else delete m.chi;
  if (!F.id) S.movs.push(m);
  sortMovs(); persist();
  toast(F.id ? "Modifiche salvate" : (F.tipo === "ent" ? "Entrata salvata" : "Spesa salvata"));
  FCTX.onSaved && FCTX.onSaved();
}

/* ===== Vista: Inserisci ===== */
function viewIns() {
  const now = new Date(); const y = now.getFullYear(), mo = now.getMonth() + 1;
  const B = budgetYear(y)[mo - 1]; const A = monthAgg(y, mo);
  const frac = now.getDate() / daysIn(y, mo);
  const mese = B ? B.mese : 0; const st = statoRitmo(A.spese, mese, frac);
  const pM = mese > 0 ? A.spese / mese * 100 : (A.spese > 0 ? 100 : 0);
  const ncTot = S.movs.filter(m => !m.c).length;
  const dvTot = S.movs.filter(m => m.dv).length;
  const coda = codaLunghezza();
  const recent = S.movs.filter(m => m.d <= todayISO()).slice(-6).reverse();
  UI.form = UI.form || newForm();
  return `
  <section class="card" id="insbox"><div class="stack" data-formbox>${formHTML(UI.form, "i_")}</div></section>
  <section class="card">
    <div class="row between"><h2>${MESI[mo - 1]} ${legBtn(`Quota spese del mese (senza i mesi precedenti). La linea indica il giorno ${now.getDate()} su ${daysIn(y, mo)}: a questo punto del mese avresti potuto spendere circa ${eur0(mese * frac)}.`)}</h2><span class="pill" style="background:${st.c}">${Math.round(pM)}% del mese</span></div>
    <div class="tiles3">
      <div><span>Spesi</span><b>${eur(A.spese)}</b></div>
      <div><span>Rimanenti</span><b class="${sgn(mese - A.spese)}">${eur(mese - A.spese)}</b></div>
      <div><span>Quota mese</span><b>${eur(mese)}</b></div>
    </div>
    ${barCol(pM, st.c, frac * 100, 14)}
    ${yearQuotaHTML(y, true)}
  </section>
  <section class="card">
    <h2>Con il saldo dei mesi precedenti</h2>
    <div class="kv">
      <span>Bilancio mesi precedenti</span><b class="${sgn(B ? B.rip : 0)}">${eur(B ? B.rip : 0)}</b>
      <span>Quota spese del mese corrente</span><b>${eur(B ? B.mese : 0)}</b>
      <span>Bilancio compreso mese corrente</span><b class="${sgn(B ? B.disp : 0)}">${eur(B ? B.disp : 0)}</b>
      <span>Potenziale spesa del mese rimanente</span><b class="${sgn(B ? B.saldo : 0)}">${eur(B ? B.saldo : 0)}</b>
    </div>
  </section>
  ${dvTot ? `<section class="banner warn"><div><b>${dvTot} ${dvTot === 1 ? "spesa da verificare" : "spese da verificare"}.</b> Inserite dal widget senza scegliere la categoria: l'app ne ha proposta una. Aprile, controlla e salva.</div><div><button data-act="godv">Verificale</button></div></section>` : ""}
  ${coda ? `<section class="banner"><div><b>${coda} ${coda === 1 ? "modifica in attesa" : "modifiche in attesa"} di invio al foglio.</b> Sono salvate su questo dispositivo e partono da sole appena c'è connessione.</div><div><button data-act="retry">Riprova adesso</button></div></section>` : ""}
  ${ncTot ? `<section class="banner warn"><div><b>${ncTot} movimenti senza categoria.</b> Contano nelle spese ma non nelle analisi per categoria. Se sono spese da non contare (es. vacanza con amici da saldare insieme) assegna la categoria "Non conteggiato".</div><div><button data-act="gonc">Classificali</button></div></section>` : ""}
  ${kmDue() ? `<section class="banner"><b>Sono passati più di 3 mesi dall'ultima lettura dei km dell'auto.</b><div class="row"><input id="kmq" inputmode="numeric" placeholder="km del contachilometri" style="flex:1"><button class="pri" data-act="kmsave">Salva km</button></div></section>` : ""}
  <section class="card"><div class="row between"><h2>Ultimi movimenti</h2><button class="ghost" data-act="gomov">Vedi tutti</button></div>
    <div class="list">${recent.map(m => itemHTML(m)).join("")}</div></section>`;
}
/* importo: la parte da mostrare in grande (di solito la spesa meno i rimborsi); se è diversa dal totale pagato, il totale compare in piccolo */
function itemHTML(m, importo) {
  const val = importo == null ? alNetto(m) : importo; const diverso = Math.abs(val - m.a) > 0.004;
  const g = grpOf(m.c); const ent = g === "ent";
  const badges = [];
  if (!m.c) badges.push(`<span class="badge warn">senza categoria</span>`);
  if (m.c === "noconta") badges.push(`<span class="badge">non conteggiato</span>`);
  if (m.s) badges.push(`<span class="badge">straordinaria</span>`);
  if (m.r) badges.push(`<span class="badge">ricorrente</span>`);
  if (m.sh) badges.push(`<span class="badge">divisa, mia ${eur(m.sh.mia)}</span>`);
  if ((m.sh && m.sh.tipo === "cred" && m.sh.ok) || (!m.sh && m.c === "cred" && m.ok)) badges.push(`<span class="badge">credito saldato</span>`);
  else if (persone(m).length > 1) badges.push(`<span class="badge">${persone(m).filter(p => p.ok).length} su ${persone(m).length} hanno pagato</span>`);
  if (m.dv) badges.push(`<span class="badge warn">da verificare</span>`);
  if (m.c === "carb") badges.push(`<span class="badge">${m.ft === "gpl" ? "GPL" : "Benzina"}${m.l ? " " + String(m.l).replace(".", ",") + " L" : ""}</span>`);
  else if (m.l) badges.push(`<span class="badge">${String(m.l).replace(".", ",")} L</span>`);
  return `<div class="item" data-act="edit" data-id="${m.id}" role="button" tabindex="0">
    <div class="t"><span class="emo" aria-hidden="true">${catEmo(m.c)}</span> ${esc(m.t || "(senza descrizione)")}</div>
    <div class="a ${ent ? "pos" : ""} ${m.c === "noconta" ? "muted" : ""}">${ent ? "+" : val > 0.004 ? "-" : ""}${eur(val)}${diverso ? `<span class="ditot">totale ${eur(m.a)}</span>` : ""}</div>
    <div class="m">${esc(catName(m.c))} · ${fmtShort(m.d)} ${badges.join("")}</div>
  </div>`;
}

/* ===== Vista: Movimenti ===== */
function viewMov() {
  const f = UI.f; const y = UI.y; const rng = f.from || f.to;
  let L = S.movs;
  if (f.c === "__dv") L = L.filter(m => m.dv); // da verificare: tutti gli anni
  else if (rng) { if (f.from) L = L.filter(m => m.d >= f.from); if (f.to) L = L.filter(m => m.d <= f.to); }
  else { L = L.filter(m => m.d.startsWith(String(y))); if (f.mo) L = L.filter(m => +m.d.slice(5, 7) === +f.mo); }
  if (f.c && f.c !== "__dv") L = L.filter(m => (m.c || "__nc") === f.c);
  if (f.q) { const q = norm(f.q); L = L.filter(m => norm(m.t + " " + (m.n || "")).includes(q)); }
  const cnt = L.filter(m => m.c !== "noconta");
  const sp = cnt.filter(m => grpOf(m.c) !== "ent").reduce((s, m) => s + alNetto(m), 0), en = cnt.filter(m => grpOf(m.c) === "ent").reduce((s, m) => s + m.a, 0);
  L = L.slice().reverse();
  let h = "", last = "";
  for (const m of L) { if (m.d !== last) { h += `<div class="dayh">${fmtDay(m.d)}</div>`; last = m.d; } h += itemHTML(m); }
  return `
  <section class="card">
    <div class="grid2">
      <label for="fy">Anno<select id="fy" data-flt="y" ${rng ? "disabled" : ""}>${years().map(x => `<option ${x === y ? "selected" : ""}>${x}</option>`).join("")}</select></label>
      <label for="fm">Mese<select id="fm" data-flt="mo" ${rng ? "disabled" : ""}><option value="">Tutto l'anno</option>${MESI.map((n, i) => `<option value="${i + 1}" ${+f.mo === i + 1 ? "selected" : ""}>${n}</option>`).join("")}</select></label>
    </div>
    <div class="grid2">
      <label for="ffrom">Dal giorno<input id="ffrom" type="date" data-flt="from" value="${esc(f.from || "")}"></label>
      <label for="fto">Al giorno<input id="fto" type="date" data-flt="to" value="${esc(f.to || "")}"></label>
    </div>
    ${rng ? `<div class="row between small"><span class="muted">Stai vedendo il periodo scelto: anno e mese sono ignorati.</span><button class="ghost" data-act="clrrng">Azzera date</button></div>` : ""}
    <label for="fc">Categoria<select id="fc" data-flt="c"><option value="">Tutte</option><option value="__nc" ${f.c === "__nc" ? "selected" : ""}>❓ Senza categoria</option><option value="__dv" ${f.c === "__dv" ? "selected" : ""}>⚠️ Da verificare (tutti gli anni)</option>${GROUPS.filter(g => g.id !== "cre").map(g => `<optgroup label="${esc(g.n)}">${catsOf(g.id).map(c => `<option value="${c.id}" ${f.c === c.id ? "selected" : ""}>${esc(c.e + " " + c.n)}</option>`).join("")}</optgroup>`).join("")}</select></label>
    <label for="fq">Cerca<input id="fq" data-flt="q" value="${esc(f.q)}" placeholder="descrizione o nota"></label>
    <div class="row between small"><span class="muted">${L.length} movimenti</span><span>Uscite <b class="num">${eur(sp)}</b> · Entrate <b class="num pos">${eur(en)}</b></span></div>
  </section>
  <section class="card"><div class="list">${h || `<div class="muted small">Nessun movimento con questi filtri.</div>`}</div></section>`;
}

/* ===== Riga obiettivo: nome sopra, barra, numeri sotto ===== */
function objRow(c, v, o, tick, y, mo) {
  const p = o > 0 ? v / o * 100 : 999;
  return `<div class="objrow" data-act="catdet" data-c="${c.id}" data-y="${y}" data-mo="${mo || ""}" role="button" tabindex="0">
    <div class="hd"><span class="small"><span class="emo">${c.e}</span> ${esc(c.n)}</span>${o ? pillHTML(p) : `<span class="badge">nessun obiettivo</span>`}</div>
    ${o ? barHTML(p, tick) : ""}
    <div class="nums"><span>Spesi <b>${eur(v)}</b></span><span>${o ? `${v <= o ? "Restano " + eur0(o - v) : "Oltre di " + eur0(v - o)} · obiettivo ${eur0(o)}` : ""}</span></div>
  </div>`;
}

/* ===== Vista: Mese ===== */
function viewMese() {
  const y = UI.y, mo = UI.mo, inclS = UI.inclS;
  const A = monthAgg(y, mo); const B = budgetYear(y)[mo - 1];
  const frac = monthFrac(y, mo); const tick = frac > 0 && frac < 1 ? frac * 100 : null;
  const rows = S.cats.filter(c => (c.g === "nec" || c.g === "ext")).map(c => ({ c, v: catAmt(A, c.id, inclS), o: S.obj[c.id] || 0 }));
  const spent = rows.filter(r => r.v > 0).sort((a, b) => (b.o ? b.v / b.o : 9) - (a.o ? a.v / a.o : 9));
  const zero = rows.filter(r => r.v === 0 && r.o > 0);
  const totO = S.cats.filter(c => c.g === "nec" || c.g === "ext").reduce((s, c) => s + (S.obj[c.id] || 0), 0);
  const totV = A.spese + (inclS ? A.straord : 0); const pT = totO ? totV / totO * 100 : 0;
  const straordL = A.movs.filter(m => m.s && m.c !== "noconta");
  let budget = `<div class="muted small">Il mese non è ancora iniziato.</div>`;
  if (B) {
    const st = statoRitmo(B.spese, B.mese, frac); const pM = B.mese > 0 ? B.spese / B.mese * 100 : 100;
    budget = `
      <div class="row between"><h2>Quota spese del mese ${legBtn(`${spendAcc(y, mo).p}% dello stipendio fisso (${eur(B.base)}) + ${spendAcc(y, mo).p}% delle entrate extra ${mo === 1 ? "(a gennaio nessuna: quelle di dicembre si smistano entro il 31 dicembre)" : mo === 12 ? "di Novembre e Dicembre" : "di " + MESI[mo - 2]} (${eur(B.qExtra)}). Non tiene conto dei mesi precedenti.`)}</h2><span class="pill" style="background:${st.c}">${Math.round(pM)}% del mese</span></div>
      <div class="kv"><span>Quota spese mese ${MESI[mo - 1]}</span><b>${eur(B.mese)}</b><span>Spese ${MESI[mo - 1]}</span><b>${eur(B.spese)}</b><span>${B.mese - B.spese >= 0 ? "Restano" : "Sforamento del mese"}</span><b class="${sgn(B.mese - B.spese)}">${eur(B.mese - B.spese)}</b></div>
      ${barCol(pM, st.c, tick, 14)}
      `;
  }
  return `
  ${monthPicker()}
  <section class="card">${budget}</section>
  ${B ? avanzoHTML(y, mo, B) : ""}
  <label class="chk card" style="flex-direction:row" for="inclS"><input type="checkbox" id="inclS" data-act="inclS" ${inclS ? "checked" : ""}>Includi le spese straordinarie in obiettivi e grafici${A.straord ? ` (questo mese ${eur(A.straord)})` : ""}</label>
  <section class="card"><h2>Dove sono finiti i soldi e obiettivi ${legBtn(`Barra = quanto hai speso nel mese e quota sul totale delle spese. A destra = quanto hai usato dell'obiettivo mensile, con i colori verde, giallo, arancione, rosso e nero${tick != null ? "; la linea indica il punto del mese" : ""}. Tocca una categoria per vedere le spese.`)}</h2>
    <div class="stack" style="gap:0">${totV > 0 ? mergedRows(A, y, inclS, tick, totV, mo) : `<div class="muted small">Nessuna spesa in questo mese.</div>`}</div>
    ${totO ? `<div class="totline"><b class="small">Totale spese necessarie + extra</b><div class="row" style="flex-wrap:nowrap;gap:10px"><div style="width:30%;flex:none">${barHTML(pT, tick)}</div><span class="small num" style="flex:1">${eur(totV)} su ${eur0(totO)}</span>${pillHTML(pT)}</div></div>` : ""}
    <button class="ghost" data-act="goobj" style="align-self:flex-start">Modifica obiettivi</button>
  </section>
  <section class="card"><h2>Tabella del mese</h2>${genTable([A], { obj: true, y, mo })}</section>
  ${straordL.length ? `<section class="card"><h2>Spese straordinarie</h2><div class="list">${straordL.map(m => itemHTML(m)).join("")}</div></section>` : ""}
  ${pagellaHTML(y, mo)}
  ${smistHTML(y, mo)}`;
}
function monthPicker() {
  return `<section class="card"><div class="row between">
    <button data-act="mprev" aria-label="Mese precedente">‹</button>
    <h2>${MESI[UI.mo - 1]} ${UI.y}</h2>
    <button data-act="mnext" aria-label="Mese successivo">›</button></div></section>`;
}

/* ===== Tabella generale (mese o anno) =====
   cols: elenco di riepiloghi (un mese, oppure 12 mesi + totale + media).
   Ordine: spese, entrate nette, profitto o perdita, investimenti, quota risparmi (che contiene l'oro). */
/* Colore della striscia a sinistra delle righe di dettaglio, in base al gruppo (l'oro sta nei risparmi) */
function colRiga(c) { const g = grpOf(c); return c === CAT_ORO ? "k-rsp" : ["nec", "ext", "inv", "ent"].includes(g) ? "k-" + g : ""; }
function tableToggles(lt, anno) {
  return `<div class="row" style="gap:6px 16px">${legBtn(lt)}${anno ? "" : `<label class="chk" for="tS"><input type="checkbox" id="tS" data-act="tS" ${UI.tS ? "checked" : ""}>Conta le spese straordinarie</label>`}</div>`;
}
function genTable(cols, opt) {
  // Nell'anno si vedono sempre entrate lorde, tasse e nette, e le straordinarie seguono la spunta in cima alla pagina
  const lordo = opt.anno || LORDO(), conS = opt.anno ? UI.inclS : UI.tS;
  const yearMode = cols.length > 1; const div = opt.div || [];
  const v = (i, x) => div[i] ? x / div[i] : x;
  const objCol = !yearMode && opt.obj;
  const dmo = yearMode ? "" : opt.mo;
  const head = yearMode ? MESI3.map(m => `<th class="n">${m}</th>`).join("") + `<th class="n">Totale</th><th class="n">Media</th>` : `<th class="n">Importo</th>${objCol ? `<th class="n">Obiettivo</th>` : ""}`;
  const fmt = x => yearMode ? eur0(x) : eur(x);
  const cell = vals => vals.map(x => `<td class="n">${Math.abs(x) > 0.004 ? fmt(x) : ""}</td>`).join("");
  const oc = x => objCol ? `<td class="n">${x || ""}</td>` : "";
  const any = vals => vals.some(x => Math.abs(x) > 0.004);
  const parts = [lordo ? "entrate lorde meno imposte accantonate" : "entrate nette", "meno spese necessarie, extra e senza categoria"];
  if (conS) parts.push("meno spese straordinarie");
  const legT = `Profitto o perdita = ${parts.join(", ")}.<br>Investimenti = mercato finanziario (quota investimenti: PAC + liquidità da investire) + altri investimenti.<br>Quota risparmi = profitto − investimenti. Contiene anche l'oro.<br>Tocca una riga con la freccia per aprire o chiudere il dettaglio, tocca una categoria per vedere le spese. Le spese "Non conteggiato" sono escluse.`;
  let h = tableToggles(legT, opt.anno) + `<div class="tblwrap"><table class="${yearMode ? "stretta" : ""}"><thead><tr><th class="sticky">Voce</th>${head}</tr></thead><tbody>`;
  const grpRow = (id, label, cls, vals, extra) => `<tr class="g grp ${cls} ${UI.open[id] ? "open" : ""}" data-act="tog" data-g="${id}"><td class="sticky">${esc(label)}</td>${cell(vals)}${oc(extra)}</tr>`;
  const catRow = (c, vals, objV) => `<tr class="sub click ${colRiga(c)}" data-act="catdet" data-c="${c}" data-y="${opt.y}" data-mo="${dmo}"><td class="sticky">${esc(catLab(c))}</td>${cell(vals)}${oc(objV ? eur0(objV) : "")}</tr>`;
  const sumObj = gs => eur0(S.cats.filter(c => gs.includes(c.g)).reduce((s, c) => s + (S.obj[c.id] || 0), 0));
  // 1. Spese: una riga sola; con un tocco si aprono necessarie, extra e senza categoria (e ognuna si apre nelle categorie)
  const totSp = cols.map(() => 0), dentro = [];
  for (const g of ["nec", "ext"]) {
    const cs = catsOf(g); const vals = cols.map((A, i) => v(i, cs.reduce((s, c) => s + (A.cat[c.id] || 0), 0)));
    vals.forEach((x, i) => totSp[i] += x);
    dentro.push(grpRow(g, gname(g), "sub g" + g, vals, sumObj([g])));
    if (UI.open[g]) cs.forEach(c => { const cv = cols.map((A, i) => v(i, A.cat[c.id] || 0)); if (any(cv)) dentro.push(catRow(c.id, cv, S.obj[c.id]).replace('class="sub ', 'class="sub sub2 ')); });
  }
  const ncV = cols.map((A, i) => v(i, A.cat.__nc || 0));
  if (any(ncV)) { ncV.forEach((x, i) => totSp[i] += x); dentro.push(`<tr class="sub click" data-act="catdet" data-c="__nc" data-y="${opt.y}" data-mo="${dmo}"><td class="sticky">❓ Senza categoria</td>${cell(ncV)}${oc("")}</tr>`); }
  h += grpRow("spese", "Spese necessarie + extra", "gspe", totSp, sumObj(["nec", "ext"]));
  if (UI.open.spese) h += dentro.join("");
  // straordinarie
  if (conS) {
    const strV = cols.map((A, i) => v(i, A.straord));
    h += grpRow("str", "Spese straordinarie", "gstr", strV);
    if (UI.open.str) S.cats.filter(c => c.g === "nec" || c.g === "ext").concat([{ id: "__nc" }]).forEach(c => { const cv = cols.map((A, i) => v(i, A.catS[c.id] || 0)); if (any(cv)) h += catRow(c.id, cv, 0).replace(/k-(nec|ext)/, "k-str").replace('data-act="catdet"', 'data-act="catdet" data-s="1"'); });
  }
  // 2. Entrate nette: una riga sola. Con il lordo attivo si apre in entrate lorde (poi le categorie)
  //    e imposte accantonate (poi quando sono state versate); senza lordo si apre nelle categorie al netto.
  const netCat = (A, c) => A.months ? A.months.reduce((s, M) => s + netCat(M, c), 0) : (A.cat[c] || 0) * (!isTassata(c) ? 1 : 1 - taxP(A.y, A.mo));
  const netV = cols.map((A, i) => v(i, A.ent - A.taxAcc));
  h += grpRow("net", lordo ? "Entrate nette (lorde − imposte)" : "Entrate nette (tolte le imposte sulle entrate tassate)", "gent", netV);
  if (UI.open.net && !lordo) catsOf("ent").forEach(c => { const cv = cols.map((A, i) => v(i, netCat(A, c.id))); if (any(cv)) h += catRow(c.id, cv, 0); });
  if (UI.open.net && lordo) {
    h += grpRow("ent", "Entrate lorde", "sub gent", cols.map((A, i) => v(i, A.ent)));
    if (UI.open.ent) catsOf("ent").forEach(c => { const cv = cols.map((A, i) => v(i, A.cat[c.id] || 0)); if (any(cv)) h += catRow(c.id, cv, 0).replace('class="sub ', 'class="sub sub2 '); });
    h += grpRow("tax", "Imposte accantonate", "sub gtax", cols.map((A, i) => v(i, -A.taxAcc)));
    if (UI.open.tax) h += `<tr class="sub sub2 info click" data-act="catdet" data-c="tasse" data-y="${opt.y}" data-mo="${dmo}"><td class="sticky">Versate (tocca per vedere quando)</td>${cell(cols.map((A, i) => v(i, A.tax)))}${oc("")}</tr>`;
  }
  // crediti (informativo)
  const creV = cols.map((A, i) => v(i, A.cre));
  if (any(creV)) h += `<tr class="sub info click" data-act="catdet" data-c="cred" data-y="${opt.y}" data-mo="${dmo}"><td class="sticky">🤝 Crediti verso altri (informativo)</td>${cell(creV)}${oc("")}</tr>`;
  const res = cols.map((A, i) => v(i, resultOf(A, conS)));
  const cellS = vals => vals.map(x => `<td class="n ${sgn(x)}">${fmt(x)}</td>`).join("");
  h += `<tr class="gres"><td class="sticky">Profitto o perdita</td>${cellS(res)}${oc("")}</tr>`;
  // 3. Investimenti: mercato finanziario (PAC + liquidità da investire) e altri investimenti
  const vals = f => cols.map((A, i) => v(i, f(A)));
  const liv2 = riga => riga.replace('class="sub ', 'class="sub sub2 ');
  h += grpRow("inv", "Investimenti", "ginv", vals(totInvestimenti));
  if (UI.open.inv) {
    h += grpRow("mercf", "Mercato finanziario", "sub ginv2", vals(quotaInvestimenti));
    if (UI.open.mercf) {
      const pacV = vals(investitiPac), liqV = vals(A => quotaInvestimenti(A) - investitiPac(A));
      if (any(pacV)) h += liv2(catRow(CAT_PAC, pacV, 0)).replace(esc(catLab(CAT_PAC)), "📈 PAC");
      if (any(liqV)) h += `<tr class="sub sub2 info k-inv"><td class="sticky">💧 Liquidità da investire</td>${cell(liqV)}${oc("")}</tr>`;
    }
    catsOf("inv").filter(c => c.id !== CAT_PAC && c.id !== CAT_ORO).forEach(c => { const cv = vals(A => A.cat[c.id] || 0); if (any(cv)) h += catRow(c.id, cv, 0); });
  }
  // 4. Quota risparmi: quello che resta; dentro c'è anche l'oro
  const rispV = cols.map((A, i) => v(i, resultOf(A, conS) - totInvestimenti(A))), oroV = vals(investitiOro);
  h += `<tr class="g grp grsp ${UI.open.risp ? "open" : ""}" data-act="tog" data-g="risp"><td class="sticky">Quota risparmi</td>${cellS(rispV)}${oc("")}</tr>`;
  if (UI.open.risp) {
    if (any(oroV)) h += catRow(CAT_ORO, oroV, 0);
    h += `<tr class="sub k-rsp"><td class="sticky">🏦 Risparmi sul conto</td>${cell(rispV.map((x, i) => x - oroV[i]))}${oc("")}</tr>`;
  }
  h += `</tbody></table></div>`;
  return h;
}

/* Avviso di fine anno: extra di dicembre ancora da smistare entro il 31, con quanto va su ogni conto. Fuori da dicembre non compare. */
function extraDicHTML(y) {
  const X = extraDicembre(y); if (!X.tot) return "";
  if (!X.manca) return `<div class="row between small"><span class="pos">✓ Extra di dicembre smistati (${eur(X.tot)})</span><button class="ghost" data-act="extradicno" data-y="${y}">Annulla</button></div>`;
  const L = contiDelMese(y, 12), tpPct = (L.find(a => a.tasse) || { p: 30 }).p;
  return `<div class="banner warn"><div><b>Da smistare entro il 31 dicembre: <span class="num">${eur(X.manca)}</span></b><div class="small">Extra di dicembre${X.mt && X.mn ? ` (tassati ${eur(X.mt)}, non tassati ${eur(X.mn)})` : X.mt ? " tassati" : " non tassati"}${X.manca < X.tot ? ", arrivati dopo gli ultimi bonifici" : ""}: così il ${y + 1} riparte da 0.</div></div>
    <div class="kv small">${L.map(a => [a.n, r2(X.mt * a.p / 100 + X.mn * pctNonTassate(a, tpPct) / 100)]).filter(x => x[1] > 0).map(x => `<span>${esc(x[0])}</span><b>${eur(x[1])}</b>`).join("")}</div>
    <button data-act="extradic" data-y="${y}">Ho fatto i bonifici</button></div>`;
}
function smistHTML(y, mo) {
  const A = monthAgg(y, mo); const prev = mo > 1 ? monthAgg(y, mo - 1) : { entExtra: 0, entExtraTax: 0 }; const gen = mo === 1;
  const L = contiDelMese(y, mo); const tpPct = (L.find(a => a.tasse) || { p: 30 }).p; const pers = smistPersonalizzato(y, mo);
  const sumP = r2(L.reduce((s, a) => s + (+a.p || 0), 0));
  const exT = prev.entExtraTax, exNT = prev.entExtra - prev.entExtraTax;
  const rows = L.map(a => {
    const st = A.stip > 0 ? A.stip * a.p / 100 + (+a.fix || 0) : 0; const t = exT * a.p / 100; const nt = exNT * pctNonTassate(a, tpPct) / 100;
    return `<tr><td>${esc(a.n)}</td><td class="n">${a.p}%${a.fix ? ` ${a.fix > 0 ? "+" : ""}${eur0(a.fix)}` : ""}${pctNonTassate(a, tpPct) !== +a.p ? `<br><span class="tiny muted">${pctNonTassate(a, tpPct)}% non tassate</span>` : ""}</td><td class="n">${eur(st)}</td>${gen ? "" : `<td class="n">${eur(t)}</td><td class="n">${eur(nt)}</td>`}<td class="n"><b>${eur(st + t + nt)}</b></td></tr>`;
  }).join("");
  return `<section class="card"><h2>Dove bonificare i soldi ${legBtn(`Lo stipendio fisso (lordo) si divide subito. Le altre entrate del mese si sommano e si dividono il mese dopo; solo quelle di dicembre si dividono entro il 31 dicembre, così il nuovo anno riparte da 0. Sulle entrate non tassate non si accantonano imposte: la quota del conto imposte si divide sugli altri conti come hai scelto in Altro, Smistamento.`)}</h2>
    ${sumP !== 100 ? `<div class="banner warn">Le percentuali sommano ${sumP}% invece di 100%. Correggile${pers ? " con \"Modifica le percentuali di questo mese\"" : " in Altro, Smistamento"}.</div>` : ""}
    <div class="row between small">${pers ? `<span class="badge warn">percentuali personalizzate per questo mese</span>` : `<span class="muted">Percentuali standard dello smistamento</span>`}<button class="ghost" data-act="smistmese" data-y="${y}" data-mo="${mo}">Modifica le percentuali di questo mese</button></div>
    <div class="tblwrap"><table><thead><tr><th>Conto</th><th class="n">Regola</th><th class="n">Stipendio fisso<br>${eur(A.stip)}</th>${gen ? "" : `<th class="n">Extra tassati di ${MESI3[mo - 2]}<br>${eur(exT)}</th><th class="n">Extra non tassati di ${MESI3[mo - 2]}<br>${eur(exNT)}</th>`}<th class="n">Totale</th></tr></thead><tbody>${rows}</tbody></table></div>
    ${mo === 12 ? extraDicHTML(y) : A.entExtra ? `<div class="banner">Entrate extra di ${MESI[mo - 1]} da dividere a ${MESI[mo % 12]}: <b class="num">${eur(A.entExtra)}</b> (tassate ${eur(A.entExtraTax)}, non tassate ${eur(A.entExtra - A.entExtraTax)})</div>` : ""}
  </section>`;
}

/* ===== Pagella di fine mese ===== */
function pagellaHTML(y, mo) {
  const A = monthAgg(y, mo); const B = budgetYear(y)[mo - 1]; if (!B || A.n === 0) return "";
  const now = new Date(); const isCur = y === now.getFullYear() && mo === now.getMonth() + 1;
  const over = [], good = [];
  for (const c of S.cats.filter(c => c.g === "nec" || c.g === "ext")) {
    const o = S.obj[c.id] || 0, v = A.cat[c.id] || 0; if (!o) continue;
    const p = v / o * 100; if (p >= 100) over.push({ c, v, o, p }); else if (p < 50 && v > 0) good.push({ c, v, o, p });
  }
  over.sort((a, b) => (b.v - b.o) - (a.v - a.o));
  const prevM = []; for (let m = 1; m < mo; m++) { const X = monthAgg(y, m); if (X.n) prevM.push(X.spese); }
  const frac = isCur ? now.getDate() / daysIn(y, mo) : 1;
  const media = prevM.length ? prevM.reduce((a, b) => a + b, 0) / prevM.length * frac : null;
  const saldoMese = B.mese - B.spese;
  let voto, col;
  if (saldoMese >= 0 && over.length === 0) { voto = "Ottimo"; col = "var(--s-ok)"; }
  else if (saldoMese >= 0) { voto = "Buono, con qualche sforamento"; col = "var(--s-bene)"; }
  else if (saldoMese > -0.1 * Math.max(B.mese, 1)) { voto = "Da migliorare"; col = "var(--s-att)"; }
  else { voto = "Fuori budget"; col = "var(--s-lim)"; }
  const tips = [];
  if (saldoMese < 0) tips.push(`Hai speso ${eur(-saldoMese)} più dei soldi del mese: verranno scalati dal budget dei mesi successivi.`);
  if (B.rip < 0) tips.push(`Ti porti dietro un debito di ${eur(-B.rip)} dai mesi precedenti: per recuperarlo in 3 mesi dovresti spendere circa ${eur0(-B.rip / 3)} in meno al mese.`);
  if (over[0]) { const x = over[0]; tips.push(`La voce da sistemare per prima è ${x.c.n}: ${eur(x.v)} su ${eur0(x.o)}. Per rientrare servono circa ${eur0(x.v - x.o)} in meno, cioè ${eur0((x.v - x.o) / 4.3)} a settimana.`); }
  const ext = catsOf("ext").map(c => ({ c, v: A.cat[c.id] || 0 })).sort((a, b) => b.v - a.v)[0];
  if (ext && ext.v > 0 && A.spese > 0) tips.push(`Tra le spese extra pesa di più ${ext.c.n} (${eur(ext.v)}, ${Math.round(ext.v / A.spese * 100)}% delle spese del mese). Un tetto settimanale di ${eur0((S.obj[ext.c.id] || ext.v) / 4.3)} ti aiuta a tenerla sotto controllo.`);
  if (media != null && A.spese > media * 1.15) tips.push(`Hai speso il ${Math.round((A.spese / media - 1) * 100)}% in più della tua media dei mesi precedenti${isCur ? " alla stessa data" : ""} (${eur(media)}).`);
  if (media != null && A.spese < media * 0.85) tips.push(`Hai speso il ${Math.round((1 - A.spese / media) * 100)}% in meno della tua media${isCur ? " alla stessa data" : ""} (${eur(media)}): buon lavoro.`);
  if (A.ncCount) tips.push(`${A.ncCount} movimenti senza categoria: classificali per avere analisi corrette.`);
  if (A.straord) tips.push(`Spese straordinarie del mese: ${eur(A.straord)}, escluse dal budget. Verifica di averle coperte con i risparmi.`);
  return `<section class="card">
    <div class="row between"><h2>Pagella di ${MESI[mo - 1]}</h2>${isCur ? `<span class="badge">provvisoria</span>` : ""}</div>
    <div class="voto" style="color:${col}">${voto}</div>
    ${good.length ? `<div><b class="small">Bene</b><ul class="clean small">${good.slice(0, 4).map(g => `<li>${g.c.e} ${esc(g.c.n)}: ${eur(g.v)} su ${eur0(g.o)}</li>`).join("")}</ul></div>` : ""}
    ${over.length ? `<div><b class="small">Sforamenti</b><ul class="clean small">${over.map(g => `<li>${g.c.e} ${esc(g.c.n)}: ${eur(g.v)} su ${eur0(g.o)} (+${eur(g.v - g.o)})</li>`).join("")}</ul></div>` : ""}
    ${tips.length ? `<div><b class="small">Consigli</b><ul class="clean small">${tips.slice(0, 4).map(t => `<li>${esc(t)}</li>`).join("")}</ul></div>` : ""}
  </section>`;
}

/* ===== Vista: Anno ===== */
function viewAnno() {
  const y = UI.y, Y = yearAgg(y), sez = UI.annoSez;
  return `
  <section class="card"><div class="row between"><button data-act="yprev" aria-label="Anno precedente">‹</button><h2>${y}</h2><button data-act="ynext" aria-label="Anno successivo">›</button></div></section>
  <div class="seg" role="group" aria-label="Sezione">
    <button type="button" data-act="annosez" data-v="sin" class="${sez === "sin" ? "on" : ""}">Sintesi anno</button>
    <button type="button" data-act="annosez" data-v="ana" class="${sez === "ana" ? "on" : ""}">Analisi spese</button>
  </div>
  <label class="chk card" style="flex-direction:row" for="inclS"><input type="checkbox" id="inclS" data-act="inclS" ${UI.inclS ? "checked" : ""}>Includi le spese straordinarie${Y.straord ? ` (${eur0(Y.straord)})` : ""}</label>
  ${sez === "sin" ? annoSintesi(y) : annoAnalisi(y)}`;
}

/* Sezione "Sintesi anno": dalle entrate lorde a quanto resta */
function annoSintesi(y) {
  const conS = UI.inclS, D = sintesiAnno(y, conS), Y = D.Y;
  const r = (nome, v, cls, col) => `<div class="${cls || ""}"><span>${nome}</span><b class="${col || ""}">${v === "" ? "" : eur0(v)}</b></div>`;
  const tas = D.tasso == null ? "-" : D.tasso.toLocaleString("it-IT", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + "%";
  return `<section class="card"><h2>Sintesi ${y} ${legBtn(`<b>Tasse da versare</b>: la percentuale del conto imposte, sulle sole entrate tassate.<br><b>Profitto o perdita</b>: entrate nette − spese${conS ? " − straordinarie" : ""}.<br><b>Investimenti</b>: mercato finanziario + altri investimenti.<br><b>Mercato finanziario</b>: la quota che lo smistamento manda ai conti segnati "Invest.". Una parte è già nei PAC (categoria Mercati finanziari), il resto è liquidità da investire, che non è una spesa.<br><b>Altri investimenti</b>: Airbnb, cripto e altro, in più rispetto alla quota.<br><b>Quota risparmi</b>: profitto − investimenti. Contiene anche l'oro. Può essere diversa dalla quota che lo smistamento manda al conto risparmi.`)}</h2>
    <div class="sint">
      ${r("Entrate lorde", D.lorde, "", "pos")}
      ${r("Tasse da versare", D.tasse)}
      ${r("Entrate nette", D.nette, "tot", "pos")}
      ${r("Spese (necessarie + extra)", Y.spese)}
      ${r("Necessarie", Y.nec, "sub")}
      ${r("Extra", Y.ext, "sub")}
      ${Y.nc ? r("Senza categoria", Y.nc, "sub") : ""}
      ${r("Spese straordinarie", conS ? Y.straord : "")}
      ${r("Profitto o perdita", D.profitto, "tot", sgn(D.profitto))}
      ${r("Investimenti", D.totInv, "tot")}
      ${r("Mercato finanziario", D.quotaInv, "sub")}
      ${r("PAC", D.pac, "sub sub2")}
      ${r("Liquidità da investire", D.liquidita, "sub sub2", D.liquidita < -0.004 ? "neg" : "")}
      ${D.altri ? r("Altri investimenti", D.altri, "sub") : ""}
      ${r("Quota risparmi", D.risparmi, "tot", sgn(D.risparmi))}
      ${D.oro ? r("Oro", D.oro, "sub") + r("Risparmi sul conto", D.risparmi - D.oro, "sub", D.risparmi - D.oro < -0.004 ? "neg" : "") : ""}
    </div></section>
  <section class="card"><h2>Medie mensili ${legBtn(`Totali dell'anno divisi per i mesi con almeno un movimento (${D.n}). Il mese in corso conta come mese intero: finché non è finito le medie sono provvisorie.`)}</h2>
    <div class="sint">
      ${r("Entrate nette", D.mEnt)}
      ${r("Spese" + (conS ? " (straordinarie comprese)" : ""), D.mSpese)}
      ${r("Investimenti", D.mInv)}
      ${r("di cui PAC", D.mInvestiti, "sub")}
      ${r("Risparmi", D.mRisp, "", sgn(D.mRisp))}
    </div></section>
  <section class="card"><div class="row between"><h2>Tasso di risparmio ${legBtn(`1 − (media spese / media entrate nette). È la parte delle entrate nette che non spendi: comprende sia gli investimenti sia i risparmi.`)}</h2><span class="big ${sgn(D.tasso)}">${tas}</span></div></section>`;
}

/* Sezione "Analisi spese": grafico, categorie, tabelle e budget */
function annoAnalisi(y) {
  const inclS = UI.inclS, tp = taxP(), Y = yearAgg(y), B = budgetYear(y, inclS);
  const now = new Date(); const curY = y === now.getFullYear();
  const passed = curY ? (now.getMonth() + now.getDate() / daysIn(y, now.getMonth() + 1)) / 12 * 100 : null;
  const totO = S.cats.filter(c => c.g === "nec" || c.g === "ext").reduce((s, c) => s + (S.obj[c.id] || 0), 0) * 12;
  const totV = Y.spese + (inclS ? Y.straord : 0); const pT = totO ? totV / totO * 100 : 0;
  const proie = curY && passed > 0 ? totV / (passed / 100) : null;
  return `
  <section class="card"><h2>Entrate e spese mese per mese ${legBtn(`Tocca un mese del grafico per vedere i dettagli. Entrate nette = lorde meno il ${Math.round(tp * 100)}% accantonato per imposte sulle sole entrate tassate (stipendio fisso ed extra lavoro tassato). Quota spese prevista = soldi destinati alle spese di ogni mese, senza i mesi precedenti: se le barre gialle e rosse la superano, quel mese hai sforato.`)}</h2>
    <div class="row" style="gap:6px 16px">
      <label class="chk" for="lineL"><input type="checkbox" id="lineL" data-act="lineL" ${UI.lineL ? "checked" : ""}>Entrate lorde</label>
      <label class="chk" for="lineN"><input type="checkbox" id="lineN" data-act="lineN" ${UI.lineN ? "checked" : ""}>Entrate nette</label>
      <label class="chk" for="lineQ"><input type="checkbox" id="lineQ" data-act="lineQ" ${UI.lineQ ? "checked" : ""}>Quota spese prevista</label>
      <label class="chk" for="showInv"><input type="checkbox" id="showInv" data-act="showInv" ${UI.showInv ? "checked" : ""}>Investiti</label>
    </div>
    <div class="chart tall"><canvas id="chYear" aria-label="Entrate e spese per mese"></canvas></div>
    <div id="chDet" class="chdet" aria-live="polite" hidden></div>
    </section>
  <section class="card"><h2>Dove sono finiti i soldi e obiettivi ${legBtn(`Barra = quanto hai speso nell'anno e quota sul totale delle spese, con il colore del gruppo: giallo necessarie, rosso extra, viola la parte straordinaria. A destra = quanto hai usato dell'obiettivo annuo (mensile per 12), con i colori verde, giallo, arancione, rosso e nero${passed != null ? "; la linea indica la parte di anno già trascorsa" : ""}. Tocca una categoria per vedere le spese.`)}</h2>
    <div class="objrow" style="cursor:default">
      <div class="hd"><b>Totale spese necessarie + extra${inclS ? " + straordinarie" : ""}</b>${totO ? pillHTML(pT) : ""}</div>
      ${totO ? barHTML(pT, passed) : ""}
      <div class="nums"><span>Spesi <b>${eur0(totV)}</b></span><span>Obiettivo annuo <b>${eur0(totO)}</b></span></div>
      ${proie ? `<div class="small muted">Di questo passo a fine anno arrivi a circa <b>${eur0(proie)}</b>, ${proie <= totO ? "dentro l'obiettivo di " + eur0(totO - proie) : "oltre l'obiettivo di " + eur0(proie - totO)}.</div>` : ""}
    </div>
    <div class="stack" style="gap:0">${mergedRows(Y, y, inclS, passed, totV)}</div>
    </section>
  <section class="card"><h2>Tabella generale</h2>${genTable(Y.months.concat([Y, Y]), { y, anno: true, div: Array(12).fill(0).concat([0, Y.nMesi]) })}</section>
  ${invRisparmiHTML(y)}
  <section class="card"><h2>Budget mese per mese ${legBtn(`La barra confronta le spese necessarie, extra${inclS ? ", straordinarie" : ""} e senza categoria dell'anno con la somma delle quote di stipendio ed entrate extra destinate alle spese di ogni mese (senza riporto iniziale). ${inclS ? "Le spese straordinarie sono comprese perché hai messo la spunta in cima alla pagina: nelle schermate Inserisci e Mese il budget resta senza." : "Le spese straordinarie sono escluse: per contarle metti la spunta in cima alla pagina."} La linea indica dove dovresti essere oggi. Colori: verde sotto il ritmo, giallo in linea, arancione al limite, rosso sopra, nero oltre il 120% del ritmo.`)}</h2>
    ${yearQuotaHTML(y, false, inclS)}
    <div class="tblwrap"><table><thead><tr><th>Mese</th><th class="n">Quota spese del mese</th><th class="n">Bilancio mesi precedenti</th><th class="n">Bilancio compreso mese corrente</th><th class="n">Spese del mese${inclS ? `<br><span class="tiny">(con straordinarie)</span>` : ""}</th><th class="n">Bilancio fine mese<br><span class="tiny">(− = preso in prestito)</span></th><th class="n">${esc(nomeAvanzi())} prevista</th></tr></thead><tbody>
    ${B.map((b, i) => b ? `<tr><td>${MESI[i]}</td><td class="n">${eur(b.mese)}</td><td class="n ${sgn(b.rip)}">${eur(b.rip)}</td><td class="n ${sgn(b.disp)}">${eur(b.disp)}</td><td class="n">${eur(b.spese)}</td><td class="n ${sgn(b.saldo)}">${eur(b.saldo)}</td><td class="n ${sgn(b.prep)}">${eur(b.prep)}</td></tr>` : "").join("")}
  </tbody></table></div></section>`;
}

/* Riquadro con i dettagli del mese toccato nel grafico (null o stesso mese = chiudi) */
function dettaglioMese(i) {
  const box = document.getElementById("chDet"); if (!box) return;
  if (i == null || (!box.hidden && box.dataset.i === String(i))) { box.hidden = true; box.innerHTML = ""; return; }
  const A = monthAgg(UI.y, i + 1), b = budgetYear(UI.y)[i], ris = resultOf(A, UI.inclS);
  const r = (l, v, cls) => `<span>${l}</span><b class="${cls || ""}">${eur(v)}</b>`;
  box.dataset.i = i; box.hidden = false;
  box.innerHTML = `<div class="row between"><h3>${MESI[i]} ${UI.y}</h3><button type="button" class="ghost chiudi" data-act="chx" aria-label="Chiudi i dettagli">✕</button></div>
    <div class="kv small">${r("Entrate lorde", A.ent)}${r("Entrate nette", A.ent - A.taxAcc)}${r("Spese necessarie", A.nec)}${r("Spese extra", A.ext + A.nc)}${UI.inclS ? r("Spese straordinarie", A.straord) : ""}${r("Profitto o perdita", ris, sgn(ris))}<hr class="kvsep">${b ? r("Quota spese prevista", b.mese) : ""}${UI.showInv ? r("Investiti", A.inv) : ""}</div>`;
}

/* Colori dei gruppi, uguali nel grafico, nelle barre delle categorie e (in style.css, --v-...) nelle tabelle */
const COL = { nec: "#fcc419", ext: "#fa5252", str: "#cc5de8", inv: "#4dabf7", nc: "#adb5bd" };
/* Grafico a barre delle spese per categoria, con a destra il consumo dell'obiettivo annuo */
function mergedRows(Y, y, inclS, passed, totV, mo) {
  const mult = mo ? 1 : 12;
  const rows = S.cats.filter(c => c.g === "nec" || c.g === "ext").map(c => ({ c, v: catAmt(Y, c.id, inclS), s: inclS ? Y.catS[c.id] || 0 : 0, o: (S.obj[c.id] || 0) * mult })).filter(r => r.v > 0);
  const nc = catAmt(Y, "__nc", inclS); if (nc) rows.push({ c: { id: "__nc", e: "❓", n: "Senza categoria", g: "nc" }, v: nc, s: inclS ? Y.catS.__nc || 0 : 0, o: 0 });
  rows.sort((a, b) => b.v - a.v);
  const tot = totV || 1; const max = Math.max(1, ...rows.map(r => r.v));
  const head = `<div class="crow head"><span>Categoria</span><span>Speso ${mo ? "nel mese" : "nell'anno"} e quota sul totale</span><span style="text-align:right">Obiettivo usato</span></div>`;
  const leg = [["nec", "Necessarie"], ["ext", "Extra"], ["str", "Straordinarie"], ["nc", "Senza categoria"]].filter(([k]) => k === "str" ? rows.some(r => r.s > 0) : rows.some(r => r.c.g === k && r.v - r.s > 0));
  return `<div class="legend" style="padding:6px 2px">${leg.map(([k, n]) => `<span><i class="pal" style="background:${COL[k]}"></i>${n}</span>`).join("")}</div>` + head + rows.map(r => {
    const pS = Math.min(100, Math.max(0, r.s / r.v * 100)), sfondo = pS > 0 ? `linear-gradient(90deg,${COL[r.c.g]} ${(100 - pS).toFixed(1)}%,${COL.str} ${(100 - pS).toFixed(1)}%)` : COL[r.c.g];
    const w = r.v / max * 100; const lab = (mo ? eur(r.v) : eur0(r.v)) + " · " + Math.round(r.v / tot * 100) + "%"; const inside = w > 58;
    const p = r.o > 0 ? r.v / r.o * 100 : null; const st = p != null ? stato(p) : null;
    return `<div class="crow" data-act="catdet" data-c="${r.c.id}" data-y="${y}" data-mo="${mo || ""}" role="button" tabindex="0" title="${esc(r.c.n)}">
      <span class="cn"><span class="emo">${r.c.e}</span> ${esc(r.c.n)}</span>
      <span class="cb"><i style="width:${w.toFixed(1)}%;background:${sfondo}"></i><span style="${inside ? `right:${(100 - w + 1.5).toFixed(1)}%;color:#15201a` : `left:calc(${w.toFixed(1)}% + 6px);color:var(--ink)`}">${lab}</span></span>
      <span class="co">${p != null ? `<b style="color:${st.c}">${Math.round(p)}%</b>${barCol(p, st.c, passed)}` : `<b class="muted" style="font-weight:400">nessuno</b>`}</span>
    </div>`;
  }).join("");
}

function yearQuotaHTML(y, compact, conS) {
  const Q = yearQuota(y, conS); if (!Q) return "";
  if (compact) return `<div class="totline"><div class="row between"><b class="small">Da inizio anno</b>${pillSt(Q.st, Math.round(Q.p) + "%")}</div>${barCol(Q.p, Q.st.c, Q.tick, 10)}<div class="nums small"><span>Spese <b>${eur0(Q.sp)}</b></span><span>Quote spese <b>${eur0(Q.q)}</b></span><span class="${sgn(Q.q - Q.sp)}"><b>${Q.q - Q.sp >= 0 ? "+" : ""}${eur0(Q.q - Q.sp)}</b></span></div></div>`;
  return `<div class="objrow" style="cursor:default"><div class="hd"><b>Quote spese dell'anno e spese effettive${conS ? " (straordinarie comprese)" : ""}</b>${pillSt(Q.st, Math.round(Q.p) + "%")}</div>${barCol(Q.p, Q.st.c, Q.tick, 14)}<div class="nums"><span>Spese effettive <b>${eur0(Q.sp)}</b></span><span>Somma quote spese <b>${eur0(Q.q)}</b></span></div><div class="kv small"><span>${Q.sp <= Q.q ? "Hai speso meno delle quote di" : "Hai speso più delle quote di"}</span><b class="${sgn(Q.q - Q.sp)}">${eur0(Math.abs(Q.q - Q.sp))}</b></div></div>`;
}

/* ===== Dettaglio di una categoria nel periodo ===== */
function openCatDetail(c, y, mo, onlyS) {
  const pre = mo ? y + "-" + pad(+mo) : String(y);
  const L = [];
  for (const m of S.movs) {
    if (!m.d.startsWith(pre) || m.c === "noconta") continue;
    if (c === "__str") { if (m.s) for (const [cc, a] of contrib(m)) if (["nec", "ext", "nc"].includes(grpOf(cc))) L.push({ m, a }); continue; }
    for (const [cc, a] of contrib(m)) { if (cc !== c) continue; const sp = ["nec", "ext", "nc"].includes(grpOf(cc)); if (onlyS ? (m.s && sp) : (UI.inclS || !m.s || !sp)) L.push({ m, a }); }
  }
  const tot = L.reduce((s, x) => s + x.a, 0);
  const title = c === "__str" ? "Spese straordinarie" : catLab(c) + (onlyS ? " (straordinarie)" : "");
  const per = mo ? MESI[+mo - 1] + " " + y : "Anno " + y;
  const o = (S.obj[c] || 0) * (mo ? 1 : 12);
  const byDesc = {}; L.forEach(x => { const k = norm(x.m.t) || "-"; (byDesc[k] = byDesc[k] || { t: x.m.t, a: 0, n: 0 }); byDesc[k].a += x.a; byDesc[k].n++; });
  const topD = Object.values(byDesc).sort((a, b) => b.a - a.a).slice(0, 5);
  modal(`<div class="row between"><h2>${esc(title)}</h2><button class="ghost" data-x="1">Chiudi</button></div>
    <div class="small muted">${per}${!UI.inclS && c !== "__str" && !onlyS ? ", senza straordinarie" : ""}</div>
    <div class="tiles"><div class="tile"><span>Totale</span><b>${eur(tot)}</b></div><div class="tile"><span>Movimenti</span><b>${L.length}</b></div><div class="tile"><span>Media per spesa</span><b>${eur(L.length ? tot / L.length : 0)}</b></div>${o ? `<div class="tile"><span>Obiettivo</span><b>${eur0(o)}</b></div>` : ""}</div>
    ${o ? barHTML(tot / o * 100) : ""}
    ${topD.length > 1 ? `<div class="card"><b class="small">Le voci che pesano di più</b><div class="kv small">${topD.map(d => `<span>${esc(d.t)} (${d.n})</span><b>${eur(d.a)}</b>`).join("")}</div></div>` : ""}
    <div class="card"><div class="list">${L.slice().reverse().map(x => itemHTML(x.m, x.a)).join("") || `<div class="muted small">Nessuna spesa.</div>`}</div></div>`,
    sh => sh.addEventListener("click", e => { const it = e.target.closest(".item[data-act=edit]"); if (it) { closeModal(); openEdit(it.dataset.id); } }));
}

/* ===== Vista: Altro ===== */
function viewAltro() {
  const s = UI.altro;
  if (!s) return annoHTML() + `<div class="menu">
    ${[["obj", "Obiettivi di spesa", "Tetto annuale per categoria"], ["smist", "Smistamento", "Percentuali sui conti"], ["ric", "Spese ricorrenti e PAC", "Abbonamenti, piani di accumulo"], ["tax", "Imposte e contributi", "Accantonamenti e versamenti"], ["pat", "Patrimonio", "Inizio e fine anno, indici"], ["cred", "Crediti e debiti", "Chi ti deve e chi devi"], ["carb", "Carburante", "Prezzo al litro, km al litro"], ["cat", "Categorie", "Aggiungi, rinomina, colori"], ["dati", "Impostazioni e dati", "Lordo o netto, collegamento"], ["note", "Note", noteLista().filter(n => !n.fatta).length ? noteLista().filter(n => !n.fatta).length + " da fare · appunti e modifiche" : "Appunti e modifiche da chiedere"]].map(x => `<button data-act="sub" data-v="${x[0]}"><b>${x[1]}</b><span>${x[2]}</span></button>`).join("")}
  </div><div class="row" style="justify-content:center;gap:12px"><span class="small muted">Versione dell&#39;app: ${VERSIONE_APP}</span><button type="button" data-act="cercaagg">Cerca aggiornamenti</button></div>`;
  const back = `<button class="ghost" data-act="sub" data-v="" style="align-self:flex-start">‹ Altro</button>`;
  return back + ({ obj: subObj, smist: subSmist, ric: subRic, tax: subTax, pat: subPat, cred: subCred, carb: subCarb, cat: subCat, dati: subDati, note: subNote }[s])();
}
/* Mesi chiusi usati per la media: quelli dell'anno in corso; a gennaio quelli dell'anno prima */
function avgMonths() {
  const now = new Date(); let y = now.getFullYear(), last = now.getMonth();
  if (last === 0) { y--; last = 12; }
  const out = []; for (let m = 1; m <= last; m++) { const A = monthAgg(y, m); if (A.n) out.push(A); }
  return { y, months: out };
}
function avgCat(id) { const M = avgMonths().months; return M.length ? M.reduce((s, A) => s + (A.cat[id] || 0), 0) / M.length : 0; }
/* Obiettivo proposto: media mensile più 10%, arrotondata alla decina superiore */
function propObj(id) { const a = avgCat(id); return a > 0 ? Math.ceil(a * 1.1 / 10) * 10 : 0; }
function subObj() {
  const am = avgMonths(); const P = yearAgg(UI.y - 1); const prima = id => P.cat[id] || 0; const cifra = x => x ? eur0(x) : "-";
  let h = `<section class="card"><h2>Obiettivi di spesa ${UI.y}</h2><div class="small muted">Scrivi quanto vuoi spendere al massimo <b>in tutto l'anno</b>: l'obiettivo mensile si calcola da solo (annuale diviso 12). La spesa del ${UI.y - 1} è il riferimento, senza le spese straordinarie${P.n ? "" : ` (per il ${UI.y - 1} non ci sono movimenti)`}. La media è calcolata sui mesi chiusi del ${am.y} (${am.months.length}).</div>
    <button data-act="objprop" style="align-self:flex-start">Proponi dalla media</button>`;
  for (const g of ["nec", "ext"]) {
    h += `<h3>${esc(gname(g))}</h3><div class="tblwrap"><table class="objtab"><thead><tr><th>Categoria</th><th class="n">Spesa ${UI.y - 1}</th><th class="n">Obiettivo annuale</th><th class="n">Obiettivo mensile</th><th class="n">Media mensile</th></tr></thead><tbody>`;
    h += catsOf(g).map(c => `<tr><td>${c.e} ${esc(c.n)}</td><td class="n">${cifra(prima(c.id))}</td><td class="n"><input inputmode="decimal" data-obj="${c.id}" value="${S.obj[c.id] ? String(objAnnuo(c.id)).replace(".", ",") : ""}" aria-label="Obiettivo annuale ${esc(c.n)}"></td><td class="n">${S.obj[c.id] ? eur(S.obj[c.id], Number.isInteger(r2(S.obj[c.id])) ? 0 : 2) : "-"}</td><td class="n muted">${eur0(avgCat(c.id))}</td></tr>`).join("");
    const tot = catsOf(g).reduce((s, c) => s + (S.obj[c.id] || 0), 0);
    h += `<tr class="tot"><td>Totale</td><td class="n">${cifra(catsOf(g).reduce((s, c) => s + prima(c.id), 0))}</td><td class="n">${eur0(tot * 12)}</td><td class="n">${eur0(tot)}</td><td class="n muted">${eur0(catsOf(g).reduce((s, c) => s + avgCat(c.id), 0))}</td></tr></tbody></table></div>`;
  }
  const all = S.cats.filter(c => c.g === "nec" || c.g === "ext").reduce((s, c) => s + (S.obj[c.id] || 0), 0);
  const spA = spendAcc(); const Y = yearAgg(new Date().getFullYear()); const stipMed = (Y.cat.stip || 0) / Y.nMesi;
  h += `<div class="banner">Somma degli obiettivi: <b class="num">${eur0(all * 12)}</b> all'anno (${eur0(all)} al mese). Con lo stipendio fisso medio (${eur0(stipMed)}) il conto spese riceve circa <b class="num">${eur0(stipMed * spA.p / 100)}</b> al mese.</div></section>`;
  return h;
}
/* Mese da cui valgono le percentuali standard cambiate oggi: il mese dopo (o gennaio dell'anno scelto, se è più avanti) */
function meseEffetto() { const n = new Date(); let y = n.getFullYear(), mo = n.getMonth() + 2; if (mo > 12) { mo = 1; y++; } const e = ymOf(y, mo), j = UI.y + "-01"; return j > e ? j : e; }
function nomeYm(ym) { const [y, m] = ym.split("-"); return MESI[+m - 1] + " " + y; }
function nomeAvanzi() { return S.imp.nome_conto_avanzi || "Prepagata"; }
function descSmist(m) { return S.acc.map(a => esc(a.n) + " " + String((m[a.id] || { p: 0 }).p).replace(".", ",") + "%" + ((m[a.id] || {}).fix ? " " + ((m[a.id].fix > 0 ? "+" : "") + eur0(m[a.id].fix)) : "")).join(" · "); }
/* Cambia una percentuale standard da meseEffetto() in poi, senza toccare i mesi già passati */
function cambiaStandard(id, k, v) {
  const eff = meseEffetto();
  if (!versioniSmist().length) S.imp["smist_dal_" + firstYear() + "-01"] = serSmist(smistConti()); // fotografia di com'era finora
  const m = smistStd(eff); S.acc.forEach(a => { if (!m[a.id]) m[a.id] = { p: 0, fix: 0 }; });
  m[id][k] = v; S.imp["smist_dal_" + eff] = serSmist(m);
  if (versioniSmist().pop() === eff) { const a = S.acc.find(x => x.id === id); if (a) a[k] = v; } // la scheda Conti tiene le più recenti
  toast("Nuove percentuali da " + nomeYm(eff) + ": i mesi prima restano come erano");
}
function subSmist() {
  const eff = meseEffetto(); const std = smistStd(eff); const passato = UI.y < new Date().getFullYear();
  const pv = a => std[a.id] || { p: 0, fix: 0 };
  const sum = r2(S.acc.reduce((s, a) => s + (+pv(a).p || 0), 0));
  const vers = versioniSmist(); const pers = Object.keys(S.imp).filter(k => /^smist_mese_\d{4}-\d{2}$/.test(k) && S.imp[k]).map(k => k.slice(11)).sort();
  const dis = passato ? "disabled" : "";
  const oggi = new Date(), dic = oggi.getMonth() === 11 && UI.y === oggi.getFullYear() && extraDicembre(UI.y).manca ? extraDicHTML(UI.y) : "";
  return dic + `<section class="card"><h2>Smistamento ${UI.y}: percentuali standard</h2>
    <div class="small muted">Percentuale di ogni entrata da bonificare su ciascun conto, ogni mese. La correzione fissa vale solo sullo stipendio. Il conto spese decide quanto puoi spendere, il conto imposte quanto accantoni.</div>
    <div class="banner ${passato ? "warn" : ""} small">${passato ? `Il ${UI.y} è passato: le percentuali standard non si cambiano più. Per correggere un mese usa la schermata Mese, riquadro "Dove bonificare i soldi".` : `Se cambi le percentuali valgono da <b>${nomeYm(eff)}</b>: i mesi precedenti restano come erano. Per cambiare un solo mese usa la schermata Mese, riquadro "Dove bonificare i soldi".`}</div>
    <div class="tblwrap"><table><thead><tr><th>Conto</th><th class="n">%</th><th class="n">Correzione €</th><th>Spese</th><th>Imposte</th><th>Invest.</th><th>Risparmi</th><th></th></tr></thead><tbody>
    ${S.acc.map(a => `<tr><td><input value="${esc(a.n)}" data-acc="${a.id}" data-k="n" aria-label="Nome conto" style="min-width:150px"></td><td class="n"><input style="width:70px;text-align:right" inputmode="decimal" value="${pv(a).p}" data-acc="${a.id}" data-k="p" aria-label="Percentuale" ${dis}></td><td class="n"><input style="width:84px;text-align:right" inputmode="decimal" value="${pv(a).fix || 0}" data-acc="${a.id}" data-k="fix" aria-label="Correzione fissa" ${dis}></td><td><input type="radio" name="spacc" data-acc="${a.id}" data-k="spesa" ${a.spesa ? "checked" : ""} aria-label="Conto per le spese"></td><td><input type="radio" name="taxacc" data-acc="${a.id}" data-k="tasse" ${a.tasse ? "checked" : ""} aria-label="Conto per le imposte"></td><td><input type="checkbox" data-flag="conti_investimento" data-id="${a.id}" ${isInvestimento(a.id) ? "checked" : ""} aria-label="Conto di investimento"></td><td><input type="checkbox" data-flag="conti_risparmio" data-id="${a.id}" ${isRisparmio(a.id) ? "checked" : ""} aria-label="Conto di risparmio"></td><td><button class="ghost danger" data-act="accdel" data-id="${a.id}" aria-label="Elimina conto">Elimina</button></td></tr>`).join("")}
    </tbody></table></div>
    <div class="row between"><b class="${sum === 100 ? "pos" : "neg"}">Totale ${String(sum).replace(".", ",")}%</b><button data-act="accadd">+ Aggiungi conto</button></div>
    ${contiCon("conti_investimento").length ? `<div class="small muted"><b>Quota investimenti:</b> è quanto va ogni mese sui conti segnati "Invest.". I PAC li inserisci tu, anche in automatico da Altro, Spese ricorrenti e PAC. La differenza è la "liquidità da investire", che non conta come spesa.</div>` : ""}
    <label for="ripIni">Bilancio di partenza di gennaio ${UI.y} (ogni anno riparte da qui; di solito 0)<input id="ripIni" inputmode="decimal" value="${ripAnno(UI.y)}" data-k="ripIni"></label>
    <label for="nomeAv">Dove sposti a fine mese quello che avanza sul conto spese<input id="nomeAv" value="${esc(nomeAvanzi())}" data-k="nomeAv" placeholder="es. Prepagata"></label>
    <label for="prepIni">Saldo di ${esc(nomeAvanzi())} a inizio ${UI.y} (non cambia il budget: serve a calcolare il saldo previsto)<input id="prepIni" inputmode="decimal" value="${prepIni(UI.y)}" data-k="prepIni"></label>
  </section>
  ${vers.length || pers.length ? `<section class="card"><h2>Storico delle percentuali</h2>
    ${vers.length ? `<div class="list">${vers.map(v => `<div class="item" style="cursor:default"><div class="t">Da ${nomeYm(v)}</div><div class="m">${descSmist(parseSmist(S.imp["smist_dal_" + v]))}</div></div>`).join("")}</div>` : ""}
    ${pers.length ? `<b class="small">Mesi personalizzati</b><div class="list">${pers.map(v => `<div class="item" data-act="smistmese" data-y="${v.slice(0, 4)}" data-mo="${+v.slice(5)}" role="button" tabindex="0"><div class="t">${nomeYm(v)}</div><div class="m">${descSmist(parseSmist(S.imp["smist_mese_" + v]))}</div></div>`).join("")}</div>` : ""}
  </section>` : ""}
  <section class="card"><h2>Entrate non tassate</h2>
    <div class="small muted">Sulle entrate non tassate (es. extra lavoro non tassato, mance, royalties, altre entrate) non si accantonano imposte. Il ${taxAcc() ? taxAcc().p : 0}% che andrebbe sul conto imposte lo dividi qui sugli altri conti, come vuoi. Quali entrate sono tassate lo scegli in Altro, Categorie.</div>
    ${(() => { const tp = taxAcc() ? +taxAcc().p || 0 : 0; const r = ripNonTassate(); const tot = Object.values(r).reduce((s, x) => s + x, 0);
      return `<div class="tblwrap"><table><thead><tr><th>Conto</th><th class="n">Normale</th><th class="n">+ quota imposte</th><th class="n">Su 100€ non tassati</th></tr></thead><tbody>${S.acc.map(a => a.tasse
        ? `<tr><td>${esc(a.n)}</td><td class="n">${a.p}%</td><td class="n muted">-</td><td class="n">${eur(0)}</td></tr>`
        : `<tr><td>${esc(a.n)}</td><td class="n">${a.p}%</td><td class="n"><input style="width:70px;text-align:right" inputmode="decimal" value="${r[a.id] || ""}" placeholder="0" data-ntr="${a.id}" aria-label="Quota imposte su ${esc(a.n)}">%</td><td class="n">${eur(pctNonTassate(a))}</td></tr>`).join("")}</tbody></table></div>
      <div class="row between"><b class="${Math.abs(tot - tp) < 0.001 ? "pos" : "neg"}">Quota imposte ripartita: ${String(r2(tot)).replace(".", ",")}% su ${tp}%</b></div>
      ${Math.abs(tot - tp) < 0.001 ? "" : `<div class="banner warn">La quota ripartita deve essere ${tp}%: ${tot < tp ? "mancano " + String(r2(tp - tot)).replace(".", ",") + " punti, che restano non assegnati" : "hai assegnato " + String(r2(tot - tp)).replace(".", ",") + " punti in più"}.</div>`}`; })()}
  </section>`;
}

/* ===== Note: appunti e modifiche da chiedere =====
   Salvate nel Google Foglio (scheda Impostazioni, chiave note_app) come elenco: { id, tipo: "mod" | "app", testo, data, fatta } */
function noteLista() { try { const L = JSON.parse(S.imp.note_app || "[]"); return Array.isArray(L) ? L : []; } catch (e) { return []; } }
function salvaNote(L) { S.imp.note_app = L.length ? JSON.stringify(L) : ""; persist(); const sy = window.scrollY; render(); window.scrollTo(0, sy); }
function subNote() {
  const L = noteLista(); const tipo = UI.noteTipo || "mod";
  const aperte = L.filter(n => !n.fatta).sort((a, b) => a.data < b.data ? 1 : -1), fatte = L.filter(n => n.fatta).sort((a, b) => a.data < b.data ? 1 : -1);
  const nMod = aperte.filter(n => n.tipo === "mod").length;
  const li = n => `<div class="item" style="cursor:default;grid-template-columns:1fr">
      <div class="m">${n.tipo === "mod" ? '<span class="badge warn">modifica da chiedere</span>' : '<span class="badge">appunto</span>'} ${fmtShort(n.data)}${n.fatta && n.fattaIl ? " · fatta il " + fmtShort(n.fattaIl) : ""}</div>
      <div class="notatesto${n.fatta ? " muted" : ""}">${esc(n.testo)}</div>
      <div class="row" style="gap:4px"><button class="ghost" data-act="notefatta" data-id="${n.id}">${n.fatta ? "Riapri" : n.tipo === "mod" ? "Segna come fatta" : "Archivia"}</button><button class="ghost" data-act="noteedit" data-id="${n.id}">Modifica</button><button class="ghost danger" data-act="notedel" data-id="${n.id}">Elimina</button></div>
    </div>`;
  return `<section class="card"><h2>Nuova nota</h2>
    <div class="seg"><button type="button" data-act="notetipo" data-v="mod" class="${tipo === "mod" ? "on" : ""}">Modifica da chiedere</button><button type="button" data-act="notetipo" data-v="app" class="${tipo === "app" ? "on" : ""}">Appunto</button></div>
    <label for="noteNew">${tipo === "mod" ? "Cosa vorresti cambiare nell'app (con un esempio, se puoi)" : "Appunto"}<textarea id="noteNew" rows="4" placeholder="${tipo === "mod" ? "es. nella schermata Mese vorrei vedere anche..." : "scrivi qui"}"></textarea></label>
    <div id="noteErr" class="small neg"></div>
    <button class="pri" data-act="noteadd">Salva nota</button></section>
  <section class="card"><div class="row between"><h2>Da fare (${aperte.length})</h2>${nMod ? `<button class="ghost" data-act="notecopia">Copia le modifiche da chiedere</button>` : ""}</div>
    ${nMod ? `<div class="small muted">"Copia le modifiche da chiedere" copia tutte le modifiche aperte in un unico testo, pronto da incollare a Claude.</div>` : ""}
    <div class="list">${aperte.map(li).join("") || '<div class="muted small">Nessuna nota aperta.</div>'}</div></section>
  ${fatte.length ? `<section class="card"><details><summary>Fatte e archiviate (${fatte.length})</summary><div class="list">${fatte.map(li).join("")}</div></details></section>` : ""}`;
}
function openNota(id) {
  const L = noteLista(); const n = L.find(x => x.id === id); if (!n) return;
  modal(`<div class="row between"><h2>Modifica nota</h2><button class="ghost" data-x="1">Chiudi</button></div>
    <div class="seg"><button type="button" id="ntMod" class="${n.tipo === "mod" ? "on" : ""}">Modifica da chiedere</button><button type="button" id="ntApp" class="${n.tipo === "app" ? "on" : ""}">Appunto</button></div>
    <textarea id="ntTesto" rows="6">${esc(n.testo)}</textarea>
    <button class="pri wide" id="ntSave">Salva</button>`, sh => {
    let tipo = n.tipo;
    const segna = () => { sh.querySelector("#ntMod").classList.toggle("on", tipo === "mod"); sh.querySelector("#ntApp").classList.toggle("on", tipo === "app"); };
    sh.querySelector("#ntMod").addEventListener("click", () => { tipo = "mod"; segna(); });
    sh.querySelector("#ntApp").addEventListener("click", () => { tipo = "app"; segna(); });
    sh.querySelector("#ntSave").addEventListener("click", () => { const tx = sh.querySelector("#ntTesto").value.trim(); if (!tx) return; n.testo = tx; n.tipo = tipo; closeModal(); salvaNote(L); toast("Nota salvata"); });
  });
}

/* ===== Anno: investimenti e risparmi (separati dalle spese) =====
   Totale investimenti = mercato finanziario (PAC + liquidità da investire) + altri investimenti.
   Tot Risparmi = quota del conto risparmi − altri investimenti; dentro c'è anche l'oro. Ultima colonna: media mensile. */
function invRisparmiHTML(y) {
  const now = new Date(); const ultimo = y < now.getFullYear() ? 12 : y > now.getFullYear() ? 0 : now.getMonth() + 1;
  const mesi = Array.from({ length: 12 }, (_, i) => i + 1);
  const Y = yearAgg(y); const inv = catsOf("inv").filter(c => Y.cat[c.id]);
  const risp = contiCon("conti_risparmio").map(id => S.acc.find(a => a.id === id)).filter(Boolean);
  const valQuota = Y.months.map(A => quotaInvestimenti(A)), valAltri = Y.months.map(A => investitiAltri(A)), valOro = Y.months.map(A => investitiOro(A));
  const valLiq = valQuota.map((q, i) => q - investitiPac(Y.months[i]));
  const valTotInv = valQuota.map((q, i) => q + valAltri[i]);
  const valRisp = risp.map(a => mesi.map(mo => mo <= ultimo ? quotaConto(y, mo, a.id) : 0));
  // Senza un conto di risparmio indicato, nei risparmi si vede solo l'oro
  const totRisp = mesi.map((_, i) => risp.length ? valRisp.reduce((s, r) => s + r[i], 0) - valAltri[i] : valOro[i]);
  const tot = mesi.map((_, i) => valTotInv[i] + totRisp[i]);
  const nMedia = Y.nMesi;
  let cum = 0; const prog = tot.map((x, i) => i < ultimo ? (cum += x) : null);
  const cel = (v, b) => `<td class="n">${b ? "<b>" : ""}${v == null ? "" : Math.abs(v) > 0.004 ? eur0(v) : ""}${b ? "</b>" : ""}</td>`;
  const riga = (nome, vals, cls, b, totale, attr, senzaMedia) => { const t = totale === undefined ? vals.reduce((s, v) => s + (v || 0), 0) : totale;
    return `<tr class="${cls || ""}" ${attr || ""}><td class="sticky">${nome}</td>${vals.map(v => cel(v, b)).join("")}${cel(t, true)}${cel(senzaMedia ? null : t / nMedia, b)}</tr>`; };
  // Riga con il dettaglio a scomparsa
  const gruppo = (id, nome, vals, cls) => riga(nome, vals, `g grp ${cls} ${UI.open[id] ? "open" : ""}`, true, undefined, `data-act="tog" data-g="${id}"`);
  const breve = a => esc(a.n.replace(/\s*\(.*?\)\s*/g, " ").trim() || a.n);
  if (!valQuota.some(v => v) && !inv.length && !risp.length) return "";
  const nomeRisp = "Tot Risparmi" + (risp.length ? ` (${risp.map(breve).join(", ")})` : ""), haOro = valOro.some(x => Math.abs(x) > 0.004);
  const rigaCat = (id, nome, cls) => riga(nome || esc(catLab(id)), Y.months.map(A => A.cat[id] || 0), cls + " click " + colRiga(id), false, undefined, `data-act="catdet" data-c="${id}" data-y="${y}" data-mo=""`);
  return `<section class="card"><h2>Investimenti e risparmi ${legBtn(`Soldi messi da parte, separati dalle spese. Totale investimenti = mercato finanziario + altri investimenti. Mercato finanziario = quota che lo smistamento manda ai conti segnati "Invest.": una parte è già nei PAC, il resto è liquidità da investire. Tot Risparmi = quota che lo smistamento manda ai conti segnati "Risparmi", meno gli altri investimenti. Contiene anche l'oro: il resto sono i risparmi sul conto. Media = totale diviso per i mesi con almeno un movimento (${nMedia}). Tocca una riga con la freccia per aprire o chiudere il dettaglio.`)}</h2>
    <div class="tblwrap"><table class="stretta"><thead><tr><th class="sticky">Voce</th>${MESI3.map(m => `<th class="n">${m}</th>`).join("")}<th class="n">Totale</th><th class="n">Media</th></tr></thead><tbody>
    ${gruppo("invd", "Totale investimenti", valTotInv, "ginv")}
    ${UI.open.invd ? gruppo("mercfd", "Mercato finanziario", valQuota, "sub ginv2")
      + (UI.open.mercfd ? (Y.cat[CAT_PAC] ? rigaCat(CAT_PAC, "📈 PAC", "sub sub2") : "") + riga("💧 Liquidità da investire", valLiq, "sub sub2 k-inv") : "")
      + inv.filter(c => c.id !== CAT_PAC && c.id !== CAT_ORO).map(c => rigaCat(c.id, "", "sub")).join("") : ""}
    ${risp.length || haOro ? gruppo("rispd", nomeRisp, totRisp, "grsp") : ""}
    ${UI.open.rispd && (risp.length || haOro) ? (haOro ? rigaCat(CAT_ORO, "", "sub") : "") + (risp.length ? riga("🏦 Risparmi sul conto", totRisp.map((x, i) => x - valOro[i]), "sub k-rsp") : "")
      + (risp.length > 1 ? risp.map((a, i) => riga(esc(a.n) + " (quota dello smistamento)", valRisp[i], "sub sub2 info k-rsp")).join("") : "") : ""}
    ${riga("Totale messo da parte", tot, "gres", true)}
    ${riga("Progressivo da inizio anno", prog, "sub", false, prog.filter(v => v != null).pop() || 0, "", true)}
    </tbody></table></div></section>`;
}

/* ===== Avanzo del conto spese a fine mese ===== */
function avanzoHTML(y, mo, B) {
  const now = new Date(); const inCorso = y === now.getFullYear() && mo === now.getMonth() + 1; const nome = esc(nomeAvanzi());
  const riga = (l, v, cls, forte) => `<span>${forte ? "<b>" + l + "</b>" : l}</span><b class="${cls || ""}">${eur(v)}</b>`;
  return `<section class="card"><h2>Conto spese e ${nome} ${legBtn(`La quota spese del mese serve prima a reintegrare ${nome} di quello che avevi preso in prestito nei mesi prima (o si aggiunge a quello che ti era avanzato). Quello che resta è quanto puoi spendere. Se spendi di più, la differenza la prendi in prestito da ${nome} e la reintegri con la quota del mese dopo. Il saldo previsto parte da quello di inizio anno (Altro, Smistamento): confrontalo con il saldo vero della carta.`)}</h2>
    <div class="kv">
      ${riga("Quota spese di " + MESI[mo - 1], B.mese)}
      ${B.rip < 0 ? riga("Reintegro di " + nome + " (prestito dei mesi prima)", B.rip, "neg") : B.rip > 0 ? riga("Avanzato nei mesi prima (su " + nome + ")", B.rip, "pos") : ""}
      ${riga("Potevi spendere", B.disp, sgn(B.disp), true)}
      ${riga("Spese di " + MESI[mo - 1] + (inCorso ? " finora" : ""), B.spese)}
      ${B.saldo < 0 ? riga("Preso in prestito da " + nome + " (da reintegrare il mese dopo)", -B.saldo, "neg", true) : riga("Avanzato (resta su " + nome + " per i mesi dopo)", B.saldo, "pos", true)}
      ${riga(nome + " prevista " + (inCorso ? "oggi" : "a fine mese"), B.prep, sgn(B.prep))}
    </div>
    ${inCorso ? `<div class="small muted">Mese in corso: i numeri definitivi li vedi a fine mese.</div>` : ""}
  </section>`;
}

/* ===== Percentuali di un solo mese ===== */
function openSmistMese(y, mo) {
  const L = contiDelMese(y, mo); const ym = ymOf(y, mo); const pers = smistPersonalizzato(y, mo);
  modal(`<div class="row between"><h2>Percentuali di ${MESI[mo - 1]} ${y}</h2><button class="ghost" data-x="1">Chiudi</button></div>
    <div class="small muted">Valgono solo per questo mese: le percentuali standard e gli altri mesi non cambiano.${pers ? " Ora sono personalizzate." : " Ora sono quelle standard."}</div>
    <div class="tblwrap"><table><thead><tr><th>Conto</th><th class="n">%</th><th class="n">Correzione €</th></tr></thead><tbody>
    ${L.map(a => `<tr><td>${esc(a.n)}${a.spesa ? ' <span class="badge">spese</span>' : ""}${a.tasse ? ' <span class="badge">imposte</span>' : ""}</td><td class="n"><input style="width:70px;text-align:right" inputmode="decimal" id="smp_${a.id}" value="${a.p}"></td><td class="n"><input style="width:84px;text-align:right" inputmode="decimal" id="smf_${a.id}" value="${a.fix || 0}"></td></tr>`).join("")}
    </tbody></table></div>
    <div id="smTot" class="small"></div>
    <button class="pri wide" id="smSave">Salva per ${MESI[mo - 1]}</button>
    ${pers ? `<button class="wide" id="smReset">Torna alle percentuali standard</button>` : ""}`, sh => {
    const leggi = () => { const m = {}; L.forEach(a => { const p = parseNum(sh.querySelector("#smp_" + a.id).value), f = parseNum(sh.querySelector("#smf_" + a.id).value); m[a.id] = { p: isNaN(p) ? 0 : p, fix: isNaN(f) ? 0 : f }; }); return m; };
    const tot = () => { const s = r2(Object.values(leggi()).reduce((x, v) => x + v.p, 0)); const el = sh.querySelector("#smTot"); el.textContent = "Totale " + String(s).replace(".", ",") + "%" + (s === 100 ? "" : " (dovrebbe essere 100%)"); el.className = "small " + (s === 100 ? "pos" : "neg"); };
    sh.addEventListener("input", tot); tot();
    sh.querySelector("#smSave").addEventListener("click", () => { S.imp["smist_mese_" + ym] = serSmist(leggi()); persist(); closeModal(); render(); toast("Percentuali di " + MESI[mo - 1] + " salvate"); });
    const r = sh.querySelector("#smReset"); if (r) r.addEventListener("click", () => { S.imp["smist_mese_" + ym] = ""; persist(); closeModal(); render(); toast(MESI[mo - 1] + ": tornano le percentuali standard"); });
  });
}

/* ===== Anno da analizzare e anno nuovo ===== */
function anniDisponibili() {
  const s = new Set(years()); s.add(annoPredefinito());
  Object.keys(S.imp).forEach(k => { const m = /^(?:obiettivi|riporto_iniziale|imposte_accantonate_inizio|obiettivo_patrimonio)_(\d{4})$/.exec(k) || /^smist_dal_(\d{4})-01$/.exec(k); if (m && S.imp[k] !== "") s.add(+m[1]); });
  S.patRows.forEach(v => s.add(+v.anno));
  return [...s].sort();
}
function annoHTML() {
  const ap = annoPredefinito(); const anni = anniDisponibili(); const nuovo = Math.max(...anni) + 1;
  return `<section class="card"><h2>Anno da analizzare</h2>
    <div class="row" style="flex-wrap:nowrap"><select id="annoPred" data-k="annoPred" aria-label="Anno da analizzare" style="flex:1;font-family:var(--font-display);font-size:20px;font-weight:700">${anni.map(x => `<option ${x === ap ? "selected" : ""}>${x}</option>`).join("")}</select>
    <button class="pri" data-act="creaanno" style="flex:none">+ Crea il ${nuovo}</button></div>
    <div class="small muted">L'anno scelto si apre in Movimenti, Mese, Anno, Smistamento, Obiettivi, Imposte e Patrimonio. Ogni anno ha le sue percentuali di smistamento e i suoi obiettivi, e riparte da zero.</div></section>`;
}
function copiaPatrimonio(y) {
  const prev = patFor(y - 1); if (patFor(y).voci.length || !prev.voci.length) return;
  prev.voci.forEach(v => S.patRows.push({ anno: y, id: uid(), n: v.n, t: v.t, ini: (v.fin != null && v.fin !== "") ? v.fin : v.ini, fin: null }));
  if (prev.obiettivo && impNum("obiettivo_patrimonio_" + y) == null) S.imp["obiettivo_patrimonio_" + y] = String(prev.obiettivo);
}
function creaAnno() {
  const n = Math.max(...anniDisponibili()) + 1; const p = n - 1;
  confirmBox(`Creo il ${n}? Copio dal ${p} le percentuali di smistamento e gli obiettivi di spesa (poi li puoi cambiare), creo le voci del patrimonio partendo dai valori di fine ${p}, metto a 0 il bilancio di partenza e le imposte già accantonate, e il saldo previsto di ${esc(nomeAvanzi())} a fine ${p} diventa quello di inizio ${n}. Il ${n} diventa l'anno da analizzare.`, "Crea il " + n, () => {
    if (!versioniSmist().length) S.imp["smist_dal_" + firstYear() + "-01"] = serSmist(smistConti());
    if (!S.imp["smist_dal_" + n + "-01"]) S.imp["smist_dal_" + n + "-01"] = serSmist(smistStd(p + "-12"));
    if (!S.imp["obiettivi_" + n]) S.imp["obiettivi_" + n] = serObj(objFor(p));
    if (S.imp["riporto_iniziale_" + n] == null) S.imp["riporto_iniziale_" + n] = "0";
    if (S.imp["imposte_accantonate_inizio_" + n] == null) S.imp["imposte_accantonate_inizio_" + n] = "0";
    if (S.imp["prepagata_inizio_" + n] == null) { const bp = budgetYear(p).filter(Boolean).pop(); S.imp["prepagata_inizio_" + n] = String(r2(bp ? bp.prep : prepIni(p))); }
    copiaPatrimonio(n);
    S.imp.anno_predefinito = String(n); UI.y = n; UI.mo = 1;
    persist(); render(); toast("Creato il " + n);
  });
}
function subRic() {
  const nextOf = r => { const t = todayISO(); let [y, m] = r.from.split("-").map(Number); let g = 0; while (g++ < 600) { const ym = y + "-" + pad(m); if (r.to && ym > r.to) return null; const d = ym + "-01"; if (d > t) return d; m += +r.freq || 1; while (m > 12) { m -= 12; y++; } } return null; };
  const isPac = r => grpOf(r.c) === "inv"; const spese = S.ric.filter(r => !isPac(r)), pac = S.ric.filter(isPac);
  const costo = L => L.filter(nextOf).reduce((s, r) => s + r.a / (+r.freq || 1), 0);
  const riga = r => { const n = nextOf(r); return `<div class="item" data-act="ricedit" data-id="${r.id}" role="button" tabindex="0"><div class="t"><span class="emo">${catEmo(r.c)}</span> ${esc(r.t)}</div><div class="a">${eur(r.a)}</div><div class="m">${esc(catName(r.c))} · ${FREQ[r.freq]} · dal ${r.from.split("-").reverse().join("/")}${r.to ? " al " + r.to.split("-").reverse().join("/") : ""} · ${n ? "prossima " + fmtShort(n) : "terminata"}</div></div>`; };
  const auto = S.movs.filter(m => m.o === "investimento");
  return `${auto.length ? `<section class="banner warn"><div><b>${auto.length === 1 ? "C'è 1 movimento di investimento inserito" : "Ci sono " + auto.length + " movimenti di investimento inseriti"} dallo smistamento</b> (${eur(auto.reduce((s, m) => s + m.a, 0))}) con la versione precedente dell'app. Ora contano solo i soldi investiti davvero: se aggiungi i PAC, eliminali per non contarli due volte.</div><div><button data-act="invautodel">Elimina i movimenti automatici</button></div></section>` : ""}
  <section class="card"><h2>Piani di accumulo (PAC)</h2>
    <div class="small muted">L'investimento viene inserito da solo il primo giorno del mese. Conta come investito, non come spesa.</div>
    ${pac.length ? `<div class="banner"><div>Investi in media <b class="num">${eur(costo(pac))}</b> al mese, <b class="num">${eur(costo(pac) * 12)}</b> all'anno.</div></div>` : ""}
    <div class="list">${pac.map(riga).join("") || `<div class="muted small">Nessun PAC.</div>`}</div>
    <button class="pri" data-act="pacnew">+ Nuovo PAC</button></section>
  <section class="card"><h2>Spese ricorrenti</h2>
    <div class="small muted">Vengono inserite da sole il primo giorno del mese, così compaiono come prime spese del mese. Puoi correggerle o eliminarle dall'elenco movimenti.</div>
    <div class="banner"><div>Costo medio delle ricorrenti: <b class="num">${eur(costo(spese))}</b> al mese, <b class="num">${eur(costo(spese) * 12)}</b> all'anno.</div></div>
    <div class="list">${spese.map(riga).join("") || `<div class="muted small">Nessuna spesa ricorrente.</div>`}</div>
    <button class="pri" data-act="ricedit" data-id="">+ Nuova spesa ricorrente</button></section>`;
}
function subTax() {
  const y = UI.y; const F = taxFund(y); const tp = taxP();
  return `<section class="card"><h2>Imposte e contributi ${y}</h2>
    <div class="small muted">Lo stipendio fisso è lordo: ogni mese accantoni il ${Math.round(tp * 100)}% sul conto imposte (${esc((taxAcc() || { n: "conto imposte" }).n)}), sullo stipendio fisso e sulle entrate extra tassate del mese prima (a dicembre anche su quelle di dicembre) (non sulle entrate non tassate: quali sono lo scegli in Altro, Categorie). I versamenti sono le spese con categoria "Imposte e contributi versati".</div>
    <label for="taxIni">Soldi già accantonati per imposte e contributi a inizio anno<input id="taxIni" inputmode="decimal" value="${impNum("imposte_accantonate_inizio_" + y) ?? ""}" placeholder="0" data-k="taxIni"></label>
    <div class="tiles"><div class="tile"><span>Accantonato nell'anno</span><b>${eur0(F.acc)}</b></div><div class="tile"><span>Versato nell'anno</span><b>${eur0(F.vers)}</b></div><div class="tile"><span>Fondo imposte oggi</span><b class="${F.saldo < 0 ? "neg" : ""}">${eur0(F.saldo)}</b></div></div>
    <div class="tblwrap"><table><thead><tr><th>Mese</th><th class="n">Accantonato</th><th class="n">Versato</th><th class="n">Fondo</th></tr></thead><tbody>
      <tr><td class="muted">Inizio anno</td><td></td><td></td><td class="n">${eur(taxIni(y))}</td></tr>
      ${F.rows.map(r => `<tr class="click" data-act="catdet" data-c="tasse" data-y="${y}" data-mo="${r.mo}"><td>${MESI[r.mo - 1]}</td><td class="n">${eur(r.acc)}</td><td class="n">${r.vers ? eur(r.vers) : ""}</td><td class="n ${r.saldo < 0 ? "neg" : ""}">${eur(r.saldo)}</td></tr>`).join("")}
    </tbody></table></div>
    <div class="small muted">Il fondo è una stima: confrontalo ogni tanto con il saldo reale del conto imposte.</div></section>`;
}
/* Aggiunge una o più voci (una per riga); prima rilegge il foglio, così non ripete quelle che ci sono già */
async function aggiungiVoci(b) {
  const y = UI.y, tipo = document.getElementById("patNewT").value;
  const nomi = document.getElementById("patNewN").value.split("\n").map(x => x.trim()).filter(Boolean);
  if (!nomi.length) { toast("Scrivi il nome della voce"); return; }
  b.disabled = true; b.textContent = "Aggiungo...";
  await invia(); await aggiornaDalFoglio();
  const uguale = (p, q) => p.toLowerCase() === q.toLowerCase(); let nuove = 0;
  for (const n of nomi) if (!S.patRows.some(v => +v.anno === y && uguale(v.n, n))) { S.patRows.push({ anno: y, id: uid(), n, t: tipo, ini: 0, fin: null }); nuove++; }
  if (nuove) persist();
  render(); const c = nomi.length - nuove;
  toast((nuove ? (nuove === 1 ? "Aggiunta 1 voce" : "Aggiunte " + nuove + " voci") : "Nessuna voce aggiunta") + (c ? ": " + c + (c === 1 ? " c'era già" : " c'erano già") : ""));
}
function subPat() {
  const y = UI.y;
  const yPick = `<section class="card"><div class="row between"><button data-act="yprev" aria-label="Anno precedente">‹</button><h2>Patrimonio ${y}</h2><button data-act="ynext" aria-label="Anno successivo">›</button></div></section>`;
  if (!patFor(y).voci.length) {
    const prev = patFor(y - 1);
    return yPick + `<section class="card"><h2>Nessuna voce per il ${y}</h2>
      <div class="small muted">${prev.voci.length ? `Posso creare le voci del ${y} copiando quelle del ${y - 1}: il valore di fine ${y - 1} diventa l'inizio del ${y} (dove la fine anno non è compilata uso l'inizio anno). Anche l'obiettivo viene copiato, poi puoi cambiarlo.` : "Non ci sono voci nemmeno per l'anno prima."}</div>
      ${prev.voci.length ? `<button class="pri" data-act="patnewyear">Crea le voci del ${y}</button>` : `<button data-act="patadd0">+ Aggiungi la prima voce</button>`}</section>`;
  }
  const { P, I, F, hasFin, Y, tp, tasseStim, spCons, stima, att, pr, n, Bauto, Aatt, C, liq, net } = patStima(y);
  // Stima automatica: durante l'anno arriva fino a oggi, ad anno chiuso è la stima di fine anno
  const nomeStima = y < new Date().getFullYear() ? "Stima di fine anno" : "Stima a oggi"; const diff = F.net - stima;
  const prCol = pr >= 100 ? "var(--s-ok)" : pr >= 60 ? "var(--s-bene)" : pr >= 30 ? "var(--s-att)" : "var(--s-lim)";
  const idx = [
    ["Cash flow mensile", "Entrate meno uscite correnti (spese e imposte accantonate)", eur0(Aatt + Bauto - C)],
    ["Libertà finanziaria", "Entrate automatiche (royalties) meno uscite correnti", eur0(Bauto - C)],
    ["Libertà finanziaria %", "Quanto delle uscite coprono le entrate automatiche", (C > 0 ? (Bauto / C * 100).toFixed(1) : "0") + "%"],
    ["Capacità di risparmio", "Parte delle entrate che non spendi", ((1 - C / Math.max(1, Aatt + Bauto)) * 100).toFixed(1) + "%"],
    ["Liquidità immediata", "Quanti mesi vivi con la liquidità senza lavorare", C - Bauto > 0 ? (liq / (C - Bauto)).toFixed(1) + " mesi (" + Math.round(liq / (C - Bauto) * 4.33) + " settimane)" : "-"],
    ["Liquidità generale", "Mesi coperti dall'intero patrimonio netto", C - Bauto > 0 ? (net / (C - Bauto)).toFixed(1) + " mesi" : "-"]
  ];
  let tbl = "";
  for (const lato of ["att", "pas", "info"]) {
    if (lato === "info") {
      tbl += `<tr class="tot"><td style="white-space:normal">Patrimonio netto${hasFin ? " effettivo" : ""}</td><td class="n">${eur0(I.net)}</td><td class="n">${hasFin ? eur0(F.net) : ""}</td><td class="n">${hasFin ? eur0(F.net - I.net) : ""}</td></tr>`;
      tbl += `<tr><td class="muted" style="white-space:normal">${nomeStima} (automatica)</td><td></td><td class="n">${eur0(stima)}</td><td class="n">${eur0(stima - I.net)}</td></tr>`;
      if (hasFin) tbl += `<tr><td class="muted" style="white-space:normal">Differenza: effettivo meno stima</td><td></td><td class="n ${sgn(diff)}">${eur0(diff)}</td><td></td></tr>`;
      if (!P.voci.some(v => v.t === "dest")) continue;
    }
    tbl += `<tr class="g"><td>${lato === "att" ? "Attività" : lato === "pas" ? "Passività" : `Soldi già destinati ad altro<div class="tiny muted" style="font-weight:400;white-space:normal">Solo promemoria: non contano nel patrimonio</div>`}</td><td class="n">Inizio anno</td><td class="n">Fine anno</td><td class="n">Variazione</td></tr>`;
    for (const tp2 of PAT_TIPI.filter(x => x.lato === lato)) {
      for (const v of P.voci.filter(v => v.t === tp2.id)) {
        const d = (v.fin != null && v.fin !== "") ? v.fin - v.ini : null;
        tbl += `<tr><td><div class="patvoce"><button class="ghost danger" data-act="patdel" data-id="${v.id}" aria-label="Elimina ${esc(v.n)}">✕</button><textarea rows="1" data-pat="${v.id}" data-k="n" aria-label="Voce">${esc(v.n)}</textarea></div></td><td class="n"><input style="width:86px;text-align:right" inputmode="decimal" value="${v.ini ?? ""}" data-pat="${v.id}" data-k="ini" aria-label="Inizio anno" ${patDeriva(v) ? `disabled title="Deriva dalla fine del ${y - 1}"` : ""}></td><td class="n"><input style="width:86px;text-align:right" inputmode="decimal" value="${v.fin ?? ""}" data-pat="${v.id}" data-k="fin" aria-label="Fine anno"></td><td class="n ${d < 0 ? "neg" : d > 0 ? "pos" : ""}">${d == null ? "" : eur0(d)}</td></tr>`;
      }
      const conFin = lato === "info" ? P.voci.some(v => v.t === "dest" && v.fin != null && v.fin !== "") : hasFin;
      tbl += `<tr><td class="muted">Totale ${lato === "info" ? "già destinati" : esc(tp2.n)}</td><td class="n">${eur0(I[tp2.id])}</td><td class="n">${conFin ? eur0(F[tp2.id]) : ""}</td><td class="n">${conFin ? eur0(F[tp2.id] - I[tp2.id]) : ""}</td></tr>`;
    }
  }
  return yPick + `<section class="card"><h2>Obiettivo patrimonio ${y}</h2>
      <div class="tiles"><div class="tile"><span>Inizio anno</span><b>${eur0(I.net)}</b></div><div class="tile"><span>${nomeStima} (automatica)</span><b>${eur0(stima)}</b></div><div class="tile"><span>Fine anno effettivo</span>${hasFin ? `<b>${eur0(F.net)}</b><span class="det ${sgn(diff)}">${diff > 0 ? "+" : ""}${eur0(diff)} rispetto alla stima</span>` : '<b class="muted">-</b><span class="det">Scrivi i saldi nella tabella sotto</span>'}</div><div class="tile"><span>Obiettivo</span><b>${eur0(P.obiettivo)}</b></div></div>
      ${barCol(pr, prCol, null, 14)}
      <div class="small">${Math.round(pr)}% del percorso tra inizio anno e obiettivo. Mancano <b class="num">${eur0(Math.max(0, P.obiettivo - att))}</b>.</div>
      ${`<div class="small muted">Stima = patrimonio di inizio anno + entrate lorde (${eur0(Y.ent)}) meno spese necessarie, extra e straordinarie (${eur0(spCons)}) meno imposte accantonate al ${Math.round(tp * 100)}% sulle entrate tassate (${eur0(tasseStim)}). Investimenti e oro restano nel patrimonio. Il fine anno effettivo è la somma dei saldi che scrivi tu: appena c'è, vale quello, ed è il punto di partenza del ${y + 1}.</div>`}
      <label for="patObj">Obiettivo di fine anno<input id="patObj" inputmode="decimal" value="${P.obiettivo}" data-k="patObj"></label>
    </section>
    <section class="card"><h2>Indici finanziari</h2><div class="small muted">Medie mensili di ${y} (${n} mesi), liquidità ${hasFin ? "di fine" : "di inizio"} anno.</div>
      <div class="tblwrap"><table><tbody>${idx.map(i => `<tr><td><b>${i[0]}</b><div class="tiny muted" style="white-space:normal">${i[1]}</div></td><td class="n"><b>${i[2]}</b></td></tr>`).join("")}</tbody></table></div></section>
    <section class="card"><h2>Stato patrimoniale</h2><div class="small muted">Compili tu i saldi al 1° gennaio e al 31 dicembre. Scorri la tabella a destra per la colonna di fine anno.</div>
      ${patChiuso(y - 1) ? `<div class="banner small"><div>L'inizio ${y} deriva da solo dalla <b>fine ${y - 1}</b>: per cambiarlo, modifica i saldi di fine ${y - 1}.</div></div>` : ""}
      ${hasFin && P.voci.some(v => v.t !== "dest" && !finPieno(v) && +v.ini) ? `<div class="banner warn small"><div>Queste voci non hanno la fine anno e contano come 0: <b>${esc(P.voci.filter(v => v.t !== "dest" && !finPieno(v) && +v.ini).map(v => v.n).join(", "))}</b>. Scrivi il saldo (o 0, se è giusto).</div></div>` : ""}
      <div class="tblwrap"><table class="pattab"><tbody>${tbl}</tbody></table></div>
      <h3>Aggiungi voci</h3>
      <label for="patNewN">Nome (per aggiungerne più di una, una per riga)<textarea id="patNewN" rows="3" placeholder="es. Conto deposito"></textarea></label>
      <div class="row"><select id="patNewT" aria-label="Tipo di voce">${PAT_TIPI.map(t => `<option value="${t.id}">${esc(t.n)}</option>`).join("")}</select><button class="pri" data-act="patadd">+ Aggiungi</button></div>
    </section>`;
}
function subCred() {
  // Anno della data del credito; "" = tutti gli anni. Si parte da tutti, così i crediti vecchi ancora aperti non si dimenticano
  const T = allCred(), annoDi = c => String(c.d || "").slice(0, 4), sel = UI.credY || "";
  const anni = [...new Set(T.map(annoDi).filter(Boolean).concat(String(new Date().getFullYear()), sel || []))].sort().reverse();
  const L = sel ? T.filter(c => annoDi(c) === sel) : T; const open = L.filter(c => !c.ok);
  const aperti = (y, tipo) => T.filter(c => !c.ok && c.tipo === tipo && (!y || annoDi(c) === y)).reduce((s, c) => s + c.a, 0);
  const altri = sel ? T.filter(c => !c.ok && annoDi(c) !== sel).length : 0;
  const righe = anni.map(y => [y, aperti(y, "credito"), aperti(y, "debito")]).filter(r => r[1] || r[2]);
  const per = {}; open.forEach(c => { const k = c.chi + "|" + c.tipo; per[k] = (per[k] || 0) + c.a; });
  const totC = open.filter(c => c.tipo === "credito").reduce((s, c) => s + c.a, 0), totD = open.filter(c => c.tipo === "debito").reduce((s, c) => s + c.a, 0);
  const li = c => `<div class="item" style="cursor:default"><div class="t">${esc(c.chi)} <span class="tiny muted">· ${esc(c.mot)}</span></div><div class="a ${c.tipo === "credito" ? "pos" : "neg"}">${eur(c.a)}</div><div class="m">${fmtShort(c.d)} · ${c.src === "mov" ? "da spesa divisa" : "inserito a mano"} <button class="ghost" data-act="credok" data-id="${c.id}">${c.ok ? "Riapri" : "Segna come saldato"}</button>${c.src === "man" ? `<button class="ghost danger" data-act="creddel" data-id="${c.id}">Elimina</button>` : ""}</div></div>`;
  return `<section class="card"><label for="credY">Anno<select id="credY" data-k="credY"><option value="">Tutti gli anni</option>${anni.map(y => `<option ${y === sel ? "selected" : ""}>${y}</option>`).join("")}</select></label>
    ${altri ? `<div class="small muted">Negli altri anni ${altri === 1 ? "c'è ancora 1 voce aperta" : "ci sono ancora " + altri + " voci aperte"}.</div>` : ""}</section>
  <div class="tiles"><div class="tile"><span>Mi devono ${sel || "(totale)"}</span><b class="pos">${eur(totC)}</b></div><div class="tile"><span>Devo io ${sel || "(totale)"}</span><b class="neg">${eur(totD)}</b></div></div>
  ${!sel && righe.length > 1 ? `<section class="card"><h2>Anno per anno</h2><div class="tblwrap"><table><thead><tr><th>Anno</th><th class="n">Mi devono</th><th class="n">Devo io</th></tr></thead><tbody>${righe.map(r => `<tr class="click" data-act="credanno" data-v="${r[0]}"><td>${r[0]}</td><td class="n pos">${r[1] ? eur(r[1]) : ""}</td><td class="n neg">${r[2] ? eur(r[2]) : ""}</td></tr>`).join("")}<tr class="tot"><td>Totale</td><td class="n">${eur(totC)}</td><td class="n">${eur(totD)}</td></tr></tbody></table></div></section>` : ""}
  <section class="card"><h2>Per persona</h2>${Object.keys(per).length ? `<div class="tblwrap"><table><tbody>${Object.entries(per).map(([k, v]) => { const [chi, t] = k.split("|"); return `<tr><td>${esc(chi)}</td><td>${t === "credito" ? "mi deve" : "gli devo"}</td><td class="n ${t === "credito" ? "pos" : "neg"}">${eur(v)}</td></tr>`; }).join("")}</tbody></table></div>` : `<div class="muted small">Tutto saldato.</div>`}</section>
  <section class="card"><h2>Aperti</h2><div class="list">${open.map(li).join("") || `<div class="muted small">Nessuno.</div>`}</div></section>
  <section class="card"><h2>Aggiungi a mano</h2>
    <div class="seg"><button type="button" data-act="crt" data-v="credito" class="${(UI.crt || "credito") === "credito" ? "on" : ""}">Mi devono</button><button type="button" data-act="crt" data-v="debito" class="${UI.crt === "debito" ? "on" : ""}">Devo io</button></div>
    <div class="grid2"><label for="crChi">Persona<input id="crChi"></label><label for="crA">Importo<input id="crA" inputmode="decimal"></label></div>
    <div class="grid2"><label for="crMot">Motivo<input id="crMot"></label><label for="crD">Data<input id="crD" type="date" value="${todayISO()}"></label></div><div id="crErr" class="small neg"></div>
    <button class="pri" data-act="credadd">Aggiungi</button></section>
  ${L.filter(c => c.ok).length ? `<section class="card"><h2>Saldati</h2><div class="list">${L.filter(c => c.ok).map(li).join("")}</div></section>` : ""}`;
}
function subCarb() {
  const y = new Date().getFullYear(); const F = fuelStats(y); const fmtL = x => x.toLocaleString("it-IT", { maximumFractionDigits: 1 });
  return `<div class="tiles"><div class="tile"><span>Carburante ${y}</span><b>${eur0(F.tot)}</b></div><div class="tile"><span>Costo al km</span><b>${F.eKm ? eur(F.eKm, 3) : "-"}</b></div><div class="tile"><span>Km al litro (benzina + GPL)</span><b>${F.kml ? fmtL(F.kml) : "-"}</b></div></div>
  <section class="card"><h2>Benzina e GPL ${legBtn(`Prezzo al litro calcolato solo sui rifornimenti con i litri inseriti. I km al litro e il costo al km servono almeno due letture del contachilometri: l'app te le chiede ogni 3 mesi. Con l'auto bifuel i km al litro mescolano benzina e GPL, per questo è più utile il costo al km.`)}</h2>
    <div class="tblwrap"><table><thead><tr><th></th><th class="n">Spesa</th><th class="n">Litri</th><th class="n">Prezzo al litro</th><th class="n">Rifornimenti</th></tr></thead><tbody>
    ${[["benzina", "Benzina"], ["gpl", "GPL"]].map(([k, n]) => `<tr><td>${n}</td><td class="n">${eur0(F.per[k].tot)}</td><td class="n">${fmtL(F.per[k].lit)}</td><td class="n">${F.per[k].prezzo ? eur(F.per[k].prezzo, 3) : "-"}</td><td class="n">${F.per[k].n}</td></tr>`).join("")}
    </tbody></table></div></section>
  <section class="card"><h2>Letture contachilometri</h2>
    <div class="tblwrap"><table><thead><tr><th>Data</th><th class="n">Km</th><th>Nota</th><th></th></tr></thead><tbody>${F.km.map(k => `<tr><td>${fmtShort(k.d)}</td><td class="n">${k.km.toLocaleString("it-IT")}</td><td>${esc(k.n || "")}</td><td><button class="ghost danger" data-act="kmdel" data-i="${S.km.indexOf(k)}">Elimina</button></td></tr>`).join("")}</tbody></table></div>
    <div class="grid2"><label for="kmD">Data<input id="kmD" type="date" value="${todayISO()}"></label><label for="kmV">Km<input id="kmV" inputmode="numeric"></label></div>
    <button class="pri" data-act="kmadd">Aggiungi lettura</button></section>`;
}
function subCat() {
  return GROUPS.filter(g => g.id !== "cre").map(g => `<section class="card"><h2>${esc(g.n)}</h2>
    ${g.id === "ent" ? `<div class="small muted">Spunta "tassata" sulle entrate su cui si accantonano le imposte (${taxAcc() ? taxAcc().p : 0}%). Sulle altre non si accantona nulla.</div>` : ""}
    ${g.id === "esc" ? `<div class="small muted">Le spese con questa categoria restano nell'elenco movimenti ma non entrano in budget, tabelle e grafici.</div>` : ""}
    ${catsOf(g.id).map(c => { const n = S.movs.filter(m => m.c === c.id).length; return `<div class="row" style="flex-wrap:nowrap"><input value="${esc(c.e)}" data-cat="${c.id}" data-k="e" aria-label="Emoji" style="width:52px;text-align:center;padding:6px"><input type="color" value="${c.col}" data-cat="${c.id}" data-k="col" aria-label="Colore" style="width:44px;padding:2px;flex:none"><input value="${esc(c.n)}" data-cat="${c.id}" data-k="n" aria-label="Nome categoria" style="flex:1;min-width:0"><span class="tiny muted" style="width:46px;flex:none">${n} mov.</span>${g.id === "ent" ? `<label class="chk tiny" style="flex:none;gap:4px"><input type="checkbox" data-tax="${c.id}" ${isTassata(c.id) ? "checked" : ""} aria-label="${esc(c.n)} tassata">tassata</label>` : ""}${c.id === "noconta" ? "" : `<button class="ghost danger" data-act="catdel" data-id="${c.id}" aria-label="Elimina ${esc(c.n)}">✕</button>`}</div>`; }).join("")}
    ${g.id === "esc" ? "" : `<button data-act="catadd" data-g="${g.id}" style="align-self:flex-start">+ Nuova categoria</button>`}</section>`).join("");
}
function subDati() {
  const lordo = LORDO(); const cfg = leggiCfg() || {}; const n = codaLunghezza();
  return `  <section class="card"><h2>Stipendio lordo o netto</h2>
    <label class="chk"><input type="radio" name="lordo" data-k="lordo" value="1" ${lordo ? "checked" : ""}>Mostra le entrate lorde e indica le imposte accantonate</label>
    <label class="chk"><input type="radio" name="lordo" data-k="lordo" value="0" ${!lordo ? "checked" : ""}>Mostra solo le entrate nette (tolto il ${Math.round(taxP() * 100)}%) e nascondi le imposte</label>
    <div class="small muted">Vale per la tabella della schermata Mese. Nella schermata Anno vedi sempre entrate lorde, tasse e nette.</div></section>
  <section class="card"><h2>Collegamento al Google Foglio</h2>
    <div class="kv small"><span>Ponte</span><b style="font-weight:400;overflow-wrap:anywhere">${esc(mascheraUrl(cfg.url || ""))}</b><span>Ultimo aggiornamento dal foglio</span><b style="font-weight:400">${S.agg ? new Date(S.agg).toLocaleString("it-IT") : "mai"}</b><span>Modifiche in attesa di invio</span><b>${n}</b></div>
    <div class="row"><button data-act="refresh">Aggiorna dal foglio</button>${n ? `<button data-act="retry">Riprova invio</button>` : ""}</div>
    ${ultimoErrore() ? `<div class="banner warn small">Ultimo errore: ${esc(ultimoErrore())}</div>${n ? `<button class="ghost danger" data-act="dropq" style="align-self:flex-start">Scarta le modifiche in attesa</button>` : ""}` : ""}
    <button class="danger" data-act="unlink" style="align-self:flex-start">Scollega questo dispositivo</button>
    <div class="small muted">Scollegando, da questo dispositivo vengono cancellati indirizzo, chiave e copia dei dati. Il Google Foglio non viene toccato.</div></section>
  <section class="card"><h2>Copia dei dati</h2><div class="small muted">Copia tutti i movimenti in formato tabella (incollabile in Excel o Google Fogli). Per una copia di sicurezza completa usa il Google Foglio: File, Crea una copia.</div><button data-act="copycsv">Copia movimenti</button></section>
  <div class="tiny muted" style="text-align:center">Le mie spese · versione ${VERSIONE_APP}</div>`;
}

/* ===== Primo avvio: collegamento al Google Foglio ===== */
function viewCollega() {
  return `<section class="card"><h2>Collega i tuoi dati</h2>
    <div class="small muted">I dati stanno nel tuo Google Foglio "App spese Denis". Inserisci l'indirizzo dell'App web del ponte (finisce con /exec) e la chiave segreta. Restano salvati solo su questo dispositivo.</div>
    <label for="cUrl">Indirizzo dell'App web<input id="cUrl" inputmode="url" autocomplete="off" placeholder="https://script.google.com/macros/s/.../exec"></label>
    <label for="cKey">Chiave segreta<input id="cKey" type="password" autocomplete="off" placeholder="64 caratteri"></label>
    <div id="cErr" class="small neg" aria-live="polite"></div>
    <button class="pri wide" data-act="clink">Prova collegamento</button></section>`;
}

/* ===== Grafici ===== */
const barLabels = {
  id: "barLabels",
  afterDatasetsDraw(ch, args, opts) {
    const { ctx } = ch; const ds = ch.data.datasets[0]; const meta = ch.getDatasetMeta(0); const tot = opts.total || 1;
    ctx.save(); ctx.font = "600 12px " + cssVar("--font-body"); ctx.textBaseline = "middle";
    meta.data.forEach((bar, i) => {
      const v = ds.data[i]; const txt = eur0(v) + " · " + Math.round(v / tot * 100) + "%";
      const w = ctx.measureText(txt).width; const inside = bar.x - bar.base > w + 12;
      ctx.fillStyle = inside ? "#ffffff" : cssVar("--ink"); ctx.textAlign = inside ? "right" : "left";
      ctx.fillText(txt, inside ? bar.x - 6 : bar.x + 6, bar.y);
    });
    ctx.restore();
  }
};
function catBarChart(el, items, y, mo) {
  const ink = cssVar("--ink"), line = cssVar("--line");
  const tot = items.reduce((s, i) => s + i.v, 0); const max = items.length ? items[0].v : 1;
  el.parentElement.style.height = Math.max(160, items.length * 30 + 40) + "px";
  return new Chart(el, {
    type: "bar", data: { labels: items.map(i => i.e + " " + i.n), datasets: [{ data: items.map(i => r2(i.v)), backgroundColor: items.map(i => i.col), borderRadius: 5 }] },
    plugins: [barLabels],
    options: {
      indexAxis: "y", maintainAspectRatio: false, layout: { padding: { right: 8 } },
      onClick: (e, els) => { if (els.length) openCatDetail(items[els[0].index].id, y, mo); },
      onHover: (e, els) => { e.native.target.style.cursor = els.length ? "pointer" : "default"; },
      plugins: { legend: { display: false }, barLabels: { total: tot }, tooltip: { callbacks: { label: c => eur(c.raw) + " (" + Math.round(c.raw / tot * 100) + "%)" } } },
      scales: { x: { display: false, max: max * 1.45, grid: { display: false } }, y: { grid: { display: false }, ticks: { color: ink } } }
    }
  });
}
function catItems(A) {
  const items = S.cats.filter(c => c.g === "nec" || c.g === "ext").map(c => ({ id: c.id, e: c.e, n: c.n, v: catAmt(A, c.id, UI.inclS), col: c.col })).filter(x => x.v > 0);
  const nc = catAmt(A, "__nc", UI.inclS); if (nc) items.push({ id: "__nc", e: "❓", n: "Senza categoria", v: nc, col: "#adb5bd" });
  return items.sort((a, b) => b.v - a.v);
}
function afterRender() {
  if (UI.tab === "ins") bindForm(document.getElementById("insbox"), UI.form, "i_", () => { UI.form = newForm(); render(); });
  if (!window.Chart) return;
  const muted = cssVar("--muted"), line = cssVar("--line");
  Chart.defaults.color = muted; Chart.defaults.font.family = cssVar("--font-body"); Chart.defaults.borderColor = line;
  if (UI.tab === "mese") {
    const el = document.getElementById("chMonth"); if (el) charts.push(catBarChart(el, catItems(monthAgg(UI.y, UI.mo)), UI.y, UI.mo));
  }
  if (UI.tab === "anno") {
    const el = document.getElementById("chYear"); if (!el) return; // il grafico c'è solo nella sezione Analisi spese
    const Y = yearAgg(UI.y);
    const lastM = Y.months.reduce((l, a, i) => a.n ? i : l, -1);
    const cut = (arr) => arr.map((x, i) => i <= lastM ? x : null);
    const ds = [
      { type: "bar", label: "Necessarie", data: cut(Y.months.map(a => r2(a.nec))), backgroundColor: COL.nec, stack: "s", borderRadius: 3 },
      { type: "bar", label: "Extra", data: cut(Y.months.map(a => r2(a.ext + a.nc))), backgroundColor: COL.ext, stack: "s", borderRadius: 3 }
    ];
    if (UI.inclS) ds.push({ type: "bar", label: "Straordinarie", data: cut(Y.months.map(a => r2(a.straord))), backgroundColor: COL.str, stack: "s", borderRadius: 3 });
    if (UI.showInv) ds.push({ type: "bar", label: "Investiti", data: cut(Y.months.map(a => r2(a.inv))), backgroundColor: COL.inv, stack: "s", borderRadius: 3 });
    const BY = budgetYear(UI.y);
    ds.push({ type: "line", label: "Quota spese prevista", data: cut(BY.map(b => b ? r2(b.mese) : null)), borderColor: cssVar("--ink"), backgroundColor: cssVar("--ink"), borderWidth: 2, stepped: "middle", stack: "quota", pointRadius: 0, hidden: !UI.lineQ });
    ds.push({ type: "line", label: "Entrate lorde", data: cut(Y.months.map(a => r2(a.ent))), borderColor: "#2b8a3e", backgroundColor: "#2b8a3e", stack: "lorde", tension: .3, pointRadius: 3, hidden: !UI.lineL });
    ds.push({ type: "line", label: "Entrate nette", data: cut(Y.months.map(a => r2(a.ent - a.taxAcc))), borderColor: "#69db7c", backgroundColor: "#69db7c", borderDash: [6, 4], stack: "nette", tension: .3, pointRadius: 3, hidden: !UI.lineN });
    // Il mese toccato si ricava dall'asse dei mesi (cercare la barra non funziona finché il grafico si sta ancora disegnando)
    const meseToccato = (e, ch) => { const i = Math.round(ch.scales.x.getValueForPixel(e.x)); return i >= 0 && i < 12 ? i : null; };
    charts.push(new Chart(el, { data: { labels: MESI3, datasets: ds }, options: { maintainAspectRatio: false, onClick: (e, _, ch) => { const i = meseToccato(e, ch); if (i != null) dettaglioMese(i); }, onHover: e => { e.native.target.style.cursor = "pointer"; }, plugins: { tooltip: { enabled: false } }, scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, grid: { color: line }, ticks: { callback: v => v.toLocaleString("it-IT") + "€" } } } } }));

  }
}

/* ===== Azioni ===== */
document.getElementById("view").addEventListener("click", e => {
  const b = e.target.closest("[data-act]"); if (!b) return; const a = b.dataset.act;
  if (b.closest("[data-formbox]")) return;
  if (a === "edit") openEdit(b.dataset.id);
  else if (a === "catdet") openCatDetail(b.dataset.c, +b.dataset.y, b.dataset.mo, b.dataset.s === "1");
  else if (a === "leg") { modal(`<div class="row between"><h2>Legenda</h2><button class="ghost" data-x="1">Chiudi</button></div><div class="small">${LEGS[+b.dataset.k] || ""}</div>`); }
  else if (a === "clrrng") { UI.f.from = ""; UI.f.to = ""; render(); }
  else if (a === "ysort") { UI.ySort = b.dataset.v; const sy = window.scrollY; render(); window.scrollTo(0, sy); }
  else if (a === "tog") { UI.open[b.dataset.g] = !UI.open[b.dataset.g]; const sy = window.scrollY; render(); window.scrollTo(0, sy); }
  else if (a === "gomov") { UI.f = { mo: "", c: "", q: "" }; go("mov"); }
  else if (a === "gonc") { UI.f = { mo: "", c: "__nc", q: "" }; UI.y = years()[years().length - 1]; go("mov"); }
  else if (a === "annosez") { UI.annoSez = b.dataset.v; render(); window.scrollTo(0, 0); }
  else if (a === "chx") dettaglioMese(null);
  else if (a === "pacnew") openRic("", "merc");
  else if (a === "invautodel") {
    const L = S.movs.filter(m => m.o === "investimento");
    confirmBox(`Elimino ${L.length === 1 ? "il movimento inserito" : "i " + L.length + " movimenti inseriti"} in automatico dallo smistamento (${eur(L.reduce((s, m) => s + m.a, 0))})? Gli investimenti inseriti da te restano.`, "Elimina", () => { S.movs = S.movs.filter(m => m.o !== "investimento"); persist(); render(); toast("Movimenti automatici eliminati"); });
  }
  else if (a === "creaanno") creaAnno();
  else if (a === "extradic" || a === "extradicno") {
    const y = +b.dataset.y, X = extraDicembre(y); S.imp["smist_extra_" + y] = a === "extradic" ? X.tax + ":" + X.nt : "";
    persist(); const sy = window.scrollY; render(); window.scrollTo(0, sy); toast(a === "extradic" ? "Extra di dicembre segnati come smistati" : "Annullato");
  }
  else if (a === "notetipo") { UI.noteTipo = b.dataset.v; const tx = document.getElementById("noteNew").value; render(); document.getElementById("noteNew").value = tx; }
  else if (a === "noteadd") {
    const tx = document.getElementById("noteNew").value.trim(); if (!tx) { document.getElementById("noteErr").textContent = "Scrivi il testo della nota."; return; }
    const L = noteLista(); L.push({ id: uid(), tipo: UI.noteTipo || "mod", testo: tx, data: todayISO(), fatta: false }); salvaNote(L); toast("Nota salvata");
  }
  else if (a === "notefatta") { const L = noteLista(); const n = L.find(x => x.id === b.dataset.id); if (n) { n.fatta = !n.fatta; n.fattaIl = n.fatta ? todayISO() : ""; salvaNote(L); } }
  else if (a === "noteedit") openNota(b.dataset.id);
  else if (a === "notedel") confirmBox("Elimino questa nota?", "Elimina", () => salvaNote(noteLista().filter(x => x.id !== b.dataset.id)));
  else if (a === "notecopia") {
    const M = noteLista().filter(n => !n.fatta && n.tipo === "mod").sort((x, y) => x.data < y.data ? -1 : 1);
    const txt = "Modifiche da fare all'app \"Le mie spese\":\n\n" + M.map((n, i) => (i + 1) + ". " + n.testo + " (" + fmtShort(n.data) + ")").join("\n\n");
    navigator.clipboard.writeText(txt).then(() => toast("Copiate " + M.length + " modifiche: incollale a Claude"), () => toast("Copia non riuscita in questo browser"));
  }
  else if (a === "smistmese") openSmistMese(+b.dataset.y, +b.dataset.mo);
  else if (a === "godv") { UI.f = { mo: "", c: "__dv", q: "" }; go("mov"); }
  else if (a === "retry") { invia(true); }
  else if (a === "cercaagg") { cercaAggiornamenti(b); }
  else if (a === "refresh") { aggiornaDalFoglio(true); }
  else if (a === "dropq") confirmBox("Scarto le modifiche non ancora arrivate al foglio? Dopo ricarico i dati dal foglio: quello che non era stato inviato si perde.", "Scarta", () => { svuotaCoda(); aggiornaDalFoglio(true); });
  else if (a === "unlink") confirmBox("Scollego questo dispositivo? Indirizzo, chiave e copia dei dati vengono cancellati da qui. Il Google Foglio non viene toccato." + (codaLunghezza() ? " Attenzione: ci sono " + codaLunghezza() + " modifiche non ancora inviate, che andranno perse." : ""), "Scollega", () => { scollega(); render(); });
  else if (a === "clink") collegaDispositivo();
  else if (a === "objprop") {
    const cs = S.cats.filter(c => c.g === "nec" || c.g === "ext").filter(c => propObj(c.id) > 0);
    if (!cs.length) { toast("Non ci sono ancora mesi chiusi per calcolare la media"); return; }
    confirmBox(`Imposto gli obiettivi di ${cs.length} categorie alla media mensile più 10%, arrotondata alla decina? Le categorie senza spese mantengono l'obiettivo attuale.`, "Imposta", () => { cs.forEach(c => S.obj[c.id] = propObj(c.id)); persist(); render(); toast("Obiettivi aggiornati"); });
  }
  else if (a === "patnewyear") {
    const y = UI.y; const prev = patFor(y - 1);
    prev.voci.forEach(v => S.patRows.push({ anno: y, id: uid(), n: v.n, t: v.t, ini: (v.fin != null && v.fin !== "") ? v.fin : v.ini, fin: null }));
    if (prev.obiettivo && impNum("obiettivo_patrimonio_" + y) == null) S.imp["obiettivo_patrimonio_" + y] = String(prev.obiettivo);
    persist(); render(); toast("Voci del " + y + " create");
  }
  else if (a === "patadd0") { S.patRows.push({ anno: UI.y, id: uid(), n: "Nuova voce", t: "liq", ini: 0, fin: null }); persist(); render(); }
  else if (a === "goobj") go("altro", "obj");
  else if (a === "sub2") go("altro", b.dataset.v);
  else if (a === "mprev") { UI.mo--; if (UI.mo < 1) { UI.mo = 12; UI.y--; } render(); }
  else if (a === "mnext") { UI.mo++; if (UI.mo > 12) { UI.mo = 1; UI.y++; } render(); }
  else if (a === "yprev") { UI.y--; render(); } else if (a === "ynext") { UI.y++; render(); }
  else if (a === "sub") { UI.altro = b.dataset.v || null; render(); window.scrollTo(0, 0); }
  else if (a === "kmsave" || a === "kmadd") {
    const v = parseNum((document.getElementById(a === "kmsave" ? "kmq" : "kmV") || {}).value);
    if (!(v > 0)) { toast("Scrivi i km del contachilometri"); return; }
    S.km.push({ d: a === "kmadd" ? document.getElementById("kmD").value || todayISO() : todayISO(), km: Math.round(v) }); persist(); toast("Km salvati"); render();
  }
  else if (a === "kmdel") { S.km.splice(+b.dataset.i, 1); persist(); render(); }
  else if (a === "accadd") { S.acc.push({ id: uid(), n: "Nuovo conto", p: 0, fix: 0 }); persist(); render(); }
  else if (a === "accdel") { if (S.acc.length <= 1) return; const was = S.acc.find(x => x.id === b.dataset.id); S.acc = S.acc.filter(x => x.id !== b.dataset.id); if (was && was.spesa) S.acc[0].spesa = true; persist(); render(); }
  else if (a === "ricedit") openRic(b.dataset.id);
  else if (a === "patadd") aggiungiVoci(b);
  else if (a === "patdel") {
    const v = S.patRows.find(x => x.id === b.dataset.id); if (!v) return;
    if (patDeriva(v) && +v.ini) { toast(`"${v.n}" arriva dalla fine ${v.anno - 1}: metti 0 o eliminala lì`); return; }
    confirmBox(`Elimino "${v.n}" dal patrimonio ${v.anno}? Si perdono anche i valori scritti.`, "Elimina", () => { S.patRows = S.patRows.filter(x => x !== v); persist(); const sy = window.scrollY; render(); window.scrollTo(0, sy); toast("Voce eliminata"); });
  }
  else if (a === "crt") { UI.crt = b.dataset.v; render(); }
  else if (a === "credadd") {
    const chi = document.getElementById("crChi").value.trim(), am = parseNum(document.getElementById("crA").value), mot = document.getElementById("crMot").value.trim(), d = document.getElementById("crD").value || todayISO();
    if (!chi || !(am > 0)) { document.getElementById("crErr").textContent = "Scrivi la persona e un importo maggiore di zero."; return; }
    S.cred.push({ id: uid(), tipo: UI.crt || "credito", chi, a: r2(am), mot, d, ok: false }); if (UI.credY) UI.credY = d.slice(0, 4); persist(); toast("Aggiunto"); render();
  }
  else if (a === "credanno") { UI.credY = b.dataset.v; render(); window.scrollTo(0, 0); }
  else if (a === "credok") {
    const id = b.dataset.id;
    let avviso = "";
    if (id.startsWith("mv_")) {
      const [mid, i] = id.slice(3).split("#"); const m = S.movs.find(x => x.id === mid); let ok = false;
      if (m && m.sh) { const p = m.sh.pp && m.sh.pp[+i]; if (p) { ok = p.ok = !p.ok; m.sh.ok = m.sh.pp.every(x => x.ok); } else ok = m.sh.ok = !m.sh.ok; } else if (m) ok = m.ok = !m.ok;
      // Un credito restituito non conta più come spesa nel mese in cui era stato anticipato
      if (m) avviso = (ok ? "Credito saldato: " : "Credito riaperto: ") + "cambiano i conti di " + MESI[+m.d.slice(5, 7) - 1] + " " + m.d.slice(0, 4);
    }
    else { const c = S.cred.find(x => x.id === id); if (c) c.ok = !c.ok; }
    persist(); render(); if (avviso) toast(avviso);
  }
  else if (a === "creddel") { S.cred = S.cred.filter(x => x.id !== b.dataset.id); persist(); render(); }
  else if (a === "catadd") openNewCat(b.dataset.g, () => render());
  else if (a === "catdel") {
    const id = b.dataset.id; const n = S.movs.filter(m => m.c === id).length;
    const del = () => { S.movs.forEach(m => { if (m.c === id) m.c = null; }); S.ric.forEach(r => { if (r.c === id) r.c = ""; }); S.cats = S.cats.filter(c => c.id !== id); delete S.obj[id]; persist(); render(); };
    if (n) confirmBox(`La categoria ha ${n} movimenti. Eliminandola diventano "senza categoria". Procedo?`, "Elimina", del); else del();
  }
  else if (a === "copycsv") {
    const rows = [["Data", "Descrizione", "Categoria", "Gruppo", "Importo", "Mia quota", "Straordinaria", "Litri", "Nota"]].concat(S.movs.map(m => [fmtShort(m.d), m.t, catName(m.c), gname(grpOf(m.c)), String(m.a).replace(".", ","), m.sh ? String(m.sh.mia).replace(".", ",") : "", m.s ? "sì" : "", m.l ? String(m.l).replace(".", ",") : "", m.n || ""]));
    const txt = rows.map(r => r.map(x => String(x).replace(/\t|\n/g, " ")).join("\t")).join("\n");
    navigator.clipboard.writeText(txt).then(() => toast("Copiati " + S.movs.length + " movimenti"), () => toast("Copia non riuscita in questo browser"));
  }
});
document.getElementById("view").addEventListener("keydown", e => { if (e.key === "Enter" && e.target.matches("[data-act][role=button]")) e.target.click(); });
document.getElementById("view").addEventListener("change", e => {
  const el = e.target;
  if (el.dataset.act === "inclS") { UI.inclS = el.checked; invalidate(); const sy = window.scrollY; render(); window.scrollTo(0, sy); return; }
  if (["showInv", "lineL", "lineN", "lineQ", "tS"].includes(el.dataset.act)) { UI[el.dataset.act] = el.checked; const sy = window.scrollY; render(); window.scrollTo(0, sy); return; }
  if (el.dataset.flt) { const k = el.dataset.flt; if (k === "y") UI.y = +el.value; else UI.f[k] = el.value; render(); return; }
  if (el.dataset.obj) { const v = parseNum(el.value); if (isNaN(v) || v <= 0) delete S.obj[el.dataset.obj]; else S.obj[el.dataset.obj] = v / 12; persist(); render(); return; } // si scrive l'annuale, si salva il mensile
  if (el.dataset.acc) {
    const acc = S.acc.find(x => x.id === el.dataset.acc); const k = el.dataset.k;
    if (k === "spesa") S.acc.forEach(x => x.spesa = x.id === acc.id);
    else if (k === "tasse") S.acc.forEach(x => x.tasse = x.id === acc.id);
    else if (k === "n") acc.n = el.value.trim() || acc.n; else { const v = parseNum(el.value); cambiaStandard(acc.id, k, isNaN(v) ? 0 : v); }
    persist(); render(); return;
  }
  if (el.dataset.ntr) {
    const r = ripNonTassate(); const v = parseNum(el.value); if (v > 0) r[el.dataset.ntr] = r2(v); else delete r[el.dataset.ntr];
    S.imp.ripartizione_non_tassate = Object.keys(r).filter(id => S.acc.some(a => a.id === id && !a.tasse)).map(id => id + ":" + r[id]).join(",") || "nessuna:0";
    persist(); const sy = window.scrollY; render(); window.scrollTo(0, sy); return;
  }
  if (el.dataset.tax) { const set = new Set(tassate()); if (el.checked) set.add(el.dataset.tax); else set.delete(el.dataset.tax); S.imp.categorie_tassate = [...set].join(","); persist(); render(); toast("Imposte ricalcolate"); return; }
  if (el.dataset.k === "credY") { UI.credY = el.value; render(); return; }
  if (el.dataset.k === "prepIni") { const v = parseNum(el.value); S.imp["prepagata_inizio_" + UI.y] = String(isNaN(v) ? 0 : r2(v)); persist(); render(); return; }
  if (el.dataset.flag) { const set = new Set(contiCon(el.dataset.flag)); if (el.checked) set.add(el.dataset.id); else set.delete(el.dataset.id); S.imp[el.dataset.flag] = [...set].join(","); persist(); render(); return; }
  if (el.dataset.k === "nomeAv") { S.imp.nome_conto_avanzi = el.value.trim(); persist(); render(); return; }
  if (el.dataset.k === "lordo") { S.imp.mostra_lordo = el.value === "1" ? "SI" : "NO"; persist(); render(); return; }
  if (el.dataset.k === "annoPred") { S.imp.anno_predefinito = String(el.value); UI.y = +el.value; persist(); render(); toast("Anno da analizzare: " + el.value); return; }
  if (el.dataset.k === "ripIni") { const v = parseNum(el.value); S.imp["riporto_iniziale_" + UI.y] = String(isNaN(v) ? 0 : v); persist(); render(); return; }
  if (el.dataset.k === "taxIni") { const v = parseNum(el.value); const k = "imposte_accantonate_inizio_" + UI.y; if (isNaN(v)) delete S.imp[k]; else S.imp[k] = String(v); persist(); render(); return; }
  if (el.dataset.k === "patObj") { const v = parseNum(el.value); if (v > 0) S.imp["obiettivo_patrimonio_" + UI.y] = String(v); persist(); render(); return; }
  if (el.dataset.pat) { const v = S.patRows.find(x => x.id === el.dataset.pat); const k = el.dataset.k; if (k === "n") { const nome = el.value.replace(/\s+/g, " ").trim(); if (nome) S.patRows.filter(x => x === v || (+x.anno !== +v.anno && patStessa(x, { n: el.defaultValue, t: v.t }))).forEach(x => x.n = nome); } else { const n = parseNum(el.value); v[k] = isNaN(n) ? (k === "fin" ? null : 0) : n; } persist(); render(); return; }
  if (el.dataset.cat) { const c = S.cats.find(x => x.id === el.dataset.cat); const k = el.dataset.k; if (k === "n") c.n = el.value.trim() || c.n; else if (k === "e") c.e = el.value.trim() || c.e; else c.col = el.value; persist(); render(); return; }
});
document.getElementById("view").addEventListener("input", e => { if (e.target.dataset.flt === "q") { UI.f.q = e.target.value; clearTimeout(UI.qt); UI.qt = setTimeout(() => { const pos = e.target.selectionStart; render(); const q = document.getElementById("fq"); q.focus(); try { q.setSelectionRange(pos, pos); } catch (x) { } }, 300); } });

/* ===== Finestre ===== */
function modal(html, onReady) {
  const m = document.getElementById("modal");
  m.innerHTML = `<div class="modal" data-close="1"><div class="sheet" role="dialog" aria-modal="true">${html}</div></div>`;
  m.querySelector(".modal").addEventListener("click", e => { if (e.target.dataset.close || e.target.closest("[data-x]")) closeModal(); });
  onReady && onReady(m.querySelector(".sheet"));
}
function closeModal() { document.getElementById("modal").innerHTML = ""; if (UI.tab === "ins" && UI.form) { const ib = document.getElementById("insbox"); if (ib) bindForm(ib, UI.form, "i_", () => { UI.form = newForm(); render(); }); } }
function openEdit(id) {
  const m = S.movs.find(x => x.id === id); if (!m) return;
  const F = newForm(m);
  modal(`<div class="row between"><h2>Modifica movimento</h2><button class="ghost" data-x="1">Chiudi</button></div>${m.r ? `<div class="small muted">Inserito in automatico da una spesa ricorrente.</div>` : ""}<div class="stack" data-formbox>${formHTML(F, "e_")}</div>`,
    sh => bindForm(sh, F, "e_", () => { closeModal(); render(); }));
}
function askDelete(id) {
  confirmBox("Elimino questo movimento?", "Elimina", () => { S.movs = S.movs.filter(x => x.id !== id); persist(); closeModal(); render(); toast("Movimento eliminato"); });
}
function confirmBox(msg, ok, fn) {
  const holder = document.createElement("div");
  holder.innerHTML = `<div class="modal"><div class="sheet" role="alertdialog" aria-modal="true"><div>${esc(msg)}</div><div class="grid2"><button data-no="1">Annulla</button><button class="pri" data-yes="1">${esc(ok)}</button></div></div></div>`;
  document.body.appendChild(holder);
  holder.addEventListener("click", e => { if (e.target.dataset.yes) { holder.remove(); fn(); } else if (e.target.dataset.no || e.target.classList.contains("modal")) holder.remove(); });
}
function openNewCat(g, cb) {
  const holder = document.createElement("div");
  holder.innerHTML = `<div class="modal"><div class="sheet"><h2>Nuova categoria</h2>
    <div class="grid2"><label for="ncE2">Emoji<input id="ncE2" value="${GDEF[g] ? GDEF[g].e : "🏷️"}"></label><label for="ncG">Gruppo<select id="ncG">${GROUPS.filter(x => x.id !== "cre" && x.id !== "esc").map(x => `<option value="${x.id}" ${x.id === g ? "selected" : ""}>${esc(x.n)}</option>`).join("")}</select></label></div>
    <label for="ncN">Nome<input id="ncN"></label>
    <label for="ncO">Obiettivo mensile (facoltativo)<input id="ncO" inputmode="decimal"></label>
    <div id="ncE" class="small neg"></div>
    <div class="grid2"><button data-no="1">Annulla</button><button class="pri" data-yes="1">Crea</button></div></div></div>`;
  document.body.appendChild(holder); holder.querySelector("#ncN").focus();
  holder.addEventListener("click", e => {
    if (e.target.dataset.no || e.target.classList.contains("modal")) { holder.remove(); return; }
    if (!e.target.dataset.yes) return;
    const n = holder.querySelector("#ncN").value.trim(); if (!n) { holder.querySelector("#ncE").textContent = "Scrivi il nome della categoria."; return; }
    if (S.cats.some(c => c.n.toLowerCase() === n.toLowerCase())) { holder.querySelector("#ncE").textContent = "Esiste già una categoria con questo nome."; return; }
    const id = uid(); const gg = holder.querySelector("#ncG").value;
    S.cats.push({ id, n, g: gg, e: holder.querySelector("#ncE2").value.trim() || GDEF[gg].e, col: GDEF[gg].col });
    const o = parseNum(holder.querySelector("#ncO").value); if (o > 0) S.obj[id] = o;
    persist(); holder.remove(); toast("Categoria creata"); cb && cb(id);
  });
}
function openRic(id, catIniziale) {
  const r = id ? Object.assign({}, S.ric.find(x => x.id === id)) : { id: "", t: "", c: catIniziale || "", a: "", freq: 1, from: todayISO().slice(0, 7), to: "" };
  const pac = grpOf(r.c) === "inv"; const cosa = pac ? "PAC" : "spesa ricorrente";
  modal(`<div class="row between"><h2>${id ? "Modifica" : pac ? "Nuovo" : "Nuova"} ${cosa}</h2><button class="ghost" data-x="1">Chiudi</button></div>
    <label for="rT">Descrizione<input id="rT" value="${esc(r.t)}" placeholder="${pac ? "es. PAC ETF mondo" : "es. Amazon Prime"}"></label>
    <div class="grid2"><label for="rA">Importo<input id="rA" inputmode="decimal" value="${esc(String(r.a).replace(".", ","))}"></label>
    <label for="rC">Categoria<button type="button" id="rC" class="catbtn">${r.c ? esc(catLab(r.c)) : CAT_VUOTA}</button></label></div>
    <div class="grid2"><label for="rF">Ogni quanto<select id="rF">${Object.entries(FREQ).map(([k, v]) => `<option value="${k}" ${+k === +r.freq ? "selected" : ""}>${v}</option>`).join("")}</select></label><div></div></div>
    <div class="grid2"><label for="rFrom">Dal mese<input id="rFrom" type="month" value="${r.from}"></label><label for="rTo">Fino al mese (facoltativo)<input id="rTo" type="month" value="${r.to || ""}"></label></div>
    <div class="small muted">${pac ? "L'investimento viene inserito" : "La spesa viene inserita"} il primo giorno di ogni mese previsto. Se il mese di partenza è già iniziato o passato, l'app inserisce subito anche gli arretrati.</div>
    <div id="rE" class="small neg"></div>
    <button class="pri wide" id="rSave">Salva</button>${id ? `<button class="danger wide" id="rDel">Elimina ${cosa}</button>` : ""}`, sh => {
    sh.querySelector("#rC").addEventListener("click", () => openCatPicker("spe", r.c, true, id => { r.c = id; sh.querySelector("#rC").textContent = catLab(id); }));
    sh.querySelector("#rSave").addEventListener("click", () => {
      const t = sh.querySelector("#rT").value.trim(), a = parseNum(sh.querySelector("#rA").value), c = r.c, f = +sh.querySelector("#rF").value, from = sh.querySelector("#rFrom").value, to = sh.querySelector("#rTo").value;
      const E = sh.querySelector("#rE");
      if (!t) return E.textContent = "Scrivi la descrizione."; if (!(a > 0)) return E.textContent = "Scrivi un importo maggiore di zero."; if (!c) return E.textContent = "Scegli la categoria."; if (!from) return E.textContent = "Scegli il mese di partenza."; if (to && to < from) return E.textContent = "Il mese finale viene prima di quello di partenza.";
      const obj = { id: id || uid(), t, a: r2(a), c, freq: f, from, to };
      if (id) S.ric[S.ric.findIndex(x => x.id === id)] = obj; else S.ric.push(obj);
      persist(); closeModal(); render(); // il ponte inserisce subito anche le ricorrenze arretrate
    });
    const del = sh.querySelector("#rDel"); if (del) del.addEventListener("click", () => confirmBox(pac ? "Elimino il PAC? Gli investimenti già inseriti restano nei movimenti." : "Elimino la spesa ricorrente? Le spese già inserite restano nei movimenti.", "Elimina", () => { S.ric = S.ric.filter(x => x.id !== id); persist(); closeModal(); render(); }));
  });
}
let toastT = null;
function toast(msg) { let t = document.querySelector(".toast"); if (!t) { t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); } t.textContent = msg; clearTimeout(toastT); toastT = setTimeout(() => t.remove(), 3200); }

/* ===== Avvio ===== */
function annoPredefinito() { const v = parseInt(S && S.imp.anno_predefinito, 10); return v > 2000 ? v : new Date().getFullYear(); }

/* Primo avvio: prova il collegamento e, se va, salva indirizzo e chiave su questo dispositivo */
async function collegaDispositivo() {
  const url = document.getElementById("cUrl").value.trim(), key = document.getElementById("cKey").value.trim();
  const E = document.getElementById("cErr");
  // Il secondo indirizzo ammesso serve solo per le prove sul computer (strumenti/server-locale.js --finto)
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url) && !/^http:\/\/localhost:\d+\/finto\/exec$/.test(url)) { E.textContent = "L'indirizzo deve iniziare con https://script.google.com/macros/s/ e finire con /exec."; return; }
  if (key.length < 32) { E.textContent = "La chiave è troppo corta: copiala per intero."; return; }
  E.textContent = ""; const btn = document.querySelector("[data-act=clink]"); btn.disabled = true; btn.textContent = "Collegamento in corso...";
  try {
    const dati = await chiamaPonte("tutto", {}, { url, key });
    salvaCfg({ url, key }); applicaDalFoglio(dati); STATO = "ok"; aggiornaIndicatore();
    UI.y = annoPredefinito(); UI.tab = "ins"; render(); toast("Collegato al tuo Google Foglio");
  } catch (err) {
    E.textContent = err.rete ? "Non riesco a raggiungere il ponte: controlla la connessione e l'indirizzo." : "Il ponte ha risposto: " + err.message;
    btn.disabled = false; btn.textContent = "Prova collegamento";
  }
}

/* Scorciatoia "Nuova spesa" (index.html#nuova): apre il modulo e mette il cursore sull'importo */
function apriNuova() {
  if (location.hash !== "#nuova" || !S) return;
  UI.tab = "ins"; UI.form = newForm(); render();
  const a = document.getElementById("i_a"); if (a) a.focus();
  history.replaceState(null, "", location.pathname);
}

function avvia() {
  S = caricaCache();
  if (S) UI.y = annoPredefinito();
  render(); aggiornaIndicatore();
  apriNuova();
  if (!leggiCfg()) return;
  // Prima invia le modifiche rimaste in coda, poi aggiorna dal foglio
  invia().then(() => aggiornaDalFoglio()).then(apriNuova);
}
document.getElementById("sync").addEventListener("click", () => { if (codaLunghezza() || ultimoErrore()) invia(true); });
window.addEventListener("online", () => invia());
window.addEventListener("hashchange", apriNuova);
// Quando si torna sull'app (es. dopo un'ora) aggiorna i dati dal foglio
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && leggiCfg() && S && Date.now() - (S.agg || 0) > 5 * 60 * 1000) invia().then(() => aggiornaDalFoglio()); });

/* Service worker: app disponibile anche senza rete, e avviso quando c'è una versione nuova */
let REG = null, ultimaRicerca = 0;
/* Pulsante in Altro: cerca una versione nuova e, se c'è, la installa subito */
async function cercaAggiornamenti(b) {
  if (!REG) { toast("Aggiornamenti non disponibili in questo browser"); return; }
  const testo = b.textContent; b.disabled = true; b.textContent = "Cerco...";
  try {
    await REG.update();
    const w = REG.installing || REG.waiting;
    if (!w) { toast(`Hai già l'ultima versione (${VERSIONE_APP})`); return; }
    b.textContent = "Scarico...";
    const esito = await new Promise(ok => { const vedi = () => { if (w.state !== "installing") ok(w.state); }; w.addEventListener("statechange", vedi); vedi(); });
    if (esito === "redundant") throw new Error("scaricamento non riuscito");
    w.postMessage("aggiorna"); // poi la pagina si ricarica da sola
    toast("Installo la versione nuova");
  } catch (e) { toast("Ricerca non riuscita: controlla la connessione e riprova"); }
  finally { b.disabled = false; b.textContent = testo; }
}
if ("serviceWorker" in navigator && location.protocol !== "file:") {
  navigator.serviceWorker.register("sw.js").then(reg => {
    REG = reg; ultimaRicerca = Date.now();
    const avvisa = w => {
      const b = document.getElementById("update"); b.hidden = false;
      b.onclick = () => { b.textContent = "Aggiornamento..."; w.postMessage("aggiorna"); };
    };
    if (reg.waiting && navigator.serviceWorker.controller) avvisa(reg.waiting);
    reg.addEventListener("updatefound", () => {
      const w = reg.installing;
      w.addEventListener("statechange", () => { if (w.state === "installed" && navigator.serviceWorker.controller) avvisa(w); });
    });
    const cerca = () => { ultimaRicerca = Date.now(); reg.update().catch(() => { }); };
    setInterval(cerca, 60 * 60 * 1000);
    // Il telefono spesso tiene viva l'app in sottofondo: si cerca anche ogni volta che torna in primo piano
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && Date.now() - ultimaRicerca > 60 * 1000) cerca(); });
  }).catch(() => { });
  // Ricarica solo quando una versione nuova prende il posto di quella vecchia (non alla primissima installazione)
  const cera = !!navigator.serviceWorker.controller; let ricaricato = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (cera && !ricaricato) { ricaricato = true; location.reload(); } });
}

avvia();

