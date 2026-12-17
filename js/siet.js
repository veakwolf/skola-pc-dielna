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
    go.onclick = async () => {
      go.disabled = true;
      const r = await over({ typ: "nc", id: o.id, s });
      go.disabled = false;
      if (r.chyba) return alertNC(r.chyba);
      const e = r.e || [];
      N.tries[o.id] = (N.tries[o.id] || 0) + 1;
      N.last[o.id] = e;
      if (!e.length) N.ok[o.id] = true;
      log("Návrh siete", o.short, e.length ? e.join(" ") : "odovzdaná, " + ncPrice(o, s) + " €", !e.length);
      save();
      renderNC();
      upd();
    };
}
function alertNC(t) {
  const n = $("#netcfg .act");
  if (n) n.insertAdjacentHTML("afterend", `<div class="res bad"><b>${esc(t)}</b></div>`);
}
const ncStat = () => {
  const N = SV.nc;
  const k = N ? N.o.filter(id => N.ok[id]).length : 0;
  return { ok: k, done: k };
};
