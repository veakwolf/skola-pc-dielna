/* Správa: kód hodiny, dnešný prehľad a výsledky žiakov.
   Heslo overuje Google skript a vráti dočasné prihlásenie (token). Heslo sa nikde neukladá. */
const $ = s => document.querySelector(s);
const esc = s =>
  String(s ?? "").replace(
    /[&<>"']/g,
    c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
  );
const norm = s =>
  String(s ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
const TKEY = "pcdielna_admin_token";
const VERZIA = 7;
let token = "";
try {
  token = sessionStorage.getItem(TKEY) || "";
} catch (e) {}
const S = {
  kod: "",
  dnes: [],
  rows: [],
  archiv: false,
  sel: new Set(),
  open: new Set(),
  kroky: {},
  sort: ["odoslane", -1]
};

/* ===== spojenie ===== */
async function post(data) {
  const ctrl = new AbortController(),
    t = setTimeout(() => ctrl.abort(), 45000);
  try {
    const r = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ akcia: "admin", token, ...data }),
      signal: ctrl.signal
    });
    return JSON.parse(await r.text());
  } finally {
    clearTimeout(t);
  }
}
const CHYBY = {
  heslo: r =>
    `Nesprávne heslo.${r.zostava > 0 ? ` Zostávajú ${r.zostava} pokusy, potom sa správa na 15 minút zamkne.` : ""}`,
  zamknute: () => "Príliš veľa zlých pokusov. Správa je na 15 minút zamknutá.",
  bez_hesla: () => "V tabuľke nie je nastavené heslo správcu (hárok Nastavenia, bunka B2).",
  relacia: () => "Prihlásenie vypršalo, prihlás sa znova."
};
// volanie s prihlásením; pri chybe ukáže správu a vráti null
async function volaj(data, btn) {
  if (btn) btn.disabled = true;
  try {
    const r = await post(data);
    if (r.ok) return r;
    if (r.chyba === "relacia" || r.chyba === "heslo") odhlas(CHYBY.relacia());
    else sprava((CHYBY[r.chyba] || (() => r.sprava || "Niečo sa pokazilo."))(r));
  } catch (e) {
    sprava("Spojenie s tabuľkou zlyhalo. Skontroluj internet a skús znova.");
  } finally {
    if (btn) btn.disabled = false;
  }
  return null;
}
function sprava(t, ok) {
  const m = $("#aMsg");
  m.hidden = false;
  m.className = "note " + (ok ? "ok" : "bad");
  m.textContent = t;
  clearTimeout(sprava.t);
  sprava.t = setTimeout(() => (m.hidden = true), 8000);
}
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
    d.onclose = () => res("");
    d.showModal();
  });
}

/* ===== prihlásenie ===== */
function ukazPanel() {
  $("#aLogin").hidden = true;
  $("#aPanel").hidden = false;
  $("#aOut").hidden = false;
}
function odhlas(chyba) {
  if (token) post({ op: "odhlas" }).catch(() => {});
  token = "";
  try {
    sessionStorage.removeItem(TKEY);
  } catch (e) {}
  $("#aLogin").hidden = false;
  $("#aPanel").hidden = true;
  $("#aOut").hidden = true;
  $("#aHeslo").value = "";
  $("#aErr").textContent = chyba || "";
  $("#aHeslo").focus();
}
$("#aLogin").onsubmit = async e => {
  e.preventDefault();
  const heslo = $("#aHeslo").value.trim(),
    b = $("#aGo");
  if (!heslo) return;
  b.disabled = true;
  b.textContent = "Overujem…";
  $("#aErr").textContent = "";
  try {
    const r = await post({ op: "prihlas", heslo });
    if (r.ok && !r.token) $("#aStary").hidden = false;
    else if (r.ok) {
      token = r.token;
      try {
        sessionStorage.setItem(TKEY, token);
      } catch (x) {}
      $("#aHeslo").value = "";
      stav(r);
      ukazPanel();
      nacitajVysledky();
    } else $("#aErr").textContent = (CHYBY[r.chyba] || (() => r.sprava || "Prihlásenie zlyhalo."))(r);
  } catch (x) {
    $("#aErr").textContent = "Spojenie s tabuľkou zlyhalo. Skontroluj internet a skús znova.";
  }
  b.disabled = false;
  b.textContent = "Prihlásiť";
};
$("#aOut").onclick = () => odhlas();

/* ===== kód hodiny ===== */
function stav(r) {
  S.kod = r.kod || "";
  S.dnes = r.dnes || [];
  S.verzia = r.verzia || 0;
  S.uvolnene = r.uvolnene || {};
  S.skryte = r.skryte || [];
  $("#aStary").hidden = (r.verzia || 0) >= VERZIA;
  $("#aKod").textContent = S.kod || "vypnutý";
  $("#aKod").classList.toggle("off", !S.kod);
  $("#aCopy").disabled = $("#aLink").disabled = $("#aShow").disabled = !S.kod;
  renderDnes();
  renderOdp();
}
async function nastavKod(kod, btn) {
  const r = await volaj({ op: "kod", kod }, btn);
  if (!r) return;
  stav(r);
  $("#aNovy").value = "";
  sprava(r.kod ? `Kód hodiny je teraz ${r.kod}.` : "Kód je vypnutý, žiaci sa prihlásia bez neho.", true);
}
$("#aSet").onsubmit = e => {
  e.preventDefault();
  const k = $("#aNovy").value.trim();
  if (!k) return sprava("Napíš nový kód alebo použi Vygenerovať nový.");
  nastavKod(k, e.submitter);
};
// bez znakov, ktoré sa na tabuli pletú (0/O, 1/I/L)
$("#aGen").onclick = e => {
  const Z = "ABCDEFGHJKMNPRSTUVXYZ23456789",
    r = crypto.getRandomValues(new Uint8Array(5));
  nastavKod([...r].map(x => Z[x % Z.length]).join(""), e.currentTarget);
};
$("#aOff").onclick = async e => {
  const v = await dialog(
    "Vypnúť kód hodiny?",
    "<p>Prihlásiť sa a odoslať výsledky bude môcť ktokoľvek, kto pozná adresu stránky.</p>",
    [
      ["x", "Zrušiť"],
      ["ok", "Vypnúť", "pri"]
    ]
  );
  if (v === "ok") nastavKod("", e.currentTarget);
};
const kopiruj = async (text, hotovo) => {
  try {
    await navigator.clipboard.writeText(text);
    sprava(hotovo, true);
  } catch (e) {
    sprava("Kopírovanie nefunguje, prepíš kód ručne.");
  }
};
$("#aCopy").onclick = () => kopiruj(S.kod, "Kód je skopírovaný.");
$("#aLink").onclick = () =>
  kopiruj(new URL("index.html#kod=" + encodeURIComponent(S.kod), location.href).href, "Odkaz s vyplneným kódom je skopírovaný.");
$("#aShow").onclick = () => {
  $("#aBoardKod").textContent = S.kod;
  $("#aBoard").hidden = false;
  document.documentElement.requestFullscreen?.().catch(() => {});
};
const zavriTabulu = () => {
  $("#aBoard").hidden = true;
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
};
$("#aBoard").onclick = zavriTabulu;
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && !$("#aBoard").hidden) zavriTabulu();
});

/* ===== správne odpovede: uvoľnenie po triedach ===== */
function renderOdp() {
  const L = TRIEDY.filter(t => S.skryte.includes(t.rezim));
  $("#aOdp").innerHTML = L.length
    ? `<table><tbody>${L.map(t => {
        const u = S.uvolnene[t.trieda + "|" + t.rezim];
        return `<tr><td><b>${esc(t.trieda)}</b></td><td class="${u ? "" : "adm-muted"}">${
          u ? "uvoľnené " + new Date(u).toLocaleString("sk-SK", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" }) : "neuvoľnené"
        }</td><td><div class="act"><button class="lnk pri" data-uv="${esc(t.trieda)}">${u ? "Uvoľniť znova" : "Uvoľniť odpovede"}</button>${
          u ? `<button class="lnk" data-zr="${esc(t.trieda)}">Zrušiť uvoľnenie</button>` : ""
        }</div></td></tr>`;
      }).join("")}</tbody></table>`
    : '<p class="hint">Žiadna trieda nemá skryté odpovede.</p>';
}
$("#aOdp").onclick = async e => {
  const b = e.target.closest("button");
  if (!b) return;
  const uvolni = !!b.dataset.uv,
    t = TRIEDY.find(x => x.trieda === (b.dataset.uv || b.dataset.zr));
  if (uvolni) {
    const v = await dialog(
      `Uvoľniť odpovede pre ${esc(t.trieda)}?`,
      "<p>Správne odpovede si bude môcť zobraziť každý z tejto triedy, kto už prácu odoslal. Uvoľni ich, až keď skončí celá trieda.</p>",
      [
        ["x", "Zrušiť"],
        ["ok", "Uvoľniť", "pri"]
      ]
    );
    if (v !== "ok") return;
  }
  const r = await volaj({ op: "odpovede", trieda: t.trieda, rezim: t.rezim, uvolni }, b);
  if (!r) return;
  stav(r);
  sprava(uvolni ? `Odpovede pre ${t.trieda} sú uvoľnené.` : `Uvoľnenie pre ${t.trieda} je zrušené.`, true);
};

/* ===== dnes ===== */
const casH = iso => (iso ? new Date(iso).toLocaleTimeString("sk-SK", { hour: "2-digit", minute: "2-digit" }) : "–");
const kDnes = z => z.m + "|" + z.p + "|" + z.trieda;
const KOS =
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>';
function renderDnes() {
  const d = S.dnes,
    odoslali = d.filter(z => z.odoslal).length,
    pracuju = d.filter(z => !z.odoslal && z.starty).length;
  S.dsel = new Set([...(S.dsel || [])].filter(k => d.some(z => kDnes(z) === k)));
  $("#aDnesSum").textContent = d.length
    ? `Prihlásených ${d.length}, odoslalo ${odoslali}${pracuju ? `, ešte pracuje ${pracuju}` : ""}`
    : "Dnes sa ešte nikto neprihlásil.";
  const all = d.length && d.every(z => S.dsel.has(kDnes(z)));
  $("#aDnes").innerHTML = d.length
    ? `<thead><tr><th class="cb"><input type="checkbox" id="aDAll" aria-label="Označiť všetkých" ${all ? "checked" : ""}></th><th>Žiak</th><th>Trieda</th><th>Začal</th><th>Odoslal</th><th>Poznámka</th><th></th></tr></thead><tbody>` +
      d
        .map(z => {
          const pozn = [
            ...(z.odoslal && z.kontrola && z.kontrola !== "OK" ? String(z.kontrola).split("; ") : []),
            z.starty > 1 ? `začal ${z.starty}×` : "",
            z.zlyKod ? `zlý kód ${z.zlyKod}×` : "",
            z.odhlasil ? `odhlásil sa bez odoslania` : ""
          ].filter((x, i, a) => x && a.indexOf(x) === i);
          const k = esc(kDnes(z));
          return `<tr${S.dsel.has(kDnes(z)) ? ' class="sel"' : ""}><td class="cb"><input type="checkbox" data-dk="${k}" ${S.dsel.has(kDnes(z)) ? "checked" : ""} aria-label="Označiť"></td><td>${esc(z.meno)}</td><td>${esc(z.trieda)}</td><td class="mono">${casH(z.start)}</td><td class="mono">${
            z.odoslal ? casH(z.odoslal) : '<span class="adm-wait">pracuje</span>'
          }</td><td class="${pozn.length ? "adm-bad" : "adm-muted"}">${esc(pozn.join("; ") || "–")}</td><td class="adm-del"><button class="adm-ico" data-dz="${k}" title="Odstrániť zo zoznamu" aria-label="Odstrániť ${esc(z.meno)}">${KOS}</button></td></tr>`;
        })
        .join("") +
      "</tbody>"
    : "";
  $("#aDnesBulk").hidden = !S.dsel.size;
  $("#aDnesN").textContent = `Označení: ${S.dsel.size}`;
}
async function zmazDnes(keys, btn) {
  const L = S.dnes.filter(z => keys.includes(kDnes(z)));
  if (!L.length) return;
  if ((S.verzia || 0) < 5)
    return sprava("Na mazanie treba aktualizovať skript v Google Tabuľke (návod je hore na stránke).", false);
  const odosl = L.filter(z => z.odoslal).length;
  const v = await dialog(
    L.length === 1 ? `Odstrániť ${esc(L[0].meno)} zo zoznamu?` : `Odstrániť ${L.length} žiakov zo zoznamu?`,
    `<ul class="adm-dlist">${L.map(z => `<li>${esc(z.meno)}, ${esc(z.trieda)}</li>`).join("")}</ul>` +
      `<p>Zmažú sa ich dnešné prihlásenia${odosl ? " <b>aj dnešné odovzdania so záznamom krokov</b>" : ""}. Nedá sa to vrátiť.</p>`,
    [
      ["x", "Zrušiť"],
      ["ok", "Odstrániť", "danger"]
    ]
  );
  if (v !== "ok") return;
  const r = await volaj({ op: "zmazDnes", ziaci: L.map(z => ({ m: z.m, p: z.p, t: z.trieda })) }, btn);
  if (!r) return;
  keys.forEach(k => S.dsel.delete(k));
  stav(r);
  sprava(`Odstránené: ${r.starty} prihlásení${r.odovzdania ? `, ${r.odovzdania} odovzdaní a ${r.kroky} krokov` : ""}.`, true);
  nacitajVysledky();
}
$("#aDnes").onclick = e => {
  const t = e.target;
  if (t.id === "aDAll") {
    S.dnes.forEach(z => (t.checked ? S.dsel.add(kDnes(z)) : S.dsel.delete(kDnes(z))));
    return renderDnes();
  }
  if (t.dataset.dk) {
    t.checked ? S.dsel.add(t.dataset.dk) : S.dsel.delete(t.dataset.dk);
    return renderDnes();
  }
  const b = t.closest("button[data-dz]");
  if (b) zmazDnes([b.dataset.dz], b);
};
$("#aDnesDel").onclick = e => zmazDnes([...S.dsel], e.currentTarget);
$("#aDnesNone").onclick = () => {
  S.dsel.clear();
  renderDnes();
};
async function obnovDnes(btn) {
  const r = await volaj({ op: "stav" }, btn);
  if (r) stav(r);
}
$("#aRefresh").onclick = e => {
  obnovDnes(e.currentTarget);
  nacitajVysledky();
};
// počas hodiny sa prehľad obnovuje sám každú minútu
setInterval(() => {
  if (token && !document.hidden && !$("#aPanel").hidden) obnovDnes();
}, 60000);

/* ===== výsledky ===== */
const POLIA = [
  ["odoslane", "Odoslané"],
  ["meno", "Meno"],
  ["priezvisko", "Priezvisko"],
  ["trieda", "Trieda"],
  ["rezim", "Režim"],
  ["zaciatok", "Začiatok"],
  ["koniec", "Koniec"],
  ["minut", "Minút"],
  ["zostavy", "Zostavy"],
  ["montaz_hotova", "Montáž hotová"],
  ["montaz_chyby", "Montáž chyby"],
  ["bios", "BIOS správne"],
  ["bios_spolu", "BIOS spolu"],
  ["servis", "Servis správne"],
  ["servis_spolu", "Servis spolu"],
  ["chyby", "Chybných krokov"],
  ["odchody", "Odchody zo stránky"],
  ["odchody_s", "Mimo stránky (s)"],
  ["vlozene", "Vložený text"],
  ["kopie", "Skopírovaný text"],
  ["starty", "Štarty"],
  ["kontrola", "Kontrola"],
  ["suhrn", "Súhrn"]
];
const n = v => (v === "" || v == null ? null : Number(v));
// úspešnosť v otázkach (BIOS/teória + servis/poruchy), rovnako merateľná vo všetkých režimoch
function otazky(r) {
  const a = (n(r.bios) || 0) + (n(r.servis) || 0),
    b = (n(r.bios_spolu) || 0) + (n(r.servis_spolu) || 0);
  return b ? { a, b, p: Math.round((a / b) * 100) } : null;
}
/* Podozrenie z pomoci (AI, vyhľadávač, spolužiak). Je to len upozornenie, nie dôkaz:
   každý signál pridá body, od 3 bodov "pozor", od 6 "podozrivé". */
function podozrenie(r) {
  const d = [],
    g = r.signaly || {};
  let b = 0;
  const add = (body, text) => {
    b += body;
    d.push(text);
  };
  const odch = n(r.odchody) || 0,
    sek = n(r.odchody_s) || 0,
    vl = n(r.vlozene) || 0,
    kp = n(r.kopie) || g.kopie || 0;
  if (odch) add(Math.min(odch, 4), `odišiel zo stránky ${odch}× (spolu ${fmtDlzka(sek)})`);
  if (sek >= 180) add(2, "dlho mimo stránky");
  if (g.poOdchodeSpravne >= 2)
    add(Math.min(g.poOdchodeSpravne, 4), `${g.poOdchodeSpravne}× sa vrátil na stránku a hneď odpovedal správne`);
  if (kp) add(Math.min(kp * 2, 4), `skopíroval text ${kp}×`);
  if (vl) add(Math.min(vl * 2, 4), `vložil text ${vl}×`);
  if (g.rychle >= 3) add(2, `${g.rychle} správnych odpovedí do 3 s (rýchlejšie, než sa dá prečítať otázka)`);
  const o = otazky(r),
    min = n(r.minut);
  if (o && o.p >= 90 && min !== null && min > 0 && min * 60 < o.b * 25) add(2, `takmer všetko správne za ${min} min`);
  if (n(r.starty) > 1) add(2, `začal ${r.starty}×`);
  const dev = String(r.suhrn || "").match(/Nástroje pre vývojárov: (\d+)/);
  if (dev) add(6, `otvoril nástroje pre vývojárov (F12) ${dev[1]}×`);
  if (r.kontrola && r.kontrola !== "OK")
    String(r.kontrola)
      .split("; ")
      .forEach(k => /začal/.test(k) || add(3, k));
  return { b, uroven: b >= 6 ? 2 : b >= 3 ? 1 : 0, dovody: d };
}
const fmtDlzka = s => (s >= 60 ? Math.floor(s / 60) + " min " + (s % 60) + " s" : s + " s");
const podozrive = r => podozrenie(r).uroven > 0;
const IKONA = u =>
  `<svg class="adm-warn u${u}" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.5 15 14H1z" fill="currentColor"/><path d="M8 6v4M8 11.6v.4" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/></svg>`;
const datum = iso =>
  iso
    ? new Date(iso).toLocaleString("sk-SK", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" })
    : "–";

async function nacitajVysledky() {
  $("#aVys").innerHTML = '<tbody><tr><td class="hint">Načítavam…</td></tr></tbody>';
  const r = await volaj({ op: "vysledky", archiv: S.archiv });
  if (!r) return;
  if (!r.riadky) {
    $("#aStary").hidden = false;
    $("#aVys").innerHTML = "";
    return;
  }
  S.rows = r.riadky;
  S.sel.clear();
  const tr = [...new Set(S.rows.map(x => String(x.trieda)).filter(Boolean))].sort((a, b) => a.localeCompare(b, "sk")),
    cur = $("#fTr").value;
  $("#fTr").innerHTML = '<option value="">Všetky</option>' + tr.map(t => `<option>${esc(t)}</option>`).join("");
  if (tr.includes(cur)) $("#fTr").value = cur;
  renderVys();
}
function zobrazene() {
  const t = $("#fTr").value,
    dni = +$("#fOb").value,
    q = norm($("#fQ").value.trim()),
    bad = $("#fBad").checked;
  let od = 0;
  if (dni === 1) od = new Date().setHours(0, 0, 0, 0);
  else if (dni) od = Date.now() - dni * 86400000;
  const [k, dir] = S.sort;
  const val = r =>
    k === "otazky"
      ? (otazky(r) || { p: -1 }).p
      : k === "pod"
        ? podozrenie(r).b
        : k === "ziak"
          ? norm(r.priezvisko + " " + r.meno)
          : k === "odoslane"
            ? new Date(r.odoslane).getTime()
            : (n(r[k]) ?? norm(r[k]));
  return S.rows
    .filter(
      r =>
        (!t || String(r.trieda) === t) &&
        (!od || new Date(r.odoslane).getTime() >= od) &&
        (!q || norm(r.meno + " " + r.priezvisko).includes(q)) &&
        (!bad || podozrive(r))
    )
    .sort((a, b) => (val(a) > val(b) ? 1 : val(a) < val(b) ? -1 : 0) * dir);
}
function detail(r) {
  const casti = r.suhrn ? String(r.suhrn).split(" | ") : [],
    o = otazky(r);
  const kv = (l, v) => (v === "" || v == null ? "" : `<div><span>${l}</span><b>${esc(v)}</b></div>`);
  const kroky = S.kroky[r.id],
    pz = podozrenie(r);
  return `<div class="adm-det">
    ${pz.dovody.length ? `<div class="adm-sig u${pz.uroven}"><h3>${IKONA(Math.max(pz.uroven, 1))} ${pz.uroven === 2 ? "Podozrivé" : pz.uroven === 1 ? "Pozor" : "Drobné signály"} <span class="hint">(${pz.b} b.)</span></h3><ul>${pz.dovody.map(x => `<li>${esc(x)}</li>`).join("")}</ul><p class="hint">Je to len upozornenie, nie dôkaz. Pozri záznam krokov: kedy odišiel, čo skopíroval a čo odpovedal hneď po návrate.</p></div>` : ""}
    ${casti.length ? `<div><h3>Výsledky</h3><ul class="adm-suhrn">${casti.map(c => `<li>${esc(c)}</li>`).join("")}</ul></div>` : ""}
    <div class="adm-kv">
      ${kv("Režim", r.rezim)}${kv("Začiatok", datum(r.zaciatok))}${kv("Koniec", datum(r.koniec))}${kv("Minút", r.minut)}
      ${kv("Zostavy", r.zostavy)}${kv("Montáž hotová", r.montaz_hotova)}${kv("Montáž chyby", r.montaz_chyby)}
      ${o ? kv("Otázky", `${o.a} / ${o.b} (${o.p} %)`) : ""}${kv("BIOS / teória", r.bios_spolu !== "" ? `${r.bios} / ${r.bios_spolu}` : "")}
      ${kv("Servis / poruchy", r.servis_spolu !== "" ? `${r.servis} / ${r.servis_spolu}` : "")}${kv("Chybných krokov", r.chyby)}
      ${kv("Odchody zo stránky", r.odchody !== "" ? `${r.odchody}× (${r.odchody_s || 0} s)` : "")}${kv("Vložený text", r.vlozene)}${kv("Skopírovaný text", r.kopie)}${kv("Štarty", r.starty)}
      ${kv("Kontrola", r.kontrola)}
    </div>
    <div class="adm-kroky">${
      kroky === undefined
        ? `<button class="lnk" data-kroky="${esc(r.id)}">Zobraziť záznam krokov</button>`
        : kroky === null
          ? '<p class="hint">Načítavam kroky…</p>'
          : kroky.length
            ? `<h3>Záznam krokov (${kroky.length})</h3><ol class="adm-log">${kroky
                .map(
                  k =>
                    `<li class="${k.cast === "Dozor" ? "dozor" : k.ok === "nie" ? "bad" : k.ok === "áno" ? "ok" : ""}"><span class="mono">${esc(fmtSec(k.sec))}</span><b>${esc(k.cast)}</b><span>${esc(k.akcia)}${k.detail ? " – " + esc(k.detail) : ""}</span></li>`
                )
                .join("")}</ol>`
            : '<p class="hint">K tomuto odovzdaniu sa nenašli žiadne kroky.</p>'
    }</div></div>`;
}
const fmtSec = s => {
  s = +s || 0;
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
};
function renderVys() {
  const L = zobrazene(),
    vid = new Set(L.map(r => r.id));
  [...S.sel].forEach(id => vid.has(id) || S.sel.delete(id));
  const pct = L.map(otazky).filter(Boolean),
    min = L.map(r => n(r.minut)).filter(x => x !== null);
  $("#aStat").textContent = L.length
    ? `${L.length} ${L.length === 1 ? "odovzdanie" : L.length < 5 ? "odovzdania" : "odovzdaní"}` +
      (pct.length ? ` · otázky priemerne ${Math.round(pct.reduce((a, x) => a + x.p, 0) / pct.length)} %` : "") +
      (min.length ? ` · priemerne ${Math.round(min.reduce((a, x) => a + x, 0) / min.length)} min` : "") +
      (L.filter(podozrive).length ? ` · s upozornením ${L.filter(podozrive).length}` : "")
    : "";
  const th = (k, t) =>
    `<th class="sort${S.sort[0] === k ? (S.sort[1] > 0 ? " asc" : " desc") : ""}" data-s="${k}">${t}</th>`;
  const all = L.length && L.every(r => S.sel.has(r.id));
  $("#aVys").innerHTML = L.length
    ? `<thead><tr><th class="cb"><input type="checkbox" id="aAll" aria-label="Označiť všetky" ${all ? "checked" : ""}></th>${th("odoslane", "Odoslané")}${th("ziak", "Žiak")}${th("trieda", "Trieda")}${th("otazky", "Otázky")}${th("chyby", "Chyby")}${th("minut", "Čas")}${th("odchody", "Mimo stránky")}${th("pod", "Podozrenie")}</tr></thead><tbody>` +
      L.map(r => {
        const o = otazky(r),
          open = S.open.has(r.id),
          pz = podozrenie(r),
          odch = n(r.odchody);
        return (
          `<tr class="row${open ? " open" : ""}${S.sel.has(r.id) ? " sel" : ""}" data-id="${esc(r.id)}">
          <td class="cb"><input type="checkbox" data-cb="${esc(r.id)}" ${S.sel.has(r.id) ? "checked" : ""} aria-label="Označiť"></td>
          <td class="mono">${datum(r.odoslane)}</td><td>${pz.uroven ? IKONA(pz.uroven) : ""}<b>${esc(r.priezvisko)}</b> ${esc(r.meno)}</td><td>${esc(r.trieda)}</td>
          <td>${o ? `<span class="adm-bar"><i style="width:${o.p}%" class="${o.p >= 75 ? "g" : o.p >= 50 ? "m" : "b"}"></i></span><span class="mono">${o.a}/${o.b}</span>` : "–"}</td>
          <td class="mono">${esc(r.chyby)}</td><td class="mono">${r.minut !== "" ? esc(r.minut) + " min" : "–"}</td>
          <td class="mono">${odch === null ? "–" : odch ? `${odch}× · ${fmtDlzka(n(r.odchody_s) || 0)}` : "0"}</td>
          <td class="adm-pz u${pz.uroven}" title="${esc(pz.dovody.join("\n"))}">${pz.uroven === 2 ? "podozrivé" : pz.uroven === 1 ? "pozor" : "–"}${pz.uroven ? `<small>${esc(pz.dovody[0])}${pz.dovody.length > 1 ? ` a ďalšie (${pz.dovody.length - 1})` : ""}</small>` : ""}</td></tr>` +
          (open ? `<tr class="det"><td colspan="9">${detail(r)}</td></tr>` : "")
        );
      }).join("") +
      "</tbody>"
    : `<tbody><tr><td class="hint">${S.rows.length ? "Filtru nezodpovedá žiadne odovzdanie." : S.archiv ? "Archív je prázdny." : "Zatiaľ žiadne odovzdania."}</td></tr></tbody>`;
  $("#aBulk").hidden = !S.sel.size;
  $("#aSel").textContent = `Označené: ${S.sel.size}`;
  $("#aArch").hidden = S.archiv;
  $("#aCsvAll").disabled = !L.length;
}
$("#aVys").onclick = async e => {
  const t = e.target;
  if (t.id === "aAll") {
    zobrazene().forEach(r => (t.checked ? S.sel.add(r.id) : S.sel.delete(r.id)));
    return renderVys();
  }
  if (t.dataset.cb) {
    t.checked ? S.sel.add(t.dataset.cb) : S.sel.delete(t.dataset.cb);
    return renderVys();
  }
  const s = t.closest("th[data-s]");
  if (s) {
    S.sort = [
      s.dataset.s,
      S.sort[0] === s.dataset.s ? -S.sort[1] : ["odoslane", "pod", "odchody"].includes(s.dataset.s) ? -1 : 1
    ];
    return renderVys();
  }
  if (t.dataset.kroky) {
    const id = t.dataset.kroky;
    S.kroky[id] = null;
    renderVys();
    const r = await volaj({ op: "kroky", id, archiv: S.archiv });
    S.kroky[id] = r ? r.kroky : undefined;
    return renderVys();
  }
  const row = t.closest("tr.row");
  if (row && !t.closest(".cb")) {
    const id = row.dataset.id;
    S.open.has(id) ? S.open.delete(id) : S.open.add(id);
    renderVys();
  }
};
["#fTr", "#fOb", "#fBad"].forEach(s => ($(s).onchange = renderVys));
$("#fQ").oninput = renderVys;
document.querySelectorAll(".seg2 button").forEach(
  b =>
    (b.onclick = () => {
      S.archiv = b.dataset.z === "1";
      document.querySelectorAll(".seg2 button").forEach(x => x.setAttribute("aria-pressed", x === b));
      S.open.clear();
      S.kroky = {};
      nacitajVysledky();
    })
);
$("#aNone").onclick = () => {
  S.sel.clear();
  renderVys();
};

/* hromadné akcie */
function csv(rows) {
  // bunky začínajúce = + - @ by Excel bral ako vzorec
  const c = v => {
    let s = String(v ?? "");
    if (/^[=+\-@]/.test(s)) s = "'" + s;
    return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const head = [...POLIA.map(p => p[1]), "Otázky %", "Podozrenie", "Dôvody"];
  const lines = rows.map(r =>
    [
      ...POLIA.map(([k]) => (k === "odoslane" || k === "zaciatok" || k === "koniec" ? datum(r[k]) : r[k])),
      (otazky(r) || {}).p ?? "",
      ["", "pozor", "podozrivé"][podozrenie(r).uroven],
      podozrenie(r).dovody.join(", ")
    ]
      .map(c)
      .join(";")
  );
  const blob = new Blob(["﻿" + [head.map(c).join(";"), ...lines].join("\r\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a"),
    t = $("#fTr").value;
  a.href = URL.createObjectURL(blob);
  a.download = `vysledky${t ? "-" + t.replace(/\W+/g, "") : ""}-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const vybrane = () => S.rows.filter(r => S.sel.has(r.id));
$("#aCsv").onclick = () => csv(vybrane());
$("#aCsvAll").onclick = () => csv(zobrazene());
const zoznam = L =>
  `<ul class="adm-dlist">${L.slice(0, 8)
    .map(r => `<li>${esc(r.priezvisko)} ${esc(r.meno)}, ${esc(r.trieda)} – ${datum(r.odoslane)}</li>`)
    .join("")}${L.length > 8 ? `<li>a ďalších ${L.length - 8}</li>` : ""}</ul>`;
async function hromadne(op, btn) {
  const L = vybrane();
  if (!L.length) return;
  const arch = op === "archivuj";
  const v = await dialog(
    arch ? `Archivovať ${L.length} odovzdaní?` : `Natrvalo zmazať ${L.length} odovzdaní?`,
    zoznam(L) +
      (arch
        ? "<p>Presunú sa aj s krokmi do hárkov Archív – Odovzdania a Archív – Kroky. Nájdeš ich tu pod Archív.</p>"
        : "<p><b>Zmažú sa aj s celým záznamom krokov a nedá sa to vrátiť.</b> Ak si ich chceš nechať, radšej ich archivuj.</p>"),
    [
      ["x", "Zrušiť"],
      ["ok", arch ? "Archivovať" : "Zmazať natrvalo", arch ? "pri" : "danger"]
    ]
  );
  if (v !== "ok") return;
  const r = await volaj({ op, ids: L.map(x => x.id), archiv: S.archiv }, btn);
  if (!r) return;
  sprava(`${arch ? "Archivované" : "Zmazané"}: ${r.odovzdania} odovzdaní a ${r.kroky} krokov.`, true);
  S.open.clear();
  await nacitajVysledky();
  obnovDnes();
}
$("#aArch").onclick = e => hromadne("archivuj", e.currentTarget);
$("#aDel").onclick = e => hromadne("zmaz", e.currentTarget);

/* ===== štart: prihlásenie z tejto karty ostane, kým ju nezavrieš ===== */
if (token)
  volaj({ op: "stav" }).then(r => {
    if (!r) return;
    stav(r);
    ukazPanel();
    nacitajVysledky();
  });
