/* Katalóg dielov, zákazky, vysvetlivky a dáta pre návrh siete. Toto nie sú odpovede, je to zadanie. */
const CATS = [
  {
    k: "cpu",
    n: "Procesor",
    cols: [
      ["Socket", p => p.socket],
      ["Jadrá", p => p.cores],
      ["TDP", p => p.w + " W"],
      ["Integrovaná grafika", p => (p.igpu ? '<span class="yes">áno</span>' : '<span class="no">nie</span>')]
    ]
  },
  {
    k: "board",
    n: "Základná doska",
    cols: [
      ["Socket", p => p.socket],
      ["Pamäť", p => p.ram],
      ["Formát", p => p.form],
      ["Max. RAM", p => p.maxRam + " GB"],
      ["M.2", p => p.m2 + "×"],
      ["CPU do", p => p.maxCpuW + " W"]
    ]
  },
  {
    k: "ram",
    n: "Operačná pamäť",
    cols: [
      ["Typ", p => p.type],
      ["Kapacita", p => p.gb + " GB"],
      ["Moduly", p => p.mod],
      ["Rýchlosť", p => p.mts + " MT/s"]
    ]
  },
  {
    k: "gpu",
    n: "Grafická karta",
    cols: [
      ["Pamäť", p => p.vram || "–"],
      ["Spotreba", p => (p.w ? p.w + " W" : "–")],
      ["Dĺžka", p => (p.len ? p.len + " mm" : "–")]
    ]
  },
  {
    k: "storage",
    n: "Úložisko",
    multi: true,
    cols: [
      ["Rozhranie", p => (p.nvme ? "M.2 NVMe" : "SATA")],
      ["Kapacita", p => (p.tb >= 1 ? p.tb + " TB" : p.tb * 1000 + " GB")],
      ["Typ", p => (p.nvme ? "SSD" : "HDD")]
    ]
  },
  {
    k: "cooler",
    n: "Chladič",
    cols: [
      ["Typ", p => p.t],
      ["Uchladí do", p => p.w + " W"]
    ]
  },
  {
    k: "psu",
    n: "Zdroj",
    cols: [
      ["Výkon", p => p.w + " W"],
      ["Certifikát", p => p.cert]
    ]
  },
  {
    k: "case",
    n: "Skrinka",
    cols: [
      ["Dosky", p => p.forms.join(", ")],
      ["Grafika do", p => p.gpuMax + " mm"]
    ]
  }
];
const P = {
  cpu: [
    { id: "r5_7400", n: "AMD Ryzen 5 7400", socket: "AM5", cores: 6, w: 65, igpu: true, p: 137 },
    { id: "r5_7600", n: "AMD Ryzen 5 7600", socket: "AM5", cores: 6, w: 65, igpu: true, p: 175 },
    { id: "r5_8600g", n: "AMD Ryzen 5 8600G", socket: "AM5", cores: 6, w: 65, igpu: true, p: 180 },
    { id: "r5_9600x", n: "AMD Ryzen 5 9600X", socket: "AM5", cores: 6, w: 65, igpu: true, p: 205 },
    { id: "r7_9700x", n: "AMD Ryzen 7 9700X", socket: "AM5", cores: 8, w: 65, igpu: true, p: 299 },
    { id: "r7_7800x3d", n: "AMD Ryzen 7 7800X3D", socket: "AM5", cores: 8, w: 120, igpu: true, p: 368 },
    { id: "r9_9900x3d", n: "AMD Ryzen 9 9900X3D", socket: "AM5", cores: 12, w: 120, igpu: true, p: 543 },
    { id: "i3_14100f", n: "Intel Core i3-14100F", socket: "LGA1700", cores: 4, w: 60, igpu: false, p: 103 },
    { id: "i3_14100", n: "Intel Core i3-14100", socket: "LGA1700", cores: 4, w: 60, igpu: true, p: 142 },
    { id: "i5_12400f", n: "Intel Core i5-12400F", socket: "LGA1700", cores: 6, w: 65, igpu: false, p: 150 },
    { id: "i5_14400f", n: "Intel Core i5-14400F", socket: "LGA1700", cores: 10, w: 65, igpu: false, p: 160 },
    { id: "i7_14700kf", n: "Intel Core i7-14700KF", socket: "LGA1700", cores: 20, w: 253, igpu: false, p: 400 }
  ],
  board: [
    {
      id: "a620",
      n: "GIGABYTE A620M H",
      socket: "AM5",
      ram: "DDR5",
      form: "mATX",
      maxRam: 96,
      m2: 1,
      maxCpuW: 105,
      p: 75
    },
    {
      id: "b650m",
      n: "ASRock B650M-H/M.2+",
      socket: "AM5",
      ram: "DDR5",
      form: "mATX",
      maxRam: 96,
      m2: 2,
      maxCpuW: 170,
      p: 88
    },
    {
      id: "b650",
      n: "GIGABYTE B650 EAGLE AX",
      socket: "AM5",
      ram: "DDR5",
      form: "ATX",
      maxRam: 192,
      m2: 3,
      maxCpuW: 170,
      p: 138
    },
    {
      id: "b650tuf",
      n: "ASUS TUF GAMING B650-PLUS WIFI",
      socket: "AM5",
      ram: "DDR5",
      form: "ATX",
      maxRam: 192,
      m2: 3,
      maxCpuW: 170,
      p: 146
    },
    {
      id: "b650e",
      n: "ASUS ROG STRIX B650E-E GAMING WIFI",
      socket: "AM5",
      ram: "DDR5",
      form: "ATX",
      maxRam: 192,
      m2: 4,
      maxCpuW: 230,
      p: 249
    },
    {
      id: "b760",
      n: "ASUS PRIME B760M-K D4",
      socket: "LGA1700",
      ram: "DDR4",
      form: "mATX",
      maxRam: 64,
      m2: 2,
      maxCpuW: 125,
      p: 85
    },
    {
      id: "z790",
      n: "GIGABYTE Z790 D",
      socket: "LGA1700",
      ram: "DDR5",
      form: "ATX",
      maxRam: 192,
      m2: 3,
      maxCpuW: 253,
      p: 142
    },
    {
      id: "z790a",
      n: "GIGABYTE Z790 AORUS ELITE AX",
      socket: "LGA1700",
      ram: "DDR5",
      form: "ATX",
      maxRam: 192,
      m2: 4,
      maxCpuW: 253,
      p: 213
    }
  ],
  ram: [
    { id: "d4_16", n: "G.SKILL Aegis 16 GB DDR4", type: "DDR4", gb: 16, mod: "2× 8 GB", mts: 3200, p: 125 },
    { id: "d4_16c", n: "Corsair Vengeance LPX 16 GB DDR4", type: "DDR4", gb: 16, mod: "2× 8 GB", mts: 3200, p: 159 },
    { id: "d4_32", n: "G.SKILL Aegis 32 GB DDR4", type: "DDR4", gb: 32, mod: "2× 16 GB", mts: 3200, p: 254 },
    { id: "d5_16", n: "Kingston FURY Beast 16 GB DDR5", type: "DDR5", gb: 16, mod: "2× 8 GB", mts: 6000, p: 372 },
    { id: "d5_32", n: "Apacer Panther 32 GB DDR5", type: "DDR5", gb: 32, mod: "2× 16 GB", mts: 6000, p: 480 },
    { id: "d5_32a", n: "ADATA 32 GB DDR5", type: "DDR5", gb: 32, mod: "2× 16 GB", mts: 4800, p: 488 },
    { id: "d5_32c", n: "Corsair Vengeance 32 GB DDR5 CL30", type: "DDR5", gb: 32, mod: "2× 16 GB", mts: 6000, p: 606 },
    { id: "d5_64", n: "Corsair Vengeance 64 GB DDR5", type: "DDR5", gb: 64, mod: "2× 32 GB", mts: 6000, p: 1099 }
  ],
  gpu: [
    { id: "nogpu", n: "Bez grafickej karty", w: 0, len: 0, tier: 0, p: 0 },
    { id: "rtx5060", n: "GeForce RTX 5060", vram: "8 GB", w: 145, len: 199, tier: 1, p: 475 },
    { id: "rx9060xt", n: "Radeon RX 9060 XT", vram: "16 GB", w: 160, len: 249, tier: 1, p: 648 },
    { id: "rtx5060ti", n: "GeForce RTX 5060 Ti", vram: "16 GB", w: 180, len: 245, tier: 1, p: 948 },
    { id: "rx9070xt", n: "Radeon RX 9070 XT", vram: "16 GB", w: 304, len: 288, tier: 2, p: 889 },
    { id: "rtx5070", n: "GeForce RTX 5070", vram: "12 GB", w: 250, len: 268, tier: 2, p: 935 },
    { id: "rtx5070ti", n: "GeForce RTX 5070 Ti", vram: "16 GB", w: 300, len: 304, tier: 3, p: 1369 },
    { id: "rtx5080", n: "GeForce RTX 5080", vram: "16 GB", w: 360, len: 340, tier: 4, p: 2049 }
  ],
  storage: [
    { id: "ssd500", n: "Kingston NV3 500 GB", nvme: true, tb: 0.5, p: 90 },
    { id: "ssd1t", n: "Kingston NV3 1 TB", nvme: true, tb: 1, p: 164 },
    { id: "ssd2te", n: "Crucial E100 2 TB", nvme: true, tb: 2, p: 236 },
    { id: "ssd2t", n: "Kingston NV3 2 TB", nvme: true, tb: 2, p: 300 },
    { id: "ssd2ts", n: "Samsung 990 EVO Plus 2 TB", nvme: true, tb: 2, p: 325 },
    { id: "hdd2t", n: "Seagate BarraCuda 2 TB", nvme: false, tb: 2, p: 126 },
    { id: "hdd4t", n: "Seagate BarraCuda 4 TB", nvme: false, tb: 4, p: 184 }
  ],
  cooler: [
    { id: "box", n: "Boxový chladič", t: "vzduchový, nízky", w: 65, p: 15 },
    { id: "tower", n: "ARCTIC Freezer 36", t: "vzduchový, vežový", w: 180, p: 31 },
    { id: "aio", n: "Montech Light Flow 240", t: "vodný, uzavretý okruh", w: 260, p: 47 }
  ],
  psu: [
    { id: "psu450", n: "GIGABYTE P450B", w: 450, cert: "80+ Bronze", p: 36 },
    { id: "psu650", n: "ADATA XPG Pylon II 650 W", w: 650, cert: "80+ Bronze", p: 51 },
    { id: "psu850", n: "ASUS Prime 850 W", w: 850, cert: "80+ Gold", p: 115 },
    { id: "psu1000", n: "be quiet! Pure Power 13 M 1000 W", w: 1000, cert: "80+ Gold", p: 167 }
  ],
  case: [
    { id: "mini", n: "Mini Tower (malá)", forms: ["mATX"], gpuMax: 280, small: true, p: 60 },
    { id: "cc560", n: "DeepCool CC560 V2", forms: ["ATX", "mATX"], gpuMax: 370, p: 52 },
    { id: "ch560", n: "DeepCool CH560 Digital", forms: ["ATX", "mATX"], gpuMax: 380, p: 97 },
    { id: "popair", n: "Fractal Design Pop Air", forms: ["ATX", "mATX"], gpuMax: 405, p: 104 },
    { id: "tower600", n: "Thermaltake The Tower 600", forms: ["ATX", "mATX"], gpuMax: 400, p: 153 }
  ]
};
const ORDERS_ALL = [
  {
    id: "o1",
    no: "Z-101",
    who: "Pani Kováčová, účtovníčka",
    short: "Kancelársky počítač",
    budget: 700,
    text: "Potrebujem počítač do kancelárie. Píšem faktúry, posielam e-maily a pracujem v internetbankingu. Hry nehrám. Stačí mi 16 GB RAM a aspoň 500 GB SSD. Môžem dať najviac 700 €.",
    req: { ramMin: 16, storMin: 0.5, gpuTier: 0, coresMin: 0 }
  },
  {
    id: "o2",
    no: "Z-102",
    who: "Tomáš, 17 rokov",
    short: "Herný počítač",
    budget: 1800,
    text: "Chcem hrať nové hry vo vysokých detailoch. Grafika aspoň na úrovni Radeon RX 9070 XT alebo RTX 5070, 32 GB RAM a aspoň 1 TB SSD. Rozpočet mám 1800 €.",
    req: { ramMin: 32, storMin: 1, gpuTier: 2, coresMin: 0 }
  },
  {
    id: "o3",
    no: "Z-103",
    who: "Eva, grafička a strihačka videa",
    short: "Strihová stanica",
    budget: 2900,
    text: "Strihám videá a pracujem vo Photoshope. Potrebujem procesor s aspoň 12 jadrami, 64 GB RAM, SSD na systém a spolu aspoň 3 TB miesta. Grafika stačí na úrovni RTX 5060. Rozpočet 2900 €.",
    req: { ramMin: 64, storMin: 3, gpuTier: 1, coresMin: 12 }
  },
  {
    id: "o4",
    no: "Z-104",
    who: "Recepcia hotela Arkáda",
    short: "Malý počítač na recepciu",
    budget: 650,
    text: "Potrebujeme malý počítač, ktorý sa zmestí pod pult recepcie, takže iba malú skrinku. Bude na rezervačný systém a tlač faktúr. 16 GB RAM, aspoň 500 GB SSD. Rozpočet 650 €.",
    req: { ramMin: 16, storMin: 0.5, gpuTier: 0, coresMin: 0, small: true }
  },
  {
    id: "o5",
    no: "Z-105",
    who: "Lukáš, streamer",
    short: "Herný a streamovací PC",
    budget: 2000,
    text: "Hrám a zároveň streamujem na Twitch. Chcem procesor aspoň s 8 jadrami, grafiku na úrovni RX 9070 XT alebo RTX 5070, 32 GB RAM a spolu aspoň 2 TB miesta na záznamy. Systém musí byť na SSD. Rozpočet 2000 €.",
    req: { ramMin: 32, storMin: 2, gpuTier: 2, coresMin: 8 }
  },
  {
    id: "o6",
    no: "Z-106",
    who: "Martin, študent informatiky",
    short: "Počítač na programovanie",
    budget: 1300,
    text: "Programujem a púšťam virtuálne počítače. Potrebujem procesor aspoň s 8 jadrami a 32 GB RAM, aspoň 1 TB SSD. Hry nehrám, grafickú kartu nepotrebujem. Rozpočet 1300 €.",
    req: { ramMin: 32, storMin: 1, gpuTier: 0, coresMin: 8 }
  },
  {
    id: "o7",
    no: "Z-107",
    who: "Samuel, 15 rokov",
    short: "Lacný herný počítač",
    budget: 1200,
    text: "Hrám Fortnite a CS2, stačí mi grafika na úrovni RTX 5060. 16 GB RAM a aspoň 1 TB SSD na hry. Rodičia mi dajú najviac 1200 €.",
    req: { ramMin: 16, storMin: 1, gpuTier: 1, coresMin: 0 }
  },
  {
    id: "o8",
    no: "Z-108",
    who: "Jana, fotografka",
    short: "Počítač na fotky s archívom",
    budget: 1600,
    text: "Upravujem fotky v Lightroome a mám veľký archív. Potrebujem 32 GB RAM, procesor aspoň so 6 jadrami, grafiku na úrovni RTX 5060, SSD na systém a spolu aspoň 4 TB miesta. Rozpočet 1600 €.",
    req: { ramMin: 32, storMin: 4, gpuTier: 1, coresMin: 6 }
  },
  {
    id: "o9",
    no: "Z-109",
    who: "Pani Horváthová, dôchodkyňa",
    short: "Počítač na internet",
    budget: 650,
    text: "Chcem počítač na internet, videá a videohovory s vnúčatami. Hry nehrám. Stačí 16 GB RAM a aspoň 500 GB SSD. Môžem dať najviac 650 €.",
    req: { ramMin: 16, storMin: 0.5, gpuTier: 0, coresMin: 0 }
  },
  {
    id: "o10",
    no: "Z-110",
    who: "Základná škola Hlboká",
    short: "Počítač do učebne",
    budget: 750,
    text: "Do počítačovej učebne potrebujeme počítače na Word, Excel a internet. Bez grafickej karty. 16 GB RAM a aspoň 1 TB SSD. Cena za jeden kus najviac 750 €.",
    req: { ramMin: 16, storMin: 1, gpuTier: 0, coresMin: 0 }
  },
  {
    id: "o11",
    no: "Z-111",
    who: "Peter, filmový fanúšik",
    short: "Malý počítač pod televízor",
    budget: 750,
    text: "Chcem malý počítač pod televízor na filmy a seriály, takže iba malú skrinku. Hry nehrám. 16 GB RAM a aspoň 1 TB SSD na filmy. Rozpočet 750 €.",
    req: { ramMin: 16, storMin: 1, gpuTier: 0, coresMin: 0, small: true }
  },
  {
    id: "o12",
    no: "Z-112",
    who: "Pán Novák, živnostník",
    short: "Kancelária s archívom",
    budget: 800,
    text: "Robím faktúry a skenujem doklady, mám veľký archív. Potrebujem 16 GB RAM, SSD na systém a spolu aspoň 2 TB miesta. Hry nehrám. Rozpočet 800 €.",
    req: { ramMin: 16, storMin: 2, gpuTier: 0, coresMin: 0 }
  },
  {
    id: "o13",
    no: "Z-113",
    who: "Adam, 12 rokov",
    short: "Počítač na Minecraft",
    budget: 1150,
    text: "Hrám Minecraft a Roblox. Stačí grafika na úrovni RTX 5060, 16 GB RAM a aspoň 500 GB SSD. Rodičia dajú najviac 1150 €.",
    req: { ramMin: 16, storMin: 0.5, gpuTier: 1, coresMin: 0 }
  },
  {
    id: "o14",
    no: "Z-114",
    who: "Potraviny U Jána",
    short: "Počítač k pokladni",
    budget: 650,
    text: "Pri pokladni je málo miesta, potrebujeme iba malú skrinku. Počítač bude na pokladničný program. 16 GB RAM a aspoň 500 GB SSD. Rozpočet 650 €.",
    req: { ramMin: 16, storMin: 0.5, gpuTier: 0, coresMin: 0, small: true }
  },
  {
    id: "o15",
    no: "Z-115",
    who: "Zuzana, účtovníčka s veľkými tabuľkami",
    short: "Výkonnejší kancelársky PC",
    budget: 1100,
    text: "Pracujem s veľkými tabuľkami v Exceli. Potrebujem procesor aspoň so 6 jadrami, 32 GB RAM a aspoň 1 TB SSD. Hry nehrám. Rozpočet 1100 €.",
    req: { ramMin: 32, storMin: 1, gpuTier: 0, coresMin: 6 }
  },
  {
    id: "o16",
    no: "Z-116",
    who: "Michal, 16 rokov",
    short: "Herný PC na Fortnite",
    budget: 1300,
    text: "Hrám Fortnite a Valorant. Chcem procesor aspoň so 6 jadrami, grafiku na úrovni RTX 5060, 16 GB RAM a aspoň 1 TB SSD. Rozpočet 1300 €.",
    req: { ramMin: 16, storMin: 1, gpuTier: 1, coresMin: 6 }
  }
];
const ORDERS_PICK = 3,
  BIOS_PICK = 6,
  DIAG_PICK = 12;
/* ľahšia obtiažnosť pre prvákov */
const EASY = {
  orders: ["o1", "o4", "o6", "o7", "o9", "o10", "o11", "o12", "o13", "o14", "o15", "o16"],
  bios: [
    "Teplota CPU",
    "Kapacita RAM",
    "Uloženie zmien",
    "Boot priorita",
    "Inštalácia sa opakuje",
    "SYS_FAN1",
    "HDD na SATA",
    "Aktualizácia BIOS-u"
  ],
  diag: [
    "Pípanie po čistení",
    "Vypína sa pri hraní",
    "No signal po výmene grafiky",
    "Vôbec nereaguje",
    "Reštarty pri záťaži",
    "Predné USB nefunguje",
    "RAM nejde zasunúť",
    "Jedno krátke pípnutie",
    "Zdroj páchne",
    "Nehrá zvuk",
    "Nefunguje internet cez kábel",
    "Málo miesta na disku C",
    "Veľmi pomalý počítač",
    "Grafika sa netočí"
  ],
  n: { o: 3, b: 5, d: 8 }
};
const TIPS = {
  "cpu:Socket": "Typ pätice na doske. Procesor a doska musia mať rovnaký socket, napríklad AM5 alebo LGA1700.",
  "cpu:Jadrá": "Počet jadier procesora. Viac jadier pomáha pri strihu videa, streamovaní alebo virtuálnych počítačoch.",
  "cpu:TDP":
    "Tepelný výkon procesora vo wattoch. Podľa neho vyberáš chladič, doska ho musí vedieť napájať a započítava sa do výkonu zdroja.",
  "cpu:Integrovaná grafika":
    "Grafický čip priamo v procesore. Procesor bez neho (napríklad s písmenom F na konci) potrebuje grafickú kartu, inak nebude obraz.",
  "board:Socket": "Pätica pre procesor. Musí sa zhodovať so socketom procesora.",
  "board:Pamäť": "Typ RAM, ktorý doska podporuje. DDR4 a DDR5 nie sú zameniteľné, majú zárez na inom mieste.",
  "board:Formát": "Veľkosť dosky. ATX je veľká, mATX (Micro ATX) menšia. Skrinka musí daný formát podporovať.",
  "board:Max. RAM": "Najväčšia kapacita operačnej pamäte, ktorú doska zvládne.",
  "board:M.2": "Počet slotov na rýchle SSD disky M.2 NVMe priamo na doske. Viac M.2 diskov, ako je slotov, nevložíš.",
  "board:CPU do": "Najvyššie TDP procesora, ktoré doska bezpečne napája. Lacné dosky nezvládnu výkonné procesory.",
  "ram:Typ": "Generácia pamäte DDR4 alebo DDR5. Musí sedieť s typom pamäte na doske.",
  "ram:Kapacita": "Celková veľkosť pamäte v sade.",
  "ram:Moduly": "Z koľkých kusov sa sada skladá. Dva moduly bežia v dvojkanálovom režime, ktorý je rýchlejší.",
  "ram:Rýchlosť":
    "Frekvencia pamäte v MT/s. Vyššia je rýchlejšia. Plnú rýchlosť zapína v BIOS-e profil EXPO alebo XMP.",
  "gpu:Pamäť": "VRAM, vlastná pamäť grafickej karty. Potrebujú ju hry s vysokými detailmi a vysokým rozlíšením.",
  "gpu:Spotreba": "Odber grafickej karty vo wattoch. Spolu s TDP procesora určuje, aký silný zdroj potrebuješ.",
  "gpu:Dĺžka": "Dĺžka karty v milimetroch. Musí sa zmestiť do skrinky, pozri stĺpec Grafika do pri skrinkách.",
  "storage:Rozhranie": "M.2 NVMe je rýchly disk vložený priamo do dosky. SATA sa pripája káblom a je pomalšie.",
  "storage:Kapacita": "Veľkosť disku. 1 TB je 1000 GB.",
  "storage:Typ":
    "SSD nemá pohyblivé časti a je mnohonásobne rýchlejší. HDD má točiace sa platne, je pomalší, ale lacnejší za 1 TB.",
  "cooler:Typ": "Vzduchový chladič má rebrá a ventilátor. Vodný (AIO) odvádza teplo kvapalinou do radiátora.",
  "cooler:Uchladí do": "Najvyššie TDP, ktoré chladič zvládne. Musí byť aspoň také ako TDP procesora.",
  "psu:Výkon":
    "Najvyšší výkon, ktorý zdroj dodá. Potrebný výkon = TDP procesora + spotreba grafiky + 100 W, k tomu rezerva 25 %.",
  "psu:Certifikát": "Účinnosť zdroja. 80+ Gold premení na teplo menej energie ako 80+ Bronze.",
  "case:Dosky": "Formáty základných dosiek, ktoré sa do skrinky zmestia.",
  "case:Grafika do": "Najdlhšia grafická karta v milimetroch, ktorá sa do skrinky zmestí."
};
const NET_CASE = ["Servis: učebňa bez internetu", "Servis: kancelária na 100 Mb/s", "Servis: nový kábel nefunguje"];
const NC_CAT = {
  router: {
    n: "Router",
    items: [
      { id: "r1", n: "TP-Link ER605 · 5× 1 Gb/s, VPN", p: 76 },
      { id: "r2", n: "MikroTik hEX S · 5× 1 Gb/s + 1× SFP", p: 66 },
      { id: "r3", n: "TP-Link Archer AX17 · Wi-Fi 6, 3× 1 Gb/s LAN", p: 47 }
    ]
  },
  sw: {
    n: "Switch",
    items: [
      { id: "s1", n: "TP-Link TL-SF1008D · 8× 100 Mb/s", p: 13, ports: 8, gb: 0, poe: 0, sfp: 0 },
      { id: "s2", n: "TP-Link TL-SG108 · 8× 1 Gb/s", p: 30, ports: 8, gb: 1, poe: 0, sfp: 0 },
      { id: "s3", n: "TP-Link TL-SG1008P · 8× 1 Gb/s, PoE 64 W", p: 55, ports: 8, gb: 1, poe: 64, sfp: 0 },
      { id: "s4", n: "TP-Link TL-SG1016 · 16× 1 Gb/s", p: 69, ports: 16, gb: 1, poe: 0, sfp: 0 },
      { id: "s8", n: "TP-Link TL-SG116P · 16× 1 Gb/s, PoE 120 W", p: 122, ports: 16, gb: 1, poe: 120, sfp: 0 },
      { id: "s5", n: "TP-Link SG3428 · 24× 1 Gb/s + 4× SFP", p: 232, ports: 24, gb: 1, poe: 0, sfp: 4 },
      { id: "s6", n: "TP-Link SG2428P · 24× 1 Gb/s, PoE 250 W + 4× SFP", p: 317, ports: 24, gb: 1, poe: 250, sfp: 4 },
      { id: "s7", n: "TP-Link SG3452 · 48× 1 Gb/s + 4× SFP", p: 476, ports: 48, gb: 1, poe: 0, sfp: 4 }
    ]
  },
  ap: {
    n: "Prístupový bod (cena za kus)",
    items: [
      { id: "a0", n: "Bez prístupového bodu", p: 0 },
      { id: "a1", n: "TP-Link EAP610 · Wi-Fi 6 na strop, napájanie PoE", p: 97, poe: 13 },
      { id: "a2", n: "TP-Link TL-WA801N · Wi-Fi 4, napájací adaptér 230 V", p: 22, poe: 0 }
    ]
  },
  cab: {
    n: "Kábel (krabica 305 m)",
    items: [
      { id: "k3", n: "Telefónny kábel Cat3", p: 25, cat: 3, sh: 0 },
      { id: "k5", n: "Datacom Cat5e U/UTP", p: 113, cat: 5, sh: 0 },
      { id: "k6", n: "Datacom Cat6 U/UTP", p: 126, cat: 6, sh: 0 },
      { id: "k7", n: "Vention Cat6a S/FTP tienený", p: 200, cat: 7, sh: 1 }
    ]
  },
  opt: {
    n: "Optické moduly (pár, kábel položí zákazník)",
    items: [
      { id: "o0", n: "Bez optiky", p: 0 },
      { id: "o1", n: "2× TP-Link SM311LM · multimode, do 550 m", p: 38, mm: 550 },
      { id: "o2", n: "2× TP-Link SM311LS · singlemode, do 10 km", p: 40, mm: 10000 }
    ]
  },
  rack: {
    n: "Rack a patch panel",
    items: [
      { id: "q0", n: "Bez racku", p: 0, pp: 0 },
      { id: "q1", n: 'Rack 19" 9U + patch panel Cat6 24 portov', p: 184, pp: 24 },
      { id: "q2", n: 'Rack 19" 12U + 2× patch panel Cat6 24 portov', p: 270, pp: 48 }
    ]
  }
};
const NC_O = [
  {
    id: "m1",
    short: "Zubná ambulancia",
    t: "Ambulancia: 4 počítače, 1 sieťová tlačiareň a röntgen so sieťovým portom. V čakárni chcú Wi-Fi na strope, kde nie je zásuvka. Rack nechcú.",
    dev: 6,
    ap: 1,
    apPoe: 1,
    cab: [5, 6, 7],
    dist: 0,
    pp: 0,
    budget: 340
  },
  {
    id: "m2",
    short: "Penzión",
    t: "Penzión: na každom zo 4 poschodí jeden prístupový bod na strope bez zásuvky, na recepcii 3 počítače a tlačiareň. Všetkých 8 zásuviek ukončiť v racku na patch paneli.",
    dev: 4,
    ap: 4,
    apPoe: 1,
    cab: [5, 6, 7],
    dist: 0,
    pp: 8,
    budget: 900
  },
  {
    id: "m3",
    short: "Autoservis",
    t: "Kancelária v autoservise hneď vedľa zváračky a kompresorov, ktoré silno rušia: 5 počítačov a diagnostický prístroj na kábli. Wi-Fi chcú na stôl, zásuvka tam je. Rack nechcú.",
    dev: 6,
    ap: 1,
    apPoe: 0,
    cab: [7],
    dist: 0,
    pp: 0,
    budget: 330
  },
  {
    id: "m4",
    short: "Dve učebne",
    t: "Dve nové učebne: spolu 32 počítačov, 2 projektory a 2 tlačiarne. Kábel minimálne Cat6, všetky zásuvky ukončené v racku. Wi-Fi nechcú.",
    dev: 36,
    ap: 0,
    cab: [6, 7],
    dist: 0,
    pp: 36,
    budget: 990
  },
  {
    id: "m5",
    short: "Farma",
    t: "Kancelária farmy: 3 počítače. Stajňa je 400 m ďaleko a má vlastný switch so slotom SFP, treba ju pripojiť. Optický kábel položí zákazník. Rack ani Wi-Fi nechcú.",
    dev: 3,
    ap: 0,
    cab: [5, 6, 7],
    dist: 400,
    pp: 0,
    budget: 470
  },
  {
    id: "m6",
    short: "Parkovisko",
    t: "Parkovisko: 14 IP kamier (každá 7 W, napájanie cez kábel) a 1 počítač na vrátnici. Rack ani Wi-Fi nechcú.",
    dev: 15,
    poeDev: 98,
    ap: 0,
    cab: [5, 6, 7],
    dist: 0,
    pp: 0,
    budget: 310
  }
];
const SV_HEX = {
  biela: "#f4f4f4",
  červená: "#d32f2f",
  čierna: "#151515",
  žltá: "#f2c400",
  fialová: "#7b3fa0",
  modrá: "#1e6fd9",
  oranžová: "#f07d16",
  zelená: "#2e8b3d",
  hnedá: "#7a4b26",
  sivá: "#8a8f96"
};
const RJ_B = ["biela-oranžová", "oranžová", "biela-zelená", "modrá", "biela-modrá", "zelená", "biela-hnedá", "hnedá"];
const RJ_A = ["biela-zelená", "zelená", "biela-oranžová", "modrá", "biela-modrá", "oranžová", "biela-hnedá", "hnedá"];
const RJ_ALL = ["biela-hnedá", "biela-modrá", "biela-oranžová", "biela-zelená", "hnedá", "modrá", "oranžová", "zelená"];
const LG_TYP = {
  d2b: [
    "desiatková → dvojková",
    "Deľ číslo 2 a zapisuj zvyšky (0 alebo 1). Výsledok čítaj zdola nahor. Alebo odčítaj najväčšie hodnoty 128, 64, 32, 16, 8, 4, 2, 1, ktoré sa zmestia."
  ],
  b2d: [
    "dvojková → desiatková",
    "Sprava majú miesta hodnoty 1, 2, 4, 8, 16, 32, 64, 128. Sčítaj hodnoty miest, kde je 1."
  ],
  d2h: [
    "desiatková → šestnástková",
    "Vydeľ číslo 16: celá časť je prvá číslica, zvyšok druhá. Čísla 10–15 píš ako A–F."
  ],
  h2b: [
    "šestnástková → dvojková",
    "Každú hex číslicu prepíš na 4 bity (napr. A = 1010, 5 = 0101) a spoj ich. Výsledok má 8 bitov."
  ],
  b2h: [
    "dvojková → šestnástková",
    "Rozdeľ 8 bitov na dve štvorice, každú preveď na číslo 0–15 a zapíš ako hex číslicu (10–15 = A–F)."
  ]
};
