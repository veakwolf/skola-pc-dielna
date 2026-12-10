# PC Dielňa

Webové zadania na odbornú prax (SOŠE Trnava). Beží na GitHub Pages, výsledky idú do Google Tabuľky.

## Súbory

| Súbor | Čo v ňom je |
| --- | --- |
| `js/config.js` | **triedy, ich režim a URL tabuľky** – tu sa mení, kto čo robí |
| `js/rezimy.js` | režimy: časti v navigácii, nadpisy, koľko otázok sa vyberie |
| `js/data/katalog.js` | diely PC, zákazky, vysvetlivky, zariadenia pre návrh siete |
| `js/data/otazky.js` | otázky, postupy montáže a pojmy (zabalené, pozri nižšie) |
| `js/app.js` | prihlásenie, výkaz, odoslanie, odhlásenie, spätná väzba |
| `js/konfigurator.js`, `montaz.js`, `rj.js`, `logika.js`, `siet.js`, `pojmy.js`, `otazky.js` | jednotlivé časti |
| `google-apps-script.gs` | skript v Google Tabuľke, ktorý prijíma výsledky |
| `style.css`, `fonts/` | vzhľad a písma |

## Nová trieda alebo iné zadanie

V `js/config.js` pridaj alebo uprav riadok, napr. `{ trieda: "4.C", rezim: "siete" }`.
Režimy: `lahka`, `pc`, `hw`, `siete`, `logika`, `telekom` (popis je priamo v súbore).

## Úprava otázok

Otázky sú v repe zabalené, aby ich žiaci nevedeli prečítať zo zdrojáku stránky.

```
node tools/otazky.js rozbal    # vytvorí otazky-zdroj/otazky.js (nejde do gitu)
# uprav otazky-zdroj/otazky.js  (a = index správnej odpovede v poli o, e = vysvetlenie)
node tools/otazky.js zbal      # zapíše js/data/otazky.js
```

## Google Tabuľka

1. V tabuľke: Rozšírenia → Apps Script, vlož obsah `google-apps-script.gs`.
2. Nasadiť → Spravovať nasadenia → ceruzka → Verzia: **Nová verzia** → Nasadiť. URL ostane rovnaká.
3. Hárok **Nastavenia**: **B1** = kód hodiny (prázdne = nekontroluje sa), **B2** = heslo do správy.

## Správa

`admin.html` (heslo je v tabuľke: Nastavenia → B2)

- kód hodiny: uložiť vlastný, vygenerovať nový, vypnúť, skopírovať, zobraziť cez celú obrazovku na tabuľu
- dnes: kto sa prihlásil, kto ešte pracuje, kto odoslal, upozornenia (obnovuje sa samo každú minútu)
- výsledky: filter podľa triedy, obdobia a mena, len s upozornením, triedenie stĺpcov, detail so súhrnom a záznamom krokov
- označené odovzdania: stiahnuť CSV, archivovať (hárky Archív – Odovzdania / Archív – Kroky) alebo natrvalo zmazať aj s krokmi

Heslo overuje Google skript a vydá dočasné prihlásenie na 4 hodiny (platí len v tej karte prehliadača).
Po 5 zlých heslách sa správa na 15 minút zamkne.
