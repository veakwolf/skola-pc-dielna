/* Otázky a správne odpovede sú v repe zabalené, aby sa nedali prečítať zo zdrojáku stránky.
   Rozbalenie a zabalenie na úpravu: node tools/otazky.js rozbal / zbal (pozri README). */
const PACK_KEY = "pc-dielna/sose-trnava";
function packStream(n) {
  let h = 2166136261;
  for (const c of PACK_KEY) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const out = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    out[i] = h & 255;
  }
  return out;
}
function unpack(b64) {
  const bin = atob(b64),
    ks = packStream(bin.length),
    bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i) ^ ks[i];
  return JSON.parse(new TextDecoder().decode(bytes));
}
if (typeof module !== "undefined") {
  module.exports = {
    unpack: b64 => {
      const buf = Buffer.from(b64, "base64"),
        ks = packStream(buf.length);
      for (let i = 0; i < buf.length; i++) buf[i] ^= ks[i];
      return JSON.parse(buf.toString("utf8"));
    },
    pack: obj => {
      const buf = Buffer.from(JSON.stringify(obj), "utf8"),
        ks = packStream(buf.length);
      for (let i = 0; i < buf.length; i++) buf[i] ^= ks[i];
      return buf.toString("base64");
    }
  };
}
