// PC Dielňa – príjem výsledkov do Google Tabuľky
// Vlož do Rozšírenia → Apps Script v tabuľke a nasaď ako webovú aplikáciu
// (Spustiť ako: ja, Prístup: ktokoľvek). Po každej zmene tohto kódu:
// Nasadiť → Spravovať nasadenia → ceruzka → Verzia: Nová verzia → Nasadiť (URL ostane rovnaká).
//
// Hárok „Nastavenia“: B1 = kód hodiny (prázdne = nekontroluje sa), B2 = heslo do správy (admin.html).
// Kód sa dá meniť v správe alebo priamo v tabuľke, žiaci ho zadajú pri prihlásení.

const HODIN_STARTY = 12; // za koľko hodín dozadu sa rátajú štarty toho istého žiaka

function doPost(e) {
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
    const kodOk = kontrolaKodu_(ss, d.kod);

    if (akcia === "start") {
      zapisStart_(ss, d, "štart", kodOk);
      return json_(kodOk ? { ok: true } : { ok: false, chyba: "kod" });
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
  return { ok: true };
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
const VERZIA = 4; // správa (admin.html) podľa toho pozná, či je skript aktuálny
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
