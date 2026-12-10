/* Otázky a servisné zákazky s výberom odpovede */
function makeDesk(list, root, pre, part, saved) {
  // správna odpoveď (ans) sa do prehliadača neukladá, pri obnovení sa dopočíta zo zadania
  const st = saved
    ? saved.map((s, i) => {
        delete s.ans;
        s.seen = s.seen || [];
        return skry(s, "ans", s.opts.indexOf(list[i].o[list[i].a]));
      })
    : list.map(c => {
        const idx = shuffle(c.o.map((_, k) => k));
        return skry({ opts: idx.map(k => c.o[k]), pick: null, seen: [] }, "ans", idx.indexOf(c.a));
      });
  let sel = 0;
  const draw = () => {
    const c = list[sel],
      s = st[sel];
    root.innerHTML = `<div class="queue">${list
      .map((q, i) => {
        const r = st[i].pick === null ? "new" : PERM ? "done" : st[i].pick === st[i].ans ? "ok" : "bad";
        return `<button data-i="${i}" aria-current="${i === sel}"><span class="dot ${r}"></span><span><span class="q2">${pre}${101 + i}</span><br><span class="q1">${q.s}</span></span><span class="q2">${r === "new" ? "nová" : r === "done" ? "zodpovedaná" : r === "ok" ? "vyriešená" : "chybne"}</span></button>`;
      })
      .join("")}</div>
    <div class="detail"><div class="head"><span>Zákazka <b>${pre}${101 + sel}</b></span><span>Stav <b>${s.pick === null ? "čaká na diagnostiku" : "uzavretá"}</b></span></div>
    <blockquote>${c.t}</blockquote>
    ${c.u ? `<div class="learn"><h2>${c.k ? "Toto už poznáš" : "Čo potrebuješ vedieť"}</h2><p>${c.u}</p></div>` : ""}
    ${c.ch ? `<div class="checks-box"><h2>Diagnostika</h2><p class="hint">Najprv vykonaj aspoň jednu kontrolu, potom urči príčinu.</p><div class="chk">${c.ch.map((k, j) => (s.seen.includes(j) ? `<div class="chk-r"><b>${k[0]}</b><span>${k[1]}</span></div>` : `<button class="lnk" data-k="${j}" ${s.pick !== null ? "disabled" : ""}>${k[0]}</button>`)).join("")}</div></div>` : ""}
    ${c.ch && !s.seen.length && s.pick === null ? "" : `<div class="opts">${s.opts.map((o, j) => `<button data-j="${j}" ${s.pick !== null || (s.x || []).includes(j) ? "disabled" : ""} class="${(s.x || []).includes(j) ? "wrong" : s.pick === null ? "" : PERM ? (j === s.pick ? "picked" : "") : j === s.ans && (s.pick === s.ans || !c.u) ? "right" : j === s.pick ? "wrong" : ""}"><span class="k">${"ABCD"[j]}</span><span>${o}</span></button>`).join("")}</div>`}
    ${s.pick !== null && PERM ? `<div class="res"><b>Odpoveď je uložená.</b>Výsledok uvidíš po odoslaní vo Výkaze.</div>` : s.pick !== null ? `<div class="res ${s.pick === s.ans ? "ok" : "bad"}"><b>${s.pick === s.ans ? (s.miss ? "Správne, na " + (s.miss + 1) + ". pokus" : "Správne") : "Nesprávne"}</b>${s.pick === s.ans || !c.u ? c.e : "Prečítaj si ešte raz text vyššie a skús to znova."}</div>${s.pick !== s.ans && c.u ? '<button class="lnk nextq" id="again">Skúsiť znova</button>' : ""}${sel < list.length - 1 ? '<button class="lnk nextq" id="nx">Ďalšia zákazka</button>' : ""}` : ""}</div>`;
    root.querySelectorAll("[data-k]").forEach(
      b =>
        (b.onclick = () => {
          const j = +b.dataset.k;
          s.seen.push(j);
          log(part, pre + (101 + sel) + " " + c.s, "kontrola: " + c.ch[j][0]);
          draw();
        })
    );
    root.querySelectorAll(".queue button").forEach(
      b =>
        (b.onclick = () => {
          sel = +b.dataset.i;
          draw();
        })
    );
    root.querySelectorAll(".opts button").forEach(
      b =>
        (b.onclick = () => {
          s.pick = +b.dataset.j;
          log(part, pre + (101 + sel) + " " + c.s, "odpoveď: " + s.opts[s.pick], s.pick === s.ans);
          draw();
          upd();
        })
    );
    const ag = root.querySelector("#again");
    if (ag)
      ag.onclick = () => {
        s.x = [...(s.x || []), s.pick];
        s.miss = (s.miss || 0) + 1;
        s.pick = null;
        log(part, pre + (101 + sel) + " " + c.s, "skúša znova");
        draw();
      };
    const nx = root.querySelector("#nx");
    if (nx)
      nx.onclick = () => {
        sel++;
        draw();
      };
  };
  draw();
  return st;
}
