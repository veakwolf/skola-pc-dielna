/* Konektory a káble (1.D): obrázok konektora a otázka, pri chybe sa skúša znova */
const KON_SVG = (() => {
  const W = (b) => `<svg viewBox="0 0 240 150" role="img" aria-label="konektor"><rect width="240" height="150" rx="10" fill="#1b1f24"/>${b}</svg>`;
  const met = "#aeb6bf", gold = "#e3b341", blk = "#0b0d10";
  const pins = (x, y, n, w, h, gap, c = gold) => [...Array(n)].map((_, i) => `<rect x="${x + i * gap}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`).join("");
  const grid = (x, y, cols, rows, s, sq) => {
    let h = "";
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const round = (r + c) % 3 === 0;
      h += round ? `<rect x="${x + c * s}" y="${y + r * s}" width="${s - 4}" height="${s - 4}" rx="${(s - 4) / 2}" fill="${blk}"/>` : `<path d="M${x + c * s} ${y + r * s}h${s - 4}v${s - 8}l-4 4h${-(s - 8)}z" fill="${blk}"/>`;
    }
    return h;
  };
  return {
    rj45: W(`<rect x="60" y="30" width="120" height="95" rx="4" fill="${met}"/><rect x="72" y="42" width="96" height="70" fill="${blk}"/><rect x="104" y="108" width="32" height="14" fill="${blk}"/>${pins(80, 46, 8, 6, 22, 11)}`),
    usbc: W(`<rect x="45" y="50" width="150" height="50" rx="25" fill="${met}"/><rect x="53" y="57" width="134" height="36" rx="18" fill="${blk}"/><rect x="75" y="70" width="90" height="10" rx="3" fill="#3d444d"/>${pins(80, 72, 12, 3, 6, 7)}`),
    hdmi: W(`<path d="M35 45h170v38l-18 22H53l-18-22z" fill="${met}"/><path d="M43 52h154v28l-14 17H57l-14-17z" fill="${blk}"/><rect x="60" y="64" width="120" height="10" fill="#3d444d"/>${pins(64, 66, 19, 3, 6, 6)}`),
    dp: W(`<path d="M40 45h160v60H60l-20-20z" fill="${met}"/><path d="M48 52h144v46H63l-15-15z" fill="${blk}"/><rect x="66" y="70" width="112" height="10" fill="#3d444d"/>${pins(70, 72, 20, 3, 6, 5.4)}`),
    vga: W(`<path d="M40 40h160l-14 70H54z" fill="#1f5fbf"/><path d="M52 50h136l-11 52H63z" fill="${blk}"/>${[0, 1, 2].map(r => [...Array(5 - (r === 2 ? 0 : 0))].map((_, i) => `<circle cx="${82 + i * 19 + (r === 1 ? -6 : 0) + (r === 2 ? 0 : 0)}" cy="${63 + r * 15}" r="4" fill="#5d6772"/>`).join("")).join("")}<circle cx="28" cy="75" r="8" fill="${met}"/><circle cx="212" cy="75" r="8" fill="${met}"/>`),
    jack: W(`<circle cx="120" cy="75" r="42" fill="#3fb950"/><circle cx="120" cy="75" r="30" fill="#2b3036"/><circle cx="120" cy="75" r="13" fill="${blk}"/>`),
    satad: W(`<path d="M60 55h120v35H75v-12H60z" fill="${blk}" stroke="#3d444d" stroke-width="3"/>${pins(84, 64, 7, 5, 16, 13)}`),
    satap: W(`<path d="M25 55h190v35H40v-12H25z" fill="${blk}" stroke="#3d444d" stroke-width="3"/>${pins(48, 64, 15, 5, 16, 11)}`),
    atx24: W(`<rect x="20" y="40" width="200" height="70" rx="5" fill="#e6e6e6"/>${grid(28, 48, 12, 2, 16)}<rect x="105" y="28" width="30" height="14" rx="3" fill="#e6e6e6"/>`),
    eps8: W(`<rect x="45" y="40" width="68" height="70" rx="5" fill="#454b53"/><rect x="127" y="40" width="68" height="70" rx="5" fill="#454b53"/>${grid(53, 48, 2, 2, 28)}${grid(135, 48, 2, 2, 28)}<rect x="74" y="28" width="20" height="14" rx="3" fill="#454b53"/>`),
    pcie8: W(`<rect x="32" y="40" width="124" height="70" rx="5" fill="#454b53"/><rect x="166" y="40" width="42" height="70" rx="5" fill="#454b53"/>${grid(40, 48, 3, 2, 38)}${grid(173, 48, 1, 2, 30)}<rect x="84" y="28" width="20" height="14" rx="3" fill="#454b53"/>`),
    rj11: W(`<rect x="82" y="35" width="76" height="80" rx="4" fill="${met}"/><rect x="92" y="45" width="56" height="58" fill="${blk}"/><rect x="110" y="100" width="20" height="12" fill="${blk}"/>${pins(103, 49, 4, 5, 20, 10)}`)
  };
})();

function konInit() {
  const ids = shuffle(MPS1_KON.map((_, i) => i)).slice(0, 8);
  return { o: ids, p: ids.map(i => shuffle(MPS1_KON[i].o.map((_, j) => j))), r: ids.map(() => ({ x: [], ok: false, j: null, e: "" })), cur: 0 };
}
function konStat() {
  const K = SV.kon;
  return { done: K.r.filter(r => r.ok).length, first: K.r.filter(r => r.ok && !r.x.length).length, err: K.r.reduce((s, r) => s + r.x.length, 0), N: K.o.length };
}
function renderKon() {
  const K = SV.kon, box = $("#kon");
  if (!K || !box) return;
  const n = K.cur, q = MPS1_KON[K.o[n]], st = K.r[n], lock = st.ok || !!sent;
  box.innerHTML = `<div class="konwrap"><div class="box konlist">${K.o
    .map((i, j) => `<button data-j="${j}" class="${j === n ? "on" : ""} ${K.r[j].ok ? "ok" : ""}"><span class="mono">${j + 1}</span>${K.r[j].ok ? "hotové" : K.r[j].x.length ? "rozpracované" : "nové"}</button>`)
    .join("")}</div><div class="box konq"><div class="konimg">${KON_SVG[q.id]}</div><p class="konq-t">${esc(q.q)}</p><div class="opts">${K.p[n]
    .map((j, i) => `<button data-o="${j}" ${lock || st.x.includes(j) ? "disabled" : ""} class="${st.x.includes(j) ? "wrong" : st.ok && j === st.j ? "right" : ""}"><span class="k">${"ABCD"[i]}</span><span>${esc(q.o[j])}</span></button>`)
    .join("")}</div>${st.ok ? `<div class="res ok"><b>${st.x.length ? "Správne, na " + (st.x.length + 1) + ". pokus" : "Správne"}</b>${esc(st.e || "")}</div>${n < K.o.length - 1 ? '<button class="lnk nextq" id="konNx">Ďalší konektor</button>' : ""}` : st.x.length ? `<div class="res bad"><b>Nesprávne.</b>Pozri sa ešte raz na tvar a počet kontaktov a skús inú možnosť.</div>` : ""}</div></div>`;
  box.querySelectorAll(".konlist button").forEach(b => (b.onclick = () => { K.cur = +b.dataset.j; save(); renderKon(); }));
  let busy = false;
  box.querySelectorAll(".opts button").forEach(b => (b.onclick = async () => {
    const j = +b.dataset.o;
    if (st.ok || sent || busy) return;
    busy = true;
    const r = await over({ typ: "q", k: q.k, v: q.o[j] });
    busy = false;
    if (r.chyba) return box.querySelector(".konq").insertAdjacentHTML("beforeend", `<div class="res bad"><b>${esc(r.chyba)}</b></div>`);
    if (r.ok) Object.assign(st, { ok: true, j, e: r.e || "" });
    else st.x.push(j);
    log("Konektory", "odpoveď", `${q.id}: ${q.o[j]}`, !!r.ok);
    renderKon(); upd();
  }));
  const nx = $("#konNx");
  if (nx) nx.onclick = () => { K.cur++; save(); renderKon(); };
}
