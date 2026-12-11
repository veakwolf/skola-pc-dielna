/* ===== NASTAVENIA =====
   Tu sa mení všetko, čo sa mení medzi hodinami: triedy, ich zadanie a adresa tabuľky. */

// URL webovej aplikácie Google Apps Script (Nasadiť → Spravovať nasadenia → URL)
const ENDPOINT =
  "https://script.google.com/macros/s/AKfycbw_7tBbz6AAgIeKXCfSS3w8aYwcIfg4nVgFFbOrLszR-tV9SeHu6LVCWn91a-COmwE3/exec";

// Triedy v prihlasovacom formulári a aké zadanie dostanú.
// rezim:
//   "lahka"   – PC zostavy, montáž, BIOS a servis (ľahšie) + číselné sústavy a logika
//   "pc"      – PC zostavy, montáž, BIOS a servis (plná obtiažnosť)
//   "hw"      – hardvér PC na známku: zostavy, montáž, komponenty, servis (výsledky až po odoslaní)
//   "siete"   – krimpovanie RJ45, siete a návrh siete (výsledky až po odoslaní)
//   "logika"  – prevody, pravdivostné tabuľky, logické členy a obvody
//   "titt"    – 2.G: káblové trasy na pôdoryse, montáž dátovej zásuvky, teória kabeláže, poruchy
//   "telekom" – pojmy, montáž telefónnej zásuvky, teória, poruchy + číselné sústavy
// ukazka: true – nič sa neodosiela a netreba kód hodiny (deň otvorených dverí)
const TRIEDY = [
  { trieda: "1.D", rezim: "lahka" },
  { trieda: "2.C", rezim: "hw" },
  { trieda: "2.G", rezim: "titt" },
  { trieda: "3.C", rezim: "siete" }
];
