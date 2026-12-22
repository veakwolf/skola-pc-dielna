/* Krimpovanie kábla RJ45
   Žiak vyberie žilu pre každý pin oboch konektorov. Norma sa mu neprezrádza:
   priamy kábel = oba konce rovnako (T568A aj T568B), krížený = jeden koniec A, druhý B. */
const RJ_NORMY = { T568B: RJ_B, T568A: RJ_A };
let rjAkt = { L: 0, R: 0 }; // aktívny pin na každom konci

function rjInit(t) {
  return { typ: t, sel: { L: [], R: [] }, ok: false, tries: 0 };
}
const rjEndName = end => (end === "L" ? "Koniec 1" : "Koniec 2") + (SV.rj.normy ? " (" + SV.rj.normy[end] + ")" : "");
function rjSw(c) {
  if (!c) return `<span class="sw empty"></span>`;
  const w = c.startsWith("biela-"),
    base = w ? c.slice(6) : c;
  return `<span class="sw${w ? " ws" : ""}" style="${w ? "--c" : "background"}:${SV_HEX[base]}"></span>`;
}
function renderRJ() {
  const R = SV.rj,
    lock = R.ok || !!sent;
  const end = e => {
    const used = R.sel[e],
      akt = rjAkt[e];
    const piny = [...Array(8)]
      .map((_, k) => {
        const c = used[k];
        return `<li class="rjpin${k === akt && !lock ? " on" : ""}${c ? " full" : ""}">
          <button class="rjslot" data-e="${e}" data-k="${k}" ${lock ? "disabled" : ""} aria-label="Pin ${k + 1}${c ? ": " + c : ", prázdny"}">
            <span class="mono rjn">${k + 1}</span><span class="rjwire">${rjSw(c)}<span>${c || "vyber žilu"}</span></span>
          </button>${c && !lock ? `<button class="rjx" data-e="${e}" data-x="${k}" aria-label="Vyprázdniť pin ${k + 1}">×</button>` : ""}
        </li>`;
      })
      .join("");
    const paleta = lock
      ? ""
      : `<div class="rjpal" aria-label="Žily pre pin ${akt + 1}">${RJ_ALL.map(
          c =>
            `<button class="rjc${used.includes(c) ? " used" : ""}" data-e="${e}" data-c="${c}">${rjSw(c)}<span>${c}</span></button>`
        ).join("")}</div>`;
    return `<div class="box rjend"><div class="bh"><h2>${rjEndName(e)}</h2><span class="hint">${
      lock ? "" : "Vyber pin a potom žilu"
    }</span></div>
      <div class="rjbody"><ol class="rjpins">${piny}</ol>${paleta}</div></div>`;
  };
  $("#rjTable").innerHTML = end("L") + end("R");
  const help = $("#rjHelp");
  if (help) {
    help.hidden = !(MODE && MODE.lvl === "MPS 1");
    if (!help.hidden)
      help.innerHTML = `<div class="box rjhelp"><div class="bh"><h2>Pomôcka: normy</h2><span class="hint">Priamy kábel: oba konce rovnako. Krížený: jeden koniec T568A, druhý T568B.</span></div><div class="rjhgrid">${["T568B", "T568A"]
        .map(n => `<div><b>${n}</b><ol>${RJ_NORMY[n].map((c, k) => `<li><span class="mono rjn">${k + 1}</span>${rjSw(c)}<span>${c}</span></li>`).join("")}</ol></div>`)
        .join("")}</div></div>`;
  }
  $("#rjTyp").textContent = R.typ === "krížený" ? "krížený (crossover)" : "priamy (straight-through)";
  $("#rjTries").textContent = R.tries;
  $("#rjCheck").disabled = lock;
  const zmena = (e, k, c) => {
    const used = R.sel[e],
      old = used.indexOf(c);
    if (c && old >= 0 && old !== k) used[old] = ""; // každá žila je v konektore iba raz
    used[k] = c;
    log("RJ45", "nastavil žilu", `${e === "L" ? "koniec 1" : "koniec 2"}, pin ${k + 1}: ${c || "nič"}`);
    if (c) {
      const dalsi = [...Array(8).keys()].find(i => i > k && !used[i]);
      rjAkt[e] = dalsi ?? [...Array(8).keys()].find(i => !used[i]) ?? k;
    }
    renderRJ();
    upd();
  };
  $("#rjTable")
    .querySelectorAll(".rjslot")
    .forEach(
      b =>
        (b.onclick = () => {
          rjAkt[b.dataset.e] = +b.dataset.k;
          renderRJ();
          const pal = $("#rjTable").querySelectorAll(`.rjc[data-e="${b.dataset.e}"]`)[0];
          if (pal && matchMedia("(max-width: 700px)").matches)
            pal.scrollIntoView({ block: "nearest", behavior: "smooth" });
        })
    );
  $("#rjTable")
    .querySelectorAll(".rjc")
    .forEach(b => (b.onclick = () => zmena(b.dataset.e, rjAkt[b.dataset.e], b.dataset.c)));
  $("#rjTable")
    .querySelectorAll(".rjx")
    .forEach(
      b =>
        (b.onclick = () => {
          rjAkt[b.dataset.e] = +b.dataset.x;
          zmena(b.dataset.e, +b.dataset.x, "");
        })
    );
}
async function checkRJ() {
  const R = SV.rj;
  if (R.ok) return;
  const m = $("#rjMsg");
  m.hidden = false;
  if (["L", "R"].some(e => R.sel[e].filter(Boolean).length < 8)) {
    m.className = "note bad";
    m.textContent = "Najprv obsaď všetkých 8 pinov na oboch koncoch.";
    return;
  }
  $("#rjCheck").disabled = true;
  const r = await over({ typ: "rj", kabel: R.typ, sel: R.sel });
  if (r.chyba) {
    $("#rjCheck").disabled = false;
    m.className = "note bad";
    m.textContent = r.chyba;
    return;
  }
  const bad = r.zle;
  R.tries++;
  if (!bad.length) {
    R.ok = true;
    const n = (R.normy = r.normy);
    m.className = "note ok";
    m.textContent = `Kábel je zapojený správne: koniec 1 podľa ${n.L}, koniec 2 podľa ${n.R}.`;
    log("RJ45", "kontrola zapojenia", `oba konce správne (${n.L} / ${n.R})`, true);
  } else {
    const t = bad.map(([e, k]) => (e === "L" ? "koniec 1" : "koniec 2") + " pin " + (k + 1));
    m.className = "note bad";
    m.textContent = "Zapojenie nie je správne. Chyby: " + t.join(", ") + ". Oprav ich a skontroluj znova.";
    log("RJ45", "kontrola zapojenia", "chyby: " + t.join(", "), false);
  }
  renderRJ();
  upd();
}
$("#rjCheck").onclick = checkRJ;
