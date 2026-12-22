/* Priraď pojmy */
function mtInit() {
  return MT_SETS3.map(s => ({ order: shuffle([...s.pojmy.keys()]), sel: {}, ok: false, tries: 0 }));
}
function renderMT() {
  const M = SV.mt;
  $("#mt").innerHTML =
    `<div class="box svrule"><h2>Ako na to</h2><p>Ku každému pojmu vľavo vyber jeho popis. Každý popis sa v jednej skupine použije iba raz. Keď máš skupinu hotovú, klikni na Skontrolovať. Ak sa pomýliš, ukáže sa, koľko máš zle, a môžeš to opraviť.</p></div>` +
    MT_SETS3.map((s, si) => {
      const st = M[si],
        descs = s.popisy;
      return `<div class="box mtset ${st.ok ? "ok" : ""}"><div class="bh"><h2>${si + 1}. ${s.n}</h2><span class="hint">${st.ok ? "Správne" : st.tries ? "pokusov: " + st.tries : ""}</span></div>
    <table><tbody>${st.order.map(pi => `<tr><td class="mtt"><b>${s.pojmy[pi]}</b></td><td><select data-s="${si}" data-p="${pi}" ${st.ok ? "disabled" : ""}><option value="">vyber popis</option>${descs.map(d => `<option ${st.sel[pi] === d ? "selected" : ""}>${d}</option>`).join("")}</select></td></tr>`).join("")}</tbody></table>
    <div style="padding:8px 12px"><button class="lnk" data-mc="${si}" ${st.ok ? "disabled" : ""}>Skontrolovať</button> <span class="hint" id="mtm${si}"></span></div></div>`;
    }).join("");
  $("#mt")
    .querySelectorAll("select")
    .forEach(
      e =>
        (e.onchange = () => {
          M[+e.dataset.s].sel[+e.dataset.p] = e.value;
          save();
        })
    );
  $("#mt")
    .querySelectorAll("[data-mc]")
    .forEach(
      b =>
        (b.onclick = async () => {
          const si = +b.dataset.mc,
            s = MT_SETS3[si],
            st = M[si];
          if (s.pojmy.some((_, pi) => !st.sel[pi])) {
            $("#mtm" + si).textContent = "Vyber popis ku každému pojmu.";
            return;
          }
          const sel = {};
          s.pojmy.forEach((p, pi) => (sel[p] = st.sel[pi]));
          b.disabled = true;
          const r = await over({ typ: "mt", i: si, sel });
          b.disabled = false;
          if (r.chyba) {
            $("#mtm" + si).textContent = r.chyba;
            return;
          }
          const bad = r.bad;
          if (!bad) {
            st.ok = true;
            log("Pojmy", s.n, "správne (pokus " + (st.tries + 1) + ")", true);
            renderMT();
            upd();
          } else {
            st.tries++;
            log("Pojmy", s.n, "chybných: " + bad, false);
            renderMT();
            $("#mtm" + si).textContent = `Zle priradených: ${bad}. Oprav ich a skontroluj znova.`;
          }
          save();
        })
    );
}
const mtScore = () => (SV.mt ? SV.mt.filter(x => x.ok).length : 0),
  mtErr = () => (SV.mt ? SV.mt.reduce((a, x) => a + x.tries, 0) : 0);
