/* ===== REŽIMY =====
   Čo obsahuje ktoré zadanie: časti v navigácii, nadpisy a koľko otázok sa vyberie.
   Ktorá trieda má ktorý režim, je v js/config.js. */

const HWP = [...HW_Q, ...PER_Q];
const NETP = [...KAB_D, ...NET_D];
const pickN = (a, n, ok) =>
  shuffle(a.map((_, i) => i).filter(i => !ok || ok(a[i])))
    .slice(0, n)
    .sort((x, y) => x - y);

const ORDERS_STD = x => +x.id.slice(1) <= 8;
const PC_CASTI = {
  p1: [
    "Konfigurátor",
    "Konfigurátor zostavy",
    "Zostavu odovzdáš, keď je kompatibilná a spĺňa všetky požiadavky zákazníka."
  ],
  p2: ["Montáž", "Montáž", "Vyberaj kroky v poradí, v akom ich robíš na pracovnom stole."],
  p3: ["BIOS", "Prvé zapnutie", "Počítač z dielne nabehol do BIOS-u. Prezri hodnoty a odpovedz na otázky."],
  p4: [
    "Servis",
    "Servisné zákazky",
    "Vyber zákazku vľavo, prečítaj si popis od zákazníka a urči najpravdepodobnejšiu príčinu. Odpovedať môžeš iba raz."
  ]
};
const LG_CAST = ["Sústavy a logika", "Číselné sústavy a logické členy", ""];

// p1: cfg = konfigurátor PC, rj = kábel RJ45, lg = prevody a tabuľky, mt = pojmy
// p4: desk = otázky so zákazkami, nc = návrh siete
const MODES = {
  pc: {
    lvl: "štandardná",
    p1: "cfg",
    p4: "desk",
    bios: true,
    casti: PC_CASTI,
    desky: [
      ["B-", "BIOS"],
      ["S-", "Servis", "Servisné zákazky"]
    ],
    pick: () => ({
      o: pickN(ORDERS_ALL, ORDERS_PICK, ORDERS_STD),
      b: pickN(BIOS_ALL, BIOS_PICK),
      d: pickN(DIAG_ALL, DIAG_PICK)
    }),
    data: pk => ({ o: pk.o.map(i => ORDERS_ALL[i]), b: pk.b.map(i => BIOS_ALL[i]), d: pk.d.map(i => DIAG_ALL[i]) }),
    steps: () => PC_STEPS
  },
  lahka: {
    lvl: "ľahká",
    p1: "cfg",
    p4: "desk",
    bios: true,
    lg: "easy",
    casti: { ...PC_CASTI, p7: LG_CAST },
    desky: [
      ["B-", "BIOS"],
      ["S-", "Servis", "Servisné zákazky"]
    ],
    pick: () => ({
      o: pickN(ORDERS_ALL, EASY.n.o, x => EASY.orders.includes(x.id)),
      b: pickN(BIOS_ALL, EASY.n.b, x => EASY.bios.includes(x.s)),
      d: pickN(DIAG_ALL, EASY.n.d, x => EASY.diag.includes(x.s))
    }),
    data: pk => ({ o: pk.o.map(i => ORDERS_ALL[i]), b: pk.b.map(i => BIOS_ALL[i]), d: pk.d.map(i => DIAG_ALL[i]) }),
    steps: () => PC_STEPS
  },
  hw: {
    lvl: "hardvér",
    skryte: true,
    p1: "cfg",
    p4: "desk",
    casti: {
      p1: PC_CASTI.p1,
      p2: PC_CASTI.p2,
      p3: [
        "Komponenty",
        "Komponenty PC a BIOS",
        "Otázky o procesore, pamäti, diskoch, doske, zdroji, BIOS-e a perifériách. Každá otázka má iba jeden pokus, výsledok uvidíš až po odoslaní."
      ],
      p4: [
        "Servis",
        "Servis PC a periférií",
        "Vyber prípad vľavo. Najprv urob kontroly, až potom sa ukážu možnosti. Každý prípad má iba jeden pokus."
      ]
    },
    desky: [
      ["H-", "Komponenty"],
      ["K-", "Servis"]
    ],
    pick: () => ({
      o: pickN(ORDERS_ALL, ORDERS_PICK, ORDERS_STD),
      b: [...pickN(HWP, 12, x => HW_Q.includes(x)), ...pickN(HWP, 3, x => !HW_Q.includes(x))],
      d: [...pickN(KAB_D, 4, x => !!x.pc), ...pickN(KAB_D, 3, x => !!x.ch && !x.pc && !NET_CASE.includes(x.s))]
    }),
    data: pk => ({ o: pk.o.map(i => ORDERS_ALL[i]), b: pk.b.map(i => HWP[i]), d: pk.d.map(i => KAB_D[i]) }),
    steps: () => PC_STEPS
  },
  siete: {
    lvl: "siete",
    skryte: true,
    p1: "rj",
    p4: "nc",
    casti: {
      p1: [
        "Krimpovanie RJ45",
        "Krimpovanie kábla RJ45",
        "Urči poradie žíl v oboch konektoroch podľa normy. Kontrolovať môžeš viackrát, ale každá chybná kontrola sa počíta."
      ],
      p3: [
        "Siete",
        "Siete a aktívne prvky",
        "Ethernet, kabeláž, optika, switch, router, IP adresy a služby siete. Každá otázka má iba jeden pokus, výsledok uvidíš až po odoslaní."
      ],
      p4: [
        "Návrh siete",
        "Návrh siete",
        "Pre každú zákazku vyber zariadenia tak, aby spĺňali všetky požiadavky zákazníka a zmestili sa do rozpočtu. Neúspešné odovzdanie sa počíta ako pokus."
      ]
    },
    desky: [["P-", "Siete"]],
    pick: () => ({
      o: [],
      b: pickN(NET_Q2, 12),
      d: [
        ...pickN(NETP, 3, x => KAB_D.includes(x) && !x.ch),
        ...pickN(NETP, 2, x => NET_CASE.includes(x.s)),
        ...pickN(NETP, 5, x => NET_D.includes(x) && !!x.ch),
        ...pickN(NETP, 3, x => NET_D.includes(x) && !x.ch)
      ],
      rj: Math.random() < 0.5 ? "priamy" : "krížený"
    }),
    data: pk => ({ o: [], b: pk.b.map(i => NET_Q2[i]), d: [] }),
    steps: () => PC_STEPS
  },
  logika: {
    lvl: "logika",
    p1: "lg",
    p4: "desk",
    casti: {
      p1: ["Prevody a tabuľky", "Prevody a pravdivostné tabuľky", ""],
      p3: [
        "Logické členy",
        "Logické členy a Booleova algebra",
        "Pri každej otázke si najprv prečítaj vysvetlenie, potom odpovedz. Ak sa pomýliš, môžeš to skúsiť znova."
      ],
      p4: [
        "Obvody",
        "Obvody v praxi",
        "Vyber úlohu vľavo, prečítaj si tip a urči, aký člen alebo obvod treba. Ak sa pomýliš, môžeš to skúsiť znova."
      ]
    },
    desky: [
      ["L-", "Logické členy"],
      ["O-", "Obvody"]
    ],
    pick: () => ({ o: [], b: pickN(LOG_Q, 10), d: pickN(LOG_D, 8) }),
    data: pk => ({ o: [], b: pk.b.map(i => LOG_Q[i]), d: pk.d.map(i => LOG_D[i]) }),
    steps: () => PC_STEPS
  },
  telekom: {
    lvl: "telekom3",
    p1: "mt",
    p4: "desk",
    lg: "easy",
    casti: {
      p1: ["Pojmy", "Priraď pojmy", ""],
      p2: [
        "Montáž zásuvky",
        "Montáž telefónnej zásuvky v byte",
        "Vyberaj kroky v poradí, v akom ich robíš pri montáži lišty, kábla a zásuvky. Pri chybe sa ukáže vysvetlenie."
      ],
      p3: [
        "Teória",
        "Teória",
        "Pri každej otázke si najprv prečítaj krátke vysvetlenie, potom odpovedz. Ak sa pomýliš, môžeš to skúsiť znova. Niektoré otázky sú z učiva, ktoré už poznáš (BOZP, meranie, súčiastky)."
      ],
      p4: [
        "Poruchy",
        "Poruchy",
        "Vyber zákazku vľavo, prečítaj si tip, sprav kontroly a urči príčinu poruchy. Ak sa pomýliš, môžeš to skúsiť znova."
      ],
      p7: LG_CAST
    },
    desky: [
      ["T-", "Teória"],
      ["P-", "Poruchy"]
    ],
    pick: () => ({ o: [], b: pickN(T3_Q, 14, x => !x.k), d: pickN(T3_D, 8) }),
    data: pk => ({ o: [], b: pk.b.map(i => T3_Q[i]), d: pk.d.map(i => T3_D[i]) }),
    steps: () => T3_STEPS
  }
};

// 2.G TITT: kabeláž a telekomunikácie (na učenie, s vysvetleniami)
MODES.titt = {
  lvl: "titt",
  p1: "kt",
  p4: "desk",
  casti: {
    p1: [
      "Káblové trasy",
      "Káblové trasy",
      "Pre každú zákazku vyber na pôdoryse správnu trasu, vhodný kábel a uloženie a vypočítaj dĺžku kábla. Neprijatý návrh môžeš opraviť a odovzdať znova."
    ],
    p2: [
      "Montáž zásuvky",
      "Montáž dátovej zásuvky v lište",
      "Vyberaj kroky v poradí, v akom ich robíš od dohody so zákazníkom po zapísanie zásuvky. Pri chybe sa ukáže vysvetlenie."
    ],
    p3: [
      "Teória",
      "Kabeláž a telekomunikácie",
      "Pri každej otázke si najprv prečítaj krátke vysvetlenie, potom odpovedz. Ak sa pomýliš, môžeš to skúsiť znova."
    ],
    p4: [
      "Poruchy",
      "Poruchy",
      "Vyber zákazku vľavo, sprav kontroly a urči príčinu poruchy. Ak sa pomýliš, môžeš to skúsiť znova."
    ]
  },
  desky: [
    ["T-", "Teória"],
    ["P-", "Poruchy"]
  ],
  pick: () => ({ o: [], b: pickN(TITT_Q, 10), d: pickN(TITT_D, 5) }),
  data: pk => ({ o: [], b: pk.b.map(i => TITT_Q[i]), d: pk.d.map(i => TITT_D[i]) }),
  steps: () => DATA_STEPS
};

const MPS1Q = [...MPS1_Q, ...MPS1_PC];
// 1.D MPS, prvý ročník: krimpovanie, montáž PC, základy sietí a poruchy (na učenie, s vysvetleniami)
MODES.mps1 = {
  lvl: "MPS 1",
  p1: "rj",
  p4: "desk",
  casti: {
    p1: [
      "Krimpovanie RJ45",
      "Krimpovanie kábla RJ45",
      "Urči poradie žíl v oboch konektoroch podľa normy. Pomôcka s farbami je pri zadaní. Kontrolovať môžeš koľkokrát chceš."
    ],
    p2: ["Stavba PC", "Stavba počítača", "Postav počítač od dielov na stole až po zapnutie. Vyber diel alebo kábel a klikni na miesto, kam patrí. Nápoveda ti ukáže ďalší krok."],
    p3: [
      "Teória",
      "Základy sietí a počítača",
      "Pri každej otázke si najprv prečítaj krátke vysvetlenie, potom odpovedz. Ak sa pomýliš, môžeš to skúsiť znova."
    ],
    p4: [
      "Poruchy",
      "Poruchy v sieti",
      "Vyber zákazku vľavo, sprav kontroly a urči príčinu. Ak sa pomýliš, môžeš to skúsiť znova."
    ],
    p7: [
      "Konektory",
      "Konektory a káble",
      "Pozri sa na obrázok konektora a odpovedz. Ak sa pomýliš, skús inú možnosť, správna odpoveď sa neprezradí."
    ]
  },
  kon: true,
  desky: [
    ["Z-", "Teória"],
    ["P-", "Poruchy"]
  ],
  pick: () => ({ o: [], b: [...pickN(MPS1Q, 10, x => MPS1_Q.includes(x)), ...pickN(MPS1Q, 5, x => MPS1_PC.includes(x))], d: pickN(MPS1_D, 6), rj: Math.random() < 0.7 ? "priamy" : "krížený" }),
  data: pk => ({ o: [], b: pk.b.map(i => MPS1Q[i]), d: pk.d.map(i => MPS1_D[i]) }),
  m3d: true,
  steps: () => [...Array(23)].map(() => ["", ""])
};

// zadanie uložené staršou verziou stránky (pred zavedením režimov)
function staryRezim(pk) {
  if (pk.rezim) return pk.rezim;
  if (pk.hw) return "hw";
  if (pk.per) return pk.net && pk.v === 5 ? "siete" : null;
  if (pk.log) return "logika";
  if (pk.tel) return pk.t2 && pk.v === 3 ? "telekom" : null;
  return pk.lvl === "ľahká" ? "lahka" : "pc";
}
