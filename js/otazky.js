/* Otázky a servisné zákazky s výberom odpovede */
function makeDesk(list, root, pre, part, saved) {
  // správnosť odpovede vie iba server; tu sa ukladá len to, čo server vrátil (ok, vysvetlenie)
  const st = saved
    ? saved.map(s => ({ x: [], seen: [], ...s }))
    : list.map(c => ({ opts: shuffle(c.o.slice()), pick: null, seen: [], x: [] }));
  let busy = false,
    sel = 0;
  const draw = () => {
    const c = list[sel],
      s = st[sel];
    root.innerHTML = `<div class="queue">${list
      .map((q, i) => {
        const r = st[i].pick === null ? "new" : PERM && (!FB || FB.cakaj) ? "done" : st[i].ok ? "ok" : "bad";
        return `<button data-i="${i}" aria-current="${i === sel}"><span class="dot ${r}"></span><span><span class="q2">${pre}${101 + i}</span><br><span class="q1">${q.s}</span></span><span class="q2">${r === "new" ? "nová" : r === "done" ? "zodpovedaná" : r === "ok" ? "vyriešená" : "chybne"}</span></button>`;
      })
      .join("")}</div>
    <div class="detail"><div class="head"><span>Zákazka <b>${pre}${101 + sel}</b></span><span>Stav <b>${s.pick === null ? "čaká na diagnostiku" : "uzavretá"}</b></span></div>
    <blockquote>${c.t}</blockquote>
    ${c.u ? `<div class="learn"><h2>${c.k ? "Toto už poznáš" : "Čo potrebuješ vedieť"}</h2><p>${c.u}</p></div>` : ""}
    ${c.ch ? `<div class="checks-box"><h2>Diagnostika</h2><p class="hint">Najprv vykonaj aspoň jednu kontrolu, potom urči príčinu.</p><div class="chk">${c.ch.map((k, j) => (s.seen.includes(j) ? `<div class="chk-r"><b>${k[0]}</b><span>${k[1]}</span></div>` : `<button class="lnk" data-k="${j}" ${s.pick !== null ? "disabled" : ""}>${k[0]}</button>`)).join("")}</div></div>` : ""}
    ${c.ch && !s.seen.length && s.pick === null ? "" : `<div class="opts">${s.opts.map((o, j) => `<button data-j="${j}" ${s.pick !== null || (s.x || []).includes(j) ? "disabled" : ""} class="${(s.x || []).includes(j) ? "wrong" : s.pick === null ? "" : PERM && (!FB || FB.cakaj) ? (j === s.pick ? "picked" : "") : (s.ok && j === s.pick) || (s.spr && o === s.spr) ? "right" : j === s.pick ? "wrong" : ""}"><span class="k">${"ABCD"[j]}</span><span>${o}</span></button>`).join("")}</div>`}
    ${s.pick !== null && PERM ? `<div class="res"><b>Odpoveď je uložená.</b>Výsledok uvidíš po odoslaní vo Výkaze.</div>` : s.pick !== null ? `<div class="res ${s.ok ? "ok" : "bad"}"><b>${s.ok ? (s.miss ? "Správne, na " + (s.miss + 1) + ". pokus" : "Správne") : "Nesprávne"}</b>${s.e ? esc(s.e) : "Prečítaj si ešte raz text vyššie a skús to znova."}</div>${!s.ok && !s.spr ? '<button class="lnk nextq" id="again">Skúsiť znova</button>' : ""}${sel < list.length - 1 ? '<button class="lnk nextq" id="nx">Ďalšia zákazka</button>' : ""}` : ""}</div>`;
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
        (b.onclick = async () => {
          if (busy || s.pick !== null) return;
          busy = true;
          const j = +b.dataset.j,
            msg = root.querySelector(".opts");
          msg.classList.add("wait");
          const r = await over({ typ: "q", k: c.k, v: s.opts[j] });
          busy = false;
          msg.classList.remove("wait");
          if (r.chyba) {
            let n = root.querySelector(".srverr");
            if (!n) msg.insertAdjacentHTML("afterend", '<div class="res bad srverr"></div>');
            root.querySelector(".srverr").textContent = r.chyba;
            return;
          }
          s.pick = j;
          s.ok = r.ok === true;
          s.e = r.e || "";
          s.spr = r.spravne || "";
          log(part, pre + (101 + sel) + " " + c.s, "odpoveď: " + s.opts[j], PERM ? undefined : s.ok);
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
        s.e = "";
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
