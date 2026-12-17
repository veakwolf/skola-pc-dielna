// PC Dielňa – príjem výsledkov do Google Tabuľky
// Vlož do Rozšírenia → Apps Script v tabuľke a nasaď ako webovú aplikáciu
// (Spustiť ako: ja, Prístup: ktokoľvek). Po každej zmene tohto kódu:
// Nasadiť → Spravovať nasadenia → ceruzka → Verzia: Nová verzia → Nasadiť (URL ostane rovnaká).
//
// Hárok „Nastavenia“: B1 = kód hodiny (prázdne = nekontroluje sa), B2 = heslo do správy (admin.html).
// Kód sa dá meniť v správe alebo priamo v tabuľke, žiaci ho zadajú pri prihlásení.

const HODIN_STARTY = 12; // za koľko hodín dozadu sa rátajú štarty toho istého žiaka

function doPost(e) {
  // overenie odpovede zapisuje iba do cache pokusu, nečaká na zámok, aby bolo rýchle
  try {
    const d0 = JSON.parse(e.postData.contents);
    if (d0.akcia === "over") return json_(over_(SpreadsheetApp.getActiveSpreadsheet(), d0));
  } catch (err) {
    return json_({ ok: false, sprava: "Chyba servera: " + err.message });
  }
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(30000);
  } catch (err) {
    return json_({ ok: false, sprava: "Server je zaneprázdnený." });
  }
  try {
    const d = JSON.parse(e.postData.contents);
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const akcia = d.akcia || "odovzdanie";
    if (akcia === "admin") return json_(admin_(ss, d));
    // ukážková trieda na dni otvorených dverí ide bez kódu hodiny, výsledky sa neodosielajú
    const kodOk = kontrolaKodu_(ss, d.kod) || (akcia === "start" && d.trieda === "Ukážka");

    if (akcia === "start") {
      zapisStart_(ss, d, "štart", kodOk);
      return json_(kodOk ? { ok: true, tok: d.pokus ? token_(d) : "" } : { ok: false, chyba: "kod" });
    }
    if (akcia === "odhlasenie") {
      zapisStart_(ss, d, "odhlásil sa bez odoslania (krokov: " + (d.kroky || 0) + ")", kodOk);
      return json_({ ok: true });
    }
    if (!kodOk) return json_({ ok: false, chyba: "kod" });
    return json_(odovzdanie_(ss, d));
  } catch (err) {
    return json_({ ok: false, sprava: "Chyba servera: " + err.message });
  } finally {
    lock.releaseLock();
  }
}

function odovzdanie_(ss, d) {
  const HLAVICKA = [
    "Odoslané",
    "Meno",
    "Priezvisko",
    "Trieda",
    "Začiatok",
    "Koniec",
    "Minút",
    "Zostavy (z 3)",
    "Montáž hotová",
    "Montáž chyby",
    "BIOS správne",
    "BIOS spolu",
    "Servis správne",
    "Servis spolu",
    "Chybných krokov spolu",
    "Režim",
    "Odchody zo stránky",
    "Mimo stránky (s)",
    "Vložený text",
    "Štartov za " + HODIN_STARTY + " h",
    "Kontrola",
    "Súhrn",
    "Pokus",
    "Kopírovaný text"
  ];
  const odov = sheet_(ss, "Odovzdania", HLAVICKA);
  const pokus = String(d.pokus || "");

  // to isté odovzdanie poslané znova (napr. po výpadku internetu) sa nezapíše dvakrát
  if (pokus) {
    const n = odov.getLastRow();
    if (n > 1) {
      const pokusy = odov.getRange(2, HLAVICKA.indexOf("Pokus") + 1, n - 1, 1).getValues();
      if (pokusy.some(r => String(r[0]) === pokus)) return { ok: true, duplikat: true };
    }
  }

  const kroky = Array.isArray(d.kroky) ? d.kroky : [];
  const starty = pocetStartov_(ss, d);
  const kontrola = [];
  const chyby = kroky.filter(k => k.ok === "nie" && k.cast !== "Dozor").length;
  if (chyby !== Number(d.chyby_spolu)) kontrola.push("počet chýb nesedí so záznamom krokov");
  if (!kroky.some(k => k.cast === "Štart" && k.akcia === "prihlásenie")) kontrola.push("v zázname chýba prihlásenie");
  const zac = new Date(d.zaciatok),
    kon = new Date(d.koniec);
  if (!(zac <= kon) || kon - zac > 24 * 3600 * 1000) kontrola.push("nezmyselný čas začiatku/konca");
  if (kroky.length < 3) kontrola.push("takmer prázdny záznam krokov");
  if (starty === 0) kontrola.push(d.start_overeny === false ? "štart bez internetu" : "štart nebol zaznamenaný");
  if (starty > 1) kontrola.push("začal " + starty + "×");
  const max = { bios: Number(d.bios_spolu) || 0, servis: Number(d.servis_spolu) || 0 };
  if (Number(d.bios) > max.bios || Number(d.servis) > max.servis) kontrola.push("viac správnych ako otázok");
  const H = hodnot_(ss, d);
  H.dov.forEach(x => kontrola.push(x));
  Object.keys(H.val).forEach(k => (d[k] = H.val[k]));
  if (H.val.bios !== undefined || H.val.servis !== undefined)
    d.suhrn =
      (d.suhrn || "") +
      " | Overené serverom: " +
      [
        H.val.bios !== undefined ? H.val.bios + " z " + H.val.bios_spolu : "",
        H.val.servis !== undefined ? H.val.servis + " z " + H.val.servis_spolu : "",
        H.val.zostavy !== undefined ? "zostavy/kábel " + H.val.zostavy : "",
        H.val.kon !== undefined ? "konektory " + H.val.kon : ""
      ]
        .filter(Boolean)
        .join(", ");
  const uz = pocetOdovzdani_(odov, HLAVICKA, d);
  if (uz) kontrola.push("dnes už odoslal " + uz + "×");

  odov.appendRow(
    bezpecne_([
      new Date(),
      d.meno,
      d.priezvisko,
      d.trieda,
      zac,
      kon,
      d.minut,
      d.zostavy,
      d.montaz_hotova === "" ? "" : d.montaz_hotova ? "áno" : "nie",
      d.montaz_chyby,
      d.bios,
      d.bios_spolu,
      d.servis,
      d.servis_spolu,
      d.chyby_spolu,
      d.rezim || "",
      d.odchody || 0,
      d.odchody_s || 0,
      d.vlozene || 0,
      starty,
      kontrola.join("; ") || "OK",
      d.suhrn || "",
      pokus,
      d.kopie || 0
    ])
  );
  if (kontrola.length) odov.getRange(odov.getLastRow(), HLAVICKA.indexOf("Kontrola") + 1).setBackground("#fde2e1");

  const ks = sheet_(ss, "Kroky", [
    "Meno",
    "Priezvisko",
    "Trieda",
    "Čas",
    "Sekunda od začiatku",
    "Časť",
    "Akcia",
    "Detail",
    "Správne",
    "Pokus"
  ]);
  const rows = kroky.map(k => [
    d.meno,
    d.priezvisko,
    d.trieda,
    new Date(k.t),
    k.sec,
    k.cast,
    k.akcia,
    k.detail,
    k.ok,
    pokus
  ]);
  if (rows.length) ks.getRange(ks.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows.map(bezpecne_));
  return { ok: true, fb: H.fb, val: H.val };
}
function pocetOdovzdani_(odov, H, d) {
  const n = odov.getLastRow();
  if (n < 2) return 0;
  const od = new Date();
  od.setHours(0, 0, 0, 0);
  return odov
    .getRange(2, 1, n - 1, 4)
    .getValues()
    .filter(r => new Date(r[0]) >= od && norm_(r[1]) === norm_(d.meno) && norm_(r[2]) === norm_(d.priezvisko) && String(r[3]) === String(d.trieda)).length;
}

function zapisStart_(ss, d, udalost, kodOk) {
  const sh = sheet_(ss, "Štarty", ["Čas", "Udalosť", "Meno", "Priezvisko", "Trieda", "Režim", "Kód OK", "Pokus"]);
  sh.appendRow(
    bezpecne_([
      new Date(),
      udalost,
      d.meno,
      d.priezvisko,
      d.trieda,
      d.rezim || "",
      kodOk ? "áno" : "nie",
      d.pokus || ""
    ])
  );
}

function pocetStartov_(ss, d) {
  const sh = ss.getSheetByName("Štarty");
  if (!sh || sh.getLastRow() < 2) return 0;
  const od = Date.now() - HODIN_STARTY * 3600 * 1000;
  const kto = norm_(d.meno) + "|" + norm_(d.priezvisko) + "|" + d.trieda;
  // rátajú sa rôzne pokusy (opakované prihlásenie s tým istým pokusom je jeden štart)
  const pokusy = sh
    .getRange(2, 1, sh.getLastRow() - 1, 8)
    .getValues()
    .filter(
      r =>
        r[1] === "štart" &&
        r[6] === "áno" &&
        new Date(r[0]).getTime() >= od &&
        norm_(r[2]) + "|" + norm_(r[3]) + "|" + r[4] === kto
    )
    .map(r => String(r[7]));
  return new Set(pokusy).size;
}

function kontrolaKodu_(ss, kod) {
  const sh = ss.getSheetByName("Nastavenia") || nastavenia_(ss);
  const spravny = String(sh.getRange("B1").getValue()).trim().toUpperCase();
  return (
    !spravny ||
    String(kod || "")
      .trim()
      .toUpperCase() === spravny
  );
}

function nastavenia_(ss) {
  const sh = ss.insertSheet("Nastavenia");
  sh.getRange("A1:B2").setValues([
    ["Kód hodiny", ""],
    ["Heslo správcu", ""]
  ]);
  sh.getRange("A3").setValue(
    "Keď je B1 prázdne, kód sa nekontroluje. Bez hesla v B2 sa správa (admin.html) nedá otvoriť."
  );
  sh.getRange("A1:A2").setFontWeight("bold");
  return sh;
}

/* ===== správa (admin.html) ===== */
const ADMIN_POKUSY = 5; // po toľkých zlých heslách sa správa zamkne
const ADMIN_ZAMOK_S = 15 * 60; // na koľko sekúnd
const ADMIN_RELACIA_S = 4 * 3600; // ako dlho platí prihlásenie do správy
const VERZIA = 6; // správa (admin.html) podľa toho pozná, či je skript aktuálny
const ZDROJ = { odov: "Odovzdania", kroky: "Kroky" };
const ARCHIV = { odov: "Archív – Odovzdania", kroky: "Archív – Kroky" };

function admin_(ss, d) {
  const sh = ss.getSheetByName("Nastavenia") || nastavenia_(ss);
  const cache = CacheService.getScriptCache();
  if (d.op === "prihlas") {
    const heslo = String(sh.getRange("B2").getValue()).trim();
    if (!heslo) return { ok: false, chyba: "bez_hesla" };
    const zle = Number(cache.get("admin_zle") || 0);
    if (zle >= ADMIN_POKUSY) return { ok: false, chyba: "zamknute" };
    if (String(d.heslo || "").trim() !== heslo) {
      cache.put("admin_zle", String(zle + 1), ADMIN_ZAMOK_S);
      return { ok: false, chyba: "heslo", zostava: ADMIN_POKUSY - zle - 1 };
    }
    cache.remove("admin_zle");
    const token = Utilities.getUuid() + Utilities.getUuid();
    cache.put("adm_" + token, "1", ADMIN_RELACIA_S);
    return { ok: true, token, ...stav_(ss, sh) };
  }
  // ďalšie požiadavky len s platným prihlásením (token), heslo sa neposiela znova
  const kluc = "adm_" + String(d.token || "");
  if (!d.token || !cache.get(kluc)) return { ok: false, chyba: "relacia" };
  if (d.op === "odhlas") {
    cache.remove(kluc);
    return { ok: true };
  }
  cache.put(kluc, "1", ADMIN_RELACIA_S);
  const zdroj = d.archiv ? ARCHIV : ZDROJ;
  if (d.op === "vysledky") return { ok: true, riadky: vysledky_(ss, zdroj) };
  if (d.op === "kroky") return { ok: true, kroky: kroky_(ss, d.id, zdroj) };
  if (d.op === "zmaz") return { ok: true, ...odstran_(ss, d.ids || [], false, zdroj) };
  if (d.op === "archivuj") return { ok: true, ...odstran_(ss, d.ids || [], true, ZDROJ) };
  if (d.op === "zmazDnes") {
    const v = zmazDnes_(ss, d.ziaci || []);
    return { ok: true, ...v, ...stav_(ss, sh) };
  }
  if (d.op === "kod") {
    const kod = String(d.kod || "")
      .trim()
      .toUpperCase();
    if (kod.length > 20) return { ok: false, sprava: "Kód je príliš dlhý." };
    if (/^[=+\-@]/.test(kod)) return { ok: false, sprava: "Kód nesmie začínať znakom = + - @." };
    sh.getRange("B1").setValue(kod);
  }
  return { ok: true, ...stav_(ss, sh) };
}
function stav_(ss, sh) {
  return { kod: String(sh.getRange("B1").getValue()).trim().toUpperCase(), dnes: dnes_(ss), verzia: VERZIA };
}

// prehľad za dnešok: kto sa prihlásil, kto odoslal a s akou kontrolou
function dnes_(ss) {
  const od = new Date();
  od.setHours(0, 0, 0, 0);
  const ziaci = {};
  const kluc = (m, p, t) => norm_(m) + "|" + norm_(p) + "|" + t;
  const st = ss.getSheetByName("Štarty");
  if (st && st.getLastRow() > 1)
    st.getRange(2, 1, st.getLastRow() - 1, 8)
      .getValues()
      .forEach(r => {
        if (new Date(r[0]) < od) return;
        const k = kluc(r[2], r[3], r[4]);
        const z = (ziaci[k] = ziaci[k] || {
          meno: r[2] + " " + r[3],
          m: r[2],
          p: r[3],
          trieda: r[4],
          start: r[0],
          starty: 0,
          zlyKod: 0,
          odhlasil: 0
        });
        if (r[1] !== "štart") z.odhlasil++;
        else if (r[6] === "áno") z.pokusy = (z.pokusy || []).concat(String(r[7]));
        else z.zlyKod++;
      });
  // aj odovzdania, ktoré sa dnes už stihli archivovať
  [ZDROJ.odov, ARCHIV.odov].forEach(meno => {
    const od2 = ss.getSheetByName(meno);
    if (!od2 || od2.getLastRow() < 2) return;
    {
      const n = od2.getLastColumn();
      const hl = od2.getRange(1, 1, 1, n).getValues()[0];
      const iK = hl.indexOf("Kontrola");
      od2
        .getRange(2, 1, od2.getLastRow() - 1, n)
        .getValues()
        .forEach(r => {
          if (new Date(r[0]) < od) return;
          const k = kluc(r[1], r[2], r[3]);
          const z = (ziaci[k] = ziaci[k] || {
            meno: r[1] + " " + r[2],
            m: r[1],
            p: r[2],
            trieda: r[3],
            starty: 0,
            zlyKod: 0,
            odhlasil: 0
          });
          z.odoslal = r[0];
          z.kontrola = iK >= 0 ? r[iK] : "";
        });
    }
  });
  return Object.values(ziaci)
    .map(z => ({
      ...z,
      starty: new Set(z.pokusy || []).size,
      pokusy: undefined,
      start: z.start ? new Date(z.start).toISOString() : "",
      odoslal: z.odoslal ? new Date(z.odoslal).toISOString() : ""
    }))
    .sort((a, b) => (a.trieda + a.meno).localeCompare(b.trieda + b.meno, "sk"));
}

function norm_(s) {
  return String(s || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function sheet_(ss, name, header) {
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.setFrozenRows(1);
  }
  // doplní hlavičku, ak pribudli nové stĺpce
  const cur = sh.getLastColumn() ? sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0] : [];
  if (cur.length < header.length || header.some((h, i) => cur[i] !== h)) {
    sh.getRange(1, 1, 1, header.length).setValues([header]).setFontWeight("bold");
  }
  return sh;
}

/* ===== výsledky v správe ===== */
const POLIA = {
  odoslane: "Odoslané",
  meno: "Meno",
  priezvisko: "Priezvisko",
  trieda: "Trieda",
  zaciatok: "Začiatok",
  koniec: "Koniec",
  minut: "Minút",
  zostavy: "Zostavy (z 3)",
  montaz_hotova: "Montáž hotová",
  montaz_chyby: "Montáž chyby",
  bios: "BIOS správne",
  bios_spolu: "BIOS spolu",
  servis: "Servis správne",
  servis_spolu: "Servis spolu",
  chyby: "Chybných krokov spolu",
  rezim: "Režim",
  odchody: "Odchody zo stránky",
  odchody_s: "Mimo stránky (s)",
  vlozene: "Vložený text",
  starty: "Štartov za " + HODIN_STARTY + " h",
  kontrola: "Kontrola",
  suhrn: "Súhrn",
  pokus: "Pokus",
  kopie: "Kopírovaný text"
};
function odovzdaniaData_(ss, zdroj) {
  const sh = ss.getSheetByName(zdroj.odov);
  if (!sh || sh.getLastRow() < 2) return { sh, H: [], data: [] };
  const n = sh.getLastColumn();
  return { sh, H: sh.getRange(1, 1, 1, n).getValues()[0], data: sh.getRange(2, 1, sh.getLastRow() - 1, n).getValues() };
}
const cas_ = v => (v instanceof Date ? v.getTime() : new Date(v).getTime());
function idRiadku_(r, H) {
  const p = r[H.indexOf("Pokus")];
  return p ? String(p) : "t" + cas_(r[0]) + "|" + r[1] + "|" + r[2];
}
function vysledky_(ss, zdroj) {
  const { H, data } = odovzdaniaData_(ss, zdroj);
  const sig = signaly_(ss, zdroj);
  return data
    .filter(r => r[1] || r[2])
    .map(r => {
      const o = { id: idRiadku_(r, H) };
      for (const k in POLIA) {
        const i = H.indexOf(POLIA[k]);
        let v = i >= 0 ? r[i] : "";
        if (v instanceof Date) v = v.toISOString();
        o[k] = v;
      }
      if (o.pokus && sig[o.pokus]) o.signaly = sig[o.pokus];
      return o;
    });
}

// signály z prehľadu krokov: návrat zo stránky rovno so správnou odpoveďou,
// správne odpovede rýchlejšie, ako sa dá otázka prečítať, kopírovanie a vkladanie
function signaly_(ss, zdroj) {
  const sh = ss.getSheetByName(zdroj.kroky);
  if (!sh || sh.getLastRow() < 2) return {};
  const data = sh.getRange(2, 1, sh.getLastRow() - 1, Math.max(10, sh.getLastColumn())).getValues();
  const out = {},
    stav = {};
  const BEZ_CASU = ["Montáž", "RJ45", "Konfigurátor", "Návrh siete", "Štart", "Odoslanie"];
  data.forEach(k => {
    const p = String(k[9] || "");
    if (!p) return;
    const o = (out[p] = out[p] || {
      odpovede: 0,
      spravne: 0,
      poOdchode: 0,
      poOdchodeSpravne: 0,
      rychle: 0,
      dlheOdchody: 0,
      kopie: 0,
      vlozenia: 0
    });
    const st = (stav[p] = stav[p] || { prev: null, prec: false });
    const sec = Number(k[4]) || 0,
      cast = String(k[5]),
      akcia = String(k[6]);
    if (cast === "Dozor") {
      if (akcia === "opustil stránku") {
        st.prec = true;
        const m = String(k[7]).match(/(\d+)\s*s/);
        if (m && +m[1] >= 20) o.dlheOdchody++;
      } else if (akcia.indexOf("skopíroval") === 0) o.kopie++;
      else if (akcia.indexOf("vložil") === 0) o.vlozenia++;
      return;
    }
    if (k[8] === "áno" || k[8] === "nie") {
      o.odpovede++;
      if (k[8] === "áno") o.spravne++;
      if (st.prec) {
        o.poOdchode++;
        if (k[8] === "áno") o.poOdchodeSpravne++;
      }
      if (k[8] === "áno" && st.prev !== null && sec - st.prev <= 3 && BEZ_CASU.indexOf(cast) < 0) o.rychle++;
      st.prec = false;
    }
    st.prev = sec;
  });
  return out;
}
// podľa čoho sa nájdu kroky odovzdania: pokus, alebo pri starších meno + trieda + čas práce
function ciele_(ss, ids, zdroj) {
  const { sh, H, data } = odovzdaniaData_(ss, zdroj);
  const want = new Set(ids.map(String)),
    riadky = [],
    ciele = [];
  data.forEach((r, i) => {
    if (!want.has(idRiadku_(r, H))) return;
    riadky.push(i + 2);
    ciele.push({
      pokus: String(r[H.indexOf("Pokus")] || ""),
      kto: norm_(r[1]) + "|" + norm_(r[2]) + "|" + r[3],
      od: cas_(r[4]) - 60000,
      do: cas_(r[5]) + 60000
    });
  });
  return { sh, H, data, riadky, ciele };
}
function krokyRiadky_(ss, ciele, zdroj) {
  const sh = ss.getSheetByName(zdroj.kroky);
  if (!sh || sh.getLastRow() < 2 || !ciele.length) return { sh, riadky: [], hodnoty: [] };
  const n = Math.max(10, sh.getLastColumn());
  const data = sh.getRange(2, 1, sh.getLastRow() - 1, n).getValues();
  const riadky = [],
    hodnoty = [];
  data.forEach((k, i) => {
    const t = cas_(k[3]),
      kto = norm_(k[0]) + "|" + norm_(k[1]) + "|" + k[2];
    const ok = ciele.some(c => (c.pokus ? String(k[9]) === c.pokus : !k[9] && kto === c.kto && t >= c.od && t <= c.do));
    if (ok) {
      riadky.push(i + 2);
      hodnoty.push(k);
    }
  });
  return { sh, riadky, hodnoty };
}
function kroky_(ss, id, zdroj) {
  const { ciele } = ciele_(ss, [id], zdroj);
  return krokyRiadky_(ss, ciele, zdroj).hodnoty.map(k => ({
    t: k[3] instanceof Date ? k[3].toISOString() : String(k[3]),
    sec: k[4],
    cast: k[5],
    akcia: k[6],
    detail: k[7],
    ok: k[8]
  }));
}
function odstran_(ss, ids, archiv, zdroj) {
  const o = ciele_(ss, ids, zdroj);
  const k = krokyRiadky_(ss, o.ciele, zdroj);
  if (archiv) {
    if (o.riadky.length) {
      const a = ss.getSheetByName(ARCHIV.odov) || ss.insertSheet(ARCHIV.odov);
      if (a.getLastRow() === 0) a.getRange(1, 1, 1, o.H.length).setValues([o.H]).setFontWeight("bold");
      const vals = o.riadky.map(r => o.data[r - 2]);
      a.getRange(a.getLastRow() + 1, 1, vals.length, vals[0].length).setValues(vals);
    }
    if (k.riadky.length) {
      const a = ss.getSheetByName(ARCHIV.kroky) || ss.insertSheet(ARCHIV.kroky);
      if (a.getLastRow() === 0)
        a.getRange(1, 1, 1, 10)
          .setValues([
            [
              "Meno",
              "Priezvisko",
              "Trieda",
              "Čas",
              "Sekunda od začiatku",
              "Časť",
              "Akcia",
              "Detail",
              "Správne",
              "Pokus"
            ]
          ])
          .setFontWeight("bold");
      a.getRange(a.getLastRow() + 1, 1, k.hodnoty.length, k.hodnoty[0].length).setValues(k.hodnoty);
    }
  }
  zmazRiadky_(k.sh, k.riadky);
  zmazRiadky_(o.sh, o.riadky);
  return { odovzdania: o.riadky.length, kroky: k.riadky.length };
}
// maže odspodu po súvislých blokoch, aby to bolo rýchle aj pri tisícoch krokov
function zmazRiadky_(sh, riadky) {
  if (!sh || !riadky.length) return;
  const r = [...riadky].sort((a, b) => b - a);
  let i = 0;
  while (i < r.length) {
    let j = i;
    while (j + 1 < r.length && r[j + 1] === r[j] - 1) j++;
    sh.deleteRows(r[j], j - i + 1);
    i = j + 1;
  }
}

// text od žiaka, ktorý začína =, +, - alebo @, by tabuľka brala ako vzorec
function bezpecne_(riadok) {
  return riadok.map(v => (typeof v === "string" && /^[=+\-@]/.test(v) ? "'" + v : v));
}

// zmaže dnešné štarty vybraných žiakov a ich dnešné odovzdania aj s krokmi (napr. testy učiteľa)
function zmazDnes_(ss, ziaci) {
  const od = new Date();
  od.setHours(0, 0, 0, 0);
  const kto = new Set(ziaci.map(z => norm_(z.m) + "|" + norm_(z.p) + "|" + String(z.t || "")));
  let starty = 0;
  const st = ss.getSheetByName("Štarty");
  if (st && st.getLastRow() > 1) {
    const riadky = [];
    st.getRange(2, 1, st.getLastRow() - 1, 5)
      .getValues()
      .forEach((r, i) => {
        if (new Date(r[0]) >= od && kto.has(norm_(r[2]) + "|" + norm_(r[3]) + "|" + r[4])) riadky.push(i + 2);
      });
    zmazRiadky_(st, riadky);
    starty = riadky.length;
  }
  const { H, data } = odovzdaniaData_(ss, ZDROJ);
  const ids = [];
  data.forEach(r => {
    if (new Date(r[0]) >= od && kto.has(norm_(r[1]) + "|" + norm_(r[2]) + "|" + r[3])) ids.push(idRiadku_(r, H));
  });
  const o = ids.length ? odstran_(ss, ids, false, ZDROJ) : { odovzdania: 0, kroky: 0 };
  return { starty, odovzdania: o.odovzdania, kroky: o.kroky };
}

/* ===== Vyhodnocovanie na serveri =====
   Správne odpovede sú iba v skrytom hárku „Kľúče“ (vkladá ich majster, v repozitári nie sú).
   Stránka dostane pri štarte podpísaný token pokusu, s ním sa pýta na správnosť odpovedí
   a pri odoslaní server výsledky prepočíta sám. Nezhody sa len označia v stĺpci Kontrola. */
let KL_ = null;
function kluce_(ss) {
  if (KL_) return KL_;
  if (typeof KLUCE !== "undefined") return (KL_ = KLUCE);
  const sh = ss.getSheetByName("Kľúče");
  if (!sh || sh.getLastRow() < 1) return null;
  KL_ = JSON.parse(
    sh
      .getRange(1, 1, sh.getLastRow(), 1)
      .getValues()
      .map(r => r[0])
      .join("")
  );
  return KL_;
}
function tajne_() {
  const p = PropertiesService.getScriptProperties();
  let s = p.getProperty("TAJNE");
  if (!s) {
    s = Utilities.getUuid() + Utilities.getUuid();
    p.setProperty("TAJNE", s);
  }
  return s;
}
function token_(d) {
  const t = [d.pokus, norm_(d.meno), norm_(d.priezvisko), String(d.trieda || ""), String(d.rezim || "")].join("|");
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(t, tajne_())).slice(0, 32);
}
const tokOk_ = d => !!d.tok && !!d.pokus && d.tok === token_(d);
function zaz_(pokus) {
  const v = CacheService.getScriptCache().get("z|" + pokus);
  return v ? JSON.parse(v) : null;
}
function zazUloz_(pokus, z) {
  CacheService.getScriptCache().put("z|" + pokus, JSON.stringify(z), 21600);
}
const polozka_ = (K, k) => {
  const [s, i] = String(k).split(":");
  return K.sady[s] && K.sady[s][+i];
};

function over_(ss, d) {
  if (!tokOk_(d)) return { ok: false, chyba: "tok" };
  const K = kluce_(ss);
  if (!K) return { ok: false, chyba: "kluce" };
  const z = zaz_(d.pokus) || {};
  if (z.odoslane) return { ok: false, chyba: "odoslane" };
  const perm = K.skryte.indexOf(d.rezim) >= 0;
  // token režimu smie overovať iba sady svojho režimu (inak by si žiak cvičnej triedy pozrel odpovede testu)
  const smie = (K.sadyRezim || {})[d.rezim] || [];
  const sada = { q: String(d.k).split(":")[0], step: d.sada, stepreset: d.sada, mt: "MT_SETS3", kt: "KT_ZAK", nc: "NC" }[d.typ];
  if (smie.indexOf(sada) < 0) return { ok: false, chyba: "k" };
  let r = { ok: false, chyba: "typ" };
  if (d.typ === "q") {
    const q = polozka_(K, d.k);
    if (!q) return { ok: false, chyba: "k" };
    const rec = (z["q|" + d.k] = z["q|" + d.k] || { t: 0, ok: false });
    const spr = q.o[q.a],
      ok = d.v === spr;
    if (perm) {
      if (!rec.t) {
        rec.t = 1;
        rec.ok = ok;
        rec.v = d.v;
      }
      r = { ok: null };
    } else if (rec.ok) r = { ok: true, e: q.e };
    else {
      rec.t++;
      rec.ok = ok;
      const ukaz = !ok && !q.u && String(d.k).indexOf("MPS1_KON") !== 0;
      r = ok ? { ok: true, e: q.e } : ukaz ? { ok: false, spravne: spr, e: q.e } : { ok: false };
    }
  } else if (d.typ === "step" || d.typ === "stepreset") {
    const L = K.sady[d.sada];
    if (!L || !/_STEPS$/.test(d.sada)) return { ok: false, chyba: "k" };
    const rec = (z["s|" + d.sada] = z["s|" + d.sada] || { n: 0, err: 0 });
    if (d.typ === "stepreset") {
      rec.n = 0;
      r = { ok: true, n: 0 };
    } else if (rec.n >= L.length) r = { ok: true, n: rec.n };
    else if (d.v === L[rec.n][0]) r = { ok: true, n: ++rec.n };
    else {
      rec.err++;
      r = { ok: false, n: rec.n, why: L[rec.n][1] };
    }
  } else if (d.typ === "mt") {
    const s = K.sady.MT_SETS3[+d.i];
    if (!s) return { ok: false, chyba: "k" };
    const rec = (z["mt|" + d.i] = z["mt|" + d.i] || { t: 0, ok: false });
    const bad = s.p.filter(x => (d.sel || {})[x[0]] !== x[1]).length;
    if (!rec.ok) {
      rec.t++;
      rec.ok = !bad;
    }
    r = { ok: !bad, bad };
  } else if (d.typ === "kt") {
    const zk = K.sady.KT_ZAK.filter(x => x.id === d.id)[0];
    if (!zk) return { ok: false, chyba: "k" };
    const e = ktCheck_(zk, d.s || {}, d.pism || {});
    const rec = (z["kt|" + d.id] = z["kt|" + d.id] || { t: 0, ok: false });
    if (!rec.ok) {
      rec.t++;
      rec.ok = !e.length;
    }
    r = { ok: !e.length, e };
  } else if (d.typ === "nc") {
    const o = K.nc.NC_O.filter(x => x.id === d.id)[0];
    if (!o) return { ok: false, chyba: "k" };
    const e = ncCheck_(K.nc, o, d.s || {});
    const rec = (z["nc|" + d.id] = z["nc|" + d.id] || { t: 0, ok: false });
    if (!rec.ok) {
      rec.t++;
      rec.ok = !e.length;
    }
    r = { ok: !e.length, e };
  }
  zazUloz_(d.pokus, z);
  return r;
}

const ktDlzka_ = p => p.slice(1).reduce((a, c, i) => a + Math.hypot(c[0] - p[i][0], c[1] - p[i][1]), 0);
function ktCheck_(z, s, pism) {
  const e = [];
  if (!s.t || !s.kabel || !s.ul || s.d === undefined || s.d === "") return ["Vyplň všetko: trasu, kábel, uloženie a dĺžku."];
  const t = z.trasy.filter(x => x.n === s.t)[0];
  if (!t) return ["Neznáma trasa."];
  if (t.chyba) e.push("Trasa " + (pism[t.n] || t.n) + ": " + t.chyba);
  if (z.kabel.indexOf(s.kabel) < 0) e.push("Kábel: " + z.kabelTip);
  if (z.ul.indexOf(s.ul) < 0) e.push("Uloženie: " + z.ulTip);
  const dl = Math.round((ktDlzka_(t.p) + z.vert + 1) * 10) / 10;
  if (!t.chyba && Math.abs(parseFloat(String(s.d).replace(",", ".")) - dl) > 0.3)
    e.push(
      "Dĺžka kábla nesedí. Spočítaj dĺžku trasy po štvorčekoch (1 štvorček = 1 m), pripočítaj úseky hore a dole zo zadania a 1 m rezervu."
    );
  return e;
}
function ncCheck_(N, o, s) {
  const e = [],
    g = c => s[c] && N.NC_CAT[c].items.filter(x => x.id === s[c])[0];
  for (const c in N.NC_CAT) if (!g(c)) e.push("Nie je vybrané: " + N.NC_CAT[c].n.replace(/ \(.*\)/, "") + ".");
  if (e.length) return e;
  const sw = g("sw"),
    ap = g("ap"),
    cb = g("cab"),
    op = g("opt"),
    rk = g("rack");
  if (sw.ports < o.dev + (o.ap || 0) + 1) e.push("Switch nemá dosť portov pre všetky zariadenia aj prepojenie s routerom.");
  if (!sw.gb) e.push("Switch nespĺňa požadovanú rýchlosť siete.");
  const poeW = (o.poeDev || 0) + (ap.poe && o.ap ? ap.poe * o.ap : 0);
  if (o.ap && ap.id === "a0") e.push("Zákazník chce Wi-Fi.");
  if (!o.ap && ap.id !== "a0") e.push("Zákazník Wi-Fi nechce, prístupový bod je navyše.");
  if (o.ap && o.apPoe && ap.id === "a2") e.push("Tento prístupový bod sa na mieste nedá napájať.");
  if (poeW && sw.poe < poeW)
    e.push(sw.poe ? "Switch nemá dosť výkonu PoE pre všetky zariadenia." : "Niektoré zariadenia nebudú mať napájanie.");
  if (o.cab.indexOf(cb.cat) < 0) e.push(cb.cat === 3 ? "Kábel nie je určený pre počítačovú sieť." : "Kábel nespĺňa požiadavky zákazky.");
  if (o.dist) {
    if (op.id === "o0") e.push("Vzdialená budova nie je prepojená.");
    else {
      if (op.mm < o.dist) e.push("Zvolená optika nedosiahne na takú vzdialenosť.");
      if (!sw.sfp) e.push("Do switcha sa nedá zapojiť optický modul.");
    }
  } else if (op.id !== "o0") e.push("Optika je v tejto zákazke zbytočná.");
  if (o.pp) {
    if (rk.pp < o.pp) e.push(rk.pp ? "Patch panel nemá dosť portov pre všetky zásuvky." : "Zásuvky nemajú kde byť ukončené.");
  } else if (rk.id !== "q0") e.push("Zákazník rack nechce.");
  let pr = 0;
  for (const c in N.NC_CAT) {
    const it = g(c);
    if (it) pr += it.p * (c === "ap" ? Math.max(o.ap, 1) : 1);
  }
  if (pr > o.budget) e.push("Prekročený rozpočet: " + pr + " € z " + o.budget + " €.");
  return e;
}

/* prepočet výsledkov pri odoslaní; vracia hodnoty na zápis, dôvody podozrenia a spätnú väzbu */
function hodnot_(ss, d) {
  const dov = [],
    val = {},
    fb = {};
  if (!d.tok) {
    dov.push("odoslané bez overenia (stará verzia stránky alebo podvrhnuté)");
    return { val, dov, fb };
  }
  if (!tokOk_(d)) {
    dov.push("neplatný token pokusu (meno, trieda alebo pokus nesedia so štartom)");
    return { val, dov, fb };
  }
  const K = kluce_(ss);
  if (!K) {
    dov.push("chýba hárok Kľúče, výsledky sa neprepočítali");
    return { val, dov, fb };
  }
  const z = zaz_(d.pokus);
  const U = d.ulohy || {};
  const porovnaj = (nazov, klient, server) => {
    if (klient !== undefined && klient !== "" && Number(klient) !== Number(server))
      dov.push(nazov + ": prehliadač poslal " + klient + ", server napočítal " + server);
  };
  if (d.app === "servis") {
    const S = d.raw || {},
      V = K.servis;
    const ok = { k: 0, z: 0, b: 0, d: 0 };
    (S.kO || []).forEach((x, n) => {
      const c = V.KB[x.i],
        a = (S.k || [])[n];
      if (c && a && c.c.every((s, j) => (a.sel || []).indexOf(j) >= 0 === !!s[1])) ok.k++;
    });
    (S.zO || []).forEach((x, n) => {
      const a = (S.z || [])[n],
        c = V.CPUS[x.c],
        g = V.GPUS[x.g];
      if (!a || !c || !g) return;
      const tot = c[1] + g[1] + 50,
        best = V.PSUS.findIndex(p => p[0] >= tot * 1.3 && p[1] >= g[2]);
      if (+a.w === tot && +a.p === best) ok.z++;
    });
    (S.bO || []).forEach((x, n) => {
      const a = (S.b || [])[n],
        tk = V.BT[x.t];
      if (!a || !tk) return;
      const def = Object.assign({}, V.BSDEF, tk.def || {}),
        set = a.set || {},
        need = tk.need;
      const chg = Object.keys(def).filter(k => set[k] !== def[k]);
      if (Object.keys(need).every(k => set[k] === need[k]) && chg.every(k => k in need)) ok.b++;
    });
    (S.dO || []).forEach((x, n) => {
      const a = (S.d || [])[n],
        c = V.DC[x.i];
      if (a && c && a.v === c.o[c.a]) ok.d++;
    });
    porovnaj("BIOS + kompatibilita + zdroj", d.bios, ok.k + ok.z + ok.b);
    porovnaj("Oprava", d.servis, ok.d);
    val.bios = ok.k + ok.z + ok.b;
    val.bios_spolu = (S.kO || []).length + (S.zO || []).length + (S.bO || []).length;
    val.servis = ok.d;
    val.servis_spolu = (S.dO || []).length;
    const sx = S.sx || {};
    const prijate = (sx.o || []).filter(id => {
      const zz = SZ_.filter(q => q.id === id)[0];
      return zz && sx.sel && sx.sel[id] && !sxCheck_(zz, sx.sel[id]).length;
    }).length;
    porovnaj("Setup", d.zostavy, prijate);
    val.zostavy = prijate;
    // spätná väzba len k úlohám, ktoré žiak odovzdal, a najviac v počte, koľko ich má zadanie
    const len = { kO: 5, dO: 6, bO: 6 };
    ["kO", "dO", "bO"].forEach(k => {
      if ((S[k] || []).length > len[k]) dov.push("poslal viac úloh, ako má zadanie (" + k + ")");
    });
    fb.servis = {
      KB: (S.kO || []).slice(0, 5).map((x, n) => ((S.k || [])[n] ? V.KB[x.i] : null)),
      DC: (S.dO || []).slice(0, 6).map((x, n) => ((S.d || [])[n] ? { a: V.DC[x.i].o[V.DC[x.i].a], e: V.DC[x.i].e } : null)),
      BT: (S.bO || []).slice(0, 6).map((x, n) => ((S.b || [])[n] ? V.BT[x.t].need : null))
    };
  } else {
    if (!z) dov.push("server nemá záznam overení tohto pokusu, výsledky sa neprepočítali");
    const Z = z || {};
    const qOk = L => (L || []).filter(k => Z["q|" + k] && Z["q|" + k].ok).length;
    if (U.b) {
      porovnaj("Otázky", d.bios, qOk(U.b));
      val.bios = qOk(U.b);
      val.bios_spolu = U.b.length;
    }
    if (U.d) {
      porovnaj("Poruchy", d.servis, qOk(U.d));
      val.servis = qOk(U.d);
      val.servis_spolu = U.d.length;
    }
    if (U.nc) {
      const n = U.nc.filter(id => Z["nc|" + id] && Z["nc|" + id].ok).length;
      porovnaj("Návrh siete", d.servis, n);
      val.servis = n;
      val.servis_spolu = U.nc.length;
    }
    if (U.steps) {
      const s = Z["s|" + U.steps] || { n: 0, err: 0 },
        hot = s.n >= (K.sady[U.steps] || []).length;
      if (d.montaz_hotova === true && !hot) dov.push("Montáž: prehliadač hlási hotovú, server nie");
      val.montaz_hotova = hot;
      val.montaz_chyby = s.err;
    }
    if (U.rj) {
      const R = U.rj,
        N = K.rj,
        moz =
          R.typ === "krížený"
            ? [
                ["T568B", "T568A"],
                ["T568A", "T568B"]
              ]
            : [
                ["T568B", "T568B"],
                ["T568A", "T568A"]
              ];
      const ok = moz.some(m => [0, 1].every(e => N[m[e]].every((c, k) => ((R.sel || {})[e ? "R" : "L"] || [])[k] === c)));
      porovnaj("Kábel RJ45", d.zostavy, ok ? 1 : 0);
      val.zostavy = ok ? 1 : 0;
    }
    if (U.kt) {
      const n = U.kt.filter(id => Z["kt|" + id] && Z["kt|" + id].ok).length;
      porovnaj("Káblové trasy", d.zostavy, n);
      val.zostavy = n;
    }
    if (U.mt) {
      const n = U.mt.filter(i => Z["mt|" + i] && Z["mt|" + i].ok).length;
      porovnaj("Pojmy", d.zostavy, n);
      val.zostavy = n;
    }
    if (U.kon) {
      const n = qOk(U.kon);
      if (d.kon !== undefined && +d.kon !== n) dov.push("Konektory: prehliadač poslal " + d.kon + ", server napočítal " + n);
      val.kon = n;
    }
    // pri známkovaných režimoch sa správne odpovede ukážu až po odoslaní
    // spätná väzba len k otázkam, na ktoré žiak v tomto pokuse naozaj odpovedal (najviac 30)
    const fbq = L =>
      (L || [])
        .filter((k, i, A) => A.indexOf(k) === i && Z["q|" + k])
        .slice(0, 30)
        .map(k => {
        const q = polozka_(K, k),
          r = Z["q|" + k] || {};
        return { k, ok: !!r.ok, v: r.v || null, spravne: q ? q.o[q.a] : "", e: q ? q.e : "" };
      });
    fb.b = fbq(U.b);
    fb.d = fbq(U.d);
    if (U.nc)
      fb.nc = U.nc.map(id => {
        const o = K.nc.NC_O.filter(x => x.id === id)[0];
        return { id, ok: !!(Z["nc|" + id] || {}).ok, e: o && d.ncSel && d.ncSel[id] ? ncCheck_(K.nc, o, d.ncSel[id]) : [] };
      });
    Z.odoslane = 1;
    zazUloz_(d.pokus, Z);
  }
  // 3D stavba: výsledok je v prehliadači, overí sa aspoň podľa záznamu krokov
  const kroky = Array.isArray(d.kroky) ? d.kroky : [];
  if (d.stavba) {
    const st = kroky.filter(k => (k.cast === "Stavba" || k.cast === "Montáž") && k.akcia === "hotové");
    const er = kroky.filter(k => (k.cast === "Stavba" || k.cast === "Montáž") && k.akcia === "chyba").length;
    if (st.length < d.stavba.hotove) dov.push("Stavba PC: v zázname je menej krokov (" + st.length + "), ako hlási výsledok (" + d.stavba.hotove + ")");
    if (er !== d.stavba.chyby) dov.push("Stavba PC: počet chýb nesedí so záznamom krokov");
    const sec = st.map(k => k.sec).sort((a, b) => a - b);
    const rychle = sec.filter((s, i) => i && s - sec[i - 1] < 1).length;
    if (rychle > 3) dov.push("Stavba PC: " + rychle + " krokov rýchlejšie ako za 1 s");
  }
  const min = (new Date(d.koniec) - new Date(d.zaciatok)) / 60000;
  if (min < 4 && (val.bios || 0) + (val.servis || 0) > 6) dov.push("nemožne krátky čas na takýto výsledok (" + Math.round(min) + " min)");
  return { val, dov, fb };
}

/* Setup 2.C: rovnaké pravidlá ako na stránke (sú súčasťou zadania) */
const PER_={
 mon:{n:"Monitor",items:[["m0","žiadny",0],["m1","Philips 241V8L · 24\" Full HD, 75 Hz, VA",89,{in:24,res:1080,hz:75}],["m2","AOC 24G2SPU · 24\" Full HD, 165 Hz, IPS",139,{in:24,res:1080,hz:165}],["m3","Dell P2425H · 24\" Full HD, 100 Hz, IPS, stojan s nastavením výšky",189,{in:24,res:1080,hz:100,erg:1}],["m4","LG 27GR75Q · 27\" QHD, 165 Hz, IPS",249,{in:27,res:1440,hz:165}],["m5","ASUS ROG Strix XG259QNS · 24,5\" Full HD, 380 Hz, IPS",279,{in:24.5,res:1080,hz:380}],["m6","Dell UltraSharp U2724D · 27\" QHD, 120 Hz, IPS, 100 % sRGB, továrenská kalibrácia, stojan s nastavením výšky",399,{in:27,res:1440,hz:120,erg:1,farby:1}]]},
 kb:{n:"Klávesnica",items:[["k1","Logitech K120 · membránová, kábel",12,{}],["k2","Logitech MX Keys S · tichá, bezdrôtová",109,{ticha:1}],["k3","HyperX Alloy Origins Core · mechanická, bez numerickej časti (TKL)",79,{mech:1,tkl:1}],["k4","Razer BlackWidow V4 · mechanická, plná veľkosť, makro klávesy",169,{mech:1}]]},
 ms:{n:"Myš",items:[["s1","Logitech B100 · kancelárska, kábel",9,{}],["s2","Logitech MX Master 3S · ergonomická, tichá, bezdrôtová",99,{erg:1,ticha:1}],["s3","Logitech G Pro X Superlight 2 · herná, 60 g, bezdrôtová",149,{hra:1,lahka:1}],["s4","Razer DeathAdder Essential · herná, kábel",25,{hra:1}]]},
 pad:{n:"Podložka",items:[["p0","žiadna",0],["p1","Malá látková podložka · cca 25 × 20 cm",8,{}],["p2","Veľká podložka XL · 90 × 40 cm, myš aj klávesnica",25,{xl:1}]]},
 aud:{n:"Zvuk",items:[["a0","nič",0],["a1","Logitech H390 · USB headset s mikrofónom",30,{head:1}],["a2","HyperX Cloud III · herný headset",99,{head:1,hra:1}],["a3","Rode NT-USB Mini · USB mikrofón",99,{mic:1}],["a4","Shure MV7+ · mikrofón USB/XLR",279,{mic:1}]]},
 cam:{n:"Webkamera",items:[["c0","žiadna",0],["c1","Logitech C270 · 720p, 30 fps",25,{res:720,fps:30}],["c2","Logitech C920 · 1080p, 30 fps",69,{res:1080,fps:30}],["c3","Elgato Facecam MK.2 · 1080p, 60 fps",159,{res:1080,fps:60}]]}};
const SLOT_=[["mon1","mon","Monitor 1 (hlavný)"],["mon2","mon","Monitor 2"],["kb","kb"],["ms","ms"],["pad","pad"],["aud","aud"],["cam","cam"]];
const pi_=(c,id)=>PER_[c].items.filter(x=>x[0]===id)[0];
const SZ_=[
 {id:"st",short:"Streamer",t:"Hrá a streamuje na Twitchi. Chce dva monitory: hlavný na hranie aspoň 144 Hz, druhý na chat môže byť lacnejší. K tomu mechanickú klávesnicu, hernú myš, veľkú podložku, samostatný mikrofón (nie headset) a webkameru, ktorá ide plynulo, teda 60 fps.",budget:700,
  ch:x=>[[x.m1&&x.m1[3].hz>=144,"Hlavný monitor nie je dosť rýchly na hry."],[!!x.m2,"Chýba druhý monitor."],[x.kb[3].mech,"Klávesnica nie je mechanická."],[x.ms[3].hra,"Myš nie je herná."],[x.pad[3]&&x.pad[3].xl,"Zákazník chcel veľkú podložku."],[x.aud[3]&&x.aud[3].mic,"Na stream chce samostatný mikrofón."],[x.cam[3]&&x.cam[3].fps>=60,"Webkamera nejde plynulo."]]},
 {id:"uc",short:"Účtovníčka",t:"Celý deň pracuje v tabuľkách a niekoľkokrát denne má videohovor v Teams. Chce dva rovnaké monitory s nastaviteľnou výškou, lebo ju bolí krk. V kancelárii sedí s kolegyňou, takže klávesnica a myš musia byť tiché. Na hovory potrebuje headset a webkameru aspoň 1080p.",budget:700,
  ch:x=>[[!!x.m1&&!!x.m2&&x.m1[0]===x.m2[0],"Chce dva rovnaké monitory."],[x.m1&&x.m1[3].erg&&x.m2&&x.m2[3].erg,"Monitory nemajú nastaviteľnú výšku."],[x.kb[3].ticha,"Klávesnica nie je tichá."],[x.ms[3].ticha,"Myš nie je tichá."],[x.aud[3]&&x.aud[3].head,"Na hovory chce headset."],[x.cam[3]&&x.cam[3].res>=1080,"Webkamera má nízke rozlíšenie."]]},
 {id:"gr",short:"Grafička",t:"Upravuje fotky pre e-shop, takže farby na monitore musia sedieť s tlačou. Stačí jej jeden 27\" monitor s vysokým rozlíšením. Myš chce ergonomickú, lebo pracuje celý deň, a klávesnicu tichú. Kameru ani zvuk nepotrebuje.",budget:650,
  ch:x=>[[x.m1&&x.m1[3].farby,"Monitor nemá presné farby (sRGB, kalibrácia)."],[x.m1&&x.m1[3].in>=27&&x.m1[3].res>=1440,"Chcela 27\" s vyšším rozlíšením."],[!x.m2,"Druhý monitor nechcela."],[x.ms[3].erg,"Myš nie je ergonomická."],[x.kb[3].ticha,"Klávesnica nie je tichá."],[!x.cam[3]&&!x.aud[3],"Kameru ani zvuk nechcela."]]},
 {id:"sk",short:"Školská učebňa",t:"Škola vybavuje učebňu a toto je jedno pracovisko z dvadsiatich. Stačí jeden monitor Full HD, obyčajná klávesnica a myš na kábel, nič navyše. Všetko čo najlacnejšie, rozpočet je 120 € na pracovisko.",budget:120,
  ch:x=>[[!!x.m1&&!x.m2,"Má byť jeden monitor."],[!x.cam[3]&&!x.aud[3],"Kameru ani zvuk nechceli."],[x.tot<=110,"Dalo by sa to kúpiť lacnejšie."]]},
 {id:"es",short:"Esport hráč",t:"Hrá súťažne strieľačky, takže chce monitor aspoň 240 Hz. Klávesnicu mechanickú, ale menšiu bez numerickej časti, aby mal viac miesta na myš. Myš čo najľahšiu a veľkú podložku. Na komunikáciu s tímom potrebuje herný headset.",budget:650,
  ch:x=>[[x.m1&&x.m1[3].hz>=240,"Monitor nemá aspoň 240 Hz."],[!x.m2,"Druhý monitor nechcel."],[x.kb[3].mech&&x.kb[3].tkl,"Klávesnica nie je mechanická TKL."],[x.ms[3].lahka,"Myš nie je ľahká."],[x.pad[3]&&x.pad[3].xl,"Chcel veľkú podložku."],[x.aud[3]&&x.aud[3].head&&x.aud[3].hra,"Chcel herný headset."]]}];
const sxPrice_=s=>SLOT_.reduce((a,[k,c])=>a+((s[k]&&pi_(c,s[k]))?pi_(c,s[k])[2]:0),0);
function sxCheck_(z,s){const e=[];SLOT_.forEach(([k,c,n])=>{if(!s[k])e.push("Nie je vybrané: "+(n||PER_[c].n)+".")});if(e.length)return e;
 const g=(k,c)=>{const it=pi_(c,s[k]);return it&&it[2]?it:null};const x={m1:g("mon1","mon"),m2:g("mon2","mon"),kb:pi_("kb",s.kb),ms:pi_("ms",s.ms),pad:[0,0,0,g("pad","pad")&&g("pad","pad")[3]],aud:[0,0,0,g("aud","aud")&&g("aud","aud")[3]],cam:[0,0,0,g("cam","cam")&&g("cam","cam")[3]],tot:sxPrice_(s)};
 if(!x.m1)e.push("Hlavný monitor chýba.");else z.ch(x).forEach(([ok,t])=>{if(!ok)e.push(t)});
 if(x.tot>z.budget)e.push(`Prekročený rozpočet: ${x.tot} € z ${z.budget} €.`);return e}
