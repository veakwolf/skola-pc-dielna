/* Správa: kód hodiny a dnešný prehľad. Heslo overuje Google skript, tu sa nikde neukladá natrvalo. */
const $ = s => document.querySelector(s);
const esc = s =>
  String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const HKEY = "pcdielna_admin";
let heslo = "";
try {
  heslo = sessionStorage.getItem(HKEY) || "";
} catch (e) {}

async function admin(data) {
  const ctrl = new AbortController(),
    t = setTimeout(() => ctrl.abort(), 25000);
  try {
    const r = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ akcia: "admin", heslo, ...data }),
      signal: ctrl.signal
    });
    return JSON.parse(await r.text());
  } finally {
    clearTimeout(t);
  }
}
const CHYBY = {
  heslo: r =>
    `Nesprávne heslo.${r.zostava > 0 ? ` Zostávajú ${r.zostava} pokusy, potom sa správa na 15 minút zamkne.` : ""}`,
  zamknute: () => "Príliš veľa zlých pokusov. Správa je na 15 minút zamknutá.",
  bez_hesla: () => "V tabuľke nie je nastavené heslo správcu (hárok Nastavenia, bunka B2)."
};

function zobraz(r) {
  $("#aLogin").hidden = true;
  $("#aPanel").hidden = false;
  $("#aOut").hidden = false;
  $("#aKod").textContent = r.kod || "vypnutý";
  $("#aKod").classList.toggle("off", !r.kod);
  const cas = iso => (iso ? new Date(iso).toLocaleTimeString("sk-SK", { hour: "2-digit", minute: "2-digit" }) : "–");
  const d = r.dnes || [];
  $("#aDnes").innerHTML = d.length
    ? "<thead><tr><th>Žiak</th><th>Trieda</th><th>Prihlásený</th><th>Odoslal</th><th>Štarty</th><th>Kontrola</th></tr></thead><tbody>" +
      d
        .map(z => {
          const pozn = [
            z.zlyKod ? `zlý kód ${z.zlyKod}×` : "",
            z.odhlasil ? `odhlásil sa bez odoslania ${z.odhlasil}×` : ""
          ].filter(Boolean);
          const k = z.odoslal ? z.kontrola || "" : "";
          return `<tr><td>${esc(z.meno)}</td><td>${esc(z.trieda)}</td><td class="mono">${cas(z.start)}</td><td class="mono">${z.odoslal ? cas(z.odoslal) : '<span class="adm-no">nie</span>'}</td><td class="mono ${z.starty > 1 ? "adm-bad" : ""}">${z.starty}</td><td class="${k && k !== "OK" ? "adm-bad" : ""}">${esc([k, ...pozn].filter(Boolean).join("; ") || "–")}</td></tr>`;
        })
        .join("") +
      "</tbody>"
    : '<tbody><tr><td class="hint">Dnes sa ešte nikto neprihlásil.</td></tr></tbody>';
}
function sprava(t, ok) {
  const m = $("#aMsg");
  m.hidden = false;
  m.className = "note " + (ok ? "ok" : "bad");
  m.textContent = t;
}
async function volaj(data, tlacidlo) {
  if (tlacidlo) tlacidlo.disabled = true;
  try {
    const r = await admin(data);
    if (r.ok) return r;
    if (r.chyba === "heslo" || r.chyba === "zamknute") odhlas(CHYBY[r.chyba](r));
    else sprava((CHYBY[r.chyba] || (() => r.sprava || "Niečo sa pokazilo."))(r));
  } catch (e) {
    sprava("Spojenie s tabuľkou zlyhalo. Skontroluj internet a skús znova.");
  } finally {
    if (tlacidlo) tlacidlo.disabled = false;
  }
  return null;
}
function odhlas(chyba) {
  heslo = "";
  try {
    sessionStorage.removeItem(HKEY);
  } catch (e) {}
  $("#aLogin").hidden = false;
  $("#aPanel").hidden = true;
  $("#aOut").hidden = true;
  $("#aHeslo").value = "";
  $("#aErr").textContent = chyba || "";
  $("#aHeslo").focus();
}

$("#aLogin").onsubmit = async e => {
  e.preventDefault();
  heslo = $("#aHeslo").value.trim();
  if (!heslo) return;
  const b = $("#aGo");
  b.disabled = true;
  b.textContent = "Overujem…";
  $("#aErr").textContent = "";
  try {
    const r = await admin({});
    if (r.ok) {
      try {
        sessionStorage.setItem(HKEY, heslo);
      } catch (x) {}
      zobraz(r);
    } else odhlas((CHYBY[r.chyba] || (() => r.sprava || "Prihlásenie zlyhalo."))(r));
  } catch (x) {
    $("#aErr").textContent = "Spojenie s tabuľkou zlyhalo. Skontroluj internet a skús znova.";
  }
  b.disabled = false;
  b.textContent = "Prihlásiť";
};
async function nastavKod(kod, tlacidlo) {
  const r = await volaj({ op: "kod", kod }, tlacidlo);
  if (!r) return;
  zobraz(r);
  $("#aNovy").value = "";
  sprava(
    r.kod ? `Kód hodiny je teraz ${r.kod}. Povedz ho žiakom.` : "Kód je vypnutý, žiaci sa prihlásia bez neho.",
    true
  );
}
$("#aSet").onsubmit = e => {
  e.preventDefault();
  const k = $("#aNovy").value.trim();
  if (!k) return sprava("Napíš nový kód, alebo použi Vygenerovať.");
  nastavKod(k, e.submitter);
};
// bez znakov, ktoré sa na tabuli pletú (0/O, 1/I/L)
$("#aGen").onclick = e => {
  const Z = "ABCDEFGHJKMNPRSTUVXYZ23456789",
    r = crypto.getRandomValues(new Uint8Array(5));
  nastavKod([...r].map(x => Z[x % Z.length]).join(""), e.currentTarget);
};
$("#aOff").onclick = e => nastavKod("", e.currentTarget);
$("#aRefresh").onclick = async e => {
  const r = await volaj({}, e.currentTarget);
  if (r) zobraz(r);
};
$("#aOut").onclick = () => odhlas();

if (heslo)
  volaj({}).then(r => {
    if (r) zobraz(r);
  });
