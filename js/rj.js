/* Krimpovanie kábla RJ45 */
function rjInit(t) {
  return { typ: t, sel: { L: [], R: [] }, ok: false, tries: 0 };
}
function rjExp(end) {
  return SV.rj.typ === "krížený" && end === "R" ? RJ_A : RJ_B;
}
function rjEndName(end) {
  return SV.rj.typ === "krížený"
    ? end === "L"
      ? "Koniec 1 (T568B)"
      : "Koniec 2 (T568A)"
    : end === "L"
      ? "Koniec 1 (T568B)"
      : "Koniec 2 (T568B)";
}
function renderRJ() {
  const R = SV.rj,
    sw = c => {
      if (!c) return `<span class="sw empty"></span>`;
      const w = c.startsWith("biela-"),
        base = w ? c.slice(6) : c;
      return `<span class="sw${w ? " ws" : ""}" style="${w ? "--c" : "background"}:${SV_HEX[base]}"></span>`;
    };
  const opt = v =>
    `<option value="">vyber</option>` + RJ_ALL.map(c => `<option ${c === v ? "selected" : ""}>${c}</option>`).join("");
  let rows = "";
  for (let k = 0; k < 8; k++)
    rows +=
      `<tr><td class="mono">pin ${k + 1}</td>` +
      ["L", "R"]
        .map(
          e =>
            `<td>${sw(R.sel[e][k])}<select data-e="${e}" data-k="${k}" ${R.ok ? "disabled" : ""}>${opt(R.sel[e][k])}</select></td>`
        )
        .join("") +
      `</tr>`;
  $("#rjTable").innerHTML =
    `<thead><tr><th>Pin</th><th>${rjEndName("L")}</th><th>${rjEndName("R")}</th></tr></thead><tbody>${rows}</tbody>`;
  $("#rjTyp").textContent = R.typ === "krížený" ? "krížený (crossover)" : "priamy (straight-through)";
  $("#rjTries").textContent = R.tries;
  $("#rjCheck").disabled = R.ok;
  $("#rjTable")
    .querySelectorAll("select")
    .forEach(
      s =>
        (s.onchange = () => {
          R.sel[s.dataset.e][+s.dataset.k] = s.value;
          log("RJ45", "nastavil žilu", `${rjEndName(s.dataset.e)}, pin ${+s.dataset.k + 1}: ${s.value || "nič"}`);
          renderRJ();
          upd();
        })
    );
}
function rjBad() {
  const b = [];
  ["L", "R"].forEach(e => {
    const x = rjExp(e);
    for (let k = 0; k < 8; k++) if (SV.rj.sel[e][k] !== x[k]) b.push([e, k]);
  });
  return b;
}
function checkRJ() {
  const R = SV.rj;
  if (R.ok) return;
  const bad = rjBad(),
    m = $("#rjMsg");
  R.tries++;
  m.hidden = false;
  if (!bad.length) {
    R.ok = true;
    m.className = "note ok";
    m.textContent = "Kábel je zapojený správne.";
    log("RJ45", "kontrola zapojenia", "oba konce správne", true);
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
