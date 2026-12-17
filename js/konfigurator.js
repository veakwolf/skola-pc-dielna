/* Konfigurátor zostavy PC */
/* ikony kategórií */
const IC = {
  cpu: '<rect x="5" y="5" width="10" height="10" rx="1" stroke="currentColor" stroke-width="1.5"/><rect x="8" y="8" width="4" height="4" fill="currentColor"/><path d="M7 2v2M10 2v2M13 2v2M7 16v2M10 16v2M13 16v2M2 7h2M2 10h2M2 13h2M16 7h2M16 10h2M16 13h2" stroke="currentColor" stroke-width="1.3"/>',
  board:
    '<rect x="2.5" y="2.5" width="15" height="15" rx="1" stroke="currentColor" stroke-width="1.5"/><rect x="6" y="5" width="5" height="5" stroke="currentColor" stroke-width="1.3"/><path d="M13.5 4.5v6M15.5 4.5v6M5 13.5h10" stroke="currentColor" stroke-width="1.3"/>',
  ram: '<rect x="1.5" y="6" width="17" height="7" rx="1" stroke="currentColor" stroke-width="1.5"/><path d="M4 8.5h2.5v2H4zM8 8.5h2.5v2H8zM12 8.5h2.5v2H12z" fill="currentColor"/><path d="M4 13v2M7 13v2M10 13v2M13 13v2M16 13v2" stroke="currentColor" stroke-width="1.2"/>',
  gpu: '<rect x="1.5" y="5" width="17" height="9" rx="1" stroke="currentColor" stroke-width="1.5"/><circle cx="7" cy="9.5" r="2.5" stroke="currentColor" stroke-width="1.3"/><circle cx="13.5" cy="9.5" r="2.5" stroke="currentColor" stroke-width="1.3"/><path d="M4 14v2.5h8" stroke="currentColor" stroke-width="1.3"/>',
  storage:
    '<rect x="2" y="7" width="16" height="6" rx="1" stroke="currentColor" stroke-width="1.5"/><path d="M5 9.5h5" stroke="currentColor" stroke-width="1.3"/><circle cx="15" cy="10" r="1" fill="currentColor"/>',
  cooler:
    '<circle cx="10" cy="10" r="7.5" stroke="currentColor" stroke-width="1.5"/><path d="M10 10c0-3 1.5-4.5 3-4.5M10 10c3 0 4.5 1.5 4.5 3M10 10c0 3-1.5 4.5-3 4.5M10 10c-3 0-4.5-1.5-4.5-3" stroke="currentColor" stroke-width="1.3"/>',
  psu: '<rect x="2" y="4" width="16" height="12" rx="1" stroke="currentColor" stroke-width="1.5"/><circle cx="8" cy="10" r="3.5" stroke="currentColor" stroke-width="1.3"/><path d="M14 7.5v5" stroke="currentColor" stroke-width="1.3"/>',
  case: '<rect x="5" y="1.5" width="10" height="17" rx="1" stroke="currentColor" stroke-width="1.5"/><circle cx="10" cy="5" r="1.2" fill="currentColor"/><path d="M7.5 9h5M7.5 11.5h5" stroke="currentColor" stroke-width="1.2"/>'
};
const ico = k => `<svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">${IC[k]}</svg>`;

let ORDERS = [],
  BIOS = [],
  DIAG = [];
let cur = "o1",
  activeCat = "cpu";
const lastEval = {},
  tries = {};
const builds = {};
const passed = {};
const get = (c, id) => P[c].find(x => x.id === id);
function parts(b) {
  return {
    cpu: get("cpu", b.cpu),
    board: get("board", b.board),
    ram: get("ram", b.ram),
    gpu: get("gpu", b.gpu),
    cooler: get("cooler", b.cooler),
    psu: get("psu", b.psu),
    cas: get("case", b.case),
    st: b.storage.map(id => get("storage", id))
  };
}
const draw = x => (x.cpu ? x.cpu.w : 0) + (x.gpu ? x.gpu.w : 0) + 100;
const need = x => Math.ceil((draw(x) * 1.25) / 10) * 10;
function price(b) {
  let t = 0;
  CATS.forEach(c => {
    if (c.multi) b.storage.forEach(id => (t += get("storage", id).p));
    else if (b[c.k]) t += get(c.k, b[c.k]).p;
  });
  return t;
}

function evaluate(b, o) {
  const x = parts(b),
    C = [],
    R = [];
  const add = (a, cond, ok, bad, wait) =>
    a.push(cond === null ? { s: "wait", t: wait } : { s: cond ? "ok" : "bad", t: cond ? ok : bad });
  const missing = CATS.filter(c => (c.multi ? !b.storage.length : !b[c.k])).map(c => c.n.toLowerCase());
  if (missing.length) C.push({ s: "bad", t: "Chýba: " + missing.join(", ") + "." });
  add(
    C,
    x.cpu && x.board ? x.cpu.socket === x.board.socket : null,
    "Socket procesora a dosky sedí.",
    `Procesor má socket ${x.cpu?.socket}, doska ${x.board?.socket}.`,
    "Socket procesora a dosky"
  );
  add(
    C,
    x.cpu && x.board ? x.cpu.w <= x.board.maxCpuW : null,
    "Doska napája procesor bez problémov.",
    `Doska ${x.board?.n} zvládne procesor do ${x.board?.maxCpuW} W, tento má ${x.cpu?.w} W.`,
    "Napájanie procesora na doske"
  );
  add(
    C,
    x.ram && x.board ? x.ram.type === x.board.ram : null,
    "Typ pamäte sedí s doskou.",
    `Doska má sloty ${x.board?.ram}, pamäť je ${x.ram?.type}.`,
    "Typ pamäte"
  );
  add(
    C,
    x.ram && x.board ? x.ram.gb <= x.board.maxRam : null,
    "Doska podporuje kapacitu RAM.",
    `Doska podporuje najviac ${x.board?.maxRam} GB RAM.`,
    "Kapacita RAM"
  );
  const nv = x.st.filter(s => s.nvme).length;
  add(
    C,
    x.board && x.st.length ? nv <= x.board.m2 : null,
    "M.2 disky sa zmestia do slotov.",
    `Máš ${nv}× M.2 disk, doska má ${x.board?.m2} M.2 slot.`,
    "Počet M.2 slotov"
  );
  add(
    C,
    x.board && x.cas ? x.cas.forms.includes(x.board.form) : null,
    "Doska sa zmestí do skrinky.",
    `Doska formátu ${x.board?.form} sa do skrinky ${x.cas?.n} nezmestí.`,
    "Formát dosky a skrinky"
  );
  add(
    C,
    x.gpu && x.cas ? x.gpu.len <= x.cas.gpuMax : null,
    "Grafická karta sa zmestí do skrinky.",
    `Karta má ${x.gpu?.len} mm, skrinka zmestí ${x.cas?.gpuMax} mm.`,
    "Dĺžka grafickej karty"
  );
  add(
    C,
    x.cpu && x.cooler ? x.cooler.w >= x.cpu.w : null,
    "Chladič uchladí procesor.",
    `Chladič uchladí ${x.cooler?.w} W, procesor má ${x.cpu?.w} W.`,
    "Chladič a TDP procesora"
  );
  add(
    C,
    x.psu && x.cpu && x.gpu ? x.psu.w >= need(x) : null,
    "Zdroj má dostatočný výkon.",
    `Treba aspoň ${need(x)} W, zdroj má ${x.psu?.w} W.`,
    "Výkon zdroja"
  );
  add(
    C,
    x.cpu && x.gpu ? x.cpu.igpu || x.gpu.tier > 0 : null,
    "Počítač bude mať obraz.",
    "Procesor nemá integrovanú grafiku a chýba grafická karta. Monitor nebude mať signál.",
    "Výstup obrazu"
  );
  const rq = o.req,
    p = price(b),
    tb = x.st.reduce((a, s) => a + s.tb, 0);
  R.push({
    s: p <= o.budget ? "ok" : "bad",
    t: p <= o.budget ? "Cena je v rozpočte." : `Rozpočet je prekročený o ${p - o.budget} €.`
  });
  add(
    R,
    x.ram ? x.ram.gb >= rq.ramMin : null,
    `RAM ${x.ram?.gb} GB.`,
    `RAM ${x.ram?.gb} GB, zákazník chce aspoň ${rq.ramMin} GB.`,
    `RAM aspoň ${rq.ramMin} GB`
  );
  add(
    R,
    x.st.length ? tb >= rq.storMin : null,
    `Úložisko spolu ${tb} TB.`,
    `Úložisko ${tb} TB, treba aspoň ${rq.storMin} TB.`,
    `Úložisko aspoň ${rq.storMin} TB`
  );
  add(
    R,
    x.st.length ? x.st.some(s => s.nvme) : null,
    "Systém bude na SSD.",
    "Chýba SSD. Systém na HDD bude pomalý.",
    "Systémový disk SSD"
  );
  if (rq.gpuTier)
    add(
      R,
      x.gpu ? x.gpu.tier >= rq.gpuTier : null,
      "Grafická karta má požadovaný výkon.",
      "Grafická karta je na požiadavky slabá.",
      "Výkon grafickej karty"
    );
  if (rq.small)
    add(
      R,
      x.cas ? !!x.cas.small : null,
      "Skrinka je malá, zmestí sa pod pult.",
      "Zákazník chce malú skrinku pod pult.",
      "Malá skrinka"
    );
  if (rq.coresMin)
    add(
      R,
      x.cpu ? x.cpu.cores >= rq.coresMin : null,
      `Procesor má ${x.cpu?.cores} jadier.`,
      `Procesor má ${x.cpu?.cores} jadier, treba aspoň ${rq.coresMin}.`,
      `Procesor aspoň ${rq.coresMin} jadier`
    );
  return { C, R, ok: [...C, ...R].every(i => i.s === "ok") };
}

function renderOrders() {
  $("#orders").innerHTML = ORDERS.map(
    o =>
      `<button data-o="${o.id}" aria-pressed="${o.id === cur}"><span class="ono">${o.no}${passed[o.id] ? ' · <span class="ok">odovzdané</span>' : ""}</span><b>${o.short}</b><span class="meta">rozpočet ${o.budget} €</span></button>`
  ).join("");
  $("#orders")
    .querySelectorAll("button")
    .forEach(
      b =>
        (b.onclick = () => {
          cur = b.dataset.o;
          $("#smsg").hidden = true;
          renderCfg();
        })
    );
  const o = ORDERS.find(x => x.id === cur);
  $("#req").innerHTML =
    `<span class="lbl">Zákazník</span><p><b>${o.who}</b></p><span class="lbl">Požiadavka</span><p>${o.text}</p>`;
}
function renderBuild() {
  const b = builds[cur];
  $("#build").innerHTML =
    `<thead><tr><th>Komponent</th><th>Výber</th><th style="text-align:right">Cena</th><th></th></tr></thead><tbody>` +
    CATS.map(c => {
      let sel,
        pr = "";
      if (c.multi) {
        const l = b.storage.map(id => get("storage", id));
        sel = l.length ? l.map(x => `<b>${x.n}</b>`).join("<br>") : "nevybraté";
        pr = l.length ? l.reduce((a, x) => a + x.p, 0) + " €" : "";
      } else {
        const x = b[c.k] && get(c.k, b[c.k]);
        sel = x ? `<b>${x.n}</b>` : "nevybraté";
        pr = x ? x.p + " €" : "";
      }
      const has = c.multi ? b.storage.length : b[c.k];
      return `<tr class="${activeCat === c.k ? "active" : ""}"><td><span class="cat">${ico(c.k)}${c.n}</span></td><td class="pick">${sel}</td><td class="pr mono num">${pr}</td><td style="text-align:right">${has && !c.multi ? `<button class="lnk x" data-rm="${c.k}" aria-label="Odobrať"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>` : ""}<button class="lnk${has ? "" : " pri"}" data-c="${c.k}">${has ? "Zmeniť" : "Vybrať"}</button></td></tr>`;
    }).join("") +
    "</tbody>";
  $("#build")
    .querySelectorAll("[data-c]")
    .forEach(
      e =>
        (e.onclick = () => {
          activeCat = e.dataset.c;
          renderCfg();
          $("#catBox").scrollIntoView({ behavior: "smooth", block: "nearest" });
        })
    );
  $("#build")
    .querySelectorAll("[data-rm]")
    .forEach(
      e =>
        (e.onclick = () => {
          if (passed[cur]) delete passed[cur];
          log(
            "Konfigurátor " + ORDERS.find(o => o.id === cur).no,
            "odobral",
            CATS.find(c => c.k === e.dataset.rm).n + ": " + get(e.dataset.rm, builds[cur][e.dataset.rm]).n
          );
          delete builds[cur][e.dataset.rm];
          renderCfg();
        })
    );
}
const ttip = document.createElement("div");
ttip.id = "ttip";
ttip.hidden = true;
document.body.appendChild(ttip);
function showTip(el) {
  const t = el.querySelector(".tt");
  if (!t) return;
  ttip.textContent = t.textContent;
  ttip.hidden = false;
  const r = el.getBoundingClientRect(),
    w = ttip.offsetWidth,
    h = ttip.offsetHeight;
  let x = r.left + r.width / 2 - w / 2;
  x = Math.max(8, Math.min(x, innerWidth - w - 8));
  let y = r.bottom + 8;
  if (y + h > innerHeight - 8) y = r.top - h - 8;
  ttip.style.left = x + "px";
  ttip.style.top = y + "px";
}
function hideTip() {
  ttip.hidden = true;
}
["mouseover", "focusin"].forEach(ev =>
  document.addEventListener(ev, e => {
    const el = e.target.closest && e.target.closest(".tip");
    if (el) showTip(el);
  })
);
["mouseout", "focusout"].forEach(ev =>
  document.addEventListener(ev, e => {
    if (e.target.closest && e.target.closest(".tip")) hideTip();
  })
);
document.addEventListener("click", e => {
  const el = e.target.closest && e.target.closest(".tip");
  el ? showTip(el) : hideTip();
});
addEventListener("scroll", hideTip, true);
const tip = t =>
  t ? `<span class="tip" tabindex="0" aria-label="Vysvetlivka">?<span class="tt">${t}</span></span>` : "";
function renderCat() {
  const c = CATS.find(x => x.k === activeCat),
    b = builds[cur];
  $("#catTitle").textContent = c.n;
  $("#catHint").textContent = c.multi ? "Môžeš pridať až 3 disky." : P[c.k].length + " položiek";
  $("#catTable").innerHTML =
    `<thead><tr><th>Názov</th>${c.cols.map(h => `<th>${h[0]}${tip(TIPS[c.k + ":" + h[0]])}</th>`).join("")}<th style="text-align:right">Cena</th><th></th></tr></thead><tbody>` +
    P[c.k]
      .map(p => {
        const on = c.multi ? b.storage.includes(p.id) : b[c.k] === p.id;
        return `<tr class="${on ? "sel" : ""}"><td class="nm">${p.n}</td>${c.cols.map(h => `<td>${h[1](p)}</td>`).join("")}<td class="pr num">${p.p} €</td><td style="text-align:right"><button class="lnk${on ? "" : " pri"}" data-p="${p.id}">${on ? "Odobrať" : "Pridať"}</button></td></tr>`;
      })
      .join("") +
    "</tbody>";
  $("#catTable")
    .querySelectorAll("[data-p]")
    .forEach(
      e =>
        (e.onclick = () => {
          const id = e.dataset.p;
          const pn = get(c.k, id).n,
            on0 = c.multi ? b.storage.includes(id) : b[c.k] === id;
          log("Konfigurátor " + ORDERS.find(o => o.id === cur).no, on0 ? "odobral" : "pridal", c.n + ": " + pn);
          if (c.multi) {
            const i = b.storage.indexOf(id);
            if (i >= 0) b.storage.splice(i, 1);
            else if (b.storage.length < 3) b.storage.push(id);
          } else if (b[c.k] === id) delete b[c.k];
          else {
            b[c.k] = id;
            const i = CATS.findIndex(x => x.k === c.k);
            const nx = CATS.slice(i + 1).find(x => (x.multi ? !b.storage.length : !b[x.k]));
            if (nx) activeCat = nx.k;
          }
          if (passed[cur]) {
            delete passed[cur];
            log(
              "Konfigurátor " + ORDERS.find(o => o.id === cur).no,
              "zmenil už odovzdanú zostavu",
              "odovzdanie zrušené"
            );
          }
          renderCfg();
        })
    );
}
function renderSum() {
  const b = builds[cur],
    o = ORDERS.find(x => x.id === cur),
    p = price(b);
  $("#total").textContent = p + " €";
  $("#bud").textContent = o.budget + " €";
  $("#meterI").style.width = Math.min(100, (p / o.budget) * 100) + "%";
  $("#meter").classList.toggle("over", p > o.budget);
  $("#leftL").textContent = p <= o.budget ? "Zostáva" : "Prekročené o";
  $("#left").textContent = Math.abs(o.budget - p) + " €";
  $("#tries").textContent = tries[cur] || 0;
  const ev = lastEval[cur];
  $("#evalBox").hidden = !ev;
  if (ev) {
    const cb = ev.C.filter(i => i.s === "bad"),
      rb = ev.R.filter(i => i.s === "bad");
    $("#cStat").className = "status " + (cb.length ? "bad" : "good");
    $("#cText").textContent = cb.length
      ? `Kompatibilita: ${cb.length} ${cb.length === 1 ? "problém" : cb.length < 5 ? "problémy" : "problémov"}`
      : "Kompatibilita: v poriadku";
    $("#compat").innerHTML = cb.map(i => `<li class="bad">${esc(i.t)}</li>`).join("");
    $("#rStat").className = "status " + (rb.length ? "bad" : "good");
    const rw = ev.R.some(i => i.s === "wait");
    if (rw && !rb.length) $("#rStat").className = "status";
    $("#rText").textContent = rb.length
      ? "Požiadavky zákazníka: nesplnené"
      : rw
        ? "Požiadavky zákazníka: zostava nie je úplná"
        : "Požiadavky zákazníka: splnené";
    $("#reqs").innerHTML = rb.map(i => `<li class="bad">${esc(i.t)}</li>`).join("");
  }
}
$("#submit").onclick = () => {
  const ev = evaluate(
      builds[cur],
      ORDERS.find(x => x.id === cur)
    ),
    m = $("#smsg");
  m.hidden = false;
  const oN = ORDERS.find(x => x.id === cur).no,
    probs = [...ev.C, ...ev.R].filter(i => i.s !== "ok").map(i => i.t);
  log(
    "Konfigurátor " + oN,
    "odovzdanie zostavy",
    ev.ok ? "zostava " + price(builds[cur]) + " €" : "problémy: " + probs.join(" | "),
    ev.ok
  );
  tries[cur] = (tries[cur] || 0) + 1;
  lastEval[cur] = { C: ev.C, R: ev.R, sig: JSON.stringify(builds[cur]) };
  if (ev.ok) {
    passed[cur] = true;
    m.className = "note ok";
    m.textContent = "Zostava je odovzdaná. Je kompatibilná a spĺňa požiadavky.";
  } else {
    const n = [...ev.C, ...ev.R].filter(i => i.s !== "ok").length;
    m.className = "note bad";
    m.textContent = `Zostava neprešla kontrolou. Nesplnené body: ${n}. Oprav ich a odovzdaj znova.`;
  }
  renderCfg();
};
function renderCfg() {
  if (lastEval[cur] && lastEval[cur].sig !== JSON.stringify(builds[cur]) && lastEval[cur].sig !== undefined) {
    delete lastEval[cur];
    $("#smsg").hidden = true;
  }
  renderOrders();
  renderBuild();
  renderCat();
  renderSum();
  upd();
}
