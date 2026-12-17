// Z úplných zadaní (otazky-zdroj/, v gite sa neukladá) vyrobí verejné dáta pre stránku bez správnych odpovedí
// a súbor kluce.json, ktorý sa vloží do skrytého hárku „Kľúče“ v tabuľke výsledkov.
//   node tools/kluce.js
const fs = require("fs"),
  path = require("path");
const { pack } = require("../js/pack.js");
const ROOT = path.join(__dirname, "..");
const SRC = require(path.join(ROOT, "otazky-zdroj/otazky.js"));
const SERVIS = JSON.parse(fs.readFileSync(path.join(ROOT, "otazky-zdroj/servis.json"), "utf8"));

// deterministické miešanie, aby sa verejný súbor nemenil pri každom spustení
function rnd(seed) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)) >>> 0) / 4294967296;
}
const mix = (a, seed) => {
  const r = rnd(seed),
    b = a.slice();
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};

const pub = {};
for (const [name, list] of Object.entries(SRC)) {
  if (name.endsWith("_STEPS")) pub[name] = mix(list.map(s => [s[0]]), name);
  else if (name === "MT_SETS3")
    pub[name] = list.map((s, i) => ({
      k: name + ":" + i,
      n: s.n,
      pojmy: s.p.map(x => x[0]),
      popisy: s.p.map(x => x[1]).sort((a, b) => a.localeCompare(b, "sk"))
    }));
  else if (name === "KT_ZAK")
    pub[name] = list.map(z => {
      const { kabel, ul, kabelTip, ulTip, ...r } = z;
      return { ...r, trasy: z.trasy.map(({ chyba, ...t }) => t) };
    });
  else
    pub[name] = list.map((q, i) => {
      const { a, e, ...r } = q;
      return { ...r, k: name + ":" + i, ...(q.o ? { o: mix(q.o, name + i) } : {}) };
    });
}
fs.writeFileSync(
  path.join(ROOT, "js/data/otazky.js"),
  "/* Zadania bez správnych odpovedí, vyhodnocuje ich server. Generuje tools/kluce.js */\n" +
    `const OTAZKY = unpack("${pack(pub)}");\nconst { ${Object.keys(pub).join(", ")} } = OTAZKY;\n`
);

const sv = {
  KB: SERVIS.KB.map(({ c, ...r }) => ({ ...r, c: c.map(x => x[0]) })),
  DC: SERVIS.DC.map(({ a, e, ...r }, i) => ({ ...r, o: mix(r.o, "DC" + i) })),
  BT: SERVIS.BT.map(({ need, ...r }) => r),
  CPUS: SERVIS.CPUS,
  GPUS: SERVIS.GPUS,
  PSUS: SERVIS.PSUS
};
fs.writeFileSync(
  path.join(ROOT, "js/data/servis.js"),
  "/* Zadania 2.C bez správnych odpovedí. Generuje tools/kluce.js */\n" + `const SERVIS = unpack("${pack(sv)}");\n`
);

const rez = fs.readFileSync(path.join(ROOT, "js/rezimy.js"), "utf8");
const skryte = [...rez.matchAll(/^\s*(?:MODES\.)?(\w+)\s*[:=]\s*\{\s*\n\s*lvl:[^\n]*\n\s*skryte: true/gm)].map(m => m[1]);
// predvolené hodnoty BIOS-u 2.C, dáta návrhu siete a normy RJ45 (verejné, server ich potrebuje na prepočet)
const html = fs.readFileSync(path.join(ROOT, "servis.html"), "utf8");
const lit = n => {
  const i = html.indexOf("const " + n + "="),
    j = html.indexOf("];", i);
  return eval("(" + html.slice(i + n.length + 7, j + 1) + ")");
};
SERVIS.BSDEF = Object.fromEntries(lit("BS").map(s => [s[1], s[4]]));
const kat = fs.readFileSync(path.join(ROOT, "js/data/katalog.js"), "utf8");
const NC = new Function(kat + ";return {NC_CAT, NC_O, RJ_A, RJ_B};")();
// ktoré sady patria ktorému režimu: token režimu smie overovať iba svoje sady.
// Zistí sa spustením rezimy.js s verejnými dátami a opakovaným losovaním zadaní.
const vm = require("vm");
const ctx = { console, Math, JSON, Buffer, TextDecoder, Uint8Array, module: undefined, atob: s => Buffer.from(s, "base64").toString("binary") };
vm.createContext(ctx);
vm.runInContext(
  fs.readFileSync(path.join(ROOT, "js/pack.js"), "utf8") +
    fs.readFileSync(path.join(ROOT, "js/data/katalog.js"), "utf8") +
    fs.readFileSync(path.join(ROOT, "js/data/otazky.js"), "utf8") +
    "\nconst shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};" +
    fs.readFileSync(path.join(ROOT, "js/rezimy.js"), "utf8") +
    "\nthis.MODES=MODES;this.OTAZKY=OTAZKY;",
  ctx
);
const sadyRezim = {};
for (const [r, M] of Object.entries(ctx.MODES)) {
  const s = new Set();
  for (let i = 0; i < 300; i++) {
    const D = M.data(M.pick(""));
    [...(D.b || []), ...(D.d || [])].forEach(q => q && q.k && s.add(q.k.split(":")[0]));
  }
  const st = M.steps && M.steps();
  const nm = Object.keys(ctx.OTAZKY).find(k => ctx.OTAZKY[k] === st);
  if (nm && M.casti.p2 && !M.m3d) s.add(nm);
  if (M.p1 === "mt") s.add("MT_SETS3");
  if (M.p1 === "kt") s.add("KT_ZAK");
  if (M.kon) s.add("MPS1_KON");
  if (M.p4 === "nc") s.add("NC");
  sadyRezim[r] = [...s];
}
const kl = { v: Date.now(), sadyRezim, sady: SRC, servis: SERVIS, nc: { NC_CAT: NC.NC_CAT, NC_O: NC.NC_O }, rj: { T568A: NC.RJ_A, T568B: NC.RJ_B }, skryte };
fs.writeFileSync(path.join(ROOT, "otazky-zdroj/kluce.json"), JSON.stringify(kl));
fs.writeFileSync(
  path.join(ROOT, "otazky-zdroj/Kluce.gs"),
  "// Kľúče k úlohám PC Dielne. Nedávať do repozitára.\nconst KLUCE = " + JSON.stringify(kl) + ";\n"
);
console.log("verejné dáta hotové, kľúče:", (JSON.stringify(kl).length / 1024).toFixed(0), "kB, skryté režimy:", skryte.join(", "));
