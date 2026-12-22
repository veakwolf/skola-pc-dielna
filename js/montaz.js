/* Montáž: poradie krokov */
let STEPS = PC_STEPS;
let aNext = 0,
  aErr = 0,
  order = [],
  asmLock = 0;
function rigSvg() {
  const v = (from, to) => (aNext > from && (to === undefined || aNext <= to) ? 1 : 0);
  const B = (dx, dy) => `<rect class="bd" x="${dx}" y="${dy}" width="140" height="170" rx="3"/>
   <g opacity="${v(1)}"><rect class="cu" x="${dx + 45}" y="${dy + 30}" width="34" height="34" rx="2"/><text class="lb" x="${dx + 50}" y="${dy + 51}" style="fill:#3b4048">CPU</text></g>
   <g opacity="${v(2)}"><circle class="pt" cx="${dx + 62}" cy="${dy + 47}" r="24" fill-opacity=".92"/><circle cx="${dx + 62}" cy="${dy + 47}" r="9" fill="#8b939d"/></g>
   <g opacity="${v(3)}"><rect class="pt" x="${dx + 100}" y="${dy + 16}" width="7" height="72"/><rect class="pt" x="${dx + 112}" y="${dy + 16}" width="7" height="72"/></g>
   <g opacity="${v(4)}"><rect class="pt" x="${dx + 30}" y="${dy + 100}" width="62" height="9"/></g>`;
  return `<svg viewBox="0 0 540 290" role="img" aria-label="Stav montáže">
   <text class="lb" x="12" y="14">PRACOVNÝ STÔL</text><text class="lb" x="222" y="14">SKRINKA</text>
   <g opacity="${v(0)}"><circle class="ok" cx="110" cy="10" r="4"/><text class="tx" x="118" y="14">uzemnené</text></g>
   <rect class="fr" x="12" y="30" width="180" height="200" rx="4"/>
   <g opacity="${aNext <= 6 ? 1 : 0}">${B(32, 45)}</g>
   <rect class="cs" x="222" y="24" width="300" height="256" rx="6"/>
   <g opacity="${v(5)}">${[
     [255, 58],
     [375, 58],
     [255, 200],
     [375, 200],
     [315, 130]
   ]
     .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" fill="#8b939d"/>`)
     .join("")}<rect x="236" y="48" width="9" height="46" fill="#8b939d"/></g>
   <g opacity="${v(6)}">${B(245, 45)}</g>
   <g opacity="${v(7)}"><rect class="pt" x="245" y="232" width="120" height="38" rx="2"/><circle cx="275" cy="251" r="12" fill="none" stroke="#8b939d"/><text class="lb" x="300" y="255" style="fill:#c9cdd3">PSU</text></g>
   <g opacity="${v(8)}"><path class="cb" d="M340 232 C 410 210, 410 160, 380 140"/><path class="cb" d="M300 232 C 210 200, 220 60, 275 50"/></g>
   <g opacity="${v(9)}"><rect class="pt" x="255" y="175" width="170" height="20" rx="2"/><circle cx="300" cy="185" r="7" fill="none" stroke="#8b939d"/><circle cx="350" cy="185" r="7" fill="none" stroke="#8b939d"/></g>
   <g opacity="${v(10)}"><path class="fp" d="M505 50 C 480 120, 470 220, 380 214"/><path class="fp" d="M500 52 C 470 130, 460 225, 372 218"/></g>
   <g opacity="${v(11)}"><circle class="ok" cx="505" cy="40" r="5"/><text class="tx" x="430" y="268">POST OK</text></g>
  </svg>`;
}
function renderAsm() {
  if (MODE && MODE.m3d) return w3Sync();
  $("#rig").innerHTML = rigSvg();
  const hot = SV.asmDone || [];
  $("#proc").innerHTML =
    hot.map(i => `<li>${STEPS[i][0]}</li>`).join("") + (hot.length < STEPS.length ? `<li class="todo">…</li>` : "");
  $("#pool").innerHTML =
    order
      .filter(i => !(SV.asmDone || []).includes(i))
      .map(i => `<button data-i="${i}">${STEPS[i][0]}</button>`)
      .join("") || '<p class="hint" style="margin:4px">Všetky kroky sú v postupe.</p>';
  $("#aErr").textContent = "chyby: " + aErr;
  $("#pool")
    .querySelectorAll("button")
    .forEach(
      b =>
        (b.onclick = async () => {
          if (Date.now() < asmLock) return;
          asmLock = Date.now() + 60000;
          const i = +b.dataset.i,
            m = $("#aMsg");
          m.className = "note";
          m.textContent = "Overujem…";
          const r = await over({ typ: "step", sada: stepsSada(), v: STEPS[i][0] });
          asmLock = Date.now() + 500;
          if (r.chyba) {
            m.className = "note bad";
            m.textContent = r.chyba;
            return;
          }
          log("Montáž", "vybral krok", STEPS[i][0], r.ok);
          if (r.ok) {
            SV.asmDone = [...(SV.asmDone || []), i];
            aNext = SV.asmDone.length;
            m.className = "note" + (aNext === STEPS.length ? " ok" : "");
            m.textContent =
              aNext === STEPS.length
                ? TEL
                  ? "Rozvod je namontovaný v správnom poradí."
                  : "Počítač je zložený v správnom poradí."
                : "Správne. Ďalší krok?";
            renderAsm();
          } else {
            aErr++;
            m.className = "note bad";
            m.textContent = "Toto ešte nie. " + (r.why || "");
            b.classList.add("shake");
            setTimeout(() => b.classList.remove("shake"), 600);
            $("#aErr").textContent = "chyby: " + aErr;
          }
          upd();
        })
    );
}
$("#aReset").onclick = () => {
  log("Montáž", "začal odznova", "");
  over({ typ: "stepreset", sada: stepsSada() });
  SV.asmDone = [];
  aNext = 0;
  order = shuffle(STEPS.map((_, i) => i));
  $("#aMsg").className = "note";
  $("#aMsg").textContent = "Začni prvým krokom.";
  renderAsm();
  upd();
};
// názov postupu v dátach (PC_STEPS, T3_STEPS, DATA_STEPS), podľa neho server pozná správne poradie
const stepsSada = () => Object.keys(OTAZKY).find(k => OTAZKY[k] === STEPS) || "";
