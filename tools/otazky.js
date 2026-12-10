// Úprava otázok:
//   node tools/otazky.js rozbal   -> vytvorí otazky-zdroj/otazky.js (čitateľný, v gite sa neukladá)
//   ...uprav otazky-zdroj/otazky.js...
//   node tools/otazky.js zbal     -> zapíše zabalené js/data/otazky.js
const fs = require("fs"),
  path = require("path");
const { pack, unpack } = require("../js/pack.js");
const ROOT = path.join(__dirname, ".."),
  OUT = path.join(ROOT, "js/data/otazky.js"),
  SRC = path.join(ROOT, "otazky-zdroj/otazky.js");
const cmd = process.argv[2];
if (cmd === "rozbal") {
  const m = fs.readFileSync(OUT, "utf8").match(/unpack\("([^"]+)"\)/);
  const data = unpack(m[1]);
  fs.mkdirSync(path.dirname(SRC), { recursive: true });
  fs.writeFileSync(SRC, "module.exports = " + JSON.stringify(data, null, 1) + ";\n");
  console.log("Rozbalené do " + path.relative(ROOT, SRC) + " (" + Object.keys(data).join(", ") + ")");
} else if (cmd === "zbal") {
  delete require.cache[SRC];
  const data = require(SRC);
  for (const [k, list] of Object.entries(data))
    (Array.isArray(list) ? list : []).forEach((q, i) => {
      if (q && q.o && (typeof q.a !== "number" || !q.o[q.a]))
        throw Error(`${k}[${i}] „${q.s}“: chýba správna odpoveď a`);
    });
  const names = Object.keys(data);
  fs.writeFileSync(
    OUT,
    "/* Zabalené otázky, postupy a pojmy. Neupravuj ručne: node tools/otazky.js rozbal / zbal */\n" +
      `const OTAZKY = unpack("${pack(data)}");\nconst { ${names.join(", ")} } = OTAZKY;\n`
  );
  console.log("Zabalené do " + path.relative(ROOT, OUT));
} else console.log("Použitie: node tools/otazky.js rozbal | zbal");
