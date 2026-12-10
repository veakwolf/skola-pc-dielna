/* Číselné sústavy a pravdivostné tabuľky */
const LG_GATES = {
  AND: (a, b) => a & b,
  OR: (a, b) => a | b,
  NAND: (a, b) => 1 - (a & b),
  NOR: (a, b) => 1 - (a | b),
  XOR: (a, b) => a ^ b
};
const LG_TABLES = [
  { id: "NOT", n: 1, f: r => 1 - r[0] },
  { id: "AND", n: 2, f: r => r[0] & r[1] },
  { id: "OR", n: 2, f: r => r[0] | r[1] },
  { id: "NAND", n: 2, f: r => 1 - (r[0] & r[1]) },
  { id: "NOR", n: 2, f: r => 1 - (r[0] | r[1]) },
  { id: "XOR", n: 2, f: r => r[0] ^ r[1] },
  { id: "Y = (A AND B) OR C", n: 3, f: r => (r[0] & r[1]) | r[2] },
  { id: "Y = NOT (A OR B)", n: 2, f: r => 1 - (r[0] | r[1]) },
  { id: "Y = (A XOR B) AND C", n: 3, f: r => (r[0] ^ r[1]) & r[2] },
  { id: "Y = A AND B AND C", n: 3, f: r => r[0] & r[1] & r[2], e: 1 },
  { id: "Y = A OR B OR C", n: 3, f: r => r[0] | r[1] | r[2], e: 1 },
  { id: "Y = (NOT A) AND B", n: 2, f: r => (1 - r[0]) & r[1], e: 1 },
  { id: "Y = A OR (NOT B)", n: 2, f: r => r[0] | (1 - r[1]), e: 1 },
  { id: "Y = NOT (A XOR B)", n: 2, f: r => 1 - (r[0] ^ r[1]), e: 1 }
];
const rows = n => [...Array(1 << n)].map((_, i) => [...Array(n)].map((_, k) => (i >> (n - 1 - k)) & 1));
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const lgT = () =>
  SV.lg && SV.lg.ids
    ? SV.lg.ids.map(id => LG_TABLES.find(t => t.id === id))
    : LG_TABLES.filter(t => t.id !== "NOT" && !t.e);
function lgMakePr(easy) {
  const L = [],
    used = new Set(),
    u = v => {
      if (used.has(v)) return false;
      used.add(v);
      return true;
    };
  const add = (typ, fn) => {
    for (let k = 0; k < 20; k++) {
      const x = fn();
      if (u(typ + x.q)) {
        L.push({ typ, ...x, inp: "", ok: false, tries: 0 });
        return;
      }
    }
  };
  if (easy) {
    for (let i = 0; i < 3; i++)
      add("d2b", () => {
        const v = rnd(5, 63);
        return { q: String(v), ans: v.toString(2) };
      });
    for (let i = 0; i < 3; i++)
      add("b2d", () => {
        const v = rnd(5, 63);
        return { q: v.toString(2), ans: String(v) };
      });
    for (let i = 0; i < 2; i++)
      add("b2h", () => {
        const v = rnd(17, 255);
        return { q: v.toString(2).padStart(8, "0"), ans: v.toString(16).toUpperCase() };
      });
    return L;
  }
  for (let i = 0; i < 2; i++)
    add("d2b", () => {
      const v = rnd(9, 250);
      return { q: String(v), ans: v.toString(2) };
    });
  for (let i = 0; i < 2; i++)
    add("b2d", () => {
      const v = rnd(9, 250);
      return { q: v.toString(2), ans: String(v) };
    });
  for (let i = 0; i < 2; i++)
    add("d2h", () => {
      const v = rnd(20, 255);
      return { q: String(v), ans: v.toString(16).toUpperCase() };
    });
  for (let i = 0; i < 2; i++)
    add("h2b", () => {
      const v = rnd(17, 255);
      return { q: v.toString(16).toUpperCase(), ans: v.toString(2).padStart(8, "0") };
    });
  for (let i = 0; i < 2; i++)
    add("b2h", () => {
      const v = rnd(17, 255);
      return { q: v.toString(2).padStart(8, "0"), ans: v.toString(16).toUpperCase() };
    });
  return L;
}
function lgInit(easy) {
  const B = ["NOT", "AND", "OR", "NAND", "NOR", "XOR"],
    E = LG_TABLES.filter(t => t.e).map(t => t.id),
    ids = easy
      ? [...shuffle([...B]).slice(0, 4), ...shuffle([...E]).slice(0, 2)].sort(
          (a, b) => (B.indexOf(a) + 1 || 9) - (B.indexOf(b) + 1 || 9)
        )
      : LG_TABLES.filter(t => t.id !== "NOT" && !t.e).map(t => t.id);
  return {
    ids,
    pr: lgMakePr(easy),
    tb: ids.map(id => ({ cells: Array(1 << LG_TABLES.find(t => t.id === id).n).fill(null), ok: false, tries: 0 }))
  };
}
function lgNorm(typ, s) {
  s = String(s).trim().toUpperCase().replace(/\s+/g, "");
  if (typ === "d2b" || typ === "h2b" || typ === "b2d") s = s.replace(/^0+(?=.)/, "");
  return s;
}
function renderLG() {
  const G = SV.lg;
  $("#lgPr").innerHTML = G.pr
    .map(
      (
        p,
        i
      ) => `<div class="lgrow ${p.ok ? "ok" : p.tries ? "bad" : ""}"><span class="lgn">${i + 1}.</span><span class="lgt">${LG_TYP[p.typ][0]}</span><b class="mono lgq">${p.q}</b><span>=</span>
    <input class="mono" data-i="${i}" value="${esc(p.inp)}" ${p.ok ? "disabled" : ""} autocomplete="off" spellcheck="false"><button class="lnk" data-c="${i}" ${p.ok ? "disabled" : ""}>Skontrolovať</button>
    <span class="lgm">${p.ok ? "Správne" : p.tries ? `nesprávne (pokus ${p.tries}). Tip: ${LG_TYP[p.typ][1]}` : ""}</span></div>`
    )
    .join("");
  $("#lgPr")
    .querySelectorAll("input")
    .forEach(e => {
      e.oninput = () => {
        G.pr[+e.dataset.i].inp = e.value;
        save();
      };
      e.onkeydown = ev => {
        if (ev.key === "Enter") lgCheckPr(+e.dataset.i);
      };
    });
  $("#lgPr")
    .querySelectorAll("[data-c]")
    .forEach(b => (b.onclick = () => lgCheckPr(+b.dataset.c)));
  $("#lgTb").innerHTML = lgT()
    .map((t, ti) => {
      const s = G.tb[ti],
        R = rows(t.n),
        names = ["A", "B", "C"].slice(0, t.n);
      return `<div class="box lgtb ${s.ok ? "ok" : ""}"><div class="bh"><h2 class="mono">${t.id.length < 5 ? "Člen " + t.id : t.id}</h2><span class="hint">${s.ok ? "Správne" : s.tries ? "pokusov: " + s.tries : ""}</span></div>
    <table><thead><tr>${names.map(n => `<th>${n}</th>`).join("")}<th>Y</th></tr></thead><tbody>${R.map((r, ri) => `<tr>${r.map(v => `<td class="mono">${v}</td>`).join("")}<td><button class="lgc mono" data-t="${ti}" data-r="${ri}" ${s.ok ? "disabled" : ""}>${s.cells[ri] === null ? "?" : s.cells[ri]}</button></td></tr>`).join("")}</tbody></table>
    <div style="padding:8px 12px"><button class="lnk" data-tc="${ti}" ${s.ok ? "disabled" : ""}>Skontrolovať tabuľku</button> <span class="hint" id="lgtm${ti}"></span></div></div>`;
    })
    .join("");
  $("#lgTb")
    .querySelectorAll(".lgc")
    .forEach(
      b =>
        (b.onclick = () => {
          const s = G.tb[+b.dataset.t],
            r = +b.dataset.r;
          s.cells[r] = s.cells[r] === 1 ? 0 : 1;
          b.textContent = s.cells[r];
          save();
        })
    );
  $("#lgTb")
    .querySelectorAll("[data-tc]")
    .forEach(b => (b.onclick = () => lgCheckTb(+b.dataset.tc)));
  upd();
}
function lgCheckPr(i) {
  const p = SV.lg.pr[i];
  if (p.ok) return;
  const v = lgNorm(p.typ, p.inp);
  if (!v) return;
  if (v === lgNorm(p.typ, p.ans)) {
    p.ok = true;
    log("Prevody", "prevod " + LG_TYP[p.typ][0], p.q + " = " + p.inp + " (pokus " + (p.tries + 1) + ")", true);
  } else {
    p.tries++;
    log("Prevody", "prevod " + LG_TYP[p.typ][0], p.q + " = " + p.inp + " (nesprávne)", false);
  }
  renderLG();
  save();
  setTimeout(() => {
    const n = $("#lgPr").querySelectorAll("input")[i + 1];
    if (p.ok && n && !n.disabled) n.focus();
  }, 0);
}
function lgCheckTb(ti) {
  const t = lgT()[ti],
    s = SV.lg.tb[ti],
    R = rows(t.n);
  if (s.cells.some(c => c === null)) {
    $("#lgtm" + ti).textContent = "Vyplň všetky riadky (klikni na ?).";
    return;
  }
  const bad = R.map((r, ri) => (s.cells[ri] !== t.f(r) ? ri : -1)).filter(x => x >= 0);
  if (!bad.length) {
    s.ok = true;
    log("Tabuľky", t.id, "správne (pokus " + (s.tries + 1) + ")", true);
    renderLG();
  } else {
    s.tries++;
    log("Tabuľky", t.id, "chybných riadkov: " + bad.length, false);
    renderLG();
    $("#lgtm" + ti).textContent =
      `Chybných riadkov: ${bad.length}. Prečítaj si pravidlo člena v časti Ako na to hore a skús znova.`;
  }
  save();
}
function lgScore() {
  const G = SV.lg;
  return {
    pr: G.pr.filter(p => p.ok).length,
    prN: G.pr.length,
    tb: G.tb.filter(t => t.ok).length,
    tbN: G.tb.length,
    err: G.pr.reduce((a, p) => a + p.tries, 0) + G.tb.reduce((a, t) => a + t.tries, 0)
  };
}

// správny výsledok prevodu sa neukladá do prehliadača, vždy sa dopočíta zo zadania
function lgAns(typ, q) {
  const v = parseInt(q, typ[0] === "b" ? 2 : typ[0] === "h" ? 16 : 10);
  return typ[2] === "b"
    ? typ === "h2b"
      ? v.toString(2).padStart(8, "0")
      : v.toString(2)
    : typ[2] === "h"
      ? v.toString(16).toUpperCase()
      : String(v);
}
function lgSkry(G) {
  G.pr.forEach(p => {
    delete p.ans;
    skry(p, "ans", lgAns(p.typ, p.q));
  });
  return G;
}
