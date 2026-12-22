/* PC Dielňa – stav práce, prihlásenie, výkaz, odoslanie a odhlásenie.
   Načítava sa ako posledný skript, ostatné časti sú v js/*.js. */

const PART_IDS = ["p1", "p2", "p3", "p4", "p7"];
const navBtn = id => document.querySelector(`.nav [data-p="${id}"]`);
const triedaInfo = t => TRIEDY.find(x => x.trieda === t);
const ukazka = () => !!(triedaInfo(profile.trieda) || {}).ukazka;
const novyPokus = () =>
  Date.now().toString(36) + "-" + [...crypto.getRandomValues(new Uint8Array(5))].map(b => b.toString(36)).join("");
const ICON_OK =
  '<svg class="ico-ok" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M2.5 7.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/* ===== spojenie s tabuľkou (Google Apps Script) ===== */
async function api(data, ms = 25000) {
  const ctrl = new AbortController(),
    t = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(data),
      signal: ctrl.signal
    });
    const txt = await r.text();
    if (!r.ok) throw Error("HTTP " + r.status);
    try {
      return JSON.parse(txt);
    } catch (e) {
      if (txt.trim() === "ok") return { ok: true }; // staršia verzia skriptu
      throw Error("Neplatná odpoveď servera");
    }
  } finally {
    clearTimeout(t);
  }
}
const zakladProfil = () => ({ ...profile, pokus, kod, rezim: PICK && PICK.rezim });
// overenie odpovede na serveri; správne odpovede v stránke nie sú
async function over(o) {
  try {
    const r = await api({ akcia: "over", ...zakladProfil(), tok: TOK, ...o }, 20000);
    if (r && r.chyba === "tok") return { chyba: "Prihlásenie vypršalo. Odhlás sa a prihlás znova (práca ostane uložená)." };
    if (r && r.chyba === "odoslane") return { chyba: "Výsledky sú už odoslané." };
    if (!r || r.chyba) return { chyba: "Server odpoveď nevyhodnotil. Skús znova." };
    return r;
  } catch (e) {
    return { chyba: "Nepodarilo sa spojiť so serverom. Skontroluj internet a skús znova." };
  }
}

/* ===== režim: časti v navigácii a ich obsah ===== */
/* 3D stavba PC (1.D) */
function w3Sync() {
  if (!SV.w3) return;
  aNext = Object.keys(SV.w3.done).filter(k => k !== "esd").length;
  aErr = SV.w3.err;
}
window.W3API = {
  st: () => SV.w3,
  save,
  locked: () => !!sent,
  log: (a, d, ok) => log("Montáž", a, d, ok === "" ? undefined : ok),
  upd: () => {
    w3Sync();
    upd();
    const b = $("#b3Next");
    if (b) {
      b.hidden = !(SV.w3 && SV.w3.done.on);
      b.textContent = "Ďalej: Teória";
      b.onclick = () => ukazStranu("p3");
    }
  },
  active: () => !$("#p2").hidden,
  learn: true
};
function w3Start() {
  if (!MODE || !MODE.m3d || $("#p2").hidden) return;
  // 3D knižnica je veľká, načíta sa až pri otvorení stavby
  import("./stavba3d.js")
    .then(m => {
      $("#b3Load").hidden = true;
      m.start();
    })
    .catch(() => ($("#b3Load").textContent = "3D sa nepodarilo načítať. Skontroluj internet a otvor túto časť znova."));
}
function setMode() {
  const M = MODE;
  PART_IDS.forEach(id => {
    const c = M.casti[id],
      b = navBtn(id);
    b.hidden = !c;
    if (!c) return;
    b.firstChild.nodeValue = c[0] + " ";
    const ph = $("#" + id + " .ph"),
      h = ph.querySelector(".hint");
    ph.querySelector("h1").textContent = c[1];
    if (h) h.textContent = c[2];
  });
  const cfg = M.p1 === "cfg";
  $("#orders").hidden = !cfg;
  $("#req").hidden = !cfg;
  $("#p1 .cfg").hidden = !cfg;
  $("#rj").hidden = M.p1 !== "rj";
  if (M.p1 === "rj") renderRJ();
  $("#kt").hidden = M.p1 !== "kt";
  if (M.p1 === "kt") renderKT();
  $("#mt").hidden = M.p1 !== "mt";
  if (M.p1 === "mt") renderMT();
  $("#p3 .bios").hidden = !M.bios;
  $("#p2 .asm").hidden = !!M.m3d;
  $("#p2_3d").hidden = !M.m3d;
  $("#diagDesk").hidden = M.p4 !== "desk";
  $("#netcfg").hidden = M.p4 !== "nc";
  if (M.p4 === "nc") renderNC();
  $("#rig").hidden = TEL;
  const lg = $("#lg");
  if (M.p1 === "lg") {
    $("#p1 .ph").after(lg);
    lg.hidden = false;
    renderLG();
  } else if (M.lg) {
    $("#p7").appendChild(lg);
    lg.hidden = false;
    renderLG();
  } else lg.hidden = true;
  $("#kon").hidden = !M.kon;
  if (M.kon) renderKon();
}

/* ===== navigácia ===== */
function ukazStranu(id) {
  document.querySelectorAll(".nav button").forEach(x => x.toggleAttribute("aria-current", x.dataset.p === id));
  navBtn(id).setAttribute("aria-current", "page");
  navBtn(id).scrollIntoView({ block: "nearest", inline: "center" });
  ["p1", "p2", "p3", "p4", "p5", "p7"].forEach(p => ($("#" + p).hidden = p !== id));
  window.scrollTo(0, 0);
  if (id === "p2") w3Start();
}
document.querySelectorAll(".nav button").forEach(b => (b.onclick = () => ukazStranu(b.dataset.p)));

/* ===== stav jednotlivých častí: navigácia, výkaz, odoslanie ===== */
let biosSt = [],
  diagSt = [];
const DL = () => (MODE && MODE.p4 === "nc" && SV.nc ? SV.nc.o.length : DIAG.length);
const sc = a => ({
  ok: a.filter(s => s.pick !== null && s.ok).length,
  done: a.filter(s => s.pick !== null).length
});
// odhal = ukáž výsledky aj tam, kde ich žiak vidí až po odoslaní (pre tabuľku majstra)
function stav(odhal) {
  const M = MODE,
    P = [],
    hid = M.skryte && !sent && !odhal,
    asmDone = aNext === STEPS.length;
  const lgRows = g => [
    ["Prevody", `${g.pr} / ${g.prN} správne`, `chybných pokusov: ${SV.lg.pr.reduce((a, p) => a + p.tries, 0)}`],
    [
      "Pravdivostné tabuľky",
      `${g.tb} / ${g.tbN} správne`,
      `chybných pokusov: ${SV.lg.tb.reduce((a, t) => a + t.tries, 0)}`
    ]
  ];
  if (M.p1 === "cfg") {
    const pc = Object.keys(passed).length;
    P.push({
      id: "p1",
      nazov: "Zostavy",
      n: pc,
      N: ORDERS.length,
      tile: `${pc} / ${ORDERS.length}`,
      rows: ORDERS.map(o => [
        `Zákazka ${o.no} · ${o.short}`,
        passed[o.id] ? "odovzdaná" : "neodovzdaná",
        passed[o.id] ? price(builds[o.id]) + " € z " + o.budget + " €" : "–"
      ])
    });
  } else if (M.p1 === "rj") {
    const R = SV.rj;
    P.push({
      id: "p1",
      nazov: "Kábel RJ45",
      n: R.ok ? 1 : 0,
      N: 1,
      tile: R.ok ? "hotový" : "nehotový",
      rows: [[`Kábel RJ45 (${R.typ})`, R.ok ? "zapojený správne" : "nedokončený", `pokusov: ${R.tries}`]]
    });
  } else if (M.p1 === "kt") {
    const k = ktStat().ok,
      N = SV.kt.o.length;
    P.push({
      id: "p1",
      nazov: "Káblové trasy",
      n: k,
      N,
      tile: `${k} / ${N}`,
      rows: [
        [
          "Káblové trasy",
          `${k} / ${N} zákaziek hotových`,
          `pokusov: ${SV.kt.o.reduce((a, id) => a + (SV.kt.tries[id] || 0), 0)}`
        ]
      ]
    });
  } else if (M.p1 === "mt") {
    const k = mtScore(),
      N = SV.mt.length;
    P.push({
      id: "p1",
      nazov: "Pojmy",
      n: k,
      N,
      tile: `${k} / ${N}`,
      rows: [["Pojmy", `${k} / ${N} skupín`, `chybných pokusov: ${mtErr()}`]]
    });
  } else if (M.p1 === "lg") {
    const g = lgScore();
    P.push({
      id: "p1",
      nazov: "Prevody a tabuľky",
      n: g.pr + g.tb,
      N: g.prN + g.tbN,
      tiles: [
        ["Prevody", `${g.pr} / ${g.prN}`],
        ["Tabuľky", `${g.tb} / ${g.tbN}`]
      ],
      rows: lgRows(g)
    });
  }
  if (M.casti.p2)
    P.push({
      id: "p2",
      nazov: "Montáž",
      n: aNext,
      N: STEPS.length,
      tile: asmDone ? aErr + " chýb" : `${aNext} / ${STEPS.length}`,
      rows: [
        [
          TEL ? "Montáž zásuvky" : "Montáž",
          asmDone ? "dokončená" : "nedokončená",
          asmDone ? aErr + " chybných krokov" : aNext + " / " + STEPS.length + " krokov"
        ]
      ]
    });
  const desk = (id, [, name, rowName], st, list) => {
    const s = sc(st);
    if (cakaFB()) s.ok = (FB.skore || {})[id === "p3" ? "b" : "d"] ?? "?";
    return {
      id,
      nazov: name,
      n: s.done,
      N: list.length,
      tile: hid ? `${s.done} / ${list.length} hotových` : `${s.ok} / ${list.length}`,
      rows: [[rowName || name, `${s.done} / ${list.length} zodpovedaných`, hid ? "po odoslaní" : s.ok + " správne"]]
    };
  };
  P.push(desk("p3", M.desky[0], biosSt, BIOS));
  if (M.p4 === "nc") {
    const k = ncStat().ok,
      N = SV.nc.o.length;
    P.push({
      id: "p4",
      nazov: "Návrh siete",
      n: k,
      N,
      tile: hid ? `${k} / ${N} hotových` : `${k} / ${N}`,
      rows: [["Návrh siete", `${k} / ${N} odovzdaných`, hid ? "po odoslaní" : k + " správne"]]
    });
  } else {
    const d = desk("p4", M.desky[1], diagSt, DIAG);
    d.rows[0][1] = d.rows[0][1].replace("zodpovedaných", "uzavretých");
    P.push(d);
  }
  if (M.kon && SV.kon) {
    const k = konStat();
    P.push({ id: "p7", nazov: "Konektory", n: k.done, N: k.N, rows: [["Konektory", `${k.done} / ${k.N} hotových`, `${k.first} na prvý pokus, chybných pokusov: ${k.err}`]] });
  }
  if (M.lg && SV.lg) {
    const g = lgScore();
    P.push({ id: "p7", nazov: "Sústavy a logika", n: g.pr + g.tb, N: g.prN + g.tbN, rows: lgRows(g) });
  }
  return P;
}
const hotovo = p => p.N > 0 && p.n >= p.N;
function upd() {
  if (!MODE) return;
  const P = stav();
  PART_IDS.forEach(id => {
    const b = navBtn(id),
      c = b.querySelector(".cnt"),
      p = P.find(x => x.id === id);
    const done = !!p && hotovo(p);
    b.classList.toggle("done", done);
    c.innerHTML = !p ? "" : done ? ICON_OK : `${p.n}/${p.N}`;
    b.title = !p ? "" : done ? "Hotové" : `Hotové ${p.n} z ${p.N}`;
  });
  $("#rName").textContent = fullName() ? fullName() + ", " + profile.trieda : "Meno nevyplnené";
  $("#rDate").textContent =
    (sent ? "Odoslané " : "Vyplnené ") +
    new Date(sent || Date.now()).toLocaleString("sk-SK", {
      day: "numeric",
      month: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  $(".rgrid").innerHTML = P.flatMap(p => p.tiles || (p.tile !== undefined ? [[p.nazov, p.tile]] : []))
    .map(([l, v]) => `<div><span>${l}</span><b>${v}</b></div>`)
    .join("");
  $("#rTable").innerHTML =
    "<thead><tr><th>Časť</th><th>Stav</th><th>Výsledok</th></tr></thead><tbody>" +
    P.flatMap(p => p.rows)
      .map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td><td class="mono">${r[2]}</td></tr>`)
      .join("") +
    "</tbody>";
}

/* ===== dialóg (potvrdenie) ===== */
function dialog(nadpis, html, tlacidla) {
  return new Promise(res => {
    const d = $("#dlg");
    d.innerHTML = `<h2>${nadpis}</h2><div class="dlg-t">${html}</div><div class="act">${tlacidla
      .map(
        (t, i) =>
          `<button class="lnk${t[2] ? " " + t[2] : ""}" data-v="${t[0]}"${i === 0 ? " autofocus" : ""}>${t[1]}</button>`
      )
      .join("")}</div>`;
    d.querySelectorAll("button").forEach(
      b =>
        (b.onclick = () => {
          d.close();
          res(b.dataset.v);
        })
    );
    d.onclose = () => res(d.returnValue || "");
    d.onclick = e => {
      if (e.target === d) d.close();
    };
    d.showModal();
  });
}

/* ===== prihlásenie ===== */
let pokus = null,
  kod = "",
  startOk = null;
$("#fTrieda").innerHTML =
  '<option value="">Vyber triedu</option>' +
  TRIEDY.map(t => `<option value="${esc(t.trieda)}">${esc(t.nazov || t.trieda)}</option>`).join("");
// odkaz od majstra (#kod=ABC): kód hodiny je predvyplnený
$("#fKod").value = new URLSearchParams(location.hash.slice(1)).get("kod") || "";
$("#fTrieda").onchange = () => ($("#fKodWrap").hidden = !!(triedaInfo($("#fTrieda").value) || {}).ukazka);
const pekneMeno = s =>
  s
    .trim()
    .replace(/\s+/g, " ")
    .split(/([ -])/)
    .map(w => (w.length > 1 ? w[0].toLocaleUpperCase("sk") + w.slice(1) : w))
    .join("");
function makePick(trieda) {
  const rezim = (triedaInfo(trieda) || { rezim: "pc" }).rezim;
  return { rezim, lvl: MODES[rezim].lvl, ...MODES[rezim].pick() };
}
function zadanieText() {
  const M = MODE,
    q = l => l.map(x => x.s).join(", ");
  return (
    "obtiažnosť: " +
    PICK.lvl +
    (SV.rj && M.p1 === "rj" ? " | kábel RJ45: " + SV.rj.typ : "") +
    (SV.kt && M.p1 === "kt" ? " | káblové trasy: " + SV.kt.o.map(id => ktZak(id).short).join(", ") : "") +
    (ORDERS.length ? " | zákazky: " + ORDERS.map(o => o.no + " " + o.short).join(", ") : "") +
    " | " +
    M.desky[0][1] +
    ": " +
    q(BIOS) +
    (M.p4 === "nc" ? " | návrh siete: " + SV.nc.o.join(", ") : " | " + M.desky[1][1] + ": " + q(DIAG))
  );
}
$("#startForm").onsubmit = async e => {
  e.preventDefault();
  const t = $("#fTrieda").value,
    info = triedaInfo(t),
    uk = info && info.ukazka,
    m = pekneMeno($("#fMeno").value) || (uk ? "Návštevník" : ""),
    p = pekneMeno($("#fPriez").value) || (uk ? "DOD" : ""),
    k = $("#fKod").value.trim().toUpperCase(),
    err = $("#fErr"),
    btn = $("#startForm button[type=submit]");
  err.textContent = "";
  if (!m || !p || !t) return (err.textContent = "Vyplň meno, priezvisko a vyber triedu.");
  if (!info) return (err.textContent = "Vyber triedu zo zoznamu.");
  pokus = novyPokus();
  kod = uk ? "" : k;
  Object.assign(profile, { meno: m, priezvisko: p, trieda: t });
  if (ENDPOINT) {
    btn.disabled = true;
    btn.textContent = "Overujem kód…";
    try {
      const r = await api({ akcia: "start", ...zakladProfil(), rezim: info.rezim }, 15000);
      if (!r.ok) {
        btn.disabled = false;
        btn.textContent = "Začať prácu";
        err.textContent =
          r.chyba !== "kod"
            ? r.sprava || "Prihlásenie zlyhalo."
            : k
              ? "Kód hodiny nie je správny. Opýtaj sa majstra."
              : "Napíš kód hodiny. Povie ti ho majster.";
        return;
      }
      startOk = true;
      TOK = r.tok || "";
    } catch (x) {
      startOk = false; // bez internetu: pracuje sa ďalej, kód sa overí pri odoslaní
    }
    btn.disabled = false;
    btn.textContent = "Začať prácu";
  }
  if (info.stranka) {
    sessionStorage.setItem("pcd_start", JSON.stringify({ profile, pokus, kod, startOk, rezim: info.rezim, tok: TOK }));
    location.href = info.stranka;
    return;
  }
  applyPick(makePick(t), null);
  prihlaseny();
  log(
    "Štart",
    "prihlásenie",
    fullName() + ", " + t + (startOk === false ? " (kód sa nepodarilo overiť, bez internetu)" : "")
  );
  log("Štart", "pridelené zadanie", zadanieText());
  upd();
  ukazStranu(PART_IDS.find(id => !navBtn(id).hidden));
};
function prihlaseny() {
  $("#start").hidden = true;
  $("#whoName").textContent = fullName() + " · " + profile.trieda;
  $("#logout").hidden = false;
}

/* ===== odhlásenie ===== */
$("#logout").onclick = async () => {
  const neodoslane = !sent && !ukazka() && LOG.some(l => l.cast !== "Štart");
  const v = await dialog(
    "Odhlásiť sa?",
    sent
      ? "<p>Spätná väzba zmizne. Ak si ju chceš nechať, najprv ju ulož ako PDF.</p>"
      : neodoslane
        ? "<p><b>Tvoja práca ešte nie je odoslaná.</b> Po odhlásení sa celý postup z tohto počítača vymaže a nedá sa obnoviť.</p><p>Majster v tabuľke uvidí, že si začal a neodoslal.</p>"
        : "<p>Po odhlásení sa postup z tohto počítača vymaže.</p>",
    [
      ["x", sent ? "Zrušiť" : "Späť k práci"],
      ["ok", neodoslane ? "Odhlásiť a vymazať" : "Odhlásiť", neodoslane ? "danger" : "pri"]
    ]
  );
  if (v !== "ok") return;
  if (neodoslane && ENDPOINT && navigator.sendBeacon)
    navigator.sendBeacon(
      ENDPOINT,
      new Blob([JSON.stringify({ akcia: "odhlasenie", ...zakladProfil(), kroky: LOG.length })], { type: "text/plain" })
    );
  odhlasujem = true;
  try {
    localStorage.removeItem(SKEY);
  } catch (e) {}
  location.reload();
};

/* ===== dozor: odchod zo stránky ===== */
let awayAt = null,
  awayN = 0,
  awaySec = 0;
function goneAway() {
  if (!profile.meno || sent || awayAt) return;
  awayAt = Date.now();
}
function cameBack() {
  if (!awayAt) return;
  const sec = Math.round((Date.now() - awayAt) / 1000);
  awayAt = null;
  if (sec < 1) return;
  awayN++;
  awaySec += sec;
  log("Dozor", "opustil stránku", "mimo stránky " + sec + " s", false);
  updAway();
}
document.addEventListener("visibilitychange", () => (document.hidden ? goneAway() : cameBack()));
window.addEventListener("blur", () => {
  setTimeout(() => {
    const a = document.activeElement;
    if (document.hidden || !a || a.tagName !== "SELECT") goneAway();
  }, 0);
});
window.addEventListener("focus", cameBack);
let pasteN = 0;
document.addEventListener("paste", e => {
  if (!profile.meno || sent) return;
  const t = e.target,
    txt = ((e.clipboardData && e.clipboardData.getData("text")) || "").trim().slice(0, 60);
  let kde = "stránka";
  if (t && t.dataset && t.dataset.i !== undefined && SV.lg && t.closest("#lgPr"))
    kde = "prevod " + SV.lg.pr[+t.dataset.i].q;
  else if (t && t.id) kde = t.id;
  pasteN++;
  log("Dozor", "vložil text (Ctrl+V)", kde + ": " + txt, false);
  updAway();
});
// skopírovaný text (napr. zadanie otázky do AI alebo vyhľadávača)
let copyN = 0;
document.addEventListener("copy", () => {
  if (!profile.meno || sent) return;
  const txt = String(window.getSelection() || "")
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, 80);
  if (!txt) return;
  copyN++;
  log("Dozor", "skopíroval text (Ctrl+C)", txt, false);
  updAway();
});
function updAway() {
  const e = $("#awayInfo");
  if (e)
    e.textContent =
      (awayN ? `Odchody zo stránky: ${awayN}× (spolu ${awaySec} s)` : "Odchody zo stránky: 0") +
      (pasteN ? ` · Vložený text: ${pasteN}×` : "") +
      (copyN ? ` · Skopírovaný text: ${copyN}×` : "");
}

/* ===== spätná väzba po odoslaní ===== */
// správne odpovede drží server, kým ich majster neuvoľní v správe
const cakaFB = () => !!(FB && FB.cakaj);
function renderFeedback() {
  const M = MODE,
    li = (cls, t) => `<li class="${cls}">${t}</li>`;
  let h = `<div class="fbhead"><div><h2>Spätná väzba</h2><p class="hint">Ostane tu, kým sa neodhlásiš. Ak si ju chceš nechať, ulož ju ako PDF.</p></div>
    <div class="act noprint">${cakaFB() ? '<button class="lnk" id="fbOdp">Zobraziť správne odpovede</button>' : ""}<button class="lnk pri" id="fbPrint">Uložiť ako PDF / vytlačiť</button><button class="lnk" id="fbLogout">Odhlásiť sa</button></div></div><p class="hint" id="fbMsg" role="status"></p><div class="fb">`;
  if (SV.lg && (M.p1 === "lg" || M.lg)) {
    const g = lgScore(),
      tr = n => (n ? " (chybné pokusy: " + n + ")" : "");
    h += `<div><h3>Prevody: ${g.pr} z ${g.prN}</h3><ul>${SV.lg.pr
      .map(p =>
        li(
          p.ok ? "ok" : "bad",
          `${LG_TYP[p.typ][0]}: ${p.q} = ${p.ok ? p.ans : "<span class=why>správne: " + p.ans + "</span>"}${tr(p.tries)}`
        )
      )
      .join("")}</ul></div><div><h3>Tabuľky: ${g.tb} z ${g.tbN}</h3><ul>${lgT()
      .map((t, i) =>
        li(
          SV.lg.tb[i].ok ? "ok" : "bad",
          `${t.id}: ${SV.lg.tb[i].ok ? "správne" : "nesprávne alebo nedokončené"}${tr(SV.lg.tb[i].tries)}`
        )
      )
      .join("")}</ul></div>`;
  }
  if (M.p1 === "rj") {
    const R = SV.rj;
    h += `<div><h3>Kábel RJ45 (${R.typ})</h3><ul>${
      R.ok
        ? li("ok", `Zapojený správne (${rjEndName("L")}, ${rjEndName("R")}), pokusov o kontrolu: ${R.tries}.`)
        : li("bad", `Nezapojený správne (pokusov: ${R.tries}).`) +
          ((!cakaFB() && FB && FB.rj) || [])
            .map(([e, k, spr]) =>
              li("why", `${rjEndName(e)}, pin ${k + 1}: mal si ${R.sel[e][k] || "nič"}, správne je ${spr}.`)
            )
            .join("")
    }</ul></div>`;
  }
  if (M.p1 === "kt")
    h += `<div><h3>Káblové trasy: ${ktStat().ok} z ${SV.kt.o.length}</h3><ul>${SV.kt.o
      .map(id => {
        const z = ktZak(id),
          t = SV.kt.tries[id] || 0;
        return SV.kt.ok[id]
          ? li("ok", `${z.short}: hotová, pokusov ${t}.`)
          : li("bad", `${z.short}: nedokončená (pokusov ${t}).`) +
              (SV.kt.last[id] || []).map(x => li("why", esc(x))).join("");
      })
      .join("")}</ul></div>`;
  if (M.p1 === "mt")
    h += `<div><h3>Pojmy: ${mtScore()} z ${SV.mt.length}</h3><ul>${MT_SETS3.map((s, i) =>
      li(
        SV.mt[i].ok ? "ok" : "bad",
        `${s.n}: ${SV.mt[i].ok ? "správne" : "nedokončené"}${SV.mt[i].tries ? " (chybné pokusy: " + SV.mt[i].tries + ")" : ""}`
      )
    ).join("")}</ul></div>`;
  if (M.p1 === "cfg")
    h +=
      `<div><h3>Zákazky</h3><ul>` +
      ORDERS.map(o => {
        const ev = lastEval[o.id],
          t = tries[o.id] || 0;
        if (passed[o.id])
          return li(
            "ok",
            `<b>${o.no} ${o.short}:</b> odovzdaná, ${price(builds[o.id])} € z ${o.budget} €, pokusov: ${t}.`
          );
        if (!ev) return li("bad", `<b>${o.no} ${o.short}:</b> zostavu si neodovzdal.`);
        const pr = [...ev.C, ...ev.R].filter(i => i.s === "bad").map(i => esc(i.t));
        return li(
          "bad",
          `<b>${o.no} ${o.short}:</b> neprešla kontrolou (pokusov: ${t}).<ul>${pr.map(x => `<li class="why">${x}</li>`).join("")}</ul>`
        );
      }).join("") +
      `</ul></div>`;
  if (M.casti.p2) {
    const wrong = LOG.filter(l => l.cast === "Montáž" && l.ok === "nie").map(l => l.detail);
    h +=
      `<div><h3>Montáž</h3><ul>` +
      (aNext === STEPS.length
        ? li(aErr ? "bad" : "ok", `Dokončená, chybných krokov: ${aErr}.`)
        : li("bad", `Nedokončená, hotových ${aNext} z ${STEPS.length} krokov.`)) +
      wrong
        .slice(0, 6)
        .map(d => li("why", "Vybral si: " + esc(d.replace(/ \(správny bol: /, " → správne bolo: ").replace(/\)$/, ""))))
        .join("") +
      (wrong.length > 6 ? li("why", `a ďalších ${wrong.length - 6} chybných krokov.`) : "") +
      `</ul></div>`;
  }
  // pri známkovaných režimoch (výsledky až po odoslaní) sa správne odpovede neukazujú,
  // aby ich žiaci nemohli posunúť ďalšej skupine
  const desk = (name, list, st, n) => {
    if (cakaFB())
      return `<div><h3>${name}${n === undefined ? "" : `: ${n} z ${list.length} správne`}</h3><ul>${li("why", "Správne odpovede sa zobrazia, keď ich majster uvoľní.")}</ul></div>`;
    const bad = [];
    list.forEach((q, i) => {
      const x = st[i],
        spr = x.spr || x.e ? ` <span class="why">${x.spr ? "Správne: " + esc(x.spr) + ". " : ""}${esc(x.e || "")}</span>` : "";
      if (x.pick === null) bad.push(li("bad", `<b>${q.s}:</b> nezodpovedané.`));
      else if (!x.ok)
        bad.push(
          li(
            "bad",
            `<b>${q.s}:</b> tvoja odpoveď „${esc(x.opts[x.pick])}“.${spr}`
          )
        );
    });
    const ok = st.filter(x => x.pick !== null && x.ok).length;
    return `<div><h3>${name}: ${ok} z ${list.length} správne</h3><ul>${bad.join("") || li("ok", "Všetko správne.")}</ul></div>`;
  };
  const sk = (FB && FB.skore) || {};
  h += desk(M.desky[0][1], BIOS, biosSt, sk.b);
  if (M.p4 === "nc")
    h += `<div><h3>Návrh siete</h3><ul>${SV.nc.o
      .map(id => {
        const z = NC_O.find(x => x.id === id);
        return SV.nc.ok[id]
          ? li("ok", `${z.short}: odovzdaná, pokusov ${SV.nc.tries[id]}.`)
          : li("bad", `${z.short}: neodovzdaná (pokusov ${SV.nc.tries[id] || 0}).`);
      })
      .join("")}</ul></div>`;
  else h += desk(M.desky[1][1], DIAG, diagSt, sk.d);
  h += `<div><h3>Odchody zo stránky</h3><ul>${li(awayN ? "bad" : "ok", awayN ? `Stránku si opustil ${awayN}× (spolu ${awaySec} s).` : "Stránku si počas práce neopustil.")}</ul></div></div>`;
  const fb = $("#feedback");
  fb.innerHTML = h;
  fb.hidden = false;
  $("#fbPrint").onclick = () => window.print();
  $("#fbLogout").onclick = () => $("#logout").click();
  if (cakaFB()) $("#fbOdp").onclick = nacitajOdpovede;
}
async function nacitajOdpovede() {
  const b = $("#fbOdp"),
    m = $("#fbMsg");
  b.disabled = true;
  m.textContent = "Overujem…";
  try {
    const r = await api({ akcia: "odpovede", ...zakladProfil(), tok: TOK });
    if (r.ok && r.fb && !r.fb.cakaj) {
      FB = r.fb;
      pouziFB();
      save();
      upd();
      renderFeedback();
      return;
    }
    m.textContent = r.ok ? "Majster odpovede ešte neuvoľnil." : "Odpovede už nie sú dostupné. Opýtaj sa majstra.";
    b.disabled = !r.ok;
  } catch (e) {
    m.textContent = "Nepodarilo sa spojiť so serverom. Skús znova.";
    b.disabled = false;
  }
}

/* ===== odoslanie ===== */
function vysledky() {
  const M = MODE,
    bs = sc(biosSt),
    ds = M.p4 === "nc" ? ncStat() : sc(diagSt),
    g = SV.lg ? lgScore() : null,
    asmDone = aNext === STEPS.length;
  return {
    meno: profile.meno,
    priezvisko: profile.priezvisko,
    trieda: profile.trieda,
    zaciatok: new Date(T0 || Date.now()).toISOString(),
    koniec: new Date().toISOString(),
    minut: T0 ? Math.round((Date.now() - T0) / 60000) : 0,
    zostavy:
      M.p1 === "cfg"
        ? Object.keys(passed).length
        : M.p1 === "kt"
          ? ktStat().ok
          : M.p1 === "rj"
            ? SV.rj.ok
              ? 1
              : 0
            : M.p1 === "mt"
              ? mtScore()
              : g.pr,
    montaz_hotova: M.casti.p2 ? asmDone : M.p1 === "lg" ? g.tb === g.tbN : "",
    montaz_chyby: M.casti.p2
      ? aErr
      : M.p1 === "rj"
        ? Math.max(0, SV.rj.tries - (SV.rj.ok ? 1 : 0))
        : M.p1 === "lg"
          ? g.err
          : "",
    // pri známkovaných režimoch správnosť pozná iba server, prehliadač ju neposiela
    bios: M.skryte ? "" : bs.ok,
    bios_spolu: BIOS.length,
    servis: M.skryte && M.p4 === "desk" ? "" : ds.ok,
    servis_spolu: DL(),
    chyby_spolu: LOG.filter(l => l.ok === "nie" && l.cast !== "Dozor").length,
    odchody: awayN,
    odchody_s: awaySec,
    vlozene: pasteN,
    kopie: copyN,
    start_overeny: startOk,
    suhrn: stav(true)
      .flatMap(p => p.rows)
      .map(r => `${r[0]}: ${r[1]}, ${r[2]}`)
      .join(" | "),
    kroky: LOG,
    // čo mal žiak zadané; výsledok server prepočíta zo svojich záznamov
    app: "dielna",
    tok: TOK,
    ulohy: {
      b: BIOS.map(q => q.k),
      ...(M.p4 === "desk" ? { d: DIAG.map(q => q.k) } : {}),
      ...(M.p4 === "nc" && SV.nc ? { nc: SV.nc.o } : {}),
      ...(M.casti.p2 && !M.m3d ? { steps: stepsSada() } : {}),
      ...(M.p1 === "rj" && SV.rj ? { rj: { typ: SV.rj.typ, sel: SV.rj.sel } } : {}),
      ...(M.p1 === "kt" && SV.kt ? { kt: SV.kt.o } : {}),
      ...(M.p1 === "mt" && SV.mt ? { mt: MT_SETS3.map((_, i) => i) } : {}),
      ...(M.kon && SV.kon ? { kon: SV.kon.o.map(i => "MPS1_KON:" + i) } : {})
    },
    ...(M.kon && SV.kon ? { kon: konStat().first } : {}),
    ...(M.p4 === "nc" && SV.nc ? { ncSel: SV.nc.sel } : {}),
    ...(M.m3d && SV.w3 ? { stavba: { hotove: aNext, chyby: aErr } } : {})
  };
}
// spätná väzba zo servera: pri známkovaných režimoch až tu žiak uvidí správne odpovede
function pouziFB() {
  if (!FB || FB.cakaj) return;
  const daj = (list, st, f) =>
    list.forEach((q, i) => {
      const x = (f || []).find(y => y.k === q.k);
      if (x && st[i]) Object.assign(st[i], { ok: x.ok, e: x.e, spr: x.spravne });
    });
  daj(BIOS, biosSt, FB.b);
  daj(DIAG, diagSt, FB.d);
}
$("#send").onclick = async () => {
  if (sent) return;
  const nehotove = stav().filter(p => !hotovo(p));
  if (nehotove.length) {
    const v = await dialog(
      "Odoslať aj nedokončenú prácu?",
      `<p>Tieto časti ešte nemáš hotové:</p><ul>${nehotove.map(p => `<li><b>${navBtn(p.id).firstChild.nodeValue.trim()}</b> – hotové ${p.n} z ${p.N}</li>`).join("")}</ul><p>Odoslať môžeš iba raz. Potom už nič nezmeníš.</p>`,
      [
        ["x", "Späť k práci", "pri"],
        ["ok", "Odoslať aj tak"]
      ]
    );
    if (v !== "ok") return;
  }
  odoslat();
};
$("#sendKodBtn").onclick = () => {
  kod = $("#sendKod").value.trim().toUpperCase();
  save();
  odoslat();
};
async function odoslat() {
  const m = $("#sendMsg"),
    btn = $("#send");
  m.hidden = false;
  $("#sendKodRow").hidden = true;
  if (ukazka()) {
    log("Odoslanie", "ukážka ukončená", "");
    sent = Date.now();
    save();
    odoslane("Toto bola ukážka, výsledky sa nikam neodosielajú. Nižšie vidíš, ako sa ti darilo.");
    return;
  }
  if (!ENDPOINT) {
    m.className = "note bad";
    m.textContent = "Odosielanie ešte nie je nastavené. Povedz to majstrovi.";
    return;
  }
  btn.disabled = true;
  m.className = "note";
  m.textContent = "Odosielam…";
  try {
    const r = await api({ akcia: "odovzdanie", ...zakladProfil(), ...vysledky() });
    if (r.ok) {
      sent = Date.now();
      FB = r.fb || null;
      pouziFB();
      save();
      odoslane(
        cakaFB()
          ? "Výsledky sú odoslané majstrovi. Správne odpovede uvidíš, keď ich majster uvoľní."
          : "Výsledky sú odoslané majstrovi. Nižšie vidíš spätnú väzbu."
      );
      return;
    }
    btn.disabled = false;
    m.className = "note bad";
    if (r.chyba === "kod") {
      m.textContent = "Kód hodiny nesedí. Opýtaj sa majstra na správny kód, napíš ho nižšie a odošli znova.";
      $("#sendKodRow").hidden = false;
      $("#sendKod").value = kod;
      $("#sendKod").focus();
    } else m.textContent = (r.sprava || "Odoslanie zlyhalo.") + " Skús to znova alebo zavolaj majstra.";
  } catch (err) {
    btn.disabled = false;
    m.className = "note bad";
    m.textContent =
      "Odoslanie zlyhalo, výsledky ešte nie sú u majstra. Skontroluj internet a skús znova. Tvoja práca ostáva uložená v tomto prehliadači.";
  }
}
// po odoslaní ostane len výkaz so spätnou väzbou, kým sa žiak neodhlási
function odoslane(sprava) {
  const m = $("#sendMsg");
  m.hidden = false;
  m.className = "note ok";
  m.textContent = sprava;
  $("#send").disabled = true;
  $("#send").textContent = ukazka() ? "Hotovo" : "Odoslané";
  document.body.classList.add("sent");
  PART_IDS.forEach(id => (navBtn(id).hidden = true));
  upd();
  renderFeedback();
  ukazStranu("p5");
}

/* ===== zadanie podľa režimu ===== */
function applyPick(pk, savedDesks) {
  PICK = pk;
  MODE = MODES[pk.rezim];
  TEL = pk.rezim === "telekom" || pk.rezim === "titt";
  PERM = !!MODE.skryte;
  STEPS = MODE.steps();
  if (!savedDesks || order.length !== STEPS.length) {
    order = shuffle(STEPS.map((_, i) => i));
    if (!savedDesks) {
      aNext = 0;
      aErr = 0;
    }
  }
  const D = MODE.data(pk);
  ORDERS = D.o;
  BIOS = D.b;
  DIAG = D.d;
  ORDERS.forEach(o => {
    if (!builds[o.id]) builds[o.id] = { storage: [] };
  });
  if (ORDERS.length && !ORDERS.some(o => o.id === cur)) cur = ORDERS[0].id;
  if (MODE.lg && !SV.lg) SV = { ...SV, lg: lgInit(true) };
  if (MODE.p1 === "lg" && (!savedDesks || !SV.lg)) SV = { ...SV, lg: lgInit() };
  if (MODE.p4 === "nc" && !SV.nc) SV = { ...SV, nc: ncInit() };
  if (MODE.p1 === "rj" && !SV.rj) SV = { ...SV, rj: rjInit(pk.rj || "priamy") };
  if (MODE.p1 === "mt" && !SV.mt) SV = { ...SV, mt: mtInit() };
  if (MODE.p1 === "kt" && !SV.kt) SV = { ...SV, kt: ktInit() };
  if (MODE.kon && !SV.kon) SV = { ...SV, kon: konInit() };
  if (MODE.m3d && !SV.w3) SV = { ...SV, w3: { v: 2, done: {}, err: 0, hint: 0, rot: 1 + Math.floor(Math.random() * 3) } };
  if (SV.lg) lgSkry(SV.lg);
  biosSt = makeDesk(BIOS, $("#biosDesk"), MODE.desky[0][0], MODE.desky[0][1], savedDesks ? savedDesks.bios : null);
  diagSt =
    MODE.p4 === "desk"
      ? makeDesk(DIAG, $("#diagDesk"), MODE.desky[1][0], MODE.desky[1][1], savedDesks ? savedDesks.diag : null)
      : [];
  setMode();
  renderAsm();
  if (MODE.p1 === "cfg") renderCfg();
  else upd();
}

/* ===== obnovenie rozrobenej práce po zatvorení stránky ===== */
let saved = null;
try {
  saved = JSON.parse(localStorage.getItem(SKEY) || "null");
} catch (e) {}
if (saved) {
  const info = saved.profile && triedaInfo(saved.profile.trieda),
    rezim = saved.pick && staryRezim(saved.pick);
  // zadanie inej triedy alebo staré zadanie, ktoré sa medzitým zmenilo
  if (!saved.profile || !saved.profile.meno || !info || rezim !== info.rezim || !MODES[rezim]) saved = null;
  else saved.pick.rezim = rezim;
  // stará verzia stránky mazala uložené dáta po odoslaní, odoslané bez spätnej väzby sa neobnovuje
  if (saved && saved.sent === true) saved = null;
  // uložené staršou verziou stránky (odpovede sa vtedy vyhodnocovali v prehliadači)
  if (saved && saved.ver !== 2) saved = null;
  if (!saved)
    try {
      localStorage.removeItem(SKEY);
    } catch (e) {}
}
updAway();
renderAsm();
if (saved) {
  Object.assign(profile, saved.profile);
  T0 = saved.T0;
  LOG.push(...saved.LOG);
  Object.keys(saved.builds).forEach(k => (builds[k] = saved.builds[k]));
  Object.assign(passed, saved.passed);
  Object.assign(lastEval, saved.lastEval || {});
  Object.assign(tries, saved.tries || {});
  if (saved.sv) SV = saved.sv;
  awayN = saved.awayN || 0;
  awaySec = saved.awaySec || 0;
  pasteN = saved.pasteN || 0;
  copyN = saved.copyN || 0;
  aNext = saved.aNext;
  aErr = saved.aErr;
  order = saved.order;
  sent = saved.sent || false;
  cur = saved.cur || "o1";
  pokus = saved.pokus || novyPokus();
  kod = saved.kod || "";
  startOk = saved.startOk === undefined ? null : saved.startOk;
  TOK = saved.tok || "";
  FB = saved.fb || null;
  applyPick(saved.pick, saved);
  prihlaseny();
  updAway();
  pouziFB();
  if (sent)
    odoslane(ukazka() ? "Toto bola ukážka, výsledky sa nikam neodosielajú." : "Výsledky sú odoslané majstrovi.");
  else {
    log("Štart", "pokračoval po obnovení stránky", "");
    ukazStranu(PART_IDS.find(id => !navBtn(id).hidden));
  }
} else {
  order = shuffle(STEPS.map((_, i) => i));
  applyPick(makePick(""), null);
}
