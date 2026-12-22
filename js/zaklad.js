/* Spoločné pomôcky a záznam postupu */
const $ = s => document.querySelector(s);
const shuffle = a => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

// vlastnosť, ktorá sa neuloží do prehliadača (JSON ju vynechá) – na správne odpovede
const skry = (o, k, v) =>
  Object.defineProperty(o, k, { value: v, writable: true, configurable: true, enumerable: false });

/* záznam postupu */
const profile = { meno: "", priezvisko: "", trieda: "" };
let sent = false;
const LOG = [];
let T0 = null;
let PICK = null;
let MODE = null;
// skratky režimu: TEL = telekom, PERM = výsledky sa ukážu až po odoslaní
let TEL = false,
  PERM = false;
let SV = {};
let odhlasujem = false;
let TOK = ""; // podpis pokusu zo servera, bez neho server odpovede nevyhodnotí
let FB = null; // spätná väzba zo servera po odoslaní
const SKEY = "pcdielna_v1";
function log(cast, akcia, detail, ok) {
  if (!T0 && cast !== "Štart" && cast !== "Odoslanie" && cast !== "Dozor") T0 = Date.now();
  setTimeout(save, 0);
  LOG.push({
    t: new Date().toISOString(),
    sec: T0 ? Math.round((Date.now() - T0) / 1000) : 0,
    cast,
    akcia,
    detail,
    ok: ok === undefined ? "" : ok ? "áno" : "nie"
  });
}
function save() {
  if (odhlasujem || !profile.meno) return;
  try {
    localStorage.setItem(
      SKEY,
      JSON.stringify({
        profile,
        T0,
        LOG,
        builds,
        passed,
        lastEval,
        tries,
        aNext,
        aErr,
        order,
        bios: biosSt,
        diag: diagSt,
        sent,
        cur,
        awayN,
        awaySec,
        pasteN,
        copyN,
        pokus,
        kod,
        startOk,
        pick: PICK,
        sv: SV,
        tok: TOK,
        fb: FB,
        ver: 2
      })
    );
  } catch (e) {}
}
function fullName() {
  return (profile.meno + " " + profile.priezvisko).trim();
}
