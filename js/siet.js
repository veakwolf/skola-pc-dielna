/* Návrh siete (konfigurátor siete) */
const ncItem = (c, id) => NC_CAT[c].items.find(x => x.id === id);
function ncInit() {
  return { o: shuffle(NC_O.map(o => o.id)).slice(0, 3), cur: 0, sel: {}, ok: {}, tries: {}, last: {} };
}
function ncPrice(o, s) {
  let p = 0;
  for (const c in NC_CAT) {
    const it = s[c] && ncItem(c, s[c]);
    if (it) p += it.p * (c === "ap" ? Math.max(o.ap, 1) : 1);
  }
  return p;
}
function ncCheck(o, s) {
  const e = [],
    g = c => s[c] && ncItem(c, s[c]);
  for (const c in NC_CAT) if (!g(c)) e.push("Nie je vybrané: " + NC_CAT[c].n.replace(/ \(.*\)/, "") + ".");
  if (e.length) return e;
  const sw = g("sw"),
    ap = g("ap"),
    cb = g("cab"),
    op = g("opt"),
    rk = g("rack");
  const need = o.dev + (o.ap || 0) + 1;
  if (sw.ports < need) e.push("Switch nemá dosť portov pre všetky zariadenia aj prepojenie s routerom.");
  if (!sw.gb) e.push("Switch nespĺňa požadovanú rýchlosť siete.");
  const poeW = (o.poeDev || 0) + (ap.poe && o.ap ? ap.poe * o.ap : 0);
  if (o.ap && ap.id === "a0") e.push("Zákazník chce Wi-Fi.");
  if (!o.ap && ap.id !== "a0") e.push("Zákazník Wi-Fi nechce, prístupový bod je navyše.");
  if (o.ap && o.apPoe && ap.id === "a2") e.push("Tento prístupový bod sa na mieste nedá napájať.");
  if (poeW && sw.poe < poeW)
    e.push(sw.poe ? "Switch nemá dosť výkonu PoE pre všetky zariadenia." : "Niektoré zariadenia nebudú mať napájanie.");
  if (!o.cab.includes(cb.cat))
    e.push(cb.cat === 3 ? "Kábel nie je určený pre počítačovú sieť." : "Kábel nespĺňa požiadavky zákazky.");
  if (o.dist) {
    if (op.id === "o0") e.push("Vzdialená budova nie je prepojená.");
    else {
      if (op.mm < o.dist) e.push("Zvolená optika nedosiahne na takú vzdialenosť.");
      if (!sw.sfp) e.push("Do switcha sa nedá zapojiť optický modul.");
    }
  } else if (op.id !== "o0") e.push("Optika je v tejto zákazke zbytočná.");
  if (o.pp) {
    if (rk.pp < o.pp)
      e.push(rk.pp ? "Patch panel nemá dosť portov pre všetky zásuvky." : "Zásuvky nemajú kde byť ukončené.");
  } else if (rk.id !== "q0") e.push("Zákazník rack nechce.");
  const pr = ncPrice(o, s);
  if (pr > o.budget) e.push("Prekročený rozpočet: " + pr + " € z " + o.budget + " €.");
  return e;
}
function renderNC() {
  const N = SV.nc,
    root = $("#netcfg");
  if (!N || !root) return;
  const o = NC_O.find(x => x.id === N.o[N.cur]),
    s = N.sel[o.id] || (N.sel[o.id] = {}),
    done = !!N.ok[o.id];
  root.innerHTML = `<div class="orders">${N.o
    .map((id, i) => {
      const z = NC_O.find(x => x.id === id);
      return `<button data-i="${i}" aria-pressed="${i === N.cur}"><span class="ono">Zákazka ${i + 1}</span><b>${z.short}</b><span class="meta">${N.ok[id] ? '<span class="ok">odovzdaná</span>' : "rozpočet " + z.budget + " €"}</span></button>`;
    })
    .join("")}</div>
 <div class="box" style="padding:16px 18px;margin-top:14px"><h2 style="margin:0 0 6px">${o.short}</h2><p style="margin:0 0 10px">${o.t}</p><p class="mono" style="margin:0">Rozpočet: ${o.budget} €</p></div>
 <div class="box" style="padding:16px 18px;margin-top:14px;display:grid;gap:12px">${Object.entries(NC_CAT)
   .map(
     ([c, C]) =>
       `<label style="display:grid;gap:4px"><b>${C.n}</b><select data-c="${c}" ${done ? "disabled" : ""}><option value="">vyber</option>${C.items.map(it => `<option value="${it.id}" ${s[c] === it.id ? "selected" : ""}>${it.n}${it.p ? " · " + it.p + " €" : ""}</option>`).join("")}</select></label>`
   )
   .join("")}
 <div class="kv" style="margin:0"><span>Spolu</span><b class="num">${ncPrice(o, s)} € z ${o.budget} €</b></div>
 <div class="act"><button class="lnk pri" id="ncGo" ${done ? "disabled" : ""}>Odovzdať zákazku</button> <span class="mono">Pokusy: ${N.tries[o.id] || 0}</span></div>
 ${done ? '<div class="res ok"><b>Zákazka odovzdaná.</b>Návrh spĺňa všetky požiadavky.</div>' : N.last[o.id] ? `<div class="res bad"><b>Zákazník návrh neprijal.</b>${N.last[o.id].map(x => "<br>• " + x).join("")}</div>` : ""}</div>`;
  root.querySelectorAll(".orders button").forEach(
    b =>
      (b.onclick = () => {
        N.cur = +b.dataset.i;
        save();
        renderNC();
      })
  );
  root.querySelectorAll("select").forEach(
    x =>
      (x.onchange = () => {
        s[x.dataset.c] = x.value;
        log("Návrh siete", o.short, NC_CAT[x.dataset.c].n + ": " + (x.value ? ncItem(x.dataset.c, x.value).n : "nič"));
        save();
        renderNC();
      })
  );
  const go = $("#ncGo");
  if (go)
    go.onclick = () => {
      const e = ncCheck(o, s);
      N.tries[o.id] = (N.tries[o.id] || 0) + 1;
      N.last[o.id] = e;
      if (!e.length) N.ok[o.id] = true;
      log("Návrh siete", o.short, e.length ? e.join(" ") : "odovzdaná, " + ncPrice(o, s) + " €", !e.length);
      save();
      renderNC();
      upd();
    };
}
const ncStat = () => {
  const N = SV.nc;
  const k = N ? N.o.filter(id => N.ok[id]).length : 0;
  return { ok: k, done: k };
};
