// PC Dielňa – príjem výsledkov do Google Tabuľky
// Vlož do Rozšírenia → Apps Script v tabuľke a nasaď ako webovú aplikáciu
// (Spustiť ako: ja, Prístup: ktokoľvek). Po každej zmene tohto kódu:
// Nasadiť → Spravovať nasadenia → ceruzka → Verzia: Nová verzia → Nasadiť (URL ostane rovnaká).
//
// Kód hodiny: hárok „Nastavenia“, bunka B1. Keď je prázdna, kód sa nekontroluje.
// Kód môžeš zmeniť pred každou hodinou, žiaci ho zadajú pri prihlásení.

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
    "Pokus"
  ];
  const odov = sheet_(ss, "Odovzdania", HLAVICKA);
  const pokus = String(d.pokus || "");

  // to isté odovzdanie poslané znova (napr. po výpadku internetu) sa nezapíše dvakrát
  if (pokus) {
    const n = odov.getLastRow();
    if (n > 1) {
      const pokusy = odov.getRange(2, HLAVICKA.length, n - 1, 1).getValues();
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

  odov.appendRow([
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
    pokus
  ]);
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
  if (rows.length) ks.getRange(ks.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
  return { ok: true };
}

function zapisStart_(ss, d, udalost, kodOk) {
  const sh = sheet_(ss, "Štarty", ["Čas", "Udalosť", "Meno", "Priezvisko", "Trieda", "Režim", "Kód OK", "Pokus"]);
  sh.appendRow([
    new Date(),
    udalost,
    d.meno,
    d.priezvisko,
    d.trieda,
    d.rezim || "",
    kodOk ? "áno" : "nie",
    d.pokus || ""
  ]);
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
  sh.getRange("A1:B1").setValues([["Kód hodiny", ""]]);
  sh.getRange("A2").setValue("Keď je B1 prázdne, kód sa nekontroluje. Zmeň ho pred každou hodinou a povedz ho žiakom.");
  sh.getRange("A1").setFontWeight("bold");
  return sh;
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
