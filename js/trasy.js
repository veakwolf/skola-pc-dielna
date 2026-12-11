/* Káblové trasy: žiak na pôdoryse vyberie správnu trasu, kábel, uloženie a vypočíta dĺžku kábla. */
const KT_KABEL = [
  ["cat5e", "Cat5e U/UTP (netienený)"],
  ["cat6", "Cat6 U/UTP (netienený, rezerva do budúcna)"],
  ["ftp", "Cat6 F/FTP (tienený)"],
  ["out", "Cat6 vonkajší (čierny, odolný proti UV)"],
  ["tel", "Telefónny kábel (2 páry)"]
];
const KT_UL = [
  ["lista", "Plastová lišta na povrchu steny"],
  ["trubka", "Ohybná trubka pod omietku"],
  ["zlab", "Kovový káblový žľab"],
  ["chranicka", "Vonkajšia chránička odolná proti UV"]
];
const KT_FARBY = { A: "#2563eb", B: "#d97706", C: "#9333ea" };
const ktZak = id => KT_ZAK.find(z => z.id === id);
const ktDlzka = p => p.slice(1).reduce((a, c, i) => a + Math.hypot(c[0] - p.at(i)[0], c[1] - p.at(i)[1]), 0);
const ktKabel = (z, t) => Math.round((ktDlzka(t.p) + z.vert + 1) * 10) / 10;
const ktCislo = v => String(v).replace(".", ",");
// písmeno, ktoré žiak vidí pri trase (trasy v dátach majú pevné poradie)
const ktPism = (z, t) => ((SV.kt && SV.kt.perm && SV.kt.perm[z.id]) || ["A", "B", "C"])[z.trasy.indexOf(t)];

function ktInit() {
  const o = shuffle(KT_ZAK.map(z => z.id)).slice(0, 3),
    perm = {};
  // písmená trás sa každému žiakovi zamiešajú, aby správna nebola vždy rovnaká
  o.forEach(id => (perm[id] = shuffle(["A", "B", "C"])));
  return { o, perm, cur: 0, sel: {}, ok: {}, tries: {}, last: {} };
}
function ktCheck(z, s) {
  const e = [];
  if (!s.t) e.push("Vyber trasu A, B alebo C.");
  if (!s.kabel) e.push("Vyber kábel.");
  if (!s.ul) e.push("Vyber, ako bude kábel uložený.");
  if (s.d === undefined || s.d === "") e.push("Napíš dĺžku kábla v metroch.");
  if (e.length) return e;
  const t = z.trasy.find(x => x.n === s.t);
  if (t.chyba) e.push("Trasa " + ktPism(z, t) + ": " + t.chyba);
  if (!z.kabel.includes(s.kabel)) e.push("Kábel: " + z.kabelTip);
  if (!z.ul.includes(s.ul)) e.push("Uloženie: " + z.ulTip);
  if (!t.chyba && Math.abs(parseFloat(String(s.d).replace(",", ".")) - ktKabel(z, t)) > 0.3)
    e.push(
      "Dĺžka kábla nesedí. Spočítaj dĺžku trasy po štvorčekoch (1 štvorček = 1 m), pripočítaj úseky hore a dole zo zadania a 1 m rezervu."
    );
  return e;
}
function ktPlan(z, s) {
  const P = z.plan,
    k = Math.min(440 / P.w, 300 / P.h),
    m = 34,
    W = P.w * k + 2 * m,
    H = P.h * k + 2 * m + 10,
    X = x => m + x * k,
    Y = y => m + y * k;
  let g = "";
  P.rooms.forEach(([x, y, w, h, n, mokra]) => {
    g += `<rect x="${X(x)}" y="${Y(y)}" width="${w * k}" height="${h * k}" fill="${mokra ? "rgba(59,130,246,.10)" : "var(--surface)"}"/>`;
  });
  for (let i = 0; i <= P.w; i++) g += `<line x1="${X(i)}" y1="${Y(0)}" x2="${X(i)}" y2="${Y(P.h)}" class="ktg"/>`;
  for (let j = 0; j <= Math.floor(P.h); j++)
    g += `<line x1="${X(0)}" y1="${Y(j)}" x2="${X(P.w)}" y2="${Y(j)}" class="ktg"/>`;
  P.rooms.forEach(([x, y, w, h, n]) => {
    g += `<rect x="${X(x)}" y="${Y(y)}" width="${w * k}" height="${h * k}" class="ktw"/>`;
    g += `<text x="${X(x + w / 2)}" y="${Y(y + h / 2) + 4}" class="ktn">${n}</text>`;
  });
  (P.elec || []).forEach(([a, b, c, d]) => {
    g += `<line x1="${X(a)}" y1="${Y(b)}" x2="${X(c)}" y2="${Y(d)}" class="kte"/><text x="${X((a + c) / 2) + (a === c ? 8 : 0)}" y="${Y((b + d) / 2) + (a === c ? 4 : -7)}" class="ktel" text-anchor="${a === c ? "start" : "middle"}">230 V</text>`;
  });
  (P.blesk || []).forEach(([a, b, c, d]) => {
    g += `<line x1="${X(a)}" y1="${Y(b) + 6}" x2="${X(c)}" y2="${Y(d) + 6}" class="ktb"/><text x="${X(c) + 6}" y="${Y(d) + 10}" class="ktel">hromozvod</text>`;
  });
  const off = { A: -0.12, B: 0, C: 0.12 };
  z.trasy.forEach(t => {
    const L = ktPism(z, t),
      o = off[L] * k,
      pts = t.p.map(([x, y]) => `${X(x) + o},${Y(y) + o}`).join(" "),
      on = s.t === t.n;
    g += `<polyline points="${pts}" fill="none" stroke="${KT_FARBY[L]}" stroke-width="${on ? 5 : 2.5}" stroke-opacity="${!s.t || on ? 1 : 0.45}" stroke-linejoin="round" stroke-linecap="round"${on ? "" : ' stroke-dasharray="7 5"'}/>`;
    const mid = t.p[Math.floor((t.p.length - 1) / 2)],
      nxt = t.p[Math.floor((t.p.length - 1) / 2) + 1],
      lx = X((mid[0] + nxt[0]) / 2) + o,
      ly = Y((mid[1] + nxt[1]) / 2) + o;
    g += `<circle cx="${lx}" cy="${ly}" r="11" fill="${KT_FARBY[L]}"/><text x="${lx}" y="${ly + 4}" class="ktl">${L}</text>`;
  });
  const [rx, ry] = P.r,
    [dx, dy, dn, dole] = P.d;
  g += `<rect x="${X(rx) - 10}" y="${Y(ry) - 10}" width="20" height="20" rx="3" class="ktr"/><text x="${X(rx)}" y="${Y(ry) + 4}" class="ktrt">R</text>`;
  g += `<text x="${X(rx) + (rx >= P.w ? -14 : 14)}" y="${Y(ry) + (ry <= 0 ? 24 : -14)}" class="ktlab" text-anchor="${rx >= P.w ? "end" : "start"}">router</text>`;
  g += `<circle cx="${X(dx)}" cy="${Y(dy)}" r="10" class="ktd"/>`;
  g += `<text x="${X(dx) + (dx >= P.w ? -14 : 14)}" y="${Y(dy) + (dy <= 0 || dole ? 24 : -14)}" class="ktlab" text-anchor="${dx >= P.w ? "end" : "start"}">${dn}</text>`;
  return `<svg class="ktsvg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Pôdorys: ${z.short}">${g}<text x="${m}" y="${H - 8}" class="ktsc">1 štvorček = 1 m · prerušovaná čiara = nevybraná trasa</text></svg>`;
}
function renderKT() {
  const N = SV.kt,
    root = $("#kt");
  if (!N || !root) return;
  const z = ktZak(N.o[N.cur]),
    s = N.sel[z.id] || (N.sel[z.id] = {}),
    done = !!N.ok[z.id],
    dis = done || sent ? "disabled" : "";
  const sel = (key, opts, label) =>
    `<label class="fld"><span>${label}</span><select data-k="${key}" ${dis}><option value="">vyber</option>${opts
      .map(([v, n]) => `<option value="${v}" ${s[key] === v ? "selected" : ""}>${n}</option>`)
      .join("")}</select></label>`;
  root.innerHTML = `<div class="orders">${N.o
    .map((id, i) => {
      const q = ktZak(id);
      return `<button data-i="${i}" aria-pressed="${i === N.cur}"><span class="ono">Zákazka ${i + 1}</span><b>${q.short}</b><span class="meta">${N.ok[id] ? '<span class="ok">hotová</span>' : (N.tries[id] || 0) + " pokusov"}</span></button>`;
    })
    .join("")}</div>
  <div class="box ktbox"><h2>${z.short}</h2><p>${z.t}</p></div>
  <div class="ktgrid">
    <div class="box ktplan">${ktPlan(z, s)}</div>
    <div class="box ktform">
      <div class="fld"><span>Trasa</span><div class="ktseg" role="group" aria-label="Trasa">${[...z.trasy]
        .sort((a, b) => ktPism(z, a).localeCompare(ktPism(z, b)))
        .map(
          t =>
            `<button data-t="${t.n}" aria-pressed="${s.t === t.n}" ${dis}><i style="background:${KT_FARBY[ktPism(z, t)]}"></i>${ktPism(z, t)}</button>`
        )
        .join("")}</div></div>
      ${sel("kabel", KT_KABEL, "Kábel")}
      ${sel("ul", KT_UL, "Uloženie kábla")}
      <label class="fld"><span>Dĺžka kábla (m)</span><input id="ktD" inputmode="decimal" autocomplete="off" value="${s.d ?? ""}" ${dis} placeholder="napr. 12,5"></label>
      <p class="hint ktpom">Dĺžka kábla = dĺžka trasy + úseky hore a dole + 1 m rezerva.<br>${z.vertT}</p>
      <div class="act"><button class="lnk pri" id="ktGo" ${dis}>Odovzdať zákazku</button><span class="mono">Pokusy: ${N.tries[z.id] || 0}</span></div>
      ${
        done
          ? `<div class="res ok"><b>Zákazka hotová.</b>Trasa ${ktPism(
              z,
              z.trasy.find(t => t.n === s.t)
            )}, kábel ${ktCislo(s.d)} m.</div>`
          : N.last[z.id]
            ? `<div class="res bad"><b>Zákazník návrh neprijal.</b>${N.last[z.id].map(x => "<br>• " + esc(x)).join("")}</div>`
            : ""
      }
    </div>
  </div>`;
  root.querySelectorAll(".orders button").forEach(
    b =>
      (b.onclick = () => {
        N.cur = +b.dataset.i;
        save();
        renderKT();
      })
  );
  root.querySelectorAll(".ktseg button").forEach(
    b =>
      (b.onclick = () => {
        s.t = b.dataset.t;
        log(
          "Káblové trasy",
          z.short,
          "trasa " +
            ktPism(
              z,
              z.trasy.find(t => t.n === s.t)
            )
        );
        save();
        renderKT();
      })
  );
  root.querySelectorAll("select").forEach(
    x =>
      (x.onchange = () => {
        s[x.dataset.k] = x.value;
        const list = x.dataset.k === "kabel" ? KT_KABEL : KT_UL,
          it = list.find(o => o[0] === x.value);
        log("Káblové trasy", z.short, (x.dataset.k === "kabel" ? "kábel: " : "uloženie: ") + (it ? it[1] : "nič"));
        save();
        renderKT();
      })
  );
  const d = $("#ktD");
  if (d)
    d.onchange = () => {
      s.d = d.value.trim();
      save();
    };
  const go = $("#ktGo");
  if (go)
    go.onclick = () => {
      if (d) s.d = d.value.trim();
      const e = ktCheck(z, s);
      const neuplne = e.length && !s.t + !s.kabel + !s.ul + (s.d === "" || s.d === undefined) > 0;
      if (!neuplne) N.tries[z.id] = (N.tries[z.id] || 0) + 1;
      N.last[z.id] = e;
      if (!e.length) N.ok[z.id] = true;
      if (!neuplne)
        log(
          "Káblové trasy",
          z.short,
          e.length
            ? "neprijaté: " + e.join(" ")
            : `hotová: trasa ${ktPism(
                z,
                z.trasy.find(t => t.n === s.t)
              )}, ${ktCislo(s.d)} m`,
          !e.length
        );
      save();
      renderKT();
      upd();
    };
}
const ktStat = () => {
  const N = SV.kt;
  const k = N ? N.o.filter(id => N.ok[id]).length : 0;
  return { ok: k, done: k };
};
